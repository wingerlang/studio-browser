export declare const MAX_UI_FILL_CELLS = 2500;
export declare const MAX_API_FILL_CELLS = 5000;
export declare const MAX_UI_FILL_ROWS = 200;
export declare const MAX_UI_FILL_COLS = 26;
/** Kompilera Hybrid Fill-DSL (/fill eller /sample) till säkra, atomiska Ark-operationer. */
export declare function compileFillDsl(input: any, { doc, sheetId, startCol, startRow, seed, maxCells, maxRows, maxCols }?: {
    doc?: null | undefined;
    maxCells?: number | undefined;
    maxCols?: number | undefined;
    maxRows?: number | undefined;
    seed?: null | undefined;
    sheetId?: null | undefined;
    startCol?: number | undefined;
    startRow?: number | undefined;
}): {
    ok: boolean;
    error: string;
    ops?: undefined;
    cellCount?: undefined;
    summary?: undefined;
    bounds?: undefined;
} | {
    error?: undefined;
    ok: boolean;
    ops: ({
        type: string;
        sheetId: any;
        changes: {
            key: string;
            raw: string;
            bold: boolean;
        }[];
        name?: undefined;
        range?: undefined;
        bandedRows?: undefined;
        showTotalsRow?: undefined;
    } | {
        changes?: undefined;
        type: string;
        sheetId: any;
        name: string;
        range: string;
        bandedRows: boolean;
        showTotalsRow: boolean;
    })[];
    cellCount: number;
    summary: string;
    bounds: {
        c1: any;
        c2: number;
        r1: any;
        r2: number;
    };
} | {
    ok: boolean;
    ops: ({
        changes?: undefined;
        type: string;
        sheetId: any;
        col: number;
        patch: {
            title: string;
            type: any;
        };
    } | {
        col?: undefined;
        patch?: undefined;
        type: string;
        sheetId: any;
        changes: ({
            key: string;
            raw: string;
            bold: boolean;
        } | {
            bold?: undefined;
            key: string;
            raw: any;
        })[];
    })[];
    cellCount: number;
    summary: string;
    bounds: {
        c1: number;
        c2: number;
        r1: number;
        r2: number;
    };
} | {
    ok: boolean;
    ops: {
        type: string;
        sheetId: any;
        col: number;
        patch: {
            title: any;
            type: any;
        };
    }[];
    cellCount: number;
    summary: string;
    bounds: {
        c1: number;
        c2: number;
        r1: number;
        r2: number;
    };
};
