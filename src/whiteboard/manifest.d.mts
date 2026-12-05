export declare const WHITEBOARD_MANIFEST: {
    tool: any;
    version: number;
    label: any;
    summary: string;
    facilitateCapabilities: readonly string[];
    ops: {};
    maxRisk: (opsList?: any[]) => string;
    validate: (doc: any, op: any, actor?: {
        id: string;
        name: string;
        role: string;
    }) => {
        ok: boolean;
        error: any;
        state?: undefined;
    } | {
        ok: boolean;
        state: any;
        error?: undefined;
    };
    dryRunBatch: (doc: any, opsList?: any[], actor?: {
        id: string;
        name: string;
        role: string;
    }) => {
        ok: boolean;
        error: string;
        failedIndex: number;
        failedOp?: undefined;
        maxRisk?: undefined;
        state?: undefined;
        count?: undefined;
    } | {
        ok: boolean;
        error: any;
        failedIndex: number;
        failedOp: any;
        maxRisk?: undefined;
        state?: undefined;
        count?: undefined;
    } | {
        failedIndex?: undefined;
        failedOp?: undefined;
        ok: boolean;
        count: number;
        maxRisk: string;
        state: any;
        error?: undefined;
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
        facilitateCapabilities: readonly string[];
        ops: {};
    };
};
