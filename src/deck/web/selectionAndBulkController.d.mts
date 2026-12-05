export declare function slideToDeckTransferItem(el: any, slide: any): {
    kind: string;
    title: any;
    items: any[];
    color: any;
    sourceTool: string;
    sourceRoomId: any;
    sourceEntityId: any;
} | null;
export declare function sendDeckSlidesTo(el: any, targetTool: any, targetSlides: any): void;
export declare function sendDeckBlocksTo(el: any, targetTool: any, slide: any, freeBlocks: any, layoutKeys: any): void;
export declare function slideHasPersonChips(el: any, slide: any): boolean;
export declare function bulkRewriteDeckPersonViews(el: any, slides: any, viewMode: any): void;
export declare function blockListHasPersonChips(el: any, slide: any, freeBlocks: any, layoutKeys: any): boolean;
export declare function bulkRewriteBlockPersonViews(el: any, slide: any, freeBlocks: any, layoutKeys: any, viewMode: any): void;
export declare function runDeckSpatialLayout(el: any, action: any, blocks: any): Promise<boolean>;
export declare function updateDeckBulkBar(el: any, wrap: any): void;
