export declare const ARK_TEMPLATES: string[];
export declare const ARK_COLUMN_TYPES: string[];
export declare const ARK_DEFAULT_STATUS_OPTIONS: string[];
/** Avgör om stapelvisualisering ska appliceras horisontellt per rad ('row') eller vertikalt per kolumn ('col'). */
export declare function resolveDatabarAxis(bounds: any): "col" | "row";
export declare function createArkState({ id, title, theme, watermark, template, randomSeed }?: {
    id?: string | undefined;
    randomSeed?: null | undefined;
    template?: string | undefined;
    theme?: string | undefined;
    title?: string | undefined;
    watermark?: null | undefined;
}): {
    kind: string;
    id: string;
    title: string;
    theme: string;
    randomSeed: string;
    randomSeeds: {};
    watermark: {
        preset: string;
        text: string;
        imageUrl: string;
    };
    timer: null;
    permissions: {
        editMode: string;
    };
    people: {};
    sheetOrder: never[];
    sheets: {};
    activeSheetId: null;
    scenarios: {};
    activeScenarioId: null;
    baseScenarioId: null;
    widgets: {};
};
export declare function getArkPermissions(doc: any): {
    editMode: string;
};
export declare function canEditArk(doc: any, actor: any): boolean;
export declare function applyArkOp(doc: any, op: any, actor?: {
    id: string;
    name: string;
    role: string;
}): any;
export declare function applyArkPatch(doc: any, patch: any): any;
/** Beräkna den använda rektangeln (bounding box) i ett blad. */
export declare function getSheetUsedBounds(sheet: any): {
    minCol: number;
    maxCol: number;
    minRow: number;
    maxRow: number;
} | null;
/** Extrahera ett beräknat tabellområde (headers + rows) för visning, export eller Magic Finder. */
export declare function extractArkRangeTable(doc: any, sheetId?: null, rangeStr?: null): {
    title: any;
    sheetId: any;
    sheetName: any;
    range: string;
    headers: never[];
    rows: never[];
} | {
    title: string;
    sheetId: any;
    sheetName: any;
    range: string;
    headers: any[];
    rows: any[][];
};
/** Extrahera alla publicerade KPI-celler (eller automatiska summeringsformler som fallback). */
export declare function extractArkKpis(doc: any, sheetId?: null): {
    id: string;
    sheetId: any;
    sheetName: any;
    key: string;
    label: any;
    raw: any;
    value: any;
    display: any;
    error: any;
}[];
