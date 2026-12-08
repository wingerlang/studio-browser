// Concept Hub-sektioner & Zero-Leak-filtrering (T-1800, < 500 rader).

import {buildTodayAndMusts} from '../core/cadence.mjs';
import {getLifecycleBadge, listUnboundDrafts} from '../core/conceptLifecycle.mjs';
import {canExportProofMode} from '../core/goalProofExport.mjs';
import {evaluateGoalsBatch} from '../core/goals.mjs';
import {executeQueryDsl, filterAccessibleItems} from '../core/queryDsl.mjs';
import {createSavedLensStore, listSavedLenses} from '../core/savedLenses.mjs';
import {buildWorkspaceIndex, projectSourceDocItems} from '../core/workspaceIndex.mjs';
import {projectCalendarForPrincipal} from '../source/connectors/calendarConnector.mjs';
import {isPrivateSourceObject} from '../source/signalRules.mjs';

const STATUS_LABELS = Object.freeze({inbox: 'Inkorg', approved: 'Godkänd', archived: 'Arkiverad', hidden: 'Dold'});
const PARTITION_LABELS = Object.freeze({office: 'Kontoret', shared: 'Delat', private: 'Privat'});
const SIGNAL_KINDS = new Set(['mejl', 'kalender', 'webhook']);

export const filterNonDemo = list => (Array.isArray(list) ? list : []).filter(it => it && !isDemoHubItem(it));
const fmtTime = raw =>
 String(raw || '')
  .slice(0, 16)
  .replace('T', ' ');
const safeArr = v => (Array.isArray(v) ? [...v] : []);

/** Returnerar true om posten tillhör isolerat demo-läge och måste hållas borta från normalvyn. */
export function isDemoHubItem(item) {
 if (!item || typeof item !== 'object') return false;
 if (item.isDemo === true || item.demo === true || item.persistent === false || item.sourceKind === 'demo' || item.appType === 'demo') return true;
 if (item.properties && typeof item.properties === 'object' && /** @type {Record<string, unknown>} */ (item.properties).isDemo === true) return true;
 return String(item.id || '').startsWith('demo:') || String(item.roomId || '').startsWith('demo:');
}

/** Returnerar true om posten är privat, dold, maskerad eller redakterad. */
export function isPrivateHubItem(item) {
 if (!item || typeof item !== 'object') return false;
 const props = item.properties && typeof item.properties === 'object' ? /** @type {Record<string, unknown>} */ (item.properties) : null;
 for (const obj of props ? [item, props] : [item]) {
  if (
   obj.visibilityPartition === 'private' ||
   obj.visibility === 'private' ||
   obj.isPrivateInCalendar === true ||
   obj.sensitivity === 'private' ||
   obj.classification === 'private' ||
   obj.hidden === true ||
   obj.masked === true ||
   obj.redacted === true
  )
   return true;
 }
 const labels = item.security && typeof item.security === 'object' ? /** @type {{ labels?: unknown }} */ (item.security).labels : null;
 const sumLabels = item.securitySummary && typeof item.securitySummary === 'object' ? /** @type {{ labels?: unknown }} */ (item.securitySummary).labels : null;
 return (Array.isArray(labels) && labels.includes('PRIVAT')) || (Array.isArray(sumLabels) && sumLabels.includes('PRIVAT'));
}

function isSensitiveCell(cell) {
 if (!cell || typeof cell !== 'object') return false;
 const c = /** @type {Record<string, unknown>} */ (cell);
 if (c.sensitive === true || c.hidden === true || c.masked === true || c.redacted === true || c.visibilityPartition === 'private' || c.visibility === 'private')
  return true;
 const sec = c.security && typeof c.security === 'object' ? /** @type {{ labels?: unknown }} */ (c.security).labels : null;
 return Array.isArray(sec) && sec.length > 0;
}

const cleanCells = raw =>
 Array.isArray(raw)
  ? raw.filter(c => !isSensitiveCell(c))
  : raw && typeof raw === 'object'
    ? Object.fromEntries(Object.entries(raw).filter(([, v]) => !isSensitiveCell(v)))
    : raw;

/** Tar bort känsliga celler och privata fält i Audience View ("Dela skärm tryggt") så 0 bytes läcker. */
export function sanitizeHubItemForAudience(item, audienceView = false) {
 if (!audienceView || !item || typeof item !== 'object') return item;
 const copy = /** @type {Record<string, unknown>} */ ({...item});
 for (const k of ['sensitiveCells', 'privateFields', 'secret', 'secrets', 'redactedPayload']) delete copy[k];
 if (copy.cells !== undefined) copy.cells = cleanCells(copy.cells);
 if (copy.payload && typeof copy.payload === 'object') {
  const pl = /** @type {Record<string, unknown>} */ ({...copy.payload});
  delete pl.sensitiveCells;
  delete pl.privateFields;
  if (pl.cells !== undefined) pl.cells = cleanCells(pl.cells);
  copy.payload = pl;
 }
 if (copy.sheets && typeof copy.sheets === 'object') {
  copy.sheets = Object.fromEntries(
   Object.entries(/** @type {Record<string, unknown>} */ (copy.sheets))
    .filter(([, sh]) => sh && typeof sh === 'object')
    .map(([sid, sh]) => {
     const sObj = /** @type {Record<string, unknown>} */ ({.../** @type {Record<string, unknown>} */ (sh)});
     delete sObj.sensitiveCells;
     if (sObj.cells !== undefined) sObj.cells = cleanCells(sObj.cells);
     return [sid, sObj];
    })
  );
 }
 return copy;
}

export function makeHubCtx(opts = {}) {
 const now = typeof opts.now === 'string' ? Date.parse(opts.now) : Number(opts.now) || Date.now();
 const actor = /** @type {{ principalId?: string } | undefined} */ (opts.actor);
 return {
  viewerPrincipalId: String(opts.viewerPrincipalId || actor?.principalId || '').trim(),
  graph: opts.graph || null,
  directory: opts.directory || null,
  labelRegistry: opts.labelRegistry || null,
  audienceView: Boolean(opts.audienceView),
  now
 };
}

export function resolveBaseAccessibleItems(opts, ctx) {
 let rawItems = [];
 if (Array.isArray(opts.items) && opts.items.length > 0) {
  rawItems = filterNonDemo(opts.items);
 } else {
  const cleanSourceDocs = filterNonDemo(opts.sourceDocs).map(entry => {
   const doc = entry && typeof entry === 'object' && 'doc' in entry ? entry.doc : entry;
   const rid = entry && typeof entry === 'object' && 'roomId' in entry ? entry.roomId : doc?.id || '';
   if (!doc || typeof doc !== 'object') return entry;
   return {roomId: rid, doc: {...doc, objects: Object.fromEntries(Object.entries(doc.objects || {}).filter(([, v]) => !isDemoHubItem(v)))}};
  });
  rawItems = filterNonDemo(
   buildWorkspaceIndex({
    ...ctx,
    legacyRecords: filterNonDemo(opts.legacyRecords),
    sourceDocs: cleanSourceDocs,
    actions: filterNonDemo(opts.actions),
    calendarCache: opts.calendarCache || null,
    calendarOpts: opts.calendarOpts || {},
    partitionStore: opts.partitionStore || null
   }).items
  );
 }
 return filterAccessibleItems(rawItems, ctx)
  .accessible.filter(it => !(ctx.audienceView && isPrivateHubItem(it)))
  .map(it => sanitizeHubItemForAudience(it, ctx.audienceView));
}

export function buildTodayCards(opts, dslItems, ctx) {
 const cadence = buildTodayAndMusts({
  ...ctx,
  cadenceStore: opts.cadenceStore || null,
  actionStore: opts.actionStore || null,
  principalId: ctx.viewerPrincipalId
 });
 const cards = [];
 const seenIds = new Set();
 const cal = opts.calendarCache
  ? projectCalendarForPrincipal(opts.calendarCache, ctx.viewerPrincipalId, {...(opts.calendarOpts || {}), audienceView: ctx.audienceView, now: ctx.now})
  : null;
 if (cal && !cal.blocked) {
  for (const ev of cal.events || []) {
   if (isDemoHubItem(ev) || (ctx.audienceView && isPrivateHubItem(ev))) continue;
   const id = `cal:${ev.externalId || ev.iCalUId || ev.subject}`;
   seenIds.add(id);
   cards.push({
    id,
    cardKind: 'meeting',
    title: String(ev.subject || 'Möte'),
    subtitle: String(ev.location || 'Kalendermöte'),
    timeLabel: fmtTime(ev.startsAt),
    badgeText: 'Möte',
    tone: 'accent',
    conceptId: ev.boundConceptId || null,
    overdue: false
   });
  }
 }
 for (const m of cadence.musts || []) {
  seenIds.add(m.id);
  const sub = m.overdue ? 'Förfallen — behöver åtgärd' : m.phase === 'pre' ? 'Inför möte' : m.phase === 'post' ? 'Uppföljning' : 'Måste';
  cards.push({
   id: m.id,
   cardKind: m.kind || 'must',
   title: m.title,
   subtitle: sub,
   timeLabel: m.dueAt || cadence.todayIso,
   badgeText: m.overdue ? 'Förfallen' : m.dueAt === cadence.todayIso ? 'Idag' : 'Denna vecka',
   tone: m.overdue ? 'danger' : 'neutral',
   conceptId: m.conceptNodeId || m.sourceNodeId || null,
   overdue: Boolean(m.overdue)
  });
 }
 for (const it of dslItems) {
  if (seenIds.has(it.id) || it.status === 'klar' || it.status === 'arkiverad' || (it.itemType !== 'händelse' && it.itemType !== 'krav' && !it.dueAt)) continue;
  const isEv = it.itemType === 'händelse';
  cards.push({
   id: it.id,
   cardKind: isEv ? 'meeting' : 'deadline',
   title: String(it.title || it.id),
   subtitle: String(it.summary || (isEv ? 'Kommande händelse' : 'Deadline')),
   timeLabel: fmtTime(it.dueAt || it.occurredAt),
   badgeText: isEv ? 'Händelse' : 'Deadline',
   tone: 'neutral',
   conceptId: it.conceptId || null,
   overdue: false
  });
 }
 return {cadence, cards};
}

export function buildConceptsAndGoalsSection(opts, accessibleItems, dslItems, ctx) {
 const safeGoals = filterNonDemo(opts.goals);
 const goalEvals = safeGoals.length
  ? evaluateGoalsBatch(safeGoals, accessibleItems, {
     ...ctx,
     actor: opts.actor || {principalId: ctx.viewerPrincipalId},
     attendanceStore: opts.attendanceStore || null,
     entraPeople: opts.entraPeople || []
    }).filter(g => g.allowed && !g.blocked && !g.redacted)
  : [];
 const goalCards = goalEvals.map(g => {
  const canNamed =
   !ctx.audienceView &&
   canExportProofMode('internal_named', /** @type {Record<string, unknown> | null} */ (opts.actor || null), {
    directory: ctx.directory,
    goal: g.goal,
    audienceView: ctx.audienceView
   });
  const compactBadge =
   g.target > 0 ? `${g.current} / ${g.target} · ${g.uniqueParticipants} deltagare` : `${g.eventCount} händelser · ${g.uniqueParticipants} deltagare`;
  return {
   id: g.goal.id,
   cardKind: 'goal',
   title: g.goal.title,
   dsl: g.goal.dsl,
   current: g.current,
   target: g.target,
   pct: g.pct,
   uniqueParticipants: g.uniqueParticipants,
   totalParticipants: g.totalParticipants,
   summaryText: g.summaryText,
   compactBadge,
   statusLabel: g.statusLabel,
   canOpenInArk: true,
   canExportProof: true,
   proofExportModes: canNamed ? ['anonymized_aggregate', 'internal_named'] : ['anonymized_aggregate']
  };
 });
 const conceptItems = dslItems.filter(it => it.itemType === 'koncept' || it.kind === 'concept_instance' || it.kind === 'concept_series');
 const conceptCards = (conceptItems.length > 0 ? conceptItems : dslItems.filter(it => !it.unbound)).map(it => {
  const badge = getLifecycleBadge({
   archived: it.status === 'arkiverad',
   lifecycleStatus: it.lifecycleStatus || it.status,
   unbound: it.unbound,
   parentId: it.parentId,
   boundConceptId: it.conceptId
  });
  return {
   id: it.id,
   cardKind: 'concept',
   title: String(it.title || it.id),
   subtitle: String(it.summary || ''),
   lifecycleStatus: badge.status,
   lifecycleLabel: badge.label,
   tone: badge.tone,
   tags: safeArr(it.tags),
   conceptId: it.conceptId || it.id,
   canPromote: badge.status !== 'active' && badge.status !== 'archived'
  };
 });
 const lensStore = opts.lensStore || createSavedLensStore(opts.savedLenses ? filterNonDemo(opts.savedLenses) : undefined);
 const smartViews = filterNonDemo(listSavedLenses(/** @type {Parameters<typeof listSavedLenses>[0]} */ (lensStore), ctx.viewerPrincipalId, ctx)).map(l => ({
  id: l.id,
  name: l.name,
  description: l.description,
  dsl: l.dsl,
  pinned: Boolean(l.pinned)
 }));
 return {goalCards, conceptCards, smartViews, cards: [...goalCards, ...conceptCards]};
}

export function buildSignalsSection(opts, dslItems, ctx) {
 const rawSignals = [];
 const seen = new Set();
 for (const entry of filterNonDemo(opts.sourceDocs)) {
  const doc = entry && typeof entry === 'object' && 'doc' in entry ? entry.doc : entry;
  const rid = entry && typeof entry === 'object' && 'roomId' in entry ? entry.roomId : doc?.id || '';
  const objs = doc?.objects && typeof doc.objects === 'object' ? doc.objects : {};
  for (const p of projectSourceDocItems({...doc, objects: Object.fromEntries(Object.entries(objs).filter(([, v]) => !isDemoHubItem(v)))}, rid)) {
   const rawObj = objs[p.sourceObjectId];
   seen.add(p.id);
   rawSignals.push({
    ...p,
    ruleSuggestions: Array.isArray(rawObj?.ruleSuggestions) ? structuredClone(rawObj.ruleSuggestions) : [],
    appliedByRuleIds: Array.isArray(rawObj?.appliedByRuleIds) ? [...rawObj.appliedByRuleIds] : rawObj?.appliedByRuleId ? [rawObj.appliedByRuleId] : []
   });
  }
 }
 for (const it of dslItems) {
  if (!seen.has(it.id) && (SIGNAL_KINDS.has(it.sourceKind) || it.itemType === 'mejl' || it.appType === 'source')) rawSignals.push(it);
 }
 const safeAll = filterAccessibleItems(rawSignals, ctx)
  .accessible.filter(it => !(ctx.audienceView && (isPrivateHubItem(it) || isPrivateSourceObject(it))))
  .map(it => sanitizeHubItemForAudience(it, ctx.audienceView));
 const dslFiltered = opts.query ? executeQueryDsl(safeAll, String(opts.query), ctx).items : safeAll;
 const reqScope = opts.signalScope === 'private' || opts.signalScope === 'all' ? opts.signalScope : 'office';
 const effectiveScope = ctx.audienceView && reqScope === 'private' ? 'office' : reqScope;
 const statusFilter = ['inbox', 'approved', 'archived'].includes(String(opts.signalStatus || '')) ? String(opts.signalStatus) : 'all';
 const counts = {
  office: dslFiltered.filter(it => it.visibilityPartition !== 'private').length,
  private: ctx.audienceView ? 0 : dslFiltered.filter(it => it.visibilityPartition === 'private').length,
  all: dslFiltered.length
 };
 const cards = dslFiltered
  .filter(it =>
   effectiveScope === 'private' ? it.visibilityPartition === 'private' : effectiveScope === 'office' ? it.visibilityPartition !== 'private' : true
  )
  .filter(it => (statusFilter === 'all' ? true : String(it.status || 'inbox').toLowerCase() === statusFilter))
  .map(it => {
   const part = it.visibilityPartition === 'private' ? 'private' : it.visibilityPartition === 'shared' ? 'shared' : 'office';
   const st = String(it.status || 'inbox').toLowerCase();
   const suggestions = safeArr(it.ruleSuggestions).map(s => ({
    ruleId: s.ruleId,
    ruleName: s.ruleName || 'Regelförslag',
    state: s.state || 'pending',
    label: (s.addTags || []).map(t => `#${t}`).join(' ') || s.category || s.status || 'Förslag',
    canAccept: s.state !== 'accepted',
    canRevert: true
   }));
   return {
    id: it.id,
    sourceObjectId: it.sourceObjectId || it.id,
    cardKind: 'signal',
    title: String(it.title || it.id),
    subtitle: String(it.summary || it.senderName || ''),
    partition: part,
    partitionLabel: PARTITION_LABELS[part] || 'Kontoret',
    curationStatus: st,
    curationStatusLabel: STATUS_LABELS[st] || 'Inkorg',
    occurredAt: String(it.occurredAt || '').slice(0, 10),
    tags: safeArr(it.tags),
    suggestions,
    appliedByRuleIds: safeArr(it.appliedByRuleIds)
   };
  });
 return {effectiveScope, privateLocked: Boolean(ctx.audienceView), statusFilter, counts, cards};
}

export function buildLooseAndSharedSection(opts, dslItems, ctx) {
 const map = new Map();
 if (opts.graph) {
  for (const node of listUnboundDrafts(opts.graph, {
   principalId: ctx.viewerPrincipalId,
   directory: ctx.directory,
   labelRegistry: ctx.labelRegistry,
   partitionStore: opts.partitionStore || null
  })) {
   if (isDemoHubItem(node) || (ctx.audienceView && isPrivateHubItem(node))) continue;
   map.set(node.id, {
    id: node.id,
    cardKind: 'loose',
    title: String(node.title || 'Löst utkast'),
    subtitle: String(node.appType || 'utkast'),
    isUnbound: true,
    isShared: false,
    badgeLabel: 'Löst utkast',
    canBindToConcept: true
   });
  }
 }
 for (const it of dslItems) {
  const isUnbound = Boolean(it.unbound);
  const isShared = it.visibilityPartition === 'shared' || (Array.isArray(it.sharedWith) && it.sharedWith.length > 0);
  if ((!isUnbound && !isShared) || map.has(it.id)) continue;
  map.set(it.id, {
   id: it.id,
   cardKind: isUnbound ? 'loose' : 'shared',
   title: String(it.title || it.id),
   subtitle: String(it.summary || (isShared ? 'Delat på kontoret' : 'Ännu ej fäst på Koncept')),
   isUnbound,
   isShared,
   badgeLabel: isUnbound ? 'Löst utkast' : 'Delat',
   canBindToConcept: isUnbound
  });
 }
 return [...map.values()];
}
