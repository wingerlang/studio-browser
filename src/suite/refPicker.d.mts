/** Avgör om ett DOM-element ska få automatisk @/{{//link//data//sum//img-autocomplete. */
export declare function isEligibleRefTarget(el: any): boolean;
/**
 * Kopplar delegerad @-, {{-, /link-, /data-, /sum- och /img-autocomplete automatiskt på hela ShadowRoot
 * för alla kompatibla textfält och contenteditable-block.
 */
export declare function attachRootRefPicker(shadowRoot: any, { server, getServer, getHeaders, popoverHostEl, queryDocs, onOpenFinder, onOpenView, onInsert, onInsertImage, onUploadImage, getExtraItems, enableSlash, onAction, humanMentions }?: {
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
    onUploadImage?: null | undefined;
    popoverHostEl?: null | undefined;
    queryDocs?: null | undefined;
    server?: string | undefined;
}): () => void;
/**
 * Kopplar tyst @-, {{-, /link-, /data-, /sum- och /img-autocomplete på ett enskilt textfält (<input>, <textarea> eller [contenteditable]).
 */
export declare function attachRefPicker(el: any, { server, getHeaders, shadowRoot, onOpenFinder, onOpenView, onInsert, onInsertImage, onUploadImage, getExtraItems, enableSlash, onAction, humanMentions }?: {
    enableSlash?: boolean | undefined;
    getExtraItems?: null | undefined;
    getHeaders?: null | undefined;
    humanMentions?: boolean | undefined;
    onAction?: null | undefined;
    onInsert?: null | undefined;
    onInsertImage?: null | undefined;
    onOpenFinder?: null | undefined;
    onOpenView?: null | undefined;
    onUploadImage?: null | undefined;
    server?: string | undefined;
    shadowRoot?: null | undefined;
}): () => void;
