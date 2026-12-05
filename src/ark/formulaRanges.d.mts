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
/** Avcitera ett eventuellt enkelciterat bladnamn ('Q4 Budget' -> Q4 Budget). */
export declare function unquoteSheetName(raw: any): string;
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
