/** Normaliserar Entra-/personlista till sökbart katalogformat. */
export declare function normalizePersonDirectory(catalogOrPeople: any): {
    id: string;
    handle: string;
    displayName: string;
    mail: string;
    office: string;
    jobTitle: string;
    department: string;
    firstName: string;
    lastName: string;
    exactFull: string;
    foldedFull: string;
    exactFirst: string;
    foldedFirst: string;
    foldedMail: string;
    foldedOffice: string;
    foldedRole: string;
}[];
/** Formaterar en kanonisk person-referens för lagring i Ark eller Notes. */
export declare function formatCanonicalPersonToken(person: any, viewMode?: string): string;
/**
 * Skannar en textsträng efter olänkade personnamn eller e-postadresser mot Entra-katalogen.
 * @param {string} text
 * @param {unknown} catalogOrDirectory
 * @param {{contextText?: string, ignoredKeys?: string[], sourceId?: string, sourceLabel?: string, sourceMeta?: Record<string, unknown>, isPersonColumn?: boolean}} [opts]
 */
export declare function scanTextForPersonCandidates(text: string, catalogOrDirectory: unknown, opts?: {
    contextText?: string;
    ignoredKeys?: string[];
    sourceId?: string;
    sourceLabel?: string;
    sourceMeta?: Record<string, unknown>;
    isPersonColumn?: boolean;
}): {
    id: string;
    sourceId: string;
    sourceLabel: string;
    sourceMeta: Record<string, unknown> | null;
    rawText: string;
    start: number;
    end: number;
    contextText: string;
    status: string;
    reason: string;
    matches: never[];
    recommendedPersonId: null;
}[];
/** Bygger sammanfattningsstatistik över kandidater. */
export declare function summarizePersonCandidates(candidates: any): {
    total: number;
    exact: number;
    ambiguous: number;
    fuzzy: number;
    unmatched: number;
    ignored: number;
};
/** Skannar ett Ark-blad efter olänkade personnamn och ger radkontext för smart disambiguering. */
export declare function scanArkSheetForPersonLinks(sheet: any, catalogOrDirectory: any, { ignoredKeys, cellKeys }?: {
    cellKeys?: null | undefined;
    ignoredKeys?: never[] | undefined;
}): {
    candidates: {
        id: string;
        sourceId: string;
        sourceLabel: string;
        sourceMeta: Record<string, unknown> | null;
        rawText: string;
        start: number;
        end: number;
        contextText: string;
        status: string;
        reason: string;
        matches: never[];
        recommendedPersonId: null;
    }[];
    summary: {
        total: number;
        exact: number;
        ambiguous: number;
        fuzzy: number;
        unmatched: number;
        ignored: number;
    };
};
/** Skannar ett Notes-dokument (stycken, rubriker, checklistor, punkter & tabeller) efter olänkade personnamn. */
export declare function scanNotesDocForPersonLinks(doc: any, catalogOrDirectory: any, { pageId, ignoredKeys }?: {
    ignoredKeys?: never[] | undefined;
    pageId?: null | undefined;
}): {
    candidates: {
        id: string;
        sourceId: string;
        sourceLabel: string;
        sourceMeta: Record<string, unknown> | null;
        rawText: string;
        start: number;
        end: number;
        contextText: string;
        status: string;
        reason: string;
        matches: never[];
        recommendedPersonId: null;
    }[];
    summary: {
        total: number;
        exact: number;
        ambiguous: number;
        fuzzy: number;
        unmatched: number;
        ignored: number;
    };
};
/** Applicerar valda personbyten på en sträng från höger till vänster så index förblir giltiga. */
export declare function applyPersonResolutionsToText(text: any, resolutions: any, { viewMode }?: {
    viewMode?: string | undefined;
}): string;
/** Skapar en `cell:batch`-ändringslista utifrån valda beslut i Ark. */
export declare function buildArkPersonLinkChanges(sheet: any, candidates: any, decisions: any, { viewMode }?: {
    viewMode?: string | undefined;
}): {
    key: any;
    raw: string;
}[];
/** Skapar `block:update`-operationer utifrån valda beslut i Notes. */
export declare function buildNotesPersonLinkOps(doc: any, candidates: any, decisions: any, { viewMode }?: {
    viewMode?: string | undefined;
}): ({
    rows?: undefined;
    type: string;
    pageId: any;
    blockId: any;
    text: string;
    items?: undefined;
} | {
    text?: undefined;
    rows?: undefined;
    type: string;
    pageId: any;
    blockId: any;
    items: any;
} | {
    text?: undefined;
    items?: undefined;
    type: string;
    pageId: any;
    blockId: any;
    rows: any;
})[];
