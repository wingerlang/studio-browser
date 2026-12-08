// DSL- och målupplösning för Concept Graph & evaluateGraphExpression (T-1798).
// Bryggar `=LINS` / `=LENS`, `=HÄNDELSER` / `=EVENTS` och `=DELTAGARE` / `=PARTICIPANTS` / `=ATTENDEES`
// från `ark/goalFormulas.mjs` med Zero-Leak ReBAC (#ÅTKOMST!) och 0 cirkulära importer (< 500 rader).

import {ArkFormulaError} from '../ark/formulaRanges.mjs';
import {GOAL_ACCESS_ERROR, collectWorkspaceItemsFromContext, evalGoalFormula, isGoalFormulaName} from '../ark/goalFormulas.mjs';
import {evaluateGoal} from '../core/goals.mjs';
import {executeQueryDsl} from '../core/queryDsl.mjs';

export {GOAL_ACCESS_ERROR};

/** Returnerar `true` om funktionsnamnet tillhör workspace-/målformlerna. */
export function isWorkspaceGraphFormulaName(rawName) {
 return isGoalFormulaName(rawName);
}

/**
 * Utvärderar `LINS`/`LENS`, `HÄNDELSER`/`EVENTS` eller `DELTAGARE`/`PARTICIPANTS`/`ATTENDEES`
 * inifrån `evaluateGraphExpression` med Zero-Leak ReBAC (`#ÅTKOMST!`).
 * @param {string} fnName
 * @param {Array<unknown>} argSlices
 * @param {(idx: number) => unknown} evalArgVal
 * @param {Record<string, unknown>} ctx
 * @param {{ GraphBlockedError?: any, GraphRefError?: any, blockedLabel?: string }} [errorClasses]
 */
export function evalWorkspaceGraphFormula(fnName, argSlices = [], evalArgVal, ctx = {}, errorClasses = {}) {
 const thunks = (Array.isArray(argSlices) ? argSlices : []).map((_, idx) => () => evalArgVal(idx));
 const blockedLabel = errorClasses.blockedLabel || '🔒 Intern data';
 const GraphBlockedErr = errorClasses.GraphBlockedError;
 const GraphRefErr = errorClasses.GraphRefError;

 try {
  return evalGoalFormula(fnName, thunks, {...ctx, isGraphEval: true});
 } catch (err) {
  if (err instanceof ArkFormulaError) {
   if (err.code === GOAL_ACCESS_ERROR || err.code === '#AUTH!') {
    if (GraphBlockedErr) throw new GraphBlockedErr(blockedLabel, GOAL_ACCESS_ERROR);
    throw err;
   }
   if (GraphRefErr) throw new GraphRefErr(err.code);
  }
  throw err;
 }
}

function resolveGraphViewer(ctx = {}) {
 const pCtx = /** @type {Record<string, unknown> | null} */ (ctx?.principalCtx && typeof ctx.principalCtx === 'object' ? ctx.principalCtx : null);
 const actor = /** @type {Record<string, unknown> | null} */ (
  (ctx?.actor && typeof ctx.actor === 'object' ? ctx.actor : null) || (pCtx?.actor && typeof pCtx.actor === 'object' ? pCtx.actor : null)
 );
 const viewerId = String(ctx?.viewerPrincipalId || pCtx?.principalId || actor?.principalId || actor?.id || '').trim();
 const denied =
  (!actor && !viewerId) ||
  Boolean(actor && (actor.role === 'guest' || actor.isGuest === true || actor.via === 'name')) ||
  viewerId.startsWith('g:') ||
  viewerId.startsWith('guest:') ||
  viewerId === 'anonymous';
 return {actor, viewerId, denied};
}

/**
 * Löser upp en Concept-DSL-vy (`{{vy:...}}`) mot grafkontexten med Zero-Leak ReBAC.
 * @param {string} dslString
 * @param {Record<string, unknown>} [ctx]
 */
export function resolveWorkspaceDslForGraph(dslString, ctx = {}) {
 const {viewerId, denied} = resolveGraphViewer(ctx);
 if (denied) return {ok: false, blocked: true, error: GOAL_ACCESS_ERROR, count: 0, items: []};

 const items = collectWorkspaceItemsFromContext(ctx, {viewerId, directory: ctx.directory || null, audienceView: Boolean(ctx.audienceView)});
 const nowVal = typeof ctx.now === 'string' || typeof ctx.now === 'number' ? ctx.now : undefined;
 const res = executeQueryDsl(items, dslString, {
  viewerPrincipalId: viewerId,
  graph: ctx.graph || null,
  directory: ctx.directory || null,
  labelRegistry: ctx.labelRegistry || null,
  audienceView: Boolean(ctx.audienceView),
  now: nowVal
 });
 return {ok: true, blocked: false, error: null, count: res.count, totalCount: res.totalCount, items: res.items, goal: res.goal, view: res.view};
}

/**
 * Löser upp ett mål (`{{mål:...}}`) mot grafkontexten med Zero-Leak ReBAC.
 * @param {string | Record<string, unknown>} goalOrDsl
 * @param {Record<string, unknown>} [ctx]
 */
export function evaluateGoalForGraph(goalOrDsl, ctx = {}) {
 const {actor, viewerId, denied} = resolveGraphViewer(ctx);
 if (denied) return {ok: false, allowed: false, blocked: true, error: GOAL_ACCESS_ERROR, current: 0, target: 0};

 const items = collectWorkspaceItemsFromContext(ctx, {viewerId, directory: ctx.directory || null, audienceView: Boolean(ctx.audienceView)});
 return evaluateGoal(goalOrDsl, items, {...ctx, viewerPrincipalId: viewerId, actor});
}
