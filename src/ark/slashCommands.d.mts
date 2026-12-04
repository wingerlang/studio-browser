export declare const ARK_SLASH_COMMANDS: readonly {
    id: string;
    trigger: string;
    icon: string;
    label: string;
    category: string;
    desc: string;
    aliases: string[];
    syntax: string;
}[];
/**
 * Matchar en cell-/formelinmatning mot `/`-snabbkommandon.
 * Returnerar `null` för vanlig text, `=formler` och escapade `//literal`.
 */
export declare function matchSlashCommands(rawInput: any): {
    mode: string;
    query: string;
    arg: string;
    items: {
        id: string;
        trigger: string;
        icon: string;
        label: string;
        category: string;
        desc: string;
        aliases: string[];
        syntax: string;
        name: string;
        kind: string;
        insertText: string;
    }[];
} | null;
export declare const FILL_COLUMN_GENERATORS: readonly ({
    id: string;
    token: string;
    insertText: string;
    syntax: string;
    example: string;
    category: string;
    aliases: string[];
    desc: string;
    selectRange?: undefined;
} | {
    id: string;
    token: string;
    insertText: string;
    selectRange: number[];
    syntax: string;
    example: string;
    category: string;
    aliases: string[];
    desc: string;
})[];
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
/**
 * Kontextkänslig argument-autocomplete efter `/fill `, `/sample `, `/skicka `, `/frys `, `/konstant `, `/scenario `.
 * Returnerar `null` om användaren ännu bara skriver själva `/kommandot` eller saknar argumentförslag.
 */
export declare function matchSlashArgAutocomplete(rawInput: any, { constants, scenarios }?: {
    constants?: never[] | undefined;
    scenarios?: never[] | undefined;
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
/**
 * Kompilerar ett `/`-snabbkommando till vanliga Ark-operationer (`ops`) och/eller UI-åtgärder (`uiAction`).
 */
export declare function compileSlashCommand(doc: any, commandOrId: any, { sheetId, col, row, arg, today }?: {
    arg?: string | undefined;
    col?: number | undefined;
    row?: number | undefined;
    sheetId?: null | undefined;
    today?: null | undefined;
}): {
    ops?: undefined;
    key?: undefined;
    ok: boolean;
    error: any;
    command?: undefined;
    sheetId?: undefined;
    uiAction?: undefined;
    uiPayload?: undefined;
    insertText?: undefined;
    toast?: undefined;
} | {
    error?: undefined;
    ok: boolean;
    command: any;
    sheetId: any;
    key: string;
    ops: any[];
    uiAction: string | null;
    uiPayload: {
        title?: undefined;
        count?: undefined;
        name?: undefined;
        targetValue: string;
        seed?: undefined;
    } | {
        title?: undefined;
        count?: undefined;
        targetValue?: undefined;
        name: string;
        seed?: undefined;
    } | {
        count?: undefined;
        name?: undefined;
        targetValue?: undefined;
        title: string;
        seed?: undefined;
    } | {
        title?: undefined;
        name?: undefined;
        targetValue?: undefined;
        count: number;
        seed?: undefined;
    } | {
        title?: undefined;
        count?: undefined;
        name?: undefined;
        targetValue?: undefined;
        seed: string;
    } | null;
    insertText: string | null;
    toast: string;
};
