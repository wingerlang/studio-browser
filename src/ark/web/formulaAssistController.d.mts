export declare function detectAutoSumRange(host: any, sheet: any, evalCells: any): any;
export declare function openQuickCalc(host: any, fnName?: string): void;
export declare function placeFormulaAtCell(host: any, targetKey: any, formula: any, { bold, shiftDirection }?: {
    bold?: boolean | undefined;
    shiftDirection?: null | undefined;
}): void;
export declare function activeFormulaInputEl(host: any): any;
export declare function canPickCellForFormula(host: any): boolean;
export declare function insertOrUpdateFormulaRef(host: any, col: any, row: any, isDragExtend?: boolean): boolean;
/** Skrollar endast den interna rutnätspanelen (.a-grid-wrap) så att yttervyn aldrig hoppar vid piltangentsteg. */
export declare function ensureCellVisibleInGrid(host: any, key: any): void;
export declare function stepFormulaArrowPick(host: any, inputEl: any, target: any, dx: any, dy: any, shiftKey?: boolean): boolean;
export declare function applyFormulaRefHighlights(host: any, formula: any): void;
export declare function updateFormulaAssist(host: any, inputEl: any, target?: string): void;
