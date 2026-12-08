// Pinned HUD, dubbelklick, snabbmeny, tabell/checklista-inmatning och tangentbordsgenvägar för Concept | Board (0 .innerHTML).

import {canEdit, newId} from '../model.mjs';
import {pushCanvasSelection} from '../../suite/clipboardHistory.mjs';
import {isEventInsideSuiteModal} from '../../suite/commandPalette.mjs';
import {openContextMenu} from '../../suite/contextMenu.mjs';
import {extractSingleTimerToken} from '../../suite/liveWidgets.mjs';
import {openMediaViewer} from '../../suite/mediaViewer.mjs';
import {openShareQrModal, resolveShareInfo} from '../../suite/share.mjs';
import {bindHistoryShortcuts, suiteName, toggleSelection} from '../../suite/tokens.mjs';
import {computeChecklistHeight, computeTableHeight} from './boardConstants.mjs';
import {toast} from './fx.mjs';
import {handleBoardTimerClick, handleBoardTimerKeydown, handleBoardTimerSubmit} from './graphWidgetController.mjs';
import {openInserter, openShare} from './panels.mjs';
import {resolveBoardQrNoteInfo} from './renderNotes.mjs';

const boundPinnedHudHosts = new WeakSet();
const boundTableChecklistHosts = new WeakSet();
const boundViewportShellHosts = new WeakSet();
const boundViewportKeyHosts = new WeakSet();

function canEditCard(el, note) {
 if (!el?.doc || !el?.me || !note) return false;
 if (el.me.role === 'viewer') return false;
 if (typeof el.canMutate === 'function' && !el.canMutate()) return false;
 return Boolean(canEdit(el.doc, note, el.me).ok);
}

function isInputElement(target) {
 return Boolean(target && (typeof HTMLInputElement === 'function' ? target instanceof HTMLInputElement : target.tagName === 'INPUT'));
}

const getChecklistItems = note => note.items || note.checklist || [];
const getTableHeaders = note => (Array.isArray(note.headers) && note.headers.length ? note.headers : ['Kolumn 1', 'Kolumn 2']);
const cloneRows = (rows, fallback = []) => (Array.isArray(rows) && rows.length ? rows : fallback).map(r => [...r]);

function stopKeyEvent(e) {
 e.preventDefault();
 e.stopPropagation();
}

function focusField(el, selector) {
 const field = el.root?.querySelector?.(selector);
 field?.focus?.({preventScroll: true});
 return field;
}

function scheduleCardPatch(el, nid, patch) {
 clearTimeout(el._tblInputTimer);
 el._tblInputTimer = setTimeout(() => void el.op({type: 'note.update', id: nid, patch}), 80);
}

async function commitCardPatch(el, nid, patch, {force = true, render = true} = {}) {
 clearTimeout(el._tblInputTimer);
 if (force) el._forceNoteRenderId = nid;
 await el.op({type: 'note.update', id: nid, patch});
 if (render) el.render();
}

function createScreenNoteDrag(el, e, id, sp, resize, resizeAxis, clickEdit) {
 return {
  kind: resize ? 'screen-note-resize' : 'screen-note',
  axis: resizeAxis,
  id,
  pointerId: e.pointerId,
  pointerTarget: el.pinnedHud,
  captured: false,
  sx: e.clientX,
  sy: e.clientY,
  ox: sp.x,
  oy: sp.y,
  ow: sp.w,
  oh: sp.h,
  x: sp.x,
  y: sp.y,
  w: sp.w,
  h: sp.h,
  clickEdit,
  moved: false
 };
}

function handleNoteDblClick(el, note, allowImageViewer = false) {
 if (!note) return;
 const editable = () => Boolean(el?.doc && el?.me && canEdit(el.doc, note, el.me).ok);
 if (note.collapsed && editable()) return el.op({type: 'note.update', id: note.id, patch: {collapsed: false}});
 if (note.kind === 'qr') {
  const info = resolveBoardQrNoteInfo(el, note);
  return openShareQrModal(el.root, {
   title: note.title || 'QR-kod',
   joinUrl: info.qrUrl,
   code: info.qrCode,
   themeSourceEl: el.boardEl
  });
 }
 if (allowImageViewer && note.kind === 'image' && note.imageUrl) {
  return openMediaViewer(el.root, {src: note.imageUrl, title: note.title || 'Bild', caption: note.text || ''});
 }
 if (!note.masked && (note.kind === 'note' || note.kind === 'text' || note.kind === 'heading') && extractSingleTimerToken(note.text) && editable()) {
  return el.openBoardTimerEditor(note.id, true);
 }
 if (note.kind !== 'table' && note.kind !== 'checklist' && note.kind !== 'qr' && editable()) el.startEdit(note.id);
}

function buildSendMenuItems(el, header, deckLabel, xferItems) {
 return [
  {header},
  {label: 'Anteckningar (kopia)', onSelect: () => el.sendBoardItems('notes', 'copy', xferItems)},
  {label: 'Anteckningar (live-länk)', hint: 'live', onSelect: () => el.sendBoardItems('notes', 'live', xferItems)},
  {label: 'Mindmap (kopia)', onSelect: () => el.sendBoardItems('mindmap', 'copy', xferItems)},
  {label: deckLabel, onSelect: () => el.sendBoardItems('deck', 'copy', xferItems)},
  {label: 'Pulse (ord)', onSelect: () => el.sendBoardItems('pulse', 'copy', xferItems)}
 ];
}

function bindPinnedHudEvents(el) {
 if (!el.pinnedHud || boundPinnedHudHosts.has(el.pinnedHud)) return;
 boundPinnedHudHosts.add(el.pinnedHud);
 el.pinnedHud.addEventListener('dragstart', e => e.preventDefault());
 el.pinnedHud.addEventListener('pointerdown', e => {
  if (e.target.closest('button:not([data-open-qr]), .ev-person-trigger, .author-person-chip, textarea, input, select, .popover, .timer-pop, .theme-pop'))
   return;
  if (e.button !== 0) return;
  el.hideStackPeek();
  const noteEl = e.target.closest('.note');
  if (!noteEl) return;
  const resize = e.target.closest('.resize, .resize-e, .resize-s');
  const resizeAxis = resize?.classList.contains('resize-e') ? 'x' : resize?.classList.contains('resize-s') ? 'y' : 'both';
  el._vpRect = el.viewport.getBoundingClientRect();
  el.lastActivityAt = Date.now();
  const hudId = noteEl.dataset.id;
  if (hudId === '__local_qr__') {
   const sp = el.localQr || {x: 24, y: 72, w: 210, h: 250};
   el.localDrag = createScreenNoteDrag(el, e, '__local_qr__', sp, resize, resizeAxis, false);
   return;
  }
  if (el.connectingFrom) {
   const fromId = el.connectingFrom;
   el.connectingFrom = null;
   el.renderConnectHint();
   if (hudId && hudId !== fromId) el.op({type: 'connector.create', id: newId('c'), fromId, toId: hudId, routing: 'step', directed: true});
   el.renderConnectors();
   return;
  }
  if ((e.ctrlKey || e.metaKey) && !e.shiftKey && hudId) {
   el.localDrag = {
    kind: 'ctrl-connect',
    fromId: hudId,
    isNote: true,
    pointerId: e.pointerId,
    pointerTarget: el.pinnedHud,
    captured: false,
    sx: e.clientX,
    sy: e.clientY,
    moved: false
   };
   return;
  }
  const targetNote = el.doc?.notes[hudId];
  if (!targetNote) return;
  if (e.shiftKey) {
   el.selectedIds = toggleSelection(el.selectedIds, targetNote.id, {additive: true});
   el.selected = el.selectedIds.size ? targetNote.id : null;
   el.rt?.presence({focusNote: el.selected ?? null});
   el.queueRender();
   return;
  }
  if (el.selectedIds.size <= 1 || !el.selectedIds.has(targetNote.id)) el.select(targetNote.id);
  if (e.target.closest('.c-chip, .c-hover-card, .b-timer-controls, .b-timer-editor') || el.editing === targetNote.id) return;
  const allowed = canEdit(el.doc, targetNote, el.me);
  const clickedText = Boolean(e.target.closest('.note-text, .ticket-title'));
  const editableKind = targetNote.kind === 'note' || targetNote.kind === 'ticket' || targetNote.kind === 'heading' || targetNote.kind === 'text';
  const sp = el.getScreenPin(targetNote) || {x: 24, y: 72, w: targetNote.w, h: targetNote.h};
  el.localDrag = createScreenNoteDrag(
   el,
   e,
   targetNote.id,
   sp,
   resize,
   resizeAxis,
   Boolean(!resize && clickedText && editableKind && allowed.ok && !targetNote.masked && !targetNote.collapsed)
  );
 });
 el.pinnedHud.addEventListener('click', e => {
  if (e.target.closest?.('[data-local-qr-close]')) {
   e.stopPropagation();
   void el.toggleQrCard(false);
   return;
  }
  if (e.target.closest?.('[data-local-qr-copy]')) {
   e.stopPropagation();
   const fallback = resolveShareInfo({
    roomId: el.boardId,
    tool: 'whiteboard',
    server: el.server,
    shareUrl: el.getAttribute('share-url') || '',
    code: el.getAttribute('room-code') || ''
   });
   const qrUrl = el.meta?.joinUrl || fallback.joinUrl;
   const qrCode = el.meta?.code || fallback.code;
   const plain = [el.doc?.title ? `QR · ${el.doc.title}` : 'QR-kod', qrCode ? `Kod: ${qrCode}` : '', qrUrl].filter(Boolean).join('\n');
   if (plain) void navigator.clipboard?.writeText?.(plain);
   pushCanvasSelection([{kind: 'qr', title: el.doc?.title || 'QR-kod', text: '', qrUrl, qrCode, x: 0, y: 0, w: 220, h: 250}], {
    sourceTool: 'whiteboard',
    sourceTitle: el.doc?.title || 'Board'
   });
   toast(el.boardEl, 'QR-länk och kod kopierade till urklipp.');
  }
 });
 el.pinnedHud.addEventListener('dblclick', e => {
  if (
   e.target.closest(
    'button:not([data-open-qr]), input, textarea, select, [contenteditable], .note-tools, .reactions, .b-table-wrap, .b-chk-list, .b-card-actions, .b-timer-controls, .b-timer-editor'
   )
  )
   return;
  const noteEl = e.target.closest('.note');
  if (!noteEl) return;
  handleNoteDblClick(el, el.doc?.notes?.[noteEl.dataset.id]);
 });
}

function bindViewportDblClickAndContextMenu(el, vp) {
 if (!vp || boundViewportShellHosts.has(vp)) return;
 boundViewportShellHosts.add(vp);
 vp.addEventListener('dblclick', e => {
  const stack = el.root.elementsFromPoint ? el.root.elementsFromPoint(e.clientX, e.clientY) : [];
  const hit = sel => e.target.closest(sel) || stack.find(n => n.matches?.(sel) || n.closest?.(sel))?.closest?.(sel) || null;
  if (
   hit(
    'button, input, textarea, select, label, [contenteditable], .note-tools, .reactions, .popover, .timer-pop, .theme-pop, .checkin-box, .embed-card, .embed-body, .embed-head, .b-table-wrap, .b-chk-list, .b-card-actions, .b-timer-controls, .b-timer-editor, .section-deck-bar, .resize, .resize-e, .resize-s'
   )
  )
   return;
  const noteEl = hit('.note');
  if (noteEl) {
   handleNoteDblClick(el, el.doc?.notes[noteEl.dataset.id], true);
   return;
  }
  const hintEl = hit('.section-hint');
  if (hintEl && el.isAdmin) return el.startSectionEdit(hintEl.closest('.section').dataset.id, 'hint');
  const titleEl = hit('.section-title');
  if (titleEl && el.isAdmin) return el.startSectionEdit(titleEl.closest('.section').dataset.id, 'title');
  if (hit('.section-header')) return;
  const secId = hit('.section')?.dataset?.id || null;
  if (secId) el.setActiveSection(secId);
  const rect = vp.getBoundingClientRect();
  const w = el.screenToWorld(e.clientX - rect.left, e.clientY - rect.top);
  el.createNote({x: w.x, y: w.y, ...(secId ? {sectionId: secId} : {})});
 });

 vp.addEventListener('contextmenu', e => {
  if (e.target.closest('input, textarea, select, [contenteditable], .embed-card')) return;
  const noteEl = e.target.closest('.note');
  const secEl = e.target.closest('.section');
  if (!noteEl && !secEl) return;
  e.preventDefault();
  e.stopPropagation();
  if (noteEl) {
   const note = el.doc?.notes?.[noteEl.dataset.id];
   if (!note) return;
   if (!el.selectedIds.has(note.id)) el.select(note.id);
   const tabId = el.activeTabId || 'tab_main';
   const layoutNotes = [...el.selectedIds]
    .map(id => el.doc?.notes?.[id])
    .filter(n => n && (n.tabId || 'tab_main') === tabId && !el.getScreenPin(n) && canEdit(el.doc, n, el.me).ok);
   const xferItems = el.noteToTransferItems(note);
   openContextMenu(el.root, {
    x: e.clientX,
    y: e.clientY,
    title: note.title || (note.kind === 'table' ? 'Tabell' : note.kind === 'checklist' ? 'Checklista' : 'Lapp'),
    items: [
     ...(layoutNotes.length >= 2
      ? [
         {header: 'Magisk layout'},
         {label: '✨ Strukturera', onSelect: () => void el.runBoardSpatialLayout('tidy', layoutNotes)},
         {label: '🧲 Fös ihop', onSelect: () => void el.runBoardSpatialLayout('pack', layoutNotes)},
         {label: '↔ Separera', onSelect: () => void el.runBoardSpatialLayout('spread', layoutNotes)},
         {divider: true}
        ]
      : []),
     ...buildSendMenuItems(el, `Skicka till ${suiteName()}-flik`, 'Deck (slide)', xferItems)
    ]
   });
   return;
  }
  const sec = el.doc?.sections?.[secEl.dataset.id];
  if (!sec) return;
  const secNotes = Object.values(el.doc?.notes || {}).filter(n => n.sectionId === sec.id);
  const xferItems = secNotes.length
   ? secNotes.flatMap(n => el.noteToTransferItems(n))
   : [
      {
       kind: 'heading',
       title: sec.title || 'Sektion',
       color: sec.color || '#fef08a',
       sourceTool: 'whiteboard',
       sourceRoomId: el.boardId,
       sourceEntityId: sec.id
      }
     ];
  openContextMenu(el.root, {
   x: e.clientX,
   y: e.clientY,
   title: `Sektion: ${sec.title || 'Sektion'}`,
   items: buildSendMenuItems(el, 'Skicka sektion till', 'Deck (slides)', xferItems)
  });
 });
}

function bindTableAndChecklistHost(el, host) {
 host.addEventListener('input', e => {
  const target = e.target;
  if (!isInputElement(target)) return;
  if (target.dataset.btblHdr || target.dataset.btblCell || target.dataset.btblTitle || target.dataset.bchkTitle) {
   const nid = target.dataset.btblHdr || target.dataset.btblCell || target.dataset.btblTitle || target.dataset.bchkTitle;
   const note = el.doc?.notes?.[nid];
   if (!canEditCard(el, note)) return;
   const patch = {};
   if (target.dataset.btblTitle || target.dataset.bchkTitle) patch.title = target.value;
   else if (target.dataset.btblHdr) {
    const headers = [...(note.headers || [])];
    headers[Number(target.dataset.col)] = target.value;
    patch.headers = headers;
   } else if (target.dataset.btblCell) {
    const rows = (note.rows || []).map(r => [...r]);
    const ri = Number(target.dataset.row);
    const ci = Number(target.dataset.col);
    if (!rows[ri]) rows[ri] = [];
    rows[ri][ci] = target.value;
    patch.rows = rows;
   }
   scheduleCardPatch(el, nid, patch);
   return;
  }
  if (target.dataset.bchkText) {
   const nid = target.dataset.bchkText;
   const itemId = target.dataset.itemId;
   const note = el.doc?.notes?.[nid];
   if (!canEditCard(el, note)) return;
   scheduleCardPatch(el, nid, {items: getChecklistItems(note).map(it => (it.id === itemId ? {...it, text: target.value} : it))});
  }
 });

 host.addEventListener('change', e => {
  const target = e.target;
  if (!isInputElement(target) || !target.dataset.bchkToggle) return;
  const nid = target.dataset.bchkToggle;
  const note = el.doc?.notes?.[nid];
  if (!canEditCard(el, note)) return;
  const items = getChecklistItems(note).map(it => (it.id === target.dataset.itemId ? {...it, done: target.checked} : it));
  void el.op({type: 'note.update', id: nid, patch: {items}});
 });

 host.addEventListener('keydown', async e => {
  if (handleBoardTimerKeydown(el, e)) return;
  const target = e.target;
  if (
   isInputElement(target) &&
   (target.dataset.btblCell ||
    target.dataset.btblGhost ||
    target.dataset.btblTitle ||
    target.dataset.btblHdr ||
    target.dataset.bchkTitle ||
    target.dataset.bchkText) &&
   (((e.ctrlKey || e.metaKey) && e.key === 'Enter') || e.key === 'Escape')
  ) {
   if (el.root?.querySelector?.('.suite-ref-popover')) return;
   stopKeyEvent(e);
   target.blur?.();
   el.viewport?.focus?.({preventScroll: true});
   return;
  }
  if (isInputElement(target) && target.dataset.btblCell) {
   const nid = target.dataset.btblCell;
   const ri = Number(target.dataset.row);
   const ci = Number(target.dataset.col);
   const note = el.doc?.notes?.[nid];
   if (!canEditCard(el, note)) return;
   const hdrs = getTableHeaders(note);
   const rows = cloneRows(note.rows, [hdrs.map(() => '')]);
   if (!rows[ri]) rows[ri] = hdrs.map(() => '');
   rows[ri][ci] = target.value;
   if (e.key === 'Tab' && !e.shiftKey && ri === rows.length - 1 && ci === hdrs.length - 1) {
    stopKeyEvent(e);
    rows.push(hdrs.map(() => ''));
    await commitCardPatch(el, nid, {rows, h: computeTableHeight(rows.length, note.h, true)});
    focusField(el, `[data-btbl-cell="${nid}"][data-row="${ri + 1}"][data-col="0"]`);
    return;
   }
   if (e.key === 'Enter' && !e.shiftKey) {
    stopKeyEvent(e);
    if (ri + 1 >= rows.length) {
     rows.push(hdrs.map(() => ''));
     await commitCardPatch(el, nid, {rows, h: computeTableHeight(rows.length, note.h, true)});
    } else await commitCardPatch(el, nid, {rows}, {force: false, render: false});
    focusField(el, `[data-btbl-cell="${nid}"][data-row="${ri + 1}"][data-col="${ci}"]`);
    return;
   }
  }
  if (isInputElement(target) && target.dataset.btblGhost) {
   const nid = target.dataset.btblGhost;
   const ci = Number(target.dataset.col);
   const note = el.doc?.notes?.[nid];
   if (!canEditCard(el, note)) return;
   if (e.key === 'Enter' || (e.key === 'Tab' && !e.shiftKey && target.value.trim() !== '')) {
    stopKeyEvent(e);
    const hdrs = getTableHeaders(note);
    const rows = cloneRows(note.rows);
    const nextRi = rows.length;
    rows.push(hdrs.map((_, idx) => (idx === ci ? target.value : '')));
    await commitCardPatch(el, nid, {rows, h: computeTableHeight(rows.length, note.h, true)});
    focusField(el, `[data-btbl-cell="${nid}"][data-row="${nextRi}"][data-col="${e.key === 'Tab' && ci + 1 < hdrs.length ? ci + 1 : ci}"]`);
    return;
   }
  }
  if (isInputElement(target) && target.dataset.bchkTitle) {
   if (e.key === 'Enter' && !e.shiftKey) {
    stopKeyEvent(e);
    const nid = target.dataset.bchkTitle;
    const note = el.doc?.notes?.[nid];
    if (canEditCard(el, note) && target.value !== (note.title || '')) {
     await commitCardPatch(el, nid, {title: target.value}, {force: false, render: false});
    }
    focusField(el, `[data-bchk-text="${nid}"]`);
   }
   return;
  }
  if (isInputElement(target) && target.dataset.bchkText) {
   const nid = target.dataset.bchkText;
   const itemId = target.dataset.itemId;
   const note = el.doc?.notes?.[nid];
   if (!canEditCard(el, note)) return;
   if (e.key === 'Enter' && !e.shiftKey) {
    stopKeyEvent(e);
    const list = [...getChecklistItems(note)];
    const idx = list.findIndex(it => it.id === itemId);
    const nextId = newId('chk');
    const nextList = list.map(it => (it.id === itemId ? {...it, text: target.value} : it));
    nextList.splice(idx >= 0 ? idx + 1 : nextList.length, 0, {id: nextId, text: '', done: false});
    await commitCardPatch(el, nid, {items: nextList, h: computeChecklistHeight(nextList.length, note.h)});
    focusField(el, `[data-bchk-text="${nid}"][data-item-id="${nextId}"]`);
    return;
   }
   if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && !e.altKey) {
    const inputs = [...(target.closest?.('.b-chk-list')?.querySelectorAll?.('[data-bchk-text]') ?? [])];
    const nextEl = /** @type {HTMLElement | undefined} */ (inputs[inputs.indexOf(target) + (e.key === 'ArrowDown' ? 1 : -1)]);
    if (nextEl) {
     stopKeyEvent(e);
     nextEl.focus?.({preventScroll: true});
    }
    return;
   }
   if (e.key === 'Backspace' && target.value === '') {
    const list = [...getChecklistItems(note)];
    if (list.length <= 1) return;
    stopKeyEvent(e);
    const idx = list.findIndex(it => it.id === itemId);
    const prevId = list[Math.max(0, idx - 1)]?.id;
    await commitCardPatch(el, nid, {items: list.filter(it => it.id !== itemId)});
    if (prevId) focusField(el, `[data-bchk-text="${nid}"][data-item-id="${prevId}"]`);
   }
  }
 });

 host.addEventListener('focusout', e => {
  const target = e.target;
  if (!isInputElement(target)) return;
  if (target.dataset.bchkText) {
   const nid = target.dataset.bchkText;
   const note = el.doc?.notes?.[nid];
   if (!canEditCard(el, note)) return;
   const list = getChecklistItems(note);
   const cur = list.find(it => it.id === target.dataset.itemId);
   if (cur && cur.text !== target.value) {
    void commitCardPatch(el, nid, {items: list.map(it => (it.id === target.dataset.itemId ? {...it, text: target.value} : it))}, {force: false, render: false});
   }
  } else if (target.dataset.bchkTitle || target.dataset.btblTitle) {
   const nid = target.dataset.bchkTitle || target.dataset.btblTitle;
   const note = el.doc?.notes?.[nid];
   if (canEditCard(el, note) && (note.title || '') !== target.value) {
    void commitCardPatch(el, nid, {title: target.value}, {force: false, render: false});
   }
  } else if (target.dataset.btblGhost && target.value.trim() !== '') {
   const nid = target.dataset.btblGhost;
   const ci = Number(target.dataset.col);
   const note = el.doc?.notes?.[nid];
   if (canEditCard(el, note)) {
    const hdrs = getTableHeaders(note);
    const rows = cloneRows(note.rows);
    rows.push(hdrs.map((_, idx) => (idx === ci ? target.value : '')));
    void commitCardPatch(el, nid, {rows, h: computeTableHeight(rows.length, note.h, true)}, {render: false});
   }
  }
 });

 host.addEventListener('submit', e => handleBoardTimerSubmit(el, e));
 host.addEventListener('click', async e => {
  if (e.target.closest?.('[data-local-qr-close], [data-local-qr-copy]')) return;
  if (handleBoardTimerClick(el, e)) return;
  if (e.target.closest?.('[data-open-qr]')) {
   if (host === el.pinnedHud && el._suppressHudClick) {
    el._suppressHudClick = false;
    return;
   }
   e.stopPropagation();
   openShare(el);
   return;
  }
  const cardActEl = e.target.closest?.('[data-bcard-act]');
  if (cardActEl) {
   e.stopPropagation();
   const act = cardActEl.dataset.bcardAct;
   const nid = cardActEl.dataset.nid;
   const note = el.doc?.notes?.[nid];
   if (!canEditCard(el, note)) return;
   if (act === 'tbl-add-row') {
    const nextIdx = (note.rows || []).length;
    const rows = [...(note.rows || []), Array.from({length: Math.max(1, (note.headers || []).length)}, () => '')];
    await commitCardPatch(el, nid, {rows, h: computeTableHeight(rows.length, note.h, true)});
    focusField(el, `[data-btbl-cell="${nid}"][data-row="${nextIdx}"][data-col="0"]`);
   } else if (act === 'tbl-add-col') {
    const nextCol = (note.headers || []).length;
    await commitCardPatch(el, nid, {headers: [...(note.headers || []), `Kol ${nextCol + 1}`], rows: (note.rows || []).map(r => [...r, ''])});
    focusField(el, `[data-btbl-hdr="${nid}"][data-col="${nextCol}"]`)?.select?.();
   } else if (act === 'tbl-del-row' && (note.rows || []).length > 1) {
    const rows = (note.rows || []).filter((_, i) => i !== Number(cardActEl.dataset.row));
    await commitCardPatch(el, nid, {rows, h: computeTableHeight(rows.length, 260, true)});
   } else if (act === 'tbl-del-col' && (note.headers || []).length > 1) {
    const ci = Number(cardActEl.dataset.col);
    await commitCardPatch(el, nid, {
     headers: (note.headers || []).filter((_, i) => i !== ci),
     rows: (note.rows || []).map(r => r.filter((_, i) => i !== ci))
    });
   } else if (act === 'chk-add') {
    const nextId = newId('chk');
    const items = [...getChecklistItems(note), {id: nextId, text: '', done: false}];
    await commitCardPatch(el, nid, {items, h: computeChecklistHeight(items.length, note.h)});
    focusField(el, `[data-bchk-text="${nid}"][data-item-id="${nextId}"]`);
   } else if (act === 'chk-del' && getChecklistItems(note).length > 1) {
    await commitCardPatch(el, nid, {items: getChecklistItems(note).filter(it => it.id !== cardActEl.dataset.itemId)});
   }
   return;
  }
  const btn = e.target.closest?.('[data-act]');
  if (btn) {
   if (host === el.pinnedHud) e.stopPropagation();
   el.noteAction(btn.dataset.act, btn.closest('.note')?.dataset.id, btn);
   return;
  }
  const scBtn = e.target.closest?.('[data-open-shortcut]');
  if (scBtn) {
   e.stopPropagation();
   const n = el.doc?.notes?.[scBtn.dataset.openShortcut];
   if (n?.shortcut)
    el.dispatchEvent(
     new CustomEvent('studio-open-room', {
      bubbles: true,
      composed: true,
      detail: {tool: n.shortcut.targetTool, roomId: n.shortcut.targetRoomId, sliceId: n.shortcut.sliceId, label: n.shortcut.label}
     })
    );
  }
 });
}

export function bindTableAndChecklistInputs(el, hostOrHosts = [el.viewport, el.pinnedHud]) {
 const hosts = Array.isArray(hostOrHosts) ? hostOrHosts : [hostOrHosts];
 for (const host of hosts) {
  if (!host || boundTableChecklistHosts.has(host)) continue;
  boundTableChecklistHosts.add(host);
  bindTableAndChecklistHost(el, host);
 }
}

export function bindBoardHudInputsAndKeys(el) {
 const vp = el.viewport;
 bindPinnedHudEvents(el);
 bindViewportDblClickAndContextMenu(el, vp);
 bindTableAndChecklistInputs(el, [vp, el.pinnedHud]);
 if (vp && !boundViewportKeyHosts.has(vp)) {
  boundViewportKeyHosts.add(vp);
  vp.addEventListener('keydown', e => {
   if (isEventInsideSuiteModal(e)) return;
   el.lastActivityAt = Date.now();
   if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
    stopKeyEvent(e);
    return el.openSearch();
   }
   if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    stopKeyEvent(e);
    return openInserter(el);
   }
   const path = e.composedPath ? e.composedPath() : [e.target];
   if (
    e.target?.closest?.('.embed-card, textarea, input, select, [contenteditable]') ||
    path.some(n => n instanceof Element && (n.matches?.('textarea, input, select, [contenteditable]') || n.classList?.contains('embed-card')))
   )
    return;
   if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'd') {
    stopKeyEvent(e);
    return void el.duplicateSelectedNotes();
   }
   const id = el.selected;
   const createKindMap = {n: null, N: null, t: 'ticket', T: 'ticket', h: 'heading', H: 'heading', x: 'text', X: 'text'};
   if (Object.hasOwn(createKindMap, e.key)) {
    e.preventDefault();
    const kind = createKindMap[e.key];
    el.createNote(kind ? {kind} : undefined);
   } else if (e.key === '/') {
    e.preventDefault();
    openInserter(el);
   } else if ((e.key === 'Delete' || e.key === 'Backspace') && el.selectedIds.size > 1) {
    e.preventDefault();
    void el.bulkDeleteSelected();
   } else if ((e.key === 'Delete' || e.key === 'Backspace') && id) el.noteAction('delete', id);
   else if (e.key === 'Enter' && id) {
    e.preventDefault();
    el.startEdit(id);
   } else if (e.key === 'Escape') {
    el.hideStackPeek();
    if (el._searchCtrl?.isOpen()) el._searchCtrl.close();
    else if (el.highlightPersonId) el.togglePersonHighlight(null);
    else if (el.connectingFrom) {
     el.connectingFrom = null;
     el.renderConnectHint();
     el.renderConnectors();
    } else if (el.selectedConnector) {
     el.selectedConnector = null;
     el.renderConnBar();
     el.renderConnectors();
    } else if (el.selectedIds.size > 0 || el.selected) el.select(null);
    else if (el.activeSectionId) el.setActiveSection(null);
   } else if ((e.key === 'l' || e.key === 'L') && id) el.startConnect(id);
   else if ((e.key === 'Delete' || e.key === 'Backspace') && el.selectedConnector) {
    const cid = el.selectedConnector;
    el.selectedConnector = null;
    el.op({type: 'connector.delete', id: cid});
   } else if (e.key === 'c' && id) el.noteAction('claim', id);
   else if (e.key === 'p' && id) el.noteAction('pick', id);
   else if (e.key === '0') el.fit();
   else if (e.key === '+') el.zoomAt(1.2);
   else if (e.key === '-') el.zoomAt(1 / 1.2);
   else if (e.key.startsWith('Arrow') && id) {
    const n = el.doc.notes[id];
    const step = e.shiftKey ? 40 : 10;
    e.preventDefault();
    el.op({
     type: 'note.update',
     id,
     patch: {
      x: n.x + (e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0),
      y: n.y + (e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0)
     }
    });
   }
  });
 }
 el._unbindHistory?.();
 el._unbindHistory = el.boardEl ? bindHistoryShortcuts(el.boardEl, {onUndo: () => el.undo(), onRedo: () => el.redo(), onSave: () => el.saveNow()}) : null;
}
