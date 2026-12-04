// <emergens-whiteboard board="…" server="https://…"> – fristående webbkomponent.
// Bäddas in i vilken sida som helst (Emergens, C3/Inertia, Teams-flik, ren HTML).
//
// Attribut: board (krävs), server (bas-URL, standard: sidans origin), name, ticket,
//           admin-key, no-qr, embed (döljer egen toppmeny), theme, watermark.
// Händelser: board-ready, board-change, board-error (CustomEvent på elementet).

import {sanitizeCssColor, sanitizeImageUrl} from '../../core/sanitize.mjs';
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
import {isEventInsideSuiteModal} from '../../suite/commandPalette.mjs';
import {COMMAND_COLLECT_EVENT} from '../../suite/commands.mjs';
import {transferItemsToTargetOps} from '../../suite/convert.mjs';
import {
 bindConceptChipInteractions,
 convertTokenToPlainText,
 PERSON_CHIP_VIEWS,
 PERSON_CHIP_VIEW_LABELS,
 renderRichConceptHtml,
 rewritePersonViewsInText,
 textHasPersonChips
} from '../../suite/conceptChips.mjs';
import {attachLiveTokenTicker} from '../../suite/liveTokens.mjs';
import {
 buildWidgetUpdateOp,
 canVoteInLiveWidgets,
 computeTimerStateDisplay,
 createTimerToken,
 extractSingleTimerToken,
 formatCountdownMs,
 parseTimerEditSpec,
 regenerateLiveWidgetIdsInText
} from '../../suite/liveWidgets.mjs';
import {evaluateSyncMathOrBuiltin} from '../../protocol/graph.mjs';
import {
 clearActiveClipboardTool,
 flashCopiedElement,
 isToolElementActiveForClipboard,
 markActiveClipboardTool,
 normalizePasteGroup,
 openClipboardHistoryModal,
 pushCanvasSelection,
 pushClipboardEntry,
 resolveClipboardEntryForPaste,
 writeClipboardEntryToNative
} from '../../suite/clipboardHistory.mjs';
import {createDocumentBarController} from '../../suite/docBar.mjs';
import {syncIdleFooter} from '../../suite/docStats.mjs';
import {attachUniversalTextFormatShortcuts, toggleMarkdownWholeText} from '../../suite/textFormat.mjs';
import {buildBoardSampleOps} from '../../suite/sampleGenerators.mjs';
import {evalGraphExpression, fetchGraphCatalog, queryLiveSpaceDocs} from '../../suite/graphClient.mjs';
import {attachPointerMotionGuard} from '../../suite/hoverIntent.mjs';
import {attachRefPicker} from '../../suite/refPicker.mjs';
import {attachSelectionReviewToolbar} from '../../suite/reviewToolbar.mjs';
import {openMediaViewer} from '../../suite/mediaViewer.mjs';
import {computeResizedDimensions} from '../../suite/resize.mjs';
import {escHtml} from '../../core/sanitize.mjs';
import {resolveToolApiBase} from '../../suite/hostAdapter.mjs';
import {formatQrHostHint, renderUnifiedQrCardHtml, resolveShareInfo} from '../../suite/share.mjs';
import {openShortcutsModal} from '../../suite/shortcutsModal.mjs';
import {computeSmartGuides, createVelocityTracker, renderSmartGuidesSvg} from '../../suite/smartGuides.mjs';
import {computePackLayout, computeSpreadLayout, computeTidyLayout, nextTidyCycleMode} from '../../suite/spatialLayout.mjs';
import {attachToolStyles} from '../../suite/styleLoader.mjs';
import {
 applyStudioTheme,
 bindHistoryShortcuts,
 bindRemoteBatchUndo,
 createHistoryStack,
 createSuiteSearchController,
 describeSaveState,
 findIdsInRect,
 getStudioTheme,
 getThemePalette,
 getThemePaletteHexes,
 listStudioThemes,
 matchesSearchFilter,
 normalizeRect,
 normalizeStudioThemeId,
 pickReadableInk,
 renderBulkBarHtml,
 renderThemeBackdrop,
 renderThemePickerOptions,
 resolveColorTone,
 suiteName,
 THEME_PALETTE_SIZE,
 toggleSelection,
 toolFullName,
 toolShortName
} from '../../suite/tokens.mjs';
import {isSoundEnabled, playTone, setSoundEnabled} from './audio.mjs';
import {burst, confetti, countdown, toast} from './fx.mjs';
import {icon, reactionGraphic} from './icons.mjs';
import {collectParticipants, embedMatchesParticipant, noteMatchesParticipant, renderParticipantsDrawerHtml} from './participantsDrawer.mjs';
import {computeSpreadPositions, findOpenSpotInSection, nextStackedNoteId, notesAtPoint} from './spatialIntel.mjs';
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
const DARK_TEXT_COLORS = ['#18181b', '#1d4ed8', '#b91c1c', '#047857', '#b45309', '#6d28d9', '#475569', '#0f172a'];
const LIGHT_TEXT_COLORS = ['#18181b', '#38bdf8', '#fb7185', '#34d399', '#fbbf24', '#c084fc', '#cbd5e1', '#f8fafc'];
const computeChecklistHeight = (itemCount, currentH = 220) => Math.max(Number(currentH) || 220, Math.min(920, 120 + Math.max(1, itemCount) * 34));
const STRUCTURED_CLIP_KINDS = new Set([
 'canvas-group',
 'deck-block',
 'deck-slide',
 'board-item',
 'note-card',
 'note-cards',
 'note-block',
 'note-blocks',
 'mindmap-nodes',
 'image'
]);

function syncSmartGuidesOverlay(hostEl, guideResult, renderOpts = {}) {
 if (!hostEl) return;
 const existing = hostEl.querySelector?.('.suite-smart-guides-svg') || null;
 if (!guideResult) {
  existing?.remove?.();
  return;
 }
 const markup = renderSmartGuidesSvg(guideResult, renderOpts);
 if (!markup) {
  existing?.remove?.();
  return;
 }
 const patched = markup.replace('class="sg-overlay"', 'class="sg-overlay suite-smart-guides-svg"');
 const doc = hostEl.ownerDocument || globalThis.document;
 if (typeof doc?.createElement !== 'function') return;
 const tpl = doc.createElement('template');
 tpl.innerHTML = patched;
 const nextSvg = tpl.content?.firstElementChild || null;
 if (nextSvg) {
  if (existing?.replaceWith) existing.replaceWith(nextSvg);
  else {
   existing?.remove?.();
   hostEl.append?.(nextSvg);
  }
  return;
 }
 const wrap = doc.createElement('div');
 wrap.innerHTML = patched;
 const fallbackSvg = wrap.firstElementChild || null;
 if (fallbackSvg) {
  if (existing?.replaceWith) existing.replaceWith(fallbackSvg);
  else {
   existing?.remove?.();
   hostEl.append?.(fallbackSvg);
  }
 }
}
const computeTableHeight = (rowCount, currentH = 260, hasGhost = true) =>
 Math.max(Number(currentH) || 220, Math.min(920, 152 + (Math.max(1, rowCount) + (hasGhost ? 1 : 0)) * 34));

function applyToneClass(el, color, {fallbackInk = false} = {}) {
 for (let i = 0; i < THEME_PALETTE_SIZE; i++) el.classList.remove(`tone-${i}`);
 delete el.dataset.tone;
 const tone = resolveColorTone(color);
 if (tone !== null) {
  el.classList.add(`tone-${tone}`);
  el.dataset.tone = String(tone);
  el.style.removeProperty('--c');
  el.style.removeProperty('--card-ink');
  return tone;
 }
 const safe = color || '#e2e8f0';
 el.style.setProperty('--c', safe);
 if (fallbackInk) el.style.setProperty('--card-ink', pickReadableInk(safe));
 else el.style.removeProperty('--card-ink');
 return null;
}
const reducer = {apply: (doc, op, me) => applyOp(doc, op, me), patch: applyPatch};
const esc = escHtml;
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
 static observedAttributes = ['board', 'room', 'theme', 'watermark'];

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
  this._editingTimerNoteIds = new Set();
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
  this.editingTabId = null;
  this.localThemeOverride = null;
  this.drawerOpen = false;
  this.drawerPinned = false;
  this.highlightPersonId = null;
  this._drawerCloseTimer = null;
  this.selectedIds = new Set();
  this.activeSectionId = null;
  this.lassoRect = null;
  this.stackPeek = null;
  this._stackHoverTimer = null;
  this._searchCtrl = null;
  this._searchCursor = 0;
  this.inputTimestamps = [];
  this.lastActivityAt = Date.now();
  this.nudgeDismissed = false;
  this.renderQueued = false;
  this.lastCursor = null;
  this.history = createHistoryStack(60);
  this.saveState = 'saved';
  this.docAccess = null;
  this.docBar = null;
  this.docBarEl = null;
  this._appliedThemeId = null;
  this._twinsSeq = null;
  this._twinsCache = new Map();
  this._participantsKey = null;
  this._participantsCache = [];
  this._vpRect = null;
  this._viewRaf = 0;
  this._lastZoomPct = -1;
  this._worldAnimated = false;
  this._zoomLabelEl = null;
  this._vpResizeObs = null;
  this._zoomTarget = null;
  this._zoomAnimRaf = 0;
  this._zoomLastTs = 0;
  this._zoomIdleTimer = null;
  this._saveStateTimer = null;
  this._fastFlushTimer = null;
  this._seenFxIds = new Set();
  this.pdGroupsOpen = false;
  this.pdTeamCount = 2;
  this.pdTeamsHidden = true;
  this.dockPaletteOpen = false;
  this.localScreenPins = new Map();
  this.localQr = null;
  this.localScreenAnonymous = STORE.getItem('emergens.board.anonScreen') === '1';
  this._lastTidyMode = null;
  this._lastTidySelSig = '';
  this._layoutAnimTimer = null;
  this._lastPasteKey = '';
  this._pasteRepeatCount = 0;
  this._lastCopyRecord = null;
  this._onFocusIn = () => markActiveClipboardTool(this);
  this.localStackedSections = new Set();
  this.sectionDeckIndex = new Map();
  this.graphResolved = new Map();
  this._graphPending = new Set();
  this._graphCatalog = null;
  this._graphRev = 0;
  this._unbindChips = null;
  this._liveTicker = null;
  this._activeRefDetach = [];
  this.mediaQuery = globalThis.matchMedia?.('(prefers-color-scheme: dark)');
  this.onSystemTheme = () => {
   if (this.getThemePreference() === 'system') this.applyTheme();
  };
 }

 get server() {
  return (this.getAttribute('server') || location.origin).replace(/\/$/, '');
 }
 get apiBase() {
  return resolveToolApiBase(this.server, this.getAttribute('api-base'));
 }
 get boardId() {
  return this.getAttribute('board') || this.getAttribute('room');
 }
 get adminKey() {
  return this.getAttribute('admin-key') || STORE.getItem(`emergens.board.admin.${this.boardId}`) || '';
 }
 get isAdmin() {
  return this.me?.role === 'admin';
 }

 graphHeaders() {
  const h = {'content-type': 'application/json'};
  const tkt = this.getAttribute('ticket') || '';
  const adm = this.adminKey || '';
  if (tkt) h.authorization = `Bearer ${tkt}`;
  if (adm) h['x-admin-key'] = adm;
  return h;
 }

 csrfHeaders() {
  const h = {};
  const meta = document?.querySelector?.('meta[name="csrf-token"]')?.getAttribute?.('content');
  if (meta) h['X-CSRF-TOKEN'] = meta;
  const m = String(document?.cookie || '').match(/(?:^|;\s*)XSRF-TOKEN=([^;]+)/);
  if (m?.[1]) {
   try {
    h['X-XSRF-TOKEN'] = decodeURIComponent(m[1]);
   } catch {
    h['X-XSRF-TOKEN'] = m[1];
   }
  }
  return h;
 }

 ensureGraphCatalog(force = false) {
  if (this._graphCatalog && !force) return this._graphCatalog;
  if (this._catalogLoading) return this._graphCatalog;
  this._catalogLoading = true;
  fetchGraphCatalog({
   server: this.server,
   getHeaders: () => this.graphHeaders(),
   queryDocs: queryLiveSpaceDocs(this),
   force
  })
   .then(cat => {
    this._graphCatalog = cat;
    this._graphRev++;
    this.queueRender();
   })
   .catch(() => {})
   .finally(() => {
    this._catalogLoading = false;
   });
  return this._graphCatalog;
 }

 async resolveGraphTokensAsync(tokens = []) {
  const missing = tokens.filter(t => !this.graphResolved.has(t) && !this._graphPending.has(t));
  if (!missing.length) return;
  for (const t of missing) this._graphPending.add(t);
  try {
   let changed = false;
   const queryDocs = queryLiveSpaceDocs(this);
   for (const raw of missing) {
    const isMustache = raw.startsWith('{{') && raw.endsWith('}}');
    const expr = isMustache ? raw.slice(2, -2) : raw;
    const data = await evalGraphExpression(expr, {
     server: this.server,
     getHeaders: () => this.graphHeaders(),
     queryDocs
    }).catch(() => null);
    if (data?.matched) {
     this.graphResolved.set(raw, data.display ?? '');
     changed = true;
    } else {
     this.graphResolved.set(raw, raw);
    }
   }
   if (changed) {
    this._graphRev++;
    this.queueRender();
   }
  } catch {
   // Ignorera offline-fel
  } finally {
   for (const t of missing) this._graphPending.delete(t);
  }
 }

 getWidgetStateValue(id) {
  return (id && this.doc?.liveWidgets?.[id]) || null;
 }

 getRoomTimerValue(id) {
  if (id && id !== 'room') return null;
  const t = this.doc?.settings?.timer;
  if (!t || !Number.isFinite(Number(t.endsAt))) return null;
  const rem = Math.max(0, Number(t.endsAt) - Date.now());
  return {
   ...t,
   running: t.running !== undefined ? Boolean(t.running) : rem > 0,
   durationMs: Number(t.durationMs) || (Number(t.duration) ? Number(t.duration) * 1000 : 0)
  };
 }

 getRoomUrl() {
  return resolveShareInfo({
   roomId: this.boardId,
   tool: 'whiteboard',
   server: this.server,
   shareUrl: this.getAttribute('share-url') || '',
   code: this.getAttribute('room-code') || ''
  }).joinUrl;
 }

 getRoomContextValue() {
  const participants = collectParticipants(this.doc, this.rt?.peers, this.me);
  const onlineCount = Math.max(1, participants.filter(p => p.online).length);
  const onlineMap = new Map();
  const addOnline = p => {
   if (!p) return;
   const name = String(p.displayName || p.name || p.handle || p.id || '').trim();
   const id = String(p.id || p.userId || name).trim();
   if (id && name && !onlineMap.has(id)) onlineMap.set(id, {id, name, online: true});
  };
  addOnline(this.me);
  const peers = Array.isArray(this.rt?.peers) ? this.rt.peers : [...(this.rt?.peers?.values?.() || [])];
  for (const p of peers) addOnline(p);
  return {
   doc: this.doc,
   actorId: this.me?.id || this.me?.userId || this.me?.name || '',
   actor: this.me || null,
   onlineCount,
   onlineParticipants: [...onlineMap.values()],
   participants: participants.map(p => ({id: p.id || p.name, name: p.name})),
   roomUrl: this.getRoomUrl()
  };
 }

 updateOnlineChips() {
  if (!this.root) return;
  const label = `${this.getRoomContextValue().onlineCount} online`;
  for (const chip of this.root.querySelectorAll('.c-chip-online')) {
   const lbl = chip.querySelector('.c-chip-lbl');
   if (lbl && lbl.textContent !== label) lbl.textContent = label;
   if (chip.dataset?.chipPlain !== undefined) chip.dataset.chipPlain = label;
  }
 }

 handleWidgetAction(act) {
  if (!act || !this.doc) return;
  const widgetId = act.id || act.widgetId || '';
  const isRoomTimer = act.kind === 'room-timer' || (act.kind === 'timer' && (widgetId === 'room' || /^@timer$/i.test(String(act.raw || ''))));
  if (isRoomTimer) {
   if (!this.isAdmin) return;
   const cur = this.doc?.settings?.timer || null;
   const now = Date.now();
   if (act.action === 'set') {
    const parsed = act.spec !== undefined ? parseTimerEditSpec(act.spec, now) : null;
    const hasMs =
     act.durationMs !== null &&
     act.durationMs !== undefined &&
     act.durationMs !== '' &&
     typeof act.durationMs !== 'boolean' &&
     Number.isFinite(Number(act.durationMs));
    const ms = hasMs ? Number(act.durationMs) : parsed?.durationMs || 180_000;
    const sec = Math.max(5, Math.round(ms / 1000));
    const lbl = act.label !== undefined ? String(act.label).trim() : parsed?.label || '';
    return this.op({type: 'timer.start', seconds: sec, ...(lbl ? {label: lbl} : {})});
   }
   if (act.action === 'start') {
    const curRemSec = cur?.endsAt ? Math.max(0, Math.round((Number(cur.endsAt) - now) / 1000)) : 0;
    const sec = curRemSec > 0 ? curRemSec : Math.max(5, Math.round((Number(act.durationMs) || 180_000) / 1000));
    return this.op({type: 'timer.start', seconds: sec, ...(act.label ? {label: act.label} : {})});
   }
   if (act.action === 'add') {
    const deltaSec = Math.round((Number(act.deltaMs) || 60_000) / 1000);
    if (cur) return this.op({type: 'timer.add', seconds: deltaSec});
    return this.op({type: 'timer.start', seconds: Math.max(5, deltaSec)});
   }
   if (act.action === 'pause' || act.action === 'reset') {
    if (cur) return this.op({type: 'timer.stop'});
    return;
   }
   return;
  }
  const roomCtx = this.getRoomContextValue();
  const op = buildWidgetUpdateOp(act, roomCtx);
  if (!op) return;
  return this.op(op);
 }

 openBoardTimerEditor(noteId, focusInput = true) {
  if (!noteId || !this.doc?.notes?.[noteId]) return;
  if (!this._editingTimerNoteIds) this._editingTimerNoteIds = new Set();
  this._editingTimerNoteIds.add(noteId);
  this._forceNoteRenderId = noteId;
  this.render();
  if (focusInput) {
   const inp = this.root.querySelector(`[data-btimer-spec="${noteId}"]`);
   inp?.focus({preventScroll: true});
   inp?.select?.();
  }
 }

 closeBoardTimerEditor(noteId) {
  if (!noteId || !this._editingTimerNoteIds?.has(noteId)) return;
  this._editingTimerNoteIds.delete(noteId);
  this._forceNoteRenderId = noteId;
  this.render();
 }

 async applyBoardTimerEdit(noteId, specInput, labelInput = '', explicitDurationMs = null) {
  const note = this.doc?.notes?.[noteId];
  if (!note || !canEdit(this.doc, note, this.me).ok) return false;
  const tok = extractSingleTimerToken(note.text);
  if (!tok) return false;
  const parsed = parseTimerEditSpec(specInput);
  if (!parsed) {
   toast(this.boardEl, 'Ange tid som t.ex. 5m, 90s, 14:30 eller antal minuter.', {tone: 'warn'});
   return false;
  }
  const specText = parsed.specText;
  const cleanLabel = String(labelInput ?? '').trim() || parsed.label || '';
  const hasExplicitMs =
   explicitDurationMs !== null &&
   explicitDurationMs !== undefined &&
   explicitDurationMs !== '' &&
   typeof explicitDurationMs !== 'boolean' &&
   Number.isFinite(Number(explicitDurationMs));
  const durationMs = hasExplicitMs ? Number(explicitDurationMs) : parsed.durationMs;
  this._editingTimerNoteIds?.delete(noteId);
  if (tok.isRoomTimer) {
   await this.handleWidgetAction({
    kind: 'room-timer',
    id: 'room',
    action: 'set',
    spec: specText,
    durationMs,
    label: cleanLabel
   });
   this._forceNoteRenderId = noteId;
   this.render();
   return true;
  }
  const nextToken = createTimerToken(cleanLabel ? `${specText} ${cleanLabel}` : specText, tok.id);
  this._forceNoteRenderId = noteId;
  if (nextToken !== note.text) {
   await this.op({type: 'note.update', id: noteId, patch: {text: nextToken}});
  }
  await this.handleWidgetAction({
   kind: 'timer',
   id: tok.id,
   raw: nextToken,
   action: 'set',
   spec: specText,
   durationMs,
   label: cleanLabel,
   keepRunning: true
  });
  this._forceNoteRenderId = noteId;
  this.render();
  return true;
 }

 handleBoardTimerClick(e) {
  const actBtn = e.target.closest?.('[data-btimer-act]');
  if (actBtn) {
   e.stopPropagation();
   const act = actBtn.dataset.btimerAct;
   const nid = actBtn.dataset.nid || actBtn.closest?.('.note')?.dataset?.id;
   const note = nid ? this.doc?.notes?.[nid] : null;
   const tok = note ? extractSingleTimerToken(note.text) : null;
   if (!note || !tok) return true;
   if (act === 'edit') {
    if (!canEdit(this.doc, note, this.me).ok) return true;
    if (this._editingTimerNoteIds?.has(nid)) this.closeBoardTimerEditor(nid);
    else this.openBoardTimerEditor(nid, true);
    return true;
   }
   const st = tok.isRoomTimer ? this.getRoomTimerValue('room') : this.getWidgetStateValue(tok.id);
   const disp = computeTimerStateDisplay(st, tok.specInfo);
   const base = {
    kind: tok.isRoomTimer ? 'room-timer' : 'timer',
    id: tok.id,
    raw: String(note.text || '').trim(),
    spec: tok.spec,
    label: tok.label,
    durationMs: tok.specInfo?.durationMs
   };
   if (act === 'toggle') {
    void this.handleWidgetAction({...base, action: disp.running ? 'pause' : 'start'});
   } else if (act === 'sub1m') {
    void this.handleWidgetAction({...base, action: 'add', deltaMs: -60_000});
   } else if (act === 'add1m') {
    void this.handleWidgetAction({...base, action: 'add', deltaMs: 60_000});
   } else if (act === 'reset') {
    void this.handleWidgetAction({...base, action: 'reset'});
   }
   return true;
  }
  const presetBtn = e.target.closest?.('[data-btimer-preset]');
  if (presetBtn) {
   e.stopPropagation();
   const nid = presetBtn.dataset.nid || presetBtn.closest?.('.note')?.dataset?.id;
   const form = presetBtn.closest?.('.b-timer-editor')?.querySelector?.('[data-btimer-form]');
   const lblVal = form?.querySelector?.('[data-btimer-label]')?.value ?? '';
   void this.applyBoardTimerEdit(nid, presetBtn.dataset.btimerPreset, lblVal);
   return true;
  }
  return false;
 }

 handleBoardTimerSubmit(e) {
  const form = e.target?.closest?.('[data-btimer-form]');
  if (!form) return false;
  e.preventDefault();
  e.stopPropagation();
  const nid = form.dataset.btimerForm || form.closest?.('.note')?.dataset?.id;
  const specVal = form.querySelector('[data-btimer-spec]')?.value ?? '';
  const labelVal = form.querySelector('[data-btimer-label]')?.value ?? '';
  void this.applyBoardTimerEdit(nid, specVal, labelVal);
  return true;
 }

 handleBoardTimerKeydown(e) {
  const editor = e.target?.closest?.('.b-timer-editor');
  if (!editor) return false;
  if (e.key === 'Escape') {
   e.preventDefault();
   e.stopPropagation();
   const nid = editor.closest?.('.note')?.dataset?.id;
   this.closeBoardTimerEditor(nid);
   return true;
  }
  e.stopPropagation();
  return true;
 }

 renderBoardRichText(raw) {
  const str = String(raw ?? '');
  this.ensureGraphCatalog();
  if (str.includes('{{') || str.includes('[[ref:') || /@(?:konst|const|offices|kontor)\b/i.test(str) || /@[A-Za-zÅÄÖåäö_][A-Za-z0-9ÅÄÖåäö_.-]*\./i.test(str)) {
   const uncached = [];
   const tokenRe =
    /\{\{[\s\S]*?\}\}|\[\[ref:(?:ark|konst|const|entra):[^\]]+\]\](?:\.[A-Za-zÅÄÖåäö0-9_.-]+)?|@(?:konst|const)\.[a-zA-ZåäöÅÄÖ_][a-zA-Z0-9åäöÅÄÖ_.-]*|(?:^|(?<=[^A-Za-z0-9ÅÄÖåäö_.]))@(?:(?:offices|kontor)(?:\.[A-Za-zÅÄÖåäö0-9_.-]+)*|[A-Za-zÅÄÖåäö_][A-Za-z0-9ÅÄÖåäö_.-]*\.(?:KC|CS|team|reports|directReports|medarbetare|manager|chef|office|kontor|email|mail|epost|upn|role|roll|title|jobTitle|department|dept|avdelning|name|displayName|namn|handle))/gi;
   for (const m of str.matchAll(tokenRe)) {
    const match = m[0];
    if (evaluateSyncMathOrBuiltin(match, {constants: this._graphCatalog?.constants})?.matched) continue;
    if (!this.graphResolved.has(match)) uncached.push(match);
   }
   if (uncached.length) void this.resolveGraphTokensAsync(uncached);
  }
  return renderRichConceptHtml(str, {
   graphResolved: this.graphResolved,
   catalog: this._graphCatalog,
   getWidgetState: id => this.getWidgetStateValue(id),
   getRoomTimer: id => this.getRoomTimerValue(id),
   getRoomContext: () => this.getRoomContextValue()
  });
 }

 async uploadWorkspaceImage(file) {
  if (!file) return null;
  try {
   const fd = new FormData();
   fd.append('file', file);
   fd.append('title', String(file.name || 'Bild').replace(/\.[^.]+$/, ''));
   const hdrs = {...this.graphHeaders(), ...this.csrfHeaders()};
   delete hdrs['content-type'];
   const res = await fetch(`${this.apiBase}/api/workspace/media`, {
    method: 'POST',
    credentials: 'same-origin',
    headers: hdrs,
    body: fd
   });
   if (!res.ok) return null;
   const data = await res.json().catch(() => null);
   const asset = data?.asset || data;
   if (!asset?.url) return null;
   globalThis.dispatchEvent?.(new CustomEvent('concept-catalog-dirty'));
   void this.ensureGraphCatalog(true);
   return {url: asset.url, title: asset.title || file.name || 'Bild'};
  } catch {
   return null;
  }
 }

 async createImageCard(item, nearNote = null) {
  if (!this.doc || !this.me || !item?.url) return;
  const center = this.screenToWorld(this.viewport.clientWidth / 2, this.viewport.clientHeight / 2);
  const w = 280;
  const h = 220;
  const id = newId('n');
  const x = nearNote ? Math.round(nearNote.x + (nearNote.w || 220) + 24) : Math.round(center.x - w / 2);
  const y = nearNote ? Math.round(nearNote.y) : Math.round(center.y - h / 2);
  await this.op({
   type: 'note.create',
   id,
   kind: 'image',
   imageUrl: item.url,
   title: item.title || 'Bild',
   text: item.title || '',
   color: 'tone:0',
   tabId: this.activeTabId || 'tab_main',
   x,
   y,
   w,
   h
  });
 }

 getThemePreference() {
  if (this.hasAttribute('in-studio') || this.dataset?.view === 'embedded') {
   return normalizeStudioThemeId(
    this.localThemeOverride ||
     this.getAttribute('theme') ||
     this.doc?.settings?.theme ||
     STORE.getItem('emergens.studio.theme') ||
     STORE.getItem('emergens.board.theme') ||
     'space'
   );
  }
  return normalizeStudioThemeId(
   this.localThemeOverride ||
    this.doc?.settings?.theme ||
    this.getAttribute('theme') ||
    STORE.getItem('emergens.studio.theme') ||
    STORE.getItem('emergens.board.theme') ||
    'space'
  );
 }

 getQrPinned() {
  return STORE.getItem('emergens.board.qr.pinned') === '1';
 }

 setQrPinned(pinned) {
  STORE.setItem('emergens.board.qr.pinned', pinned ? '1' : '0');
  if (pinned) STORE.removeItem('emergens.board.qr.hidden');
  else STORE.setItem('emergens.board.qr.hidden', '1');
  const box = this.$?.('.qr-corner');
  if (box) box._done = false;
  this.renderQr?.();
 }

 getQrBackdrop() {
  const mode = STORE.getItem('emergens.board.qr.backdrop') || 'glass';
  return mode === 'solid' || mode === 'blur' ? mode : 'glass';
 }

 setQrBackdrop(mode) {
  const safe = mode === 'solid' || mode === 'blur' ? mode : 'glass';
  STORE.setItem('emergens.board.qr.backdrop', safe);
  const box = this.$?.('.qr-corner');
  if (box) box.dataset.backdrop = safe;
 }

 activePalette() {
  return getThemePaletteHexes(this.getThemePreference());
 }

 activeTextColors() {
  return getStudioTheme(this.getThemePreference()).mode === 'light' ? DARK_TEXT_COLORS : LIGHT_TEXT_COLORS;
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

 isAnonymizedView() {
  return Boolean(this.doc?.settings?.anonymous || this.localScreenAnonymous);
 }

 setLocalScreenAnonymous(enabled) {
  this.localScreenAnonymous = Boolean(enabled);
  STORE.setItem('emergens.board.anonScreen', this.localScreenAnonymous ? '1' : '0');
  const topbar = this.$?.('.topbar');
  if (topbar) topbar._sig = null;
  const drawer = this.$?.('.people-drawer');
  if (drawer) drawer._sig = null;
  this.queueRender();
  if (this.cursorEls) {
   this.updateCursors({});
  }
 }

 getParticipantsList() {
  if (!this.doc) return [];
  const key = `${this.doc.seq}|${this.rt?.peers?.size ?? 0}|${this.isAnonymizedView()}`;
  if (this._participantsKey !== key) {
   this._participantsKey = key;
   this._participantsCache = collectParticipants(this.doc, this.rt?.peers, this.me);
  }
  return this._participantsCache;
 }

 isSectionStacked(section) {
  if (!section) return false;
  return Boolean(section.stacked || this.localStackedSections.has(section.id));
 }

 sectionCardOrder(sectionId) {
  const tabId = this.activeTabId || 'tab_main';
  return Object.values(this.doc?.notes ?? {})
   .filter(n => !n.pinned && n.sectionId === sectionId && (n.tabId || 'tab_main') === tabId)
   .sort((a, b) => a.y - b.y || a.x - b.x || (a.id < b.id ? -1 : 1));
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
  const normalized = normalizeStudioThemeId(pref);
  this.localThemeOverride = normalized;
  STORE.setItem('emergens.studio.theme', normalized);
  STORE.setItem('emergens.board.theme', normalized);
  this.applyTheme({force: true});
  this.dispatchEvent(new CustomEvent('studio-theme-change', {bubbles: true, composed: true, detail: {theme: normalized}}));
  if (this.isAdmin && this.doc) {
   void this.op({type: 'board.settings', patch: {theme: normalized}});
  }
  const topbar = this.$?.('.topbar');
  if (topbar) topbar._sig = null;
  const dock = this.$?.('.dock');
  if (dock) dock._sig = null;
  this.renderTopbar();
  this.renderTabs();
  this.renderDock();
 }

 applyTheme({force = false} = {}) {
  const resolved = this.getThemePreference();
  if (!force && this._appliedThemeId === resolved) return;
  this._appliedThemeId = resolved;
  applyStudioTheme(this, resolved);
  if (this.boardEl) applyStudioTheme(this.boardEl, resolved);
  if (!this.hasAttribute('embed') && globalThis.document?.documentElement) {
   applyStudioTheme(document.documentElement, resolved);
  }
  const backdrop = this.$?.('.theme-backdrop');
  if (backdrop) {
   backdrop.innerHTML = renderThemeBackdrop(resolved);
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
  this.root.innerHTML = `<div class="suite-docbar"></div>
<div class="board" data-state="connecting" data-person-filter="off">
 <div class="theme-backdrop" aria-hidden="true"></div>
 <div class="watermark" aria-hidden="true" hidden><span></span></div>
 <div class="snow-layer" aria-hidden="true" hidden></div>
 <div class="viewport" tabindex="0" aria-label="Whiteboard-yta. Dubbelklicka för ny lapp.">
  <div class="world"><div class="sections"></div><div class="checkins"></div><div class="embeds"></div><svg class="connectors" aria-hidden="true"></svg><div class="clusters"></div><div class="notes"></div><div class="cursors"></div></div>
 </div>
 <div class="pinned-hud" aria-label="Fästa objekt på skärmen"></div>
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
 <div class="person-filter-bar" hidden></div>
 <button type="button" class="people-edge-tab" data-pd-toggle aria-label="Deltagare och bidrag" title="Visa deltagarlista och markera bidrag">${icon('user', 14)}<span>0</span></button>
 <aside class="people-drawer" role="complementary" aria-label="Deltagare och bidrag" data-open="false"></aside>
 <div class="stack-peek-pill" hidden></div>
 <div class="bulk-bar-wrap" hidden></div>
 <div class="lasso-overlay" hidden></div>
 <nav class="dock" aria-label="Verktyg"></nav>
 <div class="zoombar"><button data-z="-" aria-label="Zooma ut">−</button><button data-z="fit" class="zoom-level" aria-label="Visa allt">100%</button><button data-z="+" aria-label="Zooma in">+</button></div>
 <aside class="qr-corner" hidden></aside>
 <div class="layer"></div>
</div>`;
  this.$ = sel => this.root.querySelector(sel);
  this.docBarEl = this.$('.suite-docbar');
  this.boardEl = this.$('.board');
  attachToolStyles(this.root, {
   hrefs: [new URL('../../suite/suite.css', import.meta.url).href, new URL('./board.css', import.meta.url).href],
   revealEl: this.boardEl
  });
  this.viewport = this.$('.viewport');
  this.world = this.$('.world');
  this.pinnedHud = this.$('.pinned-hud');
  this.docBar = createDocumentBarController({
   mountEl: this.docBarEl,
   popoverHostEl: this.root,
   tool: 'whiteboard',
   getRoomId: () => this.boardId,
   getServer: () => this.server,
   getAdminKey: () => this.adminKey,
   getTicket: () => this.getAttribute('ticket') || '',
   getTitle: () => this.doc?.title || 'Concept | Board',
   getAccess: () => this.docAccess,
   getSaveState: () => this.saveState || 'saved',
   getShareUrl: () => this.getAttribute('share-url') || '',
   isAdmin: () => Boolean(this.isAdmin),
   onRename: title => {
    if (title && title !== this.doc?.title) {
     this.op({type: 'board.title', title});
     if (!this.hasAttribute('embed') && !this.hasAttribute('in-studio')) document.title = title;
     this.dispatchEvent(new CustomEvent('board-title-change', {detail: {title, boardId: this.boardId}, bubbles: true, composed: true}));
    }
   },
   onExport: () => openExport(this),
   onAccessChanged: access => {
    this.docAccess = access;
    this.docBar?.sync();
   },
   onToast: msg => toast(this.boardEl, msg)
  });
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
  this._onCommandCollect = e => this.handleCommandCollect(e);
  this.addEventListener(COMMAND_COLLECT_EVENT, this._onCommandCollect);
  this.addEventListener('focusin', this._onFocusIn);
  this.root.addEventListener('focusin', this._onFocusIn);
  this._onCopy = e => this.handleCopyEvent(e);
  this._onPaste = e => this.handleBoardPasteEvent(e);
  this._onGlobalClipboardKeyDown = e => {
   if (isEventInsideSuiteModal(e)) return;
   if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'c') {
    if (!isToolElementActiveForClipboard(this, e)) return;
    const selText = this.root?.getSelection?.()?.toString?.() || globalThis.getSelection?.()?.toString?.() || '';
    if (!selText.trim()) {
     this.copySelectedNotes(null);
    }
   }
  };
  globalThis.addEventListener('copy', this._onCopy, true);
  globalThis.addEventListener('paste', this._onPaste, true);
  globalThis.addEventListener('keydown', this._onGlobalClipboardKeyDown, true);
  this.bindCanvas();
  this.bindParticipantsDrawer();
  this.bindStackPeekAndBulk();
  this._detachMotionGuard?.();
  this._detachMotionGuard = attachPointerMotionGuard(this.boardEl);
  this._detachReviewToolbar = attachSelectionReviewToolbar(this.root, {
   tool: 'whiteboard',
   hostEl: this,
   getRoomId: () => this.boardId,
   getTargetForSelection: sel => {
    const noteEl = sel.anchorEl?.closest?.('.note[data-id]');
    const noteId = noteEl?.dataset?.id;
    const note = noteId ? this.doc?.notes?.[noteId] : null;
    if (!note) return null;
    return {
     targetType: 'board_note',
     targetId: noteId,
     anchorLabel: `Board · ${note.title || note.kind || 'Lapp'}`,
     authorName: note.author || null,
     authorId: note.authorId || null,
     currentUserName: this.me?.name || null,
     currentUserId: this.me?.id || null
    };
   }
  });
  this._unbindChips = bindConceptChipInteractions(this.root, {
   getCatalog: () => this._graphCatalog,
   canEdit: chipEl => {
    if (!this.doc || !this.me) return false;
    const noteId = chipEl?.closest?.('.note')?.dataset?.id;
    const note = noteId ? this.doc.notes?.[noteId] : null;
    return note ? canEdit(this.doc, note, this.me).ok : Boolean(this.isAdmin);
   },
   allowPollVote: () => canVoteInLiveWidgets(this.doc, this.me),
   getWidgetState: id => this.getWidgetStateValue(id),
   getRoomTimer: id => this.getRoomTimerValue(id),
   getRoomContext: () => this.getRoomContextValue(),
   onWidgetAction: act => this.handleWidgetAction(act),
   onNavigateRoom: roomUuid => {
    const ev = new CustomEvent('concept-open-room', {bubbles: true, composed: true, cancelable: true, detail: {roomUuid}});
    const notCancelled = this.dispatchEvent(ev);
    if (notCancelled && typeof globalThis.location?.assign === 'function') {
     globalThis.location.assign(`/c/r/${encodeURIComponent(roomUuid)}`);
    }
   },
   onOpenView: view => {
    this.dispatchEvent(new CustomEvent('concept-open-view', {bubbles: true, composed: true, detail: {view}}));
   },
   onPingPerson: payload => {
    this.dispatchEvent(
     new CustomEvent('concept-chat-ping', {
      bubbles: true,
      composed: true,
      detail: {
       ...payload,
       sourceLabel: `Board · ${this.doc?.title || 'Tavla'}`,
       quote: ''
      }
     })
    );
   },
   onConvertToText: ({chipEl, raw, plain, occurrence}) => {
    const noteEl = chipEl?.closest?.('.note[data-id]');
    const noteId = noteEl?.dataset?.id;
    const note = noteId ? this.doc?.notes?.[noteId] : null;
    if (!note || !canEdit(this.doc, note, this.me).ok) return;
    if (note.kind === 'ticket' && chipEl.closest?.('.ticket-title')) {
     this.op({type: 'note.update', id: noteId, patch: {title: convertTokenToPlainText(note.title, raw, plain, occurrence)}});
    } else {
     this.op({type: 'note.update', id: noteId, patch: {text: convertTokenToPlainText(note.text, raw, plain, occurrence)}});
    }
   },
   onUpdateToken: ({parentEditable, chipEl, oldRaw, newRaw, occurrence}) => {
    if (!oldRaw || oldRaw === newRaw) return;
    if (parentEditable && this.root?.activeElement === parentEditable) return;
    const noteEl = chipEl?.closest?.('.note[data-id]');
    const noteId = noteEl?.dataset?.id;
    const note = noteId ? this.doc?.notes?.[noteId] : null;
    if (!note || !canEdit(this.doc, note, this.me).ok) return;
    if (note.kind === 'ticket' && chipEl.closest?.('.ticket-title')) {
     const nextTitle = convertTokenToPlainText(note.title, oldRaw, newRaw, occurrence);
     if (nextTitle !== note.title) void this.op({type: 'note.update', id: noteId, patch: {title: nextTitle}});
    } else {
     const nextText = convertTokenToPlainText(note.text, oldRaw, newRaw, occurrence);
     if (nextText !== note.text) void this.op({type: 'note.update', id: noteId, patch: {text: nextText}});
    }
   }
  });
  this._searchCtrl = createSuiteSearchController({
   mountEl: this.boardEl,
   placeholder: 'Sök lappar, tickets, tabeller, sektioner…',
   types: [
    {id: 'all', label: 'Alla'},
    {id: 'note', label: 'Lapp'},
    {id: 'ticket', label: 'Ticket'},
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
   onClose: () => {
    this.applySearchState();
    this.viewport?.focus({preventScroll: true});
   }
  });
  this._detachTextFormat = attachUniversalTextFormatShortcuts(this.root, {
   shouldIgnore: isEventInsideSuiteModal,
   onObjectFormat: kind => {
    if (!this.doc) return false;
    const ids = this.selectedIds?.size ? [...this.selectedIds] : this.selected ? [this.selected] : [];
    let touched = false;
    for (const id of ids) {
     const note = this.doc.notes?.[id];
     if (!note || !canEdit(this.doc, note, this.me).ok || typeof note.text !== 'string') continue;
     const nextText = toggleMarkdownWholeText(note.text, kind);
     if (nextText !== note.text) {
      void this.op({type: 'note.update', id, patch: {text: nextText}});
      touched = true;
     }
    }
    return touched;
   }
  });
  this.root.addEventListener(
   'keydown',
   e => {
    if (isEventInsideSuiteModal(e)) return;
    if (e.key === 'Escape') {
     if (this.root.querySelector('.suite-ref-popover')) return;
     if (this.root.querySelector('.panel-backdrop, .modal-backdrop')) return;
     if (this.closeTopPopover()) {
      e.preventDefault();
      e.stopPropagation();
      this.viewport?.focus({preventScroll: true});
     }
    }
   },
   true
  );
  this.root.addEventListener('keydown', e => {
   if (isEventInsideSuiteModal(e)) return;
   if ((e.ctrlKey || e.metaKey) && e.altKey && !e.shiftKey && e.key.toLowerCase() === 'v') {
    e.preventDefault();
    e.stopPropagation();
    this.openClipboardHistory();
    return;
   }
   if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
    e.preventDefault();
    e.stopPropagation();
    this.openSearch();
    return;
   }
   if (e.key === '?' && !e.ctrlKey && !e.metaKey && !e.altKey) {
    const path = e.composedPath ? e.composedPath() : [e.target];
    const active = this.root.activeElement;
    const inText =
     (active && (active.matches?.('input, textarea, select, [contenteditable]') || active.isContentEditable)) ||
     path.some(n => n instanceof Element && (n.matches?.('input, textarea, select, [contenteditable]') || n.classList?.contains('embed-card')));
    if (inText) return;
    if (this.root.querySelector('.suite-ref-popover, .panel-backdrop, .modal-backdrop, .suite-context-menu, .suite-shortcuts-backdrop')) return;
    if (this.editing || this.editingSection) return;
    e.preventDefault();
    e.stopPropagation();
    openShortcutsModal(this.root, {tool: 'whiteboard'});
    return;
   }
   if (e.key === 'Escape') {
    if (this.root.querySelector('.suite-ref-popover') || this.root.querySelector('.panel-backdrop, .modal-backdrop')) return;
    if (this.editing) {
     e.preventDefault();
     e.stopPropagation();
     this.stopEdit();
     return;
    }
    const active = this.root.activeElement;
    if (active && (active.matches?.('input, textarea, select, [contenteditable]') || active.isContentEditable)) {
     e.preventDefault();
     e.stopPropagation();
     active.blur?.();
     this.viewport?.focus({preventScroll: true});
     return;
    }
    if (this.selectedIds.size > 0 || this.selected) {
     this.select(null);
     this.viewport?.focus({preventScroll: true});
    } else if (this.activeSectionId) {
     this.setActiveSection(null);
     this.viewport?.focus({preventScroll: true});
    }
   }
  });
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
  clearActiveClipboardTool(this);
  this.removeEventListener(COMMAND_COLLECT_EVENT, this._onCommandCollect);
  this.removeEventListener('focusin', this._onFocusIn);
  this.root?.removeEventListener?.('focusin', this._onFocusIn);
  if (this._onCopy) globalThis.removeEventListener('copy', this._onCopy, true);
  if (this._onPaste) globalThis.removeEventListener('paste', this._onPaste, true);
  if (this._onGlobalClipboardKeyDown) globalThis.removeEventListener('keydown', this._onGlobalClipboardKeyDown, true);
  this._unbindChips?.();
  this._unbindChips = null;
  this._liveTicker?.disconnect?.();
  this._liveTicker = null;
  this._detachReviewToolbar?.();
  this._detachReviewToolbar = null;
  this._detachTextFormat?.();
  this._detachTextFormat = null;
  this._detachMotionGuard?.();
  this._detachMotionGuard = null;
  if (Array.isArray(this._activeRefDetach)) {
   for (const fn of this._activeRefDetach) fn?.();
   this._activeRefDetach = [];
  }
  this._unbindHistory?.();
  this._unbindHistory = null;
  this.docBar?.destroy?.();
  this.docBar = null;
  this.rt?.close();
  this.rt = null;
  if (this._viewRaf) {
   cancelAnimationFrame(this._viewRaf);
   this._viewRaf = 0;
  }
  this.cancelSmoothZoom();
  clearTimeout(this._zoomIdleTimer);
  this._zoomIdleTimer = null;
  clearTimeout(this._fastFlushTimer);
  this._fastFlushTimer = null;
  this.boardEl?.classList.remove('is-zooming');
  this._vpResizeObs?.disconnect();
  this._vpResizeObs = null;
  clearInterval(this.clock);
  clearTimeout(this._drawerCloseTimer);
  clearTimeout(this._layoutAnimTimer);
  this._layoutAnimTimer = null;
  syncSmartGuidesOverlay(this.world, null);
  this.mediaQuery?.removeEventListener?.('change', this.onSystemTheme);
 }

 attributeChangedCallback(name, old, value) {
  if ((name === 'board' || name === 'room') && old && old !== value && this.isConnected) {
   this.rt?.close();
   this.start();
  }
  if (name === 'theme' && this.isConnected) {
   this.localThemeOverride = null;
   this.applyTheme();
   const topbar = this.$?.('.topbar');
   if (topbar) topbar._sig = null;
   const dock = this.$?.('.dock');
   if (dock) dock._sig = null;
   this.renderTopbar();
   this.renderDock();
  }
  if (name === 'watermark' && this.isConnected) this.renderWatermark();
 }

 // ---------- uppkoppling ----------

 async start() {
  const id = this.boardId;
  if (!id) return;
  this.loadLocalDevicePins();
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
  this.loadLocalDevicePins();
  const rt = connectRealtime({url: `${this.server.replace(/^http/, 'ws')}/ws`, room: this.boardId, hello, reducer});
  this.rt = rt;
  bindRemoteBatchUndo(rt, this.history, {
   getActorId: () => this.me?.id,
   onBatch: info => {
    if (info?.label) toast(this.boardEl, `✓ ${info.label} — Ctrl+Z ångrar`);
   }
  });
  rt.on('status', status => {
   this.boardEl.dataset.state = status;
   this.renderTopbar();
   this.renderTabs();
  });
  rt.on('welcome', (msg, initialDoc) => {
   this.me = msg.you;
   this.docAccess = msg?.meta?.access ?? this.docAccess;
   if (msg.session) SESSION.setItem(`emergens.board.session.${this.boardId}`, msg.session);
   if (hello.name) STORE.setItem('emergens.board.name', hello.name);
   if (initialDoc) {
    if (initialDoc.settings?.lastFx?.id) this.rememberFxId(initialDoc.settings.lastFx.id);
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
   this.checkIncomingFx(doc);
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
   this.renderParticipantsDrawer();
   this.updateOnlineChips();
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
  rt.on('patch', () => {
   if (!this.rt?.flushNow && (this.rt?.pendingCount ?? 0) === 0 && this.saveState === 'dirty') {
    this.saveState = 'saved';
    this.updateSaveBtn();
   }
  });
  rt.on('saveState', state => {
   const next = state || 'saved';
   clearTimeout(this._saveStateTimer);
   if (next === 'saving') {
    this._saveStateTimer = setTimeout(() => {
     if (this.saveState === 'dirty' || this.saveState === 'saving') {
      this.saveState = 'saving';
      this.updateSaveBtn();
     }
    }, 350);
    return;
   }
   this.saveState = next;
   this.updateSaveBtn();
  });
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

 buildUndoEntry(operation) {
  if (!this.doc || !operation?.type) return null;
  const run = opToRun => this.op(opToRun, {skipHistory: true});
  const t = operation.type;
  if (t === 'note.create') {
   return {
    undo: () => run({type: 'note.delete', id: operation.id}),
    redo: () => run(operation)
   };
  }
  if (t === 'note.delete') {
   const prev = this.doc.notes?.[operation.id];
   if (!prev) return null;
   const copy = {...prev};
   return {
    undo: () => run({type: 'note.create', ...copy}),
    redo: () => run(operation)
   };
  }
  if (t === 'note.update' && operation.patch) {
   const prev = this.doc.notes?.[operation.id];
   if (!prev) return null;
   const prevPatch = {};
   for (const key of Object.keys(operation.patch)) prevPatch[key] = prev[key];
   return {
    undo: () => run({type: 'note.update', id: operation.id, patch: prevPatch}),
    redo: () => run(operation)
   };
  }
  if (t === 'note.pick' || t === 'note.unpick') {
   return {
    undo: () => run({type: t === 'note.pick' ? 'note.unpick' : 'note.pick', id: operation.id}),
    redo: () => run(operation)
   };
  }
  if (t === 'section.create') {
   return {
    undo: () => run({type: 'section.delete', id: operation.id}),
    redo: () => run(operation)
   };
  }
  if (t === 'section.delete') {
   const prev = this.doc.sections?.[operation.id];
   if (!prev) return null;
   const copy = {...prev};
   const childNoteIds = Object.values(this.doc.notes ?? {})
    .filter(n => n.sectionId === prev.id)
    .map(n => n.id);
   return {
    undo: async () => {
     const r = await run({type: 'section.create', ...copy});
     for (const nid of childNoteIds) {
      await run({type: 'note.update', id: nid, patch: {sectionId: prev.id}});
     }
     return r?.ok !== false;
    },
    redo: () => run(operation)
   };
  }
  if (t === 'section.update' && operation.patch) {
   const prev = this.doc.sections?.[operation.id];
   if (!prev) return null;
   const prevPatch = {};
   for (const key of Object.keys(operation.patch)) prevPatch[key] = prev[key];
   return {
    undo: () => run({type: 'section.update', id: operation.id, patch: prevPatch}),
    redo: () => run(operation)
   };
  }
  if (t === 'connector.create') {
   return {
    undo: () => run({type: 'connector.delete', id: operation.id}),
    redo: () => run(operation)
   };
  }
  if (t === 'connector.delete') {
   const prev = this.doc.connectors?.[operation.id];
   if (!prev) return null;
   const copy = {...prev};
   return {
    undo: () => run({type: 'connector.create', ...copy}),
    redo: () => run(operation)
   };
  }
  if (t === 'connector.update' && operation.patch) {
   const prev = this.doc.connectors?.[operation.id];
   if (!prev) return null;
   const prevPatch = {};
   for (const key of Object.keys(operation.patch)) prevPatch[key] = prev[key];
   return {
    undo: () => run({type: 'connector.update', id: operation.id, patch: prevPatch}),
    redo: () => run(operation)
   };
  }
  if (t === 'tab.rename') {
   const prevTab = this.doc.settings?.tabs?.find(tab => tab.id === operation.id);
   if (!prevTab) return null;
   return {
    undo: () => run({type: 'tab.rename', id: operation.id, title: prevTab.title}),
    redo: () => run(operation)
   };
  }
  if (t === 'board.title') {
   const prevTitle = this.doc.title;
   return {
    undo: () => run({type: 'board.title', title: prevTitle}),
    redo: () => run(operation)
   };
  }
  if (t === 'board.settings' && operation.patch) {
   const prevPatch = {};
   for (const key of Object.keys(operation.patch)) prevPatch[key] = this.doc.settings?.[key];
   return {
    undo: () => run({type: 'board.settings', patch: prevPatch}),
    redo: () => run(operation)
   };
  }
  return null;
 }

 async undo() {
  if (!this.history.canUndo()) return false;
  const ok = await this.history.undo();
  if (ok) {
   this.render();
   toast(this.boardEl, 'Ångrade senaste ändringen.');
  }
  return ok;
 }

 async redo() {
  if (!this.history.canRedo()) return false;
  const ok = await this.history.redo();
  if (ok) {
   this.render();
   toast(this.boardEl, 'Gjorde om ändringen.');
  }
  return ok;
 }

 async op(operation, {skipHistory = false} = {}) {
  const undoEntry = skipHistory ? null : this.buildUndoEntry(operation);
  const result = await this.rt?.op?.(operation);
  if (result?.ok) {
   if (undoEntry) this.history.push(undoEntry);
   if (!this.rt?.flushNow) {
    this.saveState = (this.rt?.pendingCount ?? 0) > 0 ? 'dirty' : 'saved';
    this.updateSaveBtn();
   } else {
    this.saveState = 'dirty';
    this.updateSaveBtn();
    clearTimeout(this._fastFlushTimer);
    this._fastFlushTimer = setTimeout(() => {
     this._fastFlushTimer = null;
     if (typeof this.rt?.flushNow === 'function') {
      void Promise.resolve(this.rt.flushNow())
       .then(() => {
        this.saveState = 'saved';
        this.updateSaveBtn();
       })
       .catch(() => {});
     }
    }, 100);
   }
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
   this.renderTopbar();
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

 updateSaveBtn() {
  this.docBar?.sync();
  if (this.doc) syncIdleFooter(this.boardEl, this, 'whiteboard');
  const btn = this.$?.('.suite-save-btn');
  if (!btn) return;
  const st = this.saveState || 'saved';
  const ui = describeSaveState(st);
  btn.dataset.saveState = st;
  btn.title = ui.title;
  btn.setAttribute('aria-label', ui.title);
  btn.innerHTML = icon(st === 'saved' ? 'check' : 'save', 14);
 }

 async saveNow() {
  if (!this.rt) return false;
  clearTimeout(this._saveStateTimer);
  clearTimeout(this._fastFlushTimer);
  this._fastFlushTimer = null;
  if (typeof this.rt.flushNow === 'function') {
   this.saveState = 'saving';
   this.updateSaveBtn();
   try {
    await this.rt.flushNow();
    this.saveState = 'saved';
    this.updateSaveBtn();
    toast(this.boardEl, 'Sparat.');
    return true;
   } catch {
    this.saveState = 'dirty';
    this.updateSaveBtn();
    toast(this.boardEl, 'Kunde inte spara just nu.', {tone: 'warn'});
    return false;
   }
  }
  this.saveState = 'saved';
  this.updateSaveBtn();
  toast(this.boardEl, 'Allt synkat och sparat.');
  return true;
 }

 myColor() {
  if (this.doc?.settings.colorMode === 'assigned' && !this.isAdmin) return colorFor(this.me.id);
  const stored = STORE.getItem('emergens.board.color');
  const tone = resolveColorTone(stored);
  if (tone !== null) return `tone:${tone}`;
  const pal = this.activePalette();
  if (stored && pal.includes(stored)) return stored;
  return 'tone:0';
 }

 resetContainerScroll() {
  if (this.boardEl) {
   this.boardEl.scrollLeft = 0;
   this.boardEl.scrollTop = 0;
  }
  if (this.viewport) {
   this.viewport.scrollLeft = 0;
   this.viewport.scrollTop = 0;
  }
 }

 localScreenPinKey() {
  return `emergens.board.screenPins.${this.boardId || 'default'}`;
 }

 localQrKey() {
  return `emergens.board.localQr.${this.boardId || 'default'}`;
 }

 loadLocalDevicePins() {
  this.localScreenPins = new Map();
  try {
   const rawPins = JSON.parse(STORE.getItem(this.localScreenPinKey()) || '{}');
   if (rawPins && typeof rawPins === 'object') {
    for (const [id, box] of Object.entries(rawPins)) {
     if (box && typeof box === 'object' && Number.isFinite(Number(box.x)) && Number.isFinite(Number(box.y))) {
      this.localScreenPins.set(id, {
       x: Math.round(Number(box.x)),
       y: Math.round(Number(box.y)),
       w: Math.max(120, Math.round(Number(box.w) || 200)),
       h: Math.max(60, Math.round(Number(box.h) || 150))
      });
     }
    }
   }
  } catch {
   // ignoreras
  }
  this.localQr = null;
  try {
   const rawQr = JSON.parse(STORE.getItem(this.localQrKey()) || 'null');
   if (rawQr && typeof rawQr === 'object' && Number.isFinite(Number(rawQr.x)) && Number.isFinite(Number(rawQr.y))) {
    this.localQr = {
     x: Math.round(Number(rawQr.x)),
     y: Math.round(Number(rawQr.y)),
     w: Math.max(140, Math.round(Number(rawQr.w) || 210)),
     h: Math.max(160, Math.round(Number(rawQr.h) || 250))
    };
   }
  } catch {
   // ignoreras
  }
 }

 saveLocalScreenPins() {
  try {
   if (this.localScreenPins.size) STORE.setItem(this.localScreenPinKey(), JSON.stringify(Object.fromEntries(this.localScreenPins)));
   else STORE.removeItem(this.localScreenPinKey());
  } catch {
   // ignoreras
  }
 }

 saveLocalQr() {
  try {
   if (this.localQr) STORE.setItem(this.localQrKey(), JSON.stringify(this.localQr));
   else STORE.removeItem(this.localQrKey());
  } catch {
   // ignoreras
  }
 }

 getScreenPin(note) {
  if (!note?.id) return null;
  return this.localScreenPins.get(note.id) || null;
 }

 isLocalQrVisible() {
  return Boolean(this.localQr);
 }

 async toggleScreenPin(id) {
  const note = this.doc?.notes?.[id];
  if (!note || note.masked) return;
  const vpW = this.viewport?.clientWidth || 1200;
  const vpH = this.viewport?.clientHeight || 800;
  if (this.localScreenPins.has(id)) {
   this.localScreenPins.delete(id);
   this.saveLocalScreenPins();
   toast(this.boardEl, 'Lossad från din skärm.');
  } else {
   const scr = this.worldToScreen(note.x, note.y);
   const w = Math.max(140, Math.round(note.w || 200));
   const h = Math.max(80, Math.round(note.h || 150));
   const x = Math.max(12, Math.min(Math.max(12, vpW - w - 12), Math.round(scr.x)));
   const y = Math.max(64, Math.min(Math.max(64, vpH - h - 12), Math.round(scr.y)));
   this.localScreenPins.set(id, {x, y, w, h});
   this.saveLocalScreenPins();
   toast(this.boardEl, 'Fäst på din skärm – påverkar inte andra deltagare.');
  }
  this.render();
 }

 async toggleQrCard(show) {
  if (show) {
   const vpW = this.viewport?.clientWidth || 1200;
   const vpH = this.viewport?.clientHeight || 800;
   const w = 210;
   const h = 250;
   if (!this.localQr) {
    this.localQr = {x: Math.max(14, vpW - w - 16), y: Math.max(70, vpH - h - 22), w, h};
   } else {
    this.localQr = {
     ...this.localQr,
     x: Math.max(8, Math.min(Math.max(8, vpW - this.localQr.w - 8), this.localQr.x)),
     y: Math.max(60, Math.min(Math.max(60, vpH - this.localQr.h - 8), this.localQr.y))
    };
   }
   this.saveLocalQr();
   this.setQrPinned(false);
  } else {
   this.localQr = null;
   this.saveLocalQr();
   this.setQrPinned(false);
  }
  this.render();
 }

 async createNote({
  x,
  y,
  w: customW = null,
  h: customH = null,
  kind = 'note',
  shape = 'rect',
  text = '',
  title = '',
  headers,
  rows,
  checklist,
  color = null,
  pinned = false,
  screenPin = null,
  sectionId = null,
  edit = true
 } = {}) {
  if (!this.doc || !this.me) return;
  const center = this.screenToWorld(this.viewport.clientWidth / 2, this.viewport.clientHeight / 2);
  const w =
   customW ??
   (kind === 'qr'
    ? 210
    : kind === 'table'
      ? 460
      : kind === 'checklist'
        ? 300
        : kind === 'heading'
          ? 360
          : kind === 'text'
            ? 280
            : kind === 'ticket'
              ? 220
              : shape === 'cloud'
                ? 270
                : shape === 'diamond'
                  ? 280
                  : 200);
  const chkItems = kind === 'checklist' ? (Array.isArray(checklist) && checklist.length ? checklist : [{id: newId('chk'), text: '', done: false}]) : null;
  const tblRows = kind === 'table' ? (Array.isArray(rows) && rows.length ? rows : [['', '']]) : null;
  const h =
   customH ??
   (kind === 'qr'
    ? 250
    : kind === 'table'
      ? computeTableHeight(tblRows.length, 260, true)
      : kind === 'checklist'
        ? computeChecklistHeight(chkItems.length, 220)
        : kind === 'heading'
          ? 60
          : kind === 'text'
            ? 96
            : kind === 'ticket'
              ? 140
              : shape === 'cloud'
                ? 195
                : shape === 'diamond'
                  ? 260
                  : 150);
  const id = newId('n');
  const tabId = this.activeTabId || 'tab_main';
  const targetSecId = !screenPin
   ? sectionId ||
     (x !== undefined && y !== undefined
      ? Object.values(this.doc.sections || {})
         .filter(s => (s.tabId || 'tab_main') === tabId && x >= s.x && x <= s.x + s.w && y >= s.y && y <= s.y + s.h)
         .sort((a, b) => a.w * a.h - b.w * b.h)[0]?.id || null
      : this.activeSectionId)
   : null;
  const targetSec = targetSecId ? this.doc.sections?.[targetSecId] : null;
  // Om en sektion är aktiv och ingen exakt punkt angetts: placera i en ledig ruta inuti sektionen.
  const secSpot = !screenPin && x === undefined && y === undefined && targetSec ? findOpenSpotInSection(this.doc, targetSec.id, w, h) : null;
  const openSpot = !secSpot && !screenPin && kind === 'qr' && x === undefined && y === undefined ? findOpenSpot(this.doc, tabId, w, h, center) : null;
  // Lite slump så att lappar från dock-knappen inte hamnar exakt på varandra.
  const jitter = () => (x !== undefined ? 0 : Math.round(Math.random() * 60 - 30));
  const pos = secSpot
   ? {x: Math.round(secSpot.x), y: Math.round(secSpot.y)}
   : openSpot
     ? {x: Math.round(openSpot.x), y: Math.round(openSpot.y)}
     : {x: Math.round((x ?? center.x + jitter()) - w / 2), y: Math.round((y ?? center.y + jitter()) - h / 2)};
  if (x !== undefined && y !== undefined && targetSec) {
   const topPad = targetSec.hint ? 84 : 68;
   const minX = targetSec.w >= w + 24 ? targetSec.x + 12 : targetSec.x - w / 2 + 2;
   const maxX = targetSec.w >= w + 24 ? targetSec.x + targetSec.w - w - 12 : targetSec.x + targetSec.w - w / 2 - 2;
   const minY = targetSec.h >= h + topPad + 12 ? targetSec.y + topPad : targetSec.y - h / 2 + 2;
   const maxY = targetSec.h >= h + topPad + 12 ? targetSec.y + targetSec.h - h - 12 : targetSec.y + targetSec.h - h / 2 - 2;
   pos.x = Math.round(Math.max(minX, Math.min(maxX, pos.x)));
   pos.y = Math.round(Math.max(minY, Math.min(maxY, pos.y)));
  }
  const inheritSecColor =
   targetSec?.color &&
   targetSec.color !== 'tone:9' &&
   !(this.doc?.settings?.colorMode === 'assigned' && !this.isAdmin) &&
   (kind === 'note' || kind === 'ticket');
  const noteColor =
   color ??
   (kind === 'heading' || kind === 'text'
    ? '#18181b'
    : kind === 'table' || kind === 'checklist' || kind === 'qr'
      ? 'tone:0'
      : inheritSecColor
        ? targetSec.color
        : this.myColor());
  const opPayload = {
   type: 'note.create',
   id,
   kind,
   shape,
   text,
   title,
   color: noteColor,
   pinned,
   tabId,
   ...pos,
   w,
   h,
   ...(targetSec ? {sectionId: targetSec.id} : {}),
   ...(screenPin ? {screenPin} : {})
  };
  if (kind === 'table') {
   opPayload.headers = Array.isArray(headers) && headers.length ? headers : ['Kolumn 1', 'Kolumn 2'];
   opPayload.rows = tblRows;
  }
  if (kind === 'checklist') {
   opPayload.items = chkItems;
  }
  const r = await this.op(opPayload);
  if (r?.ok && edit && kind !== 'table' && kind !== 'checklist' && kind !== 'qr') {
   this.render();
   this.select(id);
   this.startEdit(id, {fresh: true});
  } else if (r?.ok && kind === 'checklist') {
   this.render();
   this.select(id);
   const firstId = opPayload.items[0]?.id;
   if (firstId) this.root.querySelector(`[data-bchk-text="${id}"][data-item-id="${firstId}"]`)?.focus({preventScroll: true});
  } else if (r?.ok && kind === 'table') {
   this.render();
   this.select(id);
   this.root.querySelector(`[data-btbl-cell="${id}"][data-row="0"][data-col="0"]`)?.focus({preventScroll: true});
  } else if (r?.ok) {
   this.render();
   this.select(id);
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
   color: 'tone:9',
   tabId: this.activeTabId || 'tab_main',
   x: spot.x,
   y: spot.y,
   w: 520,
   h: 600
  });
  if (r.ok) {
   const topLeft = this.worldToScreen(spot.x, spot.y);
   const botRight = this.worldToScreen(spot.x + 520, spot.y + 600);
   const vpW = this.viewport?.clientWidth || 1200;
   const vpH = this.viewport?.clientHeight || 800;
   if (botRight.x < 40 || topLeft.x > vpW - 40 || botRight.y < 60 || topLeft.y > vpH - 40) {
    this.centerOn({x: spot.x + 260, y: spot.y + 300, z: this.view.z}, true);
   }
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

 markZooming() {
  if (!this.boardEl) return;
  if (!this.boardEl.classList.contains('is-zooming')) this.boardEl.classList.add('is-zooming');
  clearTimeout(this._zoomIdleTimer);
  this._zoomIdleTimer = setTimeout(() => {
   this._zoomIdleTimer = null;
   this.boardEl?.classList.remove('is-zooming');
  }, 150);
 }

 cancelSmoothZoom() {
  if (this._zoomAnimRaf) {
   cancelAnimationFrame(this._zoomAnimRaf);
   this._zoomAnimRaf = 0;
  }
  this._zoomTarget = null;
  this._zoomLastTs = 0;
 }

 stepSmoothZoom(ts) {
  this._zoomAnimRaf = 0;
  const t = this._zoomTarget;
  if (!t) return;
  this.markZooming();
  const dt = Math.min(50, Math.max(4, ts - (this._zoomLastTs || ts)));
  this._zoomLastTs = ts;
  const alpha = 1 - Math.exp(-dt / 85);
  const curLog = Math.log(this.view.z);
  const targetLog = Math.log(t.z);
  const diff = targetLog - curLog;
  const done = Math.abs(diff) < 0.0008;
  const nextZ = done ? t.z : Math.exp(curLog + diff * alpha);
  this.view.z = nextZ;
  this.view.x = t.sx - t.wx * nextZ;
  this.view.y = t.sy - t.wy * nextZ;
  this.applyView(false);
  if (done) {
   this._zoomTarget = null;
   this._zoomLastTs = 0;
  } else {
   this._zoomAnimRaf = requestAnimationFrame(nextTs => this.stepSmoothZoom(nextTs));
  }
 }

 scheduleView() {
  if (this._viewRaf) return;
  this._viewRaf = requestAnimationFrame(() => {
   this._viewRaf = 0;
   this.applyView(false);
  });
 }

 applyView(animate = false) {
  if (this._viewRaf) {
   cancelAnimationFrame(this._viewRaf);
   this._viewRaf = 0;
  }
  const wantAnim = Boolean(animate);
  if (this._worldAnimated !== wantAnim) {
   this._worldAnimated = wantAnim;
   this.world.classList.toggle('animate', wantAnim);
  }
  this.world.style.transform = `translate3d(${this.view.x}px, ${this.view.y}px, 0) scale(${this.view.z})`;
  const pct = Math.round(this.view.z * 100);
  if (pct !== this._lastZoomPct) {
   this._lastZoomPct = pct;
   const lbl = this._zoomLabelEl || (this._zoomLabelEl = this.$('.zoom-level'));
   if (lbl) lbl.textContent = `${pct}%`;
  }
  if (this.dataset.theme === 'simple') {
   this.boardEl.style.setProperty('--grid', `${24 * this.view.z}px`);
   this.boardEl.style.setProperty('--gx', `${this.view.x}px`);
   this.boardEl.style.setProperty('--gy', `${this.view.y}px`);
  }
  const hasPinnedConn =
   this.localScreenPins.size > 0 &&
   this.doc?.connectors &&
   Object.values(this.doc.connectors).some(c => this.localScreenPins.has(c.fromId) || this.localScreenPins.has(c.toId));
  if (hasPinnedConn) this.renderConnectors();
  clearTimeout(this.viewTimer);
  this.viewTimer = setTimeout(() => this.rt?.presence({viewport: this.viewCenter()}), 80);
 }

 viewCenter() {
  const c = this.screenToWorld(this.viewport.clientWidth / 2, this.viewport.clientHeight / 2);
  return {x: Math.round(c.x), y: Math.round(c.y), z: Math.round(this.view.z * 100) / 100};
 }

 centerOn({x, y, z}, animate = true) {
  this.cancelSmoothZoom();
  this.view.z = Math.min(3, Math.max(0.1, z ?? this.view.z));
  this.view.x = this.viewport.clientWidth / 2 - x * this.view.z;
  this.view.y = this.viewport.clientHeight / 2 - y * this.view.z;
  this.applyView(animate);
 }

 zoomAt(factor, sx = this.viewport.clientWidth / 2, sy = this.viewport.clientHeight / 2, {raf = false} = {}) {
  this.cancelSmoothZoom();
  const before = this.screenToWorld(sx, sy);
  this.view.z = Math.min(3, Math.max(0.1, this.view.z * factor));
  this.view.x = sx - before.x * this.view.z;
  this.view.y = sy - before.y * this.view.z;
  if (raf) this.scheduleView();
  else this.applyView();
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
  let lasso = null;
  let pinch = null;
  if (typeof ResizeObserver === 'function' && !this._vpResizeObs) {
   this._vpResizeObs = new ResizeObserver(() => {
    this._vpRect = null;
   });
   this._vpResizeObs.observe(vp);
  }

  vp.addEventListener('dragstart', e => e.preventDefault());

  vp.addEventListener('pointerdown', e => {
   markActiveClipboardTool(this);
   if (e.target.closest('button, textarea, input, select, .popover, .timer-pop, .theme-pop, .stack-peek-pill')) return;
   if (e.button === 2) return;
   if (e.button === 1) e.preventDefault();
   clearTimeout(this._stackHoverTimer);
   this.hideStackPeek();
   pointers.set(e.pointerId, {x: e.clientX, y: e.clientY});
   if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    pinch = {dist: Math.hypot(a.x - b.x, a.y - b.y), z: this.view.z};
    this.cancelDrag();
    pan = null;
    lasso = null;
    this.updateLassoOverlay(null);
    vp.classList.remove('panning');
    return;
   }
   const noteEl = e.target.closest('.note');
   const embedEl = e.target.closest('.embed-card');
   const checkinEl = e.target.closest('.checkin-box');
   const sectionHeader = e.target.closest('.section-header');
   const sectionEl = e.target.closest('.section');
   const connHit = e.target.closest('.conn-hit');
   const resize = e.target.closest('.resize, .resize-e, .resize-s');
   const resizeAxis = resize?.classList.contains('resize-e') ? 'x' : resize?.classList.contains('resize-s') ? 'y' : 'both';
   this._vpRect = vp.getBoundingClientRect();
   this.lastActivityAt = Date.now();
   if (this.connectingFrom && e.button === 0) {
    const targetId = noteEl?.dataset.id || embedEl?.dataset.embedId || checkinEl?.dataset.checkin || sectionEl?.dataset.id || null;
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
   if ((e.ctrlKey || e.metaKey) && !e.shiftKey && (noteEl || embedEl || checkinEl || sectionEl) && e.button === 0) {
    const fromId = noteEl?.dataset.id || embedEl?.dataset.embedId || checkinEl?.dataset.checkin || sectionEl?.dataset.id;
    if (fromId) {
     this.localDrag = {
      kind: 'ctrl-connect',
      fromId,
      isNote: Boolean(noteEl),
      isSection: Boolean(sectionEl && !noteEl),
      pointerId: e.pointerId,
      captured: false,
      sx: e.clientX,
      sy: e.clientY,
      moved: false
     };
     return;
    }
   }
   if (noteEl && e.button === 0) {
    let targetNote = this.doc?.notes[noteEl.dataset.id];
    if (!targetNote) return;
    if (e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
     const vRect = this._vpRect || vp.getBoundingClientRect();
     const wPt = this.screenToWorld(e.clientX - vRect.left, e.clientY - vRect.top);
     const stack = notesAtPoint(this.doc?.notes, wPt.x, wPt.y, this.activeTabId || 'tab_main');
     const beneathId = nextStackedNoteId(stack, targetNote.id);
     const altStackBeneathId = beneathId && beneathId !== targetNote.id && this.doc?.notes[beneathId] ? beneathId : null;
     if (
      !resize &&
      this.canAddNotes() &&
      !targetNote.masked &&
      !this.getScreenPin(targetNote) &&
      canEdit(this.doc, targetNote, this.me).ok &&
      !e.target.closest('.c-chip, .c-hover-card') &&
      this.editing !== targetNote.id
     ) {
      if (this.selectedIds.size <= 1 || !this.selectedIds.has(targetNote.id)) {
       this.select(targetNote.id);
      }
      const tabId = this.activeTabId || 'tab_main';
      const sourceIds =
       this.selectedIds.size > 1 && this.selectedIds.has(targetNote.id)
        ? [...this.selectedIds].filter(sid => {
           const sn = this.doc?.notes?.[sid];
           return sn && (sn.tabId || 'tab_main') === tabId && !this.getScreenPin(sn) && !sn.masked && canEdit(this.doc, sn, this.me).ok;
          })
        : [targetNote.id];
      this.localDrag = {
       kind: 'note-clone',
       id: targetNote.id,
       sourceIds: sourceIds.length ? sourceIds : [targetNote.id],
       altStackBeneathId,
       pointerId: e.pointerId,
       captured: false,
       sx: e.clientX,
       sy: e.clientY,
       ox: targetNote.x,
       oy: targetNote.y,
       x: targetNote.x,
       y: targetNote.y,
       moved: false
      };
      return;
     }
     if (altStackBeneathId) {
      this.bringNoteToFront(altStackBeneathId);
      this.select(altStackBeneathId);
      return;
     }
    }
    if (e.shiftKey) {
     this.selectedIds = toggleSelection(this.selectedIds, targetNote.id, {additive: true});
     this.selected = this.selectedIds.size ? targetNote.id : null;
     this.rt?.presence({focusNote: this.selected ?? null});
     this.queueRender();
     return;
    }
    if (this.selectedIds.size <= 1 || !this.selectedIds.has(targetNote.id)) {
     this.select(targetNote.id);
    }
    if (e.target.closest('.c-chip, .c-hover-card, .b-timer-controls, .b-timer-editor')) return;
    if (this.editing === targetNote.id) return;
    const allowed = canEdit(this.doc, targetNote, this.me);
    if (!allowed.ok) {
     noteEl.classList.remove('shake');
     void noteEl.offsetWidth;
     noteEl.classList.add('shake');
     return;
    }
    const clickedText = Boolean(e.target.closest('.note-text, .ticket-title'));
    const editableKind = targetNote.kind === 'note' || targetNote.kind === 'ticket' || targetNote.kind === 'heading' || targetNote.kind === 'text';
    this.localDrag = {
     kind: resize ? 'note-resize' : 'note',
     axis: resizeAxis,
     id: targetNote.id,
     pointerId: e.pointerId,
     captured: false,
     sx: e.clientX,
     sy: e.clientY,
     ox: targetNote.x,
     oy: targetNote.y,
     ow: targetNote.w,
     oh: targetNote.h,
     x: targetNote.x,
     y: targetNote.y,
     w: targetNote.w,
     h: targetNote.h,
     clickEdit: Boolean(!resize && clickedText && editableKind && !targetNote.masked && !targetNote.collapsed),
     moved: false
    };
    return;
   }
   if (sectionHeader && this.isAdmin && e.button === 0) {
    const sid = sectionHeader.closest('.section')?.dataset.id;
    const section = sid ? this.doc.sections[sid] : null;
    if (sid) this.setActiveSection(sid);
    if (!section || this.editingSection === section.id) return;
    const sectionField = e.target.closest('.section-hint') ? 'hint' : e.target.closest('.section-title') ? 'title' : null;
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
     sectionField,
     moved: false
    };
    return;
   }
   if (sectionEl && e.button === 0 && !e.shiftKey) {
    this.setActiveSection(sectionEl.dataset.id);
   } else if (e.button === 0 && !sectionEl) {
    this.setActiveSection(null);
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
   if (e.target.closest('.embed-body')) return;
   if (e.shiftKey && e.button === 0) {
    const vRect = vp.getBoundingClientRect();
    lasso = {
     sx: e.clientX - vRect.left,
     sy: e.clientY - vRect.top,
     cx: e.clientX - vRect.left,
     cy: e.clientY - vRect.top,
     pointerId: e.pointerId
    };
    this.updateLassoOverlay(normalizeRect(lasso.sx, lasso.sy, lasso.cx, lasso.cy));
    return;
   }
   this.select(null);
   this.stopFollowing();
   pan = {sx: e.clientX, sy: e.clientY, x: this.view.x, y: this.view.y, pointerId: e.pointerId, captured: false, moved: false};
  });

  vp.addEventListener('pointermove', e => {
   const rect = this._vpRect && (this.localDrag || pan || lasso) ? this._vpRect : (this._vpRect = vp.getBoundingClientRect());
   const sx = e.clientX - rect.left;
   const sy = e.clientY - rect.top;
   if (Date.now() - this.lastActivityAt > 3000) this.lastActivityAt = Date.now();
   if (pointers.has(e.pointerId)) pointers.set(e.pointerId, {x: e.clientX, y: e.clientY});
   if (pinch && pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    const dist = Math.hypot(a.x - b.x, a.y - b.y);
    this.zoomAt((pinch.z * dist) / pinch.dist / this.view.z, (a.x + b.x) / 2 - rect.left, (a.y + b.y) / 2 - rect.top, {raf: true});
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
   if (!pan && !lasso && !this.localDrag && e.target.closest('.note')) {
    clearTimeout(this._stackHoverTimer);
    const ptWorld = {...world};
    const cx = e.clientX;
    const cy = e.clientY;
    this._stackHoverTimer = setTimeout(() => {
     const stack = notesAtPoint(this.doc?.notes, ptWorld.x, ptWorld.y, this.activeTabId || 'tab_main');
     if (stack.length >= 2) this.showStackPeek(stack, cx, cy);
    }, 650);
   } else if (this._stackHoverTimer && (!e.target.closest('.note') || pan || lasso || this.localDrag)) {
    clearTimeout(this._stackHoverTimer);
    this._stackHoverTimer = null;
   }
   if (lasso) {
    lasso.cx = sx;
    lasso.cy = sy;
    const sRect = normalizeRect(lasso.sx, lasso.sy, lasso.cx, lasso.cy);
    this.updateLassoOverlay(sRect);
    const wA = this.screenToWorld(sRect.left, sRect.top);
    const wB = this.screenToWorld(sRect.right, sRect.bottom);
    const wRect = normalizeRect(wA.x, wA.y, wB.x, wB.y);
    const tabId = this.activeTabId || 'tab_main';
    const tabNotes = Object.values(this.doc?.notes ?? {}).filter(n => (n.tabId || 'tab_main') === tabId);
    const hits = findIdsInRect(tabNotes, wRect);
    this.selectedIds = new Set(hits);
    this.selected = hits[hits.length - 1] ?? null;
    this.queueRender();
    return;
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
    this.cancelSmoothZoom();
    this.view.x = pan.x + (e.clientX - pan.sx);
    this.view.y = pan.y + (e.clientY - pan.sy);
    this.markZooming();
    this.scheduleView();
    return;
   }
  });

  if (this.pinnedHud) {
   this.pinnedHud.addEventListener('dragstart', e => e.preventDefault());
   this.pinnedHud.addEventListener('pointerdown', e => {
    if (e.target.closest('button:not([data-open-qr]), textarea, input, select, .popover, .timer-pop, .theme-pop')) return;
    if (e.button !== 0) return;
    this.hideStackPeek();
    const noteEl = e.target.closest('.note');
    if (!noteEl) return;
    const resize = e.target.closest('.resize, .resize-e, .resize-s');
    const resizeAxis = resize?.classList.contains('resize-e') ? 'x' : resize?.classList.contains('resize-s') ? 'y' : 'both';
    this._vpRect = vp.getBoundingClientRect();
    this.lastActivityAt = Date.now();
    const hudId = noteEl.dataset.id;
    if (hudId === '__local_qr__') {
     const sp = this.localQr || {x: 24, y: 72, w: 210, h: 250};
     this.localDrag = {
      kind: resize ? 'screen-note-resize' : 'screen-note',
      axis: resizeAxis,
      id: '__local_qr__',
      pointerId: e.pointerId,
      pointerTarget: this.pinnedHud,
      captured: false,
      sx: e.clientX,
      sy: e.clientY,
      ox: sp.x,
      oy: sp.y,
      ow: sp.w,
      oh: sp.h,
      x: sp.x,
      y: sp.y,
      w: sp.w,
      h: sp.h,
      clickEdit: false,
      moved: false
     };
     return;
    }
    if (this.connectingFrom) {
     const targetId = hudId;
     const fromId = this.connectingFrom;
     this.connectingFrom = null;
     this.renderConnectHint();
     if (targetId && targetId !== fromId) {
      this.op({type: 'connector.create', id: newId('c'), fromId, toId: targetId, routing: 'step', directed: true});
     }
     this.renderConnectors();
     return;
    }
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey) {
     if (hudId) {
      this.localDrag = {
       kind: 'ctrl-connect',
       fromId: hudId,
       isNote: true,
       pointerId: e.pointerId,
       pointerTarget: this.pinnedHud,
       captured: false,
       sx: e.clientX,
       sy: e.clientY,
       moved: false
      };
      return;
     }
    }
    const targetNote = this.doc?.notes[hudId];
    if (!targetNote) return;
    if (e.shiftKey) {
     this.selectedIds = toggleSelection(this.selectedIds, targetNote.id, {additive: true});
     this.selected = this.selectedIds.size ? targetNote.id : null;
     this.rt?.presence({focusNote: this.selected ?? null});
     this.queueRender();
     return;
    }
    if (this.selectedIds.size <= 1 || !this.selectedIds.has(targetNote.id)) {
     this.select(targetNote.id);
    }
    if (e.target.closest('.c-chip, .c-hover-card, .b-timer-controls, .b-timer-editor')) return;
    if (this.editing === targetNote.id) return;
    const allowed = canEdit(this.doc, targetNote, this.me);
    const clickedText = Boolean(e.target.closest('.note-text, .ticket-title'));
    const editableKind = targetNote.kind === 'note' || targetNote.kind === 'ticket' || targetNote.kind === 'heading' || targetNote.kind === 'text';
    const sp = this.getScreenPin(targetNote) || {x: 24, y: 72, w: targetNote.w, h: targetNote.h};
    this.localDrag = {
     kind: resize ? 'screen-note-resize' : 'screen-note',
     axis: resizeAxis,
     id: targetNote.id,
     pointerId: e.pointerId,
     pointerTarget: this.pinnedHud,
     captured: false,
     sx: e.clientX,
     sy: e.clientY,
     ox: sp.x,
     oy: sp.y,
     ow: sp.w,
     oh: sp.h,
     x: sp.x,
     y: sp.y,
     w: sp.w,
     h: sp.h,
     clickEdit: Boolean(!resize && clickedText && editableKind && allowed.ok && !targetNote.masked && !targetNote.collapsed),
     moved: false
    };
   });

   this.pinnedHud.addEventListener('click', e => {
    if (this.handleBoardTimerClick(e)) return;
    const closeLocalQr = e.target.closest('[data-local-qr-close]');
    if (closeLocalQr) {
     e.stopPropagation();
     void this.toggleQrCard(false);
     return;
    }
    const copyLocalQr = e.target.closest('[data-local-qr-copy]');
    if (copyLocalQr) {
     e.stopPropagation();
     const fallback = resolveShareInfo({
      roomId: this.boardId,
      tool: 'whiteboard',
      server: this.server,
      shareUrl: this.getAttribute('share-url') || '',
      code: this.getAttribute('room-code') || ''
     });
     const qrUrl = this.meta?.joinUrl || fallback.joinUrl;
     const qrCode = this.meta?.code || fallback.code;
     const plain = [this.doc?.title ? `QR · ${this.doc.title}` : 'QR-kod', qrCode ? `Kod: ${qrCode}` : '', qrUrl].filter(Boolean).join('\n');
     if (plain) void navigator.clipboard?.writeText?.(plain);
     pushCanvasSelection(
      [
       {
        kind: 'qr',
        title: this.doc?.title || 'QR-kod',
        text: '',
        qrUrl,
        qrCode,
        x: 0,
        y: 0,
        w: 220,
        h: 250
       }
      ],
      {sourceTool: 'whiteboard', sourceTitle: this.doc?.title || 'Board'}
     );
     toast(this.boardEl, 'QR-länk och kod kopierade till urklipp.');
     return;
    }
    const openQrBtn = e.target.closest('[data-open-qr]');
    if (openQrBtn) {
     if (this._suppressHudClick) {
      this._suppressHudClick = false;
      return;
     }
     e.stopPropagation();
     openShare(this);
     return;
    }
    const btn = e.target.closest('[data-act]');
    if (btn) {
     e.stopPropagation();
     this.noteAction(btn.dataset.act, btn.closest('.note')?.dataset.id, btn);
     return;
    }
    const scBtn = e.target.closest('[data-open-shortcut]');
    if (scBtn) {
     e.stopPropagation();
     const n = this.doc?.notes?.[scBtn.dataset.openShortcut];
     if (n?.shortcut) {
      this.dispatchEvent(
       new CustomEvent('studio-open-room', {
        bubbles: true,
        composed: true,
        detail: {tool: n.shortcut.targetTool, roomId: n.shortcut.targetRoomId, sliceId: n.shortcut.sliceId, label: n.shortcut.label}
       })
      );
     }
    }
   });

   this.pinnedHud.addEventListener('submit', e => {
    this.handleBoardTimerSubmit(e);
   });
   this.pinnedHud.addEventListener('keydown', e => {
    this.handleBoardTimerKeydown(e);
   });
   this.pinnedHud.addEventListener('dblclick', e => {
    if (
     e.target.closest(
      'button:not([data-open-qr]), input, textarea, select, [contenteditable], .note-tools, .reactions, .b-table-wrap, .b-chk-list, .b-card-actions, .b-timer-controls, .b-timer-editor'
     )
    )
     return;
    const noteEl = e.target.closest('.note');
    if (!noteEl) return;
    const note = this.doc?.notes?.[noteEl.dataset.id];
    if (note?.collapsed && canEdit(this.doc, note, this.me).ok) {
     this.op({type: 'note.update', id: note.id, patch: {collapsed: false}});
     return;
    }
    if (
     note &&
     !note.masked &&
     (note.kind === 'note' || note.kind === 'text' || note.kind === 'heading') &&
     extractSingleTimerToken(note.text) &&
     canEdit(this.doc, note, this.me).ok
    ) {
     this.openBoardTimerEditor(note.id, true);
     return;
    }
    if (note && note.kind !== 'table' && note.kind !== 'checklist' && note.kind !== 'qr' && canEdit(this.doc, note, this.me).ok) {
     this.startEdit(note.id);
    }
   });
  }

  const handleDragMove = e => {
   const d = this.localDrag;
   if (!d || d.pointerId !== e.pointerId) return;
   const screenDist = Math.hypot(e.clientX - d.sx, e.clientY - d.sy);
   if (!d.moved && screenDist < 6) return;
   if (!d.moved) {
    d.moved = true;
    if (d.kind === 'screen-note') this._suppressHudClick = true;
    if (d.kind === 'note' || d.kind === 'note-clone') {
     d.velocityTracker = createVelocityTracker();
     d.velocityTracker.push(d.sx, d.sy);
     d.prevSnap = {xKey: null, yKey: null};
     const tabId = this.activeTabId || 'tab_main';
     const isClone = d.kind === 'note-clone';
     const draggedIds = isClone ? new Set() : this.selectedIds.size > 1 && this.selectedIds.has(d.id) ? new Set(this.selectedIds) : new Set([d.id]);
     const vRect = this._vpRect || (this._vpRect = vp.getBoundingClientRect());
     const tl = this.screenToWorld(-400, -400);
     const br = this.screenToWorld((vRect.width || 1200) + 400, (vRect.height || 800) + 400);
     const cands = [];
     for (const n of Object.values(this.doc?.notes || {})) {
      if (!n || (n.tabId || 'tab_main') !== tabId) continue;
      if (draggedIds.has(n.id) || n.masked || this.getScreenPin(n)) continue;
      const nw = n.w || 200;
      const nh = this.noteEls.get(n.id)?.offsetHeight || n.h || 150;
      if (n.x + nw < tl.x || n.x > br.x || n.y + nh < tl.y || n.y > br.y) continue;
      cands.push({id: n.id, x: n.x, y: n.y, w: nw, h: nh, kind: 'item'});
     }
     for (const sec of Object.values(this.doc?.sections || {})) {
      if (!sec || (sec.tabId || 'tab_main') !== tabId) continue;
      const sw = sec.w || 400;
      const sh = sec.h || 300;
      if (sec.x + sw < tl.x || sec.x > br.x || sec.y + sh < tl.y || sec.y > br.y) continue;
      cands.push({id: `sec:${sec.id}`, x: sec.x, y: sec.y, w: sw, h: sh, kind: 'section'});
     }
     d.guideCandidates = cands;

     const boxIds = isClone
      ? d.sourceIds || [d.id]
      : this.selectedIds.size > 1 && this.selectedIds.has(d.id)
        ? [...this.selectedIds].filter(sid => {
           const sn = this.doc?.notes?.[sid];
           return sn && !this.getScreenPin(sn);
          })
        : [d.id];
     const boxes = boxIds
      .map(sid => {
       const sn = this.doc?.notes?.[sid];
       if (!sn) return null;
       return {
        x: sn.x,
        y: sn.y,
        w: sn.w || 200,
        h: this.noteEls.get(sid)?.offsetHeight || sn.h || 150
       };
      })
      .filter(Boolean);
     if (boxes.length) {
      const minX = Math.min(...boxes.map(b => b.x));
      const minY = Math.min(...boxes.map(b => b.y));
      const maxX = Math.max(...boxes.map(b => b.x + b.w));
      const maxY = Math.max(...boxes.map(b => b.y + b.h));
      d.dragBaseBox = {
       xOffset: minX - d.ox,
       yOffset: minY - d.oy,
       w: maxX - minX,
       h: maxY - minY
      };
     }
    }
    if (!d.captured) {
     d.captured = true;
     try {
      (d.pointerTarget || vp).setPointerCapture(e.pointerId);
     } catch {
      // ignoreras om pekaren redan släppts
     }
    }
   }
   const rect = this._vpRect || (this._vpRect = vp.getBoundingClientRect());
   if (d.kind === 'ctrl-connect') {
    const world = this.screenToWorld(e.clientX - rect.left, e.clientY - rect.top);
    this.connectingFrom = d.fromId;
    this.renderConnectorPreview(world.x, world.y);
    return;
   }
   if (d.kind === 'screen-note') {
    const dx = e.clientX - d.sx;
    const dy = e.clientY - d.sy;
    d.x = Math.round(Math.max(8, Math.min(Math.max(8, rect.width - d.ow), d.ox + dx)));
    d.y = Math.round(Math.max(8, Math.min(Math.max(8, rect.height - 44), d.oy + dy)));
    this.queueRender();
    return;
   }
   if (d.kind === 'screen-note-resize') {
    const dx = e.clientX - d.sx;
    const dy = e.clientY - d.sy;
    d.w = d.axis === 'y' ? d.ow : Math.round(Math.max(140, Math.min(720, d.ow + dx)));
    d.h = d.axis === 'x' ? d.oh : Math.round(Math.max(70, Math.min(720, d.oh + dy)));
    this.queueRender();
    return;
   }
   const dx = (e.clientX - d.sx) / this.view.z;
   const dy = (e.clientY - d.sy) / this.view.z;
   if (d.kind === 'note' || d.kind === 'note-clone') {
    d.velocityTracker?.push?.(e.clientX, e.clientY);
    const rawX = d.ox + dx;
    const rawY = d.oy + dy;
    if (d.dragBaseBox) {
     const altBypass = d.kind === 'note-clone' ? Boolean(e.ctrlKey || e.metaKey) : Boolean(e.altKey || e.ctrlKey || e.metaKey);
     const velocityPxPerSec = d.velocityTracker?.speedPxPerSec?.() || 0;
     const rawDragRect = {
      id: d.kind === 'note-clone' ? '__clone__' : this.selectedIds.size > 1 ? '__group__' : d.id,
      x: rawX + d.dragBaseBox.xOffset,
      y: rawY + d.dragBaseBox.yOffset,
      w: d.dragBaseBox.w,
      h: d.dragBaseBox.h
     };
     const guideRes = computeSmartGuides(rawDragRect, d.guideCandidates || [], {
      zoom: this.view.z || 1,
      velocityPxPerSec,
      altBypass,
      prevSnap: d.prevSnap,
      enableDock: true,
      dockGap: 12
     });
     d.prevSnap = guideRes.nextSnap;
     d.x = Math.round(rawX + guideRes.dx);
     d.y = Math.round(rawY + guideRes.dy);
     syncSmartGuidesOverlay(this.world, guideRes, {zoom: this.view.z || 1});
    } else {
     d.x = Math.round(rawX);
     d.y = Math.round(rawY);
    }
   } else if (d.kind === 'section' || d.kind === 'embed' || d.kind === 'checkin') {
    d.x = Math.round(d.ox + dx);
    d.y = Math.round(d.oy + dy);
   } else {
    const resizeNote = d.kind === 'note-resize' ? this.doc?.notes?.[d.id] : null;
    const isImgNote = resizeNote?.kind === 'image';
    const isTimerCard = Boolean(resizeNote && extractSingleTimerToken(resizeNote.text));
    const dims = computeResizedDimensions({
     startW: d.ow,
     startH: d.oh,
     dw: dx,
     dh: dy,
     minW: d.kind === 'note-resize' ? (isTimerCard ? 160 : 120) : 200,
     maxW: 1600,
     minH: d.kind === 'note-resize' ? (isTimerCard ? 96 : 44) : 160,
     maxH: 1400,
     axis: d.axis || 'both',
     lockAspect: Boolean(isImgNote && e.shiftKey)
    });
    d.w = dims.w;
    d.h = dims.h;
   }
   if (d.kind === 'note' || d.kind === 'section' || d.kind === 'embed' || d.kind === 'checkin') {
    const now = performance.now();
    if (!d.lastSig || now - d.lastSig >= 16) {
     d.lastSig = now;
     const payload = {id: d.id, x: d.x, y: d.y};
     if (d.kind === 'note' && this.selectedIds.size > 1 && this.selectedIds.has(d.id)) {
      const moveDx = d.x - d.ox;
      const moveDy = d.y - d.oy;
      payload.notes = [...this.selectedIds]
       .filter(sid => sid !== d.id && this.doc?.notes[sid] && !this.getScreenPin(this.doc.notes[sid]))
       .map(sid => ({id: sid, x: Math.round(this.doc.notes[sid].x + moveDx), y: Math.round(this.doc.notes[sid].y + moveDy)}));
     }
     this.rt?.signal('drag', payload);
    }
   }
   this.queueRender();
  };
  this.boardEl.addEventListener('pointermove', handleDragMove);

  const end = e => {
   pointers.delete(e.pointerId);
   if (pointers.size < 2) pinch = null;
   if (lasso && lasso.pointerId === e.pointerId) {
    lasso = null;
    this.updateLassoOverlay(null);
    this.queueRender();
   }
   if (pan && pan.pointerId === e.pointerId) {
    pan = null;
    vp.classList.remove('panning');
   }
   const d = this.localDrag;
   if (!d || d.pointerId !== e.pointerId) return;
   syncSmartGuidesOverlay(this.world, null);
   if (this._suppressHudClick)
    setTimeout(() => {
     this._suppressHudClick = false;
    }, 0);
   if (d.kind === 'ctrl-connect') {
    this.localDrag = null;
    if (!d.moved) {
     if (d.isNote) {
      const idsToCopy = this.selectedIds?.has?.(d.fromId) && this.selectedIds.size > 1 ? [...this.selectedIds] : [d.fromId];
      if (this.copySelectedNotes(null, {overrideNoteIds: idsToCopy})) {
       flashCopiedElement(this.noteEls.get(d.fromId) || this.pinnedHud?.querySelector?.(`.note[data-id="${d.fromId}"]`));
      }
     } else if (d.isSection) {
      if (this.copySelectedNotes(null, {overrideSectionId: d.fromId})) {
       flashCopiedElement(this.world?.querySelector?.(`.section[data-id="${d.fromId}"]`));
      }
     }
     return;
    }
    this.connectingFrom = null;
    const hitStack = this.root.elementsFromPoint ? this.root.elementsFromPoint(e.clientX, e.clientY) : [];
    const dropEl =
     hitStack.find(
      el => el.classList?.contains('note') || el.classList?.contains('embed-card') || el.classList?.contains('checkin-box') || el.classList?.contains('section')
     ) || e.target?.closest?.('.note, .embed-card, .checkin-box, .section');
    const targetId = dropEl?.dataset?.id || dropEl?.dataset?.embedId || dropEl?.dataset?.checkin || null;
    if (targetId && targetId !== d.fromId) {
     this.op({type: 'connector.create', id: newId('c'), fromId: d.fromId, toId: targetId, routing: 'step', directed: true});
    }
    this.renderConnectors();
    return;
   }
   if (!d.moved) {
    this.localDrag = null;
    if (d.kind === 'note-clone') {
     if (d.altStackBeneathId && this.doc?.notes[d.altStackBeneathId]) {
      this.bringNoteToFront(d.altStackBeneathId);
      this.select(d.altStackBeneathId);
      return;
     }
     return this.queueRender();
    }
    if ((d.kind === 'note' || d.kind === 'screen-note') && d.clickEdit) {
     this.startEdit(d.id);
     return;
    }
    if (d.kind === 'section' && d.sectionField && this.isAdmin) {
     this.startSectionEdit(d.id, d.sectionField);
     return;
    }
    return this.queueRender();
   }
   if (d.kind === 'note-clone') {
    const moveDx = d.x - d.ox;
    const moveDy = d.y - d.oy;
    const cloneOps = (d.sourceIds || [])
     .map(sid => this.doc?.notes?.[sid])
     .filter(Boolean)
     .map(sn => this.buildNoteCloneOp(sn, moveDx, moveDy));
    const newIds = cloneOps.map(o => o.id);
    this.localDrag = null;
    this.render();
    if (cloneOps.length) {
     void this.commitBatchOps(cloneOps, 'Klona kort').then(ok => {
      const created = newIds.filter(id => this.doc?.notes?.[id]);
      if (ok && created.length) {
       this.selectedIds = new Set(created);
       this.selected = created[created.length - 1];
       this.rt?.presence({focusNote: this.selected});
      }
      this.render();
     });
    }
    return;
   }
   if (d.kind === 'screen-note' || d.kind === 'screen-note-resize') {
    if (d.id === '__local_qr__') {
     const cur = this.localQr || {x: d.ox ?? 24, y: d.oy ?? 72, w: 210, h: 250};
     this.localQr = d.kind === 'screen-note' ? {x: d.x, y: d.y, w: d.ow, h: d.oh} : {x: cur.x, y: cur.y, w: d.w, h: d.h};
     this.saveLocalQr();
    } else {
     const cur = this.localScreenPins.get(d.id) || {x: d.ox ?? 24, y: d.oy ?? 72, w: d.ow ?? 200, h: d.oh ?? 150};
     this.localScreenPins.set(d.id, d.kind === 'screen-note' ? {x: d.x, y: d.y, w: d.ow, h: d.oh} : {x: cur.x, y: cur.y, w: d.w, h: d.h});
     this.saveLocalScreenPins();
    }
    this.localDrag = null;
    this.render();
    return;
   }
   const ops = [];
   if (d.kind === 'note') {
    const moveDx = d.x - d.ox;
    const moveDy = d.y - d.oy;
    const multiIds = this.selectedIds.size > 1 && this.selectedIds.has(d.id) ? [...this.selectedIds] : null;
    this.rt?.signal('drag', {id: d.id, end: true, ...(multiIds ? {notes: multiIds} : {})});
    if (multiIds) {
     const moveOps = [];
     for (const sid of multiIds) {
      const sn = this.doc?.notes[sid];
      if (!sn || !canEdit(this.doc, sn, this.me).ok || this.getScreenPin(sn)) continue;
      moveOps.push({type: 'note.update', id: sid, patch: {x: Math.round(sn.x + moveDx), y: Math.round(sn.y + moveDy)}});
     }
     if (moveOps.length) ops.push(this.commitBatchOps(moveOps, 'Flytta kort'));
    } else {
     ops.push(this.op({type: 'note.update', id: d.id, patch: {x: d.x, y: d.y}}));
    }
   } else if (d.kind === 'note-resize') ops.push(this.op({type: 'note.update', id: d.id, patch: {w: d.w, h: d.h}}));
   else if (d.kind === 'section') {
    this.rt?.signal('drag', {id: d.id, end: true});
    ops.push(this.op({type: 'section.update', id: d.id, patch: {x: d.x, y: d.y}}));
   } else if (d.kind === 'embed') {
    this.rt?.signal('drag', {id: d.id, end: true});
    ops.push(this.op({type: 'embed.update', id: d.id, patch: {x: d.x, y: d.y}}));
   } else if (d.kind === 'embed-resize') ops.push(this.op({type: 'embed.update', id: d.id, patch: {w: d.w, h: d.h}}));
   else if (d.kind === 'checkin') {
    this.rt?.signal('drag', {id: d.id, end: true});
    ops.push(this.op({type: 'checkin.update', id: d.id, patch: {x: d.x, y: d.y}}));
   } else if (d.kind === 'checkin-resize') ops.push(this.op({type: 'checkin.update', id: d.id, patch: {w: d.w, h: d.h}}));
   else ops.push(this.op({type: 'section.update', id: d.id, patch: {w: d.w, h: d.h}}));
   this.localDrag = null;
   this.render();
   if (ops.length) Promise.all(ops).then(() => this.render());
  };
  this.boardEl.addEventListener('pointerup', end);
  this.boardEl.addEventListener('pointercancel', end);
  vp.addEventListener('lostpointercapture', end);
  this.pinnedHud?.addEventListener('lostpointercapture', end);
  vp.addEventListener('pointerleave', () => this.rt?.cursor(null, null));

  const handleWheel = e => {
   const path = e.composedPath ? e.composedPath() : [e.target];
   if (path.some(el => el?.classList?.contains?.('mm-canvas'))) return;
   if (!e.ctrlKey && !e.metaKey) {
    const insideScrollable = path.some(
     el =>
      el?.classList?.contains?.('embed-body') ||
      el?.classList?.contains?.('pulse-body') ||
      el?.classList?.contains?.('pulse-stage') ||
      el?.classList?.contains?.('viz-crossword-wrap') ||
      el?.classList?.contains?.('note-text')
    );
    if (insideScrollable) {
     const canScroll = path.some(el => {
      if (!el || el === vp || el === this.pinnedHud || el === document || el === window || typeof globalThis.getComputedStyle !== 'function') return false;
      if (!(el instanceof Element)) return false;
      const st = getComputedStyle(el);
      const oy = st.overflowY;
      const ox = st.overflowX;
      if ((oy === 'auto' || oy === 'scroll') && el.scrollHeight > el.clientHeight + 1 && !e.shiftKey) {
       if ((e.deltaY > 0 && el.scrollTop + el.clientHeight < el.scrollHeight - 1) || (e.deltaY < 0 && el.scrollTop > 0)) return true;
      }
      const hDelta = e.deltaX !== 0 ? e.deltaX : e.shiftKey ? e.deltaY : 0;
      if ((ox === 'auto' || ox === 'scroll') && el.scrollWidth > el.clientWidth + 1 && hDelta !== 0) {
       if ((hDelta > 0 && el.scrollLeft + el.clientWidth < el.scrollWidth - 1) || (hDelta < 0 && el.scrollLeft > 0)) return true;
      }
      return false;
     });
     if (canScroll) return;
    }
   }
   e.preventDefault();
   this.lastActivityAt = Date.now();
   const rect = this._vpRect || (this._vpRect = vp.getBoundingClientRect());
   const scale = e.deltaMode === 1 ? 36 : e.deltaMode === 2 ? 400 : 1;
   const dx = e.deltaX * scale;
   const dy = e.deltaY * scale;
   const sx = e.clientX - rect.left;
   const sy = e.clientY - rect.top;
   const isTrackpadPinch = (e.ctrlKey || e.metaKey) && e.deltaMode === 0 && Math.abs(e.deltaY) < 40;
   const isMouseWheelZoom = e.deltaMode === 1 || e.deltaMode === 2 || e.ctrlKey || e.metaKey || (e.deltaX === 0 && Math.abs(e.deltaY) >= 40);
   if (isTrackpadPinch) {
    this.cancelSmoothZoom();
    const clampedDy = Math.max(-240, Math.min(240, dy));
    const factor = Math.exp(-clampedDy * 0.008);
    const before = this.screenToWorld(sx, sy);
    this.view.z = Math.min(3, Math.max(0.1, this.view.z * factor));
    this.view.x = sx - before.x * this.view.z;
    this.view.y = sy - before.y * this.view.z;
    this.markZooming();
    this.scheduleView();
   } else if (isMouseWheelZoom) {
    const clampedDy = Math.max(-240, Math.min(240, dy));
    const factor = Math.exp(-clampedDy * 0.0022);
    const curZ = this._zoomTarget ? this._zoomTarget.z : this.view.z;
    const nextZ = Math.min(3, Math.max(0.1, curZ * factor));
    const before = this.screenToWorld(sx, sy);
    this._zoomTarget = {z: nextZ, sx, sy, wx: before.x, wy: before.y};
    this.markZooming();
    if (!this._zoomAnimRaf) {
     this._zoomLastTs = performance.now();
     this._zoomAnimRaf = requestAnimationFrame(ts => this.stepSmoothZoom(ts));
    }
   } else {
    this.cancelSmoothZoom();
    this.view.x -= dx;
    this.view.y -= dy;
    this.markZooming();
    this.scheduleView();
   }
   this.stopFollowing();
  };
  vp.addEventListener('wheel', handleWheel, {passive: false});
  this.pinnedHud?.addEventListener('wheel', handleWheel, {passive: false});

  vp.addEventListener('dblclick', e => {
   const stack = this.root.elementsFromPoint ? this.root.elementsFromPoint(e.clientX, e.clientY) : [];
   const hit = sel => e.target.closest(sel) || stack.find(el => el.matches?.(sel) || el.closest?.(sel))?.closest?.(sel) || null;
   if (
    hit(
     'button, input, textarea, select, label, [contenteditable], .note-tools, .reactions, .popover, .timer-pop, .theme-pop, .checkin-box, .embed-card, .embed-body, .embed-head, .b-table-wrap, .b-chk-list, .b-card-actions, .b-timer-controls, .b-timer-editor, .section-deck-bar, .resize, .resize-e, .resize-s'
    )
   )
    return;
   const noteEl = hit('.note');
   if (noteEl) {
    const note = this.doc?.notes[noteEl.dataset.id];
    if (note?.collapsed && canEdit(this.doc, note, this.me).ok) {
     this.op({type: 'note.update', id: note.id, patch: {collapsed: false}});
     return;
    }
    if (note?.kind === 'image' && note.imageUrl) {
     openMediaViewer(this.root, {src: note.imageUrl, title: note.title || 'Bild', caption: note.text || ''});
     return;
    }
    if (
     note &&
     !note.masked &&
     (note.kind === 'note' || note.kind === 'text' || note.kind === 'heading') &&
     extractSingleTimerToken(note.text) &&
     canEdit(this.doc, note, this.me).ok
    ) {
     this.openBoardTimerEditor(note.id, true);
     return;
    }
    if (note && note.kind !== 'table' && note.kind !== 'checklist' && note.kind !== 'qr' && canEdit(this.doc, note, this.me).ok) this.startEdit(note.id);
    return;
   }
   const hintEl = hit('.section-hint');
   if (hintEl && this.isAdmin) return this.startSectionEdit(hintEl.closest('.section').dataset.id, 'hint');
   const titleEl = hit('.section-title');
   if (titleEl && this.isAdmin) return this.startSectionEdit(titleEl.closest('.section').dataset.id, 'title');
   if (hit('.section-header')) return;
   const secEl = hit('.section');
   const secId = secEl?.dataset?.id || null;
   if (secId) this.setActiveSection(secId);
   const rect = vp.getBoundingClientRect();
   const w = this.screenToWorld(e.clientX - rect.left, e.clientY - rect.top);
   this.createNote({x: w.x, y: w.y, ...(secId ? {sectionId: secId} : {})});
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
    if (!this.selectedIds.has(note.id)) this.select(note.id);
    const tabId = this.activeTabId || 'tab_main';
    const layoutNotes = [...this.selectedIds]
     .map(id => this.doc?.notes?.[id])
     .filter(n => n && (n.tabId || 'tab_main') === tabId && !this.getScreenPin(n) && canEdit(this.doc, n, this.me).ok);
    const xferItems = this.noteToTransferItems(note);
    openContextMenu(this.root, {
     x: e.clientX,
     y: e.clientY,
     title: note.title || (note.kind === 'table' ? 'Tabell' : note.kind === 'checklist' ? 'Checklista' : 'Lapp'),
     items: [
      ...(layoutNotes.length >= 2
       ? [
          {header: 'Magisk layout'},
          {label: '✨ Strukturera', onSelect: () => void this.runBoardSpatialLayout('tidy', layoutNotes)},
          {label: '🧲 Fös ihop', onSelect: () => void this.runBoardSpatialLayout('pack', layoutNotes)},
          {label: '↔ Separera', onSelect: () => void this.runBoardSpatialLayout('spread', layoutNotes)},
          {divider: true}
         ]
       : []),
      {header: `Skicka till ${suiteName()}-flik`},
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
    tblTimer = setTimeout(() => void this.op({type: 'note.update', id: nid, patch}), 80);
    return;
   }
   if (target.dataset.bchkText) {
    const nid = target.dataset.bchkText;
    const itemId = target.dataset.itemId;
    const note = this.doc?.notes?.[nid];
    if (!note || !canEdit(this.doc, note, this.me).ok) return;
    const items = (note.items || note.checklist || []).map(it => (it.id === itemId ? {...it, text: target.value} : it));
    clearTimeout(tblTimer);
    tblTimer = setTimeout(() => void this.op({type: 'note.update', id: nid, patch: {items}}), 80);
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

  vp.addEventListener('keydown', async e => {
   if (this.handleBoardTimerKeydown(e)) return;
   const target = e.target;
   if (
    target instanceof HTMLInputElement &&
    (target.dataset.btblCell ||
     target.dataset.btblGhost ||
     target.dataset.btblTitle ||
     target.dataset.btblHdr ||
     target.dataset.bchkTitle ||
     target.dataset.bchkText) &&
    (((e.ctrlKey || e.metaKey) && e.key === 'Enter') || e.key === 'Escape')
   ) {
    if (this.root.querySelector('.suite-ref-popover')) return;
    e.preventDefault();
    e.stopPropagation();
    target.blur();
    this.viewport?.focus({preventScroll: true});
    return;
   }
   if (target instanceof HTMLInputElement && target.dataset.btblCell) {
    const nid = target.dataset.btblCell;
    const ri = Number(target.dataset.row);
    const ci = Number(target.dataset.col);
    const note = this.doc?.notes?.[nid];
    if (!note || !canEdit(this.doc, note, this.me).ok) return;
    const hdrs = Array.isArray(note.headers) && note.headers.length ? note.headers : ['Kolumn 1', 'Kolumn 2'];
    const rows = (Array.isArray(note.rows) && note.rows.length ? note.rows : [hdrs.map(() => '')]).map(r => [...r]);
    if (!rows[ri]) rows[ri] = hdrs.map(() => '');
    rows[ri][ci] = target.value;
    if (e.key === 'Tab' && !e.shiftKey && ri === rows.length - 1 && ci === hdrs.length - 1) {
     e.preventDefault();
     e.stopPropagation();
     clearTimeout(tblTimer);
     rows.push(hdrs.map(() => ''));
     const nextH = computeTableHeight(rows.length, note.h, true);
     this._forceNoteRenderId = nid;
     await this.op({type: 'note.update', id: nid, patch: {rows, h: nextH}});
     this.render();
     this.root.querySelector(`[data-btbl-cell="${nid}"][data-row="${ri + 1}"][data-col="0"]`)?.focus({preventScroll: true});
     return;
    }
    if (e.key === 'Enter' && !e.shiftKey) {
     e.preventDefault();
     e.stopPropagation();
     clearTimeout(tblTimer);
     if (ri + 1 >= rows.length) {
      rows.push(hdrs.map(() => ''));
      const nextH = computeTableHeight(rows.length, note.h, true);
      this._forceNoteRenderId = nid;
      await this.op({type: 'note.update', id: nid, patch: {rows, h: nextH}});
      this.render();
     } else {
      await this.op({type: 'note.update', id: nid, patch: {rows}});
     }
     this.root.querySelector(`[data-btbl-cell="${nid}"][data-row="${ri + 1}"][data-col="${ci}"]`)?.focus({preventScroll: true});
     return;
    }
   }
   if (target instanceof HTMLInputElement && target.dataset.btblGhost) {
    const nid = target.dataset.btblGhost;
    const ci = Number(target.dataset.col);
    const note = this.doc?.notes?.[nid];
    if (!note || !canEdit(this.doc, note, this.me).ok) return;
    if (e.key === 'Enter' || (e.key === 'Tab' && !e.shiftKey && target.value.trim() !== '')) {
     e.preventDefault();
     e.stopPropagation();
     clearTimeout(tblTimer);
     const hdrs = Array.isArray(note.headers) && note.headers.length ? note.headers : ['Kolumn 1', 'Kolumn 2'];
     const rows = (Array.isArray(note.rows) && note.rows.length ? note.rows : []).map(r => [...r]);
     const newRow = hdrs.map((_, idx) => (idx === ci ? target.value : ''));
     const nextRi = rows.length;
     rows.push(newRow);
     const nextH = computeTableHeight(rows.length, note.h, true);
     this._forceNoteRenderId = nid;
     await this.op({type: 'note.update', id: nid, patch: {rows, h: nextH}});
     this.render();
     const nextCol = e.key === 'Tab' && ci + 1 < hdrs.length ? ci + 1 : ci;
     this.root.querySelector(`[data-btbl-cell="${nid}"][data-row="${nextRi}"][data-col="${nextCol}"]`)?.focus({preventScroll: true});
     return;
    }
   }
   if (target instanceof HTMLInputElement && target.dataset.bchkTitle) {
    if (e.key === 'Enter' && !e.shiftKey) {
     e.preventDefault();
     e.stopPropagation();
     const nid = target.dataset.bchkTitle;
     const note = this.doc?.notes?.[nid];
     if (note && canEdit(this.doc, note, this.me).ok && target.value !== (note.title || '')) {
      clearTimeout(tblTimer);
      await this.op({type: 'note.update', id: nid, patch: {title: target.value}});
     }
     this.root.querySelector(`[data-bchk-text="${nid}"]`)?.focus({preventScroll: true});
    }
    return;
   }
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
     const nextH = computeChecklistHeight(nextList.length, note.h);
     this._forceNoteRenderId = nid;
     await this.op({type: 'note.update', id: nid, patch: {items: nextList, h: nextH}});
     this.render();
     this.root.querySelector(`[data-bchk-text="${nid}"][data-item-id="${nextId}"]`)?.focus({preventScroll: true});
     return;
    }
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && !e.altKey) {
     const inputs = [...(target.closest('.b-chk-list')?.querySelectorAll('[data-bchk-text]') ?? [])];
     const pos = inputs.indexOf(target);
     const nextEl = pos >= 0 ? inputs[e.key === 'ArrowDown' ? pos + 1 : pos - 1] : null;
     if (nextEl) {
      e.preventDefault();
      e.stopPropagation();
      nextEl.focus({preventScroll: true});
     }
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
     this._forceNoteRenderId = nid;
     await this.op({type: 'note.update', id: nid, patch: {items: nextList}});
     this.render();
     if (prevId) this.root.querySelector(`[data-bchk-text="${nid}"][data-item-id="${prevId}"]`)?.focus({preventScroll: true});
    }
   }
  });

  vp.addEventListener('focusout', e => {
   const target = e.target;
   if (!(target instanceof HTMLInputElement)) return;
   if (target.dataset.bchkText) {
    const nid = target.dataset.bchkText;
    const itemId = target.dataset.itemId;
    const note = this.doc?.notes?.[nid];
    if (!note || !canEdit(this.doc, note, this.me).ok) return;
    const list = note.items || note.checklist || [];
    const cur = list.find(it => it.id === itemId);
    if (cur && cur.text !== target.value) {
     clearTimeout(tblTimer);
     const items = list.map(it => (it.id === itemId ? {...it, text: target.value} : it));
     void this.op({type: 'note.update', id: nid, patch: {items}});
    }
   } else if (target.dataset.bchkTitle || target.dataset.btblTitle) {
    const nid = target.dataset.bchkTitle || target.dataset.btblTitle;
    const note = this.doc?.notes?.[nid];
    if (note && canEdit(this.doc, note, this.me).ok && (note.title || '') !== target.value) {
     clearTimeout(tblTimer);
     void this.op({type: 'note.update', id: nid, patch: {title: target.value}});
    }
   } else if (target.dataset.btblGhost && target.value.trim() !== '') {
    const nid = target.dataset.btblGhost;
    const ci = Number(target.dataset.col);
    const note = this.doc?.notes?.[nid];
    if (note && canEdit(this.doc, note, this.me).ok) {
     clearTimeout(tblTimer);
     const hdrs = Array.isArray(note.headers) && note.headers.length ? note.headers : ['Kolumn 1', 'Kolumn 2'];
     const rows = (Array.isArray(note.rows) && note.rows.length ? note.rows : []).map(r => [...r]);
     rows.push(hdrs.map((_, idx) => (idx === ci ? target.value : '')));
     const nextH = computeTableHeight(rows.length, note.h, true);
     this._forceNoteRenderId = nid;
     void this.op({type: 'note.update', id: nid, patch: {rows, h: nextH}});
    }
   }
  });

  vp.addEventListener('submit', e => {
   this.handleBoardTimerSubmit(e);
  });

  vp.addEventListener('click', async e => {
   if (this.handleBoardTimerClick(e)) return;
   const openQrBtn = e.target.closest('[data-open-qr]');
   if (openQrBtn) {
    e.stopPropagation();
    openShare(this);
    return;
   }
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
     const nextH = computeTableHeight(rows.length, note.h, true);
     this._forceNoteRenderId = nid;
     await this.op({type: 'note.update', id: nid, patch: {rows, h: nextH}});
     this.render();
     this.root.querySelector(`[data-btbl-cell="${nid}"][data-row="${nextIdx}"][data-col="0"]`)?.focus({preventScroll: true});
    } else if (act === 'tbl-add-col') {
     const nextCol = (note.headers || []).length;
     const headers = [...(note.headers || []), `Kol ${nextCol + 1}`];
     const rows = (note.rows || []).map(r => [...r, '']);
     this._forceNoteRenderId = nid;
     await this.op({type: 'note.update', id: nid, patch: {headers, rows}});
     this.render();
     const hInp = this.root.querySelector(`[data-btbl-hdr="${nid}"][data-col="${nextCol}"]`);
     hInp?.focus({preventScroll: true});
     hInp?.select();
    } else if (act === 'tbl-del-row' && (note.rows || []).length > 1) {
     const ri = Number(cardActEl.dataset.row);
     const rows = (note.rows || []).filter((_, i) => i !== ri);
     const nextH = computeTableHeight(rows.length, 260, true);
     this._forceNoteRenderId = nid;
     await this.op({type: 'note.update', id: nid, patch: {rows, h: nextH}});
     this.render();
    } else if (act === 'tbl-del-col' && (note.headers || []).length > 1) {
     const ci = Number(cardActEl.dataset.col);
     const headers = (note.headers || []).filter((_, i) => i !== ci);
     const rows = (note.rows || []).map(r => r.filter((_, i) => i !== ci));
     this._forceNoteRenderId = nid;
     await this.op({type: 'note.update', id: nid, patch: {headers, rows}});
     this.render();
    } else if (act === 'chk-add') {
     const nextId = newId('chk');
     const items = [...(note.items || note.checklist || []), {id: nextId, text: '', done: false}];
     const nextH = computeChecklistHeight(items.length, note.h);
     clearTimeout(tblTimer);
     this._forceNoteRenderId = nid;
     await this.op({type: 'note.update', id: nid, patch: {items, h: nextH}});
     this.render();
     this.root.querySelector(`[data-bchk-text="${nid}"][data-item-id="${nextId}"]`)?.focus({preventScroll: true});
    } else if (act === 'chk-del' && (note.items || note.checklist || []).length > 1) {
     const itemId = cardActEl.dataset.itemId;
     const items = (note.items || note.checklist || []).filter(it => it.id !== itemId);
     clearTimeout(tblTimer);
     this._forceNoteRenderId = nid;
     await this.op({type: 'note.update', id: nid, patch: {items}});
     this.render();
    }
    return;
   }
   const btn = e.target.closest('[data-act]');
   if (btn) this.noteAction(btn.dataset.act, btn.closest('.note')?.dataset.id, btn);
   const scBtn = e.target.closest('[data-open-shortcut]');
   if (scBtn) {
    e.stopPropagation();
    const n = this.doc?.notes?.[scBtn.dataset.openShortcut];
    if (n?.shortcut) {
     this.dispatchEvent(
      new CustomEvent('studio-open-room', {
       bubbles: true,
       composed: true,
       detail: {tool: n.shortcut.targetTool, roomId: n.shortcut.targetRoomId, sliceId: n.shortcut.sliceId, label: n.shortcut.label}
      })
     );
    }
   }
  });

  vp.addEventListener('keydown', e => {
   if (isEventInsideSuiteModal(e)) return;
   this.lastActivityAt = Date.now();
   if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
    e.preventDefault();
    e.stopPropagation();
    this.openSearch();
    return;
   }
   if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    e.stopPropagation();
    openInserter(this);
    return;
   }
   const path = e.composedPath ? e.composedPath() : [e.target];
   if (
    e.target?.closest?.('.embed-card, textarea, input, select, [contenteditable]') ||
    path.some(n => n instanceof Element && (n.matches?.('textarea, input, select, [contenteditable]') || n.classList?.contains('embed-card')))
   ) {
    return;
   }
   if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'd') {
    e.preventDefault();
    e.stopPropagation();
    void this.duplicateSelectedNotes();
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
   } else if ((e.key === 'Delete' || e.key === 'Backspace') && this.selectedIds.size > 1) {
    e.preventDefault();
    void this.bulkDeleteSelected();
   } else if ((e.key === 'Delete' || e.key === 'Backspace') && id) {
    this.noteAction('delete', id);
   } else if (e.key === 'Enter' && id) {
    e.preventDefault();
    this.startEdit(id);
   } else if (e.key === 'Escape') {
    this.hideStackPeek();
    if (this._searchCtrl?.isOpen()) {
     this._searchCtrl.close();
    } else if (this.highlightPersonId) {
     this.togglePersonHighlight(null);
    } else if (this.connectingFrom) {
     this.connectingFrom = null;
     this.renderConnectHint();
     this.renderConnectors();
    } else if (this.selectedConnector) {
     this.selectedConnector = null;
     this.renderConnBar();
     this.renderConnectors();
    } else if (this.selectedIds.size > 0 || this.selected) {
     this.select(null);
    } else if (this.activeSectionId) {
     this.setActiveSection(null);
    }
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
  this._unbindHistory = bindHistoryShortcuts(this.boardEl, {
   onUndo: () => this.undo(),
   onRedo: () => this.redo(),
   onSave: () => this.saveNow()
  });
 }

 cancelDrag() {
  syncSmartGuidesOverlay(this.world, null);
  this.localDrag = null;
  this.viewport?.classList.remove('panning');
  this.queueRender();
 }

 select(id) {
  if (this.selected === id && (id ? this.selectedIds.size === 1 && this.selectedIds.has(id) : this.selectedIds.size === 0)) return;
  if (this.editing && this.editing !== id) this.stopEdit();
  this.selected = id;
  this.selectedIds = id ? new Set([id]) : new Set();
  this.rt?.presence({focusNote: id ?? null});
  this.queueRender();
 }

 openSearch() {
  this._searchCtrl?.open();
 }

 openFinder() {
  openInserter(this);
 }

 copySelectedNotes(e = null, {overrideNoteIds = null, overrideSectionId = null, silentToast = false} = {}) {
  if (!this.doc || this.editing) return false;
  const tabId = this.activeTabId || 'tab_main';
  const rawIds = Array.isArray(overrideNoteIds) ? overrideNoteIds : this.selectedIds?.size ? [...this.selectedIds] : this.selected ? [this.selected] : [];
  const selectedNotes = rawIds
   .map(id => this.doc?.notes?.[id])
   .filter(n => n && (n.tabId || 'tab_main') === tabId && !n.masked && (!n.hidden || canEdit(this.doc, n, this.me).ok));
  const secId = overrideSectionId || (!rawIds.length ? this.activeSectionId : null);
  const activeSec = secId ? this.doc?.sections?.[secId] : null;
  const sectionNotes = activeSec
   ? Object.values(this.doc?.notes || {}).filter(
      n => n && (n.tabId || 'tab_main') === tabId && n.sectionId === activeSec.id && !n.masked && (!n.hidden || canEdit(this.doc, n, this.me).ok)
     )
   : [];
  const notesToCopy = selectedNotes.length
   ? selectedNotes
   : sectionNotes.length
     ? sectionNotes
     : activeSec
       ? [
          {
           id: activeSec.id,
           kind: 'heading',
           title: activeSec.title || 'Sektion',
           text: activeSec.hint || '',
           color: activeSec.color || '',
           shape: 'rect',
           x: activeSec.x || 0,
           y: activeSec.y || 0,
           w: activeSec.w || 320,
           h: 110
          }
         ]
       : [];
  if (!notesToCopy.length) return false;

  const fallbackShare = resolveShareInfo({
   roomId: this.boardId,
   tool: 'whiteboard',
   server: this.server,
   shareUrl: this.getAttribute('share-url') || '',
   code: this.getAttribute('room-code') || ''
  });
  const roomQrUrl = this.meta?.joinUrl || fallbackShare.joinUrl;
  const roomQrCode = this.meta?.code || fallbackShare.code;

  const copyItems = notesToCopy.map(n => {
   let readableText = n.text || '';
   const checklistItems = n.kind === 'checklist' ? (Array.isArray(n.items) ? n.items : Array.isArray(n.checklist) ? n.checklist : []) : null;
   if (!readableText && checklistItems) {
    readableText = checklistItems.map(it => `${it?.done ? '[x]' : '[ ]'} ${it?.text || ''}`).join('\n');
   } else if (!readableText && n.kind === 'table') {
    const hdrs = Array.isArray(n.headers) ? n.headers : [];
    const rows = Array.isArray(n.rows) ? n.rows : [];
    readableText = [hdrs.join(' | '), ...rows.map(r => (Array.isArray(r) ? r.join(' | ') : ''))].filter(Boolean).join('\n');
   }
   const qrMeta =
    n.kind === 'qr'
     ? {
        title: n.title || this.doc?.title || 'QR-kod',
        qrUrl: n.qrUrl || roomQrUrl,
        qrCode: n.qrCode || roomQrCode
       }
     : null;
   return {
    ...n,
    ...(qrMeta || {}),
    text: readableText,
    ...(checklistItems ? {items: checklistItems.map(it => ({...it}))} : {}),
    ...(n.kind === 'table'
     ? {
        headers: Array.isArray(n.headers) ? [...n.headers] : [],
        rows: Array.isArray(n.rows) ? n.rows.map(r => (Array.isArray(r) ? [...r] : [])) : []
       }
     : {}),
    ...(n.kind === 'shortcut' && n.shortcut && typeof n.shortcut === 'object' ? {shortcut: {...n.shortcut}} : {}),
    ...(n.kind === 'person'
     ? {
        personName: n.personName || n.title || '',
        personRole: n.personRole || '',
        personEmail: n.personEmail || ''
       }
     : {}),
    w: n.w || 200,
    h: this.noteEls.get(n.id)?.offsetHeight || n.h || 150
   };
  });
  const entry = pushCanvasSelection(copyItems, {
   sourceTool: 'whiteboard',
   sourceTitle: this.doc?.title || 'Board'
  });
  if (!entry) return false;
  this._lastCopyRecord = {entry, at: Date.now()};
  writeClipboardEntryToNative(entry, e?.clipboardData ? e : null);
  if (!silentToast && this.boardEl) {
   toast(this.boardEl, notesToCopy.length > 1 ? `Kopierade ${notesToCopy.length} objekt ✓ (Ctrl+V klistrar in)` : 'Kopierade objekt ✓ (Ctrl+V klistrar in)');
  }
  return true;
 }

 handleCopyEvent(e) {
  if (e && !isToolElementActiveForClipboard(this, e)) return;
  const now = Date.now();
  if (e?.clipboardData && this._lastCopyRecord && now - this._lastCopyRecord.at < 260 && this._lastCopyRecord.entry) {
   const cachedEntry = this._lastCopyRecord.entry;
   this._lastCopyRecord = null;
   writeClipboardEntryToNative(cachedEntry, e);
   return;
  }
  const selText = this.root?.getSelection?.()?.toString?.() || globalThis.getSelection?.()?.toString?.() || '';
  if (selText.trim()) {
   const entry = pushClipboardEntry({
    kind: 'text',
    sourceTool: 'whiteboard',
    sourceTitle: this.doc?.title || 'Tavla',
    preview: selText.trim().slice(0, 140),
    plainText: selText
   });
   if (entry) this._lastCopyRecord = {entry, at: now};
   return;
  }
  this.copySelectedNotes(e);
 }

 handleBoardPasteEvent(e) {
  if (!this.canAddNotes() || !isToolElementActiveForClipboard(this, e)) return;
  const resolved = resolveClipboardEntryForPaste(e.clipboardData, {structuredKinds: STRUCTURED_CLIP_KINDS});
  if (resolved.entry) {
   e.preventDefault();
   e.stopPropagation();
   void this.pasteStructuredClipboardEntry(resolved.entry);
   return;
  }
  const raw = resolved.nativeText || e.clipboardData?.getData('text/plain') || '';
  const trimmedRaw = String(raw || '').trim();
  if (!trimmedRaw) return;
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
    return;
   }
  }
  e.preventDefault();
  e.stopPropagation();
  void this.createNote({x: center.x, y: center.y, kind: 'note', text: regenerateLiveWidgetIdsInText(trimmedRaw), edit: false});
 }

 async pasteStructuredClipboardEntry(entry) {
  if (!this.doc || !this.canAddNotes() || !entry) return false;
  const center = this.lastCursor?.x !== undefined ? this.lastCursor : this.viewCenter();
  const pasteKey = `${this.activeTabId || 'tab_main'}:${entry.id || entry.copiedAt || entry.plainText || entry.imageUrl || ''}`;
  if (this._lastPasteKey === pasteKey) this._pasteRepeatCount += 1;
  else {
   this._lastPasteKey = pasteKey;
   this._pasteRepeatCount = 1;
  }
  const stageSize = entry.payload?.stageSize || {w: 960, h: 540};
  const normalized = normalizePasteGroup(entry, {
   targetTool: 'whiteboard',
   anchor: center,
   stageSize,
   pasteCount: this._pasteRepeatCount
  });
  if (!normalized.length) return false;
  const tabId = this.activeTabId || 'tab_main';
  const createOps = normalized.map(it => {
   const id = newId('n');
   const op = {
    type: 'note.create',
    id,
    kind: it.kind || 'note',
    shape: it.shape || 'rect',
    title: regenerateLiveWidgetIdsInText(it.title || ''),
    text: regenerateLiveWidgetIdsInText(it.text || ''),
    color: it.color || (it.kind === 'heading' || it.kind === 'text' ? '#18181b' : this.myColor()),
    tabId,
    x: Math.round(it.x),
    y: Math.round(it.y),
    w: it.w,
    h: it.h
   };
   if (it.imageUrl) op.imageUrl = it.imageUrl;
   if (it.qrUrl !== undefined) op.qrUrl = String(it.qrUrl ?? '');
   if (it.qrCode !== undefined) op.qrCode = String(it.qrCode ?? '');
   if (Array.isArray(it.items)) {
    op.items = it.items.map(chk => ({
     id: newId('chk'),
     text: String(chk?.text ?? ''),
     done: Boolean(chk?.done),
     ...(chk?.owner ? {owner: String(chk.owner)} : {})
    }));
   }
   if (Array.isArray(it.headers)) op.headers = it.headers.map(h => String(h ?? ''));
   if (Array.isArray(it.rows)) op.rows = it.rows.map(r => (Array.isArray(r) ? r.map(c => String(c ?? '')) : []));
   if (it.shortcut && typeof it.shortcut === 'object') op.shortcut = {...it.shortcut};
   if (it.kind === 'person' || it.personName !== undefined || it.personRole !== undefined || it.personEmail !== undefined) {
    if (it.personName !== undefined) op.personName = String(it.personName ?? '');
    if (it.personRole !== undefined) op.personRole = String(it.personRole ?? '');
    if (it.personEmail !== undefined) op.personEmail = String(it.personEmail ?? '');
   }
   return op;
  });
  const newIds = createOps.map(o => o.id);
  const ok = await this.commitBatchOps(createOps, 'Klistra in objekt');
  const created = newIds.filter(id => this.doc?.notes?.[id]);
  if (ok && created.length) {
   this.selectedIds = new Set(created);
   this.selected = created[created.length - 1];
   this.rt?.presence({focusNote: this.selected});
   this.render();
   if (this.boardEl) {
    toast(this.boardEl, created.length > 1 ? `Klistrade in ${created.length} objekt ✓` : 'Klistrade in objekt ✓');
   }
   return true;
  }
  return false;
 }

 openClipboardHistory() {
  if (!this.root || !this.doc) return;
  openClipboardHistoryModal(this.root, {
   targetTool: 'whiteboard',
   onPaste: async entry => {
    const center = this.lastCursor?.x !== undefined ? this.lastCursor : this.viewCenter();
    if (entry.kind === 'ark-cells' && entry.payload?.matrixValues?.length > 1) {
     const mat = entry.payload.matrixValues;
     const clean = v => (v === null || v === undefined ? '' : String(v));
     await this.createNote({
      x: center.x,
      y: center.y,
      kind: 'table',
      title: entry.sourceTitle || 'Tabell',
      headers: mat[0].map(clean),
      rows: mat.slice(1).map(r => r.map(clean)),
      edit: false
     });
     return;
    }
    if (STRUCTURED_CLIP_KINDS.has(entry.kind)) {
     await this.pasteStructuredClipboardEntry(entry);
     return;
    }
    const text = regenerateLiveWidgetIdsInText(entry.plainText || entry.preview || '');
    if (text) {
     await this.createNote({
      x: center.x,
      y: center.y,
      kind: 'note',
      text,
      edit: false
     });
    }
   }
  });
 }

 handleCommandCollect(e) {
  const collector = e.detail;
  if (!collector || !this.doc) return;
  collector.setCapability('openClipboard', () => this.openClipboardHistory());
  collector.setCapability('openQr', () => openShare(this));
  collector.addLiveAction({
   id: 'open-shortcuts',
   title: 'Tangentbordsgenvägar (?)',
   subtitle: 'Visa översikt över kortkommandon och musgester',
   icon: '⌨️',
   aliases: ['shortcuts', 'genvägar', 'kortkommandon', 'help', 'hjälp', '?'],
   run: () => openShortcutsModal(this.root, {tool: 'whiteboard'})
  });
  const activeTabLayout = this.activeTabId || 'tab_main';
  const editableSelected = [...(this.selectedIds || [])]
   .map(id => this.doc?.notes?.[id])
   .filter(n => n && (n.tabId || 'tab_main') === activeTabLayout && !this.getScreenPin(n) && canEdit(this.doc, n, this.me).ok);
  if (editableSelected.length >= 2) {
   collector.addLiveAction({
    id: 'board-layout-tidy',
    title: 'Strukturera markerade kort',
    subtitle: `${editableSelected.length} kort i rad, kolumn eller rutnät`,
    icon: '✨',
    aliases: ['strukturera', 'tidy', 'ordna', 'stada'],
    run: () => void this.runBoardSpatialLayout('tidy', editableSelected)
   });
   collector.addLiveAction({
    id: 'board-layout-pack',
    title: 'Fös ihop markerade kort',
    subtitle: `${editableSelected.length} kort tätare utan överlapp`,
    icon: '🧲',
    aliases: ['fos ihop', 'pack', 'samla'],
    run: () => void this.runBoardSpatialLayout('pack', editableSelected)
   });
   collector.addLiveAction({
    id: 'board-layout-spread',
    title: 'Separera markerade kort',
    subtitle: `${editableSelected.length} kort med luft utan överlapp`,
    icon: '↔',
    aliases: ['separera', 'sprid', 'spread'],
    run: () => void this.runBoardSpatialLayout('spread', editableSelected)
   });
  }
  collector.addLiveAction({
   id: 'board-share',
   title: 'Helskärms-QR & bjud in',
   subtitle: 'Visa stor QR-kod, länk och inbjudan för rummet',
   icon: '📱',
   aliases: ['qr', 'helskarm', 'bjudin'],
   run: () => openShare(this)
  });
  if (this.isAdmin) {
   collector.addLiveAction({
    id: 'facilitate',
    title: 'Öppna Facilitera-panel',
    subtitle: 'Timer, faser, tyst runda, magneter och avslut',
    icon: '🎛',
    aliases: ['facilitate', 'admin', 'timer', 'runda'],
    run: () => openAdminDrawer(this)
   });
  }
  if (typeof this.toggleQrCard === 'function') {
   const visible = Boolean(this.isLocalQrVisible?.() ?? this.getQrPinned?.());
   collector.addLiveAction({
    id: 'corner-qr',
    title: visible ? 'Dölj flyttbar hörn-QR' : 'Visa flyttbar hörn-QR',
    subtitle: 'Fäst QR-kod direkt på whiteboarden',
    icon: '📌',
    badge: visible ? 'PÅ' : 'AV',
    active: visible,
    aliases: ['horn-qr', 'pin'],
    run: () => void this.toggleQrCard(!visible)
   });
  }

  const activeTab = this.activeTabId || 'tab_main';
  const selectedIds = this.selectedIds?.size ? [...this.selectedIds] : this.selected ? [this.selected] : [];
  const notes = selectedIds.length
   ? selectedIds.map(id => this.doc.notes?.[id]).filter(Boolean)
   : Object.values(this.doc.notes || {}).filter(n => (n.tabId || 'tab_main') === activeTab && !n.hidden);
  const transferItems = notes.flatMap(n => this.noteToTransferItems(n));
  if (transferItems.length) {
   const countLabel = selectedIds.length ? `${selectedIds.length} valda lappar` : `${notes.length} lappar`;
   for (const t of [
    {tool: 'deck', label: 'Skicka till Deck', aliases: ['deck', 'slides']},
    {tool: 'notes', label: 'Skicka till Notes', aliases: ['notes']},
    {tool: 'mindmap', label: 'Skicka till Mind', aliases: ['mind', 'mindmap']},
    {tool: 'ark', label: 'Skicka till Ark', aliases: ['ark']}
   ]) {
    collector.addMoveAction({
     id: `board-send:${t.tool}`,
     title: t.label,
     subtitle: countLabel,
     icon: '↗',
     aliases: t.aliases,
     run: () => this.sendBoardItems(t.tool, 'copy', transferItems)
    });
   }
  }
 }

 setActiveSection(id) {
  const next = id || null;
  if (this.activeSectionId === next) return;
  this.activeSectionId = next;
  this.renderSections();
 }

 bringNoteToFront(id) {
  const el = this.noteEls.get(id);
  if (!el) return;
  this._zTop = (this._zTop || 10) + 1;
  el.style.zIndex = String(this._zTop);
 }

 updateLassoOverlay(rect) {
  const ov = this.$('.lasso-overlay');
  if (!ov) return;
  if (!rect || (rect.width < 4 && rect.height < 4)) {
   ov.hidden = true;
   return;
  }
  ov.hidden = false;
  ov.style.cssText = `left:${rect.left}px;top:${rect.top}px;width:${rect.width}px;height:${rect.height}px;`;
 }

 showStackPeek(stack, clientX, clientY) {
  const pill = this.$('.stack-peek-pill');
  if (!pill || stack.length < 2) return;
  this.stackPeek = stack.map(n => n.id);
  const itemsHtml = stack
   .slice(0, 6)
   .map(n => {
    const label = (n.title || n.text || (n.kind === 'ticket' ? 'Ticket' : 'Lapp')).split('\n')[0].slice(0, 22);
    return `<button type="button" class="stack-peek-item" data-sp-pick="${esc(n.id)}" title="Välj och lyft fram"><span class="stack-peek-dot" style="--c:${esc(n.color || 'var(--accent)')}"></span><span>${esc(label)}</span></button>`;
   })
   .join('');
  pill.innerHTML = `${itemsHtml}<button type="button" class="btn sm primary" data-sp-spread title="Sprid ut överlappande lappar">Sprid ut</button>`;
  pill.style.left = `${Math.min(globalThis.innerWidth - 360, Math.max(12, clientX + 10))}px`;
  pill.style.top = `${Math.min(globalThis.innerHeight - 100, Math.max(58, clientY - 10))}px`;
  pill.hidden = false;
 }

 hideStackPeek() {
  const pill = this.$('.stack-peek-pill');
  if (pill) pill.hidden = true;
  this.stackPeek = null;
 }

 canAddNotes() {
  if (!this.doc || !this.me) return false;
  if (this.doc.closedAt) return false;
  if (this.isAdmin) return true;
  const s = this.doc.settings || {};
  return Boolean(s.allowMemberCreate && !s.frozen);
 }

 closeTopPopover() {
  let closed = false;
  if (this.openPop) {
   this.closePopover();
   closed = true;
  }
  if (this.openThemePop) {
   this.closeThemePop();
   closed = true;
  }
  if (this.openLensPop) {
   this.closeLensMenu();
   closed = true;
  }
  if (this.openAnonPop) {
   this.closeAnonPop();
   closed = true;
  }
  if (this.openTimerPop) {
   this.closeTimerPop();
   closed = true;
  }
  if (this.dockPaletteOpen) {
   this.dockPaletteOpen = false;
   this.renderDock();
   closed = true;
  }
  if (this.stackPeek) {
   this.hideStackPeek();
   closed = true;
  }
  return closed;
 }

 buildNoteCloneOp(note, dx = 28, dy = 28) {
  const id = newId('n');
  const tabId = note.tabId || this.activeTabId || 'tab_main';
  const op = {
   type: 'note.create',
   id,
   kind: note.kind || 'note',
   shape: note.shape || 'rect',
   title: regenerateLiveWidgetIdsInText(note.title ?? ''),
   text: regenerateLiveWidgetIdsInText(note.text ?? ''),
   color: note.color,
   pinned: false,
   tabId,
   x: Math.round((note.x ?? 0) + dx),
   y: Math.round((note.y ?? 0) + dy),
   w: note.w,
   h: note.h,
   cardStyle: note.cardStyle || 'solid',
   ...(note.font ? {font: note.font} : {}),
   ...(Array.isArray(note.tags) && note.tags.length ? {tags: [...note.tags]} : {}),
   ...(note.collapsed ? {collapsed: true} : {}),
   ...(note.anonymous ? {anonymous: true} : {}),
   ...(note.liveRef ? {liveRef: {...note.liveRef}} : {})
  };
  if (note.kind === 'table') {
   op.headers = Array.isArray(note.headers) && note.headers.length ? [...note.headers] : ['Kolumn 1', 'Kolumn 2'];
   op.rows = Array.isArray(note.rows) && note.rows.length ? note.rows.map(r => [...r]) : [['', '']];
  } else if (note.kind === 'checklist') {
   const srcItems = Array.isArray(note.items) ? note.items : Array.isArray(note.checklist) ? note.checklist : [];
   op.items = srcItems.map(it => ({...it, id: newId('chk')}));
  } else if (note.kind === 'image' && note.imageUrl) {
   op.imageUrl = note.imageUrl;
  } else if (note.kind === 'shortcut' && note.shortcut) {
   op.shortcut = {...note.shortcut};
  } else if (note.kind === 'person') {
   op.personName = note.personName || '';
   op.personRole = note.personRole || '';
   op.personEmail = note.personEmail || '';
  }
  return op;
 }

 async commitBatchOps(ops, label) {
  if (!ops.length) return false;
  if (typeof this.rt?.batch === 'function') {
   const res = await this.rt.batch(ops, {label});
   return res?.ok !== false;
  }
  const undoEntries = [];
  let ok = true;
  for (const op of ops) {
   const undoEntry = this.buildUndoEntry(op);
   const r = await this.op(op, {skipHistory: true});
   if (r?.ok === false) {
    ok = false;
   } else if (undoEntry) {
    undoEntries.push(undoEntry);
   }
  }
  if (undoEntries.length) {
   this.history.push({
    label: label || 'Batch',
    undo: async () => {
     let allOk = true;
     for (let i = undoEntries.length - 1; i >= 0; i--) {
      const r = await undoEntries[i].undo();
      if (r === false) allOk = false;
     }
     return allOk;
    },
    redo: async () => {
     let allOk = true;
     for (let i = 0; i < undoEntries.length; i++) {
      const r = await undoEntries[i].redo();
      if (r === false) allOk = false;
     }
     return allOk;
    }
   });
   this.renderTopbar?.();
  }
  return ok;
 }

 async duplicateSelectedNotes() {
  if (!this.canAddNotes()) return false;
  const tabId = this.activeTabId || 'tab_main';
  const rawIds = this.selectedIds?.size ? [...this.selectedIds] : this.selected ? [this.selected] : [];
  const notes = rawIds
   .map(id => this.doc?.notes?.[id])
   .filter(n => n && (n.tabId || 'tab_main') === tabId && !this.getScreenPin(n) && canEdit(this.doc, n, this.me).ok);
  if (!notes.length) return false;
  const ops = notes.map(n => this.buildNoteCloneOp(n, 28, 28));
  const newIds = ops.map(o => o.id);
  const ok = await this.commitBatchOps(ops, 'Duplicera kort');
  const created = newIds.filter(id => this.doc?.notes?.[id]);
  if (ok && created.length) {
   this.selectedIds = new Set(created);
   this.selected = created[created.length - 1];
   this.rt?.presence({focusNote: this.selected});
   this.render();
   return true;
  }
  return false;
 }

 async bulkDeleteSelected() {
  const ids = [...this.selectedIds].filter(id => {
   const n = this.doc?.notes[id];
   return n && canEdit(this.doc, n, this.me).ok;
  });
  if (!ids.length) return;
  this.select(null);
  const ops = ids.map(id => ({type: 'note.delete', id}));
  await this.commitBatchOps(ops, 'Ta bort markerade kort');
 }

 async runBoardSpatialLayout(action, targetNotes = null) {
  if (!this.doc) return false;
  const tabId = this.activeTabId || 'tab_main';
  const rawList = Array.isArray(targetNotes) ? targetNotes : [...this.selectedIds].map(id => this.doc?.notes?.[id]);
  const notes = rawList.filter(n => n && (n.tabId || 'tab_main') === tabId && !this.getScreenPin(n) && canEdit(this.doc, n, this.me).ok);
  if (notes.length < 2) return false;

  const items = notes.map((n, idx) => ({
   id: n.id,
   x: n.x,
   y: n.y,
   w: n.w || 200,
   h: this.noteEls.get(n.id)?.offsetHeight || n.h || 150,
   index: idx
  }));

  let moves = [];
  let label = 'Ordna kort';
  if (action === 'tidy') {
   const selSig = `${tabId}:${notes
    .map(n => n.id)
    .sort()
    .join(',')}`;
   if (this._lastTidySelSig !== selSig) {
    this._lastTidyMode = null;
    this._lastTidySelSig = selSig;
   }
   const requestedMode = this._lastTidyMode ? nextTidyCycleMode(this._lastTidyMode) : 'auto';
   const tidyRes = computeTidyLayout(items, {mode: requestedMode, gap: 24});
   this._lastTidyMode = tidyRes.mode;
   moves = tidyRes.moves;
   label = 'Strukturera kort';
  } else if (action === 'pack') {
   this._lastTidyMode = null;
   moves = computePackLayout(items, {gap: 14});
   label = 'Fös ihop kort';
  } else if (action === 'spread') {
   this._lastTidyMode = null;
   moves = computeSpreadLayout(items, {gap: 28});
   label = 'Separera kort';
  } else {
   return false;
  }

  const origById = new Map(notes.map(n => [n.id, n]));
  const ops = [];
  for (const m of moves) {
   const orig = origById.get(m.id);
   if (!orig) continue;
   const nx = Math.round(m.x);
   const ny = Math.round(m.y);
   if (nx !== orig.x || ny !== orig.y) {
    ops.push({type: 'note.update', id: m.id, patch: {x: nx, y: ny}});
   }
  }
  if (!ops.length) return false;

  clearTimeout(this._layoutAnimTimer);
  const animEls = [];
  for (const op of ops) {
   const el = this.noteEls.get(op.id);
   if (el && !el.classList.contains('dragging')) {
    el.classList.add('suite-layout-animating');
    animEls.push(el);
   }
  }
  const ok = await this.commitBatchOps(ops, label);
  if (animEls.length) {
   this._layoutAnimTimer = setTimeout(() => {
    this._layoutAnimTimer = null;
    for (const el of animEls) el.classList.remove('suite-layout-animating');
   }, 185);
  }
  this.render();
  return ok;
 }

 renderBulkBar() {
  const wrap = this.$('.bulk-bar-wrap');
  if (!wrap) return;
  const tabId = this.activeTabId || 'tab_main';
  const ids = [...this.selectedIds].filter(id => {
   const n = this.doc?.notes[id];
   return n && (n.tabId || 'tab_main') === tabId;
  });
  if (ids.length < 2) {
   wrap.hidden = true;
   if (wrap._sig !== '') {
    wrap._sig = '';
    wrap.innerHTML = '';
   }
   return;
  }
  const paletteItems = getThemePalette(this.getThemePreference()).map((p, idx) => ({hex: p.hex, value: `tone:${idx}`, label: p.label}));
  const catalog = this._graphCatalog;
  const hasPersonChips = ids.some(id => {
   const n = this.doc?.notes[id];
   if (!n || !canEdit(this.doc, n, this.me).ok) return false;
   return (
    textHasPersonChips(n.text, {catalog}) ||
    textHasPersonChips(n.title, {catalog}) ||
    (Array.isArray(n.items) && n.items.some(it => textHasPersonChips(it?.text, {catalog})))
   );
  });
  const sig = `${ids.join(',')}|${paletteItems.map(p => p.hex).join(',')}|${hasPersonChips ? 'p1' : 'p0'}`;
  if (wrap._sig === sig) {
   wrap.hidden = false;
   return;
  }
  wrap._sig = sig;
  const canSend = typeof this.sendBoardItems === 'function';
  const personSelectHtml = hasPersonChips
   ? `<select class="suite-bulk-btn" data-bulk-person-view aria-label="Byt visningsläge på personer" title="Byt visningsläge för alla personer i markerade kort"><option value="">Personer: @Handle ▾</option>${PERSON_CHIP_VIEWS.map(v => `<option value="${v}">${esc(PERSON_CHIP_VIEW_LABELS[v])}</option>`).join('')}</select>`
   : '';
  const actions = [
   {id: 'tidy', label: 'Strukturera', title: 'Ordna markerade kort i rad, kolumn eller rutnät (klicka igen för att växla)'},
   {id: 'pack', label: 'Fös ihop', title: 'Fös ihop markerade kort utan överlapp'},
   {id: 'spread', label: 'Separera', title: 'Separera överlappande eller trånga kort utan överlapp'},
   ...(canSend
    ? [
       {id: 'to-notes', label: '-> Notes', title: `Skicka markerade till ${toolFullName('notes')}`},
       {id: 'to-deck', label: '-> Deck', title: `Skicka markerade till ${toolFullName('deck')}`}
      ]
    : []),
   {id: 'delete', label: 'Ta bort', danger: true, title: 'Ta bort markerade kort'}
  ];
  wrap.hidden = false;
  wrap.innerHTML = `<div class="suite-bulk-bar">${renderBulkBarHtml({count: ids.length, unitLabel: 'kort markerade', palette: paletteItems, actions})}${personSelectHtml}</div>`;
 }

 bindStackPeekAndBulk() {
  this.$('.stack-peek-pill')?.addEventListener('click', async e => {
   e.stopPropagation();
   const pickId = e.target.closest('[data-sp-pick]')?.dataset.spPick;
   if (pickId) {
    this.bringNoteToFront(pickId);
    this.select(pickId);
    this.hideStackPeek();
    return;
   }
   if (e.target.closest('[data-sp-spread]') && this.stackPeek?.length) {
    const stackNotes = this.stackPeek.map(id => this.doc?.notes[id]).filter(Boolean);
    this.hideStackPeek();
    if (stackNotes.length >= 2) {
     await this.runBoardSpatialLayout('spread', stackNotes);
    } else {
     const placements = computeSpreadPositions(stackNotes);
     const ops = [];
     for (const p of placements) {
      const n = this.doc?.notes[p.id];
      if (n && canEdit(this.doc, n, this.me).ok) {
       ops.push({type: 'note.update', id: p.id, patch: {x: p.x, y: p.y}});
      }
     }
     if (ops.length) await this.commitBatchOps(ops, 'Separera stapel');
    }
   }
  });

  this.$('.bulk-bar-wrap')?.addEventListener('change', async e => {
   const sel = e.target.closest('[data-bulk-person-view]');
   if (!sel) return;
   e.stopPropagation();
   const viewMode = sel.value;
   sel.value = '';
   if (!viewMode) return;
   const catalog = this._graphCatalog;
   const tabId = this.activeTabId || 'tab_main';
   const ops = [];
   for (const id of this.selectedIds) {
    const n = this.doc?.notes[id];
    if (!n || (n.tabId || 'tab_main') !== tabId || !canEdit(this.doc, n, this.me).ok) continue;
    const patch = {};
    if (typeof n.text === 'string' && n.text) {
     const nextText = rewritePersonViewsInText(n.text, viewMode, {catalog});
     if (nextText !== n.text) patch.text = nextText;
    }
    if (typeof n.title === 'string' && n.title) {
     const nextTitle = rewritePersonViewsInText(n.title, viewMode, {catalog});
     if (nextTitle !== n.title) patch.title = nextTitle;
    }
    if (Array.isArray(n.items)) {
     let changedItems = false;
     const nextItems = n.items.map(it => {
      if (typeof it?.text !== 'string' || !it.text) return it;
      const nextItText = rewritePersonViewsInText(it.text, viewMode, {catalog});
      if (nextItText !== it.text) {
       changedItems = true;
       return {...it, text: nextItText};
      }
      return it;
     });
     if (changedItems) patch.items = nextItems;
    }
    if (Object.keys(patch).length > 0) {
     ops.push({type: 'note.update', id, patch});
    }
   }
   if (!ops.length) return;
   await this.commitBatchOps(ops, 'Byt visningsläge på personer');
  });

  this.$('.bulk-bar-wrap')?.addEventListener('click', async e => {
   e.stopPropagation();
   const color = e.target.closest('[data-bulk-color]')?.dataset.bulkColor;
   if (color) {
    const tone = resolveColorTone(color);
    const nextColor = tone !== null ? `tone:${tone}` : color;
    const textPalette = this.activeTextColors();
    const ops = [];
    for (const id of this.selectedIds) {
     const n = this.doc?.notes[id];
     if (n && canEdit(this.doc, n, this.me).ok) {
      const c = n.kind === 'heading' || n.kind === 'text' ? (tone !== null ? textPalette[tone % textPalette.length] : color) : nextColor;
      ops.push({type: 'note.update', id, patch: {color: c}});
     }
    }
    if (ops.length) await this.commitBatchOps(ops, 'Färga markerade kort');
    return;
   }
   const act = e.target.closest('[data-bulk-act]')?.dataset.bulkAct;
   if (!act) return;
   if (act === 'clear') return this.select(null);
   if (act === 'delete') return this.bulkDeleteSelected();
   if (act === 'tidy' || act === 'pack' || act === 'spread') {
    await this.runBoardSpatialLayout(act);
    return;
   }
   if (act === 'to-notes' || act === 'to-deck') {
    const items = [...this.selectedIds].flatMap(id => this.noteToTransferItems(this.doc?.notes[id]));
    await this.sendBoardItems(act === 'to-notes' ? 'notes' : 'deck', 'copy', items);
   }
  });
 }

 getSearchPeople() {
  return collectParticipants(this.doc, this.rt?.peers, this.me).map(p => ({id: p.id || p.name, name: p.name}));
 }

 getMatchedNotes() {
  if (!this.doc || !this._searchCtrl?.isActive()) return [];
  const f = this._searchCtrl.getState();
  const tabId = this.activeTabId || 'tab_main';
  return Object.values(this.doc.notes ?? {})
   .filter(n => (n.tabId || 'tab_main') === tabId)
   .filter(n => {
    const tableStr = `${(n.headers || []).join(' ')} ${(n.rows || []).flat().join(' ')}`;
    const chkStr = (n.items || n.checklist || []).map(it => it.text).join(' ');
    const searchText = n.masked ? '' : `${n.title || ''} ${n.text || ''} ${tableStr} ${chkStr}`;
    const type = n.kind === 'text' ? 'note' : n.kind || 'note';
    return matchesSearchFilter(
     {
      searchText,
      type,
      authorId: n.authorId || n.authorName,
      authorName: n.authorName,
      contributors: n.coAuthors || []
     },
     f
    );
   });
 }

 applySearchState() {
  if (!this.boardEl || !this._searchCtrl) return;
  const active = this._searchCtrl.isActive();
  const f = this._searchCtrl.getState();
  const tabId = this.activeTabId || 'tab_main';
  const allTabNotes = Object.values(this.doc?.notes ?? {}).filter(n => (n.tabId || 'tab_main') === tabId);
  this.boardEl.dataset.searchActive = active ? 'on' : 'off';
  this.boardEl.dataset.searchMode = f.mode || 'dim';
  const matched = active ? this.getMatchedNotes() : [];
  const matchSet = new Set(matched.map(n => n.id));
  this._searchCtrl.setStats(matched.length, allTabNotes.length, this._searchCursor);
  const currentId = matched[Math.min(this._searchCursor, Math.max(0, matched.length - 1))]?.id || null;
  for (const [id, el] of this.noteEls) {
   if (!active) {
    delete el.dataset.searchMatch;
    delete el.dataset.searchCurrent;
   } else {
    el.dataset.searchMatch = matchSet.has(id) ? 'true' : 'false';
    el.dataset.searchCurrent = id === currentId ? 'true' : 'false';
   }
  }
 }

 focusSearchMatch(idx) {
  const matched = this.getMatchedNotes();
  if (!matched.length) return;
  const safeIdx = ((idx % matched.length) + matched.length) % matched.length;
  this._searchCursor = safeIdx;
  const note = matched[safeIdx];
  this.applySearchState();
  if (note) {
   this.select(note.id);
   this.centerOn({x: note.x + (note.w || 200) / 2, y: note.y + (note.h || 140) / 2, z: Math.max(this.view.z, 0.85)}, true);
  }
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
  area.focus({preventScroll: true});
  area.setSelectionRange(area.value.length, area.value.length);
  this.resetContainerScroll();
  if (Array.isArray(this._activeRefDetach)) {
   for (const fn of this._activeRefDetach) fn?.();
   this._activeRefDetach = [];
  }
  const pickerOpts = {
   server: this.server,
   getHeaders: () => this.graphHeaders(),
   shadowRoot: this.root,
   enableSlash: true,
   getExtraItems: mode =>
    mode === '/'
     ? [{kind: 'slash-action', actionId: 'board-sample', payload: 'konsulter', label: '/sample · Generera Consid | Sample-lappar', detail: 'Syntetisk demo'}]
     : [],
   onAction: item => {
    if (item.actionId === 'board-sample') {
     for (const sop of buildBoardSampleOps(this.doc, {schema: item.payload || 'konsulter', count: 4})) {
      this.op(sop);
     }
    }
   },
   onOpenView: view => {
    this.dispatchEvent(new CustomEvent('concept-open-view', {bubbles: true, composed: true, detail: {view}}));
   },
   onInsertImage: item => {
    void this.createImageCard(item, note);
   },
   onUploadImage: async file => {
    const uploaded = await this.uploadWorkspaceImage(file);
    if (uploaded) await this.createImageCard(uploaded, note);
   }
  };
  this._activeRefDetach.push(attachRefPicker(area, pickerOpts));
  if (titleInput) {
   this._activeRefDetach.push(attachRefPicker(titleInput, pickerOpts));
  }
  let touched = false;
  let lastCommitAt = 0;
  const commit = () => {
   clearTimeout(this.editTimer);
   this.editTimer = null;
   lastCommitAt = Date.now();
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
   const wait = Math.max(0, 80 - (Date.now() - lastCommitAt));
   clearTimeout(this.editTimer);
   if (wait === 0) commit();
   else this.editTimer = setTimeout(commit, wait);
  };
  const onKey = e => {
   if (
    this.root.querySelector('.suite-ref-popover') &&
    (e.key === 'Enter' || e.key === 'Escape' || e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Tab')
   ) {
    return;
   }
   if (e.key === 'Escape') {
    e.preventDefault();
    e.stopPropagation();
    const emptyBoth = area.value.trim() === '' && (!titleInput || titleInput.value.trim() === '');
    this.stopEdit({discard: fresh && !touched && emptyBoth});
    return;
   }
   if (titleInput && e.target === titleInput && e.key === 'Enter' && !e.metaKey && !e.ctrlKey) {
    e.preventDefault();
    e.stopPropagation();
    area.focus({preventScroll: true});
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
    if (this.root.querySelector('.suite-ref-popover')) return;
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
  if (Array.isArray(this._activeRefDetach)) {
   for (const fn of this._activeRefDetach) fn?.();
   this._activeRefDetach = [];
  }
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
  if (this.doc?.notes?.[id] && this.selected !== id && !this.selectedIds.has(id)) {
   this.selected = id;
   this.selectedIds = new Set([id]);
  }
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
   if (save && next && next !== original) {
    this.op({type: 'board.title', title: next});
    if (!this.hasAttribute('embed') && !this.hasAttribute('in-studio')) document.title = next;
    this.dispatchEvent(new CustomEvent('board-title-change', {detail: {title: next, boardId: this.boardId}, bubbles: true, composed: true}));
   }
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
  input.focus({preventScroll: true});
  input.select();
  this.resetContainerScroll();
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
     if (r.ok && !note.picks.includes(this.me.id)) this.triggerFx('burst', {id, emoji: '⭐', count: 6});
    });
   case 'claim':
    if (note.claimedBy?.id === this.me.id || (note.claimedBy && this.isAdmin)) return this.op({type: 'note.release', id});
    return this.op({type: 'note.claim', id}).then(r => r.ok && this.triggerFx('burst', {id, emoji: '✋', count: 6}));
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
   case 'screen-pin':
    return this.toggleScreenPin(id);
   case 'edit':
    return this.startEdit(id);
   case 'enlarge':
    if (note?.imageUrl) {
     openMediaViewer(this.root, {src: note.imageUrl, title: note.title || 'Bild', caption: note.text || ''});
    }
    return;
   case 'copy':
    if (note) {
     const fallback =
      note.kind === 'qr'
       ? resolveShareInfo({
          roomId: this.boardId,
          tool: 'whiteboard',
          server: this.server,
          shareUrl: this.getAttribute('share-url') || '',
          code: this.getAttribute('room-code') || ''
         })
       : null;
     const qrUrl = note.kind === 'qr' ? note.qrUrl || this.meta?.joinUrl || fallback?.joinUrl || '' : '';
     const qrCode = note.kind === 'qr' ? note.qrCode || this.meta?.code || fallback?.code || '' : '';
     const plain =
      note.kind === 'qr'
       ? [note.title || 'QR-kod', qrCode ? `Kod: ${qrCode}` : '', qrUrl].filter(Boolean).join('\n')
       : note.imageUrl || [note.title, note.text].filter(Boolean).join('\n');
     if (plain) void navigator.clipboard?.writeText?.(plain);
     const entryPayload = note.kind === 'qr' ? {...note, title: note.title || this.doc?.title || 'QR-kod', qrUrl, qrCode} : note;
     pushClipboardEntry({
      kind: note.kind === 'image' ? 'image' : 'board-item',
      sourceTool: 'whiteboard',
      sourceTitle: this.doc?.title || 'Tavla',
      preview: note.title || note.text || (note.kind === 'qr' ? `QR · ${qrCode || 'rum'}` : note.imageUrl ? 'Bild' : 'Lapp'),
      plainText: plain,
      imageUrl: note.imageUrl || '',
      payload: entryPayload
     });
    }
    return;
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
    this.triggerFx('burst', {id, emoji: btn.dataset.v, count: 6});
    return this.op({type: 'note.react', id, emoji: btn.dataset.v});
   case 'color-pick':
    this.closePopover();
    return this.op({type: 'note.update', id, patch: {color: btn.dataset.v}});
  }
 }

 popover(kind, id, btn) {
  this.closePopover();
  const note = this.doc?.notes[id];
  const isTextKind = note?.kind === 'heading' || note?.kind === 'text';
  const pop = document.createElement('div');
  pop.className = `popover${kind === 'react' ? ' react-pop' : ''}`;
  pop.setAttribute('role', 'menu');
  if (kind === 'react') {
   pop.innerHTML = REACTIONS.map(
    r => `<button type="button" role="menuitem" data-act="react-pick" data-v="${r}" aria-label="Reagera ${r}">${reactionGraphic(r, 17)}</button>`
   ).join('');
  } else if (isTextKind) {
   pop.innerHTML = this.activeTextColors()
    .map(
     c =>
      `<button type="button" role="menuitem" data-act="color-pick" data-v="${c}" class="swatch${note?.color === c ? ' on' : ''}" style="--c:${c}" aria-label="Färg ${c}"></button>`
    )
    .join('');
  } else {
   const curTone = resolveColorTone(note?.color);
   pop.innerHTML = getThemePalette(this.getThemePreference())
    .slice(0, THEME_PALETTE_SIZE)
    .map(
     (p, idx) =>
      `<button type="button" role="menuitem" data-act="color-pick" data-v="tone:${idx}" class="swatch tone-${idx}${curTone === idx ? ' on' : ''}" aria-label="Färg ${esc(p.label)}" title="${esc(p.label)}"></button>`
    )
    .join('');
  }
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
  this.closeLensMenu();
  this.closeAnonPop();
  const pref = this.getThemePreference();
  const pop = document.createElement('div');
  pop.className = 'theme-pop suite-theme-pop';
  pop.setAttribute('role', 'menu');
  pop.setAttribute('aria-label', 'Välj tema');
  pop.innerHTML = renderThemePickerOptions(pref, {attrName: 'data-theme-opt'});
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

 toggleLensMenu() {
  if (this.openLensPop) {
   this.closeLensMenu();
   return;
  }
  this.closeTimerPop();
  this.closeThemePop();
  this.closeAnonPop();
  const lenses = [
   ['normal', 'Normal', 'Visar alla lappar, tickets och sektioner som vanligt.'],
   ['heat', 'Värme', 'Lyfter fram kort med flest röster, poäng och reaktioner.'],
   ['resonance', 'Resonans', 'Lyfter fram kort med kommentarer, medförfattare och röster.'],
   ['owners', 'Ägare', 'Tydliggör vilka kort som har ansvarig vs är lediga.']
  ];
  const pop = document.createElement('div');
  pop.className = 'lens-pop';
  pop.setAttribute('role', 'menu');
  pop.setAttribute('aria-label', 'Perspektivlinser');
  pop.innerHTML = lenses
   .map(
    ([id, lbl, desc]) =>
     `<button type="button" role="menuitemradio" aria-checked="${this.lens === id}" data-lens-pick="${id}" class="lens-opt${this.lens === id ? ' on' : ''}"><strong><span>${lbl}</span>${this.lens === id ? '<span>✓</span>' : ''}</strong><small>${desc}</small></button>`
   )
   .join('');
  this.boardEl.append(pop);
  const anchor = this.$('[data-top="lens-menu"]')?.getBoundingClientRect();
  const bRect = this.boardEl.getBoundingClientRect();
  if (anchor && bRect.width > 0) {
   const left = Math.max(12, Math.min(bRect.width - 282, anchor.left - bRect.left));
   pop.style.left = `${Math.round(left)}px`;
   pop.style.top = `${Math.round(anchor.bottom - bRect.top + 8)}px`;
   pop.style.right = 'auto';
  }
  this.openLensPop = pop;
  pop.addEventListener('click', e => {
   const pick = e.target.closest('[data-lens-pick]')?.dataset.lensPick;
   if (!pick) return;
   this.lens = pick;
   this.closeLensMenu();
   this.render();
  });
  setTimeout(() => document.addEventListener('pointerdown', this.closeLensMenu, {once: true}), 0);
 }

 closeLensMenu = e => {
  if (e && (this.openLensPop?.contains(e.composedPath()[0]) || e.composedPath().some(n => n?.dataset?.top === 'lens-menu'))) {
   document.addEventListener('pointerdown', this.closeLensMenu, {once: true});
   return;
  }
  this.openLensPop?.remove();
  this.openLensPop = null;
 };

 toggleAnonPop() {
  if (this.openAnonPop) {
   this.closeAnonPop();
   return;
  }
  this.closeTimerPop();
  this.closeThemePop();
  this.closeLensMenu();
  const pop = document.createElement('div');
  pop.className = 'anon-pop';
  pop.setAttribute('role', 'menu');
  pop.setAttribute('aria-label', 'Anonymt läge');
  const roomAnon = Boolean(this.doc?.settings?.anonymous);
  const screenAnon = Boolean(this.localScreenAnonymous);
  pop.innerHTML = `<button type="button" role="menuitemcheckbox" aria-checked="${screenAnon}" data-anon-opt="screen" class="anon-opt${screenAnon ? ' on' : ''}"><strong><span>Anonym skärm (bara här)</span>${screenAnon ? '<span>✓</span>' : ''}</strong><small>Döljer alla namn, avatarer och pekare på din skärm (perfekt vid skärmdelning).</small></button>
${
 this.isAdmin
  ? `<button type="button" role="menuitemcheckbox" aria-checked="${roomAnon}" data-anon-opt="room" class="anon-opt${roomAnon ? ' on' : ''}"><strong><span>Anonymt rum (för alla)</span>${roomAnon ? '<span>✓</span>' : ''}</strong><small>Döljer allas författare, ansvariga, kommentarer och pekar-namn för hela rummet.</small></button>`
  : ''
}`;
  this.boardEl.append(pop);
  const anchor = this.$('[data-top="anon-menu"]')?.getBoundingClientRect();
  const bRect = this.boardEl.getBoundingClientRect();
  if (anchor && bRect.width > 0) {
   const left = Math.max(12, Math.min(bRect.width - 282, anchor.right - bRect.left - 270));
   pop.style.left = `${Math.round(left)}px`;
   pop.style.top = `${Math.round(anchor.bottom - bRect.top + 8)}px`;
   pop.style.right = 'auto';
  }
  this.openAnonPop = pop;
  pop.addEventListener('click', async e => {
   const opt = e.target.closest('[data-anon-opt]')?.dataset.anonOpt;
   if (!opt) return;
   if (opt === 'screen') this.setLocalScreenAnonymous(!this.localScreenAnonymous);
   if (opt === 'room' && this.isAdmin) await this.op({type: 'board.settings', patch: {anonymous: !this.doc?.settings?.anonymous}});
   this.closeAnonPop();
  });
  setTimeout(() => document.addEventListener('pointerdown', this.closeAnonPop, {once: true}), 0);
 }

 closeAnonPop = e => {
  if (e && (this.openAnonPop?.contains(e.composedPath()[0]) || e.composedPath().some(n => n?.dataset?.top === 'anon-menu'))) {
   document.addEventListener('pointerdown', this.closeAnonPop, {once: true});
   return;
  }
  this.openAnonPop?.remove();
  this.openAnonPop = null;
 };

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
  ${listStudioThemes()
   .map(t => `<option value="${t.id}" ${t.id === themePref ? 'selected' : ''}>${esc(t.label)}</option>`)
   .join('')}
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
  this.closeLensMenu();
  this.closeAnonPop();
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
<button type="button" class="btn primary" data-tstart>${icon('play', 14)} Starta rumstimer</button>
<button type="button" class="btn" data-tnew-card>${icon('clock', 14)} + Fristående timer på tavlan</button>`;
  };
  renderPop();
  this.boardEl.append(pop);
  const anchor = this.$('[data-top="timer-menu"]')?.getBoundingClientRect();
  const bRect = this.boardEl.getBoundingClientRect();
  if (anchor && bRect.width > 0) {
   const left = Math.max(12, Math.min(bRect.width - 306, anchor.left - bRect.left));
   pop.style.left = `${Math.round(left)}px`;
   pop.style.top = `${Math.round(anchor.bottom - bRect.top + 8)}px`;
   pop.style.right = 'auto';
  }
  this.openTimerPop = pop;
  pop.addEventListener('click', async e => {
   if (e.target.closest('[data-tclose]')) return this.closeTimerPop();
   const preset = e.target.closest('[data-tmin]')?.dataset.tmin;
   if (preset) {
    this.timerMinutes = Number(preset);
    renderPop();
    return;
   }
   if (e.target.closest('[data-tnew-card]')) {
    const mins = Math.max(1, Math.min(180, Number(pop.querySelector('input[type=number]').value) || this.timerMinutes));
    this.timerMinutes = mins;
    this.closeTimerPop();
    await this.createNote({kind: 'note', w: 260, h: 154, text: createTimerToken(`${mins}m`), edit: false});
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

 rememberFxId(id) {
  if (!id) return false;
  if (this._seenFxIds.has(id)) return true;
  this._seenFxIds.add(id);
  if (this._seenFxIds.size > 240) {
   const oldest = this._seenFxIds.values().next().value;
   this._seenFxIds.delete(oldest);
  }
  return false;
 }

 playFxLocal(kind, data, from = null, byName = null) {
  if (kind === 'celebrate') {
   confetti(this.boardEl);
  } else if (kind === 'summon' && data) {
   if (!this.isAdmin) {
    this.centerOn(data, true);
    toast(this.boardEl, 'Facilitatorn samlade alla här.');
   }
  } else if ((kind === 'burst' || kind === 'react') && data?.id) {
   this.burstAtNote(data.id, data.emoji || '⭐', Number(data.count) || 5);
  } else if (kind === 'highfive' && data) {
   const p = this.worldToScreen(data.x ?? 0, data.y ?? 0);
   burst(this.boardEl, p.x, p.y, ['🙌', '✋', '✨'], 10);
   if (data.to === this.me?.cid) {
    const peer = from ? this.rt?.peers?.get(from) : null;
    const who = this.isAnonymizedView() ? 'Anonym' : (peer?.name ?? byName ?? 'någon');
    toast(this.boardEl, `High five från ${who}!`);
   }
  }
 }

 triggerFx(kind, data = null, {persist = true} = {}) {
  const fxId = newId('fx');
  this.rememberFxId(fxId);
  this.playFxLocal(kind, data);
  this.rt?.signal(kind, {...(data && typeof data === 'object' ? data : {}), fxId});
  if (persist && this.rt?.op) {
   void this.op({type: 'fx.trigger', id: fxId, kind, data}, {skipHistory: true});
  }
 }

 checkIncomingFx(doc) {
  const fx = doc?.settings?.lastFx;
  if (!fx?.id || fx.by === this.me?.id) return;
  if (this.rememberFxId(fx.id)) return;
  if (fx.at && Math.abs(Date.now() - fx.at) > 30_000) return;
  this.playFxLocal(fx.kind, fx.data, null, fx.byName);
 }

 celebrateAll() {
  this.triggerFx('celebrate', null);
 }

 summonAll() {
  if (!this.isAdmin) return;
  this.triggerFx('summon', this.viewCenter());
  toast(this.boardEl, 'Alla flyttades till din vy.');
 }

 async toggleSpotlight() {
  if (!this.isAdmin || !this.doc) return;
  if (this.doc.settings.spotlight) await this.op({type: 'spotlight.set', noteId: null});
  else await this.spotlightTop();
 }

 shuffleTeams(count = this.pdTeamCount) {
  const safeCount = Math.max(2, Math.min(6, Number(count) || 2));
  const rawPeople = [...(this.rt?.peers?.values?.() ?? [])].map(p => p.name).filter(Boolean);
  if (this.me?.name && !rawPeople.includes(this.me.name)) rawPeople.unshift(this.me.name);
  const shuffled = [...rawPeople].sort(() => Math.random() - 0.5);
  const teams = Array.from({length: safeCount}, (_, i) => ({title: `Lag ${i + 1}`, members: []}));
  shuffled.forEach((name, idx) => teams[idx % safeCount].members.push(name));
  return teams;
 }

 async createTeamGroups({count = this.pdTeamCount, mode = 'tabs', hidden = this.pdTeamsHidden, teams = null} = {}) {
  if (!this.isAdmin || !this.doc) return;
  const list = Array.isArray(teams) && teams.length ? teams : this.shuffleTeams(count);
  if (mode === 'tabs') {
   for (let i = 0; i < list.length; i++) {
    const t = list[i];
    const label = t.members.length ? `${t.title} (${t.members.slice(0, 2).join(', ')})` : t.title;
    await this.op({
     type: 'tab.create',
     id: `tab_${Date.now().toString(36)}_${i}`,
     title: label.slice(0, 32),
     hidden: Boolean(hidden),
     members: t.members
    });
   }
   toast(this.boardEl, `${list.length} lagflikar skapade${hidden ? ' (dolda för övriga)' : ''}.`);
  } else {
   const center = this.viewCenter();
   const colors = ['tone:2', 'tone:3', 'tone:0', 'tone:5', 'tone:4', 'tone:1'];
   for (let i = 0; i < list.length; i++) {
    const t = list[i];
    const spot = findOpenSpot(this.doc, this.activeTabId || 'tab_main', 420, 420, center);
    await this.op({
     type: 'section.create',
     id: `sec_team_${Date.now().toString(36)}_${i}`,
     title: t.title,
     hint: t.members.length ? `Deltagare: ${t.members.join(', ')}` : 'Öppet lag',
     tabId: this.activeTabId || 'tab_main',
     color: colors[i % colors.length],
     x: spot.x,
     y: spot.y,
     w: 420,
     h: 420,
     layout: 'grid',
     autoGrow: true
    });
   }
   toast(this.boardEl, `${list.length} lagsektioner skapade.`);
  }
 }

 async mergeTabsToMain() {
  if (!this.isAdmin || !this.doc) return false;
  const targetId = this.doc.settings?.tabs?.[0]?.id || 'tab_main';
  const r = await this.op({type: 'tab.merge', targetTabId: targetId, deleteSources: true});
  if (r.ok) {
   this.activeTabId = targetId;
   this.render();
   this.fit();
   toast(this.boardEl, 'Flikarna sammanslagna till Huvudvy!');
   return true;
  }
  return false;
 }

 // ---------- signaler, närvaro och muspekare ----------

 onSignal(kind, data, from) {
  if (kind === 'drag') {
   if (data?.end) {
    if (data.id) this.remoteDrags.delete(data.id);
    for (const sid of Array.isArray(data.notes) ? data.notes : []) this.remoteDrags.delete(sid);
   } else {
    const now = Date.now();
    if (data?.id) this.remoteDrags.set(data.id, {x: data.x, y: data.y, at: now});
    for (const entry of Array.isArray(data?.notes) ? data.notes : []) {
     if (entry?.id) this.remoteDrags.set(entry.id, {x: entry.x, y: entry.y, at: now});
    }
   }
   this.queueRender();
  } else if (data?.fxId && this.rememberFxId(data.fxId)) {
   return;
  } else if (kind === 'celebrate' || kind === 'summon' || kind === 'burst' || kind === 'react' || kind === 'highfive') {
   this.playFxLocal(kind, data, from);
  } else if (kind === 'reveal') this.reveal();
  else if (kind === 'timer-done') {
   toast(this.boardEl, 'Tiden är ute!');
   playChime();
  } else if (kind === 'spot-pulse' && data) {
   const targetId = this.doc?.settings.spotlight?.noteId;
   if (targetId) this.burstAtNote(targetId, data.emoji || '👍', 4);
  } else if (kind === 'exported') toast(this.boardEl, 'Rapporten är skickad.');
  else if (kind === 'access-changed' && data?.access) {
   this.docAccess = data.access;
   this.docBar?.sync();
  }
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
    this.triggerFx('highfive', {to: cid, x: Math.round(w.x), y: Math.round(w.y)});
    toast(this.boardEl, `High five med ${this.isAnonymizedView() ? 'Anonym' : (this.rt?.peers?.get(cid)?.name ?? 'någon')}!`);
   }
  }
 }

 updateCursors(cursors) {
  const layer = this.$('.cursors');
  const peers = this.rt?.peers;
  if (!peers) return;
  const anon = this.isAnonymizedView();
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
   el.style.setProperty('--c', anon ? '#64748b' : (peer?.color ?? '#555'));
   const label = peer ? `${anon ? 'Anonym' : peer.name}${peer.editing ? ' (skriver)' : ''}` : '';
   const span = el.querySelector('span');
   if (span.textContent !== label) span.textContent = label;
   el._pos = pos;
   el._seen = Date.now();
   el.style.transform = `translate(${pos[0]}px, ${pos[1]}px) scale(var(--iz))`;
   el.classList.remove('idle');
  }
  for (const [cid, el] of this.cursorEls) {
   const peer = peers.get(cid);
   if (!peer) {
    el.remove();
    this.cursorEls.delete(cid);
   } else {
    el.style.setProperty('--c', anon ? '#64748b' : (peer.color ?? '#555'));
    const label = `${anon ? 'Anonym' : peer.name}${peer.editing ? ' (skriver)' : ''}`;
    const span = el.querySelector('span');
    if (span && span.textContent !== label) span.textContent = label;
    if (Date.now() - el._seen > 8000) el.classList.add('idle');
   }
  }
 }

 follow(cid) {
  if (cid === this.me?.cid) return;
  this.following = this.following === cid ? null : cid;
  const peer = this.rt?.peers?.get(cid);
  toast(this.boardEl, this.following ? `Du följer ${this.isAnonymizedView() ? 'Anonym' : peer?.name}. Dra i ytan för att sluta.` : 'Slutade följa.');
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
  if (!this.localThemeOverride) this.applyTheme();
  this.boardEl.dataset.lens = this.lens;
  this.boardEl.dataset.personFilter = this.highlightPersonId ? 'on' : 'off';
  this.renderWatermark();
  this.renderSections();
  this.renderCheckins();
  this.renderEmbeds();
  this.renderNotes();
  this.renderLocalQrCard();
  this.renderConnectors();
  this.renderClusters();
  this.renderTopbar();
  this.renderTabs();
  this.renderParticipantsDrawer();
  this.renderPhaseBanner();
  this.renderSpotlight();
  this.renderTimePoll();
  this.renderConnBar();
  this.renderConnectHint();
  this.renderCapsule();
  this.renderNudge();
  this.renderDock();
  this.renderBulkBar();
  this.renderQr();
  this.renderGhostBanner();
  this.applySearchState();
  if (this._searchCtrl?.isOpen()) this._searchCtrl.refreshPeople();
  if (!this.viewInit) {
   this.viewInit = true;
   this.applyView();
  }
  syncIdleFooter(this.boardEl, this, 'whiteboard');
 }

 bindParticipantsDrawer() {
  const tab = this.$('.people-edge-tab');
  const drawer = this.$('.people-drawer');
  const filterBar = this.$('.person-filter-bar');
  if (!drawer) return;

  const cancelClose = () => clearTimeout(this._drawerCloseTimer);
  const scheduleClose = () => {
   cancelClose();
   if (this.drawerPinned) return;
   this._drawerCloseTimer = setTimeout(() => this.closeParticipantsDrawer(), 280);
  };

  tab?.addEventListener('pointerenter', () => {
   cancelClose();
   this.openParticipantsDrawer(false);
  });
  tab?.addEventListener('pointerleave', scheduleClose);
  tab?.addEventListener('click', e => {
   e.stopPropagation();
   this.drawerPinned = !this.drawerOpen || !this.drawerPinned;
   if (this.drawerPinned) this.openParticipantsDrawer(true);
   else this.closeParticipantsDrawer(true);
  });
  drawer.addEventListener('pointerenter', cancelClose);
  drawer.addEventListener('pointerleave', scheduleClose);

  drawer.addEventListener('click', e => {
   e.stopPropagation();
   const act = e.target.closest('[data-pd-act]')?.dataset.pdAct;
   if (act === 'close') {
    this.drawerPinned = false;
    this.closeParticipantsDrawer(true);
    return;
   }
   if (act === 'pin') {
    this.drawerPinned = !this.drawerPinned;
    this.renderParticipantsDrawer();
    return;
   }
   if (act === 'clear-filter') {
    this.togglePersonHighlight(null);
    return;
   }
   if (act === 'summon') {
    this.summonAll();
    return;
   }
   if (act === 'spotlight') {
    void this.toggleSpotlight();
    return;
   }
   if (act === 'celebrate') {
    this.celebrateAll();
    return;
   }
   if (act === 'groups-toggle') {
    this.pdGroupsOpen = !this.pdGroupsOpen;
    this.renderParticipantsDrawer();
    return;
   }
   if (act === 'teams-tabs') {
    void this.createTeamGroups({count: this.pdTeamCount, mode: 'tabs', hidden: this.pdTeamsHidden});
    return;
   }
   if (act === 'teams-sections') {
    void this.createTeamGroups({count: this.pdTeamCount, mode: 'sections', hidden: this.pdTeamsHidden});
    return;
   }
   if (act === 'teams-merge') {
    void this.mergeTabsToMain();
    return;
   }
   const followCid = e.target.closest('[data-person-follow]')?.dataset.personFollow;
   if (followCid) {
    this.follow(Number(followCid));
    this.renderParticipantsDrawer();
    return;
   }
   const personId = e.target.closest('[data-person-pick]')?.dataset.personPick;
   if (personId) {
    this.togglePersonHighlight(this.highlightPersonId === personId ? null : personId);
   }
  });

  drawer.addEventListener('change', e => {
   if (e.target.matches('[data-pd-team-count]')) {
    this.pdTeamCount = Math.max(2, Math.min(6, Number(e.target.value) || 2));
    this.renderParticipantsDrawer();
   } else if (e.target.matches('[data-pd-teams-hidden]')) {
    this.pdTeamsHidden = Boolean(e.target.checked);
    this.renderParticipantsDrawer();
   }
  });

  filterBar?.addEventListener('click', e => {
   const act = e.target.closest('[data-pf-act]')?.dataset.pfAct;
   if (act === 'clear') this.togglePersonHighlight(null);
   if (act === 'focus') this.focusPersonContributions();
  });
 }

 openParticipantsDrawer(pinned = false) {
  clearTimeout(this._drawerCloseTimer);
  if (pinned) this.drawerPinned = true;
  if (!this.drawerOpen) {
   this.drawerOpen = true;
   this.renderParticipantsDrawer();
  }
 }

 closeParticipantsDrawer(force = false) {
  clearTimeout(this._drawerCloseTimer);
  if (!force && this.drawerPinned) return;
  if (this.drawerOpen) {
   this.drawerOpen = false;
   const drawer = this.$('.people-drawer');
   if (drawer) drawer.dataset.open = 'false';
  }
 }

 togglePersonHighlight(personId) {
  this.highlightPersonId = personId || null;
  if (this.boardEl) this.boardEl.dataset.personFilter = this.highlightPersonId ? 'on' : 'off';
  this.renderNotes();
  this.renderEmbeds();
  this.renderParticipantsDrawer();
 }

 focusPersonContributions() {
  if (!this.doc || !this.highlightPersonId || this.isAnonymizedView()) return;
  const participants = this.getParticipantsList();
  const person = participants.find(p => p.id === this.highlightPersonId);
  if (!person) return;
  const tabId = this.activeTabId || 'tab_main';
  const boxes = [
   ...Object.values(this.doc.notes ?? {}).filter(n => (n.tabId || 'tab_main') === tabId && noteMatchesParticipant(n, person)),
   ...Object.values(this.doc.embeds ?? {}).filter(emb => (emb.tabId || 'tab_main') === tabId && embedMatchesParticipant(emb, person))
  ];
  if (!boxes.length) return;
  const minX = Math.min(...boxes.map(b => b.x));
  const minY = Math.min(...boxes.map(b => b.y));
  const maxX = Math.max(...boxes.map(b => b.x + (b.w || 220)));
  const maxY = Math.max(...boxes.map(b => b.y + (b.h || 160)));
  const pad = 90;
  const z = Math.min(
   1.15,
   Math.max(
    0.25,
    Math.min((this.viewport.clientWidth - pad * 2) / Math.max(1, maxX - minX), (this.viewport.clientHeight - pad * 2 - 80) / Math.max(1, maxY - minY))
   )
  );
  this.centerOn({x: (minX + maxX) / 2, y: (minY + maxY) / 2, z}, true);
 }

 renderParticipantsDrawer() {
  const drawer = this.$('.people-drawer');
  const tab = this.$('.people-edge-tab');
  const filterBar = this.$('.person-filter-bar');
  if (!drawer || !this.doc) return;
  const anon = this.isAnonymizedView();
  const participants = this.getParticipantsList();
  if ((anon && this.highlightPersonId) || (this.highlightPersonId && !participants.some(p => p.id === this.highlightPersonId))) {
   this.highlightPersonId = null;
   this.boardEl.dataset.personFilter = 'off';
  }
  const activePerson = !anon && this.highlightPersonId ? participants.find(p => p.id === this.highlightPersonId) : null;
  if (tab) {
   const tabSig = `${participants.length}|${Boolean(activePerson)}`;
   if (tab._sig !== tabSig) {
    tab._sig = tabSig;
    tab.innerHTML = `${icon('user', 14)}<span>${participants.length}</span>`;
    tab.classList.toggle('has-filter', Boolean(activePerson));
   }
  }
  if (filterBar) {
   if (activePerson) {
    const matchCount =
     Object.values(this.doc.notes ?? {}).filter(n => (n.tabId || 'tab_main') === (this.activeTabId || 'tab_main') && noteMatchesParticipant(n, activePerson))
      .length +
     Object.values(this.doc.embeds ?? {}).filter(
      emb => (emb.tabId || 'tab_main') === (this.activeTabId || 'tab_main') && embedMatchesParticipant(emb, activePerson)
     ).length;
    const fSig = `${activePerson.id}|${matchCount}`;
    filterBar.hidden = false;
    if (filterBar._sig !== fSig) {
     filterBar._sig = fSig;
     filterBar.innerHTML = `<span class="pf-dot" style="background:${esc(activePerson.color)}"></span><span>Bidrag från <strong>${esc(activePerson.name)}</strong> (${matchCount})</span>${matchCount > 0 ? '<button type="button" class="btn sm" data-pf-act="focus">Centrera</button>' : ''}<button type="button" class="btn sm" data-pf-act="clear">Rensa (Esc)</button>`;
    }
   } else {
    filterBar.hidden = true;
   }
  }
  drawer.dataset.open = this.drawerOpen || this.drawerPinned ? 'true' : 'false';
  const tabCount = Array.isArray(this.doc.settings?.tabs) ? this.doc.settings.tabs.length : 1;
  const spotlightActive = Boolean(this.doc.settings?.spotlight);
  const sig = JSON.stringify([
   participants.map(p => [p.id, p.online, p.totalCount, p.color]),
   this.highlightPersonId,
   this.drawerOpen,
   this.drawerPinned,
   this.following,
   anon,
   this.isAdmin,
   spotlightActive,
   this.pdGroupsOpen,
   tabCount,
   this.pdTeamCount,
   this.pdTeamsHidden
  ]);
  if (drawer._sig === sig) return;
  drawer._sig = sig;
  drawer.innerHTML = renderParticipantsDrawerHtml({
   participants,
   selectedId: this.highlightPersonId,
   open: this.drawerOpen,
   pinned: this.drawerPinned,
   anonymousMode: anon,
   followingId: this.following,
   isAdmin: this.isAdmin,
   spotlightActive,
   groupsOpen: this.pdGroupsOpen,
   tabCount,
   teamCount: this.pdTeamCount,
   teamsHidden: this.pdTeamsHidden
  });
 }

 renderWatermark() {
  const el = this.$('.watermark');
  if (!el) return;
  const attr = this.getAttribute('watermark');
  const wm = this.doc?.settings.watermark ?? (attr ? {preset: 'none', text: attr, style: 'center', opacity: 0.08} : null);
  if (!wm || (wm.preset === 'none' && !wm.text && !wm.imageUrl)) {
   el.hidden = true;
   el._sig = '';
   return;
  }
  el.hidden = false;
  const sig = `${wm.preset ?? 'none'}|${wm.text ?? ''}|${wm.imageUrl ?? ''}|${wm.style ?? 'center'}|${wm.opacity ?? 0.08}`;
  if (el._sig === sig) return;
  el._sig = sig;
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

 toggleSectionStack(id) {
  const s = this.doc?.sections?.[id];
  if (!s) return;
  if (this.isAdmin) {
   void this.op({type: 'section.update', id, patch: {stacked: !this.isSectionStacked(s)}});
   return;
  }
  if (this.localStackedSections.has(id)) this.localStackedSections.delete(id);
  else this.localStackedSections.add(id);
  this.queueRender();
 }

 stepSectionDeck(id, delta) {
  const cards = this.sectionCardOrder(id);
  if (cards.length < 2) return;
  const cur = this.sectionDeckIndex.get(id) ?? 0;
  const next = (cur + delta + cards.length) % cards.length;
  this.sectionDeckIndex.set(id, next);
  this.queueRender();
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
   const remote = !live ? this.remoteDrags.get(s.id) : null;
   const x = live?.kind === 'section' ? live.x : remote ? remote.x : s.x;
   const y = live?.kind === 'section' ? live.y : remote ? remote.y : s.y;
   const w = live?.kind === 'section-resize' ? live.w : s.w;
   const h = live?.kind === 'section-resize' ? live.h : s.h;
   el.style.transform = `translate(${x}px, ${y}px)`;
   el.style.width = `${w}px`;
   el.style.height = `${h}px`;
   applyToneClass(el, s.color);
   el.classList.toggle('dragging', Boolean((live?.kind === 'section' && live.moved) || remote));
   const isTarget = this.activeSectionId === s.id;
   el.classList.toggle('active-target', isTarget);
   el.setAttribute('aria-current', isTarget ? 'true' : 'false');
   const mergedFresh = Boolean(s.mergedAt && Date.now() - s.mergedAt < 5000);
   el.classList.toggle('is-merged-origin', Boolean(s.mergedFromTab));
   el.classList.toggle('is-merged-fresh', mergedFresh);
   if (this.editingSection === s.id) continue;
   const left = this.doc.settings.pickMode === 'section' ? picksLeft(this.doc, this.me.id, s.id) : null;
   const cards = this.sectionCardOrder(s.id);
   const stacked = cards.length >= 2 && this.isSectionStacked(s);
   const deckIdx = stacked ? (this.sectionDeckIndex.get(s.id) ?? 0) % cards.length : 0;
   const sig = `${s.title}|${s.hint}|${s.locked}|${left}|${this.isAdmin}|${s.pickLimit}|${s.mergedFromTab || ''}|${mergedFresh}|${cards.length}|${stacked}|${deckIdx}`;
   if (el._sig !== sig) {
    el._sig = sig;
    const stackBtn =
     cards.length >= 2
      ? `<button type="button" class="sec-stack-btn${stacked ? ' on' : ''}" data-sact="toggle-stack" title="${stacked ? 'Sprid ut kortleken tillbaka på sina platser' : 'Vik ihop sektionens kort som en blädderbar kortlek'}">${icon('layers', 12)} ${stacked ? `Sprid ut (${cards.length})` : `Kortlek (${cards.length})`}</button>`
      : '';
    const deckBar = stacked
     ? `<div class="section-deck-bar" role="group" aria-label="Kortlek i sektionen"><button type="button" class="btn sm" data-deck="prev" aria-label="Föregående kort">◀</button><span class="section-deck-count">${deckIdx + 1} / ${cards.length}</span><button type="button" class="btn sm" data-deck="next" aria-label="Nästa kort">▶</button><button type="button" class="btn sm" data-deck="expand" style="margin-left:auto">${icon('maximize', 12)} Sprid ut</button></div>`
     : '';
    el.innerHTML = `<header class="section-header"><div class="section-head">${
     this.isAdmin ? `<span class="section-grip" title="Dra för att flytta sektionen">${icon('gripVertical', 15)}</span>` : ''
    }<h3 class="section-title"><span class="section-title-text">${esc(s.title)}</span>${
     s.locked ? `<span class="lock-ico" title="Låst" aria-label="Låst">${icon('lock', 13)}</span>` : ''
    }</h3>${s.mergedFromTab ? `<span class="merge-origin-pill" title="Sammanslagen från fliken ${esc(s.mergedFromTab)}">Från ${esc(s.mergedFromTab)}</span>` : ''}${stackBtn}${
     left !== null ? `<span class="chip" title="Röster kvar i den här sektionen">${icon('starFilled', 11)} ${left} kvar</span>` : ''
    }${this.isAdmin ? `<button class="mini" data-sact="menu" aria-label="Sektionsmeny">${icon('moreHorizontal', 15)}</button>` : ''}</div>${
     s.hint ? `<p class="section-hint">${esc(s.hint)}</p>` : ''
    }</header>${deckBar}${this.isAdmin ? '<div class="resize" aria-hidden="true"></div><div class="resize-e" aria-hidden="true"></div><div class="resize-s" aria-hidden="true"></div>' : ''}`;
    el.querySelector('[data-sact="menu"]')?.addEventListener('click', e => this.sectionMenu(s.id, e.currentTarget));
    el.querySelector('[data-sact="toggle-stack"]')?.addEventListener('click', e => {
     e.stopPropagation();
     this.toggleSectionStack(s.id);
    });
    el.querySelector('[data-deck="prev"]')?.addEventListener('click', e => {
     e.stopPropagation();
     this.stepSectionDeck(s.id, -1);
    });
    el.querySelector('[data-deck="next"]')?.addEventListener('click', e => {
     e.stopPropagation();
     this.stepSectionDeck(s.id, 1);
    });
    el.querySelector('[data-deck="expand"]')?.addEventListener('click', e => {
     e.stopPropagation();
     this.toggleSectionStack(s.id);
    });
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
${this.sectionCardOrder(id).length >= 2 ? `<button type="button" data-s="stack">${icon('layers', 14)} ${this.isSectionStacked(sec) ? 'Sprid ut kortlek' : 'Vik ihop som kortlek'}</button>` : ''}
<div class="pop-row col">
 <span>Sektionsfärg</span>
 <div class="sec-color-row">${getThemePalette(this.getThemePreference())
  .slice(0, THEME_PALETTE_SIZE)
  .map(
   (p, idx) =>
    `<button type="button" class="swatch tone-${idx}${resolveColorTone(sec.color) === idx ? ' on' : ''}" data-sec-tone="tone:${idx}" title="${esc(p.label)}" aria-label="Sektionsfärg ${esc(p.label)}"></button>`
  )
  .join('')}</div>
</div>
<button type="button" data-s="magnet">${icon('magnet', 14)} Gruppera liknande lappar</button>
<button type="button" data-s="note">${icon('pin', 14)} Lägg instruktionslapp</button>
<button type="button" data-s="delete" class="danger">${icon('trash', 14)} Ta bort sektionen</button>`;
  };
  renderPop();
  btn.closest('.section').append(pop);
  this.openPop = pop;
  pop.addEventListener('click', async e => {
   const secTone = e.target.closest('[data-sec-tone]')?.dataset.secTone;
   if (secTone) {
    await this.op({type: 'section.update', id, patch: {color: secTone}});
    renderPop();
    return;
   }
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
   if (act === 'stack') this.toggleSectionStack(id);
   if (act === 'magnet')
    this.op({type: 'magnet.run', sectionId: id}).then(r => {
     if (!r.ok) return;
     const groups = (this.doc?.clusters ?? []).filter(c => c.label !== 'Övrigt');
     toast(this.boardEl, groups.length ? `Grupperade lapparna i ${groups.length} teman.` : 'Hittade inga tydliga teman här än.');
    });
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
  if (this._twinsSeq !== this.doc.seq) {
   this._twinsSeq = this.doc.seq;
   const twins = findTwinPairs(this.doc.notes);
   const twinMap = new Map();
   for (const t of twins) {
    if (!twinMap.has(t.a)) twinMap.set(t.a, {otherId: t.b, score: t.score});
    if (!twinMap.has(t.b)) twinMap.set(t.b, {otherId: t.a, score: t.score});
   }
   this._twinsCache = twinMap;
  }
  const twinOf = this._twinsCache;
  const focusCounts = new Map();
  if (this.selected) focusCounts.set(this.selected, 1);
  if (rtPeers) {
   for (const p of rtPeers.values()) {
    if (p.cid !== this.me.cid && p.focusNote) focusCounts.set(p.focusNote, (focusCounts.get(p.focusNote) ?? 0) + 1);
   }
  }
  const ptsLeft = s.pickMode === 'points' ? pointsLeft(this.doc, this.me.id) : null;
  const boardAnon = this.isAnonymizedView();
  const highlightPerson = !boardAnon && this.highlightPersonId ? this.getParticipantsList().find(p => p.id === this.highlightPersonId) : null;
  const forceNoteId = this._forceNoteRenderId || null;
  this._forceNoteRenderId = null;
  const liveWidgetsSig = this.doc?.liveWidgets ? JSON.stringify(this.doc.liveWidgets) : '';
  const liveOnlineSig = `${this.rt?.peers?.size ?? 0}`;
  const liveTimerSig = s.timer ? `${s.timer.startedAt}:${s.timer.endsAt}` : '';

  // Beräkna kortleksplacering för ihopfällda sektioner utan att röra sparade koordinater.
  const deckLayout = new Map();
  const activeTab = this.activeTabId || 'tab_main';
  for (const sec of Object.values(this.doc.sections)) {
   if ((sec.tabId || 'tab_main') !== activeTab) continue;
   if (!this.isSectionStacked(sec)) continue;
   const cards = this.sectionCardOrder(sec.id);
   if (cards.length < 2) continue;
   const headIdx = (this.sectionDeckIndex.get(sec.id) ?? 0) % cards.length;
   const secX = secDrag?.id === sec.id ? secDrag.x : sec.x;
   const secY = secDrag?.id === sec.id ? secDrag.y : sec.y;
   for (let k = 0; k < cards.length; k++) {
    const card = cards[(headIdx + k) % cards.length];
    if (k === 0) {
     deckLayout.set(card.id, {role: 'top', x: secX + 24, y: secY + 76, z: 7});
    } else if (k <= 3) {
     deckLayout.set(card.id, {role: 'peek', x: secX + 24 + k * 7, y: secY + 76 + k * 5, z: 6 - k});
    } else {
     deckLayout.set(card.id, {role: 'hidden', x: secX + 24, y: secY + 76, z: 1});
    }
   }
  }

  for (const n of Object.values(this.doc.notes)) {
   if ((n.tabId || 'tab_main') !== activeTab) continue;
   seen.add(n.id);
   let el = this.noteEls.get(n.id);
   const fresh = !el;
   const sp = this.getScreenPin(n);
   const targetHost = sp && this.pinnedHud ? this.pinnedHud : layer;
   if (!el) {
    el = document.createElement('article');
    el.className = 'note enter';
    el.dataset.id = n.id;
    targetHost.append(el);
    this.noteEls.set(n.id, el);
    setTimeout(() => el.classList.remove('enter'), 400);
   } else if (el.parentElement !== targetHost) {
    targetHost.append(el);
   }
   if (n.masked) this.wasMasked.add(n.id);
   const deck = sp ? null : deckLayout.get(n.id) || null;
   const d = !deck && this.localDrag?.id === n.id && this.localDrag.kind.startsWith('note') ? this.localDrag : null;
   const sd = this.localDrag?.id === n.id && this.localDrag.kind.startsWith('screen-note') ? this.localDrag : null;
   const multiDrag =
    !sp &&
    !deck &&
    !d &&
    this.localDrag?.kind === 'note' &&
    this.localDrag.moved &&
    this.selectedIds.size > 1 &&
    this.selectedIds.has(this.localDrag.id) &&
    this.selectedIds.has(n.id)
     ? this.localDrag
     : null;
   const remote = !sp && !deck ? this.remoteDrags.get(n.id) : null;
   if (remote && now - remote.at > 3000) this.remoteDrags.delete(n.id);
   const followSec = !sp && !deck && secDrag && n.sectionId === secDrag.id;
   const remoteSec = !sp && !deck && !followSec && n.sectionId ? this.remoteDrags.get(n.sectionId) : null;
   const remoteSecOrig = remoteSec ? this.doc.sections?.[n.sectionId] : null;
   const remoteSecDx = remoteSec && remoteSecOrig ? remoteSec.x - remoteSecOrig.x : 0;
   const remoteSecDy = remoteSec && remoteSecOrig ? remoteSec.y - remoteSecOrig.y : 0;
   const x = sp
    ? sd?.kind === 'screen-note'
     ? sd.x
     : sp.x
    : deck
      ? deck.x
      : (d?.kind === 'note' ? d.x : remote ? remote.x : n.x) + (followSec ? secDx : remoteSecDx) + (multiDrag ? multiDrag.x - multiDrag.ox : 0);
   const y = sp
    ? sd?.kind === 'screen-note'
     ? sd.y
     : sp.y
    : deck
      ? deck.y
      : (d?.kind === 'note' ? d.y : remote ? remote.y : n.y) + (followSec ? secDy : remoteSecDy) + (multiDrag ? multiDrag.y - multiDrag.oy : 0);
   const w = sp ? (sd?.kind === 'screen-note-resize' ? sd.w : sp.w) : d?.kind === 'note-resize' ? d.w : n.w;
   const h = sp ? (sd?.kind === 'screen-note-resize' ? sd.h : sp.h) : d?.kind === 'note-resize' ? d.h : n.h;
   el.style.transform = `translate(${x}px, ${y}px)`;
   el.style.setProperty('--nx', `${x}px`);
   el.style.setProperty('--ny', `${y}px`);
   el.style.width = `${w}px`;
   if (deck) el.style.zIndex = String(deck.z);
   else if (!d && !sd && !this.selectedIds.has(n.id) && this.selected !== n.id && !el.style.zIndex) el.style.zIndex = '';
   el.classList.toggle('screen-pinned', Boolean(sp));
   el.classList.toggle('in-deck', Boolean(deck));
   el.classList.toggle('deck-top', deck?.role === 'top');
   el.classList.toggle('deck-peek', deck?.role === 'peek');
   el.classList.toggle('deck-hidden', deck?.role === 'hidden');
   const canWriteCard = canEdit(this.doc, n, this.me).ok;
   const singleTimer = !n.masked && !n.collapsed && (n.kind === 'note' || n.kind === 'text' || n.kind === 'heading') ? extractSingleTimerToken(n.text) : null;
   el.classList.toggle('is-timer-card', Boolean(singleTimer));
   if (singleTimer) {
    const tw = Math.max(160, Number(w) || 260);
    const th = Math.max(96, Number(h) || 154);
    const scale = Math.max(0.62, Math.min(3.8, Math.min(tw / 230, th / 138)));
    el.style.setProperty('--timer-w', `${tw}px`);
    el.style.setProperty('--timer-h', `${th}px`);
    el.style.setProperty('--timer-scale', scale.toFixed(3));
    el.dataset.timerCompact = tw < 210 || th < 126 ? '1' : '0';
   } else {
    el.style.removeProperty('--timer-w');
    el.style.removeProperty('--timer-h');
    el.style.removeProperty('--timer-scale');
    delete el.dataset.timerCompact;
   }
   if (n.kind === 'checklist' && d?.kind !== 'note-resize' && sd?.kind !== 'screen-note-resize' && !sp && !n.collapsed) {
    const chkLen = (n.items || n.checklist || []).length;
    el.style.height = 'auto';
    el.style.minHeight = `${computeChecklistHeight(chkLen, h)}px`;
   } else if (n.kind === 'table' && d?.kind !== 'note-resize' && sd?.kind !== 'screen-note-resize' && !sp && !n.collapsed) {
    const rowLen = Math.max(1, (n.rows || []).length);
    el.style.height = 'auto';
    el.style.minHeight = `${computeTableHeight(rowLen, h, canWriteCard)}px`;
   } else {
    el.style.height = `${h}px`;
    el.style.minHeight = '';
   }
   if (highlightPerson) {
    el.dataset.authorMatch = noteMatchesParticipant(n, highlightPerson) ? 'true' : 'false';
   } else {
    delete el.dataset.authorMatch;
   }
   if (n.kind === 'heading' || n.kind === 'text') {
    for (let ti = 0; ti < THEME_PALETTE_SIZE; ti++) el.classList.remove(`tone-${ti}`);
    delete el.dataset.tone;
    el.style.removeProperty('--card-ink');
    const cssColor = n.color === '#18181b' ? 'var(--ink)' : n.color;
    el.style.setProperty('--c', cssColor);
   } else {
    applyToneClass(el, n.color, {fallbackInk: n.kind === 'note'});
   }
   el.dataset.style = n.cardStyle || 'solid';
   if (n.font) el.dataset.font = n.font;
   else delete el.dataset.font;
   el.classList.toggle('collapsed', Boolean(n.collapsed));
   el.classList.toggle('dragging', Boolean(d?.moved || sd?.moved || multiDrag || remote || followSec || remoteSec));
   el.classList.toggle('selected', this.selected === n.id || this.selectedIds.has(n.id));
   el.classList.toggle('shape-cloud', n.shape === 'cloud');
   el.classList.toggle('shape-diamond', n.shape === 'diamond');
   el.classList.toggle('spotlight-target', s.spotlight?.noteId === n.id);
   el.classList.toggle('shared-focus', (focusCounts.get(n.id) ?? 0) >= 2);
   const mergedFresh = Boolean(n.mergedAt && now - n.mergedAt < 5000);
   el.classList.toggle('is-merged-origin', Boolean(n.mergedFromTab));
   el.classList.toggle('is-merged-fresh', mergedFresh);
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
   const hasRichLive =
    (typeof n.text === 'string' && (n.text.includes('[[') || n.text.includes('@'))) ||
    (typeof n.title === 'string' && (n.title.includes('[[') || n.title.includes('@')));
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
    ptsLeft,
    mergedFresh,
    boardAnon,
    Boolean(sp),
    this._graphRev,
    this._editingTimerNoteIds?.has(n.id) ? 'te1' : 'te0',
    hasRichLive ? `${liveWidgetsSig}|${liveOnlineSig}|${liveTimerSig}|${n.text?.includes('[[progress:') ? this.doc.seq : ''}` : ''
   ].join('|');
   if (this.editing === n.id) continue;
   if (el._note === n && el._sig === sig && !fresh && forceNoteId !== n.id) continue;
   const activeEl = this.root.activeElement;
   if (forceNoteId !== n.id && activeEl && el.contains(activeEl) && !n.collapsed && !n.masked) {
    if (n.kind === 'checklist') {
     const list =
      Array.isArray(n.items) && n.items.length ? n.items : Array.isArray(n.checklist) && n.checklist.length ? n.checklist : [{id: 'c1', text: '', done: false}];
     const existingInputs = [...el.querySelectorAll('[data-bchk-text]')];
     if (existingInputs.length === list.length && existingInputs.every((inp, idx) => inp.dataset.itemId === String(list[idx].id))) {
      const titleInp = el.querySelector(`[data-bchk-title="${n.id}"]`);
      if (titleInp && titleInp !== activeEl && titleInp.value !== (n.title || 'Checklista')) titleInp.value = n.title || 'Checklista';
      list.forEach((it, idx) => {
       const rowInp = existingInputs[idx];
       const cb = el.querySelector(`[data-bchk-toggle="${n.id}"][data-item-id="${it.id}"]`);
       if (cb && cb !== activeEl) cb.checked = Boolean(it.done);
       rowInp.closest('.b-chk-row')?.classList.toggle('done', Boolean(it.done));
       if (rowInp !== activeEl && rowInp.value !== (it.text || '')) rowInp.value = it.text || '';
      });
      el._note = n;
      el._sig = sig;
      continue;
     }
    } else if (n.kind === 'table') {
     const hdrs = Array.isArray(n.headers) && n.headers.length ? n.headers : ['Kolumn 1', 'Kolumn 2'];
     const tblRows = Array.isArray(n.rows) && n.rows.length ? n.rows : [hdrs.map(() => '')];
     const hdrInputs = el.querySelectorAll('[data-btbl-hdr]');
     const cellInputs = el.querySelectorAll('[data-btbl-cell]');
     if (hdrInputs.length === hdrs.length && cellInputs.length === tblRows.length * hdrs.length) {
      const titleInp = el.querySelector(`[data-btbl-title="${n.id}"]`);
      if (titleInp && titleInp !== activeEl && titleInp.value !== (n.title || 'Tabell')) titleInp.value = n.title || 'Tabell';
      hdrInputs.forEach((inp, ci) => {
       if (inp !== activeEl && inp.value !== String(hdrs[ci] ?? '')) inp.value = String(hdrs[ci] ?? '');
      });
      cellInputs.forEach(inp => {
       const ri = Number(inp.dataset.row);
       const ci = Number(inp.dataset.col);
       const val = String(tblRows[ri]?.[ci] ?? '');
       if (inp !== activeEl && inp.value !== val) inp.value = val;
      });
      el._note = n;
      el._sig = sig;
      continue;
     }
    } else if (singleTimer && this._editingTimerNoteIds?.has(n.id)) {
     el._note = n;
     el._sig = sig;
     continue;
    }
   }
   el._note = n;
   el._sig = sig;
   const lock = canEdit(this.doc, n, this.me);
   const isAnon = Boolean(boardAnon || n.anonymous);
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
   const hasMeta = Boolean(n.claimedBy || (s.pickMode !== 'off' && n.picks.length) || (n.hidden && !n.masked) || commentCount || n.mergedFromTab);
   el.classList.toggle('empty-meta', !hasMeta);
   el.setAttribute(
    'aria-label',
    n.masked
     ? `Hemlig lapp från ${isAnon ? 'Anonym' : n.authorName}`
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
   const claimLabel = n.claimedBy ? (isAnon && n.claimedBy.id !== this.me.id ? 'Anonym' : n.claimedBy.id === this.me.id ? 'Din' : n.claimedBy.name) : '';
   const claim = n.claimedBy
    ? `<span class="claim" style="--pc:${isAnon ? '#64748b' : (claimPeer?.color ?? '#52525b')}" title="Ansvarig: ${esc(isAnon && n.claimedBy.id !== this.me.id ? 'Anonym' : n.claimedBy.name)}">${icon('lock', 10)} ${esc(claimLabel)}</span>`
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
       `<button type="button" data-act="claim" aria-label="${canRelease ? 'Släpp ansvar' : 'Ta ansvar'}" title="${canRelease ? 'Släpp ansvar' : 'Ta ansvar – låser lappen åt dig'}">${icon(canRelease ? 'unlock' : 'hand', 14)}</button>`
      );
    }
    tools.push(
     `<button type="button" data-act="comment" aria-label="Kommentarer" title="Kommentarer">${icon('messageSquare', 14)}${commentCount ? `<span class="tool-badge">${commentCount}</span>` : ''}</button>`
    );
    if (!s.frozen || this.isAdmin)
     tools.push(
      `<button type="button" data-act="connect" aria-label="Koppla pil" title="Koppla till annat objekt (L eller Ctrl+dra)">${icon('link2', 14)}</button>`
     );
    if (this.isAdmin)
     tools.push(
      `<button type="button" data-act="spotlight" class="${s.spotlight?.noteId === n.id ? 'on' : ''}" aria-label="Spotlight" title="Fokusera gruppen här (Spotlight)">${icon('target', 14)}</button>`
     );
    tools.push(
     `<button type="button" data-act="screen-pin" class="${sp ? 'on' : ''}" aria-label="${sp ? 'Lossa från din skärm' : 'Fäst på din skärm'}" title="${sp ? 'Lossa från din skärm (följer med ytan igen)' : 'Fäst lokalt på din skärm (stannar vid pan/zoom)'}">${icon('monitor', 14)}</button>`
    );
    if (n.kind === 'image' && n.imageUrl) {
     tools.push(`<button type="button" data-act="enlarge" aria-label="Förstora bild" title="Förstora bild (dubbelklick)">${icon('maximize', 14)}</button>`);
    }
    tools.push(`<button type="button" data-act="copy" aria-label="Kopiera objekt" title="Kopiera objekt till Urklippshistorik">⧉</button>`);
    if (n.kind !== 'heading' && n.kind !== 'text' && n.kind !== 'qr')
     tools.push(`<button type="button" data-act="react" aria-label="Reagera" title="Reagera">${icon('smile', 14)}</button>`);
    if (lock.ok) {
     if (n.kind !== 'qr') tools.push(`<button type="button" data-act="edit" aria-label="Redigera text" title="Redigera">${icon('pencil', 14)}</button>`);
     if (s.colorMode === 'free' || this.isAdmin)
      tools.push(`<button type="button" data-act="color" aria-label="Byt färg" title="Färg">${icon('palette', 14)}</button>`);
     if (n.kind !== 'heading' && n.kind !== 'text' && n.kind !== 'qr') {
      tools.push(
       `<button type="button" data-act="collapse" class="${n.collapsed ? 'on' : ''}" aria-label="${n.collapsed ? 'Expandera kort' : 'Komprimera kort'}" title="${n.collapsed ? 'Expandera kort' : 'Komprimera kort'}">${icon(n.collapsed ? 'maximize' : 'layers', 14)}</button>`
      );
      tools.push(`<button type="button" data-act="style" aria-label="Stil och typsnitt" title="Stil, typsnitt & anonymitet">${icon('sliders', 14)}</button>`);
     }
     if (n.kind === 'note' || n.kind === 'ticket')
      tools.push(
       `<button type="button" data-act="ticket" aria-label="${n.kind === 'ticket' ? 'Gör till lapp' : 'Gör till ticket'}" title="${n.kind === 'ticket' ? 'Gör till lapp' : 'Gör till ticket'}">${icon(n.kind === 'ticket' ? 'stickyNote' : 'ticket', 14)}</button>`
      );
     if (this.isAdmin && n.kind !== 'heading' && n.kind !== 'text' && n.kind !== 'qr')
      tools.push(
       `<button type="button" data-act="pin" class="${n.pinned ? 'on' : ''}" aria-label="${n.pinned ? 'Lossa' : 'Nåla fast'}" title="${n.pinned ? 'Lossa' : 'Nåla fast (låst för deltagare)'}">${icon('pin', 14)}</button>`
      );
     tools.push(`<button type="button" data-act="delete" aria-label="Ta bort" title="Ta bort">${icon('trash', 14)}</button>`);
    }
   }
   const placeholder = n.kind === 'heading' ? 'Klicka för rubrik' : n.kind === 'text' ? 'Klicka för text' : 'Klicka för att skriva';
   const displayAuthor = isAnon ? 'Anonym' : n.authorName;
   const coCount = isAnon ? 0 : (n.coAuthors?.filter(a => a !== n.authorName).length ?? 0);
   const safeStr = v => (v === null || v === undefined ? '' : String(v));
   const firstLine = (n.title || n.text || '').split('\n')[0] || 'Tomt kort';
   el.classList.toggle('shortcut-card', n.kind === 'shortcut');
   el.classList.toggle('image-card', n.kind === 'image');
   el.classList.toggle('person-card', n.kind === 'person');
   el.classList.toggle('qr-card', n.kind === 'qr');
   const shapeBg =
    n.shape === 'diamond'
     ? '<svg class="note-shape-bg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polygon points="50,3 97,50 50,97 3,50"/></svg>'
     : n.shape === 'cloud'
       ? '<svg class="note-shape-bg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M24,84 C12,84 4,76 4,65 C4,56 10,49 18,47 C17,44 17,41 18,37 C20,26 30,19 41,21 C46,12 58,9 68,14 C75,18 79,25 79,33 C89,35 96,43 96,54 C96,67 86,77 74,78 C71,82 65,85 58,85 C52,85 47,83 43,80 C38,83 31,84 24,84 Z"/></svg>'
       : '';
   let bodyHtml = '';
   if (n.masked) {
    bodyHtml = `<div class="note-text secret"><span class="squiggle"></span><span class="squiggle short"></span><span class="squiggle"></span><em>${icon('eyeOff', 12)} ${esc(displayAuthor)} skriver i hemlighet</em></div>`;
   } else if (n.collapsed) {
    bodyHtml = `<div class="note-collapsed-row"><div class="note-title-preview">${esc(firstLine)}</div>${lock.ok ? `<button type="button" class="note-expand-inline" data-act="collapse" aria-label="Expandera kort" title="Expandera kort">${icon('maximize', 13)}</button>` : ''}</div>`;
   } else if (n.kind === 'qr') {
    const fallback = resolveShareInfo({
     roomId: this.boardId,
     tool: 'whiteboard',
     server: this.server,
     shareUrl: this.getAttribute('share-url') || '',
     code: this.getAttribute('room-code') || ''
    });
    const qrUrl = n.qrUrl || this.meta?.joinUrl || fallback.joinUrl;
    const qrCode = n.qrCode || this.meta?.code || fallback.code;
    const qrHost = formatQrHostHint(qrUrl);
    bodyHtml = `<button type="button" class="b-qr-wrap" data-open-qr aria-label="Visa QR-kod i stort" title="Klicka för stor QR-kod &amp; länk">${renderUnifiedQrCardHtml({joinUrl: qrUrl, code: qrCode, label: n.title || '', hostHint: qrHost, size: 172, compact: true})}</button>`;
   } else if (n.kind === 'image' && n.imageUrl) {
    bodyHtml = `<img class="b-image-card-img" src="${esc(n.imageUrl)}" alt="${esc(safeStr(n.title || 'Bild'))}"><div class="b-image-cap">${esc(safeStr(n.title || n.text || 'Bild'))}</div>`;
   } else if (n.kind === 'person') {
    const pName = safeStr(n.personName || n.title || n.text || 'Person');
    const pRole = safeStr(n.personRole || n.text || '');
    const pEmail = safeStr(n.personEmail || '');
    bodyHtml = `<div class="b-person-row"><span class="b-person-av">${esc(initials(pName))}</span><div class="b-person-meta"><strong>${esc(pName)}</strong>${pRole ? `<small>${esc(pRole)}</small>` : ''}${pEmail ? `<small>${esc(pEmail)}</small>` : ''}</div></div>`;
   } else if (n.kind === 'shortcut') {
    bodyHtml = `<div class="ticket-title">${esc(safeStr(n.title || n.shortcut?.label || 'Genväg'))}</div>${n.text ? `<div class="note-text" style="font-size:12.5px;opacity:.8">${esc(n.text)}</div>` : ''}<button type="button" class="b-shortcut-btn" data-open-shortcut="${n.id}" title="Öppna källa">↗ Öppna ${esc(safeStr(n.shortcut?.targetTool || 'flik'))}</button>`;
   } else if (n.kind === 'table') {
    const hdrs = Array.isArray(n.headers) && n.headers.length ? n.headers.map(safeStr) : ['Kolumn 1', 'Kolumn 2'];
    const tblRows = Array.isArray(n.rows) && n.rows.length ? n.rows : [hdrs.map(() => '')];
    const ghostRow = lock.ok
     ? `<tr class="b-tbl-ghost">${hdrs.map((_, ci) => `<td><input type="text" data-btbl-ghost="${n.id}" data-col="${ci}" placeholder="${ci === 0 ? '+ Ny rad (Tab)…' : '…'}" aria-label="Ny rad, kolumn ${ci + 1}"></td>`).join('')}<td class="b-tbl-act"></td></tr>`
     : '';
    bodyHtml = `<div class="b-card-head"><input type="text" class="b-card-title-inp" data-btbl-title="${n.id}" value="${esc(safeStr(n.title || 'Tabell'))}" ${lock.ok ? '' : 'readonly'} aria-label="Tabellrubrik"></div>
<div class="b-table-wrap"><table class="b-table"><thead><tr>${hdrs.map((h, ci) => `<th><div class="b-th-wrap"><input type="text" data-btbl-hdr="${n.id}" data-col="${ci}" value="${esc(h)}" ${lock.ok ? '' : 'readonly'}>${lock.ok && hdrs.length > 1 ? `<button type="button" class="b-mini-del" data-bcard-act="tbl-del-col" data-nid="${n.id}" data-col="${ci}" title="Ta bort kolumn">×</button>` : ''}</div></th>`).join('')}${lock.ok ? '<th class="b-tbl-act"></th>' : ''}</tr></thead><tbody>${tblRows.map((r, ri) => `<tr>${hdrs.map((_, ci) => `<td><input type="text" data-btbl-cell="${n.id}" data-row="${ri}" data-col="${ci}" value="${esc(safeStr(r?.[ci]))}" ${lock.ok ? '' : 'readonly'}></td>`).join('')}${lock.ok ? `<td class="b-tbl-act">${tblRows.length > 1 ? `<button type="button" class="b-mini-del" data-bcard-act="tbl-del-row" data-nid="${n.id}" data-row="${ri}" title="Ta bort rad">×</button>` : ''}</td>` : ''}</tr>`).join('')}${ghostRow}</tbody></table></div>
${lock.ok ? `<div class="b-card-actions"><button type="button" class="btn sm" data-bcard-act="tbl-add-row" data-nid="${n.id}">+ Rad</button><button type="button" class="btn sm" data-bcard-act="tbl-add-col" data-nid="${n.id}">+ Kol</button></div>` : ''}`;
   } else if (n.kind === 'checklist') {
    const list =
     Array.isArray(n.items) && n.items.length ? n.items : Array.isArray(n.checklist) && n.checklist.length ? n.checklist : [{id: 'c1', text: '', done: false}];
    bodyHtml = `<div class="b-card-head"><input type="text" class="b-card-title-inp" data-bchk-title="${n.id}" value="${esc(safeStr(n.title || 'Checklista'))}" ${lock.ok ? '' : 'readonly'} aria-label="Checklistrubrik"></div>
<div class="b-chk-list">${list.map(it => `<div class="b-chk-row${it.done ? ' done' : ''}"><input type="checkbox" data-bchk-toggle="${n.id}" data-item-id="${esc(it.id)}" ${it.done ? 'checked' : ''} ${lock.ok ? '' : 'disabled'}><input type="text" class="b-chk-inp" data-bchk-text="${n.id}" data-item-id="${esc(it.id)}" placeholder="Lägg till rad (Enter = ny)…" value="${esc(safeStr(it.text))}" ${lock.ok ? '' : 'readonly'}>${lock.ok && list.length > 1 ? `<button type="button" class="b-mini-del" data-bcard-act="chk-del" data-nid="${n.id}" data-item-id="${esc(it.id)}" title="Ta bort rad">×</button>` : ''}</div>`).join('')}</div>
${lock.ok ? `<div class="b-card-actions"><button type="button" class="btn sm" data-bcard-act="chk-add" data-nid="${n.id}">+ Lägg till</button></div>` : ''}`;
   } else if (singleTimer) {
    const tState = singleTimer.isRoomTimer ? this.getRoomTimerValue('room') : this.getWidgetStateValue(singleTimer.id);
    const disp = computeTimerStateDisplay(tState, singleTimer.specInfo, now);
    const clockText = formatCountdownMs(disp.remainingMs);
    const durMs =
     Number(tState?.durationMs) || (Number(tState?.duration) ? Number(tState.duration) * 1000 : 0) || Number(singleTimer.specInfo?.durationMs || 0);
    const pct = durMs > 0 ? Math.max(0, Math.min(100, Math.round((disp.remainingMs / durMs) * 100))) : 100;
    const urgent = disp.remainingMs > 0 && disp.remainingMs <= 10_000;
    const labelText = String(tState?.label || singleTimer.label || (singleTimer.isRoomTimer ? 'Rumstimer' : 'Timer'));
    const statusText = disp.done ? 'Klar' : disp.running ? 'Pågår' : tState ? 'Pausad' : 'Redo';
    const isEditingTimer = Boolean(this._editingTimerNoteIds?.has(n.id) && lock.ok);
    const canControl = singleTimer.isRoomTimer ? this.isAdmin : true;
    const presetSpecs = ['1m', '3m', '5m', '10m', '15m'];
    bodyHtml = `<div class="b-timer-card">
 <div class="b-timer-head"><span class="b-timer-label">${esc(labelText)}</span><span class="b-timer-badge${disp.running ? ' is-running' : ''}${disp.done ? ' is-done' : ''}">${esc(statusText)}</span></div>
 <div class="b-timer-display${disp.running ? ' is-running' : ''}${disp.done ? ' is-done' : ''}" data-live-timer="${esc(singleTimer.id)}" data-timer-spec="${esc(singleTimer.spec || '')}" data-timer-clock-only="1" data-chip-raw="${esc(String(n.text || '').trim())}"><span class="c-chip-lbl">${esc(clockText)}</span></div>
 <div class="b-timer-bar" aria-hidden="true"><span class="b-timer-bar-fill${urgent ? ' is-urgent' : ''}" style="width:${pct}%"></span></div>
 ${
  canControl || lock.ok
   ? `<div class="b-timer-controls">${
      canControl
       ? `<button type="button" class="b-timer-btn primary" data-btimer-act="toggle" data-nid="${n.id}" title="${disp.running ? 'Pausa timer' : 'Starta timer'}" aria-label="${disp.running ? 'Pausa' : 'Starta'}">${disp.running ? '⏸' : '▶'}</button><button type="button" class="b-timer-btn" data-btimer-act="sub1m" data-nid="${n.id}" title="Minska 1 minut">-1m</button><button type="button" class="b-timer-btn" data-btimer-act="add1m" data-nid="${n.id}" title="Lägg till 1 minut">+1m</button><button type="button" class="b-timer-btn" data-btimer-act="reset" data-nid="${n.id}" title="Återställ timer">↺</button>`
       : ''
     }${lock.ok ? `<button type="button" class="b-timer-btn${isEditingTimer ? ' on' : ''}" data-btimer-act="edit" data-nid="${n.id}" title="Ändra tid eller etikett">✎ Tid</button>` : ''}</div>`
   : ''
 }
 ${
  isEditingTimer
   ? `<div class="b-timer-editor">
   <div class="b-timer-presets">${presetSpecs.map(spSpec => `<button type="button" class="b-timer-preset${singleTimer.spec === spSpec ? ' on' : ''}" data-btimer-preset="${spSpec}" data-nid="${n.id}">${spSpec}</button>`).join('')}</div>
   <form class="b-timer-form" data-btimer-form="${n.id}">
    <input type="text" class="b-timer-inp" data-btimer-spec="${n.id}" value="${esc(singleTimer.spec || '5m')}" placeholder="5m, 90s, 14:30" aria-label="Tid">
    <input type="text" class="b-timer-inp" data-btimer-label="${n.id}" value="${esc(tState?.label || singleTimer.label || '')}" placeholder="Etikett (valfri)" aria-label="Etikett">
    <button type="submit" class="b-timer-save">Spara</button>
   </form>
  </div>`
   : ''
 }
</div>`;
   } else {
    const richBody = n.text ? this.renderBoardRichText(n.text) : `<span class="placeholder">${lock.ok ? placeholder : ''}</span>`;
    bodyHtml = `${n.kind === 'ticket' && n.title ? `<div class="ticket-title">${this.renderBoardRichText(n.title)}</div>` : ''}<div class="note-text">${richBody}</div>`;
   }
   const authorColor = isAnon
    ? '#64748b'
    : (rtPeers ? [...rtPeers.values()].find(p => p.id === n.authorId || p.name === n.authorName)?.color : null) || colorFor(n.authorId || displayAuthor);
   const ticketHead =
    n.kind === 'ticket'
     ? `<div class="ticket-head"><span class="ticket-no">#${ticketNo.get(n.id)}</span><span class="ticket-sender" title="Avsändare: ${esc(displayAuthor)}"><span class="ticket-sender-dot" style="--sc:${esc(sanitizeCssColor(authorColor, '#64748b'))}"></span><span>${esc(displayAuthor)}${coCount > 0 ? ` +${coCount}` : ''}</span></span></div>`
     : '';
   const mergePill = n.mergedFromTab
    ? `<span class="merge-origin-pill" title="Sammanslagen från fliken ${esc(n.mergedFromTab)}">Från ${esc(n.mergedFromTab)}</span>`
    : '';
   const typingLabel = isAnon ? 'Någon skriver…' : `${editor?.name} skriver…`;
   el.innerHTML = `${shapeBg}${ticketHead}${bodyHtml}
<footer class="note-meta">${n.hidden && !n.masked ? `<span class="chip ghost">${icon('eyeOff', 11)} Bara du ser texten</span>` : ''}${n.liveRef ? `<span class="pulse-vote-chip" title="Live-länkad — uppdateras automatiskt från anteckning">⚡ Live</span>` : ''}${Number(n.pulseVotes) > 0 ? `<span class="pulse-vote-chip" title="Röster från ${esc(toolFullName('pulse'))}">⚡ ${Number(n.pulseVotes)}</span>` : ''}${mergePill}${claim}${picks}${ptsBar}${twinPill}${cmtPill}<span class="author" title="${esc(displayAuthor)}${coCount > 0 ? ` (+${coCount})` : ''}">${n.kind === 'heading' || n.kind === 'text' || n.kind === 'ticket' || n.kind === 'qr' ? '' : `${esc(displayAuthor)}${coCount > 0 ? ` +${coCount}` : ''}`}</span></footer>
${reactions ? `<div class="reactions">${reactions}</div>` : ''}
${editor ? `<div class="typing" style="--pc:${isAnon ? '#64748b' : esc(sanitizeCssColor(editor.color, '#64748b'))}">${icon('pencil', 11)} ${esc(typingLabel)}</div>` : ''}
${tools.length ? `<div class="note-tools" role="toolbar" aria-label="Lappverktyg">${tools.join('')}</div>` : ''}
${sp || (lock.ok && !n.masked) ? `<div class="resize" aria-hidden="true"></div><div class="resize-e" aria-hidden="true"></div><div class="resize-s" aria-hidden="true"></div>` : ''}`;
  }
  for (const [id, el] of this.noteEls) {
   if (!seen.has(id)) {
    el.classList.add('leave');
    this.noteEls.delete(id);
    setTimeout(() => el.remove(), 200);
    if (this.selected === id) this.selected = null;
   }
  }
  const cloneDrag = this.localDrag?.kind === 'note-clone' && this.localDrag.moved ? this.localDrag : null;
  const activeGhosts = new Set();
  if (cloneDrag) {
   const moveDx = cloneDrag.x - cloneDrag.ox;
   const moveDy = cloneDrag.y - cloneDrag.oy;
   for (const sid of cloneDrag.sourceIds || []) {
    const sn = this.doc?.notes?.[sid];
    const srcEl = this.noteEls.get(sid);
    if (!sn || !srcEl) continue;
    activeGhosts.add(sid);
    let ghost = layer.querySelector(`[data-clone-ghost="${sid}"]`);
    if (!ghost) {
     ghost = srcEl.cloneNode(true);
     ghost.removeAttribute('data-id');
     ghost.dataset.cloneGhost = sid;
     ghost.style.pointerEvents = 'none';
     ghost.style.opacity = '0.78';
     ghost.style.zIndex = '9999';
     ghost.classList.add('dragging');
     layer.append(ghost);
    }
    const gx = Math.round(sn.x + moveDx);
    const gy = Math.round(sn.y + moveDy);
    ghost.style.transform = `translate(${gx}px, ${gy}px)`;
    ghost.style.setProperty('--nx', `${gx}px`);
    ghost.style.setProperty('--ny', `${gy}px`);
   }
  }
  for (const ghost of layer.querySelectorAll('[data-clone-ghost]')) {
   if (!activeGhosts.has(ghost.dataset.cloneGhost)) ghost.remove();
  }
  if (this.root) {
   if (!this._liveTicker) {
    this._liveTicker = attachLiveTokenTicker(this.root, {
     getWidgetState: id => this.getWidgetStateValue(id),
     getRoomTimer: id => this.getRoomTimerValue(id)
    });
   } else {
    this._liveTicker.refresh();
   }
  }
 }

 renderLocalQrCard() {
  const hud = this.pinnedHud;
  if (!hud) return;
  let el = hud.querySelector('[data-id="__local_qr__"]');
  if (!this.localQr || !this.doc) {
   el?.remove();
   return;
  }
  if (!el) {
   el = document.createElement('article');
   el.className = 'note qr-card screen-pinned local-qr';
   el.dataset.id = '__local_qr__';
   hud.append(el);
  }
  const sd = this.localDrag?.id === '__local_qr__' && this.localDrag.kind.startsWith('screen-note') ? this.localDrag : null;
  const x = sd?.kind === 'screen-note' ? sd.x : this.localQr.x;
  const y = sd?.kind === 'screen-note' ? sd.y : this.localQr.y;
  const w = sd?.kind === 'screen-note-resize' ? sd.w : this.localQr.w;
  const h = sd?.kind === 'screen-note-resize' ? sd.h : this.localQr.h;
  el.style.transform = `translate(${x}px, ${y}px)`;
  el.style.setProperty('--nx', `${x}px`);
  el.style.setProperty('--ny', `${y}px`);
  el.style.width = `${w}px`;
  el.style.height = `${h}px`;
  el.classList.toggle('dragging', Boolean(sd?.moved));
  const fallback = resolveShareInfo({
   roomId: this.boardId,
   tool: 'whiteboard',
   server: this.server,
   shareUrl: this.getAttribute('share-url') || '',
   code: this.getAttribute('room-code') || ''
  });
  const qrUrl = this.meta?.joinUrl || fallback.joinUrl;
  const qrCode = this.meta?.code || fallback.code;
  const sig = `${qrUrl}|${qrCode}`;
  if (el._sig === sig) return;
  el._sig = sig;
  const qrHost = formatQrHostHint(qrUrl);
  el.innerHTML = `<button type="button" class="b-qr-wrap" data-open-qr aria-label="Visa QR-kod i stort" title="Klicka för stor QR-kod &amp; länk">${renderUnifiedQrCardHtml({joinUrl: qrUrl, code: qrCode, hostHint: qrHost, size: 172, compact: true})}</button><div class="note-tools" role="toolbar" aria-label="QR-verktyg"><button type="button" data-local-qr-copy aria-label="Kopiera QR-länk" title="Kopiera QR-länk och kod till urklipp">⧉</button><button type="button" data-local-qr-close aria-label="Dölj lokal QR-kod" title="Dölj från din skärm">${icon('x', 14)}</button></div><div class="resize" aria-hidden="true"></div><div class="resize-e" aria-hidden="true"></div><div class="resize-s" aria-hidden="true"></div>`;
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
  const themeDef = getStudioTheme(themePref);
  const soundOn = isSoundEnabled();
  const roomRate = list.reduce((sum, p) => sum + (p.typingRate ?? 0), 0);
  const notesList = Object.values(this.doc.notes ?? {});
  const noteCount = notesList.filter(n => n.kind !== 'heading' && n.kind !== 'text').length;
  const secCount = Object.keys(this.doc.sections ?? {}).length;
  const voteTotal = notesList.reduce((sum, n) => sum + (n.picks?.length ?? 0), 0);
  const statsLabel = `${noteCount} kort · ${secCount} sek${voteTotal > 0 ? ` · ${voteTotal} röst` : ''}`;
  const anonView = this.isAnonymizedView();
  const lensLabels = {normal: 'Normal', heat: 'Värme', resonance: 'Resonans', owners: 'Ägare'};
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
   anonView,
   timer ? [timer.startedAt, timer.endsAt, timer.duration] : null,
   shown.map(p => [p.cid, anonView ? 'Anonym' : p.name, p.color, p.role]),
   list.length,
   this.hasAttribute('embed'),
   hasScatteredItems(this.doc, this.activeTabId),
   this.history.canUndo(),
   this.history.canRedo()
  ]);
  if (bar._sig !== sig) {
   bar._sig = sig;
   const timerHtml = timer
    ? `<div class="top-timer"><div class="timer-pill" data-timer-pill>${icon('clock', 13)}${
       this.isAdmin
        ? `<button type="button" class="timer-time timer-time-btn" data-top="timer-menu" title="Klicka för att ändra timer-tid">${formatClock(Math.max(0, Math.ceil((timer.endsAt - Date.now()) / 1000)))}</button><button type="button" data-top="timer-add" title="Lägg till 1 minut">+1m</button><button type="button" data-top="timer-stop" aria-label="Stoppa timer" title="Stoppa timer">${icon('square', 11)}</button>`
        : `<span class="timer-time">${formatClock(Math.max(0, Math.ceil((timer.endsAt - Date.now()) / 1000)))}</span>`
      }</div></div>`
    : this.isAdmin
      ? `<div class="top-timer"><button class="btn rail" data-top="timer-menu" title="Starta timer">${icon('clock', 15)}<span>Timer</span></button></div>`
      : '';
   bar.innerHTML = `<div class="brand"><span class="logo" aria-hidden="true">${icon('boardMark', 19)}</span><h1 class="title" ${this.isAdmin ? 'title="Klicka för att byta namn på sessionen" tabindex="0" role="button"' : ''}><span>${esc(this.doc.title)}</span>${this.isAdmin ? `<span class="title-edit-ico" aria-hidden="true">${icon('pencil', 12)}</span>` : ''}</h1>${this.doc.closedAt ? '<span class="chip">Stängt</span>' : ''}<span class="stats-chip" title="Sammanfattning för boardet">${statsLabel}</span><span class="status" aria-live="polite"></span></div>
${timerHtml}
${roomRate > 0 ? `<span class="energy-chip${roomRate >= 6 ? ' hot' : ''}" title="Rumspuls (skrivaktivitet senaste minuten)">${icon('activity', 12)} ${roomRate}/m</span>` : ''}
<div class="people" aria-label="${list.length} deltagare">${shown
    .map(p => {
     const safeColor = anonView ? '#64748b' : sanitizeCssColor(p.color, '#64748b');
     const safeAvatar = !anonView ? sanitizeImageUrl(p.avatar) : '';
     const label = anonView ? 'Anonym' : p.name;
     return `<button class="avatar${p.cid === this.me.cid ? ' me' : ''}${this.following === p.cid ? ' following' : ''}" style="--c:${esc(safeColor)}" data-cid="${esc(p.cid)}" title="${esc(label)}${p.role === 'admin' ? ' (facilitator)' : ''}${p.cid === this.me.cid ? ' – du' : ' – klicka för att följa'}" aria-label="${esc(label)}">${
      safeAvatar ? `<img src="${esc(safeAvatar)}" alt="">` : esc(initials(anonView ? '?' : p.name))
     }${p.role === 'admin' ? `<i aria-hidden="true">${icon('starFilled', 8)}</i>` : ''}</button>`;
    })
    .join('')}${list.length > shown.length ? `<span class="avatar more">+${list.length - shown.length}</span>` : ''}</div>
<div class="actions"><span class="suite-history-group" role="group" aria-label="Historik"><button type="button" class="suite-history-btn" data-top="undo" aria-label="Ångra (Ctrl+Z)" title="Ångra (Ctrl+Z)" ${this.history.canUndo() ? '' : 'disabled'}>${icon('undo', 14)}</button><button type="button" class="suite-history-btn" data-top="redo" aria-label="Gör om (Ctrl+Y)" title="Gör om (Ctrl+Y)" ${this.history.canRedo() ? '' : 'disabled'}>${icon('redo', 14)}</button></span><button type="button" class="suite-save-btn icon-only" data-top="save" data-save-state="saved" aria-label="Sparat" title="Sparat">${icon('check', 14)}</button><button type="button" class="btn rail${this.lens !== 'normal' ? ' on' : ' icon-only'}" data-top="lens-menu" aria-label="Perspektivlins" title="Perspektivlinser (Normal, Värme, Resonans, Ägare)">${icon('eye', 15)}${this.lens !== 'normal' ? ` ${esc(lensLabels[this.lens] || this.lens)}` : ''}</button><button type="button" class="btn rail icon-only${anonView ? ' on' : ''}" data-top="anon-menu" aria-label="Anonymt läge" title="${anonView ? 'Anonymt läge aktivt – klicka för att ändra' : 'Anonymt läge (för skärm eller alla)'}">${icon('eyeOff', 15)}</button>${hasScatteredItems(this.doc, this.activeTabId) ? `<button class="btn rail icon-only" data-top="gather" aria-label="Fösa ihop objekt" title="Fösa ihop objekt i ordning">${icon('magnet', 15)}</button>` : ''}<button class="btn rail icon-only" data-top="search" aria-label="Sök och filtrera (Ctrl+F)" title="Sök och filtrera (Ctrl+F)">${icon('search', 15)}</button><button class="btn rail icon-only" data-top="prefs" aria-label="Personliga inställningar" title="Personliga inställningar (Enter, blur, tema)">${icon('sliders', 15)}</button><button class="btn rail icon-only" data-top="sound" aria-label="${soundOn ? 'Stäng av ljud' : 'Slå på ljud'}" title="${soundOn ? 'Ljud: på' : 'Ljud: av (opt-in)'}">${icon(soundOn ? 'volume2' : 'volumeX', 15)}</button><button class="btn rail icon-only" data-top="theme" aria-label="Tema: ${esc(themeDef.label)}" title="Tema: ${esc(themeDef.label)}">${icon(themeDef.ico || 'palette', 15)}</button><button class="btn rail icon-only" data-top="share" aria-label="Bjud in och dela" title="Bjud in och dela">${icon('share', 15)}</button>${this.isAdmin ? `<button class="btn rail icon-only" data-top="export" aria-label="Exportera rapport" title="Exportera rapport">${icon('download', 15)}</button><button class="btn primary" data-top="admin" aria-label="Facilitatorpanel">${icon('sliders', 15)} Facilitera</button>` : ''}</div>`;
   for (const btn of bar.querySelectorAll('[data-top]')) {
    btn.addEventListener('click', e => {
     e.stopPropagation();
     this.runTopbarAction(btn.dataset.top);
    });
   }
  }
  this.updateSaveBtn();
  this.renderStatus();
  this.renderTimerTick();
 }

 startTabEdit(id) {
  if (!this.isAdmin) return;
  this.editingTabId = id;
  this.renderTabs();
  const inp = this.root.querySelector(`[data-tab-edit-inp="${id}"]`);
  if (!inp) return;
  inp.focus();
  inp.select();
  let finished = false;
  const finish = async save => {
   if (finished) return;
   finished = true;
   const next = inp.value.trim();
   this.editingTabId = null;
   if (save && next) {
    await this.op({type: 'tab.rename', id, title: next});
   }
   this.renderTabs();
  };
  inp.addEventListener('keydown', e => {
   e.stopPropagation();
   if (e.key === 'Enter') {
    e.preventDefault();
    void finish(true);
   } else if (e.key === 'Escape') {
    e.preventDefault();
    void finish(false);
   }
  });
  inp.addEventListener('click', e => e.stopPropagation());
  inp.addEventListener('blur', () => void finish(true));
 }

 hasMergeableTabContent() {
  if (!this.doc) return false;
  const allTabs = Array.isArray(this.doc.settings?.tabs) && this.doc.settings.tabs.length ? this.doc.settings.tabs : [{id: 'tab_main', title: 'Huvudvy'}];
  if (allTabs.length <= 1) return false;
  const targetId = allTabs[0]?.id || 'tab_main';
  for (const n of Object.values(this.doc.notes ?? {})) if ((n.tabId || 'tab_main') !== targetId) return true;
  for (const s of Object.values(this.doc.sections ?? {})) if ((s.tabId || 'tab_main') !== targetId) return true;
  for (const e of Object.values(this.doc.embeds ?? {})) if ((e.tabId || 'tab_main') !== targetId) return true;
  for (const c of Object.values(this.doc.checkins ?? {})) if ((c.tabId || 'tab_main') !== targetId) return true;
  return false;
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
  const canMerge = this.isAdmin && this.hasMergeableTabContent();
  const sig = `${tabs.map(t => `${t.id}:${t.title}:${Boolean(t.hidden)}`).join('|')}@${this.activeTabId}@${this.isAdmin}@${this.editingTabId || ''}@${canMerge}`;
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
     const isEditingThis = this.editingTabId === t.id;
     const labelHtml = isEditingThis
      ? `<input type="text" class="tab-edit-inp" data-tab-edit-inp="${esc(t.id)}" value="${esc(t.title)}" maxlength="40" aria-label="Nytt namn på flik">`
      : `<button type="button" class="tab-btn" role="tab" aria-selected="${on}" data-tab-id="${esc(t.id)}">${on ? '<span class="tab-dot" aria-hidden="true"></span>' : ''}${esc(t.title)}${hidBadge}</button>`;
     return `<div class="tab-pill${on ? ' on' : ''}">${labelHtml}${!isEditingThis && on && this.isAdmin ? `${visBtn}<button type="button" class="tab-act" data-tab-act="rename" data-tab-id="${esc(t.id)}" title="Byt namn på flik (eller dubbelklicka)" aria-label="Byt namn på flik">${icon('pencil', 11)}</button><button type="button" class="tab-act" data-tab-act="clear" data-tab-id="${esc(t.id)}" title="Rensa flik" aria-label="Rensa flik">${icon('trash', 11)}</button>${tabs.length > 1 && t.id !== 'tab_main' ? `<button type="button" class="tab-act" data-tab-act="delete" data-tab-id="${esc(t.id)}" title="Ta bort flik" aria-label="Ta bort flik">${icon('x', 11)}</button>` : ''}` : ''}</div>`;
    })
    .join('') +
   `<button type="button" class="tab-add" data-tab-act="create" title="Skapa ny flik / grupp">${icon('plus', 12)} Ny flik</button>` +
   (canMerge
    ? `<button type="button" class="tab-add" data-tab-act="merge-all" title="Slå ihop alla gruppflikar tillbaka till Huvudvy" style="border-style:solid;color:var(--accent)">${icon('check', 12)} Merga till Huvudvy</button>`
    : '');

  bar.ondblclick = e => {
   const tabBtn = e.target.closest('.tab-btn[data-tab-id]');
   if (tabBtn && this.isAdmin) {
    e.stopPropagation();
    this.startTabEdit(tabBtn.dataset.tabId);
   }
  };

  bar.onclick = async e => {
   if (e.target.closest('.tab-edit-inp')) return;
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
       clearTimeout(this._mergeFadeTimer);
       this._mergeFadeTimer = setTimeout(() => this.queueRender(), 5100);
       toast(this.boardEl, 'Flikarna sammanslagna till Huvudvy!');
      }
     }
    } else if (act === 'rename' && tid) {
     this.startTabEdit(tid);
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
  if (act === 'undo') return this.undo();
  if (act === 'redo') return this.redo();
  if (act === 'save') return this.saveNow();
  if (act === 'gather') {
   const r = await this.op({type: 'board.gather', tabId: this.activeTabId || 'tab_main'});
   this.fit();
   if (r.ok) toast(this.boardEl, 'Objekt samlade.');
   return;
  }
  if (act === 'search') return this.openSearch();
  if (act === 'lens-menu') return this.toggleLensMenu();
  if (act === 'anon-menu') return this.toggleAnonPop();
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
  if (e.target.closest('.people')) {
   this.drawerPinned = !this.drawerOpen || !this.drawerPinned;
   if (this.drawerPinned) this.openParticipantsDrawer(true);
   else this.closeParticipantsDrawer(true);
   return;
  }
  const act = e.target.closest('[data-top]')?.dataset.top;
  if (act) return this.runTopbarAction(act);
  if (e.target.closest('.title') && this.isAdmin) this.startTitleEdit();
 }

 renderDock() {
  const dock = this.$('.dock');
  const s = this.doc.settings;
  const assigned = s.colorMode === 'assigned' && !this.isAdmin;
  const current = this.myColor();
  const curTone = resolveColorTone(current);
  const left = s.pickMode === 'board' ? picksLeft(this.doc, this.me.id) : null;
  const ptsLeftVal = s.pickMode === 'points' ? pointsLeft(this.doc, this.me.id) : null;
  const canCreate = this.isAdmin || (s.allowMemberCreate && !s.frozen && !this.doc.closedAt);
  const paletteItems = getThemePalette(this.getThemePreference()).slice(0, THEME_PALETTE_SIZE);
  const sig = [
   current,
   curTone,
   assigned,
   left,
   ptsLeftVal,
   canCreate,
   s.pickLimit,
   s.pointBudget,
   s.pickMode,
   this.isAdmin,
   this.dockPaletteOpen,
   paletteItems.map(p => p.hex).join(',')
  ].join('|');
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
  const palettePop = paletteItems
   .map(
    (p, idx) =>
     `<button type="button" class="swatch tone-${idx}${curTone === idx ? ' on' : ''}" role="menuitemradio" aria-checked="${curTone === idx}" data-color="tone:${idx}" title="${esc(p.label)}" aria-label="Färg ${esc(p.label)}"></button>`
   )
   .join('');
  dock.innerHTML = `${
   assigned
    ? `<span class="swatch big on" style="--c:${current}" title="Din tilldelade färg"></span>`
    : `<div class="swatches" role="radiogroup" aria-label="Färg på nya lappar">${paletteItems
       .map(
        (p, idx) =>
         `<button class="swatch tone-${idx}${curTone === idx ? ' on' : ''}" role="radio" aria-checked="${curTone === idx}" data-color="tone:${idx}" title="${esc(p.label)}" aria-label="Färg ${esc(p.label)}"></button>`
       )
       .join('')}</div>
     <div class="dock-palette-wrap">
      <button type="button" class="dock-palette-btn" data-dock-palette aria-expanded="${this.dockPaletteOpen ? 'true' : 'false'}" aria-label="Välj färg på ny lapp" title="Färgpalett"><span class="dock-palette-dot tone-${curTone ?? 0}" style="--c:${paletteItems[curTone ?? 0]?.hex || current}"></span>${icon('palette', 14)}</button>
      <div class="dock-palette-pop" role="menu" aria-label="Färgpalett" ${this.dockPaletteOpen ? '' : 'hidden'}>${palettePop}</div>
     </div>`
  }
<span class="dock-sep" aria-hidden="true"></span>
<div class="dock-note-wrap">
 <button class="btn primary" data-dock="note" ${canCreate ? '' : 'disabled'} title="Ny lapp (N) – hovra för former">${icon('stickyNote', 15)} Lapp</button>
 <div class="dock-shape-flyout" role="menu" aria-label="Välj lappform">
  <button type="button" class="dock-shape-btn" data-dock-shape="rect" ${canCreate ? '' : 'disabled'}>${icon('stickyNote', 14)} Lapp</button>
  <button type="button" class="dock-shape-btn" data-dock="ticket" ${canCreate ? '' : 'disabled'}>${icon('ticket', 14)} Ticket</button>
  <button type="button" class="dock-shape-btn" data-dock-shape="cloud" ${canCreate ? '' : 'disabled'}>${icon('cloud', 14)} Moln</button>
  <button type="button" class="dock-shape-btn" data-dock-shape="diamond" ${canCreate ? '' : 'disabled'}>${icon('diamond', 14)} Romb</button>
  <button type="button" class="dock-shape-btn" data-dock="timer-card" ${canCreate ? '' : 'disabled'}>${icon('clock', 14)} Timer</button>
  <button type="button" class="dock-shape-btn" data-dock="qr" ${canCreate ? '' : 'disabled'}>${icon('qrCode', 14)} QR-kod</button>
 </div>
</div>
<div class="dock-note-wrap">
 <button class="btn rail" data-dock="text" ${canCreate ? '' : 'disabled'} title="Ny text (X) – hovra för Rubrik">${icon('typeText', 15)}<span class="btn-label-extra"> Text</span></button>
 <div class="dock-shape-flyout" role="menu" aria-label="Texttyp">
  <button type="button" class="dock-shape-btn" data-dock="text" ${canCreate ? '' : 'disabled'}>${icon('typeText', 14)} Text</button>
  <button type="button" class="dock-shape-btn" data-dock="heading" ${canCreate ? '' : 'disabled'}>${icon('heading', 14)} Rubrik</button>
 </div>
</div>
<button class="btn rail" data-dock="table" ${canCreate ? '' : 'disabled'} title="Ny tabell">📊<span class="btn-label-extra"> Tabell</span></button>
<button class="btn rail" data-dock="checklist" ${canCreate ? '' : 'disabled'} title="Ny checklista">☑<span class="btn-label-extra"> Checklista</span></button>
${this.isAdmin ? `<button class="btn rail" data-dock="section" title="Ny sektion">${icon('layoutSection', 15)}<span class="btn-label-extra"> Sektion</span></button>` : ''}
${this.hasAnyInsertable() ? `<button class="btn rail" data-dock="insert" ${canCreate ? '' : 'disabled'} title="Infoga verktyg eller data (/)">+ Infoga</button>` : ''}
<button type="button" class="btn rail icon-only dock-fit-btn" data-dock="fit" aria-label="Visa allt" title="Visa allt">${icon('maximize', 15)}</button>
${voteInfo ? `<span class="dock-sep" aria-hidden="true"></span>${voteInfo}` : ''}`;
  if (!this._dockPaletteOutsideBound && this.boardEl) {
   this._dockPaletteOutsideBound = true;
   this.boardEl.addEventListener('pointerdown', e => {
    if (this.dockPaletteOpen && !e.target.closest('.dock-palette-wrap')) {
     this.dockPaletteOpen = false;
     this.renderDock();
    }
   });
  }
  dock.onclick = e => {
   if (e.target.closest('[data-dock-palette]')) {
    this.dockPaletteOpen = !this.dockPaletteOpen;
    this.renderDock();
    return;
   }
   const color = e.target.closest('[data-color]')?.dataset.color;
   if (color) {
    STORE.setItem('emergens.board.color', color);
    this.dockPaletteOpen = false;
    dock._sig = null;
    this.renderDock();
    if (this.selectedIds.size > 1) {
     for (const sid of this.selectedIds) {
      const sn = this.doc?.notes[sid];
      if (sn && canEdit(this.doc, sn, this.me).ok) this.op({type: 'note.update', id: sid, patch: {color}});
     }
    } else if (this.selected && canEdit(this.doc, this.doc.notes[this.selected], this.me).ok) {
     this.op({type: 'note.update', id: this.selected, patch: {color}});
    }
    return;
   }
   const shape = e.target.closest('[data-dock-shape]')?.dataset.dockShape;
   if (shape) {
    this.createNote({shape});
    return;
   }
   const act = e.target.closest('[data-dock]')?.dataset.dock;
   if (act === 'note') this.createNote();
   if (act === 'ticket') this.createNote({kind: 'ticket'});
   if (act === 'heading') this.createNote({kind: 'heading'});
   if (act === 'text') this.createNote({kind: 'text'});
   if (act === 'table') this.createNote({kind: 'table', edit: false});
   if (act === 'checklist') this.createNote({kind: 'checklist', edit: false});
   if (act === 'timer-card') this.createNote({kind: 'note', w: 260, h: 154, text: createTimerToken('5m'), edit: false});
   if (act === 'qr') this.createNote({kind: 'qr', edit: false});
   if (act === 'section') this.createSection();
   if (act === 'insert') openInserter(this);
   if (act === 'fit') this.fit();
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

 async sendBoardItems(targetTool, mode, items) {
  if (!items?.length) return null;
  let hostPromise = null;
  const ev = new CustomEvent('studio-transfer', {
   bubbles: true,
   composed: true,
   cancelable: true,
   detail: {
    sourceTool: 'whiteboard',
    sourceRoomId: this.boardId,
    sourceTitle: this.doc?.title || 'Board',
    targetTool,
    mode,
    items,
    setResult: promiseOrRes => {
     hostPromise = promiseOrRes;
    }
   }
  });
  const notCancelled = this.dispatchEvent(ev);
  const labelShort = toolShortName(targetTool) || targetTool;
  const labelFull = toolFullName(targetTool) || targetTool;

  const openTargetResult = res => {
   if (typeof res?.open === 'function') {
    res.open();
    return;
   }
   const roomUuid = res?.roomId || res?.uuid || '';
   const targetUrl = res?.url || '';
   if (roomUuid && !res?.standalone) {
    const openEv = new CustomEvent('concept-open-room', {
     bubbles: true,
     composed: true,
     cancelable: true,
     detail: {roomUuid, roomId: roomUuid, url: targetUrl, tool: targetTool, title: res?.title || ''}
    });
    const unhandled = this.dispatchEvent(openEv);
    if (!unhandled) return;
   }
   if (targetUrl && typeof globalThis.open === 'function') {
    const opened = globalThis.open(targetUrl, '_blank', 'noopener');
    if (opened) return;
   }
   if (targetUrl && typeof globalThis.location?.assign === 'function') {
    globalThis.location.assign(targetUrl);
   }
  };

  if (!notCancelled || hostPromise !== null) {
   try {
    const res = hostPromise !== null ? await Promise.resolve(hostPromise) : null;
    if (res && res.ok === false) {
     toast(this.boardEl, res.error || `Kunde inte skicka till ${labelFull}.`, {tone: 'warn'});
     return res;
    }
    const targetName = res?.title ? `${labelShort} (${res.title})` : labelShort;
    const canOpen = Boolean(res?.open || res?.url || res?.roomId || res?.uuid);
    toast(this.boardEl, `${items.length} kort skickade till ${targetName}.`, {
     ...(canOpen
      ? {
         actionLabel: `Öppna ${labelShort} ↗`,
         actionHref: res?.url || '',
         onAction: () => openTargetResult(res)
        }
      : {})
    });
    return res || {ok: true};
   } catch {
    toast(this.boardEl, `Kunde inte skicka till ${labelFull}.`, {tone: 'warn'});
    return {ok: false};
   }
  }

  // Fristående läge (utan Space/C3-värd): skapa ett riktigt måldokument via /api/docs + /batch
  try {
   const targetTitle = `${this.doc?.title || 'Board'} (${labelShort})`;
   const hdrs = {'content-type': 'application/json', Accept: 'application/json', ...this.graphHeaders()};
   const createRes = await fetch(`${this.server}/api/docs`, {
    method: 'POST',
    credentials: 'same-origin',
    headers: hdrs,
    body: JSON.stringify({tool: targetTool, title: targetTitle})
   });
   if (createRes.ok) {
    const created = await createRes.json().catch(() => null);
    if (created?.id) {
     if (created.adminKey && typeof STORE?.setItem === 'function') {
      STORE.setItem(`emergens.board.admin.${created.id}`, created.adminKey);
     }
     const ops = transferItemsToTargetOps(targetTool, items, {liveLink: mode === 'live'});
     if (ops.length) {
      await fetch(`${this.server}/api/docs/${encodeURIComponent(created.id)}/batch`, {
       method: 'POST',
       credentials: 'same-origin',
       headers: {
        ...hdrs,
        ...(created.adminKey ? {'x-admin-key': created.adminKey} : {})
       },
       body: JSON.stringify({ops, label: 'Från Board'})
      });
     }
     const fallback = resolveShareInfo({roomId: created.id, tool: targetTool, server: this.server});
     const targetUrl = created.adminUrl || created.joinUrl || fallback.joinUrl;
     const result = {
      ok: true,
      standalone: true,
      roomId: created.id,
      title: created.title || targetTitle,
      url: targetUrl
     };
     toast(this.boardEl, `${items.length} kort skickade till ${labelFull}.`, {
      actionLabel: `Öppna ${labelShort} ↗`,
      actionHref: targetUrl,
      onAction: () => openTargetResult(result)
     });
     return result;
    }
   }
  } catch {
   // Faller vidare till urklippsfallback nedan
  }

  // Fallback om ingen server svarar: kopiera som läsbar Markdown så inget innehåll går förlorat
  const mdLines = items.map(it => {
   if (it.kind === 'checklist' && Array.isArray(it.items)) {
    const head = it.title ? `## ${it.title}\n` : '';
    return `${head}${it.items.map(r => `- [${r.done ? 'x' : ' '}] ${r.text || ''}`).join('\n')}`;
   }
   if (it.kind === 'table' && Array.isArray(it.items)) {
    const head = `| ${it.items.join(' | ')} |\n| ${it.items.map(() => '---').join(' | ')} |`;
    const rows = (it.rows || []).map(r => `| ${r.join(' | ')} |`).join('\n');
    return `${it.title ? `## ${it.title}\n` : ''}${head}${rows ? `\n${rows}` : ''}`;
   }
   return [it.title ? `**${it.title}**` : '', it.text || ''].filter(Boolean).join('\n');
  });
  const mdText = mdLines.filter(Boolean).join('\n\n');
  try {
   await globalThis.navigator?.clipboard?.writeText?.(mdText);
  } catch {
   // Ignorera om urklipp inte är tillgängligt
  }
  toast(this.boardEl, `Kunde inte nå ${labelFull} — kopierade ${items.length} kort som Markdown till urklipp.`, {tone: 'warn'});
  return {ok: false, fallbackCopied: true};
 }

 renderQr() {
  const box = this.$('.qr-corner');
  if (!box) return;
  const activeTab = this.activeTabId || 'tab_main';
  const hasQrCard = Object.values(this.doc?.notes ?? {}).some(n => n.kind === 'qr' && (n.tabId || 'tab_main') === activeTab);
  const pinned = this.getQrPinned();
  const backdrop = this.getQrBackdrop();
  box.dataset.pinned = pinned ? 'true' : 'false';
  box.dataset.backdrop = backdrop;
  if (
   this.isLocalQrVisible() ||
   hasQrCard ||
   (!pinned && this.hasAttribute('no-qr')) ||
   !this.doc ||
   (!pinned && STORE.getItem('emergens.board.qr.hidden') === '1')
  ) {
   box.hidden = true;
   return;
  }
  box.hidden = false;
  if (box._done) return;
  box._done = true;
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
   STORE.setItem('emergens.board.qr.pinned', '0');
   STORE.setItem('emergens.board.qr.hidden', '1');
   box.dataset.pinned = 'false';
   box.hidden = true;
  };
 }

 startConnect(id) {
  if (!id || (!this.doc?.notes[id] && !this.doc?.sections[id] && !this.doc?.embeds?.[id] && !this.doc?.checkins?.[id])) return;
  this.connectingFrom = id;
  this.selectedConnector = null;
  this.renderConnectHint();
  this.renderConnBar();
  this.renderConnectors();
 }

 connectorBox(id) {
  const n = this.doc?.notes[id];
  if (n) {
   const sp = this.getScreenPin(n);
   if (sp) {
    const sd = this.localDrag?.id === id && this.localDrag.kind.startsWith('screen-note') ? this.localDrag : null;
    const sx = sd?.kind === 'screen-note' ? sd.x : sp.x;
    const sy = sd?.kind === 'screen-note' ? sd.y : sp.y;
    const sw = sd?.kind === 'screen-note-resize' ? sd.w : sp.w;
    const sh = sd?.kind === 'screen-note-resize' ? sd.h : sp.h;
    const p1 = this.screenToWorld(sx, sy);
    const p2 = this.screenToWorld(sx + sw, sy + sh);
    return {x: p1.x, y: p1.y, w: p2.x - p1.x, h: p2.y - p1.y};
   }
   const d = this.localDrag?.id === id && this.localDrag.kind.startsWith('note') ? this.localDrag : null;
   const multiDrag =
    !d &&
    this.localDrag?.kind === 'note' &&
    this.localDrag.moved &&
    this.selectedIds.size > 1 &&
    this.selectedIds.has(this.localDrag.id) &&
    this.selectedIds.has(id)
     ? this.localDrag
     : null;
   const remote = this.remoteDrags.get(id);
   const secDrag = this.localDrag?.kind === 'section' && this.localDrag.moved ? this.localDrag : null;
   const followSec = secDrag && n.sectionId === secDrag.id;
   const remoteSec = !followSec && n.sectionId ? this.remoteDrags.get(n.sectionId) : null;
   const remoteSecObj = remoteSec ? this.doc?.sections?.[n.sectionId] : null;
   const x =
    (d?.kind === 'note' ? d.x : remote ? remote.x : n.x) +
    (followSec ? secDrag.x - secDrag.ox : 0) +
    (remoteSec && remoteSecObj ? remoteSec.x - remoteSecObj.x : 0) +
    (multiDrag ? multiDrag.x - multiDrag.ox : 0);
   const y =
    (d?.kind === 'note' ? d.y : remote ? remote.y : n.y) +
    (followSec ? secDrag.y - secDrag.oy : 0) +
    (remoteSec && remoteSecObj ? remoteSec.y - remoteSecObj.y : 0) +
    (multiDrag ? multiDrag.y - multiDrag.oy : 0);
   const w = d?.kind === 'note-resize' ? d.w : n.w;
   const el = this.noteEls?.get(id);
   const h = d?.kind === 'note-resize' ? d.h : !n.collapsed && (n.kind === 'table' || n.kind === 'checklist') && el?.offsetHeight ? el.offsetHeight : n.h;
   return {x, y, w, h};
  }
  const s = this.doc?.sections[id];
  if (s) {
   const d = this.localDrag?.id === id && this.localDrag.kind.startsWith('section') ? this.localDrag : null;
   const remote = !d ? this.remoteDrags.get(id) : null;
   return {
    x: d?.kind === 'section' ? d.x : remote ? remote.x : s.x,
    y: d?.kind === 'section' ? d.y : remote ? remote.y : s.y,
    w: d?.kind === 'section-resize' ? d.w : s.w,
    h: d?.kind === 'section-resize' ? d.h : s.h
   };
  }
  const emb = this.doc?.embeds?.[id];
  if (emb) {
   const d = this.localDrag?.id === id && this.localDrag.kind.startsWith('embed') ? this.localDrag : null;
   const remote = !d ? this.remoteDrags.get(id) : null;
   return {
    x: d?.kind === 'embed' ? d.x : remote ? remote.x : emb.x,
    y: d?.kind === 'embed' ? d.y : remote ? remote.y : emb.y,
    w: d?.kind === 'embed-resize' ? d.w : emb.w,
    h: d?.kind === 'embed-resize' ? d.h : emb.h
   };
  }
  const chk = this.doc?.checkins?.[id];
  if (chk) {
   const d = this.localDrag?.id === id && this.localDrag.kind.startsWith('checkin') ? this.localDrag : null;
   const remote = !d ? this.remoteDrags.get(id) : null;
   return {
    x: d?.kind === 'checkin' ? d.x : remote ? remote.x : chk.x,
    y: d?.kind === 'checkin' ? d.y : remote ? remote.y : chk.y,
    w: d?.kind === 'checkin-resize' ? d.w : chk.w,
    h: d?.kind === 'checkin-resize' ? d.h : chk.h
   };
  }
  return null;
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
   const fromObj = this.doc.notes?.[c.fromId] || this.doc.sections?.[c.fromId] || this.doc.embeds?.[c.fromId] || this.doc.checkins?.[c.fromId];
   const toObj = this.doc.notes?.[c.toId] || this.doc.sections?.[c.toId] || this.doc.embeds?.[c.toId] || this.doc.checkins?.[c.toId];
   if (!fromObj || !toObj || (fromObj.tabId || 'tab_main') !== activeTab || (toObj.tabId || 'tab_main') !== activeTab) continue;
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
   const remote = !live ? this.remoteDrags.get(c.id) : null;
   box.style.transform = `translate(${live ? live.x : remote ? remote.x : c.x}px, ${live ? live.y : remote ? remote.y : c.y}px)`;
   box.style.width = `${liveRes ? liveRes.w : c.w}px`;
   box.style.height = `${liveRes ? liveRes.h : c.h}px`;
   const anon = this.isAnonymizedView();
   const sig = JSON.stringify([c, this.isAdmin, anon]);
   if (box._sig === sig) continue;
   box._sig = sig;
   const marks = Object.entries(c.marks ?? {})
    .map(
     ([, m]) =>
      `<span class="checkin-mark" style="left:${Math.round((m.nx ?? 0.5) * 100)}%;top:${Math.round((m.ny ?? 0.5) * 100)}%;background:${esc(anon ? '#64748b' : m.color || '#2563eb')}" title="${esc(anon ? 'Anonym' : m.name)}">${esc(initials(anon ? '?' : m.name))}</span>`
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
  const peopleCount = new Set([...(this.rt?.peers?.values() ?? [])].map(p => p.id)).size;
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
   peopleCount > 2 &&
   silentMs > 120_000 &&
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
  const highlightPerson = !this.isAnonymizedView() && this.highlightPersonId ? this.getParticipantsList().find(p => p.id === this.highlightPersonId) : null;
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
   const remote = !live ? this.remoteDrags.get(emb.id) : null;
   card.style.transform = `translate(${live ? live.x : remote ? remote.x : emb.x}px, ${live ? live.y : remote ? remote.y : emb.y}px)`;
   card.style.width = `${liveRes ? liveRes.w : emb.w}px`;
   card.style.height = `${liveRes ? liveRes.h : emb.h}px`;
   card.classList.toggle('is-frameless', Boolean(emb.frameless));
   const embFresh = Boolean(emb.mergedAt && Date.now() - emb.mergedAt < 5000);
   card.classList.toggle('is-merged-origin', Boolean(emb.mergedFromTab));
   card.classList.toggle('is-merged-fresh', embFresh);
   if (highlightPerson) {
    card.dataset.authorMatch = embedMatchesParticipant(emb, highlightPerson) ? 'true' : 'false';
   } else {
    delete card.dataset.authorMatch;
   }
   const canEditEmbed = this.isAdmin || emb.authorId === this.me?.id;
   const mountSig = JSON.stringify([emb.id, emb.roomId, emb.tool, emb.masked, emb.title, emb.snapshot, emb.mergedFromTab || '', this.isAdmin]);
   if (card._mountSig !== mountSig) {
    card._mountSig = mountSig;
    card.innerHTML = `<header class="embed-head"><span class="em-title">${esc(emb.title)}</span>${emb.mergedFromTab ? `<span class="merge-origin-pill" title="Sammanslagen från fliken ${esc(emb.mergedFromTab)}">Från ${esc(emb.mergedFromTab)}</span>` : ''}${emb.visibility === 'snapshot' ? '<span class="chip">Snapshot</span>' : ''}${canEditEmbed ? `<button type="button" class="btn sm" data-em-act="frameless">${emb.frameless ? 'Visa ram' : 'Bara moln'}</button>` : ''}<button type="button" class="btn sm" data-em-act="focus">Expandera</button>${canEditEmbed ? `<button type="button" class="mini" data-em-act="del" aria-label="Ta bort inbäddning">${icon('trash', 12)}</button>` : ''}</header><div class="embed-body"></div>${this.isAdmin || emb.authorId === this.me?.id ? '<div class="resize" aria-hidden="true"></div><div class="resize-e" aria-hidden="true"></div><div class="resize-s" aria-hidden="true"></div>' : ''}`;
    const body = card.querySelector('.embed-body');
    if (emb.masked) {
     body.innerHTML = `<div class="embed-locked"><b>${esc(emb.title)}</b><span>Endast för inloggade organisationsmedlemmar</span></div>`;
    } else if ((emb.tool === 'mindmap' || emb.tool === 'pulse' || emb.tool === 'ark') && emb.roomId) {
     const tag = emb.tool === 'mindmap' ? 'emergens-mindmap' : emb.tool === 'ark' ? 'emergens-ark' : 'emergens-pulse';
     const child = document.createElement(tag);
     child.setAttribute('mode', emb.tool === 'ark' ? 'widget' : 'card');
     child.setAttribute('room', emb.roomId);
     child.setAttribute('server', this.server);
     child.setAttribute('name', this.me?.name || 'Deltagare');
     if (this.getAttribute('ticket')) child.setAttribute('ticket', this.getAttribute('ticket'));
     if (this.adminKey) child.setAttribute('admin-key', this.adminKey);
     if (this.getAttribute('theme')) child.setAttribute('theme', this.getAttribute('theme'));
     if (emb.frameless && emb.tool !== 'ark') child.setAttribute('frameless', '');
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
   const existingChild = card.querySelector('.embed-body > emergens-pulse, .embed-body > emergens-mindmap, .embed-body > emergens-ark');
   if (existingChild) {
    if (existingChild.tagName !== 'EMERGENS-ARK') {
     if (emb.frameless) existingChild.setAttribute('frameless', '');
     else existingChild.removeAttribute('frameless');
    }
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

 applySuggestedEdit(review) {
  if (!review?.targetId || typeof review.suggestedText !== 'string') return false;
  const note = this.doc?.notes?.[review.targetId];
  if (!note) return false;
  const selTxt = String(review.selectedText || '');
  const curText = String(note.text || '');
  const curTitle = String(note.title || '');
  if (note.kind === 'ticket' && selTxt && !curText.includes(selTxt) && curTitle.includes(selTxt)) {
   return Boolean(this.op({type: 'note.update', id: note.id, patch: {title: curTitle.replace(selTxt, review.suggestedText)}}));
  }
  const nextText = selTxt && curText.includes(selTxt) ? curText.replace(selTxt, review.suggestedText) : review.suggestedText;
  return Boolean(this.op({type: 'note.update', id: note.id, patch: {text: nextText}}));
 }
}

if (!customElements.get('emergens-whiteboard')) customElements.define('emergens-whiteboard', EmergensWhiteboard);
