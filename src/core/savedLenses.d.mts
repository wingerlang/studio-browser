import { parseDslFilter } from './dslGrammar.mjs';
export declare const DEFAULT_SAVED_LENSES: readonly {
    id: string;
    name: string;
    description: string;
    dsl: string;
    view: string;
    pinned: boolean;
    visibilityPartition: string;
    builtin: boolean;
}[];
/**
 * Konverterar en Concept-DSL-sträng 1:1 till klickbara chips, fritext och pipes.
 * @param {string} dsl
 */
export declare function dslToChips(dsl?: string): {
    chips: any[];
    freeText: string;
    pipes: string[];
    normalizedDsl: string;
};
/**
 * Konverterar klickbara UI-chips (+ valfri fritext & `|`-pipes) 1:1 tillbaka till Concept-DSL.
 * @param {Array<Record<string, any>>} chips
 * @param {{ freeText?: string, pipes?: Array<string | { raw?: string }> }} [opts]
 */
export declare function chipsToDsl(chips?: Array<Record<string, any>>, { freeText, pipes }?: {
    freeText?: string;
    pipes?: Array<string | {
        raw?: string;
    }>;
}): string;
/**
 * Skapar ett normaliserat `SavedLens`-objekt med 1:1 synkade `dsl` och `chips`.
 * @param {Record<string, any>} input
 * @param {{ actorId?: string, now?: number }} [opts]
 */
export declare function createSavedLens(input?: Record<string, any>, { actorId, now }?: {
    actorId?: string;
    now?: number;
}): {
    id: string;
    name: string;
    description: string;
    dsl: string;
    chips: any[];
    view: string;
    goal: any;
    scopeNodeId: any;
    pinned: boolean;
    ownerPrincipalId: string;
    visibilityPartition: string;
    builtin: boolean;
    createdAt: number;
    updatedAt: number;
};
/** Skapar en minnes-store för `SavedLens` med förvalda vyer. */
export declare function createSavedLensStore(initial?: readonly {
    id: string;
    name: string;
    description: string;
    dsl: string;
    view: string;
    pinned: boolean;
    visibilityPartition: string;
    builtin: boolean;
}[]): {
    lenses: Map<any, any>;
};
/** Lägger till eller uppdaterar en `SavedLens` i store. */
export declare function upsertSavedLens(store: any, input: any, { actorId, now }?: {
    actorId?: string | undefined;
    now?: number | undefined;
}): {
    id: string;
    name: string;
    description: string;
    dsl: string;
    chips: any[];
    view: string;
    goal: any;
    scopeNodeId: any;
    pinned: boolean;
    ownerPrincipalId: string;
    visibilityPartition: string;
    builtin: boolean;
    createdAt: number;
    updatedAt: number;
};
/** Uppdaterar fält på befintlig `SavedLens` (om den finns). */
export declare function updateSavedLens(store: any, id: any, patch?: {}, { actorId, now }?: {
    actorId?: string | undefined;
    now?: number | undefined;
}): {
    id: string;
    name: string;
    description: string;
    dsl: string;
    chips: any[];
    view: string;
    goal: any;
    scopeNodeId: any;
    pinned: boolean;
    ownerPrincipalId: string;
    visibilityPartition: string;
    builtin: boolean;
    createdAt: number;
    updatedAt: number;
} | null;
/** Tar bort en `SavedLens` via id. */
export declare function deleteSavedLens(store: any, id: any): any;
/** Listar alla sparade vyer som `viewerPrincipalId` har behörighet att se (Zero-Leak). */
export declare function listSavedLenses(store: any, viewerPrincipalId?: string, ctx?: {}): Record<string, any>[];
/** Hämtar en enskild `SavedLens` med Zero-Leak-kontroll. */
export declare function getSavedLens(store: any, id: any, viewerPrincipalId?: string, ctx?: {}): Record<string, any> | null;
export { parseDslFilter };
