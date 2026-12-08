// Kontextuell reglagepopover för Multiplayer Gruppgissning -> Monte Carlo i Concept | Ark (T-1772).
// Genererar HTML-sträng utan DOM-mutering eller sidoeffekter.

import {iconSvg} from '../../suite/icons.mjs';
import {escHtml} from '../../suite/tokens.mjs';
import {isGroupEstimateAnonymous, isGroupEstimateRevealed, projectGroupEstimateForPrincipal} from '../groupEstimate.mjs';
import {formatCompactProbNumber, renderProbInspectorSvg} from '../probabilistic.mjs';

const safeStr = v => (v === null || v === undefined ? '' : String(v));

function fmtVal(val, unit) {
 if (!Number.isFinite(Number(val))) return '';
 return formatCompactProbNumber(Number(val), unit === 'currency' || unit === 'percent' ? unit : 'number');
}

export function renderGroupEstimatePopoverHtml({doc, sheet, cellKey: key, spec, dist, actorId = '', defaultNumeric = null, canEdit = true}) {
 if (!sheet || !key) return '';
 const fac = doc?.facilitate || null;

 if (!spec) {
  const baseVal = Number.isFinite(Number(defaultNumeric)) ? Number(defaultNumeric) : 100;
  const defMin = baseVal > 0 ? 0 : Math.round(baseVal - 100);
  const defMax = baseVal > 0 ? Math.max(100, Math.round(baseVal * 2)) : 100;
  return `<div class="a-ge-pop" data-ge-pop role="dialog" aria-label="Starta gruppgissning">
   <div class="a-prob-head">
    <div>
     <div class="a-prob-title">${iconSvg('users', {size: 14})} Gruppgissning · ${escHtml(key)}</div>
     <div class="a-prob-sub">Samla in gissningar → empirisk Monte Carlo</div>
    </div>
    <button type="button" class="a-btn" data-ge-close style="height:22px;padding:0 6px" title="Stäng">×</button>
   </div>
   <div class="a-ge-form">
    <label class="a-ge-field"><span>Min</span><input type="number" class="a-ge-input" data-ge-cfg="min" value="${defMin}"></label>
    <label class="a-ge-field"><span>Max</span><input type="number" class="a-ge-input" data-ge-cfg="max" value="${defMax}"></label>
    <label class="a-ge-field"><span>Enhet</span>
     <select class="a-ge-input" data-ge-cfg="unit">
      <option value="number">Tal</option>
      <option value="currency">Valuta (kr)</option>
      <option value="percent">Procent (%)</option>
     </select>
    </label>
    <label class="a-ge-chk"><input type="checkbox" data-ge-cfg="hidden" checked><span>Dölj gissningar tills avslöjad</span></label>
   </div>
   <div class="a-prob-actions">
    <button type="button" class="a-btn primary" data-ge-start>${iconSvg('play', {size: 12})}<span>Starta gruppgissning</span></button>
   </div>
  </div>`;
 }

 const projected = projectGroupEstimateForPrincipal(spec, actorId, {facilitate: fac});
 const revealed = isGroupEstimateRevealed(spec, fac);
 const anonymous = isGroupEstimateAnonymous(fac);
 const unit = projected?.unit || 'number';
 const count = projected?.entryCount ?? Object.keys(projected?.entries || {}).length;
 const ownEntry = actorId ? projected?.entries?.[actorId] : null;
 const sliderVal = ownEntry ? ownEntry.value : Math.round(((spec.min + spec.max) / 2) * 100) / 100;
 const statusText = !revealed ? `Dold röstning · ${count} gissningar inne` : anonymous ? `Anonym · ${count} gissningar` : `${count} deltagare`;

 const statsHtml =
  revealed && dist
   ? `<div class="a-prob-chart">${renderProbInspectorSvg(dist)}</div>
      <div class="a-prob-stats">
       <div class="a-prob-stat"><span>P10</span><strong>${escHtml(fmtVal(dist.p10, unit))}</strong></div>
       <div class="a-prob-stat is-p50"><span>P50</span><strong>${escHtml(fmtVal(dist.p50, unit))}</strong></div>
       <div class="a-prob-stat"><span>P90</span><strong>${escHtml(fmtVal(dist.p90, unit))}</strong></div>
       <div class="a-prob-stat"><span>Snitt</span><strong>${escHtml(fmtVal(dist.mean, unit))}</strong></div>
      </div>`
   : `<div class="a-prob-hint">${
      revealed ? 'Väntar på deltagarnas gissningar för att rita Monte Carlo-fördelning.' : 'Gissningar hålls dolda tills moderatorn avslöjar.'
     }</div>`;

 return `<div class="a-ge-pop" data-ge-pop role="dialog" aria-label="Gruppgissning">
  <div class="a-prob-head">
   <div>
    <div class="a-prob-title">${iconSvg('users', {size: 14})} Gruppgissning · ${escHtml(spec.label || key)}</div>
    <div class="a-prob-sub">${!revealed ? iconSvg('eyeOff', {size: 12}) : anonymous ? iconSvg('mask', {size: 12}) : iconSvg('users', {size: 12})} ${escHtml(statusText)}</div>
   </div>
   <button type="button" class="a-btn" data-ge-close style="height:22px;padding:0 6px" title="Stäng">×</button>
  </div>
  <div class="a-ge-slider-box">
   <div class="a-ge-slider-row">
    <span>Din gissning</span>
    <strong data-ge-live-val>${escHtml(fmtVal(sliderVal, unit))}</strong>
   </div>
   <input type="range" class="a-ge-range" data-ge-slider min="${spec.min}" max="${spec.max}" step="${spec.step || 1}" value="${sliderVal}">
   <div class="a-ge-bounds">
    <span>${escHtml(fmtVal(spec.min, unit))}</span>
    <span>${escHtml(fmtVal(spec.max, unit))}</span>
   </div>
  </div>
  ${statsHtml}
  <div class="a-prob-actions">
   <button type="button" class="a-btn primary" data-ge-send>${iconSvg('check', {size: 12})}<span>Skicka</span></button>
   ${canEdit ? `<button type="button" class="a-btn" data-ge-toggle-reveal>${iconSvg(revealed ? 'eyeOff' : 'eye', {size: 12})}<span>${revealed ? 'Dölj' : 'Avslöja alla'}</span></button>` : ''}
   ${revealed && dist ? `<button type="button" class="a-fx-chip" data-ge-open-mc title="Visa känslighet & fördelning">${iconSvg('barChart', {size: 12})}<span>MC</span></button>` : ''}
   ${canEdit ? `<button type="button" class="a-btn" data-ge-remove style="margin-left:auto" title="Ta bort gruppgissning">${iconSvg('trash', {size: 12})}</button>` : ''}
  </div>
 </div>`;
}

export function wireGroupEstimatePopover({popEl, unit = 'number', onClose, onStart, onSubmitValue, onToggleReveal, onRemove, onOpenMc}) {
 if (!popEl) return;
 popEl.addEventListener('pointerdown', e => e.stopPropagation());
 popEl.addEventListener('click', e => e.stopPropagation());
 popEl.querySelector('[data-ge-close]')?.addEventListener('click', () => onClose?.());
 popEl.querySelector('[data-ge-start]')?.addEventListener('click', () => {
  const minVal = Number(popEl.querySelector('[data-ge-cfg="min"]')?.value ?? 0);
  const maxVal = Number(popEl.querySelector('[data-ge-cfg="max"]')?.value ?? 100);
  const unitVal = safeStr(popEl.querySelector('[data-ge-cfg="unit"]')?.value || 'number');
  const hidden = Boolean(popEl.querySelector('[data-ge-cfg="hidden"]')?.checked);
  onStart?.({min: minVal, max: maxVal, unit: unitVal, revealed: !hidden});
 });
 const slider = popEl.querySelector('[data-ge-slider]');
 const liveLbl = popEl.querySelector('[data-ge-live-val]');
 slider?.addEventListener('input', () => {
  if (liveLbl) liveLbl.textContent = fmtVal(Number(slider.value), unit);
 });
 slider?.addEventListener('change', () => onSubmitValue?.(Number(slider.value)));
 popEl.querySelector('[data-ge-send]')?.addEventListener('click', () => {
  if (slider) onSubmitValue?.(Number(slider.value));
 });
 popEl.querySelector('[data-ge-toggle-reveal]')?.addEventListener('click', () => onToggleReveal?.());
 popEl.querySelector('[data-ge-open-mc]')?.addEventListener('click', () => onOpenMc?.());
 popEl.querySelector('[data-ge-remove]')?.addEventListener('click', () => onRemove?.());
}
