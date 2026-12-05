declare function sameId(a: any, b: any): boolean;
/**
 * Skapar ett YATA Text CRDT-dokument för en enskild textström (t.ex. Notes-block eller Deck-fält).
 */
export declare function createCrdtText({ clientId, initialText }?: {
    clientId?: string | undefined;
    initialText?: string | undefined;
}): {
    clientId: string;
    seedFromText: (text: any) => boolean;
    insertAt: (index: any, text: any) => {
        kind: string;
        id: (string | number)[];
        originLeft: any;
        originRight: any;
        char: string;
    }[];
    deleteAt: (index: any, length: any) => {
        kind: string;
        target: any[];
    }[];
    applyDiff: (nextText: any) => {
        changed: boolean;
        ops: ({
            kind: string;
            id: (string | number)[];
            originLeft: any;
            originRight: any;
            char: string;
        } | {
            kind: string;
            target: any[];
        })[];
        text: string;
    };
    applyUpdate: (ops?: any[]) => {
        applied: any[];
        changed: boolean;
        text: string;
    };
    compactTombstones: () => {
        removed: number;
        remaining: number;
    };
    captureCaretAnchor: (visibleOffset: any) => {
        leftId: any;
        rightId: any;
        fallbackOffset: number;
    };
    resolveCaretAnchor: (anchor: any) => number;
    toString: () => string;
    getStateVector: () => {};
    getOpsSince: (remoteVector?: {}) => ({
        target?: undefined;
        kind: string;
        id: any[];
        originLeft: any[] | null;
        originRight: any[] | null;
        char: any;
    } | {
        id?: undefined;
        originLeft?: undefined;
        originRight?: undefined;
        char?: undefined;
        kind: string;
        target: any[];
    })[];
    hasPending: () => boolean;
    sameId: typeof sameId;
};
export {};
