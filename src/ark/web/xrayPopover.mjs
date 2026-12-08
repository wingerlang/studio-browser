// Popover för Röntgen-växlaren ("X-Ray Overlays") i Concept | Ark.
// Genererar ren HTML-sträng utan direkt DOM-injektion så inkapsling bevaras.

import {iconSvg} from '../../suite/icons.mjs';
import {escHtml} from '../../suite/tokens.mjs';
import {XRAY_LENSES, XRAY_LENS_META} from '../xray.mjs';

const LENS_ICONS = Object.freeze({
 lineage: 'branch',
 provenance: 'compass',
 sensitivity: 'target',
 deadcode: 'ghost'
});

function renderLegendForLens(lens, analysis, sheet, activeKey) {
 if (lens === 'provenance') {
  const counts = analysis?.provenance?.counts || {};
  const overrides = analysis?.provenance?.overrides || [];
  const jumpList = overrides
   .slice(0, 8)
   .map(
    o =>
     `<button type="button" class="a-xray-jump-row" data-xray-jump="${escHtml(o.key)}" title="${escHtml(o.tooltip)}"><span class="a-xray-jump-k">${escHtml(o.key)}</span><span class="a-xray-jump-txt">${escHtml(o.previousFormula ? `${o.previousFormula} → ersatt` : 'Avvikande värde')}</span></button>`
   )
   .join('');
  return `<div class="a-xray-legend">
   <span class="a-xray-dot is-live">${iconSvg('bolt', {size: 11})} Live (${counts.live || 0})</span>
   <span class="a-xray-dot is-formula">fx Formel (${counts.formula || 0})</span>
   <span class="a-xray-dot is-manual">${iconSvg('edit', {size: 11})} Manuell (${counts.manual || 0})</span>
   <span class="a-xray-dot is-prob">≈ Intervall (${counts.probabilistic || 0})</span>
   <span class="a-xray-dot is-override">${iconSvg('alert', {size: 11})} Override (${counts.override || 0})</span>
  </div>${overrides.length ? `<div class="a-xray-jump-list"><div class="a-calc-sub-lbl">Manuella overrides (${overrides.length})</div>${jumpList}</div>` : '<div class="a-xray-empty">Inga dolda overrides hittades på bladet</div>'}`;
 }

 if (lens === 'sensitivity') {
  const sens = analysis?.sensitivity || {};
  const drivers = Array.isArray(sens.drivers) ? sens.drivers : [];
  const activeRaw = String(sheet?.cells?.[activeKey]?.raw ?? '');
  const canPickActive = activeKey && activeRaw.startsWith('=') && activeKey !== sens.targetKey;
  const pickBtn = canPickActive
   ? `<button type="button" class="a-fx-chip" data-xray-pick-target="${escHtml(activeKey)}">${iconSvg('target', {size: 12})} Mål: ${escHtml(activeKey)}</button>`
   : '';
  const targetBanner = sens.targetKey
   ? `<div class="a-xray-target-row"><span>Målcell: <strong>${escHtml(sens.targetLabel || sens.targetKey)}</strong>${sens.targetDisplay ? ` (${escHtml(sens.targetDisplay)})` : ''}</span>${pickBtn}</div>`
   : `<div class="a-xray-empty">Markera en formelcell för att beräkna känslighet.${pickBtn}</div>`;
  const driverRows = drivers
   .slice(0, 7)
   .map(d => {
    const sign = d.direction === 'down' ? '−' : '+';
    return `<button type="button" class="a-xray-jump-row" data-xray-jump="${escHtml(d.key)}" title="${escHtml(d.label)}">
     <span class="a-xray-jump-k">${escHtml(d.key)}</span>
     <span class="a-xray-jump-txt">${escHtml(d.label)}</span>
     <span class="a-xray-jump-pct ${d.direction === 'down' ? 'is-neg' : 'is-pos'}">${sign}${d.sharePct.toFixed(1)}%</span>
    </button>`;
   })
   .join('');
  return `${targetBanner}${drivers.length ? `<div class="a-xray-jump-list"><div class="a-calc-sub-lbl">Starkast påverkande indata</div>${driverRows}</div>` : ''}`;
 }

 if (lens === 'deadcode') {
  const dc = analysis?.deadcode || {};
  const counts = dc.counts || {};
  const dead = [...(dc.deadFormulas || []), ...(dc.orphanInputs || [])];
  const jumpRows = dead
   .slice(0, 8)
   .map(item => {
    const badge = item.status === 'dead-formula' ? 'Spökformel' : 'Oanvänd';
    return `<button type="button" class="a-xray-jump-row" data-xray-jump="${escHtml(item.key)}" title="${escHtml(item.tooltip)}">
     <span class="a-xray-jump-k">${escHtml(item.key)}</span>
     <span class="a-xray-jump-txt">${escHtml(item.label)}</span>
     <span class="a-xray-jump-tag">${escHtml(badge)}</span>
    </button>`;
   })
   .join('');
  return `<div class="a-xray-legend">
   <span class="a-xray-dot is-dead">${iconSvg('ghost', {size: 11})} Spökformel (${counts['dead-formula'] || 0})</span>
   <span class="a-xray-dot is-orphan">○ Oanvänd (${counts['orphan-input'] || 0})</span>
   <span class="a-xray-dot is-end">${iconSvg('star', {size: 11})} Slutpunkt (${counts.endpoint || 0})</span>
  </div>${dead.length ? `<div class="a-xray-jump-list"><div class="a-calc-sub-lbl">Oanvända celler (${dead.length})</div>${jumpRows}</div>` : '<div class="a-xray-empty">Inga övergivna celler eller spökformler</div>'}`;
 }

 return `<div class="a-xray-empty">Visar pilar för uppströms källor &amp; nedströms beroenden runt aktiv cell. Tips: håll ned <strong>Alt</strong> för snabb röntgen.</div>`;
}

/**
 * Renderar HTML för Röntgen-växlarens popover.
 * @param {{ active?: boolean, lens?: string, analysis?: any, sheet?: any, activeKey?: string }} [opts]
 * @returns {string}
 */
export function renderXrayPopoverHtml({active = false, lens = 'lineage', analysis = null, sheet = null, activeKey = ''} = {}) {
 const curLens = XRAY_LENSES.includes(/** @type {any} */ (lens)) ? lens : 'lineage';
 return `<div class="a-xray-pop" data-xray-pop role="dialog" aria-label="Röntgenlinser (X-Ray Overlays)">
  <div class="a-color-sec-head">
   <span>Röntgenlinser (X-Ray)</span>
   <button type="button" class="a-fx-chip${active ? ' on' : ''}" data-xray-toggle aria-pressed="${active ? 'true' : 'false'}">${active ? 'Aktiv' : 'Av'}</button>
  </div>
  <div class="a-xray-lens-grid">
   ${XRAY_LENSES.map(id => {
    const m = XRAY_LENS_META[id];
    const isSel = curLens === id;
    return `<button type="button" class="a-xray-lens-btn${isSel ? ' on' : ''}" data-xray-lens="${id}" title="${escHtml(m.desc)}">
     <span class="a-xray-lens-ico">${iconSvg(LENS_ICONS[id] || 'eye', {size: 13})}</span>
     <span class="a-xray-lens-lbl">${escHtml(m.label)}</span>
    </button>`;
   }).join('')}
  </div>
  ${renderLegendForLens(curLens, analysis, sheet, activeKey)}
  <div class="a-xray-foot">Snabbval: Alt+Shift+X växlar lins · Alt+1–4 väljer direkt</div>
 </div>`;
}

/**
 * Kopplar klickhändelser inuti Röntgen-popoveren.
 * @param {{ popEl?: HTMLElement | null, onSelectLens?: (lens: string) => void, onToggle?: () => void, onJumpCell?: (key: string) => void, onPickTarget?: (key: string) => void }} [opts]
 */
export function wireXrayPopover({popEl, onSelectLens, onToggle, onJumpCell, onPickTarget} = {}) {
 if (!popEl) return;
 popEl.addEventListener('pointerdown', e => e.stopPropagation());
 popEl.addEventListener('click', e => e.stopPropagation());

 popEl.querySelector('[data-xray-toggle]')?.addEventListener('click', () => onToggle?.());
 popEl.querySelectorAll('[data-xray-lens]').forEach(btn => {
  btn.addEventListener('click', () => {
   const lens = btn.getAttribute('data-xray-lens');
   if (lens) onSelectLens?.(lens);
  });
 });
 popEl.querySelectorAll('[data-xray-jump]').forEach(btn => {
  btn.addEventListener('click', () => {
   const key = btn.getAttribute('data-xray-jump');
   if (key) onJumpCell?.(key);
  });
 });
 popEl.querySelectorAll('[data-xray-pick-target]').forEach(btn => {
  btn.addEventListener('click', () => {
   const key = btn.getAttribute('data-xray-pick-target');
   if (key) onPickTarget?.(key);
  });
 });
}
