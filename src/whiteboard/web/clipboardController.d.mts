export declare function copySelectedBoardNotes(el: any, e?: null, { overrideNoteIds, overrideSectionId, silentToast }?: {
    overrideNoteIds?: null | undefined;
    overrideSectionId?: null | undefined;
    silentToast?: boolean | undefined;
}): boolean;
export declare function handleBoardCopyEvent(el: any, e: any): void;
export declare function handleBoardPasteEvent(el: any, e: any): void;
export declare function pasteStructuredBoardEntry(el: any, entry: any): Promise<boolean>;
export declare function openBoardClipboardHistory(el: any): void;
export declare function handleBoardCommandCollect(el: any, e: any): void;
export declare function noteToBoardTransferItems(el: any, note: any): {
    sourceTool: string;
    sourceRoomId: any;
    sourceEntityId: any;
    color: any;
    kind: string;
    title: string;
    items: any;
    rows: any;
}[] | {
    sourceTool: string;
    sourceRoomId: any;
    sourceEntityId: any;
    color: any;
    kind: string;
    title: string;
    items: any;
}[] | {
    sourceTool: string;
    sourceRoomId: any;
    sourceEntityId: any;
    color: any;
    kind: string;
    title: string;
}[] | {
    sourceTool: string;
    sourceRoomId: any;
    sourceEntityId: any;
    color: any;
    kind: any;
    title: string;
    text: string;
}[];
export declare function sendBoardItems(el: any, targetTool: any, mode: any, items: any): Promise<{
    ok: boolean;
    fallbackCopied?: undefined;
} | {
    ok: boolean;
    standalone: boolean;
    roomId: any;
    title: any;
    url: any;
} | {
    ok: boolean;
    fallbackCopied: boolean;
} | null>;
export declare function importBoardToolItems(el: any, items: any): Promise<void>;
