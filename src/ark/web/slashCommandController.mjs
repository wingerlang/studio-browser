// Exekvering av /slash-kommandon och val i autocomplete-lista för Concept | Ark.

import {compileSlashCommand} from '../slashCommands.mjs';
import {renderAutocompletePopup} from './autocompletePopup.mjs';
import {updateFormulaAssist} from './formulaAssistController.mjs';

export function executeSlashCommand(host, commandOrId, arg = '') {
 const sheet = host.activeSheet();
 if (!sheet || !host.doc) return false;
 const compiled = compileSlashCommand(host.doc, commandOrId, {
  sheetId: sheet.id,
  col: host.activeCell.col,
  row: host.activeCell.row,
  arg
 });
 host.acState = null;
 host._pointingRef = null;
 renderAutocompletePopup(host, null);
 host.editingKey = null;
 host.editingDraft = '';
 host.clearFxDirtyState?.();

 if (!compiled?.ok) {
  if (compiled?.error) host.showToast(compiled.error);
  host.render();
  return false;
 }

 const incoming = [];
 for (const op of compiled.ops || []) {
  if ((op.sheetId || sheet.id) !== sheet.id) continue;
  if (op.type === 'cell:batch' && Array.isArray(op.changes)) incoming.push(...op.changes);
  else if (op.type === 'cell:set' && op.key) incoming.push({key: op.key, raw: op.raw, clear: op.clear});
 }
 const evictAction = host.recordOverwrittenAndBuildToastAction(sheet, incoming);
 const evictCount = evictAction ? host.lastOverwritten?.items?.length || 0 : 0;

 for (const op of compiled.ops || []) host.sendOp(op);
 if (!compiled.ops?.length) host.render();
 if (evictAction) {
  const prefix = compiled.toast || `Infogade ${incoming.length} celler`;
  host.showToast(`${prefix} (${evictCount} överskrivna)`, evictAction);
 } else if (compiled.toast) {
  host.showToast(compiled.toast);
 }

 const activeKey = compiled.key;
 const ui = compiled.uiAction;
 if (ui === 'open-finder') host.openFinder();
 else if (ui === 'open-rules') {
  host.closeAllPopovers();
  host.colorPopOpen = true;
  host.render();
 } else if (ui === 'open-send') {
  host.closeAllPopovers();
  host.sendPopOpen = true;
  host.render();
 } else if (ui === 'start-whatif') host.startWhatIfSlider(activeKey);
 else if (ui === 'start-goalseek')
  host.startGoalSeek(activeKey, {
   initialTarget: compiled.uiPayload?.targetValue || ''
  });
 else if (ui === 'add-widget') host.addWidgetFromActiveCell();
 else if (ui === 'open-scenarios') {
  host.scenarioPopOpen = true;
  host.render();
 } else if (ui === 'start-sandbox') host.startSandboxBranch();
 else if (ui === 'send-board') void host.sendSelectionTo('whiteboard');
 else if (ui === 'send-deck') void host.sendSelectionTo('deck');
 else if (ui === 'send-notes') void host.sendSelectionTo('notes');
 else if (ui === 'create-table') host.createTableFromSelection(compiled.uiPayload?.name || '');
 else if (ui === 'create-chart') host.createChartFromSelection(compiled.uiPayload?.title || '');
 else if (ui === 'toggle-timeline') host.toggleTimelinePopup?.();
 else if (ui === 'detect-pattern')
  host.applyDetectedPattern({
   count: compiled.uiPayload?.count || 5,
   asFormula: false
  });
 else if (ui === 'open-anonymize') {
  host.modalKind = 'anonymize';
  host.render();
 } else if (ui === 'open-data-file') {
  void host.openDataFilePicker();
  return true;
 } else if (ui === 'open-calc-rows') {
  host.closeAllPopovers();
  host.calcPopOpen = true;
  host.render();
 } else if (ui === 'toggle-calc-filter') host.toggleCalcRowFilter();
 else if (ui === 'show-all-calc-rows') host.updateCalcRowPrefs({filter: 'all'}, {toast: 'Visar alla rader'});
 else if (ui === 'toggle-calc-formulas') {
  const nextShow = !host.calcRowPrefs.showFormulas;
  host.updateCalcRowPrefs(
   {showFormulas: nextShow},
   {
    toast: nextShow ? 'Visar formler (=) i cellerna' : 'Visar beräknade värden'
   }
  );
 } else if (ui === 'xray') {
  const nextLens = compiled.uiPayload?.lens;
  if (compiled.uiPayload?.active === false) {
   host.xrayPinned = false;
   host.xrayPopOpen = false;
   host.render();
  } else if (nextLens) {
   host.setXrayLens(nextLens, {enable: true});
  } else {
   host.closeAllPopovers();
   host.xrayPinned = true;
   host.xrayPopOpen = true;
   host.render();
  }
 } else if (ui === 'organize-selection') host.runSemanticOrganize(compiled.uiPayload?.mode || 'auto');
 else if (ui === 'open-demo-gallery') {
  if (compiled.uiPayload?.demoId) host.launchDemoSandbox?.(compiled.uiPayload.demoId);
  else host.openDemoGallery?.();
  return true;
 } else if (ui === 'focus-edit' || ui === 'insert-formula') {
  host.startInlineEdit(activeKey, compiled.insertText || '');
  return true;
 }

 host.shell?.focus({preventScroll: true});
 return true;
}

export function acceptAutocompleteItem(host, inputEl, idx = null, {key = 'Tab'} = {}) {
 if (!host.acState?.items?.length || !inputEl) return false;
 const pickIdx = idx !== null ? idx : host.acState.index || 0;
 const item = host.acState.items[pickIdx];
 if (!item) return false;
 const isCell = inputEl.classList.contains('a-cell-editor');

 if (host.acState.mode === 'slash-arg') {
  if (key === 'Enter' && idx === null && host.acState.canExecute && !host.acState.userNavigated) {
   return executeSlashCommand(host, host.acState.commandId, host.acState.arg || '');
  }
  const val = String(inputEl.value || '');
  const start = host.acState.replaceStart ?? val.length;
  const end = host.acState.replaceEnd ?? val.length;
  const before = val.slice(0, start);
  const after = val.slice(end);
  const rawInsert = String(item.insertText ?? item.name ?? '');
  const suffix = item.appendPipe ? ' | ' : item.appendSpace ? ' ' : '';
  const finalInsert = `${rawInsert}${suffix}`;
  inputEl.value = `${before}${finalInsert}${after}`;
  if (isCell) host.editingDraft = inputEl.value;
  else host.syncFxDirtyFromInput?.(inputEl.value);
  host.acState = null;
  host._pointingRef = null;
  renderAutocompletePopup(host, null);
  inputEl.focus({preventScroll: true});
  if (Array.isArray(item.selectRange) && item.selectRange.length === 2) {
   inputEl.setSelectionRange?.(before.length + item.selectRange[0], before.length + item.selectRange[1]);
  } else {
   const caret = before.length + finalInsert.length;
   inputEl.setSelectionRange?.(caret, caret);
  }
  updateFormulaAssist(host, inputEl, isCell ? 'cell' : 'fx');
  return true;
 }

 if (host.acState.mode === 'slash') {
  const argCommands = new Set(['fill', 'sample', 'konstant', 'skicka', 'frys', 'scenario', 'demo']);
  if (argCommands.has(item.id) && !host.acState.arg && (key === 'Tab' || item.id === 'fill' || item.id === 'sample')) {
   inputEl.value = `${item.trigger} `;
   if (isCell) host.editingDraft = inputEl.value;
   else host.syncFxDirtyFromInput?.(inputEl.value);
   host.acState = null;
   host._pointingRef = null;
   renderAutocompletePopup(host, null);
   inputEl.focus({preventScroll: true});
   const caret = inputEl.value.length;
   inputEl.setSelectionRange?.(caret, caret);
   updateFormulaAssist(host, inputEl, isCell ? 'cell' : 'fx');
   return true;
  }
  return executeSlashCommand(host, item, host.acState.arg || '');
 }

 if (host.acState.mode === 'prob') {
  const nextText = String(item.insertText ?? item.syntax ?? '');
  inputEl.value = nextText;
  if (isCell) host.editingDraft = inputEl.value;
  else host.syncFxDirtyFromInput?.(inputEl.value);
  host.acState = null;
  host._pointingRef = null;
  renderAutocompletePopup(host, null);
  inputEl.focus({preventScroll: true});
  inputEl.setSelectionRange?.(nextText.length, nextText.length);
  updateFormulaAssist(host, inputEl, isCell ? 'cell' : 'fx');
  return true;
 }

 const val = String(inputEl.value || '');
 const before = val.slice(0, host.acState.tokenStart);
 const after = val.slice(host.acState.tokenEnd);
 const needsClose = item.insertText.endsWith('(') && !after.startsWith(')');
 const insertion = needsClose ? `${item.insertText})` : item.insertText;
 inputEl.value = `${before}${insertion}${after}`;
 const caret = before.length + item.insertText.length;
 if (isCell) host.editingDraft = inputEl.value;
 else host.syncFxDirtyFromInput?.(inputEl.value);
 host.acState = null;
 host._pointingRef = null;
 renderAutocompletePopup(host, null);
 inputEl.focus({preventScroll: true});
 inputEl.setSelectionRange?.(caret, caret);
 updateFormulaAssist(host, inputEl, isCell ? 'cell' : 'fx');
 return true;
}
