/**
 * Renderar HTML för smart cell-sammanslagning med kontextförslag och förhandsvisning.
 * @param {{ rangeRef: string, analysis: { contextLabel: string, options: Array<{id: string, label: string, previewRaw: string, previewDisplay: string, recommended?: boolean}> } }} opts
 * @returns {string}
 */
export declare function renderMergePopoverHtml({ rangeRef, analysis }: {
    rangeRef: string;
    analysis: {
        contextLabel: string;
        options: Array<{
            id: string;
            label: string;
            previewRaw: string;
            previewDisplay: string;
            recommended?: boolean;
        }>;
    };
}): string;
/**
 * Kopplar klick- och tangentbordshändelser i sammanslagnings-popoveren.
 * @param {{ popEl: HTMLElement | null, onSelectStrategy?: (id: string) => void, onCustomSeparator?: (sep: string) => void, onClose?: () => void }} [opts]
 */
export declare function wireMergePopover({ popEl, onSelectStrategy, onCustomSeparator, onClose }?: {
    popEl: HTMLElement | null;
    onSelectStrategy?: (id: string) => void;
    onCustomSeparator?: (sep: string) => void;
    onClose?: () => void;
}): void;
