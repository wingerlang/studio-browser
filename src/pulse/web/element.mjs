// Webbkomponent <emergens-pulse>: Concept | Pulse — Korsord, Tight Klump, Ordkaos, Konstellation, Fritt läge med box-markering, delade färger/rubriker & Konvertera till Board.

import {isFacilitateEditingLocked} from '../../core/facilitate.mjs';
import {escHtml} from '../../core/sanitize.mjs';
import {openContextMenu} from '../../suite/contextMenu.mjs';
import {clearActiveClipboardTool, markActiveClipboardTool} from '../../suite/clipboardHistory.mjs';
import {isEventInsideSuiteModal} from '../../suite/commandPalette.mjs';
import {COMMAND_COLLECT_EVENT} from '../../suite/commands.mjs';
import {docToTransferItems, pulseToBoardState, transferItemsToTargetOps} from '../../suite/convert.mjs';
import {createDocumentBarController} from '../../suite/docBar.mjs';
import {createToolFacilitateHooks} from '../../suite/docBarFacilitate.mjs';
import {syncIdleFooter} from '../../suite/docStats.mjs';
import {openShareQrModal, resolveShareInfo} from '../../suite/share.mjs';
import {attachToolStyles} from '../../suite/styleLoader.mjs';
import {attachUniversalTextFormatShortcuts} from '../../suite/textFormat.mjs';
import {ConceptToolElement, defineCustomElementOnce} from '../../suite/toolElementBase.mjs';
import {
 applyStudioTheme,
 bindHistoryShortcuts,
 createHistoryStack,
 createSuiteSearchController,
 describeSaveState,
 formatTimerMs,
 getThemePaletteHexes,
 normalizeStudioThemeId,
 openMagicFinder,
 renderSurfaceBackdrop,
 renderThemeBackdrop,
 renderWatermarkMarkup,
 toolFullName
} from '../../suite/tokens.mjs';
import {applyPulseOp, computeChoiceStats, computeWordFrequencies, getUserWordVoteCount, topPulseItems} from '../model.mjs';
import {buildPulseReport, pulseToHtml, pulseToMarkdown} from '../report.mjs';
import {
 WAVE_EMOJIS,
 buildPulseBarHtml,
 buildPulseBodyHtml,
 buildPulseBulkBarHtml,
 buildPulseCrosswordChooserHtml,
 buildPulseFacilitatorHtml,
 buildPulseShellHtml,
 playPulseTone
} from './pulseRenderer.mjs';
import {
 LOCKED_PULSE_OPS,
 applyPulseSearchState,
 buildPulseUndoEntry,
 connectPulseRealtime,
 handlePulseCommandCollect,
 handlePulseFreePointerDown,
 wirePulseBarClick,
 wirePulseBodyAfterRender
} from './pulseController.mjs';

const esc = escHtml;

export class EmergensPulse extends ConceptToolElement {
 constructor() {
  super({shadowMode: 'open'});
  this.doc = null;
  this.me = null;
  this.rt = null;
  this.view = 'participant';
  this.localViz = 'crossword';
  this.localTheme = null;
  this.themePopOpen = false;
  this.soundOn = true;
  this.checkinOpen = false;
  this.checkinQrMode = false;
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
  /** @type {'saved' | 'dirty' | 'saving'} */
  this.saveState = 'saved';
  /** @type {Record<string, unknown> | null} */
  this.docAccess = null;
  /** @type {((state: unknown) => void) | null} */
  this.onConvertToBoard = null;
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
   const composed = e.composedPath ? e.composedPath() : [];
   const active = composed[0] || this.root.activeElement;
   const inside = composed.includes(this) || this.root.contains(active);
   if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f' && inside) {
    e.preventDefault();
    e.stopPropagation();
    this.openSearch();
   } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' && inside) {
    e.preventDefault();
    e.stopPropagation();
    this.openFinder();
   } else if (e.key === 'Escape' && this.selectedWords.size && !this._searchCtrl?.isOpen()) {
    this.selectedWords = new Set();
    this.render();
   }
  };
 }

 static get observedAttributes() {
  return ['mode', 'room', 'view', 'theme', 'studio-sound', 'surface', 'frameless', 'checkin'];
 }

 attributeChangedCallback(name, _old, val) {
  if (name === 'view' && (val === 'participant' || val === 'screen' || val === 'duel')) this.view = val;
  if (name === 'checkin') {
   this.checkinOpen = val !== 'false' && val !== '0';
   this.checkinQrMode = this.checkinOpen;
  }
  if (name === 'theme') {
   this.localTheme = val === null ? null : normalizeStudioThemeId(val);
   applyStudioTheme([this, this.wrapEl, this.docBarEl], this.activeThemeId());
  }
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

 activeThemeId() {
  return normalizeStudioThemeId(this.localTheme || this.getAttribute('theme') || 'space');
 }
 setThemeInstant(id) {
  this.localTheme = normalizeStudioThemeId(id);
  applyStudioTheme([this, this.wrapEl, this.docBarEl], this.localTheme);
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

 connectedCallback() {
  this.runLifecycleCleanups();
  const signal = this.createLifecycleAbortSignal();
  const attrView = this.getAttribute('view');
  if (this.hasAttribute('checkin') || String(globalThis.location?.search || '').includes('checkin=1')) {
   this.checkinOpen = true;
   this.checkinQrMode = true;
   this.view = 'participant';
  } else if (this.mode === 'mobile' || attrView === 'participant') this.view = 'participant';
  else if (this.mode === 'card' && !attrView) this.view = 'screen';
  else if (attrView === 'screen' || attrView === 'duel') this.view = attrView;
  if (this.getAttribute('studio-sound') === 'false') this.soundOn = false;
  this.root.innerHTML = buildPulseShellHtml({
   mode: this.mode,
   surface: this.getAttribute('surface'),
   theme: this.localTheme || this.getAttribute('theme') || 'space'
  });
  this.wrapEl = /** @type {HTMLElement | null} */ (this.root.querySelector('.pulse'));
  applyStudioTheme([this, this.wrapEl], this.activeThemeId());
  attachToolStyles(this.root, {
   hrefs: [new URL('../../suite/suite.css', import.meta.url).href, new URL('./pulse.css', import.meta.url).href],
   revealEl: this.wrapEl
  });
  this.layerEl = /** @type {HTMLElement | null} */ (this.root.querySelector('.pulse-layer'));
  this.bulkEl = /** @type {HTMLElement | null} */ (this.root.querySelector('.p-bulk-wrap'));
  this.wmEl = /** @type {HTMLElement | null} */ (this.root.querySelector('.suite-watermark'));
  this.floatsEl = /** @type {HTMLElement | null} */ (this.root.querySelector('.pulse-floats'));
  this.docBarEl = /** @type {HTMLElement | null} */ (this.root.querySelector('.suite-docbar'));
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
    this.docAccess = /** @type {Record<string, unknown> | null} */ (access);
    this.docBar?.sync();
   },
   onToast: msg => this.spawnFloat(msg),
   ...createToolFacilitateHooks({
    getDoc: () => this.doc,
    setDocFacilitate: nextFac => {
     if (this.doc) this.doc = {...this.doc, facilitate: nextFac};
    },
    canControl: () => this.me?.role === 'admin' || !this.rt,
    getContext: () => ({responseCount: Array.isArray(this.doc?.responses) ? this.doc.responses.length : 0}),
    onRevealHidden: show => {
     if (this.doc) void this.op({type: 'results.toggle', visible: show});
    },
    onSyncTimer: timer => {
     if (!this.doc) return;
     if (timer?.running && timer.endsAt) {
      const sec = Math.max(5, Math.ceil((timer.endsAt - Date.now()) / 1000));
      void this.op({type: 'timer.start', seconds: sec});
     } else if (this.doc.timer) {
      void this.op({type: 'timer.stop'});
     }
    },
    onToast: msg => this.spawnFloat(msg),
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

  this.bodyEl = this.root.querySelector('.pulse-body');
  this.footEl = this.root.querySelector('.pulse-foot');
  this.wrapEl.addEventListener('dblclick', e => e.stopPropagation(), {signal});
  this.wrapEl.addEventListener(
   'keydown',
   e => {
    const tgt = e.target instanceof Element ? e.target : null;
    if (this.mode === 'card' || tgt?.closest?.('input, textarea, select')) e.stopPropagation();
   },
   {signal}
  );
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

  this.addEventListener(COMMAND_COLLECT_EVENT, e => handlePulseCommandCollect(this, e), {signal});
  this.addEventListener('focusin', this._onFocusIn, {signal});
  this.root.addEventListener('focusin', this._onFocusIn, {signal});
  this.wrapEl.addEventListener('pointerdown', this._onPointerDownMark, {signal});
  this.trackCleanup(attachUniversalTextFormatShortcuts(this.root, {shouldIgnore: isEventInsideSuiteModal}));
  globalThis.addEventListener('keydown', this._onKeyDown, {capture: true, signal});
  this.trackCleanup(bindHistoryShortcuts(this.wrapEl, {onUndo: () => this.undo(), onRedo: () => this.redo(), onSave: () => this.saveNow()}));
  this.ensureLiveRegion();

  this.timerInterval = globalThis.setInterval(() => {
   const timerEl = this.barEl?.querySelector('.suite-timer');
   if (timerEl && this.doc?.timer?.endsAt) {
    const left = this.doc.timer.endsAt - Date.now();
    timerEl.textContent = left > 0 ? `⏱ ${formatTimerMs(left)}` : '⏱ Klar!';
   }
  }, 1000);
  this.trackCleanup(() => {
   clearActiveClipboardTool(this);
   this.rt?.close();
   this.rt = null;
   if (this.timerInterval) globalThis.clearInterval(this.timerInterval);
  });

  if (this.roomId && !this.rt) this.connect();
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
   targetTool: 'pulse',
   apiBase: this.resolveHostApiBase(this.server),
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

 getSearchPeople() {
  const map = new Map();
  for (const r of this.doc?.responses || []) {
   if (r.userName) map.set(r.userId || r.userName, r.userName);
  }
  return [...map.entries()].map(([id, name]) => ({id, name}));
 }

 applySearchState() {
  applyPulseSearchState(this);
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
  this.bulkEl.hidden = false;
  this.bulkEl.innerHTML = buildPulseBulkBarHtml(words, isAdmin, this.localTheme || this.doc?.theme || this.getAttribute('theme') || 'space');
  this.bulkEl.onclick = e => {
   e.stopPropagation();
   const tgt = e.target instanceof Element ? e.target : null;
   const color = /** @type {HTMLElement | null} */ (tgt?.closest('[data-bulk-color]'))?.dataset.bulkColor;
   if (color) return void this.op({type: 'word.color', words, color});
   const act = /** @type {HTMLElement | null} */ (tgt?.closest('[data-bulk-act]'))?.dataset.bulkAct;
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
  this.announceLive(text);
  setTimeout(() => node.remove(), 1400);
 }

 connect() {
  return connectPulseRealtime(this);
 }

 updateSaveUi() {
  this.docBar?.sync();
  if (this.doc) syncIdleFooter(this.footEl, this, 'pulse', {inlineSlot: true});
  const btn = /** @type {HTMLElement | null} */ (this.barEl?.querySelector('[data-pact="save"]'));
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
   this.spawnFloat('Sparat!');
   return true;
  }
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

 buildUndoEntry(operation) {
  return buildPulseUndoEntry(this, operation);
 }

 async undo() {
  return this.history.canUndo() ? this.history.undo() : false;
 }

 async redo() {
  return this.history.canRedo() ? this.history.redo() : false;
 }

 async op(operation, {skipHistory = false} = {}) {
  if (isFacilitateEditingLocked(this.doc) && this.me?.role !== 'admin' && LOCKED_PULSE_OPS.has(operation?.type)) {
   this.spawnFloat('Redigering är låst av facilitatorn.');
   return {ok: false, error: 'Redigering är låst av facilitatorn.'};
  }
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
  this.bodyEl?.querySelector(`.p-word-tag[data-word-key="${CSS.escape(cleanKey)}"]`)?.scrollIntoView?.({block: 'nearest', behavior: 'smooth'});
 }

 syncWordHighlights(activeKey) {
  if (!this.bodyEl) return;
  const target = String(activeKey || '')
   .trim()
   .replace(/\s+/g, ' ')
   .toLowerCase();
  this.bodyEl.querySelectorAll('[data-word-key]').forEach(el => {
   el.classList.toggle('is-dup-match', Boolean(target) && /** @type {HTMLElement} */ (el).dataset.wordKey === target);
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
    detail: {sourceTool: 'pulse', sourceRoomId: this.roomId, sourceTitle: this.doc.title || 'Pulse', targetTool, mode, items}
   })
  );
  this.spawnFloat(`Skickat till ${targetTool}`);
 }

 openPulseContextMenu(x, y, word = '') {
  const q = this.doc?.questions?.[this.doc?.activeQuestionId];
  const myVotes = word && q ? getUserWordVoteCount(this.doc, q.id, word, this.me?.id) : 0;
  const items = [];
  if (word && q) {
   items.push({label: `+1 Rösta på ”${word}”`, onSelect: () => this.tryEchoWord(q.id, word)});
   if (myVotes > 0) items.push({label: `−1 Ta bort röst (${myVotes})`, onSelect: () => this.op({type: 'word.echo', questionId: q.id, word, delta: -1})});
   items.push({divider: true});
  }
  items.push({header: word ? `Skicka ”${word}” till` : 'Skicka hela Pulsen till'});
  items.push({label: 'Board (kopia)', onSelect: () => this.sendToTarget('whiteboard', 'copy', word)});
  if (!word) items.push({label: 'Board (live-länk)', hint: 'live', onSelect: () => this.sendToTarget('whiteboard', 'live')});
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
   const msgEl = /** @type {HTMLElement | null} */ (this.bodyEl?.querySelector('[data-dup-msg]'));
   if (msgEl) {
    msgEl.textContent = this.dupWarning;
    msgEl.hidden = false;
   }
   return res;
  }
  if (delta > 0) {
   this.spawnFloat(`+1 ${word}`);
   if (this.soundOn) playPulseTone('wave');
  } else this.spawnFloat(`−1 ${word}`);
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
   const tgt = e.target instanceof Element ? e.target : null;
   if (e.target === bd || tgt?.closest('[data-pm-close]')) close();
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
   `<div class="pulse-seg" style="margin-bottom:10px"><button type="button" class="on" data-rfmt="html">HTML</button><button type="button" data-rfmt="md">Markdown</button></div><div class="p-rep-stage"><iframe class="p-rep-frame" sandbox="" title="HTML-rapport"></iframe></div><div style="display:flex;gap:8px;margin-top:10px"><button type="button" class="p-btn primary" data-rdl>Ladda ner</button><button type="button" class="p-btn" data-rcopy>Kopiera Markdown</button></div>`
  );
  let fmt = 'html';
  const stage = el.querySelector('.p-rep-stage');
  const draw = () => {
   el.querySelectorAll('[data-rfmt]').forEach(b => b.classList.toggle('on', /** @type {HTMLElement} */ (b).dataset.rfmt === fmt));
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
   const tgt = e.target instanceof Element ? e.target : null;
   const rf = /** @type {HTMLElement | null} */ (tgt?.closest('[data-rfmt]'))?.dataset.rfmt;
   if (rf) {
    fmt = rf;
    draw();
   }
   if (tgt?.closest('[data-rcopy]')) {
    await globalThis.navigator?.clipboard?.writeText(md);
    this.spawnFloat('Kopierad!');
   }
   if (tgt?.closest('[data-rdl]')) {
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
  const {el, close} = this.openPulseModal(`Facilitera · ${toolFullName('pulse')}`, buildPulseFacilitatorHtml(this.doc));
  el.addEventListener('click', async e => {
   const tgt = e.target instanceof Element ? e.target : null;
   const fa = /** @type {HTMLElement | null} */ (tgt?.closest('[data-fa]'))?.dataset.fa;
   if (!fa) return;
   if (fa.startsWith('limit-')) {
    await this.op({type: 'votes.limit.set', maxVotesPerWord: Number(fa.slice(6))});
    close();
    return void this.openPulseFacilitator();
   }
   if (fa === 'wm-save') {
    const preset = /** @type {HTMLSelectElement} */ (el.querySelector('[name=wmPreset]')).value;
    const text = /** @type {HTMLInputElement} */ (el.querySelector('[name=wmText]')).value.trim();
    await this.op({type: 'watermark.set', watermark: preset === 'consid' || text ? {preset, text, style: 'center', opacity: 0.08} : null});
   } else if (fa === 'wm-clear') await this.op({type: 'watermark.set', watermark: null});
   else if (fa === 't1' || fa === 't3' || fa === 't5') await this.op({type: 'timer.start', seconds: fa === 't1' ? 60 : fa === 't3' ? 180 : 300});
   else if (fa === 'tstop') await this.op({type: 'timer.stop'});
   else if (fa === 'vis') await this.op({type: 'results.toggle'});
   else if (fa === 'pv-all' || fa === 'pv-mine' || fa === 'pv-off') await this.op({type: 'preview.set', mode: fa.slice(3)});
   else if (fa === 'checkin-toggle') await this.op({type: 'checkin.config', enabled: !this.doc?.checkinConfig?.enabled});
   close();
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
  const checkinSuffix = this.doc?.checkinConfig?.enabled || this.checkinOpen ? '&checkin=1' : '';
  const targetJoinUrl = baseUrl.includes('view=')
   ? `${baseUrl}${checkinSuffix && !baseUrl.includes('checkin=') ? checkinSuffix : ''}`
   : `${baseUrl}${baseUrl.includes('?') ? '&' : '?'}view=participant${checkinSuffix}`;
  openShareQrModal(this.layerEl, {
   title: `Dela & QR · ${toolFullName('pulse')}`,
   joinUrl: targetJoinUrl,
   code,
   extraHtml:
    '<p style="margin:0 0 8px;color:var(--stage-muted);font-size:12.5px">Skanna QR-koden eller skicka länken så hamnar deltagarna direkt i <strong>Svara &amp; 1-trycks incheckning</strong>.</p>',
   onCopied: () => this.spawnFloat('Länk kopierad!')
  });
 }

 exportTop5() {
  if (!this.doc) return;
  this.dispatchEvent(
   new CustomEvent('tool-export-items', {bubbles: true, composed: true, detail: {source: 'pulse', title: this.doc.title, items: topPulseItems(this.doc, 5)}})
  );
 }

 convertToBoard() {
  if (!this.doc) return;
  const boardState = pulseToBoardState(this.doc, {actor: this.me || {id: 'sys', name: 'Studio'}});
  if (this.onConvertToBoard) return void this.onConvertToBoard(boardState);
  this.dispatchEvent(new CustomEvent('tool-convert-board', {bubbles: true, composed: true, detail: {source: 'pulse', state: boardState}}));
 }

 duelCandidates(q) {
  if (!q) return null;
  if (q.kind === 'wordcloud') {
   const words = computeWordFrequencies(this.doc.responses, q.id);
   return words.length >= 2
    ? [
       {id: 'a', label: words[0].word, meta: `${words[0].count} röster`},
       {id: 'b', label: words[1].word, meta: `${words[1].count} röster`}
      ]
    : null;
  }
  if (q.kind === 'choice') {
   const stats = computeChoiceStats(q, this.doc.responses);
   return stats.length >= 2
    ? [
       {id: 'a', label: stats[0].label, meta: `${stats[0].count} röster (${stats[0].pct}%)`},
       {id: 'b', label: stats[1].label, meta: `${stats[1].count} röster (${stats[1].pct}%)`}
      ]
    : null;
  }
  return null;
 }

 wordColor(word, idx) {
  const custom = this.doc?.wordColors?.[String(word).toLowerCase()];
  const pal = getThemePaletteHexes(this.localTheme || this.getAttribute('theme') || 'space');
  return custom || pal[idx % pal.length];
 }

 openCrosswordChooser(cellBtn, questionId, rawList) {
  let choices = [];
  try {
   choices = JSON.parse(rawList || '[]');
  } catch {
   choices = [];
  }
  if (!choices.length) return;
  if (choices.length === 1) return void this.tryEchoWord(questionId, choices[0].word, 1);
  this.layerEl?.querySelector('.p-cw-chooser')?.remove();
  const rect = cellBtn.getBoundingClientRect();
  const hostEl = /** @type {HTMLElement} */ (this.wrapEl || this);
  const hostRect = hostEl.getBoundingClientRect();
  const sx = hostRect.width / (hostEl.offsetWidth || hostRect.width || 1) || 1;
  const sy = hostRect.height / (hostEl.offsetHeight || hostRect.height || 1) || 1;
  const pop = document.createElement('div');
  pop.className = 'p-cw-chooser';
  pop.setAttribute('role', 'dialog');
  pop.setAttribute('aria-label', 'Välj ord i korsningen att rösta på');
  pop.style.left = `${Math.round(Math.max(8, Math.min((hostEl.offsetWidth || hostRect.width || 900) - 240, (rect.left - hostRect.left) / sx)))}px`;
  pop.style.top = `${Math.round(Math.max(8, Math.min((hostEl.offsetHeight || hostRect.height || 700) - 180, (rect.bottom - hostRect.top) / sy + 6)))}px`;
  pop.innerHTML = buildPulseCrosswordChooserHtml(this.doc, questionId, choices, this.me?.id);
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
   const tgt = e.target instanceof Element ? e.target : null;
   const w = /** @type {HTMLElement | null} */ (tgt?.closest('[data-pick-word]'))?.dataset.pickWord;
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
  const stage = /** @type {HTMLElement | null} */ (this.bodyEl?.querySelector('.viz-free-stage'));
  if (!stage) return;
  stage.onpointerdown = e => {
   if (e.button !== 0) return;
   handlePulseFreePointerDown(this, stage, e);
  };
 }

 render() {
  if (!this.wrapEl || !this.doc) return;
  this.wrapEl.dataset.mode = this.mode;
  this.wrapEl.classList.toggle('is-frameless', this.hasAttribute('frameless'));
  const themeId = this.activeThemeId();
  applyStudioTheme([this, this.wrapEl, this.docBarEl], themeId);
  this.docBar?.sync();
  if (!this.getAttribute('surface') && this._lastSurfaceTheme !== themeId) {
   const sHost = this.root.querySelector('.pulse-surface-host');
   if (sHost) sHost.innerHTML = renderThemeBackdrop(themeId);
   this._lastSurfaceTheme = themeId;
  }
  if (this.wmEl) {
   const wmHtml = renderWatermarkMarkup(this.doc.watermark);
   if (wmHtml) {
    this.wmEl.hidden = false;
    this.wmEl.innerHTML = wmHtml;
   } else this.wmEl.hidden = true;
  }

  const activeInput = /** @type {HTMLInputElement | null} */ (this.root.activeElement);
  const typing = {
   typingWord: activeInput?.matches?.('input[name="word"]') ? {val: activeInput.value, start: activeInput.selectionStart, end: activeInput.selectionEnd} : null,
   typingInline: activeInput?.matches?.('input[name="editVal"]')
    ? {val: activeInput.value, start: activeInput.selectionStart, end: activeInput.selectionEnd}
    : null,
   typingFree: activeInput?.matches?.('input[name="freeAnnText"]')
    ? {val: activeInput.value, start: activeInput.selectionStart, end: activeInput.selectionEnd}
    : null
  };

  const q = this.doc.questions?.[this.doc.activeQuestionId];
  const compact = this.mode === 'card';
  const qResps = (this.doc.responses ?? []).filter(r => r.questionId === q?.id);
  const contributions = qResps.filter(r => r.kind !== 'echo' && !String(r.id).endsWith('_echo'));
  const vizMode = this.doc.vizMode || this.localViz || 'crossword';
  const isAdmin = this.me?.role === 'admin';
  const timerLeft = this.doc.timer?.endsAt ? this.doc.timer.endsAt - Date.now() : 0;
  const hasDuel = Boolean(q && this.duelCandidates(q));
  if (this.view === 'duel' && !hasDuel) this.view = 'screen';

  const barHtml = buildPulseBarHtml({
   doc: this.doc,
   timerLeft,
   history: this.history,
   saveState: this.saveState,
   view: this.view,
   hasDuel,
   compact,
   themeId,
   themePopOpen: this.themePopOpen,
   isAdmin,
   soundOn: this.soundOn,
   checkinOpen: Boolean(this.checkinOpen || this.doc?.checkinConfig?.enabled),
   checkinCount: Object.keys(this.doc?.checkins || {}).length
  });
  if (this._barHtml !== barHtml) {
   this._barHtml = barHtml;
   this.barEl.innerHTML = barHtml;
  }
  wirePulseBarClick(this);

  if (!q) {
   this.bodyEl.innerHTML = '<p>Ingen fråga aktiv.</p>';
   return;
  }

  const bodyHtml = buildPulseBodyHtml(this, q, qResps, contributions, vizMode, compact, isAdmin);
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
   if (vizMode === 'free' && this.view === 'screen') this.wireFreeCanvas();
   wirePulseBodyAfterRender(this, q, qResps, typing);
  }

  const rx = this.doc.reactions ?? {};
  const footHtml = `<div class="pulse-wave">${WAVE_EMOJIS.map(em => `<button type="button" class="wave-btn" data-wave="${em}">${em}<span>${Number(rx[em]) || 0}</span></button>`).join('')}</div><span>${qResps.length} svar · ${this.doc.resultsVisible ? 'Scen live' : 'Dolt'}</span>`;
  if (this._footHtml !== footHtml) {
   this._footHtml = footHtml;
   this.footEl.innerHTML = footHtml;
  }
  syncIdleFooter(this.footEl, this, 'pulse', {inlineSlot: true});
  /** @type {HTMLElement} */ (this.footEl).onclick = e => {
   const tgt = e.target instanceof Element ? e.target : null;
   const em = /** @type {HTMLElement | null} */ (tgt?.closest('[data-wave]'))?.dataset.wave;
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

defineCustomElementOnce('emergens-pulse', EmergensPulse);
