export declare function isEmptyUnit(unitMap: any): boolean;
export declare function unitsEqual(a: any, b: any): boolean;
/**
 * Formaterar en enhetskarta till läsbar etikett (t.ex. `kr/h`, `km/h`, `kWh/m²`, `kr`).
 * @param {Record<string, number> | null | undefined} unitMap
 * @returns {string}
 */
export declare function formatUnitLabel(unitMap: Record<string, number> | null | undefined): string;
/**
 * Tolkar en enstaka enhetssträng (t.ex. `'kr/h'`, `'kWh'`, `'timmar'`, `'m2'`, `'SEK'`).
 * @param {unknown} str
 * @returns {Record<string, number> | null}
 */
export declare function parseUnitTag(str: unknown): Record<string, number> | null;
/**
 * Extraherar enhet ur cellens råvärde, kolumnmetadata eller kolumnrubrik (t.ex. `"Timmar (h)"`).
 * @param {unknown} raw
 * @param {Record<string, any>} [colMeta]
 * @param {string} [headerText]
 * @returns {Record<string, number>}
 */
export declare function extractUnitFromRaw(raw: unknown, colMeta?: Record<string, any>, headerText?: string): Record<string, number>;
export declare function multiplyUnits(a: any, b: any): Record<string, number>;
export declare function divideUnits(a: any, b: any): Record<string, number>;
/**
 * Kontrollerar om två enheter kan adderas/subtraheras/jämföras.
 * Returnerar `{ ok, unit, code?, message? }`.
 */
export declare function checkAdditiveUnits(a: any, b: any): {
    ok: boolean;
    unit: any;
    code?: undefined;
    message?: undefined;
} | {
    ok: boolean;
    code: string;
    unit: any;
    message: string;
};
/**
 * Analyserar härledda enheter och mjuka enhetskrockar för ett helt kalkylblad.
 * Hoppar alltid över skyddade (`redacted`) celler.
 * @param {Record<string, any>} doc
 * @param {string} sheetId
 * @param {Record<string, any> | null} [_evalCells]
 */
export declare function analyzeSheetUnits(doc: Record<string, any>, sheetId: string, _evalCells?: Record<string, any> | null): {
    byCell: {};
    warnings: {
        key: string;
        code: string;
        message: string;
    }[];
    summary: {
        unitCellCount: number;
        warningCount: number;
    };
};
