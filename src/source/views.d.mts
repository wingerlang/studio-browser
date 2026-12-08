export declare const SOURCE_VIEW_MODES: string[];
/** Skapar en normaliserad Source-vy. */
export declare function makeSourceView(raw?: {}, fallbackId?: string): {
    id: any;
    name: string;
    layout: any;
    sort: any;
    limit: number;
    filter: {
        status: any;
        visibility: any;
        category: string;
        kind: any;
        tags: string[];
        search: string;
        starred: boolean;
    };
};
/** Returnerar standardvyerna för ett nytt Source-dokument. */
export declare function defaultViews(): {
    id: any;
    name: string;
    layout: any;
    sort: any;
    limit: number;
    filter: {
        status: any;
        visibility: any;
        category: string;
        kind: any;
        tags: string[];
        search: string;
        starred: boolean;
    };
}[];
/** Skapar normaliserad connector-konfiguration. */
export declare function makeConnectorConfig(raw?: {}, fallbackId?: string): {
    id: any;
    kind: any;
    label: string;
    path: string;
    category: string;
    enabled: boolean;
    lastSyncedAt: number | null;
};
/** Filtrerar och sorterar ett redan säkerhetsprojicerat Source-dokument enligt en vy. */
export declare function filterAndSortSourceObjects(projected: any, viewIdOrFilter?: string, limit?: null): {
    view: any;
    items: any[];
    total: number;
};
/** Bygger initiala objekt och regler för inbyggda Source-mallar. */
export declare function seedSourceTemplate(template: any, createdAt: any, makeObj: any): {
    objects: {
        obj_org_1: any;
    };
    rules: {
        id: any;
        name: string;
        enabled: boolean;
        mode: any;
        dsl?: any;
        parsedWhen?: (import("../types/core.mjs").FacilitateCondition & {
            filter?: ReturnType<typeof import("../core/dslGrammar.mjs").parseDslFilter>;
            widget?: string;
        }) | undefined;
        match: {
            kind: any;
            titleContains: string;
            tag: string;
            senderContains: string;
            folderContains: string;
            fieldKey: string;
            fieldContains: string;
        };
        set: {
            category: string;
            addTags: string[];
            status: any;
            visibility: any;
            boundConceptId: any;
        };
    }[];
};
