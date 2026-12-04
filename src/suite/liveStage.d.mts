export declare const STAGE_TRANSITION_MODES: readonly string[];
export declare const STAGE_MODES: readonly string[];
/**
 * Löser vilken övergångseffekt som ska användas, och stänger av 3D-rotationer när
 * `prefers-reduced-motion` (`reducedMotion: true`) är aktivt.
 */
export declare function resolveEffectiveTransition(requested?: string, { reducedMotion }?: {
    reducedMotion?: boolean | undefined;
}): string;
/**
 * Bygger Alt-Tab-kortrutnät från sessionens `stageCards` (filtrerar bort `redacted`).
 */
export declare function buildAltTabGridModel(sessionView: any, { selectedIndex }?: {
    selectedIndex?: number | undefined;
}): any;
/**
 * Mappar sessionens projicerade läge till ansluten deltagares automatiska mobilmorfning.
 */
export declare function buildMobileMorphModel(sessionView: any, { reducedMotion }?: {
    reducedMotion?: boolean | undefined;
}): {
    screen: any;
    status: any;
    nodeId: any;
    nodeTitle: any;
    title: any;
    interactive: boolean;
    canInteract: boolean;
    ctaLabel: any;
    transition: string;
    joinCode: any;
};
/**
 * Bygger presenterarens/regissörens vy-modell inklusive Alt-Tab, körschema, Board-som-slide & Audience View-status.
 */
export declare function buildLiveDirectorModel({ sessionView, altTabOpen, altTabIndex, reducedMotion, qrUrl, canControl }?: {
    altTabIndex?: number | undefined;
    altTabOpen?: boolean | undefined;
    canControl?: boolean | undefined;
    qrUrl?: string | undefined;
    reducedMotion?: boolean | undefined;
    sessionView?: null | undefined;
}): {
    sessionId: any;
    status: any;
    joinCode: any;
    activeNodeId: any;
    activeTitle: any;
    activeAppType: any;
    interactionMode: string;
    roomToggleLabel: string;
    transition: string;
    audienceViewActive: boolean;
    audienceViewLabel: string;
    canControl: boolean;
    canReturnFromEmbed: boolean;
    altTabOpen: boolean;
    altTabGrid: any;
    runOrder: {
        index: any;
        total: any;
        canPrev: boolean;
        canNext: boolean;
    };
    qrSvgHtml: string;
};
/**
 * Renderar regissörens live-vy med `twist`/`zoom`/`fade`-klass, Alt-Tab-overlay och Audience View-indikator.
 */
export declare function renderLiveDirectorMarkup(model: any): string;
/**
 * Renderar deltagarmobilens minimalistiska realtidsmorfning vid Deck <-> Board-växlingar.
 */
export declare function renderMobileMorphMarkup(mobileModel: any): string;
/**
 * Skapar controller för Live Stage / Mobile Morph som enkelt kopplas mot realtidsklient (`welcome` + `session`).
 */
export declare function createLiveStageController(options?: {}): {
    getModel: () => {
        screen: any;
        status: any;
        nodeId: any;
        nodeTitle: any;
        title: any;
        interactive: boolean;
        canInteract: boolean;
        ctaLabel: any;
        transition: string;
        joinCode: any;
    } | {
        sessionId: any;
        status: any;
        joinCode: any;
        activeNodeId: any;
        activeTitle: any;
        activeAppType: any;
        interactionMode: string;
        roomToggleLabel: string;
        transition: string;
        audienceViewActive: boolean;
        audienceViewLabel: string;
        canControl: boolean;
        canReturnFromEmbed: boolean;
        altTabOpen: boolean;
        altTabGrid: any;
        runOrder: {
            index: any;
            total: any;
            canPrev: boolean;
            canNext: boolean;
        };
        qrSvgHtml: string;
    };
    applySessionView: (nextView: any) => {
        screen: any;
        status: any;
        nodeId: any;
        nodeTitle: any;
        title: any;
        interactive: boolean;
        canInteract: boolean;
        ctaLabel: any;
        transition: string;
        joinCode: any;
    } | {
        sessionId: any;
        status: any;
        joinCode: any;
        activeNodeId: any;
        activeTitle: any;
        activeAppType: any;
        interactionMode: string;
        roomToggleLabel: string;
        transition: string;
        audienceViewActive: boolean;
        audienceViewLabel: string;
        canControl: boolean;
        canReturnFromEmbed: boolean;
        altTabOpen: boolean;
        altTabGrid: any;
        runOrder: {
            index: any;
            total: any;
            canPrev: boolean;
            canNext: boolean;
        };
        qrSvgHtml: string;
    };
    applySessionEvent: (wsMsg: any) => {
        screen: any;
        status: any;
        nodeId: any;
        nodeTitle: any;
        title: any;
        interactive: boolean;
        canInteract: boolean;
        ctaLabel: any;
        transition: string;
        joinCode: any;
    } | {
        sessionId: any;
        status: any;
        joinCode: any;
        activeNodeId: any;
        activeTitle: any;
        activeAppType: any;
        interactionMode: string;
        roomToggleLabel: string;
        transition: string;
        audienceViewActive: boolean;
        audienceViewLabel: string;
        canControl: boolean;
        canReturnFromEmbed: boolean;
        altTabOpen: boolean;
        altTabGrid: any;
        runOrder: {
            index: any;
            total: any;
            canPrev: boolean;
            canNext: boolean;
        };
        qrSvgHtml: string;
    };
    toggleAltTab: (force?: null) => {
        screen: any;
        status: any;
        nodeId: any;
        nodeTitle: any;
        title: any;
        interactive: boolean;
        canInteract: boolean;
        ctaLabel: any;
        transition: string;
        joinCode: any;
    } | {
        sessionId: any;
        status: any;
        joinCode: any;
        activeNodeId: any;
        activeTitle: any;
        activeAppType: any;
        interactionMode: string;
        roomToggleLabel: string;
        transition: string;
        audienceViewActive: boolean;
        audienceViewLabel: string;
        canControl: boolean;
        canReturnFromEmbed: boolean;
        altTabOpen: boolean;
        altTabGrid: any;
        runOrder: {
            index: any;
            total: any;
            canPrev: boolean;
            canNext: boolean;
        };
        qrSvgHtml: string;
    };
    setReducedMotion(val: any): {
        screen: any;
        status: any;
        nodeId: any;
        nodeTitle: any;
        title: any;
        interactive: boolean;
        canInteract: boolean;
        ctaLabel: any;
        transition: string;
        joinCode: any;
    } | {
        sessionId: any;
        status: any;
        joinCode: any;
        activeNodeId: any;
        activeTitle: any;
        activeAppType: any;
        interactionMode: string;
        roomToggleLabel: string;
        transition: string;
        audienceViewActive: boolean;
        audienceViewLabel: string;
        canControl: boolean;
        canReturnFromEmbed: boolean;
        altTabOpen: boolean;
        altTabGrid: any;
        runOrder: {
            index: any;
            total: any;
            canPrev: boolean;
            canNext: boolean;
        };
        qrSvgHtml: string;
    };
    handleAction: (action: any, payload?: {}) => {
        screen: any;
        status: any;
        nodeId: any;
        nodeTitle: any;
        title: any;
        interactive: boolean;
        canInteract: boolean;
        ctaLabel: any;
        transition: string;
        joinCode: any;
    } | {
        sessionId: any;
        status: any;
        joinCode: any;
        activeNodeId: any;
        activeTitle: any;
        activeAppType: any;
        interactionMode: string;
        roomToggleLabel: string;
        transition: string;
        audienceViewActive: boolean;
        audienceViewLabel: string;
        canControl: boolean;
        canReturnFromEmbed: boolean;
        altTabOpen: boolean;
        altTabGrid: any;
        runOrder: {
            index: any;
            total: any;
            canPrev: boolean;
            canNext: boolean;
        };
        qrSvgHtml: string;
    };
    handleKeyDown: (ev: any) => boolean;
    render(): string;
    mount: (el: any) => void;
    subscribe(fn: any): () => boolean;
};
