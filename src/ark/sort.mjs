// Sorteringsmotor för Concept | Ark: 3-lägessortering (stigande / fallande / återgå till normal),
// stöd för att sortera rader eller kolumner, samt detektering av intilliggande data.

import {remapSheetCellMetadata} from './cellSecurityShift.mjs';
import {cellKey, colIndexToLabel, parseCellKey, parseNumericInput, shiftFormulaReferences} from './formula.mjs';

const safeStr = v => (v === null || v === undefined ? '' : String(v));

function makeSortKey(cell, evalRec) {
 const val = evalRec ? evalRec.value : cell?.raw;
 if (val === '' || val === null || val === undefined) {
  return {empty: true, num: null, str: ''};
 }
 if (typeof val === 'number' && Number.isFinite(val)) {
  return {empty: false, num: val, str: String(val)};
 }
 const p = parseNumericInput(val);
 if (p && p.kind !== 'boolean') {
  return {empty: false, num: p.numeric, str: String(val)};
 }
 return {empty: false, num: null, str: String(val).toLowerCase()};
}

function compareSortKeys(aKey, bKey, dirNum, tieA, tieB) {
 if (aKey.empty && bKey.empty) return tieA - tieB;
 if (aKey.empty) return 1;
 if (bKey.empty) return -1;
 if (aKey.num !== null && bKey.num !== null) {
  if (aKey.num !== bKey.num) return (aKey.num - bKey.num) * dirNum;
  return tieA - tieB;
 }
 const cmp = aKey.str.localeCompare(bKey.str, 'sv');
 if (cmp !== 0) return cmp * dirNum;
 return tieA - tieB;
}

function detectFooterRowIdx(sheet, startRow) {
 const rowsMap = new Map();
 for (const [k, cell] of Object.entries(sheet?.cells || {})) {
  const p = parseCellKey(k);
  if (!p || p.row < startRow) continue;
  if (!rowsMap.has(p.row)) rowsMap.set(p.row, {});
  rowsMap.get(p.row)[p.col] = cell;
 }
 const rowIndices = [...rowsMap.keys()].sort((a, b) => a - b);
 if (rowIndices.length < 2) return null;
 const lastIdx = rowIndices[rowIndices.length - 1];
 const lastCells = rowsMap.get(lastIdx) || {};
 const lastFirstRaw = safeStr(lastCells[0]?.raw).trim().toLowerCase();
 const hasFooterFormula = Object.values(lastCells).some(x => x?.raw?.startsWith('='));
 if ((lastFirstRaw === 'totalt' || lastFirstRaw === 'summa' || lastFirstRaw === 'summering') && hasFooterFormula) {
  return lastIdx;
 }
 return null;
}

function sameSlots(a, b) {
 if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
 for (let i = 0; i < a.length; i++) {
  if (a[i] !== b[i]) return false;
 }
 return true;
}

/**
 * Kontrollera om det finns värden i andra kolumner på samma rader (eller andra rader i samma kolumner)
 * som påverkas av valet "hela rader/kolumner" vs "bara markerad kolumn/rad".
 */
export function detectAdjacentSortData(
 sheet,
 {axis = 'rows', col = 0, row = 0, colStart = null, colEnd = null, rowStart = null, rowEnd = null, keepHeaderRow = true, keepHeaderCol = false} = {}
) {
 if (!sheet?.cells) {
  return {hasOtherValues: false, otherCols: [], otherColLabels: [], otherRows: [], affectedRowCount: 0, affectedColCount: 0};
 }

 if (axis === 'cols') {
  const startCol = keepHeaderCol ? Math.max(1, Number(sheet.frozenCols) || 1) : 0;
  const r1 = rowStart !== null && rowStart !== undefined ? Math.max(0, Math.trunc(Number(rowStart) || 0)) : Math.max(0, Math.trunc(Number(row) || 0));
  const r2 = rowEnd !== null && rowEnd !== undefined ? Math.max(r1, Math.trunc(Number(rowEnd) || 0)) : r1;
  const otherRowSet = new Set();
  const activeColSet = new Set();
  for (const [k, cell] of Object.entries(sheet.cells)) {
   if (safeStr(cell?.raw).trim() === '') continue;
   const p = parseCellKey(k);
   if (!p || p.col < startCol) continue;
   activeColSet.add(p.col);
   if (p.row < r1 || p.row > r2) {
    otherRowSet.add(p.row);
   }
  }
  const otherRows = [...otherRowSet].sort((a, b) => a - b);
  return {
   hasOtherValues: otherRows.length > 0,
   otherCols: [],
   otherColLabels: [],
   otherRows,
   affectedRowCount: 0,
   affectedColCount: activeColSet.size
  };
 }

 const startRow = keepHeaderRow ? Math.max(1, Number(sheet.frozenRows) || 1) : 0;
 const footerRowIdx = detectFooterRowIdx(sheet, startRow);
 const c1 = colStart !== null && colStart !== undefined ? Math.max(0, Math.trunc(Number(colStart) || 0)) : Math.max(0, Math.trunc(Number(col) || 0));
 const c2 = colEnd !== null && colEnd !== undefined ? Math.max(c1, Math.trunc(Number(colEnd) || 0)) : c1;
 const otherColSet = new Set();
 const activeRowSet = new Set();

 for (const [k, cell] of Object.entries(sheet.cells)) {
  if (safeStr(cell?.raw).trim() === '') continue;
  const p = parseCellKey(k);
  if (!p || p.row < startRow || (footerRowIdx !== null && p.row === footerRowIdx)) continue;
  activeRowSet.add(p.row);
  if (p.col < c1 || p.col > c2) {
   otherColSet.add(p.col);
  }
 }
 const otherCols = [...otherColSet].sort((a, b) => a - b);
 return {
  hasOtherValues: otherCols.length > 0,
  otherCols,
  otherColLabels: otherCols.map(c => colIndexToLabel(c)),
  otherRows: [],
  affectedRowCount: activeRowSet.size,
  affectedColCount: 0
 };
}

function restoreRowSort(sheet, state) {
 const slots = state.slots;
 const originOrder = state.originOrder;
 const isColOnly = state.scope === 'col';
 const cStart = isColOnly ? Math.max(0, Number(state.colStart) || 0) : 0;
 const cEnd = isColOnly ? Math.max(cStart, Number(state.colEnd) || cStart) : Infinity;

 const entriesBySlot = slots.map((r, idx) => {
  const cols = {};
  for (const [k, cell] of Object.entries(sheet.cells || {})) {
   const p = parseCellKey(k);
   if (!p || p.row !== r) continue;
   if (isColOnly && (p.col < cStart || p.col > cEnd)) continue;
   cols[p.col] = cell;
  }
  return {oldRow: r, origSlot: originOrder[idx], cols, rowHeight: !isColOnly ? (sheet.rowHeights?.[String(r)] ?? null) : null};
 });

 for (const r of slots) {
  for (const k of Object.keys(sheet.cells || {})) {
   const p = parseCellKey(k);
   if (!p || p.row !== r) continue;
   if (isColOnly && (p.col < cStart || p.col > cEnd)) continue;
   delete sheet.cells[k];
  }
  if (!isColOnly && sheet.rowHeights) {
   delete sheet.rowHeights[String(r)];
  }
 }

 const restored = [...entriesBySlot].sort((a, b) => a.origSlot - b.origSlot);
 const rowMap = new Map();
 restored.forEach((snap, idx) => {
  const targetRow = slots[idx];
  rowMap.set(snap.oldRow, targetRow);
  const dRow = targetRow - snap.oldRow;
  for (const [cStr, cell] of Object.entries(snap.cols)) {
   const c = Number(cStr);
   const cloned = {...cell};
   if (cloned.raw && cloned.raw.startsWith('=') && dRow !== 0) {
    cloned.raw = shiftFormulaReferences(cloned.raw, 0, dRow);
   }
   sheet.cells[cellKey(c, targetRow)] = cloned;
  }
  if (!isColOnly && snap.rowHeight) {
   sheet.rowHeights = {...(sheet.rowHeights || {}), [String(targetRow)]: snap.rowHeight};
  }
 });

 remapSheetCellMetadata(sheet, (col, row) => {
  if (!rowMap.has(row)) return null;
  if (isColOnly && (col < cStart || col > cEnd)) return null;
  return {col, row: rowMap.get(row)};
 });

 sheet.sortState = null;
 return true;
}

function restoreColSort(sheet, state) {
 const slots = state.slots;
 const originOrder = state.originOrder;
 const isRowOnly = state.scope === 'row';
 const rStart = isRowOnly ? Math.max(0, Number(state.rowStart) || 0) : 0;
 const rEnd = isRowOnly ? Math.max(rStart, Number(state.rowEnd) || rStart) : Infinity;

 const entriesBySlot = slots.map((c, idx) => {
  const rows = {};
  for (const [k, cell] of Object.entries(sheet.cells || {})) {
   const p = parseCellKey(k);
   if (!p || p.col !== c) continue;
   if (isRowOnly && (p.row < rStart || p.row > rEnd)) continue;
   rows[p.row] = cell;
  }
  return {
   oldCol: c,
   origSlot: originOrder[idx],
   rows,
   colMeta: !isRowOnly ? sheet.columns?.[String(c)] || null : null
  };
 });

 for (const c of slots) {
  for (const k of Object.keys(sheet.cells || {})) {
   const p = parseCellKey(k);
   if (!p || p.col !== c) continue;
   if (isRowOnly && (p.row < rStart || p.row > rEnd)) continue;
   delete sheet.cells[k];
  }
  if (!isRowOnly && sheet.columns) {
   delete sheet.columns[String(c)];
  }
 }

 const restored = [...entriesBySlot].sort((a, b) => a.origSlot - b.origSlot);
 const colMap = new Map();
 restored.forEach((snap, idx) => {
  const targetCol = slots[idx];
  colMap.set(snap.oldCol, targetCol);
  const dCol = targetCol - snap.oldCol;
  for (const [rStr, cell] of Object.entries(snap.rows)) {
   const r = Number(rStr);
   const cloned = {...cell};
   if (cloned.raw && cloned.raw.startsWith('=') && dCol !== 0) {
    cloned.raw = shiftFormulaReferences(cloned.raw, dCol, 0);
   }
   sheet.cells[cellKey(targetCol, r)] = cloned;
  }
  if (!isRowOnly && snap.colMeta) {
   const meta = {...snap.colMeta};
   if (meta.title === colIndexToLabel(snap.oldCol)) {
    meta.title = colIndexToLabel(targetCol);
   }
   sheet.columns[String(targetCol)] = meta;
  }
 });

 remapSheetCellMetadata(sheet, (col, row) => {
  if (!colMap.has(col)) return null;
  if (isRowOnly && (row < rStart || row > rEnd)) return null;
  return {col: colMap.get(col), row};
 });

 sheet.sortState = null;
 return true;
}

function sortRowsAxis(sheet, evaluatedCells, op) {
 const col = Math.max(0, Math.trunc(Number(op.col) || 0));
 const dir = op.dir === 'desc' ? 'desc' : 'asc';
 const dirNum = dir === 'desc' ? -1 : 1;
 const scope = op.scope === 'col' ? 'col' : 'rows';
 const cStart = op.colStart !== undefined && op.colStart !== null ? Math.max(0, Math.trunc(Number(op.colStart) || 0)) : col;
 const cEnd = op.colEnd !== undefined && op.colEnd !== null ? Math.max(cStart, Math.trunc(Number(op.colEnd) || 0)) : cStart;
 const keepHeaderRow = op.keepHeaderRow !== false;
 const startRow = keepHeaderRow ? Math.max(1, Number(sheet.frozenRows) || 1) : 0;
 const footerRowIdx = detectFooterRowIdx(sheet, startRow);

 let maxSortableRow = -1;
 const populatedRows = new Set();
 for (const k of Object.keys(sheet.cells || {})) {
  const p = parseCellKey(k);
  if (!p || p.row < startRow || (footerRowIdx !== null && p.row === footerRowIdx)) continue;
  if (scope === 'col' && (p.col < cStart || p.col > cEnd)) continue;
  populatedRows.add(p.row);
  if (p.row > maxSortableRow) maxSortableRow = p.row;
 }

 const cur = sheet.sortState;
 const canReuseBase =
  cur &&
  cur.axis === 'rows' &&
  cur.scope === scope &&
  Boolean(cur.keepHeaderRow) === keepHeaderRow &&
  (scope !== 'col' || (cur.colStart === cStart && cur.colEnd === cEnd)) &&
  Array.isArray(cur.slots) &&
  Array.isArray(cur.originOrder) &&
  cur.slots.length === cur.originOrder.length &&
  cur.slots[0] === startRow;

 if (canReuseBase) {
  maxSortableRow = Math.max(maxSortableRow, cur.slots[cur.slots.length - 1]);
 }

 if (populatedRows.size < 1 || maxSortableRow <= startRow) return false;
 const slots = [];
 for (let r = startRow; r <= maxSortableRow; r++) slots.push(r);
 if (slots.length < 2) return false;

 const prevOrigin = canReuseBase && sameSlots(cur.slots, slots) ? cur.originOrder : [...slots];

 const snapshots = slots.map((r, idx) => {
  const cols = {};
  for (const [k, cell] of Object.entries(sheet.cells || {})) {
   const p = parseCellKey(k);
   if (!p || p.row !== r) continue;
   if (scope === 'col' && (p.col < cStart || p.col > cEnd)) continue;
   cols[p.col] = cell;
  }
  const sortCellKey = cellKey(col, r);
  return {
   oldRow: r,
   origSlot: prevOrigin[idx],
   cols,
   rowHeight: scope === 'rows' ? (sheet.rowHeights?.[String(r)] ?? null) : null,
   sortKey: makeSortKey(sheet.cells?.[sortCellKey], evaluatedCells?.[sortCellKey])
  };
 });

 const sorted = [...snapshots].sort((a, b) => compareSortKeys(a.sortKey, b.sortKey, dirNum, a.origSlot, b.origSlot));

 for (const r of slots) {
  for (const k of Object.keys(sheet.cells || {})) {
   const p = parseCellKey(k);
   if (!p || p.row !== r) continue;
   if (scope === 'col' && (p.col < cStart || p.col > cEnd)) continue;
   delete sheet.cells[k];
  }
  if (scope === 'rows' && sheet.rowHeights) {
   delete sheet.rowHeights[String(r)];
  }
 }

 const rowMap = new Map();
 sorted.forEach((snap, idx) => {
  const targetRow = slots[idx];
  rowMap.set(snap.oldRow, targetRow);
  const dRow = targetRow - snap.oldRow;
  for (const [cStr, cell] of Object.entries(snap.cols)) {
   const c = Number(cStr);
   const cloned = {...cell};
   if (cloned.raw && cloned.raw.startsWith('=') && dRow !== 0) {
    cloned.raw = shiftFormulaReferences(cloned.raw, 0, dRow);
   }
   sheet.cells[cellKey(c, targetRow)] = cloned;
  }
  if (scope === 'rows' && snap.rowHeight) {
   sheet.rowHeights = {...(sheet.rowHeights || {}), [String(targetRow)]: snap.rowHeight};
  }
 });

 remapSheetCellMetadata(sheet, (c, row) => {
  if (!rowMap.has(row)) return null;
  if (scope === 'col' && (c < cStart || c > cEnd)) return null;
  return {col: c, row: rowMap.get(row)};
 });

 sheet.sortState = {
  axis: 'rows',
  scope,
  col,
  dir,
  keepHeaderRow,
  colStart: scope === 'col' ? cStart : null,
  colEnd: scope === 'col' ? cEnd : null,
  slots,
  originOrder: sorted.map(s => s.origSlot)
 };
 return true;
}

function sortColsAxis(sheet, evaluatedCells, op) {
 const row = Math.max(0, Math.trunc(Number(op.row) || 0));
 const dir = op.dir === 'desc' ? 'desc' : 'asc';
 const dirNum = dir === 'desc' ? -1 : 1;
 const scope = op.scope === 'row' ? 'row' : 'cols';
 const rStart = op.rowStart !== undefined && op.rowStart !== null ? Math.max(0, Math.trunc(Number(op.rowStart) || 0)) : row;
 const rEnd = op.rowEnd !== undefined && op.rowEnd !== null ? Math.max(rStart, Math.trunc(Number(op.rowEnd) || 0)) : rStart;
 const keepHeaderCol = op.keepHeaderCol !== undefined ? Boolean(op.keepHeaderCol) : (Number(sheet.frozenCols) || 0) > 0;
 const startCol = keepHeaderCol ? Math.max(1, Number(sheet.frozenCols) || 1) : 0;

 let maxSortableCol = -1;
 const populatedCols = new Set();
 for (const k of Object.keys(sheet.cells || {})) {
  const p = parseCellKey(k);
  if (!p || p.col < startCol) continue;
  if (scope === 'row' && (p.row < rStart || p.row > rEnd)) continue;
  populatedCols.add(p.col);
  if (p.col > maxSortableCol) maxSortableCol = p.col;
 }

 const cur = sheet.sortState;
 const canReuseBase =
  cur &&
  cur.axis === 'cols' &&
  cur.scope === scope &&
  Boolean(cur.keepHeaderCol) === keepHeaderCol &&
  (scope !== 'row' || (cur.rowStart === rStart && cur.rowEnd === rEnd)) &&
  Array.isArray(cur.slots) &&
  Array.isArray(cur.originOrder) &&
  cur.slots.length === cur.originOrder.length &&
  cur.slots[0] === startCol;

 if (canReuseBase) {
  maxSortableCol = Math.max(maxSortableCol, cur.slots[cur.slots.length - 1]);
 }

 if (populatedCols.size < 1 || maxSortableCol <= startCol) return false;
 const slots = [];
 for (let c = startCol; c <= maxSortableCol; c++) slots.push(c);
 if (slots.length < 2) return false;

 const prevOrigin = canReuseBase && sameSlots(cur.slots, slots) ? cur.originOrder : [...slots];

 const snapshots = slots.map((c, idx) => {
  const rows = {};
  for (const [k, cell] of Object.entries(sheet.cells || {})) {
   const p = parseCellKey(k);
   if (!p || p.col !== c) continue;
   if (scope === 'row' && (p.row < rStart || p.row > rEnd)) continue;
   rows[p.row] = cell;
  }
  const sortCellKey = cellKey(c, row);
  return {
   oldCol: c,
   origSlot: prevOrigin[idx],
   rows,
   colMeta: scope === 'cols' ? sheet.columns?.[String(c)] || null : null,
   sortKey: makeSortKey(sheet.cells?.[sortCellKey], evaluatedCells?.[sortCellKey])
  };
 });

 const sorted = [...snapshots].sort((a, b) => compareSortKeys(a.sortKey, b.sortKey, dirNum, a.origSlot, b.origSlot));

 for (const c of slots) {
  for (const k of Object.keys(sheet.cells || {})) {
   const p = parseCellKey(k);
   if (!p || p.col !== c) continue;
   if (scope === 'row' && (p.row < rStart || p.row > rEnd)) continue;
   delete sheet.cells[k];
  }
  if (scope === 'cols' && sheet.columns) {
   delete sheet.columns[String(c)];
  }
 }

 const colMap = new Map();
 sorted.forEach((snap, idx) => {
  const targetCol = slots[idx];
  colMap.set(snap.oldCol, targetCol);
  const dCol = targetCol - snap.oldCol;
  for (const [rStr, cell] of Object.entries(snap.rows)) {
   const r = Number(rStr);
   const cloned = {...cell};
   if (cloned.raw && cloned.raw.startsWith('=') && dCol !== 0) {
    cloned.raw = shiftFormulaReferences(cloned.raw, dCol, 0);
   }
   sheet.cells[cellKey(targetCol, r)] = cloned;
  }
  if (scope === 'cols' && snap.colMeta) {
   const meta = {...snap.colMeta};
   if (meta.title === colIndexToLabel(snap.oldCol)) {
    meta.title = colIndexToLabel(targetCol);
   }
   sheet.columns[String(targetCol)] = meta;
  }
 });

 remapSheetCellMetadata(sheet, (col, r) => {
  if (!colMap.has(col)) return null;
  if (scope === 'row' && (r < rStart || r > rEnd)) return null;
  return {col: colMap.get(col), row: r};
 });

 sheet.sortState = {
  axis: 'cols',
  scope,
  row,
  dir,
  keepHeaderCol,
  rowStart: scope === 'row' ? rStart : null,
  rowEnd: scope === 'row' ? rEnd : null,
  slots,
  originOrder: sorted.map(s => s.origSlot)
 };
 return true;
}

/**
 * Sortera ett Ark-blad stigande ('asc'), fallande ('desc') eller återställ till normal ordning ('none').
 * Returnerar true om bladet ändrades.
 */
export function sortSheetInPlace(sheet, evaluatedCells, op = {}) {
 if (!sheet) return false;
 if (op.dir === 'none') {
  const st = sheet.sortState;
  if (!st || !Array.isArray(st.slots) || !Array.isArray(st.originOrder) || st.slots.length !== st.originOrder.length || st.slots.length < 2) {
   return false;
  }
  return st.axis === 'cols' ? restoreColSort(sheet, st) : restoreRowSort(sheet, st);
 }
 if (op.axis === 'cols') {
  return sortColsAxis(sheet, evaluatedCells, op);
 }
 return sortRowsAxis(sheet, evaluatedCells, op);
}
