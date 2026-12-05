/**
 * Beräknar smart avrundningsstegstorlek utifrån diagrammets värdespann.
 * @param {number} span
 * @param {{ fine?: boolean }} [opts]
 * @returns {number}
 */
export declare function computeSmartChartStep(span: number, { fine }?: {
    fine?: boolean;
}): number;
/**
 * Konverterar SVG-koordinat inom plotten till ett snäppt målvärde.
 * @param {{ chartType: string, localX: number, localY: number, plotMeta: { padL: number, padT: number, plotW: number, plotH: number, min: number, max: number }, fine?: boolean }} opts
 * @returns {number}
 */
export declare function pixelToChartValue({ chartType, localX, localY, plotMeta, fine }: {
    chartType: string;
    localX: number;
    localY: number;
    plotMeta: {
        padL: number;
        padT: number;
        plotW: number;
        plotH: number;
        min: number;
        max: number;
    };
    fine?: boolean;
}): number;
/**
 * Avgör om en datapunkt i ett diagram kan redigeras direkt (indatacell) eller baklänges via Goal Seek (formelcell).
 * Blockerar alltid skyddade (redacted) och live-länkade celler.
 * @param {Record<string, any>} doc
 * @param {string} sheetId
 * @param {string} targetCellKey
 */
export declare function resolveChartPointEditTarget(doc: Record<string, any>, sheetId: string, targetCellKey: string): {
    editable: boolean;
    mode: null;
    targetKey: string;
    driverKey: string;
    candidates: never[];
    reason: string;
} | {
    editable: boolean;
    mode: string;
    targetKey: string;
    driverKey: string;
    candidates: never[];
    reason: string;
} | {
    reason?: undefined;
    editable: boolean;
    mode: string;
    targetKey: string;
    driverKey: any;
    candidates: {
        key: any;
        label: any;
        value: any;
    }[];
};
/**
 * Beräknar resulterande `cell:set`-operation vid grafdragning (antingen direkt eller via solveGoalSeek).
 * @param {Record<string, any>} doc
 * @param {string} sheetId
 * @param {{ editable: boolean, mode: string | null, targetKey: string, driverKey: string }} targetInfo
 * @param {number} nextValue
 * @param {{ driverKey?: string | null, maxTimeMs?: number }} [opts]
 */
export declare function computeChartDragUpdate(doc: Record<string, any>, sheetId: string, targetInfo: {
    editable: boolean;
    mode: string | null;
    targetKey: string;
    driverKey: string;
}, nextValue: number, { driverKey, maxTimeMs }?: {
    driverKey?: string | null;
    maxTimeMs?: number;
}): {
    solvedInput?: undefined;
    achievedTarget?: undefined;
    op?: undefined;
    ok: boolean;
    mode: string | null;
    targetKey: string;
    driverKey: string;
    error: string;
} | {
    error?: undefined;
    ok: boolean;
    mode: string;
    targetKey: string;
    driverKey: string;
    solvedInput: any;
    achievedTarget: number | undefined;
    op: {
        type: string;
        sheetId: any;
        key: string;
        raw: string;
    } | undefined;
};
