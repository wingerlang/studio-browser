// Beslutskärna för Concept Core v2 (T-1794):
// Förstklassigt DecisionItem (proposed | decided | revisited), ansvarig (ownerId),
// provenance, universell itemMeta (inkl. showVotes === false-skydd), signering/befordran
// samt strikt Zero-Leak ReBAC-projektion. Ren ESM utan Node-beroenden.

import {ITEM_META_OP_TYPES, applyMetaOpToEntity, projectItemMeta, pruneItemMeta, stripItemMetaForRedacted} from './itemMeta.mjs';
import {createProvenance, touchProvenance} from './provenance.mjs';
import {evaluateAccess, expandPrincipalIds} from './security.mjs';

/** @typedef {import('../types/core.d.mts').DecisionItem} DecisionItem */
/** @typedef {import('../types/core.d.mts').DecisionSignature} DecisionSignature */
/** @typedef {import('../types/core.d.mts').DecisionStatus} DecisionStatus */
/** @typedef {import('../types/core.d.mts').ItemMeta} ItemMeta */
/** @typedef {import('../types/core.d.mts').MessageVisibilityPartition} DecisionPartition */
/** @typedef {import('../types/core.d.mts').PrincipalIdentity} PrincipalIdentity */

export const DECISION_STATUSES = Object.freeze(['proposed', 'decided', 'revisited']);
const PARTITIONS = new Set(['private', 'office', 'shared']);

/** @param {number | string} [now] */
function toIso(now = Date.now()) {
 if (typeof now === 'string' && now.trim()) {
  const ms = Date.parse(now);
  if (Number.isFinite(ms)) return new Date(ms).toISOString();
 }
 const ms = Number.isFinite(Number(now)) ? Number(now) : Date.now();
 return new Date(ms).toISOString();
}

const clampStr = (raw, max = 240) =>
 String(raw ?? '')
  .replace(/\s+/g, ' ')
  .trim()
  .slice(0, max);

function uniqueStrings(list) {
 if (!Array.isArray(list)) return [];
 return [...new Set(list.map(v => clampStr(v, 64)).filter(Boolean))];
}

function isExternalGuestActor(actor, directory = null) {
 if (!actor) return true;
 const pid = String(actor.principalId || actor.id || '').trim();
 if (directory?.principals?.get(pid)?.kind === 'external_guest') return true;
 if (actor.role === 'guest' || actor.isGuest === true || actor.via === 'name') return true;
 return !pid || pid.startsWith('g:') || pid.startsWith('guest:') || pid.startsWith('external_guest:');
}

const canActorMutate = (actor, directory = null) => Boolean(actor) && !isExternalGuestActor(actor, directory) && actor.role !== 'viewer';

function normalizeSignatures(raw) {
 if (!Array.isArray(raw)) return [];
 /** @type {DecisionSignature[]} */
 const out = [];
 const seen = new Set();
 for (const entry of raw) {
  if (!entry || typeof entry !== 'object') continue;
  const principalId = clampStr(entry.principalId, 96);
  if (!principalId || seen.has(principalId)) continue;
  seen.add(principalId);
  out.push({
   principalId,
   name: clampStr(entry.name || principalId, 80) || principalId,
   role: clampStr(entry.role || 'member', 40) || 'member',
   signedAt: toIso(entry.signedAt),
   ...(entry.note ? {note: clampStr(entry.note, 240)} : {})
  });
 }
 return out;
}

/** Tolkar kompakt beslutssyntax (`{{beslut:Vi kör alternativ B !@Eva}}` eller `{{decision:...}}`). @param {string} rawText */
export function parseDecisionSyntax(rawText) {
 const unwrapped = String(rawText ?? '')
  .trim()
  .replace(/^\{\{(?:beslut|decision)\s*:\s*/i, '')
  .replace(/\}\}$/, '')
  .trim();
 const ownerMatch = unwrapped.match(/!@([A-Za-zÅÄÖåäö_][A-Za-z0-9ÅÄÖåäö_.:-]*)/);
 const ownerId = ownerMatch ? `@${ownerMatch[1]}` : null;
 let status = /** @type {DecisionStatus} */ ('proposed');
 const statusMatch = unwrapped.match(/(?:^|\s)status:(proposed|decided|revisited|föreslaget|beslutat|omprövat)(?=$|\s)/i);
 if (statusMatch) {
  const s = statusMatch[1].toLowerCase();
  if (s === 'decided' || s === 'beslutat') status = 'decided';
  else if (s === 'revisited' || s === 'omprövat') status = 'revisited';
 }
 const tags = [...new Set([...unwrapped.matchAll(/(?:^|\s)#([A-Za-zÅÄÖåäö0-9_-]{1,40})/g)].map(m => m[1]))];
 const title = unwrapped
  .replace(/!@[A-Za-zÅÄÖåäö_][A-Za-z0-9ÅÄÖåäö_.:-]*/g, ' ')
  .replace(/(?:^|\s)status:[^\s]+/gi, ' ')
  .replace(/(?:^|\s)#[A-Za-zÅÄÖåäö0-9_-]{1,40}/g, ' ')
  .replace(/\s+/g, ' ')
  .trim();
 return {title: title || unwrapped, ownerId, status, tags};
}

/**
 * Normaliserar ett `DecisionItem` (kompatibelt med `buildDecisionFromMessage`).
 * @param {Record<string, unknown>} input
 * @param {{ fallbackId?: string, actorId?: string, now?: number | string }} [opts]
 * @returns {DecisionItem}
 */
export function normalizeDecisionItem(input, {fallbackId = 'dec_1', actorId = 'system', now = Date.now()} = {}) {
 if (!input || typeof input !== 'object') throw new Error('DecisionItem kräver ett objekt.');
 const id = clampStr(input.id || fallbackId, 80) || fallbackId;
 const title = clampStr(input.title, 200);
 if (!title) throw new Error('DecisionItem måste ange `title`.');
 const statusRaw = String(input.status ?? 'proposed').trim();
 const status = /** @type {DecisionStatus} */ (DECISION_STATUSES.includes(statusRaw) ? statusRaw : 'proposed');
 const rawPart = String(input.visibilityPartition ?? 'office').trim();
 const visibilityPartition = /** @type {DecisionPartition} */ (PARTITIONS.has(rawPart) ? rawPart : 'office');
 const ownerRaw = input.ownerId ?? input.owner ?? null;
 const ownerId = ownerRaw ? clampStr(ownerRaw, 96) : null;
 const ownerPrincipalId = input.ownerPrincipalId ?? ownerId ?? actorId;
 const conceptRaw = input.conceptNodeId ?? input.boundConceptId ?? null;
 const sourceRaw = input.sourceNodeId ?? input.sourceMessageId ?? null;
 const rawProv = input.provenance && typeof input.provenance === 'object' ? /** @type {Record<string, unknown>} */ (input.provenance) : null;
 const provenance = rawProv
  ? createProvenance({
     actorId: String(rawProv.updatedBy || rawProv.createdBy || actorId),
     changeSetId: rawProv.changeSetId ? String(rawProv.changeSetId) : null,
     clonedFromNodeId: rawProv.clonedFromNodeId ? String(rawProv.clonedFromNodeId) : null,
     now: /** @type {number | string} */ (rawProv.updatedAt || rawProv.createdAt || now),
     revisionId: rawProv.revisionId ? String(rawProv.revisionId) : null
    })
  : createProvenance({actorId, now});
 if (rawProv?.createdBy) provenance.createdBy = String(rawProv.createdBy);
 if (rawProv?.createdAt) provenance.createdAt = String(rawProv.createdAt);

 const meta = pruneItemMeta(input.meta);
 const signatures = normalizeSignatures(input.signatures);
 /** @type {DecisionItem} */
 const out = {
  id,
  kind: 'decision',
  status,
  title,
  rationale: clampStr(input.rationale ?? input.excerpt ?? input.summary ?? '', 2000),
  ownerId,
  ownerName: input.ownerName ? clampStr(input.ownerName, 80) : null,
  conceptNodeId: conceptRaw ? clampStr(conceptRaw, 80) : null,
  sourceNodeId: sourceRaw ? clampStr(sourceRaw, 80) : null,
  sourceTool: input.sourceTool ? clampStr(input.sourceTool, 40) : null,
  sourceAnchor:
   input.sourceAnchor && typeof input.sourceAnchor === 'object' ? structuredClone(/** @type {Record<string, unknown>} */ (input.sourceAnchor)) : null,
  visibilityPartition,
  ownerPrincipalId: ownerPrincipalId ? clampStr(ownerPrincipalId, 96) : null,
  tags: uniqueStrings(input.tags),
  signatures,
  decidedAt: status === 'decided' ? toIso(/** @type {number | string} */ (input.decidedAt ?? now)) : null,
  decidedBy: status === 'decided' ? clampStr(input.decidedBy || signatures[0]?.principalId || actorId, 96) : null,
  revisitedAt: status === 'revisited' ? toIso(/** @type {number | string} */ (input.revisitedAt ?? now)) : null,
  revisitReason: input.revisitReason ? clampStr(input.revisitReason, 320) : null,
  supersededById: input.supersededById ? clampStr(input.supersededById, 80) : null,
  provenance
 };
 if (meta) out.meta = meta;
 return out;
}

/** Skapar en behållare för förstklassiga `DecisionItem`-poster. @param {Array<Record<string, unknown>>} [initialDecisions] */
export function createDecisionStore(initialDecisions = []) {
 /** @type {{ decisions: Map<string, DecisionItem>, seq: number }} */
 const store = {decisions: new Map(), seq: 0};
 for (const item of initialDecisions) createDecision(store, item);
 return store;
}

/** Skapar och lagrar ett nytt `DecisionItem`. @param {ReturnType<typeof createDecisionStore>} store @param {Record<string, unknown>} input @param {{ actorId?: string, now?: number | string }} [opts] @returns {DecisionItem} */
export function createDecision(store, input, {actorId = 'system', now = Date.now()} = {}) {
 store.seq += 1;
 const item = normalizeDecisionItem(input, {fallbackId: `dec_${store.seq}`, actorId, now});
 if (store.decisions.has(item.id)) throw new Error(`DecisionItem "${item.id}" finns redan.`);
 store.decisions.set(item.id, item);
 return item;
}

/** Uppdaterar fält på ett befintligt `DecisionItem` och stegar `provenance`. @param {ReturnType<typeof createDecisionStore>} store @param {string} decisionId @param {Record<string, unknown>} patch @param {{ actor?: Partial<PrincipalIdentity> | null, now?: number | string, directory?: unknown }} [opts] */
export function updateDecision(store, decisionId, patch, {actor = {id: 'system', role: 'admin'}, now = Date.now(), directory = null} = {}) {
 const cur = store.decisions.get(decisionId);
 if (!cur) throw new Error(`Okänt DecisionItem "${decisionId}".`);
 if (!canActorMutate(actor, directory)) throw new Error('Behörighet saknas för att uppdatera beslut.');
 const actorId = String(actor?.id || 'system');
 const next = normalizeDecisionItem(
  {
   ...cur,
   ...(patch.title !== undefined ? {title: patch.title} : {}),
   ...(patch.rationale !== undefined ? {rationale: patch.rationale} : {}),
   ...(patch.ownerId !== undefined ? {ownerId: patch.ownerId} : {}),
   ...(patch.ownerName !== undefined ? {ownerName: patch.ownerName} : {}),
   ...(patch.conceptNodeId !== undefined ? {conceptNodeId: patch.conceptNodeId} : {}),
   ...(patch.tags !== undefined ? {tags: patch.tags} : {}),
   ...(patch.visibilityPartition !== undefined ? {visibilityPartition: patch.visibilityPartition} : {}),
   ...(patch.supersededById !== undefined ? {supersededById: patch.supersededById} : {}),
   provenance: touchProvenance(cur.provenance, {actorId, now})
  },
  {fallbackId: cur.id, actorId, now}
 );
 store.decisions.set(cur.id, next);
 return next;
}

/** Signerar ett beslut och befordrar det valfritt från `proposed`/`revisited` till `decided`. @param {ReturnType<typeof createDecisionStore>} store @param {string} decisionId @param {Partial<PrincipalIdentity>} actor @param {{ note?: string, promoteIfProposed?: boolean, now?: number | string, directory?: unknown }} [opts] */
export function signDecision(store, decisionId, actor, {note = '', promoteIfProposed = true, now = Date.now(), directory = null} = {}) {
 const cur = store.decisions.get(decisionId);
 if (!cur) throw new Error(`Okänt DecisionItem "${decisionId}".`);
 if (!canActorMutate(actor, directory)) throw new Error('Endast autentiserade behöriga deltagare kan signera beslut.');
 const principalId = clampStr(actor.id, 96);
 const isoNow = toIso(now);
 const nextSig = /** @type {DecisionSignature} */ ({
  principalId,
  name: clampStr(actor.name || principalId, 80) || principalId,
  role: clampStr(actor.role || 'member', 40) || 'member',
  signedAt: isoNow,
  ...(note ? {note: clampStr(note, 240)} : {})
 });
 const promote = promoteIfProposed && (cur.status === 'proposed' || cur.status === 'revisited');
 /** @type {DecisionItem} */
 const next = {
  ...cur,
  status: promote ? 'decided' : cur.status,
  signatures: [...cur.signatures.filter(s => s.principalId !== principalId), nextSig],
  decidedAt: promote ? isoNow : cur.decidedAt,
  decidedBy: promote ? principalId : cur.decidedBy,
  provenance: touchProvenance(cur.provenance, {actorId: principalId, now})
 };
 store.decisions.set(cur.id, next);
 return next;
}

/** Befordrar ett beslut till `decided` (eller angiven giltig status). @param {ReturnType<typeof createDecisionStore>} store @param {string} decisionId @param {Partial<PrincipalIdentity>} actor @param {{ nextStatus?: DecisionStatus, reason?: string, now?: number | string, directory?: unknown }} [opts] */
export function promoteDecision(store, decisionId, actor, {nextStatus = 'decided', reason = '', now = Date.now(), directory = null} = {}) {
 const cur = store.decisions.get(decisionId);
 if (!cur) throw new Error(`Okänt DecisionItem "${decisionId}".`);
 if (!canActorMutate(actor, directory)) throw new Error('Behörighet saknas för att befordra beslut.');
 if (!DECISION_STATUSES.includes(nextStatus)) throw new Error(`Ogiltig beslutsstatus "${nextStatus}".`);
 const actorId = String(actor.id || 'system');
 const isoNow = toIso(now);
 /** @type {DecisionItem} */
 const next = {
  ...cur,
  status: nextStatus,
  ...(nextStatus === 'decided' ? {decidedAt: isoNow, decidedBy: actorId} : {}),
  ...(nextStatus === 'revisited' ? {revisitedAt: isoNow, revisitReason: clampStr(reason, 320) || cur.revisitReason} : {}),
  provenance: touchProvenance(cur.provenance, {actorId, now})
 };
 store.decisions.set(cur.id, next);
 return next;
}

/** Markerar ett beslut för omprövning (`revisited`). @param {ReturnType<typeof createDecisionStore>} store @param {string} decisionId @param {Partial<PrincipalIdentity>} actor @param {{ reason?: string, ownerId?: string, now?: number | string, directory?: unknown }} [opts] */
export function revisitDecision(store, decisionId, actor, {reason = '', ownerId = undefined, now = Date.now(), directory = null} = {}) {
 const cur = store.decisions.get(decisionId);
 if (!cur) throw new Error(`Okänt DecisionItem "${decisionId}".`);
 if (!canActorMutate(actor, directory)) throw new Error('Behörighet saknas för att ompröva beslut.');
 const actorId = String(actor.id || 'system');
 /** @type {DecisionItem} */
 const next = {
  ...cur,
  status: 'revisited',
  revisitedAt: toIso(now),
  revisitReason: clampStr(reason, 320) || 'Markerad för omprövning',
  ...(ownerId !== undefined ? {ownerId: ownerId ? clampStr(ownerId, 96) : null} : {}),
  provenance: touchProvenance(cur.provenance, {actorId, now})
 };
 store.decisions.set(cur.id, next);
 return next;
}

/** Tillämpar en universell `meta:*`-operation på ett `DecisionItem` och stegar `provenance`. @param {ReturnType<typeof createDecisionStore>} store @param {string} decisionId @param {{ type: string } & Record<string, unknown>} op @param {Partial<PrincipalIdentity> | null | undefined} actor @param {number} [at] */
export function applyDecisionMetaOp(store, decisionId, op, actor, at = Date.now()) {
 const cur = store.decisions.get(decisionId);
 if (!cur) return {ok: false, error: 'Beslutet finns inte.'};
 if (!canActorMutate(actor)) return {ok: false, error: 'Behörighet saknas för att ändra metadata på beslut.'};
 if (!ITEM_META_OP_TYPES.includes(op?.type)) return {ok: false, error: `Okänd metadata-operation: ${op?.type}`};
 const res = applyMetaOpToEntity(/** @type {Record<string, unknown> & { meta?: ItemMeta }} */ (/** @type {unknown} */ (cur)), op, actor, at);
 if (!res.changed) return {ok: true, decision: cur, changed: false};
 const updated = /** @type {DecisionItem} */ ({
  .../** @type {DecisionItem} */ (/** @type {unknown} */ (res.entity)),
  provenance: touchProvenance(cur.provenance, {actorId: String(actor?.id || 'system'), now: at})
 });
 store.decisions.set(cur.id, updated);
 return {ok: true, decision: updated, changed: true};
}

/** Zero-Leak-projektion av ett `DecisionItem` för `viewerId` (inkl. `showVotes === false`-maskering). @param {DecisionItem} decision @param {string} viewerId @param {{ graph?: unknown, directory?: unknown, labelRegistry?: unknown, audienceView?: boolean, anonymous?: boolean, showVotes?: boolean }} [opts] */
export function projectDecisionForPrincipal(
 decision,
 viewerId,
 {graph = null, directory = null, labelRegistry = null, audienceView = false, anonymous = false, showVotes = true} = {}
) {
 if (!decision) return null;
 const pid = String(viewerId || '').trim();
 const part = decision.visibilityPartition || 'office';
 if (audienceView && part === 'private') return null;
 if (isExternalGuestActor({id: pid}, directory) && part !== 'shared') return null;
 if (part === 'private') {
  if (!pid) return null;
  const expanded = expandPrincipalIds(/** @type {Parameters<typeof expandPrincipalIds>[0]} */ (directory), pid);
  const owners = [decision.ownerPrincipalId, decision.ownerId, decision.provenance?.createdBy].filter(Boolean);
  if (!owners.some(o => expanded.has(String(o)))) return null;
 }
 const nodeId = decision.sourceNodeId || decision.conceptNodeId || null;
 if (graph && nodeId) {
  const acc = evaluateAccess(
   /** @type {Parameters<typeof evaluateAccess>[0]} */ (graph),
   nodeId,
   pid,
   'READ',
   /** @type {Parameters<typeof evaluateAccess>[4]} */ ({directory, labelRegistry})
  );
  if (!acc?.allowed) {
   if (acc?.denyMode === 'invisible') return null;
   const strippedMeta = stripItemMetaForRedacted(decision.meta);
   return {id: decision.id, kind: 'decision', redacted: true, labelHint: acc?.labels?.[0] ?? null, ...(strippedMeta !== undefined ? {meta: strippedMeta} : {})};
  }
 }
 const projectedMeta = projectItemMeta(decision.meta, pid, {
  itemAuthorId: decision.ownerPrincipalId || decision.provenance?.createdBy || null,
  anonymous,
  showVotes
 });
 const out = structuredClone(decision);
 if (projectedMeta) out.meta = projectedMeta;
 else delete out.meta;
 return out;
}

/** Listar synliga beslut för `viewerId` under strikt Zero-Leak-filtrering (0 count-leak). @param {ReturnType<typeof createDecisionStore>} store @param {string} viewerId */
export function listDecisionsForPrincipal(
 store,
 viewerId,
 {
  graph = null,
  directory = null,
  labelRegistry = null,
  audienceView = false,
  anonymous = false,
  showVotes = true,
  status = null,
  conceptNodeId = null,
  ownerId = null,
  includeRedacted = false
 } = {}
) {
 const out = [];
 for (const dec of store.decisions.values()) {
  if ((status && dec.status !== status) || (conceptNodeId && dec.conceptNodeId !== conceptNodeId) || (ownerId && dec.ownerId !== ownerId)) continue;
  const proj = projectDecisionForPrincipal(dec, viewerId, {graph, directory, labelRegistry, audienceView, anonymous, showVotes});
  if (!proj || ('redacted' in proj && proj.redacted && !includeRedacted)) continue;
  out.push(proj);
 }
 return out;
}

/** Konverterar ett `DecisionItem` till ett `Source`-kompatibelt `kind: 'decision'`-objekt. @param {DecisionItem} decision */
export function toSourceDecisionObject(decision) {
 return {
  id: decision.id,
  kind: 'decision',
  title: decision.title,
  summary: decision.rationale,
  body: decision.rationale,
  category: 'Beslut',
  tags: [...decision.tags],
  fields: {
   status: decision.status,
   ...(decision.ownerId ? {ownerId: decision.ownerId} : {}),
   ...(decision.decidedAt ? {decidedAt: decision.decidedAt} : {}),
   signatures: decision.signatures.length
  },
  visibility: decision.visibilityPartition === 'private' ? 'private' : decision.visibilityPartition === 'shared' ? 'public-approved' : 'org',
  visibilityPartition: decision.visibilityPartition,
  ownerPrincipalId: decision.ownerPrincipalId,
  boundConceptId: decision.conceptNodeId,
  ...(decision.meta ? {meta: structuredClone(decision.meta)} : {})
 };
}
