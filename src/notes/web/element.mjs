// Webbkomponent <emergens-notes>: Concept | Notes (Google Keep-snabbkort + OneNote-anteckningsbok + Live Datakällor)

import {connectRealtime} from '../../realtime/client.mjs';
import {createCrdtText} from '../../realtime/textCrdt.mjs';
import {openContextMenu} from '../../suite/contextMenu.mjs';
import {transferItemsToTargetOps} from '../../suite/convert.mjs';
import {createDocumentBarController} from '../../suite/docBar.mjs';
import {openShareQrModal, resolveShareInfo} from '../../suite/share.mjs';
import {
 applyStudioTheme,
 bindHistoryShortcuts,
 bindRemoteBatchUndo,
 createHistoryStack,
 createSuiteSearchController,
 describeSaveState,
 escHtml,
 formatTimerMs,
 getStudioTheme,
 getThemePalette,
 loadViewState,
 matchesSearchFilter,
 normalizeStudioThemeId,
 openMagicFinder,
 renderBulkBarHtml,
 renderSurfaceBackdrop,
 renderThemeBackdrop,
 renderThemePickerOptions,
 renderWatermarkMarkup,
 saveViewState,
 SUITE_PALETTE,
 SUITE_THEMES,
 suiteName,
 toggleSelection,
 toolFullName
} from '../../suite/tokens.mjs';
import {applyNotesOp, applyNotesPatch, canAddNotes, canEditNotes, getChecklistProgress, getNotesPermissions} from '../model.mjs';
import {checklistToTable, looksLikeChecklist, parseAnyDataToTable, parseChecklistText, tableToChecklistItems, textToBlocks} from '../parsers.mjs';
import {notesToHtml, notesToMarkdown} from '../report.mjs';
import {collectRemoteBlockPresence, createKeyedThrottle} from './sync.mjs';

const TRANSFER_MIME = 'application/x-emergens-studio';
const safeCell = v => (v === null || v === undefined ? '' : String(v));

export function pageToTransferItems(page, sourceRoomId = '') {
 const items = [];
 const sourcePageId = page?.id || '';
 const cleanRoomId = sourceRoomId || '';
 for (const b of page?.blocks || []) {
  if (b.kind === 'heading') {
   items.push({
    kind: 'heading',
    title: safeCell(b.text) || safeCell(page.title),
    color: page.color,
    sourceTool: 'notes',
    sourceRoomId: cleanRoomId,
    sourceEntityId: b.id || sourcePageId,
    sourcePageId,
    sourceBlockId: b.id,
    blockKind: 'heading'
   });
  } else if (b.kind === 'paragraph' && b.text?.trim()) {
   const lines = safeCell(b.text)
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(Boolean);
   items.push({
    kind: lines.length > 1 ? 'bullets' : 'quote',
    title: safeCell(page.title),
    items: lines,
    color: page.color,
    sourceTool: 'notes',
    sourceRoomId: cleanRoomId,
    sourceEntityId: b.id || sourcePageId,
    sourcePageId,
    sourceBlockId: b.id,
    blockKind: 'paragraph'
   });
  } else if (b.kind === 'checklist') {
   items.push({
    kind: 'checklist',
    title: safeCell(page.title) || 'Checklista',
    items: (b.items || []).map(i => ({text: safeCell(i.text), done: Boolean(i.done), owner: safeCell(i.owner)})),
    color: page.color,
    sourceTool: 'notes',
    sourceRoomId: cleanRoomId,
    sourceEntityId: b.id || sourcePageId,
    sourcePageId,
    sourceBlockId: b.id,
    blockKind: 'checklist'
   });
  } else if (b.kind === 'table' || b.kind === 'data_source') {
   items.push({
    kind: 'table',
    title: safeCell(b.sourceConfig?.label) || safeCell(page.title) || 'Tabell',
    items: (b.headers || []).map(safeCell),
    rows: (b.rows || []).map(r => (Array.isArray(r) ? r.map(safeCell) : [])),
    color: page.color,
    sourceTool: 'notes',
    sourceRoomId: cleanRoomId,
    sourceEntityId: b.id || sourcePageId,
    sourcePageId,
    sourceBlockId: b.id,
    blockKind: b.kind
   });
  }
 }
 if (items.length === 0) {
  items.push({
   kind: 'heading',
   title: safeCell(page?.title) || 'Anteckning',
   color: page?.color,
   sourceTool: 'notes',
   sourceRoomId: cleanRoomId,
   sourceEntityId: sourcePageId,
   sourcePageId,
   blockKind: 'title'
  });
 }
 return items;
}

export class EmergensNotes extends HTMLElement {
 constructor() {
  super();
  this.root = this.attachShadow({mode: 'open'});
  this.doc = null;
  this.me = null;
  this.rt = null;
  this.searchQuery = '';
  this.activeTag = '';
  this.localTheme = null;
  this.themePopOpen = false;
  this.quickColor = SUITE_PALETTE[0].hex;
  this.modalKind = null; // null | 'facilitate' | 'report' | 'paste-data' | 'send-target'
  this.reportTab = 'html';
  this.slashBlockId = null;
  this.dragBlockId = null;
  this.pendingTransfer = null;
  this.saveState = 'saved';
  this.docAccess = null;
  this.docBar = null;
  this.docBarEl = null;
  this.timerInterval = null;
  this.toastMsg = '';
  this.toastTimer = null;
  this.selectedIds = new Set();
  this.selectedBlockIds = new Set();
  this._searchCtrl = null;
  this._searchCursor = 0;
  this.remotePeers = new Map();
  this._presenceClearTimer = null;
  this._lastPresenceSig = '';
  this._crdtMap = new Map();
  this.textSync = createKeyedThrottle({
   delayMs: 50,
   onSend: (_key, op) => this.rt?.op?.(op)
  });
  this._onKeyDown = e => {
   if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
    const composed = e.composedPath ? e.composedPath() : [];
    const active = composed[0] || this.root.activeElement;
    if (composed.includes(this) || this.root.contains(active)) {
     e.preventDefault();
     e.stopPropagation();
     this.openSearch();
     return;
    }
   }
   if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    const composed = e.composedPath ? e.composedPath() : [];
    const active = composed[0] || this.root.activeElement;
    if (composed.includes(this) || this.root.contains(active)) {
     e.preventDefault();
     e.stopPropagation();
     this.openFinder();
     return;
    }
   }
   if (e.key === 'Escape' && this.modalKind) {
    this.modalKind = null;
    this.render();
    return;
   }
   if (e.key === 'Escape' && (this.selectedIds.size || this.selectedBlockIds.size) && !this._searchCtrl?.isOpen()) {
    this.selectedIds = new Set();
    this.selectedBlockIds = new Set();
    this.render();
    return;
   }
   if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && !this.modalKind) {
    if (!this.doc || !canAddNotes(this.doc, this.me)) return;
    const composed = e.composedPath ? e.composedPath() : [];
    const active = composed[0] || this.root.activeElement;
    if (!composed.includes(this) && !this.root.contains(active)) return;
    e.preventDefault();
    e.stopPropagation();
    const qForm = this.root.querySelector('[data-quick-form]');
    const inQuick = active?.closest?.('[data-quick-form]');
    if (qForm && inQuick) {
     const t = qForm.elements.title.value.trim();
     const b = qForm.elements.body.value.trim();
     if (t || b) {
      qForm.requestSubmit();
      return;
     }
    }
    this.createQuickNewPage();
   }
  };
 }

 static get observedAttributes() {
  return ['room', 'theme', 'mode', 'surface'];
 }

 get server() {
  return (this.getAttribute('server') || location.origin).replace(/\/$/, '');
 }

 get apiBase() {
  return this.server.endsWith('/tools/live-studio') ? this.server : `${this.server}/tools/live-studio`;
 }

 get roomId() {
  return this.getAttribute('room') || '';
 }

 get isAdmin() {
  return this.me?.role === 'admin';
 }

 connectedCallback() {
  if (!this._initialized) {
   this._initialized = true;
   const critical = document.createElement('style');
   critical.textContent = `:host{display:block;width:100%;height:100%;min-height:520px;background:#0b1020;color:#f8fafc}.notes.is-loading{opacity:0}`;
   const suiteLink = document.createElement('link');
   suiteLink.rel = 'stylesheet';
   suiteLink.href = new URL('../../suite/suite.css', import.meta.url).href;
   const link = document.createElement('link');
   link.rel = 'stylesheet';
   link.href = new URL('./notes.css', import.meta.url).href;
   link.addEventListener('load', () => {
    this.shell?.classList.remove('is-loading');
   });
   this.root.append(critical, suiteLink, link);

   this.docBarEl = document.createElement('div');
   this.docBarEl.className = 'suite-docbar';
   this.shell = document.createElement('div');
   this.shell.className = 'notes has-docbar is-loading';
   this.root.append(this.docBarEl, this.shell);
   this.docBar = createDocumentBarController({
    mountEl: this.docBarEl,
    popoverHostEl: this.root,
    tool: 'notes',
    getRoomId: () => this.roomId,
    getServer: () => this.server,
    getAdminKey: () => this.getAttribute('admin-key') || localStorage.getItem(`emergens.board.admin.${this.roomId}`) || '',
    getTicket: () => this.getAttribute('ticket') || '',
    getTitle: () => this.doc?.title || 'Concept | Notes',
    getAccess: () => this.docAccess,
    getSaveState: () => this.saveState || 'saved',
    getShareUrl: () => this.getAttribute('share-url') || '',
    isAdmin: () => Boolean(this.isAdmin),
    onRename: title => {
     if (title && title !== this.doc?.title) this.sendOp({type: 'note:setTitle', title});
    },
    onExport: () => {
     this.modalKind = 'report';
     this.render();
    },
    onAccessChanged: access => {
     this.docAccess = access;
     this.docBar?.sync();
    },
    onToast: msg => this.showToast(msg)
   });
   this.history = createHistoryStack(50);
   this.saveState = 'saved';
   bindHistoryShortcuts(this.shell, {
    onUndo: () => this.undo(),
    onRedo: () => this.redo(),
    onSave: () => this.saveNow()
   });
   this._searchCtrl = createSuiteSearchController({
    mountEl: this.root,
    placeholder: 'Sök kort, block, checklistor, tabeller…',
    types: [
     {id: 'all', label: 'Alla'},
     {id: 'paragraph', label: 'Text'},
     {id: 'table', label: 'Tabell'},
     {id: 'checklist', label: 'Checklista'},
     {id: 'heading', label: 'Rubrik'}
    ],
    getPeople: () => this.getSearchPeople(),
    onChange: () => {
     this._searchCursor = 0;
     this.applySearchState();
    },
    onStepMatch: idx => this.focusSearchMatch(idx),
    onClose: () => this.applySearchState()
   });
   this.shell.addEventListener('focusin', e => this.handleEditorFocusIn(e.target));
   this.shell.addEventListener('focusout', () => this.schedulePresenceClear());
   setTimeout(() => this.shell?.classList.remove('is-loading'), 150);
  }

  globalThis.addEventListener('keydown', this._onKeyDown, true);
  this.timerInterval = setInterval(() => this.updateTimerChip(), 1000);
  if (this.roomId && !this.rt) this.connect();
 }

 disconnectedCallback() {
  globalThis.removeEventListener('keydown', this._onKeyDown, true);
  clearInterval(this.timerInterval);
  clearTimeout(this.toastTimer);
  clearTimeout(this._presenceClearTimer);
  this._presenceClearTimer = null;
  this.flushTextOps();
  this.textSync.clear();
  this.sendFocusPresence(null, null, null);
  this.docBar?.destroy?.();
  this.docBar = null;
  this.rt?.close?.();
  this.rt = null;
 }

 openSearch() {
  this._searchCtrl?.open();
 }

 openFinder() {
  if (!this.root || !this.doc) return;
  openMagicFinder({
   mountEl: this.root,
   targetTool: 'notes',
   apiBase: this.apiBase,
   getSourceDocs: () => {
    const docs = [{tool: 'notes', roomId: this.roomId, title: this.doc.title, doc: this.doc}];
    this.dispatchEvent(new CustomEvent('studio-query-sources', {bubbles: true, composed: true, detail: {docs}}));
    return docs;
   },
   onInsert: async (prepared, mode) => {
    const ops = transferItemsToTargetOps('notes', prepared, {
     targetDoc: this.doc,
     targetPageId: this.doc?.activePageId || null,
     liveLink: mode === 'live'
    });
    for (const op of ops) this.sendOp(op);
   }
  });
 }

 getSearchPeople() {
  const map = new Map();
  for (const p of Object.values(this.doc?.pages || {})) {
   if (p.authorName) map.set(p.authorId || p.authorName, p.authorName);
  }
  for (const peer of this.rt?.peers?.values?.() || []) {
   if (peer?.name) map.set(peer.id || peer.name, peer.name);
  }
  return [...map.entries()].map(([id, name]) => ({id, name}));
 }

 applySearchState() {
  if (!this.shell || !this._searchCtrl) return;
  const active = this._searchCtrl.isActive();
  const f = this._searchCtrl.getState();
  this.shell.dataset.searchActive = active ? 'on' : 'off';
  this.shell.dataset.searchMode = f.mode || 'dim';
  const viewMode = this.doc?.viewMode || 'keep';
  const items = [];
  if (viewMode === 'keep') {
   for (const el of this.shell.querySelectorAll('.n-card[data-card-id]')) {
    const page = this.doc?.pages?.[el.dataset.cardId];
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
    el.dataset.searchMatch = matched ? 'true' : 'false';
    delete el.dataset.searchCurrent;
    items.push({el, matched});
   }
  } else {
   for (const el of this.shell.querySelectorAll('.n-block[data-blk-id]')) {
    const page = this.doc?.pages?.[el.dataset.pageId];
    const blk = page?.blocks?.find(b => b.id === el.dataset.blkId);
    if (!blk) continue;
    const searchText = [blk.text, ...(blk.items || []).map(i => i.text), ...(blk.headers || []), ...(blk.rows || []).flat()].map(safeCell).join(' ');
    const type = blk.kind === 'data_source' ? 'table' : blk.kind;
    const matched = !active || matchesSearchFilter({searchText, type, authorId: page?.authorId || page?.authorName, authorName: page?.authorName}, f);
    el.dataset.searchMatch = matched ? 'true' : 'false';
    delete el.dataset.searchCurrent;
    items.push({el, matched});
   }
  }
  const matchedEls = items.filter(it => it.matched).map(it => it.el);
  this._searchCtrl.setStats(active ? matchedEls.length : 0, items.length, this._searchCursor);
  if (active && matchedEls.length) {
   const idx = Math.min(this._searchCursor, matchedEls.length - 1);
   matchedEls[idx].dataset.searchCurrent = 'true';
  }
 }

 focusSearchMatch(idx) {
  this._searchCursor = idx;
  this.applySearchState();
  const cur = this.shell?.querySelector('[data-search-current="true"]');
  cur?.scrollIntoView?.({behavior: 'smooth', block: 'center'});
 }

 attributeChangedCallback(name, oldVal, newVal) {
  if (name === 'room' && oldVal !== newVal && this.isConnected) this.connect();
  if (name === 'theme' && newVal) this.localTheme = null;
  if ((name === 'theme' || name === 'surface') && this.doc) this.render();
 }

 activeThemeId() {
  return normalizeStudioThemeId(this.localTheme || this.doc?.theme || this.getAttribute('theme') || 'space');
 }

 setThemeInstant(id) {
  const normalized = normalizeStudioThemeId(id);
  this.localTheme = normalized;
  this.themePopOpen = false;
  if (this.shell) applyStudioTheme(this.shell, normalized);
  this.dispatchEvent(new CustomEvent('studio-theme-change', {bubbles: true, composed: true, detail: {theme: normalized}}));
  if (this.isAdmin && this.doc) this.sendOp({type: 'note:setTheme', theme: normalized});
  this.render();
 }

 connect() {
  this.rt?.close?.();
  if (!this.roomId) return;
  const wsBase = this.server.replace(/^http/, 'ws');
  const ticket = this.getAttribute('ticket') || undefined;
  const adminKey = this.getAttribute('admin-key') || localStorage.getItem(`emergens.board.admin.${this.roomId}`) || undefined;
  const name = this.getAttribute('name') || localStorage.getItem('emergens.board.name') || 'Deltagare';
  const rt = connectRealtime({
   url: `${wsBase}/ws`,
   room: this.roomId,
   hello: {tool: 'notes', ticket, adminKey, name},
   reducer: {
    apply: (state, op, actor) => {
     const next = applyNotesOp(state, op, actor);
     return next === state ? {ok: false, error: 'Ingen ändring'} : {ok: true, state: next};
    },
    patch: applyNotesPatch
   }
  });
  this.rt = rt;
  bindRemoteBatchUndo(rt, this.history, {
   onBatch: info => {
    if (info?.label) this.showToast(`✓ ${info.label} (Ctrl+Z ångrar)`);
   }
  });
  rt.on('welcome', (msg, initialDoc) => {
   this.me = msg?.me ?? rt.me;
   this.docAccess = msg?.meta?.access ?? this.docAccess;
   this.remotePeers = rt.peers || new Map();
   const doc = initialDoc ?? msg?.doc ?? null;
   const saved = loadViewState(this.roomId);
   this.searchQuery = saved.searchQuery ?? this.searchQuery;
   this.activeTag = saved.activeTag ?? this.activeTag;
   this.doc = doc
    ? {
       ...doc,
       viewMode: saved.viewMode || doc.viewMode,
       activeSectionId: saved.activeSectionId && doc.sections?.[saved.activeSectionId] ? saved.activeSectionId : doc.activeSectionId,
       activePageId: saved.activePageId && doc.pages?.[saved.activePageId] ? saved.activePageId : doc.activePageId
      }
    : doc;
   this.render();
  });
  rt.on('peers', peers => {
   this.remotePeers = peers || new Map();
   this.renderBlockPresence();
  });
  rt.on('doc', doc => {
   const prevDoc = this.doc;
   const saved = loadViewState(this.roomId);
   this.doc = doc
    ? {
       ...doc,
       viewMode: saved.viewMode || doc.viewMode,
       activeSectionId: saved.activeSectionId && doc.sections?.[saved.activeSectionId] ? saved.activeSectionId : doc.activeSectionId,
       activePageId: saved.activePageId && doc.pages?.[saved.activePageId] ? saved.activePageId : doc.activePageId
      }
    : doc;
   this.emitSourceUpdated();
   this.dispatchEvent(new CustomEvent('studio-activity', {bubbles: true, composed: true, detail: {source: 'notes', room: this.roomId}}));
   if (!this.isEditingFocusedElement()) {
    this.render();
   } else {
    this.patchDomFromDoc(prevDoc, this.doc);
   }
  });
  rt.on('signal', (kind, data) => {
   if (kind === 'access-changed' && data?.access) {
    this.docAccess = data.access;
    this.docBar?.sync();
   }
  });
  rt.on('crdt', msg => this.handleRemoteCrdt(msg));
  rt.on('saveState', st => {
   this.saveState = st || 'saved';
   this.updateSaveUi();
  });
 }

 ensureBlockCrdt(pageId, blockId, fallbackText = '') {
  const key = `${pageId}:${blockId}`;
  let crdt = this._crdtMap.get(key);
  if (!crdt) {
   const clientId = this.me?.id || `n_${Math.random().toString(36).slice(2, 7)}`;
   crdt = createCrdtText({clientId, initialText: fallbackText});
   this._crdtMap.set(key, crdt);
  }
  return crdt;
 }

 handleRemoteCrdt(msg) {
  const sep = String(msg?.key || '').indexOf(':');
  if (sep <= 0 || !this.doc?.pages) return;
  const pageId = msg.key.slice(0, sep);
  const blockId = msg.key.slice(sep + 1);
  const page = this.doc.pages[pageId];
  const blk = page?.blocks?.find(b => b.id === blockId);
  if (!blk) return;

  const crdt = this.ensureBlockCrdt(pageId, blockId, blk.text || '');
  const ce =
   this.shell?.querySelector(`[data-ce-blk="${blockId}"][data-page-id="${pageId}"]`) ||
   this.root?.querySelector?.(`[data-ce-blk="${blockId}"][data-page-id="${pageId}"]`);
  let anchor = null;
  if (ce && this.root?.activeElement === ce) {
   const sel = this.root?.getSelection?.() || globalThis.getSelection?.();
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

  if (ce && this.root?.activeElement === ce) {
   ce.innerText = nextText;
   if (anchor && ce.firstChild) {
    const nextOffset = Math.min(nextText.length, crdt.resolveCaretAnchor(anchor));
    try {
     const sel = this.root?.getSelection?.() || globalThis.getSelection?.();
     const r = document.createRange();
     r.setStart(ce.firstChild, Math.min(nextOffset, ce.firstChild.textContent?.length ?? nextOffset));
     r.collapse(true);
     sel?.removeAllRanges?.();
     sel?.addRange?.(r);
    } catch {
     // tyst vid icke-text-nod
    }
   }
  } else if (!this.isEditingFocusedElement()) {
   this.render();
  }
 }

 updateSaveUi() {
  this.docBar?.sync();
  const btn = this.shell?.querySelector('[data-action="save"]');
  if (!btn) return;
  const ui = describeSaveState(this.saveState);
  btn.dataset.saveState = this.saveState || 'saved';
  btn.title = ui.title;
  const span = btn.querySelector('span');
  if (span) span.textContent = ui.label;
 }

 async saveNow() {
  this.flushTextOps();
  if (!this.rt) return false;
  if (typeof this.rt.flushNow === 'function') {
   this.saveState = 'saving';
   this.updateSaveUi();
   try {
    await this.rt.flushNow();
    this.saveState = 'saved';
    this.updateSaveUi();
    this.showToast('Sparat!');
    return true;
   } catch {
    this.saveState = 'dirty';
    this.updateSaveUi();
    this.showToast('Kunde inte spara just nu.');
    return false;
   }
  }
  this.saveState = 'saved';
  this.updateSaveUi();
  this.showToast('Sparat!');
  return true;
 }

 emitSourceUpdated() {
  if (!this.doc || !this.roomId) return;
  this.dispatchEvent(
   new CustomEvent('studio-source-updated', {
    bubbles: true,
    composed: true,
    detail: {tool: 'notes', roomId: this.roomId, sourceTool: 'notes', sourceRoomId: this.roomId, doc: this.doc}
   })
  );
 }

 createQuickNewPage() {
  this.flushTextOps();
  const sectionId = this.doc?.activeSectionId;
  const id = `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
  this.sendOp({
   type: 'page:add',
   id,
   title: 'Ny anteckning',
   color: this.quickColor,
   sectionId
  });
  this.showToast('Ny anteckning skapad ✓');
  requestAnimationFrame(() => {
   if (this.doc?.viewMode === 'notebook') {
    const titleInp = this.root.querySelector('[data-page-title]');
    titleInp?.focus();
    titleInp?.select();
   } else {
    this.root.querySelector('[data-quick-form] textarea[name="body"]')?.focus();
   }
  });
 }

 scheduleTextOp(key, op) {
  const next = applyNotesOp(this.doc, op, this.me || {id: 'local', name: 'Jag', role: 'admin'});
  if (next !== this.doc) this.doc = next;
  this.emitSourceUpdated();
  this.textSync.schedule(key, op);
 }

 flushTextOps(key = null) {
  this.textSync.flush(key);
 }

 isEditingFocusedElement() {
  const active = this.root.activeElement;
  if (!active) return false;
  return active.isContentEditable || active.tagName === 'INPUT' || active.tagName === 'TEXTAREA';
 }

 handleEditorFocusIn(target) {
  clearTimeout(this._presenceClearTimer);
  this._presenceClearTimer = null;
  const el = target instanceof Element ? target : null;
  if (!el) return;
  const blk = el.closest?.('[data-blk-id]');
  const titleEl = el.matches?.('[data-page-title]') ? el : null;
  const focusBlockId = blk?.dataset?.blkId || null;
  const focusPageId = blk?.dataset?.pageId || titleEl?.dataset?.pageTitle || this.doc?.activePageId || null;
  if (!focusBlockId && !focusPageId) return;
  const selectionStart = typeof el.selectionStart === 'number' ? el.selectionStart : null;
  this.sendFocusPresence(focusPageId, focusBlockId, selectionStart);
 }

 schedulePresenceClear() {
  clearTimeout(this._presenceClearTimer);
  this._presenceClearTimer = setTimeout(() => {
   this._presenceClearTimer = null;
   if (!this.isEditingFocusedElement()) {
    this.sendFocusPresence(null, null, null);
   }
  }, 40);
 }

 sendFocusPresence(focusPageId, focusBlockId, selectionStart = null) {
  const sig = `${focusPageId || ''}|${focusBlockId || ''}|${selectionStart ?? ''}`;
  if (sig === this._lastPresenceSig) return;
  this._lastPresenceSig = sig;
  this.rt?.presence?.({
   focusPageId: focusPageId || null,
   focusBlockId: focusBlockId || null,
   selectionStart
  });
 }

 renderBlockPresence() {
  if (!this.shell) return;
  const {byBlockId, byPageId} = collectRemoteBlockPresence(this.remotePeers, this.me?.id || null);

  this.shell.querySelectorAll('.n-block[data-blk-id]').forEach(blkEl => {
   const blkId = blkEl.dataset.blkId;
   const peers = byBlockId.get(blkId) || [];
   blkEl.querySelectorAll('.n-presence-chip').forEach(ch => ch.remove());
   if (!peers.length) {
    blkEl.classList.remove('is-remote-active');
    blkEl.style.removeProperty('--peer-color');
    return;
   }
   const lead = peers[0];
   const label = peers.length === 1 ? `${lead.name} skriver…` : `${lead.name} +${peers.length - 1} skriver…`;
   blkEl.classList.add('is-remote-active');
   blkEl.style.setProperty('--peer-color', lead.color);
   const chip = document.createElement('span');
   chip.className = 'n-presence-chip';
   chip.textContent = label;
   blkEl.append(chip);
  });

  this.shell.querySelectorAll('.n-nav-item[data-select-page]').forEach(navEl => {
   const pageId = navEl.dataset.selectPage;
   const peers = byPageId.get(pageId) || [];
   navEl.querySelectorAll('.n-nav-presence-dot').forEach(d => d.remove());
   if (!peers.length) return;
   const dot = document.createElement('span');
   dot.className = 'n-nav-presence-dot';
   dot.style.background = peers[0].color;
   dot.title = peers.map(p => p.name).join(', ');
   navEl.append(dot);
  });
 }

 /** Kirurgisk DOM-uppdatering när fjärr-patch anländer medan användaren skriver aktivt. */
 patchDomFromDoc(_prevDoc, nextDoc) {
  if (!this.shell || !nextDoc) return;
  const focused = this.root.activeElement;
  const escSel = v => (globalThis.CSS?.escape ? CSS.escape(String(v)) : String(v).replace(/[^\w-]/g, '\\$&'));

  const topTitle = this.shell.querySelector('.n-title-input');
  if (topTitle && topTitle !== focused && topTitle.value !== safeCell(nextDoc.title)) {
   topTitle.value = safeCell(nextDoc.title);
  }

  const pageListEl = this.shell.querySelector('.n-page-list');
  if (pageListEl) {
   for (const navEl of pageListEl.querySelectorAll('[data-select-page]')) {
    const p = nextDoc.pages?.[navEl.dataset.selectPage];
    const span = navEl.querySelector('span:not(.n-nav-presence-dot)');
    if (p && span) {
     const nextLabel = `${p.pinned ? '📌 ' : ''}${safeCell(p.title)}`;
     if (span.textContent !== nextLabel) span.textContent = nextLabel;
    }
   }
  }

  const page = nextDoc.pages?.[nextDoc.activePageId];
  const editor = this.shell.querySelector('.n-editor');
  if (editor && page) {
   const pageTitleEl = editor.querySelector(`[data-page-title="${escSel(page.id)}"]`);
   if (pageTitleEl && pageTitleEl !== focused && pageTitleEl.value !== safeCell(page.title)) {
    pageTitleEl.value = safeCell(page.title);
   }

   const editable = canEditNotes(nextDoc, this.me, page);
   const blocks = page.blocks || [];
   const nextIds = new Set(blocks.map(b => b.id));

   for (const el of [...editor.querySelectorAll('.n-block[data-blk-id]')]) {
    if (!nextIds.has(el.dataset.blkId) && !el.contains(focused)) {
     el.remove();
    }
   }

   const addBar = editor.querySelector('.n-add-block-bar');
   for (const blk of blocks) {
    const blkEl = editor.querySelector(`.n-block[data-blk-id="${escSel(blk.id)}"]`);
    if (!blkEl) {
     const wrap = document.createElement('div');
     wrap.innerHTML = this.renderBlock(page.id, blk, editable);
     const newEl = wrap.firstElementChild;
     if (newEl) {
      editor.insertBefore(newEl, addBar || null);
      this.bindEventsForContainer(newEl);
     }
     continue;
    }
    this.patchBlockDomNode(blkEl, blk, focused, escSel);
   }
  }

  if ((nextDoc.viewMode || 'keep') === 'keep') {
   for (const card of this.shell.querySelectorAll('.n-card[data-card-id]')) {
    if (card.contains(focused)) continue;
    const p = nextDoc.pages?.[card.dataset.cardId];
    if (!p) continue;
    const titleEl = card.querySelector('.n-card-title');
    if (titleEl && titleEl.textContent !== safeCell(p.title)) {
     titleEl.textContent = safeCell(p.title);
    }
   }
  }

  this.renderBlockPresence();
 }

 patchBlockDomNode(blkEl, blk, focused, escSel) {
  if (blk.kind === 'heading' || blk.kind === 'paragraph') {
   const ce = blkEl.querySelector(`[data-ce-blk="${escSel(blk.id)}"]`);
   if (ce && ce !== focused && ce.textContent !== safeCell(blk.text)) {
    ce.textContent = safeCell(blk.text);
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
  if (blk.kind === 'table' || blk.kind === 'data_source') {
   const headers = (blk.headers || []).map(safeCell);
   headers.forEach((h, ci) => {
    const inp = blkEl.querySelector(`[data-tbl-hdr="${escSel(blk.id)}"][data-col="${ci}"]`);
    if (inp && inp !== focused && inp.value !== h) inp.value = h;
   });
   (blk.rows || []).forEach((r, ri) => {
    headers.forEach((_, ci) => {
     const inp = blkEl.querySelector(`[data-tbl-cell="${escSel(blk.id)}"][data-row="${ri}"][data-col="${ci}"]`);
     const val = safeCell(r?.[ci]);
     if (inp && inp !== focused && inp.value !== val) inp.value = val;
    });
   });
  }
 }

 buildUndoEntry(op) {
  if (!this.doc || !op?.type) return null;
  const run = o => this.sendOp(o, {skipHistory: true});
  if (op.type === 'note:setTitle') {
   const prevTitle = this.doc.title;
   return {undo: () => run({type: 'note:setTitle', title: prevTitle}), redo: () => run(op)};
  }
  if (op.type === 'note:setTheme') {
   const prevTheme = this.doc.theme;
   return {undo: () => run({type: 'note:setTheme', theme: prevTheme}), redo: () => run(op)};
  }
  if (op.type === 'section:add' && op.id) {
   return {undo: () => run({type: 'section:delete', id: op.id}), redo: () => run(op)};
  }
  if (op.type === 'section:update' && op.id) {
   const prev = this.doc.sections?.[op.id];
   if (!prev) return null;
   return {undo: () => run({type: 'section:update', id: op.id, title: prev.title, color: prev.color}), redo: () => run(op)};
  }
  if (op.type === 'page:add') {
   const pageId = op.id;
   if (!pageId) return null;
   return {undo: () => run({type: 'page:delete', id: pageId}), redo: () => run(op)};
  }
  if (op.type === 'page:update' && op.id) {
   const prev = this.doc.pages?.[op.id];
   if (!prev) return null;
   return {undo: () => run({type: 'page:update', id: op.id, title: prev.title}), redo: () => run(op)};
  }
  if (op.type === 'block:add' && op.pageId && op.id) {
   return {undo: () => run({type: 'block:delete', pageId: op.pageId, blockId: op.id}), redo: () => run(op)};
  }
  if (op.type === 'block:delete' && op.pageId && op.blockId) {
   const blk = this.doc.pages?.[op.pageId]?.blocks?.find(b => b.id === op.blockId);
   if (!blk) return null;
   const copy = structuredClone(blk);
   return {undo: () => run({type: 'block:add', pageId: op.pageId, ...copy}), redo: () => run(op)};
  }
  if (op.type === 'block:update' && op.pageId && op.blockId) {
   const blk = this.doc.pages?.[op.pageId]?.blocks?.find(b => b.id === op.blockId);
   if (!blk) return null;
   const copy = structuredClone(blk);
   return {undo: () => run({type: 'block:update', pageId: op.pageId, blockId: op.blockId, ...copy}), redo: () => run(op)};
  }
  return null;
 }

 async undo() {
  if (!this.history?.canUndo()) return false;
  const ok = await this.history.undo();
  if (ok) this.showToast('Ångrade senaste ändringen.');
  return ok;
 }

 async redo() {
  if (!this.history?.canRedo()) return false;
  const ok = await this.history.redo();
  if (ok) this.showToast('Gjorde om ändringen.');
  return ok;
 }

 sendOp(op, {skipHistory = false} = {}) {
  let preparedOp = op;
  if (op?.type === 'page:add' && !op.id) {
   preparedOp = {...op, id: `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`};
  } else if (op?.type === 'block:add' && !op.id) {
   preparedOp = {...op, id: `b_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`};
  }
  const undoEntry = skipHistory ? null : this.buildUndoEntry(preparedOp);
  this.dispatchEvent(new CustomEvent('studio-activity', {bubbles: true, composed: true, detail: {source: 'notes', room: this.roomId, op: preparedOp?.type}}));
  const next = applyNotesOp(this.doc, preparedOp, this.me || {id: 'local', name: 'Jag', role: 'admin'});
  if (next !== this.doc) {
   this.doc = next;
   if (undoEntry) this.history?.push(undoEntry);
   if (!this.rt?.flushNow && this.saveState === 'saved') {
    this.saveState = 'dirty';
   }
  }
  saveViewState(this.roomId, {
   viewMode: this.doc?.viewMode,
   activeSectionId: this.doc?.activeSectionId,
   activePageId: this.doc?.activePageId,
   searchQuery: this.searchQuery,
   activeTag: this.activeTag
  });
  this.rt?.op?.(preparedOp);
  this.emitSourceUpdated();
  if (preparedOp.type !== 'block:update' && preparedOp.type !== 'page:update' && preparedOp.type !== 'block:updateCheckItem') {
   this.render();
  } else {
   this.updateSaveUi();
  }
 }

 showToast(msg) {
  this.toastMsg = msg;
  clearTimeout(this.toastTimer);
  const existing = this.shell?.querySelector('.n-toast');
  if (existing) {
   existing.textContent = msg;
   existing.hidden = false;
  } else if (this.shell) {
   const node = document.createElement('div');
   node.className = 'n-toast';
   node.textContent = msg;
   this.shell.append(node);
  }
  this.toastTimer = setTimeout(() => {
   this.toastMsg = '';
   this.shell?.querySelector('.n-toast')?.remove();
  }, 2600);
 }

 emitTransfer(targetTool, payloadItems, mode = 'copy') {
  const detail = {
   targetTool,
   sourceTool: 'notes',
   sourceRoomId: this.roomId,
   sourceTitle: this.doc?.title || 'Notes',
   mode,
   items: payloadItems.map(it => ({...it, sourceTool: 'notes', sourceRoomId: this.roomId}))
  };
  const ev = new CustomEvent('studio-transfer', {bubbles: true, composed: true, cancelable: true, detail});
  this.dispatchEvent(ev);
  if (ev.defaultPrevented) {
   this.showToast(`Skickat till ${toolFullName(targetTool)}!`);
   return;
  }
  // Standalone mode: show quick room picker or copy JSON
  this.pendingTransfer = detail;
  this.modalKind = 'send-target';
  this.render();
 }

 openNotesQrModal() {
  const {joinUrl, code} = resolveShareInfo({
   roomId: this.roomId,
   tool: 'notes',
   server: this.server,
   shareUrl: this.getAttribute('share-url') || '',
   code: this.getAttribute('room-code') || ''
  });
  openShareQrModal(this.shell || this.root, {
   title: `Dela & QR · ${toolFullName('notes')}`,
   joinUrl,
   code,
   extraHtml: '<p style="margin:0 0 8px;color:var(--muted);font-size:12.5px">Skanna QR-koden eller skicka länken för att samarbeta i anteckningarna.</p>',
   onCopied: () => this.showToast('Länk kopierad!')
  });
 }

 openSendContextMenu(x, y, {page, block = null}) {
  if (!page) return;
  const itemsPayload = block ? pageToTransferItems({...page, blocks: [block]}, this.roomId) : pageToTransferItems(page, this.roomId);
  const titleLabel = block ? `Block i ”${page.title || 'Anteckning'}”` : page.title || 'Anteckning';
  openContextMenu(this.root, {
   x,
   y,
   title: `Skicka: ${titleLabel}`,
   items: [
    {header: `Skicka till ${suiteName()}-flik`},
    {label: 'Board (kopia)', onSelect: () => this.emitTransfer('whiteboard', itemsPayload, 'copy')},
    {label: 'Board (live-länk)', hint: 'live', onSelect: () => this.emitTransfer('whiteboard', itemsPayload, 'live')},
    {label: 'Mindmap (kopia)', onSelect: () => this.emitTransfer('mindmap', itemsPayload, 'copy')},
    {label: 'Mindmap (live-länk)', hint: 'live', onSelect: () => this.emitTransfer('mindmap', itemsPayload, 'live')},
    {label: 'Deck (slides)', onSelect: () => this.emitTransfer('deck', itemsPayload, 'copy')},
    {label: 'Pulse (ord)', onSelect: () => this.emitTransfer('pulse', itemsPayload, 'copy')}
   ]
  });
 }

 async refreshDataSource(pageId, block) {
  const cfg = block.sourceConfig || {};
  const sourceType = cfg.sourceType || 'c3_users';
  try {
   const qs = cfg.roomId ? `?room=${encodeURIComponent(cfg.roomId)}` : '';
   const res = await fetch(`${this.apiBase}/api/data-sources/${encodeURIComponent(sourceType)}${qs}`, {
    headers: {Accept: 'application/json'}
   });
   if (!res.ok) throw new Error(`HTTP ${res.status}`);
   const data = await res.json();
   this.sendOp({
    type: 'block:syncDataSource',
    pageId,
    blockId: block.id,
    headers: data.headers || block.headers,
    rows: data.rows || []
   });
   this.showToast(`Synkade ${data.rows?.length ?? 0} rader från ${cfg.label || sourceType}`);
  } catch (err) {
   this.showToast(`Kunde inte hämta datakälla (${err?.message || 'fel'})`);
  }
 }

 updateTimerChip() {
  const el = this.root.querySelector('.n-timer-chip');
  if (!el) return;
  const endsAt = this.doc?.timer?.endsAt;
  if (!endsAt || endsAt <= Date.now()) {
   el.style.display = 'none';
   return;
  }
  el.style.display = 'inline-flex';
  el.textContent = `⏱ ${formatTimerMs(endsAt - Date.now())}`;
 }

 render() {
  if (!this.shell) return;
  if (!this.doc) {
   this.shell.innerHTML = `<div style="padding:32px;color:#94a3b8;font-size:14px">Ansluter till ${escHtml(toolFullName('notes'))}…</div>`;
   return;
  }

  const theme = this.activeThemeId();
  const themeDef = getStudioTheme(theme);
  const customSurface = this.getAttribute('surface') || this.doc.surface;
  const surface = customSurface || themeDef.surface || 'nebula';
  applyStudioTheme(this.shell, theme);
  if (this.docBarEl) applyStudioTheme(this.docBarEl, theme);
  this.docBar?.sync();
  this.shell.setAttribute('data-surface', surface);
  const viewMode = this.doc.viewMode || 'keep';
  const allPages = Object.values(this.doc.pages || {})
   .filter(p => !p.archived)
   .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  const allTags = [...new Set(allPages.flatMap(p => p.tags || []))].sort();

  const q = this.searchQuery.trim().toLowerCase();
  const filteredPages = allPages.filter(p => {
   if (this.activeTag && !(p.tags || []).includes(this.activeTag)) return false;
   if (!q) return true;
   if ((p.title || '').toLowerCase().includes(q)) return true;
   return (p.blocks || []).some(
    b =>
     safeCell(b.text).toLowerCase().includes(q) ||
     (b.items || []).some(i => safeCell(i.text).toLowerCase().includes(q)) ||
     (b.rows || []).some(r => r.some(c => safeCell(c).toLowerCase().includes(q)))
   );
  });

  const wmHtml = renderWatermarkMarkup(this.doc.watermark);
  const timerActive = this.doc.timer?.endsAt && this.doc.timer.endsAt > Date.now();
  const saveUi = describeSaveState(this.saveState);

  this.shell.innerHTML = `
    ${customSurface ? renderSurfaceBackdrop(surface) : renderThemeBackdrop(theme)}
    ${wmHtml ? `<div class="suite-watermark">${wmHtml}</div>` : ''}
    <header class="n-topbar">
     <div class="n-brand-group">
      <span class="n-brand">${escHtml(toolFullName('notes'))}</span>
      <input class="n-title-input" type="text" value="${escHtml(this.doc.title)}" aria-label="Titel" ${canEditNotes(this.doc, this.me) ? '' : 'readonly'}>
      <span class="suite-timer n-timer-chip" style="display:${timerActive ? 'inline-flex' : 'none'}">${timerActive ? `⏱ ${formatTimerMs(this.doc.timer.endsAt - Date.now())}` : ''}</span>
     </div>
     <div class="n-actions">
      <div class="n-seg" role="tablist" aria-label="Vyläge">
       <button type="button" data-view="keep" class="${viewMode === 'keep' ? 'on' : ''}">Snabbkort</button>
       <button type="button" data-view="notebook" class="${viewMode === 'notebook' ? 'on' : ''}">Anteckningsbok</button>
      </div>
      <span class="suite-history-group" role="group" aria-label="Historik">
       <button type="button" class="suite-history-btn" data-action="undo" ${this.history?.canUndo() ? '' : 'disabled'} title="Ångra (Ctrl+Z)">↶</button>
       <button type="button" class="suite-history-btn" data-action="redo" ${this.history?.canRedo() ? '' : 'disabled'} title="Gör om (Ctrl+Y)">↷</button>
      </span>
      <button type="button" class="suite-save-btn" data-action="save" data-save-state="${escHtml(this.saveState || 'saved')}" title="${escHtml(saveUi.title)}">💾 <span>${escHtml(saveUi.label)}</span></button>
      <button type="button" class="n-btn" data-action="finder" title="Infoga från andra flikar, filer, bilder eller datakällor (Ctrl+K)">+ Infoga</button>
      <button type="button" class="n-btn" data-action="search" title="Sök och filtrera (Ctrl+F)">🔍</button>
      <button type="button" class="n-btn" data-action="qr" title="QR-kod och deltagarlänk">QR</button>
      <button type="button" class="n-btn" data-action="send-menu" title="Skicka till annan flik">Skicka ↗</button>
      <div class="suite-theme-wrap">
       <button type="button" class="n-btn ${this.themePopOpen ? 'primary' : ''}" data-action="theme-pop" aria-haspopup="menu" aria-expanded="${this.themePopOpen ? 'true' : 'false'}" title="Byt tema i ett klick">🎨 ${escHtml(themeDef.shortLabel)}</button>
       ${this.themePopOpen ? `<div class="suite-theme-pop" role="menu" aria-label="Välj tema">${renderThemePickerOptions(theme, {attrName: 'data-notes-theme-opt'})}</div>` : ''}
      </div>
      <button type="button" class="n-btn" data-action="paste-data">📋 Klistra in data</button>
      <button type="button" class="n-btn" data-action="report">📄 Rapport</button>
      ${this.isAdmin ? '<button type="button" class="n-btn" data-action="facilitate">⚙️ Facilitera</button>' : ''}
     </div>
    </header>

   <div class="n-subbar">
    <input class="n-search" type="search" placeholder="Sök anteckningar, taggar eller tabeller…" value="${escHtml(this.searchQuery)}" aria-label="Sök anteckningar">
    <div class="n-tag-chips">
     <button type="button" class="n-chip ${this.activeTag === '' ? 'on' : ''}" data-tag="">Alla (${allPages.length})</button>
     ${allTags.map(t => `<button type="button" class="n-chip ${this.activeTag === t ? 'on' : ''}" data-tag="${escHtml(t)}">#${escHtml(t)}</button>`).join('')}
    </div>
   </div>

   <main class="n-main">
    ${viewMode === 'keep' ? this.renderKeepView(filteredPages) : this.renderNotebookView(filteredPages)}
   </main>
   <div class="n-bulk-wrap" hidden></div>
   ${this.renderModal()}
   ${this.toastMsg ? `<div class="n-toast">${escHtml(this.toastMsg)}</div>` : ''}
  `;

  this.bindEvents();
  this.renderBulkBar();
  this.applySearchState();
  this.renderBlockPresence();
  if (this._searchCtrl?.isOpen()) this._searchCtrl.refreshPeople();
 }

 renderKeepView(pages) {
  const pinned = pages.filter(p => p.pinned);
  const others = pages.filter(p => !p.pinned);
  const canAdd = canAddNotes(this.doc, this.me);

  return `
   <div class="n-keep-wrap">
    ${
     canAdd
      ? `
     <form class="n-quick-capture" data-quick-form style="--note-color:${escHtml(this.quickColor)}">
      <input class="n-quick-title" name="title" type="text" placeholder="Titel (valfritt)">
      <textarea class="n-quick-input" name="body" rows="2" placeholder="Skriv en snabb anteckning eller stödord… (# rubrik, [] checklista, eller Ctrl+Enter för nytt kort)"></textarea>
      <div class="n-quick-footer">
       <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">
        <input type="text" name="tags" placeholder="Taggar (t.ex. idé, beslut)" style="background:var(--surface);border:1px solid var(--border);border-radius:8px;color:var(--text);padding:4px 8px;font-size:11.5px;width:170px">
        <div class="suite-swatches">
         ${getThemePalette(this.activeThemeId())
          .slice(0, 6)
          .map(
           c =>
            `<button type="button" class="suite-swatch ${c.hex === this.quickColor ? 'on' : ''}" data-qcolor="${c.hex}" style="background:${c.hex}" title="${c.label}"></button>`
          )
          .join('')}
        </div>
       </div>
       <button type="submit" class="n-btn primary" title="Skapa kort (Ctrl+Enter)">+ Skapa kort</button>
      </div>
     </form>
    `
      : ''
    }

    ${pinned.length > 0 ? `<div class="n-keep-section-label">📌 Fästa kort</div><div class="n-keep-grid">${pinned.map(p => this.renderKeepCard(p)).join('')}</div>` : ''}
    ${others.length > 0 ? `${pinned.length > 0 ? '<div class="n-keep-section-label">Anteckningar</div>' : ''}<div class="n-keep-grid">${others.map(p => this.renderKeepCard(p)).join('')}</div>` : ''}
    ${pages.length === 0 ? `<div style="text-align:center;color:var(--muted);padding:40px">Inga anteckningar matchar filtret ännu. Skriv ovan för att börja!</div>` : ''}
   </div>
  `;
 }

 renderKeepCard(page) {
  const prog = getChecklistProgress(page);
  const pct = prog.total > 0 ? Math.round((prog.done / prog.total) * 100) : 0;
  const editable = canEditNotes(this.doc, this.me, page);

  const previewHtml = (page.blocks || [])
   .slice(0, 4)
   .map(b => {
    if (b.kind === 'heading') return `<div style="font-weight:800;margin-bottom:3px">${escHtml(b.text)}</div>`;
    if (b.kind === 'paragraph') return `<div style="white-space:pre-wrap;margin-bottom:4px">${escHtml(b.text)}</div>`;
    if (b.kind === 'checklist') {
     return (b.items || [])
      .slice(0, 4)
      .map(
       it => `
      <label class="n-card-chk ${it.done ? 'done' : ''}" data-stop-card>
       <input type="checkbox" ${it.done ? 'checked' : ''} ${editable ? '' : 'disabled'} data-chk-page="${escHtml(page.id)}" data-chk-block="${escHtml(b.id)}" data-chk-id="${escHtml(it.id)}">
       <span>${escHtml(it.text)}</span>
      </label>
     `
      )
      .join('');
    }
    if (b.kind === 'table' || b.kind === 'data_source') {
     return `<div style="font-size:11.5px;opacity:0.8">📊 Tabell (${(b.rows || []).length} rader × ${(b.headers || []).length} kol)</div>`;
    }
    if (b.kind === 'embed') {
     return `<div style="font-size:11.5px;opacity:0.8">🧩 Inbäddad ${escHtml(b.embedTool)}</div>`;
    }
    return '';
   })
   .join('');

  return `
   <article class="n-card${this.selectedIds.has(page.id) ? ' selected' : ''}" draggable="true" data-card-id="${escHtml(page.id)}" style="--note-color:${escHtml(page.color || '#fff3a8')}">
    <div class="n-card-head">
     <h4 class="n-card-title">${escHtml(page.title)}</h4>
     <button type="button" class="n-card-pin ${page.pinned ? 'on' : ''}" data-pin="${escHtml(page.id)}" title="Fäst överst" data-stop-card>📌</button>
    </div>
    ${
     prog.total > 0
      ? `
     <div class="n-progress">
      <div class="n-progress-bar"><div class="n-progress-fill" style="width:${pct}%"></div></div>
      <span>${prog.done}/${prog.total} klara</span>
     </div>
    `
      : ''
    }
    <div class="n-card-preview">${previewHtml || '<span style="opacity:0.55">Tom anteckning…</span>'}</div>
    ${(page.tags || []).length > 0 ? `<div class="n-card-tags">${page.tags.map(t => `<span class="n-card-tag">#${escHtml(t)}</span>`).join('')}</div>` : ''}
    <div class="n-card-foot" data-stop-card>
     <div style="display:flex;gap:4px">
      <button type="button" class="n-card-mini-btn" data-send-page="${escHtml(page.id)}" data-target="deck" title="Skicka till Deck">→ Deck</button>
      <button type="button" class="n-card-mini-btn" data-send-page="${escHtml(page.id)}" data-target="whiteboard" title="Skicka till Board">→ Board</button>
      <button type="button" class="n-card-mini-btn" data-send-page="${escHtml(page.id)}" data-target="mindmap" title="Skicka till Mind">→ Mind</button>
     </div>
     <button type="button" class="n-card-mini-btn" data-open-notebook="${escHtml(page.id)}" title="Öppna i block-editor">Öppna</button>
    </div>
   </article>
  `;
 }

 renderNotebookView(filteredPages) {
  const sections = Object.values(this.doc.sections || {}).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  const activeSecId = this.doc.sections?.[this.doc.activeSectionId] ? this.doc.activeSectionId : sections[0]?.id;
  const secPages = filteredPages.filter(p => !activeSecId || p.sectionId === activeSecId);
  const activePage = this.doc.pages?.[this.doc.activePageId] || secPages[0] || filteredPages[0] || null;
  const canAdd = canAddNotes(this.doc, this.me);
  const editable = activePage ? canEditNotes(this.doc, this.me, activePage) : false;

  return `
   <aside class="n-sidebar">
    <div class="n-sec-hdr">
     <span>Sektioner</span>
     ${canAdd ? '<button type="button" class="n-btn" style="padding:2px 7px;font-size:11px" data-action="add-section">+</button>' : ''}
    </div>
    <div class="n-sec-list">
     ${sections
      .map(
       s => `
      <button type="button" class="n-nav-item ${s.id === activeSecId ? 'on' : ''}" data-select-sec="${escHtml(s.id)}">
       <span style="display:flex;align-items:center;gap:7px"><span class="n-sec-dot" style="background:${escHtml(s.color || '#a5d8ff')}"></span>${escHtml(s.title)}</span>
      </button>
     `
      )
      .join('')}
    </div>

    <div class="n-sec-hdr" style="margin-top:8px">
     <span>Sidor</span>
     ${canAdd ? '<button type="button" class="n-btn" style="padding:2px 7px;font-size:11px" data-action="add-page">+</button>' : ''}
    </div>
    <div class="n-page-list">
     ${secPages
      .map(
       p => `
      <button type="button" class="n-nav-item ${activePage?.id === p.id ? 'on' : ''}" data-select-page="${escHtml(p.id)}">
       <span>${p.pinned ? '📌 ' : ''}${escHtml(p.title)}</span>
      </button>
     `
      )
      .join('')}
    </div>
   </aside>

   <section class="n-editor-wrap">
    <div class="n-compact-nav">
     <select data-compact-page aria-label="Välj sida">
      ${Object.values(this.doc.pages || {})
       .filter(p => !p.archived)
       .map(
        p =>
         `<option value="${escHtml(p.id)}" ${activePage?.id === p.id ? 'selected' : ''}>${escHtml(this.doc.sections?.[p.sectionId]?.title || 'Sektion')} / ${escHtml(p.title)}</option>`
       )
       .join('')}
     </select>
     ${canAdd ? '<button type="button" class="n-btn" data-action="add-page" title="Ny sida">+ Sida</button>' : ''}
    </div>
    ${activePage ? this.renderPageEditor(activePage, editable) : `<div style="color:var(--muted);padding:32px">Välj eller skapa en sida till vänster.</div>`}
   </section>
  `;
 }

 renderPageEditor(page, editable) {
  return `
   <div class="n-editor n-editor-colored" style="--note-color:${escHtml(page.color || '#fff3a8')}">
    <div class="n-page-header">
     <input class="n-page-title" type="text" value="${escHtml(page.title)}" data-page-title="${escHtml(page.id)}" ${editable ? '' : 'readonly'}>
     <div class="n-page-meta">
      <div class="suite-swatches">
       ${getThemePalette(this.activeThemeId())
        .slice(0, 7)
        .map(
         c =>
          `<button type="button" class="suite-swatch ${page.color === c.hex ? 'on' : ''}" data-page-color="${escHtml(page.id)}" data-hex="${c.hex}" style="background:${c.hex}" title="${c.label}"></button>`
        )
        .join('')}
      </div>
      ${(page.tags || []).map(t => `<span class="n-chip on" style="font-size:11px">#${escHtml(t)} ${editable ? `<span data-rm-tag="${escHtml(t)}" data-page-id="${escHtml(page.id)}" style="margin-left:4px;cursor:pointer">×</span>` : ''}</span>`).join('')}
      ${editable ? `<input type="text" placeholder="+ #tagg" data-add-tag="${escHtml(page.id)}" style="background:var(--surface);border:1px solid var(--border);border-radius:999px;color:var(--text);padding:3px 9px;font-size:11px;width:85px">` : ''}
      <div style="margin-left:auto;display:flex;gap:6px;flex-wrap:wrap">
       <button type="button" class="n-btn" data-send-page="${escHtml(page.id)}" data-target="deck">→ Deck (slides)</button>
       <button type="button" class="n-btn" data-send-page="${escHtml(page.id)}" data-target="whiteboard">→ Board (lappar)</button>
       <button type="button" class="n-btn" data-send-page="${escHtml(page.id)}" data-target="mindmap">→ Mind (grenar)</button>
      </div>
     </div>
    </div>

    ${(page.blocks || []).map(b => this.renderBlock(page.id, b, editable)).join('')}

    ${
     editable
      ? `
     <div class="n-add-block-bar">
      <button type="button" class="n-btn" data-add-blk="heading" data-page-id="${escHtml(page.id)}">+ Rubrik</button>
      <button type="button" class="n-btn" data-add-blk="paragraph" data-page-id="${escHtml(page.id)}">+ Text</button>
      <button type="button" class="n-btn" data-add-blk="checklist" data-page-id="${escHtml(page.id)}">+ Checklista</button>
      <button type="button" class="n-btn" data-add-blk="table" data-page-id="${escHtml(page.id)}">+ Tabell</button>
      <button type="button" class="n-btn" data-add-blk="data_source" data-page-id="${escHtml(page.id)}">+ Live Datakälla</button>
     </div>
    `
      : ''
    }
   </div>
  `;
 }

 renderBlock(pageId, b, editable) {
  let inner = '';
  if (b.kind === 'heading') {
   inner = `<div class="n-ce ${b.level === 2 ? 'n-ce-h2' : 'n-ce-h1'}" contenteditable="${editable}" data-ce-blk="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}" data-placeholder="Rubrik…">${escHtml(b.text)}</div>`;
  } else if (b.kind === 'paragraph') {
   inner = `<div class="n-ce" contenteditable="${editable}" data-ce-blk="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}" data-placeholder="Skriv text eller '/' för kommandon…">${escHtml(b.text)}</div>`;
  } else if (b.kind === 'checklist') {
   inner = `
    <div class="n-chk-list">
     ${(b.items || [])
      .map(
       it => `
      <div class="n-chk-row ${it.done ? 'done' : ''}">
       <input type="checkbox" ${it.done ? 'checked' : ''} ${editable ? '' : 'disabled'} data-chk-page="${escHtml(pageId)}" data-chk-block="${escHtml(b.id)}" data-chk-id="${escHtml(it.id)}">
       <input class="n-chk-text" type="text" placeholder="Skriv punkt (Enter = ny rad)…" value="${escHtml(safeCell(it.text))}" ${editable ? '' : 'readonly'} data-chk-edit-page="${escHtml(pageId)}" data-chk-edit-block="${escHtml(b.id)}" data-chk-edit-id="${escHtml(it.id)}">
       <input class="n-chk-owner" type="text" placeholder="Ägare" value="${escHtml(safeCell(it.owner))}" ${editable ? '' : 'readonly'} data-chk-owner-page="${escHtml(pageId)}" data-chk-owner-block="${escHtml(b.id)}" data-chk-owner-id="${escHtml(it.id)}">
       ${editable && (b.items || []).length > 1 ? `<button type="button" class="n-chk-del" data-del-chk="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}" data-item-id="${escHtml(it.id)}" title="Ta bort rad">×</button>` : ''}
      </div>
     `
      )
      .join('')}
     ${
      editable
       ? `
      <div style="display:flex;gap:6px;margin-top:4px">
       <button type="button" class="n-btn" style="padding:3px 8px;font-size:11px" data-add-chk="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}">+ Rad</button>
       <button type="button" class="n-btn" style="padding:3px 8px;font-size:11px" data-chk-to-table="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}">→ Tabell</button>
      </div>
     `
       : ''
     }
    </div>
   `;
  } else if (b.kind === 'table' || b.kind === 'data_source') {
   const headers = (b.headers || []).map(safeCell);
   const rows = b.rows || [];
   const canMutateTbl = editable && b.kind !== 'data_source';
   inner = `
    <div class="n-table-wrap">
     ${
      b.kind === 'data_source'
       ? `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;flex-wrap:wrap">
       <span class="n-ds-badge">⚡ Live Datakälla: ${escHtml(safeCell(b.sourceConfig?.label || b.sourceConfig?.sourceType || 'C3'))}</span>
       <div style="display:flex;gap:6px">
        <select data-ds-type="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}" style="background:var(--surface);border:1px solid var(--border);border-radius:6px;color:var(--text);font-size:11px;padding:3px 6px">
         <option value="c3_users" ${b.sourceConfig?.sourceType === 'c3_users' ? 'selected' : ''}>C3 Kollegor</option>
         <option value="c3_rooms" ${b.sourceConfig?.sourceType === 'c3_rooms' ? 'selected' : ''}>${escHtml(suiteName())}-rum</option>
         <option value="m365_groups" ${b.sourceConfig?.sourceType === 'm365_groups' ? 'selected' : ''}>Microsoft 365-grupper</option>
         <option value="pulse_top" ${b.sourceConfig?.sourceType === 'pulse_top' ? 'selected' : ''}>Pulse Topp-ord</option>
        </select>
        <button type="button" class="n-btn" style="padding:3px 8px;font-size:11px" data-ds-sync="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}">↻ Synka nu</button>
       </div>
      </div>
     `
       : ''
     }
     <table class="n-table">
      <thead><tr>${headers.map((h, ci) => `<th><div class="n-th-cell"><input type="text" value="${escHtml(h)}" ${canMutateTbl ? '' : 'readonly'} data-tbl-hdr="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}" data-col="${ci}">${canMutateTbl && headers.length > 1 ? `<button type="button" class="n-tbl-del-btn" data-tbl-del-col="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}" data-col="${ci}" title="Ta bort kolumn">×</button>` : ''}</div></th>`).join('')}${canMutateTbl ? '<th class="n-tbl-row-act"></th>' : ''}</tr></thead>
      <tbody>${rows.map((r, ri) => `<tr>${headers.map((_, ci) => `<td><input type="text" value="${escHtml(safeCell(r?.[ci]))}" ${canMutateTbl ? '' : 'readonly'} data-tbl-cell="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}" data-row="${ri}" data-col="${ci}"></td>`).join('')}${canMutateTbl ? `<td class="n-tbl-row-act">${rows.length > 1 ? `<button type="button" class="n-tbl-del-btn" data-tbl-del-row="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}" data-row="${ri}" title="Ta bort rad">×</button>` : ''}</td>` : ''}</tr>`).join('')}${canMutateTbl ? `<tr class="n-tbl-ghost">${headers.map((_, ci) => `<td><input type="text" placeholder="${ci === 0 ? '+ Ny rad (Tab)…' : '…'}" data-tbl-ghost="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}" data-col="${ci}"></td>`).join('')}<td class="n-tbl-row-act"></td></tr>` : ''}</tbody>
     </table>
     ${
      canMutateTbl
       ? `
      <div style="display:flex;gap:6px;margin-top:6px;flex-wrap:wrap">
       <button type="button" class="n-btn" style="padding:3px 8px;font-size:11px" data-tbl-add-row="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}">+ Rad</button>
       <button type="button" class="n-btn" style="padding:3px 8px;font-size:11px" data-tbl-add-col="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}">+ Kolumn</button>
       <button type="button" class="n-btn" style="padding:3px 8px;font-size:11px" data-tbl-to-chk="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}">→ Checklista</button>
      </div>
     `
       : ''
     }
    </div>
   `;
  } else if (b.kind === 'embed') {
   inner = `<div style="font-size:12.5px;color:var(--muted)">🧩 Inbäddat Studio-kort: <strong>${escHtml(b.embedTool)}</strong> (${escHtml(b.embedRoomId)})</div>`;
  }

  return `
   <div class="n-block${this.selectedBlockIds.has(b.id) ? ' selected' : ''}" draggable="${editable}" data-blk-id="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}">
    ${editable ? `<span class="n-drag-handle" title="Dra för att sortera eller skicka till annan ${escHtml(suiteName())}-panel">⋮⋮</span>` : ''}
    <div class="n-block-body">${inner}</div>
    <div class="n-block-actions">
     <button type="button" class="n-btn" style="padding:3px 6px;font-size:11px" data-send-blk="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}" data-target="deck" title="Skicka block till Deck">→ Deck</button>
     ${editable ? `<button type="button" class="n-btn" style="padding:3px 6px;font-size:11px" data-del-blk="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}" title="Ta bort block">×</button>` : ''}
    </div>
    ${
     this.slashBlockId === b.id
      ? `
     <div class="n-slash-menu">
      <button type="button" data-slash-convert="heading" data-blk-id="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}">H1 Rubrik</button>
      <button type="button" data-slash-convert="checklist" data-blk-id="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}">☑ Checklista</button>
      <button type="button" data-slash-convert="table" data-blk-id="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}">📊 Tabell</button>
      <button type="button" data-slash-convert="data_source" data-blk-id="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}">⚡ Live Datakälla</button>
     </div>
    `
      : ''
    }
   </div>
  `;
 }

 renderModal() {
  if (!this.modalKind) return '';
  if (this.modalKind === 'paste-data') {
   const activePage = this.doc.pages?.[this.doc.activePageId];
   const hasActivePage = this.doc.viewMode === 'notebook' && Boolean(activePage);
   return `
    <div class="n-modal-backdrop" data-close-modal>
     <div class="n-modal" data-stop-modal>
      <div class="n-modal-head"><h3>📋 Klistra in CSV, JSON, Markdown-tabell eller checklista</h3><button type="button" class="n-btn" data-close-modal>Stäng</button></div>
      <div class="n-field">
       <label>Klistra in rådata nedan så skapas en redigerbar tabell eller checklista:</label>
       <textarea id="n-paste-input" rows="7" placeholder="Namn, Roll, Status&#10;Anna, Designer, Klar&#10;Erik, Utvecklare, Pågår"></textarea>
      </div>
      ${
       hasActivePage
        ? `<label class="n-field-inline" style="display:flex;align-items:center;gap:8px;font-size:12.5px;margin-bottom:10px;cursor:pointer"><input type="checkbox" id="n-paste-into-active" checked> Infoga i aktiv sida (<strong>${escHtml(activePage.title)}</strong>) även om tabell redan finns</label>`
        : ''
      }
      <div style="display:flex;gap:8px;justify-content:flex-end">
       <button type="button" class="n-btn" data-import-as="checklist">Skapa som Checklista</button>
       <button type="button" class="n-btn primary" data-import-as="table">Skapa som Tabell</button>
      </div>
     </div>
    </div>
   `;
  }
  if (this.modalKind === 'facilitate') {
   const perms = getNotesPermissions(this.doc);
   const currentTheme = this.activeThemeId();
   const wm = this.doc.watermark || {preset: 'none', text: ''};
   return `
    <div class="n-modal-backdrop" data-close-modal>
     <div class="n-modal" data-stop-modal>
      <div class="n-modal-head"><h3>⚙️ Facilitera ${escHtml(toolFullName('notes'))}</h3><button type="button" class="n-btn" data-close-modal>Stäng</button></div>
      <div class="n-field">
       <label>Deltagarbehörighet</label>
       <select id="n-fac-perm">
        <option value="collab" ${perms.editMode === 'collab' ? 'selected' : ''}>Live-samarbete (alla redigerar)</option>
        <option value="add_only" ${perms.editMode === 'add_only' ? 'selected' : ''}>Alla lägger till egna kort</option>
        <option value="admin" ${perms.editMode === 'admin' ? 'selected' : ''}>Endast facilitator redigerar</option>
       </select>
      </div>
      <div class="n-field">
       <label>Tema</label>
       <select id="n-fac-theme">
        ${SUITE_THEMES.map(t => `<option value="${t.id}" ${currentTheme === t.id ? 'selected' : ''}>${escHtml(t.label)}</option>`).join('')}
       </select>
      </div>
      <div class="n-field">
       <label>Vattenmärke</label>
       <select id="n-fac-wm-preset">
        <option value="none" ${wm.preset === 'none' ? 'selected' : ''}>Inget</option>
        <option value="consid" ${wm.preset === 'consid' ? 'selected' : ''}>Consid-logotyp</option>
        <option value="text" ${wm.preset === 'text' ? 'selected' : ''}>Valfri text</option>
       </select>
       <input id="n-fac-wm-text" type="text" placeholder="Vattenmärkestext…" value="${escHtml(wm.text || '')}">
      </div>
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
       <span style="font-size:12px">Timer:</span>
       <button type="button" class="n-btn" data-timer-min="3">3 min</button>
       <button type="button" class="n-btn" data-timer-min="5">5 min</button>
       <button type="button" class="n-btn" data-timer-min="10">10 min</button>
       <button type="button" class="n-btn" data-timer-min="0">Stoppa</button>
      </div>
      <div style="display:flex;justify-content:flex-end;gap:8px">
       <button type="button" class="n-btn primary" data-save-fac>Spara inställningar</button>
      </div>
     </div>
    </div>
   `;
  }
  if (this.modalKind === 'report') {
   const content = this.reportTab === 'md' ? notesToMarkdown(this.doc) : notesToHtml(this.doc);
   return `
    <div class="n-modal-backdrop" data-close-modal>
     <div class="n-modal" data-stop-modal>
      <div class="n-modal-head"><h3>📄 Rapport & Export</h3><button type="button" class="n-btn" data-close-modal>Stäng</button></div>
      <div class="n-seg">
       <button type="button" class="${this.reportTab === 'html' ? 'on' : ''}" data-rep-tab="html">HTML</button>
       <button type="button" class="${this.reportTab === 'md' ? 'on' : ''}" data-rep-tab="md">Markdown</button>
      </div>
      <textarea rows="10" readonly style="background:rgba(255,255,255,0.06);color:#f8fafc;border:1px solid rgba(255,255,255,0.16);border-radius:8px;padding:10px;font-size:12px">${escHtml(content)}</textarea>
      <div style="display:flex;justify-content:flex-end;gap:8px">
       <button type="button" class="n-btn primary" data-copy-report>Kopiera</button>
      </div>
     </div>
    </div>
   `;
  }
  if (this.modalKind === 'send-target') {
   const target = this.pendingTransfer?.targetTool || 'deck';
   return `
    <div class="n-modal-backdrop" data-close-modal>
     <div class="n-modal" data-stop-modal>
      <div class="n-modal-head"><h3>Skicka till ${escHtml(target)}</h3><button type="button" class="n-btn" data-close-modal>Stäng</button></div>
      <p style="margin:0;font-size:13px;color:#cbd5e1">Öppna i <strong>${escHtml(toolFullName('studio'))}</strong> för direkt dra-och-släpp mellan flikar, eller klistra in mål-rummets ID nedan:</p>
      <div class="n-field">
       <label>Mål-rummets ID (t.ex. d_... eller b_...)</label>
       <input id="n-target-room" type="text" placeholder="Klistra in rums-ID">
      </div>
      <div style="display:flex;justify-content:flex-end;gap:8px">
       <button type="button" class="n-btn" data-copy-transfer>Kopiera som JSON</button>
       <button type="button" class="n-btn primary" data-post-transfer>Infoga i rum</button>
      </div>
     </div>
    </div>
   `;
  }
  return '';
 }

 bindEvents() {
  const s = this.root;

  // Title
  s.querySelector('.n-title-input')?.addEventListener('change', e => {
   this.sendOp({type: 'note:setTitle', title: e.target.value});
  });

  // View toggle
  s.querySelectorAll('[data-view]').forEach(btn => {
   btn.addEventListener('click', () => this.sendOp({type: 'note:setViewMode', viewMode: btn.dataset.view}));
  });

  // Search & tags
  s.querySelector('.n-search')?.addEventListener('input', e => {
   this.searchQuery = e.target.value;
   this.render();
   const input = this.root.querySelector('.n-search');
   if (input) {
    input.focus();
    input.setSelectionRange(input.value.length, input.value.length);
   }
  });
  s.querySelectorAll('[data-tag]').forEach(btn => {
   btn.addEventListener('click', () => {
    this.activeTag = btn.dataset.tag;
    this.render();
   });
  });

  // Quick capture
  const qForm = s.querySelector('[data-quick-form]');
  if (qForm) {
   qForm.querySelectorAll('[data-qcolor]').forEach(sw => {
    sw.addEventListener('click', () => {
     this.quickColor = sw.dataset.qcolor;
     qForm.style.setProperty('--note-color', this.quickColor);
     qForm.querySelectorAll('[data-qcolor]').forEach(x => x.classList.toggle('on', x === sw));
    });
   });
   qForm.addEventListener('submit', e => {
    e.preventDefault();
    const title = qForm.elements.title.value.trim();
    const body = qForm.elements.body.value.trim();
    const tags = qForm.elements.tags.value.split(/[,\s]+/).filter(Boolean);
    if (!title && !body) return;
    const blocks = textToBlocks(body);
    this.sendOp({
     type: 'page:add',
     title: title || body.split(/\r?\n/)[0].slice(0, 40) || 'Snabbanteckning',
     color: this.quickColor,
     tags,
     blocks
    });
    requestAnimationFrame(() => {
     this.root.querySelector('[data-quick-form] textarea[name="body"]')?.focus();
    });
   });
  }

  // Keep cards
  s.querySelectorAll('[data-stop-card]').forEach(el => {
   el.addEventListener('click', e => e.stopPropagation());
  });
  s.querySelectorAll('[data-card-id]').forEach(card => {
   card.addEventListener('click', e => {
    if (e.shiftKey) {
     e.preventDefault();
     e.stopPropagation();
     this.selectedIds = toggleSelection(this.selectedIds, card.dataset.cardId, {additive: true});
     this.render();
     return;
    }
    if (this.selectedIds.size) this.selectedIds = new Set();
    this.doc.activePageId = card.dataset.cardId;
    this.sendOp({type: 'note:setViewMode', viewMode: 'notebook'});
   });
   card.addEventListener('dragstart', e => {
    const page = this.doc.pages?.[card.dataset.cardId];
    if (!page || !e.dataTransfer) return;
    e.dataTransfer.setData(TRANSFER_MIME, JSON.stringify({sourceTool: 'notes', sourceRoomId: this.roomId, items: pageToTransferItems(page, this.roomId)}));
    e.dataTransfer.effectAllowed = 'copy';
   });
   card.addEventListener('contextmenu', e => {
    e.preventDefault();
    e.stopPropagation();
    const page = this.doc.pages?.[card.dataset.cardId];
    if (page) this.openSendContextMenu(e.clientX, e.clientY, {page});
   });
  });

  s.querySelectorAll('[data-pin]').forEach(btn => {
   btn.addEventListener('click', e => {
    e.stopPropagation();
    this.sendOp({type: 'page:togglePin', pageId: btn.dataset.pin});
   });
  });
  s.querySelectorAll('[data-open-notebook]').forEach(btn => {
   btn.addEventListener('click', e => {
    e.stopPropagation();
    this.doc.activePageId = btn.dataset.openNotebook;
    this.sendOp({type: 'note:setViewMode', viewMode: 'notebook'});
   });
  });

  // Checkboxes
  s.querySelectorAll('[data-chk-id]').forEach(cb => {
   cb.addEventListener('change', () => {
    this.sendOp({type: 'block:toggleCheck', pageId: cb.dataset.chkPage, blockId: cb.dataset.chkBlock, itemId: cb.dataset.chkId});
   });
  });
  s.querySelectorAll('[data-chk-edit-id]').forEach(inp => {
   const key = `chk:${inp.dataset.chkEditId}`;
   inp.addEventListener('input', () => {
    this.scheduleTextOp(key, {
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
     this.flushTextOps(key);
     const newItemId = `chk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
     this.sendOp({
      type: 'block:addCheckItem',
      pageId: inp.dataset.chkEditPage,
      blockId: inp.dataset.chkEditBlock,
      itemId: newItemId,
      afterItemId: inp.dataset.chkEditId,
      text: ''
     });
     requestAnimationFrame(() => {
      const nextEl = this.root.querySelector(`[data-chk-edit-id="${newItemId}"]`);
      nextEl?.focus();
     });
     return;
    }
    if (e.key === 'Backspace' && inp.value === '') {
     const page = this.doc.pages?.[inp.dataset.chkEditPage];
     const blk = page?.blocks?.find(b => b.id === inp.dataset.chkEditBlock);
     const list = blk?.items || [];
     if (list.length <= 1) return;
     e.preventDefault();
     e.stopPropagation();
     const idx = list.findIndex(it => it.id === inp.dataset.chkEditId);
     const focusTargetId = list[Math.max(0, idx - 1)]?.id;
     this.flushTextOps(key);
     this.sendOp({
      type: 'block:deleteCheckItem',
      pageId: inp.dataset.chkEditPage,
      blockId: inp.dataset.chkEditBlock,
      itemId: inp.dataset.chkEditId
     });
     requestAnimationFrame(() => {
      const prevEl = focusTargetId ? this.root.querySelector(`[data-chk-edit-id="${focusTargetId}"]`) : null;
      prevEl?.focus();
     });
    }
   });
   inp.addEventListener('paste', e => {
    const raw = e.clipboardData?.getData('text/plain') || '';
    if (!raw.includes('\n') && !looksLikeChecklist(raw)) return;
    e.preventDefault();
    e.stopPropagation();
    const parsed = parseChecklistText(raw);
    if (!parsed.length) return;
    this.flushTextOps(key);
    let afterId = inp.dataset.chkEditId;
    if (!inp.value.trim()) {
     const first = parsed.shift();
     this.sendOp({
      type: 'block:updateCheckItem',
      pageId: inp.dataset.chkEditPage,
      blockId: inp.dataset.chkEditBlock,
      itemId: afterId,
      text: first.text
     });
    }
    for (const item of parsed) {
     const nextId = `chk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
     this.sendOp({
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
   inp.addEventListener('blur', () => this.flushTextOps(key));
  });
  s.querySelectorAll('[data-del-chk]').forEach(btn => {
   btn.addEventListener('click', () => {
    this.sendOp({
     type: 'block:deleteCheckItem',
     pageId: btn.dataset.pageId,
     blockId: btn.dataset.delChk,
     itemId: btn.dataset.itemId
    });
   });
  });
  s.querySelectorAll('[data-chk-owner-id]').forEach(inp => {
   const key = `chkOwner:${inp.dataset.chkOwnerId}`;
   inp.addEventListener('input', () => {
    this.scheduleTextOp(key, {
     type: 'block:updateCheckItem',
     pageId: inp.dataset.chkOwnerPage,
     blockId: inp.dataset.chkOwnerBlock,
     itemId: inp.dataset.chkOwnerId,
     owner: inp.value
    });
   });
   inp.addEventListener('blur', () => this.flushTextOps(key));
  });

  // Notebook nav
  s.querySelectorAll('[data-select-sec]').forEach(btn => {
   btn.addEventListener('click', () => {
    this.doc.activeSectionId = btn.dataset.selectSec;
    const first = Object.values(this.doc.pages || {}).find(p => !p.archived && p.sectionId === btn.dataset.selectSec);
    if (first) this.doc.activePageId = first.id;
    saveViewState(this.roomId, {activeSectionId: this.doc.activeSectionId, activePageId: this.doc.activePageId});
    this.render();
   });
  });
  s.querySelectorAll('[data-select-page]').forEach(btn => {
   btn.addEventListener('click', () => {
    this.doc.activePageId = btn.dataset.selectPage;
    saveViewState(this.roomId, {activePageId: this.doc.activePageId});
    this.render();
   });
  });
  s.querySelector('[data-action="add-section"]')?.addEventListener('click', () => {
   this.sendOp({type: 'section:add', title: `Sektion ${Object.keys(this.doc.sections || {}).length + 1}`});
  });
  s.querySelector('[data-action="add-page"]')?.addEventListener('click', () => {
   const id = `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
   this.sendOp({type: 'page:add', id, title: 'Ny sida', sectionId: this.doc.activeSectionId});
  });
  s.querySelector('[data-compact-page]')?.addEventListener('change', e => {
   const pageId = e.target.value;
   const page = this.doc.pages?.[pageId];
   if (!page) return;
   this.doc.activeSectionId = page.sectionId;
   this.doc.activePageId = pageId;
   saveViewState(this.roomId, {activeSectionId: page.sectionId, activePageId: pageId});
   this.render();
  });

  // Page editor
  const titleInput = s.querySelector('[data-page-title]');
  if (titleInput) {
   const key = `title:${titleInput.dataset.pageTitle}`;
   titleInput.addEventListener('input', e => {
    this.scheduleTextOp(key, {type: 'page:update', pageId: e.target.dataset.pageTitle, title: e.target.value});
   });
   titleInput.addEventListener('keydown', e => {
    if (e.key === 'Enter') {
     e.preventDefault();
     this.flushTextOps(key);
     titleInput.blur();
    }
   });
   titleInput.addEventListener('blur', () => this.flushTextOps(key));
  }
  s.querySelectorAll('[data-page-color]').forEach(sw => {
   sw.addEventListener('click', () => {
    this.sendOp({type: 'page:setColor', pageId: sw.dataset.pageColor, color: sw.dataset.hex});
   });
  });
  s.querySelector('[data-add-tag]')?.addEventListener('keydown', e => {
   if (e.key === 'Enter' && e.target.value.trim()) {
    e.preventDefault();
    this.sendOp({type: 'page:addTag', pageId: e.target.dataset.addTag, tag: e.target.value.trim()});
   }
  });
  s.querySelectorAll('[data-rm-tag]').forEach(x => {
   x.addEventListener('click', () => {
    this.sendOp({type: 'page:removeTag', pageId: x.dataset.pageId, tag: x.dataset.rmTag});
   });
  });

  // Block inline edit + slash commands
  this.bindEventsForContainer(s);

  s.querySelectorAll('[data-slash-convert]').forEach(btn => {
   btn.addEventListener('click', () => {
    const kind = btn.dataset.slashConvert;
    this.slashBlockId = null;
    this.sendOp({type: 'block:update', pageId: btn.dataset.pageId, blockId: btn.dataset.blkId, kind, text: ''});
    this.render();
   });
  });

  // Block add/del/drag + contextmenu
  s.querySelectorAll('[data-add-blk]').forEach(btn => {
   btn.addEventListener('click', () => {
    const id = `blk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
    this.sendOp({type: 'block:add', pageId: btn.dataset.pageId, id, kind: btn.dataset.addBlk});
   });
  });
  s.querySelectorAll('[data-del-blk]').forEach(btn => {
   btn.addEventListener('click', () => {
    this.sendOp({type: 'block:delete', pageId: btn.dataset.pageId, blockId: btn.dataset.delBlk});
   });
  });
  s.querySelectorAll('[data-blk-id]').forEach(blkEl => {
   blkEl.addEventListener('click', e => {
    if (e.shiftKey && !e.target.closest('input, textarea, select, [contenteditable]')) {
     e.preventDefault();
     e.stopPropagation();
     this.selectedBlockIds = toggleSelection(this.selectedBlockIds, blkEl.dataset.blkId, {additive: true});
     this.render();
    }
   });
   blkEl.addEventListener('dragstart', e => {
    this.dragBlockId = blkEl.dataset.blkId;
    const page = this.doc.pages?.[blkEl.dataset.pageId];
    const blk = page?.blocks?.find(x => x.id === this.dragBlockId);
    if (blk && e.dataTransfer) {
     const items = pageToTransferItems({...page, blocks: [blk]}, this.roomId);
     e.dataTransfer.setData(TRANSFER_MIME, JSON.stringify({sourceTool: 'notes', sourceRoomId: this.roomId, items}));
     e.dataTransfer.effectAllowed = 'copyMove';
    }
   });
   blkEl.addEventListener('dragover', e => {
    if (this.dragBlockId && this.dragBlockId !== blkEl.dataset.blkId) e.preventDefault();
   });
   blkEl.addEventListener('drop', e => {
    if (!this.dragBlockId || this.dragBlockId === blkEl.dataset.blkId) return;
    e.preventDefault();
    e.stopPropagation();
    const page = this.doc.pages?.[blkEl.dataset.pageId];
    const targetIdx = page?.blocks?.findIndex(x => x.id === blkEl.dataset.blkId) ?? 0;
    const fromId = this.dragBlockId;
    this.dragBlockId = null;
    this.sendOp({type: 'block:move', pageId: blkEl.dataset.pageId, blockId: fromId, targetIndex: targetIdx});
   });
   blkEl.addEventListener('contextmenu', e => {
    if (e.target.closest('input, textarea, select')) return;
    e.preventDefault();
    e.stopPropagation();
    const page = this.doc.pages?.[blkEl.dataset.pageId];
    const blk = page?.blocks?.find(x => x.id === blkEl.dataset.blkId);
    if (page) this.openSendContextMenu(e.clientX, e.clientY, {page, block: blk});
   });
  });

  // Smart clipboard paste inside active Notebook page (creates checklist/table block even if a table already exists)
  const editorEl = s.querySelector('.n-editor');
  if (editorEl) {
   editorEl.addEventListener('paste', e => {
    if (e.target.closest('input, textarea, select, [data-tbl-hdr], [data-tbl-cell], [data-chk-edit-id], [data-chk-owner-id]')) return;
    const raw = e.clipboardData?.getData('text/plain') || '';
    if (!raw.trim()) return;
    const activePage = this.doc.pages?.[this.doc.activePageId];
    if (!activePage || !canEditNotes(this.doc, this.me, activePage)) return;
    const isChecklist = looksLikeChecklist(raw);
    const tbl = !isChecklist && (raw.includes('\t') || raw.includes('|') || (raw.includes('\n') && raw.includes(','))) ? parseAnyDataToTable(raw) : null;
    const isStructuredTbl = Boolean(tbl && tbl.rows.length >= 1 && (tbl.headers.length >= 2 || raw.includes('|') || raw.includes('\t')));
    if (!isChecklist && !isStructuredTbl) return;
    e.preventDefault();
    e.stopPropagation();
    const ceBlk = e.target.closest('[data-ce-blk]');
    const newId = `blk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
    const payload = isChecklist
     ? {kind: 'checklist', items: parseChecklistText(raw)}
     : {kind: 'table', headers: tbl.headers.map(safeCell), rows: tbl.rows.map(r => r.map(safeCell))};
    if (ceBlk && !ceBlk.innerText.trim()) {
     this.sendOp({type: 'block:update', pageId: activePage.id, blockId: ceBlk.dataset.ceBlk, ...payload});
     this.render();
    } else {
     this.sendOp({type: 'block:add', pageId: activePage.id, id: newId, ...payload});
    }
    this.showToast(isChecklist ? 'Checklista inklistrad ✓' : 'Tabell inklistrad ✓');
   });
  }

  // Checklist <-> Table
  s.querySelectorAll('[data-add-chk]').forEach(btn => {
   btn.addEventListener('click', () => {
    const itemId = `chk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
    this.sendOp({type: 'block:addCheckItem', pageId: btn.dataset.pageId, blockId: btn.dataset.addChk, itemId, text: ''});
    requestAnimationFrame(() => this.root.querySelector(`[data-chk-edit-id="${itemId}"]`)?.focus());
   });
  });
  s.querySelectorAll('[data-chk-to-table]').forEach(btn => {
   btn.addEventListener('click', () => {
    const page = this.doc.pages?.[btn.dataset.pageId];
    const blk = page?.blocks?.find(b => b.id === btn.dataset.chkToTable);
    if (!blk) return;
    const tbl = checklistToTable(blk.items || []);
    this.sendOp({type: 'block:update', pageId: btn.dataset.pageId, blockId: blk.id, kind: 'table', headers: tbl.headers, rows: tbl.rows});
    this.render();
   });
  });
  s.querySelectorAll('[data-tbl-to-chk]').forEach(btn => {
   btn.addEventListener('click', () => {
    const page = this.doc.pages?.[btn.dataset.pageId];
    const blk = page?.blocks?.find(b => b.id === btn.dataset.tblToChk);
    if (!blk) return;
    const items = tableToChecklistItems(blk.headers || [], blk.rows || []);
    this.sendOp({type: 'block:update', pageId: btn.dataset.pageId, blockId: blk.id, kind: 'checklist', items});
    this.render();
   });
  });
  s.querySelectorAll('[data-tbl-hdr]').forEach(inp => {
   const key = `tblHdr:${inp.dataset.tblHdr}`;
   inp.addEventListener('input', () => {
    const page = this.doc.pages?.[inp.dataset.pageId];
    const blk = page?.blocks?.find(b => b.id === inp.dataset.tblHdr);
    if (!blk) return;
    const headers = [...(blk.headers || []).map(safeCell)];
    headers[Number(inp.dataset.col)] = inp.value;
    this.scheduleTextOp(key, {type: 'block:update', pageId: inp.dataset.pageId, blockId: blk.id, headers});
   });
   inp.addEventListener('blur', () => this.flushTextOps(key));
  });
  s.querySelectorAll('[data-tbl-cell]').forEach(inp => {
   const key = `tblCell:${inp.dataset.tblCell}`;
   inp.addEventListener('input', () => {
    const page = this.doc.pages?.[inp.dataset.pageId];
    const blk = page?.blocks?.find(b => b.id === inp.dataset.tblCell);
    if (!blk) return;
    const rows = (blk.rows || []).map(r => r.map(safeCell));
    rows[Number(inp.dataset.row)][Number(inp.dataset.col)] = inp.value;
    this.scheduleTextOp(key, {type: 'block:update', pageId: inp.dataset.pageId, blockId: blk.id, rows});
   });
   inp.addEventListener('keydown', e => {
    const page = this.doc.pages?.[inp.dataset.pageId];
    const blk = page?.blocks?.find(b => b.id === inp.dataset.tblCell);
    if (!blk) return;
    const headers = blk.headers || [];
    const rows = (blk.rows || []).map(r => r.map(safeCell));
    const ri = Number(inp.dataset.row);
    const ci = Number(inp.dataset.col);
    if (e.key === 'Tab' && !e.shiftKey && ri === rows.length - 1 && ci === headers.length - 1) {
     e.preventDefault();
     e.stopPropagation();
     rows[ri][ci] = inp.value;
     rows.push(headers.map(() => ''));
     this.flushTextOps(key);
     this.sendOp({type: 'block:update', pageId: inp.dataset.pageId, blockId: blk.id, rows});
     this.render();
     requestAnimationFrame(() => this.root.querySelector(`[data-tbl-cell="${blk.id}"][data-row="${ri + 1}"][data-col="0"]`)?.focus());
    } else if (e.key === 'Enter' && !e.shiftKey) {
     e.preventDefault();
     e.stopPropagation();
     rows[ri][ci] = inp.value;
     this.flushTextOps(key);
     if (ri + 1 >= rows.length) {
      rows.push(headers.map(() => ''));
      this.sendOp({type: 'block:update', pageId: inp.dataset.pageId, blockId: blk.id, rows});
      this.render();
     } else {
      this.sendOp({type: 'block:update', pageId: inp.dataset.pageId, blockId: blk.id, rows});
     }
     requestAnimationFrame(() => this.root.querySelector(`[data-tbl-cell="${blk.id}"][data-row="${ri + 1}"][data-col="${ci}"]`)?.focus());
    }
   });
   inp.addEventListener('blur', () => this.flushTextOps(key));
  });
  s.querySelectorAll('[data-tbl-ghost]').forEach(inp => {
   const commitGhost = nextColDelta => {
    const page = this.doc.pages?.[inp.dataset.pageId];
    const blk = page?.blocks?.find(b => b.id === inp.dataset.tblGhost);
    if (!blk) return;
    const headers = blk.headers || [];
    const rows = (blk.rows || []).map(r => r.map(safeCell));
    const ci = Number(inp.dataset.col);
    const nextRi = rows.length;
    rows.push(headers.map((_, idx) => (idx === ci ? inp.value : '')));
    this.sendOp({type: 'block:update', pageId: inp.dataset.pageId, blockId: blk.id, rows});
    this.render();
    requestAnimationFrame(() => {
     const targetCol = Math.min(headers.length - 1, ci + nextColDelta);
     this.root.querySelector(`[data-tbl-cell="${blk.id}"][data-row="${nextRi}"][data-col="${targetCol}"]`)?.focus();
    });
   };
   inp.addEventListener('keydown', e => {
    if (e.key === 'Enter' || (e.key === 'Tab' && !e.shiftKey && inp.value.trim() !== '')) {
     e.preventDefault();
     e.stopPropagation();
     commitGhost(e.key === 'Tab' ? 1 : 0);
    }
   });
   inp.addEventListener('blur', () => {
    if (inp.value.trim() !== '') commitGhost(0);
   });
  });
  s.querySelectorAll('[data-tbl-add-row]').forEach(btn => {
   btn.addEventListener('click', () => {
    const page = this.doc.pages?.[btn.dataset.pageId];
    const blk = page?.blocks?.find(b => b.id === btn.dataset.tblAddRow);
    if (!blk) return;
    const nextRowIdx = (blk.rows || []).length;
    const rows = [...(blk.rows || []).map(r => r.map(safeCell)), (blk.headers || []).map(() => '')];
    this.sendOp({type: 'block:update', pageId: btn.dataset.pageId, blockId: blk.id, rows});
    this.render();
    requestAnimationFrame(() => {
     this.root.querySelector(`[data-tbl-cell="${blk.id}"][data-row="${nextRowIdx}"][data-col="0"]`)?.focus();
    });
   });
  });
  s.querySelectorAll('[data-tbl-add-col]').forEach(btn => {
   btn.addEventListener('click', () => {
    const page = this.doc.pages?.[btn.dataset.pageId];
    const blk = page?.blocks?.find(b => b.id === btn.dataset.tblAddCol);
    if (!blk) return;
    const nextColIdx = (blk.headers || []).length;
    const headers = [...(blk.headers || []).map(safeCell), `Kol ${nextColIdx + 1}`];
    const rows = (blk.rows || []).map(r => [...r.map(safeCell), '']);
    this.sendOp({type: 'block:update', pageId: btn.dataset.pageId, blockId: blk.id, headers, rows});
    this.render();
    requestAnimationFrame(() => {
     const hdr = this.root.querySelector(`[data-tbl-hdr="${blk.id}"][data-col="${nextColIdx}"]`);
     hdr?.focus();
     hdr?.select();
    });
   });
  });
  s.querySelectorAll('[data-tbl-del-row]').forEach(btn => {
   btn.addEventListener('click', () => {
    const page = this.doc.pages?.[btn.dataset.pageId];
    const blk = page?.blocks?.find(b => b.id === btn.dataset.tblDelRow);
    if (!blk || (blk.rows || []).length <= 1) return;
    const ri = Number(btn.dataset.row);
    const rows = (blk.rows || []).filter((_, idx) => idx !== ri);
    this.sendOp({type: 'block:update', pageId: btn.dataset.pageId, blockId: blk.id, rows});
    this.render();
   });
  });
  s.querySelectorAll('[data-tbl-del-col]').forEach(btn => {
   btn.addEventListener('click', () => {
    const page = this.doc.pages?.[btn.dataset.pageId];
    const blk = page?.blocks?.find(b => b.id === btn.dataset.tblDelCol);
    if (!blk || (blk.headers || []).length <= 1) return;
    const ci = Number(btn.dataset.col);
    const headers = (blk.headers || []).filter((_, idx) => idx !== ci);
    const rows = (blk.rows || []).map(r => r.filter((_, idx) => idx !== ci));
    this.sendOp({type: 'block:update', pageId: btn.dataset.pageId, blockId: blk.id, headers, rows});
    this.render();
   });
  });

  // Data source sync
  s.querySelectorAll('[data-ds-type]').forEach(sel => {
   sel.addEventListener('change', () => {
    const page = this.doc.pages?.[sel.dataset.pageId];
    const blk = page?.blocks?.find(b => b.id === sel.dataset.dsType);
    if (!blk) return;
    this.sendOp({
     type: 'block:update',
     pageId: sel.dataset.pageId,
     blockId: blk.id,
     sourceConfig: {...(blk.sourceConfig || {}), sourceType: sel.value, label: sel.options[sel.selectedIndex]?.text || sel.value}
    });
    this.render();
   });
  });
  s.querySelectorAll('[data-ds-sync]').forEach(btn => {
   btn.addEventListener('click', () => {
    const page = this.doc.pages?.[btn.dataset.pageId];
    const blk = page?.blocks?.find(b => b.id === btn.dataset.dsSync);
    if (blk) this.refreshDataSource(btn.dataset.pageId, blk);
   });
  });

  // Send to Deck / Board / Mind
  s.querySelectorAll('[data-send-page]').forEach(btn => {
   btn.addEventListener('click', e => {
    e.stopPropagation();
    const page = this.doc.pages?.[btn.dataset.sendPage];
    if (page) this.emitTransfer(btn.dataset.target, pageToTransferItems(page, this.roomId));
   });
  });
  s.querySelectorAll('[data-send-blk]').forEach(btn => {
   btn.addEventListener('click', () => {
    const page = this.doc.pages?.[btn.dataset.pageId];
    const blk = page?.blocks?.find(b => b.id === btn.dataset.sendBlk);
    if (page && blk) this.emitTransfer(btn.dataset.target, pageToTransferItems({...page, blocks: [blk]}, this.roomId));
   });
  });

  // Topbar modals & theme picker
  s.querySelector('[data-action="theme-pop"]')?.addEventListener('click', e => {
   e.stopPropagation();
   this.themePopOpen = !this.themePopOpen;
   this.render();
  });
  s.querySelectorAll('[data-notes-theme-opt]').forEach(btn => {
   btn.addEventListener('click', e => {
    e.stopPropagation();
    this.setThemeInstant(btn.dataset.notesThemeOpt);
   });
  });
  s.querySelector('[data-action="undo"]')?.addEventListener('click', () => void this.undo());
  s.querySelector('[data-action="redo"]')?.addEventListener('click', () => void this.redo());
  s.querySelector('[data-action="save"]')?.addEventListener('click', () => void this.saveNow());
  s.querySelector('[data-action="finder"]')?.addEventListener('click', () => this.openFinder());
  s.querySelector('[data-action="search"]')?.addEventListener('click', () => this.openSearch());
  s.querySelector('[data-action="qr"]')?.addEventListener('click', () => this.openNotesQrModal());
  s.querySelector('[data-action="send-menu"]')?.addEventListener('click', e => {
   const page = this.doc.pages?.[this.doc.activePageId] || Object.values(this.doc.pages || {}).find(p => !p.archived);
   if (!page) return;
   const r = e.currentTarget.getBoundingClientRect();
   this.openSendContextMenu(r.left, r.bottom + 6, {page});
  });
  s.querySelector('[data-action="paste-data"]')?.addEventListener('click', () => {
   this.modalKind = 'paste-data';
   this.render();
  });
  s.querySelector('[data-action="facilitate"]')?.addEventListener('click', () => {
   this.modalKind = 'facilitate';
   this.render();
  });
  s.querySelector('[data-action="report"]')?.addEventListener('click', () => {
   this.modalKind = 'report';
   this.render();
  });

  // Modal actions
  s.querySelectorAll('[data-close-modal]').forEach(el => {
   el.addEventListener('click', () => {
    this.modalKind = null;
    this.render();
   });
  });
  s.querySelector('[data-stop-modal]')?.addEventListener('click', e => e.stopPropagation());

  s.querySelectorAll('[data-import-as]').forEach(btn => {
   btn.addEventListener('click', () => {
    const raw = s.querySelector('#n-paste-input')?.value || '';
    const intoActive = Boolean(s.querySelector('#n-paste-into-active')?.checked);
    const activePage = this.doc.pages?.[this.doc.activePageId];
    let block;
    if (btn.dataset.importAs === 'checklist') {
     if (looksLikeChecklist(raw) || (!raw.includes(',') && !raw.includes('\t') && !raw.includes('|'))) {
      block = {kind: 'checklist', items: parseChecklistText(raw)};
     } else {
      const tbl = parseAnyDataToTable(raw);
      block = {kind: 'checklist', items: tableToChecklistItems(tbl.headers, tbl.rows)};
     }
    } else {
     const tbl = parseAnyDataToTable(raw);
     block = {kind: 'table', headers: tbl.headers.map(safeCell), rows: tbl.rows.map(r => r.map(safeCell))};
    }
    this.modalKind = null;
    if (intoActive && activePage) {
     const id = `blk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
     this.sendOp({type: 'block:add', pageId: activePage.id, id, ...block});
    } else {
     const pageId = `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
     this.sendOp({
      type: 'page:add',
      id: pageId,
      title: `Importerad ${btn.dataset.importAs === 'checklist' ? 'checklista' : 'tabell'}`,
      sectionId: this.doc.activeSectionId,
      blocks: [block]
     });
    }
    this.showToast('Data importerad!');
   });
  });

  s.querySelectorAll('[data-timer-min]').forEach(btn => {
   btn.addEventListener('click', () => {
    const mins = Number(btn.dataset.timerMin);
    this.sendOp({
     type: 'note:setTimer',
     timer: mins > 0 ? {endsAt: Date.now() + mins * 60000, durationMs: mins * 60000, label: `${mins} min`} : null
    });
   });
  });

  s.querySelector('[data-save-fac]')?.addEventListener('click', () => {
   const editMode = s.querySelector('#n-fac-perm')?.value || 'collab';
   const theme = s.querySelector('#n-fac-theme')?.value || 'space';
   const preset = s.querySelector('#n-fac-wm-preset')?.value || 'none';
   const text = s.querySelector('#n-fac-wm-text')?.value || '';
   this.sendOp({type: 'note:setPermissions', editMode});
   this.sendOp({type: 'note:setTheme', theme});
   this.sendOp({type: 'note:setWatermark', watermark: {preset, text}});
   this.modalKind = null;
   this.render();
  });

  s.querySelectorAll('[data-rep-tab]').forEach(btn => {
   btn.addEventListener('click', () => {
    this.reportTab = btn.dataset.repTab;
    this.render();
   });
  });
  s.querySelector('[data-copy-report]')?.addEventListener('click', () => {
   const text = this.reportTab === 'md' ? notesToMarkdown(this.doc) : notesToHtml(this.doc);
   navigator.clipboard?.writeText?.(text);
   this.showToast('Rapport kopierad!');
  });
  s.querySelector('[data-copy-transfer]')?.addEventListener('click', () => {
   navigator.clipboard?.writeText?.(JSON.stringify(this.pendingTransfer, null, 2));
   this.modalKind = null;
   this.showToast('JSON kopierad!');
  });
  s.querySelector('[data-post-transfer]')?.addEventListener('click', async () => {
   const room = s.querySelector('#n-target-room')?.value?.trim();
   if (!room || !this.pendingTransfer) return;
   this.dispatchEvent(
    new CustomEvent('studio-remote-transfer', {
     bubbles: true,
     composed: true,
     detail: {...this.pendingTransfer, targetRoomId: room}
    })
   );
   this.modalKind = null;
   this.showToast(`Skickat till rum ${room}`);
  });
 }

 renderBulkBar() {
  const wrap = this.shell?.querySelector('.n-bulk-wrap');
  if (!wrap) return;
  const viewMode = this.doc?.viewMode || 'keep';
  const ids = viewMode === 'keep' ? [...this.selectedIds].filter(id => this.doc?.pages?.[id]) : [...this.selectedBlockIds];
  if (ids.length < 2) {
   wrap.hidden = true;
   wrap.innerHTML = '';
   return;
  }
  const actions = [
   {id: 'to-board', label: '-> Board', title: 'Skicka markerade till Board'},
   {id: 'to-deck', label: '-> Deck', title: 'Skicka markerade till Deck'},
   {id: 'delete', label: 'Ta bort', danger: true, title: 'Ta bort markerade'}
  ];
  wrap.hidden = false;
  wrap.innerHTML = `<div class="suite-bulk-bar">${renderBulkBarHtml({
   count: ids.length,
   unitLabel: viewMode === 'keep' ? 'kort markerade' : 'block markerade',
   palette: viewMode === 'keep' ? getThemePalette(this.activeThemeId()) : [],
   actions
  })}</div>`;
  wrap.onclick = e => {
   e.stopPropagation();
   const color = e.target.closest('[data-bulk-color]')?.dataset.bulkColor;
   if (color && viewMode === 'keep') {
    for (const pid of ids) this.sendOp({type: 'page:setColor', pageId: pid, color});
    return;
   }
   const act = e.target.closest('[data-bulk-act]')?.dataset.bulkAct;
   if (!act) return;
   if (act === 'clear') {
    this.selectedIds = new Set();
    this.selectedBlockIds = new Set();
    this.render();
   } else if (act === 'delete') {
    if (viewMode === 'keep') {
     for (const pid of ids) this.sendOp({type: 'page:archive', pageId: pid});
     this.selectedIds = new Set();
    } else {
     const pageId = this.doc?.activePageId;
     if (pageId) for (const bid of ids) this.sendOp({type: 'block:delete', pageId, blockId: bid});
     this.selectedBlockIds = new Set();
    }
    this.render();
   } else if (act === 'to-board' || act === 'to-deck') {
    const targetTool = act === 'to-board' ? 'whiteboard' : 'deck';
    const items = [];
    if (viewMode === 'keep') {
     for (const pid of ids) {
      const p = this.doc?.pages?.[pid];
      if (p) items.push(...pageToTransferItems(p, this.roomId));
     }
    } else {
     const page = this.doc?.pages?.[this.doc?.activePageId];
     for (const bid of ids) {
      const b = page?.blocks?.find(x => x.id === bid);
      if (b) items.push(...pageToTransferItems({...page, blocks: [b]}, this.roomId));
     }
    }
    this.sendTransfer(targetTool, 'copy', items);
    this.showToast(`${items.length} objekt skickade.`);
   }
  };
 }

 bindEventsForContainer(container) {
  if (!container) return;
  container.querySelectorAll('[data-ce-blk]').forEach(ce => {
   const key = `blk:${ce.dataset.ceBlk}`;
   const pageId = ce.dataset.pageId;
   const blockId = ce.dataset.ceBlk;
   const crdtKey = `${pageId}:${blockId}`;

   ce.addEventListener('focus', () => {
    if (this.rt?.crdt && pageId && blockId) {
     const blk = this.doc?.pages?.[pageId]?.blocks?.find(b => b.id === blockId);
     const crdt = this.ensureBlockCrdt(pageId, blockId, blk?.text ?? ce.innerText ?? '');
     this.rt.crdt(crdtKey, {op: 'sync', vector: crdt.getStateVector(), baseText: blk?.text ?? ''});
    }
   });

   ce.addEventListener('input', () => {
    const txt = ce.innerText;
    if (txt === '/') {
     this.slashBlockId = blockId;
     this.render();
     return;
    }
    if (this.slashBlockId === blockId && !txt.startsWith('/')) {
     this.slashBlockId = null;
    }
    if (this.rt?.crdt && pageId && blockId) {
     const blk = this.doc?.pages?.[pageId]?.blocks?.find(b => b.id === blockId);
     const crdt = this.ensureBlockCrdt(pageId, blockId, blk?.text ?? '');
     const {changed, ops, text} = crdt.applyDiff(txt);
     if (changed && ops.length) {
      if (blk) blk.text = text;
      this.rt.crdt(crdtKey, {op: 'update', ops});
      return;
     }
    }
    this.scheduleTextOp(key, {type: 'block:update', pageId, blockId, text: txt});
   });
   ce.addEventListener('keydown', e => {
    if (e.key === 'Enter') {
     if (ce.classList.contains('n-ce-h1') || ce.classList.contains('n-ce-h2')) {
      e.preventDefault();
      this.flushTextOps(key);
      ce.blur();
     } else if (!e.shiftKey) {
      this.flushTextOps(key);
     }
    }
   });
   ce.addEventListener('blur', () => this.flushTextOps(key));
  });
 }
}

if (!customElements.get('emergens-notes')) {
 customElements.define('emergens-notes', EmergensNotes);
}
