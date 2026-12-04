export declare const TOOL_CONNECT_TIMEOUT_MS = 4000;
export declare const DECK_CONNECT_TIMEOUT_MS = 4000;
/** Avgör om Deck ska starta i presentationsläge (aldrig sparat i localStorage). */
export declare function resolveInitialDeckPresenting({ inStudio, search }?: {
    inStudio?: boolean | undefined;
    search?: string | undefined;
}): boolean;
/** Bygger visningsmodell för laddnings- och 4 s räddningsvy när valfritt verktyg saknar dokument. */
export declare function describeToolPendingView({ tool, timedOut, error, roomId, creating }?: {
    creating?: boolean | undefined;
    error?: string | undefined;
    roomId?: string | undefined;
    timedOut?: boolean | undefined;
    tool?: string | undefined;
}): {
    mode: string;
    title: any;
    detail: string;
    creating?: undefined;
} | {
    mode: string;
    title: any;
    detail: string;
    creating: boolean;
};
/** Bakåtkompatibelt alias för Deck. */
export declare function describeDeckPendingView(opts?: {}): {
    mode: string;
    title: any;
    detail: string;
    creating?: undefined;
} | {
    mode: string;
    title: any;
    detail: string;
    creating: boolean;
};
