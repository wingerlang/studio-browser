// Tillstånd, reducer-operationer och Ctrl+Z-invers för Concept | Messages (`T-1809`).
// Ren ESM utan Node-beroenden.

import {isGuestSourceActor, makeSourceView, SOURCE_STATUSES, SOURCE_VISIBILITIES} from '../source/model.mjs';
import {
 actorIdentityId,
 canSeeMessageRecord,
 clampBody,
 clampStr,
 isConceptBindId,
 isMessageId,
 makeMessageRecord,
 MESSAGE_CHANNELS,
 MESSAGE_DIRECTIONS,
 MESSAGE_PARTITIONS,
 messageRecordToSourceObject,
 projectMessagesState,
 sourceObjectToMessageRecord
} from './record.mjs';
import {computeMessageFingerprint, resolveThreadId} from './threading.mjs';

export {
 makeMessageRecord,
 MESSAGE_CHANNELS,
 MESSAGE_DIRECTIONS,
 MESSAGE_PARTITIONS,
 messageRecordToSourceObject,
 projectMessagesState,
 sourceObjectToMessageRecord
};

const fail = error => ({ok: false, error});

function defaultMessageViews() {
 return [
  makeSourceView({id: 'v_inbox', name: 'Inkorg & @Notiser', layout: 'cards', filter: {status: ['inbox', 'approved']}}),
  makeSourceView({id: 'v_mail', name: 'Mejl & Arkiv', layout: 'cards', filter: {kind: ['mail']}}),
  makeSourceView({id: 'v_chat', name: 'Chatt & Grupper', layout: 'cards', filter: {kind: ['chat', 'mention', 'comment']}}),
  makeSourceView({id: 'v_broadcast', name: 'Utskick & Aviseringar', layout: 'cards', filter: {kind: ['broadcast']}})
 ];
}

/** Skapar ett tomt `Concept | Messages`-dokumentstillstånd. */
export function createMessagesState({id = 'msg_1', title = 'Concept | Messages', template = 'blank', starred = false, createdAt = Date.now()} = {}) {
 return {
  kind: 'messages',
  id,
  title: clampStr(title, 120) || 'Concept | Messages',
  starred: Boolean(starred),
  createdAt,
  seq: 0,
  theme: 'space',
  surface: 'nebula',
  template,
  objects: {},
  readStateByActor: {},
  broadcastDrafts: {},
  views: defaultMessageViews(),
  rules: [],
  activeViewId: 'v_inbox'
 };
}

function canMutateMessages(actor) {
 if (!actor) return false;
 if (actor.role === 'admin' || actor.role === 'editor') return true;
 return actor.role === 'member' && !isGuestSourceActor(actor);
}

function findExistingRecord(objects, raw, actor) {
 if (isMessageId(raw.id) && Object.hasOwn(objects, raw.id)) return objects[raw.id];
 const extId = raw?.provenance?.externalId || raw?.sourceRef?.externalId;
 const prov = raw?.provenance?.provider || raw?.sourceRef?.connectorId;
 if (!extId) return null;
 const rawPart = raw.visibilityPartition || (raw.visibility === 'private' ? 'private' : 'office');
 const isAdmin = actor?.role === 'admin';
 const rawOwner = isAdmin
  ? raw.ownerPrincipalId || (rawPart === 'private' ? actorIdentityId(actor) : null)
  : rawPart === 'private'
    ? actorIdentityId(actor)
    : null;
 for (const obj of Object.values(objects)) {
  const rec = sourceObjectToMessageRecord(obj);
  if (!rec || rec.provenance?.externalId !== extId) continue;
  if (prov && rec.provenance?.provider !== prov) continue;
  if (rec.visibilityPartition !== rawPart) continue;
  if (rawPart === 'private' && rec.ownerPrincipalId !== rawOwner) continue;
  return obj;
 }
 return null;
}

function deterministicMsgId(prefix, seq, payload, objects) {
 const base = `${prefix}_${(seq || 0) + 1}_${computeMessageFingerprint(payload).slice(0, 8)}`;
 if (!Object.hasOwn(objects || {}, base)) return base;
 let idx = 2;
 while (Object.hasOwn(objects || {}, `${base}_${idx}`)) idx += 1;
 return `${base}_${idx}`;
}

function upsertOneMessage(state, raw, actor, at) {
 const objects = state.objects || {};
 const existingRaw = findExistingRecord(objects, raw, actor);
 const existing = existingRaw ? sourceObjectToMessageRecord(existingRaw, state.readStateByActor) : null;
 if (existing && !canSeeMessageRecord(existing, actor)) {
  return {ok: false, error: 'Kan inte uppdatera angivet meddelande-id.'};
 }
 const id = existing?.id || (isMessageId(raw.id) ? raw.id : deterministicMsgId('msg', state.seq, raw, objects));
 const actorId = actorIdentityId(actor) || null;
 const isAdmin = actor?.role === 'admin';
 const isPrivRole = isAdmin || actor?.role === 'editor';
 const preservedPartition = existing?.visibilityPartition ?? raw.visibilityPartition ?? (raw.visibility === 'private' ? 'private' : 'office');
 const preservedOwner = existing
  ? existing.ownerPrincipalId
  : preservedPartition === 'private'
    ? isAdmin
     ? (raw.ownerPrincipalId ?? actorId)
     : actorId
    : null;
 const rawVis =
  existing && existing.visibility !== 'public-approved' && raw.visibility === 'public-approved' && !isPrivRole ? existing.visibility : raw.visibility;
 const preservedVisibility =
  existing?.visibility === 'private'
   ? 'private'
   : existing?.visibility === 'public-approved' && raw.forceVisibility !== true
     ? 'public-approved'
     : (rawVis ?? existing?.visibility ?? 'org');
 const candidate = makeMessageRecord(
  {
   ...existing,
   ...raw,
   id,
   sourceObjectId: id,
   visibilityPartition: preservedPartition,
   ownerPrincipalId: preservedOwner,
   boundConceptId: raw.boundConceptId !== undefined ? raw.boundConceptId : (existing?.boundConceptId ?? null),
   status: existing?.status === 'approved' && raw.forceStatus !== true ? existing.status : (raw.status ?? existing?.status ?? 'inbox'),
   visibility: preservedVisibility,
   tags: raw.tags !== undefined ? [...new Set([...(existing?.tags || []), ...(Array.isArray(raw.tags) ? raw.tags : [])])] : existing?.tags || [],
   readStateByActor: existing?.readStateByActor || {},
   createdAt: existing?.createdAt ?? at,
   updatedAt: at
  },
  id,
  at
 );
 const threadId = resolveThreadId(
  candidate,
  Object.values(objects).map(o => sourceObjectToMessageRecord(o))
 );
 return {ok: true, record: {...candidate, threadId}};
}

function setActorReadFlag(state, actor, ids, patchFn) {
 const actorId = actorIdentityId(actor);
 if (!actorId) return state.readStateByActor || {};
 const prevAll = state.readStateByActor || {};
 const prevActor = Object.hasOwn(prevAll, actorId) && prevAll[actorId] ? {...prevAll[actorId]} : {};
 const objects = state.objects || {};
 for (const id of ids) {
  if (!isMessageId(id) || !Object.hasOwn(objects, id)) continue;
  const rec = sourceObjectToMessageRecord(objects[id], prevAll);
  if (!rec || !canSeeMessageRecord(rec, actor)) continue;
  const curEntry = Object.hasOwn(prevActor, id) ? prevActor[id] : {};
  prevActor[id] = patchFn(curEntry || {});
 }
 return {...prevAll, [actorId]: prevActor};
}

const MESSAGE_OPS = {
 'messages.title'(state, op, actor) {
  if (!canMutateMessages(actor)) return fail('Behörighet saknas.');
  const title = clampStr(op.title, 120);
  if (!title) return fail('Titeln får inte vara tom.');
  return {ok: true, state: {...state, title}, touched: {meta: true}};
 },

 'msg:upsert'(state, op, actor, at) {
  if (!canMutateMessages(actor)) return fail('Behörighet saknas.');
  const raw = op.message && typeof op.message === 'object' ? {...op.message, ...(op.id && !op.message.id ? {id: op.id} : {})} : op;
  const res = upsertOneMessage(state, raw, actor, at);
  if (!res.ok) return res;
  const rec = res.record;
  const actorId = actorIdentityId(actor);
  const touched = {
   objects: [rec.id],
   ...(rec.visibilityPartition === 'private' && rec.ownerPrincipalId && rec.ownerPrincipalId === actorId ? {privateOnlyFor: actorId} : {})
  };
  return {ok: true, state: {...state, objects: {...state.objects, [rec.id]: rec}}, touched};
 },

 'msg:upsertBatch'(state, op, actor, at) {
  if (!canMutateMessages(actor)) return fail('Behörighet saknas.');
  const list = Array.isArray(op.messages) ? op.messages.slice(0, 200) : [];
  if (!list.length) return fail('Minst ett meddelande krävs i batch.');
  const objects = {...(state.objects || {})};
  const ids = [];
  let cursor = state;
  let allOwnPrivate = true;
  const actorId = actorIdentityId(actor);
  for (const raw of list) {
   const res = upsertOneMessage(cursor, raw, actor, at);
   if (!res.ok) return res;
   const rec = res.record;
   if (rec.visibilityPartition !== 'private' || !actorId || rec.ownerPrincipalId !== actorId) {
    allOwnPrivate = false;
   }
   objects[rec.id] = rec;
   cursor = {...cursor, objects};
   ids.push(rec.id);
  }
  const touched = {objects: ids, ...(allOwnPrivate && actorId ? {privateOnlyFor: actorId} : {})};
  return {ok: true, state: {...state, objects}, touched};
 },

 'msg:markRead'(state, op, actor, at) {
  if (!canMutateMessages(actor)) return fail('Behörighet saknas.');
  const actorId = actorIdentityId(actor);
  if (!actorId) return fail('Aktörs-id saknas.');
  const ids = Array.isArray(op.ids) ? op.ids : op.id ? [op.id] : [];
  const read = op.read !== false;
  const readStateByActor = setActorReadFlag(state, actor, ids, cur => ({...cur, readAt: read ? at : null}));
  return {ok: true, state: {...state, readStateByActor}, touched: {readState: ids, readStateOnlyFor: actorId}};
 },

 'msg:markThreadRead'(state, op, actor, at) {
  if (!canMutateMessages(actor)) return fail('Behörighet saknas.');
  const actorId = actorIdentityId(actor);
  if (!actorId || !op.threadId) return fail('Aktörs-id och threadId krävs.');
  const ids = Object.values(state.objects || {})
   .map(o => sourceObjectToMessageRecord(o))
   .filter(r => r && r.threadId === op.threadId && canSeeMessageRecord(r, actor))
   .map(r => r.id);
  const read = op.read !== false;
  const readStateByActor = setActorReadFlag(state, actor, ids, cur => ({...cur, readAt: read ? at : null}));
  return {ok: true, state: {...state, readStateByActor}, touched: {readState: ids, readStateOnlyFor: actorId}};
 },

 'msg:archive'(state, op, actor, at) {
  if (!canMutateMessages(actor)) return fail('Behörighet saknas.');
  const actorId = actorIdentityId(actor);
  const ids = Array.isArray(op.ids) ? op.ids : op.id ? [op.id] : [];
  if (!actorId || !ids.length) return fail('Aktör och meddelande-id krävs.');
  const archived = op.archived !== false;
  const readStateByActor = setActorReadFlag(state, actor, ids, cur => ({...cur, archivedAt: archived ? at : null}));
  return {ok: true, state: {...state, readStateByActor}, touched: {readState: ids, readStateOnlyFor: actorId}};
 },

 'msg:star'(state, op, actor) {
  if (!canMutateMessages(actor)) return fail('Behörighet saknas.');
  const actorId = actorIdentityId(actor);
  const ids = Array.isArray(op.ids) ? op.ids : op.id ? [op.id] : [];
  if (!actorId || !ids.length) return fail('Aktör och meddelande-id krävs.');
  const starred = op.starred !== false;
  const readStateByActor = setActorReadFlag(state, actor, ids, cur => ({...cur, starred}));
  return {ok: true, state: {...state, readStateByActor}, touched: {readState: ids, readStateOnlyFor: actorId}};
 },

 'msg:snooze'(state, op, actor) {
  if (!canMutateMessages(actor)) return fail('Behörighet saknas.');
  const actorId = actorIdentityId(actor);
  const ids = Array.isArray(op.ids) ? op.ids : op.id ? [op.id] : [];
  if (!actorId || !ids.length) return fail('Aktör och meddelande-id krävs.');
  const snoozedUntil = op.until ? Number(op.until) || null : null;
  const readStateByActor = setActorReadFlag(state, actor, ids, cur => ({...cur, snoozedUntil}));
  return {ok: true, state: {...state, readStateByActor}, touched: {readState: ids, readStateOnlyFor: actorId}};
 },

 'msg:bindConcept'(state, op, actor, at) {
  if (!canMutateMessages(actor)) return fail('Behörighet saknas.');
  const ids = Array.isArray(op.ids) ? op.ids : op.id ? [op.id] : [];
  const conceptId = op.conceptId === null ? null : isConceptBindId(op.conceptId) ? op.conceptId : null;
  if (!ids.length) return fail('Ange minst ett meddelande-id.');
  const objects = {...(state.objects || {})};
  const updatedIds = [];
  for (const id of ids) {
   if (!isMessageId(id) || !Object.hasOwn(objects, id)) continue;
   const cur = objects[id];
   const rec = sourceObjectToMessageRecord(cur, state.readStateByActor);
   if (!rec || !canSeeMessageRecord(rec, actor)) return fail('Meddelandet finns inte.');
   objects[id] = {...rec, boundConceptId: conceptId, updatedAt: at};
   updatedIds.push(id);
  }
  if (!updatedIds.length) return fail('Meddelandet finns inte.');
  return {ok: true, state: {...state, objects}, touched: {objects: updatedIds}};
 },

 'msg:approve'(state, op, actor, at) {
  if (!canMutateMessages(actor)) return fail('Behörighet saknas.');
  const ids = Array.isArray(op.ids) ? op.ids : op.id ? [op.id] : [];
  if (!ids.length) return fail('Ange minst ett meddelande-id.');
  const nextStatus = SOURCE_STATUSES.includes(op.status) ? op.status : 'approved';
  const nextVis = SOURCE_VISIBILITIES.includes(op.visibility) ? op.visibility : null;
  const nextPartition = MESSAGE_PARTITIONS.includes(op.visibilityPartition) ? op.visibilityPartition : null;
  if (nextVis === 'public-approved' && actor?.role !== 'admin' && actor?.role !== 'editor') {
   return fail('Endast administratör eller redigerare får publicera publikt.');
  }
  const objects = {...(state.objects || {})};
  const updatedIds = [];
  for (const id of ids) {
   if (!isMessageId(id) || !Object.hasOwn(objects, id)) continue;
   const cur = objects[id];
   const rec = sourceObjectToMessageRecord(cur, state.readStateByActor);
   if (!rec || !canSeeMessageRecord(rec, actor)) return fail('Meddelandet finns inte.');
   const effectivePartition = nextPartition || rec.visibilityPartition;
   if (nextVis === 'public-approved' && effectivePartition === 'private') {
    return fail('Privata meddelanden kan inte göras publikt godkända utan explicit partitionsbyte.');
   }
   objects[id] = {...rec, status: nextStatus, ...(nextVis ? {visibility: nextVis} : {}), visibilityPartition: effectivePartition, updatedAt: at};
   updatedIds.push(id);
  }
  if (!updatedIds.length) return fail('Meddelandet finns inte.');
  return {ok: true, state: {...state, objects}, touched: {objects: updatedIds}};
 },

 'msg:prepareBroadcastDraft'(state, op, actor, at) {
  if (!canMutateMessages(actor)) return fail('Behörighet saknas.');
  const actorId = actorIdentityId(actor) || 'system';
  const drafts = state.broadcastDrafts || {};
  const id = isMessageId(op.id) ? op.id : deterministicMsgId('draft', state.seq, op, drafts);
  const title = clampStr(op.title, 180);
  const bodyText = clampBody(op.bodyText ?? op.body, 8000);
  if (!title || !bodyText) return fail('Titel och brödtext krävs för utskicksutkast.');
  const existingDraft = Object.hasOwn(drafts, id) ? drafts[id] : null;
  const draft = {
   id,
   title,
   bodyText,
   kind: clampStr(op.kind || 'announcement', 40),
   recipientScope: ['office', 'concept', 'custom'].includes(op.recipientScope) ? op.recipientScope : 'office',
   recipientCount: Number.isFinite(Number(op.recipientCount)) ? Math.max(0, Math.round(Number(op.recipientCount))) : undefined,
   boundConceptId: isConceptBindId(op.boundConceptId) ? op.boundConceptId : null,
   status: op.status === 'cancelled' ? 'cancelled' : 'draft',
   createdBy: actorId,
   createdAt: existingDraft?.createdAt ?? at,
   updatedAt: at
  };
  return {ok: true, state: {...state, broadcastDrafts: {...drafts, [id]: draft}}, touched: {drafts: [id], readStateOnlyFor: actorId}};
 },

 'msg:delete'(state, op, actor) {
  if (!canMutateMessages(actor)) return fail('Behörighet saknas.');
  const ids = Array.isArray(op.ids) ? op.ids : op.id ? [op.id] : [];
  if (!ids.length) return fail('Ange minst ett meddelande-id.');
  const objects = {...(state.objects || {})};
  const deletedIds = new Set();
  const actorId = actorIdentityId(actor);
  let allOwnPrivate = true;
  for (const id of ids) {
   if (!isMessageId(id) || !Object.hasOwn(objects, id)) continue;
   const cur = objects[id];
   const rec = sourceObjectToMessageRecord(cur, state.readStateByActor);
   if (!rec || !canSeeMessageRecord(rec, actor)) return fail('Meddelandet finns inte.');
   if (rec.visibilityPartition !== 'private' || !actorId || rec.ownerPrincipalId !== actorId) {
    allOwnPrivate = false;
   }
   delete objects[id];
   deletedIds.add(id);
  }
  if (!deletedIds.size) return fail('Meddelandet finns inte.');
  const nextReadState = {};
  for (const [aid, actorMap] of Object.entries(state.readStateByActor || {})) {
   if (!actorMap || typeof actorMap !== 'object') continue;
   const pruned = {};
   for (const [mid, rs] of Object.entries(actorMap)) {
    if (!deletedIds.has(mid)) pruned[mid] = rs;
   }
   nextReadState[aid] = pruned;
  }
  return {
   ok: true,
   state: {...state, objects, readStateByActor: nextReadState},
   touched: {objects: [...deletedIds], ...(allOwnPrivate && actorId ? {privateOnlyFor: actorId} : {})}
  };
 }
};

/** Kör en reducer-operation på `MessagesDocState`. */
export function applyMessagesOp(state, op, actor, at = Date.now()) {
 const fn = MESSAGE_OPS[op?.type];
 if (!fn) return fail(`Okänd meddelande-operation: ${op?.type}`);
 const res = fn(state, op, actor ?? {id: 'anon', name: 'Deltagare', role: 'guest'}, at);
 if (!res.ok) return res;
 return {ok: true, state: {...res.state, seq: (state.seq ?? 0) + 1}, touched: res.touched};
}

/** Bygger atomisk invers-operation för `Ctrl+Z` (t.ex. `msg:bindConcept`, `msg:markRead`, `msg:archive`). */
export function buildMessagesInverseOp(prevState, op, actor) {
 const actorId = actorIdentityId(actor);
 if (op?.type === 'msg:markRead' && actorId) {
  const ids = Array.isArray(op.ids) ? op.ids.filter(isMessageId) : isMessageId(op.id) ? [op.id] : [];
  if (!ids.length) return null;
  if (ids.length === 1) {
   const prevRead = Boolean(prevState?.readStateByActor?.[actorId]?.[ids[0]]?.readAt);
   return {type: 'msg:markRead', id: ids[0], read: prevRead};
  }
  const allSame = ids.every(
   id => Boolean(prevState?.readStateByActor?.[actorId]?.[id]?.readAt) === Boolean(prevState?.readStateByActor?.[actorId]?.[ids[0]]?.readAt)
  );
  if (allSame) {
   return {type: 'msg:markRead', ids, read: Boolean(prevState?.readStateByActor?.[actorId]?.[ids[0]]?.readAt)};
  }
  return {
   type: 'batch',
   ops: ids.map(id => ({type: 'msg:markRead', id, read: Boolean(prevState?.readStateByActor?.[actorId]?.[id]?.readAt)}))
  };
 }
 if (op?.type === 'msg:archive' && actorId) {
  const ids = Array.isArray(op.ids) ? op.ids.filter(isMessageId) : isMessageId(op.id) ? [op.id] : [];
  if (!ids.length) return null;
  if (ids.length === 1) {
   const prevArchived = Boolean(prevState?.readStateByActor?.[actorId]?.[ids[0]]?.archivedAt);
   return {type: 'msg:archive', id: ids[0], archived: prevArchived};
  }
  const allSame = ids.every(
   id => Boolean(prevState?.readStateByActor?.[actorId]?.[id]?.archivedAt) === Boolean(prevState?.readStateByActor?.[actorId]?.[ids[0]]?.archivedAt)
  );
  if (allSame) {
   return {type: 'msg:archive', ids, archived: Boolean(prevState?.readStateByActor?.[actorId]?.[ids[0]]?.archivedAt)};
  }
  return {
   type: 'batch',
   ops: ids.map(id => ({type: 'msg:archive', id, archived: Boolean(prevState?.readStateByActor?.[actorId]?.[id]?.archivedAt)}))
  };
 }
 if (op?.type === 'msg:bindConcept') {
  const ids = Array.isArray(op.ids) ? op.ids.filter(isMessageId) : isMessageId(op.id) ? [op.id] : [];
  if (!ids.length) return null;
  const objs = prevState?.objects || {};
  if (ids.length === 1) {
   const prevConceptId = (Object.hasOwn(objs, ids[0]) ? objs[ids[0]]?.boundConceptId : null) ?? null;
   return {type: 'msg:bindConcept', id: ids[0], conceptId: prevConceptId};
  }
  const firstCid = (Object.hasOwn(objs, ids[0]) ? objs[ids[0]]?.boundConceptId : null) ?? null;
  if (ids.every(id => ((Object.hasOwn(objs, id) ? objs[id]?.boundConceptId : null) ?? null) === firstCid)) {
   return {type: 'msg:bindConcept', ids, conceptId: firstCid};
  }
  return {
   type: 'batch',
   ops: ids.map(id => ({type: 'msg:bindConcept', id, conceptId: (Object.hasOwn(objs, id) ? objs[id]?.boundConceptId : null) ?? null}))
  };
 }
 if (op?.type === 'messages.title') {
  return {type: 'messages.title', title: prevState?.title || 'Concept | Messages'};
 }
 return null;
}

/** Applicerar en WebSocket-patch på klientsidans `MessagesDocState`. */
export function applyMessagesPatch(state, patch) {
 if (!patch || typeof patch !== 'object') return state;
 if (patch.full) return patch.full;
 return {...state, ...patch};
}
