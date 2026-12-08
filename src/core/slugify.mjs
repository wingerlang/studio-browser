// Svensk-medvetna läsbara URL-slugs för Concept-entiteter, kretsar och koncept (/c/person/..., /c/krets/..., /c/koncept/...).
// Strikt rena strängfunktioner utan DOM- eller nätverksberoenden.

const SAFE_SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const SWEDISH_CHAR_MAP = Object.freeze({
 å: 'a',
 ä: 'a',
 à: 'a',
 â: 'a',
 á: 'a',
 ã: 'a',
 ö: 'o',
 ø: 'o',
 ô: 'o',
 ó: 'o',
 õ: 'o',
 é: 'e',
 è: 'e',
 ê: 'e',
 ë: 'e',
 ü: 'u',
 ú: 'u',
 ù: 'u',
 û: 'u',
 ñ: 'n',
 ç: 'c',
 æ: 'ae'
});

/**
 * Konverterar svensk text/namn till ren gemen URL-slug (`a-z`, `0-9`, `-`).
 * @param {unknown} input
 * @param {{ maxLength?: number }} [opts]
 * @returns {string}
 */
export function slugifySwedish(input, {maxLength = 72} = {}) {
 const raw = String(input ?? '')
  .trim()
  .toLowerCase();
 if (!raw) return '';

 let mapped = '';
 for (const ch of raw) {
  mapped += SWEDISH_CHAR_MAP[ch] ?? ch;
 }

 const ascii = mapped
  .normalize('NFKD')
  .replace(/[\u0300-\u036f]/g, '')
  .replace(/[^a-z0-9]+/g, '-')
  .replace(/^-+|-+$/g, '')
  .replace(/-{2,}/g, '-');

 if (!ascii) return '';
 const limit = Math.max(4, Math.trunc(Number(maxLength) || 72));
 if (ascii.length <= limit) return ascii;
 return ascii.slice(0, limit).replace(/-+$/g, '');
}

/**
 * Bygger slug med valfritt id-suffix vid namnkonflikt.
 * @param {unknown} baseLabel
 * @param {string | number | null | undefined} suffixId
 * @param {boolean} [isCollision]
 * @returns {string}
 */
export function buildDisambiguatedSlug(baseLabel, suffixId, isCollision = false) {
 const base = slugifySwedish(baseLabel);
 const cleanSuffix = slugifySwedish(suffixId ?? '');
 if (!base) return cleanSuffix;
 if (!isCollision || !cleanSuffix) return base;
 return `${base}-${cleanSuffix}`;
}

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
export function buildConceptSlugPath(target) {
 if (!target || typeof target !== 'object') return null;
 if (target.kind === 'company') return '/c/bolaget';

 const explicitSlug = typeof target.slug === 'string' ? slugifySwedish(target.slug) : '';
 const slug = explicitSlug || buildDisambiguatedSlug(target.name ?? '', target.suffixId ?? null, Boolean(target.isCollision));
 if (!slug || !SAFE_SLUG_RE.test(slug)) return null;

 switch (target.kind) {
  case 'person':
   return `/c/person/${slug}`;
  case 'office':
   return `/c/kontor/${slug}`;
  case 'circle':
   return `/c/krets/${slug}`;
  case 'concept':
   return `/c/koncept/${slug}`;
  default:
   return null;
 }
}

/**
 * Tolkar en slug-sökväg under `/c/...` utan sidoverkan.
 * @param {string} pathname
 * @returns {{ kind: 'company' | 'person' | 'office' | 'circle' | 'concept', slug: string } | null}
 */
export function parseConceptSlugPath(pathname) {
 const clean = String(pathname || '')
  .split('?')[0]
  .split('#')[0]
  .replace(/\/+$/, '');
 if (!clean) return null;
 if (clean === '/c/bolaget') return {kind: 'company', slug: 'bolaget'};

 const m = /^\/c\/(person|kontor|krets|koncept)\/([a-z0-9-]+)$/i.exec(clean);
 if (!m) return null;
 const seg = m[1].toLowerCase();
 const slug = m[2].toLowerCase();
 if (!SAFE_SLUG_RE.test(slug)) return null;

 const kindMap = {
  person: /** @type {const} */ ('person'),
  kontor: /** @type {const} */ ('office'),
  krets: /** @type {const} */ ('circle'),
  koncept: /** @type {const} */ ('concept')
 };
 const kind = kindMap[/** @type {keyof typeof kindMap} */ (seg)];
 return kind ? {kind, slug} : null;
}
