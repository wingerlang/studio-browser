/**
 * Renderar HTML för smart cell-sammanslagning med kontextförslag och förhandsvisning.
 * @param {{ rangeRef: string, fullRangeRef?: string | null, populatedRangeRef?: string | null, scope?: 'populated' | 'full', analysis: { contextLabel: string, options: Array<{id: string, label: string, previewRaw: string, previewDisplay: string, recommended?: boolean}> } }} opts
 * @returns {string}
 */
export declare function renderMergePopoverHtml({ rangeRef, fullRangeRef, populatedRangeRef, scope, analysis }: {
    rangeRef: string;
    fullRangeRef?: string | null;
    populatedRangeRef?: string | null;
    scope?: 'populated' | 'full';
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
 * @param {{ popEl?: HTMLElement | null, onSelectScope?: (scope: 'populated' | 'full') => void, onSelectStrategy?: (id: string) => void, onCustomSeparator?: (sep: string) => void, onClose?: () => void }} [opts]
 */
export declare function wireMergePopover({ popEl, onSelectScope, onSelectStrategy, onCustomSeparator, onClose }?: {
    popEl?: HTMLElement | null;
    onSelectScope?: (scope: 'populated' | 'full') => void;
    onSelectStrategy?: (id: string) => void;
    onCustomSeparator?: (sep: string) => void;
    onClose?: () => void;
}): void;
