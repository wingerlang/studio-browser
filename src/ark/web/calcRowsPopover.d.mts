/**
 * Renderar HTML för popover-inställningar av beräkningsrader.
 * @param {{ prefs?: any, analysis?: { totalFormulaRows?: number, totalFormulaCells?: number } | null }} opts
 * @returns {string}
 */
export declare function renderCalcRowsPopoverHtml({ prefs, analysis }?: {
    prefs?: any;
    analysis?: {
        totalFormulaRows?: number;
        totalFormulaCells?: number;
    } | null;
}): string;
/**
 * Kopplar klick- och växlingshändelser inuti beräkningsradernas popover.
 * @param {{ popEl?: HTMLElement | null, onChange?: (patch: Record<string, unknown>) => void }} [opts]
 */
export declare function wireCalcRowsPopover({ popEl, onChange }?: {
    popEl?: HTMLElement | null;
    onChange?: (patch: Record<string, unknown>) => void;
}): void;
