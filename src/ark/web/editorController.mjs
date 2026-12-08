// Inline-cellredigering samt händelser för formelfält (.a-fx-input) och celleditor (.a-cell-editor).

import {attachRefPicker} from '../../suite/refPicker.mjs';
import {matchTextFormatShortcut} from '../../suite/textFormat.mjs';
import {findNextEmptyRow, findPeerEditingCell} from '../collabGuard.mjs';
import {canArrowPickFormulaRef} from '../deps.mjs';
import {cellKey, cycleRefLockAtCursor, parseCellKey} from '../formula.mjs';
import {canEditArk} from '../model.mjs';
import {matchSlashCommands} from '../slashCommands.mjs';
import {renderAutocompletePopup, cycleSmartEqFn, commitSmartEqSuggestion} from './autocompletePopup.mjs';
import {applyFormulaRefHighlights, stepFormulaArrowPick, updateFormulaAssist} from './formulaAssistController.mjs';
import {broadcastCursor} from './selectionController.mjs';

const safeStr = v => (v === null || v === undefined ? '' : String(v));

export function startInlineEdit(host, key, initialChar = null) {
 const sheet = host.activeSheet();
 if (!sheet) return;
 if (host.isTimeTraveling()) {
  host.showTimeTravelReadOnlyToast();
  return;
 }
 if (!canEditArk(host.doc, host.me)) return;
 const existingCell = sheet.cells?.[key];
 if (existingCell?.redacted) {
  host.showToast('Skyddad cell — saknar behörighet att ändra');
  return;
 }
 if (existingCell?.liveRef?.readOnly) {
  host.showToast('Speglad kolumn från öppna arket — ändra i källarket');
  return;
 }
 if (host._fxDirtyKey) commitFxEdit(host);
 let editKey = key;
 let targetCell = existingCell;
 const activePeer = findPeerEditingCell(host.remoteCursors, sheet.id, key);
 if (activePeer) {
  const curRaw = targetCell?.raw ?? '';
  const parsed = parseCellKey(key);
  if (curRaw === '' && parsed) {
   const nextRow = findNextEmptyRow(sheet, parsed.row + 1);
   const nextKey = cellKey(parsed.col, nextRow);
   editKey = nextKey;
   targetCell = sheet.cells?.[editKey];
   host.setSelection(parsed.col, nextRow, false);
   host.showToast(`${activePeer.name} skriver i ${key} — flyttade dig automatiskt till ${nextKey}`);
  } else {
   host.showToast(`${activePeer.name} redigerar också ${key}`);
  }
 }
 const existingRaw = targetCell?.raw ?? '';
 host.editingKey = editKey;
 host._editingPrevRaw = existingRaw;
 host.editingDraft = initialChar !== null ? initialChar : existingRaw;
 host._arrowPick = null;
 host._pointingRef = null;
 host._formulaCursorEditMode = initialChar === null && String(existingRaw || '').startsWith('=');
 broadcastCursor(host, {editing: true, force: true});
 host.render();
 const inp = host.root.querySelector('.a-cell-editor');
 if (inp) {
  inp.focus({preventScroll: true});
  const len = inp.value.length;
  inp.setSelectionRange?.(initialChar !== null ? len : 0, len);
 }
}

export function commitInlineEdit(host, keepFocusOnShell = false, moveDir = null, {skipRender = false} = {}) {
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

 const capturedPrevRaw = host._editingPrevRaw;
 host.editingKey = null;
 host.editingDraft = '';
 host._editingPrevRaw = undefined;
 broadcastCursor(host, {editing: false, force: true});

 const prevCell = sheet?.cells?.[key];
 const prevRaw = prevCell?.raw ?? '';
 if (sheet && nextRaw !== prevRaw) {
  const hadLiveRef = Boolean(prevCell?.liveRef);
  const expectedPrevRaw = capturedPrevRaw !== undefined ? capturedPrevRaw : prevRaw;
  host.sendOp(
   {
    type: 'cell:set',
    sheetId: sheet.id,
    key,
    raw: nextRaw,
    expectedPrevRaw,
    autoShiftEmptyRow: expectedPrevRaw === '' && !hadLiveRef,
    ...(hadLiveRef ? {liveRef: null} : {})
   },
   {skipRender}
  );
  if (hadLiveRef) host.showToast(`Manuell ändring — live-länk bortkopplad för ${key}`);
 } else if (!skipRender) {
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
 host._editingPrevRaw = undefined;
 broadcastCursor(host, {editing: false, force: true});
 host.render();
 host.shell?.focus({preventScroll: true});
}

const INTERACTIVE_FX_COMMIT_SELECTOR =
 '.a-topbar button, .a-fxbar button, [data-sheet-tab], [data-action="add-sheet"], [data-close-sheet], select, [data-grid-zoom], .a-stat-btn, .a-table-bar button';

export function clearFxDirtyState(host) {
 host._fxDirtyKey = null;
 host._fxDraft = null;
}

export function clearFxPreview(host) {
 const previewEl = host.shell?.querySelector?.('[data-fx-preview]');
 if (!previewEl) return;
 previewEl.hidden = true;
 previewEl.textContent = '';
 previewEl.classList?.remove?.('is-err');
}

export function clearDeferredFxRender(host) {
 if (host._fxDeferredRenderTimer) {
  clearTimeout(host._fxDeferredRenderTimer);
  host._fxDeferredRenderTimer = null;
 }
}

function scheduleDeferredFxRender(host) {
 clearDeferredFxRender(host);
 const timer = setTimeout(() => {
  host._fxDeferredRenderTimer = null;
  if (host.isConnected !== false) host.render?.();
 }, 0);
 if (typeof timer === 'object' && timer?.unref) timer.unref();
 host._fxDeferredRenderTimer = timer;
}

export function handleShellFxPointerDown(host, target) {
 const interactive = target?.closest?.(INTERACTIVE_FX_COMMIT_SELECTOR);
 if (!interactive) return;
 if (target.closest('[data-action="toggle-fx-expand"]')) {
  const fxInp = host.shell?.querySelector?.('.a-fx-input');
  host._fxFocusedBeforeExpand = Boolean(fxInp && (host.root?.activeElement === fxInp || host._fxFocused));
  host._suppressFxBlurCommit = true;
  return;
 }
 if (host.editingKey) {
  host._suppressEditorBlurCommit = true;
  commitInlineEdit(host, false, null, {skipRender: true});
  host._suppressEditorBlurCommit = false;
  scheduleDeferredFxRender(host);
 }
 if (host._fxDirtyKey) {
  host._suppressFxBlurCommit = true;
  commitFxEdit(host, {skipRender: true});
  host._suppressFxBlurCommit = false;
  scheduleDeferredFxRender(host);
 }
}

function canEditCellInFx(host, sheet, key) {
 if (!sheet || !key) return false;
 if (host.isTimeTraveling?.() || host.previewProposalId) return false;
 if (typeof host.canMutateDoc === 'function' ? !host.canMutateDoc() : !canEditArk(host.doc, host.me)) return false;
 const cell = sheet.cells?.[key];
 if (cell?.redacted || cell?.liveRef?.readOnly) return false;
 return true;
}

export function syncFxDirtyFromInput(host, val) {
 if (host.editingKey) return;
 const sheet = host.activeSheet?.();
 const key = host._fxDirtyKey || cellKey(host.activeCell.col, host.activeCell.row);
 if (!canEditCellInFx(host, sheet, key)) {
  clearFxDirtyState(host);
  return;
 }
 const nextVal = safeStr(val);
 const committedRaw = safeStr(sheet?.cells?.[key]?.raw);
 if (nextVal === committedRaw) {
  clearFxDirtyState(host);
 } else {
  host._fxDirtyKey = key;
  host._fxDraft = nextVal;
 }
}

export function commitFxEdit(host, {moveDir = null, keepFocusOnShell = false, fallbackActive = false, skipRender = false} = {}) {
 const sheet = host.activeSheet?.();
 const fxInp = host.shell?.querySelector?.('.a-fx-input') || null;
 const activeKey = cellKey(host.activeCell.col, host.activeCell.row);
 const key = host._fxDirtyKey || (fallbackActive ? activeKey : null);
 clearFxPreview(host);
 if (!sheet || !key) {
  clearFxDirtyState(host);
  return false;
 }
 const nextRaw =
  host._fxDirtyKey && (host._fxDirtyKey !== activeKey || !fxInp) ? safeStr(host._fxDraft ?? '') : safeStr(fxInp ? fxInp.value : (host._fxDraft ?? ''));
 const prevCell = sheet.cells?.[key];
 if (!canEditCellInFx(host, sheet, key)) {
  clearFxDirtyState(host);
  if (host.isTimeTraveling?.()) host.showTimeTravelReadOnlyToast?.();
  else if (prevCell?.redacted) host.showToast?.('Skyddad cell — saknar behörighet att ändra');
  else if (prevCell?.liveRef?.readOnly) host.showToast?.('Speglad kolumn från öppna arket — ändra i källarket');
  if (fxInp) fxInp.value = sheet.cells?.[activeKey]?.raw ?? '';
  if (keepFocusOnShell) host.shell?.focus?.({preventScroll: true});
  return false;
 }

 clearFxDirtyState(host);
 const prevRaw = prevCell?.raw ?? '';
 let committed = false;
 if (nextRaw !== prevRaw) {
  const hadLiveRef = Boolean(prevCell?.liveRef);
  committed = Boolean(
   host.sendOp(
    {
     type: 'cell:set',
     sheetId: sheet.id,
     key,
     raw: nextRaw,
     ...(hadLiveRef ? {liveRef: null} : {})
    },
    {skipRender}
   )
  );
  if (committed && hadLiveRef) host.showToast?.(`Manuell ändring — live-länk bortkopplad för ${key}`);
 }

 if (moveDir) {
  const nextStep =
   typeof host.stepFromActiveCell === 'function'
    ? host.stepFromActiveCell(moveDir.dx || 0, moveDir.dy || 0)
    : {col: host.activeCell.col + (moveDir.dx || 0), row: host.activeCell.row + (moveDir.dy || 0)};
  host.setSelection(nextStep.col, nextStep.row, false);
 }
 if (keepFocusOnShell) host.shell?.focus?.({preventScroll: true});
 return committed;
}

export function cancelFxEdit(host) {
 const sheet = host.activeSheet?.();
 const fxInp = host.shell?.querySelector?.('.a-fx-input') || null;
 const cancelKey = host._fxDirtyKey || cellKey(host.activeCell.col, host.activeCell.row);
 clearFormulaState(host);
 renderAutocompletePopup(host, null);
 applyFormulaRefHighlights(host, '');
 clearFxPreview(host);
 clearFxDirtyState(host);
 if (fxInp) fxInp.value = sheet?.cells?.[cancelKey]?.raw ?? '';
 host.shell?.focus?.({preventScroll: true});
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
   else cancelFxEdit(host);
   return true;
  }
 }
 if (e.key === 'F4' && String(inputEl.value || '').startsWith('=')) {
  e.preventDefault();
  const res = cycleRefLockAtCursor(inputEl.value, inputEl.selectionStart ?? inputEl.value.length);
  if (res.value !== inputEl.value) {
   inputEl.value = res.value;
   if (target === 'cell') host.editingDraft = res.value;
   else if (target === 'fx') syncFxDirtyFromInput(host, res.value);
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
   const sheetNow = host.activeSheet?.();
   const activeKey = cellKey(host.activeCell.col, host.activeCell.row);
   const targetKey = host._fxDirtyKey || activeKey;
   if (!canEditCellInFx(host, sheetNow, targetKey)) {
    clearFxDirtyState(host);
    fxInp.value = sheetNow?.cells?.[activeKey]?.raw ?? '';
    if (host.isTimeTraveling?.()) host.showTimeTravelReadOnlyToast?.();
    else if (sheetNow?.cells?.[targetKey]?.redacted) host.showToast?.('Skyddad cell — saknar behörighet att ändra');
    else if (sheetNow?.cells?.[targetKey]?.liveRef?.readOnly) host.showToast?.('Speglad kolumn från öppna arket — ändra i källarket');
    return;
   }
   syncFxDirtyFromInput(host, fxInp.value);
   host._pointingRef = null;
   host._arrowPick = null;
   if (e.inputType && e.inputType.startsWith('delete')) host._formulaCursorEditMode = true;
   else if (String(fxInp.value || '') === '=') host._formulaCursorEditMode = false;
   updateFormulaAssist(host, fxInp, 'fx');
  });
  fxInp.addEventListener('blur', e => {
   host._fxFocused = false;
   host.syncCalcAutoRevealDom?.();
   const pickerOpen = Boolean(host.root?.querySelector?.('.suite-ref-popover'));
   const related = e?.relatedTarget;
   const deferForControl = Boolean(related?.closest?.(INTERACTIVE_FX_COMMIT_SELECTOR) && !related?.closest?.('[data-action="toggle-fx-expand"]'));
   if (host._fxDirtyKey && !host.isDraggingPointRef && !host._suppressFxBlurCommit && !pickerOpen) {
    clearFormulaState(host);
    host._heldArrowKeys?.clear?.();
    renderAutocompletePopup(host, null);
    applyFormulaRefHighlights(host, '');
    clearFxPreview(host);
    if (commitFxEdit(host, {skipRender: deferForControl}) && deferForControl) {
     scheduleDeferredFxRender(host);
    }
   } else if (!host._fxDirtyKey && !host.editingKey && !host.isDraggingPointRef && !host._suppressFxBlurCommit && !pickerOpen) {
    const curSheet = host.activeSheet?.();
    const curKey = cellKey(host.activeCell.col, host.activeCell.row);
    fxInp.value = curSheet?.cells?.[curKey]?.raw ?? '';
    clearFxPreview(host);
   } else if (pickerOpen && host._fxDirtyKey && !host._suppressFxBlurCommit) {
    const followTimer = setTimeout(() => {
     const curFx = host.shell?.querySelector?.('.a-fx-input');
     const stillInFx = Boolean(curFx && host.root?.activeElement === curFx);
     const stillPickerOpen = Boolean(host.root?.querySelector?.('.suite-ref-popover'));
     if (host._fxDirtyKey && !stillInFx && !stillPickerOpen && !host.isDraggingPointRef && !host._suppressFxBlurCommit) {
      clearFormulaState(host);
      host._heldArrowKeys?.clear?.();
      renderAutocompletePopup(host, null);
      applyFormulaRefHighlights(host, '');
      clearFxPreview(host);
      commitFxEdit(host);
     }
    }, 150);
    if (typeof followTimer === 'object' && followTimer?.unref) followTimer.unref();
   }
   const timer = setTimeout(() => {
    const curFx = host.shell?.querySelector?.('.a-fx-input');
    const stillInFx = Boolean(curFx && host.root?.activeElement === curFx);
    if (!host.isDraggingPointRef && !stillInFx) {
     host._arrowPick = null;
     if (host.acState?.target === 'fx') {
      host.acState = null;
      renderAutocompletePopup(host, null);
     }
     if (!host.editingKey) applyFormulaRefHighlights(host, '');
    }
   }, 140);
   if (typeof timer === 'object' && timer?.unref) timer.unref();
  });
  fxInp.addEventListener('keydown', e => {
   if (handleSharedFormulaInputKeydown(host, fxInp, 'fx', e)) return;
   if (e.key === 'Enter' && (e.shiftKey || e.altKey)) {
    if (fxInp.tagName !== 'TEXTAREA') {
     e.preventDefault();
     const start = fxInp.selectionStart ?? fxInp.value.length;
     const end = fxInp.selectionEnd ?? fxInp.value.length;
     const nextVal = `${fxInp.value.slice(0, start)}\n${fxInp.value.slice(end)}`;
     syncFxDirtyFromInput(host, nextVal);
     host.fxExpanded = true;
     host._suppressFxBlurCommit = true;
     host.render();
     const restore = () => {
      const nextFx = host.shell?.querySelector?.('.a-fx-input');
      if (nextFx) {
       nextFx.value = nextVal;
       nextFx.focus?.({preventScroll: true});
       nextFx.setSelectionRange?.(start + 1, start + 1);
      }
     };
     restore();
     host._suppressFxBlurCommit = false;
     if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => {
       const nextFx = host.shell?.querySelector?.('.a-fx-input');
       if (nextFx && host.root?.activeElement !== nextFx) {
        host._suppressFxBlurCommit = true;
        restore();
        host._suppressFxBlurCommit = false;
       }
      });
     }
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
    commitFxEdit(host, {moveDir, keepFocusOnShell: true, fallbackActive: true});
   } else if (e.key === 'Tab') {
    e.preventDefault();
    clearFormulaState(host);
    renderAutocompletePopup(host, null);
    applyFormulaRefHighlights(host, '');
    commitFxEdit(host, {
     moveDir: {dx: e.shiftKey ? -1 : 1, dy: 0},
     keepFocusOnShell: true,
     fallbackActive: true
    });
   } else if (e.key === 'Escape') {
    e.preventDefault();
    cancelFxEdit(host);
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
