export declare const SAMPLE_SOURCE_ID = "src_consid_sample";
export declare const SAMPLE_SOURCE_LABEL = "Consid | Sample";
/** Returnera metadata för samtliga officiella Consid | Sample-scheman, märkta DEMO. */
export declare function listSampleSchemas(): {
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
    synthetic: boolean;
    badge: string;
    sourceId: string;
}[];
/** Bygg sökbara katalogposter för Magic Finder (alltid isolerade från äkta kontorsdata). */
export declare function buildSampleCatalogEntries(seed?: string): {
    id: string;
    schemaId: string;
    sourceId: string;
    sourceTitle: string;
    label: string;
    description: string;
    badge: string;
    synthetic: boolean;
    command: string;
    previewHeaders: string[];
    previewRows: string[][];
}[];
/** Skapa ett komplett Concept | Source-dokument laddat med syntetiska Consid | Sample-dataset. */
export declare function createSampleSourceState({ seed, rows, actor }?: {
    actor?: {
        id: string;
        name: string;
        role: string;
    } | undefined;
    rows?: number | undefined;
    seed?: string | undefined;
}): any;
