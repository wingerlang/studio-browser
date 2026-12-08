export declare const CALC_ROW_STYLES: readonly string[];
export declare const CALC_ROW_FILTERS: readonly string[];
/** @type {{ style: 'muted' | 'accent' | 'cells-only' | 'off', filter: 'all' | 'only-formulas' | 'hide-formulas', autoReveal: boolean, showFormulas: boolean }} */
export declare const DEFAULT_CALC_ROW_PREFS: {
    style: 'muted' | 'accent' | 'cells-only' | 'off';
    filter: 'all' | 'only-formulas' | 'hide-formulas';
    autoReveal: boolean;
    showFormulas: boolean;
};
/**
 * Avgör om ett råvärde representerar en formel (=...).
 * @param {unknown} raw
 * @returns {boolean}
 */
export declare function isFormulaRaw(raw: unknown): boolean;
/**
 * Normaliserar sparade användarinställningar för beräkningsrader med säkra standardvärden.
 * @param {unknown} raw
 * @returns {{ style: 'muted' | 'accent' | 'cells-only' | 'off', filter: 'all' | 'only-formulas' | 'hide-formulas', autoReveal: boolean, showFormulas: boolean }}
 */
export declare function normalizeCalcRowPrefs(raw: unknown): {
    style: 'muted' | 'accent' | 'cells-only' | 'off';
    filter: 'all' | 'only-formulas' | 'hide-formulas';
    autoReveal: boolean;
    showFormulas: boolean;
};
/**
 * Identifierar samtliga formelceller, beräkningsrader och beräkningskolumner i ett kalkylblad.
 * @param {any} sheet
 * @param {Record<string, any> | null} [evalCells]
 * @returns {{ formulaRows: Set<number>, formulaCols: Set<number>, formulaKeys: Set<string>, formulaCountByRow: Map<number, number>, totalFormulaRows: number, totalFormulaCells: number }}
 */
export declare function analyzeSheetFormulaRows(sheet: any, evalCells?: Record<string, any> | null): {
    formulaRows: Set<number>;
    formulaCols: Set<number>;
    formulaKeys: Set<string>;
    formulaCountByRow: Map<number, number>;
    totalFormulaRows: number;
    totalFormulaCells: number;
};
/**
 * Beräknar vilka radindex som ska döljas utifrån valt beräkningsfilter.
 * Frysta rubrikrader (r < frozenRows) behålls alltid synliga.
 * @param {any} sheet
 * @param {{ formulaRows?: Set<number> } | null} analysis
 * @param {'all' | 'only-formulas' | 'hide-formulas' | string} [filterMode]
 * @returns {Set<number>}
 */
export declare function computeCalcHiddenRows(sheet: any, analysis: {
    formulaRows?: Set<number>;
} | null, filterMode?: 'all' | 'only-formulas' | 'hide-formulas' | string): Set<number>;
/**
 * Avgör effektivt visualiseringsläge för beräkningsrader inklusive auto-toggling vid fokus på formel/fx eller aktivt Röntgen-läge.
 * @param {{ style: 'muted' | 'accent' | 'cells-only' | 'off', filter: 'all' | 'only-formulas' | 'hide-formulas', autoReveal: boolean, showFormulas: boolean }} prefs
 * @param {{ activeKey?: string, activeRow?: number, formulaKeys?: Set<string>, formulaRows?: Set<number>, fxFocused?: boolean, editingFormula?: boolean, xrayActive?: boolean }} [ctx]
 * @returns {{ effectiveStyle: 'muted' | 'accent' | 'cells-only' | 'off', autoActive: boolean, showFormulas: boolean }}
 */
export declare function resolveEffectiveCalcDisplay(prefs: {
    style: 'muted' | 'accent' | 'cells-only' | 'off';
    filter: 'all' | 'only-formulas' | 'hide-formulas';
    autoReveal: boolean;
    showFormulas: boolean;
}, ctx?: {
    activeKey?: string;
    activeRow?: number;
    formulaKeys?: Set<string>;
    formulaRows?: Set<number>;
    fxFocused?: boolean;
    editingFormula?: boolean;
    xrayActive?: boolean;
}): {
    effectiveStyle: 'muted' | 'accent' | 'cells-only' | 'off';
    autoActive: boolean;
    showFormulas: boolean;
};
