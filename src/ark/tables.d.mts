import { parseCellKey } from './formula.mjs';
/** Tolka en tabells range till {c1, c2, r1, r2}. */
export declare function parseTableBounds(table: any, sheetName?: null): {
    c1: number;
    c2: number;
    r1: number;
    r2: number;
} | null;
/** Hitta tabellen som omsluter cellen (col, row), eller null. */
export declare function findTableAtCell(sheet: any, col: any, row: any): any;
/** Hitta tabellen för aktiv cell eller överlappande cellmarkering, annars null. */
export declare function findSelectedTable(sheet: any, bounds?: null, activeCell?: null): any;
/**
 * Expandera från en aktiv cell (t.ex. C3) till det sammanhängande rektangulära datablocket runt omkring den.
 * Används när användaren markerat en ensam cell och klickar "Skapa tabell" eller "Skapa diagram".
 */
export declare function findContiguousDataBounds(sheet: any, startCol?: number, startRow?: number): {
    c1: number;
    c2: number;
    r1: number;
    r2: number;
};
/**
 * Beräkna lokal sök- & filter-synlighet för en tabell.
 * Returnerar dolda rader, antal matchningar och unika cellvärden per kolumn för filter-popover.
 */
export declare function getTableRowVisibility(sheet: any, evalCells: any, table: any, filterState?: null): {
    hiddenRows: Set<any>;
    visibleCount: number;
    totalCount: number;
    uniqueValuesByCol: Map<any, any>;
};
/**
 * Sortera dataraderna i en strukturerad tabell [c1..c2, (r1+1)..lastDataRow] utan att rubba rubrikrad eller summeringsrad.
 */
export declare function sortTableRowsInSheet(sheet: any, evaluatedCells: any, table: any, col: any, dir?: string): boolean;
/**
 * Återställ dataraderna i en strukturerad tabell till sin ursprungliga ordning innan sortering.
 */
export declare function restoreTableSortOrderInSheet(sheet: any, table: any): boolean;
/** Skifta en tabell- eller diagram-range när rader/kolumner infogas eller tas bort. */
export declare function shiftRangeRefByEdit(rangeStr: any, { dCol, dRow, minCol, minRow }?: {
    dCol?: number | undefined;
    dRow?: number | undefined;
    minCol?: number | undefined;
    minRow?: number | undefined;
}): any;
export declare const ARK_TABLE_TOTAL_FNS: ({
    id: string;
    label: string;
    formula: string;
} | {
    id: string;
    label: string;
    formula: null;
})[];
/** Räkna ut `Totalt` + summeringsformler för tabellens summeringsrad. */
export declare function buildTableTotalsCells(sheet: any, evalCells: any, table: any, totalsRowIdx: any): {};
/** Avgör om sista raden i tabellen redan ser ut som en summeringsrad. */
export declare function isTotalsRowAt(sheet: any, c1: any, row: any): boolean;
export { parseCellKey };
