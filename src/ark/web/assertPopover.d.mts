/**
 * Renderar kompakt statuspiller i formelfältet när minst en kontroll finns på arket.
 * @param {{ total?: number, passed?: number, failed?: number } | null} summary
 * @param {boolean} [open]
 * @returns {string}
 */
export declare function renderAssertPillHtml(summary: {
    total?: number;
    passed?: number;
    failed?: number;
} | null, open?: boolean): string;
/**
 * Renderar popover med lista över samtliga =ASSERT / =KONTROLL-celler och snabb infogning.
 * @param {{ summary?: { total?: number, passed?: number, failed?: number, items?: any[] } | null, canEdit?: boolean }} [opts]
 * @returns {string}
 */
export declare function renderAssertPopoverHtml({ summary, canEdit }?: {
    summary?: {
        total?: number;
        passed?: number;
        failed?: number;
        items?: any[];
    } | null;
    canEdit?: boolean;
}): string;
/**
 * Kopplar klickhändelser inuti modellkontroll-popoveren.
 * @param {{ popEl?: HTMLElement | null, onJumpCell?: (sheetId: string, key: string) => void, onQuickAdd?: () => void }} [opts]
 */
export declare function wireAssertPopover({ popEl, onJumpCell, onQuickAdd }?: {
    popEl?: HTMLElement | null;
    onJumpCell?: (sheetId: string, key: string) => void;
    onQuickAdd?: () => void;
}): void;
