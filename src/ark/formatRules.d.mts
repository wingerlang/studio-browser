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
    op: string;
    value: string;
    value2: string;
    bg: string;
    bold: boolean;
    enabled: boolean;
};
export declare function ruleMatchesScope(rule: any, colIdx: any, rowIdx: any, sheet: any): boolean;
export declare function evaluateFormatRule(rule: any, cell: any, evalRec: any): boolean;
export declare function resolveRuleToneColors(toneSpec: any, themeId?: string, themeMode?: null): {
    bgHex: string;
    inkHex: string;
    label: any;
} | null;
export declare function resolveCellConditionalStyle(sheet: any, colIdx: any, rowIdx: any, key: any, cell: any, evalRec: any, themeId?: string, themeMode?: null): {
    ruleId: any;
    bgHex: string;
    inkHex: string;
    bold: boolean;
} | null;
export declare function describeFormatRule(rule: any, sheet?: null): string;
