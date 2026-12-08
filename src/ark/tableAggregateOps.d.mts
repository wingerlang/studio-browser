/** Lägg till en beräknad live-kolumn (% av totalt, Ackumulerat eller Rankning) i tabellen. */
export declare function addTableCalculatedColumn(doc: any, sheetId: any, tableId: any, { calcKind, sourceCol }?: {
    calcKind?: string | undefined;
    sourceCol?: null | undefined;
}): {
    ok: boolean;
    newCol?: undefined;
    snapshot?: undefined;
} | {
    ok: boolean;
    newCol: number;
    snapshot: {
        bounds: any;
        rowCount: any;
        colCount: any;
        tables: any;
        columns: any;
        cells: {};
    } | null;
};
/**
 * Skapar en dynamisk aggregerad sammanställningstabell (Gruppera på kolumn) med live
 * SUMMA.OM / MEDEL.OM / ANTAL.OM / MIN.OM / MAX.OM-formler bredvid tabellen eller på ett nytt blad.
 */
export declare function aggregateTableInSheet(doc: any, sheetId: any, tableId: any, { groupCol, valueCol, aggFns, target, newSheetId, newTableId }?: {
    aggFns?: string[] | undefined;
    groupCol?: null | undefined;
    newSheetId?: null | undefined;
    newTableId?: null | undefined;
    target?: string | undefined;
    valueCol?: null | undefined;
}): {
    snapshot?: undefined;
    ok: boolean;
    destSheetId?: undefined;
    createdSheetId?: undefined;
    newTableId?: undefined;
    groupCount?: undefined;
} | {
    ok: boolean;
    destSheetId: any;
    createdSheetId: string | null;
    newTableId: string;
    groupCount: number;
    snapshot: {
        bounds: any;
        rowCount: any;
        colCount: any;
        tables: any;
        columns: any;
        cells: {};
    } | null;
};
