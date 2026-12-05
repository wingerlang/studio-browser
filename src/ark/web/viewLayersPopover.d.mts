/**
 * Renderar HTML för visningslager-popoveren i Concept | Ark.
 * @param {{ layers?: any, chartCount?: number, formulaCount?: number }} [opts]
 * @returns {string}
 */
export declare function renderViewLayersPopoverHtml({ layers, chartCount, formulaCount }?: {
    layers?: any;
    chartCount?: number;
    formulaCount?: number;
}): string;
/**
 * Kopplar klick- och kryssrutehändelser i visningslager-popoveren.
 * @param {{ popEl: HTMLElement | null, onPreset?: (id: string) => void, onToggle?: (key: string, checked: boolean) => void, onReset?: () => void }} [opts]
 */
export declare function wireViewLayersPopover({ popEl, onPreset, onToggle, onReset }?: {
    popEl: HTMLElement | null;
    onPreset?: (id: string) => void;
    onToggle?: (key: string, checked: boolean) => void;
    onReset?: () => void;
}): void;
