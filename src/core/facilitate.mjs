// Deterministisk Facilitate- & Trigger-motor för hela Concept-sviten (T-1767):
// Tidsstyrda faser, visningsregler (locked, showVotes, showAuthors, showHidden, anonymous),
// strikt flank-triggning (false -> true), antiloop & capability-gating.

import {
 DEFAULT_DEDUPE_WINDOW_MS,
 DEFAULT_MAX_DEPTH,
 FACILITATE_CAPABILITIES,
 FACILITATE_RECIPES,
 evaluateFacilitateCondition,
 formatFacilitateRuleText,
 getFacilitateRecipe,
 getFacilitateRecipes,
 getRemainingTimerMs,
 hasFacilitateCapability,
 normalizeCapabilities,
 parseFacilitateActionsText,
 parseFacilitateConditionText,
 parseFacilitateRuleText,
 validateFacilitateAction
} from './facilitateRules.mjs';

export {
 DEFAULT_DEDUPE_WINDOW_MS,
 DEFAULT_MAX_DEPTH,
 FACILITATE_CAPABILITIES,
 FACILITATE_RECIPES,
 evaluateFacilitateCondition,
 formatFacilitateRuleText,
 getFacilitateRecipe,
 getFacilitateRecipes,
 getRemainingTimerMs,
 hasFacilitateCapability,
 normalizeCapabilities,
 parseFacilitateActionsText,
 parseFacilitateConditionText,
 parseFacilitateRuleText,
 validateFacilitateAction
};

/** @typedef {import('../types/core.d.mts').FacilitateAction} FacilitateAction */
/** @typedef {import('../types/core.d.mts').FacilitateCondition} FacilitateCondition */
/** @typedef {import('../types/core.d.mts').FacilitateState} FacilitateState */
/** @typedef {import('../types/core.d.mts').FacilitateVisibility} FacilitateVisibility */

const OPEN_VISIBILITY = Object.freeze({locked: false, showVotes: true, showAuthors: true, showHidden: true, anonymous: false});

function normalizePhase(raw, idx) {
 const durationMs =
  raw?.durationMs !== undefined
   ? Math.max(0, Number(raw.durationMs) || 0)
   : raw?.durationSec !== undefined
     ? Math.max(0, Number(raw.durationSec) * 1000 || 0)
     : 0;
 return {
  ...raw,
  id: String(raw?.id || `phase_${idx + 1}`),
  label: String(raw?.label || `Fas ${idx + 1}`),
  durationMs,
  lockEditing: Boolean(raw?.lockEditing),
  revealHidden: Boolean(raw?.revealHidden ?? raw?.showHidden),
  showVotes: raw?.showVotes !== undefined ? Boolean(raw.showVotes) : Boolean(raw?.revealHidden ?? raw?.showHidden),
  showAuthors: raw?.showAuthors !== undefined ? Boolean(raw.showAuthors) : !Boolean(raw?.anonymous ?? raw?.anonymousVotes),
  showHidden: Boolean(raw?.showHidden ?? raw?.revealHidden),
  anonymousVotes: Boolean(raw?.anonymousVotes ?? raw?.anonymous)
 };
}

function normalizeRule(raw, idx) {
 const parsedFromStr = typeof raw === 'string' ? parseFacilitateRuleText(raw, {id: `rule_${idx + 1}`}) : null;
 const src = parsedFromStr || (raw && typeof raw === 'object' ? raw : {});
 return {
  id: String(src.id || `rule_${idx + 1}`),
  label: src.label ? String(src.label) : undefined,
  enabled: src.enabled !== false,
  when: typeof src.when === 'string' ? parseFacilitateConditionText(src.when) : src.when || {kind: 'manual'},
  then: Array.isArray(src.then) ? src.then.map(a => ({...a})) : [],
  edgeTriggered: src.edgeTriggered !== false,
  dedupeWindowMs: Number.isFinite(Number(src.dedupeWindowMs)) ? Math.max(0, Number(src.dedupeWindowMs)) : DEFAULT_DEDUPE_WINDOW_MS,
  maxDepth: Number.isFinite(Number(src.maxDepth)) ? Math.max(1, Number(src.maxDepth)) : DEFAULT_MAX_DEPTH,
  lastTriggeredAt: src.lastTriggeredAt ?? null,
  lastMatched: Boolean(src.lastMatched)
 };
}

/**
 * Normaliserar ett Faciliteringstillstånd. Returnerar `null` när `raw` saknas (100 % additivt).
 * @param {FacilitateState | null | undefined} raw
 * @returns {FacilitateState | null}
 */
export function normalizeFacilitateState(raw) {
 if (!raw || typeof raw !== 'object') return null;
 const phases = Array.isArray(raw.phases) ? raw.phases.map(normalizePhase) : [];
 const rules = Array.isArray(raw.rules) ? raw.rules.map(normalizeRule) : [];
 const phaseIndex =
  phases.length > 0
   ? Math.max(
      0,
      Math.min(
       phases.length - 1,
       raw.activePhaseId
        ? Math.max(
           0,
           phases.findIndex(p => p.id === raw.activePhaseId)
          )
        : Number(raw.phaseIndex) || 0
      )
     )
   : 0;
 const activePhase = phases[phaseIndex] || null;
 const visObj = raw.visibility && typeof raw.visibility === 'object' ? raw.visibility : {};
 const locked = Boolean(raw.locked ?? visObj.locked ?? activePhase?.lockEditing ?? false);
 const showHidden = Boolean(raw.showHidden ?? raw.revealHidden ?? visObj.showHidden ?? activePhase?.revealHidden ?? false);
 const showVotes = raw.showVotes !== undefined ? Boolean(raw.showVotes) : visObj.showVotes !== undefined ? Boolean(visObj.showVotes) : showHidden;
 const anonymous = Boolean(raw.anonymous ?? raw.anonymousVotes ?? visObj.anonymous ?? activePhase?.anonymousVotes ?? false);
 const showAuthors = raw.showAuthors !== undefined ? Boolean(raw.showAuthors) : visObj.showAuthors !== undefined ? Boolean(visObj.showAuthors) : !anonymous;

 return {
  ...raw,
  enabled: raw.enabled !== false,
  recipeId: raw.recipeId ?? null,
  locked,
  revealHidden: showHidden,
  showHidden,
  showVotes,
  showAuthors,
  anonymous,
  anonymousVotes: anonymous,
  visibility: {locked, showVotes, showAuthors, showHidden, anonymous},
  activePhaseId: activePhase ? activePhase.id : (raw.activePhaseId ?? null),
  phaseIndex,
  phases,
  rules,
  timer: raw.timer ? {...raw.timer} : null,
  firedRuleIds: raw.firedRuleIds && typeof raw.firedRuleIds === 'object' ? {...raw.firedRuleIds} : {}
 };
}

/** Hämtar aktiv fas från ett `FacilitateState`. */
export function getFacilitatePhase(state) {
 const norm = normalizeFacilitateState(state);
 if (!norm || !norm.phases?.length) return null;
 return norm.phases[norm.phaseIndex ?? 0] || norm.phases[0] || null;
}

/**
 * Returnerar effektiva visningsregler (`locked`, `showVotes`, `showAuthors`, `showHidden`, `anonymous`).
 * @param {FacilitateState | null | undefined} state
 * @returns {Required<FacilitateVisibility>}
 */
export function getFacilitateVisibility(state) {
 if (!state || typeof state !== 'object' || state.enabled === false) return {...OPEN_VISIBILITY};
 const norm = normalizeFacilitateState(state);
 return {
  locked: Boolean(norm?.locked),
  showVotes: Boolean(norm?.showVotes),
  showAuthors: Boolean(norm?.showAuthors),
  showHidden: Boolean(norm?.showHidden ?? norm?.revealHidden),
  anonymous: Boolean(norm?.anonymous ?? norm?.anonymousVotes)
 };
}

/** Returnerar `true` endast om dokumentet har aktiv facilitering som låst redigering. */
export function isFacilitateEditingLocked(docOrState) {
 if (!docOrState || typeof docOrState !== 'object') return false;
 const fac = 'facilitate' in docOrState ? docOrState.facilitate : docOrState;
 return getFacilitateVisibility(/** @type {FacilitateState | null | undefined} */ (fac)).locked;
}

/** Startar eller startar om nedräkningstimern på ett `FacilitateState`. */
export function startFacilitateTimer(state, durationMs, {now = Date.now(), label = ''} = {}) {
 const base = normalizeFacilitateState(state) || createFacilitateState({enabled: true});
 const ms = Math.max(0, Number(durationMs ?? base.timer?.durationMs ?? 0) || 0);
 const ts = Number(now);
 return {
  ...base,
  enabled: true,
  timer: {
   startedAt: ts,
   endsAt: ts + ms,
   durationMs: ms,
   running: ms > 0,
   pausedRemainingMs: null,
   label: String(label || base.timer?.label || getFacilitatePhase(base)?.label || '')
  }
 };
}

/** Pausar pågående timer och sparar återstående tid. */
export function pauseFacilitateTimer(state, {now = Date.now()} = {}) {
 const base = normalizeFacilitateState(state);
 if (!base || !base.timer) return base;
 return {...base, timer: {...base.timer, running: false, pausedRemainingMs: getRemainingTimerMs(base, now) ?? 0, endsAt: null}};
}

/** Återställer timern till aktiv fas eller angiven varaktighet utan att starta den. */
export function resetFacilitateTimer(state, durationMs = undefined) {
 const base = normalizeFacilitateState(state);
 if (!base) return null;
 const ms = Math.max(0, Number(durationMs ?? base.timer?.durationMs ?? getFacilitatePhase(base)?.durationMs ?? 0) || 0);
 return {
  ...base,
  timer: {
   startedAt: null,
   endsAt: null,
   durationMs: ms,
   running: false,
   pausedRemainingMs: ms,
   label: getFacilitatePhase(base)?.label || base.timer?.label || ''
  }
 };
}

/** Uppdaterar visningsregler på ett `FacilitateState`. */
export function setFacilitateVisibility(state, patch = {}) {
 const base = normalizeFacilitateState(state) || createFacilitateState({enabled: true});
 const locked = patch.locked !== undefined ? Boolean(patch.locked) : Boolean(base.locked);
 const showHidden =
  patch.showHidden !== undefined ? Boolean(patch.showHidden) : patch.revealHidden !== undefined ? Boolean(patch.revealHidden) : Boolean(base.showHidden);
 const showVotes = patch.showVotes !== undefined ? Boolean(patch.showVotes) : Boolean(base.showVotes);
 const anonymous =
  patch.anonymous !== undefined ? Boolean(patch.anonymous) : patch.anonymousVotes !== undefined ? Boolean(patch.anonymousVotes) : Boolean(base.anonymous);
 const showAuthors =
  patch.showAuthors !== undefined
   ? Boolean(patch.showAuthors)
   : patch.anonymous !== undefined || patch.anonymousVotes !== undefined
     ? !anonymous
     : Boolean(base.showAuthors);

 return {
  ...base,
  locked,
  revealHidden: showHidden,
  showHidden,
  showVotes,
  showAuthors,
  anonymous,
  anonymousVotes: anonymous,
  visibility: {locked, showVotes, showAuthors, showHidden, anonymous}
 };
}

/** Byter aktiv fas (via id eller index) och applicerar fasens visningsregler och eventuella timer. */
export function setFacilitatePhase(state, phaseIdOrIndex, {now = Date.now(), startTimer = true} = {}) {
 const base = normalizeFacilitateState(state);
 if (!base || !base.phases?.length) return base;
 const idx =
  typeof phaseIdOrIndex === 'number'
   ? Math.max(0, Math.min(base.phases.length - 1, phaseIdOrIndex))
   : base.phases.findIndex(p => p.id === String(phaseIdOrIndex || '').trim());
 if (idx < 0) return base;
 const phase = base.phases[idx];
 const next = setFacilitateVisibility(
  {...base, activePhaseId: phase.id, phaseIndex: idx},
  {
   locked: Boolean(phase.lockEditing),
   revealHidden: Boolean(phase.revealHidden ?? phase.showHidden),
   showHidden: Boolean(phase.showHidden ?? phase.revealHidden),
   showVotes: phase.showVotes !== undefined ? Boolean(phase.showVotes) : Boolean(phase.revealHidden),
   showAuthors: phase.showAuthors !== undefined ? Boolean(phase.showAuthors) : !Boolean(phase.anonymousVotes ?? phase.anonymous),
   anonymous: Boolean(phase.anonymousVotes ?? phase.anonymous)
  }
 );
 const dur = Math.max(0, Number(phase.durationMs ?? 0) || 0);
 if (dur > 0 && startTimer) return startFacilitateTimer(next, dur, {now, label: phase.label});
 return {...next, timer: dur > 0 ? {startedAt: null, endsAt: null, durationMs: dur, running: false, pausedRemainingMs: dur, label: phase.label} : null};
}

/** Går till nästa (eller föregående) fas i `phases`. */
export function advanceFacilitatePhase(state, delta = 1, opts = {}) {
 const base = normalizeFacilitateState(state);
 if (!base || !base.phases?.length) return base;
 return setFacilitatePhase(base, Math.max(0, Math.min(base.phases.length - 1, (base.phaseIndex ?? 0) + delta)), opts);
}

/**
 * Skapar ett nytt `FacilitateState` utifrån recept eller anpassade faser/regler.
 * @param {Partial<FacilitateState> & { recipeId?: string, durationMs?: number, autoStart?: boolean, now?: number }} [spec]
 * @returns {FacilitateState}
 */
export function createFacilitateState(spec = {}) {
 const recipe = spec.recipeId ? getFacilitateRecipe(spec.recipeId) : null;
 const phases = Array.isArray(spec.phases) ? spec.phases : recipe ? structuredClone(recipe.phases) : [];
 const rules = Array.isArray(spec.rules) ? spec.rules : recipe ? structuredClone(recipe.rules) : [];
 if (spec.durationMs !== undefined && phases[0]) phases[0] = {...phases[0], durationMs: Math.max(0, Number(spec.durationMs) || 0)};
 const raw = normalizeFacilitateState({
  enabled: spec.enabled !== false,
  recipeId: recipe ? recipe.id : (spec.recipeId ?? null),
  activePhaseId: spec.activePhaseId ?? phases[0]?.id ?? null,
  phaseIndex: spec.phaseIndex ?? 0,
  phases,
  rules,
  locked: spec.locked,
  revealHidden: spec.revealHidden,
  showVotes: spec.showVotes,
  showAuthors: spec.showAuthors,
  showHidden: spec.showHidden,
  anonymous: spec.anonymous ?? spec.anonymousVotes,
  timer: spec.timer ?? null,
  firedRuleIds: spec.firedRuleIds ?? {}
 });
 if (!raw) throw new Error('Kunde inte skapa FacilitateState.');
 if (phases.length > 0 && spec.autoStart !== false && !spec.timer) {
  return setFacilitatePhase(raw, raw.phaseIndex ?? 0, {now: spec.now ?? Date.now(), startTimer: true});
 }
 if (spec.durationMs !== undefined && phases.length === 0 && spec.autoStart !== false) {
  return startFacilitateTimer(raw, spec.durationMs, {now: spec.now ?? Date.now()});
 }
 return raw;
}

/** Applicerar ett namngivet svenskt recept på befintligt eller nytt tillstånd. */
export function applyFacilitateRecipe(state, recipeId, {now = Date.now(), durationMs = undefined, autoStart = true} = {}) {
 const recipe = getFacilitateRecipe(recipeId);
 if (!recipe) return normalizeFacilitateState(state);
 const prevRules = Array.isArray(state?.rules) ? state.rules.filter(r => !String(r.id || '').startsWith('r_')) : [];
 return createFacilitateState({
  recipeId: recipe.id,
  phases: structuredClone(recipe.phases),
  rules: [...structuredClone(recipe.rules), ...prevRules],
  durationMs,
  autoStart,
  now
 });
}

/** Applicerar inbyggda state-åtgärder (fasbyte, låsning, avslöja, anonymitet) på `FacilitateState`. */
export function applyFacilitateStateActions(state, actions = [], {now = Date.now()} = {}) {
 let next = normalizeFacilitateState(state) || createFacilitateState({enabled: true});
 for (const act of actions) {
  if (!act) continue;
  if (act.kind === 'advanceStagePhase') {
   const target = act.targetId ?? act.value;
   next = target ? setFacilitatePhase(next, String(target), {now, startTimer: true}) : advanceFacilitatePhase(next, 1, {now, startTimer: true});
  } else if (act.kind === 'lockEditing') {
   next = setFacilitateVisibility(next, {locked: act.value !== undefined ? Boolean(act.value) : !next.locked});
  } else if (act.kind === 'revealHidden') {
   const show = act.value !== undefined ? Boolean(act.value) : true;
   next = setFacilitateVisibility(next, {showHidden: show, revealHidden: show, showVotes: show ? true : next.showVotes});
  } else if (act.kind === 'toggleAnonymousVotes') {
   const anon = act.value !== undefined ? Boolean(act.value) : !next.anonymous;
   next = setFacilitateVisibility(next, {anonymous: anon, showAuthors: !anon});
  }
 }
 return next;
}

/**
 * Kör reaktiva `när → gör`-regler med strikt flank-triggning (`false -> true`),
 * dedupliceringsfönster (`dedupeWindowMs`), `maxDepth` (default 4), cykelskydd och capability-gating.
 * @param {FacilitateState} state
 * @param {Record<string, unknown>} [context]
 * @param {{ now?: number, capabilities?: Parameters<typeof normalizeCapabilities>[0], maxDepth?: number, dedupeWindowMs?: number }} [options]
 */
export function evaluateFacilitateTriggers(state, context = {}, options = {}) {
 let nextState = normalizeFacilitateState(state);
 if (!nextState || nextState.enabled === false) {
  return {state: nextState, triggeredRules: [], actions: [], skippedActions: [], blockedRules: [], depthReached: 0};
 }
 const now = Number(options.now ?? context.now ?? Date.now());
 const caps = options.capabilities ?? context.capabilities ?? null;
 const globalMaxDepth = Math.max(1, Number(options.maxDepth ?? DEFAULT_MAX_DEPTH) || DEFAULT_MAX_DEPTH);
 const globalDedupeMs = Math.max(0, Number(options.dedupeWindowMs ?? DEFAULT_DEDUPE_WINDOW_MS) || DEFAULT_DEDUPE_WINDOW_MS);
 const currentMetrics = {.../** @type {Record<string, unknown>} */ (context.metrics || {})};
 const currentCells = {.../** @type {Record<string, unknown>} */ (context.cells || {})};
 const evalCtx = {...context, metrics: currentMetrics, cells: currentCells};
 const triggeredRules = /** @type {string[]} */ ([]);
 const actions = /** @type {Array<FacilitateAction & { ruleId: string }>} */ ([]);
 const skippedActions = /** @type {Array<{ ruleId: string, action: FacilitateAction, reason: string, capability: string }>} */ ([]);
 const blockedRules = /** @type {Array<{ ruleId: string, reason: string, depth: number }>} */ ([]);
 const visitedRuleIds = new Set();
 let depthReached = 0;

 for (let depth = 0; depth <= globalMaxDepth; depth += 1) {
  let firedInWave = false;
  const waveState = nextState;
  const waveCtx = {...evalCtx, metrics: {...currentMetrics}, cells: {...currentCells}};
  const waveActions = [];
  const nextRules = [];
  for (const rule of waveState.rules || []) {
   const updated = {...rule};
   if (!updated.enabled) {
    nextRules.push(updated);
    continue;
   }
   const prevMatched = Boolean(updated.lastMatched);
   const nextMatched = Boolean(evaluateFacilitateCondition(updated.when, waveCtx, waveState, now));
   updated.lastMatched = nextMatched;
   if (!(updated.edgeTriggered === false ? nextMatched : !prevMatched && nextMatched)) {
    nextRules.push(updated);
    continue;
   }
   if (depth >= Math.min(globalMaxDepth, Number(updated.maxDepth ?? globalMaxDepth) || globalMaxDepth)) {
    blockedRules.push({ruleId: updated.id, reason: 'max-depth', depth});
    nextRules.push(updated);
    continue;
   }
   if (visitedRuleIds.has(updated.id)) {
    blockedRules.push({ruleId: updated.id, reason: 'cycle-detected', depth});
    nextRules.push(updated);
    continue;
   }
   const dedupeMs = Number.isFinite(Number(updated.dedupeWindowMs)) ? Number(updated.dedupeWindowMs) : globalDedupeMs;
   if (updated.lastTriggeredAt !== null && updated.lastTriggeredAt !== undefined && now - Number(updated.lastTriggeredAt) < dedupeMs) {
    blockedRules.push({ruleId: updated.id, reason: 'dedupe-window', depth});
    nextRules.push(updated);
    continue;
   }
   visitedRuleIds.add(updated.id);
   updated.lastTriggeredAt = now;
   nextState.firedRuleIds = {...(nextState.firedRuleIds || {}), [updated.id]: now};
   triggeredRules.push(updated.id);
   firedInWave = true;
   depthReached = Math.max(depthReached, depth + 1);
   for (const act of updated.then || []) {
    const verdict = validateFacilitateAction(act, caps);
    if (!verdict.allowed) {
     skippedActions.push({ruleId: updated.id, action: act, reason: verdict.reason || 'unsupported-capability', capability: verdict.capability});
     continue;
    }
    actions.push({...act, ruleId: updated.id});
    waveActions.push(act);
    if (act.kind === 'setCell') {
     if (act.cellKey) currentCells[act.cellKey] = act.value;
     if (act.targetId) currentMetrics[act.targetId] = act.value;
    }
   }
   nextRules.push(updated);
  }
  nextState = applyFacilitateStateActions({...nextState, rules: nextRules}, waveActions, {now});
  if (!firedInWave) break;
 }
 return {state: nextState, triggeredRules, actions, skippedActions, blockedRules, depthReached};
}

/** Bekväm hjälpare för en tick-cykel som uppdaterar regler vid `now` och flaggar om något ändrats. */
export function tickFacilitateState(state, context = {}, options = {}) {
 const prevSig = JSON.stringify(state ?? null);
 const res = evaluateFacilitateTriggers(state, context, options);
 return {...res, changed: res.triggeredRules.length > 0 || JSON.stringify(res.state ?? null) !== prevSig};
}
