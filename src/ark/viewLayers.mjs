// Visningslager ("diffa vad som visas"): låter användaren visa/dölja diagram, tabelltext, värden och formler i Concept | Ark.
// Ren ESM utan DOM-beroenden så logiken kan delas mellan UI och tester.

import {isFormulaRaw} from './calcRows.mjs';

/**
 * @typedef {{
 *  showCharts: boolean,
 *  showGrid: boolean,
 *  showText: boolean,
 *  showValues: boolean,
 *  showFormulas: boolean
 * }} ArkViewLayers
 */

/** @type {ArkViewLayers} */
export const DEFAULT_VIEW_LAYERS = Object.freeze({
 showCharts: true,
 showGrid: true,
 showText: true,
 showValues: true,
 showFormulas: false
});

/** @type {ReadonlyArray<{ id: string, label: string, shortLabel: string, desc: string, layers: ArkViewLayers }>} */
export const VIEW_LAYER_PRESETS = Object.freeze([
 {
  id: 'all',
  label: 'Allt (standard)',
  shortLabel: 'Visa',
  desc: 'Visar tabell, diagram, text och värden',
  layers: {showCharts: true, showGrid: true, showText: true, showValues: true, showFormulas: false}
 },
 {
  id: 'charts-only',
  label: 'Bara diagram',
  shortLabel: 'Bara diagram',
  desc: 'Fokusera enbart på bladets diagram utan rutnätet',
  layers: {showCharts: true, showGrid: false, showText: false, showValues: false, showFormulas: false}
 },
 {
  id: 'table-only',
  label: 'Bara tabell',
  shortLabel: 'Bara tabell',
  desc: 'Visa kalkylbladet utan överliggande diagram',
  layers: {showCharts: false, showGrid: true, showText: true, showValues: true, showFormulas: false}
 },
 {
  id: 'formulas-only',
  label: 'Bara formler (=)',
  shortLabel: 'Bara formler',
  desc: 'Dölj vanlig text, fasta värden och diagram — visa bara =formler',
  layers: {showCharts: false, showGrid: true, showText: false, showValues: false, showFormulas: true}
 },
 {
  id: 'text-only',
  label: 'Bara text',
  shortLabel: 'Bara text',
  desc: 'Visa enbart text och rubriker utan siffror och diagram',
  layers: {showCharts: false, showGrid: true, showText: true, showValues: false, showFormulas: false}
 },
 {
  id: 'charts-and-formulas',
  label: 'Diagram + formler',
  shortLabel: 'Diagram + = ',
  desc: 'Kombinera diagrammen med aktiva formelceller',
  layers: {showCharts: true, showGrid: true, showText: false, showValues: false, showFormulas: true}
 }
]);

/**
 * Normaliserar sparade visningslager till säkra booleska flaggor.
 * @param {unknown} raw
 * @returns {ArkViewLayers}
 */
export function normalizeViewLayers(raw) {
 const src = raw && typeof raw === 'object' ? /** @type {Record<string, unknown>} */ (raw) : {};
 return {
  showCharts: src.showCharts !== false,
  showGrid: src.showGrid !== false,
  showText: src.showText !== false,
  showValues: src.showValues !== false,
  showFormulas: Boolean(src.showFormulas)
 };
}

/**
 * Returnerar lagren för ett namngivet snabbläge.
 * @param {string} presetId
 * @returns {ArkViewLayers}
 */
export function applyViewLayerPreset(presetId) {
 const hit = VIEW_LAYER_PRESETS.find(p => p.id === presetId);
 return hit ? {...hit.layers} : {...DEFAULT_VIEW_LAYERS};
}

/**
 * Returnerar id för matchande snabbläge, eller null vid egen kombination.
 * @param {unknown} rawLayers
 * @returns {string | null}
 */
export function detectActiveViewPreset(rawLayers) {
 const cur = normalizeViewLayers(rawLayers);
 for (const preset of VIEW_LAYER_PRESETS) {
  const l = preset.layers;
  if (
   cur.showCharts === l.showCharts &&
   cur.showGrid === l.showGrid &&
   cur.showText === l.showText &&
   cur.showValues === l.showValues &&
   cur.showFormulas === l.showFormulas
  ) {
   return preset.id;
  }
 }
 return null;
}

/**
 * Avgör om samtliga lager är i standardläge.
 * @param {unknown} rawLayers
 * @returns {boolean}
 */
export function isDefaultViewLayers(rawLayers) {
 return detectActiveViewPreset(rawLayers) === 'all';
}

/**
 * Kort sammanfattning till topbarens "Visa"-knapp.
 * @param {unknown} rawLayers
 * @returns {string}
 */
export function summarizeViewLayers(rawLayers) {
 const cur = normalizeViewLayers(rawLayers);
 const presetId = detectActiveViewPreset(cur);
 if (presetId) {
  const hit = VIEW_LAYER_PRESETS.find(p => p.id === presetId);
  return hit ? hit.shortLabel.trim() : 'Visa';
 }
 const parts = [];
 if (cur.showCharts) parts.push('Diagram');
 if (cur.showFormulas) parts.push('Formler');
 if (cur.showValues) parts.push('Värden');
 if (cur.showText) parts.push('Text');
 return parts.length ? parts.join(' + ') : 'Dolt';
}

/**
 * Klassificerar en cell som 'empty', 'formula', 'number' eller 'text' för CSS-lagerstyrning.
 * @param {any} cell
 * @param {any} rec
 * @returns {'empty' | 'formula' | 'number' | 'text'}
 */
export function classifyCellLayerKind(cell, rec) {
 const raw = cell?.raw;
 const hasRaw = raw !== undefined && raw !== null && String(raw) !== '';
 if (!hasRaw && (!rec || rec.display === '')) return 'empty';
 if (isFormulaRaw(raw) || rec?.isFormula) return 'formula';
 if (rec?.isProbabilistic || (typeof rec?.numeric === 'number' && Number.isFinite(rec.numeric))) {
  return 'number';
 }
 return 'text';
}
