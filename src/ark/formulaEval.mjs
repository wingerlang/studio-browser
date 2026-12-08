// Arbetsboks-, blad- och snabbkalkylutvärdering för Concept | Ark.

import {createFormulaEvalContext, evalStaticCell} from './formulaEvalCtx.mjs';
import {evalExpressionTokens} from './formulaExprEval.mjs';
import {formatCellValue} from './formulaFormat.mjs';
import {ArkFormulaError, cellKey, isArkError, parseCellKey} from './formulaRanges.mjs';
import {tokenizeFormula} from './formulaTokens.mjs';
import {resolveGroupEstimateEvalRecord} from './groupEstimate.mjs';

/** Utvärdera hela arbetsboken med memoisering och direkt/indirekt cykelskydd. */
export function evaluateWorkbook(doc, opts = {}) {
 const sheets = doc?.sheets || {};
 const sheetOrder = Array.isArray(doc?.sheetOrder) && doc.sheetOrder.length ? doc.sheetOrder.filter(id => sheets[id]) : Object.keys(sheets);
 const byName = new Map();
 for (const sid of sheetOrder) {
  const name = String(sheets[sid]?.name ?? sid)
   .trim()
   .toLowerCase();
  byName.set(name, sid);
  byName.set(String(sid).toLowerCase(), sid);
 }

 const memo = new Map(); // `${sid}!${key}` -> evaluated cell record
 const visiting = opts.visiting instanceof Set ? opts.visiting : new Set();
 const docId = opts.docId || doc?.id || '';
 const now = opts.now instanceof Date ? opts.now : new Date();
 const guestActor = Boolean(
  opts.actor && (opts.actor.role === 'guest' || opts.actor.isGuest === true || opts.actor.via === 'name' || String(opts.actor.id || '').startsWith('g:'))
 );
 const constList = Array.isArray(opts.constants) ? opts.constants : opts.constants && typeof opts.constants === 'object' ? Object.values(opts.constants) : [];

 function resolveSheetId(nameOrId, fallbackSheetId) {
  if (!nameOrId) return fallbackSheetId;
  const hit = byName.get(String(nameOrId).trim().toLowerCase());
  return hit || null;
 }

 function evalCell(sid, key) {
  const canon = parseCellKey(key)?.key || String(key).toUpperCase();
  const fullId = `${sid}!${canon}`;
  const visitId = docId ? `${docId}:${fullId}` : fullId;
  if (memo.has(fullId)) return memo.get(fullId);

  const sheet = sheets[sid];
  const cell = sheet?.cells?.[canon];
  if (opts.cellValueOverrides?.has(fullId)) {
   const ov = opts.cellValueOverrides.get(fullId);
   const num = typeof ov === 'number' && Number.isFinite(ov) ? ov : null;
   const rec = {raw: cell?.raw ?? '', value: ov, display: '', error: null, numeric: num, isFormula: false, isProbabilistic: true};
   memo.set(fullId, rec);
   return rec;
  }
  const parsedKey = parseCellKey(canon);
  const rawColMeta = parsedKey ? sheet?.columns?.[String(parsedKey.col)] || {} : {};
  const colMeta = cell?.format && cell.format !== rawColMeta.type ? {...rawColMeta, decimals: undefined} : rawColMeta;
  const colType = cell?.format || rawColMeta.type || 'text';
  const rawVal = cell?.raw;
  const rawStr = rawVal === undefined || rawVal === null ? '' : String(rawVal);

  if (!rawStr.startsWith('=')) {
   const geRec = resolveGroupEstimateEvalRecord(doc, sheet, canon, colType, colMeta, opts);
   if (geRec) {
    memo.set(fullId, geRec);
    return geRec;
   }
  }
  if (!cell || cell.raw === undefined || cell.raw === null || cell.raw === '') {
   const empty = {raw: '', value: '', display: '', error: null, numeric: null, isFormula: false};
   memo.set(fullId, empty);
   return empty;
  }

  if (!rawStr.startsWith('=')) {
   const rec = evalStaticCell({doc, sid, canon, cell, rawVal, rawStr, colType, colMeta, now, opts});
   memo.set(fullId, rec);
   return rec;
  }

  if (visiting.has(visitId)) {
   throw new ArkFormulaError('#CYCLE!');
  }

  visiting.add(visitId);
  try {
   const tokens = tokenizeFormula(rawStr.slice(1));
   const ctx = createFormulaEvalContext({
    doc,
    sheets,
    sheetOrder,
    sid,
    sheet,
    canon,
    fullId,
    docId,
    now,
    opts,
    visiting,
    guestActor,
    constList,
    resolveSheetId,
    evalCell
   });

   const rawResult = evalExpressionTokens(tokens, ctx);
   const value = rawResult && rawResult.__range ? (rawResult.values[0] ?? '') : rawResult;
   const error = isArkError(value) ? value : null;
   const numeric = typeof value === 'number' && Number.isFinite(value) ? value : null;
   const assertion = ctx.cellAssertion && typeof value === 'boolean' ? ctx.cellAssertion : null;
   const probSpec = ctx.cellProbSpec || null;
   const display = opts.skipFormat
    ? ''
    : error
      ? error
      : assertion
        ? assertion.passed
         ? assertion.okLabel
         : `✕ ${assertion.message}`
        : formatCellValue(value, colType, colMeta);
   const rec = {
    raw: rawStr,
    value,
    display,
    error,
    numeric,
    isFormula: true,
    ...(assertion ? {assertion} : {}),
    ...(probSpec ? {isProbabilistic: true, probSpec} : {})
   };
   memo.set(fullId, rec);
   return rec;
  } catch (err) {
   const code = err instanceof ArkFormulaError ? err.code : '#ERR!';
   const rec = {raw: rawStr, value: code, display: code, error: code, numeric: null, isFormula: true};
   memo.set(fullId, rec);
   return rec;
  } finally {
   visiting.delete(visitId);
  }
 }

 const outSheets = {};
 if (opts.onlyFullIds instanceof Set) {
  for (const fullId of opts.onlyFullIds) {
   const bang = fullId.indexOf('!');
   if (bang <= 0) continue;
   const sid = fullId.slice(0, bang);
   const key = fullId.slice(bang + 1);
   if (!sheets[sid]) continue;
   if (!outSheets[sid]) outSheets[sid] = {id: sid, name: sheets[sid].name, cells: {}};
   outSheets[sid].cells[key] = evalCell(sid, key);
  }
  return {sheets: outSheets};
 }
 for (const sid of sheetOrder) {
  const sheet = sheets[sid];
  const cells = {};
  const keys = new Set([...Object.keys(sheet.cells || {}), ...Object.keys(sheet.groupEstimates || {})]);
  for (const key of keys) {
   cells[key] = evalCell(sid, key);
  }
  outSheets[sid] = {id: sid, name: sheet.name, cells};
 }
 return {sheets: outSheets};
}

/** Utvärdera ett enskilt blad (använder hela arbetsboken för tvärbladsreferenser). */
export function evaluateSheet(doc, sheetId, opts = {}) {
 const wb = evaluateWorkbook(doc, opts);
 return wb.sheets[sheetId] || {id: sheetId, name: '', cells: {}};
}

/** Förhandsgranska resultatet av en pågående formel utan att ändra originaldokumentet. */
export function previewFormulaResult(doc, sheetId, targetKey, draftFormula, opts = {}) {
 if (!doc || !sheetId || !doc.sheets?.[sheetId]) return null;
 const raw = String(draftFormula ?? '');
 if (!raw.startsWith('=')) return null;
 const parsed = parseCellKey(targetKey);
 const canon = parsed?.key || String(targetKey || 'A1').toUpperCase();
 const sheet = doc.sheets[sheetId];
 const previewDoc = {
  ...doc,
  sheets: {
   ...doc.sheets,
   [sheetId]: {
    ...sheet,
    cells: {
     ...(sheet.cells || {}),
     [canon]: {raw}
    }
   }
  }
 };
 const wb = evaluateWorkbook(previewDoc, opts);
 const rec = wb.sheets?.[sheetId]?.cells?.[canon];
 return rec ? {display: rec.display, value: rec.value, numeric: rec.numeric, error: rec.error} : null;
}

/**
 * Smalnar av ett markerat område (t.ex. 3 hela rader) till de numeriska cellerna inom markeringen
 * och föreslår placeringsmål nedanför respektive till höger.
 */
export function resolveSmartRangeForQuickCalc(sheet, evalCells = {}, bounds = {c1: 0, c2: 0, r1: 0, r2: 0}) {
 const c1 = Math.min(bounds.c1 ?? 0, bounds.c2 ?? 0);
 const c2 = Math.max(bounds.c1 ?? 0, bounds.c2 ?? 0);
 const r1 = Math.min(bounds.r1 ?? 0, bounds.r2 ?? 0);
 const r2 = Math.max(bounds.r1 ?? 0, bounds.r2 ?? 0);
 const frozen = sheet?.frozenRows || 0;

 const collectNumeric = skipFrozen => {
  const hits = [];
  for (let r = r1; r <= r2; r++) {
   if (skipFrozen && r < frozen) continue;
   for (let c = c1; c <= c2; c++) {
    const k = cellKey(c, r);
    const rec = evalCells?.[k];
    if (!rec || rec.display === '') continue;
    if ((typeof rec.numeric === 'number' && Number.isFinite(rec.numeric)) || (typeof rec.value === 'number' && Number.isFinite(rec.value))) {
     hits.push({c, r, k});
    }
   }
  }
  return hits;
 };

 let hits = collectNumeric(true);
 if (!hits.length) hits = collectNumeric(false);

 if (hits.length > 0) {
  const nc1 = Math.min(...hits.map(h => h.c));
  const nc2 = Math.max(...hits.map(h => h.c));
  const nr1 = Math.min(...hits.map(h => h.r));
  const nr2 = Math.max(...hits.map(h => h.r));
  const rangeRef = nc1 === nc2 && nr1 === nr2 ? cellKey(nc1, nr1) : `${cellKey(nc1, nr1)}:${cellKey(nc2, nr2)}`;
  return {
   c1: nc1,
   c2: nc2,
   r1: nr1,
   r2: nr2,
   rangeRef,
   belowKey: cellKey(nc1, nr2 + 1),
   rightKey: cellKey(nc2 + 1, nr1),
   numCount: hits.length
  };
 }

 const rangeRef = c1 === c2 && r1 === r2 ? cellKey(c1, r1) : `${cellKey(c1, r1)}:${cellKey(c2, r2)}`;
 return {
  c1,
  c2,
  r1,
  r2,
  rangeRef,
  belowKey: cellKey(c1, r2 + 1),
  rightKey: cellKey(c2 + 1, r1),
  numCount: 0
 };
}

/** Bygg en snabbräkningsformel t.ex. '=SUMMA(C2:C4)'. */
export function buildQuickCalcFormula(fnName, rangeRef) {
 const fn =
  String(fnName || 'SUMMA')
   .trim()
   .toUpperCase() || 'SUMMA';
 return `=${fn}(${rangeRef})`;
}
