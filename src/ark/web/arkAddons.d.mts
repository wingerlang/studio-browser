import { registerToolAddon } from '../../core/toolAddons.mjs';
export type ConceptToolAddonDefinition = import('../../types/suite.d.mts').ConceptToolAddonDefinition;
/** @typedef {import('../../types/suite.d.mts').ConceptToolAddonDefinition} ConceptToolAddonDefinition */
/** @type {ReadonlyArray<ConceptToolAddonDefinition>} */
export declare const ARK_ADDONS: ReadonlyArray<ConceptToolAddonDefinition>;
/** Registrerar alla Ark-addons i angivet eller globalt register. */
export declare function registerArkAddons(registry?: {
    register: (def: import("../../core/toolAddons.mjs").ConceptToolAddonDefinition) => () => void;
    unregister: (id: string) => boolean;
    get: (id: string) => import("../../types/suite.d.mts").ConceptToolAddonDefinition | null;
    list: (filter?: {
        tool?: string;
        surface?: import("../../core/toolAddons.mjs").ConceptToolAddonSurface;
        audienceView?: boolean;
        capabilities?: ReadonlyArray<string>;
    }) => import("../../core/toolAddons.mjs").ConceptToolAddonDefinition[];
    resolveItems: (ctx: import("../../core/toolAddons.mjs").ConceptToolAddonContext, opts?: {
        surface?: import("../../core/toolAddons.mjs").ConceptToolAddonSurface;
        addonIds?: ReadonlyArray<string> | null;
    }) => {
        addons: import("../../types/suite.d.mts").ConceptToolAddonDefinition[];
        selectedAddons: import("../../types/suite.d.mts").ConceptToolAddonDefinition[];
        items: (import("../../types/suite.d.mts").ConceptToolAddonItem & {
            addonId: string;
            addonTitle: string;
        })[];
    };
    clear: () => void;
}): () => void;
export { registerToolAddon };
