export declare const ARK_FUNCTION_CATALOG: readonly ({
    name: string;
    syntax: string;
    desc: string;
    category: string;
    popular: boolean;
    aliasOf?: undefined;
} | {
    popular?: undefined;
    name: string;
    syntax: string;
    desc: string;
    category: string;
    aliasOf: string;
} | {
    popular?: undefined;
    aliasOf?: undefined;
    name: string;
    syntax: string;
    desc: string;
    category: string;
})[];
/** Matcha formelfunktioner och namngivna områden för autocomplete vid markörpositionen. */
export declare function matchFormulaAutocomplete(input: any, cursorPos?: null, namedRanges?: any[]): {
    tokenStart: number;
    tokenEnd: number;
    query: string;
    items: {
        name: string;
        syntax: string;
        desc: string;
        kind: string;
        insertText: string;
    }[];
} | null;
