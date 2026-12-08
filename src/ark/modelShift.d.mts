export declare function shiftSheetCellHistory(sheet: any, dCol: any, dRow: any, { minCol, minRow }?: {
    minCol?: number | undefined;
    minRow?: number | undefined;
}): void;
export declare function shiftSheetCells(sheet: any, dCol: any, dRow: any, { minCol, minRow, sheetTargetNames }?: {
    minCol?: number | undefined;
    minRow?: number | undefined;
    sheetTargetNames?: null | undefined;
}): void;
export declare function shiftCrossSheetReferencesInWorkbook(doc: any, editedSheet: any, dCol: any, dRow: any, { minCol, minRow }?: {
    minCol?: number | undefined;
    minRow?: number | undefined;
}): void;
export declare function shiftSheetObjects(sheet: any, { dCol, dRow, minCol, minRow }?: {
    dCol?: number | undefined;
    dRow?: number | undefined;
    minCol?: number | undefined;
    minRow?: number | undefined;
}, doc?: null): void;
export declare function shiftSheetLockedTargets(sheet: any, { dCol, dRow, minCol, minRow }?: {
    dCol?: number | undefined;
    dRow?: number | undefined;
    minCol?: number | undefined;
    minRow?: number | undefined;
}): void;
export declare function shiftSheetColumns(sheet: any, dCol: any, minCol: any): void;
export declare function shiftSheetRowHeights(sheet: any, dRow: any, minRow: any): void;
export declare function shiftSheetRowDatabars(sheet: any, { dRow, minRow, dCol, minCol }?: {
    dCol?: number | undefined;
    dRow?: number | undefined;
    minCol?: number | undefined;
    minRow?: number | undefined;
}): void;
export declare function shiftSheetItemMeta(sheet: any, dCol: any, dRow: any, { minCol, minRow }?: {
    minCol?: number | undefined;
    minRow?: number | undefined;
}): void;
export declare function resetSortHistories(sheet: any): void;
