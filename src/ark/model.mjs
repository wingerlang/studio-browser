// Fasad och realtime-reducer för Concept | Ark (<emergens-ark>):
// Flera blad, kolumntyper, säkra formler, namngivna områden, KPI-markörer och atomiska batch-operationer.

import {applyCellOp} from './modelCells.mjs';
import {applyRuleAndMetaOp} from './modelRules.mjs';
import {applyStructureOp} from './modelStructure.mjs';
import {applyWidgetOp} from './modelWidgets.mjs';
import {appendArkEditLog, isTimelineTrackedOp} from './timeline.mjs';

export {extractArkKpis, extractArkRangeTable, getSheetUsedBounds} from './modelExtract.mjs';
export {
 ARK_COLUMN_TYPES,
 ARK_DEFAULT_STATUS_OPTIONS,
 ARK_TEMPLATES,
 applyArkPatch,
 canEditArk,
 createArkState,
 extractRestorableWorkbookSnapshot,
 getArkPermissions,
 getHiddenColumnSet,
 getVisibleColumnIndices,
 isColumnHidden,
 resolveDatabarAxis,
 stepVisibleColumn
} from './modelState.mjs';

export function applyArkOp(doc, op, actor = {id: 'anon', name: 'Deltagare', role: 'member'}, options = {}) {
 if (!doc || !op || typeof op.type !== 'string') return doc;
 const isAdmin = actor?.role === 'admin';
 const next = structuredClone(doc);
 const result =
  applyRuleAndMetaOp(next, doc, op, actor, isAdmin, applyArkOp) ??
  applyStructureOp(next, doc, op, actor) ??
  applyCellOp(next, doc, op, actor) ??
  applyWidgetOp(next, doc, op, actor) ??
  doc;
 if (result === doc) return doc;
 if (!options?.skipEditLog && isTimelineTrackedOp(op)) {
  appendArkEditLog(doc, result, op, actor, applyArkOp);
 }
 return result;
}
