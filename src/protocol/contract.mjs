// Gemensamt protokoll för inbäddningsbara verktyg och host-entiteter i Live Studio.
// Styr visningslägen (full/card/focus/mobile), live vs snapshot, gästspärr och sammansatt rapport.

export const TOOL_MODES = ['full', 'card', 'focus', 'mobile'];
export const ENTITY_VISIBILITIES = ['org', 'room', 'snapshot'];

const providers = new Map();

const clone = value => (value === undefined ? undefined : JSON.parse(JSON.stringify(value)));

/** Normalisera en EntityRef eller inbäddad referens till kanonisk form. */
export function normalizeEntityRef(input = {}) {
 return {
  type: String(input.type ?? '').slice(0, 80),
  id: String(input.id ?? '').slice(0, 120),
  title: String(input.title ?? '').slice(0, 140),
  subtitle: String(input.subtitle ?? '').slice(0, 180),
  mode: TOOL_MODES.includes(input.mode) ? input.mode : 'card',
  scope: input.scope ? String(input.scope).slice(0, 80) : null,
  visibility: ENTITY_VISIBILITIES.includes(input.visibility) ? input.visibility : 'room',
  snapshot: input.snapshot ? clone(input.snapshot) : null,
  frozenAt: typeof input.frozenAt === 'number' ? input.frozenAt : null,
  frozenBy: typeof input.frozenBy === 'string' ? input.frozenBy : null
 };
}

/**
 * Avgör om en visare får se live-data, snapshot eller måste blockeras.
 * Org-interna entiteter exponeras aldrig för gäster (via === 'guest'/'name' eller role === 'guest').
 * @param {{visibility?: string, snapshot?: any}} ref
 * @param {{id?: string, role?: string, via?: string, isGuest?: boolean} | null} viewer
 */
export function resolveEntityAccess(ref, viewer) {
 const visibility = ref?.visibility ?? 'room';
 const isGuest = !viewer || viewer.role === 'guest' || viewer.isGuest === true || viewer.via === 'name' || String(viewer.id ?? '').startsWith('g:');
 if (visibility === 'org' && isGuest) {
  return {allowed: false, reason: 'guest-blocked', data: null};
 }
 if (visibility === 'snapshot' || ref?.snapshot) {
  return {allowed: true, reason: 'snapshot', data: ref?.snapshot ?? null};
 }
 return {allowed: true, reason: 'live', data: null};
}

/** Frys ner en levande entitet till en stillbild för mötet / rapporten. */
export function freezeEntitySnapshot(ref, data, actor = null, at = Date.now()) {
 const norm = normalizeEntityRef(ref);
 return {
  ...norm,
  visibility: 'snapshot',
  snapshot: clone(data ?? null),
  frozenAt: at,
  frozenBy: String(actor?.name ?? 'Facilitator').slice(0, 60)
 };
}

/** Lossa fryst snapshot tillbaka till live-visning (kräver giltig org/room-visibility). */
export function unfreezeEntity(ref, visibility = 'org') {
 const norm = normalizeEntityRef(ref);
 return {
  ...norm,
  visibility: ENTITY_VISIBILITIES.includes(visibility) && visibility !== 'snapshot' ? visibility : 'org',
  snapshot: null,
  frozenAt: null,
  frozenBy: null
 };
}

/** Registrera en EntityProvider (t.ex. C3-helgdagar, kalkylblad, eller lokalt verktyg). */
export function registerEntityProvider(provider) {
 if (!provider || typeof provider.type !== 'string' || !provider.type) {
  throw new Error('EntityProvider måste ha ett giltigt type-namn.');
 }
 const normalized = {
  type: provider.type,
  label: String(provider.label ?? provider.type),
  description: String(provider.description ?? ''),
  icon: String(provider.icon ?? 'box'),
  visibility: ENTITY_VISIBILITIES.includes(provider.visibility) ? provider.visibility : 'org',
  resolve: typeof provider.resolve === 'function' ? provider.resolve : async id => ({id, title: provider.label}),
  search: typeof provider.search === 'function' ? provider.search : async () => [],
  renderSummary: typeof provider.renderSummary === 'function' ? provider.renderSummary : entity => String(entity?.title ?? '')
 };
 providers.set(normalized.type, normalized);
 return normalized;
}

export function getEntityProvider(type) {
 return providers.get(type) ?? null;
}

export function listEntityProviders() {
 return [...providers.values()];
}

export async function searchEntityProviders(query = '', ctx = {}) {
 const q = String(query ?? '')
  .trim()
  .toLowerCase();
 const hits = [];
 for (const p of providers.values()) {
  const results = await p.search(q, ctx);
  for (const r of Array.isArray(results) ? results : []) {
   hits.push({
    provider: p.type,
    providerLabel: p.label,
    icon: p.icon,
    visibility: p.visibility,
    ...r
   });
  }
 }
 return hits;
}

/** Slå samman huvudrapporten (t.ex. Live Board) med barnrapporter från inbäddade verktyg. */
export function buildCompositeReport(primaryReport, childReports = []) {
 const children = childReports.filter(Boolean).map(r => ({
  kind: r.kind ?? 'embed',
  id: r.id ?? '',
  title: r.title ?? 'Inbäddning',
  summary: r.summary ?? '',
  markdown: r.markdown ?? '',
  itemCount: Number(r.itemCount) || 0
 }));
 const baseCount = Number(primaryReport?.stats?.totalNotes ?? 0);
 return {
  ...primaryReport,
  embeds: children,
  composite: {
   childCount: children.length,
   totalCombinedItems: baseCount + children.reduce((sum, c) => sum + c.itemCount, 0)
  }
 };
}

export function compositeToMarkdown(report) {
 const sections = [];
 for (const child of report?.embeds ?? []) {
  if (child.markdown) sections.push(`### ${child.title}\n\n${child.markdown}`);
  else if (child.summary) sections.push(`### ${child.title}\n\n${child.summary}`);
 }
 return sections.join('\n\n');
}

export const SOURCE_BINDING_MODES = ['live', 'snapshot'];
export const SOURCE_BINDING_LAYOUTS = ['gallery', 'cards', 'list'];

/** Komprimerar ett Source-objekt för säker inbäddning i Deck/Board-snapshots. */
export function compactSourceBindingItem(obj = {}) {
 return {
  id: String(obj.id || '').slice(0, 64),
  kind: String(obj.kind || 'card').slice(0, 32),
  title: String(obj.title || '').slice(0, 180),
  summary: String(obj.summary || '').slice(0, 280),
  category: String(obj.category || '').slice(0, 60),
  tags: Array.isArray(obj.tags) ? obj.tags.slice(0, 12).map(t => String(t).slice(0, 40)) : [],
  fields: obj.fields && typeof obj.fields === 'object' ? clone(obj.fields) : {},
  media: Array.isArray(obj.media)
   ? obj.media.slice(0, 4).map(m => ({
      blobId: String(m.blobId || '').slice(0, 80),
      url: String(m.url || '').slice(0, 500),
      mime: String(m.mime || '').slice(0, 80),
      filename: String(m.filename || '').slice(0, 120),
      width: Number(m.width) || null,
      height: Number(m.height) || null
     }))
   : [],
  updatedAt: Number(obj.updatedAt) || null
 };
}

/** Skapa eller normalisera en SourceBinding (Live eller 1-klicks Snapshot) för inbäddning i Deck/Board. */
export function createSourceBinding(input = {}) {
 const sourceId = String(input.sourceId || '').slice(0, 80);
 if (!sourceId) return null;
 const mode = SOURCE_BINDING_MODES.includes(input.mode) ? input.mode : 'live';
 const layout = SOURCE_BINDING_LAYOUTS.includes(input.layout) ? input.layout : 'gallery';
 const snapshotItems = Array.isArray(input.snapshotItems) ? input.snapshotItems.slice(0, 40).map(compactSourceBindingItem) : [];
 return {
  sourceId,
  viewId: String(input.viewId || 'v_approved').slice(0, 64),
  mode,
  layout,
  limit: Math.max(1, Math.min(40, Math.round(Number(input.limit) || 12))),
  filter: input.filter && typeof input.filter === 'object' ? clone(input.filter) : null,
  frozenAt: mode === 'snapshot' ? Number(input.frozenAt) || Date.now() : null,
  frozenBy: mode === 'snapshot' && input.frozenBy ? String(input.frozenBy).slice(0, 60) : null,
  snapshotItems
 };
}

/** 1-klicks frysning av en levande SourceBinding till en statisk ögonblicksbild. */
export function freezeSourceBinding(binding, items = null, actor = null, at = Date.now()) {
 const norm = createSourceBinding(binding);
 if (!norm) return null;
 const list = Array.isArray(items) ? items : norm.snapshotItems;
 return {
  ...norm,
  mode: 'snapshot',
  frozenAt: at,
  frozenBy: String(actor?.name ?? 'Facilitator').slice(0, 60),
  snapshotItems: list.slice(0, norm.limit).map(compactSourceBindingItem)
 };
}

/** Lossa en fryst SourceBinding tillbaka till live-uppdatering från källan. */
export function unfreezeSourceBinding(binding) {
 const norm = createSourceBinding(binding);
 if (!norm) return null;
 return {
  ...norm,
  mode: 'live',
  frozenAt: null,
  frozenBy: null
 };
}
