export type StudioTargetDoc = import('./convertShared.mjs').StudioTargetDoc;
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
