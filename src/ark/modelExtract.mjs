// Extrahering av använda gränser, tabellområden och KPI:er för Concept | Ark.

import {evaluateWorkbook} from './formulaEval.mjs';
import {cellKey, colIndexToLabel, parseCellKey, parseRangeRef} from './formulaRanges.mjs';
import {safeStr} from './modelState.mjs';

/** Beräkna den använda rektangeln (bounding box) i ett blad. */
export function getSheetUsedBounds(sheet) {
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
 if (maxRow < 0 || maxCol < 0) return null;
 return {minCol, maxCol, minRow, maxRow};
}

/** Extrahera ett beräknat tabellområde (headers + rows) för visning, export eller Magic Finder. */
export function extractArkRangeTable(doc, sheetId = null, rangeStr = null) {
 const sid = sheetId || doc?.activeSheetId || doc?.sheetOrder?.[0];
 const sheet = doc?.sheets?.[sid];
 if (!sheet) return {title: doc?.title || 'Ark', sheetId: sid || '', sheetName: '', range: '', headers: [], rows: []};

 const wb = evaluateWorkbook(doc);
 const evalCells = wb.sheets?.[sid]?.cells || {};

 let c1;
 let c2;
 let r1;
 let r2;
 if (rangeStr) {
  const parsed = parseRangeRef(rangeStr, sheet.name);
  if (!parsed) return {title: sheet.name, sheetId: sid, sheetName: sheet.name, range: '', headers: [], rows: []};
  c1 = parsed.start.col;
  c2 = parsed.end.col;
  r1 = parsed.start.row;
  r2 = parsed.end.row;
 } else {
  const bounds = getSheetUsedBounds(sheet);
  if (!bounds) return {title: sheet.name, sheetId: sid, sheetName: sheet.name, range: '', headers: [], rows: []};
  c1 = bounds.minCol;
  c2 = bounds.maxCol;
  r1 = bounds.minRow;
  r2 = bounds.maxRow;
 }

 const headers = [];
 for (let c = c1; c <= c2; c++) {
  const topKey = cellKey(c, r1);
  const topVal = evalCells[topKey]?.display;
  headers.push(topVal || sheet.columns?.[String(c)]?.title || colIndexToLabel(c));
 }

 const rows = [];
 const startDataRow = r2 > r1 ? r1 + 1 : r1;
 if (r2 > r1) {
  for (let r = startDataRow; r <= r2; r++) {
   const row = [];
   for (let c = c1; c <= c2; c++) {
    const rec = evalCells[cellKey(c, r)];
    row.push(rec ? rec.display : '');
   }
   rows.push(row);
  }
 }

 return {
  title: `${doc?.title || 'Concept | Ark'} · ${sheet.name}`,
  sheetId: sid,
  sheetName: sheet.name,
  range: `${cellKey(c1, r1)}:${cellKey(c2, r2)}`,
  headers,
  rows
 };
}

/** Extrahera alla publicerade KPI-celler (eller automatiska summeringsformler som fallback). */
export function extractArkKpis(doc, sheetId = null) {
 const wb = evaluateWorkbook(doc);
 const targetIds = sheetId ? [sheetId] : doc?.sheetOrder || Object.keys(doc?.sheets || {});
 const explicit = [];
 const fallback = [];

 for (const sid of targetIds) {
  const sheet = doc?.sheets?.[sid];
  if (!sheet) continue;
  const evalCells = wb.sheets?.[sid]?.cells || {};
  const seenKeys = new Set();

  // 1. Celler markerade med kpi: true
  for (const [k, cell] of Object.entries(sheet.cells || {})) {
   if (!cell.kpi) continue;
   const p = parseCellKey(k);
   const colHeader = p ? safeStr(sheet.cells?.[cellKey(p.col, 0)]?.raw || sheet.columns?.[String(p.col)]?.title) : '';
   const rowLabel = p ? safeStr(sheet.cells?.[cellKey(0, p.row)]?.raw) : '';
   const rec = evalCells[k] || {raw: cell.raw, value: cell.raw, display: cell.raw, error: null};
   const label = cell.kpiLabel || [rowLabel, colHeader].filter(Boolean).join(' · ') || `${sheet.name} ${k}`;
   seenKeys.add(k);
   explicit.push({
    id: `${sid}!${k}`,
    sheetId: sid,
    sheetName: sheet.name,
    key: k,
    label,
    raw: rec.raw,
    value: rec.value,
    display: rec.display || rec.raw,
    error: rec.error
   });
  }

  // 2. Namngivna KPI-områden
  for (const nr of Object.values(sheet.namedRanges || {})) {
   if (nr.kind !== 'kpi') continue;
   const parsed = parseRangeRef(nr.range, sheet.name);
   if (!parsed) continue;
   const k = parsed.start.key;
   if (seenKeys.has(k)) continue;
   const rec = evalCells[k] || {raw: '', value: '', display: '', error: null};
   seenKeys.add(k);
   explicit.push({
    id: `${sid}!${k}`,
    sheetId: sid,
    sheetName: sheet.name,
    key: k,
    label: nr.name || `${sheet.name} ${k}`,
    raw: rec.raw,
    value: rec.value,
    display: rec.display || rec.raw,
    error: rec.error
   });
  }

  // 3. Fallback: summeringsformler (SUM / AVERAGE) om inga explicita KPI:er finns i bladet
  if (explicit.length === 0) {
   for (const [k, cell] of Object.entries(sheet.cells || {})) {
    if (!cell.raw?.startsWith('=') || seenKeys.has(k)) continue;
    if (!/=(?:SUM|SUMMA|AVERAGE|MEDEL|COUNT|ANTAL|MAX|MIN)\b/i.test(cell.raw)) continue;
    const p = parseCellKey(k);
    const colHeader = p ? safeStr(sheet.cells?.[cellKey(p.col, 0)]?.raw || sheet.columns?.[String(p.col)]?.title) : '';
    const rowLabel = p ? safeStr(sheet.cells?.[cellKey(0, p.row)]?.raw) : '';
    const rec = evalCells[k];
    if (!rec) continue;
    fallback.push({
     id: `${sid}!${k}`,
     sheetId: sid,
     sheetName: sheet.name,
     key: k,
     label: [rowLabel, colHeader].filter(Boolean).join(' · ') || `${sheet.name} ${k}`,
     raw: rec.raw,
     value: rec.value,
     display: rec.display,
     error: rec.error
    });
   }
  }
 }

 return explicit.length > 0 ? explicit : fallback;
}
