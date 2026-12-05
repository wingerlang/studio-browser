// Tangentbordsstyrning, genvägar, cellnavigering och Röntgen-Alt-hållning för Concept | Ark.

import {isEventInsideSuiteModal} from '../../suite/commandPalette.mjs';
import {isToolElementActiveForClipboard} from '../../suite/clipboardHistory.mjs';
import {matchTextFormatShortcut} from '../../suite/textFormat.mjs';
import {cellKey} from '../formula.mjs';
import {canEditArk} from '../model.mjs';
import {analyzeSelectionPattern} from '../patterns.mjs';
import {XRAY_LENSES} from '../xray.mjs';

/** Registrerar aktivt nedtryckt piltangent för "pil + Enter"-riktningsstöd. */
export function recordArrowKeyDown(host, key) {
 if (key === 'ArrowUp' || key === 'ArrowDown' || key === 'ArrowLeft' || key === 'ArrowRight') {
  host._heldArrowKeys.add(key);
 }
}

/** Returnerar riktning om en piltangent hålls nedtryckt samtidigt som Enter. */
export function getHeldArrowMoveDir(host) {
 if (!host._heldArrowKeys?.size) return null;
 let dx = 0;
 let dy = 0;
 if (host._heldArrowKeys.has('ArrowLeft')) dx -= 1;
 if (host._heldArrowKeys.has('ArrowRight')) dx += 1;
 if (host._heldArrowKeys.has('ArrowUp')) dy -= 1;
 if (host._heldArrowKeys.has('ArrowDown')) dy += 1;
 return dx !== 0 || dy !== 0 ? {dx, dy} : null;
}

/** Hanterar keyup på host/document för piltangenter och Alt-Röntgen. */
export function handleHostKeyUp(host, e) {
 if (e.key === 'ArrowUp' || e.key === 'ArrowDown' || e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
  host._heldArrowKeys.delete(e.key);
 }
 if (e.key === 'Alt' && host.xrayAltHeld) {
  host.xrayAltHeld = false;
  host.renderXrayOverlay();
 }
}

function handleEscapeKey(host, e) {
 if (host.isTimeTraveling()) {
  e.preventDefault();
  e.stopPropagation();
  host.exitTimeTravel();
  return true;
 }
 if (host.pendingPlacement) {
  e.preventDefault();
  e.stopPropagation();
  host.pendingPlacement = null;
  host.render();
  return true;
 }
 if (host.quickCalcPop) {
  e.preventDefault();
  e.stopPropagation();
  host.quickCalcPop = null;
  host.render();
  return true;
 }
 if (host.modalKind) {
  e.preventDefault();
  e.stopPropagation();
  host.modalKind = null;
  host.render();
  return true;
 }
 if (host.selectedChartId) {
  e.preventDefault();
  e.stopPropagation();
  host.selectedChartId = null;
  host.render();
  return true;
 }
 if (host.goalSeek) {
  e.preventDefault();
  e.stopPropagation();
  host.cancelGoalSeek();
  return true;
 }
 if (host.whatIf) {
  e.preventDefault();
  e.stopPropagation();
  host.cancelWhatIf();
  return true;
 }
 if (host.editingSheetTabId !== null) {
  e.preventDefault();
  e.stopPropagation();
  host.cancelSheetTabRename();
  return true;
 }
 if (host.editingChartRangeId !== null) {
  e.preventDefault();
  e.stopPropagation();
  host.editingChartRangeId = null;
  host.isPickingChartRange = false;
  host.chartPickAnchor = null;
  host.chartPickFocus = null;
  host.render();
  return true;
 }
 if (host.editingColHeader !== null) {
  e.preventDefault();
  e.stopPropagation();
  host.cancelColumnRename();
  return true;
 }
 if (host.editingKey) {
  if (host.acState) {
   host.acState = null;
   host.renderAutocompletePopup(null);
   e.preventDefault();
   e.stopPropagation();
   return true;
  }
  e.preventDefault();
  e.stopPropagation();
  host.cancelInlineEdit();
  return true;
 }
 if (host._searchCtrl?.isOpen()) {
  e.preventDefault();
  e.stopPropagation();
  host._searchCtrl.close();
  return true;
 }
 if (host.hasOpenPopover()) {
  e.preventDefault();
  e.stopPropagation();
  host.closeAllPopovers();
  host.render();
  return true;
 }
 const curSheet = host.activeSheet();
 const activeTbl = curSheet ? host.selectedTable(curSheet) : null;
 if (host.selAnchor.col !== host.selFocus.col || host.selAnchor.row !== host.selFocus.row || (host.extraSelections || []).length > 0 || activeTbl) {
  e.preventDefault();
  e.stopPropagation();
  host.extraSelections = [];
  if (activeTbl) host.dismissedTableBarId = activeTbl.id;
  host.setSelection(host.activeCell.col, host.activeCell.row, false);
  host.syncTableSelectionUi();
  return true;
 }
 return false;
}

/** Hanterar tangenttryckningar på värd- och dokumentnivå för Concept | Ark. */
export function handleHostKeyDown(host, e) {
 if (!host.doc || isEventInsideSuiteModal(e)) return;
 const composed = typeof e.composedPath === 'function' ? e.composedPath() : [e.target];
 const inside = composed.includes(host) || host.root.contains(host.root.activeElement) || isToolElementActiveForClipboard(host, e, {allowEditable: true});
 if (!inside) return;

 recordArrowKeyDown(host, e.key);

 if (e.key === 'Alt' && !host.xrayAltHeld) {
  host.xrayAltHeld = true;
  host.renderXrayOverlay();
 }

 if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
  e.preventDefault();
  e.stopPropagation();
  host.openSearch();
  return;
 }
 if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
  e.preventDefault();
  e.stopPropagation();
  host.openFinder();
  return;
 }
 if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
  e.preventDefault();
  e.stopPropagation();
  void host.saveNow();
  return;
 }

 if (host._patternConfirmEl && host._patternConfirmEl.isConnected === false) {
  host.closePatternConfirmPopover();
 }
 if (host._patternConfirmEl) {
  if (e.key === 'Escape') {
   e.preventDefault();
   e.stopPropagation();
   host.closePatternConfirmPopover();
   host.shell?.focus({preventScroll: true});
   return;
  }
  if (host._patternConfirmNav) {
   host._patternConfirmNav(e);
   return;
  }
 }

 if (e.key === 'Escape' && handleEscapeKey(host, e)) {
  return;
 }

 if (e.altKey && e.shiftKey && !e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 'x') {
  e.preventDefault();
  e.stopPropagation();
  host.cycleXrayLens();
  return;
 }
 if (e.altKey && !e.ctrlKey && !e.metaKey && host.xrayPinned && ['1', '2', '3', '4'].includes(e.key)) {
  e.preventDefault();
  e.stopPropagation();
  const nextLens = XRAY_LENSES[Number(e.key) - 1];
  if (nextLens) host.setXrayLens(nextLens, {enable: true});
  return;
 }
 if (e.altKey && e.shiftKey && !e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 'f') {
  e.preventDefault();
  e.stopPropagation();
  host.toggleCalcRowFilter();
  return;
 }
 if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && (e.key === '`' || e.key === '§' || e.code === 'Backquote')) {
  e.preventDefault();
  e.stopPropagation();
  const nextShow = !host.calcRowPrefs.showFormulas;
  host.updateCalcRowPrefs(
   {showFormulas: nextShow},
   {
    toast: nextShow ? 'Visar formler (=) i cellerna' : 'Visar beräknade värden'
   }
  );
  return;
 }

 if ((e.ctrlKey || e.metaKey) && e.altKey && !e.shiftKey && e.key.toLowerCase() === 'v') {
  e.preventDefault();
  e.stopPropagation();
  host.openClipboardHistory();
  return;
 }
 if ((e.ctrlKey || e.metaKey) && e.shiftKey && !e.altKey && e.key.toLowerCase() === 'h' && !host.isEditingFocusedElement()) {
  e.preventDefault();
  e.stopPropagation();
  host.openClipboardHistory();
  return;
 }

 if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'c' && !host.isEditingFocusedElement()) {
  const selText = host.root?.getSelection?.()?.toString?.() || globalThis.getSelection?.()?.toString?.() || '';
  if (!selText.trim() && isToolElementActiveForClipboard(host, e)) {
   host.handleCopyEvent(null);
   return;
  }
 }

 if ((e.ctrlKey || e.metaKey) && e.shiftKey && !e.altKey && e.key.toLowerCase() === 'c' && !host.isEditingFocusedElement()) {
  e.preventDefault();
  e.stopPropagation();
  host.copySelectionValuesOnly();
  return;
 }

 if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'v' && !host.isEditingFocusedElement()) {
  if (host.internalClipboard || navigator.clipboard?.readText) {
   e.preventDefault();
   e.stopPropagation();
   void host.pasteValuesShortcut();
  }
  return;
 }

 const activeEl = host.root.activeElement || composed[0];
 if (
  activeEl?.isContentEditable ||
  activeEl?.matches?.('input, textarea, select, [contenteditable], [contenteditable="true"]') ||
  e.target?.isContentEditable ||
  e.target?.matches?.('input, textarea, select, [contenteditable], [contenteditable="true"]')
 ) {
  return;
 }
 if (host.modalKind || host._searchCtrl?.isOpen()) {
  if (e.key === ' ' && !activeEl?.matches?.('button, [role="button"], a[href]')) {
   e.preventDefault();
  }
  return;
 }

 if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'a') {
  e.preventDefault();
  e.stopPropagation();
  globalThis.getSelection?.()?.removeAllRanges?.();
  host.root?.getSelection?.()?.removeAllRanges?.();
  host.selectAllCells();
  return;
 }

 if (e.key === '?' && !e.ctrlKey && !e.metaKey && !e.altKey) {
  if (
   host.hasOpenPopover() ||
   host._patternConfirmEl ||
   host.editingKey ||
   host.editingSheetTabId !== null ||
   host.editingColHeader !== null ||
   host.editingChartRangeId !== null ||
   host.root?.querySelector?.('.suite-ref-popover, .suite-context-menu, .ark-ctx-menu')
  ) {
   return;
  }
  e.preventDefault();
  e.stopPropagation();
  host.openShortcutsModal();
  return;
 }

 const sheet = host.activeSheet();
 if (!sheet) return;

 if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'b') {
  e.preventDefault();
  e.stopPropagation();
  host.toggleBoldSelection();
  return;
 }
 const fmtKind = matchTextFormatShortcut(e);
 if (fmtKind) {
  e.preventDefault();
  e.stopPropagation();
  host.toggleStyleSelection(fmtKind);
  return;
 }

 if ((e.ctrlKey || e.metaKey) && e.key === ' ') {
  e.preventDefault();
  e.stopPropagation();
  if (e.repeat) return;
  if (!e.shiftKey && !e.altKey && canEditArk(host.doc, host.me) && host.selectedKeys().length > 1) {
   const evalCells = host.lastEvalCells || host.evaluatedSheet(sheet.id).cells || {};
   const pat = analyzeSelectionPattern(sheet, evalCells, host.selectionBounds());
   if (pat && pat.confidence >= 0.9) {
    host.triggerSmartPatternFill({count: 5, asFormula: false});
    return;
   }
  }
  const maxR = Math.max(0, (sheet.rowCount || 25) - 1);
  if (!e.shiftKey) host.extraSelections = [];
  host.selAnchor = {col: host.activeCell.col, row: 0};
  host.selFocus = {col: host.activeCell.col, row: maxR};
  host.updateSelectionVisuals();
  return;
 }
 if (e.shiftKey && e.key === ' ') {
  e.preventDefault();
  e.stopPropagation();
  if (e.repeat) return;
  const maxC = Math.max(0, (sheet.colCount || 10) - 1);
  host.extraSelections = [];
  host.selAnchor = {col: 0, row: host.activeCell.row};
  host.selFocus = {col: maxC, row: host.activeCell.row};
  host.updateSelectionVisuals();
  return;
 }

 if (e.key === 'ArrowUp' || e.key === 'ArrowDown' || e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
  e.preventDefault();
  const dx = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
  const dy = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0;
  const base = e.shiftKey ? host.selFocus : host.activeCell;
  if (e.ctrlKey || e.metaKey) {
   const rowCount = sheet.rowCount || 25;
   const {r1, r2} = host.selectionBounds();
   const isFullColSel = r1 === 0 && r2 === rowCount - 1 && dx !== 0 && dy === 0;
   if (isFullColSel && e.shiftKey) {
    const nextCol = Math.max(0, Math.min((sheet.colCount || 10) - 1, base.col + dx));
    host.setSelection(nextCol, rowCount - 1, true, {keepExtras: true});
    return;
   }
   const edge = host.findJumpEdge(sheet, base.col, base.row, dx, dy);
   const targetCol = edge.col === base.col && dx !== 0 ? base.col + dx : edge.col;
   const targetRow = edge.row === base.row && dy !== 0 ? base.row + dy : edge.row;
   host.setSelection(targetCol, targetRow, e.shiftKey, {
    keepExtras: e.shiftKey
   });
   return;
  }
  if (!e.shiftKey) {
   const nextStep = host.stepFromActiveCell(dx, dy);
   host.setSelection(nextStep.col, nextStep.row, false);
  } else {
   host.setSelection(base.col + dx, base.row + dy, true);
  }
  return;
 }

 if (e.key === 'Tab') {
  e.preventDefault();
  const dx = e.shiftKey ? -1 : 1;
  const nextStep = host.stepFromActiveCell(dx, 0);
  host.setSelection(nextStep.col, nextStep.row, false);
  return;
 }

 if (e.key === 'Enter') {
  e.preventDefault();
  const heldDir = getHeldArrowMoveDir(host);
  if (heldDir) {
   if (!e.shiftKey) {
    const nextStep = host.stepFromActiveCell(heldDir.dx, heldDir.dy);
    host.setSelection(nextStep.col, nextStep.row, false);
   } else {
    host.setSelection(host.activeCell.col + heldDir.dx, host.activeCell.row + heldDir.dy, true);
   }
  } else if (e.shiftKey) {
   const nextStep = host.stepFromActiveCell(0, -1);
   host.setSelection(nextStep.col, nextStep.row, false);
  } else {
   host.startInlineEdit(cellKey(host.activeCell.col, host.activeCell.row));
  }
  return;
 }

 if (e.key === 'F2') {
  e.preventDefault();
  host.startInlineEdit(cellKey(host.activeCell.col, host.activeCell.row));
  return;
 }

 if (e.key === ' ') {
  e.preventDefault();
  e.stopPropagation();
  if (e.repeat) return;
  const colType = sheet.columns?.[String(host.activeCell.col)]?.type || 'text';
  const isFrozen = (sheet.frozenRows || 0) > 0 && host.activeCell.row < sheet.frozenRows;
  if (colType === 'checkbox' && !isFrozen && canEditArk(host.doc, host.me)) {
   host.sendOp({
    type: 'cell:toggleCheckbox',
    sheetId: sheet.id,
    key: cellKey(host.activeCell.col, host.activeCell.row)
   });
  }
  return;
 }

 if (e.key === 'Delete' || e.key === 'Backspace') {
  e.preventDefault();
  host.clearSelectedCells();
  return;
 }

 if (!e.ctrlKey && !e.metaKey && !e.altKey && e.key.length === 1) {
  e.preventDefault();
  host.startInlineEdit(cellKey(host.activeCell.col, host.activeCell.row), e.key);
 }
}
