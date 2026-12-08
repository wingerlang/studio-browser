export type ConceptChip = import('./conceptChipsTokens.mjs').ConceptChip;
export type ChipCatalog = import('./conceptChipsTokens.mjs').ChipCatalog;
/** @typedef {import('./conceptChipsTokens.mjs').ConceptChip} ConceptChip */
/** @typedef {import('./conceptChipsTokens.mjs').ChipCatalog} ChipCatalog */
/**
 * Skapar klick-, pek- och hovringslyssnare för chip-behållaren.
 * @param {{
 *  getActiveChip: () => HTMLElement | null,
 *  getCard: () => HTMLElement | null,
 *  clearHideTimer: () => void,
 *  scheduleHide: () => void,
 *  removeCard: () => void,
 *  hoverIntent: { enter: (el: HTMLElement, x: number, y: number) => void, move: (el: HTMLElement, x: number, y: number) => void, leave: (el: HTMLElement) => void, cancel: () => void },
 *  canVoteOnPoll: (chipEl: HTMLElement) => boolean,
 *  onWidgetAction: ((payload: Record<string, unknown>) => unknown) | null,
 *  getCatalog: (() => ChipCatalog) | null,
 *  getWidgetState: ((id: string, now?: number) => Record<string, unknown> | null) | Record<string, Record<string, unknown>> | null,
 *  getRoomTimer: ((id: string, now?: number) => Record<string, unknown> | null) | null,
 *  getRoomContext: (() => Record<string, unknown>) | Record<string, unknown> | null,
 *  resolveChipWidgetScope: (chipEl: HTMLElement) => string,
 *  readNow: () => number,
 *  invokeWidgetAction: (chipEl: HTMLElement | null, payload: Record<string, unknown>) => void,
 *  showCardForChip: (chipEl: HTMLElement) => void,
 *  onNavigateRoom: ((roomId: string) => unknown) | null
 * }} ctx
 */
export declare function createContainerEventHandlers(ctx: {
    getActiveChip: () => HTMLElement | null;
    getCard: () => HTMLElement | null;
    clearHideTimer: () => void;
    scheduleHide: () => void;
    removeCard: () => void;
    hoverIntent: {
        enter: (el: HTMLElement, x: number, y: number) => void;
        move: (el: HTMLElement, x: number, y: number) => void;
        leave: (el: HTMLElement) => void;
        cancel: () => void;
    };
    canVoteOnPoll: (chipEl: HTMLElement) => boolean;
    onWidgetAction: ((payload: Record<string, unknown>) => unknown) | null;
    getCatalog: (() => ChipCatalog) | null;
    getWidgetState: ((id: string, now?: number) => Record<string, unknown> | null) | Record<string, Record<string, unknown>> | null;
    getRoomTimer: ((id: string, now?: number) => Record<string, unknown> | null) | null;
    getRoomContext: (() => Record<string, unknown>) | Record<string, unknown> | null;
    resolveChipWidgetScope: (chipEl: HTMLElement) => string;
    readNow: () => number;
    invokeWidgetAction: (chipEl: HTMLElement | null, payload: Record<string, unknown>) => void;
    showCardForChip: (chipEl: HTMLElement) => void;
    onNavigateRoom: ((roomId: string) => unknown) | null;
}): {
    onPointerDown: (e: any) => void;
    onPointerOver: (e: any) => void;
    onPointerMove: (e: any) => void;
    onPointerOut: (e: any) => void;
    onClick: (e: any) => void;
};
/**
 * Bygger innehållsdelar för ett chips hovringskort.
 * @param {ConceptChip} info
 * @param {{
 *  raw: string,
 *  plain: string,
 *  chipEl: HTMLElement,
 *  editable: boolean,
 *  pollVotable: boolean,
 *  onUpdateToken?: ((payload: Record<string, unknown>) => unknown) | null,
 *  onWidgetAction?: ((payload: Record<string, unknown>) => unknown) | null,
 *  onOpenView?: ((payload: Record<string, unknown>) => unknown) | null,
 *  now?: number
 * }} opts
 */
export declare function buildHoverCardParts(info: ConceptChip, { raw, plain, chipEl, editable, pollVotable, onUpdateToken, onWidgetAction, onOpenView, now }: {
    raw: string;
    plain: string;
    chipEl: HTMLElement;
    editable: boolean;
    pollVotable: boolean;
    onUpdateToken?: ((payload: Record<string, unknown>) => unknown) | null;
    onWidgetAction?: ((payload: Record<string, unknown>) => unknown) | null;
    onOpenView?: ((payload: Record<string, unknown>) => unknown) | null;
    now?: number;
}): {
    headerBadge: any;
    titleText: any;
    metaLines: never[];
    primaryBtn: string;
    viewsHtml: string;
} | {
    headerBadge: string;
    titleText: string;
    metaLines: string[];
    primaryBtn: string;
    viewsHtml: string;
    liveHeaderHtml: string;
};
