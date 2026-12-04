/** Identifiera 1D-mönster i en sekvens av värden. Returnerar null vid brus. */
export declare function inferSeries1D(values: any): {
    kind: string;
    label: string;
    confidence: number;
    formulaTemplate: null;
    nextValues: (n: any) => any[];
} | {
    kind: string;
    label: string;
    confidence: number;
    formulaTemplate: string;
    toFormula: (prev: any, prev2: any) => string | null;
    nextValues: (c: any) => string[];
} | null;
/** Upptäck 2D-kolumnrelationer i en tabellmarkering (max 500×30). */
export declare function inferTableRelations(sheet: any, evalCells?: {}, bounds?: {
    c1: number;
    c2: number;
    r1: number;
    r2: number;
}): {
    kind: any;
    label: any;
    confidence: any;
    targetCol: any;
    dataStart: any;
    formulaTemplate: any;
    formulaForRow: any;
} | null;
/** Analysera markering och returnera högkonfidens-mönster + batch-generator. */
export declare function analyzeSelectionPattern(sheet: any, evalCells?: {}, bounds?: {
    c1: number;
    c2: number;
    r1: number;
    r2: number;
}): {
    kind: any;
    label: any;
    confidence: any;
    targetCol: any;
    dataStart: any;
    formulaTemplate: any;
    formulaForRow: any;
    scope: string;
    axis: string;
    toBatchOps: ({ count, asFormula, sheetId }?: {
        asFormula?: boolean | undefined;
        count?: number | undefined;
        sheetId?: any;
    }) => {
        type: string;
        sheetId: any;
        changes: {
            key: string;
            raw: any;
        }[];
    };
} | {
    kind: string;
    label: string;
    confidence: number;
    formulaTemplate: null;
    nextValues: (n: any) => any[];
    scope: string;
    axis: string;
    toBatchOps: ({ count, asFormula, sheetId }?: {
        asFormula?: boolean | undefined;
        count?: number | undefined;
        sheetId?: any;
    }) => {
        type: string;
        sheetId: any;
        changes: {
            key: string;
            raw: any;
        }[];
    };
} | {
    kind: string;
    label: string;
    confidence: number;
    formulaTemplate: string;
    toFormula: (prev: any, prev2: any) => string | null;
    nextValues: (c: any) => string[];
    scope: string;
    axis: string;
    toBatchOps: ({ count, asFormula, sheetId }?: {
        asFormula?: boolean | undefined;
        count?: number | undefined;
        sheetId?: any;
    }) => {
        type: string;
        sheetId: any;
        changes: {
            key: string;
            raw: any;
        }[];
    };
} | null;
export { inspectPatternFillAhead } from './deps.mjs';
/** Semantisk profilering av bladets kolumner samt numerisk statistik. */
export declare function classifySheetColumns(sheet: any, evalCells?: {}, bounds?: null): {};
