// Beräkningsrader (formelrader): analys, visualisering, filtrering och auto-toggling för Concept | Ark.
// Ren ESM utan DOM-beroenden så både webbläsare, server och tester kan dela exakt samma regler.

import {cellKey, parseCellKey} from './formula.mjs';
import {getHiddenColumnSet} from './modelState.mjs';

export const CALC_ROW_STYLES = Object.freeze(['muted', 'accent', 'cells-only', 'off']);
export const CALC_ROW_FILTERS = Object.freeze(['all', 'only-formulas', 'hide-formulas']);

/** @type {{ style: 'muted' | 'accent' | 'cells-only' | 'off', filter: 'all' | 'only-formulas' | 'hide-formulas', autoReveal: boolean, showFormulas: boolean }} */
export const DEFAULT_CALC_ROW_PREFS = Object.freeze({
 style: 'muted',
 filter: 'all',
 autoReveal: false,
 showFormulas: false
});

/**
 * Avgör om ett råvärde representerar en formel (=...).
 * @param {unknown} raw
 * @returns {boolean}
 */
export function isFormulaRaw(raw) {
 return typeof raw === 'string' && raw.trim().startsWith('=');
}

/**
 * Normaliserar sparade användarinställningar för beräkningsrader med säkra standardvärden.
 * @param {unknown} raw
 * @returns {{ style: 'muted' | 'accent' | 'cells-only' | 'off', filter: 'all' | 'only-formulas' | 'hide-formulas', autoReveal: boolean, showFormulas: boolean }}
 */
export function normalizeCalcRowPrefs(raw) {
 const src = raw && typeof raw === 'object' ? /** @type {Record<string, unknown>} */ (raw) : {};
 const style = CALC_ROW_STYLES.includes(/** @type {any} */ (src.style))
  ? /** @type {'muted' | 'accent' | 'cells-only' | 'off'} */ (src.style)
  : DEFAULT_CALC_ROW_PREFS.style;
 const filter = CALC_ROW_FILTERS.includes(/** @type {any} */ (src.filter))
  ? /** @type {'all' | 'only-formulas' | 'hide-formulas'} */ (src.filter)
  : DEFAULT_CALC_ROW_PREFS.filter;
 return {
  style,
  filter,
  autoReveal: Boolean(src.autoReveal),
  showFormulas: Boolean(src.showFormulas)
 };
}

/**
 * Identifierar samtliga formelceller, beräkningsrader och beräkningskolumner i ett kalkylblad.
 * @param {any} sheet
 * @param {Record<string, any> | null} [evalCells]
 * @returns {{ formulaRows: Set<number>, formulaCols: Set<number>, formulaKeys: Set<string>, formulaCountByRow: Map<number, number>, totalFormulaRows: number, totalFormulaCells: number }}
 */
export function analyzeSheetFormulaRows(sheet, evalCells = null) {
 const formulaRows = new Set();
 const formulaCols = new Set();
 const formulaKeys = new Set();
 const formulaCountByRow = new Map();

 if (!sheet || typeof sheet !== 'object') {
  return {formulaRows, formulaCols, formulaKeys, formulaCountByRow, totalFormulaRows: 0, totalFormulaCells: 0};
 }

 const colCount = Math.max(1, Number(sheet.colCount) || 10);
 const rowCount = Math.max(1, Number(sheet.rowCount) || 25);
 const hiddenCols = getHiddenColumnSet(sheet);
 const inVisibleBounds = parsed => parsed.col >= 0 && parsed.col < colCount && parsed.row >= 0 && parsed.row < rowCount && !hiddenCols.has(parsed.col);

 const cells = sheet.cells && typeof sheet.cells === 'object' ? sheet.cells : {};
 for (const [rawKey, cell] of Object.entries(cells)) {
  const parsed = parseCellKey(rawKey);
  if (!parsed || !inVisibleBounds(parsed)) continue;
  const canon = parsed.key;
  const rec = evalCells ? evalCells[canon] : null;
  if (!isFormulaRaw(cell?.raw) && !rec?.isFormula) continue;
  formulaKeys.add(canon);
  formulaRows.add(parsed.row);
  formulaCols.add(parsed.col);
  formulaCountByRow.set(parsed.row, (formulaCountByRow.get(parsed.row) || 0) + 1);
 }

 if (evalCells && typeof evalCells === 'object') {
  for (const [rawKey, rec] of Object.entries(evalCells)) {
   if (!rec?.isFormula) continue;
   const parsed = parseCellKey(rawKey);
   if (!parsed || !inVisibleBounds(parsed)) continue;
   const canon = parsed.key;
   if (formulaKeys.has(canon)) continue;
   formulaKeys.add(canon);
   formulaRows.add(parsed.row);
   formulaCols.add(parsed.col);
   formulaCountByRow.set(parsed.row, (formulaCountByRow.get(parsed.row) || 0) + 1);
  }
 }

 return {
  formulaRows,
  formulaCols,
  formulaKeys,
  formulaCountByRow,
  totalFormulaRows: formulaRows.size,
  totalFormulaCells: formulaKeys.size
 };
}

/**
 * Beräknar vilka radindex som ska döljas utifrån valt beräkningsfilter.
 * Frysta rubrikrader (r < frozenRows) behålls alltid synliga.
 * @param {any} sheet
 * @param {{ formulaRows?: Set<number> } | null} analysis
 * @param {'all' | 'only-formulas' | 'hide-formulas' | string} [filterMode]
 * @returns {Set<number>}
 */
export function computeCalcHiddenRows(sheet, analysis, filterMode = 'all') {
 const hidden = new Set();
 if (!sheet || (filterMode !== 'only-formulas' && filterMode !== 'hide-formulas')) {
  return hidden;
 }
 const rowCount = Math.max(0, Number(sheet.rowCount) || 0);
 const frozenRows = Math.max(0, Number(sheet.frozenRows) || 0);
 const formulaRows = analysis?.formulaRows instanceof Set ? analysis.formulaRows : new Set();

 for (let r = frozenRows; r < rowCount; r++) {
  const hasFormula = formulaRows.has(r);
  if (filterMode === 'only-formulas' && !hasFormula) {
   hidden.add(r);
  } else if (filterMode === 'hide-formulas' && hasFormula) {
   hidden.add(r);
  }
 }
 return hidden;
}

/**
 * Avgör effektivt visualiseringsläge för beräkningsrader inklusive auto-toggling vid fokus på formel/fx eller aktivt Röntgen-läge.
 * @param {{ style: 'muted' | 'accent' | 'cells-only' | 'off', filter: 'all' | 'only-formulas' | 'hide-formulas', autoReveal: boolean, showFormulas: boolean }} prefs
 * @param {{ activeKey?: string, activeRow?: number, formulaKeys?: Set<string>, formulaRows?: Set<number>, fxFocused?: boolean, editingFormula?: boolean, xrayActive?: boolean }} [ctx]
 * @returns {{ effectiveStyle: 'muted' | 'accent' | 'cells-only' | 'off', autoActive: boolean, showFormulas: boolean }}
 */
export function resolveEffectiveCalcDisplay(prefs, ctx = {}) {
 const norm = normalizeCalcRowPrefs(prefs);
 const activeKey = ctx.activeKey || cellKey(0, Number(ctx.activeRow) || 0);
 const activeRow = Number.isInteger(ctx.activeRow) ? Number(ctx.activeRow) : -1;
 const isTrigger = Boolean(ctx.fxFocused || ctx.editingFormula || ctx.formulaKeys?.has(activeKey) || (activeRow >= 0 && ctx.formulaRows?.has(activeRow)));
 const autoActive = Boolean(ctx.xrayActive || (norm.autoReveal && isTrigger));
 const effectiveStyle = ctx.xrayActive ? norm.style : autoActive ? (norm.style === 'cells-only' ? 'cells-only' : 'accent') : norm.style;
 return {
  effectiveStyle,
  autoActive,
  showFormulas: Boolean(norm.showFormulas || ctx.xrayActive)
 };
}
