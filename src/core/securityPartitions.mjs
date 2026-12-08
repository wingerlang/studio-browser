// Klibbig etikettärvning, avklassificering, partitionering och snapshot-frysning för Concept Core v2.

import {getNode, materializeInheritedSecurity, resolveRefTarget, updateNode} from './node.mjs';
import {touchProvenance} from './provenance.mjs';
import {evaluateAccess, strictestDenyMode} from './securityAccess.mjs';

/**
 * Säkerställer att klibbiga etiketter, DENY-regler, taint och striktaste denyMode
 * följer med när en nod eller atom kopieras/klonas.
 * @param {Record<string, any>} sourceNode
 * @param {Record<string, any>} [targetSecurity]
 */
export function inheritSecurityOnClone(sourceNode, targetSecurity = {}) {
 const src = sourceNode?.security || {};
 const tgt = targetSecurity || {};
 const labels = [...new Set([...(src.labels || []), ...(tgt.labels || [])])];
 const srcDenies = src.inheritParent === false ? src.rules || [] : (src.rules || []).filter(r => r.effect === 'DENY');
 const mergedRules = [...(tgt.rules || [])];
 for (const d of srcDenies) {
  const exists = mergedRules.some(r => r.effect === d.effect && r.principalId === d.principalId && JSON.stringify(r.actions) === JSON.stringify(d.actions));
  if (!exists) mergedRules.push(structuredClone(d));
 }
 const denyMode = strictestDenyMode([src.denyMode || 'redacted', tgt.denyMode || 'redacted']);
 const taintedByNodeIds = src.declassifiedAggregate
  ? [...(tgt.taintedByNodeIds || [])]
  : [...new Set([...(src.taintedByNodeIds || []), ...(tgt.taintedByNodeIds || [])])];

 return {
  inheritParent: src.inheritParent === false || tgt.inheritParent === false ? false : true,
  rules: mergedRules,
  labels,
  denyMode,
  taintedByNodeIds,
  declassifiedAggregate: Boolean(tgt.declassifiedAggregate)
 };
}

/**
 * Avklassificerar etiketter eller godkänner aggregerad formelvy (kräver DECLASSIFY-behörighet).
 * Loggar alltid händelsen i `auditLog`.
 * @param {any} graph
 * @param {string} nodeId
 * @param {{ principalId: string, directory?: any, labelRegistry?: any, removeLabels?: string[], approveAggregate?: boolean, reason?: string, auditLog?: any[], now?: number | string }} opts
 */
export function declassifyNode(
 graph,
 nodeId,
 {principalId, directory = null, labelRegistry = null, removeLabels = [], approveAggregate = false, reason = '', auditLog = [], now = Date.now()}
) {
 const check = evaluateAccess(graph, nodeId, principalId, 'DECLASSIFY', {directory, labelRegistry});
 if (!check.allowed) {
  throw new Error(`Behörighet saknas för DECLASSIFY på nod "${nodeId}" (${check.reason}).`);
 }
 const node = getNode(graph, nodeId);
 const removeSet = new Set((Array.isArray(removeLabels) ? removeLabels : []).map(v => String(v)));
 const nextLabels = (node.security?.labels || []).filter(l => !removeSet.has(l));
 const nextSecurity = {
  ...node.security,
  labels: nextLabels,
  ...(approveAggregate ? {declassifiedAggregate: true} : {})
 };

 const updated = {
  ...node,
  security: nextSecurity,
  provenance: touchProvenance(node.provenance, {actorId: String(principalId), now})
 };
 graph.nodes.set(node.id, updated);

 const entry = {
  at: new Date(Number(now) || Date.now()).toISOString(),
  principalId: String(principalId),
  nodeId: node.id,
  removedLabels: [...removeSet],
  approveAggregate: Boolean(approveAggregate),
  reason: String(reason || '')
 };
 if (Array.isArray(auditLog)) {
  auditLog.push(entry);
 }
 return {node: updated, auditEntry: entry};
}

/**
 * Avgör om en nod ska brytas ut till en egen fysisk säkerhetspartition.
 * @param {Record<string, any>} node
 */
export function requiresSecurityPartition(node) {
 if (
  node?.visibilityPartition === 'private' ||
  node?.visibility === 'private' ||
  node?.properties?.visibilityPartition === 'private' ||
  node?.properties?.visibility === 'private'
 ) {
  return true;
 }
 const sec = node?.security;
 if (!sec) return false;
 return (
  sec.inheritParent === false ||
  (Array.isArray(sec.rules) && sec.rules.length > 0) ||
  (Array.isArray(sec.labels) && sec.labels.length > 0) ||
  (Array.isArray(sec.taintedByNodeIds) && sec.taintedByNodeIds.length > 0)
 );
}

/**
 * Isolerad nyckel-värde-lagring per `payloadRef` så skyddad data inte bäddas in i föräldranodens payload.
 */
export function createPartitionStore() {
 const map = new Map();
 return {
  set(payloadRef, payload) {
   map.set(String(payloadRef), structuredClone(payload));
  },
  get(payloadRef) {
   return map.has(String(payloadRef)) ? structuredClone(map.get(String(payloadRef))) : null;
  },
  has(payloadRef) {
   return map.has(String(payloadRef));
  },
  delete(payloadRef) {
   return map.delete(String(payloadRef));
  },
  keys() {
   return [...map.keys()];
  }
 };
}

/**
 * Fryser en live RefNode till en `snapshot`.
 * Om `declassifyForPublic` är false klistras målnodens effektiva etiketter/DENY-regler fast på
 * RefNoden så att den frysta ögonblicksbilden aldrig kringgår skydd.
 * Om `declassifyForPublic` är true krävs `DECLASSIFY` på målet (loggas i `auditLog`).
 */
export function freezeRefSnapshot(
 graph,
 refNodeId,
 {principalId, directory = null, labelRegistry = null, partitionStore = null, declassifyForPublic = false, reason = '', auditLog = [], now = Date.now()}
) {
 const refNode = getNode(graph, refNodeId);
 if (!refNode || refNode.kind !== 'ref') {
  throw new Error(`Nod "${refNodeId}" är inte en RefNode.`);
 }
 const resolved = resolveRefTarget(graph, refNodeId);
 if (!resolved.ok || !resolved.target) {
  throw new Error(`Kunde inte lösa RefNode-mål för "${refNodeId}" (${resolved.reason}).`);
 }
 const target = resolved.target;

 const readCheck = evaluateAccess(graph, target.id, principalId, 'READ', {directory, labelRegistry});
 if (!readCheck.allowed) {
  throw new Error(`Saknar READ-behörighet för att frysa "${target.id}" (${readCheck.reason}).`);
 }

 const targetPayload =
  partitionStore && partitionStore.has(target.payloadRef) ? partitionStore.get(target.payloadRef) : structuredClone(target.payload ?? null);

 const snapshotData = {
  targetNodeId: target.id,
  title: target.title,
  properties: structuredClone(target.properties || {}),
  payload: targetPayload,
  frozenAt: new Date(Number(now) || Date.now()).toISOString(),
  frozenBy: String(principalId)
 };

 let nextSecurity;
 if (declassifyForPublic) {
  const declCheck = evaluateAccess(graph, target.id, principalId, 'DECLASSIFY', {directory, labelRegistry});
  if (!declCheck.allowed) {
   throw new Error(`Behörighet saknas för DECLASSIFY vid publik frysning av "${target.id}" (${declCheck.reason}).`);
  }
  nextSecurity = {
   inheritParent: true,
   rules: (refNode.security?.rules || []).filter(r => r.effect === 'ALLOW'),
   labels: [],
   denyMode: 'redacted',
   taintedByNodeIds: [],
   declassifiedAggregate: true
  };
  if (Array.isArray(auditLog)) {
   auditLog.push({
    at: snapshotData.frozenAt,
    principalId: String(principalId),
    nodeId: refNode.id,
    targetNodeId: target.id,
    action: 'FREEZE_DECLASSIFIED_SNAPSHOT',
    reason: String(reason || '')
   });
  }
 } else {
  const targetMat = materializeInheritedSecurity(graph, target.id) || {};
  nextSecurity = inheritSecurityOnClone({security: targetMat}, refNode.security || {});
 }

 const updated = updateNode(
  graph,
  refNode.id,
  {
   ref: {
    targetNodeId: target.id,
    mode: 'snapshot',
    snapshotData
   },
   security: nextSecurity
  },
  {actorId: String(principalId), now}
 );

 return {node: updated, snapshotData};
}
