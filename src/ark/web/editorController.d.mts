export declare function startInlineEdit(host: any, key: any, initialChar?: null): void;
export declare function commitInlineEdit(host: any, keepFocusOnShell?: boolean, moveDir?: null, { skipRender }?: {
    skipRender?: boolean | undefined;
}): void;
export declare function cancelInlineEdit(host: any): void;
export declare function clearFxDirtyState(host: any): void;
export declare function clearFxPreview(host: any): void;
export declare function clearDeferredFxRender(host: any): void;
export declare function handleShellFxPointerDown(host: any, target: any): void;
export declare function syncFxDirtyFromInput(host: any, val: any): void;
export declare function commitFxEdit(host: any, { moveDir, keepFocusOnShell, fallbackActive, skipRender }?: {
    fallbackActive?: boolean | undefined;
    keepFocusOnShell?: boolean | undefined;
    moveDir?: null | undefined;
    skipRender?: boolean | undefined;
}): boolean;
export declare function cancelFxEdit(host: any): void;
/** Kopplar händelselyssnare för formelfältet (.a-fx-input) och inline-celleditorn (.a-cell-editor). */
export declare function wireFxAndCellEditorEvents(host: any, s: any, sheet: any): void;
