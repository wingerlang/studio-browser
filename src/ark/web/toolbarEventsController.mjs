// Händelselyssnare för topplistknappar, statistik, Vad-händer-om, Målsök, toasts och CSV/JSON-filsläpp i Concept | Ark.

import {buildArkPersonLinkChanges, scanArkSheetForPersonLinks} from '../../core/personLinker.mjs';
import {openDocAboutModal, openDocRevisionsModal} from '../../suite/docStats.mjs';
import {loadIgnoredPersonKeys, openPersonLinkerModal, saveIgnoredPersonKeys} from '../../suite/personLinkerModal.mjs';
import {openShareQrModal, resolveShareInfo} from '../../suite/share.mjs';
import {buildQuickCalcFormula, parseCellKey, previewFormulaResult} from '../formula.mjs';
import {canEditArk, resolveDatabarAxis} from '../model.mjs';
import {DEFAULT_VIEW_LAYERS} from '../viewLayers.mjs';
import {wirePopoverEvents} from './popoverEventsController.mjs';
import {loadArkGraphCatalog} from './realtimeSync.mjs';
import {wireScenarioAndWidgetEvents} from './scenarioPopover.mjs';

async function openArkPersonLinker(host) {
 const sheet = host.activeSheet?.();
 if (!sheet || !host.doc) return;
 if (!canEditArk(host.doc, host.me) || host.isTimeTraveling?.()) {
  host.showToast('Skrivskyddat läge — kan inte länka personer.');
  return;
 }
 const catalog = host._graphCatalog || (await loadArkGraphCatalog(host));
 const storageKey = `concept.personLinker.ignored.ark.${host.roomId || host.doc.id}`;
 const ignoredKeys = loadIgnoredPersonKeys(storageKey);
 const selectedKeys = host.selectedKeys?.() || [];
 const cellKeys = selectedKeys.length > 1 ? selectedKeys : null;
 const {candidates} = scanArkSheetForPersonLinks(sheet, catalog, {ignoredKeys, cellKeys});
 openPersonLinkerModal(host.root, {
  title: `${host.doc.title || 'Ark'} · ${sheet.name}`,
  candidates,
  directoryOrCatalog: catalog,
  ignoredKeys,
  onApply: ({decisions, viewMode, ignoredKeys: nextIgnored}) => {
   saveIgnoredPersonKeys(storageKey, nextIgnored);
   const changes = buildArkPersonLinkChanges(sheet, candidates, decisions, {viewMode});
   if (changes.length > 0) {
    host.sendOp({type: 'cell:batch', sheetId: sheet.id, changes});
    host.showToast(`Länkade ${changes.length} ${changes.length === 1 ? 'cell' : 'celler'} till personer (Ctrl+Z ångrar)`);
   } else if (nextIgnored.length !== ignoredKeys.length) {
    host.showToast('Sparade ignorerade namn');
   }
  }
 });
}

function wireStatsAndQuickCalcEvents(host, s, sheet) {
 s.querySelector('[data-action="toggle-fx-expand"]')?.addEventListener('click', e => {
  e.stopPropagation();
  const prevFx = host.shell?.querySelector?.('.a-fx-input');
  const wasFocused = Boolean(host._fxFocusedBeforeExpand || (prevFx && (host.root?.activeElement === prevFx || host._fxFocused)));
  const selStart = typeof prevFx?.selectionStart === 'number' ? prevFx.selectionStart : null;
  const selEnd = typeof prevFx?.selectionEnd === 'number' ? prevFx.selectionEnd : null;
  if (prevFx && !host.editingKey) {
   host.syncFxDirtyFromInput?.(prevFx.value);
  }
  const hasDirty = Boolean(host._fxDirtyKey);
  host.fxExpanded = !host.fxExpanded;
  host._suppressFxBlurCommit = true;
  host._fxFocusedBeforeExpand = false;
  host.render();
  const shouldFocus = Boolean(wasFocused || host.fxExpanded || hasDirty);
  const restoreFxState = () => {
   const nextFx = host.shell?.querySelector?.('.a-fx-input');
   if (!nextFx) return;
   if (hasDirty && host._fxDraft !== null && host._fxDraft !== undefined) {
    nextFx.value = host._fxDraft;
   }
   if (shouldFocus) {
    nextFx.focus?.({preventScroll: true});
    host._fxFocused = true;
   }
   if (selStart !== null && selEnd !== null) {
    nextFx.setSelectionRange?.(selStart, selEnd);
   }
   if (shouldFocus) {
    host.updateFormulaAssist?.(nextFx, 'fx');
   }
  };
  if (shouldFocus || (selStart !== null && selEnd !== null)) {
   restoreFxState();
   if (typeof requestAnimationFrame === 'function') {
    requestAnimationFrame(() => {
     const nextFx = host.shell?.querySelector?.('.a-fx-input');
     if (nextFx && shouldFocus && host.root?.activeElement !== nextFx) {
      host._suppressFxBlurCommit = true;
      restoreFxState();
      host._suppressFxBlurCommit = false;
     }
    });
   }
  }
  host._suppressFxBlurCommit = false;
 });

 s.querySelectorAll('[data-quick-fn]').forEach(btn => {
  btn.addEventListener('click', e => {
   e.stopPropagation();
   host.openQuickCalc(btn.dataset.quickFn);
  });
 });

 s.querySelector('[data-ark-stats]')?.addEventListener('click', e => {
  if (e.target.closest?.('[data-open-about]')) {
   openDocAboutModal(host.root, {
    tool: 'ark',
    doc: host.doc,
    roomId: host.roomId,
    saveState: host.saveState,
    lastSavedAt: host.lastSavedAt,
    shareUrl: host.getAttribute('share-url') || '',
    onOpenRevisions: () => s.querySelector('[data-open-revisions]')?.click?.()
   });
   return;
  }
  if (e.target.closest?.('[data-open-revisions]')) {
   openDocRevisionsModal(host.root, {
    tool: 'ark',
    doc: host.doc,
    roomId: host.roomId,
    history: host.history,
    lastSavedAt: host.lastSavedAt,
    onUndoSteps: async steps => {
     for (let i = 0; i < steps; i++) await host.undo();
    },
    onRedoSteps: async steps => {
     for (let i = 0; i < steps; i++) await host.redo();
    }
   });
   return;
  }
  const patBtn = e.target.closest?.('[data-apply-pattern]');
  if (patBtn) {
   const patMode = patBtn.dataset.applyPattern;
   if (patMode === 'repeat') host.applyRepeatSameValues({count: 5});
   else
    host.applyDetectedPattern({
     count: 5,
     asFormula: patMode === 'formula'
    });
   return;
  }
  const btn = e.target.closest?.('[data-quick-fn]');
  if (btn) host.openQuickCalc(btn.dataset.quickFn);
  if (e.target.closest?.('[data-name-selection]')) {
   host._pendingNamedRange = host.selectionRangeRef();
   host.modalKind = 'named-range';
   host.render();
   return;
  }
  const tlBtn = e.target.closest?.('[data-action="toggle-timeline"]');
  if (tlBtn) {
   host.toggleTimelinePopup?.();
   return;
  }
  const footAct = e.target.closest?.('[data-footer-act]')?.dataset?.footerAct;
  if (footAct === 'merge-cells' && sheet) {
   if (host.selectionHasMerge(sheet)) host.unmergeSelectedCells();
   else host.mergeSelectedCells({anchor: 'toolbar'});
  } else if (footAct === 'create-chart') {
   host.createChartFromSelection();
  } else if (footAct === 'create-table') {
   host.createTableFromSelection();
  }
 });

 s.querySelectorAll('[data-qcalc-fn]').forEach(btn => {
  btn.addEventListener('click', () => {
   if (!host.quickCalcPop) return;
   host.quickCalcPop = {...host.quickCalcPop, fn: btn.dataset.qcalcFn};
   host.render();
  });
 });

 s.querySelectorAll('[data-qcalc-place]').forEach(btn => {
  btn.addEventListener('click', () => {
   const qc = host.quickCalcPop;
   if (!qc || !sheet) return;
   const act = btn.dataset.qcalcPlace;
   const formula = buildQuickCalcFormula(qc.fn, qc.rangeRef);
   const previewKey = qc.hereKey || qc.belowKey;
   const res = previewFormulaResult(host.workingDoc(), sheet.id, previewKey, formula, {now: new Date(), roomContext: host.getRoomContextValue()});
   const display = res?.error || res?.display || String(res?.value ?? '');
   if (act === 'close') {
    host.quickCalcPop = null;
    host.render();
   } else if (act === 'here' && qc.hereKey) {
    host.placeFormulaAtCell(qc.hereKey, formula, {
     bold: qc.fn === 'SUMMA' || qc.fn === 'MEDEL'
    });
   } else if (act === 'below') {
    host.placeFormulaAtCell(qc.belowKey, formula, {
     bold: qc.fn === 'SUMMA' || qc.fn === 'MEDEL',
     shiftDirection: qc.belowOccupied ? 'row' : null
    });
   } else if (act === 'right') {
    host.placeFormulaAtCell(qc.rightKey, formula, {
     shiftDirection: qc.rightOccupied ? 'col' : null
    });
   } else if (act === 'pick') {
    host.pendingPlacement = {formula, label: formula, display};
    host.quickCalcPop = null;
    host.render();
   } else if (act === 'copy') {
    navigator.clipboard?.writeText?.(display);
    host.quickCalcPop = null;
    host.showToast(`Kopierade ${display}`);
   }
  });
 });
}

function wireWhatIfAndGoalSeekEvents(host, s) {
 s.querySelector('[data-sim-or-seek]')?.addEventListener('click', e => {
  if (e.currentTarget.dataset.action === 'goalseek') host.startGoalSeek();
  else host.startWhatIfSlider();
 });
 s.querySelector('[data-gs-target]')?.addEventListener('input', e => {
  if (!host.goalSeek) return;
  host.goalSeek.targetValueInput = e.target.value;
  host.recomputeGoalSeekPreview();
 });
 s.querySelector('[data-gs-target]')?.addEventListener('keydown', e => {
  if (e.key === 'Enter' && host.goalSeek?.result?.ok) {
   e.preventDefault();
   host.commitGoalSeek();
  }
 });
 s.querySelector('[data-gs-by-pick]')?.addEventListener('change', e => {
  if (!host.goalSeek) return;
  const val = e.target.value;
  if (val !== '__custom') {
   host.goalSeek.customByMode = false;
   host.goalSeek.byKey = val;
   host.recomputeGoalSeekPreview({skipDomSync: true});
   host.render();
  } else {
   host.goalSeek.customByMode = true;
   host.render();
   requestAnimationFrame(() => host.shell?.querySelector('[data-gs-by]')?.focus({preventScroll: true}));
  }
 });
 s.querySelector('[data-gs-by]')?.addEventListener('input', e => {
  if (!host.goalSeek) return;
  host.goalSeek.byKey = e.target.value.toUpperCase();
  host.recomputeGoalSeekPreview();
 });
 s.querySelector('[data-gs-by]')?.addEventListener('keydown', e => {
  if (e.key === 'Enter' && host.goalSeek?.result?.ok) {
   e.preventDefault();
   host.commitGoalSeek();
  }
 });
 s.querySelector('[data-gs-commit]')?.addEventListener('click', () => host.commitGoalSeek());
 s.querySelector('[data-gs-cancel]')?.addEventListener('click', () => host.cancelGoalSeek());
 s.querySelector('[data-whatif-range]')?.addEventListener('input', e => host.updateWhatIfValue(e.target.value));
 s.querySelectorAll('[data-whatif-pct]').forEach(btn => {
  btn.addEventListener('click', () => {
   if (!host.whatIf) return;
   const pct = Number(btn.dataset.whatifPct) || 0;
   host.updateWhatIfValue(Math.round(host.whatIf.originalNum * (1 + pct / 100) * 100) / 100);
  });
 });
 s.querySelector('[data-whatif-commit]')?.addEventListener('click', () => host.commitWhatIf());
 s.querySelector('[data-whatif-cancel]')?.addEventListener('click', () => host.cancelWhatIf());
}

/** Kopplar alla händelselyssnare för topplist, popovers, dokumenttitel och filsläpp. */
export function wireToolbarAndPopoverEvents(host, s, sheet, evalCells) {
 const titleInp = s.querySelector('.a-title');
 titleInp?.addEventListener('change', () => host.sendOp({type: 'ark:setTitle', title: titleInp.value}));
 titleInp?.addEventListener('keydown', e => {
  if (e.key === 'Enter') {
   e.preventDefault();
   titleInp.blur();
  } else if (e.key === 'Escape') {
   e.preventDefault();
   titleInp.value = host.doc?.title || '';
   titleInp.blur();
   host.shell?.focus({preventScroll: true});
  }
  e.stopPropagation();
 });

 wireStatsAndQuickCalcEvents(host, s, sheet);
 wirePopoverEvents(host, s, sheet, evalCells);
 wireWhatIfAndGoalSeekEvents(host, s);
 wireScenarioAndWidgetEvents(host);

 s.querySelector('[data-cancel-place]')?.addEventListener('click', () => {
  host.pendingPlacement = null;
  host.render();
 });
 s.querySelector('[data-action="toggle-calc-filter"]')?.addEventListener('click', e => {
  e.stopPropagation();
  host.toggleCalcRowFilter();
 });
 s.querySelector('[data-view-reset-inline]')?.addEventListener('click', () => host.updateViewLayers(DEFAULT_VIEW_LAYERS, {toast: 'Visar allt igen'}));
 s.querySelector('[data-action="view-mode-grid"]')?.addEventListener('click', e => {
  e.stopPropagation();
  host.setCircuitMode?.(false);
 });
 s.querySelector('[data-action="view-mode-circuit"]')?.addEventListener('click', e => {
  e.stopPropagation();
  host.setCircuitMode?.(true);
 });
 s.querySelector('[data-action="toggle-xray"]')?.addEventListener('click', e => {
  e.stopPropagation();
  host.toggleXray();
 });
 s.querySelector('[data-action="next-unit-warn"]')?.addEventListener('click', e => {
  e.stopPropagation();
  const warns = host._lastUnitAnalysis?.warnings || [];
  if (!warns.length) return;
  const idx = (host._unitWarnCursor || 0) % warns.length;
  host._unitWarnCursor = (idx + 1) % warns.length;
  const w = warns[idx];
  const p = parseCellKey(w?.key);
  if (p) {
   host.activeCell = {col: p.col, row: p.row};
   host.selAnchor = {col: p.col, row: p.row};
   host.selFocus = {col: p.col, row: p.row};
  }
  host.showToast(`${w.key}: ${w.message}`);
  host.render();
 });

 s.querySelectorAll('[data-toast-act]').forEach(btn => {
  btn.addEventListener('click', e => {
   const act = e.currentTarget.dataset.toastAct;
   if (act === 'flip-paste') host.flipLastPaste();
   else if (act === 'copy-same-value') host.copySelectionValuesOnly();
   else if (act === 'fill-repeat-same') host.flipLastFillDragToRepeat();
   else if (act === 'evict-overwritten') host.evictLastOverwritten({cycle: false});
   else if (act === 'evict-cycle') host.evictLastOverwritten({cycle: true});
   else if (act === 'organize-next') host.runSemanticOrganize(null, {cycle: true});
   else if (act === 'organize-make-table') host.createTableFromSelection();
  });
 });

 s.querySelector('[data-action="undo"]')?.addEventListener('click', () => void host.undo());
 s.querySelector('[data-action="redo"]')?.addEventListener('click', () => void host.redo());
 s.querySelector('[data-prop-banner-accept]')?.addEventListener('click', e => {
  const id = e.currentTarget.getAttribute('data-prop-banner-accept');
  if (id) host.acceptProposalBranch(id);
 });
 s.querySelector('[data-prop-banner-close]')?.addEventListener('click', () => {
  if (host.previewProposalId) host.toggleProposalPreview(host.previewProposalId);
 });
 s.querySelector('[data-demo-reset]')?.addEventListener('click', () => host.resetDemoSandboxUi?.());
 s.querySelector('[data-demo-exit]')?.addEventListener('click', () => host.closeDemoSandboxUi?.());
 s.querySelector('[data-action="bold"]')?.addEventListener('click', () => host.toggleBoldSelection());
 s.querySelector('[data-action="create-table"]')?.addEventListener('click', () => {
  const curTbl = sheet ? host.selectedTable(sheet) : null;
  if (curTbl) host.shell?.querySelector('.a-table-search')?.focus({preventScroll: true});
  else host.createTableFromSelection();
 });
 s.querySelector('[data-action="merge-cells"]')?.addEventListener('click', e => {
  e.stopPropagation();
  if (!sheet) return;
  if (host.selectionHasMerge(sheet)) host.unmergeSelectedCells();
  else host.mergeSelectedCells({anchor: 'toolbar'});
 });
 s.querySelector('[data-action="create-chart"]')?.addEventListener('click', () => host.createChartFromSelection());
 s.querySelector('[data-action="databar"]')?.addEventListener('click', () => {
  if (!sheet) return;
  const bounds = host.selectionBounds();
  if (resolveDatabarAxis(bounds) === 'row') {
   const rows = Array.from({length: bounds.r2 - bounds.r1 + 1}, (_, i) => bounds.r1 + i);
   const allOn = rows.every(r => Boolean(sheet.rowDatabars?.[String(r)]));
   const isWholeRow = bounds.c1 === 0 && bounds.c2 >= (sheet.colCount || 10) - 1;
   host.sendOp({
    type: 'row:update',
    sheetId: sheet.id,
    rows,
    patch: {
     databar: allOn ? false : isWholeRow ? true : {c1: bounds.c1, c2: bounds.c2}
    }
   });
   host.showToast(allOn ? 'Dold horisontella staplar' : 'Visar horisontella datastaplar på markerad rad');
   return;
  }
  const cols = Array.from({length: bounds.c2 - bounds.c1 + 1}, (_, i) => bounds.c1 + i);
  const allOn = cols.every(c => Boolean(sheet.columns?.[String(c)]?.databar));
  host.sendOp({
   type: 'col:update',
   sheetId: sheet.id,
   cols,
   patch: {databar: !allOn}
  });
 });
 s.querySelector('[data-action="kpi"]')?.addEventListener('click', () => host.toggleKpiActiveCell());
 s.querySelector('[data-action="insert-row"]')?.addEventListener(
  'click',
  () =>
   sheet &&
   host.sendOp({
    type: 'row:insert',
    sheetId: sheet.id,
    atRow: host.activeCell.row + 1,
    count: 1
   })
 );
 s.querySelector('[data-action="insert-col"]')?.addEventListener(
  'click',
  () =>
   sheet &&
   host.sendOp({
    type: 'col:insert',
    sheetId: sheet.id,
    atCol: host.activeCell.col + 1,
    count: 1
   })
 );
 s.querySelector('[data-col-type]')?.addEventListener(
  'change',
  e =>
   sheet &&
   host.sendOp({
    type: 'col:update',
    sheetId: sheet.id,
    col: host.activeCell.col,
    patch: {type: e.target.value}
   })
 );
 s.querySelector('[data-action="reroll-seed"]')?.addEventListener('click', () => {
  host.sendOp({type: 'ark:rerollSeed', all: true});
  host.showToast('Slumpade om alla slumptal (Ctrl+Z ångrar)');
 });
 s.querySelector('[data-action="finder"]')?.addEventListener('click', () => host.openFinder());
 s.querySelector('[data-action="link-people"]')?.addEventListener('click', () => void openArkPersonLinker(host));
 s.querySelector('[data-action="search"]')?.addEventListener('click', () => host.openSearch());
 s.querySelector('[data-action="qr"]')?.addEventListener('click', () => {
  const info = resolveShareInfo({
   roomId: host.roomId || host.doc.id,
   tool: 'ark',
   server: host.server,
   shareUrl: host.getAttribute('share-url') || ''
  });
  openShareQrModal(host.root, {
   title: `Dela ${host.doc.title}`,
   joinUrl: info.joinUrl,
   code: info.code
  });
 });
 s.querySelector('[data-action="open-data-file"]')?.addEventListener('click', () => void host.openDataFilePicker());
 s.querySelector('[data-action="open-live-board"]')?.addEventListener('click', () => void host.startLiveBoardProjection());
 s.querySelector('[data-action="save-linked-file"]')?.addEventListener('click', () => void host.saveLinkedDataFile(sheet?.id));
 s.querySelector('[data-action="reload-linked-file"]')?.addEventListener('click', () => void host.reloadLinkedDataFile(sheet?.id));
 s.querySelector('[data-action="unlink-file"]')?.addEventListener('click', () => {
  if (sheet?.id) host.linkedFiles.delete(sheet.id);
  host.render();
  host.showToast('Kopplade loss filen (datan är kvar i bladet)');
 });
 const fileGridWrap = s.querySelector('.a-grid-wrap');
 if (fileGridWrap) {
  fileGridWrap.addEventListener('dragover', e => {
   if (!e.dataTransfer?.types?.includes('Files')) return;
   e.preventDefault();
   fileGridWrap.classList.add('is-file-drop');
  });
  fileGridWrap.addEventListener('dragleave', () => fileGridWrap.classList.remove('is-file-drop'));
  fileGridWrap.addEventListener('drop', async e => {
   fileGridWrap.classList.remove('is-file-drop');
   const file = e.dataTransfer?.files?.[0];
   if (!file || !/\.(csv|tsv|json)$/i.test(file.name)) return;
   e.preventDefault();
   let handle = null;
   const item = e.dataTransfer?.items?.[0];
   if (typeof item?.getAsFileSystemHandle === 'function') {
    try {
     handle = await item.getAsFileSystemHandle();
    } catch {
     handle = null;
    }
   }
   host.importDataFileContent(await file.text(), file.name, handle);
  });
 }
 s.querySelector('[data-action="report"]')?.addEventListener('click', () => {
  host.modalKind = 'report';
  host.render();
 });
 s.querySelector('[data-action="save"]')?.addEventListener('click', () => void host.saveNow());
}
