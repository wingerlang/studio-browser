// Webbkomponent <emergens-source>: Apple-stilrent källflöde med progressiv kurering,
// vyer (Kort, Galleri, Tabell, Träd), lokal mappsynk (File System Access API) och Blob Store.

import {sanitizeImageUrl, sanitizeUrl} from '../../core/sanitize.mjs';
import {connectRealtime} from '../../realtime/client.mjs';
import {isEventInsideSuiteModal} from '../../suite/commandPalette.mjs';
import {COMMAND_COLLECT_EVENT} from '../../suite/commands.mjs';
import {createDocumentBarController} from '../../suite/docBar.mjs';
import {syncIdleFooter} from '../../suite/docStats.mjs';
import {openMediaViewer} from '../../suite/mediaViewer.mjs';
import {openShareQrModal, resolveShareInfo} from '../../suite/share.mjs';
import {attachToolStyles} from '../../suite/styleLoader.mjs';
import {attachPointerMotionGuard} from '../../suite/hoverIntent.mjs';
import {attachUniversalTextFormatShortcuts} from '../../suite/textFormat.mjs';
import {
 applyStudioTheme,
 bindHistoryShortcuts,
 bindRemoteBatchUndo,
 createHistoryStack,
 escHtml,
 normalizeStudioThemeId,
 renderBulkBarHtml,
 renderSurfaceBackdrop,
 toggleSelection
} from '../../suite/tokens.mjs';
import {applySourceOp, applySourcePatch, createSourceState, evaluateSourceView, SOURCE_VIEW_MODES} from '../model.mjs';
import {sourceToCsv, sourceToHtml, sourceToMarkdown} from '../report.mjs';

const VIEW_MODE_LABELS = {
 cards: 'Kort',
 gallery: 'Galleri',
 table: 'Tabell',
 tree: 'Träd'
};

const KIND_LABELS = {
 photo: 'Foto',
 card: 'Kort',
 event: 'Event',
 kpi: 'KPI',
 person: 'Person',
 note: 'Anteckning',
 file: 'Fil',
 'org-node': 'Org'
};

const KIND_ICONS = {
 photo: '🖼',
 card: '🗂',
 event: '📅',
 kpi: '📊',
 person: '👤',
 note: '📝',
 file: '📎',
 'org-node': '🏢'
};

const QUICK_FILTER_KINDS = ['photo', 'kpi', 'event', 'person', 'card', 'note', 'file', 'org-node'];
const INLINE_FALLBACK_MAX_BYTES = 350_000;

function readFileAsDataUrl(file) {
 return new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(String(reader.result || ''));
  reader.onerror = () => reject(reader.error || new Error('Kunde inte läsa filen.'));
  reader.readAsDataURL(file);
 });
}

function readCsrfHeaders() {
 const h = {'X-Requested-With': 'XMLHttpRequest'};
 if (typeof document !== 'undefined') {
  const metaToken = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content');
  if (metaToken) h['X-CSRF-TOKEN'] = metaToken;
  const xsrfMatch = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]+)/);
  if (xsrfMatch) {
   try {
    h['X-XSRF-TOKEN'] = decodeURIComponent(xsrfMatch[1]);
   } catch {
    // Ignorera ogiltig cookie-kodning
   }
  }
 }
 return h;
}

function formatKpiLine(o) {
 const f = o.fields || {};
 const val = f.value !== undefined && f.value !== '' ? `${f.value}${f.unit ? ` ${f.unit}` : ''}` : '';
 const meta = [f.target !== undefined && f.target !== '' ? `Mål: ${f.target}${f.unit ? ` ${f.unit}` : ''}` : '', f.trend, f.period].filter(Boolean).join(' · ');
 return [val, meta].filter(Boolean).join(' · ');
}

function buildObjectDetailLines(o) {
 const f = o.fields || {};
 const lines = [];
 if (o.kind === 'kpi') {
  const kpi = formatKpiLine(o);
  if (kpi) lines.push(kpi);
 } else if (o.kind === 'event') {
  const evt = [f.date && `📅 ${f.date}`, f.location && `📍 ${f.location}`, f.owner && `👤 ${f.owner}`].filter(Boolean).join(' · ');
  if (evt) lines.push(evt);
 } else if (o.kind === 'person') {
  const prs = [f.role, f.office, f.team, f.email].filter(Boolean).join(' · ');
  if (prs) lines.push(prs);
 }
 if (o.summary) lines.push(o.summary);
 if (o.body) lines.push(o.body);
 if (o.category && !lines.length) lines.push(o.category);
 return lines;
}

function formatObjectMarkdown(o) {
 const f = o.fields || {};
 const lines = [`## ${o.title || 'Namnlöst objekt'}`];
 const meta = [KIND_LABELS[o.kind] || o.kind, o.category, o.status, o.visibility].filter(Boolean).join(' · ');
 if (meta) lines.push(`_${meta}_`);
 if (o.kind === 'kpi') {
  const kpi = formatKpiLine(o);
  if (kpi) lines.push(`**${kpi}**`);
 } else if (o.kind === 'event') {
  const evt = [f.date && `Datum: ${f.date}`, f.location && `Plats: ${f.location}`, f.owner && `Ansvarig: ${f.owner}`].filter(Boolean).join(' · ');
  if (evt) lines.push(evt);
 } else if (o.kind === 'person') {
  const prs = [f.role, f.office, f.email].filter(Boolean).join(' · ');
  if (prs) lines.push(prs);
 }
 if (o.summary) lines.push('', o.summary);
 if (o.body) lines.push('', o.body);
 if (o.media?.[0]?.url) lines.push('', `![${o.title || 'Bilaga'}](${o.media[0].url})`);
 return lines.join('\n');
}

function slugifyFilename(name) {
 return (
  String(name || 'concept-source')
   .toLowerCase()
   .replace(/[^a-z0-9]+/g, '-')
   .replace(/^-+|-+$/g, '') || 'concept-source'
 );
}

const IMAGE_EXT_RE = /\.(png|jpe?g|webp|gif|svg)$/i;
const TEXT_EXT_RE = /\.(md|txt|json)$/i;
const LOCAL_STARS_KEY = 'emergens.source.stars';
const LOCAL_DOCS_KEY = 'emergens.source.local.docs.v1';

function loadLocalStars() {
 try {
  const arr = JSON.parse(localStorage.getItem(LOCAL_STARS_KEY) || '[]');
  return new Set(Array.isArray(arr) ? arr : []);
 } catch {
  return new Set();
 }
}

function saveLocalStars(set) {
 try {
  localStorage.setItem(LOCAL_STARS_KEY, JSON.stringify([...set]));
 } catch {
  // Ignorera lagringsfel
 }
}

function loadLocalDocs() {
 try {
  const raw = JSON.parse(localStorage.getItem(LOCAL_DOCS_KEY) || '{}');
  return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
 } catch {
  return {};
 }
}

function saveLocalDocs(map) {
 try {
  const entries = Object.entries(map || {}).slice(-40);
  localStorage.setItem(LOCAL_DOCS_KEY, JSON.stringify(Object.fromEntries(entries)));
 } catch {
  // Ignorera lagringsfel
 }
}

function saveLocalDoc(doc) {
 if (!doc?.id) return;
 const map = loadLocalDocs();
 map[doc.id] = {...doc, updatedAt: Date.now()};
 saveLocalDocs(map);
}

function localCatalogEntries() {
 return Object.values(loadLocalDocs()).map(d => ({
  id: d.id,
  title: d.title || 'Concept | Source',
  objectCount: Object.keys(d.objects || {}).length,
  views: Array.isArray(d.views) ? d.views : [],
  starred: Boolean(d.starred),
  updatedAt: d.updatedAt || d.createdAt || Date.now(),
  access: {mode: 'private'},
  local: true
 }));
}

export class EmergensSource extends HTMLElement {
 constructor() {
  super();
  this.root = this.attachShadow({mode: 'open'});
  this.doc = null;
  this.me = null;
  this.rt = null;
  this.docAccess = null;
  this.docBar = null;
  this.docBarEl = null;
  this.activeViewId = 'v_all';
  this.activeCategory = '';
  this.activeKindFilter = '';
  this.layoutOverride = null;
  this.searchQuery = '';
  this.addMenuOpen = false;
  this.rulesOpen = false;
  this.inspectedId = null;
  this.pendingAttachObjectId = null;
  this.modalKind = null; // null | 'new-card' | 'ingest' | 'new-view' | 'new-rule' | 'export' | 'new-source'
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
  this._unbindShortcuts = null;
  this._unbindRemoteUndo = null;
  this._onKeyDown = e => {
   if (isEventInsideSuiteModal(e)) return;
   if (e.key === 'Escape') {
    if (this.modalKind) {
     this.modalKind = null;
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

 get roomId() {
  return this.getAttribute('room') || '';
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
   return normalizeStudioThemeId(this.getAttribute('theme') || this.doc?.theme || 'space');
  }
  return normalizeStudioThemeId(this.doc?.theme || this.getAttribute('theme') || 'space');
 }

 isStandaloneApp() {
  return this.hasAttribute('standalone') || Boolean(document.querySelector('meta[name=emergens-base]'));
 }

 connectedCallback() {
  if (!this.shell) {
   this.shell = document.createElement('div');
   this.shell.className = 'src-root';
   this.root.append(this.shell);
   attachToolStyles(this.root, {
    hrefs: [new URL('../../suite/suite.css', import.meta.url).href, new URL('./source.css', import.meta.url).href],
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
  this._unbindShortcuts = bindHistoryShortcuts(globalThis, {
   onUndo: () => this.undo(),
   onRedo: () => this.redo()
  });
  this._onCommandCollect = e => this.handleCommandCollect(e);
  this.addEventListener(COMMAND_COLLECT_EVENT, this._onCommandCollect);
  this._detachTextFormat = attachUniversalTextFormatShortcuts(this.root, {shouldIgnore: isEventInsideSuiteModal});
  this._detachMotionGuard?.();
  this._detachMotionGuard = attachPointerMotionGuard(this.shell);
  globalThis.addEventListener('click', this._onDocClick);
  globalThis.addEventListener('keydown', this._onKeyDown);
  void this.loadCatalog();
  if (this.roomId) this.connect();
  else this.render();
 }

 disconnectedCallback() {
  clearTimeout(this._connectRescueTimer);
  this._connectRescueTimer = null;
  this._unbindShortcuts?.();
  this._unbindRemoteUndo?.();
  this._detachTextFormat?.();
  this._detachTextFormat = null;
  this._detachMotionGuard?.();
  this._detachMotionGuard = null;
  globalThis.removeEventListener('click', this._onDocClick);
  globalThis.removeEventListener('keydown', this._onKeyDown);
  this.removeEventListener(COMMAND_COLLECT_EVENT, this._onCommandCollect);
  this.docBar?.destroy?.();
  this.rt?.close?.();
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
     void this.loadCatalog();
     this.render();
    }
   }
  } else {
   if (name === 'theme' && this.shell) {
    applyStudioTheme(this.shell, this.activeThemeId());
   }
   this.render();
  }
 }

 isSourceStarred(src) {
  return Boolean(src?.starred || this.localStars.has(src?.id));
 }

 mergeCatalogWithLocal(serverList = []) {
  const byId = new Map();
  for (const localEntry of localCatalogEntries()) {
   byId.set(localEntry.id, localEntry);
  }
  for (const srvEntry of serverList) {
   if (!srvEntry?.id) continue;
   const localEntry = byId.get(srvEntry.id);
   byId.set(srvEntry.id, {
    ...srvEntry,
    starred: Boolean(srvEntry.starred || localEntry?.starred || this.localStars.has(srvEntry.id))
   });
  }
  return [...byId.values()];
 }

 async loadCatalog() {
  this.catalogLoading = true;
  let serverList = [];
  try {
   if (this.getAttribute('server') !== 'local') {
    const res = await fetch(`${this.server}/api/sources`, {
     headers: this.authHeaders(),
     credentials: 'same-origin'
    });
    if (res.ok) {
     const list = await res.json().catch(() => []);
     if (Array.isArray(list)) serverList = list;
    }
   }
  } catch {
   // Ignorera nätverksfel – lokala källor visas fortfarande
  } finally {
   this.catalog = this.mergeCatalogWithLocal(serverList);
   this.catalogLoading = false;
   this.render();
  }
 }

 emitSourceUpdated() {
  if (!this.doc || !this.roomId) return;
  this.dispatchEvent(
   new CustomEvent('studio-source-updated', {
    bubbles: true,
    composed: true,
    detail: {
     sourceTool: 'source',
     sourceRoomId: this.roomId,
     roomId: this.roomId,
     tool: 'source',
     doc: this.doc
    }
   })
  );
 }

 async toggleSourceStar(sourceId) {
  if (!sourceId) return;
  const entry = this.catalog.find(c => c.id === sourceId);
  const currentlyStarred = entry ? this.isSourceStarred(entry) : this.doc?.id === sourceId ? Boolean(this.doc.starred) : this.localStars.has(sourceId);
  const nextStarred = !currentlyStarred;
  if (nextStarred) this.localStars.add(sourceId);
  else this.localStars.delete(sourceId);
  saveLocalStars(this.localStars);
  if (entry) entry.starred = nextStarred;
  const localMap = loadLocalDocs();
  if (localMap[sourceId]) {
   localMap[sourceId].starred = nextStarred;
   saveLocalDocs(localMap);
  }
  if (this.doc && this.roomId === sourceId) {
   await this.op({type: 'source.star', starred: nextStarred});
  } else {
   try {
    if (this.getAttribute('server') !== 'local' && !sourceId.startsWith('src_loc_')) {
     await fetch(`${this.server}/api/sources/${encodeURIComponent(sourceId)}/star`, {
      method: 'POST',
      headers: this.authHeaders({'content-type': 'application/json'}),
      credentials: 'same-origin',
      body: JSON.stringify({starred: nextStarred})
     });
    }
   } catch {
    // Behåll lokal stjärna
   }
   this.render();
  }
 }

 openSourceRoom(sourceId) {
  if (!sourceId) return;
  if (!this.hasAttribute('in-studio') && this.isStandaloneApp() && globalThis.history?.pushState) {
   const base = document.querySelector('meta[name=emergens-base]')?.content ?? '';
   globalThis.history.pushState(null, '', `${base}/src/${sourceId}`);
  }
  this.dispatchEvent(new CustomEvent('source-navigate', {bubbles: true, composed: true, detail: {roomId: sourceId, hub: false}}));
  this.setAttribute('room', sourceId);
 }

 openSourceHub() {
  if (!this.hasAttribute('in-studio') && this.isStandaloneApp() && globalThis.history?.pushState) {
   const base = document.querySelector('meta[name=emergens-base]')?.content ?? '';
   globalThis.history.pushState(null, '', `${base}/sources`);
  }
  this.dispatchEvent(new CustomEvent('source-navigate', {bubbles: true, composed: true, detail: {roomId: '', hub: true}}));
  this.removeAttribute('room');
 }

 createLocalSourceDoc({title = 'Concept | Source', template = 'blank'} = {}) {
  const id = `src_loc_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const doc = createSourceState({
   id,
   title: String(title || '').trim() || 'Concept | Source',
   template
  });
  saveLocalDoc(doc);
  this.modalKind = null;
  this.statusBanner = 'Skapade lokal källa (sparas i webbläsaren).';
  this.catalog = this.mergeCatalogWithLocal(this.catalog.filter(c => !c.local));
  this.openSourceRoom(doc.id);
 }

 async createNewSource({title = 'Ny källa', template = 'blank'} = {}) {
  const cleanTitle = String(title || '').trim() || 'Concept | Source';
  if (this.getAttribute('server') === 'local') {
   this.createLocalSourceDoc({title: cleanTitle, template});
   return;
  }
  try {
   const res = await fetch(`${this.server}/api/sources`, {
    method: 'POST',
    headers: this.authHeaders({'content-type': 'application/json'}),
    credentials: 'same-origin',
    body: JSON.stringify({title: cleanTitle, template})
   });
   const data = await res.json().catch(() => ({}));
   if (!res.ok || !data?.id) {
    this.createLocalSourceDoc({title: cleanTitle, template});
    return;
   }
   if (data.adminKey) localStorage.setItem(`emergens.board.admin.${data.id}`, data.adminKey);
   this.modalKind = null;
   await this.loadCatalog();
   this.openSourceRoom(data.id);
  } catch {
   this.createLocalSourceDoc({title: cleanTitle, template});
  }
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
  const doc =
   existing ||
   createSourceState({
    id,
    title: this.getAttribute('title') || 'Concept | Source',
    template: this.getAttribute('template') || 'blank'
   });
  saveLocalDoc(doc);
  this.me = {id: 'local', name: this.getAttribute('name') || 'Jag', role: 'admin'};
  this.doc = doc;
  this.activeViewId = doc.activeViewId || 'v_all';
  this.catalog = this.mergeCatalogWithLocal(this.catalog.filter(c => !c.local));
  this.emitSourceUpdated();
  this.render();
 }

 connect() {
  clearTimeout(this._connectRescueTimer);
  this._connectRescueTimer = null;
  this.rt?.close?.();
  this._unbindRemoteUndo?.();
  if (!this.roomId) return this.render();
  if (this.roomId.startsWith('src_loc_') || this.getAttribute('server') === 'local') {
   this.initLocalDoc(this.roomId);
   return;
  }
  const wsBase = this.server.replace(/^http/, 'ws');
  const ticket = this.getAttribute('ticket') || undefined;
  const adminKey = this.getAttribute('admin-key') || localStorage.getItem(`emergens.board.admin.${this.roomId}`) || undefined;
  const name = this.getAttribute('name') || localStorage.getItem('emergens.board.name') || 'Deltagare';
  const scheduleRescue = (ms = 900) => {
   if (this.doc || this._connectRescueTimer) return;
   this._connectRescueTimer = setTimeout(() => {
    this._connectRescueTimer = null;
    if (!this.doc && this.isConnected) this.initLocalDoc(this.roomId);
   }, ms);
  };
  let rt;
  try {
   rt = connectRealtime({
    url: `${wsBase}/ws`,
    room: this.roomId,
    hello: {ticket, adminKey, name},
    reducer: {
     apply: (doc, op, me) => applySourceOp(doc, op, me),
     patch: applySourcePatch
    }
   });
  } catch {
   this.initLocalDoc(this.roomId);
   return;
  }
  this.rt = rt;
  this._unbindRemoteUndo = bindRemoteBatchUndo(rt, this.history);
  rt.on('status', st => {
   if ((st === 'reconnecting' || st === 'error') && !this.doc) scheduleRescue(900);
  });
  scheduleRescue(2500);
  rt.on('welcome', (msg, doc) => {
   clearTimeout(this._connectRescueTimer);
   this._connectRescueTimer = null;
   this.me = rt.me || msg?.you || null;
   this.docAccess = msg?.meta?.access ?? null;
   this.doc = doc;
   this.activeViewId = doc?.activeViewId || 'v_all';
   this.emitSourceUpdated();
   this.render();
  });
  rt.on('doc', doc => {
   this.doc = doc;
   this.emitSourceUpdated();
   this.render();
  });
  rt.on('signal', (kind, data) => {
   if (kind === 'access-changed' && data?.access) {
    this.docAccess = data.access;
    this.docBar?.sync();
   }
  });
 }

 async op(payload) {
  if (!this.doc) return null;
  if (this.rt) return this.rt.op(payload);
  const res = applySourceOp(this.doc, payload, this.me || {id: 'local', role: 'admin'});
  if (res.ok) {
   this.doc = res.state;
   saveLocalDoc(this.doc);
   this.catalog = this.mergeCatalogWithLocal(this.catalog.filter(c => !c.local));
   this.emitSourceUpdated();
   this.render();
  }
  return res;
 }

 async saveNow() {
  await this.rt?.flushNow?.();
  if (this.doc && String(this.roomId || '').startsWith('src_loc_')) {
   saveLocalDoc(this.doc);
  }
  this.statusBanner = 'Sparat ✓';
  this.render();
  setTimeout(() => {
   if (this.statusBanner === 'Sparat ✓') {
    this.statusBanner = '';
    this.render();
   }
  }, 2000);
 }

 handleCommandCollect(e) {
  const collector = e.detail;
  if (!collector) return;
  collector.setCapability('openSearch', () => {
   const inp = this.shell?.querySelector('[data-src-search], [data-hub-search]');
   inp?.focus?.();
  });
  if (!this.doc) return;
  collector.setCapability('openQr', () => {
   const info = resolveShareInfo({
    roomId: this.roomId,
    tool: 'source',
    server: this.server,
    shareUrl: this.getAttribute('share-url') || '',
    code: this.getAttribute('room-code') || ''
   });
   openShareQrModal(this.shell || this.root, {
    title: `Dela & QR · ${this.doc?.title || 'Concept | Source'}`,
    ...info,
    onCopied: () => {
     this.statusBanner = 'Länk kopierad!';
     this.render();
    }
   });
  });
  const allObjs = Object.values(this.doc.objects || {});
  const picked = this.selectedIds?.size ? allObjs.filter(o => this.selectedIds.has(o.id)) : allObjs.filter(o => o.status === 'approved' || o.public);
  const transferPool = picked.length ? picked : allObjs;
  if (transferPool.length) {
   collector.setCapability('sendToTool', targetTool => this.sendToTarget(targetTool, transferPool));
   const subtitle = `${transferPool.length} objekt`;
   for (const t of [
    {tool: 'deck', label: 'Skicka till Deck', aliases: ['deck', 'slides']},
    {tool: 'whiteboard', label: 'Skicka till Board', aliases: ['board', 'whiteboard']},
    {tool: 'notes', label: 'Skicka till Notes', aliases: ['notes']},
    {tool: 'ark', label: 'Skicka till Ark', aliases: ['ark']}
   ]) {
    collector.addMoveAction({
     id: `source-send:${t.tool}`,
     title: t.label,
     subtitle,
     icon: '↗',
     aliases: t.aliases,
     run: () => this.sendToTarget(t.tool, transferPool)
    });
   }
  }
 }

 async undo() {
  await this.history.undo();
 }

 async redo() {
  await this.history.redo();
 }

 authHeaders(extra = {}) {
  const h = {...readCsrfHeaders(), ...extra};
  const adm = this.getAttribute('admin-key') || localStorage.getItem(`emergens.board.admin.${this.roomId}`) || '';
  const tkt = this.getAttribute('ticket') || '';
  if (adm) h['x-admin-key'] = adm;
  if (tkt) h.authorization = `Bearer ${tkt}`;
  return h;
 }

 async uploadSingleMediaFile(file) {
  const mime = file.type || (IMAGE_EXT_RE.test(file.name) ? 'image/png' : 'application/octet-stream');
  if (this.getAttribute('server') !== 'local') {
   try {
    const buf = await file.arrayBuffer();
    const res = await fetch(`${this.server}/api/blobs`, {
     method: 'POST',
     headers: this.authHeaders({
      'content-type': mime,
      'x-filename': encodeURIComponent(file.name)
     }),
     credentials: 'same-origin',
     body: buf
    });
    if (res.ok) {
     const meta = await res.json();
     if (meta?.url) {
      return {
       blobId: meta.blobId || '',
       url: meta.url,
       thumbUrl: meta.thumbUrl || meta.url,
       mime: meta.mime || mime,
       filename: file.name,
       width: meta.width ?? null,
       height: meta.height ?? null
      };
     }
    }
   } catch {
    // Fall tillbaka till lokal inbäddning för mindre bilder
   }
  }
  if (mime.startsWith('image/') && file.size <= INLINE_FALLBACK_MAX_BYTES) {
   try {
    const dataUrl = await readFileAsDataUrl(file);
    return {
     blobId: '',
     url: dataUrl,
     thumbUrl: dataUrl,
     mime,
     filename: file.name,
     width: null,
     height: null
    };
   } catch {
    return null;
   }
  }
  return null;
 }

 async attachFileToObject(objectId, file) {
  if (!objectId || !file || !this.canMutate) return false;
  const mediaItem = await this.uploadSingleMediaFile(file);
  if (!mediaItem) {
   this.statusBanner = 'Kunde inte bifoga filen (kontrollera format eller storlek max 350 kB offline).';
   this.render();
   return false;
  }
  await this.op({
   type: 'source.update',
   id: objectId,
   patch: {media: [mediaItem]}
  });
  this.statusBanner = `Bifogade "${file.name}".`;
  this.render();
  return true;
 }

 async uploadFilesToSource(fileList) {
  const files = [...(fileList || [])];
  if (!files.length || !this.canMutate) return;
  let uploaded = 0;
  const ops = [];
  for (const file of files.slice(0, 50)) {
   const mime = file.type || (IMAGE_EXT_RE.test(file.name) ? 'image/png' : 'text/plain');
   if (mime.startsWith('image/') || file.size > 12_000) {
    const mediaItem = await this.uploadSingleMediaFile(file);
    if (!mediaItem) continue;
    uploaded += 1;
    ops.push({
     kind: mime.startsWith('image/') ? 'photo' : 'file',
     title: file.name.replace(/\.[^.]+$/, ''),
     category: this.activeCategory || '',
     tags: mime.startsWith('image/') ? ['bild'] : ['fil'],
     status: 'approved',
     media: [mediaItem],
     sourceRef: {
      connectorId: 'upload',
      externalId: `upload:${file.name}:${mediaItem.blobId || mediaItem.filename}`
     }
    });
   } else {
    const text = await file.text();
    uploaded += 1;
    ops.push({
     kind: 'note',
     title: file.name.replace(/\.[^.]+$/, ''),
     summary: text.slice(0, 220),
     body: text.slice(0, 4000),
     category: this.activeCategory || '',
     tags: ['fil'],
     status: 'approved',
     sourceRef: {
      connectorId: 'upload',
      externalId: `upload:${file.name}`
     }
    });
   }
  }
  if (ops.length) {
   await this.op({type: 'source.upsertBatch', objects: ops});
   this.statusBanner = `Laddade upp ${uploaded} fil${uploaded === 1 ? '' : 'er'} till Concept | Source.`;
   this.render();
  } else {
   this.statusBanner = 'Ingen fil kunde laddas upp (större bilder kräver uppladdningsendpoint /api/blobs).';
   this.render();
  }
 }

 async syncBrowserDirectory() {
  if (typeof globalThis.showDirectoryPicker !== 'function') {
   this.statusBanner = 'Lokal mapp-väljare stöds inte i denna webbläsare — använd filuppladdning eller "concept source sync".';
   this.render();
   return;
  }
  try {
   const dir = await globalThis.showDirectoryPicker();
   const files = [];
   for await (const [, handle] of dir.entries()) {
    if (handle.kind !== 'file') continue;
    if (!IMAGE_EXT_RE.test(handle.name) && !TEXT_EXT_RE.test(handle.name)) continue;
    files.push(await handle.getFile());
   }
   await this.uploadFilesToSource(files);
   this.statusBanner = `Synkade ${files.length} filer från "${dir.name}".`;
   this.render();
  } catch (err) {
   if (err?.name !== 'AbortError') {
    this.statusBanner = err?.message || 'Kunde inte läsa mappen.';
    this.render();
   }
  }
 }

 sendToTarget(targetTool = null, items = []) {
  if (!items.length) return;
  const rows = [['Titel', 'Typ', 'Värde / Detalj', 'Mål / Info', 'Kategori', 'Status']];
  const transferItems = items.map(o => {
   const f = o.fields || {};
   const imgUrl = o.media?.[0]?.url || '';
   const detailLines = buildObjectDetailLines(o);
   if (o.kind === 'kpi') {
    const valStr = f.value !== undefined && f.value !== '' ? `${f.value}${f.unit ? ` ${f.unit}` : ''}` : o.summary || '';
    const tgtStr = [f.target !== undefined && f.target !== '' ? `Mål: ${f.target}` : '', f.trend, f.period].filter(Boolean).join(' · ');
    rows.push([o.title, 'KPI', valStr, tgtStr, o.category || '', o.status || '']);
    return {
     kind: 'kpi',
     title: o.title,
     value: f.value ?? '',
     unit: f.unit ?? '',
     target: f.target ?? '',
     trend: f.trend ?? '',
     period: f.period ?? '',
     fields: {...f},
     text: detailLines.join(' · '),
     items: detailLines,
     imageUrl: imgUrl,
     sourceTool: 'source',
     sourceRoomId: this.roomId,
     sourceEntityId: o.id,
     sourceLabel: this.doc?.title || 'Concept | Source',
     viewId: this.activeViewId || 'v_approved'
    };
   }
   if (o.kind === 'event') {
    const valStr = [f.date, f.location].filter(Boolean).join(' · ');
    rows.push([o.title, 'Event', valStr, f.owner || o.summary || '', o.category || '', o.status || '']);
    return {
     kind: 'event',
     title: o.title,
     fields: {...f},
     text: detailLines.join('\n'),
     items: detailLines,
     imageUrl: imgUrl,
     sourceTool: 'source',
     sourceRoomId: this.roomId,
     sourceEntityId: o.id,
     sourceLabel: this.doc?.title || 'Concept | Source',
     viewId: this.activeViewId || 'v_approved'
    };
   }
   if (o.kind === 'person') {
    const valStr = [f.role, f.office].filter(Boolean).join(' · ');
    rows.push([o.title, 'Person', valStr, f.email || '', o.category || '', o.status || '']);
    return {
     kind: 'person',
     title: o.title,
     personName: o.title,
     personRole: valStr,
     fields: {...f},
     text: detailLines.join(' · '),
     items: detailLines,
     imageUrl: imgUrl,
     sourceTool: 'source',
     sourceRoomId: this.roomId,
     sourceEntityId: o.id,
     sourceLabel: this.doc?.title || 'Concept | Source',
     viewId: this.activeViewId || 'v_approved'
    };
   }
   rows.push([o.title, KIND_LABELS[o.kind] || o.kind, o.summary || o.body.slice(0, 120), imgUrl, o.category || '', o.status || '']);
   return {
    kind: imgUrl ? 'image' : 'quote',
    title: o.title,
    text: detailLines.join('\n'),
    items: detailLines,
    imageUrl: imgUrl,
    fields: {...f},
    sourceTool: 'source',
    sourceRoomId: this.roomId,
    sourceEntityId: o.id,
    sourceLabel: this.doc?.title || 'Concept | Source',
    viewId: this.activeViewId || 'v_approved'
   };
  });
  if (targetTool === 'ark' && transferItems.length > 0) {
   transferItems[0] = {
    ...transferItems[0],
    rows: rows.slice(1),
    headers: rows[0]
   };
  }
  this.dispatchEvent(
   new CustomEvent('studio-transfer', {
    bubbles: true,
    composed: true,
    detail: {
     sourceTool: 'source',
     sourceRoomId: this.roomId,
     sourceLabel: items.length === 1 ? items[0].title : `${this.doc?.title || 'Source'} (${items.length})`,
     targetTool: targetTool || undefined,
     viewId: this.activeViewId || 'v_approved',
     items: transferItems,
     rawItems: items,
     supportsLiveLink: true
    }
   })
  );
 }

 renderKindFields(kind, obj = null) {
  const f = obj?.fields || {};
  const mediaUrl = obj?.media?.[0]?.url || '';
  if (kind === 'kpi') {
   return `<div class="src-kind-box" data-kind-fields="kpi">
    <div class="src-kind-box-title">📊 KPI-mått &amp; måluppfyllelse</div>
    <div class="src-form-row">
     <label class="src-field">Värde<input type="text" name="field_value" value="${escHtml(f.value ?? '')}" placeholder="T.ex. 304 eller 68"></label>
     <label class="src-field">Enhet<input type="text" name="field_unit" value="${escHtml(f.unit ?? '')}" placeholder="MSEK, %, st"></label>
    </div>
    <div class="src-form-row">
     <label class="src-field">Mål<input type="text" name="field_target" value="${escHtml(f.target ?? '')}" placeholder="T.ex. 320"></label>
     <label class="src-field">Trend<input type="text" name="field_trend" value="${escHtml(f.trend ?? '')}" placeholder="+12%, ↑, -3%"></label>
     <label class="src-field">Period<input type="text" name="field_period" value="${escHtml(f.period ?? '')}" placeholder="Q4 2026"></label>
    </div>
   </div>`;
  }
  if (kind === 'photo' || kind === 'file') {
   const safeMediaUrl = kind === 'photo' ? sanitizeImageUrl(mediaUrl) : sanitizeUrl(mediaUrl);
   return `<div class="src-kind-box" data-kind-fields="${escHtml(kind)}">
    <div class="src-kind-box-title">${kind === 'photo' ? '🖼 Bild &amp; förhandsvisning' : '📎 Fil &amp; bilaga'}</div>
    ${safeMediaUrl && kind === 'photo' ? `<img class="src-insp-preview" src="${escHtml(safeMediaUrl)}" alt="${escHtml(obj?.title || 'Förhandsvisning')}">` : ''}
    <div class="src-form-row">
     <label class="src-field">Ladda upp ${kind === 'photo' ? 'bild' : 'fil'}<input type="file" data-modal-file accept="${kind === 'photo' ? 'image/*' : 'image/*,.pdf,.md,.txt,.json'}"></label>
     <label class="src-field">Eller klistra in URL<input type="text" name="media_url" value="${escHtml(safeMediaUrl)}" placeholder="https://… eller /api/blobs/…"></label>
    </div>
   </div>`;
  }
  if (kind === 'event') {
   return `<div class="src-kind-box" data-kind-fields="event">
    <div class="src-kind-box-title">📅 Eventdetaljer</div>
    <div class="src-form-row">
     <label class="src-field">Datum &amp; tid<input type="text" name="field_date" value="${escHtml(f.date ?? '')}" placeholder="2026-12-12 18:00"></label>
     <label class="src-field">Plats<input type="text" name="field_location" value="${escHtml(f.location ?? '')}" placeholder="Kontoret Kristianstad"></label>
    </div>
    <div class="src-form-row">
     <label class="src-field">Ansvarig<input type="text" name="field_owner" value="${escHtml(f.owner ?? '')}" placeholder="Namn / team"></label>
     <label class="src-field">Länk (valfri)<input type="text" name="field_link" value="${escHtml(f.link ?? '')}" placeholder="https://…"></label>
    </div>
   </div>`;
  }
  if (kind === 'person') {
   return `<div class="src-kind-box" data-kind-fields="person">
    <div class="src-kind-box-title">👤 Personuppgifter</div>
    <div class="src-form-row">
     <label class="src-field">Roll<input type="text" name="field_role" value="${escHtml(f.role ?? '')}" placeholder="Kontorschef, Utvecklare…"></label>
     <label class="src-field">Kontor<input type="text" name="field_office" value="${escHtml(f.office ?? '')}" placeholder="Kristianstad"></label>
    </div>
    <div class="src-form-row">
     <label class="src-field">E-post<input type="text" name="field_email" value="${escHtml(f.email ?? '')}" placeholder="namn@consid.se"></label>
     <label class="src-field">Team / Kompetens<input type="text" name="field_team" value="${escHtml(f.team ?? '')}" placeholder="Platform, Design…"></label>
    </div>
   </div>`;
  }
  return '';
 }

 extractFieldsFromForm(kind, fd) {
  const fields = {};
  if (kind === 'kpi') {
   for (const k of ['value', 'unit', 'target', 'trend', 'period']) {
    const v = String(fd.get(`field_${k}`) || '').trim();
    if (v !== '') fields[k] = v;
   }
  } else if (kind === 'event') {
   for (const k of ['date', 'location', 'owner', 'link']) {
    const v = String(fd.get(`field_${k}`) || '').trim();
    if (v !== '') fields[k] = v;
   }
  } else if (kind === 'person') {
   for (const k of ['role', 'office', 'email', 'team']) {
    const v = String(fd.get(`field_${k}`) || '').trim();
    if (v !== '') fields[k] = v;
   }
  }
  return fields;
 }

 renderKindVisual(o, mode) {
  const f = o.fields || {};
  const media = o.media?.[0];
  if (o.kind === 'photo') {
   if (media?.url) return '';
   return this.canMutate
    ? `<button type="button" class="src-photo-placeholder" data-attach-media="${escHtml(o.id)}">🖼 Klicka eller släpp bild här…</button>`
    : `<div class="src-photo-placeholder">🖼 Ingen bild uppladdad ännu</div>`;
  }
  if (o.kind === 'kpi') {
   const rawVal = f.value ?? '';
   const numVal = Number(rawVal);
   const numTgt = Number(f.target);
   const hasNumeric = rawVal !== '' && Number.isFinite(numVal);
   const pct = hasNumeric && Number.isFinite(numTgt) && numTgt > 0 ? Math.max(0, Math.min(100, Math.round((numVal / numTgt) * 100))) : null;
   const trendStr = String(f.trend || '');
   const trendCls = trendStr.startsWith('-') || trendStr.includes('↓') ? 'down' : trendStr ? 'up' : '';
   return `<div class="src-kpi-block">
    <div class="src-kpi-main">
     <strong class="src-kpi-val">${escHtml(rawVal !== '' ? rawVal : '–')}${f.unit ? `<span class="src-kpi-unit"> ${escHtml(f.unit)}</span>` : ''}</strong>
     ${trendStr ? `<span class="src-kpi-trend ${trendCls}">${escHtml(trendStr)}</span>` : ''}
     ${
      this.canMutate && hasNumeric
       ? `<span class="src-kpi-stepper">
          <button type="button" class="src-btn sm" data-kpi-step="-1" data-obj-id="${escHtml(o.id)}" title="Minska värde med 1">−1</button>
          <button type="button" class="src-btn sm" data-kpi-step="1" data-obj-id="${escHtml(o.id)}" title="Öka värde med 1">+1</button>
         </span>`
       : ''
     }
    </div>
    ${pct !== null ? `<div class="src-kpi-prog" title="Måluppfyllelse ${pct}%"><div class="src-kpi-prog-fill" style="width:${pct}%"></div></div>` : ''}
    ${f.target || f.period ? `<div class="src-kpi-meta">${[f.target ? `Mål: ${f.target}${f.unit ? ` ${f.unit}` : ''}` : '', f.period].filter(Boolean).map(escHtml).join(' · ')}</div>` : ''}
   </div>`;
  }
  if (o.kind === 'event' && (f.date || f.location || f.owner)) {
   return `<div class="src-meta-pills">
    ${f.date ? `<span class="src-meta-pill">📅 ${escHtml(f.date)}</span>` : ''}
    ${f.location ? `<span class="src-meta-pill">📍 ${escHtml(f.location)}</span>` : ''}
    ${f.owner ? `<span class="src-meta-pill">👤 ${escHtml(f.owner)}</span>` : ''}
   </div>`;
  }
  if (o.kind === 'person' && (f.role || f.office || f.email)) {
   const initials = String(o.title || '?')
    .split(/\s+/)
    .slice(0, 2)
    .map(w => w[0]?.toUpperCase() || '')
    .join('');
   return `<div class="src-person-row">
    ${!media?.url ? `<span class="src-avatar">${escHtml(initials || '👤')}</span>` : ''}
    <div class="src-person-meta">
     ${f.role ? `<strong>${escHtml(f.role)}</strong>` : ''}
     ${f.office || f.email ? `<span>${[f.office, f.email].filter(Boolean).map(escHtml).join(' · ')}</span>` : ''}
    </div>
   </div>`;
  }
  if (o.kind === 'file' && media?.url) {
   const safeHref = sanitizeUrl(media.url);
   return safeHref
    ? `<div class="src-meta-pills"><a class="src-meta-pill" href="${escHtml(safeHref)}" target="_blank" rel="noopener">📎 ${escHtml(media.filename || 'Öppna bilaga')} ↗</a></div>`
    : `<div class="src-meta-pills"><span class="src-meta-pill">📎 ${escHtml(media.filename || 'Bilaga (ogiltig länk)')}</span></div>`;
  }
  if (mode !== 'gallery' && (o.tags || []).length) {
   return `<div class="src-meta-pills">${o.tags
    .slice(0, 4)
    .map(t => `<span class="src-meta-pill">#${escHtml(t)}</span>`)
    .join('')}</div>`;
  }
  return '';
 }

 renderObjectCard(o, mode) {
  const selected = this.selectedIds.has(o.id);
  const inspected = this.inspectedId === o.id;
  const imgUrl = sanitizeImageUrl(o.media?.[0]?.url || '');
  const isApproved = o.status === 'approved';
  const isPublic = o.visibility === 'public-approved';
  const nextVis = isPublic ? 'org' : 'public-approved';
  const visLabel = isPublic ? '🌐 Publik' : o.visibility === 'private' ? '🔒 Privat' : '🏢 Org';

  return `<article class="src-card ${selected ? 'is-selected' : ''} ${inspected ? 'is-inspected' : ''}" data-obj-card="${escHtml(o.id)}">
   <label class="src-check-wrap" title="Markera för massåtgärd eller export">
    <input type="checkbox" class="src-card-check" data-select-obj="${escHtml(o.id)}" ${selected ? 'checked' : ''} aria-label="Markera ${escHtml(o.title)}">
   </label>
   ${imgUrl ? `<div class="src-card-img-wrap"><img class="src-card-img" data-src-enlarge="${escHtml(o.id)}" src="${escHtml(imgUrl)}" alt="${escHtml(o.title)}"><button type="button" class="src-img-zoom-btn" data-src-enlarge="${escHtml(o.id)}" title="Förstora bild">⤢</button></div>` : ''}
   <div class="src-card-body">
    <div class="src-card-top">
     <h3 class="src-card-title">${KIND_ICONS[o.kind] || '🗂'} ${escHtml(o.title)}</h3>
     ${this.canMutate ? `<button type="button" class="src-star-btn${o.starred ? ' on' : ''}" data-star-obj="${escHtml(o.id)}" data-next-star="${o.starred ? '0' : '1'}" title="${o.starred ? 'Ta bort stjärnmärkning' : 'Stjärnmärk objekt'}">${o.starred ? '★' : '☆'}</button>` : o.starred ? '<span class="src-star-btn on" title="Stjärnmärkt">★</span>' : ''}
    </div>
    ${this.renderKindVisual(o, mode)}
    ${mode !== 'gallery' && (o.summary || o.body) ? `<p class="src-card-summary">${escHtml(o.summary || o.body.slice(0, 140))}</p>` : ''}
    <div class="src-badges">
     ${o.category ? `<span class="src-badge">${escHtml(o.category)}</span>` : ''}
     <span class="src-badge ${isApproved ? 'is-approved' : ''}">${isApproved ? '✓ Godkänd' : escHtml(o.status)}</span>
     <span class="src-badge ${isPublic ? 'is-public' : ''}">${visLabel}</span>
    </div>
    <div class="src-card-actions">
     <button type="button" class="src-btn sm" data-inspect-obj="${escHtml(o.id)}">✎ Öppna</button>
     ${
      this.canMutate
       ? `${!isApproved ? `<button type="button" class="src-btn sm primary" data-approve-id="${escHtml(o.id)}">✓ Godkänn</button>` : ''}
          <button type="button" class="src-btn sm" data-toggle-vis="${escHtml(o.id)}" data-next-vis="${nextVis}" title="Växla synlighet mellan Org och Publikt godkänd">${visLabel}</button>`
       : ''
     }
     <button type="button" class="src-btn sm" data-quick-send="${escHtml(o.id)}" data-target-tool="deck" title="Skicka direkt som slide till Deck">→ Deck</button>
    </div>
   </div>
  </article>`;
 }

 renderKpiSummaryBar(items) {
  const kpis = items.filter(o => o.kind === 'kpi');
  if (!kpis.length) return '';
  return `<div class="src-kpi-strip" aria-label="KPI-översikt">
   ${kpis
    .slice(0, 6)
    .map(k => {
     const f = k.fields || {};
     const val = f.value !== undefined && f.value !== '' ? `${f.value}${f.unit ? ` ${f.unit}` : ''}` : '–';
     return `<button type="button" class="src-kpi-tile" data-inspect-obj="${escHtml(k.id)}">
      <span class="src-kpi-tile-label">${escHtml(k.title)}</span>
      <strong class="src-kpi-tile-val">${escHtml(val)}${f.trend ? ` <em>${escHtml(f.trend)}</em>` : ''}</strong>
     </button>`;
    })
    .join('')}
  </div>`;
 }

 renderCanvasContent(items, mode) {
  if (!items.length) {
   return `<div class="src-empty">
    <strong>Inga objekt matchar den här vyn ännu</strong>
    <p>Dra och släpp bilder/filer hit, skapa ett KPI/Event/kort eller byt filter i menyn. Endast godkända &amp; publikt markerade objekt syns för QR-gäster.</p>
    ${this.canMutate ? `<div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center"><button type="button" class="src-btn primary" data-open-modal="new-card">+ Skapa objekt</button><button type="button" class="src-btn" data-pick-files>🖼 Ladda upp bild…</button></div>` : ''}
   </div>`;
  }
  const kpiBar = this.renderKpiSummaryBar(items);
  if (mode === 'table') {
   return `${kpiBar}<table class="src-table">
    <thead><tr><th style="width:28px"></th><th>Namn</th><th>Typ</th><th>Detalj / Värde</th><th>Kategori</th><th>Status</th><th>Synlighet</th><th></th></tr></thead>
    <tbody>
     ${items
      .map(o => {
       const selected = this.selectedIds.has(o.id);
       const detail = o.kind === 'kpi' ? formatKpiLine(o) : buildObjectDetailLines(o)[0] || '';
       return `<tr class="src-table-row ${selected ? 'is-selected' : ''}" data-obj-row="${escHtml(o.id)}">
        <td><input type="checkbox" data-select-obj="${escHtml(o.id)}" ${selected ? 'checked' : ''} aria-label="Markera ${escHtml(o.title)}"></td>
        <td><strong>${KIND_ICONS[o.kind] || '🗂'} ${escHtml(o.title)}</strong>${o.summary ? `<div style="font-size:11.5px;color:var(--suite-muted)">${escHtml(o.summary)}</div>` : ''}</td>
        <td>${escHtml(KIND_LABELS[o.kind] || o.kind)}</td>
        <td>${escHtml(detail || '–')}</td>
        <td>${escHtml(o.category || '–')}</td>
        <td>${escHtml(o.status)}</td>
        <td>${escHtml(o.visibility)}</td>
        <td style="white-space:nowrap">
         <button type="button" class="src-btn sm" data-inspect-obj="${escHtml(o.id)}">✎</button>
         ${this.canMutate && o.status !== 'approved' ? `<button type="button" class="src-btn sm primary" data-approve-id="${escHtml(o.id)}">✓ Godkänn</button>` : ''}
        </td>
       </tr>`;
      })
      .join('')}
    </tbody>
   </table>`;
  }
  if (mode === 'tree') {
   const byParent = new Map();
   for (const o of items) {
    const pid = o.parentId && items.some(x => x.id === o.parentId) ? o.parentId : '__root__';
    if (!byParent.has(pid)) byParent.set(pid, []);
    byParent.get(pid).push(o);
   }
   const walk = (pid, depth = 0) =>
    (byParent.get(pid) || [])
     .map(
      o => `<div class="src-tree-node" data-inspect-obj="${escHtml(o.id)}" style="margin-left:${depth * 22}px">
       <div><strong>${KIND_ICONS[o.kind] || '🗂'} ${escHtml(o.title)}</strong>${o.summary ? ` <span style="opacity:.7">· ${escHtml(o.summary)}</span>` : ''}</div>
       <span class="src-badge">${escHtml(o.status)} · ${escHtml(o.visibility)}</span>
      </div>${walk(o.id, depth + 1)}`
     )
     .join('');
   return `${kpiBar}<div class="src-tree">${walk('__root__', 0)}</div>`;
  }
  return `${kpiBar}<div class="src-grid ${mode === 'gallery' ? 'is-gallery' : ''}">${items.map(o => this.renderObjectCard(o, mode)).join('')}</div>`;
 }

 renderInspector(categories = [], allObjects = []) {
  if (!this.inspectedId || !this.doc?.objects?.[this.inspectedId]) return '';
  const o = this.doc.objects[this.inspectedId];
  const tagsStr = (o.tags || []).join(', ');
  const parentOptions = allObjects.filter(x => x.id !== o.id).slice(0, 80);
  const canEdit = this.canMutate;
  return `<aside class="src-inspector" role="dialog" aria-label="Redigera ${escHtml(o.title)}">
   <div class="src-insp-head">
    <div style="min-width:0">
     <span class="src-badge">${KIND_ICONS[o.kind] || '🗂'} ${escHtml(KIND_LABELS[o.kind] || o.kind)}</span>
     <strong class="src-insp-title">${escHtml(o.title)}</strong>
    </div>
    <button type="button" class="src-btn sm" data-close-inspector title="Stäng (Esc)">✕</button>
   </div>
   <div class="src-insp-quick">
    <button type="button" class="src-btn sm ${o.starred ? 'primary' : ''}" data-star-obj="${escHtml(o.id)}" data-next-star="${o.starred ? '0' : '1'}" ${!canEdit ? 'disabled' : ''}>${o.starred ? '★ Stjärnmärkt' : '☆ Stjärna'}</button>
    <button type="button" class="src-btn sm" data-quick-send="${escHtml(o.id)}" data-target-tool="deck">→ Deck</button>
    <button type="button" class="src-btn sm" data-quick-send="${escHtml(o.id)}" data-target-tool="board">→ Board</button>
    <button type="button" class="src-btn sm" data-quick-send="${escHtml(o.id)}" data-target-tool="notes">→ Notes</button>
    <button type="button" class="src-btn sm" data-quick-send="${escHtml(o.id)}" data-target-tool="ark">→ Ark</button>
    <button type="button" class="src-btn sm" data-copy-obj-md="${escHtml(o.id)}" title="Kopiera objektet som Markdown">📋 Kopiera</button>
   </div>
   <form class="src-insp-form" data-form="edit-object" data-edit-id="${escHtml(o.id)}">
    <label class="src-field">Titel<input type="text" name="title" required value="${escHtml(o.title)}" ${!canEdit ? 'disabled' : ''}></label>
    <div class="src-form-row">
     <label class="src-field">Typ
      <select name="kind" data-inspector-kind ${!canEdit ? 'disabled' : ''}>
       ${Object.entries(KIND_LABELS)
        .map(([k, lbl]) => `<option value="${k}" ${o.kind === k ? 'selected' : ''}>${KIND_ICONS[k] || ''} ${escHtml(lbl)}</option>`)
        .join('')}
      </select>
     </label>
     <label class="src-field">Status
      <select name="status" ${!canEdit ? 'disabled' : ''}>
       <option value="inbox" ${o.status === 'inbox' ? 'selected' : ''}>Inkorg</option>
       <option value="approved" ${o.status === 'approved' ? 'selected' : ''}>✓ Godkänd</option>
       <option value="archived" ${o.status === 'archived' ? 'selected' : ''}>Arkiverad</option>
       <option value="hidden" ${o.status === 'hidden' ? 'selected' : ''}>Dold</option>
      </select>
     </label>
    </div>
    <div class="src-form-row">
     <label class="src-field">Synlighet
      <select name="visibility" ${!canEdit ? 'disabled' : ''}>
       <option value="org" ${o.visibility === 'org' ? 'selected' : ''}>🏢 Intern (Org)</option>
       <option value="public-approved" ${o.visibility === 'public-approved' ? 'selected' : ''}>🌐 Publikt godkänd</option>
       <option value="private" ${o.visibility === 'private' ? 'selected' : ''}>🔒 Privat</option>
      </select>
     </label>
     <label class="src-field">Kategori<input type="text" name="category" list="src-cat-list" value="${escHtml(o.category || '')}" placeholder="T.ex. AW &amp; Event" ${!canEdit ? 'disabled' : ''}></label>
    </div>
    ${this.renderKindFields(o.kind, o)}
    <label class="src-field">Sammanfattning<input type="text" name="summary" value="${escHtml(o.summary || '')}" placeholder="Kort sammanfattning…" ${!canEdit ? 'disabled' : ''}></label>
    <label class="src-field">Brödtext / anteckningar<textarea name="body" rows="4" placeholder="Detaljerad beskrivning…" ${!canEdit ? 'disabled' : ''}>${escHtml(o.body || '')}</textarea></label>
    <div class="src-form-row">
     <label class="src-field">Taggar (kommaseparerade)<input type="text" name="tags" value="${escHtml(tagsStr)}" placeholder="aw, q4, kundcase" ${!canEdit ? 'disabled' : ''}></label>
     <label class="src-field">Förälder (Trädvy)
      <select name="parentId" ${!canEdit ? 'disabled' : ''}>
       <option value="">Ingen (rotnivå)</option>
       ${parentOptions.map(p => `<option value="${escHtml(p.id)}" ${o.parentId === p.id ? 'selected' : ''}>${escHtml(p.title)}</option>`).join('')}
      </select>
     </label>
    </div>
    <datalist id="src-cat-list">${categories.map(c => `<option value="${escHtml(c)}"></option>`).join('')}</datalist>
    ${
     canEdit
      ? `<div class="src-insp-foot">
         <div style="display:flex;gap:6px">
          <button type="button" class="src-btn sm" data-duplicate-obj="${escHtml(o.id)}">Duplicera</button>
          <button type="button" class="src-btn sm danger" data-delete-obj="${escHtml(o.id)}">Ta bort</button>
         </div>
         <button type="submit" class="src-btn primary">Spara ändringar</button>
        </div>`
      : ''
    }
   </form>
  </aside>`;
 }

 renderModal(categories = []) {
  if (!this.modalKind) return '';
  if (this.modalKind === 'new-card') {
   const k = this.draftKind || 'card';
   return `<div class="src-modal-bg"><form class="src-modal" data-form="new-card">
    <div style="display:flex;justify-content:space-between;align-items:center">
     <strong>Nytt objekt i Concept | Source</strong>
     <button type="button" class="src-btn sm" data-close-modal>✕</button>
    </div>
    <div class="src-form-row">
     <label class="src-field" style="flex:2">Titel<input type="text" name="title" required placeholder="T.ex. Kvartalets omsättning eller Sommar-AW"></label>
     <label class="src-field" style="flex:1">Typ
      <select name="kind" data-draft-kind>
       ${Object.entries(KIND_LABELS)
        .map(([id, lbl]) => `<option value="${id}" ${k === id ? 'selected' : ''}>${KIND_ICONS[id] || ''} ${escHtml(lbl)}</option>`)
        .join('')}
      </select>
     </label>
    </div>
    ${this.renderKindFields(k)}
    <label class="src-field">Sammanfattning<input type="text" name="summary" placeholder="Kort beskrivning…"></label>
    <label class="src-field">Brödtext (valfri)<textarea name="body" rows="2" placeholder="Mer kontext eller anteckningar…"></textarea></label>
    <div class="src-form-row">
     <label class="src-field">Kategori<input type="text" name="category" list="src-cat-list" value="${escHtml(this.activeCategory)}" placeholder="T.ex. AW &amp; Event"></label>
     <label class="src-field">Taggar<input type="text" name="tags" placeholder="t.ex. q4, kundcase"></label>
    </div>
    <div class="src-form-row">
     <label class="src-field">Status
      <select name="status"><option value="approved" selected>✓ Godkänd direkt</option><option value="inbox">Inkorg (granskas)</option></select>
     </label>
     <label class="src-field">Synlighet
      <select name="visibility"><option value="org">🏢 Intern (Org)</option><option value="public-approved">🌐 Publikt godkänd</option><option value="private">🔒 Privat</option></select>
     </label>
    </div>
    <datalist id="src-cat-list">${categories.map(c => `<option value="${escHtml(c)}"></option>`).join('')}</datalist>
    <div style="display:flex;justify-content:flex-end;gap:8px"><button type="button" class="src-btn" data-close-modal>Avbryt</button><button type="submit" class="src-btn primary">Skapa &amp; spara</button></div>
   </form></div>`;
  }
  if (this.modalKind === 'new-view') {
   return `<div class="src-modal-bg"><form class="src-modal" data-form="new-view">
    <div style="display:flex;justify-content:space-between;align-items:center">
     <strong>Skapa sparad vy</strong>
     <button type="button" class="src-btn sm" data-close-modal>✕</button>
    </div>
    <label class="src-field">Namn på vy<input type="text" name="name" required placeholder="T.ex. Q4 KPI:er eller AW-foton"></label>
    <div class="src-form-row">
     <label class="src-field">Layout
      <select name="layout"><option value="cards">Kort</option><option value="gallery">Galleri</option><option value="table">Tabell</option><option value="tree">Träd</option></select>
     </label>
     <label class="src-field">Sortering
      <select name="sort"><option value="newest">Senaste först</option><option value="oldest">Äldsta först</option><option value="title">A–Ö</option></select>
     </label>
    </div>
    <div class="src-form-row">
     <label class="src-field">Filtrera typ
      <select name="kind"><option value="">Alla typer</option>${Object.entries(KIND_LABELS)
       .map(([id, lbl]) => `<option value="${id}">${escHtml(lbl)}</option>`)
       .join('')}</select>
     </label>
     <label class="src-field">Filtrera status
      <select name="status"><option value="">Alla</option><option value="approved">Endast godkända</option><option value="inbox">Endast inkorg</option></select>
     </label>
    </div>
    <div class="src-form-row">
     <label class="src-field">Filtrera synlighet
      <select name="visibility"><option value="">Alla</option><option value="org">Intern (Org)</option><option value="public-approved">Publikt godkänd</option></select>
     </label>
     <label class="src-field">Kategori<input type="text" name="category" placeholder="Valfri kategori"></label>
    </div>
    <label style="display:flex;align-items:center;gap:8px;font-size:12.5px"><input type="checkbox" name="starred" value="1"> Visa endast ★ stjärnmärkta objekt</label>
    <div style="display:flex;justify-content:flex-end;gap:8px"><button type="button" class="src-btn" data-close-modal>Avbryt</button><button type="submit" class="src-btn primary">Spara vy</button></div>
   </form></div>`;
  }
  if (this.modalKind === 'new-rule') {
   return `<div class="src-modal-bg"><form class="src-modal" data-form="new-rule">
    <div style="display:flex;justify-content:space-between;align-items:center">
     <strong>Skapa automatisk regel</strong>
     <button type="button" class="src-btn sm" data-close-modal>✕</button>
    </div>
    <label class="src-field">Regelnamn<input type="text" name="name" required placeholder="T.ex. Foton till AW &amp; Event"></label>
    <div class="src-form-row">
     <label class="src-field">Matcha typ
      <select name="matchKind"><option value="">Valfri typ</option>${Object.entries(KIND_LABELS)
       .map(([id, lbl]) => `<option value="${id}">${escHtml(lbl)}</option>`)
       .join('')}</select>
     </label>
     <label class="src-field">Matcha text i titel<input type="text" name="titleContains" placeholder="t.ex. aw"></label>
     <label class="src-field">Matcha tagg<input type="text" name="matchTag" placeholder="t.ex. event"></label>
    </div>
    <div class="src-form-row">
     <label class="src-field">Sätt kategori<input type="text" name="setCategory" placeholder="AW &amp; Event"></label>
     <label class="src-field">Lägg till taggar<input type="text" name="addTags" placeholder="aw, event"></label>
    </div>
    <div class="src-form-row">
     <label class="src-field">Sätt status
      <select name="setStatus"><option value="">Oförändrad</option><option value="approved">Godkänn automatiskt</option><option value="inbox">Lägg i inkorg</option></select>
     </label>
     <label class="src-field">Sätt synlighet
      <select name="setVisibility"><option value="">Oförändrad</option><option value="org">Intern (Org)</option><option value="public-approved">Publikt godkänd</option></select>
     </label>
    </div>
    <div style="display:flex;justify-content:flex-end;gap:8px"><button type="button" class="src-btn" data-close-modal>Avbryt</button><button type="submit" class="src-btn primary">Spara &amp; kör regel</button></div>
   </form></div>`;
  }
  if (this.modalKind === 'ingest') {
   return `<div class="src-modal-bg"><form class="src-modal" data-form="ingest">
    <div style="display:flex;justify-content:space-between;align-items:center">
     <strong>Ta emot JSON / Webhook-data</strong>
     <button type="button" class="src-btn sm" data-close-modal>✕</button>
    </div>
    <p style="margin:0;font-size:12px;color:var(--suite-muted)">Endpoint: <code>POST /api/sources/${escHtml(this.roomId)}/ingest</code></p>
    <label class="src-field">Klistra in JSON-objekt eller lista<textarea name="payload" rows="6" placeholder='[{"kind":"kpi","title":"NPS Q4","fields":{"value":"68","target":"65","trend":"+5"}},{"title":"AW på bryggan","category":"AW","summary":"Fredag 17:00"}]'></textarea></label>
    <div style="display:flex;justify-content:flex-end;gap:8px"><button type="button" class="src-btn" data-close-modal>Avbryt</button><button type="submit" class="src-btn primary">Importera</button></div>
   </form></div>`;
  }
  if (this.modalKind === 'new-source') {
   return `<div class="src-modal-bg"><form class="src-modal" data-form="new-source">
    <strong>Skapa ny Concept | Source</strong>
    <label class="src-field">Namn på källa<input type="text" name="title" required placeholder="T.ex. Kvartalets kundcase eller Mediebank"></label>
    <label class="src-field">Startmall
     <select name="template">
      <option value="blank">Tom källa (förval)</option>
      <option value="aw_gallery">AW &amp; Event-galleri</option>
      <option value="org_directory">Organisationskatalog</option>
      <option value="events_feed">Eventflöde</option>
     </select>
    </label>
    <div style="display:flex;justify-content:flex-end;gap:8px"><button type="button" class="src-btn" data-close-modal>Avbryt</button><button type="submit" class="src-btn primary">Skapa källa</button></div>
   </form></div>`;
  }
  if (this.modalKind === 'export') {
   const content =
    this.exportTab === 'md'
     ? sourceToMarkdown(this.doc)
     : this.exportTab === 'csv'
       ? sourceToCsv(this.doc)
       : this.exportTab === 'json'
         ? JSON.stringify(this.doc, null, 2)
         : sourceToHtml(this.doc);
   return `<div class="src-modal-bg"><div class="src-modal" style="width:min(760px,100%)">
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
     <strong>Exportera Concept | Source</strong>
     <div style="display:flex;gap:6px;flex-wrap:wrap">
      <button type="button" class="src-btn sm ${this.exportTab === 'html' ? 'primary' : ''}" data-exp-tab="html">HTML</button>
      <button type="button" class="src-btn sm ${this.exportTab === 'md' ? 'primary' : ''}" data-exp-tab="md">Markdown</button>
      <button type="button" class="src-btn sm ${this.exportTab === 'csv' ? 'primary' : ''}" data-exp-tab="csv">CSV</button>
      <button type="button" class="src-btn sm ${this.exportTab === 'json' ? 'primary' : ''}" data-exp-tab="json">JSON</button>
      <button type="button" class="src-btn sm" data-exp-copy>📋 Kopiera</button>
      <button type="button" class="src-btn sm primary" data-exp-download>⬇ Ladda ner</button>
      <button type="button" class="src-btn sm" data-close-modal>Stäng</button>
     </div>
    </div>
    ${this.exportTab === 'html' ? `<iframe sandbox style="width:100%;height:340px;border:0;border-radius:10px;background:#fff" srcdoc="${escHtml(content)}"></iframe>` : `<pre style="max-height:340px;overflow:auto;padding:12px;background:rgba(2,6,23,.8);border-radius:10px;font-size:12px;white-space:pre-wrap">${escHtml(content)}</pre>`}
   </div></div>`;
  }
  return '';
 }

 renderHub() {
  const q = this.catalogSearch.trim().toLowerCase();
  const list = [...this.catalog]
   .filter(
    s =>
     (!this.catalogOnlyStarred || this.isSourceStarred(s)) &&
     (!q ||
      String(s.title || '')
       .toLowerCase()
       .includes(q))
   )
   .sort((a, b) => Number(this.isSourceStarred(b)) - Number(this.isSourceStarred(a)) || (b.updatedAt || 0) - (a.updatedAt || 0));
  const starredCount = this.catalog.filter(s => this.isSourceStarred(s)).length;

  this.shell.innerHTML = `
   ${renderSurfaceBackdrop('nebula')}
   <div class="src-hub">
    <header class="src-hub-head">
     <div>
      <h1 class="src-hub-title">✦ Concept | Source</h1>
      <p class="src-hub-sub">Skapa, kurera och stjärnmärk återanvändbara datakällor för Ark, Deck, Board och Notes.</p>
     </div>
     <div style="display:flex;gap:8px;align-items:center">
      ${this.isStandaloneApp() ? `<a class="src-btn" href="${escHtml(document.querySelector('meta[name=emergens-base]')?.content || '')}/" style="text-decoration:none">&larr; Startsida</a>` : ''}
      <button type="button" class="src-btn primary" data-open-modal="new-source">+ Ny källa</button>
     </div>
    </header>
    <div class="src-hub-bar">
     <input type="search" class="src-search" data-hub-search placeholder="Sök bland källor…" value="${escHtml(this.catalogSearch)}">
     <div class="src-seg" role="group" aria-label="Filtrera källor">
      <button type="button" class="${!this.catalogOnlyStarred ? 'on' : ''}" data-hub-filter="all">Alla (${this.catalog.length})</button>
      <button type="button" class="${this.catalogOnlyStarred ? 'on' : ''}" data-hub-filter="starred">★ Stjärnmärkta (${starredCount})</button>
     </div>
    </div>
    ${
     list.length
      ? `<div class="src-hub-grid">${list
         .map(s => {
          const star = this.isSourceStarred(s);
          return `<article class="src-hub-card" data-open-source="${escHtml(s.id)}">
           <div class="src-hub-card-top">
            <h3 class="src-card-title">✦ ${escHtml(s.title || 'Namnlös källa')}</h3>
            <button type="button" class="src-star-btn${star ? ' on' : ''}" data-star-source="${escHtml(s.id)}" title="${star ? 'Ta bort stjärnmärkning' : 'Stjärnmärk källa'}">${star ? '★' : '☆'}</button>
           </div>
           <div class="src-badges">
            <span class="src-badge">${Number(s.objectCount || 0)} objekt</span>
            <span class="src-badge">${Array.isArray(s.views) ? s.views.length : 0} vyer</span>
            <span class="src-badge">${escHtml(s.access?.mode === 'public' ? '🌐 Publik' : s.access?.mode === 'invite' ? '👥 Inbjudna' : '🔒 Privat')}</span>
           </div>
          </article>`;
         })
         .join('')}</div>`
      : `<div class="src-empty">
         <strong>${this.catalogLoading ? 'Hämtar källor…' : this.catalogOnlyStarred ? 'Inga stjärnmärkta källor ännu' : 'Inga källor skapade ännu'}</strong>
         <p>Skapa din första Concept | Source för bilder, KPI-tabeller, kataloger eller webhook-flöden.</p>
         <button type="button" class="src-btn primary" data-open-modal="new-source">+ Skapa källa</button>
        </div>`
    }
   </div>
   ${this.renderModal()}
  `;
  this.wireHubEvents();
 }

 wireHubEvents() {
  this.shell.querySelector('[data-hub-search]')?.addEventListener('input', e => {
   this.catalogSearch = e.target.value;
   this.render();
  });
  this.shell.querySelectorAll('[data-hub-filter]').forEach(btn =>
   btn.addEventListener('click', () => {
    this.catalogOnlyStarred = btn.dataset.hubFilter === 'starred';
    this.render();
   })
  );
  this.shell.querySelectorAll('[data-star-source]').forEach(btn =>
   btn.addEventListener('click', e => {
    e.stopPropagation();
    void this.toggleSourceStar(btn.dataset.starSource);
   })
  );
  this.shell.querySelectorAll('[data-open-source]').forEach(card =>
   card.addEventListener('click', e => {
    if (e.target.closest('button')) return;
    this.openSourceRoom(card.dataset.openSource);
   })
  );
  this.shell.querySelectorAll('[data-open-modal]').forEach(btn =>
   btn.addEventListener('click', () => {
    this.modalKind = btn.dataset.openModal;
    this.render();
   })
  );
  this.shell.querySelectorAll('[data-close-modal]').forEach(btn =>
   btn.addEventListener('click', () => {
    this.modalKind = null;
    this.render();
   })
  );
  this.shell.querySelector('[data-form="new-source"]')?.addEventListener('submit', e => {
   e.preventDefault();
   const fd = new FormData(e.target);
   void this.createNewSource({
    title: String(fd.get('title') || 'Concept | Source'),
    template: String(fd.get('template') || 'blank')
   });
  });
 }

 render() {
  if (!this.shell) return;
  applyStudioTheme(this.shell, this.activeThemeId());
  const inStudio = this.hasAttribute('in-studio');
  if (!this.roomId) {
   this.renderHub();
   return;
  }
  if (!this.doc) {
   this.shell.innerHTML = `${renderSurfaceBackdrop('nebula')}<div class="src-empty"><strong>Ansluter till Concept | Source…</strong><p>Ingen Concept-server krävs för lokal användning.</p><div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap"><button type="button" class="src-btn primary" data-src-local-fallback>Fortsätt lokalt</button><button type="button" class="src-btn" data-hub-home>Visa alla källor</button></div></div>`;
   this.shell.querySelector('[data-src-local-fallback]')?.addEventListener('click', () => this.initLocalDoc(this.roomId));
   this.shell.querySelector('[data-hub-home]')?.addEventListener('click', () => this.openSourceHub());
   return;
  }

  const allObjects = Object.values(this.doc.objects || {});
  const views = Array.isArray(this.doc.views) ? this.doc.views : [];
  const baseEval = evaluateSourceView(this.doc, this.activeViewId);
  const categories = [...new Set(allObjects.map(o => o.category).filter(Boolean))].sort();
  const mode = this.layoutOverride || baseEval.view.layout || 'cards';
  const q = this.searchQuery.trim().toLowerCase();
  const afterCatSearch = baseEval.items.filter(o => {
   if (this.activeCategory && o.category !== this.activeCategory) return false;
   if (!q) return true;
   return `${o.title} ${o.summary} ${o.body} ${o.category} ${(o.tags || []).join(' ')} ${Object.values(o.fields || {}).join(' ')}`.toLowerCase().includes(q);
  });
  const kindCounts = new Map();
  for (const o of afterCatSearch) kindCounts.set(o.kind, (kindCounts.get(o.kind) || 0) + 1);
  const items = this.activeKindFilter ? afterCatSearch.filter(o => o.kind === this.activeKindFilter) : afterCatSearch;
  const visibleSelectedCount = items.filter(o => this.selectedIds.has(o.id)).length;
  const hasInspector = Boolean(this.inspectedId && this.doc.objects?.[this.inspectedId]);

  if (!this.docBarEl) this.docBarEl = document.createElement('div');
  this.shell.innerHTML = `
   ${renderSurfaceBackdrop(this.doc.surface || 'nebula')}
   <div data-docbar-slot></div>
   <div class="src-main ${hasInspector ? 'has-inspector' : ''}">
    <aside class="src-rail" aria-label="Källor, vyer och kategorier">
     <div class="src-rail-group">
      <div class="src-rail-title">
       <span>Källor</span>
       <span style="display:inline-flex;gap:4px">
        <button type="button" class="src-btn sm" data-hub-home title="Alla källor" style="padding:1px 6px;font-size:10.5px">Hub</button>
        <button type="button" class="src-btn sm primary" data-open-modal="new-source" title="Skapa ny källa" style="padding:1px 6px;font-size:11px">+</button>
       </span>
      </div>
      ${[...this.catalog]
       .sort((a, b) => Number(this.isSourceStarred(b)) - Number(this.isSourceStarred(a)))
       .slice(0, 12)
       .map(src => {
        const isStar = this.isSourceStarred(src);
        return `<div class="src-rail-row">
         <button type="button" class="src-nav-btn ${src.id === this.roomId ? 'on' : ''}" data-open-source="${escHtml(src.id)}" title="${escHtml(src.title)}">
          <span>${escHtml(src.title || 'Källa')}</span>
          <span class="src-nav-count">${Number(src.objectCount || 0)}</span>
         </button>
         <button type="button" class="src-star-btn${isStar ? ' on' : ''}" data-star-source="${escHtml(src.id)}" title="${isStar ? 'Ta bort stjärna' : 'Stjärnmärk källa'}">${isStar ? '★' : '☆'}</button>
        </div>`;
       })
       .join('')}
      <div class="src-rail-divider"></div>
     </div>
     <div class="src-rail-group">
      <div class="src-rail-title">
       <span>Vyer</span>
       ${this.canMutate ? `<button type="button" class="src-btn sm" data-open-modal="new-view" title="Skapa ny vy" style="padding:1px 6px;font-size:11px">+</button>` : ''}
      </div>
      ${views
       .map(v => {
        const cnt = evaluateSourceView(this.doc, v.id).total;
        const isBuiltIn = ['v_all', 'v_starred', 'v_approved', 'v_public'].includes(v.id);
        return `<div class="src-rail-row">
         <button type="button" class="src-nav-btn ${this.activeViewId === v.id ? 'on' : ''}" data-view-id="${escHtml(v.id)}">
          <span>${escHtml(v.name)}</span><span class="src-nav-count">${cnt}</span>
         </button>
         ${this.canMutate && !isBuiltIn ? `<button type="button" class="src-star-btn" data-del-view="${escHtml(v.id)}" title="Ta bort vy">×</button>` : ''}
        </div>`;
       })
       .join('')}
     </div>
     ${
      categories.length
       ? `<div class="src-rail-group">
          <div class="src-rail-title"><span>Kategorier</span></div>
          <button type="button" class="src-nav-btn ${!this.activeCategory ? 'on' : ''}" data-cat=""><span>Alla kategorier</span></button>
          ${categories.map(c => `<button type="button" class="src-nav-btn ${this.activeCategory === c ? 'on' : ''}" data-cat="${escHtml(c)}"><span>${escHtml(c)}</span></button>`).join('')}
         </div>`
       : ''
     }
     <div class="src-rail-group">
      <button type="button" class="src-nav-btn" data-toggle-rules><span>⚙ Regler (${(this.doc.rules || []).length})</span><span>${this.rulesOpen ? '▾' : '▸'}</span></button>
      ${
       this.rulesOpen
        ? `<div class="src-rules-drawer">
           ${
            (this.doc.rules || []).length
             ? (this.doc.rules || [])
                .map(
                 r => `<div class="src-rule-row">
                  <div><strong>${escHtml(r.name)}</strong><div style="opacity:.7">${escHtml([r.match?.kind && `Typ:${r.match.kind}`, r.set?.category && `→ ${r.set.category}`].filter(Boolean).join(' '))}</div></div>
                  ${this.canMutate ? `<button type="button" class="src-star-btn" data-del-rule="${escHtml(r.id)}" title="Ta bort regel">×</button>` : ''}
                 </div>`
                )
                .join('')
             : '<span style="opacity:.7">Inga regler än.</span>'
           }
           ${
            this.canMutate
             ? `<div style="display:flex;gap:4px;flex-wrap:wrap">
                <button type="button" class="src-btn sm primary" data-open-modal="new-rule">+ Ny regel</button>
                ${(this.doc.rules || []).length ? `<button type="button" class="src-btn sm" data-run-rules title="Kör alla regler på befintliga objekt">▶ Kör</button>` : ''}
               </div>`
             : ''
           }
          </div>`
        : ''
      }
     </div>
    </aside>
    <section class="src-work" data-drop-zone>
     <div class="src-drop-overlay" hidden>Släpp bilder eller filer här för att lägga till i Concept | Source</div>
     <header class="src-strip">
      <input type="search" class="src-search" data-src-search placeholder="Sök i ${escHtml(this.doc.title || 'Source')}…" value="${escHtml(this.searchQuery)}">
      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
       ${items.length ? `<button type="button" class="src-btn sm" data-select-all>${visibleSelectedCount === items.length ? 'Avmarkera alla' : `Markera alla (${items.length})`}</button>` : ''}
       <div class="src-seg" role="group" aria-label="Visningsläge">
        ${SOURCE_VIEW_MODES.map(m => `<button type="button" class="${mode === m ? 'on' : ''}" data-mode-set="${m}">${VIEW_MODE_LABELS[m]}</button>`).join('')}
       </div>
       ${
        this.canMutate
         ? `<div class="src-add-wrap">
            <button type="button" class="src-btn primary" data-toggle-add>+ Lägg till</button>
            ${
             this.addMenuOpen
              ? `<div class="src-popover" role="menu">
                 <button type="button" data-pick-files>🖼 Ladda upp bilder / filer…</button>
                 <button type="button" data-open-kind="kpi">📊 Nytt KPI-kort</button>
                 <button type="button" data-open-kind="photo">🖼 Nytt Fotokort</button>
                 <button type="button" data-open-kind="event">📅 Nytt Event</button>
                 <button type="button" data-open-kind="person">👤 Ny Person</button>
                 <button type="button" data-open-kind="card">✦ Nytt kort / anteckning</button>
                 <button type="button" data-sync-folder>📁 Synka lokal mapp…</button>
                 <button type="button" data-open-modal="ingest">⚡ Ta emot JSON / Webhook</button>
                </div>`
              : ''
            }
           </div>
           <input type="file" multiple hidden data-file-input accept="image/*,.md,.txt,.json,.pdf">
           <input type="file" hidden data-attach-input accept="image/*,.pdf,.md,.txt,.json">`
         : ''
       }
      </div>
     </header>
     <div class="src-kind-bar" aria-label="Snabbfilter på typ">
      <button type="button" class="src-kind-chip ${!this.activeKindFilter ? 'on' : ''}" data-kind-filter="">Alla (${afterCatSearch.length})</button>
      ${QUICK_FILTER_KINDS.filter(k => kindCounts.get(k) || this.activeKindFilter === k)
       .map(
        k =>
         `<button type="button" class="src-kind-chip ${this.activeKindFilter === k ? 'on' : ''}" data-kind-filter="${k}">${KIND_ICONS[k] || ''} ${escHtml(KIND_LABELS[k] || k)} (${kindCounts.get(k) || 0})</button>`
       )
       .join('')}
     </div>
     ${this.statusBanner ? `<div style="padding:7px 18px;font-size:12px;background:rgba(56,189,248,.14);border-bottom:1px solid rgba(56,189,248,.25)">${escHtml(this.statusBanner)}</div>` : ''}
     <div class="src-canvas">${this.renderCanvasContent(items, mode)}</div>
    </section>
    ${hasInspector ? this.renderInspector(categories, allObjects) : ''}
   </div>
   ${this.renderBulkDock(allObjects)}
   ${this.renderModal(categories)}
  `;

  if (!inStudio) {
   const slot = this.shell.querySelector('[data-docbar-slot]');
   slot?.replaceWith(this.docBarEl);
  }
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
     this.docAccess = acc;
     this.docBar?.sync();
    },
    onExport: () => {
     this.modalKind = 'export';
     this.render();
    }
   });
  }
  if (!inStudio) {
   this.docBar.sync();
  }

  this.wireEvents(items);
  if (this.doc) syncIdleFooter(this.shell, this, 'source');
 }

 renderBulkDock(allObjects) {
  const ids = [...this.selectedIds].filter(id => allObjects.some(o => o.id === id));
  if (!ids.length) return '';
  const actions = [
   ...(this.canMutate
    ? [
       {id: 'approve', label: '✓ Godkänn'},
       {id: 'public', label: '🌐 Publik'}
      ]
    : []),
   {id: 'to-deck', label: '→ Deck'},
   {id: 'to-board', label: '→ Board'},
   {id: 'to-notes', label: '→ Notes'},
   {id: 'to-ark', label: '→ Ark'},
   ...(this.canMutate ? [{id: 'delete', label: 'Ta bort', danger: true}] : [])
  ];
  return `<div class="src-bulk-dock"><div class="suite-bulk-bar">${renderBulkBarHtml({count: ids.length, unitLabel: 'valda', actions})}</div></div>`;
 }

 wireEvents(visibleItems = []) {
  this.shell.querySelector('[data-hub-home]')?.addEventListener('click', () => this.openSourceHub());
  this.shell.querySelectorAll('[data-open-source]').forEach(btn => btn.addEventListener('click', () => this.openSourceRoom(btn.dataset.openSource)));
  this.shell.querySelectorAll('[data-star-source]').forEach(btn =>
   btn.addEventListener('click', e => {
    e.stopPropagation();
    void this.toggleSourceStar(btn.dataset.starSource);
   })
  );
  this.shell.querySelectorAll('[data-star-obj]').forEach(btn =>
   btn.addEventListener('click', e => {
    e.stopPropagation();
    void this.op({type: 'source.update', id: btn.dataset.starObj, patch: {starred: btn.dataset.nextStar === '1'}});
   })
  );
  this.shell.querySelector('[data-form="new-source"]')?.addEventListener('submit', e => {
   e.preventDefault();
   const fd = new FormData(e.target);
   void this.createNewSource({
    title: String(fd.get('title') || 'Concept | Source'),
    template: String(fd.get('template') || 'blank')
   });
  });
  this.shell.querySelectorAll('[data-view-id]').forEach(btn =>
   btn.addEventListener('click', () => {
    this.activeViewId = btn.dataset.viewId;
    this.layoutOverride = null;
    this.render();
   })
  );
  this.shell.querySelectorAll('[data-del-view]').forEach(btn =>
   btn.addEventListener('click', e => {
    e.stopPropagation();
    const id = btn.dataset.delView;
    if (this.activeViewId === id) this.activeViewId = 'v_all';
    void this.op({type: 'view.delete', viewId: id});
   })
  );
  this.shell.querySelectorAll('[data-cat]').forEach(btn =>
   btn.addEventListener('click', () => {
    this.activeCategory = btn.dataset.cat;
    this.render();
   })
  );
  this.shell.querySelectorAll('[data-kind-filter]').forEach(btn =>
   btn.addEventListener('click', () => {
    this.activeKindFilter = btn.dataset.kindFilter;
    this.render();
   })
  );
  this.shell.querySelector('[data-toggle-rules]')?.addEventListener('click', () => {
   this.rulesOpen = !this.rulesOpen;
   this.render();
  });
  this.shell.querySelector('[data-run-rules]')?.addEventListener('click', () => {
   void this.op({type: 'rule.runAll'});
   this.statusBanner = 'Körde alla automatiska regler på objekten.';
   this.render();
  });
  this.shell.querySelectorAll('[data-del-rule]').forEach(btn =>
   btn.addEventListener('click', e => {
    e.stopPropagation();
    void this.op({type: 'rule.delete', ruleId: btn.dataset.delRule});
   })
  );
  this.shell.querySelector('[data-src-search]')?.addEventListener('input', e => {
   this.searchQuery = e.target.value;
   this.render();
  });
  this.shell.querySelector('[data-select-all]')?.addEventListener('click', () => {
   const allVisSelected = visibleItems.length > 0 && visibleItems.every(o => this.selectedIds.has(o.id));
   if (allVisSelected) {
    for (const o of visibleItems) this.selectedIds.delete(o.id);
   } else {
    for (const o of visibleItems) this.selectedIds.add(o.id);
   }
   this.render();
  });
  this.shell.querySelectorAll('[data-mode-set]').forEach(btn =>
   btn.addEventListener('click', () => {
    this.layoutOverride = btn.dataset.modeSet;
    this.render();
   })
  );
  this.shell.querySelector('[data-toggle-add]')?.addEventListener('click', e => {
   e.stopPropagation();
   this.addMenuOpen = !this.addMenuOpen;
   this.render();
  });
  const fileInput = this.shell.querySelector('[data-file-input]');
  fileInput?.addEventListener('change', () => void this.uploadFilesToSource(fileInput.files));
  const attachInput = this.shell.querySelector('[data-attach-input]');
  attachInput?.addEventListener('change', async () => {
   const file = attachInput.files?.[0];
   const targetId = this.pendingAttachObjectId;
   this.pendingAttachObjectId = null;
   if (file && targetId) await this.attachFileToObject(targetId, file);
  });
  this.shell.querySelectorAll('[data-pick-files]').forEach(btn =>
   btn.addEventListener('click', () => {
    this.addMenuOpen = false;
    fileInput?.click();
   })
  );
  this.shell.querySelectorAll('[data-attach-media]').forEach(btn =>
   btn.addEventListener('click', e => {
    e.stopPropagation();
    this.pendingAttachObjectId = btn.dataset.attachMedia;
    attachInput?.click();
   })
  );
  this.shell.querySelector('[data-sync-folder]')?.addEventListener('click', () => {
   this.addMenuOpen = false;
   void this.syncBrowserDirectory();
  });
  this.shell.querySelectorAll('[data-open-kind]').forEach(btn =>
   btn.addEventListener('click', () => {
    this.addMenuOpen = false;
    this.draftKind = btn.dataset.openKind || 'card';
    this.modalKind = 'new-card';
    this.render();
   })
  );
  this.shell.querySelectorAll('[data-open-modal]').forEach(btn =>
   btn.addEventListener('click', () => {
    this.addMenuOpen = false;
    if (btn.dataset.openModal === 'new-card') this.draftKind = 'card';
    this.modalKind = btn.dataset.openModal;
    this.render();
   })
  );
  this.shell.querySelectorAll('[data-close-modal]').forEach(btn =>
   btn.addEventListener('click', () => {
    this.modalKind = null;
    this.render();
   })
  );
  this.shell.querySelector('[data-close-inspector]')?.addEventListener('click', () => {
   this.inspectedId = null;
   this.render();
  });
  this.shell.querySelectorAll('[data-exp-tab]').forEach(btn =>
   btn.addEventListener('click', () => {
    this.exportTab = btn.dataset.expTab;
    this.render();
   })
  );
  const currentExportContent = () => {
   if (this.exportTab === 'md') return {ext: 'md', mime: 'text/markdown', text: sourceToMarkdown(this.doc)};
   if (this.exportTab === 'csv') return {ext: 'csv', mime: 'text/csv;charset=utf-8', text: sourceToCsv(this.doc)};
   if (this.exportTab === 'json') return {ext: 'json', mime: 'application/json', text: JSON.stringify(this.doc, null, 2)};
   return {ext: 'html', mime: 'text/html;charset=utf-8', text: sourceToHtml(this.doc)};
  };
  this.shell.querySelector('[data-exp-copy]')?.addEventListener('click', async () => {
   try {
    await navigator.clipboard?.writeText(currentExportContent().text);
    this.statusBanner = 'Export kopierad till urklipp.';
    this.render();
   } catch {
    this.statusBanner = 'Kunde inte kopiera till urklipp.';
    this.render();
   }
  });
  this.shell.querySelector('[data-exp-download]')?.addEventListener('click', () => {
   const {ext, mime, text} = currentExportContent();
   const blob = new Blob([text], {type: mime});
   const url = URL.createObjectURL(blob);
   const a = document.createElement('a');
   a.href = url;
   a.download = `${slugifyFilename(this.doc?.title)}.${ext}`;
   a.click();
   setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  this.shell.querySelectorAll('[data-src-enlarge]').forEach(el =>
   el.addEventListener('click', e => {
    e.stopPropagation();
    const obj = this.doc?.objects?.[el.dataset.srcEnlarge];
    const url = obj?.media?.[0]?.url || el.getAttribute?.('src') || '';
    if (url) {
     openMediaViewer(this.root, {src: url, title: obj?.title || 'Bild', caption: obj?.summary || ''});
    }
   })
  );
  this.shell.querySelectorAll('.src-insp-preview').forEach(img =>
   img.addEventListener('click', e => {
    e.stopPropagation();
    const url = img.getAttribute('src') || img.src;
    if (url) openMediaViewer(this.root, {src: url, title: img.alt || 'Förhandsvisning'});
   })
  );
  this.shell.querySelectorAll('[data-approve-id]').forEach(btn =>
   btn.addEventListener('click', e => {
    e.stopPropagation();
    void this.op({
     type: 'source.approve',
     ids: [btn.dataset.approveId],
     status: 'approved'
    });
   })
  );
  this.shell.querySelectorAll('[data-toggle-vis]').forEach(btn =>
   btn.addEventListener('click', e => {
    e.stopPropagation();
    void this.op({
     type: 'source.update',
     id: btn.dataset.toggleVis,
     patch: {visibility: btn.dataset.nextVis}
    });
   })
  );
  this.shell.querySelectorAll('[data-kpi-step]').forEach(btn =>
   btn.addEventListener('click', e => {
    e.stopPropagation();
    const id = btn.dataset.objId;
    const step = Number(btn.dataset.kpiStep);
    const obj = this.doc?.objects?.[id];
    const cur = Number(obj?.fields?.value);
    if (!obj || !Number.isFinite(cur) || !Number.isFinite(step)) return;
    const nextVal = Math.round((cur + step) * 100) / 100;
    void this.op({
     type: 'source.update',
     id,
     patch: {fields: {...(obj.fields || {}), value: String(nextVal)}}
    });
   })
  );
  this.shell.querySelectorAll('[data-quick-send]').forEach(btn =>
   btn.addEventListener('click', e => {
    e.stopPropagation();
    const obj = this.doc?.objects?.[btn.dataset.quickSend];
    if (obj) this.sendToTarget(btn.dataset.targetTool || 'deck', [obj]);
   })
  );
  this.shell.querySelectorAll('[data-copy-obj-md]').forEach(btn =>
   btn.addEventListener('click', async e => {
    e.stopPropagation();
    const obj = this.doc?.objects?.[btn.dataset.copyObjMd];
    if (!obj) return;
    try {
     await navigator.clipboard?.writeText(formatObjectMarkdown(obj));
     this.statusBanner = `Kopierade "${obj.title}" som Markdown.`;
     this.render();
    } catch {
     this.statusBanner = 'Kunde inte kopiera.';
     this.render();
    }
   })
  );
  this.shell.querySelectorAll('[data-select-obj]').forEach(inp => {
   inp.addEventListener('click', e => e.stopPropagation());
   inp.addEventListener('change', e => {
    e.stopPropagation();
    const id = inp.dataset.selectObj;
    if (inp.checked) this.selectedIds.add(id);
    else this.selectedIds.delete(id);
    this.lastClickedId = id;
    this.render();
   });
  });
  this.shell.querySelectorAll('[data-inspect-obj]').forEach(btn =>
   btn.addEventListener('click', e => {
    e.stopPropagation();
    this.inspectedId = btn.dataset.inspectObj;
    this.render();
   })
  );
  this.shell.querySelectorAll('[data-obj-card]').forEach(card =>
   card.addEventListener('click', e => {
    if (e.target.closest('button, input, label, a, select, textarea')) return;
    const id = card.dataset.objCard;
    if (e.ctrlKey || e.metaKey || e.shiftKey) {
     const res = toggleSelection(this.selectedIds, id, {
      multi: true,
      orderedIds: [],
      anchorId: this.lastClickedId
     });
     this.selectedIds = res.selection;
     this.lastClickedId = id;
     this.render();
     return;
    }
    this.inspectedId = id;
    this.render();
   })
  );
  this.shell.querySelectorAll('[data-obj-row]').forEach(row =>
   row.addEventListener('click', e => {
    if (e.target.closest('button, input, label, a')) return;
    this.inspectedId = row.dataset.objRow;
    this.render();
   })
  );
  const dropZone = this.shell.querySelector('[data-drop-zone]');
  const dropOverlay = this.shell.querySelector('.src-drop-overlay');
  if (dropZone && this.canMutate) {
   dropZone.addEventListener('dragover', e => {
    if (!e.dataTransfer?.types?.includes('Files')) return;
    e.preventDefault();
    if (dropOverlay) dropOverlay.hidden = false;
   });
   dropZone.addEventListener('dragleave', e => {
    if (!dropZone.contains(e.relatedTarget) && dropOverlay) dropOverlay.hidden = true;
   });
   dropZone.addEventListener('drop', e => {
    if (dropOverlay) dropOverlay.hidden = true;
    const files = e.dataTransfer?.files;
    if (files?.length) {
     e.preventDefault();
     void this.uploadFilesToSource(files);
    }
   });
  }
  this.shell.querySelector('.src-bulk-dock')?.addEventListener('click', e => {
   const act = e.target.closest('[data-bulk-act]')?.dataset.bulkAct;
   if (!act) return;
   const ids = [...this.selectedIds];
   const picked = ids.map(id => this.doc?.objects?.[id]).filter(Boolean);
   if (act === 'clear') {
    this.selectedIds = new Set();
    this.render();
   } else if (act === 'approve') {
    void this.op({type: 'source.approve', ids, status: 'approved'});
    this.selectedIds = new Set();
   } else if (act === 'public') {
    void this.op({
     type: 'source.approve',
     ids,
     status: 'approved',
     visibility: 'public-approved'
    });
    this.selectedIds = new Set();
   } else if (act === 'to-deck') {
    this.sendToTarget('deck', picked);
   } else if (act === 'to-board') {
    this.sendToTarget('whiteboard', picked);
   } else if (act === 'to-notes') {
    this.sendToTarget('notes', picked);
   } else if (act === 'to-ark') {
    this.sendToTarget('ark', picked);
   } else if (act === 'delete') {
    if (ids.includes(this.inspectedId)) this.inspectedId = null;
    void this.op({type: 'source.delete', ids});
    this.selectedIds = new Set();
   }
  });
  this.shell.querySelector('[data-draft-kind]')?.addEventListener('change', e => {
   this.draftKind = e.target.value;
   const host = this.shell.querySelector('[data-form="new-card"] [data-kind-fields]');
   const html = this.renderKindFields(this.draftKind);
   if (host) host.outerHTML = html || '<div data-kind-fields></div>';
   else {
    const titleRow = this.shell.querySelector('[data-form="new-card"] .src-form-row');
    if (titleRow && html) titleRow.insertAdjacentHTML('afterend', html);
   }
  });
  this.shell.querySelector('[data-form="new-card"]')?.addEventListener('submit', async e => {
   e.preventDefault();
   const form = e.target;
   const fd = new FormData(form);
   const kind = String(fd.get('kind') || 'card');
   const fields = this.extractFieldsFromForm(kind, fd);
   const tags = String(fd.get('tags') || '')
    .split(',')
    .map(t => t.trim())
    .filter(Boolean);
   const media = [];
   const fileInp = form.querySelector('[data-modal-file]');
   const pickedFile = fileInp?.files?.[0];
   if (pickedFile) {
    const uploaded = await this.uploadSingleMediaFile(pickedFile);
    if (uploaded) media.push(uploaded);
   } else {
    const urlVal = String(fd.get('media_url') || '').trim();
    if (urlVal) {
     media.push({url: urlVal, mime: kind === 'photo' ? 'image/jpeg' : 'application/octet-stream', filename: String(fd.get('title') || 'bilaga')});
    }
   }
   await this.op({
    type: 'source.upsert',
    kind,
    title: String(fd.get('title') || ''),
    summary: String(fd.get('summary') || ''),
    body: String(fd.get('body') || ''),
    category: String(fd.get('category') || ''),
    tags,
    fields,
    media,
    visibility: String(fd.get('visibility') || 'org'),
    status: String(fd.get('status') || 'approved'),
    manualCurated: true
   });
   this.modalKind = null;
   this.render();
  });
  this.shell.querySelector('[data-form="edit-object"]')?.addEventListener('submit', async e => {
   e.preventDefault();
   const form = e.target;
   const id = form.dataset.editId;
   const cur = this.doc?.objects?.[id];
   if (!cur) return;
   const fd = new FormData(form);
   const kind = String(fd.get('kind') || cur.kind || 'card');
   const fields = this.extractFieldsFromForm(kind, fd);
   const tags = String(fd.get('tags') || '')
    .split(',')
    .map(t => t.trim())
    .filter(Boolean);
   let media = cur.media || [];
   const fileInp = form.querySelector('[data-modal-file]');
   const pickedFile = fileInp?.files?.[0];
   if (pickedFile) {
    const uploaded = await this.uploadSingleMediaFile(pickedFile);
    if (uploaded) media = [uploaded];
   } else if (fd.has('media_url')) {
    const urlVal = String(fd.get('media_url') || '').trim();
    media = urlVal ? [{...(cur.media?.[0] || {}), url: urlVal, thumbUrl: urlVal}] : [];
   }
   await this.op({
    type: 'source.update',
    id,
    patch: {
     kind,
     title: String(fd.get('title') || cur.title),
     summary: String(fd.get('summary') || ''),
     body: String(fd.get('body') || ''),
     category: String(fd.get('category') || ''),
     tags,
     status: String(fd.get('status') || cur.status),
     visibility: String(fd.get('visibility') || cur.visibility),
     parentId: String(fd.get('parentId') || '') || null,
     fields,
     media
    }
   });
   this.statusBanner = `Sparade "${String(fd.get('title') || cur.title)}".`;
   this.render();
  });
  this.shell.querySelector('[data-inspector-kind]')?.addEventListener('change', async e => {
   const form = e.target.closest('[data-form="edit-object"]');
   const id = form?.dataset.editId;
   if (!id) return;
   await this.op({type: 'source.update', id, patch: {kind: e.target.value}});
  });
  this.shell.querySelector('[data-duplicate-obj]')?.addEventListener('click', async e => {
   const id = e.currentTarget.dataset.duplicateObj;
   const o = this.doc?.objects?.[id];
   if (!o) return;
   await this.op({
    type: 'source.upsert',
    kind: o.kind,
    title: `${o.title} (kopia)`,
    summary: o.summary,
    body: o.body,
    category: o.category,
    tags: [...(o.tags || [])],
    fields: {...(o.fields || {})},
    media: [...(o.media || [])],
    visibility: o.visibility,
    status: o.status,
    manualCurated: true
   });
   this.statusBanner = `Duplicerade "${o.title}".`;
   this.render();
  });
  this.shell.querySelector('[data-delete-obj]')?.addEventListener('click', async e => {
   const id = e.currentTarget.dataset.deleteObj;
   this.inspectedId = null;
   this.selectedIds.delete(id);
   await this.op({type: 'source.delete', ids: [id]});
  });
  this.shell.querySelector('[data-form="new-view"]')?.addEventListener('submit', async e => {
   e.preventDefault();
   const fd = new FormData(e.target);
   const k = String(fd.get('kind') || '');
   const st = String(fd.get('status') || '');
   const vis = String(fd.get('visibility') || '');
   await this.op({
    type: 'view.upsert',
    view: {
     name: String(fd.get('name') || 'Ny vy'),
     layout: String(fd.get('layout') || 'cards'),
     sort: String(fd.get('sort') || 'newest'),
     filter: {
      kind: k ? [k] : [],
      status: st ? [st] : [],
      visibility: vis ? [vis] : [],
      category: String(fd.get('category') || ''),
      starred: fd.get('starred') === '1'
     }
    }
   });
   this.activeViewId = this.doc?.activeViewId || this.activeViewId;
   this.modalKind = null;
   this.render();
  });
  this.shell.querySelector('[data-form="new-rule"]')?.addEventListener('submit', async e => {
   e.preventDefault();
   const fd = new FormData(e.target);
   const addTags = String(fd.get('addTags') || '')
    .split(',')
    .map(t => t.trim())
    .filter(Boolean);
   await this.op({
    type: 'rule.upsert',
    rule: {
     name: String(fd.get('name') || 'Ny regel'),
     match: {
      kind: String(fd.get('matchKind') || ''),
      titleContains: String(fd.get('titleContains') || ''),
      tag: String(fd.get('matchTag') || '')
     },
     set: {
      category: String(fd.get('setCategory') || ''),
      addTags,
      status: String(fd.get('setStatus') || ''),
      visibility: String(fd.get('setVisibility') || '')
     }
    }
   });
   this.rulesOpen = true;
   this.modalKind = null;
   this.render();
  });
  this.shell.querySelector('[data-form="ingest"]')?.addEventListener('submit', async e => {
   e.preventDefault();
   const rawText = String(new FormData(e.target).get('payload') || '').trim();
   try {
    const parsed = JSON.parse(rawText);
    let ingestedRemote = false;
    if (this.rt && this.getAttribute('server') !== 'local') {
     try {
      const res = await fetch(`${this.server}/api/sources/${encodeURIComponent(this.roomId)}/ingest`, {
       method: 'POST',
       headers: this.authHeaders({'content-type': 'application/json'}),
       credentials: 'same-origin',
       body: JSON.stringify(parsed)
      });
      ingestedRemote = res.ok;
     } catch {
      ingestedRemote = false;
     }
    }
    if (!ingestedRemote) {
     const list = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.objects) ? parsed.objects : [parsed];
     const objects = list
      .filter(o => o && typeof o === 'object')
      .map(o => ({
       kind: o.kind || 'card',
       title: o.title || o.name || 'Importerat objekt',
       summary: o.summary || o.description || '',
       body: o.body || '',
       category: o.category || this.activeCategory || '',
       tags: Array.isArray(o.tags) ? o.tags : [],
       fields: o.fields && typeof o.fields === 'object' ? o.fields : {},
       visibility: o.visibility || 'org',
       status: o.status || 'inbox'
      }));
     if (objects.length) await this.op({type: 'source.upsertBatch', objects});
    }
    this.modalKind = null;
    this.statusBanner = ingestedRemote ? 'Webhook/JSON importerad idempotent.' : 'JSON importerad lokalt.';
    this.render();
   } catch (err) {
    this.statusBanner = err?.message || 'Ogiltig JSON.';
    this.render();
   }
  });
 }
}

if (!customElements.get('emergens-source')) {
 customElements.define('emergens-source', EmergensSource);
}
