// 60 fps cell-scrubbing (Alt + horisontellt pekardrag) för Concept | Ark (T-1770).
// rAF-throttlad lokal simulering utan server-spam; committar EN atomisk op vid pointerup för exakt 1-stegs Ctrl+Z.

import {evaluateSheet, parseCellKey, parseNumericInput} from '../formula.mjs';
import {parseProbabilisticSpec} from '../probSpec.mjs';
import {isLockedTargetSafe, reconcileLockedTargets, solveLockedTarget} from '../reverseSolve.mjs';

const safeStr = v => (v === null || v === undefined ? '' : String(v));

function roundClean(num) {
 if (!Number.isFinite(num)) return 0;
 return Math.round(num * 1e6) / 1e6;
}

function formatHudNum(num, colType = 'number') {
 if (!Number.isFinite(num)) return '';
 if (colType === 'percent') {
  const pct = Math.round(num * 1000) / 10;
  return `${new Intl.NumberFormat('sv-SE', {maximumFractionDigits: 2}).format(pct).replace(/\u00a0/g, ' ')} %`;
 }
 return new Intl.NumberFormat('sv-SE', {maximumFractionDigits: 4}).format(num).replace(/\u00a0/g, ' ');
}

/** Beräknar smart stegstorlek utifrån basvärde, kolumntyp och finjustering (Shift). */
export function computeScrubStep(baseValue, {colType = 'number', fine = false} = {}) {
 const absV = Math.abs(Number(baseValue) || 0);
 if (colType === 'percent') return fine ? 0.001 : 0.01;
 if (absV === 0) return fine ? 0.1 : 1;
 if (absV < 1) return fine ? 0.001 : 0.01;
 if (absV < 20) return fine ? 0.01 : 0.1;
 if (absV < 200) return fine ? 0.1 : 1;
 const rawStep = absV / (fine ? 500 : 100);
 const pow10 = Math.pow(10, Math.floor(Math.log10(rawStep)));
 const frac = rawStep / pow10;
 const nice = frac >= 5 ? 5 : frac >= 2 ? 2 : 1;
 return roundClean(nice * pow10);
}

/** Formaterar scrubbat tal till cellens råsträng och bevarar %-suffix vid behov. */
export function formatScrubRaw(nextNum, origRaw = '', colType = 'number') {
 const clean = roundClean(nextNum);
 const trimmed = safeStr(origRaw).trim();
 if (trimmed.endsWith('%') || (colType === 'percent' && trimmed === '')) {
  const pct = Math.round(clean * 10000) / 100;
  return `${pct}%`;
 }
 return String(clean);
}

/** Kontrollerar om en cell kan scrubbas med Alt+drag (inklusive Zero-Leak-spärr). */
export function canScrubCell(doc, sheetId, key, evaluatedCells = null) {
 const anyDoc = /** @type {Record<string, any>} */ (doc);
 const sheet = anyDoc?.sheets?.[sheetId];
 const canon = parseCellKey(key)?.key;
 if (!sheet || !canon) return {ok: false, blocked: false, reason: 'Ogiltig cell.'};

 const cell = sheet.cells?.[canon];
 if (cell?.redacted) {
  return {ok: false, blocked: true, reason: 'Skyddad cell kan inte justeras.'};
 }
 if (cell?.liveRef) {
  return {ok: false, blocked: false, reason: 'Live-länkad cell kan inte justeras direkt.'};
 }
 const raw = safeStr(cell?.raw).trim();
 if (raw && parseProbabilisticSpec(raw)) {
  return {ok: false, blocked: false, reason: 'Osäkerhetsintervall kan inte scrubbas som ett tal.'};
 }

 const parsed = parseCellKey(canon);
 const colType = parsed ? sheet.columns?.[String(parsed.col)]?.type || 'text' : 'text';
 const lock = sheet.lockedTargets?.[canon];
 if (lock && lock.enabled !== false) {
  const sec = isLockedTargetSafe(anyDoc, sheetId, canon, lock.byKey);
  if (!sec.safe) return {ok: false, blocked: true, reason: sec.error};
  return {
   ok: true,
   blocked: false,
   mode: 'locked-target',
   key: canon,
   colType,
   origRaw: raw,
   startValue: Number(lock.targetValue) || 0,
   lock
  };
 }

 for (const otherLock of Object.values(sheet.lockedTargets || {})) {
  if (otherLock && otherLock.enabled !== false && parseCellKey(otherLock.byKey)?.key === canon) {
   return {
    ok: false,
    blocked: false,
    reason: `Cellen ${canon} är elastisk hävstång för låst mål ${otherLock.targetKey}.`
   };
  }
 }

 if (raw.startsWith('=')) {
  return {ok: false, blocked: false, reason: 'Lås formelcellen (Alt+L) för att dra i resultatet.'};
 }

 const evalCells = evaluatedCells || evaluateSheet(anyDoc, sheetId, {skipFormat: true})?.cells || {};
 const rec = evalCells[canon];
 const num = typeof rec?.numeric === 'number' && Number.isFinite(rec.numeric) ? rec.numeric : parseNumericInput(raw)?.numeric;
 if (typeof num !== 'number' || !Number.isFinite(num)) {
  return {ok: false, blocked: false, reason: 'Markera en numerisk cell för Alt+drag.'};
 }

 for (const activeLock of Object.values(sheet.lockedTargets || {})) {
  if (!activeLock || activeLock.enabled === false) continue;
  const sec = isLockedTargetSafe(anyDoc, sheetId, activeLock.targetKey, activeLock.byKey);
  if (!sec.safe) return {ok: false, blocked: true, reason: sec.error};
 }

 return {
  ok: true,
  blocked: false,
  mode: 'input',
  key: canon,
  colType,
  origRaw: raw,
  startValue: num,
  lock: null
 };
}

/** Bygger nästa lokala förhandsgranskningsdokument för en scrub-frame utan att mutera `doc`. */
export function buildScrubPreviewState(doc, sheetId, scrubState, nextNum) {
 const anyDoc = /** @type {Record<string, any>} */ (doc);
 const sheet = anyDoc?.sheets?.[sheetId];
 if (!sheet || !scrubState) return {ok: false, blocked: false, error: 'Saknar kalkylblad.', previewDoc: null};

 const cleanNum = roundClean(nextNum);
 if (scrubState.mode === 'locked-target') {
  const lock = scrubState.lock;
  const solved = solveLockedTarget(anyDoc, sheetId, {...lock, targetValue: cleanNum}, {maxIterations: 40, maxTimeMs: 16});
  if (!solved.ok) {
   return {ok: false, blocked: solved.blocked, error: 'error' in solved ? solved.error : '', nextNum: cleanNum, previewDoc: null};
  }
  const previewDoc = {
   ...anyDoc,
   sheets: {
    ...anyDoc.sheets,
    [sheetId]: {
     ...sheet,
     cells: {
      ...(sheet.cells || {}),
      [lock.byKey]: {...(sheet.cells?.[lock.byKey] || {}), raw: String(solved.solvedInput)}
     },
     lockedTargets: {
      ...(sheet.lockedTargets || {}),
      [scrubState.key]: {
       ...lock,
       targetValue: cleanNum,
       lastSolvedInput: solved.solvedInput,
       lastAchievedTarget: solved.achievedTarget
      }
     }
    }
   }
  };
  return {ok: true, blocked: false, nextNum: cleanNum, nextRaw: String(cleanNum), previewDoc, solved};
 }

 const nextRaw = formatScrubRaw(cleanNum, scrubState.origRaw, scrubState.colType);
 const candidateDoc = {
  ...anyDoc,
  sheets: {
   ...anyDoc.sheets,
   [sheetId]: {
    ...sheet,
    cells: {
     ...(sheet.cells || {}),
     [scrubState.key]: {...(sheet.cells?.[scrubState.key] || {}), raw: nextRaw}
    }
   }
  }
 };

 if (sheet.lockedTargets && Object.keys(sheet.lockedTargets).length > 0) {
  const rec = reconcileLockedTargets(candidateDoc, sheetId, {changedKeys: [scrubState.key], maxTimeMs: 16});
  if (!rec.ok) {
   return {ok: false, blocked: rec.blocked, error: 'error' in rec ? rec.error : '', nextNum: cleanNum, previewDoc: null};
  }
  return {ok: true, blocked: false, nextNum: cleanNum, nextRaw, previewDoc: rec.doc, solvedLocks: rec.solvedLocks};
 }

 return {ok: true, blocked: false, nextNum: cleanNum, nextRaw, previewDoc: candidateDoc};
}

function ensureScrubHudEl(host, clientX, clientY) {
 let hud = host.shell?.querySelector?.('.a-scrub-hud');
 if (!hud && host.shell) {
  hud = document.createElement('div');
  hud.className = 'a-scrub-hud';
  host.shell.append(hud);
 }
 if (hud) {
  hud.style.left = `${Math.round((clientX || 0) + 14)}px`;
  hud.style.top = `${Math.round((clientY || 0) - 34)}px`;
 }
 return hud || null;
}

function patchScrubDomCells(host, sheet, evalCells, scrubState) {
 if (!host.shell) return;
 for (const td of host.shell.querySelectorAll('.a-cell[data-key]')) {
  const k = td.dataset.key;
  const rec = evalCells[k];
  const baseRec = scrubState.baseEval[k];
  const nextDisp = rec?.error || safeStr(rec?.display ?? '');

  const progFill = td.querySelector('.a-progress-fill');
  const progVal = td.querySelector('.a-progress-val');
  if (progFill && progVal && typeof rec?.numeric === 'number') {
   const pct = Math.max(0, Math.min(100, Math.round(rec.numeric)));
   progFill.style.width = `${pct}%`;
   progVal.textContent = `${pct}%`;
  } else {
   const statusPill = td.querySelector('.a-status-pill');
   if (statusPill) {
    statusPill.textContent = nextDisp;
    statusPill.dataset.status = nextDisp.toLowerCase();
   } else {
    const textEl = td.querySelector('.a-cell-text');
    if (textEl && !textEl.hasAttribute('data-widget-scope')) {
     textEl.textContent = nextDisp;
    }
   }
  }

  delete td.dataset.whatifDelta;
  if (k !== scrubState.key && typeof rec?.numeric === 'number' && typeof baseRec?.numeric === 'number') {
   const delta = rec.numeric - baseRec.numeric;
   if (Math.abs(delta) > 1e-6) td.dataset.whatifDelta = delta > 0 ? 'up' : 'down';
  }
 }
 if (scrubState.key && host.shell.querySelector('.a-fx-input')) {
  const fxInp = host.shell.querySelector('.a-fx-input');
  if (fxInp && host.root?.activeElement !== fxInp) {
   fxInp.value = safeStr(sheet?.cells?.[scrubState.key]?.raw ?? '');
  }
 }
}

/** Exekverar en enskild rAF-frame för mjuk 60 fps lokal simulering. */
export function flushScrubFrame(host) {
 const s = host._scrubState;
 if (!s) return;
 s.rafId = 0;
 if (!s.hasMoved || !host.doc) return;

 const dx = s.pendingX - s.startX;
 const step = computeScrubStep(s.startValue, {colType: s.colType, fine: s.fine});
 const steps = Math.round(dx / 4);
 const nextNum = roundClean(s.startValue + steps * step);
 if (nextNum === s.lastNextNum && s.lastValidResult) {
  ensureScrubHudEl(host, s.pendingX, s.pendingY);
  return;
 }

 const res = buildScrubPreviewState(host.doc, s.sheetId, s, nextNum);
 const hud = ensureScrubHudEl(host, s.pendingX, s.pendingY);
 if (!res.ok) {
  if (hud) {
   hud.classList.add('is-error');
   hud.textContent = `${res.error || 'Olösbart värde'}`;
  }
  return;
 }

 s.lastValidResult = res;
 s.lastNextNum = nextNum;
 host.scrubPreviewDoc = res.previewDoc;
 host._evalDocRef = null;
 const previewSheet = res.previewDoc.sheets?.[s.sheetId];
 const evalCells = evaluateSheet(res.previewDoc, s.sheetId)?.cells || {};
 patchScrubDomCells(host, previewSheet, evalCells, s);

 if (hud) {
  hud.classList.remove('is-error');
  const diff = roundClean(nextNum - s.startValue);
  const sign = diff > 0 ? '+' : '';
  if (s.mode === 'locked-target' && res.solved) {
   hud.textContent = `${s.key}: ${formatHudNum(nextNum, s.colType)} · ${s.lock.byKey} → ${formatHudNum(res.solved.solvedInput)}`;
  } else {
   const lockHint = res.solvedLocks?.[0] ? ` · ${res.solvedLocks[0].byKey} → ${formatHudNum(res.solvedLocks[0].solvedInput)}` : '';
   hud.textContent = `${s.key}: ${formatHudNum(nextNum, s.colType)} (${sign}${formatHudNum(diff, s.colType)})${lockHint}`;
  }
 }
}

/** Startar Alt+horisontellt pekardrag (scrubbing) på en cell. */
export function startCellScrub(host, key, e) {
 const sheet = host.activeSheet();
 if (!sheet || !host.doc || !host.canMutateDoc?.()) {
  if (host.isTimeTraveling?.()) host.showTimeTravelReadOnlyToast?.();
  return false;
 }
 const baseEval = host.evaluatedSheet?.(sheet.id)?.cells || evaluateSheet(host.workingDoc(), sheet.id)?.cells || {};
 const check = canScrubCell(host.doc, sheet.id, key, baseEval);
 if (!check.ok) {
  host.showToast?.(check.reason);
  return false;
 }

 host._altTapClean = false;
 host.clearXrayHold?.();
 host._scrubState = {
  sheetId: sheet.id,
  key: check.key,
  mode: check.mode,
  colType: check.colType,
  origRaw: check.origRaw,
  startValue: check.startValue,
  lock: check.lock,
  baseEval,
  startX: Number(e?.clientX) || 0,
  pendingX: Number(e?.clientX) || 0,
  pendingY: Number(e?.clientY) || 0,
  fine: Boolean(e?.shiftKey),
  hasMoved: false,
  rafId: 0,
  lastNextNum: check.startValue,
  lastValidResult: null
 };
 host.shell?.classList?.add('is-scrubbing');
 host.shell?.querySelector?.(`.a-cell[data-key="${check.key}"]`)?.classList?.add('is-scrub-target');
 return true;
}

/** Köar en rAF-uppdatering under aktivt scrub-drag (60 fps batching, 0 server-anrop). */
export function updateCellScrub(host, e) {
 const s = host._scrubState;
 if (!s) return false;
 s.pendingX = Number(e?.clientX) || s.pendingX;
 s.pendingY = Number(e?.clientY) || s.pendingY;
 s.fine = Boolean(e?.shiftKey);
 if (Math.abs(s.pendingX - s.startX) >= 3) s.hasMoved = true;
 if (!s.hasMoved) return true;
 if (!s.rafId) {
  const raf = typeof globalThis.requestAnimationFrame === 'function' ? globalThis.requestAnimationFrame : cb => setTimeout(cb, 16);
  s.rafId = raf(() => flushScrubFrame(host));
 }
 return true;
}

function cleanupScrubUi(host) {
 const s = host._scrubState;
 if (s?.rafId) {
  const caf = typeof globalThis.cancelAnimationFrame === 'function' ? globalThis.cancelAnimationFrame : clearTimeout;
  caf(s.rafId);
 }
 host._scrubState = null;
 host.scrubPreviewDoc = null;
 host._evalDocRef = null;
 host.shell?.classList?.remove('is-scrubbing');
 host.shell?.querySelectorAll?.('.is-scrub-target')?.forEach(el => el.classList.remove('is-scrub-target'));
 host.shell?.querySelector?.('.a-scrub-hud')?.remove?.();
}

/** Avslutar scrub-drag och committar EN atomisk op så Ctrl+Z alltid återställer i 1 steg. */
export function finishCellScrub(host) {
 const s = host._scrubState;
 if (!s) return false;
 if (s.hasMoved) flushScrubFrame(host);
 const {mode, sheetId, key, hasMoved, startValue, lastNextNum, lastValidResult, origRaw, colType, lock} = s;
 cleanupScrubUi(host);

 if (!hasMoved || !lastValidResult?.ok || lastNextNum === startValue) {
  host.render?.();
  return false;
 }

 if (mode === 'locked-target' && lock) {
  host.sendOp({
   type: 'target:lock',
   sheetId,
   targetKey: key,
   targetValue: lastNextNum,
   byKey: lock.byKey
  });
  host.showToast?.(`Låst mål ${key} = ${formatHudNum(lastNextNum, colType)} (Ctrl+Z ångrar)`);
  return true;
 }

 const nextRaw = formatScrubRaw(lastNextNum, origRaw, colType);
 host.sendOp({
  type: 'cell:set',
  sheetId,
  key,
  raw: nextRaw
 });
 host.showToast?.(`${key} = ${nextRaw} (Ctrl+Z ångrar)`);
 return true;
}

/** Avbryter pågående scrub utan att skicka någon operation. */
export function cancelCellScrub(host) {
 if (!host._scrubState) return false;
 cleanupScrubUi(host);
 host.render?.();
 return true;
}
