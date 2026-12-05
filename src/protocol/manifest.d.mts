export declare function normalizeReducerResult(prevDoc: any, rawResult: any): {
    ok: boolean;
    error: any;
    state?: undefined;
} | {
    error?: undefined;
    ok: boolean;
    state: any;
};
export declare function truncateSummaryText(text: any, maxTokens?: number): string;
/**
 * Definierar ett självbeskrivande manifest för ett Concept-verktyg.
 * Samma validering driver UI, CLI (`concept`), MCP (`concept mcp`) och AI (`Ctrl+J`).
 */
export declare function defineToolManifest({ tool, version, label, summary, facilitateCapabilities, ops, apply, summarize }: {
    apply: any;
    facilitateCapabilities?: never[] | undefined;
    label?: any;
    ops?: {} | undefined;
    summarize: any;
    summary?: string | undefined;
    tool: any;
    version?: number | undefined;
}): {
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
        facilitateCapabilities: readonly string[];
        ops: {};
    };
};
