export declare const NODE_KINDS: readonly string[];
export declare const REF_MODES: readonly string[];
export declare const DENY_MODES: readonly string[];
export declare const EXTERNAL_SYNC_MODES: readonly string[];
/**
 * Normaliserar en `ExternalBinding` (Outlook-kalender, Entra, Tidig, ekonomi m.fl.).
 * @param {Record<string, any>} raw
 */
export declare function normalizeExternalBinding(raw: Record<string, any>): any;
/**
 * Skapar och normaliserar en universell Concept-nod.
 * @param {Record<string, any>} input
 * @param {{ actorId?: string, now?: number | string, idGenerator?: () => string, changeSetId?: string | null }} [opts]
 */
export declare function createNode(input: Record<string, any>, { actorId, now, idGenerator }?: {
    actorId?: string;
    now?: number | string;
    idGenerator?: () => string;
    changeSetId?: string | null;
}): any;
/**
 * Skapar en grafcontainer för Concept-noder med förälder->barn-index.
 * @param {Record<string, any>[]} [initialNodes]
 * @param {{ actorId?: string, now?: number | string }} [opts]
 */
export declare function createNodeGraph(initialNodes?: Record<string, any>[], opts?: {
    actorId?: string;
    now?: number | string;
}): {
    nodes: Map<any, any>;
    childrenByParent: Map<any, any>;
};
/**
 * Kontrollerar om `newParentId` skulle skapa en cykel i förälderträdet under `nodeId`.
 * @param {ReturnType<typeof createNodeGraph>} graph
 * @param {string} nodeId
 * @param {string | null} newParentId
 */
export declare function wouldCreateParentCycle(graph: ReturnType<typeof createNodeGraph>, nodeId: string, newParentId: string | null): boolean;
/**
 * Lägger till en ny nod i grafen (med duplikat- och cykelskydd).
 * @param {ReturnType<typeof createNodeGraph>} graph
 * @param {Record<string, any>} nodeInput
 * @param {{ actorId?: string, now?: number | string, idGenerator?: () => string, changeSetId?: string | null }} [opts]
 */
export declare function addNode(graph: ReturnType<typeof createNodeGraph>, nodeInput: Record<string, any>, opts?: {
    actorId?: string;
    now?: number | string;
    idGenerator?: () => string;
    changeSetId?: string | null;
}): any;
/** @param {ReturnType<typeof createNodeGraph>} graph @param {string} id */
export declare function getNode(graph: ReturnType<typeof createNodeGraph>, id: string): any;
/**
 * Uppdaterar en befintlig nod; bevarar okända fält i både noden och `properties`
 * och stöder explicit radering via `deleteProperties`.
 * @param {ReturnType<typeof createNodeGraph>} graph
 * @param {string} id
 * @param {Record<string, any>} patch
 * @param {{ actorId?: string, now?: number | string, changeSetId?: string | null }} [opts]
 */
export declare function updateNode(graph: ReturnType<typeof createNodeGraph>, id: string, patch?: Record<string, any>, { actorId, now, changeSetId }?: {
    actorId?: string;
    now?: number | string;
    changeSetId?: string | null;
}): any;
/**
 * Flyttar en nod till ny förälder med strikt cykelskydd.
 * @param {ReturnType<typeof createNodeGraph>} graph
 * @param {string} id
 * @param {string | null} newParentId
 * @param {{ actorId?: string, now?: number | string, changeSetId?: string | null }} [opts]
 */
export declare function moveNode(graph: ReturnType<typeof createNodeGraph>, id: string, newParentId: string | null, opts?: {
    actorId?: string;
    now?: number | string;
    changeSetId?: string | null;
}): any;
/**
 * Tar bort en nod (valfritt kaskaderande över hela underträdet).
 * @param {ReturnType<typeof createNodeGraph>} graph
 * @param {string} id
 * @param {{ cascade?: boolean }} [opts]
 */
export declare function removeNode(graph: ReturnType<typeof createNodeGraph>, id: string, { cascade }?: {
    cascade?: boolean;
}): any;
/** Returnerar direkta barn till `id` (eller rotnoder om `id` är null). */
export declare function getChildren(graph: any, id: any): any[];
/** Returnerar förälderkedjan ordnad från rot -> närmaste förälder. */
export declare function getAncestors(graph: any, id: any): any[];
/** Returnerar alla ättlingar under `id`. */
export declare function getDescendants(graph: any, id: any): any[];
/** Returnerar alla direkta app-/vy-facets under en konceptinstans (t.ex. Deck, Board, Ark på Månadsmöte Dec). */
export declare function getFacets(graph: any, conceptInstanceId: any): any[];
/**
 * Slår samman delade `properties` från rot -> föräldrar -> nod utan att mutera grafen.
 * Barn-facets ärver t.ex. mötesdatum, plats och KPI:er från sin konceptinstans.
 * @param {ReturnType<typeof createNodeGraph>} graph
 * @param {string} id
 */
export declare function resolveInheritedProperties(graph: ReturnType<typeof createNodeGraph>, id: string): {};
/**
 * Följer en `RefNode`-kedja till sitt målobjekt med strikt cykelskydd.
 * @param {ReturnType<typeof createNodeGraph>} graph
 * @param {string} refNodeId
 * @param {{ maxDepth?: number }} [opts]
 */
export declare function resolveRefTarget(graph: ReturnType<typeof createNodeGraph>, refNodeId: string, { maxDepth }?: {
    maxDepth?: number;
}): {
    ok: boolean;
    reason: string;
    path: any[];
    target?: undefined;
    mode?: undefined;
    snapshotData?: undefined;
} | {
    reason?: undefined;
    ok: boolean;
    target: any;
    mode: any;
    snapshotData: any;
    path: any[];
};
/**
 * Söker och filtrerar noder i grafen efter kind, appType, samling ("AW"), taggar, pinned eller text.
 * @param {ReturnType<typeof createNodeGraph>} graph
 * @param {{
 *  kind?: string | string[],
 *  appType?: string | string[],
 *  parentId?: string | null,
 *  ancestorId?: string,
 *  collectionId?: string,
 *  tag?: string,
 *  pinned?: boolean,
 *  includeArchived?: boolean,
 *  query?: string,
 *  sortBy?: 'updatedAt' | 'lastOpenedAt' | 'title',
 *  sortDir?: 'asc' | 'desc'
 * }} [opts]
 */
export declare function queryNodes(graph: ReturnType<typeof createNodeGraph>, { kind, appType, parentId, ancestorId, collectionId, tag, pinned, includeArchived, query, sortBy, sortDir }?: {
    kind?: string | string[];
    appType?: string | string[];
    parentId?: string | null;
    ancestorId?: string;
    collectionId?: string;
    tag?: string;
    pinned?: boolean;
    includeArchived?: boolean;
    query?: string;
    sortBy?: 'updatedAt' | 'lastOpenedAt' | 'title';
    sortDir?: 'asc' | 'desc';
}): any[];
/**
 * Materialiserar ärvda etiketter, DENY-regler, striktaste denyMode och ev. isolerad
 * `inheritParent: false`-gräns från förälderkedjan direkt på en nodens security-objekt.
 * Används vid kloning av löv-noder så klibbig säkerhet aldrig tappas under en ny förälder.
 */
export declare function materializeInheritedSecurity(graph: any, nodeId: any): {
    inheritParent: boolean;
    rules: any[];
    labels: any[];
    denyMode: string;
    taintedByNodeIds: string[];
    declassifiedAggregate: boolean;
} | null;
/**
 * Klonar en nod och hela dess underträd med nya id:n, spårbarhet (`clonedFromNodeId`)
 * och klibbigt materialiserat säkerhetsarv (`labels`, `rules`, `denyMode`).
 * @param {ReturnType<typeof createNodeGraph>} graph
 * @param {string} sourceNodeId
 * @param {{ targetParentId?: string | null, actorId?: string, now?: number | string, idGenerator?: () => string, filterNode?: ((node: any) => boolean) | null }} [opts]
 */
export declare function cloneNodeSubtree(graph: ReturnType<typeof createNodeGraph>, sourceNodeId: string, { targetParentId, actorId, now, idGenerator, filterNode }?: {
    targetParentId?: string | null;
    actorId?: string;
    now?: number | string;
    idGenerator?: () => string;
    filterNode?: ((node: any) => boolean) | null;
}): {
    root: any;
    nodes: any[];
    idMap: Map<any, any>;
};
/**
 * Kopplar eller uppdaterar en `ExternalBinding` idempotent på en nod (t.ex. `outlook_calendar` via `iCalUId`).
 * @param {ReturnType<typeof createNodeGraph>} graph
 * @param {string} nodeId
 * @param {Record<string, any>} rawBinding
 * @param {{ actorId?: string, now?: number | string }} [opts]
 */
export declare function attachExternalBinding(graph: ReturnType<typeof createNodeGraph>, nodeId: string, rawBinding: Record<string, any>, { actorId, now }?: {
    actorId?: string;
    now?: number | string;
}): any;
/**
 * Letar upp första icke-arkiverade noden som matchar `(provider, iCalUId)` eller `(provider, externalId)`.
 * @param {ReturnType<typeof createNodeGraph>} graph
 * @param {{ provider?: string, externalId?: string, iCalUId?: string }} query
 */
export declare function findNodeByExternalBinding(graph: ReturnType<typeof createNodeGraph>, { provider, externalId, iCalUId }?: {
    provider?: string;
    externalId?: string;
    iCalUId?: string;
}): any;
