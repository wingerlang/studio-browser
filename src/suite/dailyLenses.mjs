// Daily Driver-linser (Concept Core 3D):
// Enhetliga, lätta linser ovanpå Concept Core-grafen för Kalender/Möte (dag/vecka),
// Ekonomi (`Ark` + `declassifiedAggregate`) och Statistik (`StatsLens`), med 1-klicks Pin & RefNode-inbäddning.

import {buildStatsCard, computeCalendarFocusMetrics, computeFinanceMetrics, evaluateMetricQuery} from '../core/metrics.mjs';
import {addNode, findNodeByExternalBinding, getNode} from '../core/node.mjs';
import {evaluateAccess} from '../core/security.mjs';
import {projectCalendarForPrincipal} from '../source/connectors/calendarConnector.mjs';
import {escHtml} from './tokens.mjs';

function computeDateWindow(viewMode, anchorDate, now) {
 const baseMs = anchorDate ? Date.parse(String(anchorDate)) : typeof now === 'string' ? Date.parse(now) : Number(now) || Date.now();
 const base = new Date(Number.isFinite(baseMs) ? baseMs : Date.now());

 if (viewMode === 'day') {
  const iso = base.toISOString().slice(0, 10);
  return {
   viewMode: 'day',
   from: `${iso}T00:00:00Z`,
   to: `${iso}T23:59:59.999Z`
  };
 }

 // Vecka: måndag -> söndag kring anchorDate
 const d = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), base.getUTCDate()));
 const dayOfWeek = d.getUTCDay(); // 0=sön .. 6=lör
 const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
 d.setUTCDate(d.getUTCDate() + diffToMonday);
 const startIso = d.toISOString().slice(0, 10);
 const end = new Date(d.getTime());
 end.setUTCDate(end.getUTCDate() + 6);
 const endIso = end.toISOString().slice(0, 10);

 return {
  viewMode: 'week',
  from: `${startIso}T00:00:00Z`,
  to: `${endIso}T23:59:59.999Z`
 };
}

/**
 * Bygger Kalender/Möte-lins (dag eller vecka) mot lokal Outlook-delta-cache (<20 ms)
 * med strikt privatskydd och 1-klicks-koppling till bundet Koncept & Live-session.
 * @param {{
 *  calendarCache?: any,
 *  graph?: any,
 *  viewerPrincipalId?: string,
 *  viewMode?: string,
 *  anchorDate?: string | null,
 *  isSharedOfficeCalendar?: boolean,
 *  sharedAllowedPrincipalIds?: string[],
 *  directory?: any,
 *  labelRegistry?: any,
 *  now?: number
 * }} [opts]
 */
export function buildCalendarLensModel({
 calendarCache = null,
 graph = null,
 viewerPrincipalId = '',
 viewMode = 'week',
 anchorDate = null,
 isSharedOfficeCalendar = false,
 sharedAllowedPrincipalIds = [],
 directory = null,
 labelRegistry = null,
 now = Date.now()
} = {}) {
 const mode = viewMode === 'day' ? 'day' : 'week';
 const window = computeDateWindow(mode, anchorDate, now);

 if (!calendarCache) {
  return {
   viewMode: mode,
   from: window.from,
   to: window.to,
   blocked: false,
   days: [],
   visibleCount: 0,
   focusMetrics: {blocked: false, meetingMinutes: 0, focusMinutes: 0, meetingCount: 0, meetingSharePct: 0}
  };
 }

 const proj = projectCalendarForPrincipal(calendarCache, viewerPrincipalId, {
  from: window.from,
  to: window.to,
  isSharedOfficeCalendar,
  sharedAllowedPrincipalIds,
  now
 });

 if (proj.blocked) {
  return {
   viewMode: mode,
   from: window.from,
   to: window.to,
   blocked: true,
   days: [],
   visibleCount: 0,
   focusMetrics: {blocked: true, meetingMinutes: 0, focusMinutes: 0, meetingCount: 0, meetingSharePct: 0}
  };
 }

 /** @type {Map<string, any[]>} */
 const byDay = new Map();
 for (const ev of proj.events) {
  const dayIso = String(ev.startsAt || '').slice(0, 10);
  const bound = graph ? findNodeByExternalBinding(graph, {provider: 'outlook_calendar', iCalUId: ev.iCalUId}) : null;
  const boundAllowed =
   bound && !bound.archived && evaluateAccess(graph, bound.id, viewerPrincipalId, 'READ', {directory, labelRegistry}).allowed ? bound : null;
  const enriched = {
   ...ev,
   dayIso,
   boundConceptId: boundAllowed?.id ?? null,
   boundConceptTitle: boundAllowed?.title ?? null,
   actionLabel: boundAllowed ? 'Öppna möte i Concept' : 'Förbered möte i Concept',
   canStartLiveSession: Boolean(boundAllowed)
  };
  const bucket = byDay.get(dayIso) || [];
  bucket.push(enriched);
  byDay.set(dayIso, bucket);
 }

 const days = [...byDay.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([dayIso, events]) => ({dayIso, events}));

 const focusMetrics = computeCalendarFocusMetrics(calendarCache, viewerPrincipalId, {
  from: window.from,
  to: window.to,
  isSharedOfficeCalendar,
  sharedAllowedPrincipalIds,
  now
 });

 return {
  viewMode: mode,
  from: window.from,
  to: window.to,
  blocked: false,
  days,
  visibleCount: proj.visibleCount,
  stale: proj.stale,
  focusMetrics
 };
}

/**
 * Renderar XSS-säker HTML för Kalender/Möte-linsen.
 */
export function renderCalendarLensMarkup(model) {
 if (model.blocked) {
  return '<section class="dl-lens dl-cal" data-blocked="true"><p class="sv-muted">Kalenderdata är privat.</p></section>';
 }
 const daysHtml = model.days.length
  ? model.days
     .map(
      d =>
       `<div class="dl-day-group" data-day="${escHtml(d.dayIso)}"><h4>${escHtml(d.dayIso)}</h4>${d.events
        .map(
         ev =>
          `<div class="sv-outlook-item" data-ical-uid="${escHtml(ev.iCalUId)}"><span>${escHtml(ev.startsAt.slice(11, 16))}–${escHtml(ev.endsAt.slice(11, 16))} · <strong>${escHtml(ev.subject)}</strong></span><div class="dl-row-actions"><button type="button" class="cs-btn" data-lens-action="prepare-meeting" data-ical-uid="${escHtml(ev.iCalUId)}" data-concept-id="${escHtml(ev.boundConceptId || '')}">${escHtml(ev.actionLabel)}</button>${ev.canStartLiveSession ? `<button type="button" class="cs-btn" data-lens-action="start-live-session" data-concept-id="${escHtml(ev.boundConceptId)}">Starta Live-session</button>` : ''}</div></div>`
        )
        .join('')}</div>`
     )
     .join('')
  : '<p class="sv-muted">Inga möten i valt intervall.</p>';

 return `<section class="dl-lens dl-cal" data-view-mode="${escHtml(model.viewMode)}" data-blocked="false">
 <header class="dl-head"><h3>Kalender &amp; Möten (${model.viewMode === 'day' ? 'Dag' : 'Vecka'})</h3><span class="sv-muted">Mötestid: ${model.focusMetrics.meetingMinutes} min · Fokustid: ${model.focusMetrics.focusMinutes} min</span></header>
 ${daysHtml}
</section>`;
}

/**
 * Bygger Ekonomi-lins ovanpå `Ark` och `computeFinanceMetrics` under strikt `declassifiedAggregate`-spärr.
 * @param {{ graph?: any, viewerPrincipalId?: string, scopeNodeId?: string | null, directory?: any, labelRegistry?: any, partitionStore?: any, requireDeclassifiedAggregate?: boolean }} [opts]
 */
export function buildEconomyLensModel({
 graph = null,
 viewerPrincipalId = '',
 scopeNodeId = null,
 directory = null,
 labelRegistry = null,
 partitionStore = null,
 requireDeclassifiedAggregate = true
} = {}) {
 const raw = computeFinanceMetrics(graph, viewerPrincipalId, {
  scopeNodeId,
  directory,
  labelRegistry,
  partitionStore,
  requireDeclassifiedAggregate
 });

 const rows = raw.items.map(it => {
  const sheetDeclass = getNode(graph, it.nodeId)?.payload?.sheets?.[it.sheetId]?.declassifiedKeys;
  const isDeclassified = Boolean(it.declassified || (Array.isArray(sheetDeclass) && sheetDeclass.includes(it.key)));
  return {
   ...it,
   declassified: !it.redacted && isDeclassified,
   statusLabel: it.redacted ? '🔒 Skyddad rad' : isDeclassified ? 'Godkänt aggregat' : 'Öppen KPI',
   displayValue: it.redacted || it.value === null || it.value === undefined ? '🔒 Skyddad rad' : String(it.value)
  };
 });

 return {
  rows,
  visibleCount: raw.visibleCount,
  redactedCount: raw.redactedCount,
  visibleNumericSum: raw.visibleNumericSum
 };
}

/**
 * Renderar XSS-säker HTML för Ekonomi-linsen.
 */
export function renderEconomyLensMarkup(model) {
 const rowsHtml = model.rows.length
  ? model.rows
     .map(
      r =>
       `<div class="dl-econ-row" data-redacted="${r.redacted ? 'true' : 'false'}" data-declassified="${r.declassified ? 'true' : 'false'}"><span>${escHtml(r.redacted ? 'Skyddat nyckeltal' : r.label || r.key)}</span><span class="cs-badge">${escHtml(r.statusLabel)}</span><strong>${escHtml(r.displayValue)}</strong></div>`
     )
     .join('')
  : '<p class="sv-muted">Inga ekonomiposter tillgängliga för din behörighet.</p>';

 return `<section class="dl-lens dl-economy">
 <header class="dl-head"><h3>Ekonomi &amp; Budget</h3><span class="sv-muted">Synlig summa: ${model.visibleNumericSum} · Maskerade: ${model.redactedCount}</span></header>
 <div class="dl-econ-list">${rowsHtml}</div>
</section>`;
}

/**
 * Bygger Statistik-lins (`StatsLens`) med enhetliga `StatsCard`-objekt som kan pinnas & bäddas in.
 * @param {{ query?: any, graph?: any, actionStore?: any, sessions?: any, calendarCache?: any, viewerPrincipalId?: string, directory?: any, labelRegistry?: any, partitionStore?: any, isSharedOfficeCalendar?: boolean, sharedAllowedPrincipalIds?: string[], now?: number }} [opts]
 */
export function buildStatsLensModel({
 query = null,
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
} = {}) {
 const effectiveQuery = query || {
  id: 'stats_overview',
  sources: ['calendar', 'actions', 'sessions', 'ark'],
  range: computeDateWindow('week', null, now),
  requireDeclassifiedAggregate: true
 };

 const res = evaluateMetricQuery(effectiveQuery, {
  graph,
  actionStore,
  sessions,
  calendarCache,
  viewerPrincipalId,
  directory,
  labelRegistry,
  partitionStore,
  isSharedOfficeCalendar,
  sharedAllowedPrincipalIds,
  now
 });

 const cards = [];
 if (res.calendar) {
  cards.push(
   buildStatsCard({
    id: 'stat_meeting_min',
    title: 'Mötestid',
    query: effectiveQuery,
    value: res.calendar.blocked ? null : res.calendar.meetingMinutes,
    unit: 'min',
    redacted: Boolean(res.calendar.blocked)
   }),
   buildStatsCard({
    id: 'stat_focus_min',
    title: 'Fokustid',
    query: effectiveQuery,
    value: res.calendar.blocked ? null : res.calendar.focusMinutes,
    unit: 'min',
    redacted: Boolean(res.calendar.blocked)
   })
  );
 }
 if (res.actions) {
  cards.push(
   buildStatsCard({id: 'stat_actions_open', title: 'Att göra', query: effectiveQuery, value: res.actions.scopedOpenCount}),
   buildStatsCard({id: 'stat_actions_blocked', title: 'Blockerade (Väntar)', query: effectiveQuery, value: res.actions.scopedBlockedCount}),
   buildStatsCard({id: 'stat_actions_done', title: 'Avklarade actions', query: effectiveQuery, value: res.actions.scopedDoneCount})
  );
 }
 if (res.sessions) {
  cards.push(buildStatsCard({id: 'stat_sessions_open', title: 'Aktiva Live-sessioner', query: effectiveQuery, value: res.sessions.openCount}));
 }
 if (res.finance) {
  const allHidden = res.finance.visibleCount === 0 && res.finance.redactedCount > 0;
  cards.push(
   buildStatsCard({
    id: 'stat_finance_sum',
    title: 'Godkänd budgetsumma',
    query: effectiveQuery,
    value: allHidden ? null : res.finance.visibleNumericSum,
    unit: 'SEK',
    redacted: allHidden
   })
  );
 }

 return {
  queryId: effectiveQuery.id,
  range: effectiveQuery.range,
  raw: res,
  cards
 };
}

/**
 * Renderar XSS-säker HTML för Statistik-linsen med Pin & RefNode-knappar.
 */
export function renderStatsLensMarkup(model) {
 const cardsHtml = (model.cards || [])
  .map(
   c =>
    `<div class="sv-stat-card" data-card-id="${escHtml(c.id)}" data-redacted="${c.redacted ? 'true' : 'false'}"><div class="sv-stat-title">${escHtml(c.title)}</div><div class="sv-stat-val">${escHtml(c.redacted || c.value === null ? '🔒 Skyddad' : `${c.value}${c.unit ? ` ${c.unit}` : ''}`)}</div><div class="dl-row-actions"><button type="button" class="cs-btn" data-lens-action="pin-card" data-card-id="${escHtml(c.id)}">Pinna</button><button type="button" class="cs-btn" data-lens-action="embed-card" data-card-id="${escHtml(c.id)}">Bädda in</button></div></div>`
  )
  .join('');

 return `<section class="dl-lens dl-stats">
 <header class="dl-head"><h3>Statistik &amp; Puls</h3></header>
 <div class="sv-stats-grid">${cardsHtml}</div>
</section>`;
}

/**
 * Pinnar ett statistik- eller ekonomikort på Startvyn som en `kind: 'atom'`-nod (`pinned: true`).
 */
export function pinLensCardToStartView(
 graph,
 {id = undefined, title, cardKind = 'stats', metricQuery = null, security = undefined, parentId = null},
 {actorId = 'system', now = Date.now()} = {}
) {
 return addNode(
  graph,
  {
   id,
   kind: 'atom',
   appType: cardKind,
   parentId,
   pinned: true,
   title: String(title || 'Mätkort'),
   properties: {cardKind, metricQuery},
   ...(security ? {security} : {})
  },
  {actorId, now}
 );
}

/**
 * Bäddar in ett pinnat statistik-/ekonomikort som live `RefNode` inne i ett Deck eller Board
 * så att samma granulära ReBAC-behörighet gäller vid presentation och visning.
 */
export function embedLensCardAsRefNode(graph, {targetFacetId, cardNodeId, title = '', actorId = 'system', now = Date.now()}) {
 if (!getNode(graph, targetFacetId)) {
  throw new Error(`Mål-facet "${targetFacetId}" finns inte.`);
 }
 const card = getNode(graph, cardNodeId);
 if (!card) {
  throw new Error(`Kortnod "${cardNodeId}" finns inte.`);
 }
 return addNode(
  graph,
  {
   kind: 'ref',
   appType: card.appType || 'stats',
   parentId: targetFacetId,
   title: String(title || card.title || 'Statistikkort'),
   ref: {targetNodeId: card.id, mode: 'live_embed'}
  },
  {actorId, now}
 );
}

export const CALENDAR_DENSITY_MODES = Object.freeze(['airy', 'compact']);
export const CALENDAR_DENSITY_STORAGE_KEY = 'c3.concept.calendarDensity';

/**
 * Normaliserar kalenderns densitetsläge (`'airy'` eller `'compact'`, default `'airy'`).
 * @param {unknown} raw
 * @returns {'airy' | 'compact'}
 */
export function normalizeCalendarDensity(raw) {
 return raw === 'compact' ? 'compact' : 'airy';
}

/**
 * Returnerar layout- och täthetstokens för Kalender & Möteslins på widescreen-skärmar (T-1936).
 * @param {unknown} density
 * @returns {{
 *  mode: 'airy' | 'compact',
 *  maxWidthPx: number,
 *  cellMinHeightPx: number,
 *  weekDayMinHeightPx: number,
 *  gridGapClass: string,
 *  cardPaddingClass: string,
 *  maxVisibleEventsPerDay: number,
 *  showDescriptions: boolean
 * }}
 */
export function computeCalendarDensityTokens(density = 'airy') {
 const mode = normalizeCalendarDensity(density);
 if (mode === 'compact') {
  return {
   mode: 'compact',
   maxWidthPx: 1680,
   cellMinHeightPx: 88,
   weekDayMinHeightPx: 112,
   gridGapClass: 'gap-2',
   cardPaddingClass: 'px-2.5 py-2',
   maxVisibleEventsPerDay: 5,
   showDescriptions: false
  };
 }
 return {
  mode: 'airy',
  maxWidthPx: 1680,
  cellMinHeightPx: 122,
  weekDayMinHeightPx: 160,
  gridGapClass: 'gap-3',
  cardPaddingClass: 'px-3.5 py-3',
  maxVisibleEventsPerDay: 4,
  showDescriptions: true
 };
}
