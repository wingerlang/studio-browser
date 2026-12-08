// Outlook Live Calendar Connector för Concept Core v2:
// Blixtsnabb lokal delta-cache (<20 ms läsning), Microsoft Graph `/me/calendarView/delta`,
// Webhook-validering, strikt `isPrivateInCalendar`-sekretess (0 bytes läcka),
// 1:1 `iCalUId <-> concept_instance`-bindning samt event-upplåsning mot `core/actions.mjs`.
// Ren ESM utan Node-beroenden så både server och browser kan importera samma logik.

import {resolveBlocker} from '../../core/actions.mjs';
import {addNode, attachExternalBinding, findNodeByExternalBinding, updateNode} from '../../core/node.mjs';
import {evaluateAccess} from '../../core/security.mjs';
import {
 applyCalendarHistoryBatch,
 buildCalendarDedupeKey,
 normalizeCalendarEventRecord,
 queryCalendarHistory,
 resolveCalendarRange,
 shouldIncludeCalendarEvent,
 syncHistoricalCalendarRange,
 toCalIso,
 toCalMs
} from './calendarHistory.mjs';

export {
 applyCalendarHistoryBatch,
 buildCalendarDedupeKey,
 normalizeCalendarEventRecord,
 queryCalendarHistory,
 resolveCalendarRange,
 shouldIncludeCalendarEvent,
 syncHistoricalCalendarRange
};

/**
 * Skapar en lokal, minnesbaserad kalender-delta-cache ägd av en specifik `ownerPrincipalId`.
 * @param {{ ownerPrincipalId?: string, staleMs?: number, isOfficeCalendar?: boolean }} [opts]
 */
export function createCalendarCache({ownerPrincipalId = '', staleMs = 60_000, isOfficeCalendar = false} = {}) {
 const owner = String(ownerPrincipalId || '').trim();
 if (!owner) throw new Error('createCalendarCache kräver `ownerPrincipalId`.');
 return {
  ownerPrincipalId: owner,
  staleMs: Math.max(1000, Number(staleMs) || 60_000),
  isOfficeCalendar: Boolean(isOfficeCalendar),
  /** @type {Map<string, any>} */
  eventsById: new Map(),
  /** @type {Map<string, string>} */
  byICalUId: new Map(),
  /** @type {Map<string, string>} */
  byDedupeKey: new Map(),
  /** @type {Set<string>} */
  tombstones: new Set(),
  /** @type {Array<{ key: string, fromIso: string, toIso: string, syncedAt: string }>} */
  indexedRanges: [],
  deltaLink: null,
  lastSyncedAt: null,
  subscriptionId: null
 };
}

/**
 * Normaliserar ett Microsoft Graph `/me/calendarView/delta`-objekt till kanonisk `CalendarEventProperties`-form.
 * @param {Record<string, any>} raw
 * @param {{ ownerPrincipalId?: string, entraPeople?: Array<Record<string, any>>, sourceKind?: string, isOfficeCalendar?: boolean, boundConceptId?: string | null, now?: number | string }} [opts]
 */
export function normalizeGraphCalendarEvent(raw, opts = {}) {
 return normalizeCalendarEventRecord(raw, opts);
}

/**
 * Applicerar ett Graph-delta-svar (upserts & tombstones) atomiskt på lokal kalendercache.
 * @param {ReturnType<typeof createCalendarCache>} cache
 * @param {Record<string, any>} deltaPayload
 * @param {{ entraPeople?: Array<Record<string, any>>, sourceKind?: string, isOfficeCalendar?: boolean, now?: number | string }} [opts]
 */
export function applyCalendarDelta(cache, deltaPayload, {entraPeople = [], sourceKind = 'outlook_calendar', isOfficeCalendar, now = Date.now()} = {}) {
 return applyCalendarHistoryBatch(cache, deltaPayload, {
  entraPeople,
  sourceKind,
  isOfficeCalendar: isOfficeCalendar ?? Boolean(cache?.isOfficeCalendar),
  now
 });
}

/**
 * Kör inkrementell `/me/calendarView/delta`-synk via injicerad `fetcher` och följer `@odata.nextLink`-sidor.
 * @param {ReturnType<typeof createCalendarCache>} cache
 * @param {{ fetcher?: (url: string, init?: RequestInit) => Promise<any>, accessToken?: string, rangeFrom?: string | number | null, rangeTo?: string | number | null, maxPages?: number, entraPeople?: Array<Record<string, any>>, now?: number | string }} [opts]
 */
export async function syncOutlookCalendarDelta(
 cache,
 {fetcher = undefined, accessToken = '', rangeFrom = null, rangeTo = null, maxPages = 20, entraPeople = [], now = Date.now()} = {}
) {
 if (typeof fetcher !== 'function') {
  throw new Error('syncOutlookCalendarDelta kräver en `fetcher`-funktion.');
 }

 let nextUrl =
  cache.deltaLink ||
  `https://graph.microsoft.com/v1.0/me/calendarView/delta?startDateTime=${encodeURIComponent(toCalIso(rangeFrom ?? now))}&endDateTime=${encodeURIComponent(toCalIso(rangeTo ?? Number(now) + 7 * 86400_000))}`;

 let pages = 0;
 let upserted = 0;
 let removed = 0;

 while (nextUrl && pages < maxPages) {
  pages += 1;
  const headers = accessToken ? {Authorization: `Bearer ${accessToken}`} : {};
  const res = await fetcher(nextUrl, {headers});
  const payload = typeof res?.json === 'function' ? await res.json() : res;
  if (res && typeof res.ok === 'boolean' && !res.ok) {
   throw new Error(`Outlook delta-synk misslyckades (HTTP ${res.status}).`);
  }
  const applied = applyCalendarDelta(cache, payload, {entraPeople, now});
  upserted += applied.upserted;
  removed += applied.removed;
  nextUrl = applied.nextLink;
 }

 return {
  pages,
  upserted,
  removed,
  deltaLink: cache.deltaLink,
  totalCached: cache.eventsById.size,
  lastSyncedAt: cache.lastSyncedAt
 };
}

/**
 * Hanterar Microsoft Graph Webhook handshake (`?validationToken=...`) samt `changeNotifications` (`clientState`).
 * @param {{ query?: Record<string, any>, body?: Record<string, any> | null, expectedClientState?: string }} [opts]
 */
export function handleCalendarWebhookNotification({query = {}, body = null, expectedClientState = ''} = {}) {
 if (query && query.validationToken !== undefined && query.validationToken !== null) {
  return {
   handshake: true,
   status: 200,
   text: String(query.validationToken),
   valid: true,
   matchedNotifications: [],
   shouldTriggerDeltaSync: false
  };
 }

 const notifications = Array.isArray(body?.value) ? body.value : [];
 const matched = [];
 let valid = notifications.length > 0;

 for (const n of notifications) {
  if (!n || typeof n !== 'object') {
   valid = false;
   continue;
  }
  if (expectedClientState && n.clientState !== expectedClientState) {
   valid = false;
   continue;
  }
  matched.push({
   subscriptionId: String(n.subscriptionId || ''),
   changeType: String(n.changeType || 'updated'),
   resource: String(n.resource || ''),
   tenantId: String(n.tenantId || '')
  });
 }

 return {
  handshake: false,
  status: valid ? 202 : 401,
  valid,
  matchedNotifications: matched,
  shouldTriggerDeltaSync: valid && matched.length > 0
 };
}

/**
 * Projicerar cachad kalender på <20 ms för `viewerPrincipalId`.
 * Icke-förhandlingsbar invarians: privat kalender & personlig Outlook-cache är strikt `invisible` (0 bytes) för andra användare och gäster.
 */
export function projectCalendarForPrincipal(
 cache,
 viewerPrincipalId,
 {from = null, to = null, isSharedOfficeCalendar = false, sharedAllowedPrincipalIds = [], audienceView = false, now = Date.now()} = {}
) {
 const viewer = String(viewerPrincipalId || '').trim();
 if (!cache || !viewer || viewer === 'g:anon' || viewer.startsWith('g:') || viewer.startsWith('guest:') || viewer.startsWith('external_guest:')) {
  return {events: [], visibleCount: 0, blocked: true, stale: false, syncRecommended: false, lastSyncedAt: null};
 }

 const isOwner = viewer === cache.ownerPrincipalId;
 const sharedAllowed = Boolean(isSharedOfficeCalendar && Array.isArray(sharedAllowedPrincipalIds) && sharedAllowedPrincipalIds.includes(viewer));
 if (!isOwner && !sharedAllowed) {
  return {events: [], visibleCount: 0, blocked: true, stale: false, syncRecommended: false, lastSyncedAt: null};
 }

 const fromMs = from ? toCalMs(from) : -Infinity;
 const toWindowMs = to ? toCalMs(to) : Infinity;
 const events = [];

 for (const ev of cache.eventsById.values()) {
  if ((!isOwner || audienceView) && ev.isPrivateInCalendar) {
   // Strikt invisible: 0 bytes av privata händelser ens i delad kontorskalender eller Audience View
   continue;
  }
  const evStart = toCalMs(ev.startsAt);
  const evEnd = toCalMs(ev.endsAt);
  if (Number.isFinite(fromMs) && evEnd <= fromMs) continue;
  if (Number.isFinite(toWindowMs) && evStart >= toWindowMs) continue;
  events.push(structuredClone(ev));
 }

 events.sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
 const nowMs = toCalMs(now);
 const lastMs = cache.lastSyncedAt ? toCalMs(cache.lastSyncedAt) : NaN;
 const stale = !Number.isFinite(lastMs) || nowMs - lastMs > cache.staleMs;

 return {
  events,
  visibleCount: events.length,
  blocked: false,
  stale,
  syncRecommended: stale,
  lastSyncedAt: cache.lastSyncedAt
 };
}

/**
 * Binder ett Outlook-möte 1:1 till en `concept_instance` via `iCalUId` (idempotent över deltagare).
 * Om mötet är privat (`isPrivateInCalendar: true`) låses noden strikt till `ownerPrincipalId` (`invisible`).
 * @param {Parameters<typeof addNode>[0]} graph
 * @param {ReturnType<typeof createCalendarCache>} cache
 * @param {string} iCalUIdOrEventId
 * @param {{ ownerPrincipalId?: string, parentId?: string | null, security?: unknown, directory?: any, labelRegistry?: any, actorId?: string | null, now?: number | string }} [opts]
 */
export function bindCalendarEventToConcept(
 graph,
 cache,
 iCalUIdOrEventId,
 {ownerPrincipalId = '', parentId = null, security = null, directory = null, labelRegistry = null, actorId = null, now = Date.now()} = {}
) {
 const owner = String(ownerPrincipalId || '').trim();
 if (!cache || owner !== cache.ownerPrincipalId) {
  throw new Error('Saknar behörighet att binda kalenderhändelse från annan användares cache.');
 }

 const lookupKey = String(iCalUIdOrEventId || '').trim();
 const mappedExtId = cache.byICalUId.get(lookupKey) || lookupKey;
 const ev = cache.eventsById.get(mappedExtId);
 if (!ev) {
  throw new Error(`Kalenderhändelse "${lookupKey}" finns inte i lokal cache.`);
 }

 const actor = actorId || owner;
 const binding = {
  provider: 'outlook_calendar',
  externalId: ev.externalId,
  iCalUId: ev.iCalUId,
  syncMode: 'delta',
  lastSyncedAt: cache.lastSyncedAt || toCalIso(now)
 };

 const meetingProps = {
  iCalUId: ev.iCalUId,
  startsAt: ev.startsAt,
  endsAt: ev.endsAt,
  date: ev.startsAt.slice(0, 10),
  time: ev.startsAt.slice(11, 16),
  location: ev.location || '',
  organizerPrincipalId: ev.organizerPrincipalId || owner,
  attendeePrincipalIds: [...ev.attendeePrincipalIds],
  isPrivateInCalendar: ev.isPrivateInCalendar
 };

 const existing = findNodeByExternalBinding(graph, {provider: 'outlook_calendar', iCalUId: ev.iCalUId});
 if (existing) {
  const isOwnerOfPrivate = Boolean(existing.properties?.isPrivateInCalendar) && existing.properties?.organizerPrincipalId === owner;
  const canReuseShared =
   !existing.properties?.isPrivateInCalendar &&
   (existing.properties?.organizerPrincipalId === owner || evaluateAccess(graph, existing.id, owner, 'WRITE', {directory, labelRegistry}).allowed);
  if (isOwnerOfPrivate || canReuseShared) {
   updateNode(graph, existing.id, {properties: meetingProps}, {actorId: actor, now});
   const bound = attachExternalBinding(graph, existing.id, binding, {actorId: actor, now});
   ev.boundConceptId = bound.id;
   return {concept: bound, created: false, event: ev};
  }
 }

 const nodeSecurity = ev.isPrivateInCalendar
  ? {
     inheritParent: false,
     denyMode: 'invisible',
     rules: [{principalId: owner, effect: 'ALLOW', actions: ['READ', 'WRITE', 'SHARE', 'PRESENT', 'DECLASSIFY']}]
    }
  : security || {
     inheritParent: parentId !== null,
     denyMode: 'redacted',
     rules: [
      {principalId: owner, effect: 'ALLOW', actions: ['READ', 'WRITE', 'SHARE', 'PRESENT', 'DECLASSIFY']},
      ...ev.attendeePrincipalIds.filter(pid => pid && pid !== owner).map(pid => ({principalId: pid, effect: 'ALLOW', actions: ['READ', 'WRITE', 'PRESENT']}))
     ]
    };

 const concept = addNode(
  graph,
  {
   kind: 'concept_instance',
   parentId,
   title: ev.subject || 'Möte',
   properties: meetingProps,
   externalBindings: [binding],
   security: nodeSecurity
  },
  {actorId: actor, now}
 );
 ev.boundConceptId = concept.id;

 return {concept, created: true, event: ev};
}

/**
 * Triggar upplåsning av alla `blockedBy: { kind: 'event', nodeId }` som väntar på att mötet/konceptet slutförs.
 */
export function triggerMeetingEndedUnlock(actionStore, conceptNodeId, {now = Date.now()} = {}) {
 const targetId = String(conceptNodeId || '').trim();
 if (!targetId) throw new Error('triggerMeetingEndedUnlock kräver `conceptNodeId`.');

 const unlockedActions = [];
 const events = [];
 let resolvedCount = 0;

 for (const action of [...actionStore.actions.values()]) {
  if (action.status === 'done') continue;
  const hasMatching = (action.blockedBy || []).some(b => !b.resolved && b.kind === 'event' && b.nodeId === targetId);
  if (!hasMatching) continue;
  const res = resolveBlocker(actionStore, action.id, b => b.kind === 'event' && b.nodeId === targetId, {now});
  resolvedCount += 1;
  if (res.unlockedEvents?.length) {
   events.push(...res.unlockedEvents);
   unlockedActions.push(res.action);
  }
 }

 return {
  conceptNodeId: targetId,
  resolvedCount,
  unlockedActions,
  events
 };
}
