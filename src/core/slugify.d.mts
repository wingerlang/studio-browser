/**
 * Konverterar svensk text/namn till ren gemen URL-slug (`a-z`, `0-9`, `-`).
 * @param {unknown} input
 * @param {{ maxLength?: number }} [opts]
 * @returns {string}
 */
export declare function slugifySwedish(input: unknown, { maxLength }?: {
    maxLength?: number;
}): string;
/**
 * Bygger slug med valfritt id-suffix vid namnkonflikt.
 * @param {unknown} baseLabel
 * @param {string | number | null | undefined} suffixId
 * @param {boolean} [isCollision]
 * @returns {string}
 */
export declare function buildDisambiguatedSlug(baseLabel: unknown, suffixId: string | number | null | undefined, isCollision?: boolean): string;
/**
 * Bygger kanonisk kort slug-sökväg under `/c/...` när mål och etikett räcker för entydig adress.
 * @param {{
 *  kind: 'person' | 'office' | 'company' | 'circle' | 'concept',
 *  name?: string | null,
 *  slug?: string | null,
 *  suffixId?: string | number | null,
 *  isCollision?: boolean
 * }} target
 * @returns {string | null}
 */
export declare function buildConceptSlugPath(target: {
    kind: 'person' | 'office' | 'company' | 'circle' | 'concept';
    name?: string | null;
    slug?: string | null;
    suffixId?: string | number | null;
    isCollision?: boolean;
}): string | null;
/**
 * Tolkar en slug-sökväg under `/c/...` utan sidoverkan.
 * @param {string} pathname
 * @returns {{ kind: 'company' | 'person' | 'office' | 'circle' | 'concept', slug: string } | null}
 */
export declare function parseConceptSlugPath(pathname: string): {
    kind: 'company' | 'person' | 'office' | 'circle' | 'concept';
    slug: string;
} | null;
