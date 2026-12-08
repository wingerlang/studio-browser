import { createFacilitateBarController } from './facilitateBar.mjs';
export type SuiteOverlayEntry = import('../types/suite.d.mts').SuiteOverlayEntry;
export type SavedInputSelection = import('../types/suite.d.mts').SavedInputSelection;
/** @typedef {import('../types/suite.d.mts').SuiteOverlayEntry} SuiteOverlayEntry */
/** @typedef {import('../types/suite.d.mts').SavedInputSelection} SavedInputSelection */
export declare const SUITE_MODAL_CLIP_SEL = ".suite-info-backdrop, .suite-shortcuts-backdrop, .suite-ref-popover, .panel-backdrop, .modal-backdrop, .s-modal-backdrop, .mf-backdrop, .suite-mv-backdrop, .suite-ai-backdrop";
/** Registrerar kontextmeny-leverantör för markerad text i en root/ShadowRoot. */
export declare function registerSelectionReviewMenuProvider(rootEl: any, providerFn: any): void;
/** Returnerar kontextmenyposter ("Kommentera" / "Föreslå rättning") om giltig textmarkering finns. */
export declare function getSelectionReviewMenuItems(rootEl: any): any[];
/**
 * Löser upp djupaste aktiva element över öppna ShadowRoot-gränser.
 * @param {Document | ShadowRoot | Node | null | undefined} [rootOrDoc]
 * @returns {Element | null}
 */
export declare function getDeepActiveElement(rootOrDoc?: Document | ShadowRoot | Node | null | undefined): Element | null;
/**
 * Läser urvalsposition (`selectionStart`/`selectionEnd`) från ett textfält.
 * @param {Element | null | undefined} el
 * @returns {SavedInputSelection | null}
 */
export declare function captureInputSelection(el: Element | null | undefined): SavedInputSelection | null;
/**
 * Återställer fokus och bevarat texturval på ett nyskapat input-element.
 * @param {Element | null | undefined} el
 * @param {SavedInputSelection | null | undefined} sel
 */
export declare function restoreInputFocusAndSelection(el: Element | null | undefined, sel?: SavedInputSelection | null | undefined): void;
/**
 * Lägger en öppen svit-overlay överst på den delade LIFO-stacken.
 * @param {SuiteOverlayEntry | Element | null | undefined} entryOrEl
 * @returns {() => void}
 */
export declare function pushSuiteOverlay(entryOrEl: SuiteOverlayEntry | Element | null | undefined): () => void;
/**
 * Tar bort en overlay från den delade LIFO-stacken.
 * @param {unknown} elOrToken
 */
export declare function removeSuiteOverlay(elOrToken: unknown): void;
/** Returnerar `true` om minst en Suite-modal/meny/popover är öppen. */
export declare function hasOpenSuiteOverlay(): boolean;
/**
 * Returnerar översta aktiva Suite-overlayn i LIFO-ordning (eller `null`).
 * @returns {SuiteOverlayEntry | null}
 */
export declare function getTopSuiteOverlay(): SuiteOverlayEntry | null;
/** Returnerar en kopia av den aktiva overlay-stacken (underst -> överst). */
export declare function listOpenSuiteOverlays(): import("../types/suite.d.mts").SuiteOverlayEntry[];
/**
 * Returnerar `true` om angiven overlay/element/token är överst i LIFO-stacken.
 * @param {unknown} elOrToken
 */
export declare function isTopSuiteOverlay(elOrToken: unknown): boolean;
/**
 * Hanterar `Escape` för en specifik overlay endast om den är överst i LIFO-stacken.
 * @param {KeyboardEvent | null | undefined} ev
 * @param {unknown} elOrToken
 * @param {(() => void) | null} [fallbackClose]
 */
export declare function handleTopSuiteOverlayEscape(ev: KeyboardEvent | null | undefined, elOrToken: unknown, fallbackClose?: (() => void) | null): boolean;
/** Registrerar eller avregistrerar en öppen svitmodal (delad över hela sviten). */
export declare function trackOpenSuiteModal(el: any, open?: boolean): void;
/** Returnerar antal aktivt anslutna svitmodaler och rensar bortkopplade element. */
export declare function getOpenSuiteModalsCount(): any;
/** Registrerar ett custom element säkert om taggnamnet inte redan finns definierat. */
export declare function defineCustomElementOnce(tagName: any, ctor: any, registry?: CustomElementRegistry): boolean;
declare const BaseHtmlElement: typeof HTMLElement;
/**
 * Gemensam basklass för <emergens-*>-element med `AbortController`-livscykel,
 * automatisk cleanup i `disconnectedCallback`, `aria-live`-annonsör och API-basupplösning.
 */
export declare class ConceptToolElement extends BaseHtmlElement {
    root: ShadowRoot | null;
    _cleanups: any[];
    _abortController: AbortController | null;
    _liveRegionEl: any;
    /** @param {{ shadowMode?: ShadowRootMode }} [opts] */
    constructor({ shadowMode }?: {
        shadowMode?: ShadowRootMode;
    });
    /** Skapar/returnerar en `AbortController` vars `signal` avbryts vid `disconnectedCallback`. */
    createLifecycleAbortSignal(): AbortSignal | undefined;
    /** Registrerar en cleanup-funktion som körs automatiskt vid frånkoppling. */
    trackCleanup(fn: any): any;
    /** Kör och tömmer alla registrerade cleanup-funktioner samt avbryter `AbortController`. */
    runLifecycleCleanups(): void;
    /** Säkerställer en `aria-live="polite"` statusregion i Shadow DOM för skärmläsarmeddelanden. */
    ensureLiveRegion(parentEl?: ShadowRoot | null): any;
    /** Skriver ett statusmeddelande till `aria-live`-regionen. */
    announceLive(message?: string): void;
    /** Hämtar rums-ID från angivna attributnamn (t.ex. `room`, `board`). */
    resolveRoomAttribute(attrNames?: string[]): string;
    /** Hämtar API-basadress från `api-base`, host-adapter eller `server`. */
    resolveHostApiBase(server?: string): string;
    /**
     * Monterar den slanka facilitator-pillret + popoveren i befintlig `.suite-docbar-right` (ingen extra verktygsrad)
     * och kopplar cleanup automatiskt till elementets livscykel.
     * @param {Parameters<typeof createFacilitateBarController>[0]} [opts]
     */
    attachFacilitateBar(opts?: Parameters<typeof createFacilitateBarController>[0]): {
        getState: () => import("../types/core.mjs").FacilitateState | null;
        setState: (next: any, source?: string) => import("../types/core.mjs").FacilitateState | null;
        getSummary: () => {
            active: boolean;
            locked: boolean;
            icon: string;
            label: string;
            title: string;
        };
        isOpen: () => boolean;
        open: () => boolean;
        close: () => boolean;
        toggle: () => boolean;
        selectRecipe: (recipeId: any, opts?: {}) => import("../types/core.mjs").FacilitateState | null;
        startCustomTimer: (durationMs?: number) => import("../types/core.mjs").FacilitateState | null;
        toggleTimer: () => import("../types/core.mjs").FacilitateState | null;
        resetTimer: (durationMs?: undefined) => import("../types/core.mjs").FacilitateState | null;
        setPhase: (phaseIdOrIndex: any) => import("../types/core.mjs").FacilitateState | null;
        nextPhase: () => import("../types/core.mjs").FacilitateState | null;
        prevPhase: () => import("../types/core.mjs").FacilitateState | null;
        toggleVisibility: (key: any, forceVal?: undefined) => import("../types/core.mjs").FacilitateState | null;
        addRule: (ruleOrText: any) => any;
        removeRule: (ruleId: any) => import("../types/core.mjs").FacilitateState | null;
        toggleRule: (ruleId: any) => import("../types/core.mjs").FacilitateState | null;
        tick: (extraContext?: {}, nowOverride?: undefined) => {
            state: import("../types/core.mjs").FacilitateState | null;
            triggeredRules: never[];
            actions: never[];
            skippedActions: never[];
            blockedRules: never[];
            depthReached: number;
            changed: boolean;
        } | {
            state: import("../types/core.mjs").FacilitateState;
            triggeredRules: string[];
            actions: (import("../types/core.mjs").FacilitateAction & {
                ruleId: string;
            })[];
            skippedActions: {
                ruleId: string;
                action: import("../core/facilitate.mjs").FacilitateAction;
                reason: string;
                capability: string;
            }[];
            blockedRules: {
                ruleId: string;
                reason: string;
                depth: number;
            }[];
            depthReached: number;
            changed: boolean;
        } | {
            state: import("../types/core.mjs").FacilitateState | null;
            changed: boolean;
            triggeredRules: never[];
            actions: never[];
            skippedActions: never[];
            blockedRules: never[];
        };
        sync: () => void;
        mount(nextMountEl: any, nextPopoverHostEl?: undefined): void;
        subscribe: (fn: any) => () => boolean;
        destroy: () => void;
    };
}
export {};
