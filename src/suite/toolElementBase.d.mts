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
}
export {};
