export { mindToBoardState, pulseToBoardState } from './convertBoardImports.mjs';
export { docToTransferItems } from './convertDocExtract.mjs';
export { computeLiveLinkUpdateOps } from './convertLiveLinks.mjs';
export type StudioTransferItem = import('./convertShared.mjs').StudioTransferItem;
export type StudioTargetDoc = import('./convertShared.mjs').StudioTargetDoc;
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
export declare function transferItemsToTargetOps(targetTool: 'deck' | 'whiteboard' | 'mindmap' | 'notes' | 'pulse' | 'ark', items?: Array<StudioTransferItem>, opts?: {
    targetDoc?: StudioTargetDoc | null;
    liveLink?: boolean;
    tabId?: string | null;
    targetPageId?: string | null;
    sheetId?: string | null;
    startCol?: number;
    startRow?: number | null;
}): Array<Record<string, unknown>>;
