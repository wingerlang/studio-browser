import { PERSON_CHIP_VIEWS, PERSON_CHIP_VIEW_LABELS, evaluateSyncChipExpression, resolveClockBuiltinToken, setClockChipViewMode, setPersonChipViewMode } from './conceptChipsTokens.mjs';
import { classifyTokenToChip, rewritePersonViewsInText, textHasPersonChips } from './conceptChipsClassify.mjs';
import { convertBracketTokensToReadable, convertTokenToPlainText, createChipElement, renderChipSpanHtml, renderRichConceptHtml, serializeRichEditable } from './conceptChipsRender.mjs';
export type ConceptChip = import('./conceptChipsTokens.mjs').ConceptChip;
export type ChipCatalog = import('./conceptChipsTokens.mjs').ChipCatalog;
/** @typedef {import('./conceptChipsTokens.mjs').ConceptChip} ConceptChip */
/** @typedef {import('./conceptChipsTokens.mjs').ChipCatalog} ChipCatalog */
export { PERSON_CHIP_VIEWS, PERSON_CHIP_VIEW_LABELS, resolveClockBuiltinToken, evaluateSyncChipExpression, setPersonChipViewMode, textHasPersonChips, rewritePersonViewsInText, setClockChipViewMode, classifyTokenToChip, renderChipSpanHtml, renderRichConceptHtml, createChipElement, serializeRichEditable, convertTokenToPlainText, convertBracketTokensToReadable };
/**
 * Synkroniserar live-widgetchips (poll, status, pick, online, progress) in-place i en DOM-behållare
 * utan att återskapa DOM-noder, omgivande textnoder eller markörposition i fokuserad `[contenteditable]`.
 * @param {HTMLElement | ShadowRoot} containerEl
 * @param {{
 *  catalog?: unknown,
 *  getWidgetState?: ((id: string, now?: number) => Record<string, unknown> | null) | Record<string, Record<string, unknown>> | null,
 *  getRoomTimer?: ((id: string, now?: number) => Record<string, unknown> | null) | null,
 *  getRoomContext?: (() => Record<string, unknown>) | Record<string, unknown> | null,
 *  now?: (() => number) | number
 * }} [opts]
 */
export declare function syncLiveWidgetChipsInPlace(containerEl: HTMLElement | ShadowRoot, { getWidgetState, getRoomTimer, getRoomContext, now }?: {
    catalog?: unknown;
    getWidgetState?: ((id: string, now?: number) => Record<string, unknown> | null) | Record<string, Record<string, unknown>> | null;
    getRoomTimer?: ((id: string, now?: number) => Record<string, unknown> | null) | null;
    getRoomContext?: (() => Record<string, unknown>) | Record<string, unknown> | null;
    now?: (() => number) | number;
}): number;
/**
 * Kopplar hovrings-/fokuskort, klicknavigering, visningslägen, widget-åtgärder och "Konvertera till text" till valfri container/shadowRoot.
 * @param {HTMLElement | ShadowRoot} rootEl
 * @param {{
 *  getCatalog?: (() => ChipCatalog) | null,
 *  canEdit?: ((el?: HTMLElement) => boolean) | boolean,
 *  allowPollVote?: ((el?: HTMLElement) => boolean) | boolean | null,
 *  getWidgetState?: ((id: string, now?: number) => Record<string, unknown> | null) | Record<string, Record<string, unknown>> | null,
 *  getRoomTimer?: ((id: string, now?: number) => Record<string, unknown> | null) | null,
 *  getRoomContext?: (() => Record<string, unknown>) | Record<string, unknown> | null,
 *  now?: (() => number) | number,
 *  preserveContextTokens?: boolean,
 *  resolveToken?: ((raw: string) => string) | null,
 *  hoverDelayMs?: number,
 *  hoverMaxSpeed?: number,
 *  onWidgetAction?: ((payload: Record<string, unknown> & { chipEl?: HTMLElement | null, id?: string, widgetId?: string, kind?: string, raw?: string, pageId?: string }) => unknown) | null,
 *  onConvertToText?: ((payload: { parentEditable?: HTMLElement | null, chipEl?: HTMLElement | null, raw?: string, plain?: string, occurrence?: number }) => unknown) | null,
 *  onUpdateToken?: ((payload: { parentEditable?: HTMLElement | null, chipEl?: HTMLElement | null, oldRaw?: string, newRaw?: string, occurrence?: number }) => unknown) | null,
 *  onNavigateRoom?: ((roomId: string) => unknown) | null,
 *  onOpenView?: ((payload: Record<string, unknown>) => unknown) | null,
 *  onPingPerson?: ((payload: Record<string, unknown>) => unknown) | null,
 *  onOpenEntity?: ((payload: { entityRef: string, raw?: string, titleText?: string, meta?: Record<string, unknown> | null }) => unknown) | null
 * }} [opts]
 */
export declare function bindConceptChipInteractions(rootEl: HTMLElement | ShadowRoot, { getCatalog, canEdit, allowPollVote, getWidgetState, getRoomTimer, getRoomContext, now, preserveContextTokens, resolveToken, hoverDelayMs, hoverMaxSpeed, onWidgetAction, onConvertToText, onUpdateToken, onNavigateRoom, onOpenView, onPingPerson, onOpenEntity }?: {
    getCatalog?: (() => ChipCatalog) | null;
    canEdit?: ((el?: HTMLElement) => boolean) | boolean;
    allowPollVote?: ((el?: HTMLElement) => boolean) | boolean | null;
    getWidgetState?: ((id: string, now?: number) => Record<string, unknown> | null) | Record<string, Record<string, unknown>> | null;
    getRoomTimer?: ((id: string, now?: number) => Record<string, unknown> | null) | null;
    getRoomContext?: (() => Record<string, unknown>) | Record<string, unknown> | null;
    now?: (() => number) | number;
    preserveContextTokens?: boolean;
    resolveToken?: ((raw: string) => string) | null;
    hoverDelayMs?: number;
    hoverMaxSpeed?: number;
    onWidgetAction?: ((payload: Record<string, unknown> & {
        chipEl?: HTMLElement | null;
        id?: string;
        widgetId?: string;
        kind?: string;
        raw?: string;
        pageId?: string;
    }) => unknown) | null;
    onConvertToText?: ((payload: {
        parentEditable?: HTMLElement | null;
        chipEl?: HTMLElement | null;
        raw?: string;
        plain?: string;
        occurrence?: number;
    }) => unknown) | null;
    onUpdateToken?: ((payload: {
        parentEditable?: HTMLElement | null;
        chipEl?: HTMLElement | null;
        oldRaw?: string;
        newRaw?: string;
        occurrence?: number;
    }) => unknown) | null;
    onNavigateRoom?: ((roomId: string) => unknown) | null;
    onOpenView?: ((payload: Record<string, unknown>) => unknown) | null;
    onPingPerson?: ((payload: Record<string, unknown>) => unknown) | null;
    onOpenEntity?: ((payload: {
        entityRef: string;
        raw?: string;
        titleText?: string;
        meta?: Record<string, unknown> | null;
    }) => unknown) | null;
}): () => void;
