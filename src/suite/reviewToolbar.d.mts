export declare function computeWordDiff(before: any, after: any): any[];
/**
 * Beräknar säker placering för textmarkeringsmenyn ovanför eller nedanför markeringen utan att täcka ordet.
 * @param {{
 *   firstRect?: { left?: number, top?: number, bottom?: number, width?: number, height?: number } | null,
 *   lastRect?: { left?: number, top?: number, bottom?: number, width?: number, height?: number } | null,
 *   barWidth?: number,
 *   barHeight?: number,
 *   viewportWidth?: number,
 *   viewportHeight?: number,
 *   preferBelow?: boolean,
 *   gap?: number
 * }} [options]
 */
export declare function computeReviewBarPosition({ firstRect, lastRect, barWidth, barHeight, viewportWidth, viewportHeight, preferBelow, gap }?: {
    firstRect?: {
        left?: number;
        top?: number;
        bottom?: number;
        width?: number;
        height?: number;
    } | null;
    lastRect?: {
        left?: number;
        top?: number;
        bottom?: number;
        width?: number;
        height?: number;
    } | null;
    barWidth?: number;
    barHeight?: number;
    viewportWidth?: number;
    viewportHeight?: number;
    preferBelow?: boolean;
    gap?: number;
}): {
    left: number;
    top: number;
};
/**
 * Attaches a selection-triggered review bar ("Kommentera" / "Föreslå rättning")
 * inside a tool shadow root (or DOM container).
 * @param {HTMLElement | ShadowRoot | null} rootEl
 * @param {{
 *  tool?: string,
 *  hostEl?: HTMLElement | null,
 *  getRoomId?: () => string,
 *  trigger?: 'contextmenu' | 'selection',
 *  getTargetForSelection?: ((sel: { kind: string, text: string, anchorEl: HTMLElement, rect?: DOMRect, range?: Range, inputEl?: HTMLInputElement | HTMLTextAreaElement, start?: number, end?: number }) => Record<string, unknown> | null) | null,
 *  onSubmit?: ((payload: Record<string, unknown>) => unknown) | null
 * }} [opts]
 */
export declare function attachSelectionReviewToolbar(rootEl: HTMLElement | ShadowRoot | null, { tool, hostEl, getRoomId, trigger, getTargetForSelection, onSubmit }?: {
    tool?: string;
    hostEl?: HTMLElement | null;
    getRoomId?: () => string;
    trigger?: 'contextmenu' | 'selection';
    getTargetForSelection?: ((sel: {
        kind: string;
        text: string;
        anchorEl: HTMLElement;
        rect?: DOMRect;
        range?: Range;
        inputEl?: HTMLInputElement | HTMLTextAreaElement;
        start?: number;
        end?: number;
    }) => Record<string, unknown> | null) | null;
    onSubmit?: ((payload: Record<string, unknown>) => unknown) | null;
}): () => void;
