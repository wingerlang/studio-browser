export declare const ARK_CHART_TYPES: readonly string[];
export declare const ARK_CHART_PLACEMENTS: readonly string[];
export declare const ARK_CHART_DEFAULT_WIDTH = 440;
export declare const ARK_CHART_DEFAULT_HEIGHT = 270;
export declare const ARK_CHART_TYPE_LABELS: Readonly<{
    bar: "Stapel";
    hbar: "Liggande";
    line: "Linje";
    area: "Yta";
    donut: "Cirkel";
}>;
/** Returnerar temaanpassad serie-palett för diagram beroende på valt tema. */
export declare function getThemeSeriesColors(themeId?: null): string[];
/** Normalisera placering och storlek (overlay/dock, x, y, width, height) för ett Ark-diagram. */
export declare function normalizeChartLayout(input?: {}, existing?: null): {
    placement: string;
    width: number;
    height: number;
    x?: number | undefined;
    y?: number | undefined;
};
/** Beräkna en smart standardposition ovanpå bladet intill diagrammets cellområde. */
export declare function computeDefaultChartFrame(sheet: any, rangeStr: any, { colLeft, rowTop, existingCount }?: {
    colLeft?: never[] | undefined;
    existingCount?: number | undefined;
    rowTop?: never[] | undefined;
}): {
    x: number;
    y: number;
    width: number;
    height: number;
};
/** Härled smart diagramkonfiguration från markerat område (eller omgivande tabell/datablock). */
export declare function inferChartFromRange(doc: any, sheetId?: null, rangeStr?: null, activeCell?: {
    col: number;
    row: number;
}): {
    title: any;
    type: string;
    range: string;
    tableId: any;
    excludeTotals: boolean;
    showValues: boolean;
    showLegend: boolean;
} | null;
/** Extrahera etiketter och numeriska serier från utvärderad arbetsbok. */
export declare function extractChartDataset(doc: any, sheetId: any, chart: any, { themeId }?: {
    themeId?: null | undefined;
}): {
    labels: never[];
    series: never[];
    min: number;
    max: number;
    sumFirst: number;
    isEmpty: boolean;
    sheetId?: undefined;
} | {
    sheetId: any;
    labels: string[];
    series: {
        name: any;
        color: string;
        values: never[];
        cellKeys: never[];
    }[];
    min: number;
    max: number;
    sumFirst: number;
    isEmpty: boolean;
};
/** Rendera ren, kontraststark SVG för 5 diagramtyper (`bar`, `hbar`, `line`, `area`, `donut`). */
export declare function renderChartSvg(dataset: any, { type, width, height, showValues, themeMode, themeId, interactive }?: {
    height?: number | undefined;
    interactive?: boolean | undefined;
    showValues?: boolean | undefined;
    themeId?: null | undefined;
    themeMode?: string | undefined;
    type?: string | undefined;
    width?: number | undefined;
}): string;
