export type StudioTransferItem = import('./convertShared.mjs').StudioTransferItem;
export type StudioTargetDoc = import('./convertShared.mjs').StudioTargetDoc;
/**
 * @typedef {import('./convertShared.mjs').StudioTransferItem} StudioTransferItem
 * @typedef {import('./convertShared.mjs').StudioTargetDoc} StudioTargetDoc
 */
/**
 * @param {Array<StudioTransferItem>} items
 * @param {{targetDoc?: StudioTargetDoc | null, liveLink?: boolean, targetPageId?: string | null}} [opts]
 * @returns {Array<Record<string, unknown>>}
 */
export declare function transferItemsToNotesOps(items: Array<StudioTransferItem>, { targetDoc, liveLink, targetPageId }?: {
    targetDoc?: StudioTargetDoc | null;
    liveLink?: boolean;
    targetPageId?: string | null;
}): Array<Record<string, unknown>>;
/**
 * @param {Array<StudioTransferItem>} items
 * @returns {Array<Record<string, unknown>>}
 */
export declare function transferItemsToPulseOps(items: Array<StudioTransferItem>): Array<Record<string, unknown>>;
/**
 * @param {Array<StudioTransferItem>} items
 * @param {{targetDoc?: StudioTargetDoc | null, liveLink?: boolean, sheetId?: string|null, startCol?: number, startRow?: number|null}} [opts]
 * @returns {Array<Record<string, unknown>>}
 */
export declare function transferItemsToArkOps(items: Array<StudioTransferItem>, { targetDoc, liveLink, sheetId, startCol, startRow }?: {
    targetDoc?: StudioTargetDoc | null;
    liveLink?: boolean;
    sheetId?: string | null;
    startCol?: number;
    startRow?: number | null;
}): Array<Record<string, unknown>>;
