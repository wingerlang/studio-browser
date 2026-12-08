export declare const SESSION_OPS: {
    'section.create'(state: any, op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            sections: any[];
            notes: string[];
        };
    };
    'section.update'(state: any, op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            sections: any[];
            notes: any[];
        };
    };
    'section.delete'(state: any, op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            sections: any[];
            notes: string[];
            connectors?: any[] | undefined;
        };
    };
    'connector.create'(state: any, op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            connectors: any[];
        };
    };
    'connector.update'(state: any, op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            connectors: any[];
        };
    };
    'connector.delete'(state: any, op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            connectors: any[];
        };
    };
    'board.title'(state: any, op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            meta: boolean;
        };
    };
    'board.settings'(state: any, op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            all: boolean;
        };
    };
    'round.ghost'(state: any, op: any, actor: any, at: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            settings: boolean;
        };
    };
    'round.reveal'(state: any, _op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            all: boolean;
            reveal: boolean;
            revealed: any[];
        };
    };
    'timer.start'(state: any, op: any, actor: any, at: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            settings: boolean;
        };
    };
    'timer.add'(state: any, op: any, actor: any, at: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            settings: boolean;
        };
    };
    'timer.stop'(state: any, op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            settings: boolean;
            timerDone?: boolean | undefined;
        };
    };
    'phase.set'(state: any, op: any, actor: any, at: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            all: boolean;
        };
    };
    'spotlight.set'(state: any, op: any, actor: any, at: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            settings: boolean;
        };
    };
    'timepoll.start'(state: any, op: any, actor: any, at: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            settings: boolean;
        };
    };
    'timepoll.vote'(state: any, op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            settings: boolean;
        };
    };
    'timepoll.close'(state: any, op: any, actor: any, at: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            settings: boolean;
        };
    };
    'notes.arrange'(state: any, op: any, actor: any, at: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            notes: any[];
            clusters: boolean;
        };
    };
    'magnet.run'(state: any, op: any, actor: any, at: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: any;
    };
    'clusters.clear'(state: any, _op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            notes: string[];
            clusters: boolean;
        };
    };
    'board.load'(state: any, op: any, actor: any, at: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            all: boolean;
        };
    };
    'board.close'(state: any, op: any, actor: any, at: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            meta: boolean;
        };
    };
};
