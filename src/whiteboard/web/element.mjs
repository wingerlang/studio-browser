// <emergens-whiteboard board="…" server="https://…"> – fristående webbkomponent.

import {isFacilitateEditingLocked} from '../../core/facilitate.mjs';
import {escHtml} from '../../core/sanitize.mjs';
import '../../pulse/web/element.mjs';
import {clearActiveClipboardTool, markActiveClipboardTool} from '../../suite/clipboardHistory.mjs';
import {syncIdleFooter} from '../../suite/docStats.mjs';
import {resolveToolApiBase} from '../../suite/hostAdapter.mjs';
import {resolveShareInfo} from '../../suite/share.mjs';
import {renderSmartGuidesSvg} from '../../suite/smartGuides.mjs';
import {attachToolStyles} from '../../suite/styleLoader.mjs';
import {createHistoryStack, getStudioTheme, getThemePaletteHexes, normalizeStudioThemeId} from '../../suite/tokens.mjs';
import {bridgeAddonsToCommandPalette} from '../../suite/toolAddonHost.mjs';
import {ConceptToolElement, defineCustomElementOnce} from '../../suite/toolElementBase.mjs';
import {canEdit, colorFor} from '../model.mjs';
import {playTone} from './audio.mjs';
import {registerBoardAddons} from './boardAddons.mjs';
import {DARK_TEXT_COLORS, LIGHT_TEXT_COLORS, STORE} from './boardConstants.mjs';
import {bindBoardHudInputsAndKeys} from './canvasHudAndKeysController.mjs';
import {bindBoardCanvasPointerAndWheel} from './canvasPointerController.mjs';
import {
 copySelectedBoardNotes,
 handleBoardCommandCollect,
 handleBoardCopyEvent,
 handleBoardPasteEvent,
 importBoardToolItems,
 noteToBoardTransferItems,
 openBoardClipboardHistory,
 sendBoardItems
} from './clipboardController.mjs';
import {burst, toast} from './fx.mjs';
import {
 createBoardImageCard,
 ensureBoardGraphCatalog,
 getBoardRoomContextValue,
 getBoardRoomTimerValue,
 handleBoardWidgetAction,
 openBoardTimerEditor,
 renderBoardRichText,
 resolveBoardGraphTokensAsync,
 updateBoardOnlineChips,
 uploadBoardWorkspaceImage
} from './graphWidgetController.mjs';
import {icon} from './icons.mjs';
import {
 applyBoardPhase,
 createBoardNote,
 createBoardSection,
 createBoardTeamGroups,
 mergeBoardTabsToMain,
 nextBoardSpotlightNote,
 playBoardFxLocal,
 runBoardNoteAction,
 spotlightTopBoardNote,
 triggerBoardFx
} from './noteActionsAndFxController.mjs';
import {startBoardEdit, startBoardSectionEdit, startBoardTitleEdit, stopBoardEdit} from './noteEditController.mjs';
import {openInserter} from './panels.mjs';
import {
 openBoardNotePopover,
 closeBoardTopPopover,
 openBoardNoteStylePop,
 toggleBoardAnonPop,
 toggleBoardLensMenu,
 toggleBoardPrefsPop,
 toggleBoardThemePop,
 toggleBoardTimerPop
} from './popoversController.mjs';
import {collectParticipants} from './participantsDrawer.mjs';
import {
 renderBoardConnectors,
 renderBoardConnBar,
 renderBoardConnectHint,
 renderBoardConnectorPreview,
 renderBoardEmbeds,
 updateBoardConnectorHighlights
} from './renderConnectorsAndEmbeds.mjs';
import {renderBoardLocalQrCard, renderBoardNotes} from './renderNotes.mjs';
import {
 renderBoardGhostBanner,
 renderBoardNudge,
 renderBoardParticipantsDrawer,
 renderBoardPhaseBanner,
 renderBoardSpotlight,
 renderBoardTimePoll
} from './renderParticipantsAndBanners.mjs';
import {
 openBoardSectionMenu,
 renderBoardCapsule,
 renderBoardCheckins,
 renderBoardClusters,
 renderBoardSections,
 renderBoardWatermark
} from './renderSectionsAndClusters.mjs';
import {
 handleBoardTopbarClick,
 renderBoardDock,
 renderBoardQr,
 renderBoardStatus,
 renderBoardTabs,
 renderBoardTimerTick,
 renderBoardTopbar
} from './renderTopbarAndTabs.mjs';
import {
 applyBoardSearchState,
 buildBoardNoteCloneOp,
 bulkDeleteSelectedBoardNotes,
 commitBoardBatchOps,
 duplicateSelectedBoardNotes,
 focusBoardSearchMatch,
 hideBoardStackPeek,
 renderBoardBulkBar,
 runBoardSpatialLayout,
 showBoardStackPeek
} from './selectionAndBulkController.mjs';
import {buildBoardUndoEntry, runBoardOp, saveBoardNow, startBoardConnection, updateBoardSaveBtn} from './syncAndHistoryController.mjs';
import {
 applyBoardTheme,
 applyBoardView,
 centerBoardOn,
 checkBoardHighFive,
 fitBoardView,
 followBoardPeer,
 getBoardParticipantsList,
 loadLocalBoardDevicePins,
 saveLocalBoardQr,
 saveLocalBoardScreenPins,
 setBoardLocalScreenAnonymous,
 setBoardTheme,
 stepBoardSmoothZoom,
 toggleBoardQrCard,
 toggleBoardScreenPin,
 zoomBoardAt
} from './viewAndPinController.mjs';
import {bindBoardWorkspaceShell} from './workspaceShellController.mjs';

const esc = escHtml;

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

export class EmergensWhiteboard extends ConceptToolElement {
 static observedAttributes = ['board', 'room', 'theme', 'watermark'];

 constructor() {
  super({shadowMode: 'open'});
  this.view = {x: 0, y: 0, z: 1};
  this.doc = null;
  this.me = null;
  this.meta = null;
  this.rt = null;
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

 _setNodeHtml(node, html) {
  if (node) node.innerHTML = html;
 }

 get server() {
  return (this.getAttribute('server') || location.origin).replace(/\/$/, '');
 }
 get apiBase() {
  return resolveToolApiBase(this.server, this.getAttribute('api-base'));
 }
 get boardId() {
  return this.resolveRoomAttribute(['board', 'room']);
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
  return ensureBoardGraphCatalog(this, force);
 }
 async resolveGraphTokensAsync(tokens = []) {
  return resolveBoardGraphTokensAsync(this, tokens);
 }
 getWidgetStateValue(id) {
  return (id && this.doc?.liveWidgets?.[id]) || null;
 }
 getRoomTimerValue(id) {
  return getBoardRoomTimerValue(this, id);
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
  return getBoardRoomContextValue(this);
 }
 updateOnlineChips() {
  updateBoardOnlineChips(this);
 }
 handleWidgetAction(act) {
  return handleBoardWidgetAction(this, act);
 }
 openBoardTimerEditor(noteId, focusInput = true) {
  openBoardTimerEditor(this, noteId, focusInput);
 }
 renderBoardRichText(raw) {
  return renderBoardRichText(this, raw);
 }
 async uploadWorkspaceImage(file) {
  return uploadBoardWorkspaceImage(this, file);
 }
 async createImageCard(item, nearNote = null) {
  return createBoardImageCard(this, item, nearNote);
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
  setBoardLocalScreenAnonymous(this, enabled);
 }
 getParticipantsList() {
  return getBoardParticipantsList(this);
 }
 isSectionStacked(section) {
  return Boolean(section && (section.stacked || this.localStackedSections.has(section.id)));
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
  return raw
   ? new Set(
      raw
       .split(',')
       .map(s => s.trim())
       .filter(Boolean)
     )
   : new Set();
 }
 hasAnyInsertable() {
  const set = this.unlockedToolsSet();
  return set === null || set.has('live_pulse') || set.has('mindmap');
 }

 setTheme(pref) {
  setBoardTheme(this, pref);
 }

 applyTheme({force = false} = {}) {
  applyBoardTheme(this, {force});
 }

 connectedCallback() {
  const signal = this.createLifecycleAbortSignal();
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
  this.ensureLiveRegion(this.root);
  this.trackCleanup(registerBoardAddons());
  this.trackCleanup(
   bridgeAddonsToCommandPalette(this, () => ({
    tool: 'whiteboard',
    documentId: this.boardId || null,
    canEdit: true,
    audienceView: this.isAnonymizedView(),
    capabilities: this.isAdmin ? ['facilitate'] : [],
    doc: this.doc,
    dispatchOp: op => this.op(op),
    toast: msg => toast(this.boardEl, msg)
   }))
  );
  bindBoardWorkspaceShell(this, signal);
  this.start();
 }

 disconnectedCallback() {
  clearActiveClipboardTool(this);
  this.boardEl?.classList.remove('is-zooming');
  syncSmartGuidesOverlay(this.world, null);
  this.runLifecycleCleanups();
 }

 attributeChangedCallback(name, old, value) {
  if ((name === 'board' || name === 'room') && old && old !== value && this.isConnected) {
   this.rt?.close();
   this.start();
  }
  if (name === 'theme' && old !== value) {
   this.localThemeOverride = value === null ? null : normalizeStudioThemeId(value);
   this.applyTheme({force: true});
   if (this.isConnected) {
    const topbar = this.$?.('.topbar');
    if (topbar) topbar._sig = null;
    const dock = this.$?.('.dock');
    if (dock) dock._sig = null;
    this.renderTopbar();
    this.docBar?.sync();
    this.renderDock();
    if (this.doc?.notes) this.queueRender?.();
   }
  }
  if (name === 'watermark' && this.isConnected) this.renderWatermark();
 }

 async start() {
  return startBoardConnection(this);
 }
 fatal(message) {
  this.boardEl.dataset.state = 'error';
  this.$('.layer').innerHTML =
   `<div class="modal-backdrop"><div class="modal" role="alertdialog" aria-labelledby="fatal-title"><h2 id="fatal-title">Det gick inte att öppna boardet</h2><p>${esc(message)}</p>${this.meta?.loginUrl ? `<a class="btn primary" href="${esc(this.meta.loginUrl)}">Logga in via Microsoft</a>` : ''}<a class="btn" href="${esc(this.server)}/">Till startsidan</a></div></div>`;
  this.dispatchEvent(new CustomEvent('board-error', {detail: {message}}));
 }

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
  return buildBoardUndoEntry(this, operation);
 }
 async undo() {
  if (!this.history.canUndo()) return false;
  const ok = await this.history.undo();
  if (ok) {
   this.render();
   toast(this.boardEl, 'Ångrade senaste ändringen.');
   this.announceLive('Ångrade senaste ändringen.');
  }
  return ok;
 }
 async redo() {
  if (!this.history.canRedo()) return false;
  const ok = await this.history.redo();
  if (ok) {
   this.render();
   toast(this.boardEl, 'Gjorde om ändringen.');
   this.announceLive('Gjorde om ändringen.');
  }
  return ok;
 }
 async op(operation, opts = {}) {
  return runBoardOp(this, operation, opts);
 }
 updateSaveBtn() {
  updateBoardSaveBtn(this);
 }
 async saveNow() {
  return saveBoardNow(this);
 }

 myColor() {
  if (this.doc?.settings.colorMode === 'assigned' && !this.isAdmin) return colorFor(this.me.id);
  const stored = STORE.getItem('emergens.board.color');
  const tone = this.activePalette();
  if (stored && /^tone:\d+$/.test(stored)) return stored;
  if (stored && tone.includes(stored)) return stored;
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
  loadLocalBoardDevicePins(this);
 }
 saveLocalScreenPins() {
  saveLocalBoardScreenPins(this);
 }
 saveLocalQr() {
  saveLocalBoardQr(this);
 }
 getScreenPin(note) {
  return note?.id ? this.localScreenPins.get(note.id) || null : null;
 }
 isLocalQrVisible() {
  return Boolean(this.localQr);
 }
 async toggleScreenPin(id) {
  toggleBoardScreenPin(this, id);
 }
 async toggleQrCard(show) {
  toggleBoardQrCard(this, show);
 }

 async createNote(opts = {}) {
  return createBoardNote(this, opts);
 }
 async createSection() {
  return createBoardSection(this);
 }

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
  if (this._zoomAnimRaf) cancelAnimationFrame(this._zoomAnimRaf);
  this._zoomAnimRaf = 0;
  this._zoomTarget = null;
  this._zoomLastTs = 0;
 }
 stepSmoothZoom(ts) {
  stepBoardSmoothZoom(this, ts);
 }
 scheduleView() {
  if (this._viewRaf) return;
  this._viewRaf = requestAnimationFrame(() => {
   this._viewRaf = 0;
   this.applyView(false);
  });
 }
 applyView(animate = false) {
  applyBoardView(this, animate);
 }
 viewCenter() {
  const c = this.screenToWorld(this.viewport.clientWidth / 2, this.viewport.clientHeight / 2);
  return {x: Math.round(c.x), y: Math.round(c.y), z: Math.round(this.view.z * 100) / 100};
 }
 centerOn({x, y, z}, animate = true) {
  centerBoardOn(this, {x, y, z}, animate);
 }
 zoomAt(factor, sx = this.viewport.clientWidth / 2, sy = this.viewport.clientHeight / 2, {raf = false} = {}) {
  zoomBoardAt(this, factor, sx, sy, {raf});
 }
 fit(animate = true) {
  fitBoardView(this, animate);
 }

 shouldBypassEmbedPointer(e) {
  if (e.target.closest('.embed-body')) return true;
  return false;
 }
 canScrollWheelTarget(e, path, vp, hud) {
  const insideScrollable = path.some(
   el =>
    el?.classList?.contains?.('embed-body') ||
    el?.classList?.contains?.('pulse-body') ||
    el?.classList?.contains?.('pulse-stage') ||
    el?.classList?.contains?.('viz-crossword-wrap') ||
    el?.classList?.contains?.('note-text')
  );
  if (!insideScrollable) return false;
  return path.some(el => {
   if (!el || el === vp || el === hud || el === document || el === window || typeof globalThis.getComputedStyle !== 'function') return false;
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
 }

 bindCanvas() {
  bindBoardCanvasPointerAndWheel(this, {
   shouldBypassEmbedPointer: e => this.shouldBypassEmbedPointer(e),
   canScrollWheelTarget: (e, path, vp, hud) => this.canScrollWheelTarget(e, path, vp, hud),
   syncSmartGuides: syncSmartGuidesOverlay
  });
  bindBoardHudInputsAndKeys(this);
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
  if (!this.boardEl) return null;
  return openInserter(this);
 }
 copySelectedNotes(e = null, opts = {}) {
  return copySelectedBoardNotes(this, e, opts);
 }
 handleCopyEvent(e) {
  handleBoardCopyEvent(this, e);
 }
 handleBoardPasteEvent(e) {
  handleBoardPasteEvent(this, e);
 }
 openClipboardHistory() {
  openBoardClipboardHistory(this);
 }
 handleCommandCollect(e) {
  handleBoardCommandCollect(this, e);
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
  showBoardStackPeek(this, stack, clientX, clientY);
 }
 hideStackPeek() {
  hideBoardStackPeek(this);
 }
 canAddNotes() {
  if (!this.doc || !this.me || this.doc.closedAt) return false;
  if (this.isAdmin) return true;
  const s = this.doc.settings || {};
  return Boolean(s.allowMemberCreate && !s.frozen && !this.doc?.facilitate?.locked);
 }
 closeTopPopover() {
  return closeBoardTopPopover(this);
 }
 buildNoteCloneOp(note, dx = 28, dy = 28) {
  return buildBoardNoteCloneOp(this, note, dx, dy);
 }
 async commitBatchOps(ops, label) {
  return commitBoardBatchOps(this, ops, label);
 }
 async duplicateSelectedNotes() {
  return duplicateSelectedBoardNotes(this);
 }
 async bulkDeleteSelected() {
  return bulkDeleteSelectedBoardNotes(this);
 }
 async runBoardSpatialLayout(action, targetNotes = null) {
  return runBoardSpatialLayout(this, action, targetNotes);
 }
 renderBulkBar() {
  renderBoardBulkBar(this);
 }
 getSearchPeople() {
  return collectParticipants(this.doc, this.rt?.peers, this.me).map(p => ({id: p.id || p.name, name: p.name}));
 }
 applySearchState() {
  applyBoardSearchState(this);
 }
 focusSearchMatch(idx) {
  focusBoardSearchMatch(this, idx);
 }
 startEdit(id, opts = {}) {
  startBoardEdit(this, id, opts);
 }
 stopEdit(opts = {}) {
  stopBoardEdit(this, opts);
 }
 startTitleEdit() {
  startBoardTitleEdit(this);
 }
 startSectionEdit(id, field = 'title') {
  startBoardSectionEdit(this, id, field);
 }
 noteAction(act, id, btn) {
  return runBoardNoteAction(this, act, id, btn);
 }
 openNotePopover(kind, id, btn) {
  openBoardNotePopover(this, kind, id, btn);
 }
 closePopover = e => {
  if (e && this.openPop?.contains(e.composedPath()[0])) return document.addEventListener('pointerdown', this.closePopover, {once: true});
  this.openPop?.remove();
  this.openPop = null;
 };
 toggleThemePop() {
  toggleBoardThemePop(this);
 }
 closeThemePop = e => {
  if (e && (this.openThemePop?.contains(e.composedPath()[0]) || e.composedPath().some(n => n?.dataset?.top === 'theme')))
   return document.addEventListener('pointerdown', this.closeThemePop, {once: true});
  this.openThemePop?.remove();
  this.openThemePop = null;
 };
 toggleLensMenu() {
  toggleBoardLensMenu(this);
 }
 closeLensMenu = e => {
  if (e && (this.openLensPop?.contains(e.composedPath()[0]) || e.composedPath().some(n => n?.dataset?.top === 'lens-menu')))
   return document.addEventListener('pointerdown', this.closeLensMenu, {once: true});
  this.openLensPop?.remove();
  this.openLensPop = null;
 };
 toggleAnonPop() {
  toggleBoardAnonPop(this);
 }
 closeAnonPop = e => {
  if (e && (this.openAnonPop?.contains(e.composedPath()[0]) || e.composedPath().some(n => n?.dataset?.top === 'anon-menu')))
   return document.addEventListener('pointerdown', this.closeAnonPop, {once: true});
  this.openAnonPop?.remove();
  this.openAnonPop = null;
 };
 togglePrefsPop() {
  toggleBoardPrefsPop(this);
 }
 openNoteStylePop(id) {
  openBoardNoteStylePop(this, id);
 }
 toggleTimerPop() {
  toggleBoardTimerPop(this);
 }
 closeTimerPop = e => {
  if (e && (this.openTimerPop?.contains(e.composedPath()[0]) || e.composedPath().some(n => n?.dataset?.top === 'timer-menu')))
   return document.addEventListener('pointerdown', this.closeTimerPop, {once: true});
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
  if (this._seenFxIds.size > 240) this._seenFxIds.delete(this._seenFxIds.values().next().value);
  return false;
 }
 playFxLocal(kind, data, from = null, byName = null) {
  playBoardFxLocal(this, kind, data, from, byName);
 }
 triggerFx(kind, data = null, opts = {}) {
  triggerBoardFx(this, kind, data, opts);
 }
 checkIncomingFx(doc) {
  const fx = doc?.settings?.lastFx;
  if (!fx?.id || fx.by === this.me?.id || this.rememberFxId(fx.id)) return;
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
 async createTeamGroups(opts = {}) {
  return createBoardTeamGroups(this, opts);
 }
 async mergeTabsToMain() {
  return mergeBoardTabsToMain(this);
 }
 checkHighFive(sx, sy) {
  checkBoardHighFive(this, sx, sy);
 }
 follow(cid) {
  followBoardPeer(this, cid);
 }
 stopFollowing() {
  if (!this.following) return;
  this.following = null;
  this.renderTopbar();
  this.docBar?.sync();
  this.renderTabs();
 }
 followTick() {
  if (!this.following) return;
  const peer = this.rt?.peers?.get(this.following);
  if (!peer) return this.stopFollowing();
  if (peer.viewport) this.centerOn(peer.viewport, true);
 }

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
  this.docBar?.sync();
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
 renderParticipantsDrawer() {
  renderBoardParticipantsDrawer(this);
 }
 renderWatermark() {
  renderBoardWatermark(this);
 }
 toggleSectionStack(id) {
  const s = this.doc?.sections?.[id];
  if (!s) return;
  if (this.isAdmin) return void this.op({type: 'section.update', id, patch: {stacked: !this.isSectionStacked(s)}});
  if (this.localStackedSections.has(id)) this.localStackedSections.delete(id);
  else this.localStackedSections.add(id);
  this.queueRender();
 }
 stepSectionDeck(id, delta) {
  const cards = this.sectionCardOrder(id);
  if (cards.length < 2) return;
  this.sectionDeckIndex.set(id, ((this.sectionDeckIndex.get(id) ?? 0) + delta + cards.length) % cards.length);
  this.queueRender();
 }
 renderSections() {
  renderBoardSections(this);
 }
 sectionMenu(id, btn) {
  openBoardSectionMenu(this, id, btn);
 }
 renderNotes() {
  renderBoardNotes(this);
 }
 renderLocalQrCard() {
  renderBoardLocalQrCard(this);
 }
 renderClusters() {
  renderBoardClusters(this);
 }
 renderStatus() {
  renderBoardStatus(this);
 }
 renderTimerTick() {
  renderBoardTimerTick(this);
 }
 renderTopbar() {
  renderBoardTopbar(this);
 }
 handleTopbarClick(e) {
  handleBoardTopbarClick(this, e);
 }
 renderTabs() {
  renderBoardTabs(this);
 }
 renderDock() {
  renderBoardDock(this);
 }
 noteToTransferItems(note) {
  return noteToBoardTransferItems(this, note);
 }
 async sendBoardItems(targetTool, mode, items) {
  return sendBoardItems(this, targetTool, mode, items);
 }
 renderQr() {
  renderBoardQr(this);
 }
 startConnect(id) {
  if (!id || (!this.doc?.notes[id] && !this.doc?.sections[id] && !this.doc?.embeds?.[id] && !this.doc?.checkins?.[id])) return;
  this.connectingFrom = id;
  this.selectedConnector = null;
  this.renderConnectHint();
  this.renderConnBar();
  this.renderConnectors();
 }
 renderConnectors() {
  renderBoardConnectors(this);
 }
 renderConnectorPreview(wx, wy) {
  renderBoardConnectorPreview(this, wx, wy);
 }
 updateConnectorHighlights() {
  updateBoardConnectorHighlights(this);
 }
 renderConnBar() {
  renderBoardConnBar(this);
 }
 renderConnectHint() {
  renderBoardConnectHint(this);
 }
 async applyPhase(index, phases) {
  return applyBoardPhase(this, index, phases);
 }
 renderPhaseBanner() {
  renderBoardPhaseBanner(this);
 }
 async spotlightTop() {
  return spotlightTopBoardNote(this);
 }
 async nextSpotlight() {
  return nextBoardSpotlightNote(this);
 }
 renderSpotlight() {
  renderBoardSpotlight(this);
 }
 renderTimePoll() {
  renderBoardTimePoll(this);
 }
 renderGhostBanner() {
  renderBoardGhostBanner(this);
 }
 renderCheckins() {
  renderBoardCheckins(this);
 }
 renderCapsule() {
  renderBoardCapsule(this);
 }
 renderNudge() {
  renderBoardNudge(this);
 }
 async importToolItems(items) {
  return importBoardToolItems(this, items);
 }
 renderEmbeds() {
  renderBoardEmbeds(this);
 }

 async applySuggestedEdit(review) {
  const canMutate = /** @type {{ canMutate?: () => boolean }} */ (/** @type {unknown} */ (this)).canMutate;
  if (
   !this.doc ||
   !this.me ||
   this.me.role === 'viewer' ||
   (this.doc.closedAt && !this.isAdmin) ||
   (isFacilitateEditingLocked(this.doc) && !this.isAdmin) ||
   this.docAccess?.readOnly ||
   this.hasAttribute?.('readonly') ||
   (typeof canMutate === 'function' && !canMutate.call(this))
  ) {
   return false;
  }
  if (typeof review?.targetId !== 'string' || typeof review.suggestedText !== 'string') return false;
  const note = this.doc.notes?.[review.targetId];
  if (!note || !canEdit(this.doc, note, this.me).ok) return false;
  const selTxt = String(review.selectedText || '');
  const curText = String(note.text || '');
  const curTitle = String(note.title || '');
  const patch =
   note.kind === 'ticket' && selTxt && !curText.includes(selTxt) && curTitle.includes(selTxt)
    ? {title: curTitle.replace(selTxt, review.suggestedText)}
    : {text: selTxt && curText.includes(selTxt) ? curText.replace(selTxt, review.suggestedText) : review.suggestedText};
  try {
   const res = await this.op({type: 'note.update', id: note.id, patch});
   return Boolean(res) && (typeof res !== 'object' || res.ok !== false);
  } catch {
   return false;
  }
 }
}

defineCustomElementOnce('emergens-whiteboard', EmergensWhiteboard);
