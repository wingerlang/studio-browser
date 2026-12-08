// Trippel närvaromotor för Concept Core v2 (T-1797):
// Kombinerar (a) outlook_rsvp, (b) qr_checkin och (c) manual_confirm med Entra-matchning
// för exakta unika deltagare vs totala check-ins/deltaganden, tydlig proveniens & Zero-Leak ReBAC.
// Ren webbläsarkompatibel ESM utan Node-beroenden (< 500 rader).

import {listEntraPeople} from '../source/connectors/entraConnector.mjs';
import {parseTimeToken} from './dslGrammar.mjs';
import {filterAccessibleItems, resolveStockholmTimeWindow} from './queryDsl.mjs';

export const ATTENDANCE_SOURCES = Object.freeze(['outlook_rsvp', 'qr_checkin', 'manual_confirm']);

const clean = v => String(v || '').trim();
const low = v => clean(v).toLowerCase();
const isGuestViewer = (directory, vid) => {
 const id = clean(vid);
 const e = id ? directory?.principals?.get?.(id) : null;
 return !id || (e ? e.kind === 'external_guest' : /^(g:|guest:|external_guest:)/.test(id));
};
const fold = v =>
 low(v)
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .replace(/\s+/g, '');
const stripPrefix = v =>
 clean(v)
  .replace(/^(u:|email:|entra:|@+)/i, '')
  .trim();
const toMs = v => (typeof v === 'number' && Number.isFinite(v) ? v : typeof v === 'string' && v.trim() ? Date.parse(v) : NaN);
const validRating = (v, min = 1, max = 5) => {
 if (v === null || v === undefined || v === '') return null;
 const n = Number(v);
 return Number.isFinite(n) && n >= min && n <= max ? Math.round(n * 100) / 100 : null;
};

/** Bygger snabbsökningsindex från `entraState` eller personlista. */
export function buildEntraLookupIndex(entraSourceOrPeople) {
 const people = Array.isArray(entraSourceOrPeople) ? entraSourceOrPeople : entraSourceOrPeople?.objects ? listEntraPeople(entraSourceOrPeople) : [];
 const byExact = new Map();
 const byFold = new Map();
 const add = (m, k, p) => k && !m.has(k) && m.set(k, p);
 for (const p of people) {
  if (!p) continue;
  for (const k of [p.id, p.principalId, `u:${p.id}`, p.email, p.upn, p.handle, ...(p.aliases || [])]) {
   const lk = low(k);
   add(byExact, lk, p);
   add(byExact, stripPrefix(lk), p);
  }
  add(byFold, fold(p.displayName), p);
  if (p.handle) add(byFold, fold(p.handle), p);
 }
 return {people, byExact, byFold};
}

/** Matchar en deltagare mot `entraConnector` och returnerar kanonisk identitet + matchningssätt. */
export function resolveAttendanceIdentity(participant, entraIndex = null) {
 const p = typeof participant === 'string' ? {principalId: participant, name: participant} : participant || {};
 const rawPid = clean(p.principalId || p.actorId);
 const rawEmail = low(p.email || p.mail || p.upn || (rawPid.startsWith('email:') ? rawPid.slice(6) : ''));
 const rawHandle = clean(p.handle).replace(/^@+/, '');
 const rawName = clean(p.displayName || p.name || p.userName);
 const idx = entraIndex?.byExact ? entraIndex : buildEntraLookupIndex(entraIndex);

 let hit = null;
 let matchedBy = '';
 const probes = [
  [clean(p.entraId || p.id), 'entra_id'],
  [rawEmail, 'entra_email'],
  [rawPid, 'entra_principal'],
  [rawHandle, 'entra_handle']
 ];
 for (const [val, kind] of probes) {
  const lv = val.toLowerCase();
  const found = lv ? idx.byExact.get(lv) || idx.byExact.get(stripPrefix(lv)) : null;
  if (found) {
   hit = found;
   matchedBy = kind;
   break;
  }
 }
 if (!hit && rawName) {
  hit = idx.byFold.get(fold(rawName)) || null;
  if (hit) matchedBy = 'entra_name';
 }
 if (hit) {
  return {
   canonicalKey: `entra:${hit.id}`,
   entraId: hit.id,
   principalId: rawPid || `u:${hit.id}`,
   displayName: hit.displayName,
   email: hit.email,
   office: hit.office || '',
   department: hit.department || '',
   matchedBy
  };
 }
 const fbEmail = rawEmail || (rawName.includes('@') ? rawName.toLowerCase() : '');
 const canonicalKey = fbEmail
  ? `email:${fbEmail}`
  : rawPid
    ? `principal:${rawPid.toLowerCase()}`
    : rawHandle
      ? `handle:${rawHandle.toLowerCase()}`
      : `name:${fold(rawName || 'okand')}`;
 return {
  canonicalKey,
  entraId: '',
  principalId: rawPid,
  displayName: rawName || fbEmail || rawPid || 'Deltagare',
  email: fbEmail,
  office: '',
  department: '',
  matchedBy: fbEmail ? 'email' : rawPid ? 'principal' : 'name'
 };
}

/** Skapar ett in-memory närvarolager med stöd för alla tre källorna. */
export function createAttendanceStore(initialEvents = []) {
 const store = {events: new Map()};
 for (const ev of Array.isArray(initialEvents) ? initialEvents : []) {
  if (ev?.eventId) store.events.set(String(ev.eventId), {...ev, records: Array.isArray(ev.records) ? [...ev.records] : []});
 }
 return store;
}

function ensureEventEntry(store, eventId, meta = {}) {
 const id = String(eventId || '').trim();
 if (!id) throw new Error('Saknar eventId för närvaroregistrering.');
 let entry = store.events.get(id);
 if (!entry) {
  entry = {
   eventId: id,
   title: String(meta.title || meta.subject || id),
   startsAt: meta.startsAt || null,
   endsAt: meta.endsAt || null,
   occurredAt: meta.occurredAt || meta.startsAt || null,
   boundConceptId: meta.boundConceptId || null,
   nodeId: meta.nodeId || meta.boundConceptId || null,
   visibilityPartition: meta.isPrivateInCalendar ? 'private' : meta.visibilityPartition || 'office',
   ownerPrincipalId: meta.ownerPrincipalId || meta.organizerPrincipalId || null,
   security: meta.security || null,
   isPrivateInCalendar: Boolean(meta.isPrivateInCalendar),
   tags: Array.isArray(meta.tags) ? [...meta.tags] : Array.isArray(meta.categories) ? [...meta.categories] : [],
   records: [],
   updatedAt: Date.now()
  };
  store.events.set(id, entry);
  return entry;
 }
 if (meta.title || meta.subject) entry.title = String(meta.title || meta.subject);
 if (meta.occurredAt || meta.startsAt) entry.occurredAt = meta.occurredAt || meta.startsAt;
 for (const k of ['startsAt', 'endsAt', 'boundConceptId', 'nodeId', 'visibilityPartition', 'ownerPrincipalId', 'security']) {
  if (meta[k]) entry[k] = meta[k];
 }
 if (meta.isPrivateInCalendar !== undefined) entry.isPrivateInCalendar = Boolean(meta.isPrivateInCalendar);
 return entry;
}

function upsertSourceRecord(entry, record, entraIndex) {
 const ident = resolveAttendanceIdentity(record, entraIndex);
 const matchIdx = entry.records.findIndex(r => r.source === record.source && resolveAttendanceIdentity(r, entraIndex).canonicalKey === ident.canonicalKey);
 const nextRec = {
  ...record,
  canonicalKey: ident.canonicalKey,
  entraId: ident.entraId || record.entraId || '',
  principalId: record.principalId || ident.principalId || '',
  email: record.email || ident.email || '',
  name: record.name || ident.displayName || ''
 };
 if (matchIdx >= 0) entry.records[matchIdx] = nextRec;
 else entry.records.push(nextRec);
 entry.updatedAt = Date.now();
 return nextRec;
}

function recordParticipantWithSource(store, eventId, participant, source, {entraState = null, entraPeople = null, ...meta} = {}, extra) {
 const entraIndex = buildEntraLookupIndex(entraPeople || entraState);
 const entry = ensureEventEntry(store, eventId, meta);
 const p = typeof participant === 'string' ? {principalId: participant, name: participant} : participant || {};
 const pid = p.principalId || p.actorId || '';
 const email = low(p.email || p.mail || p.emailAddress?.address);
 const name = clean(p.displayName || p.name || p.emailAddress?.name);
 return upsertSourceRecord(
  entry,
  {id: `${source}:${entry.eventId}:${pid || email || name}`, eventId: entry.eventId, source, principalId: pid, email, handle: p.handle || '', name, ...extra},
  entraIndex
 );
}

/** (a) Läser in `outlook_rsvp` (`attendees[].responseStatus`) från en normaliserad kalenderhändelse. */
export function ingestOutlookRsvpAttendance(store, calendarEvent, {entraState = null, entraPeople = null, includeOrganizer = true, at = Date.now()} = {}) {
 if (!calendarEvent) return null;
 const eventId = clean(calendarEvent.externalId || calendarEvent.iCalUId || calendarEvent.eventId);
 if (!eventId) return null;
 const part = calendarEvent.isPrivateInCalendar ? 'private' : calendarEvent.visibilityPartition || 'office';
 const meta = {
  ...calendarEvent,
  title: calendarEvent.subject || calendarEvent.title,
  occurredAt: calendarEvent.startsAt || calendarEvent.occurredAt,
  visibilityPartition: part,
  ownerPrincipalId: calendarEvent.organizerPrincipalId || calendarEvent.ownerPrincipalId || null,
  entraState,
  entraPeople
 };
 const rsvpMap = {organizer: 'accepted', accepted: 'accepted', tentativelyaccepted: 'tentative', tentative: 'tentative', declined: 'declined'};
 const rawAttendees = Array.isArray(calendarEvent.attendees) ? [...calendarEvent.attendees] : [];
 if (includeOrganizer && (calendarEvent.organizerPrincipalId || calendarEvent.organizerEmail)) {
  rawAttendees.push({
   principalId: calendarEvent.organizerPrincipalId || '',
   email: calendarEvent.organizerEmail || '',
   name: calendarEvent.organizerName || '',
   responseStatus: 'organizer'
  });
 }
 for (const pid of Array.isArray(calendarEvent.attendeePrincipalIds) ? calendarEvent.attendeePrincipalIds : []) {
  if (!rawAttendees.some(a => a.principalId === pid)) rawAttendees.push({principalId: pid, responseStatus: 'none'});
 }
 for (const att of rawAttendees) {
  const rawResp = low(att?.responseStatus?.response ?? att?.responseStatus ?? 'none');
  recordParticipantWithSource(store, eventId, att, 'outlook_rsvp', meta, {
   status: rsvpMap[rawResp] || 'none',
   at,
   provenance: {source: 'outlook_rsvp', rawResponse: rawResp, iCalUId: calendarEvent.iCalUId || null, at}
  });
 }
 return {eventId, ingestedCount: rawAttendees.length, event: store.events.get(eventId)};
}

/** (b) Registrerar `qr_checkin` (på plats-incheckning + valfritt betyg 1..5). @param {ReturnType<typeof createAttendanceStore>} store @param {string} eventId @param {string | Record<string, unknown>} participant @param {{ rating?: number | null, method?: string, at?: number | string, by?: string, pulseRoomId?: string, entraPeople?: unknown, [key: string]: unknown }} [opts] */
export function recordQrCheckin(store, eventId, participant, {rating = null, method = 'qr', at = Date.now(), by = '', pulseRoomId = '', ...opts} = {}) {
 const m = method === 'click' ? 'click' : 'qr';
 const p = typeof participant === 'string' ? {principalId: participant} : participant || {};
 const prov = {source: 'qr_checkin', method: m, ...(pulseRoomId ? {pulseRoomId} : {}), at};
 return recordParticipantWithSource(store, eventId, participant, 'qr_checkin', opts, {
  status: 'present',
  method: m,
  rating: validRating(rating),
  at,
  by: by || p.actorId || p.principalId || '',
  provenance: prov
 });
}

/** (c) Registrerar `manual_confirm` (manuell justering i efterhand: `'present'` eller `'absent'`). @param {ReturnType<typeof createAttendanceStore>} store @param {string} eventId @param {string | Record<string, unknown>} participant @param {{ status?: string, by?: string, note?: string, rating?: number | null, at?: number | string, entraPeople?: unknown, [key: string]: unknown }} [opts] */
export function recordManualAttendance(
 store,
 eventId,
 participant,
 {status = 'present', by = 'organizer', note = '', rating = null, at = Date.now(), ...opts} = {}
) {
 const norm = ['absent', 'no_show', 'declined', 'removed', 'false'].includes(low(status)) ? 'absent' : 'present';
 const org = String(by || 'organizer');
 const prov = {source: 'manual_confirm', by: org, note: String(note || ''), at};
 return recordParticipantWithSource(store, eventId, participant, 'manual_confirm', opts, {
  status: norm,
  rating: validRating(rating),
  at,
  by: org,
  note: String(note || ''),
  provenance: prov
 });
}

/** Direkt utmatning från Pulse 1-trycks QR-incheckning + betyg till `core/attendance.mjs`. */
export function ingestPulseCheckinsToAttendance(store, pulseState, opts = {}) {
 if (!pulseState || typeof pulseState !== 'object') return {ok: false, eventId: '', ingestedCount: 0, ratingCount: 0};
 const cfg = pulseState.checkinConfig || {};
 const eventId = String(
  opts.eventId || cfg.eventId || pulseState.eventId || cfg.boundConceptId || pulseState.boundConceptId || `pulse:${pulseState.id}`
 ).trim();
 const meta = {
  title: opts.title || cfg.title || pulseState.title || 'Live-puls',
  occurredAt: opts.occurredAt || cfg.occurredAt || pulseState.createdAt || Date.now(),
  boundConceptId: opts.boundConceptId || cfg.boundConceptId || pulseState.boundConceptId || null,
  visibilityPartition: opts.visibilityPartition || cfg.visibilityPartition || 'office',
  ownerPrincipalId: opts.ownerPrincipalId || cfg.ownerPrincipalId || null,
  security: opts.security || null,
  entraState: opts.entraState || null,
  entraPeople: opts.entraPeople || null
 };
 const checkins = pulseState.checkins && typeof pulseState.checkins === 'object' ? pulseState.checkins : {};
 const ratings = pulseState.ratings && typeof pulseState.ratings === 'object' ? pulseState.ratings : {};
 const actorIds = [...new Set([...Object.keys(checkins), ...(opts.autoCheckinFromRating !== false ? Object.keys(ratings) : [])])];
 let ingestedCount = 0;
 let ratingCount = 0;
 for (const actorId of actorIds) {
  const c = checkins[actorId];
  const score = validRating(ratings[actorId] ?? c?.rating);
  if (!c && score === null) continue;
  if (score !== null) ratingCount += 1;
  const person = pulseState.people?.[actorId] || {};
  recordQrCheckin(
   store,
   eventId,
   {principalId: c?.principalId || actorId, actorId, email: c?.email || '', name: c?.name || person.name || actorId},
   {...meta, rating: score, method: c?.method || 'qr', at: c?.at || person.checkedInAt || Date.now(), pulseRoomId: pulseState.id}
  );
  ingestedCount += 1;
 }
 return {ok: true, eventId, ingestedCount, ratingCount};
}

function isEventAccessible(ev, ctx = {}) {
 if (!ev) return false;
 const {viewerPrincipalId = '', graph = null, directory = null, labelRegistry = null, audienceView = false} = ctx;
 if (ev.isPrivateInCalendar && (audienceView || !viewerPrincipalId || viewerPrincipalId !== ev.ownerPrincipalId)) return false;
 const probe = {
  id: ev.eventId,
  nodeId: ev.nodeId || ev.boundConceptId || null,
  kind: 'event',
  visibilityPartition: ev.isPrivateInCalendar ? 'private' : ev.visibilityPartition || 'office',
  ownerPrincipalId: ev.ownerPrincipalId || null,
  security: ev.security || null
 };
 return filterAccessibleItems([probe], {viewerPrincipalId, graph, directory, labelRegistry, audienceView}).accessible.length === 1;
}

const makeBlockedSummary = () => ({
 accessible: false,
 blocked: true,
 eventId: null,
 title: null,
 uniqueParticipants: 0,
 totalCheckins: 0,
 attendedCount: 0,
 verifiedCount: 0,
 rsvpAcceptedCount: 0,
 rsvpTentativeCount: 0,
 rsvpDeclinedCount: 0,
 qrCheckinCount: 0,
 manualPresentCount: 0,
 manualAbsentCount: 0,
 averageRating: 0,
 ratingCount: 0,
 attendees: []
});

function resolveEventAttendanceInternal(eventRecord, opts = {}) {
 const {viewerPrincipalId = '', directory = null, entraState = null, entraPeople = null, audienceView = false, anonymize = false, mode = 'combined'} = opts;
 if (!isEventAccessible(eventRecord, opts)) {
  return {result: makeBlockedSummary(), attendedKeys: [], verifiedKeys: [], ratingValues: [], publicAttendees: []};
 }
 const guest = isGuestViewer(directory, viewerPrincipalId);
 const stripPii = Boolean(anonymize || guest || audienceView);
 const entraIndex = buildEntraLookupIndex(guest ? null : entraPeople || entraState);
 const byPerson = new Map();

 for (const rec of eventRecord.records || []) {
  const ident = resolveAttendanceIdentity(rec, entraIndex);
  let b = byPerson.get(ident.canonicalKey);
  if (!b) byPerson.set(ident.canonicalKey, (b = {ident, rsvp: null, qr: null, manual: null, sources: new Set(), ratings: []}));
  b.sources.add(rec.source);
  b[rec.source === 'outlook_rsvp' ? 'rsvp' : rec.source === 'qr_checkin' ? 'qr' : 'manual'] = rec;
  const rVal = validRating(rec.rating);
  if (rVal !== null) b.ratings.push(rVal);
 }

 const attendees = [];
 const attendedKeys = [];
 const verifiedKeys = [];
 const ratingValues = [];
 const c = {accepted: 0, tentative: 0, declined: 0, qr: 0, manPres: 0, manAbs: 0};

 for (const [canonicalKey, b] of byPerson.entries()) {
  if (b.rsvp?.status in c) c[b.rsvp.status] += 1;
  if (b.qr) c.qr += 1;
  if (b.manual?.status === 'present') c.manPres += 1;
  else if (b.manual?.status === 'absent') c.manAbs += 1;

  const isManAbs = b.manual?.status === 'absent';
  const verifiedPresent = !isManAbs && (b.manual?.status === 'present' || Boolean(b.qr));
  const isRsvpAcc = b.rsvp?.status === 'accepted';
  const attended = !isManAbs && (verifiedPresent || (mode !== 'verified_only' && isRsvpAcc));
  if (attended) attendedKeys.push(canonicalKey);
  if (verifiedPresent) verifiedKeys.push(canonicalKey);
  const rating = b.ratings.length ? b.ratings[b.ratings.length - 1] : null;
  if (rating !== null && !isManAbs) ratingValues.push(rating);

  const {displayName, email, office, department, matchedBy} = b.ident;
  const prov = {
   sources: [...b.sources],
   primarySource: b.manual ? 'manual_confirm' : b.qr ? 'qr_checkin' : 'outlook_rsvp',
   matchedBy,
   rsvpStatus: b.rsvp?.status || null,
   qrMethod: b.qr?.method || null,
   manualBy: b.manual?.by || null
  };
  const effectiveStatus = isManAbs ? 'absent' : verifiedPresent ? 'present' : isRsvpAcc ? 'rsvp_accepted' : b.rsvp?.status || 'none';
  attendees.push({canonicalKey, displayName, email, office, department, attended, verifiedPresent, effectiveStatus, rating, provenance: prov});
 }

 const avg = ratingValues.length ? Math.round((ratingValues.reduce((a, b) => a + b, 0) / ratingValues.length) * 100) / 100 : 0;
 const publicAttendees = stripPii ? [] : attendees;
 const result = {
  accessible: true,
  blocked: false,
  eventId: eventRecord.eventId,
  title: eventRecord.title,
  occurredAt: eventRecord.occurredAt || eventRecord.startsAt || null,
  boundConceptId: eventRecord.boundConceptId || null,
  uniqueParticipants: attendedKeys.length,
  totalCheckins: attendedKeys.length,
  attendedCount: attendedKeys.length,
  verifiedCount: verifiedKeys.length,
  rsvpAcceptedCount: c.accepted,
  rsvpTentativeCount: c.tentative,
  rsvpDeclinedCount: c.declined,
  qrCheckinCount: c.qr,
  manualPresentCount: c.manPres,
  manualAbsentCount: c.manAbs,
  averageRating: avg,
  ratingCount: ratingValues.length,
  attendees: publicAttendees
 };
 return {result, attendedKeys, verifiedKeys, ratingValues, publicAttendees};
}

/** Löser upp trippel närvaro för ett event med deduplicering mot `entraConnector` & Zero-Leak ReBAC. */
export const resolveEventAttendance = (eventRecord, opts = {}) => resolveEventAttendanceInternal(eventRecord, opts).result;

/** Aggregerar unika deltagare vs totala check-ins/deltaganden över flera händelser under strikt Zero-Leak ReBAC. */
export function aggregateAttendanceMetrics(storeOrEvents, opts = {}) {
 const rawEvents = storeOrEvents?.events instanceof Map ? [...storeOrEvents.events.values()] : Array.isArray(storeOrEvents) ? storeOrEvents : [];
 const win = opts.range ? resolveStockholmTimeWindow(parseTimeToken(opts.range) || {kind: 'current_year'}, toMs(opts.now ?? Date.now()) || Date.now()) : null;
 const fromMs = win ? win.fromMs : opts.from ? toMs(opts.from) : -Infinity;
 const toWindowMs = win ? win.toMs : opts.to ? toMs(opts.to) : Infinity;
 const stripPii = Boolean(opts.anonymize || opts.audienceView || isGuestViewer(opts.directory, opts.viewerPrincipalId));
 const uniqueSet = new Set();
 const uniqueVerifiedSet = new Set();
 const personAgg = new Map();
 const byEvent = [];
 const allRatings = [];
 const tot = {checkins: 0, rsvp: 0, qr: 0, manual: 0};

 for (const ev of rawEvents) {
  if (!ev || (opts.boundConceptId && ev.boundConceptId !== opts.boundConceptId)) continue;
  const evMs = toMs(ev.occurredAt || ev.startsAt);
  if (Number.isFinite(fromMs) && (!Number.isFinite(evMs) || evMs < fromMs)) continue;
  if (Number.isFinite(toWindowMs) && (!Number.isFinite(evMs) || evMs > toWindowMs)) continue;
  const resolved = resolveEventAttendanceInternal(ev, opts);
  const res = resolved.result;
  if (!res.accessible) continue;
  tot.checkins += res.attendedCount;
  tot.rsvp += res.rsvpAcceptedCount;
  tot.qr += res.qrCheckinCount;
  tot.manual += res.manualPresentCount;
  for (const k of resolved.attendedKeys) uniqueSet.add(k);
  for (const k of resolved.verifiedKeys) uniqueVerifiedSet.add(k);
  for (const r of resolved.ratingValues) allRatings.push(r);
  if (!stripPii) {
   for (const att of resolved.publicAttendees) {
    if (!att.attended) continue;
    let p = personAgg.get(att.canonicalKey);
    if (!p) {
     p = {
      canonicalKey: att.canonicalKey,
      displayName: att.displayName,
      email: att.email,
      office: att.office,
      attendanceCount: 0,
      verifiedCount: 0,
      eventIds: [],
      sources: new Set()
     };
     personAgg.set(att.canonicalKey, p);
    }
    p.attendanceCount += 1;
    if (att.verifiedPresent) p.verifiedCount += 1;
    p.eventIds.push(res.eventId);
    for (const s of att.provenance.sources) p.sources.add(s);
   }
  }
  byEvent.push(res);
 }

 const averageRating = allRatings.length ? Math.round((allRatings.reduce((a, b) => a + b, 0) / allRatings.length) * 100) / 100 : 0;
 return {
  eventCount: byEvent.length,
  uniqueParticipants: uniqueSet.size,
  uniqueVerifiedParticipants: uniqueVerifiedSet.size,
  totalCheckins: tot.checkins,
  totalRsvpAccepted: tot.rsvp,
  totalQrCheckins: tot.qr,
  totalManualConfirmed: tot.manual,
  averageRating,
  ratingCount: allRatings.length,
  byEvent,
  participants: stripPii ? [] : [...personAgg.values()].map(p => ({...p, sources: [...p.sources]}))
 };
}
