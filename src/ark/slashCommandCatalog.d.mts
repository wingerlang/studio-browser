export declare function foldSv(s: any): string;
export declare function buildArgResult({ commandId, arg, header, canExecute, previewSummary, replaceStart, replaceEnd, items }: {
    arg: any;
    canExecute?: boolean | undefined;
    commandId: any;
    header: any;
    items: any;
    previewSummary?: null | undefined;
    replaceEnd: any;
    replaceStart: any;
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
};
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
