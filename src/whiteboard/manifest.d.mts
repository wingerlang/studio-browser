export declare const WHITEBOARD_MANIFEST: {
    tool: any;
    version: number;
    label: any;
    summary: string;
    ops: {};
    maxRisk: (opsList?: any[]) => string;
    validate: (doc: any, op: any, actor?: {
        id: string;
        name: string;
        role: string;
    }) => {
        state?: undefined;
        ok: boolean;
        error: any;
    } | {
        error?: undefined;
        ok: boolean;
        state: any;
    };
    dryRunBatch: (doc: any, opsList?: any[], actor?: {
        id: string;
        name: string;
        role: string;
    }) => {
        state?: undefined;
        ok: boolean;
        error: string;
        failedIndex: number;
        failedOp?: undefined;
        count?: undefined;
        maxRisk?: undefined;
    } | {
        state?: undefined;
        ok: boolean;
        error: any;
        failedIndex: number;
        failedOp: any;
        count?: undefined;
        maxRisk?: undefined;
    } | {
        error?: undefined;
        failedIndex?: undefined;
        failedOp?: undefined;
        ok: boolean;
        count: number;
        maxRisk: string;
        state: any;
    };
    summarize: (doc: any, opts?: {}) => {
        tool: any;
        id: any;
        title: any;
        seq: number;
        maxTokens: number;
        data: any;
        markdown: string;
    };
    toJsonSchema(): {
        tool: any;
        version: number;
        label: any;
        summary: string;
        ops: {};
    };
};
