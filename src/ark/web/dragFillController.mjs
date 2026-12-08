// Drag-fyllning, frysning med draglist, värdefrysning och global pekaruppföljning för Concept | Ark.

import {flashCopiedElement} from '../../suite/clipboardHistory.mjs';
import {cellKey, evaluateWorkbook, parseNumericInput, shiftFormulaReferences} from '../formula.mjs';
import {canEditArk} from '../model.mjs';
import {inferSeries1D} from '../patterns.mjs';
import {smartResolveClickRange} from './chartRangePicker.mjs';

/** Fryser markerade formelceller till fasta beräknade värden. */
export function freezeSelectionToValues(host) {
 const sheet = host.activeSheet();
 if (!sheet || !canEditArk(host.doc, host.me)) return 0;
 const evalCells = host.lastEvalCells || evaluateWorkbook(host.workingDoc()).sheets?.[sheet.id]?.cells || {};
 const changes = [];
 for (const k of host.selectedKeys()) {
  const cell = sheet.cells?.[k];
  if (!cell || !String(cell.raw || '').startsWith('=')) continue;
  const rec = evalCells[k];
  if (!rec || rec.error) continue;
  changes.push({
   key: k,
   raw: rec.value === null || rec.value === undefined ? rec.display : String(rec.value)
  });
 }
 if (!changes.length) {
  host.showToast('Inga giltiga formler i markeringen att frysa.');
  return 0;
 }
 host.sendOp({type: 'cell:batch', sheetId: sheet.id, changes});
 host.showToast(`Frös ${changes.length} ${changes.length === 1 ? 'cell' : 'celler'} till fasta värden (Ctrl+Z ångrar)`);
 return changes.length;
}

/** Upprepar markerade cellers värden utan automatisk uppräkning. */
export function applyRepeatSameValues(host, {count = 5} = {}) {
 const sheet = host.activeSheet();
 if (!sheet || !canEditArk(host.doc, host.me)) return false;
 const {c1, c2, r1, r2} = host.selectionBounds();
 const evalCells = host.lastEvalCells || evaluateWorkbook(host.workingDoc()).sheets?.[sheet.id]?.cells || {};
 const horizontal = r1 === r2 && c2 > c1;
 const changes = [];
 const stepCount = Math.max(1, Math.min(200, Number(count) || 5));
 const sameOf = srcKey => {
  const srcRaw = sheet.cells?.[srcKey]?.raw ?? '';
  const rec = evalCells[srcKey];
  return srcRaw.startsWith('=') ? (rec?.value !== undefined && rec?.value !== null ? String(rec.value) : rec?.display || '') : srcRaw;
 };
 if (horizontal) {
  const span = c2 - c1 + 1;
  for (let i = 1; i <= stepCount; i++) {
   const srcCol = c1 + ((i - 1) % span);
   changes.push({
    key: cellKey(c2 + i, r1),
    raw: sameOf(cellKey(srcCol, r1))
   });
  }
 } else {
  const span = r2 - r1 + 1;
  for (let i = 1; i <= stepCount; i++) {
   const srcRow = r1 + ((i - 1) % span);
   for (let c = c1; c <= c2; c++) {
    changes.push({
     key: cellKey(c, r2 + i),
     raw: sameOf(cellKey(c, srcRow))
    });
   }
  }
 }
 if (!changes.length) return false;
 host.sendOp({type: 'cell:batch', sheetId: sheet.id, changes});
 host.showToast(`Kopierade samma värde till ${changes.length} celler (Ctrl+Z ångrar)`);
 return true;
}

/** Växlar senaste dragfyllningen mellan serie och upprepat samma värde. */
export function flipLastFillDragToRepeat(host) {
 const lf = host.lastFillDrag;
 if (!lf || !canEditArk(host.doc, host.me)) return false;
 const nextMode = lf.mode === 'repeat' ? 'series' : 'repeat';
 const changes = nextMode === 'repeat' ? lf.repeatChanges : lf.seriesChanges;
 if (!changes?.length) return false;
 host.lastFillDrag = {...lf, mode: nextMode};
 host.sendOp({type: 'cell:batch', sheetId: lf.sheetId, changes});
 host.showToast(nextMode === 'repeat' ? `Kopierade samma värde (${changes.length} celler)` : `Växlade till serie (${changes.length} celler)`, {
  label: nextMode === 'repeat' ? 'Fortsätt som serie' : 'Kopiera samma värde',
  act: 'fill-repeat-same'
 });
 return true;
}

/** Utför fyllning nedåt eller åt höger när användaren släpper fyllhandtaget. */
export function applyFillDrag(host) {
 const sheet = host.activeSheet();
 if (!sheet || !host.fillEnd || !canEditArk(host.doc, host.me)) return;
 const {c1, c2, r1, r2} = host.selectionBounds();
 const fc = host.fillEnd.col;
 const fr = host.fillEnd.row;
 const evalCells = host.lastEvalCells || evaluateWorkbook(host.workingDoc()).sheets?.[sheet.id]?.cells || {};
 const sameValueOf = (col, row) => {
  const k = cellKey(col, row);
  const raw = sheet.cells?.[k]?.raw ?? '';
  if (!raw.startsWith('=')) return raw;
  const rec = evalCells[k];
  return rec?.value !== undefined && rec?.value !== null ? String(rec.value) : rec?.display || '';
 };
 const changes = [];
 const repeatChanges = [];

 if (fr > r2) {
  const colPlans = new Map();
  for (let c = c1; c <= c2; c++) {
   if (r2 > r1) {
    const colRaws = Array.from({length: r2 - r1 + 1}, (_, i) => sheet.cells?.[cellKey(c, r1 + i)]?.raw ?? '');
    if (colRaws.every(v => v !== '' && !String(v).startsWith('='))) {
     const pat = inferSeries1D(colRaws);
     if (pat && pat.confidence >= 0.85) colPlans.set(c, pat.nextValues(fr - r2));
    }
   }
  }
  for (let r = r2 + 1; r <= fr; r++) {
   const srcRow = r1 + ((r - r1) % (r2 - r1 + 1));
   const dRow = r - srcRow;
   for (let c = c1; c <= c2; c++) {
    const tgtKey = cellKey(c, r);
    repeatChanges.push({key: tgtKey, raw: sameValueOf(c, srcRow)});
    const plan = colPlans.get(c);
    if (plan) {
     changes.push({key: tgtKey, raw: plan[r - r2 - 1]});
     continue;
    }
    const srcRaw = sheet.cells?.[cellKey(c, srcRow)]?.raw ?? '';
    let nextRaw = srcRaw;
    if (srcRaw.startsWith('=')) {
     nextRaw = shiftFormulaReferences(srcRaw, 0, dRow);
    } else if (r2 === r1) {
     const p = parseNumericInput(srcRaw);
     if (p && p.kind === 'number' && r1 > 0) {
      const prevRaw = sheet.cells?.[cellKey(c, srcRow - 1)]?.raw;
      const pPrev = prevRaw !== undefined ? parseNumericInput(prevRaw) : null;
      if (pPrev && pPrev.kind === 'number') {
       const step = p.numeric - pPrev.numeric;
       nextRaw = String(p.numeric + step * (r - r2));
      }
     }
    }
    changes.push({key: tgtKey, raw: nextRaw});
   }
  }
 } else if (fc > c2) {
  const rowPlans = new Map();
  for (let r = r1; r <= r2; r++) {
   if (c2 > c1) {
    const rowRaws = Array.from({length: c2 - c1 + 1}, (_, i) => sheet.cells?.[cellKey(c1 + i, r)]?.raw ?? '');
    if (rowRaws.every(v => v !== '' && !String(v).startsWith('='))) {
     const pat = inferSeries1D(rowRaws);
     if (pat && pat.confidence >= 0.85) rowPlans.set(r, pat.nextValues(fc - c2));
    }
   }
  }
  for (let c = c2 + 1; c <= fc; c++) {
   const srcCol = c1 + ((c - c1) % (c2 - c1 + 1));
   const dCol = c - srcCol;
   for (let r = r1; r <= r2; r++) {
    const tgtKey = cellKey(c, r);
    repeatChanges.push({key: tgtKey, raw: sameValueOf(srcCol, r)});
    const plan = rowPlans.get(r);
    if (plan) {
     changes.push({key: tgtKey, raw: plan[c - c2 - 1]});
     continue;
    }
    const srcRaw = sheet.cells?.[cellKey(srcCol, r)]?.raw ?? '';
    const nextRaw = srcRaw.startsWith('=') ? shiftFormulaReferences(srcRaw, dCol, 0) : srcRaw;
    changes.push({key: tgtKey, raw: nextRaw});
   }
  }
 }

 if (changes.length) {
  host.sendOp({type: 'cell:batch', sheetId: sheet.id, changes});
  host.selFocus = {col: Math.max(c2, fc), row: Math.max(r2, fr)};
  host.updateSelectionVisuals();
  const didStep = changes.some((ch, idx) => ch.raw !== repeatChanges[idx]?.raw);
  if (didStep) {
   host.lastFillDrag = {
    sheetId: sheet.id,
    seriesChanges: changes,
    repeatChanges,
    mode: 'series'
   };
   host.showToast(`Fyllde ${changes.length} celler i serie`, {
    label: 'Kopiera samma värde',
    act: 'fill-repeat-same'
   });
  }
 }
}

export function clearFreezeDragGuide(host) {
 host.shell?.querySelectorAll('.a-freeze-guide-h, .a-freeze-guide-v, .a-freeze-drag-pill').forEach(el => el.remove());
 host.shell?.querySelectorAll('.is-dragging').forEach(el => el.classList.remove('is-dragging'));
}

export function updateFreezeDragGuide(host, e) {
 if (!host.dragFreeze || !host.shell) return;
 const wrap = host.shell.querySelector('.a-grid-wrap');
 const table = host.shell.querySelector('.a-table');
 if (!wrap || !table) return;
 const tRect = table.getBoundingClientRect();
 clearFreezeDragGuide(host);

 const pill = document.createElement('div');
 pill.className = 'a-freeze-drag-pill';
 pill.style.left = `${Math.round(e.clientX + 12)}px`;
 pill.style.top = `${Math.round(e.clientY + 12)}px`;

 if (host.dragFreeze.axis === 'row') {
  const relY = e.clientY - tRect.top;
  const stops = host.dragFreeze.rowTop || [28];
  const maxRows = Math.min(10, stops.length - 1);
  let targetRows = 0;
  let bestDist = Infinity;
  for (let i = 0; i <= maxRows; i++) {
   const d = Math.abs(relY - stops[i]);
   if (d < bestDist) {
    bestDist = d;
    targetRows = i;
   }
  }
  host.dragFreeze.target = targetRows;
  const guide = document.createElement('div');
  guide.className = 'a-freeze-guide-h';
  guide.style.top = `${stops[targetRows]}px`;
  wrap.append(guide);
  pill.textContent = targetRows > 0 ? `Frys ${targetRows} ${targetRows === 1 ? 'rad' : 'rader'}` : 'Lås upp frysta rader';
 } else {
  const relX = e.clientX - tRect.left;
  const stops = host.dragFreeze.colLeft || [44];
  const maxCols = Math.min(5, stops.length - 1);
  let bestIdx = 0;
  let bestDist = Infinity;
  for (let i = 0; i <= maxCols; i++) {
   const d = Math.abs(relX - stops[i]);
   if (d < bestDist) {
    bestDist = d;
    bestIdx = i;
   }
  }
  host.dragFreeze.target = bestIdx;
  const guide = document.createElement('div');
  guide.className = 'a-freeze-guide-v';
  guide.style.left = `${stops[bestIdx]}px`;
  wrap.append(guide);
  pill.textContent = bestIdx > 0 ? `Frys ${bestIdx} ${bestIdx === 1 ? 'kolumn' : 'kolumner'}` : 'Lås upp frysta kolumner';
 }
 host.shell.append(pill);
}

export function resetTransientDragState(host) {
 host.cancelCellScrub?.();
 host.isDraggingSel = false;
 host.isDraggingFill = false;
 host.isDraggingPointRef = false;
 host.isPickingChartRange = false;
 host.chartPickAnchor = null;
 host.chartPickFocus = null;
 host.chartDrag = null;
 host.chartResize = null;
 host.fillEnd = null;
 host.dragFreeze = null;
 clearFreezeDragGuide(host);
 host._suppressEditorBlurCommit = false;
 host._suppressFxBlurCommit = false;
 host._fxFocusedBeforeExpand = false;
 host._heldArrowKeys.clear();
 host._altTapClean = false;
 host.clearXrayHold();
}

export function handleGlobalPointerMove(host, e) {
 if (host._scrubState) {
  host.updateCellScrub?.(e);
  return;
 }
 if (host.dragFreeze) {
  updateFreezeDragGuide(host, e);
  return;
 }
 if (host.chartDrag) {
  const d = host.chartDrag;
  const nextX = Math.max(0, Math.round(d.origLeft + (e.clientX - d.startX)));
  const nextY = Math.max(0, Math.round(d.origTop + (e.clientY - d.startY)));
  d.lastX = nextX;
  d.lastY = nextY;
  d.el.style.left = `${nextX}px`;
  d.el.style.top = `${nextY}px`;
  return;
 }
 if (host.chartResize) {
  const rsz = host.chartResize;
  const minW = Math.round(260 * rsz.scale);
  const maxW = Math.round(1100 * rsz.scale);
  const minH = Math.round(190 * rsz.scale);
  const maxH = Math.round(760 * rsz.scale);
  const nextW = Math.max(minW, Math.min(maxW, Math.round(rsz.startW + (e.clientX - rsz.startX))));
  const nextH = Math.max(minH, Math.min(maxH, Math.round(rsz.startH + (e.clientY - rsz.startY))));
  rsz.lastW = nextW;
  rsz.lastH = nextH;
  rsz.el.style.width = `${nextW}px`;
  rsz.el.style.height = `${nextH}px`;
  return;
 }
 if (host.isPickingChartRange && host.editingChartRangeId) {
  const path = typeof e.composedPath === 'function' ? e.composedPath() : [e.target];
  const td = path.find(el => el instanceof Element && el.classList?.contains('a-cell'));
  if (!td) return;
  const col = Number(td.dataset.col);
  const row = Number(td.dataset.row);
  if (!Number.isInteger(col) || !Number.isInteger(row)) return;
  host.chartPickFocus = {col, row};
  const anchor = host.chartPickAnchor || {col, row};
  const c1 = Math.min(anchor.col, col);
  const c2 = Math.max(anchor.col, col);
  const r1 = Math.min(anchor.row, row);
  const r2 = Math.max(anchor.row, row);
  host.previewChartRangeLive(host.editingChartRangeId, `${cellKey(c1, r1)}:${cellKey(c2, r2)}`);
  return;
 }
 if (!host.isDraggingSel && !host.isDraggingFill && !host.isDraggingPointRef) return;
 const path = typeof e.composedPath === 'function' ? e.composedPath() : [e.target];
 const td = path.find(el => el instanceof Element && el.classList?.contains('a-cell'));
 if (!td) return;
 const col = Number(td.dataset.col);
 const row = Number(td.dataset.row);
 if (!Number.isInteger(col) || !Number.isInteger(row)) return;
 if (host.isDraggingPointRef) {
  host.insertOrUpdateFormulaRef(col, row, true);
 } else if (host.isDraggingSel) {
  host.selFocus = {col, row};
  host.updateSelectionVisuals();
 } else if (host.isDraggingFill) {
  host.fillEnd = {col, row};
 }
}

export function handleGlobalPointerUp(host) {
 if (host._scrubState) {
  host.finishCellScrub?.();
  return;
 }
 if (host.chartDrag) {
  const d = host.chartDrag;
  host.chartDrag = null;
  d.el?.classList?.remove('is-dragging-chart');
  const sheet = host.activeSheet();
  const ch = sheet?.charts?.[d.chartId];
  if (sheet && ch && (d.lastX !== d.origLeft || d.lastY !== d.origTop)) {
   host.sendOp({
    ...ch,
    type: 'chart:upsert',
    sheetId: sheet.id,
    id: ch.id,
    chartType: ch.type,
    placement: 'overlay',
    x: Math.max(0, Math.round(d.lastX / d.scale)),
    y: Math.max(0, Math.round(d.lastY / d.scale))
   });
  }
 }
 if (host.chartResize) {
  const rsz = host.chartResize;
  host.chartResize = null;
  const sheet = host.activeSheet();
  const ch = sheet?.charts?.[rsz.chartId];
  if (sheet && ch && (rsz.lastW !== rsz.startW || rsz.lastH !== rsz.startH)) {
   host.sendOp({
    ...ch,
    type: 'chart:upsert',
    sheetId: sheet.id,
    id: ch.id,
    chartType: ch.type,
    width: Math.round(rsz.lastW / rsz.scale),
    height: Math.round(rsz.lastH / rsz.scale)
   });
  }
 }
 if (host.isPickingChartRange) {
  host.isPickingChartRange = false;
  const chartId = host.editingChartRangeId;
  const card = chartId ? host.shell?.querySelector(`.a-overlay-chart[data-overlay-chart="${chartId}"]`) : null;
  card?.classList?.remove('is-picking-drag');
  const sheet = host.activeSheet();
  const ch = chartId ? sheet?.charts?.[chartId] : null;
  if (sheet && ch && host.chartPickAnchor && host.chartPickFocus) {
   const c1 = Math.min(host.chartPickAnchor.col, host.chartPickFocus.col);
   const c2 = Math.max(host.chartPickAnchor.col, host.chartPickFocus.col);
   const r1 = Math.min(host.chartPickAnchor.row, host.chartPickFocus.row);
   const r2 = Math.max(host.chartPickAnchor.row, host.chartPickFocus.row);
   const isSingleCell = c1 === c2 && r1 === r2;
   if (host.chartPickMode === 'add') {
    const extra = Array.isArray(ch.extraSeries) ? [...ch.extraSeries] : [];
    if (isSingleCell) {
     const refKey = cellKey(c1, r1);
     const rawRowLbl = c1 > 0 ? (sheet.cells?.[cellKey(c1 - 1, r1)]?.raw ?? sheet.cells?.[cellKey(0, r1)]?.raw) : '';
     const label = String(rawRowLbl || refKey).trim() || refKey;
     extra.push({kind: 'point', cell: refKey, label});
     host.sendOp({
      ...ch,
      type: 'chart:upsert',
      sheetId: sheet.id,
      id: ch.id,
      chartType: ch.type,
      extraSeries: extra
     });
     host.showToast(`Cell ${refKey} tillagd i diagrammet ✓`);
    } else {
     const addRange = `${cellKey(c1, r1)}:${cellKey(c2, r2)}`;
     const hdrRaw = String(sheet.cells?.[cellKey(c1, r1)]?.raw || '').trim();
     extra.push({kind: 'series', range: addRange, label: hdrRaw || addRange});
     host.sendOp({
      ...ch,
      type: 'chart:upsert',
      sheetId: sheet.id,
      id: ch.id,
      chartType: ch.type,
      extraSeries: extra
     });
     host.showToast(`Serie ${addRange} tillagd i diagrammet ✓`);
    }
   } else {
    let nextRange = `${cellKey(c1, r1)}:${cellKey(c2, r2)}`;
    let toastMsg = `Diagrammets urval uppdaterat till ${nextRange} ✓`;
    if (isSingleCell) {
     const evalCells = host.lastEvalCells || evaluateWorkbook(host.workingDoc()).sheets?.[sheet.id]?.cells || {};
     const resolved = smartResolveClickRange(sheet, evalCells, c1, r1);
     if (resolved?.range) {
      nextRange = resolved.range;
      if (resolved.kind === 'table') {
       toastMsg = `Smart tabellurval valt (${nextRange}) ✓`;
      } else if (resolved.kind === 'block') {
       toastMsg = `Smart dataområde valt (${nextRange}) ✓`;
      }
     }
    }
    if (nextRange !== ch.range || ch.labelCol !== null || (Array.isArray(ch.valueCols) && ch.valueCols.length)) {
     host.sendOp({
      ...ch,
      type: 'chart:upsert',
      sheetId: sheet.id,
      id: ch.id,
      chartType: ch.type,
      range: nextRange,
      labelCol: null,
      valueCols: null
     });
     host.showToast(toastMsg);
    }
   }
  }
  host.chartPickAnchor = null;
  host.chartPickFocus = null;
 }
 if (host.dragFreeze) {
  const df = host.dragFreeze;
  host.dragFreeze = null;
  clearFreezeDragGuide(host);
  const sheet = host.activeSheet();
  if (sheet) {
   if (df.axis === 'row' && df.target !== (sheet.frozenRows || 0)) {
    host.sendOp({
     type: 'sheet:setFrozen',
     sheetId: sheet.id,
     frozenRows: df.target
    });
    host.showToast(df.target > 0 ? `Fryst ${df.target} ${df.target === 1 ? 'rad' : 'rader'} överst` : 'Frysta rader upplåsta');
   } else if (df.axis === 'col' && df.target !== (sheet.frozenCols || 0)) {
    host.sendOp({
     type: 'sheet:setFrozen',
     sheetId: sheet.id,
     frozenCols: df.target
    });
    host.showToast(df.target > 0 ? `Fryst ${df.target} ${df.target === 1 ? 'kolumn' : 'kolumner'} till vänster` : 'Frysta kolumner upplåsta');
   }
  }
 }
 if (host.isDraggingPointRef) {
  host.isDraggingPointRef = false;
  if (host._pointingRef?.inputEl && host.root?.activeElement !== host._pointingRef.inputEl) {
   host._pointingRef.inputEl.focus?.({preventScroll: true});
  }
 }
 if (host._suppressFxBlurCommit || host._fxFocusedBeforeExpand) {
  const clearFxTimer = setTimeout(() => {
   host._suppressFxBlurCommit = false;
   host._fxFocusedBeforeExpand = false;
  }, 0);
  if (typeof clearFxTimer === 'object' && clearFxTimer?.unref) clearFxTimer.unref();
 }
 if (host.isDraggingSel) {
  host.isDraggingSel = false;
  host.broadcastCursor();
 }
 if (host.isDraggingFill) {
  host.isDraggingFill = false;
  applyFillDrag(host);
  host.fillEnd = null;
 }
}
