// Hjälpare för visualisering, filtrering och auto-toggling av beräkningsrader (formelrader) i Concept | Ark.
// Håller reglagekomplexitet borta från toppbaren tills användaren öppnar beräkningsmenyn.

import {escHtml} from '../../suite/tokens.mjs';
import {DEFAULT_CALC_ROW_PREFS, normalizeCalcRowPrefs} from '../calcRows.mjs';

const STYLE_OPTIONS = Object.freeze([
 {id: 'muted', label: 'Lätt urgråad', desc: 'Diskret bakgrund som standard'},
 {
  id: 'accent',
  label: 'Tydlig markering',
  desc: 'Framhäv rader med accentkant'
 },
 {
  id: 'cells-only',
  label: 'Endast formelceller',
  desc: 'Markera enskilda formler'
 },
 {id: 'off', label: 'Av (normal)', desc: 'Ingen särskild bakgrund'}
]);

const FILTER_OPTIONS = Object.freeze([
 {id: 'all', label: 'Visa alla'},
 {id: 'only-formulas', label: 'Endast med formel'},
 {id: 'hide-formulas', label: 'Dölj formelrader'}
]);

/**
 * Renderar HTML för popover-inställningar av beräkningsrader.
 * @param {{ prefs?: any, analysis?: { totalFormulaRows?: number, totalFormulaCells?: number } | null }} opts
 * @returns {string}
 */
export function renderCalcRowsPopoverHtml({prefs = DEFAULT_CALC_ROW_PREFS, analysis = null} = {}) {
 const p = normalizeCalcRowPrefs(prefs);
 const rowsCount = Number(analysis?.totalFormulaRows) || 0;
 const cellsCount = Number(analysis?.totalFormulaCells) || 0;

 return `<div class="a-calc-pop" data-calc-pop role="dialog" aria-label="Inställningar för beräkningsrader">
  <div class="a-color-sec-head">
   <span>Beräkningsrader (formler)</span>
   <span style="font-size:10px;opacity:.85">${rowsCount} ${rowsCount === 1 ? 'rad' : 'rader'} · ${cellsCount} formler</span>
  </div>

  <div class="a-color-section">
   <div class="a-calc-sub-lbl">Visualisering</div>
   <div class="a-calc-opt-grid">
    ${STYLE_OPTIONS.map(
     opt =>
      `<button type="button" class="a-calc-opt${p.style === opt.id ? ' on' : ''}" data-calc-style="${opt.id}" title="${escHtml(opt.desc)}"><span>${escHtml(opt.label)}</span></button>`
    ).join('')}
   </div>
  </div>

  <div class="a-color-section">
   <div class="a-calc-sub-lbl">Filter</div>
   <div class="a-calc-filter-row">
    ${FILTER_OPTIONS.map(
     opt => `<button type="button" class="a-fx-chip${p.filter === opt.id ? ' on' : ''}" data-calc-filter="${opt.id}">${escHtml(opt.label)}</button>`
    ).join('')}
   </div>
  </div>

  <div class="a-calc-toggles">
   <label class="a-tbl-val-item" title="Lyser upp beräkningsrader automatiskt när du står i en formelcell eller fokuserar formelfältet">
    <input type="checkbox" class="a-chk" data-calc-auto-reveal ${p.autoReveal ? 'checked' : ''}>
    <span>Toggla fram automatiskt vid markering/redigering</span>
   </label>
   <label class="a-tbl-val-item" title="Visar själva formlerna (=SUMMA(...)) i stället för beräknade resultat">
    <input type="checkbox" class="a-chk" data-calc-show-formulas ${p.showFormulas ? 'checked' : ''}>
    <span>Visa formler (=) i cellerna</span>
   </label>
  </div>
 </div>`;
}

/**
 * Kopplar klick- och växlingshändelser inuti beräkningsradernas popover.
 * @param {{ popEl?: HTMLElement | null, onChange?: (patch: Record<string, unknown>) => void }} [opts]
 */
export function wireCalcRowsPopover({popEl, onChange} = {}) {
 if (!popEl) return;
 popEl.addEventListener('pointerdown', e => e.stopPropagation());
 popEl.addEventListener('click', e => e.stopPropagation());

 popEl.querySelectorAll('[data-calc-style]').forEach(btn => {
  btn.addEventListener('click', () => {
   const style = btn.getAttribute('data-calc-style');
   if (style) onChange?.({style});
  });
 });

 popEl.querySelectorAll('[data-calc-filter]').forEach(btn => {
  btn.addEventListener('click', () => {
   const filter = btn.getAttribute('data-calc-filter');
   if (filter) onChange?.({filter});
  });
 });

 const autoChk = popEl.querySelector('[data-calc-auto-reveal]');
 autoChk?.addEventListener('change', () => {
  onChange?.({
   autoReveal: Boolean(/** @type {HTMLInputElement} */ (autoChk).checked)
  });
 });

 const formulaChk = popEl.querySelector('[data-calc-show-formulas]');
 formulaChk?.addEventListener('change', () => {
  onChange?.({
   showFormulas: Boolean(/** @type {HTMLInputElement} */ (formulaChk).checked)
  });
 });
}
