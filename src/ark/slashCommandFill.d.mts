export declare const FILL_COLUMN_GENERATORS: readonly {
    id: any;
    token: any;
    insertText: any;
    syntax: any;
    example: any;
    category: any;
    aliases: any;
    desc: any;
    selectRange?: any;
}[];
export declare const FILL_ROW_PRESETS: readonly ({
    id: string;
    name: string;
    insertText: string;
    syntax: string;
    category: string;
    desc: string;
    isCompleteTemplate?: undefined;
} | {
    id: string;
    name: string;
    insertText: string;
    syntax: string;
    category: string;
    isCompleteTemplate: boolean;
    desc: string;
})[];
export declare const FILL_MATRIX_SPECS: readonly ({
    id: string;
    name: string;
    insertText: string;
    selectRange: number[];
    syntax: string;
    category: string;
    desc: string;
} | {
    selectRange?: undefined;
    id: string;
    name: string;
    insertText: string;
    syntax: string;
    category: string;
    desc: string;
})[];
/**
 * Kontextkänslig autocomplete för `/fill ...`:
 * 1) Radantal / mall (`/fill `) · 2) Matris (`/fill 10x12 `) · 3) Kolumner med `|` (`/fill 10 namn | ...`).
 */
export declare function matchFillAutocomplete(rawInput: any, { constants }?: {
    constants?: never[] | undefined;
}): {
    mode: string;
    commandId: any;
    arg: any;
    header: any;
    canExecute: boolean;
    previewSummary: null;
    replaceStart: any;
    replaceEnd: any;
    items: any;
} | null;
