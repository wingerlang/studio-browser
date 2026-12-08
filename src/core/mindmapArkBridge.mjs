// Live 1:1 Mindmap <-> Ark rollup-träd med indenterade rader, automatisk =SUMMA(...) över direkta barn,
// tvåvägssynk (applyMindmapAndArkSync), antiloop ({sourceProjectionId, sourceOpId}) och Zero-Leak ReBAC (T-1776).

import {computeImpulseEdges} from '../ark/deps.mjs';
import {cellKey, evaluateSheet, parseCellKey, parseNumericInput} from '../ark/formula.mjs';
import {applyArkOp} from '../ark/model.mjs';
import {applyMindmapOp} from '../mindmap/model.mjs';
import {isItemMetaOpType, projectItemMeta} from './itemMeta.mjs';
import {
 applyRowMetaEntry,
 extractTouchedKeysFromArkOp,
 invertEntityMap,
 rememberOpId,
 remapFormulaRowRefs,
 resolveArkMetaOpRow,
 sanitizeToneOrBg
} from './liveProjectionHelpers.mjs';
import {stripProtectedEntityMeta} from './liveProjectionSecurity.mjs';
import {
 MINDMAP_ARK_COLUMNS,
 buildDirectChildrenSumFormula,
 buildMindmapColumnsMeta,
 extractMindmapNodeValue,
 findPrecedingParentByDepth,
 isNodeDescendant,
 nodeDepth,
 resolveMindmapNodeVisibility,
 shouldApplySourceArkOp,
 shouldApplySourceMindmapOp,
 sortMindmapChildren
} from './mindmapArkBridgeHelpers.mjs';

export {MINDMAP_ARK_COLUMNS, buildDirectChildrenSumFormula, extractMindmapNodeValue, resolveMindmapNodeVisibility};

/**
 * @typedef {import('../types/core.d.mts').LiveProjectionBinding} MindmapProjectionBinding
 * @typedef {import('../types/core.d.mts').PrincipalContext} MindmapPrincipalContext
 */

const SYNCED_COL_COUNT = MINDMAP_ARK_COLUMNS.length;
const SYSTEM_ACTOR = Object.freeze({id: 'system:projection', name: 'Live-projektion', role: 'admin'});
const safeStr = v => (v === null || v === undefined ? '' : String(v));

/** Skapar en additiv 1:1-bindning mellan ett Mindmap-rum och ett Ark-blad. */
export function createMindmapArkBinding({id = '', mindmapId, arkId, sheetId = 'sheet_1', direction = 'two-way', now = Date.now()}) {
 return /** @type {MindmapProjectionBinding} */ ({
  id: safeStr(id).trim() || `mm_${mindmapId}_${arkId}_${sheetId}`,
  sourceTool: 'mindmap',
  sourceRoomId: safeStr(mindmapId),
  sourceSubId: 'root',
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
export function isMindmapProjectionEcho(op, bindingId, seenOpIds = null) {
 if (!op || typeof op !== 'object') return false;
 if (bindingId && op.sourceProjectionId === bindingId) return true;
 if (op.sourceOpId && seenOpIds?.has?.(op.sourceOpId)) return true;
 return false;
}

function emptyMindmapToArkResult(arkDoc, binding, sheetId, reason) {
 return {
  ok: reason !== 'invalid-input',
  skipped: true,
  reason,
  arkDoc,
  binding,
  sheetId,
  changedKeys: [],
  movedEntities: [],
  impulse: {sourceKeys: [], targetKeys: [], edges: []}
 };
}

/** Projicerar Mindmap-träd 1:1 till indenterade Ark-rader med automatisk `=SUMMA` över direkta barn och Zero-Leak ReBAC. */
export function projectMindmapToArk(mindmapDoc, arkDoc, binding, opts = {}) {
 const sheetId = opts.sheetId || binding?.targetSubId || arkDoc?.activeSheetId || 'sheet_1';
 if (!mindmapDoc?.nodes || !arkDoc?.sheets?.[sheetId] || !binding) {
  return emptyMindmapToArkResult(arkDoc, binding, sheetId, 'invalid-input');
 }
 if (isMindmapProjectionEcho(opts.sourceOp, binding.id, opts.seenOpIds)) {
  return emptyMindmapToArkResult(arkDoc, binding, sheetId, 'echo');
 }
 const sourceOpId = safeStr(opts.sourceOpId || opts.sourceOp?.sourceOpId || `m2a_${mindmapDoc.seq ?? 0}`);
 if (opts.seenOpIds && opts.sourceOpId && opts.seenOpIds.has(opts.sourceOpId)) {
  return emptyMindmapToArkResult(arkDoc, binding, sheetId, 'duplicate-op-id');
 }
 rememberOpId(opts.seenOpIds, sourceOpId);

 const prevSheet = arkDoc.sheets[sheetId];
 const prevEval = evaluateSheet(arkDoc, sheetId);
 const prevEntityMap = binding.entityMap || {};
 const principalCtx = opts.principalCtx || null;
 const viewerId = safeStr(principalCtx?.principalId || '');

 const planRows = [];
 const visitedIds = new Set();
 const walkTree = (nodeId, depth, parentTitle, parentVis) => {
  if (!nodeId || visitedIds.has(nodeId)) return;
  const node = mindmapDoc.nodes[nodeId];
  if (!node) return;
  visitedIds.add(nodeId);
  const vis = resolveMindmapNodeVisibility(node, mindmapDoc, principalCtx, parentVis);
  if (!vis.allowed && vis.denyMode === 'invisible') return;
  planRows.push({entityKey: `node:${node.id}`, node, depth, parentId: node.parentId || null, parentTitle, vis});
  if (!vis.allowed) return;
  for (const kid of sortMindmapChildren(mindmapDoc.nodes, node.id)) {
   walkTree(kid.id, depth + 1, safeStr(node.text), vis);
  }
 };
 walkTree(mindmapDoc.rootId || 'root', 0, '', null);

 const nextEntityMap = {};
 const rowRemap = new Map();
 const movedEntities = [];
 const directChildSheetRowsByParent = new Map();
 planRows.forEach((item, idx) => {
  const rowIdx = idx + 1;
  nextEntityMap[item.entityKey] = String(rowIdx);
  const oldRow = Number(prevEntityMap[item.entityKey]);
  if (Number.isInteger(oldRow) && oldRow !== rowIdx) {
   rowRemap.set(oldRow, rowIdx);
   movedEntities.push({entityKey: item.entityKey, fromRow: oldRow, toRow: rowIdx});
  }
  if (item.parentId && item.vis.allowed) {
   const arr = directChildSheetRowsByParent.get(item.parentId) || [];
   arr.push(rowIdx + 1);
   directChildSheetRowsByParent.set(item.parentId, arr);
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
  if (parsed && (parsed.col >= SYNCED_COL_COUNT || parsed.row > Math.max(prevMaxSyncedRow, lastSyncedRow))) {
   nextCellMeta[parsed.key] = structuredClone(meta);
  }
 }
 MINDMAP_ARK_COLUMNS.forEach((col, cIdx) => {
  nextCells[cellKey(cIdx, 0)] = {raw: col.title, bold: true};
 });

 for (let i = 0; i < planRows.length; i++) {
  const rowIdx = i + 1;
  const item = planRows[i];
  const node = item.node;
  if (!item.vis.allowed) {
   nextCells[cellKey(0, rowIdx)] = {raw: '[🔒 Skyddad gren]', redacted: true, ...(item.vis.labelHint ? {labelHint: item.vis.labelHint} : {})};
   nextCells[cellKey(1, rowIdx)] = {raw: String(item.depth), redacted: true};
   stripProtectedEntityMeta(node.meta);
   continue;
  }
  const childSheetRows = directChildSheetRowsByParent.get(node.id) || [];
  const hasChildren = childSheetRows.length > 0;
  const bg = item.depth <= 1 ? sanitizeToneOrBg(node.color) : '';
  nextCells[cellKey(0, rowIdx)] = {
   raw: `${'  '.repeat(item.depth)}${safeStr(node.text)}`,
   ...(hasChildren || item.depth === 0 ? {bold: true} : {}),
   ...(bg && item.depth === 0 ? {bg} : {})
  };
  nextCells[cellKey(1, rowIdx)] = {raw: String(item.depth)};
  if (item.parentTitle) nextCells[cellKey(2, rowIdx)] = {raw: item.parentTitle};
  if (hasChildren) nextCells[cellKey(3, rowIdx)] = {raw: buildDirectChildrenSumFormula('D', childSheetRows), bold: true};
  else {
   const numVal = extractMindmapNodeValue(node);
   if (numVal !== null) nextCells[cellKey(3, rowIdx)] = {raw: String(numVal)};
  }
  if (node.description) nextCells[cellKey(4, rowIdx)] = {raw: safeStr(node.description)};
  applyRowMetaEntry(nextRowMeta, nextCellMeta, rowIdx, projectItemMeta(node.meta, viewerId, {itemAuthorId: node.authorId}));
  if (node.security && typeof node.security === 'object') {
   nextCellSecurity[cellKey(0, rowIdx)] = structuredClone(node.security);
   nextCellSecurity[cellKey(3, rowIdx)] = structuredClone(node.security);
  }
 }

 const nextBinding = {...binding, entityMap: nextEntityMap, lastSourceOpId: sourceOpId, updatedAt: Number(opts.now) || Date.now()};
 const sheetPatch = {
  columns: {...(prevSheet.columns || {}), ...buildMindmapColumnsMeta()},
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
  if (safeStr(prevSheet.cells?.[k]?.raw) !== safeStr(nextCells[k]?.raw) || safeStr(prevEval.cells?.[k]?.display) !== safeStr(nextEval.cells?.[k]?.display))
   changedSet.add(k);
 }
 const changedKeys = [...changedSet];
 const impulse = changedKeys.length
  ? computeImpulseEdges(nextArkDoc, sheetId, changedKeys, prevEval.cells, nextEval.cells)
  : {sourceKeys: [], targetKeys: [], edges: []};
 return {ok: true, skipped: false, arkDoc: nextArkDoc, binding: nextBinding, sheetId, sheetPatch, sourceOpId, changedKeys, movedEntities, impulse};
}

/** Projicerar ändringar i Ark (ny rad, namnbyte, flytt/reparent, siffervärde, itemMeta) tillbaka till Mindmap. */
export function projectArkToMindmap(arkDoc, mindmapDoc, binding, opts = {}) {
 const sheetId = opts.sheetId || binding?.targetSubId || arkDoc?.activeSheetId || 'sheet_1';
 if (!arkDoc?.sheets?.[sheetId] || !mindmapDoc?.nodes || !binding) {
  return {ok: false, skipped: true, reason: 'invalid-input', mindmapDoc, binding, ops: []};
 }
 if (isMindmapProjectionEcho(opts.arkOp, binding.id, opts.seenOpIds)) {
  return {ok: true, skipped: true, reason: 'echo', mindmapDoc, binding, ops: []};
 }
 const sourceOpId = safeStr(opts.sourceOpId || opts.arkOp?.sourceOpId || `a2m_${arkDoc.seq ?? 0}`);
 if (opts.seenOpIds && opts.sourceOpId && opts.seenOpIds.has(opts.sourceOpId)) {
  return {ok: true, skipped: true, reason: 'duplicate-op-id', mindmapDoc, binding, ops: []};
 }
 rememberOpId(opts.seenOpIds, sourceOpId);

 const sheet = arkDoc.sheets[sheetId];
 const entityMap = {...(binding.entityMap || {})};
 const rowToEntity = invertEntityMap(entityMap);
 const actor = opts.actor || SYSTEM_ACTOR;
 const now = Number(opts.now) || Date.now();
 const ops = [];
 let nextMindmap = mindmapDoc;

 if (opts.arkOp && isItemMetaOpType(opts.arkOp.type)) {
  const r = resolveArkMetaOpRow(opts.arkOp);
  const entKey = r !== null ? rowToEntity.get(r) : null;
  if (entKey?.startsWith('node:')) {
   const nodeId = entKey.slice(5);
   const node = nextMindmap.nodes?.[nodeId];
   if (node && !node.hidden && !node.masked && !node.redacted) {
    const mOp = {...opts.arkOp, id: nodeId, targetId: nodeId, sourceProjectionId: binding.id, sourceOpId};
    ops.push(mOp);
    const res = applyMindmapOp(nextMindmap, mOp, actor, now);
    if (res.ok) nextMindmap = res.state;
   }
  }
 }

 const evalRes = evaluateSheet(arkDoc, sheetId);
 const touchedKeys = extractTouchedKeysFromArkOp(opts.arkOp);
 const isColTouched = (colIdx, rowIdx) => !touchedKeys || touchedKeys.has(cellKey(colIdx, rowIdx));
 const findNodeByTitle = title => {
  const needle = safeStr(title).replace(/^\s+/, '').trim().toLowerCase();
  return needle
   ? Object.values(nextMindmap.nodes || {}).find(n => n && !n.hidden && !n.masked && !n.redacted && safeStr(n.text).trim().toLowerCase() === needle) || null
   : null;
 };

 for (const r of [...rowToEntity.keys()].sort((a, b) => a - b)) {
  const entKey = rowToEntity.get(r);
  if (!entKey?.startsWith('node:')) continue;
  const nodeId = entKey.slice(5);
  const node = nextMindmap.nodes?.[nodeId];
  if (!node || node.hidden || node.masked || node.redacted) continue;
  const titleCell = sheet.cells?.[cellKey(0, r)];
  if (titleCell?.redacted) continue;

  const rawA = safeStr(titleCell?.raw);
  const cleanTitle = rawA.replace(/^\s+/, '').trim();
  const colB = safeStr(sheet.cells?.[cellKey(1, r)]?.raw).trim();
  const colC = safeStr(sheet.cells?.[cellKey(2, r)]?.raw).trim();
  const colDCell = sheet.cells?.[cellKey(3, r)];
  const colE = safeStr(sheet.cells?.[cellKey(4, r)]?.raw);

  const updateOp = {type: 'node.update', id: nodeId, sourceProjectionId: binding.id, sourceOpId};
  let hasUpdate = false;
  if (isColTouched(0, r) && cleanTitle && cleanTitle !== safeStr(node.text)) {
   updateOp.text = cleanTitle;
   hasUpdate = true;
  }
  if (isColTouched(4, r) && colE !== safeStr(node.description)) {
   updateOp.description = colE;
   hasUpdate = true;
  }
  const hasVisibleKids = Object.values(nextMindmap.nodes).some(n => n?.parentId === nodeId);
  if (!hasVisibleKids && isColTouched(3, r) && !safeStr(colDCell?.raw).trim().startsWith('=')) {
   const rawD = safeStr(colDCell?.raw).trim();
   const parsedNum =
    rawD !== ''
     ? (parseNumericInput(rawD)?.numeric ?? (Number.isFinite(Number(evalRes.cells?.[cellKey(3, r)]?.numeric)) ? evalRes.cells[cellKey(3, r)].numeric : null))
     : null;
   if (parsedNum !== extractMindmapNodeValue(node)) {
    updateOp.value = parsedNum;
    hasUpdate = true;
   }
  }
  if (hasUpdate) {
   ops.push(updateOp);
   const applied = applyMindmapOp(nextMindmap, updateOp, actor, now);
   if (applied.ok) nextMindmap = applied.state;
  }

  if (nodeId !== (nextMindmap.rootId || 'root')) {
   let targetParentId = null;
   const curParentTitle = node.parentId ? safeStr(nextMindmap.nodes?.[node.parentId]?.text).trim() : '';
   if (isColTouched(2, r) && colC && colC.toLowerCase() !== curParentTitle.toLowerCase()) {
    targetParentId = findNodeByTitle(colC)?.id || null;
   } else if (isColTouched(1, r) || isColTouched(0, r)) {
    const indentDepth = Math.floor((rawA.match(/^ */)?.[0]?.length || 0) / 2);
    const desiredDepth = isColTouched(1, r) && colB !== '' && Number.isInteger(Number(colB)) ? Math.max(1, Number(colB)) : indentDepth;
    if (desiredDepth > 0 && desiredDepth !== nodeDepth(nextMindmap.nodes, nodeId)) {
     targetParentId = findPrecedingParentByDepth(rowToEntity, nextMindmap.nodes, r, desiredDepth, nodeId);
    }
   }
   if (targetParentId && targetParentId !== node.parentId && !isNodeDescendant(nextMindmap.nodes, nodeId, targetParentId)) {
    const moveOp = {type: 'node.move', id: nodeId, newParentId: targetParentId, sourceProjectionId: binding.id, sourceOpId};
    ops.push(moveOp);
    const moved = applyMindmapOp(nextMindmap, moveOp, actor, now);
    if (moved.ok) nextMindmap = moved.state;
   }
  }
 }

 const candidateRows = new Set();
 for (const k of Object.keys(sheet.cells || {})) {
  const p = parseCellKey(k);
  if (p && p.row >= 1 && !rowToEntity.has(p.row)) candidateRows.add(p.row);
 }
 for (const r of [...candidateRows].sort((a, b) => a - b)) {
  const rawA = safeStr(sheet.cells?.[cellKey(0, r)]?.raw);
  const cleanTitle = rawA.replace(/^\s+/, '').trim();
  if (!cleanTitle || sheet.cells?.[cellKey(0, r)]?.redacted) continue;
  if (touchedKeys && !isColTouched(0, r) && !isColTouched(2, r) && !isColTouched(3, r)) continue;
  const colB = safeStr(sheet.cells?.[cellKey(1, r)]?.raw).trim();
  const colC = safeStr(sheet.cells?.[cellKey(2, r)]?.raw).trim();
  const colD = safeStr(sheet.cells?.[cellKey(3, r)]?.raw).trim();
  const colE = safeStr(sheet.cells?.[cellKey(4, r)]?.raw);

  let parentId = nextMindmap.rootId || 'root';
  if (colC) {
   parentId = findNodeByTitle(colC)?.id || parentId;
  } else {
   const indentDepth = Math.floor((rawA.match(/^ */)?.[0]?.length || 0) / 2);
   const desiredDepth = colB !== '' && Number.isInteger(Number(colB)) ? Math.max(1, Number(colB)) : indentDepth;
   if (desiredDepth > 1) parentId = findPrecedingParentByDepth(rowToEntity, nextMindmap.nodes, r, desiredDepth) || parentId;
  }

  const numVal = colD && !colD.startsWith('=') ? (parseNumericInput(colD)?.numeric ?? null) : null;
  const newId = `mm_ark_${r}_${(nextMindmap.seq || 0) + ops.length + 1}`;
  const addOp = {
   type: 'node.add',
   id: newId,
   parentId,
   text: cleanTitle,
   ...(numVal !== null ? {value: numVal} : {}),
   ...(colE ? {description: colE} : {}),
   sourceProjectionId: binding.id,
   sourceOpId
  };
  const added = applyMindmapOp(nextMindmap, addOp, actor, now);
  if (added.ok) {
   nextMindmap = added.state;
   ops.push(addOp);
   entityMap[`node:${newId}`] = String(r);
   rowToEntity.set(r, `node:${newId}`);
  }
 }
 return {ok: true, skipped: false, mindmapDoc: nextMindmap, binding: {...binding, entityMap, lastTargetOpId: sourceOpId, updatedAt: now}, sourceOpId, ops};
}

/** Kör ett symmetriskt tvåvägssynksteg mellan Mindmap och Ark med anti-loop och uppdaterat =SUMMA-träd. */
export function applyMindmapAndArkSync({
 direction = 'mindmap-to-ark',
 mindmapDoc,
 arkDoc,
 binding,
 op = null,
 actor = SYSTEM_ACTOR,
 principalCtx = null,
 seenOpIds = null,
 sheetId = null,
 applySourceOp = undefined,
 now = Date.now()
}) {
 if (!mindmapDoc || !arkDoc || !binding) {
  return {ok: false, skipped: true, reason: 'invalid-input', direction, mindmapDoc, arkDoc, binding, ops: [], changedKeys: []};
 }
 if (isMindmapProjectionEcho(op, binding.id, seenOpIds)) {
  const isDup = Boolean(op?.sourceOpId && seenOpIds?.has?.(op.sourceOpId) && op.sourceProjectionId !== binding.id);
  return {ok: true, skipped: true, reason: isDup ? 'duplicate-op-id' : 'echo', direction, mindmapDoc, arkDoc, binding, ops: [], changedKeys: []};
 }
 const targetSheetId = sheetId || binding.targetSubId || arkDoc.activeSheetId || 'sheet_1';

 if (direction === 'mindmap-to-ark') {
  let nextMindmap = mindmapDoc;
  if (op && (applySourceOp === true || (applySourceOp === undefined && shouldApplySourceMindmapOp(nextMindmap, op)))) {
   const applied = applyMindmapOp(nextMindmap, op, actor, now);
   if (!applied.ok) return {ok: false, skipped: true, reason: applied.error, direction, mindmapDoc, arkDoc, binding, ops: [], changedKeys: []};
   nextMindmap = applied.state;
  }
  const res = projectMindmapToArk(nextMindmap, arkDoc, binding, {
   sheetId: targetSheetId,
   sourceOp: op,
   sourceOpId: op?.sourceOpId,
   seenOpIds,
   principalCtx,
   now
  });
  return {...res, direction, mindmapDoc: nextMindmap, ops: []};
 }

 let nextArk = arkDoc;
 if (op && (applySourceOp === true || (applySourceOp === undefined && shouldApplySourceArkOp(nextArk, targetSheetId, op)))) {
  nextArk = applyArkOp(nextArk, op.sheetId ? op : {...op, sheetId: targetSheetId}, actor);
 }
 const res = projectArkToMindmap(nextArk, mindmapDoc, binding, {sheetId: targetSheetId, arkOp: op, sourceOpId: op?.sourceOpId, seenOpIds, actor, now});
 if (!res.ok || res.skipped) return {...res, direction, arkDoc: nextArk, changedKeys: []};

 let refreshedArk = nextArk;
 let nextBinding = res.binding;
 let changedKeys = [];
 if (res.ops.length > 0) {
  const rollup = projectMindmapToArk(res.mindmapDoc, nextArk, res.binding, {sheetId: targetSheetId, sourceOpId: `${res.sourceOpId}:rollup`, principalCtx, now});
  if (rollup.ok && !rollup.skipped) {
   refreshedArk = rollup.arkDoc;
   nextBinding = {...rollup.binding, lastTargetOpId: res.sourceOpId};
   changedKeys = rollup.changedKeys;
  }
 }
 return {
  ok: true,
  skipped: false,
  direction,
  mindmapDoc: res.mindmapDoc,
  arkDoc: refreshedArk,
  binding: nextBinding,
  sourceOpId: res.sourceOpId,
  ops: res.ops,
  changedKeys
 };
}
