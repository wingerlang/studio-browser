/**
 * Skapar en tillståndsmaskin för hover-intent baserad på både stilleståndstid och pekarhastighet.
 * Anropar `onIntent(target)` först när pekaren har stannat upp eller rört sig långsamt inom `maxDriftPx` under `delayMs`.
 */
export declare function createHoverIntent({ delayMs, maxSpeedPxPerSec, maxDriftPx, now, setTimer, clearTimer, onIntent }?: {
    clearTimer?: ((id: any) => void) | undefined;
    delayMs?: number | undefined;
    maxDriftPx?: number | undefined;
    maxSpeedPxPerSec?: number | undefined;
    now?: (() => number) | undefined;
    onIntent?: null | undefined;
    setTimer?: ((fn: any, ms: any) => number) | undefined;
}): {
    enter: (target: any, x?: null, y?: null) => void;
    move: (target: any, x?: null, y?: null) => void;
    leave: (target: any) => void;
    cancel: () => void;
    destroy: () => void;
    getPendingTarget: () => any;
};
/**
 * Sätter CSS-klassen `is-pointer-moving` på `targetEl` medan muspekaren är i snabb rörelse över `rootEl`,
 * och tar bort den efter `settleMs` i stillestånd (eller direkt vid `pointerdown`/`pointerleave`).
 */
export declare function attachPointerMotionGuard(rootEl: any, { targetEl, className, speedThresholdPxPerSec, settleMs, now, setTimer, clearTimer }?: {
    className?: string | undefined;
    clearTimer?: ((id: any) => void) | undefined;
    now?: (() => number) | undefined;
    setTimer?: ((fn: any, ms: any) => number) | undefined;
    settleMs?: number | undefined;
    speedThresholdPxPerSec?: number | undefined;
    targetEl?: any;
}): () => void;
