/**
 * Klassificerar dokument via explicit entitetsbindning (utan skör nyckelords-regex).
 * @param {Record<string, unknown> | null | undefined} doc
 * @returns {{ bound: boolean, semanticKind: 'operations' | 'intranet' | 'circle' | 'standalone', entityKey: string | null, slot: string | null }}
 */
export declare function classifyDocumentByExplicitBinding(doc: Record<string, unknown> | null | undefined): {
    bound: boolean;
    semanticKind: 'operations' | 'intranet' | 'circle' | 'standalone';
    entityKey: string | null;
    slot: string | null;
};
/**
 * Löser vanliga svenska direktfrågor deterministiskt med Zero-Leak-garanti (< 1 ms).
 * @param {string} rawQuery
 * @param {import('../core/entityLens.mjs').EntityLensContext} [ctx]
 * @returns {Record<string, unknown> | null}
 */
export declare function resolveEntityDirectAnswer(rawQuery: string, ctx?: import('../core/entityLens.mjs').EntityLensContext): Record<string, unknown> | null;
/**
 * Bygger 1-klicks entitetsportaler med ikoner och ton för Daily-Driver-startvyn.
 * @param {import('../core/entityLens.mjs').EntityLensContext} [ctx]
 */
export declare function buildDailyDriverPortalStripModel(ctx?: import('../core/entityLens.mjs').EntityLensContext): {
    entityKey: import("../types/core.mjs").EntityKey;
    kind: import("../types/core.mjs").EntityKind;
    title: string;
    subtitle: string;
    badge?: string | null;
    confidential?: boolean;
    icon: string;
    tone: string;
}[];
/**
 * Monterar 1-klicks entitetsportaler + eventuellt direktsvar som ren DOM (0 .innerHTML =).
 * @param {HTMLElement | ShadowRoot} mountEl
 * @param {{
 *  context?: import('../core/entityLens.mjs').EntityLensContext,
 *  query?: string,
 *  onSelectEntity?: ((entityKey: string) => void) | null,
 *  onOpenDeepLink?: ((deepLink: unknown, answer: Record<string, unknown>) => void) | null,
 *  onCopy?: ((answer: Record<string, unknown>) => void) | null
 * }} [opts]
 */
export declare function mountEntityPortalStrip(mountEl: HTMLElement | ShadowRoot, opts?: {
    context?: import('../core/entityLens.mjs').EntityLensContext;
    query?: string;
    onSelectEntity?: ((entityKey: string) => void) | null;
    onOpenDeepLink?: ((deepLink: unknown, answer: Record<string, unknown>) => void) | null;
    onCopy?: ((answer: Record<string, unknown>) => void) | null;
}): {
    render: () => null;
    destroy: () => void;
    update?: undefined;
} | {
    render: () => {
        portals: {
            entityKey: import("../types/core.mjs").EntityKey;
            kind: import("../types/core.mjs").EntityKind;
            title: string;
            subtitle: string;
            badge?: string | null;
            confidential?: boolean;
            icon: string;
            tone: string;
        }[];
        answer: Record<string, unknown> | null;
    };
    update(next?: {}): {
        portals: {
            entityKey: import("../types/core.mjs").EntityKey;
            kind: import("../types/core.mjs").EntityKind;
            title: string;
            subtitle: string;
            badge?: string | null;
            confidential?: boolean;
            icon: string;
            tone: string;
        }[];
        answer: Record<string, unknown> | null;
    };
    destroy(): void;
};
