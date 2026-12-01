// Webbkomponent <emergens-deck>: Studio | Deck — instant inline-redigering, stegvis avslöjande, live-förflyttningar, effekter & granulär behörighetsstyrning.

import {connectRealtime} from '../../realtime/client.mjs';
import {createCrdtText} from '../../realtime/textCrdt.mjs';
import {qrSvg} from '../../qr/qr.mjs';
import {openContextMenu} from '../../suite/contextMenu.mjs';
import {transferItemsToTargetOps} from '../../suite/convert.mjs';
import {createDocumentBarController} from '../../suite/docBar.mjs';
import {attachRefPicker} from '../../suite/refPicker.mjs';
import {openShareQrModal, resolveShareInfo} from '../../suite/share.mjs';
import {
 applyStudioTheme,
 createSuiteSearchController,
 describeSaveState,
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
 SUITE_SURFACES,
 SUITE_THEMES,
 suiteName,
 toggleSelection,
 toolFullName
} from '../../suite/tokens.mjs';
import {
 applyDeckOp,
 applyDeckPatch,
 canAddSlides,
 canEditSlides,
 computeAutoToc,
 createDeckState,
 DECK_FONTS,
 DECK_LAYOUTS,
 DECK_REVEAL_MODES,
 DECK_TRANSITIONS,
 getDeckContext,
 getDeckMaster,
 getDeckPermissions,
 resolveDeckTokens,
 toIsoDateStockholm
} from '../model.mjs';
import {deckToHtml, deckToMarkdown} from '../report.mjs';
import {DECK_CONNECT_TIMEOUT_MS, describeDeckPendingView, resolveInitialDeckPresenting} from './connectionState.mjs';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]);
const LAYOUT_LABELS = {
 title: 'Titelsida',
 bullets: 'Punktlista / Text',
 split: 'Två kolumner',
 quote: 'Citat / Highlight',
 embed: 'Inbäddat Concept-rum',
 toc: 'Agenda (Auto-TOC)',
 upcoming: 'Kommande aktiviteter',
 spotlight: 'Event-spotlight',
 'qa-live': 'Frågor? (Live Q&A)',
 'kpi-digest': 'Siffror & KPI-kort',
 'source-view': 'Live Source (Galleri / Kort)'
};
const EVENT_SOURCE_LABELS = {
 c3_activity: 'C3',
 c3_food: 'Mat',
 c3_holiday: 'Helgdag',
 outlook: 'Outlook',
 routine: 'Rutin',
 manual: 'Egen'
};
const TRANSITION_LABELS = {
 slide: 'Glid',
 fade: 'Tona',
 zoom: 'Zoom',
 rotate: 'Rotera 3D',
 pixelate: 'Pixelera',
 flip: 'Vänd 3D',
 none: 'Ingen'
};
const REVEAL_LABELS = {
 all: 'Visa allt',
 'top-down': 'Uppifrån & ner',
 pop: 'Poppa fram',
 unblur: 'Skärpa (Unblur)',
 'slide-up': 'Glid upp',
 'zoom-in': 'Zooma in',
 typewriter: 'Skriv in'
};
const FONT_LABELS = {
 consid: 'Consid Sans',
 sans: 'Modern Sans',
 serif: 'Klassisk Serif',
 mono: 'Monospace'
};
const RX_EMOJIS = ['👏', '🔥', '💡', '❤️', '🚀'];

export class EmergensDeck extends HTMLElement {
 constructor() {
  super();
  this.root = this.attachShadow({mode: 'open'});
  this.doc = null;
  this.me = null;
  this.rt = null;
  this.localSlideId = null;
  this.presenting = false;
  this.modalKind = null; // null | 'edit' | 'master' | 'context' | 'upcoming' | 'slash' | 'qa' | 'report' | 'facilitate'
  this.reportTab = 'html';
  this.slashQuery = '';
  this.upcomingSyncing = false;
  this.upcomingStatus = null;
  this.lastRxIds = new Set();
  this.lastAnimatedSlideId = null;
  this.dragBlock = null;
  this.dragThumbId = null;
  this.resizeMode = 'global'; // 'global' | 'slide'
  this.showEffectsBar = false;
  this.undoStack = [];
  this.redoStack = [];
  this.saveState = 'saved';
  this.docAccess = null;
  this.docBar = null;
  this.docBarEl = null;
  this.timerInterval = null;
  this.localTheme = null;
  this.themePopOpen = false;
  this.connectTimedOut = false;
  this.connectError = '';
  this.rescueCreating = false;
  this._connectTimer = null;
  this.selectedIds = new Set();
  this._searchCtrl = null;
  this._searchCursor = 0;
  this.sourceViewCache = new Map();
  this.sourceViewFetching = new Set();
  this.availableSources = null;
  this.availableSourcesLoading = false;
  this.graphResolved = new Map();
  this._graphPending = new Set();
  this._crdtMap = new Map();
  this._onKeyDown = e => this.handleKeyDown(e);
 }

 graphHeaders() {
  const h = {'content-type': 'application/json'};
  const tkt = this.getAttribute('ticket') || '';
  const adm = this.getAttribute('admin-key') || localStorage.getItem(`emergens.board.admin.${this.roomId}`) || '';
  if (tkt) h.authorization = `Bearer ${tkt}`;
  if (adm) h['x-admin-key'] = adm;
  return h;
 }

 async resolveGraphTokensAsync(tokens = []) {
  const missing = tokens.filter(t => !this.graphResolved.has(t) && !this._graphPending.has(t));
  if (!missing.length) return;
  for (const t of missing) this._graphPending.add(t);
  try {
   let changed = false;
   for (const raw of missing) {
    const isMustache = raw.startsWith('{{') && raw.endsWith('}}');
    const expr = isMustache ? raw.slice(2, -2) : raw;
    const res = await fetch(`${this.server}/api/graph/eval`, {
     method: 'POST',
     headers: this.graphHeaders(),
     body: JSON.stringify({expr})
    });
    const data = await res.json().catch(() => null);
    if (data?.matched) {
     this.graphResolved.set(raw, data.display ?? '');
     changed = true;
    } else {
     this.graphResolved.set(raw, raw);
    }
   }
   if (changed) this.render();
  } catch {
   // Ignorera offline-fel tills nästa push/render
  } finally {
   for (const t of missing) this._graphPending.delete(t);
  }
 }

 async fetchLiveSourceView(binding, {force = false} = {}) {
  if (!binding?.sourceId || binding.mode === 'snapshot') return;
  const viewId = binding.viewId || 'v_approved';
  const cacheKey = `${binding.sourceId}:${viewId}:${binding.limit || 12}`;
  if (!force && (this.sourceViewFetching.has(cacheKey) || this.sourceViewCache.has(cacheKey))) return;
  this.sourceViewFetching.add(cacheKey);
  try {
   const headers = {};
   const tkt = this.getAttribute('ticket') || '';
   const adm = localStorage.getItem(`emergens.board.admin.${binding.sourceId}`) || '';
   if (tkt) headers.authorization = `Bearer ${tkt}`;
   if (adm) headers['x-admin-key'] = adm;
   const limitParam = binding.limit ? `?limit=${encodeURIComponent(binding.limit)}` : '';
   const res = await fetch(`${this.server}/api/sources/${encodeURIComponent(binding.sourceId)}/views/${encodeURIComponent(viewId)}${limitParam}`, {
    headers
   });
   const data = await res.json().catch(() => ({}));
   this.sourceViewCache.set(cacheKey, {
    ok: res.ok,
    items: Array.isArray(data.items) ? data.items : [],
    title: data.title || '',
    error: res.ok ? '' : data.error || 'Kunde inte hämta Source-vy.',
    fetchedAt: Date.now()
   });
  } catch (err) {
   this.sourceViewCache.set(cacheKey, {
    ok: false,
    items: [],
    error: err?.message || 'Nätverksfel.',
    fetchedAt: Date.now()
   });
  } finally {
   this.sourceViewFetching.delete(cacheKey);
   this.render();
  }
 }

 async loadAvailableSources({force = false} = {}) {
  if (!force && (this.availableSourcesLoading || Array.isArray(this.availableSources))) return;
  this.availableSourcesLoading = true;
  try {
   const headers = {};
   const tkt = this.getAttribute('ticket') || '';
   if (tkt) headers.authorization = `Bearer ${tkt}`;
   const res = await fetch(`${this.server}/api/sources`, {
    headers,
    credentials: 'same-origin'
   });
   const list = res.ok ? await res.json().catch(() => []) : [];
   this.availableSources = Array.isArray(list) ? list : [];
  } catch {
   this.availableSources = [];
  } finally {
   this.availableSourcesLoading = false;
   if (this.modalKind === 'edit') this.render();
  }
 }

 activeThemeId() {
  return normalizeStudioThemeId(this.localTheme || this.doc?.theme || this.getAttribute('theme') || 'space');
 }

 setThemeInstant(id) {
  const normalized = normalizeStudioThemeId(id);
  this.localTheme = normalized;
  this.themePopOpen = false;
  if (this.shell) applyStudioTheme(this.shell, normalized);
  this.dispatchEvent(
   new CustomEvent('studio-theme-change', {
    bubbles: true,
    composed: true,
    detail: {theme: normalized}
   })
  );
  if (this.isAdmin && this.doc) void this.op({type: 'deck.theme', theme: normalized});
  this.render();
 }

 static get observedAttributes() {
  return ['room', 'theme', 'mode', 'surface', 'office-name'];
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

 get canEdit() {
  return canEditSlides(this.doc, this.me);
 }

 get canInteractiveEdit() {
  return this.canEdit && !this.presenting;
 }

 get master() {
  return getDeckMaster(this.doc);
 }

 get canAdd() {
  return canAddSlides(this.doc, this.me);
 }

 get perms() {
  return getDeckPermissions(this.doc);
 }

 connectedCallback() {
  if (!this._initialized) {
   this._initialized = true;
   const link = document.createElement('link');
   link.rel = 'stylesheet';
   link.href = new URL('./deck.css', import.meta.url).href;
   const suiteLink = document.createElement('link');
   suiteLink.rel = 'stylesheet';
   suiteLink.href = new URL('../../suite/suite.css', import.meta.url).href;
   this.root.append(suiteLink, link);
   this.docBarEl = document.createElement('div');
   this.docBarEl.className = 'suite-docbar';
   this.shell = document.createElement('div');
   this.shell.className = 'deck has-docbar';
   this.root.append(this.docBarEl, this.shell);
   this.docBar = createDocumentBarController({
    mountEl: this.docBarEl,
    popoverHostEl: this.root,
    tool: 'deck',
    getRoomId: () => this.roomId,
    getServer: () => this.server,
    getAdminKey: () => this.getAttribute('admin-key') || localStorage.getItem(`emergens.board.admin.${this.roomId}`) || '',
    getTicket: () => this.getAttribute('ticket') || '',
    getTitle: () => this.doc?.title || 'Concept | Deck',
    getAccess: () => this.docAccess,
    getSaveState: () => this.saveState || 'saved',
    getShareUrl: () => this.getAttribute('share-url') || '',
    isAdmin: () => Boolean(this.isAdmin),
    onRename: title => {
     if (title && title !== this.doc?.title) void this.op({type: 'deck.title', title});
    },
    onExport: () => {
     this.modalKind = 'report';
     this.render();
    },
    onAccessChanged: access => {
     this.docAccess = access;
     this.docBar?.sync();
    }
   });
   this._searchCtrl = createSuiteSearchController({
    mountEl: this.root,
    placeholder: 'Sök slides, rubriker, punkter, talaranteckningar…',
    types: [
     {id: 'all', label: 'Alla'},
     {id: 'title', label: 'Titel'},
     {id: 'bullets', label: 'Punktlista'},
     {id: 'split', label: 'Kolumner'},
     {id: 'quote', label: 'Citat'},
     {id: 'embed', label: 'Inbäddat'}
    ],
    getPeople: () => this.getSearchPeople(),
    onChange: () => {
     this._searchCursor = 0;
     this.applySearchState();
    },
    onStepMatch: idx => this.focusSearchMatch(idx),
    onClose: () => this.applySearchState()
   });
  }
  globalThis.addEventListener('keydown', this._onKeyDown, true);
  this.timerInterval = setInterval(() => this.updateTimerChip(), 1000);
  if (this.roomId && !this.rt) this.connect();
  else if (!this.doc) this.initLocalDoc();
  else this.render();
 }

 openSearch() {
  this._searchCtrl?.open();
 }

 openFinder() {
  if (!this.shell || !this.doc) return;
  openMagicFinder({
   mountEl: this.root,
   targetTool: 'deck',
   apiBase: `${this.server}/tools/live-studio`,
   getSourceDocs: () => {
    const docs = [
     {
      tool: 'deck',
      roomId: this.roomId,
      title: this.doc.title,
      doc: this.doc
     }
    ];
    this.dispatchEvent(
     new CustomEvent('studio-query-sources', {
      bubbles: true,
      composed: true,
      detail: {docs}
     })
    );
    return docs;
   },
   onInsert: async (prepared, mode) => {
    const ops = transferItemsToTargetOps('deck', prepared, {
     targetDoc: this.doc,
     liveLink: mode === 'live'
    });
    for (const op of ops) await this.op(op);
   }
  });
 }

 getSearchPeople() {
  const map = new Map();
  for (const s of this.doc?.slides || []) {
   if (s.authorName) map.set(s.authorId || s.authorName, s.authorName);
  }
  return [...map.entries()].map(([id, name]) => ({id, name}));
 }

 applySearchState() {
  if (!this.shell || !this._searchCtrl || !this.doc) return;
  const active = this._searchCtrl.isActive();
  const f = this._searchCtrl.getState();
  this.shell.dataset.searchActive = active ? 'on' : 'off';
  this.shell.dataset.searchMode = f.mode || 'dim';
  const slides = this.doc.slides || [];
  const thumbs = [...this.shell.querySelectorAll('.deck-thumb[data-goto]')];
  const matched = [];
  for (const el of thumbs) {
   const s = slides.find(x => x.id === el.dataset.goto);
   if (!s) continue;
   const searchText = [s.title, s.subtitle, s.body, ...(s.bullets || []), s.notes].filter(Boolean).join(' ');
   const ok =
    !active ||
    matchesSearchFilter(
     {
      searchText,
      type: s.layout || 'bullets',
      authorId: s.authorId || s.authorName,
      authorName: s.authorName
     },
     f
    );
   el.dataset.searchMatch = ok ? 'true' : 'false';
   delete el.dataset.searchCurrent;
   if (ok) matched.push({id: s.id, el});
  }
  this._searchCtrl.setStats(active ? matched.length : 0, slides.length, this._searchCursor);
  if (active && matched.length) {
   const cur = matched[Math.min(this._searchCursor, matched.length - 1)];
   cur.el.dataset.searchCurrent = 'true';
  }
 }

 focusSearchMatch(idx) {
  this._searchCursor = idx;
  this.applySearchState();
  const cur = this.shell?.querySelector('[data-search-current="true"]');
  const id = cur?.dataset?.goto;
  if (id) {
   if (this.isAdmin) void this.op({type: 'slide.goto', slideId: id});
   else {
    this.localSlideId = id;
    this.render();
   }
  }
 }

 renderBulkBar() {
  const wrap = this.shell?.querySelector('.deck-bulk-wrap');
  if (!wrap || !this.doc) return;
  const slides = this.doc.slides || [];
  const ids = [...this.selectedIds].filter(id => slides.some(s => s.id === id));
  if (ids.length < 2) {
   wrap.hidden = true;
   wrap.innerHTML = '';
   return;
  }
  const actions = [
   ...(this.canInteractiveEdit
    ? [
       {
        id: 'dup',
        label: 'Duplicera',
        title: 'Duplicera markerade slides'
       }
      ]
    : []),
   {
    id: 'to-board',
    label: '-> Board',
    title: 'Skicka markerade slides till Board'
   },
   ...(this.isAdmin && slides.length - ids.length >= 1
    ? [
       {
        id: 'delete',
        label: 'Ta bort',
        danger: true,
        title: 'Ta bort markerade slides'
       }
      ]
    : [])
  ];
  wrap.hidden = false;
  wrap.innerHTML = `<div class="suite-bulk-bar">${renderBulkBarHtml({count: ids.length, unitLabel: 'slides markerade', actions})}</div>`;
  wrap.onclick = e => {
   e.stopPropagation();
   const act = e.target.closest('[data-bulk-act]')?.dataset.bulkAct;
   if (!act) return;
   const selectedSlides = ids.map(id => slides.find(s => s.id === id)).filter(Boolean);
   if (act === 'clear') {
    this.selectedIds = new Set();
    this.render();
   } else if (act === 'dup' && this.canInteractiveEdit) {
    for (const s of selectedSlides) {
     this.op({
      type: 'slide.add',
      afterId: s.id,
      slide: {
       ...structuredClone(s),
       id: undefined,
       liveRef: undefined,
       title: `${s.title} (kopia)`
      }
     });
    }
    this.selectedIds = new Set();
   } else if (act === 'to-board') {
    this.sendSlidesTo('whiteboard', selectedSlides);
   } else if (act === 'delete' && this.isAdmin) {
    this.selectedIds = new Set();
    for (const id of ids) {
     if ((this.doc?.slides?.length ?? 0) > 1) this.op({type: 'slide.delete', slideId: id});
    }
   }
  };
 }

 disconnectedCallback() {
  globalThis.removeEventListener('keydown', this._onKeyDown, true);
  clearInterval(this.timerInterval);
  this.clearConnectTimer();
  this.docBar?.destroy?.();
  this.docBar = null;
  this.rt?.close?.();
  this.rt = null;
 }

 clearConnectTimer() {
  if (this._connectTimer) {
   clearTimeout(this._connectTimer);
   this._connectTimer = null;
  }
 }

 initLocalDoc() {
  this.clearConnectTimer();
  this.rt?.close?.();
  this.rt = null;
  this.connectTimedOut = false;
  this.connectError = '';
  this.rescueCreating = false;
  this.me = {id: 'local', name: this.getAttribute('name') || 'Jag', role: 'admin', color: '#38bdf8'};
  this.doc = createDeckState({
   id: this.roomId || 'deck_local',
   title: this.getAttribute('title') || 'Concept | Deck',
   template: this.getAttribute('template') || 'blank',
   officeName: this.officeFallback
  });
  this.localSlideId = this.doc.activeSlideId || this.doc.slides?.[0]?.id || null;
  this.saveState = 'local';
  this.render();
 }

 attributeChangedCallback(name, oldVal, newVal) {
  if (name === 'room') {
   if (oldVal !== newVal && this.isConnected) {
    if (newVal) this.connect();
    else this.initLocalDoc();
   }
  } else {
   if (name === 'theme' && newVal) this.localTheme = null;
   if (this.doc || this.connectTimedOut || this.connectError) this.render();
  }
 }

 connect() {
  this.rt?.close?.();
  this.clearConnectTimer();
  this.connectTimedOut = false;
  this.connectError = '';
  this.rescueCreating = false;
  this.presenting = resolveInitialDeckPresenting({
   inStudio: this.hasAttribute('in-studio'),
   search: globalThis.location?.search || ''
  });
  if (!this.roomId) {
   this.initLocalDoc();
   return;
  }
  this._connectTimer = setTimeout(() => {
   this._connectTimer = null;
   if (!this.doc && !this.connectError) {
    this.connectTimedOut = true;
    this.render();
   }
  }, DECK_CONNECT_TIMEOUT_MS);
  this._connectTimer.unref?.();
  if (!this.doc) this.render();

  const wsBase = this.server.replace(/^http/, 'ws');
  const ticket = this.getAttribute('ticket') || undefined;
  const adminKey = this.getAttribute('admin-key') || localStorage.getItem(`emergens.board.admin.${this.roomId}`) || undefined;
  const name = this.getAttribute('name') || localStorage.getItem('emergens.board.name') || 'Deltagare';
  let rt;
  try {
   rt = connectRealtime({
    url: `${wsBase}/ws`,
    room: this.roomId,
    hello: {tool: 'deck', ticket, adminKey, name},
    reducer: {
     apply: (doc, op, me) => applyDeckOp(doc, op, me),
     patch: applyDeckPatch
    }
   });
  } catch (err) {
   this.clearConnectTimer();
   this.connectError = String(err?.message || 'Kunde inte öppna realtidsanslutning.');
   this.connectTimedOut = true;
   this.render();
   return;
  }
  this.rt = rt;
  rt.on('welcome', (msg, initialDoc) => {
   this.clearConnectTimer();
   this.connectTimedOut = false;
   this.connectError = '';
   const doc = initialDoc ?? msg?.doc ?? null;
   this.me = rt.me || msg?.you || null;
   this.docAccess = msg?.meta?.access ?? this.docAccess;
   this.doc = doc;
   const saved = loadViewState(this.roomId);
   const validSavedSlide = saved.localSlideId && doc?.slides?.some(s => s.id === saved.localSlideId) ? saved.localSlideId : null;
   this.localSlideId = validSavedSlide || this.doc?.activeSlideId || this.doc?.slides?.[0]?.id || null;
   if (saved.resizeMode === 'slide' || saved.resizeMode === 'global') this.resizeMode = saved.resizeMode;
   for (const r of this.doc?.reactions ?? []) this.lastRxIds.add(r.id);
   this.render();
  });
  rt.on('doc', doc => {
   this.clearConnectTimer();
   this.connectTimedOut = false;
   this.connectError = '';
   // Avoid wiping active inline typing if user is editing inside shadow DOM
   const activeInline = this.root.activeElement?.dataset?.inlineField;
   this.doc = doc;
   if (!this.localSlideId || !this.doc?.slides?.some(s => s.id === this.localSlideId)) {
    this.localSlideId = this.doc?.activeSlideId || this.doc?.slides?.[0]?.id || null;
   }
   this.checkNewReactions();
   this.dispatchEvent(
    new CustomEvent('studio-source-updated', {
     bubbles: true,
     composed: true,
     detail: {sourceTool: 'deck', sourceRoomId: this.roomId, doc}
    })
   );
   if (!activeInline) this.render();
  });
  rt.on('error', message => {
   if (this.doc) return;
   this.clearConnectTimer();
   this.connectError = String(message || 'Kunde inte ansluta till presentationen.');
   this.render();
  });
  rt.on('status', st => {
   if (this.doc) return;
   if (st === 'rejected') {
    this.clearConnectTimer();
    if (!this.connectError) this.connectError = 'Åtkomst nekad eller ogiltig biljett.';
    this.render();
   } else if (st === 'closed' && !this.connectError) {
    this.clearConnectTimer();
    this.connectError = 'Anslutningen avbröts.';
    this.render();
   } else if (st === 'reconnecting' && !this.connectError && !this.connectTimedOut) {
    this.clearConnectTimer();
    this._connectTimer = setTimeout(() => {
     this._connectTimer = null;
     if (!this.doc && !this.connectError) {
      this.connectError = 'Kunde inte nå realtidsservern lokalt. Kontrollera anslutningen eller fortsätt lokalt.';
      this.connectTimedOut = true;
      this.render();
     }
    }, 900);
    this._connectTimer.unref?.();
   }
  });
  rt.on('signal', (kind, data) => {
   if (kind === 'access-changed' && data?.access) {
    this.docAccess = data.access;
    this.docBar?.sync();
   } else if (kind === 'source-updated' && data?.sourceId) {
    for (const k of [...this.sourceViewCache.keys()]) {
     if (k.startsWith(`${data.sourceId}:`)) this.sourceViewCache.delete(k);
    }
    for (const s of this.doc?.slides || []) {
     if (s.sourceBinding?.sourceId === data.sourceId && s.sourceBinding?.mode !== 'snapshot') {
      void this.fetchLiveSourceView(s.sourceBinding, {force: true});
     }
    }
   }
  });
  rt.on('ref-update', msg => {
   if (Array.isArray(msg?.updates) && msg.updates.length) {
    for (const u of msg.updates) {
     if (u?.raw) this.graphResolved.set(u.raw, u.display ?? '');
    }
    this.render();
   }
  });
  rt.on('crdt', msg => {
   const sep = String(msg?.key || '').indexOf(':');
   if (sep <= 0 || !this.doc?.slides) return;
   const slideId = msg.key.slice(0, sep);
   const field = msg.key.slice(sep + 1);
   const slide = this.doc.slides.find(s => s.id === slideId);
   if (!slide) return;
   let crdt = this._crdtMap.get(msg.key);
   if (!crdt) {
    crdt = createCrdtText({clientId: this.me?.id || `dk_${Math.random().toString(36).slice(2, 7)}`, initialText: slide[field] ?? ''});
    this._crdtMap.set(msg.key, crdt);
   }
   const res = crdt.applyUpdate(msg.ops || []);
   if (res.changed || (msg.op === 'sync' && typeof msg.text === 'string' && crdt.toString() !== slide[field])) {
    slide[field] = crdt.toString();
    const activeEl = this.root?.activeElement;
    if (activeEl?.dataset?.inlineField === field && this.activeSlide()?.id === slideId) {
     activeEl.textContent = slide[field];
    } else {
     this.render();
    }
   }
  });
  rt.on('batch', info => {
   if (!info?.batchId) return;
   this.undoStack.push({
    kind: 'batch',
    batchId: info.batchId,
    label: info.label || 'Batch'
   });
   this.redoStack = [];
   this.render();
  });
  rt.on('saveState', st => {
   this.saveState = st || 'saved';
   this.updateSaveUi();
  });
 }

 async createNewDeckFromRescue() {
  if (this.rescueCreating) return;
  this.rescueCreating = true;
  this.connectError = '';
  this.render();
  try {
   const res = await fetch(`${this.server}/api/decks`, {
    method: 'POST',
    headers: {'content-type': 'application/json'},
    body: JSON.stringify({title: 'Ny presentation'})
   });
   const data = await res.json().catch(() => ({}));
   if (!res.ok || !data?.id) throw new Error(data?.error || 'Kunde inte skapa ny Deck.');
   if (data.adminKey) localStorage.setItem(`emergens.board.admin.${data.id}`, data.adminKey);
   this.doc = null;
   this.connectTimedOut = false;
   this.connectError = '';
   this.rescueCreating = false;
   if (!this.hasAttribute('in-studio') && globalThis.history?.replaceState) {
    const base = document.querySelector('meta[name=emergens-base]')?.content ?? '';
    globalThis.history.replaceState(null, '', `${base}/d/${data.id}`);
   }
   this.setAttribute('room', data.id);
  } catch (err) {
   this.rescueCreating = false;
   this.connectTimedOut = true;
   this.connectError = String(err?.message || 'Kunde inte nå servern för att skapa en ny Deck.');
   this.render();
  }
 }

 emitActivity() {
  this.dispatchEvent(
   new CustomEvent('studio-activity', {
    bubbles: true,
    composed: true,
    detail: {sourceTool: 'deck', sourceRoomId: this.roomId}
   })
  );
 }

 get officeFallback() {
  return this.getAttribute('office-name') || '';
 }

 get deckContext() {
  return getDeckContext(this.doc, this.officeFallback);
 }

 tok(val, slide = null, idx = 0) {
  const total = (this.doc?.slides ?? []).length || 1;
  let out = resolveDeckTokens(val, this.doc, {
   fallbackOfficeName: this.officeFallback,
   slideNumber: idx + 1,
   slideTotal: total,
   sectionName: slide?.sectionGroup || ''
  });
  if (typeof out === 'string' && (out.includes('{{') || out.includes('[[ref:') || out.includes('@konst.'))) {
   const uncached = [];
   out = out.replace(/\{\{[\s\S]*?\}\}|\[\[ref:(?:ark|konst):[^\]]+\]\]|@konst\.[a-zA-ZåäöÅÄÖ_][a-zA-Z0-9åäöÅÄÖ_.-]*/gi, match => {
    if (this.graphResolved.has(match)) return this.graphResolved.get(match);
    if (
     match.startsWith('[[ref:') ||
     match.startsWith('@konst.') ||
     /\[\[ref:|ref:(?:ark|konst):|Ark@|@?konst\.|\b(?:count|antal|filter|filtrera|sum|summa|avg|average|medel|min|max|first|första|join|sammanfoga|round|avrunda)\s*\(/i.test(
      match
     )
    ) {
     uncached.push(match);
    }
    return match;
   });
   if (uncached.length) void this.resolveGraphTokensAsync(uncached);
  }
  return out;
 }

 resolveUpcomingDisplay(slide) {
  const b = slide?.dataBinding;
  if (!b) return [];
  const byUid = new Map();
  for (const it of b.cachedItems ?? []) byUid.set(it.uid, it);
  for (const it of b.manualItems ?? []) byUid.set(it.uid, it);
  const selected = (b.selectedUids ?? []).map(uid => byUid.get(uid)).filter(Boolean);
  const list = selected.length ? selected : (b.manualItems ?? []);
  return [...list].sort((a, x) => String(a.date || '9999').localeCompare(String(x.date || '9999')));
 }

 makeSnapshot() {
  return structuredClone({
   title: this.doc.title,
   theme: this.doc.theme,
   master: this.doc.master,
   context: this.doc.context,
   slides: this.doc.slides,
   activeSlideId: this.doc.activeSlideId
  });
 }

 async op(op, {skipHistory = false} = {}) {
  if (!this.doc) return;
  this.emitActivity();
  let nextOp = op;
  const nonUndoable = ['slide.goto', 'slide.step', 'reaction.send', 'qa.add', 'qa.resolve', 'qa.delete', 'deck.restore'];
  if (!skipHistory && !nonUndoable.includes(op.type)) {
   this.undoStack.push(this.makeSnapshot());
   if (this.undoStack.length > 40) this.undoStack.shift();
   this.redoStack = [];
  }
  if (op.type === 'slide.add' && !op.slideId && !op.slide?.id) {
   const slideId = `s_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
   nextOp = {...op, slideId, slide: {...(op.slide || {}), id: slideId}};
  }
  if (nextOp.type === 'slide.goto' || nextOp.type === 'slide.add' || nextOp.type === 'slide.delete') {
   this.localSlideId = nextOp.slideId ?? nextOp.slide?.id ?? this.doc.activeSlideId;
  }
  if (!this.rt) {
   const res = applyDeckOp(this.doc, nextOp, this.me || {id: 'local', role: 'admin'});
   if (res.ok) {
    this.doc = res.state;
    this.render();
   }
   return;
  }
  await this.rt?.op?.(nextOp);
  if (!this.rt?.flushNow && this.saveState === 'saved') {
   this.saveState = 'dirty';
   this.updateSaveUi();
  }
 }

 updateSaveUi() {
  this.docBar?.sync();
  const btn = this.shell?.querySelector('[data-act="save"]');
  if (!btn) return;
  const ui = describeSaveState(this.saveState);
  btn.dataset.saveState = this.saveState || 'saved';
  btn.title = ui.title;
  const span = btn.querySelector('span');
  if (span) span.textContent = ui.label;
 }

 async saveNow() {
  if (!this.rt) return false;
  if (typeof this.rt.flushNow === 'function') {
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
  this.saveState = 'saved';
  this.updateSaveUi();
  return true;
 }

 async undo() {
  if (!this.canInteractiveEdit || this.undoStack.length === 0) return;
  const prev = this.undoStack.pop();
  if (prev?.kind === 'batch') {
   const res = await this.rt?.undoBatch?.(prev.batchId);
   if (res?.ok !== false) this.redoStack.push(prev);
   else this.undoStack.push(prev);
   return;
  }
  this.redoStack.push(this.makeSnapshot());
  await this.op({type: 'deck.restore', snapshot: prev}, {skipHistory: true});
 }

 async redo() {
  if (!this.canInteractiveEdit || this.redoStack.length === 0) return;
  const next = this.redoStack.pop();
  if (next?.kind === 'batch') {
   const res = await this.rt?.redoBatch?.(next.batchId);
   if (res?.ok !== false) this.undoStack.push(next);
   else this.redoStack.push(next);
   return;
  }
  this.undoStack.push(this.makeSnapshot());
  await this.op({type: 'deck.restore', snapshot: next}, {skipHistory: true});
 }

 get currentSlideId() {
  if (!this.doc?.slides?.length) return null;
  if (this.perms.navMode === 'follow' && !this.isAdmin) return this.doc.activeSlideId;
  if (this.localSlideId && this.doc.slides.some(s => s.id === this.localSlideId)) return this.localSlideId;
  return this.doc.activeSlideId || this.doc.slides[0].id;
 }

 getRevealTotal(slide) {
  if (!slide || slide.revealMode === 'all') return 0;
  if (slide.layout === 'bullets') {
   return String(slide.body || '')
    .split('\n')
    .filter(l => l.trim()).length;
  }
  if (slide.layout === 'toc') {
   return computeAutoToc(this.doc, {
    tocSlideId: slide.id,
    fallbackOfficeName: this.officeFallback
   }).items.length;
  }
  if (slide.layout === 'upcoming') return this.resolveUpcomingDisplay(slide).length;
  if (slide.layout === 'kpi-digest') {
   const bulletCount = String(slide.body || '')
    .split('\n')
    .filter(l => l.trim()).length;
   return (slide.kpis?.length || 0) + bulletCount;
  }
  if (slide.layout === 'spotlight') return slide.spotlight?.facts?.length || 1;
  if (slide.layout === 'split') return 2;
  if (slide.layout === 'title') return slide.subtitle ? 1 : 0;
  if (slide.layout === 'quote') return 1;
  return 0;
 }

 stepReveal(delta) {
  const slide = this.doc?.slides?.find(s => s.id === this.currentSlideId);
  if (!slide || slide.revealMode === 'all') return false;
  const total = this.getRevealTotal(slide);
  const cur = slide.revealStep ?? 0;
  const next = Math.max(0, Math.min(total, cur + delta));
  if (next === cur) return false;
  this.op({type: 'slide.step', slideId: slide.id, step: next});
  return true;
 }

 stepForward() {
  if (this.stepReveal(1)) return;
  this.stepSlide(1);
 }

 stepSlide(delta) {
  if (!this.doc?.slides?.length) return;
  if (this.perms.navMode === 'follow' && !this.isAdmin) return;
  const idx = this.doc.slides.findIndex(s => s.id === this.currentSlideId);
  const next = this.doc.slides[Math.max(0, Math.min(this.doc.slides.length - 1, idx + delta))];
  if (!next) return;
  if (this.isAdmin) this.op({type: 'slide.goto', slideId: next.id});
  else {
   this.localSlideId = next.id;
   this.render();
  }
  saveViewState(this.roomId, {localSlideId: next.id});
 }

 handleKeyDown(e) {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
   e.preventDefault();
   void this.saveNow();
   return;
  }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
   const path = e.composedPath?.() ?? [];
   if (path.includes(this) || this.presenting || !this.hasAttribute('in-studio')) {
    e.preventDefault();
    e.stopPropagation();
    this.openSearch();
    return;
   }
  }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
   const path = e.composedPath?.() ?? [];
   if (path.includes(this) || this.presenting || !this.hasAttribute('in-studio')) {
    e.preventDefault();
    e.stopPropagation();
    this.openFinder();
    return;
   }
  }
  if (e.key === 'Escape') {
   if (this.modalKind) {
    e.preventDefault();
    e.stopPropagation();
    this.modalKind = null;
    this.render();
    return;
   }
   if (this.presenting) {
    e.preventDefault();
    e.stopPropagation();
    this.presenting = false;
    this.render();
    return;
   }
   if (this.selectedIds.size) {
    this.selectedIds = new Set();
    this.render();
    return;
   }
  }
  const path = e.composedPath?.() ?? [];
  const activeEl = path[0];
  const tag = activeEl?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || activeEl?.isContentEditable) return;
  if (!this.presenting && !this.modalKind && this.hasAttribute('in-studio') && !path.includes(this)) return;
  if (!this.presenting && !this.modalKind && path.some(el => el instanceof Element && el !== this && /^EMERGENS-/.test(el.tagName))) return;

  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
   e.preventDefault();
   this.undo();
   return;
  }
  if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey))) {
   e.preventDefault();
   this.redo();
   return;
  }

  // Pil upp/ner = bläddra mellan objekt; Pil höger/vänster = byta slide
  if (e.key === 'ArrowDown') {
   e.preventDefault();
   this.stepReveal(1);
  } else if (e.key === 'ArrowUp') {
   e.preventDefault();
   this.stepReveal(-1);
  } else if (e.key === 'ArrowRight' || e.key === 'PageDown') {
   e.preventDefault();
   this.stepSlide(1);
  } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
   e.preventDefault();
   this.stepSlide(-1);
  } else if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey && !this.presenting && !this.modalKind && this.canAdd) {
   e.preventDefault();
   this.modalKind = 'slash';
   this.slashQuery = '';
   this.render();
  }
 }

 checkNewReactions() {
  const floats = this.shell?.querySelector('.deck-floats');
  for (const r of this.doc?.reactions ?? []) {
   if (this.lastRxIds.has(r.id)) continue;
   this.lastRxIds.add(r.id);
   if (floats) {
    const el = document.createElement('span');
    el.className = 'deck-float';
    el.textContent = r.emoji;
    el.style.left = `${15 + Math.random() * 70}%`;
    floats.append(el);
    setTimeout(() => el.remove(), 2200);
   }
  }
 }

 updateTimerChip() {
  const chip = this.shell?.querySelector('[data-deck-timer]');
  if (!chip || !this.doc) return;
  if (!this.doc.timer?.endsAt) {
   chip.hidden = true;
   return;
  }
  const left = Math.max(0, this.doc.timer.endsAt - Date.now());
  chip.hidden = false;
  chip.textContent = left > 0 ? `⏱ ${formatTimerMs(left)}` : '⏱ Tiden är ute!';
 }

 blockAttrs(slide, key) {
  const off = slide?.offsets?.[key] ?? {x: 0, y: 0};
  const cls = `deck-block ${this.canInteractiveEdit ? 'can-drag' : ''}`;
  const style = off.x || off.y ? `style="transform:translate(${off.x}px, ${off.y}px)"` : '';
  return `class="${cls}" data-drag-block="${key}" ${style}`;
 }

 gripHtml(key) {
  return this.canInteractiveEdit ? `<span class="deck-drag-grip" data-grip="${key}" title="Dra för att flytta blocket live" aria-hidden="true">⋮⋮</span>` : '';
 }

 objFxBtn(slide, key) {
  if (!this.canInteractiveEdit) return '';
  const cur = slide?.blockEffects?.[key];
  const label = cur ? `✨ ${REVEAL_LABELS[cur] ?? cur}` : '✨ Effekt';
  return `<button type="button" class="deck-obj-fx-btn" data-obj-fx="${esc(key)}" title="Byt innehållseffekt för just detta objekt">${esc(label)}</button>`;
 }

 inlineAttrs(field, placeholder = '', rawValue = null) {
  const ph = placeholder ? ` data-placeholder="${esc(placeholder)}"` : '';
  const raw = rawValue !== null ? ` data-raw-value="${esc(rawValue)}"` : '';
  return this.canInteractiveEdit ? `contenteditable="plaintext-only" data-inline-field="${field}"${ph}${raw} title="Klicka för att redigera direkt"` : '';
 }

 async syncUpcomingEvents(slide) {
  if (!slide || slide.layout !== 'upcoming' || this.upcomingSyncing) return;
  const ctx = this.deckContext;
  const b = slide.dataBinding || {};
  const from = ctx.meetingDate || toIsoDateStockholm(new Date());
  const d = new Date(`${from}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + (b.horizonDays || 60));
  const to = d.toISOString().slice(0, 10);
  const url = `${this.server}/api/data-sources/c3_upcoming_events?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}&include_outlook=${b.includeOutlook !== false ? '1' : '0'}`;
  this.upcomingSyncing = true;
  this.upcomingStatus = null;
  this.render();
  try {
   const res = await fetch(url, {
    headers: {Accept: 'application/json'},
    credentials: 'same-origin'
   });
   if (!res.ok) throw new Error(`HTTP ${res.status}`);
   const data = await res.json();
   const items = Array.isArray(data?.items) ? data.items : [];
   const hadPrevSelection = (b.selectedUids?.length ?? 0) > 0 || Boolean(b.lastSyncedAt);
   const prevSet = new Set(b.selectedUids ?? []);
   const nextSelected = hadPrevSelection
    ? items
       .filter(it => prevSet.has(it.uid))
       .map(it => it.uid)
       .concat((b.manualItems ?? []).map(m => m.uid).filter(uid => prevSet.has(uid)))
    : items.filter(it => it.defaultSelected !== false).map(it => it.uid);
   const uniqueSelected = [...new Set(nextSelected)];
   this.upcomingSyncing = false;
   this.upcomingStatus = `${items.length} händelser hämtade`;
   await this.op({
    type: 'slide.update',
    slideId: slide.id,
    patch: {
     dataBinding: {
      ...b,
      cachedItems: items,
      selectedUids: uniqueSelected,
      lastSyncedAt: new Date().toISOString()
     }
    }
   });
  } catch (err) {
   this.upcomingSyncing = false;
   this.upcomingStatus = `Kunde inte synka C3 (${err?.message || 'offline'}) — använd "+ Lägg till egen rad".`;
   this.render();
  }
 }

 getShareJoinUrl() {
  return resolveShareInfo({
   roomId: this.roomId,
   tool: 'deck',
   server: this.server,
   shareUrl: this.getAttribute('share-url') || '',
   code: this.getAttribute('room-code') || ''
  }).joinUrl;
 }

 slideToTransferItem(slide) {
  if (!slide) return null;
  const lines =
   slide.layout === 'split'
    ? [
       slide.leftTitle ? `${slide.leftTitle}: ${slide.leftBody || ''}` : slide.leftBody,
       slide.rightTitle ? `${slide.rightTitle}: ${slide.rightBody || ''}` : slide.rightBody
      ]
    : String(slide.body || slide.subtitle || '')
       .split(/\r?\n/)
       .map(l => l.replace(/^\s*[-*•]\s*/, '').trim());
  return {
   kind: slide.layout === 'title' ? 'heading' : slide.layout === 'quote' ? 'quote' : 'bullets',
   title: slide.title || 'Slide',
   items: lines.filter(Boolean),
   color: slide.accent || '#a5d8ff',
   sourceTool: 'deck',
   sourceRoomId: this.roomId,
   sourceEntityId: slide.id
  };
 }

 sendSlidesTo(targetTool, targetSlides) {
  const items = (targetSlides || []).map(s => this.slideToTransferItem(s)).filter(Boolean);
  if (!items.length) return;
  this.dispatchEvent(
   new CustomEvent('studio-transfer', {
    bubbles: true,
    composed: true,
    detail: {
     sourceTool: 'deck',
     sourceRoomId: this.roomId,
     sourceLabel: items.length === 1 ? items[0].title : `${items.length} slides`,
     targetTool: targetTool || undefined,
     items,
     supportsLiveLink: true
    }
   })
  );
 }

 revealClass(slide, index, blockKey = '') {
  const objFx = blockKey ? slide?.blockEffects?.[blockKey] : null;
  const effectiveMode = objFx || slide?.revealMode || 'all';
  if (!slide || effectiveMode === 'all') return '';
  const step = slide.revealStep ?? 0;
  return index <= step ? `reveal-shown mode-${effectiveMode}` : 'reveal-hidden';
 }

 renderSlideBody(slide, curIdx = 0) {
  const resolvedTitle = this.tok(slide.title, slide, curIdx);
  const resolvedSub = this.tok(slide.subtitle || '', slide, curIdx);
  const titleHtml = `<div ${this.blockAttrs(slide, 'title')}>${this.gripHtml('title')}${this.objFxBtn(slide, 'title')}<h1 ${this.inlineAttrs('title', 'Rubrik…', slide.title)}>${esc(resolvedTitle)}</h1></div>`;
  const subHtml =
   resolvedSub || this.canInteractiveEdit
    ? `<div ${this.blockAttrs(slide, 'subtitle')}><div class="${this.revealClass(slide, 1, 'subtitle')}">${this.gripHtml('subtitle')}${this.objFxBtn(slide, 'subtitle')}<p class="sub" ${this.inlineAttrs('subtitle', 'Klicka för att lägga till underrubrik…', slide.subtitle || '')}>${esc(resolvedSub)}</p></div></div>`
    : '';

  if (slide.layout === 'title') {
   return `${titleHtml}${subHtml}`;
  }
  if (slide.layout === 'toc') {
   const toc = computeAutoToc(this.doc, {
    tocSlideId: slide.id,
    fallbackOfficeName: this.officeFallback
   });
   return `${titleHtml}${slide.subtitle ? subHtml : ''}
    <div ${this.blockAttrs(slide, 'body')}>
     ${this.gripHtml('body')}${this.objFxBtn(slide, 'body')}
     <div class="deck-toc-meta"><span>${toc.items.length} punkter</span>${toc.totalMinutes > 0 ? `<span class="deck-pill">⏱ ~${toc.totalMinutes} min</span>` : ''}</div>
     ${
      toc.items.length
       ? `<ol class="deck-toc-list">${toc.items
          .map(
           (item, idx) => `<li class="deck-toc-row ${item.isDone ? 'is-done' : ''} ${this.revealClass(slide, idx + 1, 'body')}">
            <button type="button" class="deck-toc-jump" data-toc-jump="${esc(item.slideId)}">
             <span class="deck-toc-num">${item.isDone ? '✓' : item.number}</span>
             <span class="deck-toc-title">${esc(item.title)}${item.slideCount > 1 ? ` <small class="deck-toc-grp">(${item.slideCount} slides)</small>` : ''}</span>
             <span class="deck-toc-right">
              ${item.ownerName ? `<span class="deck-toc-owner">${esc(item.ownerName)}</span>` : ''}
              ${item.estimatedMinutes ? `<span class="deck-toc-min">${item.estimatedMinutes} min</span>` : ''}
             </span>
            </button>
            ${this.canInteractiveEdit ? `<button type="button" class="deck-btn sm deck-toc-eye" data-toc-hide="${esc(item.slideId)}" title="Dölj från agendan">👁</button>` : ''}
           </li>`
          )
          .join('')}</ol>`
       : `<p class="deck-empty-hint">Lägg till innehållsslides så byggs agendan automatiskt här.</p>`
     }
    </div>`;
  }
  if (slide.layout === 'upcoming') {
   const b = slide.dataBinding || {};
   const items = this.resolveUpcomingDisplay(slide);
   const style = b.viewStyle || 'timeline';
   const ov = b.customOverrides || {};
   const dense = items.length >= 5 ? 'is-dense' : '';
   return `${titleHtml}${slide.subtitle ? subHtml : ''}
    ${
     this.canInteractiveEdit
      ? `<div class="deck-smart-actions">
         <button type="button" class="deck-btn sm primary" data-act="open-upcoming">✨ Välj händelser (${items.length})</button>
         <button type="button" class="deck-btn sm" data-act="sync-upcoming" ${this.upcomingSyncing ? 'disabled' : ''}>${this.upcomingSyncing ? 'Synkar…' : '↻ Synka C3/Outlook'}</button>
         ${b.lastSyncedAt ? `<span class="deck-smart-meta">Synkad ${esc(b.lastSyncedAt.slice(11, 16))}</span>` : ''}
        </div>`
      : ''
    }
    <div ${this.blockAttrs(slide, 'body')}>
     ${this.gripHtml('body')}${this.objFxBtn(slide, 'body')}
     ${
      items.length
       ? `<div class="deck-upcoming mode-${esc(style)} ${dense}">${items
          .map((it, idx) => {
           const note = ov[it.uid]?.note || '';
           const displayTitle = ov[it.uid]?.titleOverride || it.title;
           const srcLabel = EVENT_SOURCE_LABELS[it.source] ?? it.source;
           return `<div class="deck-up-item ${this.revealClass(slide, idx + 1, 'body')}">
            <div class="deck-up-date">${esc(it.date || 'Löpande')}${it.time ? ` <small>${esc(it.time)}</small>` : ''}</div>
            <div class="deck-up-main">
             <div class="deck-up-top"><strong>${esc(displayTitle)}</strong><span class="deck-up-src">${esc(srcLabel)}</span></div>
             ${it.location ? `<div class="deck-up-loc">${esc(it.location)}</div>` : ''}
             ${note || it.subtitle ? `<div class="deck-up-note">${esc(note || it.subtitle)}</div>` : ''}
             ${it.signupDeadline || it.rsvpSummary?.yes ? `<div class="deck-up-badges">${it.signupDeadline ? `<span>Sista anmälan ${esc(it.signupDeadline)}</span>` : ''}${it.rsvpSummary?.yes ? `<span>${it.rsvpSummary.yes} anmälda</span>` : ''}</div>` : ''}
            </div>
            ${this.canInteractiveEdit ? `<button type="button" class="deck-btn sm deck-up-spot" data-lift-uid="${esc(it.uid)}" title="Skapa en Spotlight-slide om denna händelse">★ Spotlight</button>` : ''}
           </div>`;
          })
          .join('')}</div>`
       : `<div class="deck-empty-hint">Klicka <strong>✨ Välj händelser</strong> eller <strong>↻ Synka C3/Outlook</strong> för att hämta kommande aktiviteter.</div>`
     }
     ${b.routineFooter || b.promptFooter ? `<div class="deck-up-foot">${b.routineFooter ? `<span>${esc(this.tok(b.routineFooter, slide, curIdx))}</span>` : ''}${b.promptFooter ? `<strong>${esc(b.promptFooter)}</strong>` : ''}</div>` : ''}
    </div>`;
  }
  if (slide.layout === 'spotlight') {
   const sp = slide.spotlight || {};
   const facts = sp.facts || [];
   const qrMarkup = sp.qrUrl ? qrSvg(sp.qrUrl, {size: 132, dark: '#0f172a', light: '#ffffff'}) : '';
   return `${titleHtml}${slide.subtitle ? subHtml : ''}
    <div class="deck-spotlight">
     <div class="deck-spot-left">
      ${sp.dateBadge ? `<span class="deck-spot-badge">${esc(this.tok(sp.dateBadge, slide, curIdx))}</span>` : ''}
      <div class="deck-spot-facts">
       ${facts.map((f, idx) => `<div class="deck-spot-fact ${this.revealClass(slide, idx + 1, 'body')}"><strong>${esc(f.label)}</strong><span>${esc(this.tok(f.value, slide, curIdx))}</span></div>`).join('')}
      </div>
     </div>
     ${qrMarkup ? `<div class="deck-spot-qr"><div class="deck-qr-box">${qrMarkup}</div><span>${esc(sp.qrLabel || 'Scanna för anmälan')}</span></div>` : ''}
    </div>`;
  }
  if (slide.layout === 'kpi-digest') {
   const kpis = slide.kpis || [];
   const lines = String(slide.body || '')
    .split('\n')
    .map(l => l.replace(/^\s*[-*•]\s*/, '').trim())
    .filter(Boolean);
   return `${titleHtml}${slide.subtitle ? subHtml : ''}
    <div ${this.blockAttrs(slide, 'body')}>
     ${this.gripHtml('body')}${this.objFxBtn(slide, 'body')}
     ${
      kpis.length
       ? `<div class="deck-kpi-grid">${kpis
          .map(
           (k, idx) => `<div class="deck-kpi-card ${this.revealClass(slide, idx + 1, 'body')}">
            <div class="deck-kpi-val">${esc(this.tok(k.value, slide, curIdx))}</div>
            <div class="deck-kpi-lbl">${esc(this.tok(k.label, slide, curIdx))}</div>
            ${k.delta || k.source ? `<div class="deck-kpi-meta">${k.delta ? `<span>${esc(k.delta)}</span>` : ''}${k.source ? `<small>${esc(k.source)}</small>` : ''}</div>` : ''}
           </div>`
          )
          .join('')}</div>`
       : ''
     }
     ${lines.length ? `<ul class="deck-bullets">${lines.map((l, idx) => `<li class="${this.revealClass(slide, kpis.length + idx + 1, 'body')}" ${this.canInteractiveEdit ? `contenteditable="plaintext-only" data-inline-bullet="${idx}"` : ''}>${esc(this.tok(l, slide, curIdx))}</li>`).join('')}</ul>` : ''}
    </div>`;
  }
  if (slide.layout === 'qa-live') {
   const qc = slide.qaConfig || {showQr: true};
   const openQa = (this.doc?.qa ?? []).filter(q => !q.resolved).slice(-6);
   const joinUrl = this.getShareJoinUrl();
   const qrMarkup = qc.showQr !== false && joinUrl ? qrSvg(joinUrl, {size: 148, dark: '#0f172a', light: '#ffffff'}) : '';
   return `${titleHtml}${slide.subtitle ? subHtml : ''}
    <div class="deck-qa-stage">
     <div class="deck-qa-stage-left">
      ${qrMarkup ? `<div class="deck-qr-box">${qrMarkup}</div>` : ''}
      ${qc.subprompt ? `<p class="deck-qa-subprompt">${esc(this.tok(qc.subprompt, slide, curIdx))}</p>` : ''}
      <div class="deck-row">
       <button type="button" class="deck-btn sm primary" data-act="qa">+ Skicka fråga / tips</button>
       ${openQa.length ? `<button type="button" class="deck-btn sm" data-act="qa-to-notes">Spara till anteckningar ↗</button>` : ''}
      </div>
     </div>
     <div class="deck-qa-stage-feed">
      <strong>Inkommet live (${openQa.length})</strong>
      ${
       openQa.length
        ? openQa
           .map(
            q =>
             `<div class="deck-qa-card"><span>${esc(q.text)}</span><div class="deck-qa-card-meta"><small>${esc(q.authorName)}</small>${this.isAdmin ? `<button type="button" class="deck-btn sm" data-qa-resolve-inline="${esc(q.id)}">✓ Besvarad</button>` : ''}</div></div>`
           )
           .join('')
        : `<p class="deck-empty-hint">Inga frågor ännu — perfekt läge att fråga om något missats!</p>`
      }
     </div>
    </div>`;
  }
  if (slide.layout === 'split') {
   return `${titleHtml}
    <div class="deck-split">
     <div ${this.blockAttrs(slide, 'left')}><div class="deck-col ${this.revealClass(slide, 1, 'left')}">${this.gripHtml('left')}${this.objFxBtn(slide, 'left')}<h3 ${this.inlineAttrs('leftTitle', 'Vänster', slide.leftTitle || '')}>${esc(this.tok(slide.leftTitle || '', slide, curIdx))}</h3><p ${this.inlineAttrs('leftBody', 'Klicka för att skriva…', slide.leftBody || '')}>${esc(this.tok(slide.leftBody || '', slide, curIdx))}</p></div></div>
     <div ${this.blockAttrs(slide, 'right')}><div class="deck-col ${this.revealClass(slide, 2, 'right')}">${this.gripHtml('right')}${this.objFxBtn(slide, 'right')}<h3 ${this.inlineAttrs('rightTitle', 'Höger', slide.rightTitle || '')}>${esc(this.tok(slide.rightTitle || '', slide, curIdx))}</h3><p ${this.inlineAttrs('rightBody', 'Klicka för att skriva…', slide.rightBody || '')}>${esc(this.tok(slide.rightBody || '', slide, curIdx))}</p></div></div>
    </div>`;
  }
  if (slide.layout === 'quote') {
   return `${titleHtml}
    <div ${this.blockAttrs(slide, 'quote')}><blockquote class="deck-quote ${this.revealClass(slide, 1, 'quote')}">${this.gripHtml('quote')}${this.objFxBtn(slide, 'quote')}<span ${this.inlineAttrs('body', 'Skriv ett citat eller en fråga…', slide.body || '')}>${esc(this.tok(slide.body || '', slide, curIdx))}</span><div class="deck-quote-author">— <span ${this.inlineAttrs('quoteAuthor', 'Avsändare', slide.quoteAuthor || '')}>${esc(this.tok(slide.quoteAuthor || '', slide, curIdx))}</span></div></blockquote></div>`;
  }
  if (slide.layout === 'embed') {
   return `${titleHtml}<div class="deck-embed-frame" data-embed-mount="${esc(slide.id)}"></div>`;
  }
  if (slide.layout === 'source-view') {
   const b = slide.sourceBinding;
   if (!b?.sourceId) {
    return `${titleHtml}${slide.subtitle ? subHtml : ''}<div class="deck-empty-hint">Klicka på Redigera för att koppla denna slide till en vy i Concept | Source.</div>`;
   }
   const isSnapshot = b.mode === 'snapshot';
   const viewId = b.viewId || 'v_approved';
   const cacheKey = `${b.sourceId}:${viewId}:${b.limit || 12}`;
   const cached = isSnapshot ? null : this.sourceViewCache.get(cacheKey);
   if (!isSnapshot && !cached) void this.fetchLiveSourceView(b);
   const items = isSnapshot ? b.snapshotItems || [] : cached?.items || [];
   const style = b.layout || 'gallery';
   const frozenDate = b.frozenAt ? new Date(b.frozenAt).toLocaleDateString('sv-SE') : '';
   const statusLabel = isSnapshot ? `❄ Fryst${frozenDate ? ` · ${frozenDate}` : ''}` : '🟢 Live från Source';
   const controls = this.canInteractiveEdit
    ? `<div class="deck-row">
       ${isSnapshot ? `<button type="button" class="deck-btn sm primary" data-source-unfreeze="${esc(slide.id)}">↻ Återgå till live</button>` : `<button type="button" class="deck-btn sm" data-source-freeze="${esc(slide.id)}">❄ Frys snapshot</button><button type="button" class="deck-btn sm" data-source-refresh="${esc(slide.id)}" title="Uppdatera nu">↻</button>`}
      </div>`
    : '';
   const bodyMarkup =
    !isSnapshot && !cached
     ? `<div class="deck-loading"><span class="deck-spinner"></span><span>Hämtar live-flöde från Source…</span></div>`
     : !isSnapshot && cached && !cached.ok
       ? `<div class="deck-empty-hint">${esc(cached.error || 'Kunde inte läsa Source-vyn.')}</div>`
       : !items.length
         ? `<div class="deck-empty-hint">Inga godkända objekt i denna Source-vy ännu.</div>`
         : style === 'list'
           ? `<div class="deck-source-list">${items
              .map((it, idx) => {
               const f = it.fields || {};
               const meta =
                it.kind === 'kpi'
                 ? [f.value !== undefined && f.value !== '' ? `${f.value}${f.unit ? ` ${f.unit}` : ''}` : '', f.trend].filter(Boolean).join(' · ')
                 : it.kind === 'event'
                   ? [f.date, f.location].filter(Boolean).join(' · ')
                   : it.kind === 'person'
                     ? [f.role, f.office].filter(Boolean).join(' · ')
                     : it.summary;
               return `<div class="deck-source-row ${this.revealClass(slide, idx + 1, 'body')}"><div><strong>${esc(it.title)}</strong>${meta ? `<div style="font-size:12px;color:var(--stage-muted)">${esc(meta)}</div>` : ''}</div>${it.category ? `<span class="deck-pill">${esc(it.category)}</span>` : ''}</div>`;
              })
              .join('')}</div>`
           : `<div class="deck-source-gallery">${items
              .map((it, idx) => {
               const f = it.fields || {};
               const imgUrl = it.media?.[0]?.url || '';
               const sub =
                it.kind === 'kpi'
                 ? [f.value !== undefined && f.value !== '' ? `${f.value}${f.unit ? ` ${f.unit}` : ''}` : '', f.trend, f.target ? `Mål: ${f.target}` : '']
                    .filter(Boolean)
                    .join(' · ')
                 : it.kind === 'event'
                   ? [f.date, f.location].filter(Boolean).join(' · ')
                   : it.kind === 'person'
                     ? [f.role, f.office].filter(Boolean).join(' · ')
                     : it.summary || it.category;
               return `<article class="deck-source-card ${this.revealClass(slide, idx + 1, 'body')}">${imgUrl ? `<img src="${esc(imgUrl)}" alt="${esc(it.title)}">` : ''}<div class="deck-source-card-body"><strong>${esc(it.title)}</strong>${sub ? `<span>${esc(sub)}</span>` : ''}</div></article>`;
              })
              .join('')}</div>`;
   return `${titleHtml}${slide.subtitle ? subHtml : ''}
    <div ${this.blockAttrs(slide, 'body')}>
     <div class="deck-source-head">
      <span class="deck-source-status ${isSnapshot ? 'is-snapshot' : ''}">${esc(statusLabel)}</span>
      ${controls}
     </div>
     ${bodyMarkup}
    </div>`;
  }
  const lines = String(slide.body || '')
   .split('\n')
   .map(l => l.replace(/^\s*[-*•]\s*/, '').trim())
   .filter(Boolean);
  return `${titleHtml}${slide.subtitle ? subHtml : ''}
   <div ${this.blockAttrs(slide, 'body')}>
    ${this.gripHtml('body')}${this.objFxBtn(slide, 'body')}
    ${
     lines.length
      ? `<ul class="deck-bullets">${lines.map((l, idx) => `<li class="${this.revealClass(slide, idx + 1, 'body')}" ${this.canInteractiveEdit ? `contenteditable="plaintext-only" data-inline-bullet="${idx}"` : ''}>${esc(this.tok(l, slide, curIdx))}</li>`).join('')}</ul>`
      : ''
    }
    ${this.canAdd && !this.presenting ? `<form class="deck-inline-add" data-add-bullet><input type="text" name="bullet" placeholder="+ Lägg till punkt direkt (Enter)…"><button type="submit" class="deck-btn sm">+</button></form>` : ''}
   </div>`;
 }

 renderModal(slide) {
  if (!this.modalKind) return '';
  if (this.modalKind === 'edit' && slide && this.canEdit) {
   const kpiText = (slide.kpis || []).map(k => [k.value, k.label, k.delta, k.source].filter(Boolean).join(' | ')).join('\n');
   const factsText = (slide.spotlight?.facts || []).map(f => `${f.label} | ${f.value}`).join('\n');
   return `<div class="deck-modal-bg"><div class="deck-modal" role="dialog" aria-label="Redigera slide">
    <div class="deck-modal-head"><strong>Redigera slide</strong><button type="button" class="deck-btn sm" data-modal-close>Stäng (Esc)</button></div>
    <div class="deck-row">
     <label class="deck-field" style="flex:1">Layout
      <select data-ed="layout">${DECK_LAYOUTS.map(l => `<option value="${l}" ${slide.layout === l ? 'selected' : ''}>${esc(LAYOUT_LABELS[l] ?? l)}</option>`).join('')}</select>
     </label>
     <label class="deck-field" style="flex:1">Övergångseffekt
      <select data-ed="transition">${DECK_TRANSITIONS.map(t => `<option value="${t}" ${slide.transition === t ? 'selected' : ''}>${esc(TRANSITION_LABELS[t] ?? t)}</option>`).join('')}</select>
     </label>
     <label class="deck-field" style="flex:1">Avslöjande
      <select data-ed="revealMode">${DECK_REVEAL_MODES.map(r => `<option value="${r}" ${slide.revealMode === r ? 'selected' : ''}>${esc(REVEAL_LABELS[r] ?? r)}</option>`).join('')}</select>
     </label>
    </div>
    <label class="deck-field">Rubrik<input type="text" data-ed="title" value="${esc(slide.title)}"></label>
    <label class="deck-field">Underrubrik<input type="text" data-ed="subtitle" value="${esc(slide.subtitle)}"></label>
    ${
     slide.layout === 'split'
      ? `<div class="deck-row"><label class="deck-field" style="flex:1">Vänster rubrik<input type="text" data-ed="leftTitle" value="${esc(slide.leftTitle)}"></label><label class="deck-field" style="flex:1">Höger rubrik<input type="text" data-ed="rightTitle" value="${esc(slide.rightTitle)}"></label></div>
         <div class="deck-row"><label class="deck-field" style="flex:1">Vänster text<textarea rows="3" data-ed="leftBody">${esc(slide.leftBody)}</textarea></label><label class="deck-field" style="flex:1">Höger text<textarea rows="3" data-ed="rightBody">${esc(slide.rightBody)}</textarea></label></div>`
      : slide.layout === 'embed'
        ? `<div class="deck-row"><label class="deck-field" style="flex:1">Verktyg<select data-ed="embedTool"><option value="pulse" ${slide.embedTool === 'pulse' ? 'selected' : ''}>${esc(toolFullName('pulse'))}</option><option value="mindmap" ${slide.embedTool === 'mindmap' ? 'selected' : ''}>${esc(toolFullName('mindmap'))}</option><option value="whiteboard" ${slide.embedTool === 'whiteboard' ? 'selected' : ''}>${esc(toolFullName('whiteboard'))}</option><option value="ark" ${slide.embedTool === 'ark' ? 'selected' : ''}>${esc(toolFullName('ark'))} (Reglage & Scenarier)</option></select></label><label class="deck-field" style="flex:2">Rums-ID (t.ex. p_... eller m_...)<input type="text" data-ed="embedRoomId" value="${esc(slide.embedRoomId)}" placeholder="p_..."></label></div>`
        : slide.layout === 'kpi-digest'
          ? `<label class="deck-field">KPI-kort (ett per rad: Värde | Etikett | Delta | Källa)<textarea rows="3" data-ed="kpiLines" placeholder="304 MSEK | Consid omsättning | Rekord | Fredagsmejlet">${esc(kpiText)}</textarea></label>
             <label class="deck-field">Punkter under KPI-korten<textarea rows="3" data-ed="body">${esc(slide.body)}</textarea></label>`
          : slide.layout === 'spotlight'
            ? `<div class="deck-row"><label class="deck-field" style="flex:1">Datumbadge<input type="text" data-ed="spotBadge" value="${esc(slide.spotlight?.dateBadge || '')}"></label><label class="deck-field" style="flex:1">QR-länk (valfri URL)<input type="text" data-ed="spotQr" value="${esc(slide.spotlight?.qrUrl || '')}" placeholder="https://..."></label></div>
               <label class="deck-field">Faktarutor (ett per rad: Etikett | Värde)<textarea rows="3" data-ed="spotFacts">${esc(factsText)}</textarea></label>`
            : slide.layout === 'qa-live'
              ? `<label class="deck-field">Undertext på scen<input type="text" data-ed="qaSubprompt" value="${esc(slide.qaConfig?.subprompt || '')}"></label>`
              : slide.layout === 'toc'
                ? `<label class="deck-row" style="align-items:center;gap:8px;font-size:12px"><input type="checkbox" data-ed="showTocProgress" ${slide.showTocProgress ? 'checked' : ''}> Visa diskret kapitel-indikator i sidfoten på övriga slides</label>`
                : slide.layout === 'source-view'
                  ? (() => {
                     if (!Array.isArray(this.availableSources) && !this.availableSourcesLoading) void this.loadAvailableSources();
                     const srcOpts = Array.isArray(this.availableSources) ? this.availableSources : [];
                     const curId = slide.sourceBinding?.sourceId || '';
                     const curView = slide.sourceBinding?.viewId || 'v_approved';
                     const matched = srcOpts.find(s => s.id === curId);
                     const viewList =
                      Array.isArray(matched?.views) && matched.views.length
                       ? matched.views
                       : [
                          {id: 'v_all', name: 'Alla objekt'},
                          {id: 'v_approved', name: 'Godkända'},
                          {id: 'v_starred', name: '★ Stjärnmärkta'},
                          {id: 'v_public', name: 'Publikt godkända'}
                         ];
                     return `${srcOpts.length ? `<label class="deck-field">Välj Source-källa<select data-ed="sourcePicker"><option value="">– Välj en befintlig källa –</option>${srcOpts.map(s => `<option value="${esc(s.id)}" ${curId === s.id ? 'selected' : ''}>${s.starred ? '★ ' : ''}${esc(s.title || s.id)} (${Number(s.objectCount || 0)})</option>`).join('')}</select></label>` : ''}
                      <div class="deck-row"><label class="deck-field" style="flex:2">Source Rums-ID<input type="text" data-ed="sourceId" value="${esc(curId)}" placeholder="src_..."></label><label class="deck-field" style="flex:1">Vy<select data-ed="sourceViewId">${viewList.map(v => `<option value="${esc(v.id)}" ${curView === v.id ? 'selected' : ''}>${esc(v.name || v.id)}</option>`).join('')}</select></label></div>
                      <div class="deck-row"><label class="deck-field" style="flex:1">Visning<select data-ed="sourceLayout"><option value="gallery" ${slide.sourceBinding?.layout === 'gallery' ? 'selected' : ''}>Galleri</option><option value="cards" ${slide.sourceBinding?.layout === 'cards' ? 'selected' : ''}>Kort</option><option value="list" ${slide.sourceBinding?.layout === 'list' ? 'selected' : ''}>Lista</option></select></label><label class="deck-field" style="width:110px">Max antal<input type="number" min="1" max="40" data-ed="sourceLimit" value="${slide.sourceBinding?.limit || 12}"></label></div>`;
                    })()
                  : `<label class="deck-field">${slide.layout === 'quote' ? 'Citat' : 'Punkter / text (en per rad)'}<textarea rows="4" data-ed="body">${esc(slide.body)}</textarea></label>
                   ${slide.layout === 'quote' ? `<label class="deck-field">Avsändare<input type="text" data-ed="quoteAuthor" value="${esc(slide.quoteAuthor)}"></label>` : ''}`
    }
    <div class="deck-row">
     <label class="deck-field" style="flex:1">Visa i Agenda
      <select data-ed="includeInToc"><option value="auto" ${slide.includeInToc === 'auto' ? 'selected' : ''}>Auto</option><option value="true" ${slide.includeInToc === true ? 'selected' : ''}>Alltid med</option><option value="false" ${slide.includeInToc === false ? 'selected' : ''}>Uteslut</option></select>
     </label>
     <label class="deck-field" style="flex:1">Talare / Ägare<input type="text" data-ed="ownerName" value="${esc(slide.ownerName || '')}" placeholder="T.ex. Sälj / Viktor"></label>
     <label class="deck-field" style="width:90px">Tid (min)<input type="number" min="0" max="240" data-ed="estimatedMinutes" value="${slide.estimatedMinutes ?? ''}"></label>
     <label class="deck-field" style="flex:1">Sektionsgrupp<input type="text" data-ed="sectionGroup" value="${esc(slide.sectionGroup || '')}" placeholder="Valfri grupprubrik"></label>
    </div>
    <div class="deck-field">Accentfärg (${esc(getStudioTheme(this.activeThemeId()).label)})
     <div class="deck-row">${getThemePalette(this.activeThemeId())
      .map(
       c =>
        `<button type="button" class="deck-btn sm" data-ed-color="${c.hex}" style="background:${c.hex};color:#0f172a;border:${slide.accent === c.hex ? '2px solid #fff' : '1px solid transparent'}">${esc(c.label)}</button>`
      )
      .join('')}</div>
    </div>
    ${this.isAdmin ? `<label class="deck-field">Talaranteckningar (syns bara för facilitator)<textarea rows="2" data-ed="notes">${esc(slide.notes)}</textarea></label>` : ''}
    <div class="deck-row" style="justify-content:flex-end"><button type="button" class="deck-btn primary" data-ed-save>Spara slide</button></div>
   </div></div>`;
  }
  if (this.modalKind === 'context' && this.canInteractiveEdit) {
   const c = this.deckContext;
   const frozen = Boolean(c.frozenAt);
   const tokens = [
    '{{office.name}}',
    '{{meeting.date.long}}',
    '{{today.long}}',
    '{{period.range}}',
    '{{daysUntil:2026-12-12}}',
    '{{slide.number}} / {{slide.total}}'
   ];
   return `<div class="deck-modal-bg"><div class="deck-modal" role="dialog" aria-label="Möteskontext och smarta tokens">
    <div class="deck-modal-head"><strong>📅 Möteskontext &amp; Dynamiska Tokens</strong><button type="button" class="deck-btn sm" data-modal-close>Stäng (Esc)</button></div>
    <div class="deck-row">
     <label class="deck-field" style="flex:1">Kontor<input type="text" data-ctx="officeName" value="${esc(c.officeName)}" placeholder="T.ex. Kristianstad"></label>
     <label class="deck-field" style="flex:1">Mötesdatum<input type="date" data-ctx="meetingDate" value="${esc(c.meetingDate)}"></label>
     <label class="deck-field" style="width:110px">Tid<input type="text" data-ctx="meetingTime" value="${esc(c.meetingTime)}" placeholder="08:30"></label>
    </div>
    <div class="deck-row">
     <label class="deck-field" style="flex:1">Period från (förra mötet)<input type="date" data-ctx="periodStart" value="${esc(c.periodStart)}"></label>
     <label class="deck-field" style="flex:1">Period till<input type="date" data-ctx="periodEnd" value="${esc(c.periodEnd)}"></label>
    </div>
    <div class="deck-field">Klicka för att kopiera smart token till urklipp:
     <div class="deck-row">${tokens.map(t => `<button type="button" class="deck-btn sm" data-ctx-token="${esc(t)}" title="Förhandsvisning: ${esc(this.tok(t, slide, 0))}"><code>${esc(t)}</code> → ${esc(this.tok(t, slide, 0))}</button>`).join('')}</div>
    </div>
    <div class="deck-row" style="justify-content:space-between;margin-top:6px">
     <button type="button" class="deck-btn sm ${frozen ? 'primary' : ''}" data-ctx-freeze="${frozen ? 'unfreeze' : 'freeze'}">${frozen ? '🔓 Lås upp ögonblicksbild' : '🔒 Lås ögonblicksbild (arkiv)'}</button>
     <button type="button" class="deck-btn primary" data-ctx-save>Spara möteskontext</button>
    </div>
   </div></div>`;
  }
  if (this.modalKind === 'upcoming' && slide && this.canInteractiveEdit) {
   const b = slide.dataBinding || {};
   const allMap = new Map();
   for (const it of b.cachedItems ?? []) allMap.set(it.uid, it);
   for (const it of b.manualItems ?? []) allMap.set(it.uid, it);
   const allItems = [...allMap.values()].sort((a, x) => String(a.date || '9999').localeCompare(String(x.date || '9999')));
   const selectedSet = new Set(b.selectedUids ?? []);
   const ov = b.customOverrides || {};
   return `<div class="deck-modal-bg"><div class="deck-modal" role="dialog" aria-label="Kuratera kommande händelser" style="width:min(760px,100%)">
    <div class="deck-modal-head"><strong>✨ Välj händelser för ”Kommande”</strong><button type="button" class="deck-btn sm" data-modal-close>Stäng (Esc)</button></div>
    <div class="deck-row" style="justify-content:space-between">
     <div class="deck-row">
      <label class="deck-field" style="width:120px">Horisont (dagar)<input type="number" min="7" max="365" data-up="horizonDays" value="${b.horizonDays || 60}"></label>
      <label class="deck-field" style="width:140px">Visningsläge
       <select data-up="viewStyle">
        <option value="timeline" ${b.viewStyle === 'timeline' ? 'selected' : ''}>Tidslinje</option>
        <option value="cards" ${b.viewStyle === 'cards' ? 'selected' : ''}>Kort</option>
        <option value="list" ${b.viewStyle === 'list' ? 'selected' : ''}>Lista</option>
       </select>
      </label>
      <label class="deck-row" style="align-items:center;font-size:12px;margin-top:16px"><input type="checkbox" data-up="includeOutlook" ${b.includeOutlook !== false ? 'checked' : ''}> Inkludera Outlook</label>
     </div>
     <button type="button" class="deck-btn primary sm" data-up-sync ${this.upcomingSyncing ? 'disabled' : ''}>${this.upcomingSyncing ? 'Synkar…' : '↻ Synka C3/Outlook nu'}</button>
    </div>
    ${this.upcomingStatus ? `<div class="deck-pill">${esc(this.upcomingStatus)}</div>` : ''}
    <div class="deck-up-curate-list">
     ${
      allItems.length
       ? allItems
          .map(
           it => `<div class="deck-up-curate-row">
            <label class="deck-up-check"><input type="checkbox" data-up-pick="${esc(it.uid)}" ${selectedSet.has(it.uid) ? 'checked' : ''}><span><strong>${esc(it.date || 'Löpande')}</strong> · ${esc(it.title)} <small class="deck-up-src">${esc(EVENT_SOURCE_LABELS[it.source] ?? it.source)}</small></span></label>
            <div class="deck-row">
             <input type="text" data-up-note="${esc(it.uid)}" value="${esc(ov[it.uid]?.note || '')}" placeholder="Valfri egen kommentar på sliden…" style="flex:1;padding:4px 8px;border:1px solid rgba(148,163,184,.25);background:rgba(15,23,42,.85);color:#fff;font-size:12px">
             <button type="button" class="deck-btn sm" data-up-lift="${esc(it.uid)}" title="Skapa separat Spotlight-slide direkt efteråt">★ Lyft till Spotlight</button>
            </div>
           </div>`
          )
          .join('')
       : `<p class="deck-empty-hint">Inga hämtade händelser ännu — klicka <strong>↻ Synka C3/Outlook nu</strong> eller lägg till en egen nedan.</p>`
     }
    </div>
    <form class="deck-row" data-up-manual-form>
     <input type="date" name="mDate" style="width:140px;padding:6px 8px;border:1px solid rgba(148,163,184,.3);background:rgba(15,23,42,.9);color:#fff">
     <input type="text" name="mTitle" placeholder="+ Lägg till egen händelse…" style="flex:1;padding:6px 8px;border:1px solid rgba(148,163,184,.3);background:rgba(15,23,42,.9);color:#fff">
     <input type="text" name="mLoc" placeholder="Plats" style="width:120px;padding:6px 8px;border:1px solid rgba(148,163,184,.3);background:rgba(15,23,42,.9);color:#fff">
     <button type="submit" class="deck-btn sm">+ Lägg till</button>
    </form>
    <div class="deck-row">
     <label class="deck-field" style="flex:1">Fotnot (rutiner)<input type="text" data-up="routineFooter" value="${esc(b.routineFooter || '')}"></label>
     <label class="deck-field" style="flex:1">Avslutningsfråga<input type="text" data-up="promptFooter" value="${esc(b.promptFooter || '')}"></label>
    </div>
    <div class="deck-row" style="justify-content:flex-end"><button type="button" class="deck-btn primary" data-up-save>Verkställ &amp; stäng</button></div>
   </div></div>`;
  }
  if (this.modalKind === 'slash' && this.canAdd) {
   const q = (this.slashQuery || '').trim().toLowerCase();
   const commands = [
    {
     id: 'upcoming',
     title: 'Kommande aktiviteter (C3 + Outlook)',
     hint: 'Levande eventlista med Tidslinje / Kort'
    },
    {
     id: 'toc',
     title: 'Agenda (Auto-TOC)',
     hint: 'Uppdateras automatiskt från presentationens slides'
    },
    {
     id: 'kpi-digest',
     title: 'Siffror & KPI-kort',
     hint: 'Stora nyckeltal + källor (t.ex. Fredagsmejlet)'
    },
    {
     id: 'spotlight',
     title: 'Event-spotlight + QR',
     hint: 'Fakta-rutor (När/Var/Anmälan) + QR-kod'
    },
    {
     id: 'qa-live',
     title: 'Frågor? (Live Q&A + QR)',
     hint: 'Publik QR-kod + live frågekö'
    },
    {
     id: 'bullets',
     title: 'Punktlista / Text',
     hint: 'Klassisk innehållsslide'
    },
    {
     id: 'split',
     title: 'Två kolumner',
     hint: 'Jämförelse eller delat innehåll'
    },
    {
     id: 'quote',
     title: 'Citat / Highlight',
     hint: 'Stort citat eller huvudfråga'
    },
    {
     id: 'embed',
     title: `Inbäddat ${suiteName()}-rum`,
     hint: 'Live Pulse, Mindmap eller Board på sliden'
    }
   ].filter(c => !q || c.title.toLowerCase().includes(q) || c.hint.toLowerCase().includes(q) || c.id.includes(q));
   return `<div class="deck-modal-bg"><div class="deck-modal" role="dialog" aria-label="Lägg till smart slide" style="width:min(540px,100%)">
    <div class="deck-modal-head"><strong>/ Lägg till smart slide</strong><button type="button" class="deck-btn sm" data-modal-close>Stäng (Esc)</button></div>
    <input type="text" data-slash-search value="${esc(this.slashQuery)}" placeholder="Sök slidetyp (t.ex. kommande, agenda, frågor, kpi)…" style="padding:8px 10px;border:1px solid rgba(148,163,184,.3);background:rgba(15,23,42,.9);color:#fff">
    <div class="deck-slash-list">${commands.map(c => `<button type="button" class="deck-slash-item" data-slash-add="${esc(c.id)}"><strong>/${esc(c.id)} · ${esc(c.title)}</strong><span>${esc(c.hint)}</span></button>`).join('')}</div>
   </div></div>`;
  }
  if (this.modalKind === 'qa') {
   const items = (this.doc?.qa ?? []).filter(q => q.slideId === slide?.id);
   return `<div class="deck-modal-bg"><div class="deck-modal" role="dialog" aria-label="Q&A för sliden">
    <div class="deck-modal-head"><strong>Q&amp;A · ${esc(slide?.title)}</strong><button type="button" class="deck-btn sm" data-modal-close>Stäng (Esc)</button></div>
    ${this.perms.allowQa || this.isAdmin ? `<form class="deck-row" data-qa-form><input type="text" name="qaText" placeholder="Ställ en fråga eller lämna en kommentar…" style="flex:1;padding:8px 10px;border-radius:8px;border:1px solid rgba(148,163,184,.3);background:rgba(15,23,42,.9);color:#fff"><button type="submit" class="deck-btn primary">Skicka</button></form>` : '<p style="color:#94a3b8;font-size:13px">Q&amp;A är tillfälligt pausat av facilitatorn.</p>'}
    ${items.length ? items.map(q => `<div class="deck-qa-item ${q.resolved ? 'resolved' : ''}"><div class="deck-row" style="justify-content:space-between"><strong>${esc(q.authorName)}</strong><div class="deck-row">${this.isAdmin ? `<button type="button" class="deck-btn sm" data-qa-res="${q.id}">${q.resolved ? 'Återöppna' : 'Besvarad'}</button>` : ''}${this.isAdmin || q.authorId === this.me?.id ? `<button type="button" class="deck-btn sm" data-qa-del="${q.id}">Ta bort</button>` : ''}</div></div><span>${esc(q.text)}</span></div>`).join('') : '<p style="color:#94a3b8;font-size:13px">Inga frågor på den här sliden ännu.</p>'}
   </div></div>`;
  }
  if (this.modalKind === 'report') {
   const md = deckToMarkdown(this.doc);
   const html = deckToHtml(this.doc);
   return `<div class="deck-modal-bg"><div class="deck-modal" role="dialog" aria-label="Rapport & Export">
    <div class="deck-modal-head"><strong>Rapport &amp; Export</strong><button type="button" class="deck-btn sm" data-modal-close>Stäng (Esc)</button></div>
    <div class="deck-row"><button type="button" class="deck-btn sm ${this.reportTab === 'html' ? 'primary' : ''}" data-rep-tab="html">HTML</button><button type="button" class="deck-btn sm ${this.reportTab === 'md' ? 'primary' : ''}" data-rep-tab="md">Markdown</button></div>
    ${this.reportTab === 'html' ? `<iframe class="deck-rep-frame" srcdoc="${esc(html)}"></iframe>` : `<pre class="deck-rep-pre">${esc(md)}</pre>`}
    <div class="deck-row"><button type="button" class="deck-btn sm" data-rep-copy>Kopiera Markdown</button><button type="button" class="deck-btn sm primary" data-rep-dl>Ladda ner HTML</button></div>
   </div></div>`;
  }
  if (this.modalKind === 'facilitate' && this.isAdmin) {
   const wm = this.doc?.watermark ?? {preset: 'none', text: ''};
   const p = this.perms;
   return `<div class="deck-modal-bg"><div class="deck-modal" role="dialog" aria-label="Facilitera · ${esc(toolFullName('deck'))}">
    <div class="deck-modal-head"><strong>Facilitera · ${esc(toolFullName('deck'))}</strong><button type="button" class="deck-btn sm" data-modal-close>Stäng (Esc)</button></div>
    <div class="deck-field">Behörigheter &amp; Live-bygge (vem får göra vad?)
     <div class="deck-row">
      <button type="button" class="deck-btn sm ${p.editMode === 'admin' ? 'primary' : ''}" data-perm-edit="admin">Endast facilitator</button>
      <button type="button" class="deck-btn sm ${p.editMode === 'add_only' ? 'primary' : ''}" data-perm-edit="add_only">Alla lägger till punkter/slides</button>
      <button type="button" class="deck-btn sm ${p.editMode === 'collab' ? 'primary' : ''}" data-perm-edit="collab">Live-bygge (alla redigerar &amp; flyttar)</button>
     </div>
    </div>
    <div class="deck-field">Navigering &amp; Interaktion
     <div class="deck-row">
      <button type="button" class="deck-btn sm ${p.navMode === 'free' ? 'primary' : ''}" data-perm-nav="free">Fri bläddring</button>
      <button type="button" class="deck-btn sm ${p.navMode === 'follow' ? 'primary' : ''}" data-perm-nav="follow">Följ ledare</button>
      <button type="button" class="deck-btn sm ${p.allowQa ? 'primary' : ''}" data-perm-qa="${p.allowQa ? '0' : '1'}">Q&amp;A: ${p.allowQa ? 'På' : 'Av'}</button>
      <button type="button" class="deck-btn sm ${p.allowReactions ? 'primary' : ''}" data-perm-rx="${p.allowReactions ? '0' : '1'}">Reaktioner: ${p.allowReactions ? 'På' : 'Av'}</button>
     </div>
    </div>
    <div class="deck-field">Tema
     <div class="deck-row">${SUITE_THEMES.map(t => `<button type="button" class="deck-btn sm ${this.activeThemeId() === t.id ? 'primary' : ''}" data-fac-theme="${t.id}">${esc(t.label)}</button>`).join('')}</div>
    </div>
    <div class="deck-field">Timer
     <div class="deck-row"><button type="button" class="deck-btn sm" data-fac-timer="60000">⏱ 1 min</button><button type="button" class="deck-btn sm" data-fac-timer="180000">⏱ 3 min</button><button type="button" class="deck-btn sm" data-fac-timer="300000">⏱ 5 min</button><button type="button" class="deck-btn sm" data-fac-timer="0">Stoppa</button></div>
    </div>
    <div class="deck-field">Vattenmärke
     <div class="deck-row"><button type="button" class="deck-btn sm ${wm.preset === 'none' ? 'primary' : ''}" data-fac-wm="none">Inget</button><button type="button" class="deck-btn sm ${wm.preset === 'consid' ? 'primary' : ''}" data-fac-wm="consid">Consid-logotyp</button><input type="text" data-fac-wm-text value="${esc(wm.text || '')}" placeholder="Valfri text…" style="flex:1;padding:6px 10px;border-radius:8px;border:1px solid rgba(148,163,184,.3);background:rgba(15,23,42,.9);color:#fff"><button type="button" class="deck-btn sm" data-fac-wm="save">Verkställ</button></div>
    </div>
    <div class="deck-row" style="justify-content:flex-end;margin-top:6px"><button type="button" class="deck-btn primary" data-fac-save-close>Spara &amp; stäng</button></div>
   </div></div>`;
  }
  if (this.modalKind === 'master' && this.canInteractiveEdit) {
   const m = this.master;
   return `<div class="deck-modal-bg"><div class="deck-modal" role="dialog" aria-label="Tema &amp; Master-layout">
    <div class="deck-modal-head"><strong>🎨 Tema &amp; Master-layout</strong><button type="button" class="deck-btn sm" data-modal-close>Stäng (Esc)</button></div>
    <div class="deck-row">
     <label class="deck-field" style="flex:1">Header (överst på alla slides)<input type="text" data-m="header" value="${esc(m.header)}" placeholder="T.ex. Consid Workshop 2026"></label>
     <label class="deck-field" style="flex:1">Footer (nederst på alla slides)<input type="text" data-m="footer" value="${esc(m.footer)}" placeholder="T.ex. Konfidentiellt · Q4"></label>
    </div>
    <div class="deck-row">
     <label class="deck-field" style="flex:1">Vänster marginal<input type="text" data-m="leftZone" value="${esc(m.leftZone)}" placeholder="Valfri text till vänster"></label>
     <label class="deck-field" style="flex:1">Höger marginal<input type="text" data-m="rightZone" value="${esc(m.rightZone)}" placeholder="Valfri text till höger"></label>
    </div>
    <div class="deck-row">
     <label class="deck-field" style="flex:1">Typsnitt (Font)
      <select data-m="font">${DECK_FONTS.map(f => `<option value="${f}" ${m.font === f ? 'selected' : ''}>${esc(FONT_LABELS[f] ?? f)}</option>`).join('')}</select>
     </label>
     <label class="deck-field" style="flex:1">Global bredd (px)<input type="number" min="480" max="1600" data-m="stageW" value="${m.stageSize.w}"></label>
     <label class="deck-field" style="flex:1">Global höjd (px)<input type="number" min="300" max="1000" data-m="stageH" value="${m.stageSize.h}"></label>
    </div>
    <div class="deck-row" style="justify-content:space-between;margin-top:6px">
     ${slide?.stageSize ? `<button type="button" class="deck-btn sm" data-m-reset-slide>Återställ denna slides storlek-override</button>` : '<span></span>'}
     <button type="button" class="deck-btn primary" data-m-save>Spara Tema &amp; Master</button>
    </div>
   </div></div>`;
  }
  return '';
 }

 render() {
  if (!this.shell) return;
  if (!this.doc) {
   const theme = this.activeThemeId();
   applyStudioTheme(this.shell, theme);
   const pending = describeDeckPendingView({
    timedOut: this.connectTimedOut,
    error: this.connectError,
    roomId: this.roomId,
    creating: this.rescueCreating
   });
   if (pending.mode === 'loading') {
    this.shell.innerHTML = `<div class="deck-stage-wrap"><div class="deck-loading" role="status" aria-live="polite"><span class="deck-spinner" aria-hidden="true"></span><span>${esc(pending.title)}</span></div></div>`;
    return;
   }
   this.shell.innerHTML = `
    <div class="deck-stage-wrap">
     <section class="deck-rescue" role="alert">
      <h2>${esc(pending.title)}</h2>
      <p>${esc(pending.detail)}</p>
      <div class="deck-rescue-actions">
       <button type="button" class="deck-btn primary" data-rescue="retry">Försök igen</button>
       <button type="button" class="deck-btn" data-rescue="open">Öppna annat dokument</button>
       <button type="button" class="deck-btn" data-rescue="create" ${pending.creating ? 'disabled' : ''}>${pending.creating ? 'Skapar…' : 'Skapa ny Deck'}</button>
       <button type="button" class="deck-btn" data-rescue="local">Fortsätt lokalt</button>
      </div>
     </section>
    </div>
   `;
   this.shell.querySelector('[data-rescue="retry"]')?.addEventListener('click', () => this.connect());
   this.shell.querySelector('[data-rescue="local"]')?.addEventListener('click', () => this.initLocalDoc());
   this.shell.querySelector('[data-rescue="open"]')?.addEventListener('click', () => {
    const ev = new CustomEvent('studio-open-picker', {
     bubbles: true,
     composed: true,
     cancelable: true,
     detail: {tool: 'deck'}
    });
    this.dispatchEvent(ev);
    if (!ev.defaultPrevented && !this.hasAttribute('in-studio') && globalThis.location) {
     globalThis.location.href = this.getAttribute('home-url') || '/';
    }
   });
   this.shell.querySelector('[data-rescue="create"]')?.addEventListener('click', () => {
    void this.createNewDeckFromRescue();
   });
   return;
  }
  const theme = this.activeThemeId();
  const themeDef = getStudioTheme(theme);
  const surface = this.getAttribute('surface') || this.doc.surface || themeDef.surface || 'nebula';
  const useCustomSurface = Boolean(this.getAttribute('surface') || this.doc.surface);
  applyStudioTheme(this.shell, theme);
  if (this.docBarEl) {
   applyStudioTheme(this.docBarEl, theme);
   this.docBarEl.hidden = Boolean(this.presenting);
  }
  this.docBar?.sync();
  this.shell.setAttribute('data-surface', surface);
  this.shell.setAttribute('data-font', this.master.font || 'consid');
  this.shell.classList.toggle('presenting', this.presenting);

  const slides = this.doc.slides ?? [];
  const curId = this.currentSlideId;
  const curIdx = Math.max(
   0,
   slides.findIndex(s => s.id === curId)
  );
  const slide = slides[curIdx] ?? slides[0];
  const slideQaCount = (this.doc.qa ?? []).filter(q => q.slideId === slide?.id && !q.resolved).length;
  const followingOther = !this.isAdmin && this.perms.navMode !== 'follow' && curId !== this.doc.activeSlideId;
  const wmHtml = renderWatermarkMarkup(this.doc.watermark);
  const animateTx = slide && this.lastAnimatedSlideId !== slide.id ? `tr-${slide.transition || 'slide'}` : '';
  this.lastAnimatedSlideId = slide?.id ?? null;
  const hasOffsets = slide?.offsets && Object.keys(slide.offsets).length > 0;
  const revealTotal = this.getRevealTotal(slide);
  const atRevealEnd = slide && slide.revealMode !== 'all' && (slide.revealStep ?? 0) >= revealTotal && revealTotal > 0;
  const m = this.master;
  const ctx = this.deckContext;
  const todayIso = toIsoDateStockholm(new Date());
  const isPastUnfrozen = Boolean(this.isAdmin && !this.presenting && !ctx.frozenAt && ctx.meetingDate && ctx.meetingDate < todayIso);
  const effectiveSize = slide?.stageSize || m.stageSize || {w: 960, h: 540};
  const showChapterBar = slides.some(s => s.layout === 'toc' && s.showTocProgress) && slide?.layout !== 'toc' && slide?.layout !== 'title';
  const tocProgress = showChapterBar ? computeAutoToc(this.doc, {fallbackOfficeName: this.officeFallback}) : null;
  const saveUi = describeSaveState(this.saveState);

  this.shell.innerHTML = `
   <div class="deck-backdrop"><div class="deck-orb a"></div><div class="deck-orb b"></div></div>
   ${useCustomSurface ? renderSurfaceBackdrop(surface) : renderThemeBackdrop(theme)}
   <div class="suite-watermark" aria-hidden="true" ${wmHtml ? '' : 'hidden'}>${wmHtml}</div>
   <div class="deck-floats" aria-hidden="true"></div>
   <header class="deck-bar">
    <span class="deck-badge">${esc(toolFullName('deck'))}</span>
    <span class="deck-title">${esc(this.tok(this.doc.title, slide, curIdx))}</span>
    <span class="deck-pill">${curIdx + 1} / ${slides.length}</span>
    ${ctx.frozenAt ? `<span class="deck-pill deck-frozen-pill" title="Fryst ögonblicksbild (${esc(ctx.frozenAt.slice(0, 10))})">🔒 Arkivkopia</span>` : ''}
    <span class="deck-pill" data-deck-timer ${this.doc.timer?.endsAt ? '' : 'hidden'}></span>
    ${followingOther ? `<button type="button" class="deck-btn sm primary" data-act="sync">Hoppa till ledare</button>` : ''}
    <div class="suite-theme-wrap">
     <button type="button" class="deck-btn sm ${this.themePopOpen ? 'primary' : ''}" data-act="theme-pop" aria-haspopup="menu" aria-expanded="${this.themePopOpen ? 'true' : 'false'}" title="Byt tema i ett klick">🎨 ${esc(themeDef.shortLabel)}</button>
     ${this.themePopOpen ? `<div class="suite-theme-pop" role="menu" aria-label="Välj tema">${renderThemePickerOptions(theme, {attrName: 'data-deck-theme-opt'})}</div>` : ''}
    </div>
    ${this.canInteractiveEdit ? `<select class="deck-btn sm" data-surface-select aria-label="Bakgrundsyta">${SUITE_SURFACES.map(sf => `<option value="${sf.id}" ${surface === sf.id ? 'selected' : ''}>🌌 ${esc(sf.label)}</option>`).join('')}</select>` : ''}
    <span class="suite-history-group" role="group" aria-label="Historik"><button type="button" class="suite-history-btn" data-act="undo" ${!this.canInteractiveEdit || this.undoStack.length === 0 ? 'disabled' : ''} title="Ångra (Ctrl+Z)">↶</button><button type="button" class="suite-history-btn" data-act="redo" ${!this.canInteractiveEdit || this.redoStack.length === 0 ? 'disabled' : ''} title="Gör om (Ctrl+Y)">↷</button></span>
    <button type="button" class="suite-save-btn" data-act="save" data-save-state="${esc(this.saveState || 'saved')}" title="${esc(saveUi.title)}">💾 <span>${esc(saveUi.label)}</span></button>
    ${this.canInteractiveEdit ? `<button type="button" class="deck-btn sm" data-act="edit">Redigera</button><button type="button" class="deck-btn sm" data-act="context" title="Möteskontext, datum, tokens &amp; ögonblicksbild">📅 Kontext</button><button type="button" class="deck-btn sm ${this.showEffectsBar ? 'primary' : ''}" data-act="toggle-fx" title="Visa/dölj animationskontroller">✨ Effekter</button><button type="button" class="deck-btn sm" data-act="master">🎨 Master</button>` : ''}
    <button type="button" class="deck-btn sm" data-act="finder" title="Infoga från andra flikar, filer, bilder eller datakällor (Ctrl+K)">+ Infoga</button>
    <button type="button" class="deck-btn sm" data-act="search" title="Sök och filtrera (Ctrl+F)">🔍</button>
    <button type="button" class="deck-btn sm" data-act="qa">Q&amp;A (${slideQaCount})</button>
    <button type="button" class="deck-btn sm" data-act="send-slide" title="Skicka denna slide till Notes, Board, Mind eller Pulse">Skicka ↗</button>
    <button type="button" class="deck-btn sm" data-act="qr" title="QR-kod &amp; länk till denna presentation">QR</button>
    <button type="button" class="deck-btn sm ${!this.presenting ? 'primary' : ''}" data-act="preview-mode">Förhandsvisning</button>
    <button type="button" class="deck-btn sm ${this.presenting ? 'primary' : ''}" data-act="present">Presentera</button>
    <button type="button" class="deck-btn sm" data-act="report">Rapport</button>
    ${this.isAdmin ? `<button type="button" class="deck-btn sm" data-act="facilitate">Facilitera</button>` : ''}
   </header>
   ${this.presenting ? `<button type="button" class="deck-btn sm deck-present-exit" data-act="exit-present">Avsluta presentation (Esc)</button>` : ''}
   <main class="deck-stage-wrap">
    ${isPastUnfrozen ? `<div class="deck-freeze-banner"><span>Mötet (${esc(ctx.meetingDate)}) har passerat — vill du frysa datum &amp; siffror som arkivkopia?</span><button type="button" class="deck-btn sm primary" data-act="freeze-now">🔒 Lås ögonblicksbild</button></div>` : ''}
    ${
     this.canInteractiveEdit && slide && this.showEffectsBar
      ? `<div class="deck-quick-bar">
         <strong>Inuti slide:</strong>
         ${DECK_REVEAL_MODES.map(r => `<button type="button" class="deck-btn sm ${slide.revealMode === r ? 'primary' : ''}" data-q-reveal="${r}">${esc(REVEAL_LABELS[r])}</button>`).join('')}
         ${slide.revealMode !== 'all' ? `<button type="button" class="deck-btn sm" data-q-step="1">↓ Nästa (${Math.min(slide.revealStep ?? 0, revealTotal)}/${revealTotal})</button><button type="button" class="deck-btn sm" data-q-step="all">Alla</button><button type="button" class="deck-btn sm" data-q-step="0">0</button>` : ''}
         <span style="opacity:.4">|</span>
         <strong>Mellan slides:</strong>
         ${DECK_TRANSITIONS.map(t => `<button type="button" class="deck-btn sm ${slide.transition === t ? 'primary' : ''}" data-q-tx="${t}">${esc(TRANSITION_LABELS[t])}</button>`).join('')}
         <span style="opacity:.4">|</span>
         <button type="button" class="deck-btn sm" data-q-resize-scope title="Växla om drag-resize gäller hela presentationen eller bara denna slide">${this.resizeMode === 'slide' ? '📐 Resize: Denna slide' : '📐 Resize: Alla slides'}</button>
         ${hasOffsets ? `<button type="button" class="deck-btn sm" data-q-reset-pos>Återställ placering</button>` : ''}
        </div>`
      : ''
    }
    ${
     slide
      ? `<article class="deck-slide deck-slide-resizable layout-${esc(slide.layout)} ${animateTx}" style="--slide-accent:${esc(slide.accent)};--stage-w:${effectiveSize.w}px;--stage-h:${effectiveSize.h}px">
         ${m.header ? `<header class="deck-master-header"><span>${esc(this.tok(m.header, slide, curIdx))}</span><span>${curIdx + 1} / ${slides.length}</span></header>` : ''}
         <div class="deck-master-sides">
          ${m.leftZone ? `<aside class="deck-master-side">${esc(this.tok(m.leftZone, slide, curIdx))}</aside>` : ''}
          <div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:14px">${this.renderSlideBody(slide, curIdx)}</div>
          ${m.rightZone ? `<aside class="deck-master-side right">${esc(this.tok(m.rightZone, slide, curIdx))}</aside>` : ''}
         </div>
         ${m.footer ? `<footer class="deck-master-footer"><span>${esc(this.tok(m.footer, slide, curIdx))}</span><span>${esc(this.tok(this.doc.title, slide, curIdx))}</span></footer>` : ''}
         ${tocProgress?.items?.length ? `<nav class="deck-chapter-bar" aria-label="Agenda-översikt">${tocProgress.items.map(it => `<button type="button" class="deck-chap ${it.isCurrent ? 'on' : ''}" data-toc-jump="${esc(it.slideId)}">${it.number}. ${esc(it.title)}</button>`).join('')}</nav>` : ''}
         ${slide.liveRef ? `<div style="position:absolute;top:10px;right:12px;font-size:10px;font-weight:700;padding:2px 6px;border-radius:2px;background:color-mix(in srgb,var(--stage-accent) 20%,transparent);border:1px solid color-mix(in srgb,var(--stage-accent) 45%,transparent);color:var(--stage-ink)" title="Live-länkad — uppdateras automatiskt från anteckning">⚡ Live</div>` : ''}
         ${atRevealEnd ? `<div class="deck-speaker-hint">✓ Sista objektet · → Nästa slide</div>` : ''}
         ${this.canInteractiveEdit ? `<div class="deck-stage-resize" data-stage-resize title="Dra för att ändra presentationsytans storlek"></div>` : ''}
        </article>`
      : ''
    }
    <div class="deck-controls">
     <button type="button" class="deck-btn sm" data-act="prev" ${curIdx <= 0 || (this.perms.navMode === 'follow' && !this.isAdmin) ? 'disabled' : ''}>← Föregående slide</button>
     ${slide && slide.revealMode !== 'all' ? `<button type="button" class="deck-btn sm" data-act="rev-prev">↑</button><button type="button" class="deck-btn sm" data-act="rev-next">↓ (${Math.min(slide.revealStep ?? 0, revealTotal)}/${revealTotal})</button>` : ''}
     ${this.perms.allowReactions || this.isAdmin ? `<div class="deck-rx-bar">${RX_EMOJIS.map(em => `<button type="button" class="deck-rx-btn" data-rx="${em}" aria-label="Reagera med ${em}">${em}</button>`).join('')}</div>` : ''}
     <button type="button" class="deck-btn sm" data-act="next" ${curIdx >= slides.length - 1 || (this.perms.navMode === 'follow' && !this.isAdmin) ? 'disabled' : ''}>Nästa slide →</button>
    </div>
    ${this.isAdmin && slide?.notes && !this.presenting ? `<aside class="deck-notes"><strong>Talaranteckningar:</strong> ${esc(slide.notes)}</aside>` : ''}
   </main>
   <footer class="deck-strip">
    ${slides.map((s, i) => `<button type="button" class="deck-thumb ${s.id === slide?.id ? 'on' : ''} ${this.selectedIds.has(s.id) ? 'multi-selected' : ''} ${s.hidden ? 'is-hidden-slide' : ''}" ${this.canInteractiveEdit ? 'draggable="true"' : ''} data-goto="${esc(s.id)}"><small>${i + 1} · ${esc(LAYOUT_LABELS[s.layout] ?? s.layout)}</small><b>${esc(this.tok(s.title, s, i))}</b></button>`).join('')}
    ${this.canAdd && !this.presenting ? `<button type="button" class="deck-btn sm primary" data-act="slash-open" title="Öppna snabbmeny för smarta slides (/)">+ Smart slide (/)</button><button type="button" class="deck-btn sm" data-act="add-slide">+ Ny slide</button>` : ''}
    ${this.isAdmin && slides.length > 1 && !this.presenting ? `<button type="button" class="deck-btn sm" data-act="del-slide">Ta bort aktiv</button>` : ''}
   </footer>
   <div class="deck-bulk-wrap" hidden></div>
   ${this.renderModal(slide)}
  `;

  this.updateTimerChip();

  const embedHost = this.shell.querySelector('[data-embed-mount]');
  if (embedHost && slide?.embedRoomId) {
   const tool = slide.embedTool === 'mindmap' ? 'mindmap' : slide.embedTool === 'whiteboard' ? 'whiteboard' : slide.embedTool === 'ark' ? 'ark' : 'pulse';
   const cacheKey = `${slide.id}:${tool}:${slide.embedRoomId}`;
   let el = this._embedCache?.key === cacheKey ? this._embedCache.el : null;
   if (!el) {
    const tag = tool === 'mindmap' ? 'emergens-mindmap' : tool === 'whiteboard' ? 'emergens-whiteboard' : tool === 'ark' ? 'emergens-ark' : 'emergens-pulse';
    el = document.createElement(tag);
    el.setAttribute(tool === 'whiteboard' ? 'board' : 'room', slide.embedRoomId);
    el.setAttribute('server', this.server);
    el.setAttribute('mode', tool === 'ark' ? 'widget' : 'card');
    if (tool === 'whiteboard') el.setAttribute('no-qr', '');
    if (this.getAttribute('ticket')) el.setAttribute('ticket', this.getAttribute('ticket'));
    if (this.getAttribute('admin-key')) el.setAttribute('admin-key', this.getAttribute('admin-key'));
    this._embedCache = {key: cacheKey, el};
   }
   el.setAttribute('name', this.me?.name || 'Deltagare');
   el.setAttribute('theme', theme);
   embedHost.append(el);
   embedHost.addEventListener('pointerenter', () => {
    const focused = this.root.activeElement;
    if (focused?.dataset?.inlineField) focused.blur();
   });
   embedHost.addEventListener('pointerdown', e => {
    e.stopPropagation();
    const focused = this.root.activeElement;
    if (focused?.dataset?.inlineField) focused.blur();
   });
  } else if (embedHost) {
   this._embedCache = null;
   embedHost.innerHTML = `<div style="display:grid;place-items:center;height:100%;color:var(--stage-muted);font-size:14px">Klicka på Redigera och ange ett rums-ID för att bädda in live Pulse, Mind eller Board.</div>`;
  } else {
   this._embedCache = null;
  }

  this.wireEvents(slide, revealTotal);
  this.renderBulkBar();
  this.applySearchState();
  if (this._searchCtrl?.isOpen()) this._searchCtrl.refreshPeople();
 }

 wireEvents(slide, revealTotal) {
  this.shell.querySelector('[data-act="finder"]')?.addEventListener('click', () => this.openFinder());
  this.shell.querySelector('[data-act="search"]')?.addEventListener('click', () => this.openSearch());
  this.shell.querySelector('[data-act="theme-pop"]')?.addEventListener('click', e => {
   e.stopPropagation();
   this.themePopOpen = !this.themePopOpen;
   this.render();
  });
  this.shell.querySelectorAll('[data-deck-theme-opt]').forEach(btn => {
   btn.addEventListener('click', e => {
    e.stopPropagation();
    this.setThemeInstant(btn.dataset.deckThemeOpt);
   });
  });
  this.shell.querySelector('[data-surface-select]')?.addEventListener('change', e => {
   this.op({type: 'deck.surface', surface: e.target.value});
  });
  this.shell.querySelector('[data-act="prev"]')?.addEventListener('click', () => this.stepSlide(-1));
  this.shell.querySelector('[data-act="next"]')?.addEventListener('click', () => this.stepSlide(1));
  this.shell.querySelector('[data-act="rev-prev"]')?.addEventListener('click', () => this.stepReveal(-1));
  this.shell.querySelector('[data-act="rev-next"]')?.addEventListener('click', () => this.stepReveal(1));
  this.shell.querySelector('[data-act="undo"]')?.addEventListener('click', () => this.undo());
  this.shell.querySelector('[data-act="redo"]')?.addEventListener('click', () => this.redo());
  this.shell.querySelector('[data-act="save"]')?.addEventListener('click', () => void this.saveNow());
  this.shell.querySelector('[data-act="sync"]')?.addEventListener('click', () => {
   this.localSlideId = this.doc.activeSlideId;
   this.render();
  });
  this.shell.querySelector('[data-act="preview-mode"]')?.addEventListener('click', () => {
   this.presenting = false;
   this.render();
  });
  this.shell.querySelector('[data-act="present"]')?.addEventListener('click', () => {
   this.presenting = true;
   this.modalKind = null;
   this.render();
  });
  this.shell.querySelector('[data-act="exit-present"]')?.addEventListener('click', () => {
   this.presenting = false;
   this.render();
  });
  this.shell.querySelector('[data-act="edit"]')?.addEventListener('click', () => {
   this.modalKind = 'edit';
   this.render();
  });
  this.shell.querySelector('[data-act="toggle-fx"]')?.addEventListener('click', () => {
   this.showEffectsBar = !this.showEffectsBar;
   this.render();
  });
  this.shell.querySelector('[data-act="master"]')?.addEventListener('click', () => {
   this.modalKind = 'master';
   this.render();
  });
  this.shell.querySelector('[data-act="context"]')?.addEventListener('click', () => {
   this.modalKind = 'context';
   this.render();
  });
  this.shell.querySelector('[data-act="slash-open"]')?.addEventListener('click', () => {
   this.modalKind = 'slash';
   this.slashQuery = '';
   this.render();
  });
  this.shell.querySelector('[data-act="freeze-now"]')?.addEventListener('click', () => {
   this.op({type: 'deck.context.set', action: 'freeze'});
  });
  this.shell.querySelector('[data-act="open-upcoming"]')?.addEventListener('click', () => {
   this.modalKind = 'upcoming';
   this.upcomingStatus = null;
   this.render();
  });
  this.shell.querySelector('[data-act="sync-upcoming"]')?.addEventListener('click', () => this.syncUpcomingEvents(slide));
  this.shell.querySelectorAll('[data-source-freeze]').forEach(b =>
   b.addEventListener('click', () => {
    const sid = b.dataset.sourceFreeze;
    const targetSlide = this.doc?.slides?.find(s => s.id === sid);
    const bind = targetSlide?.sourceBinding;
    if (!bind) return;
    const cacheKey = `${bind.sourceId}:${bind.viewId || 'v_approved'}:${bind.limit || 12}`;
    const cached = this.sourceViewCache.get(cacheKey);
    this.op({
     type: 'slide.freezeSource',
     slideId: sid,
     action: 'freeze',
     snapshotItems: cached?.items || bind.snapshotItems || []
    });
   })
  );
  this.shell.querySelectorAll('[data-source-unfreeze]').forEach(b =>
   b.addEventListener('click', () => {
    const sid = b.dataset.sourceUnfreeze;
    this.op({
     type: 'slide.freezeSource',
     slideId: sid,
     action: 'unfreeze'
    });
   })
  );
  this.shell.querySelectorAll('[data-source-refresh]').forEach(b =>
   b.addEventListener('click', () => {
    const sid = b.dataset.sourceRefresh;
    const targetSlide = this.doc?.slides?.find(s => s.id === sid);
    if (targetSlide?.sourceBinding)
     void this.fetchLiveSourceView(targetSlide.sourceBinding, {
      force: true
     });
   })
  );
  this.shell.querySelectorAll('[data-toc-jump]').forEach(b =>
   b.addEventListener('click', () => {
    const id = b.dataset.tocJump;
    if (!id) return;
    if (this.isAdmin) this.op({type: 'slide.goto', slideId: id});
    else {
     this.localSlideId = id;
     this.render();
    }
   })
  );
  this.shell.querySelectorAll('[data-toc-hide]').forEach(b =>
   b.addEventListener('click', e => {
    e.stopPropagation();
    const id = b.dataset.tocHide;
    if (id)
     this.op({
      type: 'slide.update',
      slideId: id,
      patch: {includeInToc: false}
     });
   })
  );
  this.shell.querySelectorAll('[data-lift-uid]').forEach(b =>
   b.addEventListener('click', async e => {
    e.stopPropagation();
    const uid = b.dataset.liftUid;
    const pool = [...(slide?.dataBinding?.cachedItems ?? []), ...(slide?.dataBinding?.manualItems ?? [])];
    const item = pool.find(it => it.uid === uid);
    if (!item) return;
    await this.op({
     type: 'slide.createFromEvent',
     afterId: slide.id,
     event: item
    });
   })
  );
  this.shell.querySelectorAll('[data-qa-resolve-inline]').forEach(b =>
   b.addEventListener('click', () =>
    this.op({
     type: 'qa.resolve',
     qaId: b.dataset.qaResolveInline,
     resolved: true
    })
   )
  );
  this.shell.querySelector('[data-act="qa-to-notes"]')?.addEventListener('click', () => {
   const openQa = (this.doc?.qa ?? []).filter(q => !q.resolved);
   if (!openQa.length) return;
   this.dispatchEvent(
    new CustomEvent('studio-transfer', {
     bubbles: true,
     composed: true,
     detail: {
      sourceTool: 'deck',
      sourceRoomId: this.roomId,
      sourceLabel: 'Öppna frågor & tips',
      targetTool: 'notes',
      items: [
       {
        kind: 'bullets',
        title: `Frågor & tips · ${this.tok(this.doc?.title || 'Deck', slide, 0)}`,
        items: openQa.map(q => `${q.text} (${q.authorName})`),
        color: slide?.accent || '#fbbf24',
        sourceTool: 'deck',
        sourceRoomId: this.roomId,
        sourceEntityId: slide?.id
       }
      ]
     }
    })
   );
  });
  this.shell.querySelector('[data-q-resize-scope]')?.addEventListener('click', () => {
   this.resizeMode = this.resizeMode === 'global' ? 'slide' : 'global';
   saveViewState(this.roomId, {resizeMode: this.resizeMode});
   this.render();
  });

  // Per-objekt effekt override
  this.shell.querySelectorAll('[data-obj-fx]').forEach(btn => {
   btn.addEventListener('click', e => {
    e.stopPropagation();
    if (!slide || !this.canInteractiveEdit) return;
    const key = btn.dataset.objFx;
    const cur = slide.blockEffects?.[key] || '';
    const idx = cur ? DECK_REVEAL_MODES.indexOf(cur) : -1;
    const nextFx = idx < DECK_REVEAL_MODES.length - 1 ? DECK_REVEAL_MODES[idx + 1] : null;
    const nextMap = {...(slide.blockEffects || {})};
    if (nextFx) nextMap[key] = nextFx;
    else delete nextMap[key];
    this.op({
     type: 'slide.update',
     slideId: slide.id,
     patch: {blockEffects: nextMap, replaceBlockEffects: true}
    });
   });
  });

  this.shell.querySelector('[data-act="qr"]')?.addEventListener('click', () => {
   const info = resolveShareInfo({
    roomId: this.roomId,
    tool: 'deck',
    server: this.server,
    shareUrl: this.getAttribute('share-url') || '',
    code: this.getAttribute('room-code') || ''
   });
   openShareQrModal(this.root, {
    title: `Dela: ${this.doc?.title || toolFullName('deck')}`,
    ...info
   });
  });

  this.shell.querySelector('[data-act="send-slide"]')?.addEventListener('click', () => {
   if (slide) this.sendSlidesTo(null, [slide]);
  });

  this.shell.querySelector('.deck-slide')?.addEventListener('contextmenu', e => {
   if (!slide) return;
   if (e.target?.closest?.('[data-embed-mount]')) return;
   e.preventDefault();
   e.stopPropagation();
   openContextMenu(this.root, {
    x: e.clientX,
    y: e.clientY,
    title: `Slide: ${slide.title || 'Slide'}`,
    items: [
     ...(this.canInteractiveEdit
      ? [
         {
          label: '✎ Redigera slide',
          onSelect: () => {
           this.modalKind = 'edit';
           this.render();
          }
         },
         {
          label: 'Duplicera slide',
          onSelect: () =>
           this.op({
            type: 'slide.add',
            afterId: slide.id,
            slide: {
             ...structuredClone(slide),
             id: undefined,
             liveRef: undefined,
             title: `${slide.title} (kopia)`
            }
           })
         },
         {divider: true}
        ]
      : []),
     {header: 'Skicka slide till…'},
     {
      label: '📝 Skicka till Notes',
      onSelect: () => this.sendSlidesTo('notes', [slide])
     },
     {
      label: '📋 Skicka till Live Board',
      onSelect: () => this.sendSlidesTo('whiteboard', [slide])
     },
     {
      label: '🧠 Skicka till Mindmap',
      onSelect: () => this.sendSlidesTo('mindmap', [slide])
     },
     {
      label: '📊 Skicka ord till Pulse',
      onSelect: () => this.sendSlidesTo('pulse', [slide])
     },
     {
      label: '✨ Välj flik eller ny flik…',
      onSelect: () => this.sendSlidesTo(null, [slide])
     }
    ]
   });
  });

  // Resizable presentationsyta (global eller per-slide override)
  const resizeHandle = this.shell.querySelector('[data-stage-resize]');
  if (resizeHandle && slide && this.canInteractiveEdit) {
   resizeHandle.addEventListener('pointerdown', e => {
    e.preventDefault();
    e.stopPropagation();
    const article = this.shell.querySelector('.deck-slide-resizable');
    if (!article) return;
    const rect = article.getBoundingClientRect();
    const startX = e.clientX;
    const startY = e.clientY;
    const startW = rect.width;
    const startH = rect.height;
    let curW = startW;
    let curH = startH;
    const onMove = ev => {
     curW = Math.max(480, Math.min(1600, Math.round(startW + (ev.clientX - startX))));
     curH = Math.max(300, Math.min(1000, Math.round(startH + (ev.clientY - startY))));
     article.style.setProperty('--stage-w', `${curW}px`);
     article.style.setProperty('--stage-h', `${curH}px`);
    };
    const onUp = () => {
     globalThis.removeEventListener('pointermove', onMove);
     globalThis.removeEventListener('pointerup', onUp);
     const size = {w: curW, h: curH};
     if (this.resizeMode === 'slide') {
      this.op({
       type: 'slide.update',
       slideId: slide.id,
       patch: {stageSize: size}
      });
     } else {
      this.op({type: 'deck.master', stageSize: size});
     }
    };
    globalThis.addEventListener('pointermove', onMove);
    globalThis.addEventListener('pointerup', onUp);
   });
  }
  this.shell.querySelector('[data-act="qa"]')?.addEventListener('click', () => {
   this.modalKind = 'qa';
   this.render();
  });
  this.shell.querySelector('[data-act="report"]')?.addEventListener('click', () => {
   this.modalKind = 'report';
   this.render();
  });
  this.shell.querySelector('[data-act="facilitate"]')?.addEventListener('click', () => {
   this.modalKind = 'facilitate';
   this.render();
  });
  this.shell.querySelector('[data-act="add-slide"]')?.addEventListener('click', () =>
   this.op({
    type: 'slide.add',
    afterId: slide?.id,
    slide: {
     layout: 'bullets',
     title: 'Ny slide',
     body: '- Punkt 1\n- Punkt 2'
    }
   })
  );
  this.shell.querySelector('[data-act="del-slide"]')?.addEventListener('click', () => slide && this.op({type: 'slide.delete', slideId: slide.id}));

  // Quick reveal / transition / reset position controls
  this.shell.querySelectorAll('[data-q-reveal]').forEach(b =>
   b.addEventListener(
    'click',
    () =>
     slide &&
     this.op({
      type: 'slide.update',
      slideId: slide.id,
      patch: {revealMode: b.dataset.qReveal, revealStep: 0}
     })
   )
  );
  this.shell.querySelectorAll('[data-q-step]').forEach(b =>
   b.addEventListener('click', () => {
    if (!slide) return;
    const v = b.dataset.qStep;
    const step = v === 'all' ? revealTotal : v === '0' ? 0 : (slide.revealStep ?? 0) + 1;
    this.op({type: 'slide.step', slideId: slide.id, step});
   })
  );
  this.shell.querySelectorAll('[data-q-tx]').forEach(b =>
   b.addEventListener(
    'click',
    () =>
     slide &&
     this.op({
      type: 'slide.update',
      slideId: slide.id,
      patch: {transition: b.dataset.qTx}
     })
   )
  );
  this.shell.querySelector('[data-q-reset-pos]')?.addEventListener(
   'click',
   () =>
    slide &&
    this.op({
     type: 'slide.update',
     slideId: slide.id,
     patch: {offsets: null}
    })
  );

  // Instant inline text editing (contenteditable)
  if (this.canEdit && slide) {
   this.shell.querySelectorAll('[data-inline-field]').forEach(el => {
    attachRefPicker(el, {
     server: this.server,
     getHeaders: () => this.graphHeaders(),
     shadowRoot: this.root
    });
    el.addEventListener('focus', () => {
     if (el.dataset.rawValue !== undefined && el.textContent !== el.dataset.rawValue) {
      el.textContent = el.dataset.rawValue;
     }
     const field = el.dataset.inlineField;
     if (field && this.rt?.crdt && slide?.id) {
      const crdtKey = `${slide.id}:${field}`;
      let crdt = this._crdtMap.get(crdtKey);
      if (!crdt) {
       crdt = createCrdtText({clientId: this.me?.id || `dk_${Math.random().toString(36).slice(2, 7)}`, initialText: slide[field] ?? ''});
       this._crdtMap.set(crdtKey, crdt);
      }
      this.rt.crdt(crdtKey, {op: 'sync', vector: crdt.getStateVector(), baseText: slide[field] ?? ''});
     }
    });
    el.addEventListener('input', () => {
     const field = el.dataset.inlineField;
     if (!field || !this.rt?.crdt || !slide?.id) return;
     const crdtKey = `${slide.id}:${field}`;
     let crdt = this._crdtMap.get(crdtKey);
     if (!crdt) {
      crdt = createCrdtText({clientId: this.me?.id || `dk_${Math.random().toString(36).slice(2, 7)}`, initialText: slide[field] ?? ''});
      this._crdtMap.set(crdtKey, crdt);
     }
     const nextVal = el.textContent;
     const {changed, ops} = crdt.applyDiff(nextVal);
     if (changed && ops.length) {
      slide[field] = crdt.toString();
      this.rt.crdt(crdtKey, {op: 'update', ops});
     }
    });
    el.addEventListener('blur', () => {
     const field = el.dataset.inlineField;
     const val = el.textContent.trim();
     if (val !== (slide[field] ?? '')) {
      this.op({
       type: 'slide.update',
       slideId: slide.id,
       patch: {[field]: val}
      });
     } else if (el.dataset.rawValue !== undefined) {
      el.textContent = this.tok(val, slide, 0);
     }
    });
    el.addEventListener('keydown', e => {
     if (
      e.key === 'Enter' &&
      !e.shiftKey &&
      el.dataset.inlineField !== 'body' &&
      el.dataset.inlineField !== 'leftBody' &&
      el.dataset.inlineField !== 'rightBody'
     ) {
      e.preventDefault();
      el.blur();
     }
    });
   });
   this.shell.querySelectorAll('[data-inline-bullet]').forEach(el => {
    el.addEventListener('blur', () => {
     const idx = Number(el.dataset.inlineBullet);
     const lines = String(slide.body || '')
      .split('\n')
      .map(l => l.replace(/^\s*[-*•]\s*/, '').trim())
      .filter(Boolean);
     const nextVal = el.textContent.trim();
     if (nextVal) lines[idx] = nextVal;
     else lines.splice(idx, 1);
     const nextBody = lines.map(l => `- ${l}`).join('\n');
     if (nextBody !== slide.body)
      this.op({
       type: 'slide.update',
       slideId: slide.id,
       patch: {body: nextBody}
      });
    });
    el.addEventListener('keydown', e => {
     if (e.key === 'Enter') {
      e.preventDefault();
      el.blur();
     }
    });
   });

   // Live block drag-to-move (persisted via slide.update offsets)
   this.shell.querySelectorAll('[data-grip]').forEach(grip => {
    grip.addEventListener('pointerdown', e => {
     if (e.button !== 0) return;
     e.preventDefault();
     const key = grip.dataset.grip;
     const block = grip.closest('[data-drag-block]');
     if (!block) return;
     const startOff = slide.offsets?.[key] ?? {x: 0, y: 0};
     const sx = e.clientX;
     const sy = e.clientY;
     let nx = startOff.x;
     let ny = startOff.y;
     block.classList.add('dragging');
     grip.setPointerCapture?.(e.pointerId);
     const onMove = ev => {
      nx = Math.max(-500, Math.min(500, Math.round(startOff.x + (ev.clientX - sx))));
      ny = Math.max(-350, Math.min(350, Math.round(startOff.y + (ev.clientY - sy))));
      block.style.transform = `translate(${nx}px, ${ny}px)`;
     };
     const onUp = () => {
      block.classList.remove('dragging');
      grip.removeEventListener('pointermove', onMove);
      grip.removeEventListener('pointerup', onUp);
      grip.removeEventListener('pointercancel', onUp);
      if (nx !== startOff.x || ny !== startOff.y) {
       this.op({
        type: 'slide.update',
        slideId: slide.id,
        patch: {offsets: {[key]: {x: nx, y: ny}}}
       });
      }
     };
     grip.addEventListener('pointermove', onMove);
     grip.addEventListener('pointerup', onUp);
     grip.addEventListener('pointercancel', onUp);
    });
   });
  }

  // Inline bullet quick-add (works in collab and add_only modes!)
  this.shell.querySelector('[data-add-bullet]')?.addEventListener('submit', e => {
   e.preventDefault();
   const input = e.target.querySelector('[name="bullet"]');
   const text = input?.value?.trim();
   if (!text || !slide) return;
   input.value = '';
   this.op({type: 'slide.appendBullet', slideId: slide.id, text});
  });

  // Slide thumbnails: click + drag-and-drop reorder
  this.shell.querySelectorAll('[data-goto]').forEach(b => {
   b.addEventListener('click', e => {
    const id = b.dataset.goto;
    if (e.shiftKey) {
     e.preventDefault();
     e.stopPropagation();
     this.selectedIds = toggleSelection(this.selectedIds, id, {
      additive: true
     });
     this.render();
     return;
    }
    if (this.selectedIds.size) this.selectedIds = new Set();
    if (this.perms.navMode === 'follow' && !this.isAdmin) return;
    saveViewState(this.roomId, {localSlideId: id});
    if (this.isAdmin) this.op({type: 'slide.goto', slideId: id});
    else {
     this.localSlideId = id;
     this.render();
    }
   });
   b.addEventListener('contextmenu', e => {
    e.preventDefault();
    e.stopPropagation();
    const targetSlide = (this.doc?.slides ?? []).find(s => s.id === b.dataset.goto);
    if (!targetSlide) return;
    const slideItem = {
     title: targetSlide.title || 'Slide',
     text: [targetSlide.title, ...(targetSlide.bullets || [])].filter(Boolean).join('\n'),
     bullets: [...(targetSlide.bullets || [])],
     kind: 'note',
     color: targetSlide.accent || '#38bdf8',
     sourceTool: 'deck',
     sourceRoomId: this.roomId,
     sourceEntityId: targetSlide.id
    };
    openContextMenu(this.root, {
     x: e.clientX,
     y: e.clientY,
     title: `Slide: ${targetSlide.title || 'Slide'}`,
     items: [
      {header: 'Skicka slide till'},
      {
       label: 'Board (kopia)',
       onSelect: () => this.dispatchTransfer('whiteboard', [slideItem], 'copy')
      },
      {
       label: 'Board (live-länk)',
       hint: 'live',
       onSelect: () => this.dispatchTransfer('whiteboard', [slideItem], 'live')
      },
      {
       label: 'Anteckningar',
       onSelect: () => this.dispatchTransfer('notes', [slideItem], 'copy')
      },
      {
       label: 'Mindmap',
       onSelect: () => this.dispatchTransfer('mindmap', [slideItem], 'copy')
      },
      {
       label: 'Pulse',
       onSelect: () => this.dispatchTransfer('pulse', [slideItem], 'copy')
      }
     ]
    });
   });
   if (this.canEdit) {
    b.addEventListener('dragstart', () => {
     this.dragThumbId = b.dataset.goto;
    });
    b.addEventListener('dragover', e => {
     e.preventDefault();
     b.classList.add('drag-over');
    });
    b.addEventListener('dragleave', () => b.classList.remove('drag-over'));
    b.addEventListener('drop', e => {
     e.preventDefault();
     b.classList.remove('drag-over');
     const targetId = b.dataset.goto;
     if (!this.dragThumbId || this.dragThumbId === targetId) return;
     const targetIdx = (this.doc?.slides ?? []).findIndex(s => s.id === targetId);
     if (targetIdx >= 0)
      this.op({
       type: 'slide.move',
       slideId: this.dragThumbId,
       index: targetIdx
      });
     this.dragThumbId = null;
    });
   }
  });

  this.shell.querySelectorAll('[data-rx]').forEach(b =>
   b.addEventListener('click', () =>
    this.op({
     type: 'reaction.send',
     slideId: slide?.id,
     emoji: b.dataset.rx
    })
   )
  );
  this.shell.querySelector('[data-modal-close]')?.addEventListener('click', () => {
   this.modalKind = null;
   this.render();
  });

  if (this.modalKind === 'edit' && slide) {
   let selectedColor = slide.accent;
   this.shell.querySelectorAll('[data-ed-color]').forEach(b =>
    b.addEventListener('click', () => {
     selectedColor = b.dataset.edColor;
     this.op({
      type: 'slide.update',
      slideId: slide.id,
      patch: {accent: selectedColor}
     });
    })
   );
   this.shell.querySelector('[data-ed="layout"]')?.addEventListener('change', e => {
    this.op({
     type: 'slide.update',
     slideId: slide.id,
     patch: {layout: e.target.value}
    });
   });
   this.shell.querySelector('[data-ed="sourcePicker"]')?.addEventListener('change', e => {
    const chosenId = e.target.value;
    const idInput = this.shell.querySelector('[data-ed="sourceId"]');
    if (idInput && chosenId) idInput.value = chosenId;
   });
   this.shell.querySelector('[data-ed-save]')?.addEventListener('click', () => {
    const val = key => this.shell.querySelector(`[data-ed="${key}"]`)?.value;
    const rawInc = val('includeInToc');
    const includeInToc = rawInc === 'true' ? true : rawInc === 'false' ? false : 'auto';
    const estRaw = val('estimatedMinutes');
    const estimatedMinutes = estRaw !== '' && estRaw !== undefined ? Number(estRaw) : null;
    const patch = {
     layout: val('layout') ?? slide.layout,
     transition: val('transition') ?? slide.transition,
     revealMode: val('revealMode') ?? slide.revealMode,
     title: val('title') ?? slide.title,
     subtitle: val('subtitle') ?? '',
     body: val('body') ?? slide.body,
     leftTitle: val('leftTitle') ?? slide.leftTitle,
     leftBody: val('leftBody') ?? slide.leftBody,
     rightTitle: val('rightTitle') ?? slide.rightTitle,
     rightBody: val('rightBody') ?? slide.rightBody,
     quoteAuthor: val('quoteAuthor') ?? slide.quoteAuthor,
     embedTool: val('embedTool') ?? slide.embedTool,
     embedRoomId: val('embedRoomId') ?? slide.embedRoomId,
     includeInToc,
     ownerName: val('ownerName') ?? slide.ownerName,
     sectionGroup: val('sectionGroup') ?? slide.sectionGroup,
     estimatedMinutes,
     accent: selectedColor,
     notes: val('notes') ?? slide.notes
    };
    const kpiLines = val('kpiLines');
    if (kpiLines !== undefined) {
     patch.kpis = kpiLines
      .split(/\r?\n/)
      .map(l => l.trim())
      .filter(Boolean)
      .map(l => {
       const [value = '', label = '', delta = '', source = ''] = l.split('|').map(x => x.trim());
       return {value, label, delta, source};
      });
    }
    const spotFacts = val('spotFacts');
    if (spotFacts !== undefined || val('spotBadge') !== undefined || val('spotQr') !== undefined) {
     const facts = (spotFacts || '')
      .split(/\r?\n/)
      .map(l => l.trim())
      .filter(Boolean)
      .map(l => {
       const [label = '', value = ''] = l.split('|').map(x => x.trim());
       return {label, value};
      });
     patch.spotlight = {
      ...(slide.spotlight || {}),
      dateBadge: val('spotBadge') ?? slide.spotlight?.dateBadge ?? '',
      qrUrl: val('spotQr') ?? slide.spotlight?.qrUrl ?? '',
      facts
     };
    }
    if (val('qaSubprompt') !== undefined) {
     patch.qaConfig = {
      ...(slide.qaConfig || {}),
      subprompt: val('qaSubprompt')
     };
    }
    const progEl = this.shell.querySelector('[data-ed="showTocProgress"]');
    if (progEl) patch.showTocProgress = progEl.checked;
    const srcId = val('sourceId');
    if (srcId !== undefined && srcId.trim()) {
     patch.sourceBinding = {
      ...(slide.sourceBinding || {}),
      sourceId: srcId.trim(),
      viewId: (val('sourceViewId') || 'v_approved').trim(),
      layout: val('sourceLayout') || 'gallery',
      limit: Number(val('sourceLimit')) || 12,
      mode: slide.sourceBinding?.mode || 'live'
     };
     for (const k of [...this.sourceViewCache.keys()]) {
      if (k.startsWith(`${patch.sourceBinding.sourceId}:`)) this.sourceViewCache.delete(k);
     }
    }
    this.modalKind = null;
    this.op({type: 'slide.update', slideId: slide.id, patch});
   });
  }

  if (this.modalKind === 'context') {
   const cval = k => this.shell.querySelector(`[data-ctx="${k}"]`)?.value ?? '';
   this.shell.querySelectorAll('[data-ctx-token]').forEach(btn =>
    btn.addEventListener('click', () => {
     const t = btn.dataset.ctxToken;
     navigator.clipboard?.writeText?.(t);
     btn.classList.add('primary');
    })
   );
   this.shell.querySelector('[data-ctx-freeze]')?.addEventListener('click', async e => {
    const action = e.currentTarget.dataset.ctxFreeze;
    await this.op({
     type: 'deck.context.set',
     action,
     officeName: cval('officeName'),
     meetingDate: cval('meetingDate'),
     meetingTime: cval('meetingTime'),
     periodStart: cval('periodStart'),
     periodEnd: cval('periodEnd')
    });
    this.modalKind = null;
    this.render();
   });
   this.shell.querySelector('[data-ctx-save]')?.addEventListener('click', async () => {
    await this.op({
     type: 'deck.context.set',
     officeName: cval('officeName'),
     meetingDate: cval('meetingDate'),
     meetingTime: cval('meetingTime'),
     periodStart: cval('periodStart'),
     periodEnd: cval('periodEnd')
    });
    this.modalKind = null;
    this.render();
   });
  }

  if (this.modalKind === 'upcoming' && slide) {
   const b = slide.dataBinding || {};
   const gatherUpcomingPatch = () => {
    const selectedUids = [...this.shell.querySelectorAll('[data-up-pick]:checked')].map(el => el.dataset.upPick);
    const customOverrides = {...(b.customOverrides || {})};
    this.shell.querySelectorAll('[data-up-note]').forEach(inp => {
     const uid = inp.dataset.upNote;
     const note = inp.value.trim();
     if (note) customOverrides[uid] = {...(customOverrides[uid] || {}), note};
     else if (customOverrides[uid]) delete customOverrides[uid].note;
    });
    const horizonDays = Number(this.shell.querySelector('[data-up="horizonDays"]')?.value) || 60;
    const viewStyle = this.shell.querySelector('[data-up="viewStyle"]')?.value || 'timeline';
    const includeOutlook = Boolean(this.shell.querySelector('[data-up="includeOutlook"]')?.checked);
    const routineFooter = this.shell.querySelector('[data-up="routineFooter"]')?.value ?? '';
    const promptFooter = this.shell.querySelector('[data-up="promptFooter"]')?.value ?? '';
    return {
     ...b,
     horizonDays,
     viewStyle,
     includeOutlook,
     selectedUids,
     customOverrides,
     routineFooter,
     promptFooter
    };
   };
   this.shell.querySelector('[data-up-sync]')?.addEventListener('click', async () => {
    await this.op({
     type: 'slide.update',
     slideId: slide.id,
     patch: {dataBinding: gatherUpcomingPatch()}
    });
    const updatedSlide = this.doc?.slides?.find(s => s.id === slide.id) ?? slide;
    await this.syncUpcomingEvents(updatedSlide);
   });
   this.shell.querySelector('[data-up-manual-form]')?.addEventListener('submit', async e => {
    e.preventDefault();
    const title = e.target.querySelector('[name="mTitle"]')?.value?.trim();
    const date = e.target.querySelector('[name="mDate"]')?.value?.trim() || '';
    const location = e.target.querySelector('[name="mLoc"]')?.value?.trim() || '';
    if (!title) return;
    const cur = gatherUpcomingPatch();
    const uid = `manual_${Date.now().toString(36)}`;
    const nextManual = [...(b.manualItems || []), {uid, source: 'manual', date, title, location}];
    await this.op({
     type: 'slide.update',
     slideId: slide.id,
     patch: {
      dataBinding: {
       ...cur,
       manualItems: nextManual,
       selectedUids: [...cur.selectedUids, uid]
      }
     }
    });
   });
   this.shell.querySelectorAll('[data-up-lift]').forEach(btn =>
    btn.addEventListener('click', async () => {
     const uid = btn.dataset.upLift;
     const pool = [...(b.cachedItems ?? []), ...(b.manualItems ?? [])];
     const item = pool.find(it => it.uid === uid);
     if (!item) return;
     this.modalKind = null;
     await this.op({
      type: 'slide.createFromEvent',
      afterId: slide.id,
      event: item
     });
    })
   );
   this.shell.querySelector('[data-up-save]')?.addEventListener('click', async () => {
    const nextBinding = gatherUpcomingPatch();
    this.modalKind = null;
    await this.op({
     type: 'slide.update',
     slideId: slide.id,
     patch: {dataBinding: nextBinding}
    });
   });
  }

  if (this.modalKind === 'slash') {
   const searchEl = this.shell.querySelector('[data-slash-search]');
   searchEl?.focus();
   searchEl?.addEventListener('input', e => {
    this.slashQuery = e.target.value;
    this.render();
    const nextInp = this.shell.querySelector('[data-slash-search]');
    if (nextInp) {
     nextInp.focus();
     nextInp.setSelectionRange(nextInp.value.length, nextInp.value.length);
    }
   });
   const presetMap = {
    upcoming: {
     layout: 'upcoming',
     title: 'Planerade aktiviteter',
     subtitle: 'Levande aggregat från C3 & Outlook'
    },
    toc: {
     layout: 'toc',
     title: 'Agenda',
     subtitle: 'Uppdateras automatiskt'
    },
    'kpi-digest': {
     layout: 'kpi-digest',
     title: 'Siffror och annat kul',
     kpis: [
      {
       value: '304 MSEK',
       label: 'Omsättning',
       delta: 'Rekord',
       source: 'Fredagsmejlet'
      }
     ],
     body: '- Viktiga höjdpunkter'
    },
    spotlight: {
     layout: 'spotlight',
     title: 'Event-spotlight',
     spotlight: {
      dateBadge: '{{meeting.date}}',
      facts: [
       {label: 'När', value: 'Tid & datum'},
       {label: 'Var', value: '{{office.name}}'}
      ]
     }
    },
    'qa-live': {
     layout: 'qa-live',
     title: 'Frågor? Eller har jag missat något?',
     subtitle: 'Scanna QR-koden eller skicka i Q&A'
    },
    bullets: {
     layout: 'bullets',
     title: 'Ny slide',
     body: '- Punkt 1\n- Punkt 2'
    },
    split: {
     layout: 'split',
     title: 'Två kolumner',
     leftTitle: 'Spår A',
     leftBody: '…',
     rightTitle: 'Spår B',
     rightBody: '…'
    },
    quote: {
     layout: 'quote',
     title: 'Citat',
     body: 'Vad är viktigast härnäst?',
     quoteAuthor: 'Facilitator'
    },
    embed: {
     layout: 'embed',
     title: 'Live-verktyg',
     embedTool: 'pulse',
     embedRoomId: ''
    }
   };
   this.shell.querySelectorAll('[data-slash-add]').forEach(btn =>
    btn.addEventListener('click', async () => {
     const def = presetMap[btn.dataset.slashAdd] || {
      layout: 'bullets',
      title: 'Ny slide'
     };
     this.modalKind = null;
     await this.op({type: 'slide.add', afterId: slide?.id, slide: def});
    })
   );
  }

  if (this.modalKind === 'qa') {
   this.shell.querySelector('[data-qa-form]')?.addEventListener('submit', e => {
    e.preventDefault();
    const input = e.target.querySelector('[name="qaText"]');
    const text = input?.value?.trim();
    if (!text) return;
    input.value = '';
    this.op({type: 'qa.add', slideId: slide?.id, text});
   });
   this.shell.querySelectorAll('[data-qa-res]').forEach(b => b.addEventListener('click', () => this.op({type: 'qa.resolve', qaId: b.dataset.qaRes})));
   this.shell.querySelectorAll('[data-qa-del]').forEach(b => b.addEventListener('click', () => this.op({type: 'qa.delete', qaId: b.dataset.qaDel})));
  }

  if (this.modalKind === 'report') {
   this.shell.querySelectorAll('[data-rep-tab]').forEach(b =>
    b.addEventListener('click', () => {
     this.reportTab = b.dataset.repTab;
     this.render();
    })
   );
   this.shell.querySelector('[data-rep-copy]')?.addEventListener('click', () => {
    navigator.clipboard?.writeText?.(deckToMarkdown(this.doc));
   });
   this.shell.querySelector('[data-rep-dl]')?.addEventListener('click', () => {
    const blob = new Blob([deckToHtml(this.doc)], {
     type: 'text/html;charset=utf-8'
    });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${this.doc.title || 'studio-deck'}.html`;
    a.click();
    URL.revokeObjectURL(a.href);
   });
  }

  if (this.modalKind === 'facilitate') {
   this.shell
    .querySelectorAll('[data-perm-edit]')
    .forEach(b => b.addEventListener('click', () => this.op({type: 'deck.permissions', editMode: b.dataset.permEdit})));
   this.shell
    .querySelectorAll('[data-perm-nav]')
    .forEach(b => b.addEventListener('click', () => this.op({type: 'deck.permissions', navMode: b.dataset.permNav})));
   this.shell.querySelector('[data-perm-qa]')?.addEventListener('click', e =>
    this.op({
     type: 'deck.permissions',
     allowQa: e.currentTarget.dataset.permQa === '1'
    })
   );
   this.shell.querySelector('[data-perm-rx]')?.addEventListener('click', e =>
    this.op({
     type: 'deck.permissions',
     allowReactions: e.currentTarget.dataset.permRx === '1'
    })
   );
   this.shell.querySelectorAll('[data-fac-theme]').forEach(b => b.addEventListener('click', () => this.setThemeInstant(b.dataset.facTheme)));
   this.shell.querySelectorAll('[data-fac-timer]').forEach(b =>
    b.addEventListener('click', () => {
     const ms = Number(b.dataset.facTimer);
     this.op({
      type: 'deck.timer',
      timer: ms > 0 ? {endsAt: Date.now() + ms, durationMs: ms} : null
     });
    })
   );
   this.shell.querySelectorAll('[data-fac-wm]').forEach(b =>
    b.addEventListener('click', () => {
     const act = b.dataset.facWm;
     if (act === 'none') return this.op({type: 'deck.watermark', watermark: null});
     if (act === 'consid')
      return this.op({
       type: 'deck.watermark',
       watermark: {
        preset: 'consid',
        text: '',
        style: 'center',
        opacity: 0.08
       }
      });
     const text = this.shell.querySelector('[data-fac-wm-text]')?.value?.trim() || '';
     this.op({
      type: 'deck.watermark',
      watermark: text ? {preset: 'custom', text, style: 'center', opacity: 0.08} : null
     });
    })
   );
   this.shell.querySelector('[data-fac-save-close]')?.addEventListener('click', async () => {
    const text = this.shell.querySelector('[data-fac-wm-text]')?.value?.trim() || '';
    if (text) {
     await this.op({
      type: 'deck.watermark',
      watermark: {
       preset: 'custom',
       text,
       style: 'center',
       opacity: 0.08
      }
     });
    }
    this.modalKind = null;
    this.render();
   });
  }

  if (this.modalKind === 'master') {
   const val = k => this.shell.querySelector(`[data-m="${k}"]`)?.value ?? '';
   this.shell.querySelector('[data-m-reset-slide]')?.addEventListener('click', async () => {
    if (slide)
     await this.op({
      type: 'slide.update',
      slideId: slide.id,
      patch: {stageSize: null}
     });
    this.modalKind = null;
    this.render();
   });
   this.shell.querySelector('[data-m-save]')?.addEventListener('click', async () => {
    await this.op({
     type: 'deck.master',
     header: val('header'),
     footer: val('footer'),
     leftZone: val('leftZone'),
     rightZone: val('rightZone'),
     font: val('font'),
     stageSize: {
      w: Number(val('stageW')) || 960,
      h: Number(val('stageH')) || 540
     }
    });
    this.modalKind = null;
    this.render();
   });
  }
 }
}

if (!globalThis.customElements?.get?.('emergens-deck')) {
 globalThis.customElements?.define?.('emergens-deck', EmergensDeck);
}
