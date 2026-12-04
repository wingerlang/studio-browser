// Webbkomponent <emergens-studio>: Masterprogrammet med flikar, dynamisk split-screen,
// dra-för-att-dela, flytta/kopiera (Alt), pop-out, global docka och Universal Block Bus.

import {connectRealtime} from '../../realtime/client.mjs';
import {COMMAND_COLLECT_EVENT, isEventInsideSuiteModal, openCommandPalette, openPaletteForHost} from '../../suite/commandPalette.mjs';
import {computeLiveLinkUpdateOps, docToTransferItems, transferItemsToTargetOps} from '../../suite/convert.mjs';
import {openShareQrModal, resolveShareInfo} from '../../suite/share.mjs';
import {createDocumentBarController} from '../../suite/docBar.mjs';
import {getHostAdapter, resolveToolApiBase} from '../../suite/hostAdapter.mjs';
import {attachToolStyles} from '../../suite/styleLoader.mjs';
import {defineCustomElementOnce} from '../../suite/toolElementBase.mjs';
import {
 applyStudioTheme,
 describeSaveState,
 escHtml,
 formatTimerMs,
 getStudioTheme,
 loadViewState,
 normalizeStudioThemeId,
 renderSurfaceBackdrop,
 renderThemeBackdrop,
 renderThemePickerOptions,
 saveViewState,
 SUITE_SURFACES,
 SUITE_THEMES,
 suiteName,
 toolFullName,
 toolShortName
} from '../../suite/tokens.mjs';
import {applyStudioOp, applyStudioPatch, getVisiblePaneCount, mergeStudioLocalView} from '../model.mjs';
import {studioToHtml, studioToMarkdown} from '../report.mjs';
import {computeOverlayPosition} from './overlay.mjs';

const TRANSFER_MIME = 'application/x-emergens-studio';
const TAB_MIME = 'application/x-emergens-studio-tab';
const TOOL_TEMPLATES = {
 notes: [
  {id: 'blank', label: 'Tom (förval)'},
  {id: 'meeting_notes', label: 'Mötesanteckningar'},
  {id: 'project_keep', label: 'Idékort & Sprint'},
  {id: 'workshop', label: 'Workshop / Retro'}
 ],
 whiteboard: [
  {id: 'blank', label: 'Tom yta (förval)'},
  {id: 'retro', label: 'Retro (Stop/Start/Keep)'},
  {id: 'kanban', label: 'Kanban-tavla'},
  {id: 'workshop', label: 'Workshop'}
 ],
 pulse: [
  {id: 'blank', label: 'Ordmoln (förval)'},
  {id: 'choice', label: 'Snabb omröstning'},
  {id: 'scale', label: 'Puls-skala'}
 ],
 mindmap: [
  {id: 'blank', label: 'Tom tankekarta (förval)'},
  {id: 'brainstorm', label: 'Brainstorm-grenar'}
 ],
 deck: [
  {id: 'blank', label: 'Tom presentation (förval)'},
  {id: 'workshop', label: 'Workshop-deck'},
  {id: 'retro', label: 'Retro-genomgång'}
 ],
 ark: [
  {id: 'blank', label: 'Tomt kalkylblad (förval)'},
  {id: 'budget', label: 'Kvartalsbudget & Utfall'},
  {id: 'kpi_tracker', label: 'KPI & Måluppföljning'},
  {id: 'project_plan', label: 'Projektplan & Leverabler'}
 ],
 source: [
  {id: 'blank', label: 'Tom Source (förval)'},
  {id: 'aw_gallery', label: 'AW-bilder & Eventgalleri'},
  {id: 'org_directory', label: 'Organisationskarta & Kontor'},
  {id: 'events_feed', label: 'Event & Webhook-flöde'}
 ]
};

const SVG_ICONS = {
 notes: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="13" y2="17"/></svg>`,
 whiteboard: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="3" width="18" height="18" rx="1"/><line x1="9" y1="3" x2="9" y2="21"/><line x1="15" y1="3" x2="15" y2="21"/></svg>`,
 pulse: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>`,
 mindmap: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="3"/><path d="M12 3v6m0 6v6M3 12h6m6 0h6"/></svg>`,
 deck: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="2" y="4" width="20" height="14" rx="1"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="18" x2="12" y2="21"/></svg>`,
 ark: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="3" width="18" height="18" rx="1"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="3" y1="15" x2="21" y2="15"/><line x1="9" y1="3" x2="9" y2="21"/><line x1="15" y1="3" x2="15" y2="21"/></svg>`,
 source: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>`,
 gear: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>`
};

const TOOL_META = {
 notes: {tag: 'emergens-notes', icon: SVG_ICONS.notes, label: 'Notes'},
 whiteboard: {
  tag: 'emergens-whiteboard',
  icon: SVG_ICONS.whiteboard,
  label: 'Board'
 },
 pulse: {tag: 'emergens-pulse', icon: SVG_ICONS.pulse, label: 'Pulse'},
 mindmap: {tag: 'emergens-mindmap', icon: SVG_ICONS.mindmap, label: 'Mind'},
 deck: {tag: 'emergens-deck', icon: SVG_ICONS.deck, label: 'Deck'},
 ark: {tag: 'emergens-ark', icon: SVG_ICONS.ark, label: 'Ark'},
 source: {tag: 'emergens-source', icon: SVG_ICONS.source, label: 'Source'}
};

const LAYOUT_LABELS = [
 {id: '1', label: '1'},
 {id: '2-col', label: '2'},
 {id: '3-col', label: '3'},
 {id: '2x2', label: '2×2'},
 {id: 'sidebar', label: '◧'}
];

export class EmergensStudio extends HTMLElement {
 constructor() {
  super();
  this.root = this.attachShadow({mode: 'open'});
  this.doc = null;
  this.me = null;
  this.rt = null;
  this.modalKind = null; // null | 'launcher' | 'watermark' | 'report' | 'presets' | 'transfer-mode'
  this.localTheme = null;
  this.themePopOpen = false;
  this.pendingTransfer = null;
  this.sourceDocs = new Map(); // roomId -> {tool, doc}
  this._liveQueue = new Set();
  this._liveRunning = false;
  this._launching = false;
  this.launcherTool = 'notes';
  this.launcherTemplate = 'blank';
  this.launcherDraftTitle = '';
  this.launcherDraftRoom = '';
  this.reportTab = 'html';
  this.draggingTabId = null;
  this.laserOn = false;
  this.remoteLasers = new Map(); // senderId -> {tabId, rx, ry, name, color, at}
  this._localLaser = null;
  this._laserLastSend = 0;
  this.paneElements = new Map(); // key: `${paneIdx}:${tab.tabId}` -> HTMLElement
  this.saveStatus = 'saved'; // 'saved' | 'dirty' | 'saving' | 'local'
  this.docAccess = null;
  this.docBar = null;
  this.docBarEl = null;
  this.toastMsg = '';
  this.toastTimer = null;
  this.timerInterval = null;
  this._onTransfer = e => this.handleStudioTransfer(e);
  this._onSourceUpdated = e => this.handleSourceUpdated(e);
  this._onConvertBoard = e => this.handleConvertBoard(e);
  this._onKeyDown = e => {
   if (e.key === 'Escape' && isEventInsideSuiteModal(e)) return;
   if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
    e.preventDefault();
    void this.saveAll();
    return;
   }
   if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
    e.preventDefault();
    e.stopPropagation();
    this.openActiveSearch();
    return;
   }
   if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation?.();
    openPaletteForHost(this, {initialMode: 'hybrid', toggle: true});
    return;
   }
   const path = e.composedPath ? e.composedPath() : [e.target];
   const typing = path.some(el => el instanceof Element && el.matches?.('input, textarea, select, [contenteditable]'));
   if (!typing && !e.ctrlKey && !e.metaKey && !e.altKey && (e.key === 'l' || e.key === 'L') && !this.modalKind) {
    this.toggleLaser();
    return;
   }
   if (e.key === 'Escape' && this.themePopOpen) {
    this.themePopOpen = false;
    this.renderOverlayLayer(this.activeThemeId());
    this.dockEl?.querySelector('[data-action="theme-pop"]')?.setAttribute('aria-expanded', 'false');
    return;
   }
   if (e.key === 'Escape' && this.modalKind) {
    this.modalKind = null;
    this.render();
   }
  };
  this._onGlobalPointerDown = e => {
   if (!this.themePopOpen) return;
   const path = e.composedPath ? e.composedPath() : [e.target];
   if (path.some(el => el?.classList?.contains?.('s-overlay-pop') || el?.dataset?.action === 'theme-pop')) return;
   this.themePopOpen = false;
   this.render();
  };
  this._onViewportChange = () => {
   if (!this.themePopOpen) return;
   this.positionThemePopover();
  };
 }

 static get observedAttributes() {
  return ['room', 'office-name', 'theme'];
 }

 attributeChangedCallback(name, oldVal, newVal) {
  if (name === 'room' && oldVal !== newVal && this.isConnected) {
   this.connect();
   return;
  }
  if (name === 'theme' && newVal) {
   this.localTheme = null;
   if (this.isConnected) this.render();
  }
  if (name === 'office-name' && this.isConnected) this.render();
 }

 activeThemeId() {
  return normalizeStudioThemeId(this.localTheme || this.doc?.theme || this.getAttribute('theme') || 'space');
 }

 setThemeInstant(id) {
  const normalized = normalizeStudioThemeId(id);
  this.localTheme = normalized;
  this.themePopOpen = false;
  if (this.shell) applyStudioTheme(this.shell, normalized);
  for (const el of this.paneElements.values()) {
   el.setAttribute('theme', normalized);
  }
  this.dispatchEvent(
   new CustomEvent('studio-theme-change', {
    bubbles: true,
    composed: true,
    detail: {theme: normalized}
   })
  );
  if (this.doc) this.sendOp({type: 'studio:setTheme', theme: normalized});
  this.render();
 }

 get server() {
  return (this.getAttribute('server') || location.origin).replace(/\/$/, '');
 }

 get apiBase() {
  return resolveToolApiBase(this.server, this.getAttribute('api-base'));
 }

 get roomId() {
  return this.getAttribute('room') || '';
 }

 connectedCallback() {
  if (!this._initialized) {
   this._initialized = true;
   this.shell = document.createElement('div');
   this.shell.className = 'studio is-loading';
   this.root.append(this.shell);
   attachToolStyles(this.root, {
    hrefs: [new URL('../../suite/suite.css', import.meta.url).href, new URL('./studio.css', import.meta.url).href],
    hostCss: ':host{display:block;min-height:0}',
    revealEl: this.shell
   });
   if (!this.root.querySelector('[aria-live]')) {
    const sr = document.createElement('div');
    sr.setAttribute('aria-live', 'polite');
    sr.setAttribute('role', 'status');
    sr.style.cssText = 'position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0;';
    this.root.appendChild(sr);
   }
  }

  this.addEventListener('studio-transfer', this._onTransfer);
  this.root.addEventListener('studio-transfer', this._onTransfer);
  this.addEventListener('studio-source-updated', this._onSourceUpdated);
  this.root.addEventListener('studio-source-updated', this._onSourceUpdated);
  this.addEventListener('tool-convert-board', this._onConvertBoard);
  this.root.addEventListener('tool-convert-board', this._onConvertBoard);
  this._onQuerySources = e => this.handleQuerySources(e);
  this._onOpenRoom = e => this.handleOpenRoom(e);
  this._onCommandCollect = e => this.handleCommandCollect(e);
  this.addEventListener('studio-query-sources', this._onQuerySources);
  this.root.addEventListener('studio-query-sources', this._onQuerySources);
  this.addEventListener('studio-open-room', this._onOpenRoom);
  this.root.addEventListener('studio-open-room', this._onOpenRoom);
  this.addEventListener(COMMAND_COLLECT_EVENT, this._onCommandCollect);
  globalThis.addEventListener('keydown', this._onKeyDown, true);
  globalThis.addEventListener('pointerdown', this._onGlobalPointerDown, true);
  globalThis.addEventListener('resize', this._onViewportChange);
  this.timerInterval = setInterval(() => {
   this.updateTimerChip();
   this.pruneRemoteLasers();
  }, 600);
  if (this.roomId && !this.rt) this.connect();
 }

 disconnectedCallback() {
  this.removeEventListener('studio-transfer', this._onTransfer);
  this.root.removeEventListener('studio-transfer', this._onTransfer);
  this.removeEventListener('studio-source-updated', this._onSourceUpdated);
  this.root.removeEventListener('studio-source-updated', this._onSourceUpdated);
  this.removeEventListener('tool-convert-board', this._onConvertBoard);
  this.root.removeEventListener('tool-convert-board', this._onConvertBoard);
  this.removeEventListener('studio-query-sources', this._onQuerySources);
  this.root.removeEventListener('studio-query-sources', this._onQuerySources);
  this.removeEventListener('studio-open-room', this._onOpenRoom);
  this.root.removeEventListener('studio-open-room', this._onOpenRoom);
  this.removeEventListener(COMMAND_COLLECT_EVENT, this._onCommandCollect);
  globalThis.removeEventListener('keydown', this._onKeyDown, true);
  globalThis.removeEventListener('pointerdown', this._onGlobalPointerDown, true);
  globalThis.removeEventListener('resize', this._onViewportChange);
  clearInterval(this.timerInterval);
  clearTimeout(this.toastTimer);
  this.docBar?.destroy?.();
  this.docBar = null;
  this.rt?.close?.();
  this.rt = null;
 }

 connect() {
  this.rt?.close?.();
  if (!this.roomId) return;
  const wsBase = this.server.replace(/^http/, 'ws');
  const ticket = this.getAttribute('ticket') || undefined;
  const adminKey = this.getAttribute('admin-key') || localStorage.getItem(`emergens.board.admin.${this.roomId}`) || undefined;
  const name = this.getAttribute('name') || 'Deltagare';
  this.rt = connectRealtime({
   url: `${wsBase}/ws`,
   room: this.roomId,
   hello: {tool: 'studio', ticket, adminKey, name},
   reducer: {
    apply: (state, op, actor) => {
     const next = applyStudioOp(state, op, actor);
     return next === state ? {ok: false, error: 'Ingen ändring'} : {ok: true, state: next};
    },
    patch: applyStudioPatch
   }
  });
  const applyLocalView = doc => {
   if (!doc) return doc;
   return mergeStudioLocalView(doc, loadViewState(this.roomId));
  };
  this.rt.on('welcome', (msg, initialDoc) => {
   this.me = msg?.me ?? this.rt.me;
   this.docAccess = msg?.meta?.access ?? this.docAccess;
   const doc = initialDoc ?? msg?.doc ?? this.doc;
   this.doc = applyLocalView(doc);
   this.render();
  });
  this.rt.on('doc', doc => {
   this.doc = applyLocalView(doc);
   this.render();
  });
  this.rt.on('signal', (kind, data, from) => {
   if (kind === 'laser' && data?.tabId) {
    this.remoteLasers.set(String(from || 'peer'), {
     ...data,
     at: Date.now()
    });
    this.renderLasers();
    return;
   }
   if (kind === 'access-changed' && data?.access) {
    this.docAccess = data.access;
    this.docBar?.sync();
   }
  });
  this.rt.on('saveState', state => {
   this.saveStatus = state;
   this.updateSaveChip();
  });
 }

 sendOp(op) {
  const next = applyStudioOp(this.doc, op, this.me || {id: 'local', role: 'admin'});
  if (next !== this.doc) this.doc = next;
  saveViewState(this.roomId, {
   layout: this.doc?.layout,
   splitRatio: this.doc?.splitRatio,
   panes: this.doc?.panes,
   activePaneIndex: this.doc?.activePaneIndex,
   knownTabIds: (this.doc?.tabs || []).map(t => t.tabId),
   theme: this.doc?.theme,
   surface: this.doc?.surface
  });
  if (this.rt?.op) {
   void this.rt.op(op);
  } else {
   this.render();
  }
 }

 getActivePaneElement() {
  const activeTabId = this.doc?.panes?.[this.doc?.activePaneIndex || 0];
  for (const el of this.paneElements.values()) {
   const paneSec = el.closest?.('.s-pane');
   if (paneSec?.dataset?.paneTab === activeTabId) return el;
  }
  return [...this.paneElements.values()][0] || null;
 }

 getSaveChipLabel() {
  return describeSaveState(this.saveStatus).label;
 }

 updateSaveChip() {
  this.docBar?.sync();
  const btn = this.dockEl?.querySelector('[data-action="save-all"]');
  if (!btn) return;
  const ui = describeSaveState(this.saveStatus);
  btn.dataset.saveState = this.saveStatus || 'saved';
  btn.title = ui.title;
  const span = btn.querySelector('span');
  if (span) span.textContent = ui.label;
  else btn.textContent = ui.label;
  btn.classList.toggle('is-dirty', ui.dirty);
 }

 async saveAll() {
  this.saveStatus = 'saving';
  this.updateSaveChip();
  const tasks = [];
  if (typeof this.rt?.flushNow === 'function') tasks.push(this.rt.flushNow());
  for (const el of this.paneElements.values()) {
   if (typeof el.saveNow === 'function') tasks.push(el.saveNow());
   else if (typeof el.rt?.flushNow === 'function') tasks.push(el.rt.flushNow());
  }
  await Promise.allSettled(tasks);
  this.saveStatus = 'saved';
  this.updateSaveChip();
  this.showToast('Allt sparat till servern ✓');
 }

 showToast(msg) {
  this.toastMsg = msg;
  clearTimeout(this.toastTimer);
  this.toastTimer = setTimeout(() => {
   this.toastMsg = '';
   this.render();
  }, 2600);
  this.render();
 }

 updateTimerChip() {
  const el = this.root.querySelector('.s-timer-chip');
  if (!el) return;
  const endsAt = this.doc?.timer?.endsAt;
  if (!endsAt || endsAt <= Date.now()) {
   el.style.display = 'none';
   return;
  }
  el.style.display = 'inline-flex';
  el.textContent = `⏱ ${formatTimerMs(endsAt - Date.now())}`;
 }

 async handleStudioTransfer(e) {
  const detail = e.detail;
  if (!detail?.targetTool || !Array.isArray(detail.items)) return;
  e.preventDefault();
  e.stopPropagation();
  const srcTool = detail.sourceTool || '';
  const srcRoom = detail.sourceRoomId || '';
  const normalizedItems = detail.items.map(it => ({
   ...it,
   sourceTool: it.sourceTool || srcTool,
   sourceRoomId: it.sourceRoomId || srcRoom
  }));
  if (detail.mode === 'copy' || detail.mode === 'live') {
   const promise = this.deliverTransferToTool(detail.targetTool, normalizedItems, detail.targetTabId || null, {liveLink: detail.mode === 'live'});
   if (typeof detail.setResult === 'function') detail.setResult(promise);
   await promise;
   return;
  }
  this.pendingTransfer = {
   sourceTool: srcTool,
   sourceRoomId: srcRoom,
   targetTool: detail.targetTool,
   items: normalizedItems,
   targetTabId: detail.targetTabId || null
  };
  this.modalKind = 'transfer-mode';
  this.render();
 }

 async handleConvertBoard(e) {
  const detail = e.detail;
  if (!detail?.state) return;
  e.preventDefault();
  e.stopPropagation();
  const notes = Object.values(detail.state.notes || {});
  const items = notes.map(n => ({
   kind: n.kind || 'note',
   title: n.title || '',
   text: n.text || '',
   color: n.color || '#fef08a',
   sourceTool: detail.source || 'tool'
  }));
  if (!items.length) return;
  await this.deliverTransferToTool('whiteboard', items, null, {
   liveLink: false,
   createNew: true
  });
 }

 handleSourceUpdated(e) {
  const detail = e.detail;
  const sourceRoomId = detail?.sourceRoomId || detail?.roomId;
  const sourceTool = detail?.sourceTool || detail?.tool || 'notes';
  if (!sourceRoomId || !detail?.doc) return;
  this.sourceDocs.set(sourceRoomId, {tool: sourceTool, doc: detail.doc});
  this._liveQueue.add(sourceRoomId);
  void this.drainLiveLinkQueue();
 }

 async drainLiveLinkQueue() {
  if (this._liveRunning) return;
  this._liveRunning = true;
  try {
   while (this._liveQueue.size > 0) {
    const nextIds = [...this._liveQueue];
    this._liveQueue.clear();
    for (const sourceRoomId of nextIds) {
     const info = this.sourceDocs.get(sourceRoomId);
     if (info?.doc) await this.propagateLiveLinks(sourceRoomId, info.doc);
    }
   }
  } finally {
   this._liveRunning = false;
  }
 }

 async applyOpsToChild(childEl, ops, {fromLiveSync = false} = {}) {
  if (!childEl || !ops?.length) return false;
  if (fromLiveSync && typeof childEl.sendOp === 'function') {
   for (const op of ops) childEl.sendOp(op, {recordUndo: false, skipHistory: true, fromLiveSync: true});
   return true;
  }
  if (typeof childEl.op === 'function') {
   for (const op of ops) await childEl.op(op);
   return true;
  }
  if (typeof childEl.sendOp === 'function') {
   for (const op of ops) childEl.sendOp(op);
   return true;
  }
  if (childEl.rt?.op) {
   for (const op of ops) await childEl.rt.op(op);
   return true;
  }
  return false;
 }

 async propagateLiveLinks(sourceRoomId, sourceDoc) {
  for (const el of this.paneElements.values()) {
   const targetRoomId = el.getAttribute('room') || el.getAttribute('board');
   if (!targetRoomId || targetRoomId === sourceRoomId) continue;
   const targetTool = el.tagName?.toLowerCase().replace('emergens-', '');
   if (!['mindmap', 'whiteboard', 'deck', 'notes', 'pulse', 'ark'].includes(targetTool)) continue;
   if (!el.doc) continue;
   const ops = computeLiveLinkUpdateOps(targetTool, el.doc, sourceRoomId, sourceDoc);
   if (ops.length) await this.applyOpsToChild(el, ops, {fromLiveSync: true});
   if (typeof el.onLiveSourceUpdated === 'function') el.onLiveSourceUpdated(sourceRoomId, sourceDoc);
  }
 }

 async reconcilePaneLiveLinks(childEl) {
  if (!childEl) return;
  const ready = await this.waitForPaneReady(childEl.getAttribute('room') || childEl.getAttribute('board'), 2400);
  if (!ready || !ready.doc) return;
  const targetRoomId = ready.getAttribute('room') || ready.getAttribute('board');
  const targetTool = ready.tagName?.toLowerCase().replace('emergens-', '');
  if (!['mindmap', 'whiteboard', 'deck', 'notes', 'pulse', 'ark'].includes(targetTool)) return;
  for (const el of this.paneElements.values()) {
   const r = el.getAttribute('room') || el.getAttribute('board');
   if (r && el.doc) {
    const t = el.tagName?.toLowerCase().replace('emergens-', '');
    this.sourceDocs.set(r, {tool: t, doc: el.doc});
   }
  }
  for (const [srcRoomId, info] of this.sourceDocs.entries()) {
   if (srcRoomId === targetRoomId || !info?.doc) continue;
   const ops = computeLiveLinkUpdateOps(targetTool, ready.doc, srcRoomId, info.doc);
   if (ops.length) await this.applyOpsToChild(ready, ops, {fromLiveSync: true});
   if (typeof ready.onLiveSourceUpdated === 'function') ready.onLiveSourceUpdated(srcRoomId, info.doc);
  }
 }

 async waitForPaneReady(roomId, timeoutMs = 2400) {
  if (!roomId) return null;
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
   const el = this.findMountedChildByRoom(roomId);
   if (el && el.doc && (el.rt || typeof el.op === 'function' || typeof el.sendOp === 'function')) {
    return el;
   }
   await new Promise(r => setTimeout(r, 40));
  }
  return this.findMountedChildByRoom(roomId);
 }

 async deliverTransferToTool(targetTool, items, targetTabId = null, {liveLink = false, createNew = false} = {}) {
  let targetTab = createNew ? null : targetTabId ? this.doc.tabs.find(t => t.tabId === targetTabId) : this.doc.tabs.find(t => t.tool === targetTool);

  if (!targetTab) {
   const created = await this.createRoomOnHost(targetTool, 'blank', `${TOOL_META[targetTool]?.label || targetTool}`);
   const tabId = `tab_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
   if (this.doc.layout === '1') {
    this.sendOp({type: 'studio:setLayout', layout: '2-col'});
   }
   this.sendOp({
    type: 'studio:addTab',
    tabId,
    tool: targetTool,
    roomId: created.roomId,
    title: created.title,
    paneIndex: Math.max(0, this.doc.panes.length - 1)
   });
   targetTab = this.doc.tabs.find(t => t.tabId === tabId);
  } else if (!this.doc.panes.includes(targetTab.tabId)) {
   if (this.doc.layout === '1') {
    this.sendOp({type: 'studio:setLayout', layout: '2-col'});
    this.sendOp({
     type: 'studio:activateTab',
     tabId: targetTab.tabId,
     paneIndex: 1
    });
   } else {
    this.sendOp({type: 'studio:activateTab', tabId: targetTab.tabId});
   }
  }

  const effectiveTool = targetTab?.tool || targetTool;
  for (const el of this.paneElements.values()) {
   const r = el.getAttribute('room') || el.getAttribute('board');
   if (r && el.doc) {
    const t = el.tagName?.toLowerCase().replace('emergens-', '');
    this.sourceDocs.set(r, {tool: t, doc: el.doc});
   }
  }
  const childEl = await this.waitForPaneReady(targetTab?.roomId, 2600);
  const activeNotesPageId =
   effectiveTool === 'notes' && childEl?.doc?.activePageId && childEl.doc.pages?.[childEl.doc.activePageId] ? childEl.doc.activePageId : null;
  const ops = transferItemsToTargetOps(effectiveTool, items, {
   targetDoc: childEl?.doc || null,
   targetPageId: activeNotesPageId,
   tabId: effectiveTool === 'whiteboard' ? childEl?.activeTabId || 'tab_main' : 'tab_main',
   liveLink
  });
  const ok = await this.applyOpsToChild(childEl, ops);
  if (ok) {
   const count = ops.reduce((sum, op) => sum + (op.type === 'cell:batch' && Array.isArray(op.changes) ? op.changes.length : 1), 0);
   const noun = effectiveTool === 'ark' ? (count === 1 ? 'cell' : 'celler') : 'objekt';
   this.showToast(`${liveLink ? '⚡ Live-länkade' : 'Infogade'} ${count} ${noun} i ${targetTab.title}!`);
   return {
    ok: true,
    roomId: targetTab?.roomId || '',
    tabId: targetTab?.tabId || '',
    title: targetTab?.title || TOOL_META[effectiveTool]?.label || effectiveTool,
    tool: effectiveTool,
    open: () => {
     if (targetTab?.tabId && !this.doc.panes.includes(targetTab.tabId)) {
      this.sendOp({type: 'studio:activateTab', tabId: targetTab.tabId});
     }
     const mounted = this.findMountedChildByRoom(targetTab?.roomId);
     mounted?.scrollIntoView?.({behavior: 'smooth', block: 'nearest'});
     mounted?.focus?.();
    }
   };
  }
  this.showToast(`Kunde inte nå målpanelen (${targetTab?.title || effectiveTool}) — försök igen när den laddat.`);
  return {ok: false, error: `Kunde inte nå målpanelen (${targetTab?.title || effectiveTool}).`};
 }

 findMountedChildByRoom(roomId) {
  for (const el of this.paneElements.values()) {
   if ((el.getAttribute('room') || el.getAttribute('board')) === roomId) return el;
  }
  return null;
 }

 async createRoomOnHost(tool, template, title) {
  // Allow host wrapper (e.g. C3 React page) to create a real DB room via CustomEvent or API
  let resolved = null;
  const ev = new CustomEvent('studio-create-room', {
   bubbles: true,
   composed: true,
   cancelable: true,
   detail: {
    tool,
    template,
    title,
    resolve: res => {
     resolved = res;
    }
   }
  });
  this.dispatchEvent(ev);
  if (resolved && resolved.roomId) return resolved;

  try {
   const csrf = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '';
   const xsrfMatch = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]+)/);
   const xsrf = xsrfMatch ? decodeURIComponent(xsrfMatch[1]) : '';
   const res = await fetch(`${this.apiBase}${getHostAdapter().sessionsEndpoint || '/api/sessions'}`, {
    method: 'POST',
    credentials: 'same-origin',
    headers: {
     'Content-Type': 'application/json',
     Accept: 'application/json',
     'X-Requested-With': 'XMLHttpRequest',
     ...(csrf ? {'X-CSRF-TOKEN': csrf} : {}),
     ...(xsrf ? {'X-XSRF-TOKEN': xsrf} : {})
    },
    body: JSON.stringify({tool, template, title})
   });
   if (res.ok) {
    const data = await res.json();
    if (data?.room_id || data?.id) {
     return {
      roomId: data.room_id || data.id,
      title: data.title || title
     };
    }
   }
  } catch {
   // Standalone / offline fallback
  }

  try {
   const res = await fetch(`${this.server}/api/docs`, {
    method: 'POST',
    headers: {'content-type': 'application/json'},
    body: JSON.stringify({tool, template, title})
   });
   if (res.ok) {
    const data = await res.json();
    if (data?.id) {
     if (data.adminKey) localStorage.setItem(`emergens.board.admin.${data.id}`, data.adminKey);
     return {
      roomId: data.id,
      title: data.title || title,
      adminKey: data.adminKey || ''
     };
    }
   }
  } catch {
   // Standalone / offline fallback
  }

  const prefix =
   tool === 'whiteboard'
    ? 'b'
    : tool === 'pulse'
      ? 'p'
      : tool === 'mindmap'
        ? 'm'
        : tool === 'deck'
          ? 'd'
          : tool === 'ark'
            ? 'a'
            : tool === 'source'
              ? 'src'
              : 'n';
  return {
   roomId: `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
   title: title || TOOL_META[tool]?.label || tool
  };
 }

 collectPaneDocs() {
  const map = {};
  for (const el of this.paneElements.values()) {
   const r = el.getAttribute('room') || el.getAttribute('board');
   if (r && el.doc) map[r] = el.doc;
  }
  return map;
 }

 render() {
  if (!this.shell) return;
  if (!this.doc) {
   this.shell.innerHTML = `<div style="padding:32px;color:#94a3b8;font-size:14px">Startar ${escHtml(toolFullName('studio'))}…</div>`;
   return;
  }

  const theme = this.activeThemeId();
  const themeDef = getStudioTheme(theme);
  const customSurface = this.doc.surface;
  const surface = customSurface || themeDef.surface || 'nebula';
  applyStudioTheme(this.shell, theme);
  this.shell.setAttribute('data-surface', surface);
  const timerActive = this.doc.timer?.endsAt && this.doc.timer.endsAt > Date.now();
  const visibleCount = getVisiblePaneCount(this.doc.layout);
  const visiblePanes = (this.doc.panes || []).slice(0, visibleCount);
  const splitRatio = this.doc.splitRatio || 50;
  const paneSig = `${this.doc.layout}|${visiblePanes.map((tid, i) => `${i}:${tid}`).join(',')}`;

  if (!this.dockEl) {
   this.shell.innerHTML = '';
   this.shell.classList.add('has-docbar');
   this.surfaceHostEl = document.createElement('div');
   this.surfaceHostEl.className = 's-surface-host';
   this.surfaceHostEl.setAttribute('aria-hidden', 'true');
   this.docBarEl = document.createElement('div');
   this.docBarEl.className = 'suite-docbar';
   this.dockEl = document.createElement('div');
   this.tabbarEl = document.createElement('div');
   this.workspaceEl = document.createElement('main');
   this.workspaceEl.className = 's-workspace';
   this.splitZonesEl = document.createElement('div');
   this.splitZonesEl.className = 's-split-zones';
   this.splitZonesEl.innerHTML = `
    <div class="s-split-zone" data-dir="left">◧ Flytta vänster</div>
    <div class="s-split-zone" data-dir="right">◨ Flytta höger</div>
    <div class="s-split-zone" data-dir="top">⬒ Flytta topp</div>
    <div class="s-split-zone" data-dir="bottom">⬓ Flytta botten</div>
   `;
   this.laserLayerEl = document.createElement('div');
   this.laserLayerEl.className = 's-laser-layer';
   this.workspaceEl.append(this.splitZonesEl, this.laserLayerEl);
   this.modalHostEl = document.createElement('div');
   this.overlayLayerEl = document.createElement('div');
   this.overlayLayerEl.className = 's-overlay-layer';
   this.shell.append(this.surfaceHostEl, this.docBarEl, this.dockEl, this.tabbarEl, this.workspaceEl, this.modalHostEl, this.overlayLayerEl);
   this.docBar = createDocumentBarController({
    mountEl: this.docBarEl,
    popoverHostEl: this.shell,
    tool: 'studio',
    getRoomId: () => this.roomId,
    getServer: () => this.server,
    getAdminKey: () => this.getAttribute('admin-key') || localStorage.getItem(`emergens.board.admin.${this.roomId}`) || '',
    getTicket: () => this.getAttribute('ticket') || '',
    getTitle: () => this.doc?.title || 'Concept Space',
    getAccess: () => this.docAccess,
    getSaveState: () => this.saveStatus || 'saved',
    getShareUrl: () => this.getAttribute('share-url') || '',
    isAdmin: () => this.me?.role === 'admin',
    onRename: title => {
     if (title && title !== this.doc?.title) this.sendOp({type: 'studio:setTitle', title});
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
   this.paneRecordMap = new Map();
   this._lastPaneSig = '';
   this._lastModalSig = '';
   this._lastSurfaceKey = '';
   this.bindSplitZoneEvents();
   this.bindLaserTracking();
   this.workspaceEl.addEventListener('board-title-change', e => {
    const tabId = e.composedPath().find(el => el?.dataset?.paneTab)?.dataset.paneTab;
    const title = e.detail?.title;
    if (tabId && title) this.sendOp({type: 'studio:renameTab', tabId, title});
   });
  }
  const surfaceKey = `${theme}:${customSurface || ''}`;
  if (this.surfaceHostEl && this._lastSurfaceKey !== surfaceKey) {
   this._lastSurfaceKey = surfaceKey;
   this.surfaceHostEl.innerHTML = customSurface ? renderSurfaceBackdrop(surface) : renderThemeBackdrop(theme);
  }

  const isSplit = visiblePanes.length > 1;
  const slotByTabId = new Map();
  if (isSplit) visiblePanes.forEach((tid, idx) => slotByTabId.set(tid, idx % 4));
  this.workspaceEl.classList.toggle('is-laser-on', this.laserOn);
  const saveUi = describeSaveState(this.saveStatus);
  const editingTitle = Boolean(this.root.activeElement?.classList?.contains('s-title'));

  if (!editingTitle) {
   this.dockEl.innerHTML = `
   <header class="s-dock">
    <div class="s-dock-left">
     <span class="s-brand">${escHtml(suiteName().toUpperCase())}</span>
     <input class="s-title" type="text" value="${escHtml(this.doc.title)}" aria-label="Arbetsytans namn" title="Klicka för att döpa om sessionen">
     <span class="suite-timer s-timer-chip" style="display:${timerActive ? 'inline-flex' : 'none'}">${timerActive ? `${formatTimerMs(this.doc.timer.endsAt - Date.now())}` : ''}</span>
    </div>
    <div class="s-dock-right">
     <div class="s-seg" role="group" aria-label="Layout">
      ${LAYOUT_LABELS.map(l => `<button type="button" class="s-btn ${this.doc.layout === l.id ? 'on' : ''}" data-layout="${l.id}" title="Layout ${l.label}">${l.label}</button>`).join('')}
     </div>
     <span class="suite-history-group" role="group" aria-label="Historik aktiv flik">
      <button type="button" class="suite-history-btn" data-action="undo-active" title="Ångra i aktiv flik (Ctrl+Z)">↶</button>
      <button type="button" class="suite-history-btn" data-action="redo-active" title="Gör om i aktiv flik (Ctrl+Y)">↷</button>
     </span>
     <button type="button" class="s-btn" data-action="finder-active" title="Infoga vad som helst i aktiv flik (Ctrl+K)">+ Infoga</button>
     <button type="button" class="s-btn" data-action="search-active" title="Sök och filtrera i aktiv flik (Ctrl+F)">🔍</button>
     <button type="button" class="s-btn ${this.laserOn ? 'on is-laser' : ''}" data-action="laser" aria-pressed="${this.laserOn}" title="Live laserpekare över alla flikar (L)">🔴 Pekare</button>
     <button type="button" class="s-btn" data-action="qr" title="QR-kod och deltagarlänk">QR</button>
     <button type="button" class="s-btn ${this.themePopOpen ? 'on' : ''}" data-action="theme-pop" aria-haspopup="menu" aria-expanded="${this.themePopOpen ? 'true' : 'false'}" title="Byt tema i hela ${escHtml(suiteName())} direkt">🎨 ${escHtml(themeDef.shortLabel)}</button>
     <button type="button" class="suite-save-btn ${saveUi.dirty ? 'is-dirty' : ''}" data-action="save-all" data-save-state="${escHtml(this.saveStatus || 'saved')}" title="${escHtml(saveUi.title)}">💾 <span>${escHtml(saveUi.label)}</span></button>
     <button type="button" class="s-btn" data-action="settings" title="Tema, Rymd-yta, Timer, Vattenmärke, Presets & Rapport">${SVG_ICONS.gear} ${escHtml(toolShortName('studio'))}</button>
    </div>
   </header>
  `;
  }

  this.tabbarEl.innerHTML = `
   <nav class="s-tabbar" aria-label="${escHtml(suiteName())}-flikar">
    ${(this.doc.tabs || [])
     .map(tab => {
      const meta = TOOL_META[tab.tool] || TOOL_META.notes;
      const isVisible = visiblePanes.includes(tab.tabId);
      const slot = slotByTabId.get(tab.tabId);
      return `
      <div class="s-tab ${isVisible ? 'visible' : ''}" draggable="true" data-tab-id="${escHtml(tab.tabId)}"${slot !== undefined ? ` data-pane-slot="${slot}"` : ''}>
       ${slot !== undefined ? '<span class="s-tab-slot-dot" aria-hidden="true"></span>' : ''}
       <span class="s-tab-ico">${meta.icon}</span>
       <span>${escHtml(tab.title)}</span>
       <button type="button" class="s-tab-act" data-dup-tab="${escHtml(tab.tabId)}" title="Duplicera vy (visa i ny panel)">⧉</button>
       <button type="button" class="s-tab-act" data-popout-tab="${escHtml(tab.tabId)}" title="Öppna i eget fönster (Pop-out)">↗</button>
       ${!tab.pinned && this.doc.tabs.length > 1 ? `<button type="button" class="s-tab-act" data-close-tab="${escHtml(tab.tabId)}" title="Stäng flik">×</button>` : ''}
      </div>
     `;
     })
     .join('')}
    <button type="button" class="s-btn s-new-tab-btn" data-action="new-tab">+ Ny flik</button>
   </nav>
  `;

  this.workspaceEl.setAttribute('data-layout', this.doc.layout);
  this.workspaceEl.style.setProperty('--split-left', `${splitRatio}fr`);
  this.workspaceEl.style.setProperty('--split-right', `${100 - splitRatio}fr`);

  if (this._lastPaneSig !== paneSig) {
   this._lastPaneSig = paneSig;
   // Remove dividers cleanly without detaching live pane elements that stay visible
   this.workspaceEl.querySelectorAll('.s-divider').forEach(d => d.remove());

   const desiredKeys = [];
   const nextPaneElements = new Map();

   visiblePanes.forEach((tabId, idx) => {
    const tab = this.doc.tabs.find(t => t.tabId === tabId);
    if (!tab) return;
    const key = `${idx}:${tab.tabId}:${tab.roomId}`;
    desiredKeys.push({key, tab, idx});
   });

   const desiredKeySet = new Set(desiredKeys.map(d => d.key));
   for (const [k, rec] of this.paneRecordMap.entries()) {
    if (!desiredKeySet.has(k)) {
     rec.section.remove();
     this.paneRecordMap.delete(k);
    }
   }

   for (const {key, tab, idx} of desiredKeys) {
    if ((this.doc.layout === '2-col' || this.doc.layout === 'sidebar') && idx === 1) {
     const div = document.createElement('div');
     div.className = 's-divider';
     div.setAttribute('data-divider', '');
     div.style.order = '1';
     div.title = 'Dra för att ändra bredd';
     this.workspaceEl.insertBefore(div, this.splitZonesEl);
     this.bindDivider(div);
    }
    let rec = this.paneRecordMap.get(key);
    if (!rec) {
     const section = document.createElement('section');
     section.className = 's-pane';
     const closeBtn = document.createElement('button');
     closeBtn.type = 'button';
     closeBtn.className = 's-pane-close';
     closeBtn.textContent = '×';
     closeBtn.dataset.closePaneIdx = String(idx);
     closeBtn.title = 'Stäng denna vy i splitten';
     closeBtn.setAttribute('aria-label', 'Stäng denna vy i splitten');
     const mount = document.createElement('div');
     mount.className = 's-pane-mount';
     const tag = TOOL_META[tab.tool]?.tag || 'emergens-notes';
     const el = document.createElement(tag);
     const actorName = this.getAttribute('name') || this.me?.name || 'Deltagare';
     const storedAdmin = tab.roomId ? localStorage.getItem(`emergens.board.admin.${tab.roomId}`) || '' : '';
     const adminKey = storedAdmin || this.getAttribute('admin-key') || (this.me?.role === 'admin' ? 'c3' : '');
     const wmText = this.doc.watermark?.text || '';
     el.setAttribute('name', actorName);
     if (tab.tool === 'whiteboard') {
      el.setAttribute('board', tab.roomId);
      el.setAttribute('no-qr', '');
      if (adminKey) el.setAttribute('admin-key', adminKey);
      if (wmText) el.setAttribute('watermark', wmText);
      if (typeof this.createSubRoom === 'function') el.createSubRoom = this.createSubRoom;
     } else {
      el.setAttribute('room', tab.roomId);
      if (adminKey) el.setAttribute('admin-key', adminKey);
      if (wmText) el.setAttribute('watermark', wmText);
     }
     el.setAttribute('server', this.server);
     el.setAttribute('theme', theme);
     el.setAttribute('surface', surface);
     el.setAttribute('in-studio', '1');
     if (this.getAttribute('office-name')) el.setAttribute('office-name', this.getAttribute('office-name'));
     mount.appendChild(el);
     section.append(closeBtn, mount);
     this.bindSinglePaneEvents(section);
     this.workspaceEl.insertBefore(section, this.splitZonesEl);
     rec = {section, closeBtn, mount, el};
     this.paneRecordMap.set(key, rec);
     void this.reconcilePaneLiveLinks(el);
    } else {
     // Only update order in DOM if needed (preserve live mounted node without detaching!)
     rec.el.setAttribute('theme', theme);
     rec.el.setAttribute('surface', surface);
     rec.el.setAttribute('in-studio', '1');
     if (this.getAttribute('office-name')) rec.el.setAttribute('office-name', this.getAttribute('office-name'));
     void this.reconcilePaneLiveLinks(rec.el);
    }
    rec.section.dataset.paneIdx = String(idx);
    rec.section.dataset.paneTab = tab.tabId;
    if (isSplit) rec.section.dataset.paneSlot = String(idx % 4);
    else delete rec.section.dataset.paneSlot;
    rec.section.classList.toggle('can-close', desiredKeys.length > 1);
    rec.closeBtn.dataset.closePaneIdx = String(idx);
    rec.section.style.order = String(idx * 2);
    rec.section.classList.toggle('active', this.doc.activePaneIndex === idx);
    nextPaneElements.set(key, rec.el);
   }
   this.paneElements = nextPaneElements;
  } else {
   for (const el of this.paneElements.values()) {
    if (el.getAttribute('theme') !== theme) el.setAttribute('theme', theme);
    if (el.getAttribute('surface') !== surface) el.setAttribute('surface', surface);
   }
   this.workspaceEl.querySelectorAll('.s-pane').forEach(p => {
    const idx = Number(p.dataset.paneIdx);
    p.classList.toggle('active', this.doc.activePaneIndex === idx);
    p.classList.toggle('can-close', visibleCount > 1);
    if (isSplit) p.dataset.paneSlot = String(idx % 4);
    else delete p.dataset.paneSlot;
   });
  }

  const modalSig = `${this.modalKind || ''}|${this.toastMsg}|${this.reportTab}|${this.launcherTool}|${this.pendingTransfer ? this.pendingTransfer.targetTool : ''}|${(this.doc.presets || []).length}|${theme}|${surface}`;
  if (this._lastModalSig !== modalSig) {
   this._lastModalSig = modalSig;
   this.modalHostEl.innerHTML = `
    ${this.renderModal()}
    ${this.toastMsg ? `<div class="s-toast">${escHtml(this.toastMsg)}</div>` : ''}
   `;
   this.bindModalEvents();
  }

  this.bindDockAndTabEvents();
  this.renderOverlayLayer(theme);
  this.docBar?.sync();
 }

 renderOverlayLayer(theme) {
  if (!this.overlayLayerEl) return;
  if (!this.themePopOpen) {
   this.overlayLayerEl.innerHTML = '';
   return;
  }
  this.overlayLayerEl.innerHTML = `<div class="suite-theme-pop s-overlay-pop" role="menu" aria-label="Välj tema">${renderThemePickerOptions(theme, {attrName: 'data-studio-theme-opt'})}</div>`;
  this.positionThemePopover();
  this.overlayLayerEl.querySelectorAll('[data-studio-theme-opt]').forEach(btn => {
   btn.addEventListener('click', e => {
    e.stopPropagation();
    this.setThemeInstant(btn.dataset.studioThemeOpt);
   });
  });
 }

 positionThemePopover() {
  const trigger = this.dockEl?.querySelector('[data-action="theme-pop"]');
  const pop = this.overlayLayerEl?.querySelector('.s-overlay-pop');
  if (!trigger || !pop) return;
  const triggerRect = trigger.getBoundingClientRect();
  const popRect = pop.getBoundingClientRect();
  const pos = computeOverlayPosition(
   triggerRect,
   {width: popRect.width || 220, height: popRect.height || 260},
   {
    width: globalThis.innerWidth || 1024,
    height: globalThis.innerHeight || 768
   }
  );
  pop.style.left = `${pos.left}px`;
  pop.style.top = `${pos.top}px`;
 }

 renderModal() {
  if (!this.modalKind) return '';
  if (this.modalKind === 'settings') {
   const theme = this.activeThemeId();
   const surface = this.doc.surface || 'nebula';
   const wm = this.doc.watermark || {preset: 'none', text: ''};
   return `
    <div class="s-modal-backdrop" data-close-modal>
     <div class="s-modal" data-stop-modal>
      <div style="display:flex;justify-content:space-between;align-items:center">
       <h3 style="margin:0">⚙ ${escHtml(suiteName())}-inställningar</h3>
       <button type="button" class="s-btn" data-close-modal>Stäng</button>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
       <div class="s-field">
        <label>Globalt tema</label>
        <select data-theme-select aria-label="Globalt tema">
         ${SUITE_THEMES.map(t => `<option value="${t.id}" ${theme === t.id ? 'selected' : ''}>🎨 ${escHtml(t.label)}</option>`).join('')}
        </select>
       </div>
       <div class="s-field">
        <label>Global rymd-yta</label>
        <select data-surface-select aria-label="Global rymd-yta">
         ${SUITE_SURFACES.map(sf => `<option value="${sf.id}" ${surface === sf.id ? 'selected' : ''}>🌌 ${escHtml(sf.label)}</option>`).join('')}
        </select>
       </div>
      </div>
      <div class="s-field">
       <label>Global Timer</label>
       <div style="display:flex;gap:6px;flex-wrap:wrap">
        <button type="button" class="s-btn" data-timer-min="3">3 min</button>
        <button type="button" class="s-btn" data-timer-min="5">5 min</button>
        <button type="button" class="s-btn" data-timer-min="10">10 min</button>
        <button type="button" class="s-btn" data-timer-min="0">Stoppa</button>
       </div>
      </div>
      <div class="s-field">
       <label>Vattenmärke (ärvs till alla öppna flikar)</label>
       <div style="display:flex;gap:6px">
        <select id="s-wm-preset" style="width:150px">
         <option value="none" ${wm.preset === 'none' ? 'selected' : ''}>Inget</option>
         <option value="consid" ${wm.preset === 'consid' ? 'selected' : ''}>Consid-logotyp</option>
         <option value="text" ${wm.preset === 'text' ? 'selected' : ''}>Valfri text</option>
        </select>
        <input id="s-wm-text" type="text" placeholder="Vattenmärkestext…" value="${escHtml(wm.text || '')}" style="flex:1">
        <button type="button" class="s-btn primary" data-save-wm>Verkställ</button>
       </div>
      </div>
      <div class="s-field">
       <label>Workspace-presets &amp; Samlad Export</label>
       <div style="display:flex;gap:6px;flex-wrap:wrap">
        <input id="s-preset-name" type="text" placeholder="Namn på layout-preset…" style="flex:1;min-width:160px">
        <button type="button" class="s-btn" data-save-preset>💾 Spara preset</button>
        <button type="button" class="s-btn primary" data-action="report">📄 Samlad Rapport</button>
       </div>
      </div>
      ${
       (this.doc.presets || []).length > 0
        ? `<div style="display:flex;gap:6px;flex-wrap:wrap">${this.doc.presets.map(p => `<button type="button" class="s-btn" data-load-preset="${escHtml(p.id)}">📂 ${escHtml(p.name)}</button>`).join('')}</div>`
        : ''
      }
     </div>
    </div>
   `;
  }
  if (this.modalKind === 'launcher') {
   const tplList = TOOL_TEMPLATES[this.launcherTool] || TOOL_TEMPLATES.notes;
   return `
    <div class="s-modal-backdrop" data-close-modal>
     <div class="s-modal" data-stop-modal>
      <div style="display:flex;justify-content:space-between;align-items:center">
       <h3 style="margin:0">+ Ny Studio-flik</h3>
       <button type="button" class="s-btn" data-close-modal>Stäng</button>
      </div>
      <div class="s-tool-grid">
       ${Object.entries(TOOL_META)
        .map(
         ([k, m]) => `
        <button type="button" class="s-tool-card ${this.launcherTool === k ? 'on' : ''}" data-pick-tool="${k}">
         <span style="font-size:20px">${m.icon}</span>
         <strong>Concept | ${m.label}</strong>
        </button>
       `
        )
        .join('')}
      </div>
      <div class="s-field">
       <label>Flikens namn (valfritt)</label>
       <input id="s-launch-title" type="text" placeholder="T.ex. Sprint-planering" value="${escHtml(this.launcherDraftTitle || '')}">
      </div>
      <div class="s-field">
       <label>Mall</label>
       <select id="s-launch-tpl">
        ${tplList.map((t, i) => `<option value="${escHtml(t.id)}"${i === 0 ? ' selected' : ''}>${escHtml(t.label)}</option>`).join('')}
       </select>
      </div>
      <div class="s-field">
       <label>Eller öppna befintligt rums-ID</label>
       <input id="s-launch-room" type="text" placeholder="Lämna tomt för att skapa nytt rum" value="${escHtml(this.launcherDraftRoom || '')}">
      </div>
      <div style="display:flex;justify-content:flex-end;gap:8px">
       <button type="button" class="s-btn primary" data-confirm-launch>Öppna i Studio</button>
      </div>
     </div>
    </div>
   `;
  }
  if (this.modalKind === 'watermark') {
   const wm = this.doc.watermark || {preset: 'none', text: ''};
   return `
    <div class="s-modal-backdrop" data-close-modal>
     <div class="s-modal" data-stop-modal>
      <div style="display:flex;justify-content:space-between;align-items:center">
       <h3 style="margin:0">🏷 Global Vattenmärke & Timer</h3>
       <button type="button" class="s-btn" data-close-modal>Stäng</button>
      </div>
      <div class="s-field">
       <label>Vattenmärke (ärvs till alla öppna flikar)</label>
       <select id="s-wm-preset">
        <option value="none" ${wm.preset === 'none' ? 'selected' : ''}>Inget</option>
        <option value="consid" ${wm.preset === 'consid' ? 'selected' : ''}>Consid-logotyp</option>
        <option value="text" ${wm.preset === 'text' ? 'selected' : ''}>Valfri text</option>
       </select>
       <input id="s-wm-text" type="text" placeholder="Vattenmärkestext…" value="${escHtml(wm.text || '')}">
      </div>
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
       <span style="font-size:12px">Global Timer:</span>
       <button type="button" class="s-btn" data-timer-min="3">3 min</button>
       <button type="button" class="s-btn" data-timer-min="5">5 min</button>
       <button type="button" class="s-btn" data-timer-min="10">10 min</button>
       <button type="button" class="s-btn" data-timer-min="0">Stoppa</button>
      </div>
      <div style="display:flex;justify-content:flex-end">
       <button type="button" class="s-btn primary" data-save-wm>Verkställ på alla paneler</button>
      </div>
     </div>
    </div>
   `;
  }
  if (this.modalKind === 'presets') {
   return `
    <div class="s-modal-backdrop" data-close-modal>
     <div class="s-modal" data-stop-modal>
      <div style="display:flex;justify-content:space-between;align-items:center">
       <h3 style="margin:0">💾 Workspace-presets</h3>
       <button type="button" class="s-btn" data-close-modal>Stäng</button>
      </div>
      <div class="s-field">
       <label>Spara nuvarande flikar + split-layout</label>
       <div style="display:flex;gap:8px">
        <input id="s-preset-name" type="text" placeholder="T.ex. Veckomöte: Notes + Deck + Pulse" style="flex:1">
        <button type="button" class="s-btn primary" data-save-preset>Spara</button>
       </div>
      </div>
      <div style="display:flex;flex-direction:column;gap:6px">
       ${
        (this.doc.presets || [])
         .map(
          p => `
        <button type="button" class="s-btn" data-load-preset="${escHtml(p.id)}">📂 ${escHtml(p.name)} (${p.tabs?.length || 0} flikar · ${escHtml(p.layout)})</button>
       `
         )
         .join('') || '<span style="color:#94a3b8;font-size:12.5px">Inga sparade presets ännu.</span>'
       }
      </div>
     </div>
    </div>
   `;
  }
  if (this.modalKind === 'report') {
   const docs = this.collectPaneDocs();
   const content = this.reportTab === 'md' ? studioToMarkdown(this.doc, docs) : studioToHtml(this.doc, docs);
   return `
    <div class="s-modal-backdrop" data-close-modal>
     <div class="s-modal" data-stop-modal>
      <div style="display:flex;justify-content:space-between;align-items:center">
       <h3 style="margin:0">📄 Samlad Studio-rapport</h3>
       <button type="button" class="s-btn" data-close-modal>Stäng</button>
      </div>
      <div style="display:flex;gap:6px">
       <button type="button" class="s-btn ${this.reportTab === 'html' ? 'on' : ''}" data-rep-tab="html">HTML</button>
       <button type="button" class="s-btn ${this.reportTab === 'md' ? 'on' : ''}" data-rep-tab="md">Markdown</button>
      </div>
      <textarea rows="10" readonly style="background:rgba(255,255,255,0.06);color:#f8fafc;border:1px solid rgba(255,255,255,0.16);border-radius:8px;padding:10px;font-size:12px">${escHtml(content)}</textarea>
      <div style="display:flex;justify-content:flex-end">
       <button type="button" class="s-btn primary" data-copy-report>Kopiera samlad rapport</button>
      </div>
     </div>
    </div>
   `;
  }
  if (this.modalKind === 'transfer-mode' && this.pendingTransfer) {
   const targetTool = this.pendingTransfer.targetTool;
   const targetLabel = TOOL_META[targetTool]?.label || targetTool;
   const preTabId = this.pendingTransfer.targetTabId;
   const openTabs = (this.doc.tabs || []).filter(t => t.roomId !== this.pendingTransfer.sourceRoomId);
   const defaultTab = (preTabId && openTabs.find(t => t.tabId === preTabId)) || openTabs.find(t => t.tool === targetTool) || null;
   const defaultDest = defaultTab ? `tab:${defaultTab.tabId}` : `new:${targetTool}`;
   return `
    <div class="s-modal-backdrop" data-close-modal>
     <div class="s-modal" data-stop-modal>
      <div style="display:flex;justify-content:space-between;align-items:center">
       <h3 style="margin:0">Överför till Concept | ${escHtml(targetLabel)}</h3>
       <button type="button" class="s-btn" data-close-modal>Avbryt</button>
      </div>
      <div class="s-field">
       <label>Målflik</label>
       <select id="s-xfer-dest">
        ${
         openTabs.length
          ? `<optgroup label="Öppna flikar">${openTabs.map(t => `<option value="tab:${escHtml(t.tabId)}"${defaultDest === `tab:${t.tabId}` ? ' selected' : ''}>${escHtml(t.title)} (${escHtml(TOOL_META[t.tool]?.label || t.tool)})</option>`).join('')}</optgroup>`
          : ''
        }
        <optgroup label="Skapa ny flik">
         ${Object.entries(TOOL_META)
          .map(([k, m]) => `<option value="new:${k}"${defaultDest === `new:${k}` ? ' selected' : ''}>+ Ny ${escHtml(m.label)}-flik</option>`)
          .join('')}
        </optgroup>
       </select>
      </div>
      <p style="margin:0;color:var(--muted);font-size:12.5px">Välj hur objektet ska länkas in:</p>
      <div class="s-tool-grid" style="grid-template-columns:1fr 1fr">
       <button type="button" class="s-tool-card" data-transfer-mode="copy">
        <strong>📋 Fristående kopia</strong>
        <span style="font-size:11.5px;color:var(--muted)">Kopierar innehållet som eget objekt. Ändringar i källan påverkar inte kopian.</span>
       </button>
       <button type="button" class="s-tool-card on" data-transfer-mode="live">
        <strong>⚡ Live-länk (pekare)</strong>
        <span style="font-size:11.5px;color:var(--muted)">Pekar direkt på källobjektet och uppdateras automatiskt i realtid när du skriver.</span>
       </button>
      </div>
     </div>
    </div>
   `;
  }
  return '';
 }

 bindSplitZoneEvents() {
  if (!this.splitZonesEl) return;
  this.splitZonesEl.querySelectorAll('.s-split-zone').forEach(zone => {
   zone.addEventListener('dragover', e => {
    if (this.draggingTabId) {
     e.preventDefault();
     zone.classList.add('hover');
    }
   });
   zone.addEventListener('dragleave', () => zone.classList.remove('hover'));
   zone.addEventListener('drop', e => {
    e.preventDefault();
    zone.classList.remove('hover');
    const tabId = e.dataTransfer?.getData(TAB_MIME) || this.draggingTabId;
    this.draggingTabId = null;
    this.splitZonesEl?.classList.remove('on');
    if (tabId) {
     if (e.altKey) {
      this.sendOp({
       type: 'studio:duplicateTab',
       tabId,
       newTabId: `tab_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`
      });
     } else {
      this.sendOp({
       type: 'studio:moveTabToPane',
       tabId,
       splitDirection: zone.dataset.dir
      });
     }
    }
   });
  });
 }

 bindSinglePaneEvents(pane) {
  pane.querySelector('.s-pane-close')?.addEventListener('click', e => {
   e.stopPropagation();
   const paneIndex = Number(e.currentTarget.dataset.closePaneIdx ?? pane.dataset.paneIdx ?? 0);
   this.sendOp({type: 'studio:closePane', paneIndex});
  });
  pane.addEventListener('mousedown', () => {
   const paneIdx = Number(pane.dataset.paneIdx);
   if (this.doc && this.doc.activePaneIndex !== paneIdx) {
    this.doc.activePaneIndex = paneIdx;
    this.workspaceEl?.querySelectorAll('.s-pane').forEach(p => p.classList.toggle('active', Number(p.dataset.paneIdx) === paneIdx));
   }
  });
  pane.addEventListener('dragover', e => {
   const types = e.dataTransfer?.types || [];
   if (this.draggingTabId || types.includes(TRANSFER_MIME)) {
    e.preventDefault();
    pane.classList.add('drop-ready');
   }
  });
  pane.addEventListener('dragleave', () => pane.classList.remove('drop-ready'));
  pane.addEventListener('drop', async e => {
   pane.classList.remove('drop-ready');
   const transferRaw = e.dataTransfer?.getData(TRANSFER_MIME);
   if (transferRaw) {
    e.preventDefault();
    try {
     const payload = JSON.parse(transferRaw);
     const tab = this.doc.tabs.find(t => t.tabId === pane.dataset.paneTab);
     if (tab && Array.isArray(payload.items)) {
      const srcTool = payload.sourceTool || '';
      const srcRoom = payload.sourceRoomId || '';
      const items = payload.items.map(it => ({
       ...it,
       sourceTool: it.sourceTool || srcTool,
       sourceRoomId: it.sourceRoomId || srcRoom
      }));
      this.pendingTransfer = {
       sourceTool: srcTool,
       sourceRoomId: srcRoom,
       targetTool: tab.tool,
       items,
       targetTabId: tab.tabId
      };
      this.modalKind = 'transfer-mode';
      this.render();
     }
    } catch {
     // ignore invalid JSON
    }
    return;
   }
   const tabId = e.dataTransfer?.getData(TAB_MIME) || this.draggingTabId;
   if (tabId) {
    e.preventDefault();
    const paneIdx = Number(pane.dataset.paneIdx);
    this.draggingTabId = null;
    this.splitZonesEl?.classList.remove('on');
    if (e.altKey) {
     const newTabId = `tab_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
     this.sendOp({
      type: 'studio:duplicateTab',
      tabId,
      newTabId,
      targetPaneIndex: paneIdx
     });
    } else {
     this.sendOp({
      type: 'studio:moveTabToPane',
      tabId,
      paneIndex: paneIdx
     });
    }
   }
  });
 }

 openActiveSearch() {
  const idx = this.doc?.activePaneIndex || 0;
  const paneEl = this.workspaceEl?.querySelector(`.s-pane[data-pane-idx="${idx}"] .s-pane-mount > *`) || this.workspaceEl?.querySelector('.s-pane-mount > *');
  paneEl?.openSearch?.();
 }

 openActiveFinder() {
  const idx = this.doc?.activePaneIndex || 0;
  const paneEl = this.workspaceEl?.querySelector(`.s-pane[data-pane-idx="${idx}"] .s-pane-mount > *`) || this.workspaceEl?.querySelector('.s-pane-mount > *');
  if (typeof paneEl?.openFinder === 'function') {
   paneEl.openFinder();
   return;
  }
  const paneTool = paneEl?.tagName?.toLowerCase?.()?.replace?.(/^emergens-/, '') || 'studio';
  openCommandPalette({
   hostEl: paneEl || this,
   mountEl: this.modalHostEl || this.root,
   targetTool: paneTool,
   initialMode: 'hybrid'
  });
 }

 handleCommandCollect(e) {
  const collector = e.detail;
  if (!collector || !this.doc) return;
  collector.setCapability('save', () => this.saveAll());
  collector.setCapability('getOpenTabs', () =>
   (this.doc?.tabs || []).map(t => ({
    id: t.roomId,
    roomId: t.roomId,
    tabId: t.tabId,
    tool: t.tool,
    title: t.title,
    badge: 'Öppen flik'
   }))
  );
  collector.setCapability('openDoc', item => {
   const rid = item?.roomId || item?.id;
   if (!rid || !this.doc) return;
   const existing = (this.doc.tabs || []).find(t => t.roomId === rid);
   if (existing) {
    this.sendOp({
     type: 'studio:activateTab',
     tabId: existing.tabId,
     paneIndex: this.doc.activePaneIndex || 0
    });
    this.showToast(`Öppnade ${existing.title}`);
   } else {
    const tabId = `tab_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
    this.sendOp({
     type: 'studio:addTab',
     tabId,
     tool: item.tool || 'whiteboard',
     roomId: rid,
     title: item.title || item.tool || 'Länkat rum',
     paneIndex: this.doc.activePaneIndex || 0
    });
    this.showToast(`Öppnade ${item.title || rid}`);
   }
  });
  collector.setCapability('newDoc', async ({tool = 'notes', title = ''} = {}) => {
   const targetTool = TOOL_META[tool] ? tool : 'notes';
   const label = String(title || '').trim() || TOOL_META[targetTool]?.label || targetTool;
   const created = await this.createRoomOnHost(targetTool, 'blank', label);
   const tabId = `tab_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
   this.sendOp({
    type: 'studio:addTab',
    tabId,
    tool: targetTool,
    roomId: created.roomId,
    title: created.title || label,
    paneIndex: this.doc.activePaneIndex || 0
   });
   this.showToast(`Skapade ${created.title || label}`);
  });
  collector.setCapability('setTheme', id => this.setThemeInstant(id));

  collector.addLiveAction({
   id: 'laser',
   title: this.laserOn ? 'Stäng av Laserpekare' : 'Slå på Laserpekare',
   subtitle: 'Live pekare synlig över alla Studio-flikar (L)',
   icon: '🔴',
   badge: this.laserOn ? 'PÅ' : 'AV',
   active: this.laserOn,
   aliases: ['laser', 'pekare', 'pointer'],
   run: () => this.toggleLaser()
  });
  collector.addLiveAction({
   id: 'studio-qr',
   title: 'Space QR-kod & deltagarlänk',
   subtitle: 'Bjud in deltagare till hela arbetsytan',
   icon: '📱',
   aliases: ['space', 'studio', 'qr'],
   run: () => this.openStudioQrModal()
  });

  const activeTabId = this.doc.panes?.[this.doc.activePaneIndex || 0] || this.doc.tabs?.[0]?.tabId;
  const activeTab = (this.doc.tabs || []).find(t => t.tabId === activeTabId) || null;
  for (const lay of [
   {id: '1', label: 'Enkel vy (1 panel)', aliases: ['1', 'single', 'enkel']},
   {id: '2-col', label: 'Dela 2 kolumner', aliases: ['2', '2-col', 'split', 'left', 'right']},
   {id: '3-col', label: 'Dela 3 kolumner', aliases: ['3', '3-col']},
   {id: '2x2', label: 'Rutnät 2×2', aliases: ['2x2', 'grid']},
   {id: 'sidebar', label: 'Sidopanel-layout', aliases: ['sidebar', 'sida']}
  ]) {
   collector.addMoveAction({
    id: `layout:${lay.id}`,
    title: `Layout: ${lay.label}`,
    subtitle: 'Ändra Studio split-screen',
    icon: '◫',
    badge: this.doc.layout === lay.id ? 'Aktiv' : '',
    active: this.doc.layout === lay.id,
    aliases: lay.aliases,
    run: () => this.sendOp({type: 'studio:setLayout', layout: lay.id})
   });
  }
  if (activeTab) {
   collector.addMoveAction({
    id: 'duplicate-split',
    title: `Duplicera flik ”${activeTab.title}” i split`,
    subtitle: 'Visa samma flik i en ny panel bredvid',
    icon: '⧉',
    aliases: ['split', 'duplicate', 'duplicera'],
    run: () => {
     const newTabId = `tab_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
     this.sendOp({type: 'studio:duplicateTab', tabId: activeTab.tabId, newTabId});
    }
   });
   if (activeTab.roomId) {
    collector.addMoveAction({
     id: 'popout',
     title: `Pop-out ”${activeTab.title}” i nytt fönster`,
     subtitle: 'Öppna aktiv flik i eget webbläsarfönster',
     icon: '↗',
     aliases: ['popout', 'pop-out', 'fonster', 'fönster'],
     run: () => globalThis.open?.(`${this.apiBase}/rooms/${encodeURIComponent(activeTab.roomId)}`, '_blank', 'noopener')
    });
   }
  }

  collector.addCommands([
   {
    id: 'laser',
    trigger: '/laser',
    icon: '🔴',
    label: 'Växla Laserpekare',
    category: 'Dela & Live',
    desc: 'Slå på eller av delad laserpekare i Space',
    aliases: ['pekare', 'pointer'],
    run: () => this.toggleLaser()
   },
   {
    id: 'layout',
    trigger: '/layout',
    icon: '◫',
    label: 'Byt Space-layout',
    category: 'Skapa & Vy',
    desc: 'Växla mellan 1, 2-col, 3-col, 2x2 eller sidebar',
    syntax: '/layout [1|2-col|3-col|2x2|sidebar]',
    aliases: ['split', 'vy'],
    getSubItems: (_ctx, q) => {
     const items = ['1', '2-col', '3-col', '2x2', 'sidebar'].map(id => ({
      id: `lay:${id}`,
      title: `Layout ${id}`,
      subtitle: 'Sätt aktiv panel-layout',
      icon: '◫',
      badge: this.doc.layout === id ? 'Aktiv' : '',
      active: this.doc.layout === id,
      aliases: [id],
      run: () => this.sendOp({type: 'studio:setLayout', layout: id})
     }));
     return q ? items.filter(it => it.id.includes(q.toLowerCase())) : items;
    },
    run: (_ctx, args) => {
     const lay = String(args || '')
      .trim()
      .toLowerCase();
     if (['1', '2-col', '3-col', '2x2', 'sidebar'].includes(lay)) {
      this.sendOp({type: 'studio:setLayout', layout: lay});
      return;
     }
     return {openSubView: true};
    }
   }
  ]);
 }

 handleQuerySources(e) {
  const docs = e.detail?.docs;
  if (!Array.isArray(docs) || !this.doc) return;
  const seen = new Set(docs.map(d => `${d.tool}:${d.roomId}`));
  for (const tab of this.doc.tabs || []) {
   const mounted = this.findMountedChildByRoom(tab.roomId);
   const cached = this.sourceDocs.get(tab.roomId);
   const doc = mounted?.doc || cached?.doc;
   if (!doc) continue;
   const key = `${tab.tool}:${tab.roomId}`;
   if (seen.has(key)) continue;
   seen.add(key);
   docs.push({tool: tab.tool, roomId: tab.roomId, title: tab.title, doc});
  }
 }

 handleOpenRoom(e) {
  const detail = e.detail;
  if (!detail?.roomId || !this.doc) return;
  e.stopPropagation();
  const focusTarget = mounted => {
   if (!mounted) return;
   if (detail.entityId && typeof mounted.focusEntityRef === 'function') {
    mounted.focusEntityRef(detail.entityId);
   }
   mounted.scrollIntoView?.({behavior: 'smooth', block: 'nearest'});
   mounted.focus?.();
  };
  const existing = (this.doc.tabs || []).find(t => t.roomId === detail.roomId);
  if (existing) {
   const openIdx = (this.doc.panes || []).indexOf(existing.tabId);
   if (openIdx >= 0) {
    this.doc.activePaneIndex = openIdx;
    this.workspaceEl?.querySelectorAll('.s-pane').forEach(p => p.classList.toggle('active', Number(p.dataset.paneIdx) === openIdx));
    focusTarget(this.findMountedChildByRoom(existing.roomId));
   } else {
    this.sendOp({
     type: 'studio:activateTab',
     tabId: existing.tabId,
     paneIndex: this.doc.activePaneIndex || 0
    });
    if (detail.entityId) {
     void this.waitForPaneReady(existing.roomId, 2400).then(focusTarget);
    }
   }
   this.showToast(`Fokuserade ${existing.title}`);
  } else {
   const tabId = `tab_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
   this.sendOp({
    type: 'studio:addTab',
    tabId,
    tool: detail.tool || 'whiteboard',
    roomId: detail.roomId,
    title: detail.label || detail.tool || 'Länkat rum',
    paneIndex: this.doc.activePaneIndex || 0
   });
   if (detail.entityId) {
    void this.waitForPaneReady(detail.roomId, 2400).then(focusTarget);
   }
   this.showToast(`Öppnade ${detail.label || detail.roomId}`);
  }
 }

 toggleLaser(forceState = null) {
  this.laserOn = typeof forceState === 'boolean' ? forceState : !this.laserOn;
  if (!this.laserOn) this._localLaser = null;
  const btn = this.dockEl?.querySelector('[data-action="laser"]');
  if (btn) {
   btn.classList.toggle('on', this.laserOn);
   btn.classList.toggle('is-laser', this.laserOn);
   btn.setAttribute('aria-pressed', String(this.laserOn));
  }
  this.workspaceEl?.classList.toggle('is-laser-on', this.laserOn);
  this.renderLasers();
 }

 bindLaserTracking() {
  if (!this.workspaceEl) return;
  this.workspaceEl.addEventListener(
   'pointermove',
   e => {
    if (!this.laserOn) return;
    const paneEl = this.paneAtPoint(e.clientX, e.clientY);
    if (!paneEl) {
     this._localLaser = null;
     this.renderLasers();
     return;
    }
    const rect = paneEl.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const rx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const ry = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    const tabId = paneEl.dataset.paneTab || '';
    const name = this.me?.name || this.getAttribute('name') || 'Pekare';
    const color = this.me?.color || '#ef4444';
    this._localLaser = {tabId, rx, ry, name, color};
    this.renderLasers();
    const now = performance.now();
    if (now - this._laserLastSend >= 16) {
     this._laserLastSend = now;
     this.rt?.signal('laser', {tabId, rx, ry, name, color});
     this.rt?.cursor(Math.round(rx * 1000), Math.round(ry * 1000));
    }
   },
   {passive: true}
  );
  this.workspaceEl.addEventListener('pointerleave', () => {
   if (this._localLaser) {
    this._localLaser = null;
    this.renderLasers();
   }
  });
 }

 paneAtPoint(clientX, clientY) {
  if (!this.workspaceEl) return null;
  for (const p of this.workspaceEl.querySelectorAll('.s-pane')) {
   const r = p.getBoundingClientRect();
   if (clientX >= r.left && clientX <= r.right && clientY >= r.top && clientY <= r.bottom) return p;
  }
  return null;
 }

 pruneRemoteLasers() {
  if (!this.remoteLasers.size) return;
  const now = Date.now();
  let changed = false;
  for (const [k, v] of this.remoteLasers.entries()) {
   if (now - (v.at || 0) > 1500) {
    this.remoteLasers.delete(k);
    changed = true;
   }
  }
  if (changed) this.renderLasers();
 }

 renderLasers() {
  const layer = this.laserLayerEl;
  if (!layer || !this.workspaceEl) return;
  const wsRect = this.workspaceEl.getBoundingClientRect();
  if (!wsRect.width || !wsRect.height) return;
  const dots = [];
  const resolvePos = entry => {
   if (!entry?.tabId) return null;
   const pane = this.workspaceEl.querySelector(`.s-pane[data-pane-tab="${CSS.escape(entry.tabId)}"]`);
   if (!pane) return null;
   const pr = pane.getBoundingClientRect();
   return {
    x: Math.round(pr.left - wsRect.left + entry.rx * pr.width),
    y: Math.round(pr.top - wsRect.top + entry.ry * pr.height)
   };
  };
  if (this.laserOn && this._localLaser) {
   const pos = resolvePos(this._localLaser);
   if (pos)
    dots.push({
     pos,
     color: this._localLaser.color || '#ef4444',
     label: '',
     isLocal: true
    });
  }
  for (const entry of this.remoteLasers.values()) {
   const pos = resolvePos(entry);
   if (pos)
    dots.push({
     pos,
     color: entry.color || '#38bdf8',
     label: entry.name || 'Kollega',
     isLocal: false
    });
  }
  layer.innerHTML = dots
   .map(
    d =>
     `<div class="s-laser-dot${d.isLocal ? ' is-local' : ''}" style="left:${d.pos.x}px;top:${d.pos.y}px;--lc:${escHtml(d.color)}">${d.label ? `<span>${escHtml(d.label)}</span>` : ''}</div>`
   )
   .join('');
 }

 openStudioQrModal() {
  const {joinUrl, code} = resolveShareInfo({
   roomId: this.roomId,
   tool: 'studio',
   server: this.server,
   shareUrl: this.getAttribute('share-url') || '',
   code: this.getAttribute('room-code') || ''
  });
  openShareQrModal(this.modalHostEl, {
   title: `Dela & QR · ${suiteName()}`,
   joinUrl,
   code,
   extraHtml: `<p style="margin:0 0 8px;color:#94a3b8;font-size:12.5px">Skanna QR-koden eller skicka länken för att bjuda in till hela ${escHtml(suiteName())}-arbetsytan.</p>`,
   onCopied: () => this.showToast('Länk kopierad!')
  });
 }

 bindDivider(divider) {
  divider.addEventListener('mousedown', e => {
   e.preventDefault();
   const ws = this.workspaceEl;
   if (!ws) return;
   const rect = ws.getBoundingClientRect();
   const onMove = ev => {
    const pct = Math.max(20, Math.min(80, Math.round(((ev.clientX - rect.left) / rect.width) * 100)));
    ws.style.setProperty('--split-left', `${pct}fr`);
    ws.style.setProperty('--split-right', `${100 - pct}fr`);
   };
   const onUp = ev => {
    globalThis.removeEventListener('mousemove', onMove);
    globalThis.removeEventListener('mouseup', onUp);
    const pct = Math.max(20, Math.min(80, Math.round(((ev.clientX - rect.left) / rect.width) * 100)));
    this.sendOp({type: 'studio:setSplitRatio', ratio: pct});
   };
   globalThis.addEventListener('mousemove', onMove);
   globalThis.addEventListener('mouseup', onUp);
  });
 }

 bindDockAndTabEvents() {
  const dock = this.dockEl;
  const tabbar = this.tabbarEl;
  if (!dock || !tabbar) return;

  const sDock = dock.querySelector('.s-dock');
  if (sDock && !sDock.dataset.bound) {
   sDock.dataset.bound = '1';
   const titleInp = dock.querySelector('.s-title');
   titleInp?.addEventListener('change', e => {
    this.sendOp({type: 'studio:setTitle', title: e.target.value});
   });
   titleInp?.addEventListener('keydown', e => {
    if (e.key === 'Enter') {
     e.preventDefault();
     this.sendOp({type: 'studio:setTitle', title: titleInp.value});
     titleInp.blur();
    } else if (e.key === 'Escape') {
     e.preventDefault();
     titleInp.value = this.doc?.title || '';
     titleInp.blur();
    }
    e.stopPropagation();
   });
   dock.querySelectorAll('[data-layout]').forEach(btn => {
    btn.addEventListener('click', () => this.sendOp({type: 'studio:setLayout', layout: btn.dataset.layout}));
   });
   dock.querySelector('[data-action="undo-active"]')?.addEventListener('click', () => {
    void this.getActivePaneElement()?.undo?.();
   });
   dock.querySelector('[data-action="redo-active"]')?.addEventListener('click', () => {
    void this.getActivePaneElement()?.redo?.();
   });
   dock.querySelector('[data-action="finder-active"]')?.addEventListener('click', () => this.openActiveFinder());
   dock.querySelector('[data-action="search-active"]')?.addEventListener('click', () => this.openActiveSearch());
   dock.querySelector('[data-action="laser"]')?.addEventListener('click', () => this.toggleLaser());
   dock.querySelector('[data-action="qr"]')?.addEventListener('click', () => this.openStudioQrModal());
   dock.querySelector('[data-action="theme-pop"]')?.addEventListener('click', e => {
    e.stopPropagation();
    this.themePopOpen = !this.themePopOpen;
    this.render();
   });
   sDock.addEventListener(
    'scroll',
    () => {
     if (this.themePopOpen) {
      this.themePopOpen = false;
      this.render();
     }
    },
    {passive: true}
   );
   dock.querySelector('[data-action="settings"]')?.addEventListener('click', () => {
    this.modalKind = 'settings';
    this.render();
   });
   dock.querySelector('[data-action="save-all"]')?.addEventListener('click', () => {
    void this.saveAll();
   });
  }

  tabbar.querySelectorAll('[data-tab-id]').forEach(tabEl => {
   const tabId = tabEl.dataset.tabId;
   tabEl.addEventListener('click', () => {
    this.sendOp({type: 'studio:activateTab', tabId});
   });
   tabEl.addEventListener('dragstart', e => {
    this.draggingTabId = tabId;
    if (e.dataTransfer) {
     e.dataTransfer.setData(TAB_MIME, tabId);
     e.dataTransfer.effectAllowed = 'copyMove';
    }
    this.splitZonesEl?.classList.add('on');
   });
   tabEl.addEventListener('dragend', () => {
    this.draggingTabId = null;
    this.splitZonesEl?.classList.remove('on');
   });
  });

  tabbar.querySelectorAll('[data-dup-tab]').forEach(btn => {
   btn.addEventListener('click', e => {
    e.stopPropagation();
    const newTabId = `tab_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
    this.sendOp({
     type: 'studio:duplicateTab',
     tabId: btn.dataset.dupTab,
     newTabId
    });
   });
  });
  tabbar.querySelectorAll('[data-popout-tab]').forEach(btn => {
   btn.addEventListener('click', e => {
    e.stopPropagation();
    const tab = this.doc.tabs.find(t => t.tabId === btn.dataset.popoutTab);
    if (tab?.roomId) {
     window.open(`${this.apiBase}/rooms/${encodeURIComponent(tab.roomId)}`, '_blank', 'noopener');
    }
   });
  });
  tabbar.querySelectorAll('[data-close-tab]').forEach(btn => {
   btn.addEventListener('click', e => {
    e.stopPropagation();
    this.sendOp({type: 'studio:closeTab', tabId: btn.dataset.closeTab});
   });
  });
  tabbar.querySelector('[data-action="new-tab"]')?.addEventListener('click', () => {
   this.modalKind = 'launcher';
   this.render();
  });
 }

 bindModalEvents() {
  const s = this.modalHostEl;
  if (!s) return;

  s.querySelectorAll('[data-transfer-mode]').forEach(btn => {
   btn.addEventListener('click', async () => {
    const mode = btn.dataset.transferMode;
    const dest = s.querySelector('#s-xfer-dest')?.value || '';
    const req = this.pendingTransfer;
    this.pendingTransfer = null;
    this.modalKind = null;
    this.render();
    if (req) {
     let targetTool = req.targetTool;
     let targetTabId = req.targetTabId;
     let createNew = false;
     if (dest.startsWith('tab:')) {
      targetTabId = dest.slice(4);
      const t = this.doc?.tabs?.find(x => x.tabId === targetTabId);
      if (t) targetTool = t.tool;
     } else if (dest.startsWith('new:')) {
      targetTool = dest.slice(4);
      targetTabId = null;
      createNew = true;
     }
     await this.deliverTransferToTool(targetTool, req.items, targetTabId, {
      liveLink: mode === 'live',
      createNew
     });
    }
   });
  });

  s.querySelector('[data-theme-select]')?.addEventListener('change', e => {
   this.setThemeInstant(e.target.value);
  });
  s.querySelector('[data-surface-select]')?.addEventListener('change', e => {
   const surface = e.target.value;
   this.sendOp({type: 'studio:setSurface', surface});
   for (const el of this.paneElements.values()) {
    el.setAttribute('surface', surface);
   }
  });
  s.querySelector('[data-action="report"]')?.addEventListener('click', () => {
   this.modalKind = 'report';
   this.render();
  });
  s.querySelectorAll('[data-close-modal]').forEach(el => {
   el.addEventListener('click', () => {
    this.modalKind = null;
    this.render();
   });
  });
  s.querySelector('[data-stop-modal]')?.addEventListener('click', e => e.stopPropagation());

  s.querySelector('#s-launch-title')?.addEventListener('input', e => {
   this.launcherDraftTitle = e.target.value;
  });
  s.querySelector('#s-launch-room')?.addEventListener('input', e => {
   this.launcherDraftRoom = e.target.value;
  });
  s.querySelectorAll('[data-pick-tool]').forEach(btn => {
   btn.addEventListener('click', () => {
    this.launcherDraftTitle = s.querySelector('#s-launch-title')?.value ?? this.launcherDraftTitle;
    this.launcherDraftRoom = s.querySelector('#s-launch-room')?.value ?? this.launcherDraftRoom;
    this.launcherTool = btn.dataset.pickTool;
    this.render();
   });
  });

  s.querySelector('[data-confirm-launch]')?.addEventListener('click', async () => {
   if (this._launching) return;
   this._launching = true;
   try {
    const customRoom = s.querySelector('#s-launch-room')?.value?.trim();
    const title = s.querySelector('#s-launch-title')?.value?.trim() || toolFullName(this.launcherTool);
    const tpl = s.querySelector('#s-launch-tpl')?.value || 'blank';
    const room = customRoom ? {roomId: customRoom, title} : await this.createRoomOnHost(this.launcherTool, tpl, title);
    this.launcherDraftTitle = '';
    this.launcherDraftRoom = '';
    this.modalKind = null;
    const tabId = `tab_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
    this.sendOp({
     type: 'studio:addTab',
     tabId,
     tool: this.launcherTool,
     roomId: room.roomId,
     title: room.title
    });
   } finally {
    this._launching = false;
   }
  });

  s.querySelectorAll('[data-timer-min]').forEach(btn => {
   btn.addEventListener('click', () => {
    const mins = Number(btn.dataset.timerMin);
    const timer =
     mins > 0
      ? {
         endsAt: Date.now() + mins * 60000,
         durationMs: mins * 60000,
         label: `${mins} min`
        }
      : null;
    this.sendOp({type: 'studio:setTimer', timer});
   });
  });

  s.querySelector('[data-save-wm]')?.addEventListener('click', () => {
   const preset = s.querySelector('#s-wm-preset')?.value || 'none';
   const text = s.querySelector('#s-wm-text')?.value || '';
   this.sendOp({type: 'studio:setWatermark', watermark: {preset, text}});
   this.modalKind = null;
   this.showToast('Vattenmärke uppdaterat!');
  });

  s.querySelector('[data-save-preset]')?.addEventListener('click', () => {
   const name = s.querySelector('#s-preset-name')?.value?.trim();
   const presetId = `pre_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
   this.sendOp({type: 'studio:savePreset', presetId, name});
   this.showToast('Layout sparad som preset!');
  });
  s.querySelectorAll('[data-load-preset]').forEach(btn => {
   btn.addEventListener('click', () => {
    this.sendOp({
     type: 'studio:loadPreset',
     presetId: btn.dataset.loadPreset
    });
    this.modalKind = null;
   });
  });

  s.querySelectorAll('[data-rep-tab]').forEach(btn => {
   btn.addEventListener('click', () => {
    this.reportTab = btn.dataset.repTab;
    this.render();
   });
  });
  s.querySelector('[data-copy-report]')?.addEventListener('click', () => {
   const docs = this.collectPaneDocs();
   const content = this.reportTab === 'md' ? studioToMarkdown(this.doc, docs) : studioToHtml(this.doc, docs);
   navigator.clipboard?.writeText?.(content);
   this.showToast('Samlad rapport kopierad!');
  });
 }
}

defineCustomElementOnce('emergens-studio', EmergensStudio);
