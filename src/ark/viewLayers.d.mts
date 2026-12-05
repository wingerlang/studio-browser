export type ArkViewLayers = {
    showCharts: boolean;
    showGrid: boolean;
    showText: boolean;
    showValues: boolean;
    showFormulas: boolean;
};
/**
 * @typedef {{
 *  showCharts: boolean,
 *  showGrid: boolean,
 *  showText: boolean,
 *  showValues: boolean,
 *  showFormulas: boolean
 * }} ArkViewLayers
 */
/** @type {ArkViewLayers} */
export declare const DEFAULT_VIEW_LAYERS: ArkViewLayers;
/** @type {ReadonlyArray<{ id: string, label: string, shortLabel: string, desc: string, layers: ArkViewLayers }>} */
export declare const VIEW_LAYER_PRESETS: ReadonlyArray<{
    id: string;
    label: string;
    shortLabel: string;
    desc: string;
    layers: ArkViewLayers;
}>;
/**
 * Normaliserar sparade visningslager till säkra booleska flaggor.
 * @param {unknown} raw
 * @returns {ArkViewLayers}
 */
export declare function normalizeViewLayers(raw: unknown): ArkViewLayers;
/**
 * Returnerar lagren för ett namngivet snabbläge.
 * @param {string} presetId
 * @returns {ArkViewLayers}
 */
export declare function applyViewLayerPreset(presetId: string): ArkViewLayers;
/**
 * Returnerar id för matchande snabbläge, eller null vid egen kombination.
 * @param {unknown} rawLayers
 * @returns {string | null}
 */
export declare function detectActiveViewPreset(rawLayers: unknown): string | null;
/**
 * Avgör om samtliga lager är i standardläge.
 * @param {unknown} rawLayers
 * @returns {boolean}
 */
export declare function isDefaultViewLayers(rawLayers: unknown): boolean;
/**
 * Kort sammanfattning till topbarens "Visa"-knapp.
 * @param {unknown} rawLayers
 * @returns {string}
 */
export declare function summarizeViewLayers(rawLayers: unknown): string;
/**
 * Klassificerar en cell som 'empty', 'formula', 'number' eller 'text' för CSS-lagerstyrning.
 * @param {any} cell
 * @param {any} rec
 * @returns {'empty' | 'formula' | 'number' | 'text'}
 */
export declare function classifyCellLayerKind(cell: any, rec: any): 'empty' | 'formula' | 'number' | 'text';
