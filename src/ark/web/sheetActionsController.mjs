// Blad-, cell- och formateringsåtgärder (rensa, stil, rubriknamn, zoom, sammanslagning, autoanpassning, KPI, live-källa).

import {saveViewState} from '../../suite/tokens.mjs';
import {toolShortName} from '../../suite/tokens.mjs';
import {cellKey, colIndexToLabel, parseCellKey} from '../formula.mjs';
import {computeAutoFitColumnWidth, expandBoundsForMerges} from '../merges.mjs';
import {analyzeMergeSelection, computeMergedCellRaw} from '../mergeStrategies.mjs';
import {canEditArk} from '../model.mjs';
import {findTableAtCell, parseTableBounds} from '../tables.mjs';
import {normalizeViewLayers} from '../viewLayers.mjs';

const safeStr = v => (v === null || v === undefined ? '' : String(v));

export function clearSelectedCells(host) {
 const sheet = host.activeSheet();
 if (!sheet || !host.canMutateDoc()) {
  if (host.isTimeTraveling()) host.showTimeTravelReadOnlyToast();
  return;
 }
 const changes = host.selectedKeys().map(key => ({
  key,
  raw: '',
  ...(sheet.cells?.[key]?.liveRef ? {liveRef: null} : {})
 }));
 if (changes.length) host.sendOp({type: 'cell:batch', sheetId: sheet.id, changes});
}

export function toggleStyleSelection(host, prop = 'bold') {
 const sheet = host.activeSheet();
 if (!sheet || !canEditArk(host.doc, host.me)) return;
 const keys = host.selectedKeys();
 const validProp = prop === 'italic' || prop === 'underline' || prop === 'strike' ? prop : 'bold';
 const nextVal = !sheet.cells?.[host.activeCellKey()]?.[validProp];
 if (
  !host.sendOp(
   {
    type: 'cell:style',
    sheetId: sheet.id,
    keys,
    patch: {[validProp]: nextVal}
   },
   {skipRender: true}
  )
 )
  return;
 patchStyleInDom(host, keys, validProp, nextVal);
}

export function patchStyleInDom(host, keys, prop, nextVal) {
 if (!host.shell) return;
 const keySet = new Set(keys);
 const clsMap = {
  bold: 'is-bold',
  italic: 'is-italic',
  underline: 'is-underline',
  strike: 'is-strike'
 };
 const cls = clsMap[prop] || 'is-bold';
 for (const td of host.shell.querySelectorAll('.a-cell[data-key]')) {
  if (keySet.has(td.dataset.key)) td.classList.toggle(cls, Boolean(nextVal));
 }
 if (prop === 'bold') host.shell.querySelector('[data-action="bold"]')?.classList.toggle('on', Boolean(nextVal));
 const undoBtn = host.shell.querySelector('[data-action="undo"]');
 if (undoBtn) undoBtn.disabled = !host.history?.canUndo();
 const redoBtn = host.shell.querySelector('[data-action="redo"]');
 if (redoBtn) redoBtn.disabled = !host.history?.canRedo();
}

export function startColumnRename(host, colIdx) {
 const sheet = host.activeSheet();
 if (!sheet || !host.canMutateDoc()) {
  if (host.isTimeTraveling()) host.showTimeTravelReadOnlyToast();
  return;
 }
 host.editingKey = null;
 host.editingDraft = '';
 host.editingColHeader = colIdx;
 host.render();
 requestAnimationFrame(() => {
  const inp = host.shell?.querySelector(`.a-col-rename-input[data-col-rename="${colIdx}"]`);
  inp?.focus?.();
  inp?.select?.();
 });
}

export function commitColumnRename(host, colIdx, rawVal) {
 if (host.editingColHeader !== colIdx) return;
 const sheet = host.activeSheet();
 host.editingColHeader = null;
 const lbl = colIndexToLabel(colIdx);
 const nextTitle = safeStr(rawVal).trim().slice(0, 60) || lbl;
 const prevTitle = safeStr(sheet?.columns?.[String(colIdx)]?.title || lbl).trim() || lbl;
 if (sheet && nextTitle !== prevTitle)
  host.sendOp({
   type: 'col:update',
   sheetId: sheet.id,
   col: colIdx,
   patch: {title: nextTitle}
  });
 else host.render();
 host.shell?.focus({preventScroll: true});
}

export function cancelColumnRename(host) {
 if (host.editingColHeader === null) return;
 host._suppressColRenameBlur = true;
 host.editingColHeader = null;
 host.render();
 host._suppressColRenameBlur = false;
 host.shell?.focus({preventScroll: true});
}

export function startSheetTabRename(host, sheetId) {
 if (!host.doc?.sheets?.[sheetId] || !host.canMutateDoc()) {
  if (host.isTimeTraveling()) host.showTimeTravelReadOnlyToast();
  return;
 }
 host.editingKey = null;
 host.editingDraft = '';
 host.editingColHeader = null;
 host.editingSheetTabId = sheetId;
 host.render();
 requestAnimationFrame(() => {
  const inp = host.shell?.querySelector(`.a-tab-rename-input[data-sheet-rename="${sheetId}"]`);
  inp?.focus?.();
  inp?.select?.();
 });
}

export function commitSheetTabRename(host, sheetId, rawVal) {
 if (host.editingSheetTabId !== sheetId) return;
 host.editingSheetTabId = null;
 const curName = safeStr(host.doc?.sheets?.[sheetId]?.name).trim();
 const nextName = safeStr(rawVal).trim().slice(0, 40);
 if (nextName && nextName !== curName) host.sendOp({type: 'sheet:rename', sheetId, name: nextName}, {recordUndo: false});
 else host.render();
 host.shell?.focus({preventScroll: true});
}

export function cancelSheetTabRename(host) {
 if (host.editingSheetTabId === null) return;
 host._suppressTabRenameBlur = true;
 host.editingSheetTabId = null;
 host.render();
 host._suppressTabRenameBlur = false;
 host.shell?.focus({preventScroll: true});
}

export function setGridZoom(host, nextZoomOrDir) {
 const steps = [0.85, 1, 1.15, 1.3, 1.5];
 const cur = host.gridZoom || 1;
 let next = cur;
 if (nextZoomOrDir === 'in') next = steps.find(z => z > cur + 0.01) ?? steps[steps.length - 1];
 else if (nextZoomOrDir === 'out') next = [...steps].reverse().find(z => z < cur - 0.01) ?? steps[0];
 else if (nextZoomOrDir === 'reset') next = 1;
 else {
  const parsed = Number(nextZoomOrDir);
  if (Number.isFinite(parsed)) next = Math.max(0.85, Math.min(1.5, Math.round(parsed * 100) / 100));
 }
 if (Math.abs(next - cur) < 0.005) return;
 host.gridZoom = next;
 if (host.roomId && host.doc)
  saveViewState(host.roomId, {
   activeSheetId: host.doc.activeSheetId,
   gridZoom: host.gridZoom
  });
 host.render();
}

export function measureGridTextPx(host, text, bold = false) {
 if (!host._measureCtx && typeof document !== 'undefined') {
  host._measureCtx = document.createElement('canvas').getContext?.('2d') || null;
 }
 if (host._measureCtx) {
  host._measureCtx.font = `${bold ? '700 ' : ''}13px system-ui, -apple-system, Segoe UI, sans-serif`;
  return host._measureCtx.measureText(safeStr(text)).width;
 }
 return null;
}

export function selectionHasMerge(host, sheet = host.activeSheet()) {
 if (!sheet?.merges?.length) return false;
 const b = host.selectionBounds();
 return sheet.merges.some(m => m && m.c1 <= b.c2 && m.c2 >= b.c1 && m.r1 <= b.r2 && m.r2 >= b.r1);
}

export function mergeSelectedCells(host, {strategy = null, separator = undefined, anchor = 'toolbar'} = {}) {
 const sheet = host.activeSheet();
 if (!sheet || !canEditArk(host.doc, host.me)) return false;
 const bounds = expandBoundsForMerges(sheet.merges, host.selectionBounds());
 if (!bounds || (bounds.c1 === bounds.c2 && bounds.r1 === bounds.r2)) {
  host.showToast('Markera minst två celler för att slå ihop');
  return false;
 }
 const evalCells = host.evaluatedSheet(sheet.id).cells || {};
 if (!strategy && analyzeMergeSelection(sheet, bounds, evalCells).hasChoice) {
  const next = !(host.mergePopOpen && host.mergePopAnchor === anchor);
  host.closeAllPopovers();
  host.mergePopOpen = next;
  host.mergePopAnchor = anchor;
  host.render();
  return true;
 }
 const effStrategy = strategy || 'smart';
 const mergedRaw = computeMergedCellRaw(sheet, bounds, {
  strategy: effStrategy,
  separator,
  evalCells
 });
 host.mergePopOpen = false;
 const ok = host.sendOp({
  type: 'cell:merge',
  sheetId: sheet.id,
  ...bounds,
  strategy: effStrategy,
  ...(separator !== undefined ? {separator} : {}),
  mergedRaw
 });
 if (ok) {
  host.setSelection(bounds.c1, bounds.r1, false);
  const rangeRef = `${cellKey(bounds.c1, bounds.r1)}:${cellKey(bounds.c2, bounds.r2)}`;
  host.showToast(`Slog ihop ${rangeRef}${mergedRaw ? ` → ${mergedRaw.replace(/\n/g, ' ↵ ').slice(0, 42)}` : ''} (Ctrl+Z ångrar)`);
 }
 return ok;
}

export function unmergeSelectedCells(host) {
 const sheet = host.activeSheet();
 if (!sheet || !canEditArk(host.doc, host.me)) return false;
 const ok = host.sendOp({
  type: 'cell:unmerge',
  sheetId: sheet.id,
  ...host.selectionBounds()
 });
 if (ok) host.showToast('Delade upp sammanslagna celler (Ctrl+Z ångrar)');
 return ok;
}

export function openCellHistoryModal(host, key = host.activeCellKey()) {
 const parsed = parseCellKey(key);
 host.cellHistoryKey = parsed ? parsed.key : host.activeCellKey();
 host.closeAllPopovers();
 host.modalKind = 'cell-history';
 host.render();
}

export function autoFitColumnWidth(host, colIdx) {
 const sheet = host.activeSheet();
 if (!sheet || !canEditArk(host.doc, host.me)) return;
 const width = computeAutoFitColumnWidth(sheet, host.evaluatedSheet(sheet.id).cells || {}, colIdx, {
  measureText: (txt, bold) => measureGridTextPx(host, txt, bold),
  isTableHeaderRow: r => {
   const tbl = findTableAtCell(sheet, colIdx, r);
   const tb = tbl ? parseTableBounds(tbl, sheet.name) : null;
   return Boolean(tb && r === tb.r1);
  }
 });
 host.sendOp({
  type: 'col:update',
  sheetId: sheet.id,
  col: colIdx,
  patch: {width}
 });
}

export function autoFitRowHeight(host, rowIdx) {
 const sheet = host.activeSheet();
 if (!sheet || !canEditArk(host.doc, host.me)) return;
 const evalCells = host.evaluatedSheet(sheet.id).cells || {};
 const colCount = sheet.colCount || 10;
 let maxLines = 1;
 for (let c = 0; c < colCount; c++) {
  const k = cellKey(c, rowIdx);
  const txt = safeStr(evalCells[k]?.display ?? sheet.cells?.[k]?.raw);
  if (!txt) continue;
  const charsPerLine = Math.max(8, Math.floor(((sheet.columns?.[String(c)]?.width || 130) - 16) / 7.5));
  let linesForCell = 0;
  for (const seg of txt.split('\n')) linesForCell += Math.max(1, Math.ceil(seg.length / charsPerLine));
  if (linesForCell > maxLines) maxLines = linesForCell;
 }
 const nextHeight = maxLines <= 1 ? 29 : Math.max(38, Math.min(280, maxLines * 20 + 12));
 host.sendOp({
  type: 'row:update',
  sheetId: sheet.id,
  row: rowIdx,
  patch: {height: nextHeight === 29 ? null : nextHeight}
 });
}

export function toggleKpiActiveCell(host) {
 const sheet = host.activeSheet();
 if (!sheet || !canEditArk(host.doc, host.me)) return;
 const key = host.activeCellKey();
 const cur = sheet.cells?.[key];
 const nextKpi = !cur?.kpi;
 const colHdr = sheet.cells?.[cellKey(host.activeCell.col, 0)]?.raw || sheet.columns?.[String(host.activeCell.col)]?.title || '';
 const rowLbl = sheet.cells?.[cellKey(0, host.activeCell.row)]?.raw || '';
 const autoLabel = [rowLbl, colHdr].filter(Boolean).join(' · ') || `${sheet.name} ${key}`;
 host.sendOp({
  type: 'cell:set',
  sheetId: sheet.id,
  key,
  kpi: nextKpi,
  ...(nextKpi ? {kpiLabel: cur?.kpiLabel || autoLabel} : {})
 });
 host.showToast(nextKpi ? `KPI-cell markerad (${key})` : 'KPI-markering borttagen');
}

export function openLiveSourceForCell(host, key) {
 const lr = host.activeSheet()?.cells?.[key]?.liveRef;
 if (!lr?.sourceRoomId) return false;
 host.dispatchEvent(
  new CustomEvent('studio-open-room', {
   bubbles: true,
   composed: true,
   cancelable: true,
   detail: {
    roomId: lr.sourceRoomId,
    tool: lr.sourceTool || 'notes',
    label: lr.sourceTitle || ''
   }
  })
 );
 if (!host.inStudio) host.showToast(`Live-källa: ${toolShortName(lr.sourceTool) || lr.sourceTool || 'Källa'}${lr.sourceTitle ? ` · ${lr.sourceTitle}` : ''}`);
 return true;
}

export function unlinkLiveCell(host, key) {
 const sheet = host.activeSheet();
 if (!sheet || !sheet.cells?.[key]?.liveRef || !canEditArk(host.doc, host.me)) return false;
 host.sendOp({type: 'cell:set', sheetId: sheet.id, key, liveRef: null});
 host.showToast(`Live-länk bortkopplad — ${key} är nu statisk`);
 return true;
}

export function updateViewLayers(host, patchOrLayers, {toast = ''} = {}) {
 const next = normalizeViewLayers(
  typeof patchOrLayers === 'object' && patchOrLayers ? {...normalizeViewLayers(host.viewLayers), ...patchOrLayers} : host.viewLayers
 );
 host.viewLayers = next;
 saveViewState('ark:viewLayers', next);
 if (toast) host.showToast(toast);
 host.render();
}
