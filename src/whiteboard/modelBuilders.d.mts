export declare function sanitizeBoardTable(headers: any, rows: any): {
    headers: string[];
    rows: string[][];
};
export declare function sanitizeBoardChecklist(items: any): {
    id: any;
    text: string;
    done: boolean;
    owner?: string | undefined;
}[];
export declare function sanitizeLiveRef(raw: any): {
    sourceTool: any;
    sourceRoomId: any;
    sourcePageId: any;
    sourceBlockId: any;
    sourceEntityId: any;
    field: any;
    itemIndex: number;
} | null;
export declare function sanitizeShortcut(raw: any): {
    targetTool: any;
    targetRoomId: any;
    sliceId: any;
    label: string;
} | null;
export declare function sanitizeScreenPin(value: any): {
    x: number;
    y: number;
    w: number;
    h: number;
} | null;
export declare function noteFromInput(state: any, input: any, actor: any, at: any): import('./modelState.mjs').Note;
export declare function sectionFromInput(input: any, existing: any): any;
/** Räkna om sektionstillhörighet för alla lappar (efter att en sektion flyttats eller tagits bort). */
export declare function resection(state: any): any;
