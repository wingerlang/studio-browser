// Inline-cellredigering samt händelser för formelfält (.a-fx-input) och celleditor (.a-cell-editor).

import {attachRefPicker} from '../../suite/refPicker.mjs';
import {matchTextFormatShortcut} from '../../suite/textFormat.mjs';
import {canArrowPickFormulaRef} from '../deps.mjs';
import {cellKey, cycleRefLockAtCursor, parseCellKey} from '../formula.mjs';
import {canEditArk} from '../model.mjs';
import {matchSlashCommands} from '../slashCommands.mjs';
import {renderAutocompletePopup, cycleSmartEqFn, commitSmartEqSuggestion} from './autocompletePopup.mjs';
import {applyFormulaRefHighlights, stepFormulaArrowPick, updateFormulaAssist} from './formulaAssistController.mjs';

const safeStr = v => (v === null || v === undefined ? '' : String(v));

export function startInlineEdit(host, key, initialChar = null) {
 const sheet = host.activeSheet();
 if (!sheet) return;
 if (host.isTimeTraveling()) {
  host.showTimeTravelReadOnlyToast();
  return;
 }
 if (!canEditArk(host.doc, host.me)) return;
 const existingRaw = sheet.cells?.[key]?.raw ?? '';
 host.editingKey = key;
 host.editingDraft = initialChar !== null ? initialChar : existingRaw;
 host._arrowPick = null;
 host._pointingRef = null;
 host._formulaCursorEditMode = initialChar === null && String(existingRaw || '').startsWith('=');
 host.render();
 const inp = host.root.querySelector('.a-cell-editor');
 if (inp) {
  inp.focus({preventScroll: true});
  const len = inp.value.length;
  inp.setSelectionRange?.(initialChar !== null ? len : 0, len);
 }
}

export function commitInlineEdit(host, keepFocusOnShell = false, moveDir = null) {
 if (!host.editingKey) return;
 const sheet = host.activeSheet();
 const key = host.editingKey;
 const inp = host.root.querySelector('.a-cell-editor');
 let nextRaw = inp ? inp.value : host.editingDraft;
 const trimmed = String(nextRaw || '').trimStart();

 if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
  const slash = matchSlashCommands(trimmed);
  if (slash?.items?.length) {
   host.executeSlashCommand(slash.items[0], slash.arg);
   if (moveDir) host.setSelection(host.selFocus.col + (moveDir.dx || 0), host.selFocus.row + (moveDir.dy || 0), false);
   if (keepFocusOnShell) host.shell?.focus({preventScroll: true});
   return;
  }
 } else if (trimmed.startsWith('//')) {
  nextRaw = trimmed.slice(1);
 }

 host.editingKey = null;
 host.editingDraft = '';

 const prevCell = sheet?.cells?.[key];
 const prevRaw = prevCell?.raw ?? '';
 if (sheet && nextRaw !== prevRaw) {
  const hadLiveRef = Boolean(prevCell?.liveRef);
  host.sendOp({
   type: 'cell:set',
   sheetId: sheet.id,
   key,
   raw: nextRaw,
   ...(hadLiveRef ? {liveRef: null} : {})
  });
  if (hadLiveRef) host.showToast(`Manuell ändring — live-länk bortkopplad för ${key}`);
 } else {
  host.render();
 }

 if (moveDir) {
  const nextStep = host.stepFromActiveCell(moveDir.dx || 0, moveDir.dy || 0);
  host.setSelection(nextStep.col, nextStep.row, false);
 }
 if (keepFocusOnShell) host.shell?.focus({preventScroll: true});
}

export function cancelInlineEdit(host) {
 if (!host.editingKey) return;
 host.editingKey = null;
 host.editingDraft = '';
 host.render();
 host.shell?.focus({preventScroll: true});
}

function getRefHeaders(host) {
 const h = {};
 const tkt = host.getAttribute('ticket') || '';
 const adm = host.getAttribute('admin-key') || localStorage.getItem(`emergens.board.admin.${host.roomId}`) || '';
 if (tkt) h.authorization = `Bearer ${tkt}`;
 if (adm) h['x-admin-key'] = adm;
 return h;
}

function handleSharedFormulaInputKeydown(host, inputEl, target, e) {
 if (e.defaultPrevented) return true;
 host.recordArrowKeyDown(e.key);
 e.stopPropagation();

 if (target === 'cell') {
  const cellFmt = matchTextFormatShortcut(e);
  if (cellFmt) {
   e.preventDefault();
   host.toggleStyleSelection(cellFmt);
   return true;
  }
 }
 if (e.key === 'F2' && String(inputEl.value || '').startsWith('=')) {
  e.preventDefault();
  host._formulaCursorEditMode = !host._formulaCursorEditMode;
  host._arrowPick = null;
  host.showToast(host._formulaCursorEditMode ? 'Markörläge — flytta fritt med pilar (F2 växlar)' : 'Peka-cell-läge — välj celler med pilar (F2 växlar)');
  return true;
 }
 if (e.key === 'Home' || e.key === 'End' || e.key === 'Backspace' || e.key === 'Delete') {
  host._arrowPick = null;
  if (String(inputEl.value || '').startsWith('=')) host._formulaCursorEditMode = true;
 }
 if (e.key === 'Escape' && host._arrowPick && host._arrowPick.inputEl === inputEl) {
  e.preventDefault();
  host._arrowPick = null;
  host._formulaCursorEditMode = true;
  return true;
 }
 const isArrow = e.key === 'ArrowUp' || e.key === 'ArrowDown' || e.key === 'ArrowLeft' || e.key === 'ArrowRight';
 if (
  isArrow &&
  host.acState?.mode !== 'slash' &&
  host.acState?.mode !== 'slash-arg' &&
  host.acState?.mode !== 'prob' &&
  canArrowPickFormulaRef(inputEl.value, inputEl.selectionStart ?? inputEl.value.length, Boolean(host._arrowPick && host._arrowPick.inputEl === inputEl), {
   editMode: host._formulaCursorEditMode
  })
 ) {
  e.preventDefault();
  const dx = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
  const dy = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0;
  stepFormulaArrowPick(host, inputEl, target, dx, dy, e.shiftKey);
  return true;
 }
 if (
  isArrow &&
  String(inputEl.value || '').startsWith('=') &&
  !host._arrowPick &&
  (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || !host.acState?.items?.length)
 ) {
  host._formulaCursorEditMode = true;
 }
 if (host.smartEqState && host.smartEqState.target === target && String(inputEl.value || '').trim() === '=') {
  if (e.key === 'Tab') {
   e.preventDefault();
   cycleSmartEqFn(host, e.shiftKey ? -1 : 1);
   return true;
  }
  if (e.key === 'Enter' && !host.getHeldArrowMoveDir()) {
   e.preventDefault();
   commitSmartEqSuggestion(host);
   return true;
  }
  if (e.key === 'Escape') {
   e.preventDefault();
   host.smartEqState = null;
   renderAutocompletePopup(host, null);
   if (target === 'cell') cancelInlineEdit(host);
   return true;
  }
 }
 if (e.key === 'F4' && String(inputEl.value || '').startsWith('=')) {
  e.preventDefault();
  const res = cycleRefLockAtCursor(inputEl.value, inputEl.selectionStart ?? inputEl.value.length);
  if (res.value !== inputEl.value) {
   inputEl.value = res.value;
   if (target === 'cell') host.editingDraft = res.value;
   inputEl.setSelectionRange?.(res.cursorStart, res.cursorEnd);
   updateFormulaAssist(host, inputEl, target);
  }
  return true;
 }
 if (host.acState?.items?.length && host.acState.target === target && !host._arrowPick) {
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
   e.preventDefault();
   host.acState.userNavigated = true;
   const step = e.key === 'ArrowDown' ? 1 : -1;
   host.acState.index = (host.acState.index + step + host.acState.items.length) % host.acState.items.length;
   renderAutocompletePopup(host, inputEl);
   return true;
  }
  if (e.key === 'Tab' || e.key === 'Enter') {
   if (e.key === 'Enter' && host.acState.mode === 'prob' && host.acState.items[0]?.id === 'parsed-preview' && !host.acState.userNavigated) {
    // Låt komplett ?100...50 sparas direkt vid Enter
   } else {
    e.preventDefault();
    host.acceptAutocompleteItem(inputEl, null, {key: e.key});
    return true;
   }
  }
  if (e.key === 'Escape') {
   e.preventDefault();
   host.acState = null;
   renderAutocompletePopup(host, null);
   return true;
  }
 }
 return false;
}

function clearFormulaState(host) {
 host.acState = null;
 host.smartEqState = null;
 host._pointingRef = null;
 host._arrowPick = null;
}

/** Kopplar händelselyssnare för formelfältet (.a-fx-input) och inline-celleditorn (.a-cell-editor). */
export function wireFxAndCellEditorEvents(host, s, sheet) {
 const fxInp = s.querySelector('.a-fx-input');
 if (fxInp) {
  fxInp.addEventListener('pointerdown', () => {
   host._arrowPick = null;
   if (String(fxInp.value || '').startsWith('=')) host._formulaCursorEditMode = true;
  });
  fxInp.addEventListener('focus', () => {
   host._fxFocused = true;
   host._arrowPick = null;
   const rawFx = String(fxInp.value || '').trim();
   host._formulaCursorEditMode = rawFx.startsWith('=') && rawFx.length > 1;
   host.syncCalcAutoRevealDom();
   updateFormulaAssist(host, fxInp, 'fx');
  });
  fxInp.addEventListener('input', e => {
   host._pointingRef = null;
   host._arrowPick = null;
   if (e.inputType && e.inputType.startsWith('delete')) host._formulaCursorEditMode = true;
   else if (String(fxInp.value || '') === '=') host._formulaCursorEditMode = false;
   updateFormulaAssist(host, fxInp, 'fx');
  });
  fxInp.addEventListener('blur', () => {
   host._fxFocused = false;
   host.syncCalcAutoRevealDom();
   setTimeout(() => {
    if (!host.isDraggingPointRef && host.root.activeElement !== fxInp) {
     host._arrowPick = null;
     if (host.acState?.target === 'fx') {
      host.acState = null;
      renderAutocompletePopup(host, null);
     }
     if (!host.editingKey) applyFormulaRefHighlights(host, '');
    }
   }, 140);
  });
  fxInp.addEventListener('keydown', e => {
   if (handleSharedFormulaInputKeydown(host, fxInp, 'fx', e)) return;
   if (e.key === 'Enter' && (e.shiftKey || e.altKey)) {
    if (fxInp.tagName !== 'TEXTAREA') {
     e.preventDefault();
     const start = fxInp.selectionStart ?? fxInp.value.length;
     const end = fxInp.selectionEnd ?? fxInp.value.length;
     const nextVal = `${fxInp.value.slice(0, start)}\n${fxInp.value.slice(end)}`;
     host.fxExpanded = true;
     host.render();
     requestAnimationFrame(() => {
      const nextFx = host.shell?.querySelector('.a-fx-input');
      if (nextFx) {
       nextFx.value = nextVal;
       nextFx.focus?.({preventScroll: true});
       nextFx.setSelectionRange?.(start + 1, start + 1);
      }
     });
    }
    return;
   }
   if (e.key === 'Enter') {
    e.preventDefault();
    const moveDir = host.getHeldArrowMoveDir() || {
     dx: 0,
     dy: e.shiftKey ? -1 : 1
    };
    clearFormulaState(host);
    renderAutocompletePopup(host, null);
    applyFormulaRefHighlights(host, '');
    if (sheet) {
     const k = cellKey(host.activeCell.col, host.activeCell.row);
     const prevCell = sheet.cells?.[k];
     const hadLiveRef = Boolean(prevCell?.liveRef && fxInp.value !== (prevCell?.raw ?? ''));
     host.sendOp({
      type: 'cell:set',
      sheetId: sheet.id,
      key: k,
      raw: fxInp.value,
      ...(hadLiveRef ? {liveRef: null} : {})
     });
     if (hadLiveRef) host.showToast(`Manuell ändring — live-länk bortkopplad för ${k}`);
     host.setSelection(host.activeCell.col + moveDir.dx, host.activeCell.row + moveDir.dy, false);
    }
    host.shell?.focus({preventScroll: true});
   } else if (e.key === 'Escape') {
    e.preventDefault();
    clearFormulaState(host);
    renderAutocompletePopup(host, null);
    applyFormulaRefHighlights(host, '');
    fxInp.value = sheet?.cells?.[cellKey(host.activeCell.col, host.activeCell.row)]?.raw ?? '';
    host.shell?.focus({preventScroll: true});
   }
  });
 }

 host._detachRefPicker?.();
 host._detachRefPicker = fxInp
  ? attachRefPicker(fxInp, {
     server: host.server,
     shadowRoot: host.root,
     getHeaders: () => getRefHeaders(host)
    })
  : null;

 host._detachCellRefPicker?.();
 host._detachCellRefPicker = null;
 const cellEditor = s.querySelector('.a-cell-editor');
 if (!cellEditor) return;

 host._detachCellRefPicker = attachRefPicker(cellEditor, {
  server: host.server,
  shadowRoot: host.root,
  getHeaders: () => getRefHeaders(host)
 });
 updateFormulaAssist(host, cellEditor, 'cell');
 cellEditor.addEventListener('pointerdown', () => {
  host._arrowPick = null;
  if (String(cellEditor.value || '').startsWith('=')) host._formulaCursorEditMode = true;
 });
 cellEditor.addEventListener('input', e => {
  host.editingDraft = cellEditor.value;
  host._pointingRef = null;
  host._arrowPick = null;
  if (e.inputType && e.inputType.startsWith('delete')) host._formulaCursorEditMode = true;
  else if (String(cellEditor.value || '') === '=') host._formulaCursorEditMode = false;
  if (cellEditor.tagName === 'TEXTAREA') {
   const lines = safeStr(cellEditor.value).split('\n').length;
   const parsed = host.editingKey ? parseCellKey(host.editingKey) : null;
   const rowH = parsed ? sheet?.rowHeights?.[String(parsed.row)] || 29 : 29;
   cellEditor.style.height = `${Math.max(rowH + 2, lines * 19 + 14)}px`;
  }
  updateFormulaAssist(host, cellEditor, 'cell');
 });
 cellEditor.addEventListener('keydown', e => {
  if (handleSharedFormulaInputKeydown(host, cellEditor, 'cell', e)) return;
  if (e.key === 'Enter' && (e.shiftKey || e.altKey)) {
   e.preventDefault();
   const start = cellEditor.selectionStart ?? cellEditor.value.length;
   const end = cellEditor.selectionEnd ?? cellEditor.value.length;
   const nextVal = `${cellEditor.value.slice(0, start)}\n${cellEditor.value.slice(end)}`;
   host.editingDraft = nextVal;
   if (cellEditor.tagName !== 'TEXTAREA') {
    host._suppressEditorBlurCommit = true;
    host.render();
    host._suppressEditorBlurCommit = false;
    requestAnimationFrame(() => {
     const ta = host.shell?.querySelector('.a-cell-editor');
     ta?.focus?.({preventScroll: true});
     ta?.setSelectionRange?.(start + 1, start + 1);
    });
   } else {
    cellEditor.value = nextVal;
    const lines = nextVal.split('\n').length;
    const parsed = host.editingKey ? parseCellKey(host.editingKey) : null;
    const rowH = parsed ? sheet?.rowHeights?.[String(parsed.row)] || 29 : 29;
    cellEditor.style.height = `${Math.max(rowH + 2, lines * 19 + 14)}px`;
    cellEditor.setSelectionRange?.(start + 1, start + 1);
   }
   return;
  }
  if (e.key === 'Enter') {
   e.preventDefault();
   if (host.isTimeTraveling()) {
    host.showTimeTravelReadOnlyToast();
    if (fxInp) fxInp.value = sheet?.cells?.[cellKey(host.activeCell.col, host.activeCell.row)]?.raw ?? '';
    host.shell?.focus({preventScroll: true});
    return;
   }
   const moveDir = host.getHeldArrowMoveDir() || {
    dx: 0,
    dy: e.shiftKey ? -1 : 1
   };
   clearFormulaState(host);
   applyFormulaRefHighlights(host, '');
   commitInlineEdit(host, true, moveDir);
  } else if (e.key === 'Tab') {
   e.preventDefault();
   clearFormulaState(host);
   applyFormulaRefHighlights(host, '');
   commitInlineEdit(host, true, {dx: e.shiftKey ? -1 : 1, dy: 0});
  } else if (e.key === 'Escape') {
   e.preventDefault();
   clearFormulaState(host);
   applyFormulaRefHighlights(host, '');
   cancelInlineEdit(host);
  }
 });
 cellEditor.addEventListener('blur', () => {
  const pickerOpen = Boolean(host.root?.querySelector?.('.suite-ref-popover'));
  if (host.editingKey && !host.isDraggingPointRef && !host._suppressEditorBlurCommit && !pickerOpen) {
   clearFormulaState(host);
   host._heldArrowKeys.clear();
   renderAutocompletePopup(host, null);
   applyFormulaRefHighlights(host, '');
   commitInlineEdit(host, false);
  }
 });
}
