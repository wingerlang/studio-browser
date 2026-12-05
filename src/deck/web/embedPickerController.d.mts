export declare function renderEmbedPickerListHtml(el: any, rooms?: any): any;
export declare function renderEmbedPickerHtml(el: any, slide: any, { isOverlay }?: {
    isOverlay?: boolean | undefined;
}): string;
export declare function refreshDeckEmbedPickerList(el: any): void;
export declare function showDeckEmbedPickerError(el: any, message: any): void;
export declare function createAndBindDeckEmbedRoom(el: any, slide: any, rawTool: any): Promise<void>;
export declare function bindDeckEmbedFromInput(el: any, slide: any, rawValue: any): Promise<void>;
export declare function bindDeckEmbedPickerEvents(el: any, embedHost: any, slide: any): void;
export declare function buildDeckInlinePickerOptions(el: any, slide: any, freeBlock?: null): {
    server: any;
    getHeaders: () => any;
    shadowRoot: any;
    enableSlash: boolean;
    onOpenFinder: () => any;
    onOpenView: (view: any) => any;
    onInsertImage: (item: any) => void;
    onUploadImage: (file: any) => Promise<void>;
    getExtraItems: (mode: any) => ({
        kind: string;
        actionId: string;
        payload: string;
        label: string;
        detail: string;
    } | {
        actionId?: undefined;
        kind: string;
        label: string;
        detail: any;
        insertText: string;
    } | {
        insertText?: undefined;
        kind: string;
        actionId: string;
        label: string;
        detail: string;
    })[];
    onAction: (item: any, { el: targetEl }: {
        el: any;
    }) => void;
};
