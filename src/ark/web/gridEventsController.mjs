// Händelselyssnare för rutnätsceller, rubriker, frysreglage, storleksändring, fyllhandtag och bladflikar i Concept | Ark.

import {openContextMenu} from '../../suite/contextMenu.mjs';
import {cellKey, parseCellKey} from '../formula.mjs';
import {ARK_DEFAULT_STATUS_OPTIONS} from '../model.mjs';
import {findTableAtCell} from '../tables.mjs';
import {openCellContextMenu} from './contextMenuController.mjs';
import {openColHeaderContextMenu, openRowHeaderContextMenu, openSheetTabContextMenu} from './headerContextMenus.mjs';
import {resolveTargetColumnsForResize} from './selectionController.mjs';

/** Kopplar händelser för rutnät, rubriker, storleksändring, bladflikar och zoom. */
export function wireGridAndSheetEvents(host, s, sheet, evalCells) {
 const fxInp = s.querySelector('.a-fx-input');

 s.querySelectorAll('.a-cell[data-key]').forEach(td => {
  const col = Number(td.dataset.col);
  const row = Number(td.dataset.row);
  const key = td.dataset.key;

  td.addEventListener('mousedown', e => {
   if (e.button !== 0) return;
   if (host.isDraggingPointRef || host.canPickCellForFormula()) {
    e.preventDefault();
   }
  });
  td.addEventListener('pointerdown', e => {
   if (e.button !== 0) return;
   host._altTapClean = false;
   if (host.editingChartRangeId && sheet) {
    e.preventDefault();
    e.stopPropagation();
    host.isPickingChartRange = true;
    host.chartPickAnchor = {col, row};
    host.chartPickFocus = {col, row};
    const card = host.shell?.querySelector(`.a-overlay-chart[data-overlay-chart="${host.editingChartRangeId}"]`);
    card?.classList?.add('is-picking-drag');
    host.previewChartRangeLive(host.editingChartRangeId, cellKey(col, row));
    return;
   }
   if (host.pendingPlacement) {
    e.preventDefault();
    e.stopPropagation();
    host.placeFormulaAtCell(key, host.pendingPlacement.formula);
    return;
   }
   if (host.canPickCellForFormula()) {
    e.preventDefault();
    e.stopPropagation();
    host.insertOrUpdateFormulaRef(col, row, false);
    host.isDraggingPointRef = true;
    return;
   }
   if (
    e.target.closest?.(
     '.a-chk, .a-status-pill, .a-fill-handle, .a-cell-editor, .a-tbl-col-btn, .a-cell-lock-btn, .a-cell-elastic-badge, .c-chip-dice, .c-dice-btn, [data-dice-roll], .c-meta-bar, .c-meta-add, .c-meta-pill, .a-mv-pick, .a-ge-pill, .a-prob-chip'
    )
   )
    return;
   if (e.altKey && !e.ctrlKey && !e.metaKey && host.startCellScrub?.(key, e)) {
    e.preventDefault();
    e.stopPropagation();
    return;
   }
   if (e.target.closest?.('.a-live-badge') && !(e.ctrlKey || e.metaKey)) return;
   if (host.mergeNeighborPick?.sheetId === sheet.id) {
    const match = (host.mergeNeighborPick.neighbors || []).find(n => n.col === col && n.row === row);
    if (match) {
     e.preventDefault();
     e.stopPropagation();
     host.mergeNeighborPick = null;
     host.selAnchor = {col: match.c1, row: match.r1};
     host.selFocus = {col: match.c2, row: match.r2};
     host.activeCell = {col: match.c1, row: match.r1};
     host.mergeSelectedCells?.();
     return;
    }
    host.mergeNeighborPick = null;
   }
   if (host.selectedChartId) {
    host.selectedChartId = null;
    s.querySelectorAll('.a-overlay-chart.is-selected').forEach(el => el.classList.remove('is-selected'));
    host.applyChartRangeHighlight(null);
   }
   if (host.editingKey && host.editingKey !== key) {
    host.commitInlineEdit(false);
   }
   if (host._fxDirtyKey) {
    host.commitFxEdit?.();
   }
   if (host.root?.activeElement?.classList?.contains?.('a-fx-input')) {
    host.shell?.focus({preventScroll: true});
   }
   if (host.dismissedTableBarId && findTableAtCell(sheet, col, row)?.id === host.dismissedTableBarId) {
    host.dismissedTableBarId = null;
   }
   const isCtrlToggle = Boolean((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey);
   if (isCtrlToggle && typeof host.toggleCellInSelection === 'function') {
    const res = host.toggleCellInSelection(col, row);
    if (res?.added) host.isDraggingSel = true;
   } else if (isCtrlToggle) {
    host.setSelection(col, row, false, {addRange: true, keepExtras: true});
    host.isDraggingSel = true;
   } else {
    host.setSelection(col, row, e.shiftKey, {
     keepExtras: Boolean(e.ctrlKey || e.metaKey)
    });
    if (!e.shiftKey) host.isDraggingSel = true;
   }
   host.shell?.focus({preventScroll: true});
  });

  td.addEventListener('dblclick', e => {
   if (
    e.target.closest?.('.a-chk, .a-status-pill, .a-tbl-col-btn, .a-live-badge, .c-meta-bar, .c-meta-add, .c-meta-pill, .a-mv-pick, .a-ge-pill, .a-prob-chip')
   )
    return;
   e.preventDefault();
   if (host._fxDirtyKey) {
    host.commitFxEdit?.();
   }
   host.setSelection(col, row, false);
   host.startInlineEdit(key);
  });

  td.addEventListener('contextmenu', e => openCellContextMenu(host, sheet, evalCells, col, row, key, e));
 });

 s.querySelectorAll('[data-cell-lock]').forEach(btn => {
  btn.addEventListener('pointerdown', e => e.stopPropagation());
  btn.addEventListener('click', e => {
   e.stopPropagation();
   host.openCellLockPopover?.(btn.dataset.cellLock);
  });
 });

 s.querySelectorAll('[data-mv-branch]').forEach(btn => {
  btn.addEventListener('pointerdown', e => e.stopPropagation());
  btn.addEventListener('click', e => {
   e.preventDefault();
   e.stopPropagation();
   host.collapseMultiverseCell(btn.dataset.mvKey, btn.dataset.mvBranch);
  });
 });

 s.querySelectorAll('[data-insert-row-at]').forEach(btn => {
  btn.addEventListener('click', e => {
   e.stopPropagation();
   if (sheet)
    host.sendOp({
     type: 'row:insert',
     sheetId: sheet.id,
     atRow: Number(btn.dataset.insertRowAt),
     count: 1
    });
  });
 });
 s.querySelectorAll('[data-insert-col-at]').forEach(btn => {
  btn.addEventListener('click', e => {
   e.stopPropagation();
   if (sheet)
    host.sendOp({
     type: 'col:insert',
     sheetId: sheet.id,
     atCol: Number(btn.dataset.insertColAt),
     count: 1
    });
  });
 });
 s.querySelector('[data-append-col]')?.addEventListener('click', e => {
  e.stopPropagation();
  if (sheet)
   host.sendOp({
    type: 'col:insert',
    sheetId: sheet.id,
    atCol: sheet.colCount,
    count: 1
   });
 });
 s.querySelector('[data-claim-my-row]')?.addEventListener('click', e => {
  e.stopPropagation();
  if (!sheet) return;
  host.sendOp({
   type: 'row:claimForMe',
   sheetId: sheet.id,
   name: host.me?.name || host.getAttribute('name') || 'Deltagare',
   office: host.getAttribute('office') || ''
  });
 });
 s.querySelector('[data-append-row]')?.addEventListener('click', e => {
  e.stopPropagation();
  if (sheet)
   host.sendOp({
    type: 'row:insert',
    sheetId: sheet.id,
    atRow: sheet.rowCount,
    count: 1
   });
 });
 s.querySelector('[data-append-rows]')?.addEventListener('click', e => {
  e.stopPropagation();
  if (sheet)
   host.sendOp({
    type: 'row:insert',
    sheetId: sheet.id,
    atRow: sheet.rowCount,
    count: Number(e.currentTarget.dataset.appendRows) || 5
   });
 });

 s.querySelectorAll('[data-live-jump]').forEach(btn => {
  btn.addEventListener('pointerdown', e => {
   if (!(e.ctrlKey || e.metaKey)) e.stopPropagation();
  });
  btn.addEventListener('click', e => {
   if (e.ctrlKey || e.metaKey) return;
   e.preventDefault();
   e.stopPropagation();
   host.openLiveSourceForCell(btn.dataset.liveJump);
  });
 });
 s.querySelector('[data-action="live-jump"]')?.addEventListener('click', e => {
  e.preventDefault();
  e.stopPropagation();
  host.openLiveSourceForCell(e.currentTarget.dataset.key || host.activeCellKey());
 });
 s.querySelector('[data-action="live-unlink"]')?.addEventListener('click', e => {
  e.preventDefault();
  e.stopPropagation();
  host.unlinkLiveCell(e.currentTarget.dataset.key || host.activeCellKey());
 });

 s.querySelectorAll('[data-chk-key]').forEach(chk => {
  chk.addEventListener('pointerdown', e => e.stopPropagation());
  chk.addEventListener('click', e => e.stopPropagation());
  chk.addEventListener('change', e => {
   e.stopPropagation();
   if (sheet)
    host.sendOp({
     type: 'cell:toggleCheckbox',
     sheetId: sheet.id,
     key: chk.dataset.chkKey
    });
  });
 });

 s.querySelectorAll('[data-status-key]').forEach(btn => {
  btn.addEventListener('click', e => {
   e.stopPropagation();
   if (!host.canMutateDoc()) {
    if (host.isTimeTraveling()) host.showTimeTravelReadOnlyToast();
    return;
   }
   const k = btn.dataset.statusKey;
   const opts = sheet?.columns?.[String(parseCellKey(k)?.col)]?.options || ARK_DEFAULT_STATUS_OPTIONS;
   openContextMenu(host.root, {
    x: e.clientX,
    y: e.clientY,
    title: 'Välj status',
    items: opts.map(opt => ({
     label: opt,
     onSelect: () =>
      sheet &&
      host.sendOp({
       type: 'cell:set',
       sheetId: sheet.id,
       key: k,
       raw: opt
      })
    }))
   });
  });
 });

 s.querySelector('[data-select-all]')?.addEventListener('click', () => host.selectAllCells());

 s.querySelectorAll('[data-col-rename]').forEach(inp => {
  const col = Number(inp.dataset.colRename);
  inp.addEventListener('pointerdown', e => e.stopPropagation());
  inp.addEventListener('click', e => e.stopPropagation());
  inp.addEventListener('dblclick', e => e.stopPropagation());
  inp.addEventListener('keydown', e => {
   e.stopPropagation();
   if (e.key === 'Enter') {
    e.preventDefault();
    if (host.isTimeTraveling()) {
     host.showTimeTravelReadOnlyToast();
     if (fxInp) fxInp.value = sheet?.cells?.[cellKey(host.activeCell.col, host.activeCell.row)]?.raw ?? '';
     host.shell?.focus({preventScroll: true});
     return;
    }
    host.commitColumnRename(col, inp.value);
   } else if (e.key === 'Escape') {
    e.preventDefault();
    host.cancelColumnRename();
   }
  });
  inp.addEventListener('blur', () => {
   if (!host._suppressColRenameBlur) host.commitColumnRename(col, inp.value);
  });
 });

 s.querySelectorAll('[data-col-hdr]').forEach(th => {
  th.addEventListener('click', e => {
   if (e.target.closest?.('.a-col-resize, .a-hdr-plus, .a-col-rename-input') || !sheet) return;
   const c = Number(th.dataset.colHdr);
   const maxR = Math.max(0, (sheet.rowCount || 25) - 1);
   const hasCtrl = Boolean(e.ctrlKey || e.metaKey);
   if (hasCtrl && !e.shiftKey) {
    host.extraSelections = [...(host.extraSelections || []), {anchor: {...host.selAnchor}, focus: {...host.selFocus}}];
    host.selAnchor = {col: c, row: 0};
    host.selFocus = {col: c, row: maxR};
    host.activeCell = {col: c, row: 0};
   } else if (e.shiftKey) {
    if (!hasCtrl) host.extraSelections = [];
    host.selAnchor = {col: host.selAnchor.col, row: 0};
    host.selFocus = {col: c, row: maxR};
   } else {
    host.extraSelections = [];
    host.selAnchor = {col: c, row: 0};
    host.selFocus = {col: c, row: maxR};
    host.activeCell = {col: c, row: 0};
   }
   host.broadcastCursor();
   host.updateSelectionVisuals();
  });
  th.addEventListener('dblclick', e => {
   if (e.target.closest?.('.a-col-resize, .a-hdr-plus, .a-col-rename-input') || !sheet) return;
   e.preventDefault();
   if (typeof th.getBoundingClientRect === 'function' && Number(e.clientX) > 0) {
    const rect = th.getBoundingClientRect();
    const prevHdr = th.previousElementSibling?.dataset?.colHdr;
    if (rect.width > 0 && e.clientX - rect.left <= 4 && prevHdr !== undefined) {
     host.autoFitColumnWidth(Number(prevHdr));
     return;
    }
   }
   host.startColumnRename(Number(th.dataset.colHdr));
  });
  th.addEventListener('contextmenu', e => sheet && openColHeaderContextMenu(host, sheet, Number(th.dataset.colHdr), e));
 });

 s.querySelectorAll('[data-row-hdr]').forEach(th => {
  th.addEventListener('click', e => {
   if (e.target.closest?.('.a-hdr-plus, .a-row-resize') || !sheet) return;
   const r = Number(th.dataset.rowHdr);
   const maxC = Math.max(0, (sheet.colCount || 10) - 1);
   const hasCtrl = Boolean(e.ctrlKey || e.metaKey);
   if (hasCtrl && !e.shiftKey) {
    host.extraSelections = [...(host.extraSelections || []), {anchor: {...host.selAnchor}, focus: {...host.selFocus}}];
    host.selAnchor = {col: 0, row: r};
    host.selFocus = {col: maxC, row: r};
    host.activeCell = {col: 0, row: r};
   } else if (e.shiftKey) {
    if (!hasCtrl) host.extraSelections = [];
    host.selAnchor = {col: 0, row: host.selAnchor.row};
    host.selFocus = {col: maxC, row: r};
   } else {
    host.extraSelections = [];
    host.selAnchor = {col: 0, row: r};
    host.selFocus = {col: maxC, row: r};
    host.activeCell = {col: 0, row: r};
   }
   host.broadcastCursor();
   host.updateSelectionVisuals();
  });
  th.addEventListener('contextmenu', e => sheet && openRowHeaderContextMenu(host, sheet, Number(th.dataset.rowHdr), e));
 });

 s.querySelectorAll('[data-freeze-drag]').forEach(handle => {
  handle.addEventListener('pointerdown', e => {
   if (!sheet || e.button !== 0 || !host.canMutateDoc()) {
    if (host.isTimeTraveling()) host.showTimeTravelReadOnlyToast();
    return;
   }
   e.preventDefault();
   e.stopPropagation();
   const axis = handle.dataset.freezeDrag === 'col' ? 'col' : 'row';
   const scale = host.gridZoom || 1;
   const colCnt = sheet.colCount || 10;
   const rowCnt = sheet.rowCount || 25;
   const cWidths = Array.from({length: colCnt}, (_, c) => Math.round((sheet.columns?.[String(c)]?.width || 130) * scale));
   const cLeft = [Math.round(44 * scale)];
   for (let c = 0; c < colCnt; c++) cLeft.push(cLeft[c] + cWidths[c]);
   const rHeights = Array.from({length: rowCnt}, (_, r) => Math.round((sheet.rowHeights?.[String(r)] || 29) * scale));
   const rTop = [Math.round(28 * scale)];
   for (let r = 0; r < rowCnt; r++) rTop.push(rTop[r] + rHeights[r]);
   handle.classList.add('is-dragging');
   host.dragFreeze = {
    axis,
    target: axis === 'row' ? sheet.frozenRows || 0 : sheet.frozenCols || 0,
    colLeft: cLeft,
    rowTop: rTop
   };
   host.updateFreezeDragGuide(e);
  });
 });

 s.querySelectorAll('[data-col-resize]').forEach(handle => {
  handle.addEventListener('dblclick', e => {
   e.preventDefault();
   e.stopPropagation();
   host.autoFitColumnWidth(Number(handle.dataset.colResize));
  });
  handle.addEventListener('pointerdown', e => {
   if (typeof e.button === 'number' && e.button !== 0) return;
   e.preventDefault();
   e.stopPropagation();
   if (!sheet || !host.canMutateDoc()) {
    if (host.isTimeTraveling()) host.showTimeTravelReadOnlyToast();
    return;
   }
   const col = Number(handle.dataset.colResize);
   const scale = host.gridZoom || 1;
   const startX = e.clientX;
   const startW = sheet.columns?.[String(col)]?.width || 130;
   const th = s.querySelector(`[data-col-hdr="${col}"]`);
   const colSpec = s.querySelector(`col[data-col-spec="${col}"]`);
   const tableEl = s.querySelector('.a-table');
   const startTableW = tableEl ? parseFloat(tableEl.style.width) || tableEl.offsetWidth || 0 : 0;
   const startScaledW = Math.round(startW * scale);
   let lastW = startW;
   let dragging = false;
   const onMove = mv => {
    const dx = mv.clientX - startX;
    if (!dragging) {
     if (Math.abs(dx) < 4) return;
     dragging = true;
    }
    lastW = Math.max(36, Math.min(800, Math.round(startW + dx / scale)));
    const scaledW = Math.round(lastW * scale);
    if (colSpec) colSpec.style.width = `${scaledW}px`;
    if (th) {
     th.style.width = `${scaledW}px`;
     th.style.minWidth = `${scaledW}px`;
     th.style.maxWidth = `${scaledW}px`;
    }
    if (tableEl && startTableW > 0) tableEl.style.width = `${Math.max(200, startTableW - startScaledW + scaledW)}px`;
   };
   const cleanup = () => {
    globalThis.removeEventListener('pointermove', onMove);
    globalThis.removeEventListener('pointerup', onUp);
    globalThis.removeEventListener('pointercancel', cleanup);
   };
   const onUp = () => {
    cleanup();
    if (!dragging || lastW === startW) return;
    const targetCols = resolveTargetColumnsForResize(host, sheet, col);
    if (!targetCols.length) return;
    if (targetCols.length > 1) {
     host.sendOp({
      type: 'col:update',
      sheetId: sheet.id,
      cols: targetCols,
      patch: {width: lastW}
     });
    } else {
     host.sendOp({
      type: 'col:update',
      sheetId: sheet.id,
      col: targetCols[0],
      patch: {width: lastW}
     });
    }
   };
   globalThis.addEventListener('pointermove', onMove);
   globalThis.addEventListener('pointerup', onUp);
   globalThis.addEventListener('pointercancel', cleanup);
  });
 });

 s.querySelectorAll('[data-row-resize]').forEach(handle => {
  handle.addEventListener('dblclick', e => {
   e.preventDefault();
   e.stopPropagation();
   host.autoFitRowHeight(Number(handle.dataset.rowResize));
  });
  handle.addEventListener('pointerdown', e => {
   e.preventDefault();
   e.stopPropagation();
   if (!sheet || !host.canMutateDoc()) {
    if (host.isTimeTraveling()) host.showTimeTravelReadOnlyToast();
    return;
   }
   const row = Number(handle.dataset.rowResize);
   const scale = host.gridZoom || 1;
   const startY = e.clientY;
   const startH = sheet.rowHeights?.[String(row)] || 29;
   const tr = handle.closest('tr.a-row');
   const rowHdr = handle.closest('.a-row-hdr');
   const rowCells = tr ? [...tr.querySelectorAll('.a-cell')] : [];
   let lastH = startH;
   const onMove = mv => {
    lastH = Math.max(24, Math.min(360, Math.round(startH + (mv.clientY - startY) / scale)));
    const scaledH = Math.round(lastH * scale);
    if (tr) {
     tr.style.height = `${scaledH}px`;
     tr.classList.toggle('is-tall-row', lastH > 36);
    }
    if (rowHdr) rowHdr.style.height = `${scaledH}px`;
    for (const td of rowCells) td.style.height = `${scaledH}px`;
   };
   const onUp = () => {
    globalThis.removeEventListener('pointermove', onMove);
    globalThis.removeEventListener('pointerup', onUp);
    if (lastH === startH) return;
    const bounds = host.selectionBounds();
    if (bounds.r2 > bounds.r1 && row >= bounds.r1 && row <= bounds.r2) {
     const rows = Array.from({length: bounds.r2 - bounds.r1 + 1}, (_, i) => bounds.r1 + i);
     host.sendOp({
      type: 'row:update',
      sheetId: sheet.id,
      rows,
      patch: {height: lastH}
     });
    } else {
     host.sendOp({
      type: 'row:update',
      sheetId: sheet.id,
      row,
      patch: {height: lastH}
     });
    }
   };
   globalThis.addEventListener('pointermove', onMove);
   globalThis.addEventListener('pointerup', onUp);
  });
 });

 s.querySelector('.a-fill-handle')?.addEventListener('pointerdown', e => {
  e.preventDefault();
  e.stopPropagation();
  host.isDraggingFill = true;
  const {c2, r2} = host.selectionBounds();
  host.fillEnd = {col: c2, row: r2};
 });

 s.querySelectorAll('[data-sheet-rename]').forEach(inp => {
  const sid = inp.dataset.sheetRename;
  inp.addEventListener('pointerdown', e => e.stopPropagation());
  inp.addEventListener('click', e => e.stopPropagation());
  inp.addEventListener('dblclick', e => e.stopPropagation());
  inp.addEventListener('keydown', e => {
   e.stopPropagation();
   if (e.key === 'Enter') {
    e.preventDefault();
    if (host.isTimeTraveling()) {
     host.showTimeTravelReadOnlyToast();
     if (fxInp) fxInp.value = sheet?.cells?.[cellKey(host.activeCell.col, host.activeCell.row)]?.raw ?? '';
     host.shell?.focus({preventScroll: true});
     return;
    }
    host.commitSheetTabRename(sid, inp.value);
   } else if (e.key === 'Escape') {
    e.preventDefault();
    host.cancelSheetTabRename();
   }
  });
  inp.addEventListener('blur', () => {
   if (!host._suppressTabRenameBlur) host.commitSheetTabRename(sid, inp.value);
  });
 });

 s.querySelectorAll('[data-sheet-tab]').forEach(btn => {
  const sid = btn.dataset.sheetTab;
  btn.addEventListener('click', e => {
   if (e.target.closest?.('[data-close-sheet], .a-tab-rename-input')) return;
   if (host.editingSheetTabId && host.editingSheetTabId !== sid) host.editingSheetTabId = null;
   if (host.editingChartRangeId) host.editingChartRangeId = null;
   host.selectedChartId = null;
   if (host.isTimeTraveling() && host.timelinePreviewDoc?.sheets?.[sid]) {
    host.clearFxDirtyState?.();
    host.timelineSheetId = sid;
    host.timelinePreviewDoc = {
     ...host.timelinePreviewDoc,
     activeSheetId: sid
    };
    host._evalDocRef = null;
    host.render();
    return;
   }
   host.sendOp({type: 'sheet:setActive', sheetId: sid}, {recordUndo: false});
  });
  btn.addEventListener('dblclick', e => {
   if (e.target.closest?.('[data-close-sheet], .a-tab-rename-input')) return;
   e.preventDefault();
   e.stopPropagation();
   host.startSheetTabRename(sid);
  });
  btn.addEventListener('contextmenu', e => openSheetTabContextMenu(host, sid, e));
 });

 s.querySelectorAll('[data-grid-zoom]').forEach(btn => btn.addEventListener('click', () => host.setGridZoom(btn.dataset.gridZoom)));
 s.querySelectorAll('[data-close-sheet]').forEach(btn => {
  btn.addEventListener('click', e => {
   e.stopPropagation();
   host.sendOp({type: 'sheet:delete', sheetId: btn.dataset.closeSheet}, {recordUndo: false});
  });
 });
 s.querySelector('[data-action="add-sheet"]')?.addEventListener('click', () => host.sendOp({type: 'sheet:add'}, {recordUndo: false}));
}
