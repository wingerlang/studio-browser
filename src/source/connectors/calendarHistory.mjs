// Historisk och framtida kalenderindexering med C3-regler, deduplicering & tombstones (< 500 rader).
// Europe/Stockholm med måndag som veckostart och strikt Zero-Leak för `@privat`.
// Ren ESM utan Node-beroenden så både server och webbläsare kan importera samma logik.

import {parseTimeToken} from '../../core/dslGrammar.mjs';
import {getStockholmDateParts, resolveStockholmTimeWindow, stockholmLocalToUtcMs} from '../../core/queryDsl.mjs';

const RESPONSE_MAP = Object.freeze({
 organizer: 'organizer',
 accepted: 'accepted',
 tentativelyaccepted: 'tentative',
 tentative: 'tentative',
 declined: 'declined',
 none: 'none',
 notresponded: 'none'
});

/** @param {number | string} [input] */
export function toCalIso(input = Date.now()) {
 if (typeof input === 'string' && input.trim()) {
  const ms = Date.parse(input);
  if (Number.isFinite(ms)) return new Date(ms).toISOString();
 }
 const ms = Number.isFinite(Number(input)) ? Number(input) : Date.now();
 return new Date(ms).toISOString();
}

/** @param {unknown} val */
export function toCalMs(val) {
 if (typeof val === 'number' && Number.isFinite(val)) return val;
 if (typeof val === 'string' && val.trim()) {
  const parsed = Date.parse(val);
  if (Number.isFinite(parsed)) return parsed;
 }
 return NaN;
}

/** @param {unknown} rawEmail @param {Array<Record<string, any>>} [entraPeople] */
export function mapEmailToPrincipal(rawEmail, entraPeople = []) {
 const email = String(rawEmail || '')
  .trim()
  .toLowerCase();
 if (!email) return '';
 const hit = entraPeople.find(p => String(p?.email || p?.mail || '').toLowerCase() === email);
 if (hit?.principalId) return String(hit.principalId).trim();
 if (hit?.id) return hit.id.includes(':') ? hit.id : `u:${hit.id}`;
 return `email:${email}`;
}

/** Bygger stabil dedupliceringsnyckel `(sourceKind, externalId || iCalUId)`. */
export function buildCalendarDedupeKey({sourceKind = 'outlook_calendar', externalId = '', iCalUId = ''} = {}) {
 const src = String(sourceKind || 'outlook_calendar')
  .trim()
  .toLowerCase();
 const keyId = String(externalId || iCalUId || '').trim();
 return keyId ? `${src}::${keyId}` : '';
}

function normalizeResponseCode(raw) {
 const s = String(raw?.response ?? raw ?? 'none')
  .trim()
  .toLowerCase();
 return RESPONSE_MAP[s] || 'none';
}

function normalizeAttendees(raw, entraPeople = []) {
 const attendeeSet = new Set(Array.isArray(raw.attendeePrincipalIds) ? raw.attendeePrincipalIds.filter(Boolean) : []);
 const attendees = [];
 const seen = new Set();

 for (const att of Array.isArray(raw.attendees) ? raw.attendees : []) {
  if (!att) continue;
  const isStr = typeof att === 'string';
  const email = String(isStr ? (att.includes('@') ? att : '') : att.emailAddress?.address || att.email || att.mail || '')
   .trim()
   .toLowerCase();
  const rawPid = isStr ? (att.includes(':') ? att : '') : String(att.principalId || '').trim();
  const pid = rawPid || mapEmailToPrincipal(email, entraPeople);
  const name = isStr ? (att.includes('@') ? '' : att.trim()) : String(att.emailAddress?.name || att.displayName || att.name || '').trim();
  const responseStatus = isStr ? 'none' : normalizeResponseCode(att.responseStatus ?? att.rsvpStatus ?? att.status);
  const type = isStr ? 'required' : String(att.type || 'required').toLowerCase();
  if (pid) attendeeSet.add(pid);
  const dedupe = pid || email || name.toLowerCase();
  if (!dedupe || seen.has(dedupe)) continue;
  seen.add(dedupe);
  attendees.push({
   principalId: pid,
   email,
   name,
   responseStatus,
   type
  });
 }

 return {attendees, attendeePrincipalIds: [...attendeeSet]};
}

/**
 * Normaliserar ett Graph- eller kalenderevent med full attendee-status, `sourceKind` och C3-koppling.
 * @param {Record<string, any>} raw
 * @param {{ ownerPrincipalId?: string, entraPeople?: Array<Record<string, any>>, sourceKind?: string, isOfficeCalendar?: boolean, boundConceptId?: string | null, now?: number | string }} [opts]
 */
export function normalizeCalendarEventRecord(
 raw,
 {ownerPrincipalId = '', entraPeople = [], sourceKind = 'outlook_calendar', isOfficeCalendar = false, boundConceptId = null, now = Date.now()} = {}
) {
 if (!raw || typeof raw !== 'object') return null;
 const externalId = String(raw.id ?? raw.externalId ?? raw.iCalUId ?? '').trim();
 if (!externalId) return null;

 const resolvedOffice = Boolean(raw.isOfficeCalendar || isOfficeCalendar || raw.sourceKind === 'office_calendar' || sourceKind === 'office_calendar');
 const resolvedSourceKind = String(raw.sourceKind || (resolvedOffice ? 'office_calendar' : sourceKind) || 'outlook_calendar').trim();
 const iCalUId = raw.iCalUId ? String(raw.iCalUId).trim() : externalId;
 const dedupeKey = buildCalendarDedupeKey({sourceKind: resolvedSourceKind, externalId, iCalUId});

 if (raw['@removed'] || raw.isCancelled === true || raw.removed === true) {
  return {
   externalId,
   iCalUId: raw.iCalUId ? String(raw.iCalUId).trim() : null,
   sourceKind: resolvedSourceKind,
   dedupeKey,
   removed: true
  };
 }

 const startsAtRaw = raw.startsAt ?? raw.start?.dateTime ?? raw.start ?? toCalIso(now);
 const endsAtRaw = raw.endsAt ?? raw.end?.dateTime ?? raw.end ?? startsAtRaw;
 const startsAt = toCalIso(startsAtRaw);
 const endsAt = toCalIso(endsAtRaw);
 const sensitivity = String(raw.sensitivity || '').toLowerCase();
 const isPrivateInCalendar = Boolean(raw.isPrivateInCalendar || sensitivity === 'private' || sensitivity === 'confidential' || sensitivity === 'personal');

 const orgEmail = String(raw.organizer?.emailAddress?.address || raw.organizerEmail || '')
  .trim()
  .toLowerCase();
 const orgName = String(raw.organizer?.emailAddress?.name || raw.organizerName || '').trim();
 const organizerPrincipalId = raw.organizerPrincipalId || mapEmailToPrincipal(orgEmail, entraPeople) || ownerPrincipalId || '';
 const {attendees, attendeePrincipalIds} = normalizeAttendees(raw, entraPeople);

 const responseStatus = normalizeResponseCode(raw.responseStatus);
 const location = typeof raw.location === 'string' ? raw.location : String(raw.location?.displayName ?? '').trim();
 const resolvedBound = String(raw.boundConceptId || boundConceptId || '').trim() || null;
 const categories = Array.isArray(raw.categories) ? raw.categories.map(c => String(c || '').trim()).filter(Boolean) : [];
 const recurring = Boolean(raw.recurring || raw.seriesMasterId || raw.recurrence || raw.type === 'occurrence' || raw.type === 'exception');

 return {
  externalId,
  iCalUId,
  sourceKind: resolvedSourceKind,
  dedupeKey,
  subject: String(raw.subject ?? raw.title ?? 'Möte').trim(),
  startsAt,
  endsAt,
  location,
  organizerPrincipalId,
  organizerEmail: orgEmail,
  organizerName: orgName,
  attendeePrincipalIds,
  attendees,
  responseStatus,
  isPrivateInCalendar,
  sensitivity: sensitivity || (isPrivateInCalendar ? 'private' : 'normal'),
  visibilityPartition: isPrivateInCalendar ? 'private' : raw.visibilityPartition === 'shared' ? 'shared' : 'office',
  isOfficeCalendar: resolvedOffice,
  boundConceptId: resolvedBound,
  categories,
  recurring,
  seriesMasterId: raw.seriesMasterId ? String(raw.seriesMasterId).trim() : null,
  removed: false
 };
}

/**
 * Löser historiska/framtida datumintervall (`2026`, `i-år`, `kvartal`, `Q1`–`Q4`, `2026-Q2`, `YYYY-MM..YYYY-MM`) i `Europe/Stockholm`.
 * @param {string | { from?: string | number | null, to?: string | number | null, fromMs?: number, toMs?: number } | null} [rangeInput]
 * @param {number | string} [now]
 */
export function resolveCalendarRange(rangeInput = 'i-år', now = Date.now()) {
 const nowMs = Number.isFinite(toCalMs(now)) ? toCalMs(now) : Date.now();
 if (rangeInput && typeof rangeInput === 'object') {
  const f = Number.isFinite(rangeInput.fromMs) ? Number(rangeInput.fromMs) : toCalMs(rangeInput.from);
  const t = Number.isFinite(rangeInput.toMs) ? Number(rangeInput.toMs) : toCalMs(rangeInput.to);
  const fromMs = Number.isFinite(f) ? f : stockholmLocalToUtcMs(getStockholmDateParts(nowMs).year, 1, 1, 0, 0, 0, 0);
  const toMs = Number.isFinite(t) ? t : stockholmLocalToUtcMs(getStockholmDateParts(nowMs).year, 12, 31, 23, 59, 59, 999);
  return {fromMs, toMs, fromIso: new Date(fromMs).toISOString(), toIso: new Date(toMs).toISOString(), label: 'Intervall', key: `${fromMs}..${toMs}`};
 }

 const text = String(rangeInput || 'i-år').trim();
 const yqMatch = text.match(/^(\d{4})[-\s]?[Qq]([1-4])$/) || text.match(/^[Qq]([1-4])[-\s]+(\d{4})$/);
 if (yqMatch) {
  const year = yqMatch[1].length === 4 ? Number(yqMatch[1]) : Number(yqMatch[2]);
  const quarter = yqMatch[1].length === 4 ? Number(yqMatch[2]) : Number(yqMatch[1]);
  const sm = (quarter - 1) * 3 + 1;
  const em = sm + 2;
  const lastDay = new Date(Date.UTC(year, em, 0)).getUTCDate();
  const fromMs = stockholmLocalToUtcMs(year, sm, 1, 0, 0, 0, 0);
  const toMs = stockholmLocalToUtcMs(year, em, lastDay, 23, 59, 59, 999);
  return {fromMs, toMs, fromIso: new Date(fromMs).toISOString(), toIso: new Date(toMs).toISOString(), label: `${year}-Q${quarter}`, key: `${year}-Q${quarter}`};
 }

 const tw = parseTimeToken(text) || {kind: 'current_year', raw: text, label: text};
 const win = resolveStockholmTimeWindow(tw, nowMs);
 const fromMs = win?.fromMs ?? nowMs;
 const toMs = win?.toMs ?? nowMs;
 return {fromMs, toMs, fromIso: new Date(fromMs).toISOString(), toIso: new Date(toMs).toISOString(), label: tw.label || text, key: text.toLowerCase()};
}

/**
 * C3-inklusionsregel: kontorskalender eller koncepthänknutna event (`boundConceptId`) tas med oavsett `< 4 attendees`-heuristik.
 * @param {Record<string, any>} ev
 * @param {{ isOfficeCalendar?: boolean, boundConceptIds?: Set<string> | Record<string, string> | null, minAttendees?: number, includeSmallPersonal?: boolean }} [opts]
 */
export function shouldIncludeCalendarEvent(ev, {isOfficeCalendar = false, boundConceptIds = null, minAttendees = 4, includeSmallPersonal = false} = {}) {
 if (!ev || ev.removed) return false;
 const isOffice = Boolean(isOfficeCalendar || ev.isOfficeCalendar || ev.sourceKind === 'office_calendar');
 const hasBoundLookup =
  boundConceptIds instanceof Set
   ? boundConceptIds.has(ev.iCalUId) || boundConceptIds.has(ev.externalId) || boundConceptIds.has(ev.dedupeKey)
   : Boolean(boundConceptIds && (boundConceptIds[ev.iCalUId] || boundConceptIds[ev.externalId]));
 const isBound = Boolean(ev.boundConceptId || hasBoundLookup);
 if (isOffice || isBound || includeSmallPersonal) return true;
 const attendeeCount = Math.max(
  Array.isArray(ev.attendees) ? ev.attendees.length : 0,
  Array.isArray(ev.attendeePrincipalIds) ? ev.attendeePrincipalIds.length : 0
 );
 return attendeeCount >= minAttendees;
}

function ensureHistoryCacheMaps(cache) {
 if (!cache.byDedupeKey) cache.byDedupeKey = new Map();
 if (!cache.tombstones) cache.tombstones = new Set();
 if (!Array.isArray(cache.indexedRanges)) cache.indexedRanges = [];
}

/**
 * Applicerar historiska/delta-kalenderevents med deduplicering per `(sourceKind, externalId || iCalUId)` & tombstone-rensning.
 * @param {any} cache
 * @param {Record<string, any> | Array<Record<string, any>>} payload
 * @param {{ entraPeople?: Array<Record<string, any>>, sourceKind?: string, isOfficeCalendar?: boolean, boundConceptByICalUId?: Map<string, string> | Record<string, string> | null, now?: number | string }} [opts]
 */
export function applyCalendarHistoryBatch(
 cache,
 payload,
 {entraPeople = [], sourceKind = 'outlook_calendar', isOfficeCalendar = false, boundConceptByICalUId = null, now = Date.now()} = {}
) {
 if (!cache || !payload || typeof payload !== 'object') {
  return {upserted: 0, deduplicated: 0, removed: 0, deltaLink: cache?.deltaLink ?? null, nextLink: null, totalCached: cache?.eventsById?.size ?? 0};
 }
 ensureHistoryCacheMaps(cache);

 const items = Array.isArray(payload) ? payload : Array.isArray(payload.value) ? payload.value : [];
 let upserted = 0;
 let deduplicated = 0;
 let removed = 0;

 const resolveBound = (iCalUId, extId) => {
  if (!boundConceptByICalUId) return null;
  if (boundConceptByICalUId instanceof Map) return boundConceptByICalUId.get(iCalUId) || boundConceptByICalUId.get(extId) || null;
  return boundConceptByICalUId[iCalUId] || boundConceptByICalUId[extId] || null;
 };

 for (const raw of items) {
  const norm = normalizeCalendarEventRecord(raw, {
   ownerPrincipalId: cache.ownerPrincipalId,
   entraPeople,
   sourceKind,
   isOfficeCalendar,
   boundConceptId: resolveBound(raw?.iCalUId, raw?.id ?? raw?.externalId),
   now
  });
  if (!norm) continue;

  if (norm.removed) {
   if (norm.dedupeKey) cache.tombstones.add(norm.dedupeKey);
   const byDedupeExt = norm.dedupeKey ? cache.byDedupeKey.get(norm.dedupeKey) : null;
   const targetExtId = byDedupeExt || (cache.eventsById.has(norm.externalId) ? norm.externalId : norm.iCalUId ? cache.byICalUId.get(norm.iCalUId) : null);
   const prev = targetExtId ? cache.eventsById.get(targetExtId) : null;
   if (prev?.iCalUId) cache.byICalUId.delete(prev.iCalUId);
   if (prev?.dedupeKey) cache.byDedupeKey.delete(prev.dedupeKey);
   if (norm.iCalUId) cache.byICalUId.delete(norm.iCalUId);
   if (norm.dedupeKey) cache.byDedupeKey.delete(norm.dedupeKey);
   if (targetExtId && cache.eventsById.delete(targetExtId)) removed += 1;
   continue;
  }

  cache.tombstones.delete(norm.dedupeKey);
  const existingExtId =
   (norm.dedupeKey ? cache.byDedupeKey.get(norm.dedupeKey) : null) ||
   (cache.eventsById.has(norm.externalId) ? norm.externalId : null) ||
   (norm.iCalUId && cache.byICalUId.get(norm.iCalUId) && cache.eventsById.get(cache.byICalUId.get(norm.iCalUId))?.sourceKind === norm.sourceKind
    ? cache.byICalUId.get(norm.iCalUId)
    : null);

  if (existingExtId) {
   deduplicated += 1;
   if (raw.id === undefined && raw.externalId === undefined) norm.externalId = existingExtId;
   else if (existingExtId !== norm.externalId) cache.eventsById.delete(existingExtId);
  }
  cache.eventsById.set(norm.externalId, norm);
  cache.byICalUId.set(norm.iCalUId, norm.externalId);
  if (norm.dedupeKey) cache.byDedupeKey.set(norm.dedupeKey, norm.externalId);
  upserted += 1;
 }

 if (!Array.isArray(payload)) {
  const deltaLink = payload['@odata.deltaLink'] ?? payload.deltaLink ?? null;
  if (deltaLink) cache.deltaLink = String(deltaLink);
 }
 cache.lastSyncedAt = toCalIso(now);

 return {
  upserted,
  deduplicated,
  removed,
  deltaLink: cache.deltaLink,
  nextLink: !Array.isArray(payload) && (payload['@odata.nextLink'] ?? payload.nextLink) ? String(payload['@odata.nextLink'] ?? payload.nextLink) : null,
  totalCached: cache.eventsById.size
 };
}

/**
 * Synkar historiskt/framtida kalenderintervall (`2026`, `i-år`, `kvartal`, `Q1`–`Q4`) med `@odata.nextLink`-paginering.
 * @param {any} cache
 * @param {{ fetcher?: (url: string, init?: RequestInit) => Promise<any>, accessToken?: string, range?: string | { from?: string | number | null, to?: string | number | null }, calendarPath?: string, maxPages?: number, entraPeople?: Array<Record<string, any>>, sourceKind?: string, isOfficeCalendar?: boolean, boundConceptByICalUId?: Map<string, string> | Record<string, string> | null, useDeltaLink?: boolean, now?: number | string }} [opts]
 */
export async function syncHistoricalCalendarRange(
 cache,
 {
  fetcher = undefined,
  accessToken = '',
  range = 'i-år',
  calendarPath = '/me/calendarView/delta',
  maxPages = 50,
  entraPeople = [],
  sourceKind = 'outlook_calendar',
  isOfficeCalendar = false,
  boundConceptByICalUId = null,
  useDeltaLink = false,
  now = Date.now()
 } = {}
) {
 if (typeof fetcher !== 'function') throw new Error('syncHistoricalCalendarRange kräver en `fetcher`-funktion.');
 const resolved = resolveCalendarRange(range, now);
 const cleanPath = calendarPath.startsWith('/') ? calendarPath : `/${calendarPath}`;
 let nextUrl =
  useDeltaLink && cache.deltaLink
   ? cache.deltaLink
   : `https://graph.microsoft.com/v1.0${cleanPath}?startDateTime=${encodeURIComponent(resolved.fromIso)}&endDateTime=${encodeURIComponent(resolved.toIso)}`;

 let pages = 0;
 let upserted = 0;
 let deduplicated = 0;
 let removed = 0;

 while (nextUrl && pages < maxPages) {
  pages += 1;
  const headers = accessToken ? {Authorization: `Bearer ${accessToken}`} : {};
  const res = await fetcher(nextUrl, {headers});
  const payload = typeof res?.json === 'function' ? await res.json() : res;
  if (res && typeof res.ok === 'boolean' && !res.ok) {
   throw new Error(`Historisk kalendersynk misslyckades (HTTP ${res.status}).`);
  }
  const applied = applyCalendarHistoryBatch(cache, payload, {entraPeople, sourceKind, isOfficeCalendar, boundConceptByICalUId, now});
  upserted += applied.upserted;
  deduplicated += applied.deduplicated;
  removed += applied.removed;
  nextUrl = applied.nextLink;
 }

 ensureHistoryCacheMaps(cache);
 cache.indexedRanges.push({key: resolved.key, fromIso: resolved.fromIso, toIso: resolved.toIso, syncedAt: cache.lastSyncedAt});
 return {
  pages,
  upserted,
  deduplicated,
  removed,
  range: resolved,
  deltaLink: cache.deltaLink,
  totalCached: cache.eventsById.size,
  lastSyncedAt: cache.lastSyncedAt
 };
}

/**
 * Frågar historisk/framtida kalender under strikt Zero-Leak ReBAC och C3-heuristik (`< 4 attendees`).
 * @param {any} cache
 * @param {string} viewerPrincipalId
 * @param {{ range?: string | { from?: string | number | null, to?: string | number | null } | null, from?: string | number | null, to?: string | number | null, isSharedOfficeCalendar?: boolean, sharedAllowedPrincipalIds?: string[], boundConceptIds?: Set<string> | Record<string, string> | null, applyC3Heuristic?: boolean, minAttendees?: number, includeSmallPersonal?: boolean, audienceView?: boolean, now?: number | string }} [opts]
 */
export function queryCalendarHistory(
 cache,
 viewerPrincipalId,
 {
  range = null,
  from = null,
  to = null,
  isSharedOfficeCalendar = false,
  sharedAllowedPrincipalIds = [],
  boundConceptIds = null,
  applyC3Heuristic = true,
  minAttendees = 4,
  includeSmallPersonal = false,
  audienceView = false,
  now = Date.now()
 } = {}
) {
 const viewer = String(viewerPrincipalId || '').trim();
 if (!cache || !viewer || viewer === 'g:anon' || viewer.startsWith('g:')) {
  return {events: [], visibleCount: 0, filteredOutSmallCount: 0, blocked: true, range: null, lastSyncedAt: null};
 }
 const isOwner = viewer === cache.ownerPrincipalId;
 const sharedAllowed = Boolean(isSharedOfficeCalendar && Array.isArray(sharedAllowedPrincipalIds) && sharedAllowedPrincipalIds.includes(viewer));
 if (!isOwner && !sharedAllowed) {
  return {events: [], visibleCount: 0, filteredOutSmallCount: 0, blocked: true, range: null, lastSyncedAt: null};
 }

 const resolvedRange = range ? resolveCalendarRange(range, now) : from || to ? resolveCalendarRange({from, to}, now) : null;
 const fromMs = resolvedRange ? resolvedRange.fromMs : -Infinity;
 const toWindowMs = resolvedRange ? resolvedRange.toMs : Infinity;
 const events = [];
 let filteredOutSmallCount = 0;

 for (const ev of cache.eventsById.values()) {
  if ((!isOwner || audienceView) && ev.isPrivateInCalendar) continue;
  const evStart = toCalMs(ev.startsAt);
  const evEnd = toCalMs(ev.endsAt);
  if (Number.isFinite(fromMs) && evEnd <= fromMs) continue;
  if (Number.isFinite(toWindowMs) && evStart >= toWindowMs) continue;
  if (applyC3Heuristic && !shouldIncludeCalendarEvent(ev, {isOfficeCalendar: isSharedOfficeCalendar, boundConceptIds, minAttendees, includeSmallPersonal})) {
   filteredOutSmallCount += 1;
   continue;
  }
  events.push(structuredClone(ev));
 }

 events.sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
 return {
  events,
  visibleCount: events.length,
  filteredOutSmallCount,
  blocked: false,
  range: resolvedRange,
  lastSyncedAt: cache.lastSyncedAt || null
 };
}
