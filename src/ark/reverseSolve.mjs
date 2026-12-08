// Tvåvägslösning ("Lås svaret & böj verkligheten") för Concept | Ark (T-1770).
// Ren ESM utan DOM-beroenden; ZERO eval; full Zero-Leak-spärr mot skyddade/redacted celler.

import {buildSheetDependencyGraph, computeFormulaTaint, projectArkSheetForPrincipal, traceCellLineage} from './deps.mjs';
import {evaluateSheet, parseCellKey, parseNumericInput} from './formula.mjs';
import {solveGoalSeek} from './goalSeek.mjs';
import {parseProbabilisticSpec} from './probSpec.mjs';
import {analyzeSheetSensitivity} from './xray.mjs';

/** @typedef {import('../types/ark.d.mts').LockedTarget} LockedTarget */
/** @typedef {import('../types/ark.d.mts').ImpulseEdge} ImpulseEdge */

const safeStr = v => (v === null || v === undefined ? '' : String(v));
const fail = (errorCode, error, extra = {}) => ({ok: /** @type {false} */ (false), blocked: false, errorCode, error, ...extra});

function sortKeysGridOrder(a, b) {
 const pa = parseCellKey(a);
 const pb = parseCellKey(b);
 return !pa || !pb ? String(a).localeCompare(String(b)) : pa.row - pb.row || pa.col - pb.col;
}

function getSecurityContext(doc, sheetId) {
 const sheet = doc?.sheets?.[sheetId];
 const declassifiedSet = new Set();
 for (const k of Array.isArray(sheet?.declassifiedKeys) ? sheet.declassifiedKeys : []) {
  const canon = parseCellKey(k)?.key;
  if (canon) declassifiedSet.add(canon);
 }
 const hasSec = Boolean(sheet?.cellSecurity && Object.keys(sheet.cellSecurity).length > 0);
 const taint = hasSec ? computeFormulaTaint(doc, sheetId, sheet.cellSecurity, {declassifiedKeys: declassifiedSet}) : null;
 return {sheet, declassifiedSet, taint};
}

function isPrincipalDenied(doc, sheetId, key, declassifiedSet, opts) {
 const proj = projectArkSheetForPrincipal(doc, sheetId, safeStr(opts.principalId), doc.sheets[sheetId].cellSecurity || {}, {
  directory: opts.directory || null,
  labelRegistry: opts.labelRegistry || null,
  declassifiedKeys: declassifiedSet,
  sheetAccessAllowed: opts.sheetAccessAllowed !== false
 });
 const pCell = proj.cells?.[key];
 return !pCell || Boolean(pCell.redacted);
}

function isSecurityProtectedKey(doc, sheetId, key, taint, declassifiedSet, opts = {}) {
 const sheet = doc?.sheets?.[sheetId];
 if (!sheet) return true;
 if (sheet.cells?.[key]?.redacted || sheet.cells?.[key]?.invisible) return true;
 const hasPrincipalCtx = Boolean(opts.principalId || opts.directory || opts.labelRegistry);
 if (Array.isArray(sheet.taintedKeys) && sheet.taintedKeys.includes(key) && !declassifiedSet.has(key) && hasPrincipalCtx) {
  if (isPrincipalDenied(doc, sheetId, key, declassifiedSet, opts)) return true;
 }
 const secRec = taint?.byKey?.[key];
 if (!secRec) return false;
 const hasProtection = secRec.inheritParent === false || secRec.labels?.length > 0 || secRec.rules?.length > 0 || secRec.taintedByKeys?.length > 0;
 if (!hasProtection || secRec.declassified || declassifiedSet.has(key)) return false;
 if (hasPrincipalCtx) return isPrincipalDenied(doc, sheetId, key, declassifiedSet, opts);

 const actorId = safeStr(opts.actor?.id).trim();
 if (actorId && Array.isArray(secRec.rules) && secRec.rules.length > 0) {
  const hasDeny = secRec.rules.some(r => r?.principalId === actorId && r?.effect === 'DENY');
  const hasAllow = secRec.rules.some(r => r?.principalId === actorId && r?.effect === 'ALLOW');
  if (hasAllow && !hasDeny) return false;
 }
 return true;
}

/**
 * Kontrollerar Zero-Leak-säkerhet för målcell, elastisk hävstång och samtliga uppströmsceller i kedjan.
 * @param {Record<string, unknown>} doc
 * @param {string} sheetId
 * @param {string} targetKey
 * @param {string | null} [byKey]
 * @param {Record<string, unknown>} [opts]
 */
export function isLockedTargetSafe(doc, sheetId, targetKey, byKey = null, opts = {}) {
 const anyDoc = /** @type {Record<string, any>} */ (doc);
 const {sheet, declassifiedSet, taint} = getSecurityContext(anyDoc, sheetId);
 if (!sheet) return {safe: false, errorCode: '#ERR!', error: 'Kalkylbladet finns inte.'};
 const tKey = parseCellKey(targetKey)?.key;
 if (!tKey) return {safe: false, errorCode: '#REF!', error: 'Ogiltig målcell.'};
 const bKey = byKey ? parseCellKey(byKey)?.key : null;
 if (byKey && !bKey) return {safe: false, errorCode: '#REF!', error: 'Ogiltig elastisk cell.'};

 if (isSecurityProtectedKey(anyDoc, sheetId, tKey, taint, declassifiedSet, opts)) {
  return {safe: false, errorCode: '#SEC!', error: 'Skyddad cell kan inte låsas eller lösas baklänges.'};
 }
 if (bKey && isSecurityProtectedKey(anyDoc, sheetId, bKey, taint, declassifiedSet, opts)) {
  return {safe: false, errorCode: '#SEC!', error: 'Skyddad cell kan inte användas som elastisk hävstång.'};
 }
 for (const precKey of traceCellLineage(anyDoc, sheetId, tKey).precedents || []) {
  if (isSecurityProtectedKey(anyDoc, sheetId, precKey, taint, declassifiedSet, opts)) {
   return {safe: false, errorCode: '#SEC!', error: 'Målcellen beror på skyddad data och kan inte lösas baklänges.'};
  }
 }
 return {safe: true};
}

function measureLocalDerivative(doc, sheetId, inputKey, x0, targetKey) {
 const sheet = doc.sheets[sheetId];
 const step = Math.abs(x0) > 1e-9 ? Math.max(1e-4, Math.abs(x0) * 0.05) : 1;
 const evalX = x => {
  const cells = {...(sheet.cells || {}), [inputKey]: {...(sheet.cells?.[inputKey] || {}), raw: String(x)}};
  const res = evaluateSheet({...doc, sheets: {...(doc.sheets || {}), [sheetId]: {...sheet, cells}}}, sheetId, {skipFormat: true});
  const rec = res?.cells?.[targetKey];
  return typeof rec?.numeric === 'number' && Number.isFinite(rec.numeric) ? rec.numeric : null;
 };
 const yPlus = evalX(x0 + step);
 const yMinus = evalX(x0 - step);
 if (yPlus === null || yMinus === null) return {impact: 0, derivative: 0, direction: 'up'};
 const diff = yPlus - yMinus;
 return {impact: Math.abs(diff) / 2, derivative: Math.abs(diff) / (2 * step), direction: diff >= 0 ? 'up' : 'down'};
}

/**
 * Listar elastiska indatakandidater för en formelcell, rangordnade efter känslighet och derivata.
 * @param {Record<string, unknown>} doc
 * @param {string} sheetId
 * @param {string} targetKey
 * @param {Record<string, unknown>} [opts]
 */
export function listElasticCandidates(doc, sheetId, targetKey, opts = {}) {
 const anyDoc = /** @type {Record<string, any>} */ (doc);
 const sid = sheetId || anyDoc?.activeSheetId;
 const sheet = anyDoc?.sheets?.[sid];
 const tKey = parseCellKey(targetKey)?.key;
 if (!sheet || !tKey) return {...fail('#REF!', 'Ogiltig målcell.'), candidates: [], defaultByKey: ''};

 const secCheck = isLockedTargetSafe(anyDoc, sid, tKey, null, opts);
 if (!secCheck.safe)
  return {ok: /** @type {false} */ (false), blocked: true, errorCode: secCheck.errorCode, error: secCheck.error, candidates: [], defaultByKey: ''};

 if (!safeStr(sheet.cells?.[tKey]?.raw).trim().startsWith('=')) {
  return {...fail('#VALUE!', `Målcellen ${tKey} måste innehålla en formel (=...).`), candidates: [], defaultByKey: ''};
 }

 const lineage = traceCellLineage(anyDoc, sid, tKey);
 const sens = analyzeSheetSensitivity(anyDoc, sid, tKey, {perturbPct: 0.1, maxInputs: 40, maxTimeMs: 80});
 const {declassifiedSet, taint} = getSecurityContext(anyDoc, sid);
 const usedByOtherLocks = new Set(
  Object.entries(sheet.lockedTargets || {})
   .filter(([lkTarget, lock]) => lock && lock.enabled !== false && lkTarget !== tKey && lock.byKey)
   .map(([, lock]) => parseCellKey(lock.byKey)?.key || lock.byKey)
 );

 const candidates = [];
 const seen = new Set();
 for (const cand of lineage.inputCandidates || []) {
  const k = parseCellKey(cand?.key)?.key;
  if (!k || seen.has(k) || usedByOtherLocks.has(k)) continue;
  seen.add(k);
  const cell = sheet.cells?.[k];
  if (!cell || cell.redacted || cell.invisible || cell.liveRef || parseProbabilisticSpec(safeStr(cell.raw))) continue;
  if (isSecurityProtectedKey(anyDoc, sid, k, taint, declassifiedSet, opts)) continue;

  const drv = sens.byCell?.[k];
  const x0 = Number(cand.value) || 0;
  const localDeriv = drv ? null : measureLocalDerivative(anyDoc, sid, k, x0, tKey);
  const delta = Math.abs(x0) > 1e-9 ? Math.abs(x0) * (sens.perturbPct || 0.1) : 1;
  const impact = drv ? Number(drv.impact) || 0 : localDeriv?.impact || 0;
  candidates.push({
   key: k,
   label: cand.label || k,
   value: x0,
   impact,
   sharePct: drv ? Number(drv.sharePct) || 0 : 0,
   derivative: drv ? impact / delta : localDeriv?.derivative || 0,
   direction: drv?.direction || localDeriv?.direction || 'up'
  });
 }

 candidates.sort((a, b) => b.impact - a.impact || b.derivative - a.derivative || sortKeysGridOrder(a.key, b.key));
 return {ok: /** @type {true} */ (true), blocked: false, targetKey: tKey, candidates, defaultByKey: candidates[0]?.key || ''};
}

/**
 * Väljer automatiskt den elastiska indatacell som har störst känslighet / derivata för `targetKey`.
 * @param {Record<string, unknown>} doc
 * @param {string} sheetId
 * @param {string} targetKey
 * @param {Record<string, unknown>} [opts]
 */
export function pickElasticCandidate(doc, sheetId, targetKey, opts = {}) {
 const res = listElasticCandidates(doc, sheetId, targetKey, opts);
 return res.ok ? res.candidates[0] || null : null;
}

/**
 * Löser ett enskilt låst målvärde baklänges via `solveGoalSeek` med Zero-Leak-spärr.
 * @param {Record<string, unknown>} doc
 * @param {string} sheetId
 * @param {Omit<Partial<LockedTarget>, 'targetValue'> & { targetValue: number | string }} lockSpec
 * @param {Record<string, unknown>} [opts]
 */
export function solveLockedTarget(doc, sheetId, lockSpec, opts = {}) {
 const anyDoc = /** @type {Record<string, any>} */ (doc);
 const sid = sheetId || lockSpec?.sheetId || anyDoc?.activeSheetId;
 const sheet = anyDoc?.sheets?.[sid];
 if (!sheet) return fail('#ERR!', 'Kalkylbladet finns inte.');
 const tKey = parseCellKey(lockSpec?.targetKey)?.key;
 const bKey = parseCellKey(lockSpec?.byKey)?.key;
 if (!tKey) return fail('#REF!', 'Ogiltig målcell.');
 if (!bKey) return fail('#REF!', 'Ingen elastisk indatacell vald.');

 const secCheck = isLockedTargetSafe(anyDoc, sid, tKey, bKey, opts);
 if (!secCheck.safe) return {ok: /** @type {false} */ (false), blocked: true, errorCode: secCheck.errorCode, error: secCheck.error};
 if (sheet.cells?.[bKey]?.liveRef) return fail('#LOCK!', `Live-länkad cell ${bKey} kan inte användas som elastisk hävstång.`);

 const parsedGoal = parseNumericInput(lockSpec?.targetValue);
 if (!parsedGoal) return fail('#VALUE!', 'Låst målvärde måste vara ett giltigt tal.');

 const goal = parsedGoal.numeric;
 const res = solveGoalSeek(anyDoc, {
  sheetId: sid,
  targetKey: tKey,
  targetValue: goal,
  byKey: bKey,
  tolerance: Number.isFinite(Number(lockSpec?.tolerance)) ? Math.max(1e-9, Number(lockSpec.tolerance)) : 1e-6,
  minBound: Number.isFinite(Number(lockSpec?.minBound)) ? Number(lockSpec.minBound) : -1e12,
  maxBound: Number.isFinite(Number(lockSpec?.maxBound)) ? Number(lockSpec.maxBound) : 1e12,
  maxIterations: Number(opts.maxIterations) || 80,
  maxTimeMs: Number(opts.maxTimeMs) || 180
 });
 if (!res?.ok) {
  return fail(res?.errorCode || '#UNSOLVABLE', res?.error || `Låset ${tKey} = ${goal} kunde inte lösas via ${bKey}.`);
 }
 return {
  ok: /** @type {true} */ (true),
  blocked: false,
  sheetId: sid,
  targetKey: tKey,
  byKey: bKey,
  targetValue: goal,
  originalInput: res.originalInput,
  solvedInput: res.solvedInput,
  achievedTarget: res.achievedTarget,
  delta: Number(res.solvedInput) - Number(res.originalInput || 0),
  op: res.op
 };
}

function collectReachableNodes(startKey, adjMap, maxDepth) {
 const visited = new Set([startKey]);
 const queue = [{key: startKey, depth: 0}];
 while (queue.length) {
  const {key, depth} = queue.shift();
  if (depth >= maxDepth) continue;
  for (const nxt of adjMap.get(key) || []) {
   if (!visited.has(nxt)) {
    visited.add(nxt);
    queue.push({key: nxt, depth: depth + 1});
   }
  }
 }
 return visited;
}

/**
 * Beräknar omvända impulskanter (`direction: 'reverse'`) bakåt från låst målcell till elastisk hävstång.
 * @param {Record<string, unknown>} doc
 * @param {string} sheetId
 * @param {string} targetKey
 * @param {string} byKey
 * @param {{ prevEvalCells?: Record<string, { numeric?: number | null }> | null, nextEvalCells?: Record<string, { numeric?: number | null }> | null, inputDelta?: number, maxDepth?: number, maxEdges?: number, actor?: Record<string, unknown> }} [opts]
 * @returns {Array<ImpulseEdge & { delta: number }>}
 */
export function computeReverseImpulseEdges(doc, sheetId, targetKey, byKey, opts = {}) {
 const anyDoc = /** @type {Record<string, any>} */ (doc);
 const tKey = parseCellKey(targetKey)?.key;
 const bKey = parseCellKey(byKey)?.key;
 const maxDepth = Number(opts.maxDepth) || 6;
 const maxEdges = Number(opts.maxEdges) || 28;
 const inputDelta = Number(opts.inputDelta) || 0;
 if (!tKey || !bKey || !anyDoc?.sheets?.[sheetId] || !isLockedTargetSafe(anyDoc, sheetId, tKey, bKey, opts).safe) return [];

 const graph = buildSheetDependencyGraph(anyDoc, sheetId);
 const reachableFromBy = collectReachableNodes(bKey, graph.dependents, maxDepth);
 if (!reachableFromBy.has(tKey)) return [];
 const ancestorsOfTarget = collectReachableNodes(tKey, graph.precedents, maxDepth);
 const pathNodes = new Set([...reachableFromBy].filter(k => ancestorsOfTarget.has(k)));

 /** @type {Array<ImpulseEdge & { delta: number }>} */
 const edges = [];
 const seenEdges = new Set();
 const visited = new Set([tKey]);
 const queue = [{key: tKey, depth: 0}];

 while (queue.length && edges.length < maxEdges) {
  const {key, depth} = queue.shift();
  if (depth >= maxDepth) continue;
  for (const prec of graph.precedents.get(key) || []) {
   if (!pathNodes.has(prec)) continue;
   const sig = `${key}->${prec}`;
   if (!seenEdges.has(sig)) {
    seenEdges.add(sig);
    const prevRec = opts.prevEvalCells?.[prec];
    const nextRec = opts.nextEvalCells?.[prec];
    const hasBothNums = typeof prevRec?.numeric === 'number' && typeof nextRec?.numeric === 'number';
    const nodeDelta = prec === bKey ? inputDelta : hasBothNums ? nextRec.numeric - prevRec.numeric : inputDelta;
    const changed = Math.abs(nodeDelta) > 1e-9 || Math.abs(inputDelta) > 1e-9 || !opts.prevEvalCells || !opts.nextEvalCells;
    edges.push({from: key, to: prec, depth, changed, direction: 'reverse', sheetId, delta: Math.round(nodeDelta * 1e6) / 1e6});
    if (edges.length >= maxEdges) break;
   }
   if (!visited.has(prec) && prec !== bKey) {
    visited.add(prec);
    queue.push({key: prec, depth: depth + 1});
   }
  }
 }
 return edges;
}

function writeSolvedLeverCell(sheet, bKey, solvedInput, actor) {
 sheet.cells = sheet.cells || {};
 sheet.cells[bKey] = {
  ...(sheet.cells[bKey] || {}),
  raw: String(solvedInput),
  ...(actor?.name ? {updatedBy: safeStr(actor.name)} : {}),
  ...(actor?.id ? {updatedById: safeStr(actor.id)} : {})
 };
}

/**
 * Löser och aktiverar ett låst mål (`target:lock`) på ett blad utan att mutera indata-dokumentet vid fel.
 * @param {Record<string, unknown>} doc
 * @param {string} sheetId
 * @param {Record<string, unknown>} op
 * @param {Record<string, unknown>} [actor]
 */
export function applyLockTarget(doc, sheetId, op, actor = {id: 'local', name: 'Användare'}) {
 const anyDoc = /** @type {Record<string, any>} */ (doc);
 const sid = sheetId || safeStr(op?.sheetId) || anyDoc?.activeSheetId;
 const sheet = anyDoc?.sheets?.[sid];
 if (!sheet) return fail('#ERR!', 'Kalkylbladet finns inte.', {doc});
 const tKey = parseCellKey(op?.targetKey)?.key;
 if (!tKey) return fail('#REF!', 'Ogiltig målcell.', {doc});

 const parsedGoal = parseNumericInput(/** @type {string | number} */ (op?.targetValue));
 if (!parsedGoal) return fail('#VALUE!', 'Målvärdet måste vara ett giltigt tal.', {doc});

 let bKey = op?.byKey ? parseCellKey(op.byKey)?.key : '';
 if (!bKey) {
  const picked = listElasticCandidates(anyDoc, sid, tKey, {actor});
  if (!picked.ok) return {...picked, doc};
  bKey = picked.defaultByKey;
 }
 if (!bKey) return fail('#REF!', `Hittade ingen justerbar indatacell för ${tKey}.`, {doc});

 for (const [otherTarget, otherLock] of Object.entries(sheet.lockedTargets || {})) {
  if (otherLock && otherLock.enabled !== false && otherTarget !== tKey && parseCellKey(otherLock.byKey)?.key === bKey) {
   return fail('#CONFLICT', `${bKey} används redan som elastisk hävstång för ${otherTarget}.`, {doc});
  }
 }

 const prevEval = evaluateSheet(anyDoc, sid, {skipFormat: true})?.cells || null;
 const solved = solveLockedTarget(
  anyDoc,
  sid,
  {
   targetKey: tKey,
   targetValue: parsedGoal.numeric,
   byKey: bKey,
   tolerance: op?.tolerance !== undefined ? Number(op.tolerance) : undefined,
   minBound: op?.minBound !== undefined ? Number(op.minBound) : undefined,
   maxBound: op?.maxBound !== undefined ? Number(op.maxBound) : undefined
  },
  {actor}
 );
 if (!solved.ok) return {...solved, doc};

 const nextDoc = structuredClone(anyDoc);
 const nextSheet = nextDoc.sheets[sid];
 writeSolvedLeverCell(nextSheet, bKey, solved.solvedInput, actor);
 const existing = nextSheet.lockedTargets?.[tKey];
 nextSheet.lockedTargets = {...(nextSheet.lockedTargets || {})};
 nextSheet.lockedTargets[tKey] = {
  id: safeStr(op?.id) || existing?.id || `lock_${Date.now().toString(36)}`,
  sheetId: sid,
  targetKey: tKey,
  targetValue: parsedGoal.numeric,
  byKey: bKey,
  enabled: op?.enabled !== false,
  ...(op?.tolerance !== undefined ? {tolerance: Number(op.tolerance)} : {}),
  ...(op?.minBound !== undefined ? {minBound: Number(op.minBound)} : {}),
  ...(op?.maxBound !== undefined ? {maxBound: Number(op.maxBound)} : {}),
  lastSolvedInput: solved.solvedInput,
  lastAchievedTarget: solved.achievedTarget,
  lockedAt: Number(op?.at) || Date.now(),
  lockedBy: safeStr(actor?.name || actor?.id || 'Användare')
 };

 const nextEval = evaluateSheet(nextDoc, sid, {skipFormat: true})?.cells || null;
 const reverseEdges = computeReverseImpulseEdges(nextDoc, sid, tKey, bKey, {
  prevEvalCells: prevEval,
  nextEvalCells: nextEval,
  inputDelta: solved.delta,
  actor
 });
 return {ok: /** @type {true} */ (true), blocked: false, doc: nextDoc, solved, reverseEdges};
}

/**
 * Räknar om alla berörda låsta mål efter en uppströmsändring och producerar omvända impulskanter.
 * Vid olösbart lås eller Zero-Leak-överträdelse avbryts operationen säkert utan korruption.
 * @param {Record<string, unknown>} doc
 * @param {string} sheetId
 * @param {{ changedKeys?: string[], actor?: Record<string, unknown>, prevEvalCells?: Record<string, { numeric?: number | null }> | null, maxTimeMs?: number }} [opts]
 */
export function reconcileLockedTargets(doc, sheetId, opts = {}) {
 const anyDoc = /** @type {Record<string, any>} */ (doc);
 const sid = sheetId || anyDoc?.activeSheetId;
 const sheet = anyDoc?.sheets?.[sid];
 const locksMap = sheet?.lockedTargets;
 const lockEntries = Object.entries(locksMap || {})
  .filter(([, l]) => l && l.enabled !== false)
  .sort(([a], [b]) => sortKeysGridOrder(a, b));
 if (!sheet || lockEntries.length === 0) {
  return {ok: /** @type {true} */ (true), blocked: false, doc, changed: false, solvedLocks: [], reverseEdges: [], sourceKeys: [], targetKeys: []};
 }

 const changedSet = new Set((opts.changedKeys || []).map(k => parseCellKey(k)?.key).filter(Boolean));
 const graph = buildSheetDependencyGraph(anyDoc, sid);
 const prevEval = opts.prevEvalCells || evaluateSheet(anyDoc, sid, {skipFormat: true})?.cells || null;
 const working = structuredClone(anyDoc);
 const solvedLocks = [];
 /** @type {Array<ImpulseEdge & { delta: number }>} */
 const reverseEdges = [];
 const sourceKeys = [];
 const targetKeys = [];

 for (const [rawTKey, lock] of lockEntries) {
  const tKey = parseCellKey(lock.targetKey || rawTKey)?.key;
  const bKey = parseCellKey(lock.byKey)?.key;
  if (!tKey || !bKey) continue;

  if (changedSet.size > 0 && changedSet.has(bKey) && !changedSet.has(tKey) && [...changedSet].every(k => k === bKey)) {
   return fail('#LOCK!', `Cellen ${bKey} är elastisk hävstång för låst mål ${tKey} — lås upp målet för att redigera den manuellt.`, {doc});
  }

  const lineage = traceCellLineage(working, sid, tKey);
  const affectsLock =
   changedSet.size === 0 ||
   changedSet.has(tKey) ||
   [...changedSet].some(ck => ck !== bKey && (lineage.precedents.includes(ck) || graph.dependents.get(ck)?.has(tKey)));
  if (!affectsLock) continue;

  const solved = solveLockedTarget(working, sid, {...lock, targetKey: tKey, byKey: bKey}, {actor: opts.actor, maxTimeMs: opts.maxTimeMs});
  if (!solved.ok) return {...solved, doc};

  const wSheet = working.sheets[sid];
  if (safeStr(wSheet.cells?.[bKey]?.raw) !== String(solved.solvedInput)) {
   writeSolvedLeverCell(wSheet, bKey, solved.solvedInput, opts.actor);
   changedSet.add(bKey);
  }
  wSheet.lockedTargets[rawTKey] = {...lock, targetKey: tKey, byKey: bKey, lastSolvedInput: solved.solvedInput, lastAchievedTarget: solved.achievedTarget};
  solvedLocks.push(solved);

  const nextEval = evaluateSheet(working, sid, {skipFormat: true})?.cells || null;
  const rev = computeReverseImpulseEdges(working, sid, tKey, bKey, {
   prevEvalCells: prevEval,
   nextEvalCells: nextEval,
   inputDelta: solved.delta,
   actor: opts.actor
  });
  if (rev.length > 0) {
   reverseEdges.push(...rev);
   sourceKeys.push(tKey);
   for (const edge of rev) if (!targetKeys.includes(edge.to)) targetKeys.push(edge.to);
  }
 }

 return {
  ok: /** @type {true} */ (true),
  blocked: false,
  doc: solvedLocks.length > 0 ? working : doc,
  changed: solvedLocks.length > 0,
  solvedLocks,
  reverseEdges,
  sourceKeys,
  targetKeys
 };
}
