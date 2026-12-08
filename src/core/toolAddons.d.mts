export type ConceptToolAddonContext = import('../types/suite.d.mts').ConceptToolAddonContext;
export type ConceptToolAddonDefinition = import('../types/suite.d.mts').ConceptToolAddonDefinition;
export type ConceptToolAddonItem = import('../types/suite.d.mts').ConceptToolAddonItem;
export type ConceptToolAddonSurface = import('../types/suite.d.mts').ConceptToolAddonSurface;
/** @typedef {import('../types/suite.d.mts').ConceptToolAddonContext} ConceptToolAddonContext */
/** @typedef {import('../types/suite.d.mts').ConceptToolAddonDefinition} ConceptToolAddonDefinition */
/** @typedef {import('../types/suite.d.mts').ConceptToolAddonItem} ConceptToolAddonItem */
/** @typedef {import('../types/suite.d.mts').ConceptToolAddonSurface} ConceptToolAddonSurface */
/** @type {ReadonlyArray<ConceptToolAddonSurface>} */
export declare const ADDON_SURFACES: ReadonlyArray<ConceptToolAddonSurface>;
/** Skapar ett isolerat register för Concept-verktygs-addons. */
export declare function createToolAddonRegistry(): {
    register: (def: ConceptToolAddonDefinition) => () => void;
    unregister: (id: string) => boolean;
    get: (id: string) => import("../types/suite.d.mts").ConceptToolAddonDefinition | null;
    list: (filter?: {
        tool?: string;
        surface?: ConceptToolAddonSurface;
        audienceView?: boolean;
        capabilities?: ReadonlyArray<string>;
    }) => ConceptToolAddonDefinition[];
    resolveItems: (ctx: ConceptToolAddonContext, opts?: {
        surface?: ConceptToolAddonSurface;
        addonIds?: ReadonlyArray<string> | null;
    }) => {
        addons: import("../types/suite.d.mts").ConceptToolAddonDefinition[];
        selectedAddons: import("../types/suite.d.mts").ConceptToolAddonDefinition[];
        items: (import("../types/suite.d.mts").ConceptToolAddonItem & {
            addonId: string;
            addonTitle: string;
        })[];
    };
    clear: () => void;
};
export declare function getDefaultToolAddonRegistry(): {
    register: (def: ConceptToolAddonDefinition) => () => void;
    unregister: (id: string) => boolean;
    get: (id: string) => import("../types/suite.d.mts").ConceptToolAddonDefinition | null;
    list: (filter?: {
        tool?: string;
        surface?: ConceptToolAddonSurface;
        audienceView?: boolean;
        capabilities?: ReadonlyArray<string>;
    }) => ConceptToolAddonDefinition[];
    resolveItems: (ctx: ConceptToolAddonContext, opts?: {
        surface?: ConceptToolAddonSurface;
        addonIds?: ReadonlyArray<string> | null;
    }) => {
        addons: import("../types/suite.d.mts").ConceptToolAddonDefinition[];
        selectedAddons: import("../types/suite.d.mts").ConceptToolAddonDefinition[];
        items: (import("../types/suite.d.mts").ConceptToolAddonItem & {
            addonId: string;
            addonTitle: string;
        })[];
    };
    clear: () => void;
};
/** @param {ConceptToolAddonDefinition} def */
export declare function registerToolAddon(def: ConceptToolAddonDefinition): () => void;
/** @param {string} id */
export declare function unregisterToolAddon(id: string): boolean;
/** @param {string} id */
export declare function getToolAddon(id: string): import("../types/suite.d.mts").ConceptToolAddonDefinition | null;
/** @param {Parameters<ReturnType<typeof createToolAddonRegistry>['list']>[0]} [filter] */
export declare function listToolAddons(filter?: Parameters<ReturnType<typeof createToolAddonRegistry>['list']>[0]): import("../types/suite.d.mts").ConceptToolAddonDefinition[];
/**
 * @param {ConceptToolAddonContext} ctx
 * @param {{ surface?: ConceptToolAddonSurface, addonIds?: ReadonlyArray<string> | null }} [opts]
 */
export declare function resolveToolAddons(ctx: ConceptToolAddonContext, opts?: {
    surface?: ConceptToolAddonSurface;
    addonIds?: ReadonlyArray<string> | null;
}): {
    addons: import("../types/suite.d.mts").ConceptToolAddonDefinition[];
    selectedAddons: import("../types/suite.d.mts").ConceptToolAddonDefinition[];
    items: (import("../types/suite.d.mts").ConceptToolAddonItem & {
        addonId: string;
        addonTitle: string;
    })[];
};
/**
 * @param {ConceptToolAddonContext} ctx
 * @param {{ surface?: ConceptToolAddonSurface, addonIds?: ReadonlyArray<string> | null }} [opts]
 */
export declare function collectToolAddonItems(ctx: ConceptToolAddonContext, opts?: {
    surface?: ConceptToolAddonSurface;
    addonIds?: ReadonlyArray<string> | null;
}): (import("../types/suite.d.mts").ConceptToolAddonItem & {
    addonId: string;
    addonTitle: string;
})[];
export declare function clearToolAddons(): void;
