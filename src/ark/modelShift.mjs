// Skifthjälpare för celler, historik, objekt, kolumner, radhöjder och databars vid rad/kolumn-redigering.

import {cellKey, colIndexToLabel, parseCellKey, parseRangeRef} from './formulaRanges.mjs';
import {shiftFormulaReferences} from './formulaRefs.mjs';
import {shiftRangeRefByEdit} from './tables.mjs';

export function shiftSheetCellHistory(sheet, dCol, dRow, {minCol = 0, minRow = 0} = {}) {
 if (!sheet?.cellHistory || typeof sheet.cellHistory !== 'object') return;
 const nextHist = {};
 for (const [k, list] of Object.entries(sheet.cellHistory)) {
  const parsed = parseCellKey(k);
  if (!parsed || !Array.isArray(list) || !list.length) continue;
  if (dRow < 0 && parsed.row >= minRow && parsed.row < minRow - dRow) continue;
  if (dCol < 0 && parsed.col >= minCol && parsed.col < minCol - dCol) continue;
  const newCol = dCol !== 0 && parsed.col >= minCol ? parsed.col + dCol : parsed.col;
  const newRow = dRow !== 0 && parsed.row >= minRow ? parsed.row + dRow : parsed.row;
  if (newCol < 0 || newRow < 0 || newCol >= 52 || newRow >= 500) continue;
  nextHist[cellKey(newCol, newRow)] = [...list];
 }
 sheet.cellHistory = nextHist;
}

export function shiftSheetCells(sheet, dCol, dRow, {minCol = 0, minRow = 0, sheetTargetNames = null} = {}) {
 const nextCells = {};
 for (const [k, cell] of Object.entries(sheet.cells || {})) {
  const parsed = parseCellKey(k);
  if (!parsed) continue;
  // Om vi tar bort rader/kolumner och cellen ligger i borttaget område: droppa den
  if (dRow < 0 && parsed.row >= minRow && parsed.row < minRow - dRow) continue;
  if (dCol < 0 && parsed.col >= minCol && parsed.col < minCol - dCol) continue;

  const newCol = dCol !== 0 && parsed.col >= minCol ? parsed.col + dCol : parsed.col;
  const newRow = dRow !== 0 && parsed.row >= minRow ? parsed.row + dRow : parsed.row;
  if (newCol < 0 || newRow < 0 || newCol >= 52 || newRow >= 500) continue;

  const cloned = {...cell};
  if (cloned.raw && cloned.raw.startsWith('=')) {
   cloned.raw = shiftFormulaReferences(cloned.raw, dCol, dRow, {
    minCol,
    minRow,
    ignoreAbsolute: false,
    ...(sheetTargetNames ? {targetSheetNames: sheetTargetNames, includeUnqualified: true} : {})
   });
  }
  nextCells[cellKey(newCol, newRow)] = cloned;
 }
 sheet.cells = nextCells;
}

export function shiftCrossSheetReferencesInWorkbook(doc, editedSheet, dCol, dRow, {minCol = 0, minRow = 0} = {}) {
 const targetNames = [editedSheet?.name, editedSheet?.id].filter(Boolean);
 if (targetNames.length === 0) return;
 for (const other of Object.values(doc.sheets || {})) {
  if (!other || other.id === editedSheet.id || !other.cells) continue;
  for (const [key, cell] of Object.entries(other.cells)) {
   if (cell?.raw && cell.raw.startsWith('=')) {
    const updated = shiftFormulaReferences(cell.raw, dCol, dRow, {
     minCol,
     minRow,
     ignoreAbsolute: false,
     targetSheetNames: targetNames,
     includeUnqualified: false
    });
    if (updated !== cell.raw) {
     other.cells[key] = {...cell, raw: updated};
    }
   }
  }
 }
}

export function shiftSheetObjects(sheet, {dCol = 0, dRow = 0, minCol = 0, minRow = 0} = {}, doc = null) {
 for (const mapKey of ['tables', 'charts', 'namedRanges']) {
  const map = sheet?.[mapKey];
  if (!map || typeof map !== 'object') continue;
  for (const item of Object.values(map)) {
   if (item?.range) {
    item.range = shiftRangeRefByEdit(item.range, {dCol, dRow, minCol, minRow});
   }
  }
 }
 if (Array.isArray(sheet?.formatRules)) {
  const surviving = [];
  for (const rule of sheet.formatRules) {
   if (rule?.range) {
    rule.range = shiftRangeRefByEdit(rule.range, {dCol, dRow, minCol, minRow});
   }
   if (typeof rule?.scope === 'string' && rule.scope !== 'all') {
    if (rule.scope.startsWith('col:')) {
     const cIdx = Number(rule.scope.slice(4));
     if (dCol < 0 && Number.isInteger(cIdx) && cIdx >= minCol && cIdx < minCol - dCol) continue;
     if (dCol !== 0 && Number.isInteger(cIdx) && cIdx >= minCol) {
      const nextCol = cIdx + dCol;
      if (nextCol >= 0) rule.scope = `col:${nextCol}`;
     }
    } else if (rule.scope.startsWith('row:')) {
     const rIdx = Number(rule.scope.slice(4));
     if (dRow < 0 && Number.isInteger(rIdx) && rIdx >= minRow && rIdx < minRow - dRow) continue;
     if (dRow !== 0 && Number.isInteger(rIdx) && rIdx >= minRow) {
      const nextRow = rIdx + dRow;
      if (nextRow >= 0) rule.scope = `row:${nextRow}`;
     }
    } else if (parseRangeRef(rule.scope, sheet?.name)) {
     rule.scope = shiftRangeRefByEdit(rule.scope, {dCol, dRow, minCol, minRow});
    }
   }
   surviving.push(rule);
  }
  sheet.formatRules = surviving;
 }
 if (doc?.widgets && typeof doc.widgets === 'object') {
  for (const w of Object.values(doc.widgets)) {
   if (w && w.sheetId === sheet.id && w.cellKey) {
    const shifted = shiftRangeRefByEdit(w.cellKey, {dCol, dRow, minCol, minRow});
    const parts = shifted.split(':');
    w.cellKey = parts.length === 2 && parts[0] === parts[1] ? parts[0] : shifted;
   }
  }
 }
 shiftSheetLockedTargets(sheet, {dCol, dRow, minCol, minRow});
}

export function shiftSheetLockedTargets(sheet, {dCol = 0, dRow = 0, minCol = 0, minRow = 0} = {}) {
 if (!sheet?.lockedTargets || typeof sheet.lockedTargets !== 'object') return;
 const shiftKey = rawKey => {
  const parsed = parseCellKey(rawKey);
  if (!parsed) return null;
  if (dRow < 0 && parsed.row >= minRow && parsed.row < minRow - dRow) return null;
  if (dCol < 0 && parsed.col >= minCol && parsed.col < minCol - dCol) return null;
  const newCol = dCol !== 0 && parsed.col >= minCol ? parsed.col + dCol : parsed.col;
  const newRow = dRow !== 0 && parsed.row >= minRow ? parsed.row + dRow : parsed.row;
  if (newCol < 0 || newRow < 0) return null;
  return cellKey(newCol, newRow);
 };
 const nextLocks = {};
 for (const [rawTKey, lock] of Object.entries(sheet.lockedTargets)) {
  if (!lock || typeof lock !== 'object') continue;
  const nextT = shiftKey(lock.targetKey || rawTKey);
  const nextB = shiftKey(lock.byKey);
  if (!nextT || !nextB) continue;
  nextLocks[nextT] = {...lock, targetKey: nextT, byKey: nextB};
 }
 if (Object.keys(nextLocks).length > 0) sheet.lockedTargets = nextLocks;
 else delete sheet.lockedTargets;
}

export function shiftSheetColumns(sheet, dCol, minCol) {
 const nextCols = {};
 for (const [idxStr, meta] of Object.entries(sheet.columns || {})) {
  const idx = Number(idxStr);
  if (!Number.isInteger(idx)) continue;
  if (dCol < 0 && idx >= minCol && idx < minCol - dCol) continue;
  const newIdx = idx >= minCol ? idx + dCol : idx;
  if (newIdx >= 0) {
   const clonedMeta = meta && typeof meta === 'object' ? {...meta} : {};
   if (clonedMeta.title === colIndexToLabel(idx)) {
    clonedMeta.title = colIndexToLabel(newIdx);
   }
   nextCols[String(newIdx)] = clonedMeta;
  }
 }
 sheet.columns = nextCols;
}

export function shiftSheetRowHeights(sheet, dRow, minRow) {
 if (!sheet?.rowHeights || typeof sheet.rowHeights !== 'object') return;
 const nextHeights = {};
 for (const [idxStr, hVal] of Object.entries(sheet.rowHeights)) {
  const idx = Number(idxStr);
  if (!Number.isInteger(idx)) continue;
  if (dRow < 0 && idx >= minRow && idx < minRow - dRow) continue;
  const newIdx = idx >= minRow ? idx + dRow : idx;
  if (newIdx >= 0 && Number.isFinite(Number(hVal))) {
   nextHeights[String(newIdx)] = Number(hVal);
  }
 }
 sheet.rowHeights = nextHeights;
}

export function shiftSheetRowDatabars(sheet, {dRow = 0, minRow = 0, dCol = 0, minCol = 0} = {}) {
 if (!sheet?.rowDatabars || typeof sheet.rowDatabars !== 'object') return;
 const nextBars = {};
 for (const [idxStr, val] of Object.entries(sheet.rowDatabars)) {
  const idx = Number(idxStr);
  if (!Number.isInteger(idx) || !val) continue;
  if (dRow !== 0) {
   if (dRow < 0 && idx >= minRow && idx < minRow - dRow) continue;
   const newIdx = idx >= minRow ? idx + dRow : idx;
   if (newIdx >= 0) nextBars[String(newIdx)] = val;
   continue;
  }
  if (dCol !== 0 && typeof val === 'object') {
   let c1 = Math.trunc(Number(val.c1) || 0);
   let c2 = Math.trunc(Number(val.c2) || 0);
   if (c1 >= minCol) c1 = Math.max(minCol, c1 + dCol);
   if (c2 >= minCol) c2 = Math.max(minCol - 1, c2 + dCol);
   if (c2 >= c1) nextBars[String(idx)] = {c1, c2};
   continue;
  }
  nextBars[String(idx)] = val;
 }
 sheet.rowDatabars = nextBars;
}

export function shiftSheetItemMeta(sheet, dCol, dRow, {minCol = 0, minRow = 0} = {}) {
 if (sheet?.cellMeta && typeof sheet.cellMeta === 'object') {
  const nextCellMeta = {};
  for (const [k, meta] of Object.entries(sheet.cellMeta)) {
   const parsed = parseCellKey(k);
   if (!parsed || !meta || typeof meta !== 'object') continue;
   if (dRow < 0 && parsed.row >= minRow && parsed.row < minRow - dRow) continue;
   if (dCol < 0 && parsed.col >= minCol && parsed.col < minCol - dCol) continue;
   const newCol = dCol !== 0 && parsed.col >= minCol ? parsed.col + dCol : parsed.col;
   const newRow = dRow !== 0 && parsed.row >= minRow ? parsed.row + dRow : parsed.row;
   if (newCol < 0 || newRow < 0) continue;
   nextCellMeta[cellKey(newCol, newRow)] = structuredClone(meta);
  }
  sheet.cellMeta = nextCellMeta;
 }
 if (dRow !== 0 && sheet?.rowMeta && typeof sheet.rowMeta === 'object') {
  const nextRowMeta = {};
  for (const [rStr, meta] of Object.entries(sheet.rowMeta)) {
   const idx = Number(rStr);
   if (!Number.isInteger(idx) || !meta || typeof meta !== 'object') continue;
   if (dRow < 0 && idx >= minRow && idx < minRow - dRow) continue;
   const newIdx = idx >= minRow ? idx + dRow : idx;
   if (newIdx >= 0) nextRowMeta[String(newIdx)] = structuredClone(meta);
  }
  sheet.rowMeta = nextRowMeta;
 }
}

export function resetSortHistories(sheet) {
 if (!sheet) return;
 if (sheet.sortState) sheet.sortState = null;
 if (sheet.tables && typeof sheet.tables === 'object') {
  for (const tbl of Object.values(sheet.tables)) {
   if (tbl && tbl.sortOriginOrder) tbl.sortOriginOrder = null;
  }
 }
}
