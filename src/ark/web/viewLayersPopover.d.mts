/**
 * Renderar HTML för visningslager-popoveren i Concept | Ark.
 * @param {{ layers?: any, chartCount?: number, formulaCount?: number, allowReactions?: boolean, canToggleReactions?: boolean, hasHistory?: boolean, timelineOpen?: boolean }} [opts]
 * @returns {string}
 */
export declare function renderViewLayersPopoverHtml({ layers, chartCount, formulaCount, allowReactions, canToggleReactions, hasHistory, timelineOpen }?: {
    layers?: any;
    chartCount?: number;
    formulaCount?: number;
    allowReactions?: boolean;
    canToggleReactions?: boolean;
    hasHistory?: boolean;
    timelineOpen?: boolean;
}): string;
/**
 * Kopplar klick- och kryssrutehändelser i visningslager-popoveren.
 * @param {{ popEl?: HTMLElement | null, onPreset?: (id: string) => void, onToggle?: (key: string, checked: boolean) => void, onToggleReactions?: (enabled: boolean) => void, onToggleTimeline?: () => void, onReset?: () => void }} [opts]
 */
export declare function wireViewLayersPopover({ popEl, onPreset, onToggle, onToggleReactions, onToggleTimeline, onReset }?: {
    popEl?: HTMLElement | null;
    onPreset?: (id: string) => void;
    onToggle?: (key: string, checked: boolean) => void;
    onToggleReactions?: (enabled: boolean) => void;
    onToggleTimeline?: () => void;
    onReset?: () => void;
}): void;
