import { ARK_CHART_DEFAULT_HEIGHT, ARK_CHART_DEFAULT_WIDTH, computeDefaultChartFrame, computeDockChartSvgSize, inspectChartRangeColumns, normalizeChartLayout } from './chartRangeHelpers.mjs';
export { ARK_CHART_DEFAULT_HEIGHT, ARK_CHART_DEFAULT_WIDTH, computeDefaultChartFrame, computeDockChartSvgSize, inspectChartRangeColumns, normalizeChartLayout };
export declare const ARK_CHART_TYPES: readonly string[];
export declare const ARK_CHART_PLACEMENTS: readonly string[];
export declare const ARK_CHART_TYPE_LABELS: Readonly<{
    bar: "Stapel";
    hbar: "Liggande";
    line: "Linje";
    area: "Yta";
    donut: "Cirkel";
}>;
/** Returnerar temaanpassad serie-palett för diagram beroende på valt tema. */
export declare function getThemeSeriesColors(themeId?: null): string[];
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
}): Record<string, any>;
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
