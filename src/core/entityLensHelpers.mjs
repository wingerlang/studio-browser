// Hjälpare för EntityLens: depthTier-utvärdering, temporala roller och plats-hierarkiarv (`T-1832`).
// Ren webbläsarkompatibel ESM utan `node:*`-beroenden (< 300 rader, 0 `any`).

import {parseEntityKey} from './entityIdentity.mjs';
import {expandPrincipalIds} from './securityAccess.mjs';

/** @type {readonly import('../types/core.d.mts').EntityDepthTier[]} */
export const ENTITY_DEPTH_TIERS = Object.freeze(['standard', 'self_or_manager', 'elevated:manager', 'elevated:hr', 'elevated:amo', 'personal']);

const SUPER_ROLES = new Set(['role:superadmin', 'role:admin']);
const MANAGER_SCOPED_ROLES = new Set(['role:office_manager', 'role:consultant_manager', 'role:manager']);
const MANAGER_REGION_ROLES = new Set(['role:region_manager']);
const HR_SCOPED_ROLES = new Set(['role:hr_recruiting', 'role:hr']);

/**
 * @param {number | string} [now]
 */
function stockholmDateIso(now = Date.now()) {
 const ms = typeof now === 'string' ? Date.parse(now) : Number(now);
 const d = Number.isFinite(ms) ? new Date(ms) : new Date();
 return new Intl.DateTimeFormat('en-CA', {timeZone: 'Europe/Stockholm', year: 'numeric', month: '2-digit', day: '2-digit'}).format(d);
}

export function normalizeScopeId(raw) {
 const s = String(raw || '').trim();
 return s.startsWith('place:') ? s.slice(6) : s;
}

function hasScopedPrivilege(expanded, roleKeys, scopedRoles, regionRoles, placeId, parentPlaceIds = []) {
 for (const sr of SUPER_ROLES) {
  if (expanded.has(sr)) return true;
 }
 for (const rk of roleKeys) {
  if (expanded.has(`assignment:company:${rk}`)) return true;
 }
 const targetScope = normalizeScopeId(placeId);
 const allowedScopes = new Set([targetScope, ...parentPlaceIds.map(normalizeScopeId)].filter(Boolean));

 if (targetScope) {
  for (const rk of roleKeys) {
   for (const scope of allowedScopes) {
    if (expanded.has(`assignment:${scope}:${rk}`)) return true;
   }
  }
  const hasRegionRole = [...regionRoles].some(r => expanded.has(r));
  if (hasRegionRole && [...allowedScopes].some(s => s.startsWith('region:') && expanded.has(s))) {
   return true;
  }
  const hasOfficeRole = [...scopedRoles].some(r => expanded.has(r)) || roleKeys.some(rk => expanded.has(`role:${rk}`));
  return hasOfficeRole && expanded.has(targetScope);
 }

 if ([...scopedRoles, ...regionRoles].some(r => expanded.has(r))) return true;
 for (const id of expanded) {
  if (roleKeys.some(rk => id.startsWith('assignment:') && id.endsWith(`:${rk}`))) return true;
 }
 return false;
}

export function evaluateDepthTierWithoutAudience(tier, ctx) {
 if (!tier || tier === 'standard') return true;
 const viewer = String(ctx?.viewerPrincipalId || '').trim();
 if (!viewer) return false;
 const expanded = expandPrincipalIds(ctx?.directory || null, viewer);
 if (!expanded.has('authenticated')) return false;

 const resolver = ctx?.resolver || null;
 const matches = (a, b) => (a && b ? (resolver ? resolver.matchesPerson(a, b, {viewerPrincipalId: viewer}) : String(a) === String(b)) : false);
 const isSelf = matches(viewer, ctx?.subjectPersonId);
 const isOwner = matches(viewer, ctx?.ownerPrincipalId);
 if (tier === 'personal') return isOwner;

 const placeId = ctx?.placeId || null;
 const parents = Array.isArray(ctx?.parentPlaceIds) ? ctx.parentPlaceIds : [];
 const isManager = hasScopedPrivilege(expanded, ['office_manager', 'consultant_manager'], MANAGER_SCOPED_ROLES, MANAGER_REGION_ROLES, placeId, parents);
 const isHr = hasScopedPrivilege(expanded, ['hr_partner', 'hr_recruiting'], HR_SCOPED_ROLES, new Set(), placeId, parents);
 const isAmo = hasScopedPrivilege(expanded, ['amo', 'hr_partner'], new Set(), new Set(), placeId, parents);

 if (tier === 'elevated:manager') return isManager;
 if (tier === 'elevated:hr') return isHr;
 if (tier === 'elevated:amo') return isAmo || isManager || isHr;
 if (tier === 'self_or_manager') return isSelf || isManager || isHr;
 return false;
}

/**
 * Avgör fail-closed om en betraktare får se ett block/dokument i givet `depthTier`.
 * I `audienceView: true` är enbart `'standard'` synligt (`0 bytes` läcka).
 * @param {string | undefined | null} tier
 * @param {Record<string, unknown>} [ctx]
 * @returns {boolean}
 */
export function canViewerSeeDepthTier(tier, ctx = {}) {
 if (tier === undefined || tier === null || tier === '') return true;
 if (!ENTITY_DEPTH_TIERS.includes(/** @type {import('../types/core.d.mts').EntityDepthTier} */ (tier))) return false;
 const resolvedTier = /** @type {import('../types/core.d.mts').EntityDepthTier} */ (tier);
 if (resolvedTier === 'standard') return true;
 if (ctx?.audienceView) return false;
 return evaluateDepthTierWithoutAudience(resolvedTier, ctx);
}

/**
 * Delar upp en persons rolltilldelningar i aktiva, historiska och kommande baserat på `Europe/Stockholm`.
 * @param {readonly import('../types/core.d.mts').EntityRoleAssignment[]} roles
 * @param {unknown} personOrId
 * @param {{ resolver?: import('../types/core.d.mts').PersonIdentityResolver | null, now?: number | string }} [opts]
 */
export function partitionPersonRoles(roles = [], personOrId, {resolver = null, now = Date.now()} = {}) {
 const today = stockholmDateIso(now);
 const activeRoles = [];
 const historicalRoles = [];
 const upcomingRoles = [];
 for (const role of Array.isArray(roles) ? roles : []) {
  if (!role || !role.personId) continue;
  const matches = resolver ? resolver.matchesPerson(role.personId, personOrId) : String(role.personId) === String(personOrId);
  if (!matches) continue;
  const start = role.startsAt ? String(role.startsAt).slice(0, 10) : '';
  const end = role.endsAt ? String(role.endsAt).slice(0, 10) : '';
  if (end && end < today) historicalRoles.push(role);
  else if (start && start > today) upcomingRoles.push(role);
  else activeRoles.push(role);
 }
 activeRoles.sort((a, b) => String(b.startsAt || '').localeCompare(String(a.startsAt || '')));
 historicalRoles.sort((a, b) => String(b.endsAt || '').localeCompare(String(a.endsAt || '')));
 upcomingRoles.sort((a, b) => String(a.startsAt || '').localeCompare(String(b.startsAt || '')));
 return {today, activeRoles, historicalRoles, upcomingRoles};
}

export function normalizePlacesMap(placesInput) {
 /** @type {Map<string, Record<string, unknown> & { entityKey: import('../types/core.d.mts').EntityKey, id: string, parentPlaceKey: string | null }>} */
 const map = new Map();
 const entries = Array.isArray(placesInput)
  ? placesInput
  : placesInput instanceof Map
    ? [...placesInput.values()]
    : placesInput && typeof placesInput === 'object'
      ? Object.values(placesInput)
      : [];
 for (const rawPl of entries) {
  if (!rawPl || typeof rawPl !== 'object') continue;
  const pl = /** @type {Record<string, unknown>} */ (rawPl);
  const rawKey = String(pl.entityKey || (String(pl.id || '').startsWith('place:') ? pl.id : `place:${pl.id}`)).trim();
  const parsed = parseEntityKey(rawKey);
  if (!parsed || parsed.kind !== 'place') continue;
  const parentKey = pl.parentPlaceId ? (String(pl.parentPlaceId).startsWith('place:') ? String(pl.parentPlaceId) : `place:${pl.parentPlaceId}`) : null;
  map.set(parsed.key, {...pl, entityKey: parsed.key, id: parsed.id, parentPlaceKey: parentKey});
 }
 return map;
}

/**
 * Löser plats-hierarki med cykelskydd (`Kontor -> Region -> Bolaget`).
 * @param {string} placeKeyOrId
 * @param {unknown} placesInput
 */
export function resolvePlaceHierarchy(placeKeyOrId, placesInput) {
 const placesMap = placesInput instanceof Map ? placesInput : normalizePlacesMap(placesInput);
 const startKey = String(placeKeyOrId || '').startsWith('place:') ? String(placeKeyOrId) : `place:${placeKeyOrId}`;
 const chain = [];
 const visited = new Set();
 let curKey = startKey;
 while (curKey && !visited.has(curKey)) {
  visited.add(curKey);
  const pl = placesMap.get(curKey);
  if (!pl) break;
  chain.push(pl);
  curKey = pl.parentPlaceKey || '';
 }
 return chain;
}

/**
 * Samlar lokala dokument först och ärver därefter icke-åsidosatta dokument uppifrån (`Bolaget -> Region -> Kontor`).
 * @param {string} placeKeyOrId
 * @param {unknown} placesInput
 * @param {readonly import('../types/core.d.mts').EntityDocumentRef[]} documents
 */
export function resolveInheritedPlaceDocs(placeKeyOrId, placesInput, documents = []) {
 const chain = resolvePlaceHierarchy(placeKeyOrId, placesInput);
 const resolved = [];
 const overriddenKeys = new Set();
 chain.forEach((place, depth) => {
  const scopeKeys = new Set([place.entityKey, place.id, normalizeScopeId(place.entityKey)]);
  for (const doc of Array.isArray(documents) ? documents : []) {
   if (!doc) continue;
   const docTarget = String(doc.entityKey || doc.placeId || '').trim();
   if (!scopeKeys.has(docTarget) && !scopeKeys.has(normalizeScopeId(docTarget))) continue;
   const ovKey = doc.overrideKey ? `${doc.slot || ''}:${doc.overrideKey}` : null;
   if (depth > 0 && ovKey && overriddenKeys.has(ovKey)) continue;
   if (ovKey) overriddenKeys.add(ovKey);
   resolved.push({...doc, inheritedFrom: depth > 0 ? {entityKey: place.entityKey, title: String(place.title || place.name || place.id)} : null});
  }
 });
 return {chain, docs: resolved};
}

/** Avgör om en pluggbar entitetsvy-modul (`equipment`, `amo` m.fl.) är aktiverad. */
export function isEntityModuleEnabled(moduleId, enabledModules) {
 if (!moduleId || enabledModules === null || enabledModules === undefined) return true;
 if (Array.isArray(enabledModules)) return enabledModules.includes(moduleId);
 if (typeof enabledModules === 'object') return /** @type {Record<string, unknown>} */ (enabledModules)[moduleId] !== false;
 return true;
}

/** Letar upp närmaste delade registerdokument (t.ex. Utrustningsark) för platsen eller bolaget. */
export function findSharedRegisterDocument(documents, slot, officeId) {
 const list = Array.isArray(documents) ? documents : [];
 const targetKey = officeId ? `place:office:${String(officeId).replace(/^office:/, '')}` : '';
 return (
  list.find(d => d && d.slot === slot && (!targetKey || String(d.entityKey || d.placeId || '') === targetKey)) || list.find(d => d && d.slot === slot) || null
 );
}

/** Infogar pluggbara externa modulblock från `ctx.extraBlocks` för vald entitetstyp. */
export function mergeCustomEntityBlocks(rawBlocks, kind, extraBlocks) {
 if (!Array.isArray(extraBlocks) || extraBlocks.length === 0) return rawBlocks;
 const extra = extraBlocks.filter(b => b && (!Array.isArray(b.entityKinds) || b.entityKinds.includes(kind)));
 return extra.length > 0 ? [...rawBlocks, ...extra] : rawBlocks;
}

export function collectEventDocuments(events, documents) {
 const out = [];
 const seen = new Set();
 const pushDoc = (rawDoc, ev) => {
  if (!rawDoc || typeof rawDoc !== 'object') return;
  const id = String(rawDoc.id || rawDoc.docId || rawDoc.roomId || rawDoc.uuid || '').trim();
  const dedupeKey = id || String(rawDoc.title || '');
  if (!dedupeKey || seen.has(dedupeKey)) return;
  seen.add(dedupeKey);
  out.push({
   ...rawDoc,
   id: id || dedupeKey,
   homeKind: rawDoc.homeKind || 'event',
   homeLabel: rawDoc.homeLabel || ev?.title || null,
   confidentiality: rawDoc.confidentiality || rawDoc.circleConfidentiality || ev?.circleConfidentiality || undefined,
   isMember: rawDoc.circleMember ?? rawDoc.isMember ?? (ev?.circleConfidentiality === 'circle_only' ? ev?.circleMember === true : undefined),
   ownerPrincipalId: rawDoc.ownerPrincipalId ?? ev?.ownerPrincipalId ?? null
  });
 };
 for (const ev of Array.isArray(events) ? events : []) {
  if (!ev || typeof ev !== 'object') continue;
  const evKeys = new Set([ev.entityKey, ev.uuid, ev.id, ev.uuid ? `event:${ev.uuid}` : '', ev.id ? `event:${ev.id}` : ''].filter(Boolean).map(String));
  for (const list of [ev.facets, ev.documents, ev.concept_documents]) {
   if (Array.isArray(list)) for (const d of list) pushDoc(d, ev);
  }
  for (const doc of Array.isArray(documents) ? documents : []) {
   if (!doc) continue;
   const matchKeys = [doc.eventUuid, doc.eventId, doc.entityKey].filter(Boolean).map(String);
   if (matchKeys.some(k => evKeys.has(k))) pushDoc(doc, ev);
  }
 }
 return out;
}

export function mergeUniqueDocs(...lists) {
 const out = [];
 const seen = new Set();
 for (const list of lists) {
  for (const doc of Array.isArray(list) ? list : []) {
   if (!doc) continue;
   const key = String(doc.id || doc.docId || doc.roomId || doc.uuid || doc.title || '');
   if (!key || seen.has(key)) continue;
   seen.add(key);
   out.push(doc);
  }
 }
 return out;
}
