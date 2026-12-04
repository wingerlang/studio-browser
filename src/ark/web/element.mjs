// Webbkomponent <emergens-ark>: Concept | Ark — realtidskalkyl med tangentbordsförst rutnät,
// multi-cell-markering, Excel/CSV copy-paste, säker formelmotor, kolumntyper, live-markörer & Magic Finder.

import {parseAnyDataToTable} from '../../notes/parsers.mjs';
import {connectRealtime} from '../../realtime/client.mjs';
import {openContextMenu} from '../../suite/contextMenu.mjs';
import {isEventInsideSuiteModal} from '../../suite/commandPalette.mjs';
import {COMMAND_COLLECT_EVENT} from '../../suite/commands.mjs';
import {transferItemsToTargetOps} from '../../suite/convert.mjs';
import {createDocumentBarController} from '../../suite/docBar.mjs';
import {computeDocumentStats, formatSaveStatusSummary, openDocAboutModal, openDocRevisionsModal, recordLocalRevision} from '../../suite/docStats.mjs';
import {bindConceptChipInteractions, convertBracketTokensToReadable, convertTokenToPlainText, renderRichConceptHtml} from '../../suite/conceptChips.mjs';
import {attachLiveTokenTicker} from '../../suite/liveTokens.mjs';
import {buildWidgetUpdateOp, canVoteInLiveWidgets, parseTimerEditSpec} from '../../suite/liveWidgets.mjs';
import {
 CONCEPT_CLIPBOARD_MIME,
 clearActiveClipboardTool,
 flashCopiedElement,
 isToolElementActiveForClipboard,
 markActiveClipboardTool,
 openClipboardHistoryModal,
 pushClipboardEntry,
 resolveClipboardEntryForPaste,
 writeClipboardEntryToNative
} from '../../suite/clipboardHistory.mjs';
import {fetchGraphCatalog} from '../../suite/graphClient.mjs';
import {resolveToolApiBase} from '../../suite/hostAdapter.mjs';
import {attachPointerMotionGuard} from '../../suite/hoverIntent.mjs';
import {attachRefPicker} from '../../suite/refPicker.mjs';
import {attachSelectionReviewToolbar} from '../../suite/reviewToolbar.mjs';
import {openMediaViewer} from '../../suite/mediaViewer.mjs';
import {openShareQrModal, resolveShareInfo} from '../../suite/share.mjs';
import {openShortcutsModal} from '../../suite/shortcutsModal.mjs';
import {attachToolStyles} from '../../suite/styleLoader.mjs';
import {matchTextFormatShortcut} from '../../suite/textFormat.mjs';
import {canArrowPickFormulaRef, computeImpulseEdges, computeRoutedArrowPaths, getExternalUsageBadges, traceCellLineage} from '../deps.mjs';
import {
 applyStudioTheme,
 bindHistoryShortcuts,
 bindRemoteBatchUndo,
 createHistoryStack,
 createSuiteSearchController,
 describeSaveState,
 escHtml,
 getStudioTheme,
 getThemePalette,
 loadViewState,
 matchesSearchFilter,
 normalizeStudioThemeId,
 openMagicFinder,
 pickReadableInk,
 renderThemeBackdrop,
 renderThemePickerOptions,
 renderWatermarkMarkup,
 resolveColorTone,
 saveViewState,
 toolFullName,
 toolShortName
} from '../../suite/tokens.mjs';
import {
 buildQuickCalcFormula,
 cellKey,
 colIndexToLabel,
 cycleRefLockAtCursor,
 evaluateWorkbook,
 extractFormulaRefTokens,
 matchFormulaAutocomplete,
 parseCellKey,
 parseNumericInput,
 parseRangeRef,
 previewFormulaResult,
 resolveSmartRangeForQuickCalc,
 shiftFormulaReferences
} from '../formula.mjs';
import {
 ARK_COLUMN_TYPES,
 ARK_DEFAULT_STATUS_OPTIONS,
 applyArkOp,
 applyArkPatch,
 canEditArk,
 createArkState,
 extractArkKpis,
 extractArkRangeTable,
 resolveDatabarAxis
} from '../model.mjs';
import {
 ARK_CHART_TYPES,
 ARK_CHART_TYPE_LABELS,
 computeDefaultChartFrame,
 extractChartDataset,
 inferChartFromRange,
 normalizeChartLayout,
 renderChartSvg
} from '../charts.mjs';
import {computeAutoFitColumnWidth, expandBoundsForMerges, findMergeAt, isMergeOrigin} from '../merges.mjs';
import {resolveCellConditionalStyle} from '../formatRules.mjs';
import {solveGoalSeek} from '../goalSeek.mjs';
import {anonymizeSheet, anonymizeWorkbookInMemory, previewSheetAnonymization} from '../anonymize.mjs';
import {analyzeSelectionPattern, inferSeries1D, inspectPatternFillAhead} from '../patterns.mjs';
import {arkToCsv, arkToHtml, arkToMarkdown, arkToTsv} from '../report.mjs';
import {computeScenarioDiff, evaluateArkWidgetsPayload, formatDiffBadge, isGuestArkActor} from '../scenarios.mjs';
import {compileSlashCommand, matchSlashArgAutocomplete, matchSlashCommands} from '../slashCommands.mjs';
import {detectAdjacentSortData} from '../sort.mjs';
import {findContiguousDataBounds, findSelectedTable, findTableAtCell, getTableRowVisibility, parseTableBounds} from '../tables.mjs';
import {renderColorAndRulesPopoverHtml, wireColorAndRulesPopover} from './rulesPopover.mjs';

const LOCK_SVG = `<span class="a-lock-ico" aria-hidden="true"><svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="7" width="10" height="7" rx="1"/><path d="M5 7V5a3 3 0 0 1 6 0v2"/></svg></span>`;

const COL_TYPE_LABELS = {
 text: 'Text',
 number: 'Tal',
 currency: 'Valuta',
 percent: 'Procent',
 date: 'Datum',
 checkbox: 'Kryssruta',
 status: 'Status',
 person: 'Person',
 progress: 'Framsteg'
};

const safeStr = v => (v === null || v === undefined ? '' : String(v));

export class EmergensArk extends HTMLElement {
 constructor() {
  super();
  this.root = this.attachShadow({mode: 'open'});
  this.doc = null;
  this.me = null;
  this.rt = null;
  this.localTheme = null;
  this.themePopOpen = false;
  this.colorPopOpen = false;
  this.sendPopOpen = false;
  this.freezePopOpen = false;
  this.ruleDraft = {op: 'gt', value: '0', value2: '', bg: 'semantic:ok', bold: false};
  this.modalKind = null; // null | 'report' | 'send-target' | 'named-range' | 'cell-history'
  this.cellHistoryKey = null;
  this._measureCtx = null;
  this.reportTab = 'html';
  this.saveState = 'saved';
  this.lastSavedAt = null;
  this.docAccess = null;
  this.docBar = null;
  this.docBarEl = null;
  this.toastMsg = '';
  this.toastTimer = null;

  // Selection & editing state
  this.activeCell = {col: 0, row: 0};
  this.selAnchor = {col: 0, row: 0};
  this.selFocus = {col: 0, row: 0};
  this.extraSelections = [];
  this.editingKey = null;
  this.editingDraft = '';
  this.isDraggingSel = false;
  this.isDraggingFill = false;
  this.fillEnd = null;
  this.dragFreeze = null; // {axis: 'row' | 'col', target: number, colLeft: number[]}
  this.internalClipboard = null;
  this.quickCalcPop = null;
  this.pendingPlacement = null;
  this.lastPaste = null;
  this.lastFillDrag = null;
  this.toastAction = null;
  this.acState = null;
  this.smartEqState = null;
  this.formulaPreview = null;
  this.whatIf = null;
  this.whatIfPreviewDoc = null;
  this.goalSeek = null;
  this.goalSeekPreviewDoc = null;
  this.scenarioPopOpen = false;
  this.showScenarioDiff = false;
  this.scenarioDraftName = '';
  this.xrayPinned = false;
  this.xrayAltHeld = false;
  this.externalUsages = [];
  this._whereUsedFetchedAt = 0;
  this._pointingRef = null;
  this._arrowPick = null;
  this._heldArrowKeys = new Set();

  // Remote cursors: peerId -> {sheetId, key, range, name, color, at}
  this.remoteCursors = new Map();
  this._lastCursorSent = 0;

  this._evalCache = null;
  this._evalDocRef = null;
  this._searchCtrl = null;
  this._searchCursor = 0;
  this._pendingNamedRange = null;
  this._detachRefPicker = null;
  this._detachCellRefPicker = null;
  this._graphCatalog = null;
  this._activeImpulses = null;
  this._impulseFadeTimer = null;
  this._impulseClearTimer = null;
  this.dismissedTableBarId = null;
  this._patternConfirmEl = null;
  this._patternConfirmNav = null;
  this._suppressEditorBlurCommit = false;
  this.tableFilters = new Map();
  this.activeTableFilterPop = null;
  this.chartsCollapsed = false;
  this.expandedChartId = null;
  this.selectedChartId = null;
  this.editingChartRangeId = null;
  this.isPickingChartRange = false;
  this.chartPickAnchor = null;
  this.chartPickFocus = null;
  this.chartDrag = null;
  this.chartResize = null;
  this.dockChartHeight = 220;
  this.sortPopOpen = false;
  this.sortDraft = {axis: 'rows', scope: 'rows', keepHeaderRow: true, keepHeaderCol: false};
  this.editingColHeader = null;
  this._suppressColRenameBlur = false;
  this.editingSheetTabId = null;
  this._suppressTabRenameBlur = false;
  this.gridZoom = 1;
  this.fxExpanded = false;
  this._applyingLocalOp = false;
  this._lastDocSig = '';
  this._renderedTableBarId = undefined;
  this._liveUpdatedKeys = new Set();
  this._livePulseTimer = null;
  this._ctrlClickCandidate = null;
  this._lastCopyRecord = null;
  this._onFocusIn = () => markActiveClipboardTool(this);

  this._onKeyDown = e => this.handleHostKeyDown(e);
  this._onKeyUp = e => this.handleHostKeyUp(e);
  this._onWindowBlur = () => this.resetTransientDragState();
  this._onCopy = e => this.handleCopyEvent(e);
  this._onCut = e => this.handleCutEvent(e);
  this._onPaste = e => this.handlePasteEvent(e);
  this._onPointerMove = e => this.handleGlobalPointerMove(e);
  this._onPointerUp = () => this.handleGlobalPointerUp();
  this._onPointerCancel = () => this.resetTransientDragState();
  this._onShellPointerDown = e => this.handleShellPointerDown(e);
  this._onCommandCollect = e => this.handleCommandCollect(e);
  this._onCommandAction = e => {
   if (e.detail?.action === 'open-shortcuts') {
    e.preventDefault();
    this.openShortcutsModal();
   }
  };
 }

 static get observedAttributes() {
  return ['room', 'theme', 'surface', 'template', 'in-studio', 'name', 'mode', 'demo-anonymize'];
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
  return this.me?.role === 'admin' || !this.rt;
 }

 get inStudio() {
  return this.hasAttribute('in-studio');
 }

 connectedCallback() {
  if (!this._initialized) {
   this._initialized = true;
   this.frameEl = document.createElement('div');
   this.frameEl.className = 'a-frame';
   this.docBarEl = document.createElement('div');
   this.docBarEl.className = 'suite-docbar';
   this.shell = document.createElement('div');
   this.shell.className = 'ark has-docbar is-loading';
   this.shell.tabIndex = 0;
   this.frameEl.append(this.docBarEl, this.shell);
   this.root.append(this.frameEl);
   attachToolStyles(this.root, {
    hrefs: [new URL('../../suite/suite.css', import.meta.url).href, new URL('./ark.css', import.meta.url).href],
    hostCss: ':host{min-height:0;overflow:hidden}.a-frame{display:flex;flex-direction:column;width:100%;height:100%;min-height:0;overflow:hidden}',
    revealEl: this.shell
   });
   this.docBar = createDocumentBarController({
    mountEl: this.docBarEl,
    popoverHostEl: this.root,
    tool: 'ark',
    getRoomId: () => this.roomId,
    getServer: () => this.server,
    getAdminKey: () => this.getAttribute('admin-key') || localStorage.getItem(`emergens.board.admin.${this.roomId}`) || '',
    getTicket: () => this.getAttribute('ticket') || '',
    getTitle: () => this.doc?.title || 'Concept | Ark',
    getAccess: () => this.docAccess,
    getSaveState: () => this.saveState || 'saved',
    getShareUrl: () => this.getAttribute('share-url') || '',
    isAdmin: () => this.me?.role === 'admin',
    onRename: title => {
     if (title && title !== this.doc?.title) this.sendOp({type: 'ark:setTitle', title});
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

   this.history = createHistoryStack(60);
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
    placeholder: 'Sök celler, formler, KPI eller fel…',
    types: [
     {id: 'all', label: 'Alla'},
     {id: 'formula', label: 'Formler'},
     {id: 'number', label: 'Tal'},
     {id: 'kpi', label: 'KPI'},
     {id: 'error', label: 'Fel'}
    ],
    getPeople: () => this.getSearchPeople(),
    onChange: () => {
     this._searchCursor = 0;
     this.applySearchState();
    },
    onStepMatch: idx => this.focusSearchMatch(idx),
    onClose: () => this.applySearchState()
   });
   this._detachChips = bindConceptChipInteractions(this.root, {
    getCatalog: () => this._graphCatalog,
    canEdit: () => Boolean(this.doc && canEditArk(this.doc, this.me)),
    allowPollVote: () => canVoteInLiveWidgets(this.doc, this.me),
    getWidgetState: id => this.getWidgetStateValue(id),
    getRoomTimer: id => this.getRoomTimerValue(id),
    getRoomContext: () => this.getRoomContextValue(),
    onWidgetAction: act => this.handleWidgetAction(act),
    onNavigateRoom: roomId => {
     if (roomId) {
      this.dispatchEvent(new CustomEvent('concept-open-room', {bubbles: true, composed: true, detail: {roomId}}));
     }
    },
    onOpenView: view => {
     this.dispatchEvent(new CustomEvent('concept-open-view', {bubbles: true, composed: true, detail: {view}}));
    },
    onConvertToText: ({chipEl, raw, plain}) => {
     const sheet = this.activeSheet();
     const key = chipEl?.closest?.('.a-cell[data-key]')?.dataset?.key || this.activeCellKey();
     if (!sheet || !key) return;
     const curRaw = safeStr(sheet.cells?.[key]?.raw);
     const nextRaw = convertTokenToPlainText(curRaw, raw, plain);
     if (nextRaw !== curRaw) {
      this.sendOp({type: 'cell:set', sheetId: sheet.id, key, raw: nextRaw});
      this.showToast(`Konverterade till text: ${plain}`);
     }
    },
    onUpdateToken: ({chipEl, oldRaw, newRaw, occurrence}) => {
     if (!oldRaw || oldRaw === newRaw) return;
     const sheet = this.activeSheet();
     const key = chipEl?.closest?.('.a-cell[data-key]')?.dataset?.key || this.activeCellKey();
     if (!sheet || !key || !canEditArk(this.doc, this.me)) return;
     const curRaw = safeStr(sheet.cells?.[key]?.raw);
     const nextRaw = convertTokenToPlainText(curRaw, oldRaw, newRaw, occurrence);
     if (nextRaw !== curRaw) {
      this.sendOp({type: 'cell:set', sheetId: sheet.id, key, raw: nextRaw});
     }
    },
    onPingPerson: payload => {
     const sheet = this.activeSheet();
     const key = this.activeCellKey();
     this.dispatchEvent(
      new CustomEvent('concept-chat-ping', {
       bubbles: true,
       composed: true,
       detail: {
        ...payload,
        sourceLabel: `Ark · ${sheet?.name || 'Blad'}${key ? ` · ${key}` : ''}`,
        quote: key ? safeStr(sheet?.cells?.[key]?.raw) : ''
       }
      })
     );
    }
   });
   this._liveTicker?.disconnect?.();
   this._liveTicker = attachLiveTokenTicker(this.root, {
    getWidgetState: id => this.getWidgetStateValue(id),
    getRoomTimer: id => this.getRoomTimerValue(id),
    getRoomContext: () => this.getRoomContextValue()
   });
   this._detachReviewToolbar = attachSelectionReviewToolbar(this.root, {
    tool: 'ark',
    hostEl: this,
    getRoomId: () => this.roomId,
    getTargetForSelection: sel => {
     if (!sel.anchorEl?.closest?.('.a-cell, .a-cell-editor, .a-fx-input')) return null;
     const sheet = this.activeSheet();
     const key = this.activeCellKey();
     if (!sheet || !key) return null;
     const cell = sheet.cells?.[key];
     return {
      targetType: 'ark_cell',
      targetId: `${sheet.id}:${key}`,
      anchorLabel: `Ark · ${sheet.name} · ${key}`,
      authorName: cell?.updatedByName || cell?.updatedBy || null,
      authorId: cell?.updatedById || null,
      currentUserName: this.me?.name || null,
      currentUserId: this.me?.id || null
     };
    }
   });
  }

  this.addEventListener(COMMAND_COLLECT_EVENT, this._onCommandCollect);
  this.addEventListener('concept-command-action', this._onCommandAction);
  this.shell?.addEventListener?.('pointerdown', this._onShellPointerDown);
  this.addEventListener('focusin', this._onFocusIn);
  this.root.addEventListener('focusin', this._onFocusIn);
  globalThis.addEventListener('keydown', this._onKeyDown, true);
  globalThis.addEventListener('keyup', this._onKeyUp, true);
  globalThis.addEventListener('blur', this._onWindowBlur);
  globalThis.addEventListener('copy', this._onCopy, true);
  globalThis.addEventListener('cut', this._onCut, true);
  globalThis.addEventListener('paste', this._onPaste, true);
  globalThis.addEventListener('pointermove', this._onPointerMove);
  globalThis.addEventListener('pointerup', this._onPointerUp);
  globalThis.addEventListener('pointercancel', this._onPointerCancel);
  this._detachMotionGuard?.();
  this._detachMotionGuard = attachPointerMotionGuard(this.shell);

  if (this.roomId && !this.rt) {
   this.connect();
  } else if (!this.doc) {
   this.initLocalDoc();
  } else {
   this.render();
  }
  void this.loadGraphCatalog();
 }

 async loadGraphCatalog() {
  if (this._graphCatalog) return this._graphCatalog;
  try {
   const headers = {};
   const tkt = this.getAttribute('ticket') || '';
   const adm = this.getAttribute('admin-key') || localStorage.getItem(`emergens.board.admin.${this.roomId}`) || '';
   if (tkt) headers.authorization = `Bearer ${tkt}`;
   if (adm) headers['x-admin-key'] = adm;
   this._graphCatalog = await fetchGraphCatalog({server: this.server, getHeaders: () => headers});
   const sheet = this.activeSheet();
   const hasMentionCell = Boolean(
    sheet && Object.values(sheet.cells || {}).some(c => typeof c?.raw === 'string' && (c.raw.includes('@') || c.raw.includes('[[')))
   );
   if (hasMentionCell && !this.isEditingFocusedElement()) {
    this.render();
   }
  } catch {
   // Ignorera nätverksfel
  }
  return this._graphCatalog;
 }

 disconnectedCallback() {
  clearActiveClipboardTool(this);
  this._unbindHistory?.();
  this._unbindHistory = null;
  this.removeEventListener(COMMAND_COLLECT_EVENT, this._onCommandCollect);
  this.removeEventListener('concept-command-action', this._onCommandAction);
  this.removeEventListener('focusin', this._onFocusIn);
  this.root?.removeEventListener?.('focusin', this._onFocusIn);
  this.shell?.removeEventListener('pointerdown', this._onShellPointerDown);
  globalThis.removeEventListener('keydown', this._onKeyDown, true);
  globalThis.removeEventListener('keyup', this._onKeyUp, true);
  globalThis.removeEventListener('blur', this._onWindowBlur);
  globalThis.removeEventListener('copy', this._onCopy, true);
  globalThis.removeEventListener('cut', this._onCut, true);
  globalThis.removeEventListener('paste', this._onPaste, true);
  globalThis.removeEventListener('pointermove', this._onPointerMove);
  globalThis.removeEventListener('pointerup', this._onPointerUp);
  globalThis.removeEventListener('pointercancel', this._onPointerCancel);
  clearTimeout(this.toastTimer);
  clearTimeout(this._livePulseTimer);
  clearTimeout(this._impulseFadeTimer);
  clearTimeout(this._impulseClearTimer);
  this.closePatternConfirmPopover?.();
  this._detachMotionGuard?.();
  this._detachMotionGuard = null;
  this._detachRefPicker?.();
  this._detachRefPicker = null;
  this._detachCellRefPicker?.();
  this._detachCellRefPicker = null;
  this._detachChips?.();
  this._detachChips = null;
  this._liveTicker?.disconnect?.();
  this._liveTicker = null;
  this._detachReviewToolbar?.();
  this._detachReviewToolbar = null;
  this.docBar?.destroy?.();
  this.docBar = null;
  this._heldArrowKeys.clear();
  if (this.editingKey) this.commitInlineEdit(false);
  this.rt?.close?.();
  this.rt = null;
 }

 attributeChangedCallback(name, oldVal, newVal) {
  if (name === 'room' && oldVal !== newVal && this.isConnected) {
   if (newVal) this.connect();
   else this.initLocalDoc();
   return;
  }
  if (name === 'theme' && oldVal !== newVal) {
   this.localTheme = null;
   if (this.isConnected) {
    const resolved = this.activeThemeId();
    if (this.frameEl) applyStudioTheme(this.frameEl, resolved);
    if (this.shell) applyStudioTheme(this.shell, resolved);
    if (this.docBarEl) applyStudioTheme(this.docBarEl, resolved);
   }
  }
  if ((name === 'theme' || name === 'surface' || name === 'mode' || name === 'demo-anonymize') && this.doc && !this.isEditingFocusedElement()) {
   this._demoCache = null;
   this.render();
  }
 }

 initLocalDoc() {
  const tpl = this.getAttribute('template') || 'blank';
  this.me = {id: 'local', name: this.getAttribute('name') || 'Jag', role: 'admin', color: '#38bdf8'};
  this.doc = createArkState({
   id: this.roomId || 'ark_local',
   theme: this.getAttribute('theme') || 'space',
   template: tpl
  });
  this.saveState = 'local';
  this.render();
  this.emitSourceUpdated();
 }

 connect() {
  this.rt?.close?.();
  if (!this.roomId) {
   this.initLocalDoc();
   return;
  }
  const wsBase = this.server.replace(/^http/, 'ws');
  const ticket = this.getAttribute('ticket') || undefined;
  const adminKey = this.getAttribute('admin-key') || localStorage.getItem(`emergens.board.admin.${this.roomId}`) || undefined;
  const name = this.getAttribute('name') || 'Deltagare';
  try {
   this.rt = connectRealtime({
    url: `${wsBase}/ws`,
    room: this.roomId,
    hello: {tool: 'ark', ticket, adminKey, name},
    reducer: {
     apply: (state, op, actor) => {
      const next = applyArkOp(state, op, actor);
      return next === state ? {ok: false, error: 'Ingen ändring'} : {ok: true, state: next};
     },
     patch: applyArkPatch
    }
   });
  } catch {
   this.initLocalDoc();
   return;
  }

  this.rt.on('welcome', (msg, initialDoc) => {
   this.me = msg?.me ?? this.rt.me;
   this.docAccess = msg?.meta?.access ?? this.docAccess;
   const doc = initialDoc ?? msg?.doc ?? null;
   const saved = loadViewState(this.roomId);
   if (typeof saved?.gridZoom === 'number' && saved.gridZoom >= 0.85 && saved.gridZoom <= 1.5) {
    this.gridZoom = saved.gridZoom;
   }
   this.doc = doc
    ? {
       ...doc,
       activeSheetId: saved.activeSheetId && doc.sheets?.[saved.activeSheetId] ? saved.activeSheetId : doc.activeSheetId
      }
    : createArkState({id: this.roomId, template: this.getAttribute('template') || 'blank'});
   this.emitSourceUpdated();
   this.render();
  });

  this.rt.on('doc', doc => {
   if (this._applyingLocalOp) return;
   const saved = loadViewState(this.roomId);
   const nextDoc = doc
    ? {
       ...doc,
       activeSheetId: saved.activeSheetId && doc.sheets?.[saved.activeSheetId] ? saved.activeSheetId : doc.activeSheetId
      }
    : doc;
   const nextSig = nextDoc ? JSON.stringify(nextDoc) : '';
   this.doc = nextDoc;
   if (nextSig && nextSig === this._lastDocSig) {
    this.updateSaveUi();
    return;
   }
   this.emitSourceUpdated();
   this.dispatchEvent(new CustomEvent('studio-activity', {bubbles: true, composed: true, detail: {source: 'ark', room: this.roomId}}));
   if (!this.isEditingFocusedElement()) {
    this.render();
   }
  });

  this.rt.on('signal', (kind, data, from) => {
   if (kind === 'ark-cursor' && data?.key) {
    this.remoteCursors.set(String(from || 'peer'), {...data, at: Date.now()});
    this.renderRemoteCursors();
    return;
   }
   if (kind === 'access-changed' && data?.access) {
    this.docAccess = data.access;
    this.docBar?.sync();
   }
  });

  this.rt.on('saveState', st => {
   this.saveState = st || 'saved';
   if (this.saveState === 'saved') {
    this.lastSavedAt = Date.now();
    if (this.doc) {
     recordLocalRevision(this.roomId || this.doc.id, {
      tool: 'ark',
      title: this.doc.title,
      label: 'Sparad',
      summary: computeDocumentStats('ark', this.doc).primaryLabel
     });
    }
   }
   this.updateSaveUi();
  });
  bindRemoteBatchUndo(this.rt, this.history, {
   onBatch: info => {
    if (info?.label) this.showToast(`✓ ${info.label} (Ctrl+Z ångrar)`);
   }
  });
 }

 activeThemeId() {
  if (this.inStudio || this.dataset.view === 'embedded') {
   return normalizeStudioThemeId(this.localTheme || this.getAttribute('theme') || this.doc?.theme || 'space');
  }
  return normalizeStudioThemeId(this.localTheme || this.doc?.theme || this.getAttribute('theme') || 'space');
 }

 setThemeInstant(id) {
  const normalized = normalizeStudioThemeId(id);
  this.localTheme = normalized;
  this.themePopOpen = false;
  if (this.frameEl) applyStudioTheme(this.frameEl, normalized);
  if (this.shell) applyStudioTheme(this.shell, normalized);
  if (this.docBarEl) applyStudioTheme(this.docBarEl, normalized);
  this.dispatchEvent(new CustomEvent('studio-theme-change', {bubbles: true, composed: true, detail: {theme: normalized}}));
  if (this.isAdmin && this.doc) this.sendOp({type: 'ark:setTheme', theme: normalized}, {recordUndo: false});
  this.render();
 }

 activeSheet() {
  const srcDoc = this.workingDoc();
  if (!srcDoc) return null;
  const sid = srcDoc.activeSheetId && srcDoc.sheets?.[srcDoc.activeSheetId] ? srcDoc.activeSheetId : srcDoc.sheetOrder?.[0];
  return srcDoc.sheets?.[sid] || null;
 }

 isDemoAnonymized() {
  const attr = this.getAttribute('demo-anonymize');
  return (this.hasAttribute('demo-anonymize') && attr !== '0' && attr !== 'false') || Boolean(this.doc?.demoAnonymized);
 }

 workingDoc() {
  const base = this.goalSeekPreviewDoc || this.whatIfPreviewDoc || this.doc;
  if (!base || !this.isDemoAnonymized()) return base;
  if (this._demoCache && this._demoCache.src === base) return this._demoCache.out;
  const out = anonymizeWorkbookInMemory(base, {seed: `demo_live_${base.id || 'ark'}`});
  this._demoCache = {src: base, out};
  return out;
 }

 activeNamedRanges() {
  return Object.values(this.activeSheet()?.namedRanges || {});
 }

 evaluatedWorkbook() {
  const srcDoc = this.workingDoc();
  if (this._evalDocRef !== srcDoc) {
   this._evalDocRef = srcDoc;
   this._evalCache = srcDoc ? evaluateWorkbook(srcDoc) : {sheets: {}};
  }
  return this._evalCache;
 }

 evaluatedSheet(sheetId = null) {
  const sid = sheetId || this.activeSheet()?.id;
  return this.evaluatedWorkbook().sheets?.[sid] || {cells: {}};
 }

 sendOp(op, {recordUndo = true, skipRender = false, fromLiveSync = false} = {}) {
  if (!this.doc) return false;
  if (this.isDemoAnonymized() && op?.type !== 'sheet:setActive' && op?.type !== 'ark:setTheme') {
   this.showToast('Stäng av Anonymt demoläge för att redigera riktiga data.');
   return false;
  }
  const prevDoc = this.doc;
  const targetSid = op?.sheetId || prevDoc.activeSheetId;
  const shouldImpulse = ['cell:set', 'cell:batch', 'cell:toggleCheckbox', 'scenario:apply'].includes(op?.type);
  let prevEvalCells = null;
  let impulseChangedKeys = [];
  if (shouldImpulse && targetSid) {
   prevEvalCells = this.evaluatedSheet(targetSid).cells || null;
   if (op.type === 'cell:batch' && Array.isArray(op.changes)) {
    impulseChangedKeys = op.changes.map(c => c?.key).filter(Boolean);
   } else if (op.key) {
    impulseChangedKeys = [op.key];
   }
  }

  const next = applyArkOp(prevDoc, op, this.me || {id: 'local', name: 'Jag', role: 'admin'});
  if (next === prevDoc) return false;

  if (recordUndo && this.history && this.isUndoableOp(op)) {
   const inverse = this.buildInverseOp(prevDoc, op);
   if (inverse) {
    this.history.push({
     undo: () => {
      this.sendOp(inverse, {recordUndo: false});
     },
     redo: () => {
      this.sendOp(op, {recordUndo: false});
     }
    });
   }
  }

  this.doc = next;
  this._evalCache = null;
  this._evalDocRef = null;
  this._lastDocSig = JSON.stringify(next);
  if (this.roomId) saveViewState(this.roomId, {activeSheetId: this.doc.activeSheetId, gridZoom: this.gridZoom});

  if (this.rt?.op) {
   this._applyingLocalOp = true;
   try {
    void this.rt.op(op);
   } finally {
    this._applyingLocalOp = false;
   }
  }
  this.emitSourceUpdated();
  if (fromLiveSync && targetSid) {
   const keysToFlash =
    op?.type === 'cell:batch' && Array.isArray(op.changes)
     ? op.changes.map(ch => parseCellKey(ch?.key)?.key).filter(Boolean)
     : op?.type === 'cell:set' && op.key
       ? [parseCellKey(op.key)?.key].filter(Boolean)
       : [];
   if (keysToFlash.length > 0) {
    for (const k of keysToFlash) this._liveUpdatedKeys.add(`${targetSid}:${k}`);
    clearTimeout(this._livePulseTimer);
    this._livePulseTimer = setTimeout(() => {
     this._liveUpdatedKeys.clear();
     if (this.isConnected && !this.isEditingFocusedElement()) this.render();
    }, 700);
   }
  }
  if (!skipRender) {
   this.render();
  }
  if (shouldImpulse && targetSid && impulseChangedKeys.length) {
   const nextEvalCells = this.evaluatedSheet(targetSid).cells || null;
   const impulse = computeImpulseEdges(this.workingDoc(), targetSid, impulseChangedKeys, prevEvalCells, nextEvalCells);
   if (impulse.edges.length > 0) {
    this.triggerDependencyImpulse(targetSid, impulse);
   }
  }
  return true;
 }

 isUndoableOp(op) {
  return [
   'cell:set',
   'cell:batch',
   'cell:merge',
   'cell:unmerge',
   'cell:setMerges',
   'cell:style',
   'cell:toggleCheckbox',
   'col:update',
   'row:update',
   'sheet:sort',
   'sheet:setFrozen',
   'formatRule:upsert',
   'formatRule:delete',
   'table:create',
   'table:update',
   'table:delete',
   'table:sort',
   'chart:upsert',
   'chart:delete',
   'ark:rerollSeed'
  ].includes(op?.type);
 }

 buildInverseOp(prevDoc, op) {
  if (op.type === 'ark:rerollSeed') {
   const evalNonces = {};
   for (const [kSid, s] of Object.entries(prevDoc.sheets || {})) {
    evalNonces[kSid] = Number(s?.evalNonce) || 0;
   }
   return {
    type: 'ark:rerollSeed',
    randomSeed: prevDoc.randomSeed || prevDoc.id || 'ark_seed',
    randomSeeds: {...(prevDoc.randomSeeds || {})},
    evalNonces
   };
  }
  const sid = op.sheetId || prevDoc.activeSheetId;
  const sheet = prevDoc.sheets?.[sid];
  if (!sheet) return null;
  if (op.type === 'cell:set' || op.type === 'cell:toggleCheckbox') {
   const parsed = parseCellKey(op.key);
   if (!parsed) return null;
   const prev = sheet.cells?.[parsed.key];
   if (!prev) return {type: 'cell:batch', sheetId: sid, changes: [{key: parsed.key, clear: true}]};
   return {
    type: 'cell:batch',
    sheetId: sid,
    changes: [
     {
      key: parsed.key,
      raw: prev.raw,
      bg: prev.bg || '',
      bold: Boolean(prev.bold),
      italic: Boolean(prev.italic),
      align: prev.align || '',
      note: prev.note || '',
      kpi: Boolean(prev.kpi),
      kpiLabel: prev.kpiLabel || '',
      liveRef: prev.liveRef ? {...prev.liveRef} : null
     }
    ]
   };
  }
  if (op.type === 'cell:batch') {
   const changes = [];
   for (const ch of op.changes || []) {
    const parsed = parseCellKey(ch.key);
    if (!parsed) continue;
    const prev = sheet.cells?.[parsed.key];
    if (!prev) changes.push({key: parsed.key, clear: true});
    else {
     changes.push({
      key: parsed.key,
      raw: prev.raw,
      bg: prev.bg || '',
      bold: Boolean(prev.bold),
      italic: Boolean(prev.italic),
      align: prev.align || '',
      note: prev.note || '',
      kpi: Boolean(prev.kpi),
      kpiLabel: prev.kpiLabel || '',
      liveRef: prev.liveRef ? {...prev.liveRef} : null
     });
    }
   }
   return changes.length ? {type: 'cell:batch', sheetId: sid, changes} : null;
  }
  if (op.type === 'cell:merge' || op.type === 'cell:unmerge' || op.type === 'cell:setMerges') {
   const prevMerges = structuredClone(sheet.merges || []);
   if (op.type === 'cell:unmerge') {
    return {type: 'cell:setMerges', sheetId: sid, merges: prevMerges};
   }
   const bounds =
    op.type === 'cell:merge'
     ? expandBoundsForMerges(sheet.merges, {
        c1: Math.min(Number(op.c1) || 0, Number(op.c2) || 0),
        c2: Math.max(Number(op.c1) || 0, Number(op.c2) || 0),
        r1: Math.min(Number(op.r1) || 0, Number(op.r2) || 0),
        r2: Math.max(Number(op.r1) || 0, Number(op.r2) || 0)
       })
     : {
        c1: 0,
        r1: 0,
        c2: Math.max(0, (sheet.colCount || 10) - 1),
        r2: Math.max(0, (sheet.rowCount || 25) - 1)
       };
   const cellChanges = [];
   const scanKeys = op.type === 'cell:setMerges' && Array.isArray(op.cellChanges) ? op.cellChanges.map(ch => parseCellKey(ch?.key)).filter(Boolean) : null;
   if (scanKeys) {
    for (const p of scanKeys) {
     const prev = sheet.cells?.[p.key];
     cellChanges.push(
      prev
       ? {
          key: p.key,
          raw: prev.raw,
          bg: prev.bg || '',
          bold: Boolean(prev.bold),
          italic: Boolean(prev.italic),
          align: prev.align || '',
          note: prev.note || '',
          kpi: Boolean(prev.kpi),
          kpiLabel: prev.kpiLabel || '',
          liveRef: prev.liveRef ? {...prev.liveRef} : null
         }
       : {key: p.key, clear: true}
     );
    }
   } else if (bounds) {
    for (let r = bounds.r1; r <= bounds.r2; r++) {
     for (let c = bounds.c1; c <= bounds.c2; c++) {
      const k = cellKey(c, r);
      const prev = sheet.cells?.[k];
      cellChanges.push(
       prev
        ? {
           key: k,
           raw: prev.raw,
           bg: prev.bg || '',
           bold: Boolean(prev.bold),
           italic: Boolean(prev.italic),
           align: prev.align || '',
           note: prev.note || '',
           kpi: Boolean(prev.kpi),
           kpiLabel: prev.kpiLabel || '',
           liveRef: prev.liveRef ? {...prev.liveRef} : null
          }
        : {key: k, clear: true}
      );
     }
    }
   }
   return {type: 'cell:setMerges', sheetId: sid, merges: prevMerges, cellChanges};
  }
  if (op.type === 'cell:style') {
   const changes = (op.keys || []).map(k => {
    const prev = sheet.cells?.[k];
    if (!prev) return {key: k, clear: true};
    return {
     key: k,
     raw: prev.raw,
     bg: prev.bg || '',
     bold: Boolean(prev.bold),
     italic: Boolean(prev.italic),
     align: prev.align || '',
     kpi: Boolean(prev.kpi),
     kpiLabel: prev.kpiLabel || ''
    };
   });
   return changes.length ? {type: 'cell:batch', sheetId: sid, changes} : null;
  }
  if (op.type === 'col:update') {
   if (Array.isArray(op.cols) && op.cols.length) {
    const colIdx = op.cols[0];
    const prevCol = sheet.columns?.[String(colIdx)] || {title: colIndexToLabel(colIdx), type: 'text', width: 130};
    return {type: 'col:update', sheetId: sid, cols: op.cols, patch: {databar: Boolean(prevCol.databar)}};
   }
   const prevCol = sheet.columns?.[String(op.col)] || {title: colIndexToLabel(op.col), type: 'text', width: 130};
   return {type: 'col:update', sheetId: sid, col: op.col, patch: {...prevCol}};
  }
  if (op.type === 'row:update') {
   const rows = Array.isArray(op.rows) ? op.rows : op.row !== undefined ? [op.row] : [];
   if (!rows.length) return null;
   if (op.patch?.databar !== undefined) {
    const databars = {};
    for (const r of rows) {
     databars[String(r)] = sheet.rowDatabars?.[String(r)] ?? false;
    }
    return {type: 'row:update', sheetId: sid, databars};
   }
   const heights = {};
   for (const r of rows) {
    heights[String(r)] = sheet.rowHeights?.[String(r)] ?? null;
   }
   return {type: 'row:update', sheetId: sid, heights};
  }
  if (op.type === 'sheet:sort') {
   const prevSort = sheet.sortState;
   if (!prevSort) return {type: 'sheet:sort', sheetId: sid, dir: 'none'};
   return {
    type: 'sheet:sort',
    sheetId: sid,
    axis: prevSort.axis,
    scope: prevSort.scope,
    col: prevSort.col,
    row: prevSort.row,
    dir: prevSort.dir,
    keepHeaderRow: prevSort.keepHeaderRow,
    keepHeaderCol: prevSort.keepHeaderCol,
    colStart: prevSort.colStart,
    colEnd: prevSort.colEnd,
    rowStart: prevSort.rowStart,
    rowEnd: prevSort.rowEnd
   };
  }
  if (op.type === 'table:sort') {
   const prevTbl = sheet.tables?.[op.tableId];
   if (!prevTbl) return null;
   if (!prevTbl.sortDir) return {type: 'table:sort', sheetId: sid, tableId: op.tableId, dir: 'none'};
   return {type: 'table:sort', sheetId: sid, tableId: op.tableId, col: prevTbl.sortCol, dir: prevTbl.sortDir};
  }
  if (op.type === 'sheet:setFrozen') {
   return {
    type: 'sheet:setFrozen',
    sheetId: sid,
    ...(op.frozenRows !== undefined ? {frozenRows: Number(sheet.frozenRows) || 0} : {}),
    ...(op.frozenCols !== undefined ? {frozenCols: Number(sheet.frozenCols) || 0} : {})
   };
  }
  if (op.type === 'formatRule:upsert') {
   const prevRule = op.rule?.id ? (sheet.formatRules || []).find(r => r?.id === op.rule.id) : null;
   if (prevRule) return {type: 'formatRule:upsert', sheetId: sid, rule: {...prevRule}};
   return op.rule?.id ? {type: 'formatRule:delete', sheetId: sid, ruleId: op.rule.id} : null;
  }
  if (op.type === 'formatRule:delete') {
   const prevRule = (sheet.formatRules || []).find(r => r?.id === op.ruleId);
   return prevRule ? {type: 'formatRule:upsert', sheetId: sid, rule: {...prevRule}} : null;
  }
  if (op.type === 'table:create' && op.id) {
   return {type: 'table:delete', sheetId: sid, tableId: op.id};
  }
  if (op.type === 'table:delete') {
   const prevTbl = sheet.tables?.[op.tableId];
   return prevTbl ? {type: 'table:create', sheetId: sid, ...structuredClone(prevTbl), seedHeaders: false} : null;
  }
  if (op.type === 'chart:upsert' && op.id) {
   const prevCh = sheet.charts?.[op.id];
   return prevCh
    ? {...structuredClone(prevCh), type: 'chart:upsert', sheetId: sid, chartType: prevCh.type}
    : {type: 'chart:delete', sheetId: sid, chartId: op.id};
  }
  if (op.type === 'chart:delete') {
   const prevCh = sheet.charts?.[op.chartId];
   return prevCh ? {...structuredClone(prevCh), type: 'chart:upsert', sheetId: sid, chartType: prevCh.type} : null;
  }
  return null;
 }

 async undo() {
  if (this.history?.canUndo()) {
   await this.history.undo();
  }
 }

 async redo() {
  if (this.history?.canRedo()) {
   await this.history.redo();
  }
 }

 async saveNow() {
  if (this.editingKey) this.commitInlineEdit(true);
  if (!this.rt?.flushNow) {
   this.lastSavedAt = Date.now();
   if (this.doc) {
    recordLocalRevision(this.roomId || this.doc.id, {
     tool: 'ark',
     title: this.doc.title,
     label: 'Manuell sparning',
     summary: computeDocumentStats('ark', this.doc).primaryLabel,
     snapshot: this.doc
    });
   }
   this.updateSaveUi();
   this.showToast('Sparat lokalt ✓');
   return true;
  }
  this.saveState = 'saving';
  this.updateSaveUi();
  try {
   await this.rt.flushNow();
   this.saveState = 'saved';
   this.lastSavedAt = Date.now();
   if (this.doc) {
    recordLocalRevision(this.roomId || this.doc.id, {
     tool: 'ark',
     title: this.doc.title,
     label: 'Sparad checkpoint',
     summary: computeDocumentStats('ark', this.doc).primaryLabel,
     snapshot: this.doc
    });
   }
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

 updateSaveUi() {
  this.docBar?.sync();
  this.syncFooterStatsDom();
  const btn = this.shell?.querySelector('[data-action="save"]');
  if (!btn) return;
  const ui = describeSaveState(this.saveState);
  btn.dataset.saveState = this.saveState || 'saved';
  btn.title = ui.title;
  const span = btn.querySelector('span');
  if (span) span.textContent = ui.label;
 }

 showToast(msg, action = null) {
  this.toastMsg = msg;
  this.toastAction = action;
  clearTimeout(this.toastTimer);
  this.toastTimer = setTimeout(
   () => {
    this.toastMsg = '';
    this.toastAction = null;
    if (!this.isEditingFocusedElement()) this.render();
   },
   action ? 4600 : 2400
  );
  if (!this.isEditingFocusedElement()) this.render();
 }

 emitSourceUpdated() {
  if (!this.doc) return;
  this.dispatchEvent(
   new CustomEvent('studio-source-updated', {
    bubbles: true,
    composed: true,
    detail: {
     sourceTool: 'ark',
     sourceRoomId: this.roomId || this.doc.id,
     doc: this.doc
    }
   })
  );
 }

 isEditingFocusedElement() {
  const active = this.root.activeElement;
  if (!active) return false;
  return Boolean(
   active.matches?.(
    '.a-cell-editor, .a-fx-input, .a-title, .a-table-name, .a-table-search, .a-chart-title, .a-chart-range-input, .a-col-rename-input, .a-tab-rename-input'
   )
  );
 }

 selectionBounds() {
  const c1 = Math.min(this.selAnchor.col, this.selFocus.col);
  const c2 = Math.max(this.selAnchor.col, this.selFocus.col);
  const r1 = Math.min(this.selAnchor.row, this.selFocus.row);
  const r2 = Math.max(this.selAnchor.row, this.selFocus.row);
  return {c1, c2, r1, r2};
 }

 getAllSelectionBounds() {
  const list = [this.selectionBounds()];
  for (const seg of this.extraSelections || []) {
   if (!seg?.anchor || !seg?.focus) continue;
   list.push({
    c1: Math.min(seg.anchor.col, seg.focus.col),
    c2: Math.max(seg.anchor.col, seg.focus.col),
    r1: Math.min(seg.anchor.row, seg.focus.row),
    r2: Math.max(seg.anchor.row, seg.focus.row)
   });
  }
  return list;
 }

 isCellSelected(col, row) {
  return this.getAllSelectionBounds().some(b => col >= b.c1 && col <= b.c2 && row >= b.r1 && row <= b.r2);
 }

 isColSelected(col) {
  return this.getAllSelectionBounds().some(b => col >= b.c1 && col <= b.c2);
 }

 isRowSelected(row) {
  return this.getAllSelectionBounds().some(b => row >= b.r1 && row <= b.r2);
 }

 selectionRangeRef() {
  const {c1, c2, r1, r2} = this.selectionBounds();
  const base = c1 === c2 && r1 === r2 ? cellKey(c1, r1) : `${cellKey(c1, r1)}:${cellKey(c2, r2)}`;
  const extraCount = (this.extraSelections || []).length;
  return extraCount > 0 ? `${base} +${extraCount}` : base;
 }

 selectedKeys() {
  const keys = [];
  const seen = new Set();
  for (const b of this.getAllSelectionBounds()) {
   for (let r = b.r1; r <= b.r2; r++) {
    for (let c = b.c1; c <= b.c2; c++) {
     const k = cellKey(c, r);
     if (!seen.has(k)) {
      seen.add(k);
      keys.push(k);
     }
    }
   }
  }
  return keys;
 }

 setSelection(col, row, extend = false, {addRange = false, keepExtras = false} = {}) {
  const sheet = this.activeSheet();
  const maxCol = Math.max(0, (sheet?.colCount || 10) - 1);
  const maxRow = Math.max(0, (sheet?.rowCount || 25) - 1);
  let nextCol = Math.max(0, Math.min(maxCol, col));
  let nextRow = Math.max(0, Math.min(maxRow, row));
  if (!extend) {
   const merge = findMergeAt(sheet?.merges, nextCol, nextRow);
   if (merge) {
    nextCol = merge.c1;
    nextRow = merge.r1;
   }
  }
  if (addRange) {
   this.extraSelections = [...(this.extraSelections || []), {anchor: {...this.selAnchor}, focus: {...this.selFocus}}];
   this.activeCell = {col: nextCol, row: nextRow};
   this.selAnchor = {col: nextCol, row: nextRow};
   this.selFocus = {col: nextCol, row: nextRow};
  } else {
   if (!extend && !keepExtras) this.extraSelections = [];
   this.activeCell = extend ? this.selAnchor : {col: nextCol, row: nextRow};
   if (!extend) this.selAnchor = {col: nextCol, row: nextRow};
   this.selFocus = {col: nextCol, row: nextRow};
  }
  this.broadcastCursor();
  this.updateSelectionVisuals();
 }

 stepFromActiveCell(dx, dy) {
  const sheet = this.activeSheet();
  const curMerge = findMergeAt(sheet?.merges, this.activeCell.col, this.activeCell.row);
  let targetCol = this.activeCell.col + dx;
  let targetRow = this.activeCell.row + dy;
  if (curMerge) {
   if (dx > 0) targetCol = curMerge.c2 + 1;
   else if (dx < 0) targetCol = curMerge.c1 - 1;
   if (dy > 0) targetRow = curMerge.r2 + 1;
   else if (dy < 0) targetRow = curMerge.r1 - 1;
  }
  return {col: targetCol, row: targetRow};
 }

 findJumpEdge(sheet, col, row, dx, dy) {
  const maxCol = Math.max(0, (sheet?.colCount || 10) - 1);
  const maxRow = Math.max(0, (sheet?.rowCount || 25) - 1);
  const hasVal = (c, r) => {
   const v = sheet?.cells?.[cellKey(c, r)]?.raw;
   return v !== undefined && v !== null && String(v) !== '';
  };
  let c = col;
  let r = row;
  const nc = c + dx;
  const nr = r + dy;
  if (nc < 0 || nc > maxCol || nr < 0 || nr > maxRow) return {col: c, row: r};
  if (hasVal(c, r) && hasVal(nc, nr)) {
   while (c + dx >= 0 && c + dx <= maxCol && r + dy >= 0 && r + dy <= maxRow && hasVal(c + dx, r + dy)) {
    c += dx;
    r += dy;
   }
   return {col: c, row: r};
  }
  c = nc;
  r = nr;
  while (c >= 0 && c <= maxCol && r >= 0 && r <= maxRow && !hasVal(c, r)) {
   if (c + dx < 0 || c + dx > maxCol || r + dy < 0 || r + dy > maxRow) break;
   c += dx;
   r += dy;
  }
  return {col: c, row: r};
 }

 broadcastCursor() {
  const sheet = this.activeSheet();
  if (!sheet || !this.rt?.signal) return;
  const now = Date.now();
  if (now - this._lastCursorSent < 45) return;
  this._lastCursorSent = now;
  const key = cellKey(this.activeCell.col, this.activeCell.row);
  this.rt.signal('ark-cursor', {
   sheetId: sheet.id,
   key,
   range: this.selectionRangeRef(),
   name: this.me?.name || this.getAttribute('name') || 'Deltagare',
   color: this.me?.color || '#fbbf24'
  });
 }

 computeSelectionStats() {
  const sheet = this.activeSheet();
  if (!sheet) return {count: 0};
  const evalCells = this.evaluatedSheet(sheet.id).cells || {};
  const keys = this.selectedKeys();
  const nums = [];
  let nonEmpty = 0;
  for (const k of keys) {
   const rec = evalCells[k];
   if (!rec || rec.display === '') continue;
   nonEmpty++;
   if (typeof rec.numeric === 'number' && Number.isFinite(rec.numeric)) {
    nums.push(rec.numeric);
   } else if (typeof rec.value === 'number' && Number.isFinite(rec.value)) {
    nums.push(rec.value);
   }
  }
  if (nums.length === 0) return {count: nonEmpty};
  const sum = nums.reduce((a, b) => a + b, 0);
  return {
   count: nonEmpty,
   numCount: nums.length,
   sum,
   avg: sum / nums.length,
   min: Math.min(...nums),
   max: Math.max(...nums)
  };
 }

 startInlineEdit(key, initialChar = null) {
  const sheet = this.activeSheet();
  if (!sheet || !canEditArk(this.doc, this.me)) return;
  const existingRaw = sheet.cells?.[key]?.raw ?? '';
  this.editingKey = key;
  this.editingDraft = initialChar !== null ? initialChar : existingRaw;
  this.render();
  const inp = this.root.querySelector('.a-cell-editor');
  if (inp) {
   inp.focus({preventScroll: true});
   const len = inp.value.length;
   inp.setSelectionRange?.(initialChar !== null ? len : 0, len);
  }
 }

 commitInlineEdit(keepFocusOnShell = false, moveDir = null) {
  if (!this.editingKey) return;
  const sheet = this.activeSheet();
  const key = this.editingKey;
  const inp = this.root.querySelector('.a-cell-editor');
  let nextRaw = inp ? inp.value : this.editingDraft;
  const trimmed = String(nextRaw || '').trimStart();

  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
   const slash = matchSlashCommands(trimmed);
   if (slash?.items?.length) {
    this.executeSlashCommand(slash.items[0], slash.arg);
    if (moveDir) this.setSelection(this.selFocus.col + (moveDir.dx || 0), this.selFocus.row + (moveDir.dy || 0), false);
    if (keepFocusOnShell) this.shell?.focus({preventScroll: true});
    return;
   }
  } else if (trimmed.startsWith('//')) {
   nextRaw = trimmed.slice(1);
  }

  this.editingKey = null;
  this.editingDraft = '';

  const prevCell = sheet?.cells?.[key];
  const prevRaw = prevCell?.raw ?? '';
  if (sheet && nextRaw !== prevRaw) {
   const hadLiveRef = Boolean(prevCell?.liveRef);
   this.sendOp({type: 'cell:set', sheetId: sheet.id, key, raw: nextRaw, ...(hadLiveRef ? {liveRef: null} : {})});
   if (hadLiveRef) this.showToast(`Manuell ändring — live-länk bortkopplad för ${key}`);
  } else {
   this.render();
  }

  if (moveDir) {
   const nextStep = this.stepFromActiveCell(moveDir.dx || 0, moveDir.dy || 0);
   this.setSelection(nextStep.col, nextStep.row, false);
  }
  if (keepFocusOnShell) {
   this.shell?.focus({preventScroll: true});
  }
 }

 cancelInlineEdit() {
  if (!this.editingKey) return;
  this.editingKey = null;
  this.editingDraft = '';
  this.render();
  this.shell?.focus({preventScroll: true});
 }

 handleHostKeyUp(e) {
  if (e.key === 'ArrowUp' || e.key === 'ArrowDown' || e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
   this._heldArrowKeys.delete(e.key);
  }
  if (e.key === 'Alt' && this.xrayAltHeld) {
   this.xrayAltHeld = false;
   this.renderXrayOverlay();
  }
 }

 recordArrowKeyDown(key) {
  if (key === 'ArrowUp' || key === 'ArrowDown' || key === 'ArrowLeft' || key === 'ArrowRight') {
   this._heldArrowKeys.add(key);
  }
 }

 getHeldArrowMoveDir() {
  if (!this._heldArrowKeys?.size) return null;
  let dx = 0;
  let dy = 0;
  if (this._heldArrowKeys.has('ArrowLeft')) dx -= 1;
  if (this._heldArrowKeys.has('ArrowRight')) dx += 1;
  if (this._heldArrowKeys.has('ArrowUp')) dy -= 1;
  if (this._heldArrowKeys.has('ArrowDown')) dy += 1;
  return dx !== 0 || dy !== 0 ? {dx, dy} : null;
 }

 clearXrayHold() {
  if (!this.xrayAltHeld) return;
  this.xrayAltHeld = false;
  this.syncTableSelectionUi();
  this.renderXrayOverlay();
 }

 resetTransientDragState() {
  this.isDraggingSel = false;
  this.isDraggingFill = false;
  this.isDraggingPointRef = false;
  this.isPickingChartRange = false;
  this.chartPickAnchor = null;
  this.chartPickFocus = null;
  this.chartDrag = null;
  this.chartResize = null;
  this.fillEnd = null;
  this.dragFreeze = null;
  this.clearFreezeDragGuide();
  this._suppressEditorBlurCommit = false;
  this._heldArrowKeys.clear();
  this._ctrlClickCandidate = null;
  this.clearXrayHold();
 }

 handleHostKeyDown(e) {
  if (!this.doc || isEventInsideSuiteModal(e)) return;
  const composed = typeof e.composedPath === 'function' ? e.composedPath() : [e.target];
  const inside = composed.includes(this) || this.root.contains(this.root.activeElement) || isToolElementActiveForClipboard(this, e, {allowEditable: true});
  if (!inside) return;

  this.recordArrowKeyDown(e.key);

  if (e.key === 'Alt' && !this.xrayAltHeld) {
   this.xrayAltHeld = true;
   this.renderXrayOverlay();
  }

  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
   e.preventDefault();
   e.stopPropagation();
   this.openSearch();
   return;
  }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
   e.preventDefault();
   e.stopPropagation();
   this.openFinder();
   return;
  }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
   e.preventDefault();
   e.stopPropagation();
   void this.saveNow();
   return;
  }

  if (this._patternConfirmEl && this._patternConfirmEl.isConnected === false) {
   this.closePatternConfirmPopover();
  }
  if (this._patternConfirmEl) {
   if (e.key === 'Escape') {
    e.preventDefault();
    e.stopPropagation();
    this.closePatternConfirmPopover();
    this.shell?.focus({preventScroll: true});
    return;
   }
   if (this._patternConfirmNav) {
    this._patternConfirmNav(e);
    return;
   }
  }

  if (e.key === 'Escape') {
   if (this.pendingPlacement) {
    e.preventDefault();
    e.stopPropagation();
    this.pendingPlacement = null;
    this.render();
    return;
   }
   if (this.quickCalcPop) {
    e.preventDefault();
    e.stopPropagation();
    this.quickCalcPop = null;
    this.render();
    return;
   }
   if (this.modalKind) {
    e.preventDefault();
    e.stopPropagation();
    this.modalKind = null;
    this.render();
    return;
   }
   if (this.selectedChartId) {
    e.preventDefault();
    e.stopPropagation();
    this.selectedChartId = null;
    this.render();
    return;
   }
   if (this.goalSeek) {
    e.preventDefault();
    e.stopPropagation();
    this.cancelGoalSeek();
    return;
   }
   if (this.whatIf) {
    e.preventDefault();
    e.stopPropagation();
    this.cancelWhatIf();
    return;
   }
   if (this.editingSheetTabId !== null) {
    e.preventDefault();
    e.stopPropagation();
    this.cancelSheetTabRename();
    return;
   }
   if (this.editingChartRangeId !== null) {
    e.preventDefault();
    e.stopPropagation();
    this.editingChartRangeId = null;
    this.isPickingChartRange = false;
    this.chartPickAnchor = null;
    this.chartPickFocus = null;
    this.render();
    return;
   }
   if (this.editingColHeader !== null) {
    e.preventDefault();
    e.stopPropagation();
    this.cancelColumnRename();
    return;
   }
   if (this.editingKey) {
    if (this.acState) {
     this.acState = null;
     this.renderAutocompletePopup(null);
     e.preventDefault();
     e.stopPropagation();
     return;
    }
    e.preventDefault();
    e.stopPropagation();
    this.cancelInlineEdit();
    return;
   }
   if (this._searchCtrl?.isOpen()) {
    e.preventDefault();
    e.stopPropagation();
    this._searchCtrl.close();
    return;
   }
   if (
    this.themePopOpen ||
    this.colorPopOpen ||
    this.scenarioPopOpen ||
    this.sendPopOpen ||
    this.freezePopOpen ||
    this.sortPopOpen ||
    this.activeTableFilterPop
   ) {
    e.preventDefault();
    e.stopPropagation();
    this.closeAllPopovers();
    this.render();
    return;
   }
   const curSheet = this.activeSheet();
   const activeTbl = curSheet ? this.selectedTable(curSheet) : null;
   if (this.selAnchor.col !== this.selFocus.col || this.selAnchor.row !== this.selFocus.row || (this.extraSelections || []).length > 0 || activeTbl) {
    e.preventDefault();
    e.stopPropagation();
    this.extraSelections = [];
    if (activeTbl) this.dismissedTableBarId = activeTbl.id;
    this.setSelection(this.activeCell.col, this.activeCell.row, false);
    this.syncTableSelectionUi();
    return;
   }
  }

  if ((e.ctrlKey || e.metaKey) && e.altKey && !e.shiftKey && e.key.toLowerCase() === 'v') {
   e.preventDefault();
   e.stopPropagation();
   this.openClipboardHistory();
   return;
  }
  if ((e.ctrlKey || e.metaKey) && e.shiftKey && !e.altKey && e.key.toLowerCase() === 'h' && !this.isEditingFocusedElement()) {
   e.preventDefault();
   e.stopPropagation();
   this.openClipboardHistory();
   return;
  }

  if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'c' && !this.isEditingFocusedElement()) {
   const selText = this.root?.getSelection?.()?.toString?.() || globalThis.getSelection?.()?.toString?.() || '';
   if (!selText.trim() && isToolElementActiveForClipboard(this, e)) {
    this.handleCopyEvent(null);
    return;
   }
  }

  if ((e.ctrlKey || e.metaKey) && e.shiftKey && !e.altKey && e.key.toLowerCase() === 'c' && !this.isEditingFocusedElement()) {
   e.preventDefault();
   e.stopPropagation();
   this.copySelectionValuesOnly();
   return;
  }

  if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'v' && !this.isEditingFocusedElement()) {
   if (this.internalClipboard || navigator.clipboard?.readText) {
    e.preventDefault();
    e.stopPropagation();
    void this.pasteValuesShortcut();
   }
   return;
  }

  const activeEl = this.root.activeElement || composed[0];
  if (
   activeEl?.isContentEditable ||
   activeEl?.matches?.('input, textarea, select, [contenteditable], [contenteditable="true"]') ||
   e.target?.isContentEditable ||
   e.target?.matches?.('input, textarea, select, [contenteditable], [contenteditable="true"]')
  ) {
   return;
  }
  if (this.modalKind || this._searchCtrl?.isOpen()) {
   if (e.key === ' ' && !activeEl?.matches?.('button, [role="button"], a[href]')) {
    e.preventDefault();
   }
   return;
  }

  if (e.key === '?' && !e.ctrlKey && !e.metaKey && !e.altKey) {
   if (
    this.themePopOpen ||
    this.colorPopOpen ||
    this.scenarioPopOpen ||
    this.sendPopOpen ||
    this.freezePopOpen ||
    this.sortPopOpen ||
    this.activeTableFilterPop ||
    this._patternConfirmEl ||
    this.quickCalcPop ||
    this.editingKey ||
    this.editingSheetTabId !== null ||
    this.editingColHeader !== null ||
    this.editingChartRangeId !== null ||
    this.root?.querySelector?.('.suite-ref-popover, .suite-context-menu, .ark-ctx-menu')
   ) {
    return;
   }
   e.preventDefault();
   e.stopPropagation();
   this.openShortcutsModal();
   return;
  }

  const sheet = this.activeSheet();
  if (!sheet) return;

  if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'b') {
   e.preventDefault();
   e.stopPropagation();
   this.toggleBoldSelection();
   return;
  }
  const fmtKind = matchTextFormatShortcut(e);
  if (fmtKind) {
   e.preventDefault();
   e.stopPropagation();
   this.toggleStyleSelection(fmtKind);
   return;
  }

  if ((e.ctrlKey || e.metaKey) && e.key === ' ') {
   e.preventDefault();
   e.stopPropagation();
   if (e.repeat) return;
   if (!e.shiftKey && !e.altKey && canEditArk(this.doc, this.me) && this.selectedKeys().length > 1) {
    const evalCells = this.lastEvalCells || this.evaluatedSheet(sheet.id).cells || {};
    const pat = analyzeSelectionPattern(sheet, evalCells, this.selectionBounds());
    if (pat && pat.confidence >= 0.9) {
     this.triggerSmartPatternFill({count: 5, asFormula: false});
     return;
    }
   }
   const maxR = Math.max(0, (sheet.rowCount || 25) - 1);
   if (!e.shiftKey) this.extraSelections = [];
   this.selAnchor = {col: this.activeCell.col, row: 0};
   this.selFocus = {col: this.activeCell.col, row: maxR};
   this.updateSelectionVisuals();
   return;
  }
  if (e.shiftKey && e.key === ' ') {
   e.preventDefault();
   e.stopPropagation();
   if (e.repeat) return;
   const maxC = Math.max(0, (sheet.colCount || 10) - 1);
   this.extraSelections = [];
   this.selAnchor = {col: 0, row: this.activeCell.row};
   this.selFocus = {col: maxC, row: this.activeCell.row};
   this.updateSelectionVisuals();
   return;
  }

  if (e.key === 'ArrowUp' || e.key === 'ArrowDown' || e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
   e.preventDefault();
   const dx = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
   const dy = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0;
   const base = e.shiftKey ? this.selFocus : this.activeCell;
   if (e.ctrlKey || e.metaKey) {
    const rowCount = sheet.rowCount || 25;
    const {r1, r2} = this.selectionBounds();
    const isFullColSel = r1 === 0 && r2 === rowCount - 1 && dx !== 0 && dy === 0;
    if (isFullColSel && e.shiftKey) {
     const nextCol = Math.max(0, Math.min((sheet.colCount || 10) - 1, base.col + dx));
     this.setSelection(nextCol, rowCount - 1, true, {keepExtras: true});
     return;
    }
    const edge = this.findJumpEdge(sheet, base.col, base.row, dx, dy);
    const targetCol = edge.col === base.col && dx !== 0 ? base.col + dx : edge.col;
    const targetRow = edge.row === base.row && dy !== 0 ? base.row + dy : edge.row;
    this.setSelection(targetCol, targetRow, e.shiftKey, {keepExtras: e.shiftKey});
    return;
   }
   if (!e.shiftKey) {
    const nextStep = this.stepFromActiveCell(dx, dy);
    this.setSelection(nextStep.col, nextStep.row, false);
   } else {
    this.setSelection(base.col + dx, base.row + dy, true);
   }
   return;
  }

  if (e.key === 'Tab') {
   e.preventDefault();
   const dx = e.shiftKey ? -1 : 1;
   const nextStep = this.stepFromActiveCell(dx, 0);
   this.setSelection(nextStep.col, nextStep.row, false);
   return;
  }

  if (e.key === 'Enter') {
   e.preventDefault();
   const heldDir = this.getHeldArrowMoveDir();
   if (heldDir) {
    if (!e.shiftKey) {
     const nextStep = this.stepFromActiveCell(heldDir.dx, heldDir.dy);
     this.setSelection(nextStep.col, nextStep.row, false);
    } else {
     this.setSelection(this.activeCell.col + heldDir.dx, this.activeCell.row + heldDir.dy, true);
    }
   } else if (e.shiftKey) {
    const nextStep = this.stepFromActiveCell(0, -1);
    this.setSelection(nextStep.col, nextStep.row, false);
   } else {
    this.startInlineEdit(cellKey(this.activeCell.col, this.activeCell.row));
   }
   return;
  }

  if (e.key === 'F2') {
   e.preventDefault();
   this.startInlineEdit(cellKey(this.activeCell.col, this.activeCell.row));
   return;
  }

  if (e.key === ' ') {
   e.preventDefault();
   e.stopPropagation();
   if (e.repeat) return;
   const colType = sheet.columns?.[String(this.activeCell.col)]?.type || 'text';
   const isFrozen = (sheet.frozenRows || 0) > 0 && this.activeCell.row < sheet.frozenRows;
   if (colType === 'checkbox' && !isFrozen && canEditArk(this.doc, this.me)) {
    this.sendOp({type: 'cell:toggleCheckbox', sheetId: sheet.id, key: cellKey(this.activeCell.col, this.activeCell.row)});
   }
   return;
  }

  if (e.key === 'Delete' || e.key === 'Backspace') {
   e.preventDefault();
   this.clearSelectedCells();
   return;
  }

  if (!e.ctrlKey && !e.metaKey && !e.altKey && e.key.length === 1) {
   e.preventDefault();
   this.startInlineEdit(cellKey(this.activeCell.col, this.activeCell.row), e.key);
  }
 }

 clearSelectedCells() {
  const sheet = this.activeSheet();
  if (!sheet || !canEditArk(this.doc, this.me)) return;
  const changes = this.selectedKeys().map(key => ({
   key,
   raw: '',
   ...(sheet.cells?.[key]?.liveRef ? {liveRef: null} : {})
  }));
  if (changes.length) this.sendOp({type: 'cell:batch', sheetId: sheet.id, changes});
 }

 toggleStyleSelection(prop = 'bold') {
  const sheet = this.activeSheet();
  if (!sheet || !canEditArk(this.doc, this.me)) return;
  const keys = this.selectedKeys();
  const activeKey = cellKey(this.activeCell.col, this.activeCell.row);
  const validProp = prop === 'italic' || prop === 'underline' || prop === 'strike' ? prop : 'bold';
  const nextVal = !sheet.cells?.[activeKey]?.[validProp];
  if (!this.sendOp({type: 'cell:style', sheetId: sheet.id, keys, patch: {[validProp]: nextVal}}, {skipRender: true})) {
   return;
  }
  if (validProp === 'bold') this.patchBoldInDom(keys, nextVal);
  else this.patchStyleInDom(keys, validProp, nextVal);
 }

 toggleBoldSelection() {
  return this.toggleStyleSelection('bold');
 }

 patchBoldInDom(keys, nextBold) {
  return this.patchStyleInDom(keys, 'bold', nextBold);
 }

 patchStyleInDom(keys, prop, nextVal) {
  if (!this.shell) return;
  const keySet = new Set(keys);
  const clsMap = {bold: 'is-bold', italic: 'is-italic', underline: 'is-underline', strike: 'is-strike'};
  const cls = clsMap[prop] || 'is-bold';
  for (const td of this.shell.querySelectorAll('.a-cell[data-key]')) {
   if (keySet.has(td.dataset.key)) {
    td.classList.toggle(cls, Boolean(nextVal));
   }
  }
  if (prop === 'bold') this.shell.querySelector('[data-action="bold"]')?.classList.toggle('on', Boolean(nextVal));
  const undoBtn = this.shell.querySelector('[data-action="undo"]');
  if (undoBtn) undoBtn.disabled = !this.history?.canUndo();
  const redoBtn = this.shell.querySelector('[data-action="redo"]');
  if (redoBtn) redoBtn.disabled = !this.history?.canRedo();
 }

 startColumnRename(colIdx) {
  const sheet = this.activeSheet();
  if (!sheet || !canEditArk(this.doc, this.me)) return;
  this.editingKey = null;
  this.editingDraft = '';
  this.editingColHeader = colIdx;
  this.render();
  requestAnimationFrame(() => {
   const inp = this.shell?.querySelector(`.a-col-rename-input[data-col-rename="${colIdx}"]`);
   inp?.focus?.();
   inp?.select?.();
  });
 }

 commitColumnRename(colIdx, rawVal) {
  if (this.editingColHeader !== colIdx) return;
  const sheet = this.activeSheet();
  this.editingColHeader = null;
  const lbl = colIndexToLabel(colIdx);
  const nextTitle = safeStr(rawVal).trim().slice(0, 60) || lbl;
  const prevTitle = safeStr(sheet?.columns?.[String(colIdx)]?.title || lbl).trim() || lbl;
  if (sheet && nextTitle !== prevTitle) {
   this.sendOp({type: 'col:update', sheetId: sheet.id, col: colIdx, patch: {title: nextTitle}});
  } else {
   this.render();
  }
  this.shell?.focus({preventScroll: true});
 }

 cancelColumnRename() {
  if (this.editingColHeader === null) return;
  this._suppressColRenameBlur = true;
  this.editingColHeader = null;
  this.render();
  this._suppressColRenameBlur = false;
  this.shell?.focus({preventScroll: true});
 }

 startSheetTabRename(sheetId) {
  if (!this.doc?.sheets?.[sheetId] || !canEditArk(this.doc, this.me)) return;
  this.editingKey = null;
  this.editingDraft = '';
  this.editingColHeader = null;
  this.editingSheetTabId = sheetId;
  this.render();
  requestAnimationFrame(() => {
   const inp = this.shell?.querySelector(`.a-tab-rename-input[data-sheet-rename="${sheetId}"]`);
   inp?.focus?.();
   inp?.select?.();
  });
 }

 commitSheetTabRename(sheetId, rawVal) {
  if (this.editingSheetTabId !== sheetId) return;
  this.editingSheetTabId = null;
  const curName = safeStr(this.doc?.sheets?.[sheetId]?.name).trim();
  const nextName = safeStr(rawVal).trim().slice(0, 40);
  if (nextName && nextName !== curName) {
   this.sendOp({type: 'sheet:rename', sheetId, name: nextName}, {recordUndo: false});
  } else {
   this.render();
  }
  this.shell?.focus({preventScroll: true});
 }

 cancelSheetTabRename() {
  if (this.editingSheetTabId === null) return;
  this._suppressTabRenameBlur = true;
  this.editingSheetTabId = null;
  this.render();
  this._suppressTabRenameBlur = false;
  this.shell?.focus({preventScroll: true});
 }

 setGridZoom(nextZoomOrDir) {
  const steps = [0.85, 1, 1.15, 1.3, 1.5];
  const cur = this.gridZoom || 1;
  let next = cur;
  if (nextZoomOrDir === 'in') {
   next = steps.find(z => z > cur + 0.01) ?? steps[steps.length - 1];
  } else if (nextZoomOrDir === 'out') {
   const rev = [...steps].reverse();
   next = rev.find(z => z < cur - 0.01) ?? steps[0];
  } else if (nextZoomOrDir === 'reset') {
   next = 1;
  } else {
   const parsed = Number(nextZoomOrDir);
   if (Number.isFinite(parsed)) next = Math.max(0.85, Math.min(1.5, Math.round(parsed * 100) / 100));
  }
  if (Math.abs(next - cur) < 0.005) return;
  this.gridZoom = next;
  if (this.roomId && this.doc) {
   saveViewState(this.roomId, {activeSheetId: this.doc.activeSheetId, gridZoom: this.gridZoom});
  }
  this.render();
 }

 measureGridTextPx(text, bold = false) {
  if (!this._measureCtx && typeof document !== 'undefined') {
   const canvas = document.createElement('canvas');
   this._measureCtx = canvas.getContext?.('2d') || null;
  }
  if (this._measureCtx) {
   this._measureCtx.font = `${bold ? '700 ' : ''}13px system-ui, -apple-system, Segoe UI, sans-serif`;
   return this._measureCtx.measureText(safeStr(text)).width;
  }
  return null;
 }

 selectionHasMerge(sheet = this.activeSheet()) {
  if (!sheet?.merges?.length) return false;
  const bounds = this.selectionBounds();
  return sheet.merges.some(m => m && m.c1 <= bounds.c2 && m.c2 >= bounds.c1 && m.r1 <= bounds.r2 && m.r2 >= bounds.r1);
 }

 mergeSelectedCells() {
  const sheet = this.activeSheet();
  if (!sheet || !canEditArk(this.doc, this.me)) return false;
  const bounds = expandBoundsForMerges(sheet.merges, this.selectionBounds());
  if (!bounds || (bounds.c1 === bounds.c2 && bounds.r1 === bounds.r2)) {
   this.showToast('Markera minst två celler för att slå ihop');
   return false;
  }
  const ok = this.sendOp({type: 'cell:merge', sheetId: sheet.id, ...bounds});
  if (ok) {
   this.setSelection(bounds.c1, bounds.r1, false);
   this.showToast(`Slog ihop ${cellKey(bounds.c1, bounds.r1)}:${cellKey(bounds.c2, bounds.r2)} (Ctrl+Z ångrar)`);
  }
  return ok;
 }

 unmergeSelectedCells() {
  const sheet = this.activeSheet();
  if (!sheet || !canEditArk(this.doc, this.me)) return false;
  const bounds = this.selectionBounds();
  const ok = this.sendOp({type: 'cell:unmerge', sheetId: sheet.id, ...bounds});
  if (ok) this.showToast('Delade upp sammanslagna celler (Ctrl+Z ångrar)');
  return ok;
 }

 openCellHistoryModal(key = cellKey(this.activeCell.col, this.activeCell.row)) {
  const parsed = parseCellKey(key);
  this.cellHistoryKey = parsed ? parsed.key : cellKey(this.activeCell.col, this.activeCell.row);
  this.closeAllPopovers();
  this.modalKind = 'cell-history';
  this.render();
 }

 autoFitColumnWidth(colIdx) {
  const sheet = this.activeSheet();
  if (!sheet || !canEditArk(this.doc, this.me)) return;
  const evalCells = this.evaluatedSheet(sheet.id).cells || {};
  const width = computeAutoFitColumnWidth(sheet, evalCells, colIdx, {
   measureText: (txt, bold) => this.measureGridTextPx(txt, bold),
   isTableHeaderRow: r => {
    const tbl = findTableAtCell(sheet, colIdx, r);
    const tb = tbl ? parseTableBounds(tbl, sheet.name) : null;
    return Boolean(tb && r === tb.r1);
   }
  });
  this.sendOp({type: 'col:update', sheetId: sheet.id, col: colIdx, patch: {width}});
 }

 autoFitRowHeight(rowIdx) {
  const sheet = this.activeSheet();
  if (!sheet || !canEditArk(this.doc, this.me)) return;
  const evalCells = this.evaluatedSheet(sheet.id).cells || {};
  const colCount = sheet.colCount || 10;
  let maxLines = 1;
  for (let c = 0; c < colCount; c++) {
   const k = cellKey(c, rowIdx);
   const txt = safeStr(evalCells[k]?.display ?? sheet.cells?.[k]?.raw);
   if (!txt) continue;
   const colW = sheet.columns?.[String(c)]?.width || 130;
   const charsPerLine = Math.max(8, Math.floor((colW - 16) / 7.5));
   let linesForCell = 0;
   for (const seg of txt.split('\n')) {
    linesForCell += Math.max(1, Math.ceil(seg.length / charsPerLine));
   }
   if (linesForCell > maxLines) maxLines = linesForCell;
  }
  const nextHeight = maxLines <= 1 ? 29 : Math.max(38, Math.min(280, maxLines * 20 + 12));
  this.sendOp({type: 'row:update', sheetId: sheet.id, row: rowIdx, patch: {height: nextHeight === 29 ? null : nextHeight}});
 }

 applyChartRangeHighlight(rangeStr) {
  if (!this.shell) return;
  for (const td of this.shell.querySelectorAll('.a-cell[data-chart-range-hl]')) {
   delete td.dataset.chartRangeHl;
  }
  const sheet = this.activeSheet();
  const parsed = sheet && rangeStr ? parseRangeRef(rangeStr, sheet.name) : null;
  if (!parsed) return;
  for (let r = parsed.start.row; r <= parsed.end.row; r++) {
   for (let c = parsed.start.col; c <= parsed.end.col; c++) {
    const td = this.shell.querySelector(`.a-cell[data-key="${cellKey(c, r)}"]`);
    if (td) td.dataset.chartRangeHl = 'true';
   }
  }
 }

 previewChartRangeLive(chartId, rangeStr) {
  const sheet = this.activeSheet();
  const ch = sheet?.charts?.[chartId];
  if (!sheet || !ch || !this.shell) return;
  this.applyChartRangeHighlight(rangeStr);
  const pillBtn = this.shell.querySelector(`[data-chart-pick-range="${chartId}"]`);
  if (pillBtn) pillBtn.textContent = `⌖ ${rangeStr}`;
  const rangeInp = this.shell.querySelector(`[data-chart-range-input="${chartId}"]`);
  if (rangeInp && this.root.activeElement !== rangeInp) rangeInp.value = rangeStr;

  const bodyEl = this.shell.querySelector(`[data-chart-body="${chartId}"]`);
  if (!bodyEl) return;
  const ds = extractChartDataset(this.workingDoc(), sheet.id, {...ch, range: rangeStr}, {themeId: this.activeThemeId()});
  const themeId = this.activeThemeId();
  const themeMode = getStudioTheme(themeId).mode === 'light' ? 'light' : 'dark';
  const card = bodyEl.closest('.a-overlay-chart, .a-chart-card');
  const scale = this.gridZoom || 1;
  const w = card?.classList.contains('a-overlay-chart')
   ? Math.max(220, Math.round((ch.width || 440) * scale) - 20)
   : this.expandedChartId === ch.id
     ? 820
     : 480;
  const h = card?.classList.contains('a-overlay-chart')
   ? Math.max(120, Math.round((ch.height || 270) * scale) - 118)
   : this.expandedChartId === ch.id
     ? 260
     : 196;
  const svgStr = renderChartSvg(ds, {
   type: ch.type,
   width: w,
   height: h,
   showValues: ch.showValues !== false,
   themeMode,
   themeId
  });
  const docFrag = new DOMParser().parseFromString(svgStr, 'image/svg+xml');
  if (docFrag?.documentElement && docFrag.documentElement.nodeName.toLowerCase() === 'svg') {
   bodyEl.replaceChildren(document.importNode(docFrag.documentElement, true));
  }
 }

 toggleKpiActiveCell() {
  const sheet = this.activeSheet();
  if (!sheet || !canEditArk(this.doc, this.me)) return;
  const key = cellKey(this.activeCell.col, this.activeCell.row);
  const cur = sheet.cells?.[key];
  const nextKpi = !cur?.kpi;
  const colHdr = sheet.cells?.[cellKey(this.activeCell.col, 0)]?.raw || sheet.columns?.[String(this.activeCell.col)]?.title || '';
  const rowLbl = sheet.cells?.[cellKey(0, this.activeCell.row)]?.raw || '';
  const autoLabel = [rowLbl, colHdr].filter(Boolean).join(' · ') || `${sheet.name} ${key}`;
  this.sendOp({
   type: 'cell:set',
   sheetId: sheet.id,
   key,
   kpi: nextKpi,
   ...(nextKpi ? {kpiLabel: cur?.kpiLabel || autoLabel} : {})
  });
  this.showToast(nextKpi ? `KPI-cell markerad (${key})` : `KPI-markering borttagen`);
 }

 openLiveSourceForCell(key) {
  const sheet = this.activeSheet();
  const cell = sheet?.cells?.[key];
  const lr = cell?.liveRef;
  if (!lr?.sourceRoomId) return false;
  const ev = new CustomEvent('studio-open-room', {
   bubbles: true,
   composed: true,
   cancelable: true,
   detail: {
    roomId: lr.sourceRoomId,
    tool: lr.sourceTool || 'notes',
    label: lr.sourceTitle || ''
   }
  });
  this.dispatchEvent(ev);
  if (!this.inStudio) {
   this.showToast(`Live-källa: ${toolShortName(lr.sourceTool) || lr.sourceTool || 'Källa'}${lr.sourceTitle ? ` · ${lr.sourceTitle}` : ''}`);
  }
  return true;
 }

 unlinkLiveCell(key) {
  const sheet = this.activeSheet();
  if (!sheet || !sheet.cells?.[key]?.liveRef || !canEditArk(this.doc, this.me)) return false;
  this.sendOp({type: 'cell:set', sheetId: sheet.id, key, liveRef: null});
  this.showToast(`Live-länk bortkopplad — ${key} är nu statisk`);
  return true;
 }

 handleCopyEvent(e) {
  if (this.isEditingFocusedElement()) return;
  if (e && !isToolElementActiveForClipboard(this, e)) return;
  const sheet = this.activeSheet();
  if (!sheet) return;
  const now = Date.now();
  if (e?.clipboardData && this._lastCopyRecord && now - this._lastCopyRecord.at < 260 && this._lastCopyRecord.entry) {
   const cachedEntry = this._lastCopyRecord.entry;
   const cachedArkCells = this._lastCopyRecord.arkCells;
   this._lastCopyRecord = null;
   writeClipboardEntryToNative(cachedEntry, e);
   if (cachedArkCells) {
    try {
     e.clipboardData.setData('application/x-concept-ark-cells', JSON.stringify(cachedArkCells));
    } catch {
     /* ignore */
    }
   }
   return;
  }
  const {c1, c2, r1, r2} = this.selectionBounds();
  const rangeStr = `${cellKey(c1, r1)}:${cellKey(c2, r2)}`;
  const tsv = arkToTsv(this.workingDoc(), sheet.id, rangeStr);
  const evalCells = this.evaluatedSheet(sheet.id).cells || {};
  const matrixRaw = [];
  const matrixValues = [];
  const matrixStyles = [];
  let hasFormula = false;
  for (let r = r1; r <= r2; r++) {
   const rowRaw = [];
   const rowVals = [];
   const rowStyles = [];
   for (let c = c1; c <= c2; c++) {
    const k = cellKey(c, r);
    const cellObj = sheet.cells?.[k];
    const raw = cellObj?.raw ?? '';
    if (raw.startsWith('=')) hasFormula = true;
    const rec = evalCells[k];
    const valStr =
     typeof rec?.numeric === 'number' && Number.isFinite(rec.numeric)
      ? String(rec.numeric)
      : rec?.value !== undefined && rec?.value !== null && rec?.value !== ''
        ? String(rec.value)
        : raw.startsWith('=')
          ? ''
          : raw;
    rowRaw.push(raw);
    rowVals.push(valStr);
    rowStyles.push({
     ...(cellObj?.bold ? {bold: true} : {}),
     ...(cellObj?.italic ? {italic: true} : {}),
     ...(cellObj?.underline ? {underline: true} : {}),
     ...(cellObj?.strike ? {strike: true} : {}),
     ...(cellObj?.bg ? {bg: cellObj.bg} : {}),
     ...(cellObj?.align ? {align: cellObj.align} : {})
    });
   }
   matrixRaw.push(rowRaw);
   matrixValues.push(rowVals);
   matrixStyles.push(rowStyles);
  }
  this.internalClipboard = {tsv, matrixRaw, matrixValues, matrixStyles, hasFormula, originCol: c1, originRow: r1};
  const clipEntry = pushClipboardEntry({
   kind: 'ark-cells',
   sourceTool: 'ark',
   sourceTitle: `${this.doc?.title || 'Ark'} · ${sheet.name} (${rangeStr})`,
   preview: tsv.replace(/\s+/g, ' ').trim().slice(0, 140) || rangeStr,
   plainText: tsv,
   payload: this.internalClipboard
  });
  this._lastCopyRecord = clipEntry ? {entry: clipEntry, arkCells: this.internalClipboard, at: now} : null;
  if (e?.clipboardData) {
   if (clipEntry) writeClipboardEntryToNative(clipEntry, e);
   else {
    e.preventDefault();
    e.clipboardData.setData('text/plain', tsv);
   }
   try {
    e.clipboardData.setData('application/x-concept-ark-cells', JSON.stringify(this.internalClipboard));
   } catch {
    // Vissa webbläsare begränsar anpassade MIME-typer
   }
  } else if (clipEntry) {
   writeClipboardEntryToNative(clipEntry, null);
  } else {
   navigator.clipboard?.writeText?.(tsv);
  }
  this.showToast(hasFormula ? 'Kopierat! Ctrl+V = formler · Ctrl+Shift+V = värden' : `Kopierade ${rangeStr} ✓`, {
   label: 'Kopiera samma värde',
   act: 'copy-same-value'
  });
 }

 copySelectionValuesOnly(e = null) {
  if (this.isEditingFocusedElement()) return false;
  const sheet = this.activeSheet();
  if (!sheet) return false;
  const {c1, c2, r1, r2} = this.selectionBounds();
  const rangeStr = `${cellKey(c1, r1)}:${cellKey(c2, r2)}`;
  const evalCells = this.evaluatedSheet(sheet.id).cells || {};
  const matrixValues = [];
  const matrixStyles = [];
  const tsvRows = [];
  for (let r = r1; r <= r2; r++) {
   const rowVals = [];
   const rowStyles = [];
   for (let c = c1; c <= c2; c++) {
    const k = cellKey(c, r);
    const cellObj = sheet.cells?.[k];
    const raw = cellObj?.raw ?? '';
    const rec = evalCells[k];
    const valStr =
     typeof rec?.numeric === 'number' && Number.isFinite(rec.numeric)
      ? String(rec.numeric)
      : rec?.value !== undefined && rec?.value !== null && rec?.value !== ''
        ? String(rec.value)
        : raw.startsWith('=')
          ? ''
          : raw;
    rowVals.push(valStr);
    rowStyles.push({});
   }
   matrixValues.push(rowVals);
   matrixStyles.push(rowStyles);
   tsvRows.push(rowVals.join('\t'));
  }
  const valTsv = tsvRows.join('\n');
  this.internalClipboard = {
   tsv: valTsv,
   matrixRaw: matrixValues,
   matrixValues,
   matrixStyles,
   hasFormula: false,
   originCol: c1,
   originRow: r1
  };
  pushClipboardEntry({
   kind: 'ark-cells',
   sourceTool: 'ark',
   sourceTitle: `${this.doc?.title || 'Ark'} · ${sheet.name} (${rangeStr}) · Samma värde`,
   preview: valTsv.replace(/\s+/g, ' ').trim().slice(0, 140) || rangeStr,
   plainText: valTsv,
   payload: this.internalClipboard
  });
  if (e?.clipboardData) {
   e.preventDefault();
   e.clipboardData.setData('text/plain', valTsv);
  } else {
   navigator.clipboard?.writeText?.(valTsv);
  }
  this.showToast('Kopierade samma värde! (Ctrl+V klistrar in fasta värden)');
  return true;
 }

 handleCutEvent(e) {
  if (this.isEditingFocusedElement()) return;
  if (e && !isToolElementActiveForClipboard(this, e)) return;
  this.handleCopyEvent(e);
  this.clearSelectedCells();
 }

 pasteInternal({valuesOnly = false, clipOverride = null} = {}) {
  const sheet = this.activeSheet();
  const clip = clipOverride || this.internalClipboard;
  if (!sheet || !clip || !canEditArk(this.doc, this.me)) return false;
  const formulaChanges = [];
  const valueChanges = [];
  const isSingleCopiedCell = clip.matrixRaw?.length === 1 && clip.matrixRaw[0]?.length === 1;
  const selectedList = this.selectedKeys();

  if (isSingleCopiedCell && selectedList.length > 1) {
   const raw = clip.matrixRaw[0][0] ?? '';
   const valRaw = clip.matrixValues?.[0]?.[0] ?? raw;
   const st = clip.matrixStyles?.[0]?.[0] || {};
   for (const targetKey of selectedList) {
    const tp = parseCellKey(targetKey);
    if (!tp) continue;
    const dCol = tp.col - clip.originCol;
    const dRow = tp.row - clip.originRow;
    const shifted = raw.startsWith('=') ? shiftFormulaReferences(raw, dCol, dRow) : raw;
    formulaChanges.push({...st, key: targetKey, raw: shifted});
    valueChanges.push({...st, key: targetKey, raw: valRaw});
   }
  } else {
   const dCol = this.activeCell.col - clip.originCol;
   const dRow = this.activeCell.row - clip.originRow;
   (clip.matrixRaw || []).forEach((row, ri) => {
    row.forEach((raw, ci) => {
     const targetKey = cellKey(this.activeCell.col + ci, this.activeCell.row + ri);
     const shifted = raw.startsWith('=') ? shiftFormulaReferences(raw, dCol, dRow) : raw;
     const valRaw = clip.matrixValues?.[ri]?.[ci] ?? raw;
     const st = clip.matrixStyles?.[ri]?.[ci] || {};
     formulaChanges.push({...st, key: targetKey, raw: shifted});
     valueChanges.push({...st, key: targetKey, raw: valRaw});
    });
   });
  }

  const changes = valuesOnly ? valueChanges : formulaChanges;
  if (!changes.length) return false;
  this.sendOp({type: 'cell:batch', sheetId: sheet.id, changes});
  if (clip.hasFormula) {
   this.lastPaste = {sheetId: sheet.id, formulaChanges, valueChanges, mode: valuesOnly ? 'values' : 'formula'};
   this.showToast(valuesOnly ? `Klistrade in ${changes.length} värden` : `Klistrade in ${changes.length} med formler`, {
    label: valuesOnly ? 'Byt till formler (=)' : 'Byt till bara värden',
    act: 'flip-paste'
   });
  } else {
   this.lastPaste = null;
   this.showToast(`Klistrade in ${changes.length} celler`);
  }
  return true;
 }

 flipLastPaste() {
  const lp = this.lastPaste;
  if (!lp || !canEditArk(this.doc, this.me)) return;
  const nextMode = lp.mode === 'values' ? 'formula' : 'values';
  const changes = nextMode === 'values' ? lp.valueChanges : lp.formulaChanges;
  if (!changes?.length) return;
  this.lastPaste = {...lp, mode: nextMode};
  this.sendOp({type: 'cell:batch', sheetId: lp.sheetId, changes});
  this.showToast(nextMode === 'values' ? 'Växlade till bara värden (t.ex. 20)' : 'Växlade till formler (=)', {
   label: nextMode === 'values' ? 'Byt till formler (=)' : 'Byt till bara värden',
   act: 'flip-paste'
  });
 }

 async pasteValuesShortcut() {
  if (this.internalClipboard && this.pasteInternal({valuesOnly: true})) return;
  try {
   const text = await navigator.clipboard?.readText?.();
   if (text) this.pasteExternalTextAtSelection(text);
  } catch {
   // Urklippsåtkomst nekad; användarens webbläsare hanterar ev. vanlig paste.
  }
 }

 handlePasteEvent(e) {
  if (this.isEditingFocusedElement()) return;
  if (e && !isToolElementActiveForClipboard(this, e)) return;
  const sheet = this.activeSheet();
  if (!sheet || !canEditArk(this.doc, this.me)) return;

  const customJson = e?.clipboardData?.getData?.('application/x-concept-ark-cells');
  if (customJson) {
   try {
    const parsedClip = JSON.parse(customJson);
    if (parsedClip && Array.isArray(parsedClip.matrixRaw)) {
     e.preventDefault();
     e.stopPropagation();
     this.internalClipboard = parsedClip;
     this.pasteInternal({valuesOnly: Boolean(e.shiftKey), clipOverride: parsedClip});
     return;
    }
   } catch {
    // Fall tillbaka till text/plain
   }
  }

  const resolved = resolveClipboardEntryForPaste(e?.clipboardData);
  if (resolved.entry) {
   const entry = resolved.entry;
   if (entry.kind === 'ark-cells' && entry.payload?.matrixRaw) {
    e.preventDefault();
    e.stopPropagation();
    this.internalClipboard = entry.payload;
    this.pasteInternal({valuesOnly: Boolean(e.shiftKey), clipOverride: entry.payload});
    return;
   }
   if (entry.kind === 'image' && entry.imageUrl) {
    e.preventDefault();
    e.stopPropagation();
    this.sendOp({type: 'cell:set', sheetId: sheet.id, key: this.activeCellKey(), raw: `[[img:${entry.imageUrl}|${entry.preview || 'Bild'}]]`});
    this.showToast('Klistrade in bild ✓');
    return;
   }
   const entryText = entry.plainText || entry.preview || '';
   if (entryText) {
    e.preventDefault();
    e.stopPropagation();
    this.pasteExternalTextAtSelection(entryText);
    return;
   }
  }

  const text = e?.clipboardData?.getData?.('text/plain') || '';
  if (!text) return;
  e.preventDefault();
  e.stopPropagation();

  const norm = s =>
   String(s || '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/\n+$/, '');
  if (this.internalClipboard && norm(text) === norm(this.internalClipboard.tsv)) {
   this.pasteInternal({valuesOnly: Boolean(e.shiftKey)});
   return;
  }

  this.pasteExternalTextAtSelection(text);
 }

 openClipboardHistory() {
  if (!this.root || !this.doc) return;
  openClipboardHistoryModal(this.root, {
   targetTool: 'ark',
   onPaste: (entry, {valuesOnly = false} = {}) => {
    if (!canEditArk(this.doc, this.me)) {
     this.showToast('Skrivskyddat blad — kan inte klistra in.');
     return;
    }
    if (entry.kind === 'ark-cells' && entry.payload?.matrixRaw) {
     this.internalClipboard = entry.payload;
     this.pasteInternal({valuesOnly, clipOverride: entry.payload});
     return;
    }
    if (entry.kind === 'image' && entry.imageUrl) {
     const sheet = this.activeSheet();
     if (!sheet) return;
     this.sendOp({type: 'cell:set', sheetId: sheet.id, key: this.activeCellKey(), raw: `[[img:${entry.imageUrl}|${entry.preview || 'Bild'}]]`});
     this.showToast('Klistrade in bild från urklippshistorik ✓');
     return;
    }
    const text = entry.plainText || entry.preview || '';
    if (text) this.pasteExternalTextAtSelection(text);
   },
   onToast: msg => this.showToast(msg)
  });
 }

 detectAutoSumRange(sheet, evalCells) {
  const {c1, c2, r1, r2} = this.selectionBounds();
  if (c1 !== c2 || r1 !== r2) {
   return resolveSmartRangeForQuickCalc(sheet, evalCells, {c1, c2, r1, r2});
  }
  const hasNum = (c, r) => {
   const rec = evalCells?.[cellKey(c, r)];
   return Boolean(
    rec &&
     rec.display !== '' &&
     ((typeof rec.numeric === 'number' && Number.isFinite(rec.numeric)) || (typeof rec.value === 'number' && Number.isFinite(rec.value)))
   );
  };
  const minRow = sheet.frozenRows || 0;
  let upStart = r1;
  while (upStart - 1 >= minRow && hasNum(c1, upStart - 1)) upStart--;
  if (upStart < r1) {
   return {
    c1,
    c2: c1,
    r1: upStart,
    r2: r1 - 1,
    rangeRef: `${cellKey(c1, upStart)}:${cellKey(c1, r1 - 1)}`,
    belowKey: cellKey(c1, r1),
    rightKey: cellKey(c1 + 1, upStart),
    numCount: r1 - upStart
   };
  }
  let leftStart = c1;
  while (leftStart - 1 >= 0 && hasNum(leftStart - 1, r1)) leftStart--;
  if (leftStart < c1) {
   return {
    c1: leftStart,
    c2: c1 - 1,
    r1,
    r2: r1,
    rangeRef: `${cellKey(leftStart, r1)}:${cellKey(c1 - 1, r1)}`,
    belowKey: cellKey(leftStart, r1 + 1),
    rightKey: cellKey(c1, r1),
    numCount: c1 - leftStart
   };
  }
  return resolveSmartRangeForQuickCalc(sheet, evalCells, {c1, c2, r1, r2});
 }

 openQuickCalc(fnName = 'SUMMA') {
  const sheet = this.activeSheet();
  if (!sheet) return;
  const evalCells = this.evaluatedSheet(sheet.id).cells || {};
  const smart = this.detectAutoSumRange(sheet, evalCells);
  this.quickCalcPop = {
   fn: String(fnName || 'SUMMA').toUpperCase(),
   ...smart
  };
  this.colorPopOpen = false;
  this.themePopOpen = false;
  this.render();
 }

 placeFormulaAtCell(targetKey, formula, {bold = false} = {}) {
  const sheet = this.activeSheet();
  const parsed = parseCellKey(targetKey);
  if (!sheet || !parsed || !canEditArk(this.doc, this.me)) return;
  this.quickCalcPop = null;
  this.pendingPlacement = null;
  this.sendOp({type: 'cell:set', sheetId: sheet.id, key: parsed.key, raw: formula, ...(bold ? {bold: true} : {})});
  this.setSelection(parsed.col, parsed.row, false);
  this.showToast(`Placerade ${formula} i ${parsed.key}`);
  this.shell?.focus({preventScroll: true});
 }

 activeFormulaInputEl() {
  const active = this.root.activeElement;
  if (active?.matches?.('.a-fx-input, .a-cell-editor') && String(active.value || '').startsWith('=')) return active;
  return null;
 }

 canPickCellForFormula() {
  const inp = this.activeFormulaInputEl();
  if (!inp) return false;
  if (this._pointingRef) return true;
  const pos = inp.selectionStart ?? inp.value.length;
  const before = inp.value.slice(0, pos);
  return /[=(;,+\-*/^&<>:\s]$/.test(before);
 }

 insertOrUpdateFormulaRef(col, row, isDragExtend = false) {
  const inp = this.activeFormulaInputEl() || this._pointingRef?.inputEl;
  if (!inp) return false;
  const val = String(inp.value || '');
  if (!val.startsWith('=')) return false;
  if (!isDragExtend || !this._pointingRef) {
   const selStart = inp.selectionStart ?? val.length;
   const selEnd = inp.selectionEnd ?? selStart;
   const refStr = cellKey(col, row);
   const nextVal = `${val.slice(0, selStart)}${refStr}${val.slice(selEnd)}`;
   inp.value = nextVal;
   const caret = selStart + refStr.length;
   inp.focus({preventScroll: true});
   inp.setSelectionRange?.(caret, caret);
   this._pointingRef = {anchorCol: col, anchorRow: row, start: selStart, end: caret, inputEl: inp};
  } else {
   const c1 = Math.min(this._pointingRef.anchorCol, col);
   const c2 = Math.max(this._pointingRef.anchorCol, col);
   const r1 = Math.min(this._pointingRef.anchorRow, row);
   const r2 = Math.max(this._pointingRef.anchorRow, row);
   const refStr = c1 === c2 && r1 === r2 ? cellKey(c1, r1) : `${cellKey(c1, r1)}:${cellKey(c2, r2)}`;
   const nextVal = `${val.slice(0, this._pointingRef.start)}${refStr}${val.slice(this._pointingRef.end)}`;
   inp.value = nextVal;
   const caret = this._pointingRef.start + refStr.length;
   this._pointingRef.end = caret;
   inp.focus({preventScroll: true});
   inp.setSelectionRange?.(caret, caret);
  }
  if (inp.classList.contains('a-cell-editor')) {
   this.editingDraft = inp.value;
   const fxInp = this.shell?.querySelector('.a-fx-input');
   if (fxInp && this.root.activeElement !== fxInp) fxInp.value = inp.value;
  }
  this.updateFormulaAssist(inp, inp.classList.contains('a-cell-editor') ? 'cell' : 'fx');
  return true;
 }

 stepFormulaArrowPick(inputEl, target, dx, dy, shiftKey = false) {
  const sheet = this.activeSheet();
  if (!sheet || !inputEl) return false;
  const val = String(inputEl.value || '');
  if (!val.startsWith('=')) return false;

  const colCount = sheet.colCount || 10;
  const rowCount = sheet.rowCount || 25;
  const clampCol = c => Math.max(0, Math.min(colCount - 1, c));
  const clampRow = r => Math.max(0, Math.min(rowCount - 1, r));
  const origin = parseCellKey(this.editingKey) || this.activeCell;

  this.smartEqState = null;
  this.acState = null;
  this._pointingRef = null;
  this.renderAutocompletePopup(null);

  const curPick = this._arrowPick && this._arrowPick.inputEl === inputEl ? this._arrowPick : null;
  if (!curPick) {
   const selStart = inputEl.selectionStart ?? val.length;
   const selEnd = inputEl.selectionEnd ?? selStart;
   const nextCol = clampCol(origin.col + dx);
   const nextRow = clampRow(origin.row + dy);
   const refStr = cellKey(nextCol, nextRow);
   inputEl.value = `${val.slice(0, selStart)}${refStr}${val.slice(selEnd)}`;
   const caret = selStart + refStr.length;
   inputEl.focus?.({preventScroll: true});
   inputEl.setSelectionRange?.(caret, caret);
   this._arrowPick = {
    anchorCol: nextCol,
    anchorRow: nextRow,
    focusCol: nextCol,
    focusRow: nextRow,
    start: selStart,
    end: caret,
    inputEl
   };
  } else {
   const nextCol = clampCol(curPick.focusCol + dx);
   const nextRow = clampRow(curPick.focusRow + dy);
   curPick.focusCol = nextCol;
   curPick.focusRow = nextRow;
   if (!shiftKey) {
    curPick.anchorCol = nextCol;
    curPick.anchorRow = nextRow;
   }
   const c1 = Math.min(curPick.anchorCol, curPick.focusCol);
   const c2 = Math.max(curPick.anchorCol, curPick.focusCol);
   const r1 = Math.min(curPick.anchorRow, curPick.focusRow);
   const r2 = Math.max(curPick.anchorRow, curPick.focusRow);
   const refStr = c1 === c2 && r1 === r2 ? cellKey(c1, r1) : `${cellKey(c1, r1)}:${cellKey(c2, r2)}`;
   inputEl.value = `${val.slice(0, curPick.start)}${refStr}${val.slice(curPick.end)}`;
   const caret = curPick.start + refStr.length;
   curPick.end = caret;
   inputEl.focus?.({preventScroll: true});
   inputEl.setSelectionRange?.(caret, caret);
  }

  if (target === 'cell') {
   this.editingDraft = inputEl.value;
   const fxInp = this.shell?.querySelector('.a-fx-input');
   if (fxInp && this.root.activeElement !== fxInp) fxInp.value = inputEl.value;
  }
  this.updateFormulaAssist(inputEl, target);
  const focusKey = cellKey(this._arrowPick.focusCol, this._arrowPick.focusRow);
  this.ensureCellVisibleInGrid(focusKey);
  return true;
 }

 /** Skrollar endast den interna rutnätspanelen (.a-grid-wrap) så att yttervyn aldrig hoppar vid piltangentsteg. */
 ensureCellVisibleInGrid(key) {
  const wrap = this.shell?.querySelector?.('.a-grid-wrap');
  const cell = this.shell?.querySelector?.(`.a-cell[data-key="${key}"]`);
  if (!wrap || !cell || typeof wrap.getBoundingClientRect !== 'function' || typeof cell.getBoundingClientRect !== 'function') return;
  const wRect = wrap.getBoundingClientRect();
  const cRect = cell.getBoundingClientRect();
  if (!wRect.width || !wRect.height) return;
  const rowHdrW = this.shell?.querySelector?.('.a-corner')?.getBoundingClientRect?.().width || 44;
  const colHdrH = this.shell?.querySelector?.('.a-corner')?.getBoundingClientRect?.().height || 28;
  const minLeft = wRect.left + rowHdrW;
  const minTop = wRect.top + colHdrH;
  if (cRect.left < minLeft) wrap.scrollLeft = Math.max(0, wrap.scrollLeft - (minLeft - cRect.left));
  else if (cRect.right > wRect.right) wrap.scrollLeft += cRect.right - wRect.right;
  if (cRect.top < minTop) wrap.scrollTop = Math.max(0, wrap.scrollTop - (minTop - cRect.top));
  else if (cRect.bottom > wRect.bottom) wrap.scrollTop += cRect.bottom - wRect.bottom;
 }

 updateFormulaAssist(inputEl, target = 'fx') {
  const sheet = this.activeSheet();
  if (!sheet || !inputEl) return;
  const val = String(inputEl.value || '');
  const targetKey = this.editingKey || cellKey(this.activeCell.col, this.activeCell.row);

  // 0a. Kontextkänslig argument-autocomplete efter `/fill `, `/sample `, `/skicka `, `/frys `, `/konstant `, `/scenario `
  const slashArg = matchSlashArgAutocomplete(val, {
   constants: Object.values(this.doc?.constants || {}),
   scenarios: Object.values(this.doc?.scenarios || {})
  });
  if (slashArg && slashArg.items.length) {
   const previewEl = this.shell?.querySelector('[data-fx-preview]');
   if (previewEl) {
    if (slashArg.previewSummary) {
     previewEl.hidden = false;
     previewEl.classList.remove('is-err');
     previewEl.textContent = `⚡ ${slashArg.previewSummary}`;
    } else {
     previewEl.hidden = true;
     previewEl.textContent = '';
    }
   }
   this.applyFormulaRefHighlights('');
   const sameQuery = this.acState?.mode === 'slash-arg' && this.acState?.rawVal === val;
   const prevIdx = sameQuery ? this.acState.index || 0 : 0;
   this.acState = {
    ...slashArg,
    rawVal: val,
    target,
    inputEl,
    userNavigated: false,
    index: Math.min(prevIdx, slashArg.items.length - 1)
   };
   this.renderAutocompletePopup(inputEl);
   return;
  }

  // 0b. /-snabbkommandopalett (tangentbordsförst utan knappbrus)
  const slash = matchSlashCommands(val);
  if (slash && slash.items.length) {
   const previewEl = this.shell?.querySelector('[data-fx-preview]');
   if (previewEl) {
    previewEl.hidden = true;
    previewEl.textContent = '';
   }
   this.applyFormulaRefHighlights('');
   const prevIdx = this.acState?.mode === 'slash' ? this.acState.index || 0 : 0;
   this.acState = {
    mode: 'slash',
    target,
    inputEl,
    userNavigated: false,
    index: Math.min(prevIdx, slash.items.length - 1),
    query: slash.query,
    arg: slash.arg,
    items: slash.items
   };
   this.renderAutocompletePopup(inputEl);
   return;
  }

  // 1. Live förhandsgranskning av formelvärde
  const previewEl = this.shell?.querySelector('[data-fx-preview]');
  if (previewEl) {
   const prev = val.startsWith('=') ? previewFormulaResult(this.workingDoc(), sheet.id, targetKey, val) : null;
   if (prev) {
    previewEl.hidden = false;
    previewEl.classList.toggle('is-err', Boolean(prev.error));
    previewEl.textContent = prev.error ? prev.error : `= ${prev.display || prev.value}`;
   } else {
    previewEl.hidden = true;
    previewEl.textContent = '';
   }
  }

  // 2. Färgmarkera refererade celler på bladet
  this.applyFormulaRefHighlights(val);

  // 2.5 Smart '=' formelförslag när markören står direkt under en sifferkolumn (eller till höger om en rad)
  if (val.trim() === '=') {
   const det = this.detectAutoSumRange(sheet, this.evaluatedSheet(sheet.id).cells || {});
   if (det?.rangeRef && det.numCount >= 1) {
    const fns = ['SUMMA', 'ANTAL', 'MEDEL', 'MIN', 'MAX'];
    const sameTarget = this.smartEqState?.key === targetKey && this.smartEqState?.rangeRef === det.rangeRef;
    this.smartEqState = {
     key: targetKey,
     rangeRef: det.rangeRef,
     fns,
     fnIndex: sameTarget ? this.smartEqState.fnIndex || 0 : 0,
     target,
     inputEl
    };
    this.acState = null;
    this.renderSmartEqPopup(inputEl);
    return;
   }
  }
  this.smartEqState = null;

  // 3. Autocomplete-förslag
  const cursor = inputEl.selectionStart ?? val.length;
  const match = matchFormulaAutocomplete(val, cursor, this.activeNamedRanges());
  if (match && match.items.length) {
   const prevIdx = this.acState?.mode !== 'slash' ? this.acState?.index || 0 : 0;
   this.acState = {
    mode: 'formula',
    target,
    inputEl,
    index: Math.min(prevIdx, match.items.length - 1),
    ...match
   };
   this.renderAutocompletePopup(inputEl);
  } else {
   this.acState = null;
   this.renderAutocompletePopup(null);
  }
 }

 renderSmartEqPopup(anchorInput) {
  const host = this.shell?.querySelector('[data-ac-host]');
  const sheet = this.activeSheet();
  const st = this.smartEqState;
  if (!host || !anchorInput || !st || !sheet) return;
  const fn = st.fns[st.fnIndex] || 'SUMMA';
  const formula = buildQuickCalcFormula(fn, st.rangeRef);
  const res = previewFormulaResult(this.workingDoc(), sheet.id, st.key, formula);
  const valText = res?.error ? res.error : res?.display || String(res?.value ?? '');
  const rect = anchorInput.getBoundingClientRect();
  const left = Math.max(8, Math.min((globalThis.innerWidth || 1000) - 420, rect.left));
  const top = Math.min((globalThis.innerHeight || 700) - 90, rect.bottom + 4);

  const pop = document.createElement('div');
  pop.className = 'a-smart-eq-pop';
  pop.style.left = `${Math.round(left)}px`;
  pop.style.top = `${Math.round(top)}px`;

  const commitBtn = document.createElement('button');
  commitBtn.type = 'button';
  commitBtn.className = 'a-smart-eq-commit';
  commitBtn.textContent = valText ? `${formula} → ${valText}` : formula;
  commitBtn.addEventListener('pointerdown', e => {
   e.preventDefault();
   e.stopPropagation();
   this.commitSmartEqSuggestion();
  });
  pop.append(commitBtn);

  const fnWrap = document.createElement('div');
  fnWrap.className = 'a-smart-eq-fns';
  st.fns.forEach((f, idx) => {
   const b = document.createElement('button');
   b.type = 'button';
   b.className = `a-smart-eq-fn${idx === st.fnIndex ? ' on' : ''}`;
   b.textContent = f;
   b.addEventListener('pointerdown', e => {
    e.preventDefault();
    e.stopPropagation();
    st.fnIndex = idx;
    this.renderSmartEqPopup(anchorInput);
   });
   fnWrap.append(b);
  });
  pop.append(fnWrap);

  const hint = document.createElement('span');
  hint.className = 'a-smart-eq-hint';
  hint.textContent = 'Tab byt · Enter infoga · Pilar välj celler';
  pop.append(hint);

  host.replaceChildren(pop);
 }

 cycleSmartEqFn(step = 1) {
  if (!this.smartEqState) return;
  const len = this.smartEqState.fns.length;
  this.smartEqState.fnIndex = (this.smartEqState.fnIndex + step + len) % len;
  this.renderSmartEqPopup(this.smartEqState.inputEl);
 }

 commitSmartEqSuggestion() {
  const st = this.smartEqState;
  const sheet = this.activeSheet();
  if (!st || !sheet) return false;
  const fn = st.fns[st.fnIndex] || 'SUMMA';
  const formula = buildQuickCalcFormula(fn, st.rangeRef);
  this.smartEqState = null;
  this.acState = null;
  this.renderAutocompletePopup(null);
  this.editingKey = null;
  this.editingDraft = '';
  this.sendOp({type: 'cell:set', sheetId: sheet.id, key: st.key, raw: formula, ...(fn === 'SUMMA' || fn === 'MEDEL' ? {bold: true} : {})});
  const kp = parseCellKey(st.key);
  if (kp) this.setSelection(kp.col, kp.row + 1, false);
  this.shell?.focus({preventScroll: true});
  return true;
 }

 renderAutocompletePopup(anchorInput) {
  const host = this.shell?.querySelector('[data-ac-host]');
  if (!host) return;
  if (!anchorInput || !this.acState?.items?.length) {
   host.innerHTML = '';
   return;
  }
  const rect = anchorInput.getBoundingClientRect();
  const maxPopW = Math.min(460, (globalThis.innerWidth || 1000) - 24);
  const left = Math.max(8, Math.min((globalThis.innerWidth || 1000) - maxPopW - 8, rect.left));
  const top = Math.min((globalThis.innerHeight || 700) - 310, rect.bottom + 4);
  const mode = this.acState.mode;
  const isSlash = mode === 'slash';
  const isSlashArg = mode === 'slash-arg';
  let rows = '';
  if (isSlashArg) {
   const headTitle = this.acState.previewSummary ? `${this.acState.header} · Redo: ${this.acState.previewSummary}` : this.acState.header || 'Förslag';
   const headHint = this.acState.canExecute ? 'Tab infoga · ↵ kör' : '↑↓ + Tab/↵ infoga';
   rows =
    `<div class="a-ac-slash-head"><span>${escHtml(headTitle)}</span><span class="a-ac-slash-hint">${escHtml(headHint)}</span></div>` +
    this.acState.items
     .slice(0, 30)
     .map(
      (it, idx) => `<button type="button" class="a-ac-item${idx === this.acState.index ? ' on' : ''}" data-ac-idx="${idx}">
       <span class="a-ac-name">${escHtml(it.name || it.insertText)}</span>
       <span class="a-ac-syntax">${escHtml(it.example || it.syntax || '')}</span>
       <span class="a-ac-kind">${escHtml(it.category || 'Data')}</span>
       <span class="a-ac-desc">${escHtml(it.desc || '')}</span>
      </button>`
     )
     .join('');
  } else if (isSlash) {
   rows =
    `<div class="a-ac-slash-head"><span>Snabbkommandon</span><span class="a-ac-slash-hint">↑↓ + Tab/↵</span></div>` +
    this.acState.items
     .slice(0, 14)
     .map(
      (it, idx) => `<button type="button" class="a-ac-item is-slash${idx === this.acState.index ? ' on' : ''}" data-ac-idx="${idx}">
       <span class="a-ac-slash-ico">${escHtml(it.icon || '⚡')}</span>
       <span class="a-ac-name">${escHtml(it.trigger)}</span>
       <span class="a-ac-syntax">${escHtml(it.syntax)}</span>
       <span class="a-ac-kind">${escHtml(it.category)}</span>
       <span class="a-ac-desc">${escHtml(it.desc)}</span>
      </button>`
     )
     .join('');
  } else {
   rows = this.acState.items
    .map(
     (it, idx) => `<button type="button" class="a-ac-item${idx === this.acState.index ? ' on' : ''}" data-ac-idx="${idx}">
      <span class="a-ac-name">${escHtml(it.name)}</span>
      <span class="a-ac-syntax">${escHtml(it.syntax)}</span>
      <span class="a-ac-kind">${it.kind === 'range' ? 'Område' : 'Formel'}</span>
      <span class="a-ac-desc">${escHtml(it.desc)}</span>
     </button>`
    )
    .join('');
  }
  const ariaLbl = isSlashArg ? 'Argumentförslag' : isSlash ? 'Snabbkommandon' : 'Formelförslag';
  host.innerHTML = `<div class="a-ac-pop" role="listbox" aria-label="${ariaLbl}" style="left:${Math.round(left)}px;top:${Math.round(top)}px">${rows}</div>`;
  host.querySelector('.a-ac-item.on')?.scrollIntoView?.({block: 'nearest'});
  host.querySelectorAll('[data-ac-idx]').forEach(btn => {
   btn.addEventListener('pointerdown', e => {
    e.preventDefault();
    e.stopPropagation();
    this.acceptAutocompleteItem(this.acState?.inputEl, Number(btn.dataset.acIdx), {key: 'Tab'});
   });
  });
 }

 executeSlashCommand(commandOrId, arg = '') {
  const sheet = this.activeSheet();
  if (!sheet || !this.doc) return false;
  const compiled = compileSlashCommand(this.doc, commandOrId, {
   sheetId: sheet.id,
   col: this.activeCell.col,
   row: this.activeCell.row,
   arg
  });
  this.acState = null;
  this._pointingRef = null;
  this.renderAutocompletePopup(null);
  this.editingKey = null;
  this.editingDraft = '';

  if (!compiled?.ok) {
   if (compiled?.error) this.showToast(compiled.error);
   this.render();
   return false;
  }

  for (const op of compiled.ops || []) {
   this.sendOp(op);
  }
  if (!compiled.ops?.length) this.render();
  if (compiled.toast) this.showToast(compiled.toast);

  const activeKey = compiled.key;
  if (compiled.uiAction === 'open-finder') {
   this.openFinder();
  } else if (compiled.uiAction === 'open-rules') {
   this.colorPopOpen = true;
   this.themePopOpen = false;
   this.sendPopOpen = false;
   this.freezePopOpen = false;
   this.scenarioPopOpen = false;
   this.render();
  } else if (compiled.uiAction === 'open-send') {
   this.sendPopOpen = true;
   this.themePopOpen = false;
   this.colorPopOpen = false;
   this.freezePopOpen = false;
   this.scenarioPopOpen = false;
   this.render();
  } else if (compiled.uiAction === 'start-whatif') {
   this.startWhatIfSlider(activeKey);
  } else if (compiled.uiAction === 'start-goalseek') {
   this.startGoalSeek(activeKey, {initialTarget: compiled.uiPayload?.targetValue || ''});
  } else if (compiled.uiAction === 'add-widget') {
   this.addWidgetFromActiveCell();
  } else if (compiled.uiAction === 'open-scenarios') {
   this.scenarioPopOpen = true;
   this.render();
  } else if (compiled.uiAction === 'send-board') {
   void this.sendSelectionTo('whiteboard');
  } else if (compiled.uiAction === 'send-deck') {
   void this.sendSelectionTo('deck');
  } else if (compiled.uiAction === 'send-notes') {
   void this.sendSelectionTo('notes');
  } else if (compiled.uiAction === 'create-table') {
   this.createTableFromSelection(compiled.uiPayload?.name || '');
  } else if (compiled.uiAction === 'create-chart') {
   this.createChartFromSelection(compiled.uiPayload?.title || '');
  } else if (compiled.uiAction === 'detect-pattern') {
   this.applyDetectedPattern({count: compiled.uiPayload?.count || 5, asFormula: false});
  } else if (compiled.uiAction === 'open-anonymize') {
   this.modalKind = 'anonymize';
   this.render();
  } else if (compiled.uiAction === 'focus-edit' || compiled.uiAction === 'insert-formula') {
   this.startInlineEdit(activeKey, compiled.insertText || '');
   return true;
  }

  this.shell?.focus({preventScroll: true});
  return true;
 }

 acceptAutocompleteItem(inputEl, idx = null, {key = 'Tab'} = {}) {
  if (!this.acState?.items?.length || !inputEl) return false;
  const pickIdx = idx !== null ? idx : this.acState.index || 0;
  const item = this.acState.items[pickIdx];
  if (!item) return false;

  if (this.acState.mode === 'slash-arg') {
   if (key === 'Enter' && idx === null && this.acState.canExecute && !this.acState.userNavigated) {
    return this.executeSlashCommand(this.acState.commandId, this.acState.arg || '');
   }
   const val = String(inputEl.value || '');
   const start = this.acState.replaceStart ?? val.length;
   const end = this.acState.replaceEnd ?? val.length;
   const before = val.slice(0, start);
   const after = val.slice(end);
   const rawInsert = String(item.insertText ?? item.name ?? '');
   const suffix = item.appendPipe ? ' | ' : item.appendSpace ? ' ' : '';
   const finalInsert = `${rawInsert}${suffix}`;
   inputEl.value = `${before}${finalInsert}${after}`;
   if (inputEl.classList.contains('a-cell-editor')) this.editingDraft = inputEl.value;
   this.acState = null;
   this._pointingRef = null;
   this.renderAutocompletePopup(null);
   inputEl.focus({preventScroll: true});
   if (Array.isArray(item.selectRange) && item.selectRange.length === 2) {
    inputEl.setSelectionRange?.(before.length + item.selectRange[0], before.length + item.selectRange[1]);
   } else {
    const caret = before.length + finalInsert.length;
    inputEl.setSelectionRange?.(caret, caret);
   }
   this.updateFormulaAssist(inputEl, inputEl.classList.contains('a-cell-editor') ? 'cell' : 'fx');
   return true;
  }

  if (this.acState.mode === 'slash') {
   const argCommands = new Set(['fill', 'sample', 'konstant', 'skicka', 'frys', 'scenario']);
   if (argCommands.has(item.id) && !this.acState.arg && (key === 'Tab' || item.id === 'fill' || item.id === 'sample')) {
    inputEl.value = `${item.trigger} `;
    if (inputEl.classList.contains('a-cell-editor')) this.editingDraft = inputEl.value;
    this.acState = null;
    this._pointingRef = null;
    this.renderAutocompletePopup(null);
    inputEl.focus({preventScroll: true});
    const caret = inputEl.value.length;
    inputEl.setSelectionRange?.(caret, caret);
    this.updateFormulaAssist(inputEl, inputEl.classList.contains('a-cell-editor') ? 'cell' : 'fx');
    return true;
   }
   return this.executeSlashCommand(item, this.acState.arg || '');
  }

  const val = String(inputEl.value || '');
  const before = val.slice(0, this.acState.tokenStart);
  const after = val.slice(this.acState.tokenEnd);
  const needsClose = item.insertText.endsWith('(') && !after.startsWith(')');
  const insertion = needsClose ? `${item.insertText})` : item.insertText;
  inputEl.value = `${before}${insertion}${after}`;
  const caret = before.length + item.insertText.length;
  if (inputEl.classList.contains('a-cell-editor')) this.editingDraft = inputEl.value;
  this.acState = null;
  this._pointingRef = null;
  this.renderAutocompletePopup(null);
  inputEl.focus({preventScroll: true});
  inputEl.setSelectionRange?.(caret, caret);
  this.updateFormulaAssist(inputEl, inputEl.classList.contains('a-cell-editor') ? 'cell' : 'fx');
  return true;
 }

 applyFormulaRefHighlights(formula) {
  if (!this.shell) return;
  this.shell.querySelectorAll('.a-cell[data-ref-color]').forEach(td => delete td.dataset.refColor);
  const sheet = this.activeSheet();
  if (!sheet || !String(formula || '').startsWith('=')) return;
  const tokens = extractFormulaRefTokens(formula);
  for (const tok of tokens) {
   const parsed = parseRangeRef(tok.ref, sheet.name);
   if (!parsed) continue;
   if (parsed.sheetName && parsed.sheetName.toLowerCase() !== sheet.name.toLowerCase()) continue;
   for (let r = parsed.start.row; r <= parsed.end.row; r++) {
    for (let c = parsed.start.col; c <= parsed.end.col; c++) {
     const td = this.shell.querySelector(`.a-cell[data-key="${cellKey(c, r)}"]`);
     if (td) td.dataset.refColor = String(tok.colorIdx);
    }
   }
  }
 }

 startWhatIfSlider(targetKey = null) {
  const sheet = this.activeSheet();
  if (!sheet || !canEditArk(this.doc, this.me)) return;
  const key = targetKey || cellKey(this.activeCell.col, this.activeCell.row);
  const raw = sheet.cells?.[key]?.raw ?? '';
  if (raw.startsWith('=')) {
   this.showToast('Välj ett invärde (inte en formel) för Vad-händer-om-reglaget.');
   return;
  }
  const baseEval = this.evaluatedSheet(sheet.id).cells || {};
  const rec = baseEval[key];
  const parsed = typeof rec?.numeric === 'number' ? rec.numeric : parseNumericInput(raw)?.numeric;
  if (parsed === undefined || !Number.isFinite(parsed)) {
   this.showToast('Välj en cell med ett tal för Vad-händer-om-reglaget.');
   return;
  }
  const span = parsed === 0 ? 100 : Math.max(10, Math.abs(parsed));
  const min = parsed >= 0 ? 0 : Math.round(parsed - span);
  const max = Math.round(Math.max(parsed + span, parsed * 2, 10));
  const step = span >= 1000 ? 10 : span >= 50 ? 1 : 0.5;
  const colHdr = sheet.cells?.[cellKey(parseCellKey(key)?.col || 0, 0)]?.raw || '';
  const rowLbl = sheet.cells?.[cellKey(0, parseCellKey(key)?.row || 0)]?.raw || '';
  const label = [rowLbl, colHdr].filter(Boolean).join(' · ') || key;
  this.whatIf = {
   sheetId: sheet.id,
   key,
   label,
   originalRaw: raw,
   originalNum: parsed,
   currentNum: parsed,
   min,
   max,
   step,
   baseEval
  };
  this.whatIfPreviewDoc = null;
  this.render();
 }

 updateWhatIfValue(val) {
  if (!this.whatIf || !this.doc) return;
  const num = Number(val);
  if (!Number.isFinite(num)) return;
  this.whatIf.currentNum = num;
  const {sheetId, key} = this.whatIf;
  const sheet = this.doc.sheets?.[sheetId];
  if (!sheet) return;
  this.whatIfPreviewDoc = {
   ...this.doc,
   sheets: {
    ...this.doc.sheets,
    [sheetId]: {
     ...sheet,
     columns: sheet.columns,
     cells: {
      ...(sheet.cells || {}),
      [key]: {...(sheet.cells?.[key] || {}), raw: String(num)}
     }
    }
   }
  };
  this._evalDocRef = null;
  this.refreshWhatIfGrid();
 }

 refreshWhatIfGrid() {
  if (!this.shell || !this.whatIf) return;
  const sheet = this.activeSheet();
  const evalCells = this.evaluatedSheet(this.whatIf.sheetId).cells || {};
  const labelEl = this.shell.querySelector('[data-whatif-val]');
  if (labelEl) {
   const diff = Math.round((this.whatIf.currentNum - this.whatIf.originalNum) * 100) / 100;
   const sign = diff > 0 ? '+' : '';
   labelEl.textContent = `${this.whatIf.currentNum} (${sign}${diff})`;
  }
  const rangeInp = this.shell.querySelector('[data-whatif-range]');
  if (rangeInp && Number(rangeInp.value) !== this.whatIf.currentNum) rangeInp.value = String(this.whatIf.currentNum);

  for (const td of this.shell.querySelectorAll('.a-cell[data-key]')) {
   const k = td.dataset.key;
   const colIdx = Number(td.dataset.col);
   const rowIdx = Number(td.dataset.row);
   const rec = evalCells[k];
   const baseRec = this.whatIf.baseEval[k];
   delete td.dataset.whatifDelta;
   const inner = this.renderCellInner(sheet, colIdx, rowIdx, k, evalCells, this.activeThemeId());
   let badge = '';
   if (k !== this.whatIf.key && typeof rec?.numeric === 'number' && typeof baseRec?.numeric === 'number') {
    const delta = rec.numeric - baseRec.numeric;
    if (Math.abs(delta) > 1e-6) {
     td.dataset.whatifDelta = delta > 0 ? 'up' : 'down';
     const fmtD = new Intl.NumberFormat('sv-SE', {maximumFractionDigits: 1}).format(Math.abs(delta)).replace(/\u00a0/g, ' ');
     badge = `<span class="a-whatif-badge">${delta > 0 ? '+' : '−'}${fmtD}</span>`;
    }
   }
   td.innerHTML = `${inner}${badge}`;
  }
 }

 commitWhatIf() {
  if (!this.whatIf) return;
  const {sheetId, key, currentNum} = this.whatIf;
  this.whatIf = null;
  this.whatIfPreviewDoc = null;
  this._evalDocRef = null;
  this.sendOp({type: 'cell:set', sheetId, key, raw: String(currentNum)});
  this.showToast(`Sparade simulerat värde ${currentNum} i ${key}`);
 }

 cancelWhatIf() {
  if (!this.whatIf) return;
  this.whatIf = null;
  this.whatIfPreviewDoc = null;
  this._evalDocRef = null;
  this.render();
 }

 startGoalSeek(key = null, {initialTarget = ''} = {}) {
  const sheet = this.activeSheet();
  if (!sheet || !this.doc || !canEditArk(this.doc, this.me)) return;
  const tKey = parseCellKey(key)?.key || cellKey(this.activeCell.col, this.activeCell.row);
  const raw = String(sheet.cells?.[tKey]?.raw ?? '');
  if (!raw.startsWith('=')) {
   this.showToast('Välj en formelcell (=…) för att köra Målsök.');
   return;
  }
  const lineage = traceCellLineage(this.doc, sheet.id, tKey);
  const evalRec = this.evaluatedSheet(sheet.id).cells?.[tKey];
  const parsedT = parseCellKey(tKey);
  const colType = parsedT ? sheet.columns?.[String(parsedT.col)]?.type || 'text' : 'text';
  const rowLbl = parsedT ? sheet.cells?.[cellKey(0, parsedT.row)]?.raw || '' : '';
  const colHdr = parsedT ? sheet.cells?.[cellKey(parsedT.col, 0)]?.raw || sheet.columns?.[String(parsedT.col)]?.title || '' : '';
  const label = [rowLbl, colHdr].filter(Boolean).join(' · ') || tKey;
  this.whatIf = null;
  this.whatIfPreviewDoc = null;
  this.goalSeek = {
   sheetId: sheet.id,
   targetKey: tKey,
   targetColType: colType,
   label,
   currentDisplay: evalRec?.display ?? '',
   targetValueInput: String(initialTarget || '').trim(),
   byKey: lineage.inputCandidates[0]?.key || '',
   candidates: lineage.inputCandidates,
   customByMode: lineage.inputCandidates.length === 0,
   result: null
  };
  this.goalSeekPreviewDoc = null;
  if (this.goalSeek.targetValueInput && this.goalSeek.byKey) {
   this.recomputeGoalSeekPreview({skipDomSync: true});
  }
  this.render();
  requestAnimationFrame(() => {
   const inp = this.shell?.querySelector('[data-gs-target]');
   inp?.focus?.();
   inp?.select?.();
  });
 }

 normalizeGoalTargetValue(rawInput, colType) {
  const trimmed = String(rawInput || '').trim();
  if (!trimmed) return '';
  if (colType === 'percent' && !trimmed.includes('%')) {
   const p = parseNumericInput(trimmed);
   if (p && p.kind === 'number' && Math.abs(p.numeric) > 1) {
    return `${trimmed}%`;
   }
  }
  return trimmed;
 }

 formatGoalNum(val) {
  if (typeof val !== 'number' || !Number.isFinite(val)) return String(val ?? '');
  return new Intl.NumberFormat('sv-SE', {maximumFractionDigits: 4}).format(val).replace(/\u00a0/g, ' ');
 }

 recomputeGoalSeekPreview({skipDomSync = false} = {}) {
  if (!this.goalSeek || !this.doc) return;
  const {sheetId, targetKey, targetColType, targetValueInput, byKey} = this.goalSeek;
  const effectiveTarget = this.normalizeGoalTargetValue(targetValueInput, targetColType);
  if (!effectiveTarget || !String(byKey || '').trim()) {
   this.goalSeek.result = null;
  } else {
   this.goalSeek.result = solveGoalSeek(this.doc, {sheetId, targetKey, targetValue: effectiveTarget, byKey});
  }
  this.goalSeekPreviewDoc = null;
  this._evalDocRef = null;
  if (!skipDomSync) {
   this.syncGoalSeekHighlights();
   this.refreshGoalSeekBanner();
  }
 }

 syncGoalSeekHighlights() {
  if (!this.shell) return;
  for (const td of this.shell.querySelectorAll('.a-cell[data-gs-role]')) {
   delete td.dataset.gsRole;
  }
  if (!this.goalSeek) return;
  const tKey = parseCellKey(this.goalSeek.targetKey)?.key;
  const bKey = parseCellKey(this.goalSeek.byKey)?.key;
  if (tKey) {
   const tTd = this.shell.querySelector(`.a-cell[data-key="${tKey}"]`);
   if (tTd) tTd.dataset.gsRole = 'target';
  }
  if (bKey && bKey !== tKey) {
   const bTd = this.shell.querySelector(`.a-cell[data-key="${bKey}"]`);
   if (bTd) bTd.dataset.gsRole = 'by';
  }
 }

 goalSeekPreviewText() {
  if (!this.goalSeek) return '';
  const {result, candidates, byKey, targetKey, targetColType, targetValueInput} = this.goalSeek;
  if (!String(targetValueInput || '').trim()) {
   if (!candidates?.length && !String(byKey || '').trim()) {
    return `Formeln i ${targetKey} saknar kopplade sifferceller att justera.`;
   }
   return targetColType === 'percent' ? 'Skriv önskat mål (t.ex. 25%)…' : 'Skriv önskat målvärde…';
  }
  if (!result) return 'Välj vilken siffercell som ska justeras…';
  if (!result.ok) return result.error || 'Ingen lösning hittades.';
  const cand = candidates?.find(c => c.key === result.byKey);
  const byLbl = cand ? cand.label : result.byKey;
  return `✓ Sätt ${byLbl}: ${this.formatGoalNum(result.originalInput)} → ${this.formatGoalNum(result.solvedInput)}`;
 }

 refreshGoalSeekBanner() {
  if (!this.shell || !this.goalSeek) return;
  const previewEl = this.shell.querySelector('[data-gs-preview]');
  const commitBtn = this.shell.querySelector('[data-gs-commit]');
  const res = this.goalSeek.result;
  if (previewEl) {
   previewEl.className = `a-gs-preview${res && !res.ok ? ' err' : ''}`;
   previewEl.textContent = this.goalSeekPreviewText();
  }
  if (commitBtn) commitBtn.disabled = !res?.ok;
 }

 commitGoalSeek() {
  if (!this.goalSeek?.result?.ok) return;
  const res = this.goalSeek.result;
  this.goalSeek = null;
  this.goalSeekPreviewDoc = null;
  this._evalDocRef = null;
  this.sendOp(res.op);
  this.showToast(`Målsök tillämpad: ${res.byKey} = ${this.formatGoalNum(res.solvedInput)} (Ctrl+Z ångrar)`);
 }

 cancelGoalSeek() {
  if (!this.goalSeek) return;
  this.goalSeek = null;
  this.goalSeekPreviewDoc = null;
  this._evalDocRef = null;
  this.render();
 }

 saveScenario(nameRaw, {setBase = false, visibility = 'org'} = {}) {
  if (!this.doc || !canEditArk(this.doc, this.me)) return;
  const name = String(nameRaw || '')
   .trim()
   .slice(0, 60);
  if (!name) {
   this.showToast('Ange ett scenarionamn (t.ex. Bas, Optimistisk eller Kris).');
   return;
  }
  const sheet = this.activeSheet();
  this.scenarioDraftName = '';
  this.sendOp({
   type: 'scenario:save',
   name,
   sheetId: sheet?.id,
   visibility,
   setBase: setBase || name.toLowerCase() === 'bas'
  });
  this.showToast(`Sparade scenario "${name}"`);
 }

 applyScenario(id) {
  if (!this.doc || !canEditArk(this.doc, this.me)) return;
  const sc = this.doc.scenarios?.[id];
  if (!sc) return;
  this.showScenarioDiff = sc.id !== this.doc.baseScenarioId && String(sc.name || '').toLowerCase() !== 'bas';
  this.sendOp({type: 'scenario:apply', id: sc.id});
  this.showToast(`Växlade till scenario "${sc.name}"`);
 }

 addWidgetFromActiveCell(explicitKind = null) {
  const sheet = this.activeSheet();
  if (!sheet || !this.doc || !canEditArk(this.doc, this.me)) return;
  const key = cellKey(this.activeCell.col, this.activeCell.row);
  const cell = sheet.cells?.[key];
  const colMeta = sheet.columns?.[String(this.activeCell.col)] || {};
  const colType = colMeta.type || 'text';
  const evalRec = this.evaluatedSheet(sheet.id).cells?.[key];
  const p = parseCellKey(key);
  const rowLbl = p ? safeStr(sheet.cells?.[cellKey(0, p.row)]?.raw) : '';
  const colLbl = p ? safeStr(sheet.cells?.[cellKey(p.col, 0)]?.raw || colMeta.title) : '';
  const label = cell?.kpiLabel || [rowLbl, colLbl].filter(Boolean).join(' · ') || key;

  let kind = explicitKind;
  if (!kind) {
   if (cell?.raw?.startsWith('=')) kind = 'kpi';
   else if (colType === 'checkbox' || /^(true|false|sant|falskt|ja|nej)$/i.test(safeStr(cell?.raw).trim())) kind = 'toggle';
   else if (typeof evalRec?.numeric === 'number') kind = 'slider';
   else kind = 'kpi';
  }

  if (kind === 'scenario-switch') {
   this.sendOp({
    type: 'widget:upsert',
    id: 'w_scenarios',
    kind: 'scenario-switch',
    title: 'Scenarier',
    visibility: 'org'
   });
   this.scenarioPopOpen = false;
   this.showToast('La till interaktiv scenarieväxlare');
   return;
  }

  const baseNum = typeof evalRec?.numeric === 'number' ? evalRec.numeric : 0;
  const min = baseNum === 0 ? 0 : Math.min(0, Math.round(baseNum * 0.25 * 100) / 100);
  const max = baseNum === 0 ? 100 : Math.max(Math.abs(baseNum) * 2.5, 10);
  const step = Math.abs(baseNum) >= 100 ? Math.max(1, Math.round(Math.abs(baseNum) / 50)) : Math.abs(baseNum) > 0 && Math.abs(baseNum) <= 2 ? 0.05 : 1;

  this.sendOp({
   type: 'widget:upsert',
   kind,
   title: label,
   sheetId: sheet.id,
   cellKey: key,
   ...(kind === 'slider' ? {min, max, step} : {}),
   visibility: 'org'
  });
  this.scenarioPopOpen = false;
  this.showToast(`Skapade ${kind === 'kpi' ? 'KPI-kort' : 'reglage'} för ${label} (${key})`);
 }

 renderScenarioPopoverHtml() {
  if (!this.scenarioPopOpen || !this.doc) return '';
  const scenarios = Object.values(this.doc.scenarios || {});
  const canEdit = canEditArk(this.doc, this.me);
  const presets = ['Bas', 'Optimistisk', 'Kris'];
  const missingPresets = presets.filter(p => !scenarios.some(s => String(s.name || '').toLowerCase() === p.toLowerCase()));

  return `<div class="a-scenario-pop" role="dialog" aria-label="Scenarier & kalkylreglage">
   <div class="a-sc-head">
    <strong>◈ Scenarier &amp; live Δ-diff</strong>
    <button type="button" class="a-btn" data-sc-close aria-label="Stäng">✕</button>
   </div>
   <div class="a-sc-list">
    ${
     scenarios.length
      ? scenarios
         .map(s => {
          const isAct = s.id === this.doc.activeScenarioId;
          const isBase = s.id === this.doc.baseScenarioId;
          const isPub = s.visibility === 'public-approved';
          return `<div class="a-sc-row${isAct ? ' is-active' : ''}">
           <button type="button" class="a-sc-pick" data-sc-apply="${escHtml(s.id)}">
            <span>${escHtml(s.name)}</span>
            ${isBase ? '<span class="a-sc-tag">Bas</span>' : ''}
           </button>
           ${
            canEdit
             ? `<button type="button" class="a-btn" data-sc-vis="${escHtml(s.id)}" title="${isPub ? 'Publik (synlig via QR)' : 'Intern (endast org)'}">${isPub ? '🌐' : '🔒'}</button>
                <button type="button" class="a-btn" data-sc-del="${escHtml(s.id)}" title="Ta bort scenario">×</button>`
             : ''
           }
          </div>`;
         })
         .join('')
      : '<div style="opacity:.7;font-size:11.5px;padding:4px 2px">Spara ett Bas-scenario för att börja simulera grenar utan filkopior.</div>'
    }
   </div>
   ${
    canEdit
     ? `<div class="a-sc-save-row">
      <input type="text" class="a-sc-input" data-sc-name value="${escHtml(this.scenarioDraftName)}" placeholder="Namn på snapshot…">
      <button type="button" class="a-btn primary" data-sc-save>Spara</button>
     </div>
     ${
      missingPresets.length
       ? `<div class="a-sc-presets">${missingPresets
          .map(p => `<button type="button" class="a-fx-chip" data-sc-preset="${escHtml(p)}">+ Spara ${escHtml(p)}</button>`)
          .join('')}</div>`
       : ''
     }`
     : ''
   }
   <div class="a-sc-foot">
    <button type="button" class="a-fx-chip${this.showScenarioDiff ? ' on' : ''}" data-sc-diff-toggle ${this.doc.baseScenarioId ? '' : 'disabled'}>Δ Visa diff mot Bas</button>
    ${
     canEdit
      ? `<button type="button" class="a-fx-chip" data-sc-add-widget>+ Reglage för vald cell</button>
         ${scenarios.length ? '<button type="button" class="a-fx-chip" data-sc-add-switcher>+ Scenarieväljare</button>' : ''}`
      : ''
    }
   </div>
  </div>`;
 }

 renderWidgetCardHtml(w, evalPayload, {canEdit = false, embedMode = false} = {}) {
  const diffCls = w.direction === 'up' ? 'up' : w.direction === 'down' ? 'down' : '';
  const diffHtml = w.diffBadge ? `<span class="a-delta-pill ${diffCls}">${escHtml(w.diffBadge)}</span>` : '';
  const isPub = w.visibility === 'public-approved';
  const adminCtrls =
   !embedMode && canEdit
    ? `<span style="display:inline-flex;gap:3px">
       <button type="button" class="a-btn" style="height:20px;padding:0 5px;font-size:10.5px" data-w-vis="${escHtml(w.id)}" title="${isPub ? 'Publik (synlig för QR-gäst)' : 'Intern (visibility: org)'}">${isPub ? '🌐' : '🔒'}</button>
       <button type="button" class="a-btn" style="height:20px;padding:0 5px;font-size:11px" data-w-del="${escHtml(w.id)}" title="Ta bort verktyg">×</button>
      </span>`
    : `<span title="${isPub ? 'Publik' : 'Intern'}">${isPub ? '🌐' : '🔒'}</span>`;

  if (w.kind === 'scenario-switch') {
   return `<div class="a-wcard" data-widget-id="${escHtml(w.id)}">
    <div class="a-wcard-top"><span>◈ ${escHtml(w.title || 'Scenarier')}</span>${adminCtrls}</div>
    <div class="a-widget-seg">
     ${evalPayload.scenarios
      .map(
       s =>
        `<button type="button" class="${s.isActive ? 'on' : ''}" data-w-scenario="${escHtml(s.id)}" ${canEdit ? '' : 'disabled'}>${escHtml(s.name)}</button>`
      )
      .join('')}
    </div>
   </div>`;
  }

  if (w.kind === 'slider') {
   const num = typeof w.numeric === 'number' ? w.numeric : 0;
   const min = Number.isFinite(w.min) ? w.min : 0;
   const max = Number.isFinite(w.max) ? w.max : Math.max(100, num * 2);
   const step = Number.isFinite(w.step) && w.step > 0 ? w.step : 1;
   return `<div class="a-wcard" data-widget-id="${escHtml(w.id)}">
    <div class="a-wcard-top"><span>${escHtml(w.title)}</span>${adminCtrls}</div>
    <div class="a-wcard-val"><span data-w-readout="${escHtml(w.id)}">${escHtml(String(w.currentDisplay || num))}</span>${w.unit ? `<span style="font-size:12px;opacity:.7">${escHtml(w.unit)}</span>` : ''}${diffHtml}</div>
    <input type="range" class="a-wcard-range" data-w-slider="${escHtml(w.id)}" data-w-sheet="${escHtml(w.sheetId)}" data-w-key="${escHtml(w.cellKey)}" min="${min}" max="${max}" step="${step}" value="${num}" ${canEdit ? '' : 'disabled'}>
   </div>`;
  }

  if (w.kind === 'toggle') {
   const checked = w.currentValue === true || /^(true|1|sant|ja)$/i.test(String(w.currentRaw || '').trim());
   return `<div class="a-wcard" data-widget-id="${escHtml(w.id)}">
    <div class="a-wcard-top"><span>${escHtml(w.title)}</span>${adminCtrls}</div>
    <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-weight:600;padding:4px 0">
     <input type="checkbox" class="a-chk" data-w-toggle="${escHtml(w.id)}" data-w-sheet="${escHtml(w.sheetId)}" data-w-key="${escHtml(w.cellKey)}" ${checked ? 'checked' : ''} ${canEdit ? '' : 'disabled'}>
     <span>${checked ? 'Aktiv' : 'Av'}</span>
     ${diffHtml}
    </label>
   </div>`;
  }

  return `<div class="a-wcard" data-widget-id="${escHtml(w.id)}">
   <div class="a-wcard-top"><span>★ ${escHtml(w.title)}</span>${adminCtrls}</div>
   <div class="a-wcard-val"><span>${escHtml(String(w.currentDisplay || '—'))}</span>${diffHtml}</div>
  </div>`;
 }

 renderWidgetsStripHtml() {
  if (!this.doc || !Object.keys(this.doc.widgets || {}).length) return '';
  const evalPayload = evaluateArkWidgetsPayload(this.doc, {actor: this.me || {id: 'local', role: 'admin'}});
  if (!evalPayload.widgets.length) return '';
  const canEdit = canEditArk(this.doc, this.me);
  return `<div class="a-widget-strip">${evalPayload.widgets.map(w => this.renderWidgetCardHtml(w, evalPayload, {canEdit, embedMode: false})).join('')}</div>`;
 }

 renderWidgetMode(themeId) {
  const actor = this.me || (this.rt ? {id: 'g:anon', role: 'guest', via: 'name'} : {id: 'local', role: 'admin'});
  const payload = evaluateArkWidgetsPayload(this.doc, {actor});
  const canEdit = canEditArk(this.doc, this.me);
  const guest = isGuestArkActor(actor);

  const hasSwitcher = payload.scenarios.length > 0 && !payload.widgets.some(w => w.kind === 'scenario-switch');
  const cards = payload.widgets.map(w => this.renderWidgetCardHtml(w, payload, {canEdit, embedMode: true})).join('');

  this.shell.innerHTML = `
   ${renderThemeBackdrop(themeId)}
   <div class="a-widget-embed">
    <div class="a-widget-embed-head">
     <strong style="font-size:14px">◈ ${escHtml(payload.title)}</strong>
     <span style="font-size:11px;opacity:.75">${guest ? '🌐 Publikt läge' : '🔒 Org-vy'}</span>
    </div>
    ${
     hasSwitcher
      ? `<div class="a-widget-seg">${payload.scenarios
         .map(
          s =>
           `<button type="button" class="${s.isActive ? 'on' : ''}" data-w-scenario="${escHtml(s.id)}" ${canEdit ? '' : 'disabled'}>${escHtml(s.name)}</button>`
         )
         .join('')}</div>`
      : ''
    }
    ${
     cards
      ? `<div class="a-widget-embed-grid">${cards}</div>`
      : `<div style="opacity:.72;font-size:12.5px;padding:10px 0">${
         payload.scenarios.length
          ? 'Välj scenario ovan för att se live-uppdatering i modellen.'
          : guest
            ? '🔒 Endast publikt godkända kalkylreglage visas här.'
            : 'Öppna ◈ Scenarier i Ark för att fästa interaktiva reglage eller KPI-kort här.'
        }</div>`
    }
   </div>
  `;
  this.wireScenarioAndWidgetEvents();
 }

 wireScenarioAndWidgetEvents() {
  const s = this.shell;
  if (!s) return;
  s.querySelector('.a-scenario-pop')?.addEventListener('pointerdown', e => e.stopPropagation());
  s.querySelector('[data-action="scenario-pop"]')?.addEventListener('click', e => {
   e.stopPropagation();
   const next = !this.scenarioPopOpen;
   this.closeAllPopovers();
   this.scenarioPopOpen = next;
   this.render();
  });
  s.querySelector('[data-sc-close]')?.addEventListener('click', () => {
   this.scenarioPopOpen = false;
   this.render();
  });
  const scInp = s.querySelector('[data-sc-name]');
  scInp?.addEventListener('input', () => {
   this.scenarioDraftName = scInp.value;
  });
  scInp?.addEventListener('keydown', e => {
   e.stopPropagation();
   if (e.key === 'Enter') {
    e.preventDefault();
    this.saveScenario(scInp.value);
   }
  });
  s.querySelector('[data-sc-save]')?.addEventListener('click', () => this.saveScenario(scInp?.value || this.scenarioDraftName));
  s.querySelectorAll('[data-sc-preset]').forEach(btn => {
   btn.addEventListener('click', () => this.saveScenario(btn.dataset.scPreset, {setBase: btn.dataset.scPreset === 'Bas'}));
  });
  s.querySelectorAll('[data-sc-apply]').forEach(btn => {
   btn.addEventListener('click', () => this.applyScenario(btn.dataset.scApply));
  });
  s.querySelectorAll('[data-sc-vis]').forEach(btn => {
   btn.addEventListener('click', () => {
    const sc = this.doc?.scenarios?.[btn.dataset.scVis];
    if (!sc) return;
    const nextVis = sc.visibility === 'public-approved' ? 'org' : 'public-approved';
    this.sendOp({type: 'scenario:save', id: sc.id, name: sc.name, description: sc.description, sheetValues: sc.sheetValues, visibility: nextVis});
   });
  });
  s.querySelectorAll('[data-sc-del]').forEach(btn => {
   btn.addEventListener('click', () => this.sendOp({type: 'scenario:delete', id: btn.dataset.scDel}));
  });
  s.querySelector('[data-sc-diff-toggle]')?.addEventListener('click', () => {
   this.showScenarioDiff = !this.showScenarioDiff;
   this.render();
  });
  s.querySelector('[data-sc-add-widget]')?.addEventListener('click', () => this.addWidgetFromActiveCell());
  s.querySelector('[data-sc-add-switcher]')?.addEventListener('click', () => this.addWidgetFromActiveCell('scenario-switch'));

  s.querySelectorAll('[data-w-scenario]').forEach(btn => {
   btn.addEventListener('click', () => this.applyScenario(btn.dataset.wScenario));
  });
  s.querySelectorAll('[data-w-slider]').forEach(inp => {
   inp.addEventListener('input', () => {
    const readout = s.querySelector(`[data-w-readout="${inp.dataset.wSlider}"]`);
    if (readout) readout.textContent = inp.value;
   });
   inp.addEventListener('change', () => {
    this.sendOp({type: 'cell:set', sheetId: inp.dataset.wSheet, key: inp.dataset.wKey, raw: String(inp.value)});
   });
  });
  s.querySelectorAll('[data-w-toggle]').forEach(chk => {
   chk.addEventListener('change', () => {
    this.sendOp({type: 'cell:set', sheetId: chk.dataset.wSheet, key: chk.dataset.wKey, raw: chk.checked ? 'true' : 'false'});
   });
  });
  s.querySelectorAll('[data-w-vis]').forEach(btn => {
   btn.addEventListener('click', () => {
    const w = this.doc?.widgets?.[btn.dataset.wVis];
    if (!w) return;
    this.sendOp({type: 'widget:upsert', ...w, visibility: w.visibility === 'public-approved' ? 'org' : 'public-approved'});
   });
  });
  s.querySelectorAll('[data-w-del]').forEach(btn => {
   btn.addEventListener('click', () => this.sendOp({type: 'widget:delete', id: btn.dataset.wDel}));
  });
 }

 toggleXray() {
  this.xrayPinned = !this.xrayPinned;
  this.syncTableSelectionUi();
  this.renderXrayOverlay();
 }

 async fetchExternalUsages() {
  if (!this.roomId || Date.now() - this._whereUsedFetchedAt < 10_000) return;
  this._whereUsedFetchedAt = Date.now();
  try {
   const headers = {};
   const tkt = this.getAttribute('ticket') || '';
   const adm = this.getAttribute('admin-key') || localStorage.getItem(`emergens.board.admin.${this.roomId}`) || '';
   if (tkt) headers.authorization = `Bearer ${tkt}`;
   if (adm) headers['x-admin-key'] = adm;
   const res = await fetch(`${this.server}/api/graph/where-used?ref=${encodeURIComponent(this.roomId)}`, {headers});
   if (!res.ok) return;
   const data = await res.json();
   this.externalUsages = Array.isArray(data.usages) ? data.usages : [];
   if (this.xrayPinned || this.xrayAltHeld) this.renderXrayOverlay();
  } catch {
   // Ignorera nätverksfel
  }
 }

 renderXrayOverlay() {
  if (!this.shell) return;
  const active = Boolean(this.xrayPinned || this.xrayAltHeld);
  this.shell.classList.toggle('is-xray', active);
  const badgeBtn = this.shell.querySelector('[data-action="toggle-xray"]');
  if (badgeBtn) {
   badgeBtn.classList.toggle('on', active);
   badgeBtn.setAttribute('aria-pressed', active ? 'true' : 'false');
  }

  for (const td of this.shell.querySelectorAll('.a-cell[data-xray-role]')) {
   delete td.dataset.xrayRole;
   td.classList.remove('is-xray-formula-cell');
   td.style.removeProperty('--xray-color');
  }
  for (const el of this.shell.querySelectorAll('.a-xray-badge, .a-xray-formula, .a-xray-val')) el.remove();
  const svg = this.shell.querySelector('.a-xray-svg');
  if (svg) svg.innerHTML = '';

  const sheet = this.activeSheet();
  if (!active || !sheet) return;
  void this.fetchExternalUsages();

  const palette = getStudioTheme(this.activeThemeId());
  const pv = palette?.vars || {};
  const XRAY_PALETTE = [pv.accent || '#38bdf8', pv.accent2 || '#a855f7', '#34d399', pv.vote || '#fbbf24', '#f472b6', pv.danger || '#fb7185'];
  const activeKey = cellKey(this.activeCell.col, this.activeCell.row);
  const lineage = traceCellLineage(this.workingDoc(), sheet.id, activeKey);
  const chainSet = new Set(lineage.chainNodes || [activeKey, ...lineage.directPrecedents, ...lineage.directDependents]);
  const nodeColors = lineage.nodeColors || {};
  const nodeRoles = lineage.nodeRoles || {};
  const evalCells = this.evaluatedSheet(sheet.id).cells || {};

  const colorForKey = k => {
   const idx = nodeColors[k] ?? 0;
   return XRAY_PALETTE[((idx % XRAY_PALETTE.length) + XRAY_PALETTE.length) % XRAY_PALETTE.length];
  };

  for (const td of this.shell.querySelectorAll('.a-cell[data-key]')) {
   const k = td.dataset.key;
   if (!chainSet.has(k)) continue;
   const cColor = colorForKey(k);
   td.dataset.xrayRole = nodeRoles[k] || (k === activeKey ? 'active' : 'sibling');
   td.style.setProperty('--xray-color', cColor);

   const raw = String(sheet.cells?.[k]?.raw || '');
   if (raw.startsWith('=') && this.editingKey !== k) {
    td.classList.add('is-xray-formula-cell');
    const fEl = document.createElement('span');
    fEl.className = 'a-xray-formula';
    const toks = extractFormulaRefTokens(raw);
    let cursor = 0;
    for (const tok of toks) {
     if (tok.start > cursor) fEl.append(document.createTextNode(raw.slice(cursor, tok.start)));
     const refSpan = document.createElement('span');
     refSpan.className = 'a-xray-ref-tok';
     const firstCellKey = parseCellKey(String(tok.ref).split('!').pop().split(':')[0])?.key;
     const tokColor =
      firstCellKey && nodeColors[firstCellKey] !== undefined ? colorForKey(firstCellKey) : XRAY_PALETTE[(tok.colorIdx ?? 0) % XRAY_PALETTE.length];
     refSpan.style.setProperty('--tok-color', tokColor);
     refSpan.textContent = tok.ref;
     fEl.append(refSpan);
     cursor = tok.end;
    }
    if (cursor < raw.length) fEl.append(document.createTextNode(raw.slice(cursor)));
    td.append(fEl);

    const rec = evalCells[k];
    const dispVal = rec?.error || rec?.display || '';
    if (dispVal !== '') {
     const valPill = document.createElement('span');
     valPill.className = 'a-xray-val';
     valPill.textContent = dispVal;
     td.append(valPill);
    }
   }

   const extHits = getExternalUsageBadges(this.workingDoc(), sheet.id, k, this.externalUsages);
   if (extHits.length && k === activeKey) {
    const extTag = document.createElement('span');
    extTag.className = 'a-xray-badge';
    extTag.style.bottom = '2px';
    extTag.style.top = 'auto';
    extTag.textContent = `↗ ${extHits.length} extern${extHits.length > 1 ? 'a' : ''} (${extHits[0].title})`;
    td.append(extTag);
   }
  }

  const table = this.shell.querySelector('.a-table');
  if (!svg || !table) return;
  const tableRect = table.getBoundingClientRect();
  if (!tableRect.width || !tableRect.height) return;
  svg.setAttribute('width', String(Math.ceil(tableRect.width)));
  svg.setAttribute('height', String(Math.ceil(tableRect.height)));
  svg.style.width = `${Math.ceil(tableRect.width)}px`;
  svg.style.height = `${Math.ceil(tableRect.height)}px`;

  const colHdrH = table.querySelector('thead')?.getBoundingClientRect?.().height || 28;
  const rowHdrW = table.querySelector('.a-corner')?.getBoundingClientRect?.().width || 44;

  const boxOf = k => {
   const td = this.shell.querySelector(`.a-cell[data-key="${k}"]`);
   if (!td) return null;
   const r = td.getBoundingClientRect();
   const left = r.left - tableRect.left;
   const top = r.top - tableRect.top;
   return {
    left,
    top,
    right: left + r.width,
    bottom: top + r.height,
    width: r.width,
    height: r.height,
    cx: left + r.width / 2,
    cy: top + r.height / 2
   };
  };

  const markerDefs = XRAY_PALETTE.map(
   (clr, idx) =>
    `<marker id="ax-c${idx}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="${clr}"/></marker>`
  ).join('');
  const parts = [`<defs>${markerDefs}</defs>`];

  const boxMap = new Map();
  for (const edge of lineage.edges || []) {
   if (edge?.from && !boxMap.has(edge.from)) {
    const b = boxOf(edge.from);
    if (b) boxMap.set(edge.from, b);
   }
   if (edge?.to && !boxMap.has(edge.to)) {
    const b = boxOf(edge.to);
    if (b) boxMap.set(edge.to, b);
   }
  }
  const routed = computeRoutedArrowPaths(lineage.edges || [], boxMap, {
   colHdrH,
   rowHdrW,
   width: tableRect.width,
   height: tableRect.height
  });

  for (const item of routed) {
   const {edge, p1, d} = item;
   const colorIdx = (((nodeColors[edge.from] ?? edge.colorIdx ?? 0) % XRAY_PALETTE.length) + XRAY_PALETTE.length) % XRAY_PALETTE.length;
   const stroke = XRAY_PALETTE[colorIdx];
   const sw = edge.direct === false ? '1.8' : '2.2';
   const op = edge.direct === false ? '0.8' : '0.94';
   parts.push(
    `<circle cx="${p1.x.toFixed(1)}" cy="${p1.y.toFixed(1)}" r="3" fill="${stroke}" fill-opacity="${op}"/>` +
     `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${sw}" stroke-dasharray="5 3" stroke-linecap="round" stroke-opacity="${op}" marker-end="url(#ax-c${colorIdx})"/>`
   );
  }
  svg.innerHTML = parts.join('');
 }

 triggerDependencyImpulse(sheetId, impulse) {
  if (!impulse?.edges?.length) return;
  clearTimeout(this._impulseFadeTimer);
  clearTimeout(this._impulseClearTimer);
  this._activeImpulses = {
   sheetId,
   sourceKeys: impulse.sourceKeys || [],
   targetKeys: impulse.targetKeys || [],
   edges: impulse.edges,
   fading: false
  };
  requestAnimationFrame(() => this.renderImpulseOverlay());
  this._impulseFadeTimer = setTimeout(() => {
   if (!this._activeImpulses) return;
   this._activeImpulses.fading = true;
   this.shell?.querySelector('.a-impulse-svg')?.classList?.add('is-fading');
   for (const td of this.shell?.querySelectorAll('.a-cell.is-impulse-src, .a-cell.is-impulse-hit') || []) {
    td.classList.remove('is-impulse-src', 'is-impulse-hit');
   }
  }, 950);
  this._impulseClearTimer = setTimeout(() => {
   this._activeImpulses = null;
   const svg = this.shell?.querySelector('.a-impulse-svg');
   svg?.replaceChildren?.();
   svg?.classList?.remove('is-fading');
  }, 1300);
 }

 renderImpulseOverlay() {
  if (!this.shell) return;
  for (const td of this.shell.querySelectorAll('.a-cell.is-impulse-src, .a-cell.is-impulse-hit')) {
   td.classList.remove('is-impulse-src', 'is-impulse-hit');
  }
  const svg = this.shell.querySelector('.a-impulse-svg');
  if (!svg) return;
  svg.replaceChildren();
  svg.classList.toggle('is-fading', Boolean(this._activeImpulses?.fading));

  const imp = this._activeImpulses;
  const sheet = this.activeSheet();
  if (!imp || !sheet || imp.sheetId !== sheet.id || !imp.edges?.length) return;

  const table = this.shell.querySelector('.a-table');
  if (!table) return;
  const tableRect = table.getBoundingClientRect();
  if (!tableRect.width || !tableRect.height) return;

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const mk = (tag, attrs = {}) => {
   const el = document.createElementNS(SVG_NS, tag);
   for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
   return el;
  };

  const w = Math.ceil(tableRect.width);
  const h = Math.ceil(tableRect.height);
  svg.setAttribute('width', String(w));
  svg.setAttribute('height', String(h));
  svg.style.width = `${w}px`;
  svg.style.height = `${h}px`;

  const colHdrH = table.querySelector('thead')?.getBoundingClientRect?.().height || 28;
  const rowHdrW = table.querySelector('.a-corner')?.getBoundingClientRect?.().width || 44;

  const theme = getStudioTheme(this.activeThemeId());
  const tv = theme?.vars || {};
  const IMPULSE_COLORS = [tv.accent || '#38bdf8', tv.accent2 || '#a855f7', '#34d399', tv.vote || '#fbbf24'];

  const defs = mk('defs');
  IMPULSE_COLORS.forEach((clr, idx) => {
   const m = mk('marker', {
    id: `aimp-${idx}`,
    viewBox: '0 0 10 10',
    refX: '8',
    refY: '5',
    markerWidth: '6',
    markerHeight: '6',
    orient: 'auto-start-reverse'
   });
   m.append(mk('path', {d: 'M 0 1 L 10 5 L 0 9 z', fill: clr}));
   defs.append(m);
  });
  svg.append(defs);

  const srcSet = new Set(imp.sourceKeys || []);
  const tgtSet = new Set(imp.targetKeys || []);
  const cellBoxes = new Map();
  for (const td of this.shell.querySelectorAll('.a-cell[data-key]')) {
   const k = td.dataset.key;
   if (srcSet.has(k)) td.classList.add('is-impulse-src');
   if (tgtSet.has(k)) td.classList.add('is-impulse-hit');
   if (imp.edges.some(ed => ed.from === k || ed.to === k)) {
    const r = td.getBoundingClientRect();
    const left = r.left - tableRect.left;
    const top = r.top - tableRect.top;
    cellBoxes.set(k, {
     left,
     top,
     right: left + r.width,
     bottom: top + r.height,
     cx: left + r.width / 2,
     cy: top + r.height / 2
    });
   }
  }

  const routed = computeRoutedArrowPaths(imp.edges, cellBoxes, {colHdrH, rowHdrW, width: w, height: h});
  for (const item of routed) {
   const {edge, p1, d: dStr} = item;
   const colorIdx = (edge.depth || 0) % IMPULSE_COLORS.length;
   const stroke = IMPULSE_COLORS[colorIdx];
   const delayMs = Math.min(360, (edge.depth || 0) * 120);

   svg.append(mk('circle', {cx: p1.x.toFixed(1), cy: p1.y.toFixed(1), r: '3.5', fill: stroke}));
   svg.append(
    mk('path', {
     class: 'a-impulse-track',
     d: dStr,
     stroke,
     'marker-end': `url(#aimp-${colorIdx})`
    })
   );
   const beam = mk('path', {
    class: 'a-impulse-beam',
    d: dStr,
    stroke,
    style: `animation-delay:${delayMs}ms`
   });
   svg.append(beam);
  }
 }

 pasteExternalTextAtSelection(text) {
  const sheet = this.activeSheet();
  if (!sheet || !canEditArk(this.doc, this.me)) return;
  const raw = String(text ?? '');
  let matrix = [];

  if (raw.includes('\t')) {
   matrix = raw
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/\n$/, '')
    .split('\n')
    .map(line => line.split('\t'));
  } else {
   const parsed = parseAnyDataToTable(raw);
   if (parsed?.headers?.length) {
    const looksGeneric = parsed.headers.length === 1 && parsed.headers[0] === 'Kolumn 1' && parsed.rows.length === 0;
    if (!looksGeneric) {
     matrix = [parsed.headers, ...parsed.rows];
    }
   }
   if (matrix.length === 0) {
    matrix = raw
     .replace(/\r\n/g, '\n')
     .split('\n')
     .map(l => [l]);
   }
  }

  const changes = [];
  matrix.forEach((row, ri) => {
   row.forEach((val, ci) => {
    changes.push({key: cellKey(this.activeCell.col + ci, this.activeCell.row + ri), raw: safeStr(val)});
   });
  });
  if (changes.length) {
   this.sendOp({type: 'cell:batch', sheetId: sheet.id, changes});
   this.showToast(`Klistrade in ${changes.length} celler`);
  }
 }

 applyDetectedPattern({count = 5, asFormula = false, force = false} = {}) {
  const sheet = this.activeSheet();
  if (!sheet || !canEditArk(this.doc, this.me)) return false;
  if (!force) {
   return this.triggerSmartPatternFill({count, asFormula});
  }
  const evalCells = this.lastEvalCells || evaluateWorkbook(this.workingDoc()).sheets?.[sheet.id]?.cells || {};
  const pat = analyzeSelectionPattern(sheet, evalCells, this.selectionBounds());
  if (!pat) {
   this.showToast('Inget tydligt mönster hittades i markeringen.');
   return false;
  }
  const op = pat.toBatchOps({count, asFormula, sheetId: sheet.id});
  if (!op?.changes?.length) return false;
  this.closePatternConfirmPopover();
  this.sendOp(op);
  this.showToast(`Fortsatte "${pat.label}" (${op.changes.length} celler · Ctrl+Z ångrar)`);
  return true;
 }

 closePatternConfirmPopover() {
  this._patternConfirmNav = null;
  if (this._patternConfirmEl) {
   this._patternConfirmEl.remove();
   this._patternConfirmEl = null;
  }
 }

 triggerSmartPatternFill({count = 5, asFormula = false} = {}) {
  const sheet = this.activeSheet();
  if (!sheet || !canEditArk(this.doc, this.me)) return false;
  const evalCells = this.lastEvalCells || evaluateWorkbook(this.workingDoc()).sheets?.[sheet.id]?.cells || {};
  const bounds = this.selectionBounds();
  const pat = analyzeSelectionPattern(sheet, evalCells, bounds);
  if (!pat) {
   this.showToast('Inget tydligt mönster hittades i markeringen.');
   return false;
  }
  const ahead = inspectPatternFillAhead(sheet, evalCells, bounds, pat, {defaultCount: count});
  if (!ahead.needsConfirmation) {
   return this.applyDetectedPattern({count, asFormula, force: true});
  }
  this.openPatternConfirmPopover({pat, ahead, count, asFormula});
  return true;
 }

 openPatternConfirmPopover({pat, ahead, count = 5, asFormula = false}) {
  this.closePatternConfirmPopover();
  if (!this.shell) return;

  const pop = document.createElement('div');
  pop.className = 'a-pattern-confirm';
  pop.setAttribute('role', 'dialog');
  pop.setAttribute('aria-label', 'Bekräfta mönsterfyllning framför befintliga data');

  const head = document.createElement('div');
  head.className = 'a-pc-head';
  const title = document.createElement('strong');
  title.textContent = `⚠ Skriver över data vid fortsättning (${pat.label})`;
  const closeX = document.createElement('button');
  closeX.type = 'button';
  closeX.className = 'a-btn';
  closeX.textContent = '×';
  closeX.setAttribute('aria-label', 'Avbryt');
  head.append(title, closeX);

  const desc = document.createElement('div');
  desc.className = 'a-pc-desc';
  const previewBlocker = `${ahead.blockerKey}: "${ahead.blockerRaw}"`;
  desc.textContent =
   ahead.gapCount > 0
    ? `Det finns befintlig data om ${ahead.gapCount} steg (${previewBlocker}). Med +${count} skrivs ${ahead.wouldOverwriteCount} ${ahead.wouldOverwriteCount === 1 ? 'cell' : 'celler'} över.`
    : `Målcellen ${previewBlocker} innehåller redan data. Vill du skriva över ${ahead.wouldOverwriteCount} ${ahead.wouldOverwriteCount === 1 ? 'cell' : 'celler'} med +${count}?`;

  let useFormula = Boolean(asFormula);
  const acts = document.createElement('div');
  acts.className = 'a-pc-actions';

  let primaryBtn = null;
  if (ahead.gapCount > 0) {
   const gapBtn = document.createElement('button');
   gapBtn.type = 'button';
   gapBtn.className = 'a-btn primary';
   gapBtn.textContent = `Fyll fram tills data (+${ahead.gapCount}) · Enter`;
   gapBtn.addEventListener('click', () => {
    this.applyDetectedPattern({count: ahead.gapCount, asFormula: useFormula, force: true});
    this.shell?.focus({preventScroll: true});
   });
   acts.append(gapBtn);
   primaryBtn = gapBtn;
  }

  const overwriteBtn = document.createElement('button');
  overwriteBtn.type = 'button';
  overwriteBtn.className = 'a-btn is-warn';
  overwriteBtn.textContent = `Överskrid med +${count}`;
  overwriteBtn.addEventListener('click', () => {
   this.applyDetectedPattern({count, asFormula: useFormula, force: true});
   this.shell?.focus({preventScroll: true});
  });
  acts.append(overwriteBtn);
  if (!primaryBtn) primaryBtn = overwriteBtn;

  if (pat.formulaTemplate) {
   const fBtn = document.createElement('button');
   fBtn.type = 'button';
   fBtn.className = `a-btn${useFormula ? ' on' : ''}`;
   fBtn.textContent = 'ƒx Formel';
   fBtn.title = `Växla mellan fasta värden och formel (${pat.formulaTemplate})`;
   fBtn.addEventListener('click', () => {
    useFormula = !useFormula;
    fBtn.classList.toggle('on', useFormula);
   });
   acts.append(fBtn);
  }

  const repeatBtn = document.createElement('button');
  repeatBtn.type = 'button';
  repeatBtn.className = 'a-btn';
  repeatBtn.textContent = `⧉ Kopiera samma värde (+${ahead.gapCount > 0 ? ahead.gapCount : count})`;
  repeatBtn.addEventListener('click', () => {
   this.closePatternConfirmPopover();
   this.applyRepeatSameValues({count: ahead.gapCount > 0 ? ahead.gapCount : count});
   this.shell?.focus({preventScroll: true});
  });
  acts.append(repeatBtn);

  const cancelBtn = document.createElement('button');
  cancelBtn.type = 'button';
  cancelBtn.className = 'a-btn';
  cancelBtn.textContent = 'Avbryt (Esc)';
  const dismiss = () => {
   this.closePatternConfirmPopover();
   this.shell?.focus({preventScroll: true});
  };
  cancelBtn.addEventListener('click', dismiss);
  closeX.addEventListener('click', dismiss);
  acts.append(cancelBtn);

  const hint = document.createElement('div');
  hint.className = 'a-pc-hint';
  hint.textContent = '← → välj alternativ · Enter bekräfta · Esc avbryt';

  pop.append(head, desc, acts, hint);
  this.shell.append(pop);
  this._patternConfirmEl = pop;

  const navBtns = [...acts.querySelectorAll('button')];
  const handleConfirmKey = e => {
   e.stopPropagation();
   if (e.key === 'Escape') {
    e.preventDefault();
    dismiss();
    return;
   }
   if (!navBtns.length) return;
   const curEl = this.root?.activeElement || document.activeElement;
   let idx = navBtns.indexOf(curEl);
   if (idx < 0) idx = Math.max(0, navBtns.indexOf(primaryBtn));

   if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
    e.preventDefault();
    navBtns[(idx + 1) % navBtns.length]?.focus?.({preventScroll: true});
    return;
   }
   if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
    e.preventDefault();
    navBtns[(idx - 1 + navBtns.length) % navBtns.length]?.focus?.({preventScroll: true});
    return;
   }
   if (e.key === 'Home') {
    e.preventDefault();
    navBtns[0]?.focus?.({preventScroll: true});
    return;
   }
   if (e.key === 'End') {
    e.preventDefault();
    navBtns[navBtns.length - 1]?.focus?.({preventScroll: true});
    return;
   }
   if (e.key === 'Tab') {
    e.preventDefault();
    const step = e.shiftKey ? -1 : 1;
    navBtns[(idx + step + navBtns.length) % navBtns.length]?.focus?.({preventScroll: true});
    return;
   }
   if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    const targetBtn = navBtns.includes(curEl) ? curEl : closeX === curEl ? closeX : primaryBtn;
    targetBtn?.click?.();
   }
  };
  this._patternConfirmNav = handleConfirmKey;

  pop.addEventListener('pointerdown', e => e.stopPropagation());
  pop.addEventListener('keydown', handleConfirmKey);

  primaryBtn?.focus?.({preventScroll: true});
  requestAnimationFrame(() => primaryBtn?.focus?.({preventScroll: true}));
 }

 freezeSelectionToValues() {
  const sheet = this.activeSheet();
  if (!sheet || !canEditArk(this.doc, this.me)) return 0;
  const evalCells = this.lastEvalCells || evaluateWorkbook(this.workingDoc()).sheets?.[sheet.id]?.cells || {};
  const changes = [];
  for (const k of this.selectedKeys()) {
   const cell = sheet.cells?.[k];
   if (!cell || !String(cell.raw || '').startsWith('=')) continue;
   const rec = evalCells[k];
   if (!rec || rec.error) continue;
   changes.push({key: k, raw: rec.value === null || rec.value === undefined ? rec.display : String(rec.value)});
  }
  if (!changes.length) {
   this.showToast('Inga giltiga formler i markeringen att frysa.');
   return 0;
  }
  this.sendOp({type: 'cell:batch', sheetId: sheet.id, changes});
  this.showToast(`Frös ${changes.length} ${changes.length === 1 ? 'cell' : 'celler'} till fasta värden (Ctrl+Z ångrar)`);
  return changes.length;
 }

 applyRepeatSameValues({count = 5} = {}) {
  const sheet = this.activeSheet();
  if (!sheet || !canEditArk(this.doc, this.me)) return false;
  const {c1, c2, r1, r2} = this.selectionBounds();
  const evalCells = this.lastEvalCells || evaluateWorkbook(this.workingDoc()).sheets?.[sheet.id]?.cells || {};
  const horizontal = r1 === r2 && c2 > c1;
  const changes = [];
  const stepCount = Math.max(1, Math.min(200, Number(count) || 5));
  if (horizontal) {
   const span = c2 - c1 + 1;
   for (let i = 1; i <= stepCount; i++) {
    const srcCol = c1 + ((i - 1) % span);
    const srcKey = cellKey(srcCol, r1);
    const srcRaw = sheet.cells?.[srcKey]?.raw ?? '';
    const rec = evalCells[srcKey];
    const sameRaw = srcRaw.startsWith('=') ? (rec?.value !== undefined && rec?.value !== null ? String(rec.value) : rec?.display || '') : srcRaw;
    changes.push({key: cellKey(c2 + i, r1), raw: sameRaw});
   }
  } else {
   const span = r2 - r1 + 1;
   for (let i = 1; i <= stepCount; i++) {
    const srcRow = r1 + ((i - 1) % span);
    for (let c = c1; c <= c2; c++) {
     const srcKey = cellKey(c, srcRow);
     const srcRaw = sheet.cells?.[srcKey]?.raw ?? '';
     const rec = evalCells[srcKey];
     const sameRaw = srcRaw.startsWith('=') ? (rec?.value !== undefined && rec?.value !== null ? String(rec.value) : rec?.display || '') : srcRaw;
     changes.push({key: cellKey(c, r2 + i), raw: sameRaw});
    }
   }
  }
  if (!changes.length) return false;
  this.sendOp({type: 'cell:batch', sheetId: sheet.id, changes});
  this.showToast(`Kopierade samma värde till ${changes.length} celler (Ctrl+Z ångrar)`);
  return true;
 }

 flipLastFillDragToRepeat() {
  const lf = this.lastFillDrag;
  if (!lf || !canEditArk(this.doc, this.me)) return false;
  const nextMode = lf.mode === 'repeat' ? 'series' : 'repeat';
  const changes = nextMode === 'repeat' ? lf.repeatChanges : lf.seriesChanges;
  if (!changes?.length) return false;
  this.lastFillDrag = {...lf, mode: nextMode};
  this.sendOp({type: 'cell:batch', sheetId: lf.sheetId, changes});
  this.showToast(nextMode === 'repeat' ? `Kopierade samma värde (${changes.length} celler)` : `Växlade till serie (${changes.length} celler)`, {
   label: nextMode === 'repeat' ? 'Fortsätt som serie' : 'Kopiera samma värde',
   act: 'fill-repeat-same'
  });
  return true;
 }

 applyFillDrag() {
  const sheet = this.activeSheet();
  if (!sheet || !this.fillEnd || !canEditArk(this.doc, this.me)) return;
  const {c1, c2, r1, r2} = this.selectionBounds();
  const fc = this.fillEnd.col;
  const fr = this.fillEnd.row;
  const evalCells = this.lastEvalCells || evaluateWorkbook(this.workingDoc()).sheets?.[sheet.id]?.cells || {};
  const sameValueOf = (col, row) => {
   const k = cellKey(col, row);
   const raw = sheet.cells?.[k]?.raw ?? '';
   if (!raw.startsWith('=')) return raw;
   const rec = evalCells[k];
   return rec?.value !== undefined && rec?.value !== null ? String(rec.value) : rec?.display || '';
  };
  const changes = [];
  const repeatChanges = [];

  if (fr > r2) {
   const colPlans = new Map();
   for (let c = c1; c <= c2; c++) {
    if (r2 > r1) {
     const colRaws = Array.from({length: r2 - r1 + 1}, (_, i) => sheet.cells?.[cellKey(c, r1 + i)]?.raw ?? '');
     if (colRaws.every(v => v !== '' && !String(v).startsWith('='))) {
      const pat = inferSeries1D(colRaws);
      if (pat && pat.confidence >= 0.85) colPlans.set(c, pat.nextValues(fr - r2));
     }
    }
   }
   for (let r = r2 + 1; r <= fr; r++) {
    const srcRow = r1 + ((r - r1) % (r2 - r1 + 1));
    const dRow = r - srcRow;
    for (let c = c1; c <= c2; c++) {
     const tgtKey = cellKey(c, r);
     repeatChanges.push({key: tgtKey, raw: sameValueOf(c, srcRow)});
     const plan = colPlans.get(c);
     if (plan) {
      changes.push({key: tgtKey, raw: plan[r - r2 - 1]});
      continue;
     }
     const srcRaw = sheet.cells?.[cellKey(c, srcRow)]?.raw ?? '';
     let nextRaw = srcRaw;
     if (srcRaw.startsWith('=')) {
      nextRaw = shiftFormulaReferences(srcRaw, 0, dRow);
     } else if (r2 === r1) {
      const p = parseNumericInput(srcRaw);
      if (p && p.kind === 'number' && r1 > 0) {
       const prevRaw = sheet.cells?.[cellKey(c, srcRow - 1)]?.raw;
       const pPrev = prevRaw !== undefined ? parseNumericInput(prevRaw) : null;
       if (pPrev && pPrev.kind === 'number') {
        const step = p.numeric - pPrev.numeric;
        nextRaw = String(p.numeric + step * (r - r2));
       }
      }
     }
     changes.push({key: tgtKey, raw: nextRaw});
    }
   }
  } else if (fc > c2) {
   const rowPlans = new Map();
   for (let r = r1; r <= r2; r++) {
    if (c2 > c1) {
     const rowRaws = Array.from({length: c2 - c1 + 1}, (_, i) => sheet.cells?.[cellKey(c1 + i, r)]?.raw ?? '');
     if (rowRaws.every(v => v !== '' && !String(v).startsWith('='))) {
      const pat = inferSeries1D(rowRaws);
      if (pat && pat.confidence >= 0.85) rowPlans.set(r, pat.nextValues(fc - c2));
     }
    }
   }
   for (let c = c2 + 1; c <= fc; c++) {
    const srcCol = c1 + ((c - c1) % (c2 - c1 + 1));
    const dCol = c - srcCol;
    for (let r = r1; r <= r2; r++) {
     const tgtKey = cellKey(c, r);
     repeatChanges.push({key: tgtKey, raw: sameValueOf(srcCol, r)});
     const plan = rowPlans.get(r);
     if (plan) {
      changes.push({key: tgtKey, raw: plan[c - c2 - 1]});
      continue;
     }
     const srcRaw = sheet.cells?.[cellKey(srcCol, r)]?.raw ?? '';
     const nextRaw = srcRaw.startsWith('=') ? shiftFormulaReferences(srcRaw, dCol, 0) : srcRaw;
     changes.push({key: tgtKey, raw: nextRaw});
    }
   }
  }

  if (changes.length) {
   this.sendOp({type: 'cell:batch', sheetId: sheet.id, changes});
   this.selFocus = {col: Math.max(c2, fc), row: Math.max(r2, fr)};
   this.updateSelectionVisuals();
   const didStep = changes.some((ch, idx) => ch.raw !== repeatChanges[idx]?.raw);
   if (didStep) {
    this.lastFillDrag = {sheetId: sheet.id, seriesChanges: changes, repeatChanges, mode: 'series'};
    this.showToast(`Fyllde ${changes.length} celler i serie`, {
     label: 'Kopiera samma värde',
     act: 'fill-repeat-same'
    });
   }
  }
 }

 clearFreezeDragGuide() {
  this.shell?.querySelectorAll('.a-freeze-guide-h, .a-freeze-guide-v, .a-freeze-drag-pill').forEach(el => el.remove());
  this.shell?.querySelectorAll('.is-dragging').forEach(el => el.classList.remove('is-dragging'));
 }

 updateFreezeDragGuide(e) {
  if (!this.dragFreeze || !this.shell) return;
  const wrap = this.shell.querySelector('.a-grid-wrap');
  const table = this.shell.querySelector('.a-table');
  if (!wrap || !table) return;
  const tRect = table.getBoundingClientRect();
  this.clearFreezeDragGuide();

  const pill = document.createElement('div');
  pill.className = 'a-freeze-drag-pill';
  pill.style.left = `${Math.round(e.clientX + 12)}px`;
  pill.style.top = `${Math.round(e.clientY + 12)}px`;

  if (this.dragFreeze.axis === 'row') {
   const relY = e.clientY - tRect.top;
   const stops = this.dragFreeze.rowTop || [28];
   const maxRows = Math.min(10, stops.length - 1);
   let targetRows = 0;
   let bestDist = Infinity;
   for (let i = 0; i <= maxRows; i++) {
    const d = Math.abs(relY - stops[i]);
    if (d < bestDist) {
     bestDist = d;
     targetRows = i;
    }
   }
   this.dragFreeze.target = targetRows;
   const guide = document.createElement('div');
   guide.className = 'a-freeze-guide-h';
   guide.style.top = `${stops[targetRows]}px`;
   wrap.append(guide);
   pill.textContent = targetRows > 0 ? `❄️ Frys ${targetRows} ${targetRows === 1 ? 'rad' : 'rader'}` : '❄️ Lås upp frysta rader';
  } else {
   const relX = e.clientX - tRect.left;
   const stops = this.dragFreeze.colLeft || [44];
   const maxCols = Math.min(5, stops.length - 1);
   let bestIdx = 0;
   let bestDist = Infinity;
   for (let i = 0; i <= maxCols; i++) {
    const d = Math.abs(relX - stops[i]);
    if (d < bestDist) {
     bestDist = d;
     bestIdx = i;
    }
   }
   this.dragFreeze.target = bestIdx;
   const guide = document.createElement('div');
   guide.className = 'a-freeze-guide-v';
   guide.style.left = `${stops[bestIdx]}px`;
   wrap.append(guide);
   pill.textContent = bestIdx > 0 ? `❄️ Frys ${bestIdx} ${bestIdx === 1 ? 'kolumn' : 'kolumner'}` : '❄️ Lås upp frysta kolumner';
  }
  this.shell.append(pill);
 }

 handleGlobalPointerMove(e) {
  if (this.dragFreeze) {
   this.updateFreezeDragGuide(e);
   return;
  }
  if (this.chartDrag) {
   const d = this.chartDrag;
   const nextX = Math.max(0, Math.round(d.origLeft + (e.clientX - d.startX)));
   const nextY = Math.max(0, Math.round(d.origTop + (e.clientY - d.startY)));
   d.lastX = nextX;
   d.lastY = nextY;
   d.el.style.left = `${nextX}px`;
   d.el.style.top = `${nextY}px`;
   return;
  }
  if (this.chartResize) {
   const rsz = this.chartResize;
   const minW = Math.round(260 * rsz.scale);
   const maxW = Math.round(1100 * rsz.scale);
   const minH = Math.round(190 * rsz.scale);
   const maxH = Math.round(760 * rsz.scale);
   const nextW = Math.max(minW, Math.min(maxW, Math.round(rsz.startW + (e.clientX - rsz.startX))));
   const nextH = Math.max(minH, Math.min(maxH, Math.round(rsz.startH + (e.clientY - rsz.startY))));
   rsz.lastW = nextW;
   rsz.lastH = nextH;
   rsz.el.style.width = `${nextW}px`;
   rsz.el.style.height = `${nextH}px`;
   return;
  }
  if (this.isPickingChartRange && this.editingChartRangeId) {
   const path = typeof e.composedPath === 'function' ? e.composedPath() : [e.target];
   const td = path.find(el => el instanceof Element && el.classList?.contains('a-cell'));
   if (!td) return;
   const col = Number(td.dataset.col);
   const row = Number(td.dataset.row);
   if (!Number.isInteger(col) || !Number.isInteger(row)) return;
   this.chartPickFocus = {col, row};
   const anchor = this.chartPickAnchor || {col, row};
   const c1 = Math.min(anchor.col, col);
   const c2 = Math.max(anchor.col, col);
   const r1 = Math.min(anchor.row, row);
   const r2 = Math.max(anchor.row, row);
   this.previewChartRangeLive(this.editingChartRangeId, `${cellKey(c1, r1)}:${cellKey(c2, r2)}`);
   return;
  }
  if (!this.isDraggingSel && !this.isDraggingFill && !this.isDraggingPointRef) return;
  const path = typeof e.composedPath === 'function' ? e.composedPath() : [e.target];
  const td = path.find(el => el instanceof Element && el.classList?.contains('a-cell'));
  if (!td) return;
  const col = Number(td.dataset.col);
  const row = Number(td.dataset.row);
  if (!Number.isInteger(col) || !Number.isInteger(row)) return;
  if (this.isDraggingPointRef) {
   this.insertOrUpdateFormulaRef(col, row, true);
  } else if (this.isDraggingSel) {
   if (this._ctrlClickCandidate && (col !== this._ctrlClickCandidate.col || row !== this._ctrlClickCandidate.row)) {
    this._ctrlClickCandidate.moved = true;
   }
   this.selFocus = {col, row};
   this.updateSelectionVisuals();
  } else if (this.isDraggingFill) {
   this.fillEnd = {col, row};
  }
 }

 handleGlobalPointerUp() {
  if (this.chartDrag) {
   const d = this.chartDrag;
   this.chartDrag = null;
   d.el?.classList?.remove('is-dragging-chart');
   const sheet = this.activeSheet();
   const ch = sheet?.charts?.[d.chartId];
   if (sheet && ch && (d.lastX !== d.origLeft || d.lastY !== d.origTop)) {
    this.sendOp({
     ...ch,
     type: 'chart:upsert',
     sheetId: sheet.id,
     id: ch.id,
     chartType: ch.type,
     placement: 'overlay',
     x: Math.max(0, Math.round(d.lastX / d.scale)),
     y: Math.max(0, Math.round(d.lastY / d.scale))
    });
   }
  }
  if (this.chartResize) {
   const rsz = this.chartResize;
   this.chartResize = null;
   const sheet = this.activeSheet();
   const ch = sheet?.charts?.[rsz.chartId];
   if (sheet && ch && (rsz.lastW !== rsz.startW || rsz.lastH !== rsz.startH)) {
    this.sendOp({
     ...ch,
     type: 'chart:upsert',
     sheetId: sheet.id,
     id: ch.id,
     chartType: ch.type,
     width: Math.round(rsz.lastW / rsz.scale),
     height: Math.round(rsz.lastH / rsz.scale)
    });
   }
  }
  if (this.isPickingChartRange) {
   this.isPickingChartRange = false;
   const chartId = this.editingChartRangeId;
   const card = chartId ? this.shell?.querySelector(`.a-overlay-chart[data-overlay-chart="${chartId}"]`) : null;
   card?.classList?.remove('is-picking-drag');
   const sheet = this.activeSheet();
   const ch = chartId ? sheet?.charts?.[chartId] : null;
   if (sheet && ch && this.chartPickAnchor && this.chartPickFocus) {
    const c1 = Math.min(this.chartPickAnchor.col, this.chartPickFocus.col);
    const c2 = Math.max(this.chartPickAnchor.col, this.chartPickFocus.col);
    const r1 = Math.min(this.chartPickAnchor.row, this.chartPickFocus.row);
    const r2 = Math.max(this.chartPickAnchor.row, this.chartPickFocus.row);
    const nextRange = `${cellKey(c1, r1)}:${cellKey(c2, r2)}`;
    if (nextRange !== ch.range) {
     this.sendOp({...ch, type: 'chart:upsert', sheetId: sheet.id, id: ch.id, chartType: ch.type, range: nextRange});
     this.showToast(`Diagrammets urval uppdaterat till ${nextRange} ✓`);
    }
   }
   this.chartPickAnchor = null;
   this.chartPickFocus = null;
  }
  if (this.dragFreeze) {
   const df = this.dragFreeze;
   this.dragFreeze = null;
   this.clearFreezeDragGuide();
   const sheet = this.activeSheet();
   if (sheet) {
    if (df.axis === 'row' && df.target !== (sheet.frozenRows || 0)) {
     this.sendOp({type: 'sheet:setFrozen', sheetId: sheet.id, frozenRows: df.target});
     this.showToast(df.target > 0 ? `Fryst ${df.target} ${df.target === 1 ? 'rad' : 'rader'} överst` : 'Frysta rader upplåsta');
    } else if (df.axis === 'col' && df.target !== (sheet.frozenCols || 0)) {
     this.sendOp({type: 'sheet:setFrozen', sheetId: sheet.id, frozenCols: df.target});
     this.showToast(df.target > 0 ? `Fryst ${df.target} ${df.target === 1 ? 'kolumn' : 'kolumner'} till vänster` : 'Frysta kolumner upplåsta');
    }
   }
  }
  if (this.isDraggingPointRef) {
   this.isDraggingPointRef = false;
  }
  if (this.isDraggingSel) {
   this.isDraggingSel = false;
   const cand = this._ctrlClickCandidate;
   this._ctrlClickCandidate = null;
   if (cand && !cand.moved) {
    if (!cand.wasInSelection) {
     this.setSelection(cand.col, cand.row, false);
    } else if (cand.prevAnchor && cand.prevFocus && Array.isArray(cand.prevExtras) && this.extraSelections?.length > cand.prevExtras.length) {
     this.selAnchor = cand.prevAnchor;
     this.selFocus = cand.prevFocus;
     this.extraSelections = cand.prevExtras;
     this.updateSelectionVisuals();
    }
    this.handleCopyEvent(null);
    const flashedTd = this.shell?.querySelector?.(`.a-cell[data-key="${cand.key}"]`) || cand.td;
    flashCopiedElement(flashedTd);
   } else {
    this.broadcastCursor();
   }
  }
  if (this.isDraggingFill) {
   this.isDraggingFill = false;
   this.applyFillDrag();
   this.fillEnd = null;
  }
 }

 openSearch() {
  this._searchCtrl?.open();
 }

 openShortcutsModal() {
  if (!this.root) return null;
  return openShortcutsModal(this.root, {tool: 'ark'});
 }

 handleCommandCollect(e) {
  const collector = e.detail;
  if (!collector || !this.doc) return;
  collector.setCapability('openShortcuts', () => this.openShortcutsModal());
  collector.setCapability('openQr', () => {
   const info = resolveShareInfo({
    roomId: this.roomId || this.doc.id,
    tool: 'ark',
    server: this.server,
    shareUrl: this.getAttribute('share-url') || ''
   });
   openShareQrModal(this.root, {title: `Dela ${this.doc.title}`, joinUrl: info.joinUrl, code: info.code});
  });
  collector.setCapability('export', () => {
   this.modalKind = 'report';
   this.render();
  });
  collector.setCapability('save', () => void this.saveNow());
  collector.setCapability('search', () => this.openSearch());
  collector.setCapability('openClipboard', () => this.openClipboardHistory());
  collector.addMoveAction({
   id: 'ark-send:notes-live',
   title: 'Länka markering till Notes (live)',
   subtitle: `Urval: ${this.selectionRangeRef()}`,
   icon: '⚡',
   aliases: ['notes', 'anteckning', 'live'],
   run: () => this.sendSelectionTo('notes', 'live')
  });
  for (const t of [
   {tool: 'deck', label: 'Skicka markering till Deck'},
   {tool: 'whiteboard', label: 'Skicka markering till Board'},
   {tool: 'notes', label: 'Skicka markering till Notes'}
  ]) {
   collector.addMoveAction({
    id: `ark-send:${t.tool}`,
    title: t.label,
    subtitle: `Urval: ${this.selectionRangeRef()}`,
    icon: '↗',
    aliases: [t.tool],
    run: () => this.sendSelectionTo(t.tool)
   });
  }
 }

 getSearchPeople() {
  const map = new Map();
  const sheet = this.activeSheet();
  if (sheet) {
   for (const [colIdx, colMeta] of Object.entries(sheet.columns || {})) {
    if (colMeta?.type !== 'person') continue;
    for (let r = 1; r < sheet.rowCount; r++) {
     const name = safeStr(sheet.cells?.[cellKey(Number(colIdx), r)]?.raw).trim();
     if (name) map.set(name, name);
    }
   }
  }
  for (const peer of this.rt?.peers?.values?.() || []) {
   if (peer?.name) map.set(peer.id || peer.name, peer.name);
  }
  return [...map.entries()].map(([id, name]) => ({id, name}));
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
  const peerList = Array.isArray(this.rt?.peers) ? this.rt.peers : [...(this.rt?.peers?.values?.() || [])];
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
  for (const p of peerList) addOnline(p);
  const onlineCount = Math.max(1, onlineIds.size || peerList.length + (this.me ? 1 : 0));
  const shareInfo = resolveShareInfo({
   roomId: this.roomId || this.doc?.id || '',
   tool: 'ark',
   server: this.server,
   shareUrl: this.getAttribute('share-url') || ''
  });
  return {
   doc: this.doc,
   actorId: this.me?.id || this.me?.userId || this.me?.name || '',
   actor: this.me || null,
   onlineCount,
   onlineParticipants: [...onlineMap.values()],
   participants: this.getSearchPeople(),
   joinUrl: shareInfo.joinUrl
  };
 }

 handleWidgetAction(act) {
  if (!act || !this.doc) return;
  if (act.kind === 'timer' && (!act.id || act.id === 'room')) {
   const isAdmin = this.me?.role === 'admin' || !this.rt;
   if (!isAdmin) return;
   const now = Date.now();
   const cur = this.doc.timer;
   const curRem = cur?.endsAt ? Math.max(0, Number(cur.endsAt) - now) : 0;
   if (act.action === 'set') {
    const parsed = act.durationMs ? {durationMs: Number(act.durationMs), label: act.label} : parseTimerEditSpec(act.spec, now);
    if (!parsed || !(parsed.durationMs > 0)) return;
    const ms = Math.max(1000, Math.round(parsed.durationMs));
    return this.sendOp({
     type: 'ark:setTimer',
     timer: {endsAt: now + ms, durationMs: ms, label: act.label ?? cur?.label ?? ''}
    });
   }
   if (act.action === 'start') {
    const ms = curRem > 0 ? curRem : Number(act.durationMs) || 300_000;
    return this.sendOp({type: 'ark:setTimer', timer: {endsAt: now + ms, durationMs: ms, label: cur?.label || act.label || ''}});
   }
   if (act.action === 'add') {
    const delta = Number(act.deltaMs) || 60_000;
    const nextRem = Math.max(1000, curRem + delta);
    const dur = Math.max(Number(cur?.durationMs) || 0, nextRem);
    return this.sendOp({
     type: 'ark:setTimer',
     timer: {endsAt: now + nextRem, durationMs: dur, label: cur?.label || act.label || ''}
    });
   }
   if (act.action === 'pause' || act.action === 'reset') {
    return this.sendOp({type: 'ark:setTimer', timer: null});
   }
   return;
  }
  const roomCtx = this.getRoomContextValue();
  const op = buildWidgetUpdateOp(act, roomCtx);
  if (!op) return;
  return this.sendOp(op);
 }

 applySearchState() {
  if (!this.shell || !this._searchCtrl) return;
  const active = this._searchCtrl.isActive();
  const f = this._searchCtrl.getState();
  this.shell.dataset.searchActive = active ? 'on' : 'off';
  this.shell.dataset.searchMode = f.mode || 'dim';
  const sheet = this.activeSheet();
  const evalCells = this.evaluatedSheet(sheet?.id).cells || {};
  const matchedEls = [];
  let total = 0;

  for (const tr of this.shell.querySelectorAll('.a-row[data-row]')) {
   const rowIdx = Number(tr.dataset.row);
   let rowHasMatch = false;
   for (const td of tr.querySelectorAll('.a-cell[data-key]')) {
    const key = td.dataset.key;
    const cell = sheet?.cells?.[key];
    const rec = evalCells[key];
    if (!cell && !rec?.display) {
     td.dataset.searchMatch = active ? 'false' : 'true';
     delete td.dataset.searchCurrent;
     continue;
    }
    total++;
    const type = rec?.error ? 'error' : cell?.kpi ? 'kpi' : rec?.isFormula ? 'formula' : typeof rec?.numeric === 'number' ? 'number' : 'text';
    const searchText = [key, cell?.raw, rec?.display, cell?.kpiLabel].filter(Boolean).join(' ');
    const matched = !active || matchesSearchFilter({searchText, type}, f);
    td.dataset.searchMatch = matched ? 'true' : 'false';
    delete td.dataset.searchCurrent;
    if (matched) {
     rowHasMatch = true;
     if (active) matchedEls.push(td);
    }
   }
   tr.dataset.rowMatch = !active || rowHasMatch ? 'true' : 'false';
  }

  this._searchCtrl.setStats(active ? matchedEls.length : 0, total, this._searchCursor);
  if (active && matchedEls.length) {
   const idx = Math.min(this._searchCursor, matchedEls.length - 1);
   matchedEls[idx].dataset.searchCurrent = 'true';
  }
 }

 focusSearchMatch(idx) {
  this._searchCursor = idx;
  this.applySearchState();
  const cur = this.shell?.querySelector('[data-search-current="true"]');
  if (cur) {
   const col = Number(cur.dataset.col);
   const row = Number(cur.dataset.row);
   if (Number.isInteger(col) && Number.isInteger(row)) {
    this.setSelection(col, row, false);
   }
   cur.scrollIntoView?.({behavior: 'smooth', block: 'center', inline: 'center'});
  }
 }

 openFinder() {
  if (!this.root || !this.doc) return;
  openMagicFinder({
   mountEl: this.root,
   targetTool: 'ark',
   apiBase: this.apiBase,
   getSourceDocs: () => {
    const docs = [{tool: 'ark', roomId: this.roomId || this.doc.id, title: this.doc.title, doc: this.doc}];
    this.dispatchEvent(new CustomEvent('studio-query-sources', {bubbles: true, composed: true, detail: {docs}}));
    return docs;
   },
   onInsert: async (prepared, mode) => {
    const sheet = this.activeSheet();
    if (!sheet) return;
    const ops = transferItemsToTargetOps('ark', prepared, {
     targetDoc: this.doc,
     sheetId: sheet.id,
     startCol: this.activeCell.col,
     startRow: this.activeCell.row,
     liveLink: mode === 'live'
    });
    for (const op of ops) this.sendOp(op);
    if (ops.length) this.showToast(mode === 'live' ? `⚡ Live-länkade data i ${sheet.name}!` : `Infogade data i ${sheet.name}!`);
   }
  });
 }

 sendSelectionTo(targetTool, mode = null) {
  const sheet = this.activeSheet();
  if (!sheet) return;
  const rangeStr = this.selectionRangeRef();
  const bounds = this.selectionBounds();
  const isSingle = bounds.c1 === bounds.c2 && bounds.r1 === bounds.r2;
  const evalCells = this.evaluatedSheet(sheet.id).cells || {};
  const sourceRoomId = this.roomId || this.doc.id;
  let items = [];

  if (isSingle) {
   const k = cellKey(bounds.c1, bounds.r1);
   const cell = sheet.cells?.[k];
   const rec = evalCells[k];
   const colHdr = sheet.cells?.[cellKey(bounds.c1, 0)]?.raw || sheet.columns?.[String(bounds.c1)]?.title || '';
   const rowLbl = sheet.cells?.[cellKey(0, bounds.r1)]?.raw || '';
   const label = cell?.kpiLabel || [rowLbl, colHdr].filter(Boolean).join(' · ') || `${sheet.name} ${k}`;
   const sourceTitle = `${sheet.name} · ${k}${label && label !== `${sheet.name} ${k}` ? ` (${label})` : ''}`;
   const cellText = rec?.display !== undefined && rec?.display !== null ? String(rec.display) : safeStr(cell?.raw);
   items = [
    {
     kind: 'note',
     title: label,
     items: [cellText],
     sourceTool: 'ark',
     sourceRoomId,
     sourceEntityId: `${sheet.id}!${k}`,
     sourceTitle,
     blockKind: 'kpi'
    }
   ];
  } else {
   const tbl = extractArkRangeTable(this.doc, sheet.id, rangeStr);
   items = [
    {
     kind: 'table',
     title: `${this.doc.title} · ${sheet.name} (${rangeStr})`,
     headers: tbl.headers,
     items: tbl.headers,
     rows: tbl.rows,
     sourceTool: 'ark',
     sourceRoomId,
     sourceEntityId: `${sheet.id}!${rangeStr}`,
     sourceTitle: `${sheet.name} · ${rangeStr}`,
     blockKind: 'table'
    }
   ];
  }

  const ev = new CustomEvent('studio-transfer', {
   bubbles: true,
   composed: true,
   cancelable: true,
   detail: {
    sourceTool: 'ark',
    sourceRoomId,
    sourceTitle: this.doc?.title || 'Ark',
    targetTool,
    ...(mode === 'copy' || mode === 'live' ? {mode} : {}),
    items
   }
  });
  this.dispatchEvent(ev);
  if (!ev.defaultPrevented && mode === 'live') {
   this.showToast('Öppna i Concept | Space för live-länkning mellan Ark och Notes');
  }
  this.modalKind = null;
  this.render();
 }

 focusEntityRef(entityId) {
  if (!this.doc || !entityId) return false;
  const raw = String(entityId).trim();
  if (!raw) return false;
  const bang = raw.indexOf('!');
  const sid = bang > 0 ? raw.slice(0, bang) : raw;
  const addr = bang > 0 ? raw.slice(bang + 1) : '';
  const sheet = this.doc.sheets?.[sid];
  if (!sheet) return false;

  if (sid !== this.activeSheet()?.id) {
   this.sendOp({type: 'sheet:setActive', sheetId: sid}, {recordUndo: false});
  }

  let focusKey = '';
  if (addr.includes(':')) {
   const parsed = parseRangeRef(addr, sheet.name);
   if (parsed) {
    this.extraSelections = [];
    this.selAnchor = {col: parsed.start.col, row: parsed.start.row};
    this.selFocus = {col: parsed.end.col, row: parsed.end.row};
    this.activeCell = {col: parsed.start.col, row: parsed.start.row};
    focusKey = cellKey(parsed.start.col, parsed.start.row);
    this.render();
   }
  } else if (addr) {
   const p = parseCellKey(addr);
   if (p) {
    this.setSelection(p.col, p.row, false);
    focusKey = p.key;
   }
  }

  if (focusKey) {
   requestAnimationFrame(() => {
    this.shell?.querySelector(`.a-cell[data-key="${focusKey}"]`)?.scrollIntoView?.({behavior: 'smooth', block: 'center', inline: 'center'});
   });
  }
  return true;
 }

 updateSelectionVisuals() {
  if (!this.shell) return;
  const sheet = this.activeSheet();
  const {c1, c2, r1, r2} = this.selectionBounds();
  const activeKey = cellKey(this.activeCell.col, this.activeCell.row);
  const bottomRightKey = cellKey(c2, r2);

  const addrEl = this.shell.querySelector('.a-addr');
  if (addrEl) {
   addrEl.textContent = this.selectionRangeRef();
   const colLbl = colIndexToLabel(this.activeCell.col);
   const colTitle = safeStr(sheet?.columns?.[String(this.activeCell.col)]?.title).trim();
   addrEl.title = colTitle && colTitle !== colLbl ? `Kolumn ${colLbl} (${colTitle}) · Rad ${this.activeCell.row + 1}` : `${this.selectionRangeRef()}`;
  }
  const fxInp = this.shell.querySelector('.a-fx-input');
  if (fxInp && this.root.activeElement !== fxInp) {
   fxInp.value = sheet?.cells?.[activeKey]?.raw ?? '';
  }

  this.shell.querySelectorAll('.a-col-hdr').forEach(el => {
   const c = Number(el.dataset.colHdr);
   el.classList.toggle('sel', this.isColSelected(c));
  });
  this.shell.querySelectorAll('.a-row-hdr').forEach(el => {
   const r = Number(el.dataset.rowHdr);
   el.classList.toggle('sel', this.isRowSelected(r));
  });
  this.shell.querySelectorAll('.a-cell').forEach(td => {
   const c = Number(td.dataset.col);
   const r = Number(td.dataset.row);
   const mc2 = Number(td.dataset.mergeC2 ?? c);
   const mr2 = Number(td.dataset.mergeR2 ?? r);
   const k = td.dataset.key;
   const cellInSel = this.getAllSelectionBounds().some(b => mc2 >= b.c1 && c <= b.c2 && mr2 >= b.r1 && r <= b.r2);
   const isBottomRightMerge = c2 >= c && c2 <= mc2 && r2 >= r && r2 <= mr2 && c2 === mc2 && r2 === mr2;
   td.classList.toggle('in-sel', cellInSel);
   td.classList.toggle(
    'is-active',
    k === activeKey || (this.activeCell.col >= c && this.activeCell.col <= mc2 && this.activeCell.row >= r && this.activeCell.row <= mr2)
   );
   const existingHandle = td.querySelector('.a-fill-handle');
   if ((k === bottomRightKey || isBottomRightMerge) && !this.editingKey) {
    if (!existingHandle) {
     const h = document.createElement('div');
     h.className = 'a-fill-handle';
     h.title = 'Dra för att fylla nedåt eller åt höger';
     h.addEventListener('pointerdown', ev => {
      ev.preventDefault();
      ev.stopPropagation();
      this.isDraggingFill = true;
      this.fillEnd = {col: c2, row: r2};
     });
     td.append(h);
    }
   } else if (existingHandle) {
    existingHandle.remove();
   }
  });

  const mergeBtn = this.shell.querySelector('[data-action="merge-cells"]');
  if (mergeBtn && sheet) {
   const hasM = this.selectionHasMerge(sheet);
   mergeBtn.classList.toggle('on', hasM);
   mergeBtn.textContent = hasM ? '⊟ Dela upp' : '⊟ Slå ihop';
   mergeBtn.title = hasM ? 'Dela upp sammanslagna celler' : 'Slå ihop markerade celler';
  }

  // Update footer stats
  this.syncFooterStatsDom?.();

  // Sync topbar active-cell controls
  const colTypeSel = this.shell.querySelector('[data-col-type]');
  if (colTypeSel && sheet) {
   colTypeSel.value = sheet.columns?.[String(this.activeCell.col)]?.type || 'text';
  }
  const boldBtn = this.shell.querySelector('[data-action="bold"]');
  if (boldBtn && sheet) {
   boldBtn.classList.toggle('on', Boolean(sheet.cells?.[activeKey]?.bold));
  }
  const kpiBtn = this.shell.querySelector('[data-action="kpi"]');
  if (kpiBtn && sheet) {
   kpiBtn.classList.toggle('on', Boolean(sheet.cells?.[activeKey]?.kpi));
  }
  const barBtn = this.shell.querySelector('[data-action="databar"]');
  if (barBtn && sheet) {
   const axis = resolveDatabarAxis({c1, c2, r1, r2});
   const isOn =
    axis === 'row'
     ? Array.from({length: r2 - r1 + 1}, (_, i) => r1 + i).every(r => Boolean(sheet.rowDatabars?.[String(r)]))
     : Boolean(sheet.columns?.[String(this.activeCell.col)]?.databar);
   barBtn.classList.toggle('on', isOn);
   barBtn.title = axis === 'row' ? 'Visa/dölj horisontella datastaplar i markerad rad' : 'Visa/dölj datastaplar i aktiv kolumn';
  }
  const simOrSeekBtn = this.shell.querySelector('[data-sim-or-seek]');
  if (simOrSeekBtn && sheet) {
   const isFormula = Boolean(sheet.cells?.[activeKey]?.raw?.startsWith('='));
   const evalRec = this.evaluatedSheet(sheet.id).cells?.[activeKey];
   const canSim = !isFormula && typeof evalRec?.numeric === 'number';
   if (isFormula) {
    simOrSeekBtn.dataset.action = 'goalseek';
    simOrSeekBtn.disabled = false;
    simOrSeekBtn.textContent = '🎯 Målsök';
    simOrSeekBtn.title = 'Målsök (Goal Seek): räkna baklänges till önskat resultat';
   } else {
    simOrSeekBtn.dataset.action = 'whatif';
    simOrSeekBtn.disabled = !canSim;
    simOrSeekBtn.textContent = '🎚 Simulera';
    simOrSeekBtn.title = 'Live Vad-händer-om-reglage på valt invärde';
   }
  }
  this.syncTableSelectionUi();
  this.renderXrayOverlay();
 }

 renderRemoteCursors() {
  if (!this.shell) return;
  this.shell.querySelectorAll('.a-peer-ring').forEach(el => el.remove());
  const sheet = this.activeSheet();
  if (!sheet) return;
  const now = Date.now();
  for (const [peerId, cur] of this.remoteCursors.entries()) {
   if (now - cur.at > 20_000) {
    this.remoteCursors.delete(peerId);
    continue;
   }
   if (cur.sheetId !== sheet.id) continue;
   const td = this.shell.querySelector(`.a-cell[data-key="${cur.key}"]`);
   if (!td) continue;
   const ring = document.createElement('div');
   ring.className = 'a-peer-ring';
   ring.style.setProperty('--peer-color', cur.color || '#fbbf24');
   ring.innerHTML = `<span class="a-peer-tag">${escHtml(cur.name || 'Deltagare')}</span>`;
   td.append(ring);
  }
 }

 syncFooterStatsDom() {
  const statsEl = this.shell?.querySelector('[data-ark-stats]');
  if (statsEl) statsEl.innerHTML = this.renderStatsHtml();
 }

 renderStatsHtml() {
  const docStats = this.doc ? computeDocumentStats('ark', this.doc) : null;
  const saveLabel = formatSaveStatusSummary(this.saveState, this.lastSavedAt || docStats?.updatedAt);
  const idleMetaHtml = docStats
   ? `<span class="a-foot-meta"><button type="button" class="a-foot-meta-btn" data-open-about title="Om dokument (/about)">${escHtml(docStats.title)}</button><span>·</span><span>${escHtml(docStats.primaryLabel)}</span><span>·</span><button type="button" class="a-foot-meta-btn" data-open-revisions title="Revisioner (/revisions)">${escHtml(saveLabel)}</button></span>`
   : '';

  const st = this.computeSelectionStats();
  if (!st.count && !st.numCount) {
   return idleMetaHtml || '<span>Markera rader/celler för snabb Summa, Medel, Min/Max</span>';
  }
  const parts = [
   `<button type="button" class="a-stat-btn" data-quick-fn="ANTAL" title="Klicka för att placera =ANTAL(…)">Antal: <strong>${st.count}</strong></button>`
  ];
  if (st.numCount > 0) {
   const fmt = n => new Intl.NumberFormat('sv-SE', {maximumFractionDigits: 2}).format(n).replace(/\u00a0/g, ' ');
   parts.push(
    `<button type="button" class="a-stat-btn" data-quick-fn="SUMMA" title="Klicka för att se/placera =SUMMA(…)">Summa: <strong>${fmt(st.sum)}</strong></button>`
   );
   if (st.numCount > 1) {
    parts.push(
     `<button type="button" class="a-stat-btn" data-quick-fn="MEDEL" title="Klicka för att se/placera =MEDEL(…)">Medel: <strong>${fmt(st.avg)}</strong></button>`
    );
    parts.push(
     `<button type="button" class="a-stat-btn" data-quick-fn="MIN" title="Klicka för att se/placera =MIN(…)">Min: <strong>${fmt(st.min)}</strong></button>`
    );
    parts.push(
     `<button type="button" class="a-stat-btn" data-quick-fn="MAX" title="Klicka för att se/placera =MAX(…)">Max: <strong>${fmt(st.max)}</strong></button>`
    );
   }
  }
  if (this.selectedKeys().length > 1) {
   parts.push(
    `<button type="button" class="a-stat-btn" data-name-selection title="Namnge markerat område för användning med Ark@... i hela sviten">🏷 Namnge område</button>`
   );
   const sheet = this.activeSheet();
   if (sheet && canEditArk(this.doc, this.me)) {
    const bounds = this.selectionBounds();
    const pat = analyzeSelectionPattern(sheet, this.lastEvalCells || {}, bounds);
    if (pat && pat.confidence >= 0.9) {
     const ahead = inspectPatternFillAhead(sheet, this.lastEvalCells || {}, bounds, pat, {defaultCount: 5});
     const warnSuffix =
      ahead.wouldOverwriteCount > 0 && ahead.gapCount > 0
       ? ` · ⚠ Data om ${ahead.gapCount}`
       : ahead.wouldOverwriteCount > 0
         ? ` · ⚠ Skriver över ${ahead.wouldOverwriteCount}`
         : ' · +5';
     parts.push(
      `<button type="button" class="a-stat-btn a-pattern-pill" data-apply-pattern="values" title="Fortsätt mönster automatiskt (Ctrl+Space)">✦ Mönster: ${escHtml(pat.label)}${warnSuffix} (Ctrl+Space)</button>`,
      `<button type="button" class="a-stat-btn" data-apply-pattern="repeat" title="Upprepa exakt samma värde +5 utan uppräkning">⧉ Kopiera samma värde</button>`
     );
     if (pat.formulaTemplate) {
      parts.push(
       `<button type="button" class="a-stat-btn a-pattern-pill" data-apply-pattern="formula" title="Infoga som levande formel (${escHtml(pat.formulaTemplate)})">ƒx Formel</button>`
      );
     }
    }
   }
  }
  if (idleMetaHtml) parts.unshift(idleMetaHtml);
  return parts.join('');
 }

 renderQuickCalcPopoverHtml(sheet, evalCells) {
  const qc = this.quickCalcPop;
  if (!qc || !sheet) return '';
  const formula = buildQuickCalcFormula(qc.fn, qc.rangeRef);
  const res = previewFormulaResult(this.workingDoc(), sheet.id, qc.belowKey, formula);
  const valText = res?.error ? res.error : res?.display || String(res?.value ?? '');
  const fns = ['SUMMA', 'MEDEL', 'ANTAL', 'MIN', 'MAX'];
  return `<div class="a-qcalc-pop" role="dialog" aria-label="Snabbräkning och placering">
   <div class="a-qcalc-head">
    <div>
     <div style="font-size:11px;color:var(--muted)">${escHtml(qc.fn)}(${escHtml(qc.rangeRef)})</div>
     <div class="a-qcalc-val">${escHtml(valText)}</div>
    </div>
    <button type="button" class="a-btn" data-qcalc-place="close" aria-label="Stäng">✕</button>
   </div>
   <div class="a-qcalc-fns">
    ${fns.map(f => `<button type="button" class="a-fx-chip${qc.fn === f ? ' on' : ''}" style="${qc.fn === f ? 'border-color:var(--accent);color:var(--accent)' : ''}" data-qcalc-fn="${f}">${f}</button>`).join('')}
   </div>
   <div class="a-qcalc-acts">
    <button type="button" class="a-btn primary" data-qcalc-place="below" title="Lägger ${escHtml(formula)} i ${escHtml(qc.belowKey)}">↓ Placera nedanför (${escHtml(qc.belowKey)})</button>
    <button type="button" class="a-btn" data-qcalc-place="right" title="Lägger ${escHtml(formula)} i ${escHtml(qc.rightKey)}">→ Placera till höger (${escHtml(qc.rightKey)})</button>
    <button type="button" class="a-btn" data-qcalc-place="pick">🎯 Välj cell på arket…</button>
    <button type="button" class="a-btn" data-qcalc-place="copy">📋 Kopiera värdet (${escHtml(valText)})</button>
   </div>
  </div>`;
 }

 closeAllPopovers() {
  this.themePopOpen = false;
  this.colorPopOpen = false;
  this.sendPopOpen = false;
  this.freezePopOpen = false;
  this.sortPopOpen = false;
  this.scenarioPopOpen = false;
  this.activeTableFilterPop = null;
  this.quickCalcPop = null;
 }

 positionFixedPopovers() {
  if (!this.shell) return;
  const place = (popSel, triggerSel, {alignRight = false} = {}) => {
   const pop = this.shell.querySelector(popSel);
   const trg = this.shell.querySelector(triggerSel);
   if (!pop || !trg) return;
   const rect = trg.getBoundingClientRect();
   const popW = pop.offsetWidth || 260;
   const vw = globalThis.innerWidth || 1200;
   const vh = globalThis.innerHeight || 800;
   const rawLeft = alignRight ? rect.right - popW : rect.left;
   const left = Math.max(8, Math.min(vw - popW - 8, rawLeft));
   const top = Math.max(8, Math.min(vh - Math.min(pop.offsetHeight || 220, vh - 24) - 8, rect.bottom + 6));
   pop.style.left = `${Math.round(left)}px`;
   pop.style.right = 'auto';
   pop.style.top = `${Math.round(top)}px`;
  };
  if (this.colorPopOpen) place('[data-color-pop]', '[data-action="color-pop"]');
  if (this.themePopOpen) place('[data-theme-pop]', '[data-action="theme-pop"]', {alignRight: true});
  if (this.sendPopOpen) place('[data-send-pop]', '[data-action="send-pop"]', {alignRight: true});
  if (this.freezePopOpen) place('[data-freeze-pop]', '[data-action="freeze-pop"]');
  if (this.sortPopOpen) place('[data-sort-pop]', '[data-action="sort-pop"]');
  if (this.scenarioPopOpen) place('.a-scenario-pop', '[data-action="scenario-pop"]', {alignRight: true});
  if (this.activeTableFilterPop) {
   place('[data-tbl-filter-pop]', `[data-tbl-filter="${this.activeTableFilterPop.tableId}"][data-tbl-col="${this.activeTableFilterPop.col}"]`);
  }
 }

 renderActivePopoversHtml(sheet, themeId, palette) {
  if (!sheet) return '';
  const rangeRef = this.selectionRangeRef();
  const frozenRows = Math.max(0, Number(sheet.frozenRows) || 0);
  const parts = [];
  if (this.colorPopOpen) {
   const draft = {
    scope: `col:${this.activeCell.col}`,
    ...this.ruleDraft
   };
   parts.push(
    renderColorAndRulesPopoverHtml({
     sheet,
     activeCol: this.activeCell.col,
     rangeRef,
     themeId,
     palette,
     draft
    })
   );
  }
  if (this.themePopOpen) {
   parts.push(`<div class="a-theme-pop" data-theme-pop role="dialog" aria-label="Byt tema">${renderThemePickerOptions(themeId)}</div>`);
  }
  if (this.sendPopOpen) {
   const activeRec = this.evaluatedSheet(sheet.id).cells?.[cellKey(this.activeCell.col, this.activeCell.row)];
   const activeRaw = sheet.cells?.[cellKey(this.activeCell.col, this.activeCell.row)]?.raw || '';
   const canWidget = Boolean(
    !activeRaw.startsWith('=') && (typeof activeRec?.numeric === 'number' || sheet.columns?.[String(this.activeCell.col)]?.type === 'checkbox')
   );
   parts.push(`<div class="a-send-pop" data-send-pop role="menu" aria-label="Skicka till Concept-verktyg">
    <div class="a-pop-head">Skicka ${escHtml(rangeRef)} till…</div>
    <button type="button" class="a-pop-item" data-send-menu="notes" data-send-mode="live"><span>⚡ Concept | Notes (live)</span><span class="a-pop-sub">Synkas</span></button>
    <button type="button" class="a-pop-item" data-send-menu="notes" data-send-mode="copy"><span>Concept | Notes (kopia)</span><span class="a-pop-sub">Statisk</span></button>
    <button type="button" class="a-pop-item" data-send-menu="deck"><span>Concept | Deck</span><span class="a-pop-sub">Slides</span></button>
    <button type="button" class="a-pop-item" data-send-menu="whiteboard"><span>Concept | Board</span><span class="a-pop-sub">Tavla</span></button>
    ${
     canWidget
      ? `<div style="height:1px;background:var(--border);margin:2px 0"></div>
         <button type="button" class="a-pop-item" data-send-menu="widget"><span>🎚 Skapa interaktivt reglage</span><span class="a-pop-sub">Widget</span></button>`
      : ''
    }
   </div>`);
  }
  if (this.freezePopOpen) {
   const frozenCols = Math.max(0, Number(sheet.frozenCols) || 0);
   const curRow = this.activeCell.row + 1;
   const curCol = this.activeCell.col + 1;
   const curColLbl = colIndexToLabel(this.activeCell.col);
   parts.push(`<div class="a-freeze-pop" data-freeze-pop role="menu" aria-label="Lås sidhuvud, rader och kolumner">
    <div class="a-pop-head">Lås rader &amp; kolumner (${frozenRows} ${frozenRows === 1 ? 'rad' : 'rader'} · ${frozenCols} kol)</div>
    <div style="padding:2px 8px 6px;font-size:10.5px;color:var(--muted)">Kolumnhuvud (A, B, C…) &amp; radnummer är alltid låsta vid scrollning.</div>
    <button type="button" class="a-pop-item" data-freeze-rows="1"><span>🔒 Lås sidhuvud / rad 1</span>${frozenRows === 1 ? '<span class="a-pop-sub">Aktiv</span>' : ''}</button>
    ${
     curRow > 1 && curRow <= 10
      ? `<button type="button" class="a-pop-item" data-freeze-rows="${curRow}"><span>❄️ Frys t.o.m. rad ${curRow}</span>${frozenRows === curRow ? '<span class="a-pop-sub">Aktiv</span>' : ''}</button>`
      : ''
    }
    <button type="button" class="a-pop-item" data-freeze-cols="1"><span>🔒 Lås kolumn A</span>${frozenCols === 1 ? '<span class="a-pop-sub">Aktiv</span>' : ''}</button>
    ${
     curCol > 1 && curCol <= 5
      ? `<button type="button" class="a-pop-item" data-freeze-cols="${curCol}"><span>🔒 Lås t.o.m. kolumn ${escHtml(curColLbl)}</span>${frozenCols === curCol ? '<span class="a-pop-sub">Aktiv</span>' : ''}</button>`
      : ''
    }
    <button type="button" class="a-pop-item" data-freeze-reset ${frozenRows === 0 && frozenCols === 0 ? 'disabled' : ''}><span>Lås upp alla frysningar</span></button>
    <div style="padding:4px 8px 2px;font-size:10.5px;color:var(--muted)">Tips: dra i listen vid hörnet ◢ för att låsa fritt.</div>
   </div>`);
  }
  if (this.activeTableFilterPop) {
   parts.push(this.renderTableFilterPopoverHtml(sheet));
  }
  if (this.sortPopOpen) {
   parts.push(this.renderSortPopoverHtml(sheet));
  }
  if (this.scenarioPopOpen) {
   parts.push(this.renderScenarioPopoverHtml());
  }
  return parts.join('');
 }

 renderSortPopoverHtml(sheet) {
  if (!sheet) return '';
  const bounds = this.selectionBounds();
  const col = this.activeCell.col;
  const row = this.activeCell.row;
  const colLbl = colIndexToLabel(col);
  const colRangeLbl = bounds.c1 === bounds.c2 ? colLbl : `${colIndexToLabel(bounds.c1)}–${colIndexToLabel(bounds.c2)}`;
  const rowRangeLbl = bounds.r1 === bounds.r2 ? String(row + 1) : `${bounds.r1 + 1}–${bounds.r2 + 1}`;
  const draft = this.sortDraft || {axis: 'rows', scope: 'rows', keepHeaderRow: true, keepHeaderCol: false};
  const axis = draft.axis === 'cols' ? 'cols' : 'rows';
  const scope = axis === 'cols' ? (draft.scope === 'row' ? 'row' : 'cols') : draft.scope === 'col' ? 'col' : 'rows';
  const selectedTbl = this.selectedTable(sheet);
  const activeSort = sheet.sortState || null;
  const hasAnySort = Boolean(activeSort || selectedTbl?.sortDir);
  const adj = detectAdjacentSortData(sheet, {
   axis,
   col,
   row,
   colStart: bounds.c1,
   colEnd: bounds.c2,
   rowStart: bounds.r1,
   rowEnd: bounds.r2,
   keepHeaderRow: draft.keepHeaderRow,
   keepHeaderCol: draft.keepHeaderCol
  });

  const activeDesc = activeSort
   ? activeSort.axis === 'cols'
    ? `Kolumner sorterade efter rad ${activeSort.row + 1} (${activeSort.dir === 'desc' ? 'Ö–A' : 'A–Ö'})`
    : `Rader sorterade efter kolumn ${colIndexToLabel(activeSort.col)} (${activeSort.dir === 'desc' ? 'Ö–A' : 'A–Ö'})`
   : selectedTbl?.sortDir
     ? `Tabell "${selectedTbl.name}" sorterad (${colIndexToLabel(selectedTbl.sortCol)} ${selectedTbl.sortDir === 'desc' ? 'Ö–A' : 'A–Ö'})`
     : '';

  return `<div class="a-sort-pop" data-sort-pop role="dialog" aria-label="Sortera rader eller kolumner">
   <div class="a-pop-head">
    <span>Sortera ${selectedTbl && axis === 'rows' && scope === 'rows' ? `· ${escHtml(selectedTbl.name)}` : 'bladet'}</span>
    <button type="button" class="a-btn" style="height:20px;padding:0 6px" data-sort-close aria-label="Stäng">✕</button>
   </div>
   ${
    activeDesc
     ? `<div class="a-sort-active">
      <span>${escHtml(activeDesc)}</span>
      <button type="button" class="a-btn primary" style="height:22px;padding:0 7px;font-size:11px" data-sort-run="none">↺ Återgå till normal</button>
     </div>`
     : ''
   }
   <div class="a-sort-sec">
    <span class="a-sort-lbl">Vad vill du sortera?</span>
    <div class="a-sort-seg">
     <button type="button" class="a-fx-chip${axis === 'rows' ? ' on' : ''}" data-sort-axis="rows">Rader (efter kol ${escHtml(colLbl)})</button>
     <button type="button" class="a-fx-chip${axis === 'cols' ? ' on' : ''}" data-sort-axis="cols">Kolumner (efter rad ${row + 1})</button>
    </div>
   </div>
   ${
    adj.hasOtherValues
     ? `<div class="a-sort-warn">${
        axis === 'rows'
         ? `Andra värden finns på samma rader (kol ${escHtml(adj.otherColLabels.slice(0, 6).join(', '))}${adj.otherColLabels.length > 6 ? '…' : ''}). Välj hur de ska hanteras:`
         : `Andra värden finns i samma kolumner (rad ${escHtml(
            adj.otherRows
             .slice(0, 6)
             .map(r => r + 1)
             .join(', ')
           )}${adj.otherRows.length > 6 ? '…' : ''}). Välj hur de ska hanteras:`
       }</div>`
     : ''
   }
   <div class="a-sort-sec">
    <span class="a-sort-lbl">Omfattning</span>
    <div class="a-sort-scope">
     ${
      axis === 'rows'
       ? `<button type="button" class="a-pop-item${scope === 'rows' ? ' is-picked' : ''}" data-sort-scope="rows"><span>Hela rader (håll ihop alla kolumner)</span>${scope === 'rows' ? '<span class="a-pop-sub">Vald</span>' : ''}</button>
          <button type="button" class="a-pop-item${scope === 'col' ? ' is-picked' : ''}" data-sort-scope="col"><span>Endast kolumn ${escHtml(colRangeLbl)}</span>${scope === 'col' ? '<span class="a-pop-sub">Vald</span>' : ''}</button>`
       : `<button type="button" class="a-pop-item${scope === 'cols' ? ' is-picked' : ''}" data-sort-scope="cols"><span>Hela kolumner (flytta hela kolumner)</span>${scope === 'cols' ? '<span class="a-pop-sub">Vald</span>' : ''}</button>
          <button type="button" class="a-pop-item${scope === 'row' ? ' is-picked' : ''}" data-sort-scope="row"><span>Endast rad ${escHtml(rowRangeLbl)}</span>${scope === 'row' ? '<span class="a-pop-sub">Vald</span>' : ''}</button>`
     }
    </div>
   </div>
   <label class="a-tbl-val-item" style="padding:2px 4px">
    <input type="checkbox" class="a-chk" data-sort-keep-hdr ${(axis === 'rows' ? draft.keepHeaderRow : draft.keepHeaderCol) ? 'checked' : ''}>
    <span>${axis === 'rows' ? 'Behåll rubrikrad (rad 1) överst' : 'Behåll etikettkolumn (kol A) längst till vänster'}</span>
   </label>
   <div class="a-sort-actions">
    <button type="button" class="a-btn" data-sort-run="asc">↑ Stigande (A–Ö)</button>
    <button type="button" class="a-btn" data-sort-run="desc">↓ Fallande (Ö–A)</button>
    <button type="button" class="a-btn" data-sort-run="none" ${hasAnySort ? '' : 'disabled'}>↺ Normal</button>
   </div>
  </div>`;
 }

 selectedTable(sheet) {
  if (!sheet?.tables || typeof sheet.tables !== 'object') return null;
  const tbl = findSelectedTable(sheet, this.selectionBounds(), this.activeCell);
  if (!tbl) {
   this.dismissedTableBarId = null;
   return null;
  }
  if (this.dismissedTableBarId === tbl.id) return null;
  return tbl;
 }

 getTableFilterState(tableId) {
  let st = this.tableFilters.get(tableId);
  if (!st) {
   st = {query: '', colFilters: {}};
   this.tableFilters.set(tableId, st);
  }
  return st;
 }

 computeSheetTableVisibility(sheet, evalCells) {
  const hiddenRows = new Set();
  const tableVis = new Map();
  if (!sheet?.tables) return {hiddenRows, tableVis};
  for (const tbl of Object.values(sheet.tables)) {
   const st = this.getTableFilterState(tbl.id);
   const vis = getTableRowVisibility(sheet, evalCells, tbl, st);
   tableVis.set(tbl.id, vis);
   for (const r of vis.hiddenRows) hiddenRows.add(r);
  }
  return {hiddenRows, tableVis};
 }

 updateTableSearchLive(tableId) {
  const sheet = this.activeSheet();
  if (!sheet || !this.shell) return;
  const evalCells = this.evaluatedSheet(sheet.id).cells || {};
  const {hiddenRows, tableVis} = this.computeSheetTableVisibility(sheet, evalCells);
  for (const tr of this.shell.querySelectorAll('.a-row[data-row]')) {
   const r = Number(tr.dataset.row);
   if (hiddenRows.has(r)) tr.dataset.tblHidden = 'true';
   else delete tr.dataset.tblHidden;
  }
  const vis = tableVis.get(tableId);
  const countEl = this.shell.querySelector(`[data-table-count="${tableId}"]`);
  if (countEl && vis) {
   countEl.textContent = `Visar ${vis.visibleCount} / ${vis.totalCount} rader`;
  }
 }

 createTableFromSelection(explicitName = '') {
  const sheet = this.activeSheet();
  if (!sheet || !canEditArk(this.doc, this.me)) return;
  const existing = findTableAtCell(sheet, this.activeCell.col, this.activeCell.row);
  if (existing) {
   this.showToast(`Cellen ligger redan i "${existing.name}" — använd tabellisten ovanför arket.`);
   return;
  }
  let {c1, c2, r1, r2} = this.selectionBounds();
  if (c1 === c2 && r1 === r2) {
   const expanded = findContiguousDataBounds(sheet, c1, r1);
   c1 = expanded.c1;
   c2 = expanded.c2;
   r1 = expanded.r1;
   r2 = expanded.r2;
  }
  if (r2 <= r1) {
   r2 = Math.min((sheet.rowCount || 25) - 1, r1 + 3);
   if (c2 === c1) c2 = Math.min((sheet.colCount || 10) - 1, c1 + 2);
  }
  const range = `${cellKey(c1, r1)}:${cellKey(c2, r2)}`;
  const id = `tbl_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
  const count = Object.keys(sheet.tables || {}).length + 1;
  this.sendOp({
   type: 'table:create',
   sheetId: sheet.id,
   id,
   name: safeStr(explicitName).trim() || `Tabell ${count}`,
   range,
   bandedRows: true
  });
  this.showToast(`Skapade sök- och sorteringsbar tabell (${range}) ✓`);
 }

 createChartFromSelection(explicitTitle = '', explicitTableId = null) {
  const sheet = this.activeSheet();
  if (!sheet || !canEditArk(this.doc, this.me)) return;
  let rangeStr = this.selectionRangeRef();
  if (explicitTableId && sheet.tables?.[explicitTableId]?.range) {
   rangeStr = sheet.tables[explicitTableId].range;
  }
  const inferred = inferChartFromRange(this.workingDoc(), sheet.id, rangeStr, this.activeCell);
  if (!inferred) return;
  const dataset = extractChartDataset(this.workingDoc(), sheet.id, inferred);
  if (dataset.isEmpty) {
   this.showToast('Markera några celler med etiketter och siffror så ritas diagrammet direkt.');
   return;
  }
  const colCount = sheet.colCount || 10;
  const rowCount = sheet.rowCount || 25;
  const colLeft = [44];
  for (let c = 0; c < colCount; c++) colLeft.push(colLeft[c] + (sheet.columns?.[String(c)]?.width || 130));
  const rowTop = [28];
  for (let r = 0; r < rowCount; r++) rowTop.push(rowTop[r] + (sheet.rowHeights?.[String(r)] || 29));
  const existingOverlayCount = Object.values(sheet.charts || {}).filter(c => (c?.placement || 'overlay') === 'overlay').length;
  const frame = computeDefaultChartFrame(sheet, inferred.range, {colLeft, rowTop, existingCount: existingOverlayCount});

  const id = `ch_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
  this.chartsCollapsed = false;
  this.selectedChartId = id;
  this.sendOp({
   ...inferred,
   type: 'chart:upsert',
   sheetId: sheet.id,
   id,
   chartType: inferred.type,
   placement: 'overlay',
   x: frame.x,
   y: frame.y,
   width: frame.width,
   height: frame.height,
   ...(explicitTitle ? {title: explicitTitle} : {})
  });
  this.showToast(`Diagram "${explicitTitle || inferred.title}" skapat ovanpå arket — klicka för att ändra urval ✓`);
 }

 sendChartToDeck(chartId) {
  const sheet = this.activeSheet();
  const chart = sheet?.charts?.[chartId];
  if (!sheet || !chart) return;
  const dataset = extractChartDataset(this.workingDoc(), sheet.id, chart);
  const headers = ['Kategori', ...dataset.series.map(s => s.name)];
  const rows = dataset.labels.map((lbl, i) => [lbl, ...dataset.series.map(s => String(s.values[i] ?? 0))]);
  this.dispatchEvent(
   new CustomEvent('studio-transfer', {
    bubbles: true,
    composed: true,
    detail: {
     sourceTool: 'ark',
     sourceRoomId: this.roomId || this.doc.id,
     targetTool: 'deck',
     items: [
      {
       kind: 'table',
       title: chart.title || 'Diagramdata',
       items: headers,
       rows,
       sourceTool: 'ark',
       sourceRoomId: this.roomId || this.doc.id,
       sourceEntityId: `${sheet.id}!${chart.range}`,
       blockKind: 'table'
      }
     ]
    }
   })
  );
  this.showToast(`Skickade "${chart.title}" till Concept | Deck ✓`);
 }

 syncTableSelectionUi(forceRebuild = false) {
  if (!this.shell) return;
  const sheet = this.activeSheet();
  const tbl = sheet ? this.selectedTable(sheet) : null;
  const tblId = tbl?.id || null;

  for (const td of this.shell.querySelectorAll('.a-cell[data-tbl-id]')) {
   td.classList.toggle('is-tbl-selected', Boolean(tblId && td.dataset.tblId === tblId));
  }
  this.shell.querySelector('.a-topbar [data-action="create-table"]')?.classList.toggle('on', Boolean(tblId));

  const slot = this.shell.querySelector('[data-table-bar-slot]');
  if (!slot) return;
  if (!tbl || !sheet) {
   this._renderedTableBarId = null;
   slot.replaceChildren();
   return;
  }

  const isTypingInBar = Boolean(this.root.activeElement?.closest?.('[data-table-bar-slot]'));
  if (!forceRebuild && !isTypingInBar && this._renderedTableBarId === tblId) {
   return;
  }
  if (isTypingInBar && this._renderedTableBarId === tblId) {
   return;
  }
  this._renderedTableBarId = tblId;
  slot.replaceChildren(this.buildTableBarElement(sheet, tbl));
 }

 buildTableBarElement(sheet, tbl) {
  const evalCells = this.evaluatedSheet(sheet.id).cells || {};
  const st = this.getTableFilterState(tbl.id);
  const vis = getTableRowVisibility(sheet, evalCells, tbl, st);
  const hasColFilter = Object.values(st.colFilters || {}).some(s => s instanceof Set);
  const canEdit = canEditArk(this.doc, this.me);

  const bar = document.createElement('div');
  bar.className = 'a-table-bar';
  bar.dataset.tableBar = tbl.id;

  const dismissBtn = document.createElement('button');
  dismissBtn.type = 'button';
  dismissBtn.className = 'a-btn a-table-dismiss';
  dismissBtn.textContent = '✕';
  dismissBtn.title = 'Dölj tabellverktyg (Esc)';
  dismissBtn.setAttribute('aria-label', 'Stäng tabellverktyg (Esc)');
  dismissBtn.addEventListener('click', e => {
   e.stopPropagation();
   this.dismissedTableBarId = tbl.id;
   this.syncTableSelectionUi();
   this.shell?.focus({preventScroll: true});
  });

  const pill = document.createElement('span');
  pill.className = 'a-table-range-pill';
  pill.textContent = `⊞ ${tbl.range}`;
  bar.append(pill);

  const nameInp = document.createElement('input');
  nameInp.type = 'text';
  nameInp.className = 'a-table-name';
  nameInp.dataset.tableName = tbl.id;
  nameInp.value = tbl.name;
  nameInp.setAttribute('aria-label', 'Tabellens namn');
  if (!canEdit) nameInp.readOnly = true;
  nameInp.addEventListener('keydown', e => {
   e.stopPropagation();
   if (e.key === 'Enter' || e.key === 'Escape') {
    e.preventDefault();
    if (e.key === 'Escape') nameInp.value = tbl.name;
    nameInp.blur();
   }
  });
  nameInp.addEventListener('change', () => {
   const nextName = nameInp.value.trim();
   if (nextName) this.sendOp({type: 'table:update', sheetId: sheet.id, tableId: tbl.id, patch: {name: nextName}});
  });
  bar.append(nameInp);

  const searchInp = document.createElement('input');
  searchInp.type = 'search';
  searchInp.className = 'a-table-search';
  searchInp.dataset.tableSearch = tbl.id;
  searchInp.value = st.query || '';
  searchInp.placeholder = `Sök i ${tbl.name}…`;
  searchInp.setAttribute('aria-label', 'Sök i tabell');
  searchInp.addEventListener('keydown', e => {
   e.stopPropagation();
   if (e.key === 'Escape') {
    e.preventDefault();
    if (searchInp.value) {
     searchInp.value = '';
     st.query = '';
     this.updateTableSearchLive(tbl.id);
    } else {
     searchInp.blur();
    }
   }
  });

  const countSpan = document.createElement('span');
  countSpan.className = 'a-table-count';
  countSpan.dataset.tableCount = tbl.id;
  countSpan.textContent = `Visar ${vis.visibleCount} / ${vis.totalCount} rader`;

  const actionsWrap = document.createElement('div');
  actionsWrap.className = 'a-table-actions';

  const clearBtn = document.createElement('button');
  clearBtn.type = 'button';
  clearBtn.className = 'a-btn';
  clearBtn.dataset.tableClearFilter = tbl.id;
  clearBtn.textContent = 'Rensa filter';
  clearBtn.hidden = !(hasColFilter || st.query);
  clearBtn.addEventListener('click', () => {
   this.tableFilters.set(tbl.id, {query: '', colFilters: {}});
   this.activeTableFilterPop = null;
   this.render();
  });
  actionsWrap.append(clearBtn);

  searchInp.addEventListener('input', () => {
   st.query = searchInp.value;
   this.updateTableSearchLive(tbl.id);
   const hasF = Object.values(st.colFilters || {}).some(s => s instanceof Set);
   clearBtn.hidden = !(hasF || st.query);
  });
  bar.append(searchInp, countSpan);

  if (canEdit) {
   const bandedBtn = document.createElement('button');
   bandedBtn.type = 'button';
   bandedBtn.className = `a-btn${tbl.bandedRows !== false ? ' on' : ''}`;
   bandedBtn.dataset.tableBanded = tbl.id;
   bandedBtn.textContent = 'Ränder';
   bandedBtn.addEventListener('click', () => {
    this.sendOp({type: 'table:update', sheetId: sheet.id, tableId: tbl.id, patch: {bandedRows: tbl.bandedRows === false}});
   });

   const totalsBtn = document.createElement('button');
   totalsBtn.type = 'button';
   totalsBtn.className = `a-btn${tbl.showTotalsRow ? ' on' : ''}`;
   totalsBtn.dataset.tableTotals = tbl.id;
   totalsBtn.textContent = 'Σ Totalrad';
   totalsBtn.addEventListener('click', () => {
    this.sendOp({type: 'table:update', sheetId: sheet.id, tableId: tbl.id, patch: {showTotalsRow: !tbl.showTotalsRow}});
   });

   const addRowBtn = document.createElement('button');
   addRowBtn.type = 'button';
   addRowBtn.className = 'a-btn';
   addRowBtn.dataset.tableAddRow = tbl.id;
   addRowBtn.textContent = '+ Rad i tabell';
   addRowBtn.addEventListener('click', () => {
    const tb = parseTableBounds(tbl, sheet.name);
    if (!tb) return;
    const insertAt = tbl.showTotalsRow && tb.r2 > tb.r1 ? tb.r2 : tb.r2 + 1;
    this.sendOp({type: 'row:insert', sheetId: sheet.id, atRow: insertAt, count: 1});
    if (!tbl.showTotalsRow || tb.r2 <= tb.r1) {
     const nextRange = `${colIndexToLabel(tb.c1)}${tb.r1 + 1}:${colIndexToLabel(tb.c2)}${tb.r2 + 2}`;
     this.sendOp({type: 'table:update', sheetId: sheet.id, tableId: tbl.id, patch: {range: nextRange}});
    }
   });

   const chartBtn = document.createElement('button');
   chartBtn.type = 'button';
   chartBtn.className = 'a-btn primary';
   chartBtn.dataset.tableChart = tbl.id;
   chartBtn.textContent = '📈 Diagram';
   chartBtn.addEventListener('click', () => {
    this.createChartFromSelection(tbl.name, tbl.id);
   });

   const delBtn = document.createElement('button');
   delBtn.type = 'button';
   delBtn.className = 'a-btn';
   delBtn.dataset.tableDel = tbl.id;
   delBtn.title = 'Ta bort tabellramen (data finns kvar)';
   delBtn.textContent = '×';
   delBtn.addEventListener('click', () => {
    this.activeTableFilterPop = null;
    this.sendOp({type: 'table:delete', sheetId: sheet.id, tableId: tbl.id});
   });

   actionsWrap.append(bandedBtn, totalsBtn, addRowBtn, chartBtn, delBtn);
  }

  actionsWrap.append(dismissBtn);
  bar.append(actionsWrap);
  return bar;
 }

 renderTableFilterPopoverHtml(sheet) {
  const pop = this.activeTableFilterPop;
  const tbl = pop && sheet?.tables?.[pop.tableId];
  if (!pop || !tbl) return '';
  const col = pop.col;
  const st = this.getTableFilterState(tbl.id);
  const evalCells = this.evaluatedSheet(sheet.id).cells || {};
  const vis = getTableRowVisibility(sheet, evalCells, tbl, {query: '', colFilters: {}});
  const values = vis.uniqueValuesByCol.get(col) || [];
  const activeSet = st.colFilters?.[col] instanceof Set ? st.colFilters[col] : null;
  const colLbl = safeStr(sheet.cells?.[cellKey(col, parseTableBounds(tbl, sheet.name)?.r1 || 0)]?.raw).trim() || colIndexToLabel(col);

  return `<div class="a-tbl-filter-pop" data-tbl-filter-pop role="dialog" aria-label="Sortera och filtrera kolumn">
   <div class="a-pop-head">${escHtml(tbl.name)} · ${escHtml(colLbl)}</div>
   <button type="button" class="a-pop-item" data-tbl-sort-col="${col}" data-tbl-sort-tbl="${escHtml(tbl.id)}" data-tbl-sort-dir="asc"><span>↑ Sortera A–Ö / lägst först</span>${tbl.sortCol === col && tbl.sortDir === 'asc' ? '<span class="a-pop-sub">Aktiv</span>' : ''}</button>
   <button type="button" class="a-pop-item" data-tbl-sort-col="${col}" data-tbl-sort-tbl="${escHtml(tbl.id)}" data-tbl-sort-dir="desc"><span>↓ Sortera Ö–A / högst först</span>${tbl.sortCol === col && tbl.sortDir === 'desc' ? '<span class="a-pop-sub">Aktiv</span>' : ''}</button>
   ${
    tbl.sortDir
     ? `<button type="button" class="a-pop-item" data-tbl-sort-col="${col}" data-tbl-sort-tbl="${escHtml(tbl.id)}" data-tbl-sort-dir="none"><span>↺ Återgå till normal ordning</span></button>`
     : ''
   }
   <div style="display:flex;justify-content:space-between;align-items:center;padding-top:4px;font-size:11px;color:var(--muted)">
    <span>Filtrera värden</span>
    <span style="display:flex;gap:6px">
     <button type="button" class="a-fx-chip" data-tbl-filter-all="${escHtml(tbl.id)}" data-tbl-col="${col}">Alla</button>
     <button type="button" class="a-fx-chip" data-tbl-filter-none="${escHtml(tbl.id)}" data-tbl-col="${col}">Inga</button>
    </span>
   </div>
   <div class="a-tbl-val-list">
    ${
     values.length
      ? values
         .map(val => {
          const checked = !activeSet || activeSet.has(val);
          return `<label class="a-tbl-val-item"><input type="checkbox" data-tbl-val-chk="${escHtml(tbl.id)}" data-tbl-col="${col}" data-tbl-val="${escHtml(val)}" ${checked ? 'checked' : ''}><span>${escHtml(val || '(Tom)')}</span></label>`;
         })
         .join('')
      : '<div style="opacity:.7;font-size:11px">Inga värden</div>'
    }
   </div>
  </div>`;
 }

 renderChartsDockHtml(sheet, themeId) {
  const charts = Object.values(sheet?.charts || {}).filter(ch => ch?.placement === 'dock');
  if (!charts.length) return '';
  const themeMode = getStudioTheme(themeId).mode === 'light' ? 'light' : 'dark';
  const canEdit = canEditArk(this.doc, this.me);

  if (this.chartsCollapsed) {
   return `<div class="a-charts-dock">
    <div class="a-charts-dock-head">
     <strong>📈 Diagram i panel (${charts.length})</strong>
     <button type="button" class="a-btn" data-charts-toggle>Visa diagram ▾</button>
    </div>
   </div>`;
  }

  return `<section class="a-charts-dock" aria-label="Live-diagram" style="--a-dock-h:${Math.max(160, Math.min(520, this.dockChartHeight || 220))}px">
   <div class="a-charts-dock-head">
    <strong>📈 Diagram i panel (${charts.length}) — uppdateras direkt när du ändrar celler</strong>
    <div style="display:flex;gap:6px">
     ${canEdit ? `<button type="button" class="a-btn" data-action="create-chart">+ Nytt diagram</button>` : ''}
     <button type="button" class="a-btn" data-charts-toggle>Dölj diagram ▴</button>
    </div>
   </div>
   <div class="a-charts-grid">
    ${charts
     .map(ch => {
      const ds = extractChartDataset(this.workingDoc(), sheet.id, ch, {themeId});
      const isWide = this.expandedChartId === ch.id;
      const isPicking = this.editingChartRangeId === ch.id;
      const svgH = Math.max(140, (this.dockChartHeight || 220) - 48);
      const svg = renderChartSvg(ds, {
       type: ch.type,
       width: isWide ? 820 : 480,
       height: isWide ? Math.max(240, svgH) : svgH,
       showValues: ch.showValues !== false,
       themeMode,
       themeId
      });
      return `<article class="a-chart-card${isWide ? ' is-wide' : ''}${isPicking ? ' is-picking' : ''}" data-chart-card="${escHtml(ch.id)}">
       <div class="a-chart-head">
        <input type="text" class="a-chart-title" data-chart-title="${escHtml(ch.id)}" value="${escHtml(ch.title)}" aria-label="Diagrammets titel" ${canEdit ? '' : 'readonly'}>
        <button type="button" class="a-chart-range-btn${isPicking ? ' on' : ''}" data-chart-pick-range="${escHtml(ch.id)}" title="Klicka för att välja/ändra cellurval">${isPicking ? '⌖ Välj celler…' : `⌖ ${escHtml(ch.range)}`}</button>
        <div class="a-chart-types">
         ${ARK_CHART_TYPES.map(
          t =>
           `<button type="button" class="a-fx-chip${ch.type === t ? ' on' : ''}" data-chart-type="${escHtml(ch.id)}" data-type="${t}" ${canEdit ? '' : 'disabled'}>${escHtml(ARK_CHART_TYPE_LABELS[t] || t)}</button>`
         ).join('')}
        </div>
        <div style="display:flex;gap:4px">
         <button type="button" class="a-btn" style="height:22px;padding:0 6px;font-size:10.5px" data-chart-enlarge="${escHtml(ch.id)}" title="Förstora diagram (dubbelklick)">⤢</button>
         <button type="button" class="a-btn" style="height:22px;padding:0 6px;font-size:10.5px" data-chart-placement="${escHtml(ch.id)}" data-target-placement="overlay" title="Placera fritt ovanpå tabellens celler">⊞ Ovanpå ark</button>
         <button type="button" class="a-btn" style="height:22px;padding:0 6px;font-size:10.5px" data-chart-expand="${escHtml(ch.id)}" title="Växla storlek">${isWide ? 'Mindre' : 'Stor'}</button>
         <button type="button" class="a-btn" style="height:22px;padding:0 6px;font-size:10.5px" data-chart-deck="${escHtml(ch.id)}" title="Skicka till Deck">→ Deck</button>
         ${canEdit ? `<button type="button" class="a-btn" style="height:22px;padding:0 6px;font-size:11px" data-chart-del="${escHtml(ch.id)}" title="Ta bort diagram">×</button>` : ''}
        </div>
       </div>
       ${
        isPicking
         ? `<div class="a-chart-range-bar">
          <span>Urval:</span>
          <input type="text" class="a-chart-range-input" data-chart-range-input="${escHtml(ch.id)}" value="${escHtml(ch.range)}" aria-label="Diagrammets cellurval">
          <span class="a-chart-range-hint">Dra över celler på arket</span>
          <button type="button" class="a-btn primary" style="height:22px;padding:0 7px;font-size:11px" data-chart-pick-done>✓ Klar</button>
         </div>`
         : ''
       }
       <div class="a-chart-dock-body" data-chart-body="${escHtml(ch.id)}" title="${canEdit ? 'Klicka på diagrammet för att ändra cellurval' : ''}">${svg}</div>
       ${
        ds.series.length > 1 && ch.type !== 'donut'
         ? `<div class="a-chart-legend">${ds.series
            .map(
             s => `<span class="a-chart-leg-item"><span class="a-chart-leg-dot" style="background:${s.color}"></span><span>${escHtml(s.name)}</span></span>`
            )
            .join('')}</div>`
         : ''
       }
      </article>`;
     })
     .join('')}
   </div>
   <div class="a-charts-dock-resize" data-dock-resize title="Dra för att ändra höjd på diagrampanelen"></div>
  </section>`;
 }

 renderOverlayChartsHtml(sheet, themeId, colLeft, rowTop, scale = 1) {
  const charts = Object.values(sheet?.charts || {}).filter(ch => (ch?.placement || 'overlay') !== 'dock');
  if (!charts.length) return '';
  const themeMode = getStudioTheme(themeId).mode === 'light' ? 'light' : 'dark';
  const canEdit = canEditArk(this.doc, this.me);
  const logicalColLeft = colLeft.map(v => Math.round(v / scale));
  const logicalRowTop = rowTop.map(v => Math.round(v / scale));

  return charts
   .map((ch, idx) => {
    const layout = normalizeChartLayout(ch);
    const fallback = computeDefaultChartFrame(sheet, ch.range, {colLeft: logicalColLeft, rowTop: logicalRowTop, existingCount: idx});
    const x = Math.round((layout.x ?? fallback.x) * scale);
    const y = Math.round((layout.y ?? fallback.y) * scale);
    const width = Math.round((layout.width || 440) * scale);
    const height = Math.round((layout.height || 270) * scale);
    const isSelected = this.selectedChartId === ch.id;
    const isPicking = this.editingChartRangeId === ch.id;
    const ds = extractChartDataset(this.workingDoc(), sheet.id, ch, {themeId});
    const hasLegend = ds.series.length > 1 && ch.type !== 'donut';
    const svgW = Math.max(220, width - 20);
    const svgH = Math.max(110, height - (isPicking ? 106 : 74) - (hasLegend ? 22 : 0));
    const svg = renderChartSvg(ds, {
     type: ch.type,
     width: svgW,
     height: svgH,
     showValues: ch.showValues !== false,
     themeMode,
     themeId
    });
    return `<article class="a-overlay-chart${isSelected ? ' is-selected' : ''}${isPicking ? ' is-picking' : ''}" data-overlay-chart="${escHtml(ch.id)}" style="left:${x}px;top:${y}px;width:${width}px;height:${height}px">
     <div class="a-overlay-chart-head" data-chart-drag="${escHtml(ch.id)}" title="${canEdit ? 'Dra för att flytta diagrammet över cellerna' : ''}">
      <span class="a-chart-grip" aria-hidden="true">⠿</span>
      <input type="text" class="a-chart-title" data-chart-title="${escHtml(ch.id)}" value="${escHtml(ch.title)}" aria-label="Diagrammets titel" ${canEdit ? '' : 'readonly'}>
      <button type="button" class="a-chart-range-btn${isPicking ? ' on' : ''}" data-chart-pick-range="${escHtml(ch.id)}" title="Klicka för att välja eller ändra cellurval">${isPicking ? '⌖ Välj celler…' : `⌖ ${escHtml(ch.range)}`}</button>
      <div class="a-overlay-chart-actions">
       <button type="button" class="a-btn a-chart-mini" data-chart-copy="${escHtml(ch.id)}" title="Kopiera diagramdata till urklipp">⧉</button>
       <button type="button" class="a-btn a-chart-mini" data-chart-enlarge="${escHtml(ch.id)}" title="Förstora diagram (dubbelklick)">⤢</button>
       ${canEdit ? `<button type="button" class="a-btn a-chart-mini" data-chart-placement="${escHtml(ch.id)}" data-target-placement="dock" title="Fäst diagram i övre panel">⬒</button>` : ''}
       <button type="button" class="a-btn a-chart-mini" data-chart-deck="${escHtml(ch.id)}" title="Skicka till Deck">→Deck</button>
       ${canEdit ? `<button type="button" class="a-btn a-chart-mini" data-chart-del="${escHtml(ch.id)}" title="Ta bort diagram">×</button>` : ''}
      </div>
     </div>
     <div class="a-overlay-chart-types">
      ${ARK_CHART_TYPES.map(
       t =>
        `<button type="button" class="a-fx-chip${ch.type === t ? ' on' : ''}" data-chart-type="${escHtml(ch.id)}" data-type="${t}" ${canEdit ? '' : 'disabled'}>${escHtml(ARK_CHART_TYPE_LABELS[t] || t)}</button>`
      ).join('')}
     </div>
     ${
      isPicking
       ? `<div class="a-chart-range-bar">
        <span>Urval:</span>
        <input type="text" class="a-chart-range-input" data-chart-range-input="${escHtml(ch.id)}" value="${escHtml(ch.range)}" aria-label="Diagrammets cellurval">
        <span class="a-chart-range-hint">Klicka/dra celler på arket</span>
        <button type="button" class="a-btn primary" style="height:22px;padding:0 7px;font-size:11px" data-chart-pick-done>✓ Klar</button>
       </div>`
       : ''
     }
     <div class="a-overlay-chart-body" data-chart-body="${escHtml(ch.id)}" title="${canEdit ? 'Klicka på diagrammet för att ändra urval' : ''}">${svg}</div>
     ${
      hasLegend
       ? `<div class="a-chart-legend a-overlay-chart-leg">${ds.series
          .map(s => `<span class="a-chart-leg-item"><span class="a-chart-leg-dot" style="background:${s.color}"></span><span>${escHtml(s.name)}</span></span>`)
          .join('')}</div>`
       : ''
     }
     ${canEdit ? `<div class="a-chart-resize" data-chart-resize="${escHtml(ch.id)}" title="Dra för att ändra storlek på diagrammet"></div>` : ''}
    </article>`;
   })
   .join('');
 }

 renderCellInner(sheet, colIdx, rowIdx, key, evalCells, themeId, databarPct = 0, condStyle = null, databarAxis = 'col') {
  const cell = sheet.cells?.[key];
  const rec = evalCells[key];
  const colMeta = sheet.columns?.[String(colIdx)] || {};
  const colType = colMeta.type || 'text';
  const isEditing = this.editingKey === key;

  if (isEditing) {
   const rowH = sheet.rowHeights?.[String(rowIdx)] || 29;
   const draftStr = safeStr(this.editingDraft);
   const draftLines = draftStr.split('\n').length;
   const useMultiLine = rowH > 36 || draftStr.includes('\n');
   if (useMultiLine) {
    const editorH = Math.max(rowH + 2, draftLines * 19 + 14);
    return `<textarea class="a-cell-editor is-multiline" style="height:${editorH}px" aria-label="Redigera ${escHtml(key)}">${escHtml(this.editingDraft)}</textarea>`;
   }
   return `<input type="text" class="a-cell-editor" value="${escHtml(this.editingDraft)}" aria-label="Redigera ${escHtml(key)}">`;
  }

  const barHtml = databarPct > 0 ? `<span class="a-databar${databarAxis === 'row' ? ' is-row-bar' : ''}" style="width:${databarPct}%"></span>` : '';
  const kpiBadge = cell?.kpi ? '<span class="a-kpi-dot" title="KPI-cell (visas i Magic Finder & rapport)">★</span>' : '';
  const liveSourceLabel = cell?.liveRef
   ? [toolShortName(cell.liveRef.sourceTool) || cell.liveRef.sourceTool, cell.liveRef.sourceTitle].filter(Boolean).join(' · ')
   : '';
  const liveBadge = cell?.liveRef
   ? `<button type="button" class="a-live-badge" data-live-jump="${escHtml(key)}" title="⚡ Live-länkad från ${escHtml(liveSourceLabel || 'källa')} — klicka för att öppna källan">⚡ LIVE</button>`
   : '';
  const isFrozenRow = (sheet.frozenRows || 0) > 0 && rowIdx < sheet.frozenRows;
  const rawTrim = safeStr(cell?.raw).trim();
  const isBoolOrEmpty = rawTrim === '' || /^(true|false|1|0|sant|falskt|ja|nej)$/i.test(rawTrim);

  // Kryssruta ska alltid synas på datarrader i kryssrutekolumn — även i tomma celler
  if (colType === 'checkbox' && !isFrozenRow && (rowIdx > 0 || isBoolOrEmpty)) {
   const checked = rec?.value === true || /^(true|1|sant|ja)$/i.test(rawTrim);
   return `${barHtml}${kpiBadge}${liveBadge}<input type="checkbox" class="a-chk" data-chk-key="${escHtml(key)}" ${checked ? 'checked' : ''} aria-label="Kryssruta ${escHtml(key)}">`;
  }

  if (!cell && !rec?.display) return '';
  if (rec?.error) {
   return `${barHtml}${kpiBadge}${liveBadge}<span class="a-cell-text">${escHtml(rec.error)}</span>`;
  }

  if (!isFrozenRow && (rowIdx > 0 || !sheet.frozenRows)) {
   if (colType === 'status' && rec?.display) {
    const low = rec.display.toLowerCase();
    return `${barHtml}${kpiBadge}${liveBadge}<button type="button" class="a-status-pill" data-status-key="${escHtml(key)}" data-status="${escHtml(low)}">${escHtml(rec.display)}</button>`;
   }
   if (colType === 'progress' && (typeof rec?.value === 'number' || parseNumericInput(rec?.display))) {
    const num = typeof rec?.value === 'number' ? rec.value : parseNumericInput(rec?.display)?.numeric || 0;
    const pct = Math.max(0, Math.min(100, Math.round(num)));
    return `${kpiBadge}${liveBadge}<div class="a-progress"><div class="a-progress-track"><div class="a-progress-fill" style="width:${pct}%"></div></div><span class="a-progress-val">${pct}%</span></div>`;
   }
  }

  const resolvedBg = cell?.bg ? resolveColorTone(cell.bg, themeId) : condStyle?.bgHex || '';
  const textColor = resolvedBg ? pickReadableInk(resolvedBg) : '';
  const spanStyle = textColor ? ` style="color:${escHtml(textColor)}"` : '';
  const dispText = safeStr(rec?.display ?? cell?.raw ?? '');
  const hasChipToken =
   !String(cell?.raw || '').startsWith('=') &&
   /\[\[(?:ref|link|img|timer|status|poll|countdown|pick|progress|qr):|\[@[A-Za-zÅÄÖåäö_]|\{\{|(?:^|[\s(])@[A-Za-zÅÄÖåäö_]/i.test(dispText);
  const innerTextHtml = hasChipToken
   ? renderRichConceptHtml(dispText, {
      catalog: this._graphCatalog,
      allowUnmatchedMention: true,
      getWidgetState: id => this.getWidgetStateValue(id),
      getRoomTimer: id => this.getRoomTimerValue(id),
      getRoomContext: () => this.getRoomContextValue()
     })
   : escHtml(dispText);
  return `${barHtml}${kpiBadge}${liveBadge}<span class="a-cell-text"${spanStyle}>${innerTextHtml}</span>`;
 }

 render() {
  if (!this.shell || !this.doc) return;
  const prevWrap = this.shell.querySelector('.a-grid-wrap');
  const savedScroll = prevWrap ? {left: prevWrap.scrollLeft, top: prevWrap.scrollTop} : null;

  const themeId = this.activeThemeId();
  if (this.frameEl) applyStudioTheme(this.frameEl, themeId);
  applyStudioTheme(this.shell, themeId);
  if (this.docBarEl) applyStudioTheme(this.docBarEl, themeId);
  this.docBar?.sync();

  if (this.getAttribute('mode') === 'widget') {
   this.renderWidgetMode(themeId);
   return;
  }

  const sheet = this.activeSheet();
  const scenarioDiff = this.showScenarioDiff && !this.whatIf && !this.goalSeek ? computeScenarioDiff(this.doc) : null;
  const evalCells = this.evaluatedSheet(sheet?.id).cells || {};
  this.lastEvalCells = evalCells;
  const hasRandomFormulas = Object.values(this.doc?.sheets || {}).some(s =>
   Object.values(s?.cells || {}).some(c => /^=(?:SLUMP|RAND|RANDOM|RANDBETWEEN|VAL|PICK|EXEMPEL|SAMPLE)\b/i.test(String(c?.raw || '')))
  );
  const activeKey = cellKey(this.activeCell.col, this.activeCell.row);
  const activeCellData = sheet?.cells?.[activeKey];
  const activeColMeta = sheet?.columns?.[String(this.activeCell.col)] || {};
  const activeColType = activeColMeta.type || 'text';
  const activeColDatabar = Boolean(activeColMeta.databar);
  const activeRec = evalCells[activeKey];
  const canSimulateActive = Boolean(sheet && !activeCellData?.raw?.startsWith('=') && typeof activeRec?.numeric === 'number');
  const {c1, c2, r1, r2} = this.selectionBounds();
  const bottomRightKey = cellKey(c2, r2);
  const saveUi = describeSaveState(this.saveState);
  const palette = getThemePalette(themeId);
  const wmMarkup = renderWatermarkMarkup(this.doc.watermark);
  const frozenRows = Math.max(0, Number(sheet?.frozenRows) || 0);
  const frozenCols = Math.max(0, Number(sheet?.frozenCols) || 0);
  const ruleCount = Array.isArray(sheet?.formatRules) ? sheet.formatRules.length : 0;
  const gsTargetKey = this.goalSeek ? parseCellKey(this.goalSeek.targetKey)?.key : '';
  const gsByKey = this.goalSeek ? parseCellKey(this.goalSeek.byKey)?.key : '';

  const scale = this.gridZoom || 1;
  const colHdrH = Math.round(28 * scale);
  const rowHdrW = Math.round(44 * scale);
  const colAddW = Math.round(34 * scale);
  const tableFontPx = Math.round(13 * scale * 10) / 10;
  const colCount = sheet?.colCount || 10;
  const rowCount = sheet?.rowCount || 25;
  const colWidths = Array.from({length: colCount}, (_, c) => Math.round((sheet?.columns?.[String(c)]?.width || 130) * scale));
  const tableWidthPx = rowHdrW + colWidths.reduce((sum, w) => sum + w, 0) + colAddW;
  const colLeft = [rowHdrW];
  for (let c = 0; c < colCount; c++) colLeft.push(colLeft[c] + colWidths[c]);
  const merges = Array.isArray(sheet?.merges) ? sheet.merges : [];
  const logicalRowHeights = Array.from({length: rowCount}, (_, r) => {
   const rawH = Number(sheet?.rowHeights?.[String(r)]);
   if (Number.isFinite(rawH) && rawH > 0) return Math.max(24, Math.min(360, Math.round(rawH)));
   let maxLines = 1;
   for (let c = 0; c < colCount; c++) {
    const merge = findMergeAt(merges, c, r);
    if (merge && !isMergeOrigin(merge, c, r)) continue;
    const k = cellKey(c, r);
    const disp = safeStr(evalCells[k]?.display ?? sheet?.cells?.[k]?.raw);
    if (disp.includes('\n')) {
     maxLines = Math.max(maxLines, disp.split('\n').length);
    }
   }
   return maxLines > 1 ? Math.min(360, Math.max(29, maxLines * 19 + 10)) : 29;
  });
  const rowHeights = logicalRowHeights.map(h => Math.round(h * scale));
  const rowTop = [colHdrH];
  for (let r = 0; r < rowCount; r++) rowTop.push(rowTop[r] + rowHeights[r]);

  const hlChartId = this.editingChartRangeId || this.selectedChartId;
  const hlChart = hlChartId ? sheet?.charts?.[hlChartId] : null;
  const hlChartBounds =
   hlChart?.range && (!hlChart.placement || hlChart.placement === 'overlay' || this.editingChartRangeId === hlChart.id)
    ? parseRangeRef(hlChart.range, sheet.name)
    : null;

  // Förbered max-värde per kolumn och per rad om stapelvisualisering (databar) är aktiv
  const colMaxAbs = {};
  for (let c = 0; c < colCount; c++) {
   if (!sheet.columns?.[String(c)]?.databar) continue;
   let maxAbs = 0;
   const startR = frozenRows;
   for (let r = startR; r < rowCount; r++) {
    const rec = evalCells[cellKey(c, r)];
    if (typeof rec?.numeric === 'number' && Number.isFinite(rec.numeric)) {
     maxAbs = Math.max(maxAbs, Math.abs(rec.numeric));
    }
   }
   if (maxAbs > 0) colMaxAbs[c] = maxAbs;
  }

  const rowMaxAbs = {};
  for (const [rKey, dbSpec] of Object.entries(sheet.rowDatabars || {})) {
   const r = Math.trunc(Number(rKey));
   if (!Number.isInteger(r) || r < 0 || r >= rowCount || !dbSpec) continue;
   const sc = typeof dbSpec === 'object' ? Math.max(0, Math.trunc(Number(dbSpec.c1) || 0)) : frozenCols;
   const ec = typeof dbSpec === 'object' ? Math.min(colCount - 1, Math.trunc(Number(dbSpec.c2) ?? colCount - 1)) : colCount - 1;
   let maxAbs = 0;
   for (let c = sc; c <= ec; c++) {
    const rec = evalCells[cellKey(c, r)];
    if (typeof rec?.numeric === 'number' && Number.isFinite(rec.numeric)) {
     maxAbs = Math.max(maxAbs, Math.abs(rec.numeric));
    }
   }
   if (maxAbs > 0) rowMaxAbs[r] = {maxAbs, c1: sc, c2: ec};
  }

  const selectedTbl = sheet ? this.selectedTable(sheet) : null;
  const activeSort = sheet?.sortState || null;
  const isSortActive = Boolean(activeSort || selectedTbl?.sortDir);
  const sortBtnLabel = activeSort
   ? activeSort.axis === 'cols'
    ? `←→ Rad ${activeSort.row + 1} ${activeSort.dir === 'desc' ? '↓' : '↑'}`
    : `${activeSort.dir === 'desc' ? '↓' : '↑'} ${colIndexToLabel(activeSort.col)}`
   : selectedTbl?.sortDir
     ? `${selectedTbl.sortDir === 'desc' ? '↓' : '↑'} ${colIndexToLabel(selectedTbl.sortCol)}`
     : '↑↓ Sortera';

  const colHeadersHtml = Array.from({length: colCount}, (_, c) => {
   const meta = sheet.columns?.[String(c)] || {};
   const width = colWidths[c];
   const lbl = colIndexToLabel(c);
   const rawTitle = safeStr(meta.title).trim();
   const customName = rawTitle && rawTitle !== lbl ? rawTitle : '';
   const isRenaming = this.editingColHeader === c;
   const typeBadge = meta.type && meta.type !== 'text' ? `<span class="a-col-type">${escHtml(COL_TYPE_LABELS[meta.type] || meta.type)}</span>` : '';
   const sortInd =
    sheet.sortState?.axis === 'rows' && sheet.sortState.col === c ? `<span class="a-col-sort-ind">${sheet.sortState.dir === 'desc' ? '↓' : '↑'}</span>` : '';
   const isFrozenCol = frozenCols > 0 && c < frozenCols;
   const isFrozenColEdge = isFrozenCol && c === frozenCols - 1;
   const thCls = [
    'a-col-hdr',
    this.isColSelected(c) ? 'sel' : '',
    isFrozenCol ? 'is-frozen-col' : '',
    isFrozenColEdge ? 'is-frozen-col-edge' : '',
    isRenaming ? 'is-renaming' : ''
   ]
    .filter(Boolean)
    .join(' ');
   const leftStyle = isFrozenCol ? `left:${colLeft[c]}px;` : '';
   const innerHtml = isRenaming
    ? `<span class="a-col-id is-named">${escHtml(lbl)}</span><input type="text" class="a-col-rename-input" data-col-rename="${c}" value="${escHtml(customName)}" placeholder="Namn…" aria-label="Döp om kolumn ${escHtml(lbl)}">`
    : `<span class="a-col-title"><span class="a-col-id${customName ? ' is-named' : ''}">${escHtml(lbl)}</span>${customName ? `<span class="a-col-name">${escHtml(customName)}</span>` : ''}${typeBadge}${sortInd}</span><button type="button" class="a-hdr-plus a-col-plus" data-insert-col-at="${c + 1}" title="Infoga kolumn efter ${lbl}">+</button><span class="a-col-resize" data-col-resize="${c}" title="Dra för att ändra bredd · Dubbelklicka för kortast möjliga"></span>`;
   return `<th class="${thCls}" data-col-hdr="${c}" style="width:${width}px;min-width:${width}px;max-width:${width}px;${leftStyle}" title="Klicka för att markera · Dubbelklicka för att döpa · Högerklicka för meny">${innerHtml}</th>`;
  }).join('');

  const colGroupHtml = `<colgroup><col style="width:${rowHdrW}px">${colWidths.map((w, c) => `<col data-col-spec="${c}" style="width:${w}px">`).join('')}<col style="width:${colAddW}px"></colgroup>`;

  const {hiddenRows: tblHiddenRows} = this.computeSheetTableVisibility(sheet, evalCells);

  const rowsHtml = Array.from({length: rowCount}, (_, r) => {
   const isFrozenRow = frozenRows > 0 && r < frozenRows;
   const isFrozenEdge = isFrozenRow && r === frozenRows - 1;
   const rowH = rowHeights[r];
   const isTallRow = logicalRowHeights[r] > 36;
   const frozenTopPx = rowTop[r];
   const frozenTopStyle = isFrozenRow ? `top:${frozenTopPx}px;` : '';
   const rowHeightStyle = `height:${rowH}px;`;

   const cellsHtml = Array.from({length: colCount}, (_, c) => {
    const merge = findMergeAt(merges, c, r);
    if (merge && !isMergeOrigin(merge, c, r)) return '';
    const mc2 = merge ? merge.c2 : c;
    const mr2 = merge ? merge.r2 : r;
    const colspan = merge ? mc2 - merge.c1 + 1 : 1;
    const rowspan = merge ? mr2 - merge.r1 + 1 : 1;
    const cellHeightStyle = merge ? `height:${rowHeights.slice(merge.r1, Math.min(rowCount, merge.r2 + 1)).reduce((a, b) => a + b, 0)}px;` : rowHeightStyle;
    const k = cellKey(c, r);
    const cell = sheet.cells?.[k];
    const rec = evalCells[k];
    const colMeta = sheet.columns?.[String(c)] || {};
    const colType = colMeta.type || 'text';
    const isFrozenCol = frozenCols > 0 && c < frozenCols;
    const isFrozenColEdge = isFrozenCol && mc2 === frozenCols - 1;
    const frozenLeftStyle = isFrozenCol ? `left:${colLeft[c]}px;` : '';
    const isNum = !isFrozenRow && (['number', 'currency', 'percent'].includes(colType) || typeof rec?.numeric === 'number');
    const isCenter = !isFrozenRow && colType === 'checkbox';
    const isMultiLine = safeStr(rec?.display ?? cell?.raw ?? '').includes('\n');
    const inSel = this.getAllSelectionBounds().some(b => mc2 >= b.c1 && c <= b.c2 && mr2 >= b.r1 && r <= b.r2);
    const isActive = k === activeKey || (this.activeCell.col >= c && this.activeCell.col <= mc2 && this.activeCell.row >= r && this.activeCell.row <= mr2);
    const condStyle = !isFrozenRow ? resolveCellConditionalStyle(sheet, c, r, k, cell, rec, themeId) : null;
    const bgHex = cell?.bg ? resolveColorTone(cell.bg, themeId) : condStyle?.bgHex || '';
    const bgStyle = bgHex ? `background:${escHtml(bgHex)};color:${escHtml(pickReadableInk(bgHex))};` : '';
    const styleStr = `${cellHeightStyle}${frozenTopStyle}${frozenLeftStyle}${bgStyle}`;
    const rowBar = !isFrozenCol ? rowMaxAbs[r] : null;
    const useRowBar = Boolean(rowBar && c >= rowBar.c1 && c <= rowBar.c2 && typeof rec?.numeric === 'number');
    const databarAxis = useRowBar ? 'row' : 'col';
    const databarPct = useRowBar
     ? Math.max(4, Math.min(96, Math.round((Math.abs(rec.numeric) / rowBar.maxAbs) * 96)))
     : !isFrozenRow && colMaxAbs[c] && typeof rec?.numeric === 'number'
       ? Math.max(4, Math.min(96, Math.round((Math.abs(rec.numeric) / colMaxAbs[c]) * 96)))
       : 0;

    const tblHere = findTableAtCell(sheet, c, r);
    const tb = tblHere ? parseTableBounds(tblHere, sheet.name) : null;
    const isTblSelected = Boolean(tblHere && selectedTbl?.id === tblHere.id);
    const isTblHdr = Boolean(tb && r === tb.r1);
    const isTblTotal = Boolean(tb && tblHere.showTotalsRow && r === tb.r2 && tb.r2 > tb.r1);
    const isTblBanded = Boolean(tb && tblHere.bandedRows !== false && !isTblHdr && !isTblTotal && (r - tb.r1) % 2 === 0);
    const st = tblHere ? this.getTableFilterState(tblHere.id) : null;
    const colFilterActive = Boolean(isTblHdr && st?.colFilters?.[c] instanceof Set);
    const colSortActive = Boolean(isTblHdr && tblHere?.sortCol === c);
    const isPopOpenOnBtn = Boolean(isTblHdr && this.activeTableFilterPop?.tableId === tblHere.id && this.activeTableFilterPop?.col === c);

    const cls = [
     'a-cell',
     isFrozenRow ? 'is-frozen-row' : '',
     isFrozenEdge ? 'is-frozen-edge' : '',
     isFrozenCol ? 'is-frozen-col' : '',
     isFrozenColEdge ? 'is-frozen-col-edge' : '',
     tblHere ? 'is-tbl-cell' : '',
     isTblSelected ? 'is-tbl-selected' : '',
     isTblHdr ? 'is-tbl-hdr' : '',
     isTblBanded ? 'is-tbl-banded' : '',
     isTblTotal ? 'is-tbl-total' : '',
     tb && r === tb.r1 ? 'is-tbl-top' : '',
     tb && r === tb.r2 ? 'is-tbl-bottom' : '',
     tb && c === tb.c1 ? 'is-tbl-left' : '',
     tb && c === tb.c2 ? 'is-tbl-right' : '',
     isNum ? 'is-num' : '',
     isCenter ? 'is-center' : '',
     isMultiLine ? 'is-multiline' : '',
     merge ? 'is-merged' : '',
     cell?.bold || (!cell?.bg && condStyle?.bold) ? 'is-bold' : '',
     cell?.italic ? 'is-italic' : '',
     cell?.underline ? 'is-underline' : '',
     cell?.strike ? 'is-strike' : '',
     rec?.error ? 'is-error' : '',
     cell?.liveRef ? 'is-live' : '',
     cell?.liveRef && this._liveUpdatedKeys?.has(`${sheet.id}:${k}`) ? 'is-live-pulse' : '',
     inSel ? 'in-sel' : '',
     isActive ? 'is-active' : '',
     this.editingKey === k ? 'is-editing' : '',
     this.pendingPlacement ? 'is-place-target' : ''
    ]
     .filter(Boolean)
     .join(' ');

    const isBottomRightMerge = merge && c2 >= merge.c1 && c2 <= merge.c2 && r2 >= merge.r1 && r2 <= merge.r2 && c2 === merge.c2 && r2 === merge.r2;
    const fillHtml =
     (k === bottomRightKey || isBottomRightMerge) && !this.editingKey && !this.pendingPlacement
      ? '<div class="a-fill-handle" title="Dra för att fylla nedåt eller åt höger"></div>'
      : '';
    const diffEntry = scenarioDiff?.bySheet?.[sheet.id]?.[k] || null;
    const diffAttr = diffEntry && (diffEntry.direction === 'up' || diffEntry.direction === 'down') ? ` data-whatif-delta="${diffEntry.direction}"` : '';
    const gsRoleAttr = this.goalSeek ? (k === gsTargetKey ? ' data-gs-role="target"' : k === gsByKey ? ' data-gs-role="by"' : '') : '';
    const inChartHl = Boolean(
     hlChartBounds && c >= hlChartBounds.start.col && c <= hlChartBounds.end.col && r >= hlChartBounds.start.row && r <= hlChartBounds.end.row
    );
    const chartHlAttr = inChartHl ? ' data-chart-range-hl="true"' : '';
    const liveSrcLabel = cell?.liveRef
     ? [toolShortName(cell.liveRef.sourceTool) || cell.liveRef.sourceTool, cell.liveRef.sourceTitle].filter(Boolean).join(' · ')
     : '';
    const liveAttrs = cell?.liveRef
     ? ` data-live-source="${escHtml(liveSrcLabel || 'källa')}" title="⚡ Live-länkad från ${escHtml(liveSrcLabel || 'källa')} — uppdateras automatiskt"`
     : '';
    const diffBadgeHtml = diffEntry ? `<span class="a-whatif-badge">${escHtml(formatDiffBadge(diffEntry))}</span>` : '';
    const tblAttr = tblHere ? ` data-tbl-id="${escHtml(tblHere.id)}"` : '';
    const tblBtnHtml =
     isTblHdr && !this.editingKey
      ? `<button type="button" class="a-tbl-col-btn${colFilterActive || colSortActive ? ' on' : ''}${isPopOpenOnBtn ? ' is-pop-open' : ''}" data-tbl-filter="${escHtml(tblHere.id)}" data-tbl-col="${c}" title="Sortera & filtrera kolumn">${colFilterActive ? '▽' : colSortActive ? (tblHere.sortDir === 'desc' ? '↓' : '↑') : '▾'}</button>`
      : '';
    const inner = this.renderCellInner(sheet, c, r, k, evalCells, themeId, databarPct, condStyle, databarAxis);

    const mergeAttrs = merge
     ? `${colspan > 1 ? ` colspan="${colspan}"` : ''}${rowspan > 1 ? ` rowspan="${rowspan}"` : ''} data-merge-c2="${mc2}" data-merge-r2="${mr2}"`
     : '';

    return `<td class="${cls}" data-key="${escHtml(k)}" data-col="${c}" data-row="${r}"${mergeAttrs}${tblAttr}${diffAttr}${gsRoleAttr}${chartHlAttr}${liveAttrs}${styleStr ? ` style="${styleStr}"` : ''}>${inner}${tblBtnHtml}${diffBadgeHtml}${fillHtml}</td>`;
   }).join('');

   const rowHdrCls = ['a-row-hdr', this.isRowSelected(r) ? 'sel' : '', isFrozenRow ? 'is-frozen-row' : '', isFrozenEdge ? 'is-frozen-edge' : '']
    .filter(Boolean)
    .join(' ');
   const hiddenAttr = tblHiddenRows.has(r) ? ' data-tbl-hidden="true"' : '';
   const rowHdrStyle = `${rowHeightStyle}${frozenTopStyle}`;
   return `<tr class="a-row${isTallRow ? ' is-tall-row' : ''}" data-row="${r}"${hiddenAttr} style="${rowHeightStyle}"><th class="${rowHdrCls}" data-row-hdr="${r}" style="${rowHdrStyle}" title="Klicka för att markera rad · Högerklicka för meny"><span>${r + 1}</span><button type="button" class="a-hdr-plus a-row-plus" data-insert-row-at="${r + 1}" title="Infoga rad under rad ${r + 1}">+</button><span class="a-row-resize" data-row-resize="${r}" title="Dra för att ändra radhöjd · Dubbelklicka för autoanpassa"></span></th>${cellsHtml}<td class="a-edge-spacer"></td></tr>`;
  }).join('');

  const sheetTabsHtml = (this.doc.sheetOrder || [])
   .map(sid => {
    const s = this.doc.sheets[sid];
    if (!s) return '';
    const isActive = sid === sheet?.id;
    const isRenaming = this.editingSheetTabId === sid;
    if (isRenaming) {
     return `<div class="a-tab is-renaming${isActive ? ' on' : ''}" data-sheet-tab="${escHtml(sid)}"><input type="text" class="a-tab-rename-input" data-sheet-rename="${escHtml(sid)}" value="${escHtml(s.name)}" aria-label="Döp om blad ${escHtml(s.name)}"></div>`;
    }
    return `<button type="button" class="a-tab${isActive ? ' on' : ''}" data-sheet-tab="${escHtml(sid)}" title="Klicka för att byta · Dubbelklicka för att döpa om · Högerklicka för meny"><span>${escHtml(s.name)}</span>${
     this.doc.sheetOrder.length > 1 ? `<span class="a-tab-close" data-close-sheet="${escHtml(sid)}" title="Ta bort blad">×</span>` : ''
    }</button>`;
   })
   .join('');

  const isFormulaActive = Boolean(activeCellData?.raw?.startsWith('='));
  const xrayActive = Boolean(this.xrayPinned || this.xrayAltHeld);
  const showManualBy = Boolean(this.goalSeek && (this.goalSeek.customByMode || !this.goalSeek.candidates?.length));
  const goalSeekHtml = this.goalSeek
   ? `<div class="a-goalseek-bar">
    <strong>🎯 Målsök</strong>
    <span>För <strong>${escHtml(this.goalSeek.label)}</strong> (${escHtml(this.goalSeek.targetKey)}${this.goalSeek.currentDisplay ? `, nu ${escHtml(this.goalSeek.currentDisplay)}` : ''})</span>
    <label style="display:inline-flex;align-items:center;gap:4px">Vill nå: <input type="text" class="a-gs-input" data-gs-target value="${escHtml(this.goalSeek.targetValueInput)}" placeholder="${this.goalSeek.targetColType === 'percent' ? 't.ex. 25%' : 'Målvärde…'}" aria-label="Målvärde"></label>
    <label style="display:inline-flex;align-items:center;gap:4px">Genom att ändra:
     ${
      this.goalSeek.candidates?.length
       ? `<select class="a-gs-select" data-gs-by-pick aria-label="Föreslagna celler">${this.goalSeek.candidates
          .map(c => `<option value="${escHtml(c.key)}"${!showManualBy && c.key === this.goalSeek.byKey ? ' selected' : ''}>${escHtml(c.label)}</option>`)
          .join('')}<option value="__custom"${showManualBy ? ' selected' : ''}>Annan cell…</option></select>`
       : ''
     }
     ${showManualBy ? `<input type="text" class="a-gs-input sm" data-gs-by value="${escHtml(this.goalSeek.byKey)}" placeholder="B4" aria-label="Justeringscell">` : ''}
    </label>
    <span class="a-gs-preview${this.goalSeek.result && !this.goalSeek.result.ok ? ' err' : ''}" data-gs-preview>${escHtml(this.goalSeekPreviewText())}</span>
    <button type="button" class="a-btn primary" data-gs-commit ${this.goalSeek.result?.ok ? '' : 'disabled'}>Applicera</button>
    <button type="button" class="a-btn" data-gs-cancel>Avbryt</button>
   </div>`
   : '';

  const whatIfHtml = this.whatIf
   ? `<div class="a-whatif-bar">
    <strong>🎚 Vad händer om · ${escHtml(this.whatIf.label)} (${escHtml(this.whatIf.key)})</strong>
    <input type="range" class="a-whatif-range" data-whatif-range min="${this.whatIf.min}" max="${this.whatIf.max}" step="${this.whatIf.step}" value="${this.whatIf.currentNum}">
    <strong data-whatif-val>${escHtml(String(this.whatIf.currentNum))}</strong>
    <button type="button" class="a-fx-chip" data-whatif-pct="-20">-20%</button>
    <button type="button" class="a-fx-chip" data-whatif-pct="-10">-10%</button>
    <button type="button" class="a-fx-chip" data-whatif-pct="10">+10%</button>
    <button type="button" class="a-fx-chip" data-whatif-pct="20">+20%</button>
    <button type="button" class="a-fx-chip" data-whatif-pct="50">+50%</button>
    <button type="button" class="a-btn primary" data-whatif-commit>Behåll</button>
    <button type="button" class="a-btn" data-whatif-cancel>Återställ</button>
   </div>`
   : '';

  const placementHtml = this.pendingPlacement
   ? `<div class="a-place-banner">
    <span>🎯 Klicka på valfri cell på arket för att placera <code>${escHtml(this.pendingPlacement.formula)}</code> (${escHtml(this.pendingPlacement.display || '')})</span>
    <button type="button" class="a-btn" data-cancel-place>Avbryt (Esc)</button>
   </div>`
   : '';

  this.shell.innerHTML = `
   ${renderThemeBackdrop(themeId)}
   ${wmMarkup ? `<div class="suite-watermark">${wmMarkup}</div>` : ''}
   <header class="a-topbar">
    <div class="a-group">
     <span class="a-brand">${escHtml(toolFullName('ark'))}</span>
     <input type="text" class="a-title" data-rev-skip="1" value="${escHtml(this.doc.title)}" aria-label="Arbetsbokens namn">
     <button type="button" class="a-btn" data-action="undo" ${this.history?.canUndo() ? '' : 'disabled'} title="Ångra (Ctrl+Z)">↶</button>
     <button type="button" class="a-btn" data-action="redo" ${this.history?.canRedo() ? '' : 'disabled'} title="Gör om (Ctrl+Y)">↷</button>
     <span class="a-sep"></span>
     <button type="button" class="a-btn${activeCellData?.bold ? ' on' : ''}" data-action="bold" title="Fetstil (Ctrl+B)"><strong>B</strong></button>
     <button type="button" class="a-btn${this.colorPopOpen ? ' on' : ''}" data-action="color-pop" title="Cellfärg & regelbaserad färgsättning">🎨${ruleCount ? '<span class="a-dot-badge"></span>' : ''}</button>
     <select class="a-select" data-col-type aria-label="Kolumntyp" title="Kolumntyp för vald kolumn">
      ${ARK_COLUMN_TYPES.map(t => `<option value="${t}"${activeColType === t ? ' selected' : ''}>${escHtml(COL_TYPE_LABELS[t] || t)}</option>`).join('')}
     </select>
     <button type="button" class="a-btn${activeColDatabar ? ' on' : ''}" data-action="databar" title="Visa/dölj datastaplar i aktiv kolumn">📊 Staplar</button>
     <button type="button" class="a-btn${activeCellData?.kpi ? ' on' : ''}" data-action="kpi" title="Markera cell som KPI för Magic Finder & rapporter">★ KPI</button>
     <button type="button" class="a-btn${isSortActive || this.sortPopOpen ? ' on' : ''}" data-action="sort-pop" title="Sortera rader eller kolumner (A–Ö, Ö–A eller återgå till normal)">${escHtml(sortBtnLabel)}</button>
     <button type="button" class="a-btn" data-action="insert-row" title="Infoga rad">+ Rad</button>
     <button type="button" class="a-btn" data-action="insert-col" title="Infoga kolumn">+ Kol</button>
     <button type="button" class="a-btn${frozenRows > 0 || frozenCols > 0 || this.freezePopOpen ? ' on' : ''}" data-action="freeze-pop" title="Frys rader &amp; kolumner (eller dra i hörnets fryslist)">${LOCK_SVG}<span>${frozenRows > 0 || frozenCols > 0 ? `${frozenRows || 0}${frozenCols > 0 ? `×${frozenCols}` : ''}` : 'Lås'}</span></button>
     <button type="button" class="a-btn${selectedTbl ? ' on' : ''}" data-action="create-table" title="${selectedTbl ? `Markerad tabell: ${escHtml(selectedTbl.name)}` : 'Skapa sök- och sorteringsbar tabell av markeringen'}">⊞ Tabell</button>
     <button type="button" class="a-btn${this.selectionHasMerge(sheet) ? ' on' : ''}" data-action="merge-cells" title="${this.selectionHasMerge(sheet) ? 'Dela upp sammanslagna celler' : 'Slå ihop markerade celler'}">${this.selectionHasMerge(sheet) ? '⊟ Dela upp' : '⊟ Slå ihop'}</button>
     <button type="button" class="a-btn" data-action="create-chart" title="Skapa diagram i ett klick av markeringen">📈 Diagram</button>
    </div>
    <div class="a-group">
     ${this.isDemoAnonymized() ? `<span class="a-stat-btn a-pattern-pill" title="Icke-destruktivt anonymt demoläge aktivt — riktiga data är orörda">🎭 Anonymt demoläge</span>` : ''}
     ${hasRandomFormulas ? `<button type="button" class="a-btn" data-action="reroll-seed" title="Slumpa om alla slumptal (=SLUMP, =VAL, =EXEMPEL) · Ctrl+Z ångrar">🎲 Slumpa om</button>` : ''}
     <button type="button" class="a-btn primary" data-action="finder" title="Infoga data, mallar eller block">✦ Infoga</button>
     <button type="button" class="a-btn${this.sendPopOpen ? ' on' : ''}" data-action="send-pop" title="Skicka markerat område eller KPI till Deck, Board eller Notes">Skicka till ▾</button>
     <button type="button" class="a-btn" data-action="search" title="Sök & filtrera (Ctrl+F)">⌕</button>
     <div class="a-theme-wrap">
      <button type="button" class="a-btn${this.themePopOpen ? ' on' : ''}" data-action="theme-pop" title="Byt tema">🎨 Tema</button>
     </div>
     <button type="button" class="a-btn" data-action="qr" title="Dela via QR & länk">QR</button>
     <button type="button" class="a-btn" data-action="report" title="Rapport & Export (CSV, TSV, Markdown, HTML)">📄 Export</button>
     <button type="button" class="a-btn" data-action="save" data-save-state="${escHtml(this.saveState)}" title="${escHtml(saveUi.title)}"><span>${escHtml(saveUi.label)}</span></button>
    </div>
   </header>

   <div class="a-fxbar${this.fxExpanded ? ' is-expanded' : ''}">
    <span class="a-addr">${escHtml(this.selectionRangeRef())}</span>
    <button type="button" class="a-fx-badge${xrayActive ? ' on' : ''}" data-action="toggle-xray" aria-pressed="${xrayActive ? 'true' : 'false'}" title="Formel-röntgen — visa spårpilar (eller håll ned Alt)">fx</button>
    ${
     this.fxExpanded
      ? `<textarea class="a-fx-input is-expanded" rows="3" placeholder="Skriv värde eller =formel (t.ex. =SUMMA(…))…" aria-label="Formelfält">${escHtml(activeCellData?.raw ?? '')}</textarea>`
      : `<input type="text" class="a-fx-input" value="${escHtml(activeCellData?.raw ?? '')}" placeholder="Skriv värde eller =formel (t.ex. =SUMMA(…))…" aria-label="Formelfält">`
    }
    <button type="button" class="a-btn a-fx-expand-btn${this.fxExpanded ? ' on' : ''}" data-action="toggle-fx-expand" title="${this.fxExpanded ? 'Förminska formelfältet' : 'Förstora formelfältet för längre text/formler'}" aria-label="Förstora formelfältet">${this.fxExpanded ? '▴' : '▾'}</button>
    <span class="a-fx-preview" data-fx-preview hidden></span>
    ${
     activeCellData?.liveRef
      ? `<div class="a-live-bar-pill" title="⚡ Live-länkad cell — uppdateras automatiskt från källan">
       <span>⚡ Live från <strong>${escHtml(
        [toolShortName(activeCellData.liveRef.sourceTool) || activeCellData.liveRef.sourceTool, activeCellData.liveRef.sourceTitle]
         .filter(Boolean)
         .join(' · ') || 'Källa'
       )}</strong></span>
       <button type="button" class="a-live-bar-btn" data-action="live-jump" data-key="${escHtml(activeKey)}">Öppna källa</button>
       <button type="button" class="a-live-bar-btn is-unlink" data-action="live-unlink" data-key="${escHtml(activeKey)}" title="Gör cellen statisk">Koppla loss</button>
      </div>`
      : ''
    }
    <div class="a-qcalc-wrap">
     <div class="a-fx-quick">
      <button type="button" class="a-fx-chip" data-quick-fn="SUMMA" title="Beräkna och placera SUMMA för markerade rader/celler">Σ Summa</button>
      <button type="button" class="a-fx-chip" data-quick-fn="MEDEL" title="Beräkna och placera MEDEL för markerade rader/celler">Medel</button>
      <button type="button" class="a-fx-chip" data-quick-fn="ANTAL" title="Beräkna och placera ANTAL för markerade rader/celler">Antal</button>
      <button type="button" class="a-fx-chip" data-quick-fn="MIN" title="Beräkna och placera MIN">Min</button>
      <button type="button" class="a-fx-chip" data-quick-fn="MAX" title="Beräkna och placera MAX">Max</button>
      <button type="button" class="a-fx-chip" data-sim-or-seek ${isFormulaActive ? 'data-action="goalseek" title="Målsök (Goal Seek): räkna baklänges till önskat resultat"' : `data-action="whatif" ${canSimulateActive ? '' : 'disabled'} title="Live Vad-händer-om-reglage på valt invärde"`}>${isFormulaActive ? '🎯 Målsök' : '🎚 Simulera'}</button>
      <div class="a-sc-wrap">
       <button type="button" class="a-fx-chip${Object.keys(this.doc.scenarios || {}).length || this.showScenarioDiff ? ' on' : ''}" data-action="scenario-pop" title="Scenario-snapshots (Bas/Optimistisk/Kris), live Δ-diff & reglage">◈ ${escHtml(this.doc.activeScenarioId && this.doc.scenarios?.[this.doc.activeScenarioId]?.name ? this.doc.scenarios[this.doc.activeScenarioId].name : 'Scenarier')}${this.showScenarioDiff ? ' · Δ' : ''}</button>
      </div>
     </div>
     ${this.renderQuickCalcPopoverHtml(sheet, evalCells)}
    </div>
    <div class="a-ac-host" data-ac-host></div>
   </div>

   ${this.renderWidgetsStripHtml()}
   ${placementHtml}
   <div class="a-table-bar-slot" data-table-bar-slot></div>
   ${this.renderChartsDockHtml(sheet, themeId)}

   <div class="a-grid-wrap">
    <div class="a-freeze-handle-row" data-freeze-drag="row" style="top:${rowTop[Math.min(frozenRows, rowCount)] - 3}px" title="Dra nedåt/uppåt för att frysa rader (${frozenRows} frysta)"></div>
    <div class="a-freeze-handle-col" data-freeze-drag="col" style="left:${colLeft[Math.min(frozenCols, colCount)] - 3}px" title="Dra åt höger/vänster för att frysa kolumner (${frozenCols} frysta)"></div>
    <svg class="a-xray-svg" aria-hidden="true"></svg>
    <svg class="a-impulse-svg" aria-hidden="true"></svg>
    <table class="a-table" role="grid" aria-label="${escHtml(sheet?.name || 'Kalkylblad')}" style="width:${tableWidthPx}px;--a-col-hdr-h:${colHdrH}px;--a-row-hdr-w:${rowHdrW}px;--a-table-font:${tableFontPx}px">
     ${colGroupHtml}
     <thead>
      <tr>
       <th class="a-corner" data-select-all title="Markera allt">◢</th>
       ${colHeadersHtml}
       <th class="a-col-add"><button type="button" class="a-col-add-btn" data-append-col title="Lägg till kolumn">+</button></th>
      </tr>
     </thead>
     <tbody>
      ${rowsHtml}
      <tr class="a-row-add"><td colspan="${colCount + 2}"><div class="a-add-strip"><button type="button" class="a-add-strip-btn" data-append-row>+ Lägg till rad</button><button type="button" class="a-add-strip-btn" data-append-rows="5">+ 5 rader</button></div></td></tr>
     </tbody>
    </table>
    <div class="a-overlay-charts" data-overlay-charts>${this.renderOverlayChartsHtml(sheet, themeId, colLeft, rowTop, scale)}</div>
   </div>

   ${whatIfHtml}${goalSeekHtml}

   <footer class="a-footer">
    <div class="a-tabs">
     ${sheetTabsHtml}
     <button type="button" class="a-btn" data-action="add-sheet" style="height:26px;padding:2px 8px" title="Nytt blad">+ Blad</button>
    </div>
    <div class="a-footer-right">
     <div class="a-stats" data-ark-stats>
      ${this.renderStatsHtml()}
     </div>
     <div class="a-zoom-ctrl" role="group" aria-label="Storlek på rutor och rutnät">
      <button type="button" class="a-zoom-btn" data-grid-zoom="out" ${scale <= 0.85 ? 'disabled' : ''} title="Förminska rutor">−</button>
      <button type="button" class="a-zoom-val" data-grid-zoom="reset" title="Återställ till 100%">${Math.round(scale * 100)}%</button>
      <button type="button" class="a-zoom-btn" data-grid-zoom="in" ${scale >= 1.5 ? 'disabled' : ''} title="Förstora rutor">+</button>
     </div>
    </div>
   </footer>

   ${this.renderActivePopoversHtml(sheet, themeId, palette)}
   ${this.renderModal()}
   ${
    this.toastMsg
     ? `<div class="a-toast"><span>${escHtml(this.toastMsg)}</span>${this.toastAction ? `<button type="button" class="a-toast-btn" data-toast-act="${escHtml(this.toastAction.act)}">${escHtml(this.toastAction.label)}</button>` : ''}</div>`
     : ''
   }
  `;

  if (savedScroll) {
   const nextWrap = this.shell.querySelector('.a-grid-wrap');
   if (nextWrap) {
    nextWrap.scrollLeft = savedScroll.left;
    nextWrap.scrollTop = savedScroll.top;
   }
  }

  this._renderedTableBarId = undefined;
  this.syncTableSelectionUi(true);
  this._lastDocSig = this.doc ? JSON.stringify(this.doc) : '';
  this.positionFixedPopovers();
  this.bindEvents();
  this._liveTicker?.refresh?.();
  this.renderRemoteCursors();
  this.renderXrayOverlay();
  if (this._activeImpulses) this.renderImpulseOverlay();
  if (this._searchCtrl?.isActive()) this.applySearchState();
 }

 renderModal() {
  if (!this.modalKind) return '';
  if (this.modalKind === 'send-target') {
   const rangeRef = this.selectionRangeRef();
   return `<div class="a-modal-backdrop" data-close-modal>
    <div class="a-modal" data-stop-modal>
     <div style="display:flex;justify-content:space-between;align-items:center">
      <h3 style="margin:0">Skicka ${escHtml(rangeRef)} till Concept-verktyg</h3>
      <button type="button" class="a-btn" data-close-modal>Stäng</button>
     </div>
     <p style="margin:0;color:var(--muted);font-size:13px">Välj mottagare i arbetsytan. En enskild cell skickas som värde/KPI, ett område som tabell — med stöd för live-synk.</p>
     <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:8px">
      <button type="button" class="a-btn primary" style="justify-content:center;height:40px" data-send-to="notes" data-send-mode="live">⚡ Live-länk till Notes</button>
      <button type="button" class="a-btn" style="justify-content:center;height:40px" data-send-to="notes">Concept | Notes…</button>
      <button type="button" class="a-btn" style="justify-content:center;height:40px" data-send-to="deck">Concept | Deck</button>
      <button type="button" class="a-btn" style="justify-content:center;height:40px" data-send-to="whiteboard">Concept | Board</button>
     </div>
    </div>
   </div>`;
  }
  if (this.modalKind === 'named-range') {
   const rng = this._pendingNamedRange || this.selectionRangeRef();
   return `<div class="a-modal-backdrop" data-close-modal>
    <div class="a-modal" data-stop-modal>
     <div style="display:flex;justify-content:space-between;align-items:center">
      <h3 style="margin:0">Namnge område (${escHtml(rng)})</h3>
      <button type="button" class="a-btn" data-close-modal>Stäng</button>
     </div>
     <div style="display:grid;gap:8px">
      <input id="a-nr-name" type="text" class="a-fx-input" placeholder="T.ex. Q4_Intakter eller KPI_Marginal" style="width:100%">
      <select id="a-nr-kind" class="a-select" style="width:100%">
       <option value="range">Tabellområde (visas i Magic Finder &amp; @-väljare)</option>
       <option value="kpi">KPI-nyckeltal</option>
      </select>
      <select id="a-nr-vis" class="a-select" style="width:100%">
       <option value="org">🏢 Intern (Org — blockeras alltid för QR-gäster)</option>
       <option value="public-approved">🌐 Publikt godkänd</option>
      </select>
      <button type="button" class="a-btn primary" data-save-nr style="justify-content:center">Spara område</button>
     </div>
    </div>
   </div>`;
  }
  if (this.modalKind === 'anonymize') {
   const sh = this.activeSheet();
   const prev = previewSheetAnonymization(this.doc, sh?.id);
   const rowsHtml = prev.sampleChanges
    .map(
     ch =>
      `<tr><td><strong>${escHtml(ch.key)}</strong> · ${escHtml(ch.colTitle)}</td><td>${escHtml(ch.before)}</td><td>→</td><td><strong>${escHtml(ch.after)}</strong></td></tr>`
    )
    .join('');
   return `<div class="a-modal-backdrop" data-close-modal>
    <div class="a-modal" data-stop-modal>
     <div style="display:flex;justify-content:space-between;align-items:center">
      <h3 style="margin:0">🎭 Anonymisera blad · ${escHtml(sh?.name || 'Blad')}</h3>
      <button type="button" class="a-btn" data-close-modal>Stäng</button>
     </div>
     <div style="font-size:12px;color:var(--muted)">${prev.totalChanges} celler pseudonymiseras konsekvent · ${prev.formulaCount} formler bevaras och räknas om automatiskt.</div>
     <div style="max-height:220px;overflow:auto;border:1px solid var(--border);border-radius:6px;padding:6px">
      <table style="width:100%;font-size:12px;border-collapse:collapse">${rowsHtml || '<tr><td>Inga känsliga celler hittades i detta blad.</td></tr>'}</table>
     </div>
     <div style="display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap">
      <button type="button" class="a-btn" data-anon-run="copy">📄 Spara anonym kopia (nytt blad)</button>
      <button type="button" class="a-btn primary" data-anon-run="in-place" ${prev.totalChanges ? '' : 'disabled'}>🎭 Anonymisera blad (Ctrl+Z)</button>
     </div>
    </div>
   </div>`;
  }
  if (this.modalKind === 'cell-history') {
   const sh = this.activeSheet();
   const key = this.cellHistoryKey || cellKey(this.activeCell.col, this.activeCell.row);
   const rawHist = sh && Array.isArray(sh.cellHistory?.[key]) ? sh.cellHistory[key] : [];
   const curRaw = safeStr(sh?.cells?.[key]?.raw);
   const itemsHtml = rawHist
    .map((entry, idx) => ({entry, idx}))
    .reverse()
    .map(({entry, idx}) => {
     const timeStr = entry?.at ? new Date(entry.at).toLocaleString('sv-SE', {dateStyle: 'short', timeStyle: 'short'}) : '';
     const byStr = safeStr(entry?.by).trim() || 'Användare';
     const fromStr = safeStr(entry?.from);
     const toStr = safeStr(entry?.to);
     return `<div class="a-hist-item">
      <div class="a-hist-meta"><strong>${escHtml(byStr)}</strong><span>${escHtml(timeStr)}</span></div>
      <div class="a-hist-diff">
       <span class="a-hist-from">${fromStr !== '' ? escHtml(fromStr) : '(tom)'}</span>
       <span>→</span>
       <span class="a-hist-to">${toStr !== '' ? escHtml(toStr) : '(tom)'}</span>
      </div>
      <div class="a-hist-actions">
       <button type="button" class="a-btn" data-restore-cell-hist="${idx}" data-restore-side="from">Återställ till före</button>
       <button type="button" class="a-btn" data-restore-cell-hist="${idx}" data-restore-side="to">Använd detta värde</button>
      </div>
     </div>`;
    })
    .join('');
   return `<div class="a-modal-backdrop" data-close-modal>
    <div class="a-modal a-cell-hist-modal" data-stop-modal>
     <div style="display:flex;justify-content:space-between;align-items:center">
      <h3 style="margin:0">🕒 Cellhistorik · ${escHtml(sh?.name || 'Blad')}!${escHtml(key)}</h3>
      <button type="button" class="a-btn" data-close-modal>Stäng</button>
     </div>
     <div style="font-size:12px;color:var(--muted)">Nuvarande värde: <strong>${curRaw !== '' ? escHtml(curRaw) : '(tom)'}</strong> · ${rawHist.length} ändringar loggade</div>
     <div class="a-hist-list">${itemsHtml || '<div class="a-hist-empty">Inga tidigare ändringar har registrerats för den här cellen ännu.</div>'}</div>
    </div>
   </div>`;
  }
  if (this.modalKind === 'report') {
   const kpis = extractArkKpis(this.doc);
   const content =
    this.reportTab === 'csv'
     ? arkToCsv(this.doc)
     : this.reportTab === 'tsv'
       ? arkToTsv(this.doc)
       : this.reportTab === 'md'
         ? arkToMarkdown(this.doc)
         : arkToHtml(this.doc);
   return `<div class="a-modal-backdrop" data-close-modal>
    <div class="a-modal" data-stop-modal>
     <div style="display:flex;justify-content:space-between;align-items:center">
      <h3 style="margin:0">Rapport & Export · ${escHtml(this.doc.title)}</h3>
      <button type="button" class="a-btn" data-close-modal>Stäng</button>
     </div>
     <div style="font-size:12px;color:var(--muted)">${this.doc.sheetOrder.length} blad · ${kpis.length} KPI-mått · CSV skyddas automatiskt mot Excel-formelinjektion.</div>
     <div style="display:flex;gap:6px;flex-wrap:wrap">
      <button type="button" class="a-btn${this.reportTab === 'html' ? ' on' : ''}" data-rep-tab="html">HTML</button>
      <button type="button" class="a-btn${this.reportTab === 'md' ? ' on' : ''}" data-rep-tab="md">Markdown</button>
      <button type="button" class="a-btn${this.reportTab === 'csv' ? ' on' : ''}" data-rep-tab="csv">CSV</button>
      <button type="button" class="a-btn${this.reportTab === 'tsv' ? ' on' : ''}" data-rep-tab="tsv">TSV</button>
     </div>
     <textarea readonly style="width:100%;height:220px;font-family:monospace;font-size:12px;padding:8px;border-radius:8px;border:1px solid var(--border);background:var(--bg);color:var(--text)">${escHtml(content)}</textarea>
     <div style="display:flex;justify-content:flex-end;gap:8px">
      <button type="button" class="a-btn" data-copy-export>Kopiera</button>
      <button type="button" class="a-btn primary" data-download-export>Ladda ner fil</button>
     </div>
    </div>
   </div>`;
  }
  return '';
 }

 handleShellPointerDown(e) {
  markActiveClipboardTool(this);
  if (!this.doc) return;
  const target = e.target;
  if (
   target?.closest?.(
    '[data-color-pop], [data-theme-pop], [data-send-pop], [data-freeze-pop], [data-sort-pop], [data-tbl-filter-pop], [data-tbl-filter], .a-scenario-pop, .a-qcalc-pop, .a-topbar, .a-fxbar, .a-table-bar'
   )
  ) {
   if (this.editingKey && target?.closest?.('.a-topbar button, .a-fxbar button')) {
    this._suppressEditorBlurCommit = true;
    this.commitInlineEdit(false);
    this._suppressEditorBlurCommit = false;
   }
   return;
  }
  if (
   this.colorPopOpen ||
   this.themePopOpen ||
   this.sendPopOpen ||
   this.freezePopOpen ||
   this.sortPopOpen ||
   this.scenarioPopOpen ||
   this.activeTableFilterPop
  ) {
   this.closeAllPopovers();
   this.render();
  }
 }

 bindEvents() {
  const s = this.shell;
  if (!s) return;
  const sheet = this.activeSheet();
  const evalCells = this.evaluatedSheet(sheet?.id).cells || {};

  const titleInp = s.querySelector('.a-title');
  titleInp?.addEventListener('change', () => {
   this.sendOp({type: 'ark:setTitle', title: titleInp.value});
  });
  titleInp?.addEventListener('keydown', e => {
   if (e.key === 'Enter') {
    e.preventDefault();
    titleInp.blur();
   } else if (e.key === 'Escape') {
    e.preventDefault();
    titleInp.value = this.doc?.title || '';
    titleInp.blur();
    this.shell?.focus({preventScroll: true});
   }
   e.stopPropagation();
  });

  const fxInp = s.querySelector('.a-fx-input');
  fxInp?.addEventListener('focus', () => this.updateFormulaAssist(fxInp, 'fx'));
  fxInp?.addEventListener('input', () => {
   this._pointingRef = null;
   this._arrowPick = null;
   this.updateFormulaAssist(fxInp, 'fx');
  });
  fxInp?.addEventListener('blur', () => {
   setTimeout(() => {
    if (!this.isDraggingPointRef && this.root.activeElement !== fxInp) {
     this._arrowPick = null;
     if (this.acState?.target === 'fx') {
      this.acState = null;
      this.renderAutocompletePopup(null);
     }
     if (!this.editingKey) this.applyFormulaRefHighlights('');
    }
   }, 140);
  });
  fxInp?.addEventListener('keydown', e => {
   if (e.defaultPrevented) return;
   this.recordArrowKeyDown(e.key);
   e.stopPropagation();
   const isArrow = e.key === 'ArrowUp' || e.key === 'ArrowDown' || e.key === 'ArrowLeft' || e.key === 'ArrowRight';
   if (
    isArrow &&
    this.acState?.mode !== 'slash' &&
    this.acState?.mode !== 'slash-arg' &&
    canArrowPickFormulaRef(fxInp.value, fxInp.selectionStart ?? fxInp.value.length, Boolean(this._arrowPick && this._arrowPick.inputEl === fxInp))
   ) {
    e.preventDefault();
    const dx = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
    const dy = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0;
    this.stepFormulaArrowPick(fxInp, 'fx', dx, dy, e.shiftKey);
    return;
   }
   if (this.smartEqState && this.smartEqState.target === 'fx' && String(fxInp.value || '').trim() === '=') {
    if (e.key === 'Tab') {
     e.preventDefault();
     this.cycleSmartEqFn(e.shiftKey ? -1 : 1);
     return;
    }
    if (e.key === 'Enter' && !this.getHeldArrowMoveDir()) {
     e.preventDefault();
     this.commitSmartEqSuggestion();
     return;
    }
    if (e.key === 'Escape') {
     e.preventDefault();
     this.smartEqState = null;
     this.renderAutocompletePopup(null);
     return;
    }
   }
   if (e.key === 'F4' && String(fxInp.value || '').startsWith('=')) {
    e.preventDefault();
    const res = cycleRefLockAtCursor(fxInp.value, fxInp.selectionStart ?? fxInp.value.length);
    if (res.value !== fxInp.value) {
     fxInp.value = res.value;
     fxInp.setSelectionRange?.(res.cursorStart, res.cursorEnd);
     this.updateFormulaAssist(fxInp, 'fx');
    }
    return;
   }
   if (this.acState?.items?.length && this.acState.target === 'fx' && !this._arrowPick) {
    if (e.key === 'ArrowDown') {
     e.preventDefault();
     this.acState.userNavigated = true;
     this.acState.index = (this.acState.index + 1) % this.acState.items.length;
     this.renderAutocompletePopup(fxInp);
     return;
    }
    if (e.key === 'ArrowUp') {
     e.preventDefault();
     this.acState.userNavigated = true;
     this.acState.index = (this.acState.index - 1 + this.acState.items.length) % this.acState.items.length;
     this.renderAutocompletePopup(fxInp);
     return;
    }
    if (e.key === 'Tab' || e.key === 'Enter') {
     e.preventDefault();
     this.acceptAutocompleteItem(fxInp, null, {key: e.key});
     return;
    }
    if (e.key === 'Escape') {
     e.preventDefault();
     this.acState = null;
     this.renderAutocompletePopup(null);
     return;
    }
   }
   if (e.key === 'Enter' && (e.shiftKey || e.altKey)) {
    if (fxInp.tagName !== 'TEXTAREA') {
     e.preventDefault();
     const start = fxInp.selectionStart ?? fxInp.value.length;
     const end = fxInp.selectionEnd ?? fxInp.value.length;
     const nextVal = `${fxInp.value.slice(0, start)}\n${fxInp.value.slice(end)}`;
     this.fxExpanded = true;
     this.render();
     requestAnimationFrame(() => {
      const nextFx = this.shell?.querySelector('.a-fx-input');
      if (nextFx) {
       nextFx.value = nextVal;
       nextFx.focus?.({preventScroll: true});
       nextFx.setSelectionRange?.(start + 1, start + 1);
      }
     });
    }
    return;
   }
   if (e.key === 'Enter') {
    e.preventDefault();
    const moveDir = this.getHeldArrowMoveDir() || {dx: 0, dy: e.shiftKey ? -1 : 1};
    this.acState = null;
    this.smartEqState = null;
    this._pointingRef = null;
    this._arrowPick = null;
    this.renderAutocompletePopup(null);
    this.applyFormulaRefHighlights('');
    if (sheet) {
     const k = cellKey(this.activeCell.col, this.activeCell.row);
     const prevCell = sheet.cells?.[k];
     const hadLiveRef = Boolean(prevCell?.liveRef && fxInp.value !== (prevCell?.raw ?? ''));
     this.sendOp({type: 'cell:set', sheetId: sheet.id, key: k, raw: fxInp.value, ...(hadLiveRef ? {liveRef: null} : {})});
     if (hadLiveRef) this.showToast(`Manuell ändring — live-länk bortkopplad för ${k}`);
     this.setSelection(this.activeCell.col + moveDir.dx, this.activeCell.row + moveDir.dy, false);
    }
    this.shell?.focus({preventScroll: true});
   } else if (e.key === 'Escape') {
    e.preventDefault();
    this.acState = null;
    this.smartEqState = null;
    this._pointingRef = null;
    this._arrowPick = null;
    this.renderAutocompletePopup(null);
    this.applyFormulaRefHighlights('');
    const k = cellKey(this.activeCell.col, this.activeCell.row);
    fxInp.value = sheet?.cells?.[k]?.raw ?? '';
    this.shell?.focus({preventScroll: true});
   }
  });

  s.querySelector('[data-action="toggle-fx-expand"]')?.addEventListener('click', e => {
   e.stopPropagation();
   this.fxExpanded = !this.fxExpanded;
   this.render();
   if (this.fxExpanded) {
    requestAnimationFrame(() => this.shell?.querySelector('.a-fx-input')?.focus?.({preventScroll: true}));
   }
  });

  s.querySelectorAll('[data-quick-fn]').forEach(btn => {
   btn.addEventListener('click', e => {
    e.stopPropagation();
    this.openQuickCalc(btn.dataset.quickFn);
   });
  });

  this._detachRefPicker?.();
  this._detachRefPicker = null;
  if (fxInp) {
   this._detachRefPicker = attachRefPicker(fxInp, {
    server: this.server,
    shadowRoot: this.root,
    getHeaders: () => {
     const h = {};
     const tkt = this.getAttribute('ticket') || '';
     const adm = this.getAttribute('admin-key') || localStorage.getItem(`emergens.board.admin.${this.roomId}`) || '';
     if (tkt) h.authorization = `Bearer ${tkt}`;
     if (adm) h['x-admin-key'] = adm;
     return h;
    }
   });
  }

  s.querySelector('[data-ark-stats]')?.addEventListener('click', e => {
   if (e.target.closest?.('[data-open-about]')) {
    openDocAboutModal(this.root, {
     tool: 'ark',
     doc: this.doc,
     roomId: this.roomId,
     saveState: this.saveState,
     lastSavedAt: this.lastSavedAt,
     shareUrl: this.getAttribute('share-url') || '',
     onOpenRevisions: () => s.querySelector('[data-open-revisions]')?.click?.()
    });
    return;
   }
   if (e.target.closest?.('[data-open-revisions]')) {
    openDocRevisionsModal(this.root, {
     tool: 'ark',
     doc: this.doc,
     roomId: this.roomId,
     history: this.history,
     lastSavedAt: this.lastSavedAt,
     onUndoSteps: async steps => {
      for (let i = 0; i < steps; i++) await this.undo();
     },
     onRedoSteps: async steps => {
      for (let i = 0; i < steps; i++) await this.redo();
     }
    });
    return;
   }
   const patBtn = e.target.closest?.('[data-apply-pattern]');
   if (patBtn) {
    const patMode = patBtn.dataset.applyPattern;
    if (patMode === 'repeat') {
     this.applyRepeatSameValues({count: 5});
    } else {
     this.applyDetectedPattern({count: 5, asFormula: patMode === 'formula'});
    }
    return;
   }
   const btn = e.target.closest?.('[data-quick-fn]');
   if (btn) this.openQuickCalc(btn.dataset.quickFn);
   const nrBtn = e.target.closest?.('[data-name-selection]');
   if (nrBtn) {
    this._pendingNamedRange = this.selectionRangeRef();
    this.modalKind = 'named-range';
    this.render();
   }
  });

  s.querySelectorAll('[data-qcalc-fn]').forEach(btn => {
   btn.addEventListener('click', () => {
    if (!this.quickCalcPop) return;
    this.quickCalcPop = {...this.quickCalcPop, fn: btn.dataset.qcalcFn};
    this.render();
   });
  });

  s.querySelectorAll('[data-qcalc-place]').forEach(btn => {
   btn.addEventListener('click', () => {
    const qc = this.quickCalcPop;
    if (!qc || !sheet) return;
    const act = btn.dataset.qcalcPlace;
    const formula = buildQuickCalcFormula(qc.fn, qc.rangeRef);
    const res = previewFormulaResult(this.workingDoc(), sheet.id, qc.belowKey, formula);
    const display = res?.error || res?.display || String(res?.value ?? '');
    if (act === 'close') {
     this.quickCalcPop = null;
     this.render();
    } else if (act === 'below') {
     this.placeFormulaAtCell(qc.belowKey, formula, {bold: qc.fn === 'SUMMA' || qc.fn === 'MEDEL'});
    } else if (act === 'right') {
     this.placeFormulaAtCell(qc.rightKey, formula);
    } else if (act === 'pick') {
     this.pendingPlacement = {formula, label: formula, display};
     this.quickCalcPop = null;
     this.render();
    } else if (act === 'copy') {
     navigator.clipboard?.writeText?.(display);
     this.quickCalcPop = null;
     this.showToast(`Kopierade ${display}`);
    }
   });
  });

  s.querySelector('[data-cancel-place]')?.addEventListener('click', () => {
   this.pendingPlacement = null;
   this.render();
  });

  // What-If simulator, Goal Seek, X-Ray & toast swap actions
  s.querySelector('[data-action="toggle-xray"]')?.addEventListener('click', e => {
   e.stopPropagation();
   this.toggleXray();
  });
  s.querySelector('[data-sim-or-seek]')?.addEventListener('click', e => {
   const act = e.currentTarget.dataset.action;
   if (act === 'goalseek') this.startGoalSeek();
   else this.startWhatIfSlider();
  });
  s.querySelector('[data-gs-target]')?.addEventListener('input', e => {
   if (!this.goalSeek) return;
   this.goalSeek.targetValueInput = e.target.value;
   this.recomputeGoalSeekPreview();
  });
  s.querySelector('[data-gs-target]')?.addEventListener('keydown', e => {
   if (e.key === 'Enter' && this.goalSeek?.result?.ok) {
    e.preventDefault();
    this.commitGoalSeek();
   }
  });
  s.querySelector('[data-gs-by-pick]')?.addEventListener('change', e => {
   if (!this.goalSeek) return;
   const val = e.target.value;
   if (val !== '__custom') {
    this.goalSeek.customByMode = false;
    this.goalSeek.byKey = val;
    this.recomputeGoalSeekPreview({skipDomSync: true});
    this.render();
   } else {
    this.goalSeek.customByMode = true;
    this.render();
    requestAnimationFrame(() => this.shell?.querySelector('[data-gs-by]')?.focus({preventScroll: true}));
   }
  });
  s.querySelector('[data-gs-by]')?.addEventListener('input', e => {
   if (!this.goalSeek) return;
   this.goalSeek.byKey = e.target.value.toUpperCase();
   this.recomputeGoalSeekPreview();
  });
  s.querySelector('[data-gs-by]')?.addEventListener('keydown', e => {
   if (e.key === 'Enter' && this.goalSeek?.result?.ok) {
    e.preventDefault();
    this.commitGoalSeek();
   }
  });
  s.querySelector('[data-gs-commit]')?.addEventListener('click', () => this.commitGoalSeek());
  s.querySelector('[data-gs-cancel]')?.addEventListener('click', () => this.cancelGoalSeek());
  s.querySelector('[data-whatif-range]')?.addEventListener('input', e => this.updateWhatIfValue(e.target.value));
  s.querySelectorAll('[data-whatif-pct]').forEach(btn => {
   btn.addEventListener('click', () => {
    if (!this.whatIf) return;
    const pct = Number(btn.dataset.whatifPct) || 0;
    const next = Math.round(this.whatIf.originalNum * (1 + pct / 100) * 100) / 100;
    this.updateWhatIfValue(next);
   });
  });
  s.querySelector('[data-whatif-commit]')?.addEventListener('click', () => this.commitWhatIf());
  s.querySelector('[data-whatif-cancel]')?.addEventListener('click', () => this.cancelWhatIf());
  s.querySelector('[data-toast-act]')?.addEventListener('click', e => {
   const act = e.currentTarget.dataset.toastAct;
   if (act === 'flip-paste') this.flipLastPaste();
   else if (act === 'copy-same-value') this.copySelectionValuesOnly();
   else if (act === 'fill-repeat-same') this.flipLastFillDragToRepeat();
  });

  // Topbar actions
  s.querySelector('[data-action="undo"]')?.addEventListener('click', () => void this.undo());
  s.querySelector('[data-action="redo"]')?.addEventListener('click', () => void this.redo());
  this.wireScenarioAndWidgetEvents();
  s.querySelector('[data-action="bold"]')?.addEventListener('click', () => this.toggleBoldSelection());
  s.querySelector('[data-action="create-table"]')?.addEventListener('click', () => {
   const curTbl = sheet ? this.selectedTable(sheet) : null;
   if (curTbl) {
    this.shell?.querySelector('.a-table-search')?.focus({preventScroll: true});
    return;
   }
   this.createTableFromSelection();
  });
  s.querySelector('[data-action="merge-cells"]')?.addEventListener('click', () => {
   if (!sheet) return;
   if (this.selectionHasMerge(sheet)) this.unmergeSelectedCells();
   else this.mergeSelectedCells();
  });
  s.querySelector('[data-action="create-chart"]')?.addEventListener('click', () => this.createChartFromSelection());
  this.wireTableAndChartEvents(sheet, evalCells);
  s.querySelector('[data-action="databar"]')?.addEventListener('click', () => {
   if (!sheet) return;
   const bounds = this.selectionBounds();
   const axis = resolveDatabarAxis(bounds);
   if (axis === 'row') {
    const rows = Array.from({length: bounds.r2 - bounds.r1 + 1}, (_, i) => bounds.r1 + i);
    const allOn = rows.every(r => Boolean(sheet.rowDatabars?.[String(r)]));
    const isWholeRow = bounds.c1 === 0 && bounds.c2 >= (sheet.colCount || 10) - 1;
    const nextPatchVal = allOn ? false : isWholeRow ? true : {c1: bounds.c1, c2: bounds.c2};
    this.sendOp({type: 'row:update', sheetId: sheet.id, rows, patch: {databar: nextPatchVal}});
    this.showToast(allOn ? 'Dold horisontella staplar' : 'Visar horisontella datastaplar på markerad rad');
    return;
   }
   const cols = Array.from({length: bounds.c2 - bounds.c1 + 1}, (_, i) => bounds.c1 + i);
   const allOn = cols.every(c => Boolean(sheet.columns?.[String(c)]?.databar));
   this.sendOp({type: 'col:update', sheetId: sheet.id, cols, patch: {databar: !allOn}});
  });
  s.querySelector('[data-action="kpi"]')?.addEventListener('click', () => this.toggleKpiActiveCell());
  s.querySelector('[data-action="sort-pop"]')?.addEventListener('click', e => {
   e.stopPropagation();
   const next = !this.sortPopOpen;
   this.closeAllPopovers();
   if (next && sheet?.sortState) {
    this.sortDraft = {
     axis: sheet.sortState.axis === 'cols' ? 'cols' : 'rows',
     scope: sheet.sortState.scope || (sheet.sortState.axis === 'cols' ? 'cols' : 'rows'),
     keepHeaderRow: sheet.sortState.keepHeaderRow !== false,
     keepHeaderCol: Boolean(sheet.sortState.keepHeaderCol)
    };
   }
   this.sortPopOpen = next;
   this.render();
  });
  s.querySelector('[data-sort-pop]')?.addEventListener('pointerdown', e => e.stopPropagation());
  s.querySelector('[data-sort-close]')?.addEventListener('click', () => {
   this.sortPopOpen = false;
   this.render();
  });
  s.querySelectorAll('[data-sort-axis]').forEach(btn => {
   btn.addEventListener('click', () => {
    const axis = btn.dataset.sortAxis === 'cols' ? 'cols' : 'rows';
    this.sortDraft = {
     ...this.sortDraft,
     axis,
     scope: axis === 'cols' ? 'cols' : 'rows'
    };
    this.render();
   });
  });
  s.querySelectorAll('[data-sort-scope]').forEach(btn => {
   btn.addEventListener('click', () => {
    this.sortDraft = {...this.sortDraft, scope: btn.dataset.sortScope};
    this.render();
   });
  });
  s.querySelector('[data-sort-keep-hdr]')?.addEventListener('change', e => {
   if (this.sortDraft.axis === 'cols') this.sortDraft = {...this.sortDraft, keepHeaderCol: e.target.checked};
   else this.sortDraft = {...this.sortDraft, keepHeaderRow: e.target.checked};
   this.render();
  });
  s.querySelectorAll('[data-sort-run]').forEach(btn => {
   btn.addEventListener('click', () => {
    if (!sheet) return;
    const dir = btn.dataset.sortRun;
    const selTbl = this.selectedTable(sheet);
    this.sortPopOpen = false;
    if (dir === 'none') {
     if (sheet.sortState) {
      this.sendOp({type: 'sheet:sort', sheetId: sheet.id, dir: 'none'});
      this.showToast('Återställde till normal ordning');
     } else if (selTbl?.sortDir) {
      this.sendOp({type: 'table:sort', sheetId: sheet.id, tableId: selTbl.id, dir: 'none'});
      this.showToast(`Återställde "${selTbl.name}" till normal ordning`);
     } else {
      this.render();
     }
     return;
    }
    const draft = this.sortDraft || {axis: 'rows', scope: 'rows', keepHeaderRow: true, keepHeaderCol: false};
    if (draft.axis === 'rows' && draft.scope === 'rows' && selTbl) {
     this.sendOp({type: 'table:sort', sheetId: sheet.id, tableId: selTbl.id, col: this.activeCell.col, dir, evaluatedCells: evalCells});
     this.showToast(`Sorterade "${selTbl.name}" (${dir === 'desc' ? 'Ö–A' : 'A–Ö'})`);
     return;
    }
    const b = this.selectionBounds();
    const ok = this.sendOp({
     type: 'sheet:sort',
     sheetId: sheet.id,
     axis: draft.axis,
     scope: draft.scope,
     col: this.activeCell.col,
     row: this.activeCell.row,
     colStart: b.c1,
     colEnd: b.c2,
     rowStart: b.r1,
     rowEnd: b.r2,
     keepHeaderRow: draft.keepHeaderRow,
     keepHeaderCol: draft.keepHeaderCol,
     dir
    });
    if (!ok) {
     this.render();
     this.showToast('Behöver minst 2 rader/kolumner med data att sortera.');
    }
   });
  });
  s.querySelector('[data-action="insert-row"]')?.addEventListener('click', () => {
   if (sheet) this.sendOp({type: 'row:insert', sheetId: sheet.id, atRow: this.activeCell.row + 1, count: 1});
  });
  s.querySelector('[data-action="insert-col"]')?.addEventListener('click', () => {
   if (sheet) this.sendOp({type: 'col:insert', sheetId: sheet.id, atCol: this.activeCell.col + 1, count: 1});
  });
  s.querySelector('[data-col-type]')?.addEventListener('change', e => {
   if (sheet) this.sendOp({type: 'col:update', sheetId: sheet.id, col: this.activeCell.col, patch: {type: e.target.value}});
  });
  s.querySelector('[data-action="color-pop"]')?.addEventListener('click', e => {
   e.stopPropagation();
   const next = !this.colorPopOpen;
   this.closeAllPopovers();
   this.colorPopOpen = next;
   this.render();
  });
  if (this.colorPopOpen && sheet) {
   wireColorAndRulesPopover({
    popEl: s.querySelector('[data-color-pop]'),
    sheet,
    draft: {scope: `col:${this.activeCell.col}`, ...this.ruleDraft},
    onDraftChange: (patch, shouldRender) => {
     this.ruleDraft = {...this.ruleDraft, ...patch};
     if (shouldRender) this.render();
    },
    onApplyTone: tone => {
     this.colorPopOpen = false;
     this.sendOp({type: 'cell:style', sheetId: sheet.id, keys: this.selectedKeys(), patch: {bg: tone || ''}});
    },
    onAddRule: rule => {
     this.sendOp({type: 'formatRule:upsert', sheetId: sheet.id, rule});
     this.showToast('Färgregel tillagd (Ctrl+Z ångrar)');
    },
    onToggleRule: (ruleId, enabled) => {
     const existing = (sheet.formatRules || []).find(r => r?.id === ruleId);
     if (existing) this.sendOp({type: 'formatRule:upsert', sheetId: sheet.id, rule: {...existing, enabled}});
    },
    onDeleteRule: ruleId => {
     this.sendOp({type: 'formatRule:delete', sheetId: sheet.id, ruleId});
    }
   });
  }

  s.querySelector('[data-action="freeze-pop"]')?.addEventListener('click', e => {
   e.stopPropagation();
   const next = !this.freezePopOpen;
   this.closeAllPopovers();
   this.freezePopOpen = next;
   this.render();
  });
  s.querySelector('[data-freeze-pop]')?.addEventListener('pointerdown', e => e.stopPropagation());
  s.querySelectorAll('[data-freeze-rows]').forEach(btn => {
   btn.addEventListener('click', () => {
    const n = Math.max(0, Math.min(10, Number(btn.dataset.freezeRows) || 0));
    this.freezePopOpen = false;
    if (sheet) {
     this.sendOp({type: 'sheet:setFrozen', sheetId: sheet.id, frozenRows: n});
     this.showToast(n > 0 ? `Fryst ${n} ${n === 1 ? 'rad' : 'rader'} överst` : 'Frysta rader upplåsta');
    }
   });
  });
  s.querySelectorAll('[data-freeze-cols]').forEach(btn => {
   btn.addEventListener('click', () => {
    const n = Math.max(0, Math.min(5, Number(btn.dataset.freezeCols) || 0));
    this.freezePopOpen = false;
    if (sheet) {
     this.sendOp({type: 'sheet:setFrozen', sheetId: sheet.id, frozenCols: n});
     this.showToast(n > 0 ? `Fryst ${n} ${n === 1 ? 'kolumn' : 'kolumner'} till vänster` : 'Frysta kolumner upplåsta');
    }
   });
  });
  s.querySelector('[data-freeze-reset]')?.addEventListener('click', () => {
   this.freezePopOpen = false;
   if (sheet) {
    this.sendOp({type: 'sheet:setFrozen', sheetId: sheet.id, frozenRows: 0, frozenCols: 0});
    this.showToast('Alla frysningar upplåsta');
   }
  });
  s.querySelectorAll('[data-freeze-drag]').forEach(handle => {
   handle.addEventListener('pointerdown', e => {
    if (!sheet || e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    const axis = handle.dataset.freezeDrag === 'col' ? 'col' : 'row';
    const scale = this.gridZoom || 1;
    const colCnt = sheet.colCount || 10;
    const rowCnt = sheet.rowCount || 25;
    const cWidths = Array.from({length: colCnt}, (_, c) => Math.round((sheet.columns?.[String(c)]?.width || 130) * scale));
    const cLeft = [Math.round(44 * scale)];
    for (let c = 0; c < colCnt; c++) cLeft.push(cLeft[c] + cWidths[c]);
    const rHeights = Array.from({length: rowCnt}, (_, r) => Math.round((sheet.rowHeights?.[String(r)] || 29) * scale));
    const rTop = [Math.round(28 * scale)];
    for (let r = 0; r < rowCnt; r++) rTop.push(rTop[r] + rHeights[r]);
    handle.classList.add('is-dragging');
    this.dragFreeze = {
     axis,
     target: axis === 'row' ? sheet.frozenRows || 0 : sheet.frozenCols || 0,
     colLeft: cLeft,
     rowTop: rTop
    };
    this.updateFreezeDragGuide(e);
   });
  });

  s.querySelector('[data-action="reroll-seed"]')?.addEventListener('click', () => {
   this.sendOp({type: 'ark:rerollSeed', all: true});
   this.showToast('Slumpade om alla slumptal (Ctrl+Z ångrar)');
  });
  s.querySelector('[data-action="finder"]')?.addEventListener('click', () => this.openFinder());
  s.querySelector('[data-action="send-pop"]')?.addEventListener('click', e => {
   e.stopPropagation();
   const next = !this.sendPopOpen;
   this.closeAllPopovers();
   this.sendPopOpen = next;
   this.render();
  });
  s.querySelector('[data-send-pop]')?.addEventListener('pointerdown', e => e.stopPropagation());
  s.querySelectorAll('[data-send-menu]').forEach(btn => {
   btn.addEventListener('click', () => {
    const act = btn.dataset.sendMenu;
    const mode = btn.dataset.sendMode || null;
    this.sendPopOpen = false;
    if (act === 'widget') {
     this.addWidgetFromActiveCell();
    } else {
     this.sendSelectionTo(act, mode);
    }
   });
  });
  s.querySelector('[data-action="search"]')?.addEventListener('click', () => this.openSearch());
  s.querySelector('[data-action="theme-pop"]')?.addEventListener('click', e => {
   e.stopPropagation();
   const next = !this.themePopOpen;
   this.closeAllPopovers();
   this.themePopOpen = next;
   this.render();
  });
  s.querySelector('[data-theme-pop]')?.addEventListener('pointerdown', e => e.stopPropagation());
  s.querySelectorAll('[data-theme-opt]').forEach(btn => {
   btn.addEventListener('click', e => {
    e.stopPropagation();
    this.setThemeInstant(btn.dataset.themeOpt);
   });
  });
  s.querySelector('[data-action="qr"]')?.addEventListener('click', () => {
   const info = resolveShareInfo({
    roomId: this.roomId || this.doc.id,
    tool: 'ark',
    server: this.server,
    shareUrl: this.getAttribute('share-url') || ''
   });
   openShareQrModal(this.root, {title: `Dela ${this.doc.title}`, joinUrl: info.joinUrl, code: info.code});
  });
  s.querySelector('[data-action="report"]')?.addEventListener('click', () => {
   this.modalKind = 'report';
   this.render();
  });
  s.querySelector('[data-action="save"]')?.addEventListener('click', () => void this.saveNow());

  // Inline editor events
  this._detachCellRefPicker?.();
  this._detachCellRefPicker = null;
  const cellEditor = s.querySelector('.a-cell-editor');
  if (cellEditor) {
   this._detachCellRefPicker = attachRefPicker(cellEditor, {
    server: this.server,
    shadowRoot: this.root,
    getHeaders: () => {
     const h = {};
     const tkt = this.getAttribute('ticket') || '';
     const adm = this.getAttribute('admin-key') || localStorage.getItem(`emergens.board.admin.${this.roomId}`) || '';
     if (tkt) h.authorization = `Bearer ${tkt}`;
     if (adm) h['x-admin-key'] = adm;
     return h;
    }
   });
   this.updateFormulaAssist(cellEditor, 'cell');
   cellEditor.addEventListener('input', () => {
    this.editingDraft = cellEditor.value;
    this._pointingRef = null;
    this._arrowPick = null;
    if (cellEditor.tagName === 'TEXTAREA') {
     const lines = safeStr(cellEditor.value).split('\n').length;
     const parsed = this.editingKey ? parseCellKey(this.editingKey) : null;
     const rowH = parsed ? sheet?.rowHeights?.[String(parsed.row)] || 29 : 29;
     cellEditor.style.height = `${Math.max(rowH + 2, lines * 19 + 14)}px`;
    }
    this.updateFormulaAssist(cellEditor, 'cell');
   });
   cellEditor.addEventListener('keydown', e => {
    if (e.defaultPrevented) return;
    this.recordArrowKeyDown(e.key);
    e.stopPropagation();
    const cellFmt = matchTextFormatShortcut(e);
    if (cellFmt) {
     e.preventDefault();
     this.toggleStyleSelection(cellFmt);
     return;
    }
    const isArrow = e.key === 'ArrowUp' || e.key === 'ArrowDown' || e.key === 'ArrowLeft' || e.key === 'ArrowRight';
    if (
     isArrow &&
     this.acState?.mode !== 'slash' &&
     this.acState?.mode !== 'slash-arg' &&
     canArrowPickFormulaRef(
      cellEditor.value,
      cellEditor.selectionStart ?? cellEditor.value.length,
      Boolean(this._arrowPick && this._arrowPick.inputEl === cellEditor)
     )
    ) {
     e.preventDefault();
     const dx = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
     const dy = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0;
     this.stepFormulaArrowPick(cellEditor, 'cell', dx, dy, e.shiftKey);
     return;
    }
    if (this.smartEqState && this.smartEqState.target === 'cell' && String(cellEditor.value || '').trim() === '=') {
     if (e.key === 'Tab') {
      e.preventDefault();
      this.cycleSmartEqFn(e.shiftKey ? -1 : 1);
      return;
     }
     if (e.key === 'Enter' && !this.getHeldArrowMoveDir()) {
      e.preventDefault();
      this.commitSmartEqSuggestion();
      return;
     }
     if (e.key === 'Escape') {
      e.preventDefault();
      this.smartEqState = null;
      this.renderAutocompletePopup(null);
      this.cancelInlineEdit();
      return;
     }
    }
    if (e.key === 'F4' && String(cellEditor.value || '').startsWith('=')) {
     e.preventDefault();
     const res = cycleRefLockAtCursor(cellEditor.value, cellEditor.selectionStart ?? cellEditor.value.length);
     if (res.value !== cellEditor.value) {
      cellEditor.value = res.value;
      this.editingDraft = res.value;
      cellEditor.setSelectionRange?.(res.cursorStart, res.cursorEnd);
      this.updateFormulaAssist(cellEditor, 'cell');
     }
     return;
    }
    if (this.acState?.items?.length && this.acState.target === 'cell' && !this._arrowPick) {
     if (e.key === 'ArrowDown') {
      e.preventDefault();
      this.acState.userNavigated = true;
      this.acState.index = (this.acState.index + 1) % this.acState.items.length;
      this.renderAutocompletePopup(cellEditor);
      return;
     }
     if (e.key === 'ArrowUp') {
      e.preventDefault();
      this.acState.userNavigated = true;
      this.acState.index = (this.acState.index - 1 + this.acState.items.length) % this.acState.items.length;
      this.renderAutocompletePopup(cellEditor);
      return;
     }
     if (e.key === 'Tab' || e.key === 'Enter') {
      e.preventDefault();
      this.acceptAutocompleteItem(cellEditor, null, {key: e.key});
      return;
     }
     if (e.key === 'Escape') {
      e.preventDefault();
      this.acState = null;
      this.renderAutocompletePopup(null);
      return;
     }
    }
    if (e.key === 'Enter' && (e.shiftKey || e.altKey)) {
     e.preventDefault();
     const start = cellEditor.selectionStart ?? cellEditor.value.length;
     const end = cellEditor.selectionEnd ?? cellEditor.value.length;
     const nextVal = `${cellEditor.value.slice(0, start)}\n${cellEditor.value.slice(end)}`;
     this.editingDraft = nextVal;
     if (cellEditor.tagName !== 'TEXTAREA') {
      this._suppressEditorBlurCommit = true;
      this.render();
      this._suppressEditorBlurCommit = false;
      requestAnimationFrame(() => {
       const ta = this.shell?.querySelector('.a-cell-editor');
       ta?.focus?.({preventScroll: true});
       ta?.setSelectionRange?.(start + 1, start + 1);
      });
     } else {
      cellEditor.value = nextVal;
      const lines = nextVal.split('\n').length;
      const parsed = this.editingKey ? parseCellKey(this.editingKey) : null;
      const rowH = parsed ? sheet?.rowHeights?.[String(parsed.row)] || 29 : 29;
      cellEditor.style.height = `${Math.max(rowH + 2, lines * 19 + 14)}px`;
      cellEditor.setSelectionRange?.(start + 1, start + 1);
     }
     return;
    }
    if (e.key === 'Enter') {
     e.preventDefault();
     const moveDir = this.getHeldArrowMoveDir() || {dx: 0, dy: e.shiftKey ? -1 : 1};
     this.acState = null;
     this.smartEqState = null;
     this._pointingRef = null;
     this._arrowPick = null;
     this.applyFormulaRefHighlights('');
     this.commitInlineEdit(true, moveDir);
    } else if (e.key === 'Tab') {
     e.preventDefault();
     this.acState = null;
     this.smartEqState = null;
     this._pointingRef = null;
     this._arrowPick = null;
     this.applyFormulaRefHighlights('');
     this.commitInlineEdit(true, {dx: e.shiftKey ? -1 : 1, dy: 0});
    } else if (e.key === 'Escape') {
     e.preventDefault();
     this.acState = null;
     this.smartEqState = null;
     this._pointingRef = null;
     this._arrowPick = null;
     this.applyFormulaRefHighlights('');
     this.cancelInlineEdit();
    }
   });
   cellEditor.addEventListener('blur', () => {
    const pickerOpen = Boolean(this.root?.querySelector?.('.suite-ref-popover'));
    if (this.editingKey && !this.isDraggingPointRef && !this._suppressEditorBlurCommit && !pickerOpen) {
     this.smartEqState = null;
     this.acState = null;
     this._arrowPick = null;
     this._heldArrowKeys.clear();
     this.renderAutocompletePopup(null);
     this.applyFormulaRefHighlights('');
     this.commitInlineEdit(false);
    }
   });
  }

  // Grid cell interactions
  s.querySelectorAll('.a-cell[data-key]').forEach(td => {
   const col = Number(td.dataset.col);
   const row = Number(td.dataset.row);
   const key = td.dataset.key;

   td.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    if (this.editingChartRangeId && sheet) {
     e.preventDefault();
     e.stopPropagation();
     this.isPickingChartRange = true;
     this.chartPickAnchor = {col, row};
     this.chartPickFocus = {col, row};
     const card = this.shell?.querySelector(`.a-overlay-chart[data-overlay-chart="${this.editingChartRangeId}"]`);
     card?.classList?.add('is-picking-drag');
     this.previewChartRangeLive(this.editingChartRangeId, cellKey(col, row));
     return;
    }
    if (this.pendingPlacement) {
     e.preventDefault();
     e.stopPropagation();
     this.placeFormulaAtCell(key, this.pendingPlacement.formula);
     return;
    }
    if (this.canPickCellForFormula()) {
     e.preventDefault();
     e.stopPropagation();
     this.insertOrUpdateFormulaRef(col, row, false);
     this.isDraggingPointRef = true;
     return;
    }
    if (e.target.closest?.('.a-chk, .a-status-pill, .a-fill-handle, .a-cell-editor, .a-tbl-col-btn')) return;
    if (e.target.closest?.('.a-live-badge') && !(e.ctrlKey || e.metaKey)) return;
    if (this.selectedChartId) {
     this.selectedChartId = null;
     s.querySelectorAll('.a-overlay-chart.is-selected').forEach(el => el.classList.remove('is-selected'));
     this.applyChartRangeHighlight(null);
    }
    if (this.editingKey && this.editingKey !== key) {
     this.commitInlineEdit(false);
    }
    if (this.dismissedTableBarId && findTableAtCell(sheet, col, row)?.id === this.dismissedTableBarId) {
     this.dismissedTableBarId = null;
    }
    const isCtrlClickCopy = Boolean((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey);
    const prevAnchor = {...this.selAnchor};
    const prevFocus = {...this.selFocus};
    const prevExtras = [...(this.extraSelections || [])];
    const wasInSel = this.isCellSelected(col, row);
    const addRange = isCtrlClickCopy;
    this.setSelection(col, row, e.shiftKey, {addRange, keepExtras: Boolean(e.ctrlKey || e.metaKey)});
    if (isCtrlClickCopy) {
     this._ctrlClickCandidate = {
      col,
      row,
      key,
      td,
      wasInSelection: wasInSel,
      moved: false,
      prevAnchor,
      prevFocus,
      prevExtras
     };
    }
    if (!e.shiftKey) this.isDraggingSel = true;
    this.shell?.focus({preventScroll: true});
   });

   td.addEventListener('dblclick', e => {
    if (e.target.closest?.('.a-chk, .a-status-pill, .a-tbl-col-btn, .a-live-badge')) return;
    e.preventDefault();
    this.setSelection(col, row, false);
    this.startInlineEdit(key);
   });

   td.addEventListener('contextmenu', e => {
    e.preventDefault();
    if (!this.selectedKeys().includes(key)) {
     this.setSelection(col, row, false);
    }
    const bounds = this.selectionBounds();
    const isMultiCell = bounds.c1 !== bounds.c2 || bounds.r1 !== bounds.r2;
    const activeTbl = sheet ? findTableAtCell(sheet, col, row) : null;
    const rangeRef = this.selectionRangeRef();
    const pasteMenuItems = this.internalClipboard
     ? [
        {
         label: this.internalClipboard.hasFormula ? 'Klistra in med formler (=)' : 'Klistra in',
         hint: 'Ctrl+V',
         onSelect: () => this.pasteInternal({valuesOnly: false})
        },
        ...(this.internalClipboard.hasFormula
         ? [{label: 'Klistra in bara värden (t.ex. 20)', hint: 'Ctrl+Shift+V', onSelect: () => this.pasteInternal({valuesOnly: true})}]
         : [])
       ]
     : [];
    const evalRec = evalCells[key];
    const isFormula = Boolean(sheet?.cells?.[key]?.raw?.startsWith('='));
    const canSim = !isFormula && typeof evalRec?.numeric === 'number';
    const selHasMerge = this.selectionHasMerge(sheet);
    const cellHistCount = Array.isArray(sheet?.cellHistory?.[key]) ? sheet.cellHistory[key].length : 0;
    openContextMenu(this.root, {
     x: e.clientX,
     y: e.clientY,
     title: `${sheet?.name || 'Blad'} · ${rangeRef}`,
     items: [
      ...(!isMultiCell ? [{label: 'Redigera cell', hint: 'F2', onSelect: () => this.startInlineEdit(key)}] : []),
      ...(!isMultiCell
       ? [{label: cellHistCount > 0 ? `🕒 Cellhistorik (${cellHistCount})…` : '🕒 Cellhistorik…', onSelect: () => this.openCellHistoryModal(key)}]
       : []),
      ...(isMultiCell ? [{label: '⊟ Slå ihop markerade celler', onSelect: () => this.mergeSelectedCells()}] : []),
      ...(selHasMerge ? [{label: '⊟ Dela upp sammanslagna celler', onSelect: () => this.unmergeSelectedCells()}] : []),
      ...(activeTbl
       ? [
          {
           label: `⊞ + Rad i ${activeTbl.name}`,
           onSelect: () => {
            const tb = parseTableBounds(activeTbl, sheet?.name);
            if (!tb || !sheet) return;
            const insertAt = activeTbl.showTotalsRow && tb.r2 > tb.r1 ? tb.r2 : tb.r2 + 1;
            this.sendOp({type: 'row:insert', sheetId: sheet.id, atRow: insertAt, count: 1});
            if (!activeTbl.showTotalsRow || tb.r2 <= tb.r1) {
             const nextRange = `${colIndexToLabel(tb.c1)}${tb.r1 + 1}:${colIndexToLabel(tb.c2)}${tb.r2 + 2}`;
             this.sendOp({type: 'table:update', sheetId: sheet.id, tableId: activeTbl.id, patch: {range: nextRange}});
            }
           }
          },
          {
           label: activeTbl.showTotalsRow ? `Σ Dölj totalrad (${activeTbl.name})` : `Σ Visa totalrad (${activeTbl.name})`,
           onSelect: () =>
            sheet && this.sendOp({type: 'table:update', sheetId: sheet.id, tableId: activeTbl.id, patch: {showTotalsRow: !activeTbl.showTotalsRow}})
          },
          {
           label: `Ta bort tabellram (${activeTbl.name})`,
           onSelect: () => {
            this.activeTableFilterPop = null;
            if (sheet) this.sendOp({type: 'table:delete', sheetId: sheet.id, tableId: activeTbl.id});
           }
          }
         ]
       : [{label: '⊞ Skapa sök- och sorteringsbar tabell', onSelect: () => this.createTableFromSelection()}]),
      {label: '📈 Skapa diagram av urval', onSelect: () => this.createChartFromSelection()},
      ...(this.selectedKeys().some(k => String(sheet?.cells?.[k]?.raw || '').startsWith('='))
       ? [{label: '❄ Frys till värden (ta bort =formler)', onSelect: () => this.freezeSelectionToValues()}]
       : []),
      ...(isMultiCell ? [{label: 'Rensa markerade celler', hint: 'Del', onSelect: () => this.clearSelectedCells()}] : []),
      {label: 'Σ Snabbräkna & placera (Summa/Medel…)', onSelect: () => this.openQuickCalc('SUMMA')},
      ...(!isMultiCell && isFormula ? [{label: '🎯 Målsök… (räkna baklänges)', onSelect: () => this.startGoalSeek(key)}] : []),
      ...(!isMultiCell && canSim ? [{label: '🎚 Vad händer om… (Live-reglage)', onSelect: () => this.startWhatIfSlider(key)}] : []),
      {label: sheet?.cells?.[key]?.kpi ? 'Ta bort KPI-markering' : 'Markera som KPI ★', onSelect: () => this.toggleKpiActiveCell()},
      {
       label: 'Namnge område för Magic Finder…',
       onSelect: () => {
        this._pendingNamedRange = rangeRef;
        this.modalKind = 'named-range';
        this.render();
       }
      },
      {divider: true},
      {label: 'Infoga rad ovanför', onSelect: () => sheet && this.sendOp({type: 'row:insert', sheetId: sheet.id, atRow: row, count: 1})},
      {label: 'Infoga kolumn till vänster', onSelect: () => sheet && this.sendOp({type: 'col:insert', sheetId: sheet.id, atCol: col, count: 1})},
      {label: 'Ta bort rad', danger: true, onSelect: () => sheet && this.sendOp({type: 'row:delete', sheetId: sheet.id, atRow: row, count: 1})},
      {label: 'Ta bort kolumn', danger: true, onSelect: () => sheet && this.sendOp({type: 'col:delete', sheetId: sheet.id, atCol: col, count: 1})},
      {divider: true},
      {
       label: '⚡ Länka markering till Notes (live)',
       hint: 'live',
       onSelect: () => this.sendSelectionTo('notes', 'live')
      },
      {
       label: 'Skicka till… (Deck, Board, Notes)',
       onSelect: () => {
        this.modalKind = 'send-target';
        this.render();
       }
      },
      {divider: true},
      ...(sheet?.cells?.[key]?.liveRef
       ? [
          {label: '⚡ Öppna live-källa', onSelect: () => this.openLiveSourceForCell(key)},
          {label: '🔓 Koppla loss live-länk (gör statisk)', onSelect: () => this.unlinkLiveCell(key)},
          {divider: true}
         ]
       : []),
      {label: 'Kopiera urval (TSV)', hint: 'Ctrl+C', onSelect: () => this.handleCopyEvent(null)},
      {label: 'Kopiera samma värde', hint: 'Ctrl+Shift+C', onSelect: () => this.copySelectionValuesOnly()},
      ...pasteMenuItems,
      {label: '📋 Urklippshistorik…', hint: 'Ctrl+Alt+V', onSelect: () => this.openClipboardHistory()},
      ...(sheet?.cells?.[key]?.raw && /\[\[(?:ref|link|img):|\[@/i.test(sheet.cells[key].raw)
       ? [
          {
           label: 'Konvertera [[…]] till vanlig text',
           onSelect: () => {
            const curRaw = safeStr(sheet.cells[key]?.raw);
            const plainOut = convertBracketTokensToReadable(curRaw, {catalog: this._graphCatalog});
            if (plainOut !== curRaw) {
             this.sendOp({type: 'cell:set', sheetId: sheet.id, key, raw: plainOut});
             this.showToast(`Konverterade till text: ${plainOut}`);
            }
           }
          }
         ]
       : [])
     ]
    });
   });
  });

  // Inline + buttons on rows, columns & sheet edges
  s.querySelectorAll('[data-insert-row-at]').forEach(btn => {
   btn.addEventListener('click', e => {
    e.stopPropagation();
    if (sheet) this.sendOp({type: 'row:insert', sheetId: sheet.id, atRow: Number(btn.dataset.insertRowAt), count: 1});
   });
  });
  s.querySelectorAll('[data-insert-col-at]').forEach(btn => {
   btn.addEventListener('click', e => {
    e.stopPropagation();
    if (sheet) this.sendOp({type: 'col:insert', sheetId: sheet.id, atCol: Number(btn.dataset.insertColAt), count: 1});
   });
  });
  s.querySelector('[data-append-col]')?.addEventListener('click', e => {
   e.stopPropagation();
   if (sheet) this.sendOp({type: 'col:insert', sheetId: sheet.id, atCol: sheet.colCount, count: 1});
  });
  s.querySelector('[data-append-row]')?.addEventListener('click', e => {
   e.stopPropagation();
   if (sheet) this.sendOp({type: 'row:insert', sheetId: sheet.id, atRow: sheet.rowCount, count: 1});
  });
  s.querySelector('[data-append-rows]')?.addEventListener('click', e => {
   e.stopPropagation();
   if (sheet) this.sendOp({type: 'row:insert', sheetId: sheet.id, atRow: sheet.rowCount, count: Number(e.currentTarget.dataset.appendRows) || 5});
  });

  s.querySelectorAll('[data-live-jump]').forEach(btn => {
   btn.addEventListener('pointerdown', e => {
    if (!(e.ctrlKey || e.metaKey)) e.stopPropagation();
   });
   btn.addEventListener('click', e => {
    if (e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    e.stopPropagation();
    this.openLiveSourceForCell(btn.dataset.liveJump);
   });
  });
  s.querySelector('[data-action="live-jump"]')?.addEventListener('click', e => {
   e.preventDefault();
   e.stopPropagation();
   this.openLiveSourceForCell(e.currentTarget.dataset.key || this.activeCellKey());
  });
  s.querySelector('[data-action="live-unlink"]')?.addEventListener('click', e => {
   e.preventDefault();
   e.stopPropagation();
   this.unlinkLiveCell(e.currentTarget.dataset.key || this.activeCellKey());
  });

  // Checkbox & status quick actions
  s.querySelectorAll('[data-chk-key]').forEach(chk => {
   chk.addEventListener('pointerdown', e => e.stopPropagation());
   chk.addEventListener('click', e => e.stopPropagation());
   chk.addEventListener('change', e => {
    e.stopPropagation();
    if (sheet) this.sendOp({type: 'cell:toggleCheckbox', sheetId: sheet.id, key: chk.dataset.chkKey});
   });
  });

  s.querySelectorAll('[data-status-key]').forEach(btn => {
   btn.addEventListener('click', e => {
    e.stopPropagation();
    const k = btn.dataset.statusKey;
    const opts = sheet?.columns?.[String(parseCellKey(k)?.col)]?.options || ARK_DEFAULT_STATUS_OPTIONS;
    openContextMenu(this.root, {
     x: e.clientX,
     y: e.clientY,
     title: 'Välj status',
     items: opts.map(opt => ({
      label: opt,
      onSelect: () => sheet && this.sendOp({type: 'cell:set', sheetId: sheet.id, key: k, raw: opt})
     }))
    });
   });
  });

  // Column & row headers + column resize
  s.querySelector('[data-select-all]')?.addEventListener('click', () => {
   if (!sheet) return;
   this.selAnchor = {col: 0, row: 0};
   this.selFocus = {col: sheet.colCount - 1, row: sheet.rowCount - 1};
   this.activeCell = {col: 0, row: 0};
   this.updateSelectionVisuals();
  });

  s.querySelectorAll('[data-col-rename]').forEach(inp => {
   const col = Number(inp.dataset.colRename);
   inp.addEventListener('pointerdown', e => e.stopPropagation());
   inp.addEventListener('click', e => e.stopPropagation());
   inp.addEventListener('dblclick', e => e.stopPropagation());
   inp.addEventListener('keydown', e => {
    e.stopPropagation();
    if (e.key === 'Enter') {
     e.preventDefault();
     this.commitColumnRename(col, inp.value);
    } else if (e.key === 'Escape') {
     e.preventDefault();
     this.cancelColumnRename();
    }
   });
   inp.addEventListener('blur', () => {
    if (!this._suppressColRenameBlur) this.commitColumnRename(col, inp.value);
   });
  });

  s.querySelectorAll('[data-col-hdr]').forEach(th => {
   th.addEventListener('click', e => {
    if (e.target.closest?.('.a-col-resize, .a-hdr-plus, .a-col-rename-input') || !sheet) return;
    const c = Number(th.dataset.colHdr);
    const maxR = Math.max(0, (sheet.rowCount || 25) - 1);
    const hasCtrl = Boolean(e.ctrlKey || e.metaKey);
    if (hasCtrl && !e.shiftKey) {
     this.extraSelections = [...(this.extraSelections || []), {anchor: {...this.selAnchor}, focus: {...this.selFocus}}];
     this.selAnchor = {col: c, row: 0};
     this.selFocus = {col: c, row: maxR};
     this.activeCell = {col: c, row: 0};
    } else if (e.shiftKey) {
     if (!hasCtrl) this.extraSelections = [];
     this.selAnchor = {col: this.selAnchor.col, row: 0};
     this.selFocus = {col: c, row: maxR};
    } else {
     this.extraSelections = [];
     this.selAnchor = {col: c, row: 0};
     this.selFocus = {col: c, row: maxR};
     this.activeCell = {col: c, row: 0};
    }
    this.broadcastCursor();
    this.updateSelectionVisuals();
   });
   th.addEventListener('dblclick', e => {
    if (e.target.closest?.('.a-col-resize, .a-hdr-plus, .a-col-rename-input') || !sheet) return;
    e.preventDefault();
    this.startColumnRename(Number(th.dataset.colHdr));
   });
   th.addEventListener('contextmenu', e => {
    if (!sheet) return;
    e.preventDefault();
    const c = Number(th.dataset.colHdr);
    const lbl = colIndexToLabel(c);
    const curColTitle = safeStr(sheet.columns?.[String(c)]?.title).trim();
    const hasCustomName = Boolean(curColTitle && curColTitle !== lbl);
    const frozenColsCount = Math.max(0, Number(sheet.frozenCols) || 0);
    const targetCols = Math.max(1, Math.min(5, c + 1));
    openContextMenu(this.root, {
     x: e.clientX,
     y: e.clientY,
     title: hasCustomName ? `Kolumn ${lbl} · ${curColTitle}` : `Kolumn ${lbl}`,
     items: [
      {label: `✎ Döp om kolumn ${lbl}…`, onSelect: () => this.startColumnRename(c)},
      ...(hasCustomName
       ? [{label: `Återställ kolumnnamn (${lbl})`, onSelect: () => this.sendOp({type: 'col:update', sheetId: sheet.id, col: c, patch: {title: lbl}})}]
       : []),
      {divider: true},
      {
       label: `↑ Sortera rader efter ${lbl} (A–Ö)`,
       onSelect: () => this.sendOp({type: 'sheet:sort', sheetId: sheet.id, axis: 'rows', scope: 'rows', col: c, dir: 'asc'})
      },
      {
       label: `↓ Sortera rader efter ${lbl} (Ö–A)`,
       onSelect: () => this.sendOp({type: 'sheet:sort', sheetId: sheet.id, axis: 'rows', scope: 'rows', col: c, dir: 'desc'})
      },
      {
       label: 'Sorteringsval (rader/kolumner)…',
       onSelect: () => {
        this.setSelection(c, 0, false);
        this.sortDraft = {...this.sortDraft, axis: 'rows', scope: 'rows'};
        this.closeAllPopovers();
        this.sortPopOpen = true;
        this.render();
       }
      },
      ...(sheet.sortState ? [{label: '↺ Återgå till normal ordning', onSelect: () => this.sendOp({type: 'sheet:sort', sheetId: sheet.id, dir: 'none'})}] : []),
      {divider: true},
      ...(c < 5
       ? [
          {
           label: `❄️ Frys t.o.m. kolumn ${lbl}`,
           onSelect: () => {
            this.sendOp({type: 'sheet:setFrozen', sheetId: sheet.id, frozenCols: targetCols});
            this.showToast(`Fryst ${targetCols} ${targetCols === 1 ? 'kolumn' : 'kolumner'} till vänster`);
           }
          }
         ]
       : []),
      ...(frozenColsCount > 0
       ? [
          {
           label: `Lås upp frysta kolumner (${frozenColsCount} st)`,
           onSelect: () => {
            this.sendOp({type: 'sheet:setFrozen', sheetId: sheet.id, frozenCols: 0});
            this.showToast('Frysta kolumner upplåsta');
           }
          }
         ]
       : []),
      {divider: true},
      {label: '↔ Autoanpassa till kortast möjliga', onSelect: () => this.autoFitColumnWidth(c)},
      ...((sheet.columns?.[String(c)]?.width || 130) !== 130
       ? [{label: 'Återställ kolumnbredd (130 px)', onSelect: () => this.sendOp({type: 'col:update', sheetId: sheet.id, col: c, patch: {width: 130}})}]
       : []),
      {divider: true},
      {label: 'Infoga kolumn till vänster', onSelect: () => this.sendOp({type: 'col:insert', sheetId: sheet.id, atCol: c, count: 1})},
      {label: 'Infoga kolumn till höger', onSelect: () => this.sendOp({type: 'col:insert', sheetId: sheet.id, atCol: c + 1, count: 1})},
      {label: 'Ta bort kolumn', danger: true, onSelect: () => this.sendOp({type: 'col:delete', sheetId: sheet.id, atCol: c, count: 1})}
     ]
    });
   });
  });

  s.querySelectorAll('[data-row-hdr]').forEach(th => {
   th.addEventListener('click', e => {
    if (e.target.closest?.('.a-hdr-plus, .a-row-resize') || !sheet) return;
    const r = Number(th.dataset.rowHdr);
    const maxC = Math.max(0, (sheet.colCount || 10) - 1);
    const hasCtrl = Boolean(e.ctrlKey || e.metaKey);
    if (hasCtrl && !e.shiftKey) {
     this.extraSelections = [...(this.extraSelections || []), {anchor: {...this.selAnchor}, focus: {...this.selFocus}}];
     this.selAnchor = {col: 0, row: r};
     this.selFocus = {col: maxC, row: r};
     this.activeCell = {col: 0, row: r};
    } else if (e.shiftKey) {
     if (!hasCtrl) this.extraSelections = [];
     this.selAnchor = {col: 0, row: this.selAnchor.row};
     this.selFocus = {col: maxC, row: r};
    } else {
     this.extraSelections = [];
     this.selAnchor = {col: 0, row: r};
     this.selFocus = {col: maxC, row: r};
     this.activeCell = {col: 0, row: r};
    }
    this.broadcastCursor();
    this.updateSelectionVisuals();
   });
   th.addEventListener('contextmenu', e => {
    if (!sheet) return;
    e.preventDefault();
    const r = Number(th.dataset.rowHdr);
    const frozenCount = Math.max(0, Number(sheet.frozenRows) || 0);
    const targetFrozen = Math.max(1, Math.min(10, r + 1));
    const curRowH = sheet.rowHeights?.[String(r)] || 29;
    openContextMenu(this.root, {
     x: e.clientX,
     y: e.clientY,
     title: `Rad ${r + 1}`,
     items: [
      {
       label: `←→ Sortera kolumner efter rad ${r + 1} (A–Ö)`,
       onSelect: () => this.sendOp({type: 'sheet:sort', sheetId: sheet.id, axis: 'cols', scope: 'cols', row: r, dir: 'asc'})
      },
      {
       label: `←→ Sortera kolumner efter rad ${r + 1} (Ö–A)`,
       onSelect: () => this.sendOp({type: 'sheet:sort', sheetId: sheet.id, axis: 'cols', scope: 'cols', row: r, dir: 'desc'})
      },
      {
       label: `Sorteringsval för rad ${r + 1}…`,
       onSelect: () => {
        this.setSelection(0, r, false);
        this.sortDraft = {...this.sortDraft, axis: 'cols', scope: 'cols'};
        this.closeAllPopovers();
        this.sortPopOpen = true;
        this.render();
       }
      },
      ...(sheet.sortState ? [{label: '↺ Återgå till normal ordning', onSelect: () => this.sendOp({type: 'sheet:sort', sheetId: sheet.id, dir: 'none'})}] : []),
      {divider: true},
      {label: '↕ Autoanpassa radhöjd', onSelect: () => this.autoFitRowHeight(r)},
      ...(curRowH !== 29
       ? [{label: 'Återställ radhöjd (29 px)', onSelect: () => this.sendOp({type: 'row:update', sheetId: sheet.id, row: r, patch: {height: null}})}]
       : []),
      {divider: true},
      {
       label: `❄️ Frys t.o.m. rad ${targetFrozen}`,
       onSelect: () => {
        this.sendOp({type: 'sheet:setFrozen', sheetId: sheet.id, frozenRows: targetFrozen});
        this.showToast(`Fryst ${targetFrozen} ${targetFrozen === 1 ? 'rad' : 'rader'} överst`);
       }
      },
      ...(frozenCount > 0
       ? [
          {
           label: `Lås upp frysta rader (${frozenCount} st)`,
           onSelect: () => {
            this.sendOp({type: 'sheet:setFrozen', sheetId: sheet.id, frozenRows: 0});
            this.showToast('Frysta rader upplåsta');
           }
          }
         ]
       : []),
      {divider: true},
      {label: 'Infoga rad ovanför', onSelect: () => this.sendOp({type: 'row:insert', sheetId: sheet.id, atRow: r, count: 1})},
      {label: 'Infoga rad nedanför', onSelect: () => this.sendOp({type: 'row:insert', sheetId: sheet.id, atRow: r + 1, count: 1})},
      {label: 'Ta bort rad', danger: true, onSelect: () => this.sendOp({type: 'row:delete', sheetId: sheet.id, atRow: r, count: 1})}
     ]
    });
   });
  });

  s.querySelectorAll('[data-col-resize]').forEach(handle => {
   handle.addEventListener('dblclick', e => {
    e.preventDefault();
    e.stopPropagation();
    this.autoFitColumnWidth(Number(handle.dataset.colResize));
   });
   handle.addEventListener('pointerdown', e => {
    e.preventDefault();
    e.stopPropagation();
    if (!sheet) return;
    const col = Number(handle.dataset.colResize);
    const scale = this.gridZoom || 1;
    const startX = e.clientX;
    const startW = sheet.columns?.[String(col)]?.width || 130;
    const th = handle.closest('.a-col-hdr');
    const colSpec = s.querySelector(`col[data-col-spec="${col}"]`);
    const tableEl = s.querySelector('.a-table');
    const startTableW = tableEl ? parseFloat(tableEl.style.width) || tableEl.offsetWidth || 0 : 0;
    const startScaledW = Math.round(startW * scale);
    let lastW = startW;
    const onMove = mv => {
     lastW = Math.max(36, Math.min(800, Math.round(startW + (mv.clientX - startX) / scale)));
     const scaledW = Math.round(lastW * scale);
     if (colSpec) colSpec.style.width = `${scaledW}px`;
     if (th) {
      th.style.width = `${scaledW}px`;
      th.style.minWidth = `${scaledW}px`;
      th.style.maxWidth = `${scaledW}px`;
     }
     if (tableEl && startTableW > 0) {
      tableEl.style.width = `${Math.max(200, startTableW - startScaledW + scaledW)}px`;
     }
    };
    const onUp = () => {
     globalThis.removeEventListener('pointermove', onMove);
     globalThis.removeEventListener('pointerup', onUp);
     if (lastW !== startW) this.sendOp({type: 'col:update', sheetId: sheet.id, col, patch: {width: lastW}});
    };
    globalThis.addEventListener('pointermove', onMove);
    globalThis.addEventListener('pointerup', onUp);
   });
  });

  s.querySelectorAll('[data-row-resize]').forEach(handle => {
   handle.addEventListener('dblclick', e => {
    e.preventDefault();
    e.stopPropagation();
    this.autoFitRowHeight(Number(handle.dataset.rowResize));
   });
   handle.addEventListener('pointerdown', e => {
    e.preventDefault();
    e.stopPropagation();
    if (!sheet || !canEditArk(this.doc, this.me)) return;
    const row = Number(handle.dataset.rowResize);
    const scale = this.gridZoom || 1;
    const startY = e.clientY;
    const startH = sheet.rowHeights?.[String(row)] || 29;
    const tr = handle.closest('tr.a-row');
    const rowHdr = handle.closest('.a-row-hdr');
    const rowCells = tr ? [...tr.querySelectorAll('.a-cell')] : [];
    let lastH = startH;
    const onMove = mv => {
     lastH = Math.max(24, Math.min(360, Math.round(startH + (mv.clientY - startY) / scale)));
     const scaledH = Math.round(lastH * scale);
     if (tr) {
      tr.style.height = `${scaledH}px`;
      tr.classList.toggle('is-tall-row', lastH > 36);
     }
     if (rowHdr) rowHdr.style.height = `${scaledH}px`;
     for (const td of rowCells) td.style.height = `${scaledH}px`;
    };
    const onUp = () => {
     globalThis.removeEventListener('pointermove', onMove);
     globalThis.removeEventListener('pointerup', onUp);
     if (lastH === startH) return;
     const bounds = this.selectionBounds();
     if (bounds.r2 > bounds.r1 && row >= bounds.r1 && row <= bounds.r2) {
      const rows = Array.from({length: bounds.r2 - bounds.r1 + 1}, (_, i) => bounds.r1 + i);
      this.sendOp({type: 'row:update', sheetId: sheet.id, rows, patch: {height: lastH}});
     } else {
      this.sendOp({type: 'row:update', sheetId: sheet.id, row, patch: {height: lastH}});
     }
    };
    globalThis.addEventListener('pointermove', onMove);
    globalThis.addEventListener('pointerup', onUp);
   });
  });

  // Fill handle on initial render
  s.querySelector('.a-fill-handle')?.addEventListener('pointerdown', e => {
   e.preventDefault();
   e.stopPropagation();
   this.isDraggingFill = true;
   const {c2, r2} = this.selectionBounds();
   this.fillEnd = {col: c2, row: r2};
  });

  // Sheet tabs (inline rename + context menu)
  s.querySelectorAll('[data-sheet-rename]').forEach(inp => {
   const sid = inp.dataset.sheetRename;
   inp.addEventListener('pointerdown', e => e.stopPropagation());
   inp.addEventListener('click', e => e.stopPropagation());
   inp.addEventListener('dblclick', e => e.stopPropagation());
   inp.addEventListener('keydown', e => {
    e.stopPropagation();
    if (e.key === 'Enter') {
     e.preventDefault();
     this.commitSheetTabRename(sid, inp.value);
    } else if (e.key === 'Escape') {
     e.preventDefault();
     this.cancelSheetTabRename();
    }
   });
   inp.addEventListener('blur', () => {
    if (!this._suppressTabRenameBlur) this.commitSheetTabRename(sid, inp.value);
   });
  });

  s.querySelectorAll('[data-sheet-tab]').forEach(btn => {
   const sid = btn.dataset.sheetTab;
   btn.addEventListener('click', e => {
    if (e.target.closest?.('[data-close-sheet], .a-tab-rename-input')) return;
    if (this.editingSheetTabId && this.editingSheetTabId !== sid) this.editingSheetTabId = null;
    if (this.editingChartRangeId) this.editingChartRangeId = null;
    this.selectedChartId = null;
    this.sendOp({type: 'sheet:setActive', sheetId: sid}, {recordUndo: false});
   });
   btn.addEventListener('dblclick', e => {
    if (e.target.closest?.('[data-close-sheet], .a-tab-rename-input')) return;
    e.preventDefault();
    e.stopPropagation();
    this.startSheetTabRename(sid);
   });
   btn.addEventListener('contextmenu', e => {
    e.preventDefault();
    const curSheet = this.doc?.sheets?.[sid];
    if (!curSheet) return;
    openContextMenu(this.root, {
     x: e.clientX,
     y: e.clientY,
     title: `Blad · ${curSheet.name}`,
     items: [
      {label: '✎ Döp om blad…', onSelect: () => this.startSheetTabRename(sid)},
      {label: '+ Nytt blad', onSelect: () => this.sendOp({type: 'sheet:add'}, {recordUndo: false})},
      ...((this.doc?.sheetOrder?.length || 0) > 1
       ? [{divider: true}, {label: 'Ta bort blad', danger: true, onSelect: () => this.sendOp({type: 'sheet:delete', sheetId: sid}, {recordUndo: false})}]
       : [])
     ]
    });
   });
  });
  s.querySelectorAll('[data-grid-zoom]').forEach(btn => {
   btn.addEventListener('click', () => {
    this.setGridZoom(btn.dataset.gridZoom);
   });
  });
  s.querySelectorAll('[data-close-sheet]').forEach(btn => {
   btn.addEventListener('click', e => {
    e.stopPropagation();
    this.sendOp({type: 'sheet:delete', sheetId: btn.dataset.closeSheet}, {recordUndo: false});
   });
  });
  s.querySelector('[data-action="add-sheet"]')?.addEventListener('click', () => {
   this.sendOp({type: 'sheet:add'}, {recordUndo: false});
  });

  // Modal events
  s.querySelectorAll('[data-close-modal]').forEach(el => {
   el.addEventListener('click', () => {
    this.modalKind = null;
    this.render();
   });
  });
  s.querySelector('[data-stop-modal]')?.addEventListener('click', e => e.stopPropagation());
  s.querySelectorAll('[data-restore-cell-hist]').forEach(btn => {
   btn.addEventListener('click', () => {
    const idx = Number(btn.dataset.restoreCellHist);
    const side = btn.dataset.restoreSide === 'to' ? 'to' : 'from';
    const key = this.cellHistoryKey || cellKey(this.activeCell.col, this.activeCell.row);
    const entry = sheet?.cellHistory?.[key]?.[idx];
    if (!sheet || !entry) return;
    const rawVal = safeStr(entry[side]);
    this.modalKind = null;
    this.sendOp({type: 'cell:set', sheetId: sheet.id, key, raw: rawVal});
    this.showToast(`Återställde ${key} (Ctrl+Z ångrar)`);
   });
  });
  s.querySelectorAll('[data-send-to]').forEach(btn => {
   btn.addEventListener('click', () => this.sendSelectionTo(btn.dataset.sendTo, btn.dataset.sendMode || null));
  });
  s.querySelector('[data-save-nr]')?.addEventListener('click', () => {
   const name = s.querySelector('#a-nr-name')?.value?.trim();
   const kind = s.querySelector('#a-nr-kind')?.value || 'range';
   const visibility = s.querySelector('#a-nr-vis')?.value || 'org';
   if (sheet && name) {
    this.sendOp(
     {type: 'range:upsert', sheetId: sheet.id, name, range: this._pendingNamedRange || this.selectionRangeRef(), kind, visibility},
     {recordUndo: false}
    );
    this.modalKind = null;
    this.showToast(`Sparade området "${name}"`);
   }
  });
  s.querySelectorAll('[data-anon-run]').forEach(btn => {
   btn.addEventListener('click', () => {
    const mode = btn.dataset.anonRun === 'copy' ? 'copy' : 'in-place';
    const sh = this.activeSheet();
    const res = anonymizeSheet(this.doc, sh?.id, {mode});
    this.modalKind = null;
    if (res?.ok && res.ops?.length) {
     for (const op of res.ops) this.sendOp(op);
     this.showToast(mode === 'copy' ? 'Skapade anonym kopia som nytt blad' : `Anonymiserade ${res.preview.totalChanges} celler (Ctrl+Z ångrar)`);
    } else {
     this.render();
    }
   });
  });
  s.querySelectorAll('[data-rep-tab]').forEach(btn => {
   btn.addEventListener('click', () => {
    this.reportTab = btn.dataset.repTab;
    this.render();
   });
  });
  s.querySelector('[data-copy-export]')?.addEventListener('click', () => {
   const txt = s.querySelector('.a-modal textarea')?.value || '';
   navigator.clipboard?.writeText?.(txt);
   this.showToast('Exporterad data kopierad!');
  });
  s.querySelector('[data-download-export]')?.addEventListener('click', () => {
   const txt = s.querySelector('.a-modal textarea')?.value || '';
   const ext = this.reportTab === 'md' ? 'md' : this.reportTab;
   const blob = new Blob([txt], {type: 'text/plain;charset=utf-8'});
   const url = URL.createObjectURL(blob);
   const a = document.createElement('a');
   a.href = url;
   a.download = `${(this.doc.title || 'concept-ark').replace(/[^\p{L}\p{N}_-]+/gu, '-')}.${ext}`;
   a.click();
   setTimeout(() => URL.revokeObjectURL(url), 500);
  });
 }

 wireTableAndChartEvents(sheet, evalCells) {
  const s = this.shell;
  if (!s || !sheet) return;

  s.querySelectorAll('[data-tbl-filter]').forEach(btn => {
   btn.addEventListener('click', e => {
    e.stopPropagation();
    const tableId = btn.dataset.tblFilter;
    const col = Number(btn.dataset.tblCol);
    const same = this.activeTableFilterPop?.tableId === tableId && this.activeTableFilterPop?.col === col;
    this.closeAllPopovers();
    this.activeTableFilterPop = same ? null : {tableId, col};
    this.render();
   });
  });
  s.querySelector('[data-tbl-filter-pop]')?.addEventListener('pointerdown', e => e.stopPropagation());
  s.querySelectorAll('[data-tbl-sort-col]').forEach(btn => {
   btn.addEventListener('click', () => {
    const id = btn.dataset.tblSortTbl;
    const col = Number(btn.dataset.tblSortCol);
    const rawDir = btn.dataset.tblSortDir;
    const dir = rawDir === 'none' ? 'none' : rawDir === 'desc' ? 'desc' : 'asc';
    this.activeTableFilterPop = null;
    if (id) this.sendOp({type: 'table:sort', sheetId: sheet.id, tableId: id, col, dir, evaluatedCells: evalCells});
   });
  });
  s.querySelectorAll('[data-tbl-filter-all]').forEach(btn => {
   btn.addEventListener('click', () => {
    const id = btn.dataset.tblFilterAll;
    const col = Number(btn.dataset.tblCol);
    const st = this.getTableFilterState(id);
    delete st.colFilters[col];
    this.render();
   });
  });
  s.querySelectorAll('[data-tbl-filter-none]').forEach(btn => {
   btn.addEventListener('click', () => {
    const id = btn.dataset.tblFilterNone;
    const col = Number(btn.dataset.tblCol);
    const st = this.getTableFilterState(id);
    st.colFilters[col] = new Set();
    this.render();
   });
  });
  s.querySelectorAll('[data-tbl-val-chk]').forEach(chk => {
   chk.addEventListener('change', () => {
    const id = chk.dataset.tblValChk;
    const col = Number(chk.dataset.tblCol);
    const val = chk.dataset.tblVal ?? '';
    const tbl = sheet.tables?.[id];
    if (!tbl) return;
    const st = this.getTableFilterState(id);
    if (!(st.colFilters[col] instanceof Set)) {
     const visAll = getTableRowVisibility(sheet, evalCells, tbl, {query: '', colFilters: {}});
     st.colFilters[col] = new Set(visAll.uniqueValuesByCol.get(col) || []);
    }
    if (chk.checked) st.colFilters[col].add(val);
    else st.colFilters[col].delete(val);
    this.render();
   });
  });

  s.querySelector('[data-charts-toggle]')?.addEventListener('click', () => {
   this.chartsCollapsed = !this.chartsCollapsed;
   this.render();
  });
  s.querySelectorAll('[data-chart-title]').forEach(inp => {
   inp.addEventListener('change', () => {
    const id = inp.dataset.chartTitle;
    const ch = sheet.charts?.[id];
    const title = inp.value.trim();
    if (ch && title) this.sendOp({...ch, type: 'chart:upsert', sheetId: sheet.id, id, chartType: ch.type, title});
   });
  });
  s.querySelectorAll('[data-chart-type]').forEach(btn => {
   btn.addEventListener('click', () => {
    const id = btn.dataset.chartType;
    const ch = sheet.charts?.[id];
    const nextType = btn.dataset.type;
    if (ch && nextType) this.sendOp({...ch, type: 'chart:upsert', sheetId: sheet.id, id, chartType: nextType});
   });
  });
  s.querySelectorAll('[data-chart-expand]').forEach(btn => {
   btn.addEventListener('click', () => {
    const id = btn.dataset.chartExpand;
    this.expandedChartId = this.expandedChartId === id ? null : id;
    this.render();
   });
  });
  s.querySelectorAll('[data-chart-rebind]').forEach(btn => {
   btn.addEventListener('click', () => {
    const id = btn.dataset.chartRebind;
    const ch = sheet.charts?.[id];
    const range = this.selectionRangeRef();
    if (!ch || !range) return;
    this.sendOp({...ch, type: 'chart:upsert', sheetId: sheet.id, id, chartType: ch.type, range});
    this.showToast(`Diagrammet hämtar nu data från ${range}`);
   });
  });
  s.querySelectorAll('[data-chart-deck]').forEach(btn => {
   btn.addEventListener('click', () => this.sendChartToDeck(btn.dataset.chartDeck));
  });
  s.querySelectorAll('[data-chart-copy]').forEach(btn => {
   btn.addEventListener('click', async e => {
    e.stopPropagation();
    const id = btn.dataset.chartCopy;
    const ch = id ? sheet.charts?.[id] : null;
    if (!ch) return;
    const ds = extractChartDataset(this.workingDoc(), sheet.id, ch, {themeId: this.activeThemeId()});
    const tsv = [
     ['Kategori', ...ds.series.map(sr => sr.name)].join('\t'),
     ...ds.labels.map((lbl, li) => [lbl, ...ds.series.map(sr => String(sr.values[li] ?? 0))].join('\t'))
    ].join('\n');
    try {
     await navigator.clipboard?.writeText?.(tsv);
    } catch {
     // Ignorera clipboard-fel
    }
    pushClipboardEntry({
     kind: 'text',
     sourceTool: 'ark',
     sourceTitle: ch.title || 'Diagram',
     preview: `${ch.title || 'Diagram'} (${ch.range || ''})`,
     plainText: tsv
    });
    this.showToast(`Kopierade diagrammet "${ch.title || 'Diagram'}" ✓`);
   });
  });
  const enlargeChart = id => {
   const ch = id ? sheet.charts?.[id] : null;
   if (!ch) return;
   const themeId = this.activeThemeId();
   const ds = extractChartDataset(this.workingDoc(), sheet.id, ch, {themeId});
   const themeMode = getStudioTheme(themeId).mode === 'light' ? 'light' : 'dark';
   const svgHtml = renderChartSvg(ds, {
    type: ch.type,
    width: 960,
    height: 480,
    showValues: ch.showValues !== false,
    themeMode,
    themeId
   });
   openMediaViewer(this.root, {
    svgHtml,
    title: ch.title || 'Diagram',
    caption: `Urval: ${ch.range || ''}`
   });
  };
  s.querySelectorAll('[data-chart-enlarge]').forEach(btn => {
   btn.addEventListener('click', e => {
    e.stopPropagation();
    enlargeChart(btn.dataset.chartEnlarge);
   });
  });
  s.querySelectorAll('[data-chart-del]').forEach(btn => {
   btn.addEventListener('click', () => {
    const id = btn.dataset.chartDel;
    if (this.selectedChartId === id) this.selectedChartId = null;
    if (this.editingChartRangeId === id) this.editingChartRangeId = null;
    if (id) this.sendOp({type: 'chart:delete', sheetId: sheet.id, chartId: id});
   });
  });
  s.querySelectorAll('[data-chart-pick-range]').forEach(btn => {
   btn.addEventListener('click', e => {
    e.stopPropagation();
    const id = btn.dataset.chartPickRange;
    this.selectedChartId = id;
    this.editingChartRangeId = this.editingChartRangeId === id ? null : id;
    this.render();
    if (this.editingChartRangeId === id) {
     requestAnimationFrame(() => this.shell?.querySelector(`[data-chart-range-input="${id}"]`)?.focus?.());
    }
   });
  });
  s.querySelectorAll('[data-chart-body]').forEach(body => {
   body.addEventListener('dblclick', e => {
    e.stopPropagation();
    enlargeChart(body.dataset.chartBody);
   });
   body.addEventListener('click', e => {
    e.stopPropagation();
    const id = body.dataset.chartBody;
    const canEdit = canEditArk(this.doc, this.me);
    const nextEditId = canEdit ? id : this.editingChartRangeId;
    const changed = this.selectedChartId !== id || this.editingChartRangeId !== nextEditId;
    this.selectedChartId = id;
    if (canEdit) this.editingChartRangeId = id;
    if (changed) this.render();
   });
  });
  s.querySelectorAll('[data-chart-pick-done]').forEach(btn => {
   btn.addEventListener('click', e => {
    e.stopPropagation();
    this.editingChartRangeId = null;
    this.isPickingChartRange = false;
    this.render();
   });
  });
  s.querySelectorAll('[data-chart-range-input]').forEach(inp => {
   const id = inp.dataset.chartRangeInput;
   inp.addEventListener('pointerdown', e => e.stopPropagation());
   inp.addEventListener('click', e => e.stopPropagation());
   inp.addEventListener('input', () => {
    const parsed = parseRangeRef(inp.value.trim(), sheet.name);
    if (parsed) {
     this.previewChartRangeLive(id, `${parsed.start.key}:${parsed.end.key}`);
    }
   });
   inp.addEventListener('keydown', e => {
    e.stopPropagation();
    if (e.key === 'Enter') {
     e.preventDefault();
     const ch = sheet.charts?.[id];
     const parsed = parseRangeRef(inp.value.trim(), sheet.name);
     if (ch && parsed) {
      const nextRange = `${parsed.start.key}:${parsed.end.key}`;
      this.editingChartRangeId = null;
      this.sendOp({...ch, type: 'chart:upsert', sheetId: sheet.id, id, chartType: ch.type, range: nextRange});
      this.showToast(`Diagrammets urval uppdaterat till ${nextRange} ✓`);
     } else {
      this.showToast('Ogiltigt cellområde — ange t.ex. A1:C6 eller dra över celler.');
     }
    } else if (e.key === 'Escape') {
     e.preventDefault();
     this.editingChartRangeId = null;
     this.render();
    }
   });
  });
  s.querySelectorAll('[data-chart-placement]').forEach(btn => {
   btn.addEventListener('click', e => {
    e.stopPropagation();
    const id = btn.dataset.chartPlacement;
    const target = btn.dataset.targetPlacement === 'dock' ? 'dock' : 'overlay';
    const ch = sheet.charts?.[id];
    if (!ch) return;
    let extra = {};
    if (target === 'overlay' && (ch.x === undefined || ch.y === undefined)) {
     const colCount = sheet.colCount || 10;
     const rowCount = sheet.rowCount || 25;
     const colLeft = [44];
     for (let c = 0; c < colCount; c++) colLeft.push(colLeft[c] + (sheet.columns?.[String(c)]?.width || 130));
     const rowTop = [28];
     for (let r = 0; r < rowCount; r++) rowTop.push(rowTop[r] + (sheet.rowHeights?.[String(r)] || 29));
     const frame = computeDefaultChartFrame(sheet, ch.range, {colLeft, rowTop});
     extra = {x: frame.x, y: frame.y, width: ch.width || frame.width, height: ch.height || frame.height};
    }
    this.selectedChartId = id;
    this.sendOp({...ch, ...extra, type: 'chart:upsert', sheetId: sheet.id, id, chartType: ch.type, placement: target});
   });
  });
  s.querySelectorAll('[data-chart-drag]').forEach(head => {
   head.addEventListener('dblclick', e => {
    if (e.target.closest?.('input, button, .a-chart-resize')) return;
    e.preventDefault();
    e.stopPropagation();
    enlargeChart(head.dataset.chartDrag);
   });
   head.addEventListener('pointerdown', e => {
    if (e.button !== 0 || e.target.closest?.('input, button, .a-chart-resize')) return;
    e.preventDefault();
    e.stopPropagation();
    const id = head.dataset.chartDrag;
    this.selectedChartId = id;
    s.querySelectorAll('.a-overlay-chart').forEach(el => el.classList.toggle('is-selected', el.dataset.overlayChart === id));
    const ch = sheet.charts?.[id];
    if (ch?.range) this.applyChartRangeHighlight(ch.range);
    if (!canEditArk(this.doc, this.me)) return;
    const card = head.closest('.a-overlay-chart');
    if (!card) return;
    card.classList.add('is-dragging-chart');
    const origLeft = parseFloat(card.style.left) || 0;
    const origTop = parseFloat(card.style.top) || 0;
    this.chartDrag = {
     chartId: id,
     el: card,
     scale: this.gridZoom || 1,
     startX: e.clientX,
     startY: e.clientY,
     origLeft,
     origTop,
     lastX: origLeft,
     lastY: origTop
    };
   });
  });
  s.querySelectorAll('[data-chart-resize]').forEach(handle => {
   handle.addEventListener('pointerdown', e => {
    if (e.button !== 0 || !canEditArk(this.doc, this.me)) return;
    e.preventDefault();
    e.stopPropagation();
    const id = handle.dataset.chartResize;
    const card = handle.closest('.a-overlay-chart');
    if (!card) return;
    this.selectedChartId = id;
    const startW = card.offsetWidth || 440;
    const startH = card.offsetHeight || 270;
    this.chartResize = {
     chartId: id,
     el: card,
     scale: this.gridZoom || 1,
     startX: e.clientX,
     startY: e.clientY,
     startW,
     startH,
     lastW: startW,
     lastH: startH
    };
   });
  });
  s.querySelector('[data-dock-resize]')?.addEventListener('pointerdown', e => {
   if (e.button !== 0) return;
   e.preventDefault();
   e.stopPropagation();
   const startY = e.clientY;
   const startH = this.dockChartHeight || 220;
   const dock = s.querySelector('.a-charts-dock');
   let lastH = startH;
   const onMove = mv => {
    lastH = Math.max(160, Math.min(520, Math.round(startH + (mv.clientY - startY))));
    if (dock) dock.style.setProperty('--a-dock-h', `${lastH}px`);
   };
   const onUp = () => {
    globalThis.removeEventListener('pointermove', onMove);
    globalThis.removeEventListener('pointerup', onUp);
    if (lastH !== startH) {
     this.dockChartHeight = lastH;
     this.render();
    }
   };
   globalThis.addEventListener('pointermove', onMove);
   globalThis.addEventListener('pointerup', onUp);
  });
 }

 applySuggestedEdit(review) {
  if (!review?.targetId || typeof review.suggestedText !== 'string') return false;
  const sep = review.targetId.indexOf(':');
  if (sep < 0) return false;
  const sheetId = review.targetId.slice(0, sep);
  const key = review.targetId.slice(sep + 1);
  const sheet = this.doc?.sheets?.[sheetId];
  if (!sheet) return false;
  const currentRaw = safeStr(sheet.cells?.[key]?.raw);
  const selTxt = safeStr(review.selectedText);
  const nextRaw = selTxt && currentRaw.includes(selTxt) ? currentRaw.replace(selTxt, review.suggestedText) : review.suggestedText;
  return this.sendOp({type: 'cell:set', sheetId, key, raw: nextRaw});
 }
}

if (!globalThis.customElements?.get?.('emergens-ark')) {
 globalThis.customElements?.define?.('emergens-ark', EmergensArk);
}
