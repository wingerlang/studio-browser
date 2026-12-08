// Realtidssynk, undo/redo-invertering, grafkatalog och externa användningar för Concept | Ark.

import {isFacilitateEditingLocked} from '../../core/facilitate.mjs';
import {evaluateLayerRule, prepareArkLayerProjection} from '../../core/layerSecurity.mjs';
import {connectRealtime} from '../../realtime/client.mjs';
import {computeDocumentStats, recordLocalRevision} from '../../suite/docStats.mjs';
import {fetchGraphCatalog} from '../../suite/graphClient.mjs';
import {bindRemoteBatchUndo, loadViewState} from '../../suite/tokens.mjs';
import {cellKey, colIndexToLabel, parseCellKey} from '../formula.mjs';
import {expandBoundsForMerges} from '../merges.mjs';
import {applyArkOp, applyArkPatch, canEditArk, createArkState, isColumnHidden} from '../model.mjs';
import {extractRestorableWorkbookSnapshot} from '../modelState.mjs';
import {parseTableBounds} from '../tables.mjs';
import {captureTableSnapshot} from '../tableSmartOps.mjs';
import {getArkEditLogLength} from '../timeline.mjs';

const safeStr = v => (v === null || v === undefined ? '' : String(v));

const UNDOABLE_OPS = new Set([
 'cell:set',
 'cell:batch',
 'cell:merge',
 'cell:unmerge',
 'cell:setMerges',
 'cell:style',
 'cell:toggleCheckbox',
 'col:update',
 'col:setSecurity',
 'col:insert',
 'col:delete',
 'row:update',
 'row:insert',
 'row:delete',
 'ark:restoreSnapshot',
 'sheet:sort',
 'sheet:setFrozen',
 'formatRule:upsert',
 'formatRule:delete',
 'ruleTemplate:save',
 'ruleTemplate:delete',
 'ruleTemplate:apply',
 'table:create',
 'table:update',
 'table:delete',
 'table:sort',
 'table:reverse',
 'table:transpose',
 'table:dedupe',
 'table:addCalcCol',
 'table:aggregate',
 'chart:upsert',
 'chart:delete',
 'ark:rerollSeed',
 'target:lock',
 'target:unlock'
]);

function snapshotCellForUndo(prev, key) {
 if (!prev) return {key, clear: true};
 return {
  key,
  raw: prev.raw,
  bg: prev.bg || '',
  bold: Boolean(prev.bold),
  italic: Boolean(prev.italic),
  underline: Boolean(prev.underline),
  strike: Boolean(prev.strike),
  align: prev.align || '',
  note: prev.note || '',
  kpi: Boolean(prev.kpi),
  kpiLabel: prev.kpiLabel || '',
  format: prev.format || '',
  liveRef: prev.liveRef ? {...prev.liveRef} : null
 };
}

/** Returnerar true om operationen ska registreras i ångra/gör-om-stacken. */
export function isUndoableOp(op) {
 return UNDOABLE_OPS.has(op?.type);
}

/** Bygger en inverterad operation för att kunna ångra en lokal Ark-operation. */
export function buildInverseOp(prevDoc, op) {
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
 if (op.type === 'ark:restoreSnapshot' || op.type === 'col:insert' || op.type === 'col:delete' || op.type === 'row:insert' || op.type === 'row:delete') {
  const snapshot = extractRestorableWorkbookSnapshot(prevDoc);
  return snapshot ? {type: 'ark:restoreSnapshot', snapshot, reason: 'undo'} : null;
 }
 const sid = op.sheetId || prevDoc.activeSheetId;
 const sheet = prevDoc.sheets?.[sid];
 if (!sheet) return null;

 if (op.type === 'target:lock') {
  const tKey = parseCellKey(op.targetKey)?.key;
  if (!tKey) return null;
  const prevLock = sheet.lockedTargets?.[tKey];
  if (prevLock) {
   return {
    type: 'target:lock',
    sheetId: sid,
    targetKey: tKey,
    targetValue: prevLock.targetValue,
    byKey: prevLock.byKey,
    ...(prevLock.id ? {id: prevLock.id} : {})
   };
  }
  const bKey = parseCellKey(op.byKey)?.key || '';
  return {type: 'target:unlock', sheetId: sid, targetKey: tKey, ...(bKey ? {restoreByKey: bKey, restoreInputRaw: safeStr(sheet.cells?.[bKey]?.raw)} : {})};
 }
 if (op.type === 'target:unlock') {
  const tKey = parseCellKey(op.targetKey)?.key;
  const prevLock = tKey ? sheet.lockedTargets?.[tKey] : null;
  return prevLock
   ? {type: 'target:lock', sheetId: sid, targetKey: tKey, targetValue: prevLock.targetValue, byKey: prevLock.byKey, ...(prevLock.id ? {id: prevLock.id} : {})}
   : null;
 }

 if (op.type === 'cell:set' || op.type === 'cell:toggleCheckbox') {
  const parsed = parseCellKey(op.key);
  if (!parsed) return null;
  const changes = [snapshotCellForUndo(sheet.cells?.[parsed.key], parsed.key)];
  for (const lock of Object.values(sheet.lockedTargets || {})) {
   const bKey = parseCellKey(lock?.byKey)?.key;
   if (bKey && bKey !== parsed.key) changes.push(snapshotCellForUndo(sheet.cells?.[bKey], bKey));
  }
  return {
   type: 'cell:batch',
   sheetId: sid,
   changes
  };
 }
 if (op.type === 'cell:batch') {
  const changes = [];
  const seen = new Set();
  for (const ch of op.changes || []) {
   const parsed = parseCellKey(ch.key);
   if (!parsed || seen.has(parsed.key)) continue;
   seen.add(parsed.key);
   changes.push(snapshotCellForUndo(sheet.cells?.[parsed.key], parsed.key));
  }
  for (const lock of Object.values(sheet.lockedTargets || {})) {
   const bKey = parseCellKey(lock?.byKey)?.key;
   if (bKey && !seen.has(bKey)) {
    seen.add(bKey);
    changes.push(snapshotCellForUndo(sheet.cells?.[bKey], bKey));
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
    cellChanges.push(snapshotCellForUndo(sheet.cells?.[p.key], p.key));
   }
  } else if (bounds) {
   for (let r = bounds.r1; r <= bounds.r2; r++) {
    for (let c = bounds.c1; c <= bounds.c2; c++) {
     const k = cellKey(c, r);
     cellChanges.push(snapshotCellForUndo(sheet.cells?.[k], k));
    }
   }
  }
  return {
   type: 'cell:setMerges',
   sheetId: sid,
   merges: prevMerges,
   cellChanges
  };
 }
 if (op.type === 'cell:style') {
  const changes = [];
  const seen = new Set();
  for (const k of op.keys || []) {
   const canon = parseCellKey(k)?.key;
   if (!canon || seen.has(canon)) continue;
   seen.add(canon);
   changes.push(snapshotCellForUndo(sheet.cells?.[canon], canon));
  }
  return changes.length ? {type: 'cell:batch', sheetId: sid, changes} : null;
 }
 if (op.type === 'col:update') {
  if (op.widths && typeof op.widths === 'object') {
   const widths = {};
   for (const cKey of Object.keys(op.widths)) {
    const c = Math.trunc(Number(cKey));
    if (!Number.isInteger(c) || c < 0) continue;
    widths[String(c)] = sheet.columns?.[String(c)]?.width ?? 130;
   }
   const cols = Object.keys(widths).map(Number);
   return cols.length ? {type: 'col:update', sheetId: sid, cols, widths} : null;
  }
  if (Array.isArray(op.cols) && op.cols.length) {
   if (op.patch?.width !== undefined) {
    const widths = {};
    for (const c of op.cols) widths[String(c)] = sheet.columns?.[String(c)]?.width ?? 130;
    return {type: 'col:update', sheetId: sid, cols: op.cols, widths};
   }
   const colIdx = op.cols[0];
   const prevCol = sheet.columns?.[String(colIdx)] || {
    title: colIndexToLabel(colIdx),
    type: 'text',
    width: 130
   };
   return {
    type: 'col:update',
    sheetId: sid,
    cols: op.cols,
    patch: {databar: Boolean(prevCol.databar)}
   };
  }
  const prevCol = sheet.columns?.[String(op.col)] || {
   title: colIndexToLabel(op.col),
   type: 'text',
   width: 130
  };
  return {
   type: 'col:update',
   sheetId: sid,
   col: op.col,
   patch: {...prevCol}
  };
 }
 if (op.type === 'col:setSecurity') {
  const col = Math.trunc(Number(op.col));
  if (!Number.isInteger(col) || col < 0) return null;
  const lbl = colIndexToLabel(col);
  const prevRule = sheet.columnSecurity?.[lbl] || sheet.columnSecurity?.[String(col)] || null;
  return {
   type: 'col:setSecurity',
   sheetId: sid,
   col,
   depthTier: prevRule?.depthTier || 'standard',
   ...(prevRule?.denyMode ? {denyMode: prevRule.denyMode} : {})
  };
 }
 if (op.type === 'row:update') {
  const rows = Array.isArray(op.rows) ? op.rows : op.row !== undefined ? [op.row] : [];
  if (!rows.length) return null;
  if (op.patch?.databar !== undefined) {
   const databars = {};
   for (const r of rows) databars[String(r)] = sheet.rowDatabars?.[String(r)] ?? false;
   return {type: 'row:update', sheetId: sid, databars};
  }
  const heights = {};
  for (const r of rows) heights[String(r)] = sheet.rowHeights?.[String(r)] ?? null;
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
  if (!prevTbl.sortDir)
   return {
    type: 'table:sort',
    sheetId: sid,
    tableId: op.tableId,
    dir: 'none'
   };
  return {
   type: 'table:sort',
   sheetId: sid,
   tableId: op.tableId,
   col: prevTbl.sortCol,
   dir: prevTbl.sortDir
  };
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
 if (op.type === 'ruleTemplate:save' && op.template?.id) {
  const prevTpl = prevDoc.ruleTemplates?.[op.template.id];
  return prevTpl ? {type: 'ruleTemplate:save', template: structuredClone(prevTpl)} : {type: 'ruleTemplate:delete', id: op.template.id};
 }
 if (op.type === 'ruleTemplate:delete') {
  const prevTpl = prevDoc.ruleTemplates?.[op.id];
  return prevTpl ? {type: 'ruleTemplate:save', template: structuredClone(prevTpl)} : null;
 }
 if (op.type === 'ruleTemplate:apply' && Array.isArray(op.ruleIds) && op.ruleIds.length) {
  return {type: 'formatRule:delete', sheetId: sid, ruleIds: op.ruleIds};
 }
 if (op.type === 'table:create' && op.id) {
  return {type: 'table:delete', sheetId: sid, tableId: op.id};
 }
 if (op.type === 'table:update' && op.tableId) {
  const prevTbl = sheet.tables?.[op.tableId];
  const bounds = prevTbl ? parseTableBounds(prevTbl, sheet.name) : null;
  if (!bounds) return null;
  const snapshot = captureTableSnapshot(sheet, {
   c1: bounds.c1,
   r1: bounds.r1,
   c2: bounds.c2,
   r2: Math.min(sheet.rowCount || 500, bounds.r2 + 1)
  });
  return snapshot ? {type: 'table:restoreSnapshot', sheetId: sid, snapshot} : null;
 }
 if (op.type === 'table:reverse' || op.type === 'table:dedupe') {
  const prevTbl = sheet.tables?.[op.tableId];
  const bounds = prevTbl ? parseTableBounds(prevTbl, sheet.name) : null;
  const snapshot = bounds ? captureTableSnapshot(sheet, bounds) : null;
  return snapshot ? {type: 'table:restoreSnapshot', sheetId: sid, snapshot} : null;
 }
 if (op.type === 'table:transpose') {
  const prevTbl = sheet.tables?.[op.tableId];
  const bounds = prevTbl ? parseTableBounds(prevTbl, sheet.name) : null;
  if (!bounds) return null;
  const rowSpan = bounds.r2 - bounds.r1 + 1;
  const colSpan = bounds.c2 - bounds.c1 + 1;
  const snapshot = captureTableSnapshot(sheet, {
   c1: bounds.c1,
   r1: bounds.r1,
   c2: Math.max(bounds.c2, bounds.c1 + rowSpan - 1),
   r2: Math.max(bounds.r2, bounds.r1 + colSpan - 1)
  });
  return snapshot ? {type: 'table:restoreSnapshot', sheetId: sid, snapshot} : null;
 }
 if (op.type === 'table:addCalcCol') {
  const prevTbl = sheet.tables?.[op.tableId];
  const bounds = prevTbl ? parseTableBounds(prevTbl, sheet.name) : null;
  const snapshot = bounds ? captureTableSnapshot(sheet, {c1: bounds.c1, r1: bounds.r1, c2: bounds.c2 + 1, r2: bounds.r2}) : null;
  return snapshot ? {type: 'table:restoreSnapshot', sheetId: sid, snapshot} : null;
 }
 if (op.type === 'table:aggregate') {
  if (op.target === 'new_sheet' && op.newSheetId) {
   return {type: 'table:restoreSnapshot', sheetId: sid, deleteSheetId: op.newSheetId};
  }
  const prevTbl = sheet.tables?.[op.tableId];
  const bounds = prevTbl ? parseTableBounds(prevTbl, sheet.name) : null;
  if (!bounds) return null;
  const fnCount = Math.max(1, Array.isArray(op.aggFns) ? op.aggFns.length : 1);
  const startC = bounds.c2 + 2;
  const maxR = Math.max(bounds.r2 + 2, bounds.r1 + (bounds.r2 - bounds.r1) + 2);
  const snapshot = captureTableSnapshot(sheet, {
   c1: startC,
   r1: bounds.r1,
   c2: startC + fnCount,
   r2: maxR
  });
  return snapshot ? {type: 'table:restoreSnapshot', sheetId: sid, snapshot, removeTableId: op.newTableId || null} : null;
 }
 if (op.type === 'table:delete') {
  const prevTbl = sheet.tables?.[op.tableId];
  return prevTbl
   ? {
      type: 'table:create',
      sheetId: sid,
      ...structuredClone(prevTbl),
      seedHeaders: false
     }
   : null;
 }
 if (op.type === 'chart:upsert' && op.id) {
  const prevCh = sheet.charts?.[op.id];
  return prevCh
   ? {
      ...structuredClone(prevCh),
      type: 'chart:upsert',
      sheetId: sid,
      chartType: prevCh.type
     }
   : {type: 'chart:delete', sheetId: sid, chartId: op.id};
 }
 if (op.type === 'chart:delete') {
  const prevCh = sheet.charts?.[op.chartId];
  return prevCh
   ? {
      ...structuredClone(prevCh),
      type: 'chart:upsert',
      sheetId: sid,
      chartType: prevCh.type
     }
   : null;
 }
 return null;
}

/** Beräknar visuell signatur för att undvika onödiga omrenderingar vid synk. */
export function docVisualSig(doc) {
 if (!doc) return '';
 return JSON.stringify({
  ...doc,
  seq: 0,
  editLog: getArkEditLogLength(doc)
 });
}

function buildAuthHeaders(host) {
 const headers = {};
 const tkt = host.getAttribute('ticket') || '';
 const adm = host.getAttribute('admin-key') || localStorage.getItem(`emergens.board.admin.${host.roomId}`) || '';
 if (tkt) headers.authorization = `Bearer ${tkt}`;
 if (adm) headers['x-admin-key'] = adm;
 return headers;
}

/** Hämtar grafkatalog för @-omnämnanden och [[ref:...]]-chips. */
export async function loadArkGraphCatalog(host) {
 if (host._graphCatalog) return host._graphCatalog;
 try {
  host._graphCatalog = await fetchGraphCatalog({
   server: host.server,
   getHeaders: () => buildAuthHeaders(host)
  });
  const sheet = host.activeSheet();
  const hasMentionCell = Boolean(
   sheet && Object.values(sheet.cells || {}).some(c => typeof c?.raw === 'string' && (c.raw.includes('@') || c.raw.includes('[[')))
  );
  if (hasMentionCell && !host.isEditingFocusedElement()) {
   host.render();
  }
 } catch {
  // Ignorera nätverksfel
 }
 return host._graphCatalog;
}

/** Hämtar externa användningar för Röntgen-vyn. */
export async function fetchArkExternalUsages(host) {
 if (!host.roomId || Date.now() - host._whereUsedFetchedAt < 10_000) return;
 host._whereUsedFetchedAt = Date.now();
 try {
  const headers = buildAuthHeaders(host);
  const res = await fetch(`${host.server}/api/graph/where-used?ref=${encodeURIComponent(host.roomId)}`, {headers});
  if (!res.ok) return;
  const data = await res.json();
  const nextUsages = Array.isArray(data.usages) ? data.usages : [];
  if (JSON.stringify(nextUsages) !== JSON.stringify(host.externalUsages || [])) {
   host.externalUsages = nextUsages;
   if (host.xrayPinned || host.xrayAltHeld) {
    host._lastXrayDomSig = '';
    host.renderXrayOverlay();
   }
  }
 } catch {
  // Ignorera nätverksfel
 }
}

/** Ansluter WebSocket-realtidssynk för Ark-rummet. */
export function connectArkRealtime(host) {
 host.rt?.close?.();
 if (!host.roomId) {
  host.initLocalDoc();
  return;
 }
 const wsBase = host.server.replace(/^http/, 'ws');
 const ticket = host.getAttribute('ticket') || undefined;
 const adminKey = host.getAttribute('admin-key') || localStorage.getItem(`emergens.board.admin.${host.roomId}`) || undefined;
 const name = host.getAttribute('name') || 'Deltagare';
 try {
  host.rt = connectRealtime({
   url: `${wsBase}/ws`,
   room: host.roomId,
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
  host.initLocalDoc();
  return;
 }

 host.rt.on('welcome', (msg, initialDoc) => {
  host.me = msg?.me ?? host.rt.me;
  host.docAccess = msg?.meta?.access ?? host.docAccess;
  const doc = initialDoc ?? msg?.doc ?? null;
  const saved = loadViewState(host.roomId);
  if (typeof saved?.gridZoom === 'number' && saved.gridZoom >= 0.85 && saved.gridZoom <= 1.5) {
   host.gridZoom = saved.gridZoom;
  }
  host.calcRowPrefs = host._normalizeCalcRowPrefs(saved?.calcRowPrefs || loadViewState('ark_calc_prefs', host._defaultCalcRowPrefs));
  host.doc = doc
   ? {
      ...doc,
      activeSheetId: saved.activeSheetId && doc.sheets?.[saved.activeSheetId] ? saved.activeSheetId : doc.activeSheetId
     }
   : createArkState({
      id: host.roomId,
      template: host.getAttribute('template') || 'blank'
     });
  host.clearFxDirtyState?.();
  host.emitSourceUpdated();
  host.render();
  host.applyCellHashFromLocation?.();
 });

 host.rt.on('doc', doc => {
  if (host._applyingLocalOp) return;
  const saved = loadViewState(host.roomId);
  const nextDoc = doc
   ? {
      ...doc,
      activeSheetId: saved.activeSheetId && doc.sheets?.[saved.activeSheetId] ? saved.activeSheetId : doc.activeSheetId
     }
   : doc;
  const nextSig = docVisualSig(nextDoc);
  host.doc = nextDoc;
  host._timelineStepsCache = null;
  if (nextSig && nextSig === host._lastDocSig) {
   host.updateSaveUi();
   return;
  }
  host.emitSourceUpdated();
  host.dispatchEvent(
   new CustomEvent('studio-activity', {
    bubbles: true,
    composed: true,
    detail: {source: 'ark', room: host.roomId}
   })
  );
  if (host.isTimeTraveling()) {
   host.syncTimelineBarUi();
   return;
  }
  if (!host.isEditingFocusedElement()) {
   if (!host.isDraggingPointRef && !host.root?.querySelector?.('.suite-ref-popover')) {
    host.clearFxDirtyState?.();
   }
   host.render();
  }
  const activeSheet = nextDoc?.sheets?.[nextDoc?.activeSheetId];
  const myId = host.me?.id;
  if (activeSheet && myId) {
   const shift = activeSheet.lastAutoShift;
   if (shift && shift.actorId === myId && Number(shift.at) > Number(host._lastHandledCollabAt || 0)) {
    host._lastHandledCollabAt = Number(shift.at);
    const p = parseCellKey(shift.toKey);
    if (p) {
     host.setSelection(p.col, p.row, false);
     host.showToast?.(`↳ ${shift.fromKey} hanns före — din text placerades på ${shift.toKey}`);
    }
   }
   const claim = activeSheet.lastClaimedRow;
   if (claim && claim.actorId === myId && Number(claim.at) > Number(host._lastHandledCollabAt || 0)) {
    host._lastHandledCollabAt = Number(claim.at);
    const p = parseCellKey(claim.focusKey);
    if (p) {
     host.setSelection(p.col, p.row, false);
     host.showToast?.(`✓ Din egen rad (${claim.row + 1}) har skapats`);
    }
   }
  }
 });

 host.rt.on('signal', (kind, data, from) => {
  if (kind === 'ark-cursor' && data?.key) {
   host.remoteCursors.set(String(from || 'peer'), {
    ...data,
    at: Date.now()
   });
   host.renderRemoteCursors();
   return;
  }
  if (kind === 'live-impulse' && data?.impulse && data?.sheetId) {
   host.triggerDependencyImpulse(data.sheetId, data.impulse);
   return;
  }
  if (kind === 'access-changed' && data?.access) {
   host.docAccess = data.access;
   host.docBar?.sync();
  }
 });

 host.rt.on('saveState', st => {
  host.saveState = st || 'saved';
  if (host.saveState === 'saved') {
   host.lastSavedAt = Date.now();
   if (host.doc) {
    recordLocalRevision(host.roomId || host.doc.id, {
     tool: 'ark',
     title: host.doc.title,
     label: 'Sparad',
     summary: computeDocumentStats('ark', host.doc).primaryLabel
    });
   }
  }
  host.updateSaveUi();
 });

 bindRemoteBatchUndo(host.rt, host.history, {
  onBatch: info => {
   if (info?.label) host.showToast(`✓ ${info.label} (Ctrl+Z ångrar)`);
  }
 });
}

/** Applicerar granskat textförslag från Review-verktygsraden på en cell. */
export function applySuggestedArkEdit(host, review) {
 if (
  !host?.doc ||
  host.me?.role === 'viewer' ||
  (host.doc.closedAt && host.me?.role !== 'admin') ||
  host.docAccess?.readOnly ||
  host.hasAttribute?.('readonly')
 ) {
  return false;
 }
 const canMutate =
  typeof host.canMutateDoc === 'function'
   ? host.canMutateDoc()
   : canEditArk(host.doc, host.me) && (!isFacilitateEditingLocked(host.doc) || host.me?.role === 'admin');
 if (!canMutate) return false;
 if (typeof review?.targetId !== 'string' || typeof review.suggestedText !== 'string') return false;
 const sep = review.targetId.indexOf(':');
 if (sep < 0) return false;
 const sheetId = review.targetId.slice(0, sep);
 const parsed = parseCellKey(review.targetId.slice(sep + 1));
 if (!parsed) return false;
 const key = parsed.key;
 const sheet = host.doc.sheets?.[sheetId];
 if (!sheet) return false;
 const colMeta = sheet.columns?.[String(parsed.col)] || sheet.columns?.[colIndexToLabel(parsed.col)];
 if (colMeta?.redacted || isColumnHidden(sheet, parsed.col)) return false;
 const principalId = /** @type {{ principalId?: string; id?: string } | null | undefined} */ (host.me)?.principalId || host.me?.id || '';
 const layerCtx = {viewerPrincipalId: principalId};
 const sheetSec = sheet.depthTier ? {...(sheet.security || {}), depthTier: sheet.depthTier} : sheet.security;
 if (sheetSec && !evaluateLayerRule(sheetSec, layerCtx)) return false;
 const prep = prepareArkLayerProjection(host.doc, sheetId, principalId, sheet.cellSecurity || {});
 if (prep.hiddenColumns.has(parsed.col) || prep.hiddenRows.has(parsed.row)) return false;
 const effSec = prep.effectiveCellSecurity?.[key];
 if (effSec && !evaluateLayerRule(effSec, layerCtx)) return false;
 const cell = sheet.cells?.[key];
 if (cell?.redacted || cell?.liveRef?.readOnly) return false;
 const currentRaw = safeStr(cell?.raw);
 const selTxt = safeStr(review.selectedText);
 const nextRaw = selTxt && currentRaw.includes(selTxt) ? currentRaw.replace(selTxt, review.suggestedText) : review.suggestedText;
 return Boolean(host.sendOp({type: 'cell:set', sheetId, key, raw: nextRaw}));
}
