// Enhetlig spårbarhet ("våra tillägg"), revisionsstegning och gemensam undo/redo-motor
// för alla Concept-linser i @emergens/tools. Ren ESM utan externa beroenden.

/** @param {number | string} [now] */
function toIsoTimestamp(now = Date.now()) {
 if (typeof now === 'string' && now.trim()) {
  const parsed = Date.parse(now);
  if (Number.isFinite(parsed)) return new Date(parsed).toISOString();
 }
 const ms = Number.isFinite(Number(now)) ? Number(now) : Date.now();
 return new Date(ms).toISOString();
}

function parseRevisionSeq(revisionId) {
 if (typeof revisionId !== 'string') return 0;
 const m = revisionId.match(/^rev_(\d+)/);
 return m ? Number(m[1]) : 0;
}

function formatRevisionId(seq) {
 return `rev_${Math.max(1, Math.floor(Number(seq) || 1))}`;
}

/**
 * Skapar ett nytt provenance-objekt för en Concept-nod eller atom.
 * @param {{ actorId?: string, changeSetId?: string | null, clonedFromNodeId?: string | null, now?: number | string, revisionId?: string | null }} [opts]
 */
export function createProvenance({actorId = 'system', changeSetId = null, clonedFromNodeId = null, now = Date.now(), revisionId = null} = {}) {
 const actor = String(actorId || 'system').trim() || 'system';
 const ts = toIsoTimestamp(now);
 const rev = typeof revisionId === 'string' && revisionId.trim() ? revisionId.trim() : formatRevisionId(1);
 return {
  createdBy: actor,
  createdAt: ts,
  updatedBy: actor,
  updatedAt: ts,
  revisionId: rev,
  changeSetId: changeSetId ? String(changeSetId) : null,
  clonedFromNodeId: clonedFromNodeId ? String(clonedFromNodeId) : null
 };
}

/**
 * Stegar befintligt provenance vid ändring; bevarar alltid skapare och klonursprung.
 * @param {ReturnType<typeof createProvenance> | null | undefined} prev
 * @param {{ actorId?: string, changeSetId?: string | null, now?: number | string }} [opts]
 */
export function touchProvenance(prev, {actorId = 'system', changeSetId = null, now = Date.now()} = {}) {
 if (!prev || typeof prev !== 'object') {
  return createProvenance({actorId, changeSetId, now});
 }
 const actor = String(actorId || prev.updatedBy || 'system').trim() || 'system';
 const ts = toIsoTimestamp(now);
 const nextSeq = parseRevisionSeq(prev.revisionId) + 1;
 return {
  createdBy: prev.createdBy ? String(prev.createdBy) : actor,
  createdAt: prev.createdAt ? String(prev.createdAt) : ts,
  updatedBy: actor,
  updatedAt: ts,
  revisionId: formatRevisionId(nextSeq),
  changeSetId: changeSetId ? String(changeSetId) : null,
  clonedFromNodeId: prev.clonedFromNodeId ? String(prev.clonedFromNodeId) : null
 };
}

/**
 * Skapar en delad operationslogg med stöd för batchar, redo-stack och valfri per-actor undo/redo.
 * @param {{ maxEntries?: number }} [opts]
 */
export function createOpLog({maxEntries = 500} = {}) {
 const limit = Math.max(1, Math.floor(Number(maxEntries) || 500));
 return {
  maxEntries: limit,
  seq: 0,
  entries: [],
  redoEntries: [],
  activeBatch: null
 };
}

function normalizeEntry(log, entry, batchMeta = null) {
 log.seq += 1;
 const id = entry?.id ? String(entry.id) : `op_${log.seq}`;
 const actorId = String(entry?.actorId || batchMeta?.actorId || 'system');
 const changeSetId = batchMeta?.changeSetId || (entry?.changeSetId ? String(entry.changeSetId) : `cs_${log.seq}`);
 return {
  id,
  seq: log.seq,
  actorId,
  changeSetId,
  nodeId: entry?.nodeId ? String(entry.nodeId) : null,
  op: entry?.op ?? null,
  inverse: entry?.inverse ?? null,
  at: toIsoTimestamp(entry?.at ?? Date.now())
 };
}

function trimLog(log) {
 if (log.entries.length <= log.maxEntries) return;
 // Träffa hela grupper (changeSetId) från äldsta änden så en batch aldrig halveras
 while (log.entries.length > log.maxEntries && log.entries.length > 0) {
  const oldestGroup = log.entries[0].changeSetId;
  while (log.entries.length > 0 && log.entries[0].changeSetId === oldestGroup) {
   log.entries.shift();
  }
 }
}

/**
 * Registrerar en operation (och dess invers) i loggen och rensar redo-historiken.
 * @param {ReturnType<typeof createOpLog>} log
 * @param {{ id?: string, actorId?: string, changeSetId?: string, nodeId?: string, op: unknown, inverse: unknown, at?: number | string }} entry
 */
export function recordOp(log, entry) {
 if (!log || !Array.isArray(log.entries)) throw new Error('Ogiltig op-logg.');
 if (log.activeBatch) {
  const normalized = normalizeEntry(log, entry, log.activeBatch);
  log.activeBatch.items.push(normalized);
  return normalized;
 }
 const normalized = normalizeEntry(log, entry, null);
 log.entries.push(normalized);
 log.redoEntries.length = 0;
 trimLog(log);
 return normalized;
}

/**
 * Öppnar en atomisk batch så att flera efterföljande recordOp ångras i ett enda Ctrl+Z.
 * @param {ReturnType<typeof createOpLog>} log
 * @param {{ actorId?: string, changeSetId?: string }} [meta]
 */
export function beginBatch(log, meta = {}) {
 if (!log || !Array.isArray(log.entries)) throw new Error('Ogiltig op-logg.');
 if (log.activeBatch) throw new Error('En batch pågår redan i op-loggen.');
 log.seq += 1;
 const changeSetId = meta?.changeSetId ? String(meta.changeSetId) : `batch_${log.seq}`;
 log.activeBatch = {
  changeSetId,
  actorId: meta?.actorId ? String(meta.actorId) : 'system',
  items: []
 };
 return changeSetId;
}

/**
 * Stänger pågående batch och lägger in dess operationer i huvudloggen.
 * @param {ReturnType<typeof createOpLog>} log
 */
export function commitBatch(log) {
 if (!log?.activeBatch) return {ok: false, reason: 'no-active-batch', count: 0};
 const batch = log.activeBatch;
 log.activeBatch = null;
 if (batch.items.length === 0) {
  return {ok: true, changeSetId: batch.changeSetId, count: 0};
 }
 for (const item of batch.items) {
  log.entries.push(item);
 }
 log.redoEntries.length = 0;
 trimLog(log);
 return {ok: true, changeSetId: batch.changeSetId, count: batch.items.length};
}

function popGroupFromStack(stack, actorId = null) {
 const targetActor = actorId ? String(actorId) : null;
 let idx = -1;
 for (let i = stack.length - 1; i >= 0; i--) {
  if (!targetActor || stack[i].actorId === targetActor) {
   idx = i;
   break;
  }
 }
 if (idx < 0) return null;
 const groupId = stack[idx].changeSetId;
 const extracted = [];
 for (let i = stack.length - 1; i >= 0; i--) {
  if (stack[i].changeSetId === groupId) {
   extracted.push(stack[i]);
   stack.splice(i, 1);
  }
 }
 // extracted ligger i omvänd kronologisk ordning (senaste först) -> perfekt för undo
 extracted.reverse();
 return {groupId, items: extracted};
}

/**
 * Ångrar den senaste operationen eller batchen (valfritt filtrerat per actorId).
 * Returnerar `ops` i exekveringsordning (inverser från nyaste till äldsta).
 * @param {ReturnType<typeof createOpLog>} log
 * @param {{ actorId?: string | null }} [opts]
 */
export function undo(log, {actorId = null} = {}) {
 if (!log || !Array.isArray(log.entries)) throw new Error('Ogiltig op-logg.');
 if (log.activeBatch) throw new Error('Kan inte ångra medan en batch är öppen.');
 const popped = popGroupFromStack(log.entries, actorId);
 if (!popped) return {ok: false, reason: 'empty', groupId: null, ops: []};
 // Spara i redoEntries i framåtordning
 for (const item of popped.items) {
  log.redoEntries.push(item);
 }
 const inverseOps = [...popped.items].reverse().map(item => ({
  id: item.id,
  nodeId: item.nodeId,
  actorId: item.actorId,
  changeSetId: item.changeSetId,
  op: item.inverse,
  originalOp: item.op
 }));
 return {ok: true, groupId: popped.groupId, ops: inverseOps};
}

/**
 * Gör om senast ångrade operation eller batch (valfritt filtrerat per actorId).
 * Returnerar `ops` i ursprunglig framåtordning.
 * @param {ReturnType<typeof createOpLog>} log
 * @param {{ actorId?: string | null }} [opts]
 */
export function redo(log, {actorId = null} = {}) {
 if (!log || !Array.isArray(log.redoEntries)) throw new Error('Ogiltig op-logg.');
 if (log.activeBatch) throw new Error('Kan inte göra om medan en batch är öppen.');
 const popped = popGroupFromStack(log.redoEntries, actorId);
 if (!popped) return {ok: false, reason: 'empty', groupId: null, ops: []};
 for (const item of popped.items) {
  log.entries.push(item);
 }
 trimLog(log);
 const forwardOps = popped.items.map(item => ({
  id: item.id,
  nodeId: item.nodeId,
  actorId: item.actorId,
  changeSetId: item.changeSetId,
  op: item.op,
  inverse: item.inverse
 }));
 return {ok: true, groupId: popped.groupId, ops: forwardOps};
}

/**
 * Filtrerar noder/block/celler/lappar för "Visa bara våra/mina tillägg" över hela sviten.
 * @param {Iterable<any>} items
 * @param {{ actorIds?: string[], since?: number | string | null }} [opts]
 */
export function filterContributions(items, {actorIds = [], since = null} = {}) {
 const actorSet = new Set((Array.isArray(actorIds) ? actorIds : []).map(v => String(v || '').trim()).filter(Boolean));
 const sinceMs = since === null || since === undefined || since === '' ? null : typeof since === 'number' ? since : Date.parse(String(since));
 const hasSince = sinceMs !== null && Number.isFinite(sinceMs);

 const matchedIds = new Set();
 const dimmedIds = new Set();
 const byActor = {};
 let total = 0;

 for (const item of items || []) {
  if (!item || typeof item !== 'object') continue;
  const id = item.id !== undefined && item.id !== null ? String(item.id) : '';
  if (!id) continue;
  total += 1;

  const prov = item.provenance && typeof item.provenance === 'object' ? item.provenance : item;
  const updatedBy = String(prov.updatedBy || prov.createdBy || 'system');
  const createdBy = String(prov.createdBy || updatedBy);
  const tsRaw = prov.updatedAt || prov.createdAt || null;
  const tsMs = tsRaw ? Date.parse(String(tsRaw)) : NaN;

  const actorMatches = actorSet.size === 0 || actorSet.has(updatedBy) || actorSet.has(createdBy);
  const timeMatches = !hasSince || (Number.isFinite(tsMs) && tsMs >= sinceMs);

  if (actorMatches && timeMatches) {
   matchedIds.add(id);
   byActor[updatedBy] = (byActor[updatedBy] || 0) + 1;
  } else {
   dimmedIds.add(id);
  }
 }

 return {
  matchedIds,
  dimmedIds,
  summary: {
   total,
   matched: matchedIds.size,
   byActor
  }
 };
}
