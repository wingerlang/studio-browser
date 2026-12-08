export type EntityKind = import('../types/core.d.mts').EntityKind;
export type EntityKey = import('../types/core.d.mts').EntityKey;
export type ParsedEntityKey = import('../types/core.d.mts').ParsedEntityKey;
export type CanonicalPersonRecord = import('../types/core.d.mts').CanonicalPersonRecord;
export type PersonIdentityResolution = import('../types/core.d.mts').PersonIdentityResolution;
export type PersonIdentityResolver = import('../types/core.d.mts').PersonIdentityResolver;
/** @typedef {import('../types/core.d.mts').EntityKind} EntityKind */
/** @typedef {import('../types/core.d.mts').EntityKey} EntityKey */
/** @typedef {import('../types/core.d.mts').ParsedEntityKey} ParsedEntityKey */
/** @typedef {import('../types/core.d.mts').CanonicalPersonRecord} CanonicalPersonRecord */
/** @typedef {import('../types/core.d.mts').PersonIdentityResolution} PersonIdentityResolution */
/** @typedef {import('../types/core.d.mts').PersonIdentityResolver} PersonIdentityResolver */
/** @type {readonly EntityKind[]} */
export declare const ENTITY_KINDS: readonly EntityKind[];
export declare const SWEDISH_ROLE_LABELS: Readonly<{
    consultant: "Konsult";
    office_manager: "Kontorschef";
    consultant_manager: "Konsultchef";
    manager: "Chef";
    seller: "Säljare";
    sales: "Säljare";
    hr_recruiting: "HR/Rekrytering";
    hr_partner: "HR-partner";
    hr: "HR";
    region_manager: "Regionschef";
    superadmin: "Superadmin";
    admin: "Administratör";
    member: "Medarbetare";
    amo: "Arbetsmiljöombud (AMO)";
}>;
/** Översätter tekniska rollnycklar (`consultant`, `office_manager` m.fl.) till svenska etiketter. @param {unknown} raw @returns {string | null} */
export declare function translateSwedishRoleLabel(raw: unknown): string | null;
/**
 * Tolkar en entitetsnyckel i formatet `<kind>:<id>` (`person:...`, `place:...`, `circle:...`, `event:...`).
 * Returnerar `null` vid ogiltigt format eller otillåtna styrtecken.
 * @param {unknown} raw
 * @returns {ParsedEntityKey | null}
 */
export declare function parseEntityKey(raw: unknown): ParsedEntityKey | null;
/**
 * Formaterar och validerar en kanonisk `EntityKey`.
 * @param {EntityKind} kind
 * @param {string | number} id
 * @returns {EntityKey}
 */
export declare function formatEntityKey(kind: EntityKind, id: string | number): EntityKey;
/**
 * Returnerar kanoniskt person-ID i deterministisk prioriteringsordning:
 * `entraId` -> `principalId` (`u:<id>`) -> `userId` (`u:<id>`) -> `id` -> `email`.
 * @param {Record<string, unknown> | null | undefined} raw
 * @returns {string | null}
 */
export declare function canonicalPersonIdForRecord(raw: Record<string, unknown> | null | undefined): string | null;
/**
 * Skapar en fail-closed identitetsupplösare för personer som förenar Entra-GUID,
 * C3 user_id (`5`, `u:5`), principalId och e-postadress utan att gissa vid dubblettnamn.
 * @param {unknown} [people]
 * @returns {PersonIdentityResolver}
 */
export declare function createPersonIdentityResolver(people?: unknown): PersonIdentityResolver;
