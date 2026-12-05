export declare const BUILTIN_RULE_TEMPLATES: readonly ({
    id: string;
    name: string;
    description: string;
    builtin: boolean;
    rules: ({
        op: string;
        value: string;
        bg: string;
        bold: boolean;
        value2?: undefined;
    } | {
        op: string;
        value: string;
        value2: string;
        bg: string;
        bold: boolean;
    })[];
} | {
    id: string;
    name: string;
    description: string;
    builtin: boolean;
    rules: {
        metric: string;
        op: string;
        value: string;
        bg: string;
        bold: boolean;
    }[];
})[];
/**
 * Normalisera en regelmall så den säkert kan sparas i arbetsbok eller personligt bibliotek.
 * @param {any} raw
 * @param {{ existing?: any }} [opts]
 */
export declare function normalizeRuleTemplate(raw?: any, { existing }?: {
    existing?: any;
}): {
    id: string;
    name: string;
    description: string;
    builtin: boolean;
    rules: any;
    updatedAt: number;
};
/**
 * Stämpla en regelmall på en specifik omfattning ('col:N', 'row:N', 'A1:C10', 'all').
 * @param {any} template
 * @param {{ scope?: string, fallbackCol?: number, ruleIds?: string[] }} [opts]
 */
export declare function instantiateRuleTemplate(template: any, { scope, fallbackCol, ruleIds }?: {
    scope?: string;
    fallbackCol?: number;
    ruleIds?: string[];
}): any;
/**
 * Extrahera aktiva regler från ett blad (valfritt filtrerat på scope) till mallregler utan scope.
 * @param {any} sheet
 * @param {{ scope?: string | null }} [opts]
 */
export declare function extractTemplateRulesFromSheet(sheet: any, { scope }?: {
    scope?: string | null;
}): any;
/**
 * Slå samman inbyggda mallar, arbetsbokens mallar och personliga biblioteksmallar.
 * @param {Record<string, any>} [docTemplates]
 * @param {Array<any>} [personalTemplates]
 */
export declare function mergeRuleTemplates(docTemplates?: Record<string, any>, personalTemplates?: Array<any>): any[];
/**
 * Kort hover-sammanfattning av alla regler i en mall.
 * @param {any} template
 * @returns {string}
 */
export declare function describeRuleTemplate(template: any): string;
