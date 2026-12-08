// Deterministisk, Zero-Leak exekveringsmotor för 3-lagers Concept-DSL (`T-1792`).
// Kör `evaluateAccess` + `visibilityPartition` ALLTID före matchning, gruppering, autocomplete och `count()`.
// Europe/Stockholm med måndag som veckostart och < 20 ms över 5 000 poster. Ren ESM (< 500 rader).

import {parseConceptDsl} from './dslGrammar.mjs';
import {translatePlainSwedishQuery} from './plainSwedishQuery.mjs';
import {evaluateAccess, expandPrincipalIds} from './security.mjs';

const STOCKHOLM_FMT = new Intl.DateTimeFormat('en-CA', {
 timeZone: 'Europe/Stockholm',
 year: 'numeric',
 month: '2-digit',
 day: '2-digit',
 hour: '2-digit',
 minute: '2-digit',
 second: '2-digit',
 hourCycle: 'h23'
});

/** Returnerar `{year, month, day, hour, minute, second, isoDate, dow}` i `Europe/Stockholm` (`dow`: 1=Mån..7=Sön). */
export function getStockholmDateParts(ms = Date.now()) {
 const s = STOCKHOLM_FMT.format(new Date(Number(ms) || 0));
 const year = Number(s.slice(0, 4));
 const month = Number(s.slice(5, 7));
 const day = Number(s.slice(8, 10));
 const hour = Number(s.slice(12, 14));
 const minute = Number(s.slice(15, 17));
 const second = Number(s.slice(18, 20));
 const rawDow = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
 const dow = rawDow === 0 ? 7 : rawDow;
 return {year, month, day, hour, minute, second, isoDate: s.slice(0, 10), dow};
}

/** Konverterar lokal `Europe/Stockholm`-tid till exakt UTC-millisekunder (inkl. sommar-/vintertid). */
export function stockholmLocalToUtcMs(year, month, day, hour = 0, minute = 0, second = 0, ms = 0) {
 const targetUtcLike = Date.UTC(year, month - 1, day, hour, minute, second, 0);
 const guess = targetUtcLike - 3_600_000;
 const p = getStockholmDateParts(guess);
 const actualUtcLike = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second, 0);
 return guess + (targetUtcLike - actualUtcLike) + ms;
}

function monthLastDay(year, month) {
 return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/**
 * Löser ett tidsfönster från AST till `{fromMs, toMs}` i `Europe/Stockholm` med måndag som veckostart.
 * @param {Record<string, any>} tw
 * @param {number} [now]
 */
export function resolveStockholmTimeWindow(tw, now = Date.now()) {
 if (!tw || typeof tw !== 'object') return null;
 const nowMs = typeof now === 'string' ? Date.parse(now) : Number(now) || Date.now();
 const p = getStockholmDateParts(nowMs);

 if (tw.kind === 'today') {
  return {fromMs: stockholmLocalToUtcMs(p.year, p.month, p.day, 0, 0, 0, 0), toMs: stockholmLocalToUtcMs(p.year, p.month, p.day, 23, 59, 59, 999)};
 }
 if (tw.kind === 'week') {
  const mon = new Date(Date.UTC(p.year, p.month - 1, p.day - (p.dow - 1)));
  const sun = new Date(Date.UTC(mon.getUTCFullYear(), mon.getUTCMonth(), mon.getUTCDate() + 6));
  return {
   fromMs: stockholmLocalToUtcMs(mon.getUTCFullYear(), mon.getUTCMonth() + 1, mon.getUTCDate(), 0, 0, 0, 0),
   toMs: stockholmLocalToUtcMs(sun.getUTCFullYear(), sun.getUTCMonth() + 1, sun.getUTCDate(), 23, 59, 59, 999)
  };
 }
 if (tw.kind === 'month') {
  return {
   fromMs: stockholmLocalToUtcMs(p.year, p.month, 1, 0, 0, 0, 0),
   toMs: stockholmLocalToUtcMs(p.year, p.month, monthLastDay(p.year, p.month), 23, 59, 59, 999)
  };
 }
 if (tw.kind === 'quarter' || tw.kind === 'quarter_num') {
  const q = tw.kind === 'quarter_num' ? tw.quarter : Math.floor((p.month - 1) / 3) + 1;
  const startMonth = (q - 1) * 3 + 1;
  const endMonth = startMonth + 2;
  return {
   fromMs: stockholmLocalToUtcMs(p.year, startMonth, 1, 0, 0, 0, 0),
   toMs: stockholmLocalToUtcMs(p.year, endMonth, monthLastDay(p.year, endMonth), 23, 59, 59, 999)
  };
 }
 if (tw.kind === 'current_year' || tw.kind === 'year') {
  const y = tw.kind === 'year' ? Number(tw.year) : p.year;
  return {fromMs: stockholmLocalToUtcMs(y, 1, 1, 0, 0, 0, 0), toMs: stockholmLocalToUtcMs(y, 12, 31, 23, 59, 59, 999)};
 }
 if (tw.kind === 'last_days') {
  return {fromMs: nowMs - Number(tw.days || 30) * 86_400_000, toMs: nowMs};
 }
 if (tw.kind === 'range') {
  const parseBound = (s, isEnd) => {
   const parts = String(s).split('-').map(Number);
   const y = parts[0];
   const m = parts[1];
   const d = parts[2] ?? (isEnd ? monthLastDay(y, m) : 1);
   return isEnd ? stockholmLocalToUtcMs(y, m, d, 23, 59, 59, 999) : stockholmLocalToUtcMs(y, m, d, 0, 0, 0, 0);
  };
  return {fromMs: parseBound(tw.from, false), toMs: parseBound(tw.to, true)};
 }
 return null;
}

function buildRedactedStub(item, labelHint = null) {
 return {
  id: String(item.id || ''),
  kind: String(item.kind || item.itemType || 'node'),
  appType: item.appType ?? null,
  redacted: true,
  labelHint: labelHint ?? item.labelHint ?? null
 };
}

function checkInlineSecurity(item, expandedPrincipals, labelRegistry) {
 const sec = item.security;
 if (!sec || typeof sec !== 'object') return {allowed: true, denyMode: null, labelHint: null};
 const labels = Array.isArray(sec.labels) ? sec.labels : [];
 const denyMode = sec.denyMode === 'invisible' ? 'invisible' : 'redacted';
 const rules = Array.isArray(sec.rules) ? sec.rules : [];
 const matchesRule = r => r && expandedPrincipals.has(r.principalId) && Array.isArray(r.actions) && (r.actions.includes('READ') || r.actions.includes('*'));
 if (rules.some(r => r.effect === 'DENY' && matchesRule(r))) return {allowed: false, denyMode, labelHint: labels[0] ?? null};
 if (labelRegistry) {
  for (const lblId of labels) {
   const def = labelRegistry.labels?.get?.(lblId);
   if (!def) continue;
   if ((def.rules || []).some(r => r.effect === 'DENY' && matchesRule(r))) return {allowed: false, denyMode: def.defaultDenyMode || denyMode, labelHint: lblId};
   if (def.restricted && !(def.rules || []).some(r => r.effect === 'ALLOW' && matchesRule(r))) {
    return {allowed: false, denyMode: def.defaultDenyMode || denyMode, labelHint: lblId};
   }
  }
 } else if (labels.length > 0 && !rules.some(r => r.effect === 'ALLOW' && matchesRule(r))) {
  return {allowed: false, denyMode, labelHint: labels[0] ?? null};
 }
 if (rules.length > 0 && !rules.some(r => r.effect === 'ALLOW' && matchesRule(r))) {
  return {allowed: false, denyMode, labelHint: labels[0] ?? null};
 }
 return {allowed: true, denyMode: null, labelHint: null};
}

function isExplicitExternalGuest(directory, viewerId) {
 if (!viewerId) return false;
 const entry = directory?.principals?.get?.(viewerId);
 if (entry) return entry.kind === 'external_guest';
 return viewerId.startsWith('g:') || viewerId.startsWith('guest:') || viewerId.startsWith('external_guest:');
}

/**
 * Strikt Zero-Leak-filtrering som alltid körs FÖRE matchning, gruppering, autocomplete och count().
 * `invisible` / obehörig `privat` → 0 bytes, 0 i `totalCount`. `redacted` → innehållslös stubb.
 * @param {Record<string, any>[]} items
 * @param {{ viewerPrincipalId?: string, graph?: any, directory?: any, labelRegistry?: any, audienceView?: boolean }} [ctx]
 */
export function filterAccessibleItems(items, ctx = {}) {
 const {viewerPrincipalId = '', graph = null, directory = null, labelRegistry = null, audienceView = false} = ctx;
 const viewerId = String(viewerPrincipalId || '').trim();
 const externalGuest = isExplicitExternalGuest(directory, viewerId);
 const expanded = viewerId ? expandPrincipalIds(directory, viewerId) : new Set();
 const accessible = [];
 const redactedStubs = [];

 for (const item of Array.isArray(items) ? items : []) {
  if (!item || typeof item !== 'object') continue;
  const partition = item.visibilityPartition || (item.visibility === 'private' ? 'private' : 'office');

  if (audienceView && (partition === 'private' || item.hidden || item.masked)) {
   continue;
  }
  if (partition === 'private') {
   const ownerId = String(item.ownerPrincipalId || item.provenance?.createdBy || item.createdBy || '').trim();
   if (!viewerId || !ownerId || (ownerId !== viewerId && !expanded.has(ownerId))) {
    continue;
   }
  }
  if (item.hidden || item.masked) {
   const ownerId = String(item.ownerPrincipalId || item.authorId || item.createdBy || '').trim();
   if (!viewerId || ownerId !== viewerId) continue;
  }
  if (item.redacted) {
   if (item.denyMode !== 'invisible') redactedStubs.push(buildRedactedStub(item));
   continue;
  }
  if (graph && item.nodeId && graph.nodes?.has?.(item.nodeId)) {
   const acc = evaluateAccess(graph, item.nodeId, viewerId, 'READ', {directory, labelRegistry});
   if (!acc.allowed) {
    if (acc.denyMode !== 'invisible') redactedStubs.push(buildRedactedStub(item, acc.labels?.[0] ?? null));
    continue;
   }
  } else if (item.security) {
   const acc = checkInlineSecurity(item, expanded, labelRegistry);
   if (!acc.allowed) {
    if (acc.denyMode !== 'invisible') redactedStubs.push(buildRedactedStub(item, acc.labelHint));
    continue;
   }
  } else if (externalGuest && partition !== 'shared') {
   continue;
  }
  accessible.push(item);
 }
 return {accessible, redactedStubs};
}

function resolveItemTimestampMs(item) {
 if (typeof item._tsMs === 'number' && Number.isFinite(item._tsMs)) return item._tsMs;
 const raw = item.occurredAt ?? item.startsAt ?? item.dueAt ?? item.updatedAt ?? item.provenance?.updatedAt ?? item.createdAt ?? item.provenance?.createdAt;
 if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
 if (typeof raw === 'string' && raw) {
  const parsed = Date.parse(raw);
  if (Number.isFinite(parsed)) return parsed;
 }
 return null;
}

function getSearchHaystack(item) {
 if (typeof item._haystack === 'string') return item._haystack;
 const tags = Array.isArray(item.tags) ? item.tags.join(' ') : '';
 const cols = Array.isArray(item.collectionIds) ? item.collectionIds.join(' ') : '';
 const parts = Array.isArray(item.participants) ? item.participants.join(' ') : '';
 return `${item.title || ''} ${item.summary || ''} ${item.text || ''} ${item.bodyText || ''} ${item.subtitle || ''} ${tags} ${cols} ${parts}`.toLowerCase();
}

const SOURCE_CANON = Object.freeze({
 mail: 'mejl',
 email: 'mejl',
 graph_mail: 'mejl',
 eml: 'mejl',
 calendar: 'kalender',
 outlook: 'kalender',
 outlook_calendar: 'kalender',
 ics: 'kalender',
 manual: 'manuell',
 power_automate: 'webhook',
 powerautomate: 'webhook'
});

const hasAllExact = (arr, targets) => {
 if (!targets.length) return true;
 if (!Array.isArray(arr) || !arr.length) return false;
 return targets.every(t => arr.some(v => String(v).toLowerCase() === t));
};

const hasAnyExact = (arr, targets) => {
 if (!targets.length || !Array.isArray(arr) || !arr.length) return false;
 return targets.some(t => arr.some(v => String(v).toLowerCase() === t));
};

function itemMatchesGroup(item, g, viewerId, nowMs) {
 if (!hasAllExact(item.tags, g.tags) || hasAnyExact(item.tags, g.notTags)) return false;
 if (!hasAllExact(item.collectionIds, g.collections) || hasAnyExact(item.collectionIds, g.notCollections)) return false;

 const part = item.visibilityPartition || (item.visibility === 'private' ? 'private' : 'office');
 if (g.scopes.length && !g.scopes.includes('all') && !g.scopes.includes(part)) return false;
 if (g.notScopes.length && g.notScopes.includes(part)) return false;

 if (g.types.length || g.notTypes.length) {
  const ts = [item.itemType, item.appType, item.kind].map(v => String(v || '').toLowerCase());
  if (g.types.length && !g.types.some(t => ts.includes(t))) return false;
  if (g.notTypes.length && g.notTypes.some(t => ts.includes(t))) return false;
 }
 const rawSrc = String(item.sourceKind || item.source || '').toLowerCase();
 const src = SOURCE_CANON[rawSrc] || rawSrc;
 if ((g.sources.length && !g.sources.includes(src)) || (g.notSources.length && g.notSources.includes(src))) return false;
 const st = String(item.status || '').toLowerCase();
 if ((g.statuses.length && !g.statuses.includes(st)) || (g.notStatuses.length && g.notStatuses.includes(st))) return false;
 if (g.unbound !== null && Boolean(item.unbound) !== g.unbound) return false;
 if (g.recurring !== null && Boolean(item.recurring) !== g.recurring) return false;
 const cid = item.conceptId || item.boundConceptId || item.id;
 if ((g.conceptIds.length && !g.conceptIds.includes(cid)) || (g.notConceptIds.length && g.notConceptIds.includes(cid))) return false;

 if (g.mineOnly !== null) {
  if (!viewerId) return g.mineOnly === false;
  const isMine =
   item.ownerPrincipalId === viewerId ||
   item.createdBy === viewerId ||
   item.provenance?.createdBy === viewerId ||
   item.provenance?.updatedBy === viewerId ||
   (Array.isArray(item.participants) && item.participants.includes(viewerId));
  if (g.mineOnly !== isMine) return false;
 }

 const ow = String(item.ownerPrincipalId || item.owner || item.provenance?.createdBy || '').toLowerCase();
 if ((g.owners.length && !g.owners.some(o => ow.includes(o))) || (g.notOwners.length && g.notOwners.some(o => ow.includes(o)))) return false;

 const plist = Array.isArray(item.participants) ? item.participants.map(p => String(p).toLowerCase()) : [];
 if (g.participants.length && !g.participants.some(p => plist.some(x => x.includes(p)) || ow.includes(p))) return false;
 if (g.notParticipants.length && g.notParticipants.some(p => plist.some(x => x.includes(p)))) return false;
 if (g.sharedWith.length) {
  const sw = Array.isArray(item.sharedWith) ? item.sharedWith.map(x => String(x).toLowerCase()) : [];
  if (!g.sharedWith.some(t => sw.some(x => x.includes(t === 'jag' && viewerId ? viewerId.toLowerCase() : t)))) return false;
 }
 if (g._resolvedWindows.length) {
  const ts = resolveItemTimestampMs(item);
  if (ts === null || !g._resolvedWindows.every(w => ts >= w.fromMs && ts <= w.toMs)) return false;
 }
 if (g._resolvedNotWindows.length) {
  const ts = resolveItemTimestampMs(item);
  if (ts !== null && g._resolvedNotWindows.some(w => ts >= w.fromMs && ts <= w.toMs)) return false;
 }
 if (g.channels.length && !g.channels.includes(String(item.channel || '').toLowerCase())) return false;
 if (g.hasAttachment !== null && Boolean(item.hasAttachment || item.attachments?.length) !== g.hasAttachment) return false;
 if (g.unread !== null && Boolean(item.unread) !== g.unread) return false;

 if (g.phrases.length || g.notPhrases.length || g.terms.length || g.notTerms.length) {
  const hay = getSearchHaystack(item);
  if (g.phrases.some(ph => !hay.includes(ph)) || g.notPhrases.some(ph => hay.includes(ph))) return false;
  if (g.terms.some(tm => !hay.includes(tm)) || g.notTerms.some(tm => hay.includes(tm))) return false;
 }
 return nowMs >= 0;
}

function readNumericField(item, field) {
 const raw = item.metrics?.[field] ?? item.properties?.[field] ?? item[field];
 const n = Number(raw);
 return Number.isFinite(n) ? n : null;
}

function computeAggregate(items, op, field) {
 const nums = [];
 for (const it of items) {
  const v = readNumericField(it, field);
  if (v !== null) nums.push(v);
 }
 if (nums.length === 0) return 0;
 if (op === 'sum') return nums.reduce((a, b) => a + b, 0);
 if (op === 'avg') return nums.reduce((a, b) => a + b, 0) / nums.length;
 if (op === 'min') return Math.min(...nums);
 if (op === 'max') return Math.max(...nums);
 const sorted = [...nums].sort((a, b) => a - b);
 const mid = Math.floor(sorted.length / 2);
 return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function bucketKeyForItem(item, dim) {
 if (dim === 'koncept' || dim === 'concept') return String(item.conceptId || item.boundConceptId || item.title || 'Okategoriserad');
 if (dim === 'samling' || dim === 'collection') return String(item.collectionIds?.[0] || 'Ingen samling');
 if (dim === 'status') return String(item.status || 'okänd');
 if (dim === 'ägare' || dim === 'agare' || dim === 'owner' || dim === 'person') return String(item.ownerPrincipalId || item.participants?.[0] || 'Ingen');
 if (dim === 'typ' || dim === 'type') return String(item.itemType || item.appType || 'okänd');
 const ts = resolveItemTimestampMs(item);
 if (ts === null) return 'Okänt datum';
 const p = getStockholmDateParts(ts);
 if (dim === 'år' || dim === 'ar' || dim === 'year') return String(p.year);
 if (dim === 'kvartal' || dim === 'quarter') return `${p.year}-Q${Math.floor((p.month - 1) / 3) + 1}`;
 if (dim === 'vecka' || dim === 'week') {
  const d = new Date(Date.UTC(p.year, p.month - 1, p.day));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const wk = Math.ceil(((d.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7);
  return `${d.getUTCFullYear()}-V${String(wk).padStart(2, '0')}`;
 }
 return `${p.year}-${String(p.month).padStart(2, '0')}`;
}

function sortMatchedItems(items, field, direction) {
 const sign = direction === 'asc' ? 1 : -1;
 return [...items].sort((a, b) => {
  if (field === 'titel') return String(a.title || '').localeCompare(String(b.title || ''), 'sv') * sign;
  if (field === 'vikt') return ((Number(a.weight) || 0) - (Number(b.weight) || 0)) * sign;
  if (field === 'antal') return ((Number(a.metrics?.antal ?? a.count) || 0) - (Number(b.metrics?.antal ?? b.count) || 0)) * sign;
  if (field === 'deadline') {
   const da = Date.parse(a.dueAt || '') || 9e15;
   const db = Date.parse(b.dueAt || '') || 9e15;
   return (da - db) * sign;
  }
  const ta = resolveItemTimestampMs(a) ?? 0;
  const tb = resolveItemTimestampMs(b) ?? 0;
  return (ta - tb) * sign;
 });
}

/**
 * Exekverar en 3-lagers Concept-DSL-fråga med Zero-Leak-filtrering före matchning, gruppering och count().
 * @param {Record<string, any>[]} items
 * @param {string | ReturnType<typeof parseConceptDsl>} dslInput
 * @param {{ viewerPrincipalId?: string, graph?: any, directory?: any, labelRegistry?: any, audienceView?: boolean, includeRedactedStubs?: boolean, now?: number | string, plainSwedish?: boolean, knownPeople?: Array<{ handle: string, name?: string }> }} [ctx]
 */
export function executeQueryDsl(items, dslInput = '', ctx = {}) {
 const t0 = performance.now();
 const nowMs = typeof ctx.now === 'string' ? Date.parse(ctx.now) : Number(ctx.now) || Date.now();
 const translated =
  typeof dslInput === 'string' && ctx.plainSwedish !== false ? translatePlainSwedishQuery(dslInput, {now: nowMs, knownPeople: ctx.knownPeople}) : null;
 const effectiveDsl = translated?.usedPlainSwedish ? translated.dsl : dslInput;
 const ast = typeof effectiveDsl === 'string' ? parseConceptDsl(effectiveDsl) : effectiveDsl || parseConceptDsl('');
 const viewerId = String(ctx.viewerPrincipalId || '').trim();

 // 1. Zero-Leak-filtrering ALLTID före allt annat
 const {accessible, redactedStubs} = filterAccessibleItems(items, ctx);

 // 2. Förberäkna Stockholm-tidsfönster en gång per fråga
 const resolvedGroups = (ast.filter?.groups || []).map(g => ({
  ...g,
  _resolvedWindows: (g.timeWindows || []).map(w => resolveStockholmTimeWindow(w, nowMs)).filter(Boolean),
  _resolvedNotWindows: (g.notTimeWindows || []).map(w => resolveStockholmTimeWindow(w, nowMs)).filter(Boolean)
 }));

 // 3. Matchning över endast behöriga poster
 let matched = resolvedGroups.length === 0 ? [...accessible] : accessible.filter(it => resolvedGroups.some(g => itemMatchesGroup(it, g, viewerId, nowMs)));
 const totalCount = matched.length;

 // 4. Lager 2-pipes
 let count = totalCount;
 let aggregate = null;
 let goal = null;
 let groups = null;
 let buckets = null;
 let view = null;
 let limit = null;

 for (const st of ast.pipes || []) {
  if (st.kind === 'sort') matched = sortMatchedItems(matched, st.field, st.direction);
  else if (st.kind === 'group' || st.kind === 'per') {
   const dim = st.kind === 'group' ? st.by : st.dimension;
   const map = new Map();
   for (const it of matched) {
    const k = bucketKeyForItem(it, dim);
    let arr = map.get(k);
    if (!arr) {
     arr = [];
     map.set(k, arr);
    }
    arr.push(it);
   }
   const entries = [...map.entries()].map(([key, list]) => ({key, count: list.length, items: list}));
   if (st.kind === 'group') groups = entries;
   else buckets = entries;
  } else if (st.kind === 'count') {
   if (st.mode === 'unique' && (st.field === 'deltagare' || st.field === 'participants')) {
    const uniq = new Set();
    for (const it of matched) {
     for (const p of it.participants || []) uniq.add(String(p));
    }
    count = uniq.size;
   } else if (st.mode === 'total' && (st.field === 'deltagare' || st.field === 'participants')) {
    count = matched.reduce((acc, it) => acc + (Array.isArray(it.participants) ? it.participants.length : Number(it.metrics?.deltagare) || 0), 0);
   } else {
    count = matched.length;
   }
  } else if (st.kind === 'aggregate') {
   aggregate = {op: st.op, field: st.field, value: computeAggregate(matched, st.op, st.field)};
   count = aggregate.value;
  } else if (st.kind === 'goal') {
   const current = aggregate ? aggregate.value : count;
   const pct = st.target > 0 ? Math.min(100, Math.round((current / st.target) * 1000) / 10) : 0;
   goal = {target: st.target, current, unit: st.unit || '', pct, met: current >= st.target};
  } else if (st.kind === 'limit') {
   limit = st.limit;
   matched = matched.slice(0, st.limit);
  } else if (st.kind === 'view') {
   view = st.view;
  }
 }

 const hasFilterCriteria = resolvedGroups.length > 0;
 return {
  ast,
  translated,
  items: matched,
  totalCount,
  count,
  aggregate,
  goal,
  groups,
  buckets,
  view,
  limit,
  redactedStubs: ctx.includeRedactedStubs && !hasFilterCriteria ? redactedStubs : [],
  elapsedMs: Math.round((performance.now() - t0) * 100) / 100
 };
}

/**
 * Genererar autocomplete-förslag enbart från behöriga poster (0 count-leak & 0 hemliga förslag).
 * @param {Record<string, any>[]} items
 * @param {string} [prefix]
 * @param {{ viewerPrincipalId?: string, graph?: any, directory?: any, labelRegistry?: any, audienceView?: boolean, limit?: number }} [ctx]
 */
export function suggestDslCompletions(items, prefix = '', ctx = {}) {
 const {accessible} = filterAccessibleItems(items, ctx);
 const needle = String(prefix ?? '')
  .trim()
  .toLowerCase();
 const seen = new Set();
 const suggestions = [];
 const push = (token, label, kind) => {
  if (seen.has(token)) return;
  if (needle && !token.toLowerCase().includes(needle) && !label.toLowerCase().includes(needle)) return;
  seen.add(token);
  suggestions.push({token, label, kind});
 };

 for (const it of accessible) {
  for (const tag of it.tags || []) push(`#${tag}`, `#${tag}`, 'tag');
  for (const col of it.collectionIds || []) push(`samling:${col}`, `Samling: ${col}`, 'collection');
  for (const p of it.participants || []) push(`@${p}`, `@${p}`, 'participant');
  if (it.itemType) push(`typ:${it.itemType}`, `Typ: ${it.itemType}`, 'type');
  if (it.status) push(`status:${it.status}`, `Status: ${it.status}`, 'status');
 }
 return suggestions.slice(0, ctx.limit || 25);
}
