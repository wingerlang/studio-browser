// Hjälpare för cellfärg & regelbaserad färgsättning inuti Concept | Arks 🎨-popover.
// Håller reglagekomplexitet borta från toppbaren tills användaren öppnar 🎨.

import {FORMAT_RULE_OPS, SEMANTIC_RULE_TONES, describeFormatRule, normalizeFormatRule, resolveRuleToneColors} from '../formatRules.mjs';
import {colIndexToLabel} from '../formula.mjs';
import {escHtml, getThemePalette} from '../../suite/tokens.mjs';

export function renderColorAndRulesPopoverHtml({sheet, activeCol, rangeRef, themeId, palette, draft = {}}) {
 if (!sheet) return '';
 const colLbl = colIndexToLabel(activeCol);
 const colScope = `col:${activeCol}`;
 const scopeVal = draft.scope || colScope;
 const opVal = draft.op || 'gt';
 const bgVal = draft.bg || 'semantic:ok';
 const val1 = draft.value ?? '';
 const val2 = draft.value2 ?? '';
 const boldChecked = Boolean(draft.bold);
 const opObj = FORMAT_RULE_OPS.find(o => o.id === opVal) || FORMAT_RULE_OPS[0];
 const rules = Array.isArray(sheet.formatRules) ? sheet.formatRules : [];
 const themePalette = palette || getThemePalette(themeId);

 const toneChips = [
  ...SEMANTIC_RULE_TONES.map(t => {
   const c = resolveRuleToneColors(t.id, themeId);
   return `<button type="button" class="a-rule-tone${bgVal === t.id ? ' on' : ''}" data-rule-bg="${escHtml(t.id)}" style="background:${escHtml(c?.bgHex || t.lightBg)}" title="${escHtml(t.label)}"></button>`;
  }),
  ...themePalette.slice(0, 4).map((c, idx) => {
   const spec = `tone:${idx}`;
   return `<button type="button" class="a-rule-tone${bgVal === spec ? ' on' : ''}" data-rule-bg="${escHtml(spec)}" style="background:${escHtml(c.hex)}" title="${escHtml(c.label)}"></button>`;
  })
 ].join('');

 const rulesListHtml = rules.length
  ? `<div class="a-rule-list">${rules
     .map(
      r => `<div class="a-rule-item">
       <input type="checkbox" class="a-chk" data-rule-toggle="${escHtml(r.id)}" ${r.enabled !== false ? 'checked' : ''} title="Aktivera/pausa regel">
       <span class="a-rule-item-lbl" title="${escHtml(describeFormatRule(r, sheet))}">${escHtml(describeFormatRule(r, sheet))}</span>
       <button type="button" class="a-btn" style="height:20px;padding:0 5px" data-rule-del="${escHtml(r.id)}" title="Ta bort regel">×</button>
      </div>`
     )
     .join('')}</div>`
  : '<div style="font-size:11px;color:var(--muted)">Inga aktiva färgregler på detta blad än.</div>';

 return `<div class="a-color-pop" data-color-pop role="dialog" aria-label="Cellfärg och regelbaserad färgsättning">
  <div class="a-color-section">
   <div class="a-color-sec-head">
    <span>Cellfärg (${escHtml(rangeRef)})</span>
    <button type="button" class="a-btn" data-cell-tone="" style="height:20px;padding:0 6px;font-size:10.5px">Rensa</button>
   </div>
   <div class="a-color-swatches">
    ${themePalette
     .map(
      (c, idx) =>
       `<button type="button" class="suite-swatch" data-cell-tone="tone:${idx}" style="background:${escHtml(c.hex)}" title="${escHtml(c.label)}"></button>`
     )
     .join('')}
   </div>
  </div>

  <div class="a-rule-builder">
   <div class="a-color-sec-head">
    <span>Regelbaserad färg</span>
    <span style="font-size:10px;opacity:.8">${rules.length} ${rules.length === 1 ? 'regel' : 'regler'}</span>
   </div>
   <div class="a-rule-presets">
    <button type="button" class="a-fx-chip" data-rule-preset="gt0" title="Kolumn ${escHtml(colLbl)} > 0 → Grön">&gt; 0 Grön</button>
    <button type="button" class="a-fx-chip" data-rule-preset="lt0" title="Kolumn ${escHtml(colLbl)} < 0 → Röd">&lt; 0 Röd</button>
    <button type="button" class="a-fx-chip" data-rule-preset="empty" title="Tom cell i kolumn ${escHtml(colLbl)} → Gul">Tom Gul</button>
   </div>
   <div class="a-rule-row">
    <select class="a-select" data-rule-scope aria-label="Omfattning" style="flex:1;min-width:110px">
     <option value="${escHtml(colScope)}"${scopeVal === colScope ? ' selected' : ''}>Kolumn ${escHtml(colLbl)}</option>
     ${rangeRef.includes(':') ? `<option value="${escHtml(rangeRef)}"${scopeVal === rangeRef ? ' selected' : ''}>Urval (${escHtml(rangeRef)})</option>` : ''}
     <option value="all"${scopeVal === 'all' ? ' selected' : ''}>Hela bladet</option>
    </select>
    <select class="a-select" data-rule-op aria-label="Villkor" style="flex:1;min-width:110px">
     ${FORMAT_RULE_OPS.map(o => `<option value="${escHtml(o.id)}"${opVal === o.id ? ' selected' : ''}>${escHtml(o.label)}</option>`).join('')}
    </select>
   </div>
   ${
    opObj.needsValue
     ? `<div class="a-rule-row">
      <input type="text" class="a-gs-input" data-rule-val value="${escHtml(val1)}" placeholder="${opVal === 'contains' || opVal === 'not_contains' ? 'Text…' : 'Värde, t.ex. 0'}" aria-label="Villkorsvärde" style="flex:1;min-width:70px">
      ${
       opObj.needsValue2
        ? `<input type="text" class="a-gs-input" data-rule-val2 value="${escHtml(val2)}" placeholder="Till…" aria-label="Övre gräns" style="flex:1;min-width:60px">`
        : ''
      }
     </div>`
     : ''
   }
   <div class="a-rule-row" style="justify-content:space-between">
    <div style="display:flex;align-items:center;gap:4px;flex-wrap:wrap">${toneChips}</div>
    <label style="display:inline-flex;align-items:center;gap:3px;font-size:11px;cursor:pointer">
     <input type="checkbox" class="a-chk" data-rule-bold ${boldChecked ? 'checked' : ''}>
     <span>Fet</span>
    </label>
    <button type="button" class="a-btn primary" data-rule-add style="height:24px;padding:0 9px;font-size:11px">+ Regel</button>
   </div>
   ${rulesListHtml}
  </div>
 </div>`;
}

export function wireColorAndRulesPopover({popEl, sheet, draft, onDraftChange, onAddRule, onToggleRule, onDeleteRule, onApplyTone}) {
 if (!popEl || !sheet) return;
 popEl.addEventListener('pointerdown', e => e.stopPropagation());
 popEl.addEventListener('click', e => e.stopPropagation());

 popEl.querySelectorAll('[data-cell-tone]').forEach(btn => {
  btn.addEventListener('click', () => onApplyTone?.(btn.dataset.cellTone || ''));
 });

 const scopeSel = popEl.querySelector('[data-rule-scope]');
 scopeSel?.addEventListener('change', () => onDraftChange?.({scope: scopeSel.value}, false));

 popEl.querySelectorAll('[data-rule-preset]').forEach(btn => {
  btn.addEventListener('click', () => {
   const kind = btn.dataset.rulePreset;
   const scope = scopeSel?.value || draft.scope || 'col:0';
   if (kind === 'gt0') onAddRule?.(normalizeFormatRule({scope, op: 'gt', value: '0', bg: 'semantic:ok'}));
   else if (kind === 'lt0') onAddRule?.(normalizeFormatRule({scope, op: 'lt', value: '0', bg: 'semantic:bad'}));
   else if (kind === 'empty') onAddRule?.(normalizeFormatRule({scope, op: 'empty', value: '', bg: 'semantic:warn'}));
  });
 });

 const opSel = popEl.querySelector('[data-rule-op]');
 opSel?.addEventListener('change', () => onDraftChange?.({op: opSel.value}, true));

 const val1Inp = popEl.querySelector('[data-rule-val]');
 val1Inp?.addEventListener('input', () => onDraftChange?.({value: val1Inp.value}, false));
 val1Inp?.addEventListener('keydown', e => e.stopPropagation());

 const val2Inp = popEl.querySelector('[data-rule-val2]');
 val2Inp?.addEventListener('input', () => onDraftChange?.({value2: val2Inp.value}, false));
 val2Inp?.addEventListener('keydown', e => e.stopPropagation());

 popEl.querySelectorAll('[data-rule-bg]').forEach(btn => {
  btn.addEventListener('click', () => onDraftChange?.({bg: btn.dataset.ruleBg}, true));
 });

 const boldChk = popEl.querySelector('[data-rule-bold]');
 boldChk?.addEventListener('change', () => onDraftChange?.({bold: boldChk.checked}, false));

 popEl.querySelector('[data-rule-add]')?.addEventListener('click', () => {
  const opMeta = FORMAT_RULE_OPS.find(o => o.id === (opSel?.value || draft.op || 'gt'));
  const v1 = val1Inp ? val1Inp.value : draft.value || '';
  const v2 = val2Inp ? val2Inp.value : draft.value2 || '';
  if (opMeta?.needsValue && !String(v1).trim()) {
   val1Inp?.focus?.();
   return;
  }
  const rule = normalizeFormatRule({
   scope: scopeSel?.value || draft.scope,
   op: opSel?.value || draft.op || 'gt',
   value: v1,
   value2: v2,
   bg: draft.bg || 'semantic:ok',
   bold: Boolean(boldChk?.checked)
  });
  onAddRule?.(rule);
 });

 popEl.querySelectorAll('[data-rule-toggle]').forEach(chk => {
  chk.addEventListener('change', () => onToggleRule?.(chk.dataset.ruleToggle, chk.checked));
 });

 popEl.querySelectorAll('[data-rule-del]').forEach(btn => {
  btn.addEventListener('click', () => onDeleteRule?.(btn.dataset.ruleDel));
 });
}
