// Urval, cellmarkering, hoppnavigering, statistik och fjärrpekare i Concept | Ark.

import {createIconEl} from '../../suite/icons.mjs';
import {cellKey, colIndexToLabel, parseCellKey, parseRangeRef} from '../formula.mjs';
import {computeArkSelectionCapabilities, findMergeAt} from '../merges.mjs';
import {canEditArk, isColumnHidden, resolveDatabarAxis, stepVisibleColumn} from '../model.mjs';

function setBtnIconLabel(btn, iconName, text, size = 12) {
 const lbl = document.createElement('span');
 lbl.textContent = text;
 btn.replaceChildren(createIconEl(iconName, {size}), lbl);
}

const safeStr = v => (v === null || v === undefined ? '' : String(v));

/** Returnerar primär markeringsrektangel. */
export function selectionBounds(host) {
 const c1 = Math.min(host.selAnchor.col, host.selFocus.col);
 const c2 = Math.max(host.selAnchor.col, host.selFocus.col);
 const r1 = Math.min(host.selAnchor.row, host.selFocus.row);
 const r2 = Math.max(host.selAnchor.row, host.selFocus.row);
 return {c1, c2, r1, r2};
}

/** Returnerar samtliga markeringsrektanglar inklusive extra Ctrl-markeringar. */
export function getAllSelectionBounds(host) {
 if (host?.selectionCleared) return [];
 const list = [selectionBounds(host)];
 for (const seg of host.extraSelections || []) {
  if (!seg?.anchor || !seg?.focus) continue;
  list.push({
   c1: Math.min(seg.anchor.col, seg.focus.col),
   c2: Math.max(seg.anchor.col, seg.focus.col),
   r1: Math.min(seg.anchor.row, seg.focus.row),
   r2: Math.max(seg.anchor.row, seg.focus.row)
  });
 }
 return list;
}

export function isCellSelected(host, col, row) {
 return getAllSelectionBounds(host).some(b => col >= b.c1 && col <= b.c2 && row >= b.r1 && row <= b.r2);
}

export function isColSelected(host, col) {
 return getAllSelectionBounds(host).some(b => col >= b.c1 && col <= b.c2);
}

/** Returnerar sorterade synliga markerade kolumnindex om fler än en kolumn är markerad och `anchorCol` ingår, annars `[anchorCol]`. */
export function resolveTargetColumnsForResize(host, sheet, anchorCol) {
 const colCount = sheet?.colCount || 10;
 const col = Math.trunc(Number(anchorCol));
 if (!Number.isInteger(col) || col < 0 || col >= colCount) return [];
 if (sheet && isColumnHidden(sheet, col)) return [];
 const allBounds =
  typeof host?.getAllSelectionBounds === 'function'
   ? host.getAllSelectionBounds()
   : typeof host?.selectionBounds === 'function'
     ? [host.selectionBounds()]
     : [];
 const selected = new Set();
 for (const b of allBounds) {
  if (!b) continue;
  const c1 = Math.max(0, Math.min(colCount - 1, Math.trunc(Number(b.c1))));
  const c2 = Math.max(0, Math.min(colCount - 1, Math.trunc(Number(b.c2))));
  for (let c = c1; c <= c2; c++) {
   if (sheet && isColumnHidden(sheet, c)) continue;
   selected.add(c);
  }
 }
 if (selected.size > 1 && selected.has(col)) {
  return [...selected].sort((a, b) => a - b);
 }
 return [col];
}

export function isRowSelected(host, row) {
 return getAllSelectionBounds(host).some(b => row >= b.r1 && row <= b.r2);
}

export function selectionRangeRef(host) {
 if (host?.selectionCleared) return '—';
 const {c1, c2, r1, r2} = selectionBounds(host);
 const base = c1 === c2 && r1 === r2 ? cellKey(c1, r1) : `${cellKey(c1, r1)}:${cellKey(c2, r2)}`;
 const extraCount = (host.extraSelections || []).length;
 return extraCount > 0 ? `${base} +${extraCount}` : base;
}

export function selectedKeys(host) {
 if (host?.selectionCleared) return [];
 const keys = [];
 const seen = new Set();
 for (const b of getAllSelectionBounds(host)) {
  for (let r = b.r1; r <= b.r2; r++) {
   for (let c = b.c1; c <= b.c2; c++) {
    const k = cellKey(c, r);
    if (!seen.has(k)) {
     seen.add(k);
     keys.push(k);
    }
   }
  }
 }
 return keys;
}

export function setSelection(host, col, row, extend = false, {addRange = false, keepExtras = false} = {}) {
 const sheet = host.activeSheet();
 const maxCol = Math.max(0, (sheet?.colCount || 10) - 1);
 const maxRow = Math.max(0, (sheet?.rowCount || 25) - 1);
 let nextCol = Math.max(0, Math.min(maxCol, col));
 if (sheet && isColumnHidden(sheet, nextCol)) {
  nextCol = stepVisibleColumn(sheet, nextCol, nextCol >= host.activeCell.col ? 1 : -1);
 }
 let nextRow = Math.max(0, Math.min(maxRow, row));
 if (!extend) {
  const merge = findMergeAt(sheet?.merges, nextCol, nextRow);
  if (merge) {
   nextCol = merge.c1;
   nextRow = merge.r1;
  }
 }
 const anchorMoved = nextCol !== host.activeCell?.col || nextRow !== host.activeCell?.row;
 const wasCleared = Boolean(host.selectionCleared);
 host.selectionCleared = false;
 host.mergeNeighborPick = null;
 if (anchorMoved && !extend) host._evictTabArmed = false;
 if (addRange) {
  if (!wasCleared) {
   host.extraSelections = [...(host.extraSelections || []), {anchor: {...host.selAnchor}, focus: {...host.selFocus}}];
  }
  host.activeCell = {col: nextCol, row: nextRow};
  host.selAnchor = {col: nextCol, row: nextRow};
  host.selFocus = {col: nextCol, row: nextRow};
 } else {
  if (!extend && !keepExtras) host.extraSelections = [];
  host.activeCell = extend ? host.selAnchor : {col: nextCol, row: nextRow};
  if (!extend) host.selAnchor = {col: nextCol, row: nextRow};
  host.selFocus = {col: nextCol, row: nextRow};
 }
 broadcastCursor(host);
 host.updateSelectionVisuals();
}

/** Växlar enskild cell i eller ur icke-sammanhängande Ctrl+klick-markering utan att kopiera. */
export function toggleCellInSelection(host, col, row) {
 const sheet = host.activeSheet();
 const maxCol = Math.max(0, (sheet?.colCount || 10) - 1);
 const maxRow = Math.max(0, (sheet?.rowCount || 25) - 1);
 let nextCol = Math.max(0, Math.min(maxCol, col));
 if (sheet && isColumnHidden(sheet, nextCol)) {
  nextCol = stepVisibleColumn(sheet, nextCol, nextCol >= host.activeCell.col ? 1 : -1);
 }
 let nextRow = Math.max(0, Math.min(maxRow, row));
 const merge = findMergeAt(sheet?.merges, nextCol, nextRow);
 if (merge) {
  nextCol = merge.c1;
  nextRow = merge.r1;
 }
 const holeC1 = merge ? merge.c1 : nextCol;
 const holeC2 = merge ? merge.c2 : nextCol;
 const holeR1 = merge ? merge.r1 : nextRow;
 const holeR2 = merge ? merge.r2 : nextRow;

 if (host.selectionCleared) {
  setSelection(host, nextCol, nextRow, false);
  return {added: true, col: nextCol, row: nextRow};
 }

 const allBounds = getAllSelectionBounds(host);
 const overlaps = b => !(b.c2 < holeC1 || b.c1 > holeC2 || b.r2 < holeR1 || b.r1 > holeR2);
 if (!allBounds.some(overlaps)) {
  setSelection(host, nextCol, nextRow, false, {addRange: true, keepExtras: true});
  return {added: true, col: nextCol, row: nextRow};
 }

 const remaining = [];
 for (const b of allBounds) {
  if (!overlaps(b)) {
   remaining.push(b);
   continue;
  }
  const ix1 = Math.max(b.c1, holeC1);
  const ix2 = Math.min(b.c2, holeC2);
  const iy1 = Math.max(b.r1, holeR1);
  const iy2 = Math.min(b.r2, holeR2);
  if (b.r1 < iy1) remaining.push({c1: b.c1, c2: b.c2, r1: b.r1, r2: iy1 - 1});
  if (iy2 < b.r2) remaining.push({c1: b.c1, c2: b.c2, r1: iy2 + 1, r2: b.r2});
  if (b.c1 < ix1) remaining.push({c1: b.c1, c2: ix1 - 1, r1: iy1, r2: iy2});
  if (ix2 < b.c2) remaining.push({c1: ix2 + 1, c2: b.c2, r1: iy1, r2: iy2});
 }

 host._evictTabArmed = false;
 if (!remaining.length) {
  host.selectionCleared = true;
  host.extraSelections = [];
  host.activeCell = {col: nextCol, row: nextRow};
  host.selAnchor = {col: nextCol, row: nextRow};
  host.selFocus = {col: nextCol, row: nextRow};
 } else {
  const last = remaining[remaining.length - 1];
  host.selectionCleared = false;
  host.extraSelections = remaining.slice(0, -1).map(seg => ({
   anchor: {col: seg.c1, row: seg.r1},
   focus: {col: seg.c2, row: seg.r2}
  }));
  host.selAnchor = {col: last.c1, row: last.r1};
  host.selFocus = {col: last.c2, row: last.r2};
  host.activeCell = {col: last.c1, row: last.r1};
 }
 broadcastCursor(host);
 host.updateSelectionVisuals();
 return {added: false, col: nextCol, row: nextRow};
}

export function stepFromActiveCell(host, dx, dy) {
 const sheet = host.activeSheet();
 const curMerge = findMergeAt(sheet?.merges, host.activeCell.col, host.activeCell.row);
 let targetCol = host.activeCell.col + dx;
 let targetRow = host.activeCell.row + dy;
 if (curMerge) {
  if (dx > 0) targetCol = curMerge.c2 + 1;
  else if (dx < 0) targetCol = curMerge.c1 - 1;
  if (dy > 0) targetRow = curMerge.r2 + 1;
  else if (dy < 0) targetRow = curMerge.r1 - 1;
 }
 if (sheet && dx !== 0) {
  const maxCol = Math.max(0, (sheet.colCount || 10) - 1);
  const dir = dx > 0 ? 1 : -1;
  while (targetCol >= 0 && targetCol <= maxCol && isColumnHidden(sheet, targetCol)) {
   targetCol += dir;
  }
  if (targetCol < 0 || targetCol > maxCol) targetCol = host.activeCell.col;
 }
 return {col: targetCol, row: targetRow};
}

export function findJumpEdge(sheet, col, row, dx, dy) {
 const maxCol = Math.max(0, (sheet?.colCount || 10) - 1);
 const maxRow = Math.max(0, (sheet?.rowCount || 25) - 1);
 const hasVal = (c, r) => {
  const v = sheet?.cells?.[cellKey(c, r)]?.raw;
  return v !== undefined && v !== null && String(v) !== '';
 };
 let c = col;
 let r = row;
 let nc = c + dx;
 const nr = r + dy;
 while (dx !== 0 && nc >= 0 && nc <= maxCol && isColumnHidden(sheet, nc)) nc += dx;
 if (nc < 0 || nc > maxCol || nr < 0 || nr > maxRow) return {col: c, row: r};
 if (hasVal(c, r) && hasVal(nc, nr)) {
  while (c + dx >= 0 && c + dx <= maxCol && r + dy >= 0 && r + dy <= maxRow) {
   let nextC = c + dx;
   while (dx !== 0 && nextC >= 0 && nextC <= maxCol && isColumnHidden(sheet, nextC)) nextC += dx;
   if (nextC < 0 || nextC > maxCol || !hasVal(nextC, r + dy)) break;
   c = nextC;
   r += dy;
  }
  return {col: c, row: r};
 }
 c = nc;
 r = nr;
 while (c >= 0 && c <= maxCol && r >= 0 && r <= maxRow && (!hasVal(c, r) || isColumnHidden(sheet, c))) {
  if (c + dx < 0 || c + dx > maxCol || r + dy < 0 || r + dy > maxRow) break;
  c += dx;
  r += dy;
 }
 return {col: c, row: r};
}

export function broadcastCursor(host, opts = {}) {
 const sheet = host.activeSheet();
 if (!sheet || !host.rt?.signal) return;
 const now = Date.now();
 if (!opts?.force && now - host._lastCursorSent < 45) return;
 host._lastCursorSent = now;
 const isEditing = Boolean(opts?.editing ?? host.editingKey);
 const key = host.editingKey || cellKey(host.activeCell.col, host.activeCell.row);
 host.rt.signal('ark-cursor', {
  sheetId: sheet.id,
  key,
  range: selectionRangeRef(host),
  editing: isEditing,
  editingKey: isEditing ? key : null,
  name: host.me?.name || host.getAttribute('name') || 'Deltagare',
  color: host.me?.color || '#fbbf24'
 });
}

export function computeSelectionStats(host) {
 const sheet = host.activeSheet();
 if (!sheet || host?.selectionCleared) return {count: 0};
 const evalCells = host.evaluatedSheet(sheet.id).cells || {};
 const keys = selectedKeys(host);
 const nums = [];
 let nonEmpty = 0;
 for (const k of keys) {
  if (sheet.cells?.[k]?.redacted) continue;
  const rec = evalCells[k];
  if (!rec || rec.display === '') continue;
  nonEmpty++;
  if (typeof rec.numeric === 'number' && Number.isFinite(rec.numeric)) {
   nums.push(rec.numeric);
  } else if (typeof rec.value === 'number' && Number.isFinite(rec.value)) {
   nums.push(rec.value);
  }
 }
 if (nums.length === 0) return {count: nonEmpty};
 const sum = nums.reduce((a, b) => a + b, 0);
 return {
  count: nonEmpty,
  numCount: nums.length,
  sum,
  avg: sum / nums.length,
  min: Math.min(...nums),
  max: Math.max(...nums)
 };
}

export function selectAllCells(host) {
 const sheet = host.activeSheet();
 if (!sheet) return;
 host.selectionCleared = false;
 host._evictTabArmed = false;
 host.extraSelections = [];
 host.selAnchor = {col: 0, row: 0};
 host.selFocus = {
  col: Math.max(0, (sheet.colCount || 10) - 1),
  row: Math.max(0, (sheet.rowCount || 25) - 1)
 };
 host.activeCell = {col: 0, row: 0};
 host.updateSelectionVisuals();
 host.shell?.focus({preventScroll: true});
}

export function focusEntityRef(host, entityId) {
 if (!host.doc || !entityId) return false;
 const raw = String(entityId).trim();
 if (!raw) return false;
 const bang = raw.indexOf('!');
 const sid = bang > 0 ? raw.slice(0, bang) : raw;
 const addr = bang > 0 ? raw.slice(bang + 1) : '';
 const sheet = host.doc.sheets?.[sid];
 if (!sheet) return false;

 if (sid !== host.activeSheet()?.id) {
  host.sendOp({type: 'sheet:setActive', sheetId: sid}, {recordUndo: false});
 }

 let focusKey = '';
 if (addr.includes(':')) {
  const parsed = parseRangeRef(addr, sheet.name);
  if (parsed) {
   host.extraSelections = [];
   host.selAnchor = {col: parsed.start.col, row: parsed.start.row};
   host.selFocus = {col: parsed.end.col, row: parsed.end.row};
   host.activeCell = {col: parsed.start.col, row: parsed.start.row};
   focusKey = cellKey(parsed.start.col, parsed.start.row);
   host.render();
  }
 } else if (addr) {
  const p = parseCellKey(addr);
  if (p) {
   setSelection(host, p.col, p.row, false);
   focusKey = p.key;
  }
 }

 if (focusKey) {
  requestAnimationFrame(() => {
   host.shell?.querySelector(`.a-cell[data-key="${focusKey}"]`)?.scrollIntoView?.({
    behavior: 'smooth',
    block: 'center',
    inline: 'center'
   });
  });
 }
 return true;
}

/** Synkroniserar visuell markering, fyllhandtag och topplist utan full omrendering. */
export function updateSelectionVisuals(host) {
 if (!host.shell) return;
 if (host.selectionCleared) {
  const addrEl = host.shell.querySelector('.a-addr');
  if (addrEl) {
   addrEl.textContent = '—';
   addrEl.title = 'Ingen cell markerad';
  }
  const fxInp = host.shell.querySelector('.a-fx-input');
  if (fxInp && host.root.activeElement !== fxInp) {
   fxInp.value = '';
  }
  host.shell.querySelectorAll('.a-col-hdr.sel, .a-row-hdr.sel').forEach(el => el.classList.remove('sel'));
  host.shell.querySelectorAll('.a-cell').forEach(td => {
   td.classList.remove('in-sel', 'is-active');
   td.querySelector('.a-fill-handle')?.remove();
   const existingLockBtn = td.querySelector('.a-cell-lock-btn');
   if (existingLockBtn && !existingLockBtn.classList.contains('is-locked')) existingLockBtn.remove();
  });
  host.syncFooterStatsDom?.();
  return;
 }
 const sheet = host.activeSheet();
 const {c1, c2, r1, r2} = host.selectionBounds();
 const activeKey = cellKey(host.activeCell.col, host.activeCell.row);
 const bottomRightKey = cellKey(c2, r2);
 const rangeRef = host.selectionRangeRef();

 const addrEl = host.shell.querySelector('.a-addr');
 if (addrEl) {
  addrEl.textContent = rangeRef;
  const colLbl = colIndexToLabel(host.activeCell.col);
  const colTitle = safeStr(sheet?.columns?.[String(host.activeCell.col)]?.title).trim();
  addrEl.title = colTitle && colTitle !== colLbl ? `Kolumn ${colLbl} (${colTitle}) · Rad ${host.activeCell.row + 1}` : `${rangeRef}`;
 }
 const fxInp = host.shell.querySelector('.a-fx-input');
 const activeCellData = sheet?.cells?.[activeKey];
 const isFxReadOnly = Boolean(
  host.isTimeTraveling?.() ||
   host.previewProposalId ||
   (typeof host.canMutateDoc === 'function' && !host.canMutateDoc()) ||
   activeCellData?.redacted ||
   activeCellData?.liveRef?.readOnly
 );
 if (fxInp) {
  if ('readOnly' in fxInp) fxInp.readOnly = isFxReadOnly;
  if (host.root.activeElement !== fxInp) {
   fxInp.value = host._fxDirtyKey && host._fxDirtyKey === activeKey ? (host._fxDraft ?? '') : (activeCellData?.raw ?? '');
  }
 }

 host.shell.querySelectorAll('.a-col-hdr').forEach(el => {
  const c = Number(el.dataset.colHdr);
  el.classList.toggle('sel', host.isColSelected ? host.isColSelected(c) : isColSelected(host, c));
 });
 host.shell.querySelectorAll('.a-row-hdr').forEach(el => {
  const r = Number(el.dataset.rowHdr);
  el.classList.toggle('sel', host.isRowSelected ? host.isRowSelected(r) : isRowSelected(host, r));
 });
 host.shell.querySelectorAll('.a-cell').forEach(td => {
  const c = Number(td.dataset.col);
  const r = Number(td.dataset.row);
  const mc2 = Number(td.dataset.mergeC2 ?? c);
  const mr2 = Number(td.dataset.mergeR2 ?? r);
  const k = td.dataset.key;
  const allBounds = typeof host.getAllSelectionBounds === 'function' ? host.getAllSelectionBounds() : [host.selectionBounds()];
  const cellInSel = allBounds.some(b => mc2 >= b.c1 && c <= b.c2 && mr2 >= b.r1 && r <= b.r2);
  const isBottomRightMerge = c2 >= c && c2 <= mc2 && r2 >= r && r2 <= mr2 && c2 === mc2 && r2 === mr2;
  td.classList.toggle('in-sel', cellInSel);
  td.classList.toggle(
   'is-active',
   k === activeKey || (host.activeCell.col >= c && host.activeCell.col <= mc2 && host.activeCell.row >= r && host.activeCell.row <= mr2)
  );
  const existingHandle = td.querySelector('.a-fill-handle');
  if ((k === bottomRightKey || isBottomRightMerge) && !host.editingKey && !host.isTimeTraveling?.()) {
   if (!existingHandle) {
    const h = document.createElement('div');
    h.className = 'a-fill-handle';
    h.title = 'Dra för att fylla nedåt eller åt höger';
    h.addEventListener('pointerdown', ev => {
     ev.preventDefault();
     ev.stopPropagation();
     host.isDraggingFill = true;
     host.fillEnd = {col: c2, row: r2};
    });
    td.append(h);
   }
  } else if (existingHandle) {
   existingHandle.remove();
  }
  const isNowActive = k === activeKey || (host.activeCell.col >= c && host.activeCell.col <= mc2 && host.activeCell.row >= r && host.activeCell.row <= mr2);
  const existingLockBtn = td.querySelector('.a-cell-lock-btn');
  const isFormulaCell = td.classList.contains('is-formula-cell') && !td.classList.contains('is-frozen-row');
  const isLockedTarget = td.dataset.lockRole === 'target';
  if (isNowActive && isFormulaCell && !isLockedTarget && !host.editingKey && !host.isTimeTraveling?.()) {
   if (!existingLockBtn) {
    const lb = document.createElement('button');
    lb.type = 'button';
    lb.className = 'a-cell-lock-btn';
    lb.dataset.cellLock = k;
    lb.title = 'Lås svaret & böj verkligheten (Alt+L)';
    lb.append(createIconEl('unlock', {size: 11}));
    lb.addEventListener('pointerdown', ev => ev.stopPropagation());
    lb.addEventListener('click', ev => {
     ev.stopPropagation();
     host.openCellLockPopover?.(k);
    });
    td.append(lb);
   }
  } else if (existingLockBtn && !existingLockBtn.classList.contains('is-locked')) {
   existingLockBtn.remove();
  }
 });

 const mergeBtn = host.shell.querySelector('[data-action="merge-cells"]');
 if (mergeBtn && sheet && typeof host.selectionHasMerge === 'function') {
  const canEdit = canEditArk(host.doc, host.me) && !host.isTimeTraveling?.();
  const caps = computeArkSelectionCapabilities(sheet, {c1, c2, r1, r2}, (host.extraSelections || []).length, canEdit);
  mergeBtn.classList.toggle('on', caps.hasExistingMerge || Boolean(host.mergeNeighborPick));
  mergeBtn.disabled = !(caps.canMerge || caps.canUnmerge);
  setBtnIconLabel(mergeBtn, caps.canUnmerge ? 'unmerge' : 'merge', caps.canUnmerge ? 'Dela upp' : 'Slå ihop', 13);
  mergeBtn.title = caps.canUnmerge
   ? 'Dela upp sammanslagna celler'
   : caps.needsNeighborPicker
     ? 'Klicka för att välja granne att slå ihop med'
     : 'Slå ihop markerade celler';
 }

 host.syncFooterStatsDom?.();

 const colTypeSel = host.shell.querySelector('[data-col-type]');
 if (colTypeSel && sheet) {
  colTypeSel.value = sheet.columns?.[String(host.activeCell.col)]?.type || 'text';
 }
 const boldBtn = host.shell.querySelector('[data-action="bold"]');
 if (boldBtn && sheet) {
  boldBtn.classList.toggle('on', Boolean(sheet.cells?.[activeKey]?.bold));
 }
 const kpiBtn = host.shell.querySelector('[data-action="kpi"]');
 if (kpiBtn && sheet) {
  kpiBtn.classList.toggle('on', Boolean(sheet.cells?.[activeKey]?.kpi));
 }
 const barBtn = host.shell.querySelector('[data-action="databar"]');
 if (barBtn && sheet) {
  const axis = resolveDatabarAxis({c1, c2, r1, r2});
  const isOn =
   axis === 'row'
    ? Array.from({length: r2 - r1 + 1}, (_, i) => r1 + i).every(r => Boolean(sheet.rowDatabars?.[String(r)]))
    : Boolean(sheet.columns?.[String(host.activeCell.col)]?.databar);
  barBtn.classList.toggle('on', isOn);
  barBtn.title = axis === 'row' ? 'Visa/dölj horisontella datastaplar i markerad rad' : 'Visa/dölj datastaplar i aktiv kolumn';
 }
 const simOrSeekBtn = host.shell.querySelector('[data-sim-or-seek]');
 if (simOrSeekBtn && sheet) {
  const isFormula = Boolean(sheet.cells?.[activeKey]?.raw?.startsWith('='));
  const evalRec = host.evaluatedSheet(sheet.id).cells?.[activeKey];
  const canSim = !isFormula && typeof evalRec?.numeric === 'number';
  if (isFormula) {
   simOrSeekBtn.dataset.action = 'goalseek';
   simOrSeekBtn.disabled = false;
   setBtnIconLabel(simOrSeekBtn, 'target', 'Målsök', 12);
   simOrSeekBtn.title = 'Målsök (Goal Seek): räkna baklänges till önskat resultat';
  } else {
   simOrSeekBtn.dataset.action = 'whatif';
   simOrSeekBtn.disabled = !canSim;
   setBtnIconLabel(simOrSeekBtn, 'sliders', 'Simulera', 12);
   simOrSeekBtn.title = 'Live Vad-händer-om-reglage på valt invärde';
  }
 }
 host.syncTableSelectionUi();
 host.syncCalcAutoRevealDom?.();
 host.renderXrayOverlay();
}

/** Renderar andra deltagares markörer i rutnätet utan HTML-strängsinjektion. */
export function renderRemoteCursors(host) {
 if (!host.shell) return;
 host.shell.querySelectorAll('.a-peer-ring').forEach(el => el.remove());
 const sheet = host.activeSheet();
 if (!sheet) return;
 const now = Date.now();
 for (const [peerId, cur] of host.remoteCursors.entries()) {
  if (now - cur.at > 20_000) {
   host.remoteCursors.delete(peerId);
   continue;
  }
  if (cur.sheetId !== sheet.id) continue;
  const td = host.shell.querySelector(`.a-cell[data-key="${cur.key}"]`);
  if (!td) continue;
  const ring = document.createElement('div');
  ring.className = cur.editing ? 'a-peer-ring is-editing' : 'a-peer-ring';
  ring.style.setProperty('--peer-color', cur.color || '#fbbf24');
  const tag = document.createElement('span');
  tag.className = 'a-peer-tag';
  if (cur.editing) tag.append(createIconEl('edit', {size: 11}));
  const lblSpan = document.createElement('span');
  lblSpan.textContent = cur.editing ? ` ${cur.name || 'Deltagare'} skriver…` : cur.name || 'Deltagare';
  tag.append(lblSpan);
  ring.append(tag);
  td.append(ring);
 }
}
