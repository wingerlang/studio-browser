// Import, auto-typning och tvåvägsexport för CSV, TSV och tabulär JSON i Concept | Ark.
// Ren ESM utan Node-beroenden så både webbläsare, server och tester kan dela exakt samma motor.

import {cellKey, colIndexToLabel, evaluateWorkbook, parseCellKey, parseNumericInput} from './formula.mjs';
import {parseProbabilisticSpec} from './probSpec.mjs';

/**
 * Skydda CSV mot Excel-formelinjektion (=, +, -, @, tab, cr).
 * Rena tal (t.ex. "-42.5" eller "-1200") bevaras oförändrade.
 * @param {unknown} value
 * @returns {string}
 */
export function sanitizeCsvCell(value) {
 const s = String(value ?? '');
 if (!s) return '';
 if (/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(s.trim())) return s;
 if (/^[=+\-@\t\r]/.test(s)) return `'${s}`;
 return s;
}

const safeStr = v => (v === null || v === undefined ? '' : String(v));
const MAX_IMPORT_ROWS = 500;
const MAX_IMPORT_COLS = 52;

/**
 * Identifiera format ('csv' | 'tsv' | 'json') utifrån filnamn och innehåll.
 * @param {string} [filename]
 * @param {string} [text]
 * @returns {'csv' | 'tsv' | 'json'}
 */
export function detectDataFileFormat(filename = '', text = '') {
 const low = safeStr(filename).trim().toLowerCase();
 if (low.endsWith('.json')) return 'json';
 if (low.endsWith('.tsv')) return 'tsv';
 if (low.endsWith('.csv')) return 'csv';
 const trimmed = safeStr(text)
  .replace(/^\uFEFF/, '')
  .trimStart();
 if (trimmed.startsWith('{') || trimmed.startsWith('[')) return 'json';
 const delim = detectCsvDelimiter(trimmed);
 return delim === '\t' ? 'tsv' : 'csv';
}

/**
 * Detektera trolig fältavgränsare (',' | ';' | '\t') utanför citattecken i CSV/TSV-text.
 * @param {string} [text]
 * @returns {',' | ';' | '\t'}
 */
export function detectCsvDelimiter(text = '') {
 const clean = safeStr(text).replace(/^\uFEFF/, '');
 const sampleLines = clean
  .split(/\r?\n/)
  .filter(l => l.trim() !== '')
  .slice(0, 12);
 if (!sampleLines.length) return ',';
 /** @type {Array<',' | ';' | '\t'>} */
 const candidates = [',', ';', '\t'];
 /** @type {',' | ';' | '\t'} */
 let best = ',';
 let bestScore = -1;

 for (const delim of candidates) {
  const counts = [];
  for (const line of sampleLines) {
   let inQuotes = false;
   let c = 0;
   for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
     if (inQuotes && line[i + 1] === '"') i++;
     else inQuotes = !inQuotes;
    } else if (!inQuotes && ch === delim) {
     c++;
    }
   }
   counts.push(c);
  }
  const nonZero = counts.filter(n => n > 0);
  if (!nonZero.length) continue;
  const first = counts[0];
  const consistent = counts.filter(n => n === first && n > 0).length;
  const score = consistent * 100 + nonZero.reduce((a, b) => a + b, 0);
  if (score > bestScore) {
   bestScore = score;
   best = delim;
  }
 }
 return best;
}

/**
 * Fullständig RFC 4180 CSV/TSV-parser med stöd för BOM, flerradiga citerade fält och escaped "".
 * @param {string} text
 * @param {{ delimiter?: 'auto' | ',' | ';' | '\t' }} [opts]
 * @returns {{ delimiter: ',' | ';' | '\t', rows: string[][] }}
 */
export function parseCsvRecords(text, {delimiter = 'auto'} = {}) {
 const clean = safeStr(text).replace(/^\uFEFF/, '');
 const delim = delimiter && delimiter !== 'auto' ? delimiter : detectCsvDelimiter(clean);
 if (!clean.trim()) return {delimiter: delim, rows: []};

 /** @type {string[][]} */
 const rows = [];
 /** @type {string[]} */
 let row = [];
 let field = '';
 let inQuotes = false;

 for (let i = 0; i < clean.length; i++) {
  const ch = clean[i];
  if (inQuotes) {
   if (ch === '"' && clean[i + 1] === '"') {
    field += '"';
    i++;
   } else if (ch === '"') {
    inQuotes = false;
   } else {
    field += ch;
   }
   continue;
  }
  if (ch === '"') {
   inQuotes = true;
   continue;
  }
  if (ch === delim) {
   row.push(field);
   field = '';
   continue;
  }
  if (ch === '\r' || ch === '\n') {
   if (ch === '\r' && clean[i + 1] === '\n') i++;
   row.push(field);
   rows.push(row);
   row = [];
   field = '';
   continue;
  }
  field += ch;
 }
 if (field !== '' || row.length > 0) {
  row.push(field);
  rows.push(row);
 }
 while (rows.length > 0 && rows[rows.length - 1].every(v => v === '')) {
  rows.pop();
 }
 return {delimiter: delim, rows};
}

function jsonCellToString(val) {
 if (val === null || val === undefined) return '';
 if (typeof val === 'boolean') return val ? 'true' : 'false';
 if (typeof val === 'number') return Number.isFinite(val) ? String(val) : '';
 if (typeof val === 'object') return JSON.stringify(val);
 return String(val);
}

/**
 * Tolka tabulär JSON: array av objekt, array av arrayer, omsluten `{ data|rows|items: [...] }`, eller nyckel-värde-objekt.
 * @param {string} text
 * @returns {{ ok: boolean, error?: string, shape?: string, wrapperKey?: string | null, extraRoot?: Record<string, unknown> | null, hasHeader?: boolean, headers: string[], rows: string[][] }}
 */
export function parseTabularJson(text) {
 const clean = safeStr(text)
  .replace(/^\uFEFF/, '')
  .trim();
 if (!clean) return {ok: false, error: 'JSON-filen är tom.', headers: [], rows: []};
 let data;
 try {
  data = JSON.parse(clean);
 } catch {
  return {ok: false, error: 'Ogiltig JSON-syntax — kunde inte tolka filen.', headers: [], rows: []};
 }

 let targetArr = null;
 let shape = 'array-of-objects';
 /** @type {string | null} */
 let wrapperKey = null;
 /** @type {Record<string, unknown> | null} */
 let extraRoot = null;

 if (Array.isArray(data)) {
  targetArr = data;
 } else if (data && typeof data === 'object') {
  const preferredKeys = ['rows', 'data', 'items', 'records', 'entries', 'results'];
  let foundKey = preferredKeys.find(k => Array.isArray(data[k])) || null;
  if (!foundKey) {
   const arrKeys = Object.keys(data).filter(k => Array.isArray(data[k]));
   if (arrKeys.length === 1) foundKey = arrKeys[0];
  }
  if (foundKey) {
   targetArr = data[foundKey];
   wrapperKey = foundKey;
   shape = 'wrapped-array';
   extraRoot = {};
   for (const [k, v] of Object.entries(data)) {
    if (k !== foundKey) extraRoot[k] = v;
   }
  } else {
   const entries = Object.entries(data);
   if (!entries.length) return {ok: false, error: 'JSON-objektet innehåller inga fält.', headers: [], rows: []};
   return {
    ok: true,
    shape: 'key-value-object',
    wrapperKey: null,
    extraRoot: null,
    hasHeader: true,
    headers: ['Nyckel', 'Värde'],
    rows: entries.map(([k, v]) => [k, jsonCellToString(v)])
   };
  }
 } else {
  return {ok: false, error: 'JSON måste vara en array eller ett tabellobjekt.', headers: [], rows: []};
 }

 if (!Array.isArray(targetArr) || targetArr.length === 0) {
  return {ok: false, error: 'JSON-listan innehåller inga rader.', headers: [], rows: []};
 }

 if (Array.isArray(targetArr[0])) {
  const maxCols = Math.max(1, ...targetArr.map(r => (Array.isArray(r) ? r.length : 1)));
  const firstRow = targetArr[0];
  const looksLikeHeader =
   firstRow.length > 0 &&
   firstRow.every(v => typeof v === 'string' && v.trim() !== '') &&
   targetArr.length > 1 &&
   targetArr.slice(1).some(r => Array.isArray(r) && r.some(v => typeof v === 'number' || typeof v === 'boolean'));
  const headers = looksLikeHeader
   ? Array.from({length: maxCols}, (_, c) => jsonCellToString(firstRow[c]) || colIndexToLabel(c))
   : Array.from({length: maxCols}, (_, c) => colIndexToLabel(c));
  const dataRows = (looksLikeHeader ? targetArr.slice(1) : targetArr).map(r =>
   Array.from({length: maxCols}, (_, c) => jsonCellToString(Array.isArray(r) ? r[c] : undefined))
  );
  return {
   ok: true,
   shape: shape === 'wrapped-array' ? 'wrapped-arrays' : 'array-of-arrays',
   wrapperKey,
   extraRoot,
   hasHeader: looksLikeHeader,
   headers,
   rows: dataRows
  };
 }

 if (targetArr.every(item => item === null || typeof item !== 'object' || Array.isArray(item))) {
  return {
   ok: true,
   shape,
   wrapperKey,
   extraRoot,
   hasHeader: true,
   headers: ['Värde'],
   rows: targetArr.map(v => [jsonCellToString(v)])
  };
 }

 // Array av objekt -> union av nycklar i uppträdandeordning
 /** @type {string[]} */
 const headers = [];
 const seen = new Set();
 for (const item of targetArr) {
  if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
  for (const key of Object.keys(item)) {
   if (!seen.has(key)) {
    seen.add(key);
    headers.push(key);
   }
  }
 }
 const rows = targetArr.map(item =>
  item && typeof item === 'object' && !Array.isArray(item) ? headers.map(h => jsonCellToString(item[h])) : headers.map(() => '')
 );
 return {ok: true, shape, wrapperKey, extraRoot, hasHeader: true, headers, rows};
}

/**
 * Inferera Ark-kolumntyp och kolumnbredd för varje importerad kolumn.
 * @param {string[]} headers
 * @param {string[][]} rows
 * @returns {Record<string, { title: string, type: string, width: number }>}
 */
export function inferColumnSchemas(headers, rows) {
 /** @type {Record<string, { title: string, type: string, width: number }>} */
 const columns = {};
 for (let c = 0; c < headers.length; c++) {
  const title = safeStr(headers[c]).trim() || colIndexToLabel(c);
  const vals = [];
  let maxLen = title.length;
  for (const r of rows) {
   const v = safeStr(r[c]).trim();
   if (v) {
    vals.push(v);
    if (v.length > maxLen) maxLen = v.length;
   }
  }
  let type = 'text';
  if (vals.length > 0) {
   if (vals.every(v => /^(true|false|sant|falskt|ja|nej)$/i.test(v))) type = 'checkbox';
   else if (vals.every(v => /^\d{4}-\d{2}-\d{2}$/.test(v))) type = 'date';
   else if (vals.some(v => parseProbabilisticSpec(v)) && vals.every(v => parseProbabilisticSpec(v) || parseNumericInput(v))) {
    type = 'probabilistic';
   } else {
    const parsed = vals.map(v => parseNumericInput(v));
    if (parsed.every(Boolean)) {
     const kinds = parsed.map(p => p?.kind);
     if (kinds.every(k => k === 'percent')) type = 'percent';
     else if (kinds.some(k => k === 'currency') && kinds.every(k => k === 'currency' || k === 'number')) type = 'currency';
     else type = 'number';
    }
   }
  }
  columns[String(c)] = {
   title: title.slice(0, 60),
   type,
   width: Math.max(95, Math.min(240, maxLen * 8 + 36))
  };
 }
 return columns;
}

function deriveSheetNameFromFilename(filename) {
 const base = safeStr(filename)
  .replace(/^.*[\\/]/, '')
  .replace(/\.(csv|tsv|json)$/i, '')
  .trim();
 return (base || 'Importerad data').slice(0, 40);
}

/**
 * Tolka en CSV-, TSV- eller tabulär JSON-fil till en färdig Ark-importspecifikation med rundresa-metadata.
 * @param {string} text
 * @param {{ filename?: string, format?: 'auto' | 'csv' | 'tsv' | 'json', delimiter?: 'auto' | ',' | ';' | '\t' }} [opts]
 */
export function parseDataFileToArkSpec(text, {filename = 'data.csv', format = 'auto', delimiter = 'auto'} = {}) {
 const detectedFormat = format && format !== 'auto' ? format : detectDataFileFormat(filename, text);
 const sheetName = deriveSheetNameFromFilename(filename);

 /** @type {string[]} */
 let headers = [];
 /** @type {string[][]} */
 let rows = [];
 let hasHeader = true;
 /** @type {Record<string, unknown>} */
 let meta = {format: detectedFormat, filename: safeStr(filename) || `data.${detectedFormat}`};

 if (detectedFormat === 'json') {
  const res = parseTabularJson(text);
  if (!res.ok) return {ok: false, error: res.error || 'Kunde inte läsa JSON-filen.'};
  headers = res.headers;
  rows = res.rows;
  hasHeader = res.hasHeader !== false;
  meta = {
   ...meta,
   shape: res.shape || 'array-of-objects',
   wrapperKey: res.wrapperKey || null,
   extraRoot: res.extraRoot || null,
   hasHeader
  };
 } else {
  const res = parseCsvRecords(text, {delimiter: delimiter !== 'auto' ? delimiter : detectedFormat === 'tsv' ? '\t' : 'auto'});
  if (!res.rows.length) return {ok: false, error: 'Filen innehåller inga rader att öppna.'};
  const maxCols = Math.max(1, ...res.rows.map(r => r.length));
  headers = Array.from({length: maxCols}, (_, c) => safeStr(res.rows[0]?.[c]).trim() || colIndexToLabel(c));
  rows = res.rows.slice(1).map(r => Array.from({length: maxCols}, (_, c) => safeStr(r[c])));
  hasHeader = true;
  meta = {...meta, delimiter: res.delimiter, hasHeader: true};
 }

 const colCountRaw = headers.length;
 const rowCountRaw = rows.length + (hasHeader ? 1 : 0);
 const truncatedCols = colCountRaw > MAX_IMPORT_COLS;
 const truncatedRows = rowCountRaw > MAX_IMPORT_ROWS;

 const cappedHeaders = headers.slice(0, MAX_IMPORT_COLS);
 const maxDataRows = Math.max(0, MAX_IMPORT_ROWS - (hasHeader ? 1 : 0));
 const cappedRows = rows.slice(0, maxDataRows).map(r => r.slice(0, MAX_IMPORT_COLS));
 const columns = inferColumnSchemas(cappedHeaders, cappedRows);

 return {
  ok: true,
  format: detectedFormat,
  sheetName,
  hasHeader,
  headers: cappedHeaders,
  rows: cappedRows,
  columns,
  rowCount: Math.max(5, Math.min(MAX_IMPORT_ROWS, cappedRows.length + (hasHeader ? 1 : 0) + 2)),
  colCount: Math.max(3, Math.min(MAX_IMPORT_COLS, cappedHeaders.length)),
  truncated: truncatedCols || truncatedRows,
  originalRowCount: rowCountRaw,
  originalColCount: colCountRaw,
  meta
 };
}

/**
 * Bygg atomiska Ark-operationer (`ops`) för att importera en parsad dataspecifikation som nytt blad eller ersätta aktuellt blad.
 * @param {any} spec
 * @param {{ target?: 'new-sheet' | 'replace-sheet', sheetId?: string | null, existingSheet?: any }} [opts]
 * @returns {Array<Record<string, unknown>>}
 */
export function buildImportOpsFromDataSpec(spec, {target = 'new-sheet', sheetId = null, existingSheet = null} = {}) {
 if (!spec?.ok) return [];
 const sid = sheetId || (target === 'new-sheet' ? `sheet_file_${Date.now().toString(36)}` : existingSheet?.id || 'sheet_1');
 /** @type {Array<Record<string, unknown>>} */
 const ops = [];

 if (target === 'new-sheet') {
  ops.push({
   type: 'sheet:add',
   id: sid,
   name: spec.sheetName || 'Importerad data',
   rowCount: spec.rowCount || 25,
   colCount: spec.colCount || 10
  });
 }

 const clearChanges = [];
 if (target === 'replace-sheet' && existingSheet?.cells) {
  for (const k of Object.keys(existingSheet.cells)) {
   clearChanges.push({key: k, clear: true, skipHistory: true});
  }
 }

 const writeChanges = [];
 let rowOffset = 0;
 if (spec.hasHeader !== false && Array.isArray(spec.headers) && spec.headers.length) {
  spec.headers.forEach((h, c) => {
   writeChanges.push({key: cellKey(c, 0), raw: safeStr(h), bold: true, skipHistory: true});
  });
  rowOffset = 1;
 }
 (spec.rows || []).forEach((row, rIdx) => {
  row.forEach((val, cIdx) => {
   const s = safeStr(val);
   if (s !== '') writeChanges.push({key: cellKey(cIdx, rIdx + rowOffset), raw: s, skipHistory: true});
  });
 });

 const allChanges = [...clearChanges, ...writeChanges];
 if (allChanges.length) ops.push({type: 'cell:batch', sheetId: sid, changes: allChanges});

 for (const [colIdx, colMeta] of Object.entries(spec.columns || {})) {
  ops.push({type: 'col:update', sheetId: sid, col: Number(colIdx), patch: colMeta});
 }
 ops.push({type: 'sheet:setFrozen', sheetId: sid, frozenRows: spec.hasHeader !== false ? 1 : 0});
 return ops;
}

function computeUsedBoundsLocal(sheet) {
 let minCol = Infinity;
 let maxCol = -1;
 let minRow = Infinity;
 let maxRow = -1;
 for (const k of Object.keys(sheet?.cells || {})) {
  const p = parseCellKey(k);
  if (!p) continue;
  if (p.col < minCol) minCol = p.col;
  if (p.col > maxCol) maxCol = p.col;
  if (p.row < minRow) minRow = p.row;
  if (p.row > maxRow) maxRow = p.row;
 }
 return maxRow < 0 || maxCol < 0 ? null : {minCol, maxCol, minRow, maxRow};
}

function resolveRawExportScalar(cell, evalRec, colType, isHeaderRow = false) {
 const rawStr = safeStr(cell?.raw);
 if (!rawStr) return '';
 if (isHeaderRow && !rawStr.startsWith('=')) return rawStr;
 if (!rawStr.startsWith('=') && parseProbabilisticSpec(rawStr)) return rawStr;
 if (colType === 'checkbox') {
  if (evalRec?.value === true || /^(true|1|sant|ja)$/i.test(rawStr.trim())) return true;
  if (evalRec?.value === false || /^(false|0|falskt|nej)$/i.test(rawStr.trim())) return false;
 }
 if (typeof evalRec?.numeric === 'number' && Number.isFinite(evalRec.numeric)) {
  return evalRec.numeric;
 }
 return rawStr.startsWith('=') ? safeStr(evalRec?.display ?? evalRec?.value ?? '') : rawStr;
}

function escapeDelimitedField(value, delim, sanitizeFormulas) {
 const str = safeStr(value);
 const safe = sanitizeFormulas ? sanitizeCsvCell(str) : str;
 if (safe.includes(delim) || /["\r\n]/.test(safe)) {
  return `"${safe.replace(/"/g, '""')}"`;
 }
 return safe;
}

/**
 * Serialisera ett Ark-blad tillbaka till RFC 4180 CSV/TSV med bevarad avgränsare.
 * @param {any} doc
 * @param {string | null} [sheetId]
 * @param {{ delimiter?: ',' | ';' | '\t', sanitizeFormulas?: boolean }} [opts]
 * @returns {string}
 */
export function serializeSheetToCsv(doc, sheetId = null, {delimiter = ',', sanitizeFormulas = true} = {}) {
 const sid = sheetId || doc?.activeSheetId || doc?.sheetOrder?.[0];
 const sheet = doc?.sheets?.[sid];
 if (!sheet) return '';
 const bounds = computeUsedBoundsLocal(sheet);
 if (!bounds) return '';
 const evalCells = evaluateWorkbook(doc).sheets?.[sid]?.cells || {};
 const frozenRows = Math.max(0, Number(sheet.frozenRows) || 0);
 const lines = [];
 for (let r = bounds.minRow; r <= bounds.maxRow; r++) {
  const rowFields = [];
  const isHeaderRow = (frozenRows > 0 && r < frozenRows) || (frozenRows === 0 && r === bounds.minRow && bounds.maxRow > bounds.minRow);
  for (let c = bounds.minCol; c <= bounds.maxCol; c++) {
   const k = cellKey(c, r);
   const cell = sheet.cells?.[k];
   const colType = sheet.columns?.[String(c)]?.type || 'text';
   const val = resolveRawExportScalar(cell, evalCells[k], colType, isHeaderRow);
   const strVal = typeof val === 'boolean' ? (val ? 'true' : 'false') : safeStr(val);
   rowFields.push(escapeDelimitedField(strVal, delimiter, sanitizeFormulas));
  }
  lines.push(rowFields.join(delimiter));
 }
 return lines.join('\r\n');
}

function toJsonNativeValue(val) {
 if (typeof val === 'boolean' || typeof val === 'number') return val;
 const s = safeStr(val);
 if (s === '') return null;
 if ((s.startsWith('{') && s.endsWith('}')) || (s.startsWith('[') && s.endsWith(']'))) {
  try {
   return JSON.parse(s);
  } catch {
   return s;
  }
 }
 return s;
}

/**
 * Serialisera ett Ark-blad tillbaka till tabulär JSON (bevarar ursprunglig JSON-form vid tvåvägssparande).
 * @param {any} doc
 * @param {string | null} [sheetId]
 * @param {{ shape?: string, wrapperKey?: string | null, extraRoot?: Record<string, unknown> | null, hasHeader?: boolean }} [meta]
 * @returns {string}
 */
export function serializeSheetToJson(doc, sheetId = null, meta = {}) {
 const sid = sheetId || doc?.activeSheetId || doc?.sheetOrder?.[0];
 const sheet = doc?.sheets?.[sid];
 if (!sheet) return '[]';
 const bounds = computeUsedBoundsLocal(sheet);
 if (!bounds) return meta?.shape === 'key-value-object' ? '{}' : '[]';

 const evalCells = evaluateWorkbook(doc).sheets?.[sid]?.cells || {};
 const shape = meta?.shape || 'array-of-objects';
 const hasHeader = meta?.hasHeader !== false;

 const headers = [];
 for (let c = bounds.minCol; c <= bounds.maxCol; c++) {
  const topKey = cellKey(c, bounds.minRow);
  const rawTop = safeStr(sheet.cells?.[topKey]?.raw).trim();
  const dispTop = rawTop && !rawTop.startsWith('=') ? rawTop : safeStr(evalCells[topKey]?.display).trim();
  headers.push(dispTop || sheet.columns?.[String(c)]?.title || colIndexToLabel(c));
 }

 const startRow = hasHeader && bounds.maxRow > bounds.minRow ? bounds.minRow + 1 : bounds.minRow;
 const matrix = [];
 for (let r = startRow; r <= bounds.maxRow; r++) {
  const rowVals = [];
  for (let c = bounds.minCol; c <= bounds.maxCol; c++) {
   const k = cellKey(c, r);
   const cell = sheet.cells?.[k];
   const colType = sheet.columns?.[String(c)]?.type || 'text';
   rowVals.push(toJsonNativeValue(resolveRawExportScalar(cell, evalCells[k], colType)));
  }
  matrix.push(rowVals);
 }

 if (shape === 'key-value-object') {
  /** @type {Record<string, unknown>} */
  const kv = {};
  for (const row of matrix) {
   const key = safeStr(row[0]).trim();
   if (key) kv[key] = row.length > 1 ? row[1] : null;
  }
  return JSON.stringify(kv, null, 2);
 }

 if (shape === 'array-of-arrays' || shape === 'wrapped-arrays') {
  const arr = hasHeader && bounds.maxRow > bounds.minRow ? [headers, ...matrix] : matrix;
  if (shape === 'wrapped-arrays' && meta?.wrapperKey) {
   return JSON.stringify({...(meta.extraRoot || {}), [meta.wrapperKey]: arr}, null, 2);
  }
  return JSON.stringify(arr, null, 2);
 }

 const objects = matrix.map(row => {
  /** @type {Record<string, unknown>} */
  const obj = {};
  headers.forEach((h, idx) => {
   obj[h] = row[idx] ?? null;
  });
  return obj;
 });

 if (shape === 'wrapped-array' && meta?.wrapperKey) {
  return JSON.stringify({...(meta.extraRoot || {}), [meta.wrapperKey]: objects}, null, 2);
 }
 return JSON.stringify(objects, null, 2);
}
