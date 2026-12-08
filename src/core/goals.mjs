// Generell Mål- & milstolpemotor ovanpå queryDsl & trippel närvaro (T-1798).
// Beräknar måluppfyllnad, unika/totala deltagare, bidragande händelser & 1:1 Ark-projektion (Öppna i Ark).
// Ren webbläsarkompatibel ESM med strikt Zero-Leak ReBAC (< 500 rader).

import {cellKey, parseCellKey} from '../ark/formula.mjs';
import {createArkState} from '../ark/model.mjs';
import {buildEntraLookupIndex, resolveAttendanceIdentity} from './attendance.mjs';
import {parseConceptDsl} from './dslGrammar.mjs';
import {executeQueryDsl, getStockholmDateParts} from './queryDsl.mjs';
import {evaluateAccess, expandPrincipalIds} from './security.mjs';
import {buildWorkspaceIndex} from './workspaceIndex.mjs';

export const GOAL_STATUSES = Object.freeze(['not_started', 'on_track', 'at_risk', 'met', 'exceeded']);
export const GOAL_STATUS_LABELS = Object.freeze({not_started: 'Ej påbörjat', on_track: 'I fas', at_risk: 'I riskzon', met: 'Uppnått', exceeded: 'Överträffat'});
export const GOAL_ARK_COLUMNS = Object.freeze(
 'title|Händelse|text|240;date|Datum|date|115;type|Typ|text|100;source|Källa|text|100;status|Status|status|105;uniqueParticipants|Unika deltagare|number|130;totalParticipants|Totala deltaganden|number|145;contribution|Målbidrag|number|105'
  .split(';')
  .map(r => (([key, title, type, width]) => ({key, title, type, width: Number(width)}))(r.split('|')))
);

const ABSENT_STATUSES = new Set(['absent', 'no_show']);
const EMPTY_ATTENDANCE = () => ({uniqueKeys: [], totalCount: 0, records: [], bySource: {outlook_rsvp: 0, qr_checkin: 0, manual_confirm: 0, declared: 0}});

const safeStr = v => (v === null || v === undefined ? '' : String(v));

const toMs = raw => {
 const n = typeof raw === 'number' ? raw : typeof raw === 'string' && raw.trim() ? Date.parse(raw) : NaN;
 return Number.isFinite(n) ? n : null;
};

function resolveParticipantIdentity(raw, entraIndex) {
 if (raw === null || raw === undefined || (typeof raw === 'string' && !raw.trim())) return null;
 const rObj = raw && typeof raw === 'object' ? /** @type {Record<string, unknown>} */ (raw) : null;
 const stObj = rObj?.status && typeof rObj.status === 'object' ? /** @type {{ response?: unknown }} */ (rObj.status) : null;
 const status = rObj
  ? safeStr(rObj.responseStatus ?? stObj?.response ?? rObj.status ?? '')
     .trim()
     .toLowerCase()
  : '';
 const input =
  typeof raw === 'string'
   ? raw.includes('@') && !raw.startsWith('@')
    ? {email: raw.replace(/^email:/i, '').trim()}
    : {principalId: raw.trim(), handle: raw.trim(), name: raw.replace(/^@+/, '').trim()}
   : rObj;
 const ident = resolveAttendanceIdentity(input, entraIndex);
 if (!ident?.canonicalKey) return null;
 return {
  key: ident.entraId ? ident.canonicalKey : (ident.principalId || ident.canonicalKey).toLowerCase(),
  principalId: ident.principalId || ident.canonicalKey,
  name: ident.displayName === 'Deltagare' && typeof raw === 'string' && raw.includes('@') ? '' : ident.displayName,
  email: ident.email,
  responseStatus: status
 };
}

/**
 * Extraherar trippel närvaro (`outlook_rsvp`, `qr_checkin`, `manual_confirm` samt `participants`) för en händelse.
 * @param {Record<string, unknown>} item
 * @param {{ resolveAttendance?: Function, attendanceStore?: { events?: Map<string, unknown> }, attendanceByEvent?: Map<string, unknown> | Record<string, unknown>, entraPeople?: Array<Record<string, unknown>> }} [ctx]
 */
export function extractItemAttendance(item, ctx = {}) {
 if (!item || typeof item !== 'object') return EMPTY_ATTENDANCE();
 const entraLookup = buildEntraLookupIndex(ctx.entraPeople || []);
 const refObj = /** @type {Record<string, unknown> | undefined} */ (item.ref);
 const lookupIds = [item.id, item.sourceObjectId, refObj?.iCalUId, refObj?.externalId, refObj?.entityId, item.iCalUId, item.externalId].filter(Boolean);
 const findIn = col => (!col ? null : lookupIds.map(k => (col instanceof Map ? col.get(String(k)) : col[String(k)])).find(Boolean) || null);
 const external =
  (typeof ctx.resolveAttendance === 'function' ? ctx.resolveAttendance(item, ctx) : null) ||
  findIn(ctx.attendanceStore?.events) ||
  findIn(ctx.attendanceByEvent);
 if (external && (external.accessible === false || external.blocked === true)) return EMPTY_ATTENDANCE();
 const src = /** @type {Record<string, unknown>} */ (external || item.attendance || item);
 const map = new Map();
 const excluded = new Set();
 const bySource = {outlook_rsvp: 0, qr_checkin: 0, manual_confirm: 0, declared: 0};

 const addEntry = (raw, sourceName) => {
  const idInfo = resolveParticipantIdentity(raw, entraLookup);
  if (!idInfo) return;
  const rObj = raw && typeof raw === 'object' ? /** @type {Record<string, unknown>} */ (raw) : null;
  const rStatus = rObj ? safeStr(rObj.status).toLowerCase() : '';
  const effSt = rObj ? safeStr(rObj.effectiveStatus).toLowerCase() : '';
  if (
   rObj &&
   (rObj.confirmed === false ||
    rObj.excluded === true ||
    rObj.present === false ||
    rObj.attended === false ||
    ABSENT_STATUSES.has(rStatus) ||
    effSt === 'absent')
  ) {
   excluded.add(idInfo.key);
   map.delete(idInfo.key);
   return;
  }
  if ((sourceName === 'outlook_rsvp' && (idInfo.responseStatus === 'declined' || idInfo.responseStatus === 'none')) || effSt === 'declined' || effSt === 'none')
   return;
  if (excluded.has(idInfo.key)) return;
  const rec = map.get(idInfo.key) || {key: idInfo.key, principalId: idInfo.principalId, name: idInfo.name, email: idInfo.email, sources: []};
  if (!map.has(idInfo.key)) map.set(idInfo.key, rec);
  else {
   rec.name ||= idInfo.name;
   rec.email ||= idInfo.email;
  }
  const prov = /** @type {{ sources?: string[] } | undefined} */ (rObj?.provenance);
  for (const sName of Array.isArray(prov?.sources) ? prov.sources : [sourceName]) {
   if (!rec.sources.includes(sName)) {
    rec.sources.push(sName);
    bySource[sName] = (bySource[sName] || 0) + 1;
   }
  }
 };

 const toList = v => (Array.isArray(v) ? v : v && typeof v === 'object' ? Object.values(v) : []);
 for (const [kList, sName] of [
  [src.manual_confirm ?? src.manualConfirmations ?? src.manual, 'manual_confirm'],
  [src.qr_checkin ?? src.checkins ?? src.checkIns, 'qr_checkin'],
  [src.outlook_rsvp ?? src.rsvps ?? src.rsvp ?? src.attendees, 'outlook_rsvp'],
  [src.participants ?? src.attendeePrincipalIds, 'declared']
 ]) {
  for (const x of toList(kList)) addEntry(x, String(sName));
 }
 if (Array.isArray(external?.records)) for (const r of external.records) addEntry(r, safeStr(r?.source || 'declared'));

 const records = [...map.values()];
 const metricsObj = item.metrics && typeof item.metrics === 'object' ? /** @type {Record<string, unknown>} */ (item.metrics) : null;
 const metricTotal = Number(metricsObj?.totalParticipants ?? metricsObj?.deltagare ?? external?.totalCount ?? 0);
 return {uniqueKeys: records.map(r => r.key), totalCount: Math.max(records.length, Number.isFinite(metricTotal) ? metricTotal : 0), records, bySource};
}

function normalizeMilestones(rawList, unit = '') {
 if (!Array.isArray(rawList)) return [];
 return rawList
  .map((m, idx) => {
   const isNum = typeof m === 'number' && Number.isFinite(m);
   if (!isNum && (!m || typeof m !== 'object')) return null;
   const target = Math.max(0, Number(isNum ? m : (m.target ?? m.value ?? 0)) || 0);
   return {
    id: isNum ? `ms_${idx + 1}` : safeStr(m.id || `ms_${idx + 1}`).trim(),
    label: isNum ? `${target}${unit ? ` ${unit}` : ''}` : safeStr(m.label || m.title || `${target}${unit ? ` ${unit}` : ''}`).trim(),
    target,
    unit: isNum ? unit : safeStr(m.unit ?? unit).trim(),
    dueAt: isNum ? null : m.dueAt || null
   };
  })
  .filter(Boolean)
  .sort((a, b) => a.target - b.target);
}

/**
 * Skapar en kanonisk målspecifikation (`GoalSpec`) från DSL eller objekt.
 * @param {string | Record<string, unknown>} input
 */
export function createGoalSpec(input) {
 const obj = typeof input === 'string' ? {dsl: input} : input && typeof input === 'object' ? input : {};
 const dsl = safeStr(obj.dsl || obj.query || '').trim();
 const pipes = parseConceptDsl(dsl).pipes || [];
 const findPipe = k => pipes.find(p => p.kind === k);
 const [goalPipe, countPipe, aggPipe] = [findPipe('goal'), findPipe('count'), findPipe('aggregate')];

 const target =
  obj.target !== undefined && obj.target !== null ? Math.max(0, Number(obj.target) || 0) : goalPipe ? Math.max(0, Number(goalPipe.target) || 0) : 0;
 const unit = safeStr(obj.unit ?? goalPipe?.unit ?? '').trim();
 const metric =
  safeStr(obj.metric).trim() ||
  (aggPipe ? 'aggregate' : countPipe?.mode === 'unique' ? 'unique_participants' : countPipe?.mode === 'total' ? 'total_participants' : 'events');

 return {
  id: safeStr(obj.id || `goal_${Math.abs(dsl.split('').reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7)).toString(36)}`).trim(),
  title: safeStr(obj.title || obj.name || dsl || 'Mål').trim(),
  dsl,
  target,
  unit,
  metric,
  milestones: normalizeMilestones(obj.milestones, unit),
  dueAt: obj.dueAt || null,
  conceptId: obj.conceptId || obj.boundConceptId || null,
  ownerPrincipalId: obj.ownerPrincipalId || null,
  visibilityPartition: obj.visibilityPartition === 'private' || obj.visibilityPartition === 'shared' ? obj.visibilityPartition : 'office',
  security: obj.security && typeof obj.security === 'object' ? obj.security : null,
  hidden: Boolean(obj.hidden),
  tags: Array.isArray(obj.tags) ? [...obj.tags] : [],
  collectionIds: Array.isArray(obj.collectionIds) ? [...obj.collectionIds] : []
 };
}

function canViewerAccessGoalSpec(spec, ctx = {}) {
 const viewerId = safeStr(ctx.viewerPrincipalId || ctx.principalCtx?.principalId || ctx.actor?.principalId || ctx.actor?.id).trim();
 const guestPrefix = !viewerId || viewerId === 'anonymous' || /^(g:|guest:|external_guest:)/.test(viewerId);
 if (
  (guestPrefix || ctx.actor?.role === 'guest' || ctx.actor?.isGuest === true || ctx.directory?.principals?.get?.(viewerId)?.kind === 'external_guest') &&
  spec.visibilityPartition !== 'shared'
 )
  return false;
 const expanded = viewerId ? expandPrincipalIds(ctx.directory || null, viewerId) : new Set();
 if (ctx.audienceView && (spec.visibilityPartition === 'private' || spec.hidden)) return false;
 if (spec.hidden && (!viewerId || (spec.ownerPrincipalId && spec.ownerPrincipalId !== viewerId))) return false;
 if (
  spec.visibilityPartition === 'private' &&
  (!viewerId || !spec.ownerPrincipalId || (spec.ownerPrincipalId !== viewerId && !expanded.has(spec.ownerPrincipalId)))
 )
  return false;
 if (ctx.graph && spec.conceptId && ctx.graph.nodes?.has?.(spec.conceptId)) {
  if (!evaluateAccess(ctx.graph, spec.conceptId, viewerId, 'READ', {directory: ctx.directory, labelRegistry: ctx.labelRegistry}).allowed) return false;
 }
 if (spec.security) {
  const rules = Array.isArray(spec.security.rules) ? spec.security.rules : [];
  const matches = r => r && expanded.has(r.principalId) && Array.isArray(r.actions) && (r.actions.includes('READ') || r.actions.includes('*'));
  if (rules.some(r => r.effect === 'DENY' && matches(r)) || (rules.length > 0 && !rules.some(r => r.effect === 'ALLOW' && matches(r)))) return false;
 }
 return true;
}

function resolveGoalStatus(current, target, dueAt, nowMs) {
 if (target <= 0) return current > 0 ? 'on_track' : 'not_started';
 if (current > target) return 'exceeded';
 if (current >= target) return 'met';
 if (current <= 0) return 'not_started';
 const dueMs = toMs(dueAt);
 return dueMs !== null && nowMs > dueMs ? 'at_risk' : 'on_track';
}

function formatEventDateIso(item) {
 const ms = toMs(item.occurredAt ?? item.startsAt ?? item.dueAt ?? item.updatedAt ?? item.createdAt);
 return ms === null ? '' : getStockholmDateParts(ms).isoDate;
}

function resolveGoalItems(workspaceOrItems, ctx) {
 if (Array.isArray(workspaceOrItems)) return workspaceOrItems;
 const rec = /** @type {Record<string, unknown> | null} */ (workspaceOrItems && typeof workspaceOrItems === 'object' ? workspaceOrItems : null);
 return rec && Array.isArray(rec.items) ? /** @type {Array<Record<string, unknown>>} */ (rec.items) : buildWorkspaceIndex({...(rec || {}), ...ctx}).items;
}

function buildBlockedGoalResult(spec, nowMs) {
 return {
  ok: false,
  allowed: false,
  blocked: true,
  redacted: true,
  error: '#ÅTKOMST!',
  goal: {id: spec.id, title: '🔒 Skyddat mål', dsl: ''},
  current: 0,
  target: 0,
  remaining: 0,
  pct: 0,
  rawPct: 0,
  eventCount: 0,
  uniqueParticipants: 0,
  totalParticipants: 0,
  unit: '',
  met: false,
  status: 'not_started',
  statusLabel: 'Åtkomst nekad',
  summaryText: '🔒 Åtkomst nekad',
  milestones: [],
  events: [],
  participantDetails: [],
  dslResult: null,
  provenance: {evaluatedAt: new Date(nowMs).toISOString(), timezone: 'Europe/Stockholm', zeroLeakApplied: true}
 };
}

function toGoalEventEntry(item, att) {
 return {
  id: safeStr(item.id),
  title: safeStr(item.title || item.subject || item.id),
  dateIso: formatEventDateIso(item),
  occurredAt: item.occurredAt ?? item.startsAt ?? item.dueAt ?? item.createdAt ?? null,
  itemType: safeStr(item.itemType || item.kind || 'händelse'),
  sourceKind: safeStr(item.sourceKind || item.source || 'core'),
  status: safeStr(item.status || 'gällande'),
  conceptId: item.conceptId || item.boundConceptId || null,
  uniqueParticipants: att.uniqueKeys.length,
  totalParticipants: att.totalCount,
  participants: att.records,
  attendanceBreakdown: att.bySource,
  webLink: item.webLink || item.url || null,
  ownerPrincipalId: item.ownerPrincipalId || null,
  visibilityPartition: item.visibilityPartition || (item.visibility === 'private' ? 'private' : 'office'),
  hidden: Boolean(item.hidden),
  redacted: Boolean(item.redacted),
  senderName:
   item.senderName ||
   (item.fields && typeof item.fields === 'object' ? /** @type {{ senderName?: string }} */ (item.fields).senderName : null) ||
   item.organizerName ||
   null,
  createdBy:
   item.createdBy ||
   (item.provenance && typeof item.provenance === 'object' ? /** @type {{ createdBy?: string }} */ (item.provenance).createdBy : null) ||
   null,
  provenance: item.provenance || null,
  meta: item.meta || null
 };
}

/**
 * Utvärderar ett mål ovanpå `queryDsl` + `attendance` med strikt Zero-Leak ReBAC (0 count-leak).
 * @param {string | Record<string, unknown>} goalOrDsl
 * @param {Array<Record<string, unknown>> | Record<string, unknown>} [workspaceOrItems]
 * @param {Record<string, unknown>} [ctx]
 */
export function evaluateGoal(goalOrDsl, workspaceOrItems = [], ctx = {}) {
 const spec = createGoalSpec(goalOrDsl);
 const nowMs = toMs(ctx.now) ?? Date.now();
 if (!canViewerAccessGoalSpec(spec, ctx)) return buildBlockedGoalResult(spec, nowMs);

 const dslRes = executeQueryDsl(resolveGoalItems(workspaceOrItems, ctx), spec.dsl, ctx);
 const participantMap = new Map();
 let totalParticipants = 0;
 const events = [];

 for (const item of dslRes.items) {
  const att = extractItemAttendance(item, ctx);
  totalParticipants += att.totalCount;
  for (const rec of att.records) {
   const prev = participantMap.get(rec.key);
   const agg = prev || {key: rec.key, principalId: rec.principalId, name: rec.name, email: rec.email, eventCount: 0, totalAttendances: 0, sources: []};
   if (!prev) participantMap.set(rec.key, agg);
   else {
    agg.name ||= rec.name;
    agg.email ||= rec.email;
   }
   agg.eventCount += 1;
   agg.totalAttendances += 1;
   for (const s of rec.sources) if (!agg.sources.includes(s)) agg.sources.push(s);
  }
  events.push(toGoalEventEntry(item, att));
 }

 const uniqueParticipants = participantMap.size;
 const eventCount = dslRes.totalCount;
 const current =
  spec.metric === 'aggregate' && dslRes.aggregate
   ? dslRes.aggregate.value
   : spec.metric === 'unique_participants'
     ? uniqueParticipants
     : spec.metric === 'total_participants'
       ? totalParticipants
       : eventCount;

 const target = spec.target;
 const rawPct = target > 0 ? Math.round((current / target) * 1000) / 10 : 0;
 const status = resolveGoalStatus(current, target, spec.dueAt, nowMs);
 const summaryText =
  target > 0 ? `${current} / ${target} · ${uniqueParticipants} unika deltagare` : `${current} händelser · ${uniqueParticipants} unika deltagare`;
 const milestones = spec.milestones.map(ms => ({
  ...ms,
  current,
  pct: ms.target > 0 ? Math.min(100, Math.round((current / ms.target) * 1000) / 10) : 0,
  met: current >= ms.target,
  remaining: Math.max(0, ms.target - current)
 }));

 return {
  ok: true,
  allowed: true,
  blocked: false,
  redacted: false,
  error: null,
  goal: spec,
  current,
  target,
  remaining: target > 0 ? Math.max(0, target - current) : 0,
  unit: spec.unit,
  pct: target > 0 ? Math.min(100, rawPct) : 0,
  rawPct,
  met: target > 0 ? current >= target : current > 0,
  status,
  statusLabel: GOAL_STATUS_LABELS[status],
  eventCount,
  uniqueParticipants,
  totalParticipants,
  summaryText,
  milestones,
  events,
  participantDetails: [...participantMap.values()],
  dslResult: dslRes,
  provenance: {evaluatedAt: new Date(nowMs).toISOString(), dsl: spec.dsl, timezone: 'Europe/Stockholm', zeroLeakApplied: true}
 };
}

/** Utvärderar flera mål i ett svep (bygger arbetsplatsindex en gång). */
export function evaluateGoalsBatch(goals = [], workspaceOrItems = [], ctx = {}) {
 const items = resolveGoalItems(workspaceOrItems, ctx);
 return (Array.isArray(goals) ? goals : []).map(g => evaluateGoal(g, items, ctx));
}

/**
 * Projicerar ett utvärderat mål 1:1 till ett Ark-blad ("Öppna i Ark") med bevarade användarkolumner `>= 8`.
 * @param {ReturnType<typeof evaluateGoal> | string | Record<string, unknown>} goalEvalOrSpec
 * @param {Record<string, unknown> | null} [arkDocOrOpts]
 * @param {Record<string, unknown>} [maybeOpts]
 */
export function projectGoalToArkSheet(goalEvalOrSpec, arkDocOrOpts = null, maybeOpts = {}) {
 const isDoc = Boolean(arkDocOrOpts && typeof arkDocOrOpts === 'object' && 'sheets' in arkDocOrOpts);
 const opts = isDoc ? maybeOpts : /** @type {Record<string, unknown>} */ (arkDocOrOpts || {});
 const baseDoc = isDoc ? arkDocOrOpts : createArkState({id: safeStr(opts.arkId || 'ark_goals'), title: safeStr(opts.arkTitle || 'Måluppföljning')});

 const goalEval =
  goalEvalOrSpec && typeof goalEvalOrSpec === 'object' && 'allowed' in goalEvalOrSpec && 'events' in goalEvalOrSpec
   ? /** @type {ReturnType<typeof evaluateGoal>} */ (goalEvalOrSpec)
   : evaluateGoal(goalEvalOrSpec, /** @type {Array<Record<string, unknown>>} */ (opts.workspaceItems || opts.items || []), opts);

 if (!goalEval.allowed || goalEval.blocked || goalEval.redacted) {
  return {ok: false, blocked: true, error: '#ÅTKOMST!', arkDoc: baseDoc, sheetId: '', changedKeys: [], binding: null};
 }

 const nextDoc = structuredClone(baseDoc);
 const sheets = /** @type {Record<string, Record<string, unknown>>} */ (nextDoc.sheets || {});
 const sheetOrder = Array.isArray(nextDoc.sheetOrder) ? nextDoc.sheetOrder : Object.keys(sheets);
 const sid = safeStr(opts.sheetId || nextDoc.activeSheetId || sheetOrder[0] || 'sheet_1');
 if (!sheets[sid]) {
  const tmpl = createArkState({id: 'tmp', title: 'Mål'}).sheets.sheet_1;
  sheets[sid] = {...tmpl, id: sid, name: safeStr(opts.sheetName || goalEval.goal.title || 'Mål').slice(0, 40), color: '#22c55e', cells: {}};
  if (!sheetOrder.includes(sid)) sheetOrder.push(sid);
  nextDoc.sheetOrder = sheetOrder;
 }
 const sheet = sheets[sid];
 const prevCells = /** @type {Record<string, Record<string, unknown>>} */ (sheet.cells || {});
 const prevBindings = Array.isArray(sheet.projectionBindings) ? sheet.projectionBindings : [];
 const bindingId = safeStr(opts.bindingId || `goal_${goalEval.goal.id}_${sid}`);
 const existingBinding = prevBindings.find(b => b.id === bindingId);
 const mapVals = existingBinding
  ? Object.values(existingBinding.entityMap || {})
     .map(Number)
     .filter(Number.isInteger)
  : [];
 const prevMaxRow = mapVals.length ? Math.max(...mapVals) : 0;

 const nextCells = {};
 for (const [k, c] of Object.entries(prevCells)) {
  const p = parseCellKey(k);
  if (p && (p.col >= GOAL_ARK_COLUMNS.length || (prevMaxRow > 0 && p.row > prevMaxRow + 2))) nextCells[k] = structuredClone(c);
 }
 const columns = /** @type {Record<string, Record<string, unknown>>} */ ({.../** @type {Record<string, unknown>} */ (sheet.columns || {})});
 GOAL_ARK_COLUMNS.forEach((col, cIdx) => {
  columns[String(cIdx)] = {title: col.title, type: col.type, width: col.width};
  nextCells[cellKey(cIdx, 0)] = {raw: col.title, bold: true};
 });
 const entityMap = {};
 const changedKeys = [];
 const sortedEvents = [...goalEval.events].sort((a, b) => safeStr(a.dateIso).localeCompare(safeStr(b.dateIso)) || safeStr(a.id).localeCompare(safeStr(b.id)));
 sortedEvents.forEach((ev, idx) => {
  const r = idx + 1;
  entityMap[`event:${ev.id}`] = String(r);
  [ev.title, ev.dateIso, ev.itemType, ev.sourceKind, ev.status, String(ev.uniqueParticipants), String(ev.totalParticipants), '1'].forEach((val, cIdx) => {
   const k = cellKey(cIdx, r);
   nextCells[k] = {raw: val};
   changedKeys.push(k);
  });
 });
 const sumRow = sortedEvents.length + 1;
 const hasRows = sortedEvents.length > 0;
 const cmpCol = goalEval.goal.metric === 'unique_participants' ? 'F' : goalEval.goal.metric === 'total_participants' ? 'G' : 'H';
 nextCells[cellKey(0, sumRow)] = {raw: `Totalt · ${goalEval.goal.title}`, bold: true};
 nextCells[cellKey(4, sumRow)] = {
  raw: goalEval.target > 0 ? `=OM(${cmpCol}${sumRow + 1}>=${goalEval.target};"Uppnått";"Pågår")` : goalEval.statusLabel,
  bold: true
 };
 nextCells[cellKey(5, sumRow)] = {raw: String(goalEval.uniqueParticipants), bold: true, kpi: true, kpiLabel: 'Unika deltagare'};
 nextCells[cellKey(6, sumRow)] = {raw: hasRows ? `=SUMMA(G2:G${sumRow})` : '0', bold: true, kpi: true, kpiLabel: 'Totala deltaganden'};
 nextCells[cellKey(7, sumRow)] = {raw: hasRows ? `=SUMMA(H2:H${sumRow})` : '0', bold: true, kpi: true, kpiLabel: 'Målbidrag'};
 const targetRow = sumRow + 1;
 nextCells[cellKey(0, targetRow)] = {raw: 'Målvärde', bold: true};
 nextCells[cellKey(1, targetRow)] = {raw: goalEval.goal.dsl || '', italic: true};
 nextCells[cellKey(7, targetRow)] = {raw: String(goalEval.target), bold: true, kpi: true, kpiLabel: 'Mål'};
 const binding = {
  id: bindingId,
  sourceTool: 'goals',
  sourceRoomId: goalEval.goal.id,
  sourceSubId: goalEval.goal.dsl,
  targetTool: 'ark',
  targetRoomId: safeStr(nextDoc.id || 'ark_goals'),
  targetSubId: sid,
  direction: 'one-way',
  entityMap,
  updatedAt: Number(toMs(opts.now) ?? Date.now())
 };
 sheet.columns = columns;
 sheet.cells = nextCells;
 sheet.rowCount = Math.max(Number(sheet.rowCount) || 25, targetRow + 4);
 sheet.colCount = Math.max(Number(sheet.colCount) || 10, GOAL_ARK_COLUMNS.length + 2);
 sheet.projectionBindings = [...prevBindings.filter(b => b.id !== bindingId), binding];
 if (opts.sheetName) sheet.name = safeStr(opts.sheetName);
 return {ok: true, blocked: false, error: null, arkDoc: nextDoc, sheetId: sid, binding, changedKeys, summaryText: goalEval.summaryText};
}

/** 1-klicks "Öppna i Ark": utvärderar mål med Zero-Leak och skapar/uppdaterar 1:1 Ark-arbetsbok. */
export function openGoalInArk(goalOrDsl, workspaceOrItems = [], opts = {}) {
 const evalRes = evaluateGoal(goalOrDsl, workspaceOrItems, opts);
 return {evaluation: evalRes, ...projectGoalToArkSheet(evalRes, opts.arkDoc || null, opts)};
}
