// Direkt manipulation av grafer ("Dra i kurvan") för Concept | Ark:
// Kartlägger pekarkoordinat -> snäppt målvärde samt styr direkt redigering av talcell eller baklängeslösning via Goal Seek.
// Ren ESM utan DOM-beroenden; blockerar skyddade (redacted) och live-länkade celler.

import {traceCellLineage} from './deps.mjs';
import {parseCellKey} from './formula.mjs';
import {solveGoalSeek} from './goalSeek.mjs';

const safeStr = v => (v === null || v === undefined ? '' : String(v));

/**
 * Beräknar smart avrundningsstegstorlek utifrån diagrammets värdespann.
 * @param {number} span
 * @param {{ fine?: boolean }} [opts]
 * @returns {number}
 */
export function computeSmartChartStep(span, {fine = false} = {}) {
 const absSpan = Math.abs(Number(span) || 0);
 if (!Number.isFinite(absSpan) || absSpan <= 0) return fine ? 0.1 : 1;
 const rawStep = absSpan / (fine ? 400 : 50);
 const pow10 = Math.pow(10, Math.floor(Math.log10(rawStep)));
 const frac = rawStep / pow10;
 let nice = 1;
 if (frac >= 5) nice = 5;
 else if (frac >= 2) nice = 2;
 const step = nice * pow10;
 return Math.round(step * 1e8) / 1e8;
}

/**
 * Konverterar SVG-koordinat inom plotten till ett snäppt målvärde.
 * @param {{ chartType: string, localX: number, localY: number, plotMeta: { padL: number, padT: number, plotW: number, plotH: number, min: number, max: number }, fine?: boolean }} opts
 * @returns {number}
 */
export function pixelToChartValue({chartType, localX, localY, plotMeta, fine = false}) {
 const padL = Number(plotMeta?.padL) || 0;
 const padT = Number(plotMeta?.padT) || 0;
 const plotW = Math.max(1, Number(plotMeta?.plotW) || 100);
 const plotH = Math.max(1, Number(plotMeta?.plotH) || 100);
 const min = Number.isFinite(Number(plotMeta?.min)) ? Number(plotMeta.min) : 0;
 const max = Number.isFinite(Number(plotMeta?.max)) ? Number(plotMeta.max) : 100;
 const span = max === min ? Math.max(1, Math.abs(max) || 1) : max - min;

 let rawVal;
 if (chartType === 'hbar') {
  const ratio = (Number(localX) - padL) / plotW;
  const clamped = Math.max(0, Math.min(1.5, ratio));
  rawVal = min + clamped * span;
 } else {
  const ratio = (Number(localY) - padT) / plotH;
  const clamped = Math.max(-0.5, Math.min(1.25, ratio));
  rawVal = max - clamped * span;
 }

 const step = computeSmartChartStep(span, {fine});
 const snapped = step > 0 ? Math.round(rawVal / step) * step : rawVal;
 return Math.round(snapped * 1e6) / 1e6;
}

/**
 * Avgör om en datapunkt i ett diagram kan redigeras direkt (indatacell) eller baklänges via Goal Seek (formelcell).
 * Blockerar alltid skyddade (redacted) och live-länkade celler.
 * @param {Record<string, any>} doc
 * @param {string} sheetId
 * @param {string} targetCellKey
 */
export function resolveChartPointEditTarget(doc, sheetId, targetCellKey) {
 const sheet = doc?.sheets?.[sheetId];
 const parsed = parseCellKey(targetCellKey);
 if (!sheet || !parsed) {
  return {editable: false, mode: null, targetKey: '', driverKey: '', candidates: [], reason: 'Ogiltig målcell.'};
 }
 const canon = parsed.key;
 const cell = sheet.cells?.[canon];
 if (cell?.redacted) {
  return {editable: false, mode: null, targetKey: canon, driverKey: '', candidates: [], reason: 'Skyddad cell kan inte ändras från diagram.'};
 }
 if (cell?.liveRef) {
  return {editable: false, mode: null, targetKey: canon, driverKey: '', candidates: [], reason: 'Live-länkad cell kan inte dras direkt.'};
 }

 const raw = safeStr(cell?.raw).trim();
 if (!raw.startsWith('=')) {
  return {
   editable: true,
   mode: 'direct',
   targetKey: canon,
   driverKey: canon,
   candidates: []
  };
 }

 const lineage = traceCellLineage(doc, sheetId, canon);
 const safeCandidates = (lineage.inputCandidates || []).filter(cand => {
  const c = sheet.cells?.[cand?.key];
  return Boolean(cand?.key && c && !c.redacted && !c.liveRef);
 });
 if (!safeCandidates.length) {
  return {
   editable: false,
   mode: 'goalseek',
   targetKey: canon,
   driverKey: '',
   candidates: [],
   reason: 'Ingen justerbar indatacell hittades uppströms.'
  };
 }

 return {
  editable: true,
  mode: 'goalseek',
  targetKey: canon,
  driverKey: safeCandidates[0].key,
  candidates: safeCandidates
 };
}

/**
 * Beräknar resulterande `cell:set`-operation vid grafdragning (antingen direkt eller via solveGoalSeek).
 * @param {Record<string, any>} doc
 * @param {string} sheetId
 * @param {{ editable: boolean, mode: string | null, targetKey: string, driverKey: string }} targetInfo
 * @param {number} nextValue
 * @param {{ driverKey?: string | null, maxTimeMs?: number }} [opts]
 */
export function computeChartDragUpdate(doc, sheetId, targetInfo, nextValue, {driverKey = null, maxTimeMs = 45} = {}) {
 if (!targetInfo?.editable || !Number.isFinite(Number(nextValue))) {
  return {
   ok: false,
   mode: targetInfo?.mode || null,
   targetKey: targetInfo?.targetKey || '',
   driverKey: targetInfo?.driverKey || '',
   error: 'Kan inte uppdatera denna datapunkt.'
  };
 }

 const numVal = Math.round(Number(nextValue) * 1e6) / 1e6;
 if (targetInfo.mode === 'direct') {
  return {
   ok: true,
   mode: 'direct',
   targetKey: targetInfo.targetKey,
   driverKey: targetInfo.targetKey,
   solvedInput: numVal,
   achievedTarget: numVal,
   op: {
    type: 'cell:set',
    sheetId,
    key: targetInfo.targetKey,
    raw: String(numVal)
   }
  };
 }

 const chosenDriver = driverKey || targetInfo.driverKey;
 if (!chosenDriver) {
  return {ok: false, mode: 'goalseek', targetKey: targetInfo.targetKey, driverKey: '', error: 'Saknar styrvariabel.'};
 }
 const solved = solveGoalSeek(doc, {
  sheetId,
  targetKey: targetInfo.targetKey,
  targetValue: numVal,
  byKey: chosenDriver,
  maxTimeMs,
  maxIterations: 40
 });
 if (!solved?.ok) {
  return {
   ok: false,
   mode: 'goalseek',
   targetKey: targetInfo.targetKey,
   driverKey: chosenDriver,
   error: solved?.error || 'Kunde inte lösa baklänges till önskat värde.'
  };
 }
 return {
  ok: true,
  mode: 'goalseek',
  targetKey: targetInfo.targetKey,
  driverKey: chosenDriver,
  solvedInput: solved.solvedInput,
  achievedTarget: solved.achievedTarget,
  op: solved.op
 };
}
