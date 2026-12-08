/**
 * Escapar HTML-specialtecken (&, <, >, ", ').
 * @param {unknown} value
 */
export declare function escHtml(value: unknown): string;
/**
 * Saniterar länkar (`https://`, `http://`, valfritt relativ sökväg `/...` utan `//`, valfritt `mailto:`).
 * Blockerar `javascript:`, `vbscript:`, `data:` och kontrolltecken.
 * @param {unknown} raw
 * @param {{ allowRelative?: boolean, allowMailto?: boolean, maxLength?: number }} [opts]
 */
export declare function sanitizeUrl(raw: unknown, { allowRelative, allowMailto, maxLength }?: {
    allowRelative?: boolean;
    allowMailto?: boolean;
    maxLength?: number;
}): string;
/**
 * Saniterar bild-URL:er (`https://`, `http://`, relativ `/...` utan `//` samt rasterbilder i base64).
 * Blockerar explicit `data:image/svg+xml`, `javascript:` och andra aktiva scheman.
 * @param {unknown} raw
 * @param {{ maxDataUrlLength?: number, maxLength?: number }} [opts]
 */
export declare function sanitizeImageUrl(raw: unknown, { maxDataUrlLength, maxLength }?: {
    maxDataUrlLength?: number;
    maxLength?: number;
}): string;
/**
 * Saniterar media- och fil-URL:er (`https://`, `http://`, relativ `/...` utan `//`, samt trygga media-data-URI:er).
 * @param {unknown} raw
 * @param {{ maxDataUrlLength?: number, maxLength?: number }} [opts]
 */
export declare function sanitizeMediaUrl(raw: unknown, { maxDataUrlLength, maxLength }?: {
    maxDataUrlLength?: number;
    maxLength?: number;
}): string;
/**
 * Validerar CSS-färgvärden (hex, rgb/rgba/hsl/hsla, CSS-variabel eller säkert färgord).
 * Returnerar `fallback` om ogiltiga/injektionsbenägna tecken upptäcks.
 * @param {unknown} raw
 * @param {string} [fallback]
 */
export declare function sanitizeCssColor(raw: unknown, fallback?: string): string;
/**
 * Saniterar en CSV-cell mot formelinjektion (`=`, `+`, `-`, `@`, `\t`, `\r`) och citerar vid behov.
 * @param {unknown} value
 */
export declare function sanitizeCsvCell(value: unknown): string;
