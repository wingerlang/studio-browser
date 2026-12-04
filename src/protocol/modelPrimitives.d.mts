export declare const DEFAULT_TOOL_SCHEMA_VERSION = 1;
/** Klampar och normaliserar blanksteg i korta etiketter/rubriker. */
export declare function clampText(value: any, max?: number): string;
/** Validerar säkra entitets-ID:n (1..64 alfanumeriska tecken, _ eller -). */
export declare function isId(id: any): boolean;
/** Genererar ett unikt kort-ID med prefix. */
export declare function nextId(prefix?: string): string;
/** Returnerar standardiserat reducer-fel. */
export declare function fail(error: any): {
    ok: boolean;
    error: string;
};
/** Normaliserar en `liveRef`-pekare likformigt över alla verktyg (null om ogiltig). */
export declare function normalizeLiveRef(raw: any): Record<string, any> | null;
/**
 * Returnerar additivt grundskal (`schemaVersion`, `kind`, `seq`, `createdAt`, `theme`, `timer`, `watermark`, `permissions`, `liveWidgets`).
 * @param {string} kind
 * @param {Record<string, any>} [overrides]
 */
export declare function createBaseDocMeta(kind: string, overrides?: Record<string, any>): {
    schemaVersion: number;
    kind: string;
    seq: number;
    createdAt: number;
    theme: string;
    timer: any;
    watermark: any;
    permissions: any;
    liveWidgets: any;
};
