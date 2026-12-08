export declare function computeCircuitWheelZoom(curZoom: any, deltaY: any, deltaMode?: number, ctrlKey?: boolean): number;
/** Beräknar ny zoom och panorering runt en angiven punkt i kretskortets yta. */
export declare function computeCircuitZoomAroundPoint({ zoom, pan, nextZoom, localX, localY }?: {
    localX?: number | undefined;
    localY?: number | undefined;
    nextZoom?: number | undefined;
    pan?: {
        x: number;
        y: number;
    } | undefined;
    zoom?: number | undefined;
}): {
    zoom: number;
    pan: {
        x: number;
        y: number;
    };
};
/** Beräknar zoom och panorering så att hela kretskortets layout passar i vyytan. */
export declare function computeCircuitFitTransform({ stageWidth, stageHeight, contentBounds, hudHeight, padding }?: {
    contentBounds?: {
        width: number;
        height: number;
    } | undefined;
    hudHeight?: number | undefined;
    padding?: number | undefined;
    stageHeight?: number | undefined;
    stageWidth?: number | undefined;
}): {
    zoom: number;
    pan: {
        x: number;
        y: number;
    };
};
/**
 * Monterar den interaktiva Kretskortsvyn i `[data-circuit-host]` utan någon direkt HTML-tilldelning.
 * @param {HTMLElement & { shell?: HTMLElement | null, workingDoc: () => import('../../types/ark.d.mts').ArkDoc, _mcCache?: { bySheet?: Record<string, Record<string, Record<string, unknown>>> } | null, _activeImpulses?: unknown, getRoomContextValue?: () => Record<string, unknown>, _circuitLayout?: unknown, applyScenario?: (id: string) => void, circuitZoom?: number, circuitPan?: { x: number, y: number }, circuitSelectedNodeId?: string | null, doc?: import('../../types/ark.d.mts').ArkDoc | null, me?: unknown, isTimeTraveling?: () => boolean, previewProposalId?: string | null, activeThemeId?: () => string }} host
 * @param {import('../../types/ark.d.mts').Sheet} sheet
 * @param {Record<string, import('../../types/ark.d.mts').EvalCellRecord>} evalCells
 */
export declare function mountCircuitView(host: HTMLElement & {
    shell?: HTMLElement | null;
    workingDoc: () => import('../../types/ark.d.mts').ArkDoc;
    _mcCache?: {
        bySheet?: Record<string, Record<string, Record<string, unknown>>>;
    } | null;
    _activeImpulses?: unknown;
    getRoomContextValue?: () => Record<string, unknown>;
    _circuitLayout?: unknown;
    applyScenario?: (id: string) => void;
    circuitZoom?: number;
    circuitPan?: {
        x: number;
        y: number;
    };
    circuitSelectedNodeId?: string | null;
    doc?: import('../../types/ark.d.mts').ArkDoc | null;
    me?: unknown;
    isTimeTraveling?: () => boolean;
    previewProposalId?: string | null;
    activeThemeId?: () => string;
}, sheet: import('../../types/ark.d.mts').Sheet, evalCells: Record<string, import('../../types/ark.d.mts').EvalCellRecord>): void;
/** Uppdaterar glödande framåt- och bakåtriktade SVG Bézier-impulskablar utan full DOM-ombyggnad. */
export declare function updateCircuitImpulses(host: any): void;
/** Uppdaterar värden in-place på Kretskortet när tickande smartobjekt (@timer/@klocka) ändras. */
export declare function syncCircuitLiveTick(host: any, nextEvalCells: any): void;
