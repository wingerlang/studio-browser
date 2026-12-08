// Kanonisk entitetsadressering (`EntityKey`) och fail-closed personidentitetsupplösning (`T-1841`).
// Förenar Entra-GUID, C3 userId (`5` / `u:5`), principalId och e-post utan falska dubbletträffar.
// Ren webbläsarkompatibel ESM utan `node:*`-beroenden (< 350 rader, 0 `any`).

import {parseGraphRefToken} from '../protocol/graphRefs.mjs';

/** @typedef {import('../types/core.d.mts').EntityKind} EntityKind */
/** @typedef {import('../types/core.d.mts').EntityKey} EntityKey */
/** @typedef {import('../types/core.d.mts').ParsedEntityKey} ParsedEntityKey */
/** @typedef {import('../types/core.d.mts').CanonicalPersonRecord} CanonicalPersonRecord */
/** @typedef {import('../types/core.d.mts').PersonIdentityResolution} PersonIdentityResolution */
/** @typedef {import('../types/core.d.mts').PersonIdentityResolver} PersonIdentityResolver */

/** @type {readonly EntityKind[]} */
export const ENTITY_KINDS = Object.freeze(['person', 'place', 'circle', 'event']);

const CONTROL_OR_SPACE_RE = /[\u0000-\u001f\u007f\s]/;
const CONTROL_CHAR_RE = /[\u0000-\u001f\u007f]/;

export const SWEDISH_ROLE_LABELS = Object.freeze({
 consultant: 'Konsult',
 office_manager: 'Kontorschef',
 consultant_manager: 'Konsultchef',
 manager: 'Chef',
 seller: 'Säljare',
 sales: 'Säljare',
 hr_recruiting: 'HR/Rekrytering',
 hr_partner: 'HR-partner',
 hr: 'HR',
 region_manager: 'Regionschef',
 superadmin: 'Superadmin',
 admin: 'Administratör',
 member: 'Medarbetare',
 amo: 'Arbetsmiljöombud (AMO)'
});

/** Översätter tekniska rollnycklar (`consultant`, `office_manager` m.fl.) till svenska etiketter. @param {unknown} raw @returns {string | null} */
export function translateSwedishRoleLabel(raw) {
 const clean = cleanOptionalString(raw);
 if (!clean) return null;
 return SWEDISH_ROLE_LABELS[clean.toLowerCase()] || clean;
}

function foldText(raw) {
 return String(raw ?? '')
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLowerCase()
  .trim();
}

function cleanOptionalString(raw) {
 if (raw === null || raw === undefined) return null;
 const str = String(raw).trim();
 if (!str || CONTROL_CHAR_RE.test(str)) return null;
 return str;
}

/**
 * Tolkar en entitetsnyckel i formatet `<kind>:<id>` (`person:...`, `place:...`, `circle:...`, `event:...`).
 * Returnerar `null` vid ogiltigt format eller otillåtna styrtecken.
 * @param {unknown} raw
 * @returns {ParsedEntityKey | null}
 */
export function parseEntityKey(raw) {
 if (typeof raw !== 'string') return null;
 const trimmed = raw.trim();
 if (!trimmed || CONTROL_OR_SPACE_RE.test(trimmed)) return null;
 const colonIdx = trimmed.indexOf(':');
 if (colonIdx <= 0) return null;
 const rawKind = trimmed.slice(0, colonIdx).toLowerCase();
 if (!ENTITY_KINDS.includes(/** @type {EntityKind} */ (rawKind))) return null;
 const kind = /** @type {EntityKind} */ (rawKind);
 const id = trimmed.slice(colonIdx + 1);
 if (!id || id.startsWith(':')) return null;

 /** @type {ParsedEntityKey['subKind']} */
 let subKind = null;
 if (kind === 'place') {
  if (id === 'company') subKind = 'company';
  else if (id.startsWith('office:') && id.length > 7) subKind = 'office';
  else if (id.startsWith('region:') && id.length > 7) subKind = 'region';
  else subKind = 'custom';
 }

 return {
  kind,
  id,
  key: /** @type {EntityKey} */ (`${kind}:${id}`),
  ...(subKind ? {subKind} : {})
 };
}

/**
 * Formaterar och validerar en kanonisk `EntityKey`.
 * @param {EntityKind} kind
 * @param {string | number} id
 * @returns {EntityKey}
 */
export function formatEntityKey(kind, id) {
 if (!ENTITY_KINDS.includes(kind)) {
  throw new TypeError(`Ogiltig entitetstyp "${String(kind)}".`);
 }
 const cleanId = String(id ?? '').trim();
 if (!cleanId || CONTROL_OR_SPACE_RE.test(cleanId) || cleanId.startsWith(':')) {
  throw new TypeError(`Ogiltigt entitets-ID för "${kind}".`);
 }
 return /** @type {EntityKey} */ (`${kind}:${cleanId}`);
}

function normalizeUserIdPair(rawUserId) {
 const clean = cleanOptionalString(rawUserId);
 if (!clean) return {bare: null, prefixed: null};
 if (clean.startsWith('u:') && clean.length > 2) {
  return {bare: clean.slice(2), prefixed: clean};
 }
 return {bare: clean, prefixed: `u:${clean}`};
}

/**
 * Returnerar kanoniskt person-ID i deterministisk prioriteringsordning:
 * `entraId` -> `principalId` (`u:<id>`) -> `userId` (`u:<id>`) -> `id` -> `email`.
 * @param {Record<string, unknown> | null | undefined} raw
 * @returns {string | null}
 */
export function canonicalPersonIdForRecord(raw) {
 if (!raw || typeof raw !== 'object') return null;
 const entraId = cleanOptionalString(raw.entraId ?? raw.entra_id);
 if (entraId) return entraId;
 const principalId = cleanOptionalString(raw.principalId ?? raw.principal_id);
 if (principalId) return principalId;
 const userPair = normalizeUserIdPair(raw.userId ?? raw.user_id);
 if (userPair.prefixed) return userPair.prefixed;
 const fallbackId = cleanOptionalString(raw.id);
 if (fallbackId) return /^\d+$/.test(fallbackId) ? `u:${fallbackId}` : fallbackId;
 const email = cleanOptionalString(raw.email ?? raw.mail);
 return email ? email.toLowerCase() : null;
}

function extractRawPeopleList(catalogOrPeople) {
 if (!catalogOrPeople) return [];
 if (Array.isArray(catalogOrPeople)) return catalogOrPeople;
 if (catalogOrPeople instanceof Map) return [...catalogOrPeople.values()];
 if (typeof catalogOrPeople === 'object') {
  if (Array.isArray(catalogOrPeople.entra)) return catalogOrPeople.entra;
  if (Array.isArray(catalogOrPeople.people)) return catalogOrPeople.people;
  if (Array.isArray(catalogOrPeople.users)) return catalogOrPeople.users;
 }
 return [];
}

function normalizePersonRecord(raw) {
 if (!raw || typeof raw !== 'object') return null;
 const canonicalId = canonicalPersonIdForRecord(raw);
 if (!canonicalId) return null;

 const entraId = cleanOptionalString(raw.entraId ?? raw.entra_id);
 const rawPrincipal = cleanOptionalString(raw.principalId ?? raw.principal_id);
 const rawId = cleanOptionalString(raw.id);
 const explicitUser = cleanOptionalString(raw.userId ?? raw.user_id);
 const idLooksNumericOrUser = Boolean(rawId && (/^\d+$/.test(rawId) || rawId.startsWith('u:')));
 const userPair = normalizeUserIdPair(explicitUser || (rawPrincipal?.startsWith('u:') ? rawPrincipal : idLooksNumericOrUser ? rawId : null));
 const principalId = rawPrincipal || userPair.prefixed || (canonicalId.startsWith('u:') ? canonicalId : null);

 const email = cleanOptionalString(raw.email ?? raw.mail)?.toLowerCase() ?? null;
 const displayName = cleanOptionalString(raw.displayName ?? raw.name ?? raw.title) || email || canonicalId;
 const firstName = displayName.split(/\s+/).filter(Boolean)[0] || displayName;
 const rawHandle = cleanOptionalString(raw.handle)?.replace(/^@+/, '') || '';
 const handle = rawHandle || foldText(firstName).replace(/[^a-z0-9_.-]/g, '') || canonicalId;

 const aliasSet = new Set();
 const addAlias = val => {
  const clean = cleanOptionalString(val);
  if (!clean) return;
  aliasSet.add(clean);
  aliasSet.add(clean.toLowerCase());
 };
 addAlias(canonicalId);
 addAlias(entraId);
 addAlias(principalId);
 addAlias(userPair.bare);
 addAlias(userPair.prefixed);
 addAlias(rawId);
 if (email) {
  addAlias(email);
  addAlias(`email:${email}`);
 }
 if (Array.isArray(raw.aliases)) {
  for (const extra of raw.aliases) addAlias(extra);
 }

 const officeRaw = raw.office && typeof raw.office === 'object' ? /** @type {Record<string, unknown>} */ (raw.office) : null;
 const officeId = cleanOptionalString(raw.officeId ?? raw.office_id ?? officeRaw?.id);
 const officeName = cleanOptionalString(raw.officeName ?? raw.officeLocation ?? (typeof raw.office === 'string' ? raw.office : officeRaw?.name));
 const jobTitle = translateSwedishRoleLabel(raw.roleLabel ?? raw.role_label ?? raw.jobTitle ?? raw.role);
 const department = cleanOptionalString(raw.department);
 const managerId = cleanOptionalString(raw.managerId ?? raw.manager_id);
 const hiredAt = cleanOptionalString(raw.hiredAt ?? raw.hired_at ?? raw.employmentStartDate);
 const rawHistory = Array.isArray(raw.officeHistory ?? raw.office_history) ? (raw.officeHistory ?? raw.office_history) : [];
 const officeHistory = rawHistory
  .filter(h => h && typeof h === 'object' && (h.officeName || h.office_name))
  .map(h => ({
   officeId: cleanOptionalString(h.officeId ?? h.office_id),
   officeName: String(h.officeName ?? h.office_name),
   startsAt: cleanOptionalString(h.startsAt ?? h.starts_at),
   endsAt: cleanOptionalString(h.endsAt ?? h.ends_at),
   role: translateSwedishRoleLabel(h.role)
  }));

 return {
  canonicalId,
  entityKey: formatEntityKey('person', canonicalId),
  aliases: [...aliasSet],
  entraId,
  userId: userPair.bare,
  principalId,
  email,
  handle,
  displayName,
  officeId,
  officeName,
  jobTitle,
  department,
  managerId,
  hiredAt,
  officeHistory
 };
}

function unwrapPersonQueryToken(refOrId) {
 if (!refOrId) return {token: '', fromEntraRef: false, isHandleOnly: false};
 if (typeof refOrId === 'object') {
  const rec = /** @type {Record<string, unknown>} */ (refOrId);
  const candidate = canonicalPersonIdForRecord(rec) || cleanOptionalString(rec.canonicalId ?? rec.entityKey ?? rec.handle);
  return unwrapPersonQueryToken(candidate || '');
 }
 const raw = cleanOptionalString(refOrId);
 if (!raw) return {token: '', fromEntraRef: false, isHandleOnly: false};

 const parsedEntity = parseEntityKey(raw);
 if (parsedEntity) {
  if (parsedEntity.kind !== 'person') return {token: '', fromEntraRef: false, isHandleOnly: false};
  return {token: parsedEntity.id, fromEntraRef: false, isHandleOnly: false};
 }

 if (raw.startsWith('[[ref:entra:') || raw.startsWith('ref:entra:')) {
  const parsed = parseGraphRefToken(raw);
  if (parsed?.kind === 'entra' && parsed.entraId) {
   return {token: parsed.entraId, fromEntraRef: true, isHandleOnly: false};
  }
  return {token: '', fromEntraRef: true, isHandleOnly: false};
 }

 if (raw.startsWith('@')) {
  return {token: raw.slice(1).trim(), fromEntraRef: false, isHandleOnly: true};
 }

 return {token: raw, fromEntraRef: false, isHandleOnly: false};
}

/**
 * Skapar en fail-closed identitetsupplösare för personer som förenar Entra-GUID,
 * C3 user_id (`5`, `u:5`), principalId och e-postadress utan att gissa vid dubblettnamn.
 * @param {unknown} [people]
 * @returns {PersonIdentityResolver}
 */
export function createPersonIdentityResolver(people = []) {
 /** @type {CanonicalPersonRecord[]} */
 const records = [];
 /** @type {Map<string, CanonicalPersonRecord>} */
 const byCanonical = new Map();
 /** @type {Map<string, Set<CanonicalPersonRecord>>} */
 const aliasBuckets = new Map();
 /** @type {Map<string, Set<CanonicalPersonRecord>>} */
 const handleBuckets = new Map();

 const addToBucket = (map, key, rec) => {
  const clean = cleanOptionalString(key);
  if (!clean) return;
  let set = map.get(clean);
  if (!set) {
   set = new Set();
   map.set(clean, set);
  }
  set.add(rec);
 };

 for (const raw of extractRawPeopleList(people)) {
  const rec = normalizePersonRecord(raw);
  if (!rec) continue;
  if (byCanonical.has(rec.canonicalId)) continue;
  byCanonical.set(rec.canonicalId, rec);
  records.push(rec);

  for (const alias of rec.aliases) {
   addToBucket(aliasBuckets, alias, rec);
   addToBucket(aliasBuckets, alias.toLowerCase(), rec);
  }

  const foldedHandle = foldText(rec.handle);
  if (foldedHandle) addToBucket(handleBuckets, foldedHandle, rec);
  const firstWord = foldText(rec.displayName.split(/\s+/).filter(Boolean)[0] || '');
  if (firstWord) addToBucket(handleBuckets, firstWord, rec);
 }

 const frozenRecords = Object.freeze(records);

 /** @type {PersonIdentityResolver['resolve']} */
 function resolve(refOrId, {allowUniqueHandle = false, viewerPrincipalId = null} = {}) {
  const {token, isHandleOnly} = unwrapPersonQueryToken(refOrId);
  if (!token) return {ok: false, reason: 'missing', candidates: []};

  if (token.toLowerCase() === 'me') {
   const cleanViewer = cleanOptionalString(viewerPrincipalId);
   if (!cleanViewer) return {ok: false, reason: 'missing', candidates: []};
   const res = resolve(cleanViewer, {allowUniqueHandle: false});
   return res.ok ? {ok: true, person: res.person, matchedBy: 'me'} : res;
  }

  if (!isHandleOnly) {
   const bucket = aliasBuckets.get(token) || aliasBuckets.get(token.toLowerCase());
   if (bucket && bucket.size === 1) {
    const [only] = bucket;
    return {ok: true, person: only, matchedBy: 'alias'};
   }
   if (bucket && bucket.size > 1) {
    return {ok: false, reason: 'ambiguous', candidates: [...bucket]};
   }
  }

  if (allowUniqueHandle || isHandleOnly) {
   const hBucket = handleBuckets.get(foldText(token));
   if (hBucket && hBucket.size === 1 && allowUniqueHandle) {
    const [only] = hBucket;
    return {ok: true, person: only, matchedBy: 'handle'};
   }
   if (hBucket && hBucket.size > 1) {
    return {ok: false, reason: 'ambiguous', candidates: [...hBucket]};
   }
  }

  return {ok: false, reason: 'missing', candidates: []};
 }

 /** @type {PersonIdentityResolver['matchesPerson']} */
 function matchesPerson(a, b, opts = {}) {
  const resA = resolve(a, opts);
  const resB = resolve(b, opts);
  if (!resA.ok || !resB.ok) return false;
  return resA.person.canonicalId === resB.person.canonicalId;
 }

 /** @type {PersonIdentityResolver['canonicalIdFor']} */
 function canonicalIdFor(refOrId, opts = {}) {
  const res = resolve(refOrId, opts);
  return res.ok ? res.person.canonicalId : null;
 }

 /** @type {PersonIdentityResolver['aliasesFor']} */
 function aliasesFor(refOrId) {
  const res = resolve(refOrId);
  return res.ok ? [...res.person.aliases] : [];
 }

 return {
  resolve,
  matchesPerson,
  canonicalIdFor,
  aliasesFor,
  list: () => frozenRecords
 };
}
