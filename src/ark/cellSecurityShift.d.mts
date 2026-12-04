/**
 * Propagerar säkerhetsregler från alla celler i ett sammanslaget område till `originKey`
 * och tar bort eventuella deklassificeringar när nya skyddade celler slås in i origin.
 */
export declare function mergeCellSecurityIntoOrigin(sheet: any, c1: any, r1: any, c2: any, r2: any): void;
/**
 * Skiftar `cellSecurity` och `declassifiedKeys` vid rad-/kolumninfogning eller radering.
 */
export declare function shiftSheetCellSecurity(sheet: any, dCol: any, dRow: any, { minCol, minRow }?: {
    minCol?: number | undefined;
    minRow?: number | undefined;
}): void;
/**
 * Remappar `cellSecurity`, `declassifiedKeys` och `cellHistory` enligt `resolveMovedCoord(col, row) -> {col, row} | null`.
 */
export declare function remapSheetCellMetadata(sheet: any, resolveMovedCoord: any): void;
