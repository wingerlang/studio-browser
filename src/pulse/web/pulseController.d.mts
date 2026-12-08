export declare const LOCKED_PULSE_OPS: Set<string>;
export declare function connectPulseRealtime(host: any): void;
export declare function buildPulseUndoEntry(host: any, operation: any): {
    undo: () => any;
    redo: () => any;
} | null;
export declare function handlePulseCommandCollect(host: any, e: any): void;
export declare function applyPulseSearchState(host: any): void;
export declare function handlePulseFreePointerDown(host: any, stage: any, e: any): void;
export declare function wirePulseBodyAfterRender(host: any, q: any, qResps: any, { typingWord, typingInline, typingFree }: {
    typingFree: any;
    typingInline: any;
    typingWord: any;
}): void;
export declare function wirePulseBarClick(host: any): void;
