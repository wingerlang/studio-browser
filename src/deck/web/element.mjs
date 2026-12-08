// Webbkomponent <emergens-deck>: Studio | Deck — instant inline-redigering, stegvis avslöjande, live-förflyttningar, effekter & granulär behörighetsstyrning.

import {escHtml} from '../../core/sanitize.mjs';
import {resolveToolApiBase} from '../../suite/hostAdapter.mjs';
import {isEventInsideSuiteModal} from '../../suite/commandPalette.mjs';
import {COMMAND_COLLECT_EVENT} from '../../suite/commands.mjs';
import {createDocumentBarController} from '../../suite/docBar.mjs';
import {createToolFacilitateHooks} from '../../suite/docBarFacilitate.mjs';
import {syncIdleFooter} from '../../suite/docStats.mjs';
import {attachUniversalTextFormatShortcuts, toggleMarkdownWholeText} from '../../suite/textFormat.mjs';
import {queryLiveSpaceDocs} from '../../suite/graphClient.mjs';
import {attachPointerMotionGuard} from '../../suite/hoverIntent.mjs';
import {bindItemMetaBarDelegation} from '../../suite/itemMetaBar.mjs';
import {canVoteInLiveWidgets} from '../../suite/liveWidgets.mjs';
import {bindConceptChipInteractions} from '../../suite/conceptChips.mjs';
import {clearActiveClipboardTool, markActiveClipboardTool} from '../../suite/clipboardHistory.mjs';
import {attachSelectionReviewToolbar} from '../../suite/reviewToolbar.mjs';
import {resolveShareInfo} from '../../suite/share.mjs';
import {renderSmartGuidesSvg} from '../../suite/smartGuides.mjs';
import {attachToolStyles} from '../../suite/styleLoader.mjs';
import {ConceptToolElement, defineCustomElementOnce} from '../../suite/toolElementBase.mjs';
import {
 applyStudioTheme,
 createHistoryStack,
 createSuiteSearchController,
 describeSaveState,
 getStudioTheme,
 normalizeStudioThemeId
} from '../../suite/tokens.mjs';
import {applyDeckOp, canAddSlides, canEditSlides, createDeckState, getDeckContext, getDeckMaster, getDeckPermissions} from '../model.mjs';
import {describeDeckPendingView} from './connectionState.mjs';
import {mountDeckArkLiveEmbed} from './arkLiveEmbed.mjs';
import {collectEmbedRoomCandidates, computeNudgeMoveBlocksOp, EDITABLE_CE_SEL, REVEAL_LABELS, resolveDeckEscapeAction} from './deckConstants.mjs';
import {
 copyDeckLayoutBlock,
 copyDeckSlides,
 copySelectedDeckFreeBlocks,
 getDeckStageRect,
 handleDeckCommandCollect,
 handleDeckCopyEvent,
 handleDeckPasteEvent,
 openDeckClipboardHistory,
 pasteClipboardEntryAsFreeBlocks,
 pasteDeckSlideEntry
} from './clipboardController.mjs';
import {
 bindDeckEmbedFromInput,
 bindDeckEmbedPickerEvents,
 buildDeckInlinePickerOptions,
 createAndBindDeckEmbedRoom,
 refreshDeckEmbedPickerList,
 renderEmbedPickerHtml,
 renderEmbedPickerListHtml,
 showDeckEmbedPickerError
} from './embedPickerController.mjs';
import {wireDeckDragAndLassoEvents} from './eventsDragAndLasso.mjs';
import {wireDeckInlineAndBlockEvents} from './eventsInlineAndBlocks.mjs';
import {wireMasterStageItems} from './eventsMasterDrawer.mjs';
import {wireDeckModalEvents} from './eventsModals.mjs';
import {wireSlideBackAndDataEvents} from './eventsSlideBack.mjs';
import {openDeckAccessScopeMenu, wireDeckTopbarAndThumbEvents} from './eventsTopbarAndThumbs.mjs';
import {
 ensureDeckGraphCatalog,
 fetchDeckLiveSourceView,
 getDeckRoomContextValue,
 getDeckRoomTimerValue,
 handleDeckWidgetAction,
 humanizeDeckLabel,
 insertDeckImageFreeBlock,
 loadDeckAvailableSources,
 renderDeckChromeTokens,
 renderDeckRichHtml,
 resolveDeckGraphTokensAsync,
 resolveDeckTok,
 syncDeckUpcomingEvents,
 uploadDeckWorkspaceImage
} from './graphWidgetController.mjs';
import {renderDeckMasterDrawerHtml, renderDeckModalHtml} from './renderModals.mjs';
import {renderDeckSlideBodyHtml} from './renderSlideBody.mjs';
import {renderDeckFreeBlocksHtml, renderDeckPendingHtml, renderDeckShellHtml} from './renderStage.mjs';
import {
 blockListHasPersonChips,
 bulkRewriteBlockPersonViews,
 bulkRewriteDeckPersonViews,
 runDeckSpatialLayout,
 sendDeckBlocksTo,
 sendDeckSlidesTo,
 slideHasPersonChips,
 slideToDeckTransferItem,
 updateDeckBulkBar
} from './selectionAndBulkController.mjs';
import {
 addDeckSmartSlidePreset,
 applyDeckAiBatch,
 applyDeckSuggestedEdit,
 checkNewDeckReactions,
 commitDeckBatchOps,
 commitDeckEditableAndKeepSelected,
 deleteSelectedDeckFreeBlocks,
 duplicateSelectedDeckFreeBlocks,
 focusDeckEditableElement,
 focusFirstSelectedDeckEditable,
 getDeckAiContext,
 getDeckRevealTotal,
 insertDeckFreeBlockAt,
 nudgeSelectedDeckBlocks,
 openDeckFinder,
 promptDeckImportPptx,
 pushDeckSnapshotUndo,
 showDeckToast,
 stepDeckSlide,
 syncDeckBlockSelectionClasses,
 syncDeckLiveClockTimer,
 updateDeckOnlineChips,
 updateDeckTimerChip
} from './slideActionsController.mjs';
import {
 applyDeckChipTokenEdit,
 applyDeckSearchState,
 computeDeckVisualSignature,
 connectDeckRealtime,
 createNewDeckFromRescue,
 handleDeckKeyDown
} from './syncAndKeyboardController.mjs';

export {EDITABLE_CE_SEL, collectEmbedRoomCandidates, computeNudgeMoveBlocksOp, resolveDeckEscapeAction};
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

export class EmergensDeck extends ConceptToolElement {
 constructor() {
  super({shadowMode: 'open'});
  this.doc = null;
  this.me = null;
  this.rt = null;
  this.localSlideId = null;
  this.presenting = false;
  this.modalKind = null;
  this.masterTab = 'footer';
  this.masterFocusSlot = 'footer';
  this.insertTool = null;
  this.pendingFocusFreeBlockId = null;
  this.pendingFocusSelector = null;
  this._pendingFocusStageMain = false;
  this.activeFreeBlockId = null;
  this.selectedBlockIds = new Set();
  this._lastRenderedSlideId = null;
  this._lastFocusedWasEditable = false;
  this._embedPickerSlideId = null;
  this.embedPickerQuery = '';
  this.embedPickerTool = 'all';
  this.embedPickerError = '';
  this.embedPickerInput = '';
  this.embedPickerCreating = false;
  this.reportTab = 'html';
  this.slashQuery = '';
  this.slashCategory = 'all';
  this.showSidebar = false;
  this.pptxDraft = null;
  this._chartAnimSeq = 0;
  this.upcomingSyncing = false;
  this.upcomingStatus = null;
  this.lastRxIds = new Set();
  this.lastAnimatedSlideId = null;
  this._lastRenderedDocSig = '';
  this._lastAnimatedChartKey = '';
  this._slideAnimUntil = 0;
  this._deferredBgRenderTimer = null;
  this.flippedSlideId = null;
  this._flipAnimSlideId = null;
  this.showNotesPanel = false;
  this.presentShowNotes = false;
  this._rotTimer = null;
  this._rotQuoteIdxBySlide = new Map();
  this._rotPausedSlides = new Set();
  this._prevRevealSlideId = null;
  this._prevRevealStep = 0;
  this.dragBlock = null;
  this.dragThumbId = null;
  this.resizeMode = 'global';
  this.showEffectsBar = false;
  this.history = createHistoryStack(40);
  this._detachBatchUndo = null;
  /** @type {'saved' | 'dirty' | 'saving' | 'local'} */
  this.saveState = 'saved';
  /** @type {Record<string, unknown> | null} */
  this.docAccess = null;
  this.docBar = null;
  this.docBarEl = null;
  this.timerInterval = null;
  this._clockInterval = null;
  this._clockStepMs = 0;
  this._liveTicker = null;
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
  this._graphCatalog = null;
  this._unbindChips = null;
  this._crdtMap = new Map();
  this._toastTimer = null;
  this._lastTidyMode = null;
  this._lastTidySelSig = '';
  this._layoutAnimTimer = null;
  this._arkLiveDocs = new Map();
  this._arkLiveMount = null;
  this._lastPasteKey = '';
  this._pasteRepeatCount = 0;
  this._lastCopyRecord = null;
  this._onFocusIn = () => markActiveClipboardTool(this);
  this._onPointerDownMark = () => markActiveClipboardTool(this);
  this._isDraggingBlock = false;
  this._activeDragCleanup = null;
  this._deferredDocRender = false;
  this._onKeyDown = e => this.handleKeyDown(e);
  this._onPaste = e => this.handlePasteEvent(e);
 }

 _setNodeHtml(node, html) {
  if (node) node.innerHTML = html;
 }

 _syncSmartGuides(hostEl, guideResult, renderOpts = {}) {
  syncSmartGuidesOverlay(hostEl, guideResult, renderOpts);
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
  return ensureDeckGraphCatalog(this, force);
 }

 async uploadWorkspaceImage(file) {
  return uploadDeckWorkspaceImage(this, file);
 }

 async insertImageFreeBlock(slide, item) {
  return insertDeckImageFreeBlock(this, slide, item);
 }

 async resolveGraphTokensAsync(tokens = []) {
  return resolveDeckGraphTokensAsync(this, tokens);
 }

 async fetchLiveSourceView(binding, opts = {}) {
  return fetchDeckLiveSourceView(this, binding, opts);
 }

 async loadAvailableSources(opts = {}) {
  return loadDeckAvailableSources(this, opts);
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
  applyStudioTheme([this, this.shell, this.docBarEl], normalized);
  this.dispatchEvent(new CustomEvent('studio-theme-change', {bubbles: true, composed: true, detail: {theme: normalized}}));
  if (this.isAdmin && this.doc) void this.op({type: 'deck.theme', theme: normalized});
  this.render();
 }

 static get observedAttributes() {
  return ['room', 'theme', 'mode', 'surface', 'office-name'];
 }

 get server() {
  return (this.getAttribute('server') || location.origin).replace(/\/$/, '');
 }

 get apiBase() {
  return resolveToolApiBase(this.server, this.getAttribute('api-base'));
 }

 get roomId() {
  return this.resolveRoomAttribute(['room']);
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
  const signal = this.createLifecycleAbortSignal();
  if (!this._initialized) {
   this._initialized = true;
   attachToolStyles(this.root, {
    hrefs: [new URL('../../suite/suite.css', import.meta.url).href, new URL('./deck.css', import.meta.url).href],
    hostCss: ':host{min-height:460px}'
   });
   this.docBarEl = document.createElement('div');
   this.docBarEl.className = 'suite-docbar';
   this.shell = document.createElement('div');
   this.shell.className = 'deck has-docbar';
   this.root.append(this.docBarEl, this.shell);
   this.ensureLiveRegion(this.root);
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
    canShowInbox: () => !this.hasAttribute('in-studio') && Boolean(this.isAdmin || this.getAttribute('ticket') || this.getAttribute('admin-key')),
    onRename: title => {
     if (title && title !== this.doc?.title) void this.op({type: 'deck.title', title});
    },
    onExport: () => {
     this.modalKind = 'report';
     this.render();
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
     getContext: () => ({slideCount: Array.isArray(this.doc?.slides) ? this.doc.slides.length : 0}),
     onLockEditing: locked => {
      if (this.doc) void this.op({type: 'deck.permissions', editMode: locked ? 'admin' : 'collab'});
     },
     onRevealHidden: show => {
      if (show && this.doc?.slides?.some(s => s.id === this.currentSlideId && s.revealMode && s.revealMode !== 'all')) {
       void this.op({type: 'slide.step', slideId: this.currentSlideId, step: 30});
      }
     },
     onSyncTimer: timer => {
      if (this.doc)
       void this.op({type: 'deck.timer', timer: timer?.running && timer.endsAt ? {endsAt: timer.endsAt, durationMs: timer.durationMs || 0} : null});
     },
     onAdvancePhase: action => {
      if (this.doc && action.targetId && this.doc.slides?.some(s => s.id === action.targetId)) void this.op({type: 'slide.goto', slideId: action.targetId});
     },
     onToast: msg => this.showToast(msg),
     onAfterChange: () => {
      if (this.doc) this.render();
      else this.docBar?.sync();
     }
    })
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
   this._unbindChips = bindConceptChipInteractions(this.root, {
    getCatalog: () => this._graphCatalog,
    canEdit: () => this.canInteractiveEdit,
    allowPollVote: () => canVoteInLiveWidgets(this.doc, this.me),
    getWidgetState: id => this.getWidgetStateValue(id),
    getRoomTimer: id => this.getRoomTimerValue(id),
    getRoomContext: () => this.getRoomContextValue(),
    preserveContextTokens: true,
    resolveToken: raw => {
     const idx = Math.max(
      0,
      (this.doc?.slides || []).findIndex(s => s.id === this.currentSlideId)
     );
     return this.tok(raw, this.currentSlide, idx);
    },
    onWidgetAction: act => this.handleWidgetAction(act),
    onNavigateRoom: roomUuid => this.openConceptRoom(roomUuid),
    onOpenView: view => this.dispatchEvent(new CustomEvent('concept-open-view', {bubbles: true, composed: true, detail: {view}})),
    onPingPerson: payload => {
     const idx = Math.max(
      0,
      (this.doc?.slides || []).findIndex(s => s.id === this.currentSlideId)
     );
     this.dispatchEvent(
      new CustomEvent('concept-chat-ping', {
       bubbles: true,
       composed: true,
       detail: {...payload, sourceLabel: `Deck · Slide ${idx + 1}`, quote: ''}
      })
     );
    },
    onConvertToText: ({parentEditable, chipEl, raw, plain, occurrence}) => {
     if (this.rt?.crdt && parentEditable?.dataset?.inlineField && this.root?.activeElement === parentEditable) return;
     this.applyChipTokenEdit({parentEditable, chipEl, oldRaw: raw, nextValue: plain, occurrence});
    },
    onUpdateToken: ({parentEditable, chipEl, oldRaw, newRaw, occurrence}) => {
     if (!oldRaw || oldRaw === newRaw) return;
     if (this.rt?.crdt && parentEditable?.dataset?.inlineField && this.root?.activeElement === parentEditable) return;
     this.applyChipTokenEdit({parentEditable, chipEl, oldRaw, nextValue: newRaw, occurrence});
    }
   });
   this._detachReviewToolbar = attachSelectionReviewToolbar(this.root, {
    tool: 'deck',
    hostEl: this,
    getRoomId: () => this.roomId,
    getTargetForSelection: sel => {
     const slide = this.doc?.slides?.find(s => s.id === this.currentSlideId);
     if (!slide) return null;
     const slideIdx = Math.max(
      0,
      (this.doc?.slides || []).findIndex(s => s.id === slide.id)
     );
     const fbHost = /** @type {HTMLElement | null} */ (sel.anchorEl?.closest?.('[data-free-block-text]'));
     if (fbHost) {
      const fbId = fbHost.dataset.freeBlockText;
      const fb = (slide.freeBlocks || []).find(b => b.id === fbId);
      return {
       targetType: 'deck_freeblock',
       targetId: `${slide.id}:${fbId}`,
       anchorLabel: `Deck · Slide ${slideIdx + 1} · Block`,
       authorName: fb?.updatedByName || slide.updatedByName || slide.ownerName || null,
       authorId: fb?.updatedById || slide.updatedById || null,
       currentUserName: this.me?.name || null,
       currentUserId: this.me?.id || null
      };
     }
     const fieldHost = /** @type {HTMLElement | null} */ (sel.anchorEl?.closest?.('[data-inline-field]'));
     const bulletHost = sel.anchorEl?.closest?.('[data-inline-bullet]');
     const fieldKey = fieldHost?.dataset?.inlineField || (bulletHost ? 'body' : 'body');
     return {
      targetType: 'deck_field',
      targetId: `${slide.id}:${fieldKey}`,
      anchorLabel: `Deck · Slide ${slideIdx + 1}`,
      authorName: slide.updatedByName || slide.ownerName || null,
      authorId: slide.updatedById || null,
      currentUserName: this.me?.name || null,
      currentUserId: this.me?.id || null
     };
    }
   });
  }
  this._onCommandCollect = e => this.handleCommandCollect(e);
  this.addEventListener(COMMAND_COLLECT_EVENT, this._onCommandCollect, {signal});
  this.addEventListener('focusin', this._onFocusIn, {signal});
  this.root.addEventListener('focusin', this._onFocusIn, {signal});
  this.shell.addEventListener('pointerdown', this._onPointerDownMark, {signal});
  this._onCopy = e => this.handleCopyEvent(e);
  globalThis.addEventListener('copy', this._onCopy, {capture: true, signal});
  this._detachTextFormat = attachUniversalTextFormatShortcuts(this.root, {
   shouldIgnore: isEventInsideSuiteModal,
   onObjectFormat: kind => {
    if (!this.canInteractiveEdit || !this.selectedFreeBlockId) return false;
    const sl = this.currentSlide;
    const fb = (sl?.freeBlocks || []).find(b => b.id === this.selectedFreeBlockId);
    if (!fb || typeof fb.text !== 'string') return false;
    const nextText = toggleMarkdownWholeText(fb.text, kind);
    if (nextText === fb.text) return false;
    void this.op({type: 'slide.updateFreeBlock', slideId: sl.id, blockId: fb.id, patch: {text: nextText}});
    return true;
   }
  });
  globalThis.addEventListener('keydown', this._onKeyDown, {capture: true, signal});
  globalThis.addEventListener('paste', this._onPaste, {capture: true, signal});
  this._detachMotionGuard?.();
  this._detachMotionGuard = attachPointerMotionGuard(this.shell);
  this.trackCleanup(
   bindItemMetaBarDelegation(this.root, {
    getPopoverHost: () => this.root,
    getActorId: () => this.me?.id || 'local',
    getActorRole: () => this.me?.role || 'member',
    canEdit: () => Boolean(this.canInteractiveEdit),
    isReadOnly: () => Boolean(this.doc?.closedAt && !this.isAdmin),
    getMeta: targetId => {
     const parts = String(targetId || '').split(':');
     const sl = (this.doc?.slides || []).find(s => s.id === parts[1]);
     if (!sl) return null;
     if (parts[0] === 'block') return (sl.freeBlocks || []).find(b => b.id === parts[2])?.meta || null;
     return sl.meta || null;
    },
    onOp: async op => {
     const parts = String(op.targetId || '').split(':');
     const slideId = parts[1] || this.currentSlideId;
     const blockId = parts[0] === 'block' ? parts[2] : undefined;
     await this.op({...op, slideId, ...(blockId ? {blockId} : {})});
     const sl = (this.doc?.slides || []).find(s => s.id === slideId);
     if (!sl) return null;
     return blockId ? (sl.freeBlocks || []).find(b => b.id === blockId)?.meta || null : sl.meta || null;
    }
   })
  );
  this.timerInterval = setInterval(() => this.updateTimerChip(), 1000);
  this.trackCleanup(() => {
   clearInterval(this.timerInterval);
   this.timerInterval = null;
   this._detachTextFormat?.();
   this._detachTextFormat = null;
   this._detachMotionGuard?.();
   this._detachMotionGuard = null;
  });
  if (this.roomId && !this.rt) this.connect();
  else if (!this.doc) this.initLocalDoc();
  else this.render();
 }

 disconnectedCallback() {
  clearActiveClipboardTool(this);
  this._activeDragCleanup?.();
  this._activeDragCleanup = null;
  this._isDraggingBlock = false;
  this._deferredDocRender = false;
  this.shell?.querySelector?.('.suite-smart-guides-svg')?.remove?.();
  clearTimeout(this._layoutAnimTimer);
  this._layoutAnimTimer = null;
  clearTimeout(this._deferredBgRenderTimer);
  this._deferredBgRenderTimer = null;
  clearInterval(this._rotTimer);
  this._rotTimer = null;
  this._arkLiveDocs = new Map();
  this._arkLiveMount = null;
  clearTimeout(this._toastTimer);
  this._toastTimer = null;
  this.clearLiveClockTimer();
  this.clearConnectTimer();
  this._unbindChips?.();
  this._unbindChips = null;
  this._detachReviewToolbar?.();
  this._detachReviewToolbar = null;
  this.docBar?.destroy?.();
  this.docBar = null;
  this._detachBatchUndo?.();
  this._detachBatchUndo = null;
  this.rt?.close?.();
  this.rt = null;
  this.runLifecycleCleanups();
 }

 openSearch() {
  this._searchCtrl?.open();
 }

 openFinder() {
  openDeckFinder(this);
 }

 openAccessScopeMenu(anchorEl) {
  openDeckAccessScopeMenu(this, anchorEl);
 }

 getDeckStageRect() {
  return getDeckStageRect(this);
 }

 copySelectedFreeBlocks(e = null, opts = {}) {
  return copySelectedDeckFreeBlocks(this, e, opts);
 }

 copyLayoutBlock(key, blockEl = null, e = null, opts = {}) {
  return copyDeckLayoutBlock(this, key, blockEl, e, opts);
 }

 copyDeckSlides(slides, e = null, opts = {}) {
  return copyDeckSlides(this, slides, e, opts);
 }

 handleCopyEvent(e) {
  return handleDeckCopyEvent(this, e);
 }

 pushDeckSnapshotUndo(label, beforeSnap) {
  pushDeckSnapshotUndo(this, label, beforeSnap);
 }

 async commitDeckBatchOps(ops, label = 'Ändring') {
  return commitDeckBatchOps(this, ops, label);
 }

 async pasteClipboardEntryAsFreeBlocks(entry) {
  return pasteClipboardEntryAsFreeBlocks(this, entry);
 }

 async pasteDeckSlideEntry(entry) {
  return pasteDeckSlideEntry(this, entry);
 }

 handlePasteEvent(e) {
  return handleDeckPasteEvent(this, e);
 }

 openClipboardHistory() {
  openDeckClipboardHistory(this);
 }

 handleCommandCollect(e) {
  handleDeckCommandCollect(this, e);
 }

 getSearchPeople() {
  const map = new Map();
  for (const s of this.doc?.slides || []) {
   if (s.authorName) map.set(s.authorId || s.authorName, s.authorName);
  }
  return [...map.entries()].map(([id, name]) => ({id, name}));
 }

 applySearchState() {
  applyDeckSearchState(this);
 }

 focusSearchMatch(idx) {
  this._searchCursor = idx;
  this.applySearchState();
  const cur = /** @type {HTMLElement | null} */ (this.shell?.querySelector('[data-search-current="true"]'));
  const id = cur?.dataset?.goto;
  if (id) {
   if (this.isAdmin) void this.op({type: 'slide.goto', slideId: id});
   else {
    this.localSlideId = id;
    this.render();
   }
  }
 }

 applyChipTokenEdit(opts) {
  applyDeckChipTokenEdit(this, opts);
 }

 slideHasPersonChips(slide) {
  return slideHasPersonChips(this, slide);
 }

 bulkRewritePersonViews(slides, viewMode) {
  bulkRewriteDeckPersonViews(this, slides, viewMode);
 }

 get currentSlide() {
  const slides = Array.isArray(this.doc?.slides) ? this.doc.slides : [];
  const cid = this.currentSlideId;
  return slides.find(s => s.id === cid) || slides[0] || null;
 }

 get selectedFreeBlockId() {
  if (this.activeFreeBlockId) return this.activeFreeBlockId;
  for (const tok of this.selectedBlockIds) {
   if (tok.startsWith('free:')) return tok.slice(5);
  }
  return null;
 }

 openConceptRoom(roomUuid, tool = '') {
  if (!roomUuid) return;
  const ev = new CustomEvent('concept-open-room', {
   bubbles: true,
   composed: true,
   cancelable: true,
   detail: {roomUuid, roomId: roomUuid, ...(tool ? {tool} : {})}
  });
  const notCancelled = this.dispatchEvent(ev);
  if (notCancelled && typeof globalThis.location?.assign === 'function') {
   globalThis.location.assign(`/c/r/${encodeURIComponent(roomUuid)}`);
  }
 }

 focusStageMain() {
  /** @type {HTMLElement | null} */ (this.shell?.querySelector?.('.deck-stage-main'))?.focus?.({preventScroll: true});
 }

 getAiContext() {
  return getDeckAiContext(this);
 }

 async applyAiBatch(ops, opts = {}) {
  return applyDeckAiBatch(this, ops, opts);
 }

 openAiAssistant() {
  const notCancelled = this.dispatchEvent(new CustomEvent('concept-open-ai', {bubbles: true, composed: true, cancelable: true, detail: this.getAiContext()}));
  if (notCancelled) this.docBar?.aiBar?.toggle?.();
 }

 showToast(message, durationMs = 3200) {
  showDeckToast(this, message, durationMs);
 }

 promptImportPptx() {
  promptDeckImportPptx(this);
 }

 isEditableElement(el) {
  if (!el) return false;
  const tag = el.tagName;
  return Boolean(tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable || el.closest?.(EDITABLE_CE_SEL));
 }

 blockTokenForElement(el) {
  if (!el) return '';
  const fbEl = el.closest?.('[data-free-block]');
  if (fbEl?.dataset?.freeBlock) return `free:${fbEl.dataset.freeBlock}`;
  if (el.dataset?.freeBlockText) return `free:${el.dataset.freeBlockText}`;
  const dragEl = el.closest?.('[data-drag-block]');
  if (dragEl?.dataset?.dragBlock) return `block:${dragEl.dataset.dragBlock}`;
  return '';
 }

 getSelectedFreeBlockIds(slide = this.currentSlide) {
  const existing = new Set((slide?.freeBlocks || []).map(b => b.id));
  return [...this.selectedBlockIds]
   .filter(t => t.startsWith('free:'))
   .map(t => t.slice(5))
   .filter(id => existing.has(id));
 }

 getSelectedLayoutBlockKeys() {
  return [...this.selectedBlockIds]
   .filter(t => t.startsWith('block:'))
   .map(t => t.slice(6))
   .filter(Boolean);
 }

 syncBlockSelectionClasses() {
  syncDeckBlockSelectionClasses(this);
 }

 commitEditableAndKeepSelected(el) {
  commitDeckEditableAndKeepSelected(this, el);
 }

 focusEditableElement(el, opts = {}) {
  focusDeckEditableElement(this, el, opts);
 }

 focusFirstSelectedEditable() {
  return focusFirstSelectedDeckEditable(this);
 }

 async duplicateSelectedFreeBlocks(dx = 3, dy = 4) {
  return duplicateSelectedDeckFreeBlocks(this, dx, dy);
 }

 async deleteSelectedFreeBlocks() {
  return deleteSelectedDeckFreeBlocks(this);
 }

 async nudgeSelectedBlocks(key, stepPx = 1) {
  return nudgeSelectedDeckBlocks(this, key, stepPx);
 }

 layoutBlockFields(key) {
  if (key === 'title') return ['title'];
  if (key === 'subtitle') return ['subtitle'];
  if (key === 'left') return ['leftTitle', 'leftBody'];
  if (key === 'right') return ['rightTitle', 'rightBody'];
  if (key === 'quote') return ['body', 'quoteAuthor'];
  if (key === 'body') return ['body'];
  return [];
 }

 blockListHasPersonChips(slide, freeBlocks, layoutKeys) {
  return blockListHasPersonChips(this, slide, freeBlocks, layoutKeys);
 }

 bulkRewriteBlockPersonViews(slide, freeBlocks, layoutKeys, viewMode) {
  bulkRewriteBlockPersonViews(this, slide, freeBlocks, layoutKeys, viewMode);
 }

 sendBlocksTo(targetTool, slide, freeBlocks, layoutKeys) {
  sendDeckBlocksTo(this, targetTool, slide, freeBlocks, layoutKeys);
 }

 async runDeckSpatialLayout(action, blocks) {
  return runDeckSpatialLayout(this, action, blocks);
 }

 renderBulkBar() {
  const wrap = this.shell?.querySelector('.deck-bulk-wrap');
  if (wrap) updateDeckBulkBar(this, wrap);
 }

 clearConnectTimer() {
  if (this._connectTimer) {
   clearTimeout(this._connectTimer);
   this._connectTimer = null;
  }
 }

 clearLiveClockTimer() {
  if (this._clockInterval) {
   clearInterval(this._clockInterval);
   this._clockInterval = null;
  }
  this._clockStepMs = 0;
  this._liveTicker?.disconnect?.();
  this._liveTicker = null;
 }

 syncLiveClockTimer(slide) {
  syncDeckLiveClockTimer(this, slide);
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
   if (name === 'theme' && oldVal !== newVal) {
    this.localTheme = newVal === null ? null : normalizeStudioThemeId(newVal);
    applyStudioTheme([this, this.shell, this.docBarEl], this.activeThemeId());
   }
   if (this.doc || this.connectTimedOut || this.connectError) this.render();
  }
 }

 connect() {
  connectDeckRealtime(this);
 }

 async createNewDeckFromRescue() {
  return createNewDeckFromRescue(this);
 }

 emitActivity() {
  this.dispatchEvent(new CustomEvent('studio-activity', {bubbles: true, composed: true, detail: {sourceTool: 'deck', sourceRoomId: this.roomId}}));
 }

 get officeFallback() {
  return this.getAttribute('office-name') || '';
 }

 get deckContext() {
  return getDeckContext(this.doc, this.officeFallback);
 }

 tok(val, slide = null, idx = 0) {
  return resolveDeckTok(this, val, slide, idx);
 }

 humanize(val, slide = null, idx = 0) {
  return humanizeDeckLabel(this, val, slide, idx);
 }

 renderChromeTokens(val, slide = null, idx = 0) {
  return renderDeckChromeTokens(this, val, slide, idx);
 }

 getWidgetStateValue(id) {
  return (id && this.doc?.liveWidgets?.[id]) || null;
 }

 getRoomTimerValue(id) {
  return getDeckRoomTimerValue(this, id);
 }

 getRoomContextValue() {
  return getDeckRoomContextValue(this);
 }

 updateOnlineChips() {
  updateDeckOnlineChips(this);
 }

 handleWidgetAction(act) {
  handleDeckWidgetAction(this, act);
 }

 rich(val, slide = null, idx = 0) {
  return renderDeckRichHtml(this, val, slide, idx);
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
   activeSlideId: this.doc.activeSlideId,
   dataSources: this.doc.dataSources || [],
   accessScope: this.doc.accessScope || ''
  });
 }

 async op(op, {skipHistory = false} = {}) {
  if (!this.doc) return;
  this.emitActivity();
  let nextOp = op;
  const nonUndoable = ['slide.goto', 'slide.step', 'reaction.send', 'qa.add', 'qa.resolve', 'qa.delete', 'deck.restore', 'widget.update'];
  if (!skipHistory && !nonUndoable.includes(op.type)) this.pushDeckSnapshotUndo(op.type, this.makeSnapshot());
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
    const activeEl = /** @type {HTMLElement | null} */ (this.root?.activeElement);
    const activeCe = activeEl?.isContentEditable ? activeEl : activeEl?.closest?.(EDITABLE_CE_SEL);
    if (nextOp.type === 'widget.update' && activeCe) {
     // Preserve inline caret while live-widget chip values update
     this.rich('', this.currentSlide, 0);
     this._liveTicker?.refresh?.();
     this.render();
    } else {
     this.render();
    }
   }
   return res;
  }
  const res = await this.rt?.op?.(nextOp);
  if (!this.rt?.flushNow && this.saveState === 'saved') {
   this.saveState = 'dirty';
   this.updateSaveUi();
  }
  return res;
 }

 updateSaveUi() {
  this.docBar?.sync();
  if (!this.presenting && this.doc) syncIdleFooter(this.shell, this, 'deck');
  const btn = /** @type {HTMLElement | null} */ (this.shell?.querySelector('[data-act="save"]'));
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
  if (!this.canInteractiveEdit || !this.history.canUndo()) return false;
  return await this.history.undo();
 }

 async redo() {
  if (!this.canInteractiveEdit || !this.history.canRedo()) return false;
  return await this.history.redo();
 }

 get currentSlideId() {
  if (!this.doc?.slides?.length) return null;
  if (this.perms.navMode === 'follow' && !this.isAdmin) return this.doc.activeSlideId;
  if (this.localSlideId && this.doc.slides.some(s => s.id === this.localSlideId)) return this.localSlideId;
  return this.doc.activeSlideId || this.doc.slides[0].id;
 }

 getRevealTotal(slide) {
  return getDeckRevealTotal(this, slide);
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
  stepDeckSlide(this, delta);
 }

 handleKeyDown(e) {
  handleDeckKeyDown(this, e);
 }

 checkNewReactions() {
  checkNewDeckReactions(this);
 }

 updateTimerChip() {
  updateDeckTimerChip(this);
 }

 blockAttrs(slide, key, extraClass = '') {
  const off = slide?.offsets?.[key] ?? {x: 0, y: 0};
  const sz = slide?.sizes?.[key] ?? null;
  const isSelected = this.selectedBlockIds.has(`block:${key}`);
  const cls = `deck-block ${this.canInteractiveEdit ? 'can-drag' : ''}${sz ? ' is-resized' : ''}${isSelected ? ' is-selected' : ''}${extraClass ? ` ${extraClass}` : ''}`;
  const transforms = [];
  if (off.x || off.y) transforms.push(`translate(${off.x}px, ${off.y}px)`);
  if (sz?.scale && Math.abs(sz.scale - 1) > 0.005) transforms.push(`scale(${sz.scale})`);
  const styles = [];
  if (transforms.length) styles.push(`transform:${transforms.join(' ')}`);
  if (sz?.w) styles.push(`width:${sz.w}px;max-width:100%`);
  if (sz?.h) styles.push(`min-height:${sz.h}px`);
  return `class="${cls}" data-drag-block="${key}"${styles.length ? ` style="${styles.join(';')}"` : ''}`;
 }

 blockResizeHandleHtml(key) {
  return this.canInteractiveEdit
   ? `<div class="deck-obj-resize" data-block-resize="${esc(key)}" title="Dra för att ändra storlek (dubbelklick = återställ)"></div>`
   : '';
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
  return this.canInteractiveEdit ? `contenteditable="true" data-inline-field="${field}"${ph}${raw} title="Klicka för att redigera direkt"` : '';
 }

 async syncUpcomingEvents(slide) {
  return syncDeckUpcomingEvents(this, slide);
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
  return slideToDeckTransferItem(this, slide);
 }

 sendSlidesTo(targetTool, targetSlides) {
  sendDeckSlidesTo(this, targetTool, targetSlides);
 }

 dispatchTransfer(targetTool, items, mode = 'copy') {
  this.dispatchEvent(
   new CustomEvent('studio-transfer', {bubbles: true, composed: true, detail: {sourceTool: 'deck', sourceRoomId: this.roomId, targetTool, mode, items}})
  );
 }

 revealClass(slide, index, blockKey = '') {
  const objFx = blockKey ? slide?.blockEffects?.[blockKey] : null;
  const effectiveMode = objFx || slide?.revealMode || 'all';
  if (!slide || effectiveMode === 'all') return '';
  const step = slide.revealStep ?? 0;
  if (index > step) return 'reveal-hidden';
  return slide.id === this._prevRevealSlideId && index > this._prevRevealStep && index <= step
   ? `reveal-shown reveal-entering mode-${effectiveMode}`
   : 'reveal-shown';
 }

 renderSlideBody(slide, curIdx = 0) {
  return renderDeckSlideBodyHtml(this, slide, curIdx);
 }

 renderFreeBlocksHtml(slide, curIdx) {
  return renderDeckFreeBlocksHtml(this, slide, curIdx);
 }

 async addSmartSlidePreset(presetId, afterId) {
  return addDeckSmartSlidePreset(this, presetId, afterId);
 }

 async insertFreeBlockAt(slide, kind, clientX, clientY) {
  return insertDeckFreeBlockAt(this, slide, kind, clientX, clientY);
 }

 getEmbedRoomCandidates() {
  return collectEmbedRoomCandidates({
   catalogLinks: this._graphCatalog?.links || [],
   liveDocs: queryLiveSpaceDocs(this),
   currentRoomId: this.roomId,
   query: this.embedPickerQuery,
   toolFilter: this.embedPickerTool
  });
 }

 renderEmbedPickerListHtml(rooms = this.getEmbedRoomCandidates()) {
  return renderEmbedPickerListHtml(this, rooms);
 }

 renderEmbedPickerHtml(slide, opts = {}) {
  return renderEmbedPickerHtml(this, slide, opts);
 }

 refreshEmbedPickerList() {
  refreshDeckEmbedPickerList(this);
 }

 showEmbedPickerError(message) {
  showDeckEmbedPickerError(this, message);
 }

 async createAndBindEmbedRoom(slide, rawTool) {
  return createAndBindDeckEmbedRoom(this, slide, rawTool);
 }

 async bindEmbedFromInput(slide, rawValue) {
  return bindDeckEmbedFromInput(this, slide, rawValue);
 }

 bindEmbedPickerEvents(embedHost, slide) {
  bindDeckEmbedPickerEvents(this, embedHost, slide);
 }

 buildDeckInlinePickerOptions(slide, freeBlock = null) {
  return buildDeckInlinePickerOptions(this, slide, freeBlock);
 }

 renderMasterDrawer(slide, curIdx, total) {
  return renderDeckMasterDrawerHtml(this, slide, curIdx, total);
 }

 renderModal(slide) {
  return renderDeckModalHtml(this, slide);
 }

 render() {
  if (!this.shell) return;
  const keepStageFocus = Boolean(this.root?.activeElement?.classList?.contains('deck-stage-main'));
  if (!this.doc) {
   this.clearLiveClockTimer();
   const theme = this.activeThemeId();
   applyStudioTheme([this, this.shell, this.docBarEl], theme);
   const pending = describeDeckPendingView({timedOut: this.connectTimedOut, error: this.connectError, roomId: this.roomId, creating: this.rescueCreating});
   this.shell.innerHTML = renderDeckPendingHtml(pending);
   if (pending.mode === 'loading') return;
   this.shell.querySelector('[data-rescue="retry"]')?.addEventListener('click', () => this.connect());
   this.shell.querySelector('[data-rescue="local"]')?.addEventListener('click', () => this.initLocalDoc());
   this.shell.querySelector('[data-rescue="open"]')?.addEventListener('click', () => {
    const ev = new CustomEvent('studio-open-picker', {bubbles: true, composed: true, cancelable: true, detail: {tool: 'deck'}});
    this.dispatchEvent(ev);
    if (!ev.defaultPrevented && !this.hasAttribute('in-studio') && globalThis.location) globalThis.location.href = this.getAttribute('home-url') || '/';
   });
   this.shell.querySelector('[data-rescue="create"]')?.addEventListener('click', () => void this.createNewDeckFromRescue());
   return;
  }
  const theme = this.activeThemeId();
  const themeDef = getStudioTheme(theme);
  const surface = this.getAttribute('surface') || this.doc.surface || themeDef.surface || 'nebula';
  const useCustomSurface = Boolean(this.getAttribute('surface') || this.doc.surface);
  applyStudioTheme([this, this.shell, this.docBarEl], theme);
  if (this.docBarEl) this.docBarEl.hidden = Boolean(this.presenting);
  this.docBar?.sync();
  this.shell.setAttribute('data-surface', surface);
  this.shell.setAttribute('data-font', this.master.font || 'consid');
  this.shell.classList.toggle('presenting', this.presenting);

  const slides = Array.isArray(this.doc.slides) ? this.doc.slides : [];
  const curId = this.currentSlideId;
  const curIdx = Math.max(
   0,
   slides.findIndex(s => s.id === curId)
  );
  const slide = slides[curIdx] ?? slides[0];
  if (this._lastRenderedSlideId && slide?.id !== this._lastRenderedSlideId) {
   this.selectedBlockIds = new Set();
   this.activeFreeBlockId = null;
   this._embedPickerSlideId = null;
  }
  this._lastRenderedSlideId = slide?.id ?? null;
  if (slide) {
   const validFree = new Set((slide.freeBlocks || []).map(b => b.id));
   for (const tok of [...this.selectedBlockIds]) {
    if (tok.startsWith('free:') && !validFree.has(tok.slice(5))) this.selectedBlockIds.delete(tok);
   }
   if (this.activeFreeBlockId && !validFree.has(this.activeFreeBlockId)) this.activeFreeBlockId = null;
  }
  const revealTotal = this.getRevealTotal(slide);
  this.shell.innerHTML = renderDeckShellHtml(this, {theme, surface, useCustomSurface, slides, slide, curId, curIdx, revealTotal});

  this.updateTimerChip();
  this.syncLiveClockTimer(slide);
  this.mountEmbedHost(slide, theme);
  this.wireEvents(slide, revealTotal);

  const shouldFocusStageMain = (keepStageFocus || this._pendingFocusStageMain) && !this.pendingFocusFreeBlockId && !this.pendingFocusSelector;
  this._pendingFocusStageMain = false;
  if (this.pendingFocusFreeBlockId) {
   const targetId = this.pendingFocusFreeBlockId;
   this.pendingFocusFreeBlockId = null;
   const el = this.shell.querySelector(`[data-free-block-text="${targetId}"]`);
   if (el) this.focusEditableElement(el);
  }
  if (this.pendingFocusSelector) {
   const selStr = this.pendingFocusSelector;
   this.pendingFocusSelector = null;
   const el = /** @type {HTMLElement | null} */ (this.shell.querySelector(selStr));
   if (el) {
    if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') {
     el.focus?.({preventScroll: true});
    } else {
     this.focusEditableElement(el, {atEnd: false});
    }
   }
  }
  if (shouldFocusStageMain || (this.presenting && !this.modalKind && !this.root?.activeElement)) this.focusStageMain();
  this.renderBulkBar();
  this.applySearchState();
  if (this._searchCtrl?.isOpen()) this._searchCtrl.refreshPeople();
  this._prevRevealSlideId = slide?.id ?? null;
  this._prevRevealStep = slide?.revealStep ?? 0;
  this._lastRenderedDocSig = computeDeckVisualSignature(this.doc);
  if (!this.presenting) syncIdleFooter(this.shell, this, 'deck');
 }

 resolveEmbeddedArkDoc(slide) {
  if (!slide?.embedRoomId) return null;
  if (slide.arkDoc && typeof slide.arkDoc === 'object') return slide.arkDoc;
  if (this._arkLiveDocs?.has(slide.embedRoomId)) return this._arkLiveDocs.get(slide.embedRoomId);
  const liveDocs = queryLiveSpaceDocs(this);
  const hit = liveDocs.find(d => (d?.roomId || d?.id || d?.doc?.id || d?.state?.id) === slide.embedRoomId);
  return hit?.doc || hit?.state || null;
 }

 async dispatchEmbeddedArkOp(roomId, op) {
  if (!roomId || !op) return;
  this.dispatchEvent(new CustomEvent('studio-ark-op', {bubbles: true, composed: true, detail: {roomId, op}}));
  if (this.server && typeof fetch === 'function') {
   try {
    await fetch(`${this.server}/api/docs/${encodeURIComponent(roomId)}/op`, {
     method: 'POST',
     credentials: 'same-origin',
     headers: {...this.graphHeaders(), ...this.csrfHeaders()},
     body: JSON.stringify({op})
    });
   } catch {
    // Ignorera nätverksfel i offline-/testläge
   }
  }
 }

 mountEmbedHost(slide, theme) {
  const embedHost = this.shell.querySelector('[data-embed-mount]');
  if (embedHost && slide?.embedRoomId) {
   const tool = slide.embedTool === 'mindmap' ? 'mindmap' : slide.embedTool === 'whiteboard' ? 'whiteboard' : slide.embedTool === 'ark' ? 'ark' : 'pulse';
   const embeddedArkDoc = tool === 'ark' ? this.resolveEmbeddedArkDoc(slide) : null;
   if (embeddedArkDoc) {
    const hostDoc = embedHost.ownerDocument || globalThis.document;
    const wrap = hostDoc.createElement('div');
    wrap.className = 'deck-ark-live-wrap';
    embedHost.append(wrap);
    this._arkLiveMount = mountDeckArkLiveEmbed(wrap, {
     doc: embeddedArkDoc,
     actor: this.me || {id: 'g:anon', role: 'guest', via: 'name'},
     presenting: Boolean(this.presenting),
     initialMode: this.presenting ? 'sandbox' : 'sandbox',
     onLiveOp: op => this.dispatchEmbeddedArkOp(slide.embedRoomId, op)
    });
   } else {
    this._arkLiveMount = null;
    const cacheKey = `${slide.id}:${tool}:${slide.embedRoomId}`;
    let el = this._embedCache?.key === cacheKey ? this._embedCache.el : null;
    if (!el) {
     const tag = tool === 'mindmap' ? 'emergens-mindmap' : tool === 'whiteboard' ? 'emergens-whiteboard' : tool === 'ark' ? 'emergens-ark' : 'emergens-pulse';
     el = document.createElement(tag);
     el.setAttribute(tool === 'whiteboard' ? 'board' : 'room', slide.embedRoomId);
     el.setAttribute('server', this.server);
     el.setAttribute('mode', tool === 'ark' ? 'widget' : 'card');
     el.dataset.view = 'embedded';
     if (this.hasAttribute('in-studio')) el.setAttribute('in-studio', '1');
     if (tool === 'whiteboard') el.setAttribute('no-qr', '');
     if (this.getAttribute('ticket')) el.setAttribute('ticket', this.getAttribute('ticket'));
     if (this.getAttribute('admin-key')) el.setAttribute('admin-key', this.getAttribute('admin-key'));
     this._embedCache = {key: cacheKey, el};
    }
    el.setAttribute('name', this.me?.name || 'Deltagare');
    el.setAttribute('theme', theme);
    embedHost.append(el);
   }
   if (this.canInteractiveEdit && !this.presenting) {
    const pill = document.createElement('div');
    pill.className = 'deck-embed-pill';
    pill.innerHTML = `<button type="button" class="deck-btn sm" data-embed-switch="${esc(slide.id)}" title="Byt inbäddat rum">Byt rum</button><button type="button" class="deck-btn sm" data-embed-open="${esc(slide.embedRoomId)}" title="Öppna i eget fönster">Öppna ↗</button>`;
    embedHost.append(pill);
    if (this._embedPickerSlideId === slide.id) {
     const overlayHost = document.createElement('div');
     overlayHost.className = 'deck-embed-overlay-wrap';
     overlayHost.innerHTML = this.renderEmbedPickerHtml(slide, {isOverlay: true});
     embedHost.append(overlayHost);
    }
    this.bindEmbedPickerEvents(embedHost, slide);
   }
   embedHost.addEventListener('pointerenter', () => {
    const focused = /** @type {HTMLElement | null} */ (this.root.activeElement);
    if (focused?.dataset?.inlineField) focused.blur();
   });
   embedHost.addEventListener('pointerdown', e => {
    e.stopPropagation();
    const focused = /** @type {HTMLElement | null} */ (this.root.activeElement);
    if (focused?.dataset?.inlineField) focused.blur();
   });
  } else if (embedHost) {
   this._embedCache = null;
   if (this.canInteractiveEdit && !this.presenting && slide) {
    this.ensureGraphCatalog();
    embedHost.innerHTML = this.renderEmbedPickerHtml(slide, {isOverlay: false});
    this.bindEmbedPickerEvents(embedHost, slide);
   } else {
    embedHost.innerHTML = `<div class="deck-embed-empty">Inget inbäddat rum valt ännu.</div>`;
   }
  } else {
   this._embedCache = null;
  }
 }

 wireEvents(slide, revealTotal) {
  wireDeckTopbarAndThumbEvents(this, slide, revealTotal);
  const {startGroupBlockInteraction} = wireDeckDragAndLassoEvents(this, slide);
  wireDeckInlineAndBlockEvents(this, slide, {startGroupBlockInteraction});
  wireMasterStageItems(this);
  wireSlideBackAndDataEvents(this, slide);
  wireDeckModalEvents(this, slide);
 }

 async applySuggestedEdit(review) {
  return applyDeckSuggestedEdit(this, review);
 }
}

defineCustomElementOnce('emergens-deck', EmergensDeck);
