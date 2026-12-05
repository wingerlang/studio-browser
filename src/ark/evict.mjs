// Ren domänlogik för att flytta undan överskrivna värden efter klistra in, /fill eller mönsterfyllning.
// Helt fri från DOM; respekterar alltid cell.redacted (Zero-Leak) och bevarar formelrelationer samt cellformat.

import {cellKey, colIndexToLabel, parseCellKey, shiftFormulaReferences} from './formula.mjs';
import {parseTableBounds} from './tables.mjs';

export const EVICT_MODES = Object.freeze(['right', 'below', 'sheet']);

const safeStr = v => (v === null || v === undefined ? '' : String(v));

export function nextEvictCycleMode(mode) {
 const idx = EVICT_MODES.indexOf(mode);
 return idx >= 0 ? EVICT_MODES[(idx + 1) % EVICT_MODES.length] : 'right';
}

function formatBoundsRangeRef(bounds) {
 if (!bounds) return '';
 const from = cellKey(bounds.c1, bounds.r1);
 const to = cellKey(bounds.c2, bounds.r2);
 return from === to ? from : `${from}:${to}`;
}

function extractPreservedStyle(cell) {
 if (!cell || typeof cell !== 'object') return {};
 const style = {};
 if (cell.bold) style.bold = true;
 if (cell.italic) style.italic = true;
 if (cell.underline) style.underline = true;
 if (cell.strike) style.strike = true;
 if (cell.bg) style.bg = safeStr(cell.bg);
 if (cell.kpi) style.kpi = true;
 if (cell.liveRef && typeof cell.liveRef === 'object') style.liveRef = {...cell.liveRef};
 return style;
}

/**
 * Fångar alla icke-tomma celler i målområdet som faktiskt skrivs över (hoppar alltid över redacted).
 * @param {Record<string, any>} sheet
 * @param {Array<{key?: string, raw?: unknown, clear?: boolean}>} incomingChanges
 * @param {string | null} [sheetId]
 */
export function captureOverwrittenSnapshot(sheet, incomingChanges, sheetId = null) {
 if (!sheet || !Array.isArray(incomingChanges) || !incomingChanges.length) return null;

 const dedup = new Map();
 let srcC1 = Infinity;
 let srcC2 = -Infinity;
 let srcR1 = Infinity;
 let srcR2 = -Infinity;

 for (const ch of incomingChanges) {
  const p = parseCellKey(ch?.key);
  if (!p) continue;
  srcC1 = Math.min(srcC1, p.col);
  srcC2 = Math.max(srcC2, p.col);
  srcR1 = Math.min(srcR1, p.row);
  srcR2 = Math.max(srcR2, p.row);
  dedup.set(p.key, {p, ch});
 }

 if (!dedup.size || srcC1 > srcC2) return null;

 const items = [];
 let evC1 = Infinity;
 let evC2 = -Infinity;
 let evR1 = Infinity;
 let evR2 = -Infinity;

 for (const [canon, entry] of dedup.entries()) {
  const cell = sheet.cells?.[canon];
  if (!cell || cell.redacted) continue;
  const oldRaw = safeStr(cell.raw);
  if (oldRaw.trim() === '') continue;

  const {ch, p} = entry;
  const nextRaw = ch.clear ? '' : ch.raw !== undefined ? safeStr(ch.raw) : oldRaw;
  if (nextRaw === oldRaw) continue;

  evC1 = Math.min(evC1, p.col);
  evC2 = Math.max(evC2, p.col);
  evR1 = Math.min(evR1, p.row);
  evR2 = Math.max(evR2, p.row);

  items.push({
   key: canon,
   col: p.col,
   row: p.row,
   raw: oldRaw,
   style: extractPreservedStyle(cell)
  });
 }

 if (!items.length) return null;

 items.sort((a, b) => a.row - b.row || a.col - b.col);
 const evictedBounds = {c1: evC1, c2: evC2, r1: evR1, r2: evR2};
 return {
  sheetId: sheetId || sheet.id || '',
  items,
  sourceBounds: {c1: srcC1, c2: srcC2, r1: srcR1, r2: srcR2},
  evictedBounds,
  rangeRef: formatBoundsRangeRef(evictedBounds)
 };
}

function collectOccupiedKeys(sheet, excludeKeys = null) {
 const occupied = new Set();
 const excluded = excludeKeys instanceof Set ? excludeKeys : new Set();

 for (const [rawKey, cell] of Object.entries(sheet?.cells || {})) {
  const p = parseCellKey(rawKey);
  if (!p || excluded.has(p.key)) continue;
  if (cell?.redacted || safeStr(cell?.raw).trim() !== '') {
   occupied.add(p.key);
  }
 }

 for (const m of sheet?.merges || []) {
  for (let r = m.r1; r <= m.r2; r++) {
   for (let c = m.c1; c <= m.c2; c++) {
    const k = cellKey(c, r);
    if (!excluded.has(k)) occupied.add(k);
   }
  }
 }

 for (const tbl of Object.values(sheet?.tables || {})) {
  const tb = parseTableBounds(tbl, sheet?.name);
  if (!tb) continue;
  for (let r = tb.r1; r <= tb.r2; r++) {
   for (let c = tb.c1; c <= tb.c2; c++) {
    const k = cellKey(c, r);
    if (!excluded.has(k)) occupied.add(k);
   }
  }
 }

 return occupied;
}

/**
 * Hittar närmaste lediga rektangel till höger, under eller på ett nytt blad.
 * Faller tillbaka från `'right'` till `'below'` om kolumnerna upp till 52 tar slut.
 */
export function findFreePlacement(sheet, sourceBounds, width, height, {mode = 'right', gap = 1, excludeKeys = null} = {}) {
 const w = Math.max(1, Math.min(52, Math.trunc(width) || 1));
 const h = Math.max(1, Math.min(500, Math.trunc(height) || 1));

 if (mode === 'sheet') {
  return {mode: 'sheet', col: 0, row: 1, width: w, height: h, hasHeaderRow: true};
 }

 const occupied = collectOccupiedKeys(sheet, excludeKeys);
 const frozenRows = Math.max(0, Number(sheet?.frozenRows) || 0);
 const rectFree = (c0, r0, rw, rh) => {
  if (c0 < 0 || c0 + rw > 52 || r0 < 0 || r0 + rh > 500) return false;
  for (let r = r0; r < r0 + rh; r++) {
   for (let c = c0; c < c0 + rw; c++) {
    if (occupied.has(cellKey(c, r))) return false;
   }
  }
  return true;
 };

 const src = sourceBounds || {c1: 0, c2: 0, r1: 0, r2: 0};

 if (mode === 'right') {
  const r0 = Math.max(0, Math.min(500 - h, src.r1));
  for (let c = Math.max(0, src.c2 + 1 + gap); c + w <= 52; c++) {
   if (rectFree(c, r0, w, h)) {
    const hasHeaderRow = r0 > 0 && (frozenRows <= 1 || r0 > frozenRows) && rectFree(c, r0 - 1, w, 1);
    return {mode: 'right', col: c, row: r0, width: w, height: h, hasHeaderRow};
   }
  }
 }

 // Under källområdet (eller fallback från 'right' när arket är fullt åt höger)
 const c0 = Math.max(0, Math.min(52 - w, src.c1));
 const startRow = Math.max(0, src.r2 + 1 + gap);
 for (let r = startRow; r + h <= 500; r++) {
  if (rectFree(c0, r, w, h)) {
   const hasHeaderRow = r > 0 && (frozenRows <= 1 || r > frozenRows) && rectFree(c0, r - 1, w, 1);
   return {mode: 'below', col: c0, row: r, width: w, height: h, hasHeaderRow};
  }
 }

 const fallbackRow = Math.max(0, Math.min(500 - h, startRow));
 return {mode: 'below', col: c0, row: fallbackRow, width: w, height: h, hasHeaderRow: false};
}

/**
 * Skapar reducer-operationer för att placera undanträngda värden i valt läge
 * och städa upp ev. föregående placering vid cykling.
 */
export function buildEvictPlacementOps(doc, snapshot, {mode = 'right', previousPlacement = null, newSheetId = null} = {}) {
 if (!doc || !snapshot?.items?.length) return {ok: false, reason: 'Inget överskrivet värde att flytta.'};

 const srcSheet = doc.sheets?.[snapshot.sheetId];
 if (!srcSheet) return {ok: false, reason: 'Källbladet saknas.'};

 const evBounds = snapshot.evictedBounds || snapshot.sourceBounds;
 const width = evBounds.c2 - evBounds.c1 + 1;
 const height = evBounds.r2 - evBounds.r1 + 1;

 const prevSameSheet = previousPlacement?.sheetId === snapshot.sheetId;
 const prevKeysList = previousPlacement ? [...(previousPlacement.keys || []), ...(previousPlacement.headerKey ? [previousPlacement.headerKey] : [])] : [];
 const excludeKeys = prevSameSheet ? new Set(prevKeysList) : null;

 const requestedMode = EVICT_MODES.includes(mode) ? mode : 'right';
 const place = findFreePlacement(srcSheet, snapshot.sourceBounds, width, height, {mode: requestedMode, gap: 1, excludeKeys});

 const movedChanges = [];
 const placedKeys = [];
 for (const item of snapshot.items) {
  const relCol = item.col - evBounds.c1;
  const relRow = item.row - evBounds.r1;
  const dstCol = place.col + relCol;
  const dstRow = place.row + relRow;
  const dstKey = cellKey(dstCol, dstRow);
  const raw = item.raw.startsWith('=') ? shiftFormulaReferences(item.raw, dstCol - item.col, dstRow - item.row) : item.raw;
  movedChanges.push({...(item.style || {}), key: dstKey, raw});
  placedKeys.push(dstKey);
 }

 const headerKey = place.hasHeaderRow ? cellKey(place.col, place.row - 1) : null;
 if (headerKey) {
  movedChanges.unshift({
   key: headerKey,
   raw: `↳ Undanflyttat (${snapshot.rangeRef})`,
   italic: true
  });
 }

 const dstRangeRef = `${colIndexToLabel(place.col)}${place.row + 1}:${colIndexToLabel(place.col + width - 1)}${place.row + height}`;

 if (place.mode === 'sheet') {
  const targetSid = newSheetId || `sheet_evict_${Date.now().toString(36)}`;
  const ops = [];
  if (previousPlacement && prevKeysList.length && doc.sheets?.[previousPlacement.sheetId]) {
   ops.push({
    type: 'cell:batch',
    sheetId: previousPlacement.sheetId,
    changes: prevKeysList.map(k => ({key: k, clear: true, skipHistory: true}))
   });
  }
  ops.push({type: 'sheet:add', id: targetSid, name: `Undanflyttat ${snapshot.rangeRef}`});
  ops.push({type: 'cell:batch', sheetId: targetSid, changes: movedChanges});
  return {
   ok: true,
   mode: 'sheet',
   nextMode: nextEvictCycleMode('sheet'),
   ops,
   placement: {
    mode: 'sheet',
    sheetId: targetSid,
    col: place.col,
    row: place.row,
    width,
    height,
    keys: placedKeys,
    headerKey,
    rangeRef: dstRangeRef
   }
  };
 }

 const writtenSet = new Set(placedKeys);
 if (headerKey) writtenSet.add(headerKey);
 const ops = [];
 if (previousPlacement && prevKeysList.length && !prevSameSheet && doc.sheets?.[previousPlacement.sheetId]) {
  ops.push({
   type: 'cell:batch',
   sheetId: previousPlacement.sheetId,
   changes: prevKeysList.map(k => ({key: k, clear: true, skipHistory: true}))
  });
 }
 const clearOldSameSheet = prevSameSheet ? prevKeysList.filter(k => !writtenSet.has(k)).map(k => ({key: k, clear: true, skipHistory: true})) : [];
 ops.push({
  type: 'cell:batch',
  sheetId: snapshot.sheetId,
  changes: [...clearOldSameSheet, ...movedChanges]
 });

 return {
  ok: true,
  mode: place.mode,
  nextMode: nextEvictCycleMode(place.mode),
  ops,
  placement: {
   mode: place.mode,
   sheetId: snapshot.sheetId,
   col: place.col,
   row: place.row,
   width,
   height,
   keys: placedKeys,
   headerKey,
   rangeRef: dstRangeRef
  }
 };
}
