/** Registrera en värdapp-specifik Graph-provider (t.ex. C3-adapter eller mock) eller null för standard. */
export declare function setGraphProvider(provider: any): void;
/** Returnerar aktuell registrerad Graph-provider, eller null. */
export declare function getGraphProvider(): any;
/** Tömmer den cachade katalogen (t.ex. när rum, flikar eller användare uppdateras). */
export declare function clearGraphCatalogCache(): void;
/** Samlar in live-dokument från öppna flikar i Space via `studio-query-sources`-eventet. */
export declare function queryLiveSpaceDocs(hostEl: any): any[];
/** Bygger sökbara `/link`-poster från rum och öppna Space-flikar deduplicerade på rums-ID. */
export declare function buildRoomLinkEntries(rooms?: any[], liveDocs?: any[]): any[];
/**
 * Skapar en lokal/in-memory Graph-provider driven direkt av `protocol/graph.mjs`.
 * Fungerar helt i webbläsaren utan server-databas.
 */
export declare function createLocalGraphProvider({ users, rooms, constants, streams, media, extraRanges, getDocs, actor }?: {
    actor?: {
        id: string;
        role: string;
        via: string;
    } | undefined;
    constants?: never[] | undefined;
    extraRanges?: never[] | undefined;
    getDocs?: null | undefined;
    media?: never[] | undefined;
    rooms?: never[] | undefined;
    streams?: never[] | undefined;
    users?: never[] | undefined;
}): {
    getCatalog({ queryDocs }?: {
        queryDocs?: never[] | undefined;
    }): {
        constants: ({
            kind: string;
            id: string;
            key: string;
            value: any;
            unit: string;
            visibility: string;
            builtin: boolean;
            label: string;
            insertText: string;
            formulaToken: string;
            detail: string;
        } | {
            kind: string;
            id: any;
            key: any;
            value: any;
            unit: any;
            labelText: any;
            category: any;
            sourceNote: any;
            visibility: any;
            label: string;
            insertText: string;
            formulaToken: string;
            detail: string;
        })[];
        entra: ({
            kind: string;
            id: any;
            handle: string;
            displayName: string;
            office: string;
            mail: string;
            jobTitle: string;
            visibility: string;
            label: string;
            insertText: string;
            formulaToken: string;
            detail: string;
        } | {
            handle?: undefined;
            displayName?: undefined;
            office?: undefined;
            mail?: undefined;
            jobTitle?: undefined;
            kind: string;
            id: string;
            visibility: string;
            label: string;
            insertText: string;
            formulaToken: string;
            detail: string;
        })[];
        streams: ({
            unit?: undefined;
            value?: undefined;
            kind: string;
            id: string;
            streamId: string;
            slug: string;
            field: string;
            isTable: boolean;
            scope: any;
            visibility: any;
            status: any;
            cachedAt: any;
            title: string;
            label: string;
            insertText: string;
            formulaToken: string;
            countSnippet: string;
            detail: string;
            labelText?: undefined;
        } | {
            isTable?: undefined;
            countSnippet?: undefined;
            kind: string;
            id: string;
            streamId: string;
            slug: string;
            field: string;
            value: any;
            unit: any;
            scope: any;
            visibility: any;
            status: any;
            cachedAt: any;
            title: string;
            label: string;
            insertText: string;
            formulaToken: string;
            detail: string;
            labelText?: undefined;
        } | {
            isTable?: undefined;
            countSnippet?: undefined;
            kind: string;
            id: string;
            streamId: string;
            slug: string;
            field: string;
            value: any;
            unit: any;
            scope: any;
            visibility: any;
            status: any;
            cachedAt: any;
            title: string;
            labelText: any;
            label: string;
            insertText: string;
            formulaToken: string;
            detail: string;
        })[];
        messages: any[];
        ranges: ({
            kind: string;
            sourceKind: string;
            isSingleCell: boolean;
            isTable: boolean;
            docId: any;
            docTitle: any;
            sheetId: any;
            sheetName: any;
            rangeId: any;
            rangeName: any;
            range: any;
            visibility: any;
            label: string;
            searchAliases: string;
            insertText: string;
            countSnippet: string;
            detail: string;
            tableId?: undefined;
        } | {
            kind: string;
            sourceKind: string;
            isSingleCell: boolean;
            isTable: boolean;
            docId: any;
            docTitle: any;
            sheetId: any;
            sheetName: any;
            tableId: any;
            rangeId: any;
            rangeName: any;
            range: any;
            visibility: any;
            label: string;
            searchAliases: string;
            insertText: string;
            countSnippet: string;
            detail: string;
        })[];
        links: any[];
        media: {
            kind: string;
            id: string;
            title: string;
            url: string;
            category: string;
            tags: any;
            label: string;
            detail: string;
        }[];
    };
    getMedia(): {
        items: {
            kind: string;
            id: string;
            title: string;
            url: string;
            category: string;
            tags: any;
            label: string;
            detail: string;
        }[];
    };
    evalExpr(expr: any, { queryDocs }?: {
        queryDocs?: never[] | undefined;
    }): {
        display?: undefined;
        error?: undefined;
        blocked?: undefined;
        value?: undefined;
        matched: boolean;
        ok: boolean;
        rawResult?: undefined;
    } | {
        error?: undefined;
        blocked?: undefined;
        matched: boolean;
        ok: boolean;
        rawResult: any;
        value: any;
        display: string;
    } | {
        value?: undefined;
        rawResult?: undefined;
        matched: boolean;
        ok: boolean;
        blocked: boolean;
        error: any;
        display: string;
    } | {
        blocked?: undefined;
        value?: undefined;
        rawResult?: undefined;
        matched: boolean;
        ok: boolean;
        error: any;
        display: any;
    };
    resolveText(text: any, { queryDocs }?: {
        queryDocs?: never[] | undefined;
    }): {
        text: string;
        refs: {
            raw: string;
            display: any;
            value: any;
            blocked: boolean;
            error: any;
        }[];
    };
};
/** Skapar en färdig mockad Graph-provider med svenska exempelpersoner, kontor och konstanter. */
export declare function createMockGraphProvider(overrides?: {}): {
    getCatalog({ queryDocs }?: {
        queryDocs?: never[] | undefined;
    }): {
        constants: ({
            kind: string;
            id: string;
            key: string;
            value: any;
            unit: string;
            visibility: string;
            builtin: boolean;
            label: string;
            insertText: string;
            formulaToken: string;
            detail: string;
        } | {
            kind: string;
            id: any;
            key: any;
            value: any;
            unit: any;
            labelText: any;
            category: any;
            sourceNote: any;
            visibility: any;
            label: string;
            insertText: string;
            formulaToken: string;
            detail: string;
        })[];
        entra: ({
            kind: string;
            id: any;
            handle: string;
            displayName: string;
            office: string;
            mail: string;
            jobTitle: string;
            visibility: string;
            label: string;
            insertText: string;
            formulaToken: string;
            detail: string;
        } | {
            handle?: undefined;
            displayName?: undefined;
            office?: undefined;
            mail?: undefined;
            jobTitle?: undefined;
            kind: string;
            id: string;
            visibility: string;
            label: string;
            insertText: string;
            formulaToken: string;
            detail: string;
        })[];
        streams: ({
            unit?: undefined;
            value?: undefined;
            kind: string;
            id: string;
            streamId: string;
            slug: string;
            field: string;
            isTable: boolean;
            scope: any;
            visibility: any;
            status: any;
            cachedAt: any;
            title: string;
            label: string;
            insertText: string;
            formulaToken: string;
            countSnippet: string;
            detail: string;
            labelText?: undefined;
        } | {
            isTable?: undefined;
            countSnippet?: undefined;
            kind: string;
            id: string;
            streamId: string;
            slug: string;
            field: string;
            value: any;
            unit: any;
            scope: any;
            visibility: any;
            status: any;
            cachedAt: any;
            title: string;
            label: string;
            insertText: string;
            formulaToken: string;
            detail: string;
            labelText?: undefined;
        } | {
            isTable?: undefined;
            countSnippet?: undefined;
            kind: string;
            id: string;
            streamId: string;
            slug: string;
            field: string;
            value: any;
            unit: any;
            scope: any;
            visibility: any;
            status: any;
            cachedAt: any;
            title: string;
            labelText: any;
            label: string;
            insertText: string;
            formulaToken: string;
            detail: string;
        })[];
        messages: any[];
        ranges: ({
            kind: string;
            sourceKind: string;
            isSingleCell: boolean;
            isTable: boolean;
            docId: any;
            docTitle: any;
            sheetId: any;
            sheetName: any;
            rangeId: any;
            rangeName: any;
            range: any;
            visibility: any;
            label: string;
            searchAliases: string;
            insertText: string;
            countSnippet: string;
            detail: string;
            tableId?: undefined;
        } | {
            kind: string;
            sourceKind: string;
            isSingleCell: boolean;
            isTable: boolean;
            docId: any;
            docTitle: any;
            sheetId: any;
            sheetName: any;
            tableId: any;
            rangeId: any;
            rangeName: any;
            range: any;
            visibility: any;
            label: string;
            searchAliases: string;
            insertText: string;
            countSnippet: string;
            detail: string;
        })[];
        links: any[];
        media: {
            kind: string;
            id: string;
            title: string;
            url: string;
            category: string;
            tags: any;
            label: string;
            detail: string;
        }[];
    };
    getMedia(): {
        items: {
            kind: string;
            id: string;
            title: string;
            url: string;
            category: string;
            tags: any;
            label: string;
            detail: string;
        }[];
    };
    evalExpr(expr: any, { queryDocs }?: {
        queryDocs?: never[] | undefined;
    }): {
        display?: undefined;
        error?: undefined;
        blocked?: undefined;
        value?: undefined;
        matched: boolean;
        ok: boolean;
        rawResult?: undefined;
    } | {
        error?: undefined;
        blocked?: undefined;
        matched: boolean;
        ok: boolean;
        rawResult: any;
        value: any;
        display: string;
    } | {
        value?: undefined;
        rawResult?: undefined;
        matched: boolean;
        ok: boolean;
        blocked: boolean;
        error: any;
        display: string;
    } | {
        blocked?: undefined;
        value?: undefined;
        rawResult?: undefined;
        matched: boolean;
        ok: boolean;
        error: any;
        display: any;
    };
    resolveText(text: any, { queryDocs }?: {
        queryDocs?: never[] | undefined;
    }): {
        text: string;
        refs: {
            raw: string;
            display: any;
            value: any;
            blocked: boolean;
            error: any;
        }[];
    };
};
/** Returnerar isolerade Consid | Sample-poster (aldrig blandade med kontorets äkta @konst.*). */
export declare function getSampleCatalogEntries(seed?: string): {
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
/** Hämtar sökbar Graph-katalog (via registrerad provider, `/api/graph/catalog` eller mock-fallback). */
export declare function fetchGraphCatalog({ server, getHeaders, queryDocs, force }?: {
    force?: boolean | undefined;
    getHeaders?: null | undefined;
    queryDocs?: never[] | undefined;
    server?: string | undefined;
}): Promise<{
    constants: any;
    ranges: any[];
    entra: any;
    streams: any;
    messages: any;
    links: any[];
    media: any;
    samples: any;
}>;
/** Utvärderar ett Graph-uttryck via registrerad provider, `/api/graph/eval` eller mock-fallback. */
export declare function evalGraphExpression(expr: any, { server, getHeaders, queryDocs }?: {
    getHeaders?: null | undefined;
    queryDocs?: never[] | undefined;
    server?: string | undefined;
}): Promise<any>;
/** Hämtar kontorets Bildbank-objekt från Graph-provider eller `/api/workspace/media`. */
export declare function fetchMediaCatalog({ server, getHeaders }?: {
    getHeaders?: null | undefined;
    server?: string | undefined;
}): Promise<{
    items: any;
}>;
