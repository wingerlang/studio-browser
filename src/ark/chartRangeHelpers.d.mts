export declare const ARK_CHART_DEFAULT_WIDTH = 440;
export declare const ARK_CHART_DEFAULT_HEIGHT = 270;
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
/** Beräknar låsta SVG-mått för paneldiagram så de aldrig zoomar in förbi fönsterhöjd. */
export declare function computeDockChartSvgSize({ dockHeight, containerWidth, chartCount, isWide, isPicking, hasLegend }?: {
    chartCount?: number | undefined;
    containerWidth?: number | undefined;
    dockHeight?: number | undefined;
    hasLegend?: boolean | undefined;
    isPicking?: boolean | undefined;
    isWide?: boolean | undefined;
}): {
    dockHeight: number;
    bodyHeight: number;
    width: number;
    height: number;
};
/** Extraherar kolumninformation och smarta standardval för diagramurval i ett blad eller en tabell. */
export declare function inspectChartRangeColumns(doc: any, sheetId: any, rangeStr: any, { excludeTotals }?: {
    excludeTotals?: boolean | undefined;
}): {
    bounds: null;
    table: null;
    hasHeaderRow: boolean;
    hasTotalsRow: boolean;
    columns: never[];
    defaultLabelCol: null;
    defaultValueCols: never[];
} | {
    bounds: {
        c1: number;
        c2: number;
        r1: number;
        r2: number;
        dataEndRow: number;
    };
    table: any;
    hasHeaderRow: boolean;
    hasTotalsRow: boolean;
    columns: {
        col: number;
        colLetter: string;
        name: any;
        isNumeric: boolean;
        sampleValue: string;
    }[];
    defaultLabelCol: number | null;
    defaultValueCols: number[];
};
/** Lägger till extra enskilda punkter eller dataserier från `chart.extraSeries`. */
export declare function applyChartExtraSeries({ labels, series, extras, sheet, evalCells, toNum, paletteColors }: {
    evalCells: any;
    extras: any;
    labels: any;
    paletteColors: any;
    series: any;
    sheet: any;
    toNum: any;
}): void;
