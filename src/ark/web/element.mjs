// Webbkomponent <emergens-ark>: Concept | Ark — realtidskalkyl med tangentbordsförst rutnät,
// multi-cell-markering, Excel/CSV copy-paste, säker formelmotor, kolumntyper, live-markörer & Magic Finder.

import {isFacilitateEditingLocked} from '../../core/facilitate.mjs';
import {parseArkCellHash} from '../../core/layerSecurity.mjs';
import {clearActiveClipboardTool, markActiveClipboardTool} from '../../suite/clipboardHistory.mjs';
import {COMMAND_COLLECT_EVENT} from '../../suite/commands.mjs';
import {attachPointerMotionGuard} from '../../suite/hoverIntent.mjs';
import {attachLiveTokenTicker} from '../../suite/liveTokens.mjs';
import {openMediaViewer} from '../../suite/mediaViewer.mjs';
import {openShortcutsModal} from '../../suite/shortcutsModal.mjs';
import {coalesceHostToast} from '../../suite/toastCoalescer.mjs';
import {bridgeAddonsToCommandPalette} from '../../suite/toolAddonHost.mjs';
import {
 applyStudioTheme,
 bindHistoryShortcuts,
 escHtml,
 getThemePalette,
 loadViewState,
 normalizeStudioThemeId,
 renderThemeBackdrop,
 renderWatermarkMarkup,
 saveViewState
} from '../../suite/tokens.mjs';
import {ConceptToolElement, defineCustomElementOnce} from '../../suite/toolElementBase.mjs';
import {anonymizeWorkbookInMemory} from '../anonymize.mjs';
import {collectWorkbookAssertions} from '../assertions.mjs';
import {
 DEFAULT_CALC_ROW_PREFS,
 analyzeSheetFormulaRows,
 computeCalcHiddenRows,
 isFormulaRaw,
 normalizeCalcRowPrefs,
 resolveEffectiveCalcDisplay
} from '../calcRows.mjs';
import {computeImpulseEdges} from '../deps.mjs';
import {getDemoEvalOptions, parseDemoQueryParam} from '../demoGallery.mjs';
import {cellKey, parseCellKey} from '../formula.mjs';
import {applyArkOp, canEditArk, createArkState} from '../model.mjs';
import {evaluateMultiverseWorkbook} from '../multiverse.mjs';
import {evaluateWorkbookWithMonteCarlo} from '../probabilistic.mjs';
import {computeReverseImpulseEdges} from '../reverseSolve.mjs';
import {computeScenarioDiff} from '../scenarios.mjs';
import {findSmartObjectCellKeysForWidget} from '../smartObjects.mjs';
import {getArkTimeline} from '../timeline.mjs';
import {analyzeSheetUnits} from '../units.mjs';
import {normalizeViewLayers} from '../viewLayers.mjs';
import {registerArkAddons} from './arkAddons.mjs';
import {installArkPrototype} from './arkPrototype.mjs';
import {attachArkSuiteIntegrations, initArkInstanceState, initArkShellOnce} from './arkStateHelpers.mjs';
import {wireChartEvents} from './chartController.mjs';
import {renderChartsDockHtml} from './chartRenderer.mjs';
import {mountCircuitView, updateCircuitImpulses} from './circuitView.mjs';
import {clearDeferredFxRender, handleShellFxPointerDown, wireFxAndCellEditorEvents} from './editorController.mjs';
import {wireGridAndSheetEvents} from './gridEventsController.mjs';
import {renderGridStageHtml} from './gridRenderer.mjs';
import {renderModalHtml, wireModalEvents} from './modalRenderer.mjs';
import {renderActivePopoversHtml} from './popoverRenderer.mjs';
import {buildInverseOp, connectArkRealtime, docVisualSig, fetchArkExternalUsages, isUndoableOp, loadArkGraphCatalog} from './realtimeSync.mjs';
import {renderWidgetModeHtml} from './scenarioController.mjs';
import {wireTableFilterEvents} from './tableController.mjs';
import {wireTableSmartPopoverEvents} from './tableSmartPopover.mjs';
import {createTimelineBarController} from './timelineBar.mjs';
import {wireToolbarAndPopoverEvents} from './toolbarEventsController.mjs';
import {renderBannersHtml, renderBottomBarsHtml, renderFxBarHtml, renderStatsHtml, renderTopbarHtml, resolveSortToolbarInfo} from './toolbarRenderer.mjs';

const POPOVER_KEEP_SELECTOR =
 '[data-color-pop], [data-theme-pop], [data-send-pop], [data-freeze-pop], [data-calc-pop], [data-xray-pop], [data-sort-pop], [data-assert-pop], [data-prob-pop], [data-lock-pop], [data-cell-lock], [data-circuit-lock], [data-ge-pop], [data-view-pop], [data-merge-pop], [data-tbl-filter-pop], [data-tbl-filter], [data-tbl-smart-pop], [data-tbl-total-fn-pop], [data-table-smart-trigger], [data-tbl-total-fn-btn], .a-scenario-pop, .a-qcalc-pop, .a-table-bar, .c-meta-pop, .c-hover-card, [data-action="color-pop"], [data-action="theme-pop"], [data-action="send-pop"], [data-action="freeze-pop"], [data-action="calc-pop"], [data-action="xray-pop"], [data-action="sort-pop"], [data-action="scenario-pop"], [data-action="assert-pop"], [data-action="view-pop"], [data-action="merge-cells"], [data-prob-inspect], [data-ge-open], [data-circuit-ge], [data-quick-fn]';

/** @typedef {import('../../types/ark.d.mts').EmergensArkHost} EmergensArkHost */

export class EmergensArk extends ConceptToolElement {
 constructor() {
  super({shadowMode: 'open'});
  initArkInstanceState(this);
 }

 static get observedAttributes() {
  return ['room', 'theme', 'surface', 'template', 'in-studio', 'name', 'mode', 'demo-anonymize'];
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
  const host = /** @type {EmergensArkHost} */ (/** @type {unknown} */ (this));
  return host.me?.role === 'admin' || !host.rt;
 }

 get inStudio() {
  return this.hasAttribute('in-studio');
 }

 /** @this {EmergensArkHost} */
 connectedCallback() {
  if (!this._initialized) {
   initArkShellOnce(this);
  }

  const signal = this.createLifecycleAbortSignal();
  this.timelineBar = createTimelineBarController({
   mountEl: this.timelineHostEl,
   onScrub: idx => this.setTimelineStep(idx, {stopPlay: true}),
   onStep: delta => this.stepTimeline(delta),
   onTogglePlay: () => this.toggleTimelinePlayback(),
   onCycleSpeed: () => this.cycleTimelineSpeed(),
   onJumpStart: () => this.setTimelineStep(0, {stopPlay: true}),
   onJumpEnd: () =>
    this.setTimelineStep(getArkTimeline(this.doc).totalSteps, {
     stopPlay: true
    }),
   onRestoreHere: () => this.requestRestoreTimelineStep(),
   onExit: () => this.exitTimeTravel()
  });
  this.trackCleanup(() => {
   this.timelineBar?.destroy?.();
   this.timelineBar = null;
  });

  this.trackCleanup(
   bindHistoryShortcuts(this.shell, {
    onUndo: () => this.undo(),
    onRedo: () => this.redo(),
    onSave: () => this.saveNow()
   })
  );
  attachArkSuiteIntegrations(this);
  this.trackCleanup(registerArkAddons());
  this.trackCleanup(
   bridgeAddonsToCommandPalette(this, () => {
    const docRecord = /** @type {Record<string, unknown> | null} */ (/** @type {unknown} */ (this.doc));
    return {
     tool: 'ark',
     documentId: this.roomId || null,
     canEdit: canEditArk(this.doc, this.me),
     audienceView: Boolean(this.hasAttribute('demo-anonymize') || docRecord?.audienceView),
     capabilities: this.isAdmin ? ['facilitate'] : [],
     doc: docRecord,
     dispatchOp: op => this.sendOp(op),
     toast: msg => this.showToast(msg),
     extra: {sheetId: this.activeSheet()?.id || 'sheet_1', cellKey: this.activeCellKey(), col: String(this.activeCell?.col ?? 0)}
    };
   })
  );

  this._liveTicker?.disconnect?.();
  this._liveTicker = attachLiveTokenTicker(this.root, {
   getWidgetState: id => this.getWidgetStateValue(id),
   getRoomTimer: id => this.getRoomTimerValue(id),
   getRoomContext: () => this.getRoomContextValue(),
   onTick: stats => this.handleLiveObjectTick(stats)
  });
  this.trackCleanup(() => {
   this._liveTicker?.disconnect?.();
   this._liveTicker = null;
  });

  this.addEventListener(COMMAND_COLLECT_EVENT, e => this.handleCommandCollect(e), {signal});
  this.addEventListener(
   'concept-command-action',
   e => {
    if (/** @type {CustomEvent<{ action?: string }>} */ (e).detail?.action === 'open-shortcuts') {
     e.preventDefault();
     this.openShortcutsModal();
    }
   },
   {signal}
  );
  this.shell?.addEventListener?.('pointerdown', e => this.handleShellPointerDown(e), {signal});
  this.addEventListener('focusin', () => markActiveClipboardTool(this), {
   signal
  });
  this.root.addEventListener('focusin', () => markActiveClipboardTool(this), {
   signal
  });
  globalThis.addEventListener('keydown', e => this.handleHostKeyDown(e), {
   signal,
   capture: true
  });
  globalThis.addEventListener('keyup', e => this.handleHostKeyUp(e), {
   signal,
   capture: true
  });
  globalThis.addEventListener(
   'blur',
   () => {
    this._altTapClean = false;
    this.resetTransientDragState();
    this.clearXrayHold();
   },
   {
    signal
   }
  );
  globalThis.document?.addEventListener?.(
   'visibilitychange',
   () => {
    if (document.hidden) {
     this._altTapClean = false;
     this.resetTransientDragState();
     this.clearXrayHold();
    }
   },
   {signal}
  );
  globalThis.addEventListener('copy', e => this.handleCopyEvent(e), {
   signal,
   capture: true
  });
  globalThis.addEventListener('cut', e => this.handleCutEvent(e), {
   signal,
   capture: true
  });
  globalThis.addEventListener('paste', e => this.handlePasteEvent(e), {
   signal,
   capture: true
  });
  globalThis.addEventListener('pointermove', e => this.handleGlobalPointerMove(e), {signal});
  globalThis.addEventListener('pointerup', () => this.handleGlobalPointerUp(), {signal});
  globalThis.addEventListener('pointercancel', () => this.resetTransientDragState(), {signal});
  globalThis.addEventListener('pointerdown', e => this.handleGlobalPointerDown(e), {signal, capture: true});
  globalThis.addEventListener('hashchange', () => this.applyCellHashFromLocation(), {signal});

  this._detachMotionGuard?.();
  this._detachMotionGuard = attachPointerMotionGuard(this.shell);
  this.trackCleanup(() => {
   this._detachMotionGuard?.();
   this._detachMotionGuard = null;
  });

  const urlDemoId = !this.inStudio ? parseDemoQueryParam(globalThis.location?.search || '') || (this.roomId === 'demo' ? 'timer-impulse-factory' : null) : null;
  if (urlDemoId && !this.doc) {
   this.launchDemoSandbox(urlDemoId);
   return;
  }
  if (this.roomId && !this.rt) this.connect();
  else if (!this.doc) this.initLocalDoc();
  else this.render();
  this.applyCellHashFromLocation();
  void this.loadGraphCatalog();
 }

 /** @this {EmergensArkHost} */
 disconnectedCallback() {
  clearActiveClipboardTool(this);
  clearTimeout(this.toastTimer);
  clearTimeout(this._pulseTimer);
  clearTimeout(this._livePulseTimer);
  clearTimeout(this._impulseFadeTimer);
  clearTimeout(this._impulseClearTimer);
  clearInterval(this._timelineTimer);
  this._timelineTimer = null;
  cancelAnimationFrame(this._impulseRafId);
  this._impulseRafId = 0;
  this.closePatternConfirmPopover?.();
  this._detachRefPicker?.();
  this._detachRefPicker = null;
  this._detachCellRefPicker?.();
  this._detachCellRefPicker = null;
  this._heldArrowKeys.clear();
  clearDeferredFxRender(this);
  if (this.editingKey) this.commitInlineEdit(false);
  if (this._fxDirtyKey) this.commitFxEdit();
  this.clearFxDirtyState();
  this.runLifecycleCleanups();
  this.docBar?.destroy?.();
  this.docBar = null;
  this.rt?.close?.();
  this.rt = null;
 }

 /** @this {EmergensArkHost} */
 attributeChangedCallback(name, oldVal, newVal) {
  if (name === 'room' && oldVal !== newVal && this.isConnected) {
   if (newVal) this.connect();
   else this.initLocalDoc();
   return;
  }
  if (name === 'theme' && oldVal !== newVal) {
   this.localTheme = newVal === null ? null : normalizeStudioThemeId(newVal);
   const resolved = this.activeThemeId();
   applyStudioTheme([this, this.frameEl, this.shell, this.docBarEl, this.timelineHostEl], resolved);
  }
  if ((name === 'theme' || name === 'surface' || name === 'mode' || name === 'demo-anonymize') && this.doc && !this.isEditingFocusedElement()) {
   this._demoCache = null;
   this.render();
  }
 }

 /** @this {EmergensArkHost} */
 initLocalDoc() {
  this.me = {
   id: 'local',
   name: this.getAttribute('name') || 'Jag',
   role: 'admin',
   color: '#38bdf8'
  };
  this.doc = createArkState({
   id: this.roomId || 'ark_local',
   theme: this.getAttribute('theme') || 'space',
   template: this.getAttribute('template') || 'blank'
  });
  const globalCalc = loadViewState('ark_calc_prefs', DEFAULT_CALC_ROW_PREFS);
  const roomCalc = this.roomId ? loadViewState(this.roomId, {})?.calcRowPrefs : null;
  this.calcRowPrefs = normalizeCalcRowPrefs(roomCalc || globalCalc);
  this.saveState = 'local';
  this.clearFxDirtyState();
  this.render();
  this.emitSourceUpdated();
 }

 connect() {
  return connectArkRealtime(this);
 }
 loadGraphCatalog() {
  return loadArkGraphCatalog(this);
 }
 fetchExternalUsages() {
  return fetchArkExternalUsages(this);
 }
 docVisualSig(doc) {
  return docVisualSig(doc);
 }
 isUndoableOp(op) {
  return isUndoableOp(op);
 }
 buildInverseOp(prevDoc, op) {
  return buildInverseOp(prevDoc, op);
 }

 /** @this {EmergensArkHost} */
 activeThemeId() {
  if (this.inStudio || this.dataset.view === 'embedded') {
   return normalizeStudioThemeId(this.localTheme || this.getAttribute('theme') || this.doc?.theme || 'space');
  }
  return normalizeStudioThemeId(this.localTheme || this.doc?.theme || this.getAttribute('theme') || 'space');
 }

 /** @this {EmergensArkHost} */
 setThemeInstant(id) {
  const normalized = normalizeStudioThemeId(id);
  this.localTheme = normalized;
  this.themePopOpen = false;
  applyStudioTheme(this, normalized);
  if (this.frameEl) applyStudioTheme(this.frameEl, normalized);
  if (this.shell) applyStudioTheme(this.shell, normalized);
  if (this.docBarEl) applyStudioTheme(this.docBarEl, normalized);
  if (this.timelineHostEl) applyStudioTheme(this.timelineHostEl, normalized);
  this.dispatchEvent(
   new CustomEvent('studio-theme-change', {
    bubbles: true,
    composed: true,
    detail: {theme: normalized}
   })
  );
  if (this.isAdmin && this.doc) this.sendOp({type: 'ark:setTheme', theme: normalized}, {recordUndo: false});
  this.render();
 }

 /** @this {EmergensArkHost} */
 activeSheet() {
  const srcDoc = this.workingDoc();
  if (!srcDoc) return null;
  const sid = srcDoc.activeSheetId && srcDoc.sheets?.[srcDoc.activeSheetId] ? srcDoc.activeSheetId : srcDoc.sheetOrder?.[0];
  return srcDoc.sheets?.[sid] || null;
 }

 /** @this {EmergensArkHost} */
 activeCellKey() {
  return cellKey(this.activeCell.col, this.activeCell.row);
 }

 /** @this {EmergensArkHost} */
 isDemoAnonymized() {
  const attr = this.getAttribute('demo-anonymize');
  return (this.hasAttribute('demo-anonymize') && attr !== '0' && attr !== 'false') || Boolean(this.doc?.demoAnonymized);
 }

 /** @this {EmergensArkHost} */
 isTimeTraveling() {
  return this.timelineIndex !== null || Boolean(this.timelinePlaying);
 }

 /** @this {EmergensArkHost} */
 canMutateDoc() {
  return Boolean(
   this.doc &&
    canEditArk(this.doc, this.me) &&
    (!isFacilitateEditingLocked(this.doc) || this.me?.role === 'admin') &&
    !this.isDemoAnonymized() &&
    !this.isTimeTraveling() &&
    !this.previewProposalId
  );
 }

 /** @this {EmergensArkHost} */
 showTimeTravelReadOnlyToast() {
  this.showToast('Skrivskyddat läge (tidsresa) — klicka "Återgå till nuet" för att redigera.');
 }

 /** @this {EmergensArkHost} */
 workingDoc() {
  const base =
   this.timelinePreviewDoc ||
   this.scrubPreviewDoc ||
   this.goalSeekPreviewDoc ||
   this.whatIfPreviewDoc ||
   this.proposalPreviewDoc ||
   this.sandboxPreviewDoc ||
   this.doc;
  if (!base || !this.isDemoAnonymized()) return base;
  if (this._demoCache && this._demoCache.src === base) return this._demoCache.out;
  const out = anonymizeWorkbookInMemory(base, {
   seed: `demo_live_${base.id || 'ark'}`
  });
  this._demoCache = {src: base, out};
  return out;
 }

 /** @this {EmergensArkHost} */
 activeNamedRanges() {
  return Object.values(this.activeSheet()?.namedRanges || {});
 }

 /** @this {EmergensArkHost} */
 evaluatedWorkbook() {
  const srcDoc = this.workingDoc();
  if (this._evalDocRef !== srcDoc) {
   this._evalDocRef = srcDoc;
   if (srcDoc) {
    const demoOpts = this.demoSession ? getDemoEvalOptions(this.demoSession) : {};
    const evalOpts = {now: new Date(), roomContext: this.getRoomContextValue(), ...demoOpts};
    const res = evaluateWorkbookWithMonteCarlo(srcDoc, evalOpts);
    this._evalCache = {sheets: res.sheets};
    this._mcCache = res.mc;
    this._multiverseCache = evaluateMultiverseWorkbook(srcDoc, evalOpts);
   } else {
    this._evalCache = {sheets: {}};
    this._mcCache = null;
    this._multiverseCache = null;
   }
  }
  return this._evalCache;
 }

 /** @this {EmergensArkHost} */
 probDistForCell(sheetId = null, key = '') {
  this.evaluatedWorkbook();
  const sid = sheetId || this.activeSheet()?.id;
  return sid && key ? this._mcCache?.bySheet?.[sid]?.[key] || null : null;
 }

 /** @this {EmergensArkHost} */
 multiverseForCell(sheetId = null, key = '') {
  this.evaluatedWorkbook();
  const sid = sheetId || this.activeSheet()?.id;
  return sid && key ? this._multiverseCache?.bySheet?.[sid]?.[key] || null : null;
 }

 /** @this {EmergensArkHost} */
 evaluatedSheet(sheetId = null) {
  const sid = sheetId || this.activeSheet()?.id;
  return this.evaluatedWorkbook().sheets?.[sid] || {cells: {}};
 }

 /** @this {EmergensArkHost} */
 sendOp(op, {recordUndo = true, skipRender = false, fromLiveSync = false} = {}) {
  if (!this.doc) return false;
  if (this.isTimeTraveling() && op?.type !== 'sheet:setActive' && op?.type !== 'ark:setTheme') {
   this.showTimeTravelReadOnlyToast();
   return false;
  }
  if (this.previewProposalId && op?.type !== 'sheet:setActive' && op?.type !== 'ark:setTheme' && !String(op?.type || '').startsWith('proposal:')) {
   this.showToast('Förhandsvisning av förslag — klicka Verkställ eller Stäng för att redigera.');
   return false;
  }
  if (this.isDemoAnonymized() && op?.type !== 'sheet:setActive' && op?.type !== 'ark:setTheme') {
   this.showToast('Stäng av Anonymt demoläge för att redigera riktiga data.');
   return false;
  }
  if (Array.isArray(this.sandboxDraftOps) && op?.type !== 'sheet:setActive' && op?.type !== 'ark:setTheme' && !String(op?.type || '').startsWith('proposal:')) {
   const actor = this.me || {id: 'local', name: 'Jag', role: 'admin'};
   const baseSandbox = this.sandboxPreviewDoc || this.doc;
   const nextSandbox = applyArkOp(baseSandbox, op, actor, {
    skipEditLog: true
   });
   if (nextSandbox === baseSandbox) return false;
   if (['sheet:add', 'sheet:delete', 'sheet:duplicate'].includes(op?.type)) {
    this.clearFxDirtyState();
   }
   this.sandboxDraftOps.push(structuredClone(op));
   this.sandboxPreviewDoc = nextSandbox;
   this._evalCache = null;
   this._mcCache = null;
   this._multiverseCache = null;
   this._evalDocRef = null;
   if (!skipRender) this.render();
   return true;
  }
  const prevDoc = this.doc;
  const targetSid = op?.sheetId || prevDoc.activeSheetId;
  const shouldImpulse = ['cell:set', 'cell:batch', 'cell:toggleCheckbox', 'scenario:apply', 'widget.update', 'ark:setTimer', 'target:lock'].includes(op?.type);
  let prevEvalCells = null;
  let impulseChangedKeys = [];
  if (shouldImpulse && targetSid) {
   prevEvalCells = this.evaluatedSheet(targetSid).cells || null;
   if (op.type === 'cell:batch' && Array.isArray(op.changes)) impulseChangedKeys = op.changes.map(c => c?.key).filter(Boolean);
   else if (op.type === 'widget.update')
    impulseChangedKeys = findSmartObjectCellKeysForWidget(prevDoc.sheets?.[targetSid], targetSid, op.widgetId || op.id || '');
   else if (op.type === 'ark:setTimer')
    impulseChangedKeys = findSmartObjectCellKeysForWidget(prevDoc.sheets?.[targetSid], targetSid, 'room', {isRoomTimer: true});
   else if (op.key) impulseChangedKeys = [op.key];
  }

  const next = applyArkOp(prevDoc, op, this.me || {id: 'local', name: 'Jag', role: 'admin'});
  if (next === prevDoc) {
   if (
    targetSid &&
    ['cell:set', 'cell:batch', 'cell:toggleCheckbox', 'target:lock'].includes(op?.type) &&
    prevDoc.sheets?.[targetSid]?.lockedTargets &&
    Object.keys(prevDoc.sheets[targetSid].lockedTargets).length > 0
   ) {
    this.showToast('Låst mål kunde inte bevaras för denna ändring — ändringen avbröts säkert.');
   }
   return false;
  }

  if (recordUndo && this.history && isUndoableOp(op)) {
   const inverse = buildInverseOp(prevDoc, op);
   if (inverse) {
    this.history.push({
     undo: () => this.sendOp(inverse, {recordUndo: false}),
     redo: () => this.sendOp(op, {recordUndo: false})
    });
   }
  }

  this.doc = next;
  if (['sheet:setActive', 'sheet:add', 'sheet:delete', 'sheet:duplicate'].includes(op?.type)) {
   this.clearFxDirtyState();
  }
  if (this.demoSession) this.demoSession.docs.ark = next;
  this._evalCache = null;
  this._mcCache = null;
  this._multiverseCache = null;
  this._evalDocRef = null;
  if (!this.demoSession && targetSid && this.linkedFiles?.has(targetSid) && !['sheet:setActive', 'ark:setTheme'].includes(op?.type)) {
   const lf = this.linkedFiles.get(targetSid);
   if (lf && !op?._fromFileSync) lf.dirty = true;
  }
  this._lastDocSig = docVisualSig(next);
  if (!this.demoSession && this.roomId)
   saveViewState(this.roomId, {
    activeSheetId: this.doc.activeSheetId,
    gridZoom: this.gridZoom
   });

  if (!this.demoSession && this.rt?.op) {
   this._applyingLocalOp = true;
   try {
    void this.rt.op(op);
   } finally {
    this._applyingLocalOp = false;
   }
  }
  if (!this.demoSession) this.emitSourceUpdated();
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
  if (!skipRender) this.render();
  if (shouldImpulse && targetSid) {
   const nextEvalCells = this.evaluatedSheet(targetSid).cells || null;
   const fwd = impulseChangedKeys.length
    ? computeImpulseEdges(this.workingDoc(), targetSid, impulseChangedKeys, prevEvalCells, nextEvalCells)
    : {sourceKeys: [], targetKeys: [], edges: []};
   const revEdges = [];
   const revSrc = [];
   const revTgt = [];
   const nextSheet = this.workingDoc()?.sheets?.[targetSid];
   const prevSheet = prevDoc.sheets?.[targetSid];
   for (const lock of Object.values(nextSheet?.lockedTargets || {})) {
    if (!lock || lock.enabled === false) continue;
    const prevNum = prevEvalCells?.[lock.byKey]?.numeric;
    const nextNum = nextEvalCells?.[lock.byKey]?.numeric;
    const inputDelta = typeof prevNum === 'number' && typeof nextNum === 'number' ? nextNum - prevNum : 0;
    const changedLever =
     op.type === 'target:lock' && parseCellKey(op.targetKey)?.key === lock.targetKey
      ? true
      : nextSheet?.cells?.[lock.byKey]?.raw !== prevSheet?.cells?.[lock.byKey]?.raw;
    if (!changedLever) continue;
    const edges = computeReverseImpulseEdges(
     /** @type {Record<string, unknown>} */ (/** @type {unknown} */ (this.workingDoc())),
     targetSid,
     lock.targetKey,
     lock.byKey,
     {
      prevEvalCells,
      nextEvalCells,
      inputDelta
     }
    );
    if (edges.length) {
     revEdges.push(...edges);
     revSrc.push(lock.targetKey);
     for (const ed of edges) {
      if (!revTgt.includes(ed.to)) revTgt.push(ed.to);
     }
    }
   }
   const combined = {
    sourceKeys: [...new Set([...(fwd.sourceKeys || []), ...revSrc])],
    targetKeys: [...new Set([...(fwd.targetKeys || []), ...revTgt])],
    edges: [...(fwd.edges || []), ...revEdges]
   };
   const isWidgetOp = op.type === 'widget.update' || op.type === 'ark:setTimer';
   if (combined.edges.length > 0 && (!isWidgetOp || combined.edges.some(e => e.changed))) {
    this.triggerDependencyImpulse(targetSid, combined);
   }
  }
  return true;
 }

 /** @this {EmergensArkHost} */
 async undo() {
  if (this.isTimeTraveling()) return this.showTimeTravelReadOnlyToast();
  if (this.history?.canUndo()) await this.history.undo();
 }
 /** @this {EmergensArkHost} */
 async redo() {
  if (this.isTimeTraveling()) return this.showTimeTravelReadOnlyToast();
  if (this.history?.canRedo()) await this.history.redo();
 }

 /** @this {EmergensArkHost} */
 updateCalcRowPrefs(patch = {}, {toast = null} = {}) {
  this.calcRowPrefs = normalizeCalcRowPrefs({
   ...this.calcRowPrefs,
   ...patch
  });
  saveViewState('ark_calc_prefs', this.calcRowPrefs);
  if (this.roomId) saveViewState(this.roomId, {calcRowPrefs: this.calcRowPrefs});
  this.render();
  if (toast) this.showToast(toast);
 }
 /** @this {EmergensArkHost} */
 toggleCalcRowFilter() {
  const next = this.calcRowPrefs.filter === 'only-formulas' ? 'all' : 'only-formulas';
  this.updateCalcRowPrefs(
   {filter: next},
   {
    toast: next === 'only-formulas' ? 'Visar endast beräkningsrader (med formel)' : 'Visar alla rader igen'
   }
  );
 }
 /** @this {EmergensArkHost} */
 syncCalcAutoRevealDom() {
  if (!this.shell) return;
  const sheet = this.activeSheet();
  if (!sheet) return;
  const analysis = analyzeSheetFormulaRows(sheet, this.lastEvalCells || null);
  const eff = resolveEffectiveCalcDisplay(this.calcRowPrefs, {
   activeKey: this.activeCellKey(),
   activeRow: this.activeCell.row,
   formulaKeys: analysis.formulaKeys,
   formulaRows: analysis.formulaRows,
   fxFocused: this._fxFocused,
   editingFormula: Boolean(this.editingKey && isFormulaRaw(this.editingDraft)),
   xrayActive: Boolean(this.xrayPinned || this.xrayAltHeld)
  });
  this.shell.dataset.calcStyle = eff.effectiveStyle;
  this.shell.dataset.calcAutoActive = eff.autoActive ? 'true' : 'false';
 }

 /** @this {EmergensArkHost} */
 showToast(msg, action = null) {
  const coalesced = coalesceHostToast(this, msg);
  this.toastMsg = coalesced.text;
  const actions = Array.isArray(action) ? action.filter(Boolean) : action ? [action] : [];
  this.toastAction = actions.length ? actions : null;
  this.announceLive(coalesced.text);
  clearTimeout(this.toastTimer);
  this.toastTimer = setTimeout(
   () => {
    this.toastTimer = null;
    this._evictTabArmed = false;
    this.toastMsg = '';
    this.toastAction = null;
    if (!this.isEditingFocusedElement()) this.render();
   },
   actions.length ? 6000 : 2400
  );
  if (!this.isEditingFocusedElement()) this.render();
 }

 /** @this {EmergensArkHost} */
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
  return Boolean(
   active?.matches?.(
    '.a-cell-editor, .a-fx-input, .a-title, .a-table-name, .a-table-search, .a-chart-title, .a-chart-range-input, .a-col-rename-input, .a-tab-rename-input'
   )
  );
 }

 _setElHtml(el, html) {
  if (el) el.innerHTML = html;
 }

 /** @this {EmergensArkHost} */
 syncFooterStatsDom() {
  const statsEl = this.shell?.querySelector('[data-ark-stats]');
  if (statsEl) statsEl.innerHTML = renderStatsHtml(this);
 }

 /** @this {EmergensArkHost} */
 setCircuitMode(enabled) {
  const next = Boolean(enabled);
  if (this.circuitMode === next) return;
  if (this.editingKey) this.commitInlineEdit(false);
  if (this._fxDirtyKey) this.commitFxEdit();
  this.circuitMode = next;
  this.closeAllPopovers();
  this.render();
 }

 openChartMediaViewer(opts) {
  return openMediaViewer(this.root, opts);
 }

 /** @this {EmergensArkHost} */
 focusCellKey(rawKey) {
  const parsed = parseArkCellHash(rawKey);
  if (!parsed || !this.doc) return false;
  if (parsed.sheetRef) {
   const targetSheet =
    this.doc.sheets?.[parsed.sheetRef] || Object.values(this.doc.sheets || {}).find(s => String(s?.name || '').toLowerCase() === parsed.sheetRef.toLowerCase());
   if (targetSheet && targetSheet.id !== this.doc.activeSheetId) {
    this.doc.activeSheetId = targetSheet.id;
   }
  }
  this.setSelection(parsed.col, parsed.row, false);
  const td = this.shell?.querySelector?.(`td[data-key="${parsed.cellKey}"]`);
  td?.scrollIntoView?.({block: 'center', inline: 'center'});
  return true;
 }

 /** @this {EmergensArkHost} */
 applyCellHashFromLocation() {
  const hash = globalThis.location?.hash || '';
  if (!hash || !/#cell=/i.test(hash)) return false;
  return this.focusCellKey(hash);
 }

 /** @this {EmergensArkHost} */
 openSearch() {
  this._searchCtrl?.open();
 }
 openShortcutsModal() {
  return this.root ? openShortcutsModal(this.root, {tool: 'ark'}) : null;
 }

 /** @this {EmergensArkHost} */
 handleGlobalPointerDown(e) {
  if (!this.doc || !this.hasOpenPopover()) return;
  const path = typeof e.composedPath === 'function' ? e.composedPath() : [e.target];
  if (!path.some(n => n?.nodeType === 1 && n.matches?.(POPOVER_KEEP_SELECTOR))) {
   this.closeAllPopovers();
   this.render();
  }
 }

 /** @this {EmergensArkHost} */
 handleShellPointerDown(e) {
  markActiveClipboardTool(this);
  if (!this.doc) return;
  const target = e.target;
  handleShellFxPointerDown(this, target);
  if (target?.closest?.(POPOVER_KEEP_SELECTOR)) return;
  if (this.hasOpenPopover()) {
   this.closeAllPopovers();
   this.render();
  }
 }

 /** @this {EmergensArkHost} */
 renderWidgetMode(themeId) {
  clearDeferredFxRender(this);
  this.shell.innerHTML = renderWidgetModeHtml(this, themeId);
  this.syncTimelineBarUi();
  wireToolbarAndPopoverEvents(this, this.shell, this.activeSheet(), {});
 }

 /** @this {EmergensArkHost} */
 render() {
  clearDeferredFxRender(this);
  if (!this.shell || !this.doc) return;
  const prevWrap = this.shell.querySelector('.a-grid-wrap');
  const savedScroll = prevWrap ? {left: prevWrap.scrollLeft, top: prevWrap.scrollTop} : null;

  const themeId = this.activeThemeId();
  applyStudioTheme(this, themeId);
  if (this.frameEl) applyStudioTheme(this.frameEl, themeId);
  applyStudioTheme(this.shell, themeId);
  if (this.docBarEl) applyStudioTheme(this.docBarEl, themeId);
  if (this.timelineHostEl) applyStudioTheme(this.timelineHostEl, themeId);
  this.docBar?.sync();

  if (this.getAttribute('mode') === 'widget') {
   this.renderWidgetMode(themeId);
   return;
  }

  const sheet = this.activeSheet();
  const isReadOnlyTimeline = this.isTimeTraveling();
  const isProposalPreview = Boolean(this.previewProposalId);
  const scenarioDiff = this.showScenarioDiff && !this.whatIf && !this.goalSeek ? computeScenarioDiff(this.workingDoc()) : null;
  const assertionSummary = collectWorkbookAssertions(this.workingDoc(), this.evaluatedWorkbook());
  const evalCells = this.evaluatedSheet(sheet?.id).cells || {};
  const unitAnalysis = sheet
   ? analyzeSheetUnits(this.workingDoc(), sheet.id, evalCells)
   : {
      byCell: {},
      warnings: [],
      summary: {unitCellCount: 0, warningCount: 0}
     };
  this._lastUnitAnalysis = unitAnalysis;
  this.lastEvalCells = evalCells;
  const activeKey = this.activeCellKey();
  const formulaAnalysis = analyzeSheetFormulaRows(sheet, evalCells);
  const calcHiddenRows = computeCalcHiddenRows(sheet, formulaAnalysis, this.calcRowPrefs.filter);
  const effectiveCalc = resolveEffectiveCalcDisplay(this.calcRowPrefs, {
   activeKey,
   activeRow: this.activeCell.row,
   formulaKeys: formulaAnalysis.formulaKeys,
   formulaRows: formulaAnalysis.formulaRows,
   fxFocused: this._fxFocused,
   editingFormula: Boolean(this.editingKey && isFormulaRaw(this.editingDraft)),
   xrayActive: Boolean(this.xrayPinned || this.xrayAltHeld)
  });
  this.shell.dataset.calcStyle = effectiveCalc.effectiveStyle;
  this.shell.dataset.calcFilter = this.calcRowPrefs.filter;
  this.shell.dataset.calcAutoActive = effectiveCalc.autoActive ? 'true' : 'false';
  this.shell.dataset.readonlyMode = isReadOnlyTimeline ? 'timeline' : '';
  const viewLayers = normalizeViewLayers(this.viewLayers);
  this.viewLayers = viewLayers;
  this.shell.dataset.viewCharts = viewLayers.showCharts ? 'on' : 'off';
  this.shell.dataset.viewGrid = viewLayers.showGrid ? 'on' : 'off';
  this.shell.dataset.viewText = viewLayers.showText ? 'on' : 'off';
  this.shell.dataset.viewValues = viewLayers.showValues ? 'on' : 'off';
  this.shell.dataset.viewFormulas = viewLayers.showFormulas ? 'on' : 'off';

  const hasRandomFormulas = Object.values(this.doc?.sheets || {}).some(s =>
   Object.values(s?.cells || {}).some(c => /^=(?:SLUMP|RAND|RANDOM|RANDBETWEEN|VAL|PICK|EXEMPEL|SAMPLE)\b/i.test(String(c?.raw || '')))
  );
  const activeCellData = sheet?.cells?.[activeKey];
  const activeColMeta = sheet?.columns?.[String(this.activeCell.col)] || {};
  const activeColType = activeColMeta.type || 'text';
  const activeColDatabar = Boolean(activeColMeta.databar);
  const activeRec = evalCells[activeKey];
  const canSimulateActive = Boolean(sheet && !activeCellData?.raw?.startsWith('=') && typeof activeRec?.numeric === 'number');
  const {c2, r2} = this.selectionBounds();
  const palette = getThemePalette(themeId);
  const wmMarkup = renderWatermarkMarkup(this.doc.watermark);
  const frozenRows = Math.max(0, Number(sheet?.frozenRows) || 0);
  const frozenCols = Math.max(0, Number(sheet?.frozenCols) || 0);
  const ruleCount = Array.isArray(sheet?.formatRules) ? sheet.formatRules.length : 0;
  const gsTargetKey = this.goalSeek ? parseCellKey(this.goalSeek.targetKey)?.key : '';
  const gsByKey = this.goalSeek ? parseCellKey(this.goalSeek.byKey)?.key : '';
  const scale = this.gridZoom || 1;
  const selectedTbl = sheet ? this.selectedTable(sheet) : null;
  const {isSortActive, sortBtnLabel} = resolveSortToolbarInfo(sheet, selectedTbl);
  const roDis = isReadOnlyTimeline || isProposalPreview ? ' disabled' : '';
  const isFormulaActive = Boolean(activeCellData?.raw?.startsWith('='));
  const ctx = {
   sheet,
   themeId,
   evalCells,
   unitAnalysis,
   formulaAnalysis,
   calcHiddenRows,
   effectiveCalc,
   viewLayers,
   scenarioDiff,
   selectedTbl,
   activeKey,
   activeCellData,
   activeColType,
   activeColDatabar,
   isReadOnlyTimeline,
   roDis,
   ruleCount,
   isSortActive,
   sortBtnLabel,
   frozenRows,
   frozenCols,
   gsTargetKey,
   gsByKey,
   scale,
   c2,
   r2,
   isFormulaActive,
   canSimulateActive,
   hasRandomFormulas,
   assertionSummary
  };

  const toastHtml = this.toastMsg
   ? `<div class="a-toast"><span>${escHtml(this.toastMsg)}</span>${
      Array.isArray(this.toastAction)
       ? this.toastAction.map(a => `<button type="button" class="a-toast-btn" data-toast-act="${escHtml(a.act)}">${escHtml(a.label)}</button>`).join('')
       : this.toastAction && !Array.isArray(this.toastAction)
         ? `<button type="button" class="a-toast-btn" data-toast-act="${escHtml(this.toastAction.act)}">${escHtml(this.toastAction.label)}</button>`
         : ''
     }</div>`
   : '';

  const stageHtml = this.circuitMode
   ? '<div class="a-circuit-host" data-circuit-host></div>'
   : `${renderChartsDockHtml(this, sheet, themeId)}${renderGridStageHtml(this, ctx)}`;
  this.shell.dataset.circuitMode = this.circuitMode ? 'on' : 'off';
  this.shell.innerHTML = `${renderThemeBackdrop(themeId)}${wmMarkup ? `<div class="suite-watermark">${wmMarkup}</div>` : ''}${renderTopbarHtml(this, ctx)}${renderFxBarHtml(this, ctx)}${renderBannersHtml(this)}<div class="a-table-bar-slot" data-table-bar-slot></div>${stageHtml}${renderBottomBarsHtml(this, sheet, scale, roDis, isReadOnlyTimeline)}${renderActivePopoversHtml(this, sheet, themeId, palette)}${renderModalHtml(this)}${toastHtml}`;

  if (this.circuitMode) {
   mountCircuitView(this, sheet, evalCells);
  } else if (savedScroll) {
   const nextWrap = this.shell.querySelector('.a-grid-wrap');
   if (nextWrap) {
    nextWrap.scrollLeft = savedScroll.left;
    nextWrap.scrollTop = savedScroll.top;
   }
  }

  this._renderedTableBarId = undefined;
  this.syncTableSelectionUi(true);
  this._lastDocSig = docVisualSig(this.doc);
  this.positionFixedPopovers();
  this.bindEvents();
  this._liveTicker?.refresh?.();
  this.renderRemoteCursors();
  this.renderXrayOverlay();
  if (this._activeImpulses) {
   if (this.circuitMode) updateCircuitImpulses(this);
   else this.renderImpulseOverlay({replay: false});
  }
  if (this._searchCtrl?.isActive()) this.applySearchState();
  this.syncTimelineBarUi();
 }

 /** @this {EmergensArkHost} */
 bindEvents() {
  const s = this.shell;
  if (!s) return;
  const sheet = this.activeSheet();
  const evalCells = this.evaluatedSheet(sheet?.id).cells || {};
  wireToolbarAndPopoverEvents(this, s, sheet, evalCells);
  wireFxAndCellEditorEvents(this, s, sheet);
  wireGridAndSheetEvents(this, s, sheet, evalCells);
  wireModalEvents(this, s, sheet);
  this.wireTableAndChartEvents(sheet, evalCells);
 }

 /** @this {EmergensArkHost} */
 wireTableAndChartEvents(sheet, evalCells) {
  const s = this.shell;
  if (!s || !sheet) return;
  wireTableFilterEvents(this, s, sheet, evalCells);
  wireTableSmartPopoverEvents(this, s, sheet);
  wireChartEvents(this, s, sheet);
 }
}

installArkPrototype(EmergensArk.prototype);
defineCustomElementOnce('emergens-ark', EmergensArk);
