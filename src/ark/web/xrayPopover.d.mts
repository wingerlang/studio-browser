/**
 * Renderar HTML för Röntgen-växlarens popover.
 * @param {{ active?: boolean, lens?: string, analysis?: any, sheet?: any, activeKey?: string }} [opts]
 * @returns {string}
 */
export declare function renderXrayPopoverHtml({ active, lens, analysis, sheet, activeKey }?: {
    active?: boolean;
    lens?: string;
    analysis?: any;
    sheet?: any;
    activeKey?: string;
}): string;
/**
 * Kopplar klickhändelser inuti Röntgen-popoveren.
 * @param {{ popEl?: HTMLElement | null, onSelectLens?: (lens: string) => void, onToggle?: () => void, onJumpCell?: (key: string) => void, onPickTarget?: (key: string) => void }} [opts]
 */
export declare function wireXrayPopover({ popEl, onSelectLens, onToggle, onJumpCell, onPickTarget }?: {
    popEl?: HTMLElement | null;
    onSelectLens?: (lens: string) => void;
    onToggle?: () => void;
    onJumpCell?: (key: string) => void;
    onPickTarget?: (key: string) => void;
}): void;
