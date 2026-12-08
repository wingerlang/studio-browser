// Webbkomponent <emergens-studio>: Masterprogrammet med flikar, dynamisk split-screen,
// dra-för-att-dela, flytta/kopiera (Alt), pop-out, Koncept-livscykel (Löst utkast / Gällande) & Universal Block Bus.

import {parseDemoQueryParam} from '../../ark/demoGallery.mjs';
import {COMMAND_COLLECT_EVENT, isEventInsideSuiteModal, openCommandPalette, openPaletteForHost} from '../../suite/commandPalette.mjs';
import {openConceptHubModal} from '../../suite/conceptHubView.mjs';
import {openDemoGalleryModal} from '../../suite/demoGalleryModal.mjs';
import {createDocumentBarController} from '../../suite/docBar.mjs';
import {fetchGraphCatalog} from '../../suite/graphClient.mjs';
import {getHostAdapter} from '../../suite/hostAdapter.mjs';
import {attachToolStyles} from '../../suite/styleLoader.mjs';
import {coalesceHostToast} from '../../suite/toastCoalescer.mjs';
import {ConceptToolElement, defineCustomElementOnce} from '../../suite/toolElementBase.mjs';
import {
 applyStudioTheme,
 describeSaveState,
 formatTimerMs,
 getStudioTheme,
 normalizeStudioThemeId,
 renderSurfaceBackdrop,
 renderThemeBackdrop,
 saveViewState,
 toolFullName,
 toolShortName
} from '../../suite/tokens.mjs';
import {applyStudioOp, getVisiblePaneCount} from '../model.mjs';
import {computeOverlayPosition} from './overlay.mjs';
import {
 TOOL_META,
 renderStudioDockNode,
 renderStudioLasersDom,
 renderStudioModalNode,
 renderStudioSplitZonesNode,
 renderStudioTabbarNode,
 renderStudioThemePopoverNode
} from './studioRenderer.mjs';
import {
 connectStudioRealtime,
 getStudioTabLifecycle,
 handleStudioCommandCollect,
 handleStudioConvertBoardEvent,
 handleStudioOpenRoom,
 handleStudioQuerySources,
 handleStudioSourceUpdatedEvent,
 handleStudioTransferEvent,
 loadStudioLifecycleMap,
 openStudioQr,
 reconcileStudioPaneLiveLinks
} from './studioBridgeController.mjs';
import {
 bindStudioDivider,
 bindStudioDockAndTabEvents,
 bindStudioLaserTracking,
 bindStudioModalEvents,
 bindStudioSinglePaneEvents,
 bindStudioSplitZoneEvents
} from './studioEvents.mjs';

export class EmergensStudio extends ConceptToolElement {
 constructor() {
  super({shadowMode: 'open'});
  this.doc = null;
  this.me = null;
  this.rt = null;
  this.modalKind = null;
  this.localTheme = null;
  this.themePopOpen = false;
  this.pendingTransfer = null;
  this.bindingTabId = null;
  this.tabLifecycleMap = {};
  this.sourceDocs = new Map();
  this._liveQueue = new Set();
  this._liveRunning = false;
  this._launching = false;
  this.launcherTool = 'notes';
  this.launcherTemplate = 'blank';
  this.launcherDraftTitle = '';
  this.launcherDraftRoom = '';
  this.launcherMode = 'new';
  this.launcherSearch = '';
  this.launcherFilterTool = 'all';
  this.launcherDocs = [];
  this.launcherDocsLoading = false;
  this.reportTab = 'html';
  this.draggingTabId = null;
  this.laserOn = false;
  this.remoteLasers = new Map();
  this._localLaser = null;
  this._laserLastSend = 0;
  this.paneElements = new Map();
  /** @type {'saved' | 'dirty' | 'saving'} */
  this.saveStatus = 'saved';
  /** @type {Record<string, unknown> | null} */
  this.docAccess = null;
  /** @type {((...args: unknown[]) => unknown) | null} */
  this.createSubRoom = null;
  this.docBar = null;
  this.docBarEl = null;
  this.toastMsg = '';
  this.toastTimer = null;
  this.timerInterval = null;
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
    this.bindingTabId = null;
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
   if (this.themePopOpen) this.positionThemePopover();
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
  if (name === 'theme' && oldVal !== newVal) {
   this.localTheme = newVal === null ? null : normalizeStudioThemeId(newVal);
   const resolved = this.activeThemeId();
   applyStudioTheme([this, this.shell, this.docBarEl], resolved);
   for (const el of this.paneElements?.values?.() || []) el.setAttribute?.('theme', resolved);
   if (this.isConnected) this.render();
   return;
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
  applyStudioTheme(this, normalized);
  if (this.shell) applyStudioTheme(this.shell, normalized);
  if (this.docBarEl) applyStudioTheme(this.docBarEl, normalized);
  for (const el of this.paneElements.values()) el.setAttribute('theme', normalized);
  this.dispatchEvent(new CustomEvent('studio-theme-change', {bubbles: true, composed: true, detail: {theme: normalized}}));
  if (this.doc) this.sendOp({type: 'studio:setTheme', theme: normalized});
  this.render();
 }

 get server() {
  return (this.getAttribute('server') || location.origin).replace(/\/$/, '');
 }

 get apiBase() {
  return this.resolveHostApiBase(this.server);
 }

 get roomId() {
  return this.resolveRoomAttribute(['room']);
 }

 connectedCallback() {
  this.runLifecycleCleanups();
  const signal = this.createLifecycleAbortSignal();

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
  }
  this.ensureLiveRegion();

  const onTransfer = e => handleStudioTransferEvent(this, e);
  const onSourceUpdated = e => handleStudioSourceUpdatedEvent(this, e);
  const onConvertBoard = e => handleStudioConvertBoardEvent(this, e);
  const onQuerySources = e => handleStudioQuerySources(this, e);
  const onOpenRoom = e => handleStudioOpenRoom(this, e);
  const onCommandCollect = e => handleStudioCommandCollect(this, e);
  const onNotesArkProposal = e => {
   const arkDocId = e.detail?.arkDocId;
   const op = e.detail?.op;
   const child = arkDocId ? this.findMountedChildByRoom(arkDocId) : null;
   if (!child || !op) return;
   e.preventDefault();
   void this.applyOpsToChild(child, [op]).then(ok => {
    if (ok) this.showToast(`Skickade förslag till ${e.detail?.docTitle || 'Ark'} ✓`);
   });
  };

  for (const target of [this, this.root]) {
   target.addEventListener('studio-transfer', onTransfer, {signal});
   target.addEventListener('studio-source-updated', onSourceUpdated, {signal});
   target.addEventListener('tool-convert-board', onConvertBoard, {signal});
   target.addEventListener('studio-query-sources', onQuerySources, {signal});
   target.addEventListener('studio-open-room', onOpenRoom, {signal});
   target.addEventListener('notes-ark-proposal', onNotesArkProposal, {signal});
  }
  this.addEventListener(COMMAND_COLLECT_EVENT, onCommandCollect, {signal});
  globalThis.addEventListener('keydown', this._onKeyDown, {capture: true, signal});
  globalThis.addEventListener('pointerdown', this._onGlobalPointerDown, {capture: true, signal});
  globalThis.addEventListener('resize', this._onViewportChange, {signal});

  this.timerInterval = setInterval(() => {
   this.updateTimerChip();
   this.pruneRemoteLasers();
  }, 600);
  this.trackCleanup(() => {
   clearInterval(this.timerInterval);
   clearTimeout(this.toastTimer);
   this.docBar?.destroy?.();
   this.docBar = null;
   this.rt?.close?.();
   this.rt = null;
  });

  if (this.roomId && !this.rt) this.connect();
  const urlDemoId = parseDemoQueryParam(globalThis.location?.search || '');
  if (urlDemoId && !this._demoAutoLaunched) {
   this._demoAutoLaunched = true;
   this.launchDemoSandbox(urlDemoId);
  }
 }

 disconnectedCallback() {
  this.runLifecycleCleanups();
 }

 connect() {
  this.tabLifecycleMap = loadStudioLifecycleMap(this.roomId);
  connectStudioRealtime(this);
 }

 sendOp(op) {
  const next = applyStudioOp(this.doc, op);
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
  if (this.rt?.op) void this.rt.op(op);
  else this.render();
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
  const btn = /** @type {HTMLElement | null} */ (this.dockEl?.querySelector('[data-action="save-all"]'));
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
  const coalesced = msg ? coalesceHostToast(this, msg) : {text: ''};
  this.toastMsg = coalesced.text;
  if (coalesced.text) this.announceLive(coalesced.text);
  clearTimeout(this.toastTimer);
  this.toastTimer = setTimeout(() => {
   this.toastMsg = '';
   this.render();
  }, 2600);
  this.render();
 }

 updateTimerChip() {
  const el = /** @type {HTMLElement | null} */ (this.root.querySelector('.s-timer-chip'));
  if (!el) return;
  const endsAt = this.doc?.timer?.endsAt;
  if (!endsAt || endsAt <= Date.now()) {
   el.style.display = 'none';
   return;
  }
  el.style.display = 'inline-flex';
  el.textContent = `⏱ ${formatTimerMs(endsAt - Date.now())}`;
 }

 findMountedChildByRoom(roomId) {
  for (const el of this.paneElements.values()) {
   if ((el.getAttribute('room') || el.getAttribute('board')) === roomId) return el;
  }
  return null;
 }

 async applyOpsToChild(childEl, ops, opts = {}) {
  const {applyOpsToChild: runOps} = await import('./studioBridgeController.mjs');
  return runOps(childEl, ops, opts);
 }

 async loadLauncherDocuments() {
  if (this.launcherDocsLoading) return;
  this.launcherDocsLoading = true;
  if (this.modalKind === 'launcher') this.render();
  try {
   const adapter = getHostAdapter();
   const byId = new Map();
   const addItem = raw => {
    if (!raw) return;
    const roomId = String(raw.roomId || raw.uuid || raw.id || '').trim();
    if (!roomId || roomId === this.roomId) return;
    const prev = byId.get(roomId);
    const tool = String(raw.tool || prev?.tool || 'notes').trim();
    if (tool === 'studio') return;
    const title = String(raw.title || prev?.title || toolShortName(tool) || tool).trim();
    byId.set(roomId, {
     roomId,
     tool,
     title,
     updatedAt: raw.updatedAt || raw.updated_at || prev?.updatedAt || null
    });
   };
   if (typeof adapter.listDocuments === 'function') {
    const docs = await adapter.listDocuments().catch(() => []);
    for (const d of Array.isArray(docs) ? docs : []) addItem(d);
   }
   if (byId.size === 0) {
    const cat = await fetchGraphCatalog({server: this.server}).catch(() => null);
    for (const lnk of Array.isArray(cat?.links) ? cat.links : []) addItem(lnk);
   }
   this.launcherDocs = [...byId.values()];
  } finally {
   this.launcherDocsLoading = false;
   if (this.modalKind === 'launcher') this.render();
  }
 }

 async createRoomOnHost(tool, template, title) {
  let resolved = null;
  const ev = new CustomEvent('studio-create-room', {
   bubbles: true,
   composed: true,
   cancelable: true,
   detail: {tool, template, title, resolve: res => (resolved = res)}
  });
  this.dispatchEvent(ev);
  if (resolved) {
   try {
    const awaited = await resolved;
    if (awaited?.roomId) return awaited;
   } catch {
    this.showToast(`Kunde inte skapa nytt ${TOOL_META[tool]?.label || tool}-dokument.`);
    return null;
   }
  }

  const adapter = getHostAdapter();
  const hasCustomHost = Boolean(
   (typeof adapter.apiBase === 'string' && adapter.apiBase) ||
    (typeof adapter.sessionsEndpoint === 'string' && adapter.sessionsEndpoint !== '/api/sessions') ||
    typeof adapter.createDocument === 'function' ||
    typeof adapter.createRoom === 'function'
  );

  if (typeof adapter.createDocument === 'function') {
   try {
    const created = await adapter.createDocument({tool, template, title});
    const roomId = created?.uuid || created?.id || created?.room_id;
    if (roomId) return {roomId: String(roomId), title: String(created?.title || title || '')};
   } catch {
    this.showToast(`Kunde inte skapa nytt ${TOOL_META[tool]?.label || tool}-dokument.`);
    return null;
   }
  } else if (typeof adapter.createRoom === 'function') {
   try {
    const created = await adapter.createRoom(tool, title);
    const roomId = typeof created === 'string' ? created : created?.roomId || created?.room_id || created?.id || created?.uuid;
    if (roomId) {
     const resTitle = typeof created === 'object' && created?.title ? String(created.title) : title;
     return {roomId: String(roomId), title: resTitle};
    }
   } catch {
    this.showToast(`Kunde inte skapa nytt ${TOOL_META[tool]?.label || tool}-dokument.`);
    return null;
   }
  }

  const ep = String(adapter.sessionsEndpoint || '/api/sessions').trim() || '/api/sessions';
  const normEp = ep.startsWith('/') ? ep : `/${ep}`;
  const relBase = this.server && this.apiBase.startsWith(this.server) ? this.apiBase.slice(this.server.length) : this.apiBase;
  const sessionUrl = /^https?:\/\//i.test(ep)
   ? ep
   : relBase && (normEp === relBase || normEp.startsWith(`${relBase}/`))
     ? `${this.server}${normEp}`
     : `${this.apiBase}${normEp}`;

  try {
   const csrf = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '';
   const xsrfMatch = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]+)/);
   const xsrf = xsrfMatch ? decodeURIComponent(xsrfMatch[1]) : '';
   const res = await fetch(sessionUrl, {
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
    if (data?.room_id || data?.id) return {roomId: data.room_id || data.id, title: data.title || title};
   } else if (hasCustomHost) {
    const errData = await res.json().catch(() => null);
    this.showToast(errData?.message || `Kunde inte skapa nytt ${TOOL_META[tool]?.label || tool}-dokument (${res.status}).`);
    return null;
   }
  } catch {
   // Offline-fallback nedan
  }

  if (!hasCustomHost) {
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
      return {roomId: data.id, title: data.title || title, adminKey: data.adminKey || ''};
     }
    }
   } catch {
    // Offline-fallback nedan
   }
  } else {
   this.showToast(`Kunde inte nå servern för att skapa ${TOOL_META[tool]?.label || tool}.`);
   return null;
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
              : tool === 'messages'
                ? 'msg'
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
   const waitEl = document.createElement('div');
   waitEl.style.cssText = 'padding:32px;color:#94a3b8;font-size:14px';
   waitEl.textContent = `Startar ${toolFullName('studio')}…`;
   this.shell.replaceChildren(waitEl);
   return;
  }

  const theme = this.activeThemeId();
  const themeDef = getStudioTheme(theme);
  const customSurface = this.doc.surface;
  const surface = customSurface || themeDef.surface || 'nebula';
  applyStudioTheme(this, theme);
  applyStudioTheme(this.shell, theme);
  if (this.docBarEl) applyStudioTheme(this.docBarEl, theme);
  this.shell.setAttribute('data-surface', surface);
  const timerActive = Boolean(this.doc.timer?.endsAt && this.doc.timer.endsAt > Date.now());
  const visibleCount = getVisiblePaneCount(this.doc.layout);
  const visiblePanes = (this.doc.panes || []).slice(0, visibleCount);
  const splitRatio = this.doc.splitRatio || 50;
  const paneSig = `${this.doc.layout}|${visiblePanes.map((tid, i) => `${i}:${tid}`).join(',')}`;

  if (!this.dockEl) {
   this.shell.replaceChildren();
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
   this.splitZonesEl = renderStudioSplitZonesNode(document);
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
     this.docAccess = /** @type {Record<string, unknown> | null} */ (access);
     this.docBar?.sync();
    },
    onToast: msg => this.showToast(msg)
   });
   this.paneRecordMap = new Map();
   this._lastPaneSig = '';
   this._lastModalSig = '';
   this._lastSurfaceKey = '';
   bindStudioSplitZoneEvents(this);
   bindStudioLaserTracking(this);
   this.workspaceEl.addEventListener('board-title-change', e => {
    const paneHost = /** @type {HTMLElement | null} */ (e.composedPath().find(el => el instanceof HTMLElement && el.dataset?.paneTab));
    const tabId = paneHost?.dataset.paneTab;
    const title = /** @type {CustomEvent<{ title?: string }>} */ (e).detail?.title;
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
  const activeTabId = visiblePanes[this.doc.activePaneIndex || 0] || this.doc.tabs?.[0]?.tabId;
  const activeTab = (this.doc.tabs || []).find(t => t.tabId === activeTabId) || null;
  const activeTabMeta = activeTab ? getStudioTabLifecycle(this, activeTab) : null;

  if (!editingTitle) {
   this.dockEl.replaceChildren(renderStudioDockNode(document, this, {themeDef, timerActive, saveUi, activeTabMeta}));
  }
  this.tabbarEl.replaceChildren(
   renderStudioTabbarNode(document, this, {
    visiblePanes,
    slotByTabId,
    getTabLifecycle: tab => getStudioTabLifecycle(this, tab)
   })
  );

  this.workspaceEl.setAttribute('data-layout', this.doc.layout);
  this.workspaceEl.style.setProperty('--split-left', `${splitRatio}fr`);
  this.workspaceEl.style.setProperty('--split-right', `${100 - splitRatio}fr`);
  this.renderPanes(paneSig, visiblePanes, visibleCount, isSplit, theme, surface);

  const modalSig = `${this.modalKind || ''}|${this.bindingTabId || ''}|${this.toastMsg}|${this.reportTab}|${this.launcherTool}|${this.launcherMode}|${this.launcherFilterTool}|${this.launcherDocsLoading ? 1 : 0}|${(this.launcherDocs || []).length}|${this.pendingTransfer ? this.pendingTransfer.targetTool : ''}|${(this.doc.presets || []).length}|${theme}|${surface}`;
  if (this._lastModalSig !== modalSig) {
   this._lastModalSig = modalSig;
   const modalNode = renderStudioModalNode(document, this, {
    theme,
    surface,
    getTabLifecycle: tab => getStudioTabLifecycle(this, tab)
   });
   const nodes = [];
   if (modalNode) nodes.push(modalNode);
   if (this.toastMsg) {
    const toast = document.createElement('div');
    toast.className = 's-toast';
    toast.textContent = this.toastMsg;
    nodes.push(toast);
   }
   this.modalHostEl.replaceChildren(...nodes);
   bindStudioModalEvents(this);
  }

  bindStudioDockAndTabEvents(this);
  this.renderOverlayLayer(theme);
  this.docBar?.sync();
 }

 renderPanes(paneSig, visiblePanes, visibleCount, isSplit, theme, surface) {
  if (this._lastPaneSig !== paneSig) {
   this._lastPaneSig = paneSig;
   this.workspaceEl.querySelectorAll('.s-divider').forEach(d => d.remove());
   const desiredKeys = [];
   const nextPaneElements = new Map();
   visiblePanes.forEach((tabId, idx) => {
    const tab = this.doc.tabs.find(t => t.tabId === tabId);
    if (tab) desiredKeys.push({key: `${idx}:${tab.tabId}:${tab.roomId}`, tab, idx});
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
     bindStudioDivider(this, div);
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
     if (tab.tool === 'messages' && !globalThis.customElements?.get('emergens-messages')) {
      void import('../../messages/web/element.mjs');
     }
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
      if (typeof this.createSubRoom === 'function') {
       /** @type {HTMLElement & { createSubRoom?: unknown }} */ (el).createSubRoom = this.createSubRoom;
      }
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
     bindStudioSinglePaneEvents(this, section);
     this.workspaceEl.insertBefore(section, this.splitZonesEl);
     rec = {section, closeBtn, mount, el};
     this.paneRecordMap.set(key, rec);
     void reconcileStudioPaneLiveLinks(this, el);
    } else {
     rec.el.setAttribute('theme', theme);
     rec.el.setAttribute('surface', surface);
     rec.el.setAttribute('in-studio', '1');
     if (this.getAttribute('office-name')) rec.el.setAttribute('office-name', this.getAttribute('office-name'));
     void reconcileStudioPaneLiveLinks(this, rec.el);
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
   return;
  }
  for (const el of this.paneElements.values()) {
   if (el.getAttribute('theme') !== theme) el.setAttribute('theme', theme);
   if (el.getAttribute('surface') !== surface) el.setAttribute('surface', surface);
  }
  this.workspaceEl.querySelectorAll('.s-pane').forEach(node => {
   const p = /** @type {HTMLElement} */ (node);
   const idx = Number(p.dataset.paneIdx);
   p.classList.toggle('active', this.doc.activePaneIndex === idx);
   p.classList.toggle('can-close', visibleCount > 1);
   if (isSplit) p.dataset.paneSlot = String(idx % 4);
   else delete p.dataset.paneSlot;
  });
 }

 renderOverlayLayer(theme) {
  if (!this.overlayLayerEl) return;
  if (!this.themePopOpen) {
   this.overlayLayerEl.replaceChildren();
   return;
  }
  const pop = renderStudioThemePopoverNode(document, theme);
  this.overlayLayerEl.replaceChildren(pop);
  this.positionThemePopover();
  this.overlayLayerEl.querySelectorAll('[data-studio-theme-opt]').forEach(node => {
   const btn = /** @type {HTMLElement} */ (node);
   btn.addEventListener('click', e => {
    e.stopPropagation();
    this.setThemeInstant(btn.dataset.studioThemeOpt);
   });
  });
 }

 positionThemePopover() {
  const trigger = this.dockEl?.querySelector('[data-action="theme-pop"]');
  const pop = /** @type {HTMLElement | null} */ (this.overlayLayerEl?.querySelector('.s-overlay-pop'));
  if (!trigger || !pop) return;
  const triggerRect = trigger.getBoundingClientRect();
  const popRect = pop.getBoundingClientRect();
  const pos = computeOverlayPosition(
   triggerRect,
   {width: popRect.width || 220, height: popRect.height || 260},
   {width: globalThis.innerWidth || 1024, height: globalThis.innerHeight || 768}
  );
  pop.style.left = `${pos.left}px`;
  pop.style.top = `${pos.top}px`;
 }

 openActiveSearch() {
  const idx = this.doc?.activePaneIndex || 0;
  const paneEl = /** @type {(Element & { openSearch?: () => void }) | null} */ (
   this.workspaceEl?.querySelector(`.s-pane[data-pane-idx="${idx}"] .s-pane-mount > *`) || this.workspaceEl?.querySelector('.s-pane-mount > *')
  );
  paneEl?.openSearch?.();
 }

 openDemoGallery() {
  return openDemoGalleryModal(this.modalHostEl || this.root, {
   activeDemoId: this._activeDemoId || null,
   onSelectDemo: demoId => this.launchDemoSandbox(demoId)
  });
 }

 openConceptHub() {
  const sourceDocs = [...this.sourceDocs.entries()].map(([roomId, entry]) => ({roomId, doc: entry?.doc || entry}));
  const items = (this.doc?.tabs || []).map(t => {
   const life = getStudioTabLifecycle(this, t);
   return {
    id: t.tabId,
    roomId: t.roomId,
    title: t.title,
    itemType: t.tool,
    appType: t.tool,
    unbound: Boolean(life?.unbound),
    conceptId: life?.boundConceptId || null,
    lifecycleStatus: life?.lifecycleStatus || 'draft',
    visibilityPartition: 'office'
   };
  });
  return openConceptHubModal(this.modalHostEl || this.root, {
   items,
   sourceDocs,
   viewerPrincipalId: this.me?.id || 'local',
   themeMode: getStudioTheme(this.activeThemeId()).mode
  });
 }

 launchDemoSandbox(demoId) {
  this._activeDemoId = demoId;
  this.root?.querySelector?.('[data-studio-demo-sandbox]')?.remove?.();
  const wrap = document.createElement('div');
  wrap.setAttribute('data-studio-demo-sandbox', demoId);
  wrap.style.cssText = 'position:fixed;inset:0;z-index:1220;display:flex;flex-direction:column;background:var(--suite-bg,var(--c-bg))';
  const activeTheme = this.activeThemeId();
  applyStudioTheme(wrap, activeTheme);
  const arkEl = /** @type {HTMLElement & { launchDemoSandbox?: (id: string) => void, closeDemoSandboxUi?: () => void }} */ (
   document.createElement('emergens-ark')
  );
  arkEl.style.cssText = 'flex:1 1 auto;min-height:0;width:100%;height:100%';
  arkEl.setAttribute('server', this.server);
  arkEl.setAttribute('theme', activeTheme);
  wrap.append(arkEl);
  (this.modalHostEl || this.root).append(wrap);
  const start = () => {
   if (typeof arkEl.launchDemoSandbox === 'function') {
    arkEl.launchDemoSandbox(demoId);
    const origClose = arkEl.closeDemoSandboxUi?.bind(arkEl);
    arkEl.closeDemoSandboxUi = () => {
     origClose?.();
     this._activeDemoId = null;
     wrap.remove();
    };
   }
  };
  if (typeof arkEl.launchDemoSandbox === 'function') start();
  else void import('../../ark/web/element.mjs').then(start);
 }

 openActiveFinder() {
  const idx = this.doc?.activePaneIndex || 0;
  const paneEl = /** @type {(HTMLElement & { openFinder?: () => void }) | null} */ (
   this.workspaceEl?.querySelector(`.s-pane[data-pane-idx="${idx}"] .s-pane-mount > *`) || this.workspaceEl?.querySelector('.s-pane-mount > *')
  );
  if (typeof paneEl?.openFinder === 'function') {
   paneEl.openFinder();
   return;
  }
  const paneTool = paneEl?.tagName?.toLowerCase?.()?.replace?.(/^emergens-/, '') || 'studio';
  openCommandPalette({hostEl: paneEl || this, mountEl: this.modalHostEl || this.root, targetTool: paneTool, initialMode: 'hybrid'});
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
   return {x: Math.round(pr.left - wsRect.left + entry.rx * pr.width), y: Math.round(pr.top - wsRect.top + entry.ry * pr.height)};
  };
  if (this.laserOn && this._localLaser) {
   const pos = resolvePos(this._localLaser);
   if (pos) dots.push({pos, color: this._localLaser.color || '#ef4444', label: '', isLocal: true});
  }
  for (const entry of this.remoteLasers.values()) {
   const pos = resolvePos(entry);
   if (pos) dots.push({pos, color: entry.color || '#38bdf8', label: entry.name || 'Kollega', isLocal: false});
  }
  renderStudioLasersDom(document, layer, dots);
 }

 openStudioQrModal() {
  openStudioQr(this);
 }
}

defineCustomElementOnce('emergens-studio', EmergensStudio);
