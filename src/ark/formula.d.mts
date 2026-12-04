export declare const ARK_ERRORS: readonly string[];
export declare class ArkFormulaError extends Error {
    code: any;
    constructor(code: any);
}
export declare function isArkError(val: any): boolean;
/** Konvertera 0-baserat kolumnindex (0 -> 'A', 25 -> 'Z', 26 -> 'AA'). */
export declare function colIndexToLabel(idx: any): string;
/** Konvertera kolumnbokstäver till 0-baserat index ('A' -> 0, 'AA' -> 26). */
export declare function colLabelToIndex(label: any): number;
/** Skapa kanonisk cellnyckel ('A1') från 0-baserad kolumn och rad. */
export declare function cellKey(col: any, row: any): string;
/** Tolka cellnyckel ('A1', '$B$12', 'AA$3') till {col, row, absCol, absRow, key}. */
export declare function parseCellKey(ref: any): {
    col: number;
    row: number;
    absCol: boolean;
    absRow: boolean;
    key: string;
} | null;
/** Tolkar en ren kolumnreferens ('D', '$D', '$AA') till {col, absCol, label}. */
export declare function parseColumnOnlyRef(ref: any): {
    col: number;
    absCol: boolean;
    label: string;
} | null;
/** Tolkar ett helkolumnsintervall med valfritt bladnamn ('D', '$D', 'D:D', 'B:F', 'Blad2!D:E'). */
export declare function parseColumnRangeRef(ref: any, defaultSheetName?: null): {
    sheetName: null;
    col1: number;
    col2: number;
    absCol1: boolean;
    absCol2: boolean;
} | null;
/** Tolka områdes- eller cellreferens med valfritt bladnamn ('Blad2!A1:C5', "'Q4 Budget'!B2"). */
export declare function parseRangeRef(ref: any, defaultSheetName?: null): {
    sheetName: null;
    start: {
        col: number;
        row: number;
        absCol: boolean;
        absRow: boolean;
        key: string;
    };
    end: {
        col: number;
        row: number;
        absCol: boolean;
        absRow: boolean;
        key: string;
    };
} | null;
/** Expandera rektangulärt intervall till lista av {col, row, key}. */
export declare function expandRange(start: any, end: any, maxCells?: number): {
    col: number;
    row: number;
    key: string;
}[];
/** Skriver om bladsreferenser ('Gammalt namn'! / GammaltNamn!) i en formel vid bladnamnbyte. */
export declare function rewriteFormulaSheetRename(formula: any, oldNames: any, newName: any): string;
/**
 * Skifta relativa cellreferenser i en formel utan att röra absoluta ($) eller strängliteraler.
 * Om `fromCol`/`fromRow` anges skiftas endast referenser på eller efter den positionen (t.ex. vid rad/kolumn-infogning).
 */
export declare function shiftFormulaReferences(formula: any, dCol?: number, dRow?: number, { minCol, minRow, ignoreAbsolute, targetSheetNames, includeUnqualified }?: {
    ignoreAbsolute?: boolean | undefined;
    includeUnqualified?: boolean | undefined;
    minCol?: number | undefined;
    minRow?: number | undefined;
    targetSheetNames?: null | undefined;
}): string;
/**
 * Växlar $A$1-låsning (F4) på cell- eller kolumnreferensen vid markörpositionen i en formel.
 * Cyklar: A1 -> $A$1 -> A$1 -> $A1 -> A1 respektive D -> $D -> D.
 */
export declare function cycleRefLockAtCursor(formula: any, cursorPos?: number): {
    value: string;
    cursorStart: number;
    cursorEnd: number;
};
/** Tolka svenskt/internationellt talformat ('1 250,50', '42.5', '15%', '1200 kr'). */
export declare function parseNumericInput(raw: any): {
    numeric: number;
    kind: string;
} | null;
/** Formatera beräknat cellvärde enligt kolumntyp och metadata. */
export declare function formatCellValue(value: any, colType?: string, colMeta?: {}): any;
/** Expandera en SERIE/SEQUENCE-specifikation till en 2D-matris av tal. */
export declare function expandSequenceArgs(count?: number, cols?: number, start?: number, step?: number): number[][];
/** Utvärdera hela arbetsboken med memoisering och direkt/indirekt cykelskydd. */
export declare function evaluateWorkbook(doc: any, opts?: {}): {
    sheets: {};
};
/** Utvärdera ett enskilt blad (använder hela arbetsboken för tvärbladsreferenser). */
export declare function evaluateSheet(doc: any, sheetId: any, opts?: {}): any;
export declare const ARK_FUNCTION_CATALOG: readonly ({
    name: string;
    syntax: string;
    desc: string;
    category: string;
    popular: boolean;
    aliasOf?: undefined;
} | {
    popular?: undefined;
    name: string;
    syntax: string;
    desc: string;
    category: string;
    aliasOf: string;
} | {
    popular?: undefined;
    aliasOf?: undefined;
    name: string;
    syntax: string;
    desc: string;
    category: string;
})[];
/** Matcha formelfunktioner och namngivna områden för autocomplete vid markörpositionen. */
export declare function matchFormulaAutocomplete(input: any, cursorPos?: null, namedRanges?: any[]): {
    tokenStart: number;
    tokenEnd: number;
    query: string;
    items: {
        name: string;
        syntax: string;
        desc: string;
        kind: string;
        insertText: string;
    }[];
} | null;
/** Hitta cell- och områdesreferenser i en formelsträng med stabil färgindex för visuell markering. */
export declare function extractFormulaRefTokens(formula: any): {
    ref: string;
    start: number;
    end: number;
    colorIdx: any;
}[];
/** Förhandsgranska resultatet av en pågående formel utan att ändra originaldokumentet. */
export declare function previewFormulaResult(doc: any, sheetId: any, targetKey: any, draftFormula: any): {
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
export { solveGoalSeek } from './goalSeek.mjs';
