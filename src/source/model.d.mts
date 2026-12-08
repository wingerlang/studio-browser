import { acceptSourceRuleSuggestion, applySourceRules, makeSourceRule, partitionPrivateSourceObjects, rehydratePrivateSourceObjects, revertSourceRuleOnObject, saveSourceObjectPartitioned, wrapSourceObjectAsCoreNode } from './signalRules.mjs';
import { SOURCE_VIEW_MODES, makeSourceView } from './views.mjs';
export { SOURCE_VIEW_MODES, acceptSourceRuleSuggestion, applySourceRules, makeSourceRule, makeSourceView, partitionPrivateSourceObjects, rehydratePrivateSourceObjects, revertSourceRuleOnObject, saveSourceObjectPartitioned, wrapSourceObjectAsCoreNode };
export declare const SOURCE_OBJECT_KINDS: string[];
export declare const SOURCE_STATUSES: string[];
export declare const SOURCE_VISIBILITIES: string[];
export declare const SOURCE_VISIBILITY_PARTITIONS: string[];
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
    visibilityPartition: any;
    ownerPrincipalId: string | null;
    occurredAt: number | null;
    boundConceptId: any;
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
    appliedByRuleId?: any;
    appliedByRuleIds?: any;
    ruleSnapshots?: any;
    ruleSuggestions?: any;
    dismissedRuleIds?: any;
    meta?: import("../types/core.mjs").ItemMeta | undefined;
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
export declare function isGuestSourceActor(actor: any): boolean;
/**
 * Strikt säkerhetsprojektion:
 * - Anonyma QR-gäster ser ALDRIG opublicerade, org-interna eller `private`-partitionerade objekt.
 * - I `audienceView: true` döljs alltid all `visibilityPartition === 'private'`-data (0 bytes).
 * - För autentiserade aktörer filtreras andras `private`-partitionerade objekt med satt `ownerPrincipalId` bort.
 * - `itemMeta` projiceras via `projectItemMeta` med `showVotes`-skydd och kommentarsynlighet.
 */
export declare function projectSourceState(state: any, actor: any, opts?: {}): any;
/** Utvärdera en namngiven vy (eller ad-hoc filter) mot ett Source-dokument med valfri aktörsprojektion. */
export declare function evaluateSourceView(state: any, viewIdOrFilter?: string, { actor, limit, audienceView, showVotes, anonymous }?: {
    actor?: null | undefined;
    anonymous?: undefined;
    audienceView?: boolean | undefined;
    limit?: null | undefined;
    showVotes?: undefined;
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
        obj: any;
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
        obj: any;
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
    'rule.runAll'(state: any, op: any, actor: any, at: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            objects: string[];
        };
    };
    'rule:accept'(state: any, op: any, actor: any, at: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            objects: string[];
        };
    };
    'rule.accept'(state: any, op: any, actor: any, at: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            objects: string[];
        };
    };
    'rule:revert'(state: any, op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            objects: string[];
        };
    };
    'rule.revert'(state: any, op: any, actor: any): {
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
