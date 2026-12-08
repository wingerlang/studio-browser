// Webbkomponent <emergens-notes>: Concept | Notes (Google Keep-snabbkort + OneNote-anteckningsbok + Live Datakällor)

import {isFacilitateEditingLocked} from '../../core/facilitate.mjs';
import {evaluateLayerRule} from '../../core/layerSecurity.mjs';
import {createCrdtText} from '../../realtime/textCrdt.mjs';
import {bindConceptChipInteractions, convertTokenToPlainText, serializeRichEditable} from '../../suite/conceptChips.mjs';
import {clearActiveClipboardTool, markActiveClipboardTool} from '../../suite/clipboardHistory.mjs';
import {isEventInsideSuiteModal} from '../../suite/commandPalette.mjs';
import {COMMAND_COLLECT_EVENT} from '../../suite/commands.mjs';
import {transferItemsToTargetOps} from '../../suite/convert.mjs';
import {openContextMenu} from '../../suite/contextMenu.mjs';
import {createDocumentBarController} from '../../suite/docBar.mjs';
import {createToolFacilitateHooks} from '../../suite/docBarFacilitate.mjs';
import {syncIdleFooter} from '../../suite/docStats.mjs';
import {attachPointerMotionGuard} from '../../suite/hoverIntent.mjs';
import {bindItemMetaBarDelegation} from '../../suite/itemMetaBar.mjs';
import {attachLiveTokenTicker} from '../../suite/liveTokens.mjs';
import {canVoteInLiveWidgets} from '../../suite/liveWidgets.mjs';
import {attachSelectionReviewToolbar} from '../../suite/reviewToolbar.mjs';
import {openShareQrModal, resolveShareInfo} from '../../suite/share.mjs';
import {openShortcutsModal} from '../../suite/shortcutsModal.mjs';
import {coalesceHostToast} from '../../suite/toastCoalescer.mjs';
import {attachToolStyles} from '../../suite/styleLoader.mjs';
import {attachUniversalTextFormatShortcuts} from '../../suite/textFormat.mjs';
import {bridgeAddonsToCommandPalette} from '../../suite/toolAddonHost.mjs';
import {
 applyStudioTheme,
 bindHistoryShortcuts,
 createHistoryStack,
 createSuiteSearchController,
 describeSaveState,
 escHtml,
 formatTimerMs,
 getStudioTheme,
 normalizeStudioThemeId,
 openMagicFinder,
 SUITE_PALETTE,
 suiteName,
 toolFullName
} from '../../suite/tokens.mjs';
import {ConceptToolElement, defineCustomElementOnce} from '../../suite/toolElementBase.mjs';
import {mountEmbeddedToolSurface} from '../../suite/workspaceEmbedBridge.mjs';
import {applyNotesOp, canEditNotes} from '../model.mjs';
import {registerNotesAddons} from './notesAddons.mjs';
import {
 copyNotesObject,
 handleNotesCommandCollect,
 handleNotesCopyEvent,
 handleNotesPasteEvent,
 openNotesClipboardHistory,
 pageToTransferItems
} from './clipboardController.mjs';
import {handleNotesRemoteCrdt, patchNotesBlockDomNode, patchNotesDomFromDoc, renderNotesBlockPresence} from './domPatchController.mjs';
import {bindNotesBlockLiveAndListEvents, bindNotesListAndBlockActions} from './eventsListsAndMedia.mjs';
import {bindNotesNavAndModalEvents} from './eventsNavAndModals.mjs';
import {bindNotesEditableBlocks, bindNotesTablesAndSendEvents} from './eventsTablesAndEditor.mjs';
import {
 ensureNotesGraphCatalog,
 getNotesRoomContextValue,
 getNotesRoomTimerValue,
 handleNotesWidgetAction,
 insertLiveTableFromCatalogItem,
 onNotesLiveSourceUpdated,
 openLiveSourceForBlock,
 refreshNotesDataSource,
 renderRichNotesHtmlForElement,
 resolveNotesGraphTokensAsync,
 syncLiveTableBlock,
 unlinkLiveBlock,
 updateNotesOnlineChips,
 uploadNotesWorkspaceImage
} from './graphWidgetController.mjs';
import {applyNotesSearchState, bindNotesBulkWrap, buildNotesBulkBarHtml, getNotesSearchPeople, handleNotesKeyDown} from './keyboardController.mjs';
import {renderNotesBlockHtml} from './renderBlocks.mjs';
import {renderNotesShellHtml} from './renderViews.mjs';
import {attachLivingProseController} from './livingProse.mjs';
import {createKeyedThrottle} from './sync.mjs';
import {connectNotesRealtime, revertNotesListBlockToParagraph, sendNotesOp} from './syncController.mjs';

export {pageToTransferItems};
const safeCell = v => (v === null || v === undefined ? '' : String(v));

export class EmergensNotes extends ConceptToolElement {
 constructor() {
  super({shadowMode: 'open'});
  this.doc = null;
  this.me = null;
  this.rt = null;
  this.searchQuery = '';
  this.activeTag = '';
  this.activeKeepSectionId = '';
  this.editingSectionId = null;
  this.localTheme = null;
  this.themePopOpen = false;
  this.quickColor = SUITE_PALETTE[0].hex;
  this.modalKind = null;
  this.reportTab = 'html';
  this.slashBlockId = null;
  this._tablePickerBlockId = null;
  this.dragBlockId = null;
  this.pendingTransfer = null;
  /** @type {'saved' | 'dirty' | 'saving'} */
  this.saveState = 'saved';
  /** @type {Record<string, unknown> | null} */
  this.docAccess = null;
  this.docBar = null;
  this.docBarEl = null;
  this.timerInterval = null;
  this.toastMsg = '';
  this.toastTimer = null;
  this.selectedIds = new Set();
  this.selectedBlockIds = new Set();
  this._searchCtrl = null;
  this._searchCursor = 0;
  this.remotePeers = new Map();
  this._presenceClearTimer = null;
  this._lastPresenceSig = '';
  this._crdtMap = new Map();
  this.graphResolved = new Map();
  this._graphPending = new Set();
  this._graphCatalog = null;
  this._unbindChips = null;
  this._liveTicker = null;
  this._detachQuickPicker = null;
  this._detachReviewToolbar = null;
  this._livingProse = attachLivingProseController(this);
  this.quickImages = [];
  this._lastCopyRecord = null;
  this._liveUpdatedBlockIds = new Set();
  this._embedSurfaceHandles = [];
  this._livePulseTimer = null;
  this._lastAutoConverted = null;
  this._suppressedAutoListBlocks = new Set();
  this._onFocusIn = () => markActiveClipboardTool(this);
  this._onPointerDownMark = () => markActiveClipboardTool(this);
  this.textSync = createKeyedThrottle({delayMs: 50, onSend: (_key, op) => this.rt?.op?.(op)});
  this._onKeyDown = e => handleNotesKeyDown(this, e);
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

 connectedCallback() {
  const signal = this.createLifecycleAbortSignal();
  if (!this._initialized) {
   this._initialized = true;
   this.docBarEl = document.createElement('div');
   this.docBarEl.className = 'suite-docbar';
   this.shell = document.createElement('div');
   this.shell.className = 'notes has-docbar is-loading';
   this.shell.tabIndex = -1;
   this.root.append(this.docBarEl, this.shell);
   attachToolStyles(this.root, {
    hrefs: [new URL('../../suite/suite.css', import.meta.url).href, new URL('./notes.css', import.meta.url).href],
    hostCss: ':host{min-height:520px;background:var(--bg,#0b1020);color:var(--ink,#f8fafc)}',
    revealEl: this.shell
   });
   this.history = createHistoryStack(50);
   this.saveState = 'saved';
   this.ensureLiveRegion();
   this._searchCtrl = createSuiteSearchController({
    mountEl: this.root,
    placeholder: 'Sök kort, block, checklistor, tabeller…',
    types: [
     {id: 'all', label: 'Alla'},
     {id: 'paragraph', label: 'Text'},
     {id: 'table', label: 'Tabell'},
     {id: 'checklist', label: 'Checklista'},
     {id: 'bullets', label: 'Punktlista'},
     {id: 'heading', label: 'Rubrik'}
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

  this.docBar = createDocumentBarController({
   mountEl: this.docBarEl,
   popoverHostEl: this.root,
   tool: 'notes',
   getRoomId: () => this.roomId,
   getServer: () => this.server,
   getAdminKey: () => this.getAttribute('admin-key') || localStorage.getItem(`emergens.board.admin.${this.roomId}`) || '',
   getTicket: () => this.getAttribute('ticket') || '',
   getTitle: () => this.doc?.title || 'Concept | Notes',
   getAccess: () => this.docAccess,
   getSaveState: () => this.saveState || 'saved',
   getShareUrl: () => this.getAttribute('share-url') || '',
   isAdmin: () => Boolean(this.isAdmin),
   onRename: title => {
    if (title && title !== this.doc?.title) this.sendOp({type: 'note:setTitle', title});
   },
   onExport: () => {
    this.modalKind = 'report';
    this.render();
   },
   onAccessChanged: access => {
    this.docAccess = /** @type {Record<string, unknown> | null} */ (access);
    this.docBar?.sync();
   },
   onToast: msg => this.showToast(msg),
   ...createToolFacilitateHooks({
    getDoc: () => this.doc,
    setDocFacilitate: nextFac => {
     if (this.doc) this.doc = {...this.doc, facilitate: nextFac};
    },
    canControl: () => Boolean(this.isAdmin),
    getContext: () => ({pageCount: Object.keys(this.doc?.pages || {}).length}),
    onLockEditing: locked => {
     if (this.doc) this.sendOp({type: 'note:setPermissions', editMode: locked ? 'admin' : 'collab'});
    },
    onSyncTimer: timer => {
     if (!this.doc) return;
     const nextTimer = timer?.running && timer.endsAt ? {endsAt: timer.endsAt, durationMs: timer.durationMs || 0, label: timer.label || ''} : null;
     this.sendOp({type: 'note:setTimer', timer: nextTimer});
    },
    onPingMention: action => {
     this.dispatchEvent(
      new CustomEvent('concept-chat-ping', {
       bubbles: true,
       composed: true,
       detail: {target: action.targetId || '@alla', message: action.message || '', sourceLabel: 'Notes'}
      })
     );
     this.showToast(`📣 ${action.targetId || '@alla'}`);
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
  this.trackCleanup(bindHistoryShortcuts(this.shell, {onUndo: () => this.undo(), onRedo: () => this.redo(), onSave: () => this.saveNow()}));

  const unbindChips = bindConceptChipInteractions(this.root, {
   getCatalog: () => this._graphCatalog,
   canEdit: chipEl => {
    if (!this.doc) return false;
    const hostEl = /** @type {HTMLElement | null} */ (chipEl?.closest?.('[data-page-id], .n-card'));
    const pageId = hostEl?.dataset?.pageId || hostEl?.dataset?.cardId || this.doc?.activePageId;
    return Boolean(canEditNotes(this.doc, this.me, pageId ? this.doc?.pages?.[pageId] : null));
   },
   allowPollVote: () => canVoteInLiveWidgets(this.doc, this.me),
   getWidgetState: id => this.getWidgetStateValue(id),
   getRoomTimer: id => this.getRoomTimerValue(id),
   getRoomContext: () => this.getRoomContextValue(),
   onWidgetAction: act => {
    const hostEl = /** @type {HTMLElement | null} */ (act?.chipEl?.closest?.('[data-page-id], .n-card'));
    const pageId = act?.pageId || hostEl?.dataset?.pageId || hostEl?.dataset?.cardId || this.doc?.activePageId || null;
    return this.handleWidgetAction({...act, ...(pageId ? {pageId} : {})});
   },
   onNavigateRoom: roomUuid => {
    const ev = new CustomEvent('concept-open-room', {bubbles: true, composed: true, cancelable: true, detail: {roomUuid}});
    if (this.dispatchEvent(ev) && typeof globalThis.location?.assign === 'function') {
     globalThis.location.assign(`/c/r/${encodeURIComponent(roomUuid)}`);
    }
   },
   onOpenView: view => this.dispatchEvent(new CustomEvent('concept-open-view', {bubbles: true, composed: true, detail: {view}})),
   onPingPerson: payload => {
    const page = this.doc?.pages?.[this.doc?.activePageId];
    this.dispatchEvent(
     new CustomEvent('concept-chat-ping', {
      bubbles: true,
      composed: true,
      detail: {...payload, sourceLabel: `Notes · ${page?.title || this.doc?.title || 'Anteckningar'}`, quote: ''}
     })
    );
   },
   onConvertToText: ({parentEditable, chipEl, raw, plain, occurrence}) => {
    this.applyChipTokenEdit({parentEditable, chipEl, oldRaw: raw, nextValue: plain, occurrence});
   },
   onUpdateToken: ({parentEditable, chipEl, oldRaw, newRaw, occurrence}) => {
    if (!oldRaw || oldRaw === newRaw) return;
    if (parentEditable && this.root?.activeElement === parentEditable) return;
    this.applyChipTokenEdit({parentEditable, chipEl, oldRaw, nextValue: newRaw, occurrence});
   }
  });
  this._unbindChips = unbindChips;
  this.trackCleanup(() => {
   unbindChips?.();
   this._unbindChips = null;
  });

  const detachReview = attachSelectionReviewToolbar(this.root, {
   tool: 'notes',
   hostEl: this,
   getRoomId: () => this.roomId,
   getTargetForSelection: sel => {
    const blkEl = /** @type {HTMLElement | null} */ (sel.anchorEl?.closest?.('[data-blk-id], [data-ce-blk]'));
    if (!blkEl) return null;
    const pageId = blkEl.dataset.pageId || this.doc?.activePageId;
    const blockId = blkEl.dataset.blkId || blkEl.dataset.ceBlk;
    const page = pageId ? this.doc?.pages?.[pageId] : null;
    const blk = page?.blocks?.find(b => b.id === blockId);
    if (!page || !blk) return null;
    return {
     targetType: 'notes_block',
     targetId: `${pageId}:${blockId}`,
     anchorLabel: `Notes · ${page.title || 'Anteckning'}`,
     authorName: blk.updatedByName || blk.authorName || page.authorName || null,
     authorId: blk.updatedById || blk.authorId || page.authorId || null,
     currentUserName: this.me?.name || null,
     currentUserId: this.me?.id || null
    };
   }
  });
  this._detachReviewToolbar = detachReview;
  this.trackCleanup(() => {
   detachReview?.();
   this._detachReviewToolbar = null;
  });

  this.trackCleanup(
   bindItemMetaBarDelegation(this.root, {
    getPopoverHost: () => this.root,
    getActorId: () => this.me?.id || 'local',
    getActorRole: () => this.me?.role || 'member',
    canEdit: targetId => {
     const [pid] = String(targetId || '').split('::');
     const page = pid ? this.doc?.pages?.[pid] : null;
     return Boolean(canEditNotes(this.doc, this.me, page));
    },
    isReadOnly: () => Boolean(this.doc?.closedAt && !this.isAdmin),
    getMeta: targetId => {
     const [pid, bid] = String(targetId || '').split('::');
     const page = pid ? this.doc?.pages?.[pid] : null;
     if (!page) return null;
     return bid ? page.blocks?.find(b => b.id === bid)?.meta || null : page.meta || null;
    },
    onOp: op => {
     const [pid, bid] = String(op.targetId || '').split('::');
     if (!pid) return null;
     this.sendOp({...op, pageId: pid, ...(bid ? {blockId: bid} : {})});
     const page = this.doc?.pages?.[pid];
     return bid ? page?.blocks?.find(b => b.id === bid)?.meta || null : page?.meta || null;
    }
   })
  );

  this.shell.addEventListener('focusin', e => this.handleEditorFocusIn(e.target), {signal});
  this.shell.addEventListener('focusout', () => this.schedulePresenceClear(), {signal});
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
  this.shell.addEventListener('pointerdown', this._onPointerDownMark, {signal});
  globalThis.addEventListener('copy', e => this.handleCopyEvent(e), {capture: true, signal});
  globalThis.addEventListener('paste', e => this.handlePasteEvent(e), {capture: true, signal});
  globalThis.addEventListener('keydown', this._onKeyDown, {capture: true, signal});
  this.trackCleanup(attachUniversalTextFormatShortcuts(this.root, {shouldIgnore: isEventInsideSuiteModal}));
  this.trackCleanup(attachPointerMotionGuard(this.shell));

  this.timerInterval = setInterval(() => this.updateTimerChip(), 1000);
  this.trackCleanup(() => {
   clearInterval(this.timerInterval);
   this.timerInterval = null;
  });
  this.trackCleanup(registerNotesAddons());
  this.trackCleanup(
   bridgeAddonsToCommandPalette(this, () => ({
    tool: 'notes',
    documentId: this.roomId || null,
    canEdit: Boolean(canEditNotes(this.doc, this.me, this.doc?.pages?.[this.doc?.activePageId])),
    audienceView: Boolean(this.doc?.audienceView),
    capabilities: this.isAdmin ? ['facilitate'] : [],
    doc: this.doc,
    dispatchOp: op => this.sendOp(op),
    toast: msg => this.showToast(msg),
    extra: {pageId: this.doc?.activePageId}
   }))
  );
  this.trackCleanup(() => {
   for (const h of this._embedSurfaceHandles || []) h.destroy?.();
   this._embedSurfaceHandles = [];
  });
  if (this.roomId && !this.rt) this.connect();
 }

 disconnectedCallback() {
  clearActiveClipboardTool(this);
  this.runLifecycleCleanups();
  clearTimeout(this.toastTimer);
  clearTimeout(this._livePulseTimer);
  this._livePulseTimer = null;
  clearTimeout(this._presenceClearTimer);
  this._presenceClearTimer = null;
  this._liveTicker?.disconnect?.();
  this._liveTicker = null;
  this._detachQuickPicker?.();
  this._detachQuickPicker = null;
  this.flushTextOps();
  this.textSync.clear();
  this.sendFocusPresence(null, null, null);
  void this.rt?.flushNow?.();
  this.rt?.close?.();
  this.rt = null;
 }

 applyChipTokenEdit({parentEditable, chipEl, oldRaw, nextValue, occurrence = 0}) {
  if (parentEditable?.dataset?.ceBlk) {
   const pageId = parentEditable.dataset.pageId;
   const blockId = parentEditable.dataset.ceBlk;
   const page = pageId ? this.doc?.pages?.[pageId] : null;
   if (page && canEditNotes(this.doc, this.me, page)) {
    this.sendOp({type: 'block:update', pageId, blockId, text: serializeRichEditable(parentEditable)});
   }
   return;
  }
  const chkInp = chipEl?.closest?.('.n-card-chk')?.querySelector?.('[data-chk-id]');
  if (chkInp) {
   const {chkPage: pageId, chkBlock: blockId, chkId: itemId} = chkInp.dataset;
   const page = pageId ? this.doc?.pages?.[pageId] : null;
   const item = page?.blocks?.find(b => b.id === blockId)?.items?.find(it => it.id === itemId);
   if (page && item && canEditNotes(this.doc, this.me, page)) {
    const nextText = convertTokenToPlainText(item.text, oldRaw, nextValue, occurrence);
    if (nextText !== item.text) {
     this.sendOp({type: 'block:updateCheckItem', pageId, blockId, itemId, text: nextText});
     this.render();
    }
   }
   return;
  }
  const hostBlock = chipEl?.closest?.('[data-blk-id]');
  if (hostBlock) {
   const pageId = hostBlock.dataset.pageId || chipEl?.closest?.('.n-card[data-card-id]')?.dataset?.cardId || this.doc?.activePageId;
   const blockId = hostBlock.dataset.blkId;
   const page = pageId ? this.doc?.pages?.[pageId] : null;
   const blk = page?.blocks?.find(b => b.id === blockId);
   if (page && blk && canEditNotes(this.doc, this.me, page)) {
    const nextText = convertTokenToPlainText(blk.text, oldRaw, nextValue, occurrence);
    if (nextText !== blk.text) {
     this.sendOp({type: 'block:update', pageId, blockId, text: nextText});
     this.render();
    }
   }
   return;
  }
  const cardEl = chipEl?.closest?.('.n-card[data-card-id]');
  if (cardEl) {
   const pageId = cardEl.dataset.cardId;
   const page = pageId ? this.doc?.pages?.[pageId] : null;
   if (!page || !canEditNotes(this.doc, this.me, page)) return;
   for (const blk of page.blocks || []) {
    if (typeof blk.text === 'string' && blk.text.includes(oldRaw)) {
     const nextText = convertTokenToPlainText(blk.text, oldRaw, nextValue, occurrence);
     if (nextText !== blk.text) {
      this.sendOp({type: 'block:update', pageId, blockId: blk.id, text: nextText});
      this.render();
     }
     return;
    }
   }
  }
 }

 openSearch() {
  this._searchCtrl?.open();
 }
 openFinder() {
  if (!this.root || !this.doc) return;
  openMagicFinder({
   mountEl: this.root,
   targetTool: 'notes',
   apiBase: this.apiBase,
   getSourceDocs: () => {
    const docs = [{tool: 'notes', roomId: this.roomId, title: this.doc.title, doc: this.doc}];
    this.dispatchEvent(new CustomEvent('studio-query-sources', {bubbles: true, composed: true, detail: {docs}}));
    return docs;
   },
   onInsert: async (prepared, mode) => {
    const ops = transferItemsToTargetOps('notes', prepared, {targetDoc: this.doc, targetPageId: this.doc?.activePageId || null, liveLink: mode === 'live'});
    for (const op of ops) this.sendOp(op);
   }
  });
 }
 copyNotesObject(opts) {
  return copyNotesObject(this, opts);
 }
 handleCopyEvent(e) {
  return handleNotesCopyEvent(this, e);
 }
 handlePasteEvent(e) {
  return handleNotesPasteEvent(this, e);
 }
 openClipboardHistory() {
  return openNotesClipboardHistory(this);
 }
 openShortcutsModal() {
  return this.root ? openShortcutsModal(this.root, {tool: 'notes'}) : null;
 }
 handleCommandCollect(e) {
  return handleNotesCommandCollect(this, e, pageToTransferItems);
 }
 getSearchPeople() {
  return getNotesSearchPeople(this);
 }
 applySearchState() {
  return applyNotesSearchState(this);
 }
 focusSearchMatch(idx) {
  this._searchCursor = idx;
  this.applySearchState();
  this.shell?.querySelector('[data-search-current="true"]')?.scrollIntoView?.({behavior: 'smooth', block: 'center'});
 }

 attributeChangedCallback(name, oldVal, newVal) {
  if (name === 'room' && oldVal !== newVal && this.isConnected) this.connect();
  if (name === 'theme' && oldVal !== newVal) {
   this.localTheme = newVal === null ? null : normalizeStudioThemeId(newVal);
   const resolved = this.activeThemeId();
   applyStudioTheme([this, this.shell, this.docBarEl], resolved);
  }
  if ((name === 'theme' || name === 'surface') && this.doc) this.render();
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
  if (this.shell) applyStudioTheme(this.shell, normalized);
  if (this.docBarEl) applyStudioTheme(this.docBarEl, normalized);
  this.dispatchEvent(new CustomEvent('studio-theme-change', {bubbles: true, composed: true, detail: {theme: normalized}}));
  if (this.isAdmin && this.doc) this.sendOp({type: 'note:setTheme', theme: normalized});
  this.render();
 }

 connect() {
  return connectNotesRealtime(this);
 }
 ensureBlockCrdt(pageId, blockId, fallbackText = '') {
  const key = `${pageId}:${blockId}`;
  let crdt = this._crdtMap.get(key);
  if (!crdt) {
   const clientId = this.me?.id || `n_${Math.random().toString(36).slice(2, 7)}`;
   crdt = createCrdtText({clientId, initialText: fallbackText});
   this._crdtMap.set(key, crdt);
  }
  return crdt;
 }
 handleRemoteCrdt(msg) {
  return handleNotesRemoteCrdt(this, msg);
 }
 _setNodeHtml(node, html) {
  if (node) node.innerHTML = html;
 }
 _parseElementHtml(html) {
  const wrap = document.createElement('div');
  wrap.innerHTML = html;
  return wrap.firstElementChild;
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
  return ensureNotesGraphCatalog(this, force);
 }
 resolveGraphTokensAsync(tokens = []) {
  return resolveNotesGraphTokensAsync(this, tokens);
 }
 getWidgetStateValue(id) {
  return (id && this.doc?.liveWidgets?.[id]) || null;
 }
 getRoomTimerValue(id) {
  return getNotesRoomTimerValue(this, id);
 }
 getRoomContextValue() {
  return getNotesRoomContextValue(this);
 }
 updateOnlineChips() {
  return updateNotesOnlineChips(this);
 }
 handleWidgetAction(act) {
  return handleNotesWidgetAction(this, act);
 }
 renderRichNotesHtml(raw) {
  return renderRichNotesHtmlForElement(this, raw);
 }
 uploadWorkspaceImage(file) {
  return uploadNotesWorkspaceImage(this, file);
 }
 onLiveSourceUpdated() {
  return onNotesLiveSourceUpdated(this);
 }
 syncLiveTableBlock(pageId, blockId, opts) {
  return syncLiveTableBlock(this, pageId, blockId, opts);
 }
 insertLiveTableFromCatalogItem(pageId, blockId, item, opts) {
  return insertLiveTableFromCatalogItem(this, pageId, blockId, item, opts);
 }
 openLiveSourceForBlock(pageId, blockId) {
  return openLiveSourceForBlock(this, pageId, blockId);
 }
 unlinkLiveBlock(pageId, blockId) {
  return unlinkLiveBlock(this, pageId, blockId);
 }
 refreshDataSource(pageId, block) {
  return refreshNotesDataSource(this, pageId, block);
 }

 updateSaveUi() {
  this.docBar?.sync();
  this.syncHistoryButtons();
  if (this.doc) syncIdleFooter(this.shell, this, 'notes');
  const btn = /** @type {HTMLElement | null} */ (this.shell?.querySelector('[data-action="save"]'));
  if (!btn) return;
  const ui = describeSaveState(this.saveState);
  btn.dataset.saveState = this.saveState || 'saved';
  btn.title = ui.title;
  const span = btn.querySelector('span');
  if (span) span.textContent = ui.label;
 }

 syncHistoryButtons() {
  if (!this.shell) return;
  const syncBtn = (sel, enabled) => {
   const btn = /** @type {HTMLButtonElement | null} */ (this.shell.querySelector(sel));
   if (!btn) return;
   btn.disabled = !enabled;
   if (enabled) {
    btn.removeAttribute?.('disabled');
    btn.removeAttribute?.('aria-disabled');
   } else {
    btn.setAttribute?.('disabled', '');
    btn.setAttribute?.('aria-disabled', 'true');
   }
  };
  syncBtn('[data-action="undo"]', Boolean(this.history?.canUndo?.()));
  syncBtn('[data-action="redo"]', Boolean(this.history?.canRedo?.()));
 }

 async saveNow() {
  this.flushTextOps();
  if (!this.rt) return false;
  if (typeof this.rt.flushNow === 'function') {
   this.saveState = 'saving';
   this.updateSaveUi();
   try {
    await this.rt.flushNow();
    this.saveState = 'saved';
    this.updateSaveUi();
    this.showToast('Sparat!');
    return true;
   } catch {
    this.saveState = 'dirty';
    this.updateSaveUi();
    this.showToast('Kunde inte spara just nu.');
    return false;
   }
  }
  this.saveState = 'saved';
  this.updateSaveUi();
  this.showToast('Sparat!');
  return true;
 }

 emitSourceUpdated() {
  if (!this.doc || !this.roomId) return;
  this.dispatchEvent(
   new CustomEvent('studio-source-updated', {
    bubbles: true,
    composed: true,
    detail: {tool: 'notes', roomId: this.roomId, sourceTool: 'notes', sourceRoomId: this.roomId, doc: this.doc}
   })
  );
 }

 createQuickNewPage() {
  this.flushTextOps();
  const sectionId = (this.doc?.viewMode || 'keep') === 'keep' && this.activeKeepSectionId ? this.activeKeepSectionId : this.doc?.activeSectionId;
  const id = `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
  this.sendOp({type: 'page:add', id, title: 'Ny anteckning', color: this.quickColor, sectionId});
  this.showToast('Ny anteckning skapad ✓');
  requestAnimationFrame(() => {
   if (this.doc?.viewMode === 'notebook') {
    const titleInp = /** @type {HTMLInputElement | null} */ (this.root.querySelector('[data-page-title]'));
    titleInp?.focus();
    titleInp?.select();
   } else {
    /** @type {HTMLElement | null} */ (this.root.querySelector('[data-quick-form] [data-quick-body]'))?.focus();
   }
  });
 }

 scheduleTextOp(key, op) {
  const next = applyNotesOp(this.doc, op, this.me || {id: 'local', name: 'Jag', role: 'admin'});
  if (next !== this.doc) this.doc = next;
  this.emitSourceUpdated();
  this.textSync.schedule(key, op);
 }
 flushTextOps(key = null) {
  this.textSync.flush(key);
 }
 isEditingFocusedElement() {
  const active = /** @type {HTMLElement | null} */ (this.root.activeElement);
  return Boolean(active && (active.isContentEditable || active.tagName === 'INPUT' || active.tagName === 'TEXTAREA'));
 }
 handleEditorFocusIn(target) {
  clearTimeout(this._presenceClearTimer);
  this._presenceClearTimer = null;
  const el = target instanceof HTMLElement ? target : null;
  if (!el) return;
  const blk = /** @type {HTMLElement | null} */ (el.closest?.('[data-blk-id]'));
  const titleEl = el.matches?.('[data-page-title]') ? el : null;
  const focusBlockId = blk?.dataset?.blkId || null;
  const focusPageId = blk?.dataset?.pageId || titleEl?.dataset?.pageTitle || this.doc?.activePageId || null;
  if (!focusBlockId && !focusPageId) return;
  const selStart = el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement ? el.selectionStart : null;
  this.sendFocusPresence(focusPageId, focusBlockId, typeof selStart === 'number' ? selStart : null);
 }
 schedulePresenceClear() {
  clearTimeout(this._presenceClearTimer);
  this._presenceClearTimer = setTimeout(() => {
   this._presenceClearTimer = null;
   if (!this.isEditingFocusedElement()) this.sendFocusPresence(null, null, null);
  }, 40);
 }
 sendFocusPresence(focusPageId, focusBlockId, selectionStart = null) {
  const sig = `${focusPageId || ''}|${focusBlockId || ''}|${selectionStart ?? ''}`;
  if (sig === this._lastPresenceSig) return;
  this._lastPresenceSig = sig;
  this.rt?.presence?.({focusPageId: focusPageId || null, focusBlockId: focusBlockId || null, selectionStart});
 }

 renderBlockPresence() {
  return renderNotesBlockPresence(this);
 }
 patchDomFromDoc(prevDoc, nextDoc) {
  patchNotesDomFromDoc(this, prevDoc, nextDoc);
  this._livingProse?.syncDom?.(this.shell);
 }
 patchBlockDomNode(blkEl, pageId, blk, editable, focused, escSel) {
  return patchNotesBlockDomNode(this, blkEl, pageId, blk, editable, focused, escSel);
 }

 async undo() {
  if (!this.history?.canUndo()) return false;
  const ok = await this.history.undo();
  this.syncHistoryButtons();
  if (ok) this.showToast('Ångrade senaste ändringen.');
  return ok;
 }
 async redo() {
  if (!this.history?.canRedo()) return false;
  const ok = await this.history.redo();
  this.syncHistoryButtons();
  if (ok) this.showToast('Gjorde om ändringen.');
  return ok;
 }
 sendOp(op, opts) {
  return sendNotesOp(this, op, opts);
 }

 showToast(msg) {
  const coalesced = coalesceHostToast(this, msg);
  this.toastMsg = coalesced.text;
  this.announceLive(coalesced.text);
  clearTimeout(this.toastTimer);
  const existing = /** @type {HTMLElement | null} */ (this.shell?.querySelector('.n-toast'));
  if (existing) {
   existing.textContent = coalesced.text;
   existing.hidden = false;
  } else if (this.shell) {
   const node = document.createElement('div');
   node.className = 'n-toast';
   node.textContent = coalesced.text;
   this.shell.append(node);
  }
  this.toastTimer = setTimeout(() => {
   this.toastMsg = '';
   this.shell?.querySelector('.n-toast')?.remove();
  }, 2600);
 }

 emitTransfer(targetTool, payloadItems, mode = 'copy') {
  const detail = {
   targetTool,
   sourceTool: 'notes',
   sourceRoomId: this.roomId,
   sourceTitle: this.doc?.title || 'Notes',
   mode,
   items: payloadItems.map(it => ({...it, sourceTool: 'notes', sourceRoomId: this.roomId}))
  };
  const ev = new CustomEvent('studio-transfer', {bubbles: true, composed: true, cancelable: true, detail});
  this.dispatchEvent(ev);
  if (ev.defaultPrevented) {
   this.showToast(`Skickat till ${toolFullName(targetTool)}!`);
   return;
  }
  this.pendingTransfer = detail;
  this.modalKind = 'send-target';
  this.render();
 }

 openNotesQrModal() {
  const {joinUrl, code} = resolveShareInfo({
   roomId: this.roomId,
   tool: 'notes',
   server: this.server,
   shareUrl: this.getAttribute('share-url') || '',
   code: this.getAttribute('room-code') || ''
  });
  openShareQrModal(this.shell || this.root, {
   title: `Dela & QR · ${toolFullName('notes')}`,
   joinUrl,
   code,
   extraHtml: '<p style="margin:0 0 8px;color:var(--muted);font-size:12.5px">Skanna QR-koden eller skicka länken för att samarbeta i anteckningarna.</p>',
   onCopied: () => this.showToast('Länk kopierad!')
  });
 }

 openSendContextMenu(x, y, {page, block = null}) {
  if (!page) return;
  const itemsPayload = block ? pageToTransferItems({...page, blocks: [block]}, this.roomId) : pageToTransferItems(page, this.roomId);
  const titleLabel = block ? `Block i ”${page.title || 'Anteckning'}”` : page.title || 'Anteckning';
  const liveItems = block?.liveRef
   ? [
      {header: '⚡ Live-länk'},
      {label: '⚡ Öppna live-källa', onSelect: () => this.openLiveSourceForBlock(page.id, block.id)},
      {label: '🔓 Koppla loss live-länk (gör statisk)', onSelect: () => this.unlinkLiveBlock(page.id, block.id)},
      {divider: true}
     ]
   : [];
  openContextMenu(this.root, {
   x,
   y,
   title: `Skicka: ${titleLabel}`,
   items: [
    ...liveItems,
    {header: `Skicka till ${suiteName()}-flik`},
    {label: 'Ark (kopia)', onSelect: () => this.emitTransfer('ark', itemsPayload, 'copy')},
    {label: 'Ark (live-länk)', hint: 'live', onSelect: () => this.emitTransfer('ark', itemsPayload, 'live')},
    {label: 'Board (kopia)', onSelect: () => this.emitTransfer('whiteboard', itemsPayload, 'copy')},
    {label: 'Board (live-länk)', hint: 'live', onSelect: () => this.emitTransfer('whiteboard', itemsPayload, 'live')},
    {label: 'Mindmap (kopia)', onSelect: () => this.emitTransfer('mindmap', itemsPayload, 'copy')},
    {label: 'Mindmap (live-länk)', hint: 'live', onSelect: () => this.emitTransfer('mindmap', itemsPayload, 'live')},
    {label: 'Deck (slides)', onSelect: () => this.emitTransfer('deck', itemsPayload, 'copy')},
    {label: 'Deck (live-länk)', hint: 'live', onSelect: () => this.emitTransfer('deck', itemsPayload, 'live')},
    {label: 'Pulse (ord)', onSelect: () => this.emitTransfer('pulse', itemsPayload, 'copy')}
   ]
  });
 }

 updateTimerChip() {
  const el = /** @type {HTMLElement | null} */ (this.root.querySelector('.n-timer-chip'));
  if (!el) return;
  const endsAt = this.doc?.timer?.endsAt;
  if (!endsAt || endsAt <= Date.now()) {
   el.style.display = 'none';
   return;
  }
  el.style.display = 'inline-flex';
  el.textContent = `⏱ ${formatTimerMs(endsAt - Date.now())}`;
 }

 renderBlock(pageId, b, editable) {
  return renderNotesBlockHtml(this, pageId, b, editable);
 }

 mountEmbeddedBlocks() {
  for (const h of this._embedSurfaceHandles || []) h.destroy?.();
  this._embedSurfaceHandles = [];
  if (!this.shell) return;
  const themeMode = getStudioTheme(this.activeThemeId()).mode === 'light' ? 'light' : 'dark';
  const mounts = this.shell.querySelectorAll('[data-embed-mount]');
  for (const mount of mounts) {
   const embTool = mount.getAttribute('data-embed-tool') || 'ark';
   const embRoom = mount.getAttribute('data-embed-room') || '';
   const embTitle = mount.getAttribute('data-embed-title') || '';
   const handle = mountEmbeddedToolSurface(/** @type {HTMLElement} */ (mount), {
    embeddedTool: embTool,
    hostTool: 'notes',
    documentId: embRoom,
    title: embTitle,
    hostDoc: this.doc,
    audienceView: Boolean(this.doc?.audienceView),
    canEdit: Boolean(canEditNotes(this.doc, this.me, this.doc?.pages?.[this.doc?.activePageId])),
    capabilities: this.isAdmin ? ['facilitate'] : [],
    themeMode,
    toast: msg => this.showToast(msg),
    dispatchOp: op => {
     this.dispatchEvent(new CustomEvent('studio-ark-op', {bubbles: true, composed: true, detail: {roomId: embRoom, tool: embTool, op}}));
     return true;
    },
    onOpenFull: id => this.dispatchEvent(new CustomEvent('concept-open-room', {bubbles: true, composed: true, detail: {roomUuid: id}}))
   });
   this._embedSurfaceHandles.push(handle);
  }
 }

 render() {
  if (!this.shell) return;
  if (!this.doc) {
   this.shell.innerHTML = `<div style="padding:32px;color:#94a3b8;font-size:14px">Ansluter till ${escHtml(toolFullName('notes'))}…</div>`;
   return;
  }
  const theme = this.activeThemeId();
  const themeDef = getStudioTheme(theme);
  const customSurface = this.getAttribute('surface') || this.doc.surface;
  const surface = customSurface || themeDef.surface || 'nebula';
  applyStudioTheme(this, theme);
  applyStudioTheme(this.shell, theme);
  if (this.docBarEl) applyStudioTheme(this.docBarEl, theme);
  this.docBar?.sync();
  this.shell.setAttribute('data-surface', surface);
  const viewMode = this.doc.viewMode || 'keep';
  const allPages = Object.values(this.doc.pages || {})
   .filter(p => !p.archived)
   .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  const allTags = [...new Set(allPages.flatMap(p => p.tags || []))].sort();
  const q = this.searchQuery.trim().toLowerCase();
  const filteredPages = allPages.filter(p => {
   if (this.activeTag && !(p.tags || []).includes(this.activeTag)) return false;
   if (!q) return true;
   if ((p.title || '').toLowerCase().includes(q)) return true;
   return (p.blocks || []).some(
    b =>
     safeCell(b.text).toLowerCase().includes(q) ||
     (b.items || []).some(i => safeCell(i.text).toLowerCase().includes(q)) ||
     (b.rows || []).some(r => r.some(c => safeCell(c).toLowerCase().includes(q)))
   );
  });

  this.shell.innerHTML = renderNotesShellHtml(this, {theme, surface, customSurface, viewMode, allPages, allTags, filteredPages});
  this.mountEmbeddedBlocks();
  this.bindEvents();
  this.renderBulkBar();
  this.applySearchState();
  this.renderBlockPresence();
  this._livingProse?.syncDom?.(this.shell);
  if (this._searchCtrl?.isOpen()) this._searchCtrl.refreshPeople();
  syncIdleFooter(this.shell, this, 'notes');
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

 bindEvents() {
  bindNotesNavAndModalEvents(this, this.root, pageToTransferItems);
  bindNotesListAndBlockActions(this, this.root, pageToTransferItems);
  bindNotesTablesAndSendEvents(this, this.root, pageToTransferItems);
  this.bindEventsForContainer(this.root);
  this.bindBlockLiveAndListEvents(this.root);
 }

 renderBulkBar() {
  const wrap = /** @type {HTMLElement | null} */ (this.shell?.querySelector('.n-bulk-wrap'));
  if (!wrap) return;
  const viewMode = this.doc?.viewMode || 'keep';
  const activeBlocks = this.doc?.pages?.[this.doc?.activePageId]?.blocks || [];
  const ids =
   viewMode === 'keep'
    ? [...this.selectedIds].filter(id => this.doc?.pages?.[id] && !this.doc.pages[id].archived)
    : [...this.selectedBlockIds].filter(id => activeBlocks.some(b => b.id === id));
  if (ids.length < 2) {
   wrap.hidden = true;
   wrap.replaceChildren();
   return;
  }
  wrap.hidden = false;
  wrap.innerHTML = buildNotesBulkBarHtml(this, ids, viewMode);
  bindNotesBulkWrap(this, wrap, ids, viewMode, pageToTransferItems);
 }

 getSuppressedTriggersForBlock(blockId) {
  const prefix = `${blockId}:`;
  const out = new Set();
  for (const key of this._suppressedAutoListBlocks || []) {
   if (key.startsWith(prefix)) out.add(key.slice(prefix.length));
  }
  return out;
 }
 clearSuppressedTriggersForBlock(blockId) {
  const prefix = `${blockId}:`;
  for (const key of [...(this._suppressedAutoListBlocks || [])]) {
   if (key.startsWith(prefix)) this._suppressedAutoListBlocks.delete(key);
  }
 }
 revertListBlockToParagraph(opts) {
  return revertNotesListBlockToParagraph(this, opts);
 }
 bindBlockLiveAndListEvents(container) {
  bindNotesBlockLiveAndListEvents(this, container);
 }
 bindEventsForContainer(container) {
  bindNotesEditableBlocks(this, container);
 }

 applySuggestedEdit(review) {
  if (
   !this.doc ||
   this.me?.role === 'viewer' ||
   (this.doc.closedAt && !this.isAdmin) ||
   (isFacilitateEditingLocked(this.doc) && !this.isAdmin) ||
   this.docAccess?.readOnly ||
   this.hasAttribute?.('readonly')
  ) {
   return false;
  }
  if (typeof review?.targetId !== 'string' || typeof review.suggestedText !== 'string') return false;
  const sep = review.targetId.indexOf(':');
  if (sep < 0) return false;
  const pageId = review.targetId.slice(0, sep);
  const blockId = review.targetId.slice(sep + 1);
  const page = this.doc.pages?.[pageId];
  const blk = page?.blocks?.find(b => b.id === blockId);
  if (!page || !blk || !canEditNotes(this.doc, this.me, page)) return false;
  if (page.locked || blk.locked || blk.redacted || blk.kind === 'redacted' || blk.liveRef?.readOnly) return false;
  if (blk.kind !== 'paragraph' && blk.kind !== 'heading') return false;
  const pRule = page.depthTier ? {...(page.security || {}), depthTier: page.depthTier} : page.security;
  const bRule = blk.depthTier ? {...(blk.security || {}), depthTier: blk.depthTier} : blk.security;
  const principalId = /** @type {{ principalId?: string; id?: string } | null | undefined} */ (this.me)?.principalId || this.me?.id || '';
  const layerCtx = {viewerPrincipalId: principalId};
  if ((pRule && !evaluateLayerRule(pRule, layerCtx)) || (bRule && !evaluateLayerRule(bRule, layerCtx))) return false;
  const current = safeCell(blk.text);
  const selTxt = safeCell(review.selectedText);
  const nextText = selTxt && current.includes(selTxt) ? current.replace(selTxt, review.suggestedText) : review.suggestedText;
  return Boolean(this.sendOp({type: 'block:update', pageId, blockId, text: nextText}));
 }
}

defineCustomElementOnce('emergens-notes', EmergensNotes);
