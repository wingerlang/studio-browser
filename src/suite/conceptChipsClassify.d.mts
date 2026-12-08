export type ConceptChip = import('./conceptChipsTokens.mjs').ConceptChip;
export type ChipCatalog = import('./conceptChipsTokens.mjs').ChipCatalog;
/** @typedef {import('./conceptChipsTokens.mjs').ConceptChip} ConceptChip */
/** @typedef {import('./conceptChipsTokens.mjs').ChipCatalog} ChipCatalog */
/**
 * @param {string} rawToken
 * @param {{
 *  resolveToken?: ((tok: string) => string) | null,
 *  graphResolved?: Map<string, string> | null,
 *  catalog?: ChipCatalog,
 *  allowUnmatchedMention?: boolean,
 *  getWidgetState?: ((id: string, now?: number) => Record<string, unknown> | null) | Record<string, Record<string, unknown>> | null,
 *  getRoomTimer?: ((id: string, now?: number) => Record<string, unknown> | null) | null,
 *  getRoomContext?: (() => Record<string, unknown>) | Record<string, unknown> | null,
 *  widgetScope?: string,
 *  now?: number,
 *  preserveContextTokens?: boolean
 * }} [opts]
 * @returns {ConceptChip | null}
 */
export declare function classifyTokenToChip(rawToken: string, { resolveToken, graphResolved, catalog, allowUnmatchedMention, getWidgetState, getRoomTimer, getRoomContext, widgetScope, now, preserveContextTokens }?: {
    resolveToken?: ((tok: string) => string) | null;
    graphResolved?: Map<string, string> | null;
    catalog?: ChipCatalog;
    allowUnmatchedMention?: boolean;
    getWidgetState?: ((id: string, now?: number) => Record<string, unknown> | null) | Record<string, Record<string, unknown>> | null;
    getRoomTimer?: ((id: string, now?: number) => Record<string, unknown> | null) | null;
    getRoomContext?: (() => Record<string, unknown>) | Record<string, unknown> | null;
    widgetScope?: string;
    now?: number;
    preserveContextTokens?: boolean;
}): ConceptChip | null;
/** Returnerar true om texten innehåller minst ett person-chip. */
export declare function textHasPersonChips(rawText: any, { catalog }?: {
    catalog?: null | undefined;
}): boolean;
/** Skriver om alla person-tokens i en text så att initialer visas eller döljs. */
export declare function rewritePersonAvatarInText(rawText: any, hideAvatar?: boolean, { catalog }?: {
    catalog?: null | undefined;
}): string;
/** Skriver om alla person-tokens i en text till ett gemensamt visningsläge. */
export declare function rewritePersonViewsInText(rawText: any, viewMode?: string, { catalog }?: {
    catalog?: null | undefined;
}): string;
