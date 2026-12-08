export { addTableCalculatedColumn, aggregateTableInSheet } from './tableAggregateOps.mjs';
/** Skapa en återställningsbar ögonblicksbild av ett bladområde + tabellmetadata. */
export declare function captureTableSnapshot(sheet: any, boxBounds: any): {
    bounds: any;
    rowCount: any;
    colCount: any;
    tables: any;
    columns: any;
    cells: {};
} | null;
/** Återställ ett blad till en sparad ögonblicksbild. */
export declare function applyTableSnapshotToSheet(sheet: any, snapshot: any, { removeTableId }?: {
    removeTableId?: null | undefined;
}): void;
/** Inpektera tabellens kolumner för UI:t i smarta tabellmenyn. */
export declare function inspectTableColumns(doc: any, sheetId: any, tableId: any): {
    bounds: {
        c1: number;
        c2: number;
        r1: number;
        r2: number;
    };
    hasTotals: boolean;
    dataEnd: any;
    cols: {
        col: any;
        colLetter: string;
        title: string;
        isNumeric: boolean;
    }[];
    defaultGroupCol: any;
    defaultValueCol: any;
} | null;
/** Vänd radordningen i tabellen (rubrik och totalrad ligger alltid kvar). */
export declare function reverseTableRowsInSheet(doc: any, sheetId: any, tableId: any): {
    ok: boolean;
    snapshot?: undefined;
    rowsReversed?: undefined;
} | {
    ok: boolean;
    snapshot: {
        bounds: any;
        rowCount: any;
        colCount: any;
        tables: any;
        columns: any;
        cells: {};
    } | null;
    rowsReversed: number;
};
/** Transponera tabellen (rader blir kolumner och kolumner blir rader). */
export declare function transposeTableInSheet(doc: any, sheetId: any, tableId: any): {
    snapshot?: undefined;
    ok: boolean;
} | {
    ok: boolean;
    snapshot: {
        bounds: any;
        rowCount: any;
        colCount: any;
        tables: any;
        columns: any;
        cells: {};
    } | null;
};
/** Ta bort dubblettrader baserat på vald nyckelkolumn (behåller första förekomsten). */
export declare function deduplicateTableRowsInSheet(doc: any, sheetId: any, tableId: any, keyCol?: null): {
    snapshot?: undefined;
    ok: boolean;
    removedCount: number;
} | {
    ok: boolean;
    removedCount: number;
    snapshot: {
        bounds: any;
        rowCount: any;
        colCount: any;
        tables: any;
        columns: any;
        cells: {};
    } | null;
};
