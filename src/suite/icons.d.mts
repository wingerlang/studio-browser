export declare const SUITE_ICON_NAMES: readonly string[];
/**
 * Kontrollerar om angivet ikonnammn finns i svitens 2060-bibliotek.
 * @param {unknown} name
 * @returns {boolean}
 */
export declare function hasSuiteIcon(name: unknown): boolean;
/**
 * Renderar monokrom 2060 SVG-ikon som XSS-säker HTML-sträng (`currentColor`).
 * @param {string} name
 * @param {{ size?: number, className?: string, label?: string }} [opts]
 * @returns {string}
 */
export declare function iconSvg(name: string, { size, className, label }?: {
    size?: number;
    className?: string;
    label?: string;
}): string;
/**
 * Skapar en riktig `SVGSVGElement`-nod via DOM-API (utan innerHTML-tilldelning).
 * @param {string} name
 * @param {{ size?: number, className?: string, label?: string, doc?: Document }} [opts]
 * @returns {SVGSVGElement | null}
 */
export declare function createIconEl(name: string, { size, className, label, doc }?: {
    size?: number;
    className?: string;
    label?: string;
    doc?: Document;
}): SVGSVGElement | null;
