export type ItemMeta = import('../types/core.d.mts').ItemMeta;
export type PrincipalContext = import('../types/core.d.mts').PrincipalContext;
/** Utvärderar strikt Zero-Leak ReBAC för en Board-entitet (sektion eller lapp). */
export declare function resolveBoardEntityVisibility(entity: any, boardDoc: any, principalCtx?: null, parentSection?: null): {
    allowed: boolean;
    denyMode: null;
    labelHint: any;
} | {
    allowed: boolean;
    denyMode: string;
    labelHint: any;
};
/** Bygger effektiv `ItemMeta` från `note.meta` + eventuella äldre Board-reaktioner/kommentarer/poäng. */
export declare function buildNoteEffectiveMeta(note: any): import("../types/core.d.mts").ItemMeta | undefined;
/** Strippar all känslig metadata för skyddade rader (0 bytes läcka). */
export declare function stripProtectedEntityMeta(meta?: null): undefined;
/** Extraherar numeriskt fält (`budget` / `effort` / `value` / poäng / parsat tal) från en Board-lapp. */
export declare function extractNoteNumericValue(note: any, settings?: null): number | null;
/** Identifierar sektioner och lappar som flaggats som "Över gräns" av Ark-formler eller =KONTROLL. */
export declare function extractOverLimitTargets(arkDoc: any, sheetId: any, binding: any, evalCells?: {}): {
    sections: Map<any, any>;
    notes: Map<any, any>;
};
