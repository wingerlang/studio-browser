// Konverterare mellan Concept-verktyg: Pulse -> Board, Mind -> Board samt Universal Block Bus.

import {transferItemsToBoardOps, transferItemsToDeckOps, transferItemsToMindmapOps} from './convertTargetDeckBoard.mjs';
import {transferItemsToArkOps, transferItemsToNotesOps, transferItemsToPulseOps} from './convertTargetTextArk.mjs';

export {mindToBoardState, pulseToBoardState} from './convertBoardImports.mjs';
export {docToTransferItems} from './convertDocExtract.mjs';
export {computeLiveLinkUpdateOps} from './convertLiveLinks.mjs';

/**
 * @typedef {import('./convertShared.mjs').StudioTransferItem} StudioTransferItem
 * @typedef {import('./convertShared.mjs').StudioTargetDoc} StudioTargetDoc
 */

/**
 * Universal Block Bus: konvertera StudioTransferItem[] till konkreta realtime-operationer för målverktyget.
 * @param {'deck'|'whiteboard'|'mindmap'|'notes'|'pulse'|'ark'} targetTool
 * @param {Array<StudioTransferItem>} items
 * @param {{targetDoc?: StudioTargetDoc | null, liveLink?: boolean, tabId?: string | null, targetPageId?: string | null, sheetId?: string|null, startCol?: number, startRow?: number|null}} [opts]
 * @returns {Array<Record<string, unknown>>}
 */
export function transferItemsToTargetOps(targetTool, items = [], opts = {}) {
 if (!Array.isArray(items) || items.length === 0) return [];
 if (targetTool === 'deck') return transferItemsToDeckOps(items, opts);
 if (targetTool === 'whiteboard') return transferItemsToBoardOps(items, opts);
 if (targetTool === 'mindmap') return transferItemsToMindmapOps(items, opts);
 if (targetTool === 'notes') return transferItemsToNotesOps(items, opts);
 if (targetTool === 'pulse') return transferItemsToPulseOps(items);
 if (targetTool === 'ark') return transferItemsToArkOps(items, opts);
 return [];
}
