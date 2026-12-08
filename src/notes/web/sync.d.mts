/**
 * Skapar en nyckelstyrd throttle (leading + trailing) med explicit flush/clear.
 * Första ändringen inom ett fönster sänds direkt; snabba efterföljande ändringar
 * samlas ihop och skickas efter högst `delayMs` ms.
 * @param {{
 *   delayMs?: number,
 *   now?: () => number,
 *   setTimer?: (fn: () => void, ms: number) => ReturnType<typeof setTimeout>,
 *   clearTimer?: (id: ReturnType<typeof setTimeout> | null) => void,
 *   onSend?: ((key: string, payload: unknown) => void) | null
 * }} [opts]
 */
export declare function createKeyedThrottle({ delayMs, now, setTimer, clearTimer, onSend }?: {
    delayMs?: number;
    now?: () => number;
    setTimer?: (fn: () => void, ms: number) => ReturnType<typeof setTimeout>;
    clearTimer?: (id: ReturnType<typeof setTimeout> | null) => void;
    onSend?: ((key: string, payload: unknown) => void) | null;
}): {
    schedule: (key: any, payload: any) => void;
    flush: (key?: null) => void;
    clear: () => void;
    pendingCount: () => number;
};
/** Markerar och hävdar engångsbindning på en DOM-nod via `dataset`. */
export declare function claimNotesBind(node: any, key?: string): boolean;
/** Returnerar `container` (om den matchar `selector`) samt alla matchande underordnade noder. */
export declare function querySelfAndAll(container: any, selector: any): any[];
/** Grupperar kollegors live-närvaro per blockId och pageId (exkluderar alltid egen användare). */
export declare function collectRemoteBlockPresence(peers: any, myId?: null): {
    byBlockId: Map<any, any>;
    byPageId: Map<any, any>;
};
