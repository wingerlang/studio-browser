export declare const COL_TYPE_LABELS: {
    text: string;
    number: string;
    currency: string;
    percent: string;
    probabilistic: string;
    date: string;
    checkbox: string;
    status: string;
    person: string;
    progress: string;
};
/** Renderar inre HTML-innehåll för en enskild cell (redigerare, kryssruta, status, chip eller formel). */
export declare function renderCellInner(host: any, sheet: any, colIdx: any, rowIdx: any, key: any, evalCells: any, themeId: any, databarPct?: number, condStyle?: null, databarAxis?: string, showFormulaRaw?: boolean, probDist?: null): string;
/** Renderar hela rutnätscontainern (.a-grid-wrap) inklusive frysreglage, celler och överläggsdiagram. */
export declare function renderGridStageHtml(host: any, ctx: any): string;
