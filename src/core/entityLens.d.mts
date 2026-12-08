import { ENTITY_DEPTH_TIERS, canViewerSeeDepthTier, partitionPersonRoles, resolveInheritedPlaceDocs, resolvePlaceHierarchy } from './entityLensHelpers.mjs';
export { ENTITY_DEPTH_TIERS, canViewerSeeDepthTier, partitionPersonRoles, resolveInheritedPlaceDocs, resolvePlaceHierarchy };
export type EntityLensContext = {
    viewerPrincipalId?: string;
    directory?: import('../types/core.d.mts').PrincipalDirectoryLike | null;
    resolver?: import('../types/core.d.mts').PersonIdentityResolver | null;
    people?: unknown;
    places?: unknown;
    circles?: Array<Record<string, unknown>>;
    events?: Array<Record<string, unknown>>;
    actions?: Array<Record<string, unknown>>;
    roles?: import('../types/core.d.mts').EntityRoleAssignment[];
    documents?: import('../types/core.d.mts').EntityDocumentRef[];
    backlinks?: Array<Record<string, unknown>>;
    backlinkIndex?: {
        forEntity: (entityKey: string) => {
            items?: Array<Record<string, unknown>>;
        } | null;
    } | null;
    activeOfficeId?: string | null;
    audienceView?: boolean;
    now?: number | string;
    enabledModules?: readonly string[] | Record<string, boolean> | null;
    extraBlocks?: Array<Record<string, unknown>>;
};
/**
 * @typedef {{
 *  viewerPrincipalId?: string,
 *  directory?: import('../types/core.d.mts').PrincipalDirectoryLike | null,
 *  resolver?: import('../types/core.d.mts').PersonIdentityResolver | null,
 *  people?: unknown,
 *  places?: unknown,
 *  circles?: Array<Record<string, unknown>>,
 *  events?: Array<Record<string, unknown>>,
 *  actions?: Array<Record<string, unknown>>,
 *  roles?: import('../types/core.d.mts').EntityRoleAssignment[],
 *  documents?: import('../types/core.d.mts').EntityDocumentRef[],
 *  backlinks?: Array<Record<string, unknown>>,
 *  backlinkIndex?: { forEntity: (entityKey: string) => { items?: Array<Record<string, unknown>> } | null } | null,
 *  activeOfficeId?: string | null,
 *  audienceView?: boolean,
 *  now?: number | string,
 *  enabledModules?: readonly string[] | Record<string, boolean> | null,
 *  extraBlocks?: Array<Record<string, unknown>>
 * }} EntityLensContext
 */
export declare const ENTITY_PROFILES: Readonly<{
    person: Readonly<{
        kind: import('../types/core.d.mts').EntityKind;
        label: "Person";
        standardBlocks: string[];
        elevatedSectionTitle: "Ledning & Uppföljning";
        elevatedBlocks: string[];
    }>;
    place: Readonly<{
        kind: import('../types/core.d.mts').EntityKind;
        label: "Plats";
        standardBlocks: string[];
        elevatedSectionTitle: "Ledning & Drift";
        elevatedBlocks: string[];
    }>;
    circle: Readonly<{
        kind: import('../types/core.d.mts').EntityKind;
        label: "Krets";
        defaultBlocks: string[];
        elevatedSectionTitle: "Kretsledning";
        elevatedBlocks: never[];
    }>;
    event: Readonly<{
        kind: import('../types/core.d.mts').EntityKind;
        label: "Händelse";
        standardBlocks: string[];
        elevatedSectionTitle: "Facilitator & Förberedelse";
        elevatedBlocks: string[];
    }>;
}>;
/**
 * Bygger 1-klicks entitetsportaler för Daily-Driver-startvyn (`👤 Jag`, `🏢 Kontor`, `🌐 Bolaget`, `◎ Kretsar`).
 * @param {EntityLensContext} [ctx]
 * @returns {import('../types/core.d.mts').EntityPortalItem[]}
 */
export declare function buildEntityPortals(ctx?: EntityLensContext): import('../types/core.d.mts').EntityPortalItem[];
/**
 * Projicerar en komplett, Zero-Leak-säkrad `EntityViewModel` för `person`, `place`, `circle` eller `event`.
 * @param {string} entityKeyInput
 * @param {EntityLensContext} [ctx]
 * @returns {import('../types/core.d.mts').EntityViewModel | null}
 */
export declare function projectEntityView(entityKeyInput: string, ctx?: EntityLensContext): import('../types/core.d.mts').EntityViewModel | null;
