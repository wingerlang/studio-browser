// Strukturerade sökbara & sorteringsbara tabeller för Concept | Ark.
// Ren ESM utan DOM-beroenden så både webbläsare, server och tester kan dela exakt samma tabell-logik.

import {remapSheetCellMetadata} from './cellSecurityShift.mjs';
import {cellKey, parseCellKey, parseNumericInput, parseRangeRef, shiftFormulaReferences} from './formula.mjs';

const safeStr = v => (v === null || v === undefined ? '' : String(v));

/** Tolka en tabells range till {c1, c2, r1, r2}. */
export function parseTableBounds(table, sheetName = null) {
 if (!table || typeof table !== 'object') return null;
 const parsed = parseRangeRef(table.range, sheetName);
 if (!parsed) return null;
 return {
  c1: parsed.start.col,
  c2: parsed.end.col,
  r1: parsed.start.row,
  r2: parsed.end.row
 };
}

/** Hitta tabellen som omsluter cellen (col, row), eller null. */
export function findTableAtCell(sheet, col, row) {
 if (!sheet?.tables || typeof sheet.tables !== 'object') return null;
 for (const tbl of Object.values(sheet.tables)) {
  const b = parseTableBounds(tbl, sheet.name);
  if (!b) continue;
  if (col >= b.c1 && col <= b.c2 && row >= b.r1 && row <= b.r2) {
   return tbl;
  }
 }
 return null;
}

/** Hitta tabellen för aktiv cell eller överlappande cellmarkering, annars null. */
export function findSelectedTable(sheet, bounds = null, activeCell = null) {
 if (!sheet?.tables || typeof sheet.tables !== 'object') return null;
 if (activeCell) {
  const hit = findTableAtCell(sheet, activeCell.col, activeCell.row);
  if (hit) return hit;
 }
 if (bounds) {
  for (const tbl of Object.values(sheet.tables)) {
   const b = parseTableBounds(tbl, sheet.name);
   if (!b) continue;
   if (bounds.c1 <= b.c2 && bounds.c2 >= b.c1 && bounds.r1 <= b.r2 && bounds.r2 >= b.r1) {
    return tbl;
   }
  }
 }
 return null;
}

/** Kontrollera om en rad i ett område har minst en icke-tom cell inom [c1..c2]. */
function rowHasData(sheet, row, c1, c2) {
 for (let c = c1; c <= c2; c++) {
  if (safeStr(sheet?.cells?.[cellKey(c, row)]?.raw).trim() !== '') return true;
 }
 return false;
}

/**
 * Expandera från en aktiv cell (t.ex. C3) till det sammanhängande rektangulära datablocket runt omkring den.
 * Används när användaren markerat en ensam cell och klickar "Skapa tabell" eller "Skapa diagram".
 */
export function findContiguousDataBounds(sheet, startCol = 0, startRow = 0) {
 if (!sheet?.cells) return {c1: startCol, c2: startCol, r1: startRow, r2: startRow};
 const hasVal = (c, r) => safeStr(sheet.cells?.[cellKey(c, r)]?.raw).trim() !== '';
 if (!hasVal(startCol, startRow)) {
  return {c1: startCol, c2: startCol, r1: startRow, r2: startRow};
 }

 const maxCols = Math.max(10, Number(sheet.colCount) || 10);
 const maxRows = Math.max(25, Number(sheet.rowCount) || 25);

 let c1 = startCol;
 let c2 = startCol;
 let r1 = startRow;
 let r2 = startRow;

 while (r1 > 0 && hasVal(startCol, r1 - 1)) r1--;
 while (r2 + 1 < maxRows && hasVal(startCol, r2 + 1)) r2++;

 // Expandera horisontellt över angränsande kolumner som har innehåll i [r1..r2]
 let expanded = true;
 while (expanded) {
  expanded = false;
  if (c1 > 0) {
   let colHasAny = false;
   for (let r = r1; r <= r2; r++) {
    if (hasVal(c1 - 1, r)) {
     colHasAny = true;
     break;
    }
   }
   if (colHasAny) {
    c1--;
    expanded = true;
   }
  }
  if (c2 + 1 < maxCols) {
   let colHasAny = false;
   for (let r = r1; r <= r2; r++) {
    if (hasVal(c2 + 1, r)) {
     colHasAny = true;
     break;
    }
   }
   if (colHasAny) {
    c2++;
    expanded = true;
   }
  }
  if (r1 > 0 && rowHasData(sheet, r1 - 1, c1, c2)) {
   r1--;
   expanded = true;
  }
  if (r2 + 1 < maxRows && rowHasData(sheet, r2 + 1, c1, c2)) {
   r2++;
   expanded = true;
  }
 }

 return {c1, c2, r1, r2};
}

/**
 * Beräkna lokal sök- & filter-synlighet för en tabell.
 * Returnerar dolda rader, antal matchningar och unika cellvärden per kolumn för filter-popover.
 */
export function getTableRowVisibility(sheet, evalCells, table, filterState = null) {
 const bounds = parseTableBounds(table, sheet?.name);
 if (!bounds) {
  return {hiddenRows: new Set(), visibleCount: 0, totalCount: 0, uniqueValuesByCol: new Map()};
 }
 const {c1, c2, r1, r2} = bounds;
 const totalsRow = table.showTotalsRow && r2 > r1 + 1 ? r2 : null;
 const lastDataRow = totalsRow !== null ? totalsRow - 1 : r2;

 const query = safeStr(filterState?.query).trim().toLowerCase();
 const colFilters = filterState?.colFilters && typeof filterState.colFilters === 'object' ? filterState.colFilters : {};

 const uniqueValuesByCol = new Map();
 for (let c = c1; c <= c2; c++) {
  uniqueValuesByCol.set(c, []);
 }
 const uniqueSeen = new Map();
 for (let c = c1; c <= c2; c++) uniqueSeen.set(c, new Set());

 const hiddenRows = new Set();
 let totalCount = 0;
 let visibleCount = 0;

 for (let r = r1 + 1; r <= lastDataRow; r++) {
  totalCount++;
  let rowText = '';
  let matchesColFilters = true;

  for (let c = c1; c <= c2; c++) {
   const k = cellKey(c, r);
   const rec = evalCells?.[k];
   const raw = safeStr(sheet?.cells?.[k]?.raw);
   const disp = safeStr(rec?.display ?? raw).trim();

   if (!uniqueSeen.get(c).has(disp)) {
    uniqueSeen.get(c).add(disp);
    uniqueValuesByCol.get(c).push(disp);
   }

   if (disp || raw) rowText += ` ${disp} ${raw}`;

   const allowed = colFilters[c] || colFilters[String(c)];
   if (allowed instanceof Set && !allowed.has(disp)) {
    matchesColFilters = false;
   }
  }

  const matchesQuery = !query || rowText.toLowerCase().includes(query);
  if (matchesColFilters && matchesQuery) {
   visibleCount++;
  } else {
   hiddenRows.add(r);
  }
 }

 for (const [c, vals] of uniqueValuesByCol.entries()) {
  vals.sort((a, b) => a.localeCompare(b, 'sv'));
  uniqueValuesByCol.set(c, vals);
 }

 return {hiddenRows, visibleCount, totalCount, uniqueValuesByCol};
}

/**
 * Sortera dataraderna i en strukturerad tabell [c1..c2, (r1+1)..lastDataRow] utan att rubba rubrikrad eller summeringsrad.
 */
export function sortTableRowsInSheet(sheet, evaluatedCells, table, col, dir = 'asc') {
 const bounds = parseTableBounds(table, sheet?.name);
 if (!bounds) return false;
 const {c1, c2, r1, r2} = bounds;
 const colIdx = Math.max(c1, Math.min(c2, Math.trunc(Number(col) || c1)));
 const direction = dir === 'desc' ? -1 : 1;

 const hasTotals = Boolean(table.showTotalsRow && r2 > r1 + 1);
 const startDataRow = r1 + 1;
 const lastDataRow = hasTotals ? r2 - 1 : r2;
 if (lastDataRow <= startDataRow) return false;

 const expectedLen = lastDataRow - startDataRow + 1;
 const hasValidOrigin = Array.isArray(table.sortOriginOrder) && table.sortOriginOrder.length === expectedLen;

 const rowSnapshots = [];
 for (let r = startDataRow; r <= lastDataRow; r++) {
  const cols = {};
  for (let c = c1; c <= c2; c++) {
   const k = cellKey(c, r);
   if (sheet.cells?.[k] || evaluatedCells?.[k]) {
    cols[c] = {cell: sheet.cells?.[k] ? {...sheet.cells[k]} : null, evalRec: evaluatedCells?.[k] || null};
   }
  }
  const idx = r - startDataRow;
  rowSnapshots.push({oldRow: r, origRow: hasValidOrigin ? table.sortOriginOrder[idx] : r, cols});
 }

 const getKey = snap => {
  const entry = snap.cols[colIdx];
  if (!entry) return {empty: true, num: null, str: ''};
  const val = entry.evalRec ? entry.evalRec.value : entry.cell?.raw;
  if (val === '' || val === null || val === undefined) return {empty: true, num: null, str: ''};
  if (typeof val === 'number' && Number.isFinite(val)) return {empty: false, num: val, str: String(val)};
  const p = parseNumericInput(val);
  if (p && p.kind !== 'boolean') return {empty: false, num: p.numeric, str: String(val)};
  return {empty: false, num: null, str: String(val).toLowerCase()};
 };

 const sorted = [...rowSnapshots].sort((a, b) => {
  const ka = getKey(a);
  const kb = getKey(b);
  if (ka.empty && kb.empty) return a.origRow - b.origRow;
  if (ka.empty) return 1;
  if (kb.empty) return -1;
  if (ka.num !== null && kb.num !== null) {
   if (ka.num !== kb.num) return (ka.num - kb.num) * direction;
   return a.origRow - b.origRow;
  }
  const cmp = ka.str.localeCompare(kb.str, 'sv');
  if (cmp !== 0) return cmp * direction;
  return a.origRow - b.origRow;
 });

 for (let r = startDataRow; r <= lastDataRow; r++) {
  for (let c = c1; c <= c2; c++) {
   delete sheet.cells[cellKey(c, r)];
  }
 }

 const rowMap = new Map();
 sorted.forEach((snap, idx) => {
  const targetRow = startDataRow + idx;
  rowMap.set(snap.oldRow, targetRow);
  const dRow = targetRow - snap.oldRow;
  for (const [cStr, entry] of Object.entries(snap.cols)) {
   if (!entry.cell) continue;
   const c = Number(cStr);
   const cellCopy = {...entry.cell};
   if (cellCopy.raw && cellCopy.raw.startsWith('=') && dRow !== 0) {
    cellCopy.raw = shiftFormulaReferences(cellCopy.raw, 0, dRow);
   }
   sheet.cells[cellKey(c, targetRow)] = cellCopy;
  }
 });

 remapSheetCellMetadata(sheet, (col, row) => {
  if (col < c1 || col > c2 || !rowMap.has(row)) return null;
  return {col, row: rowMap.get(row)};
 });

 table.sortOriginOrder = sorted.map(s => s.origRow);
 return true;
}

/**
 * Återställ dataraderna i en strukturerad tabell till sin ursprungliga ordning innan sortering.
 */
export function restoreTableSortOrderInSheet(sheet, table) {
 const bounds = parseTableBounds(table, sheet?.name);
 if (!bounds) return false;
 const {c1, c2, r1, r2} = bounds;
 const hasTotals = Boolean(table.showTotalsRow && r2 > r1 + 1);
 const startDataRow = r1 + 1;
 const lastDataRow = hasTotals ? r2 - 1 : r2;
 const expectedLen = lastDataRow - startDataRow + 1;
 if (lastDataRow <= startDataRow || !Array.isArray(table.sortOriginOrder) || table.sortOriginOrder.length !== expectedLen) {
  return false;
 }

 const rowSnapshots = [];
 for (let r = startDataRow; r <= lastDataRow; r++) {
  const cols = {};
  for (let c = c1; c <= c2; c++) {
   const k = cellKey(c, r);
   if (sheet.cells?.[k]) {
    cols[c] = {...sheet.cells[k]};
   }
  }
  rowSnapshots.push({oldRow: r, origRow: table.sortOriginOrder[r - startDataRow], cols});
 }

 for (let r = startDataRow; r <= lastDataRow; r++) {
  for (let c = c1; c <= c2; c++) {
   delete sheet.cells[cellKey(c, r)];
  }
 }

 const restored = [...rowSnapshots].sort((a, b) => a.origRow - b.origRow);
 const rowMap = new Map();
 restored.forEach((snap, idx) => {
  const targetRow = startDataRow + idx;
  rowMap.set(snap.oldRow, targetRow);
  const dRow = targetRow - snap.oldRow;
  for (const [cStr, cell] of Object.entries(snap.cols)) {
   const c = Number(cStr);
   const cellCopy = {...cell};
   if (cellCopy.raw && cellCopy.raw.startsWith('=') && dRow !== 0) {
    cellCopy.raw = shiftFormulaReferences(cellCopy.raw, 0, dRow);
   }
   sheet.cells[cellKey(c, targetRow)] = cellCopy;
  }
 });

 remapSheetCellMetadata(sheet, (col, row) => {
  if (col < c1 || col > c2 || !rowMap.has(row)) return null;
  return {col, row: rowMap.get(row)};
 });

 table.sortOriginOrder = null;
 return true;
}

/** Skifta en tabell- eller diagram-range när rader/kolumner infogas eller tas bort. */
export function shiftRangeRefByEdit(rangeStr, {dCol = 0, dRow = 0, minCol = 0, minRow = 0} = {}) {
 const parsed = parseRangeRef(rangeStr);
 if (!parsed) return rangeStr;
 let c1 = parsed.start.col;
 let c2 = parsed.end.col;
 let r1 = parsed.start.row;
 let r2 = parsed.end.row;

 if (dRow > 0) {
  if (r1 >= minRow) r1 += dRow;
  if (r2 >= minRow) r2 += dRow;
 } else if (dRow < 0) {
  const delEnd = minRow - dRow - 1;
  if (r2 >= minRow) {
   if (r1 <= delEnd && r2 >= minRow) {
    r2 = Math.max(r1, r2 + dRow);
   } else if (r1 > delEnd) {
    r1 = Math.max(0, r1 + dRow);
    r2 = Math.max(r1, r2 + dRow);
   }
  }
 }

 if (dCol > 0) {
  if (c1 >= minCol) c1 += dCol;
  if (c2 >= minCol) c2 += dCol;
 } else if (dCol < 0) {
  const delEnd = minCol - dCol - 1;
  if (c2 >= minCol) {
   if (c1 <= delEnd && c2 >= minCol) {
    c2 = Math.max(c1, c2 + dCol);
   } else if (c1 > delEnd) {
    c1 = Math.max(0, c1 + dCol);
    c2 = Math.max(c1, c2 + dCol);
   }
  }
 }

 const prefix = parsed.sheetName ? `${parsed.sheetName}!` : '';
 return `${prefix}${cellKey(c1, r1)}:${cellKey(c2, r2)}`;
}

export const ARK_TABLE_TOTAL_FNS = [
 {id: 'sum', label: 'Summa', formula: 'SUMMA'},
 {id: 'avg', label: 'Medel', formula: 'MEDEL'},
 {id: 'count', label: 'Antal', formula: 'ANTAL'},
 {id: 'min', label: 'Min', formula: 'MIN'},
 {id: 'max', label: 'Max', formula: 'MAX'},
 {id: 'median', label: 'Median', formula: 'MEDIAN'},
 {id: 'unique', label: 'Unika', formula: 'UNIKA'},
 {id: 'none', label: 'Ingen', formula: null}
];

/** Räkna ut `Totalt` + summeringsformler för tabellens summeringsrad. */
export function buildTableTotalsCells(sheet, evalCells, table, totalsRowIdx) {
 const bounds = parseTableBounds(table, sheet?.name);
 if (!bounds) return {};
 const {c1, c2, r1} = bounds;
 const dataEnd = Math.max(r1 + 1, totalsRowIdx - 1);
 const out = {};
 const fnMap = table?.totalsFns || {};

 out[cellKey(c1, totalsRowIdx)] = {raw: 'Totalt', bold: true};
 for (let c = c1 + 1; c <= c2; c++) {
  const fnId = fnMap[String(c)];
  if (fnId === 'none') {
   out[cellKey(c, totalsRowIdx)] = null;
   continue;
  }
  const customFn = fnId ? ARK_TABLE_TOTAL_FNS.find(f => f.id === fnId && f.formula) : null;
  if (customFn && dataEnd >= r1 + 1) {
   out[cellKey(c, totalsRowIdx)] = {
    raw: `=${customFn.formula}(${cellKey(c, r1 + 1)}:${cellKey(c, dataEnd)})`,
    bold: true
   };
   continue;
  }
  const colType = sheet?.columns?.[String(c)]?.type || 'text';
  let hasNumeric = ['number', 'currency', 'percent'].includes(colType);
  if (!hasNumeric) {
   for (let r = r1 + 1; r <= dataEnd; r++) {
    const rec = evalCells?.[cellKey(c, r)];
    if (typeof rec?.numeric === 'number' && Number.isFinite(rec.numeric)) {
     hasNumeric = true;
     break;
    }
   }
  }
  if (hasNumeric && dataEnd >= r1 + 1) {
   out[cellKey(c, totalsRowIdx)] = {
    raw: `=SUMMA(${cellKey(c, r1 + 1)}:${cellKey(c, dataEnd)})`,
    bold: true
   };
  }
 }
 return out;
}

/** Avgör om sista raden i tabellen redan ser ut som en summeringsrad. */
export function isTotalsRowAt(sheet, c1, row) {
 const firstRaw = safeStr(sheet?.cells?.[cellKey(c1, row)]?.raw).trim().toLowerCase();
 return firstRaw === 'totalt' || firstRaw === 'summa' || firstRaw === 'summering';
}

export {parseCellKey};
