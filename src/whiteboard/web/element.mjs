// <emergens-whiteboard board="…" server="https://…"> – fristående webbkomponent.
// Bäddas in i vilken sida som helst (Emergens, C3/Inertia, Teams-flik, ren HTML).
//
// Attribut: board (krävs), server (bas-URL, standard: sidans origin), name, ticket,
//           admin-key, no-qr, embed (döljer egen toppmeny), theme, watermark.
// Händelser: board-ready, board-change, board-error (CustomEvent på elementet).

import {connectRealtime} from '../../realtime/client.mjs';
import '../../pulse/web/element.mjs';
import {
 applyOp,
 applyPatch,
 canEdit,
 colorFor,
 findOpenSpot,
 hasScatteredItems,
 newId,
 NOTE_COLORS,
 notePoints,
 picksLeft,
 pointsLeft,
 REACTIONS
} from '../model.mjs';
import {findTwinPairs} from '../twins.mjs';
import {looksLikeChecklist, parseAnyDataToTable, parseChecklistText} from '../../notes/parsers.mjs';
import {qrSvg} from '../../qr/qr.mjs';
import {openContextMenu} from '../../suite/contextMenu.mjs';
import {resolveShareInfo} from '../../suite/share.mjs';
import {isSoundEnabled, playTone, setSoundEnabled} from './audio.mjs';
import {burst, confetti, countdown, toast} from './fx.mjs';
import {icon, reactionGraphic} from './icons.mjs';
import {
 confirmDialog,
 DEFAULT_PHASES,
 openAdminDrawer,
 openComments,
 openEmbedFocus,
 openExport,
 openInserter,
 openReplay,
 openShare,
 openTwinMerge
} from './panels.mjs';

const STORE = globalThis.localStorage ?? {getItem: () => null, setItem: () => {}, removeItem: () => {}};
const SESSION = globalThis.sessionStorage ?? STORE;
const TEXT_COLORS = ['#18181b', '#2563eb', '#dc2626', '#059669', '#d97706', '#7c3aed', '#64748b'];
const THEMES = [
 {id: 'light', label: 'Ljust', ico: 'sun'},
 {id: 'dark', label: 'Mörkt', ico: 'moon'},
 {id: 'system', label: 'System', ico: 'monitor'},
 {id: 'christmas', label: 'Jul', ico: 'treePine'}
];
const reducer = {apply: (doc, op, me) => applyOp(doc, op, me), patch: applyPatch};
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]);
const initials = name =>
 String(name ?? '?')
  .split(/\s+/)
  .map(w => w.match(/\p{L}|\p{N}/u)?.[0] ?? '')
  .join('')
  .slice(0, 2)
  .toUpperCase() || '?';

const formatClock = sec => `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;

function clientId() {
 let id = STORE.getItem('emergens.board.client');
 if (!id) {
  id = newId('c').replace('_', '');
  STORE.setItem('emergens.board.client', id);
 }
 return id;
}

function playChime() {
 try {
  const Ctx = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!Ctx) return;
  const ctx = new Ctx();
  const now = ctx.currentTime;
  for (const [freq, delay] of [
   [587.33, 0],
   [880, 0.14]
  ]) {
   const osc = ctx.createOscillator();
   const gain = ctx.createGain();
   osc.type = 'sine';
   osc.frequency.setValueAtTime(freq, now + delay);
   gain.gain.setValueAtTime(0.001, now + delay);
   gain.gain.exponentialRampToValueAtTime(0.08, now + delay + 0.02);
   gain.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.45);
   osc.connect(gain);
   gain.connect(ctx.destination);
   osc.start(now + delay);
   osc.stop(now + delay + 0.5);
  }
  setTimeout(() => ctx.close?.(), 900);
 } catch {
  // ljud är valfritt
 }
}

export class EmergensWhiteboard extends HTMLElement {
 static observedAttributes = ['board', 'theme', 'watermark'];

 constructor() {
  super();
  this.root = this.attachShadow({mode: 'open'});
  this.view = {x: 0, y: 0, z: 1};
  this.doc = null;
  this.me = null;
  this.meta = null;
  this.selected = null;
  this.editing = null;
  this.editingTitle = false;
  this.editingSection = null;
  this.connectingFrom = null;
  this.selectedConnector = null;
  this.hoveredId = null;
  this.lastSpotlightId = null;
  this.timerPopOpen = false;
  this.timerMinutes = 3;
  this.timerGhost = false;
  this.noteEls = new Map();
  this.sectionEls = new Map();
  this.cursorEls = new Map();
  this.remoteDrags = new Map();
  this.localDrag = null;
  this.following = null;
  this.highfiveCooldown = new Map();
  this.wasMasked = new Set();
  this.checkinEls = new Map();
  this.embedEls = new Map();
  this.lens = 'normal';
  this.activeTabId = 'tab_main';
  this.inputTimestamps = [];
  this.lastActivityAt = Date.now();
  this.nudgeDismissed = false;
  this.renderQueued = false;
  this.lastCursor = null;
  this.mediaQuery = globalThis.matchMedia?.('(prefers-color-scheme: dark)');
  this.onSystemTheme = () => {
   if (this.getThemePreference() === 'system') this.applyTheme();
  };
 }

 get server() {
  return (this.getAttribute('server') || location.origin).replace(/\/$/, '');
 }
 get boardId() {
  return this.getAttribute('board');
 }
 get adminKey() {
  return this.getAttribute('admin-key') || STORE.getItem(`emergens.board.admin.${this.boardId}`) || '';
 }
 get isAdmin() {
  return this.me?.role === 'admin';
 }

 getThemePreference() {
  return this.getAttribute('theme') || STORE.getItem('emergens.board.theme') || 'system';
 }

 getEnterMode() {
  return STORE.getItem('emergens.board.enterMode') || 'shift';
 }

 setEnterMode(mode) {
  STORE.setItem('emergens.board.enterMode', mode);
 }

 getPersonalBlur() {
  return STORE.getItem('emergens.board.blurOthers') === '1';
 }

 setPersonalBlur(enabled) {
  STORE.setItem('emergens.board.blurOthers', enabled ? '1' : '0');
  this.queueRender();
 }

 unlockedToolsSet() {
  if (!this.hasAttribute('unlocked-tools')) return null;
  const raw = (this.getAttribute('unlocked-tools') || '').trim();
  if (!raw) return new Set();
  return new Set(
   raw
    .split(',')
    .map(s => s.trim())
    .filter(Boolean)
  );
 }

 hasAnyInsertable() {
  const set = this.unlockedToolsSet();
  if (set === null) return true;
  return set.has('live_pulse') || set.has('mindmap');
 }

 setTheme(pref) {
  STORE.setItem('emergens.board.theme', pref);
  this.applyTheme();
  this.renderTopbar();
  this.renderTabs();
 }

 applyTheme() {
  const pref = this.getThemePreference();
  const resolved = pref === 'system' ? (this.mediaQuery?.matches ? 'dark' : 'light') : pref;
  this.setAttribute('data-theme', resolved);
  if (!this.hasAttribute('embed') && globalThis.document?.documentElement) {
   document.documentElement.dataset.theme = resolved;
  }
  const snow = this.$?.('.snow-layer');
  if (snow) {
   if (resolved === 'christmas') {
    snow.hidden = false;
    if (!snow.childElementCount) {
     snow.innerHTML = Array.from({length: 22}, (_, i) => {
      const left = ((i * 37) % 100).toFixed(1);
      const sz = 2 + (i % 3);
      const dur = 10 + (i % 7) * 2;
      const del = -((i * 1.7) % 14).toFixed(1);
      const drift = ((i % 2 ? 1 : -1) * (15 + (i % 4) * 12)).toFixed(0);
      return `<i class="flake" style="left:${left}%;--sz:${sz}px;--dur:${dur}s;--del:${del}s;--drift:${drift}px"></i>`;
     }).join('');
    }
   } else {
    snow.hidden = true;
   }
  }
 }

 connectedCallback() {
  this.root.innerHTML = `<link rel="stylesheet" href="${new URL('./board.css', import.meta.url)}">
<div class="board" data-state="connecting">
 <div class="watermark" aria-hidden="true" hidden><span></span></div>
 <div class="snow-layer" aria-hidden="true" hidden></div>
 <div class="viewport" tabindex="0" aria-label="Whiteboard-yta. Dubbelklicka för ny lapp.">
  <div class="world"><div class="sections"></div><div class="checkins"></div><div class="embeds"></div><svg class="connectors" aria-hidden="true"></svg><div class="clusters"></div><div class="notes"></div><div class="cursors"></div></div>
 </div>
 <header class="topbar"></header>
 <div class="tabbar" role="tablist" aria-label="Flikar"></div>
 <div class="phase-banner" hidden></div>
 <div class="ghost-banner" hidden></div>
 <div class="spotlight-bar" hidden></div>
 <div class="timepoll-bar" hidden></div>
 <div class="conn-bar" hidden></div>
 <div class="connect-hint" hidden></div>
 <div class="capsule-card" hidden></div>
 <div class="nudge-bar" hidden></div>
 <nav class="dock" aria-label="Verktyg"></nav>
 <div class="zoombar"><button data-z="-" aria-label="Zooma ut">−</button><button data-z="fit" class="zoom-level" aria-label="Visa allt">100%</button><button data-z="+" aria-label="Zooma in">+</button></div>
 <aside class="qr-corner" hidden></aside>
 <div class="layer"></div>
</div>`;
  this.$ = sel => this.root.querySelector(sel);
  this.boardEl = this.$('.board');
  this.viewport = this.$('.viewport');
  this.world = this.$('.world');
  this.applyTheme();
  this.mediaQuery?.addEventListener?.('change', this.onSystemTheme);
  this.root.addEventListener('tool-export-items', e => this.importToolItems(e.detail?.items));
  this.root.addEventListener('studio-activity', () => {
   this.lastActivityAt = Date.now();
  });
  this.root.addEventListener('tool-expand', e => {
   const embId = e.target?.closest?.('[data-embed-id]')?.dataset?.embedId;
   if (embId) openEmbedFocus(this, embId);
  });
  this.bindCanvas();
  this.root.addEventListener('click', e => {
   const target = e.target instanceof Element ? e.target : null;
   if (!target) return;
   if (target.closest('.topbar')) {
    this.handleTopbarClick(e);
    return;
   }
   const sact = target.closest('[data-sact]');
   if (sact) {
    const secEl = sact.closest('.section');
    if (secEl?.dataset.id) this.sectionMenu(secEl.dataset.id, sact);
   }
  });
  this.$('.topbar').addEventListener('keydown', e => {
   if ((e.key === 'Enter' || e.key === ' ') && e.target.closest('.title') && this.isAdmin) {
    e.preventDefault();
    this.startTitleEdit();
   }
  });
  this.$('.zoombar').addEventListener('click', e => {
   const z = e.target.closest('button')?.dataset.z;
   if (z === 'fit') this.fit();
   else if (z) this.zoomAt(z === '+' ? 1.2 : 1 / 1.2);
  });
  this.start();
 }

 disconnectedCallback() {
  this.rt?.close();
  this.rt = null;
  clearInterval(this.clock);
  this.mediaQuery?.removeEventListener?.('change', this.onSystemTheme);
 }

 attributeChangedCallback(name, old, value) {
  if (name === 'board' && old && old !== value && this.isConnected) {
   this.rt?.close();
   this.start();
  }
  if (name === 'theme' && this.isConnected) this.applyTheme();
  if (name === 'watermark' && this.isConnected) this.renderWatermark();
 }

 // ---------- uppkoppling ----------

 async start() {
  const id = this.boardId;
  if (!id) return;
  try {
   const res = await fetch(`${this.server}/api/boards/${id}`);
   if (!res.ok) throw new Error((await res.json()).error ?? 'Boardet finns inte.');
   this.meta = await res.json();
  } catch (error) {
   return this.fatal(error.message);
  }
  const hello = {clientId: clientId()};
  const ticket = this.getAttribute('ticket');
  const session = SESSION.getItem(`emergens.board.session.${id}`);
  const adminKey = this.getAttribute('admin-key') || STORE.getItem(`emergens.board.admin.${id}`);
  if (adminKey) hello.adminKey = adminKey;
  if (ticket) hello.ticket = ticket;
  else if (session) hello.session = session;
  else {
   const name = this.getAttribute('name') || STORE.getItem('emergens.board.name');
   hello.name = name || (await this.askName());
  }
  this.connect(hello);
 }

 connect(hello) {
  const rt = connectRealtime({url: `${this.server.replace(/^http/, 'ws')}/ws`, room: this.boardId, hello, reducer});
  this.rt = rt;
  rt.on('status', status => {
   this.boardEl.dataset.state = status;
   this.renderTopbar();
   this.renderTabs();
  });
  rt.on('welcome', (msg, initialDoc) => {
   this.me = msg.you;
   if (msg.session) SESSION.setItem(`emergens.board.session.${this.boardId}`, msg.session);
   if (hello.name) STORE.setItem('emergens.board.name', hello.name);
   if (initialDoc) {
    this.doc = initialDoc;
    this.queueRender();
   }
   if (!this.ready) {
    this.ready = true;
    requestAnimationFrame(() => this.fit(false));
    this.dispatchEvent(new CustomEvent('board-ready', {detail: {me: this.me, board: this.boardId}}));
    if (this.isAdmin && !STORE.getItem('emergens.board.tip.admin')) {
     toast(this.boardEl, 'Du är facilitator – klicka Facilitera för rundor, röstning och export.', {ms: 5500});
     STORE.setItem('emergens.board.tip.admin', '1');
    }
   }
  });
  rt.on('doc', doc => {
   const prevSeq = this.doc?.seq ?? -1;
   this.doc = doc;
   if (doc?.seq !== prevSeq) this.lastActivityAt = Date.now();
   this.queueRender();
   this.dispatchEvent(new CustomEvent('board-change', {detail: {seq: doc.seq}}));
   this.dispatchEvent(
    new CustomEvent('studio-source-updated', {
     bubbles: true,
     composed: true,
     detail: {tool: 'whiteboard', roomId: this.boardId, doc: this.doc}
    })
   );
  });
  rt.on('peers', () => {
   for (const [cid, el] of this.cursorEls) {
    if (!rt.peers.has(cid)) {
     el.remove();
     this.cursorEls.delete(cid);
    }
   }
   this.renderTopbar();
   this.renderTabs();
   this.followTick();
  });
  rt.on('cursors', c => {
   if (c && Object.keys(c).length) this.lastActivityAt = Date.now();
   this.updateCursors(c);
  });
  rt.on('signal', (kind, data, from) => this.onSignal(kind, data, from));
  rt.on('rejected', error => error && toast(this.boardEl, error, {tone: 'warn'}));
  rt.on('error', (message, fatal) => {
   if (!fatal) return toast(this.boardEl, message, {tone: 'warn'});
   if (hello.session && /Sessionen|biljett|Biljett/.test(message)) {
    SESSION.removeItem(`emergens.board.session.${this.boardId}`);
    this.rt.close();
    delete hello.session;
    this.askName().then(name => this.connect({...hello, name}));
    return;
   }
   this.fatal(message);
  });
  rt.on('rtt', () => this.renderStatus());
  clearInterval(this.clock);
  this.clock = setInterval(() => {
   this.renderGhostBanner();
   this.renderTimerTick();
   this.renderTimePoll();
   this.renderNudge();
  }, 500);
 }

 fatal(message) {
  this.boardEl.dataset.state = 'error';
  this.$('.layer').innerHTML =
   `<div class="modal-backdrop"><div class="modal" role="alertdialog" aria-labelledby="fatal-title"><h2 id="fatal-title">Det gick inte att öppna boardet</h2><p>${esc(message)}</p>${
    this.meta?.loginUrl ? `<a class="btn primary" href="${esc(this.meta.loginUrl)}">Logga in via Microsoft</a>` : ''
   }<a class="btn" href="${esc(this.server)}/">Till startsidan</a></div></div>`;
  this.dispatchEvent(new CustomEvent('board-error', {detail: {message}}));
 }

 askName() {
  return new Promise(resolve => {
   const layer = this.$('.layer');
   const suggested = STORE.getItem('emergens.board.name') ?? '';
   layer.innerHTML = `<div class="modal-backdrop"><form class="modal join" aria-labelledby="join-title">
 <div class="join-mark" aria-hidden="true">${icon('boardMark', 22)}</div>
 <h2 id="join-title">${esc(this.meta?.title ?? 'Gå med')}</h2>
 <p class="muted">${this.meta?.peers ? `${this.meta.peers} är redan här.` : 'Du är först på plats!'} Vad ska de andra se på din muspekare?</p>
 <label class="field"><span>Ditt namn</span><input name="name" autocomplete="name" maxlength="40" required value="${esc(suggested)}" placeholder="Förnamn Efternamn"></label>
 <button class="btn primary big" type="submit">Hoppa in</button>
 ${this.meta?.loginUrl ? `<div class="or"><span>eller</span></div><a class="btn ms" href="${esc(this.meta.loginUrl)}"><span class="ms-logo" aria-hidden="true"></span>Logga in med Microsoft / Teams</a>` : ''}
</form></div>`;
   const form = layer.querySelector('form');
   const input = form.querySelector('input');
   setTimeout(() => input.focus(), 30);
   form.addEventListener('submit', e => {
    e.preventDefault();
    const name = input.value.trim();
    if (!name) return;
    layer.innerHTML = '';
    resolve(name);
   });
  });
 }

 // ---------- operationer ----------

 recordActivity(kind = 'edit') {
  const now = Date.now();
  this.lastActivityAt = now;
  this.inputTimestamps.push(now);
  this.inputTimestamps = this.inputTimestamps.filter(t => now - t < 60_000);
  this.rt?.presence({typingRate: this.inputTimestamps.length});
  this.dispatchEvent(new CustomEvent('studio-activity', {bubbles: true, composed: true, detail: {source: 'whiteboard', room: this.boardId, kind}}));
  if (kind === 'pick' || kind === 'note' || kind === 'reveal') playTone(kind);
 }

 async op(operation) {
  const result = await this.rt?.op?.(operation);
  if (result?.ok) {
   const k =
    operation.type === 'note.pick' || operation.type === 'note.points.set'
     ? 'pick'
     : operation.type === 'round.reveal'
       ? 'reveal'
       : operation.type === 'note.create'
         ? 'note'
         : 'edit';
   this.recordActivity(k);
   if (result.state) this.doc = result.state;
   this.dispatchEvent(
    new CustomEvent('studio-source-updated', {
     bubbles: true,
     composed: true,
     detail: {tool: 'whiteboard', roomId: this.boardId, doc: this.doc}
    })
   );
  }
  return result;
 }

 saveNow() {
  return this.rt?.flushNow?.();
 }

 myColor() {
  if (this.doc?.settings.colorMode === 'assigned' && !this.isAdmin) return colorFor(this.me.id);
  return STORE.getItem('emergens.board.color') || colorFor(this.me?.id ?? 'x');
 }

 async createNote({x, y, kind = 'note', text = '', title = '', headers, rows, checklist, color = null, pinned = false, edit = true} = {}) {
  if (!this.doc || !this.me) return;
  const center = this.screenToWorld(this.viewport.clientWidth / 2, this.viewport.clientHeight / 2);
  const w = kind === 'table' ? 420 : kind === 'checklist' ? 280 : kind === 'heading' ? 360 : kind === 'text' ? 280 : kind === 'ticket' ? 220 : 200;
  const h = kind === 'table' ? 240 : kind === 'checklist' ? 220 : kind === 'heading' ? 60 : kind === 'text' ? 96 : kind === 'ticket' ? 140 : 150;
  const id = newId('n');
  // Lite slump så att lappar från dock-knappen inte hamnar exakt på varandra.
  const jitter = () => (x !== undefined ? 0 : Math.round(Math.random() * 60 - 30));
  const pos = {x: Math.round((x ?? center.x + jitter()) - w / 2), y: Math.round((y ?? center.y + jitter()) - h / 2)};
  const noteColor = color ?? (kind === 'heading' || kind === 'text' || kind === 'table' || kind === 'checklist' ? '#18181b' : this.myColor());
  const opPayload = {type: 'note.create', id, kind, text, title, color: noteColor, pinned, tabId: this.activeTabId || 'tab_main', ...pos, w, h};
  if (kind === 'table') {
   opPayload.headers = Array.isArray(headers) && headers.length ? headers : ['Kolumn 1', 'Kolumn 2'];
   opPayload.rows = Array.isArray(rows) && rows.length ? rows : [['', '']];
  }
  if (kind === 'checklist') {
   opPayload.items = Array.isArray(checklist) && checklist.length ? checklist : [{id: newId('chk'), text: '', done: false}];
  }
  const r = await this.op(opPayload);
  if (r?.ok && edit && kind !== 'table' && kind !== 'checklist') {
   this.render();
   this.select(id);
   this.startEdit(id, {fresh: true});
  } else if (r?.ok && kind === 'checklist') {
   this.render();
   this.select(id);
   const firstId = opPayload.items[0]?.id;
   if (firstId) requestAnimationFrame(() => this.root.querySelector(`[data-bchk-text="${id}"][data-item-id="${firstId}"]`)?.focus());
  } else if (r?.ok && kind === 'table') {
   this.render();
   this.select(id);
   requestAnimationFrame(() => this.root.querySelector(`[data-btbl-cell="${id}"][data-row="0"][data-col="0"]`)?.focus());
  }
  return r;
 }

 async createSection() {
  if (!this.doc || !this.isAdmin) return;
  const center = this.screenToWorld(this.viewport.clientWidth / 2, this.viewport.clientHeight / 2);
  const id = `s_${Date.now().toString(36)}`;
  const spot = findOpenSpot(this.doc, this.activeTabId || 'tab_main', 520, 600, center);
  const r = await this.op({
   type: 'section.create',
   id,
   title: 'Ny sektion',
   tabId: this.activeTabId || 'tab_main',
   x: spot.x,
   y: spot.y,
   w: 520,
   h: 600
  });
  if (r.ok) {
   this.render();
   this.startSectionEdit(id, 'title');
  }
 }

 // ---------- koordinater och vy ----------

 screenToWorld(sx, sy) {
  return {x: (sx - this.view.x) / this.view.z, y: (sy - this.view.y) / this.view.z};
 }
 worldToScreen(wx, wy) {
  return {x: wx * this.view.z + this.view.x, y: wy * this.view.z + this.view.y};
 }

 applyView(animate = false) {
  this.world.classList.toggle('animate', animate);
  this.world.style.transform = `translate(${this.view.x}px, ${this.view.y}px) scale(${this.view.z})`;
  this.world.style.setProperty('--iz', String(1 / this.view.z));
  this.$('.zoom-level').textContent = `${Math.round(this.view.z * 100)}%`;
  this.boardEl.style.setProperty('--grid', `${24 * this.view.z}px`);
  this.boardEl.style.setProperty('--gx', `${this.view.x}px`);
  this.boardEl.style.setProperty('--gy', `${this.view.y}px`);
  clearTimeout(this.viewTimer);
  this.viewTimer = setTimeout(() => this.rt?.presence({viewport: this.viewCenter()}), 250);
 }

 viewCenter() {
  const c = this.screenToWorld(this.viewport.clientWidth / 2, this.viewport.clientHeight / 2);
  return {x: Math.round(c.x), y: Math.round(c.y), z: Math.round(this.view.z * 100) / 100};
 }

 centerOn({x, y, z}, animate = true) {
  this.view.z = Math.min(3, Math.max(0.1, z ?? this.view.z));
  this.view.x = this.viewport.clientWidth / 2 - x * this.view.z;
  this.view.y = this.viewport.clientHeight / 2 - y * this.view.z;
  this.applyView(animate);
 }

 zoomAt(factor, sx = this.viewport.clientWidth / 2, sy = this.viewport.clientHeight / 2) {
  const before = this.screenToWorld(sx, sy);
  this.view.z = Math.min(3, Math.max(0.1, this.view.z * factor));
  this.view.x = sx - before.x * this.view.z;
  this.view.y = sy - before.y * this.view.z;
  this.applyView();
 }

 fit(animate = true) {
  if (!this.doc) return;
  const boxes = [...Object.values(this.doc.sections), ...Object.values(this.doc.notes)];
  if (!boxes.length) return this.centerOn({x: 0, y: 0, z: 1}, animate);
  const minX = Math.min(...boxes.map(b => b.x));
  const minY = Math.min(...boxes.map(b => b.y));
  const maxX = Math.max(...boxes.map(b => b.x + b.w));
  const maxY = Math.max(...boxes.map(b => b.y + b.h));
  const pad = 80;
  const z = Math.min(1.2, (this.viewport.clientWidth - pad * 2) / (maxX - minX || 1), (this.viewport.clientHeight - pad * 2 - 60) / (maxY - minY || 1));
  this.centerOn({x: (minX + maxX) / 2, y: (minY + maxY) / 2 + 20 / z, z}, animate);
 }

 // ---------- pekare och tangentbord ----------

 bindCanvas() {
  const vp = this.viewport;
  const pointers = new Map();
  let pan = null;
  let pinch = null;

  vp.addEventListener('dragstart', e => e.preventDefault());

  vp.addEventListener('pointerdown', e => {
   if (e.target.closest('button, textarea, input, select, .popover, .timer-pop, .theme-pop')) return;
   if (e.button === 2) return;
   if (e.button === 1) e.preventDefault();
   pointers.set(e.pointerId, {x: e.clientX, y: e.clientY});
   if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    pinch = {dist: Math.hypot(a.x - b.x, a.y - b.y), z: this.view.z};
    this.cancelDrag();
    pan = null;
    vp.classList.remove('panning');
    return;
   }
   const noteEl = e.target.closest('.note');
   const sectionHeader = e.target.closest('.section-header');
   const connHit = e.target.closest('.conn-hit');
   const resize = e.target.closest('.resize, .resize-e, .resize-s');
   const resizeAxis = resize?.classList.contains('resize-e') ? 'x' : resize?.classList.contains('resize-s') ? 'y' : 'both';
   if (this.connectingFrom && e.button === 0) {
    const targetId = noteEl?.dataset.id || e.target.closest('.section')?.dataset.id || null;
    const fromId = this.connectingFrom;
    this.connectingFrom = null;
    this.renderConnectHint();
    if (targetId && targetId !== fromId) {
     this.op({type: 'connector.create', id: newId('c'), fromId, toId: targetId, routing: 'step', directed: true});
    }
    this.renderConnectors();
    return;
   }
   if (connHit && e.button === 0) {
    this.selectedConnector = connHit.dataset.cid;
    this.select(null);
    this.renderConnectors();
    this.renderConnBar();
    return;
   }
   this.selectedConnector = null;
   this.renderConnBar();
   if (noteEl && e.button === 0) {
    const note = this.doc?.notes[noteEl.dataset.id];
    if (!note) return;
    this.select(note.id);
    if (this.editing === note.id) return;
    const allowed = canEdit(this.doc, note, this.me);
    if (!allowed.ok) {
     noteEl.classList.remove('shake');
     void noteEl.offsetWidth;
     noteEl.classList.add('shake');
     return;
    }
    this.localDrag = {
     kind: resize ? 'note-resize' : 'note',
     id: note.id,
     pointerId: e.pointerId,
     captured: false,
     sx: e.clientX,
     sy: e.clientY,
     ox: note.x,
     oy: note.y,
     ow: note.w,
     oh: note.h,
     x: note.x,
     y: note.y,
     w: note.w,
     h: note.h,
     moved: false
    };
    return;
   }
   if (sectionHeader && this.isAdmin && e.button === 0) {
    const sid = sectionHeader.closest('.section')?.dataset.id;
    const section = sid ? this.doc.sections[sid] : null;
    if (!section || this.editingSection === section.id) return;
    this.localDrag = {
     kind: 'section',
     id: section.id,
     pointerId: e.pointerId,
     captured: false,
     sx: e.clientX,
     sy: e.clientY,
     ox: section.x,
     oy: section.y,
     x: section.x,
     y: section.y,
     moved: false
    };
    return;
   }
   const embedHead = e.target.closest('.embed-head');
   if (embedHead && !e.target.closest('button') && e.button === 0) {
    const eid = embedHead.closest('.embed-card')?.dataset.embedId;
    const emb = eid ? this.doc?.embeds?.[eid] : null;
    if (emb) {
     this.localDrag = {
      kind: 'embed',
      id: emb.id,
      pointerId: e.pointerId,
      captured: false,
      sx: e.clientX,
      sy: e.clientY,
      ox: emb.x,
      oy: emb.y,
      x: emb.x,
      y: emb.y,
      moved: false
     };
     return;
    }
   }
   const checkinHead = e.target.closest('.checkin-box header, .checkin-box h4');
   if (checkinHead && !e.target.closest('button') && e.button === 0) {
    const cid = checkinHead.closest('.checkin-box')?.dataset.checkin;
    const chk = cid ? this.doc?.checkins?.[cid] : null;
    if (chk) {
     this.localDrag = {
      kind: 'checkin',
      id: chk.id,
      pointerId: e.pointerId,
      captured: false,
      sx: e.clientX,
      sy: e.clientY,
      ox: chk.x,
      oy: chk.y,
      x: chk.x,
      y: chk.y,
      moved: false
     };
     return;
    }
   }
   if (resize && e.button === 0) {
    const embEl = resize.closest('.embed-card');
    if (embEl) {
     const emb = this.doc?.embeds?.[embEl.dataset.embedId];
     if (emb && (this.isAdmin || emb.authorId === this.me?.id)) {
      this.localDrag = {
       kind: 'embed-resize',
       axis: resizeAxis,
       id: emb.id,
       pointerId: e.pointerId,
       captured: false,
       sx: e.clientX,
       sy: e.clientY,
       ow: emb.w,
       oh: emb.h,
       w: emb.w,
       h: emb.h,
       moved: false
      };
      return;
     }
    }
    const chkEl = resize.closest('.checkin-box');
    if (chkEl && this.isAdmin) {
     const chk = this.doc?.checkins?.[chkEl.dataset.checkin];
     if (chk) {
      this.localDrag = {
       kind: 'checkin-resize',
       axis: resizeAxis,
       id: chk.id,
       pointerId: e.pointerId,
       captured: false,
       sx: e.clientX,
       sy: e.clientY,
       ow: chk.w,
       oh: chk.h,
       w: chk.w,
       h: chk.h,
       moved: false
      };
      return;
     }
    }
   }
   if (resize && this.isAdmin && e.button === 0) {
    const sid = resize.closest('.section')?.dataset.id;
    const section = sid ? this.doc.sections[sid] : null;
    if (!section) return;
    this.localDrag = {
     kind: 'section-resize',
     axis: resizeAxis,
     id: section.id,
     pointerId: e.pointerId,
     captured: false,
     sx: e.clientX,
     sy: e.clientY,
     ow: section.w,
     oh: section.h,
     w: section.w,
     h: section.h,
     moved: false
    };
    return;
   }
   this.select(null);
   this.stopFollowing();
   pan = {sx: e.clientX, sy: e.clientY, x: this.view.x, y: this.view.y, pointerId: e.pointerId, captured: false, moved: false};
  });

  vp.addEventListener('pointermove', e => {
   const rect = vp.getBoundingClientRect();
   const sx = e.clientX - rect.left;
   const sy = e.clientY - rect.top;
   if (pointers.has(e.pointerId)) pointers.set(e.pointerId, {x: e.clientX, y: e.clientY});
   if (pinch && pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    const dist = Math.hypot(a.x - b.x, a.y - b.y);
    this.zoomAt((pinch.z * dist) / pinch.dist / this.view.z, (a.x + b.x) / 2 - rect.left, (a.y + b.y) / 2 - rect.top);
    return;
   }
   const world = this.screenToWorld(sx, sy);
   this.lastCursor = {sx, sy, ...world};
   this.rt?.cursor(world.x, world.y);
   this.checkHighFive(sx, sy);
   if (this.connectingFrom) this.renderConnectorPreview(world.x, world.y);
   const hoverTarget = e.target.closest('.note')?.dataset.id || e.target.closest('.conn-hit')?.dataset.cid || null;
   if (hoverTarget !== this.hoveredId) {
    this.hoveredId = hoverTarget;
    this.updateConnectorHighlights();
   }
   if (pan) {
    const dist = Math.hypot(e.clientX - pan.sx, e.clientY - pan.sy);
    if (!pan.moved && dist < 6) return;
    if (!pan.moved) {
     pan.moved = true;
     vp.classList.add('panning');
     if (!pan.captured) {
      pan.captured = true;
      try {
       vp.setPointerCapture(e.pointerId);
      } catch {
       // ignoreras om pekaren redan släppts
      }
     }
    }
    this.view.x = pan.x + (e.clientX - pan.sx);
    this.view.y = pan.y + (e.clientY - pan.sy);
    this.applyView();
    return;
   }
   const d = this.localDrag;
   if (!d) return;
   const screenDist = Math.hypot(e.clientX - d.sx, e.clientY - d.sy);
   if (!d.moved && screenDist < 6) return;
   if (!d.moved) {
    d.moved = true;
    if (!d.captured) {
     d.captured = true;
     try {
      vp.setPointerCapture(e.pointerId);
     } catch {
      // ignoreras om pekaren redan släppts
     }
    }
   }
   const dx = (e.clientX - d.sx) / this.view.z;
   const dy = (e.clientY - d.sy) / this.view.z;
   if (d.kind === 'note' || d.kind === 'section' || d.kind === 'embed' || d.kind === 'checkin') {
    d.x = Math.round(d.ox + dx);
    d.y = Math.round(d.oy + dy);
   } else {
    d.w = d.axis === 'y' ? d.ow : Math.round(Math.max(d.kind === 'note-resize' ? 120 : 200, d.ow + dx));
    d.h = d.axis === 'x' ? d.oh : Math.round(Math.max(d.kind === 'note-resize' ? 44 : 160, d.oh + dy));
   }
   if (d.kind === 'note') {
    const now = performance.now();
    if (!d.lastSig || now - d.lastSig > 50) {
     d.lastSig = now;
     this.rt.signal('drag', {id: d.id, x: d.x, y: d.y});
    }
   }
   this.queueRender();
  });

  const end = e => {
   pointers.delete(e.pointerId);
   if (pointers.size < 2) pinch = null;
   if (pan && pan.pointerId === e.pointerId) {
    pan = null;
    vp.classList.remove('panning');
   }
   const d = this.localDrag;
   if (!d || d.pointerId !== e.pointerId) return;
   this.localDrag = null;
   if (!d.moved) return this.queueRender();
   if (d.kind === 'note') {
    this.rt.signal('drag', {id: d.id, end: true});
    this.op({type: 'note.update', id: d.id, patch: {x: d.x, y: d.y}});
   } else if (d.kind === 'note-resize') this.op({type: 'note.update', id: d.id, patch: {w: d.w, h: d.h}});
   else if (d.kind === 'section') this.op({type: 'section.update', id: d.id, patch: {x: d.x, y: d.y}});
   else if (d.kind === 'embed') this.op({type: 'embed.update', id: d.id, patch: {x: d.x, y: d.y}});
   else if (d.kind === 'embed-resize') this.op({type: 'embed.update', id: d.id, patch: {w: d.w, h: d.h}});
   else if (d.kind === 'checkin') this.op({type: 'checkin.update', id: d.id, patch: {x: d.x, y: d.y}});
   else if (d.kind === 'checkin-resize') this.op({type: 'checkin.update', id: d.id, patch: {w: d.w, h: d.h}});
   else this.op({type: 'section.update', id: d.id, patch: {w: d.w, h: d.h}});
  };
  vp.addEventListener('pointerup', end);
  vp.addEventListener('pointercancel', end);
  vp.addEventListener('lostpointercapture', end);
  vp.addEventListener('pointerleave', () => this.rt?.cursor(null, null));

  vp.addEventListener(
   'wheel',
   e => {
    if (!e.ctrlKey && !e.metaKey) {
     const path = e.composedPath ? e.composedPath() : [e.target];
     const insideEmbed = path.some(el => el?.classList?.contains?.('embed-body') || el?.classList?.contains?.('pulse-body'));
     if (insideEmbed) {
      const canScroll = path.some(el => {
       if (!el || el === vp || el === document || el === window) return false;
       const sh = el.scrollHeight ?? 0;
       const ch = el.clientHeight ?? 0;
       if (sh > ch + 1) {
        const st = el.scrollTop ?? 0;
        if ((e.deltaY > 0 && st + ch < sh - 1) || (e.deltaY < 0 && st > 0)) return true;
       }
       return false;
      });
      if (canScroll) return;
     }
    }
    e.preventDefault();
    const rect = vp.getBoundingClientRect();
    const mouseWheel = e.deltaMode === 1 || (Math.abs(e.deltaY) >= 50 && e.deltaX === 0 && Number.isInteger(e.deltaY));
    if (e.ctrlKey || e.metaKey || mouseWheel) {
     this.zoomAt(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015)), e.clientX - rect.left, e.clientY - rect.top);
    } else {
     this.view.x -= e.deltaX;
     this.view.y -= e.deltaY;
     this.applyView();
    }
    this.stopFollowing();
   },
   {passive: false}
  );

  vp.addEventListener('dblclick', e => {
   const stack = this.root.elementsFromPoint ? this.root.elementsFromPoint(e.clientX, e.clientY) : [];
   const hit = sel => e.target.closest(sel) || stack.find(el => el.matches?.(sel) || el.closest?.(sel))?.closest?.(sel) || null;
   if (
    hit(
     'button, input, textarea, select, label, [contenteditable], .note-tools, .reactions, .popover, .timer-pop, .theme-pop, .checkin-box, .embed-card, .embed-body, .embed-head, .b-table-wrap, .b-chk-list, .b-card-actions'
    )
   )
    return;
   const noteEl = hit('.note');
   if (noteEl) {
    const note = this.doc?.notes[noteEl.dataset.id];
    if (note && note.kind !== 'table' && note.kind !== 'checklist' && canEdit(this.doc, note, this.me).ok) this.startEdit(note.id);
    return;
   }
   const hintEl = hit('.section-hint');
   if (hintEl && this.isAdmin) return this.startSectionEdit(hintEl.closest('.section').dataset.id, 'hint');
   const titleEl = hit('.section-title');
   if (titleEl && this.isAdmin) return this.startSectionEdit(titleEl.closest('.section').dataset.id, 'title');
   if (hit('.section-header')) return;
   const rect = vp.getBoundingClientRect();
   const w = this.screenToWorld(e.clientX - rect.left, e.clientY - rect.top);
   this.createNote({x: w.x, y: w.y});
  });

  vp.addEventListener('paste', e => {
   const path = e.composedPath ? e.composedPath() : [e.target];
   if (
    e.target?.closest?.('input, textarea, select, [contenteditable], .embed-card') ||
    path.some(el => el instanceof Element && (el.matches?.('input, textarea, select, [contenteditable]') || el.classList?.contains('embed-card')))
   ) {
    return;
   }
   const raw = e.clipboardData?.getData('text/plain') || '';
   if (!raw.trim()) return;
   const center = this.lastCursor?.x !== undefined ? this.lastCursor : this.viewCenter();
   if (looksLikeChecklist(raw)) {
    e.preventDefault();
    e.stopPropagation();
    const items = parseChecklistText(raw).map(it => ({id: newId('chk'), text: it.text, done: Boolean(it.done), owner: it.owner || ''}));
    void this.createNote({x: center.x, y: center.y, kind: 'checklist', title: 'Checklista', checklist: items, edit: false});
    return;
   }
   if (raw.includes('\t') || raw.includes('|') || (raw.includes('\n') && raw.includes(','))) {
    const tbl = parseAnyDataToTable(raw);
    if (tbl.rows.length >= 1) {
     e.preventDefault();
     e.stopPropagation();
     const clean = v => (v === null || v === undefined ? '' : String(v));
     void this.createNote({
      x: center.x,
      y: center.y,
      kind: 'table',
      title: 'Tabell',
      headers: tbl.headers.map(clean),
      rows: tbl.rows.map(r => r.map(clean)),
      edit: false
     });
    }
   }
  });

  vp.addEventListener('contextmenu', e => {
   if (e.target.closest('input, textarea, select, [contenteditable], .embed-card')) return;
   const noteEl = e.target.closest('.note');
   const secEl = e.target.closest('.section');
   if (!noteEl && !secEl) return;
   e.preventDefault();
   e.stopPropagation();
   if (noteEl) {
    const note = this.doc?.notes?.[noteEl.dataset.id];
    if (!note) return;
    this.select(note.id);
    const xferItems = this.noteToTransferItems(note);
    openContextMenu(this.root, {
     x: e.clientX,
     y: e.clientY,
     title: note.title || (note.kind === 'table' ? 'Tabell' : note.kind === 'checklist' ? 'Checklista' : 'Lapp'),
     items: [
      {header: 'Skicka till Studio-flik'},
      {label: 'Anteckningar (kopia)', onSelect: () => this.sendBoardItems('notes', 'copy', xferItems)},
      {label: 'Anteckningar (live-länk)', hint: 'live', onSelect: () => this.sendBoardItems('notes', 'live', xferItems)},
      {label: 'Mindmap (kopia)', onSelect: () => this.sendBoardItems('mindmap', 'copy', xferItems)},
      {label: 'Deck (slide)', onSelect: () => this.sendBoardItems('deck', 'copy', xferItems)},
      {label: 'Pulse (ord)', onSelect: () => this.sendBoardItems('pulse', 'copy', xferItems)}
     ]
    });
    return;
   }
   if (secEl) {
    const sec = this.doc?.sections?.[secEl.dataset.id];
    if (!sec) return;
    const secNotes = Object.values(this.doc?.notes || {}).filter(n => n.sectionId === sec.id);
    const xferItems = secNotes.length
     ? secNotes.flatMap(n => this.noteToTransferItems(n))
     : [
        {
         kind: 'heading',
         title: sec.title || 'Sektion',
         color: sec.color || '#fef08a',
         sourceTool: 'whiteboard',
         sourceRoomId: this.boardId,
         sourceEntityId: sec.id
        }
       ];
    openContextMenu(this.root, {
     x: e.clientX,
     y: e.clientY,
     title: `Sektion: ${sec.title || 'Sektion'}`,
     items: [
      {header: 'Skicka sektion till'},
      {label: 'Anteckningar (kopia)', onSelect: () => this.sendBoardItems('notes', 'copy', xferItems)},
      {label: 'Anteckningar (live-länk)', hint: 'live', onSelect: () => this.sendBoardItems('notes', 'live', xferItems)},
      {label: 'Mindmap (kopia)', onSelect: () => this.sendBoardItems('mindmap', 'copy', xferItems)},
      {label: 'Deck (slides)', onSelect: () => this.sendBoardItems('deck', 'copy', xferItems)},
      {label: 'Pulse (ord)', onSelect: () => this.sendBoardItems('pulse', 'copy', xferItems)}
     ]
    });
   }
  });

  // Delegated inline editing for Table & Checklist cards on Board
  let tblTimer = null;
  vp.addEventListener('input', e => {
   const target = e.target;
   if (!(target instanceof HTMLInputElement)) return;
   if (target.dataset.btblHdr || target.dataset.btblCell || target.dataset.btblTitle || target.dataset.bchkTitle) {
    const nid = target.dataset.btblHdr || target.dataset.btblCell || target.dataset.btblTitle || target.dataset.bchkTitle;
    const note = this.doc?.notes?.[nid];
    if (!note || !canEdit(this.doc, note, this.me).ok) return;
    const patch = {};
    if (target.dataset.btblTitle || target.dataset.bchkTitle) {
     patch.title = target.value;
    } else if (target.dataset.btblHdr) {
     const headers = [...(note.headers || [])];
     headers[Number(target.dataset.col)] = target.value;
     patch.headers = headers;
    } else if (target.dataset.btblCell) {
     const rows = (note.rows || []).map(r => [...r]);
     const ri = Number(target.dataset.row);
     const ci = Number(target.dataset.col);
     if (!rows[ri]) rows[ri] = [];
     rows[ri][ci] = target.value;
     patch.rows = rows;
    }
    clearTimeout(tblTimer);
    tblTimer = setTimeout(() => void this.op({type: 'note.update', id: nid, patch}), 220);
    return;
   }
   if (target.dataset.bchkText) {
    const nid = target.dataset.bchkText;
    const itemId = target.dataset.itemId;
    const note = this.doc?.notes?.[nid];
    if (!note || !canEdit(this.doc, note, this.me).ok) return;
    const items = (note.items || note.checklist || []).map(it => (it.id === itemId ? {...it, text: target.value} : it));
    clearTimeout(tblTimer);
    tblTimer = setTimeout(() => void this.op({type: 'note.update', id: nid, patch: {items}}), 220);
   }
  });

  vp.addEventListener('change', e => {
   const target = e.target;
   if (!(target instanceof HTMLInputElement)) return;
   if (target.dataset.bchkToggle) {
    const nid = target.dataset.bchkToggle;
    const itemId = target.dataset.itemId;
    const note = this.doc?.notes?.[nid];
    if (!note || !canEdit(this.doc, note, this.me).ok) return;
    const items = (note.items || note.checklist || []).map(it => (it.id === itemId ? {...it, done: target.checked} : it));
    void this.op({type: 'note.update', id: nid, patch: {items}});
   }
  });

  vp.addEventListener('keydown', e => {
   const target = e.target;
   if (target instanceof HTMLInputElement && target.dataset.bchkText) {
    const nid = target.dataset.bchkText;
    const itemId = target.dataset.itemId;
    const note = this.doc?.notes?.[nid];
    if (!note || !canEdit(this.doc, note, this.me).ok) return;
    if (e.key === 'Enter' && !e.shiftKey) {
     e.preventDefault();
     e.stopPropagation();
     const list = [...(note.items || note.checklist || [])];
     const idx = list.findIndex(it => it.id === itemId);
     const nextId = newId('chk');
     const nextList = list.map(it => (it.id === itemId ? {...it, text: target.value} : it));
     nextList.splice(idx >= 0 ? idx + 1 : nextList.length, 0, {id: nextId, text: '', done: false});
     clearTimeout(tblTimer);
     void this.op({type: 'note.update', id: nid, patch: {items: nextList}}).then(() => {
      requestAnimationFrame(() => this.root.querySelector(`[data-bchk-text="${nid}"][data-item-id="${nextId}"]`)?.focus());
     });
     return;
    }
    if (e.key === 'Backspace' && target.value === '') {
     const list = [...(note.items || note.checklist || [])];
     if (list.length <= 1) return;
     e.preventDefault();
     e.stopPropagation();
     const idx = list.findIndex(it => it.id === itemId);
     const prevId = list[Math.max(0, idx - 1)]?.id;
     const nextList = list.filter(it => it.id !== itemId);
     clearTimeout(tblTimer);
     void this.op({type: 'note.update', id: nid, patch: {items: nextList}}).then(() => {
      requestAnimationFrame(() => {
       if (prevId) this.root.querySelector(`[data-bchk-text="${nid}"][data-item-id="${prevId}"]`)?.focus();
      });
     });
    }
   }
  });

  vp.addEventListener('click', e => {
   const cardActEl = e.target.closest('[data-bcard-act]');
   if (cardActEl) {
    e.stopPropagation();
    const act = cardActEl.dataset.bcardAct;
    const nid = cardActEl.dataset.nid;
    const note = this.doc?.notes?.[nid];
    if (!note || !canEdit(this.doc, note, this.me).ok) return;
    if (act === 'tbl-add-row') {
     const cols = Math.max(1, (note.headers || []).length);
     const nextIdx = (note.rows || []).length;
     const rows = [...(note.rows || []), Array.from({length: cols}, () => '')];
     void this.op({type: 'note.update', id: nid, patch: {rows}}).then(() => {
      requestAnimationFrame(() => this.root.querySelector(`[data-btbl-cell="${nid}"][data-row="${nextIdx}"][data-col="0"]`)?.focus());
     });
    } else if (act === 'tbl-add-col') {
     const nextCol = (note.headers || []).length;
     const headers = [...(note.headers || []), `Kol ${nextCol + 1}`];
     const rows = (note.rows || []).map(r => [...r, '']);
     void this.op({type: 'note.update', id: nid, patch: {headers, rows}}).then(() => {
      requestAnimationFrame(() => {
       const hInp = this.root.querySelector(`[data-btbl-hdr="${nid}"][data-col="${nextCol}"]`);
       hInp?.focus();
       hInp?.select();
      });
     });
    } else if (act === 'tbl-del-row' && (note.rows || []).length > 1) {
     const ri = Number(cardActEl.dataset.row);
     const rows = (note.rows || []).filter((_, i) => i !== ri);
     void this.op({type: 'note.update', id: nid, patch: {rows}});
    } else if (act === 'tbl-del-col' && (note.headers || []).length > 1) {
     const ci = Number(cardActEl.dataset.col);
     const headers = (note.headers || []).filter((_, i) => i !== ci);
     const rows = (note.rows || []).map(r => r.filter((_, i) => i !== ci));
     void this.op({type: 'note.update', id: nid, patch: {headers, rows}});
    } else if (act === 'chk-add') {
     const nextId = newId('chk');
     const items = [...(note.items || note.checklist || []), {id: nextId, text: '', done: false}];
     void this.op({type: 'note.update', id: nid, patch: {items}}).then(() => {
      requestAnimationFrame(() => this.root.querySelector(`[data-bchk-text="${nid}"][data-item-id="${nextId}"]`)?.focus());
     });
    } else if (act === 'chk-del' && (note.items || note.checklist || []).length > 1) {
     const itemId = cardActEl.dataset.itemId;
     const items = (note.items || note.checklist || []).filter(it => it.id !== itemId);
     void this.op({type: 'note.update', id: nid, patch: {items}});
    }
    return;
   }
   const btn = e.target.closest('[data-act]');
   if (btn) this.noteAction(btn.dataset.act, btn.closest('.note')?.dataset.id, btn);
  });

  vp.addEventListener('keydown', e => {
   const path = e.composedPath ? e.composedPath() : [e.target];
   if (
    e.target?.closest?.('.embed-card, textarea, input, select, [contenteditable]') ||
    path.some(n => n instanceof Element && (n.matches?.('textarea, input, select, [contenteditable]') || n.classList?.contains('embed-card')))
   ) {
    return;
   }
   const id = this.selected;
   if (e.key === 'n' || e.key === 'N') {
    e.preventDefault();
    this.createNote();
   } else if (e.key === 't' || e.key === 'T') {
    e.preventDefault();
    this.createNote({kind: 'ticket'});
   } else if (e.key === 'h' || e.key === 'H') {
    e.preventDefault();
    this.createNote({kind: 'heading'});
   } else if (e.key === 'x' || e.key === 'X') {
    e.preventDefault();
    this.createNote({kind: 'text'});
   } else if (e.key === '/') {
    e.preventDefault();
    openInserter(this);
   } else if ((e.key === 'Delete' || e.key === 'Backspace') && id) {
    this.noteAction('delete', id);
   } else if (e.key === 'Enter' && id) {
    e.preventDefault();
    this.startEdit(id);
   } else if (e.key === 'Escape') {
    if (this.connectingFrom) {
     this.connectingFrom = null;
     this.renderConnectHint();
     this.renderConnectors();
    } else if (this.selectedConnector) {
     this.selectedConnector = null;
     this.renderConnBar();
     this.renderConnectors();
    } else this.select(null);
   } else if ((e.key === 'l' || e.key === 'L') && id) this.startConnect(id);
   else if ((e.key === 'Delete' || e.key === 'Backspace') && this.selectedConnector) {
    const cid = this.selectedConnector;
    this.selectedConnector = null;
    this.op({type: 'connector.delete', id: cid});
   } else if (e.key === 'c' && id) this.noteAction('claim', id);
   else if (e.key === 'p' && id) this.noteAction('pick', id);
   else if (e.key === '0') this.fit();
   else if (e.key === '+') this.zoomAt(1.2);
   else if (e.key === '-') this.zoomAt(1 / 1.2);
   else if (e.key.startsWith('Arrow') && id) {
    const n = this.doc.notes[id];
    const step = e.shiftKey ? 40 : 10;
    const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
    const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
    e.preventDefault();
    this.op({type: 'note.update', id, patch: {x: n.x + dx, y: n.y + dy}});
   }
  });
 }

 cancelDrag() {
  this.localDrag = null;
  this.viewport?.classList.remove('panning');
  this.queueRender();
 }

 select(id) {
  if (this.selected === id) return;
  if (this.editing && this.editing !== id) this.stopEdit();
  this.selected = id;
  this.rt?.presence({focusNote: id ?? null});
  this.queueRender();
 }

 // ---------- redigering ----------

 startEdit(id, {fresh = false} = {}) {
  if (this.editing && this.editing !== id) this.stopEdit();
  const el = this.noteEls.get(id);
  const note = this.doc?.notes[id];
  if (!el || !note) return;
  this.editing = id;
  this.rt?.presence({editing: id});
  const body = el.querySelector('.note-text');
  if (!body) return;
  let titleInput = null;
  if (note.kind === 'ticket') {
   titleInput = document.createElement('input');
   titleInput.className = 'ticket-title-edit';
   titleInput.value = note.title ?? '';
   titleInput.maxLength = 120;
   titleInput.placeholder = 'Rubrik (valfri)…';
   titleInput.setAttribute('aria-label', 'Ticket-rubrik');
   const existingTitle = el.querySelector('.ticket-title');
   if (existingTitle) existingTitle.replaceWith(titleInput);
   else body.before(titleInput);
  }
  const area = document.createElement('textarea');
  area.className = 'note-edit';
  area.value = note.text;
  area.maxLength = 2000;
  area.setAttribute('aria-label', note.kind === 'heading' ? 'Rubrik' : note.kind === 'text' ? 'Text' : 'Lappens text');
  area.placeholder =
   note.kind === 'ticket' ? 'Beskriv ticketen…' : note.kind === 'heading' ? 'Skriv rubrik…' : note.kind === 'text' ? 'Skriv text…' : 'Skriv något…';
  body.replaceWith(area);
  area.focus();
  area.setSelectionRange(area.value.length, area.value.length);
  let touched = false;
  const commit = () => {
   clearTimeout(this.editTimer);
   this.editTimer = null;
   const current = this.doc?.notes[id];
   if (!current) return;
   const patch = {};
   if (current.text !== area.value) patch.text = area.value;
   if (titleInput && (current.title ?? '') !== titleInput.value) patch.title = titleInput.value;
   if (Object.keys(patch).length) this.op({type: 'note.update', id, patch});
  };
  const onInput = () => {
   this.recordActivity('type');
   if (area.value.length > 0 || (titleInput && titleInput.value.length > 0)) touched = true;
   clearTimeout(this.editTimer);
   this.editTimer = setTimeout(commit, 450);
  };
  const onKey = e => {
   if (e.key === 'Escape') {
    e.preventDefault();
    e.stopPropagation();
    const emptyBoth = area.value.trim() === '' && (!titleInput || titleInput.value.trim() === '');
    this.stopEdit({discard: fresh && !touched && emptyBoth});
    return;
   }
   if (titleInput && e.target === titleInput && e.key === 'Enter') {
    e.preventDefault();
    e.stopPropagation();
    area.focus();
    return;
   }
   const commitEnter = this.getEnterMode() === 'enter';
   if ((e.key === 'Enter' && (e.metaKey || e.ctrlKey || (commitEnter && !e.shiftKey))) || (note.kind === 'heading' && e.key === 'Enter' && !e.shiftKey)) {
    e.preventDefault();
    e.stopPropagation();
    this.stopEdit();
    return;
   }
   e.stopPropagation();
  };
  const onBlur = () => {
   setTimeout(() => {
    if (this.editing !== id) return;
    const active = this.root.activeElement;
    if (active === area || (titleInput && active === titleInput)) return;
    this.stopEdit();
   }, 0);
  };
  area.addEventListener('input', onInput);
  area.addEventListener('keydown', onKey);
  area.addEventListener('blur', onBlur);
  if (titleInput) {
   titleInput.addEventListener('input', onInput);
   titleInput.addEventListener('keydown', onKey);
   titleInput.addEventListener('blur', onBlur);
  }
  this.commitEdit = commit;
 }

 stopEdit({discard = false} = {}) {
  if (!this.editing) return;
  const id = this.editing;
  this.editing = null;
  if (discard) {
   clearTimeout(this.editTimer);
   this.editTimer = null;
   this.commitEdit = null;
   this.rt?.presence({editing: null});
   if (this.selected === id) this.selected = null;
   this.op({type: 'note.delete', id});
   this.queueRender();
   this.viewport.focus({preventScroll: true});
   return;
  }
  this.commitEdit?.();
  this.commitEdit = null;
  this.rt?.presence({editing: null});
  const el = this.noteEls.get(id);
  if (el) el._note = null;
  this.queueRender();
  this.viewport.focus({preventScroll: true});
 }

 startTitleEdit() {
  if (!this.isAdmin || this.editingTitle) return;
  const titleEl = this.$('.topbar .title');
  if (!titleEl) return;
  this.editingTitle = true;
  const original = this.doc.title;
  const input = document.createElement('input');
  input.className = 'title-edit';
  input.value = original;
  input.maxLength = 140;
  input.setAttribute('aria-label', 'Boardets namn');
  titleEl.replaceWith(input);
  input.focus();
  input.select();
  let finished = false;
  const finish = save => {
   if (finished) return;
   finished = true;
   this.editingTitle = false;
   const next = input.value.trim();
   if (save && next && next !== original) this.op({type: 'board.title', title: next});
   this.$('.topbar')._sig = null;
   this.renderTopbar();
   this.renderTabs();
   this.viewport.focus({preventScroll: true});
  };
  input.addEventListener('keydown', e => {
   if (e.key === 'Enter') {
    e.preventDefault();
    finish(true);
   } else if (e.key === 'Escape') {
    e.preventDefault();
    finish(false);
   }
   e.stopPropagation();
  });
  input.addEventListener('blur', () => finish(true));
 }

 startSectionEdit(id, field = 'title') {
  if (!this.isAdmin || this.editingSection) return;
  const s = this.doc?.sections[id];
  const el = this.sectionEls.get(id);
  if (!s || !el) return;
  this.editingSection = id;
  const target = field === 'hint' ? el.querySelector('.section-hint') : el.querySelector('.section-title');
  const input = document.createElement('input');
  input.className = field === 'hint' ? 'section-hint-edit' : 'section-title-edit';
  input.value = field === 'hint' ? s.hint : s.title;
  input.maxLength = field === 'hint' ? 400 : 140;
  input.placeholder = field === 'hint' ? 'Beskrivning för deltagarna (valfri)…' : 'Sektionens rubrik…';
  input.setAttribute('aria-label', field === 'hint' ? 'Sektionens beskrivning' : 'Sektionens rubrik');
  if (target) target.replaceWith(input);
  else el.querySelector('.section-header')?.append(input);
  input.focus();
  input.select();
  let finished = false;
  const finish = save => {
   if (finished) return;
   finished = true;
   this.editingSection = null;
   if (save) {
    const next = field === 'hint' ? input.value.trim() : input.value.trim() || s.title;
    if (next !== s[field]) this.op({type: 'section.update', id, patch: {[field]: next}});
   }
   el._sig = null;
   this.queueRender();
   this.viewport.focus({preventScroll: true});
  };
  input.addEventListener('keydown', e => {
   if (e.key === 'Enter') {
    e.preventDefault();
    finish(true);
   } else if (e.key === 'Escape') {
    e.preventDefault();
    finish(false);
   }
   e.stopPropagation();
  });
  input.addEventListener('blur', () => finish(true));
 }

 noteAction(act, id, btn) {
  const note = id ? this.doc.notes[id] : null;
  if (id && !note) return;
  switch (act) {
   case 'pick':
    return this.op({type: note.picks.includes(this.me.id) ? 'note.unpick' : 'note.pick', id}).then(r => {
     if (r.ok && !note.picks.includes(this.me.id)) this.burstAtNote(id, '⭐', 6);
    });
   case 'claim':
    if (note.claimedBy?.id === this.me.id || (note.claimedBy && this.isAdmin)) return this.op({type: 'note.release', id});
    return this.op({type: 'note.claim', id}).then(r => r.ok && this.burstAtNote(id, '✋', 6));
   case 'delete':
    return this.op({type: 'note.delete', id}).then(r => r.ok && this.select(null));
   case 'collapse':
    return this.op({type: 'note.update', id, patch: {collapsed: !note.collapsed}});
   case 'style':
    return this.openNoteStylePop(id);
   case 'ticket':
    return this.op({type: 'note.update', id, patch: {kind: note.kind === 'ticket' ? 'note' : 'ticket'}});
   case 'pin':
    return this.op({type: 'note.update', id, patch: {pinned: !note.pinned}});
   case 'edit':
    return this.startEdit(id);
   case 'merge-twin':
    return openTwinMerge(this, id, btn.dataset.other);
   case 'pts': {
    const cur = note.points?.[this.me.id] ?? 0;
    const next = Math.max(0, cur + Number(btn.dataset.delta || 0));
    return this.op({type: 'note.points.set', id, points: next});
   }
   case 'connect':
    return this.startConnect(id);
   case 'spotlight':
    return this.op({type: 'spotlight.set', noteId: this.doc.settings.spotlight?.noteId === id ? null : id});
   case 'comment':
    return openComments(this, id);
   case 'react':
   case 'color':
    return this.popover(act, id, btn);
   case 'react-pick':
    this.closePopover();
    this.rt.signal('react', {id, emoji: btn.dataset.v});
    this.burstAtNote(id, btn.dataset.v, 6);
    return this.op({type: 'note.react', id, emoji: btn.dataset.v});
   case 'color-pick':
    this.closePopover();
    return this.op({type: 'note.update', id, patch: {color: btn.dataset.v}});
  }
 }

 popover(kind, id, btn) {
  this.closePopover();
  const note = this.doc?.notes[id];
  const palette = note?.kind === 'heading' || note?.kind === 'text' ? TEXT_COLORS : NOTE_COLORS;
  const pop = document.createElement('div');
  pop.className = `popover${kind === 'react' ? ' react-pop' : ''}`;
  pop.setAttribute('role', 'menu');
  pop.innerHTML =
   kind === 'react'
    ? REACTIONS.map(
       r => `<button type="button" role="menuitem" data-act="react-pick" data-v="${r}" aria-label="Reagera ${r}">${reactionGraphic(r, 17)}</button>`
      ).join('')
    : palette
       .map(
        c =>
         `<button type="button" role="menuitem" data-act="color-pick" data-v="${c}" class="swatch${note?.color === c ? ' on' : ''}" style="--c:${c}" aria-label="Färg ${c}"></button>`
       )
       .join('');
  btn.closest('.note').append(pop);
  this.openPop = pop;
  setTimeout(() => document.addEventListener('pointerdown', this.closePopover, {once: true}), 0);
 }
 closePopover = e => {
  if (e && this.openPop?.contains(e.composedPath()[0])) {
   document.addEventListener('pointerdown', this.closePopover, {once: true});
   return;
  }
  this.openPop?.remove();
  this.openPop = null;
 };

 toggleThemePop() {
  if (this.openThemePop) {
   this.closeThemePop();
   return;
  }
  this.closeTimerPop();
  const pref = this.getThemePreference();
  const pop = document.createElement('div');
  pop.className = 'theme-pop';
  pop.setAttribute('role', 'menu');
  pop.setAttribute('aria-label', 'Välj tema');
  pop.innerHTML = THEMES.map(
   t =>
    `<button type="button" role="menuitem" data-theme-opt="${t.id}" class="${t.id === pref ? 'on' : ''}">${icon(t.ico, 15)}<span>${t.label}</span>${t.id === pref ? `<span class="check-mark">${icon('check', 14)}</span>` : ''}</button>`
  ).join('');
  this.boardEl.append(pop);
  this.openThemePop = pop;
  pop.addEventListener('click', e => {
   const id = e.target.closest('[data-theme-opt]')?.dataset.themeOpt;
   if (!id) return;
   this.setTheme(id);
   this.closeThemePop();
  });
  setTimeout(() => document.addEventListener('pointerdown', this.closeThemePop, {once: true}), 0);
 }

 closeThemePop = e => {
  if (e && (this.openThemePop?.contains(e.composedPath()[0]) || e.composedPath().some(n => n?.dataset?.top === 'theme'))) {
   document.addEventListener('pointerdown', this.closeThemePop, {once: true});
   return;
  }
  this.openThemePop?.remove();
  this.openThemePop = null;
 };

 toggleLensInfoPop() {
  if (this.openLensInfoPop) {
   this.openLensInfoPop.remove();
   this.openLensInfoPop = null;
   return;
  }
  const pop = document.createElement('div');
  pop.className = 'lens-info-pop';
  pop.setAttribute('role', 'dialog');
  pop.setAttribute('aria-label', 'Om perspektivlinser');
  pop.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center"><strong>Perspektivlinser</strong><button type="button" class="mini" data-close aria-label="Stäng">${icon('x', 15)}</button></div>
<ul>
 <li><b>Normal:</b> Visar alla lappar och tickets som vanligt.</li>
 <li><b>Värme:</b> Markerar kort med flest röster, poäng och reaktioner.</li>
 <li><b>Resonans:</b> Lyfter fram kort med kommentarer och medförfattare.</li>
 <li><b>Ägare:</b> Tydliggör vilka kort som är claimade vs lediga.</li>
</ul>`;
  this.boardEl.append(pop);
  this.openLensInfoPop = pop;
  pop.querySelector('[data-close]').onclick = () => {
   pop.remove();
   this.openLensInfoPop = null;
  };
 }

 togglePrefsPop() {
  if (this.openPrefsPop) {
   this.openPrefsPop.remove();
   this.openPrefsPop = null;
   return;
  }
  const pop = document.createElement('div');
  pop.className = 'prefs-pop';
  pop.setAttribute('role', 'dialog');
  pop.setAttribute('aria-label', 'Personliga inställningar');
  const enterMode = this.getEnterMode();
  const themePref = this.getThemePreference();
  const blurOthers = this.getPersonalBlur();
  const soundOn = isSoundEnabled();
  pop.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center"><strong>Personliga inställningar</strong><button type="button" class="mini" data-close aria-label="Stäng">${icon('x', 15)}</button></div>
<label class="pref-row">Enter-tangent vid skrivning
 <select name="enterMode">
  <option value="shift" ${enterMode === 'shift' ? 'selected' : ''}>Enter = ny rad, Ctrl/Cmd+Enter sparar</option>
  <option value="enter" ${enterMode === 'enter' ? 'selected' : ''}>Enter sparar, Shift+Enter = ny rad</option>
 </select>
</label>
<label class="pref-row">Färgtema
 <select name="themePref">
  ${THEMES.map(t => `<option value="${t.id}" ${t.id === themePref ? 'selected' : ''}>${t.label}</option>`).join('')}
 </select>
</label>
<label class="check"><input type="checkbox" name="personalBlur" ${blurOthers ? 'checked' : ''}> Blurra andras lappar (bara för mig)</label>
<label class="check"><input type="checkbox" name="soundOn" ${soundOn ? 'checked' : ''}> Ljudeffekter (opt-in)</label>`;
  this.boardEl.append(pop);
  this.openPrefsPop = pop;
  pop.querySelector('[data-close]').onclick = () => {
   pop.remove();
   this.openPrefsPop = null;
  };
  pop.querySelector('select[name=enterMode]').onchange = e => this.setEnterMode(e.target.value);
  pop.querySelector('select[name=themePref]').onchange = e => this.setTheme(e.target.value);
  pop.querySelector('input[name=personalBlur]').onchange = e => this.setPersonalBlur(e.target.checked);
  pop.querySelector('input[name=soundOn]').onchange = e => {
   setSoundEnabled(e.target.checked);
   this.$('.topbar')._sig = null;
   this.renderTopbar();
   this.renderTabs();
  };
 }

 openNoteStylePop(id) {
  const note = this.doc?.notes[id];
  if (!note) return;
  this.$('.style-pop')?.remove();
  const pop = document.createElement('div');
  pop.className = 'style-pop';
  pop.setAttribute('role', 'dialog');
  pop.setAttribute('aria-label', 'Kortstil, typsnitt och anonymitet');
  const fonts = [
   ['', 'Följ boardets standard'],
   ['consid', 'Consid Sans'],
   ['sans', 'Modern Sans'],
   ['serif', 'Klassisk Serif'],
   ['mono', 'Monospace'],
   ['hand', 'Handskriven']
  ];
  const styles = [
   ['solid', 'Solid (klassisk)'],
   ['striped', 'Randig (striped)'],
   ['outline', 'Inramad (outline)'],
   ['glass', 'Glas (frostad)'],
   ['nordic', 'Nordisk gradient']
  ];
  pop.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center"><strong>Utseende för kort</strong><button type="button" class="mini" data-close aria-label="Stäng">${icon('x', 15)}</button></div>
<label class="pref-row">Typsnitt
 <select name="noteFont">
  ${fonts.map(([v, l]) => `<option value="${v}" ${(note.font || '') === v ? 'selected' : ''}>${l}</option>`).join('')}
 </select>
</label>
<label class="pref-row">Kortstil
 <select name="cardStyle">
  ${styles.map(([v, l]) => `<option value="${v}" ${(note.cardStyle || 'solid') === v ? 'selected' : ''}>${l}</option>`).join('')}
 </select>
</label>
<label class="check"><input type="checkbox" name="noteAnon" ${note.anonymous ? 'checked' : ''}> Visa kortet som Anonym</label>`;
  this.boardEl.append(pop);
  pop.querySelector('[data-close]').onclick = () => pop.remove();
  pop.querySelector('select[name=noteFont]').onchange = e => this.op({type: 'note.update', id, patch: {font: e.target.value || null}});
  pop.querySelector('select[name=cardStyle]').onchange = e => this.op({type: 'note.update', id, patch: {cardStyle: e.target.value}});
  pop.querySelector('input[name=noteAnon]').onchange = e => this.op({type: 'note.update', id, patch: {anonymous: e.target.checked}});
 }

 toggleTimerPop() {
  if (this.openTimerPop) {
   this.closeTimerPop();
   return;
  }
  this.closeThemePop();
  const pop = document.createElement('div');
  pop.className = 'timer-pop';
  pop.setAttribute('role', 'dialog');
  pop.setAttribute('aria-label', 'Starta timer');
  const renderPop = () => {
   pop.innerHTML = `<h3><span>Starta timer</span><button type="button" class="mini" data-tclose aria-label="Stäng">${icon('x', 16)}</button></h3>
<div class="timer-presets">${[1, 2, 3, 5, 10]
    .map(m => `<button type="button" data-tmin="${m}" class="${this.timerMinutes === m ? 'on' : ''}">${m}m</button>`)
    .join('')}</div>
<label class="timer-custom"><span>Minuter:</span><input type="number" min="1" max="60" value="${this.timerMinutes}" aria-label="Antal minuter"></label>
<label class="check"><input type="checkbox" name="tghost" ${this.timerGhost ? 'checked' : ''}> Dölj text under timern (tyst runda)</label>
<button type="button" class="btn primary" data-tstart>${icon('play', 14)} Starta</button>`;
  };
  renderPop();
  this.boardEl.append(pop);
  this.openTimerPop = pop;
  pop.addEventListener('click', async e => {
   if (e.target.closest('[data-tclose]')) return this.closeTimerPop();
   const preset = e.target.closest('[data-tmin]')?.dataset.tmin;
   if (preset) {
    this.timerMinutes = Number(preset);
    renderPop();
    return;
   }
   if (e.target.closest('[data-tstart]')) {
    const mins = Math.max(1, Math.min(60, Number(pop.querySelector('input[type=number]').value) || this.timerMinutes));
    this.timerMinutes = mins;
    const ghost = pop.querySelector('input[name=tghost]').checked;
    this.timerGhost = ghost;
    this.closeTimerPop();
    if (ghost) await this.op({type: 'round.ghost', seconds: Math.round(mins * 60)});
    else await this.op({type: 'timer.start', seconds: Math.round(mins * 60)});
   }
  });
  pop.addEventListener('change', e => {
   if (e.target.name === 'tghost') this.timerGhost = e.target.checked;
   if (e.target.type === 'number') this.timerMinutes = Math.max(1, Math.min(60, Number(e.target.value) || 3));
  });
  setTimeout(() => document.addEventListener('pointerdown', this.closeTimerPop, {once: true}), 0);
 }

 closeTimerPop = e => {
  if (e && (this.openTimerPop?.contains(e.composedPath()[0]) || e.composedPath().some(n => n?.dataset?.top === 'timer-menu'))) {
   document.addEventListener('pointerdown', this.closeTimerPop, {once: true});
   return;
  }
  this.openTimerPop?.remove();
  this.openTimerPop = null;
 };

 burstAtNote(id, emoji, count) {
  const n = this.doc?.notes[id];
  if (!n) return;
  const p = this.worldToScreen(n.x + n.w / 2, n.y + n.h / 2);
  burst(this.boardEl, p.x, p.y, emoji, count);
 }

 // ---------- signaler, närvaro och muspekare ----------

 onSignal(kind, data, from) {
  if (kind === 'drag') {
   if (data?.end) this.remoteDrags.delete(data.id);
   else if (data?.id) this.remoteDrags.set(data.id, {x: data.x, y: data.y, at: Date.now()});
   this.queueRender();
  } else if (kind === 'react' && data?.id) this.burstAtNote(data.id, data.emoji, 5);
  else if (kind === 'highfive' && data) {
   const p = this.worldToScreen(data.x, data.y);
   burst(this.boardEl, p.x, p.y, ['🙌', '✋', '✨'], 10);
   if (data.to === this.me?.cid) {
    const peer = this.rt?.peers?.get(from);
    toast(this.boardEl, `High five från ${peer?.name ?? 'någon'}!`);
   }
  } else if (kind === 'reveal') this.reveal();
  else if (kind === 'timer-done') {
   toast(this.boardEl, 'Tiden är ute!');
   playChime();
  } else if (kind === 'spot-pulse' && data) {
   const targetId = this.doc?.settings.spotlight?.noteId;
   if (targetId) this.burstAtNote(targetId, data.emoji || '👍', 4);
  } else if (kind === 'summon' && data) {
   if (!this.isAdmin) {
    this.centerOn(data, true);
    toast(this.boardEl, 'Facilitatorn samlade alla här.');
   }
  } else if (kind === 'celebrate') confetti(this.boardEl);
  else if (kind === 'exported') toast(this.boardEl, 'Rapporten är skickad.');
 }

 async reveal() {
  await countdown(this.boardEl, 'Avslöjat!');
  for (const id of this.wasMasked) this.noteEls.get(id)?.classList.add('flip');
  this.wasMasked.clear();
  confetti(this.boardEl, 80);
  setTimeout(() => this.root.querySelectorAll('.note.flip').forEach(el => el.classList.remove('flip')), 1200);
 }

 checkHighFive(sx, sy) {
  if (!this.rt || !this.cursorEls.size) return;
  const now = Date.now();
  for (const [cid, el] of this.cursorEls) {
   if (!el._pos || el.hidden) continue;
   const p = this.worldToScreen(el._pos[0], el._pos[1]);
   if (Math.hypot(p.x - sx, p.y - sy) < 22 && now - (this.highfiveCooldown.get(cid) ?? 0) > 8000) {
    this.highfiveCooldown.set(cid, now);
    const w = this.screenToWorld(sx, sy);
    this.rt?.signal('highfive', {to: cid, x: Math.round(w.x), y: Math.round(w.y)});
    burst(this.boardEl, sx, sy, ['🙌', '✋', '✨'], 10);
    toast(this.boardEl, `High five med ${this.rt?.peers?.get(cid)?.name ?? 'någon'}!`);
   }
  }
 }

 updateCursors(cursors) {
  const layer = this.$('.cursors');
  const peers = this.rt?.peers;
  if (!peers) return;
  for (const [cidRaw, pos] of Object.entries(cursors)) {
   const cid = Number(cidRaw);
   if (cid === this.me?.cid) continue;
   let el = this.cursorEls.get(cid);
   if (!pos) {
    if (el) el.hidden = true;
    continue;
   }
   const peer = peers.get(cid);
   if (!el) {
    if (!peer) continue;
    el = document.createElement('div');
    el.className = 'cursor';
    el.innerHTML = `<svg viewBox="0 0 16 20" aria-hidden="true"><path d="M1 1l13 10.5-6 .7-3.6 6.4z"/></svg><span></span>`;
    layer.append(el);
    this.cursorEls.set(cid, el);
   }
   el.hidden = false;
   el.style.setProperty('--c', peer?.color ?? '#555');
   const label = peer ? `${peer.name}${peer.editing ? ' (skriver)' : ''}` : '';
   const span = el.querySelector('span');
   if (span.textContent !== label) span.textContent = label;
   el._pos = pos;
   el._seen = Date.now();
   el.style.transform = `translate(${pos[0]}px, ${pos[1]}px) scale(var(--iz))`;
   el.classList.remove('idle');
  }
  for (const [cid, el] of this.cursorEls) {
   if (!peers.has(cid)) {
    el.remove();
    this.cursorEls.delete(cid);
   } else if (Date.now() - el._seen > 8000) el.classList.add('idle');
  }
 }

 follow(cid) {
  if (cid === this.me?.cid) return;
  this.following = this.following === cid ? null : cid;
  const peer = this.rt?.peers?.get(cid);
  toast(this.boardEl, this.following ? `Du följer ${peer?.name}. Dra i ytan för att sluta.` : 'Slutade följa.');
  this.renderTopbar();
  this.renderTabs();
  this.followTick();
 }
 stopFollowing() {
  if (!this.following) return;
  this.following = null;
  this.renderTopbar();
  this.renderTabs();
 }
 followTick() {
  if (!this.following) return;
  const peer = this.rt?.peers?.get(this.following);
  if (!peer) return this.stopFollowing();
  if (peer.viewport) this.centerOn(peer.viewport, true);
 }

 // ---------- rendering ----------

 queueRender() {
  if (this.renderQueued) return;
  this.renderQueued = true;
  requestAnimationFrame(() => {
   this.renderQueued = false;
   this.render();
  });
 }

 render() {
  if (!this.doc || !this.me) return;
  this.boardEl.dataset.lens = this.lens;
  this.renderWatermark();
  this.renderSections();
  this.renderCheckins();
  this.renderEmbeds();
  this.renderNotes();
  this.renderConnectors();
  this.renderClusters();
  this.renderTopbar();
  this.renderTabs();
  this.renderPhaseBanner();
  this.renderSpotlight();
  this.renderTimePoll();
  this.renderConnBar();
  this.renderConnectHint();
  this.renderCapsule();
  this.renderNudge();
  this.renderDock();
  this.renderQr();
  this.renderGhostBanner();
  if (!this.viewInit) {
   this.viewInit = true;
   this.applyView();
  }
 }

 renderWatermark() {
  const el = this.$('.watermark');
  if (!el) return;
  const attr = this.getAttribute('watermark');
  const wm = this.doc?.settings.watermark ?? (attr ? {preset: 'none', text: attr, style: 'center', opacity: 0.08} : null);
  if (!wm || (wm.preset === 'none' && !wm.text && !wm.imageUrl)) {
   el.hidden = true;
   return;
  }
  el.hidden = false;
  el.dataset.style = wm.style ?? 'center';
  el.style.setProperty('--wm-op', String(wm.opacity ?? 0.08));
  if (wm.preset === 'consid') {
   el.innerHTML = `<div class="wm-svg" aria-hidden="true"><svg viewBox="0 0 280 64" width="320" height="74" fill="currentColor"><text x="50%" y="46" text-anchor="middle" font-family="'Consid Sans', sans-serif" font-weight="800" font-size="44" letter-spacing="6">CONSID</text></svg>${wm.text ? `<span style="display:block;font-size:14px;letter-spacing:2px;margin-top:4px">${esc(wm.text)}</span>` : ''}</div>`;
  } else if (wm.imageUrl) {
   el.innerHTML = `<img class="wm-img" src="${esc(wm.imageUrl)}" alt="">${wm.text ? `<span style="display:block;font-size:14px;margin-top:6px">${esc(wm.text)}</span>` : ''}`;
  } else {
   el.innerHTML = `<span>${esc(wm.text)}</span>`;
  }
 }

 renderSections() {
  const layer = this.$('.sections');
  const seen = new Set();
  const d = this.localDrag;
  for (const s of Object.values(this.doc.sections)) {
   if ((s.tabId || 'tab_main') !== (this.activeTabId || 'tab_main')) continue;
   seen.add(s.id);
   let el = this.sectionEls.get(s.id);
   if (!el) {
    el = document.createElement('section');
    el.className = 'section';
    el.dataset.id = s.id;
    layer.append(el);
    this.sectionEls.set(s.id, el);
   }
   const live = d && d.id === s.id && (d.kind === 'section' || d.kind === 'section-resize') ? d : null;
   const x = live?.kind === 'section' ? live.x : s.x;
   const y = live?.kind === 'section' ? live.y : s.y;
   const w = live?.kind === 'section-resize' ? live.w : s.w;
   const h = live?.kind === 'section-resize' ? live.h : s.h;
   el.style.cssText = `transform: translate(${x}px, ${y}px); width:${w}px; height:${h}px; --c:${s.color}`;
   el.classList.toggle('dragging', Boolean(live?.kind === 'section' && live.moved));
   if (this.editingSection === s.id) continue;
   const left = this.doc.settings.pickMode === 'section' ? picksLeft(this.doc, this.me.id, s.id) : null;
   const sig = `${s.title}|${s.hint}|${s.locked}|${left}|${this.isAdmin}|${s.pickLimit}`;
   if (el._sig !== sig) {
    el._sig = sig;
    el.innerHTML = `<header class="section-header"><div class="section-head">${
     this.isAdmin ? `<span class="section-grip" title="Dra för att flytta sektionen">${icon('gripVertical', 15)}</span>` : ''
    }<h3 class="section-title"><span class="section-title-text">${esc(s.title)}</span>${
     s.locked ? `<span class="lock-ico" title="Låst" aria-label="Låst">${icon('lock', 13)}</span>` : ''
    }</h3>${
     left !== null ? `<span class="chip" title="Röster kvar i den här sektionen">${icon('starFilled', 11)} ${left} kvar</span>` : ''
    }${this.isAdmin ? `<button class="mini" data-sact="menu" aria-label="Sektionsmeny">${icon('moreHorizontal', 15)}</button>` : ''}</div>${
     s.hint ? `<p class="section-hint">${esc(s.hint)}</p>` : ''
    }</header>${this.isAdmin ? '<div class="resize" aria-hidden="true"></div><div class="resize-e" aria-hidden="true"></div><div class="resize-s" aria-hidden="true"></div>' : ''}`;
    el.querySelector('[data-sact]')?.addEventListener('click', e => this.sectionMenu(s.id, e.currentTarget));
   }
  }
  for (const [id, el] of this.sectionEls) {
   if (!seen.has(id)) {
    el.remove();
    this.sectionEls.delete(id);
   }
  }
 }

 sectionMenu(id, btn) {
  const s = this.doc.sections[id];
  this.closePopover();
  const pop = document.createElement('div');
  pop.className = 'popover section-pop';
  const renderPop = () => {
   const sec = this.doc.sections[id];
   if (!sec) return;
   const curLimit = sec.pickLimit;
   pop.innerHTML = `<button type="button" data-s="rename">${icon('pencil', 14)} Byt namn</button>
<button type="button" data-s="hint">${icon('typeText', 14)} Redigera beskrivning</button>
<button type="button" data-s="lock">${icon(sec.locked ? 'unlock' : 'lock', 14)} ${sec.locked ? 'Lås upp' : 'Lås sektionen'}</button>
<div class="pop-row">
 <span>Röster här</span>
 <div class="stepper">
  <button type="button" data-s="pick-dec" aria-label="Minska röster">−</button>
  <span>${curLimit == null ? `Std (${this.doc.settings.pickLimit})` : curLimit}</span>
  <button type="button" data-s="pick-inc" aria-label="Öka röster">+</button>
  ${curLimit != null ? '<button type="button" data-s="pick-reset" title="Använd boardets standard">Std</button>' : ''}
 </div>
</div>
<div class="pop-row col">
 <span>Layout i sektionen</span>
 <div class="layout-seg" role="radiogroup" aria-label="Sektionslayout">
  <button type="button" data-s="layout-free" class="${(sec.layout ?? 'free') === 'free' ? 'on' : ''}">Fritt</button>
  <button type="button" data-s="layout-grid" class="${sec.layout === 'grid' ? 'on' : ''}">Auto-fit</button>
  <button type="button" data-s="layout-compact" class="${sec.layout === 'compact' ? 'on' : ''}">Överlapp</button>
 </div>
</div>
<button type="button" data-s="autogrow">${icon('layers', 14)} Autoväx: <b>${sec.autoGrow ? 'På' : 'Av'}</b></button>
<button type="button" data-s="magnet">${icon('magnet', 14)} Magneter här</button>
<button type="button" data-s="note">${icon('pin', 14)} Lägg instruktionslapp</button>
<button type="button" data-s="delete" class="danger">${icon('trash', 14)} Ta bort sektionen</button>`;
  };
  renderPop();
  btn.closest('.section').append(pop);
  this.openPop = pop;
  pop.addEventListener('click', async e => {
   const act = e.target.closest('[data-s]')?.dataset.s;
   if (!act) return;
   const sec = this.doc.sections[id];
   if (!sec) return this.closePopover();
   if (act === 'pick-dec' || act === 'pick-inc' || act === 'pick-reset') {
    const base = sec.pickLimit ?? this.doc.settings.pickLimit;
    const nextLimit = act === 'pick-reset' ? null : Math.max(0, Math.min(99, base + (act === 'pick-inc' ? 1 : -1)));
    await this.op({type: 'section.update', id, patch: {pickLimit: nextLimit}});
    if (nextLimit !== null && this.doc.settings.pickMode !== 'section') await this.op({type: 'board.settings', patch: {pickMode: 'section'}});
    renderPop();
    return;
   }
   if (act === 'layout-free' || act === 'layout-grid' || act === 'layout-compact') {
    await this.op({type: 'section.update', id, patch: {layout: act.slice(7)}});
    renderPop();
    return;
   }
   if (act === 'autogrow') {
    await this.op({type: 'section.update', id, patch: {autoGrow: !sec.autoGrow}});
    renderPop();
    return;
   }
   this.closePopover();
   if (act === 'rename') this.startSectionEdit(id, 'title');
   if (act === 'hint') this.startSectionEdit(id, 'hint');
   if (act === 'lock') this.op({type: 'section.update', id, patch: {locked: !s.locked}});
   if (act === 'magnet') this.op({type: 'magnet.run', sectionId: id}).then(r => r.ok && toast(this.boardEl, 'Lapparna hittade sina grupper.'));
   if (act === 'note')
    this.op({type: 'note.create', id: newId('n'), text: 'Instruktion: ', x: s.x + 20, y: s.y + 70, w: 260, h: 110, color: '#ffffff', pinned: true});
   if (act === 'delete') {
    const ok = await confirmDialog(this, {
     title: `Ta bort ”${s.title}”?`,
     body: 'Lapparna inuti sektionen ligger kvar på boardet.',
     confirmLabel: 'Ta bort sektionen',
     danger: true
    });
    if (ok) this.op({type: 'section.delete', id});
   }
  });
  setTimeout(() => document.addEventListener('pointerdown', this.closePopover, {once: true}), 0);
 }

 renderNotes() {
  const layer = this.$('.notes');
  const seen = new Set();
  const s = this.doc.settings;
  const tickets = Object.values(this.doc.notes)
   .filter(n => n.kind === 'ticket')
   .sort((a, b) => a.createdAt - b.createdAt || (a.id < b.id ? -1 : 1));
  const ticketNo = new Map(tickets.map((t, i) => [t.id, i + 1]));
  const left = picksLeft(this.doc, this.me.id);
  const editors = new Map();
  const rtPeers = this.rt?.peers;
  if (rtPeers) {
   for (const p of rtPeers.values()) if (p.editing && p.cid !== this.me.cid) editors.set(p.editing, p);
  }
  const now = Date.now();
  const secDrag = this.localDrag?.kind === 'section' && this.localDrag.moved ? this.localDrag : null;
  const secDx = secDrag ? secDrag.x - secDrag.ox : 0;
  const secDy = secDrag ? secDrag.y - secDrag.oy : 0;
  const twins = findTwinPairs(this.doc.notes);
  const twinOf = new Map();
  for (const t of twins) {
   if (!twinOf.has(t.a)) twinOf.set(t.a, {otherId: t.b, score: t.score});
   if (!twinOf.has(t.b)) twinOf.set(t.b, {otherId: t.a, score: t.score});
  }
  const focusCounts = new Map();
  if (this.selected) focusCounts.set(this.selected, 1);
  if (rtPeers) {
   for (const p of rtPeers.values()) {
    if (p.cid !== this.me.cid && p.focusNote) focusCounts.set(p.focusNote, (focusCounts.get(p.focusNote) ?? 0) + 1);
   }
  }
  const ptsLeft = s.pickMode === 'points' ? pointsLeft(this.doc, this.me.id) : null;

  for (const n of Object.values(this.doc.notes)) {
   if ((n.tabId || 'tab_main') !== (this.activeTabId || 'tab_main')) continue;
   seen.add(n.id);
   let el = this.noteEls.get(n.id);
   const fresh = !el;
   if (!el) {
    el = document.createElement('article');
    el.className = 'note enter';
    el.dataset.id = n.id;
    layer.append(el);
    this.noteEls.set(n.id, el);
    setTimeout(() => el.classList.remove('enter'), 400);
   }
   if (n.masked) this.wasMasked.add(n.id);
   const d = this.localDrag?.id === n.id && this.localDrag.kind.startsWith('note') ? this.localDrag : null;
   const remote = this.remoteDrags.get(n.id);
   if (remote && now - remote.at > 3000) this.remoteDrags.delete(n.id);
   const followSec = secDrag && n.sectionId === secDrag.id;
   const x = (d?.kind === 'note' ? d.x : remote ? remote.x : n.x) + (followSec ? secDx : 0);
   const y = (d?.kind === 'note' ? d.y : remote ? remote.y : n.y) + (followSec ? secDy : 0);
   const w = d?.kind === 'note-resize' ? d.w : n.w;
   const h = d?.kind === 'note-resize' ? d.h : n.h;
   el.style.transform = `translate(${x}px, ${y}px)`;
   el.style.width = `${w}px`;
   el.style.height = `${h}px`;
   const cssColor = (n.kind === 'heading' || n.kind === 'text') && n.color === '#18181b' ? 'var(--ink)' : n.color;
   el.style.setProperty('--c', cssColor);
   el.classList.toggle('dragging', Boolean(d?.moved || remote || followSec));
   el.classList.toggle('selected', this.selected === n.id);
   el.classList.toggle('spotlight-target', s.spotlight?.noteId === n.id);
   el.classList.toggle('shared-focus', (focusCounts.get(n.id) ?? 0) >= 2);
   const twin = twinOf.get(n.id);
   const totalPts = notePoints(n);
   const myPts = n.points?.[this.me.id] ?? 0;
   const editor = editors.get(n.id);
   const mine = n.picks.includes(this.me.id);
   const sectionLeft = s.pickMode === 'section' ? picksLeft(this.doc, this.me.id, n.sectionId) : left;
   const commentCount = (n.comments ?? []).length;
   const reactTotal = Object.values(n.reactions ?? {}).reduce((a, b) => a + b.length, 0);
   const heatScore = n.picks.length * 2 + Math.floor(totalPts / 10) + commentCount + reactTotal;
   el.dataset.heat = heatScore >= 6 ? '3' : heatScore >= 3 ? '2' : heatScore >= 1 ? '1' : '0';
   el.dataset.resonant = n.coAuthors?.length || commentCount > 0 || n.picks.length > 0 || totalPts > 0 ? '1' : '0';
   el.dataset.unowned = n.claimedBy ? '0' : '1';
   // VIKTIGT: Ta inte med this.selected i sig — då behålls DOM-noden mellan klick 1 och 2 vid dubbelklick!
   const sig = [
    n,
    commentCount,
    editor?.name,
    sectionLeft,
    ticketNo.get(n.id),
    this.isAdmin,
    s.pickMode,
    s.claimMode,
    s.picksHidden,
    s.colorMode,
    this.lens,
    twin?.otherId,
    totalPts,
    myPts,
    ptsLeft
   ].join('|');
   if (this.editing === n.id) continue;
   if (el._note === n && el._sig === sig && !fresh) continue;
   el._note = n;
   el._sig = sig;
   const lock = canEdit(this.doc, n, this.me);
   el.dataset.state = n.claimedBy ? (n.claimedBy.id === this.me.id ? 'claimed-mine' : 'claimed') : 'free';
   el.classList.toggle('ticket', n.kind === 'ticket');
   el.classList.toggle('heading', n.kind === 'heading');
   el.classList.toggle('text', n.kind === 'text');
   el.classList.toggle('table-card', n.kind === 'table');
   el.classList.toggle('checklist-card', n.kind === 'checklist');
   el.classList.toggle('masked', Boolean(n.masked));
   el.classList.toggle('pinned', n.pinned);
   el.classList.toggle('locked', !lock.ok);
   el.classList.toggle('picked', mine);
   const hasMeta = Boolean(n.claimedBy || (s.pickMode !== 'off' && n.picks.length) || (n.hidden && !n.masked) || commentCount);
   el.classList.toggle('empty-meta', !hasMeta);
   el.setAttribute(
    'aria-label',
    n.masked
     ? `Hemlig lapp från ${n.authorName}`
     : `${n.kind === 'ticket' ? 'Ticket' : n.kind === 'heading' ? 'Rubrik' : n.kind === 'text' ? 'Text' : 'Lapp'}: ${[n.title, n.text].filter(Boolean).join(' – ') || 'tom'}`
   );
   const reactions = Object.entries(n.reactions)
    .filter(([, list]) => list.length)
    .map(
     ([e, list]) =>
      `<button type="button" class="reaction${list.includes(this.me.id) ? ' mine' : ''}" data-act="react-pick" data-v="${e}" aria-label="${e} ${list.length}">${reactionGraphic(e, 14)}<b>${list.length}</b></button>`
    )
    .join('');
   const picks =
    s.pickMode === 'points' && (totalPts || myPts)
     ? `<span class="picks" title="${s.picksHidden ? 'Blinda poäng' : `${totalPts} poäng`}">${icon('flame', 11)} ${s.picksHidden ? `${myPts}p` : `${totalPts}p`}</span>`
     : s.pickMode !== 'off' && s.pickMode !== 'points' && n.picks.length
       ? `<span class="picks" title="${s.picksHidden ? 'Blinda val – bara din röst syns' : `${n.picks.length} röster`}">${icon('starFilled', 11)}${s.picksHidden ? '' : ` ${n.picks.length}`}</span>`
       : '';
   const twinPill =
    twin && !n.masked
     ? `<button type="button" class="twin-pill" data-act="merge-twin" data-other="${twin.otherId}" title="Liknande lapp (${Math.round(twin.score * 100)}%) – slå ihop">${icon('gitMerge', 11)} Tvilling</button>`
     : '';
   const ptsBar =
    s.pickMode === 'points' && !s.ghost && !n.masked && n.kind !== 'heading' && n.kind !== 'text'
     ? `<div class="pts-bar" role="group" aria-label="Poängröstning"><button type="button" class="pts-btn" data-act="pts" data-delta="-10" ${myPts >= 10 ? '' : 'disabled'}>-10</button><span class="pts-val" title="Dina poäng här">${myPts}p</span><button type="button" class="pts-btn" data-act="pts" data-delta="10" ${ptsLeft >= 10 ? '' : 'disabled'}>+10</button><button type="button" class="pts-btn" data-act="pts" data-delta="25" ${ptsLeft >= 25 ? '' : 'disabled'}>+25</button></div>`
     : '';
   const claimPeer = n.claimedBy && rtPeers ? [...rtPeers.values()].find(p => p.id === n.claimedBy.id) : null;
   const claim = n.claimedBy
    ? `<span class="claim" style="--pc:${claimPeer?.color ?? '#52525b'}" title="Claimad av ${esc(n.claimedBy.name)}">${icon('lock', 10)} ${n.claimedBy.id === this.me.id ? 'Din' : esc(n.claimedBy.name)}</span>`
    : '';
   const cmtPill = commentCount
    ? `<button type="button" class="cmt-pill" data-act="comment" title="Öppna kommentarer">${icon('messageSquare', 10)} ${commentCount}</button>`
    : '';
   const tools = [];
   if (!n.masked) {
    if ((s.pickMode === 'board' || s.pickMode === 'section') && !s.ghost && n.kind !== 'heading' && n.kind !== 'text')
     tools.push(
      `<button type="button" data-act="pick" class="${mine ? 'on' : ''}" aria-pressed="${mine}" aria-label="${mine ? 'Ta tillbaka röst' : 'Rösta'}" title="${mine ? 'Ta tillbaka röst' : `Rösta (${sectionLeft ?? 0} kvar)`}">${icon(mine ? 'starFilled' : 'star', 14)}</button>`
     );
    if ((s.claimMode !== 'off' || this.isAdmin) && n.kind !== 'heading' && n.kind !== 'text') {
     const canRelease = n.claimedBy && (n.claimedBy.id === this.me.id || this.isAdmin);
     if (!n.claimedBy || canRelease)
      tools.push(
       `<button type="button" data-act="claim" aria-label="${canRelease ? 'Släpp claim' : 'Claima'}" title="${canRelease ? 'Släpp' : 'Claima – lås lappen åt dig'}">${icon(canRelease ? 'unlock' : 'hand', 14)}</button>`
      );
    }
    tools.push(
     `<button type="button" data-act="comment" aria-label="Kommentarer" title="Kommentarer">${icon('messageSquare', 14)}${commentCount ? `<span class="tool-badge">${commentCount}</span>` : ''}</button>`
    );
    if (!s.frozen || this.isAdmin)
     tools.push(`<button type="button" data-act="connect" aria-label="Koppla pil" title="Koppla till annat objekt (L)">${icon('link2', 14)}</button>`);
    if (this.isAdmin)
     tools.push(
      `<button type="button" data-act="spotlight" class="${s.spotlight?.noteId === n.id ? 'on' : ''}" aria-label="Spotlight" title="Fokusera gruppen här (Spotlight)">${icon('target', 14)}</button>`
     );
    if (n.kind !== 'heading' && n.kind !== 'text')
     tools.push(`<button type="button" data-act="react" aria-label="Reagera" title="Reagera">${icon('smile', 14)}</button>`);
    if (lock.ok) {
     tools.push(`<button type="button" data-act="edit" aria-label="Redigera text" title="Redigera">${icon('pencil', 14)}</button>`);
     if (s.colorMode === 'free' || this.isAdmin)
      tools.push(`<button type="button" data-act="color" aria-label="Byt färg" title="Färg">${icon('palette', 14)}</button>`);
     if (n.kind !== 'heading' && n.kind !== 'text') {
      tools.push(
       `<button type="button" data-act="collapse" class="${n.collapsed ? 'on' : ''}" aria-label="${n.collapsed ? 'Expandera kort' : 'Vik ihop kort'}" title="${n.collapsed ? 'Expandera' : 'Vik ihop (kortlek)'}">${icon(n.collapsed ? 'maximize' : 'layers', 14)}</button>`
      );
      tools.push(`<button type="button" data-act="style" aria-label="Stil och typsnitt" title="Stil, typsnitt & anonymitet">${icon('sliders', 14)}</button>`);
     }
     if (n.kind === 'note' || n.kind === 'ticket')
      tools.push(
       `<button type="button" data-act="ticket" aria-label="${n.kind === 'ticket' ? 'Gör till lapp' : 'Gör till ticket'}" title="${n.kind === 'ticket' ? 'Gör till lapp' : 'Gör till ticket'}">${icon(n.kind === 'ticket' ? 'stickyNote' : 'ticket', 14)}</button>`
      );
     if (this.isAdmin && n.kind !== 'heading' && n.kind !== 'text')
      tools.push(
       `<button type="button" data-act="pin" aria-label="${n.pinned ? 'Lossa' : 'Nåla fast'}" title="${n.pinned ? 'Lossa' : 'Nåla fast (låst för deltagare)'}">${icon('pin', 14)}</button>`
      );
     tools.push(`<button type="button" data-act="delete" aria-label="Ta bort" title="Ta bort">${icon('trash', 14)}</button>`);
    }
   }
   const placeholder = n.kind === 'heading' ? 'Dubbelklicka för rubrik' : n.kind === 'text' ? 'Dubbelklicka för text' : 'Dubbelklicka för att skriva';
   const isAnon = Boolean(s.anonymous || n.anonymous);
   const displayAuthor = isAnon ? 'Anonym' : n.authorName;
   const coCount = isAnon ? 0 : (n.coAuthors?.filter(a => a !== n.authorName).length ?? 0);
   const safeStr = v => (v === null || v === undefined ? '' : String(v));
   const firstLine = (n.title || n.text || '').split('\n')[0] || 'Tomt kort';
   let bodyHtml = '';
   if (n.masked) {
    bodyHtml = `<div class="note-text secret"><span class="squiggle"></span><span class="squiggle short"></span><span class="squiggle"></span><em>${icon('eyeOff', 12)} ${esc(displayAuthor)} skriver i hemlighet</em></div>`;
   } else if (n.collapsed) {
    bodyHtml = `<div class="note-title-preview">${esc(firstLine)}</div>`;
   } else if (n.kind === 'table') {
    const hdrs = Array.isArray(n.headers) && n.headers.length ? n.headers.map(safeStr) : ['Kolumn 1', 'Kolumn 2'];
    const tblRows = Array.isArray(n.rows) && n.rows.length ? n.rows : [hdrs.map(() => '')];
    bodyHtml = `<div class="b-card-head"><input type="text" class="b-card-title-inp" data-btbl-title="${n.id}" value="${esc(safeStr(n.title || 'Tabell'))}" ${lock.ok ? '' : 'readonly'} aria-label="Tabellrubrik"></div>
<div class="b-table-wrap"><table class="b-table"><thead><tr>${hdrs.map((h, ci) => `<th><div class="b-th-wrap"><input type="text" data-btbl-hdr="${n.id}" data-col="${ci}" value="${esc(h)}" ${lock.ok ? '' : 'readonly'}>${lock.ok && hdrs.length > 1 ? `<button type="button" class="b-mini-del" data-bcard-act="tbl-del-col" data-nid="${n.id}" data-col="${ci}" title="Ta bort kolumn">×</button>` : ''}</div></th>`).join('')}${lock.ok ? '<th class="b-tbl-act"></th>' : ''}</tr></thead><tbody>${tblRows.map((r, ri) => `<tr>${hdrs.map((_, ci) => `<td><input type="text" data-btbl-cell="${n.id}" data-row="${ri}" data-col="${ci}" value="${esc(safeStr(r?.[ci]))}" ${lock.ok ? '' : 'readonly'}></td>`).join('')}${lock.ok ? `<td class="b-tbl-act">${tblRows.length > 1 ? `<button type="button" class="b-mini-del" data-bcard-act="tbl-del-row" data-nid="${n.id}" data-row="${ri}" title="Ta bort rad">×</button>` : ''}</td>` : ''}</tr>`).join('')}</tbody></table></div>
${lock.ok ? `<div class="b-card-actions"><button type="button" class="btn sm" data-bcard-act="tbl-add-row" data-nid="${n.id}">+ Rad</button><button type="button" class="btn sm" data-bcard-act="tbl-add-col" data-nid="${n.id}">+ Kol</button></div>` : ''}`;
   } else if (n.kind === 'checklist') {
    const list =
     Array.isArray(n.items) && n.items.length ? n.items : Array.isArray(n.checklist) && n.checklist.length ? n.checklist : [{id: 'c1', text: '', done: false}];
    bodyHtml = `<div class="b-card-head"><input type="text" class="b-card-title-inp" data-bchk-title="${n.id}" value="${esc(safeStr(n.title || 'Checklista'))}" ${lock.ok ? '' : 'readonly'} aria-label="Checklistrubrik"></div>
<div class="b-chk-list">${list.map(it => `<div class="b-chk-row${it.done ? ' done' : ''}"><input type="checkbox" data-bchk-toggle="${n.id}" data-item-id="${esc(it.id)}" ${it.done ? 'checked' : ''} ${lock.ok ? '' : 'disabled'}><input type="text" class="b-chk-inp" data-bchk-text="${n.id}" data-item-id="${esc(it.id)}" placeholder="Punkt (Enter = ny rad)…" value="${esc(safeStr(it.text))}" ${lock.ok ? '' : 'readonly'}>${lock.ok && list.length > 1 ? `<button type="button" class="b-mini-del" data-bcard-act="chk-del" data-nid="${n.id}" data-item-id="${esc(it.id)}" title="Ta bort rad">×</button>` : ''}</div>`).join('')}</div>
${lock.ok ? `<div class="b-card-actions"><button type="button" class="btn sm" data-bcard-act="chk-add" data-nid="${n.id}">+ Punkt</button></div>` : ''}`;
   } else {
    bodyHtml = `${n.kind === 'ticket' && n.title ? `<div class="ticket-title">${esc(n.title)}</div>` : ''}<div class="note-text">${esc(n.text) || `<span class="placeholder">${lock.ok ? placeholder : ''}</span>`}</div>`;
   }
   el.innerHTML = `${n.kind === 'ticket' ? `<div class="ticket-no">#${ticketNo.get(n.id)}</div>` : ''}${bodyHtml}
<footer class="note-meta">${n.hidden && !n.masked ? `<span class="chip ghost">${icon('eyeOff', 11)} Bara du ser texten</span>` : ''}${n.liveRef ? `<span class="pulse-vote-chip" title="Live-länkad — uppdateras automatiskt från anteckning">⚡ Live</span>` : ''}${Number(n.pulseVotes) > 0 ? `<span class="pulse-vote-chip" title="Röster från Studio | Pulse">⚡ ${Number(n.pulseVotes)}</span>` : ''}${claim}${picks}${ptsBar}${twinPill}${cmtPill}<span class="author">${n.kind === 'heading' || n.kind === 'text' ? '' : `${esc(displayAuthor)}${coCount > 0 ? ` +${coCount}` : ''}`}</span></footer>
${reactions ? `<div class="reactions">${reactions}</div>` : ''}
${editor ? `<div class="typing" style="--pc:${editor.color}">${icon('pencil', 11)} ${esc(editor.name)} skriver…</div>` : ''}
${tools.length ? `<div class="note-tools" role="toolbar" aria-label="Lappverktyg">${tools.join('')}</div>` : ''}
${lock.ok && !n.masked ? '<div class="resize" aria-hidden="true"></div>' : ''}`;
  }
  for (const [id, el] of this.noteEls) {
   if (!seen.has(id)) {
    el.classList.add('leave');
    this.noteEls.delete(id);
    setTimeout(() => el.remove(), 200);
    if (this.selected === id) this.selected = null;
   }
  }
 }

 renderClusters() {
  const layer = this.$('.clusters');
  const secDrag = this.localDrag?.kind === 'section' && this.localDrag.moved ? this.localDrag : null;
  const sig = JSON.stringify([
   this.doc.clusters.map(c => [c.id, c.label, c.x, c.y, c.noteIds.length]),
   secDrag ? [secDrag.id, secDrag.x - secDrag.ox, secDrag.y - secDrag.oy] : null
  ]);
  if (layer._sig === sig) return;
  layer._sig = sig;
  const dx = secDrag ? secDrag.x - secDrag.ox : 0;
  const dy = secDrag ? secDrag.y - secDrag.oy : 0;
  layer.innerHTML = this.doc.clusters
   .filter(c => c.noteIds.length)
   .map(c => {
    const follows = secDrag && c.noteIds.some(nid => this.doc.notes[nid]?.sectionId === secDrag.id);
    return `<div class="cluster-label" style="transform:translate(${c.x + (follows ? dx : 0)}px, ${c.y + (follows ? dy : 0)}px)">${icon('magnet', 13)} ${esc(c.label)} <b>${c.noteIds.length}</b></div>`;
   })
   .join('');
 }

 renderStatus() {
  const pill = this.$('.status');
  if (!pill || !this.rt) return;
  const st = this.rt.status;
  pill.dataset.status = st;
  pill.textContent =
   st === 'open'
    ? `Live${this.rt.rtt ? ` · ${this.rt.rtt} ms` : ''}`
    : st === 'reconnecting'
      ? 'Återansluter…'
      : st === 'connecting'
        ? 'Ansluter…'
        : 'Frånkopplad';
 }

 renderTimerTick() {
  const pill = this.$('[data-timer-pill]');
  const timer = this.doc?.settings.timer;
  if (!pill || !timer) return;
  const rem = Math.max(0, Math.ceil((timer.endsAt - Date.now()) / 1000));
  const pct = timer.duration ? Math.max(0, Math.min(100, (rem / timer.duration) * 100)) : 0;
  const timeEl = pill.querySelector('.timer-time');
  const next = formatClock(rem);
  if (timeEl && timeEl.textContent !== next) timeEl.textContent = next;
  pill.classList.toggle('urgent', rem <= 10);
  pill.style.setProperty('--pct', `${pct.toFixed(1)}%`);
 }

 renderTopbar() {
  const bar = this.$('.topbar');
  if (!this.doc || !this.me || !this.rt || this.editingTitle) return;
  const peers = [...this.rt.peers.values()];
  const unique = new Map();
  for (const p of peers) if (!unique.has(p.id)) unique.set(p.id, p);
  const list = [...unique.values()];
  const shown = list.slice(0, 7);
  const timer = this.doc.settings.timer;
  const themePref = this.getThemePreference();
  const themeDef = THEMES.find(t => t.id === themePref) ?? THEMES[2];
  const soundOn = isSoundEnabled();
  const roomRate = list.reduce((sum, p) => sum + (p.typingRate ?? 0), 0);
  const notesList = Object.values(this.doc.notes ?? {});
  const noteCount = notesList.filter(n => n.kind !== 'heading' && n.kind !== 'text').length;
  const secCount = Object.keys(this.doc.sections ?? {}).length;
  const voteTotal = notesList.reduce((sum, n) => sum + (n.picks?.length ?? 0), 0);
  const statsLabel = `${noteCount} kort · ${secCount} sek${voteTotal > 0 ? ` · ${voteTotal} röst` : ''}`;
  const lensTitles = {
   normal: 'Standardvy — visar alla kort normalt',
   heat: 'Värme — lyfter fram kort med flest röster, poäng & reaktioner',
   resonance: 'Resonans — lyfter fram kort med diskussion, medförfattare & röster',
   owners: 'Ägare — markerar claimade vs oclaimade kort'
  };
  this.boardEl.dataset.font = this.doc.settings.font || 'consid';
  const sig = JSON.stringify([
   this.doc.title,
   this.doc.closedAt,
   this.isAdmin,
   this.following,
   this.lens,
   soundOn,
   roomRate,
   noteCount,
   secCount,
   voteTotal,
   (this.doc.history ?? []).length,
   themePref,
   this.doc.settings.font,
   this.doc.settings.anonymous,
   timer ? [timer.startedAt, timer.endsAt, timer.duration] : null,
   shown.map(p => [p.cid, p.name, p.color, p.role]),
   list.length,
   this.hasAttribute('embed'),
   hasScatteredItems(this.doc, this.activeTabId) || this.view.z < 0.72
  ]);
  if (bar._sig !== sig) {
   bar._sig = sig;
   const lenses = [
    ['normal', 'Normal'],
    ['heat', 'Värme'],
    ['resonance', 'Resonans'],
    ['owners', 'Ägare']
   ];
   const timerHtml = timer
    ? `<div class="top-timer"><div class="timer-pill" data-timer-pill>${icon('clock', 13)}<span class="timer-time">${formatClock(Math.max(0, Math.ceil((timer.endsAt - Date.now()) / 1000)))}</span>${
       this.isAdmin
        ? `<button type="button" data-top="timer-add" title="Lägg till 1 minut">+1m</button><button type="button" data-top="timer-stop" aria-label="Stoppa timer" title="Stoppa timer">${icon('square', 11)}</button>`
        : ''
      }</div></div>`
    : this.isAdmin
      ? `<div class="top-timer"><button class="btn rail" data-top="timer-menu" title="Starta timer">${icon('clock', 15)}<span>Timer</span></button></div>`
      : '';
   bar.innerHTML = `<div class="brand"><span class="logo" aria-hidden="true">${icon('boardMark', 19)}</span><h1 class="title" ${this.isAdmin ? 'title="Klicka för att byta namn" tabindex="0" role="button"' : ''}>${esc(this.doc.title)}</h1>${this.doc.closedAt ? '<span class="chip">Stängt</span>' : ''}<span class="stats-chip" title="Sammanfattning för boardet">${statsLabel}</span><span class="status" aria-live="polite"></span></div>
${timerHtml}
<div class="lens-wrap"><div class="lens-bar" role="group" aria-label="Perspektivlins">${lenses.map(([id, label]) => `<button type="button" data-lens="${id}" title="${lensTitles[id]}" class="${this.lens === id ? 'on' : ''}">${label}</button>`).join('')}</div><button type="button" class="info-dot" data-top="lens-info" aria-label="Vad är perspektivlinser?" title="Vad betyder Normal, Värme, Resonans och Ägare?">?</button></div>
${roomRate > 0 ? `<span class="energy-chip${roomRate >= 6 ? ' hot' : ''}" title="Rumspuls (skrivaktivitet senaste minuten)">${icon('activity', 12)} ${roomRate}/m</span>` : ''}
<div class="people" aria-label="${list.length} deltagare">${shown
    .map(
     p =>
      `<button class="avatar${p.cid === this.me.cid ? ' me' : ''}${this.following === p.cid ? ' following' : ''}" style="--c:${p.color}" data-cid="${p.cid}" title="${esc(this.doc?.settings.anonymous ? 'Anonym' : p.name)}${p.role === 'admin' ? ' (facilitator)' : ''}${p.cid === this.me.cid ? ' – du' : ' – klicka för att följa'}" aria-label="${esc(p.name)}">${
       p.avatar ? `<img src="${esc(p.avatar)}" alt="">` : initials(this.doc?.settings.anonymous ? '?' : p.name)
      }${p.role === 'admin' ? `<i aria-hidden="true">${icon('starFilled', 8)}</i>` : ''}</button>`
    )
    .join('')}${list.length > shown.length ? `<span class="avatar more">+${list.length - shown.length}</span>` : ''}</div>
<div class="actions">${hasScatteredItems(this.doc, this.activeTabId) || this.view.z < 0.72 ? `<button class="btn rail" data-top="gather" aria-label="Fösa ihop objekt" title="Fösa ihop objekt som ligger långt ifrån varandra">${icon('magnet', 15)} Fösa ihop</button>` : ''}<button class="btn rail icon-only" data-top="prefs" aria-label="Personliga inställningar" title="Personliga inställningar (Enter, blur, tema)">${icon('sliders', 15)}</button><button class="btn rail icon-only" data-top="sound" aria-label="${soundOn ? 'Stäng av ljud' : 'Slå på ljud'}" title="${soundOn ? 'Ljud: på' : 'Ljud: av (opt-in)'}">${icon(soundOn ? 'volume2' : 'volumeX', 15)}</button><button class="btn rail icon-only" data-top="theme" aria-label="Tema: ${themeDef.label}" title="Tema: ${themeDef.label}">${icon(themeDef.ico, 15)}</button><button class="btn rail" data-top="share">${icon('share', 15)} Bjud in</button>${this.isAdmin ? `<button class="btn rail" data-top="export">${icon('download', 15)} Rapport</button><button class="btn primary" data-top="admin" aria-label="Facilitatorpanel">${icon('sliders', 15)} Facilitera</button>` : ''}</div>`;
   for (const btn of bar.querySelectorAll('[data-top]')) {
    btn.addEventListener('click', e => {
     e.stopPropagation();
     this.runTopbarAction(btn.dataset.top);
    });
   }
  }
  this.renderStatus();
  this.renderTimerTick();
 }

 renderTabs() {
  const bar = this.$('.tabbar');
  if (!bar || !this.doc) return;
  const allTabs = Array.isArray(this.doc.settings?.tabs) && this.doc.settings.tabs.length ? this.doc.settings.tabs : [{id: 'tab_main', title: 'Huvudvy'}];
  const visibleTabs = allTabs.filter(t => !t.hidden || this.isAdmin || (Array.isArray(t.members) && t.members.includes(this.me?.name)));
  const tabs = visibleTabs.length ? visibleTabs : [allTabs[0]];
  if (!tabs.some(t => t.id === this.activeTabId)) {
   this.activeTabId = tabs[0].id;
  }
  const sig = `${tabs.map(t => `${t.id}:${t.title}:${Boolean(t.hidden)}`).join('|')}@${this.activeTabId}@${this.isAdmin}`;
  if (bar._sig === sig) return;
  bar._sig = sig;
  bar.innerHTML =
   tabs
    .map(t => {
     const on = t.id === this.activeTabId;
     const hidBadge = t.hidden ? `<span title="Dold för övriga lag" style="opacity:.7;margin-left:3px">${icon('eyeOff', 11)}</span>` : '';
     const visBtn =
      on && this.isAdmin && t.id !== 'tab_main'
       ? `<button type="button" class="tab-act" data-tab-act="toggle-vis" data-tab-id="${esc(t.id)}" title="${t.hidden ? 'Dold för övriga — klicka för att visa för alla' : 'Synlig för alla — klicka för att dölja för övriga'}" aria-label="Växla synlighet">${icon(t.hidden ? 'eyeOff' : 'eye', 11)}</button>`
       : '';
     return `<div class="tab-pill${on ? ' on' : ''}"><button type="button" class="tab-btn" role="tab" aria-selected="${on}" data-tab-id="${esc(t.id)}">${esc(t.title)}${hidBadge}</button>${visBtn}${on && this.isAdmin ? `<button type="button" class="tab-act" data-tab-act="rename" data-tab-id="${esc(t.id)}" title="Byt namn på flik" aria-label="Byt namn på flik">${icon('pencil', 11)}</button><button type="button" class="tab-act" data-tab-act="clear" data-tab-id="${esc(t.id)}" title="Rensa flik" aria-label="Rensa flik">${icon('trash', 11)}</button>${tabs.length > 1 && t.id !== 'tab_main' ? `<button type="button" class="tab-act" data-tab-act="delete" data-tab-id="${esc(t.id)}" title="Ta bort flik" aria-label="Ta bort flik">${icon('x', 11)}</button>` : ''}` : ''}</div>`;
    })
    .join('') +
   `<button type="button" class="tab-add" data-tab-act="create" title="Skapa ny flik / grupp">${icon('plus', 12)} Ny flik</button>` +
   (this.isAdmin && allTabs.length > 1
    ? `<button type="button" class="tab-add" data-tab-act="merge-all" title="Slå ihop alla gruppflikar tillbaka till Huvudvy" style="border-style:solid;color:var(--accent)">${icon('check', 12)} Merga till Huvudvy</button>`
    : '');

  bar.onclick = async e => {
   const actBtn = e.target.closest('[data-tab-act]');
   if (actBtn) {
    e.stopPropagation();
    const act = actBtn.dataset.tabAct;
    const tid = actBtn.dataset.tabId;
    if (act === 'create') {
     const nextId = `tab_${Date.now().toString(36)}`;
     const r = await this.op({type: 'tab.create', id: nextId, title: `Grupp ${allTabs.length}`});
     if (r.ok) {
      this.activeTabId = nextId;
      this.render();
      this.fit();
     }
    } else if (act === 'toggle-vis' && tid) {
     const cur = allTabs.find(t => t.id === tid);
     if (cur) await this.op({type: 'tab.visibility', id: tid, hidden: !cur.hidden});
    } else if (act === 'merge-all') {
     const ok = await confirmDialog(this, {
      title: 'Merga alla flikar till Huvudvy?',
      body: 'Allt innehåll från gruppflikarna samlas snyggt på Huvudvy så alla ser samma gemensamma tavla igen.',
      confirmLabel: 'Merga nu'
     });
     if (ok) {
      const targetId = allTabs[0]?.id || 'tab_main';
      const r = await this.op({type: 'tab.merge', targetTabId: targetId, deleteSources: true});
      if (r.ok) {
       this.activeTabId = targetId;
       this.render();
       this.fit();
       toast(this.boardEl, 'Flikarna sammanslagna till Huvudvy!');
      }
     }
    } else if (act === 'rename' && tid) {
     const cur = tabs.find(t => t.id === tid);
     const nextTitle = globalThis.prompt?.('Nytt namn på fliken:', cur?.title || '');
     if (nextTitle && nextTitle.trim()) {
      await this.op({type: 'tab.rename', id: tid, title: nextTitle.trim()});
     }
    } else if (act === 'clear' && tid) {
     const ok = await confirmDialog(this, {
      title: 'Rensa flik?',
      body: 'Alla kort och sektioner på denna flik tas bort.',
      confirmLabel: 'Rensa flik',
      danger: true
     });
     if (ok) await this.op({type: 'tab.clear', id: tid});
    } else if (act === 'delete' && tid) {
     const ok = await confirmDialog(this, {
      title: 'Ta bort flik?',
      body: 'Fliken och dess innehåll tas bort permanent.',
      confirmLabel: 'Ta bort',
      danger: true
     });
     if (ok) {
      this.activeTabId = tabs.find(t => t.id !== tid)?.id || 'tab_main';
      await this.op({type: 'tab.delete', id: tid});
      this.render();
      this.fit();
     }
    }
    return;
   }
   const tabBtn = e.target.closest('[data-tab-id]');
   if (tabBtn) {
    e.stopPropagation();
    this.activeTabId = tabBtn.dataset.tabId;
    this.render();
    this.fit();
   }
  };
 }

 async runTopbarAction(act) {
  const bar = this.$('.topbar');
  if (act === 'gather') {
   const r = await this.op({type: 'board.gather', tabId: this.activeTabId || 'tab_main'});
   this.fit();
   if (r.ok) toast(this.boardEl, 'Objekt samlade.');
   return;
  }
  if (act === 'lens-info') return this.toggleLensInfoPop();
  if (act === 'prefs') return this.togglePrefsPop();
  if (act === 'sound') {
   setSoundEnabled(!isSoundEnabled());
   if (bar) bar._sig = null;
   return this.renderTopbar();
  }
  if (act === 'replay') return openReplay(this);
  if (act === 'theme') return this.toggleThemePop();
  if (act === 'share') return openShare(this);
  if (act === 'export') return openExport(this);
  if (act === 'admin') return openAdminDrawer(this);
  if (act === 'timer-menu') return this.toggleTimerPop();
  if (act === 'timer-add') return this.op({type: 'timer.add', seconds: 60});
  if (act === 'timer-stop') return this.op({type: 'timer.stop'});
 }

 handleTopbarClick(e) {
  const lens = e.target.closest('[data-lens]')?.dataset.lens;
  if (lens) {
   this.lens = lens;
   this.render();
   return;
  }
  const av = e.target.closest('.avatar[data-cid]');
  if (av) return this.follow(Number(av.dataset.cid));
  const act = e.target.closest('[data-top]')?.dataset.top;
  if (act) return this.runTopbarAction(act);
  if (e.target.closest('.title') && this.isAdmin) this.startTitleEdit();
 }

 renderDock() {
  const dock = this.$('.dock');
  const s = this.doc.settings;
  const assigned = s.colorMode === 'assigned' && !this.isAdmin;
  const current = this.myColor();
  const left = s.pickMode === 'board' ? picksLeft(this.doc, this.me.id) : null;
  const ptsLeftVal = s.pickMode === 'points' ? pointsLeft(this.doc, this.me.id) : null;
  const canCreate = this.isAdmin || (s.allowMemberCreate && !s.frozen && !this.doc.closedAt);
  const sig = [current, assigned, left, ptsLeftVal, canCreate, s.pickLimit, s.pointBudget, s.pickMode, this.isAdmin].join('|');
  if (dock._sig === sig) return;
  dock._sig = sig;
  const stars =
   left !== null && s.pickLimit > 0 && s.pickLimit <= 5
    ? `<span class="votes-stars">${icon('starFilled', 12).repeat(left)}${`<span class="dim">${icon('star', 12)}</span>`.repeat(Math.max(0, s.pickLimit - left))}</span>`
    : `<span class="votes-stars">${icon('starFilled', 12)}</span>`;
  const voteInfo =
   s.pickMode === 'board'
    ? `<span class="votes-left${left === 0 ? ' empty' : ''}" aria-live="polite" title="Klicka på stjärnan på en lapp för att rösta">${stars}<small>${left} av ${s.pickLimit} röster kvar</small></span>`
    : s.pickMode === 'section'
      ? `<span class="votes-left" title="Röstning sker per sektion">${icon('starFilled', 12)}<small>Rösta per sektion (${s.pickLimit} st)</small></span>`
      : s.pickMode === 'points'
        ? `<span class="votes-left${ptsLeftVal === 0 ? ' empty' : ''}" aria-live="polite" title="Fördela poäng direkt på lapparna">${icon('flame', 12)}<small>${ptsLeftVal} av ${s.pointBudget ?? 100} poäng kvar</small></span>`
        : '';
  dock.innerHTML = `${
   assigned
    ? `<span class="swatch big on" style="--c:${current}" title="Din tilldelade färg"></span>`
    : `<div class="swatches" role="radiogroup" aria-label="Färg på nya lappar">${NOTE_COLORS.map(c => `<button class="swatch${c === current ? ' on' : ''}" role="radio" aria-checked="${c === current}" data-color="${c}" style="--c:${c}" aria-label="Färg ${c}"></button>`).join('')}</div>`
  }
<span class="dock-sep" aria-hidden="true"></span>
<button class="btn primary" data-dock="note" ${canCreate ? '' : 'disabled'} title="Ny lapp (N)">${icon('stickyNote', 15)} Lapp</button>
<button class="btn rail" data-dock="ticket" ${canCreate ? '' : 'disabled'} title="Ny ticket (T)">${icon('ticket', 15)} Ticket</button>
<button class="btn rail" data-dock="heading" ${canCreate ? '' : 'disabled'} title="Ny rubrik (H)">${icon('heading', 15)}<span class="btn-label-extra"> Rubrik</span></button>
<button class="btn rail" data-dock="text" ${canCreate ? '' : 'disabled'} title="Ny text (X)">${icon('typeText', 15)}<span class="btn-label-extra"> Text</span></button>
<button class="btn rail" data-dock="table" ${canCreate ? '' : 'disabled'} title="Ny tabell">📊<span class="btn-label-extra"> Tabell</span></button>
<button class="btn rail" data-dock="checklist" ${canCreate ? '' : 'disabled'} title="Ny checklista">☑<span class="btn-label-extra"> Checklista</span></button>
${this.isAdmin ? `<button class="btn rail" data-dock="section" title="Ny sektion">${icon('layoutSection', 15)}<span class="btn-label-extra"> Sektion</span></button>` : ''}
${this.hasAnyInsertable() ? `<button class="btn rail" data-dock="insert" ${canCreate ? '' : 'disabled'} title="Infoga verktyg eller data (/)">+ Infoga</button>` : ''}
${voteInfo ? `<span class="dock-sep" aria-hidden="true"></span>${voteInfo}` : ''}`;
  dock.onclick = e => {
   const color = e.target.closest('[data-color]')?.dataset.color;
   if (color) {
    STORE.setItem('emergens.board.color', color);
    dock._sig = null;
    this.renderDock();
    if (this.selected && canEdit(this.doc, this.doc.notes[this.selected], this.me).ok) this.op({type: 'note.update', id: this.selected, patch: {color}});
    return;
   }
   const act = e.target.closest('[data-dock]')?.dataset.dock;
   if (act === 'note') this.createNote();
   if (act === 'ticket') this.createNote({kind: 'ticket'});
   if (act === 'heading') this.createNote({kind: 'heading'});
   if (act === 'text') this.createNote({kind: 'text'});
   if (act === 'table') this.createNote({kind: 'table', edit: false});
   if (act === 'checklist') this.createNote({kind: 'checklist', edit: false});
   if (act === 'section') this.createSection();
   if (act === 'insert') openInserter(this);
  };
 }

 noteToTransferItems(note) {
  if (!note) return [];
  const safeStr = v => (v === null || v === undefined ? '' : String(v));
  const base = {sourceTool: 'whiteboard', sourceRoomId: this.boardId, sourceEntityId: note.id, color: note.color};
  if (note.kind === 'table') {
   return [
    {...base, kind: 'table', title: safeStr(note.title || 'Tabell'), items: (note.headers || []).map(safeStr), rows: (note.rows || []).map(r => r.map(safeStr))}
   ];
  }
  if (note.kind === 'checklist') {
   return [
    {
     ...base,
     kind: 'checklist',
     title: safeStr(note.title || 'Checklista'),
     items: (note.items || note.checklist || []).map(it => ({text: safeStr(it.text), done: Boolean(it.done), owner: safeStr(it.owner)}))
    }
   ];
  }
  if (note.kind === 'heading') {
   return [{...base, kind: 'heading', title: safeStr(note.text || note.title || 'Rubrik')}];
  }
  return [{...base, kind: note.kind || 'note', title: safeStr(note.title), text: safeStr(note.text)}];
 }

 sendBoardItems(targetTool, mode, items) {
  if (!items?.length) return;
  this.dispatchEvent(
   new CustomEvent('studio-transfer', {
    bubbles: true,
    composed: true,
    detail: {sourceTool: 'whiteboard', sourceRoomId: this.boardId, sourceTitle: this.doc?.title || 'Board', targetTool, mode, items}
   })
  );
 }

 renderQr() {
  const box = this.$('.qr-corner');
  if (this.hasAttribute('no-qr') || !this.doc || STORE.getItem('emergens.board.qr.hidden') === '1') {
   box.hidden = true;
   return;
  }
  if (box._done) return;
  box._done = true;
  box.hidden = false;
  const fallback = resolveShareInfo({
   roomId: this.boardId,
   tool: 'whiteboard',
   server: this.server,
   shareUrl: this.getAttribute('share-url') || '',
   code: this.getAttribute('room-code') || ''
  });
  const url = this.meta?.joinUrl || fallback.joinUrl;
  const code = this.meta?.code || fallback.code;
  const host = url.replace(/^https?:\/\//, '').replace(/\/(b|tools)\/.*$/, '');
  box.innerHTML = `<button class="qr" aria-label="Visa QR-kod i stort">${qrSvg(url)}</button><div class="qr-text"><small>Gå med på</small><b>${esc(host)}/j/</b><b class="code">${esc(code)}</b></div><button class="mini close" aria-label="Dölj QR-kod">${icon('x', 13)}</button>`;
  box.querySelector('.qr').onclick = () => openShare(this);
  box.querySelector('.close').onclick = () => {
   STORE.setItem('emergens.board.qr.hidden', '1');
   box.hidden = true;
  };
 }

 startConnect(id) {
  if (!id || (!this.doc?.notes[id] && !this.doc?.sections[id])) return;
  this.connectingFrom = id;
  this.selectedConnector = null;
  this.renderConnectHint();
  this.renderConnBar();
  this.renderConnectors();
 }

 connectorBox(id) {
  const n = this.doc?.notes[id];
  if (n) {
   const d = this.localDrag?.id === id && this.localDrag.kind.startsWith('note') ? this.localDrag : null;
   const remote = this.remoteDrags.get(id);
   const secDrag = this.localDrag?.kind === 'section' && this.localDrag.moved ? this.localDrag : null;
   const followSec = secDrag && n.sectionId === secDrag.id;
   const x = (d?.kind === 'note' ? d.x : remote ? remote.x : n.x) + (followSec ? secDrag.x - secDrag.ox : 0);
   const y = (d?.kind === 'note' ? d.y : remote ? remote.y : n.y) + (followSec ? secDrag.y - secDrag.oy : 0);
   const w = d?.kind === 'note-resize' ? d.w : n.w;
   const h = d?.kind === 'note-resize' ? d.h : n.h;
   return {x, y, w, h};
  }
  const s = this.doc?.sections[id];
  if (!s) return null;
  const d = this.localDrag?.id === id && this.localDrag.kind.startsWith('section') ? this.localDrag : null;
  return {
   x: d?.kind === 'section' ? d.x : s.x,
   y: d?.kind === 'section' ? d.y : s.y,
   w: d?.kind === 'section-resize' ? d.w : s.w,
   h: d?.kind === 'section-resize' ? d.h : s.h
  };
 }

 connectorPath(fromBox, toBox, routing = 'step') {
  const fx = fromBox.x + fromBox.w / 2;
  const fy = fromBox.y + fromBox.h / 2;
  const tx = toBox.x + toBox.w / 2;
  const ty = toBox.y + toBox.h / 2;
  const dx = tx - fx;
  const dy = ty - fy;
  const horiz = Math.abs(dx) >= Math.abs(dy);
  let x1;
  let y1;
  let x2;
  let y2;
  if (horiz) {
   x1 = dx >= 0 ? fromBox.x + fromBox.w : fromBox.x;
   y1 = fy;
   x2 = dx >= 0 ? toBox.x : toBox.x + toBox.w;
   y2 = ty;
  } else {
   x1 = fx;
   y1 = dy >= 0 ? fromBox.y + fromBox.h : fromBox.y;
   x2 = tx;
   y2 = dy >= 0 ? toBox.y : toBox.y + toBox.h;
  }
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;
  let d;
  if (routing === 'straight') {
   d = `M ${Math.round(x1)} ${Math.round(y1)} L ${Math.round(x2)} ${Math.round(y2)}`;
  } else if (horiz) {
   d = `M ${Math.round(x1)} ${Math.round(y1)} L ${Math.round(mx)} ${Math.round(y1)} L ${Math.round(mx)} ${Math.round(y2)} L ${Math.round(x2)} ${Math.round(y2)}`;
  } else {
   d = `M ${Math.round(x1)} ${Math.round(y1)} L ${Math.round(x1)} ${Math.round(my)} L ${Math.round(x2)} ${Math.round(my)} L ${Math.round(x2)} ${Math.round(y2)}`;
  }
  return {d, mx: Math.round(mx), my: Math.round(my)};
 }

 renderConnectors() {
  const svg = this.$('.connectors');
  if (!svg || !this.doc) return;
  const list = Object.values(this.doc.connectors ?? {});
  const defs =
   '<defs>' +
   '<marker id="conn-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="var(--muted)"/></marker>' +
   '<marker id="conn-arrow-on" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="var(--accent)"/></marker>' +
   '</defs>';
  const parts = [];
  const activeTab = this.activeTabId || 'tab_main';
  for (const c of list) {
   const fromN = this.doc.notes?.[c.fromId];
   const toN = this.doc.notes?.[c.toId];
   if (!fromN || !toN || (fromN.tabId || 'tab_main') !== activeTab || (toN.tabId || 'tab_main') !== activeTab) continue;
   const fromBox = this.connectorBox(c.fromId);
   const toBox = this.connectorBox(c.toId);
   if (!fromBox || !toBox) continue;
   const {d, mx, my} = this.connectorPath(fromBox, toBox, c.routing);
   const style = c.color ? ` style="stroke:${esc(c.color)}"` : '';
   const marker = c.directed ? ' marker-end="url(#conn-arrow)"' : '';
   parts.push(
    `<path class="conn-hit" data-cid="${c.id}" d="${d}"/>` +
     `<path class="conn-line" data-cid="${c.id}" d="${d}"${marker}${style}/>` +
     (c.directed ? `<path class="conn-pulse" data-cid="${c.id}" d="${d}"${style}/>` : '') +
     (c.label ? `<text class="conn-label" x="${mx}" y="${my - 6}" text-anchor="middle">${esc(c.label)}</text>` : '')
   );
  }
  const previewD = this.connectingFrom && this.lastCursor ? this.previewConnectorD(this.lastCursor.x, this.lastCursor.y) : '';
  const preview = previewD ? `<path class="conn-preview" d="${previewD}"/>` : '';
  const html = `${defs}${parts.join('')}${preview}`;
  if (svg._html !== html) {
   svg._html = html;
   svg.innerHTML = html;
  }
  this.updateConnectorHighlights();
 }

 previewConnectorD(wx, wy) {
  if (!this.connectingFrom) return '';
  const fromBox = this.connectorBox(this.connectingFrom);
  if (!fromBox) return '';
  return this.connectorPath(fromBox, {x: wx, y: wy, w: 0, h: 0}, 'step').d;
 }

 renderConnectorPreview(wx, wy) {
  const svg = this.$('.connectors');
  if (!svg || !this.connectingFrom) return;
  const d = this.previewConnectorD(wx, wy);
  if (!d) return;
  let path = svg.querySelector('.conn-preview');
  if (!path) {
   path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
   path.setAttribute('class', 'conn-preview');
   svg.append(path);
  }
  path.setAttribute('d', d);
  svg._html = null;
 }

 updateConnectorHighlights() {
  if (!this.doc) return;
  const focus = this.hoveredId || this.selectedConnector || this.selected;
  const connectors = this.doc.connectors ?? {};
  const activeCids = new Set();
  const linkedNodes = new Set();
  if (focus) {
   if (connectors[focus]) {
    const c = connectors[focus];
    activeCids.add(c.id);
    linkedNodes.add(c.fromId);
    linkedNodes.add(c.toId);
   } else {
    for (const c of Object.values(connectors)) {
     if (c.fromId === focus || c.toId === focus) {
      activeCids.add(c.id);
      linkedNodes.add(c.fromId === focus ? c.toId : c.fromId);
     }
    }
   }
  }
  const svg = this.$('.connectors');
  if (svg) {
   for (const el of svg.querySelectorAll('.conn-line')) {
    const cid = el.dataset.cid;
    const isSel = cid === this.selectedConnector;
    const isAct = activeCids.has(cid);
    el.classList.toggle('selected', isSel);
    el.classList.toggle('active', isAct);
    if (connectors[cid]?.directed) el.setAttribute('marker-end', isSel || isAct ? 'url(#conn-arrow-on)' : 'url(#conn-arrow)');
   }
   for (const el of svg.querySelectorAll('.conn-pulse')) {
    const cid = el.dataset.cid;
    el.classList.toggle('active', activeCids.has(cid) || cid === this.selectedConnector);
   }
  }
  for (const [id, el] of this.noteEls) el.classList.toggle('linked', linkedNodes.has(id));
  for (const [id, el] of this.sectionEls) el.classList.toggle('linked', linkedNodes.has(id));
 }

 renderConnBar() {
  const bar = this.$('.conn-bar');
  if (!bar) return;
  const c = this.selectedConnector ? this.doc?.connectors?.[this.selectedConnector] : null;
  if (!c) {
   bar.hidden = true;
   return;
  }
  bar.hidden = false;
  const canChange = !this.doc.settings.frozen || this.isAdmin;
  const html =
   `<span>Koppling</span>` +
   `<button type="button" class="btn sm${c.routing === 'step' ? ' primary' : ''}" data-ca="step" ${canChange ? '' : 'disabled'}>Steg</button>` +
   `<button type="button" class="btn sm${c.routing === 'straight' ? ' primary' : ''}" data-ca="straight" ${canChange ? '' : 'disabled'}>Rak</button>` +
   `<button type="button" class="btn sm${c.directed ? ' primary' : ''}" data-ca="directed" ${canChange ? '' : 'disabled'}>${icon('arrowUpRight', 13)} Pil</button>` +
   `<button type="button" class="btn sm" data-ca="flip" ${canChange ? '' : 'disabled'} title="Vänd riktning">${icon('arrowLeftRight', 13)}</button>` +
   `<button type="button" class="btn sm danger" data-ca="delete" ${canChange ? '' : 'disabled'} aria-label="Ta bort koppling">${icon('trash', 13)}</button>`;
  if (bar._html !== html) {
   bar._html = html;
   bar.innerHTML = html;
   bar.onclick = e => {
    const ca = e.target.closest('[data-ca]')?.dataset.ca;
    if (!ca || !this.selectedConnector) return;
    const cur = this.doc?.connectors?.[this.selectedConnector];
    if (!cur) return;
    if (ca === 'step' || ca === 'straight') this.op({type: 'connector.update', id: cur.id, patch: {routing: ca}});
    else if (ca === 'directed') this.op({type: 'connector.update', id: cur.id, patch: {directed: !cur.directed}});
    else if (ca === 'flip') this.op({type: 'connector.update', id: cur.id, patch: {flip: true}});
    else if (ca === 'delete') {
     const id = cur.id;
     this.selectedConnector = null;
     this.op({type: 'connector.delete', id});
    }
   };
  }
 }

 renderConnectHint() {
  const hint = this.$('.connect-hint');
  if (!hint) return;
  if (!this.connectingFrom) {
   hint.hidden = true;
   return;
  }
  hint.hidden = false;
  const html = `${icon('link2', 14)}<span>Klicka på mål-lapp eller sektion för att koppla (Esc avbryter)</span><button type="button" class="btn sm ghost" data-cancel>Avbryt</button>`;
  if (hint._html !== html) {
   hint._html = html;
   hint.innerHTML = html;
   hint.querySelector('[data-cancel]')?.addEventListener('click', () => {
    this.connectingFrom = null;
    this.renderConnectHint();
    this.renderConnectors();
   });
  }
 }

 async applyPhase(index, phases = DEFAULT_PHASES) {
  const step = phases[index];
  if (!step) return;
  const patch = {...(step.patch ?? {})};
  const clearSpot = patch.spotlight === null;
  if ('spotlight' in patch) delete patch.spotlight;
  await this.op({
   type: 'phase.set',
   phase: {index, steps: phases.map(p => p.label)},
   ...(Object.keys(patch).length ? {settingsPatch: patch} : {})
  });
  if (clearSpot && this.doc?.settings.spotlight) await this.op({type: 'spotlight.set', noteId: null});
  if (index === 3 && !this.doc?.settings.spotlight) await this.spotlightTop();
 }

 renderPhaseBanner() {
  const banner = this.$('.phase-banner');
  if (!banner) return;
  const p = this.doc?.settings.phase;
  if (!p?.steps?.length) {
   banner.hidden = true;
   return;
  }
  banner.hidden = false;
  const label = p.steps[p.index] ?? '';
  const html = `<span>Fas ${p.index + 1}/${p.steps.length}</span><b>${esc(label)}</b>${
   this.isAdmin
    ? `<button type="button" class="btn sm" data-pa="next">${icon('arrowRight', 13)} Nästa</button><button type="button" class="mini" data-pa="clear" aria-label="Avsluta körschema">${icon('x', 13)}</button>`
    : ''
  }`;
  if (banner._html !== html) {
   banner._html = html;
   banner.innerHTML = html;
   banner.onclick = e => {
    const pa = e.target.closest('[data-pa]')?.dataset.pa;
    if (!pa || !this.doc?.settings.phase) return;
    const cur = this.doc.settings.phase;
    if (pa === 'next') {
     const phases = cur.steps.map(s => DEFAULT_PHASES.find(d => d.label === s) ?? {label: s, patch: {}});
     this.applyPhase((cur.index + 1) % cur.steps.length, phases);
    } else if (pa === 'clear') {
     this.op({type: 'phase.set', phase: null});
    }
   };
  }
 }

 topNotesForSpotlight() {
  return Object.values(this.doc?.notes ?? {})
   .filter(n => !n.masked && n.kind !== 'heading' && n.kind !== 'text')
   .sort((a, b) => b.picks.length - a.picks.length || a.createdAt - b.createdAt || (a.id < b.id ? -1 : 1));
 }

 async spotlightTop() {
  const ranked = this.topNotesForSpotlight();
  const target = ranked.find(n => n.id === this.selected) && !ranked[0]?.picks.length ? this.doc.notes[this.selected] : ranked[0];
  if (!target) {
   toast(this.boardEl, 'Det finns inga lappar att fokusera på ännu.', {tone: 'warn'});
   return;
  }
  await this.op({type: 'spotlight.set', noteId: target.id});
 }

 async nextSpotlight() {
  const ranked = this.topNotesForSpotlight();
  if (!ranked.length) return this.op({type: 'spotlight.set', noteId: null});
  const curId = this.doc?.settings.spotlight?.noteId;
  const idx = ranked.findIndex(n => n.id === curId);
  const next = ranked[(idx + 1) % ranked.length];
  await this.op({type: 'spotlight.set', noteId: next.id});
 }

 renderSpotlight() {
  const bar = this.$('.spotlight-bar');
  const sp = this.doc?.settings.spotlight;
  const note = sp?.noteId ? this.doc?.notes[sp.noteId] : null;
  this.boardEl.dataset.spotlight = note ? 'on' : '';
  if (!note) {
   this.lastSpotlightId = null;
   if (bar) bar.hidden = true;
   return;
  }
  if (this.lastSpotlightId !== note.id) {
   this.lastSpotlightId = note.id;
   this.centerOn(note, true);
  }
  if (!bar) return;
  bar.hidden = false;
  const raw = note.title || note.text || 'Fokuserad lapp';
  const snippet = raw.length > 42 ? `${raw.slice(0, 41)}…` : raw;
  const html =
   `<b>${icon('target', 14)} Spotlight</b><span>${esc(snippet)}</span>` +
   `<button type="button" class="btn sm" data-sa="agree">${icon('thumbsUp', 13)} Instämmer</button>` +
   `<button type="button" class="btn sm" data-sa="question">${icon('helpCircle', 13)} Fråga</button>` +
   `<button type="button" class="btn sm" data-sa="park">${icon('pauseCircle', 13)} Parkera</button>` +
   (this.isAdmin
    ? `<button type="button" class="btn sm primary" data-sa="next">${icon('arrowRight', 13)} Nästa</button><button type="button" class="btn sm ghost" data-sa="stop">Avsluta</button>`
    : '');
  if (bar._html !== html) {
   bar._html = html;
   bar.innerHTML = html;
   bar.onclick = e => {
    const sa = e.target.closest('[data-sa]')?.dataset.sa;
    if (!sa) return;
    const signals = {agree: '👍', question: '❓', park: '⏸️'};
    if (signals[sa]) {
     this.rt?.signal('spot-pulse', {emoji: signals[sa]});
     if (this.doc?.settings.spotlight?.noteId) this.burstAtNote(this.doc.settings.spotlight.noteId, signals[sa], 4);
    } else if (sa === 'next') this.nextSpotlight();
    else if (sa === 'stop') this.op({type: 'spotlight.set', noteId: null});
   };
  }
 }

 renderTimePoll() {
  const bar = this.$('.timepoll-bar');
  if (!bar) return;
  const poll = this.doc?.settings.timePoll;
  if (!poll) {
   bar.hidden = true;
   return;
  }
  bar.hidden = false;
  const left = Math.max(0, Math.ceil((poll.endsAt - Date.now()) / 1000));
  const votes = Object.values(poll.votes ?? {});
  const moreVotes = votes.filter(v => v === 'more').length;
  const nextVotes = votes.filter(v => v === 'next').length;
  const mine = poll.votes?.[this.me?.id];
  const html =
   `<b>Tiden är ute · ${left}s</b>` +
   `<button type="button" class="btn sm${mine === 'more' ? ' on' : ''}" data-tp="more">+2 min till (${moreVotes})</button>` +
   `<button type="button" class="btn sm${mine === 'next' ? ' on' : ''}" data-tp="next">Nästa punkt (${nextVotes})</button>` +
   (this.isAdmin ? `<button type="button" class="btn sm" data-tp="close">Stäng</button>` : '');
  if (bar._html !== html) {
   bar._html = html;
   bar.innerHTML = html;
   bar.onclick = e => {
    const tp = e.target.closest('[data-tp]')?.dataset.tp;
    if (!tp) return;
    if (tp === 'more' || tp === 'next') this.op({type: 'timepoll.vote', choice: tp});
    else if (tp === 'close') this.op({type: 'timepoll.close', applyWinner: true});
   };
  }
 }

 renderGhostBanner() {
  const banner = this.$('.ghost-banner');
  const ghost = this.doc?.settings.ghost;
  if (!ghost) {
   banner.hidden = true;
   return;
  }
  banner.hidden = false;
  const remaining = ghost.endsAt ? Math.max(0, Math.ceil((ghost.endsAt - Date.now()) / 1000)) : null;
  const time = remaining !== null ? formatClock(remaining) : '';
  const masked = Object.values(this.doc.notes).filter(n => n.masked).length;
  const html = `<span class="pulse" aria-hidden="true"></span><b>Tyst runda</b><span class="hint">Skriv fritt – ingen ser din text förrän avslöjandet.</span>${masked ? `<span class="chip">${icon('eyeOff', 12)} ${masked} hemliga lappar</span>` : ''}${time ? `<span class="timer${remaining <= 10 ? ' urgent' : ''}">${time}</span>` : ''}${this.isAdmin ? `<button class="btn primary" data-reveal>${icon('eye', 14)} Avslöja nu</button>` : ''}`;
  if (banner._html !== html) {
   banner._html = html;
   banner.innerHTML = html;
   banner.querySelector('[data-reveal]')?.addEventListener('click', () => this.op({type: 'round.reveal'}));
  }
 }

 renderCheckins() {
  const layer = this.$('.checkins');
  if (!layer) return;
  const list = Object.values(this.doc?.checkins ?? {});
  const seen = new Set();
  for (const c of list) {
   if ((c.tabId || 'tab_main') !== (this.activeTabId || 'tab_main')) continue;
   seen.add(c.id);
   let box = this.checkinEls.get(c.id);
   if (!box) {
    box = document.createElement('section');
    box.className = 'checkin-box';
    box.dataset.checkin = c.id;
    layer.append(box);
    this.checkinEls.set(c.id, box);
   }
   const live = this.localDrag?.kind === 'checkin' && this.localDrag.id === c.id ? this.localDrag : null;
   const liveRes = this.localDrag?.kind === 'checkin-resize' && this.localDrag.id === c.id ? this.localDrag : null;
   box.style.transform = `translate(${live ? live.x : c.x}px, ${live ? live.y : c.y}px)`;
   box.style.width = `${liveRes ? liveRes.w : c.w}px`;
   box.style.height = `${liveRes ? liveRes.h : c.h}px`;
   const sig = JSON.stringify([c, this.isAdmin]);
   if (box._sig === sig) continue;
   box._sig = sig;
   const marks = Object.entries(c.marks ?? {})
    .map(
     ([, m]) =>
      `<span class="checkin-mark" style="left:${Math.round((m.nx ?? 0.5) * 100)}%;top:${Math.round((m.ny ?? 0.5) * 100)}%;background:${esc(m.color || '#2563eb')}" title="${esc(m.name)}">${esc(initials(m.name))}</span>`
    )
    .join('');
   box.innerHTML = `<div class="checkin-head"><span>${icon(c.kind === 'matrix' ? 'compass' : 'activity', 14)} ${esc(c.title)}</span>${this.isAdmin ? `<button type="button" class="mini" data-chk-del="${c.id}" aria-label="Ta bort check-in">${icon('trash', 12)}</button>` : ''}</div>
<div class="checkin-pad ${c.kind === 'matrix' ? 'matrix' : 'scale'}" data-chk-pad="${c.id}" role="button" tabindex="0" aria-label="Klicka för att placera din markör">
 <span class="checkin-axis" style="left:6px;bottom:4px">${esc(c.leftLabel || 'Skala')}</span>
 <span class="checkin-axis" style="right:6px;bottom:4px">${esc(c.rightLabel || '')}</span>
 ${c.kind === 'matrix' && c.topLabel ? `<span class="checkin-axis" style="left:6px;top:4px">${esc(c.topLabel)}</span>` : ''}
 ${marks}
</div>${this.isAdmin ? '<div class="resize" aria-hidden="true"></div><div class="resize-e" aria-hidden="true"></div><div class="resize-s" aria-hidden="true"></div>' : ''}`;
   box.querySelector('[data-chk-del]')?.addEventListener('click', () => this.op({type: 'checkin.delete', id: c.id}));
   box.querySelector('[data-chk-pad]')?.addEventListener('click', e => {
    const pad = e.currentTarget;
    const r = pad.getBoundingClientRect();
    const rx = Math.max(0.05, Math.min(0.95, (e.clientX - r.left) / Math.max(1, r.width)));
    const ry = c.kind === 'matrix' ? Math.max(0.05, Math.min(0.95, (e.clientY - r.top) / Math.max(1, r.height))) : 0.5;
    this.op({type: 'checkin.move', id: c.id, nx: rx, ny: ry});
   });
  }
  for (const [id, el] of this.checkinEls) {
   if (!seen.has(id)) {
    el.remove();
    this.checkinEls.delete(id);
   }
  }
 }

 renderCapsule() {
  const card = this.$('.capsule-card');
  if (!card) return;
  const cap = this.doc?.capsule;
  if (!cap) {
   card.hidden = true;
   return;
  }
  card.hidden = false;
  const sig = JSON.stringify([cap, this.isAdmin]);
  if (card._sig === sig) return;
  card._sig = sig;
  card.innerHTML = `<div class="checkin-head"><span>${icon('archive', 14)} ${esc(cap.sourceTitle || 'Tidskapsel')}</span>${cap.opened ? `<span class="chip">${cap.items.filter(i => i.status === 'done').length}/${cap.items.length} klara</span>` : `<span class="chip">Förseglad</span>`}</div>
${
 cap.opened
  ? `<div class="comment-list">${cap.items
     .map(
      it =>
       `<label class="capsule-item${it.status === 'done' ? ' done' : ''}"><input type="checkbox" data-cap-item="${esc(it.id)}" ${it.status === 'done' ? 'checked' : ''}><span style="flex:1">${esc(it.text)}</span>${this.isAdmin && it.status !== 'moved' ? `<button type="button" class="mini" data-cap-move="${esc(it.id)}" title="Lägg på boardet">${icon('arrowRight', 12)}</button>` : ''}</label>`
     )
     .join('')}</div>`
  : `<p class="muted small">Tidskapseln från förra mötet väntar på att öppnas.</p>${this.isAdmin ? `<button type="button" class="btn primary sm" data-cap-open>Öppna tidskapsel (${cap.items.length} punkter)</button>` : ''}`
}`;
  card.querySelector('[data-cap-open]')?.addEventListener('click', () => this.op({type: 'capsule.open'}));
  card
   .querySelectorAll('[data-cap-item]')
   .forEach(cb => cb.addEventListener('change', () => this.op({type: 'capsule.item', itemId: cb.dataset.capItem, status: cb.checked ? 'done' : 'open'})));
  card
   .querySelectorAll('[data-cap-move]')
   .forEach(btn => btn.addEventListener('click', () => this.op({type: 'capsule.item', itemId: btn.dataset.capMove, status: 'moved'})));
 }

 renderNudge() {
  const bar = this.$('.nudge-bar');
  if (!bar || !this.doc) return;
  const tabId = this.activeTabId || 'tab_main';
  const hasInteractiveEmbed = Object.values(this.doc.embeds ?? {}).some(
   emb => (emb.tabId || 'tab_main') === tabId && (emb.tool === 'pulse' || emb.tool === 'mindmap')
  );
  const timerRunning = Boolean(this.doc.settings?.timer?.endsAt && this.doc.settings.timer.endsAt > Date.now());
  const modalOpen = Boolean(this.$('.layer')?.childElementCount);
  const paneHidden = this.hasAttribute('embed') || this.getAttribute('mode') === 'embed' || this.offsetParent === null;
  const silentMs = Date.now() - this.lastActivityAt;
  const noteCount = Object.values(this.doc.notes ?? {}).filter(
   n => (n.tabId || 'tab_main') === tabId && !n.pinned && n.kind !== 'heading' && n.kind !== 'text'
  ).length;
  const show =
   this.isAdmin &&
   !this.nudgeDismissed &&
   !paneHidden &&
   !modalOpen &&
   !timerRunning &&
   !hasInteractiveEmbed &&
   silentMs > 45_000 &&
   noteCount >= 3 &&
   this.doc.settings.pickMode === 'off' &&
   !this.doc.settings.ghost;
  bar.hidden = !show;
  if (!show) return;
  const html = `<span>${icon('flame', 14)} Tyst i rummet – dags att rösta eller gruppera?</span><button type="button" class="btn sm primary" data-nudge="vote">Starta 100p</button><button type="button" class="btn sm" data-nudge="dismiss">Inte nu</button>`;
  if (bar._html !== html) {
   bar._html = html;
   bar.innerHTML = html;
   bar.onclick = e => {
    const act = e.target.closest('[data-nudge]')?.dataset.nudge;
    if (act === 'vote') {
     this.nudgeDismissed = true;
     this.op({type: 'board.settings', patch: {pickMode: 'points', pointBudget: 100}});
    } else if (act === 'dismiss') {
     this.nudgeDismissed = true;
     bar.hidden = true;
    }
   };
  }
 }

 async importToolItems(items) {
  if (!Array.isArray(items) || !items.length) return;
  const center = this.viewCenter();
  let count = 0;
  for (let i = 0; i < items.length; i++) {
   const it = items[i];
   if (!it?.text) continue;
   const r = await this.createNote({
    x: center.x - 160 + (i % 3) * 215,
    y: center.y - 60 + Math.floor(i / 3) * 160,
    kind: it.kind || 'note',
    text: String(it.text),
    color: it.color || '#fef08a',
    edit: false
   });
   if (r?.ok) count++;
  }
  if (count) toast(this.boardEl, `${count} lappar skapades på boardet.`);
 }

 renderEmbeds() {
  const layer = this.$('.embeds');
  if (!layer) return;
  const seen = new Set();
  for (const emb of Object.values(this.doc?.embeds ?? {})) {
   if ((emb.tabId || 'tab_main') !== (this.activeTabId || 'tab_main')) continue;
   seen.add(emb.id);
   let card = this.embedEls.get(emb.id);
   if (!card) {
    card = document.createElement('section');
    card.className = 'embed-card';
    card.dataset.embedId = emb.id;
    card.addEventListener('keydown', e => {
     e.stopPropagation();
     this.lastActivityAt = Date.now();
    });
    card.addEventListener('pointerdown', () => {
     this.lastActivityAt = Date.now();
    });
    layer.append(card);
    this.embedEls.set(emb.id, card);
   }
   const live = this.localDrag?.kind === 'embed' && this.localDrag.id === emb.id ? this.localDrag : null;
   const liveRes = this.localDrag?.kind === 'embed-resize' && this.localDrag.id === emb.id ? this.localDrag : null;
   card.style.transform = `translate(${live ? live.x : emb.x}px, ${live ? live.y : emb.y}px)`;
   card.style.width = `${liveRes ? liveRes.w : emb.w}px`;
   card.style.height = `${liveRes ? liveRes.h : emb.h}px`;
   card.classList.toggle('is-frameless', Boolean(emb.frameless));
   const canEditEmbed = this.isAdmin || emb.authorId === this.me?.id;
   const mountSig = JSON.stringify([emb.id, emb.roomId, emb.tool, emb.masked, emb.title, emb.snapshot, this.isAdmin]);
   if (card._mountSig !== mountSig) {
    card._mountSig = mountSig;
    card.innerHTML = `<header class="embed-head"><span class="em-title">${esc(emb.title)}</span>${emb.visibility === 'snapshot' ? '<span class="chip">Snapshot</span>' : ''}${canEditEmbed ? `<button type="button" class="btn sm" data-em-act="frameless">${emb.frameless ? 'Visa ram' : 'Bara moln'}</button>` : ''}<button type="button" class="btn sm" data-em-act="focus">Expandera</button>${canEditEmbed ? `<button type="button" class="mini" data-em-act="del" aria-label="Ta bort inbäddning">${icon('trash', 12)}</button>` : ''}</header><div class="embed-body"></div>${this.isAdmin || emb.authorId === this.me?.id ? '<div class="resize" aria-hidden="true"></div><div class="resize-e" aria-hidden="true"></div><div class="resize-s" aria-hidden="true"></div>' : ''}`;
    const body = card.querySelector('.embed-body');
    if (emb.masked) {
     body.innerHTML = `<div class="embed-locked"><b>${esc(emb.title)}</b><span>Endast för inloggade organisationsmedlemmar</span></div>`;
    } else if ((emb.tool === 'mindmap' || emb.tool === 'pulse') && emb.roomId) {
     const child = document.createElement(emb.tool === 'mindmap' ? 'emergens-mindmap' : 'emergens-pulse');
     child.setAttribute('mode', 'card');
     child.setAttribute('room', emb.roomId);
     child.setAttribute('server', this.server);
     child.setAttribute('name', this.me?.name || 'Deltagare');
     if (this.adminKey) child.setAttribute('admin-key', this.adminKey);
     if (this.getAttribute('theme')) child.setAttribute('theme', this.getAttribute('theme'));
     if (emb.frameless) child.setAttribute('frameless', '');
     child.addEventListener('pulse-toggle-frameless', () => {
      const current = this.doc?.embeds?.[emb.id];
      if (!current) return;
      this.op({type: 'embed.update', id: emb.id, patch: {frameless: !current.frameless}});
     });
     body.append(child);
    } else {
     body.innerHTML = `<div style="padding:12px;font-size:13px">${esc(emb.snapshot?.summary ?? 'Live-entitet')}</div>`;
    }
    card.querySelector('[data-em-act=frameless]')?.addEventListener('click', e => {
     e.currentTarget?.blur?.();
     const current = this.doc?.embeds?.[emb.id];
     if (!current) return;
     this.op({type: 'embed.update', id: emb.id, patch: {frameless: !current.frameless}});
    });
    card.querySelector('[data-em-act=focus]')?.addEventListener('click', () => openEmbedFocus(this, emb.id));
    card.querySelector('[data-em-act=del]')?.addEventListener('click', () => this.op({type: 'embed.delete', id: emb.id}));
   }
   const existingChild = card.querySelector('.embed-body > emergens-pulse, .embed-body > emergens-mindmap');
   if (existingChild) {
    if (emb.frameless) existingChild.setAttribute('frameless', '');
    else existingChild.removeAttribute('frameless');
    if (this.adminKey) existingChild.setAttribute('admin-key', this.adminKey);
   }
   const frameBtn = card.querySelector('[data-em-act=frameless]');
   if (frameBtn) {
    frameBtn.textContent = emb.frameless ? 'Visa ram' : 'Bara moln';
    frameBtn.classList.toggle('active', Boolean(emb.frameless));
   }
  }
  for (const [id, el] of this.embedEls) {
   if (!seen.has(id)) {
    el.remove();
    this.embedEls.delete(id);
   }
  }
 }
}

if (!customElements.get('emergens-whiteboard')) customElements.define('emergens-whiteboard', EmergensWhiteboard);
