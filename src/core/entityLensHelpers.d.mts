/** @type {readonly import('../types/core.d.mts').EntityDepthTier[]} */
export declare const ENTITY_DEPTH_TIERS: readonly import('../types/core.d.mts').EntityDepthTier[];
export declare function normalizeScopeId(raw: any): string;
export declare function evaluateDepthTierWithoutAudience(tier: any, ctx: any): any;
/**
 * Avgör fail-closed om en betraktare får se ett block/dokument i givet `depthTier`.
 * I `audienceView: true` är enbart `'standard'` synligt (`0 bytes` läcka).
 * @param {string | undefined | null} tier
 * @param {Record<string, unknown>} [ctx]
 * @returns {boolean}
 */
export declare function canViewerSeeDepthTier(tier: string | undefined | null, ctx?: Record<string, unknown>): boolean;
/**
 * Delar upp en persons rolltilldelningar i aktiva, historiska och kommande baserat på `Europe/Stockholm`.
 * @param {readonly import('../types/core.d.mts').EntityRoleAssignment[]} roles
 * @param {unknown} personOrId
 * @param {{ resolver?: import('../types/core.d.mts').PersonIdentityResolver | null, now?: number | string }} [opts]
 */
export declare function partitionPersonRoles(roles: readonly import('../types/core.d.mts').EntityRoleAssignment[] | undefined, personOrId: unknown, { resolver, now }?: {
    resolver?: import('../types/core.d.mts').PersonIdentityResolver | null;
    now?: number | string;
}): {
    today: string;
    activeRoles: any[];
    historicalRoles: any[];
    upcomingRoles: any[];
};
export declare function normalizePlacesMap(placesInput: any): Map<string, Record<string, unknown> & {
    entityKey: import('../types/core.d.mts').EntityKey;
    id: string;
    parentPlaceKey: string | null;
}>;
/**
 * Löser plats-hierarki med cykelskydd (`Kontor -> Region -> Bolaget`).
 * @param {string} placeKeyOrId
 * @param {unknown} placesInput
 */
export declare function resolvePlaceHierarchy(placeKeyOrId: string, placesInput: unknown): any[];
/**
 * Samlar lokala dokument först och ärver därefter icke-åsidosatta dokument uppifrån (`Bolaget -> Region -> Kontor`).
 * @param {string} placeKeyOrId
 * @param {unknown} placesInput
 * @param {readonly import('../types/core.d.mts').EntityDocumentRef[]} documents
 */
export declare function resolveInheritedPlaceDocs(placeKeyOrId: string, placesInput: unknown, documents?: readonly import('../types/core.d.mts').EntityDocumentRef[]): {
    chain: any[];
    docs: any[];
};
/** Avgör om en pluggbar entitetsvy-modul (`equipment`, `amo` m.fl.) är aktiverad. */
export declare function isEntityModuleEnabled(moduleId: any, enabledModules: any): boolean;
/** Letar upp närmaste delade registerdokument (t.ex. Utrustningsark) för platsen eller bolaget. */
export declare function findSharedRegisterDocument(documents: any, slot: any, officeId: any): any;
/** Infogar pluggbara externa modulblock från `ctx.extraBlocks` för vald entitetstyp. */
export declare function mergeCustomEntityBlocks(rawBlocks: any, kind: any, extraBlocks: any): any;
export declare function collectEventDocuments(events: any, documents: any): any[];
export declare function mergeUniqueDocs(...lists: any[]): any[];
