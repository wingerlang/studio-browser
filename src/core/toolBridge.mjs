// Gemensam brygga (toolBridge) som kopplar alla 8 Concept-verktyg (Board, Deck, Ark, Notes, Source, Pulse, Mind, Space)
// till Concept Core v2 (Node-hierarki, delade properties, per-nod/per-cell säkerhet, Actions & RefNode).
// Bevarar ~95 % av befintliga verktygsmodeller helt intakta via tunn lins + projektion.

import {extractStructuredActions} from '../protocol/referenceIndex.mjs';
import {projectMessagesState} from '../messages/record.mjs';
import {projectSourceState} from '../source/model.mjs';
import {createAction} from './actions.mjs';
import {addNode, getAncestors, getNode, resolveInheritedProperties, resolveRefTarget} from './node.mjs';
import {projectNodeForPrincipal} from './projection.mjs';
import {evaluateAccess, requiresSecurityPartition} from './security.mjs';

export const SUPPORTED_CONCEPT_TOOLS = Object.freeze(['whiteboard', 'deck', 'ark', 'notes', 'source', 'messages', 'pulse', 'mindmap', 'studio']);

const TOOL_ALIASES = Object.freeze({
 board: 'whiteboard',
 mind: 'mindmap',
 msg: 'messages',
 mail: 'messages',
 space: 'studio'
});

/**
 * Normaliserar alias (`board` -> `whiteboard`, `mind` -> `mindmap`, `space` -> `studio`).
 * @param {string} appType
 */
export function normalizeConceptTool(appType) {
 const raw = String(appType ?? '')
  .trim()
  .toLowerCase();
 const normalized = TOOL_ALIASES[raw] || raw;
 if (!SUPPORTED_CONCEPT_TOOLS.includes(normalized)) {
  throw new Error(`Verktyget "${appType}" stöds inte av Concept Core toolBridge.`);
 }
 return normalized;
}

/**
 * Lindar in ett befintligt verktygsdokument (Board, Deck, Ark, Notes, Source, Pulse, Mind, Space)
 * som en `facet`-nod under ett Koncept utan att mutera eller förstöra dokumentets ursprungliga struktur.
 * @param {Parameters<typeof getNode>[0]} graph
 * @param {string | null} conceptNodeId
 * @param {{ id?: string, appType?: string, title?: string, doc?: Record<string, any>, security?: unknown, tags?: string[], actorId?: string, now?: number, partitionStore?: Map<string, unknown> | null }} [opts]
 */
export function wrapToolDocumentAsFacet(
 graph,
 conceptNodeId,
 {id = undefined, appType = '', title = '', doc = {}, security = undefined, tags = [], actorId = 'system', now = Date.now(), partitionStore = null} = {}
) {
 const normalizedTool = normalizeConceptTool(appType || doc?.kind || 'notes');
 if (conceptNodeId && !getNode(graph, conceptNodeId)) {
  throw new Error(`Föräldrakoncept "${conceptNodeId}" finns inte.`);
 }
 const facetTitle = String(title || doc?.title || normalizedTool).trim();
 const created = addNode(
  graph,
  {
   id,
   kind: 'facet',
   appType: normalizedTool,
   parentId: conceptNodeId ?? null,
   title: facetTitle,
   tags: Array.isArray(tags) ? tags : [],
   payload: doc,
   ...(security ? {security} : {})
  },
  {actorId, now}
 );

 if (partitionStore && requiresSecurityPartition(created)) {
  partitionStore.set(created.payloadRef, structuredClone(doc));
  created.payload = null;
 }
 return created;
}

/**
 * Hämtar ärvda egenskaper från nodens Koncept/Koncern-ancestorer i normaliserat kontextformat
 * som kan användas direkt av t.ex. `getDeckContext` / `resolveDeckTokens`.
 */
export function resolveToolContextProperties(graph, nodeId) {
 const props = resolveInheritedProperties(graph, nodeId);
 return {
  ...props,
  officeName: String(props.officeName ?? props.office ?? ''),
  meetingDate: String(props.meetingDate ?? props.date ?? ''),
  meetingTime: String(props.meetingTime ?? props.time ?? ''),
  periodStart: String(props.periodStart ?? ''),
  periodEnd: String(props.periodEnd ?? '')
 };
}

function itemMatchesPrincipal(item, targetPrincipalId) {
 if (!item || typeof item !== 'object') return false;
 const p = String(targetPrincipalId || '').trim();
 if (!p) return false;
 const candidates = [
  item.authorId,
  item.createdBy,
  item.updatedBy,
  item.updatedById,
  item.ownerId,
  item.ownerPrincipalId,
  item.userId,
  item.by,
  item.from?.principalId,
  item.provenance?.createdBy,
  item.provenance?.updatedBy,
  item.provenance?.updatedById,
  item.claimedBy?.id
 ];
 if (candidates.some(v => typeof v === 'string' && v.trim() === p)) return true;
 if (Array.isArray(item.contributorIds) && item.contributorIds.includes(p)) return true;
 return false;
}

/**
 * Tvärgående **"våra tillägg"**-filter över alla 8 Concept-verktyg.
 * Returnerar endast matchande id:n samt en filtrerad klon av verktygsdokumentet utan att mutera originalet.
 * @param {string} appType
 * @param {Record<string, any>} toolDoc
 * @param {string} principalId
 */
export function filterContributions(appType, toolDoc, principalId) {
 const norm = normalizeConceptTool(appType);
 const pid = String(principalId || '').trim();
 const matchedIds = [];
 if (!toolDoc || typeof toolDoc !== 'object' || !pid) {
  return {appType: norm, principalId: pid, matchedIds, count: 0, filteredDoc: toolDoc};
 }

 const cloned = structuredClone(toolDoc);

 if (norm === 'whiteboard') {
  const nextNotes = {};
  for (const [id, note] of Object.entries(cloned.notes || {})) {
   if (itemMatchesPrincipal(note, pid)) {
    matchedIds.push(id);
    nextNotes[id] = note;
   }
  }
  cloned.notes = nextNotes;
 } else if (norm === 'deck') {
  cloned.slides = (Array.isArray(cloned.slides) ? cloned.slides : []).filter(slide => {
   if (itemMatchesPrincipal(slide, pid)) {
    matchedIds.push(slide.id || String(matchedIds.length));
    return true;
   }
   return false;
  });
 } else if (norm === 'ark') {
  for (const [sheetId, sheet] of Object.entries(cloned.sheets || {})) {
   const nextCells = {};
   for (const [cellKey, cell] of Object.entries(sheet?.cells || {})) {
    if (itemMatchesPrincipal(cell, pid)) {
     matchedIds.push(`${sheetId}:${cellKey}`);
     nextCells[cellKey] = cell;
    }
   }
   sheet.cells = nextCells;
  }
 } else if (norm === 'notes') {
  const nextPages = {};
  for (const [pageId, page] of Object.entries(cloned.pages || {})) {
   const pageOwned = itemMatchesPrincipal(page, pid);
   const blocks = (Array.isArray(page?.blocks) ? page.blocks : []).filter(blk => {
    const hasExplicitAuthor = Boolean(
     blk?.authorId || blk?.createdBy || blk?.updatedBy || blk?.updatedById || blk?.provenance?.createdBy || blk?.provenance?.updatedById
    );
    const keep = hasExplicitAuthor ? itemMatchesPrincipal(blk, pid) : pageOwned;
    if (keep) matchedIds.push(`${pageId}:${blk.id || matchedIds.length}`);
    return keep;
   });
   if (pageOwned || blocks.length > 0) {
    nextPages[pageId] = {...page, blocks};
    if (blocks.length === 0 && pageOwned) matchedIds.push(pageId);
   }
  }
  cloned.pages = nextPages;
 } else if (norm === 'mindmap') {
  if (Array.isArray(cloned.nodes)) {
   cloned.nodes = cloned.nodes.filter(n => {
    const ok = itemMatchesPrincipal(n, pid);
    if (ok) matchedIds.push(n.id || String(matchedIds.length));
    return ok;
   });
  } else if (cloned.nodes && typeof cloned.nodes === 'object') {
   const nextNodes = {};
   for (const [id, n] of Object.entries(cloned.nodes)) {
    if (itemMatchesPrincipal(n, pid)) {
     matchedIds.push(id);
     nextNodes[id] = n;
    }
   }
   cloned.nodes = nextNodes;
  }
 } else if (norm === 'pulse') {
  const nextQuestions = {};
  for (const [qid, q] of Object.entries(cloned.questions || {})) {
   if (itemMatchesPrincipal(q, pid)) {
    matchedIds.push(`q:${qid}`);
    nextQuestions[qid] = q;
   }
  }
  cloned.questions = nextQuestions;
  cloned.responses = (Array.isArray(cloned.responses) ? cloned.responses : []).filter(r => {
   const ok = itemMatchesPrincipal(r, pid);
   if (ok) matchedIds.push(r.id || `resp:${matchedIds.length}`);
   return ok;
  });
 } else if (norm === 'source' || norm === 'messages') {
  const actorForPid =
   pid.startsWith('g:') || pid.startsWith('guest') || pid === 'anonymous'
    ? {id: pid, role: 'guest', isGuest: true}
    : {id: pid, principalId: pid, role: 'member'};
  const safeBase = norm === 'messages' ? projectMessagesState(cloned, actorForPid) : projectSourceState(cloned, actorForPid);
  Object.assign(cloned, safeBase);
  if (Array.isArray(cloned.objects)) {
   cloned.objects = cloned.objects.filter(obj => {
    const ok = itemMatchesPrincipal(obj, pid);
    if (ok) matchedIds.push(obj.id || String(matchedIds.length));
    return ok;
   });
  } else if (cloned.objects && typeof cloned.objects === 'object') {
   const nextObjects = {};
   for (const [id, obj] of Object.entries(cloned.objects)) {
    if (itemMatchesPrincipal(obj, pid)) {
     matchedIds.push(id);
     nextObjects[id] = obj;
    }
   }
   cloned.objects = nextObjects;
  }
  if (norm === 'messages') {
   const keptIds = new Set(matchedIds);
   const nextActorMap = {};
   for (const [mid, rs] of Object.entries(cloned.readStateByActor?.[pid] || {})) {
    if (keptIds.has(mid)) nextActorMap[mid] = rs;
   }
   cloned.readStateByActor = Object.keys(nextActorMap).length ? {[pid]: nextActorMap} : {};
   const nextDrafts = {};
   for (const [did, d] of Object.entries(cloned.broadcastDrafts || {})) {
    if (d?.createdBy === pid) nextDrafts[did] = d;
   }
   cloned.broadcastDrafts = nextDrafts;
   cloned.counts = projectMessagesState(cloned, actorForPid).counts;
  }
 } else if (norm === 'studio') {
  cloned.tabs = (Array.isArray(cloned.tabs) ? cloned.tabs : []).filter(tab => {
   const ok = itemMatchesPrincipal(tab, pid);
   if (ok) matchedIds.push(tab.tabId || tab.id || String(matchedIds.length));
   return ok;
  });
 }

 return {
  appType: norm,
  principalId: pid,
  matchedIds,
  count: matchedIds.length,
  filteredDoc: cloned
 };
}

/**
 * Projicerar en verktygs-facet för `principalId` med cellnivå-/formel-taint i Ark, talarmanusskydd + inbäddad RefNode
 * i Deck, samt valfri filtrering på **"våra tillägg"**.
 */
export function projectToolFacetForPrincipal(
 graph,
 facetNodeId,
 principalId,
 {
  directory = null,
  labelRegistry = null,
  partitionStore = null,
  filterContributionsByPrincipalId = null,
  cellSecurityBySheet = null,
  declassifiedKeysBySheet = null,
  audienceView = false,
  demoAnonymize = false,
  demoSeed = null
 } = {}
) {
 const proj = projectNodeForPrincipal(graph, facetNodeId, principalId, {
  directory,
  labelRegistry,
  partitionStore,
  includeChildren: true,
  cellSecurityBySheet,
  declassifiedKeysBySheet,
  audienceView,
  demoAnonymize,
  demoSeed
 });
 if (!proj) return null;
 if (proj.redacted) return proj;

 const tool = normalizeConceptTool(proj.appType || proj.payload?.kind || 'notes');
 let payload = proj.payload ? structuredClone(proj.payload) : null;

 if (tool === 'deck' && Array.isArray(payload?.slides)) {
  payload = {
   ...payload,
   slides: payload.slides.map(slide => {
    const nextSlide = {...slide};
    if (nextSlide.coreRefNodeId) {
     const resolved = resolveRefTarget(graph, nextSlide.coreRefNodeId);
     if (resolved.ok && resolved.target) {
      const targetProj = projectNodeForPrincipal(graph, resolved.target.id, principalId, {
       directory,
       labelRegistry,
       partitionStore,
       includeChildren: true,
       cellSecurityBySheet,
       declassifiedKeysBySheet,
       demoAnonymize,
       demoSeed
      });
      nextSlide.embeddedTarget = targetProj;
     } else {
      nextSlide.embeddedTarget = null;
     }
    }
    return nextSlide;
   })
  };
 }

 let contributions = null;
 if (filterContributionsByPrincipalId && payload) {
  contributions = filterContributions(tool, payload, filterContributionsByPrincipalId);
  payload = contributions.filteredDoc;
 }

 return {
  ...proj,
  appType: tool,
  inheritedProperties: resolveToolContextProperties(graph, facetNodeId),
  payload,
  ...(contributions ? {contributions: {principalId: contributions.principalId, count: contributions.count, matchedIds: contributions.matchedIds}} : {})
 };
}

/**
 * Skapar en "Board-som-slide" (eller godtyckligt verktyg som live-slide i ett Deck) via en `RefNode`
 * så samma scen kan presenteras sömlöst och växlas till `collaborate` i Session-motorn.
 */
export function createEmbeddedToolSlide(
 graph,
 {deckFacetId, targetNodeId, slideId = undefined, title = '', transition = 'twist', interactionMode = 'collaborate', actorId = 'system', now = Date.now()}
) {
 const deckFacet = getNode(graph, deckFacetId);
 if (!deckFacet) throw new Error(`Deck-noden "${deckFacetId}" finns inte.`);
 const target = getNode(graph, targetNodeId);
 if (!target) throw new Error(`Målnoden "${targetNodeId}" finns inte.`);

 const resolvedTitle = String(title || target.title || 'Inbäddad vy').trim();
 const refNode = addNode(
  graph,
  {
   kind: 'ref',
   appType: target.appType || 'whiteboard',
   parentId: deckFacetId,
   title: resolvedTitle,
   ref: {targetNodeId: target.id, mode: 'live_embed'}
  },
  {actorId, now}
 );

 const embedTool = ['pulse', 'mindmap', 'whiteboard', 'ark', 'notes'].includes(target.appType) ? target.appType : 'whiteboard';
 const slide = {
  id: slideId || `s_embed_${refNode.id}`,
  layout: 'embed',
  title: resolvedTitle,
  embedTool,
  embedRoomId: target.id,
  coreRefNodeId: refNode.id,
  transition,
  interactionMode
 };

 return {refNode, slide};
}

function normalizeActionAssignees(rawAssignees) {
 if (!Array.isArray(rawAssignees)) return [];
 const out = [];
 for (const raw of rawAssignees) {
  const clean = String(raw || '')
   .replace(/^@+/, '')
   .trim();
  if (!clean) continue;
  const principalId = clean.includes(':') ? clean : `u:${clean}`;
  if (!out.includes(principalId)) out.push(principalId);
 }
 return out.sort();
}

/**
 * Skannar ett verktygs dokument (`notes`, `whiteboard`, `deck`, `ark`, `mindmap`, `studio`) efter `!@person` / `@action`
 * och synkar in unika `ActionItem` till `actionStore`, kopplade till facet-noden (och därmed föräldra-Konceptet).
 */
export function syncToolActionsIntoStore(graph, actionStore, facetNodeId, {actorId = 'system', now = Date.now(), partitionStore = null, entraDoc = null} = {}) {
 const facet = getNode(graph, facetNodeId);
 if (!facet) throw new Error(`Nod "${facetNodeId}" finns inte.`);
 const doc = facet.payload ?? (partitionStore && facet.payloadRef ? partitionStore.get(facet.payloadRef) : null);
 if (!doc || typeof doc !== 'object') {
  return {created: [], skipped: 0, total: 0};
 }

 const ancestors = getAncestors(graph, facetNodeId);
 const conceptAncestor = [...ancestors].reverse().find(n => n.kind === 'concept_instance') ?? null;
 const conceptNodeId = conceptAncestor?.id ?? (facet.kind === 'concept_instance' ? facet.id : null);
 const appType = normalizeConceptTool(facet.appType || doc.kind || 'notes');

 const extracted = extractStructuredActions({id: facetNodeId, meta: {kind: appType}, state: doc}, {entraDoc, tool: appType, now});

 const existingKeys = new Set();
 for (const existing of actionStore.actions.values()) {
  const sortedAssignees = [...(existing.assignees || [])].sort().join(',');
  const key = `${existing.sourceNodeId}::${existing.title}::${sortedAssignees}`;
  existingKeys.add(key);
 }

 const created = [];
 let skipped = 0;

 for (const item of extracted) {
  const assignees = normalizeActionAssignees(item.assignees);
  const dedupeKey = `${facetNodeId}::${item.title}::${assignees.join(',')}`;
  if (existingKeys.has(dedupeKey)) {
   skipped += 1;
   continue;
  }
  existingKeys.add(dedupeKey);
  const action = createAction(actionStore, {
   title: item.title,
   sourceNodeId: facetNodeId,
   sourceAnchor: item.anchor || appType,
   conceptNodeId,
   assignees,
   ownerPrincipalId: actorId,
   dueAt: item.dueAt || null,
   weight: item.weight ?? null,
   blockedBy: item.blockedBy || [],
   status: item.status === 'done' ? 'done' : 'open',
   createdAt: item.createdAt
  });
  created.push(action);
 }

 return {created, skipped, total: created.length + skipped};
}
