export declare const ARK_WIDGET_KINDS: string[];
export declare const ARK_VISIBILITIES: string[];
export declare function isGuestArkActor(actor: any): boolean;
export declare function formatDeltaNumber(val: any, maxDecimals?: number): string;
export declare function formatDiffBadge(entry: any): string;
/** Tar en ögonblicksbild av alla indatavärden (icke-formler) per blad i arbetsboken. */
export declare function snapshotArkInputs(doc: any, { sheetId, keys }?: {
    keys?: null | undefined;
    sheetId?: null | undefined;
}): {};
/** Lägger ett scenarios sparade indatavärden ovanpå arbetsboken utan att röra formler. */
export declare function overlayScenarioOnDoc(doc: any, scenario: any): any;
/**
 * Beräknar live cell-för-cell Δ-diff mellan aktivt tillstånd (eller targetDoc) och bas-scenariot.
 */
export declare function computeScenarioDiff(doc: any, { baseScenarioId, targetDoc, evalOpts }?: {
    baseScenarioId?: null | undefined;
    evalOpts?: {} | undefined;
    targetDoc?: null | undefined;
}): {
    hasBase: boolean;
    baseId: any;
    baseName: any;
    activeId: any;
    activeName: any;
    bySheet: {};
    cells: {};
    summary: {
        changedCount: number;
        upCount: number;
        downCount: number;
    };
};
/**
 * Strikt säkerhetsprojektion för Ark-dokument:
 * anonyma QR-gäster ser ENDAST `public-approved` scenarier/widgets/intervall
 * och ALDRIG råa interna indata-antaganden (`sheetValues`) eller dolda formler.
 */
export declare function projectArkState(doc: any, actor?: null, options?: {}): any;
/**
 * Returnerar beräknad widget-, scenario- & Δ-diff-vy anpassad efter användarens behörighet.
 */
export declare function evaluateArkWidgetsPayload(doc: any, { actor, demoAnonymize, demoSeed }?: {
    actor?: null | undefined;
    demoAnonymize?: boolean | undefined;
    demoSeed?: null | undefined;
}): {
    id: string;
    title: string;
    activeScenarioId: null;
    baseScenarioId: null;
    scenarios: never[];
    widgets: never[];
    diffSummary: {
        changedCount: number;
        upCount: number;
        downCount: number;
    };
    blocked: boolean;
} | {
    blocked?: undefined;
    id: any;
    title: any;
    activeScenarioId: any;
    baseScenarioId: any;
    scenarios: {
        id: any;
        name: any;
        description: any;
        visibility: any;
        isBase: boolean;
        isActive: boolean;
    }[];
    widgets: any[];
    diffSummary: {
        changedCount: number;
        upCount: number;
        downCount: number;
    };
    demoAnonymized?: boolean | undefined;
};
