// Zero-Leak fail-closed filtrering för kretsar, roller och kontorshistorik i Person-hovringskort & Entitetsvy (T-1887).

import {canonicalPersonIdForRecord} from '../core/entityIdentity.mjs';
import {canViewerSeeDepthTier, partitionPersonRoles} from '../core/entityLens.mjs';

const str = v => (v === null || v === undefined ? '' : String(v));

function extractPeopleArray(peopleInput) {
 if (!peopleInput) return [];
 if (Array.isArray(peopleInput)) return peopleInput;
 if (peopleInput instanceof Map) return [...peopleInput.values()];
 if (typeof peopleInput === 'object') {
  const obj = /** @type {Record<string, unknown>} */ (peopleInput);
  if (Array.isArray(obj.entra)) return obj.entra;
  if (Array.isArray(obj.people)) return obj.people;
  if (Array.isArray(obj.users)) return obj.users;
 }
 return [];
}

/** Hämtar ursprunglig personpost från `ctx.people` för fält som inte ingår i `CanonicalPersonRecord`. */
export function findRawPersonRecord(ctx, canonicalPerson, resolver) {
 for (const item of extractPeopleArray(ctx?.people)) {
  if (!item || typeof item !== 'object') continue;
  if (canonicalPersonIdForRecord(item) === canonicalPerson.canonicalId) return /** @type {Record<string, unknown>} */ (item);
  if (resolver.matchesPerson(item, canonicalPerson.canonicalId)) return /** @type {Record<string, unknown>} */ (item);
 }
 return null;
}

function matchesIdOrPerson(a, b, resolver, viewer = '') {
 const sa = str(a).trim().toLowerCase();
 const sb = str(b).trim().toLowerCase();
 if (!sa || !sb) return false;
 if (sa === sb) return true;
 return resolver.matchesPerson(a, b, viewer ? {viewerPrincipalId: viewer} : undefined);
}

/** Avgör om en krets, roll eller historikpost är konfidentiell/privat. */
export function isConfidentialEntry(entry) {
 if (!entry || typeof entry !== 'object') return false;
 const conf = str(entry.confidentiality).toLowerCase();
 const vis = str(entry.visibility).toLowerCase();
 const part = str(entry.visibilityPartition).toLowerCase();
 return Boolean(
  conf === 'circle_only' ||
   conf === 'private' ||
   vis === 'personal' ||
   vis === 'private' ||
   part === 'private' ||
   entry.confidential === true ||
   entry.isPrivate === true
 );
}

/** Fail-closed kontroll av om betraktaren får se en krets (kräver explicit medlemskap vid konfidentiell krets). */
export function canViewerSeeCircle(circle, viewer, audienceView, resolver) {
 if (!circle || circle.redacted || circle.invisible || circle.accessDenied) return false;
 if (!isConfidentialEntry(circle)) return true;
 if (audienceView || !viewer || circle.isMember === false) return false;
 if (circle.isMember === true) return true;
 const members = Array.isArray(circle.memberIds) ? circle.memberIds : Array.isArray(circle.members) ? circle.members : null;
 if (members) return members.some(mid => matchesIdOrPerson(mid, viewer, resolver, viewer));
 return false;
}

/** Filtrerar kontorshistorik Zero-Leak-säkert (döljer redacted/hidden/invisible samt konfidentiell historik i `audienceView`). */
export function filterVisibleOfficeHistory(person, rawPerson = null, audienceView = false) {
 const p = person && typeof person === 'object' ? /** @type {Record<string, unknown>} */ (person) : {};
 const raw = rawPerson && typeof rawPerson === 'object' ? /** @type {Record<string, unknown>} */ (rawPerson) : null;
 if (raw?.hideOfficeHistory || raw?.officeHistoryRedacted || p.hideOfficeHistory || p.officeHistoryRedacted) return [];
 const list = Array.isArray(raw?.officeHistory) ? raw.officeHistory : Array.isArray(p.officeHistory) ? p.officeHistory : [];
 return list.filter(h => {
  if (!h || typeof h !== 'object') return false;
  const entry = /** @type {Record<string, unknown>} */ (h);
  if (entry.redacted || entry.hidden || entry.invisible || entry.accessDenied) return false;
  if (isConfidentialEntry(entry) && (audienceView || entry.isMember === false)) return false;
  return true;
 });
}

/** Filtrerar aktiva roller Zero-Leak-säkert via `partitionPersonRoles` och `canViewerSeeDepthTier`. */
export function filterVisiblePersonRoles(person, ctx, resolver) {
 const audienceView = Boolean(ctx?.audienceView);
 const viewer = str(ctx?.viewerPrincipalId).trim();
 const tierCtx = {
  viewerPrincipalId: viewer,
  directory: /** @type {import('../types/core.d.mts').PrincipalDirectoryLike | null} */ (ctx?.directory || null),
  resolver,
  subjectPersonId: person.canonicalId,
  placeId: person.officeId ? `office:${person.officeId}` : null,
  audienceView
 };
 const {activeRoles} = partitionPersonRoles(Array.isArray(ctx?.roles) ? ctx.roles : [], person.canonicalId, {
  resolver,
  now: /** @type {number | string | undefined} */ (ctx?.now)
 });
 return activeRoles
  .filter(r => {
   if (!r || r.redacted || r.invisible || r.accessDenied) return false;
   if (isConfidentialEntry(r) && !canViewerSeeCircle(r, viewer, audienceView, resolver)) return false;
   return canViewerSeeDepthTier(r.depthTier || 'standard', tierCtx);
  })
  .slice(0, 4);
}

/** Returnerar fail-closed Zero-Leak-filtrerade kretsar/grupper och korskollar strängnamn mot `ctx.circles`. */
export function resolveVisiblePersonCircles(person, rawPerson, ctx, resolver) {
 const audienceView = Boolean(ctx?.audienceView);
 const viewer = str(ctx?.viewerPrincipalId).trim();
 const seen = new Set();
 /** @type {Array<{name: string, entityKey: string, confidential: boolean}>} */
 const out = [];

 const ctxCircleById = new Map();
 const ctxCircleByName = new Map();
 const ctxCircles = Array.isArray(ctx?.circles) ? ctx.circles : [];
 for (const item of ctxCircles) {
  if (!item || typeof item !== 'object') continue;
  const c = /** @type {Record<string, unknown>} */ (item);
  for (const key of [c.id, c.uuid, c.entityKey]) {
   const k = str(key).trim().toLowerCase();
   if (k) ctxCircleById.set(k, c);
  }
  for (const nm of [c.name, c.title, c.label]) {
   const n = str(nm).trim().toLowerCase();
   if (n) ctxCircleByName.set(n, c);
  }
 }

 const mergeCircleMeta = (c, meta) => {
  if (!meta) return c;
  return {
   ...meta,
   ...c,
   confidentiality: c.confidentiality || meta.confidentiality,
   visibility: c.visibility || meta.visibility,
   visibilityPartition: c.visibilityPartition || meta.visibilityPartition,
   confidential: Boolean(c.confidential || meta.confidential),
   isPrivate: Boolean(c.isPrivate || meta.isPrivate),
   redacted: Boolean(c.redacted || meta.redacted),
   invisible: Boolean(c.invisible || meta.invisible),
   accessDenied: Boolean(c.accessDenied || meta.accessDenied),
   memberIds: c.memberIds ?? meta.memberIds,
   members: c.members ?? meta.members,
   isMember: c.isMember !== undefined ? c.isMember : meta.isMember
  };
 };

 const pushCircle = item => {
  if (!item) return;
  if (typeof item === 'string') {
   const name = item.trim();
   if (!name) return;
   const low = name.toLowerCase();
   const meta = ctxCircleById.get(low) || ctxCircleByName.get(low) || null;
   if (meta && !canViewerSeeCircle(meta, viewer, audienceView, resolver)) return;
   const resolvedName = str(meta?.name || meta?.title || name).trim();
   if (!resolvedName || seen.has(resolvedName.toLowerCase())) return;
   seen.add(resolvedName.toLowerCase());
   const entityKey = str(meta?.entityKey || (meta?.uuid || meta?.id ? `circle:${str(meta.uuid || meta.id)}` : ''));
   out.push({name: resolvedName, entityKey, confidential: isConfidentialEntry(meta)});
   return;
  }
  if (typeof item !== 'object') return;
  const rawC = /** @type {Record<string, unknown>} */ (item);
  const meta =
   ctxCircleById.get(str(rawC.id).trim().toLowerCase()) ||
   ctxCircleById.get(str(rawC.uuid).trim().toLowerCase()) ||
   ctxCircleById.get(str(rawC.entityKey).trim().toLowerCase()) ||
   ctxCircleByName.get(
    str(rawC.name || rawC.title || rawC.label)
     .trim()
     .toLowerCase()
   ) ||
   null;
  const c = mergeCircleMeta(rawC, meta);
  if (!canViewerSeeCircle(c, viewer, audienceView, resolver)) return;
  const name = str(c.name || c.title || c.label || c.id).trim();
  if (!name || seen.has(name.toLowerCase())) return;
  seen.add(name.toLowerCase());
  const entityKey = str(c.entityKey || (c.uuid || c.id ? `circle:${str(c.uuid || c.id)}` : ''));
  out.push({name, entityKey, confidential: isConfidentialEntry(c)});
 };

 for (const src of [rawPerson?.circles, rawPerson?.groups]) {
  if (Array.isArray(src)) {
   for (const item of src) pushCircle(item);
  }
 }

 for (const c of ctxCircles) {
  if (!c || typeof c !== 'object') continue;
  const members = Array.isArray(c.memberIds) ? c.memberIds : Array.isArray(c.members) ? c.members : null;
  if (members && members.some(m => matchesIdOrPerson(m, person.canonicalId, resolver))) pushCircle(c);
 }
 return out.slice(0, 6);
}
