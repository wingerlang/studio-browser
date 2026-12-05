export declare function clearSelectedCells(host: any): void;
export declare function toggleStyleSelection(host: any, prop?: string): void;
export declare function patchStyleInDom(host: any, keys: any, prop: any, nextVal: any): void;
export declare function startColumnRename(host: any, colIdx: any): void;
export declare function commitColumnRename(host: any, colIdx: any, rawVal: any): void;
export declare function cancelColumnRename(host: any): void;
export declare function startSheetTabRename(host: any, sheetId: any): void;
export declare function commitSheetTabRename(host: any, sheetId: any, rawVal: any): void;
export declare function cancelSheetTabRename(host: any): void;
export declare function setGridZoom(host: any, nextZoomOrDir: any): void;
export declare function measureGridTextPx(host: any, text: any, bold?: boolean): any;
export declare function selectionHasMerge(host: any, sheet?: any): any;
export declare function mergeSelectedCells(host: any, { strategy, separator, anchor }?: {
    anchor?: string | undefined;
    separator?: undefined;
    strategy?: null | undefined;
}): any;
export declare function unmergeSelectedCells(host: any): any;
export declare function openCellHistoryModal(host: any, key?: any): void;
export declare function autoFitColumnWidth(host: any, colIdx: any): void;
export declare function autoFitRowHeight(host: any, rowIdx: any): void;
export declare function toggleKpiActiveCell(host: any): void;
export declare function openLiveSourceForCell(host: any, key: any): boolean;
export declare function unlinkLiveCell(host: any, key: any): boolean;
export declare function updateViewLayers(host: any, patchOrLayers: any, { toast }?: {
    toast?: string | undefined;
}): void;
