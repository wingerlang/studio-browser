/**
 * Extraherar skanningsbara textsnippets ur ett redan projicerat Concept Suite-dokument (`0 bytes` vid dolda/redacted delar).
 * Delas mellan `entityBacklinks.mjs` och `protocol/graphWhereUsed.mjs`.
 * @param {Record<string, unknown> | null | undefined} doc
 * @param {{ audienceView?: boolean, canSeeDepthTier?: ((tier: string, doc: Record<string, unknown>) => boolean) | null, isItemAllowed?: ((item: Record<string, unknown>, doc: Record<string, unknown>) => boolean) | null }} [options]
 * @returns {Array<{ anchor: string, field: string, text: string, depthTier?: string, sheetId?: string, sheetName?: string, cellKey?: string, col?: number, row?: number }>}
 */
export declare function extractProjectedDocumentSnippets(doc: Record<string, unknown> | null | undefined, options?: {
    audienceView?: boolean;
    canSeeDepthTier?: ((tier: string, doc: Record<string, unknown>) => boolean) | null;
    isItemAllowed?: ((item: Record<string, unknown>, doc: Record<string, unknown>) => boolean) | null;
}): Array<{
    anchor: string;
    field: string;
    text: string;
    depthTier?: string;
    sheetId?: string;
    sheetName?: string;
    cellKey?: string;
    col?: number;
    row?: number;
}>;
/**
 * Klassificerar backlink-kategori utifrån explicit slot/category eller svensk dokumenttitel.
 * @param {Record<string, unknown> | null | undefined} doc
 * @param {string} [sheetName]
 * @returns {import('../types/core.d.mts').EntityBacklinkCategory}
 */
export declare function classifyBacklinkCategory(doc: Record<string, unknown> | null | undefined, sheetName?: string): import('../types/core.d.mts').EntityBacklinkCategory;
/**
 * Bygger ett komplett, Zero-Leak-säkrat korsverktygs-index för Person & Plats tvärs över Concept-sviten.
 * @param {Record<string, unknown>} [input]
 * @returns {import('../types/core.d.mts').EntityBacklinkIndex}
 */
export declare function buildEntityBacklinkIndex(input?: Record<string, unknown>): import('../types/core.d.mts').EntityBacklinkIndex;
