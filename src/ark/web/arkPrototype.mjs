// Kopplar alla kontroller-metoder på EmergensArk.prototype så element.mjs förblir en tunn fasad.

import * as chartCtrl from './chartController.mjs';
import * as clipCtrl from './clipboardController.mjs';
import * as fileCtrl from './dataFileController.mjs';
import * as dragCtrl from './dragFillController.mjs';
import * as editCtrl from './editorController.mjs';
import * as assistCtrl from './formulaAssistController.mjs';
import * as acPopup from './autocompletePopup.mjs';
import {renderCellInner} from './gridRenderer.mjs';
import * as impLayer from './impulseLayer.mjs';
import * as keyCtrl from './keyboardController.mjs';
import * as lockPop from './lockPopover.mjs';
import * as panelCtrl from './panelsController.mjs';
import * as patCtrl from './patternController.mjs';
import * as popRend from './popoverRenderer.mjs';
import * as rtSync from './realtimeSync.mjs';
import * as scenCtrl from './scenarioController.mjs';
import * as scrubCtrl from './scrubController.mjs';
import * as selCtrl from './selectionController.mjs';
import * as sheetAct from './sheetActionsController.mjs';
import * as slashCtrl from './slashCommandController.mjs';
import * as tblCtrl from './tableController.mjs';
import * as tlCtrl from './timelineController.mjs';

function bindProtoGroup(target, mod, names) {
 for (const name of names) {
  const fn = mod[name];
  target[name] = function (...args) {
   return fn(this, ...args);
  };
 }
}

/** Installerar delegerade kontroller-metoder på `EmergensArk.prototype`. */
export function installArkPrototype(proto) {
 proto.saveNow = function () {
  return tlCtrl.saveArkNow(this);
 };
 proto.handleWidgetAction = function (act) {
  return panelCtrl.handleLiveWidgetAction(this, act);
 };
 proto.applySuggestedEdit = function (review) {
  return rtSync.applySuggestedArkEdit(this, review);
 };
 proto.toggleBoldSelection = function () {
  return sheetAct.toggleStyleSelection(this, 'bold');
 };
 proto.patchBoldInDom = function (keys, nextBold) {
  return sheetAct.patchStyleInDom(this, keys, 'bold', nextBold);
 };
 proto.findJumpEdge = function (sheet, c, r, dx, dy) {
  return selCtrl.findJumpEdge(sheet, c, r, dx, dy);
 };
 proto.getWidgetStateValue = function (id) {
  return (id && this.doc?.liveWidgets?.[id]) || null;
 };

 bindProtoGroup(proto, tlCtrl, [
  'setTimelineStep',
  'stepTimeline',
  'toggleTimelinePlayback',
  'cycleTimelineSpeed',
  'exitTimeTravel',
  'openTimelinePopup',
  'closeTimelinePopup',
  'toggleTimelinePopup',
  'requestRestoreTimelineStep',
  'syncTimelineBarUi',
  'updateSaveUi'
 ]);
 bindProtoGroup(proto, patCtrl, [
  'recordOverwrittenAndBuildToastAction',
  'flashCellKeys',
  'evictLastOverwritten',
  'runSemanticOrganize',
  'applyDetectedPattern',
  'closePatternConfirmPopover',
  'triggerSmartPatternFill',
  'openPatternConfirmPopover'
 ]);
 bindProtoGroup(proto, selCtrl, [
  'selectionBounds',
  'getAllSelectionBounds',
  'isCellSelected',
  'isColSelected',
  'isRowSelected',
  'selectionRangeRef',
  'selectedKeys',
  'setSelection',
  'toggleCellInSelection',
  'stepFromActiveCell',
  'broadcastCursor',
  'computeSelectionStats',
  'focusEntityRef',
  'updateSelectionVisuals',
  'renderRemoteCursors',
  'selectAllCells'
 ]);
 bindProtoGroup(proto, editCtrl, [
  'startInlineEdit',
  'commitInlineEdit',
  'cancelInlineEdit',
  'commitFxEdit',
  'cancelFxEdit',
  'clearFxDirtyState',
  'syncFxDirtyFromInput'
 ]);
 bindProtoGroup(proto, slashCtrl, ['executeSlashCommand', 'acceptAutocompleteItem']);
 bindProtoGroup(proto, keyCtrl, ['handleHostKeyUp', 'recordArrowKeyDown', 'getHeldArrowMoveDir', 'handleHostKeyDown']);
 bindProtoGroup(proto, dragCtrl, [
  'resetTransientDragState',
  'freezeSelectionToValues',
  'applyRepeatSameValues',
  'flipLastFillDragToRepeat',
  'applyFillDrag',
  'clearFreezeDragGuide',
  'updateFreezeDragGuide',
  'handleGlobalPointerMove',
  'handleGlobalPointerUp'
 ]);
 bindProtoGroup(proto, chartCtrl, ['applyChartRangeHighlight', 'previewChartRangeLive', 'createChartFromSelection', 'sendChartToDeck']);
 bindProtoGroup(proto, clipCtrl, [
  'handleCopyEvent',
  'copySelectionValuesOnly',
  'handleCutEvent',
  'pasteInternal',
  'flipLastPaste',
  'pasteValuesShortcut',
  'handlePasteEvent',
  'openClipboardHistory',
  'pasteExternalTextAtSelection'
 ]);
 bindProtoGroup(proto, assistCtrl, [
  'detectAutoSumRange',
  'openQuickCalc',
  'placeFormulaAtCell',
  'activeFormulaInputEl',
  'canPickCellForFormula',
  'insertOrUpdateFormulaRef',
  'stepFormulaArrowPick',
  'ensureCellVisibleInGrid',
  'updateFormulaAssist',
  'applyFormulaRefHighlights'
 ]);
 bindProtoGroup(proto, acPopup, ['renderSmartEqPopup', 'cycleSmartEqFn', 'commitSmartEqSuggestion', 'renderAutocompletePopup']);
 bindProtoGroup(proto, scenCtrl, [
  'startWhatIfSlider',
  'updateWhatIfValue',
  'refreshWhatIfGrid',
  'commitWhatIf',
  'cancelWhatIf',
  'startGoalSeek',
  'recomputeGoalSeekPreview',
  'syncGoalSeekHighlights',
  'goalSeekPreviewText',
  'refreshGoalSeekBanner',
  'commitGoalSeek',
  'cancelGoalSeek',
  'saveScenario',
  'applyScenario',
  'addWidgetFromActiveCell',
  'startSandboxBranch',
  'commitSandboxAsProposal',
  'cancelSandboxBranch',
  'toggleProposalPreview',
  'acceptProposalBranch',
  'discardProposalBranch',
  'renderWidgetsStripHtml'
 ]);
 bindProtoGroup(proto, impLayer, [
  'clearXrayHold',
  'toggleXray',
  'setXrayLens',
  'cycleXrayLens',
  'renderXrayOverlay',
  'triggerDependencyImpulse',
  'handleLiveObjectTick',
  'renderImpulseOverlay'
 ]);
 bindProtoGroup(proto, panelCtrl, [
  'handleCommandCollect',
  'getSearchPeople',
  'getRoomTimerValue',
  'getRoomContextValue',
  'applySearchState',
  'focusSearchMatch',
  'openFinder',
  'sendSelectionTo',
  'startLiveBoardProjection',
  'openDemoGallery',
  'launchDemoSandbox',
  'resetDemoSandboxUi',
  'closeDemoSandboxUi'
 ]);
 bindProtoGroup(proto, popRend, ['hasOpenPopover', 'closeAllPopovers', 'positionFixedPopovers']);
 bindProtoGroup(proto, lockPop, ['openCellLockPopover']);
 bindProtoGroup(proto, scrubCtrl, ['startCellScrub', 'updateCellScrub', 'finishCellScrub', 'cancelCellScrub']);
 bindProtoGroup(proto, fileCtrl, ['openDataFilePicker', 'importDataFileContent', 'saveLinkedDataFile', 'reloadLinkedDataFile']);
 bindProtoGroup(proto, tblCtrl, [
  'selectedTable',
  'getTableFilterState',
  'computeSheetTableVisibility',
  'updateTableSearchLive',
  'createTableFromSelection',
  'syncTableSelectionUi',
  'renderTableFilterPopoverHtml'
 ]);
 bindProtoGroup(proto, sheetAct, [
  'clearSelectedCells',
  'toggleStyleSelection',
  'patchStyleInDom',
  'startColumnRename',
  'commitColumnRename',
  'cancelColumnRename',
  'startSheetTabRename',
  'commitSheetTabRename',
  'cancelSheetTabRename',
  'setGridZoom',
  'measureGridTextPx',
  'selectionHasMerge',
  'mergeSelectedCells',
  'unmergeSelectedCells',
  'openCellHistoryModal',
  'autoFitColumnWidth',
  'autoFitRowHeight',
  'toggleKpiActiveCell',
  'openLiveSourceForCell',
  'unlinkLiveCell',
  'updateViewLayers',
  'collapseMultiverseCell',
  'openGroupEstimatePopover'
 ]);

 proto.renderCellInner = function (...args) {
  return renderCellInner(this, ...args);
 };
}
