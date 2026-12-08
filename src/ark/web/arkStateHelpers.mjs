// Initialtillstånd, DOM-skalbygge och svitkopplingar (docBar, sök, chips, live-ticker, review) för EmergensArk.

import {bindConceptChipInteractions, convertTokenToPlainText} from '../../suite/conceptChips.mjs';
import {createDocumentBarController} from '../../suite/docBar.mjs';
import {createToolFacilitateHooks} from '../../suite/docBarFacilitate.mjs';
import {bindItemMetaBarDelegation} from '../../suite/itemMetaBar.mjs';
import {attachLiveTokenTicker} from '../../suite/liveTokens.mjs';
import {canVoteInLiveWidgets} from '../../suite/liveWidgets.mjs';
import {attachSelectionReviewToolbar} from '../../suite/reviewToolbar.mjs';
import {attachToolStyles} from '../../suite/styleLoader.mjs';
import {applyStudioTheme, createHistoryStack, createSuiteSearchController, loadViewState} from '../../suite/tokens.mjs';
import {DEFAULT_CALC_ROW_PREFS, normalizeCalcRowPrefs} from '../calcRows.mjs';
import {canEditArk} from '../model.mjs';
import {DEFAULT_VIEW_LAYERS, normalizeViewLayers} from '../viewLayers.mjs';

const safeStr = v => (v === null || v === undefined ? '' : String(v));

function colIndexToLetters(colIndex) {
 let idx = Number(colIndex);
 let col = '';
 while (idx >= 0) {
  col = String.fromCharCode(65 + (idx % 26)) + col;
  idx = Math.floor(idx / 26) - 1;
 }
 return col;
}

function buildArkFacilitateContext(host) {
 const doc = host.workingDoc?.() || host.doc;
 const sheet = host.activeSheet?.();
 if (!doc || !sheet) return {};
 const evalCells = host.evaluatedSheet?.(sheet.id)?.cells || {};
 /** @type {Record<string, unknown>} */
 const cells = {};
 /** @type {Record<string, unknown>} */
 const metrics = {};
 for (const [k, cell] of Object.entries(sheet.cells || {})) {
  const ev = evalCells[k];
  const val = ev?.value !== undefined ? ev.value : cell?.raw;
  cells[k] = val;
  if (cell?.kpi && cell?.kpiLabel) metrics[String(cell.kpiLabel).trim()] = val;
 }
 const activeRowNum = Number(host.activeCell?.row ?? 0) + 1;
 for (const [colIdx, colMeta] of Object.entries(sheet.columns || {})) {
  const title = String(colMeta?.title || '').trim();
  const col = colIndexToLetters(colIdx);
  if (!title || !col) continue;
  const key = `${col}${activeRowNum}`;
  if (key in cells) metrics[title] = cells[key];
 }
 return {cells, metrics};
}

function resolveArkFacilitateTargetKey(host, sheet, action) {
 if (action.cellKey && /^[A-Z]{1,3}[1-9]\d{0,3}$/i.test(String(action.cellKey))) {
  return String(action.cellKey).toUpperCase();
 }
 const targetName = String(action.targetId || '')
  .trim()
  .toLowerCase();
 if (targetName) {
  for (const [k, cell] of Object.entries(sheet.cells || {})) {
   if (cell?.kpiLabel && String(cell.kpiLabel).trim().toLowerCase() === targetName) return k;
  }
  const activeRowNum = Number(host.activeCell?.row ?? 0) + 1;
  for (const [colIdx, colMeta] of Object.entries(sheet.columns || {})) {
   if (
    String(colMeta?.title || '')
     .trim()
     .toLowerCase() === targetName
   ) {
    return `${colIndexToLetters(colIdx)}${activeRowNum}`;
   }
  }
 }
 return host.activeCellKey?.() || 'A1';
}

/** Initierar alla standardfält på en ny EmergensArk-instans. */
export function initArkInstanceState(host) {
 host.doc = null;
 host.me = null;
 host.rt = null;
 host.localTheme = null;
 host.themePopOpen = false;
 host.colorPopOpen = false;
 host.sendPopOpen = false;
 host.freezePopOpen = false;
 host.calcPopOpen = false;
 host.viewPopOpen = false;
 host.circuitMode = false;
 host.circuitPan = {x: 24, y: 20};
 host.circuitZoom = 1;
 host.circuitSelectedNodeId = null;
 host._circuitLayout = null;
 host.mergePopOpen = false;
 host.mergePopAnchor = 'toolbar';
 host.mergePopScope = 'populated';
 host.viewLayers = normalizeViewLayers(loadViewState('ark:viewLayers', DEFAULT_VIEW_LAYERS));
 host.calcRowPrefs = normalizeCalcRowPrefs(loadViewState('ark_calc_prefs', DEFAULT_CALC_ROW_PREFS));
 host._defaultCalcRowPrefs = DEFAULT_CALC_ROW_PREFS;
 host._normalizeCalcRowPrefs = normalizeCalcRowPrefs;
 host._fxFocused = false;
 host._fxDirtyKey = null;
 host._fxDraft = null;
 host._suppressFxBlurCommit = false;
 host._fxFocusedBeforeExpand = false;
 host._fxDeferredRenderTimer = null;
 host.ruleDraft = {
  editingId: null,
  op: 'gt',
  value: '0',
  value2: '',
  bg: 'semantic:ok',
  bold: false
 };
 host.quickRuleText = '';
 host.quickRuleError = '';
 host.probPopKey = null;
 host.lockPopKey = null;
 host.lockDraft = null;
 host._scrubState = null;
 host.scrubPreviewDoc = null;
 host.gePopKey = null;
 host._multiverseCache = null;
 host.personalRuleTemplates = loadViewState('ark_rule_templates', []);
 host.linkedFiles = new Map();
 host.modalKind = null;
 host.cellHistoryKey = null;
 host._measureCtx = null;
 host.reportTab = 'html';
 host.saveState = 'saved';
 host.lastSavedAt = null;
 host.docAccess = null;
 host.docBar = null;
 host.docBarEl = null;
 host.toastMsg = '';
 host.toastTimer = null;

 host.activeCell = {col: 0, row: 0};
 host.selAnchor = {col: 0, row: 0};
 host.selFocus = {col: 0, row: 0};
 host.extraSelections = [];
 host.editingKey = null;
 host.editingDraft = '';
 host.isDraggingSel = false;
 host.isDraggingFill = false;
 host.fillEnd = null;
 host.dragFreeze = null;
 host.internalClipboard = null;
 host.quickCalcPop = null;
 host.pendingPlacement = null;
 host.lastPaste = null;
 host.lastFillDrag = null;
 host.lastOverwritten = null;
 host.lastEvictPlacement = null;
 host._evictTabArmed = false;
 host.selectionCleared = false;
 host._organizeSession = null;
 host._pulseKind = '';
 host._pulseKeys = new Set();
 host._pulseTimer = null;
 host.toastAction = null;
 host.acState = null;
 host.smartEqState = null;
 host.formulaPreview = null;
 host.whatIf = null;
 host.whatIfPreviewDoc = null;
 host.goalSeek = null;
 host.goalSeekPreviewDoc = null;
 host.timelineIndex = null;
 host.timelinePlaying = false;
 host.timelineSpeed = 1;
 host.timelinePreviewDoc = null;
 host.timelineChangedKeys = [];
 host.timelineSheetId = null;
 host.timelineOpen = false;
 host._timelineRestoreDraft = null;
 host._timelineTimer = null;
 host._timelineStepsCache = null;
 host.timelineHostEl = null;
 host.timelineBar = null;
 host.mergeNeighborPick = null;
 host.scenarioPopOpen = false;
 host.assertPopOpen = false;
 host.previewProposalId = null;
 host.proposalPreviewDoc = null;
 host.demoSession = null;
 host._demoReturnDoc = null;
 host.sandboxDraftOps = null;
 host.sandboxPreviewDoc = null;
 host.showScenarioDiff = false;
 host.scenarioDraftName = '';
 host.xrayPinned = false;
 host.xrayAltHeld = false;
 host.xrayLens = 'lineage';
 host.xrayPopOpen = false;
 host.xraySensitivityTarget = null;
 host._lastXrayAnalysis = null;
 host.externalUsages = [];
 host._whereUsedFetchedAt = 0;
 host._pointingRef = null;
 host._arrowPick = null;
 host._heldArrowKeys = new Set();

 host.remoteCursors = new Map();
 host._lastCursorSent = 0;
 host._evalCache = null;
 host._mcCache = null;
 host._evalDocRef = null;
 host._searchCtrl = null;
 host._searchCursor = 0;
 host._pendingNamedRange = null;
 host._detachRefPicker = null;
 host._detachCellRefPicker = null;
 host._graphCatalog = null;
 host._activeImpulses = null;
 host._impulseFadeTimer = null;
 host._impulseClearTimer = null;
 host.dismissedTableBarId = null;
 host._patternConfirmEl = null;
 host._patternConfirmNav = null;
 host._suppressEditorBlurCommit = false;
 host.tableFilters = new Map();
 host.activeTableFilterPop = null;
 host.chartsCollapsed = false;
 host.expandedChartId = null;
 host.selectedChartId = null;
 host.editingChartRangeId = null;
 host.chartPickMode = 'replace';
 host.isPickingChartRange = false;
 host.chartPickAnchor = null;
 host.chartPickFocus = null;
 host.chartDrag = null;
 host.chartResize = null;
 host.dockChartHeight = 220;
 host.tableSmartPopId = null;
 host.tableTotalFnPop = null;
 host.sortPopOpen = false;
 host.sortDraft = {
  axis: 'rows',
  scope: 'rows',
  keepHeaderRow: true,
  keepHeaderCol: false
 };
 host.editingColHeader = null;
 host._suppressColRenameBlur = false;
 host.editingSheetTabId = null;
 host._suppressTabRenameBlur = false;
 host.gridZoom = 1;
 host.fxExpanded = false;
 host._applyingLocalOp = false;
 host._lastDocSig = '';
 host._renderedTableBarId = undefined;
 host._liveUpdatedKeys = new Set();
 host._livePulseTimer = null;
 host._lastCopyRecord = null;
}

/** Skapar Shadow DOM-ramen, dokumentlisten, historik och sökning en gång. */
export function initArkShellOnce(host) {
 host._initialized = true;
 host.frameEl = document.createElement('div');
 host.frameEl.className = 'a-frame';
 host.docBarEl = document.createElement('div');
 host.docBarEl.className = 'suite-docbar';
 host.shell = document.createElement('div');
 host.shell.className = 'ark has-docbar is-loading';
 host.shell.tabIndex = 0;
 host.timelineHostEl = document.createElement('div');
 host.timelineHostEl.className = 'a-timeline-host';
 host.frameEl.append(host.docBarEl, host.shell, host.timelineHostEl);
 host.root.append(host.frameEl);
 applyStudioTheme([host, host.frameEl, host.shell, host.docBarEl, host.timelineHostEl], host.activeThemeId?.() || host.getAttribute?.('theme') || 'space');
 attachToolStyles(host.root, {
  hrefs: [new URL('../../suite/suite.css', import.meta.url).href, new URL('./ark.css', import.meta.url).href],
  hostCss: ':host{min-height:0;overflow:hidden}.a-frame{display:flex;flex-direction:column;width:100%;height:100%;min-height:0;overflow:hidden}',
  revealEl: host.shell
 });
 host.docBar = createDocumentBarController({
  mountEl: host.docBarEl,
  popoverHostEl: host.root,
  tool: 'ark',
  getRoomId: () => host.roomId,
  getServer: () => host.server,
  getAdminKey: () => host.getAttribute('admin-key') || localStorage.getItem(`emergens.board.admin.${host.roomId}`) || '',
  getTicket: () => host.getAttribute('ticket') || '',
  getTitle: () => host.doc?.title || 'Concept | Ark',
  getAccess: () => host.docAccess,
  getSaveState: () => host.saveState || 'saved',
  getShareUrl: () => host.getAttribute('share-url') || '',
  isAdmin: () => host.me?.role === 'admin',
  onRename: title => {
   if (!host.canMutateDoc()) {
    if (host.isTimeTraveling()) host.showTimeTravelReadOnlyToast();
    return;
   }
   if (title && title !== host.doc?.title) host.sendOp({type: 'ark:setTitle', title});
  },
  onExport: () => {
   host.modalKind = 'report';
   host.render();
  },
  onAccessChanged: access => {
   host.docAccess = access;
   host.docBar?.sync();
  },
  onToast: msg => host.showToast(msg),
  ...createToolFacilitateHooks({
   getDoc: () => host.workingDoc?.() || host.doc,
   setDocFacilitate: nextFac => {
    if (host.doc) host.doc = {...host.doc, facilitate: nextFac};
    if (host.demoSession?.docs?.ark) host.demoSession.docs.ark = {...host.demoSession.docs.ark, facilitate: nextFac};
    if (host.demoSession) host.demoSession.facilitate = nextFac;
   },
   canControl: () => Boolean(host.isAdmin),
   getContext: () => buildArkFacilitateContext(host),
   onLockEditing: locked => {
    if (host.doc) host.sendOp({type: 'ark:setPermissions', editMode: locked ? 'admin' : 'collab'}, {recordUndo: false});
   },
   onSyncTimer: timer => {
    if (!host.doc) return;
    const nextTimer = timer?.running && timer.endsAt ? {endsAt: timer.endsAt, durationMs: timer.durationMs || 0, label: timer.label || ''} : null;
    host.sendOp({type: 'ark:setTimer', timer: nextTimer}, {recordUndo: false});
   },
   onSetCell: action => {
    const sh = host.activeSheet?.();
    if (!sh) return;
    const key = resolveArkFacilitateTargetKey(host, sh, action);
    host.sendOp({type: 'cell:set', sheetId: sh.id, key, raw: String(action.value ?? '')});
   },
   onRollDice: () => {
    if (host.doc) host.sendOp({type: 'ark:rerollSeed', all: true}, {recordUndo: false});
    host.showToast('Tärning slagen');
   },
   onPingMention: action => {
    host.dispatchEvent(
     new CustomEvent('concept-chat-ping', {
      bubbles: true,
      composed: true,
      detail: {target: action.targetId || '@alla', message: action.message || '', sourceLabel: 'Ark'}
     })
    );
    host.showToast(`Omnämnande: ${action.targetId || '@alla'}`);
   },
   onToast: msg => host.showToast(msg),
   onAfterChange: () => {
    host._evalDocRef = null;
    if (host.doc) host.render();
    else host.docBar?.sync();
   }
  })
 });
 host.history = createHistoryStack(60);
 host.ensureLiveRegion();
 host._searchCtrl = createSuiteSearchController({
  mountEl: host.root,
  placeholder: 'Sök celler, formler, KPI eller fel…',
  types: [
   {id: 'all', label: 'Alla'},
   {id: 'formula', label: 'Formler'},
   {id: 'number', label: 'Tal'},
   {id: 'kpi', label: 'KPI'},
   {id: 'error', label: 'Fel'}
  ],
  getPeople: () => host.getSearchPeople(),
  onChange: () => {
   host._searchCursor = 0;
   host.applySearchState();
  },
  onStepMatch: idx => host.focusSearchMatch(idx),
  onClose: () => host.applySearchState()
 });
}

/** Kopplar koncept-chips och granskningsrad med automatisk cleanup via ConceptToolElement. */
export function attachArkSuiteIntegrations(host) {
 host._detachChips = bindConceptChipInteractions(host.root, {
  getCatalog: () => host._graphCatalog,
  canEdit: () => host.canMutateDoc(),
  allowPollVote: () => canVoteInLiveWidgets(host.doc, host.me),
  getWidgetState: id => host.getWidgetStateValue(id),
  getRoomTimer: id => host.getRoomTimerValue(id),
  getRoomContext: () => host.getRoomContextValue(),
  onWidgetAction: act => host.handleWidgetAction(act),
  onNavigateRoom: roomId =>
   roomId &&
   host.dispatchEvent(
    new CustomEvent('concept-open-room', {
     bubbles: true,
     composed: true,
     detail: {roomId}
    })
   ),
  onOpenView: view =>
   host.dispatchEvent(
    new CustomEvent('concept-open-view', {
     bubbles: true,
     composed: true,
     detail: {view}
    })
   ),
  onConvertToText: ({chipEl, raw, plain}) => {
   const sheet = host.activeSheet();
   const key = /** @type {HTMLElement | null} */ (chipEl?.closest?.('.a-cell[data-key]'))?.dataset?.key || host.activeCellKey();
   if (!sheet || !key) return;
   const curRaw = safeStr(sheet.cells?.[key]?.raw);
   const nextRaw = convertTokenToPlainText(curRaw, raw, plain);
   if (nextRaw !== curRaw) {
    host.sendOp({type: 'cell:set', sheetId: sheet.id, key, raw: nextRaw});
    host.showToast(`Konverterade till text: ${plain}`);
   }
  },
  onUpdateToken: ({chipEl, oldRaw, newRaw, occurrence}) => {
   if (!oldRaw || oldRaw === newRaw) return;
   const sheet = host.activeSheet();
   const key = /** @type {HTMLElement | null} */ (chipEl?.closest?.('.a-cell[data-key]'))?.dataset?.key || host.activeCellKey();
   if (!sheet || !key || !canEditArk(host.doc, host.me)) return;
   const curRaw = safeStr(sheet.cells?.[key]?.raw);
   const nextRaw = convertTokenToPlainText(curRaw, oldRaw, newRaw, occurrence);
   if (nextRaw !== curRaw) host.sendOp({type: 'cell:set', sheetId: sheet.id, key, raw: nextRaw});
  },
  onPingPerson: payload => {
   const sheet = host.activeSheet();
   const key = host.activeCellKey();
   host.dispatchEvent(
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
 host.trackCleanup(() => {
  host._detachChips?.();
  host._detachChips = null;
 });

 host._detachReviewToolbar = attachSelectionReviewToolbar(host.root, {
  tool: 'ark',
  hostEl: host,
  getRoomId: () => host.roomId,
  getTargetForSelection: sel => {
   if (host.editingKey) return null;
   if (sel.anchorEl?.closest?.('.a-cell-editor, .a-fx-input')) return null;
   if (!sel.anchorEl?.closest?.('.a-cell')) return null;
   const sheet = host.activeSheet();
   const key = host.activeCellKey();
   if (!sheet || !key) return null;
   const cell = sheet.cells?.[key];
   return {
    targetType: 'ark_cell',
    targetId: `${sheet.id}:${key}`,
    anchorLabel: `Ark · ${sheet.name} · ${key}`,
    authorName: cell?.updatedByName || cell?.updatedBy || null,
    authorId: cell?.updatedById || null,
    currentUserName: host.me?.name || null,
    currentUserId: host.me?.id || null
   };
  }
 });
 host.trackCleanup(() => {
  host._detachReviewToolbar?.();
  host._detachReviewToolbar = null;
 });

 const detachItemMeta = bindItemMetaBarDelegation(host.root, {
  getPopoverHost: () => host.root,
  getActorId: () => host.me?.id || 'local',
  getActorRole: () => host.me?.role || 'member',
  canEdit: () => host.canMutateDoc() && Boolean(host.activeSheet()?.allowReactions),
  isReadOnly: () => host.isTimeTraveling(),
  getCatalog: () => host._graphCatalog,
  getWidgetState: id => host.getWidgetStateValue(id),
  getRoomTimer: id => host.getRoomTimerValue(id),
  getRoomContext: () => host.getRoomContextValue(),
  onWidgetAction: act => host.handleWidgetAction(act),
  getMeta: targetId => {
   const sh = host.activeSheet();
   if (!sh) return null;
   return targetId.startsWith('row:') ? sh.rowMeta?.[targetId.slice(4)] : sh.cellMeta?.[targetId.slice(5)];
  },
  onOp: op => {
   const sh = host.activeSheet();
   if (!sh || host.isTimeTraveling() || !host.canMutateDoc() || !sh.allowReactions) return null;
   const tid = String(op.targetId || '');
   if (tid.startsWith('row:')) host.sendOp({...op, sheetId: sh.id, row: Number(tid.slice(4))});
   else host.sendOp({...op, sheetId: sh.id, key: tid.slice(5)});
   const nextSh = host.activeSheet();
   return tid.startsWith('row:') ? nextSh?.rowMeta?.[tid.slice(4)] : nextSh?.cellMeta?.[tid.slice(5)];
  }
 });
 host.trackCleanup(detachItemMeta);
}
