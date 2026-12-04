/** FNV-1a 32-bitars hash för deterministiska frön från strängar. */
export declare function fnv1a32(input: any): number;
/** Deterministisk 32-bitars mulberry32 PRNG. */
/**
 * Skapar deterministisk PRNG utifrån sträng- eller talfrö.
 * @param {string | number} [seed]
 */
export declare function createPrng(seed?: string | number): {
    next: () => number;
    int: (min: any, max: any) => number;
    float: (min: any, max: any, decimals?: number) => number;
    pick: (arr: any) => any;
    sample: (arr: any, count?: number) => any[];
    shuffle: (arr: any) => any[];
};
/** Härled ett stabilt cell-specifikt frö utifrån dokumentets frö, blad, cellkoordinat och salt. */
export declare function deriveCellSeed(docSeed: any, sheetId: any, cellKey: any, salt?: string): number;
export declare const SV_FIRST_NAMES: readonly string[];
export declare const SV_LAST_NAMES: readonly string[];
export declare const SV_CITIES: readonly string[];
export declare const SV_ROLES: readonly string[];
export declare const SV_CUSTOMERS: readonly string[];
export declare const SV_PROJECTS: readonly string[];
export declare const SV_MONTHS_SV: readonly string[];
export declare const SV_MONTHS_SHORT_SV: readonly string[];
export declare const SV_WEEKDAYS_SV: readonly string[];
export declare const SV_WEEKDAYS_SHORT_SV: readonly string[];
export declare const SV_QUARTERS: readonly string[];
export declare const SV_STATUS_LIST: readonly string[];
export declare const SV_SALES_STAGES: readonly string[];
export declare const SV_SENIORITY: readonly string[];
export declare const SV_LOREM_WORDS: readonly string[];
export declare const SV_LOREM_SENTENCES: readonly string[];
export declare function buildSyntheticEmail(firstName: any, lastName: any, domain?: string): string;
/** Välj ett syntetiskt svenskt värde från given kategori med hjälp av PRNG. */
export declare function pickSyntheticValue(category: any, prng: any): any;
/** Officiella scheman för Consid | Sample (100% syntetiska demodata). */
export declare const SAMPLE_SCHEMAS: readonly {
    id: string;
    label: string;
    description: string;
    defaultRows: number;
    columns: ({
        title: string;
        type: string;
        width: number;
        currency?: undefined;
        decimals?: undefined;
    } | {
        title: string;
        type: string;
        decimals: number;
        width: number;
        currency?: undefined;
    } | {
        title: string;
        type: string;
        currency: string;
        decimals: number;
        width: number;
    })[];
}[];
/** Slå upp kanoniskt schema-id från användarens namn eller alias. */
export declare function resolveSampleSchema(schemaId: any): {
    id: string;
    label: string;
    description: string;
    defaultRows: number;
    columns: ({
        title: string;
        type: string;
        width: number;
        currency?: undefined;
        decimals?: undefined;
    } | {
        title: string;
        type: string;
        decimals: number;
        width: number;
        currency?: undefined;
    } | {
        title: string;
        type: string;
        currency: string;
        decimals: number;
        width: number;
    })[];
} | null;
/** Generera ett komplett, deterministiskt Consid | Sample-dataset (inklusive rubrikrad + N datarader). */
export declare function generateSampleSchemaRows(schemaId?: string, { rows, seed, startRow }?: {
    rows?: null | undefined;
    seed?: string | undefined;
    startRow?: number | undefined;
}): {
    id: string;
    label: string;
    description: string;
    synthetic: boolean;
    columns: ({
        title: string;
        type: string;
        width: number;
        currency?: undefined;
        decimals?: undefined;
    } | {
        title: string;
        type: string;
        decimals: number;
        width: number;
        currency?: undefined;
    } | {
        title: string;
        type: string;
        currency: string;
        decimals: number;
        width: number;
    })[];
    headers: string[];
    rows: string[][];
    tableOptions: {
        name: string;
        bandedRows: boolean;
        showTotalsRow: boolean;
    };
} | null;
