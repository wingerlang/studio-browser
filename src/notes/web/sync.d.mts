/**
 * Skapar en nyckelstyrd throttle (leading + trailing) med explicit flush/clear.
 * Första ändringen inom ett fönster sänds direkt; snabba efterföljande ändringar
 * samlas ihop och skickas efter högst `delayMs` ms.
 */
export declare function createKeyedThrottle({ delayMs, now, setTimer, clearTimer, onSend }?: {
    clearTimer?: ((id: any) => void) | undefined;
    delayMs?: number | undefined;
    now?: (() => number) | undefined;
    setTimer?: ((fn: any, ms: any) => number) | undefined;
}): {
    schedule: (key: any, payload: any) => void;
    flush: (key?: null) => void;
    clear: () => void;
    pendingCount: () => number;
};
/** Grupperar kollegors live-närvaro per blockId och pageId (exkluderar alltid egen användare). */
export declare function collectRemoteBlockPresence(peers: any, myId?: null): {
    byBlockId: Map<any, any>;
    byPageId: Map<any, any>;
};
