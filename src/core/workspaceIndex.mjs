// Enat Zero-Leak arbetsplatsindex för Concept Living Workspace (`T-1792`).
// Projicerar både `coreStore`-noder och inkapslade legacy-/Source-rum, actions & kalenderhändelser
// genom `evaluateAccess` + `visibilityPartition` och exekverar Concept-DSL via `queryDsl.mjs`.
// Ren webbläsarkompatibel ESM utan `node:*`-beroenden (< 500 rader).

import {projectCalendarForPrincipal} from '../source/connectors/calendarConnector.mjs';
import {executeQueryDsl, filterAccessibleItems, suggestDslCompletions} from './queryDsl.mjs';
import {evaluateAccess} from './security.mjs';

const LIFECYCLE_TO_STATUS = Object.freeze({
 active: 'gällande',
 draft: 'utkast',
 superseded: 'historik',
 archived: 'arkiverad'
});

const SOURCE_KIND_TO_TYPE = Object.freeze({
 mail: 'mejl',
 decision: 'beslut',
 event: 'händelse',
 file: 'bilaga',
 photo: 'bilaga',
 note: 'notes',
 card: 'facet'
});

function detectLegacyKind(state) {
 if (!state || typeof state !== 'object') return 'whiteboard';
 if (state.kind) return String(state.kind);
 if (Array.isArray(state.slides)) return 'deck';
 if (state.sheets) return 'ark';
 if (state.pages) return 'notes';
 if (state.nodes) return 'mindmap';
 if (state.tabs) return 'studio';
 if (state.objects) return 'source';
 if (state.questions || Array.isArray(state.responses) || state.activeQuestionId) return 'pulse';
 return 'whiteboard';
}

/**
 * Webbläsarsäker inkapsling av ett legacy-rum till virtuell Concept-nod med ReBAC-regler.
 * @param {Record<string, any>} record
 */
export function wrapLegacyRoomAsIndexItem(record) {
 if (!record || typeof record !== 'object') return null;
 const state = record.state && typeof record.state === 'object' ? record.state : {};
 const appType = String(record.meta?.kind || detectLegacyKind(state));
 const mode = record.access?.mode || 'public';
 const rules = [];
 if (record.access?.ownerId) {
  rules.push({principalId: String(record.access.ownerId), effect: 'ALLOW', actions: ['READ', 'WRITE', 'SHARE', 'PRESENT', 'DECLASSIFY']});
 }
 if (mode === 'public') {
  rules.push({principalId: 'authenticated', effect: 'ALLOW', actions: ['READ', 'WRITE']});
  rules.push({principalId: 'g:anon', effect: 'ALLOW', actions: ['READ']});
 } else if (mode === 'invite') {
  for (const inv of record.access?.invites || []) {
   if (inv.userId) rules.push({principalId: String(inv.userId), effect: 'ALLOW', actions: ['READ', 'WRITE']});
   if (inv.email) rules.push({principalId: `email:${String(inv.email).toLowerCase()}`, effect: 'ALLOW', actions: ['READ', 'WRITE']});
  }
 }
 const isPrivate = mode === 'private' || state.visibility === 'private';
 return {
  id: `legacy:${String(record.id)}`,
  roomId: String(record.id),
  sourceKind: 'legacy',
  kind: 'facet',
  itemType: appType,
  appType,
  title: String(state.title || record.title || record.id),
  summary: String(state.summary || ''),
  text: String(state.description || state.text || ''),
  tags: Array.isArray(state.tags) ? state.tags.map(t => String(t).toLowerCase()) : ['legacy'],
  collectionIds: Array.isArray(state.collectionIds) ? [...state.collectionIds] : [],
  visibilityPartition: isPrivate ? 'private' : mode === 'invite' ? 'shared' : 'office',
  ownerPrincipalId: record.access?.ownerId || null,
  participants: Array.isArray(record.access?.invites) ? record.access.invites.map(i => i.userId || i.email).filter(Boolean) : [],
  sharedWith: Array.isArray(record.access?.invites) ? record.access.invites.map(i => i.userId || i.email).filter(Boolean) : [],
  status: state.archived ? 'arkiverad' : 'gällande',
  unbound: Boolean(state.unbound ?? !state.boundConceptId),
  conceptId: state.boundConceptId || null,
  createdAt: record.createdAt || state.createdAt || null,
  updatedAt: state.updatedAt || record.createdAt || null,
  security: {
   inheritParent: true,
   rules,
   labels: Array.isArray(state.security?.labels) ? state.security.labels : [],
   denyMode: state.security?.denyMode || 'redacted'
  },
  legacyRecord: true,
  ref: {tool: appType, roomId: String(record.id)}
 };
}

function projectGraphNodeToIndexItem(node, graph, partitionStore, ctx) {
 const access = evaluateAccess(graph, node.id, ctx.viewerPrincipalId, 'READ', {directory: ctx.directory, labelRegistry: ctx.labelRegistry});
 if (!access.allowed) {
  if (access.denyMode === 'invisible') return null;
  return {
   id: node.id,
   nodeId: node.id,
   kind: node.kind,
   appType: node.appType ?? null,
   redacted: true,
   labelHint: access.labels?.[0] ?? null
  };
 }

 const props = node.properties && typeof node.properties === 'object' ? node.properties : {};
 const payload = partitionStore && partitionStore.has(node.payloadRef) ? partitionStore.get(node.payloadRef) : node.payload;
 const isPrivate = props.visibilityPartition === 'private' || props.visibility === 'private' || access.labels.includes('PRIVAT');
 const hasSharedRules = Array.isArray(node.security?.rules) && node.security.rules.length > 1;
 const visibilityPartition = props.visibilityPartition || (isPrivate ? 'private' : hasSharedRules ? 'shared' : 'office');
 const lifecycle = String(node.lifecycleStatus || props.lifecycleStatus || '').toLowerCase();
 const status = node.archived ? 'arkiverad' : LIFECYCLE_TO_STATUS[lifecycle] || props.status || 'gällande';
 const itemType = props.itemType || (node.kind === 'concept_instance' || node.kind === 'concept_series' ? 'koncept' : node.appType || node.kind);
 const participants = Array.isArray(props.participants) ? props.participants : [];
 const sharedWith = (node.security?.rules || []).filter(r => r.effect === 'ALLOW').map(r => r.principalId);

 return {
  id: node.id,
  nodeId: node.id,
  sourceKind: 'core',
  kind: node.kind,
  itemType,
  appType: node.appType ?? null,
  title: String(node.title || ''),
  summary: String(props.summary || payload?.summary || ''),
  text: String(props.text || payload?.text || ''),
  tags: Array.isArray(node.tags) ? node.tags.map(t => String(t).toLowerCase()) : [],
  collectionIds: Array.isArray(node.collectionIds) ? [...node.collectionIds] : [],
  conceptId: node.conceptSeriesId || (node.kind === 'concept_instance' || node.kind === 'concept_series' ? node.id : node.parentId || null),
  parentId: node.parentId ?? null,
  visibilityPartition,
  ownerPrincipalId: props.ownerPrincipalId || node.provenance?.createdBy || null,
  participants,
  sharedWith,
  status,
  unbound: Boolean(node.unbound ?? props.unbound),
  recurring: Boolean(props.recurring || props.cadence),
  occurredAt: props.occurredAt || node.provenance?.updatedAt || node.provenance?.createdAt || null,
  updatedAt: node.provenance?.updatedAt || null,
  createdAt: node.provenance?.createdAt || null,
  dueAt: props.dueAt || null,
  weight: Number(props.weight) || 0,
  metrics: props.metrics && typeof props.metrics === 'object' ? {...props.metrics} : {},
  pinned: Boolean(node.pinned),
  redacted: false,
  ref: {nodeId: node.id, tool: node.appType || null}
 };
}

/**
 * Projicerar Source-objekt (`Source | Messages`) med strikt `visibilityPartition` och Zero-Leak.
 * @param {Record<string, any>} sourceDoc
 * @param {string} [roomId]
 */
export function projectSourceDocItems(sourceDoc, roomId = '') {
 if (!sourceDoc || typeof sourceDoc !== 'object') return [];
 const objects = sourceDoc.objects && typeof sourceDoc.objects === 'object' ? Object.values(sourceDoc.objects) : [];
 const items = [];
 for (const obj of objects) {
  if (!obj || typeof obj !== 'object') continue;
  const partition = obj.visibilityPartition || (obj.visibility === 'private' ? 'private' : 'office');
  items.push({
   id: `src:${roomId || sourceDoc.id || 'source'}:${obj.id}`,
   sourceObjectId: obj.id,
   sourceKind: obj.sourceRef?.connectorId || (obj.kind === 'mail' ? 'mejl' : 'source'),
   kind: obj.kind,
   itemType: SOURCE_KIND_TO_TYPE[obj.kind] || obj.kind || 'source',
   appType: 'source',
   title: String(obj.title || obj.subject || ''),
   summary: String(obj.summary || obj.preview || ''),
   text: String(obj.body || obj.bodyText || ''),
   tags: Array.isArray(obj.tags) ? obj.tags.map(t => String(t).toLowerCase()) : [],
   collectionIds: Array.isArray(obj.collectionIds) ? [...obj.collectionIds] : obj.category ? [String(obj.category)] : [],
   conceptId: obj.boundConceptId || null,
   visibilityPartition: partition,
   visibility: obj.visibility || 'org',
   ownerPrincipalId: obj.ownerPrincipalId || obj.createdBy || null,
   participants: Array.isArray(obj.participants)
    ? obj.participants
    : [obj.from?.principalId || obj.from?.email, ...(obj.to || []).map(a => a.principalId || a.email)].filter(Boolean),
   status: obj.status === 'archived' ? 'arkiverad' : obj.status === 'hidden' ? 'hidden' : obj.status || 'inbox',
   hidden: obj.status === 'hidden',
   unbound: !obj.boundConceptId,
   occurredAt: obj.occurredAt || obj.createdAt || null,
   updatedAt: obj.updatedAt || obj.createdAt || null,
   createdAt: obj.createdAt || null,
   hasAttachment: Array.isArray(obj.media) ? obj.media.length > 0 : Array.isArray(obj.attachments) && obj.attachments.length > 0,
   channel: obj.channel || (obj.kind === 'mail' ? 'mail' : ''),
   ...(partition !== 'private' && (obj.fields?.senderName || obj.from?.name) ? {senderName: String(obj.fields?.senderName || obj.from?.name)} : {}),
   ref: {
    tool: 'source',
    roomId: roomId || sourceDoc.id || '',
    entityId: obj.id,
    ...(obj.fields?.iCalUId ? {iCalUId: String(obj.fields.iCalUId)} : {}),
    ...(obj.sourceRef?.externalId ? {externalId: String(obj.sourceRef.externalId)} : {})
   }
  });
 }
 return items;
}

function projectActionToIndexItem(action, graph, ctx) {
 if (graph && action.sourceNodeId && graph.nodes?.has?.(action.sourceNodeId)) {
  const acc = evaluateAccess(graph, action.sourceNodeId, ctx.viewerPrincipalId, 'READ', {directory: ctx.directory, labelRegistry: ctx.labelRegistry});
  if (!acc.allowed) return null;
 }
 const st = action.status === 'done' ? 'klar' : action.status === 'blocked' ? 'blockerad' : 'öppen';
 return {
  id: `act:${action.id}`,
  actionId: action.id,
  sourceKind: 'core',
  kind: 'action',
  itemType: 'krav',
  appType: 'core',
  title: String(action.title || ''),
  summary: String(action.description || ''),
  text: String(action.description || ''),
  tags: Array.isArray(action.tags) ? action.tags.map(t => String(t).toLowerCase()) : [],
  collectionIds: Array.isArray(action.collectionIds) ? [...action.collectionIds] : [],
  conceptId: action.sourceNodeId || null,
  visibilityPartition: action.visibilityPartition || 'office',
  ownerPrincipalId: action.ownerPrincipalId || action.createdBy || null,
  participants: Array.isArray(action.assignees) ? [...action.assignees] : [],
  status: st,
  unbound: !action.sourceNodeId,
  recurring: Boolean(action.recurring || action.cadenceId),
  dueAt: action.dueAt || null,
  occurredAt: action.dueAt || action.updatedAt || action.createdAt || null,
  weight: Number(action.weight) || 1,
  ref: {actionId: action.id, nodeId: action.sourceNodeId || null}
 };
}

/**
 * Bygger komplett Zero-Leak `WorkspaceIndex` ovanpå `coreStore`-noder, legacy-rum, Source, actions och kalender.
 * @param {{
 *  graph?: any,
 *  legacyRecords?: Record<string, any>[],
 *  sourceDocs?: Array<{ roomId?: string, doc: Record<string, any> } | Record<string, any>>,
 *  actions?: Record<string, any>[],
 *  calendarCache?: any,
 *  calendarOpts?: Record<string, unknown>,
 *  items?: Record<string, any>[],
 *  partitionStore?: Map<string, unknown> | null,
 *  viewerPrincipalId?: string,
 *  directory?: any,
 *  labelRegistry?: any,
 *  audienceView?: boolean,
 *  now?: number | string
 * }} [input]
 */
export function buildWorkspaceIndex(input = {}) {
 const {
  graph = null,
  legacyRecords = [],
  sourceDocs = [],
  actions = [],
  calendarCache = null,
  items: extraItems = [],
  partitionStore = null,
  viewerPrincipalId = '',
  directory = null,
  labelRegistry = null,
  audienceView = false,
  now = Date.now()
 } = input;
 const ctx = {viewerPrincipalId, graph, directory, labelRegistry, audienceView, now};
 const raw = [];

 if (graph?.nodes) {
  for (const node of graph.nodes.values()) {
   const projected = projectGraphNodeToIndexItem(node, graph, partitionStore, ctx);
   if (projected) raw.push(projected);
  }
 }
 for (const rec of Array.isArray(legacyRecords) ? legacyRecords : []) {
  const item = wrapLegacyRoomAsIndexItem(rec);
  if (item) raw.push(item);
 }
 for (const entry of Array.isArray(sourceDocs) ? sourceDocs : []) {
  const doc = entry && 'doc' in entry ? entry.doc : entry;
  const rid = entry && 'roomId' in entry ? entry.roomId : doc?.id || '';
  raw.push(...projectSourceDocItems(doc, rid));
 }
 for (const act of Array.isArray(actions) ? actions : []) {
  const item = projectActionToIndexItem(act, graph, ctx);
  if (item) raw.push(item);
 }
 if (calendarCache) {
  const calOpts = input.calendarOpts && typeof input.calendarOpts === 'object' ? input.calendarOpts : {};
  const cal = projectCalendarForPrincipal(calendarCache, viewerPrincipalId, {
   ...calOpts,
   audienceView,
   now: typeof now === 'string' ? Date.parse(now) : Number(now) || Date.now()
  });
  if (!cal.blocked) {
   for (const ev of cal.events) {
    raw.push({
     id: `cal:${ev.externalId || ev.iCalUId}`,
     sourceKind: 'kalender',
     kind: 'event',
     itemType: 'händelse',
     appType: 'calendar',
     title: String(ev.subject || ''),
     summary: String(ev.location || ''),
     text: String(ev.location || ''),
     tags: Array.isArray(ev.categories) ? ev.categories.map(c => String(c).toLowerCase()) : [],
     collectionIds: [],
     visibilityPartition: ev.isPrivateInCalendar ? 'private' : 'office',
     conceptId: ev.boundConceptId || null,
     ownerPrincipalId: calendarCache.ownerPrincipalId || viewerPrincipalId || null,
     participants: (ev.attendees || []).map(a => a.principalId || a.email || a.name).filter(Boolean),
     status: 'gällande',
     occurredAt: ev.startsAt,
     ref: {iCalUId: ev.iCalUId, externalId: ev.externalId}
    });
   }
  }
 }
 for (const it of Array.isArray(extraItems) ? extraItems : []) {
  if (it && typeof it === 'object') raw.push(it);
 }

 const {accessible, redactedStubs} = filterAccessibleItems(raw, ctx);
 return {items: accessible, redactedStubs, builtAt: Date.now()};
}

/**
 * Söker direkt i ett `WorkspaceIndex` (eller bygger det först) med `executeQueryDsl`.
 * @param {ReturnType<typeof buildWorkspaceIndex> | Parameters<typeof buildWorkspaceIndex>[0]} indexOrInput
 * @param {string} [dslQuery]
 * @param {Parameters<typeof executeQueryDsl>[2]} [ctx]
 */
export function searchWorkspaceIndex(indexOrInput, dslQuery = '', ctx = {}) {
 const index =
  indexOrInput && Array.isArray(indexOrInput.items) && !('graph' in indexOrInput) && !('sourceDocs' in indexOrInput)
   ? indexOrInput
   : buildWorkspaceIndex({...indexOrInput, ...ctx});
 return executeQueryDsl(index.items, dslQuery, ctx);
}

export {suggestDslCompletions};
