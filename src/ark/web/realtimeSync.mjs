// Realtidssynk, undo/redo-invertering, grafkatalog och externa användningar för Concept | Ark.

import {connectRealtime} from '../../realtime/client.mjs';
import {computeDocumentStats, recordLocalRevision} from '../../suite/docStats.mjs';
import {fetchGraphCatalog} from '../../suite/graphClient.mjs';
import {bindRemoteBatchUndo, loadViewState} from '../../suite/tokens.mjs';
import {cellKey, colIndexToLabel, parseCellKey} from '../formula.mjs';
import {expandBoundsForMerges} from '../merges.mjs';
import {applyArkOp, applyArkPatch, createArkState} from '../model.mjs';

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
 'row:update',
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
 'chart:upsert',
 'chart:delete',
 'ark:rerollSeed'
]);

function snapshotCellForUndo(prev, key) {
 if (!prev) return {key, clear: true};
 return {
  key,
  raw: prev.raw,
  bg: prev.bg || '',
  bold: Boolean(prev.bold),
  italic: Boolean(prev.italic),
  align: prev.align || '',
  note: prev.note || '',
  kpi: Boolean(prev.kpi),
  kpiLabel: prev.kpiLabel || '',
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
 const sid = op.sheetId || prevDoc.activeSheetId;
 const sheet = prevDoc.sheets?.[sid];
 if (!sheet) return null;

 if (op.type === 'cell:set' || op.type === 'cell:toggleCheckbox') {
  const parsed = parseCellKey(op.key);
  if (!parsed) return null;
  return {
   type: 'cell:batch',
   sheetId: sid,
   changes: [snapshotCellForUndo(sheet.cells?.[parsed.key], parsed.key)]
  };
 }
 if (op.type === 'cell:batch') {
  const changes = [];
  for (const ch of op.changes || []) {
   const parsed = parseCellKey(ch.key);
   if (!parsed) continue;
   changes.push(snapshotCellForUndo(sheet.cells?.[parsed.key], parsed.key));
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
  editLog: Array.isArray(doc.editLog) ? doc.editLog.length : 0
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
  host.externalUsages = Array.isArray(data.usages) ? data.usages : [];
  if (host.xrayPinned || host.xrayAltHeld) host.renderXrayOverlay();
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
  host.emitSourceUpdated();
  host.render();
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
   host.render();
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
 if (!review?.targetId || typeof review.suggestedText !== 'string') return false;
 const sep = review.targetId.indexOf(':');
 if (sep < 0) return false;
 const sheetId = review.targetId.slice(0, sep);
 const key = review.targetId.slice(sep + 1);
 const sheet = host.doc?.sheets?.[sheetId];
 if (!sheet) return false;
 const currentRaw = safeStr(sheet.cells?.[key]?.raw);
 const selTxt = safeStr(review.selectedText);
 const nextRaw = selTxt && currentRaw.includes(selTxt) ? currentRaw.replace(selTxt, review.suggestedText) : review.suggestedText;
 return host.sendOp({type: 'cell:set', sheetId, key, raw: nextRaw});
}
