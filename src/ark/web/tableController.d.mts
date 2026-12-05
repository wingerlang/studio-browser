export declare function selectedTable(host: any, sheet: any): any;
export declare function getTableFilterState(host: any, tableId: any): any;
export declare function computeSheetTableVisibility(host: any, sheet: any, evalCells: any): {
    hiddenRows: Set<any>;
    tableVis: Map<any, any>;
};
export declare function updateTableSearchLive(host: any, tableId: any): void;
export declare function createTableFromSelection(host: any, explicitName?: string): void;
export declare function syncTableSelectionUi(host: any, forceRebuild?: boolean): void;
export declare function buildTableBarElement(host: any, sheet: any, tbl: any): HTMLDivElement;
export declare function renderTableFilterPopoverHtml(host: any, sheet: any): string;
export declare function wireTableFilterEvents(host: any, s: any, sheet: any, evalCells: any): void;
