/**
 * Monterar en responsiv, Zero-Leak Concept Entity View på valfritt DOM-element (0 .innerHTML =).
 * @param {HTMLElement | ShadowRoot} mountEl
 * @param {{
 *  entityKey?: string,
 *  context?: import('../core/entityLens.mjs').EntityLensContext,
 *  getContext?: (() => import('../core/entityLens.mjs').EntityLensContext) | null,
 *  audienceView?: boolean,
 *  previewAsConsultant?: boolean,
 *  themeMode?: 'dark' | 'light',
 *  pageSize?: number,
 *  onAudienceChange?: ((audienceView: boolean) => void) | null,
 *  onSelectEntity?: ((entityKey: string) => void) | null,
 *  onOpenDeepLink?: ((deepLink: unknown, item: Record<string, unknown>) => void) | null,
 *  onOpenDocument?: ((item: Record<string, unknown>) => void) | null,
 *  onOpenEvent?: ((item: Record<string, unknown>) => void) | null,
 *  onOpenCircle?: ((item: Record<string, unknown>) => void) | null,
 *  onOpenAction?: ((item: Record<string, unknown>) => void) | null,
 *  onOpenRole?: ((item: Record<string, unknown>) => void) | null,
 *  onMessagePerson?: ((person: Record<string, unknown>) => void) | null,
 *  onMentionPerson?: ((person: Record<string, unknown>) => void) | null,
 *  onCopy?: ((item: Record<string, unknown>) => void) | null
 * }} [opts]
 */
export declare function mountEntityView(mountEl: HTMLElement | ShadowRoot, opts?: {
    entityKey?: string;
    context?: import('../core/entityLens.mjs').EntityLensContext;
    getContext?: (() => import('../core/entityLens.mjs').EntityLensContext) | null;
    audienceView?: boolean;
    previewAsConsultant?: boolean;
    themeMode?: 'dark' | 'light';
    pageSize?: number;
    onAudienceChange?: ((audienceView: boolean) => void) | null;
    onSelectEntity?: ((entityKey: string) => void) | null;
    onOpenDeepLink?: ((deepLink: unknown, item: Record<string, unknown>) => void) | null;
    onOpenDocument?: ((item: Record<string, unknown>) => void) | null;
    onOpenEvent?: ((item: Record<string, unknown>) => void) | null;
    onOpenCircle?: ((item: Record<string, unknown>) => void) | null;
    onOpenAction?: ((item: Record<string, unknown>) => void) | null;
    onOpenRole?: ((item: Record<string, unknown>) => void) | null;
    onMessagePerson?: ((person: Record<string, unknown>) => void) | null;
    onMentionPerson?: ((person: Record<string, unknown>) => void) | null;
    onCopy?: ((item: Record<string, unknown>) => void) | null;
}): {
    getViewModel: () => any;
    setEntityKey(nextKey: any): import("../types/core.mjs").EntityViewModel | null;
    setAudienceView(next: any): import("../types/core.mjs").EntityViewModel | null;
    setConsultantPreview(next: any): import("../types/core.mjs").EntityViewModel | null;
    setThemeMode(mode: any): import("../types/core.mjs").EntityViewModel | null;
    setContext(nextCtx: any): import("../types/core.mjs").EntityViewModel | null;
    render: () => import("../types/core.mjs").EntityViewModel | null;
    destroy(): void;
};
/**
 * Öppnar Concept Entity View i en tillgänglig modal (0 .innerHTML =).
 * @param {HTMLElement | ShadowRoot | null} hostEl
 * @param {Record<string, unknown>} [opts]
 */
export declare function openEntityViewModal(hostEl: HTMLElement | ShadowRoot | null, opts?: Record<string, unknown>): {
    close: () => void;
    view: {
        getViewModel: () => any;
        setEntityKey(nextKey: any): import("../types/core.mjs").EntityViewModel | null;
        setAudienceView(next: any): import("../types/core.mjs").EntityViewModel | null;
        setConsultantPreview(next: any): import("../types/core.mjs").EntityViewModel | null;
        setThemeMode(mode: any): import("../types/core.mjs").EntityViewModel | null;
        setContext(nextCtx: any): import("../types/core.mjs").EntityViewModel | null;
        render: () => import("../types/core.mjs").EntityViewModel | null;
        destroy(): void;
    };
} | null;
