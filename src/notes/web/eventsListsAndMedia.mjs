// Checklistor, punktlistor, block-åtgärder, drag/drop och bildhantering för Concept | Notes.

import {flashCopiedElement, pushClipboardEntry} from '../../suite/clipboardHistory.mjs';
import {openMediaViewer} from '../../suite/mediaViewer.mjs';
import {parseQrToken} from '../../suite/liveWidgets.mjs';
import {openShareQrModal} from '../../suite/share.mjs';
import {startCornerResize} from '../../suite/resize.mjs';
import {toggleSelection} from '../../suite/tokens.mjs';
import {canAddNotes, canEditNotes} from '../model.mjs';
import {looksLikeChecklist, parseChecklistText, resolveListBackspaceAction} from '../parsers.mjs';
import {resolveNotesQrBlockInfo} from './renderBlocks.mjs';
import {claimNotesBind, querySelfAndAll} from './sync.mjs';

const TRANSFER_MIME = 'application/x-emergens-studio';
const safeCell = v => (v === null || v === undefined ? '' : String(v));

export function bindNotesListAndBlockActions(el, s, pageToTransferItems) {
 const onClick = (sel, fn) =>
  s.querySelectorAll(sel).forEach(n => {
   if (claimNotesBind(n)) n.addEventListener('click', e => fn(n, e));
  });
 s.querySelectorAll('[data-chk-id]').forEach(cb => {
  if (!claimNotesBind(cb)) return;
  cb.addEventListener('change', () => {
   el.sendOp({type: 'block:toggleCheck', pageId: cb.dataset.chkPage, blockId: cb.dataset.chkBlock, itemId: cb.dataset.chkId});
  });
 });
 s.querySelectorAll('[data-chk-edit-id]').forEach(inp => {
  if (!claimNotesBind(inp)) return;
  const key = `chk:${inp.dataset.chkEditId}`;
  inp.addEventListener('input', () => {
   if (el._lastAutoConverted?.blockId === inp.dataset.chkEditBlock) el._lastAutoConverted = null;
   el.scheduleTextOp(key, {
    type: 'block:updateCheckItem',
    pageId: inp.dataset.chkEditPage,
    blockId: inp.dataset.chkEditBlock,
    itemId: inp.dataset.chkEditId,
    text: inp.value
   });
  });
  inp.addEventListener('keydown', e => {
   if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    e.stopPropagation();
    if (el._lastAutoConverted?.blockId === inp.dataset.chkEditBlock) el._lastAutoConverted = null;
    el.flushTextOps(key);
    const newItemId = `chk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
    el.sendOp({
     type: 'block:addCheckItem',
     pageId: inp.dataset.chkEditPage,
     blockId: inp.dataset.chkEditBlock,
     itemId: newItemId,
     afterItemId: inp.dataset.chkEditId,
     text: ''
    });
    requestAnimationFrame(() => el.root.querySelector(`[data-chk-edit-id="${newItemId}"]`)?.focus());
    return;
   }
   if (e.key === 'Backspace') {
    const pageId = inp.dataset.chkEditPage;
    const blockId = inp.dataset.chkEditBlock;
    const itemId = inp.dataset.chkEditId;
    const blk = el.doc.pages?.[pageId]?.blocks?.find(b => b.id === blockId);
    const act = resolveListBackspaceAction({
     items: blk?.items || [],
     itemId,
     value: inp.value,
     selectionStart: inp.selectionStart ?? inp.value.length,
     selectionEnd: inp.selectionEnd ?? inp.value.length,
     lastAutoConverted: el._lastAutoConverted,
     pageId,
     blockId
    });
    if (act.action === 'revert-to-paragraph') {
     e.preventDefault();
     e.stopPropagation();
     el.flushTextOps(key);
     el.revertListBlockToParagraph({pageId, blockId, itemId, currentValue: inp.value, act});
     return;
    }
    if (act.action === 'delete-item') {
     e.preventDefault();
     e.stopPropagation();
     el.flushTextOps(key);
     el.sendOp({type: 'block:deleteCheckItem', pageId, blockId, itemId});
     requestAnimationFrame(() => {
      const prevEl = act.focusItemId ? el.root.querySelector(`[data-chk-edit-id="${act.focusItemId}"]`) : null;
      prevEl?.focus();
      if (prevEl && typeof prevEl.setSelectionRange === 'function') prevEl.setSelectionRange(prevEl.value.length, prevEl.value.length);
     });
    }
   }
  });
  inp.addEventListener('paste', e => {
   const raw = e.clipboardData?.getData('text/plain') || '';
   if (!raw.includes('\n') && !looksLikeChecklist(raw)) return;
   e.preventDefault();
   e.stopPropagation();
   const parsed = parseChecklistText(raw);
   if (!parsed.length) return;
   el.flushTextOps(key);
   let afterId = inp.dataset.chkEditId;
   if (!inp.value.trim()) {
    const first = parsed.shift();
    el.sendOp({type: 'block:updateCheckItem', pageId: inp.dataset.chkEditPage, blockId: inp.dataset.chkEditBlock, itemId: afterId, text: first.text});
   }
   for (const item of parsed) {
    const nextId = `chk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
    el.sendOp({
     type: 'block:addCheckItem',
     pageId: inp.dataset.chkEditPage,
     blockId: inp.dataset.chkEditBlock,
     itemId: nextId,
     afterItemId: afterId,
     text: item.text
    });
    afterId = nextId;
   }
  });
  inp.addEventListener('blur', () => el.flushTextOps(key));
 });
 onClick('[data-del-chk]', btn =>
  el.sendOp({type: 'block:deleteCheckItem', pageId: btn.dataset.pageId, blockId: btn.dataset.delChk, itemId: btn.dataset.itemId})
 );
 s.querySelectorAll('[data-chk-owner-id]').forEach(inp => {
  if (!claimNotesBind(inp)) return;
  const key = `chkOwner:${inp.dataset.chkOwnerId}`;
  inp.addEventListener('input', () => {
   el.scheduleTextOp(key, {
    type: 'block:updateCheckItem',
    pageId: inp.dataset.chkOwnerPage,
    blockId: inp.dataset.chkOwnerBlock,
    itemId: inp.dataset.chkOwnerId,
    owner: inp.value
   });
  });
  inp.addEventListener('blur', () => el.flushTextOps(key));
 });

 onClick('[data-slash-convert]', btn => {
  el.slashBlockId = null;
  if (btn.dataset.slashConvert === 'table') {
   el._tablePickerBlockId = btn.dataset.blkId;
   el.ensureNotesGraphCatalog?.();
  }
  el.sendOp({type: 'block:update', pageId: btn.dataset.pageId, blockId: btn.dataset.blkId, kind: btn.dataset.slashConvert, text: ''});
  el.render();
 });
 onClick('[data-slash-finder]', btn => {
  el.slashBlockId = null;
  el.sendOp({type: 'block:update', pageId: btn.dataset.pageId, blockId: btn.dataset.blkId, text: ''});
  el.render();
  el.openFinder();
 });
 onClick('[data-add-blk]', btn => {
  const id = `blk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
  if (btn.dataset.addBlk === 'table') {
   el._tablePickerBlockId = id;
   el.ensureNotesGraphCatalog?.();
  }
  el.sendOp({type: 'block:add', pageId: btn.dataset.pageId, id, kind: btn.dataset.addBlk});
 });
 onClick('[data-del-blk]', btn => el.sendOp({type: 'block:delete', pageId: btn.dataset.pageId, blockId: btn.dataset.delBlk}));
 onClick('[data-move-blk]', (btn, e) => {
  e.stopPropagation();
  const pageId = btn.dataset.pageId;
  const blockId = btn.dataset.moveBlk;
  const dir = Number(btn.dataset.dir) || 0;
  const blocks = el.doc?.pages?.[pageId]?.blocks || [];
  const curIdx = blocks.findIndex(b => b.id === blockId);
  if (curIdx < 0 || !dir) return;
  const targetIdx = Math.max(0, Math.min(blocks.length - 1, curIdx + dir));
  if (targetIdx !== curIdx) el.sendOp({type: 'block:move', pageId, blockId, targetIndex: targetIdx});
 });
 onClick('[data-copy-card]', (btn, e) => {
  e.stopPropagation();
  const page = el.doc?.pages?.[btn.dataset.copyCard];
  if (page) void el.copyNotesObject({page});
 });
 onClick('[data-copy-block]', (btn, e) => {
  e.stopPropagation();
  const page = el.doc?.pages?.[btn.dataset.pageId];
  const blk = page?.blocks?.find(b => b.id === btn.dataset.copyBlock);
  if (page && blk) void el.copyNotesObject({page, block: blk});
 });
 onClick('[data-copy-img]', (btn, e) => {
  e.stopPropagation();
  const page = el.doc?.pages?.[btn.dataset.pageId];
  const blk = page?.blocks?.find(b => b.id === btn.dataset.copyImg);
  if (blk?.imageUrl) void el.copyNotesObject({page, block: blk, imageOnly: true});
 });
 onClick('[data-copy-img-url]', (btn, e) => {
  e.stopPropagation();
  const url = btn.dataset.copyImgUrl;
  const title = btn.dataset.copyImgTitle || 'Bild';
  if (!url) return;
  void navigator.clipboard?.writeText?.(url);
  pushClipboardEntry({
   kind: 'image',
   sourceTool: 'notes',
   sourceTitle: title,
   preview: title,
   plainText: url,
   imageUrl: url,
   payload: {kind: 'image', imageUrl: url, text: title}
  });
  el.showToast(`Kopierade bild "${title}" ✓`);
 });
 onClick('[data-n-img-enlarge]', (node, e) => {
  e.stopPropagation();
  const page = el.doc?.pages?.[node.dataset.pageId];
  const blk = page?.blocks?.find(b => b.id === node.dataset.nImgEnlarge);
  if (blk?.imageUrl) openMediaViewer(el.root, {src: blk.imageUrl, title: blk.text || page?.title || 'Bild', caption: blk.text || ''});
 });
 onClick('[data-n-qr-enlarge]', (node, e) => {
  e.stopPropagation();
  const page = el.doc?.pages?.[node.dataset.pageId];
  const blk = page?.blocks?.find(b => b.id === node.dataset.nQrEnlarge);
  if (!blk) return;
  const qr = resolveNotesQrBlockInfo(el, blk);
  openShareQrModal(el.shell || el.root, {
   title: qr.label || 'QR-kod',
   joinUrl: qr.qrUrl,
   code: qr.qrCode,
   themeSourceEl: el.shell
  });
 });
 onClick('[data-n-qr-edit]', (node, e) => {
  e.stopPropagation();
  const page = el.doc?.pages?.[node.dataset.pageId];
  const blk = page?.blocks?.find(b => b.id === node.dataset.nQrEdit);
  if (!blk || !el.shell) return;
  el.shell.querySelector('.n-qr-edit-backdrop')?.remove();
  const backdrop = document.createElement('div');
  backdrop.className = 'n-modal-backdrop n-qr-edit-backdrop';
  const card = document.createElement('div');
  card.className = 'n-modal';
  const titleEl = document.createElement('h3');
  titleEl.textContent = 'Redigera QR-objekt';
  const form = document.createElement('form');
  form.style.cssText = 'display:flex;flex-direction:column;gap:10px;margin-top:10px';
  const labelTitle = document.createElement('label');
  labelTitle.textContent = 'Etikett';
  const inpTitle = document.createElement('input');
  inpTitle.type = 'text';
  inpTitle.value = blk.title || 'Skanna för att gå med';
  labelTitle.append(inpTitle);
  const chkRow = document.createElement('label');
  chkRow.style.cssText = 'display:flex;align-items:center;gap:8px;font-size:12.5px';
  const inpRoom = document.createElement('input');
  inpRoom.type = 'checkbox';
  const curUrl = String(blk.qrUrl || '').trim();
  const isRoom = !curUrl || curUrl === 'room';
  inpRoom.checked = isRoom;
  chkRow.append(inpRoom, document.createTextNode(' Peka alltid på detta rum (live)'));
  const labelUrl = document.createElement('label');
  labelUrl.textContent = 'Egen länk (om ej detta rum)';
  const inpUrl = document.createElement('input');
  inpUrl.type = 'url';
  inpUrl.value = isRoom ? '' : curUrl;
  inpUrl.placeholder = 'https://…';
  inpUrl.disabled = isRoom;
  inpRoom.addEventListener('change', () => {
   inpUrl.disabled = inpRoom.checked;
  });
  labelUrl.append(inpUrl);
  const labelCode = document.createElement('label');
  labelCode.textContent = 'Kod (valfri)';
  const inpCode = document.createElement('input');
  inpCode.type = 'text';
  inpCode.value = blk.qrCode || '';
  labelCode.append(inpCode);
  const rowBtns = document.createElement('div');
  rowBtns.style.cssText = 'display:flex;justify-content:flex-end;gap:8px;margin-top:6px';
  const cancelBtn = document.createElement('button');
  cancelBtn.type = 'button';
  cancelBtn.className = 'n-btn';
  cancelBtn.textContent = 'Avbryt';
  cancelBtn.onclick = () => backdrop.remove();
  const saveBtn = document.createElement('button');
  saveBtn.type = 'submit';
  saveBtn.className = 'n-btn primary';
  saveBtn.textContent = 'Spara QR-kort';
  rowBtns.append(cancelBtn, saveBtn);
  form.append(labelTitle, chkRow, labelUrl, labelCode, rowBtns);
  form.onsubmit = ev => {
   ev.preventDefault();
   const rawNext = inpRoom.checked ? 'room' : String(inpUrl.value || '').trim() || 'room';
   const parsed = parseQrToken(rawNext);
   el.sendOp({
    type: 'block:update',
    pageId: node.dataset.pageId,
    blockId: blk.id,
    title: String(inpTitle.value || '').trim(),
    qrUrl: parsed ? (parsed.isCurrentRoom ? 'room' : parsed.safeTarget) : rawNext,
    qrCode: String(inpCode.value || '').trim()
   });
   backdrop.remove();
  };
  backdrop.addEventListener('click', ev => {
   if (ev.target === backdrop) backdrop.remove();
  });
  card.append(titleEl, form);
  backdrop.append(card);
  el.shell.append(backdrop);
  inpTitle.focus();
 });
 onClick('[data-n-img-align]', (btn, e) => {
  e.stopPropagation();
  el.sendOp({type: 'block:update', pageId: btn.dataset.pageId, blockId: btn.dataset.nImgAlign, align: btn.dataset.align});
 });
 onClick('[data-n-img-step]', (btn, e) => {
  e.stopPropagation();
  const pageId = btn.dataset.pageId;
  const blockId = btn.dataset.nImgStep;
  const delta = Number(btn.dataset.delta) || 0;
  const blk = el.doc?.pages?.[pageId]?.blocks?.find(b => b.id === blockId);
  const frame = btn.closest('.n-img-frame');
  const curW = Math.round(blk?.w || frame?.getBoundingClientRect?.().width || 360);
  const curH = Math.round(blk?.h || frame?.querySelector('.n-img-el')?.getBoundingClientRect?.().height || 240);
  const nextW = Math.max(120, Math.min(1200, curW + delta));
  const nextH = blk?.h ? Math.max(80, Math.min(900, Math.round(curH * (nextW / Math.max(1, curW))))) : undefined;
  el.sendOp({type: 'block:update', pageId, blockId, w: nextW, ...(nextH !== undefined ? {h: nextH} : {})});
 });
 s.querySelectorAll('[data-n-img-resize]').forEach(handle => {
  if (!claimNotesBind(handle)) return;
  const blockId = handle.dataset.nImgResize;
  const pageId = handle.dataset.pageId;
  const frame = handle.closest('.n-img-frame');
  const blkEl = handle.closest('[data-blk-id]');
  if (!frame) return;
  handle.addEventListener('dblclick', e => {
   e.preventDefault();
   e.stopPropagation();
   el.sendOp({type: 'block:update', pageId, blockId, w: null, h: null});
  });
  handle.addEventListener('pointerdown', e => {
   if (e.button !== 0) return;
   const imgEl = frame.querySelector('.n-img-el');
   const startW = Math.round(frame.getBoundingClientRect().width || 320);
   const startH = Math.round(imgEl?.getBoundingClientRect?.().height || frame.getBoundingClientRect().height || 200);
   const wasDraggable = blkEl?.getAttribute?.('draggable');
   if (blkEl) blkEl.draggable = false;
   frame.classList.add('is-resizing', 'has-custom-h');
   startCornerResize({
    event: e,
    startW,
    startH,
    minW: 120,
    maxW: 1200,
    minH: 80,
    maxH: 900,
    lockAspect: true,
    onPreview: ({w, h}) => {
     frame.style.width = `${w}px`;
     if (imgEl) imgEl.style.height = `${h}px`;
    },
    onCommit: ({w, h, changed}) => {
     frame.classList.remove('is-resizing');
     if (blkEl && wasDraggable !== null && wasDraggable !== undefined) blkEl.setAttribute('draggable', wasDraggable);
     if (changed) el.sendOp({type: 'block:update', pageId, blockId, w, h});
    }
   });
  });
 });

 querySelfAndAll(s, '.n-block[data-blk-id]').forEach(blkEl => {
  if (!claimNotesBind(blkEl, 'notesBlkBound')) return;
  blkEl.addEventListener('click', e => {
   if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey) {
    if (e.target.closest('button, a[href], input[type="checkbox"], select')) return;
    const inpEl = e.target.closest('input, textarea');
    if (inpEl && inpEl.selectionStart !== inpEl.selectionEnd) return;
    const selText = el.root?.getSelection?.()?.toString?.() || globalThis.getSelection?.()?.toString?.() || '';
    if (selText.trim()) return;
    e.preventDefault();
    e.stopPropagation();
    const page = el.doc?.pages?.[blkEl.dataset.pageId];
    const blkId = blkEl.dataset.blkId;
    const targetBlocks =
     el.selectedBlockIds.has(blkId) && el.selectedBlockIds.size > 1
      ? (page?.blocks || []).filter(b => el.selectedBlockIds.has(b.id))
      : [page?.blocks?.find(b => b.id === blkId)].filter(Boolean);
    if (page && targetBlocks.length) {
     void el.copyNotesObject({page, blocks: targetBlocks});
     flashCopiedElement(blkEl);
    }
    return;
   }
   if (e.shiftKey && !e.target.closest('input, textarea, select, [contenteditable]')) {
    e.preventDefault();
    e.stopPropagation();
    el.selectedBlockIds = toggleSelection(el.selectedBlockIds, blkEl.dataset.blkId, {additive: true});
    el.render();
   }
  });
  blkEl.addEventListener('dragstart', e => {
   el.dragBlockId = blkEl.dataset.blkId;
   const page = el.doc.pages?.[blkEl.dataset.pageId];
   const blk = page?.blocks?.find(x => x.id === el.dragBlockId);
   if (blk && e.dataTransfer) {
    const items = pageToTransferItems({...page, blocks: [blk]}, el.roomId);
    e.dataTransfer.setData(TRANSFER_MIME, JSON.stringify({sourceTool: 'notes', sourceRoomId: el.roomId, items}));
    e.dataTransfer.effectAllowed = 'copyMove';
   }
  });
  blkEl.addEventListener('dragover', e => {
   if (el.dragBlockId && el.dragBlockId !== blkEl.dataset.blkId) e.preventDefault();
  });
  blkEl.addEventListener('drop', e => {
   if (!el.dragBlockId || el.dragBlockId === blkEl.dataset.blkId) return;
   e.preventDefault();
   e.stopPropagation();
   const page = el.doc.pages?.[blkEl.dataset.pageId];
   const targetIdx = page?.blocks?.findIndex(x => x.id === blkEl.dataset.blkId) ?? 0;
   const fromId = el.dragBlockId;
   el.dragBlockId = null;
   el.sendOp({type: 'block:move', pageId: blkEl.dataset.pageId, blockId: fromId, targetIndex: targetIdx});
  });
  blkEl.addEventListener('contextmenu', e => {
   if (e.target.closest('input, textarea, select')) return;
   e.preventDefault();
   e.stopPropagation();
   const page = el.doc.pages?.[blkEl.dataset.pageId];
   const blk = page?.blocks?.find(x => x.id === blkEl.dataset.blkId);
   if (page) el.openSendContextMenu(e.clientX, e.clientY, {page, block: blk});
  });
 });

 const mainEl = s.querySelector('.n-main');
 if (mainEl && claimNotesBind(mainEl, 'notesMainBound')) {
  mainEl.addEventListener('dblclick', e => {
   const target = e.target instanceof Element ? e.target : null;
   if (!target || !el.doc) return;
   if (
    target.closest(
     'button, input, textarea, select, label, a, [contenteditable], .n-block, .n-card, [data-quick-form], .n-page-header, .n-add-block-bar, .n-compact-nav, .n-sidebar, .n-keep-sec-bar, .n-keep-section-label, .n-modal-backdrop, .n-modal'
    )
   ) {
    return;
   }
   if ((el.doc.viewMode || 'keep') === 'notebook') {
    const page = el.doc.pages?.[el.doc.activePageId];
    if (!page || !canEditNotes(el.doc, el.me, page)) return;
    const newId = `blk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    el.sendOp({type: 'block:add', pageId: page.id, id: newId, kind: 'paragraph', text: ''});
    requestAnimationFrame(() => el.root.querySelector(`[data-ce-blk="${newId}"]`)?.focus());
    return;
   }
   if (canAddNotes(el.doc, el.me)) el.createQuickNewPage();
  });
 }
}

export function bindNotesBlockLiveAndListEvents(el, container) {
 if (!container) return;
 container.querySelectorAll('[data-live-jump-blk]').forEach(btn => {
  if (claimNotesBind(btn, 'notesListBound'))
   btn.addEventListener('click', e => {
    e.stopPropagation();
    el.openLiveSourceForBlock(btn.dataset.pageId, btn.dataset.liveJumpBlk);
   });
 });
 container.querySelectorAll('[data-live-unlink-blk]').forEach(btn => {
  if (claimNotesBind(btn, 'notesListBound'))
   btn.addEventListener('click', e => {
    e.stopPropagation();
    el.unlinkLiveBlock(btn.dataset.pageId, btn.dataset.liveUnlinkBlk);
   });
 });
 container.querySelectorAll('[data-bul-edit-id]').forEach(inp => {
  if (!claimNotesBind(inp, 'notesListBound')) return;
  const key = `bul:${inp.dataset.bulEditId}`;
  const pageId = inp.dataset.bulEditPage;
  const blockId = inp.dataset.bulEditBlock;
  const itemId = inp.dataset.bulEditId;
  inp.addEventListener('input', () => {
   if (el._lastAutoConverted?.blockId === blockId) el._lastAutoConverted = null;
   el.scheduleTextOp(key, {type: 'block:updateBulletItem', pageId, blockId, itemId, text: inp.value});
  });
  inp.addEventListener('keydown', e => {
   if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    e.stopPropagation();
    if (el._lastAutoConverted?.blockId === blockId) el._lastAutoConverted = null;
    el.flushTextOps(key);
    const page = el.doc.pages?.[pageId];
    const blk = page?.blocks?.find(b => b.id === blockId);
    const list = blk?.items || [];
    const idx = list.findIndex(it => it.id === itemId);
    if (inp.value === '' && list.length > 1 && idx === list.length - 1) {
     el.sendOp({type: 'block:deleteBulletItem', pageId, blockId, itemId});
     const blkIdx = (page?.blocks || []).findIndex(b => b.id === blockId);
     const newParaId = `blk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
     el.sendOp({type: 'block:add', pageId, id: newParaId, kind: 'paragraph', text: '', index: blkIdx >= 0 ? blkIdx + 1 : undefined});
     requestAnimationFrame(() => el.root.querySelector(`[data-ce-blk="${newParaId}"]`)?.focus());
     return;
    }
    const newItemId = `bul_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
    el.sendOp({type: 'block:addBulletItem', pageId, blockId, itemId: newItemId, afterItemId: itemId, text: ''});
    requestAnimationFrame(() => el.root.querySelector(`[data-bul-edit-id="${newItemId}"]`)?.focus());
    return;
   }
   if (e.key === 'Backspace') {
    const blk = el.doc.pages?.[pageId]?.blocks?.find(b => b.id === blockId);
    const act = resolveListBackspaceAction({
     items: blk?.items || [],
     itemId,
     value: inp.value,
     selectionStart: inp.selectionStart ?? inp.value.length,
     selectionEnd: inp.selectionEnd ?? inp.value.length,
     lastAutoConverted: el._lastAutoConverted,
     pageId,
     blockId
    });
    if (act.action === 'revert-to-paragraph') {
     e.preventDefault();
     e.stopPropagation();
     el.flushTextOps(key);
     el.revertListBlockToParagraph({pageId, blockId, itemId, currentValue: inp.value, act});
     return;
    }
    if (act.action === 'delete-item') {
     e.preventDefault();
     e.stopPropagation();
     el.flushTextOps(key);
     el.sendOp({type: 'block:deleteBulletItem', pageId, blockId, itemId});
     requestAnimationFrame(() => {
      const prevEl = act.focusItemId ? el.root.querySelector(`[data-bul-edit-id="${act.focusItemId}"]`) : null;
      prevEl?.focus();
      if (prevEl && typeof prevEl.setSelectionRange === 'function') prevEl.setSelectionRange(prevEl.value.length, prevEl.value.length);
     });
    }
   }
  });
  inp.addEventListener('paste', e => {
   const raw = e.clipboardData?.getData('text/plain') || '';
   if (!raw.includes('\n')) return;
   const lines = raw
    .split(/\r?\n/)
    .map(l => l.trim().replace(/^[-*•]\s+/, ''))
    .filter(Boolean);
   if (!lines.length) return;
   e.preventDefault();
   e.stopPropagation();
   el.flushTextOps(key);
   let afterId = itemId;
   if (!inp.value.trim()) {
    const first = lines.shift();
    el.sendOp({type: 'block:updateBulletItem', pageId, blockId, itemId: afterId, text: first});
   }
   for (const lineText of lines) {
    const nextId = `bul_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
    el.sendOp({type: 'block:addBulletItem', pageId, blockId, itemId: nextId, afterItemId: afterId, text: lineText});
    afterId = nextId;
   }
  });
  inp.addEventListener('blur', () => el.flushTextOps(key));
 });
 container.querySelectorAll('[data-del-bul]').forEach(btn => {
  if (claimNotesBind(btn, 'notesListBound'))
   btn.addEventListener('click', () =>
    el.sendOp({type: 'block:deleteBulletItem', pageId: btn.dataset.pageId, blockId: btn.dataset.delBul, itemId: btn.dataset.itemId})
   );
 });
 container.querySelectorAll('[data-add-bul]').forEach(btn => {
  if (!claimNotesBind(btn, 'notesListBound')) return;
  btn.addEventListener('click', () => {
   const itemId = `bul_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
   el.sendOp({type: 'block:addBulletItem', pageId: btn.dataset.pageId, blockId: btn.dataset.addBul, itemId, text: ''});
   requestAnimationFrame(() => el.root.querySelector(`[data-bul-edit-id="${itemId}"]`)?.focus());
  });
 });
 container.querySelectorAll('[data-bul-to-chk]').forEach(btn => {
  if (!claimNotesBind(btn, 'notesListBound')) return;
  btn.addEventListener('click', () => {
   const blk = el.doc.pages?.[btn.dataset.pageId]?.blocks?.find(b => b.id === btn.dataset.bulToChk);
   if (!blk) return;
   const items = (blk.items || []).map(it => ({
    id: it.id || `chk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
    text: safeCell(it.text),
    done: false,
    owner: '',
    deadline: ''
   }));
   el.sendOp({type: 'block:update', pageId: btn.dataset.pageId, blockId: blk.id, kind: 'checklist', items});
   el.render();
  });
 });
}
