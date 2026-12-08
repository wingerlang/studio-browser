export declare const ARK_TEMPLATES: string[];
export declare const ARK_COLUMN_TYPES: string[];
export declare const ARK_DEFAULT_STATUS_OPTIONS: string[];
export declare const safeStr: (v: any) => string;
export declare function normalizeLiveRef(ref: any): {
    sourceTool: string;
    sourceRoomId: string;
    field: string;
} | null;
/** Returnerar mängden kollapsade (dolda) kolumnindex på ett blad. */
export declare function getHiddenColumnSet(sheet: any): Set<any>;
/** Sant om angivet kolumnindex är kollapsat/dolt för betraktaren. */
export declare function isColumnHidden(sheet: any, colIdx: any): boolean;
/** Returnerar sorterade synliga kolumnindex (bevarar stabila kolumnbokstäver som A, B, C, D, M, N, O). */
export declare function getVisibleColumnIndices(sheet: any): number[];
/** Stegar förbi dolda kolumner åt angiven riktning (+1 / -1) eller närmaste synliga kolumn. */
export declare function stepVisibleColumn(sheet: any, startCol: any, dir?: number): number;
export declare function nextId(prefix: any): string;
export declare function makeSheet({ id, name, color, frozenRows, frozenCols, rowCount, colCount, columns, rowHeights, rowDatabars, cells, namedRanges, formatRules, tables, charts, merges, cellHistory, sortState, cellSecurity, declassifiedKeys, cellMeta, rowMeta, lockedTargets, groupEstimates, projectionBindings, allowReactions }: {
    allowReactions?: boolean | undefined;
    cellHistory?: {} | undefined;
    cellMeta?: undefined;
    cellSecurity?: undefined;
    cells?: {} | undefined;
    charts?: {} | undefined;
    colCount?: number | undefined;
    color?: string | undefined;
    columns?: {} | undefined;
    declassifiedKeys?: undefined;
    formatRules?: never[] | undefined;
    frozenCols?: number | undefined;
    frozenRows?: number | undefined;
    groupEstimates?: undefined;
    id: any;
    lockedTargets?: undefined;
    merges?: never[] | undefined;
    name?: string | undefined;
    namedRanges?: {} | undefined;
    projectionBindings?: undefined;
    rowCount?: number | undefined;
    rowDatabars?: {} | undefined;
    rowHeights?: {} | undefined;
    rowMeta?: undefined;
    sortState?: null | undefined;
    tables?: {} | undefined;
}): {
    id: any;
    name: string;
    color: string;
    frozenRows: number;
    frozenCols: number;
    rowCount: number;
    colCount: number;
    columns: {};
    rowHeights: object;
    rowDatabars: object;
    cells: {};
    namedRanges: {};
    formatRules: any[];
    tables: object;
    charts: object;
    merges: any[];
    cellHistory: object;
    sortState?: undefined;
    cellSecurity?: undefined;
    declassifiedKeys?: undefined;
    cellMeta?: undefined;
    rowMeta?: undefined;
    lockedTargets?: undefined;
    groupEstimates?: undefined;
    projectionBindings?: undefined;
    allowReactions?: boolean | undefined;
};
/** Avgör om stapelvisualisering ska appliceras horisontellt per rad ('row') eller vertikalt per kolumn ('col'). */
export declare function resolveDatabarAxis(bounds: any): "col" | "row";
export declare function makeCell(raw: any, extra?: {}): {
    raw: string;
};
export declare function createArkState({ id, title, theme, watermark, template, randomSeed }?: {
    id?: string | undefined;
    randomSeed?: null | undefined;
    template?: string | undefined;
    theme?: string | undefined;
    title?: string | undefined;
    watermark?: null | undefined;
}): {
    kind: 'ark';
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
    ruleTemplates: {};
};
export declare function getArkPermissions(doc: any): {
    editMode: string;
};
export declare function canEditArk(doc: any, actor: any): boolean;
export declare function applyArkPatch(doc: any, patch: any): any;
/**
 * Extraherar en ren arbetsboks-snapshot utan `editLog` för tidsrese-återställning och atomisk ångra.
 * @param {any} doc
 * @returns {Record<string, any> | null}
 */
export declare function extractRestorableWorkbookSnapshot(doc: any): Record<string, any> | null;
