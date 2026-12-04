// Webbkomponent <emergens-pulse>: Concept | Pulse — Korsord, Tight Klump, Ordkaos, Konstellation, Fritt läge med box-markering, delade färger/rubriker & Konvertera till Board.

import {escHtml} from '../../core/sanitize.mjs';
import {connectRealtime} from '../../realtime/client.mjs';
import {openContextMenu} from '../../suite/contextMenu.mjs';
import {
 clearActiveClipboardTool,
 flashCopiedElement,
 markActiveClipboardTool,
 pushClipboardEntry,
 writeClipboardEntryToNative
} from '../../suite/clipboardHistory.mjs';
import {isEventInsideSuiteModal} from '../../suite/commandPalette.mjs';
import {COMMAND_COLLECT_EVENT} from '../../suite/commands.mjs';
import {docToTransferItems, pulseToBoardState, transferItemsToTargetOps} from '../../suite/convert.mjs';
import {createDocumentBarController} from '../../suite/docBar.mjs';
import {syncIdleFooter} from '../../suite/docStats.mjs';
import {resolveToolApiBase} from '../../suite/hostAdapter.mjs';
import {openShareQrModal, resolveShareInfo} from '../../suite/share.mjs';
import {attachToolStyles} from '../../suite/styleLoader.mjs';
import {attachUniversalTextFormatShortcuts} from '../../suite/textFormat.mjs';
import {
 applyStudioTheme,
 bindHistoryShortcuts,
 bindRemoteBatchUndo,
 createHistoryStack,
 createSuiteSearchController,
 describeSaveState,
 formatTimerMs,
 getStudioTheme,
 getThemePalette,
 getThemePaletteHexes,
 matchesSearchFilter,
 normalizeStudioThemeId,
 openMagicFinder,
 renderBulkBarHtml,
 renderSurfaceBackdrop,
 renderThemeBackdrop,
 renderThemePickerOptions,
 renderWatermarkMarkup,
 suiteName,
 toggleSelection,
 toolFullName
} from '../../suite/tokens.mjs';
import {
 applyPulseOp,
 applyPulsePatch,
 buildConstellationLayout,
 buildCrosswordLayout,
 buildPackedPosterLayout,
 computeChoiceStats,
 computeScaleStats,
 computeWordFrequencies,
 getUserWordVoteCount,
 hasUserContributedWord,
 topPulseItems
} from '../model.mjs';
import {buildPulseReport, pulseToHtml, pulseToMarkdown} from '../report.mjs';

const esc = escHtml;
const STAGE_PALETTE = ['#38bdf8', '#a855f7', '#34d399', '#fbbf24', '#f472b6', '#fb7185'];
const CHAOS_ANGLES = [-14, 9, -6, 13, 0, -10, 7, -4, 11];
const WAVE_EMOJIS = ['🔥', '💡', '🎯', '🚀', '👏'];
const VIZ_MODES = [
 {id: 'crossword', label: 'Korsord'},
 {id: 'packed', label: 'Vertikal/Horisontell klump'},
 {id: 'chaos', label: 'Ordkaos'},
 {id: 'constellation', label: 'Konstellation'},
 {id: 'free', label: 'Fritt läge'}
];

function playPulseTone(kind = 'pop') {
 try {
  const Ctx = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!Ctx) return;
  const ctx = new Ctx();
  const now = ctx.currentTime;
  const notes = kind === 'duel' ? [523.25, 659.25, 783.99] : kind === 'wave' ? [587.33, 880] : [440, 587.33];
  notes.forEach((freq, idx) => {
   const osc = ctx.createOscillator();
   const gain = ctx.createGain();
   osc.type = 'sine';
   osc.frequency.setValueAtTime(freq, now + idx * 0.055);
   gain.gain.setValueAtTime(0.05, now + idx * 0.055);
   gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.055 + 0.16);
   osc.connect(gain);
   gain.connect(ctx.destination);
   osc.start(now + idx * 0.055);
   osc.stop(now + idx * 0.055 + 0.18);
  });
  setTimeout(() => ctx.close().catch(() => {}), 500);
 } catch {
  // Audio blocked; ignore silently.
 }
}

export class EmergensPulse extends HTMLElement {
 constructor() {
  super();
  this.root = this.attachShadow({mode: 'open'});
  this.doc = null;
  this.me = null;
  this.rt = null;
  this.view = 'participant';
  this.localViz = 'crossword';
  this.localTheme = null;
  this.themePopOpen = false;
  this.soundOn = true;
  this.dupWarning = '';
  this.lastReactions = {};
  this.selectedWords = new Set();
  this.timerInterval = null;
  this.editingRespId = null;
  this.editingDraft = '';
  this.highlightWordKey = '';
  this.highlightTimer = null;
  this.cwPicker = null;
  this.freeAddKind = null;
  this._searchCtrl = null;
  this._searchCursor = 0;
  this.history = createHistoryStack(40);
  this.saveState = 'saved';
  this.docAccess = null;
  this.docBar = null;
  this.docBarEl = null;
  this._lastSurfaceTheme = null;
  this._barHtml = '';
  this._bodyHtml = '';
  this._footHtml = '';
  this._onFocusIn = () => markActiveClipboardTool(this);
  this._onPointerDownMark = () => markActiveClipboardTool(this);
  this._onKeyDown = e => {
   if (isEventInsideSuiteModal(e)) return;
   if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
    const composed = e.composedPath ? e.composedPath() : [];
    const active = composed[0] || this.root.activeElement;
    if (composed.includes(this) || this.root.contains(active)) {
     e.preventDefault();
     e.stopPropagation();
     this.openSearch();
    }
   } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    const composed = e.composedPath ? e.composedPath() : [];
    const active = composed[0] || this.root.activeElement;
    if (composed.includes(this) || this.root.contains(active)) {
     e.preventDefault();
     e.stopPropagation();
     this.openFinder();
    }
   } else if (e.key === 'Escape' && this.selectedWords.size && !this._searchCtrl?.isOpen()) {
    this.selectedWords = new Set();
    this.render();
   }
  };
 }

 static get observedAttributes() {
  return ['mode', 'room', 'view', 'theme', 'studio-sound', 'surface', 'frameless'];
 }

 attributeChangedCallback(name, _old, val) {
  if (name === 'view' && (val === 'participant' || val === 'screen' || val === 'duel')) this.view = val;
  if (name === 'theme' && val) this.localTheme = null;
  if (name === 'studio-sound' && (val === 'false' || val === '0')) this.soundOn = false;
  if (name === 'surface' && this.root) {
   const host = this.root.querySelector('.pulse-surface-host');
   if (host) host.innerHTML = renderSurfaceBackdrop(val || 'nebula');
  }
  if (name === 'frameless' && this.wrapEl) {
   this.wrapEl.classList.toggle('is-frameless', this.hasAttribute('frameless'));
  }
  this.render();
 }

 get server() {
  return (this.getAttribute('server') || location.origin).replace(/\/$/, '');
 }

 get roomId() {
  return this.getAttribute('room') || '';
 }

 get mode() {
  return this.getAttribute('mode') || 'full';
 }

 connectedCallback() {
  const attrView = this.getAttribute('view');
  if (this.mode === 'mobile' || attrView === 'participant') this.view = 'participant';
  else if (this.mode === 'card' && !attrView) this.view = 'screen';
  else if (attrView === 'screen' || attrView === 'duel') this.view = attrView;
  if (this.getAttribute('studio-sound') === 'false') this.soundOn = false;
  this.root.innerHTML = `<div class="pulse has-docbar" data-mode="${esc(this.mode)}">
 <div class="pulse-backdrop" aria-hidden="true"><div class="pulse-orb a"></div><div class="pulse-orb b"></div></div>
 <div class="pulse-surface-host">${this.getAttribute('surface') ? renderSurfaceBackdrop(this.getAttribute('surface')) : renderThemeBackdrop(this.localTheme || this.getAttribute('theme') || 'space')}</div>
 <div class="suite-watermark" aria-hidden="true" hidden></div>
 <div class="pulse-floats" aria-hidden="true"></div>
 <div class="suite-docbar"></div>
 <header class="pulse-bar"></header>
 <main class="pulse-body"></main>
 <svg class="pulse-waveform" viewBox="0 0 800 60" preserveAspectRatio="none" aria-hidden="true">
  <path d="M0,35 Q100,10 200,35 T400,35 T600,35 T800,35" fill="none" stroke="url(#pulseWaveGrad)" stroke-width="2.5"/>
  <defs><linearGradient id="pulseWaveGrad" x1="0" x2="1"><stop offset="0%" stop-color="#38bdf8"/><stop offset="50%" stop-color="#a855f7"/><stop offset="100%" stop-color="#34d399"/></linearGradient></defs>
 </svg>
 <footer class="pulse-foot"></footer>
 <div class="p-bulk-wrap" hidden></div>
 <div class="pulse-layer"></div>
</div>`;
  this.wrapEl = this.root.querySelector('.pulse');
  attachToolStyles(this.root, {
   hrefs: [new URL('../../suite/suite.css', import.meta.url).href, new URL('./pulse.css', import.meta.url).href],
   revealEl: this.wrapEl
  });
  this.layerEl = this.root.querySelector('.pulse-layer');
  this.bulkEl = this.root.querySelector('.p-bulk-wrap');
  this.wmEl = this.root.querySelector('.suite-watermark');
  this.floatsEl = this.root.querySelector('.pulse-floats');
  this.docBarEl = this.root.querySelector('.suite-docbar');
  this.barEl = this.root.querySelector('.pulse-bar');
  this.docBar = createDocumentBarController({
   mountEl: this.docBarEl,
   popoverHostEl: this.root,
   tool: 'pulse',
   getRoomId: () => this.roomId,
   getServer: () => this.server,
   getAdminKey: () => this.getAttribute('admin-key') || localStorage.getItem(`emergens.board.admin.${this.roomId}`) || '',
   getTicket: () => this.getAttribute('ticket') || '',
   getTitle: () => this.doc?.title || 'Concept | Pulse',
   getAccess: () => this.docAccess,
   getSaveState: () => this.saveState || 'saved',
   getShareUrl: () => this.getAttribute('share-url') || '',
   isAdmin: () => this.me?.role === 'admin',
   onRename: title => {
    if (title && title !== this.doc?.title) void this.op({type: 'pulse.title', title});
   },
   onExport: () => this.openPulseReport(),
   onAccessChanged: access => {
    this.docAccess = access;
    this.docBar?.sync();
   },
   onToast: msg => this.spawnFloat(msg)
  });
  this.bodyEl = this.root.querySelector('.pulse-body');
  this.footEl = this.root.querySelector('.pulse-foot');
  this.wrapEl.addEventListener('dblclick', e => e.stopPropagation());
  this.wrapEl.addEventListener('keydown', e => {
   if (this.mode === 'card' || e.target?.closest?.('input, textarea, select')) {
    e.stopPropagation();
   }
  });
  this._searchCtrl = createSuiteSearchController({
   mountEl: this.root,
   placeholder: 'Sök ord, bidrag och personer…',
   types: [
    {id: 'all', label: 'Alla'},
    {id: 'word', label: 'Ord'}
   ],
   getPeople: () => this.getSearchPeople(),
   onChange: () => {
    this._searchCursor = 0;
    this.applySearchState();
   },
   onStepMatch: idx => this.focusSearchMatch(idx),
   onClose: () => this.applySearchState()
  });
  this._onCommandCollect = e => this.handleCommandCollect(e);
  this.addEventListener(COMMAND_COLLECT_EVENT, this._onCommandCollect);
  this.addEventListener('focusin', this._onFocusIn);
  this.root.addEventListener('focusin', this._onFocusIn);
  this.wrapEl.addEventListener('pointerdown', this._onPointerDownMark);
  this._detachTextFormat = attachUniversalTextFormatShortcuts(this.root, {shouldIgnore: isEventInsideSuiteModal});
  globalThis.addEventListener('keydown', this._onKeyDown, true);
  this._unbindHistory = bindHistoryShortcuts(this.wrapEl, {
   onUndo: () => this.undo(),
   onRedo: () => this.redo(),
   onSave: () => this.saveNow()
  });

  if (!this.root.querySelector('[aria-live]')) {
   const sr = document.createElement('div');
   sr.setAttribute('aria-live', 'polite');
   sr.setAttribute('role', 'status');
   sr.style.cssText = 'position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0;';
   this.root.appendChild(sr);
  }

  this.timerInterval = globalThis.setInterval(() => {
   const timerEl = this.barEl?.querySelector('.suite-timer');
   if (timerEl && this.doc?.timer?.endsAt) {
    const left = this.doc.timer.endsAt - Date.now();
    timerEl.textContent = left > 0 ? `⏱ ${formatTimerMs(left)}` : '⏱ Klar!';
   }
  }, 1000);

  if (this.roomId && !this.rt) this.connect();
 }

 disconnectedCallback() {
  clearActiveClipboardTool(this);
  this._unbindHistory?.();
  this._unbindHistory = null;
  globalThis.removeEventListener('keydown', this._onKeyDown, true);
  this.removeEventListener(COMMAND_COLLECT_EVENT, this._onCommandCollect);
  this.removeEventListener('focusin', this._onFocusIn);
  this.root?.removeEventListener?.('focusin', this._onFocusIn);
  this.wrapEl?.removeEventListener?.('pointerdown', this._onPointerDownMark);
  this._detachTextFormat?.();
  this._detachTextFormat = null;
  this.docBar?.destroy?.();
  this.docBar = null;
  this.rt?.close();
  this.rt = null;
  if (this.timerInterval) globalThis.clearInterval(this.timerInterval);
 }

 openSearch() {
  this._searchCtrl?.open();
 }

 openFinder() {
  if (!this.root || !this.doc) return;
  openMagicFinder({
   mountEl: this.root,
   targetTool: 'pulse',
   apiBase: resolveToolApiBase(this.server, this.getAttribute('api-base')),
   getSourceDocs: () => {
    const docs = [{tool: 'pulse', roomId: this.roomId, title: this.doc.title, doc: this.doc}];
    this.dispatchEvent(new CustomEvent('studio-query-sources', {bubbles: true, composed: true, detail: {docs}}));
    return docs;
   },
   onInsert: async prepared => {
    const ops = transferItemsToTargetOps('pulse', prepared, {targetDoc: this.doc});
    for (const op of ops) await this.op(op);
   }
  });
 }

 handleCommandCollect(e) {
  const collector = e.detail;
  if (!collector || !this.doc) return;
  collector.setCapability('openQr', () => this.openPulseQrModal());
  collector.addLiveAction({
   id: 'pulse-qr',
   title: 'Deltagar-QR (Svara-läge)',
   subtitle: 'Öppna QR-kod som tar deltagare direkt till Svara',
   icon: '📱',
   aliases: ['qr', 'svara', 'participant'],
   run: () => this.openPulseQrModal()
  });
  if (this.me?.role === 'admin') {
   const visible = Boolean(this.doc.resultsVisible);
   collector.addLiveAction({
    id: 'pulse-results',
    title: visible ? 'Dölj resultat för deltagare' : 'Visa resultat live för deltagare',
    subtitle: 'Styr om deltagare ser live-resultat i Svara-läget',
    icon: visible ? '👁' : '🙈',
    badge: visible ? 'Synlig' : 'Dold',
    active: visible,
    aliases: ['resultat', 'results'],
    run: () => void this.op({type: 'results.toggle'})
   });
  }
  collector.addMoveAction({
   id: 'pulse-to-board-convert',
   title: 'Konvertera Puls till Board',
   subtitle: 'Skapa komplett Board av ordmoln & omröstningar',
   icon: '🧩',
   aliases: ['board', 'konvertera', 'convert'],
   run: () => this.convertToBoard()
  });
  for (const t of [
   {tool: 'whiteboard', label: 'Skicka ord till Board', aliases: ['board', 'whiteboard']},
   {tool: 'notes', label: 'Skicka ord till Notes', aliases: ['notes']},
   {tool: 'mindmap', label: 'Skicka ord till Mind', aliases: ['mind', 'mindmap']},
   {tool: 'deck', label: 'Skicka ord till Deck', aliases: ['deck', 'slides']}
  ]) {
   collector.addMoveAction({
    id: `pulse-send:${t.tool}`,
    title: t.label,
    subtitle: this.doc.title || 'Pulse',
    icon: '↗',
    aliases: t.aliases,
    run: () => this.sendToTarget(t.tool, 'copy')
   });
  }
 }

 getSearchPeople() {
  const map = new Map();
  for (const r of this.doc?.responses || []) {
   if (r.userName) map.set(r.userId || r.userName, r.userName);
  }
  return [...map.entries()].map(([id, name]) => ({id, name}));
 }

 applySearchState() {
  if (!this.wrapEl || !this._searchCtrl || !this.doc) return;
  const active = this._searchCtrl.isActive();
  const f = this._searchCtrl.getState();
  this.wrapEl.dataset.searchActive = active ? 'on' : 'off';
  this.wrapEl.dataset.searchMode = f.mode || 'dim';
  const qId = this.doc.activeQuestionId;
  const qResps = (this.doc.responses ?? []).filter(r => r.questionId === qId);
  const els = [...(this.bodyEl?.querySelectorAll('[data-word-key]') ?? [])];
  const matched = [];
  for (const el of els) {
   const key = el.dataset.wordKey;
   el.classList.toggle('p-multi-selected', this.selectedWords.has(key));
   const matchingResps = qResps.filter(
    r =>
     String(r.value || '')
      .trim()
      .toLowerCase() === key
   );
   const contribs = matchingResps.map(r => r.userId || r.userName).filter(Boolean);
   const ok = !active || matchesSearchFilter({searchText: el.dataset.wordLabel || el.textContent || key, type: 'word', contributors: contribs}, f);
   el.dataset.searchMatch = ok ? 'true' : 'false';
   delete el.dataset.searchCurrent;
   if (ok) matched.push(el);
  }
  this._searchCtrl.setStats(active ? matched.length : 0, els.length, this._searchCursor);
  if (active && matched.length) {
   const cur = matched[Math.min(this._searchCursor, matched.length - 1)];
   cur.dataset.searchCurrent = 'true';
  }
 }

 focusSearchMatch(idx) {
  this._searchCursor = idx;
  this.applySearchState();
  this.bodyEl?.querySelector('[data-search-current="true"]')?.scrollIntoView?.({behavior: 'smooth', block: 'center'});
 }

 renderBulkBar() {
  if (!this.bulkEl) return;
  const words = [...this.selectedWords];
  if (words.length < 2) {
   this.bulkEl.hidden = true;
   this.bulkEl.innerHTML = '';
   return;
  }
  const isAdmin = this.me?.role === 'admin';
  const actions = [
   {id: 'to-board', label: '-> Board', title: 'Skicka markerade ord till Board'},
   ...(isAdmin ? [{id: 'delete', label: 'Ta bort', danger: true, title: 'Ta bort markerade ord'}] : [])
  ];
  this.bulkEl.hidden = false;
  this.bulkEl.innerHTML = `<div class="suite-bulk-bar">${renderBulkBarHtml({
   count: words.length,
   unitLabel: 'ord markerade',
   palette: getThemePaletteHexes(this.localTheme || this.doc?.theme || this.getAttribute('theme') || 'space'),
   actions
  })}</div>`;
  this.bulkEl.onclick = e => {
   e.stopPropagation();
   const color = e.target.closest('[data-bulk-color]')?.dataset.bulkColor;
   if (color) {
    this.op({type: 'word.color', words, color});
    return;
   }
   const act = e.target.closest('[data-bulk-act]')?.dataset.bulkAct;
   if (!act) return;
   if (act === 'clear') {
    this.selectedWords = new Set();
    this.render();
   } else if (act === 'to-board') {
    const items = words.map(w => ({kind: 'note', title: w, text: w, sourceTool: 'pulse', sourceRoomId: this.roomId}));
    this.dispatchEvent(
     new CustomEvent('studio-transfer', {
      bubbles: true,
      composed: true,
      detail: {sourceTool: 'pulse', sourceRoomId: this.roomId, sourceTitle: this.doc?.title || 'Pulse', targetTool: 'whiteboard', mode: 'copy', items}
     })
    );
   } else if (act === 'delete' && isAdmin) {
    const qId = this.doc?.activeQuestionId;
    const toDel = (this.doc?.responses ?? []).filter(
     r =>
      r.questionId === qId &&
      this.selectedWords.has(
       String(r.value || '')
        .trim()
        .toLowerCase()
      )
    );
    this.selectedWords = new Set();
    for (const r of toDel) this.op({type: 'response.delete', id: r.id});
    this.render();
   }
  };
 }

 setState(doc, me = {id: 'local', name: 'Facilitator', role: 'admin'}) {
  this.doc = doc;
  this.me = me;
  this.render();
 }

 spawnFloat(text) {
  if (!this.floatsEl) return;
  const node = document.createElement('span');
  node.className = 'pulse-float';
  node.textContent = text;
  node.style.left = `${14 + Math.round(Math.random() * 72)}%`;
  this.floatsEl.append(node);
  setTimeout(() => node.remove(), 1400);
 }

 async connect() {
  const wsBase = this.server.replace(/^http/, 'ws');
  const ticket = this.getAttribute('ticket') || undefined;
  const adminKey = this.getAttribute('admin-key') || localStorage.getItem(`emergens.board.admin.${this.roomId}`) || undefined;
  const name = this.getAttribute('name') || localStorage.getItem('emergens.board.name') || 'Deltagare';
  const rt = connectRealtime({
   url: `${wsBase}/ws`,
   room: this.roomId,
   hello: {ticket, adminKey, name},
   reducer: {apply: (doc, op, me) => applyPulseOp(doc, op, me), patch: applyPulsePatch}
  });
  this.rt = rt;
  bindRemoteBatchUndo(rt, this.history, {
   onBatch: info => {
    if (info?.label) this.spawnFloat(`✓ ${info.label}`);
   }
  });
  rt.on('welcome', (msg, initialDoc) => {
   this.me = msg?.me ?? rt.me;
   this.docAccess = msg?.meta?.access ?? this.docAccess;
   this.doc = initialDoc ?? msg?.doc ?? this.doc;
   this.lastReactions = {...(this.doc?.reactions ?? {})};
   this.render();
  });
  rt.on('doc', doc => {
   const nextR = doc?.reactions ?? {};
   for (const em of WAVE_EMOJIS) {
    if ((Number(nextR[em]) || 0) > (Number(this.lastReactions[em]) || 0)) this.spawnFloat(em);
   }
   this.lastReactions = {...nextR};
   this.doc = doc;
   this.render();
   this.dispatchEvent(new CustomEvent('studio-activity', {bubbles: true, composed: true, detail: {source: 'pulse', room: this.roomId}}));
   this.dispatchEvent(new CustomEvent('studio-source-updated', {bubbles: true, composed: true, detail: {tool: 'pulse', roomId: this.roomId, doc: this.doc}}));
  });
  rt.on('signal', (kind, data) => {
   if (kind === 'access-changed' && data?.access) {
    this.docAccess = data.access;
    this.docBar?.sync();
   }
  });
  rt.on('saveState', st => {
   this.saveState = st || 'saved';
   this.updateSaveUi();
  });
 }

 updateSaveUi() {
  this.docBar?.sync();
  if (this.doc) syncIdleFooter(this.footEl, this, 'pulse', {inlineSlot: true});
  const btn = this.barEl?.querySelector('[data-pact="save"]');
  if (!btn) return;
  const ui = describeSaveState(this.saveState);
  btn.dataset.saveState = this.saveState || 'saved';
  btn.title = ui.title;
  const span = btn.querySelector('span');
  if (span) span.textContent = ui.label;
 }

 async saveNow() {
  if (!this.rt) {
   this.saveState = 'saved';
   this.updateSaveUi();
   this.spawnFloat('Sparat!');
   return true;
  }
  if (typeof this.rt.flushNow === 'function') {
   this.saveState = 'saving';
   this.updateSaveUi();
   try {
    await this.rt.flushNow();
    this.saveState = 'saved';
    this.updateSaveUi();
    this.spawnFloat('Sparat!');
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

 buildUndoEntry(operation) {
  if (!this.doc || !operation?.type) return null;
  const run = o => this.op(o, {skipHistory: true});
  if (operation.type === 'response.update' && operation.id) {
   const prev = (this.doc.responses ?? []).find(r => r.id === operation.id);
   if (!prev) return null;
   return {undo: () => run({type: 'response.update', id: operation.id, value: prev.value}), redo: () => run(operation)};
  }
  if (operation.type === 'word.color' && Array.isArray(operation.words)) {
   const prevColors = {...(this.doc.wordColors ?? {})};
   return {
    undo: async () => {
     for (const w of operation.words) {
      const k = String(w).toLowerCase();
      await run({type: 'word.color', words: [w], color: prevColors[k] ?? null});
     }
     return true;
    },
    redo: () => run(operation)
   };
  }
  if (operation.type === 'layout.set' && operation.vizMode) {
   const prevViz = this.doc.vizMode || 'crossword';
   return {undo: () => run({type: 'layout.set', vizMode: prevViz}), redo: () => run(operation)};
  }
  if (operation.type === 'preview.set' && operation.mode) {
   const prevMode = this.doc.answerPreview || 'all';
   return {undo: () => run({type: 'preview.set', mode: prevMode}), redo: () => run(operation)};
  }
  if (operation.type === 'votes.limit.set' && Number.isFinite(operation.maxVotesPerWord)) {
   const prevLimit = Number.isFinite(this.doc.maxVotesPerWord) ? this.doc.maxVotesPerWord : 1;
   return {undo: () => run({type: 'votes.limit.set', maxVotesPerWord: prevLimit}), redo: () => run(operation)};
  }
  return null;
 }

 async undo() {
  if (!this.history.canUndo()) return false;
  return this.history.undo();
 }

 async redo() {
  if (!this.history.canRedo()) return false;
  return this.history.redo();
 }

 async op(operation, {skipHistory = false} = {}) {
  const undoEntry = skipHistory ? null : this.buildUndoEntry(operation);
  this.dispatchEvent(new CustomEvent('studio-activity', {bubbles: true, composed: true, detail: {source: 'pulse', room: this.roomId, op: operation?.type}}));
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
  const res = applyPulseOp(this.doc, operation, this.me);
  if (res.ok) {
   this.doc = res.state;
   if (undoEntry) this.history.push(undoEntry);
   this.render();
   this.dispatchEvent(new CustomEvent('studio-source-updated', {bubbles: true, composed: true, detail: {tool: 'pulse', roomId: this.roomId, doc: this.doc}}));
  }
  return res;
 }

 highlightMatchingWord(wordKey) {
  const cleanKey = String(wordKey || '')
   .trim()
   .replace(/\s+/g, ' ')
   .toLowerCase();
  if (!cleanKey) return;
  this.highlightWordKey = cleanKey;
  if (this.highlightTimer) globalThis.clearTimeout(this.highlightTimer);
  this.highlightTimer = globalThis.setTimeout(() => {
   if (this.highlightWordKey === cleanKey) {
    this.highlightWordKey = '';
    this.bodyEl?.querySelectorAll('.is-dup-match').forEach(el => el.classList.remove('is-dup-match'));
   }
  }, 1800);
  this.syncWordHighlights(cleanKey);
  const tag = this.bodyEl?.querySelector(`.p-word-tag[data-word-key="${CSS.escape(cleanKey)}"]`);
  if (tag && typeof tag.scrollIntoView === 'function') {
   tag.scrollIntoView({block: 'nearest', behavior: 'smooth'});
  }
 }

 syncWordHighlights(activeKey) {
  if (!this.bodyEl) return;
  const target = String(activeKey || '')
   .trim()
   .replace(/\s+/g, ' ')
   .toLowerCase();
  this.bodyEl.querySelectorAll('[data-word-key]').forEach(el => {
   el.classList.toggle('is-dup-match', Boolean(target) && el.dataset.wordKey === target);
  });
 }

 sendToTarget(targetTool, mode = 'copy', singleWord = '') {
  if (!this.doc) return;
  const items = singleWord
   ? [{text: singleWord, kind: 'note', color: this.doc?.wordColors?.[singleWord.toLowerCase()] || '#facc15', title: singleWord}]
   : docToTransferItems('pulse', this.doc);
  if (!items.length) return;
  this.dispatchEvent(
   new CustomEvent('studio-transfer', {
    bubbles: true,
    composed: true,
    detail: {
     sourceTool: 'pulse',
     sourceRoomId: this.roomId,
     sourceTitle: this.doc.title || 'Pulse',
     targetTool,
     mode,
     items
    }
   })
  );
  this.spawnFloat(`Skickat till ${targetTool}`);
 }

 openPulseContextMenu(x, y, word = '') {
  const q = this.doc?.questions?.[this.doc?.activeQuestionId];
  const myVotes = word && q ? getUserWordVoteCount(this.doc, q.id, word, this.me?.id) : 0;
  const items = [];
  if (word && q) {
   items.push({
    label: `+1 Rösta på ”${word}”`,
    onSelect: () => this.tryEchoWord(q.id, word)
   });
   if (myVotes > 0) {
    items.push({
     label: `−1 Ta bort röst (${myVotes})`,
     onSelect: () => this.op({type: 'word.echo', questionId: q.id, word, delta: -1})
    });
   }
   items.push({divider: true});
  }
  const labelPrefix = word ? `Skicka ”${word}” till` : 'Skicka hela Pulsen till';
  items.push({header: labelPrefix});
  items.push({label: 'Board (kopia)', onSelect: () => this.sendToTarget('whiteboard', 'copy', word)});
  if (!word) {
   items.push({label: 'Board (live-länk)', hint: 'live', onSelect: () => this.sendToTarget('whiteboard', 'live')});
  }
  items.push({label: 'Anteckningar', onSelect: () => this.sendToTarget('notes', 'copy', word)});
  items.push({label: 'Mindmap', onSelect: () => this.sendToTarget('mindmap', 'copy', word)});
  items.push({label: 'Deck', onSelect: () => this.sendToTarget('deck', 'copy', word)});
  openContextMenu(this.root, {x, y, title: word ? `Ord: ${word}` : 'Pulse · Skicka', items});
 }

 async tryEchoWord(questionId, word, delta = 1) {
  const res = await this.op({type: 'word.echo', questionId, word, delta});
  if (res && res.ok === false) {
   const maxV = Number.isFinite(this.doc?.maxVotesPerWord) ? this.doc.maxVotesPerWord : 1;
   this.dupWarning = maxV > 0 ? `Max ${maxV} röst${maxV === 1 ? '' : 'er'} per ord på ”${word}”.` : res.error || 'Kunde inte rösta.';
   this.highlightMatchingWord(String(word).toLowerCase());
   const msgEl = this.bodyEl?.querySelector('[data-dup-msg]');
   if (msgEl) {
    msgEl.textContent = this.dupWarning;
    msgEl.hidden = false;
   }
   return res;
  }
  if (delta > 0) {
   this.spawnFloat(`+1 ${word}`);
   if (this.soundOn) playPulseTone('wave');
  } else {
   this.spawnFloat(`−1 ${word}`);
  }
  return res;
 }

 openPulseModal(title, html) {
  if (!this.layerEl) return {close: () => {}};
  this.layerEl.innerHTML = `<div class="p-backdrop"><div class="p-modal" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="p-modal-head"><h3>${esc(title)}</h3><button type="button" class="p-btn" data-pm-close aria-label="Stäng">✕</button></div><div class="p-modal-body">${html}</div></div></div>`;
  const bd = this.layerEl.firstElementChild;
  const onEsc = e => {
   if (e.key === 'Escape') {
    e.stopPropagation();
    close();
   }
  };
  const close = () => {
   globalThis.removeEventListener('keydown', onEsc, true);
   this.layerEl.innerHTML = '';
  };
  bd.addEventListener('click', e => {
   if (e.target === bd || e.target.closest('[data-pm-close]')) close();
  });
  globalThis.addEventListener('keydown', onEsc, true);
  return {el: bd.querySelector('.p-modal'), close};
 }

 openPulseReport() {
  if (!this.doc) return;
  const rep = buildPulseReport(this.doc);
  const md = pulseToMarkdown(rep);
  const html = pulseToHtml(rep);
  const {el} = this.openPulseModal(
   'Rapport & Export',
   `<div class="pulse-seg" style="margin-bottom:10px"><button type="button" class="on" data-rfmt="html">HTML</button><button type="button" data-rfmt="md">Markdown</button></div>
<div class="p-rep-stage"><iframe class="p-rep-frame" sandbox="" title="HTML-rapport"></iframe></div>
<div style="display:flex;gap:8px;margin-top:10px"><button type="button" class="p-btn primary" data-rdl>Ladda ner</button><button type="button" class="p-btn" data-rcopy>Kopiera Markdown</button></div>`
  );
  let fmt = 'html';
  const stage = el.querySelector('.p-rep-stage');
  const draw = () => {
   el.querySelectorAll('[data-rfmt]').forEach(b => b.classList.toggle('on', b.dataset.rfmt === fmt));
   if (fmt === 'html') {
    const fr = document.createElement('iframe');
    fr.className = 'p-rep-frame';
    fr.setAttribute('sandbox', '');
    fr.srcdoc = html;
    stage.replaceChildren(fr);
   } else {
    const pre = document.createElement('pre');
    pre.className = 'p-rep-pre';
    pre.textContent = md;
    stage.replaceChildren(pre);
   }
  };
  draw();
  el.addEventListener('click', async e => {
   const rf = e.target.closest('[data-rfmt]')?.dataset.rfmt;
   if (rf) {
    fmt = rf;
    draw();
   }
   if (e.target.closest('[data-rcopy]')) {
    await globalThis.navigator?.clipboard?.writeText(md);
    this.spawnFloat('Kopierad!');
   }
   if (e.target.closest('[data-rdl]')) {
    const blob = new Blob([fmt === 'html' ? html : md], {type: fmt === 'html' ? 'text/html' : 'text/markdown'});
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `pulse-rapport.${fmt}`;
    a.click();
   }
  });
 }

 openPulseFacilitator() {
  if (!this.doc) return;
  const wm = this.doc.watermark ?? {preset: 'none', text: '', style: 'center', opacity: 0.08};
  const {el, close} = this.openPulseModal(
   `Facilitera · ${toolFullName('pulse')}`,
   `<div class="p-fac-sec">
 <h4>Vattenmärke</h4>
 <div class="p-fac-grid">
  <select name="wmPreset" class="p-btn">
   <option value="none"${wm.preset === 'none' ? ' selected' : ''}>Inget</option>
   <option value="consid"${wm.preset === 'consid' ? ' selected' : ''}>Consid-logotyp</option>
  </select>
  <input name="wmText" type="text" placeholder="Valfri text…" value="${esc(wm.text || '')}" class="p-btn">
 </div>
 <div style="display:flex;gap:8px;margin-top:8px">
  <button type="button" class="p-btn primary" data-fa="wm-save">Spara vattenmärke</button>
  <button type="button" class="p-btn" data-fa="wm-clear">Ta bort</button>
 </div>
</div>
 <div class="p-fac-sec">
  <h4>Röster per ord</h4>
  <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">
   ${[
    {v: 1, label: '1 röst'},
    {v: 2, label: '2 röster'},
    {v: 3, label: '3 röster'},
    {v: 5, label: '5 röster'},
    {v: 0, label: 'Obegränsat'}
   ]
    .map(opt => {
     const cur = Number.isFinite(this.doc?.maxVotesPerWord) ? this.doc.maxVotesPerWord : 1;
     return `<button type="button" class="p-btn${cur === opt.v ? ' primary' : ''}" data-fa="limit-${opt.v}">${opt.label}</button>`;
    })
    .join('')}
  </div>
 </div>
<div class="p-fac-sec">
 <h4>Timer &amp; Synlighet</h4>
 <div style="display:flex;gap:8px;flex-wrap:wrap">
  <button type="button" class="p-btn" data-fa="t1">⏱ 1 min</button>
  <button type="button" class="p-btn" data-fa="t3">⏱ 3 min</button>
  <button type="button" class="p-btn" data-fa="t5">⏱ 5 min</button>
  ${this.doc.timer ? `<button type="button" class="p-btn" data-fa="tstop">Stoppa timer</button>` : ''}
  <button type="button" class="p-btn" data-fa="vis">${this.doc.resultsVisible ? 'Dölj resultat' : 'Visa resultat'}</button>
 </div>
</div>
<div class="p-fac-sec">
 <h4>Förhandsvisning av Scen i ”Svara”-läget</h4>
 <div style="display:flex;gap:6px;flex-wrap:wrap">
  <button type="button" class="p-btn ${(this.doc.answerPreview || 'all') === 'all' ? 'primary' : ''}" data-fa="pv-all">Visa allas ord</button>
  <button type="button" class="p-btn ${this.doc.answerPreview === 'mine' ? 'primary' : ''}" data-fa="pv-mine">Visa bara egna ord</button>
  <button type="button" class="p-btn ${this.doc.answerPreview === 'off' ? 'primary' : ''}" data-fa="pv-off">Stäng av förhandsvisning</button>
 </div>
</div>`
  );
  el.addEventListener('click', async e => {
   const fa = e.target.closest('[data-fa]')?.dataset.fa;
   if (!fa) return;
   if (fa.startsWith('limit-')) {
    const limit = Number(fa.slice(6));
    await this.op({type: 'votes.limit.set', maxVotesPerWord: limit});
    close();
    this.openPulseFacilitator();
    return;
   }
   if (fa === 'wm-save') {
    const preset = el.querySelector('[name=wmPreset]').value;
    const text = el.querySelector('[name=wmText]').value.trim();
    const hasAny = preset === 'consid' || Boolean(text);
    await this.op({type: 'watermark.set', watermark: hasAny ? {preset, text, style: 'center', opacity: 0.08} : null});
    close();
   }
   if (fa === 'wm-clear') {
    await this.op({type: 'watermark.set', watermark: null});
    close();
   }
   if (fa === 't1') {
    await this.op({type: 'timer.start', seconds: 60});
    close();
   }
   if (fa === 't3') {
    await this.op({type: 'timer.start', seconds: 180});
    close();
   }
   if (fa === 't5') {
    await this.op({type: 'timer.start', seconds: 300});
    close();
   }
   if (fa === 'tstop') {
    await this.op({type: 'timer.stop'});
    close();
   }
   if (fa === 'vis') {
    await this.op({type: 'results.toggle'});
    close();
   }
   if (fa === 'pv-all' || fa === 'pv-mine' || fa === 'pv-off') {
    await this.op({type: 'preview.set', mode: fa.slice(3)});
    close();
   }
  });
 }

 openPulseQrModal() {
  const {joinUrl: baseUrl, code} = resolveShareInfo({
   roomId: this.roomId,
   tool: 'pulse',
   server: this.server,
   shareUrl: this.getAttribute('share-url') || '',
   code: this.getAttribute('room-code') || ''
  });
  const joinUrl = baseUrl.includes('view=') ? baseUrl : `${baseUrl}${baseUrl.includes('?') ? '&' : '?'}view=participant`;
  openShareQrModal(this.layerEl, {
   title: `Dela & QR · ${toolFullName('pulse')}`,
   joinUrl,
   code,
   extraHtml:
    '<p style="margin:0 0 8px;color:var(--stage-muted);font-size:12.5px">Skanna QR-koden eller skicka länken så hamnar deltagarna direkt i <strong>Svara</strong>-läget.</p>',
   onCopied: () => this.spawnFloat('Länk kopierad!')
  });
 }

 exportTop5() {
  if (!this.doc) return;
  const items = topPulseItems(this.doc, 5);
  this.dispatchEvent(new CustomEvent('tool-export-items', {bubbles: true, composed: true, detail: {source: 'pulse', title: this.doc.title, items}}));
 }

 convertToBoard() {
  if (!this.doc) return;
  const boardState = pulseToBoardState(this.doc, {actor: this.me || {id: 'sys', name: 'Studio'}});
  if (this.onConvertToBoard) {
   this.onConvertToBoard(boardState);
   return;
  }
  this.dispatchEvent(new CustomEvent('tool-convert-board', {bubbles: true, composed: true, detail: {source: 'pulse', state: boardState}}));
 }

 duelCandidates(q) {
  if (!q) return null;
  if (q.kind === 'wordcloud') {
   const words = computeWordFrequencies(this.doc.responses, q.id);
   if (words.length < 2) return null;
   return [
    {id: 'a', label: words[0].word, meta: `${words[0].count} röster`},
    {id: 'b', label: words[1].word, meta: `${words[1].count} röster`}
   ];
  }
  if (q.kind === 'choice') {
   const stats = computeChoiceStats(q, this.doc.responses);
   if (stats.length < 2) return null;
   return [
    {id: 'a', label: stats[0].label, meta: `${stats[0].count} röster (${stats[0].pct}%)`},
    {id: 'b', label: stats[1].label, meta: `${stats[1].count} röster (${stats[1].pct}%)`}
   ];
  }
  return null;
 }

 wordColor(word, idx) {
  const custom = this.doc?.wordColors?.[String(word).toLowerCase()];
  const pal = getThemePaletteHexes(this.localTheme || this.getAttribute('theme') || 'space');
  return custom || pal[idx % pal.length];
 }

 renderWordStage(words, vizMode, compact) {
  if (!words.length && vizMode !== 'free') {
   return '<div class="pulse-stage"><button type="button" class="pulse-empty-cta" data-goto-answer>Väntar på ord… Klicka här för att börja svara →</button></div>';
  }
  if (vizMode === 'crossword') {
   const cw = buildCrosswordLayout(words);
   const cols = cw.bounds.maxX - cw.bounds.minX + 1;
   const rows = cw.bounds.maxY - cw.bounds.minY + 1;
   const cellMap = new Map(cw.cells.map(c => [`${c.x},${c.y}`, c]));
   let cellsHtml = '';
   for (let y = cw.bounds.minY; y <= cw.bounds.maxY; y++) {
    for (let x = cw.bounds.minX; x <= cw.bounds.maxX; x++) {
     const c = cellMap.get(`${x},${y}`);
     if (!c) {
      cellsHtml += '<span></span>';
     } else {
      const uniqueWords = [];
      const seenIdx = new Set();
      for (const wIdx of c.wordIndices || []) {
       if (seenIdx.has(wIdx)) continue;
       seenIdx.add(wIdx);
       const pw = cw.placed.find(p => p.idx === wIdx);
       if (pw) uniqueWords.push(pw);
      }
      const firstWord = uniqueWords[0];
      const col = this.doc?.wordColors?.[firstWord?.word?.toLowerCase()];
      const style = col && !c.isAnchor ? ` style="border-color:${esc(col)};color:${esc(col)}"` : '';
      const keys = uniqueWords.map(w => w.word.toLowerCase());
      const isMatch = Boolean(this.highlightWordKey) && keys.includes(this.highlightWordKey);
      const isMulti = uniqueWords.length > 1;
      const cwAttr = isMulti
       ? ` data-cw-words="${esc(JSON.stringify(uniqueWords.map(w => ({word: w.word, count: w.count, dir: w.dir === 'v' ? '↓' : '→'}))))}"`
       : ` data-echo="${esc(firstWord?.word || '')}"`;
      const wordKeyAttr = firstWord ? ` data-word-key="${esc(firstWord.word.toLowerCase())}"` : '';
      const title = isMulti ? `Korsning: klicka för att välja (${uniqueWords.map(w => w.word).join(' / ')})` : `Klicka för +1 Eko: ${firstWord?.word || ''}`;
      cellsHtml += `<button type="button" class="cw-cell${c.isAnchor ? ' anchor' : ''}${isMulti ? ' is-intersection' : ''}${isMatch ? ' is-dup-match' : ''}"${style}${cwAttr}${wordKeyAttr} title="${esc(title)}">${esc(c.ch)}</button>`;
     }
    }
   }
   const legend = cw.placed
    .slice(0, 10)
    .map(p => {
     const key = p.word.toLowerCase();
     return `<button type="button" class="${this.highlightWordKey === key ? 'is-dup-match' : ''}" data-word-key="${esc(key)}" data-echo="${esc(p.word)}" title="Klicka för +1">${esc(p.word)} (${p.count})</button>`;
    })
    .join('');
   return `<div class="pulse-stage"><div class="viz-crossword-wrap"><div class="viz-crossword" style="grid-template-columns:repeat(${cols},32px);grid-template-rows:repeat(${rows},32px)">${cellsHtml}</div><div class="cw-legend">${legend}</div></div></div>`;
  }
  if (vizMode === 'packed') {
   const poster = buildPackedPosterLayout(words, compact);
   const itemsHtml = poster.items
    .map((it, i) => {
     const key = it.word.toLowerCase();
     return `<button type="button" class="packed-word${it.vertical ? ' vertical' : ''}${this.highlightWordKey === key ? ' is-dup-match' : ''}" data-word-key="${esc(key)}" data-echo="${esc(it.word)}" style="left:${it.x}px;top:${it.y}px;width:${it.w}px;height:${it.h}px;font-size:${it.fontSize}px;--wc:${this.wordColor(it.word, i)};animation-delay:${Math.min(i * 30, 360)}ms" title="Klicka för +1 Eko (${it.count} st)">${esc(it.word)}</button>`;
    })
    .join('');
   return `<div class="pulse-stage" style="overflow:auto"><div class="viz-packed" style="width:${poster.width}px;height:${poster.height}px">${itemsHtml}</div></div>`;
  }
  if (vizMode === 'constellation') {
   const cLayout = buildConstellationLayout(words, compact);
   const center = cLayout.items[0];
   const lines = cLayout.items
    .slice(1)
    .map((p, i) => `<line class="const-line" x1="${center.x}" y1="${center.y}" x2="${p.x}" y2="${p.y}" style="animation-delay:${-i * 0.4}s"/>`)
    .join('');
   const nodes = cLayout.items
    .map((p, i) => {
     const col = this.wordColor(p.word, i);
     const key = p.word.toLowerCase();
     return `<button type="button" class="const-node${this.highlightWordKey === key ? ' is-dup-match' : ''}" data-word-key="${esc(key)}" data-echo="${esc(p.word)}" style="left:${p.x}px;top:${p.y}px;font-size:${p.fontSize}px;--wc:${col}" title="Gyllene vinkel-spiral (137,5°) · Klicka för +1 Eko">${esc(p.word)} <small style="opacity:.7">${p.count}</small></button>`;
    })
    .join('');
   return `<div class="pulse-stage"><div class="viz-constellation" style="width:${cLayout.width}px;height:${cLayout.height}px"><svg viewBox="0 0 ${cLayout.width} ${cLayout.height}" width="${cLayout.width}" height="${cLayout.height}" aria-hidden="true">${lines}</svg>${nodes}</div></div>`;
  }
  if (vizMode === 'free') {
   const posMap = this.doc?.wordPositions ?? {};
   let maxX = 360;
   let maxY = 220;
   const wordsHtml = words
    .map((w, i) => {
     const key = w.word.toLowerCase();
     const pos = posMap[key] || {x: 40 + (i % 4) * 165, y: 40 + Math.floor(i / 4) * 72};
     maxX = Math.max(maxX, Number(pos.x) || 0);
     maxY = Math.max(maxY, Number(pos.y) || 0);
     const size = Math.round(15 + w.weight * (compact ? 14 : 20));
     const sel = this.selectedWords.has(key);
     return `<button type="button" class="free-word${sel ? ' selected' : ''}${this.highlightWordKey === key ? ' is-dup-match' : ''}" data-word-key="${esc(key)}" data-free-word="${esc(key)}" data-word-label="${esc(w.word)}" style="left:${pos.x}px;top:${pos.y}px;font-size:${size}px;--wc:${this.wordColor(w.word, i)}">${esc(w.word)} <small style="opacity:.75">${w.count}</small></button>`;
    })
    .join('');
   const annsHtml = Object.values(this.doc?.annotations ?? {})
    .map(a => {
     maxX = Math.max(maxX, Number(a.x) || 0);
     maxY = Math.max(maxY, Number(a.y) || 0);
     return `<div class="free-ann ${esc(a.kind)}" data-ann-id="${esc(a.id)}" style="left:${a.x}px;top:${a.y}px;color:${esc(a.color || '#f8fafc')}">${esc(a.text)}</div>`;
    })
    .join('');
   const freeW = Math.max(480, Math.round(maxX + 220));
   const freeH = Math.max(300, Math.round(maxY + 90));
   const freeAddForm = this.freeAddKind
    ? `<form class="p-free-inline-form" data-free-add-form><input type="text" name="freeAnnText" maxlength="80" placeholder="${this.freeAddKind === 'heading' ? 'Skriv rubrik…' : 'Skriv anteckning…'}" required autocomplete="off"><button type="submit" class="p-btn primary">Lägg till</button><button type="button" class="p-btn" data-free-cancel>✕</button></form>`
    : '';
   return `<div class="free-toolbar">
 <span class="suite-swatches" title="Färga markerade ord">${getThemePalette(this.localTheme || this.getAttribute('theme') || 'space')
  .map(p => `<button type="button" class="suite-swatch" data-swatch="${p.hex}" style="background:${p.hex}" aria-label="${p.label}"></button>`)
  .join('')}</span>
 <button type="button" class="p-btn" data-free-act="heading">+ Rubrik</button>
 <button type="button" class="p-btn" data-free-act="text">+ Text</button>
 ${freeAddForm}
 <span style="font-size:11.5px;opacity:.72">Dra ord, eller dra en ruta över flera ord för att flytta/färga hela gruppen</span>
</div>
<div class="pulse-stage" style="padding:0"><div class="viz-free-stage" style="min-width:100%;min-height:100%;width:${freeW}px;height:${freeH}px">${wordsHtml}${annsHtml}</div></div>`;
  }
  // Ordkaos
  return `<div class="pulse-stage"><div class="viz-chaos">${words
   .map((w, i) => {
    const size = Math.round(18 + w.weight * (compact ? 22 : 34));
    const col = this.wordColor(w.word, i);
    const rot = CHAOS_ANGLES[i % CHAOS_ANGLES.length];
    const key = w.word.toLowerCase();
    return `<button type="button" class="chaos-word${this.highlightWordKey === key ? ' is-dup-match' : ''}" data-word-key="${esc(key)}" data-echo="${esc(w.word)}" style="font-size:${size}px;--wc:${col};--rot:${rot}deg;--del:${(i % 6) * -0.7}s" title="Klicka för +1 Eko">${esc(w.word)}<sub>${w.count}</sub></button>`;
   })
   .join('')}</div></div>`;
 }

 openCrosswordChooser(cellBtn, questionId, rawList) {
  let choices = [];
  try {
   choices = JSON.parse(rawList || '[]');
  } catch {
   choices = [];
  }
  if (!choices.length) return;
  if (choices.length === 1) {
   void this.tryEchoWord(questionId, choices[0].word, 1);
   return;
  }
  this.layerEl?.querySelector('.p-cw-chooser')?.remove();
  const rect = cellBtn.getBoundingClientRect();
  const hostEl = this.wrapEl || this;
  const hostRect = hostEl.getBoundingClientRect();
  const sx = hostRect.width / (hostEl.offsetWidth || hostRect.width || 1) || 1;
  const sy = hostRect.height / (hostEl.offsetHeight || hostRect.height || 1) || 1;
  const hostW = hostEl.offsetWidth || hostRect.width || 900;
  const hostH = hostEl.offsetHeight || hostRect.height || 700;
  const localLeft = (rect.left - hostRect.left) / sx;
  const localTop = (rect.bottom - hostRect.top) / sy + 6;
  const pop = document.createElement('div');
  pop.className = 'p-cw-chooser';
  pop.setAttribute('role', 'dialog');
  pop.setAttribute('aria-label', 'Välj ord i korsningen att rösta på');
  pop.style.left = `${Math.round(Math.max(8, Math.min(hostW - 240, localLeft)))}px`;
  pop.style.top = `${Math.round(Math.max(8, Math.min(hostH - 180, localTop)))}px`;
  pop.innerHTML = `<div class="p-cw-chooser-head">Vilket ord vill du rösta på?</div>${choices
   .map(c => {
    const myVotes = getUserWordVoteCount(this.doc, questionId, c.word, this.me?.id);
    const maxV = Number.isFinite(this.doc?.maxVotesPerWord) ? this.doc.maxVotesPerWord : 1;
    const maxed = maxV > 0 && myVotes >= maxV;
    return `<button type="button" class="p-cw-pick${maxed ? ' is-maxed' : ''}" data-pick-word="${esc(c.word)}"><span>${esc(c.dir)} <strong>${esc(c.word)}</strong></span><span class="p-cw-meta">${c.count} st${myVotes ? ` · din: ${myVotes}` : ''}</span></button>`;
   })
   .join('')}`;
  const close = () => {
   pop.remove();
   globalThis.removeEventListener('pointerdown', onOut, true);
   globalThis.removeEventListener('keydown', onEsc, true);
  };
  const onOut = ev => {
   if (!ev.composedPath().includes(pop)) close();
  };
  const onEsc = ev => {
   if (ev.key === 'Escape') {
    ev.stopPropagation();
    close();
   }
  };
  pop.addEventListener('click', e => {
   const w = e.target.closest('[data-pick-word]')?.dataset.pickWord;
   if (!w) return;
   close();
   void this.tryEchoWord(questionId, w, 1);
  });
  this.layerEl?.append(pop);
  globalThis.setTimeout(() => {
   globalThis.addEventListener('pointerdown', onOut, true);
   globalThis.addEventListener('keydown', onEsc, true);
  }, 0);
 }

 wireFreeCanvas() {
  const stage = this.bodyEl?.querySelector('.viz-free-stage');
  if (!stage) return;
  stage.onpointerdown = e => {
   if (e.button !== 0) return;
   e.stopPropagation();
   const rect = stage.getBoundingClientRect();
   const scale = rect.width / (stage.offsetWidth || rect.width || 1) || 1;
   const wordEl = e.target.closest('[data-free-word]');
   const annEl = e.target.closest('[data-ann-id]');
   if (annEl) {
    const id = annEl.dataset.annId;
    const startX = e.clientX;
    const startY = e.clientY;
    const ox = parseInt(annEl.style.left, 10) || 40;
    const oy = parseInt(annEl.style.top, 10) || 40;
    const move = ev => {
     annEl.style.left = `${Math.max(8, Math.round(ox + (ev.clientX - startX) / scale))}px`;
     annEl.style.top = `${Math.max(8, Math.round(oy + (ev.clientY - startY) / scale))}px`;
    };
    const up = ev => {
     globalThis.removeEventListener('pointermove', move);
     globalThis.removeEventListener('pointerup', up);
     this.op({
      type: 'annotation.update',
      id,
      x: Math.max(8, Math.round(ox + (ev.clientX - startX) / scale)),
      y: Math.max(8, Math.round(oy + (ev.clientY - startY) / scale))
     });
    };
    globalThis.addEventListener('pointermove', move);
    globalThis.addEventListener('pointerup', up);
    return;
   }
   if (wordEl) {
    const key = wordEl.dataset.freeWord;
    if (!e.shiftKey && !this.selectedWords.has(key)) {
     this.selectedWords = new Set([key]);
     stage.querySelectorAll('.free-word').forEach(el => el.classList.toggle('selected', el.dataset.freeWord === key));
    } else if (e.shiftKey) {
     if (this.selectedWords.has(key)) this.selectedWords.delete(key);
     else this.selectedWords.add(key);
     wordEl.classList.toggle('selected', this.selectedWords.has(key));
    }
    const draggingKeys = [...this.selectedWords];
    const origins = new Map(
     draggingKeys.map(k => {
      const el = stage.querySelector(`[data-free-word="${CSS.escape(k)}"]`);
      return [k, {el, x: parseInt(el?.style.left || '40', 10), y: parseInt(el?.style.top || '40', 10)}];
     })
    );
    const sx = e.clientX;
    const sy = e.clientY;
    let moved = false;
    const move = ev => {
     const dx = (ev.clientX - sx) / scale;
     const dy = (ev.clientY - sy) / scale;
     if (Math.abs(ev.clientX - sx) > 3 || Math.abs(ev.clientY - sy) > 3) moved = true;
     for (const [, info] of origins) {
      if (!info.el) continue;
      info.el.style.left = `${Math.max(8, Math.round(info.x + dx))}px`;
      info.el.style.top = `${Math.max(8, Math.round(info.y + dy))}px`;
     }
    };
    const up = ev => {
     globalThis.removeEventListener('pointermove', move);
     globalThis.removeEventListener('pointerup', up);
     if (!moved) return;
     const dx = (ev.clientX - sx) / scale;
     const dy = (ev.clientY - sy) / scale;
     const moves = {};
     for (const [k, info] of origins) {
      moves[k] = {x: Math.max(8, Math.round(info.x + dx)), y: Math.max(8, Math.round(info.y + dy))};
     }
     this.op({type: 'word.move', moves});
    };
    globalThis.addEventListener('pointermove', move);
    globalThis.addEventListener('pointerup', up);
    return;
   }

   // Marquee box selection on empty stage
   const startX = (e.clientX - rect.left) / scale;
   const startY = (e.clientY - rect.top) / scale;
   const box = document.createElement('div');
   box.className = 'free-marquee';
   stage.append(box);
   const move = ev => {
    const curX = (ev.clientX - rect.left) / scale;
    const curY = (ev.clientY - rect.top) / scale;
    const left = Math.min(startX, curX);
    const top = Math.min(startY, curY);
    const width = Math.abs(curX - startX);
    const height = Math.abs(curY - startY);
    box.style.left = `${left}px`;
    box.style.top = `${top}px`;
    box.style.width = `${width}px`;
    box.style.height = `${height}px`;
   };
   const up = ev => {
    globalThis.removeEventListener('pointermove', move);
    globalThis.removeEventListener('pointerup', up);
    const curX = (ev.clientX - rect.left) / scale;
    const curY = (ev.clientY - rect.top) / scale;
    const minX = Math.min(startX, curX);
    const maxX = Math.max(startX, curX);
    const minY = Math.min(startY, curY);
    const maxY = Math.max(startY, curY);
    box.remove();
    const nextSel = new Set();
    stage.querySelectorAll('.free-word').forEach(el => {
     const ex = el.offsetLeft;
     const ey = el.offsetTop;
     const ew = el.offsetWidth;
     const eh = el.offsetHeight;
     if (ex + ew >= minX && ex <= maxX && ey + eh >= minY && ey <= maxY) {
      nextSel.add(el.dataset.freeWord);
      el.classList.add('selected');
     } else {
      el.classList.remove('selected');
     }
    });
    this.selectedWords = nextSel;
   };
   globalThis.addEventListener('pointermove', move);
   globalThis.addEventListener('pointerup', up);
  };
 }

 render() {
  if (!this.wrapEl || !this.doc) return;
  this.wrapEl.dataset.mode = this.mode;
  this.wrapEl.classList.toggle('is-frameless', this.hasAttribute('frameless'));
  const themeId = normalizeStudioThemeId(this.localTheme || this.getAttribute('theme') || 'space');
  const themeDef = getStudioTheme(themeId);
  applyStudioTheme(this.wrapEl, themeId);
  this.docBar?.sync();
  if (!this.getAttribute('surface') && this._lastSurfaceTheme !== themeId) {
   const sHost = this.root.querySelector('.pulse-surface-host');
   if (sHost) sHost.innerHTML = renderThemeBackdrop(themeId);
   this._lastSurfaceTheme = themeId;
  }

  // Shared suite watermark
  if (this.wmEl) {
   const wmHtml = renderWatermarkMarkup(this.doc.watermark);
   if (wmHtml) {
    this.wmEl.hidden = false;
    this.wmEl.innerHTML = wmHtml;
   } else {
    this.wmEl.hidden = true;
   }
  }

  const activeInput = this.root.activeElement;
  const typingWord = activeInput?.matches?.('input[name="word"]')
   ? {val: activeInput.value, start: activeInput.selectionStart, end: activeInput.selectionEnd}
   : null;
  const typingInline = activeInput?.matches?.('input[name="editVal"]')
   ? {val: activeInput.value, start: activeInput.selectionStart, end: activeInput.selectionEnd}
   : null;
  const typingFree = activeInput?.matches?.('input[name="freeAnnText"]')
   ? {val: activeInput.value, start: activeInput.selectionStart, end: activeInput.selectionEnd}
   : null;

  const q = this.doc.questions?.[this.doc.activeQuestionId];
  const compact = this.mode === 'card';
  const qResps = (this.doc.responses ?? []).filter(r => r.questionId === q?.id);
  const contributions = qResps.filter(r => r.kind !== 'echo' && !String(r.id).endsWith('_echo'));
  const respCount = qResps.length;
  const vizMode = this.doc.vizMode || this.localViz || 'crossword';
  const isAdmin = this.me?.role === 'admin';
  const timerLeft = this.doc.timer?.endsAt ? this.doc.timer.endsAt - Date.now() : 0;
  const hasDuel = Boolean(q && this.duelCandidates(q));
  if (this.view === 'duel' && !hasDuel) this.view = 'screen';

  const saveUi = describeSaveState(this.saveState);
  const barHtml = `<span class="pulse-suite">${esc(toolFullName('pulse'))}</span>
<h2>${esc(this.doc.title)}</h2>
${this.doc.timer ? `<span class="suite-timer">${timerLeft > 0 ? `⏱ ${formatTimerMs(timerLeft)}` : '⏱ Klar!'}</span>` : ''}
<span class="suite-history-group" role="group" aria-label="Historik"><button type="button" class="suite-history-btn" data-pact="undo" ${this.history.canUndo() ? '' : 'disabled'} title="Ångra (Ctrl+Z)">↶</button><button type="button" class="suite-history-btn" data-pact="redo" ${this.history.canRedo() ? '' : 'disabled'} title="Gör om (Ctrl+Y)">↷</button></span>
<button type="button" class="suite-save-btn" data-pact="save" data-save-state="${esc(this.saveState || 'saved')}" title="${esc(saveUi.title)}">💾 <span>${esc(saveUi.label)}</span></button>
<div class="pulse-seg" role="tablist">
 <button type="button" class="${this.view === 'screen' ? 'on' : ''}" data-pview="screen">Scen</button>
 <button type="button" class="${this.view === 'participant' ? 'on' : ''}" data-pview="participant">Svara</button>
 ${hasDuel ? `<button type="button" class="${this.view === 'duel' ? 'on' : ''}" data-pview="duel">Duell ⚡</button>` : ''}
</div>
<button type="button" class="p-btn" data-pact="finder" title="Infoga ord eller data (Ctrl+K)">+ Infoga</button>
<button type="button" class="p-btn" data-pact="search" title="Sök och filtrera (Ctrl+F)">🔍</button>
<button type="button" class="p-btn" data-pact="qr" title="QR-kod och deltagarlänk">QR</button>
${!compact ? `<button type="button" class="p-btn" data-pact="send" title="Skicka till annan flik eller app">Skicka ↗</button>` : ''}
<div class="suite-theme-wrap">
 <button type="button" class="p-btn${this.themePopOpen ? ' primary' : ''}" data-pact="theme-pop" aria-haspopup="menu" aria-expanded="${this.themePopOpen ? 'true' : 'false'}" title="Byt tema i ett klick">🎨 ${esc(themeDef.shortLabel)}</button>
 ${this.themePopOpen ? `<div class="suite-theme-pop" role="menu" aria-label="Välj tema">${renderThemePickerOptions(themeId, {attrName: 'data-pulse-theme-opt'})}</div>` : ''}
</div>
${isAdmin && !compact ? `<button type="button" class="p-btn" data-pact="report">Rapport</button><button type="button" class="p-btn" data-pact="facilitate">Facilitera</button>` : ''}
<button type="button" class="p-btn" data-pact="sound" aria-label="Växla ljud">${this.soundOn ? '🔊' : '🔇'}</button>
${!compact ? `<button type="button" class="p-btn primary" data-pact="convert" title="Konvertera och öppna som ${esc(toolFullName('whiteboard'))}">Konvertera till Board →</button>` : ''}`;
  if (this._barHtml !== barHtml) {
   this._barHtml = barHtml;
   this.barEl.innerHTML = barHtml;
  }

  this.barEl.onclick = e => {
   const pickedTheme = e.target.closest('[data-pulse-theme-opt]')?.dataset.pulseThemeOpt;
   if (pickedTheme) {
    e.stopPropagation();
    this.localTheme = normalizeStudioThemeId(pickedTheme);
    this.themePopOpen = false;
    this.dispatchEvent(new CustomEvent('studio-theme-change', {bubbles: true, composed: true, detail: {theme: this.localTheme}}));
    this.render();
    return;
   }
   const pv = e.target.closest('[data-pview]')?.dataset.pview;
   if (pv) {
    this.view = pv;
    this.render();
    return;
   }
   const actBtn = e.target.closest('[data-pact]');
   const act = actBtn?.dataset.pact;
   if (act === 'undo') return void this.undo();
   if (act === 'redo') return void this.redo();
   if (act === 'save') return void this.saveNow();
   if (act === 'theme-pop') {
    e.stopPropagation();
    this.themePopOpen = !this.themePopOpen;
    this.render();
    return;
   }
   if (act === 'sound') {
    this.soundOn = !this.soundOn;
    this.render();
   }
   if (act === 'finder') this.openFinder();
   if (act === 'search') this.openSearch();
   if (act === 'qr') this.openPulseQrModal();
   if (act === 'send' && actBtn) {
    const r = actBtn.getBoundingClientRect();
    this.openPulseContextMenu(r.left, r.bottom + 6);
   }
   if (act === 'report') this.openPulseReport();
   if (act === 'facilitate') this.openPulseFacilitator();
   if (act === 'convert') this.convertToBoard();
   if (act === 'export') this.exportTop5();
   if (act === 'frameless') this.dispatchEvent(new CustomEvent('pulse-toggle-frameless', {bubbles: true, composed: true, detail: {room: this.roomId}}));
   if (act === 'expand') this.dispatchEvent(new CustomEvent('tool-expand', {bubbles: true, composed: true, detail: {tool: 'pulse', room: this.roomId}}));
  };

  if (!q) {
   this.bodyEl.innerHTML = '<p>Ingen fråga aktiv.</p>';
   return;
  }

  const vizSwitcher =
   this.view === 'screen' && q.kind === 'wordcloud'
    ? `<div class="pulse-viz-switch" role="group" aria-label="Visualisering">${VIZ_MODES.map(v => `<button type="button" class="${vizMode === v.id ? 'on' : ''}" data-viz="${v.id}">${v.label}</button>`).join('')}</div>`
    : '';

  let bodyHtml = `<div class="pulse-stage-head">
 <h3 class="pulse-prompt">${esc(q.prompt)}</h3>
 ${vizSwitcher}
</div>`;

  if (this.view === 'duel') {
   const pair = this.duelCandidates(q);
   if (!pair) {
    bodyHtml += `<div class="pulse-stage"><span style="opacity:.7">Behöver minst 2 olika svar i ”${esc(q.prompt)}” för Topp-2-duellen!</span></div>`;
   } else {
    const votes = Object.values(this.doc.duelVotes?.[q.id] ?? {});
    const aCount = votes.filter(v => v === 'a').length;
    const bCount = votes.filter(v => v === 'b').length;
    const tot = Math.max(1, aCount + bCount);
    const aPct = Math.round((aCount / tot) * 100);
    const bPct = 100 - aPct;
    const myVote = this.doc.duelVotes?.[q.id]?.[this.me?.id];
    bodyHtml += `<div class="pulse-duel">
 <button type="button" class="duel-card${myVote === 'a' ? ' picked' : ''}" data-duel="a">
  <span style="font-size:11px;font-weight:700;opacity:.7">ALTERNATIV A</span>
  <strong style="font-size:20px">${esc(pair[0].label)}</strong>
  <span style="font-size:12px;opacity:.8">${esc(pair[0].meta)} · <b>${aCount} duellröster</b></span>
 </button>
 <div class="duel-vs">VS</div>
 <button type="button" class="duel-card${myVote === 'b' ? ' picked' : ''}" data-duel="b">
  <span style="font-size:11px;font-weight:700;opacity:.7">ALTERNATIV B</span>
  <strong style="font-size:20px">${esc(pair[1].label)}</strong>
  <span style="font-size:12px;opacity:.8">${esc(pair[1].meta)} · <b>${bCount} duellröster</b></span>
 </button>
 <div class="duel-bar"><div class="duel-bar-a" style="width:${aPct}%"></div><div class="duel-bar-b" style="width:${bPct}%"></div></div>
</div>`;
   }
  } else {
   if (this.view === 'participant' || !this.doc.resultsVisible) {
    if (q.kind === 'wordcloud') {
     const myWords = contributions.filter(r => r.userId === this.me?.id);
     const cloudWords = computeWordFrequencies(this.doc.responses, q.id);
     const maxVotes = Number.isFinite(this.doc?.maxVotesPerWord) ? this.doc.maxVotesPerWord : 1;
     const previewMode = this.doc.answerPreview || 'all';
     bodyHtml += `<form class="pulse-form" data-pform="word"><input type="text" name="word" maxlength="100" placeholder="Skriv 1–3 ord (t.ex. snabbare CI, fokus)…" required autocomplete="off"><button type="submit" class="p-btn primary">Skicka ord</button></form>`;
     bodyHtml += `<div class="pulse-dup-msg" data-dup-msg ${this.dupWarning ? '' : 'hidden'}>${esc(this.dupWarning)}</div>`;
     if (myWords.length) {
      bodyHtml += `<div class="my-words-list"><div class="my-words-title">Dina bidrag (${myWords.length})</div><div class="my-words-items">${myWords
       .map(r => {
        if (this.editingRespId === r.id) {
         return `<form class="my-word-chip is-editing p-inline-edit" data-inline-edit="${esc(r.id)}"><input type="text" class="p-inline-input" name="editVal" maxlength="100" value="${esc(this.editingDraft || r.value)}" autocomplete="off" aria-label="Ändra ord"><button type="submit" class="mw-btn" title="Spara">✓</button><button type="button" class="mw-btn del" data-edit-cancel title="Avbryt">✕</button></form>`;
        }
        return `<span class="my-word-chip" data-word-key="${esc(
         String(r.value || '')
          .trim()
          .toLowerCase()
        )}"><span>${esc(r.value)}</span><button type="button" class="mw-btn" data-edit-resp="${esc(r.id)}" data-cur-val="${esc(r.value)}" title="Redigera ord inline" aria-label="Redigera ${esc(r.value)}">✎</button><button type="button" class="mw-btn del" data-del-resp="${esc(r.id)}" title="Ta bort ord" aria-label="Ta bort ${esc(r.value)}">✕</button></span>`;
       })
       .join('')}</div></div>`;
     }
     if (cloudWords.length) {
      bodyHtml += `<div class="p-word-tags"><div class="my-words-title">Ord i molnet — rösta upp (${maxVotes === 0 ? 'obegränsade röster' : `max ${maxVotes} röst${maxVotes === 1 ? '' : 'er'}/ord`})</div><div class="p-word-tag-list">${cloudWords
       .map(w => {
        const key = w.word.toLowerCase();
        const myVotes = getUserWordVoteCount(this.doc, q.id, w.word, this.me?.id);
        const contributed = hasUserContributedWord(this.doc, q.id, w.word, this.me?.id);
        const maxed = maxVotes > 0 && myVotes >= maxVotes;
        const matched = this.highlightWordKey === key;
        return `<span class="p-word-tag${matched ? ' is-dup-match' : ''}${myVotes > 0 ? ' is-voted' : ''}" data-word-key="${esc(key)}">
         <button type="button" class="p-word-tag-btn" data-echo="${esc(w.word)}" title="${maxed ? `Max ${maxVotes} nått` : `Klicka för +1 röst på ${w.word}`}"${maxed ? ' aria-disabled="true"' : ''}>
          <span>${esc(w.word)}</span>
          <span class="p-word-tag-count">${w.count}</span>
          ${contributed ? '<span class="p-word-tag-own" title="Ditt eget bidrag">★</span>' : ''}
          <span class="p-word-tag-up">${maxed ? `✓${myVotes ? ` ${myVotes}` : ''}` : '+1'}</span>
         </button>
         ${myVotes > 0 ? `<button type="button" class="p-word-tag-unvote" data-unecho="${esc(w.word)}" title="Ta bort din röst" aria-label="Ta bort röst på ${esc(w.word)}">−1</button>` : ''}
        </span>`;
       })
       .join('')}</div></div>`;
     }
     if (this.view === 'participant' && (previewMode !== 'off' || isAdmin)) {
      const previewWords = previewMode === 'mine' ? computeWordFrequencies(myWords, q.id) : computeWordFrequencies(this.doc.responses, q.id);
      const previewLabel =
       previewMode === 'mine'
        ? 'Scen-förhandsvisning · Bara dina ord'
        : previewMode === 'off'
          ? 'Scen-förhandsvisning (Avstängd)'
          : 'Scen-förhandsvisning · Alla ord';
      bodyHtml += `<section class="pulse-answer-preview">
       <div class="pulse-answer-preview-head">
        <span>${previewLabel}</span>
        ${
         isAdmin
          ? `<div class="pulse-preview-toggle" role="group" aria-label="Visa i Svara-förhandsvisning">
             <button type="button" class="${previewMode === 'all' ? 'on' : ''}" data-preview-mode="all">Alla</button>
             <button type="button" class="${previewMode === 'mine' ? 'on' : ''}" data-preview-mode="mine">Egna</button>
             <button type="button" class="${previewMode === 'off' ? 'on' : ''}" data-preview-mode="off">Av</button>
            </div>`
          : ''
        }
       </div>
       ${previewMode !== 'off' ? (previewWords.length ? this.renderWordStage(previewWords, vizMode, true) : '<div class="pulse-stage" style="min-height:110px;opacity:.65">Inga ord i förhandsvisningen ännu…</div>') : ''}
      </section>`;
     }
    } else if (q.kind === 'choice') {
     const myChoice = qResps.find(r => r.userId === this.me?.id)?.value;
     bodyHtml += `<div class="pulse-bars">${q.options.map(o => `<button type="button" class="p-btn choice${myChoice === o.id ? ' voted' : ''}" data-pchoice="${esc(o.id)}"><span>${esc(o.label)}</span>${myChoice === o.id ? '<span>✓ Vald</span>' : ''}</button>`).join('')}</div>`;
    } else {
     const nums = [];
     for (let v = q.min; v <= q.max; v++) nums.push(v);
     bodyHtml += `<div class="pulse-scale">${nums.map(v => `<button type="button" class="p-btn" data-pscale="${v}">${v}</button>`).join('')}</div>`;
    }
   }
   if (this.view === 'screen' && this.doc.resultsVisible) {
    if (q.kind === 'wordcloud') {
     const words = computeWordFrequencies(this.doc.responses, q.id);
     bodyHtml += this.renderWordStage(words, vizMode, compact);
     if (compact) {
      bodyHtml += `<form class="pulse-form pulse-card-quick-form" data-pform="word"><input type="text" name="word" maxlength="100" placeholder="Lägg till ord direkt…" required autocomplete="off"><button type="submit" class="p-btn primary">+</button></form><div class="pulse-dup-msg" data-dup-msg ${this.dupWarning ? '' : 'hidden'}>${esc(this.dupWarning)}</div>`;
     } else {
      const latest = qResps.slice(-3).reverse();
      if (latest.length) {
       bodyHtml += `<div class="pulse-ticker"><span>Senaste:</span>${latest.map(r => `<span><strong>${esc(r.value)}</strong> (${esc(r.userName || 'Kollega')})</span>`).join(' · ')}</div>`;
      }
     }
    } else if (q.kind === 'choice') {
     const stats = computeChoiceStats(q, this.doc.responses);
     bodyHtml += `<div class="pulse-bars">${stats
      .map(
       (c, idx) =>
        `<div class="pulse-row"><div class="pulse-row-head"><span>#${idx + 1} · ${esc(c.label)}</span><span>${c.count} (${c.pct}%)</span></div><div class="pulse-track"><div class="pulse-fill" style="width:${c.pct}%"></div></div></div>`
      )
      .join('')}</div>`;
    } else {
     const st = computeScaleStats(this.doc.responses, q.id, q.min, q.max);
     bodyHtml += `<div class="pulse-scale-hero"><div><div style="font-size:12px;opacity:.7;font-weight:700">GENOMSNITT</div><div class="pulse-gauge">${st.avg} / ${q.max}</div></div><div style="font-size:13px;font-weight:700">${st.count} svar</div></div>`;
    }
   }
  }

  const prevStage = this.bodyEl.querySelector('.pulse-stage');
  const savedBodyScroll = {top: this.bodyEl.scrollTop, left: this.bodyEl.scrollLeft};
  const savedStageScroll = prevStage ? {top: prevStage.scrollTop, left: prevStage.scrollLeft} : null;
  if (this._bodyHtml !== bodyHtml) {
   this._bodyHtml = bodyHtml;
   this.bodyEl.innerHTML = bodyHtml;
   this.bodyEl.scrollTop = savedBodyScroll.top;
   this.bodyEl.scrollLeft = savedBodyScroll.left;
   const nextStage = this.bodyEl.querySelector('.pulse-stage');
   if (nextStage && savedStageScroll) {
    nextStage.scrollTop = savedStageScroll.top;
    nextStage.scrollLeft = savedStageScroll.left;
   }

   if (vizMode === 'free' && this.view === 'screen') {
    this.wireFreeCanvas();
   }

   const inlineEditForm = this.bodyEl.querySelector('[data-inline-edit]');
   if (inlineEditForm) {
    const editInput = inlineEditForm.querySelector('input[name="editVal"]');
    if (editInput) {
     if (typingInline) {
      editInput.value = typingInline.val;
      editInput.focus();
      if (typingInline.start !== null) editInput.setSelectionRange(typingInline.start, typingInline.end);
     } else {
      editInput.focus();
      editInput.select();
     }
     editInput.oninput = () => {
      this.editingDraft = editInput.value;
     };
     editInput.onkeydown = ev => {
      if (ev.key === 'Escape') {
       ev.preventDefault();
       ev.stopPropagation();
       this.editingRespId = null;
       this.editingDraft = '';
       this.render();
      }
     };
    }
    inlineEditForm.onsubmit = async ev => {
     ev.preventDefault();
     const id = inlineEditForm.dataset.inlineEdit;
     const nextVal = (editInput ? editInput.value : '').trim().replace(/\s+/g, ' ');
     if (!nextVal) return;
     const res = await this.op({type: 'response.update', id, value: nextVal});
     if (res && res.ok === false) {
      this.dupWarning = res.error || `”${nextVal}” finns redan i dina bidrag.`;
      this.highlightMatchingWord(nextVal.toLowerCase());
      return;
     }
     this.dupWarning = '';
     this.editingRespId = null;
     this.editingDraft = '';
     this.render();
    };
   }

   const freeAddForm = this.bodyEl.querySelector('[data-free-add-form]');
   if (freeAddForm) {
    const freeInp = freeAddForm.querySelector('input[name="freeAnnText"]');
    if (freeInp) {
     if (typingFree) {
      freeInp.value = typingFree.val;
      freeInp.focus();
      if (typingFree.start !== null) freeInp.setSelectionRange(typingFree.start, typingFree.end);
     } else {
      freeInp.focus();
     }
    }
    freeAddForm.onsubmit = ev => {
     ev.preventDefault();
     const txt = (freeInp ? freeInp.value : '').trim();
     const kind = this.freeAddKind || 'heading';
     this.freeAddKind = null;
     if (txt) void this.op({type: 'annotation.create', kind, text: txt, x: 60, y: 60});
     else this.render();
    };
   }

   const wordForm = this.bodyEl.querySelector('[data-pform=word]');
   if (wordForm) {
    const input = wordForm.querySelector('input[name="word"]');
    if (typingWord && input) {
     input.value = typingWord.val;
     input.focus();
     if (typingWord.start !== null) input.setSelectionRange(typingWord.start, typingWord.end);
    }
    const existingSet = new Set(
     qResps
      .map(r =>
       String(r.value || '')
        .trim()
        .replace(/\s+/g, ' ')
        .toLowerCase()
      )
      .filter(Boolean)
    );
    if (input) {
     input.oninput = () => {
      const norm = input.value.trim().replace(/\s+/g, ' ').toLowerCase();
      input.classList.remove('is-duplicate');
      const lastToken = norm.split(',').pop()?.trim() || '';
      if (lastToken && existingSet.has(lastToken)) {
       this.syncWordHighlights(lastToken);
      } else {
       this.syncWordHighlights(this.highlightWordKey);
       if (this.dupWarning) {
        this.dupWarning = '';
        const msgEl = this.bodyEl.querySelector('[data-dup-msg]');
        if (msgEl) msgEl.hidden = true;
       }
      }
     };
    }
    wordForm.onsubmit = async e => {
     e.preventDefault();
     const rawVal = input ? input.value : wordForm.word.value;
     const val = rawVal.trim().replace(/\s+/g, ' ');
     if (!val) return;
     const enteredParts = val
      .split(',')
      .map(s => s.trim().replace(/\s+/g, ' '))
      .filter(Boolean);
     const dupWord = enteredParts.find(w => existingSet.has(w.toLowerCase()));
     if (dupWord) {
      this.dupWarning = `”${dupWord}” finns redan i molnet — rösta upp den markerade taggen nedan i stället!`;
      const msgEl = this.bodyEl.querySelector('[data-dup-msg]');
      if (msgEl) {
       msgEl.textContent = this.dupWarning;
       msgEl.hidden = false;
      }
      if (input) {
       input.classList.remove('is-duplicate');
       void input.offsetWidth;
       input.classList.add('is-duplicate');
       input.focus();
       input.select();
      }
      this.highlightMatchingWord(dupWord.toLowerCase());
      return;
     }
     this.dupWarning = '';
     if (input) {
      input.classList.remove('is-duplicate');
      input.value = '';
      input.focus();
     }
     const res = await this.op({type: 'response.submit', questionId: q.id, value: val});
     if (res && res.ok === false) {
      const matched = res.duplicateWord || val;
      this.dupWarning = res.error || `”${matched}” finns redan — rösta upp i stället!`;
      const msgEl = this.bodyEl.querySelector('[data-dup-msg]');
      if (msgEl) {
       msgEl.textContent = this.dupWarning;
       msgEl.hidden = false;
      }
      this.highlightMatchingWord(matched.toLowerCase());
      return;
     }
     if (this.soundOn) playPulseTone('pop');
    };
   }
  }

  this.bodyEl.oncontextmenu = e => {
   if (e.target.closest('input, textarea, select')) return;
   e.preventDefault();
   e.stopPropagation();
   const wordHolder = e.target.closest('[data-echo], [data-word-key], [data-free-word]');
   const pickedWord = wordHolder?.dataset.echo || wordHolder?.dataset.wordLabel || wordHolder?.dataset.wordKey || '';
   this.openPulseContextMenu(e.clientX, e.clientY, pickedWord);
  };

  this.bodyEl.onclick = e => {
   if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey) {
    if (e.target.closest?.('input, textarea, select, a[href]')) return;
    const selText = this.root?.getSelection?.()?.toString?.() || globalThis.getSelection?.()?.toString?.() || '';
    if (selText.trim()) return;
    const copyEl = e.target.closest('[data-word-key], [data-echo], [data-pchoice], [data-free-word], .p-resp-item, .p-q-prompt');
    const txt =
     copyEl?.dataset?.echo || copyEl?.dataset?.wordLabel || copyEl?.dataset?.pchoice || copyEl?.dataset?.wordKey || copyEl?.textContent?.trim?.() || '';
    if (copyEl && txt) {
     e.preventDefault();
     e.stopPropagation();
     const entry = pushClipboardEntry({
      kind: 'text',
      sourceTool: 'pulse',
      sourceTitle: this.doc?.title || 'Pulse',
      preview: txt.slice(0, 140),
      plainText: txt
     });
     if (entry) writeClipboardEntryToNative(entry, null);
     flashCopiedElement(copyEl);
     this.spawnFloat('Kopierade ✓');
     return;
    }
   }
   const shiftWord = e.shiftKey ? e.target.closest('[data-word-key]')?.dataset.wordKey : null;
   if (shiftWord) {
    e.preventDefault();
    e.stopPropagation();
    this.selectedWords = toggleSelection(this.selectedWords, shiftWord, {additive: true});
    this.render();
    return;
   }
   if (e.target.closest('[data-goto-answer]')) {
    this.view = 'participant';
    this.render();
    requestAnimationFrame(() => this.bodyEl?.querySelector('input[name="word"]')?.focus());
    return;
   }
   const pvMode = e.target.closest('[data-preview-mode]')?.dataset.previewMode;
   if (pvMode) {
    return this.op({type: 'preview.set', mode: pvMode});
   }
   const vizBtn = e.target.closest('[data-viz]')?.dataset.viz;
   if (vizBtn) {
    this.localViz = vizBtn;
    const opRes = this.op({type: 'layout.set', vizMode: vizBtn});
    if (!this.rt) {
     void opRes;
     return;
    }
    if (this.me?.role !== 'admin') this.render();
    return;
   }
   const swatch = e.target.closest('[data-swatch]')?.dataset.swatch;
   if (swatch) {
    const targets = [...this.selectedWords];
    if (targets.length) this.op({type: 'word.color', words: targets, color: swatch});
    return;
   }
   const freeAct = e.target.closest('[data-free-act]')?.dataset.freeAct;
   if (freeAct === 'heading' || freeAct === 'text') {
    this.freeAddKind = freeAct;
    this.render();
    return;
   }
   if (e.target.closest('[data-free-cancel]')) {
    this.freeAddKind = null;
    this.render();
    return;
   }
   const cwCell = e.target.closest('[data-cw-words]');
   if (cwCell) {
    this.openCrosswordChooser(cwCell, q.id, cwCell.dataset.cwWords);
    return;
   }
   const echoWord = e.target.closest('[data-echo]')?.dataset.echo;
   if (echoWord) {
    return void this.tryEchoWord(q.id, echoWord, 1);
   }
   const unechoWord = e.target.closest('[data-unecho]')?.dataset.unecho;
   if (unechoWord) {
    return void this.tryEchoWord(q.id, unechoWord, -1);
   }
   const ch = e.target.closest('[data-pchoice]')?.dataset.pchoice;
   if (ch) {
    if (this.soundOn) playPulseTone('pop');
    return this.op({type: 'response.submit', questionId: q.id, value: ch});
   }
   const sc = e.target.closest('[data-pscale]')?.dataset.pscale;
   if (sc) {
    if (this.soundOn) playPulseTone('pop');
    return this.op({type: 'response.submit', questionId: q.id, value: Number(sc)});
   }
   const duel = e.target.closest('[data-duel]')?.dataset.duel;
   if (duel) {
    if (this.soundOn) playPulseTone('duel');
    return this.op({type: 'duel.vote', questionId: q.id, side: duel});
   }
   const editRespBtn = e.target.closest('[data-edit-resp]');
   if (editRespBtn) {
    this.editingRespId = editRespBtn.dataset.editResp;
    this.editingDraft = editRespBtn.dataset.curVal || '';
    this.render();
    return;
   }
   if (e.target.closest('[data-edit-cancel]')) {
    this.editingRespId = null;
    this.editingDraft = '';
    this.render();
    return;
   }
   const delRespBtn = e.target.closest('[data-del-resp]');
   if (delRespBtn) {
    if (this.editingRespId === delRespBtn.dataset.delResp) {
     this.editingRespId = null;
     this.editingDraft = '';
    }
    return this.op({type: 'response.delete', id: delRespBtn.dataset.delResp});
   }
  };

  const rx = this.doc.reactions ?? {};
  const footHtml = `<div class="pulse-wave">${WAVE_EMOJIS.map(em => `<button type="button" class="wave-btn" data-wave="${em}">${em}<span>${Number(rx[em]) || 0}</span></button>`).join('')}</div><span>${respCount} svar · ${this.doc.resultsVisible ? 'Scen live' : 'Dolt'}</span>`;
  if (this._footHtml !== footHtml) {
   this._footHtml = footHtml;
   this.footEl.innerHTML = footHtml;
  }
  syncIdleFooter(this.footEl, this, 'pulse', {inlineSlot: true});
  this.footEl.onclick = e => {
   const em = e.target.closest('[data-wave]')?.dataset.wave;
   if (!em) return;
   this.spawnFloat(em);
   if (this.soundOn) playPulseTone('wave');
   this.op({type: 'reaction.bump', emoji: em});
  };
  this.renderBulkBar();
  this.applySearchState();
  if (this._searchCtrl?.isOpen()) this._searchCtrl.refreshPeople();
 }
}

if (!customElements.get('emergens-pulse')) customElements.define('emergens-pulse', EmergensPulse);
