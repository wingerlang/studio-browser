export declare function connectNotesRealtime(el: any): void;
export declare function buildNotesUndoEntry(el: any, op: any): {
    undo: () => any;
    redo: () => any;
} | null;
export declare function sendNotesOp(el: any, op: any, { skipHistory, fromLiveSync }?: {
    fromLiveSync?: boolean | undefined;
    skipHistory?: boolean | undefined;
}): boolean;
export declare function revertNotesListBlockToParagraph(el: any, { pageId, blockId, itemId, currentValue, act }: {
    act?: null | undefined;
    blockId: any;
    currentValue?: string | undefined;
    itemId: any;
    pageId: any;
}): boolean;
