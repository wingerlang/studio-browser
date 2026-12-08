// Hjälpare för Monte Carlo-inspektorn (P10/P50/P90, fördelning och känslighet) i Concept | Ark.
// Genererar en HTML-sträng utan DOM-mutering eller sidoeffekter.

import {iconSvg} from '../../suite/icons.mjs';
import {describeProbSpec, formatCompactProbNumber, renderProbInspectorSvg} from '../probabilistic.mjs';
import {escHtml} from '../../suite/tokens.mjs';

export function renderProbInspectorPopoverHtml({sheet, cellKey: key, dist}) {
 if (!sheet || !key || !dist) return '';
 const subText = dist.spec ? describeProbSpec(dist.spec) : `Monte Carlo · ${dist.iterations || 400} simuleringar`;
 const unit = dist.unit || 'number';
 const chancePosPct = Math.round((dist.chancePositive || 0) * 100);
 const chanceNegPct = Math.round((dist.chanceNegative || 0) * 100);
 const drivers = Array.isArray(dist.sensitivity) ? dist.sensitivity : [];

 const sensHtml = drivers.length
  ? `<div class="a-prob-sens">
     <div class="a-prob-sec-title">Känslighet · driver varians</div>
     ${drivers
      .map(d => {
       const pct = Math.max(1, Math.min(100, Math.round(d.sharePct || 0)));
       const sign = d.direction === 'down' ? '−' : '+';
       return `<button type="button" class="a-prob-sens-row" data-prob-jump-key="${escHtml(d.key)}" data-prob-jump-sheet="${escHtml(d.sheetId || sheet.id)}" title="Hoppa till ${escHtml(d.label)}">
        <span class="a-prob-sens-lbl">${escHtml(d.label)}</span>
        <span class="a-prob-sens-bar"><span class="a-prob-sens-fill${d.direction === 'down' ? ' is-neg' : ''}" style="width:${pct}%"></span></span>
        <span class="a-prob-sens-pct">${sign}${pct}%</span>
       </button>`;
      })
      .join('')}
    </div>`
  : `<div class="a-prob-hint">${dist.kind === 'input' ? 'Indatacell — lägg till formler (t.ex. =SUMMA eller =B2*C2) för att se utfall och känslighet.' : 'Känslighetsdata ej tillgänglig för denna cell.'}</div>`;

 return `<div class="a-prob-pop" data-prob-pop role="dialog" aria-label="Osäkerhet och Monte Carlo-analys">
  <div class="a-prob-head">
   <div>
    <div class="a-prob-title">${escHtml(dist.label || key)}</div>
    <div class="a-prob-sub">${escHtml(subText)}</div>
   </div>
   <button type="button" class="a-btn" data-prob-close style="height:22px;padding:0 6px" title="Stäng">×</button>
  </div>
  <div class="a-prob-chart">${renderProbInspectorSvg(dist)}</div>
  <div class="a-prob-stats">
   <div class="a-prob-stat"><span>P10 (Låg)</span><strong>${escHtml(formatCompactProbNumber(dist.p10, unit))}</strong></div>
   <div class="a-prob-stat is-p50"><span>P50 (Median)</span><strong>${escHtml(formatCompactProbNumber(dist.p50, unit))}</strong></div>
   <div class="a-prob-stat"><span>P90 (Hög)</span><strong>${escHtml(formatCompactProbNumber(dist.p90, unit))}</strong></div>
   <div class="a-prob-stat"><span>Snitt</span><strong>${escHtml(formatCompactProbNumber(dist.mean, unit))}</strong></div>
  </div>
  <div class="a-prob-pills">
   <span class="a-prob-pill is-pos">Chans &gt; 0: ${chancePosPct}%</span>
   ${chanceNegPct > 0 ? `<span class="a-prob-pill is-neg">Risk &lt; 0: ${chanceNegPct}%</span>` : ''}
   <span class="a-prob-pill">Min–Max: ${escHtml(formatCompactProbNumber(dist.min, unit))}–${escHtml(formatCompactProbNumber(dist.max, unit))}</span>
  </div>
  ${sensHtml}
  <div class="a-prob-actions">
   <button type="button" class="a-fx-chip" data-prob-insert-fn="P10" title="Infoga =P10(${escHtml(key)}) i intilliggande cell">=P10</button>
   <button type="button" class="a-fx-chip" data-prob-insert-fn="P90" title="Infoga =P90(${escHtml(key)}) i intilliggande cell">=P90</button>
   <button type="button" class="a-fx-chip" data-prob-insert-fn="CHANS" title="Infoga =CHANS(${escHtml(key)}; &quot;&gt;0&quot;) i intilliggande cell">=CHANS</button>
   <button type="button" class="a-btn" data-prob-reroll style="height:22px;padding:0 7px;margin-left:auto" title="Kör ny simulering med nytt frö">${iconSvg('dice', {size: 12})}<span>Slumpa om</span></button>
  </div>
 </div>`;
}

export function wireProbInspectorPopover({popEl, onClose, onJumpCell, onInsertFormula, onReroll}) {
 if (!popEl) return;
 popEl.addEventListener('pointerdown', e => e.stopPropagation());
 popEl.addEventListener('click', e => e.stopPropagation());
 popEl.querySelector('[data-prob-close]')?.addEventListener('click', () => onClose?.());
 popEl.querySelectorAll('[data-prob-jump-key]').forEach(btn => {
  btn.addEventListener('click', () => onJumpCell?.(btn.dataset.probJumpSheet || '', btn.dataset.probJumpKey || ''));
 });
 popEl.querySelectorAll('[data-prob-insert-fn]').forEach(btn => {
  btn.addEventListener('click', () => onInsertFormula?.(btn.dataset.probInsertFn || 'P50'));
 });
 popEl.querySelector('[data-prob-reroll]')?.addEventListener('click', () => onReroll?.());
}
