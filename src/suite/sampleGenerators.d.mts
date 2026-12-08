/** Generera sticky-notes för Concept | Board utifrån Consid | Sample. */
export declare function buildBoardSampleOps(doc?: {}, { schema, count, seed }?: {
    count?: number | undefined;
    schema?: string | undefined;
    seed?: string | undefined;
}): {
    type: string;
    id: string;
    kind: string;
    title: string;
    text: any;
    x: number;
    y: number;
    color: string;
}[];
/** Generera en live demo-slide med svenska KPI:er & exempelrader för Concept | Deck. */
export declare function buildDeckSampleOps(doc?: {}, { schema, seed, afterId }?: {
    afterId?: null | undefined;
    schema?: string | undefined;
    seed?: string | undefined;
}): {
    type: string;
    afterId?: any;
    layout: string;
    title: string;
    subtitle: string;
    body: string;
    activate: boolean;
}[];
/** Generera mötesanteckning + strukturerad demo-tabell för Concept | Notes. */
export declare function buildNotesSampleOps(doc?: {}, { schema, pageId, seed }?: {
    pageId?: null | undefined;
    schema?: string | undefined;
    seed?: string | undefined;
}): ({
    rows?: undefined;
    headers?: undefined;
    type: string;
    pageId: any;
    kind: string;
    level: number;
    text: string;
} | {
    level?: undefined;
    text?: undefined;
    type: string;
    pageId: any;
    kind: string;
    headers: string[];
    rows: string[][];
})[];
