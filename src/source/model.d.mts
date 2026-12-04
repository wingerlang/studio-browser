export declare const SOURCE_OBJECT_KINDS: string[];
export declare const SOURCE_STATUSES: string[];
export declare const SOURCE_VISIBILITIES: string[];
export declare const SOURCE_VIEW_MODES: string[];
export declare function makeSourceObject(raw?: {}, fallbackId?: string, now?: number): {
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
export declare function makeSourceRule(raw?: {}, fallbackId?: string): {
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
};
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
export declare function createSourceState({ id, title, template, starred, createdAt }?: {
    createdAt?: number | undefined;
    id?: string | undefined;
    starred?: boolean | undefined;
    template?: string | undefined;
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
};
/** Applicerar deterministiska kategoriserings- och auto-godkännanderegler på ett objekt. */
export declare function applySourceRules(obj: any, rules?: any[], { force }?: {
    force?: boolean | undefined;
}): any;
export declare function isGuestSourceActor(actor: any): boolean;
/**
 * Strikt säkerhetsprojektion: anonyma QR-gäster ser ALDRIG opublicerade (inbox/archived/private)
 * eller intern-markerade (visibility === 'org') objekt — endast status === 'approved' && visibility === 'public-approved'.
 */
export declare function projectSourceState(state: any, actor: any): any;
/** Utvärdera en namngiven vy (eller ad-hoc filter) mot ett Source-dokument med valfri aktörsprojektion. */
export declare function evaluateSourceView(state: any, viewIdOrFilter?: string, { actor, limit }?: {
    actor?: null | undefined;
    limit?: null | undefined;
}): {
    view: any;
    items: any[];
    total: number;
};
export declare const SOURCE_OPS: {
    'source.title'(state: any, op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            meta: boolean;
        };
    };
    'source.star'(state: any, op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            meta: boolean;
        };
    };
    'source.upsert'(state: any, op: any, actor: any, at: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            objects: any[];
        };
    };
    'source.upsertBatch'(state: any, op: any, actor: any, at: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            objects: any[];
        };
    };
    'source.update'(state: any, op: any, actor: any, at: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            objects: any[];
        };
    };
    'source.approve'(state: any, op: any, actor: any, at: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            objects: any;
        };
    };
    'source.delete'(state: any, op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            objects: any;
        };
    };
    'rule.upsert'(state: any, op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            rules: boolean;
            objects: string[];
        };
    };
    'rule.delete'(state: any, op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            rules: boolean;
        };
    };
    'rule.runAll'(state: any, _op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            objects: string[];
        };
    };
    'view.upsert'(state: any, op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            views: boolean;
        };
    };
    'view.delete'(state: any, op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            views: boolean;
        };
    };
    'connector.upsert'(state: any, op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            meta: boolean;
        };
    };
    'connector.delete'(state: any, op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            meta: boolean;
        };
    };
};
export declare function applySourceOp(state: any, op: any, actor: any, at?: number): any;
export declare function applySourcePatch(state: any, patch: any): any;
