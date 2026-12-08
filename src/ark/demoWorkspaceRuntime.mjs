// Sandlådekörare, Concept Hub-projektion & Bevisrapport-export för Workspace-demos 7 & 8 (T-1802, < 500 rader).
// Ren ESM utan DOM-beroenden eller importer till protocol/graph.mjs.

import {ingestOutlookRsvpAttendance, ingestPulseCheckinsToAttendance, recordManualAttendance} from '../core/attendance.mjs';
import {buildTodayAndMusts} from '../core/cadence.mjs';
import {bindToConcept, getLifecycleBadge} from '../core/conceptLifecycle.mjs';
import {listDecisionsForPrincipal} from '../core/decisions.mjs';
import {exportGoalProof} from '../core/goalProofExport.mjs';
import {evaluateGoal} from '../core/goals.mjs';
import {executeQueryDsl} from '../core/queryDsl.mjs';
import {createPrincipalDirectory} from '../core/security.mjs';
import {buildWorkspaceIndex} from '../core/workspaceIndex.mjs';
import {applyPulseOp} from '../pulse/model.mjs';
import {applyCalendarHistoryBatch} from '../source/connectors/calendarConnector.mjs';
import {listEntraPeople, syncEntraDelta} from '../source/connectors/entraConnector.mjs';
import {evaluateSourceView} from '../source/model.mjs';
import {applyArkOp, createArkState} from './model.mjs';

export const DEMO_ADMIN = Object.freeze({id: 'u:anna', name: 'Anna Andersson', role: 'admin'});
export const DEMO_COLLEAGUE = Object.freeze({id: 'u:bo', name: 'Bo Berg', role: 'member'});
const FW_GOAL = '#Friskvård 2026 @kontoret | mål 10 aktiviteter';
/** @type {Array<[string, string, string, string[]]>} */
const PEOPLE_SPECS = [
 ['anna', 'Anna Andersson', 'anna@consid.se', ['team:office']],
 ['bo', 'Bo Berg', 'bo@consid.se', ['team:office']],
 ['carla', 'Carla Cron', 'carla@consid.se', ['team:office']],
 ['david', 'David Ek', 'david@consid.se', ['team:office']],
 ['lisa_hr', 'Lisa HR', 'lisa@consid.se', ['team:office', 'role:hr']]
];
export const EMAIL_MAP = Object.fromEntries(PEOPLE_SPECS.map(([id, name, address]) => [id, {address, name}]));

export function buildArkSheetDoc(id, title, cols, rows, liveWidgets) {
 let ark = createArkState({id, title});
 const sid = ark.activeSheetId;
 const changes = [];
 for (let r = 0; r < rows.length; r += 1) {
  const [a, b, c, bExtra] = rows[r];
  const n = r + 1;
  changes.push({key: `A${n}`, raw: a, ...(r === 0 || bExtra?.kpi ? {bold: true} : {})});
  changes.push({key: `B${n}`, raw: b, ...(r === 0 ? {bold: true} : bExtra || {})});
  changes.push({key: `C${n}`, raw: c, ...(r === 0 ? {bold: true} : {})});
 }
 const ops = [
  ...cols.map(([cTitle, width], col) => ({type: 'col:update', sheetId: sid, col, patch: {title: cTitle, width}})),
  {type: 'cell:batch', sheetId: sid, changes}
 ];
 for (const op of ops) ark = applyArkOp(ark, op, DEMO_ADMIN);
 return {...ark, isDemo: true, liveWidgets};
}

export function makeCalEv(id, subject, dateStr, attSpecs = [], extra = {}) {
 return {
  id,
  iCalUId: `i${id}`,
  subject,
  categories: extra.categories || ['friskvård'],
  isOfficeCalendar: extra.sensitivity !== 'private',
  ...(extra.boundConceptId ? {boundConceptId: extra.boundConceptId} : {}),
  ...(extra.sensitivity ? {sensitivity: extra.sensitivity} : {}),
  start: {dateTime: `${dateStr}T16:00:00+02:00`},
  end: {dateTime: `${dateStr}T17:30:00+02:00`},
  organizer: {emailAddress: EMAIL_MAP.anna},
  attendees: attSpecs.map(([who, response]) => ({emailAddress: EMAIL_MAP[who], responseStatus: {response}}))
 };
}

export function setupConsidEnv() {
 const directory = createPrincipalDirectory([
  {id: 'team:office', kind: 'group', label: 'Consid Karlstad'},
  {id: 'role:hr', kind: 'role', label: 'HR'},
  ...PEOPLE_SPECS.map(([id, label, _mail, parentIds]) => ({id: `u:${id}`, kind: 'user', label, parentIds})),
  {id: 'g:extern', kind: 'external_guest', label: 'Extern Gäst'}
 ]);
 const entra = syncEntraDelta(null, {
  value: PEOPLE_SPECS.map(([id, displayName, mail]) => ({id, displayName, mail, officeLocation: 'Karlstad', handle: id.split('_')[0]}))
 }).state;
 return {directory, entra, entraPeople: listEntraPeople(entra)};
}

function buildWsArgs(docs, viewerId, audienceView, nowMs) {
 const evalCtx = docs.evalContext || {};
 const calCache = docs.calendarCaches ? Object.values(docs.calendarCaches)[0] || null : null;
 const calOpts = {
  isSharedOfficeCalendar: Boolean(evalCtx.isSharedOfficeCalendar),
  sharedAllowedPrincipalIds: evalCtx.sharedAllowedPrincipalIds || []
 };
 const actions = docs.actionStore ? [...docs.actionStore.actions.values()] : evalCtx.actions || docs.actions || [];
 return {
  graph: docs.graph || null,
  sourceDocs: docs.source ? [{roomId: docs.source.id, doc: docs.source}] : [],
  actions,
  calendarCache: calCache,
  calendarOpts: calOpts,
  viewerPrincipalId: viewerId,
  directory: docs.directory || null,
  audienceView,
  now: nowMs
 };
}

/** Projicerar alla 4 Concept Hub-flikar (`today`, `concepts`, `signals`, `loose`) med strikt Zero-Leak & Audience View. */
export function projectDemoConceptHub(sessionOrDocs, opts = {}) {
 const docs = sessionOrDocs?.docs || sessionOrDocs || {};
 const evalCtx = docs.evalContext || {};
 const viewerId = String(opts.viewerPrincipalId || evalCtx.viewerPrincipalId || 'u:anna');
 const actor = opts.actor || evalCtx.actor || {id: viewerId, role: viewerId === 'u:anna' ? 'admin' : 'member'};
 const audienceView = opts.audienceView !== undefined ? Boolean(opts.audienceView) : Boolean(evalCtx.audienceView);
 const nowMs = Date.parse(String(opts.now || evalCtx.now || '2026-12-09T10:00:00Z')) || Date.now();
 const wsIdx = buildWorkspaceIndex(buildWsArgs(docs, viewerId, audienceView, nowMs));
 const qCtx = {viewerPrincipalId: viewerId, directory: docs.directory || null, audienceView, now: nowMs};
 const today = buildTodayAndMusts({
  cadenceStore: docs.cadenceStore || null,
  actionStore: docs.actionStore || null,
  graph: docs.graph || null,
  principalId: viewerId,
  directory: docs.directory || null,
  audienceView,
  now: nowMs
 });
 const concepts = executeQueryDsl(wsIdx.items, 'typ:koncept | sortera titel', qCtx);
 const decisions = docs.decisionStore ? listDecisionsForPrincipal(docs.decisionStore, viewerId, {directory: docs.directory || null, audienceView}) : [];
 const signals = docs.source ? evaluateSourceView(docs.source, 'v_all', {actor, audienceView}) : {items: [], total: 0};
 const loose = executeQueryDsl(wsIdx.items, 'löst:ja | sortera titel', qCtx);
 const lifecycles = wsIdx.items
  .filter(it => it.sourceKind === 'core' && (it.kind === 'concept_instance' || it.kind === 'facet'))
  .map(it => {
   const node = docs.graph?.nodes?.get?.(it.nodeId);
   return node ? {id: node.id, title: node.title, parentId: node.parentId ?? null, ...getLifecycleBadge(node)} : null;
  })
  .filter(Boolean);
 return {
  audienceView,
  viewerPrincipalId: viewerId,
  tabs: {
   today: {id: 'today', label: 'Idag & Måsten', ...today},
   concepts: {id: 'concepts', label: 'Koncept & Mål', items: concepts.items, count: concepts.totalCount, decisions, lifecycles},
   signals: {id: 'signals', label: 'Mejl & Historik', items: signals.items, count: signals.total},
   loose: {id: 'loose', label: 'Delat & Lösa', items: loose.items, count: loose.totalCount}
  }
 };
}

/** Exporterar 1-klicks Bevisrapport (`anonymized_aggregate` eller `internal_named`) för ett mål-demo. */
export function exportDemoGoalProof(sessionOrDocs, opts = {}) {
 const docs = sessionOrDocs?.docs || sessionOrDocs || {};
 const evalCtx = docs.evalContext || {};
 const viewerId = String(opts.viewerPrincipalId || evalCtx.viewerPrincipalId || 'u:anna');
 const actor = opts.actor || evalCtx.actor || DEMO_ADMIN;
 const audienceView = Boolean(opts.audienceView ?? evalCtx.audienceView);
 const idx = buildWorkspaceIndex(buildWsArgs(docs, viewerId, audienceView, Date.now()));
 const goalEval = evaluateGoal(opts.dsl || FW_GOAL, idx.items, {
  viewerPrincipalId: viewerId,
  actor,
  directory: docs.directory || null,
  entraPeople: evalCtx.entraPeople || docs.entraPeople || [],
  attendanceStore: docs.attendanceStore || null,
  audienceView
 });
 return exportGoalProof(goalEval, idx.items, {
  mode: opts.mode === 'internal_named' ? 'internal_named' : 'anonymized_aggregate',
  actor,
  viewerPrincipalId: viewerId,
  directory: docs.directory || null,
  audienceView
 });
}

/** Bygger utvärderingsalternativ för Workspace-demos 7 & 8 (inkl. `{{mål}}` & `{{vy}}`). */
export function getWorkspaceDemoEvalOptions(docs, evalCtx = {}, opts = {}) {
 if (!docs?.attendanceStore && !docs?.graph && !docs?.directory && !docs?.decisionStore && !docs?.cadenceStore) return {};
 const viewerId = String(opts.viewerPrincipalId || evalCtx.viewerPrincipalId || 'u:anna');
 const actor = opts.actor || evalCtx.actor || DEMO_ADMIN;
 const audienceView = opts.audienceView !== undefined ? Boolean(opts.audienceView) : Boolean(evalCtx.audienceView);
 const nowMs = (opts.now instanceof Date ? opts.now : new Date(opts.now || evalCtx.now || '2026-12-09T10:00:00Z')).getTime();
 const wsArgs = buildWsArgs(docs, viewerId, audienceView, nowMs);
 const wsItems = buildWorkspaceIndex(wsArgs).items;
 const entraPeople = evalCtx.entraPeople || docs.entraPeople || null;
 return {
  directory: docs.directory || null,
  graph: docs.graph || null,
  actions: wsArgs.actions,
  attendanceStore: docs.attendanceStore || null,
  entraPeople,
  calendarOpts: wsArgs.calendarOpts,
  audienceView,
  workspaceItems: wsItems,
  roomContext: {
   actorId: viewerId,
   actor,
   audienceView,
   resolveGoal: dsl => {
    const res = evaluateGoal(dsl, wsItems, {
     viewerPrincipalId: viewerId,
     actor,
     directory: docs.directory || null,
     entraPeople: entraPeople || [],
     attendanceStore: docs.attendanceStore || null,
     audienceView,
     now: nowMs
    });
    return {current: res.current, target: res.target, unit: res.unit};
   },
   resolveView: dsl => {
    const res = executeQueryDsl(wsItems, dsl, {viewerPrincipalId: viewerId, directory: docs.directory || null, audienceView, now: nowMs});
    return {items: res.items, count: res.totalCount, title: dsl};
   }
  }
 };
}

/**
 * Exekverar guidade sandbox-steg (`demo:ws:*`) för Demo 7 & 8 deterministiskt.
 * @param {any} session
 * @param {string} _tool
 * @param {Record<string, any>} op
 * @param {{ id?: string, name?: string, role?: string }} [actor]
 */
export function applyWorkspaceDemoOp(session, _tool, op, actor = DEMO_ADMIN) {
 const docs = session?.docs;
 if (!docs || !op) return {ok: false, error: 'Ogiltig workspace-demo-op.'};
 if (op.type === 'demo:ws:qrCheckin' && docs.pulse && docs.attendanceStore) {
  const who = {id: String(op.actorId || 'u:lisa_hr'), name: String(op.name || 'Lisa HR'), role: 'member'};
  const pRes = applyPulseOp(
   docs.pulse,
   {type: 'checkin.submit', method: 'qr', rating: op.rating ?? 5, email: op.email || 'lisa@consid.se'},
   who,
   1781194000000
  );
  if (!pRes.ok) return {ok: false, error: pRes.error || 'QR-incheckning nekad'};
  docs.pulse = pRes.state;
  ingestPulseCheckinsToAttendance(docs.attendanceStore, docs.pulse, {entraState: docs.entra});
  const wIds = docs.widgetIds || {};
  if (docs.ark?.liveWidgets && wIds.checkinId && wIds.ratingId) {
   docs.ark.liveWidgets[wIds.checkinId] = {...docs.ark.liveWidgets[wIds.checkinId], checkins: {...docs.pulse.checkins}};
   docs.ark.liveWidgets[wIds.ratingId] = {...docs.ark.liveWidgets[wIds.ratingId], ratings: {...docs.pulse.ratings, 'u:carla': 5}};
  }
  return {ok: true, tool: 'pulse'};
 }
 if (op.type === 'demo:ws:reachFriskvardGoal' && docs.calendarCaches?.['u:anna'] && docs.attendanceStore) {
  const extra = [
   makeCalEv('cal_fw_8', 'Simpass Sundstabadet', '2026-10-29', [['bo', 'accepted']]),
   makeCalEv('cal_fw_9', 'Klättring Karlstad', '2026-11-05', [['carla', 'accepted']]),
   makeCalEv('cal_fw_10', 'Morgonjogg & Frukost', '2026-11-12', [['anna', 'accepted']])
  ];
  const entraPeople = docs.evalContext?.entraPeople || docs.entraPeople || [];
  applyCalendarHistoryBatch(docs.calendarCaches['u:anna'], {value: extra}, {entraPeople, isOfficeCalendar: true});
  for (const ev of extra) ingestOutlookRsvpAttendance(docs.attendanceStore, docs.calendarCaches['u:anna'].eventsById.get(ev.id), {entraState: docs.entra});
  recordManualAttendance(docs.attendanceStore, 'cal_fw_10', {principalId: 'u:bo', email: 'bo@consid.se', name: 'Bo Berg'}, {status: 'present', by: 'u:anna'});
  if (docs.widgetIds?.ragId && docs.ark?.liveWidgets?.[docs.widgetIds.ragId]) {
   docs.ark.liveWidgets[docs.widgetIds.ragId] = {...docs.ark.liveWidgets[docs.widgetIds.ragId], level: 1, state: 'Grön'};
  }
  return {ok: true, tool: 'ark'};
 }
 if (op.type === 'demo:ws:exportGoalProof') {
  docs.goalProofExport = exportDemoGoalProof(docs, {mode: op.mode || 'anonymized_aggregate', actor: DEMO_ADMIN});
  return {ok: Boolean(docs.goalProofExport?.ok), tool: 'ark'};
 }
 if (op.type === 'demo:ws:updatePostFileWidgets' && docs.ark?.liveWidgets && docs.widgetIds) {
  const {decisionId, todoId, counterId, wheelId} = docs.widgetIds;
  docs.ark.liveWidgets[decisionId] = {
   ...docs.ark.liveWidgets[decisionId],
   status: 'decided',
   decidedAt: 1796810400000,
   decidedBy: actor?.name || 'Anna Andersson'
  };
  docs.ark.liveWidgets[todoId] = {...docs.ark.liveWidgets[todoId], done: true, status: 'done'};
  docs.ark.liveWidgets[counterId] = {...docs.ark.liveWidgets[counterId], totalDelta: 1, value: 4, actorDeltas: {'u:anna': 1}};
  docs.ark.liveWidgets[wheelId] = {...docs.ark.liveWidgets[wheelId], winner: 'Alternativ C', winnerIdx: 2, spinCount: 2};
  return {ok: true, tool: 'ark'};
 }
 if (op.type === 'demo:ws:bindLooseDraft' && docs.graph) {
  bindToConcept(docs.graph, 'draft_loose_1', 'mm_dec', {actorId: 'u:anna', now: Date.parse('2026-12-09T10:05:00Z')});
  return {ok: true, tool: 'ark'};
 }
 if (op.type === 'demo:ws:setAudienceView') {
  docs.evalContext = {...(docs.evalContext || {}), audienceView: Boolean(op.enabled)};
  return {ok: true, tool: 'ark'};
 }
 return {ok: false, error: `Okänd workspace-demo-op: ${op.type}`};
}
