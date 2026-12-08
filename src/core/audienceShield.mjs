// Trygg skärmdelning — lägesstyrning (`strict` Zero-Leak vs `redacted` klicka-fram-rutor).
// Strikt ren ESM utan lagring i localStorage: temporärt avtäckta rutor hålls bara i minnet.

export const AUDIENCE_SHIELD_MODES = Object.freeze(['strict', 'redacted']);

/**
 * Normaliserar valt skyddsläge till `'strict'` eller `'redacted'` (default `'strict'`).
 * @param {unknown} raw
 * @returns {'strict' | 'redacted'}
 */
export function normalizeAudienceShieldMode(raw) {
 return raw === 'redacted' ? 'redacted' : 'strict';
}

/**
 * Beräknar effektivt skyddsläge. Live-scen med QR låser alltid till Strikt dold (Zero-Leak).
 * @param {{ active?: boolean, requestedMode?: unknown, liveStageActive?: boolean }} [opts]
 * @returns {{
 *  active: boolean,
 *  mode: 'strict' | 'redacted',
 *  forcedStrictByLive: boolean,
 *  isStrictZeroLeak: boolean,
 *  isRedactedInteractive: boolean
 * }}
 */
export function resolveEffectiveShieldMode({active = false, requestedMode = 'strict', liveStageActive = false} = {}) {
 const isActive = Boolean(active);
 const isLive = Boolean(liveStageActive);
 const requested = normalizeAudienceShieldMode(requestedMode);
 const effectiveMode = isLive ? 'strict' : requested;
 const forcedStrictByLive = Boolean(isActive && isLive && requested === 'redacted');

 return {
  active: isActive,
  mode: effectiveMode,
  forcedStrictByLive,
  isStrictZeroLeak: Boolean(isActive && (isLive || effectiveMode === 'strict')),
  isRedactedInteractive: Boolean(isActive && !isLive && effectiveMode === 'redacted')
 };
}

/**
 * Skapar en ren minnesbaserad avtäckningslista för Suddat läge.
 * Sparar aldrig känsliga ID:n i webbläsarens persistenta lagring.
 * @param {Iterable<string>} [initialKeys]
 */
export function createRedactedRevealStore(initialKeys = []) {
 /** @type {Set<string>} */
 const revealed = new Set();
 for (const k of initialKeys) {
  if (typeof k === 'string' && k.trim()) revealed.add(k.trim());
 }

 return {
  /** @param {string} itemKey */
  reveal(itemKey) {
   const key = typeof itemKey === 'string' ? itemKey.trim() : '';
   if (!key) return false;
   const sizeBefore = revealed.size;
   revealed.add(key);
   return revealed.size > sizeBefore;
  },
  /** @param {string} itemKey */
  hide(itemKey) {
   const key = typeof itemKey === 'string' ? itemKey.trim() : '';
   if (!key) return false;
   return revealed.delete(key);
  },
  /** @param {string} itemKey */
  toggle(itemKey) {
   const key = typeof itemKey === 'string' ? itemKey.trim() : '';
   if (!key) return false;
   if (revealed.has(key)) {
    revealed.delete(key);
    return false;
   }
   revealed.add(key);
   return true;
  },
  clear() {
   revealed.clear();
  },
  /** @param {string} itemKey */
  isRevealed(itemKey) {
   const key = typeof itemKey === 'string' ? itemKey.trim() : '';
   return key ? revealed.has(key) : false;
  },
  listRevealed() {
   return [...revealed];
  },
  count() {
   return revealed.size;
  }
 };
}
