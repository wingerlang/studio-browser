// Delade typer och hjälpfunktioner för Universal Block Bus och konverterare.

import {parseCellKey} from '../ark/formula.mjs';

export const safeStr = v => (v === null || v === undefined ? '' : String(v));

export function formatTableRowLines(rows = []) {
 return (rows || [])
  .map(r =>
   Array.isArray(r)
    ? r
       .map(safeStr)
       .filter(c => c.trim() !== '')
       .join(' · ')
    : safeStr(r)
  )
  .filter(l => l.trim() !== '');
}

/**
 * @typedef {{
 *  kind?: string, title?: string, text?: string, items?: Array<unknown>, checklistItems?: Array<{id?: string, text?: string, done?: boolean, owner?: string, deadline?: string}>,
 *  headers?: Array<unknown>, rows?: Array<unknown>, sourceTool?: string, sourceRoomId?: string, sourcePageId?: string,
 *  sourceBlockId?: string, sourceEntityId?: string, sourceLabel?: string, sourceTitle?: string, viewId?: string,
 *  imageUrl?: string, value?: unknown, unit?: string, trend?: string, target?: unknown, period?: string, color?: string,
 *  personName?: string, personRole?: string, personEmail?: string, shortcut?: {targetTool?: string, targetRoomId?: string, label?: string},
 *  rootId?: string, nodes?: Record<string, Record<string, unknown>>, blockKind?: string
 * }} StudioTransferItem
 */
/**
 * @typedef {{
 *  sourceTool: string, sourceRoomId: string, sourcePageId: string, sourceBlockId: string, sourceEntityId: string,
 *  sourceTitle?: string, field: string, itemIndex: number, rowIndex?: number, colIndex?: number, itemId?: string
 * }} LiveRefRecord
 */
/**
 * @typedef {{
 *  activeTabId?: string, activeSheetId?: string, sheetOrder?: string[], rootId?: string,
 *  nodes?: Record<string, {id: string, text: string, liveRef?: LiveRefRecord}>,
 *  notes?: Record<string, {id: string, kind: string, title?: string, text?: string, headers?: unknown[], rows?: unknown[], items?: unknown[], liveRef?: LiveRefRecord}>,
 *  slides?: Array<{id: string, title?: string, subtitle?: string, body?: string, layout?: string, liveRef?: LiveRefRecord, freeBlocks?: Array<{id: string, text?: string, liveRef?: LiveRefRecord}>}>,
 *  pages?: Record<string, {id: string, blocks?: Array<{id: string, kind: string, text?: string, headers?: unknown[], rows?: unknown[], items?: Array<{id?: string, text?: string}>, liveRef?: LiveRefRecord}>}>,
 *  sheets?: Record<string, {cells?: Record<string, {raw?: unknown, liveRef?: LiveRefRecord}>}>
 * }} StudioTargetDoc
 */

/**
 * @param {StudioTransferItem} item
 * @param {string} field
 * @param {number} [itemIndex]
 * @param {{rowIndex?: number, colIndex?: number, itemId?: string}} [extra]
 * @returns {LiveRefRecord | null}
 */
export function makeLiveRef(item, field, itemIndex = 0, extra = {}) {
 if (!item?.sourceRoomId || (!item?.sourcePageId && !item?.sourceEntityId)) return null;
 /** @type {LiveRefRecord} */
 const out = {
  sourceTool: String(item.sourceTool || 'notes'),
  sourceRoomId: String(item.sourceRoomId),
  sourcePageId: item.sourcePageId ? String(item.sourcePageId) : '',
  sourceBlockId: item.sourceBlockId ? String(item.sourceBlockId) : '',
  sourceEntityId: item.sourceEntityId ? String(item.sourceEntityId) : '',
  ...(item.sourceTitle || item.title
   ? {
      sourceTitle: safeStr(item.sourceTitle || item.title)
       .trim()
       .slice(0, 120)
     }
   : {}),
  field,
  itemIndex
 };
 if (extra && typeof extra === 'object') {
  if (Number.isInteger(Number(extra.rowIndex))) out.rowIndex = Number(extra.rowIndex);
  if (Number.isInteger(Number(extra.colIndex))) out.colIndex = Number(extra.colIndex);
  if (extra.itemId) out.itemId = safeStr(extra.itemId);
 }
 return out;
}

export function nextArkStartRow(targetDoc, sheetId) {
 const cells = targetDoc?.sheets?.[sheetId]?.cells;
 if (!cells || typeof cells !== 'object') return 0;
 let maxRow = -1;
 for (const [k, cell] of Object.entries(cells)) {
  if (!cell) continue;
  const hasContent = safeStr(cell.raw).trim() !== '' || Boolean(cell.liveRef || cell.kpi);
  if (!hasContent) continue;
  const parsed = parseCellKey(k);
  if (parsed && parsed.row > maxRow) maxRow = parsed.row;
 }
 return maxRow < 0 ? 0 : maxRow + 2;
}

export function nextBoardStartPos(targetDoc, tabId) {
 const notes = Object.values(targetDoc?.notes || {}).filter(n => (n.tabId || 'tab_main') === (tabId || 'tab_main'));
 if (notes.length === 0) return {x: 100, y: 120};
 let maxY = 100;
 for (const n of notes) maxY = Math.max(maxY, (Number(n.y) || 0) + (Number(n.h) || 150));
 return {x: 100, y: maxY + 36};
}
