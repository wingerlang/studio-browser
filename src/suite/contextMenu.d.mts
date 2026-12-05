/**
 * Visar en anpassad kontextmeny vid (x, y) inuti root/document och klämmer den inom viewport.
 * @param {HTMLElement | ShadowRoot} root
 * @param {{
 *   x?: number,
 *   y?: number,
 *   title?: string,
 *   items?: Array<{
 *     id?: string,
 *     label?: string,
 *     hint?: string,
 *     divider?: boolean,
 *     header?: string,
 *     danger?: boolean,
 *     disabled?: boolean,
 *     onSelect?: () => void
 *   }>
 * }} [config]
 */
export declare function openContextMenu(root: HTMLElement | ShadowRoot, { x, y, title, items }?: {
    x?: number;
    y?: number;
    title?: string;
    items?: Array<{
        id?: string;
        label?: string;
        hint?: string;
        divider?: boolean;
        header?: string;
        danger?: boolean;
        disabled?: boolean;
        onSelect?: () => void;
    }>;
}): () => void;
