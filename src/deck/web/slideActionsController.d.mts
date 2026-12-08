export declare function openDeckFinder(el: any): void;
export declare function promptDeckImportPptx(el: any): void;
export declare function pushDeckSnapshotUndo(el: any, label: any, beforeSnap: any): void;
export declare function commitDeckBatchOps(el: any, ops: any, label?: string): Promise<boolean>;
export declare function getDeckAiContext(el: any): {
    tool: string;
    docId: any;
    doc: any;
    focusId: any;
    catalog: any;
    canEdit: boolean;
};
export declare function applyDeckAiBatch(el: any, ops: any, { label }?: {
    label?: string | undefined;
}): Promise<{
    count?: undefined;
    ok: boolean;
    error: any;
} | {
    error?: undefined;
    ok: boolean;
    count: number;
}>;
export declare function syncDeckBlockSelectionClasses(el: any): void;
export declare function commitDeckEditableAndKeepSelected(el: any, node: any): void;
export declare function focusDeckEditableElement(el: any, node: any, { atEnd }?: {
    atEnd?: boolean | undefined;
}): void;
export declare function focusFirstSelectedDeckEditable(el: any): boolean;
export declare function duplicateSelectedDeckFreeBlocks(el: any, dx?: number, dy?: number): Promise<void>;
export declare function deleteSelectedDeckFreeBlocks(el: any): Promise<void>;
export declare function nudgeSelectedDeckBlocks(el: any, key: any, stepPx?: number): Promise<void>;
export declare function addDeckSmartSlidePreset(el: any, presetId: any, afterId: any): Promise<void>;
export declare function insertDeckFreeBlockAt(el: any, slide: any, kind: any, clientX: any, clientY: any): Promise<void>;
export declare function getDeckRevealTotal(el: any, slide: any): any;
export declare function stepDeckSlide(el: any, delta: any): void;
export declare function checkNewDeckReactions(el: any): void;
export declare function updateDeckTimerChip(el: any): void;
export declare function syncDeckLiveClockTimer(el: any, slide: any): void;
export declare function updateDeckOnlineChips(el: any): void;
export declare function showDeckToast(el: any, message: any, durationMs?: number): void;
export declare function applyDeckSuggestedEdit(el: any, review: any): Promise<boolean>;
