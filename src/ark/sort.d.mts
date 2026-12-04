/**
 * Kontrollera om det finns värden i andra kolumner på samma rader (eller andra rader i samma kolumner)
 * som påverkas av valet "hela rader/kolumner" vs "bara markerad kolumn/rad".
 */
export declare function detectAdjacentSortData(sheet: any, { axis, col, row, colStart, colEnd, rowStart, rowEnd, keepHeaderRow, keepHeaderCol }?: {
    axis?: string | undefined;
    col?: number | undefined;
    colEnd?: null | undefined;
    colStart?: null | undefined;
    keepHeaderCol?: boolean | undefined;
    keepHeaderRow?: boolean | undefined;
    row?: number | undefined;
    rowEnd?: null | undefined;
    rowStart?: null | undefined;
}): {
    hasOtherValues: boolean;
    otherCols: never[];
    otherColLabels: never[];
    otherRows: any[];
    affectedRowCount: number;
    affectedColCount: number;
} | {
    hasOtherValues: boolean;
    otherCols: any[];
    otherColLabels: string[];
    otherRows: never[];
    affectedRowCount: number;
    affectedColCount: number;
};
/**
 * Sortera ett Ark-blad stigande ('asc'), fallande ('desc') eller återställ till normal ordning ('none').
 * Returnerar true om bladet ändrades.
 */
export declare function sortSheetInPlace(sheet: any, evaluatedCells: any, op?: {}): boolean;
