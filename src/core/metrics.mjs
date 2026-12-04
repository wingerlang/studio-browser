// Statistik- och ekonomimotor (`StatsLens`) för Concept Core v2:
// Förenar arbetsflödespuls (mötestid vs fokustid, action-velocity, blockedBy-flaskhalsar, sessionsaktivitet)
// och ekonomiska KPI:er (Ark + `declassifiedAggregate`) under strikt per-principal-projektion.
// Ren ESM utan externa beroenden.

import {projectArkSheetForPrincipal} from '../ark/deps.mjs';
import {projectCalendarForPrincipal} from '../source/connectors/calendarConnector.mjs';
import {computeActionStats, listActionsForPrincipal} from './actions.mjs';
import {getDescendants, getNode} from './node.mjs';
import {evaluateAccess, expandPrincipalIds} from './security.mjs';

function toMs(val) {
 if (typeof val === 'number' && Number.isFinite(val)) return val;
 if (typeof val === 'string' && val.trim()) {
  const parsed = Date.parse(val);
  if (Number.isFinite(parsed)) return parsed;
 }
 return NaN;
}

function countWeekdays(fromMs, toMsLimit) {
 if (!Number.isFinite(fromMs) || !Number.isFinite(toMsLimit) || toMsLimit <= fromMs) return 1;
 const cur = new Date(fromMs);
 cur.setUTCHours(0, 0, 0, 0);
 const end = new Date(toMsLimit);
 end.setUTCHours(0, 0, 0, 0);
 let days = 0;
 while (cur.getTime() <= end.getTime() && days < 3660) {
  const dow = cur.getUTCDay();
  if (dow !== 0 && dow !== 6) days += 1;
  cur.setUTCDate(cur.getUTCDate() + 1);
 }
 return Math.max(1, days);
}

/**
 * Beräknar mötestid vs fokustid utifrån behörighetsprojicerad lokal kalendercache.
 * Slår ihop överlappande möten så dubbelbokningar inte dubbelräknas.
 */
export function computeCalendarFocusMetrics(
 cache,
 viewerPrincipalId,
 {from = undefined, to = undefined, workdayHours = 8, isSharedOfficeCalendar = false, sharedAllowedPrincipalIds = [], now = Date.now()} = {}
) {
 const proj = projectCalendarForPrincipal(cache, viewerPrincipalId, {
  from,
  to,
  isSharedOfficeCalendar,
  sharedAllowedPrincipalIds,
  now
 });
 if (proj.blocked) {
  return {blocked: true, meetingMinutes: 0, focusMinutes: 0, meetingCount: 0, meetingSharePct: 0};
 }

 const fromMs = toMs(from);
 const toWindowMs = toMs(to);
 const intervals = [];
 for (const ev of proj.events) {
  const s = Math.max(toMs(ev.startsAt), Number.isFinite(fromMs) ? fromMs : -Infinity);
  const e = Math.min(toMs(ev.endsAt), Number.isFinite(toWindowMs) ? toWindowMs : Infinity);
  if (Number.isFinite(s) && Number.isFinite(e) && e > s) {
   intervals.push([s, e]);
  }
 }
 intervals.sort((a, b) => a[0] - b[0]);

 const merged = [];
 for (const iv of intervals) {
  const last = merged[merged.length - 1];
  if (!last || iv[0] > last[1]) merged.push([iv[0], iv[1]]);
  else last[1] = Math.max(last[1], iv[1]);
 }

 let meetingMinutes = 0;
 for (const [s, e] of merged) {
  meetingMinutes += Math.round((e - s) / 60_000);
 }

 const capacityMinutes = countWeekdays(fromMs, toWindowMs) * workdayHours * 60;
 const focusMinutes = Math.max(0, capacityMinutes - meetingMinutes);
 const meetingSharePct = capacityMinutes > 0 ? Math.min(100, Math.round((meetingMinutes / capacityMinutes) * 1000) / 10) : 0;

 return {
  blocked: false,
  meetingCount: proj.visibleCount,
  meetingMinutes,
  focusMinutes,
  capacityMinutes,
  meetingSharePct
 };
}

/**
 * Beräknar action-velocity, flaskhalsar och skopad arbetsbelastning under strikt nodbehörighet.
 */
export function computeWorkflowActionMetrics(
 actionStore,
 graph,
 viewerPrincipalId,
 {scopeNodeId = null, directory = null, labelRegistry = null, from = null, to = null, now = Date.now()} = {}
) {
 const stats = computeActionStats(actionStore, graph, viewerPrincipalId, {directory, labelRegistry, now});
 const visible = listActionsForPrincipal(actionStore, graph, viewerPrincipalId, {directory, labelRegistry, includeDone: true, now});

 let allowedScopeIds = null;
 if (scopeNodeId && graph) {
  const root = getNode(graph, scopeNodeId);
  allowedScopeIds = new Set(root ? [root.id, ...getDescendants(graph, root.id).map(n => n.id)] : []);
 }
 const fromMs = from ? toMs(from) : -Infinity;
 const toWindowMs = to ? toMs(to) : Infinity;

 const scoped = visible.filter(a => {
  if (allowedScopeIds && !allowedScopeIds.has(a.sourceNodeId)) return false;
  const createdMs = toMs(a.createdAt);
  if (Number.isFinite(fromMs) && Number.isFinite(createdMs) && createdMs < fromMs) return false;
  if (Number.isFinite(toWindowMs) && Number.isFinite(createdMs) && createdMs > toWindowMs) return false;
  return true;
 });

 return {
  ...stats,
  scopedTotal: scoped.length,
  scopedOpenCount: scoped.filter(a => a.status !== 'done').length,
  scopedActionableCount: scoped.filter(a => a.status !== 'done' && a.isActionable).length,
  scopedBlockedCount: scoped.filter(a => a.status !== 'done' && !a.isActionable).length,
  scopedDoneCount: scoped.filter(a => a.status === 'done').length
 };
}

/**
 * Summerar live-sessioner som `viewerPrincipalId` har läsbehörighet till inom valfri `scopeNodeId`.
 */
export function computeSessionActivityMetrics(sessions, graph, viewerPrincipalId, {scopeNodeId = null, directory = null, labelRegistry = null} = {}) {
 if (!sessions) return {sessionCount: 0, openCount: 0, participantTotal: 0};
 const list = sessions instanceof Map ? [...sessions.values()] : Array.isArray(sessions) ? sessions : [];

 let allowedScopeIds = null;
 if (scopeNodeId && graph) {
  const root = getNode(graph, scopeNodeId);
  allowedScopeIds = new Set(root ? [root.id, ...getDescendants(graph, root.id).map(n => n.id)] : []);
 }

 let sessionCount = 0;
 let openCount = 0;
 let participantTotal = 0;
 const expanded = expandPrincipalIds(directory, viewerPrincipalId);

 for (const sess of list) {
  if (!sess) continue;
  if (allowedScopeIds && (!sess.contextNodeId || !allowedScopeIds.has(sess.contextNodeId))) continue;
  if (sess.contextNodeId && graph) {
   const acc = evaluateAccess(graph, sess.contextNodeId, viewerPrincipalId, 'READ', {directory, labelRegistry});
   if (!acc.allowed) continue;
  } else {
   const isSessionPrincipal =
    (sess.hostPrincipalId && expanded.has(sess.hostPrincipalId)) ||
    (sess.audiencePrincipalId && expanded.has(sess.audiencePrincipalId)) ||
    (sess.participants instanceof Map && [...sess.participants.values()].some(p => p?.principalId && expanded.has(p.principalId))) ||
    (Array.isArray(sess.participants) && sess.participants.some(p => p?.principalId && expanded.has(p.principalId)));
   const hasStageAccess =
    Boolean(graph) &&
    ((sess.active?.nodeId && evaluateAccess(graph, sess.active.nodeId, viewerPrincipalId, 'READ', {directory, labelRegistry}).allowed) ||
     (Array.isArray(sess.stageNodeIds) &&
      sess.stageNodeIds.some(sid => evaluateAccess(graph, sid, viewerPrincipalId, 'READ', {directory, labelRegistry}).allowed)));
   if (!isSessionPrincipal && !hasStageAccess) continue;
  }
  sessionCount += 1;
  if (sess.status === 'open') openCount += 1;
  participantTotal += sess.participants instanceof Map ? sess.participants.size : Array.isArray(sess.participants) ? sess.participants.length : 0;
 }

 return {sessionCount, openCount, participantTotal};
}

/**
 * Aggregerar ekonomi-/KPI-värden från `ark`-facets med `projectArkSheetForPrincipal`,
 * formel-taint-spårning och strikt `declassifiedAggregate`-spärr (0 bytes läcka för obehöriga).
 */
export function computeFinanceMetrics(
 graph,
 viewerPrincipalId,
 {scopeNodeId = null, directory = null, labelRegistry = null, partitionStore = null, requireDeclassifiedAggregate = true} = {}
) {
 const ctx = {directory, labelRegistry};
 const root = scopeNodeId ? getNode(graph, scopeNodeId) : null;
 const candidates = scopeNodeId ? (root ? [root, ...getDescendants(graph, root.id)] : []) : [...graph.nodes.values()];

 const items = [];
 let redactedCount = 0;
 let visibleNumericSum = 0;

 for (const node of candidates) {
  if (node.archived || node.appType !== 'ark') continue;
  const nodeRead = evaluateAccess(graph, node.id, viewerPrincipalId, 'READ', ctx);
  if (!nodeRead.allowed) continue;

  const doc = node.payload ?? (partitionStore && node.payloadRef ? partitionStore.get(node.payloadRef) : null);
  if (!doc?.sheets || typeof doc.sheets !== 'object') continue;

  const canDeclassifyNode = evaluateAccess(graph, node.id, viewerPrincipalId, 'DECLASSIFY', ctx).allowed;

  for (const [sheetId, sheet] of Object.entries(doc.sheets)) {
   const cellSecurity = sheet?.cellSecurity || {};
   const declassifiedKeys = new Set(sheet?.declassifiedKeys || []);
   const projected = projectArkSheetForPrincipal(doc, sheetId, viewerPrincipalId, cellSecurity, {
    directory,
    labelRegistry,
    declassifiedKeys,
    sheetAccessAllowed: true
   });

   for (const [cellKey, rawCell] of Object.entries(sheet?.cells || {})) {
    const isKpiOrAggregate = Boolean(rawCell?.kpi || declassifiedKeys.has(cellKey) || cellSecurity[cellKey]);
    if (!isKpiOrAggregate) continue;

    const projCell = projected.cells[cellKey];
    if (!projCell) {
     // `invisible`: 0 bytes, räknas inte ens med i redactedCount eller items
     continue;
    }

    if (projCell.redacted) {
     redactedCount += 1;
     items.push({
      nodeId: node.id,
      sheetId,
      key: cellKey,
      label: null,
      value: null,
      redacted: true,
      declassified: false
     });
     continue;
    }

    const isTainted = Array.isArray(projCell.taintedByKeys) && projCell.taintedByKeys.length > 0;
    if (isTainted && requireDeclassifiedAggregate && !projCell.declassified && !canDeclassifyNode) {
     redactedCount += 1;
     items.push({
      nodeId: node.id,
      sheetId,
      key: cellKey,
      label: null,
      value: null,
      redacted: true,
      declassified: false
     });
     continue;
    }

    const val = projCell.numeric ?? projCell.value ?? null;
    if (typeof val === 'number' && Number.isFinite(val)) visibleNumericSum += val;
    items.push({
     nodeId: node.id,
     sheetId,
     key: cellKey,
     label: rawCell?.kpiLabel || sheet?.name || cellKey,
     value: val,
     redacted: false,
     declassified: Boolean(projCell.declassified)
    });
   }
  }
 }

 return {
  items,
  visibleCount: items.filter(i => !i.redacted).length,
  redactedCount,
  visibleNumericSum
 };
}

/**
 * Kör en enhetlig `MetricQuery` över kalender, actions, sessioner och ekonomi för `viewerPrincipalId`.
 */
export function evaluateMetricQuery(
 query,
 {
  graph = null,
  actionStore = null,
  sessions = null,
  calendarCache = null,
  viewerPrincipalId = '',
  directory = null,
  labelRegistry = null,
  partitionStore = null,
  isSharedOfficeCalendar = false,
  sharedAllowedPrincipalIds = [],
  now = Date.now()
 } = {}
) {
 const sources = new Set(Array.isArray(query?.sources) ? query.sources : ['actions']);
 const from = query?.range?.from ?? null;
 const to = query?.range?.to ?? null;
 const scopeNodeId = query?.scopeNodeId ?? null;

 return {
  id: String(query?.id ?? 'metric_query'),
  range: {from, to},
  calendar: sources.has('calendar')
   ? computeCalendarFocusMetrics(calendarCache, viewerPrincipalId, {
      from,
      to,
      isSharedOfficeCalendar,
      sharedAllowedPrincipalIds,
      now
     })
   : null,
  actions:
   sources.has('actions') && actionStore && graph
    ? computeWorkflowActionMetrics(actionStore, graph, viewerPrincipalId, {scopeNodeId, directory, labelRegistry, from, to, now})
    : null,
  sessions:
   sources.has('sessions') && sessions ? computeSessionActivityMetrics(sessions, graph, viewerPrincipalId, {scopeNodeId, directory, labelRegistry}) : null,
  finance:
   (sources.has('ark') || sources.has('external')) && graph
    ? computeFinanceMetrics(graph, viewerPrincipalId, {
       scopeNodeId,
       directory,
       labelRegistry,
       partitionStore,
       requireDeclassifiedAggregate: query?.requireDeclassifiedAggregate !== false
      })
    : null
 };
}

/**
 * Bygger ett normaliserat `StatsCard`-objekt som garanterar `value: null` när `redacted` är true.
 */
export function buildStatsCard({id, title, query, value = null, unit = '', redacted = false, trendDelta = null, breakdown = null}) {
 return {
  id: String(id || 'stats_card'),
  title: String(title || 'Statistik'),
  query: query || null,
  value: redacted ? null : value,
  ...(unit ? {unit: String(unit)} : {}),
  redacted: Boolean(redacted),
  ...(trendDelta !== null && !redacted ? {trendDelta} : {}),
  ...(breakdown !== null && !redacted ? {breakdown} : {})
 };
}
