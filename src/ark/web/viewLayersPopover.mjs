// Hjälpare för popover "Välj vad som visas" (diagram, tabell, text, värden och formler) i Concept | Ark.
// Genererar rena HTML-strängar utan direkt DOM-injektion.

import {iconSvg} from '../../suite/icons.mjs';
import {escHtml} from '../../suite/tokens.mjs';
import {VIEW_LAYER_PRESETS, detectActiveViewPreset, isDefaultViewLayers, normalizeViewLayers} from '../viewLayers.mjs';

const LAYER_TOGGLES = Object.freeze([
 {key: 'showCharts', label: 'Diagram & grafer'},
 {key: 'showGrid', label: 'Tabell & rutnät'},
 {key: 'showText', label: 'Text & etiketter'},
 {key: 'showValues', label: 'Tal & värden'},
 {key: 'showFormulas', label: 'Formler (=) i celler'}
]);

/**
 * Renderar HTML för visningslager-popoveren i Concept | Ark.
 * @param {{ layers?: any, chartCount?: number, formulaCount?: number, allowReactions?: boolean, canToggleReactions?: boolean, hasHistory?: boolean, timelineOpen?: boolean }} [opts]
 * @returns {string}
 */
export function renderViewLayersPopoverHtml({
 layers = null,
 chartCount = 0,
 formulaCount = 0,
 allowReactions = false,
 canToggleReactions = true,
 hasHistory = false,
 timelineOpen = false
} = {}) {
 const cur = normalizeViewLayers(layers);
 const activePreset = detectActiveViewPreset(cur);
 const isDefault = isDefaultViewLayers(cur);

 return `<div class="a-view-pop" data-view-pop role="dialog" aria-label="Välj vad som visas">
  <div class="a-color-sec-head">
   <span>Vad ska visas?</span>
   <span style="font-size:10px;opacity:.85">${Number(chartCount) || 0} diagram · ${Number(formulaCount) || 0} formler</span>
  </div>

  <div class="a-color-section">
   <div class="a-calc-sub-lbl">Snabbval (diffa vy)</div>
   <div class="a-view-preset-grid">
    ${VIEW_LAYER_PRESETS.map(
     p =>
      `<button type="button" class="a-calc-opt${activePreset === p.id ? ' on' : ''}" data-view-preset="${escHtml(p.id)}" title="${escHtml(p.desc)}"><span>${escHtml(p.label)}</span></button>`
    ).join('')}
   </div>
  </div>

  <div class="a-calc-toggles">
   <div class="a-calc-sub-lbl">Välj lager fritt</div>
   ${LAYER_TOGGLES.map(
    t => `<label class="a-tbl-val-item">
     <input type="checkbox" class="a-chk" data-view-toggle="${escHtml(t.key)}" ${cur[t.key] ? 'checked' : ''}>
     <span>${escHtml(t.label)}</span>
    </label>`
   ).join('')}
  </div>

  <div class="a-calc-toggles">
   <div class="a-calc-sub-lbl">Interaktion</div>
   <label class="a-tbl-val-item">
    <input type="checkbox" class="a-chk" data-view-toggle-reactions ${allowReactions ? 'checked' : ''} ${canToggleReactions ? '' : 'disabled'}>
    <span>Tillåt emojis &amp; röstningar</span>
   </label>
   ${
    hasHistory
     ? `<button type="button" class="a-calc-opt${timelineOpen ? ' on' : ''}" data-view-toggle-timeline title="Visa eller dölj redigeringstidslinjen (Alt+T)">${iconSvg('history', {size: 13})}<span>Historik &amp; Tidsresa</span></button>`
     : ''
   }
  </div>

  ${
   !isDefault
    ? `<div style="display:flex;justify-content:flex-end">
     <button type="button" class="a-btn" data-view-reset style="height:24px;padding:0 9px;font-size:11px">Återställ allt</button>
    </div>`
    : ''
  }
 </div>`;
}

/**
 * Kopplar klick- och kryssrutehändelser i visningslager-popoveren.
 * @param {{ popEl?: HTMLElement | null, onPreset?: (id: string) => void, onToggle?: (key: string, checked: boolean) => void, onToggleReactions?: (enabled: boolean) => void, onToggleTimeline?: () => void, onReset?: () => void }} [opts]
 */
export function wireViewLayersPopover({popEl, onPreset, onToggle, onToggleReactions, onToggleTimeline, onReset} = {}) {
 if (!popEl) return;
 popEl.addEventListener('pointerdown', e => e.stopPropagation());
 popEl.addEventListener('click', e => e.stopPropagation());

 popEl.querySelectorAll('[data-view-preset]').forEach(btn => {
  btn.addEventListener('click', () => {
   const id = btn.getAttribute('data-view-preset');
   if (id) onPreset?.(id);
  });
 });

 popEl.querySelectorAll('[data-view-toggle]').forEach(chk => {
  chk.addEventListener('change', () => {
   const key = chk.getAttribute('data-view-toggle');
   if (key) onToggle?.(key, Boolean(/** @type {HTMLInputElement} */ (chk).checked));
  });
 });

 popEl.querySelector('[data-view-toggle-reactions]')?.addEventListener('change', ev => {
  const input = /** @type {HTMLInputElement | null} */ (ev.currentTarget);
  onToggleReactions?.(Boolean(input?.checked));
 });

 popEl.querySelector('[data-view-toggle-timeline]')?.addEventListener('click', () => onToggleTimeline?.());

 popEl.querySelector('[data-view-reset]')?.addEventListener('click', () => onReset?.());
}
