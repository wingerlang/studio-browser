// Enhetliga bilagefacets ovanpå Blob Store + SourceObject med Zero-Leak ReBAC-projektion.
// 100 % webbläsarren ESM utan node:*-beroenden.

import {addNode, getChildren, getNode} from './node.mjs';
import {sanitizeImageUrl, sanitizeUrl} from './sanitize.mjs';
import {evaluateAccess, requiresSecurityPartition} from './security.mjs';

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

function clampText(value, max = 240) {
 return String(value ?? '')
  .replace(/\s+/g, ' ')
  .trim()
  .slice(0, max);
}

/**
 * Normaliserar bilagemetadata från `source/blobStore.mjs` eller `SourceObject.media[]` utan osäkra URL:er.
 * @param {Record<string, any> | null | undefined} raw
 */
export function normalizeAttachmentMeta(raw) {
 if (!raw || typeof raw !== 'object') return null;
 const blobId = typeof raw.blobId === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(raw.blobId) ? raw.blobId : '';
 const rawUrl = typeof raw.url === 'string' ? sanitizeImageUrl(raw.url) || sanitizeUrl(raw.url) : '';
 const url = rawUrl ? rawUrl.slice(0, 500) : blobId ? `/api/blobs/${blobId}` : '';
 if (!url && !blobId) return null;
 const rawThumb = typeof raw.thumbUrl === 'string' ? sanitizeImageUrl(raw.thumbUrl) || sanitizeUrl(raw.thumbUrl) : '';
 const size = Number.isFinite(Number(raw.size)) && Number(raw.size) >= 0 ? Math.round(Number(raw.size)) : null;
 const width = Number.isFinite(Number(raw.width)) && Number(raw.width) > 0 ? Math.round(Number(raw.width)) : null;
 const height = Number.isFinite(Number(raw.height)) && Number(raw.height) > 0 ? Math.round(Number(raw.height)) : null;
 return {
  blobId,
  sha256: typeof raw.sha256 === 'string' && /^[a-f0-9]{64}$/i.test(raw.sha256) ? raw.sha256.toLowerCase() : blobId,
  url,
  thumbUrl: rawThumb ? rawThumb.slice(0, 500) : url,
  mime: clampText(raw.mime, 80) || 'application/octet-stream',
  filename: clampText(raw.filename, 140) || 'bilaga',
  size,
  width,
  height,
  createdAt: toMillis(raw.createdAt, Date.now())
 };
}

function resolveAttachmentSecurity({visibilityPartition = 'office', ownerPrincipalId = null, actorId = 'system', security = undefined}) {
 if (security && typeof security === 'object') return security;
 if (visibilityPartition === 'private') {
  const owner = String(ownerPrincipalId || actorId || 'system').trim();
  return {
   inheritParent: false,
   denyMode: 'invisible',
   labels: ['PRIVAT'],
   rules: [{principalId: owner, effect: 'ALLOW', actions: ['READ', 'WRITE', 'SHARE', 'PRESENT']}]
  };
 }
 return undefined;
}

/**
 * Skapar en enhetlig bilage-facet ovanpå `blobStore.mjs`-metadata och/eller `SourceObject`.
 * Privata bilagor skyddas automatiskt med `inheritParent:false` + `denyMode:'invisible'` och läggs i `partitionStore`.
 * @param {Parameters<typeof addNode>[0]} graph
 * @param {string | null} conceptNodeId
 * @param {Record<string, any>} [opts]
 */
export function createAttachmentFacet(
 graph,
 conceptNodeId,
 {
  id = undefined,
  blobMeta = null,
  sourceObject = null,
  sourceRoomId = null,
  title = '',
  tags = [],
  visibilityPartition = null,
  ownerPrincipalId = null,
  security = undefined,
  unbound = false,
  actorId = 'system',
  now = Date.now(),
  partitionStore = null
 } = {}
) {
 if (conceptNodeId && !getNode(graph, conceptNodeId)) {
  throw new Error(`Koncept "${conceptNodeId}" finns inte.`);
 }
 const attachment = normalizeAttachmentMeta(blobMeta || sourceObject?.media?.[0] || null);
 if (!attachment) {
  throw new Error('createAttachmentFacet kräver giltig blobMeta eller sourceObject.media[0].');
 }
 const effectivePartition =
  visibilityPartition ||
  (sourceObject?.visibility === 'private' || sourceObject?.visibilityPartition === 'private' ? 'private' : sourceObject?.visibilityPartition || 'office');
 const owner = ownerPrincipalId || sourceObject?.ownerPrincipalId || actorId;
 const effectiveSecurity = resolveAttachmentSecurity({visibilityPartition: effectivePartition, ownerPrincipalId: owner, actorId, security});
 const isUnbound = Boolean(unbound || !conceptNodeId);
 const payload = {
  kind: 'attachment',
  attachment,
  sourceRoomId: sourceRoomId || null,
  sourceObjectId: sourceObject?.id || null,
  visibilityPartition: effectivePartition,
  ...(sourceObject ? {sourceObject: structuredClone(sourceObject)} : {})
 };
 const facetTitle = clampText(title || sourceObject?.title || attachment.filename, 180) || 'Bilaga';
 const mergedTags = [...new Set([...(Array.isArray(tags) ? tags : []), ...(Array.isArray(sourceObject?.tags) ? sourceObject.tags : []), 'bilaga'])];
 const node = addNode(
  graph,
  {
   id,
   kind: 'facet',
   appType: 'source',
   facetRole: 'attachment',
   parentId: isUnbound ? null : conceptNodeId,
   unbound: isUnbound,
   boundConceptId: isUnbound ? null : conceptNodeId,
   lifecycleStatus: 'draft',
   title: facetTitle,
   tags: mergedTags,
   properties: {
    facetRole: 'attachment',
    unbound: isUnbound,
    visibilityPartition: effectivePartition,
    blobId: attachment.blobId,
    mime: attachment.mime,
    filename: attachment.filename,
    size: attachment.size,
    url: attachment.url,
    sourceRoomId: sourceRoomId || null,
    sourceObjectId: sourceObject?.id || null
   },
   payload,
   ...(effectiveSecurity ? {security: effectiveSecurity} : {})
  },
  {actorId, now}
 );
 if (partitionStore && requiresSecurityPartition(node)) {
  partitionStore.set(node.payloadRef, structuredClone(payload));
  node.payload = null;
 }
 return node;
}

/**
 * Synkar bilagor från ett `Source`-dokument till ett Koncepts bilagefacets utan dubbletter.
 * @param {Parameters<typeof getNode>[0]} graph
 * @param {Record<string, any>} sourceDoc
 * @param {string} conceptNodeId
 * @param {Record<string, any>} [opts]
 */
export function syncSourceAttachmentsToConcept(
 graph,
 sourceDoc,
 conceptNodeId,
 {actorId = 'system', now = Date.now(), partitionStore = null, onlyApproved = false, onlyBound = false} = {}
) {
 if (!getNode(graph, conceptNodeId)) throw new Error(`Koncept "${conceptNodeId}" finns inte.`);
 const existingChildren = getChildren(graph, conceptNodeId).filter(n => n.facetRole === 'attachment' || n.properties?.facetRole === 'attachment');
 const seenKeys = new Set(existingChildren.map(n => `${n.properties?.sourceObjectId || ''}::${n.properties?.blobId || n.properties?.url || ''}`));
 const created = [];
 let skipped = 0;

 for (const obj of Object.values(sourceDoc?.objects || {})) {
  if (!obj || typeof obj !== 'object') continue;
  if (onlyApproved && obj.status !== 'approved') continue;
  if (onlyBound && obj.boundConceptId !== conceptNodeId) continue;
  if (obj.boundConceptId && obj.boundConceptId !== conceptNodeId) continue;
  for (const media of Array.isArray(obj.media) ? obj.media : []) {
   const norm = normalizeAttachmentMeta(media);
   if (!norm) continue;
   const key = `${obj.id || ''}::${norm.blobId || norm.url}`;
   if (seenKeys.has(key)) {
    skipped += 1;
    continue;
   }
   seenKeys.add(key);
   created.push(
    createAttachmentFacet(graph, conceptNodeId, {blobMeta: norm, sourceObject: obj, sourceRoomId: sourceDoc?.id || null, actorId, now, partitionStore})
   );
  }
 }
 return {created, skipped};
}

/**
 * Zero-Leak-projektion av alla bilagefacets under ett Koncept för en given `principalId`.
 * Privata eller nekade bilagor med `denyMode:'invisible'` ger 0 bytes och räknas inte in.
 * @param {Parameters<typeof getNode>[0]} graph
 * @param {string} conceptNodeId
 * @param {string} principalId
 * @param {{ directory?: any, labelRegistry?: any, partitionStore?: Map<string, unknown> | null }} [opts]
 */
export function listConceptAttachments(graph, conceptNodeId, principalId, {directory = null, labelRegistry = null, partitionStore = null} = {}) {
 const concept = getNode(graph, conceptNodeId);
 if (!concept) return [];
 const conceptAccess = evaluateAccess(graph, concept.id, principalId, 'READ', {directory, labelRegistry});
 if (!conceptAccess.allowed) return [];
 const out = [];
 for (const child of getChildren(graph, conceptNodeId)) {
  if (child.facetRole !== 'attachment' && child.properties?.facetRole !== 'attachment') continue;
  const access = evaluateAccess(graph, child.id, principalId, 'READ', {directory, labelRegistry});
  if (!access.allowed) {
   if (access.denyMode === 'invisible') continue;
   out.push({id: child.id, redacted: true, labelHint: access.labels?.[0] ?? null});
   continue;
  }
  const payload = partitionStore && partitionStore.has(child.payloadRef) ? partitionStore.get(child.payloadRef) : child.payload;
  out.push({
   id: child.id,
   redacted: false,
   title: child.title,
   attachment: payload?.attachment || null,
   visibilityPartition: child.properties?.visibilityPartition || 'office',
   sourceObjectId: child.properties?.sourceObjectId || null,
   provenance: structuredClone(child.provenance)
  });
 }
 return out;
}
