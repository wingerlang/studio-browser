// Kirurgisk DOM-patchning och live närvarorendering för Concept | Notes (0 .innerHTML).

import {syncLiveWidgetChipsInPlace} from '../../suite/conceptChips.mjs';
import {escHtml} from '../../suite/tokens.mjs';
import {canEditNotes} from '../model.mjs';
import {humanizeNotesText} from '../report.mjs';
import {pageToTransferItems} from './clipboardController.mjs';
import {bindNotesListAndBlockActions} from './eventsListsAndMedia.mjs';
import {bindNotesNavAndModalEvents} from './eventsNavAndModals.mjs';
import {bindNotesTablesAndSendEvents} from './eventsTablesAndEditor.mjs';
import {PIN_SVG, renderKeepCardPreviewHtml} from './renderViews.mjs';
import {collectRemoteBlockPresence} from './sync.mjs';

const safeCell = v => (v === null || v === undefined ? '' : String(v));

export function handleNotesRemoteCrdt(el, msg) {
 const sep = String(msg?.key || '').indexOf(':');
 if (sep <= 0 || !el.doc?.pages) return;
 const pageId = msg.key.slice(0, sep);
 const blockId = msg.key.slice(sep + 1);
 const page = el.doc.pages[pageId];
 const blk = page?.blocks?.find(b => b.id === blockId);
 if (!blk) return;

 const crdt = el.ensureBlockCrdt(pageId, blockId, blk.text || '');
 const ce =
  el.shell?.querySelector(`[data-ce-blk="${blockId}"][data-page-id="${pageId}"]`) ||
  el.root?.querySelector?.(`[data-ce-blk="${blockId}"][data-page-id="${pageId}"]`);
 let anchor = null;
 if (ce && el.root?.activeElement === ce) {
  const sel = el.root?.getSelection?.() || globalThis.getSelection?.();
  if (sel?.rangeCount) {
   const range = sel.getRangeAt(0);
   if (ce.contains(range.startContainer)) {
    const pre = range.cloneRange();
    pre.selectNodeContents(ce);
    pre.setEnd(range.startContainer, range.startOffset);
    anchor = crdt.captureCaretAnchor(pre.toString().length);
   }
  }
 }

 const res = crdt.applyUpdate(msg.ops || []);
 const nextText = crdt.toString();
 if (!res.changed && nextText === blk.text) return;
 blk.text = nextText;
 el.emitSourceUpdated();

 if (ce && el.root?.activeElement === ce) {
  el._setNodeHtml(ce, el.renderRichNotesHtml(nextText));
  if (anchor && ce.firstChild && ce.firstChild.nodeType === 3) {
   const nextOffset = Math.min(nextText.length, crdt.resolveCaretAnchor(anchor));
   try {
    const sel = el.root?.getSelection?.() || globalThis.getSelection?.();
    const r = document.createRange();
    r.setStart(ce.firstChild, Math.min(nextOffset, ce.firstChild.textContent?.length ?? nextOffset));
    r.collapse(true);
    sel?.removeAllRanges?.();
    sel?.addRange?.(r);
   } catch {
    // tyst vid icke-text-nod
   }
  }
 } else if (!el.isEditingFocusedElement()) {
  el.render();
 }
}

export function renderNotesBlockPresence(el) {
 if (!el.shell) return;
 const {byBlockId, byPageId} = collectRemoteBlockPresence(el.remotePeers, el.me?.id || null);

 el.shell.querySelectorAll('.n-block[data-blk-id]').forEach(blkEl => {
  const peers = byBlockId.get(blkEl.dataset.blkId) || [];
  blkEl.querySelectorAll('.n-presence-chip').forEach(ch => ch.remove());
  if (!peers.length) {
   blkEl.classList.remove('is-remote-active');
   blkEl.style.removeProperty('--peer-color');
   return;
  }
  const lead = peers[0];
  blkEl.classList.add('is-remote-active');
  blkEl.style.setProperty('--peer-color', lead.color);
  const chip = document.createElement('span');
  chip.className = 'n-presence-chip';
  chip.textContent = peers.length === 1 ? `${lead.name} skriver…` : `${lead.name} +${peers.length - 1} skriver…`;
  blkEl.append(chip);
 });

 el.shell.querySelectorAll('.n-nav-item[data-select-page]').forEach(navEl => {
  const peers = byPageId.get(navEl.dataset.selectPage) || [];
  navEl.querySelectorAll('.n-nav-presence-dot').forEach(d => d.remove());
  if (!peers.length) return;
  const dot = document.createElement('span');
  dot.className = 'n-nav-presence-dot';
  dot.style.background = peers[0].color;
  dot.title = peers.map(p => p.name).join(', ');
  navEl.append(dot);
 });
}

export function patchNotesDomFromDoc(el, _prevDoc, nextDoc) {
 if (!el.shell || !nextDoc) return;
 const focused = el.root.activeElement;
 const escSel = v => (globalThis.CSS?.escape ? CSS.escape(String(v)) : String(v).replace(/[^\w-]/g, '\\$&'));

 const topTitle = el.shell.querySelector('.n-title-input');
 if (topTitle && topTitle !== focused && topTitle.value !== safeCell(nextDoc.title)) topTitle.value = safeCell(nextDoc.title);

 const pageListEl = el.shell.querySelector('.n-page-list');
 if (pageListEl) {
  for (const navEl of pageListEl.querySelectorAll('[data-select-page]')) {
   const p = nextDoc.pages?.[navEl.dataset.selectPage];
   const span = navEl.querySelector('span:not(.n-nav-presence-dot)');
   if (p && span) {
    const nextHtml = `${p.pinned ? `<span class="n-pin-ico">${PIN_SVG}</span>` : ''}${escHtml(safeCell(p.title))}`;
    if (span.innerHTML !== nextHtml) el._setNodeHtml(span, nextHtml);
   }
  }
 }

 const page = nextDoc.pages?.[nextDoc.activePageId];
 const editor = el.shell.querySelector('.n-editor');
 if (editor && page) {
  const pageTitleEl = editor.querySelector(`[data-page-title="${escSel(page.id)}"]`);
  if (pageTitleEl && pageTitleEl !== focused && pageTitleEl.value !== safeCell(page.title)) pageTitleEl.value = safeCell(page.title);

  const editable = canEditNotes(nextDoc, el.me, page);
  const blocks = page.blocks || [];
  const nextIds = new Set(blocks.map(b => b.id));
  for (const node of [...editor.querySelectorAll('.n-block[data-blk-id]')]) {
   if (!nextIds.has(node.dataset.blkId) && !node.contains(focused)) node.remove();
  }

  const addBar = editor.querySelector('.n-add-block-bar');
  for (const blk of blocks) {
   const blkEl = editor.querySelector(`.n-block[data-blk-id="${escSel(blk.id)}"]`);
   if (!blkEl) {
    const newEl = el._parseElementHtml(el.renderBlock(page.id, blk, editable));
    if (newEl) {
     editor.insertBefore(newEl, addBar || null);
     bindNotesListAndBlockActions(el, newEl, pageToTransferItems);
     bindNotesTablesAndSendEvents(el, newEl, pageToTransferItems);
     el.bindEventsForContainer(newEl);
     el.bindBlockLiveAndListEvents(newEl);
    }
    continue;
   }
   patchNotesBlockDomNode(el, blkEl, page.id, blk, editable, focused, escSel);
  }
 }

 if ((nextDoc.viewMode || 'keep') === 'keep') {
  for (const card of el.shell.querySelectorAll('.n-card[data-card-id]')) {
   if (card.contains(focused)) continue;
   const p = nextDoc.pages?.[card.dataset.cardId];
   if (!p) continue;
   const titleEl = card.querySelector('.n-card-title');
   if (titleEl && titleEl.textContent !== safeCell(p.title)) titleEl.textContent = safeCell(p.title);
   const previewEl = card.querySelector('.n-card-preview');
   if (previewEl) {
    const editable = canEditNotes(nextDoc, el.me, p);
    const nextPreview = renderKeepCardPreviewHtml(el, p, editable) || '<span style="opacity:0.55">Tom anteckning…</span>';
    if (previewEl.innerHTML !== nextPreview) {
     el._setNodeHtml(previewEl, nextPreview);
     bindNotesNavAndModalEvents(el, previewEl, pageToTransferItems);
     bindNotesListAndBlockActions(el, previewEl, pageToTransferItems);
     el.bindBlockLiveAndListEvents(previewEl);
    }
   }
  }
 }

 renderNotesBlockPresence(el);
 el._liveTicker?.refresh?.();
}

export function patchNotesBlockDomNode(el, blkEl, pageId, blk, editable, focused, escSel) {
 blkEl.classList.toggle('is-live-pulse', el._liveUpdatedBlockIds.has(blk.id));
 const needsStructuralReplace =
  !blkEl.contains(focused) &&
  (Boolean(blk.liveRef) ||
   ((blk.kind === 'table' || blk.kind === 'data_source') &&
    (blkEl.querySelectorAll(`[data-tbl-hdr="${escSel(blk.id)}"]`).length !== (blk.headers || []).length ||
     blkEl.querySelectorAll('tbody tr:not(.n-tbl-ghost)').length !== (blk.rows || []).length)));
 if (needsStructuralReplace) {
  const nextEl = el._parseElementHtml(el.renderBlock(pageId, blk, editable));
  if (nextEl) {
   blkEl.replaceWith(nextEl);
   bindNotesListAndBlockActions(el, nextEl, pageToTransferItems);
   bindNotesTablesAndSendEvents(el, nextEl, pageToTransferItems);
   el.bindEventsForContainer(nextEl);
   el.bindBlockLiveAndListEvents(nextEl);
  }
  return;
 }
 if (blk.kind === 'heading' || blk.kind === 'paragraph') {
  const ce = blkEl.querySelector(`[data-ce-blk="${escSel(blk.id)}"]`);
  if (ce && ce !== focused && !(focused && ce.contains(focused))) {
   const nextHtml = el.renderRichNotesHtml(blk.text);
   if (ce.innerHTML !== nextHtml) el._setNodeHtml(ce, nextHtml);
  } else if (ce) {
   syncLiveWidgetChipsInPlace(ce, {
    catalog: el._graphCatalog,
    getWidgetState: id => el.getWidgetStateValue(id),
    getRoomTimer: id => el.getRoomTimerValue(id),
    getRoomContext: () => el.getRoomContextValue()
   });
  }
  return;
 }
 if (blk.kind === 'checklist') {
  for (const it of blk.items || []) {
   const chk = blkEl.querySelector(`[data-chk-id="${escSel(it.id)}"]`);
   if (chk && chk !== focused && chk.checked !== Boolean(it.done)) chk.checked = Boolean(it.done);
   const txt = blkEl.querySelector(`[data-chk-edit-id="${escSel(it.id)}"]`);
   if (txt && txt !== focused && txt.value !== safeCell(it.text)) txt.value = safeCell(it.text);
   const owner = blkEl.querySelector(`[data-chk-owner-id="${escSel(it.id)}"]`);
   if (owner && owner !== focused && owner.value !== safeCell(it.owner)) owner.value = safeCell(it.owner);
  }
  return;
 }
 if (blk.kind === 'bullets') {
  for (const it of blk.items || []) {
   const txt = blkEl.querySelector(`[data-bul-edit-id="${escSel(it.id)}"]`);
   if (txt && txt !== focused && txt.value !== safeCell(it.text)) txt.value = safeCell(it.text);
  }
  return;
 }
 if (blk.kind === 'table' || blk.kind === 'data_source') {
  const headers = (blk.headers || []).map(safeCell);
  headers.forEach((h, ci) => {
   const inp = blkEl.querySelector(`[data-tbl-hdr="${escSel(blk.id)}"][data-col="${ci}"]`);
   if (inp && inp !== focused && inp.value !== h) inp.value = h;
  });
  (blk.rows || []).forEach((r, ri) => {
   headers.forEach((_, ci) => {
    const inp = blkEl.querySelector(`[data-tbl-cell="${escSel(blk.id)}"][data-row="${ri}"][data-col="${ci}"]`);
    const raw = safeCell(r?.[ci]);
    const val = humanizeNotesText(raw);
    if (inp && inp !== focused) {
     inp.dataset.rawVal = raw;
     if (inp.value !== val) inp.value = val;
    }
   });
  });
 }
}
