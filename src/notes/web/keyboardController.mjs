// Tangentbordsgenvägar, sökfiltrering och bulk-hantering för Concept | Notes.

import {isToolElementActiveForClipboard} from '../../suite/clipboardHistory.mjs';
import {isEventInsideSuiteModal} from '../../suite/commandPalette.mjs';
import {PERSON_CHIP_VIEWS, PERSON_CHIP_VIEW_LABELS, rewritePersonViewsInText, serializeRichEditable, textHasPersonChips} from '../../suite/conceptChips.mjs';
import {escHtml, getThemePalette, matchesSearchFilter, renderBulkBarHtml} from '../../suite/tokens.mjs';
import {canAddNotes, canEditNotes} from '../model.mjs';

const safeCell = v => (v === null || v === undefined ? '' : String(v));

export function handleNotesKeyDown(el, e) {
 if (isEventInsideSuiteModal(e)) return;
 if ((e.ctrlKey || e.metaKey) && e.altKey && !e.shiftKey && e.key.toLowerCase() === 'v') {
  const composed = e.composedPath ? e.composedPath() : [];
  const active = composed[0] || el.root.activeElement;
  if (composed.includes(el) || el.root.contains(active)) {
   e.preventDefault();
   e.stopPropagation();
   el.openClipboardHistory();
   return;
  }
 }
 if ((e.ctrlKey || e.metaKey) && e.shiftKey && !e.altKey && e.key.toLowerCase() === 'h') {
  const composed = e.composedPath ? e.composedPath() : [];
  const active = composed[0] || el.root.activeElement;
  if (composed.includes(el) || el.root.contains(active)) {
   e.preventDefault();
   e.stopPropagation();
   el.openClipboardHistory();
   return;
  }
 }
 if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
  const composed = e.composedPath ? e.composedPath() : [];
  const active = composed[0] || el.root.activeElement;
  if (composed.includes(el) || el.root.contains(active)) {
   e.preventDefault();
   e.stopPropagation();
   el.openSearch();
   return;
  }
 }
 if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
  const composed = e.composedPath ? e.composedPath() : [];
  const active = composed[0] || el.root.activeElement;
  if (composed.includes(el) || el.root.contains(active)) {
   e.preventDefault();
   e.stopPropagation();
   el.openFinder();
   return;
  }
 }
 if (e.key === 'Escape') {
  if (el.root.querySelector('.suite-ref-popover')) return;
  const composed = e.composedPath ? e.composedPath() : [];
  const active = composed[0] || el.root.activeElement;
  if (!composed.includes(el) && !el.root.contains(active)) return;
  if (el._searchCtrl?.isOpen() && active?.closest?.('.suite-search-bar')) return;
  if (el.themePopOpen) {
   e.preventDefault();
   e.stopPropagation();
   el.themePopOpen = false;
   el.render();
   el.shell?.focus({preventScroll: true});
   return;
  }
  if (el.modalKind) {
   e.preventDefault();
   e.stopPropagation();
   el.modalKind = null;
   el.render();
   el.shell?.focus({preventScroll: true});
   return;
  }
  if (el.editingSectionId) {
   e.preventDefault();
   e.stopPropagation();
   el.editingSectionId = null;
   el.render();
   el.shell?.focus({preventScroll: true});
   return;
  }
  if (active && (active.isContentEditable || active.tagName === 'INPUT' || active.tagName === 'TEXTAREA' || active.tagName === 'SELECT')) {
   e.preventDefault();
   e.stopPropagation();
   el.flushTextOps();
   active.blur?.();
   el.shell?.focus({preventScroll: true});
   return;
  }
  if (el._searchCtrl?.isOpen()) {
   e.preventDefault();
   e.stopPropagation();
   el._searchCtrl.close();
   el.shell?.focus({preventScroll: true});
   return;
  }
  if (el.selectedIds.size || el.selectedBlockIds.size) {
   e.preventDefault();
   e.stopPropagation();
   el.selectedIds = new Set();
   el.selectedBlockIds = new Set();
   el.render();
   el.shell?.focus({preventScroll: true});
   return;
  }
  return;
 }
 if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && !el.modalKind) {
  const composed = e.composedPath ? e.composedPath() : [];
  const active = composed[0] || el.root.activeElement;
  if (!composed.includes(el) && !el.root.contains(active)) return;
  if (el.root.querySelector('.suite-ref-popover')) return;
  const qForm = el.root.querySelector('[data-quick-form]');
  const inQuick = active?.closest?.('[data-quick-form]');
  if (qForm && inQuick) {
   if (!el.doc || !canAddNotes(el.doc, el.me)) return;
   e.preventDefault();
   e.stopPropagation();
   const t = qForm.elements.title.value.trim();
   const quickBodyEl = qForm.querySelector('[data-quick-body]');
   const b = quickBodyEl ? serializeRichEditable(quickBodyEl).trim() : '';
   if (t || b || el.quickImages.length > 0) {
    el._blurAfterQuickSubmit = true;
    qForm.requestSubmit();
   } else {
    active.blur?.();
    el.shell?.focus({preventScroll: true});
   }
   return;
  }
  const isEditing = Boolean(active && (active.isContentEditable || active.matches?.('input, textarea, select, [data-ce-blk], [contenteditable]')));
  if (isEditing) {
   e.preventDefault();
   e.stopPropagation();
   el.flushTextOps();
   active.blur?.();
   el.shell?.focus({preventScroll: true});
   return;
  }
  if (!el.doc || !canAddNotes(el.doc, el.me)) return;
  e.preventDefault();
  e.stopPropagation();
  if (el.doc.viewMode === 'notebook') {
   const pageId = el.doc.activePageId;
   const page = pageId ? el.doc.pages?.[pageId] : null;
   if (!page || !canEditNotes(el.doc, el.me, page)) return;
   const newBlkId = `blk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
   el.sendOp({
    type: 'block:add',
    pageId,
    id: newBlkId,
    kind: 'paragraph',
    text: '',
    index: (page.blocks || []).length
   });
   requestAnimationFrame(() => {
    el.root.querySelector(`[data-ce-blk="${newBlkId}"]`)?.focus();
   });
   return;
  }
  el.createQuickNewPage();
 }
 if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'c') {
  if (isToolElementActiveForClipboard(el, e)) {
   const selText = el.root?.getSelection?.()?.toString?.() || globalThis.getSelection?.()?.toString?.() || '';
   if (!selText.trim()) {
    el.handleCopyEvent(null);
    return;
   }
  }
 }
 if (e.key === '?' && !e.ctrlKey && !e.metaKey && !e.altKey) {
  const composed = e.composedPath ? e.composedPath() : [];
  const active = composed[0] || el.root.activeElement;
  if (!composed.includes(el) && !el.root.contains(active)) return;
  const isEditingField = node =>
   Boolean(
    node &&
     (node.isContentEditable ||
      node.tagName === 'INPUT' ||
      node.tagName === 'TEXTAREA' ||
      node.tagName === 'SELECT' ||
      node.matches?.('input, textarea, select, [contenteditable], [contenteditable="true"]'))
   );
  if (isEditingField(active) || isEditingField(e.target)) return;
  if (
   el.modalKind ||
   el.themePopOpen ||
   el.editingSectionId ||
   el._searchCtrl?.isOpen() ||
   el.root?.querySelector?.('.suite-ref-popover, .suite-context-menu')
  ) {
   return;
  }
  e.preventDefault();
  e.stopPropagation();
  el.openShortcutsModal();
 }
}

export function getNotesSearchPeople(el) {
 const map = new Map();
 for (const p of Object.values(el.doc?.pages || {})) {
  if (p.authorName) map.set(p.authorId || p.authorName, p.authorName);
 }
 for (const peer of el.rt?.peers?.values?.() || []) {
  if (peer?.name) map.set(peer.id || peer.name, peer.name);
 }
 return [...map.entries()].map(([id, name]) => ({id, name}));
}

export function applyNotesSearchState(el) {
 if (!el.shell || !el._searchCtrl) return;
 const active = el._searchCtrl.isActive();
 const f = el._searchCtrl.getState();
 el.shell.dataset.searchActive = active ? 'on' : 'off';
 el.shell.dataset.searchMode = f.mode || 'dim';
 const viewMode = el.doc?.viewMode || 'keep';
 const items = [];
 if (viewMode === 'keep') {
  for (const cardEl of el.shell.querySelectorAll('.n-card[data-card-id]')) {
   const page = el.doc?.pages?.[cardEl.dataset.cardId];
   if (!page) continue;
   const blockKinds = new Set((page.blocks || []).map(b => b.kind));
   const searchText = [
    page.title,
    ...(page.tags || []),
    ...(page.blocks || []).flatMap(b => [b.text, ...(b.items || []).map(i => i.text), ...(b.headers || []), ...(b.rows || []).flat()])
   ]
    .map(safeCell)
    .join(' ');
   const matched =
    !active ||
    matchesSearchFilter(
     {
      searchText,
      type: f.type === 'all' || blockKinds.has(f.type) ? f.type : '__none__',
      authorId: page.authorId || page.authorName,
      authorName: page.authorName
     },
     f
    );
   cardEl.dataset.searchMatch = matched ? 'true' : 'false';
   delete cardEl.dataset.searchCurrent;
   items.push({el: cardEl, matched});
  }
 } else {
  for (const blkEl of el.shell.querySelectorAll('.n-block[data-blk-id]')) {
   const page = el.doc?.pages?.[blkEl.dataset.pageId];
   const blk = page?.blocks?.find(b => b.id === blkEl.dataset.blkId);
   if (!blk) continue;
   const searchText = [blk.text, ...(blk.items || []).map(i => i.text), ...(blk.headers || []), ...(blk.rows || []).flat()].map(safeCell).join(' ');
   const type = blk.kind === 'data_source' ? 'table' : blk.kind;
   const matched =
    !active ||
    matchesSearchFilter(
     {
      searchText,
      type,
      authorId: page?.authorId || page?.authorName,
      authorName: page?.authorName
     },
     f
    );
   blkEl.dataset.searchMatch = matched ? 'true' : 'false';
   delete blkEl.dataset.searchCurrent;
   items.push({el: blkEl, matched});
  }
 }
 const matchedEls = items.filter(it => it.matched).map(it => it.el);
 el._searchCtrl.setStats(active ? matchedEls.length : 0, items.length, el._searchCursor);
 if (active && matchedEls.length) {
  const idx = Math.min(el._searchCursor, matchedEls.length - 1);
  matchedEls[idx].dataset.searchCurrent = 'true';
 }
}

export function buildNotesBulkBarHtml(el, ids, viewMode) {
 const catalog = el._graphCatalog;
 const blockHasPersonChips = blk =>
  Boolean(blk && (textHasPersonChips(blk.text, {catalog}) || (Array.isArray(blk.items) && blk.items.some(it => textHasPersonChips(it?.text, {catalog})))));
 let hasPersonChips = false;
 if (viewMode === 'keep') {
  hasPersonChips = ids.some(pid => {
   const p = el.doc?.pages?.[pid];
   return p && canEditNotes(el.doc, el.me, p) && (p.blocks || []).some(blockHasPersonChips);
  });
 } else {
  const activePage = el.doc?.pages?.[el.doc?.activePageId];
  if (activePage && canEditNotes(el.doc, el.me, activePage)) {
   hasPersonChips = ids.some(bid => blockHasPersonChips((activePage.blocks || []).find(b => b.id === bid)));
  }
 }
 const personSelectHtml = hasPersonChips
  ? `<select class="suite-bulk-btn" data-bulk-person-view aria-label="Byt visningsläge på personer" title="Byt visningsläge för alla personer i markerade objekt"><option value="">Personer: @Handle ▾</option>${PERSON_CHIP_VIEWS.map(v => `<option value="${v}">${escHtml(PERSON_CHIP_VIEW_LABELS[v])}</option>`).join('')}</select>`
  : '';
 const actions = [
  {id: 'to-board', label: '-> Board', title: 'Skicka markerade till Board'},
  {id: 'to-deck', label: '-> Deck', title: 'Skicka markerade till Deck'},
  {
   id: 'delete',
   label: 'Ta bort',
   danger: true,
   title: 'Ta bort markerade'
  }
 ];
 return `<div class="suite-bulk-bar">${renderBulkBarHtml({
  count: ids.length,
  unitLabel: viewMode === 'keep' ? 'kort markerade' : 'block markerade',
  palette: viewMode === 'keep' ? getThemePalette(el.activeThemeId()) : [],
  actions
 })}${personSelectHtml}</div>`;
}

export function bindNotesBulkWrap(el, wrap, ids, viewMode, pageToTransferItems) {
 const catalog = el._graphCatalog;
 wrap.onchange = e => {
  const sel = e.target.closest('[data-bulk-person-view]');
  if (!sel) return;
  e.stopPropagation();
  const nextView = sel.value;
  sel.value = '';
  if (!nextView) return;
  const targetPages =
   viewMode === 'keep'
    ? ids.map(pid => el.doc?.pages?.[pid]).filter(p => p && canEditNotes(el.doc, el.me, p))
    : [el.doc?.pages?.[el.doc?.activePageId]].filter(p => p && canEditNotes(el.doc, el.me, p));
  const ops = [];
  for (const page of targetPages) {
   const blocks = viewMode === 'keep' ? page.blocks || [] : (page.blocks || []).filter(b => ids.includes(b.id));
   for (const blk of blocks) {
    if (typeof blk.text === 'string' && blk.text) {
     const nextText = rewritePersonViewsInText(blk.text, nextView, {
      catalog
     });
     if (nextText !== blk.text)
      ops.push({
       type: 'block:update',
       pageId: page.id,
       blockId: blk.id,
       text: nextText
      });
    }
    for (const it of blk.items || []) {
     if (typeof it?.text === 'string' && it.text) {
      const nextItText = rewritePersonViewsInText(it.text, nextView, {
       catalog
      });
      if (nextItText !== it.text) {
       ops.push({
        type: blk.kind === 'bullets' ? 'block:updateBulletItem' : 'block:updateCheckItem',
        pageId: page.id,
        blockId: blk.id,
        itemId: it.id,
        text: nextItText
       });
      }
     }
    }
   }
  }
  if (!ops.length) return;
  if (typeof el.rt?.batch === 'function') {
   void el.rt.batch(ops, {label: 'Byt visningsläge på personer'});
  } else {
   for (const op of ops) el.sendOp(op);
   el.render();
  }
 };
 wrap.onclick = e => {
  e.stopPropagation();
  const color = e.target.closest('[data-bulk-color]')?.dataset.bulkColor;
  if (color && viewMode === 'keep') {
   for (const pid of ids) el.sendOp({type: 'page:setColor', pageId: pid, color});
   return;
  }
  const act = e.target.closest('[data-bulk-act]')?.dataset.bulkAct;
  if (!act) return;
  if (act === 'clear') {
   el.selectedIds = new Set();
   el.selectedBlockIds = new Set();
   el.render();
  } else if (act === 'delete') {
   if (viewMode === 'keep') {
    const prevActivePageId = el.doc?.activePageId;
    const deleted = [];
    for (const pid of ids) {
     const snap = el.doc?.pages?.[pid];
     if (!snap) continue;
     const before = el.doc;
     el.sendOp({type: 'page:delete', pageId: pid}, {skipHistory: true});
     if (el.doc !== before && !el.doc?.pages?.[pid]) deleted.push(structuredClone(snap));
    }
    if (deleted.length && el.history) {
     el.history.push({
      label: deleted.length > 1 ? `Ta bort ${deleted.length} kort` : 'Ta bort kort',
      undo: () => {
       let changed = false;
       for (const snap of deleted) {
        if (
         el.sendOp(
          {type: 'page:add', ...structuredClone(snap), id: snap.id, restore: true, preserveActivePage: snap.id !== prevActivePageId},
          {skipHistory: true}
         )
        ) {
         changed = true;
        }
       }
       return changed;
      },
      redo: () => {
       let changed = false;
       for (const snap of deleted) {
        if (el.sendOp({type: 'page:delete', pageId: snap.id}, {skipHistory: true})) changed = true;
       }
       return changed;
      }
     });
    }
    el.selectedIds = new Set();
   } else {
    const pageId = el.doc?.activePageId;
    const blocks = pageId ? el.doc?.pages?.[pageId]?.blocks || [] : [];
    const targets = ids
     .map(bid => ({index: blocks.findIndex(b => b.id === bid), blk: blocks.find(b => b.id === bid)}))
     .filter(item => item.index >= 0 && item.blk)
     .sort((a, b) => a.index - b.index);
    const deleted = [];
    if (pageId) {
     for (const {index, blk} of targets) {
      const before = el.doc;
      el.sendOp({type: 'block:delete', pageId, blockId: blk.id}, {skipHistory: true});
      if (el.doc !== before) deleted.push({index, blk: structuredClone(blk)});
     }
    }
    if (deleted.length && el.history) {
     el.history.push({
      label: deleted.length > 1 ? `Ta bort ${deleted.length} block` : 'Ta bort block',
      undo: () => {
       let changed = false;
       for (const {index, blk} of deleted) {
        if (el.sendOp({type: 'block:add', pageId, ...structuredClone(blk), index}, {skipHistory: true})) changed = true;
       }
       return changed;
      },
      redo: () => {
       let changed = false;
       for (const {blk} of deleted) {
        if (el.sendOp({type: 'block:delete', pageId, blockId: blk.id}, {skipHistory: true})) changed = true;
       }
       return changed;
      }
     });
    }
    el.selectedBlockIds = new Set();
   }
   el.render();
   el.syncHistoryButtons?.();
  } else if (act === 'to-board' || act === 'to-deck') {
   const targetTool = act === 'to-board' ? 'whiteboard' : 'deck';
   const items = [];
   if (viewMode === 'keep') {
    for (const pid of ids) {
     const p = el.doc?.pages?.[pid];
     if (p) items.push(...pageToTransferItems(p, el.roomId));
    }
   } else {
    const page = el.doc?.pages?.[el.doc?.activePageId];
    for (const bid of ids) {
     const b = page?.blocks?.find(x => x.id === bid);
     if (b) items.push(...pageToTransferItems({...page, blocks: [b]}, el.roomId));
    }
   }
   el.emitTransfer(targetTool, items, 'copy');
   el.showToast(`${items.length} objekt skickade.`);
  }
 };
}
