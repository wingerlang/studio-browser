// Webbkomponent <emergens-source>: Apple-stilrent källflöde med progressiv kurering,
// bilagefacets, signalkurering, vyer (Kort, Galleri, Tabell, Träd), lokal mappsynk och Blob Store.

import {isEventInsideSuiteModal} from '../../suite/commandPalette.mjs';
import {COMMAND_COLLECT_EVENT} from '../../suite/commands.mjs';
import {createDocumentBarController} from '../../suite/docBar.mjs';
import {syncIdleFooter} from '../../suite/docStats.mjs';
import {attachPointerMotionGuard} from '../../suite/hoverIntent.mjs';
import {attachToolStyles} from '../../suite/styleLoader.mjs';
import {attachUniversalTextFormatShortcuts} from '../../suite/textFormat.mjs';
import {ConceptToolElement, defineCustomElementOnce} from '../../suite/toolElementBase.mjs';
import {
 applyStudioTheme,
 bindHistoryShortcuts,
 createHistoryStack,
 getStudioTheme,
 normalizeStudioThemeId,
 renderSurfaceBackdrop
} from '../../suite/tokens.mjs';
import {applySourceOp, createSourceState} from '../model.mjs';
import {
 connectSourceRealtime,
 handleSourceCommandCollect,
 loadLocalDocs,
 loadLocalStars,
 loadSourceCatalog,
 mergeSourceCatalogWithLocal,
 saveLocalDoc,
 wireSourceHubEvents
} from './sourceController.mjs';
import {wireSourceEvents} from './sourceActionsController.mjs';
import {buildSourceAuthHeaders, sendSourceItemsToTarget, uploadSingleMediaFile} from './sourceMediaController.mjs';
import {renderInspectorNode, renderKindFieldsNode, renderSourceHubNode, renderSourceModalNode} from './sourceModalRenderer.mjs';
import {renderKindVisualNode, renderKpiSummaryBarNode, renderSourceWorkspaceNodes} from './sourceRenderer.mjs';

export class EmergensSource extends ConceptToolElement {
 constructor() {
  super({shadowMode: 'open'});
  this.doc = null;
  this.me = null;
  this.rt = null;
  /** @type {Record<string, unknown> | null} */
  this.docAccess = null;
  this.docBar = null;
  this.docBarEl = null;
  this.activeViewId = 'v_all';
  this.curationScope = 'all';
  this.activeCategory = '';
  this.activeKindFilter = '';
  this.layoutOverride = null;
  this.searchQuery = '';
  this.addMenuOpen = false;
  this.rulesOpen = false;
  this.inspectedId = null;
  this.bindingObjectId = null;
  this.pendingAttachObjectId = null;
  this.modalKind = null;
  this.draftKind = 'card';
  this.exportTab = 'html';
  this.selectedIds = new Set();
  this.lastClickedId = null;
  this.statusBanner = '';
  this.catalog = [];
  this.catalogLoading = false;
  this.catalogOnlyStarred = false;
  this.catalogSearch = '';
  this.localStars = loadLocalStars();
  this.history = createHistoryStack(40);
  this._connectRescueTimer = null;
  this._unbindRemoteUndo = null;
  this._onKeyDown = e => {
   if (isEventInsideSuiteModal(e)) return;
   if (e.key === 'Escape') {
    if (this.modalKind) {
     this.modalKind = null;
     this.bindingObjectId = null;
     this.render();
    } else if (this.inspectedId) {
     this.inspectedId = null;
     this.render();
    } else if (this.addMenuOpen) {
     this.addMenuOpen = false;
     this.render();
    }
   }
  };
  this._onDocClick = () => {
   if (this.addMenuOpen) {
    this.addMenuOpen = false;
    this.render();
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
  return this.resolveHostApiBase(this.server);
 }

 get roomId() {
  return this.resolveRoomAttribute(['room']);
 }

 get isAdmin() {
  return this.me?.role === 'admin';
 }

 get canMutate() {
  if (!this.me) return false;
  if (this.me.role === 'admin' || this.me.role === 'editor') return true;
  return this.me.role === 'member' && !String(this.me.id || '').startsWith('g:');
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
  applyStudioTheme(this, normalized);
  if (this.shell) applyStudioTheme(this.shell, normalized);
  if (this.docBarEl) applyStudioTheme(this.docBarEl, normalized);
  this.dispatchEvent(new CustomEvent('studio-theme-change', {bubbles: true, composed: true, detail: {theme: normalized}}));
  this.render();
 }

 isStandaloneApp() {
  return this.hasAttribute('standalone') || Boolean(document.querySelector('meta[name=emergens-base]'));
 }

 connectedCallback() {
  this.runLifecycleCleanups();
  const signal = this.createLifecycleAbortSignal();

  if (!this.shell) {
   this.shell = document.createElement('div');
   this.shell.className = 'src-root';
   this.root.append(this.shell);
   attachToolStyles(this.root, {
    hrefs: [new URL('../../suite/suite.css', import.meta.url).href, new URL('./source.css', import.meta.url).href],
    revealEl: this.shell
   });
  }
  this.ensureLiveRegion();

  this.trackCleanup(bindHistoryShortcuts(globalThis, {onUndo: () => this.undo(), onRedo: () => this.redo()}));
  this.addEventListener(COMMAND_COLLECT_EVENT, e => handleSourceCommandCollect(this, e), {signal});
  this.trackCleanup(attachUniversalTextFormatShortcuts(this.root, {shouldIgnore: isEventInsideSuiteModal}));
  this.trackCleanup(attachPointerMotionGuard(this.shell));
  globalThis.addEventListener('click', this._onDocClick, {signal});
  globalThis.addEventListener('keydown', this._onKeyDown, {signal});
  this.trackCleanup(() => {
   clearTimeout(this._connectRescueTimer);
   this._connectRescueTimer = null;
   this.docBar?.destroy?.();
   this.docBar = null;
   this.rt?.close?.();
   this.rt = null;
  });

  void loadSourceCatalog(this);
  if (this.roomId) this.connect();
  else this.render();
 }

 disconnectedCallback() {
  this.runLifecycleCleanups();
 }

 attributeChangedCallback(name, oldVal, newVal) {
  if (name === 'room') {
   if (oldVal !== newVal && this.isConnected) {
    clearTimeout(this._connectRescueTimer);
    this._connectRescueTimer = null;
    this.doc = null;
    this.docBar?.destroy?.();
    this.docBar = null;
    if (newVal) this.connect();
    else {
     this.rt?.close?.();
     this.rt = null;
     void loadSourceCatalog(this);
     this.render();
    }
   }
  } else {
   if (name === 'theme') {
    this.localTheme = newVal === null ? null : normalizeStudioThemeId(newVal);
    const t = this.activeThemeId();
    applyStudioTheme([this, this.shell, this.docBarEl], t);
   }
   this.render();
  }
 }

 isSourceStarred(src) {
  return Boolean(src?.starred || this.localStars.has(src?.id));
 }

 emitSourceUpdated() {
  if (!this.doc || !this.roomId) return;
  this.dispatchEvent(
   new CustomEvent('studio-source-updated', {
    bubbles: true,
    composed: true,
    detail: {sourceTool: 'source', sourceRoomId: this.roomId, roomId: this.roomId, tool: 'source', doc: this.doc}
   })
  );
 }

 openSourceRoom(sourceId) {
  if (!sourceId) return;
  if (!this.hasAttribute('in-studio') && this.isStandaloneApp() && globalThis.history?.pushState) {
   const base = /** @type {HTMLMetaElement | null} */ (document.querySelector('meta[name=emergens-base]'))?.content ?? '';
   globalThis.history.pushState(null, '', `${base}/src/${sourceId}`);
  }
  this.dispatchEvent(new CustomEvent('source-navigate', {bubbles: true, composed: true, detail: {roomId: sourceId, hub: false}}));
  this.setAttribute('room', sourceId);
 }

 openSourceHub() {
  if (!this.hasAttribute('in-studio') && this.isStandaloneApp() && globalThis.history?.pushState) {
   const base = /** @type {HTMLMetaElement | null} */ (document.querySelector('meta[name=emergens-base]'))?.content ?? '';
   globalThis.history.pushState(null, '', `${base}/sources`);
  }
  this.dispatchEvent(new CustomEvent('source-navigate', {bubbles: true, composed: true, detail: {roomId: '', hub: true}}));
  this.removeAttribute('room');
 }

 initLocalDoc(targetRoomId = this.roomId) {
  clearTimeout(this._connectRescueTimer);
  this._connectRescueTimer = null;
  this.rt?.close?.();
  this.rt = null;
  this._unbindRemoteUndo?.();
  this._unbindRemoteUndo = null;
  const id = targetRoomId || 'src_local';
  const existing = loadLocalDocs()[id];
  const doc = existing || createSourceState({id, title: this.getAttribute('title') || 'Concept | Source', template: this.getAttribute('template') || 'blank'});
  saveLocalDoc(doc);
  this.me = {id: 'local', name: this.getAttribute('name') || 'Jag', role: 'admin'};
  this.doc = doc;
  this.activeViewId = doc.activeViewId || 'v_all';
  this.catalog = mergeSourceCatalogWithLocal(
   this,
   this.catalog.filter(c => !c.local)
  );
  this.emitSourceUpdated();
  this.render();
 }

 connect() {
  connectSourceRealtime(this);
 }

 async op(payload) {
  if (!this.doc) return null;
  if (this.rt) return this.rt.op(payload);
  const res = applySourceOp(this.doc, payload, this.me || {id: 'local', role: 'admin'});
  if (res.ok) {
   this.doc = res.state;
   saveLocalDoc(this.doc);
   this.catalog = mergeSourceCatalogWithLocal(
    this,
    this.catalog.filter(c => !c.local)
   );
   this.emitSourceUpdated();
   this.render();
  }
  return res;
 }

 async saveNow() {
  await this.rt?.flushNow?.();
  if (this.doc && String(this.roomId || '').startsWith('src_loc_')) saveLocalDoc(this.doc);
  this.statusBanner = 'Sparat ✓';
  this.announceLive(this.statusBanner);
  this.render();
  setTimeout(() => {
   if (this.statusBanner === 'Sparat ✓') {
    this.statusBanner = '';
    this.render();
   }
  }, 2000);
 }

 async undo() {
  await this.history.undo();
 }

 async redo() {
  await this.history.redo();
 }

 authHeaders(extra = {}) {
  return buildSourceAuthHeaders(this, extra);
 }

 uploadSingleMediaFile(file) {
  return uploadSingleMediaFile(this, file);
 }

 sendToTarget(targetTool = null, items = []) {
  sendSourceItemsToTarget(this, targetTool, items);
 }

 renderKindFields(kind, obj = null) {
  return renderKindFieldsNode(document, kind, obj, {canMutate: this.canMutate});
 }

 renderKindVisual(o, mode) {
  return renderKindVisualNode(document, o, mode, {canMutate: this.canMutate});
 }

 renderKpiSummaryBar(items) {
  return renderKpiSummaryBarNode(document, items);
 }

 renderInspector(categories = [], allObjects = []) {
  return renderInspectorNode(document, this, categories, allObjects);
 }

 ensureSurfaceHost(surfaceId = 'nebula') {
  const host = document.createElement('div');
  host.innerHTML = renderSurfaceBackdrop(surfaceId);
  return host.firstElementChild || host;
 }

 renderHub() {
  const themeId = this.activeThemeId();
  applyStudioTheme(this, themeId);
  if (this.shell) applyStudioTheme(this.shell, themeId);
  const surface = this.getAttribute('surface') || getStudioTheme(themeId).surface || 'nebula';
  const nodes = [this.ensureSurfaceHost(surface), renderSourceHubNode(document, this)];
  const modal = renderSourceModalNode(document, this, []);
  if (modal) nodes.push(modal);
  this.shell.replaceChildren(...nodes);
  wireSourceHubEvents(this);
 }

 render() {
  if (!this.shell) return;
  const themeId = this.activeThemeId();
  applyStudioTheme(this, themeId);
  applyStudioTheme(this.shell, themeId);
  if (this.docBarEl) applyStudioTheme(this.docBarEl, themeId);
  const inStudio = this.hasAttribute('in-studio');
  if (!this.roomId) {
   this.renderHub();
   return;
  }
  if (!this.doc) {
   const empty = document.createElement('div');
   empty.className = 'src-empty';
   const title = document.createElement('strong');
   title.textContent = 'Ansluter till Concept | Source…';
   const sub = document.createElement('p');
   sub.textContent = 'Ingen Concept-server krävs för lokal användning.';
   const btns = document.createElement('div');
   btns.style.cssText = 'display:flex;gap:8px;justify-content:center;flex-wrap:wrap';
   const localBtn = document.createElement('button');
   localBtn.type = 'button';
   localBtn.className = 'src-btn primary';
   localBtn.setAttribute('data-src-local-fallback', '');
   localBtn.textContent = 'Fortsätt lokalt';
   localBtn.addEventListener('click', () => this.initLocalDoc(this.roomId));
   const hubBtn = document.createElement('button');
   hubBtn.type = 'button';
   hubBtn.className = 'src-btn';
   hubBtn.setAttribute('data-hub-home', '');
   hubBtn.textContent = 'Visa alla källor';
   hubBtn.addEventListener('click', () => this.openSourceHub());
   btns.append(localBtn, hubBtn);
   empty.append(title, sub, btns);
   this.shell.replaceChildren(this.ensureSurfaceHost('nebula'), empty);
   return;
  }

  if (!this.docBarEl) this.docBarEl = document.createElement('div');
  const rendered = renderSourceWorkspaceNodes(document, this);
  const surface = this.getAttribute('surface') || this.doc.surface || getStudioTheme(themeId).surface || 'nebula';
  const children = [this.ensureSurfaceHost(surface)];
  if (!inStudio) children.push(this.docBarEl);
  children.push(rendered.main);
  if (rendered.bulkDock) children.push(rendered.bulkDock);
  if (rendered.modal) children.push(rendered.modal);
  this.shell.replaceChildren(...children);

  if (!this.docBar) {
   this.docBar = createDocumentBarController({
    mountEl: inStudio ? null : this.docBarEl,
    hostEl: this,
    popoverHostEl: this.shell,
    tool: 'source',
    getServer: () => this.server,
    getRoomId: () => this.roomId,
    getTitle: () => this.doc?.title || 'Concept | Source',
    getAccess: () => this.docAccess,
    isAdmin: () => this.isAdmin,
    canRename: () => this.canMutate,
    getAdminKey: () => this.getAttribute('admin-key') || localStorage.getItem(`emergens.board.admin.${this.roomId}`) || '',
    getTicket: () => this.getAttribute('ticket') || '',
    onRename: title => this.op({type: 'source.title', title}),
    onAccessChanged: acc => {
     this.docAccess = /** @type {Record<string, unknown> | null} */ (acc);
     this.docBar?.sync();
    },
    onExport: () => {
     this.modalKind = 'export';
     this.render();
    }
   });
  }
  if (!inStudio) this.docBar.sync();

  wireSourceEvents(this, rendered.items);
  if (this.doc) syncIdleFooter(this.shell, this, 'source');
 }
}

defineCustomElementOnce('emergens-source', EmergensSource);
