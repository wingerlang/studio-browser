// 1-klicks Sammanhangskarta-generator för Concept | Mindmap (T-1801, < 500 rader).
// Skapar en live sammanhangskarta över Koncept, beslut, mål & deltagare från valfri Concept-DSL-lins med Zero-Leak.
// Ren webbläsarkompatibel ESM utan `node:*`-beroenden eller `.innerHTML =`.

import {buildEntraLookupIndex, resolveAttendanceIdentity} from '../core/attendance.mjs';
import {evaluateGoal} from '../core/goals.mjs';
import {executeQueryDsl} from '../core/queryDsl.mjs';
import {buildWorkspaceIndex} from '../core/workspaceIndex.mjs';
import {MINDMAP_COLORS, applyMindmapOp, createMindmapState} from './model.mjs';

const BRANCH_COLORS = Object.freeze({
 concepts: MINDMAP_COLORS[0],
 decisions: MINDMAP_COLORS[1],
 goals: MINDMAP_COLORS[2],
 participants: MINDMAP_COLORS[3],
 events: MINDMAP_COLORS[6]
});

const LIFECYCLE_BADGE = Object.freeze({
 gällande: 'Gällande',
 active: 'Gällande',
 utkast: 'Utkast',
 draft: 'Utkast',
 historik: 'Historik',
 superseded: 'Historik',
 arkiverad: 'Arkiverad',
 archived: 'Arkiverad'
});

const DECISION_BADGE = Object.freeze({
 decided: 'Beslutat',
 beslutat: 'Beslutat',
 proposed: 'Föreslaget',
 föreslaget: 'Föreslaget',
 revisited: 'Omprövas',
 omprövas: 'Omprövas',
 öppen: 'Öppet',
 klar: 'Beslutat'
});

const safeStr = v => (v === null || v === undefined ? '' : String(v)).trim();

function sanitizeNodeId(raw, fallback) {
 const clean = safeStr(raw)
  .replace(/[^A-Za-z0-9_-]/g, '_')
  .slice(0, 56);
 return clean || fallback;
}

function classifyItemCategory(item) {
 const t = safeStr(item?.itemType || item?.kind).toLowerCase();
 if (t === 'beslut' || t === 'decision') return 'decisions';
 if (t === 'mål' || t === 'mal' || t === 'goal' || t === 'krav' || t === 'action' || t === 'checklista') return 'goals';
 if (t === 'koncept' || t === 'concept' || t === 'concept_instance' || t === 'concept_series' || t === 'facet' || item?.appType === 'studio') return 'concepts';
 return 'events';
}

function formatConceptNode(item) {
 const st = LIFECYCLE_BADGE[safeStr(item.status).toLowerCase()] || safeStr(item.status);
 const loose = item.unbound ? 'Löst utkast' : '';
 const badges = [st, loose, safeStr(item.appType)].filter(Boolean);
 return {
  text: safeStr(item.title || 'Koncept'),
  description: [badges.join(' · '), safeStr(item.summary)].filter(Boolean).join(' — '),
  tags: [...new Set(['koncept', ...(Array.isArray(item.tags) ? item.tags : [])])].slice(0, 5),
  ...(item.ref?.roomId
   ? {
      liveRef: {
       sourceTool: item.ref.tool || item.appType || 'notes',
       sourceRoomId: String(item.ref.roomId),
       sourceEntityId: String(item.ref.entityId || item.id)
      }
     }
   : {})
 };
}

function formatDecisionNode(item) {
 const st = DECISION_BADGE[safeStr(item.status).toLowerCase()] || safeStr(item.status || 'Föreslaget');
 const owner = safeStr(item.ownerPrincipalId).replace(/^u:/, '@');
 return {
  text: `${st}: ${safeStr(item.title || 'Beslut')}`,
  description: [owner ? `Ansvarig: ${owner}` : '', safeStr(item.summary)].filter(Boolean).join(' · '),
  tags: [...new Set(['beslut', ...(Array.isArray(item.tags) ? item.tags : [])])].slice(0, 5)
 };
}

function formatGoalOrTaskNode(item) {
 const done = ['klar', 'done', 'met', 'uppnått', 'exceeded'].includes(safeStr(item.status).toLowerCase());
 const icon = done ? '☑' : '☐';
 const due = safeStr(item.dueAt).slice(0, 10);
 return {
  text: `${icon} ${safeStr(item.title || 'Mål')}`,
  description: [due ? `Deadline: ${due}` : '', safeStr(item.summary)].filter(Boolean).join(' · '),
  tags: [...new Set(['mål', ...(Array.isArray(item.tags) ? item.tags : [])])].slice(0, 5)
 };
}

function collectSafeParticipants(matchedItems, {entraPeople = [], audienceView = false} = {}) {
 const entraIdx = buildEntraLookupIndex(audienceView ? [] : entraPeople);
 const byKey = new Map();
 for (const item of matchedItems) {
  if (!item || item.redacted || item.visibilityPartition === 'private') continue;
  const rawPeople = [...(Array.isArray(item.participants) ? item.participants : []), ...(item.ownerPrincipalId ? [item.ownerPrincipalId] : [])];
  for (const raw of rawPeople) {
   if (!raw) continue;
   const ident = resolveAttendanceIdentity(raw, entraIdx);
   if (!ident?.canonicalKey) continue;
   const label = audienceView ? ident.displayName.split(/\s+/)[0] || 'Deltagare' : ident.displayName || safeStr(raw).replace(/^u:/, '');
   const cur = byKey.get(ident.canonicalKey) || {key: ident.canonicalKey, label, role: ident.office || ident.department || '', count: 0};
   cur.count += 1;
   byKey.set(ident.canonicalKey, cur);
  }
 }
 return [...byKey.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'sv'));
}

/**
 * Skapar en deterministisk live sammanhangskarta (Mindmap-dokument + op-lista) från valfri Concept-DSL-lins med Zero-Leak.
 * @param {{
 *  dsl?: string,
 *  title?: string,
 *  rootLabel?: string,
 *  mindmapId?: string,
 *  layoutMode?: 'radial' | 'bilateral' | 'tree' | 'tree-v' | 'free',
 *  workspace?: Array<Record<string, unknown>> | Record<string, unknown> | null,
 *  items?: Array<Record<string, unknown>> | null,
 *  graph?: unknown,
 *  partitionStore?: Map<string, unknown> | null,
 *  directory?: unknown,
 *  labelRegistry?: unknown,
 *  legacyRecords?: Array<Record<string, unknown>>,
 *  sourceDocs?: Array<Record<string, unknown>>,
 *  actions?: Array<Record<string, unknown>>,
 *  calendarCache?: unknown,
 *  attendanceStore?: unknown,
 *  entraPeople?: Array<Record<string, unknown>>,
 *  viewerPrincipalId?: string,
 *  audienceView?: boolean,
 *  goalSpec?: string | Record<string, unknown> | null,
 *  maxPerBranch?: number,
 *  now?: number | string
 * }} [opts]
 */
export function buildContextMapFromDsl(opts = {}) {
 const dsl = safeStr(opts.dsl);
 const nowMs = typeof opts.now === 'string' ? Date.parse(opts.now) : Number(opts.now) || Date.now();
 const viewerPrincipalId = safeStr(opts.viewerPrincipalId);
 const audienceView = Boolean(opts.audienceView);
 const maxPerBranch = Math.max(1, Math.min(50, Number(opts.maxPerBranch) || 20));
 const queryCtx = {
  viewerPrincipalId,
  graph: opts.graph || null,
  directory: opts.directory || null,
  labelRegistry: opts.labelRegistry || null,
  audienceView,
  now: nowMs
 };

 let pool = [];
 if (Array.isArray(opts.items)) {
  pool = opts.items;
 } else if (Array.isArray(opts.workspace)) {
  pool = opts.workspace;
 } else if (opts.workspace && typeof opts.workspace === 'object' && Array.isArray(opts.workspace.items)) {
  pool = opts.workspace.items;
 } else {
  const idx = buildWorkspaceIndex({
   graph: opts.graph || null,
   partitionStore: opts.partitionStore || null,
   directory: opts.directory || null,
   labelRegistry: opts.labelRegistry || null,
   legacyRecords: opts.legacyRecords || [],
   sourceDocs: opts.sourceDocs || [],
   actions: opts.actions || [],
   calendarCache: opts.calendarCache || null,
   viewerPrincipalId,
   audienceView,
   now: nowMs
  });
  pool = idx.items;
 }

 const dslResult = executeQueryDsl(pool, dsl, queryCtx);
 const matched = dslResult.items;
 const goalInput = opts.goalSpec || (dslResult.goal ? {id: 'ctx_goal', title: safeStr(opts.title || dsl || 'Mål'), dsl} : null);
 const goalEval = goalInput
  ? evaluateGoal(goalInput, matched, {...queryCtx, attendanceStore: opts.attendanceStore || null, entraPeople: opts.entraPeople || []})
  : null;

 const buckets = {concepts: [], decisions: [], goals: [], events: []};
 for (const item of matched) {
  const cat = classifyItemCategory(item);
  if (buckets[cat].length < maxPerBranch) buckets[cat].push(item);
 }
 const participants = collectSafeParticipants(matched, {entraPeople: opts.entraPeople || [], audienceView}).slice(0, maxPerBranch);

 const mapTitle = safeStr(opts.title) || (dsl ? `Sammanhangskarta · ${dsl}` : 'Sammanhangskarta');
 const rootLabel = safeStr(opts.rootLabel) || mapTitle;
 const mindmapId = safeStr(opts.mindmapId) || `mm_ctx_${nowMs.toString(36)}`;
 let doc = createMindmapState({
  id: mindmapId,
  title: mapTitle,
  rootLabel,
  layoutMode: opts.layoutMode || 'bilateral',
  createdAt: nowMs
 });

 /** @type {Array<Record<string, any>>} */
 const ops = [{type: 'mindmap.settings', layoutMode: opts.layoutMode || 'bilateral', detailMode: 'rich'}];
 const addNodeSpec = (id, parentId, spec, color, order) => {
  ops.push({
   type: 'node.add',
   id,
   parentId,
   text: spec.text,
   description: spec.description || '',
   tags: spec.tags || [],
   color,
   order,
   ...(spec.liveRef ? {liveRef: spec.liveRef} : {})
  });
 };

 const branchDefs = [
  {
   key: 'concepts',
   id: 'ctx_concepts',
   title: `Koncept (${buckets.concepts.length})`,
   color: BRANCH_COLORS.concepts,
   children: buckets.concepts.map((it, i) => ({id: sanitizeNodeId(`ctx_c_${it.id || i}`, `ctx_c_${i}`), ...formatConceptNode(it)}))
  },
  {
   key: 'decisions',
   id: 'ctx_decisions',
   title: `Beslut (${buckets.decisions.length})`,
   color: BRANCH_COLORS.decisions,
   children: buckets.decisions.map((it, i) => ({id: sanitizeNodeId(`ctx_d_${it.id || i}`, `ctx_d_${i}`), ...formatDecisionNode(it)}))
  },
  {
   key: 'goals',
   id: 'ctx_goals',
   title: goalEval && goalEval.allowed ? `Mål · ${goalEval.summaryText}` : `Mål & Krav (${buckets.goals.length})`,
   color: BRANCH_COLORS.goals,
   children: [
    ...(goalEval && goalEval.allowed
     ? [{id: 'ctx_g_summary', text: goalEval.summaryText, description: `${goalEval.statusLabel} · ${goalEval.pct}%`, tags: ['mål']}]
     : []),
    ...buckets.goals.map((it, i) => ({id: sanitizeNodeId(`ctx_g_${it.id || i}`, `ctx_g_${i}`), ...formatGoalOrTaskNode(it)}))
   ]
  },
  {
   key: 'participants',
   id: 'ctx_participants',
   title: `Deltagare (${participants.length})`,
   color: BRANCH_COLORS.participants,
   children: participants.map((p, i) => ({
    id: sanitizeNodeId(`ctx_p_${i}_${p.label}`, `ctx_p_${i}`),
    text: p.label,
    description: [p.role, `${p.count} kopplingar`].filter(Boolean).join(' · '),
    tags: ['deltagare']
   }))
  }
 ];

 if (buckets.events.length > 0) {
  branchDefs.push({
   key: 'events',
   id: 'ctx_events',
   title: `Händelser & Signaler (${buckets.events.length})`,
   color: BRANCH_COLORS.events,
   children: buckets.events.map((it, i) => ({
    id: sanitizeNodeId(`ctx_e_${it.id || i}`, `ctx_e_${i}`),
    text: safeStr(it.title || 'Händelse'),
    description: [safeStr(it.occurredAt).slice(0, 10), safeStr(it.summary)].filter(Boolean).join(' · '),
    tags: [...new Set([safeStr(it.itemType || 'händelse'), ...(Array.isArray(it.tags) ? it.tags : [])])].slice(0, 5)
   }))
  });
 }

 branchDefs.forEach((b, bIdx) => {
  addNodeSpec(b.id, 'root', {text: b.title, description: dsl ? `Lins: ${dsl}` : 'Live sammanhangskarta', tags: ['sammanhangskarta']}, b.color, bIdx);
  b.children.forEach((child, cIdx) => addNodeSpec(child.id, b.id, child, b.color, cIdx));
 });

 const systemActor = {id: 'system:context_map', name: 'Sammanhangskarta', role: 'admin'};
 for (const op of ops) {
  const res = applyMindmapOp(doc, op, systemActor, nowMs);
  if (res.ok) doc = res.state;
 }

 const summary = {
  dsl,
  totalItems: matched.length,
  concepts: buckets.concepts.length,
  decisions: buckets.decisions.length,
  goals: buckets.goals.length + (goalEval?.allowed ? 1 : 0),
  participants: participants.length,
  events: buckets.events.length,
  goalEval: goalEval?.allowed
   ? {current: goalEval.current, target: goalEval.target, uniqueParticipants: goalEval.uniqueParticipants, summaryText: goalEval.summaryText}
   : null,
  audienceView,
  generatedAt: nowMs
 };
 doc.contextMap = summary;

 return {ok: true, dsl, title: mapTitle, mindmapDoc: doc, ops, summary};
}

/** Alias för 1-klicks skapande av nytt Mindmap-dokument från valfri Concept-DSL-lins. */
export const createContextMapFromDsl = buildContextMapFromDsl;

/**
 * Applicerar en genererad sammanhangskarta på ett befintligt Mindmap-dokument via `applyMindmapOp`.
 * Rensar tidigare `ctx_*`-grenar idempotent innan nya grenar läggs in.
 */
export function applyContextMapToMindmap(mindmapDoc, contextResultOrOpts, actor = {id: 'system', name: 'System', role: 'admin'}, now = Date.now()) {
 const built = contextResultOrOpts?.ops && contextResultOrOpts?.summary ? contextResultOrOpts : buildContextMapFromDsl(contextResultOrOpts);
 let next = mindmapDoc;
 const rootId = next?.rootId || 'root';
 const existingCtxTopIds = Object.values(next?.nodes || {})
  .filter(n => n && n.parentId === rootId && String(n.id).startsWith('ctx_'))
  .map(n => n.id);
 for (const id of existingCtxTopIds) {
  const del = applyMindmapOp(next, {type: 'node.delete', id}, actor, now);
  if (del.ok) next = del.state;
 }
 for (const op of built.ops) {
  const mappedOp = op.parentId === 'root' ? {...op, parentId: rootId} : op;
  const res = applyMindmapOp(next, mappedOp, actor, now);
  if (res.ok) next = res.state;
 }
 next = {...next, contextMap: built.summary};
 return {ok: true, state: next, summary: built.summary, ops: built.ops};
}
