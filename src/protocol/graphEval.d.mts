export declare function createGraphFormulaResolver(ctx?: {}): {
    resolveGraphReference: (rawOrParsed: any, overrideCtx?: null) => any;
};
/** Utvärdera ett enskilt uttryck eller referens mot Concept Graph. */
export declare function evaluateGraphExpression(expr: any, ctx?: {}): {
    display?: undefined;
    value?: undefined;
    blocked?: undefined;
    error?: undefined;
    matched: boolean;
    ok: boolean;
    rawResult?: undefined;
} | {
    blocked?: undefined;
    error?: undefined;
    matched: boolean;
    ok: boolean;
    rawResult: any;
    value: any;
    display: string;
} | {
    value?: undefined;
    rawResult?: undefined;
    matched: boolean;
    ok: boolean;
    blocked: boolean;
    error: any;
    display: string;
} | {
    value?: undefined;
    blocked?: undefined;
    rawResult?: undefined;
    matched: boolean;
    ok: boolean;
    error: any;
    display: any;
};
/**
 * Utvärderar rena matematik-/stränguttryck och inbyggda datum-/tidskonstanter synkront utan serveranrop.
 */
export declare function evaluateSyncMathOrBuiltin(expr: any, ctx?: {}): {
    display?: undefined;
    value?: undefined;
    blocked?: undefined;
    error?: undefined;
    matched: boolean;
    ok: boolean;
    rawResult?: undefined;
} | {
    blocked?: undefined;
    error?: undefined;
    matched: boolean;
    ok: boolean;
    rawResult: any;
    value: any;
    display: string;
} | {
    value?: undefined;
    rawResult?: undefined;
    matched: boolean;
    ok: boolean;
    blocked: boolean;
    error: any;
    display: string;
} | {
    value?: undefined;
    blocked?: undefined;
    rawResult?: undefined;
    matched: boolean;
    ok: boolean;
    error: any;
    display: any;
};
/**
 * Löser upp alla {{...}}-uttryck, [[ref:...]]-taggar och fristående @konst.* / @hh:mm / @tid / @datum / @vecka i valfri text
 * med säkerhet (org vs QR-gäst) och utan att röra vanliga Deck-tokens som {{office.name}}.
 */
export declare function resolveGraphText(text: any, ctx?: {}): {
    text: string;
    refs: {
        raw: string;
        display: any;
        value: any;
        blocked: boolean;
        error: any;
    }[];
};
