export declare const BLOCK_OPS: {
    'slide.addFreeBlock'(state: any, op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            slides: boolean;
        };
    };
    'slide.updateFreeBlock'(state: any, op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            slides: boolean;
        };
    };
    'slide.deleteFreeBlock'(state: any, op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            slides?: undefined;
        };
    } | {
        ok: boolean;
        state: any;
        touched: {
            slides: boolean;
        };
    };
    'slide.reorderFreeBlock'(state: any, op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            slides: boolean;
        };
    };
    'slide.moveBlocks'(state: any, op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            slides: boolean;
        };
    };
    'slide.deleteBlocks'(state: any, op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            slides?: undefined;
        };
    } | {
        ok: boolean;
        state: any;
        touched: {
            slides: boolean;
        };
    };
    'slide.duplicateFreeBlocks'(state: any, op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            slides: boolean;
        };
    };
};
