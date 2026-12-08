// Konfliktfria kollaborationsskydd för Concept | Ark (T-1869):
// mjukt redigeringslås, auto-glidning vid samtidig redigering av tom cell och atomisk radallokering.

import {cellKey, parseCellKey} from './formulaRanges.mjs';

const safeStr = v => (v === null || v === undefined ? '' : String(v));

/**
 * Sant om raden inte har något råinnehåll i någon cell.
 * @param {Record<string, any>} sheet
 * @param {number} row
 */
export function isRowCompletelyEmpty(sheet, row) {
 if (!sheet?.cells || typeof sheet.cells !== 'object') return true;
 for (const [k, cell] of Object.entries(sheet.cells)) {
  if (!cell || safeStr(cell.raw) === '') continue;
  const parsed = parseCellKey(k);
  if (parsed && parsed.row === row) return false;
 }
 return true;
}

/**
 * Hittar första helt tomma rad från `startRow` och framåt (respekterar frysta rader).
 * @param {Record<string, any>} sheet
 * @param {number} [startRow]
 */
export function findNextEmptyRow(sheet, startRow = 1) {
 const minRow = Math.max(0, Number(sheet?.frozenRows) || 0, Math.trunc(Number(startRow) || 0));
 let r = minRow;
 const maxScan = Math.max(minRow + 500, (Number(sheet?.rowCount) || 25) + 50);
 while (r < maxScan) {
  if (isRowCompletelyEmpty(sheet, r)) return r;
  r += 1;
 }
 return r;
}

/**
 * Returnerar aktiv redigerande kollega på cell `key` om låset fortfarande lever (< 15 s).
 * @param {Map<string, any> | null} remoteCursors
 * @param {string} sheetId
 * @param {string} key
 * @param {number} [now]
 */
export function findPeerEditingCell(remoteCursors, sheetId, key, now = Date.now()) {
 if (!remoteCursors || !sheetId || !key) return null;
 const entries = remoteCursors instanceof Map ? remoteCursors.values() : Array.isArray(remoteCursors) ? remoteCursors : [];
 for (const cur of entries) {
  if (!cur || !cur.editing || cur.sheetId !== sheetId) continue;
  const targetKey = cur.editingKey || cur.key;
  if (targetKey !== key) continue;
  if (typeof cur.at === 'number' && now - cur.at > 15_000) continue;
  return {
   name: safeStr(cur.name) || 'Kollega',
   color: safeStr(cur.color) || '#fbbf24',
   key: targetKey
  };
 }
 return null;
}

/**
 * Vid samtidig redigering av en ursprungligen tom cell (`expectedPrevRaw === ''` och `autoShiftEmptyRow: true`),
 * glid ned till första tomma rad i samma kolumn om en annan användare hann före.
 *
 * @param {Record<string, any>} sheet
 * @param {Record<string, any>} op
 * @param {Record<string, any>} actor
 * @returns {{ shifted: boolean, targetKey?: string, emptyRow?: number, col?: number }}
 */
export function resolveEmptyCellCollision(sheet, op, actor) {
 if (!sheet || !op?.autoShiftEmptyRow || op?.expectedPrevRaw !== '') return {shifted: false};
 const incomingRaw = safeStr(op.raw);
 if (incomingRaw === '') return {shifted: false};
 const parsed = parseCellKey(op.key);
 if (!parsed) return {shifted: false};
 const canon = parsed.key;
 const existing = sheet.cells?.[canon];
 if (!existing || safeStr(existing.raw) === '') return {shifted: false};
 const actorId = safeStr(actor?.id);
 if (!existing.updatedById || !actorId || existing.updatedById === actorId) return {shifted: false};

 const emptyRow = findNextEmptyRow(sheet, parsed.row + 1);
 return {
  shifted: true,
  targetKey: cellKey(parsed.col, emptyRow),
  emptyRow,
  col: parsed.col
 };
}
