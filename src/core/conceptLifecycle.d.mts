import { getNode } from './node.mjs';
export { createAttachmentFacet, listConceptAttachments, normalizeAttachmentMeta, syncSourceAttachmentsToConcept } from './conceptAttachments.mjs';
export declare const CONCEPT_LIFECYCLE_STATUSES: readonly string[];
export declare const CONCEPT_LIFECYCLE_LABELS: Readonly<{
    draft: "Utkast";
    active: "Gällande";
    superseded: "Historik";
    archived: "Arkiverad";
}>;
export declare const UNBOUND_DRAFT_LABEL = "L\u00F6st utkast";
/** @param {unknown} raw @param {{ fallback?: 'draft' | 'active' | 'superseded' | 'archived' }} [opts] */
export declare function normalizeLifecycleStatus(raw: unknown, { fallback }?: {
    fallback?: 'draft' | 'active' | 'superseded' | 'archived';
}): 'draft' | 'active' | 'superseded' | 'archived';
/** @param {Record<string, any> | null | undefined} node */
export declare function isUnboundNode(node: Record<string, any> | null | undefined): boolean;
/** @param {Record<string, any> | string | null | undefined} input */
export declare function getLifecycleBadge(input: Record<string, any> | string | null | undefined): {
    status: "active" | "archived" | "draft" | "superseded";
    label: "Arkiverad" | "Gällande" | "Historik" | "Utkast";
    tone: string;
    unbound: boolean;
    unboundLabel: string;
};
/** @param {Parameters<typeof getNode>[0]} graph @param {Record<string, any> | null | undefined} node */
export declare function resolveConceptSeriesId(graph: Parameters<typeof getNode>[0], node: Record<string, any> | null | undefined): any;
/** @param {Record<string, any> | null | undefined} node */
export declare function readPromotionStamp(node: Record<string, any> | null | undefined): {
    promotedAt: number;
    opId: string;
    actorId: string;
    nodeId: string;
};
/** Deterministisk jämförare för `(promotedAt, opId, actorId)` (och `nodeId` som sista utväg). */
export declare function comparePromotionStamp(a: any, b: any): -1 | 0 | 1;
/** @param {Parameters<typeof getNode>[0]} graph @param {string} conceptSeriesId */
export declare function listSeriesInstances(graph: Parameters<typeof getNode>[0], conceptSeriesId: string, { includeArchived }?: {
    includeArchived?: boolean | undefined;
}): any[];
/** @param {Parameters<typeof getNode>[0]} graph @param {string} conceptSeriesId */
export declare function getActiveConceptInstance(graph: Parameters<typeof getNode>[0], conceptSeriesId: string): any;
/** Säkerställer invariant `activeCount <= 1` inom en konceptserie genom att flytta förlorare till `superseded`. */
export declare function reconcileSeriesActive(graph: any, conceptSeriesId: any, { actorId, now, changeSetId }?: {
    actorId?: string | undefined;
    changeSetId?: null | undefined;
    now?: number | undefined;
}): {
    activeNode: any;
    supersededNodes: any[];
    activeCount: number;
};
/**
 * Atomiskt skifte till `active` ("Gällande") med exakt en aktiv instans per `conceptSeriesId`
 * och deterministisk tie-break `(promotedAt, opId, actorId)`.
 * @param {Parameters<typeof getNode>[0]} graph
 * @param {string} instanceNodeId
 * @param {Record<string, any>} [opts]
 */
export declare function promoteToActive(graph: Parameters<typeof getNode>[0], instanceNodeId: string, { actorId, now, opId, promotedAt, conceptSeriesId, changeSetId, enforceAccess, directory, labelRegistry }?: Record<string, any>): {
    ok: boolean;
    won: boolean;
    conceptSeriesId: string;
    activeNode: any;
    promotedNode: any;
    supersededNodes: any[];
    activeCount: number;
};
/** Skapar ett friktionsfritt "Löst utkast" (`unbound: true`) utan krav på koncept- eller mappval. */
export declare function createUnboundDraft(graph: any, { id, appType, title, doc, tags, collectionIds, security, actorId, now, partitionStore }?: {
    actorId?: string | undefined;
    appType?: string | undefined;
    collectionIds?: never[] | undefined;
    doc?: null | undefined;
    id?: undefined;
    now?: number | undefined;
    partitionStore?: null | undefined;
    security?: undefined;
    tags?: never[] | undefined;
    title?: string | undefined;
}): any;
/** 1-klicks bindning av ett löst utkast (`unbound: true`) till ett Koncept ("Fäst på Koncept…"). */
export declare function bindToConcept(graph: any, draftNodeId: any, conceptNodeId: any, { actorId, now, lifecycleStatus, changeSetId, enforceAccess, directory, labelRegistry }?: {
    actorId?: string | undefined;
    changeSetId?: null | undefined;
    directory?: null | undefined;
    enforceAccess?: boolean | undefined;
    labelRegistry?: null | undefined;
    lifecycleStatus?: null | undefined;
    now?: number | undefined;
}): {
    ok: boolean;
    node: any;
    conceptNode: any;
    unbound: boolean;
};
/** Listar lösa utkast med Zero-Leak-filtrering när `principalId` anges. */
export declare function listUnboundDrafts(graph: any, { principalId, directory, labelRegistry, partitionStore, appType, includeArchived, includeRedacted }?: {
    appType?: null | undefined;
    directory?: null | undefined;
    includeArchived?: boolean | undefined;
    includeRedacted?: boolean | undefined;
    labelRegistry?: null | undefined;
    partitionStore?: null | undefined;
    principalId?: null | undefined;
}): any[];
/** Projicerar ett Koncepts livscykel, serietillhörighet, löst-status och bilagor med Zero-Leak-skydd. */
export declare function projectConceptLifecycleForPrincipal(graph: any, conceptNodeId: any, principalId: any, { directory, labelRegistry, partitionStore }?: {
    directory?: null | undefined;
    labelRegistry?: null | undefined;
    partitionStore?: null | undefined;
}): {
    title?: undefined;
    id: any;
    kind: any;
    appType: any;
    redacted: boolean;
    labelHint: any;
    parentId?: undefined;
    collectionIds?: undefined;
    tags?: undefined;
    properties?: undefined;
    payload?: undefined;
    provenance?: undefined;
    securitySummary?: undefined;
} | {
    labelHint?: undefined;
    id: any;
    kind: any;
    appType: any;
    parentId: any;
    collectionIds: any[];
    tags: any[];
    title: any;
    properties: any;
    payload: any;
    provenance: any;
    securitySummary: {
        labels: any[];
        declassifiedAggregate: boolean;
    };
    redacted: boolean;
} | {
    title?: undefined;
    id: any;
    kind: any;
    appType: any;
    redacted: boolean;
    labelHint: any;
    parentId?: undefined;
    collectionIds?: undefined;
    tags?: undefined;
    properties?: undefined;
    payload?: undefined;
    provenance?: undefined;
    securitySummary?: undefined;
    conceptSeriesId: any;
    lifecycleStatus: "active" | "archived" | "draft" | "superseded";
    lifecycleLabel: "Arkiverad" | "Gällande" | "Historik" | "Utkast";
    unbound: boolean;
    unboundLabel: string;
    ancestors: {
        id: any;
        kind: any;
        title: any;
    }[];
    attachments: ({
        title?: undefined;
        id: any;
        redacted: boolean;
        labelHint: any;
        attachment?: undefined;
        visibilityPartition?: undefined;
        sourceObjectId?: undefined;
        provenance?: undefined;
    } | {
        id: any;
        redacted: boolean;
        title: any;
        attachment: any;
        visibilityPartition: any;
        sourceObjectId: any;
        provenance: any;
        labelHint?: undefined;
    })[];
} | {
    labelHint?: undefined;
    id: any;
    kind: any;
    appType: any;
    parentId: any;
    collectionIds: any[];
    tags: any[];
    title: any;
    properties: any;
    payload: any;
    provenance: any;
    securitySummary: {
        labels: any[];
        declassifiedAggregate: boolean;
    };
    redacted: boolean;
    conceptSeriesId: any;
    lifecycleStatus: "active" | "archived" | "draft" | "superseded";
    lifecycleLabel: "Arkiverad" | "Gällande" | "Historik" | "Utkast";
    unbound: boolean;
    unboundLabel: string;
    ancestors: {
        id: any;
        kind: any;
        title: any;
    }[];
    attachments: ({
        title?: undefined;
        id: any;
        redacted: boolean;
        labelHint: any;
        attachment?: undefined;
        visibilityPartition?: undefined;
        sourceObjectId?: undefined;
        provenance?: undefined;
    } | {
        id: any;
        redacted: boolean;
        title: any;
        attachment: any;
        visibilityPartition: any;
        sourceObjectId: any;
        provenance: any;
        labelHint?: undefined;
    })[];
} | null;
/** Skapar lättviktsmetadata för en Studio-flik (`unbound: true` by default tills fliken fästs på ett Koncept). */
export declare function createStudioTabLifecycleMeta({ tabId, tool, roomId, title, boundConceptId, lifecycleStatus, actorId, now }: {
    actorId?: string | undefined;
    boundConceptId?: null | undefined;
    lifecycleStatus?: string | undefined;
    now?: number | undefined;
    roomId?: string | undefined;
    tabId: any;
    title?: string | undefined;
    tool?: string | undefined;
}): {
    tabId: string;
    tool: string;
    roomId: string;
    title: string;
    unbound: boolean;
    boundConceptId: string | null;
    lifecycleStatus: "active" | "archived" | "draft" | "superseded";
    updatedAt: number;
    updatedBy: string;
    provenance: {
        createdBy: string;
        createdAt: string;
        updatedBy: string;
        updatedAt: string;
        revisionId: string;
        changeSetId: string | null;
        clonedFromNodeId: string | null;
    };
};
