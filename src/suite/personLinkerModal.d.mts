/** Läser sparade ignorerade namn för ett rum/dokument. */
export declare function loadIgnoredPersonKeys(storageKey: any): any[];
/** Sparar ignorerade namn för ett rum/dokument. */
export declare function saveIgnoredPersonKeys(storageKey: any, keys: any): void;
export declare function openPersonLinkerModal(rootEl: any, { title, candidates, directoryOrCatalog, ignoredKeys, initialViewMode, onApply }?: {
    candidates?: never[] | undefined;
    directoryOrCatalog?: never[] | undefined;
    ignoredKeys?: never[] | undefined;
    initialViewMode?: string | undefined;
    onApply?: null | undefined;
    title?: string | undefined;
}): {
    close: () => void;
} | null;
