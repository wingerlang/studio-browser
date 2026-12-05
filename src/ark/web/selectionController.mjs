// Urval, cellmarkering, hoppnavigering, statistik och fjärrpekare i Concept | Ark.

import {cellKey, colIndexToLabel, parseCellKey, parseRangeRef} from '../formula.mjs';
import {findMergeAt} from '../merges.mjs';
import {resolveDatabarAxis} from '../model.mjs';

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

export function isRowSelected(host, row) {
 return getAllSelectionBounds(host).some(b => row >= b.r1 && row <= b.r2);
}

export function selectionRangeRef(host) {
 const {c1, c2, r1, r2} = selectionBounds(host);
 const base = c1 === c2 && r1 === r2 ? cellKey(c1, r1) : `${cellKey(c1, r1)}:${cellKey(c2, r2)}`;
 const extraCount = (host.extraSelections || []).length;
 return extraCount > 0 ? `${base} +${extraCount}` : base;
}

export function selectedKeys(host) {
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
 let nextRow = Math.max(0, Math.min(maxRow, row));
 if (!extend) {
  const merge = findMergeAt(sheet?.merges, nextCol, nextRow);
  if (merge) {
   nextCol = merge.c1;
   nextRow = merge.r1;
  }
 }
 if (addRange) {
  host.extraSelections = [...(host.extraSelections || []), {anchor: {...host.selAnchor}, focus: {...host.selFocus}}];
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
 const nc = c + dx;
 const nr = r + dy;
 if (nc < 0 || nc > maxCol || nr < 0 || nr > maxRow) return {col: c, row: r};
 if (hasVal(c, r) && hasVal(nc, nr)) {
  while (c + dx >= 0 && c + dx <= maxCol && r + dy >= 0 && r + dy <= maxRow && hasVal(c + dx, r + dy)) {
   c += dx;
   r += dy;
  }
  return {col: c, row: r};
 }
 c = nc;
 r = nr;
 while (c >= 0 && c <= maxCol && r >= 0 && r <= maxRow && !hasVal(c, r)) {
  if (c + dx < 0 || c + dx > maxCol || r + dy < 0 || r + dy > maxRow) break;
  c += dx;
  r += dy;
 }
 return {col: c, row: r};
}

export function broadcastCursor(host) {
 const sheet = host.activeSheet();
 if (!sheet || !host.rt?.signal) return;
 const now = Date.now();
 if (now - host._lastCursorSent < 45) return;
 host._lastCursorSent = now;
 const key = cellKey(host.activeCell.col, host.activeCell.row);
 host.rt.signal('ark-cursor', {
  sheetId: sheet.id,
  key,
  range: selectionRangeRef(host),
  name: host.me?.name || host.getAttribute('name') || 'Deltagare',
  color: host.me?.color || '#fbbf24'
 });
}

export function computeSelectionStats(host) {
 const sheet = host.activeSheet();
 if (!sheet) return {count: 0};
 const evalCells = host.evaluatedSheet(sheet.id).cells || {};
 const keys = selectedKeys(host);
 const nums = [];
 let nonEmpty = 0;
 for (const k of keys) {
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
 if (fxInp && host.root.activeElement !== fxInp) {
  fxInp.value = sheet?.cells?.[activeKey]?.raw ?? '';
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
 });

 const mergeBtn = host.shell.querySelector('[data-action="merge-cells"]');
 if (mergeBtn && sheet && typeof host.selectionHasMerge === 'function') {
  const hasM = host.selectionHasMerge(sheet);
  mergeBtn.classList.toggle('on', hasM);
  mergeBtn.textContent = hasM ? '⊟ Dela upp' : '⊟ Slå ihop';
  mergeBtn.title = hasM ? 'Dela upp sammanslagna celler' : 'Slå ihop markerade celler';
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
   simOrSeekBtn.textContent = '🎯 Målsök';
   simOrSeekBtn.title = 'Målsök (Goal Seek): räkna baklänges till önskat resultat';
  } else {
   simOrSeekBtn.dataset.action = 'whatif';
   simOrSeekBtn.disabled = !canSim;
   simOrSeekBtn.textContent = '🎚 Simulera';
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
  ring.className = 'a-peer-ring';
  ring.style.setProperty('--peer-color', cur.color || '#fbbf24');
  const tag = document.createElement('span');
  tag.className = 'a-peer-tag';
  tag.textContent = cur.name || 'Deltagare';
  ring.append(tag);
  td.append(ring);
 }
}
