export type DecisionItem = import('../types/core.d.mts').DecisionItem;
export type DecisionSignature = import('../types/core.d.mts').DecisionSignature;
export type DecisionStatus = import('../types/core.d.mts').DecisionStatus;
export type ItemMeta = import('../types/core.d.mts').ItemMeta;
export type DecisionPartition = import('../types/core.d.mts').MessageVisibilityPartition;
export type PrincipalIdentity = import('../types/core.d.mts').PrincipalIdentity;
/** @typedef {import('../types/core.d.mts').DecisionItem} DecisionItem */
/** @typedef {import('../types/core.d.mts').DecisionSignature} DecisionSignature */
/** @typedef {import('../types/core.d.mts').DecisionStatus} DecisionStatus */
/** @typedef {import('../types/core.d.mts').ItemMeta} ItemMeta */
/** @typedef {import('../types/core.d.mts').MessageVisibilityPartition} DecisionPartition */
/** @typedef {import('../types/core.d.mts').PrincipalIdentity} PrincipalIdentity */
export declare const DECISION_STATUSES: readonly string[];
/** Tolkar kompakt beslutssyntax (`{{beslut:Vi kör alternativ B !@Eva}}` eller `{{decision:...}}`). @param {string} rawText */
export declare function parseDecisionSyntax(rawText: string): {
    title: string;
    ownerId: string | null;
    status: import("../types/core.d.mts").DecisionStatus;
    tags: string[];
};
/**
 * Normaliserar ett `DecisionItem` (kompatibelt med `buildDecisionFromMessage`).
 * @param {Record<string, unknown>} input
 * @param {{ fallbackId?: string, actorId?: string, now?: number | string }} [opts]
 * @returns {DecisionItem}
 */
export declare function normalizeDecisionItem(input: Record<string, unknown>, { fallbackId, actorId, now }?: {
    fallbackId?: string;
    actorId?: string;
    now?: number | string;
}): DecisionItem;
/** Skapar en behållare för förstklassiga `DecisionItem`-poster. @param {Array<Record<string, unknown>>} [initialDecisions] */
export declare function createDecisionStore(initialDecisions?: Array<Record<string, unknown>>): {
    decisions: Map<string, DecisionItem>;
    seq: number;
};
/** Skapar och lagrar ett nytt `DecisionItem`. @param {ReturnType<typeof createDecisionStore>} store @param {Record<string, unknown>} input @param {{ actorId?: string, now?: number | string }} [opts] @returns {DecisionItem} */
export declare function createDecision(store: ReturnType<typeof createDecisionStore>, input: Record<string, unknown>, { actorId, now }?: {
    actorId?: string;
    now?: number | string;
}): DecisionItem;
/** Uppdaterar fält på ett befintligt `DecisionItem` och stegar `provenance`. @param {ReturnType<typeof createDecisionStore>} store @param {string} decisionId @param {Record<string, unknown>} patch @param {{ actor?: Partial<PrincipalIdentity> | null, now?: number | string, directory?: unknown }} [opts] */
export declare function updateDecision(store: ReturnType<typeof createDecisionStore>, decisionId: string, patch: Record<string, unknown>, { actor, now, directory }?: {
    actor?: Partial<PrincipalIdentity> | null;
    now?: number | string;
    directory?: unknown;
}): import("../types/core.d.mts").DecisionItem;
/** Signerar ett beslut och befordrar det valfritt från `proposed`/`revisited` till `decided`. @param {ReturnType<typeof createDecisionStore>} store @param {string} decisionId @param {Partial<PrincipalIdentity>} actor @param {{ note?: string, promoteIfProposed?: boolean, now?: number | string, directory?: unknown }} [opts] */
export declare function signDecision(store: ReturnType<typeof createDecisionStore>, decisionId: string, actor: Partial<PrincipalIdentity>, { note, promoteIfProposed, now, directory }?: {
    note?: string;
    promoteIfProposed?: boolean;
    now?: number | string;
    directory?: unknown;
}): import("../types/core.d.mts").DecisionItem;
/** Befordrar ett beslut till `decided` (eller angiven giltig status). @param {ReturnType<typeof createDecisionStore>} store @param {string} decisionId @param {Partial<PrincipalIdentity>} actor @param {{ nextStatus?: DecisionStatus, reason?: string, now?: number | string, directory?: unknown }} [opts] */
export declare function promoteDecision(store: ReturnType<typeof createDecisionStore>, decisionId: string, actor: Partial<PrincipalIdentity>, { nextStatus, reason, now, directory }?: {
    nextStatus?: DecisionStatus;
    reason?: string;
    now?: number | string;
    directory?: unknown;
}): import("../types/core.d.mts").DecisionItem;
/** Markerar ett beslut för omprövning (`revisited`). @param {ReturnType<typeof createDecisionStore>} store @param {string} decisionId @param {Partial<PrincipalIdentity>} actor @param {{ reason?: string, ownerId?: string, now?: number | string, directory?: unknown }} [opts] */
export declare function revisitDecision(store: ReturnType<typeof createDecisionStore>, decisionId: string, actor: Partial<PrincipalIdentity>, { reason, ownerId, now, directory }?: {
    reason?: string;
    ownerId?: string;
    now?: number | string;
    directory?: unknown;
}): import("../types/core.d.mts").DecisionItem;
/** Tillämpar en universell `meta:*`-operation på ett `DecisionItem` och stegar `provenance`. @param {ReturnType<typeof createDecisionStore>} store @param {string} decisionId @param {{ type: string } & Record<string, unknown>} op @param {Partial<PrincipalIdentity> | null | undefined} actor @param {number} [at] */
export declare function applyDecisionMetaOp(store: ReturnType<typeof createDecisionStore>, decisionId: string, op: {
    type: string;
} & Record<string, unknown>, actor: Partial<PrincipalIdentity> | null | undefined, at?: number): {
    changed?: undefined;
    ok: boolean;
    error: string;
    decision?: undefined;
} | {
    error?: undefined;
    ok: boolean;
    decision: import("../types/core.d.mts").DecisionItem;
    changed: boolean;
};
/** Zero-Leak-projektion av ett `DecisionItem` för `viewerId` (inkl. `showVotes === false`-maskering). @param {DecisionItem} decision @param {string} viewerId @param {{ graph?: unknown, directory?: unknown, labelRegistry?: unknown, audienceView?: boolean, anonymous?: boolean, showVotes?: boolean }} [opts] */
export declare function projectDecisionForPrincipal(decision: DecisionItem, viewerId: string, { graph, directory, labelRegistry, audienceView, anonymous, showVotes }?: {
    graph?: unknown;
    directory?: unknown;
    labelRegistry?: unknown;
    audienceView?: boolean;
    anonymous?: boolean;
    showVotes?: boolean;
}): import("../types/core.d.mts").DecisionItem | {
    id: string;
    kind: string;
    redacted: boolean;
    labelHint: any;
    meta?: undefined;
} | null;
/** Listar synliga beslut för `viewerId` under strikt Zero-Leak-filtrering (0 count-leak). @param {ReturnType<typeof createDecisionStore>} store @param {string} viewerId */
export declare function listDecisionsForPrincipal(store: ReturnType<typeof createDecisionStore>, viewerId: string, { graph, directory, labelRegistry, audienceView, anonymous, showVotes, status, conceptNodeId, ownerId, includeRedacted }?: {
    anonymous?: boolean | undefined;
    audienceView?: boolean | undefined;
    conceptNodeId?: null | undefined;
    directory?: null | undefined;
    graph?: null | undefined;
    includeRedacted?: boolean | undefined;
    labelRegistry?: null | undefined;
    ownerId?: null | undefined;
    showVotes?: boolean | undefined;
    status?: null | undefined;
}): (import("../types/core.d.mts").DecisionItem | {
    id: string;
    kind: string;
    redacted: boolean;
    labelHint: any;
    meta?: undefined;
})[];
/** Konverterar ett `DecisionItem` till ett `Source`-kompatibelt `kind: 'decision'`-objekt. @param {DecisionItem} decision */
export declare function toSourceDecisionObject(decision: DecisionItem): {
    id: string;
    kind: string;
    title: string;
    summary: string;
    body: string;
    category: string;
    tags: string[];
    fields: {
        status: import("../types/core.d.mts").DecisionStatus;
        ownerId?: string | undefined;
        decidedAt?: string | undefined;
        signatures: number;
    };
    visibility: string;
    visibilityPartition: import("../types/core.d.mts").MessageVisibilityPartition;
    ownerPrincipalId: string | null;
    boundConceptId: string | null;
    meta?: import("../types/core.d.mts").ItemMeta | undefined;
};
