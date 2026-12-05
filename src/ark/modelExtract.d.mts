/** Beräkna den använda rektangeln (bounding box) i ett blad. */
export declare function getSheetUsedBounds(sheet: any): {
    minCol: number;
    maxCol: number;
    minRow: number;
    maxRow: number;
} | null;
/** Extrahera ett beräknat tabellområde (headers + rows) för visning, export eller Magic Finder. */
export declare function extractArkRangeTable(doc: any, sheetId?: null, rangeStr?: null): {
    title: any;
    sheetId: any;
    sheetName: any;
    range: string;
    headers: never[];
    rows: never[];
} | {
    title: string;
    sheetId: any;
    sheetName: any;
    range: string;
    headers: any[];
    rows: any[][];
};
/** Extrahera alla publicerade KPI-celler (eller automatiska summeringsformler som fallback). */
export declare function extractArkKpis(doc: any, sheetId?: null): {
    id: string;
    sheetId: any;
    sheetName: any;
    key: string;
    label: any;
    raw: any;
    value: any;
    display: any;
    error: any;
}[];
