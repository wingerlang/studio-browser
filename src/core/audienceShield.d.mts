export declare const AUDIENCE_SHIELD_MODES: readonly string[];
/**
 * Normaliserar valt skyddsläge till `'strict'` eller `'redacted'` (default `'strict'`).
 * @param {unknown} raw
 * @returns {'strict' | 'redacted'}
 */
export declare function normalizeAudienceShieldMode(raw: unknown): 'strict' | 'redacted';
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
export declare function resolveEffectiveShieldMode({ active, requestedMode, liveStageActive }?: {
    active?: boolean;
    requestedMode?: unknown;
    liveStageActive?: boolean;
}): {
    active: boolean;
    mode: 'strict' | 'redacted';
    forcedStrictByLive: boolean;
    isStrictZeroLeak: boolean;
    isRedactedInteractive: boolean;
};
/**
 * Skapar en ren minnesbaserad avtäckningslista för Suddat läge.
 * Sparar aldrig känsliga ID:n i webbläsarens persistenta lagring.
 * @param {Iterable<string>} [initialKeys]
 */
export declare function createRedactedRevealStore(initialKeys?: Iterable<string>): {
    /** @param {string} itemKey */
    reveal(itemKey: string): boolean;
    /** @param {string} itemKey */
    hide(itemKey: string): boolean;
    /** @param {string} itemKey */
    toggle(itemKey: string): boolean;
    clear(): void;
    /** @param {string} itemKey */
    isRevealed(itemKey: string): boolean;
    listRevealed(): string[];
    count(): number;
};
