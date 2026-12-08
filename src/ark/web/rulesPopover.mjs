// Hjälpare för cellfärg, snabbskrivna regler, rad/kolumn-omfattning och återanvändbara regelmallar i Concept | Ark.
// Håller reglagekomplexitet borta från toppbaren tills användaren öppnar färg- & regelväljaren.

import {FORMAT_RULE_OPS, SEMANTIC_RULE_TONES, describeFormatRule, normalizeFormatRule, parseSimpleRules, resolveRuleToneColors} from '../formatRules.mjs';
import {colIndexToLabel} from '../formula.mjs';
import {describeRuleTemplate} from '../ruleTemplates.mjs';
import {iconSvg} from '../../suite/icons.mjs';
import {escHtml, getThemePalette} from '../../suite/tokens.mjs';

function formatForeignScopeLabel(scopeVal, sheet) {
 if (scopeVal.startsWith('col:')) {
  const c = Number(scopeVal.slice(4));
  const lbl = colIndexToLabel(c);
  const title = sheet?.columns?.[String(c)]?.title;
  return title && title !== lbl ? `Kolumn ${lbl} (${title})` : `Kolumn ${lbl}`;
 }
 if (scopeVal.startsWith('row:')) return `Rad ${Number(scopeVal.slice(4)) + 1}`;
 return `Område (${scopeVal})`;
}

export function renderColorAndRulesPopoverHtml({
 sheet,
 activeCol,
 activeRow = 0,
 rangeRef,
 themeId,
 palette,
 activeCellBg = '',
 draft = {},
 templates = [],
 quickRuleText = '',
 quickRuleError = ''
}) {
 if (!sheet) return '';
 const colLbl = colIndexToLabel(activeCol);
 const colScope = `col:${activeCol}`;
 const rowScope = `row:${activeRow}`;
 const d =
  /** @type {{ editingId?: string | null, scope?: string, op?: string, bg?: string, value?: string | number, value2?: string | number, bold?: boolean, metric?: string }} */ (
   draft || {}
  );
 const scopeVal = d.scope || colScope;
 const opVal = d.op || 'gt';
 const bgVal = d.bg || 'semantic:ok';
 const val1 = d.value ?? '';
 const val2 = d.value2 ?? '';
 const boldChecked = Boolean(d.bold);
 const opObj = FORMAT_RULE_OPS.find(o => o.id === opVal) || FORMAT_RULE_OPS[0];
 const rules = Array.isArray(sheet.formatRules) ? sheet.formatRules : [];
 const editingId = d.editingId && rules.some(r => r?.id === d.editingId) ? d.editingId : null;
 const isEditing = Boolean(editingId);
 const themePalette = palette || getThemePalette(themeId);
 const builtinScopes = new Set([colScope, rowScope, 'all', ...(rangeRef.includes(':') ? [rangeRef] : [])]);
 const previewTone = resolveRuleToneColors(bgVal, themeId);
 const previewDesc = describeFormatRule(
  {scope: scopeVal, ...(d.metric ? {metric: d.metric} : {}), op: opVal, value: val1, value2: val2, bg: bgVal, bold: boldChecked, enabled: true},
  sheet
 );

 const parsedQuick = quickRuleText.trim()
  ? parseSimpleRules(quickRuleText, {
     defaultScope: scopeVal,
     activeCol,
     activeRow
    })
  : null;
 const quickHint = quickRuleError
  ? `<div class="a-rule-quick-err">${escHtml(quickRuleError)}</div>`
  : parsedQuick?.ok
    ? `<div class="a-rule-quick-ok">${escHtml(parsedQuick.rules.map(r => describeFormatRule(r, sheet)).join(' · '))}</div>`
    : parsedQuick && !parsedQuick.ok
      ? `<div class="a-rule-quick-err">${escHtml(parsedQuick.error || '')}</div>`
      : '';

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

 const tplHtml = templates.length
  ? `<div class="a-rule-tpl-sec">
     <div class="a-color-sec-head">
      <span>Återanvändbara mallar</span>
      <span style="font-size:10px;opacity:.75">appliceras på vald omfattning</span>
     </div>
     <div class="a-rule-tpl-list">${templates
      .map(
       tpl => `<div class="a-rule-tpl-item">
        <button type="button" class="a-fx-chip a-rule-tpl-chip" data-rule-tpl-apply="${escHtml(tpl.id)}" title="${escHtml(describeRuleTemplate(tpl))}">${escHtml(tpl.name)}</button>
        ${!tpl.builtin ? `<button type="button" class="a-rule-tpl-del" data-rule-tpl-del="${escHtml(tpl.id)}" title="Ta bort sparad mall">×</button>` : ''}
       </div>`
      )
      .join('')}</div>
     ${
      rules.length > 0
       ? `<div class="a-rule-tpl-save-row">
         <input type="text" class="a-gs-input" data-rule-tpl-name placeholder="Spara regler som mall…" aria-label="Namn på regelmall" style="flex:1;min-width:90px">
         <button type="button" class="a-btn" data-rule-tpl-save style="height:24px;padding:0 8px;font-size:11px">Spara mall</button>
        </div>`
       : ''
     }
    </div>`
  : '';

 const rulesListHtml = rules.length
  ? `<div class="a-rule-list">${rules
     .map(r => {
      const rTone = resolveRuleToneColors(r.bg || 'semantic:ok', themeId);
      const rDesc = describeFormatRule(r, sheet);
      const activeEditCls = r.id === editingId ? ' is-editing' : '';
      return `<div class="a-rule-item${activeEditCls}">
       <input type="checkbox" class="a-chk" data-rule-toggle="${escHtml(r.id)}" ${r.enabled !== false ? 'checked' : ''} title="Aktivera/pausa regel">
       <span class="a-rule-dot" style="background:${escHtml(rTone?.bgHex || '#10b981')}"></span>
       <span class="a-rule-item-lbl" title="${escHtml(rDesc)}">${escHtml(rDesc)}</span>
       <button type="button" class="a-rule-edit-btn" data-rule-edit="${escHtml(r.id)}" title="Redigera regel" aria-label="Redigera regel">${iconSvg('edit', {size: 12})}</button>
       <button type="button" class="a-btn" style="height:20px;padding:0 5px" data-rule-del="${escHtml(r.id)}" title="Ta bort regel">×</button>
      </div>`;
     })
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
     .map((c, idx) => {
      const spec = `tone:${idx}`;
      const sel = activeCellBg === spec;
      return `<button type="button" class="suite-swatch${sel ? ' is-selected' : ''}" data-cell-tone="${escHtml(spec)}" aria-pressed="${sel ? 'true' : 'false'}" style="background:${escHtml(c.hex)}" title="${escHtml(c.label)}"></button>`;
     })
     .join('')}
   </div>
  </div>

  <div class="a-rule-builder">
   <div class="a-color-sec-head">
    <span>Villkorsstyrd färg</span>
    <span style="font-size:10px;opacity:.8">${rules.length} ${rules.length === 1 ? 'regel' : 'regler'}</span>
   </div>
   <p class="a-rule-help">Färgar automatiskt celler i valt område när villkoret uppfylls.</p>
   ${
    isEditing
     ? `<div class="a-rule-editing-bar"><span>Redigerar befintlig regel</span><button type="button" class="a-btn" data-rule-cancel-edit="1" style="height:20px;padding:0 6px;font-size:10.5px">Avbryt</button></div>`
     : ''
   }
   <div class="a-rule-quick-row">
    <input type="text" class="a-gs-input" data-rule-quick-input value="${escHtml(quickRuleText)}" placeholder="> 0 grön; < 0 röd fet · P10 < 0 röd · rad ${activeRow + 1} blå fet" aria-label="Snabbregel" style="flex:1;min-width:120px">
    <button type="button" class="a-btn primary" data-rule-quick-add style="height:24px;padding:0 8px;font-size:11px">Kör</button>
   </div>
   ${quickHint}
   <div class="a-rule-presets">
    <button type="button" class="a-fx-chip" data-rule-preset="gt0" title="Vald omfattning > 0 → Grön">&gt; 0 Grön</button>
    <button type="button" class="a-fx-chip" data-rule-preset="lt0" title="Vald omfattning < 0 → Röd">&lt; 0 Röd</button>
    <button type="button" class="a-fx-chip" data-rule-preset="empty" title="Tom cell → Gul">Tom Gul</button>
    <button type="button" class="a-fx-chip" data-rule-preset="p10bad" title="P10 < 0 → Röd fet">P10 &lt; 0 Röd</button>
   </div>
   <div class="a-rule-row">
    <select class="a-select" data-rule-scope aria-label="Omfattning" style="flex:1;min-width:110px">
     ${!builtinScopes.has(scopeVal) ? `<option value="${escHtml(scopeVal)}" selected>${escHtml(formatForeignScopeLabel(scopeVal, sheet))}</option>` : ''}
     <option value="${escHtml(colScope)}"${scopeVal === colScope ? ' selected' : ''}>Kolumn ${escHtml(colLbl)}</option>
     <option value="${escHtml(rowScope)}"${scopeVal === rowScope ? ' selected' : ''}>Rad ${activeRow + 1}</option>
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
    <button type="button" class="a-btn primary" data-rule-add style="height:24px;padding:0 9px;font-size:11px">${isEditing ? 'Spara regel' : '+ Regel'}</button>
   </div>
   <div class="a-rule-preview" style="border-color:color-mix(in srgb, ${escHtml(previewTone?.bgHex || '#10b981')} 45%, var(--border))">
    <span class="a-rule-dot" style="background:${escHtml(previewTone?.bgHex || '#10b981')}"></span>
    <span class="a-rule-preview-txt" style="font-weight:${boldChecked ? '700' : '500'}">${escHtml(previewDesc)}</span>
   </div>
   ${tplHtml}
   ${rulesListHtml}
  </div>
 </div>`;
}

export function wireColorAndRulesPopover({
 popEl,
 sheet,
 draft,
 onDraftChange,
 onAddRule,
 onEditRule,
 onCancelEditRule,
 onToggleRule,
 onDeleteRule,
 onApplyTone,
 onQuickRuleChange,
 onQuickRuleSubmit,
 onApplyTemplate,
 onSaveTemplate,
 onDeleteTemplate
}) {
 if (!popEl || !sheet) return;
 popEl.addEventListener('pointerdown', e => e.stopPropagation());
 popEl.addEventListener('click', e => e.stopPropagation());

 popEl.querySelectorAll('[data-cell-tone]').forEach(btn => {
  btn.addEventListener('click', () => onApplyTone?.(btn.dataset.cellTone || ''));
 });

 const scopeSel = popEl.querySelector('[data-rule-scope]');
 scopeSel?.addEventListener('change', () => onDraftChange?.({scope: scopeSel.value}, true));

 const previewTxtEl = popEl.querySelector('.a-rule-preview-txt');
 const refreshPreviewText = () => {
  if (!previewTxtEl) return;
  previewTxtEl.textContent = describeFormatRule(
   {
    scope: scopeSel?.value || draft.scope,
    ...(draft.metric ? {metric: draft.metric} : {}),
    op: popEl.querySelector('[data-rule-op]')?.value || draft.op || 'gt',
    value: popEl.querySelector('[data-rule-val]')?.value ?? draft.value ?? '',
    value2: popEl.querySelector('[data-rule-val2]')?.value ?? draft.value2 ?? '',
    bg: draft.bg || 'semantic:ok',
    bold: Boolean(popEl.querySelector('[data-rule-bold]')?.checked),
    enabled: true
   },
   sheet
  );
 };

 const quickInp = popEl.querySelector('[data-rule-quick-input]');
 quickInp?.addEventListener('input', () => onQuickRuleChange?.(quickInp.value));
 quickInp?.addEventListener('keydown', e => {
  e.stopPropagation();
  if (e.key === 'Enter') {
   e.preventDefault();
   onQuickRuleSubmit?.(quickInp.value, scopeSel?.value || draft.scope);
  }
 });
 popEl.querySelector('[data-rule-quick-add]')?.addEventListener('click', () => {
  onQuickRuleSubmit?.(quickInp?.value || '', scopeSel?.value || draft.scope);
 });

 popEl.querySelectorAll('[data-rule-preset]').forEach(btn => {
  btn.addEventListener('click', () => {
   const kind = btn.dataset.rulePreset;
   const scope = scopeSel?.value || draft.scope || 'col:0';
   if (kind === 'gt0')
    onAddRule?.(
     normalizeFormatRule({
      scope,
      op: 'gt',
      value: '0',
      bg: 'semantic:ok'
     })
    );
   else if (kind === 'lt0')
    onAddRule?.(
     normalizeFormatRule({
      scope,
      op: 'lt',
      value: '0',
      bg: 'semantic:bad'
     })
    );
   else if (kind === 'empty')
    onAddRule?.(
     normalizeFormatRule({
      scope,
      op: 'empty',
      value: '',
      bg: 'semantic:warn'
     })
    );
   else if (kind === 'p10bad')
    onAddRule?.(
     normalizeFormatRule({
      scope,
      metric: 'p10',
      op: 'lt',
      value: '0',
      bg: 'semantic:bad',
      bold: true
     })
    );
  });
 });

 const opSel = popEl.querySelector('[data-rule-op]');
 opSel?.addEventListener('change', () => onDraftChange?.({op: opSel.value}, true));

 const val1Inp = popEl.querySelector('[data-rule-val]');
 val1Inp?.addEventListener('input', () => {
  onDraftChange?.({value: val1Inp.value}, false);
  refreshPreviewText();
 });
 val1Inp?.addEventListener('keydown', e => e.stopPropagation());

 const val2Inp = popEl.querySelector('[data-rule-val2]');
 val2Inp?.addEventListener('input', () => {
  onDraftChange?.({value2: val2Inp.value}, false);
  refreshPreviewText();
 });
 val2Inp?.addEventListener('keydown', e => e.stopPropagation());

 popEl.querySelectorAll('[data-rule-bg]').forEach(btn => {
  btn.addEventListener('click', () => onDraftChange?.({bg: btn.dataset.ruleBg}, true));
 });

 const boldChk = popEl.querySelector('[data-rule-bold]');
 boldChk?.addEventListener('change', () => onDraftChange?.({bold: boldChk.checked}, true));

 popEl.querySelector('[data-rule-add]')?.addEventListener('click', () => {
  const opMeta = FORMAT_RULE_OPS.find(o => o.id === (opSel?.value || draft.op || 'gt'));
  const v1 = val1Inp ? val1Inp.value : draft.value || '';
  const v2 = val2Inp ? val2Inp.value : draft.value2 || '';
  if (opMeta?.needsValue && !String(v1).trim()) {
   val1Inp?.focus?.();
   return;
  }
  const rule = normalizeFormatRule({
   ...(draft.editingId ? {id: draft.editingId} : {}),
   ...(draft.metric ? {metric: draft.metric} : {}),
   scope: scopeSel?.value || draft.scope,
   op: opSel?.value || draft.op || 'gt',
   value: v1,
   value2: v2,
   bg: draft.bg || 'semantic:ok',
   bold: Boolean(boldChk?.checked)
  });
  onAddRule?.(rule);
 });

 popEl.querySelector('[data-rule-cancel-edit]')?.addEventListener('click', () => onCancelEditRule?.());

 popEl.querySelectorAll('[data-rule-tpl-apply]').forEach(btn => {
  btn.addEventListener('click', () => onApplyTemplate?.(btn.dataset.ruleTplApply, scopeSel?.value || draft.scope));
 });
 popEl.querySelectorAll('[data-rule-tpl-del]').forEach(btn => {
  btn.addEventListener('click', () => onDeleteTemplate?.(btn.dataset.ruleTplDel));
 });
 const tplNameInp = popEl.querySelector('[data-rule-tpl-name]');
 tplNameInp?.addEventListener('keydown', e => {
  e.stopPropagation();
  if (e.key === 'Enter') {
   e.preventDefault();
   onSaveTemplate?.(tplNameInp.value, scopeSel?.value || draft.scope);
  }
 });
 popEl.querySelector('[data-rule-tpl-save]')?.addEventListener('click', () => {
  onSaveTemplate?.(tplNameInp?.value || '', scopeSel?.value || draft.scope);
 });

 popEl.querySelectorAll('[data-rule-toggle]').forEach(chk => {
  chk.addEventListener('change', () => onToggleRule?.(chk.dataset.ruleToggle, chk.checked));
 });

 popEl.querySelectorAll('[data-rule-edit]').forEach(btn => {
  btn.addEventListener('click', () => onEditRule?.(btn.dataset.ruleEdit));
 });

 popEl.querySelectorAll('[data-rule-del]').forEach(btn => {
  btn.addEventListener('click', () => onDeleteRule?.(btn.dataset.ruleDel));
 });
}
