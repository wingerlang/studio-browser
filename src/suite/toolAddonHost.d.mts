export type ConceptToolAddonContext = import('../types/suite.d.mts').ConceptToolAddonContext;
export type ConceptToolAddonHostHandle = import('../types/suite.d.mts').ConceptToolAddonHostHandle;
export type ConceptToolAddonHostOptions = import('../types/suite.d.mts').ConceptToolAddonHostOptions;
/** Injicerar CSS för addon-host idempotent utan `.innerHTML =`. */
export declare function ensureToolAddonHostStyles(rootOrDoc: any): boolean;
/**
 * Monterar en isolerad addon-verktygsrad med valbar kontextuell addon-väljare ("+ Verktyg") i `embeddedBar`.
 * @param {HTMLElement | ShadowRoot | null} mountEl
 * @param {ConceptToolAddonHostOptions} [initialOpts]
 * @returns {ConceptToolAddonHostHandle}
 */
export declare function mountToolAddonHost(mountEl: HTMLElement | ShadowRoot | null, initialOpts?: ConceptToolAddonHostOptions): ConceptToolAddonHostHandle;
/**
 * Kopplar registrerade addons för ett verktyg direkt till Ctrl+K-kommandopaletten via `concept-command-collect`.
 * @param {HTMLElement | null} hostEl
 * @param {() => ConceptToolAddonContext} getContext
 */
export declare function bridgeAddonsToCommandPalette(hostEl: HTMLElement | null, getContext: () => ConceptToolAddonContext): () => void;
/** Bygger snabbmeny-poster för `openContextMenu` från registrerade verktygs-addons. @param {ConceptToolAddonContext} ctx */
export declare function buildAddonContextMenuItems(ctx: ConceptToolAddonContext): {
    id: string;
    label: string;
    hint: string;
    disabled: boolean;
    danger: boolean;
    onSelect: () => unknown;
}[];
