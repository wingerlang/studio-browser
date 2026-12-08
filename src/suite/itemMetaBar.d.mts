export type ItemMeta = import('../types/core.d.mts').ItemMeta;
export type MetaOpHandler = (op: Record<string, unknown>) => ItemMeta | null | undefined | Promise<ItemMeta | null | undefined>;
/**
 * Renderar kompakt HTML-bricka för `itemMeta` (används i strängrenderade verktyg med `bindItemMetaBarDelegation`).
 * @param {ItemMeta | null | undefined} meta
 * @param {{ targetId: string, actorId?: string | null, compact?: boolean, showAdd?: boolean, readOnly?: boolean }} opts
 * @returns {string}
 */
export declare function renderItemMetaBadgesHtml(meta: ItemMeta | null | undefined, opts: {
    targetId: string;
    actorId?: string | null;
    compact?: boolean;
    showAdd?: boolean;
    readOnly?: boolean;
}): string;
/**
 * Öppnar klick-utanför-stängbar snabbpopover för reaktioner, like, röst, ikon & kommentar.
 * @param {{ anchorEl?: Element | null, popoverHostEl?: Element | ShadowRoot | null, meta?: ItemMeta | null, targetId: string, actorId?: string | null, actorRole?: string | null, canEdit?: boolean, readOnly?: boolean, getCatalog?: (() => import('./conceptChipsTokens.mjs').ChipCatalog) | null, getWidgetState?: ((id: string, now?: number) => Record<string, unknown> | null) | null, getRoomTimer?: ((id: string, now?: number) => Record<string, unknown> | null) | null, getRoomContext?: (() => Record<string, unknown>) | Record<string, unknown> | null, onWidgetAction?: ((act: Record<string, unknown>) => unknown) | null, onOp?: MetaOpHandler, onClose?: () => void }} opts
 */
export declare function openItemMetaPopover(opts: {
    anchorEl?: Element | null;
    popoverHostEl?: Element | ShadowRoot | null;
    meta?: ItemMeta | null;
    targetId: string;
    actorId?: string | null;
    actorRole?: string | null;
    canEdit?: boolean;
    readOnly?: boolean;
    getCatalog?: (() => import('./conceptChipsTokens.mjs').ChipCatalog) | null;
    getWidgetState?: ((id: string, now?: number) => Record<string, unknown> | null) | null;
    getRoomTimer?: ((id: string, now?: number) => Record<string, unknown> | null) | null;
    getRoomContext?: (() => Record<string, unknown>) | Record<string, unknown> | null;
    onWidgetAction?: ((act: Record<string, unknown>) => unknown) | null;
    onOp?: MetaOpHandler;
    onClose?: () => void;
}): {
    el: any;
    close: () => void;
    update(nextMeta: any): void;
};
/**
 * Skapar ett fristående DOM-element (`.c-meta-bar`) byggt helt via `document.createElement`.
 * @param {{ meta?: ItemMeta | null, targetId: string, actorId?: string | null, actorRole?: string | null, canEdit?: boolean, readOnly?: boolean, compact?: boolean, showAdd?: boolean, popoverHostEl?: Element | ShadowRoot | null, onOp?: MetaOpHandler }} opts
 */
export declare function createItemMetaBar(opts: {
    meta?: ItemMeta | null;
    targetId: string;
    actorId?: string | null;
    actorRole?: string | null;
    canEdit?: boolean;
    readOnly?: boolean;
    compact?: boolean;
    showAdd?: boolean;
    popoverHostEl?: Element | ShadowRoot | null;
    onOp?: MetaOpHandler;
}): {
    el: any;
    update(nextMeta: any): void;
    destroy(): void;
} | null;
/**
 * Kopplar gemensam klick-delegering för `renderItemMetaBadgesHtml` på en ShadowRoot eller container.
 * @param {Element | ShadowRoot | null | undefined} rootEl
 * @param {{ getMeta: (targetId: string) => ItemMeta | null | undefined, onOp: MetaOpHandler, getActorId?: () => string | null | undefined, getActorRole?: () => string | null | undefined, canEdit?: (targetId: string) => boolean, isReadOnly?: () => boolean, getPopoverHost?: () => Element | ShadowRoot | null | undefined, getCatalog?: (() => import('./conceptChipsTokens.mjs').ChipCatalog) | null, getWidgetState?: ((id: string, now?: number) => Record<string, unknown> | null) | null, getRoomTimer?: ((id: string, now?: number) => Record<string, unknown> | null) | null, getRoomContext?: (() => Record<string, unknown>) | Record<string, unknown> | null, onWidgetAction?: ((act: Record<string, unknown>) => unknown) | null }} opts
 * @returns {() => void}
 */
export declare function bindItemMetaBarDelegation(rootEl: Element | ShadowRoot | null | undefined, opts: {
    getMeta: (targetId: string) => ItemMeta | null | undefined;
    onOp: MetaOpHandler;
    getActorId?: () => string | null | undefined;
    getActorRole?: () => string | null | undefined;
    canEdit?: (targetId: string) => boolean;
    isReadOnly?: () => boolean;
    getPopoverHost?: () => Element | ShadowRoot | null | undefined;
    getCatalog?: (() => import('./conceptChipsTokens.mjs').ChipCatalog) | null;
    getWidgetState?: ((id: string, now?: number) => Record<string, unknown> | null) | null;
    getRoomTimer?: ((id: string, now?: number) => Record<string, unknown> | null) | null;
    getRoomContext?: (() => Record<string, unknown>) | Record<string, unknown> | null;
    onWidgetAction?: ((act: Record<string, unknown>) => unknown) | null;
}): () => void;
