export declare function parseCsvToTable(text: any): {
    headers: string[];
    rows: string[][];
};
export declare function parseJsonToTable(text: any): {
    headers: any[];
    rows: string[][];
};
export declare function parseMarkdownTable(text: any): {
    headers: any;
    rows: any[];
} | null;
export declare function parseAnyDataToTable(text: any): {
    headers: any;
    rows: any[];
};
export declare function tableToChecklistItems(headers?: any[], rows?: any[]): {
    id: string;
    text: string;
    done: boolean;
    owner: string;
    deadline: string;
}[];
export declare function parseChecklistText(raw: any): {
    id: string;
    text: string;
    done: boolean;
    owner: string;
    deadline: string;
}[];
export declare function looksLikeChecklist(raw: any): boolean;
export declare function checklistToTable(items?: any[]): {
    headers: string[];
    rows: string[][];
};
export declare function textToBlocks(text: any): {
    id: string;
    kind: string;
    text: string;
}[] | ({
    level?: undefined;
    id: string;
    kind: string;
    imageUrl: string;
    text: string;
} | {
    imageUrl?: undefined;
    id: string;
    kind: string;
    level: number;
    text: string;
})[];
/**
 * Matchar + (checklista), * (punktlista) eller [ ]/[x] i början av ett textblock.
 * Matchar aldrig *kursiv* eller **fetstil** eftersom mellanslag krävs efter *.
 */
export declare function matchParagraphListShortcut(text: any, { suppressedTriggers, allowBareTrigger }?: {
    allowBareTrigger?: boolean | undefined;
    suppressedTriggers?: null | undefined;
}): {
    kind: string;
    text: string;
    done: boolean;
    trigger: string;
} | null;
/**
 * Avgör vad Backspace i en checklista eller punktlista ska göra:
 * - På den enda raden (tom eller vid markörposition 0): växla tillbaka till vanligt textblock
 *   (behåller '+' eller '*' om blocket precis auto-konverterades och fältet är tomt).
 * - På tom rad bland flera rader: ta bort raden och flytta fokus till föregående rad.
 * @param {{
 *  items?: Array<{ id?: string }>,
 *  itemId?: string | null,
 *  value?: string,
 *  selectionStart?: number,
 *  selectionEnd?: number,
 *  lastAutoConverted?: { pageId?: string, blockId?: string, itemId?: string, trigger?: string } | null,
 *  pageId?: string,
 *  blockId?: string
 * }} [opts]
 */
export declare function resolveListBackspaceAction({ items, itemId, value, selectionStart, selectionEnd, lastAutoConverted, pageId, blockId }?: {
    items?: Array<{
        id?: string;
    }>;
    itemId?: string | null;
    value?: string;
    selectionStart?: number;
    selectionEnd?: number;
    lastAutoConverted?: {
        pageId?: string;
        blockId?: string;
        itemId?: string;
        trigger?: string;
    } | null;
    pageId?: string;
    blockId?: string;
}): {
    action: string;
    text: string;
    suppressTrigger: string;
    caretAtEnd: boolean;
    focusItemId?: undefined;
} | {
    text?: undefined;
    suppressTrigger?: undefined;
    caretAtEnd?: undefined;
    action: string;
    focusItemId: string | null;
} | {
    text?: undefined;
    suppressTrigger?: undefined;
    caretAtEnd?: undefined;
    focusItemId?: undefined;
    action: string;
};
