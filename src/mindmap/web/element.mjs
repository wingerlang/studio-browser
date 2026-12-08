// Webbkomponent <emergens-mindmap>: Concept | Mind — radiell/organisk/träd-mindmap med live-förflyttningar, färgpalett, instant redigering, pan/zoom, Facilitera & Rapport.

import {escHtml} from '../../core/sanitize.mjs';
import {openContextMenu} from '../../suite/contextMenu.mjs';
import {clearActiveClipboardTool, markActiveClipboardTool, openClipboardHistoryModal} from '../../suite/clipboardHistory.mjs';
import {COMMAND_COLLECT_EVENT} from '../../suite/commands.mjs';
import {mindToBoardState, transferItemsToTargetOps} from '../../suite/convert.mjs';
import {createDocumentBarController} from '../../suite/docBar.mjs';
import {createToolFacilitateHooks} from '../../suite/docBarFacilitate.mjs';
import {syncIdleFooter} from '../../suite/docStats.mjs';
import {applyInlineMarkdownHtml} from '../../suite/textFormat.mjs';
import {renderRichConceptHtml, serializeRichEditable} from '../../suite/conceptChips.mjs';
import {fetchGraphCatalog, queryLiveSpaceDocs} from '../../suite/graphClient.mjs';
import {attachPointerMotionGuard} from '../../suite/hoverIntent.mjs';
import {attachLiveTokenTicker} from '../../suite/liveTokens.mjs';
import {openShareQrModal, resolveShareInfo} from '../../suite/share.mjs';
import {openShortcutsModal} from '../../suite/shortcutsModal.mjs';
import {coalesceHostToast, readCsrfHeaders} from '../../suite/toastCoalescer.mjs';
import {ConceptToolElement, defineCustomElementOnce} from '../../suite/toolElementBase.mjs';
import {
 applyStudioTheme,
 bindHistoryShortcuts,
 createHistoryStack,
 createSuiteSearchController,
 describeSaveState,
 formatTimerMs,
 getStudioTheme,
 getThemePaletteHexes,
 normalizeStudioThemeId,
 openMagicFinder,
 renderSurfaceBackdrop,
 renderThemeBackdrop,
 renderWatermarkMarkup,
 suiteName,
 toolFullName
} from '../../suite/tokens.mjs';
import {applyMindmapOp, canEditMindmap, createMindmapState, getMindmapPermissions, layoutMindmap, toLiveBoardItems} from '../model.mjs';
import {
 LAYOUT_LABELS,
 buildMindmapBarHtml,
 buildMindmapBulkBarHtml,
 buildMindmapModalHtml,
 buildMindmapPalettePopoverHtml,
 buildMindmapShellHtml,
 buildMindmapStageHtml,
 buildMindmapZoomHtml
} from './mindmapRenderer.mjs';
import {
 applyMindmapStageTransform,
 centerMindmapOnNode,
 fitMindmapStage,
 navigateMindmapByArrow,
 updateMindmapSubtreeHover,
 wireMindmapCanvasPointer
} from './mindmapPointer.mjs';
import {
 addMindmapNode,
 addMindmapNodeAtClientPoint,
 buildMindmapUndoEntry,
 collectMindmapSubtreeItems,
 copyMindmapSelectedNodes,
 pasteMindmapClipboardEntry
} from './mindmapClipboard.mjs';
import {
 applyMindmapSearchState,
 bindMindmapIntegrations,
 connectMindmapRealtime,
 generateMindmapContextMap,
 getMindmapRoomContext,
 handleMindmapGlobalKeyDown,
 handleMindmapWidgetAction,
 openMindmapLiveArkProjection,
 wireMindmapBarAndCanvas,
 wireMindmapBulkBar,
 wireMindmapCanvasKeyboard,
 wireMindmapModalEvents
} from './mindmapActions.mjs';

const esc = escHtml;

export class EmergensMindmap extends ConceptToolElement {
 constructor() {
  super({shadowMode: 'open'});
  this.doc = null;
  this.me = null;
  this.selected = 'root';
  this.selectedIds = new Set();
  this.hoveredId = null;
  this.editingId = null;
  this.inspectId = null;
  this.localDetailMode = null;
  this.recolorBranch = false;
  this.rt = null;
  this.view = {x: 0, y: 0, scale: 1};
  this.centeredOnce = false;
  this.modalKind = null;
  this.localTheme = null;
  this.themePopOpen = false;
  this.palettePopOpen = false;
  this.reportTab = 'html';
  this.timerInterval = null;
  this._searchCtrl = null;
  this._searchCursor = 0;
  this.history = createHistoryStack(50);
  /** @type {'saved' | 'dirty' | 'saving'} */
  this.saveState = 'saved';
  /** @type {Record<string, unknown> | null} */
  this.docAccess = null;
  /** @type {((state: unknown) => void) | null} */
  this.onConvertToBoard = null;
  this._clickEditTimer = null;
  this._dblResetTimer = null;
  this.docBar = null;
  this.docBarEl = null;
  this._lastSurfaceTheme = null;
  this._lastTidySig = '';
  this._lastTidyMode = null;
  this._layoutAnimTimer = null;
  this._graphCatalog = null;
  this._catalogLoading = false;
  this.graphResolved = new Map();
  this._liveTicker = null;
  this._toastTimer = null;
  this._lastCopyRecord = null;
  this._onFocusIn = () => markActiveClipboardTool(this);
  this._onPointerDownMark = () => markActiveClipboardTool(this);
  this._onKeyDown = e => handleMindmapGlobalKeyDown(this, e);
  this._onGlobalPointerDown = e => {
   if (!this.palettePopOpen && !this.themePopOpen) return;
   const path = e.composedPath?.() ?? [];
   if (
    path.some(
     el =>
      el?.classList?.contains?.('mm-palette-pop') ||
      el?.classList?.contains?.('suite-theme-pop') ||
      el?.dataset?.mmAct === 'palette-pop' ||
      el?.dataset?.mmAct === 'theme-pop'
    )
   ) {
    return;
   }
   this.palettePopOpen = false;
   this.themePopOpen = false;
   this.render();
  };
 }

 static get observedAttributes() {
  return ['mode', 'room', 'theme', 'surface'];
 }

 attributeChangedCallback(name, _oldVal, newVal) {
  if (name === 'surface' && this.root) {
   const host = this.root.querySelector('.mm-surface-host');
   if (host) {
    host.innerHTML = newVal ? renderSurfaceBackdrop(newVal) : renderThemeBackdrop(this.activeThemeId());
    this._lastSurfaceTheme = this.activeThemeId();
   }
  }
  if (name === 'theme') {
   this.localTheme = newVal === null ? null : normalizeStudioThemeId(newVal);
   const t = this.activeThemeId();
   applyStudioTheme([this, this.wrapEl, this.docBarEl], t);
  }
  this.render();
 }

 activeThemeId() {
  if (this.hasAttribute('in-studio') || this.dataset?.view === 'embedded') {
   return normalizeStudioThemeId(this.localTheme || this.getAttribute('theme') || this.doc?.theme || 'space');
  }
  return normalizeStudioThemeId(this.localTheme || this.doc?.theme || this.getAttribute('theme') || 'space');
 }

 setThemeInstant(id) {
  const normalized = normalizeStudioThemeId(id);
  this.localTheme = normalized;
  this.themePopOpen = false;
  applyStudioTheme(this, normalized);
  if (this.wrapEl) applyStudioTheme(this.wrapEl, normalized);
  if (this.docBarEl) applyStudioTheme(this.docBarEl, normalized);
  this.dispatchEvent(new CustomEvent('studio-theme-change', {bubbles: true, composed: true, detail: {theme: normalized}}));
  if (this.isAdmin && this.doc) this.op({type: 'mindmap.settings', theme: normalized});
  this.render();
 }

 get server() {
  return (this.getAttribute('server') || location.origin).replace(/\/$/, '');
 }

 get roomId() {
  return this.resolveRoomAttribute(['room']);
 }

 get mode() {
  return this.getAttribute('mode') || 'full';
 }

 get isAdmin() {
  return this.me?.role === 'admin';
 }

 get canEdit() {
  return canEditMindmap(this.doc, this.me);
 }

 get perms() {
  return getMindmapPermissions(this.doc);
 }

 connectedCallback() {
  this.runLifecycleCleanups();
  const signal = this.createLifecycleAbortSignal();
  this.root.innerHTML = buildMindmapShellHtml({mode: this.mode, surface: this.getAttribute('surface'), theme: this.activeThemeId()});
  this.wrapEl = /** @type {HTMLElement | null} */ (this.root.querySelector('.mm'));
  attachToolStyles(this.root, {
   hrefs: [new URL('../../suite/suite.css', import.meta.url).href, new URL('./mindmap.css', import.meta.url).href],
   hostCss: ':host{background:var(--bg,#070b18);color:var(--ink,#f8fafc)}',
   revealEl: this.wrapEl
  });

  if (this.getAttribute('theme')) this.wrapEl.dataset.theme = this.getAttribute('theme');
  this.wrapEl.addEventListener('dblclick', e => e.stopPropagation(), {signal});
  this.wrapEl.addEventListener(
   'keydown',
   e => {
    const tgt = e.target instanceof Element ? e.target : null;
    if (tgt?.closest?.('input, textarea, select') || this.mode === 'card') e.stopPropagation();
   },
   {signal}
  );
  this.wmEl = /** @type {HTMLElement | null} */ (this.root.querySelector('.suite-watermark'));
  this.docBarEl = /** @type {HTMLElement | null} */ (this.root.querySelector('.suite-docbar'));
  this.barEl = this.root.querySelector('.mm-bar');
  this.docBar = createDocumentBarController({
   mountEl: this.docBarEl,
   popoverHostEl: this.root,
   tool: 'mindmap',
   getRoomId: () => this.roomId,
   getServer: () => this.server,
   getAdminKey: () => this.getAttribute('admin-key') || localStorage.getItem(`emergens.board.admin.${this.roomId}`) || '',
   getTicket: () => this.getAttribute('ticket') || '',
   getTitle: () => this.doc?.title || 'Concept | Mind',
   getAccess: () => this.docAccess,
   getSaveState: () => this.saveState || 'saved',
   getShareUrl: () => this.getAttribute('share-url') || '',
   isAdmin: () => Boolean(this.isAdmin),
   onRename: title => {
    if (title && this.doc?.rootId && title !== this.doc.title) this.op({type: 'node.update', id: this.doc.rootId, text: title});
   },
   onExport: () => {
    this.modalKind = 'report';
    this.renderModal();
   },
   onAccessChanged: access => {
    this.docAccess = /** @type {Record<string, unknown> | null} */ (access);
    this.docBar?.sync();
   },
   ...createToolFacilitateHooks({
    getDoc: () => this.doc,
    setDocFacilitate: nextFac => {
     if (this.doc) this.doc = {...this.doc, facilitate: nextFac};
    },
    canControl: () => Boolean(this.isAdmin),
    getContext: () => ({nodeCount: Object.keys(this.doc?.nodes || {}).length}),
    onLockEditing: locked => {
     if (this.doc) void this.op({type: 'mindmap.settings', permissions: {editMode: locked ? 'admin' : 'collab'}});
    },
    onRevealHidden: show => {
     if (this.doc) void this.op({type: 'mindmap.settings', permissions: {allowVotes: show}});
    },
    onSyncTimer: timer => {
     if (this.doc)
      void this.op({type: 'mindmap.settings', timer: timer?.running && timer.endsAt ? {endsAt: timer.endsAt, durationMs: timer.durationMs || 0} : null});
    },
    onToast: msg => this.showToast(msg),
    onAfterChange: () => {
     if (this.doc) this.render();
     else this.docBar?.sync();
    }
   })
  });
  this.trackCleanup(() => {
   this.docBar?.destroy?.();
   this.docBar = null;
  });

  this.canvasEl = this.root.querySelector('.mm-canvas');
  this.lassoEl = this.root.querySelector('.mm-lasso');
  this.bulkEl = this.root.querySelector('.mm-bulk-wrap');
  this.zoomBarEl = this.root.querySelector('.mm-zoom-bar');
  this.footEl = this.root.querySelector('.mm-foot');
  this.palettePopEl = this.root.querySelector('.mm-palette-pop');
  this.modalHostEl = this.root.querySelector('.mm-modal-host');
  this._searchCtrl = createSuiteSearchController({
   mountEl: this.root,
   placeholder: 'Sök grenar, noder och detaljer…',
   types: [
    {id: 'all', label: 'Alla'},
    {id: 'root', label: 'Rot'},
    {id: 'branch', label: 'Gren'}
   ],
   getPeople: () => this.getSearchPeople(),
   onChange: () => {
    this._searchCursor = 0;
    this.applySearchState();
   },
   onStepMatch: idx => this.focusSearchMatch(idx),
   onClose: () => {
    this.applySearchState();
    /** @type {HTMLElement | null} */ (this.canvasEl)?.focus();
   }
  });

  this.addEventListener(COMMAND_COLLECT_EVENT, e => this.handleCommandCollect(e), {signal});
  this.addEventListener(
   'concept-command-action',
   e => {
    const detail = /** @type {CustomEvent<{ action?: string }>} */ (e).detail;
    if (detail?.action === 'open-shortcuts') {
     e.preventDefault();
     this.openShortcutsModal();
    }
   },
   {signal}
  );
  this.addEventListener('focusin', this._onFocusIn, {signal});
  this.root.addEventListener('focusin', this._onFocusIn, {signal});
  this.wrapEl.addEventListener('pointerdown', this._onPointerDownMark, {signal});
  bindMindmapIntegrations(this, signal);

  globalThis.addEventListener('keydown', this._onKeyDown, {capture: true, signal});
  globalThis.addEventListener('pointerdown', this._onGlobalPointerDown, {capture: true, signal});
  this.trackCleanup(attachPointerMotionGuard(this.wrapEl));
  this.trackCleanup(bindHistoryShortcuts(this.wrapEl, {onUndo: () => this.undo(), onRedo: () => this.redo(), onSave: () => this.saveNow()}));
  this.ensureLiveRegion();

  this.timerInterval = setInterval(() => this.updateTimerChip(), 1000);
  this.trackCleanup(() => {
   clearActiveClipboardTool(this);
   clearTimeout(this._toastTimer);
   clearInterval(this.timerInterval);
   clearTimeout(this._clickEditTimer);
   clearTimeout(this._dblResetTimer);
   clearTimeout(this._layoutAnimTimer);
   this._liveTicker?.disconnect?.();
   this._liveTicker = null;
   this.rt?.close();
   this.rt = null;
  });

  wireMindmapCanvasKeyboard(this, signal);
  wireMindmapCanvasPointer(this, signal);

  if (this.roomId && !this.rt) this.connect();
  else if (!this.doc) {
   this.doc = createMindmapState({title: this.getAttribute('title') || 'Tankekarta'});
   this.me = {id: 'local', name: 'Facilitator', role: 'admin'};
   this.render();
  }
 }

 disconnectedCallback() {
  this.runLifecycleCleanups();
 }

 openSearch() {
  this._searchCtrl?.open();
 }

 openFinder() {
  if (!this.root || !this.doc) return;
  openMagicFinder({
   mountEl: this.root,
   targetTool: 'mindmap',
   apiBase: this.resolveHostApiBase(this.server),
   getSourceDocs: () => {
    const docs = [{tool: 'mindmap', roomId: this.roomId, title: this.doc.title, doc: this.doc}];
    this.dispatchEvent(new CustomEvent('studio-query-sources', {bubbles: true, composed: true, detail: {docs}}));
    return docs;
   },
   onInsert: async (prepared, mode) => {
    const ops = transferItemsToTargetOps('mindmap', prepared, {targetDoc: this.doc, liveLink: mode === 'live'});
    for (const op of ops) await this.op(op);
   }
  });
 }

 showToast(msg) {
  if (!this.wrapEl || !msg) return;
  const coalesced = coalesceHostToast(this, msg);
  let el = /** @type {HTMLElement | null} */ (this.wrapEl.querySelector('.mm-toast'));
  if (!el) {
   el = document.createElement('div');
   el.className = 'mm-toast';
   this.wrapEl.append(el);
  }
  el.textContent = coalesced.text;
  el.hidden = false;
  this.announceLive(coalesced.text);
  clearTimeout(this._toastTimer);
  this._toastTimer = setTimeout(() => {
   if (el.isConnected) el.hidden = true;
  }, 2400);
 }

 copySelectedNodes(e = null, opts = {}) {
  return copyMindmapSelectedNodes(this, e, opts);
 }

 openClipboardHistory() {
  if (!this.root || !this.doc) return;
  openClipboardHistoryModal(this.root, {
   targetTool: 'mindmap',
   onPaste: async entry => {
    await pasteMindmapClipboardEntry(this, entry);
   }
  });
 }

 openShortcutsModal() {
  if (!this.root) return null;
  return openShortcutsModal(this.root, {tool: 'mindmap'});
 }

 handleCommandCollect(e) {
  const collector = e.detail;
  if (!collector || !this.doc) return;
  collector.setCapability('openClipboard', () => this.openClipboardHistory());
  collector.setCapability('openShortcuts', () => this.openShortcutsModal());
  collector.setCapability('openQr', () => this.openMindmapQrModal());
  const nodeId = this.selected || null;
  const nodeLabel = nodeId && this.doc.nodes?.[nodeId]?.text ? `Gren: ${this.doc.nodes[nodeId].text}` : 'Hela tankekartan';
  for (const [id, title, icon, aliases, target, mode] of /** @type {const} */ ([
   ['mind-send:board-copy', 'Skicka till Board (kopia)', '↗', ['board', 'whiteboard'], 'whiteboard', 'copy'],
   ['mind-send:board-live', 'Länka till Board (live)', '⚡', ['board', 'live'], 'whiteboard', 'live'],
   ['mind-send:notes-copy', 'Skicka till Notes (kopia)', '↗', ['notes'], 'notes', 'copy'],
   ['mind-send:notes-live', 'Länka till Notes (live)', '⚡', ['notes', 'live'], 'notes', 'live'],
   ['mind-send:deck', 'Skicka till Deck', '↗', ['deck', 'slides'], 'deck', 'copy'],
   ['mind-send:pulse', 'Skicka till Pulse', '↗', ['pulse'], 'pulse', 'copy']
  ])) {
   collector.addMoveAction({id, title, subtitle: nodeLabel, icon, aliases, run: () => this.sendToTarget(target, mode, nodeId)});
  }
 }

 graphHeaders() {
  const h = {'content-type': 'application/json'};
  const tkt = this.getAttribute('ticket') || '';
  const adm = this.getAttribute('admin-key') || localStorage.getItem(`emergens.board.admin.${this.roomId}`) || '';
  if (tkt) h.authorization = `Bearer ${tkt}`;
  if (adm) h['x-admin-key'] = adm;
  return h;
 }

 csrfHeaders() {
  return readCsrfHeaders(document);
 }

 ensureGraphCatalog(force = false) {
  if (this._graphCatalog && !force) return this._graphCatalog;
  if (this._catalogLoading) return this._graphCatalog;
  this._catalogLoading = true;
  fetchGraphCatalog({server: this.server, getHeaders: () => this.graphHeaders(), queryDocs: queryLiveSpaceDocs(this), force})
   .then(cat => {
    this._graphCatalog = cat;
    if (!this.editingId) this.render();
   })
   .catch(() => {})
   .finally(() => {
    this._catalogLoading = false;
   });
  return this._graphCatalog;
 }

 getWidgetStateValue(id) {
  return (id && this.doc?.liveWidgets?.[id]) || null;
 }

 getRoomTimerValue(id) {
  if (id && id !== 'room') return null;
  const t = this.doc?.timer;
  if (!t || !Number.isFinite(Number(t.endsAt))) return null;
  const rem = Math.max(0, Number(t.endsAt) - Date.now());
  return {...t, running: t.running !== undefined ? Boolean(t.running) : rem > 0, durationMs: Number(t.durationMs) || 0};
 }

 getRoomContextValue() {
  return getMindmapRoomContext(this);
 }

 updateOnlineChips() {
  if (!this.root) return;
  const label = `${this.getRoomContextValue().onlineCount} online`;
  for (const chip of this.root.querySelectorAll('.c-chip-online')) {
   const chipEl = /** @type {HTMLElement} */ (chip);
   const lbl = chipEl.querySelector('.c-chip-lbl');
   if (lbl && lbl.textContent !== label) lbl.textContent = label;
   if (chipEl.dataset?.chipPlain !== undefined) chipEl.dataset.chipPlain = label;
  }
 }

 handleWidgetAction(act) {
  return handleMindmapWidgetAction(this, act);
 }

 renderMindmapNodeText(text) {
  const raw = String(text ?? '');
  if (
   /\[\[(?:timer|status|poll|countdown|pick|progress|qr|ref|link|img):|\[@[A-Za-zÅÄÖåäö_]|@(?:timer|online|hh:mm|tid|klocka|clock|time|datum|vecka|konst\.|const\.)|\{\{/i.test(
    raw
   )
  ) {
   this.ensureGraphCatalog();
   return renderRichConceptHtml(raw, {
    graphResolved: this.graphResolved,
    catalog: this._graphCatalog,
    getWidgetState: id => this.getWidgetStateValue(id),
    getRoomTimer: id => this.getRoomTimerValue(id),
    getRoomContext: () => this.getRoomContextValue()
   });
  }
  return applyInlineMarkdownHtml(esc(raw));
 }

 getSearchPeople() {
  const map = new Map();
  for (const n of Object.values(this.doc?.nodes || {})) {
   if (n.authorName) map.set(n.authorId || n.authorName, n.authorName);
  }
  return [...map.entries()].map(([id, name]) => ({id, name}));
 }

 applySearchState() {
  applyMindmapSearchState(this);
 }

 focusSearchMatch(idx) {
  this._searchCursor = idx;
  this.applySearchState();
  const id = /** @type {HTMLElement | null} */ (this.canvasEl?.querySelector('[data-search-current="true"]'))?.dataset?.mmId;
  if (id) {
   this.selected = id;
   this.selectedIds = new Set([id]);
   this.centerOnNode(id);
  }
 }

 bulkDeleteSelected() {
  if (!this.canEdit || !this.doc) return;
  const ids = [...this.selectedIds].filter(id => id !== this.doc.rootId && this.doc.nodes[id]);
  if (!ids.length) return;
  this.selected = this.doc.rootId;
  this.selectedIds = new Set([this.doc.rootId]);
  for (const id of ids) this.op({type: 'node.delete', id});
 }

 renderBulkBar() {
  const bulkEl = /** @type {HTMLElement | null} */ (this.bulkEl);
  if (!bulkEl || !this.doc) return;
  const ids = [...this.selectedIds].filter(id => this.doc.nodes?.[id]);
  if (ids.length < 2) {
   bulkEl.hidden = true;
   bulkEl.innerHTML = '';
   return;
  }
  bulkEl.hidden = false;
  bulkEl.innerHTML = buildMindmapBulkBarHtml(ids, this.canEdit, this.activeThemeId());
  wireMindmapBulkBar(this, ids);
 }

 setState(doc, me = {id: 'local', name: 'Facilitator', role: 'admin'}) {
  this.doc = doc;
  this.me = me;
  this.render();
 }

 connect() {
  return connectMindmapRealtime(this);
 }

 updateSaveUi() {
  this.docBar?.sync();
  if (this.doc) syncIdleFooter(this.footEl, this, 'mindmap', {inlineSlot: true});
  const btn = /** @type {HTMLElement | null} */ (this.barEl?.querySelector('[data-mm-act="save"]'));
  if (!btn) return;
  const ui = describeSaveState(this.saveState);
  btn.dataset.saveState = this.saveState || 'saved';
  btn.title = ui.title;
  const span = btn.querySelector('span');
  if (span) span.textContent = ui.label;
 }

 async saveNow() {
  if (!this.rt || typeof this.rt.flushNow !== 'function') {
   this.saveState = 'saved';
   this.updateSaveUi();
   return true;
  }
  this.saveState = 'saving';
  this.updateSaveUi();
  try {
   await this.rt.flushNow();
   this.saveState = 'saved';
   this.updateSaveUi();
   return true;
  } catch {
   this.saveState = 'dirty';
   this.updateSaveUi();
   return false;
  }
 }

 buildUndoEntry(operation) {
  return buildMindmapUndoEntry(this, operation);
 }

 async undo() {
  return this.canEdit && this.history.canUndo() ? this.history.undo() : false;
 }

 async redo() {
  return this.canEdit && this.history.canRedo() ? this.history.redo() : false;
 }

 async op(operation, {skipHistory = false} = {}) {
  const undoEntry = skipHistory ? null : this.buildUndoEntry(operation);
  this.dispatchEvent(new CustomEvent('studio-activity', {bubbles: true, composed: true, detail: {source: 'mindmap', room: this.roomId, op: operation?.type}}));
  if (this.rt) {
   const res = await this.rt.op(operation);
   if (res?.ok !== false) {
    if (undoEntry) this.history.push(undoEntry);
    if (!this.rt?.flushNow && this.saveState === 'saved') {
     this.saveState = 'dirty';
     this.updateSaveUi();
    }
   }
   return res;
  }
  const res = applyMindmapOp(this.doc, operation, this.me);
  if (res.ok) {
   this.doc = res.state;
   if (undoEntry) this.history.push(undoEntry);
   this.render();
   this.dispatchEvent(new CustomEvent('studio-source-updated', {bubbles: true, composed: true, detail: {tool: 'mindmap', roomId: this.roomId, doc: this.doc}}));
  }
  return res;
 }

 sendToTarget(targetTool, mode = 'copy', nodeId = null) {
  const items = collectMindmapSubtreeItems(this, nodeId);
  if (!items.length) return;
  this.dispatchEvent(
   new CustomEvent('studio-transfer', {
    bubbles: true,
    composed: true,
    detail: {sourceTool: 'mindmap', sourceRoomId: this.roomId, sourceTitle: this.doc?.title || 'Mindmap', targetTool, mode, items}
   })
  );
 }

 openMindmapQrModal() {
  const {joinUrl, code} = resolveShareInfo({
   roomId: this.roomId,
   tool: 'mindmap',
   server: this.server,
   shareUrl: this.getAttribute('share-url') || '',
   code: this.getAttribute('room-code') || ''
  });
  openShareQrModal(/** @type {HTMLElement | ShadowRoot} */ (this.modalHostEl || this.root), {
   title: `Dela & QR · ${toolFullName('mindmap')}`,
   joinUrl,
   code,
   extraHtml: '<p style="margin:0 0 8px;color:#94a3b8;font-size:12.5px">Skanna QR-koden eller skicka länken för att samarbeta i tankekartan.</p>'
  });
 }

 openNodeContextMenu(x, y, nodeId = null) {
  const node = nodeId ? this.doc?.nodes?.[nodeId] : null;
  openContextMenu(/** @type {HTMLElement | ShadowRoot} */ (this.root), {
   x,
   y,
   title: node ? `Gren: ${node.text}` : 'Hela tankekartan',
   items: [
    {header: `Skicka till ${suiteName()}-flik`},
    {label: 'Ark (live-träd 1:1)', hint: 'live', onSelect: () => this.openLiveArkProjection()},
    {label: 'Board (kopia)', onSelect: () => this.sendToTarget('whiteboard', 'copy', nodeId)},
    {label: 'Board (live-länk)', hint: 'live', onSelect: () => this.sendToTarget('whiteboard', 'live', nodeId)},
    {label: 'Anteckningar (kopia)', onSelect: () => this.sendToTarget('notes', 'copy', nodeId)},
    {label: 'Anteckningar (live-länk)', hint: 'live', onSelect: () => this.sendToTarget('notes', 'live', nodeId)},
    {label: 'Deck (slides)', onSelect: () => this.sendToTarget('deck', 'copy', nodeId)},
    {label: 'Pulse (ord)', onSelect: () => this.sendToTarget('pulse', 'copy', nodeId)}
   ]
  });
 }

 addNode(anchorId, opts) {
  addMindmapNode(this, anchorId, opts);
 }

 addNodeAtClientPoint(clientX, clientY) {
  addMindmapNodeAtClientPoint(this, clientX, clientY);
 }

 startEdit(id, initialChar = null) {
  if (!this.canEdit) return;
  const nodeEl = this.canvasEl.querySelector(`[data-mm-id="${id}"]`);
  const node = this.doc?.nodes?.[id];
  if (!nodeEl || !node) return;
  this.selected = id;
  this.selectedIds = new Set([id]);
  this.editingId = id;
  const span = nodeEl.querySelector('.mm-node-text');
  if (!span) return;
  const ed = document.createElement('div');
  ed.className = 'mm-node-edit';
  ed.contentEditable = 'true';
  ed.setAttribute('role', 'textbox');
  ed.setAttribute('aria-label', 'Redigera nodtext');
  if (initialChar !== null) ed.textContent = initialChar;
  else ed.innerHTML = this.renderMindmapNodeText(node.text || '');
  span.replaceWith(ed);
  ed.focus();
  const sel = /** @type {ShadowRoot & { getSelection?: () => Selection | null }} */ (this.root)?.getSelection?.() || globalThis.getSelection?.();
  if (sel && ed.isConnected && typeof document?.createRange === 'function') {
   try {
    const range = document.createRange();
    range.selectNodeContents(ed);
    if (initialChar !== null) range.collapse(false);
    sel.removeAllRanges?.();
    sel.addRange?.(range);
   } catch {}
  }
  let pendingBlurCommit = null;
  const commit = save => {
   clearTimeout(pendingBlurCommit);
   pendingBlurCommit = null;
   if (this.editingId !== id) return;
   if (save && this.root?.querySelector?.('.suite-ref-popover')) return;
   this.editingId = null;
   this.selected = id;
   this.selectedIds = new Set([id]);
   const next = serializeRichEditable(ed).trim();
   if (save && next && next !== node.text) {
    void Promise.resolve(this.op({type: 'node.update', id, text: next})).finally(() =>
     /** @type {HTMLElement | null} */ (this.canvasEl)?.focus({preventScroll: true})
    );
   } else this.render();
   /** @type {HTMLElement | null} */ (this.canvasEl)?.focus({preventScroll: true});
  };
  ed.addEventListener('keydown', e => {
   e.stopPropagation();
   if (this.root?.querySelector?.('.suite-ref-popover')) return;
   if (((e.ctrlKey || e.metaKey) && e.key === 'Enter') || (e.key === 'Enter' && !e.shiftKey)) {
    e.preventDefault();
    commit(true);
   } else if (e.key === 'Escape') {
    e.preventDefault();
    commit(false);
   } else if (e.key === 'Tab') {
    e.preventDefault();
    const curId = id;
    commit(true);
    if (!e.shiftKey) requestAnimationFrame(() => this.addNode(curId, {dir: 'right'}));
   }
  });
  ed.addEventListener('blur', () => {
   if (this.root?.querySelector?.('.suite-ref-popover')) {
    clearTimeout(pendingBlurCommit);
    pendingBlurCommit = setTimeout(() => {
     pendingBlurCommit = null;
     if (this.editingId !== id || this.root?.activeElement === ed || this.root?.querySelector?.('.suite-ref-popover')) return;
     commit(true);
    }, 150);
    return;
   }
   commit(true);
  });
 }

 navigateByArrow(key) {
  navigateMindmapByArrow(this, key);
 }

 openLiveArkProjection() {
  return openMindmapLiveArkProjection(this);
 }

 exportToBoard() {
  if (!this.doc) return;
  const items = toLiveBoardItems(this.doc, this.selected !== this.doc.rootId ? this.selected : null, 8);
  this.dispatchEvent(new CustomEvent('tool-export-items', {bubbles: true, composed: true, detail: {source: 'mindmap', title: this.doc.title, items}}));
 }

 generateContextMap(dsl = '', opts = {}) {
  return generateMindmapContextMap(this, dsl, opts);
 }

 convertToBoard() {
  if (!this.doc) return;
  const boardState = mindToBoardState(this.doc, {actor: this.me || {id: 'sys', name: 'Studio'}});
  if (this.onConvertToBoard) return void this.onConvertToBoard(boardState);
  this.dispatchEvent(new CustomEvent('tool-convert-board', {bubbles: true, composed: true, detail: {source: 'mindmap', state: boardState}}));
 }

 fitStage(layout, animate = false) {
  fitMindmapStage(this, layout, animate);
 }

 centerStage(layout) {
  fitMindmapStage(this, layout);
 }

 centerOnNode(id) {
  centerMindmapOnNode(this, id);
 }

 applyStageTransform(animate = false) {
  applyMindmapStageTransform(this, animate);
 }

 updateTimerChip() {
  const chip = /** @type {HTMLElement | null} */ (this.barEl?.querySelector('[data-mm-timer]'));
  if (!chip || !this.doc) return;
  if (!this.doc.timer?.endsAt) {
   chip.hidden = true;
   return;
  }
  const left = Math.max(0, this.doc.timer.endsAt - Date.now());
  chip.hidden = false;
  chip.textContent = left > 0 ? `⏱ ${formatTimerMs(left)}` : '⏱ Tiden är ute!';
 }

 renderModal() {
  if (!this.modalHostEl) return;
  if (!this.modalKind || !this.doc) {
   this.modalHostEl.innerHTML = '';
   return;
  }
  const built = buildMindmapModalHtml(this.modalKind, {
   doc: this.doc,
   reportTab: this.reportTab,
   isAdmin: this.isAdmin,
   perms: this.perms,
   activeThemeId: this.activeThemeId(),
   inspectId: this.inspectId
  });
  if (!built.markup) {
   this.modalKind = null;
   this.modalHostEl.innerHTML = '';
   return;
  }
  this.modalHostEl.innerHTML = built.markup;
  wireMindmapModalEvents(this, built);
 }

 render() {
  if (!this.wrapEl || !this.doc) return;
  this.wrapEl.dataset.mode = this.mode;
  const theme = this.activeThemeId();
  const themeDef = getStudioTheme(theme);
  const themePalette = getThemePaletteHexes(theme);
  applyStudioTheme(this, theme);
  applyStudioTheme(this.wrapEl, theme);
  if (this.docBarEl) applyStudioTheme(this.docBarEl, theme);
  this.docBar?.sync();
  if (!this.getAttribute('surface') && this._lastSurfaceTheme !== theme) {
   const sHost = this.root.querySelector('.mm-surface-host');
   if (sHost) sHost.innerHTML = renderThemeBackdrop(theme);
   this._lastSurfaceTheme = theme;
  }
  const wmHtml = renderWatermarkMarkup(this.doc.watermark);
  if (this.wmEl) {
   this.wmEl.hidden = !wmHtml;
   this.wmEl.innerHTML = wmHtml;
  }

  const count = Math.max(0, Object.keys(this.doc.nodes).length - 1);
  const compact = this.mode === 'card';
  const curNode = this.doc.nodes[this.selected] ?? this.doc.nodes[this.doc.rootId];
  const layoutMode = this.doc.layoutMode || 'radial';
  const detailMode = this.localDetailMode || this.doc.detailMode || 'compact';
  const hasOffsets = Object.values(this.doc.nodes).some(n => n.dx || n.dy);

  this.barEl.innerHTML = buildMindmapBarHtml({
   doc: this.doc,
   perms: this.perms,
   saveState: this.saveState,
   history: this.history,
   compact,
   isAdmin: this.isAdmin,
   canEdit: this.canEdit,
   layoutMode,
   detailMode,
   curNode,
   theme,
   themeDef,
   themePalette,
   recolorBranch: this.recolorBranch,
   palettePopOpen: this.palettePopOpen,
   themePopOpen: this.themePopOpen,
   hasOffsets
  });
  this.updateTimerChip();
  wireMindmapBarAndCanvas(this, curNode);

  if (this.editingId) return;
  const effectiveDoc = detailMode !== this.doc.detailMode ? {...this.doc, detailMode} : this.doc;
  const layout = layoutMindmap(effectiveDoc);
  this._lastLayout = layout;
  const roomCtx = this.getRoomContextValue();
  this.canvasEl.innerHTML = buildMindmapStageHtml({
   doc: this.doc,
   layout,
   layoutMode,
   detailMode,
   selected: this.selected,
   selectedIds: this.selectedIds,
   canEdit: this.canEdit,
   roomCtx,
   catalog: this._graphCatalog,
   graphResolved: this.graphResolved,
   getWidgetState: id => this.getWidgetStateValue(id),
   getRoomTimer: id => this.getRoomTimerValue(id),
   renderNodeText: text => this.renderMindmapNodeText(text)
  });

  if (!this.centeredOnce) {
   this.centeredOnce = true;
   requestAnimationFrame(() => this.fitStage(layout));
  } else this.applyStageTransform();

  this.zoomBarEl.innerHTML = buildMindmapZoomHtml(this.view.scale);
  /** @type {HTMLElement} */ (this.zoomBarEl).onclick = e => {
   const tgt = e.target instanceof Element ? e.target : null;
   const z = /** @type {HTMLElement | null} */ (tgt?.closest('[data-mm-z]'))?.dataset.mmZ;
   if (!z) return;
   if (z === 'center') return this.fitStage(layout, true);
   this.view.scale = Math.max(0.25, Math.min(2.2, this.view.scale + Number(z)));
   this.applyStageTransform();
  };

  this.footEl.innerHTML = `<span>${count} grenar · Layout: ${esc(LAYOUT_LABELS[layoutMode])}</span><span>Pilar = navigera · Enter/klick = redigera · Tab = undergren · Dubbelklick = centrera</span>`;
  syncIdleFooter(this.footEl, this, 'mindmap', {inlineSlot: true});
  this.renderPalettePopover(themePalette, curNode, themeDef);
  updateMindmapSubtreeHover(this);
  this.renderBulkBar();
  this.applySearchState();
  if (this._searchCtrl?.isOpen()) this._searchCtrl.refreshPeople();
  this.renderModal();
  if (this.root) {
   if (!this._liveTicker) {
    this._liveTicker = attachLiveTokenTicker(this.root, {getWidgetState: id => this.getWidgetStateValue(id), getRoomTimer: id => this.getRoomTimerValue(id)});
   } else this._liveTicker.refresh();
  }
 }

 renderPalettePopover(themePalette, curNode, themeDef) {
  const pop = /** @type {HTMLElement | null} */ (this.palettePopEl);
  if (!pop) return;
  if (!this.palettePopOpen || !this.canEdit) {
   pop.hidden = true;
   pop.innerHTML = '';
   return;
  }
  pop.hidden = false;
  pop.innerHTML = buildMindmapPalettePopoverHtml(themePalette, curNode, themeDef, this.recolorBranch);
  const trigger = this.barEl?.querySelector('[data-mm-act="palette-pop"]');
  if (trigger) {
   const tr = trigger.getBoundingClientRect();
   const pr = pop.getBoundingClientRect();
   const vw = globalThis.innerWidth || 1024;
   const vh = globalThis.innerHeight || 768;
   const pw = pr.width || 168;
   const ph = pr.height || 120;
   pop.style.left = `${Math.round(Math.max(8, Math.min(vw - pw - 8, tr.left)))}px`;
   pop.style.top = `${tr.bottom + ph + 12 <= vh ? Math.round(tr.bottom + 6) : Math.round(Math.max(8, tr.top - ph - 6))}px`;
  }
  pop.onclick = e => {
   e.stopPropagation();
   const tgt = e.target instanceof Element ? e.target : null;
   const color = /** @type {HTMLElement | null} */ (tgt?.closest('[data-mm-color]'))?.dataset.mmColor;
   if (color && curNode) {
    this.palettePopOpen = false;
    return void this.op({type: 'node.update', id: curNode.id, color, recolorSubtree: this.recolorBranch});
   }
   if (tgt?.closest('[data-mm-branch-color]')) {
    this.recolorBranch = !this.recolorBranch;
    this.renderPalettePopover(themePalette, curNode, themeDef);
   }
  };
 }
}

defineCustomElementOnce('emergens-mindmap', EmergensMindmap);
