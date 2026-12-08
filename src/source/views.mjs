// Vynormalisering, standardvyer och mall-frön för Concept | Source (ren ESM utan Node-beroenden).

import {makeSourceRule} from './signalRules.mjs';

export const SOURCE_VIEW_MODES = ['cards', 'gallery', 'table', 'tree'];
const OBJECT_KINDS = new Set([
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
]);
const STATUSES = new Set(['inbox', 'approved', 'archived', 'hidden']);
const VISIBILITIES = new Set(['private', 'org', 'public-approved']);

const clampStr = (s, max = 240) =>
 String(s ?? '')
  .replace(/\s+/g, ' ')
  .trim()
  .slice(0, max);

const isId = id => typeof id === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(id);

function normTags(raw) {
 if (!Array.isArray(raw)) return [];
 return [...new Set(raw.map(t => clampStr(t, 40).toLowerCase()).filter(Boolean))].slice(0, 24);
}

/** Skapar en normaliserad Source-vy. */
export function makeSourceView(raw = {}, fallbackId = `view_${Date.now().toString(36)}`) {
 const f = raw.filter && typeof raw.filter === 'object' ? raw.filter : {};
 return {
  id: isId(raw.id) ? raw.id : fallbackId,
  name: clampStr(raw.name, 80) || 'Ny vy',
  layout: SOURCE_VIEW_MODES.includes(raw.layout) ? raw.layout : 'cards',
  sort: ['newest', 'oldest', 'title'].includes(raw.sort) ? raw.sort : 'newest',
  limit: Math.max(1, Math.min(200, Math.round(Number(raw.limit) || 40))),
  filter: {
   status: Array.isArray(f.status) ? f.status.filter(s => STATUSES.has(s)) : [],
   visibility: Array.isArray(f.visibility) ? f.visibility.filter(v => VISIBILITIES.has(v)) : [],
   category: clampStr(f.category, 60),
   kind: Array.isArray(f.kind) ? f.kind.filter(k => OBJECT_KINDS.has(k)) : [],
   tags: normTags(f.tags || []),
   search: clampStr(f.search, 80),
   starred: Boolean(f.starred)
  }
 };
}

/** Returnerar standardvyerna för ett nytt Source-dokument. */
export function defaultViews() {
 return [
  makeSourceView({id: 'v_all', name: 'Alla objekt', layout: 'cards'}),
  makeSourceView({id: 'v_starred', name: '★ Stjärnmärkta', layout: 'cards', filter: {starred: true}}),
  makeSourceView({id: 'v_approved', name: 'Godkända', layout: 'gallery', filter: {status: ['approved']}}),
  makeSourceView({id: 'v_public', name: 'Publikt godkända', layout: 'gallery', filter: {status: ['approved'], visibility: ['public-approved']}})
 ];
}

/** Skapar normaliserad connector-konfiguration. */
export function makeConnectorConfig(raw = {}, fallbackId = `conn_${Date.now().toString(36)}`) {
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

/** Filtrerar och sorterar ett redan säkerhetsprojicerat Source-dokument enligt en vy. */
export function filterAndSortSourceObjects(projected, viewIdOrFilter = 'v_all', limit = null) {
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

/** Bygger initiala objekt och regler för inbyggda Source-mallar. */
export function seedSourceTemplate(template, createdAt, makeObj) {
 const objects = {};
 const rules = [];
 if (template === 'aw_gallery') {
  rules.push(makeSourceRule({id: 'rule_aw', name: 'AW-bilder → Foto & Galleri', match: {kind: 'photo'}, set: {category: 'AW & Event', addTags: ['aw']}}));
 } else if (template === 'org_directory') {
  const rootId = 'obj_org_root';
  objects[rootId] = makeObj(
   {id: rootId, kind: 'org-node', title: 'Ledning & Kontor', category: 'Org', status: 'approved', visibility: 'org', fields: {type: 'HQ'}},
   rootId,
   createdAt
  );
  objects.obj_org_1 = makeObj(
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
  rules.push(makeSourceRule({id: 'rule_evt', name: 'Event-tagg → Event', match: {tag: 'event'}, set: {category: 'Event', status: 'approved'}}));
 }
 return {objects, rules};
}
