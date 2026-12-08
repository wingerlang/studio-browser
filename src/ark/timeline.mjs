// Stegvis redigeringstidslinje ("Tidsresa") och deterministisk omspelning för Concept | Ark.
// Ren ESM utan DOM-beroenden så både webbläsare, server och tester kan dela exakt samma motor.

import {cellKey, colIndexToLabel, parseCellKey, parseRangeRef} from './formula.mjs';

export const MAX_EDIT_LOG_ENTRIES = 150;
export const MAX_EDIT_LOG_BYTES = 450_000;
export const TIMELINE_SKIP_OPS = new Set(['sheet:setActive', 'ark:setTimer', 'widget.update']);

const safeStr = v => (v === null || v === undefined ? '' : String(v));

/** @param {any} op @returns {boolean} */
export function isTimelineTrackedOp(op) {
 return Boolean(op && typeof op.type === 'string' && !TIMELINE_SKIP_OPS.has(op.type));
}

/** @param {any} doc @returns {any} */
export function stripDocForTimelineBase(doc) {
 if (!doc || typeof doc !== 'object') return doc;
 const clone = structuredClone(doc);
 delete clone.editLog;
 if (clone.sheets && typeof clone.sheets === 'object') {
  for (const sh of Object.values(clone.sheets)) {
   if (sh && typeof sh === 'object') delete sh.cellHistory;
  }
 }
 return clone;
}

/** @param {any} doc @returns {any} */
export function stripEditLogFromDoc(doc) {
 if (!doc || typeof doc !== 'object') return doc;
 const clone = structuredClone(doc);
 delete clone.editLog;
 return clone;
}

function findAddedMapKey(prevMap, nextMap) {
 const prevKeys = new Set(Object.keys(prevMap || {}));
 return Object.keys(nextMap || {}).find(k => !prevKeys.has(k)) || null;
}

/**
 * Normaliserar en operation och låser genererade ID:n/frön från nextDoc för 100 % deterministisk omspelning.
 * @param {any} op
 * @param {any} prevDoc
 * @param {any} nextDoc
 * @returns {any}
 */
export function normalizeOpForEditLog(op, prevDoc, nextDoc) {
 const cloned = structuredClone(op);
 if (cloned && typeof cloned === 'object') delete cloned.evaluatedCells;
 const sid = cloned.sheetId || prevDoc?.activeSheetId || nextDoc?.activeSheetId;
 const prevSheet = prevDoc?.sheets?.[sid];
 const nextSheet = nextDoc?.sheets?.[sid];

 if (cloned.type === 'sheet:add' && !cloned.id && nextDoc?.activeSheetId) cloned.id = nextDoc.activeSheetId;
 else if (cloned.type === 'sheet:duplicate' && !cloned.newId && nextDoc?.activeSheetId) cloned.newId = nextDoc.activeSheetId;
 else if (cloned.type === 'table:create' && !cloned.id) cloned.id = findAddedMapKey(prevSheet?.tables, nextSheet?.tables) || cloned.id;
 else if (cloned.type === 'table:aggregate') {
  if (cloned.target === 'new_sheet' && !cloned.newSheetId && nextDoc?.activeSheetId && nextDoc.activeSheetId !== prevDoc?.activeSheetId) {
   cloned.newSheetId = nextDoc.activeSheetId;
  }
  const destSid = cloned.newSheetId || sid;
  const destPrev = prevDoc?.sheets?.[destSid];
  const destNext = nextDoc?.sheets?.[destSid];
  if (!cloned.newTableId) cloned.newTableId = findAddedMapKey(destPrev?.tables, destNext?.tables) || cloned.newTableId;
 } else if (cloned.type === 'chart:upsert' && !cloned.id) cloned.id = findAddedMapKey(prevSheet?.charts, nextSheet?.charts) || cloned.id;
 else if (cloned.type === 'range:upsert' && !cloned.id) cloned.id = findAddedMapKey(prevSheet?.namedRanges, nextSheet?.namedRanges) || cloned.id;
 else if (cloned.type === 'widget:upsert' && !cloned.id) cloned.id = findAddedMapKey(prevDoc?.widgets, nextDoc?.widgets) || cloned.id;
 else if (cloned.type === 'formatRule:upsert') {
  const nextRules = Array.isArray(nextSheet?.formatRules) ? nextSheet.formatRules : [];
  const prevIds = new Set((prevSheet?.formatRules || []).map(r => r?.id).filter(Boolean));
  const matched = cloned.rule?.id ? nextRules.find(r => r?.id === cloned.rule.id) : nextRules.find(r => r?.id && !prevIds.has(r.id));
  if (matched) cloned.rule = structuredClone(matched);
 } else if (cloned.type === 'ruleTemplate:save' && !cloned.template?.id) {
  const addedId = findAddedMapKey(prevDoc?.ruleTemplates, nextDoc?.ruleTemplates);
  if (addedId && nextDoc?.ruleTemplates?.[addedId]) cloned.template = structuredClone(nextDoc.ruleTemplates[addedId]);
 } else if (cloned.type === 'ruleTemplate:apply') {
  const prevIds = new Set((prevSheet?.formatRules || []).map(r => r?.id).filter(Boolean));
  const added = (nextSheet?.formatRules || []).filter(r => r?.id && !prevIds.has(r.id));
  if (added.length) cloned.ruleIds = added.map(r => r.id);
 } else if (cloned.type === 'scenario:save') {
  const scId = cloned.id || nextDoc?.activeScenarioId;
  if (scId && nextDoc?.scenarios?.[scId]) {
   cloned.id = scId;
   cloned.sheetValues = structuredClone(nextDoc.scenarios[scId].sheetValues || {});
  }
 } else if (cloned.type === 'ark:rerollSeed') {
  const evalNonces = {};
  for (const [kSid, sh] of Object.entries(nextDoc?.sheets || {})) evalNonces[kSid] = Number(sh?.evalNonce) || 0;
  return {
   type: 'ark:rerollSeed',
   randomSeed: nextDoc?.randomSeed || prevDoc?.randomSeed || 'ark_seed',
   randomSeeds: structuredClone(nextDoc?.randomSeeds || {}),
   evalNonces
  };
 }
 return cloned;
}

/**
 * Extraherar upp till 60 berörda cellnycklar från en operation för visuell markering under tidsresa.
 * @param {any} op
 * @param {any} [prevDoc]
 * @returns {string[]}
 */
export function extractChangedKeysForOp(op, prevDoc = null) {
 if (!op || typeof op !== 'object') return [];
 const out = [];
 const seen = new Set();
 const pushKey = raw => {
  const p = parseCellKey(raw);
  if (!p || seen.has(p.key) || out.length >= 60) return;
  seen.add(p.key);
  out.push(p.key);
 };
 const pushBounds = (c1, r1, c2, r2) => {
  for (let r = Math.min(r1, r2); r <= Math.max(r1, r2) && out.length < 60; r++) {
   for (let c = Math.min(c1, c2); c <= Math.max(c1, c2) && out.length < 60; c++) pushKey(cellKey(c, r));
  }
 };

 if (op.type === 'cell:set' || op.type === 'cell:toggleCheckbox') pushKey(op.key);
 else if (op.type === 'cell:batch' && Array.isArray(op.changes)) op.changes.forEach(ch => pushKey(ch?.key));
 else if (op.type === 'cell:style' && Array.isArray(op.keys)) op.keys.forEach(pushKey);
 else if (op.type === 'target:lock' || op.type === 'target:unlock') {
  if (op.targetKey) pushKey(op.targetKey);
  if (op.byKey) pushKey(op.byKey);
 } else if (op.type === 'cell:setMerges' && Array.isArray(op.cellChanges)) op.cellChanges.forEach(ch => pushKey(ch?.key));
 else if (op.type === 'cell:merge' || op.type === 'cell:unmerge') {
  const sid = op.sheetId || prevDoc?.activeSheetId;
  const parsed = op.range ? parseRangeRef(op.range, prevDoc?.sheets?.[sid]?.name) : null;
  if (parsed) pushBounds(parsed.start.col, parsed.start.row, parsed.end.col, parsed.end.row);
  else if (op.c1 !== undefined && op.r1 !== undefined && op.c2 !== undefined && op.r2 !== undefined) {
   pushBounds(Number(op.c1) || 0, Number(op.r1) || 0, Number(op.c2) || 0, Number(op.r2) || 0);
  } else if (op.key) pushKey(op.key);
 }
 return out;
}

const STATIC_OP_LABELS = {
 'cell:unmerge': 'Delade upp sammanslagna celler',
 'cell:setMerges': 'Uppdaterade sammanslagna celler',
 'row:update': 'Justerade radhöjd eller staplar',
 'sheet:duplicate': 'Duplicerade blad',
 'sheet:delete': 'Tog bort blad',
 'formatRule:upsert': 'Sparade färgregel',
 'formatRule:delete': 'Tog bort färgregel',
 'ruleTemplate:save': 'Sparade regelmall',
 'ruleTemplate:delete': 'Tog bort regelmall',
 'ruleTemplate:apply': 'Applicerade regelmall',
 'table:update': 'Uppdaterade tabell',
 'table:delete': 'Tog bort tabellram',
 'table:reverse': 'Vände radordning i tabell',
 'table:transpose': 'Transponerade tabell',
 'table:dedupe': 'Tog bort dubblettrader',
 'table:addCalcCol': 'La till beräknad kolumn',
 'table:aggregate': 'Skapade aggregeringstabell',
 'table:restoreSnapshot': 'Återställde tabell',
 'chart:delete': 'Tog bort diagram',
 'range:delete': 'Tog bort namngivet område',
 'scenario:delete': 'Tog bort scenario',
 'widget:delete': 'Tog bort reglage',
 'ark:rerollSeed': 'Slumpade om värden'
};

/**
 * Skapar en kortfattad svensk sammanfattning av en Ark-redigering för tidslinjen.
 * @param {any} op
 * @param {any} [prevDoc]
 * @param {any} [nextDoc]
 * @returns {string}
 */
export function describeArkEditOp(op, prevDoc = null, nextDoc = null) {
 if (!op || typeof op !== 'object') return 'Redigering';
 if (STATIC_OP_LABELS[op.type]) return STATIC_OP_LABELS[op.type];
 if (op.type === 'target:lock') {
  return `Låste ${parseCellKey(op.targetKey)?.key || safeStr(op.targetKey)} = ${safeStr(op.targetValue)}`;
 }
 if (op.type === 'target:unlock') {
  return `Låste upp ${parseCellKey(op.targetKey)?.key || safeStr(op.targetKey)}`;
 }
 if (op.type === 'cell:set') {
  const key = parseCellKey(op.key)?.key || safeStr(op.key);
  if (op.clear || op.raw === '') return `${key} rensad`;
  if (op.raw === undefined && op.liveRef === null) return `${key} lossad från live-källa`;
  if (op.raw === undefined) return `${key} uppdaterad`;
  const txt = safeStr(op.raw).replace(/\s+/g, ' ').trim();
  return `${key} → "${txt.length > 34 ? `${txt.slice(0, 33)}…` : txt}"`;
 }
 if (op.type === 'cell:toggleCheckbox') {
  const key = parseCellKey(op.key)?.key || safeStr(op.key);
  const sid = op.sheetId || nextDoc?.activeSheetId || prevDoc?.activeSheetId;
  return `${key} ${safeStr(nextDoc?.sheets?.[sid]?.cells?.[key]?.raw).toLowerCase() === 'true' ? 'ikryssad' : 'avkryssad'}`;
 }
 if (op.type === 'cell:batch') {
  const n = Array.isArray(op.changes) ? op.changes.length : 0;
  return n === 1 ? describeArkEditOp({type: 'cell:set', ...op.changes[0]}, prevDoc, nextDoc) : `Uppdaterade ${n} celler`;
 }
 if (op.type === 'cell:style') {
  const n = Array.isArray(op.keys) ? op.keys.length : 0;
  return `Formaterade ${n} ${n === 1 ? 'cell' : 'celler'}`;
 }
 if (op.type === 'cell:merge') return `Slog ihop celler (${safeStr(op.range || 'område')})`;
 if (op.type === 'row:insert' || op.type === 'row:delete') {
  const cnt = Math.max(1, Math.trunc(Number(op.count) || 1));
  const row = Math.max(0, Math.trunc(Number(op.atRow) || 0)) + 1;
  return `${op.type === 'row:insert' ? 'Infogade' : 'Tog bort'} ${cnt} ${cnt === 1 ? 'rad' : 'rader'} vid rad ${row}`;
 }
 if (op.type === 'col:insert' || op.type === 'col:delete') {
  const cnt = Math.max(1, Math.trunc(Number(op.count) || 1));
  const lbl = colIndexToLabel(Math.max(0, Math.trunc(Number(op.atCol) || 0)));
  return `${op.type === 'col:insert' ? 'Infogade' : 'Tog bort'} ${cnt} ${cnt === 1 ? 'kolumn' : 'kolumner'} vid ${lbl}`;
 }
 if (op.type === 'col:update') {
  const wCols = op.widths && typeof op.widths === 'object' ? Object.keys(op.widths) : [];
  const targetCols = Array.isArray(op.cols) && op.cols.length ? op.cols : wCols.length ? wCols : [op.col ?? 0];
  const firstLbl = colIndexToLabel(Math.max(0, Math.trunc(Number(targetCols[0] ?? 0))));
  if (targetCols.length > 1) {
   const lastLbl = colIndexToLabel(Math.max(0, Math.trunc(Number(targetCols[targetCols.length - 1] ?? 0))));
   return `Uppdaterade kolumner ${firstLbl}–${lastLbl}`;
  }
  return `Uppdaterade kolumn ${firstLbl}`;
 }
 if (op.type === 'sheet:sort') return op.dir === 'none' ? 'Återställde sortering' : `Sorterade kolumn ${colIndexToLabel(Number(op.col) || 0)}`;
 if (op.type === 'table:sort') return op.dir === 'none' ? 'Återställde tabellsortering' : `Sorterade tabell (${colIndexToLabel(Number(op.col) || 0)})`;
 if (op.type === 'sheet:add') return `Nytt blad: ${safeStr(op.name || nextDoc?.sheets?.[nextDoc?.activeSheetId]?.name || 'Blad')}`;
 if (op.type === 'sheet:rename') return `Bytte bladnamn till ${safeStr(op.name)}`;
 if (op.type === 'sheet:setFrozen') return `Frysta rader/kolumner (${op.frozenRows ?? '-'}×${op.frozenCols ?? '-'})`;
 if (op.type === 'table:create') return `Skapade tabell (${safeStr(op.name || op.range || '')})`;
 if (op.type === 'chart:upsert') return `Uppdaterade diagram (${safeStr(op.title || op.chartType || 'diagram')})`;
 if (op.type === 'range:upsert') return `Namngav område "${safeStr(op.name)}"`;
 if (op.type === 'scenario:save') return `Sparade scenario "${safeStr(op.name)}"`;
 if (op.type === 'scenario:apply') return `Växlade scenario "${safeStr(op.name || op.id)}"`;
 if (op.type === 'widget:upsert') return `Uppdaterade reglage "${safeStr(op.title || 'Widget')}"`;
 if (op.type === 'ark:setTitle') return `Bytte titel till "${safeStr(op.title)}"`;
 if (op.type === 'ark:restoreSnapshot') {
  return op.targetStep !== undefined ? `Återställde till steg ${Number(op.targetStep)}` : 'Återställde arbetsbok';
 }
 return safeStr(op.type || 'Redigering');
}

/**
 * Lägger till en operation i arbetsbokens redigeringslogg och trimmar vid behov mot tak.
 * @param {any} prevDoc
 * @param {any} nextDoc
 * @param {any} op
 * @param {any} actor
 * @param {(doc: any, op: any, actor: any, options?: { skipEditLog?: boolean }) => any} applyFn
 */
export function appendArkEditLog(prevDoc, nextDoc, op, actor, applyFn) {
 if (!prevDoc || !nextDoc || !isTimelineTrackedOp(op)) return;
 const prevLog = prevDoc.editLog && typeof prevDoc.editLog === 'object' ? prevDoc.editLog : null;
 const base = prevLog?.base ? structuredClone(prevLog.base) : stripDocForTimelineBase(prevDoc);
 const entries = Array.isArray(prevLog?.entries) ? [...prevLog.entries] : [];
 let nextSeq = Number(prevLog?.nextSeq) || entries.length + 1;

 const normalizedOp = normalizeOpForEditLog(op, prevDoc, nextDoc);
 const actorObj = {
  id: safeStr(actor?.id || 'anon'),
  name: safeStr(actor?.name).trim() || 'Deltagare',
  role: safeStr(actor?.role || 'member')
 };
 const at = Number(op?.at) || Date.now();
 const seq = nextSeq++;
 entries.push({
  id: `ed_${seq}_${at.toString(36)}`,
  seq,
  at,
  by: actorObj.name,
  byId: actorObj.id,
  actor: actorObj,
  sheetId: op.sheetId || prevDoc.activeSheetId || nextDoc.activeSheetId || null,
  type: op.type,
  summary: describeArkEditOp(normalizedOp, prevDoc, nextDoc),
  changedKeys: extractChangedKeysForOp(normalizedOp, prevDoc),
  op: normalizedOp
 });

 const editLog = {base, entries, nextSeq};
 while (editLog.entries.length > MAX_EDIT_LOG_ENTRIES || (editLog.entries.length > 1 && JSON.stringify(editLog).length > MAX_EDIT_LOG_BYTES)) {
  const oldest = editLog.entries.shift();
  if (!oldest) break;
  const advanced = applyFn(editLog.base, oldest.op, oldest.actor || actorObj, {skipEditLog: true});
  if (advanced && advanced !== editLog.base) editLog.base = stripDocForTimelineBase(advanced);
 }
 nextDoc.editLog = editLog;
}

/**
 * @param {any} doc
 * @returns {{ source: 'cellHistory' | 'none', base: any, entries: any[], totalSteps: number }}
 */
function buildFallbackTimelineFromCellHistory(doc) {
 const rawEvents = [];
 for (const sid of doc?.sheetOrder || Object.keys(doc?.sheets || {})) {
  const sh = doc?.sheets?.[sid];
  if (!sh?.cellHistory || typeof sh.cellHistory !== 'object') continue;
  for (const [rawKey, list] of Object.entries(sh.cellHistory)) {
   if (!Array.isArray(list)) continue;
   const key = parseCellKey(rawKey)?.key || rawKey;
   list.forEach((item, idx) => {
    if (!item || typeof item !== 'object') return;
    rawEvents.push({
     sid,
     key,
     idx,
     at: Number(item.at) || 0,
     by: safeStr(item.by).trim() || 'Användare',
     byId: safeStr(item.byId || ''),
     from: safeStr(item.from),
     to: safeStr(item.to)
    });
   });
  }
 }
 if (!rawEvents.length) return {source: 'none', base: null, entries: [], totalSteps: 0};

 rawEvents.sort((a, b) => a.at - b.at || a.idx - b.idx || a.key.localeCompare(b.key));
 const base = stripDocForTimelineBase(doc);
 for (let i = rawEvents.length - 1; i >= 0; i--) {
  const ev = rawEvents[i];
  const sh = base?.sheets?.[ev.sid];
  if (!sh) continue;
  sh.cells = sh.cells && typeof sh.cells === 'object' ? sh.cells : {};
  if (ev.from === '') delete sh.cells[ev.key];
  else sh.cells[ev.key] = {...(sh.cells[ev.key] || {}), raw: ev.from};
 }

 const entries = rawEvents.map((ev, i) => ({
  id: `hist_${i + 1}`,
  seq: i + 1,
  at: ev.at,
  by: ev.by,
  byId: ev.byId,
  actor: {id: ev.byId || 'anon', name: ev.by, role: 'editor'},
  sheetId: ev.sid,
  type: 'cell:set',
  summary: ev.to === '' ? `${ev.key} rensad` : `${ev.key} → "${ev.to.length > 34 ? `${ev.to.slice(0, 33)}…` : ev.to}"`,
  changedKeys: [ev.key],
  op: {type: 'cell:set', sheetId: ev.sid, key: ev.key, raw: ev.to}
 }));

 return {source: 'cellHistory', base, entries, totalSteps: entries.length};
}

/**
 * Returnerar antalet loggade steg i `doc.editLog` oavsett lagringsformat (`{base, entries}` eller legacy-array).
 * Returnerar 0 om `editLog` saknas/strippats (bevarar Zero-Leak utan fallback till `cellHistory`).
 * @param {any} doc
 * @returns {number}
 */
export function getArkEditLogLength(doc) {
 if (Array.isArray(doc?.editLog?.entries)) return doc.editLog.entries.length;
 if (Array.isArray(doc?.editLog)) return doc.editLog.length;
 return 0;
}

/**
 * Returnerar sant om dokumentet har synlig tidslinjehistorik i `doc.editLog`.
 * @param {any} doc
 * @returns {boolean}
 */
export function hasArkEditLog(doc) {
 return getArkEditLogLength(doc) > 0;
}

/**
 * Returnerar komplett tidslinje för ett Ark-dokument (editLog i första hand, cellHistory som fallback).
 * @param {any} doc
 * @returns {{ source: 'editLog' | 'cellHistory' | 'none', base: any, entries: any[], totalSteps: number }}
 */
export function getArkTimeline(doc) {
 const entries = doc?.editLog?.entries;
 if (Array.isArray(entries) && entries.length > 0 && doc?.editLog?.base) {
  return {source: 'editLog', base: doc.editLog.base, entries, totalSteps: entries.length};
 }
 return buildFallbackTimelineFromCellHistory(doc);
}

/**
 * Återuppbygger arbetsbokens fullständiga tillstånd vid ett exakt tidslinjestege (0..totalSteps).
 * @param {any} doc
 * @param {number} stepIndex
 * @param {(doc: any, op: any, actor: any, options?: { skipEditLog?: boolean }) => any} applyFn
 * @param {{ docRef: any, states: Map<number, any> } | null} [stepCache]
 * @returns {{ doc: any, stepIndex: number, totalSteps: number, entry: any | null, changedKeys: string[], sheetId: string | null }}
 */
export function reconstructArkStateAtStep(doc, stepIndex, applyFn, stepCache = null) {
 const timeline = getArkTimeline(doc);
 const totalSteps = timeline.totalSteps;
 const clamped = Math.max(0, Math.min(totalSteps, Math.trunc(Number(stepIndex) || 0)));

 if (!doc || totalSteps === 0) {
  return {doc: stripEditLogFromDoc(doc), stepIndex: 0, totalSteps: 0, entry: null, changedKeys: [], sheetId: doc?.activeSheetId || null};
 }

 if (stepCache && stepCache.docRef !== doc) {
  stepCache.docRef = doc;
  stepCache.states = new Map();
 }

 const entry = clamped > 0 ? timeline.entries[clamped - 1] : null;
 if (clamped === totalSteps) {
  const finalDoc = stripEditLogFromDoc(doc);
  if (stepCache) stepCache.states.set(totalSteps, finalDoc);
  return {
   doc: structuredClone(finalDoc),
   stepIndex: totalSteps,
   totalSteps,
   entry,
   changedKeys: entry?.changedKeys || [],
   sheetId: entry?.sheetId || finalDoc?.activeSheetId || null
  };
 }

 if (stepCache?.states?.has(clamped)) {
  const cached = stepCache.states.get(clamped);
  return {
   doc: structuredClone(cached),
   stepIndex: clamped,
   totalSteps,
   entry,
   changedKeys: entry?.changedKeys || [],
   sheetId: entry?.sheetId || cached?.activeSheetId || null
  };
 }

 let startIdx = 0;
 let curDoc = stripEditLogFromDoc(timeline.base);
 if (stepCache?.states) {
  if (!stepCache.states.has(0)) stepCache.states.set(0, structuredClone(curDoc));
  for (let k = clamped - 1; k >= 0; k--) {
   if (stepCache.states.has(k)) {
    startIdx = k;
    curDoc = structuredClone(stepCache.states.get(k));
    break;
   }
  }
 }

 for (let i = startIdx; i < clamped; i++) {
  const stepEntry = timeline.entries[i];
  if (stepEntry?.op) {
   curDoc = applyFn(curDoc, stepEntry.op, stepEntry.actor || {id: stepEntry.byId || 'anon', name: stepEntry.by || 'Användare', role: 'admin'}, {
    skipEditLog: true
   });
  }
  if (stepCache?.states) stepCache.states.set(i + 1, structuredClone(curDoc));
 }

 return {
  doc: curDoc,
  stepIndex: clamped,
  totalSteps,
  entry,
  changedKeys: entry?.changedKeys || [],
  sheetId: entry?.sheetId || curDoc?.activeSheetId || null
 };
}
