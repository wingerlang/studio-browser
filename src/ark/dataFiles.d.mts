/**
 * Skydda CSV mot Excel-formelinjektion (=, +, -, @, tab, cr).
 * Rena tal (t.ex. "-42.5" eller "-1200") bevaras oförändrade.
 * @param {unknown} value
 * @returns {string}
 */
export declare function sanitizeCsvCell(value: unknown): string;
/**
 * Identifiera format ('csv' | 'tsv' | 'json') utifrån filnamn och innehåll.
 * @param {string} [filename]
 * @param {string} [text]
 * @returns {'csv' | 'tsv' | 'json'}
 */
export declare function detectDataFileFormat(filename?: string, text?: string): 'csv' | 'tsv' | 'json';
/**
 * Detektera trolig fältavgränsare (',' | ';' | '\t') utanför citattecken i CSV/TSV-text.
 * @param {string} [text]
 * @returns {',' | ';' | '\t'}
 */
export declare function detectCsvDelimiter(text?: string): ',' | ';' | '\t';
/**
 * Fullständig RFC 4180 CSV/TSV-parser med stöd för BOM, flerradiga citerade fält och escaped "".
 * @param {string} text
 * @param {{ delimiter?: 'auto' | ',' | ';' | '\t' }} [opts]
 * @returns {{ delimiter: ',' | ';' | '\t', rows: string[][] }}
 */
export declare function parseCsvRecords(text: string, { delimiter }?: {
    delimiter?: 'auto' | ',' | ';' | '\t';
}): {
    delimiter: ',' | ';' | '\t';
    rows: string[][];
};
/**
 * Tolka tabulär JSON: array av objekt, array av arrayer, omsluten `{ data|rows|items: [...] }`, eller nyckel-värde-objekt.
 * @param {string} text
 * @returns {{ ok: boolean, error?: string, shape?: string, wrapperKey?: string | null, extraRoot?: Record<string, unknown> | null, hasHeader?: boolean, headers: string[], rows: string[][] }}
 */
export declare function parseTabularJson(text: string): {
    ok: boolean;
    error?: string;
    shape?: string;
    wrapperKey?: string | null;
    extraRoot?: Record<string, unknown> | null;
    hasHeader?: boolean;
    headers: string[];
    rows: string[][];
};
/**
 * Inferera Ark-kolumntyp och kolumnbredd för varje importerad kolumn.
 * @param {string[]} headers
 * @param {string[][]} rows
 * @returns {Record<string, { title: string, type: string, width: number }>}
 */
export declare function inferColumnSchemas(headers: string[], rows: string[][]): Record<string, {
    title: string;
    type: string;
    width: number;
}>;
/**
 * Tolka en CSV-, TSV- eller tabulär JSON-fil till en färdig Ark-importspecifikation med rundresa-metadata.
 * @param {string} text
 * @param {{ filename?: string, format?: 'auto' | 'csv' | 'tsv' | 'json', delimiter?: 'auto' | ',' | ';' | '\t' }} [opts]
 */
export declare function parseDataFileToArkSpec(text: string, { filename, format, delimiter }?: {
    filename?: string;
    format?: 'auto' | 'csv' | 'tsv' | 'json';
    delimiter?: 'auto' | ',' | ';' | '\t';
}): {
    rows?: undefined;
    ok: boolean;
    error: string;
    format?: undefined;
    sheetName?: undefined;
    hasHeader?: undefined;
    headers?: undefined;
    columns?: undefined;
    rowCount?: undefined;
    colCount?: undefined;
    truncated?: undefined;
    originalRowCount?: undefined;
    originalColCount?: undefined;
    meta?: undefined;
} | {
    error?: undefined;
    ok: boolean;
    format: "csv" | "json" | "tsv";
    sheetName: string;
    hasHeader: boolean;
    headers: string[];
    rows: string[][];
    columns: Record<string, {
        title: string;
        type: string;
        width: number;
    }>;
    rowCount: number;
    colCount: number;
    truncated: boolean;
    originalRowCount: number;
    originalColCount: number;
    meta: Record<string, unknown>;
};
/**
 * Bygg atomiska Ark-operationer (`ops`) för att importera en parsad dataspecifikation som nytt blad eller ersätta aktuellt blad.
 * @param {any} spec
 * @param {{ target?: 'new-sheet' | 'replace-sheet', sheetId?: string | null, existingSheet?: any }} [opts]
 * @returns {Array<Record<string, unknown>>}
 */
export declare function buildImportOpsFromDataSpec(spec: any, { target, sheetId, existingSheet }?: {
    target?: 'new-sheet' | 'replace-sheet';
    sheetId?: string | null;
    existingSheet?: any;
}): Array<Record<string, unknown>>;
/**
 * Serialisera ett Ark-blad tillbaka till RFC 4180 CSV/TSV med bevarad avgränsare.
 * @param {any} doc
 * @param {string | null} [sheetId]
 * @param {{ delimiter?: ',' | ';' | '\t', sanitizeFormulas?: boolean }} [opts]
 * @returns {string}
 */
export declare function serializeSheetToCsv(doc: any, sheetId?: string | null, { delimiter, sanitizeFormulas }?: {
    delimiter?: ',' | ';' | '\t';
    sanitizeFormulas?: boolean;
}): string;
/**
 * Serialisera ett Ark-blad tillbaka till tabulär JSON (bevarar ursprunglig JSON-form vid tvåvägssparande).
 * @param {any} doc
 * @param {string | null} [sheetId]
 * @param {{ shape?: string, wrapperKey?: string | null, extraRoot?: Record<string, unknown> | null, hasHeader?: boolean }} [meta]
 * @returns {string}
 */
export declare function serializeSheetToJson(doc: any, sheetId?: string | null, meta?: {
    shape?: string;
    wrapperKey?: string | null;
    extraRoot?: Record<string, unknown> | null;
    hasHeader?: boolean;
}): string;
