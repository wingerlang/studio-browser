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
    sheetId?: undefined;
    ops?: undefined;
    ok: boolean;
    error: any;
    command?: undefined;
    key?: undefined;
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
        count?: undefined;
        mode?: undefined;
        title?: undefined;
        name?: undefined;
        targetValue: string;
        lens?: undefined;
        active?: undefined;
        seed?: undefined;
        demoId?: undefined;
    } | {
        count?: undefined;
        mode?: undefined;
        title?: undefined;
        targetValue?: undefined;
        name: string;
        lens?: undefined;
        active?: undefined;
        seed?: undefined;
        demoId?: undefined;
    } | {
        count?: undefined;
        mode?: undefined;
        targetValue?: undefined;
        name?: undefined;
        title: string;
        lens?: undefined;
        active?: undefined;
        seed?: undefined;
        demoId?: undefined;
    } | {
        mode?: undefined;
        title?: undefined;
        targetValue?: undefined;
        name?: undefined;
        count: number;
        lens?: undefined;
        active?: undefined;
        seed?: undefined;
        demoId?: undefined;
    } | {
        count?: undefined;
        mode?: undefined;
        title?: undefined;
        targetValue?: undefined;
        name?: undefined;
        lens: string | null;
        active: boolean;
        seed?: undefined;
        demoId?: undefined;
    } | {
        count?: undefined;
        mode?: undefined;
        title?: undefined;
        targetValue?: undefined;
        name?: undefined;
        lens?: undefined;
        active?: undefined;
        seed: string;
        demoId?: undefined;
    } | {
        count?: undefined;
        title?: undefined;
        targetValue?: undefined;
        name?: undefined;
        lens?: undefined;
        active?: undefined;
        seed?: undefined;
        mode: string;
        demoId?: undefined;
    } | {
        count?: undefined;
        mode?: undefined;
        title?: undefined;
        targetValue?: undefined;
        name?: undefined;
        lens?: undefined;
        active?: undefined;
        seed?: undefined;
        demoId: string;
    } | {
        count?: undefined;
        mode?: undefined;
        title?: undefined;
        targetValue?: undefined;
        name?: undefined;
        lens?: undefined;
        active?: undefined;
        seed?: undefined;
        demoId?: undefined;
    } | null;
    insertText: string | null;
    toast: string;
};
