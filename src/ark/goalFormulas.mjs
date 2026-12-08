// Ark-formler för Concept Living Workspace (T-1798):
// =LINS(dslString) / =LENS(...), =HÄNDELSER(dslOrTag; metric) / =EVENTS(...),
// =DELTAGARE(dslOrTag; "unika"|"totala") / =PARTICIPANTS(...) / =ATTENDEES(...).
// Självbärande med 0 importer till protocol/graph.mjs, Zero-Leak ReBAC (#ÅTKOMST! + 0 bytes vid obehörig) (< 500 rader).

import {parseConceptDsl} from '../core/dslGrammar.mjs';
import {evaluateGoal} from '../core/goals.mjs';
import {buildWorkspaceIndex} from '../core/workspaceIndex.mjs';
import {ArkFormulaError} from './formulaRanges.mjs';

export const GOAL_ACCESS_ERROR = '#ÅTKOMST!';

const CANON_GOAL_FUNCS = Object.freeze({
 LINS: 'LINS',
 LENS: 'LINS',
 HÄNDELSER: 'HÄNDELSER',
 HANDELSER: 'HÄNDELSER',
 EVENTS: 'HÄNDELSER',
 DELTAGARE: 'DELTAGARE',
 PARTICIPANTS: 'DELTAGARE',
 ATTENDEES: 'DELTAGARE'
});

const safeStr = v => (v === null || v === undefined ? '' : String(v));

function foldKey(s) {
 return safeStr(s)
  .trim()
  .toLowerCase()
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '');
}

/** Returnerar kanoniskt formelnamn (`LINS` | `HÄNDELSER` | `DELTAGARE`) eller `null`. */
export function normalizeGoalFormulaName(rawName) {
 const key = safeStr(rawName).trim().toUpperCase();
 return CANON_GOAL_FUNCS[key] || null;
}

/** Returnerar `true` om funktionsnamnet tillhör mål-/linsformlerna. */
export function isGoalFormulaName(rawName) {
 return Boolean(normalizeGoalFormulaName(rawName));
}

function resolveMergedOpt(ctx, key) {
 return ctx?.[key] !== undefined ? ctx[key] : ctx?.evalOpts?.[key];
}

function assertAuthorizedGoalViewer(ctx, dslStr) {
 const actor = resolveMergedOpt(ctx, 'actor') || ctx?.principalCtx?.actor || ctx?.roomContext?.actor || null;
 const viewerId = safeStr(resolveMergedOpt(ctx, 'viewerPrincipalId') || ctx?.principalCtx?.principalId || actor?.principalId || actor?.id).trim();
 const directory = resolveMergedOpt(ctx, 'directory') || ctx?.principalCtx?.directory || null;
 const audienceView = Boolean(resolveMergedOpt(ctx, 'audienceView') ?? ctx?.principalCtx?.audienceView);

 if (!actor && !viewerId) {
  throw new ArkFormulaError(GOAL_ACCESS_ERROR);
 }
 if (actor) {
  const role = safeStr(actor.role).toLowerCase();
  if (role === 'guest' || role === 'external' || role === 'anonymous') throw new ArkFormulaError(GOAL_ACCESS_ERROR);
  if (actor.isGuest === true || actor.isExternal === true || actor.orgMember === false || actor.via === 'name') {
   throw new ArkFormulaError(GOAL_ACCESS_ERROR);
  }
 }
 if (!viewerId || viewerId === 'anonymous' || viewerId.startsWith('g:') || viewerId.startsWith('guest:') || viewerId.startsWith('external_guest:')) {
  throw new ArkFormulaError(GOAL_ACCESS_ERROR);
 }
 if (directory?.principals?.get?.(viewerId)?.kind === 'external_guest') {
  throw new ArkFormulaError(GOAL_ACCESS_ERROR);
 }
 const allowedIds = resolveMergedOpt(ctx, 'allowedPrincipalIds');
 if (Array.isArray(allowedIds) && !allowedIds.includes(viewerId)) {
  throw new ArkFormulaError(GOAL_ACCESS_ERROR);
 }
 if (audienceView) {
  const ast = parseConceptDsl(dslStr);
  if ((ast.filter?.groups || []).some(g => g.scopes.includes('private'))) {
   throw new ArkFormulaError(GOAL_ACCESS_ERROR);
  }
 }
 return {actor, viewerId, directory, audienceView};
}

function collectCalendarCachesFromOpt(rawCaches) {
 if (!rawCaches) return null;
 if (rawCaches instanceof Map) return [...rawCaches.values()][0] || null;
 if (Array.isArray(rawCaches)) return rawCaches[0] || null;
 if (typeof rawCaches === 'object') {
  if (rawCaches.eventsById instanceof Map) return rawCaches;
  return Object.values(rawCaches).find(c => c && c.eventsById instanceof Map) || null;
 }
 return null;
}

/** Samlar behörighetsfiltrerade arbetsplatsposter från `ctx` / `evalOpts`. */
export function collectWorkspaceItemsFromContext(ctx = {}, viewerMeta = {}) {
 const directItems = resolveMergedOpt(ctx, 'workspaceItems');
 if (Array.isArray(directItems)) return directItems;
 const wsIndex = resolveMergedOpt(ctx, 'workspaceIndex');
 if (wsIndex && Array.isArray(wsIndex.items)) return wsIndex.items;

 const graph = resolveMergedOpt(ctx, 'graph') || null;
 const partitionStore = resolveMergedOpt(ctx, 'partitionStore') || ctx?.principalCtx?.partitionStore || null;
 const labelRegistry = resolveMergedOpt(ctx, 'labelRegistry') || ctx?.principalCtx?.labelRegistry || null;
 const actions = resolveMergedOpt(ctx, 'actions') || [];
 const legacyRecords = [...(Array.isArray(resolveMergedOpt(ctx, 'legacyRecords')) ? resolveMergedOpt(ctx, 'legacyRecords') : [])];
 const sourceDocs = [...(Array.isArray(resolveMergedOpt(ctx, 'sourceDocs')) ? resolveMergedOpt(ctx, 'sourceDocs') : [])];

 const docsPool = [];
 const docsList = resolveMergedOpt(ctx, 'docsList');
 const docsById = resolveMergedOpt(ctx, 'docsById');
 if (Array.isArray(docsList)) docsPool.push(...docsList);
 if (docsById instanceof Map) docsPool.push(...docsById.values());
 else if (docsById && typeof docsById === 'object') docsPool.push(...Object.values(docsById));

 for (const rec of docsPool) {
  if (!rec || typeof rec !== 'object') continue;
  const st = rec.state || rec.doc || rec;
  if (st?.objects && typeof st.objects === 'object' && st.kind === 'source') {
   sourceDocs.push({roomId: rec.id || rec.roomId || st.id || '', doc: st});
  } else if (st && typeof st === 'object' && !st.sheets) {
   legacyRecords.push(rec.state ? rec : {id: st.id || '', state: st});
  }
 }

 const calendarCache = collectCalendarCachesFromOpt(resolveMergedOpt(ctx, 'calendarCache') || resolveMergedOpt(ctx, 'calendarCaches'));
 if (!graph && !legacyRecords.length && !sourceDocs.length && !actions.length && !calendarCache) {
  return [];
 }

 return buildWorkspaceIndex({
  graph,
  legacyRecords,
  sourceDocs,
  actions,
  calendarCache,
  calendarOpts: resolveMergedOpt(ctx, 'calendarOpts'),
  partitionStore,
  viewerPrincipalId: viewerMeta.viewerId || '',
  directory: viewerMeta.directory || null,
  labelRegistry,
  audienceView: Boolean(viewerMeta.audienceView),
  now: resolveMergedOpt(ctx, 'now') ?? Date.now()
 }).items;
}

function buildEventsTable(evalRes) {
 const headers = ['Händelse', 'Datum', 'Typ', 'Unika deltagare', 'Totala deltaganden'];
 const tableRows = (evalRes.events || []).map(ev => [ev.title, ev.dateIso, ev.itemType, ev.uniqueParticipants, ev.totalParticipants]);
 const objects = (evalRes.events || []).map(ev => ({
  händelse: ev.title,
  datum: ev.dateIso,
  typ: ev.itemType,
  unika: ev.uniqueParticipants,
  totala: ev.totalParticipants
 }));
 return {__table: true, headers, rows: tableRows.length, cols: headers.length, tableRows, objects, matrix: tableRows, values: tableRows.flat()};
}

function buildParticipantsTable(evalRes) {
 const headers = ['Deltagare', 'E-post', 'Händelser', 'Deltaganden'];
 const tableRows = (evalRes.participantDetails || []).map(p => [p.name || p.principalId, p.email || '', p.eventCount, p.totalAttendances]);
 const objects = (evalRes.participantDetails || []).map(p => ({
  deltagare: p.name || p.principalId,
  epost: p.email || '',
  händelser: p.eventCount,
  deltaganden: p.totalAttendances
 }));
 return {__table: true, headers, rows: tableRows.length, cols: headers.length, tableRows, objects, matrix: tableRows, values: tableRows.flat()};
}

function readArgValue(arg) {
 return typeof arg === 'function' ? arg() : arg;
}

/**
 * Utvärderar `=LINS` / `=LENS`, `=HÄNDELSER` / `=EVENTS` och `=DELTAGARE` / `=PARTICIPANTS` / `=ATTENDEES`.
 * @param {string} rawName
 * @param {Array<unknown>} evalArgNodesOrArgs
 * @param {Record<string, unknown>} [ctx]
 */
export function evalGoalFormula(rawName, evalArgNodesOrArgs = [], ctx = {}) {
 const canon = normalizeGoalFormulaName(rawName);
 if (!canon) throw new ArkFormulaError('#NAME?');
 if (!Array.isArray(evalArgNodesOrArgs) || evalArgNodesOrArgs.length === 0) throw new ArkFormulaError('#VALUE!');

 const dslStr = safeStr(readArgValue(evalArgNodesOrArgs[0])).trim();
 if (!dslStr) throw new ArkFormulaError('#VALUE!');

 const viewerMeta = assertAuthorizedGoalViewer(ctx, dslStr);
 const items = collectWorkspaceItemsFromContext(ctx, viewerMeta);
 const pCtx = /** @type {Record<string, unknown> | null} */ (ctx?.principalCtx && typeof ctx.principalCtx === 'object' ? ctx.principalCtx : null);
 const goalCtx = {
  viewerPrincipalId: viewerMeta.viewerId,
  actor: viewerMeta.actor,
  directory: viewerMeta.directory,
  labelRegistry: resolveMergedOpt(ctx, 'labelRegistry') || pCtx?.labelRegistry || null,
  graph: resolveMergedOpt(ctx, 'graph') || null,
  audienceView: viewerMeta.audienceView,
  resolveAttendance: resolveMergedOpt(ctx, 'resolveAttendance'),
  attendanceStore: resolveMergedOpt(ctx, 'attendanceStore'),
  attendanceByEvent: resolveMergedOpt(ctx, 'attendanceByEvent'),
  entraPeople: resolveMergedOpt(ctx, 'entraPeople'),
  now: resolveMergedOpt(ctx, 'now') ?? Date.now()
 };

 const evalRes = evaluateGoal(dslStr, items, goalCtx);
 if (!evalRes.allowed || evalRes.blocked) throw new ArkFormulaError(GOAL_ACCESS_ERROR);

 const metricRaw = evalArgNodesOrArgs.length > 1 ? safeStr(readArgValue(evalArgNodesOrArgs[1])).trim() : '';
 const metric = foldKey(metricRaw);

 if (canon === 'LINS') {
  if (!metric) return evalRes.current;
  if (metric === 'antal' || metric === 'count' || metric === 'n') return evalRes.eventCount;
  if (metric === 'unika' || metric === 'unique') return evalRes.uniqueParticipants;
  if (metric === 'totala' || metric === 'total') return evalRes.totalParticipants;
  if (metric === 'mal' || metric === 'target') return evalRes.target;
  if (metric === 'kvar' || metric === 'remaining') return evalRes.remaining;
  if (metric === 'procent' || metric === 'pct' || metric === 'percent') return evalRes.pct;
  if (metric === 'status') return evalRes.statusLabel;
  if (metric === 'sammanfattning' || metric === 'summary') return evalRes.summaryText;
  if (metric === 'summa' || metric === 'sum' || metric === 'snitt' || metric === 'avg' || metric === 'p50' || metric === 'min' || metric === 'max') {
   return evalRes.dslResult?.aggregate?.value ?? evalRes.current;
  }
  if (metric === 'tabell' || metric === 'table') {
   return ctx.isGraphEval ? buildEventsTable(evalRes) : evalRes.summaryText;
  }
  throw new ArkFormulaError('#VALUE!');
 }

 if (canon === 'HÄNDELSER') {
  if (!metric || metric === 'antal' || metric === 'count' || metric === 'n') return evalRes.eventCount;
  if (metric === 'unika' || metric === 'unique') return evalRes.uniqueParticipants;
  if (metric === 'totala' || metric === 'total') return evalRes.totalParticipants;
  if (metric === 'mal' || metric === 'target') return evalRes.target;
  if (metric === 'procent' || metric === 'pct' || metric === 'percent') return evalRes.pct;
  if (metric === 'status') return evalRes.statusLabel;
  if (metric === 'sammanfattning' || metric === 'summary') return evalRes.summaryText;
  if (metric === 'senaste' || metric === 'latest') {
   const sorted = [...evalRes.events].sort((a, b) => safeStr(b.dateIso).localeCompare(safeStr(a.dateIso)));
   return sorted[0]?.title || '';
  }
  if (metric === 'lista' || metric === 'list' || metric === 'titlar' || metric === 'titles') {
   return evalRes.events.map(e => e.title).join(', ');
  }
  if (metric === 'tabell' || metric === 'table') {
   return ctx.isGraphEval ? buildEventsTable(evalRes) : evalRes.events.map(e => e.title).join(', ');
  }
  throw new ArkFormulaError('#VALUE!');
 }

 // DELTAGARE
 if (!metric || metric === 'unika' || metric === 'unique') return evalRes.uniqueParticipants;
 if (metric === 'totala' || metric === 'total' || metric === 'checkins' || metric === 'alla') return evalRes.totalParticipants;
 if (metric === 'lista' || metric === 'list' || metric === 'namn' || metric === 'names') {
  if (viewerMeta.audienceView) throw new ArkFormulaError(GOAL_ACCESS_ERROR);
  return evalRes.participantDetails.map(p => p.name || p.principalId).join(', ');
 }
 if (metric === 'tabell' || metric === 'table') {
  if (viewerMeta.audienceView) throw new ArkFormulaError(GOAL_ACCESS_ERROR);
  return ctx.isGraphEval ? buildParticipantsTable(evalRes) : evalRes.participantDetails.map(p => p.name || p.principalId).join(', ');
 }
 throw new ArkFormulaError('#VALUE!');
}
