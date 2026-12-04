// Säker, beroendefri Målsökning ("Goal Seek") för Concept | Ark.
// ZERO eval. Använder hybrid sekant-/bisektionsmetod ovanpå evaluateSheet med hårt tidstak & #CYCLE!-skydd.

import {evaluateSheet, isArkError, parseCellKey, parseNumericInput} from './formula.mjs';

function cleanNumericSolution(rawX, evalFn, targetNum, tolerance) {
 if (!Number.isFinite(rawX)) return rawX;
 const candidates = [Math.round(rawX), Math.round(rawX * 100) / 100, Math.round(rawX * 10_000) / 10_000, Math.round(rawX * 1_000_000) / 1_000_000];
 for (const cand of candidates) {
  const probe = evalFn(cand);
  if (probe.ok && Math.abs(probe.y - targetNum) <= tolerance) return cand;
 }
 return Math.round(rawX * 1e8) / 1e8;
}

/**
 * Löser vilket värde i `byKey` som gör att formelcellen `targetKey` når `targetValue`.
 * Returnerar `{ok: true, solvedInput, achievedTarget, op, ...}` eller `{ok: false, error, errorCode}`.
 * @param {Record<string, any>} doc
 * @param {{sheetId?: string, targetKey?: string, targetValue?: string | number, byKey?: string, tolerance?: number, maxIterations?: number, maxTimeMs?: number, minBound?: number, maxBound?: number}} [opts]
 */
export function solveGoalSeek(doc, opts = {}) {
 const {sheetId, targetKey, targetValue, byKey, tolerance = 1e-6, maxIterations = 80, maxTimeMs = 250, minBound = -1e12, maxBound = 1e12} = opts;
 const startedAt = Date.now();
 const sId = sheetId || doc?.activeSheetId;
 const sheet = doc?.sheets?.[sId];
 if (!sheet) return {ok: false, error: 'Kalkylbladet finns inte.'};

 const parsedTarget = parseCellKey(targetKey);
 const parsedBy = parseCellKey(byKey);
 if (!parsedTarget) return {ok: false, error: 'Ogiltig målcell.'};
 if (!parsedBy) return {ok: false, error: 'Ogiltig justeringscell.'};

 const tKey = parsedTarget.key;
 const bKey = parsedBy.key;
 if (tKey === bKey) return {ok: false, error: 'Målcell och justeringscell kan inte vara samma cell.'};

 const targetRaw = String(sheet.cells?.[tKey]?.raw ?? '');
 if (!targetRaw.startsWith('=')) return {ok: false, error: `Målcellen ${tKey} måste innehålla en formel (=...).`};

 const byRaw = String(sheet.cells?.[bKey]?.raw ?? '');
 if (byRaw.startsWith('=')) return {ok: false, error: `Justeringscellen ${bKey} kan inte vara en formel.`};

 const parsedGoal = parseNumericInput(targetValue);
 if (!parsedGoal) return {ok: false, error: 'Målvärdet måste vara ett giltigt tal.'};
 const goal = parsedGoal.numeric;

 const clampX = x => Math.max(minBound, Math.min(maxBound, x));
 const origInputParsed = parseNumericInput(byRaw);
 const x0 = origInputParsed ? origInputParsed.numeric : 0;

 const evalAt = x => {
  const clonedSheet = {
   ...sheet,
   cells: {
    ...(sheet.cells || {}),
    [bKey]: {
     ...(sheet.cells?.[bKey] || {}),
     raw: String(x)
    }
   }
  };
  const candidateDoc = {
   ...doc,
   sheets: {
    ...(doc.sheets || {}),
    [sId]: clonedSheet
   }
  };
  const evaluated = evaluateSheet(candidateDoc, sId);
  const rec = evaluated.cells?.[tKey];
  if (!rec) return {ok: false, errorCode: '#ERR!', error: 'Kunde inte utvärdera målcellen.'};
  if (rec.error || isArkError(rec.display)) {
   const code = rec.error || rec.display || '#ERR!';
   return {ok: false, errorCode: code, error: code === '#CYCLE!' ? 'Cirkulär referens (#CYCLE!) i målcellen.' : `Formelfel i ${tKey}: ${code}`};
  }
  const y = typeof rec.numeric === 'number' && Number.isFinite(rec.numeric) ? rec.numeric : parseNumericInput(rec.display)?.numeric;
  if (typeof y !== 'number' || !Number.isFinite(y)) {
   return {ok: false, errorCode: '#VALUE!', error: `Målcellen ${tKey} returnerar inget tal.`};
  }
  return {ok: true, y, f: y - goal};
 };

 const r0 = evalAt(x0);
 if (!r0.ok && r0.errorCode === '#CYCLE!') {
  return {ok: false, error: r0.error, errorCode: '#CYCLE!'};
 }

 const initialDisplayTarget = r0.ok ? r0.y : null;
 if (r0.ok && Math.abs(r0.f) <= tolerance) {
  return {
   ok: true,
   sheetId: sId,
   targetKey: tKey,
   byKey: bKey,
   originalInput: x0,
   solvedInput: x0,
   originalTarget: r0.y,
   achievedTarget: r0.y,
   targetValue: goal,
   residual: Math.abs(r0.f),
   iterations: 0,
   elapsedMs: Date.now() - startedAt,
   op: {type: 'cell:set', sheetId: sId, key: bKey, raw: String(x0)}
  };
 }

 // Samla provpunkter utåt från x0 för att hitta närmaste kontinuerliga teckenomslag [lo, hi] utan att hoppa över poler (t.ex. x=0)
 const step0 = Math.max(1, Math.abs(x0) * 0.25);
 const offsets = [0, step0, -step0, step0 * 4, -step0 * 4, step0 * 16, -step0 * 16, 100, -100, 1000, -1000, 1e4, -1e4, 1e6, -1e6];
 const probeCoords = [...offsets.map(d => clampX(x0 + d)), 0, 1, -1, 10, -10].map(clampX);
 const samples = [];
 const seenX = new Set();
 let cycleErr = null;
 let bracket = null;

 const isValidBracket = (a, b) => {
  if (!a || !b || a.f * b.f >= 0) return false;
  // Undvik poler (t.ex. 1/x vid x=0) genom att provta mittpunkten
  const midX = 0.5 * (a.x + b.x);
  const midRes = evalAt(midX);
  if (!midRes.ok) return false;
  const maxEnd = Math.max(Math.abs(a.f), Math.abs(b.f), 1);
  if (Math.abs(midRes.f) > maxEnd * 100 && Math.abs(midRes.f) > 1e4) return false;
  return true;
 };

 for (const px of probeCoords) {
  if (seenX.has(px)) continue;
  seenX.add(px);
  const res = evalAt(px);
  if (!res.ok) {
   if (res.errorCode === '#CYCLE!') {
    cycleErr = res;
    break;
   }
   continue;
  }
  const cur = {x: px, y: res.y, f: res.f};
  samples.push(cur);
  if (Math.abs(res.f) <= tolerance) {
   const snapped = cleanNumericSolution(px, evalAt, goal, tolerance);
   const finalCheck = evalAt(snapped);
   return {
    ok: true,
    sheetId: sId,
    targetKey: tKey,
    byKey: bKey,
    originalInput: x0,
    solvedInput: snapped,
    originalTarget: initialDisplayTarget,
    achievedTarget: finalCheck.ok ? finalCheck.y : res.y,
    targetValue: goal,
    residual: finalCheck.ok ? Math.abs(finalCheck.f) : Math.abs(res.f),
    iterations: samples.length,
    elapsedMs: Date.now() - startedAt,
    op: {type: 'cell:set', sheetId: sId, key: bKey, raw: String(snapped)}
   };
  }
  if (Date.now() - startedAt >= maxTimeMs) break;
 }

 if (cycleErr) return {ok: false, error: cycleErr.error, errorCode: '#CYCLE!'};
 if (samples.length < 2) {
  return {ok: false, error: r0.error || `Kunde inte utvärdera ${tKey} som tal.`};
 }

 // Sortera giltiga prover efter x och sök teckenomslag i angränsande intervall närmast x0
 const sorted = [...samples].sort((a, b) => a.x - b.x);
 const adjPairs = [];
 for (let i = 0; i < sorted.length - 1; i += 1) {
  if (sorted[i].f * sorted[i + 1].f < 0) adjPairs.push([sorted[i], sorted[i + 1]]);
 }
 adjPairs.sort((p1, p2) => {
  const d1 = Math.abs(0.5 * (p1[0].x + p1[1].x) - x0);
  const d2 = Math.abs(0.5 * (p2[0].x + p2[1].x) - x0);
  return d1 - d2;
 });
 for (const [a, b] of adjPairs) {
  if (isValidBracket(a, b)) {
   bracket = {lo: a, hi: b};
   break;
  }
 }

 const distinctY = samples.some(s => Math.abs(s.y - samples[0].y) > 1e-12);
 if (!distinctY) {
  return {ok: false, error: `Målcellen ${tKey} påverkas inte av ändringar i ${bKey}.`};
 }

 // Om inget teckenomslag hittats ännu, kör några sekant-extrapoleringar för att hitta bracket
 let best = samples.reduce((a, b) => (Math.abs(a.f) <= Math.abs(b.f) ? a : b));
 let pPrev = samples[0];
 let pCurr = samples[1];
 let iter = 0;

 while (!bracket && iter < Math.floor(maxIterations / 2) && Date.now() - startedAt < maxTimeMs) {
  iter += 1;
  const df = pCurr.f - pPrev.f;
  const dx = pCurr.x - pPrev.x;
  let nextX = Math.abs(df) > 1e-15 && Math.abs(dx) > 1e-15 ? pCurr.x - (pCurr.f * dx) / df : pCurr.x + Math.max(1, Math.abs(pCurr.x) * 0.5);
  nextX = clampX(nextX);
  if (Math.abs(nextX - pCurr.x) < 1e-12) break;
  const nextRes = evalAt(nextX);
  if (!nextRes.ok) {
   if (nextRes.errorCode === '#CYCLE!') return {ok: false, error: nextRes.error, errorCode: '#CYCLE!'};
   break;
  }
  const pt = {x: nextX, y: nextRes.y, f: nextRes.f};
  if (Math.abs(pt.f) < Math.abs(best.f)) best = pt;
  if (Math.abs(pt.f) <= tolerance) {
   best = pt;
   break;
  }
  if (pCurr.f * pt.f < 0) {
   bracket = pCurr.x < pt.x ? {lo: pCurr, hi: pt} : {lo: pt, hi: pCurr};
   break;
  }
  pPrev = pCurr;
  pCurr = pt;
 }

 // Säkrad hybrid: sekant inuti bracket [lo, hi] med bisektion som reserv
 if (bracket && Math.abs(best.f) > tolerance) {
  let {lo, hi} = bracket;
  while (iter < maxIterations && Date.now() - startedAt < maxTimeMs) {
   iter += 1;
   if (Math.abs(hi.x - lo.x) <= 1e-12) break;
   const midX = 0.5 * (lo.x + hi.x);
   const secX = Math.abs(hi.f - lo.f) > 1e-15 ? lo.x - (lo.f * (hi.x - lo.x)) / (hi.f - lo.f) : midX;
   // Använd sekantpunkt bara om den landar strikt innanför intervallet med marginal
   const margin = 0.05 * Math.abs(hi.x - lo.x);
   const useSec = secX > lo.x + margin && secX < hi.x - margin;
   const nextX = useSec ? secX : midX;
   const nextRes = evalAt(nextX);
   if (!nextRes.ok) {
    if (nextRes.errorCode === '#CYCLE!') return {ok: false, error: nextRes.error, errorCode: '#CYCLE!'};
    // Dela istället på bisektion om sekanten träffade division med 0
    if (useSec) {
     const midRes = evalAt(midX);
     if (!midRes.ok) break;
     const ptMid = {x: midX, y: midRes.y, f: midRes.f};
     if (Math.abs(ptMid.f) < Math.abs(best.f)) best = ptMid;
     if (lo.f * ptMid.f <= 0) hi = ptMid;
     else lo = ptMid;
     continue;
    }
    break;
   }
   const pt = {x: nextX, y: nextRes.y, f: nextRes.f};
   if (Math.abs(pt.f) < Math.abs(best.f)) best = pt;
   if (Math.abs(pt.f) <= tolerance) break;
   if (lo.f * pt.f <= 0) hi = pt;
   else lo = pt;
  }
 }

 const solvedTol = Math.max(tolerance, 1e-3);
 if (Math.abs(best.f) > solvedTol) {
  return {
   ok: false,
   error: `Hittade ingen exakt lösning för ${tKey}=${goal} via ${bKey} (närmast ${best.y} vid ${bKey}=${Math.round(best.x * 1e4) / 1e4}).`,
   closestInput: best.x,
   closestTarget: best.y,
   iterations: iter
  };
 }

 const snapped = cleanNumericSolution(best.x, evalAt, goal, solvedTol);
 const finalEval = evalAt(snapped);
 const achieved = finalEval.ok ? finalEval.y : best.y;
 const residual = finalEval.ok ? Math.abs(finalEval.f) : Math.abs(best.f);

 return {
  ok: true,
  sheetId: sId,
  targetKey: tKey,
  byKey: bKey,
  originalInput: x0,
  solvedInput: snapped,
  originalTarget: initialDisplayTarget,
  achievedTarget: achieved,
  targetValue: goal,
  residual,
  iterations: iter,
  elapsedMs: Date.now() - startedAt,
  op: {type: 'cell:set', sheetId: sId, key: bKey, raw: String(snapped)}
 };
}
