/** Returnerar true om en formelsträng är en stokastisk =PULS(...; "fördelning")-källa för Monte Carlo. */
export declare function isPulseDistributionFormula(rawFormula: any): boolean;
/** Löser upp ett Pulse- eller Board-dokument ur exekveringskontexten med behörighetskontroll. */
export declare function resolveSuiteDocInContext(rawRef: any, expectedKind: any, ctx?: {}): {
    doc: any;
    access: any;
};
/** Extraherar synliga numeriska svar och svarsantal ur en Pulse-fråga (respekterar dolda/anonyma svar). */
export declare function extractPulseNumericValues(pulseDoc: any, questionSelector?: string, ctx?: {}): {
    question: any;
    values: number[];
    responseCount: any;
    unit: string;
};
/** Bygger en deterministisk empirisk Monte Carlo-fördelning från live Pulse-svar. */
export declare function buildPulseEmpiricalProbSpec(pulseDoc: any, questionSelector?: string, ctx?: {}): {
    kind: string;
    values: number[];
    unit: string;
    expectedValue: number;
    count: number;
    responseCount: any;
    raw: string;
} | null;
/** Utvärderar `=PULS(Pulse@...; "fråga"; "fördelning"|"snitt"|"antal"|"p50")` / `=PULSE(...)`. */
export declare function evalPulseFormula(sourceRefOrDoc: any, questionSelector?: string, metric?: undefined, ctx?: {}): any;
/** Utvärderar `=BOARD(Board@...; "Sektion"; "summa:budget"|"antal"|"röster"|"gillar")`. */
export declare function evalBoardFormula(sourceRefOrDoc: any, sectionSelector?: string, metric?: undefined, ctx?: {}): any;
/** Exekverar `=PULS(...)` eller `=BOARD(...)` från Ark-formelmotorn. */
export declare function evalSuiteFormulaFunction(name: any, evalArgNodes: any, ctx: any): any;
/** Hittar cellnycklar per blad som innehåller `=PULS(...)` eller `=BOARD(...)` riktade mot ett visst dokument. */
export declare function findSuiteFormulaCellKeys(arkDoc: any, { tool, docId, docTitle }?: {
    docId?: string | undefined;
    docTitle?: string | undefined;
    tool?: string | undefined;
}): {};
/** Beräknar nedströms omräkningsimpuls när en `=BOARD(...)`- eller `=PULS(...)`-cell uppdateras. */
export declare function computeSuiteRefreshImpulse(arkDoc: any, sheetId: any, startKeys?: any[], prevCells?: null, nextCells?: null, { maxDepth, maxEdges }?: {
    maxDepth?: number | undefined;
    maxEdges?: number | undefined;
}): {
    sourceKeys: (string | undefined)[];
    targetKeys: any[];
    edges: {
        from: any;
        to: any;
        depth: any;
        changed: boolean;
        direction: string;
        sheetId: any;
    }[];
};
