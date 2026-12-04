// Webbkomponent <emergens-notes>: Concept | Notes (Google Keep-snabbkort + OneNote-anteckningsbok + Live Datakällor)

import {connectRealtime} from '../../realtime/client.mjs';
import {createCrdtText} from '../../realtime/textCrdt.mjs';
import {getHostAdapter, resolveToolApiBase} from '../../suite/hostAdapter.mjs';
import {
 bindConceptChipInteractions,
 convertTokenToPlainText,
 PERSON_CHIP_VIEWS,
 PERSON_CHIP_VIEW_LABELS,
 renderRichConceptHtml,
 rewritePersonViewsInText,
 serializeRichEditable,
 syncLiveWidgetChipsInPlace,
 textHasPersonChips
} from '../../suite/conceptChips.mjs';
import {attachLiveTokenTicker} from '../../suite/liveTokens.mjs';
import {buildWidgetUpdateOp, canVoteInLiveWidgets, parseTimerEditSpec, regenerateLiveWidgetIdsInText} from '../../suite/liveWidgets.mjs';
import {evaluateSyncMathOrBuiltin} from '../../protocol/graph.mjs';
import {
 clearActiveClipboardTool,
 flashCopiedElement,
 isToolElementActiveForClipboard,
 markActiveClipboardTool,
 openClipboardHistoryModal,
 pushClipboardEntry,
 resolveClipboardEntryForPaste,
 writeClipboardEntryToNative
} from '../../suite/clipboardHistory.mjs';
import {openContextMenu} from '../../suite/contextMenu.mjs';
import {isEventInsideSuiteModal} from '../../suite/commandPalette.mjs';
import {COMMAND_COLLECT_EVENT} from '../../suite/commands.mjs';
import {transferItemsToTargetOps} from '../../suite/convert.mjs';
import {createDocumentBarController} from '../../suite/docBar.mjs';
import {syncIdleFooter} from '../../suite/docStats.mjs';
import {attachUniversalTextFormatShortcuts} from '../../suite/textFormat.mjs';
import {evalGraphExpression, fetchGraphCatalog, queryLiveSpaceDocs} from '../../suite/graphClient.mjs';
import {attachPointerMotionGuard} from '../../suite/hoverIntent.mjs';
import {buildNotesSampleOps} from '../../suite/sampleGenerators.mjs';
import {attachRefPicker} from '../../suite/refPicker.mjs';
import {attachSelectionReviewToolbar} from '../../suite/reviewToolbar.mjs';
import {openMediaViewer} from '../../suite/mediaViewer.mjs';
import {startCornerResize} from '../../suite/resize.mjs';
import {openShareQrModal, resolveShareInfo} from '../../suite/share.mjs';
import {openShortcutsModal} from '../../suite/shortcutsModal.mjs';
import {attachToolStyles} from '../../suite/styleLoader.mjs';
import {
 applyStudioTheme,
 bindHistoryShortcuts,
 bindRemoteBatchUndo,
 createHistoryStack,
 createSuiteSearchController,
 describeSaveState,
 escHtml,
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
 SUITE_THEMES,
 suiteName,
 toggleSelection,
 toolFullName,
 toolShortName
} from '../../suite/tokens.mjs';
import {applyNotesOp, applyNotesPatch, canAddNotes, canEditNotes, getChecklistProgress, getNotesPermissions} from '../model.mjs';
import {
 checklistToTable,
 looksLikeChecklist,
 matchParagraphListShortcut,
 parseAnyDataToTable,
 parseChecklistText,
 resolveListBackspaceAction,
 tableToChecklistItems,
 textToBlocks
} from '../parsers.mjs';
import {humanizeNotesText, notesToHtml, notesToMarkdown} from '../report.mjs';
import {collectRemoteBlockPresence, createKeyedThrottle} from './sync.mjs';

const TRANSFER_MIME = 'application/x-emergens-studio';
const safeCell = v => (v === null || v === undefined ? '' : String(v));

function renderMentionRichHtml(raw) {
 const humanized = humanizeNotesText(safeCell(raw));
 const escaped = escHtml(humanized);
 return escaped.replace(/(^|[\s(>])(!?@[A-Za-zÅÄÖåäö_][A-Za-z0-9ÅÄÖåäö_.-]*)/g, '$1<span class="n-mention">$2</span>');
}
const PIN_SVG = `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path class="n-pin-body" d="M12 17v5M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16h14v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/></svg>`;

export function pageToTransferItems(page, sourceRoomId = '') {
 const items = [];
 const sourcePageId = page?.id || '';
 const cleanRoomId = sourceRoomId || '';
 for (const b of page?.blocks || []) {
  if (b.kind === 'heading') {
   items.push({
    kind: 'heading',
    title: safeCell(b.text) || safeCell(page.title),
    color: page.color,
    sourceTool: 'notes',
    sourceTitle: safeCell(page.title),
    sourceRoomId: cleanRoomId,
    sourceEntityId: b.id || sourcePageId,
    sourcePageId,
    sourceBlockId: b.id,
    blockKind: 'heading'
   });
  } else if (b.kind === 'paragraph' && b.text?.trim()) {
   const lines = safeCell(b.text)
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(Boolean);
   items.push({
    kind: lines.length > 1 ? 'bullets' : 'quote',
    title: safeCell(page.title),
    items: lines,
    color: page.color,
    sourceTool: 'notes',
    sourceTitle: safeCell(page.title),
    sourceRoomId: cleanRoomId,
    sourceEntityId: b.id || sourcePageId,
    sourcePageId,
    sourceBlockId: b.id,
    blockKind: 'paragraph'
   });
  } else if (b.kind === 'checklist') {
   const normalizedChk = (b.items || []).map(i => ({
    id: safeCell(i.id),
    text: safeCell(i.text),
    done: Boolean(i.done),
    owner: safeCell(i.owner)
   }));
   items.push({
    kind: 'checklist',
    title: safeCell(page.title) || 'Checklista',
    items: normalizedChk.map(i => i.text),
    checklistItems: normalizedChk,
    color: page.color,
    sourceTool: 'notes',
    sourceTitle: safeCell(page.title),
    sourceRoomId: cleanRoomId,
    sourceEntityId: b.id || sourcePageId,
    sourcePageId,
    sourceBlockId: b.id,
    blockKind: 'checklist'
   });
  } else if (b.kind === 'bullets') {
   const bulletItems = (b.items || []).map(i => safeCell(i.text)).filter(Boolean);
   items.push({
    kind: 'bullets',
    title: safeCell(page.title) || 'Punktlista',
    items: bulletItems,
    color: page.color,
    sourceTool: 'notes',
    sourceTitle: safeCell(page.title),
    sourceRoomId: cleanRoomId,
    sourceEntityId: b.id || sourcePageId,
    sourcePageId,
    sourceBlockId: b.id,
    blockKind: 'bullets'
   });
  } else if (b.kind === 'table' || b.kind === 'data_source') {
   items.push({
    kind: 'table',
    title: safeCell(b.sourceConfig?.label) || safeCell(page.title) || 'Tabell',
    items: (b.headers || []).map(safeCell),
    rows: (b.rows || []).map(r => (Array.isArray(r) ? r.map(safeCell) : [])),
    color: page.color,
    sourceTool: 'notes',
    sourceTitle: safeCell(page.title),
    sourceRoomId: cleanRoomId,
    sourceEntityId: b.id || sourcePageId,
    sourcePageId,
    sourceBlockId: b.id,
    blockKind: b.kind
   });
  }
 }
 if (items.length === 0) {
  items.push({
   kind: 'heading',
   title: safeCell(page?.title) || 'Anteckning',
   color: page?.color,
   sourceTool: 'notes',
   sourceTitle: safeCell(page?.title),
   sourceRoomId: cleanRoomId,
   sourceEntityId: sourcePageId,
   sourcePageId,
   blockKind: 'title'
  });
 }
 return items;
}

export class EmergensNotes extends HTMLElement {
 constructor() {
  super();
  this.root = this.attachShadow({mode: 'open'});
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
  this.modalKind = null; // null | 'facilitate' | 'report' | 'paste-data' | 'send-target'
  this.reportTab = 'html';
  this.slashBlockId = null;
  this.dragBlockId = null;
  this.pendingTransfer = null;
  this.saveState = 'saved';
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
  this.quickImages = [];
  this._lastCopyRecord = null;
  this._liveUpdatedBlockIds = new Set();
  this._livePulseTimer = null;
  this._lastAutoConverted = null;
  this._suppressedAutoListBlocks = new Set();
  this._onFocusIn = () => markActiveClipboardTool(this);
  this._onPointerDownMark = () => markActiveClipboardTool(this);
  this.textSync = createKeyedThrottle({
   delayMs: 50,
   onSend: (_key, op) => this.rt?.op?.(op)
  });
  this._onKeyDown = e => {
   if (isEventInsideSuiteModal(e)) return;
   if ((e.ctrlKey || e.metaKey) && e.altKey && !e.shiftKey && e.key.toLowerCase() === 'v') {
    const composed = e.composedPath ? e.composedPath() : [];
    const active = composed[0] || this.root.activeElement;
    if (composed.includes(this) || this.root.contains(active)) {
     e.preventDefault();
     e.stopPropagation();
     this.openClipboardHistory();
     return;
    }
   }
   if ((e.ctrlKey || e.metaKey) && e.shiftKey && !e.altKey && e.key.toLowerCase() === 'h') {
    const composed = e.composedPath ? e.composedPath() : [];
    const active = composed[0] || this.root.activeElement;
    if (composed.includes(this) || this.root.contains(active)) {
     e.preventDefault();
     e.stopPropagation();
     this.openClipboardHistory();
     return;
    }
   }
   if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
    const composed = e.composedPath ? e.composedPath() : [];
    const active = composed[0] || this.root.activeElement;
    if (composed.includes(this) || this.root.contains(active)) {
     e.preventDefault();
     e.stopPropagation();
     this.openSearch();
     return;
    }
   }
   if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    const composed = e.composedPath ? e.composedPath() : [];
    const active = composed[0] || this.root.activeElement;
    if (composed.includes(this) || this.root.contains(active)) {
     e.preventDefault();
     e.stopPropagation();
     this.openFinder();
     return;
    }
   }
   if (e.key === 'Escape') {
    if (this.root.querySelector('.suite-ref-popover')) return;
    const composed = e.composedPath ? e.composedPath() : [];
    const active = composed[0] || this.root.activeElement;
    if (!composed.includes(this) && !this.root.contains(active)) return;
    if (this._searchCtrl?.isOpen() && active?.closest?.('.suite-search-bar')) return;
    if (this.themePopOpen) {
     e.preventDefault();
     e.stopPropagation();
     this.themePopOpen = false;
     this.render();
     this.shell?.focus({preventScroll: true});
     return;
    }
    if (this.modalKind) {
     e.preventDefault();
     e.stopPropagation();
     this.modalKind = null;
     this.render();
     this.shell?.focus({preventScroll: true});
     return;
    }
    if (this.editingSectionId) {
     e.preventDefault();
     e.stopPropagation();
     this.editingSectionId = null;
     this.render();
     this.shell?.focus({preventScroll: true});
     return;
    }
    if (active && (active.isContentEditable || active.tagName === 'INPUT' || active.tagName === 'TEXTAREA' || active.tagName === 'SELECT')) {
     e.preventDefault();
     e.stopPropagation();
     this.flushTextOps();
     active.blur?.();
     this.shell?.focus({preventScroll: true});
     return;
    }
    if (this._searchCtrl?.isOpen()) {
     e.preventDefault();
     e.stopPropagation();
     this._searchCtrl.close();
     this.shell?.focus({preventScroll: true});
     return;
    }
    if (this.selectedIds.size || this.selectedBlockIds.size) {
     e.preventDefault();
     e.stopPropagation();
     this.selectedIds = new Set();
     this.selectedBlockIds = new Set();
     this.render();
     this.shell?.focus({preventScroll: true});
     return;
    }
    return;
   }
   if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && !this.modalKind) {
    const composed = e.composedPath ? e.composedPath() : [];
    const active = composed[0] || this.root.activeElement;
    if (!composed.includes(this) && !this.root.contains(active)) return;
    if (this.root.querySelector('.suite-ref-popover')) return;
    const qForm = this.root.querySelector('[data-quick-form]');
    const inQuick = active?.closest?.('[data-quick-form]');
    if (qForm && inQuick) {
     if (!this.doc || !canAddNotes(this.doc, this.me)) return;
     e.preventDefault();
     e.stopPropagation();
     const t = qForm.elements.title.value.trim();
     const quickBodyEl = qForm.querySelector('[data-quick-body]');
     const b = quickBodyEl ? serializeRichEditable(quickBodyEl).trim() : '';
     if (t || b || this.quickImages.length > 0) {
      this._blurAfterQuickSubmit = true;
      qForm.requestSubmit();
     } else {
      active.blur?.();
      this.shell?.focus({preventScroll: true});
     }
     return;
    }
    const isEditing = Boolean(active && (active.isContentEditable || active.matches?.('input, textarea, select, [data-ce-blk], [contenteditable]')));
    if (isEditing) {
     e.preventDefault();
     e.stopPropagation();
     this.flushTextOps();
     active.blur?.();
     this.shell?.focus({preventScroll: true});
     return;
    }
    if (!this.doc || !canAddNotes(this.doc, this.me)) return;
    e.preventDefault();
    e.stopPropagation();
    if (this.doc.viewMode === 'notebook') {
     const pageId = this.doc.activePageId;
     const page = pageId ? this.doc.pages?.[pageId] : null;
     if (!page || !canEditNotes(this.doc, this.me, page)) return;
     const newBlkId = `blk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
     this.sendOp({type: 'block:add', pageId, id: newBlkId, kind: 'paragraph', text: '', index: (page.blocks || []).length});
     requestAnimationFrame(() => {
      this.root.querySelector(`[data-ce-blk="${newBlkId}"]`)?.focus();
     });
     return;
    }
    this.createQuickNewPage();
   }
   if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'c') {
    if (isToolElementActiveForClipboard(this, e)) {
     const selText = this.root?.getSelection?.()?.toString?.() || globalThis.getSelection?.()?.toString?.() || '';
     if (!selText.trim()) {
      this.handleCopyEvent(null);
      return;
     }
    }
   }
   if (e.key === '?' && !e.ctrlKey && !e.metaKey && !e.altKey) {
    const composed = e.composedPath ? e.composedPath() : [];
    const active = composed[0] || this.root.activeElement;
    if (!composed.includes(this) && !this.root.contains(active)) return;
    const isEditingField = node =>
     Boolean(
      node &&
       (node.isContentEditable ||
        node.tagName === 'INPUT' ||
        node.tagName === 'TEXTAREA' ||
        node.tagName === 'SELECT' ||
        node.matches?.('input, textarea, select, [contenteditable], [contenteditable="true"]'))
     );
    if (isEditingField(active) || isEditingField(e.target)) return;
    if (
     this.modalKind ||
     this.themePopOpen ||
     this.editingSectionId ||
     this._searchCtrl?.isOpen() ||
     this.root?.querySelector?.('.suite-ref-popover, .suite-context-menu')
    ) {
     return;
    }
    e.preventDefault();
    e.stopPropagation();
    this.openShortcutsModal();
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
  return resolveToolApiBase(this.server, this.getAttribute('api-base'));
 }

 get roomId() {
  return this.getAttribute('room') || '';
 }

 get isAdmin() {
  return this.me?.role === 'admin';
 }

 connectedCallback() {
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
    hostCss: ':host{min-height:520px;background:#0b1020;color:#f8fafc}',
    revealEl: this.shell
   });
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
     this.docAccess = access;
     this.docBar?.sync();
    },
    onToast: msg => this.showToast(msg)
   });
   this.history = createHistoryStack(50);
   this.saveState = 'saved';
   this._unbindHistory = bindHistoryShortcuts(this.shell, {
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
   this.shell.addEventListener('focusin', e => this.handleEditorFocusIn(e.target));
   this.shell.addEventListener('focusout', () => this.schedulePresenceClear());
   this._unbindChips = bindConceptChipInteractions(this.root, {
    getCatalog: () => this._graphCatalog,
    canEdit: chipEl => {
     if (!this.doc) return false;
     const hostEl = chipEl?.closest?.('[data-page-id], .n-card');
     const pageId = hostEl?.dataset?.pageId || hostEl?.dataset?.cardId || this.doc?.activePageId;
     return Boolean(canEditNotes(this.doc, this.me, pageId ? this.doc?.pages?.[pageId] : null));
    },
    allowPollVote: () => canVoteInLiveWidgets(this.doc, this.me),
    getWidgetState: id => this.getWidgetStateValue(id),
    getRoomTimer: id => this.getRoomTimerValue(id),
    getRoomContext: () => this.getRoomContextValue(),
    onWidgetAction: act => {
     const hostEl = act?.chipEl?.closest?.('[data-page-id], .n-card');
     const pageId = act?.pageId || hostEl?.dataset?.pageId || hostEl?.dataset?.cardId || this.doc?.activePageId || null;
     return this.handleWidgetAction({...act, ...(pageId ? {pageId} : {})});
    },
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
     const page = this.doc?.pages?.[this.doc?.activePageId];
     this.dispatchEvent(
      new CustomEvent('concept-chat-ping', {
       bubbles: true,
       composed: true,
       detail: {
        ...payload,
        sourceLabel: `Notes · ${page?.title || this.doc?.title || 'Anteckningar'}`,
        quote: ''
       }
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
   this._detachReviewToolbar = attachSelectionReviewToolbar(this.root, {
    tool: 'notes',
    hostEl: this,
    getRoomId: () => this.roomId,
    getTargetForSelection: sel => {
     const blkEl = sel.anchorEl?.closest?.('[data-blk-id], [data-ce-blk]');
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
  }

  this._onCommandCollect = e => this.handleCommandCollect(e);
  this.addEventListener(COMMAND_COLLECT_EVENT, this._onCommandCollect);
  this._onCommandAction = e => {
   if (e.detail?.action === 'open-shortcuts') {
    e.preventDefault();
    this.openShortcutsModal();
   }
  };
  this.addEventListener('concept-command-action', this._onCommandAction);
  this.addEventListener('focusin', this._onFocusIn);
  this.root.addEventListener('focusin', this._onFocusIn);
  this.shell.addEventListener('pointerdown', this._onPointerDownMark);
  this._onCopy = e => this.handleCopyEvent(e);
  this._onPaste = e => this.handlePasteEvent(e);
  globalThis.addEventListener('copy', this._onCopy, true);
  globalThis.addEventListener('paste', this._onPaste, true);
  this._detachTextFormat = attachUniversalTextFormatShortcuts(this.root, {shouldIgnore: isEventInsideSuiteModal});
  this._detachMotionGuard?.();
  this._detachMotionGuard = attachPointerMotionGuard(this.shell);
  globalThis.addEventListener('keydown', this._onKeyDown, true);
  this.timerInterval = setInterval(() => this.updateTimerChip(), 1000);
  if (this.roomId && !this.rt) this.connect();
 }

 disconnectedCallback() {
  clearActiveClipboardTool(this);
  this._unbindHistory?.();
  this._unbindHistory = null;
  globalThis.removeEventListener('keydown', this._onKeyDown, true);
  this.removeEventListener(COMMAND_COLLECT_EVENT, this._onCommandCollect);
  this.removeEventListener('concept-command-action', this._onCommandAction);
  this.removeEventListener('focusin', this._onFocusIn);
  this.root?.removeEventListener?.('focusin', this._onFocusIn);
  this.shell?.removeEventListener?.('pointerdown', this._onPointerDownMark);
  if (this._onCopy) globalThis.removeEventListener('copy', this._onCopy, true);
  if (this._onPaste) globalThis.removeEventListener('paste', this._onPaste, true);
  this._detachTextFormat?.();
  this._detachTextFormat = null;
  this._detachMotionGuard?.();
  this._detachMotionGuard = null;
  clearInterval(this.timerInterval);
  clearTimeout(this.toastTimer);
  clearTimeout(this._livePulseTimer);
  this._livePulseTimer = null;
  clearTimeout(this._presenceClearTimer);
  this._presenceClearTimer = null;
  this._unbindChips?.();
  this._unbindChips = null;
  this._liveTicker?.disconnect?.();
  this._liveTicker = null;
  this._detachQuickPicker?.();
  this._detachQuickPicker = null;
  this._detachReviewToolbar?.();
  this._detachReviewToolbar = null;
  this.flushTextOps();
  this.textSync.clear();
  this.sendFocusPresence(null, null, null);
  this.docBar?.destroy?.();
  this.docBar = null;
  void this.rt?.flushNow?.();
  this.rt?.close?.();
  this.rt = null;
 }

 applyChipTokenEdit({parentEditable, chipEl, oldRaw, nextValue, occurrence = 0}) {
  if (parentEditable?.dataset?.ceBlk) {
   const pageId = parentEditable.dataset.pageId;
   const blockId = parentEditable.dataset.ceBlk;
   const page = pageId ? this.doc?.pages?.[pageId] : null;
   if (!page || !canEditNotes(this.doc, this.me, page)) return;
   const text = serializeRichEditable(parentEditable);
   this.sendOp({type: 'block:update', pageId, blockId, text});
   return;
  }
  const chkInp = chipEl?.closest?.('.n-card-chk')?.querySelector?.('[data-chk-id]');
  if (chkInp) {
   const pageId = chkInp.dataset.chkPage;
   const blockId = chkInp.dataset.chkBlock;
   const itemId = chkInp.dataset.chkId;
   const page = pageId ? this.doc?.pages?.[pageId] : null;
   const blk = page?.blocks?.find(b => b.id === blockId);
   const item = blk?.items?.find(it => it.id === itemId);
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
    const ops = transferItemsToTargetOps('notes', prepared, {
     targetDoc: this.doc,
     targetPageId: this.doc?.activePageId || null,
     liveLink: mode === 'live'
    });
    for (const op of ops) this.sendOp(op);
   }
  });
 }

 serializeBlockPlainText(blk) {
  if (!blk) return '';
  if (blk.kind === 'checklist') {
   return (blk.items || []).map(it => `${it.done ? '[x]' : '[ ]'} ${safeCell(it.text)}`.trim()).join('\n');
  }
  if (blk.kind === 'bullets') {
   return (blk.items || []).map(it => `* ${safeCell(it.text)}`.trim()).join('\n');
  }
  if (blk.kind === 'table' || blk.kind === 'data_source') {
   const h = (blk.headers || []).map(safeCell).join('\t');
   const rs = (blk.rows || []).map(r => r.map(safeCell).join('\t'));
   return [h, ...rs].filter(Boolean).join('\n');
  }
  if (blk.kind === 'image') return blk.imageUrl || blk.text || '';
  return safeCell(blk.text);
 }

 async copyNotesObject({page = null, pages = null, block = null, blocks = null, imageOnly = false, clipboardEvent = null} = {}) {
  const pageList = Array.isArray(pages) && pages.length ? pages : page ? [page] : [];
  const blockList = Array.isArray(blocks) && blocks.length ? blocks : block ? [block] : [];
  if (!pageList.length && !blockList.length) return null;

  if (imageOnly && blockList[0]?.imageUrl) {
   const blk = blockList[0];
   const entry = pushClipboardEntry({
    kind: 'image',
    sourceTool: 'notes',
    sourceTitle: pageList[0]?.title || 'Bild',
    preview: blk.text || pageList[0]?.title || 'Bild',
    plainText: blk.imageUrl,
    imageUrl: blk.imageUrl,
    payload: {kind: 'image', imageUrl: blk.imageUrl, text: blk.text || ''}
   });
   if (entry) {
    this._lastCopyRecord = {entry, at: Date.now()};
    writeClipboardEntryToNative(entry, clipboardEvent?.clipboardData ? clipboardEvent : null);
    this.showToast('Kopierade bild ✓');
   }
   return entry;
  }

  if (blockList.length > 0) {
   const txt = blockList
    .map(b => this.serializeBlockPlainText(b))
    .filter(Boolean)
    .join('\n\n');
   const firstImg = blockList.find(b => b.kind === 'image' && b.imageUrl)?.imageUrl || '';
   const isMulti = blockList.length > 1;
   const entry = pushClipboardEntry({
    kind: isMulti ? 'note-blocks' : blockList[0].kind === 'image' ? 'image' : 'note-block',
    sourceTool: 'notes',
    sourceTitle: pageList[0]?.title || 'Anteckningsfält',
    preview: (isMulti ? `${blockList.length} fält · ${txt}` : blockList[0].kind === 'image' ? blockList[0].text || 'Bild' : txt)
     .replace(/\s+/g, ' ')
     .trim()
     .slice(0, 140),
    plainText: txt,
    imageUrl: firstImg,
    payload: isMulti ? {blocks: structuredClone(blockList)} : structuredClone(blockList[0])
   });
   if (entry) {
    this._lastCopyRecord = {entry, at: Date.now()};
    writeClipboardEntryToNative(entry, clipboardEvent?.clipboardData ? clipboardEvent : null);
    this.showToast(isMulti ? `Kopierade ${blockList.length} fält ✓` : 'Fält kopierat ✓ (Ctrl+V klistrar in)');
   }
   return entry;
  }

  if (pageList.length > 1) {
   const plainParts = pageList.map(p => {
    const body = (p.blocks || [])
     .map(b => this.serializeBlockPlainText(b))
     .filter(Boolean)
     .join('\n');
    return [p.title, body].filter(Boolean).join('\n\n');
   });
   const fullText = plainParts.filter(Boolean).join('\n\n---\n\n');
   const firstImg = pageList.flatMap(p => p.blocks || []).find(b => b.kind === 'image' && b.imageUrl)?.imageUrl || '';
   const entry = pushClipboardEntry({
    kind: 'note-cards',
    sourceTool: 'notes',
    sourceTitle: this.doc?.title || 'Anteckningar',
    preview: `${pageList.length} anteckningar · ${pageList[0]?.title || ''}`.slice(0, 140),
    plainText: fullText,
    imageUrl: firstImg,
    payload: {pages: pageList.map(p => ({title: p.title, color: p.color, tags: p.tags, blocks: structuredClone(p.blocks || [])}))}
   });
   if (entry) {
    this._lastCopyRecord = {entry, at: Date.now()};
    writeClipboardEntryToNative(entry, clipboardEvent?.clipboardData ? clipboardEvent : null);
    this.showToast(`Kopierade ${pageList.length} anteckningar ✓`);
   }
   return entry;
  }

  const singlePage = pageList[0];
  const body = (singlePage.blocks || [])
   .map(b => this.serializeBlockPlainText(b))
   .filter(Boolean)
   .join('\n');
  const firstImg = (singlePage.blocks || []).find(b => b.kind === 'image' && b.imageUrl)?.imageUrl || '';
  const fullText = [singlePage.title, body].filter(Boolean).join('\n\n');
  const entry = pushClipboardEntry({
   kind: 'note-card',
   sourceTool: 'notes',
   sourceTitle: singlePage.title || 'Anteckning',
   preview: `${singlePage.title || 'Anteckning'}${body ? ` · ${body.replace(/\s+/g, ' ').trim()}` : ''}`.slice(0, 140),
   plainText: fullText,
   imageUrl: firstImg,
   payload: {title: singlePage.title, color: singlePage.color, tags: singlePage.tags, blocks: structuredClone(singlePage.blocks || [])}
  });
  if (entry) {
   this._lastCopyRecord = {entry, at: Date.now()};
   writeClipboardEntryToNative(entry, clipboardEvent?.clipboardData ? clipboardEvent : null);
   this.showToast(`Kopierade "${singlePage.title || 'Anteckning'}" ✓ (Ctrl+V klistrar in)`);
  }
  return entry;
 }

 handleCopyEvent(e) {
  if (e && !isToolElementActiveForClipboard(this, e, {allowEditable: true})) return;
  const path = typeof e?.composedPath === 'function' ? e.composedPath() : e?.target ? [e.target] : [];
  const activeEl = path[0] || this.root?.activeElement;
  if (activeEl && typeof activeEl.matches === 'function' && activeEl.matches('input, textarea, select')) {
   return;
  }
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
    sourceTool: 'notes',
    sourceTitle: this.doc?.pages?.[this.doc?.activePageId]?.title || this.doc?.title || 'Notes',
    preview: selText.trim().slice(0, 140),
    plainText: selText
   });
   if (entry) this._lastCopyRecord = {entry, at: now};
   return;
  }
  if (this.doc?.viewMode === 'notebook' && this.selectedBlockIds?.size) {
   const page = this.doc?.pages?.[this.doc.activePageId];
   const blks = (page?.blocks || []).filter(b => this.selectedBlockIds.has(b.id));
   if (blks.length) {
    void this.copyNotesObject({page, blocks: blks, clipboardEvent: e});
   }
   return;
  }
  if (this.selectedIds?.size) {
   const selPages = [...this.selectedIds].map(id => this.doc?.pages?.[id]).filter(Boolean);
   if (selPages.length) {
    void this.copyNotesObject({pages: selPages, clipboardEvent: e});
   }
  }
 }

 cloneNotesBlockForPaste(rawBlock) {
  const stamp = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
  const id = `blk_${stamp}`;
  const kind = rawBlock?.kind || 'paragraph';
  const out = {id, kind};
  if (rawBlock?.text !== undefined) out.text = regenerateLiveWidgetIdsInText(String(rawBlock.text));
  if (Array.isArray(rawBlock?.items)) {
   out.items =
    kind === 'bullets'
     ? rawBlock.items.map((it, idx) => ({
        id: `bul_${stamp}_${idx}`,
        text: regenerateLiveWidgetIdsInText(String(typeof it === 'string' ? it : (it?.text ?? '')))
       }))
     : rawBlock.items.map((it, idx) => ({
        id: `chk_${stamp}_${idx}`,
        text: regenerateLiveWidgetIdsInText(String(it?.text ?? '')),
        done: Boolean(it?.done),
        owner: String(it?.owner ?? ''),
        deadline: String(it?.deadline ?? '')
       }));
  }
  if (Array.isArray(rawBlock?.headers)) out.headers = rawBlock.headers.map(h => String(h ?? ''));
  if (Array.isArray(rawBlock?.rows)) out.rows = rawBlock.rows.map(r => (Array.isArray(r) ? r.map(c => String(c ?? '')) : []));
  if (rawBlock?.imageUrl) out.imageUrl = String(rawBlock.imageUrl);
  if (rawBlock?.level) out.level = rawBlock.level;
  return out;
 }

 buildNotesBlocksFromEntry(entry) {
  if (!entry) return [];
  const makeId = () => `blk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  if (entry.kind === 'note-block' && entry.payload?.kind) {
   return [this.cloneNotesBlockForPaste(entry.payload)];
  }
  if (entry.kind === 'note-blocks' && Array.isArray(entry.payload?.blocks)) {
   return entry.payload.blocks.filter(b => b && typeof b === 'object').map(b => this.cloneNotesBlockForPaste(b));
  }
  if (entry.kind === 'note-card' && Array.isArray(entry.payload?.blocks) && entry.payload.blocks.length) {
   return entry.payload.blocks.filter(b => b && typeof b === 'object').map(b => this.cloneNotesBlockForPaste(b));
  }
  if (entry.kind === 'image' && entry.imageUrl) {
   return [{id: makeId(), kind: 'image', imageUrl: entry.imageUrl, text: entry.sourceTitle || entry.payload?.text || ''}];
  }
  if (entry.kind === 'ark-cells' && entry.payload?.matrixValues?.length > 1) {
   const mat = entry.payload.matrixValues;
   return [{id: makeId(), kind: 'table', headers: mat[0].map(safeCell), rows: mat.slice(1).map(r => r.map(safeCell))}];
  }
  if (entry.kind === 'canvas-group' && Array.isArray(entry.payload?.items)) {
   const out = [];
   for (const it of entry.payload.items) {
    if (it.kind === 'table' && (Array.isArray(it.headers) || Array.isArray(it.rows))) {
     out.push({
      id: makeId(),
      kind: 'table',
      headers: (it.headers || ['Kolumn']).map(safeCell),
      rows: (it.rows || []).map(r => (Array.isArray(r) ? r.map(safeCell) : []))
     });
    } else if (it.kind === 'checklist' && Array.isArray(it.items)) {
     out.push(this.cloneNotesBlockForPaste({kind: 'checklist', items: it.items}));
    } else if (it.kind === 'image' && it.imageUrl) {
     out.push({id: makeId(), kind: 'image', imageUrl: it.imageUrl, text: safeCell(it.title || it.text)});
    } else {
     const txt = [it.title, it.text].filter(Boolean).join('\n');
     if (txt) out.push({id: makeId(), kind: it.kind === 'heading' ? 'heading' : 'paragraph', text: regenerateLiveWidgetIdsInText(txt)});
    }
   }
   if (out.length) return out;
  }
  const txt = regenerateLiveWidgetIdsInText(entry.plainText || entry.preview || '');
  return txt ? [{id: makeId(), kind: 'paragraph', text: txt}] : [];
 }

 pasteClipboardEntryToNotes(entry) {
  if (!this.doc || !entry) return false;
  const activePage = this.doc.pages?.[this.doc.activePageId];
  if (this.doc.viewMode === 'notebook' && activePage && canEditNotes(this.doc, this.me, activePage)) {
   if (entry.kind === 'note-cards' && Array.isArray(entry.payload?.pages)) {
    const blocks = entry.payload.pages.flatMap(p => (p?.blocks || []).map(b => this.cloneNotesBlockForPaste(b)));
    for (const blk of blocks) this.sendOp({type: 'block:add', pageId: activePage.id, ...blk});
    if (blocks.length) this.showToast(`Klistrade in ${blocks.length} fält ✓`);
    return blocks.length > 0;
   }
   const blocks = this.buildNotesBlocksFromEntry(entry);
   if (!blocks.length) return false;
   for (const blk of blocks) {
    this.sendOp({type: 'block:add', pageId: activePage.id, ...blk});
   }
   this.showToast(blocks.length > 1 ? `Klistrade in ${blocks.length} fält ✓` : 'Klistrade in fält ✓');
   return true;
  }
  if (canAddNotes(this.doc, this.me)) {
   if (entry.kind === 'note-cards' && Array.isArray(entry.payload?.pages)) {
    let createdCount = 0;
    for (const p of entry.payload.pages) {
     const pageId = `note_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
     const clonedBlocks = Array.isArray(p?.blocks) ? p.blocks.map(b => this.cloneNotesBlockForPaste(b)) : [];
     this.sendOp({
      type: 'page:add',
      id: pageId,
      title: p?.title || 'Inklistrad anteckning',
      color: p?.color || this.quickColor,
      tags: Array.isArray(p?.tags) ? [...p.tags] : [],
      sectionId: this.doc.activeSectionId || Object.keys(this.doc.sections || {})[0] || '',
      blocks: clonedBlocks.length ? clonedBlocks : [{id: `blk_${Date.now().toString(36)}`, kind: 'paragraph', text: ''}]
     });
     createdCount++;
    }
    if (createdCount) this.showToast(`Skapade ${createdCount} inklistrade anteckningar ✓`);
    return createdCount > 0;
   }
   const pageId = `note_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
   const clonedBlocks = this.buildNotesBlocksFromEntry(entry);
   const title =
    entry.kind === 'note-card' ? entry.payload?.title || entry.sourceTitle || 'Inklistrad anteckning' : entry.sourceTitle || 'Inklistrad anteckning';
   this.sendOp({
    type: 'page:add',
    id: pageId,
    title,
    color: entry.payload?.color || this.quickColor,
    tags: Array.isArray(entry.payload?.tags) ? [...entry.payload.tags] : [],
    sectionId: this.doc.activeSectionId || Object.keys(this.doc.sections || {})[0] || '',
    blocks: clonedBlocks.length ? clonedBlocks : [{id: `blk_${Date.now().toString(36)}`, kind: 'paragraph', text: entry.plainText || entry.preview || ''}]
   });
   this.showToast(`Skapade "${title}" från urklipp ✓`);
   return true;
  }
  return false;
 }

 handlePasteEvent(e) {
  if (!this.doc || !isToolElementActiveForClipboard(this, e)) return;
  const resolved = resolveClipboardEntryForPaste(e.clipboardData);
  if (resolved.entry) {
   e.preventDefault();
   e.stopPropagation();
   this.pasteClipboardEntryToNotes(resolved.entry);
   return;
  }
  const txt = resolved.nativeText?.trim?.() || '';
  if (!txt) return;
  if (this.doc.viewMode !== 'notebook' && canAddNotes(this.doc, this.me)) {
   e.preventDefault();
   e.stopPropagation();
   this.pasteClipboardEntryToNotes({kind: 'text', sourceTool: 'external', plainText: txt});
  }
 }

 openClipboardHistory() {
  if (!this.root || !this.doc) return;
  openClipboardHistoryModal(this.root, {
   targetTool: 'notes',
   onPaste: entry => {
    this.pasteClipboardEntryToNotes(entry);
   },
   onToast: msg => this.showToast(msg)
  });
 }

 openShortcutsModal() {
  if (!this.root) return null;
  return openShortcutsModal(this.root, {tool: 'notes'});
 }

 handleCommandCollect(e) {
  const collector = e.detail;
  if (!collector || !this.doc) return;
  collector.setCapability('openQr', () => this.openNotesQrModal());
  collector.setCapability('openClipboard', () => this.openClipboardHistory());
  collector.setCapability('openShortcuts', () => this.openShortcutsModal());
  const page = this.doc.pages?.[this.doc.activePageId] || Object.values(this.doc.pages || {}).find(p => !p.archived) || null;
  if (page) {
   const itemsPayload = pageToTransferItems(page, this.roomId);
   const subtitle = page.title || 'Anteckning';
   collector.addMoveAction({
    id: 'notes-send:board-copy',
    title: 'Skicka sida till Board (kopia)',
    subtitle,
    icon: '↗',
    aliases: ['board', 'whiteboard'],
    run: () => this.emitTransfer('whiteboard', itemsPayload, 'copy')
   });
   collector.addMoveAction({
    id: 'notes-send:board-live',
    title: 'Länka sida till Board (live)',
    subtitle,
    icon: '⚡',
    aliases: ['board', 'live'],
    run: () => this.emitTransfer('whiteboard', itemsPayload, 'live')
   });
   collector.addMoveAction({
    id: 'notes-send:ark-live',
    title: 'Länka sida till Ark (live)',
    subtitle,
    icon: '⚡',
    aliases: ['ark', 'kalkyl', 'live'],
    run: () => this.emitTransfer('ark', itemsPayload, 'live')
   });
   for (const t of [
    {tool: 'deck', label: 'Skicka sida till Deck', aliases: ['deck', 'slides']},
    {tool: 'mindmap', label: 'Skicka sida till Mind', aliases: ['mind', 'mindmap']},
    {tool: 'ark', label: 'Skicka sida till Ark (kopia)', aliases: ['ark']}
   ]) {
    collector.addMoveAction({
     id: `notes-send:${t.tool}`,
     title: t.label,
     subtitle,
     icon: '↗',
     aliases: t.aliases,
     run: () => this.emitTransfer(t.tool, itemsPayload, 'copy')
    });
   }
  }
 }

 getSearchPeople() {
  const map = new Map();
  for (const p of Object.values(this.doc?.pages || {})) {
   if (p.authorName) map.set(p.authorId || p.authorName, p.authorName);
  }
  for (const peer of this.rt?.peers?.values?.() || []) {
   if (peer?.name) map.set(peer.id || peer.name, peer.name);
  }
  return [...map.entries()].map(([id, name]) => ({id, name}));
 }

 applySearchState() {
  if (!this.shell || !this._searchCtrl) return;
  const active = this._searchCtrl.isActive();
  const f = this._searchCtrl.getState();
  this.shell.dataset.searchActive = active ? 'on' : 'off';
  this.shell.dataset.searchMode = f.mode || 'dim';
  const viewMode = this.doc?.viewMode || 'keep';
  const items = [];
  if (viewMode === 'keep') {
   for (const el of this.shell.querySelectorAll('.n-card[data-card-id]')) {
    const page = this.doc?.pages?.[el.dataset.cardId];
    if (!page) continue;
    const blockKinds = new Set((page.blocks || []).map(b => b.kind));
    const searchText = [
     page.title,
     ...(page.tags || []),
     ...(page.blocks || []).flatMap(b => [b.text, ...(b.items || []).map(i => i.text), ...(b.headers || []), ...(b.rows || []).flat()])
    ]
     .map(safeCell)
     .join(' ');
    const matched =
     !active ||
     matchesSearchFilter(
      {
       searchText,
       type: f.type === 'all' || blockKinds.has(f.type) ? f.type : '__none__',
       authorId: page.authorId || page.authorName,
       authorName: page.authorName
      },
      f
     );
    el.dataset.searchMatch = matched ? 'true' : 'false';
    delete el.dataset.searchCurrent;
    items.push({el, matched});
   }
  } else {
   for (const el of this.shell.querySelectorAll('.n-block[data-blk-id]')) {
    const page = this.doc?.pages?.[el.dataset.pageId];
    const blk = page?.blocks?.find(b => b.id === el.dataset.blkId);
    if (!blk) continue;
    const searchText = [blk.text, ...(blk.items || []).map(i => i.text), ...(blk.headers || []), ...(blk.rows || []).flat()].map(safeCell).join(' ');
    const type = blk.kind === 'data_source' ? 'table' : blk.kind;
    const matched = !active || matchesSearchFilter({searchText, type, authorId: page?.authorId || page?.authorName, authorName: page?.authorName}, f);
    el.dataset.searchMatch = matched ? 'true' : 'false';
    delete el.dataset.searchCurrent;
    items.push({el, matched});
   }
  }
  const matchedEls = items.filter(it => it.matched).map(it => it.el);
  this._searchCtrl.setStats(active ? matchedEls.length : 0, items.length, this._searchCursor);
  if (active && matchedEls.length) {
   const idx = Math.min(this._searchCursor, matchedEls.length - 1);
   matchedEls[idx].dataset.searchCurrent = 'true';
  }
 }

 focusSearchMatch(idx) {
  this._searchCursor = idx;
  this.applySearchState();
  const cur = this.shell?.querySelector('[data-search-current="true"]');
  cur?.scrollIntoView?.({behavior: 'smooth', block: 'center'});
 }

 attributeChangedCallback(name, oldVal, newVal) {
  if (name === 'room' && oldVal !== newVal && this.isConnected) this.connect();
  if (name === 'theme' && oldVal !== newVal) {
   this.localTheme = null;
   if (this.shell) applyStudioTheme(this.shell, this.activeThemeId());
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
  if (this.shell) applyStudioTheme(this.shell, normalized);
  this.dispatchEvent(new CustomEvent('studio-theme-change', {bubbles: true, composed: true, detail: {theme: normalized}}));
  if (this.isAdmin && this.doc) this.sendOp({type: 'note:setTheme', theme: normalized});
  this.render();
 }

 connect() {
  this.rt?.close?.();
  if (!this.roomId) return;
  const wsBase = this.server.replace(/^http/, 'ws');
  const ticket = this.getAttribute('ticket') || undefined;
  const adminKey = this.getAttribute('admin-key') || localStorage.getItem(`emergens.board.admin.${this.roomId}`) || undefined;
  const name = this.getAttribute('name') || localStorage.getItem('emergens.board.name') || 'Deltagare';
  const rt = connectRealtime({
   url: `${wsBase}/ws`,
   room: this.roomId,
   hello: {tool: 'notes', ticket, adminKey, name},
   reducer: {
    apply: (state, op, actor) => {
     const next = applyNotesOp(state, op, actor);
     return next === state ? {ok: false, error: 'Ingen ändring'} : {ok: true, state: next};
    },
    patch: applyNotesPatch
   }
  });
  this.rt = rt;
  bindRemoteBatchUndo(rt, this.history, {
   onBatch: info => {
    if (info?.label) this.showToast(`✓ ${info.label} (Ctrl+Z ångrar)`);
   }
  });
  rt.on('welcome', (msg, initialDoc) => {
   this.me = msg?.me ?? rt.me;
   this.docAccess = msg?.meta?.access ?? this.docAccess;
   this.remotePeers = rt.peers || new Map();
   const doc = initialDoc ?? msg?.doc ?? null;
   const saved = loadViewState(this.roomId);
   this.searchQuery = saved.searchQuery ?? this.searchQuery;
   this.activeTag = saved.activeTag ?? this.activeTag;
   this.doc = doc
    ? {
       ...doc,
       viewMode: saved.viewMode || doc.viewMode,
       activeSectionId: saved.activeSectionId && doc.sections?.[saved.activeSectionId] ? saved.activeSectionId : doc.activeSectionId,
       activePageId: saved.activePageId && doc.pages?.[saved.activePageId] ? saved.activePageId : doc.activePageId
      }
    : doc;
   this.render();
  });
  rt.on('peers', peers => {
   this.remotePeers = peers || new Map();
   this.renderBlockPresence();
   this.updateOnlineChips();
  });
  rt.on('doc', doc => {
   const prevDoc = this.doc;
   const saved = loadViewState(this.roomId);
   this.doc = doc
    ? {
       ...doc,
       viewMode: saved.viewMode || doc.viewMode,
       activeSectionId: saved.activeSectionId && doc.sections?.[saved.activeSectionId] ? saved.activeSectionId : doc.activeSectionId,
       activePageId: saved.activePageId && doc.pages?.[saved.activePageId] ? saved.activePageId : doc.activePageId
      }
    : doc;
   this.emitSourceUpdated();
   this.dispatchEvent(new CustomEvent('studio-activity', {bubbles: true, composed: true, detail: {source: 'notes', room: this.roomId}}));
   if (!this.isEditingFocusedElement()) {
    this.render();
   } else {
    this.patchDomFromDoc(prevDoc, this.doc);
   }
  });
  rt.on('signal', (kind, data) => {
   if (kind === 'access-changed' && data?.access) {
    this.docAccess = data.access;
    this.docBar?.sync();
   }
  });
  rt.on('crdt', msg => this.handleRemoteCrdt(msg));
  rt.on('saveState', st => {
   this.saveState = st || 'saved';
   this.updateSaveUi();
  });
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
  const sep = String(msg?.key || '').indexOf(':');
  if (sep <= 0 || !this.doc?.pages) return;
  const pageId = msg.key.slice(0, sep);
  const blockId = msg.key.slice(sep + 1);
  const page = this.doc.pages[pageId];
  const blk = page?.blocks?.find(b => b.id === blockId);
  if (!blk) return;

  const crdt = this.ensureBlockCrdt(pageId, blockId, blk.text || '');
  const ce =
   this.shell?.querySelector(`[data-ce-blk="${blockId}"][data-page-id="${pageId}"]`) ||
   this.root?.querySelector?.(`[data-ce-blk="${blockId}"][data-page-id="${pageId}"]`);
  let anchor = null;
  if (ce && this.root?.activeElement === ce) {
   const sel = this.root?.getSelection?.() || globalThis.getSelection?.();
   if (sel?.rangeCount) {
    const range = sel.getRangeAt(0);
    if (ce.contains(range.startContainer)) {
     const pre = range.cloneRange();
     pre.selectNodeContents(ce);
     pre.setEnd(range.startContainer, range.startOffset);
     anchor = crdt.captureCaretAnchor(pre.toString().length);
    }
   }
  }

  const res = crdt.applyUpdate(msg.ops || []);
  const nextText = crdt.toString();
  if (!res.changed && nextText === blk.text) return;
  blk.text = nextText;
  this.emitSourceUpdated();

  if (ce && this.root?.activeElement === ce) {
   ce.innerHTML = this.renderRichNotesHtml(nextText);
   if (anchor && ce.firstChild && ce.firstChild.nodeType === 3) {
    const nextOffset = Math.min(nextText.length, crdt.resolveCaretAnchor(anchor));
    try {
     const sel = this.root?.getSelection?.() || globalThis.getSelection?.();
     const r = document.createRange();
     r.setStart(ce.firstChild, Math.min(nextOffset, ce.firstChild.textContent?.length ?? nextOffset));
     r.collapse(true);
     sel?.removeAllRanges?.();
     sel?.addRange?.(r);
    } catch {
     // tyst vid icke-text-nod
    }
   }
  } else if (!this.isEditingFocusedElement()) {
   this.render();
  }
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
    if (!this.isEditingFocusedElement()) this.render();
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
   if (changed && !this.isEditingFocusedElement()) this.render();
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
  const t = this.doc?.timer;
  if (!t || !Number.isFinite(Number(t.endsAt))) return null;
  const rem = Math.max(0, Number(t.endsAt) - Date.now());
  return {
   ...t,
   running: t.running !== undefined ? Boolean(t.running) : rem > 0,
   durationMs: Number(t.durationMs) || 0
  };
 }

 getRoomContextValue() {
  const map = new Map();
  const add = p => {
   if (!p) return;
   const name = String(p.displayName || p.name || p.handle || p.id || '').trim();
   const id = String(p.id || p.userId || name).trim();
   if (!id || !name) return;
   if (!map.has(id)) map.set(id, {id, name});
  };
  add(this.me);
  const peers = [...(this.remotePeers?.values?.() || this.rt?.peers?.values?.() || [])];
  for (const p of peers) add(p);
  for (const p of this.getSearchPeople()) add(p);
  const onlineIds = new Set();
  const onlineMap = new Map();
  const addOnline = p => {
   if (!p) return;
   onlineIds.add(p.cid || p.id || p.name || 'me');
   const name = String(p.displayName || p.name || p.handle || p.id || '').trim();
   const id = String(p.id || p.userId || name).trim();
   if (id && name && !onlineMap.has(id)) onlineMap.set(id, {id, name, online: true});
  };
  if (this.me) addOnline(this.me);
  for (const p of peers) addOnline(p);
  return {
   doc: this.doc,
   actorId: this.me?.id || this.me?.userId || this.me?.name || '',
   actor: this.me || null,
   onlineCount: Math.max(1, onlineIds.size || peers.length + (this.me ? 1 : 0)),
   onlineParticipants: [...onlineMap.values()],
   participants: [...map.values()],
   roomUrl: resolveShareInfo({
    roomId: this.roomId,
    tool: 'notes',
    server: this.server,
    shareUrl: this.getAttribute('share-url') || '',
    code: this.getAttribute('room-code') || ''
   }).joinUrl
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
   const cur = this.doc?.timer || null;
   const now = Date.now();
   const curRem = cur?.endsAt ? Math.max(0, Number(cur.endsAt) - now) : Number(cur?.durationMs || 0);
   if (act.action === 'set') {
    const parsed = act.spec !== undefined ? parseTimerEditSpec(act.spec, now) : null;
    const hasMs =
     act.durationMs !== null &&
     act.durationMs !== undefined &&
     act.durationMs !== '' &&
     typeof act.durationMs !== 'boolean' &&
     Number.isFinite(Number(act.durationMs));
    const ms = Math.max(5000, hasMs ? Number(act.durationMs) : parsed?.durationMs || 300_000);
    const lbl = act.label !== undefined ? String(act.label).trim() : parsed?.label || '';
    return this.sendOp({
     type: 'note:setTimer',
     timer: {endsAt: now + ms, durationMs: ms, label: lbl}
    });
   }
   if (act.action === 'start') {
    const ms = curRem > 0 ? curRem : Number(act.durationMs) || 300_000;
    return this.sendOp({
     type: 'note:setTimer',
     timer: {endsAt: now + ms, durationMs: ms, label: act.label || cur?.label || ''}
    });
   }
   if (act.action === 'add') {
    const delta = Number(act.deltaMs) || 60_000;
    const nextRem = Math.max(1000, curRem + delta);
    const dur = Math.max(Number(cur?.durationMs) || 0, nextRem);
    return this.sendOp({
     type: 'note:setTimer',
     timer: {endsAt: now + nextRem, durationMs: dur, label: cur?.label || act.label || ''}
    });
   }
   if (act.action === 'pause' || act.action === 'reset') {
    return this.sendOp({type: 'note:setTimer', timer: null});
   }
   return;
  }
  const roomCtx = this.getRoomContextValue();
  const op = buildWidgetUpdateOp(act, roomCtx);
  if (!op) return;
  if (act.pageId && !op.pageId) op.pageId = act.pageId;
  return this.sendOp(op);
 }

 renderRichNotesHtml(raw) {
  const str = safeCell(raw);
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

 updateSaveUi() {
  this.docBar?.sync();
  if (this.doc) syncIdleFooter(this.shell, this, 'notes');
  const btn = this.shell?.querySelector('[data-action="save"]');
  if (!btn) return;
  const ui = describeSaveState(this.saveState);
  btn.dataset.saveState = this.saveState || 'saved';
  btn.title = ui.title;
  const span = btn.querySelector('span');
  if (span) span.textContent = ui.label;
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
  this.sendOp({
   type: 'page:add',
   id,
   title: 'Ny anteckning',
   color: this.quickColor,
   sectionId
  });
  this.showToast('Ny anteckning skapad ✓');
  requestAnimationFrame(() => {
   if (this.doc?.viewMode === 'notebook') {
    const titleInp = this.root.querySelector('[data-page-title]');
    titleInp?.focus();
    titleInp?.select();
   } else {
    this.root.querySelector('[data-quick-form] [data-quick-body]')?.focus();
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
  const active = this.root.activeElement;
  if (!active) return false;
  return active.isContentEditable || active.tagName === 'INPUT' || active.tagName === 'TEXTAREA';
 }

 handleEditorFocusIn(target) {
  clearTimeout(this._presenceClearTimer);
  this._presenceClearTimer = null;
  const el = target instanceof Element ? target : null;
  if (!el) return;
  const blk = el.closest?.('[data-blk-id]');
  const titleEl = el.matches?.('[data-page-title]') ? el : null;
  const focusBlockId = blk?.dataset?.blkId || null;
  const focusPageId = blk?.dataset?.pageId || titleEl?.dataset?.pageTitle || this.doc?.activePageId || null;
  if (!focusBlockId && !focusPageId) return;
  const selectionStart = typeof el.selectionStart === 'number' ? el.selectionStart : null;
  this.sendFocusPresence(focusPageId, focusBlockId, selectionStart);
 }

 schedulePresenceClear() {
  clearTimeout(this._presenceClearTimer);
  this._presenceClearTimer = setTimeout(() => {
   this._presenceClearTimer = null;
   if (!this.isEditingFocusedElement()) {
    this.sendFocusPresence(null, null, null);
   }
  }, 40);
 }

 sendFocusPresence(focusPageId, focusBlockId, selectionStart = null) {
  const sig = `${focusPageId || ''}|${focusBlockId || ''}|${selectionStart ?? ''}`;
  if (sig === this._lastPresenceSig) return;
  this._lastPresenceSig = sig;
  this.rt?.presence?.({
   focusPageId: focusPageId || null,
   focusBlockId: focusBlockId || null,
   selectionStart
  });
 }

 renderBlockPresence() {
  if (!this.shell) return;
  const {byBlockId, byPageId} = collectRemoteBlockPresence(this.remotePeers, this.me?.id || null);

  this.shell.querySelectorAll('.n-block[data-blk-id]').forEach(blkEl => {
   const blkId = blkEl.dataset.blkId;
   const peers = byBlockId.get(blkId) || [];
   blkEl.querySelectorAll('.n-presence-chip').forEach(ch => ch.remove());
   if (!peers.length) {
    blkEl.classList.remove('is-remote-active');
    blkEl.style.removeProperty('--peer-color');
    return;
   }
   const lead = peers[0];
   const label = peers.length === 1 ? `${lead.name} skriver…` : `${lead.name} +${peers.length - 1} skriver…`;
   blkEl.classList.add('is-remote-active');
   blkEl.style.setProperty('--peer-color', lead.color);
   const chip = document.createElement('span');
   chip.className = 'n-presence-chip';
   chip.textContent = label;
   blkEl.append(chip);
  });

  this.shell.querySelectorAll('.n-nav-item[data-select-page]').forEach(navEl => {
   const pageId = navEl.dataset.selectPage;
   const peers = byPageId.get(pageId) || [];
   navEl.querySelectorAll('.n-nav-presence-dot').forEach(d => d.remove());
   if (!peers.length) return;
   const dot = document.createElement('span');
   dot.className = 'n-nav-presence-dot';
   dot.style.background = peers[0].color;
   dot.title = peers.map(p => p.name).join(', ');
   navEl.append(dot);
  });
 }

 /** Kirurgisk DOM-uppdatering när fjärr-patch anländer medan användaren skriver aktivt. */
 patchDomFromDoc(_prevDoc, nextDoc) {
  if (!this.shell || !nextDoc) return;
  const focused = this.root.activeElement;
  const escSel = v => (globalThis.CSS?.escape ? CSS.escape(String(v)) : String(v).replace(/[^\w-]/g, '\\$&'));

  const topTitle = this.shell.querySelector('.n-title-input');
  if (topTitle && topTitle !== focused && topTitle.value !== safeCell(nextDoc.title)) {
   topTitle.value = safeCell(nextDoc.title);
  }

  const pageListEl = this.shell.querySelector('.n-page-list');
  if (pageListEl) {
   for (const navEl of pageListEl.querySelectorAll('[data-select-page]')) {
    const p = nextDoc.pages?.[navEl.dataset.selectPage];
    const span = navEl.querySelector('span:not(.n-nav-presence-dot)');
    if (p && span) {
     const nextHtml = `${p.pinned ? `<span class="n-pin-ico">${PIN_SVG}</span>` : ''}${escHtml(safeCell(p.title))}`;
     if (span.innerHTML !== nextHtml) span.innerHTML = nextHtml;
    }
   }
  }

  const page = nextDoc.pages?.[nextDoc.activePageId];
  const editor = this.shell.querySelector('.n-editor');
  if (editor && page) {
   const pageTitleEl = editor.querySelector(`[data-page-title="${escSel(page.id)}"]`);
   if (pageTitleEl && pageTitleEl !== focused && pageTitleEl.value !== safeCell(page.title)) {
    pageTitleEl.value = safeCell(page.title);
   }

   const editable = canEditNotes(nextDoc, this.me, page);
   const blocks = page.blocks || [];
   const nextIds = new Set(blocks.map(b => b.id));

   for (const el of [...editor.querySelectorAll('.n-block[data-blk-id]')]) {
    if (!nextIds.has(el.dataset.blkId) && !el.contains(focused)) {
     el.remove();
    }
   }

   const addBar = editor.querySelector('.n-add-block-bar');
   for (const blk of blocks) {
    const blkEl = editor.querySelector(`.n-block[data-blk-id="${escSel(blk.id)}"]`);
    if (!blkEl) {
     const wrap = document.createElement('div');
     wrap.innerHTML = this.renderBlock(page.id, blk, editable);
     const newEl = wrap.firstElementChild;
     if (newEl) {
      editor.insertBefore(newEl, addBar || null);
      this.bindEventsForContainer(newEl);
      this.bindBlockLiveAndListEvents(newEl);
     }
     continue;
    }
    this.patchBlockDomNode(blkEl, page.id, blk, editable, focused, escSel);
   }
  }

  if ((nextDoc.viewMode || 'keep') === 'keep') {
   for (const card of this.shell.querySelectorAll('.n-card[data-card-id]')) {
    if (card.contains(focused)) continue;
    const p = nextDoc.pages?.[card.dataset.cardId];
    if (!p) continue;
    const titleEl = card.querySelector('.n-card-title');
    if (titleEl && titleEl.textContent !== safeCell(p.title)) {
     titleEl.textContent = safeCell(p.title);
    }
    const previewEl = card.querySelector('.n-card-preview');
    if (previewEl) {
     const editable = canEditNotes(nextDoc, this.me, p);
     const nextPreview = this.renderKeepCardPreview(p, editable) || '<span style="opacity:0.55">Tom anteckning…</span>';
     if (previewEl.innerHTML !== nextPreview) {
      previewEl.innerHTML = nextPreview;
      this.bindBlockLiveAndListEvents(previewEl);
     }
    }
   }
  }

  this.renderBlockPresence();
  this._liveTicker?.refresh?.();
 }

 patchBlockDomNode(blkEl, pageId, blk, editable, focused, escSel) {
  blkEl.classList.toggle('is-live-pulse', this._liveUpdatedBlockIds.has(blk.id));
  const needsStructuralReplace =
   !blkEl.contains(focused) &&
   (Boolean(blk.liveRef) ||
    ((blk.kind === 'table' || blk.kind === 'data_source') &&
     (blkEl.querySelectorAll(`[data-tbl-hdr="${escSel(blk.id)}"]`).length !== (blk.headers || []).length ||
      blkEl.querySelectorAll(`tbody tr:not(.n-tbl-ghost)`).length !== (blk.rows || []).length)));
  if (needsStructuralReplace) {
   const wrap = document.createElement('div');
   wrap.innerHTML = this.renderBlock(pageId, blk, editable);
   const nextEl = wrap.firstElementChild;
   if (nextEl) {
    blkEl.replaceWith(nextEl);
    this.bindEventsForContainer(nextEl);
    this.bindBlockLiveAndListEvents(nextEl);
   }
   return;
  }
  if (blk.kind === 'heading' || blk.kind === 'paragraph') {
   const ce = blkEl.querySelector(`[data-ce-blk="${escSel(blk.id)}"]`);
   if (ce && ce !== focused && !(focused && ce.contains(focused))) {
    const nextHtml = this.renderRichNotesHtml(blk.text);
    if (ce.innerHTML !== nextHtml) {
     ce.innerHTML = nextHtml;
    }
   } else if (ce) {
    syncLiveWidgetChipsInPlace(ce, {
     catalog: this._graphCatalog,
     getWidgetState: id => this.getWidgetStateValue(id),
     getRoomTimer: id => this.getRoomTimerValue(id),
     getRoomContext: () => this.getRoomContextValue()
    });
   }
   return;
  }
  if (blk.kind === 'checklist') {
   for (const it of blk.items || []) {
    const chk = blkEl.querySelector(`[data-chk-id="${escSel(it.id)}"]`);
    if (chk && chk !== focused && chk.checked !== Boolean(it.done)) chk.checked = Boolean(it.done);
    const txt = blkEl.querySelector(`[data-chk-edit-id="${escSel(it.id)}"]`);
    if (txt && txt !== focused && txt.value !== safeCell(it.text)) txt.value = safeCell(it.text);
    const owner = blkEl.querySelector(`[data-chk-owner-id="${escSel(it.id)}"]`);
    if (owner && owner !== focused && owner.value !== safeCell(it.owner)) owner.value = safeCell(it.owner);
   }
   return;
  }
  if (blk.kind === 'bullets') {
   for (const it of blk.items || []) {
    const txt = blkEl.querySelector(`[data-bul-edit-id="${escSel(it.id)}"]`);
    if (txt && txt !== focused && txt.value !== safeCell(it.text)) txt.value = safeCell(it.text);
   }
   return;
  }
  if (blk.kind === 'table' || blk.kind === 'data_source') {
   const headers = (blk.headers || []).map(safeCell);
   headers.forEach((h, ci) => {
    const inp = blkEl.querySelector(`[data-tbl-hdr="${escSel(blk.id)}"][data-col="${ci}"]`);
    if (inp && inp !== focused && inp.value !== h) inp.value = h;
   });
   (blk.rows || []).forEach((r, ri) => {
    headers.forEach((_, ci) => {
     const inp = blkEl.querySelector(`[data-tbl-cell="${escSel(blk.id)}"][data-row="${ri}"][data-col="${ci}"]`);
     const raw = safeCell(r?.[ci]);
     const val = humanizeNotesText(raw);
     if (inp && inp !== focused) {
      inp.dataset.rawVal = raw;
      if (inp.value !== val) inp.value = val;
     }
    });
   });
  }
 }

 buildUndoEntry(op) {
  if (!this.doc || !op?.type) return null;
  const run = o => this.sendOp(o, {skipHistory: true});
  if (op.type === 'note:setTitle') {
   const prevTitle = this.doc.title;
   return {undo: () => run({type: 'note:setTitle', title: prevTitle}), redo: () => run(op)};
  }
  if (op.type === 'note:setTheme') {
   const prevTheme = this.doc.theme;
   return {undo: () => run({type: 'note:setTheme', theme: prevTheme}), redo: () => run(op)};
  }
  if (op.type === 'section:add' && op.id) {
   return {undo: () => run({type: 'section:delete', id: op.id}), redo: () => run(op)};
  }
  if (op.type === 'section:update' && op.id) {
   const prev = this.doc.sections?.[op.id];
   if (!prev) return null;
   return {undo: () => run({type: 'section:update', id: op.id, title: prev.title, color: prev.color}), redo: () => run(op)};
  }
  if (op.type === 'page:add') {
   const pageId = op.id;
   if (!pageId) return null;
   return {undo: () => run({type: 'page:delete', id: pageId}), redo: () => run(op)};
  }
  if (op.type === 'page:update' && op.id) {
   const prev = this.doc.pages?.[op.id];
   if (!prev) return null;
   return {undo: () => run({type: 'page:update', id: op.id, title: prev.title}), redo: () => run(op)};
  }
  if (op.type === 'block:add' && op.pageId && op.id) {
   return {undo: () => run({type: 'block:delete', pageId: op.pageId, blockId: op.id}), redo: () => run(op)};
  }
  if (op.type === 'block:delete' && op.pageId && op.blockId) {
   const blk = this.doc.pages?.[op.pageId]?.blocks?.find(b => b.id === op.blockId);
   if (!blk) return null;
   const copy = structuredClone(blk);
   return {undo: () => run({type: 'block:add', pageId: op.pageId, ...copy}), redo: () => run(op)};
  }
  if (op.type === 'block:update' && op.pageId && op.blockId) {
   const blk = this.doc.pages?.[op.pageId]?.blocks?.find(b => b.id === op.blockId);
   if (!blk) return null;
   const copy = structuredClone(blk);
   return {undo: () => run({type: 'block:update', pageId: op.pageId, blockId: op.blockId, ...copy}), redo: () => run(op)};
  }
  return null;
 }

 async undo() {
  if (!this.history?.canUndo()) return false;
  const ok = await this.history.undo();
  if (ok) this.showToast('Ångrade senaste ändringen.');
  return ok;
 }

 async redo() {
  if (!this.history?.canRedo()) return false;
  const ok = await this.history.redo();
  if (ok) this.showToast('Gjorde om ändringen.');
  return ok;
 }

 sendOp(op, {skipHistory = false, fromLiveSync = false} = {}) {
  let preparedOp = op;
  if (op?.type === 'page:add' && !op.id) {
   preparedOp = {...op, id: `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`};
  } else if (op?.type === 'block:add' && !op.id) {
   preparedOp = {...op, id: `b_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`};
  }
  const prevDoc = this.doc;
  const undoEntry = skipHistory ? null : this.buildUndoEntry(preparedOp);
  this.dispatchEvent(new CustomEvent('studio-activity', {bubbles: true, composed: true, detail: {source: 'notes', room: this.roomId, op: preparedOp?.type}}));
  const next = applyNotesOp(prevDoc, preparedOp, this.me || {id: 'local', name: 'Jag', role: 'admin'});
  if (next !== prevDoc) {
   this.doc = next;
   if (undoEntry) this.history?.push(undoEntry);
   if (!this.rt?.flushNow && this.saveState === 'saved') {
    this.saveState = 'dirty';
   }
  }
  saveViewState(this.roomId, {
   viewMode: this.doc?.viewMode,
   activeSectionId: this.doc?.activeSectionId,
   activePageId: this.doc?.activePageId,
   searchQuery: this.searchQuery,
   activeTag: this.activeTag
  });
  this.rt?.op?.(preparedOp);
  this.emitSourceUpdated();
  if (fromLiveSync && next !== prevDoc) {
   if (preparedOp?.blockId) {
    this._liveUpdatedBlockIds.add(preparedOp.blockId);
    clearTimeout(this._livePulseTimer);
    this._livePulseTimer = setTimeout(() => {
     this._liveUpdatedBlockIds.clear();
     this.shell?.querySelectorAll?.('.n-block.is-live-pulse')?.forEach(el => el.classList.remove('is-live-pulse'));
    }, 700);
   }
   if (!this.isEditingFocusedElement()) {
    this.render();
   } else {
    this.patchDomFromDoc(prevDoc, this.doc);
    this.updateSaveUi();
   }
   return;
  }
  const shouldRenderBlockUpdate = preparedOp.type === 'block:update' && (preparedOp.kind !== undefined || preparedOp.liveRef !== undefined);
  if (preparedOp.type === 'widget.update') {
   if (!this.isEditingFocusedElement()) this.render();
   else this.patchDomFromDoc(this.doc, this.doc);
  } else if (
   shouldRenderBlockUpdate ||
   (preparedOp.type !== 'block:update' &&
    preparedOp.type !== 'page:update' &&
    preparedOp.type !== 'block:updateCheckItem' &&
    preparedOp.type !== 'block:updateBulletItem')
  ) {
   this.render();
  } else {
   this.updateSaveUi();
  }
 }

 onLiveSourceUpdated(_sourceRoomId, _sourceDoc) {
  if (!this.doc) return;
  const staleTokens = [];
  for (const key of this.graphResolved.keys()) {
   if (key.includes('ref:ark:') || key.startsWith('{{')) {
    staleTokens.push(key);
   }
  }
  if (staleTokens.length === 0) return;
  for (const key of staleTokens) this.graphResolved.delete(key);
  this._graphCatalog = null;
  if (!this.isEditingFocusedElement()) {
   this.render();
  } else {
   this.patchDomFromDoc(this.doc, this.doc);
  }
  void this.resolveGraphTokensAsync(staleTokens);
 }

 openLiveSourceForBlock(pageId, blockId) {
  const page = this.doc?.pages?.[pageId];
  const blk = page?.blocks?.find(b => b.id === blockId);
  const lr = blk?.liveRef;
  if (!lr?.sourceRoomId) return false;
  const ev = new CustomEvent('studio-open-room', {
   bubbles: true,
   composed: true,
   cancelable: true,
   detail: {
    roomId: lr.sourceRoomId,
    tool: lr.sourceTool || 'notes',
    label: lr.sourceTitle || '',
    entityId: lr.sourceEntityId || ''
   }
  });
  this.dispatchEvent(ev);
  if (!ev.defaultPrevented) {
   const label = [toolShortName(lr.sourceTool) || lr.sourceTool || 'Källa', lr.sourceTitle].filter(Boolean).join(' · ');
   this.showToast(`Live-källa: ${label}`);
  }
  return true;
 }

 unlinkLiveBlock(pageId, blockId) {
  const page = this.doc?.pages?.[pageId];
  const blk = page?.blocks?.find(b => b.id === blockId);
  if (!page || !blk?.liveRef || !canEditNotes(this.doc, this.me, page)) return false;
  this.sendOp({type: 'block:update', pageId, blockId, liveRef: null});
  this.showToast('Live-länk bortkopplad — blocket är nu statiskt');
  return true;
 }

 showToast(msg) {
  this.toastMsg = msg;
  clearTimeout(this.toastTimer);
  const existing = this.shell?.querySelector('.n-toast');
  if (existing) {
   existing.textContent = msg;
   existing.hidden = false;
  } else if (this.shell) {
   const node = document.createElement('div');
   node.className = 'n-toast';
   node.textContent = msg;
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
  // Standalone mode: show quick room picker or copy JSON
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

 async refreshDataSource(pageId, block) {
  const cfg = block.sourceConfig || {};
  const sourceType = cfg.sourceType || getHostAdapter().usersSourceKey || 'users';
  try {
   const qs = cfg.roomId ? `?room=${encodeURIComponent(cfg.roomId)}` : '';
   const res = await fetch(`${this.apiBase}/api/data-sources/${encodeURIComponent(sourceType)}${qs}`, {
    headers: {Accept: 'application/json'}
   });
   if (!res.ok) throw new Error(`HTTP ${res.status}`);
   const data = await res.json();
   this.sendOp({
    type: 'block:syncDataSource',
    pageId,
    blockId: block.id,
    headers: data.headers || block.headers,
    rows: data.rows || []
   });
   this.showToast(`Synkade ${data.rows?.length ?? 0} rader från ${cfg.label || sourceType}`);
  } catch (err) {
   this.showToast(`Kunde inte hämta datakälla (${err?.message || 'fel'})`);
  }
 }

 updateTimerChip() {
  const el = this.root.querySelector('.n-timer-chip');
  if (!el) return;
  const endsAt = this.doc?.timer?.endsAt;
  if (!endsAt || endsAt <= Date.now()) {
   el.style.display = 'none';
   return;
  }
  el.style.display = 'inline-flex';
  el.textContent = `⏱ ${formatTimerMs(endsAt - Date.now())}`;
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

  const wmHtml = renderWatermarkMarkup(this.doc.watermark);
  const timerActive = this.doc.timer?.endsAt && this.doc.timer.endsAt > Date.now();
  const saveUi = describeSaveState(this.saveState);

  this.shell.innerHTML = `
    ${customSurface ? renderSurfaceBackdrop(surface) : renderThemeBackdrop(theme)}
    ${wmHtml ? `<div class="suite-watermark">${wmHtml}</div>` : ''}
    <header class="n-topbar">
     <div class="n-brand-group">
      <span class="n-brand">${escHtml(toolFullName('notes'))}</span>
      <input class="n-title-input" type="text" value="${escHtml(this.doc.title)}" aria-label="Titel" ${canEditNotes(this.doc, this.me) ? '' : 'readonly'}>
      <span class="suite-timer n-timer-chip" style="display:${timerActive ? 'inline-flex' : 'none'}">${timerActive ? `⏱ ${formatTimerMs(this.doc.timer.endsAt - Date.now())}` : ''}</span>
     </div>
     <div class="n-actions">
      <div class="n-seg" role="tablist" aria-label="Vyläge">
       <button type="button" data-view="keep" class="${viewMode === 'keep' ? 'on' : ''}">Snabbkort</button>
       <button type="button" data-view="notebook" class="${viewMode === 'notebook' ? 'on' : ''}">Anteckningsbok</button>
      </div>
      <span class="suite-history-group" role="group" aria-label="Historik">
       <button type="button" class="suite-history-btn" data-action="undo" ${this.history?.canUndo() ? '' : 'disabled'} title="Ångra (Ctrl+Z)">↶</button>
       <button type="button" class="suite-history-btn" data-action="redo" ${this.history?.canRedo() ? '' : 'disabled'} title="Gör om (Ctrl+Y)">↷</button>
      </span>
      <button type="button" class="suite-save-btn" data-action="save" data-save-state="${escHtml(this.saveState || 'saved')}" title="${escHtml(saveUi.title)}">💾 <span>${escHtml(saveUi.label)}</span></button>
      <button type="button" class="n-btn" data-action="finder" title="Infoga från andra flikar, filer, bilder eller datakällor (Ctrl+K)">+ Infoga</button>
      <button type="button" class="n-btn" data-action="search" title="Sök och filtrera (Ctrl+F)">🔍</button>
      <button type="button" class="n-btn" data-action="qr" title="QR-kod och deltagarlänk">QR</button>
      <button type="button" class="n-btn" data-action="send-menu" title="Skicka till annan flik">Skicka ↗</button>
      <div class="suite-theme-wrap">
       <button type="button" class="n-btn ${this.themePopOpen ? 'primary' : ''}" data-action="theme-pop" aria-haspopup="menu" aria-expanded="${this.themePopOpen ? 'true' : 'false'}" title="Byt tema i ett klick">🎨 ${escHtml(themeDef.shortLabel)}</button>
       ${this.themePopOpen ? `<div class="suite-theme-pop" role="menu" aria-label="Välj tema">${renderThemePickerOptions(theme, {attrName: 'data-notes-theme-opt'})}</div>` : ''}
      </div>
      <button type="button" class="n-btn" data-action="paste-data">📋 Klistra in data</button>
      <button type="button" class="n-btn" data-action="report">📄 Rapport</button>
      ${this.isAdmin ? '<button type="button" class="n-btn" data-action="facilitate">⚙️ Facilitera</button>' : ''}
     </div>
    </header>

   <div class="n-subbar">
    <input class="n-search" type="search" placeholder="Sök anteckningar, taggar eller tabeller…" value="${escHtml(this.searchQuery)}" aria-label="Sök anteckningar">
    <div class="n-tag-chips">
     <button type="button" class="n-chip ${this.activeTag === '' ? 'on' : ''}" data-tag="">Alla (${allPages.length})</button>
     ${allTags.map(t => `<button type="button" class="n-chip ${this.activeTag === t ? 'on' : ''}" data-tag="${escHtml(t)}">#${escHtml(t)}</button>`).join('')}
    </div>
   </div>

   <main class="n-main">
    ${viewMode === 'keep' ? this.renderKeepView(filteredPages) : this.renderNotebookView(filteredPages)}
   </main>
   <div class="n-bulk-wrap" hidden></div>
   ${this.renderModal()}
   ${this.toastMsg ? `<div class="n-toast">${escHtml(this.toastMsg)}</div>` : ''}
  `;

  this.bindEvents();
  this.renderBulkBar();
  this.applySearchState();
  this.renderBlockPresence();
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

 renderKeepView(pages) {
  const sections = Object.values(this.doc.sections || {}).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  const activeSec = this.activeKeepSectionId && this.doc.sections?.[this.activeKeepSectionId] ? this.activeKeepSectionId : '';
  const scopedPages = activeSec ? pages.filter(p => p.sectionId === activeSec) : pages;
  const pinned = scopedPages.filter(p => p.pinned);
  const others = scopedPages.filter(p => !p.pinned);
  const canAdd = canAddNotes(this.doc, this.me);

  return `
   <div class="n-keep-wrap">
    ${
     sections.length > 0
      ? `
     <div class="n-keep-sec-bar" role="tablist" aria-label="Sektioner">
      <button type="button" class="n-chip ${activeSec === '' ? 'on' : ''}" data-keep-sec="">Alla sektioner (${pages.length})</button>
      ${sections
       .map(sec => {
        const cnt = pages.filter(p => p.sectionId === sec.id).length;
        return `<button type="button" class="n-chip ${activeSec === sec.id ? 'on' : ''}" data-keep-sec="${escHtml(sec.id)}"><span class="n-sec-dot" style="display:inline-block;margin-right:5px;background:${escHtml(sec.color || '#a5d8ff')}"></span>${escHtml(sec.title)} (${cnt})</button>`;
       })
       .join('')}
      ${canAdd ? '<button type="button" class="n-chip" data-action="add-section" title="Skapa ny sektion">+ Ny sektion</button>' : ''}
     </div>
    `
      : ''
    }
    ${
     canAdd
      ? `
     <form class="n-quick-capture" data-quick-form style="--note-color:${escHtml(this.quickColor)}">
      <input class="n-quick-title" name="title" type="text" placeholder="Titel (valfritt)">
      <div class="n-quick-input" data-quick-body contenteditable="true" role="textbox" aria-multiline="true" data-placeholder="Skriv en snabb anteckning… (/img för bildbank, @ för person, + checklista, * punktlista, eller klistra in bild)"></div>
      ${
       this.quickImages.length > 0
        ? `<div class="n-quick-images" style="display:flex;flex-wrap:wrap;gap:6px;margin:4px 0 6px">
         ${this.quickImages
          .map(
           (img, i) => `
          <div style="position:relative;display:inline-flex;align-items:center;border:1px solid var(--border);border-radius:2px;overflow:hidden;background:var(--surface)">
           <img class="n-quick-img" src="${escHtml(img.url)}" alt="${escHtml(img.title || 'Bild')}" style="width:54px;height:42px;object-fit:cover;display:block;cursor:zoom-in">
           <button type="button" data-qimg-rm="${i}" title="Ta bort bild" style="position:absolute;top:1px;right:1px;border:0;background:rgba(15,23,42,.82);color:#fff;width:16px;height:16px;font-size:11px;line-height:1;cursor:pointer;border-radius:2px">×</button>
          </div>
         `
          )
          .join('')}
        </div>`
        : ''
      }
      <div class="n-quick-footer">
       <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">
        <input type="text" name="tags" placeholder="Taggar (t.ex. idé, beslut)" style="background:var(--surface);border:1px solid var(--border);border-radius:2px;color:var(--text);padding:4px 8px;font-size:11.5px;width:170px">
        <button type="button" class="n-btn" data-qimg-pick title="Lägg till eller ladda upp bild (/img)" style="padding:4px 8px;font-size:11.5px">🖼 Bild</button>
        <input type="file" accept="image/*" data-qimg-file hidden>
        <div class="suite-swatches">
         ${getThemePalette(this.activeThemeId())
          .slice(0, 6)
          .map(
           c =>
            `<button type="button" class="suite-swatch ${c.hex === this.quickColor ? 'on' : ''}" data-qcolor="${c.hex}" style="background:${c.hex}" title="${c.label}"></button>`
          )
          .join('')}
        </div>
       </div>
       <button type="submit" class="n-btn primary" title="Skapa kort (Ctrl+Enter)">+ Skapa kort</button>
      </div>
     </form>
    `
      : ''
    }

    ${pinned.length > 0 ? `<div class="n-keep-section-label"><span class="n-pin-ico">${PIN_SVG}</span><span>Fästa kort</span></div><div class="n-keep-grid">${pinned.map(p => this.renderKeepCard(p)).join('')}</div>` : ''}
    ${others.length > 0 ? `${pinned.length > 0 ? '<div class="n-keep-section-label">Anteckningar</div>' : ''}<div class="n-keep-grid">${others.map(p => this.renderKeepCard(p)).join('')}</div>` : ''}
    ${scopedPages.length === 0 ? `<div style="text-align:center;color:var(--muted);padding:40px">Inga anteckningar matchar filtret ännu. Skriv ovan för att börja!</div>` : ''}
   </div>
  `;
 }

 renderKeepCardPreview(page, editable) {
  return (page.blocks || [])
   .slice(0, 4)
   .map(b => {
    const liveTag = b.liveRef ? '<span class="n-card-live-badge" title="⚡ Live-länkad">⚡ LIVE</span>' : '';
    if (b.kind === 'heading') {
     const txtHtml = this.renderRichNotesHtml(b.text);
     return `<div data-blk-id="${escHtml(b.id)}" data-page-id="${escHtml(page.id)}" style="font-weight:800;margin-bottom:3px">${liveTag}${txtHtml}</div>`;
    }
    if (b.kind === 'paragraph') {
     const txtHtml = safeCell(b.text) ? this.renderRichNotesHtml(b.text) : b.liveRef ? '<span style="opacity:0.5">—</span>' : '';
     return `<div data-blk-id="${escHtml(b.id)}" data-page-id="${escHtml(page.id)}" style="white-space:pre-wrap;margin-bottom:4px">${b.liveRef ? `<div class="n-card-live-val">${liveTag}<span>${txtHtml}</span></div>` : txtHtml}</div>`;
    }
    if (b.kind === 'image' && b.imageUrl) {
     return `<div class="n-card-img-wrap" data-stop-card><img class="n-card-img" src="${escHtml(b.imageUrl)}" alt="${escHtml(b.text || 'Bild')}" style="max-width:100%;max-height:96px;object-fit:cover;border-radius:2px;display:block;cursor:zoom-in"><button type="button" class="n-obj-copy-btn n-card-img-copy" data-copy-img-url="${escHtml(b.imageUrl)}" data-copy-img-title="${escHtml(b.text || page.title || 'Bild')}" data-stop-card title="Kopiera bild">⧉</button></div>`;
    }
    if (b.kind === 'checklist') {
     return (b.items || [])
      .slice(0, 4)
      .map(
       it => `
      <label class="n-card-chk ${it.done ? 'done' : ''}" data-stop-card>
       <input type="checkbox" ${it.done ? 'checked' : ''} ${editable ? '' : 'disabled'} data-chk-page="${escHtml(page.id)}" data-chk-block="${escHtml(b.id)}" data-chk-id="${escHtml(it.id)}">
       <span>${this.renderRichNotesHtml(it.text)}</span>
      </label>
     `
      )
      .join('');
    }
    if (b.kind === 'bullets') {
     return (b.items || [])
      .slice(0, 4)
      .map(
       it => `
      <div class="n-card-bul">
       <span class="n-bul-dot" aria-hidden="true">•</span>
       <span>${this.renderRichNotesHtml(it.text)}</span>
      </div>
     `
      )
      .join('');
    }
    if (b.kind === 'table' || b.kind === 'data_source') {
     if (b.liveRef) {
      const headers = (b.headers || []).slice(0, 4);
      const rows = (b.rows || []).slice(0, 4);
      const srcLabel = [toolShortName(b.liveRef.sourceTool) || b.liveRef.sourceTool, b.liveRef.sourceTitle].filter(Boolean).join(' · ');
      return `
       <div class="n-card-live-table" data-blk-id="${escHtml(b.id)}" data-page-id="${escHtml(page.id)}">
        <div class="n-card-live-table-head"><span class="n-card-live-badge">⚡ LIVE</span><span>${escHtml(srcLabel || 'Tabell')}</span></div>
        ${
         headers.length > 0
          ? `<table><thead><tr>${headers.map(h => `<th>${escHtml(humanizeNotesText(safeCell(h)))}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${headers.map((_, ci) => `<td>${escHtml(humanizeNotesText(safeCell(r?.[ci])))}</td>`).join('')}</tr>`).join('')}</tbody></table>`
          : '<div style="font-size:11px;opacity:0.65">Tom tabell</div>'
        }
       </div>
      `;
     }
     return `<div style="font-size:11.5px;opacity:0.8">📊 Tabell (${(b.rows || []).length} rader × ${(b.headers || []).length} kol)</div>`;
    }
    if (b.kind === 'embed') {
     return `<div style="font-size:11.5px;opacity:0.8">🧩 Inbäddad ${escHtml(b.embedTool)}</div>`;
    }
    return '';
   })
   .join('');
 }

 renderKeepCard(page) {
  const prog = getChecklistProgress(page);
  const pct = prog.total > 0 ? Math.round((prog.done / prog.total) * 100) : 0;
  const editable = canEditNotes(this.doc, this.me, page);
  const hasLive = (page.blocks || []).some(b => Boolean(b.liveRef));
  const previewHtml = this.renderKeepCardPreview(page, editable);

  return `
   <article class="n-card${this.selectedIds.has(page.id) ? ' selected' : ''}${hasLive ? ' has-live' : ''}" draggable="true" data-card-id="${escHtml(page.id)}" style="--note-color:${escHtml(page.color || '#fff3a8')}">
    <div class="n-card-head">
     <h4 class="n-card-title">${escHtml(page.title)}</h4>
     <div class="n-card-head-acts">
      ${hasLive ? '<span class="n-card-live-badge" title="Innehåller live-länkat block">⚡ LIVE</span>' : ''}
      <button type="button" class="n-obj-copy-btn" data-copy-card="${escHtml(page.id)}" title="Kopiera anteckning (till Urklippshistorik)" data-stop-card>⧉</button>
      <button type="button" class="n-card-pin ${page.pinned ? 'on' : ''}" data-pin="${escHtml(page.id)}" title="${page.pinned ? 'Lossa kort' : 'Fäst överst'}" aria-pressed="${page.pinned ? 'true' : 'false'}" data-stop-card>${PIN_SVG}</button>
     </div>
    </div>
    ${
     prog.total > 0
      ? `
     <div class="n-progress">
      <div class="n-progress-bar"><div class="n-progress-fill" style="width:${pct}%"></div></div>
      <span>${prog.done}/${prog.total} klara</span>
     </div>
    `
      : ''
    }
    <div class="n-card-preview">${previewHtml || '<span style="opacity:0.55">Tom anteckning…</span>'}</div>
    ${(page.tags || []).length > 0 ? `<div class="n-card-tags">${page.tags.map(t => `<span class="n-card-tag">#${escHtml(t)}</span>`).join('')}</div>` : ''}
    <div class="n-card-foot" data-stop-card>
     <div style="display:flex;gap:4px">
      <button type="button" class="n-card-mini-btn" data-send-page="${escHtml(page.id)}" data-target="deck" title="Skicka till Deck">→ Deck</button>
      <button type="button" class="n-card-mini-btn" data-send-page="${escHtml(page.id)}" data-target="whiteboard" title="Skicka till Board">→ Board</button>
      <button type="button" class="n-card-mini-btn" data-send-page="${escHtml(page.id)}" data-target="mindmap" title="Skicka till Mind">→ Mind</button>
     </div>
     <button type="button" class="n-card-mini-btn" data-open-notebook="${escHtml(page.id)}" title="Öppna i block-editor">Öppna</button>
    </div>
   </article>
  `;
 }

 renderNotebookView(filteredPages) {
  const sections = Object.values(this.doc.sections || {}).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  const activeSecId = this.doc.sections?.[this.doc.activeSectionId] ? this.doc.activeSectionId : sections[0]?.id;
  const secPages = filteredPages.filter(p => !activeSecId || p.sectionId === activeSecId);
  const activePage = this.doc.pages?.[this.doc.activePageId] || secPages[0] || filteredPages[0] || null;
  const canAdd = canAddNotes(this.doc, this.me);
  const canEditSec = canEditNotes(this.doc, this.me);
  const editable = activePage ? canEditNotes(this.doc, this.me, activePage) : false;

  return `
   <aside class="n-sidebar">
    <div class="n-sec-hdr">
     <span>Sektioner</span>
     ${canAdd ? '<button type="button" class="n-btn" style="padding:2px 7px;font-size:11px" data-action="add-section" title="Skapa ny sektion">+ Ny</button>' : ''}
    </div>
    <div class="n-sec-list">
     ${sections
      .map(s => {
       const count = filteredPages.filter(p => p.sectionId === s.id).length;
       const isRenaming = this.editingSectionId === s.id;
       if (isRenaming) {
        return `
       <div class="n-sec-row on">
        <span class="n-sec-dot" style="background:${escHtml(s.color || '#a5d8ff')}"></span>
        <input type="text" class="n-sec-rename-input" value="${escHtml(s.title)}" data-rename-sec-input="${escHtml(s.id)}" aria-label="Byt namn på sektion" data-no-ref-picker>
       </div>
      `;
       }
       return `
      <div class="n-sec-row ${s.id === activeSecId ? 'on' : ''}">
       <button type="button" class="n-nav-item ${s.id === activeSecId ? 'on' : ''}" data-select-sec="${escHtml(s.id)}" style="flex:1;min-width:0">
        <span style="display:flex;align-items:center;gap:7px;min-width:0"><span class="n-sec-dot" style="background:${escHtml(s.color || '#a5d8ff')}"></span><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escHtml(s.title)}</span></span>
        <span class="n-sec-count">${count}</span>
       </button>
       ${
        canEditSec
         ? `<span class="n-sec-actions">
          <button type="button" class="n-sec-act-btn" data-rename-sec="${escHtml(s.id)}" title="Byt namn på sektion">✎</button>
          ${this.isAdmin && sections.length > 1 ? `<button type="button" class="n-sec-act-btn danger" data-delete-sec="${escHtml(s.id)}" title="Ta bort sektion (sidor flyttas)">×</button>` : ''}
         </span>`
         : ''
       }
      </div>
     `;
      })
      .join('')}
    </div>

    <div class="n-sec-hdr" style="margin-top:8px">
     <span>Sidor</span>
     ${canAdd ? '<button type="button" class="n-btn" style="padding:2px 7px;font-size:11px" data-action="add-page">+</button>' : ''}
    </div>
    <div class="n-page-list">
     ${secPages
      .map(
       p => `
      <button type="button" class="n-nav-item ${activePage?.id === p.id ? 'on' : ''}" data-select-page="${escHtml(p.id)}">
       <span class="n-nav-label">${p.pinned ? `<span class="n-pin-ico">${PIN_SVG}</span>` : ''}${escHtml(p.title)}</span>
      </button>
     `
      )
      .join('')}
    </div>
   </aside>

   <section class="n-editor-wrap">
    <div class="n-compact-nav">
     <select data-compact-page aria-label="Välj sida">
      ${Object.values(this.doc.pages || {})
       .filter(p => !p.archived)
       .map(
        p =>
         `<option value="${escHtml(p.id)}" ${activePage?.id === p.id ? 'selected' : ''}>${escHtml(this.doc.sections?.[p.sectionId]?.title || 'Sektion')} / ${escHtml(p.title)}</option>`
       )
       .join('')}
     </select>
     ${canAdd ? '<button type="button" class="n-btn" data-action="add-page" title="Ny sida">+ Sida</button>' : ''}
    </div>
    ${activePage ? this.renderPageEditor(activePage, editable) : `<div style="color:var(--muted);padding:32px">Välj eller skapa en sida till vänster.</div>`}
   </section>
  `;
 }

 renderPageEditor(page, editable) {
  const sections = Object.values(this.doc.sections || {}).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  return `
   <div class="n-editor n-editor-colored" style="--note-color:${escHtml(page.color || '#fff3a8')}">
    <div class="n-page-header">
     <div class="n-page-title-row">
      <input class="n-page-title" type="text" value="${escHtml(page.title)}" data-page-title="${escHtml(page.id)}" ${editable ? '' : 'readonly'}>
      <button type="button" class="n-card-pin ${page.pinned ? 'on' : ''}" data-pin="${escHtml(page.id)}" title="${page.pinned ? 'Lossa kort' : 'Fäst överst'}" aria-pressed="${page.pinned ? 'true' : 'false'}">${PIN_SVG}</button>
     </div>
     <div class="n-page-meta">
      ${
       sections.length > 0 && editable
        ? `<select data-page-section="${escHtml(page.id)}" aria-label="Sektion för sida" style="background:var(--surface);border:1px solid var(--border);border-radius:999px;color:var(--text);padding:3px 9px;font-size:11px">
          ${sections.map(sec => `<option value="${escHtml(sec.id)}" ${page.sectionId === sec.id ? 'selected' : ''}>📂 ${escHtml(sec.title)}</option>`).join('')}
         </select>`
        : ''
      }
      <div class="suite-swatches">
       ${getThemePalette(this.activeThemeId())
        .slice(0, 7)
        .map(
         c =>
          `<button type="button" class="suite-swatch ${page.color === c.hex ? 'on' : ''}" data-page-color="${escHtml(page.id)}" data-hex="${c.hex}" style="background:${c.hex}" title="${c.label}"></button>`
        )
        .join('')}
      </div>
      ${(page.tags || []).map(t => `<span class="n-chip on" style="font-size:11px">#${escHtml(t)} ${editable ? `<span data-rm-tag="${escHtml(t)}" data-page-id="${escHtml(page.id)}" style="margin-left:4px;cursor:pointer">×</span>` : ''}</span>`).join('')}
      ${editable ? `<input type="text" placeholder="+ #tagg" data-add-tag="${escHtml(page.id)}" style="background:var(--surface);border:1px solid var(--border);border-radius:999px;color:var(--text);padding:3px 9px;font-size:11px;width:85px">` : ''}
      <div style="margin-left:auto;display:flex;gap:6px;flex-wrap:wrap">
       <button type="button" class="n-btn" data-send-page="${escHtml(page.id)}" data-target="deck">→ Deck (slides)</button>
       <button type="button" class="n-btn" data-send-page="${escHtml(page.id)}" data-target="whiteboard">→ Board (lappar)</button>
       <button type="button" class="n-btn" data-send-page="${escHtml(page.id)}" data-target="mindmap">→ Mind (grenar)</button>
      </div>
     </div>
    </div>

    ${(page.blocks || []).map(b => this.renderBlock(page.id, b, editable)).join('')}

    ${
     editable
      ? `
     <div class="n-add-block-bar">
      <button type="button" class="n-btn" data-add-blk="heading" data-page-id="${escHtml(page.id)}">+ Rubrik</button>
      <button type="button" class="n-btn" data-add-blk="paragraph" data-page-id="${escHtml(page.id)}">+ Text</button>
      <button type="button" class="n-btn" data-add-blk="checklist" data-page-id="${escHtml(page.id)}">+ Checklista</button>
      <button type="button" class="n-btn" data-add-blk="bullets" data-page-id="${escHtml(page.id)}">• Punktlista</button>
      <button type="button" class="n-btn" data-add-blk="table" data-page-id="${escHtml(page.id)}">+ Tabell</button>
      <button type="button" class="n-btn" data-add-blk="data_source" data-page-id="${escHtml(page.id)}">+ Live Datakälla</button>
     </div>
    `
      : ''
    }
   </div>
  `;
 }

 renderBlock(pageId, b, editable) {
  let inner = '';
  if (b.kind === 'heading') {
   inner = `<div class="n-ce ${b.level === 2 ? 'n-ce-h2' : 'n-ce-h1'}" contenteditable="${editable}" data-ce-blk="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}" data-placeholder="Rubrik…">${this.renderRichNotesHtml(b.text)}</div>`;
  } else if (b.kind === 'paragraph') {
   inner = `<div class="n-ce" contenteditable="${editable}" data-ce-blk="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}" data-placeholder="Skriv text, '+' checklista, '*' punktlista eller '@' / '/link' / '/data' / '/sum' / '/img'…">${this.renderRichNotesHtml(b.text)}</div>`;
  } else if (b.kind === 'image' && b.imageUrl) {
   const align = ['left', 'center', 'right'].includes(b.align) ? b.align : 'left';
   const frameStyle = [b.w ? `width:${b.w}px` : ''].filter(Boolean).join(';');
   const imgStyle = b.h ? `height:${b.h}px` : '';
   const toolsHtml = `<div class="n-img-tools">
    <button type="button" class="n-img-btn" data-copy-img="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}" title="Kopiera bild (⧉)">⧉</button>
    <button type="button" class="n-img-btn" data-n-img-enlarge="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}" title="Förstora bild (klicka på bilden)">⤢</button>
    ${
     editable
      ? `<button type="button" class="n-img-btn" data-n-img-step="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}" data-delta="-60" title="Förminska">−</button>
         <button type="button" class="n-img-btn" data-n-img-step="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}" data-delta="60" title="Förstora stegvis">+</button>
         <button type="button" class="n-img-btn${align === 'left' ? ' on' : ''}" data-n-img-align="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}" data-align="left" title="Vänsterjustera">⇤</button>
         <button type="button" class="n-img-btn${align === 'center' ? ' on' : ''}" data-n-img-align="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}" data-align="center" title="Centrera">↔</button>
         <button type="button" class="n-img-btn${align === 'right' ? ' on' : ''}" data-n-img-align="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}" data-align="right" title="Högerjustera">⇥</button>`
      : ''
    }
   </div>`;
   inner = `<figure class="n-img-block align-${align}" style="margin:0">
    <div class="n-img-frame${b.h ? ' has-custom-h' : ''}" data-n-img-frame="${escHtml(b.id)}"${frameStyle ? ` style="${frameStyle}"` : ''}>
     ${toolsHtml}
     <img class="n-img-el" data-n-img-enlarge="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}" src="${escHtml(b.imageUrl)}" alt="${escHtml(b.text || 'Bild')}"${imgStyle ? ` style="${imgStyle}"` : ''}>
     ${editable ? `<div class="n-img-resize" data-n-img-resize="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}" title="Dra för att ändra storlek (dubbelklick = återställ)"></div>` : ''}
    </div>
    ${b.text ? `<figcaption style="font-size:12px;color:var(--muted);margin-top:4px">${escHtml(b.text)}</figcaption>` : ''}
   </figure>`;
  } else if (b.kind === 'checklist') {
   inner = `
    <div class="n-chk-list">
     ${(b.items || [])
      .map(
       it => `
      <div class="n-chk-row ${it.done ? 'done' : ''}">
       <input type="checkbox" ${it.done ? 'checked' : ''} ${editable ? '' : 'disabled'} data-chk-page="${escHtml(pageId)}" data-chk-block="${escHtml(b.id)}" data-chk-id="${escHtml(it.id)}">
       <input class="n-chk-text" type="text" placeholder="Skriv punkt (Enter = ny rad)…" value="${escHtml(humanizeNotesText(safeCell(it.text)))}" ${editable ? '' : 'readonly'} data-chk-edit-page="${escHtml(pageId)}" data-chk-edit-block="${escHtml(b.id)}" data-chk-edit-id="${escHtml(it.id)}">
       <input class="n-chk-owner" type="text" placeholder="Ägare" value="${escHtml(humanizeNotesText(safeCell(it.owner)))}" ${editable ? '' : 'readonly'} data-chk-owner-page="${escHtml(pageId)}" data-chk-owner-block="${escHtml(b.id)}" data-chk-owner-id="${escHtml(it.id)}">
       ${editable && (b.items || []).length > 1 ? `<button type="button" class="n-chk-del" data-del-chk="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}" data-item-id="${escHtml(it.id)}" title="Ta bort rad">×</button>` : ''}
      </div>
     `
      )
      .join('')}
     ${
      editable
       ? `
      <div style="display:flex;gap:6px;margin-top:4px">
       <button type="button" class="n-btn" style="padding:3px 8px;font-size:11px" data-add-chk="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}">+ Rad</button>
       <button type="button" class="n-btn" style="padding:3px 8px;font-size:11px" data-chk-to-table="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}">→ Tabell</button>
      </div>
     `
       : ''
     }
    </div>
   `;
  } else if (b.kind === 'bullets') {
   inner = `
    <div class="n-bul-list">
     ${(b.items || [])
      .map(
       it => `
      <div class="n-bul-row">
       <span class="n-bul-dot" aria-hidden="true">•</span>
       <input class="n-bul-text" type="text" placeholder="Skriv punkt (Enter = ny rad)…" value="${escHtml(humanizeNotesText(safeCell(it.text)))}" ${editable ? '' : 'readonly'} data-bul-edit-page="${escHtml(pageId)}" data-bul-edit-block="${escHtml(b.id)}" data-bul-edit-id="${escHtml(it.id)}">
       ${editable && (b.items || []).length > 1 ? `<button type="button" class="n-bul-del" data-del-bul="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}" data-item-id="${escHtml(it.id)}" title="Ta bort rad">×</button>` : ''}
      </div>
     `
      )
      .join('')}
     ${
      editable && !b.liveRef
       ? `
      <div style="display:flex;gap:6px;margin-top:4px">
       <button type="button" class="n-btn" style="padding:3px 8px;font-size:11px" data-add-bul="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}">+ Rad</button>
       <button type="button" class="n-btn" style="padding:3px 8px;font-size:11px" data-bul-to-chk="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}">→ Checklista</button>
      </div>
     `
       : ''
     }
    </div>
   `;
  } else if (b.kind === 'table' || b.kind === 'data_source') {
   const headers = (b.headers || []).map(safeCell);
   const rows = b.rows || [];
   const canMutateTbl = editable && b.kind !== 'data_source' && !b.liveRef;
   inner = `
    <div class="n-table-wrap">
     ${
      b.kind === 'data_source'
       ? `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;flex-wrap:wrap">
       <span class="n-ds-badge">⚡ Live Datakälla: ${escHtml(safeCell(b.sourceConfig?.label || b.sourceConfig?.sourceType || 'Datakälla'))}</span>
       <div style="display:flex;gap:6px">
        <select data-ds-type="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}" style="background:var(--surface);border:1px solid var(--border);border-radius:6px;color:var(--text);font-size:11px;padding:3px 6px">
         <option value="users" ${b.sourceConfig?.sourceType === 'users' || b.sourceConfig?.sourceType === 'c3_users' ? 'selected' : ''}>Kollegor</option>
         <option value="rooms" ${b.sourceConfig?.sourceType === 'rooms' || b.sourceConfig?.sourceType === 'c3_rooms' ? 'selected' : ''}>${escHtml(suiteName())}-rum</option>
         <option value="m365_groups" ${b.sourceConfig?.sourceType === 'm365_groups' ? 'selected' : ''}>Microsoft 365-grupper</option>
         <option value="pulse_top" ${b.sourceConfig?.sourceType === 'pulse_top' ? 'selected' : ''}>Pulse Topp-ord</option>
        </select>
        <button type="button" class="n-btn" style="padding:3px 8px;font-size:11px" data-ds-sync="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}">↻ Synka nu</button>
       </div>
      </div>
     `
       : ''
     }
     <table class="n-table">
      <thead><tr>${headers.map((h, ci) => `<th><div class="n-th-cell"><input type="text" value="${escHtml(h)}" ${canMutateTbl ? '' : 'readonly'} data-tbl-hdr="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}" data-col="${ci}">${canMutateTbl && headers.length > 1 ? `<button type="button" class="n-tbl-del-btn" data-tbl-del-col="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}" data-col="${ci}" title="Ta bort kolumn">×</button>` : ''}</div></th>`).join('')}${canMutateTbl ? '<th class="n-tbl-row-act"></th>' : ''}</tr></thead>
      <tbody>${rows.map((r, ri) => `<tr>${headers.map((_, ci) => `<td><input type="text" value="${escHtml(humanizeNotesText(safeCell(r?.[ci])))}" data-raw-val="${escHtml(safeCell(r?.[ci]))}" ${canMutateTbl ? '' : 'readonly'} data-tbl-cell="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}" data-row="${ri}" data-col="${ci}"></td>`).join('')}${canMutateTbl ? `<td class="n-tbl-row-act">${rows.length > 1 ? `<button type="button" class="n-tbl-del-btn" data-tbl-del-row="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}" data-row="${ri}" title="Ta bort rad">×</button>` : ''}</td>` : ''}</tr>`).join('')}${canMutateTbl ? `<tr class="n-tbl-ghost">${headers.map((_, ci) => `<td><input type="text" placeholder="${ci === 0 ? '+ Ny rad (Tab)…' : '…'}" data-tbl-ghost="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}" data-col="${ci}"></td>`).join('')}<td class="n-tbl-row-act"></td></tr>` : ''}</tbody>
     </table>
     ${
      canMutateTbl
       ? `
      <div style="display:flex;gap:6px;margin-top:6px;flex-wrap:wrap">
       <button type="button" class="n-btn" style="padding:3px 8px;font-size:11px" data-tbl-add-row="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}">+ Rad</button>
       <button type="button" class="n-btn" style="padding:3px 8px;font-size:11px" data-tbl-add-col="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}">+ Kolumn</button>
       <button type="button" class="n-btn" style="padding:3px 8px;font-size:11px" data-tbl-to-chk="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}">→ Checklista</button>
      </div>
     `
       : ''
     }
    </div>
   `;
  } else if (b.kind === 'embed') {
   inner = `<div style="font-size:12.5px;color:var(--muted)">🧩 Inbäddat Studio-kort: <strong>${escHtml(b.embedTool)}</strong> (${escHtml(b.embedRoomId)})</div>`;
  }

  const liveSourceLabel = b.liveRef ? [toolShortName(b.liveRef.sourceTool) || b.liveRef.sourceTool, b.liveRef.sourceTitle].filter(Boolean).join(' · ') : '';
  const liveBarHtml = b.liveRef
   ? `<div class="n-live-bar" title="⚡ Live-länkat block — uppdateras automatiskt från källan">
      <span class="n-live-bar-label">⚡ LIVE · <strong>${escHtml(liveSourceLabel || 'Källa')}</strong></span>
      <span class="n-live-bar-acts">
       <button type="button" class="n-live-bar-btn" data-live-jump-blk="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}">Öppna källa</button>
       ${editable ? `<button type="button" class="n-live-bar-btn is-unlink" data-live-unlink-blk="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}" title="Gör blocket statiskt">Koppla loss</button>` : ''}
      </span>
     </div>`
   : '';

  return `
   <div class="n-block${this.selectedBlockIds.has(b.id) ? ' selected' : ''}${b.liveRef ? ' is-live' : ''}${b.liveRef && this._liveUpdatedBlockIds.has(b.id) ? ' is-live-pulse' : ''}" draggable="${editable}" data-blk-id="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}">
    ${editable ? `<span class="n-drag-handle" title="Dra för att sortera eller skicka till annan ${escHtml(suiteName())}-panel">⋮⋮</span>` : ''}
    <div class="n-block-body">${liveBarHtml}${inner}</div>
    <div class="n-block-actions">
     ${b.liveRef ? `<span class="n-live-pill" title="⚡ Live-länkad — uppdateras automatiskt">⚡ LIVE</span>` : ''}
     <button type="button" class="n-obj-copy-btn" data-copy-block="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}" title="Kopiera fält/objekt (⧉)">⧉</button>
     ${editable ? `<button type="button" class="n-btn" style="padding:3px 6px;font-size:11px" data-move-blk="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}" data-dir="-1" title="Flytta upp">↑</button><button type="button" class="n-btn" style="padding:3px 6px;font-size:11px" data-move-blk="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}" data-dir="1" title="Flytta ner">↓</button>` : ''}
     <button type="button" class="n-btn" style="padding:3px 6px;font-size:11px" data-send-blk="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}" data-target="deck" title="Skicka block till Deck">→ Deck</button>
     ${editable ? `<button type="button" class="n-btn" style="padding:3px 6px;font-size:11px" data-del-blk="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}" title="Ta bort block">×</button>` : ''}
    </div>
    ${
     this.slashBlockId === b.id
      ? `
     <div class="n-slash-menu">
      <button type="button" data-slash-convert="heading" data-blk-id="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}">H1 Rubrik</button>
      <button type="button" data-slash-convert="checklist" data-blk-id="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}">☑ Checklista</button>
      <button type="button" data-slash-convert="bullets" data-blk-id="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}">• Punktlista</button>
      <button type="button" data-slash-convert="table" data-blk-id="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}">📊 Tabell</button>
      <button type="button" data-slash-convert="data_source" data-blk-id="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}">⚡ Live Datakälla</button>
      <button type="button" data-slash-finder data-blk-id="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}">🔗 Länka rum / innehåll (/link)</button>
     </div>
    `
      : ''
    }
   </div>
  `;
 }

 renderModal() {
  if (!this.modalKind) return '';
  if (this.modalKind === 'paste-data') {
   const activePage = this.doc.pages?.[this.doc.activePageId];
   const hasActivePage = this.doc.viewMode === 'notebook' && Boolean(activePage);
   return `
    <div class="n-modal-backdrop" data-close-modal>
     <div class="n-modal" data-stop-modal>
      <div class="n-modal-head"><h3>📋 Klistra in CSV, JSON, Markdown-tabell eller checklista</h3><button type="button" class="n-btn" data-close-modal>Stäng</button></div>
      <div class="n-field">
       <label>Klistra in rådata nedan så skapas en redigerbar tabell eller checklista:</label>
       <textarea id="n-paste-input" rows="7" placeholder="Namn, Roll, Status&#10;Anna, Designer, Klar&#10;Erik, Utvecklare, Pågår"></textarea>
      </div>
      ${
       hasActivePage
        ? `<label class="n-field-inline" style="display:flex;align-items:center;gap:8px;font-size:12.5px;margin-bottom:10px;cursor:pointer"><input type="checkbox" id="n-paste-into-active" checked> Infoga i aktiv sida (<strong>${escHtml(activePage.title)}</strong>) även om tabell redan finns</label>`
        : ''
      }
      <div style="display:flex;gap:8px;justify-content:flex-end">
       <button type="button" class="n-btn" data-import-as="checklist">Skapa som Checklista</button>
       <button type="button" class="n-btn primary" data-import-as="table">Skapa som Tabell</button>
      </div>
     </div>
    </div>
   `;
  }
  if (this.modalKind === 'facilitate') {
   const perms = getNotesPermissions(this.doc);
   const currentTheme = this.activeThemeId();
   const wm = this.doc.watermark || {preset: 'none', text: ''};
   return `
    <div class="n-modal-backdrop" data-close-modal>
     <div class="n-modal" data-stop-modal>
      <div class="n-modal-head"><h3>⚙️ Facilitera ${escHtml(toolFullName('notes'))}</h3><button type="button" class="n-btn" data-close-modal>Stäng</button></div>
      <div class="n-field">
       <label>Deltagarbehörighet</label>
       <select id="n-fac-perm">
        <option value="collab" ${perms.editMode === 'collab' ? 'selected' : ''}>Live-samarbete (alla redigerar)</option>
        <option value="add_only" ${perms.editMode === 'add_only' ? 'selected' : ''}>Alla lägger till egna kort</option>
        <option value="admin" ${perms.editMode === 'admin' ? 'selected' : ''}>Endast facilitator redigerar</option>
       </select>
      </div>
      <div class="n-field">
       <label>Tema</label>
       <select id="n-fac-theme">
        ${SUITE_THEMES.map(t => `<option value="${t.id}" ${currentTheme === t.id ? 'selected' : ''}>${escHtml(t.label)}</option>`).join('')}
       </select>
      </div>
      <div class="n-field">
       <label>Vattenmärke</label>
       <select id="n-fac-wm-preset">
        <option value="none" ${wm.preset === 'none' ? 'selected' : ''}>Inget</option>
        <option value="consid" ${wm.preset === 'consid' ? 'selected' : ''}>Consid-logotyp</option>
        <option value="text" ${wm.preset === 'text' ? 'selected' : ''}>Valfri text</option>
       </select>
       <input id="n-fac-wm-text" type="text" placeholder="Vattenmärkestext…" value="${escHtml(wm.text || '')}">
      </div>
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
       <span style="font-size:12px">Timer:</span>
       <button type="button" class="n-btn" data-timer-min="3">3 min</button>
       <button type="button" class="n-btn" data-timer-min="5">5 min</button>
       <button type="button" class="n-btn" data-timer-min="10">10 min</button>
       <button type="button" class="n-btn" data-timer-min="0">Stoppa</button>
      </div>
      <div style="display:flex;justify-content:flex-end;gap:8px">
       <button type="button" class="n-btn primary" data-save-fac>Spara inställningar</button>
      </div>
     </div>
    </div>
   `;
  }
  if (this.modalKind === 'report') {
   const content = this.reportTab === 'md' ? notesToMarkdown(this.doc) : notesToHtml(this.doc);
   return `
    <div class="n-modal-backdrop" data-close-modal>
     <div class="n-modal" data-stop-modal>
      <div class="n-modal-head"><h3>📄 Rapport & Export</h3><button type="button" class="n-btn" data-close-modal>Stäng</button></div>
      <div class="n-seg">
       <button type="button" class="${this.reportTab === 'html' ? 'on' : ''}" data-rep-tab="html">HTML</button>
       <button type="button" class="${this.reportTab === 'md' ? 'on' : ''}" data-rep-tab="md">Markdown</button>
      </div>
      <textarea rows="10" readonly style="background:rgba(255,255,255,0.06);color:#f8fafc;border:1px solid rgba(255,255,255,0.16);border-radius:8px;padding:10px;font-size:12px">${escHtml(content)}</textarea>
      <div style="display:flex;justify-content:flex-end;gap:8px">
       <button type="button" class="n-btn primary" data-copy-report>Kopiera</button>
      </div>
     </div>
    </div>
   `;
  }
  if (this.modalKind === 'send-target') {
   const target = this.pendingTransfer?.targetTool || 'deck';
   return `
    <div class="n-modal-backdrop" data-close-modal>
     <div class="n-modal" data-stop-modal>
      <div class="n-modal-head"><h3>Skicka till ${escHtml(target)}</h3><button type="button" class="n-btn" data-close-modal>Stäng</button></div>
      <p style="margin:0;font-size:13px;color:#cbd5e1">Öppna i <strong>${escHtml(toolFullName('studio'))}</strong> för direkt dra-och-släpp mellan flikar, eller klistra in mål-rummets ID nedan:</p>
      <div class="n-field">
       <label>Mål-rummets ID (t.ex. d_... eller b_...)</label>
       <input id="n-target-room" type="text" placeholder="Klistra in rums-ID">
      </div>
      <div style="display:flex;justify-content:flex-end;gap:8px">
       <button type="button" class="n-btn" data-copy-transfer>Kopiera som JSON</button>
       <button type="button" class="n-btn primary" data-post-transfer>Infoga i rum</button>
      </div>
     </div>
    </div>
   `;
  }
  return '';
 }

 bindEvents() {
  const s = this.root;

  // Title
  s.querySelector('.n-title-input')?.addEventListener('change', e => {
   this.sendOp({type: 'note:setTitle', title: e.target.value});
  });

  // View toggle
  s.querySelectorAll('[data-view]').forEach(btn => {
   btn.addEventListener('click', () => this.sendOp({type: 'note:setViewMode', viewMode: btn.dataset.view}));
  });

  // Search & tags
  s.querySelector('.n-search')?.addEventListener('input', e => {
   this.searchQuery = e.target.value;
   this.render();
   const input = this.root.querySelector('.n-search');
   if (input) {
    input.focus();
    input.setSelectionRange(input.value.length, input.value.length);
   }
  });
  s.querySelectorAll('[data-tag]').forEach(btn => {
   btn.addEventListener('click', () => {
    this.activeTag = btn.dataset.tag;
    this.render();
   });
  });

  // Quick capture
  this._detachQuickPicker?.();
  this._detachQuickPicker = null;
  const qForm = s.querySelector('[data-quick-form]');
  if (qForm) {
   qForm.querySelectorAll('[data-qcolor]').forEach(sw => {
    sw.addEventListener('click', () => {
     this.quickColor = sw.dataset.qcolor;
     qForm.style.setProperty('--note-color', this.quickColor);
     qForm.querySelectorAll('[data-qcolor]').forEach(x => x.classList.toggle('on', x === sw));
    });
   });
   const quickBody = qForm.querySelector('[data-quick-body]');
   const fileInp = qForm.querySelector('[data-qimg-file]');
   const addQuickImageFile = async file => {
    if (!file || !file.type?.startsWith('image/')) return;
    const uploaded = await this.uploadWorkspaceImage(file);
    if (uploaded?.url) {
     this.quickImages.push({url: uploaded.url, title: uploaded.title || file.name || 'Bild'});
     this.render();
     return;
    }
    const reader = new FileReader();
    reader.onload = () => {
     if (typeof reader.result === 'string') {
      this.quickImages.push({url: reader.result, title: file.name || 'Bild'});
      this.render();
     }
    };
    reader.readAsDataURL(file);
   };
   if (quickBody) {
    this._detachQuickPicker = attachRefPicker(quickBody, {
     server: this.server,
     getHeaders: () => this.graphHeaders(),
     shadowRoot: this.root,
     enableSlash: true,
     onOpenFinder: () => this.openFinder(),
     onOpenView: view => {
      this.dispatchEvent(new CustomEvent('concept-open-view', {bubbles: true, composed: true, detail: {view}}));
     },
     onInsertImage: item => {
      if (!item?.url) return;
      this.quickImages.push({url: item.url, title: item.title || 'Bild'});
      this.render();
     },
     onUploadImage: file => void addQuickImageFile(file)
    });
    quickBody.addEventListener('paste', e => {
     const items = Array.from(e.clipboardData?.items || []);
     const imgItem = items.find(it => it.type?.startsWith('image/'));
     const imgFile = imgItem?.getAsFile?.();
     if (imgFile) {
      e.preventDefault();
      void addQuickImageFile(imgFile);
     }
    });
   }
   qForm.querySelector('[data-qimg-pick]')?.addEventListener('click', () => {
    fileInp?.click();
   });
   fileInp?.addEventListener('change', () => {
    const file = fileInp.files?.[0];
    if (file) void addQuickImageFile(file);
    fileInp.value = '';
   });
   qForm.querySelectorAll('[data-qimg-rm]').forEach(btn => {
    btn.addEventListener('click', () => {
     const idx = Number(btn.dataset.qimgRm);
     if (Number.isInteger(idx) && idx >= 0) {
      this.quickImages.splice(idx, 1);
      this.render();
     }
    });
   });
   qForm.addEventListener('submit', e => {
    e.preventDefault();
    const title = qForm.elements.title.value.trim();
    const body = quickBody ? serializeRichEditable(quickBody).trim() : '';
    const tags = qForm.elements.tags.value.split(/[,\s]+/).filter(Boolean);
    if (!title && !body && this.quickImages.length === 0) return;
    const blocks = body ? textToBlocks(body) : [];
    for (const img of this.quickImages) {
     blocks.push({
      id: `blk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      kind: 'image',
      imageUrl: img.url,
      text: img.title || 'Bild'
     });
    }
    this.quickImages = [];
    if (quickBody) quickBody.innerHTML = '';
    qForm.reset();
    this.sendOp({
     type: 'page:add',
     title: title || body.split(/\r?\n/)[0].slice(0, 40) || 'Snabbanteckning',
     sectionId: this.activeKeepSectionId || undefined,
     color: this.quickColor,
     tags,
     blocks
    });
    const blurAfter = Boolean(this._blurAfterQuickSubmit);
    this._blurAfterQuickSubmit = false;
    requestAnimationFrame(() => {
     if (blurAfter) {
      this.shell?.focus({preventScroll: true});
     } else {
      this.root.querySelector('[data-quick-form] [data-quick-body]')?.focus();
     }
    });
   });
  }

  // Keep cards
  s.querySelectorAll('[data-stop-card]').forEach(el => {
   el.addEventListener('click', e => e.stopPropagation());
  });
  s.querySelectorAll('[data-card-id]').forEach(card => {
   card.addEventListener('click', e => {
    if (e.target.closest('.c-chip, .c-hover-card')) return;
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey) {
     if (e.target.closest('button, a[href], input, textarea, select')) return;
     const selText = this.root?.getSelection?.()?.toString?.() || globalThis.getSelection?.()?.toString?.() || '';
     if (selText.trim()) return;
     e.preventDefault();
     e.stopPropagation();
     const id = card.dataset.cardId;
     const targetPages =
      this.selectedIds.has(id) && this.selectedIds.size > 1
       ? [...this.selectedIds].map(pid => this.doc.pages?.[pid]).filter(Boolean)
       : [this.doc.pages?.[id]].filter(Boolean);
     if (targetPages.length) {
      void this.copyNotesObject({pages: targetPages});
      flashCopiedElement(card);
     }
     return;
    }
    if (e.shiftKey) {
     e.preventDefault();
     e.stopPropagation();
     this.selectedIds = toggleSelection(this.selectedIds, card.dataset.cardId, {additive: true});
     this.render();
     return;
    }
    if (this.selectedIds.size) this.selectedIds = new Set();
    this.doc.activePageId = card.dataset.cardId;
    this.sendOp({type: 'note:setViewMode', viewMode: 'notebook'});
   });
   card.addEventListener('dragstart', e => {
    const page = this.doc.pages?.[card.dataset.cardId];
    if (!page || !e.dataTransfer) return;
    e.dataTransfer.setData(TRANSFER_MIME, JSON.stringify({sourceTool: 'notes', sourceRoomId: this.roomId, items: pageToTransferItems(page, this.roomId)}));
    e.dataTransfer.effectAllowed = 'copy';
   });
   card.addEventListener('contextmenu', e => {
    e.preventDefault();
    e.stopPropagation();
    const page = this.doc.pages?.[card.dataset.cardId];
    if (page) this.openSendContextMenu(e.clientX, e.clientY, {page});
   });
  });

  s.querySelectorAll('[data-pin]').forEach(btn => {
   btn.addEventListener('click', e => {
    e.stopPropagation();
    this.sendOp({type: 'page:togglePin', pageId: btn.dataset.pin});
   });
  });
  s.querySelectorAll('[data-open-notebook]').forEach(btn => {
   btn.addEventListener('click', e => {
    e.stopPropagation();
    this.doc.activePageId = btn.dataset.openNotebook;
    this.sendOp({type: 'note:setViewMode', viewMode: 'notebook'});
   });
  });

  // Checkboxes (global bind on render)
  s.querySelectorAll('[data-chk-id]').forEach(cb => {
   cb.addEventListener('change', () => {
    this.sendOp({type: 'block:toggleCheck', pageId: cb.dataset.chkPage, blockId: cb.dataset.chkBlock, itemId: cb.dataset.chkId});
   });
  });
  s.querySelectorAll('[data-chk-edit-id]').forEach(inp => {
   const key = `chk:${inp.dataset.chkEditId}`;
   inp.addEventListener('input', () => {
    if (this._lastAutoConverted?.blockId === inp.dataset.chkEditBlock) {
     this._lastAutoConverted = null;
    }
    this.scheduleTextOp(key, {
     type: 'block:updateCheckItem',
     pageId: inp.dataset.chkEditPage,
     blockId: inp.dataset.chkEditBlock,
     itemId: inp.dataset.chkEditId,
     text: inp.value
    });
   });
   inp.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.shiftKey) {
     e.preventDefault();
     e.stopPropagation();
     if (this._lastAutoConverted?.blockId === inp.dataset.chkEditBlock) {
      this._lastAutoConverted = null;
     }
     this.flushTextOps(key);
     const newItemId = `chk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
     this.sendOp({
      type: 'block:addCheckItem',
      pageId: inp.dataset.chkEditPage,
      blockId: inp.dataset.chkEditBlock,
      itemId: newItemId,
      afterItemId: inp.dataset.chkEditId,
      text: ''
     });
     requestAnimationFrame(() => {
      const nextEl = this.root.querySelector(`[data-chk-edit-id="${newItemId}"]`);
      nextEl?.focus();
     });
     return;
    }
    if (e.key === 'Backspace') {
     const pageId = inp.dataset.chkEditPage;
     const blockId = inp.dataset.chkEditBlock;
     const itemId = inp.dataset.chkEditId;
     const page = this.doc.pages?.[pageId];
     const blk = page?.blocks?.find(b => b.id === blockId);
     const act = resolveListBackspaceAction({
      items: blk?.items || [],
      itemId,
      value: inp.value,
      selectionStart: inp.selectionStart ?? inp.value.length,
      selectionEnd: inp.selectionEnd ?? inp.value.length,
      lastAutoConverted: this._lastAutoConverted,
      pageId,
      blockId
     });
     if (act.action === 'revert-to-paragraph') {
      e.preventDefault();
      e.stopPropagation();
      this.flushTextOps(key);
      this.revertListBlockToParagraph({pageId, blockId, itemId, currentValue: inp.value, act});
      return;
     }
     if (act.action === 'delete-item') {
      e.preventDefault();
      e.stopPropagation();
      this.flushTextOps(key);
      this.sendOp({
       type: 'block:deleteCheckItem',
       pageId,
       blockId,
       itemId
      });
      requestAnimationFrame(() => {
       const prevEl = act.focusItemId ? this.root.querySelector(`[data-chk-edit-id="${act.focusItemId}"]`) : null;
       prevEl?.focus();
       if (prevEl && typeof prevEl.setSelectionRange === 'function') {
        prevEl.setSelectionRange(prevEl.value.length, prevEl.value.length);
       }
      });
     }
    }
   });
   inp.addEventListener('paste', e => {
    const raw = e.clipboardData?.getData('text/plain') || '';
    if (!raw.includes('\n') && !looksLikeChecklist(raw)) return;
    e.preventDefault();
    e.stopPropagation();
    const parsed = parseChecklistText(raw);
    if (!parsed.length) return;
    this.flushTextOps(key);
    let afterId = inp.dataset.chkEditId;
    if (!inp.value.trim()) {
     const first = parsed.shift();
     this.sendOp({
      type: 'block:updateCheckItem',
      pageId: inp.dataset.chkEditPage,
      blockId: inp.dataset.chkEditBlock,
      itemId: afterId,
      text: first.text
     });
    }
    for (const item of parsed) {
     const nextId = `chk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
     this.sendOp({
      type: 'block:addCheckItem',
      pageId: inp.dataset.chkEditPage,
      blockId: inp.dataset.chkEditBlock,
      itemId: nextId,
      afterItemId: afterId,
      text: item.text
     });
     afterId = nextId;
    }
   });
   inp.addEventListener('blur', () => this.flushTextOps(key));
  });
  s.querySelectorAll('[data-del-chk]').forEach(btn => {
   btn.addEventListener('click', () => {
    this.sendOp({
     type: 'block:deleteCheckItem',
     pageId: btn.dataset.pageId,
     blockId: btn.dataset.delChk,
     itemId: btn.dataset.itemId
    });
   });
  });
  s.querySelectorAll('[data-chk-owner-id]').forEach(inp => {
   const key = `chkOwner:${inp.dataset.chkOwnerId}`;
   inp.addEventListener('input', () => {
    this.scheduleTextOp(key, {
     type: 'block:updateCheckItem',
     pageId: inp.dataset.chkOwnerPage,
     blockId: inp.dataset.chkOwnerBlock,
     itemId: inp.dataset.chkOwnerId,
     owner: inp.value
    });
   });
   inp.addEventListener('blur', () => this.flushTextOps(key));
  });

  // Keep section filter pills
  s.querySelectorAll('[data-keep-sec]').forEach(btn => {
   btn.addEventListener('click', () => {
    this.activeKeepSectionId = btn.dataset.keepSec || '';
    this.render();
   });
  });

  // Notebook nav
  s.querySelectorAll('[data-select-sec]').forEach(btn => {
   btn.addEventListener('click', () => {
    this.doc.activeSectionId = btn.dataset.selectSec;
    const first = Object.values(this.doc.pages || {}).find(p => !p.archived && p.sectionId === btn.dataset.selectSec);
    if (first) this.doc.activePageId = first.id;
    saveViewState(this.roomId, {activeSectionId: this.doc.activeSectionId, activePageId: this.doc.activePageId});
    this.render();
   });
   btn.addEventListener('dblclick', e => {
    if (!canEditNotes(this.doc, this.me)) return;
    e.preventDefault();
    this.editingSectionId = btn.dataset.selectSec;
    this.render();
   });
  });
  s.querySelectorAll('[data-select-page]').forEach(btn => {
   btn.addEventListener('click', () => {
    this.doc.activePageId = btn.dataset.selectPage;
    saveViewState(this.roomId, {activePageId: this.doc.activePageId});
    this.render();
   });
  });
  s.querySelectorAll('[data-action="add-section"]').forEach(btn => {
   btn.addEventListener('click', () => {
    const secId = `sec_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
    const pageId = `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
    const nextNum = Object.keys(this.doc.sections || {}).length + 1;
    this.sendOp({type: 'section:add', id: secId, title: `Sektion ${nextNum}`});
    this.sendOp({type: 'page:add', id: pageId, title: 'Ny sida', sectionId: secId});
    this.activeKeepSectionId = secId;
    this.editingSectionId = secId;
    if ((this.doc.viewMode || 'keep') === 'notebook') {
     this.render();
    } else {
     this.sendOp({type: 'note:setViewMode', viewMode: 'notebook'});
    }
   });
  });
  s.querySelectorAll('[data-rename-sec]').forEach(btn => {
   btn.addEventListener('click', e => {
    e.stopPropagation();
    this.editingSectionId = btn.dataset.renameSec;
    this.render();
   });
  });
  s.querySelectorAll('[data-delete-sec]').forEach(btn => {
   btn.addEventListener('click', e => {
    e.stopPropagation();
    const secId = btn.dataset.deleteSec;
    if (this.activeKeepSectionId === secId) this.activeKeepSectionId = '';
    this.sendOp({type: 'section:delete', sectionId: secId});
   });
  });
  const secRenameInput = s.querySelector('[data-rename-sec-input]');
  if (secRenameInput) {
   requestAnimationFrame(() => {
    secRenameInput.focus();
    secRenameInput.select?.();
   });
   const commitRename = () => {
    const nextTitle = secRenameInput.value.trim();
    const secId = secRenameInput.dataset.renameSecInput;
    this.editingSectionId = null;
    if (nextTitle) {
     this.sendOp({type: 'section:update', sectionId: secId, title: nextTitle});
    } else {
     this.render();
    }
   };
   secRenameInput.addEventListener('keydown', e => {
    if (e.key === 'Enter') {
     e.preventDefault();
     commitRename();
     this.shell?.focus({preventScroll: true});
    } else if (e.key === 'Escape') {
     e.preventDefault();
     this.editingSectionId = null;
     this.render();
     this.shell?.focus({preventScroll: true});
    }
   });
   secRenameInput.addEventListener('blur', commitRename);
  }
  s.querySelector('[data-page-section]')?.addEventListener('change', e => {
   const secId = e.target.value;
   this.doc.activeSectionId = secId;
   this.sendOp({type: 'page:update', pageId: e.target.dataset.pageSection, sectionId: secId});
  });
  s.querySelectorAll('[data-action="add-page"]').forEach(btn => {
   btn.addEventListener('click', () => {
    const id = `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
    this.sendOp({type: 'page:add', id, title: 'Ny sida', sectionId: this.doc.activeSectionId});
   });
  });
  s.querySelector('[data-compact-page]')?.addEventListener('change', e => {
   const pageId = e.target.value;
   const page = this.doc.pages?.[pageId];
   if (!page) return;
   this.doc.activeSectionId = page.sectionId;
   this.doc.activePageId = pageId;
   saveViewState(this.roomId, {activeSectionId: page.sectionId, activePageId: pageId});
   this.render();
  });

  // Page editor
  const titleInput = s.querySelector('[data-page-title]');
  if (titleInput) {
   const key = `title:${titleInput.dataset.pageTitle}`;
   titleInput.addEventListener('input', e => {
    this.scheduleTextOp(key, {type: 'page:update', pageId: e.target.dataset.pageTitle, title: e.target.value});
   });
   titleInput.addEventListener('keydown', e => {
    if (e.key === 'Enter') {
     e.preventDefault();
     this.flushTextOps(key);
     titleInput.blur();
    }
   });
   titleInput.addEventListener('blur', () => this.flushTextOps(key));
  }
  s.querySelectorAll('[data-page-color]').forEach(sw => {
   sw.addEventListener('click', () => {
    this.sendOp({type: 'page:setColor', pageId: sw.dataset.pageColor, color: sw.dataset.hex});
   });
  });
  s.querySelector('[data-add-tag]')?.addEventListener('keydown', e => {
   if (e.key === 'Enter' && e.target.value.trim()) {
    e.preventDefault();
    this.sendOp({type: 'page:addTag', pageId: e.target.dataset.addTag, tag: e.target.value.trim()});
   }
  });
  s.querySelectorAll('[data-rm-tag]').forEach(x => {
   x.addEventListener('click', () => {
    this.sendOp({type: 'page:removeTag', pageId: x.dataset.pageId, tag: x.dataset.rmTag});
   });
  });

  // Block inline edit + slash commands
  this.bindEventsForContainer(s);
  this.bindBlockLiveAndListEvents(s);

  s.querySelectorAll('[data-slash-convert]').forEach(btn => {
   btn.addEventListener('click', () => {
    const kind = btn.dataset.slashConvert;
    this.slashBlockId = null;
    this.sendOp({type: 'block:update', pageId: btn.dataset.pageId, blockId: btn.dataset.blkId, kind, text: ''});
    this.render();
   });
  });
  s.querySelectorAll('[data-slash-finder]').forEach(btn => {
   btn.addEventListener('click', () => {
    this.slashBlockId = null;
    this.sendOp({type: 'block:update', pageId: btn.dataset.pageId, blockId: btn.dataset.blkId, text: ''});
    this.render();
    this.openFinder();
   });
  });

  // Block add/del/drag + contextmenu
  s.querySelectorAll('[data-add-blk]').forEach(btn => {
   btn.addEventListener('click', () => {
    const id = `blk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
    this.sendOp({type: 'block:add', pageId: btn.dataset.pageId, id, kind: btn.dataset.addBlk});
   });
  });
  s.querySelectorAll('[data-del-blk]').forEach(btn => {
   btn.addEventListener('click', () => {
    this.sendOp({type: 'block:delete', pageId: btn.dataset.pageId, blockId: btn.dataset.delBlk});
   });
  });
  s.querySelectorAll('[data-move-blk]').forEach(btn => {
   btn.addEventListener('click', e => {
    e.stopPropagation();
    const pageId = btn.dataset.pageId;
    const blockId = btn.dataset.moveBlk;
    const dir = Number(btn.dataset.dir) || 0;
    const page = this.doc?.pages?.[pageId];
    const blocks = page?.blocks || [];
    const curIdx = blocks.findIndex(b => b.id === blockId);
    if (curIdx < 0 || !dir) return;
    const targetIdx = Math.max(0, Math.min(blocks.length - 1, curIdx + dir));
    if (targetIdx !== curIdx) {
     this.sendOp({type: 'block:move', pageId, blockId, targetIndex: targetIdx});
    }
   });
  });
  s.querySelectorAll('[data-copy-card]').forEach(btn => {
   btn.addEventListener('click', e => {
    e.stopPropagation();
    const page = this.doc?.pages?.[btn.dataset.copyCard];
    if (page) void this.copyNotesObject({page});
   });
  });
  s.querySelectorAll('[data-copy-block]').forEach(btn => {
   btn.addEventListener('click', e => {
    e.stopPropagation();
    const page = this.doc?.pages?.[btn.dataset.pageId];
    const blk = page?.blocks?.find(b => b.id === btn.dataset.copyBlock);
    if (page && blk) void this.copyNotesObject({page, block: blk});
   });
  });
  s.querySelectorAll('[data-copy-img]').forEach(btn => {
   btn.addEventListener('click', e => {
    e.stopPropagation();
    const page = this.doc?.pages?.[btn.dataset.pageId];
    const blk = page?.blocks?.find(b => b.id === btn.dataset.copyImg);
    if (blk?.imageUrl) {
     void this.copyNotesObject({page, block: blk, imageOnly: true});
    }
   });
  });
  s.querySelectorAll('[data-copy-img-url]').forEach(btn => {
   btn.addEventListener('click', e => {
    e.stopPropagation();
    const url = btn.dataset.copyImgUrl;
    const title = btn.dataset.copyImgTitle || 'Bild';
    if (!url) return;
    void navigator.clipboard?.writeText?.(url);
    pushClipboardEntry({
     kind: 'image',
     sourceTool: 'notes',
     sourceTitle: title,
     preview: title,
     plainText: url,
     imageUrl: url,
     payload: {kind: 'image', imageUrl: url, text: title}
    });
    this.showToast(`Kopierade bild "${title}" ✓`);
   });
  });
  s.querySelectorAll('[data-n-img-enlarge]').forEach(el => {
   el.addEventListener('click', e => {
    e.stopPropagation();
    const page = this.doc?.pages?.[el.dataset.pageId];
    const blk = page?.blocks?.find(b => b.id === el.dataset.nImgEnlarge);
    if (blk?.imageUrl) {
     openMediaViewer(this.root, {src: blk.imageUrl, title: blk.text || page?.title || 'Bild', caption: blk.text || ''});
    }
   });
  });
  s.querySelectorAll('[data-n-img-align]').forEach(btn => {
   btn.addEventListener('click', e => {
    e.stopPropagation();
    this.sendOp({type: 'block:update', pageId: btn.dataset.pageId, blockId: btn.dataset.nImgAlign, align: btn.dataset.align});
   });
  });
  s.querySelectorAll('[data-n-img-step]').forEach(btn => {
   btn.addEventListener('click', e => {
    e.stopPropagation();
    const pageId = btn.dataset.pageId;
    const blockId = btn.dataset.nImgStep;
    const delta = Number(btn.dataset.delta) || 0;
    const page = this.doc?.pages?.[pageId];
    const blk = page?.blocks?.find(b => b.id === blockId);
    const frame = btn.closest('.n-img-frame');
    const curW = Math.round(blk?.w || frame?.getBoundingClientRect?.().width || 360);
    const curH = Math.round(blk?.h || frame?.querySelector('.n-img-el')?.getBoundingClientRect?.().height || 240);
    const nextW = Math.max(120, Math.min(1200, curW + delta));
    const nextH = blk?.h ? Math.max(80, Math.min(900, Math.round(curH * (nextW / Math.max(1, curW))))) : undefined;
    this.sendOp({type: 'block:update', pageId, blockId, w: nextW, ...(nextH !== undefined ? {h: nextH} : {})});
   });
  });
  s.querySelectorAll('[data-n-img-resize]').forEach(handle => {
   const blockId = handle.dataset.nImgResize;
   const pageId = handle.dataset.pageId;
   const frame = handle.closest('.n-img-frame');
   const blkEl = handle.closest('[data-blk-id]');
   if (!frame) return;
   handle.addEventListener('dblclick', e => {
    e.preventDefault();
    e.stopPropagation();
    this.sendOp({type: 'block:update', pageId, blockId, w: null, h: null});
   });
   handle.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    const imgEl = frame.querySelector('.n-img-el');
    const startW = Math.round(frame.getBoundingClientRect().width || 320);
    const startH = Math.round(imgEl?.getBoundingClientRect?.().height || frame.getBoundingClientRect().height || 200);
    const wasDraggable = blkEl?.getAttribute?.('draggable');
    if (blkEl) blkEl.draggable = false;
    frame.classList.add('is-resizing', 'has-custom-h');
    startCornerResize({
     event: e,
     startW,
     startH,
     minW: 120,
     maxW: 1200,
     minH: 80,
     maxH: 900,
     lockAspect: true,
     onPreview: ({w, h}) => {
      frame.style.width = `${w}px`;
      if (imgEl) imgEl.style.height = `${h}px`;
     },
     onCommit: ({w, h, changed}) => {
      frame.classList.remove('is-resizing');
      if (blkEl && wasDraggable !== null && wasDraggable !== undefined) {
       blkEl.setAttribute('draggable', wasDraggable);
      }
      if (changed) {
       this.sendOp({type: 'block:update', pageId, blockId, w, h});
      }
     }
    });
   });
  });
  s.querySelectorAll('.n-quick-img').forEach(img => {
   img.addEventListener('click', e => {
    e.stopPropagation();
    const src = img.getAttribute('src') || img.src;
    if (src) openMediaViewer(this.root, {src, title: img.alt || 'Bild'});
   });
  });
  s.querySelectorAll('.n-card-img').forEach(img => {
   img.addEventListener('dblclick', e => {
    e.stopPropagation();
    const src = img.getAttribute('src') || img.src;
    if (src) openMediaViewer(this.root, {src, title: img.alt || 'Bild'});
   });
  });
  s.querySelectorAll('.n-block[data-blk-id]').forEach(blkEl => {
   blkEl.addEventListener('click', e => {
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey) {
     if (e.target.closest('button, a[href], input[type="checkbox"], select')) return;
     const inpEl = e.target.closest('input, textarea');
     if (inpEl && inpEl.selectionStart !== inpEl.selectionEnd) return;
     const selText = this.root?.getSelection?.()?.toString?.() || globalThis.getSelection?.()?.toString?.() || '';
     if (selText.trim()) return;
     e.preventDefault();
     e.stopPropagation();
     const page = this.doc?.pages?.[blkEl.dataset.pageId];
     const blkId = blkEl.dataset.blkId;
     const targetBlocks =
      this.selectedBlockIds.has(blkId) && this.selectedBlockIds.size > 1
       ? (page?.blocks || []).filter(b => this.selectedBlockIds.has(b.id))
       : [page?.blocks?.find(b => b.id === blkId)].filter(Boolean);
     if (page && targetBlocks.length) {
      void this.copyNotesObject({page, blocks: targetBlocks});
      flashCopiedElement(blkEl);
     }
     return;
    }
    if (e.shiftKey && !e.target.closest('input, textarea, select, [contenteditable]')) {
     e.preventDefault();
     e.stopPropagation();
     this.selectedBlockIds = toggleSelection(this.selectedBlockIds, blkEl.dataset.blkId, {additive: true});
     this.render();
    }
   });
   blkEl.addEventListener('dragstart', e => {
    this.dragBlockId = blkEl.dataset.blkId;
    const page = this.doc.pages?.[blkEl.dataset.pageId];
    const blk = page?.blocks?.find(x => x.id === this.dragBlockId);
    if (blk && e.dataTransfer) {
     const items = pageToTransferItems({...page, blocks: [blk]}, this.roomId);
     e.dataTransfer.setData(TRANSFER_MIME, JSON.stringify({sourceTool: 'notes', sourceRoomId: this.roomId, items}));
     e.dataTransfer.effectAllowed = 'copyMove';
    }
   });
   blkEl.addEventListener('dragover', e => {
    if (this.dragBlockId && this.dragBlockId !== blkEl.dataset.blkId) e.preventDefault();
   });
   blkEl.addEventListener('drop', e => {
    if (!this.dragBlockId || this.dragBlockId === blkEl.dataset.blkId) return;
    e.preventDefault();
    e.stopPropagation();
    const page = this.doc.pages?.[blkEl.dataset.pageId];
    const targetIdx = page?.blocks?.findIndex(x => x.id === blkEl.dataset.blkId) ?? 0;
    const fromId = this.dragBlockId;
    this.dragBlockId = null;
    this.sendOp({type: 'block:move', pageId: blkEl.dataset.pageId, blockId: fromId, targetIndex: targetIdx});
   });
   blkEl.addEventListener('contextmenu', e => {
    if (e.target.closest('input, textarea, select')) return;
    e.preventDefault();
    e.stopPropagation();
    const page = this.doc.pages?.[blkEl.dataset.pageId];
    const blk = page?.blocks?.find(x => x.id === blkEl.dataset.blkId);
    if (page) this.openSendContextMenu(e.clientX, e.clientY, {page, block: blk});
   });
  });

  // Double-click empty area creates default paragraph block (Notebook) or new card (Keep)
  const mainEl = s.querySelector('.n-main');
  if (mainEl) {
   mainEl.addEventListener('dblclick', e => {
    const target = e.target instanceof Element ? e.target : null;
    if (!target || !this.doc) return;
    if (
     target.closest(
      'button, input, textarea, select, label, a, [contenteditable], .n-block, .n-card, [data-quick-form], .n-page-header, .n-add-block-bar, .n-compact-nav, .n-sidebar, .n-keep-sec-bar, .n-keep-section-label, .n-modal-backdrop, .n-modal'
     )
    ) {
     return;
    }
    if ((this.doc.viewMode || 'keep') === 'notebook') {
     const page = this.doc.pages?.[this.doc.activePageId];
     if (!page || !canEditNotes(this.doc, this.me, page)) return;
     const newId = `blk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
     this.sendOp({type: 'block:add', pageId: page.id, id: newId, kind: 'paragraph', text: ''});
     requestAnimationFrame(() => {
      this.root.querySelector(`[data-ce-blk="${newId}"]`)?.focus();
     });
     return;
    }
    if (canAddNotes(this.doc, this.me)) {
     this.createQuickNewPage();
    }
   });
  }

  // Smart clipboard paste inside active Notebook page (creates checklist/table block even if a table already exists)
  const editorEl = s.querySelector('.n-editor');
  if (editorEl) {
   editorEl.addEventListener('paste', e => {
    if (e.target.closest('input, textarea, select, [data-tbl-hdr], [data-tbl-cell], [data-chk-edit-id], [data-chk-owner-id]')) return;
    const raw = e.clipboardData?.getData('text/plain') || '';
    if (!raw.trim()) return;
    const activePage = this.doc.pages?.[this.doc.activePageId];
    if (!activePage || !canEditNotes(this.doc, this.me, activePage)) return;
    const isChecklist = looksLikeChecklist(raw);
    const tbl = !isChecklist && (raw.includes('\t') || raw.includes('|') || (raw.includes('\n') && raw.includes(','))) ? parseAnyDataToTable(raw) : null;
    const isStructuredTbl = Boolean(tbl && tbl.rows.length >= 1 && (tbl.headers.length >= 2 || raw.includes('|') || raw.includes('\t')));
    if (!isChecklist && !isStructuredTbl) return;
    e.preventDefault();
    e.stopPropagation();
    const ceBlk = e.target.closest('[data-ce-blk]');
    const newId = `blk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
    const payload = isChecklist
     ? {kind: 'checklist', items: parseChecklistText(raw)}
     : {kind: 'table', headers: tbl.headers.map(safeCell), rows: tbl.rows.map(r => r.map(safeCell))};
    if (ceBlk && !ceBlk.innerText.trim()) {
     this.sendOp({type: 'block:update', pageId: activePage.id, blockId: ceBlk.dataset.ceBlk, ...payload});
     this.render();
    } else {
     this.sendOp({type: 'block:add', pageId: activePage.id, id: newId, ...payload});
    }
    this.showToast(isChecklist ? 'Checklista inklistrad ✓' : 'Tabell inklistrad ✓');
   });
  }

  // Checklist <-> Table
  s.querySelectorAll('[data-add-chk]').forEach(btn => {
   btn.addEventListener('click', () => {
    const itemId = `chk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
    this.sendOp({type: 'block:addCheckItem', pageId: btn.dataset.pageId, blockId: btn.dataset.addChk, itemId, text: ''});
    requestAnimationFrame(() => this.root.querySelector(`[data-chk-edit-id="${itemId}"]`)?.focus());
   });
  });
  s.querySelectorAll('[data-chk-to-table]').forEach(btn => {
   btn.addEventListener('click', () => {
    const page = this.doc.pages?.[btn.dataset.pageId];
    const blk = page?.blocks?.find(b => b.id === btn.dataset.chkToTable);
    if (!blk) return;
    const tbl = checklistToTable(blk.items || []);
    this.sendOp({type: 'block:update', pageId: btn.dataset.pageId, blockId: blk.id, kind: 'table', headers: tbl.headers, rows: tbl.rows});
    this.render();
   });
  });
  s.querySelectorAll('[data-tbl-to-chk]').forEach(btn => {
   btn.addEventListener('click', () => {
    const page = this.doc.pages?.[btn.dataset.pageId];
    const blk = page?.blocks?.find(b => b.id === btn.dataset.tblToChk);
    if (!blk) return;
    const items = tableToChecklistItems(blk.headers || [], blk.rows || []);
    this.sendOp({type: 'block:update', pageId: btn.dataset.pageId, blockId: blk.id, kind: 'checklist', items});
    this.render();
   });
  });
  s.querySelectorAll('[data-tbl-hdr]').forEach(inp => {
   const key = `tblHdr:${inp.dataset.tblHdr}`;
   inp.addEventListener('input', () => {
    const page = this.doc.pages?.[inp.dataset.pageId];
    const blk = page?.blocks?.find(b => b.id === inp.dataset.tblHdr);
    if (!blk) return;
    const headers = [...(blk.headers || []).map(safeCell)];
    headers[Number(inp.dataset.col)] = inp.value;
    this.scheduleTextOp(key, {type: 'block:update', pageId: inp.dataset.pageId, blockId: blk.id, headers});
   });
   inp.addEventListener('blur', () => this.flushTextOps(key));
  });
  s.querySelectorAll('[data-tbl-cell]').forEach(inp => {
   const key = `tblCell:${inp.dataset.tblCell}`;
   const resolveCellSaveValue = () => {
    const raw = inp.dataset.rawVal ?? '';
    return raw && inp.value === humanizeNotesText(raw) ? raw : inp.value;
   };
   inp.addEventListener('input', () => {
    const page = this.doc.pages?.[inp.dataset.pageId];
    const blk = page?.blocks?.find(b => b.id === inp.dataset.tblCell);
    if (!blk) return;
    inp.dataset.rawVal = inp.value;
    const rows = (blk.rows || []).map(r => r.map(safeCell));
    rows[Number(inp.dataset.row)][Number(inp.dataset.col)] = inp.value;
    this.scheduleTextOp(key, {type: 'block:update', pageId: inp.dataset.pageId, blockId: blk.id, rows});
   });
   inp.addEventListener('keydown', e => {
    const page = this.doc.pages?.[inp.dataset.pageId];
    const blk = page?.blocks?.find(b => b.id === inp.dataset.tblCell);
    if (!blk) return;
    const headers = blk.headers || [];
    const rows = (blk.rows || []).map(r => r.map(safeCell));
    const ri = Number(inp.dataset.row);
    const ci = Number(inp.dataset.col);
    if (e.key === 'Tab' && !e.shiftKey && ri === rows.length - 1 && ci === headers.length - 1) {
     e.preventDefault();
     e.stopPropagation();
     rows[ri][ci] = resolveCellSaveValue();
     rows.push(headers.map(() => ''));
     this.flushTextOps(key);
     this.sendOp({type: 'block:update', pageId: inp.dataset.pageId, blockId: blk.id, rows});
     this.render();
     requestAnimationFrame(() => this.root.querySelector(`[data-tbl-cell="${blk.id}"][data-row="${ri + 1}"][data-col="0"]`)?.focus());
    } else if (e.key === 'Enter' && !e.shiftKey) {
     e.preventDefault();
     e.stopPropagation();
     rows[ri][ci] = resolveCellSaveValue();
     this.flushTextOps(key);
     if (ri + 1 >= rows.length) {
      rows.push(headers.map(() => ''));
      this.sendOp({type: 'block:update', pageId: inp.dataset.pageId, blockId: blk.id, rows});
      this.render();
     } else {
      this.sendOp({type: 'block:update', pageId: inp.dataset.pageId, blockId: blk.id, rows});
     }
     requestAnimationFrame(() => this.root.querySelector(`[data-tbl-cell="${blk.id}"][data-row="${ri + 1}"][data-col="${ci}"]`)?.focus());
    }
   });
   inp.addEventListener('blur', () => this.flushTextOps(key));
  });
  s.querySelectorAll('[data-tbl-ghost]').forEach(inp => {
   const commitGhost = nextColDelta => {
    const page = this.doc.pages?.[inp.dataset.pageId];
    const blk = page?.blocks?.find(b => b.id === inp.dataset.tblGhost);
    if (!blk) return;
    const headers = blk.headers || [];
    const rows = (blk.rows || []).map(r => r.map(safeCell));
    const ci = Number(inp.dataset.col);
    const nextRi = rows.length;
    rows.push(headers.map((_, idx) => (idx === ci ? inp.value : '')));
    this.sendOp({type: 'block:update', pageId: inp.dataset.pageId, blockId: blk.id, rows});
    this.render();
    requestAnimationFrame(() => {
     const targetCol = Math.min(headers.length - 1, ci + nextColDelta);
     this.root.querySelector(`[data-tbl-cell="${blk.id}"][data-row="${nextRi}"][data-col="${targetCol}"]`)?.focus();
    });
   };
   inp.addEventListener('keydown', e => {
    if (e.key === 'Enter' || (e.key === 'Tab' && !e.shiftKey && inp.value.trim() !== '')) {
     e.preventDefault();
     e.stopPropagation();
     commitGhost(e.key === 'Tab' ? 1 : 0);
    }
   });
   inp.addEventListener('blur', () => {
    if (inp.value.trim() !== '') commitGhost(0);
   });
  });
  s.querySelectorAll('[data-tbl-add-row]').forEach(btn => {
   btn.addEventListener('click', () => {
    const page = this.doc.pages?.[btn.dataset.pageId];
    const blk = page?.blocks?.find(b => b.id === btn.dataset.tblAddRow);
    if (!blk) return;
    const nextRowIdx = (blk.rows || []).length;
    const rows = [...(blk.rows || []).map(r => r.map(safeCell)), (blk.headers || []).map(() => '')];
    this.sendOp({type: 'block:update', pageId: btn.dataset.pageId, blockId: blk.id, rows});
    this.render();
    requestAnimationFrame(() => {
     this.root.querySelector(`[data-tbl-cell="${blk.id}"][data-row="${nextRowIdx}"][data-col="0"]`)?.focus();
    });
   });
  });
  s.querySelectorAll('[data-tbl-add-col]').forEach(btn => {
   btn.addEventListener('click', () => {
    const page = this.doc.pages?.[btn.dataset.pageId];
    const blk = page?.blocks?.find(b => b.id === btn.dataset.tblAddCol);
    if (!blk) return;
    const nextColIdx = (blk.headers || []).length;
    const headers = [...(blk.headers || []).map(safeCell), `Kol ${nextColIdx + 1}`];
    const rows = (blk.rows || []).map(r => [...r.map(safeCell), '']);
    this.sendOp({type: 'block:update', pageId: btn.dataset.pageId, blockId: blk.id, headers, rows});
    this.render();
    requestAnimationFrame(() => {
     const hdr = this.root.querySelector(`[data-tbl-hdr="${blk.id}"][data-col="${nextColIdx}"]`);
     hdr?.focus();
     hdr?.select();
    });
   });
  });
  s.querySelectorAll('[data-tbl-del-row]').forEach(btn => {
   btn.addEventListener('click', () => {
    const page = this.doc.pages?.[btn.dataset.pageId];
    const blk = page?.blocks?.find(b => b.id === btn.dataset.tblDelRow);
    if (!blk || (blk.rows || []).length <= 1) return;
    const ri = Number(btn.dataset.row);
    const rows = (blk.rows || []).filter((_, idx) => idx !== ri);
    this.sendOp({type: 'block:update', pageId: btn.dataset.pageId, blockId: blk.id, rows});
    this.render();
   });
  });
  s.querySelectorAll('[data-tbl-del-col]').forEach(btn => {
   btn.addEventListener('click', () => {
    const page = this.doc.pages?.[btn.dataset.pageId];
    const blk = page?.blocks?.find(b => b.id === btn.dataset.tblDelCol);
    if (!blk || (blk.headers || []).length <= 1) return;
    const ci = Number(btn.dataset.col);
    const headers = (blk.headers || []).filter((_, idx) => idx !== ci);
    const rows = (blk.rows || []).map(r => r.filter((_, idx) => idx !== ci));
    this.sendOp({type: 'block:update', pageId: btn.dataset.pageId, blockId: blk.id, headers, rows});
    this.render();
   });
  });

  // Data source sync
  s.querySelectorAll('[data-ds-type]').forEach(sel => {
   sel.addEventListener('change', () => {
    const page = this.doc.pages?.[sel.dataset.pageId];
    const blk = page?.blocks?.find(b => b.id === sel.dataset.dsType);
    if (!blk) return;
    this.sendOp({
     type: 'block:update',
     pageId: sel.dataset.pageId,
     blockId: blk.id,
     sourceConfig: {...(blk.sourceConfig || {}), sourceType: sel.value, label: sel.options[sel.selectedIndex]?.text || sel.value}
    });
    this.render();
   });
  });
  s.querySelectorAll('[data-ds-sync]').forEach(btn => {
   btn.addEventListener('click', () => {
    const page = this.doc.pages?.[btn.dataset.pageId];
    const blk = page?.blocks?.find(b => b.id === btn.dataset.dsSync);
    if (blk) this.refreshDataSource(btn.dataset.pageId, blk);
   });
  });

  // Send to Deck / Board / Mind
  s.querySelectorAll('[data-send-page]').forEach(btn => {
   btn.addEventListener('click', e => {
    e.stopPropagation();
    const page = this.doc.pages?.[btn.dataset.sendPage];
    if (page) this.emitTransfer(btn.dataset.target, pageToTransferItems(page, this.roomId));
   });
  });
  s.querySelectorAll('[data-send-blk]').forEach(btn => {
   btn.addEventListener('click', () => {
    const page = this.doc.pages?.[btn.dataset.pageId];
    const blk = page?.blocks?.find(b => b.id === btn.dataset.sendBlk);
    if (page && blk) this.emitTransfer(btn.dataset.target, pageToTransferItems({...page, blocks: [blk]}, this.roomId));
   });
  });

  // Topbar modals & theme picker
  s.querySelector('[data-action="theme-pop"]')?.addEventListener('click', e => {
   e.stopPropagation();
   this.themePopOpen = !this.themePopOpen;
   this.render();
  });
  s.querySelectorAll('[data-notes-theme-opt]').forEach(btn => {
   btn.addEventListener('click', e => {
    e.stopPropagation();
    this.setThemeInstant(btn.dataset.notesThemeOpt);
   });
  });
  s.querySelector('[data-action="undo"]')?.addEventListener('click', () => void this.undo());
  s.querySelector('[data-action="redo"]')?.addEventListener('click', () => void this.redo());
  s.querySelector('[data-action="save"]')?.addEventListener('click', () => void this.saveNow());
  s.querySelector('[data-action="finder"]')?.addEventListener('click', () => this.openFinder());
  s.querySelector('[data-action="search"]')?.addEventListener('click', () => this.openSearch());
  s.querySelector('[data-action="qr"]')?.addEventListener('click', () => this.openNotesQrModal());
  s.querySelector('[data-action="send-menu"]')?.addEventListener('click', e => {
   const page = this.doc.pages?.[this.doc.activePageId] || Object.values(this.doc.pages || {}).find(p => !p.archived);
   if (!page) return;
   const r = e.currentTarget.getBoundingClientRect();
   this.openSendContextMenu(r.left, r.bottom + 6, {page});
  });
  s.querySelector('[data-action="paste-data"]')?.addEventListener('click', () => {
   this.modalKind = 'paste-data';
   this.render();
  });
  s.querySelector('[data-action="facilitate"]')?.addEventListener('click', () => {
   this.modalKind = 'facilitate';
   this.render();
  });
  s.querySelector('[data-action="report"]')?.addEventListener('click', () => {
   this.modalKind = 'report';
   this.render();
  });

  // Modal actions
  s.querySelectorAll('[data-close-modal]').forEach(el => {
   el.addEventListener('click', () => {
    this.modalKind = null;
    this.render();
   });
  });
  s.querySelector('[data-stop-modal]')?.addEventListener('click', e => e.stopPropagation());

  s.querySelectorAll('[data-import-as]').forEach(btn => {
   btn.addEventListener('click', () => {
    const raw = s.querySelector('#n-paste-input')?.value || '';
    const intoActive = Boolean(s.querySelector('#n-paste-into-active')?.checked);
    const activePage = this.doc.pages?.[this.doc.activePageId];
    let block;
    if (btn.dataset.importAs === 'checklist') {
     if (looksLikeChecklist(raw) || (!raw.includes(',') && !raw.includes('\t') && !raw.includes('|'))) {
      block = {kind: 'checklist', items: parseChecklistText(raw)};
     } else {
      const tbl = parseAnyDataToTable(raw);
      block = {kind: 'checklist', items: tableToChecklistItems(tbl.headers, tbl.rows)};
     }
    } else {
     const tbl = parseAnyDataToTable(raw);
     block = {kind: 'table', headers: tbl.headers.map(safeCell), rows: tbl.rows.map(r => r.map(safeCell))};
    }
    this.modalKind = null;
    if (intoActive && activePage) {
     const id = `blk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
     this.sendOp({type: 'block:add', pageId: activePage.id, id, ...block});
    } else {
     const pageId = `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
     this.sendOp({
      type: 'page:add',
      id: pageId,
      title: `Importerad ${btn.dataset.importAs === 'checklist' ? 'checklista' : 'tabell'}`,
      sectionId: this.doc.activeSectionId,
      blocks: [block]
     });
    }
    this.showToast('Data importerad!');
   });
  });

  s.querySelectorAll('[data-timer-min]').forEach(btn => {
   btn.addEventListener('click', () => {
    const mins = Number(btn.dataset.timerMin);
    this.sendOp({
     type: 'note:setTimer',
     timer: mins > 0 ? {endsAt: Date.now() + mins * 60000, durationMs: mins * 60000, label: `${mins} min`} : null
    });
   });
  });

  s.querySelector('[data-save-fac]')?.addEventListener('click', () => {
   const editMode = s.querySelector('#n-fac-perm')?.value || 'collab';
   const theme = s.querySelector('#n-fac-theme')?.value || 'space';
   const preset = s.querySelector('#n-fac-wm-preset')?.value || 'none';
   const text = s.querySelector('#n-fac-wm-text')?.value || '';
   this.sendOp({type: 'note:setPermissions', editMode});
   this.sendOp({type: 'note:setTheme', theme});
   this.sendOp({type: 'note:setWatermark', watermark: {preset, text}});
   this.modalKind = null;
   this.render();
  });

  s.querySelectorAll('[data-rep-tab]').forEach(btn => {
   btn.addEventListener('click', () => {
    this.reportTab = btn.dataset.repTab;
    this.render();
   });
  });
  s.querySelector('[data-copy-report]')?.addEventListener('click', () => {
   const text = this.reportTab === 'md' ? notesToMarkdown(this.doc) : notesToHtml(this.doc);
   navigator.clipboard?.writeText?.(text);
   this.showToast('Rapport kopierad!');
  });
  s.querySelector('[data-copy-transfer]')?.addEventListener('click', () => {
   navigator.clipboard?.writeText?.(JSON.stringify(this.pendingTransfer, null, 2));
   this.modalKind = null;
   this.showToast('JSON kopierad!');
  });
  s.querySelector('[data-post-transfer]')?.addEventListener('click', async () => {
   const room = s.querySelector('#n-target-room')?.value?.trim();
   if (!room || !this.pendingTransfer) return;
   this.dispatchEvent(
    new CustomEvent('studio-remote-transfer', {
     bubbles: true,
     composed: true,
     detail: {...this.pendingTransfer, targetRoomId: room}
    })
   );
   this.modalKind = null;
   this.showToast(`Skickat till rum ${room}`);
  });
 }

 renderBulkBar() {
  const wrap = this.shell?.querySelector('.n-bulk-wrap');
  if (!wrap) return;
  const viewMode = this.doc?.viewMode || 'keep';
  const ids = viewMode === 'keep' ? [...this.selectedIds].filter(id => this.doc?.pages?.[id]) : [...this.selectedBlockIds];
  if (ids.length < 2) {
   wrap.hidden = true;
   wrap.innerHTML = '';
   return;
  }
  const catalog = this._graphCatalog;
  const blockHasPersonChips = blk =>
   Boolean(blk && (textHasPersonChips(blk.text, {catalog}) || (Array.isArray(blk.items) && blk.items.some(it => textHasPersonChips(it?.text, {catalog})))));
  let hasPersonChips = false;
  if (viewMode === 'keep') {
   hasPersonChips = ids.some(pid => {
    const p = this.doc?.pages?.[pid];
    return p && canEditNotes(this.doc, this.me, p) && (p.blocks || []).some(blockHasPersonChips);
   });
  } else {
   const activePage = this.doc?.pages?.[this.doc?.activePageId];
   if (activePage && canEditNotes(this.doc, this.me, activePage)) {
    hasPersonChips = ids.some(bid => blockHasPersonChips((activePage.blocks || []).find(b => b.id === bid)));
   }
  }
  const personSelectHtml = hasPersonChips
   ? `<select class="suite-bulk-btn" data-bulk-person-view aria-label="Byt visningsläge på personer" title="Byt visningsläge för alla personer i markerade objekt"><option value="">Personer: @Handle ▾</option>${PERSON_CHIP_VIEWS.map(v => `<option value="${v}">${escHtml(PERSON_CHIP_VIEW_LABELS[v])}</option>`).join('')}</select>`
   : '';
  const actions = [
   {id: 'to-board', label: '-> Board', title: 'Skicka markerade till Board'},
   {id: 'to-deck', label: '-> Deck', title: 'Skicka markerade till Deck'},
   {id: 'delete', label: 'Ta bort', danger: true, title: 'Ta bort markerade'}
  ];
  wrap.hidden = false;
  wrap.innerHTML = `<div class="suite-bulk-bar">${renderBulkBarHtml({
   count: ids.length,
   unitLabel: viewMode === 'keep' ? 'kort markerade' : 'block markerade',
   palette: viewMode === 'keep' ? getThemePalette(this.activeThemeId()) : [],
   actions
  })}${personSelectHtml}</div>`;
  wrap.onchange = e => {
   const sel = e.target.closest('[data-bulk-person-view]');
   if (!sel) return;
   e.stopPropagation();
   const nextView = sel.value;
   sel.value = '';
   if (!nextView) return;
   const targetPages =
    viewMode === 'keep'
     ? ids.map(pid => this.doc?.pages?.[pid]).filter(p => p && canEditNotes(this.doc, this.me, p))
     : [this.doc?.pages?.[this.doc?.activePageId]].filter(p => p && canEditNotes(this.doc, this.me, p));
   const ops = [];
   for (const page of targetPages) {
    const blocks = viewMode === 'keep' ? page.blocks || [] : (page.blocks || []).filter(b => ids.includes(b.id));
    for (const blk of blocks) {
     if (typeof blk.text === 'string' && blk.text) {
      const nextText = rewritePersonViewsInText(blk.text, nextView, {catalog});
      if (nextText !== blk.text) ops.push({type: 'block:update', pageId: page.id, blockId: blk.id, text: nextText});
     }
     for (const it of blk.items || []) {
      if (typeof it?.text === 'string' && it.text) {
       const nextItText = rewritePersonViewsInText(it.text, nextView, {catalog});
       if (nextItText !== it.text) {
        ops.push({
         type: blk.kind === 'bullets' ? 'block:updateBulletItem' : 'block:updateCheckItem',
         pageId: page.id,
         blockId: blk.id,
         itemId: it.id,
         text: nextItText
        });
       }
      }
     }
    }
   }
   if (!ops.length) return;
   if (typeof this.rt?.batch === 'function') {
    void this.rt.batch(ops, {label: 'Byt visningsläge på personer'});
   } else {
    for (const op of ops) this.sendOp(op);
    this.render();
   }
  };
  wrap.onclick = e => {
   e.stopPropagation();
   const color = e.target.closest('[data-bulk-color]')?.dataset.bulkColor;
   if (color && viewMode === 'keep') {
    for (const pid of ids) this.sendOp({type: 'page:setColor', pageId: pid, color});
    return;
   }
   const act = e.target.closest('[data-bulk-act]')?.dataset.bulkAct;
   if (!act) return;
   if (act === 'clear') {
    this.selectedIds = new Set();
    this.selectedBlockIds = new Set();
    this.render();
   } else if (act === 'delete') {
    if (viewMode === 'keep') {
     for (const pid of ids) this.sendOp({type: 'page:archive', pageId: pid});
     this.selectedIds = new Set();
    } else {
     const pageId = this.doc?.activePageId;
     if (pageId) for (const bid of ids) this.sendOp({type: 'block:delete', pageId, blockId: bid});
     this.selectedBlockIds = new Set();
    }
    this.render();
   } else if (act === 'to-board' || act === 'to-deck') {
    const targetTool = act === 'to-board' ? 'whiteboard' : 'deck';
    const items = [];
    if (viewMode === 'keep') {
     for (const pid of ids) {
      const p = this.doc?.pages?.[pid];
      if (p) items.push(...pageToTransferItems(p, this.roomId));
     }
    } else {
     const page = this.doc?.pages?.[this.doc?.activePageId];
     for (const bid of ids) {
      const b = page?.blocks?.find(x => x.id === bid);
      if (b) items.push(...pageToTransferItems({...page, blocks: [b]}, this.roomId));
     }
    }
    this.sendTransfer(targetTool, 'copy', items);
    this.showToast(`${items.length} objekt skickade.`);
   }
  };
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

 revertListBlockToParagraph({pageId, blockId, itemId, currentValue = '', act = null}) {
  const page = this.doc?.pages?.[pageId];
  const blk = page?.blocks?.find(b => b.id === blockId);
  if (!blk) return false;
  const resolved =
   act ||
   resolveListBackspaceAction({
    items: blk.items || [],
    itemId,
    value: currentValue,
    selectionStart: 0,
    selectionEnd: 0,
    lastAutoConverted: this._lastAutoConverted,
    pageId,
    blockId
   });
  if (resolved.action !== 'revert-to-paragraph') return false;
  this._lastAutoConverted = null;
  if (resolved.suppressTrigger) {
   this._suppressedAutoListBlocks.add(`${blockId}:${resolved.suppressTrigger}`);
  }
  this.textSync?.clear?.();
  this._crdtMap.delete(`${pageId}:${blockId}`);
  this.sendOp({type: 'block:update', pageId, blockId, kind: 'paragraph', text: resolved.text});
  requestAnimationFrame(() => {
   const ce = this.root.querySelector(`[data-ce-blk="${blockId}"][data-page-id="${pageId}"]`);
   if (!ce) return;
   ce.focus();
   try {
    const sel = this.root?.getSelection?.() || globalThis.getSelection?.();
    const range = document.createRange();
    range.selectNodeContents(ce);
    range.collapse(!resolved.caretAtEnd);
    sel?.removeAllRanges?.();
    sel?.addRange?.(range);
   } catch {
    // ignore selection errors
   }
  });
  return true;
 }

 bindBlockLiveAndListEvents(container) {
  if (!container) return;
  container.querySelectorAll('[data-live-jump-blk]').forEach(btn => {
   btn.addEventListener('click', e => {
    e.stopPropagation();
    this.openLiveSourceForBlock(btn.dataset.pageId, btn.dataset.liveJumpBlk);
   });
  });
  container.querySelectorAll('[data-live-unlink-blk]').forEach(btn => {
   btn.addEventListener('click', e => {
    e.stopPropagation();
    this.unlinkLiveBlock(btn.dataset.pageId, btn.dataset.liveUnlinkBlk);
   });
  });

  // Punktlistor (bullets)
  container.querySelectorAll('[data-bul-edit-id]').forEach(inp => {
   const key = `bul:${inp.dataset.bulEditId}`;
   const pageId = inp.dataset.bulEditPage;
   const blockId = inp.dataset.bulEditBlock;
   const itemId = inp.dataset.bulEditId;
   inp.addEventListener('input', () => {
    if (this._lastAutoConverted?.blockId === blockId) {
     this._lastAutoConverted = null;
    }
    this.scheduleTextOp(key, {
     type: 'block:updateBulletItem',
     pageId,
     blockId,
     itemId,
     text: inp.value
    });
   });
   inp.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.shiftKey) {
     e.preventDefault();
     e.stopPropagation();
     if (this._lastAutoConverted?.blockId === blockId) {
      this._lastAutoConverted = null;
     }
     this.flushTextOps(key);
     const page = this.doc.pages?.[pageId];
     const blk = page?.blocks?.find(b => b.id === blockId);
     const list = blk?.items || [];
     const idx = list.findIndex(it => it.id === itemId);
     if (inp.value === '' && list.length > 1 && idx === list.length - 1) {
      this.sendOp({type: 'block:deleteBulletItem', pageId, blockId, itemId});
      const blkIdx = (page?.blocks || []).findIndex(b => b.id === blockId);
      const newParaId = `blk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
      this.sendOp({type: 'block:add', pageId, id: newParaId, kind: 'paragraph', text: '', index: blkIdx >= 0 ? blkIdx + 1 : undefined});
      requestAnimationFrame(() => {
       this.root.querySelector(`[data-ce-blk="${newParaId}"]`)?.focus();
      });
      return;
     }
     const newItemId = `bul_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
     this.sendOp({
      type: 'block:addBulletItem',
      pageId,
      blockId,
      itemId: newItemId,
      afterItemId: itemId,
      text: ''
     });
     requestAnimationFrame(() => {
      this.root.querySelector(`[data-bul-edit-id="${newItemId}"]`)?.focus();
     });
     return;
    }
    if (e.key === 'Backspace') {
     const page = this.doc.pages?.[pageId];
     const blk = page?.blocks?.find(b => b.id === blockId);
     const act = resolveListBackspaceAction({
      items: blk?.items || [],
      itemId,
      value: inp.value,
      selectionStart: inp.selectionStart ?? inp.value.length,
      selectionEnd: inp.selectionEnd ?? inp.value.length,
      lastAutoConverted: this._lastAutoConverted,
      pageId,
      blockId
     });
     if (act.action === 'revert-to-paragraph') {
      e.preventDefault();
      e.stopPropagation();
      this.flushTextOps(key);
      this.revertListBlockToParagraph({pageId, blockId, itemId, currentValue: inp.value, act});
      return;
     }
     if (act.action === 'delete-item') {
      e.preventDefault();
      e.stopPropagation();
      this.flushTextOps(key);
      this.sendOp({type: 'block:deleteBulletItem', pageId, blockId, itemId});
      requestAnimationFrame(() => {
       const prevEl = act.focusItemId ? this.root.querySelector(`[data-bul-edit-id="${act.focusItemId}"]`) : null;
       prevEl?.focus();
       if (prevEl && typeof prevEl.setSelectionRange === 'function') {
        prevEl.setSelectionRange(prevEl.value.length, prevEl.value.length);
       }
      });
     }
    }
   });
   inp.addEventListener('paste', e => {
    const raw = e.clipboardData?.getData('text/plain') || '';
    if (!raw.includes('\n')) return;
    const lines = raw
     .split(/\r?\n/)
     .map(l => l.trim().replace(/^[-*•]\s+/, ''))
     .filter(Boolean);
    if (!lines.length) return;
    e.preventDefault();
    e.stopPropagation();
    this.flushTextOps(key);
    let afterId = itemId;
    if (!inp.value.trim()) {
     const first = lines.shift();
     this.sendOp({type: 'block:updateBulletItem', pageId, blockId, itemId: afterId, text: first});
    }
    for (const lineText of lines) {
     const nextId = `bul_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
     this.sendOp({type: 'block:addBulletItem', pageId, blockId, itemId: nextId, afterItemId: afterId, text: lineText});
     afterId = nextId;
    }
   });
   inp.addEventListener('blur', () => this.flushTextOps(key));
  });

  container.querySelectorAll('[data-del-bul]').forEach(btn => {
   btn.addEventListener('click', () => {
    this.sendOp({
     type: 'block:deleteBulletItem',
     pageId: btn.dataset.pageId,
     blockId: btn.dataset.delBul,
     itemId: btn.dataset.itemId
    });
   });
  });
  container.querySelectorAll('[data-add-bul]').forEach(btn => {
   btn.addEventListener('click', () => {
    const itemId = `bul_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
    this.sendOp({type: 'block:addBulletItem', pageId: btn.dataset.pageId, blockId: btn.dataset.addBul, itemId, text: ''});
    requestAnimationFrame(() => this.root.querySelector(`[data-bul-edit-id="${itemId}"]`)?.focus());
   });
  });
  container.querySelectorAll('[data-bul-to-chk]').forEach(btn => {
   btn.addEventListener('click', () => {
    const page = this.doc.pages?.[btn.dataset.pageId];
    const blk = page?.blocks?.find(b => b.id === btn.dataset.bulToChk);
    if (!blk) return;
    const items = (blk.items || []).map(it => ({
     id: it.id || `chk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
     text: safeCell(it.text),
     done: false,
     owner: '',
     deadline: ''
    }));
    this.sendOp({type: 'block:update', pageId: btn.dataset.pageId, blockId: blk.id, kind: 'checklist', items});
    this.render();
   });
  });
 }

 bindEventsForContainer(container) {
  if (!container) return;
  container.querySelectorAll('[data-ce-blk]').forEach(ce => {
   const key = `blk:${ce.dataset.ceBlk}`;
   const pageId = ce.dataset.pageId;
   const blockId = ce.dataset.ceBlk;
   const crdtKey = `${pageId}:${blockId}`;

   attachRefPicker(ce, {
    server: this.server,
    getHeaders: () => this.graphHeaders(),
    shadowRoot: this.root,
    enableSlash: true,
    onOpenFinder: () => this.openFinder(),
    onOpenView: view => {
     this.dispatchEvent(new CustomEvent('concept-open-view', {bubbles: true, composed: true, detail: {view}}));
    },
    onInsertImage: item => {
     if (!pageId || !item?.url) return;
     const page = this.doc?.pages?.[pageId];
     const idx = page?.blocks ? page.blocks.findIndex(b => b.id === blockId) : -1;
     const imgId = `blk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
     this.sendOp({
      type: 'block:add',
      pageId,
      id: imgId,
      kind: 'image',
      imageUrl: item.url,
      text: item.title || 'Bild',
      index: idx >= 0 ? idx + 1 : undefined
     });
    },
    onUploadImage: async file => {
     const uploaded = await this.uploadWorkspaceImage(file);
     if (!uploaded || !pageId) return;
     const page = this.doc?.pages?.[pageId];
     const idx = page?.blocks ? page.blocks.findIndex(b => b.id === blockId) : -1;
     const imgId = `blk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
     this.sendOp({
      type: 'block:add',
      pageId,
      id: imgId,
      kind: 'image',
      imageUrl: uploaded.url,
      text: uploaded.title || 'Bild',
      index: idx >= 0 ? idx + 1 : undefined
     });
    },
    getExtraItems: mode => {
     if (mode !== '/') return [];
     return [
      {kind: 'slash-action', actionId: 'note-kind', payload: 'heading', label: '/rubrik · Rubrikblock', detail: 'Byt blocktyp'},
      {kind: 'slash-action', actionId: 'note-kind', payload: 'checklist', label: '/checklista · Checklista', detail: 'Byt blocktyp'},
      {kind: 'slash-action', actionId: 'note-kind', payload: 'bullets', label: '/punktlista · Punktlista', detail: 'Byt blocktyp'},
      {kind: 'slash-action', actionId: 'note-kind', payload: 'table', label: '/tabell · Tabell', detail: 'Byt blocktyp'},
      {kind: 'slash-action', actionId: 'note-kind', payload: 'data_source', label: '/källa · Live Datakälla', detail: 'Byt blocktyp'},
      {kind: 'slash-action', actionId: 'note-sample', payload: 'konsulter', label: '/sample · Consid | Sample-tabell', detail: 'Syntetisk demo'}
     ];
    },
    onAction: item => {
     if (item.actionId === 'note-sample' && pageId) {
      for (const sop of buildNotesSampleOps(this.doc, {schema: item.payload || 'konsulter', pageId})) {
       this.sendOp(sop);
      }
      return;
     }
     if (item.actionId === 'note-kind' && pageId && blockId) {
      const text = serializeRichEditable(ce);
      this.sendOp({type: 'block:update', pageId, blockId, kind: item.payload, text});
     }
    }
   });

   ce.addEventListener('focus', () => {
    if (this.rt?.crdt && pageId && blockId) {
     const blk = this.doc?.pages?.[pageId]?.blocks?.find(b => b.id === blockId);
     const initial = blk?.text ?? serializeRichEditable(ce) ?? '';
     const crdt = this.ensureBlockCrdt(pageId, blockId, initial);
     this.rt.crdt(crdtKey, {op: 'sync', vector: crdt.getStateVector(), baseText: blk?.text ?? ''});
    }
   });

   let converted = false;
   const convertParagraphToList = (kind, initialText = '', done = false, trigger = '') => {
    const blk = this.doc?.pages?.[pageId]?.blocks?.find(b => b.id === blockId);
    if (!blk || blk.kind !== 'paragraph') return false;
    converted = true;
    this.slashBlockId = null;
    this.textSync?.clear?.();
    this._crdtMap.delete(crdtKey);
    const isBullets = kind === 'bullets';
    const itemId = `${isBullets ? 'bul' : 'chk'}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
    this._lastAutoConverted = {pageId, blockId, itemId, trigger, fromKind: 'paragraph'};
    this.sendOp({
     type: 'block:update',
     pageId,
     blockId,
     kind: isBullets ? 'bullets' : 'checklist',
     text: '',
     ...(blk.liveRef ? {liveRef: null} : {}),
     items: isBullets ? [{id: itemId, text: initialText}] : [{id: itemId, text: initialText, done, owner: '', deadline: ''}]
    });
    this.render();
    requestAnimationFrame(() => {
     const attr = isBullets ? 'data-bul-edit-id' : 'data-chk-edit-id';
     const inp = this.root.querySelector(`[${attr}="${itemId}"]`);
     inp?.focus();
     if (inp && typeof inp.setSelectionRange === 'function') {
      inp.setSelectionRange(inp.value.length, inp.value.length);
     }
    });
    return true;
   };

   ce.addEventListener('input', () => {
    const txt = serializeRichEditable(ce);
    if (txt === '') {
     this.clearSuppressedTriggersForBlock(blockId);
    }
    const blk = this.doc?.pages?.[pageId]?.blocks?.find(b => b.id === blockId);
    if (blk?.kind === 'paragraph') {
     const match = matchParagraphListShortcut(txt, {suppressedTriggers: this.getSuppressedTriggersForBlock(blockId)});
     if (match && convertParagraphToList(match.kind, match.text, match.done, match.trigger)) {
      return;
     }
    }
    if (blk?.liveRef) {
     this.flushTextOps(key);
     this.sendOp({type: 'block:update', pageId, blockId, text: txt, liveRef: null});
     this.showToast('Live-länk bortkopplad — blocket är nu statiskt');
     return;
    }
    if (this.rt?.crdt && pageId && blockId) {
     const crdt = this.ensureBlockCrdt(pageId, blockId, blk?.text ?? '');
     const {changed, ops, text} = crdt.applyDiff(txt);
     if (changed && ops.length) {
      if (blk) blk.text = text;
      this.rt.crdt(crdtKey, {op: 'update', ops});
      this.emitSourceUpdated();
      return;
     }
    }
    this.scheduleTextOp(key, {type: 'block:update', pageId, blockId, text: txt});
   });
   ce.addEventListener('keydown', e => {
    if (this.root.querySelector('.suite-ref-popover')) return;
    if (e.key === 'Enter' && !e.ctrlKey && !e.metaKey) {
     const rawTxt = serializeRichEditable(ce);
     if (!e.shiftKey && !ce.classList.contains('n-ce-h1') && !ce.classList.contains('n-ce-h2')) {
      const match = matchParagraphListShortcut(rawTxt, {
       suppressedTriggers: this.getSuppressedTriggersForBlock(blockId),
       allowBareTrigger: true
      });
      if (match) {
       e.preventDefault();
       convertParagraphToList(match.kind, match.text, match.done, match.trigger);
       return;
      }
     }
     if (ce.classList.contains('n-ce-h1') || ce.classList.contains('n-ce-h2')) {
      e.preventDefault();
      this.flushTextOps(key);
      ce.blur();
     } else if (!e.shiftKey) {
      this.flushTextOps(key);
     }
    }
   });
   ce.addEventListener('blur', () => {
    if (this.root.querySelector('.suite-ref-popover')) return;
    if (!converted && ce.isConnected) this.flushTextOps(key);
   });
  });
 }

 applySuggestedEdit(review) {
  if (!review?.targetId || typeof review.suggestedText !== 'string') return false;
  const sep = review.targetId.indexOf(':');
  if (sep < 0) return false;
  const pageId = review.targetId.slice(0, sep);
  const blockId = review.targetId.slice(sep + 1);
  const page = this.doc?.pages?.[pageId];
  const blk = page?.blocks?.find(b => b.id === blockId);
  if (!blk) return false;
  const current = safeCell(blk.text);
  const selTxt = safeCell(review.selectedText);
  const nextText = selTxt && current.includes(selTxt) ? current.replace(selTxt, review.suggestedText) : review.suggestedText;
  this.sendOp({type: 'block:update', pageId, blockId, text: nextText});
  return true;
 }
}

if (globalThis.customElements && !globalThis.customElements.get('emergens-notes')) {
 globalThis.customElements.define('emergens-notes', EmergensNotes);
}
