// DOM-händelsehanterare (klick, tangentbord, input, fil-släpp och inklistring) för kommandopaletten.

import {getDeepActiveElement, handleTopSuiteOverlayEscape, hasOpenSuiteOverlay, isTopSuiteOverlay} from './toolElementBase.mjs';

export function attachPaletteEvents({
 backdrop,
 modal,
 qInput,
 fileInp,
 dropZone,
 state,
 hasFinder,
 finderHelpers,
 availableCommands,
 insertModes,
 activePaletteMode,
 computeVisibleRows,
 visibleFinderItems,
 setInputValue,
 handleQueryChanged,
 runCommandRow,
 commitSelection,
 loadCommandSubView,
 handleFiles,
 handleEscape,
 close,
 render
}) {
 backdrop.addEventListener('click', e => {
  const target = e.target instanceof Element ? e.target : null;
  if (e.target === backdrop || target?.closest?.('[data-mf-close]')) return close();

  const quickBtn = /** @type {HTMLElement | null} */ (target?.closest?.('[data-mf-quick]'));
  if (quickBtn) {
   const qId = quickBtn.dataset.mfQuick;
   if (qId === '__all__') {
    setInputValue('/');
    handleQueryChanged('/');
    return;
   }
   const cmd = availableCommands.find(c => c.id === qId);
   if (cmd) void runCommandRow(cmd, '');
   return;
  }

  const modeBtn = /** @type {HTMLElement | null} */ (target?.closest?.('[data-mf-mode]'));
  if (modeBtn) {
   state.mode = modeBtn.dataset.mfMode || 'copy';
   return render();
  }

  const catBtn = /** @type {HTMLElement | null} */ (target?.closest?.('[data-mf-cat]'));
  if (catBtn) {
   const cat = catBtn.dataset.mfCat || 'all';
   if (cat === '__commands__') {
    setInputValue('/');
    handleQueryChanged('/');
    return;
   }
   state.category = cat;
   state.drillStack = [];
   state.cursor = 0;
   return render();
  }

  if (target?.closest?.('[data-mf-back]')) {
   if (state.cmdSubStack.length) {
    state.cmdSubStack.pop();
    setInputValue('/');
    state.cursor = 0;
    return render();
   }
   state.drillStack.pop();
   state.cursor = 0;
   return render();
  }

  if (target?.closest?.('[data-mf-pick]')) return fileInp?.click();
  if (target?.closest?.('[data-mf-insert]')) return void commitSelection();

  const drillBtn = /** @type {HTMLElement | null} */ (target?.closest?.('[data-mf-drill]'));
  if (drillBtn) {
   const {rows} = computeVisibleRows();
   const targetRow = rows[Number(drillBtn.dataset.mfDrill)];
   if (targetRow?.rowKind === 'finder' && targetRow.item?.children?.length) {
    state.drillStack.push({title: targetRow.item.title, items: targetRow.item.children});
    state.cursor = 0;
    render();
   }
   return;
  }

  const chk = /** @type {HTMLElement | null} */ (target?.closest?.('[data-mf-chk]'));
  if (chk) {
   const items = visibleFinderItems();
   const item = items.find(it => it.id === chk.dataset.mfChk);
   if (item) {
    if (state.checked.has(item.id)) state.checked.delete(item.id);
    else state.checked.set(item.id, item);
    render();
   }
   return;
  }

  const rowEl = /** @type {HTMLElement | null} */ (target?.closest?.('[data-mf-idx]'));
  if (rowEl) {
   state.cursor = Number(rowEl.dataset.mfIdx);
   const {rows} = computeVisibleRows();
   const targetRow = rows[state.cursor];
   if (!targetRow) return;
   if (targetRow.rowKind === 'command' || targetRow.rowKind === 'subitem' || targetRow.rowKind === 'workspace') {
    void commitSelection();
    return;
   }
   if (e instanceof MouseEvent && e.detail >= 2) {
    if (targetRow.item?.children?.length) {
     state.drillStack.push({title: targetRow.item.title, items: targetRow.item.children});
     state.cursor = 0;
    } else {
     void commitSelection();
     return;
    }
   }
   render();
  }
 });

 modal.addEventListener('keydown', rawEvent => {
  const e = /** @type {KeyboardEvent} */ (rawEvent);
  if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && String(e.key || '').toLowerCase() === 'k') {
   if (hasOpenSuiteOverlay() && !isTopSuiteOverlay(backdrop)) return;
   e.preventDefault();
   e.stopPropagation();
   e.stopImmediatePropagation?.();
   close();
   return;
  }
  if (e.key === 'Escape') {
   if (hasOpenSuiteOverlay() && !isTopSuiteOverlay(backdrop)) return;
   handleTopSuiteOverlayEscape(e, backdrop, handleEscape);
   return;
  }
  e.stopPropagation();
  const {rows} = computeVisibleRows();
  const mode = activePaletteMode();
  const activeEl = getDeepActiveElement(qInput?.getRootNode?.() || qInput?.ownerDocument || globalThis.document);
  const qInputFocused = Boolean(qInput && (activeEl === qInput || (!activeEl && e.target === qInput)));
  const hasNavMod = Boolean(e.shiftKey || e.altKey || e.ctrlKey || e.metaKey);
  const qLen = String(qInput?.value ?? '').length;
  const atQEnd = Boolean(qInput && qInput.selectionStart === qInput.selectionEnd && qInput.selectionStart === qLen);
  const atQStart = Boolean(qInput && qInput.selectionStart === 0 && qInput.selectionEnd === 0);

  if (e.key === 'Tab') {
   e.preventDefault();
   if (mode === 'command') {
    const cur = rows[state.cursor];
    if (cur?.rowKind === 'command') {
     const nextVal = typeof cur.cmd.getSubItems === 'function' || cur.cmd.id === 'rename' ? `${cur.cmd.trigger} ` : cur.cmd.trigger;
     setInputValue(nextVal);
     handleQueryChanged(nextVal);
    }
    return;
   }
   if (hasFinder && mode !== 'subview') {
    const idx = insertModes.findIndex(m => m.id === state.mode);
    state.mode = insertModes[(idx + 1) % insertModes.length].id;
    render();
   }
  } else if (e.key === 'ArrowDown') {
   e.preventDefault();
   if (rows.length) state.cursor = (state.cursor + 1) % rows.length;
   render();
  } else if (e.key === 'ArrowUp') {
   e.preventDefault();
   if (rows.length) state.cursor = (state.cursor - 1 + rows.length) % rows.length;
   render();
  } else if (e.key === 'ArrowRight' && !hasNavMod && (!qInputFocused || atQEnd)) {
   const cur = rows[state.cursor];
   if (cur?.rowKind === 'finder' && cur.item?.children?.length) {
    e.preventDefault();
    state.drillStack.push({title: cur.item.title, items: cur.item.children});
    state.cursor = 0;
    render();
   } else if (cur?.rowKind === 'command' && typeof cur.cmd.getSubItems === 'function') {
    e.preventDefault();
    setInputValue(`${cur.cmd.trigger} `);
    void loadCommandSubView(cur.cmd, '', {push: true});
   }
  } else if (e.key === 'ArrowLeft' && !hasNavMod && (state.drillStack.length || state.cmdSubStack.length) && (!qInputFocused || atQStart)) {
   e.preventDefault();
   if (state.cmdSubStack.length) {
    state.cmdSubStack.pop();
    setInputValue('/');
   } else {
    state.drillStack.pop();
   }
   state.cursor = 0;
   render();
  } else if (e.key === ' ' && (e.ctrlKey || !qInputFocused)) {
   const cur = rows[state.cursor];
   if (cur?.rowKind === 'finder') {
    e.preventDefault();
    if (state.checked.has(cur.item.id)) state.checked.delete(cur.item.id);
    else state.checked.set(cur.item.id, cur.item);
    render();
   }
  } else if (e.key === 'Enter') {
   e.preventDefault();
   void commitSelection();
  }
 });

 qInput.addEventListener('input', () => {
  handleQueryChanged(qInput.value);
 });

 if (finderHelpers) {
  fileInp?.addEventListener('change', () => void handleFiles(fileInp.files));
  dropZone?.addEventListener('dragover', e => {
   e.preventDefault();
   dropZone.classList.add('dragover');
  });
  dropZone?.addEventListener('dragleave', () => dropZone.classList.remove('dragover'));
  dropZone?.addEventListener('drop', rawEvent => {
   const e = /** @type {DragEvent} */ (rawEvent);
   e.preventDefault();
   dropZone.classList.remove('dragover');
   void handleFiles(e.dataTransfer?.files);
  });
  modal.addEventListener('paste', rawEvent => {
   const e = /** @type {ClipboardEvent} */ (rawEvent);
   const files = [...(e.clipboardData?.files || [])];
   if (files.length) {
    e.preventDefault();
    void handleFiles(files);
   }
  });
 }
}
