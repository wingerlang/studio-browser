export declare const TOOL_MANIFESTS: {
    whiteboard: {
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
    deck: {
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
    notes: {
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
    ark: {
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
    mindmap: {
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
    pulse: {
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
    source: {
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
    messages: {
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
    studio: {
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
};
export declare function resolveToolName(tool: any): any;
export declare function getToolManifest(tool: any): any;
export declare function listToolManifests(): {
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
}[];
export declare function getAllManifestSchemas(): any;
export declare function summarizeDocument(tool: any, doc: any, opts?: {}): any;
export declare function dryRunDocumentOps(tool: any, doc: any, ops: any, actor: any): any;
