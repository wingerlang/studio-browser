// Realtidsanslutning, op-utskick, ångra-historik och list-återställning för Concept | Notes.

import {connectRealtime} from '../../realtime/client.mjs';
import {bindRemoteBatchUndo, loadViewState, saveViewState} from '../../suite/tokens.mjs';
import {applyNotesOp, applyNotesPatch} from '../model.mjs';
import {resolveListBackspaceAction} from '../parsers.mjs';

export function connectNotesRealtime(el) {
 el.rt?.close?.();
 if (!el.roomId) return;
 const wsBase = el.server.replace(/^http/, 'ws');
 const ticket = el.getAttribute('ticket') || undefined;
 const adminKey = el.getAttribute('admin-key') || localStorage.getItem(`emergens.board.admin.${el.roomId}`) || undefined;
 const name = el.getAttribute('name') || localStorage.getItem('emergens.board.name') || 'Deltagare';
 const rt = connectRealtime({
  url: `${wsBase}/ws`,
  room: el.roomId,
  hello: {tool: 'notes', ticket, adminKey, name},
  reducer: {
   apply: (state, op, actor) => {
    const next = applyNotesOp(state, op, actor);
    return next === state ? {ok: false, error: 'Ingen ändring'} : {ok: true, state: next};
   },
   patch: applyNotesPatch
  }
 });
 el.rt = rt;
 bindRemoteBatchUndo(rt, el.history, {
  onBatch: info => {
   if (info?.label) el.showToast(`✓ ${info.label} (Ctrl+Z ångrar)`);
  }
 });
 rt.on('welcome', (msg, initialDoc) => {
  el.me = msg?.me ?? rt.me;
  el.docAccess = msg?.meta?.access ?? el.docAccess;
  el.remotePeers = rt.peers || new Map();
  const doc = initialDoc ?? msg?.doc ?? null;
  const saved = loadViewState(el.roomId);
  el.searchQuery = saved.searchQuery ?? el.searchQuery;
  el.activeTag = saved.activeTag ?? el.activeTag;
  el.doc = doc
   ? {
      ...doc,
      viewMode: saved.viewMode || doc.viewMode,
      activeSectionId: saved.activeSectionId && doc.sections?.[saved.activeSectionId] ? saved.activeSectionId : doc.activeSectionId,
      activePageId: saved.activePageId && doc.pages?.[saved.activePageId] ? saved.activePageId : doc.activePageId
     }
   : doc;
  el.render();
 });
 rt.on('peers', peers => {
  el.remotePeers = peers || new Map();
  el.renderBlockPresence();
  el.updateOnlineChips();
 });
 rt.on('doc', doc => {
  const prevDoc = el.doc;
  const saved = loadViewState(el.roomId);
  el.doc = doc
   ? {
      ...doc,
      viewMode: saved.viewMode || doc.viewMode,
      activeSectionId: saved.activeSectionId && doc.sections?.[saved.activeSectionId] ? saved.activeSectionId : doc.activeSectionId,
      activePageId: saved.activePageId && doc.pages?.[saved.activePageId] ? saved.activePageId : doc.activePageId
     }
   : doc;
  el.emitSourceUpdated();
  el.dispatchEvent(new CustomEvent('studio-activity', {bubbles: true, composed: true, detail: {source: 'notes', room: el.roomId}}));
  if (!el.isEditingFocusedElement()) el.render();
  else el.patchDomFromDoc(prevDoc, el.doc);
 });
 rt.on('signal', (kind, data) => {
  if (kind === 'access-changed' && data?.access) {
   el.docAccess = data.access;
   el.docBar?.sync();
  }
 });
 rt.on('crdt', msg => el.handleRemoteCrdt(msg));
 rt.on('saveState', st => {
  el.saveState = st || 'saved';
  el.updateSaveUi();
 });
}

export function buildNotesUndoEntry(el, op) {
 if (!el.doc || !op?.type) return null;
 const run = o => el.sendOp(o, {skipHistory: true});
 if (op.type === 'note:setTitle') {
  const prevTitle = el.doc.title;
  return {undo: () => run({type: 'note:setTitle', title: prevTitle}), redo: () => run(op)};
 }
 if (op.type === 'note:setTheme') {
  const prevTheme = el.doc.theme;
  return {undo: () => run({type: 'note:setTheme', theme: prevTheme}), redo: () => run(op)};
 }
 if (op.type === 'section:add' && op.id) {
  return {undo: () => run({type: 'section:delete', id: op.id}), redo: () => run(op)};
 }
 if (op.type === 'section:update' && op.id) {
  const prev = el.doc.sections?.[op.id];
  return prev ? {undo: () => run({type: 'section:update', id: op.id, title: prev.title, color: prev.color}), redo: () => run(op)} : null;
 }
 if (op.type === 'page:add' && op.id) {
  return {undo: () => run({type: 'page:delete', id: op.id}), redo: () => run(op)};
 }
 if (op.type === 'page:update' && op.id) {
  const prev = el.doc.pages?.[op.id];
  return prev ? {undo: () => run({type: 'page:update', id: op.id, title: prev.title}), redo: () => run(op)} : null;
 }
 if (op.type === 'block:add' && op.pageId && op.id) {
  return {undo: () => run({type: 'block:delete', pageId: op.pageId, blockId: op.id}), redo: () => run(op)};
 }
 if (op.type === 'block:delete' && op.pageId && op.blockId) {
  const blk = el.doc.pages?.[op.pageId]?.blocks?.find(b => b.id === op.blockId);
  if (!blk) return null;
  const copy = structuredClone(blk);
  return {undo: () => run({type: 'block:add', pageId: op.pageId, ...copy}), redo: () => run(op)};
 }
 if (op.type === 'block:update' && op.pageId && op.blockId) {
  const blk = el.doc.pages?.[op.pageId]?.blocks?.find(b => b.id === op.blockId);
  if (!blk) return null;
  const copy = structuredClone(blk);
  return {undo: () => run({type: 'block:update', pageId: op.pageId, blockId: op.blockId, ...copy}), redo: () => run(op)};
 }
 return null;
}

export function sendNotesOp(el, op, {skipHistory = false, fromLiveSync = false} = {}) {
 let preparedOp = op;
 if (op?.type === 'page:add' && !op.id) {
  preparedOp = {...op, id: `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`};
 } else if (op?.type === 'block:add' && !op.id) {
  preparedOp = {...op, id: `b_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`};
 }
 const prevDoc = el.doc;
 const undoEntry = skipHistory ? null : buildNotesUndoEntry(el, preparedOp);
 el.dispatchEvent(new CustomEvent('studio-activity', {bubbles: true, composed: true, detail: {source: 'notes', room: el.roomId, op: preparedOp?.type}}));
 const next = applyNotesOp(prevDoc, preparedOp, el.me || {id: 'local', name: 'Jag', role: 'admin'});
 if (next !== prevDoc) {
  el.doc = next;
  if (undoEntry) el.history?.push(undoEntry);
  if (!el.rt?.flushNow && el.saveState === 'saved') el.saveState = 'dirty';
 }
 saveViewState(el.roomId, {
  viewMode: el.doc?.viewMode,
  activeSectionId: el.doc?.activeSectionId,
  activePageId: el.doc?.activePageId,
  searchQuery: el.searchQuery,
  activeTag: el.activeTag
 });
 el.rt?.op?.(preparedOp);
 el.emitSourceUpdated();
 if (fromLiveSync && next !== prevDoc) {
  if (preparedOp?.blockId) {
   el._liveUpdatedBlockIds.add(preparedOp.blockId);
   clearTimeout(el._livePulseTimer);
   el._livePulseTimer = setTimeout(() => {
    el._liveUpdatedBlockIds.clear();
    el.shell?.querySelectorAll?.('.n-block.is-live-pulse')?.forEach(node => node.classList.remove('is-live-pulse'));
   }, 700);
  }
  if (!el.isEditingFocusedElement()) {
   el.render();
  } else {
   el.patchDomFromDoc(prevDoc, el.doc);
   el.updateSaveUi();
  }
  return;
 }
 const shouldRenderBlockUpdate = preparedOp.type === 'block:update' && (preparedOp.kind !== undefined || preparedOp.liveRef !== undefined);
 if (preparedOp.type === 'widget.update') {
  if (!el.isEditingFocusedElement()) el.render();
  else el.patchDomFromDoc(el.doc, el.doc);
 } else if (
  shouldRenderBlockUpdate ||
  (preparedOp.type !== 'block:update' &&
   preparedOp.type !== 'page:update' &&
   preparedOp.type !== 'block:updateCheckItem' &&
   preparedOp.type !== 'block:updateBulletItem')
 ) {
  el.render();
 } else {
  el.updateSaveUi();
 }
}

export function revertNotesListBlockToParagraph(el, {pageId, blockId, itemId, currentValue = '', act = null}) {
 const page = el.doc?.pages?.[pageId];
 const blk = page?.blocks?.find(b => b.id === blockId);
 if (!blk) return false;
 const resolved =
  act ||
  resolveListBackspaceAction({
   items: blk.items || [],
   itemId,
   value: currentValue,
   selectionStart: 0,
   selectionEnd: 0,
   lastAutoConverted: el._lastAutoConverted,
   pageId,
   blockId
  });
 if (resolved.action !== 'revert-to-paragraph') return false;
 el._lastAutoConverted = null;
 if (resolved.suppressTrigger) el._suppressedAutoListBlocks.add(`${blockId}:${resolved.suppressTrigger}`);
 el.textSync?.clear?.();
 el._crdtMap.delete(`${pageId}:${blockId}`);
 el.sendOp({type: 'block:update', pageId, blockId, kind: 'paragraph', text: resolved.text});
 requestAnimationFrame(() => {
  const ce = el.root.querySelector(`[data-ce-blk="${blockId}"][data-page-id="${pageId}"]`);
  if (!ce) return;
  ce.focus();
  try {
   const sel = el.root?.getSelection?.() || globalThis.getSelection?.();
   const range = document.createRange();
   range.selectNodeContents(ce);
   range.collapse(!resolved.caretAtEnd);
   sel?.removeAllRanges?.();
   sel?.addRange?.(range);
  } catch {
   // ignore selection errors
  }
 });
 return true;
}
