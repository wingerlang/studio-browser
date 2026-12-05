export declare function detectAutoSumRange(host: any, sheet: any, evalCells: any): {
    c1: any;
    c2: any;
    r1: any;
    r2: number;
    rangeRef: string;
    belowKey: string;
    rightKey: string;
    numCount: number;
} | {
    c1: any;
    c2: number;
    r1: any;
    r2: any;
    rangeRef: string;
    belowKey: string;
    rightKey: string;
    numCount: number;
};
export declare function openQuickCalc(host: any, fnName?: string): void;
export declare function placeFormulaAtCell(host: any, targetKey: any, formula: any, { bold }?: {
    bold?: boolean | undefined;
}): void;
export declare function activeFormulaInputEl(host: any): any;
export declare function canPickCellForFormula(host: any): boolean;
export declare function insertOrUpdateFormulaRef(host: any, col: any, row: any, isDragExtend?: boolean): boolean;
/** Skrollar endast den interna rutnätspanelen (.a-grid-wrap) så att yttervyn aldrig hoppar vid piltangentsteg. */
export declare function ensureCellVisibleInGrid(host: any, key: any): void;
export declare function stepFormulaArrowPick(host: any, inputEl: any, target: any, dx: any, dy: any, shiftKey?: boolean): boolean;
export declare function applyFormulaRefHighlights(host: any, formula: any): void;
export declare function updateFormulaAssist(host: any, inputEl: any, target?: string): void;
