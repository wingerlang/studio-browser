import { gatherBoardItems } from './modelLayout.mjs';
export declare const TAB_OPS: {
    'tab.create'(state: any, op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            all: boolean;
        };
    };
    'tab.visibility'(state: any, op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            all: boolean;
        };
    };
    'tab.merge'(state: any, op: any, actor: any, at?: number): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            all?: undefined;
        };
    } | {
        ok: boolean;
        state: any;
        touched: {
            all: boolean;
        };
    };
    'tab.rename'(state: any, op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            all: boolean;
        };
    };
    'tab.clear'(state: any, op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            all: boolean;
        };
    };
    'tab.delete'(state: any, op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            all: boolean;
        };
    };
    'board.gather': typeof gatherBoardItems;
};
