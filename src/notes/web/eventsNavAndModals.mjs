// Händelsebindning för toppmeny, sök, snabbkort, sidnavigering och modaler i Concept | Notes.

import {flashCopiedElement} from '../../suite/clipboardHistory.mjs';
import {serializeRichEditable} from '../../suite/conceptChips.mjs';
import {openMediaViewer} from '../../suite/mediaViewer.mjs';
import {attachRefPicker} from '../../suite/refPicker.mjs';
import {saveViewState, toggleSelection} from '../../suite/tokens.mjs';
import {canEditNotes} from '../model.mjs';
import {looksLikeChecklist, parseAnyDataToTable, parseChecklistText, tableToChecklistItems, textToBlocks} from '../parsers.mjs';
import {notesToHtml, notesToMarkdown} from '../report.mjs';

const TRANSFER_MIME = 'application/x-emergens-studio';
const safeCell = v => (v === null || v === undefined ? '' : String(v));

export function bindNotesNavAndModalEvents(el, s, pageToTransferItems) {
 // Title
 s.querySelector('.n-title-input')?.addEventListener('change', e => {
  el.sendOp({type: 'note:setTitle', title: e.target.value});
 });

 // View toggle
 s.querySelectorAll('[data-view]').forEach(btn => {
  btn.addEventListener('click', () => el.sendOp({type: 'note:setViewMode', viewMode: btn.dataset.view}));
 });

 // Search & tags
 s.querySelector('.n-search')?.addEventListener('input', e => {
  el.searchQuery = e.target.value;
  el.render();
  const input = el.root.querySelector('.n-search');
  if (input) {
   input.focus();
   input.setSelectionRange(input.value.length, input.value.length);
  }
 });
 s.querySelectorAll('[data-tag]').forEach(btn => {
  btn.addEventListener('click', () => {
   el.activeTag = btn.dataset.tag;
   el.render();
  });
 });

 // Quick capture
 el._detachQuickPicker?.();
 el._detachQuickPicker = null;
 const qForm = s.querySelector('[data-quick-form]');
 if (qForm) {
  qForm.querySelectorAll('[data-qcolor]').forEach(sw => {
   sw.addEventListener('click', () => {
    el.quickColor = sw.dataset.qcolor;
    qForm.style.setProperty('--note-color', el.quickColor);
    qForm.querySelectorAll('[data-qcolor]').forEach(x => x.classList.toggle('on', x === sw));
   });
  });
  const quickBody = qForm.querySelector('[data-quick-body]');
  const fileInp = qForm.querySelector('[data-qimg-file]');
  const addQuickImageFile = async file => {
   if (!file || !file.type?.startsWith('image/')) return;
   const uploaded = await el.uploadWorkspaceImage(file);
   if (uploaded?.url) {
    el.quickImages.push({
     url: uploaded.url,
     title: uploaded.title || file.name || 'Bild'
    });
    el.render();
    return;
   }
   const reader = new FileReader();
   reader.onload = () => {
    if (typeof reader.result === 'string') {
     el.quickImages.push({
      url: reader.result,
      title: file.name || 'Bild'
     });
     el.render();
    }
   };
   reader.readAsDataURL(file);
  };
  if (quickBody) {
   el._detachQuickPicker = attachRefPicker(quickBody, {
    server: el.server,
    getHeaders: () => el.graphHeaders(),
    shadowRoot: el.root,
    enableSlash: true,
    onOpenFinder: () => el.openFinder(),
    onOpenView: view => {
     el.dispatchEvent(
      new CustomEvent('concept-open-view', {
       bubbles: true,
       composed: true,
       detail: {view}
      })
     );
    },
    onInsertImage: item => {
     if (!item?.url) return;
     el.quickImages.push({url: item.url, title: item.title || 'Bild'});
     el.render();
    },
    onUploadImage: file => void addQuickImageFile(file)
   });
   quickBody.addEventListener('paste', e => {
    const items = Array.from(e.clipboardData?.items || []);
    const imgItem = items.find(it => it.type?.startsWith('image/'));
    const imgFile = imgItem?.getAsFile?.();
    if (imgFile) {
     e.preventDefault();
     void addQuickImageFile(imgFile);
    }
   });
  }
  qForm.querySelector('[data-qimg-pick]')?.addEventListener('click', () => {
   fileInp?.click();
  });
  fileInp?.addEventListener('change', () => {
   const file = fileInp.files?.[0];
   if (file) void addQuickImageFile(file);
   fileInp.value = '';
  });
  qForm.querySelectorAll('[data-qimg-rm]').forEach(btn => {
   btn.addEventListener('click', () => {
    const idx = Number(btn.dataset.qimgRm);
    if (Number.isInteger(idx) && idx >= 0) {
     el.quickImages.splice(idx, 1);
     el.render();
    }
   });
  });
  qForm.addEventListener('submit', e => {
   e.preventDefault();
   const title = qForm.elements.title.value.trim();
   const body = quickBody ? serializeRichEditable(quickBody).trim() : '';
   const tags = qForm.elements.tags.value.split(/[,\s]+/).filter(Boolean);
   if (!title && !body && el.quickImages.length === 0) return;
   const blocks = body ? textToBlocks(body) : [];
   for (const img of el.quickImages) {
    blocks.push({
     id: `blk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
     kind: 'image',
     imageUrl: img.url,
     text: img.title || 'Bild'
    });
   }
   el.quickImages = [];
   if (quickBody) quickBody.textContent = '';
   qForm.reset();
   el.sendOp({
    type: 'page:add',
    title: title || body.split(/\r?\n/)[0].slice(0, 40) || 'Snabbanteckning',
    sectionId: el.activeKeepSectionId || undefined,
    color: el.quickColor,
    tags,
    blocks
   });
   const blurAfter = Boolean(el._blurAfterQuickSubmit);
   el._blurAfterQuickSubmit = false;
   requestAnimationFrame(() => {
    if (blurAfter) {
     el.shell?.focus({preventScroll: true});
    } else {
     el.root.querySelector('[data-quick-form] [data-quick-body]')?.focus();
    }
   });
  });
 }

 // Keep cards
 s.querySelectorAll('[data-stop-card]').forEach(node => {
  node.addEventListener('click', e => e.stopPropagation());
 });
 s.querySelectorAll('[data-card-id]').forEach(card => {
  card.addEventListener('click', e => {
   if (e.target.closest('.c-chip, .c-hover-card')) return;
   if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey) {
    if (e.target.closest('button, a[href], input, textarea, select')) return;
    const selText = el.root?.getSelection?.()?.toString?.() || globalThis.getSelection?.()?.toString?.() || '';
    if (selText.trim()) return;
    e.preventDefault();
    e.stopPropagation();
    const id = card.dataset.cardId;
    const targetPages =
     el.selectedIds.has(id) && el.selectedIds.size > 1
      ? [...el.selectedIds].map(pid => el.doc.pages?.[pid]).filter(Boolean)
      : [el.doc.pages?.[id]].filter(Boolean);
    if (targetPages.length) {
     void el.copyNotesObject({pages: targetPages});
     flashCopiedElement(card);
    }
    return;
   }
   if (e.shiftKey) {
    e.preventDefault();
    e.stopPropagation();
    el.selectedIds = toggleSelection(el.selectedIds, card.dataset.cardId, {
     additive: true
    });
    el.render();
    return;
   }
   if (el.selectedIds.size) el.selectedIds = new Set();
   el.doc.activePageId = card.dataset.cardId;
   el.sendOp({type: 'note:setViewMode', viewMode: 'notebook'});
  });
  card.addEventListener('dragstart', e => {
   const page = el.doc.pages?.[card.dataset.cardId];
   if (!page || !e.dataTransfer) return;
   e.dataTransfer.setData(
    TRANSFER_MIME,
    JSON.stringify({
     sourceTool: 'notes',
     sourceRoomId: el.roomId,
     items: pageToTransferItems(page, el.roomId)
    })
   );
   e.dataTransfer.effectAllowed = 'copy';
  });
  card.addEventListener('contextmenu', e => {
   e.preventDefault();
   e.stopPropagation();
   const page = el.doc.pages?.[card.dataset.cardId];
   if (page) el.openSendContextMenu(e.clientX, e.clientY, {page});
  });
 });

 s.querySelectorAll('[data-pin]').forEach(btn => {
  btn.addEventListener('click', e => {
   e.stopPropagation();
   el.sendOp({type: 'page:togglePin', pageId: btn.dataset.pin});
  });
 });
 s.querySelectorAll('[data-open-notebook]').forEach(btn => {
  btn.addEventListener('click', e => {
   e.stopPropagation();
   el.doc.activePageId = btn.dataset.openNotebook;
   el.sendOp({type: 'note:setViewMode', viewMode: 'notebook'});
  });
 });

 // Keep section filter pills & notebook nav
 s.querySelectorAll('[data-keep-sec]').forEach(btn => {
  btn.addEventListener('click', () => {
   el.activeKeepSectionId = btn.dataset.keepSec || '';
   el.render();
  });
 });
 s.querySelectorAll('[data-select-sec]').forEach(btn => {
  btn.addEventListener('click', () => {
   el.doc.activeSectionId = btn.dataset.selectSec;
   const first = Object.values(el.doc.pages || {}).find(p => !p.archived && p.sectionId === btn.dataset.selectSec);
   if (first) el.doc.activePageId = first.id;
   saveViewState(el.roomId, {
    activeSectionId: el.doc.activeSectionId,
    activePageId: el.doc.activePageId
   });
   el.render();
  });
  btn.addEventListener('dblclick', e => {
   if (!canEditNotes(el.doc, el.me)) return;
   e.preventDefault();
   el.editingSectionId = btn.dataset.selectSec;
   el.render();
  });
 });
 s.querySelectorAll('[data-select-page]').forEach(btn => {
  btn.addEventListener('click', () => {
   el.doc.activePageId = btn.dataset.selectPage;
   saveViewState(el.roomId, {activePageId: el.doc.activePageId});
   el.render();
  });
 });
 s.querySelectorAll('[data-action="add-section"]').forEach(btn => {
  btn.addEventListener('click', () => {
   const secId = `sec_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
   const pageId = `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
   const nextNum = Object.keys(el.doc.sections || {}).length + 1;
   el.sendOp({
    type: 'section:add',
    id: secId,
    title: `Sektion ${nextNum}`
   });
   el.sendOp({
    type: 'page:add',
    id: pageId,
    title: 'Ny sida',
    sectionId: secId
   });
   el.activeKeepSectionId = secId;
   el.editingSectionId = secId;
   if ((el.doc.viewMode || 'keep') === 'notebook') {
    el.render();
   } else {
    el.sendOp({type: 'note:setViewMode', viewMode: 'notebook'});
   }
  });
 });
 s.querySelectorAll('[data-rename-sec]').forEach(btn => {
  btn.addEventListener('click', e => {
   e.stopPropagation();
   el.editingSectionId = btn.dataset.renameSec;
   el.render();
  });
 });
 s.querySelectorAll('[data-delete-sec]').forEach(btn => {
  btn.addEventListener('click', e => {
   e.stopPropagation();
   const secId = btn.dataset.deleteSec;
   if (el.activeKeepSectionId === secId) el.activeKeepSectionId = '';
   el.sendOp({type: 'section:delete', sectionId: secId});
  });
 });
 const secRenameInput = s.querySelector('[data-rename-sec-input]');
 if (secRenameInput) {
  requestAnimationFrame(() => {
   secRenameInput.focus();
   secRenameInput.select?.();
  });
  const commitRename = () => {
   const nextTitle = secRenameInput.value.trim();
   const secId = secRenameInput.dataset.renameSecInput;
   el.editingSectionId = null;
   if (nextTitle) {
    el.sendOp({
     type: 'section:update',
     sectionId: secId,
     title: nextTitle
    });
   } else {
    el.render();
   }
  };
  secRenameInput.addEventListener('keydown', e => {
   if (e.key === 'Enter') {
    e.preventDefault();
    commitRename();
    el.shell?.focus({preventScroll: true});
   } else if (e.key === 'Escape') {
    e.preventDefault();
    el.editingSectionId = null;
    el.render();
    el.shell?.focus({preventScroll: true});
   }
  });
  secRenameInput.addEventListener('blur', commitRename);
 }
 s.querySelector('[data-page-section]')?.addEventListener('change', e => {
  const secId = e.target.value;
  el.doc.activeSectionId = secId;
  el.sendOp({
   type: 'page:update',
   pageId: e.target.dataset.pageSection,
   sectionId: secId
  });
 });
 s.querySelectorAll('[data-action="add-page"]').forEach(btn => {
  btn.addEventListener('click', () => {
   const id = `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
   el.sendOp({
    type: 'page:add',
    id,
    title: 'Ny sida',
    sectionId: el.doc.activeSectionId
   });
  });
 });
 s.querySelector('[data-compact-page]')?.addEventListener('change', e => {
  const pageId = e.target.value;
  const page = el.doc.pages?.[pageId];
  if (!page) return;
  el.doc.activeSectionId = page.sectionId;
  el.doc.activePageId = pageId;
  saveViewState(el.roomId, {
   activeSectionId: page.sectionId,
   activePageId: pageId
  });
  el.render();
 });

 // Page editor header controls
 const titleInput = s.querySelector('[data-page-title]');
 if (titleInput) {
  const key = `title:${titleInput.dataset.pageTitle}`;
  titleInput.addEventListener('input', e => {
   el.scheduleTextOp(key, {
    type: 'page:update',
    pageId: e.target.dataset.pageTitle,
    title: e.target.value
   });
  });
  titleInput.addEventListener('keydown', e => {
   if (e.key === 'Enter') {
    e.preventDefault();
    el.flushTextOps(key);
    titleInput.blur();
   }
  });
  titleInput.addEventListener('blur', () => el.flushTextOps(key));
 }
 s.querySelectorAll('[data-page-color]').forEach(sw => {
  sw.addEventListener('click', () => {
   el.sendOp({
    type: 'page:setColor',
    pageId: sw.dataset.pageColor,
    color: sw.dataset.hex
   });
  });
 });
 s.querySelector('[data-add-tag]')?.addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target.value.trim()) {
   e.preventDefault();
   el.sendOp({
    type: 'page:addTag',
    pageId: e.target.dataset.addTag,
    tag: e.target.value.trim()
   });
  }
 });
 s.querySelectorAll('[data-rm-tag]').forEach(x => {
  x.addEventListener('click', () => {
   el.sendOp({
    type: 'page:removeTag',
    pageId: x.dataset.pageId,
    tag: x.dataset.rmTag
   });
  });
 });

 // Quick image & card image preview enlarge
 s.querySelectorAll('.n-quick-img').forEach(img => {
  img.addEventListener('click', e => {
   e.stopPropagation();
   const src = img.getAttribute('src') || img.src;
   if (src) openMediaViewer(el.root, {src, title: img.alt || 'Bild'});
  });
 });
 s.querySelectorAll('.n-card-img').forEach(img => {
  img.addEventListener('dblclick', e => {
   e.stopPropagation();
   const src = img.getAttribute('src') || img.src;
   if (src) openMediaViewer(el.root, {src, title: img.alt || 'Bild'});
  });
 });

 // Send page to Deck / Board / Mind
 s.querySelectorAll('[data-send-page]').forEach(btn => {
  btn.addEventListener('click', e => {
   e.stopPropagation();
   const page = el.doc.pages?.[btn.dataset.sendPage];
   if (page) el.emitTransfer(btn.dataset.target, pageToTransferItems(page, el.roomId));
  });
 });

 // Topbar modals & theme picker
 s.querySelector('[data-action="theme-pop"]')?.addEventListener('click', e => {
  e.stopPropagation();
  el.themePopOpen = !el.themePopOpen;
  el.render();
 });
 s.querySelectorAll('[data-notes-theme-opt]').forEach(btn => {
  btn.addEventListener('click', e => {
   e.stopPropagation();
   el.setThemeInstant(btn.dataset.notesThemeOpt);
  });
 });
 s.querySelector('[data-action="undo"]')?.addEventListener('click', () => void el.undo());
 s.querySelector('[data-action="redo"]')?.addEventListener('click', () => void el.redo());
 s.querySelector('[data-action="save"]')?.addEventListener('click', () => void el.saveNow());
 s.querySelector('[data-action="finder"]')?.addEventListener('click', () => el.openFinder());
 s.querySelector('[data-action="search"]')?.addEventListener('click', () => el.openSearch());
 s.querySelector('[data-action="qr"]')?.addEventListener('click', () => el.openNotesQrModal());
 s.querySelector('[data-action="send-menu"]')?.addEventListener('click', e => {
  const page = el.doc.pages?.[el.doc.activePageId] || Object.values(el.doc.pages || {}).find(p => !p.archived);
  if (!page) return;
  const r = e.currentTarget.getBoundingClientRect();
  el.openSendContextMenu(r.left, r.bottom + 6, {page});
 });
 s.querySelector('[data-action="paste-data"]')?.addEventListener('click', () => {
  el.modalKind = 'paste-data';
  el.render();
 });
 s.querySelector('[data-action="facilitate"]')?.addEventListener('click', () => {
  el.modalKind = 'facilitate';
  el.render();
 });
 s.querySelector('[data-action="report"]')?.addEventListener('click', () => {
  el.modalKind = 'report';
  el.render();
 });

 // Modal actions
 s.querySelectorAll('[data-close-modal]').forEach(node => {
  node.addEventListener('click', () => {
   el.modalKind = null;
   el.render();
  });
 });
 s.querySelector('[data-stop-modal]')?.addEventListener('click', e => e.stopPropagation());

 s.querySelectorAll('[data-import-as]').forEach(btn => {
  btn.addEventListener('click', () => {
   const raw = s.querySelector('#n-paste-input')?.value || '';
   const intoActive = Boolean(s.querySelector('#n-paste-into-active')?.checked);
   const activePage = el.doc.pages?.[el.doc.activePageId];
   let block;
   if (btn.dataset.importAs === 'checklist') {
    if (looksLikeChecklist(raw) || (!raw.includes(',') && !raw.includes('\t') && !raw.includes('|'))) {
     block = {kind: 'checklist', items: parseChecklistText(raw)};
    } else {
     const tbl = parseAnyDataToTable(raw);
     block = {
      kind: 'checklist',
      items: tableToChecklistItems(tbl.headers, tbl.rows)
     };
    }
   } else {
    const tbl = parseAnyDataToTable(raw);
    block = {
     kind: 'table',
     headers: tbl.headers.map(safeCell),
     rows: tbl.rows.map(r => r.map(safeCell))
    };
   }
   el.modalKind = null;
   if (intoActive && activePage) {
    const id = `blk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
    el.sendOp({type: 'block:add', pageId: activePage.id, id, ...block});
   } else {
    const pageId = `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
    el.sendOp({
     type: 'page:add',
     id: pageId,
     title: `Importerad ${btn.dataset.importAs === 'checklist' ? 'checklista' : 'tabell'}`,
     sectionId: el.doc.activeSectionId,
     blocks: [block]
    });
   }
   el.showToast('Data importerad!');
  });
 });

 s.querySelectorAll('[data-timer-min]').forEach(btn => {
  btn.addEventListener('click', () => {
   const mins = Number(btn.dataset.timerMin);
   el.sendOp({
    type: 'note:setTimer',
    timer:
     mins > 0
      ? {
         endsAt: Date.now() + mins * 60000,
         durationMs: mins * 60000,
         label: `${mins} min`
        }
      : null
   });
  });
 });

 s.querySelector('[data-save-fac]')?.addEventListener('click', () => {
  const editMode = s.querySelector('#n-fac-perm')?.value || 'collab';
  const theme = s.querySelector('#n-fac-theme')?.value || 'space';
  const preset = s.querySelector('#n-fac-wm-preset')?.value || 'none';
  const text = s.querySelector('#n-fac-wm-text')?.value || '';
  el.sendOp({type: 'note:setPermissions', editMode});
  el.sendOp({type: 'note:setTheme', theme});
  el.sendOp({type: 'note:setWatermark', watermark: {preset, text}});
  el.modalKind = null;
  el.render();
 });

 s.querySelectorAll('[data-rep-tab]').forEach(btn => {
  btn.addEventListener('click', () => {
   el.reportTab = btn.dataset.repTab;
   el.render();
  });
 });
 s.querySelector('[data-copy-report]')?.addEventListener('click', () => {
  const text = el.reportTab === 'md' ? notesToMarkdown(el.doc) : notesToHtml(el.doc);
  navigator.clipboard?.writeText?.(text);
  el.showToast('Rapport kopierad!');
 });
 s.querySelector('[data-copy-transfer]')?.addEventListener('click', () => {
  navigator.clipboard?.writeText?.(JSON.stringify(el.pendingTransfer, null, 2));
  el.modalKind = null;
  el.showToast('JSON kopierad!');
 });
 s.querySelector('[data-post-transfer]')?.addEventListener('click', async () => {
  const room = s.querySelector('#n-target-room')?.value?.trim();
  if (!room || !el.pendingTransfer) return;
  el.dispatchEvent(
   new CustomEvent('studio-remote-transfer', {
    bubbles: true,
    composed: true,
    detail: {...el.pendingTransfer, targetRoomId: room}
   })
  );
  el.modalKind = null;
  el.showToast(`Skickat till rum ${room}`);
 });
}
