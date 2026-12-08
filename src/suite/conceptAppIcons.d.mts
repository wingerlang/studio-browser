export type ConceptAppIconShape = {
    tag: string;
    attrs: Record<string, string | undefined>;
};
export type ConceptAppIconSpec = {
    id: string;
    name: string;
    fullLabel: string;
    dark: {
        fg: string;
        bg: string;
        border: string;
    };
    light: {
        fg: string;
        bg: string;
        border: string;
    };
    shapes: readonly ConceptAppIconShape[];
};
/**
 * @typedef {{ tag: string, attrs: Record<string, string | undefined> }} ConceptAppIconShape
 * @typedef {{
 *  id: string,
 *  name: string,
 *  fullLabel: string,
 *  dark: { fg: string, bg: string, border: string },
 *  light: { fg: string, bg: string, border: string },
 *  shapes: readonly ConceptAppIconShape[]
 * }} ConceptAppIconSpec
 */
/** @type {Readonly<Record<string, ConceptAppIconSpec>>} */
export declare const CONCEPT_APP_ICON_SPECS: Readonly<Record<string, ConceptAppIconSpec>>;
/** @param {string | null | undefined} rawTool @returns {ConceptAppIconSpec} */
export declare function getConceptAppIconSpec(rawTool: string | null | undefined): ConceptAppIconSpec;
/**
 * Bygger en ren 24x24 `<svg>`-ikon för angivet Concept-verktyg (0 `.innerHTML =`, MiniDOM-säker).
 * @param {Document} doc
 * @param {string | null | undefined} rawTool
 * @param {{ size?: number, className?: string }} [opts]
 */
export declare function createConceptToolIconSvg(doc: Document, rawTool: string | null | undefined, opts?: {
    size?: number;
    className?: string;
}): any;
/**
 * Bygger en färgkodad, tidlös arkitektonisk program-bricka (`22x22` ikon som standard) utan överflödig text.
 * @param {Document} doc
 * @param {string | null | undefined} rawTool
 * @param {{ size?: number, iconSize?: number, themeMode?: 'dark' | 'light', showLabel?: boolean, className?: string, dataCol?: string | null, title?: string }} [opts]
 */
export declare function createConceptToolBadge(doc: Document, rawTool: string | null | undefined, opts?: {
    size?: number;
    iconSize?: number;
    themeMode?: 'dark' | 'light';
    showLabel?: boolean;
    className?: string;
    dataCol?: string | null;
    title?: string;
}): HTMLSpanElement;
