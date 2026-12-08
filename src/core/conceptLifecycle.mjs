// Koncept-livscykel (Utkast / Gällande / Historik / Arkiverad), Löst utkast -> 1-klicks bindToConcept
// samt samlad livscykelprojektion med Zero-Leak ReBAC. 100 % webbläsarren ESM utan node:*-beroenden.

import {listConceptAttachments} from './conceptAttachments.mjs';
import {addNode, getAncestors, getNode, updateNode} from './node.mjs';
import {createProvenance} from './provenance.mjs';
import {evaluateAccess, requiresSecurityPartition} from './security.mjs';

export {
 createAttachmentFacet,
 listConceptAttachments,
 normalizeAttachmentMeta,
 syncSourceAttachmentsToConcept
} from './conceptAttachments.mjs';

export const CONCEPT_LIFECYCLE_STATUSES = Object.freeze(['draft', 'active', 'superseded', 'archived']);
export const CONCEPT_LIFECYCLE_LABELS = Object.freeze({draft: 'Utkast', active: 'Gällande', superseded: 'Historik', archived: 'Arkiverad'});
export const UNBOUND_DRAFT_LABEL = 'Löst utkast';

const LIFECYCLE_ALIASES = Object.freeze({
 draft: 'draft',
 utkast: 'draft',
 active: 'active',
 gällande: 'active',
 gallande: 'active',
 current: 'active',
 superseded: 'superseded',
 historik: 'superseded',
 history: 'superseded',
 archived: 'archived',
 arkiverad: 'archived'
});

function toMillis(ts, fallback = 0) {
 if (typeof ts === 'number' && Number.isFinite(ts)) return ts;
 if (typeof ts === 'string' && ts.trim()) {
  const parsed = Date.parse(ts);
  if (Number.isFinite(parsed)) return parsed;
  const num = Number(ts);
  if (Number.isFinite(num)) return num;
 }
 return fallback;
}

/** @param {unknown} raw @param {{ fallback?: 'draft' | 'active' | 'superseded' | 'archived' }} [opts] */
export function normalizeLifecycleStatus(raw, {fallback = 'draft'} = {}) {
 const key = String(raw ?? '')
  .trim()
  .toLowerCase();
 return /** @type {'draft' | 'active' | 'superseded' | 'archived'} */ (LIFECYCLE_ALIASES[key] || fallback);
}

/** @param {Record<string, any> | null | undefined} node */
export function isUnboundNode(node) {
 if (!node || typeof node !== 'object') return false;
 if (node.unbound === true || node.properties?.unbound === true) return true;
 if (node.unbound === false || node.properties?.unbound === false) return false;
 return node.kind === 'facet' && !node.parentId && !node.boundConceptId;
}

/** @param {Record<string, any> | string | null | undefined} input */
export function getLifecycleBadge(input) {
 if (typeof input === 'string' || input === null || input === undefined) {
  const status = normalizeLifecycleStatus(input);
  return {
   status,
   label: CONCEPT_LIFECYCLE_LABELS[status],
   tone: status === 'active' ? 'green' : status === 'draft' ? 'neutral' : 'muted',
   unbound: false,
   unboundLabel: ''
  };
 }
 const rawStatus = input.archived ? 'archived' : (input.lifecycleStatus ?? input.properties?.lifecycleStatus ?? 'draft');
 const status = normalizeLifecycleStatus(rawStatus);
 const unbound = isUnboundNode(input);
 return {
  status,
  label: CONCEPT_LIFECYCLE_LABELS[status],
  tone: status === 'active' ? 'green' : status === 'draft' ? 'neutral' : 'muted',
  unbound,
  unboundLabel: unbound ? UNBOUND_DRAFT_LABEL : ''
 };
}

/** @param {Parameters<typeof getNode>[0]} graph @param {Record<string, any> | null | undefined} node */
export function resolveConceptSeriesId(graph, node) {
 if (!node || typeof node !== 'object') return null;
 const direct = node.conceptSeriesId || node.properties?.conceptSeriesId;
 if (direct && String(direct).trim()) return String(direct).trim();
 if (node.parentId && graph) {
  const parent = getNode(graph, node.parentId);
  if (parent?.kind === 'concept_series') return parent.id;
 }
 return null;
}

/** @param {Record<string, any> | null | undefined} node */
export function readPromotionStamp(node) {
 const promo = node?.promotion || node?.properties?.promotion || {};
 return {
  promotedAt: toMillis(promo.promotedAt ?? node?.properties?.promotedAt ?? node?.provenance?.updatedAt, 0),
  opId: String(promo.opId ?? node?.properties?.promotionOpId ?? node?.provenance?.revisionId ?? ''),
  actorId: String(promo.actorId ?? node?.properties?.promotedBy ?? node?.provenance?.updatedBy ?? ''),
  nodeId: String(node?.id ?? '')
 };
}

/** Deterministisk jämförare för `(promotedAt, opId, actorId)` (och `nodeId` som sista utväg). */
export function comparePromotionStamp(a, b) {
 const ta = toMillis(a?.promotedAt, 0);
 const tb = toMillis(b?.promotedAt, 0);
 if (ta !== tb) return ta > tb ? 1 : -1;
 const oa = String(a?.opId ?? '');
 const ob = String(b?.opId ?? '');
 if (oa !== ob) return oa > ob ? 1 : -1;
 const aa = String(a?.actorId ?? '');
 const ab = String(b?.actorId ?? '');
 if (aa !== ab) return aa > ab ? 1 : -1;
 const na = String(a?.nodeId ?? '');
 const nb = String(b?.nodeId ?? '');
 return na !== nb ? (na > nb ? 1 : -1) : 0;
}

/** @param {Parameters<typeof getNode>[0]} graph @param {string} conceptSeriesId */
export function listSeriesInstances(graph, conceptSeriesId, {includeArchived = true} = {}) {
 const targetSeries = String(conceptSeriesId ?? '').trim();
 if (!targetSeries || !graph?.nodes) return [];
 const out = [];
 for (const node of graph.nodes.values()) {
  if (!includeArchived && node.archived) continue;
  if (node.kind === 'concept_series') continue;
  if (resolveConceptSeriesId(graph, node) === targetSeries) out.push(node);
 }
 return out;
}

/** @param {Parameters<typeof getNode>[0]} graph @param {string} conceptSeriesId */
export function getActiveConceptInstance(graph, conceptSeriesId) {
 const actives = listSeriesInstances(graph, conceptSeriesId, {includeArchived: false}).filter(
  n => normalizeLifecycleStatus(n.lifecycleStatus ?? n.properties?.lifecycleStatus) === 'active'
 );
 if (actives.length === 0) return null;
 actives.sort((a, b) => comparePromotionStamp(readPromotionStamp(b), readPromotionStamp(a)));
 return actives[0];
}

function markSuperseded(graph, nodeId, winnerId, nowMs, actorId, changeSetId) {
 return updateNode(
  graph,
  nodeId,
  {
   lifecycleStatus: 'superseded',
   supersededAt: nowMs,
   supersededByNodeId: winnerId,
   properties: {lifecycleStatus: 'superseded', supersededAt: nowMs, supersededByNodeId: winnerId}
  },
  {actorId, now: nowMs, changeSetId}
 );
}

/** Säkerställer invariant `activeCount <= 1` inom en konceptserie genom att flytta förlorare till `superseded`. */
export function reconcileSeriesActive(graph, conceptSeriesId, {actorId = 'system', now = Date.now(), changeSetId = null} = {}) {
 const instances = listSeriesInstances(graph, conceptSeriesId, {includeArchived: false});
 const actives = instances.filter(n => normalizeLifecycleStatus(n.lifecycleStatus ?? n.properties?.lifecycleStatus) === 'active');
 if (actives.length <= 1) return {activeNode: actives[0] || null, supersededNodes: [], activeCount: actives.length};
 actives.sort((a, b) => comparePromotionStamp(readPromotionStamp(b), readPromotionStamp(a)));
 const winner = actives[0];
 const nowMs = toMillis(now, Date.now());
 const supersededNodes = actives.slice(1).map(loser => markSuperseded(graph, loser.id, winner.id, nowMs, actorId, changeSetId));
 return {activeNode: winner, supersededNodes, activeCount: 1};
}

/**
 * Atomiskt skifte till `active` ("Gällande") med exakt en aktiv instans per `conceptSeriesId`
 * och deterministisk tie-break `(promotedAt, opId, actorId)`.
 * @param {Parameters<typeof getNode>[0]} graph
 * @param {string} instanceNodeId
 * @param {Record<string, any>} [opts]
 */
export function promoteToActive(
 graph,
 instanceNodeId,
 {
  actorId = 'system',
  now = Date.now(),
  opId = '',
  promotedAt = null,
  conceptSeriesId = null,
  changeSetId = null,
  enforceAccess = false,
  directory = null,
  labelRegistry = null
 } = {}
) {
 const target = getNode(graph, instanceNodeId);
 if (!target) throw new Error(`Kan inte befordra okänd konceptinstans "${instanceNodeId}".`);
 if (enforceAccess) {
  const access = evaluateAccess(graph, target.id, actorId, 'WRITE', {directory, labelRegistry});
  if (!access.allowed) throw new Error(`Saknar behörighet för att markera "${target.id}" som Gällande (${access.reason}).`);
 }
 const nowMs = toMillis(now, Date.now());
 const promoMs = toMillis(promotedAt ?? nowMs, nowMs);
 const promoOpId = String(opId || `op_${promoMs}_${target.provenance?.revisionId || 'rev_1'}`);
 const promoActor = String(actorId || 'system').trim() || 'system';
 const seriesId = String(conceptSeriesId || resolveConceptSeriesId(graph, target) || target.id).trim();
 const stamp = {promotedAt: promoMs, opId: promoOpId, actorId: promoActor, nodeId: target.id};

 const siblings = listSeriesInstances(graph, seriesId, {includeArchived: false}).filter(n => n.id !== target.id);
 const currentActive = siblings
  .filter(n => normalizeLifecycleStatus(n.lifecycleStatus ?? n.properties?.lifecycleStatus) === 'active')
  .sort((a, b) => comparePromotionStamp(readPromotionStamp(b), readPromotionStamp(a)))[0];

 if (currentActive && comparePromotionStamp(readPromotionStamp(currentActive), stamp) > 0) {
  const supersededTarget = updateNode(
   graph,
   target.id,
   {
    conceptSeriesId: seriesId,
    lifecycleStatus: 'superseded',
    unbound: false,
    archived: false,
    promotion: stamp,
    supersededAt: nowMs,
    supersededByNodeId: currentActive.id,
    properties: {
     conceptSeriesId: seriesId,
     lifecycleStatus: 'superseded',
     unbound: false,
     promotedAt: promoMs,
     promotionOpId: promoOpId,
     promotedBy: promoActor,
     supersededAt: nowMs,
     supersededByNodeId: currentActive.id
    }
   },
   {actorId: promoActor, now: nowMs, changeSetId}
  );
  const reconciled = reconcileSeriesActive(graph, seriesId, {actorId: promoActor, now: nowMs, changeSetId});
  return {
   ok: true,
   won: false,
   conceptSeriesId: seriesId,
   activeNode: reconciled.activeNode,
   promotedNode: supersededTarget,
   supersededNodes: [supersededTarget, ...reconciled.supersededNodes],
   activeCount: reconciled.activeCount
  };
 }

 const activeNode = updateNode(
  graph,
  target.id,
  {
   conceptSeriesId: seriesId,
   lifecycleStatus: 'active',
   unbound: false,
   archived: false,
   promotion: stamp,
   properties: {conceptSeriesId: seriesId, lifecycleStatus: 'active', unbound: false, promotedAt: promoMs, promotionOpId: promoOpId, promotedBy: promoActor}
  },
  {actorId: promoActor, now: nowMs, changeSetId}
 );
 const supersededNodes = siblings
  .filter(s => normalizeLifecycleStatus(s.lifecycleStatus ?? s.properties?.lifecycleStatus) === 'active')
  .map(s => markSuperseded(graph, s.id, activeNode.id, nowMs, promoActor, changeSetId));

 return {ok: true, won: true, conceptSeriesId: seriesId, activeNode, promotedNode: activeNode, supersededNodes, activeCount: 1};
}

/** Skapar ett friktionsfritt "Löst utkast" (`unbound: true`) utan krav på koncept- eller mappval. */
export function createUnboundDraft(
 graph,
 {
  id = undefined,
  appType = 'notes',
  title = UNBOUND_DRAFT_LABEL,
  doc = null,
  tags = [],
  collectionIds = [],
  security = undefined,
  actorId = 'system',
  now = Date.now(),
  partitionStore = null
 } = {}
) {
 const created = addNode(
  graph,
  {
   id,
   kind: 'facet',
   appType,
   parentId: null,
   title:
    String(title || UNBOUND_DRAFT_LABEL)
     .trim()
     .slice(0, 180) || UNBOUND_DRAFT_LABEL,
   tags,
   collectionIds,
   unbound: true,
   lifecycleStatus: 'draft',
   properties: {unbound: true, lifecycleStatus: 'draft'},
   payload: doc,
   ...(security ? {security} : {})
  },
  {actorId, now}
 );
 if (partitionStore && requiresSecurityPartition(created) && doc !== null && doc !== undefined) {
  partitionStore.set(created.payloadRef, structuredClone(doc));
  created.payload = null;
 }
 return created;
}

/** 1-klicks bindning av ett löst utkast (`unbound: true`) till ett Koncept ("Fäst på Koncept…"). */
export function bindToConcept(
 graph,
 draftNodeId,
 conceptNodeId,
 {actorId = 'system', now = Date.now(), lifecycleStatus = null, changeSetId = null, enforceAccess = false, directory = null, labelRegistry = null} = {}
) {
 const draft = getNode(graph, draftNodeId);
 if (!draft) throw new Error(`Löst utkast "${draftNodeId}" finns inte.`);
 const concept = getNode(graph, conceptNodeId);
 if (!concept) throw new Error(`Målkoncept "${conceptNodeId}" finns inte.`);
 if (enforceAccess) {
  if (
   !evaluateAccess(graph, draft.id, actorId, 'WRITE', {directory, labelRegistry}).allowed ||
   !evaluateAccess(graph, concept.id, actorId, 'WRITE', {directory, labelRegistry}).allowed
  ) {
   throw new Error(`Saknar behörighet för att fästa "${draft.id}" på "${concept.id}".`);
  }
 }
 const resolvedStatus = lifecycleStatus
  ? normalizeLifecycleStatus(lifecycleStatus)
  : normalizeLifecycleStatus(draft.lifecycleStatus ?? draft.properties?.lifecycleStatus ?? 'draft');
 const seriesId = concept.kind === 'concept_series' ? concept.id : resolveConceptSeriesId(graph, concept);
 const nowMs = toMillis(now, Date.now());
 const bound = updateNode(
  graph,
  draft.id,
  {
   parentId: concept.id,
   unbound: false,
   boundConceptId: concept.id,
   lifecycleStatus: resolvedStatus,
   ...(seriesId ? {conceptSeriesId: seriesId} : {}),
   properties: {
    unbound: false,
    boundConceptId: concept.id,
    lifecycleStatus: resolvedStatus,
    ...(seriesId ? {conceptSeriesId: seriesId} : {}),
    boundAt: nowMs,
    boundBy: actorId
   }
  },
  {actorId, now: nowMs, changeSetId}
 );
 return {ok: true, node: bound, conceptNode: concept, unbound: false};
}

function projectZeroLeakNode(graph, node, principalId, {directory = null, labelRegistry = null, partitionStore = null} = {}) {
 const access = evaluateAccess(graph, node.id, principalId, 'READ', {directory, labelRegistry});
 if (!access.allowed) {
  if (access.denyMode === 'invisible') return null;
  return {id: node.id, kind: node.kind, appType: node.appType ?? null, redacted: true, labelHint: access.labels?.[0] ?? null};
 }
 const payload =
  partitionStore && partitionStore.has(node.payloadRef) ? structuredClone(partitionStore.get(node.payloadRef)) : structuredClone(node.payload ?? null);
 return {
  id: node.id,
  kind: node.kind,
  appType: node.appType ?? null,
  parentId: node.parentId,
  collectionIds: [...node.collectionIds],
  tags: [...node.tags],
  title: node.title,
  properties: structuredClone(node.properties || {}),
  payload,
  provenance: structuredClone(node.provenance),
  securitySummary: {labels: [...access.labels], declassifiedAggregate: Boolean(node.security?.declassifiedAggregate)},
  redacted: false
 };
}

/** Listar lösa utkast med Zero-Leak-filtrering när `principalId` anges. */
export function listUnboundDrafts(
 graph,
 {principalId = null, directory = null, labelRegistry = null, partitionStore = null, appType = null, includeArchived = false, includeRedacted = false} = {}
) {
 if (!graph?.nodes) return [];
 const out = [];
 for (const node of graph.nodes.values()) {
  if (!includeArchived && node.archived) continue;
  if (!isUnboundNode(node)) continue;
  if (appType && node.appType !== appType) continue;
  if (principalId) {
   const proj = projectZeroLeakNode(graph, node, principalId, {directory, labelRegistry, partitionStore});
   if (!proj || (proj.redacted && !includeRedacted)) continue;
   out.push(proj);
  } else {
   out.push(node);
  }
 }
 return out;
}

/** Projicerar ett Koncepts livscykel, serietillhörighet, löst-status och bilagor med Zero-Leak-skydd. */
export function projectConceptLifecycleForPrincipal(graph, conceptNodeId, principalId, {directory = null, labelRegistry = null, partitionStore = null} = {}) {
 const raw = getNode(graph, conceptNodeId);
 if (!raw) return null;
 const proj = projectZeroLeakNode(graph, raw, principalId, {directory, labelRegistry, partitionStore});
 if (!proj || proj.redacted) return proj;
 const badge = getLifecycleBadge(raw);
 return {
  ...proj,
  conceptSeriesId: resolveConceptSeriesId(graph, raw),
  lifecycleStatus: badge.status,
  lifecycleLabel: badge.label,
  unbound: badge.unbound,
  unboundLabel: badge.unboundLabel,
  ancestors: getAncestors(graph, conceptNodeId).map(a => ({id: a.id, kind: a.kind, title: a.title})),
  attachments: listConceptAttachments(graph, conceptNodeId, principalId, {directory, labelRegistry, partitionStore})
 };
}

/** Skapar lättviktsmetadata för en Studio-flik (`unbound: true` by default tills fliken fästs på ett Koncept). */
export function createStudioTabLifecycleMeta({
 tabId,
 tool = 'notes',
 roomId = '',
 title = '',
 boundConceptId = null,
 lifecycleStatus = 'draft',
 actorId = 'local',
 now = Date.now()
}) {
 const cleanBound = boundConceptId ? String(boundConceptId).trim() : null;
 return {
  tabId: String(tabId || ''),
  tool: String(tool || 'notes'),
  roomId: String(roomId || ''),
  title: String(title || ''),
  unbound: !cleanBound,
  boundConceptId: cleanBound,
  lifecycleStatus: normalizeLifecycleStatus(lifecycleStatus),
  updatedAt: now,
  updatedBy: String(actorId || 'local'),
  provenance: createProvenance({actorId, now})
 };
}
