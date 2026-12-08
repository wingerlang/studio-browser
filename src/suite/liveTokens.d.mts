/**
 * Kopplar ett lättviktigt ticker-intervall till `rootEl` som uppdaterar `.c-chip-lbl` in-place
 * för live-klockor (`.c-chip[data-live-clock]`) och timer-/nedräkningstokens (`[data-live-timer]`, `[data-live-countdown]`).
 * @param {HTMLElement | ShadowRoot | null} rootEl
 * @param {{
 *   getRoomTimer?: ((id: string, now?: number) => unknown) | null,
 *   getWidgetState?: ((id: string, now?: number) => unknown) | null,
 *   getRoomContext?: (() => unknown) | null,
 *   now?: (() => number) | number,
 *   onTick?: ((stats: unknown) => void) | null
 * }} [opts]
 */
export declare function attachLiveTokenTicker(rootEl: HTMLElement | ShadowRoot | null, { getRoomTimer, getWidgetState, now, onTick }?: {
    getRoomTimer?: ((id: string, now?: number) => unknown) | null;
    getWidgetState?: ((id: string, now?: number) => unknown) | null;
    getRoomContext?: (() => unknown) | null;
    now?: (() => number) | number;
    onTick?: ((stats: unknown) => void) | null;
}): {
    refresh: () => void;
    disconnect: () => void;
    tick: () => void;
    getIntervalMs: () => number;
};
