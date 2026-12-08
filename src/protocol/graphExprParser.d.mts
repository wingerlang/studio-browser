export declare class GraphBlockedError extends Error {
    code: string;
    constructor(display?: string, code?: string);
}
export declare class GraphCycleError extends Error {
    constructor();
}
export declare class GraphRefError extends Error {
    constructor(code?: string);
}
export declare function tokenizeGraphExpr(expr: any): ({
    percent?: undefined;
    type: string;
    value: any;
} | {
    type: string;
    value: number;
    percent: boolean;
})[] | null;
export declare function toNum(v: any): number;
export declare function extractColumnNumbers(arg: any, colName?: null): number[];
export declare function evalGraphFilter(table: any, predTokens: any): any;
export declare function hasGraphExpressionConstructs(raw: any, tokens: any): any;
