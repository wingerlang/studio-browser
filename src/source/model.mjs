// Datamodell för Concept | Source: enhetlig struktur för källflöden, bilder/filer (via Blob Store),
// kurering (inbox -> approved -> public-approved), deterministiska regler och vyer.
// Ren ESM utan Node-beroenden så både server och webbläsare kan importera samma regler.

import {getFacilitateVisibility} from '../core/facilitate.mjs';
import {ITEM_META_OP_TYPES, applyMetaOpToEntity, projectItemMeta, pruneItemMeta} from '../core/itemMeta.mjs';
import {sanitizeImageUrl, sanitizeUrl} from '../core/sanitize.mjs';
import {
 acceptSourceRuleSuggestion,
 applySourceRules,
 isPrivateSourceObject,
 makeSourceRule,
 normalizeRuleTags,
 partitionPrivateSourceObjects,
 rehydratePrivateSourceObjects,
 revertSourceRuleOnObject,
 saveSourceObjectPartitioned,
 wrapSourceObjectAsCoreNode
} from './signalRules.mjs';

import {SOURCE_VIEW_MODES, defaultViews, filterAndSortSourceObjects, makeConnectorConfig, makeSourceView, seedSourceTemplate} from './views.mjs';

export {
 SOURCE_VIEW_MODES,
 acceptSourceRuleSuggestion,
 applySourceRules,
 makeSourceRule,
 makeSourceView,
 partitionPrivateSourceObjects,
 rehydratePrivateSourceObjects,
 revertSourceRuleOnObject,
 saveSourceObjectPartitioned,
 wrapSourceObjectAsCoreNode
};

export const SOURCE_OBJECT_KINDS = [
 'photo',
 'card',
 'event',
 'kpi',
 'person',
 'note',
 'file',
 'org-node',
 'mail',
 'decision',
 'chat',
 'broadcast',
 'mention',
 'comment'
];
export const SOURCE_STATUSES = ['inbox', 'approved', 'archived', 'hidden'];
export const SOURCE_VISIBILITIES = ['private', 'org', 'public-approved'];
export const SOURCE_VISIBILITY_PARTITIONS = ['private', 'office', 'shared'];

const clampStr = (s, max = 240) =>
 String(s ?? '')
  .replace(/\s+/g, ' ')
  .trim()
  .slice(0, max);

const clampBody = (s, max = 4000) =>
 String(s ?? '')
  .replace(/\r\n/g, '\n')
  .trim()
  .slice(0, max);

const RESERVED_KEYS = new Set(['__proto__', 'constructor', 'prototype', 'toString', 'valueOf', 'hasOwnProperty']);
const isId = id => typeof id === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(id) && !RESERVED_KEYS.has(id);
const fail = error => ({ok: false, error});

function canMutateSourceObject(obj, actor) {
 if (!canMutateSource(actor)) return false;
 if (!isPrivateSourceObject(obj)) return true;
 const actorId = String(actor?.principalId || actor?.id || '').trim();
 if (obj.ownerPrincipalId) return Boolean(actorId && actorId === obj.ownerPrincipalId);
 return actor?.role === 'admin';
}

const normalizeTags = normalizeRuleTags;

function normalizeFields(raw) {
 if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
 const out = {};
 for (const [k, v] of Object.entries(raw).slice(0, 32)) {
  const key = clampStr(k, 48);
  if (!key) continue;
  if (typeof v === 'number' || typeof v === 'boolean') out[key] = v;
  else if (v !== null && v !== undefined) out[key] = clampStr(v, 240);
 }
 return out;
}

function normalizeMedia(raw) {
 if (!Array.isArray(raw)) return [];
 return raw
  .slice(0, 12)
  .map(m => {
   if (!m || typeof m !== 'object') return null;
   const blobId = isId(m.blobId) ? m.blobId : '';
   const rawUrl = typeof m.url === 'string' ? sanitizeImageUrl(m.url) || sanitizeUrl(m.url) : '';
   const url = rawUrl ? rawUrl.slice(0, 500) : blobId ? `/api/blobs/${blobId}` : '';
   if (!url && !blobId) return null;
   const rawThumb = typeof m.thumbUrl === 'string' ? sanitizeImageUrl(m.thumbUrl) || sanitizeUrl(m.thumbUrl) : '';
   return {
    blobId,
    url,
    thumbUrl: rawThumb ? rawThumb.slice(0, 500) : url,
    mime: clampStr(m.mime, 80) || 'application/octet-stream',
    filename: clampStr(m.filename, 120),
    width: Number.isFinite(Number(m.width)) && Number(m.width) > 0 ? Math.round(Number(m.width)) : null,
    height: Number.isFinite(Number(m.height)) && Number(m.height) > 0 ? Math.round(Number(m.height)) : null
   };
  })
  .filter(Boolean);
}

function normalizeSourceRef(raw) {
 if (!raw || typeof raw !== 'object') return null;
 const externalId = clampStr(raw.externalId, 160);
 const connectorId = clampStr(raw.connectorId, 80) || 'manual';
 if (!externalId) return null;
 return {
  sourceId: clampStr(raw.sourceId, 80),
  connectorId,
  externalId,
  fingerprint: clampStr(raw.fingerprint, 128),
  syncedAt: Number(raw.syncedAt) || Date.now()
 };
}

export function makeSourceObject(raw = {}, fallbackId = `obj_${Date.now().toString(36)}`, now = Date.now()) {
 const kind = SOURCE_OBJECT_KINDS.includes(raw.kind) ? raw.kind : raw.media?.length ? 'photo' : 'card';
 const status = SOURCE_STATUSES.includes(raw.status) ? raw.status : 'inbox';
 const visibility = SOURCE_VISIBILITIES.includes(raw.visibility) ? raw.visibility : 'org';
 const defaultPartition = visibility === 'private' ? 'private' : 'office';
 const visibilityPartition = SOURCE_VISIBILITY_PARTITIONS.includes(raw.visibilityPartition) ? raw.visibilityPartition : defaultPartition;
 const ownerPrincipalId = typeof raw.ownerPrincipalId === 'string' && raw.ownerPrincipalId.trim() ? clampStr(raw.ownerPrincipalId, 120) : null;
 const occurredAtNum = Number(raw.occurredAt);
 const occurredAt = Number.isFinite(occurredAtNum) && occurredAtNum > 0 ? occurredAtNum : null;
 const boundConceptId = isId(raw.boundConceptId) ? raw.boundConceptId : null;
 const meta = pruneItemMeta(raw.meta);
 const appliedIds = Array.isArray(raw.appliedByRuleIds) ? raw.appliedByRuleIds.filter(Boolean).map(String) : [];
 const appliedByRuleId = typeof raw.appliedByRuleId === 'string' && raw.appliedByRuleId ? raw.appliedByRuleId : appliedIds[appliedIds.length - 1] || null;
 return {
  id: isId(raw.id) ? raw.id : fallbackId,
  kind,
  title: clampStr(raw.title, 180) || 'Namnlöst objekt',
  summary: clampStr(raw.summary, 320),
  body: clampBody(raw.body, 4000),
  category: clampStr(raw.category, 60),
  tags: normalizeTags(raw.tags),
  fields: normalizeFields(raw.fields),
  media: normalizeMedia(raw.media),
  parentId: isId(raw.parentId) ? raw.parentId : null,
  status,
  visibility,
  visibilityPartition,
  ownerPrincipalId,
  occurredAt,
  boundConceptId,
  starred: Boolean(raw.starred),
  manualCurated: Boolean(raw.manualCurated),
  sourceRef: normalizeSourceRef(raw.sourceRef),
  createdAt: Number(raw.createdAt) || now,
  updatedAt: Number(raw.updatedAt) || now,
  createdBy: clampStr(raw.createdBy, 80) || 'system',
  ...(appliedByRuleId ? {appliedByRuleId} : {}),
  ...(appliedIds.length ? {appliedByRuleIds: appliedIds} : {}),
  ...(raw.ruleSnapshots && typeof raw.ruleSnapshots === 'object' ? {ruleSnapshots: raw.ruleSnapshots} : {}),
  ...(Array.isArray(raw.ruleSuggestions) && raw.ruleSuggestions.length ? {ruleSuggestions: raw.ruleSuggestions} : {}),
  ...(Array.isArray(raw.dismissedRuleIds) && raw.dismissedRuleIds.length ? {dismissedRuleIds: raw.dismissedRuleIds} : {}),
  ...(meta ? {meta} : {})
 };
}

export function createSourceState({id = 'r_1', title = 'Concept | Source', template = 'blank', starred = false, createdAt = Date.now()} = {}) {
 const {objects, rules} = seedSourceTemplate(template, createdAt, makeSourceObject);
 return {
  kind: 'source',
  id,
  title: clampStr(title, 120) || 'Concept | Source',
  starred: Boolean(starred),
  createdAt,
  seq: 0,
  theme: 'space',
  surface: 'nebula',
  objects,
  rules,
  views: defaultViews(),
  connectors: [],
  activeViewId: 'v_all'
 };
}

function findObjectBySourceRef(objects, sourceRef, raw) {
 if (!sourceRef?.externalId && !raw?.fields?.iCalUId && !raw?.fields?.idempotencyKey) return null;
 const cid = sourceRef?.connectorId || 'manual';
 const rawPriv = isPrivateSourceObject(raw);
 for (const obj of Object.values(objects || {})) {
  const objPriv = isPrivateSourceObject(obj);
  if (objPriv !== rawPriv) continue;
  if (objPriv && obj.ownerPrincipalId && obj.ownerPrincipalId !== raw?.ownerPrincipalId) continue;
  if (raw?.fields?.idempotencyKey && obj.fields?.idempotencyKey === raw.fields.idempotencyKey) return obj;
  if (sourceRef?.externalId && obj.sourceRef?.externalId === sourceRef.externalId && (obj.sourceRef?.connectorId || 'manual') === cid) return obj;
  if (raw?.fields?.iCalUId && (obj.fields?.iCalUId === raw.fields.iCalUId || obj.sourceRef?.externalId === raw.fields.iCalUId)) return obj;
 }
 return null;
}

function upsertOneObject(state, raw, actor, at) {
 const rawId = isId(raw.id) && Object.hasOwn(state.objects || {}, raw.id) ? raw.id : null;
 const existingById = rawId ? state.objects[rawId] : null;
 const normRef = normalizeSourceRef(raw.sourceRef);
 const existing = existingById || findObjectBySourceRef(state.objects, normRef, raw);
 if (existing && !canMutateSourceObject(existing, actor)) return fail('Objektet finns inte.');
 const actorId = String(actor?.principalId || actor?.id || '').trim();
 const isPrivRole = actor?.role === 'admin' || actor?.role === 'editor';
 const objId = existing?.id || (isId(raw.id) ? raw.id : `obj_${(state.seq || 0) + 1}_${Math.random().toString(36).slice(2, 7)}`);
 const preserveManual = Boolean(existing?.manualCurated && raw.forceStatus !== true);
 let effectiveVisibility = preserveManual ? existing.visibility : (raw.visibility ?? existing?.visibility ?? 'org');
 if (existing && existing.visibility !== 'public-approved' && effectiveVisibility === 'public-approved' && !isPrivRole) {
  effectiveVisibility = existing.visibility;
 }
 const effectivePartition = existing ? existing.visibilityPartition : (raw.visibilityPartition ?? (effectiveVisibility === 'private' ? 'private' : 'office'));
 if (effectivePartition === 'private') effectiveVisibility = 'private';
 const ownerPrincipalId = existing
  ? existing.ownerPrincipalId
  : raw.visibilityPartition === 'private'
    ? actor?.role === 'admin'
     ? (raw.ownerPrincipalId ?? (actorId || null))
     : actorId || null
    : (raw.ownerPrincipalId ?? (effectivePartition === 'private' && actor?.role !== 'admin' ? actorId || null : null));
 const merged = makeSourceObject(
  {
   ...existing,
   ...raw,
   id: objId,
   status: preserveManual ? existing.status : (raw.status ?? existing?.status ?? 'inbox'),
   visibility: effectiveVisibility,
   visibilityPartition: effectivePartition,
   ownerPrincipalId,
   category: raw.category !== undefined ? raw.category : (existing?.category ?? ''),
   tags: raw.tags !== undefined ? raw.tags : (existing?.tags ?? []),
   fields: raw.fields !== undefined ? {...(existing?.fields || {}), ...raw.fields} : existing?.fields || {},
   media: raw.media !== undefined ? raw.media : (existing?.media ?? []),
   sourceRef: normRef ?? existing?.sourceRef ?? null,
   manualCurated: preserveManual || Boolean(raw.manualCurated),
   createdAt: existing?.createdAt ?? at,
   updatedAt: at,
   createdBy: existing?.createdBy || actor?.name || actor?.id || 'system'
  },
  objId,
  at
 );
 return {ok: true, obj: applySourceRules(merged, state.rules || [], {now: at})};
}

export function isGuestSourceActor(actor) {
 if (!actor) return true;
 if (actor.role === 'guest' || actor.isGuest === true || actor.kind === 'external_guest' || actor.via === 'name') return true;
 const id = String(actor.id || '');
 return id.startsWith('g:') || id.startsWith('guest:') || id.startsWith('external_guest:');
}

function projectSourceObjectMeta(obj, viewerId, {showVotes = true, anonymous = false} = {}) {
 if (!obj?.meta) return obj;
 const projected = projectItemMeta(obj.meta, viewerId, {
  itemAuthorId: obj.ownerPrincipalId || obj.createdBy || null,
  anonymous,
  showVotes
 });
 if (JSON.stringify(projected ?? null) === JSON.stringify(obj.meta ?? null)) return obj;
 const next = {...obj};
 if (projected) next.meta = projected;
 else delete next.meta;
 return next;
}

/**
 * Strikt säkerhetsprojektion:
 * - Anonyma QR-gäster ser ALDRIG opublicerade, org-interna eller `private`-partitionerade objekt.
 * - I `audienceView: true` döljs alltid all `visibilityPartition === 'private'`-data (0 bytes).
 * - För autentiserade aktörer filtreras andras `private`-partitionerade objekt med satt `ownerPrincipalId` bort.
 * - `itemMeta` projiceras via `projectItemMeta` med `showVotes`-skydd och kommentarsynlighet.
 */
export function projectSourceState(state, actor, opts = {}) {
 const audienceView = Boolean(opts?.audienceView);
 const facVis = state?.facilitate && state.facilitate.enabled !== false ? getFacilitateVisibility(state.facilitate) : null;
 const showVotes = opts?.showVotes !== undefined ? Boolean(opts.showVotes) : facVis ? facVis.showVotes : true;
 const anonymous = Boolean(opts?.anonymous || facVis?.anonymous);
 const viewerId = String(actor?.principalId || actor?.id || '').trim();

 if (isGuestSourceActor(actor)) {
  const filtered = {};
  for (const [id, obj] of Object.entries(state.objects || {})) {
   if (obj.status === 'approved' && obj.visibility === 'public-approved' && obj.visibilityPartition !== 'private') {
    filtered[id] = projectSourceObjectMeta(obj, viewerId, {showVotes, anonymous});
   }
  }
  return {
   ...state,
   objects: filtered,
   connectors: []
  };
 }

 const filtered = {};
 let changed = false;
 for (const [id, obj] of Object.entries(state.objects || {})) {
  const isPrivatePartition = obj.visibilityPartition === 'private' || obj.visibility === 'private';
  if (audienceView && isPrivatePartition) {
   changed = true;
   continue;
  }
  if (isPrivatePartition && (obj.ownerPrincipalId ? !viewerId || obj.ownerPrincipalId !== viewerId : actor?.role !== 'admin')) {
   changed = true;
   continue;
  }
  const projObj = projectSourceObjectMeta(obj, viewerId, {showVotes, anonymous});
  if (projObj !== obj) changed = true;
  filtered[id] = projObj;
 }
 if (!changed) return state;
 return {
  ...state,
  objects: filtered
 };
}

/** Utvärdera en namngiven vy (eller ad-hoc filter) mot ett Source-dokument med valfri aktörsprojektion. */
export function evaluateSourceView(
 state,
 viewIdOrFilter = 'v_all',
 {actor = null, limit = null, audienceView = false, showVotes = undefined, anonymous = undefined} = {}
) {
 const projected = actor ? projectSourceState(state, actor, {audienceView, showVotes, anonymous}) : state;
 return filterAndSortSourceObjects(projected, viewIdOrFilter, limit);
}

function canMutateSource(actor) {
 if (!actor) return false;
 if (actor.role === 'admin' || actor.role === 'editor') return true;
 return actor.role === 'member' && !isGuestSourceActor(actor);
}

export const SOURCE_OPS = {
 'source.title'(state, op, actor) {
  if (!canMutateSource(actor)) return fail('Behörighet saknas.');
  const title = clampStr(op.title, 120);
  if (!title) return fail('Titeln får inte vara tom.');
  return {ok: true, state: {...state, title}, touched: {meta: true}};
 },

 'source.star'(state, op, actor) {
  if (!canMutateSource(actor)) return fail('Behörighet saknas.');
  const starred = op.starred !== undefined ? Boolean(op.starred) : !state.starred;
  return {ok: true, state: {...state, starred}, touched: {meta: true}};
 },

 'source.upsert'(state, op, actor, at) {
  if (!canMutateSource(actor)) return fail('Behörighet saknas.');
  const raw = op.object ? {...op.object, ...(op.id && !op.object.id ? {id: op.id} : {})} : op;
  const res = upsertOneObject(state, raw, actor, at);
  if (!res.ok) return res;
  const nextObj = res.obj;
  return {
   ok: true,
   state: {...state, objects: {...state.objects, [nextObj.id]: nextObj}},
   touched: {objects: [nextObj.id]}
  };
 },

 'source.upsertBatch'(state, op, actor, at) {
  if (!canMutateSource(actor)) return fail('Behörighet saknas.');
  const list = Array.isArray(op.objects) ? op.objects.slice(0, 200) : [];
  if (!list.length) return fail('Minst ett objekt krävs i batch.');
  const objects = {...(state.objects || {})};
  const ids = [];
  let cursorState = state;
  for (const raw of list) {
   const res = upsertOneObject(cursorState, raw, actor, at);
   if (!res.ok) return res;
   const nextObj = res.obj;
   objects[nextObj.id] = nextObj;
   cursorState = {...cursorState, objects};
   ids.push(nextObj.id);
  }
  return {
   ok: true,
   state: {...state, objects},
   touched: {objects: ids}
  };
 },

 'source.update'(state, op, actor, at) {
  if (!canMutateSource(actor)) return fail('Behörighet saknas.');
  const id = op.id;
  if (!isId(id) || !Object.hasOwn(state.objects || {}, id)) return fail('Objektet finns inte.');
  const existing = state.objects[id];
  if (!canMutateSourceObject(existing, actor)) return fail('Objektet finns inte.');
  const p = op.patch && typeof op.patch === 'object' ? op.patch : op;
  const isPrivRole = actor?.role === 'admin' || actor?.role === 'editor';
  if (p.visibility === 'public-approved' && !isPrivRole) return fail('Endast administratör eller redigerare får publicera publikt.');
  if ((p.visibilityPartition !== undefined || p.ownerPrincipalId !== undefined) && actor?.role !== 'admin') {
   return fail('Endast administratör får ändra säkerhetspartition eller ägare.');
  }
  if (isPrivateSourceObject(existing) && p.visibility === 'public-approved') {
   return fail('Privata objekt kan inte publiceras publikt direkt.');
  }
  const statusChanged = p.status !== undefined && p.status !== existing.status;
  const visChanged = p.visibility !== undefined && p.visibility !== existing.visibility;
  const updated = makeSourceObject(
   {
    ...existing,
    ...(p.title !== undefined ? {title: p.title} : {}),
    ...(p.summary !== undefined ? {summary: p.summary} : {}),
    ...(p.body !== undefined ? {body: p.body} : {}),
    ...(p.category !== undefined ? {category: p.category} : {}),
    ...(p.tags !== undefined ? {tags: p.tags} : {}),
    ...(p.fields !== undefined ? {fields: p.fields} : {}),
    ...(p.media !== undefined ? {media: p.media} : {}),
    ...(p.parentId !== undefined ? {parentId: p.parentId} : {}),
    ...(p.status !== undefined ? {status: p.status} : {}),
    ...(p.visibility !== undefined ? {visibility: p.visibility} : {}),
    ...(p.visibilityPartition !== undefined ? {visibilityPartition: p.visibilityPartition} : {}),
    ...(p.ownerPrincipalId !== undefined ? {ownerPrincipalId: p.ownerPrincipalId} : {}),
    ...(p.occurredAt !== undefined ? {occurredAt: p.occurredAt} : {}),
    ...(p.boundConceptId !== undefined ? {boundConceptId: p.boundConceptId} : {}),
    ...(p.starred !== undefined ? {starred: Boolean(p.starred)} : {}),
    ...(p.meta !== undefined ? {meta: p.meta} : {}),
    manualCurated: existing.manualCurated || statusChanged || visChanged,
    updatedAt: at
   },
   id,
   at
  );
  return {
   ok: true,
   state: {...state, objects: {...state.objects, [id]: updated}},
   touched: {objects: [id]}
  };
 },

 'source.approve'(state, op, actor, at) {
  if (!canMutateSource(actor)) return fail('Endast ägare eller redigerare kan kurera objekt.');
  const ids = Array.isArray(op.ids) ? op.ids : op.id ? [op.id] : [];
  if (!ids.length) return fail('Ange minst ett objekt-id.');
  const objects = {...(state.objects || {})};
  const nextStatus = SOURCE_STATUSES.includes(op.status) ? op.status : 'approved';
  const nextVis = SOURCE_VISIBILITIES.includes(op.visibility) ? op.visibility : null;
  if (nextVis === 'public-approved' && actor?.role !== 'admin' && actor?.role !== 'editor') {
   return fail('Endast administratör eller redigerare får publicera publikt.');
  }
  let changed = 0;
  for (const id of ids) {
   if (!isId(id) || !Object.hasOwn(objects, id)) continue;
   const cur = objects[id];
   if (!canMutateSourceObject(cur, actor)) continue;
   if (nextVis === 'public-approved' && isPrivateSourceObject(cur)) continue;
   objects[id] = {
    ...cur,
    status: nextStatus,
    ...(nextVis ? {visibility: nextVis} : {}),
    manualCurated: true,
    updatedAt: at
   };
   changed += 1;
  }
  if (!changed) return fail('Inga matchande objekt hittades.');
  return {
   ok: true,
   state: {...state, objects},
   touched: {objects: ids}
  };
 },

 'source.delete'(state, op, actor) {
  if (!canMutateSource(actor)) return fail('Behörighet saknas.');
  const ids = Array.isArray(op.ids) ? op.ids : op.id ? [op.id] : [];
  if (!ids.length) return fail('Ange minst ett objekt-id.');
  const objects = {...(state.objects || {})};
  let removed = 0;
  for (const id of ids) {
   if (!isId(id) || !Object.hasOwn(objects, id)) continue;
   if (!canMutateSourceObject(objects[id], actor)) continue;
   delete objects[id];
   removed += 1;
  }
  if (!removed) return fail('Objektet finns inte.');
  return {
   ok: true,
   state: {...state, objects},
   touched: {objects: ids}
  };
 },

 'rule.upsert'(state, op, actor) {
  if (!canMutateSource(actor)) return fail('Behörighet saknas.');
  const rule = makeSourceRule(op.rule || op, op.id || `rule_${(state.seq || 0) + 1}`);
  if (rule.set?.visibility === 'public-approved' && actor?.role !== 'admin' && actor?.role !== 'editor') {
   return fail('Endast administratör eller redigerare får skapa regler som publicerar publikt.');
  }
  const prev = Array.isArray(state.rules) ? state.rules : [];
  const exists = prev.some(r => r.id === rule.id);
  const rules = exists ? prev.map(r => (r.id === rule.id ? rule : r)) : [...prev, rule];
  const objects = {};
  for (const [id, obj] of Object.entries(state.objects || {})) {
   objects[id] = applySourceRules(obj, rules);
  }
  return {
   ok: true,
   state: {...state, rules, objects},
   touched: {rules: true, objects: Object.keys(objects)}
  };
 },

 'rule.delete'(state, op, actor) {
  if (!canMutateSource(actor)) return fail('Behörighet saknas.');
  const prev = Array.isArray(state.rules) ? state.rules : [];
  const rules = prev.filter(r => r.id !== op.ruleId);
  if (rules.length === prev.length) return fail('Regeln finns inte.');
  return {ok: true, state: {...state, rules}, touched: {rules: true}};
 },

 'rule.runAll'(state, op, actor, at) {
  if (!canMutateSource(actor)) return fail('Behörighet saknas.');
  const rules = Array.isArray(state.rules) ? state.rules : [];
  const objects = {};
  for (const [id, obj] of Object.entries(state.objects || {})) {
   objects[id] = canMutateSourceObject(obj, actor)
    ? applySourceRules(obj, rules, {force: Boolean(op?.force), applySuggestions: Boolean(op?.applySuggestions), now: at})
    : obj;
  }
  return {ok: true, state: {...state, objects}, touched: {objects: Object.keys(objects)}};
 },

 'rule:accept'(state, op, actor, at) {
  if (!canMutateSource(actor)) return fail('Behörighet saknas.');
  const ruleId = String(op.ruleId || '').trim();
  if (!ruleId) return fail('Ange ruleId.');
  const targetId = op.objectId || op.id || null;
  const objects = {...(state.objects || {})};
  const changed = [];
  for (const [id, obj] of Object.entries(objects)) {
   if (targetId && id !== targetId) continue;
   if (!canMutateSourceObject(obj, actor)) continue;
   const accepted = acceptSourceRuleSuggestion(obj, ruleId, {force: Boolean(op.force), now: at});
   if (accepted) {
    objects[id] = accepted;
    changed.push(id);
   }
  }
  if (!changed.length) return fail('Inget regelförslag hittades att godkänna.');
  return {ok: true, state: {...state, objects}, touched: {objects: changed}};
 },

 'rule.accept'(state, op, actor, at) {
  return SOURCE_OPS['rule:accept'](state, op, actor, at);
 },

 'rule:revert'(state, op, actor) {
  if (!canMutateSource(actor)) return fail('Behörighet saknas.');
  const ruleId = String(op.ruleId || '').trim();
  if (!ruleId) return fail('Ange ruleId.');
  const targetId = op.objectId || op.id || null;
  const objects = {...(state.objects || {})};
  const changed = [];
  for (const [id, obj] of Object.entries(objects)) {
   if (targetId && id !== targetId) continue;
   if (!canMutateSourceObject(obj, actor)) continue;
   const res = revertSourceRuleOnObject(obj, ruleId);
   if (res.changed) {
    objects[id] = res.obj;
    changed.push(id);
   }
  }
  const rules = op.disableRule ? (state.rules || []).map(r => (r.id === ruleId ? {...r, enabled: false} : r)) : state.rules;
  return {ok: true, state: {...state, objects, rules}, touched: {objects: changed}};
 },

 'rule.revert'(state, op, actor) {
  return SOURCE_OPS['rule:revert'](state, op, actor);
 },

 'view.upsert'(state, op, actor) {
  if (!canMutateSource(actor)) return fail('Behörighet saknas.');
  const view = makeSourceView(op.view || op, op.id || `view_${(state.seq || 0) + 1}`);
  const prev = Array.isArray(state.views) ? state.views : defaultViews();
  const exists = prev.some(v => v.id === view.id);
  const views = exists ? prev.map(v => (v.id === view.id ? view : v)) : [...prev, view];
  return {
   ok: true,
   state: {...state, views, activeViewId: view.id},
   touched: {views: true}
  };
 },

 'view.delete'(state, op, actor) {
  if (!canMutateSource(actor)) return fail('Behörighet saknas.');
  if (['v_all', 'v_starred', 'v_approved', 'v_public'].includes(op.viewId)) return fail('Standardvyer kan inte tas bort.');
  const prev = Array.isArray(state.views) ? state.views : [];
  const views = prev.filter(v => v.id !== op.viewId);
  if (views.length === prev.length) return fail('Vyn finns inte.');
  const activeViewId = state.activeViewId === op.viewId ? 'v_all' : state.activeViewId;
  return {
   ok: true,
   state: {...state, views, activeViewId},
   touched: {views: true}
  };
 },

 'connector.upsert'(state, op, actor) {
  if (!canMutateSource(actor)) return fail('Behörighet saknas.');
  const conn = makeConnectorConfig(op.connector || op, op.id || `conn_${(state.seq || 0) + 1}`);
  const prev = Array.isArray(state.connectors) ? state.connectors : [];
  const exists = prev.some(c => c.id === conn.id);
  const connectors = exists ? prev.map(c => (c.id === conn.id ? conn : c)) : [...prev, conn];
  return {
   ok: true,
   state: {...state, connectors},
   touched: {meta: true}
  };
 },

 'connector.delete'(state, op, actor) {
  if (!canMutateSource(actor)) return fail('Behörighet saknas.');
  const prev = Array.isArray(state.connectors) ? state.connectors : [];
  const connectors = prev.filter(c => c.id !== op.connectorId);
  if (connectors.length === prev.length) return fail('Anslutningen finns inte.');
  return {
   ok: true,
   state: {...state, connectors},
   touched: {meta: true}
  };
 }
};

function handleSourceMetaOp(state, op, actor, at) {
 if (!canMutateSource(actor)) return fail('Behörighet saknas.');
 const objId = op.id || op.objectId || op.targetId;
 const obj = state.objects?.[objId];
 if (!obj) return fail('Objektet finns inte.');
 const actorId = String(actor?.principalId || actor?.id || '').trim();
 const isPrivate = obj.visibilityPartition === 'private' || obj.visibility === 'private';
 if (isPrivate && obj.ownerPrincipalId && obj.ownerPrincipalId !== actorId && actor?.role !== 'admin') {
  return fail('Behörighet saknas för privat objekt.');
 }
 const res = applyMetaOpToEntity(obj, op, actor, at);
 if (!res.changed) return {ok: true, state, touched: {}};
 return {
  ok: true,
  state: {...state, objects: {...state.objects, [obj.id]: res.entity}},
  touched: {objects: [obj.id]}
 };
}

for (const metaOpType of ITEM_META_OP_TYPES) {
 SOURCE_OPS[metaOpType] = handleSourceMetaOp;
}

export function applySourceOp(state, op, actor, at = Date.now()) {
 const fn = SOURCE_OPS[op?.type];
 if (!fn) return fail(`Okänd source-operation: ${op?.type}`);
 const res = fn(state, op, actor ?? {id: 'anon', name: 'Deltagare', role: 'guest'}, at);
 if (!res.ok) return res;
 return {
  ok: true,
  state: {...res.state, seq: (state.seq ?? 0) + 1},
  touched: res.touched
 };
}

export function applySourcePatch(state, patch) {
 if (!patch || typeof patch !== 'object') return state;
 if (patch.full) return patch.full;
 return {...state, ...patch};
}
