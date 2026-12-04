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
/**
 * Universal Block Bus: konvertera StudioTransferItem[] till konkreta realtime-operationer för målverktyget.
 * @param {'deck'|'whiteboard'|'mindmap'|'notes'|'pulse'|'ark'} targetTool
 * @param {Array<object>} items
 * @param {{targetDoc?: object, liveLink?: boolean, tabId?: string, targetPageId?: string, sheetId?: string|null, startCol?: number, startRow?: number|null}} opts
 * @returns {Array<object>}
 */
export declare function transferItemsToTargetOps(targetTool: 'deck' | 'whiteboard' | 'mindmap' | 'notes' | 'pulse' | 'ark', items?: Array<object>, { targetDoc, liveLink, tabId, targetPageId, sheetId, startCol, startRow }?: {
    targetDoc?: object;
    liveLink?: boolean;
    tabId?: string;
    targetPageId?: string;
    sheetId?: string | null;
    startCol?: number;
    startRow?: number | null;
}): Array<object>;
/**
 * Extrahera StudioTransferItem[] från valfritt Studio-dokuments tillstånd.
 */
export declare function docToTransferItems(sourceTool: any, doc: any, sourceRoomId?: string): any;
/**
 * Beräkna minimala realtime-uppdateringar för live-länkade mål när valfri källflik ändras.
 * @param {'mindmap'|'whiteboard'|'deck'|'notes'|'ark'} targetTool
 * @param {object} targetDoc
 * @param {string} sourceRoomId
 * @param {object} sourceDoc
 * @returns {Array<object>}
 */
export declare function computeLiveLinkUpdateOps(targetTool: 'mindmap' | 'whiteboard' | 'deck' | 'notes' | 'ark', targetDoc: object, sourceRoomId: string, sourceDoc: object, visitedRefs?: null): Array<object>;
