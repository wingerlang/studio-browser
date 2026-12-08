// Universell Node-modell för Concept Core v2:
// Stöder allt från platta team till djupa koncernträd, konceptinstanser (t.ex. Månadsmöte Dec)
// med delade egenskaper och barn-facets, tvärgående samlingar ("AW"), kloning och RefNode-transkludering.
// Ren ESM utan externa beroenden.

import {createProvenance, touchProvenance} from './provenance.mjs';

export const NODE_KINDS = Object.freeze(['org_unit', 'concept_series', 'concept_instance', 'facet', 'block', 'atom', 'ref']);

export const REF_MODES = Object.freeze(['live_embed', 'snapshot']);
export const DENY_MODES = Object.freeze(['invisible', 'redacted']);
export const EXTERNAL_SYNC_MODES = Object.freeze(['delta', 'webhook', 'poll', 'manual']);

const KNOWN_NODE_KEYS = new Set([
 'id',
 'kind',
 'appType',
 'parentId',
 'collectionIds',
 'tags',
 'title',
 'properties',
 'externalBindings',
 'payloadRef',
 'payload',
 'ref',
 'provenance',
 'security',
 'pinned',
 'lastOpenedAt',
 'archived'
]);

function cloneValue(val) {
 if (val === undefined) return undefined;
 return structuredClone(val);
}

function uniqueStrings(list) {
 if (!Array.isArray(list)) return [];
 const out = [];
 const seen = new Set();
 for (const item of list) {
  const s = String(item ?? '').trim();
  if (!s || seen.has(s)) continue;
  seen.add(s);
  out.push(s);
 }
 return out;
}

function normalizeSecurity(raw) {
 const s = raw && typeof raw === 'object' ? raw : {};
 const rules = Array.isArray(s.rules)
  ? s.rules
     .filter(r => r && typeof r === 'object' && r.principalId)
     .map(r => ({
      principalId: String(r.principalId).trim(),
      effect: r.effect === 'DENY' ? 'DENY' : 'ALLOW',
      actions: uniqueStrings(Array.isArray(r.actions) ? r.actions : ['READ'])
     }))
  : [];
 return {
  inheritParent: s.inheritParent !== false,
  rules,
  labels: uniqueStrings(s.labels),
  denyMode: DENY_MODES.includes(s.denyMode) ? s.denyMode : 'redacted',
  taintedByNodeIds: uniqueStrings(s.taintedByNodeIds),
  declassifiedAggregate: Boolean(s.declassifiedAggregate)
 };
}

function normalizeRef(rawRef, kind) {
 if (kind !== 'ref') return null;
 const r = rawRef && typeof rawRef === 'object' ? rawRef : {};
 const targetNodeId = String(r.targetNodeId ?? '').trim();
 if (!targetNodeId) {
  throw new Error('En RefNode (kind === "ref") måste ange ref.targetNodeId.');
 }
 const mode = REF_MODES.includes(r.mode) ? r.mode : 'live_embed';
 return {
  targetNodeId,
  mode,
  ...(r.subTargetId ? {subTargetId: String(r.subTargetId).trim()} : {}),
  ...(r.snapshotData !== undefined ? {snapshotData: cloneValue(r.snapshotData)} : {})
 };
}

/**
 * Normaliserar en `ExternalBinding` (Outlook-kalender, Entra, Tidig, ekonomi m.fl.).
 * @param {Record<string, any>} raw
 */
export function normalizeExternalBinding(raw) {
 if (!raw || typeof raw !== 'object') {
  throw new Error('ExternalBinding måste vara ett objekt.');
 }
 const provider = String(raw.provider ?? '').trim();
 const externalId = String(raw.externalId ?? '').trim();
 if (!provider) {
  throw new Error('ExternalBinding måste ange `provider`.');
 }
 if (!externalId) {
  throw new Error('ExternalBinding måste ange `externalId`.');
 }
 const syncMode = EXTERNAL_SYNC_MODES.includes(raw.syncMode) ? raw.syncMode : 'delta';
 const out = {
  ...cloneValue(raw),
  provider,
  externalId,
  syncMode
 };
 if (raw.iCalUId !== undefined && raw.iCalUId !== null && String(raw.iCalUId).trim()) {
  out.iCalUId = String(raw.iCalUId).trim();
 } else {
  delete out.iCalUId;
 }
 if (raw.lastSyncedAt) {
  out.lastSyncedAt = String(raw.lastSyncedAt).trim();
 } else {
  delete out.lastSyncedAt;
 }
 if (raw.deltaTokenRef) {
  out.deltaTokenRef = String(raw.deltaTokenRef).trim();
 } else {
  delete out.deltaTokenRef;
 }
 return out;
}

function normalizeExternalBindings(list) {
 if (!Array.isArray(list)) return [];
 const out = [];
 const seen = new Map();
 for (const item of list) {
  if (!item || typeof item !== 'object') continue;
  const norm = normalizeExternalBinding(item);
  const key = `${norm.provider}::${norm.iCalUId || norm.externalId}`;
  if (seen.has(key)) {
   out[seen.get(key)] = norm;
  } else {
   seen.set(key, out.length);
   out.push(norm);
  }
 }
 return out;
}

let autoNodeCounter = 0;

function defaultIdGenerator() {
 autoNodeCounter += 1;
 return `node_${Date.now().toString(36)}_${autoNodeCounter.toString(36)}`;
}

function preserveUnknownFields(source, target) {
 if (!source || typeof source !== 'object') return target;
 for (const [k, v] of Object.entries(source)) {
  if (KNOWN_NODE_KEYS.has(k) || k in target) continue;
  target[k] = cloneValue(v);
 }
 return target;
}

/**
 * Skapar och normaliserar en universell Concept-nod.
 * @param {Record<string, any>} input
 * @param {{ actorId?: string, now?: number | string, idGenerator?: () => string, changeSetId?: string | null }} [opts]
 */
export function createNode(input, {actorId = 'system', now = Date.now(), idGenerator = defaultIdGenerator} = {}) {
 if (!input || typeof input !== 'object') {
  throw new Error('createNode kräver ett objekt.');
 }
 const kind = String(input.kind ?? '').trim();
 if (!NODE_KINDS.includes(kind)) {
  throw new Error(`Ogiltig NodeKind "${kind}". Giltiga: ${NODE_KINDS.join(', ')}.`);
 }

 const id = String(input.id ?? idGenerator()).trim();
 if (!id) {
  throw new Error('Nodens id får inte vara tomt.');
 }
 const parentId = input.parentId === undefined || input.parentId === null || input.parentId === '' ? null : String(input.parentId).trim();
 if (parentId === id) {
  throw new Error(`Nod "${id}" kan inte vara sin egen förälder.`);
 }

 const ref = normalizeRef(input.ref, kind);
 const properties = input.properties && typeof input.properties === 'object' && !Array.isArray(input.properties) ? cloneValue(input.properties) : {};

 const provenance =
  input.provenance && typeof input.provenance === 'object'
   ? createProvenance({
      actorId: input.provenance.updatedBy || input.provenance.createdBy || actorId,
      changeSetId: input.provenance.changeSetId ?? null,
      clonedFromNodeId: input.provenance.clonedFromNodeId ?? null,
      now: input.provenance.updatedAt || input.provenance.createdAt || now,
      revisionId: input.provenance.revisionId ?? null
     })
   : createProvenance({actorId, now});

 // Bevara ev. skilt createdBy/createdAt om provenance redan angavs
 if (input.provenance?.createdBy) provenance.createdBy = String(input.provenance.createdBy);
 if (input.provenance?.createdAt) provenance.createdAt = String(input.provenance.createdAt);

 const node = {
  id,
  kind,
  appType: input.appType ? String(input.appType).trim() : null,
  parentId,
  collectionIds: uniqueStrings(input.collectionIds),
  tags: uniqueStrings(input.tags),
  title: String(input.title ?? ''),
  properties,
  ...(Array.isArray(input.externalBindings) ? {externalBindings: normalizeExternalBindings(input.externalBindings)} : {}),
  payloadRef: input.payloadRef ? String(input.payloadRef).trim() : `payload:${id}`,
  payload: input.payload !== undefined ? cloneValue(input.payload) : null,
  ...(ref ? {ref} : {}),
  provenance,
  security: normalizeSecurity(input.security),
  pinned: Boolean(input.pinned),
  lastOpenedAt: input.lastOpenedAt ? String(input.lastOpenedAt) : null,
  archived: Boolean(input.archived)
 };

 return preserveUnknownFields(input, node);
}

/**
 * Skapar en grafcontainer för Concept-noder med förälder->barn-index.
 * @param {Record<string, any>[]} [initialNodes]
 * @param {{ actorId?: string, now?: number | string }} [opts]
 */
export function createNodeGraph(initialNodes = [], opts = {}) {
 const graph = {
  nodes: new Map(),
  childrenByParent: new Map()
 };
 for (const raw of initialNodes) {
  addNode(graph, raw, opts);
 }
 return graph;
}

function indexChild(graph, parentId, childId) {
 const key = parentId ?? null;
 let set = graph.childrenByParent.get(key);
 if (!set) {
  set = new Set();
  graph.childrenByParent.set(key, set);
 }
 set.add(childId);
}

function unindexChild(graph, parentId, childId) {
 const key = parentId ?? null;
 const set = graph.childrenByParent.get(key);
 if (!set) return;
 set.delete(childId);
 if (set.size === 0) graph.childrenByParent.delete(key);
}

/**
 * Kontrollerar om `newParentId` skulle skapa en cykel i förälderträdet under `nodeId`.
 * @param {ReturnType<typeof createNodeGraph>} graph
 * @param {string} nodeId
 * @param {string | null} newParentId
 */
export function wouldCreateParentCycle(graph, nodeId, newParentId) {
 if (!newParentId) return false;
 if (newParentId === nodeId) return true;
 const visited = new Set([nodeId]);
 let cursor = newParentId;
 while (cursor) {
  if (visited.has(cursor)) return true;
  visited.add(cursor);
  const parentNode = graph.nodes.get(cursor);
  if (!parentNode) break;
  cursor = parentNode.parentId;
 }
 return false;
}

/**
 * Lägger till en ny nod i grafen (med duplikat- och cykelskydd).
 * @param {ReturnType<typeof createNodeGraph>} graph
 * @param {Record<string, any>} nodeInput
 * @param {{ actorId?: string, now?: number | string, idGenerator?: () => string, changeSetId?: string | null }} [opts]
 */
export function addNode(graph, nodeInput, opts = {}) {
 const node = createNode(nodeInput, opts);
 if (graph.nodes.has(node.id)) {
  throw new Error(`Nod med id "${node.id}" finns redan i grafen.`);
 }
 if (wouldCreateParentCycle(graph, node.id, node.parentId)) {
  throw new Error(`Förälderkedjan för "${node.id}" skulle skapa en cykel.`);
 }
 graph.nodes.set(node.id, node);
 indexChild(graph, node.parentId, node.id);
 return node;
}

/** @param {ReturnType<typeof createNodeGraph>} graph @param {string} id */
export function getNode(graph, id) {
 return graph?.nodes?.get(String(id ?? '')) ?? null;
}

/**
 * Uppdaterar en befintlig nod; bevarar okända fält i både noden och `properties`
 * och stöder explicit radering via `deleteProperties`.
 * @param {ReturnType<typeof createNodeGraph>} graph
 * @param {string} id
 * @param {Record<string, any>} patch
 * @param {{ actorId?: string, now?: number | string, changeSetId?: string | null }} [opts]
 */
export function updateNode(graph, id, patch = {}, {actorId = 'system', now = Date.now(), changeSetId = null} = {}) {
 const existing = getNode(graph, id);
 if (!existing) {
  throw new Error(`Kan inte uppdatera okänd nod "${id}".`);
 }

 const nextParentId =
  'parentId' in patch
   ? patch.parentId === null || patch.parentId === '' || patch.parentId === undefined
    ? null
    : String(patch.parentId).trim()
   : existing.parentId;

 if (nextParentId !== existing.parentId && wouldCreateParentCycle(graph, existing.id, nextParentId)) {
  throw new Error(`Flytt av "${existing.id}" till "${nextParentId}" skulle skapa en cykel.`);
 }

 const nextProperties = cloneValue(existing.properties || {});
 if (patch.properties && typeof patch.properties === 'object' && !Array.isArray(patch.properties)) {
  for (const [k, v] of Object.entries(patch.properties)) {
   nextProperties[k] = cloneValue(v);
  }
 }
 if (Array.isArray(patch.deleteProperties)) {
  for (const k of patch.deleteProperties) {
   delete nextProperties[String(k)];
  }
 }

 const nextKind = existing.kind;
 const nextRef = nextKind === 'ref' ? normalizeRef('ref' in patch ? {...existing.ref, ...patch.ref} : existing.ref, nextKind) : undefined;

 const updated = {
  ...existing,
  title: 'title' in patch ? String(patch.title ?? '') : existing.title,
  appType: 'appType' in patch ? (patch.appType ? String(patch.appType).trim() : null) : existing.appType,
  parentId: nextParentId,
  collectionIds: 'collectionIds' in patch ? uniqueStrings(patch.collectionIds) : [...existing.collectionIds],
  tags: 'tags' in patch ? uniqueStrings(patch.tags) : [...existing.tags],
  properties: nextProperties,
  ...('externalBindings' in patch
   ? {externalBindings: normalizeExternalBindings(patch.externalBindings)}
   : Array.isArray(existing.externalBindings)
     ? {externalBindings: cloneValue(existing.externalBindings)}
     : {}),
  payloadRef: 'payloadRef' in patch && patch.payloadRef ? String(patch.payloadRef).trim() : existing.payloadRef,
  payload: 'payload' in patch ? cloneValue(patch.payload) : cloneValue(existing.payload),
  ...(nextRef ? {ref: nextRef} : {}),
  security: 'security' in patch ? normalizeSecurity(patch.security) : normalizeSecurity(existing.security),
  pinned: 'pinned' in patch ? Boolean(patch.pinned) : existing.pinned,
  lastOpenedAt: 'lastOpenedAt' in patch ? (patch.lastOpenedAt ? String(patch.lastOpenedAt) : null) : existing.lastOpenedAt,
  archived: 'archived' in patch ? Boolean(patch.archived) : existing.archived,
  provenance: touchProvenance(existing.provenance, {actorId, changeSetId, now})
 };

 // Bevara ev. okända fält från både existing och patch
 preserveUnknownFields(existing, updated);
 for (const [k, v] of Object.entries(patch)) {
  if (KNOWN_NODE_KEYS.has(k) || k === 'deleteProperties') continue;
  updated[k] = cloneValue(v);
 }

 if (nextParentId !== existing.parentId) {
  unindexChild(graph, existing.parentId, existing.id);
  indexChild(graph, nextParentId, existing.id);
 }

 graph.nodes.set(updated.id, updated);
 return updated;
}

/**
 * Flyttar en nod till ny förälder med strikt cykelskydd.
 * @param {ReturnType<typeof createNodeGraph>} graph
 * @param {string} id
 * @param {string | null} newParentId
 * @param {{ actorId?: string, now?: number | string, changeSetId?: string | null }} [opts]
 */
export function moveNode(graph, id, newParentId, opts = {}) {
 return updateNode(graph, id, {parentId: newParentId ?? null}, opts);
}

/**
 * Tar bort en nod (valfritt kaskaderande över hela underträdet).
 * @param {ReturnType<typeof createNodeGraph>} graph
 * @param {string} id
 * @param {{ cascade?: boolean }} [opts]
 */
export function removeNode(graph, id, {cascade = false} = {}) {
 const node = getNode(graph, id);
 if (!node) return {removedIds: []};

 const children = getChildren(graph, id);
 if (children.length > 0 && !cascade) {
  throw new Error(`Noden "${id}" har ${children.length} barn; ange cascade: true för att ta bort underträdet.`);
 }

 const removedIds = [];
 if (cascade) {
  for (const child of children) {
   const res = removeNode(graph, child.id, {cascade: true});
   removedIds.push(...res.removedIds);
  }
 }

 unindexChild(graph, node.parentId, node.id);
 graph.childrenByParent.delete(node.id);
 graph.nodes.delete(node.id);
 removedIds.push(node.id);
 return {removedIds};
}

/** Returnerar direkta barn till `id` (eller rotnoder om `id` är null). */
export function getChildren(graph, id) {
 const key = id === null || id === undefined ? null : String(id);
 const set = graph?.childrenByParent?.get(key);
 if (!set) return [];
 const out = [];
 for (const childId of set) {
  const n = graph.nodes.get(childId);
  if (n) out.push(n);
 }
 return out;
}

/** Returnerar förälderkedjan ordnad från rot -> närmaste förälder. */
export function getAncestors(graph, id) {
 const ancestors = [];
 const visited = new Set([String(id ?? '')]);
 let cursor = getNode(graph, id)?.parentId ?? null;
 while (cursor) {
  if (visited.has(cursor)) break;
  visited.add(cursor);
  const parent = getNode(graph, cursor);
  if (!parent) break;
  ancestors.push(parent);
  cursor = parent.parentId;
 }
 ancestors.reverse();
 return ancestors;
}

/** Returnerar alla ättlingar under `id`. */
export function getDescendants(graph, id) {
 const out = [];
 const queue = [...getChildren(graph, id)];
 const visited = new Set([String(id ?? '')]);
 while (queue.length > 0) {
  const cur = queue.shift();
  if (!cur || visited.has(cur.id)) continue;
  visited.add(cur.id);
  out.push(cur);
  for (const ch of getChildren(graph, cur.id)) {
   if (!visited.has(ch.id)) queue.push(ch);
  }
 }
 return out;
}

/** Returnerar alla direkta app-/vy-facets under en konceptinstans (t.ex. Deck, Board, Ark på Månadsmöte Dec). */
export function getFacets(graph, conceptInstanceId) {
 return getChildren(graph, conceptInstanceId).filter(n => n.kind === 'facet');
}

/**
 * Slår samman delade `properties` från rot -> föräldrar -> nod utan att mutera grafen.
 * Barn-facets ärver t.ex. mötesdatum, plats och KPI:er från sin konceptinstans.
 * @param {ReturnType<typeof createNodeGraph>} graph
 * @param {string} id
 */
export function resolveInheritedProperties(graph, id) {
 const node = getNode(graph, id);
 if (!node) return {};
 const chain = [...getAncestors(graph, id), node];
 const merged = {};
 for (const item of chain) {
  if (!item.properties || typeof item.properties !== 'object') continue;
  for (const [k, v] of Object.entries(item.properties)) {
   merged[k] = cloneValue(v);
  }
 }
 return merged;
}

/**
 * Följer en `RefNode`-kedja till sitt målobjekt med strikt cykelskydd.
 * @param {ReturnType<typeof createNodeGraph>} graph
 * @param {string} refNodeId
 * @param {{ maxDepth?: number }} [opts]
 */
export function resolveRefTarget(graph, refNodeId, {maxDepth = 12} = {}) {
 const start = getNode(graph, refNodeId);
 if (!start) {
  return {ok: false, reason: 'missing', path: [String(refNodeId ?? '')]};
 }
 if (start.kind !== 'ref') {
  return {ok: true, target: start, mode: 'live_embed', snapshotData: null, path: [start.id]};
 }

 const path = [start.id];
 const visited = new Set([start.id]);
 let current = start;
 const firstMode = current.ref?.mode || 'live_embed';
 let snapshotData = firstMode === 'snapshot' ? cloneValue(current.ref?.snapshotData ?? null) : null;

 for (let step = 0; step < maxDepth; step++) {
  const nextId = current.ref?.targetNodeId;
  if (!nextId) {
   return {ok: false, reason: 'missing', path};
  }
  if (visited.has(nextId)) {
   return {ok: false, reason: 'cycle', path: [...path, nextId]};
  }
  const nextNode = getNode(graph, nextId);
  if (!nextNode) {
   return {ok: false, reason: 'missing', path: [...path, nextId]};
  }
  path.push(nextId);
  visited.add(nextId);

  if (nextNode.kind !== 'ref') {
   return {
    ok: true,
    target: nextNode,
    mode: firstMode,
    snapshotData,
    path
   };
  }
  if (firstMode === 'live_embed' && nextNode.ref?.mode === 'snapshot' && snapshotData === null) {
   snapshotData = cloneValue(nextNode.ref?.snapshotData ?? null);
  }
  current = nextNode;
 }

 return {ok: false, reason: 'max-depth', path};
}

/**
 * Söker och filtrerar noder i grafen efter kind, appType, samling ("AW"), taggar, pinned eller text.
 * @param {ReturnType<typeof createNodeGraph>} graph
 * @param {{
 *  kind?: string | string[],
 *  appType?: string | string[],
 *  parentId?: string | null,
 *  ancestorId?: string,
 *  collectionId?: string,
 *  tag?: string,
 *  pinned?: boolean,
 *  includeArchived?: boolean,
 *  query?: string,
 *  sortBy?: 'updatedAt' | 'lastOpenedAt' | 'title',
 *  sortDir?: 'asc' | 'desc'
 * }} [opts]
 */
export function queryNodes(
 graph,
 {
  kind = undefined,
  appType = undefined,
  parentId = undefined,
  ancestorId = undefined,
  collectionId = undefined,
  tag = undefined,
  pinned = undefined,
  includeArchived = false,
  query = '',
  sortBy = 'updatedAt',
  sortDir = 'desc'
 } = {}
) {
 const kinds = kind ? new Set(Array.isArray(kind) ? kind : [kind]) : null;
 const apps = appType ? new Set(Array.isArray(appType) ? appType : [appType]) : null;
 const ancestorAllowSet = ancestorId ? new Set(getDescendants(graph, ancestorId).map(n => n.id)) : null;
 const needle = String(query ?? '')
  .trim()
  .toLowerCase();

 const matches = [];
 for (const node of graph.nodes.values()) {
  if (!includeArchived && node.archived) continue;
  if (kinds && !kinds.has(node.kind)) continue;
  if (apps && !apps.has(node.appType || '')) continue;
  if (parentId !== undefined && node.parentId !== parentId) continue;
  if (ancestorAllowSet && !ancestorAllowSet.has(node.id)) continue;
  if (collectionId && !node.collectionIds.includes(collectionId)) continue;
  if (tag && !node.tags.includes(tag)) continue;
  if (pinned !== undefined && node.pinned !== Boolean(pinned)) continue;

  if (needle) {
   const haystack = [node.title, node.appType || '', node.kind, ...node.tags, ...node.collectionIds, JSON.stringify(node.properties || {})]
    .join(' ')
    .toLowerCase();
   if (!haystack.includes(needle)) continue;
  }
  matches.push(node);
 }

 const dir = sortDir === 'asc' ? 1 : -1;
 matches.sort((a, b) => {
  if (sortBy === 'title') {
   return a.title.localeCompare(b.title, 'sv') * dir;
  }
  const ta = sortBy === 'lastOpenedAt' ? a.lastOpenedAt || '' : a.provenance?.updatedAt || '';
  const tb = sortBy === 'lastOpenedAt' ? b.lastOpenedAt || '' : b.provenance?.updatedAt || '';
  if (ta === tb) return a.id.localeCompare(b.id) * dir;
  return (ta < tb ? -1 : 1) * dir;
 });

 return matches;
}

/**
 * Materialiserar ärvda etiketter, DENY-regler, striktaste denyMode och ev. isolerad
 * `inheritParent: false`-gräns från förälderkedjan direkt på en nodens security-objekt.
 * Används vid kloning av löv-noder så klibbig säkerhet aldrig tappas under en ny förälder.
 */
export function materializeInheritedSecurity(graph, nodeId) {
 const target = getNode(graph, nodeId);
 if (!target) return null;
 const chain = [...getAncestors(graph, target.id), target];
 let cutIdx = 0;
 let hasIsolatedBoundary = false;
 for (let i = chain.length - 1; i >= 0; i--) {
  if (chain[i]?.security?.inheritParent === false) {
   cutIdx = i;
   hasIsolatedBoundary = true;
   break;
  }
 }
 const effectiveChain = chain.slice(cutIdx);
 const labels = [];
 const labelSet = new Set();
 const rules = [];
 const ruleKeys = new Set();
 let denyMode = 'redacted';

 for (const item of effectiveChain) {
  const sec = item?.security;
  if (!sec) continue;
  if (sec.denyMode === 'invisible') denyMode = 'invisible';
  for (const lbl of sec.labels || []) {
   if (!labelSet.has(lbl)) {
    labelSet.add(lbl);
    labels.push(lbl);
   }
  }
  for (const r of sec.rules || []) {
   // Vid bruten föräldragräns (inheritParent:false) materialiseras även gränsens ALLOW-regler,
   // annars räcker klibbiga DENY-regler + etiketter (plus nodens egna regler).
   if (r.effect === 'DENY' || hasIsolatedBoundary || item.id === target.id) {
    const sig = `${r.effect}:${r.principalId}:${(r.actions || []).join(',')}`;
    if (!ruleKeys.has(sig)) {
     ruleKeys.add(sig);
     rules.push(cloneValue(r));
    }
   }
  }
 }

 return {
  inheritParent: hasIsolatedBoundary ? false : target.security?.inheritParent !== false,
  rules,
  labels,
  denyMode,
  taintedByNodeIds: uniqueStrings(target.security?.taintedByNodeIds),
  declassifiedAggregate: Boolean(target.security?.declassifiedAggregate)
 };
}

/**
 * Klonar en nod och hela dess underträd med nya id:n, spårbarhet (`clonedFromNodeId`)
 * och klibbigt materialiserat säkerhetsarv (`labels`, `rules`, `denyMode`).
 * @param {ReturnType<typeof createNodeGraph>} graph
 * @param {string} sourceNodeId
 * @param {{ targetParentId?: string | null, actorId?: string, now?: number | string, idGenerator?: () => string, filterNode?: ((node: any) => boolean) | null }} [opts]
 */
export function cloneNodeSubtree(
 graph,
 sourceNodeId,
 {targetParentId = null, actorId = 'system', now = Date.now(), idGenerator = defaultIdGenerator, filterNode = null} = {}
) {
 const root = getNode(graph, sourceNodeId);
 if (!root) {
  throw new Error(`Kan inte klona okänd nod "${sourceNodeId}".`);
 }

 const materializedRootSecurity = materializeInheritedSecurity(graph, sourceNodeId);
 const originals = [root];
 const queue = [root.id];
 const visited = new Set([root.id]);
 while (queue.length > 0) {
  const pid = queue.shift();
  for (const child of getChildren(graph, pid)) {
   if (visited.has(child.id)) continue;
   visited.add(child.id);
   if (typeof filterNode === 'function' && !filterNode(child)) continue;
   originals.push(child);
   queue.push(child.id);
  }
 }
 const idMap = new Map();
 for (const orig of originals) {
  idMap.set(orig.id, String(idGenerator()));
 }

 const clonedNodes = [];
 for (const orig of originals) {
  const newId = idMap.get(orig.id);
  const nextParentId = orig.id === root.id ? (targetParentId ?? null) : (idMap.get(orig.parentId) ?? null);
  const clonedRef =
   orig.kind === 'ref' && orig.ref
    ? {
       ...cloneValue(orig.ref),
       // Om referensen pekar inom samma klonade underträd mappas den till klonen, annars behålls originalmål
       targetNodeId: idMap.get(orig.ref.targetNodeId) || orig.ref.targetNodeId
      }
    : undefined;

  const cloned = addNode(
   graph,
   {
    ...cloneValue(orig),
    id: newId,
    parentId: nextParentId,
    payloadRef: `payload:${newId}`,
    ...(clonedRef ? {ref: clonedRef} : {}),
    provenance: createProvenance({
     actorId,
     clonedFromNodeId: orig.id,
     now
    }),
    security: normalizeSecurity(orig.id === root.id && materializedRootSecurity ? materializedRootSecurity : orig.security)
   },
   {actorId, now}
  );
  clonedNodes.push(cloned);
 }

 return {
  root: clonedNodes[0],
  nodes: clonedNodes,
  idMap
 };
}

/**
 * Kopplar eller uppdaterar en `ExternalBinding` idempotent på en nod (t.ex. `outlook_calendar` via `iCalUId`).
 * @param {ReturnType<typeof createNodeGraph>} graph
 * @param {string} nodeId
 * @param {Record<string, any>} rawBinding
 * @param {{ actorId?: string, now?: number | string }} [opts]
 */
export function attachExternalBinding(graph, nodeId, rawBinding, {actorId = 'system', now = Date.now()} = {}) {
 const node = getNode(graph, nodeId);
 if (!node) {
  throw new Error(`Kan inte binda extern källa till okänd nod "${nodeId}".`);
 }
 const norm = normalizeExternalBinding(rawBinding);
 const existing = Array.isArray(node.externalBindings) ? [...node.externalBindings] : [];
 const idx = existing.findIndex(b => b.provider === norm.provider && ((norm.iCalUId && b.iCalUId === norm.iCalUId) || b.externalId === norm.externalId));
 if (idx >= 0) {
  existing[idx] = {...existing[idx], ...norm};
 } else {
  existing.push(norm);
 }
 return updateNode(graph, nodeId, {externalBindings: existing}, {actorId, now});
}

/**
 * Letar upp första icke-arkiverade noden som matchar `(provider, iCalUId)` eller `(provider, externalId)`.
 * @param {ReturnType<typeof createNodeGraph>} graph
 * @param {{ provider?: string, externalId?: string, iCalUId?: string }} query
 */
export function findNodeByExternalBinding(graph, {provider = '', externalId = '', iCalUId = ''} = {}) {
 const p = String(provider || '').trim();
 const eid = String(externalId || '').trim();
 const uid = String(iCalUId || '').trim();
 if (!eid && !uid) return null;

 for (const node of graph.nodes.values()) {
  if (node.archived) continue;
  const bindings = Array.isArray(node.externalBindings) ? node.externalBindings : [];
  for (const b of bindings) {
   if (p && b.provider !== p) continue;
   if (uid && b.iCalUId && b.iCalUId === uid) return node;
   if (eid && b.externalId === eid) return node;
  }
 }
 return null;
}
