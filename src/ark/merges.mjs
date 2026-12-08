// Rena hjälpfunktioner för sammanslagna celler (merge) och kortast möjliga autoanpassning av kolumnbredd i Ark.

import {cellKey, colIndexToLabel, parseCellKey, parseRangeRef} from './formula.mjs';

const safeStr = v => (v === null || v === undefined ? '' : String(v));

const NARROW_CHARS = new Set(['i', 'l', 'I', '1', '.', ',', ':', ';', '|', '!', "'", '`', 't', 'f', 'r', 'j', ' ']);
const WIDE_CHARS = new Set(['W', 'M', 'm', 'w', '@', '%', '&', 'Q', 'O', 'G', 'D', 'Ö', 'Ä', 'Å']);

export function normalizeMergeRange(raw, sheetName = '') {
 if (!raw) return null;
 if (typeof raw === 'string') {
  const parsed = parseRangeRef(raw, sheetName);
  if (!parsed) return null;
  const c1 = Math.min(parsed.start.col, parsed.end.col);
  const c2 = Math.max(parsed.start.col, parsed.end.col);
  const r1 = Math.min(parsed.start.row, parsed.end.row);
  const r2 = Math.max(parsed.start.row, parsed.end.row);
  if (c1 === c2 && r1 === r2) return null;
  return {c1, r1, c2, r2};
 }
 if (typeof raw === 'object') {
  if (typeof raw.range === 'string') return normalizeMergeRange(raw.range, sheetName);
  const c1Raw = Number(raw.c1);
  const r1Raw = Number(raw.r1);
  const c2Raw = Number(raw.c2);
  const r2Raw = Number(raw.r2);
  if (![c1Raw, r1Raw, c2Raw, r2Raw].every(n => Number.isInteger(n) && n >= 0)) return null;
  const c1 = Math.min(c1Raw, c2Raw);
  const c2 = Math.max(c1Raw, c2Raw);
  const r1 = Math.min(r1Raw, r2Raw);
  const r2 = Math.max(r1Raw, r2Raw);
  if (c1 === c2 && r1 === r2) return null;
  return {c1, r1, c2, r2};
 }
 return null;
}

export function mergesOverlap(a, b) {
 if (!a || !b) return false;
 return a.c1 <= b.c2 && a.c2 >= b.c1 && a.r1 <= b.r2 && a.r2 >= b.r1;
}

export function findMergeAt(merges, col, row) {
 if (!Array.isArray(merges) || !merges.length) return null;
 for (const m of merges) {
  if (!m) continue;
  if (col >= m.c1 && col <= m.c2 && row >= m.r1 && row <= m.r2) return m;
 }
 return null;
}

export function isMergeOrigin(merge, col, row) {
 return Boolean(merge && merge.c1 === col && merge.r1 === row);
}

export function isCoveredByMerge(merges, col, row) {
 const m = findMergeAt(merges, col, row);
 return Boolean(m && !isMergeOrigin(m, col, row));
}

export function expandBoundsForMerges(merges, bounds) {
 if (!bounds) return null;
 let c1 = Math.min(bounds.c1, bounds.c2);
 let c2 = Math.max(bounds.c1, bounds.c2);
 let r1 = Math.min(bounds.r1, bounds.r2);
 let r2 = Math.max(bounds.r1, bounds.r2);
 if (!Array.isArray(merges) || !merges.length) return {c1, r1, c2, r2};
 let changed = true;
 while (changed) {
  changed = false;
  for (const m of merges) {
   if (!m) continue;
   if (mergesOverlap({c1, r1, c2, r2}, m)) {
    const nc1 = Math.min(c1, m.c1);
    const nc2 = Math.max(c2, m.c2);
    const nr1 = Math.min(r1, m.r1);
    const nr2 = Math.max(r2, m.r2);
    if (nc1 !== c1 || nc2 !== c2 || nr1 !== r1 || nr2 !== r2) {
     c1 = nc1;
     c2 = nc2;
     r1 = nr1;
     r2 = nr2;
     changed = true;
    }
   }
  }
 }
 return {c1, r1, c2, r2};
}

function shiftAxisInterval(start, end, delta, minAt) {
 if (delta === 0) return [start, end];
 if (delta > 0) {
  if (end < minAt) return [start, end];
  if (start >= minAt) return [start + delta, end + delta];
  return [start, end + delta];
 }
 const removeCount = -delta;
 const remStart = minAt;
 const remEnd = minAt + removeCount - 1;
 if (end < remStart) return [start, end];
 if (start > remEnd) return [start - removeCount, end - removeCount];
 if (start >= remStart && end <= remEnd) return null;
 const nextStart = start < remStart ? start : remStart;
 const overlapStart = Math.max(start, remStart);
 const overlapEnd = Math.min(end, remEnd);
 const removedInside = Math.max(0, overlapEnd - overlapStart + 1);
 const nextEnd = end - removedInside;
 return nextEnd >= nextStart ? [nextStart, nextEnd] : null;
}

export function shiftMerges(merges, {dCol = 0, dRow = 0, minCol = 0, minRow = 0} = {}) {
 if (!Array.isArray(merges) || !merges.length) return [];
 const out = [];
 for (const raw of merges) {
  const m = normalizeMergeRange(raw);
  if (!m) continue;
  const colRes = shiftAxisInterval(m.c1, m.c2, dCol, minCol);
  if (!colRes) continue;
  const rowRes = shiftAxisInterval(m.r1, m.r2, dRow, minRow);
  if (!rowRes) continue;
  const [c1, c2] = colRes;
  const [r1, r2] = rowRes;
  if (c1 === c2 && r1 === r2) continue;
  out.push({c1, r1, c2, r2});
 }
 return out;
}

export function estimateTextWidthPx(text, bold = false) {
 const str = safeStr(text);
 if (!str) return 0;
 let px = 0;
 for (const ch of str) {
  if (NARROW_CHARS.has(ch)) px += 4.3;
  else if (WIDE_CHARS.has(ch)) px += 10.2;
  else px += 7.3;
 }
 return bold ? px * 1.07 : px;
}

export function computeAutoFitColumnWidth(sheet, evalCells, colIdx, {measureText = null, isTableHeaderRow = null} = {}) {
 /**
  * @param {unknown} txt
  * @param {boolean | {bold?: boolean, italic?: boolean, header?: boolean, mono?: boolean, colIdx?: number, cellKey?: string}} [opts]
  */
 const measure = (txt, opts = false) => {
  const s = safeStr(txt);
  if (!s) return 0;
  const optObj = typeof opts === 'boolean' ? {bold: opts} : opts || {};
  const isBold = Boolean(optObj.bold);
  if (typeof measureText === 'function') {
   const measured = measureText(s, isBold, optObj);
   if (measured !== null && measured !== undefined && Number.isFinite(Number(measured))) {
    return Number(measured);
   }
  }
  return estimateTextWidthPx(s, isBold);
 };
 const meta = sheet?.columns?.[String(colIdx)] || {};
 const colType = meta.type || 'text';
 const lbl = colIndexToLabel(colIdx);
 const titleText = safeStr(meta.title).trim();
 const customTitle = titleText && titleText !== lbl ? titleText : '';

 // Rubrikbredd: bara bokstav om ingen egen titel/typ/skydd/sortering finns
 let headerWidth = measure(lbl, {bold: true, header: true, colIdx}) + 18;
 if (customTitle) {
  headerWidth = measure(lbl, {bold: true, header: true, mono: true, colIdx}) + 12 + measure(customTitle, {bold: true, header: true, colIdx}) + 24;
 }
 if (colType !== 'text') headerWidth += 26;
 if (sheet?.columnSecurity?.[lbl] || sheet?.columnSecurity?.[String(colIdx)]) headerWidth += 44;
 if (sheet?.sortState?.axis === 'rows' && sheet.sortState.col === colIdx) headerWidth += 14;

 let maxWidthPx = headerWidth;
 const rowCount = sheet?.rowCount || 25;
 const frozenRows = Math.max(0, Number(sheet?.frozenRows) || 0);
 const merges = sheet?.merges || [];

 for (let r = 0; r < rowCount; r++) {
  const merge = findMergeAt(merges, colIdx, r);
  if (merge && merge.c2 > merge.c1) continue;

  const isFrozenRow = frozenRows > 0 && r < frozenRows;
  if (colType === 'checkbox' && !isFrozenRow) {
   maxWidthPx = Math.max(maxWidthPx, 40);
   continue;
  }
  if (colType === 'progress' && !isFrozenRow) {
   maxWidthPx = Math.max(maxWidthPx, 104);
   continue;
  }

  const k = cellKey(colIdx, r);
  const cell = sheet?.cells?.[k];
  if (cell?.redacted) continue;
  const txt = safeStr(evalCells?.[k]?.display ?? cell?.raw);
  if (!txt) continue;

  const isBold = Boolean(cell?.bold || (r === 0 && isFrozenRow));
  const isItalic = Boolean(cell?.italic);
  let widestLine = 0;
  for (const line of txt.split('\n')) {
   const lw = measure(line, {bold: isBold, italic: isItalic, cellKey: k, colIdx});
   if (lw > widestLine) widestLine = lw;
  }

  let cellChrome = colType === 'status' && !isFrozenRow ? 36 : 18;
  if (cell?.kpi) cellChrome += 14;
  if (cell?.liveRef) cellChrome += 48;
  if (evalCells?.[k]?.isProbabilistic && !isFrozenRow) cellChrome += 76;
  if (typeof isTableHeaderRow === 'function' && isTableHeaderRow(r)) cellChrome += 22;

  maxWidthPx = Math.max(maxWidthPx, widestLine + cellChrome);
 }

 return Math.max(40, Math.min(640, Math.ceil(maxWidthPx)));
}

export function resolveCellMergeRangeFromOp(op, sheetName = '') {
 if (!op) return null;
 if (op.range) return normalizeMergeRange(op.range, sheetName);
 if (op.key) {
  const p = parseCellKey(op.key);
  return p ? {c1: p.col, r1: p.row, c2: p.col, r2: p.row} : null;
 }
 const c1 = Math.trunc(Number(op.c1));
 const r1 = Math.trunc(Number(op.r1));
 const c2 = Math.trunc(Number(op.c2));
 const r2 = Math.trunc(Number(op.r2));
 if (![c1, r1, c2, r2].every(n => Number.isInteger(n) && n >= 0)) return null;
 return {c1: Math.min(c1, c2), r1: Math.min(r1, r2), c2: Math.max(c1, c2), r2: Math.max(r1, r2)};
}

/**
 * Hittar giltiga intilliggande grannceller för Smart Merge när exakt en cell är markerad (T-1931).
 * @param {Record<string, any> | null | undefined} sheet
 * @param {{c1: number, c2: number, r1: number, r2: number} | null | undefined} bounds
 */
export function computeMergeableNeighbors(sheet, bounds) {
 if (!sheet || !bounds) return [];
 if (bounds.c1 !== bounds.c2 || bounds.r1 !== bounds.r2) return [];
 const originCol = bounds.c1;
 const originRow = bounds.r1;
 const maxCol = Math.max(0, (sheet.colCount || 10) - 1);
 const maxRow = Math.max(0, (sheet.rowCount || 25) - 1);
 if (originCol < 0 || originCol > maxCol || originRow < 0 || originRow > maxRow) return [];
 const originKey = cellKey(originCol, originRow);
 if (sheet.cells?.[originKey]?.redacted) return [];
 if (findMergeAt(sheet.merges, originCol, originRow)) return [];

 const dirs = [
  {dir: 'right', dc: 1, dr: 0},
  {dir: 'down', dc: 0, dr: 1},
  {dir: 'left', dc: -1, dr: 0},
  {dir: 'up', dc: 0, dr: -1}
 ];
 const candidates = [];
 for (const {dir, dc, dr} of dirs) {
  let nc = originCol + dc;
  const nr = originRow + dr;
  if (dc !== 0) {
   while (nc >= 0 && nc <= maxCol && sheet.columns?.[String(nc)]?.hidden) nc += dc;
  }
  if (nc < 0 || nc > maxCol || nr < 0 || nr > maxRow) continue;
  const nKey = cellKey(nc, nr);
  if (sheet.cells?.[nKey]?.redacted) continue;
  if (findMergeAt(sheet.merges, nc, nr)) continue;
  candidates.push({
   dir,
   col: nc,
   row: nr,
   key: nKey,
   c1: Math.min(originCol, nc),
   c2: Math.max(originCol, nc),
   r1: Math.min(originRow, nr),
   r2: Math.max(originRow, nr)
  });
 }
 return candidates;
}

/**
 * Beräknar kontextuella urvalsförmågor så verktygsfält & sidfot döljer/inaktiverar omöjliga val (T-1931).
 * @param {Record<string, any> | null | undefined} sheet
 * @param {{c1: number, c2: number, r1: number, r2: number} | null | undefined} bounds
 * @param {number} [extraCount]
 * @param {boolean} [canEdit]
 */
export function computeArkSelectionCapabilities(sheet, bounds, extraCount = 0, canEdit = true) {
 if (!sheet || !bounds) {
  return {
   hasExistingMerge: false,
   canMerge: false,
   canUnmerge: false,
   needsNeighborPicker: false,
   neighbors: [],
   canNameRange: false,
   canSort: false,
   canPatternFill: false
  };
 }
 const expanded = expandBoundsForMerges(sheet.merges, bounds) || bounds;
 const hasExistingMerge = Boolean(
  Array.isArray(sheet.merges) && sheet.merges.some(m => m && m.c1 <= bounds.c2 && m.c2 >= bounds.c1 && m.r1 <= bounds.r2 && m.r2 >= bounds.r1)
 );
 const isMultiSpan = expanded.c2 > expanded.c1 || expanded.r2 > expanded.r1;
 const singleSel = Number(extraCount) === 0;
 const neighbors = !isMultiSpan && !hasExistingMerge && singleSel ? computeMergeableNeighbors(sheet, bounds) : [];
 const cellCount = (expanded.c2 - expanded.c1 + 1) * (expanded.r2 - expanded.r1 + 1);
 const canUnmerge = Boolean(canEdit && hasExistingMerge && singleSel);
 const canMerge = Boolean(canEdit && !hasExistingMerge && singleSel && (isMultiSpan || neighbors.length > 0));
 const needsNeighborPicker = Boolean(canEdit && !hasExistingMerge && singleSel && !isMultiSpan && neighbors.length > 0);
 return {
  hasExistingMerge,
  canMerge,
  canUnmerge,
  needsNeighborPicker,
  neighbors,
  canNameRange: Boolean(canEdit && cellCount > 1),
  canSort: Boolean(canEdit),
  canPatternFill: Boolean(canEdit && isMultiSpan)
 };
}
