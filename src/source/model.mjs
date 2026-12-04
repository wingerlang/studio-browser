// Datamodell för Concept | Source: enhetlig struktur för källflöden, bilder/filer (via Blob Store),
// kurering (inbox -> approved -> public-approved), deterministiska regler och vyer.
// Ren ESM utan Node-beroenden så både server och webbläsare kan importera samma regler.

import {sanitizeImageUrl, sanitizeUrl} from '../core/sanitize.mjs';

export const SOURCE_OBJECT_KINDS = ['photo', 'card', 'event', 'kpi', 'person', 'note', 'file', 'org-node'];
export const SOURCE_STATUSES = ['inbox', 'approved', 'archived', 'hidden'];
export const SOURCE_VISIBILITIES = ['private', 'org', 'public-approved'];
export const SOURCE_VIEW_MODES = ['cards', 'gallery', 'table', 'tree'];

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

const isId = id => typeof id === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(id);
const fail = error => ({ok: false, error});

function normalizeTags(raw) {
 if (!Array.isArray(raw)) return [];
 const out = [];
 const seen = new Set();
 for (const t of raw) {
  const clean = clampStr(t, 40).toLowerCase();
  if (!clean || seen.has(clean)) continue;
  seen.add(clean);
  out.push(clean);
  if (out.length >= 24) break;
 }
 return out;
}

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
  starred: Boolean(raw.starred),
  manualCurated: Boolean(raw.manualCurated),
  sourceRef: normalizeSourceRef(raw.sourceRef),
  createdAt: Number(raw.createdAt) || now,
  updatedAt: Number(raw.updatedAt) || now,
  createdBy: clampStr(raw.createdBy, 80) || 'system'
 };
}

export function makeSourceRule(raw = {}, fallbackId = `rule_${Date.now().toString(36)}`) {
 const m = raw.match && typeof raw.match === 'object' ? raw.match : {};
 const set = raw.set && typeof raw.set === 'object' ? raw.set : {};
 return {
  id: isId(raw.id) ? raw.id : fallbackId,
  name: clampStr(raw.name, 100) || 'Ny regel',
  enabled: raw.enabled !== false,
  match: {
   kind: SOURCE_OBJECT_KINDS.includes(m.kind) ? m.kind : '',
   titleContains: clampStr(m.titleContains, 80).toLowerCase(),
   tag: clampStr(m.tag, 40).toLowerCase(),
   senderContains: clampStr(m.senderContains, 80).toLowerCase(),
   folderContains: clampStr(m.folderContains, 80).toLowerCase(),
   fieldKey: clampStr(m.fieldKey, 48),
   fieldContains: clampStr(m.fieldContains, 80).toLowerCase()
  },
  set: {
   category: set.category ? clampStr(set.category, 60) : '',
   addTags: normalizeTags(set.addTags || []),
   status: SOURCE_STATUSES.includes(set.status) ? set.status : '',
   visibility: SOURCE_VISIBILITIES.includes(set.visibility) ? set.visibility : ''
  }
 };
}

export function makeSourceView(raw = {}, fallbackId = `view_${Date.now().toString(36)}`) {
 const f = raw.filter && typeof raw.filter === 'object' ? raw.filter : {};
 return {
  id: isId(raw.id) ? raw.id : fallbackId,
  name: clampStr(raw.name, 80) || 'Ny vy',
  layout: SOURCE_VIEW_MODES.includes(raw.layout) ? raw.layout : 'cards',
  sort: ['newest', 'oldest', 'title'].includes(raw.sort) ? raw.sort : 'newest',
  limit: Math.max(1, Math.min(200, Math.round(Number(raw.limit) || 40))),
  filter: {
   status: Array.isArray(f.status) ? f.status.filter(s => SOURCE_STATUSES.includes(s)) : [],
   visibility: Array.isArray(f.visibility) ? f.visibility.filter(v => SOURCE_VISIBILITIES.includes(v)) : [],
   category: clampStr(f.category, 60),
   kind: Array.isArray(f.kind) ? f.kind.filter(k => SOURCE_OBJECT_KINDS.includes(k)) : [],
   tags: normalizeTags(f.tags || []),
   search: clampStr(f.search, 80),
   starred: Boolean(f.starred)
  }
 };
}

function makeConnectorConfig(raw = {}, fallbackId = `conn_${Date.now().toString(36)}`) {
 return {
  id: isId(raw.id) ? raw.id : fallbackId,
  kind: ['folder', 'webhook', 'email', 'graph', 'manual'].includes(raw.kind) ? raw.kind : 'webhook',
  label: clampStr(raw.label, 80) || 'Anslutning',
  path: clampStr(raw.path, 260),
  category: clampStr(raw.category, 60),
  enabled: raw.enabled !== false,
  lastSyncedAt: Number(raw.lastSyncedAt) || null
 };
}

function defaultViews() {
 return [
  makeSourceView({id: 'v_all', name: 'Alla objekt', layout: 'cards'}),
  makeSourceView({id: 'v_starred', name: '★ Stjärnmärkta', layout: 'cards', filter: {starred: true}}),
  makeSourceView({
   id: 'v_approved',
   name: 'Godkända',
   layout: 'gallery',
   filter: {status: ['approved']}
  }),
  makeSourceView({
   id: 'v_public',
   name: 'Publikt godkända',
   layout: 'gallery',
   filter: {status: ['approved'], visibility: ['public-approved']}
  })
 ];
}

export function createSourceState({id = 'r_1', title = 'Concept | Source', template = 'blank', starred = false, createdAt = Date.now()} = {}) {
 const objects = {};
 const rules = [];
 if (template === 'aw_gallery') {
  rules.push(
   makeSourceRule({
    id: 'rule_aw',
    name: 'AW-bilder → Foto & Galleri',
    match: {kind: 'photo'},
    set: {category: 'AW & Event', addTags: ['aw']}
   })
  );
 } else if (template === 'org_directory') {
  const rootId = 'obj_org_root';
  objects[rootId] = makeSourceObject(
   {
    id: rootId,
    kind: 'org-node',
    title: 'Ledning & Kontor',
    category: 'Org',
    status: 'approved',
    visibility: 'org',
    fields: {type: 'HQ'}
   },
   rootId,
   createdAt
  );
  objects.obj_org_1 = makeSourceObject(
   {
    id: 'obj_org_1',
    kind: 'person',
    parentId: rootId,
    title: 'Exempelmedarbetare',
    summary: 'Kontorschef · Kristianstad',
    category: 'Org',
    status: 'approved',
    visibility: 'org',
    fields: {office: 'Kristianstad', role: 'Kontorschef'}
   },
   'obj_org_1',
   createdAt
  );
 } else if (template === 'events_feed') {
  rules.push(
   makeSourceRule({
    id: 'rule_evt',
    name: 'Event-tagg → Event',
    match: {tag: 'event'},
    set: {category: 'Event', status: 'approved'}
   })
  );
 }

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

function ruleMatches(rule, obj) {
 if (!rule?.enabled) return false;
 const m = rule.match || {};
 if (m.kind && obj.kind !== m.kind) return false;
 if (m.titleContains) {
  const hay = `${obj.title || ''} ${obj.summary || ''}`.toLowerCase();
  if (!hay.includes(m.titleContains)) return false;
 }
 if (m.tag && !(obj.tags || []).includes(m.tag)) return false;
 if (m.senderContains) {
  const sender = String(obj.fields?.sender || obj.fields?.from || obj.fields?.email || '').toLowerCase();
  if (!sender.includes(m.senderContains)) return false;
 }
 if (m.folderContains) {
  const ext = `${obj.sourceRef?.externalId || ''} ${obj.fields?.folder || ''}`.toLowerCase();
  if (!ext.includes(m.folderContains)) return false;
 }
 if (m.fieldKey) {
  const val = String(obj.fields?.[m.fieldKey] ?? '').toLowerCase();
  if (!val || (m.fieldContains && !val.includes(m.fieldContains))) return false;
 }
 return true;
}

/** Applicerar deterministiska kategoriserings- och auto-godkännanderegler på ett objekt. */
export function applySourceRules(obj, rules = [], {force = false} = {}) {
 let next = obj;
 for (const rule of rules) {
  if (!ruleMatches(rule, next)) continue;
  const set = rule.set || {};
  const tags = set.addTags?.length ? normalizeTags([...(next.tags || []), ...set.addTags]) : next.tags;
  const category = set.category && (!next.category || force) ? set.category : next.category;
  const status = set.status && (!next.manualCurated || force) ? set.status : next.status;
  const visibility = set.visibility && (!next.manualCurated || force) ? set.visibility : next.visibility;
  next = {...next, tags, category, status, visibility};
 }
 return next;
}

function findObjectBySourceRef(objects, sourceRef) {
 if (!sourceRef?.externalId) return null;
 const cid = sourceRef.connectorId || 'manual';
 for (const obj of Object.values(objects || {})) {
  if (obj.sourceRef?.externalId === sourceRef.externalId && (obj.sourceRef?.connectorId || 'manual') === cid) {
   return obj;
  }
 }
 return null;
}

function upsertOneObject(state, raw, actor, at) {
 const existingById = raw.id && state.objects[raw.id] ? state.objects[raw.id] : null;
 const normRef = normalizeSourceRef(raw.sourceRef);
 const existing = existingById || findObjectBySourceRef(state.objects, normRef);
 const objId = existing?.id || (isId(raw.id) ? raw.id : `obj_${(state.seq || 0) + 1}_${Math.random().toString(36).slice(2, 7)}`);

 // Bevara manuell kurering (status/visibility/category/tags) vid omsynk om den inte explicit skrivs över
 const preserveManual = Boolean(existing?.manualCurated && raw.forceStatus !== true);
 const merged = makeSourceObject(
  {
   ...existing,
   ...raw,
   id: objId,
   status: preserveManual ? existing.status : (raw.status ?? existing?.status ?? 'inbox'),
   visibility: preserveManual ? existing.visibility : (raw.visibility ?? existing?.visibility ?? 'org'),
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

 return applySourceRules(merged, state.rules || []);
}

export function isGuestSourceActor(actor) {
 if (!actor) return true;
 if (actor.role === 'guest' || actor.isGuest === true) return true;
 if (actor.via === 'name') return true;
 return String(actor.id || '').startsWith('g:');
}

/**
 * Strikt säkerhetsprojektion: anonyma QR-gäster ser ALDRIG opublicerade (inbox/archived/private)
 * eller intern-markerade (visibility === 'org') objekt — endast status === 'approved' && visibility === 'public-approved'.
 */
export function projectSourceState(state, actor) {
 if (!isGuestSourceActor(actor)) return state;
 const filtered = {};
 for (const [id, obj] of Object.entries(state.objects || {})) {
  if (obj.status === 'approved' && obj.visibility === 'public-approved') {
   filtered[id] = obj;
  }
 }
 return {
  ...state,
  objects: filtered,
  connectors: []
 };
}

/** Utvärdera en namngiven vy (eller ad-hoc filter) mot ett Source-dokument med valfri aktörsprojektion. */
export function evaluateSourceView(state, viewIdOrFilter = 'v_all', {actor = null, limit = null} = {}) {
 const projected = actor ? projectSourceState(state, actor) : state;
 const views = Array.isArray(projected.views) ? projected.views : defaultViews();
 const view =
  typeof viewIdOrFilter === 'string'
   ? views.find(v => v.id === viewIdOrFilter) || makeSourceView({id: viewIdOrFilter, name: 'Alla objekt'})
   : makeSourceView(viewIdOrFilter || {});
 const f = view.filter || {};
 const q = String(f.search || '').toLowerCase();

 let items = Object.values(projected.objects || {}).filter(obj => {
  if (f.status?.length && !f.status.includes(obj.status)) return false;
  if (f.visibility?.length && !f.visibility.includes(obj.visibility)) return false;
  if (f.category && obj.category !== f.category) return false;
  if (f.kind?.length && !f.kind.includes(obj.kind)) return false;
  if (f.tags?.length && !f.tags.every(t => (obj.tags || []).includes(t))) return false;
  if (f.starred && !obj.starred) return false;
  if (q) {
   const hay = `${obj.title} ${obj.summary} ${obj.body} ${obj.category} ${(obj.tags || []).join(' ')}`.toLowerCase();
   if (!hay.includes(q)) return false;
  }
  return true;
 });

 if (view.sort === 'oldest') items.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
 else if (view.sort === 'title') items.sort((a, b) => String(a.title || '').localeCompare(String(b.title || ''), 'sv'));
 else items.sort((a, b) => (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0));

 const total = items.length;
 const cap = Math.max(1, Math.min(200, Number(limit) || view.limit || 40));
 items = items.slice(0, cap);
 return {view, items, total};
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
  const nextObj = upsertOneObject(state, raw, actor, at);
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
   const nextObj = upsertOneObject(cursorState, raw, actor, at);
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
  const existing = state.objects?.[id];
  if (!existing) return fail('Objektet finns inte.');
  const p = op.patch && typeof op.patch === 'object' ? op.patch : op;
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
    ...(p.starred !== undefined ? {starred: Boolean(p.starred)} : {}),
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
  let changed = 0;
  for (const id of ids) {
   const cur = objects[id];
   if (!cur) continue;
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
   if (objects[id]) {
    delete objects[id];
    removed += 1;
   }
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

 'rule.runAll'(state, _op, actor) {
  if (!canMutateSource(actor)) return fail('Behörighet saknas.');
  const rules = Array.isArray(state.rules) ? state.rules : [];
  const objects = {};
  for (const [id, obj] of Object.entries(state.objects || {})) {
   objects[id] = applySourceRules(obj, rules);
  }
  return {
   ok: true,
   state: {...state, objects},
   touched: {objects: Object.keys(objects)}
  };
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
