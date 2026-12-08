// Smarta tabelloperationer ("99% av Excel, 99% enklare"):
// Vänd rader, transponera, deduplicera, beräknade kolumner och live-aggregering med full Ctrl+Z-historik.

import {cellKey, colIndexToLabel, evaluateWorkbook, shiftFormulaReferences} from './formula.mjs';
import {buildTableTotalsCells, isTotalsRowAt, parseTableBounds} from './tables.mjs';

function cloneJson(val) {
 return JSON.parse(JSON.stringify(val));
}

export {addTableCalculatedColumn, aggregateTableInSheet} from './tableAggregateOps.mjs';

function tableHeadersAndCols(sheet, evalCells, bounds, hasTotalsRow) {
 const dataEnd = hasTotalsRow ? Math.max(bounds.r1, bounds.r2 - 1) : bounds.r2;
 const cols = [];
 for (let c = bounds.c1; c <= bounds.c2; c++) {
  const title =
   String(evalCells?.[cellKey(c, bounds.r1)]?.display ?? sheet?.cells?.[cellKey(c, bounds.r1)]?.raw ?? colIndexToLabel(c)).trim() || colIndexToLabel(c);
  let numHits = 0;
  let totalHits = 0;
  for (let r = bounds.r1 + 1; r <= dataEnd; r++) {
   const rec = evalCells?.[cellKey(c, r)];
   if (typeof rec?.numeric === 'number' && Number.isFinite(rec.numeric)) {
    numHits++;
    totalHits++;
   } else if (String(rec?.display ?? sheet?.cells?.[cellKey(c, r)]?.raw ?? '').trim()) {
    totalHits++;
   }
  }
  cols.push({
   col: c,
   colLetter: colIndexToLabel(c),
   title,
   isNumeric: totalHits > 0 && numHits >= Math.ceil(totalHits / 2)
  });
 }
 return {cols, dataEnd};
}

/** Skapa en återställningsbar ögonblicksbild av ett bladområde + tabellmetadata. */
export function captureTableSnapshot(sheet, boxBounds) {
 if (!sheet || !boxBounds) return null;
 const cells = {};
 for (let r = boxBounds.r1; r <= boxBounds.r2; r++) {
  for (let c = boxBounds.c1; c <= boxBounds.c2; c++) {
   const k = cellKey(c, r);
   cells[k] = sheet.cells?.[k] ? cloneJson(sheet.cells[k]) : null;
  }
 }
 return {
  bounds: {...boxBounds},
  rowCount: sheet.rowCount || 30,
  colCount: sheet.colCount || 12,
  tables: cloneJson(sheet.tables || {}),
  columns: cloneJson(sheet.columns || {}),
  cells
 };
}

/** Återställ ett blad till en sparad ögonblicksbild. */
export function applyTableSnapshotToSheet(sheet, snapshot, {removeTableId = null} = {}) {
 if (!sheet || !snapshot) return;
 if (snapshot.bounds) {
  for (let r = snapshot.bounds.r1; r <= snapshot.bounds.r2; r++) {
   for (let c = snapshot.bounds.c1; c <= snapshot.bounds.c2; c++) {
    const k = cellKey(c, r);
    const saved = snapshot.cells?.[k];
    if (saved) sheet.cells[k] = cloneJson(saved);
    else delete sheet.cells[k];
   }
  }
 }
 if (snapshot.tables) sheet.tables = cloneJson(snapshot.tables);
 if (snapshot.columns) sheet.columns = cloneJson(snapshot.columns);
 if (typeof snapshot.rowCount === 'number') sheet.rowCount = snapshot.rowCount;
 if (typeof snapshot.colCount === 'number') sheet.colCount = snapshot.colCount;
 if (removeTableId && sheet.tables?.[removeTableId]) delete sheet.tables[removeTableId];
}

/** Inpektera tabellens kolumner för UI:t i smarta tabellmenyn. */
export function inspectTableColumns(doc, sheetId, tableId) {
 const sheet = doc?.sheets?.[sheetId];
 const table = sheet?.tables?.[tableId];
 if (!sheet || !table) return null;
 const bounds = parseTableBounds(table, sheet.name);
 if (!bounds) return null;
 const hasTotals = Boolean(table.showTotalsRow || table.hasTotalsRow || (bounds.r2 > bounds.r1 + 1 && isTotalsRowAt(sheet, bounds.c1, bounds.r2)));
 const wb = evaluateWorkbook(doc);
 const evalCells = wb.sheets?.[sheetId]?.cells || {};
 const {cols, dataEnd} = tableHeadersAndCols(sheet, evalCells, bounds, hasTotals);
 const defaultGroupCol = cols.find(c => !c.isNumeric)?.col ?? cols[0]?.col ?? bounds.c1;
 const defaultValueCol = cols.find(c => c.isNumeric && c.col !== defaultGroupCol)?.col ?? cols.find(c => c.col !== defaultGroupCol)?.col ?? bounds.c2;
 return {bounds, hasTotals, dataEnd, cols, defaultGroupCol, defaultValueCol};
}

/** Vänd radordningen i tabellen (rubrik och totalrad ligger alltid kvar). */
export function reverseTableRowsInSheet(doc, sheetId, tableId) {
 const sheet = doc?.sheets?.[sheetId];
 const table = sheet?.tables?.[tableId];
 if (!sheet || !table) return {ok: false};
 const bounds = parseTableBounds(table, sheet.name);
 if (!bounds) return {ok: false};
 const hasTotals = Boolean(table.showTotalsRow || table.hasTotalsRow || (bounds.r2 > bounds.r1 + 1 && isTotalsRowAt(sheet, bounds.c1, bounds.r2)));
 const dataStart = bounds.r1 + 1;
 const dataEnd = hasTotals ? bounds.r2 - 1 : bounds.r2;
 if (dataEnd <= dataStart) return {ok: false};

 const snapshot = captureTableSnapshot(sheet, bounds);
 const rows = [];
 for (let r = dataStart; r <= dataEnd; r++) {
  const rowCells = [];
  for (let c = bounds.c1; c <= bounds.c2; c++) {
   const k = cellKey(c, r);
   rowCells.push(sheet.cells?.[k] ? cloneJson(sheet.cells[k]) : null);
  }
  rows.push({srcRow: r, cells: rowCells});
 }
 rows.reverse();
 rows.forEach((entry, idx) => {
  const destRow = dataStart + idx;
  const deltaRow = destRow - entry.srcRow;
  for (let offsetC = 0; offsetC < entry.cells.length; offsetC++) {
   const c = bounds.c1 + offsetC;
   const k = cellKey(c, destRow);
   const cell = entry.cells[offsetC];
   if (!cell) {
    delete sheet.cells[k];
    continue;
   }
   const nextCell = cloneJson(cell);
   if (typeof nextCell.raw === 'string' && nextCell.raw.startsWith('=') && deltaRow !== 0) {
    nextCell.raw = shiftFormulaReferences(nextCell.raw, 0, deltaRow);
   }
   sheet.cells[k] = nextCell;
  }
 });
 if (hasTotals) {
  const wb = evaluateWorkbook(doc);
  const evalCells = wb.sheets?.[sheetId]?.cells || {};
  const totalsPatch = buildTableTotalsCells(sheet, evalCells, table, bounds.r2);
  for (const [k, cell] of Object.entries(totalsPatch)) {
   if (cell === null) delete sheet.cells[k];
   else sheet.cells[k] = cell;
  }
 }
 return {ok: true, snapshot, rowsReversed: rows.length};
}

/** Transponera tabellen (rader blir kolumner och kolumner blir rader). */
export function transposeTableInSheet(doc, sheetId, tableId) {
 const sheet = doc?.sheets?.[sheetId];
 const table = sheet?.tables?.[tableId];
 if (!sheet || !table) return {ok: false};
 const bounds = parseTableBounds(table, sheet.name);
 if (!bounds) return {ok: false};
 const hasTotals = Boolean(table.showTotalsRow || table.hasTotalsRow || (bounds.r2 > bounds.r1 + 1 && isTotalsRowAt(sheet, bounds.c1, bounds.r2)));
 const srcR2 = hasTotals && bounds.r2 > bounds.r1 + 1 ? bounds.r2 - 1 : bounds.r2;
 const rowSpan = srcR2 - bounds.r1 + 1;
 const colSpan = bounds.c2 - bounds.c1 + 1;
 if (rowSpan < 1 || colSpan < 1) return {ok: false};

 const destC2 = bounds.c1 + rowSpan - 1;
 const destR2 = bounds.r1 + colSpan - 1;
 const clearBox = {
  c1: bounds.c1,
  r1: bounds.r1,
  c2: Math.max(bounds.c2, destC2),
  r2: Math.max(bounds.r2, destR2)
 };
 const snapshot = captureTableSnapshot(sheet, clearBox);

 const wb = evaluateWorkbook(doc);
 const evalCells = wb.sheets?.[sheetId]?.cells || {};
 const matrix = [];
 for (let r = bounds.r1; r <= srcR2; r++) {
  const rowArr = [];
  for (let c = bounds.c1; c <= bounds.c2; c++) {
   const k = cellKey(c, r);
   const cell = sheet.cells?.[k] ? cloneJson(sheet.cells[k]) : null;
   // Frys relativa cellformler vid transponering så referenser inte pekar fel efter rotation.
   if (cell && typeof cell.raw === 'string' && cell.raw.startsWith('=')) {
    const rec = evalCells[k];
    if (rec && !rec.error) {
     cell.raw = rec.value === null || rec.value === undefined ? rec.display : String(rec.value);
    }
   }
   rowArr.push(cell);
  }
  matrix.push(rowArr);
 }

 for (let r = clearBox.r1; r <= clearBox.r2; r++) {
  for (let c = clearBox.c1; c <= clearBox.c2; c++) {
   delete sheet.cells[cellKey(c, r)];
  }
 }

 sheet.colCount = Math.max(sheet.colCount || 12, destC2 + 2);
 sheet.rowCount = Math.max(sheet.rowCount || 30, destR2 + 2);

 for (let dr = 0; dr < colSpan; dr++) {
  for (let dc = 0; dc < rowSpan; dc++) {
   const val = matrix[dc]?.[dr];
   if (!val) continue;
   const destKey = cellKey(bounds.c1 + dc, bounds.r1 + dr);
   const nextCell = cloneJson(val);
   if (dr === 0) nextCell.bold = true;
   sheet.cells[destKey] = nextCell;
  }
 }

 sheet.tables[tableId] = {
  ...table,
  range: `${cellKey(bounds.c1, bounds.r1)}:${cellKey(destC2, destR2)}`,
  showTotalsRow: false,
  totalsFns: {},
  sortState: null
 };
 return {ok: true, snapshot};
}

/** Ta bort dubblettrader baserat på vald nyckelkolumn (behåller första förekomsten). */
export function deduplicateTableRowsInSheet(doc, sheetId, tableId, keyCol = null) {
 const sheet = doc?.sheets?.[sheetId];
 const table = sheet?.tables?.[tableId];
 if (!sheet || !table) return {ok: false, removedCount: 0};
 const bounds = parseTableBounds(table, sheet.name);
 if (!bounds) return {ok: false, removedCount: 0};
 const hasTotals = Boolean(table.showTotalsRow || table.hasTotalsRow || (bounds.r2 > bounds.r1 + 1 && isTotalsRowAt(sheet, bounds.c1, bounds.r2)));
 const dataStart = bounds.r1 + 1;
 const dataEnd = hasTotals ? bounds.r2 - 1 : bounds.r2;
 if (dataEnd <= dataStart) return {ok: false, removedCount: 0};

 const col = Number.isInteger(keyCol) && keyCol >= bounds.c1 && keyCol <= bounds.c2 ? keyCol : bounds.c1;
 const snapshot = captureTableSnapshot(sheet, bounds);
 const wb = evaluateWorkbook(doc);
 const evalCells = wb.sheets?.[sheetId]?.cells || {};

 const seen = new Set();
 const kept = [];
 for (let r = dataStart; r <= dataEnd; r++) {
  const rec = evalCells[cellKey(col, r)];
  const disp = String(rec?.display ?? sheet.cells?.[cellKey(col, r)]?.raw ?? '')
   .trim()
   .toLowerCase();
  if (disp && seen.has(disp)) continue;
  if (disp) seen.add(disp);
  const rowCells = [];
  for (let c = bounds.c1; c <= bounds.c2; c++) {
   const k = cellKey(c, r);
   rowCells.push(sheet.cells?.[k] ? cloneJson(sheet.cells[k]) : null);
  }
  kept.push({srcRow: r, cells: rowCells});
 }

 const removedCount = dataEnd - dataStart + 1 - kept.length;
 if (removedCount <= 0) return {ok: false, removedCount: 0};

 for (let r = dataStart; r <= bounds.r2; r++) {
  for (let c = bounds.c1; c <= bounds.c2; c++) {
   delete sheet.cells[cellKey(c, r)];
  }
 }

 kept.forEach((entry, idx) => {
  const destRow = dataStart + idx;
  const deltaRow = destRow - entry.srcRow;
  for (let offsetC = 0; offsetC < entry.cells.length; offsetC++) {
   const c = bounds.c1 + offsetC;
   const cell = entry.cells[offsetC];
   if (!cell) continue;
   const nextCell = cloneJson(cell);
   if (typeof nextCell.raw === 'string' && nextCell.raw.startsWith('=') && deltaRow !== 0) {
    nextCell.raw = shiftFormulaReferences(nextCell.raw, 0, deltaRow);
   }
   sheet.cells[cellKey(c, destRow)] = nextCell;
  }
 });

 const newDataEnd = dataStart + kept.length - 1;
 const newR2 = hasTotals ? newDataEnd + 1 : newDataEnd;
 const nextTable = {
  ...table,
  range: `${cellKey(bounds.c1, bounds.r1)}:${cellKey(bounds.c2, newR2)}`
 };
 sheet.tables[tableId] = nextTable;

 if (hasTotals) {
  const wbAfter = evaluateWorkbook(doc);
  const evalAfter = wbAfter.sheets?.[sheetId]?.cells || {};
  const totalsPatch = buildTableTotalsCells(sheet, evalAfter, nextTable, newR2);
  for (const [k, cell] of Object.entries(totalsPatch)) {
   if (cell === null) delete sheet.cells[k];
   else sheet.cells[k] = cell;
  }
 }

 return {ok: true, removedCount, snapshot};
}
