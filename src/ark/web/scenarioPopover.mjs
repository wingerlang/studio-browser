// Scenarier, interaktiva reglage och förslagsgrenar ("sandlåda") med semantisk diff för Concept | Ark.
// Utbruten UI-modul utan direkt DOM-injektion.

import {iconSvg} from '../../suite/icons.mjs';
import {escHtml} from '../../suite/tokens.mjs';
import {computeProposalSemanticDiff} from '../assertions.mjs';
import {applyArkOp} from '../model.mjs';
import {formatDiffBadge} from '../scenarios.mjs';

function renderProposalCardHtml(doc, prop, {previewProposalId = null, canEdit = false} = {}) {
 const diff = computeProposalSemanticDiff(doc, prop, applyArkOp);
 const isPreview = previewProposalId === prop.id;
 const broken = diff.assertions?.newlyBroken || [];
 const outputs = (diff.impactedOutputs || []).slice(0, 3);
 const srcLabel = prop.source === 'ai' ? 'AI' : prop.source === 'sandbox' ? 'Sandlåda' : 'Förslag';

 return `<div class="a-prop-card${isPreview ? ' is-preview' : ''}${broken.length ? ' has-broken' : ''}" data-prop-card="${escHtml(prop.id)}">
  <div class="a-prop-top">
   <span class="a-sc-tag">${escHtml(srcLabel)}</span>
   <strong class="a-prop-title">${escHtml(prop.title || 'Förslag')}</strong>
  </div>
  <div class="a-prop-head">${escHtml(diff.headline || prop.summary || '')}</div>
  ${
   outputs.length
    ? `<div class="a-prop-outs">${outputs
       .map(
        o =>
         `<span class="a-delta-pill ${o.direction === 'up' ? 'up' : 'down'}">${escHtml(o.label.replace(/\s*\([A-Z]+\d+\)$/, ''))}: ${escHtml(formatDiffBadge({delta: o.delta, pct: o.pct}))}</span>`
       )
       .join('')}</div>`
    : ''
  }
  ${
   broken.length
    ? `<div class="a-prop-warn">${iconSvg('alert', {size: 12})} ${broken.length} ${broken.length === 1 ? 'bruten kontroll' : 'brutna kontroller'}: ${escHtml(broken.map(b => `${b.key} (${b.message})`).join(', '))}</div>`
    : ''
  }
  <div class="a-prop-acts">
   <button type="button" class="a-fx-chip${isPreview ? ' on' : ''}" data-prop-preview="${escHtml(prop.id)}">${iconSvg('eye', {size: 12})}<span>${isPreview ? 'Förhandsvisas' : 'Förhandsgranska'}</span></button>
   ${
    canEdit
     ? `<button type="button" class="a-btn primary" style="height:22px;padding:0 7px;font-size:10.5px" data-prop-accept="${escHtml(prop.id)}">${iconSvg('check', {size: 11})}<span>Verkställ</span></button>
        <button type="button" class="a-btn" style="height:22px;padding:0 6px;font-size:10.5px" data-prop-discard="${escHtml(prop.id)}" title="Kasta förslag">× Kasta</button>`
     : ''
   }
  </div>
 </div>`;
}

/**
 * Renderar scenario- och förslagsgrenspopovern för Concept | Ark.
 * @param {Record<string, any>} opts
 * @returns {string}
 */
export function renderScenarioPopoverHtml({
 doc,
 scenarioDraftName = '',
 showScenarioDiff = false,
 canEdit = false,
 previewProposalId = null,
 sandboxActive = false,
 sandboxOpCount = 0
} = {}) {
 if (!doc) return '';
 const scenarios = Object.values(doc.scenarios || {});
 const presets = ['Bas', 'Optimistisk', 'Kris'];
 const missingPresets = presets.filter(p => !scenarios.some(s => String(s.name || '').toLowerCase() === p.toLowerCase()));
 const pendingProposals = Object.values(doc.proposals || {}).filter(p => p && p.status === 'pending');

 return `<div class="a-scenario-pop" role="dialog" aria-label="Scenarier & kalkylreglage">
  <div class="a-sc-head">
   <strong>${iconSvg('layers', {size: 13})} Scenarier &amp; grenar</strong>
   <button type="button" class="a-btn" data-sc-close aria-label="Stäng">×</button>
  </div>
  <div class="a-sc-list">
   ${
    scenarios.length
     ? scenarios
        .map(s => {
         const isAct = s.id === doc.activeScenarioId;
         const isBase = s.id === doc.baseScenarioId;
         const isPub = s.visibility === 'public-approved';
         return `<div class="a-sc-row${isAct ? ' is-active' : ''}">
          <button type="button" class="a-sc-pick" data-sc-apply="${escHtml(s.id)}">
           <span>${escHtml(s.name)}</span>
           ${isBase ? '<span class="a-sc-tag">Bas</span>' : ''}
          </button>
          ${
           canEdit
            ? `<button type="button" class="a-btn" data-sc-vis="${escHtml(s.id)}" title="${isPub ? 'Publik (synlig via QR)' : 'Intern (endast org)'}">${iconSvg(isPub ? 'globe' : 'lock', {size: 12})}</button>
               <button type="button" class="a-btn" data-sc-del="${escHtml(s.id)}" title="Ta bort scenario">×</button>`
            : ''
          }
         </div>`;
        })
        .join('')
     : '<div style="opacity:.7;font-size:11.5px;padding:4px 2px">Spara ett Bas-scenario för att börja simulera grenar utan filkopior.</div>'
   }
  </div>
  ${
   canEdit
    ? `<div class="a-sc-save-row">
     <input type="text" class="a-sc-input" data-sc-name value="${escHtml(scenarioDraftName)}" placeholder="Namn på snapshot…">
     <button type="button" class="a-btn primary" data-sc-save>Spara</button>
    </div>
    ${
     missingPresets.length
      ? `<div class="a-sc-presets">${missingPresets
         .map(p => `<button type="button" class="a-fx-chip" data-sc-preset="${escHtml(p)}">+ Spara ${escHtml(p)}</button>`)
         .join('')}</div>`
      : ''
    }`
    : ''
  }
  <div class="a-sc-foot">
   <button type="button" class="a-fx-chip${showScenarioDiff ? ' on' : ''}" data-sc-diff-toggle ${doc.baseScenarioId ? '' : 'disabled'}>Δ Visa diff mot Bas</button>
   ${
    canEdit
     ? `<button type="button" class="a-fx-chip" data-sc-add-widget>+ Reglage</button>
        ${scenarios.length ? '<button type="button" class="a-fx-chip" data-sc-add-switcher>+ Scenarieväljare</button>' : ''}`
     : ''
   }
  </div>

  <div class="a-prop-sec">
   <div class="a-sc-head">
    <span class="a-calc-sub-lbl">Förslag &amp; sandlådegrenar (${pendingProposals.length})</span>
    ${
     canEdit
      ? sandboxActive
       ? `<span class="a-sc-tag">Sandlåda · ${sandboxOpCount}</span>`
       : `<button type="button" class="a-fx-chip" data-sandbox-start title="Testa ändringar i en isolerad gren före publicering">+ Ny sandlåda</button>`
      : ''
    }
   </div>
   ${
    sandboxActive && canEdit
     ? `<div class="a-prop-acts">
      <button type="button" class="a-btn primary" style="height:22px;padding:0 7px;font-size:10.5px" data-sandbox-save ${sandboxOpCount ? '' : 'disabled'}>Spara som förslag</button>
      <button type="button" class="a-btn" style="height:22px;padding:0 7px;font-size:10.5px" data-sandbox-cancel>Avbryt</button>
     </div>`
     : ''
   }
   ${
    pendingProposals.length
     ? `<div class="a-prop-list">${pendingProposals.map(p => renderProposalCardHtml(doc, p, {previewProposalId, canEdit})).join('')}</div>`
     : '<div style="opacity:.68;font-size:11px">Inga väntande förslagsgrenar. Använd sandlåda eller AI-förslag för granskning med semantisk diff.</div>'
   }
  </div>
 </div>`;
}

/**
 * Renderar ett enskilt kalkylreglage eller KPI-kort i remsan eller inbäddat läge.
 */
export function renderWidgetCardHtml(w, evalPayload, {canEdit = false, embedMode = false} = {}) {
 const diffCls = w.direction === 'up' ? 'up' : w.direction === 'down' ? 'down' : '';
 const diffHtml = w.diffBadge ? `<span class="a-delta-pill ${diffCls}">${escHtml(w.diffBadge)}</span>` : '';
 const isPub = w.visibility === 'public-approved';
 const adminCtrls =
  !embedMode && canEdit
   ? `<span style="display:inline-flex;gap:3px">
      <button type="button" class="a-btn" style="height:20px;padding:0 5px;font-size:10.5px" data-w-vis="${escHtml(w.id)}" title="${isPub ? 'Publik (synlig för QR-gäst)' : 'Intern (visibility: org)'}">${iconSvg(isPub ? 'globe' : 'lock', {size: 11})}</button>
      <button type="button" class="a-btn" style="height:20px;padding:0 5px;font-size:11px" data-w-del="${escHtml(w.id)}" title="Ta bort verktyg">×</button>
     </span>`
   : `<span title="${isPub ? 'Publik' : 'Intern'}">${iconSvg(isPub ? 'globe' : 'lock', {size: 11})}</span>`;

 if (w.kind === 'scenario-switch') {
  return `<div class="a-wcard" data-widget-id="${escHtml(w.id)}">
   <div class="a-wcard-top"><span>◈ ${escHtml(w.title || 'Scenarier')}</span>${adminCtrls}</div>
   <div class="a-widget-seg">
    ${evalPayload.scenarios
     .map(
      s => `<button type="button" class="${s.isActive ? 'on' : ''}" data-w-scenario="${escHtml(s.id)}" ${canEdit ? '' : 'disabled'}>${escHtml(s.name)}</button>`
     )
     .join('')}
   </div>
  </div>`;
 }

 if (w.kind === 'slider') {
  const num = typeof w.numeric === 'number' ? w.numeric : 0;
  const min = Number.isFinite(w.min) ? w.min : 0;
  const max = Number.isFinite(w.max) ? w.max : Math.max(100, num * 2);
  const step = Number.isFinite(w.step) && w.step > 0 ? w.step : 1;
  return `<div class="a-wcard" data-widget-id="${escHtml(w.id)}">
   <div class="a-wcard-top"><span>${escHtml(w.title)}</span>${adminCtrls}</div>
   <div class="a-wcard-val"><span data-w-readout="${escHtml(w.id)}">${escHtml(String(w.currentDisplay || num))}</span>${w.unit ? `<span style="font-size:12px;opacity:.7">${escHtml(w.unit)}</span>` : ''}${diffHtml}</div>
   <input type="range" class="a-wcard-range" data-w-slider="${escHtml(w.id)}" data-w-sheet="${escHtml(w.sheetId)}" data-w-key="${escHtml(w.cellKey)}" min="${min}" max="${max}" step="${step}" value="${num}" ${canEdit ? '' : 'disabled'}>
  </div>`;
 }

 if (w.kind === 'toggle') {
  const checked = w.currentValue === true || /^(true|1|sant|ja)$/i.test(String(w.currentRaw || '').trim());
  return `<div class="a-wcard" data-widget-id="${escHtml(w.id)}">
   <div class="a-wcard-top"><span>${escHtml(w.title)}</span>${adminCtrls}</div>
   <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-weight:600;padding:4px 0">
    <input type="checkbox" class="a-chk" data-w-toggle="${escHtml(w.id)}" data-w-sheet="${escHtml(w.sheetId)}" data-w-key="${escHtml(w.cellKey)}" ${checked ? 'checked' : ''} ${canEdit ? '' : 'disabled'}>
    <span>${checked ? 'Aktiv' : 'Av'}</span>
    ${diffHtml}
   </label>
  </div>`;
 }

 return `<div class="a-wcard" data-widget-id="${escHtml(w.id)}">
  <div class="a-wcard-top"><span>${iconSvg('star', {size: 12})} ${escHtml(w.title)}</span>${adminCtrls}</div>
  <div class="a-wcard-val"><span>${escHtml(String(w.currentDisplay || '—'))}</span>${diffHtml}</div>
 </div>`;
}

/**
 * Kopplar scenario-, widget-, sandlåde- och förslagsgrenshändelser i Concept | Ark.
 */
export function wireScenarioAndWidgetEvents(host) {
 const s = host?.shell;
 if (!s) return;
 s.querySelector('.a-scenario-pop')?.addEventListener('pointerdown', e => e.stopPropagation());
 s.querySelector('[data-action="scenario-pop"]')?.addEventListener('click', e => {
  e.stopPropagation();
  const next = !host.scenarioPopOpen;
  host.closeAllPopovers();
  host.scenarioPopOpen = next;
  host.render();
 });
 s.querySelector('[data-sc-close]')?.addEventListener('click', () => {
  host.scenarioPopOpen = false;
  host.render();
 });
 const scInp = s.querySelector('[data-sc-name]');
 scInp?.addEventListener('input', () => {
  host.scenarioDraftName = scInp.value;
 });
 scInp?.addEventListener('keydown', e => {
  e.stopPropagation();
  if (e.key === 'Enter') {
   e.preventDefault();
   host.saveScenario(scInp.value);
  }
 });
 s.querySelector('[data-sc-save]')?.addEventListener('click', () => host.saveScenario(scInp?.value || host.scenarioDraftName));
 s.querySelectorAll('[data-sc-preset]').forEach(btn => {
  btn.addEventListener('click', () =>
   host.saveScenario(btn.dataset.scPreset, {
    setBase: btn.dataset.scPreset === 'Bas'
   })
  );
 });
 s.querySelectorAll('[data-sc-apply]').forEach(btn => {
  btn.addEventListener('click', () => host.applyScenario(btn.dataset.scApply));
 });
 s.querySelectorAll('[data-sc-vis]').forEach(btn => {
  btn.addEventListener('click', () => {
   const sc = host.doc?.scenarios?.[btn.dataset.scVis];
   if (!sc) return;
   const nextVis = sc.visibility === 'public-approved' ? 'org' : 'public-approved';
   host.sendOp({
    type: 'scenario:save',
    id: sc.id,
    name: sc.name,
    description: sc.description,
    sheetValues: sc.sheetValues,
    visibility: nextVis
   });
  });
 });
 s.querySelectorAll('[data-sc-del]').forEach(btn => {
  btn.addEventListener('click', () => host.sendOp({type: 'scenario:delete', id: btn.dataset.scDel}));
 });
 s.querySelector('[data-sc-diff-toggle]')?.addEventListener('click', () => {
  host.showScenarioDiff = !host.showScenarioDiff;
  host.render();
 });
 s.querySelector('[data-sc-add-widget]')?.addEventListener('click', () => host.addWidgetFromActiveCell());
 s.querySelector('[data-sc-add-switcher]')?.addEventListener('click', () => host.addWidgetFromActiveCell('scenario-switch'));

 // Förslagsgrenar & sandlåda
 s.querySelector('[data-sandbox-start]')?.addEventListener('click', () => host.startSandboxBranch?.());
 s.querySelectorAll('[data-sandbox-save]').forEach(btn => {
  btn.addEventListener('click', () => host.commitSandboxAsProposal?.());
 });
 s.querySelectorAll('[data-sandbox-cancel]').forEach(btn => {
  btn.addEventListener('click', () => host.cancelSandboxBranch?.());
 });
 s.querySelectorAll('[data-prop-preview]').forEach(btn => {
  btn.addEventListener('click', () => host.toggleProposalPreview?.(btn.dataset.propPreview));
 });
 s.querySelectorAll('[data-prop-accept]').forEach(btn => {
  btn.addEventListener('click', () => host.acceptProposalBranch?.(btn.dataset.propAccept));
 });
 s.querySelectorAll('[data-prop-discard]').forEach(btn => {
  btn.addEventListener('click', () => host.discardProposalBranch?.(btn.dataset.propDiscard));
 });

 s.querySelectorAll('[data-w-scenario]').forEach(btn => {
  btn.addEventListener('click', () => host.applyScenario(btn.dataset.wScenario));
 });
 s.querySelectorAll('[data-w-slider]').forEach(inp => {
  inp.addEventListener('input', () => {
   const readout = s.querySelector(`[data-w-readout="${inp.dataset.wSlider}"]`);
   if (readout) readout.textContent = inp.value;
  });
  inp.addEventListener('change', () => {
   host.sendOp({
    type: 'cell:set',
    sheetId: inp.dataset.wSheet,
    key: inp.dataset.wKey,
    raw: String(inp.value)
   });
  });
 });
 s.querySelectorAll('[data-w-toggle]').forEach(chk => {
  chk.addEventListener('change', () => {
   host.sendOp({
    type: 'cell:set',
    sheetId: chk.dataset.wSheet,
    key: chk.dataset.wKey,
    raw: chk.checked ? 'true' : 'false'
   });
  });
 });
 s.querySelectorAll('[data-w-vis]').forEach(btn => {
  btn.addEventListener('click', () => {
   const w = host.doc?.widgets?.[btn.dataset.wVis];
   if (!w) return;
   host.sendOp({
    type: 'widget:upsert',
    ...w,
    visibility: w.visibility === 'public-approved' ? 'org' : 'public-approved'
   });
  });
 });
 s.querySelectorAll('[data-w-del]').forEach(btn => {
  btn.addEventListener('click', () => host.sendOp({type: 'widget:delete', id: btn.dataset.wDel}));
 });
}
