export declare function copyMindmapSelectedNodes(host: any, e?: null, { overrideIds, silentToast }?: {
    overrideIds?: null | undefined;
    silentToast?: boolean | undefined;
}): boolean;
export declare function handleMindmapCopyEvent(host: any, e: any): void;
export declare function pasteMindmapClipboardEntry(host: any, entry: any): Promise<boolean>;
export declare function handleMindmapPasteEvent(host: any, e: any): void;
export declare function collectMindmapSubtreeItems(host: any, nodeId?: null): any;
export declare function addMindmapNode(host: any, anchorId: any, { dir }?: {
    dir?: string | undefined;
}): void;
export declare function addMindmapNodeAtClientPoint(host: any, clientX: any, clientY: any): void;
export declare function buildMindmapUndoEntry(host: any, operation: any): {
    undo: () => any;
    redo: () => any;
} | null;
