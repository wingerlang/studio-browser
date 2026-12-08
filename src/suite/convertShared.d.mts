export declare const safeStr: (v: any) => string;
export declare function formatTableRowLines(rows?: any[]): string[];
export type StudioTransferItem = {
    kind?: string;
    title?: string;
    text?: string;
    items?: Array<unknown>;
    checklistItems?: Array<{
        id?: string;
        text?: string;
        done?: boolean;
        owner?: string;
        deadline?: string;
    }>;
    headers?: Array<unknown>;
    rows?: Array<unknown>;
    sourceTool?: string;
    sourceRoomId?: string;
    sourcePageId?: string;
    sourceBlockId?: string;
    sourceEntityId?: string;
    sourceLabel?: string;
    sourceTitle?: string;
    viewId?: string;
    imageUrl?: string;
    value?: unknown;
    unit?: string;
    trend?: string;
    target?: unknown;
    period?: string;
    color?: string;
    personName?: string;
    personRole?: string;
    personEmail?: string;
    shortcut?: {
        targetTool?: string;
        targetRoomId?: string;
        label?: string;
    };
    rootId?: string;
    nodes?: Record<string, Record<string, unknown>>;
    blockKind?: string;
};
export type LiveRefRecord = {
    sourceTool: string;
    sourceRoomId: string;
    sourcePageId: string;
    sourceBlockId: string;
    sourceEntityId: string;
    sourceTitle?: string;
    field: string;
    itemIndex: number;
    rowIndex?: number;
    colIndex?: number;
    itemId?: string;
};
export type StudioTargetDoc = {
    activeTabId?: string;
    activeSheetId?: string;
    sheetOrder?: string[];
    rootId?: string;
    nodes?: Record<string, {
        id: string;
        text: string;
        liveRef?: LiveRefRecord;
    }>;
    notes?: Record<string, {
        id: string;
        kind: string;
        title?: string;
        text?: string;
        headers?: unknown[];
        rows?: unknown[];
        items?: unknown[];
        liveRef?: LiveRefRecord;
    }>;
    slides?: Array<{
        id: string;
        title?: string;
        subtitle?: string;
        body?: string;
        layout?: string;
        liveRef?: LiveRefRecord;
        freeBlocks?: Array<{
            id: string;
            text?: string;
            liveRef?: LiveRefRecord;
        }>;
    }>;
    pages?: Record<string, {
        id: string;
        blocks?: Array<{
            id: string;
            kind: string;
            text?: string;
            headers?: unknown[];
            rows?: unknown[];
            items?: Array<{
                id?: string;
                text?: string;
            }>;
            liveRef?: LiveRefRecord;
        }>;
    }>;
    sheets?: Record<string, {
        cells?: Record<string, {
            raw?: unknown;
            liveRef?: LiveRefRecord;
        }>;
    }>;
};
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
export declare function makeLiveRef(item: StudioTransferItem, field: string, itemIndex?: number, extra?: {
    rowIndex?: number;
    colIndex?: number;
    itemId?: string;
}): LiveRefRecord | null;
export declare function nextArkStartRow(targetDoc: any, sheetId: any): number;
export declare function nextBoardStartPos(targetDoc: any, tabId: any): {
    x: number;
    y: number;
};
