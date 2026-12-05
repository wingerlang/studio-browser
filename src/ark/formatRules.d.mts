export declare const FORMAT_RULE_OPS: readonly ({
    id: string;
    label: string;
    needsValue: boolean;
    needsValue2?: undefined;
} | {
    id: string;
    label: string;
    needsValue: boolean;
    needsValue2: boolean;
})[];
export declare const FORMAT_RULE_METRICS: readonly string[];
export declare const SEMANTIC_RULE_TONES: readonly {
    id: string;
    label: string;
    darkBg: string;
    lightBg: string;
    darkHex: string;
    lightHex: string;
}[];
export declare function normalizeRuleScope(rawScope: any, fallbackCol?: number): string;
export declare function normalizeFormatRule(raw?: {}, { fallbackCol, existing }?: {
    existing?: null | undefined;
    fallbackCol?: number | undefined;
}): {
    id: string;
    scope: string;
    metric?: string | undefined;
    op: string;
    value: string;
    value2: string;
    bg: string;
    bold: boolean;
    enabled: boolean;
};
export declare function ruleMatchesScope(rule: any, colIdx: any, rowIdx: any, sheet: any): boolean;
export declare function evaluateFormatRule(rule: any, cell: any, evalRec: any, probDist?: null): boolean;
export declare function resolveRuleToneColors(toneSpec: any, themeId?: string, themeMode?: null): {
    bgHex: string;
    inkHex: string;
    label: any;
} | null;
export declare function resolveCellConditionalStyle(sheet: any, colIdx: any, rowIdx: any, key: any, cell: any, evalRec: any, themeId?: string, themeMode?: null, probDist?: null): {
    ruleId: any;
    bgHex: string;
    inkHex: string;
    bold: boolean;
} | null;
export declare function describeFormatRule(rule: any, sheet?: null): string;
/**
 * Tolka en ultrakort svensk/engelsk regelsträng som "> 0 grön", "< 0 röd fet", "P10 < 0 röd", "rad 7 blå fet".
 * @param {string} text
 * @param {{ defaultScope?: string, activeCol?: number, activeRow?: number }} [opts]
 * @returns {{ ok: boolean, rule?: any, error?: string }}
 */
export declare function parseSimpleRule(text: string, { defaultScope, activeCol, activeRow }?: {
    defaultScope?: string;
    activeCol?: number;
    activeRow?: number;
}): {
    ok: boolean;
    rule?: any;
    error?: string;
};
/**
 * Tolka en eller flera semikolon-separerade regler (t.ex. "> 0 grön; < 0 röd fet").
 * @param {string} text
 * @param {{ defaultScope?: string, activeCol?: number, activeRow?: number }} [opts]
 */
export declare function parseSimpleRules(text: string, opts?: {
    defaultScope?: string;
    activeCol?: number;
    activeRow?: number;
}): {
    ok: boolean;
    rules: never[];
    error: string | undefined;
} | {
    error?: undefined;
    ok: boolean;
    rules: any[];
};
