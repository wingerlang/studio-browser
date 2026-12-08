/** Avgör om ett DOM-element ska få automatisk @/{{//link//data//sum//img-autocomplete. */
export declare function isEligibleRefTarget(el: any): boolean;
export declare function matchTriggerInText(before: any, after: any, pos: any, { enableSlash }?: {
    enableSlash?: boolean | undefined;
}): {
    mode: string;
    start: number;
    end: any;
    query: any;
    hasClosing: any;
    placeCaretInsideMustache: boolean;
} | {
    hasClosing?: undefined;
    placeCaretInsideMustache?: undefined;
    mode: any;
    start: number;
    end: any;
    query: any;
} | null;
/**
 * Kopplar delegerad @-, {{-, /link-, /data-, /sum- och /img-autocomplete automatiskt på hela ShadowRoot
 * för alla kompatibla textfält och contenteditable-block.
 */
export declare function attachRootRefPicker(shadowRoot: any, { server, getServer, getHeaders, popoverHostEl, queryDocs, onOpenFinder, onOpenView, onInsert, onInsertImage, onUploadImage, onSelectItem, getExtraItems, enableSlash, onAction, humanMentions, resolveToken, preserveContextTokens }?: {
    enableSlash?: boolean | undefined;
    getExtraItems?: null | undefined;
    getHeaders?: null | undefined;
    getServer?: null | undefined;
    humanMentions?: boolean | undefined;
    onAction?: null | undefined;
    onInsert?: null | undefined;
    onInsertImage?: null | undefined;
    onOpenFinder?: null | undefined;
    onOpenView?: null | undefined;
    onSelectItem?: null | undefined;
    onUploadImage?: null | undefined;
    popoverHostEl?: null | undefined;
    preserveContextTokens?: boolean | undefined;
    queryDocs?: null | undefined;
    resolveToken?: null | undefined;
    server?: string | undefined;
}): () => void;
/**
 * Kopplar tyst @-, {{-, /link-, /data-, /sum- och /img-autocomplete på ett enskilt textfält (<input>, <textarea> eller [contenteditable]).
 */
export declare function attachRefPicker(el: any, { server, getHeaders, shadowRoot, onOpenFinder, onOpenView, onInsert, onInsertImage, onUploadImage, onSelectItem, getExtraItems, enableSlash, onAction, humanMentions, resolveToken, preserveContextTokens }?: {
    enableSlash?: boolean | undefined;
    getExtraItems?: null | undefined;
    getHeaders?: null | undefined;
    humanMentions?: boolean | undefined;
    onAction?: null | undefined;
    onInsert?: null | undefined;
    onInsertImage?: null | undefined;
    onOpenFinder?: null | undefined;
    onOpenView?: null | undefined;
    onSelectItem?: null | undefined;
    onUploadImage?: null | undefined;
    preserveContextTokens?: boolean | undefined;
    resolveToken?: null | undefined;
    server?: string | undefined;
    shadowRoot?: null | undefined;
}): () => void;
