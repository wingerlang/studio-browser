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
/**
 * Hittar giltiga intilliggande grannceller för Smart Merge när exakt en cell är markerad (T-1931).
 * @param {Record<string, any> | null | undefined} sheet
 * @param {{c1: number, c2: number, r1: number, r2: number} | null | undefined} bounds
 */
export declare function computeMergeableNeighbors(sheet: Record<string, any> | null | undefined, bounds: {
    c1: number;
    c2: number;
    r1: number;
    r2: number;
} | null | undefined): {
    dir: string;
    col: number;
    row: number;
    key: string;
    c1: number;
    c2: number;
    r1: number;
    r2: number;
}[];
/**
 * Beräknar kontextuella urvalsförmågor så verktygsfält & sidfot döljer/inaktiverar omöjliga val (T-1931).
 * @param {Record<string, any> | null | undefined} sheet
 * @param {{c1: number, c2: number, r1: number, r2: number} | null | undefined} bounds
 * @param {number} [extraCount]
 * @param {boolean} [canEdit]
 */
export declare function computeArkSelectionCapabilities(sheet: Record<string, any> | null | undefined, bounds: {
    c1: number;
    c2: number;
    r1: number;
    r2: number;
} | null | undefined, extraCount?: number, canEdit?: boolean): {
    hasExistingMerge: boolean;
    canMerge: boolean;
    canUnmerge: boolean;
    needsNeighborPicker: boolean;
    neighbors: {
        dir: string;
        col: number;
        row: number;
        key: string;
        c1: number;
        c2: number;
        r1: number;
        r2: number;
    }[];
    canNameRange: boolean;
    canSort: boolean;
    canPatternFill: boolean;
};
