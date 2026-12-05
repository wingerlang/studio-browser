export declare function getDeckStageRect(el: any): {
    width: any;
    height: any;
};
export declare function copySelectedDeckFreeBlocks(el: any, e?: null, { overrideBlockIds, silentToast }?: {
    overrideBlockIds?: null | undefined;
    silentToast?: boolean | undefined;
}): boolean;
export declare function copyDeckLayoutBlock(el: any, key: any, blockEl?: null, e?: null, { silentToast }?: {
    silentToast?: boolean | undefined;
}): boolean;
export declare function copyDeckSlides(el: any, slides: any, e?: null, { silentToast }?: {
    silentToast?: boolean | undefined;
}): boolean;
export declare function handleDeckCopyEvent(el: any, e: any): void;
export declare function pasteClipboardEntryAsFreeBlocks(el: any, entry: any): Promise<boolean>;
export declare function pasteDeckSlideEntry(el: any, entry: any): Promise<boolean>;
export declare function handleDeckPasteEvent(el: any, e: any): void;
export declare function openDeckClipboardHistory(el: any): void;
export declare function handleDeckCommandCollect(el: any, e: any): void;
