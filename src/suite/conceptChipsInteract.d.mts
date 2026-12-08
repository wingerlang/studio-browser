export type ConceptChip = import('./conceptChipsTokens.mjs').ConceptChip;
export type ChipCatalog = import('./conceptChipsTokens.mjs').ChipCatalog;
/** @typedef {import('./conceptChipsTokens.mjs').ConceptChip} ConceptChip */
/** @typedef {import('./conceptChipsTokens.mjs').ChipCatalog} ChipCatalog */
/**
 * Kopplar klick- och formulärhändelser inne i hovringskortet.
 * @param {HTMLElement} card
 * @param {{
 *  rootEl: HTMLElement | ShadowRoot,
 *  getActiveChip: () => HTMLElement | null,
 *  hostEditable: HTMLElement | null,
 *  chipOccurrence: number,
 *  raw: string,
 *  plain: string,
 *  titleText: string,
 *  info: ConceptChip,
 *  catalog: ChipCatalog,
 *  getWidgetState: ((id: string, now?: number) => Record<string, unknown> | null) | Record<string, Record<string, unknown>> | null,
 *  getRoomTimer: ((id: string, now?: number) => Record<string, unknown> | null) | null,
 *  getRoomContext: (() => Record<string, unknown>) | Record<string, unknown> | null,
 *  readNow: () => number,
 *  applyInPlaceChipUpdate: (hostChip: HTMLElement, parentEditable: HTMLElement | null, newRaw: string, nextInfo: ConceptChip, fallbackPlain: string) => void,
 *  invokeWidgetAction: (chipEl: HTMLElement | null, payload: Record<string, unknown>) => void,
 *  showCardForChip: (chipEl: HTMLElement) => void,
 *  removeCard: () => void,
 *  onUpdateToken?: ((payload: Record<string, unknown>) => unknown) | null,
 *  onNavigateRoom?: ((roomId: string) => unknown) | null,
 *  onOpenView?: ((payload: Record<string, unknown>) => unknown) | null,
 *  onConvertToText?: ((payload: Record<string, unknown>) => unknown) | null,
 *  onPingPerson?: ((payload: Record<string, unknown>) => unknown) | null,
 *  onOpenEntity?: ((payload: Record<string, unknown>) => unknown) | null
 * }} ctx
 */
export declare function wireHoverCardListeners(card: HTMLElement, ctx: {
    rootEl: HTMLElement | ShadowRoot;
    getActiveChip: () => HTMLElement | null;
    hostEditable: HTMLElement | null;
    chipOccurrence: number;
    raw: string;
    plain: string;
    titleText: string;
    info: ConceptChip;
    catalog: ChipCatalog;
    getWidgetState: ((id: string, now?: number) => Record<string, unknown> | null) | Record<string, Record<string, unknown>> | null;
    getRoomTimer: ((id: string, now?: number) => Record<string, unknown> | null) | null;
    getRoomContext: (() => Record<string, unknown>) | Record<string, unknown> | null;
    readNow: () => number;
    applyInPlaceChipUpdate: (hostChip: HTMLElement, parentEditable: HTMLElement | null, newRaw: string, nextInfo: ConceptChip, fallbackPlain: string) => void;
    invokeWidgetAction: (chipEl: HTMLElement | null, payload: Record<string, unknown>) => void;
    showCardForChip: (chipEl: HTMLElement) => void;
    removeCard: () => void;
    onUpdateToken?: ((payload: Record<string, unknown>) => unknown) | null;
    onNavigateRoom?: ((roomId: string) => unknown) | null;
    onOpenView?: ((payload: Record<string, unknown>) => unknown) | null;
    onConvertToText?: ((payload: Record<string, unknown>) => unknown) | null;
    onPingPerson?: ((payload: Record<string, unknown>) => unknown) | null;
    onOpenEntity?: ((payload: Record<string, unknown>) => unknown) | null;
}): void;
