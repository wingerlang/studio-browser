export declare const NOTE_OPS: {
    'note.create'(state: any, op: any, actor: any, at: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            notes: any[];
            sections?: string[] | undefined;
        };
    };
    'note.update'(state: any, op: any, actor: any, at: any): {
        error?: undefined;
        ok: boolean;
    } | {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            notes: any[];
            sections?: any[] | undefined;
        };
    };
    'note.delete'(state: any, op: any, actor: any): {
        error?: undefined;
        ok: boolean;
    } | {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            notes: any[];
            clusters: boolean;
            connectors?: any[] | undefined;
            settings?: boolean | undefined;
        };
    };
    'note.claim'(state: any, op: any, actor: any, at: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            notes: any[];
        };
    };
    'note.release'(state: any, op: any, actor: any, at: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            notes: any[];
        };
    };
    'note.pick'(state: any, op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            notes: any[];
        };
    };
    'note.unpick'(state: any, op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            notes: any[];
        };
    };
    'note.points.set'(state: any, op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            notes: any[];
        };
    };
    'note.merge'(state: any, op: any, actor: any, at: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            notes: any[];
            connectors?: any[] | undefined;
            clusters: boolean;
        };
    };
    'note.react'(state: any, op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            notes: any[];
        };
    };
    'note.comment.add'(state: any, op: any, actor: any, at: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            notes: any[];
        };
    };
    'note.comment.delete'(state: any, op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            notes: any[];
        };
    };
};
