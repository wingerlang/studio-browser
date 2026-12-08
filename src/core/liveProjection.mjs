// Deterministisk tvåvägs 1:1-projektion Board <-> Ark med stabila entityId:n,
// beroendeimpulser, strikt anti-loop ({sourceProjectionId, sourceOpId}) och Zero-Leak ReBAC (T-1768).

import {isItemMetaOpType, projectItemMeta, pruneItemMeta} from './itemMeta.mjs';
import {
 LIVE_PROJECTION_COLUMNS,
 applyRowMetaEntry,
 buildBoardLimitOps,
 buildColumnsMeta,
 buildNotesOrder,
 buildSectionOrder,
 computeDropCoordsInSection,
 extractTouchedKeysFromArkOp,
 invertEntityMap,
 reconcileSectionBudgetLimits,
 rememberOpId,
 remapFormulaRowRefs,
 resolveArkMetaOpRow,
 resolveFormulaCell,
 sanitizeToneOrBg
} from './liveProjectionHelpers.mjs';
import {
 buildNoteEffectiveMeta,
 extractNoteNumericValue,
 extractOverLimitTargets,
 resolveBoardEntityVisibility,
 stripProtectedEntityMeta
} from './liveProjectionSecurity.mjs';
import {computeImpulseEdges} from '../ark/deps.mjs';
import {cellKey, evaluateSheet, parseCellKey, parseNumericInput} from '../ark/formula.mjs';
import {applyArkOp} from '../ark/model.mjs';
import {applyOp as applyBoardOp} from '../whiteboard/model.mjs';

export {LIVE_PROJECTION_COLUMNS, buildNoteEffectiveMeta, extractNoteNumericValue, extractOverLimitTargets, resolveBoardEntityVisibility};

/** @typedef {import('../types/core.d.mts').LiveProjectionBinding} LiveProjectionBinding */
/** @typedef {import('../types/core.d.mts').PrincipalContext} PrincipalContext */

const SYNCED_COL_COUNT = LIVE_PROJECTION_COLUMNS.length;
const SYSTEM_ACTOR = Object.freeze({id: 'system:projection', name: 'Live-projektion', role: 'admin'});
const safeStr = v => (v === null || v === undefined ? '' : String(v));

/** Skapar en additiv 1:1-bindning mellan ett Board-rum och ett Ark-blad. */
export function createLiveProjectionBinding({id = '', boardId, arkId, sheetId = 'sheet_1', tabId = 'tab_main', direction = 'two-way', now = Date.now()}) {
 return /** @type {LiveProjectionBinding} */ ({
  id: safeStr(id).trim() || `lp_${boardId}_${arkId}_${sheetId}`,
  sourceTool: 'whiteboard',
  sourceRoomId: safeStr(boardId),
  sourceSubId: safeStr(tabId || 'tab_main'),
  targetTool: 'ark',
  targetRoomId: safeStr(arkId),
  targetSubId: safeStr(sheetId || 'sheet_1'),
  direction: direction === 'one-way' ? 'one-way' : 'two-way',
  entityMap: {},
  lastSourceOpId: null,
  lastTargetOpId: null,
  paused: false,
  createdAt: Number(now) || Date.now(),
  updatedAt: Number(now) || Date.now()
 });
}

/** Returnerar `true` om operationen är ett eko från samma projektion eller redan sedd `sourceOpId`. */
export function isProjectionEcho(op, bindingId, seenOpIds = null) {
 if (!op || typeof op !== 'object') return false;
 if (bindingId && op.sourceProjectionId === bindingId) return true;
 if (op.sourceOpId && seenOpIds?.has?.(op.sourceOpId)) return true;
 return false;
}

function emptyBoardToArkResult(arkDoc, binding, sheetId, reason) {
 return {
  ok: reason !== 'invalid-input',
  skipped: true,
  reason,
  arkDoc,
  binding,
  sheetId,
  changedKeys: [],
  movedEntities: [],
  impulse: {sourceKeys: [], targetKeys: [], edges: []},
  overLimitTargets: {sections: new Map(), notes: new Map()},
  boardLimitOps: []
 };
}

/**
 * Projicerar Board-sektioner och lappar 1:1 till Ark-rader med Zero-Leak ReBAC och beroendeimpuls.
 * @param {Record<string, any>} boardDoc
 * @param {Record<string, any>} arkDoc
 * @param {LiveProjectionBinding} binding
 * @param {{ sheetId?: string, principalCtx?: PrincipalContext | null, sourceOp?: Record<string, any> | null, sourceOpId?: string, seenOpIds?: Set<string> | null, now?: number }} [opts]
 */
export function projectBoardToArk(boardDoc, arkDoc, binding, opts = {}) {
 const sheetId = opts.sheetId || binding?.targetSubId || arkDoc?.activeSheetId || 'sheet_1';
 if (!boardDoc || !arkDoc?.sheets?.[sheetId] || !binding) {
  return emptyBoardToArkResult(arkDoc, binding, sheetId, 'invalid-input');
 }
 if (isProjectionEcho(opts.sourceOp, binding.id, opts.seenOpIds)) {
  return emptyBoardToArkResult(arkDoc, binding, sheetId, 'echo');
 }
 const sourceOpId = safeStr(opts.sourceOpId || opts.sourceOp?.sourceOpId || `b2a_${boardDoc.seq ?? 0}`);
 if (opts.seenOpIds && opts.sourceOpId && opts.seenOpIds.has(opts.sourceOpId)) {
  return emptyBoardToArkResult(arkDoc, binding, sheetId, 'duplicate-op-id');
 }
 rememberOpId(opts.seenOpIds, sourceOpId);

 const prevSheet = arkDoc.sheets[sheetId];
 const prevEval = evaluateSheet(arkDoc, sheetId);
 const prevEntityMap = binding.entityMap || {};
 const principalCtx = opts.principalCtx || null;
 const viewerId = safeStr(principalCtx?.principalId || '');
 const tabId = binding.sourceSubId || 'tab_main';
 const allNotes = Object.values(boardDoc.notes || {}).filter(n => n && !n.screenPin && (tabId === '*' || (n.tabId || 'tab_main') === tabId));
 const orderedSections = buildSectionOrder(boardDoc.sections, prevEntityMap, tabId);

 /** @type {Array<{ entityKey: string, kind: 'section' | 'note' | 'unassigned', section?: any, note?: any, vis: any, childCount?: number }>} */
 const planRows = [];
 const allowedSections = [];
 const assignedNoteIds = new Set();

 for (const sec of orderedSections) {
  const secVis = resolveBoardEntityVisibility(sec, boardDoc, principalCtx, null);
  const rawChildren = allNotes.filter(n => n.sectionId === sec.id);
  for (const ch of rawChildren) assignedNoteIds.add(ch.id);
  if (!secVis.allowed && secVis.denyMode === 'invisible') continue;
  if (secVis.allowed) allowedSections.push(sec);

  const visibleChildren = [];
  for (const note of buildNotesOrder(rawChildren, prevEntityMap)) {
   const nVis = secVis.allowed
    ? resolveBoardEntityVisibility(note, boardDoc, principalCtx, sec)
    : {allowed: false, denyMode: secVis.denyMode, labelHint: secVis.labelHint};
   if (!nVis.allowed && nVis.denyMode === 'invisible') continue;
   visibleChildren.push({note, vis: nVis});
  }
  planRows.push({entityKey: `sec:${sec.id}`, kind: 'section', section: sec, vis: secVis, childCount: visibleChildren.length});
  for (const child of visibleChildren) {
   planRows.push({entityKey: `note:${child.note.id}`, kind: 'note', section: sec, note: child.note, vis: child.vis});
  }
 }

 const visibleUnassigned = [];
 for (const note of buildNotesOrder(
  allNotes.filter(n => !n.sectionId && !assignedNoteIds.has(n.id)),
  prevEntityMap
 )) {
  const nVis = resolveBoardEntityVisibility(note, boardDoc, principalCtx, null);
  if (!nVis.allowed && nVis.denyMode === 'invisible') continue;
  visibleUnassigned.push({note, vis: nVis});
 }
 if (visibleUnassigned.length > 0) {
  planRows.push({entityKey: 'sec:__unassigned__', kind: 'unassigned', childCount: visibleUnassigned.length, vis: {allowed: true}});
  for (const child of visibleUnassigned) {
   planRows.push({entityKey: `note:${child.note.id}`, kind: 'note', section: {id: null, title: 'Utan sektion'}, note: child.note, vis: child.vis});
  }
 }

 const nextEntityMap = {};
 const rowRemap = new Map();
 const movedEntities = [];
 planRows.forEach((item, idx) => {
  const rowIdx = idx + 1;
  nextEntityMap[item.entityKey] = String(rowIdx);
  const oldRow = Number(prevEntityMap[item.entityKey]);
  if (Number.isInteger(oldRow) && oldRow !== rowIdx) {
   rowRemap.set(oldRow, rowIdx);
   movedEntities.push({entityKey: item.entityKey, fromRow: oldRow, toRow: rowIdx});
  }
 });

 const nextCells = {};
 const nextRowMeta = {};
 const nextCellMeta = {};
 const nextCellSecurity = {};
 const prevMaxSyncedRow = Math.max(0, ...Object.values(prevEntityMap).map(Number).filter(Number.isInteger));
 const lastSyncedRow = planRows.length;

 for (const [rawK, cell] of Object.entries(prevSheet.cells || {})) {
  const parsed = parseCellKey(rawK);
  if (!parsed) continue;
  if (parsed.col >= SYNCED_COL_COUNT || parsed.row > Math.max(prevMaxSyncedRow, lastSyncedRow)) {
   const cloned = structuredClone(cell);
   if (typeof cloned.raw === 'string' && cloned.raw.startsWith('=')) cloned.raw = remapFormulaRowRefs(cloned.raw, rowRemap);
   nextCells[parsed.key] = cloned;
  }
 }
 for (const [k, meta] of Object.entries(prevSheet.cellMeta || {})) {
  const parsed = parseCellKey(k);
  if (!parsed) continue;
  if (parsed.col >= SYNCED_COL_COUNT || parsed.row > Math.max(prevMaxSyncedRow, lastSyncedRow)) {
   nextCellMeta[parsed.key] = structuredClone(meta);
  }
 }

 LIVE_PROJECTION_COLUMNS.forEach((col, cIdx) => {
  nextCells[cellKey(cIdx, 0)] = {raw: col.title, bold: true};
 });

 const isAnonBoard = Boolean(boardDoc.settings?.anonymous);
 for (let i = 0; i < planRows.length; i++) {
  const rowIdx = i + 1;
  const item = planRows[i];
  const oldRow = Number(prevEntityMap[item.entityKey]);

  if (item.kind === 'section' || item.kind === 'unassigned') {
   if (item.kind === 'section' && !item.vis.allowed) {
    nextCells[cellKey(0, rowIdx)] = {
     raw: '[🔒 Skyddad sektion]',
     bold: true,
     redacted: true,
     ...(item.vis.labelHint ? {labelHint: item.vis.labelHint} : {})
    };
    nextCells[cellKey(1, rowIdx)] = {raw: 'Skyddad', redacted: true};
    continue;
   }
   const sec = item.section;
   const rawBg = item.kind === 'section' ? sanitizeToneOrBg(sec?.color) : '';
   const bg = rawBg && rawBg.toLowerCase() !== '#f1f3f5' ? rawBg : '';
   nextCells[cellKey(0, rowIdx)] = {raw: item.kind === 'unassigned' ? 'Utan sektion' : safeStr(sec?.title || 'Sektion'), bold: true, ...(bg ? {bg} : {})};
   nextCells[cellKey(1, rowIdx)] = {raw: 'Grupp', bold: true};
   const childCount = item.childCount || 0;
   const sumRaw = childCount > 0 ? `=SUMMA(D${rowIdx + 2}:D${rowIdx + 1 + childCount})` : '0';
   nextCells[cellKey(3, rowIdx)] = {raw: sumRaw, bold: true};
   const prevLimitFormula = resolveFormulaCell(prevSheet, 4, oldRow, rowRemap, '');
   const limitRaw = prevLimitFormula || (sec?.budgetLimit > 0 ? `=OM(D${rowIdx + 1}>${sec.budgetLimit}; "Över gräns"; "OK")` : '');
   if (limitRaw) nextCells[cellKey(4, rowIdx)] = {raw: limitRaw};
   if (sec?.hint) nextCells[cellKey(5, rowIdx)] = {raw: safeStr(sec.hint)};
   continue;
  }

  const note = item.note;
  if (!item.vis.allowed) {
   nextCells[cellKey(0, rowIdx)] = {
    raw: '[🔒 Skyddad]',
    redacted: true,
    ...(item.vis.labelHint ? {labelHint: item.vis.labelHint} : {})
   };
   stripProtectedEntityMeta(note.meta);
   continue;
  }

  const titleVal = note.title ? safeStr(note.title) : safeStr(note.text);
  const textVal = note.title ? safeStr(note.text) : '';
  const numVal = extractNoteNumericValue(note, boardDoc.settings);
  const isAnonNote = isAnonBoard || Boolean(note.anonymous);
  const ownerVal = note.claimedBy?.name ? (isAnonNote ? 'Anonym' : safeStr(note.claimedBy.name)) : '';
  nextCells[cellKey(0, rowIdx)] = {raw: titleVal};
  nextCells[cellKey(1, rowIdx)] = {raw: safeStr(item.section?.title || 'Utan sektion')};
  if (ownerVal) nextCells[cellKey(2, rowIdx)] = {raw: ownerVal};
  if (numVal !== null) nextCells[cellKey(3, rowIdx)] = {raw: String(numVal)};
  const prevNoteFormula = resolveFormulaCell(prevSheet, 4, oldRow, rowRemap, '');
  if (prevNoteFormula) nextCells[cellKey(4, rowIdx)] = {raw: prevNoteFormula};
  if (textVal) nextCells[cellKey(5, rowIdx)] = {raw: textVal};

  const effMeta = projectItemMeta(buildNoteEffectiveMeta(note), viewerId, {itemAuthorId: note.authorId, anonymous: isAnonNote});
  applyRowMetaEntry(nextRowMeta, nextCellMeta, rowIdx, effMeta);
  if (note.security && typeof note.security === 'object') {
   nextCellSecurity[cellKey(0, rowIdx)] = structuredClone(note.security);
   nextCellSecurity[cellKey(3, rowIdx)] = structuredClone(note.security);
  }
 }

 const nextBinding = {...binding, entityMap: nextEntityMap, lastSourceOpId: sourceOpId, updatedAt: Number(opts.now) || Date.now()};
 const sheetPatch = {
  columns: {...(prevSheet.columns || {}), ...buildColumnsMeta(allowedSections)},
  cells: nextCells,
  rowMeta: nextRowMeta,
  cellMeta: nextCellMeta,
  cellSecurity: nextCellSecurity,
  rowCount: Math.max(prevSheet.rowCount || 25, lastSyncedRow + 4),
  colCount: Math.max(prevSheet.colCount || 10, SYNCED_COL_COUNT + 2),
  frozenRows: 1
 };

 const nextArkDoc = applyArkOp(
  arkDoc,
  {type: 'projection:syncSheet', sheetId, sheetPatch, binding: nextBinding, sourceProjectionId: binding.id, sourceOpId},
  SYSTEM_ACTOR,
  {skipEditLog: true}
 );
 const nextEval = evaluateSheet(nextArkDoc, sheetId);
 const changedSet = new Set();
 for (const k of new Set([...Object.keys(prevSheet.cells || {}), ...Object.keys(nextCells)])) {
  if (safeStr(prevSheet.cells?.[k]?.raw) !== safeStr(nextCells[k]?.raw) || safeStr(prevEval.cells?.[k]?.display) !== safeStr(nextEval.cells?.[k]?.display)) {
   changedSet.add(k);
  }
 }
 const changedKeys = [...changedSet];
 const impulse = changedKeys.length
  ? computeImpulseEdges(nextArkDoc, sheetId, changedKeys, prevEval.cells, nextEval.cells)
  : {sourceKeys: [], targetKeys: [], edges: []};
 const overLimitTargets = extractOverLimitTargets(nextArkDoc, sheetId, nextBinding, nextEval.cells);
 const boardLimitOps = buildBoardLimitOps(boardDoc, overLimitTargets, binding.id, `${sourceOpId}:limit`);

 return {
  ok: true,
  skipped: false,
  arkDoc: nextArkDoc,
  binding: nextBinding,
  sheetId,
  sheetPatch,
  sourceOpId,
  changedKeys,
  movedEntities,
  impulse,
  overLimitTargets,
  boardLimitOps
 };
}

/**
 * Projicerar ändringar i Ark (celler, status/sektion, ansvarig, värde, itemMeta och gränsvarningar) 1:1 till Board.
 * @param {Record<string, any>} arkDoc
 * @param {Record<string, any>} boardDoc
 * @param {LiveProjectionBinding} binding
 * @param {{ sheetId?: string, arkOp?: Record<string, any> | null, sourceOpId?: string, seenOpIds?: Set<string> | null, actor?: Record<string, any> | null, now?: number }} [opts]
 */
export function projectArkToBoard(arkDoc, boardDoc, binding, opts = {}) {
 const sheetId = opts.sheetId || binding?.targetSubId || arkDoc?.activeSheetId || 'sheet_1';
 if (!arkDoc?.sheets?.[sheetId] || !boardDoc || !binding) {
  return {ok: false, skipped: true, reason: 'invalid-input', boardDoc, binding, ops: [], overLimitTargets: {sections: new Map(), notes: new Map()}};
 }
 if (isProjectionEcho(opts.arkOp, binding.id, opts.seenOpIds)) {
  return {ok: true, skipped: true, reason: 'echo', boardDoc, binding, ops: [], overLimitTargets: {sections: new Map(), notes: new Map()}};
 }
 const sourceOpId = safeStr(opts.sourceOpId || opts.arkOp?.sourceOpId || `a2b_${arkDoc.seq ?? 0}`);
 if (opts.seenOpIds && opts.sourceOpId && opts.seenOpIds.has(opts.sourceOpId)) {
  return {ok: true, skipped: true, reason: 'duplicate-op-id', boardDoc, binding, ops: [], overLimitTargets: {sections: new Map(), notes: new Map()}};
 }
 rememberOpId(opts.seenOpIds, sourceOpId);

 const sheet = arkDoc.sheets[sheetId];
 const entityMap = binding.entityMap || {};
 const rowToEntity = invertEntityMap(entityMap);
 const actor = opts.actor || SYSTEM_ACTOR;
 const now = Number(opts.now) || Date.now();
 const ops = [];
 let nextBoard = boardDoc;

 if (opts.arkOp && isItemMetaOpType(opts.arkOp.type)) {
  const r = resolveArkMetaOpRow(opts.arkOp);
  const entKey = r !== null ? rowToEntity.get(r) : null;
  if (entKey?.startsWith('note:')) {
   const noteId = entKey.slice(5);
   const note = nextBoard.notes?.[noteId];
   if (note && !note.hidden && !note.masked && !note.redacted) {
    ops.push({...opts.arkOp, id: noteId, noteId, targetId: noteId, sourceProjectionId: binding.id, sourceOpId});
   }
  }
 }

 const evalRes = evaluateSheet(arkDoc, sheetId);
 const overLimitTargets = extractOverLimitTargets(arkDoc, sheetId, binding, evalRes.cells);
 const touchedKeys = extractTouchedKeysFromArkOp(opts.arkOp);
 const sectionsByTitle = new Map();
 for (const s of Object.values(boardDoc.sections || {})) {
  if (s?.title) sectionsByTitle.set(s.title.trim().toLowerCase(), s);
 }

 const isColTouched = (colIdx, rowIdx) => !touchedKeys || touchedKeys.has(cellKey(colIdx, rowIdx));

 for (const [entKey, rowStr] of Object.entries(entityMap)) {
  const r = Number(rowStr);
  if (!Number.isInteger(r) || r <= 0) continue;
  const titleCell = sheet.cells?.[cellKey(0, r)];
  if (titleCell?.redacted) continue;

  if (entKey.startsWith('sec:')) {
   const secId = entKey.slice(4);
   const sec = boardDoc.sections?.[secId];
   if (!sec || sec.hidden || sec.redacted) continue;
   const patch = {};
   const nextTitle = safeStr(titleCell?.raw).trim();
   if (isColTouched(0, r) && nextTitle && nextTitle !== sec.title) patch.title = nextTitle;
   const hintRaw = safeStr(sheet.cells?.[cellKey(5, r)]?.raw);
   if (isColTouched(5, r) && hintRaw !== safeStr(sec.hint)) patch.hint = hintRaw;
   if (Object.keys(patch).length) ops.push({type: 'section.update', id: secId, patch, sourceProjectionId: binding.id, sourceOpId});
   continue;
  }

  if (!entKey.startsWith('note:')) continue;
  const noteId = entKey.slice(5);
  const note = boardDoc.notes?.[noteId];
  if (!note || note.hidden || note.masked || note.redacted) continue;

  const patch = {};
  const colA = safeStr(titleCell?.raw);
  const colB = safeStr(sheet.cells?.[cellKey(1, r)]?.raw).trim();
  const colC = safeStr(sheet.cells?.[cellKey(2, r)]?.raw).trim();
  const colDCell = sheet.cells?.[cellKey(3, r)];
  const colF = safeStr(sheet.cells?.[cellKey(5, r)]?.raw);

  if (note.title || note.kind === 'ticket') {
   if (isColTouched(0, r) && colA !== safeStr(note.title)) patch.title = colA;
   if (isColTouched(5, r) && colF !== safeStr(note.text)) patch.text = colF;
  } else if (isColTouched(0, r) && colA !== safeStr(note.text)) {
   patch.text = colA;
  }

  const curSecTitle = note.sectionId ? safeStr(boardDoc.sections?.[note.sectionId]?.title) : 'Utan sektion';
  if (isColTouched(1, r) && colB && colB.toLowerCase() !== curSecTitle.toLowerCase()) {
   const targetSec = colB.toLowerCase() === 'utan sektion' ? null : sectionsByTitle.get(colB.toLowerCase()) || null;
   if (targetSec || colB.toLowerCase() === 'utan sektion') {
    const coords = computeDropCoordsInSection(boardDoc, targetSec, noteId, note);
    patch.x = coords.x;
    patch.y = coords.y;
   }
  }

  const prevOwner = safeStr(note.claimedBy?.name).trim();
  if (isColTouched(2, r) && colC !== prevOwner) {
   patch.claimedBy = colC ? {id: note.claimedBy?.id || `ark:${colC.toLowerCase().replace(/\s+/g, '_')}`, name: colC, at: now} : null;
  }

  if (isColTouched(3, r) && (colDCell !== undefined || extractNoteNumericValue(note, boardDoc.settings) !== null)) {
   const parsedNum =
    colDCell?.raw !== undefined && safeStr(colDCell.raw).trim() !== ''
     ? (parseNumericInput(colDCell.raw)?.numeric ??
       (Number.isFinite(Number(evalRes.cells?.[cellKey(3, r)]?.numeric)) ? evalRes.cells[cellKey(3, r)].numeric : null))
     : null;
   if (parsedNum !== extractNoteNumericValue(note, boardDoc.settings)) {
    patch.budget = parsedNum;
    if (patch.text === undefined && parseNumericInput(note.text) !== null && parsedNum !== null) {
     patch.text = String(parsedNum);
    }
   }
  }

  if (!touchedKeys && (!opts.arkOp || !isItemMetaOpType(opts.arkOp.type))) {
   const arkMeta = pruneItemMeta(sheet.rowMeta?.[String(r)] || sheet.cellMeta?.[cellKey(0, r)]);
   const curMeta = pruneItemMeta(note.meta);
   const hiddenComments = (curMeta?.comments || []).filter(
    c => c.visibility && c.visibility !== 'all' && !(arkMeta?.comments || []).some(ac => ac.id === c.id)
   );
   const mergedBack = hiddenComments.length ? pruneItemMeta({...(arkMeta || {}), comments: [...(arkMeta?.comments || []), ...hiddenComments]}) : arkMeta;
   if ((mergedBack || curMeta) && JSON.stringify(mergedBack || null) !== JSON.stringify(curMeta || null)) {
    patch.meta = mergedBack || {};
   }
  }

  if (Object.keys(patch).length) ops.push({type: 'note.update', id: noteId, patch, sourceProjectionId: binding.id, sourceOpId});
 }

 for (const bOp of ops) {
  const res = applyBoardOp(nextBoard, bOp, actor, now);
  if (res.ok) nextBoard = res.state;
 }
 reconcileSectionBudgetLimits(nextBoard, arkDoc, sheetId, binding, overLimitTargets, extractNoteNumericValue);
 const limitOps = buildBoardLimitOps(nextBoard, overLimitTargets, binding.id, sourceOpId);
 for (const lOp of limitOps) {
  ops.push(lOp);
  const res = applyBoardOp(nextBoard, lOp, actor, now);
  if (res.ok) nextBoard = res.state;
 }

 return {
  ok: true,
  skipped: false,
  boardDoc: nextBoard,
  binding: {...binding, lastTargetOpId: sourceOpId, updatedAt: now},
  sourceOpId,
  ops,
  overLimitTargets
 };
}

/** Kör ett symmetriskt synksteg mellan Board och Ark med strikt anti-loop. */
export function syncLiveProjectionStep({direction, boardDoc, arkDoc, binding, op = null, actor = SYSTEM_ACTOR, principalCtx = null, seenOpIds = null}) {
 if (direction === 'board-to-ark') {
  return projectBoardToArk(boardDoc, arkDoc, binding, {sourceOp: op, sourceOpId: op?.sourceOpId, seenOpIds, principalCtx});
 }
 return projectArkToBoard(arkDoc, boardDoc, binding, {arkOp: op, sourceOpId: op?.sourceOpId, seenOpIds, actor});
}
