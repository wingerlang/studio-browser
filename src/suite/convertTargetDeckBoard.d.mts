export type StudioTransferItem = import('./convertShared.mjs').StudioTransferItem;
export type StudioTargetDoc = import('./convertShared.mjs').StudioTargetDoc;
/**
 * @typedef {import('./convertShared.mjs').StudioTransferItem} StudioTransferItem
 * @typedef {import('./convertShared.mjs').StudioTargetDoc} StudioTargetDoc
 */
/**
 * @param {Array<StudioTransferItem>} items
 * @param {{liveLink?: boolean}} [opts]
 * @returns {Array<Record<string, unknown>>}
 */
export declare function transferItemsToDeckOps(items: Array<StudioTransferItem>, { liveLink }?: {
    liveLink?: boolean;
}): Array<Record<string, unknown>>;
/**
 * @param {Array<StudioTransferItem>} items
 * @param {{targetDoc?: StudioTargetDoc | null, liveLink?: boolean, tabId?: string | null}} [opts]
 * @returns {Array<Record<string, unknown>>}
 */
export declare function transferItemsToBoardOps(items: Array<StudioTransferItem>, { targetDoc, liveLink, tabId }?: {
    targetDoc?: StudioTargetDoc | null;
    liveLink?: boolean;
    tabId?: string | null;
}): Array<Record<string, unknown>>;
/**
 * @param {Array<StudioTransferItem>} items
 * @param {{targetDoc?: StudioTargetDoc | null, liveLink?: boolean}} [opts]
 * @returns {Array<Record<string, unknown>>}
 */
export declare function transferItemsToMindmapOps(items: Array<StudioTransferItem>, { targetDoc, liveLink }?: {
    targetDoc?: StudioTargetDoc | null;
    liveLink?: boolean;
}): Array<Record<string, unknown>>;
