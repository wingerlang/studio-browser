export declare function computeWordDiff(before: any, after: any): any[];
/**
 * Attaches a selection-triggered review bar ("Kommentera" / "Föreslå rättning")
 * inside a tool shadow root (or DOM container).
 */
export declare function attachSelectionReviewToolbar(rootEl: any, { tool, hostEl, getRoomId, getTargetForSelection, onSubmit }?: {
    getRoomId?: (() => "") | undefined;
    getTargetForSelection?: null | undefined;
    hostEl?: null | undefined;
    onSubmit?: null | undefined;
    tool?: string | undefined;
}): () => void;
