import { createFacilitateBarController } from './facilitateBar.mjs';
export declare const SUITE_MODAL_CLIP_SEL = ".suite-info-backdrop, .suite-shortcuts-backdrop, .suite-ref-popover, .panel-backdrop, .modal-backdrop, .s-modal-backdrop, .mf-backdrop, .suite-mv-backdrop, .suite-ai-backdrop";
/** Registrerar eller avregistrerar en öppen svitmodal (delad över hela sviten). */
export declare function trackOpenSuiteModal(el: any, open?: boolean): void;
/** Returnerar antal aktivt anslutna svitmodaler och rensar bortkopplade element. */
export declare function getOpenSuiteModalsCount(): any;
/** Registrerar ett custom element säkert om taggnamnet inte redan finns definierat. */
export declare function defineCustomElementOnce(tagName: any, ctor: any, registry?: CustomElementRegistry): boolean;
declare const BaseHtmlElement: {
    new (): {};
};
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
        subscribe(fn: any): () => boolean;
        destroy: () => void;
    };
}
export {};
