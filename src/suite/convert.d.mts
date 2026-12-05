/**
 * Konvertera en Concept | Pulse-session till ett komplett Concept | Board-dokument.
 */
export declare function pulseToBoardState(pulseDoc: any, { id, actor }?: {
    actor?: {
        id: string;
        name: string;
    } | undefined;
    id?: string | undefined;
}): import("../whiteboard/model.mjs").BoardState;
/**
 * Konvertera en Concept | Mind-tankekarta till ett Concept | Board-dokument.
 */
export declare function mindToBoardState(mindDoc: any, { id, actor }?: {
    actor?: {
        id: string;
        name: string;
    } | undefined;
    id?: string | undefined;
}): import("../whiteboard/model.mjs").BoardState;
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
 * Universal Block Bus: konvertera StudioTransferItem[] till konkreta realtime-operationer för målverktyget.
 * @param {'deck'|'whiteboard'|'mindmap'|'notes'|'pulse'|'ark'} targetTool
 * @param {Array<StudioTransferItem>} items
 * @param {{targetDoc?: StudioTargetDoc | null, liveLink?: boolean, tabId?: string | null, targetPageId?: string | null, sheetId?: string|null, startCol?: number, startRow?: number|null}} [opts]
 * @returns {Array<Record<string, unknown>>}
 */
export declare function transferItemsToTargetOps(targetTool: 'deck' | 'whiteboard' | 'mindmap' | 'notes' | 'pulse' | 'ark', items?: Array<StudioTransferItem>, { targetDoc, liveLink, tabId, targetPageId, sheetId, startCol, startRow }?: {
    targetDoc?: StudioTargetDoc | null;
    liveLink?: boolean;
    tabId?: string | null;
    targetPageId?: string | null;
    sheetId?: string | null;
    startCol?: number;
    startRow?: number | null;
}): Array<Record<string, unknown>>;
/**
 * Extrahera StudioTransferItem[] från valfritt Studio-dokuments tillstånd.
 */
export declare function docToTransferItems(sourceTool: any, doc: any, sourceRoomId?: string): any;
/**
 * Beräkna minimala realtime-uppdateringar för live-länkade mål när valfri källflik ändras.
 * @param {'mindmap'|'whiteboard'|'deck'|'notes'|'ark'} targetTool
 * @param {StudioTargetDoc} targetDoc
 * @param {string} sourceRoomId
 * @param {Record<string, unknown>} sourceDoc
 * @param {Set<string> | null} [visitedRefs]
 * @returns {Array<Record<string, unknown>>}
 */
export declare function computeLiveLinkUpdateOps(targetTool: 'mindmap' | 'whiteboard' | 'deck' | 'notes' | 'ark', targetDoc: StudioTargetDoc, sourceRoomId: string, sourceDoc: Record<string, unknown>, visitedRefs?: Set<string> | null): Array<Record<string, unknown>>;
