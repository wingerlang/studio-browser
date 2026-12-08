// Gemensamma saniteringsprimitiver för @emergens/tools (ren ESM utan node:*-importer).

const HTML_ESCAPE_MAP = {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'};

/**
 * Escapar HTML-specialtecken (&, <, >, ", ').
 * @param {unknown} value
 */
export function escHtml(value) {
 return String(value ?? '').replace(/[&<>"']/g, ch => HTML_ESCAPE_MAP[ch]);
}

const CONTROL_CHARS_RE = /[\u0000-\u001F\u007F]/;

/**
 * Saniterar länkar (`https://`, `http://`, valfritt relativ sökväg `/...` utan `//`, valfritt `mailto:`).
 * Blockerar `javascript:`, `vbscript:`, `data:` och kontrolltecken.
 * @param {unknown} raw
 * @param {{ allowRelative?: boolean, allowMailto?: boolean, maxLength?: number }} [opts]
 */
export function sanitizeUrl(raw, {allowRelative = true, allowMailto = false, maxLength = 2000} = {}) {
 const trimmed = String(raw ?? '').trim();
 if (!trimmed || trimmed.length > maxLength || CONTROL_CHARS_RE.test(trimmed)) return '';
 if (trimmed.startsWith('//')) return '';
 if (allowRelative && trimmed.startsWith('/')) {
  return trimmed;
 }
 if (/^https?:\/\//i.test(trimmed)) {
  return trimmed;
 }
 if (allowMailto && /^mailto:[^\s<>]+$/i.test(trimmed)) {
  return trimmed;
 }
 return '';
}

const SAFE_RASTER_DATA_URI_RE = /^data:image\/(?:png|jpeg|jpg|gif|webp|avif);base64,[A-Za-z0-9+/=\s]+$/i;

/**
 * Saniterar bild-URL:er (`https://`, `http://`, relativ `/...` utan `//` samt rasterbilder i base64).
 * Blockerar explicit `data:image/svg+xml`, `javascript:` och andra aktiva scheman.
 * @param {unknown} raw
 * @param {{ maxDataUrlLength?: number, maxLength?: number }} [opts]
 */
export function sanitizeImageUrl(raw, {maxDataUrlLength = 1_200_000, maxLength = 2000} = {}) {
 const trimmed = String(raw ?? '').trim();
 if (!trimmed || CONTROL_CHARS_RE.test(trimmed)) return '';
 if (trimmed.startsWith('//')) return '';
 if (/^data:/i.test(trimmed)) {
  if (trimmed.length > maxDataUrlLength) return '';
  return SAFE_RASTER_DATA_URI_RE.test(trimmed) ? trimmed : '';
 }
 if (trimmed.length > maxLength) return '';
 if (trimmed.startsWith('/') || /^https?:\/\//i.test(trimmed)) {
  return trimmed;
 }
 return '';
}

const SAFE_MEDIA_DATA_URI_RE =
 /^data:(?:audio\/(?:mpeg|mp3|wav|ogg|webm|mp4|aac|flac)|video\/(?:mp4|webm|ogg|quicktime)|image\/(?:png|jpeg|jpg|gif|webp|avif)|application\/pdf);base64,[A-Za-z0-9+/=\s]+$/i;

/**
 * Saniterar media- och fil-URL:er (`https://`, `http://`, relativ `/...` utan `//`, samt trygga media-data-URI:er).
 * @param {unknown} raw
 * @param {{ maxDataUrlLength?: number, maxLength?: number }} [opts]
 */
export function sanitizeMediaUrl(raw, {maxDataUrlLength = 4_000_000, maxLength = 2000} = {}) {
 const trimmed = String(raw ?? '').trim();
 if (!trimmed || CONTROL_CHARS_RE.test(trimmed)) return '';
 if (trimmed.startsWith('//')) return '';
 if (/^data:/i.test(trimmed)) {
  if (trimmed.length > maxDataUrlLength) return '';
  return SAFE_MEDIA_DATA_URI_RE.test(trimmed) ? trimmed : '';
 }
 if (trimmed.length > maxLength) return '';
 if (trimmed.startsWith('/') || /^https?:\/\//i.test(trimmed)) {
  return trimmed;
 }
 return '';
}

const HEX_COLOR_RE = /^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const FUNC_COLOR_RE = /^(?:rgba?|hsla?)\(\s*[0-9.%\s,/]+\)$/i;
const VAR_COLOR_RE = /^var\(\s*--[A-Za-z0-9_-]{1,64}(?:\s*,\s*(?:#[0-9a-f]{3,8}|[a-z]{3,20}|rgba?\(\s*[0-9.%\s,/]+\)))?\s*\)$/i;
const NAMED_COLOR_RE = /^(?:transparent|currentColor|[a-z]{3,20})$/i;

/**
 * Validerar CSS-färgvärden (hex, rgb/rgba/hsl/hsla, CSS-variabel eller säkert färgord).
 * Returnerar `fallback` om ogiltiga/injektionsbenägna tecken upptäcks.
 * @param {unknown} raw
 * @param {string} [fallback]
 */
export function sanitizeCssColor(raw, fallback = '') {
 const trimmed = String(raw ?? '').trim();
 if (!trimmed || trimmed.length > 96 || CONTROL_CHARS_RE.test(trimmed)) return fallback;
 if (/[;{}<>'"\\]/.test(trimmed) || /(?:url|expression)\s*\(/i.test(trimmed)) return fallback;
 if (HEX_COLOR_RE.test(trimmed) || FUNC_COLOR_RE.test(trimmed) || VAR_COLOR_RE.test(trimmed) || NAMED_COLOR_RE.test(trimmed)) {
  return trimmed;
 }
 return fallback;
}

const CSV_FORMULA_PREFIX_RE = /^[=+\-@\t\r]/;

/**
 * Saniterar en CSV-cell mot formelinjektion (`=`, `+`, `-`, `@`, `\t`, `\r`) och citerar vid behov.
 * @param {unknown} value
 */
export function sanitizeCsvCell(value) {
 let txt = String(value ?? '').replace(/\r?\n/g, ' ');
 if (CSV_FORMULA_PREFIX_RE.test(txt) || CSV_FORMULA_PREFIX_RE.test(txt.trimStart())) {
  txt = `'${txt}`;
 }
 return /[",;\n]/.test(txt) ? `"${txt.replace(/"/g, '""')}"` : txt;
}
