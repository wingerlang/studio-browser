export declare function getBoardConnectorBox(el: any, id: any): {
    x: any;
    y: any;
    w: any;
    h: any;
} | null;
export declare function computeBoardConnectorPath(fromBox: any, toBox: any, routing?: string): {
    d: string;
    mx: number;
    my: number;
};
export declare function previewBoardConnectorD(el: any, wx: any, wy: any): string;
export declare function renderBoardConnectorPreview(el: any, wx: any, wy: any): void;
export declare function updateBoardConnectorHighlights(el: any): void;
export declare function renderBoardConnectors(el: any): void;
export declare function renderBoardConnBar(el: any): void;
export declare function renderBoardConnectHint(el: any): void;
export declare function renderBoardEmbeds(el: any): void;
