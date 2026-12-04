export declare function normalizeMergeRange(raw: any, sheetName?: string): {
    c1: number;
    r1: number;
    c2: number;
    r2: number;
} | null;
export declare function mergesOverlap(a: any, b: any): boolean;
export declare function findMergeAt(merges: any, col: any, row: any): any;
export declare function isMergeOrigin(merge: any, col: any, row: any): boolean;
export declare function isCoveredByMerge(merges: any, col: any, row: any): boolean;
export declare function expandBoundsForMerges(merges: any, bounds: any): {
    c1: number;
    r1: number;
    c2: number;
    r2: number;
} | null;
export declare function shiftMerges(merges: any, { dCol, dRow, minCol, minRow }?: {
    dCol?: number | undefined;
    dRow?: number | undefined;
    minCol?: number | undefined;
    minRow?: number | undefined;
}): {
    c1: any;
    r1: any;
    c2: any;
    r2: any;
}[];
export declare function estimateTextWidthPx(text: any, bold?: boolean): number;
export declare function computeAutoFitColumnWidth(sheet: any, evalCells: any, colIdx: any, { measureText, isTableHeaderRow }?: {
    isTableHeaderRow?: null | undefined;
    measureText?: null | undefined;
}): number;
export declare function resolveCellMergeRangeFromOp(op: any, sheetName?: string): {
    c1: number;
    r1: number;
    c2: number;
    r2: number;
} | null;
