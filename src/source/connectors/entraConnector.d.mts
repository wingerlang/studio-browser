export declare const ENTRA_SOURCE_ID = "src_entra";
export declare const ENTRA_BLOCKED_LABEL = "\uD83D\uDD12 Intern data";
/**
 * Normaliserar en Entra/Graph-användare till ett Source-objekt (`kind: 'person'`, `visibility: 'org'`).
 */
export declare function normalizeEntraUser(raw: any, { sourceId, connectorId, now }?: {
    connectorId?: string | undefined;
    now?: number | undefined;
    sourceId?: string | undefined;
}): {
    id: string;
    kind: string;
    title: string;
    summary: string;
    body: string;
    category: string;
    tags: string[];
    fields: {
        displayName: string;
        handle: string;
        aliases: string;
        mail: string;
        email: string;
        upn: string;
        jobTitle: string;
        role: string;
        department: string;
        team: string;
        office: string;
        manager: any;
        kc: string;
        cs: string;
        roles: string;
        accountEnabled: boolean;
    };
    status: string;
    visibility: string;
    sourceRef: {
        sourceId: string;
        connectorId: string;
        externalId: string;
        fingerprint: string;
        syncedAt: number;
    };
} | null;
/**
 * Konverterar en lista av Entra-användare (inkl. `@removed` delta-tombstones) till source-operationer.
 */
export declare function buildEntraDeltaOps(payload: any, { sourceId, connectorId, currentState, now }?: {
    connectorId?: string | undefined;
    currentState?: null | undefined;
    now?: number | undefined;
    sourceId?: string | undefined;
}): {
    ops: ({
        type: string;
        objects: {
            id: string;
            kind: string;
            title: string;
            summary: string;
            body: string;
            category: string;
            tags: string[];
            fields: {
                displayName: string;
                handle: string;
                aliases: string;
                mail: string;
                email: string;
                upn: string;
                jobTitle: string;
                role: string;
                department: string;
                team: string;
                office: string;
                manager: any;
                kc: string;
                cs: string;
                roles: string;
                accountEnabled: boolean;
            };
            status: string;
            visibility: string;
            sourceRef: {
                sourceId: string;
                connectorId: string;
                externalId: string;
                fingerprint: string;
                syncedAt: number;
            };
        }[];
        ids?: undefined;
    } | {
        objects?: undefined;
        type: string;
        ids: any[];
    })[];
    upserted: number;
    removed: number;
    deltaLink: string;
};
/**
 * Skapar ett tomt Entra System-Source-dokument (`src_entra`) med org-skydd.
 */
export declare function createEntraSourceState({ id, title, now }?: {
    id?: string | undefined;
    now?: number | undefined;
    title?: string | undefined;
}): {
    kind: string;
    id: string;
    title: string;
    starred: boolean;
    createdAt: number;
    seq: number;
    theme: string;
    surface: string;
    objects: {
        obj_org_1: {
            id: any;
            kind: any;
            title: string;
            summary: string;
            body: string;
            category: string;
            tags: string[];
            fields: {};
            media: ({
                blobId: any;
                url: string;
                thumbUrl: string;
                mime: string;
                filename: string;
                width: number | null;
                height: number | null;
            } | null)[];
            parentId: any;
            status: any;
            visibility: any;
            starred: boolean;
            manualCurated: boolean;
            sourceRef: {
                sourceId: string;
                connectorId: string;
                externalId: string;
                fingerprint: string;
                syncedAt: number;
            } | null;
            createdAt: number;
            updatedAt: number;
            createdBy: string;
        };
    };
    rules: {
        id: any;
        name: string;
        enabled: boolean;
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
        };
    }[];
    views: {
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
    connectors: never[];
    activeViewId: string;
    connector: {
        kind: string;
        system: boolean;
        deltaLink: string;
    };
};
/**
 * Synkar ett Entra-delta eller full katalog mot ett befintligt Source-tillstånd.
 */
export declare function syncEntraDelta(currentState: any, payload: any, { actor, now }?: {
    actor?: {
        id: string;
        name: string;
        role: string;
    } | undefined;
    now?: number | undefined;
}): any;
/** Extraherar aktiva personer ur ett `src_entra`-tillstånd. */
export declare function listEntraPeople(entraState: any): {
    id: any;
    displayName: string;
    handle: string;
    aliases: string[];
    email: string;
    upn: string;
    jobTitle: string;
    department: string;
    team: string;
    office: string;
    manager: string;
    kc: string;
    cs: string;
    roles: string[];
}[];
/**
 * Traverserar och löser upp en Entra-referens som `@offices`, `@offices.Malmö.people`,
 * `@Roger.KC` eller `@Roger.team`. Alltid spärrad för QR-gäster (`🔒 Intern data`).
 */
export declare function queryEntraTraversal(entraState: any, pathExpr: any, { actor, entraId }?: {
    actor?: null | undefined;
    entraId?: string | undefined;
}): {
    ok: boolean;
    __table: boolean;
    __range: boolean;
    __entra: boolean;
    docId: any;
    rangeId: any;
    rows: any;
    cols: number;
    headers: string[];
    tableRows: any;
    objects: any;
    matrix: any;
    values: any;
} | {
    ok: boolean;
    error: string;
    kind?: undefined;
    person?: undefined;
    docId?: undefined;
    value?: undefined;
    display?: undefined;
} | {
    error?: undefined;
    ok: boolean;
    kind: string;
    docId: any;
    person: any;
    value: any;
    display: any;
} | {
    error?: undefined;
    kind?: undefined;
    person?: undefined;
    ok: boolean;
    docId: any;
    value: any;
    display: any;
} | {
    ok: boolean;
    blocked: boolean;
    error: string;
    display: string;
};
/**
 * Bygger sökbara `@person` och `@offices`-förslag för grafkatalogen (aldrig för QR-gäster).
 */
export declare function buildEntraCatalogEntries(entraState: any, { actor }?: {
    actor?: null | undefined;
}): ({
    kind: string;
    id: any;
    handle: string;
    displayName: string;
    office: string;
    visibility: string;
    label: string;
    insertText: string;
    formulaToken: string;
    detail: string;
} | {
    handle?: undefined;
    displayName?: undefined;
    office?: undefined;
    kind: string;
    id: string;
    visibility: string;
    label: string;
    insertText: string;
    formulaToken: string;
    detail: string;
})[];
