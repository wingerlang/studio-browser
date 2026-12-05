import { PROB_QUICK_TEMPLATES, describeProbSpec, formatCompactProbNumber, jitterProbabilisticSpec, matchProbAutocomplete, parseProbNumber, parseProbabilisticSpec, sampleProbabilisticSpec } from './probSpec.mjs';
export { PROB_QUICK_TEMPLATES, describeProbSpec, formatCompactProbNumber, jitterProbabilisticSpec, matchProbAutocomplete, parseProbNumber, parseProbabilisticSpec, sampleProbabilisticSpec };
/**
 * Hitta alla icke-redigerade indataceller i arbetsboken med probabilistisk specifikation.
 * @param {any} doc
 * @returns {Array<{ sheetId: string, sheetName: string, key: string, fullId: string, spec: any, isFormulaSource?: boolean, label: string }>}
 */
export declare function findProbabilisticInputs(doc: any): Array<{
    sheetId: string;
    sheetName: string;
    key: string;
    fullId: string;
    spec: any;
    isFormulaSource?: boolean;
    label: string;
}>;
/**
 * Hitta alla formelceller som direkt eller indirekt beror på givna indataceller.
 * @param {any} doc
 * @param {string[]} inputFullIds
 * @returns {Set<string>}
 */
export declare function findDependentFormulaFullIds(doc: any, inputFullIds: string[]): Set<string>;
/**
 * Linjärinterpolerad kvantil på en redan sorterad talserie.
 * @param {ArrayLike<number>} sorted
 * @param {number} q
 * @returns {number}
 */
export declare function computeQuantileSorted(sorted: ArrayLike<number>, q: number): number;
/**
 * Skapa normaliserade histogramstaplar (0..1) för miniatyr- och popupvisualisering.
 * @param {ArrayLike<number>} sorted
 * @param {number} [binCount]
 */
export declare function computeHistogramBins(sorted: ArrayLike<number>, binCount?: number): {
    bins: number[];
    counts: number[];
    min: number;
    max: number;
};
/**
 * Beräkna känslighet (variansdrivare via R²) mot indataceller.
 * @param {Float64Array} outputSamples
 * @param {Array<{ fullId: string, sheetId: string, key: string, label: string }>} inputs
 * @param {Map<string, Float64Array>} inputSampleMap
 */
export declare function computeSensitivityDrivers(outputSamples: Float64Array, inputs: Array<{
    fullId: string;
    sheetId: string;
    key: string;
    label: string;
}>, inputSampleMap: Map<string, Float64Array>): {
    fullId: string;
    sheetId: string;
    key: string;
    label: string;
    correlation: number;
    sharePct: number;
    direction: string;
}[];
/**
 * Kör deterministisk Monte Carlo-simulering över hela arbetsboken och beräkna P10/P50/P90, histogram och känslighet.
 * @param {any} doc
 * @param {{ iterations?: number, seed?: string | null }} [opts]
 */
export declare function runWorkbookMonteCarlo(doc: any, { iterations, seed }?: {
    iterations?: number;
    seed?: string | null;
}): {
    hasProbabilistic: boolean;
    iterations: number;
    inputs: {
        sheetId: string;
        sheetName: string;
        key: string;
        fullId: string;
        spec: any;
        isFormulaSource?: boolean;
        label: string;
    }[];
    bySheet: Record<string, Record<string, any>>;
    byFullId: Map<string, any>;
};
/**
 * Utvärdera arbetsboken tillsammans med Monte Carlo-simulering så P10/P50/P90/CHANS-formler alltid har aktuella fördelningar.
 * @param {any} doc
 * @param {Record<string, any>} [opts]
 */
export declare function evaluateWorkbookWithMonteCarlo(doc: any, opts?: Record<string, any>): {
    sheets: {};
    mc: {
        hasProbabilistic: boolean;
        iterations: number;
        inputs: {
            sheetId: string;
            sheetName: string;
            key: string;
            fullId: string;
            spec: any;
            isFormulaSource?: boolean;
            label: string;
        }[];
        bySheet: Record<string, Record<string, any>>;
        byFullId: Map<string, any>;
    };
};
/**
 * Rendera kompakt inline mini-histogram-SVG med medianmarkör för tabellceller.
 * @param {any} dist
 * @param {{ width?: number, height?: number }} [opts]
 * @returns {string}
 */
export declare function renderMiniDistributionSvg(dist: any, { width, height }?: {
    width?: number;
    height?: number;
}): string;
/**
 * Rendera detaljerad histogram-SVG med P10 / P50 / P90-markeringar för osäkerhetspopovern.
 * @param {any} dist
 * @param {{ width?: number, height?: number }} [opts]
 * @returns {string}
 */
export declare function renderProbInspectorSvg(dist: any, { width, height }?: {
    width?: number;
    height?: number;
}): string;
