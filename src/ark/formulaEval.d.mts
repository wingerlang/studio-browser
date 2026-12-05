/** Utvärdera hela arbetsboken med memoisering och direkt/indirekt cykelskydd. */
export declare function evaluateWorkbook(doc: any, opts?: {}): {
    sheets: {};
};
/** Utvärdera ett enskilt blad (använder hela arbetsboken för tvärbladsreferenser). */
export declare function evaluateSheet(doc: any, sheetId: any, opts?: {}): any;
/** Förhandsgranska resultatet av en pågående formel utan att ändra originaldokumentet. */
export declare function previewFormulaResult(doc: any, sheetId: any, targetKey: any, draftFormula: any, opts?: {}): {
    display: any;
    value: any;
    numeric: any;
    error: any;
} | null;
/**
 * Smalnar av ett markerat område (t.ex. 3 hela rader) till de numeriska cellerna inom markeringen
 * och föreslår placeringsmål nedanför respektive till höger.
 */
export declare function resolveSmartRangeForQuickCalc(sheet: any, evalCells?: {}, bounds?: {
    c1: number;
    c2: number;
    r1: number;
    r2: number;
}): {
    c1: number;
    c2: number;
    r1: number;
    r2: number;
    rangeRef: string;
    belowKey: string;
    rightKey: string;
    numCount: number;
};
/** Bygg en snabbräkningsformel t.ex. '=SUMMA(C2:C4)'. */
export declare function buildQuickCalcFormula(fnName: any, rangeRef: any): string;
