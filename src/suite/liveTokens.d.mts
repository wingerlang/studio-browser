/**
 * Kopplar ett lättviktigt ticker-intervall till `rootEl` som uppdaterar `.c-chip-lbl` in-place
 * för live-klockor (`.c-chip[data-live-clock]`) och timer-/nedräkningstokens (`[data-live-timer]`, `[data-live-countdown]`).
 */
export declare function attachLiveTokenTicker(rootEl: any, { getRoomTimer, getWidgetState, now, onTick }?: {
    getRoomTimer?: null | undefined;
    getWidgetState?: null | undefined;
    now?: (() => number) | undefined;
    onTick?: null | undefined;
}): {
    refresh: () => void;
    disconnect: () => void;
    tick: () => void;
    getIntervalMs: () => number;
};
