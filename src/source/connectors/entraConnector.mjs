// Entra System-Source connector: synkar användare/organisation via Microsoft Graph Delta
// till Concept | Source (`src_entra`) och löser traverserbara graf-referenser som
// `@Roger.KC`, `@Roger.team`, `@offices` och `@offices.Malmö.people`.
// Ren ESM utan Node-beroenden så både server och webbläsare kan importera samma logik.

import {applySourceOp, createSourceState} from '../model.mjs';

function isGuestActor(actor) {
 if (!actor) return true;
 if (actor.role === 'guest' || actor.isGuest === true) return true;
 if (actor.via === 'name') return true;
 return String(actor.id || '').startsWith('g:');
}

export const ENTRA_SOURCE_ID = 'src_entra';
export const ENTRA_BLOCKED_LABEL = '🔒 Intern data';

function foldKey(s) {
 return String(s || '')
  .trim()
  .toLowerCase()
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .replace(/\s+/g, '');
}

function slugHandle(raw) {
 return String(raw || '')
  .trim()
  .replace(/^@+/, '')
  .replace(/[^a-zA-Z0-9åäöÅÄÖ_.-]/g, '')
  .replace(/\.+/g, '.');
}

function stableId(seed) {
 return `ent_${String(seed || '')
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, '_')
  .replace(/^_+|_+$/g, '')
  .slice(0, 48)}`;
}

function firstArray(v) {
 if (Array.isArray(v)) return v.map(x => String(x || '').trim()).filter(Boolean);
 if (typeof v === 'string' && v.trim()) {
  return v
   .split(/[,;]+/)
   .map(x => x.trim())
   .filter(Boolean);
 }
 return [];
}

/**
 * Normaliserar en Entra/Graph-användare till ett Source-objekt (`kind: 'person'`, `visibility: 'org'`).
 */
export function normalizeEntraUser(raw, {sourceId = ENTRA_SOURCE_ID, connectorId = 'entra', now = Date.now()} = {}) {
 if (!raw || typeof raw !== 'object') return null;
 const externalBase = raw.id || raw.userPrincipalName || raw.mail || raw.email || raw.displayName;
 if (!externalBase) return null;

 const displayName = String(raw.displayName || [raw.givenName, raw.surname].filter(Boolean).join(' ') || externalBase).trim();
 const mail = String(raw.mail || raw.email || raw.userPrincipalName || '').trim();
 const upn = String(raw.userPrincipalName || mail || '').trim();
 const office = String(raw.officeLocation || raw.office || raw.city || '').trim();
 const department = String(raw.department || raw.dept || '').trim();
 const jobTitle = String(raw.jobTitle || raw.role || raw.title || '').trim();
 const team = String(raw.team || department || '').trim();
 const managerRef =
  typeof raw.manager === 'object' && raw.manager
   ? raw.manager.mail || raw.manager.userPrincipalName || raw.manager.displayName || raw.manager.id || ''
   : String(raw.managerEmail || raw.managerUpn || raw.managerId || raw.manager || '').trim();
 const kcRef = String(raw.kc || raw.KC || raw.kcEmail || raw.kcId || '').trim();
 const csRef = String(raw.cs || raw.CS || raw.csEmail || raw.csId || '').trim();
 const roles = firstArray(raw.roles || raw.orgRoles);
 const localPart = (mail || upn).split('@')[0] || '';
 const handle = slugHandle(raw.handle || raw.alias || localPart.split('.')[0] || displayName.split(/\s+/)[0] || displayName);
 const accountEnabled = raw.accountEnabled !== false;
 const principalId = String(raw.principalId || '').trim();
 const extId = `entra:user:${String(raw.id || upn || displayName).toLowerCase()}`;
 const id = stableId(raw.id || upn || displayName);

 const aliases = [
  handle,
  slugHandle(localPart),
  slugHandle(displayName.replace(/\s+/g, '.')),
  slugHandle(displayName.replace(/\s+/g, '')),
  slugHandle(raw.givenName || '')
 ].filter(Boolean);

 return {
  id,
  kind: 'person',
  title: displayName,
  summary: [jobTitle, department, office].filter(Boolean).join(' · '),
  body: '',
  category: office || department || 'Organisation',
  tags: [...new Set(['entra', 'person', ...roles.map(r => r.toLowerCase()), ...(office ? [office.toLowerCase()] : [])])],
  fields: {
   displayName,
   handle,
   aliases: aliases.join(', '),
   mail,
   email: mail,
   upn,
   jobTitle,
   role: jobTitle,
   department,
   team,
   office,
   manager: managerRef,
   kc: kcRef,
   cs: csRef,
   roles: roles.join(', '),
   ...(principalId ? {principalId} : {}),
   accountEnabled
  },
  status: accountEnabled ? 'approved' : 'archived',
  visibility: 'org',
  sourceRef: {
   sourceId,
   connectorId,
   externalId: extId,
   fingerprint: JSON.stringify([displayName, mail, jobTitle, department, office, managerRef, kcRef, csRef, roles, accountEnabled]),
   syncedAt: now
  }
 };
}

/**
 * Konverterar en lista av Entra-användare (inkl. `@removed` delta-tombstones) till source-operationer.
 */
export function buildEntraDeltaOps(payload, {sourceId = ENTRA_SOURCE_ID, connectorId = 'entra', currentState = null, now = Date.now()} = {}) {
 const items = Array.isArray(payload) ? payload : Array.isArray(payload?.value) ? payload.value : Array.isArray(payload?.users) ? payload.users : [];
 const upserts = [];
 const removeIds = [];
 const seenExt = new Set();

 const existingByExt = new Map();
 for (const obj of Object.values(currentState?.objects || {})) {
  if (obj?.sourceRef?.externalId) existingByExt.set(obj.sourceRef.externalId, obj.id);
 }

 for (const item of items) {
  if (!item || typeof item !== 'object') continue;
  const rawKey = item.id || item.userPrincipalName || item.mail || item.email;
  if (item['@removed'] || item.removed === true) {
   const extId = `entra:user:${String(rawKey || '').toLowerCase()}`;
   const targetId = existingByExt.get(extId) || (rawKey ? stableId(rawKey) : '');
   if (targetId && currentState?.objects?.[targetId]) removeIds.push(targetId);
   continue;
  }
  const norm = normalizeEntraUser(item, {sourceId, connectorId, now});
  if (!norm) continue;
  seenExt.add(norm.sourceRef.externalId);
  upserts.push(norm);
 }

 // Vid explicit fullSync tas användare som försvunnit ur katalogen bort
 if (!Array.isArray(payload) && payload?.fullSync === true && currentState?.objects) {
  for (const obj of Object.values(currentState.objects)) {
   const extId = obj?.sourceRef?.externalId;
   if (extId?.startsWith('entra:user:') && !seenExt.has(extId)) {
    removeIds.push(obj.id);
   }
  }
 }

 const ops = [];
 if (upserts.length) ops.push({type: 'source.upsertBatch', objects: upserts});
 if (removeIds.length) ops.push({type: 'source.delete', ids: [...new Set(removeIds)]});

 return {
  ops,
  upserted: upserts.length,
  removed: [...new Set(removeIds)].length,
  deltaLink: typeof payload?.['@odata.deltaLink'] === 'string' ? payload['@odata.deltaLink'] : ''
 };
}

/**
 * Skapar ett tomt Entra System-Source-dokument (`src_entra`) med org-skydd.
 */
export function createEntraSourceState({id = ENTRA_SOURCE_ID, title = 'Entra Organisation', now = Date.now()} = {}) {
 const base = createSourceState({id, title, template: 'directory', createdAt: now});
 return {
  ...base,
  connector: {kind: 'entra', system: true, deltaLink: ''}
 };
}

/**
 * Synkar ett Entra-delta eller full katalog mot ett befintligt Source-tillstånd.
 */
export function syncEntraDelta(currentState, payload, {actor = {id: 'system:entra', name: 'Entra Sync', role: 'admin'}, now = Date.now()} = {}) {
 let next = currentState && currentState.objects ? currentState : createEntraSourceState({now});
 const built = buildEntraDeltaOps(payload, {sourceId: next.id, currentState: next, now});

 for (const op of built.ops) {
  const res = applySourceOp(next, op, actor, now);
  if (!res.ok) return res;
  next = res.state;
 }
 if (built.deltaLink) {
  next = {
   ...next,
   connector: {
    ...(next.connector || {kind: 'entra', system: true}),
    deltaLink: built.deltaLink,
    lastSyncAt: now
   }
  };
 } else {
  next = {
   ...next,
   connector: {
    ...(next.connector || {kind: 'entra', system: true}),
    lastSyncAt: now
   }
  };
 }

 return {
  ok: true,
  state: next,
  ops: built.ops,
  upserted: built.upserted,
  removed: built.removed,
  deltaLink: next.connector?.deltaLink || ''
 };
}

/** Extraherar aktiva personer ur ett `src_entra`-tillstånd. */
export function listEntraPeople(entraState) {
 if (!entraState?.objects) return [];
 return Object.values(entraState.objects)
  .filter(o => o && o.kind === 'person' && o.status !== 'archived' && o.status !== 'hidden' && o.fields?.accountEnabled !== false)
  .map(o => {
   const f = o.fields || {};
   const roles = firstArray(f.roles);
   const aliases = firstArray(f.aliases);
   return {
    id: o.id,
    ...(f.principalId ? {principalId: String(f.principalId).trim()} : {}),
    displayName: String(f.displayName || o.title || '').trim(),
    handle: String(f.handle || '').trim(),
    aliases,
    email: String(f.email || f.mail || f.upn || '').trim(),
    upn: String(f.upn || f.email || '').trim(),
    jobTitle: String(f.jobTitle || f.role || '').trim(),
    department: String(f.department || '').trim(),
    team: String(f.team || f.department || '').trim(),
    office: String(f.office || '').trim(),
    manager: String(f.manager || '').trim(),
    kc: String(f.kc || '').trim(),
    cs: String(f.cs || '').trim(),
    roles
   };
  })
  .sort((a, b) => a.displayName.localeCompare(b.displayName, 'sv'));
}

function findPersonByToken(people, token) {
 const raw = String(token || '')
  .trim()
  .replace(/^@+/, '');
 if (!raw) return null;
 const low = raw.toLowerCase();
 const folded = foldKey(raw);

 // 1. Exakt träff på id, email/upn eller primär handle
 const exact =
  people.find(
   p =>
    p.id.toLowerCase() === low ||
    p.email.toLowerCase() === low ||
    p.upn.toLowerCase() === low ||
    p.handle.toLowerCase() === low ||
    p.displayName.toLowerCase() === low
  ) || null;
 if (exact) return exact;

 // 2. Träff på alias eller förnamn/efternamn utan accentkänslighet
 const aliasHits = people.filter(p => p.aliases.some(a => foldKey(a) === folded) || foldKey(p.displayName) === folded);
 if (aliasHits.length === 1) return aliasHits[0];

 // 3. Förnamn eller tydligt prefix om unikt (t.ex. @Roger eller @Roger.L)
 const firstNameHits = people.filter(p => foldKey(p.displayName.split(/\s+/)[0]) === folded);
 if (firstNameHits.length === 1) return firstNameHits[0];

 // Om flera matchar exakt alias t.ex. via handle-prefix
 const handleHits = people.filter(p => foldKey(p.handle) === folded);
 if (handleHits.length) return handleHits[0];

 return aliasHits[0] || firstNameHits[0] || null;
}

function hasOrgRole(person, roleCode) {
 const target = String(roleCode || '').toUpperCase();
 if (person.roles.some(r => r.toUpperCase() === target)) return true;
 const jt = String(person.jobTitle || '').toUpperCase();
 if (target === 'KC') return /\bKC\b|KONTORSCHEF/.test(jt);
 if (target === 'CS') return /\bCS\b|CHEFSSUPPORT|COORDINATOR/.test(jt);
 return false;
}

function resolveOfficeLead(people, officeName, roleCode) {
 const oFold = foldKey(officeName);
 if (!oFold) return null;
 return people.find(p => foldKey(p.office) === oFold && hasOrgRole(p, roleCode)) || null;
}

function makePeopleTable(rowsList, docId, rangeId) {
 const headers = ['Name', 'Email', 'Role', 'Department', 'Office', 'Handle'];
 const tableRows = rowsList.map(p => [p.displayName, p.email, p.jobTitle, p.department, p.office, p.handle ? `@${p.handle}` : '']);
 const objects = rowsList.map(p => ({
  name: p.displayName,
  displayname: p.displayName,
  email: p.email,
  mail: p.email,
  role: p.jobTitle,
  jobtitle: p.jobTitle,
  department: p.department,
  dept: p.department,
  team: p.team,
  office: p.office,
  handle: p.handle
 }));
 return {
  ok: true,
  __table: true,
  __range: true,
  __entra: true,
  docId,
  rangeId,
  rows: tableRows.length,
  cols: headers.length,
  headers,
  tableRows,
  objects,
  matrix: tableRows,
  values: tableRows.flat()
 };
}

function makeOfficesTable(people, docId) {
 const byOffice = new Map();
 for (const p of people) {
  const name = p.office || 'Okänt';
  if (!byOffice.has(name)) byOffice.set(name, []);
  byOffice.get(name).push(p);
 }
 const officeNames = [...byOffice.keys()].sort((a, b) => a.localeCompare(b, 'sv'));
 const headers = ['Office', 'Count', 'KC', 'CS'];
 const tableRows = [];
 const objects = [];
 for (const officeName of officeNames) {
  const members = byOffice.get(officeName) || [];
  const kc = resolveOfficeLead(people, officeName, 'KC')?.displayName || '';
  const cs = resolveOfficeLead(people, officeName, 'CS')?.displayName || '';
  tableRows.push([officeName, members.length, kc, cs]);
  objects.push({office: officeName, name: officeName, count: members.length, kc, cs});
 }
 return {
  ok: true,
  __table: true,
  __range: true,
  __entra: true,
  docId,
  rangeId: '@offices',
  rows: tableRows.length,
  cols: headers.length,
  headers,
  tableRows,
  objects,
  matrix: tableRows,
  values: tableRows.flat()
 };
}

function resolvePersonResult(person, remainingSegments, people, docId, rawExpr) {
 if (!person) return {ok: false, error: '#REF!'};
 if (!remainingSegments.length) {
  return {
   ok: true,
   kind: 'entra-person',
   docId,
   person,
   value: person.displayName,
   display: person.displayName
  };
 }

 const [seg, ...rest] = remainingSegments;
 const low = foldKey(seg);

 if (low === 'name' || low === 'displayname' || low === 'namn') {
  return {ok: true, docId, value: person.displayName, display: person.displayName};
 }
 if (low === 'email' || low === 'mail' || low === 'epost') {
  return {ok: true, docId, value: person.email, display: person.email};
 }
 if (low === 'upn') {
  return {ok: true, docId, value: person.upn, display: person.upn};
 }
 if (low === 'role' || low === 'title' || low === 'jobtitle' || low === 'roll') {
  return {ok: true, docId, value: person.jobTitle, display: person.jobTitle};
 }
 if (low === 'department' || low === 'dept' || low === 'avdelning') {
  return {ok: true, docId, value: person.department, display: person.department};
 }
 if (low === 'office' || low === 'kontor') {
  return {ok: true, docId, value: person.office, display: person.office};
 }
 if (low === 'handle') {
  const val = person.handle ? `@${person.handle}` : person.displayName;
  return {ok: true, docId, value: val, display: val};
 }

 if (low === 'manager' || low === 'chef') {
  const mgr = person.manager ? findPersonByToken(people, person.manager) : null;
  if (!mgr) {
   return person.manager ? {ok: true, docId, value: person.manager, display: person.manager} : {ok: false, error: '#REF!'};
  }
  return resolvePersonResult(mgr, rest, people, docId, rawExpr);
 }

 if (low === 'kc') {
  const explicit = person.kc ? findPersonByToken(people, person.kc) : null;
  const officeKc = !explicit && person.office ? resolveOfficeLead(people, person.office, 'KC') : null;
  const mgr = !explicit && !officeKc && person.manager ? findPersonByToken(people, person.manager) : null;
  const hit = explicit || officeKc || mgr;
  if (!hit) {
   return person.kc ? {ok: true, docId, value: person.kc, display: person.kc} : {ok: false, error: '#REF!'};
  }
  return resolvePersonResult(hit, rest, people, docId, rawExpr);
 }

 if (low === 'cs') {
  const explicit = person.cs ? findPersonByToken(people, person.cs) : null;
  const officeCs = !explicit && person.office ? resolveOfficeLead(people, person.office, 'CS') : null;
  const hit = explicit || officeCs;
  if (!hit) {
   return person.cs ? {ok: true, docId, value: person.cs, display: person.cs} : {ok: false, error: '#REF!'};
  }
  return resolvePersonResult(hit, rest, people, docId, rawExpr);
 }

 if (low === 'reports' || low === 'directreports' || low === 'medarbetare') {
  const reports = people.filter(p => {
   if (!p.manager || p.id === person.id) return false;
   const resolved = findPersonByToken(people, p.manager);
   return resolved?.id === person.id;
  });
  return makePeopleTable(reports, docId, rawExpr);
 }

 if (low === 'team') {
  const teamMembers = people.filter(p => {
   if (person.team && foldKey(p.team) === foldKey(person.team)) return true;
   if (person.department && foldKey(p.department) === foldKey(person.department)) return true;
   if (person.manager && p.manager && foldKey(p.manager) === foldKey(person.manager)) return true;
   const mgr = p.manager ? findPersonByToken(people, p.manager) : null;
   return mgr?.id === person.id || p.id === person.id;
  });
  return makePeopleTable(teamMembers, docId, rawExpr);
 }

 return {ok: false, error: '#REF!'};
}

/**
 * Traverserar och löser upp en Entra-referens som `@offices`, `@offices.Malmö.people`,
 * `@Roger.KC` eller `@Roger.team`. Alltid spärrad för QR-gäster (`🔒 Intern data`).
 */
export function queryEntraTraversal(entraState, pathExpr, {actor = null, entraId = ''} = {}) {
 if (actor && isGuestActor(actor)) {
  return {ok: false, blocked: true, error: '#AUTH!', display: ENTRA_BLOCKED_LABEL};
 }
 if (!entraState?.objects) return {ok: false, error: '#REF!'};
 const clean = String(pathExpr || '')
  .trim()
  .replace(/^@+/, '');
 if (!clean && !entraId) return {ok: false, error: '#REF!'};

 const people = listEntraPeople(entraState);
 const docId = entraState.id || ENTRA_SOURCE_ID;
 const segments = clean ? clean.split('.').filter(Boolean) : [];

 if (entraId) {
  const byId = people.find(p => p.id === entraId);
  if (byId) {
   const firstSeg = segments[0] || '';
   const matchesSelf =
    !firstSeg || foldKey(firstSeg) === foldKey(byId.id) || foldKey(firstSeg) === foldKey(byId.handle) || Boolean(findPersonByToken([byId], firstSeg));
   const propSegments = matchesSelf ? segments.slice(1) : segments;
   return resolvePersonResult(byId, propSegments, people, docId, `@${clean || byId.handle || byId.id}`);
  }
 }

 const head = foldKey(segments[0]);

 if (head === 'offices' || head === 'kontor') {
  if (segments.length === 1) return makeOfficesTable(people, docId);
  const second = foldKey(segments[1]);
  if (second === 'count' || second === 'antal') {
   const uniqueOffices = new Set(people.map(p => foldKey(p.office)).filter(Boolean));
   return {ok: true, docId, value: uniqueOffices.size, display: String(uniqueOffices.size)};
  }
  const officeMembers = people.filter(p => foldKey(p.office) === second);
  const actualOffice = officeMembers[0]?.office || segments[1];
  const prop = foldKey(segments[2] || 'people');
  if (!segments[2] || prop === 'people' || prop === 'members' || prop === 'personer') {
   return makePeopleTable(officeMembers, docId, `@offices.${actualOffice}.people`);
  }
  if (prop === 'count' || prop === 'antal') {
   return {ok: true, docId, value: officeMembers.length, display: String(officeMembers.length)};
  }
  if (prop === 'kc') {
   const kc = resolveOfficeLead(people, actualOffice, 'KC');
   return kc ? resolvePersonResult(kc, segments.slice(3), people, docId, `@offices.${actualOffice}.KC`) : {ok: false, error: '#REF!'};
  }
  if (prop === 'cs') {
   const cs = resolveOfficeLead(people, actualOffice, 'CS');
   return cs ? resolvePersonResult(cs, segments.slice(3), people, docId, `@offices.${actualOffice}.CS`) : {ok: false, error: '#REF!'};
  }
  return {ok: false, error: '#REF!'};
 }

 // Matcha person — stöd både @Roger.KC och @Roger.Lindqvist.KC (2-delsnamn)
 const oneSegPerson = findPersonByToken(people, segments[0]);
 if (oneSegPerson) {
  return resolvePersonResult(oneSegPerson, segments.slice(1), people, docId, `@${clean}`);
 }
 if (segments.length >= 2) {
  const twoSegPerson = findPersonByToken(people, `${segments[0]}.${segments[1]}`);
  if (twoSegPerson) {
   return resolvePersonResult(twoSegPerson, segments.slice(2), people, docId, `@${clean}`);
  }
 }
 return {ok: false, error: '#REF!'};
}

/**
 * Bygger sökbara `@person` och `@offices`-förslag för grafkatalogen (aldrig för QR-gäster).
 */
export function buildEntraCatalogEntries(entraState, {actor = null} = {}) {
 if (!entraState?.objects || (actor && isGuestActor(actor))) return [];
 const people = listEntraPeople(entraState);
 const entries = [];
 const offices = new Set();

 for (const p of people) {
  if (p.office) offices.add(p.office);
  const handle = p.handle || slugHandle(p.displayName.split(/\s+/)[0]);
  if (!handle) continue;
  entries.push({
   kind: 'entra-person',
   id: p.id,
   handle,
   displayName: p.displayName,
   office: p.office,
   mail: p.email || '',
   jobTitle: p.jobTitle || '',
   visibility: 'org',
   label: `@${handle}`,
   insertText: `[[ref:entra:${p.id}|@${handle}]]`,
   formulaToken: `@${handle}`,
   detail: [p.displayName, p.jobTitle, p.office].filter(Boolean).join(' · ')
  });
 }

 entries.push({
  kind: 'entra-org',
  id: 'offices',
  visibility: 'org',
  label: '@offices',
  insertText: '@offices',
  formulaToken: '@offices',
  detail: `Alla kontor (${offices.size} st)`
 });
 for (const off of [...offices].sort((a, b) => a.localeCompare(b, 'sv'))) {
  entries.push({
   kind: 'entra-org',
   id: `office:${off}`,
   visibility: 'org',
   label: `@offices.${off}.people`,
   insertText: `@offices.${off}.people`,
   formulaToken: `@offices.${off}.people`,
   detail: `Medarbetare i ${off}`
  });
 }
 return entries;
}
