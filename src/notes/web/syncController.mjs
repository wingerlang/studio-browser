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
   el.syncHistoryButtons?.();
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
  const fork = doc?.lastAutoFork;
  if (fork && fork.actorId && fork.actorId === el.me?.id && Number(fork.at) > Number(el._lastHandledAutoForkAt || 0)) {
   el._lastHandledAutoForkAt = Number(fork.at);
   el.render();
   el.showToast?.('↳ Stycket hann fyllas i — din text placerades direkt under');
   requestAnimationFrame(() => {
    const nextCe = el.root?.querySelector?.(`[data-ce-blk="${fork.newBlockId}"][data-page-id="${fork.pageId}"]`);
    nextCe?.focus?.();
   });
   return;
  }
  if (!el.isEditingFocusedElement()) el.render();
  else {
   el.patchDomFromDoc(prevDoc, el.doc);
   el.syncHistoryButtons?.();
  }
 });
 rt.on('signal', (kind, data) => {
  if (kind === 'notes-editing') {
   el.renderBlockPresence?.();
   return;
  }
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
  if (!(el.me?.role === 'admin' || el.isAdmin)) return null;
  return {undo: () => run({type: 'section:delete', sectionId: op.id}), redo: () => run(op)};
 }
 if (op.type === 'section:delete') {
  const sectionId = op.sectionId || op.id;
  const sec = sectionId ? el.doc.sections?.[sectionId] : null;
  if (!sec || Object.keys(el.doc.sections || {}).length <= 1 || !(el.me?.role === 'admin' || el.isAdmin)) return null;
  const secCopy = structuredClone(sec);
  const prevActiveSecId = el.doc.activeSectionId;
  const movedPageIds = Object.values(el.doc.pages || {})
   .filter(p => p.sectionId === sectionId)
   .map(p => p.id);
  return {
   undo: () => {
    const ok = run({
     type: 'section:add',
     id: sectionId,
     title: secCopy.title,
     color: secCopy.color,
     order: secCopy.order,
     createdAt: secCopy.createdAt,
     preserveActiveSection: prevActiveSecId !== sectionId
    });
    if (!ok) return false;
    for (const pid of movedPageIds) {
     run({type: 'page:update', pageId: pid, sectionId});
    }
    return true;
   },
   redo: () => run({type: 'section:delete', sectionId})
  };
 }
 if (op.type === 'section:update') {
  const sectionId = op.sectionId || op.id;
  const prev = sectionId ? el.doc.sections?.[sectionId] : null;
  return prev
   ? {
      undo: () => run({type: 'section:update', sectionId, title: prev.title, color: prev.color}),
      redo: () => run({...op, sectionId})
     }
   : null;
 }
 if (op.type === 'page:add' && op.id) {
  return {undo: () => run({type: 'page:delete', pageId: op.id}), redo: () => run(op)};
 }
 if (op.type === 'page:update') {
  const pageId = op.pageId || op.id;
  const prev = pageId ? el.doc.pages?.[pageId] : null;
  if (!prev) return null;
  const snap = {
   title: prev.title,
   color: prev.color,
   sectionId: prev.sectionId,
   pinned: Boolean(prev.pinned),
   archived: Boolean(prev.archived),
   tags: Array.isArray(prev.tags) ? [...prev.tags] : []
  };
  return {
   undo: () => run({type: 'page:update', pageId, ...snap}),
   redo: () => run({...op, pageId})
  };
 }
 if (op.type === 'page:delete') {
  const pageId = op.pageId || op.id;
  const prev = pageId ? el.doc.pages?.[pageId] : null;
  if (!prev) return null;
  const copy = structuredClone(prev);
  const wasActivePage = el.doc.activePageId === pageId;
  return {
   undo: () => run({type: 'page:add', ...copy, id: pageId, restore: true, preserveActivePage: !wasActivePage}),
   redo: () => run({type: 'page:delete', pageId})
  };
 }
 if (op.type === 'page:togglePin' && op.pageId) {
  const prev = el.doc.pages?.[op.pageId];
  if (!prev) return null;
  const prevPinned = Boolean(prev.pinned);
  return {undo: () => run({type: 'page:update', pageId: op.pageId, pinned: prevPinned}), redo: () => run(op)};
 }
 if (op.type === 'page:setColor' && op.pageId) {
  const prev = el.doc.pages?.[op.pageId];
  if (!prev) return null;
  const prevColor = prev.color;
  return {undo: () => run({type: 'page:setColor', pageId: op.pageId, color: prevColor}), redo: () => run(op)};
 }
 if ((op.type === 'page:addTag' || op.type === 'page:removeTag') && op.pageId) {
  const prev = el.doc.pages?.[op.pageId];
  if (!prev) return null;
  const prevTags = Array.isArray(prev.tags) ? [...prev.tags] : [];
  return {undo: () => run({type: 'page:update', pageId: op.pageId, tags: prevTags}), redo: () => run(op)};
 }
 if (op.type === 'block:add' && op.id) {
  const pageId = op.pageId || el.doc.activePageId || Object.keys(el.doc.pages || {})[0];
  if (!pageId) return null;
  return {undo: () => run({type: 'block:delete', pageId, blockId: op.id}), redo: () => run({...op, pageId})};
 }
 if (op.type === 'block:delete' && op.pageId && op.blockId) {
  const blocks = el.doc.pages?.[op.pageId]?.blocks || [];
  const index = blocks.findIndex(b => b.id === op.blockId);
  if (index < 0) return null;
  const copy = structuredClone(blocks[index]);
  return {undo: () => run({type: 'block:add', pageId: op.pageId, ...copy, index}), redo: () => run(op)};
 }
 if (op.type === 'block:update' && op.pageId && op.blockId) {
  const blk = el.doc.pages?.[op.pageId]?.blocks?.find(b => b.id === op.blockId);
  if (!blk) return null;
  const copy = structuredClone(blk);
  const undoOp = {type: 'block:update', pageId: op.pageId, blockId: op.blockId, ...copy};
  if (op.liveRef !== undefined && !copy.liveRef) undoOp.liveRef = null;
  if (op.w !== undefined && copy.w === undefined) undoOp.w = null;
  if (op.h !== undefined && copy.h === undefined) undoOp.h = null;
  if (op.align !== undefined && copy.align === undefined) undoOp.align = null;
  return {undo: () => run(undoOp), redo: () => run(op)};
 }
 if (op.type === 'block:move' && op.pageId && op.blockId && (!op.targetPageId || op.targetPageId === op.pageId)) {
  const blocks = el.doc.pages?.[op.pageId]?.blocks || [];
  const oldIndex = blocks.findIndex(b => b.id === op.blockId);
  if (oldIndex < 0) return null;
  return {undo: () => run({type: 'block:move', pageId: op.pageId, blockId: op.blockId, targetIndex: oldIndex}), redo: () => run(op)};
 }
 if (op.type === 'block:toggleCheck' && op.pageId && op.blockId && op.itemId) {
  const item = el.doc.pages?.[op.pageId]?.blocks?.find(b => b.id === op.blockId)?.items?.find(i => i.id === op.itemId);
  if (!item) return null;
  const prevDone = Boolean(item.done);
  return {
   undo: () => run({type: 'block:updateCheckItem', pageId: op.pageId, blockId: op.blockId, itemId: op.itemId, done: prevDone}),
   redo: () => run(op)
  };
 }
 if (op.type === 'block:addCheckItem' && op.pageId && op.blockId && op.itemId) {
  return {undo: () => run({type: 'block:deleteCheckItem', pageId: op.pageId, blockId: op.blockId, itemId: op.itemId}), redo: () => run(op)};
 }
 if (op.type === 'block:deleteCheckItem' && op.pageId && op.blockId && op.itemId) {
  const blk = el.doc.pages?.[op.pageId]?.blocks?.find(b => b.id === op.blockId);
  if (!blk?.items?.some(i => i.id === op.itemId)) return null;
  const prevItems = structuredClone(blk.items);
  return {undo: () => run({type: 'block:update', pageId: op.pageId, blockId: op.blockId, items: prevItems}), redo: () => run(op)};
 }
 if (op.type === 'block:updateCheckItem' && op.pageId && op.blockId && op.itemId) {
  const item = el.doc.pages?.[op.pageId]?.blocks?.find(b => b.id === op.blockId)?.items?.find(i => i.id === op.itemId);
  if (!item) return null;
  const copy = structuredClone(item);
  return {
   undo: () =>
    run({
     type: 'block:updateCheckItem',
     pageId: op.pageId,
     blockId: op.blockId,
     itemId: op.itemId,
     text: copy.text,
     done: copy.done,
     owner: copy.owner,
     deadline: copy.deadline
    }),
   redo: () => run(op)
  };
 }
 if (op.type === 'block:addBulletItem' && op.pageId && op.blockId && op.itemId) {
  return {undo: () => run({type: 'block:deleteBulletItem', pageId: op.pageId, blockId: op.blockId, itemId: op.itemId}), redo: () => run(op)};
 }
 if (op.type === 'block:deleteBulletItem' && op.pageId && op.blockId && op.itemId) {
  const blk = el.doc.pages?.[op.pageId]?.blocks?.find(b => b.id === op.blockId);
  if (!blk?.items?.some(i => i.id === op.itemId)) return null;
  const prevItems = structuredClone(blk.items);
  return {undo: () => run({type: 'block:update', pageId: op.pageId, blockId: op.blockId, items: prevItems}), redo: () => run(op)};
 }
 if (op.type === 'block:updateBulletItem' && op.pageId && op.blockId && op.itemId) {
  const item = el.doc.pages?.[op.pageId]?.blocks?.find(b => b.id === op.blockId)?.items?.find(i => i.id === op.itemId);
  if (!item) return null;
  const prevText = item.text;
  return {
   undo: () => run({type: 'block:updateBulletItem', pageId: op.pageId, blockId: op.blockId, itemId: op.itemId, text: prevText}),
   redo: () => run(op)
  };
 }
 if (op.type === 'block:addTableCol' && op.pageId && op.blockId) {
  const blk = el.doc.pages?.[op.pageId]?.blocks?.find(b => b.id === op.blockId);
  if (!blk) return null;
  const prevHeaders = structuredClone(blk.headers || []);
  const prevRows = structuredClone(blk.rows || []);
  return {undo: () => run({type: 'block:update', pageId: op.pageId, blockId: op.blockId, headers: prevHeaders, rows: prevRows}), redo: () => run(op)};
 }
 return null;
}

export function sendNotesOp(el, op, {skipHistory = false, fromLiveSync = false} = {}) {
 let preparedOp = op;
 if (op?.type === 'section:add' && !op.id) {
  preparedOp = {...op, id: `sec_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`};
 } else if (op?.type === 'page:add' && !op.id) {
  preparedOp = {...op, id: `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`};
 } else if (op?.type === 'block:add' && !op.id) {
  preparedOp = {...op, id: `b_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`};
 } else if (op?.type === 'block:addCheckItem' && !op.itemId) {
  preparedOp = {...op, itemId: `chk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`};
 } else if (op?.type === 'block:addBulletItem' && !op.itemId) {
  preparedOp = {...op, itemId: `bul_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`};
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
  return true;
 }
 const shouldRenderBlockUpdate = preparedOp.type === 'block:update' && (preparedOp.kind !== undefined || preparedOp.liveRef !== undefined);
 const shouldRenderPageUpdate =
  preparedOp.type === 'page:update' &&
  (preparedOp.sectionId !== undefined ||
   preparedOp.color !== undefined ||
   preparedOp.pinned !== undefined ||
   preparedOp.archived !== undefined ||
   preparedOp.tags !== undefined);
 if (preparedOp.type === 'widget.update') {
  if (!el.isEditingFocusedElement()) el.render();
  else el.patchDomFromDoc(el.doc, el.doc);
 } else if (
  (skipHistory && next !== prevDoc) ||
  shouldRenderBlockUpdate ||
  shouldRenderPageUpdate ||
  (preparedOp.type !== 'block:update' &&
   preparedOp.type !== 'page:update' &&
   preparedOp.type !== 'block:updateCheckItem' &&
   preparedOp.type !== 'block:updateBulletItem')
 ) {
  el.render();
 } else {
  el.updateSaveUi();
 }
 return next !== prevDoc;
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
