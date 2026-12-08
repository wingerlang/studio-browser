// Entra- & Outlook-kalenderformler för Concept | Ark (T-1776):
// =MÖTESTID / =MEETING_HOURS, =TILLGÄNGLIG / =AVAILABLE_HOURS och =TEAMSTORLEK / =TEAM_SIZE.
// Bygger ovanpå calendarConnector & entraConnector med strikt Zero-Leak ReBAC (#ÅTKOMST!) och 0 cirkulära importer.

import {projectCalendarForPrincipal} from '../source/connectors/calendarConnector.mjs';
import {listEntraPeople, queryEntraTraversal} from '../source/connectors/entraConnector.mjs';
import {ArkFormulaError} from './formulaRanges.mjs';

export const ORG_ACCESS_ERROR = '#ÅTKOMST!';

const CANON_ORG_FUNCS = Object.freeze({
 MÖTESTID: 'MEETING_HOURS',
 MOTESTID: 'MEETING_HOURS',
 MEETING_HOURS: 'MEETING_HOURS',
 MEETINGHOURS: 'MEETING_HOURS',
 TILLGÄNGLIG: 'AVAILABLE_HOURS',
 TILLGANGLIG: 'AVAILABLE_HOURS',
 AVAILABLE_HOURS: 'AVAILABLE_HOURS',
 AVAILABLEHOURS: 'AVAILABLE_HOURS',
 TEAMSTORLEK: 'TEAM_SIZE',
 TEAM_SIZE: 'TEAM_SIZE',
 TEAMSIZE: 'TEAM_SIZE'
});

/** Returnerar `true` om funktionsnamnet hör till org-/kalenderformlerna. */
export function isOrgFormulaName(rawName) {
 return Boolean(
  CANON_ORG_FUNCS[
   String(rawName || '')
    .trim()
    .toUpperCase()
  ]
 );
}

function foldKey(s) {
 return String(s || '')
  .trim()
  .toLowerCase()
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .replace(/\s+/g, '');
}

/** Returnerar `true` om aktören är extern gäst eller saknar organisationsbehörighet. */
export function isUnauthorizedOrgActor(actor) {
 if (!actor || typeof actor !== 'object') return true;
 const role = String(actor.role || '').toLowerCase();
 if (role === 'guest' || role === 'external' || role === 'anonymous') return true;
 if (actor.isGuest === true || actor.isExternal === true || actor.orgMember === false) return true;
 if (actor.via === 'name') return true;
 const id = String(actor.id || actor.principalId || '').trim();
 if (!id || id.startsWith('g:') || id === 'anonymous') return true;
 return false;
}

function toMs(val) {
 if (val instanceof Date) return val.getTime();
 if (typeof val === 'number' && Number.isFinite(val)) return val;
 if (typeof val === 'string' && val.trim()) {
  const parsed = Date.parse(val);
  if (Number.isFinite(parsed)) return parsed;
 }
 return NaN;
}

function countWeekdaysExclusiveEnd(fromMs, toMs) {
 if (!Number.isFinite(fromMs) || !Number.isFinite(toMs) || toMs <= fromMs) return 1;
 const cur = new Date(fromMs);
 cur.setUTCHours(0, 0, 0, 0);
 let days = 0;
 let guard = 0;
 while (cur.getTime() < toMs && guard++ < 3660) {
  const dow = cur.getUTCDay();
  if (dow !== 0 && dow !== 6) days += 1;
  cur.setUTCDate(cur.getUTCDate() + 1);
 }
 return Math.max(1, days);
}

/** Beräknar deterministiskt tidsfönster (`fromMs`, `toMs`, `weekdays`) för `"dag"`, `"vecka"` eller `"månad"`. */
export function resolvePeriodBounds(periodRaw = 'vecka', nowInput = Date.now(), customWindow = null) {
 if (customWindow && customWindow.from !== undefined && customWindow.to !== undefined) {
  const f = toMs(customWindow.from);
  const t = toMs(customWindow.to);
  if (Number.isFinite(f) && Number.isFinite(t) && t > f) {
   return {fromMs: f, toMs: t, fromIso: new Date(f).toISOString(), toIso: new Date(t).toISOString(), weekdays: countWeekdaysExclusiveEnd(f, t)};
  }
 }
 const raw = foldKey(periodRaw || 'vecka') || 'vecka';
 const nowMs = toMs(nowInput);
 const base = new Date(Number.isFinite(nowMs) ? nowMs : Date.now());
 const y = base.getUTCFullYear();
 const m = base.getUTCMonth();
 const d = base.getUTCDate();

 if (raw === 'dag' || raw === 'day' || raw === 'idag' || raw === 'today') {
  const fromMs = Date.UTC(y, m, d, 0, 0, 0, 0);
  const toMsLimit = Date.UTC(y, m, d + 1, 0, 0, 0, 0);
  return {fromMs, toMs: toMsLimit, fromIso: new Date(fromMs).toISOString(), toIso: new Date(toMsLimit).toISOString(), weekdays: 1};
 }
 if (raw === 'vecka' || raw === 'week') {
  const dow = base.getUTCDay() || 7;
  const mon = d - (dow - 1);
  const fromMs = Date.UTC(y, m, mon, 0, 0, 0, 0);
  const toMsLimit = Date.UTC(y, m, mon + 7, 0, 0, 0, 0);
  return {fromMs, toMs: toMsLimit, fromIso: new Date(fromMs).toISOString(), toIso: new Date(toMsLimit).toISOString(), weekdays: 5};
 }
 if (raw === 'manad' || raw === 'month') {
  const fromMs = Date.UTC(y, m, 1, 0, 0, 0, 0);
  const toMsLimit = Date.UTC(y, m + 1, 1, 0, 0, 0, 0);
  return {
   fromMs,
   toMs: toMsLimit,
   fromIso: new Date(fromMs).toISOString(),
   toIso: new Date(toMsLimit).toISOString(),
   weekdays: countWeekdaysExclusiveEnd(fromMs, toMsLimit)
  };
 }
 throw new ArkFormulaError('#VALUE!');
}

function normalizeCalendarCachePool(calendarCaches) {
 if (!calendarCaches) return [];
 if (calendarCaches instanceof Map) return [...calendarCaches.entries()].map(([k, v]) => ({key: String(k), cache: v}));
 if (Array.isArray(calendarCaches)) return calendarCaches.filter(Boolean).map(c => ({key: String(c.ownerPrincipalId || ''), cache: c}));
 if (typeof calendarCaches === 'object') {
  if (calendarCaches.eventsById instanceof Map && calendarCaches.ownerPrincipalId) {
   return [{key: String(calendarCaches.ownerPrincipalId), cache: calendarCaches}];
  }
  return Object.entries(calendarCaches).map(([k, v]) => ({key: String(k), cache: v}));
 }
 return [];
}

function candidateKeysForPerson(person) {
 const keys = new Set();
 const add = v => {
  const s = String(v || '').trim();
  if (!s) return;
  keys.add(s.toLowerCase());
 };
 add(person.principalId);
 add(person.id);
 if (person.id?.startsWith('ent_')) {
  const stripped = person.id.slice(4);
  add(stripped);
  add(stripped.replace(/_/g, '-'));
  add(`u:${stripped}`);
  add(`u:${stripped.replace(/_/g, '-')}`);
  add(`t:${stripped}`);
  add(`t:${stripped.replace(/_/g, '-')}`);
 }
 if (person.email) {
  add(person.email);
  add(`email:${person.email}`);
 }
 if (person.upn) {
  add(person.upn);
  add(`email:${person.upn}`);
 }
 if (person.handle) {
  add(person.handle);
  add(`u:${person.handle}`);
  add(`t:${person.handle}`);
 }
 return keys;
}

function findCalendarCacheForPerson(person, pool) {
 if (!pool.length) return null;
 if (typeof person === 'string') {
  const low = person.trim().toLowerCase();
  const bare = low.replace(/^@+/, '');
  return (
   pool.find(
    e =>
     e.key.toLowerCase() === low ||
     e.key.toLowerCase() === bare ||
     String(e.cache?.ownerPrincipalId || '').toLowerCase() === low ||
     String(e.cache?.ownerPrincipalId || '').toLowerCase() === `u:${bare}`
   )?.cache || null
  );
 }
 const candidates = candidateKeysForPerson(person);
 for (const entry of pool) {
  if (!entry.cache) continue;
  const kLow = entry.key.toLowerCase();
  const ownerLow = String(entry.cache.ownerPrincipalId || '').toLowerCase();
  const emailLow = String(entry.cache.ownerEmail || '').toLowerCase();
  if (candidates.has(kLow) || candidates.has(ownerLow) || (emailLow && candidates.has(emailLow))) {
   return entry.cache;
  }
 }
 return null;
}

function resolveViewerPrincipalForCache(cache, actor, explicitViewerId) {
 const direct = String(explicitViewerId || '').trim();
 if (direct && direct === cache.ownerPrincipalId) return direct;
 const actorId = String(actor?.principalId || actor?.id || '').trim();
 if (actorId && actorId === cache.ownerPrincipalId) return actorId;
 if (actor?.email && cache.ownerPrincipalId === `email:${actor.email.toLowerCase()}`) return cache.ownerPrincipalId;
 return direct || actorId;
}

function resolveEntraObjectToTarget(res, people) {
 if (!res) return null;
 if (res.blocked || res.error === '#AUTH!') throw new ArkFormulaError(ORG_ACCESS_ERROR);
 if (!res.ok) return null;
 if (res.kind === 'entra-person' && res.person) return {kind: 'people', people: [res.person], isGroup: false};
 if (res.__table && Array.isArray(res.objects)) {
  const matched = res.objects
   .map(
    obj =>
     people.find(
      p => (obj.email && p.email.toLowerCase() === String(obj.email).toLowerCase()) || foldKey(p.displayName) === foldKey(obj.name || obj.displayname)
     ) || null
   )
   .filter(Boolean);
  return {kind: 'people', people: matched, isGroup: true};
 }
 return null;
}

function matchPeopleByToken(rawStr, entraDoc, actor) {
 const q = String(rawStr || '').trim();
 if (!q || !entraDoc?.objects) return null;
 const people = listEntraPeople(entraDoc);

 // 1. Direkt Entra-traversering (@Roger, @Roger.team, @offices.Malmö.people, @Roger.KC)
 const expr = q.startsWith('@') || q.startsWith('[[ref:entra:') ? q : `@${q}`;
 const trav = queryEntraTraversal(entraDoc, expr, {actor});
 const resolved = resolveEntraObjectToTarget(trav, people);
 if (resolved) return resolved;

 // 2. Grupp / team / avdelning / kontor per namn (t.ex. "Platform", "Malmö")
 const folded = foldKey(q.replace(/^@+/, ''));
 const byGroup = people.filter(p => foldKey(p.team) === folded || foldKey(p.department) === folded || foldKey(p.office) === folded);
 if (byGroup.length > 0) return {kind: 'people', people: byGroup, isGroup: true};

 // 3. Person per e-post, id, handle eller namn
 const byPerson = people.find(
  p =>
   p.id.toLowerCase() === q.toLowerCase() ||
   p.email.toLowerCase() === q.toLowerCase() ||
   p.upn.toLowerCase() === q.toLowerCase() ||
   foldKey(p.handle) === folded ||
   foldKey(p.displayName) === folded ||
   p.aliases.some(a => foldKey(a) === folded)
 );
 if (byPerson) return {kind: 'people', people: [byPerson], isGroup: false};
 return null;
}

function resolveTargetArg(argNode, ctx, actor) {
 const entraDoc = ctx?.entraDoc || null;
 const people = entraDoc?.objects ? listEntraPeople(entraDoc) : [];
 const toks = argNode?.tokens || [];

 // Hantera direkta @ref / [[ref:entra:...]] innan generell extref-utvärdering
 if (toks.length === 1 && toks[0].type === 'extref') {
  const rawRef = toks[0].value;
  if (entraDoc) {
   const direct = matchPeopleByToken(rawRef, entraDoc, actor);
   if (direct) return direct;
  }
  if (typeof ctx?.resolveExternalRefRaw === 'function') {
   const extRes = ctx.resolveExternalRefRaw(rawRef);
   const mapped = resolveEntraObjectToTarget(extRes, people);
   if (mapped) return mapped;
   if (extRes?.blocked || extRes?.error === '#AUTH!') throw new ArkFormulaError(ORG_ACCESS_ERROR);
   if (typeof extRes?.value === 'string' && entraDoc) {
    const byStr = matchPeopleByToken(extRes.value, entraDoc, actor);
    if (byStr) return byStr;
   }
  }
  const pool = normalizeCalendarCachePool(ctx?.calendarCaches);
  const directCache = findCalendarCacheForPerson(rawRef, pool);
  if (directCache) return {kind: 'caches', caches: [directCache], isGroup: false};
  throw new ArkFormulaError('#REF!');
 }

 let evalVal;
 try {
  evalVal = argNode();
 } catch (err) {
  if (err instanceof ArkFormulaError && err.code === '#AUTH!') throw new ArkFormulaError(ORG_ACCESS_ERROR);
  throw err;
 }
 if (evalVal === '#AUTH!') throw new ArkFormulaError(ORG_ACCESS_ERROR);

 if (evalVal && evalVal.__table && Array.isArray(evalVal.objects)) {
  const resolved = resolveEntraObjectToTarget({ok: true, __table: true, objects: evalVal.objects}, people);
  if (resolved) return resolved;
  return {kind: 'people', people: evalVal.objects, isGroup: true};
 }
 if (evalVal && evalVal.__range && Array.isArray(evalVal.values)) {
  const combined = [];
  for (const v of evalVal.values) {
   if (!v) continue;
   const sub = entraDoc ? matchPeopleByToken(String(v), entraDoc, actor) : null;
   if (sub?.people) combined.push(...sub.people);
  }
  if (combined.length > 0) return {kind: 'people', people: combined, isGroup: true};
  throw new ArkFormulaError('#REF!');
 }

 const strVal = String(evalVal ?? '').trim();
 if (!strVal) throw new ArkFormulaError('#VALUE!');
 if (entraDoc) {
  const hit = matchPeopleByToken(strVal, entraDoc, actor);
  if (hit) return hit;
 }
 const pool = normalizeCalendarCachePool(ctx?.calendarCaches);
 const directCache = findCalendarCacheForPerson(strVal, pool);
 if (directCache) return {kind: 'caches', caches: [directCache], isGroup: false};
 throw new ArkFormulaError('#REF!');
}

function computeMergedMeetingMinutes(events, fromMs, toMsLimit) {
 const intervals = [];
 for (const ev of events || []) {
  const s = Math.max(toMs(ev.startsAt), fromMs);
  const e = Math.min(toMs(ev.endsAt), toMsLimit);
  if (Number.isFinite(s) && Number.isFinite(e) && e > s) intervals.push([s, e]);
 }
 intervals.sort((a, b) => a[0] - b[0]);
 const merged = [];
 for (const iv of intervals) {
  const last = merged[merged.length - 1];
  if (!last || iv[0] > last[1]) merged.push([iv[0], iv[1]]);
  else last[1] = Math.max(last[1], iv[1]);
 }
 let mins = 0;
 for (const [s, e] of merged) mins += (e - s) / 60_000;
 return mins;
}

function projectHoursForCache(cache, viewerPrincipalId, bounds, ctx) {
 const proj = projectCalendarForPrincipal(cache, viewerPrincipalId, {
  from: bounds.fromIso,
  to: bounds.toIso,
  isSharedOfficeCalendar: Boolean(ctx?.isSharedOfficeCalendar),
  sharedAllowedPrincipalIds: Array.isArray(ctx?.sharedAllowedPrincipalIds) ? ctx.sharedAllowedPrincipalIds : [],
  now: ctx?.now instanceof Date ? ctx.now.getTime() : (ctx?.now ?? Date.now())
 });
 if (proj.blocked) throw new ArkFormulaError(ORG_ACCESS_ERROR);
 return computeMergedMeetingMinutes(proj.events, bounds.fromMs, bounds.toMs) / 60;
}

/** Utvärderar `=MÖTESTID`, `=TILLGÄNGLIG` och `=TEAMSTORLEK` med strikt Zero-Leak ReBAC (`#ÅTKOMST!`). */
export function evalOrgFormula(rawName, evalArgNodes, ctx = {}) {
 const canon =
  CANON_ORG_FUNCS[
   String(rawName || '')
    .trim()
    .toUpperCase()
  ];
 if (!canon) throw new ArkFormulaError('#NAME?');

 const actor = ctx?.actor || ctx?.principalCtx?.actor || ctx?.roomContext?.actor || null;
 if (isUnauthorizedOrgActor(actor)) {
  throw new ArkFormulaError(ORG_ACCESS_ERROR);
 }
 const viewerId = String(ctx?.viewerPrincipalId || ctx?.principalCtx?.principalId || actor?.principalId || actor?.id || '').trim();
 if (!viewerId || viewerId.startsWith('g:')) {
  throw new ArkFormulaError(ORG_ACCESS_ERROR);
 }
 if (!Array.isArray(evalArgNodes) || evalArgNodes.length === 0) {
  throw new ArkFormulaError('#VALUE!');
 }

 const target = resolveTargetArg(evalArgNodes[0], ctx, actor);

 if (canon === 'TEAM_SIZE') {
  if (target.kind === 'caches') return target.caches.length;
  return target.people.length;
 }

 const periodVal = evalArgNodes[1] ? evalArgNodes[1]() : 'vecka';
 const bounds = resolvePeriodBounds(periodVal, ctx?.now instanceof Date ? ctx.now.getTime() : (ctx?.now ?? Date.now()), ctx?.calendarWindow || null);
 const workdayHours = Number.isFinite(Number(ctx?.workdayHours)) && Number(ctx.workdayHours) > 0 ? Number(ctx.workdayHours) : 8;
 const pool = normalizeCalendarCachePool(ctx?.calendarCaches);

 const cachesToEval = [];
 if (target.kind === 'caches') {
  cachesToEval.push(...target.caches);
 } else {
  for (const person of target.people) {
   const cache = findCalendarCacheForPerson(person, pool);
   cachesToEval.push(cache);
  }
 }

 let totalMeetingHours = 0;
 let totalCapacityHours = 0;
 for (const cache of cachesToEval) {
  const capacity = bounds.weekdays * workdayHours;
  totalCapacityHours += capacity;
  if (!cache) continue;
  const effViewer = resolveViewerPrincipalForCache(cache, actor, viewerId);
  totalMeetingHours += projectHoursForCache(cache, effViewer, bounds, ctx);
 }

 const roundedMeeting = Math.round(totalMeetingHours * 100) / 100;
 if (canon === 'MEETING_HOURS') return roundedMeeting;
 return Math.round(Math.max(0, totalCapacityHours - totalMeetingHours) * 100) / 100;
}
