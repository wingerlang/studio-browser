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
/**
 * Kontextkänslig argument-autocomplete efter `/fill `, `/sample `, `/skicka `, `/frys `, `/konstant `, `/scenario `.
 * Returnerar `null` om användaren ännu bara skriver själva `/kommandot` eller saknar argumentförslag.
 */
export declare function matchSlashArgAutocomplete(rawInput: any, { constants, scenarios }?: {
    constants?: never[] | undefined;
    scenarios?: never[] | undefined;
}): {
    mode: string;
    commandId: string;
    arg: string;
    header: string;
    canExecute: boolean;
    replaceStart: any;
    replaceEnd: any;
    items: {
        id: string;
        name: string;
        insertText: string;
        syntax: string;
        category: string;
        desc: string;
    }[];
} | {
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
