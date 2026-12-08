// Concept Hub (T-1800): Vardagssvensk översikts- och filtermotor utan fackspråk (< 500 rader).
// 4 lugna flikar, 1:1 filterchips <-> Concept-DSL + <>-växel, max 3 Dag-1-startkort & Zero-Leak "Dela skärm tryggt".

import {bindToConcept, promoteToActive} from '../core/conceptLifecycle.mjs';
import {parseConceptDsl} from '../core/dslGrammar.mjs';
import {exportGoalProof} from '../core/goalProofExport.mjs';
import {openGoalInArk} from '../core/goals.mjs';
import {removePlainQueryChip, translatePlainSwedishQuery} from '../core/plainSwedishQuery.mjs';
import {executeQueryDsl, suggestDslCompletions} from '../core/queryDsl.mjs';
import {buildDailyDriverPortalStripModel, resolveEntityDirectAnswer} from './entityDailyDriver.mjs';
import {chipsToDsl, dslToChips} from '../core/savedLenses.mjs';
import {acceptSourceRuleSuggestion, revertSourceRuleOnObject} from '../source/signalRules.mjs';
import {
 buildConceptsAndGoalsSection,
 buildLooseAndSharedSection,
 buildSignalsSection,
 buildTodayCards,
 filterNonDemo,
 isDemoHubItem,
 isPrivateHubItem,
 makeHubCtx,
 resolveBaseAccessibleItems,
 sanitizeHubItemForAudience
} from './conceptHubSections.mjs';

export {isDemoHubItem, isPrivateHubItem, sanitizeHubItemForAudience};
export const DAY1_MAX_START_CARDS = 3;
const parseRows = (spec, fn) => Object.freeze(spec.split(';').map(r => Object.freeze(fn(r.split('|')))));

export const CONCEPT_HUB_TABS = parseRows(
 'today|Idag & Måsten|Idag|Dagens möten, deadlines och måsten;concepts|Koncept & Mål|Koncept & Mål|Gällande koncept, målbrickor och bevisrapporter;signals|Mejl & Historik|Mejl & Historik|Inkomna mejl, kalenderhistorik och förslag;loose|Delat & Lösa|Delat & Lösa|Delat material och lösa utkast att fästa',
 ([id, label, shortLabel, description]) => ({id, label, shortLabel, description})
);
export const SIGNAL_SCOPE_OPTIONS = parseRows('office|Kontoret;all|Allt;private|Privat', ([id, label]) => ({id, label}));
export const SIGNAL_STATUS_OPTIONS = parseRows('all|Alla;inbox|Inkorg;approved|Godkända;archived|Arkiverade', ([id, label]) => ({id, label}));
export const CONCEPT_HUB_QUICK_CHIPS = parseRows(
 'scope_office|Kontoret|@kontoret|scope|office;scope_shared|Delat|@delat|scope|shared;mine|Mina|@jag|mine|jag;status_active|Gällande|status:gällande|status|gällande;status_draft|Utkast|status:utkast|status|utkast;status_history|Historik|status:historik|status|historik;unbound|Löst utkast|löst:ja|unbound|ja;time_week|Denna vecka|vecka|time|vecka;time_year|I år|i-år|time|i-år;src_mail|Mejl|källa:mejl|source|mejl;src_cal|Kalender|källa:kalender|source|kalender',
 ([id, label, dslToken, kind, value]) => ({id, label, dslToken, kind, value})
);
export const AUDIENCE_VIEW_COPY = Object.freeze({
 buttonLabel: 'Dela skärm tryggt',
 activeLabel: 'Trygg skärmdelning aktiv — privat innehåll och känsliga celler dolda',
 inactiveHint: 'Sköldknapp som döljer allt märkt Privat och känsliga celler'
});

const isSameChip = (a, b) =>
 Boolean(a && b) &&
 ((a.raw && b.dslToken && a.raw.toLowerCase() === b.dslToken.toLowerCase()) ||
  (a.kind === b.kind && String(a.value ?? '').toLowerCase() === String(b.value ?? '').toLowerCase() && Boolean(a.negated) === Boolean(b.negated)));

/** Synkroniserar klickbara filterchips 1:1 från en Concept-DSL-sträng. */
export function syncHubChipsFromDsl(dsl = '') {
 return {dsl: String(dsl || '').trim(), ...dslToChips(dsl), ast: parseConceptDsl(dsl)};
}

/**
 * Växlar ett filterchip (eller DSL-token) 1:1 i en Concept-DSL-sträng och bevarar övriga chips, fritext och pipes.
 * @param {string} [currentDsl]
 * @param {string | { dslToken?: string, raw?: string }} [chipOrToken]
 */
export function toggleHubChipInDsl(currentDsl = '', chipOrToken = '') {
 const parsed = dslToChips(currentDsl);
 const targetRaw = typeof chipOrToken === 'string' ? chipOrToken.trim() : String(chipOrToken?.dslToken || chipOrToken?.raw || '').trim();
 const targetParsed = targetRaw ? dslToChips(targetRaw).chips[0] : null;
 if (!targetParsed) return parsed.normalizedDsl;
 const exists = parsed.chips.some(c => isSameChip(c, targetParsed) || (c.raw && c.raw.toLowerCase() === targetRaw.toLowerCase()));
 const nextChips = exists
  ? parsed.chips.filter(c => !isSameChip(c, targetParsed) && (!c.raw || c.raw.toLowerCase() !== targetRaw.toLowerCase()))
  : [...parsed.chips, targetParsed];
 return chipsToDsl(nextChips, {freeText: parsed.freeText, pipes: parsed.pipes});
}

function buildHubFilterChips(accessibleItems, currentDsl = '') {
 const activeChips = dslToChips(currentDsl).chips || [];
 const quick = CONCEPT_HUB_QUICK_CHIPS.map(qc => ({...qc, active: activeChips.some(c => isSameChip(c, qc))}));
 const seen = new Set(quick.map(q => q.dslToken.toLowerCase()));
 const extra = [];
 for (const it of accessibleItems) {
  for (const tag of Array.isArray(it.tags) ? it.tags : []) {
   const clean = String(tag || '').trim();
   if (!clean || clean === 'legacy') continue;
   const token = /\s/.test(clean) ? `#"${clean}"` : `#${clean}`;
   if (seen.has(token.toLowerCase())) continue;
   seen.add(token.toLowerCase());
   const spec = {id: `tag_${clean.toLowerCase()}`, label: `#${clean}`, dslToken: token, kind: 'tag', value: clean.toLowerCase()};
   extra.push({...spec, active: activeChips.some(c => isSameChip(c, spec))});
   if (extra.length >= 6) break;
  }
  if (extra.length >= 6) break;
 }
 for (const ac of activeChips) {
  const raw = String(ac.raw || '').trim();
  if (!raw || seen.has(raw.toLowerCase()) || [...quick, ...extra].some(x => isSameChip(ac, x))) continue;
  seen.add(raw.toLowerCase());
  extra.push({id: ac.id || `custom_${extra.length}`, label: ac.label || raw, dslToken: raw, kind: ac.kind, value: ac.value, active: true});
 }
 return [...quick, ...extra];
}

/**
 * Bygger komplett, Zero-Leak Concept Hub-vy-modell i vardagssvenska med 4 flikar,
 * 1:1 DSL-chips, <>-växel, max 3 Dag-1-startkort & "Dela skärm tryggt" (Audience View).
 * @param {Record<string, unknown>} [opts]
 */
export function buildConceptHubModel(opts = {}) {
 const ctx = makeHubCtx(opts);
 const activeTab = CONCEPT_HUB_TABS.some(t => t.id === opts.activeTab) ? String(opts.activeTab) : 'today';
 const query = String(opts.query ?? opts.dsl ?? '').trim();
 const advancedDslMode = Boolean(opts.advancedDslMode);
 const showAllCards = Boolean(opts.showAllCards);

 const accessibleItems = resolveBaseAccessibleItems(opts, ctx);
 const plainTranslation = translatePlainSwedishQuery(query, {now: ctx.now});
 const effectiveQuery = plainTranslation.usedPlainSwedish ? plainTranslation.dsl : query;
 const dslResult = executeQueryDsl(accessibleItems, query, ctx);
 const dslItems = dslResult.items.map(it => sanitizeHubItemForAudience(it, ctx.audienceView));

 const {cadence, cards: todayCards} = buildTodayCards(opts, dslItems, ctx);
 const conceptsSec = buildConceptsAndGoalsSection(opts, accessibleItems, dslItems, ctx);
 const signalsSec = buildSignalsSection(opts, dslItems, ctx);
 const looseCards = buildLooseAndSharedSection(opts, dslItems, ctx);
 const cardsByTab = {today: todayCards, concepts: conceptsSec.cards, signals: signalsSec.cards, loose: looseCards};
 const allActiveCards = cardsByTab[activeTab] || [];
 const visibleCards = showAllCards ? allActiveCards : allActiveCards.slice(0, DAY1_MAX_START_CARDS);

 return {
  activeTab,
  tabs: CONCEPT_HUB_TABS.map(t => ({...t, count: cardsByTab[t.id].length, active: t.id === activeTab})),
  dsl: effectiveQuery,
  rawQuery: query,
  plainTranslation,
  parsedDsl: syncHubChipsFromDsl(effectiveQuery),
  chips: buildHubFilterChips(accessibleItems, effectiveQuery),
  completions: advancedDslMode ? suggestDslCompletions(accessibleItems, '', {...ctx, limit: 12}) : [],
  advancedDslMode,
  audienceView: ctx.audienceView,
  audienceCopy: AUDIENCE_VIEW_COPY,
  showAllCards,
  day1Limit: DAY1_MAX_START_CARDS,
  startCards: visibleCards,
  visibleCards,
  allCardsCount: allActiveCards.length,
  hiddenCardCount: Math.max(0, allActiveCards.length - visibleCards.length),
  tabCounts: {today: todayCards.length, concepts: conceptsSec.cards.length, signals: signalsSec.cards.length, loose: looseCards.length},
  cadence,
  goals: conceptsSec.goalCards,
  concepts: conceptsSec.conceptCards,
  smartViews: conceptsSec.smartViews,
  signals: signalsSec,
  loose: looseCards,
  dslResult: {totalCount: dslResult.totalCount, count: dslResult.count, elapsedMs: dslResult.elapsedMs},
  entityPortals: opts.entityContext
   ? buildDailyDriverPortalStripModel({
      .../** @type {import('../core/entityLens.mjs').EntityLensContext} */ (opts.entityContext),
      audienceView: ctx.audienceView
     })
   : [],
  directAnswer:
   opts.entityContext && query
    ? resolveEntityDirectAnswer(query, {
       .../** @type {import('../core/entityLens.mjs').EntityLensContext} */ (opts.entityContext),
       audienceView: ctx.audienceView
      })
    : null,
  lastProofExport: opts.lastProofExport || null,
  lastArkExport: opts.lastArkExport || null
 };
}

/**
 * Skapar reaktiv headless + DOM-klar controller för Concept Hub (T-1800).
 * @param {Record<string, unknown>} [options]
 */
export function createConceptHubController(options = {}) {
 /** @type {Record<string, unknown>} */
 let state = {
  ...options,
  activeTab: options.activeTab || 'today',
  query: String(options.query ?? options.dsl ?? ''),
  audienceView: Boolean(options.audienceView),
  advancedDslMode: Boolean(options.advancedDslMode),
  showAllCards: Boolean(options.showAllCards),
  signalScope: options.signalScope || 'office',
  signalStatus: options.signalStatus || 'all',
  lastProofExport: null,
  lastArkExport: null
 };
 const subscribers = new Set();
 const getViewModel = () => buildConceptHubModel(state);
 const emit = () => {
  const vm = getViewModel();
  for (const fn of subscribers) fn(vm);
  return vm;
 };
 const mutateSourceObj = (objectId, fn) => {
  const nextDocs = (Array.isArray(state.sourceDocs) ? state.sourceDocs : []).map(entry => {
   const doc = entry && typeof entry === 'object' && 'doc' in entry ? entry.doc : entry;
   const objs = doc?.objects && typeof doc.objects === 'object' ? {...doc.objects} : null;
   const hitKey = objs
    ? Object.keys(objs).find(k => k === objectId || objs[k]?.id === objectId || `src:${entry?.roomId || doc.id || 'source'}:${k}` === objectId)
    : null;
   const updated = hitKey ? fn(objs[hitKey]) : null;
   if (!hitKey || !updated) return entry;
   objs[hitKey] = updated;
   return 'doc' in entry ? {...entry, doc: {...doc, objects: objs}} : {...doc, objects: objs};
  });
  state = {...state, sourceDocs: nextDocs};
 };
 const resolveGoalArg = goalId => filterNonDemo(state.goals).find(g => g.id === goalId) || getViewModel().goals.find(g => g.id === goalId)?.dsl || goalId;

 return {
  getViewModel,
  setTab: tabId => ((state = {...state, activeTab: tabId}), emit()),
  setQuery: q => ((state = {...state, query: String(q ?? '')}), emit()),
  setDsl: dsl => ((state = {...state, query: String(dsl ?? '')}), emit()),
  toggleChip: tok => ((state = {...state, query: toggleHubChipInDsl(getViewModel().dsl || String(state.query || ''), tok)}), emit()),
  removePlainChip: tokOrId => (
   (state = {
    ...state,
    query: removePlainQueryChip(String(state.query || ''), tokOrId, {
     now: typeof state.now === 'string' || typeof state.now === 'number' ? state.now : undefined
    })
   }),
   emit()
  ),
  toggleDslMode: force => ((state = {...state, advancedDslMode: typeof force === 'boolean' ? force : !state.advancedDslMode}), emit()),
  toggleAudienceView: force => ((state = {...state, audienceView: typeof force === 'boolean' ? force : !state.audienceView}), emit()),
  setSignalScope: scope => ((state = {...state, signalScope: state.audienceView && scope === 'private' ? 'office' : scope}), emit()),
  setSignalStatus: status => ((state = {...state, signalStatus: status}), emit()),
  setShowAllCards: showAll => ((state = {...state, showAllCards: Boolean(showAll)}), emit()),
  selectSmartView(lensId) {
   const lens = getViewModel().smartViews.find(l => l.id === lensId);
   if (lens) state = {...state, query: lens.dsl, activeTab: 'concepts'};
   return emit();
  },
  acceptRuleSuggestion(objectId, ruleId) {
   mutateSourceObj(objectId, obj => acceptSourceRuleSuggestion(obj, ruleId));
   /** @type {Function | undefined} */ (options.onAcceptRule)?.({objectId, ruleId});
   return emit();
  },
  revertRuleApplication(objectId, ruleId) {
   mutateSourceObj(objectId, obj => revertSourceRuleOnObject(obj, ruleId).obj);
   /** @type {Function | undefined} */ (options.onRevertRule)?.({objectId, ruleId});
   return emit();
  },
  bindLooseToConcept(itemId, conceptId, bindOpts = {}) {
   if (state.graph)
    bindToConcept(/** @type {Parameters<typeof bindToConcept>[0]} */ (state.graph), itemId, conceptId, {
     actorId: String(state.viewerPrincipalId || 'system'),
     ...bindOpts
    });
   if (Array.isArray(state.items)) state = {...state, items: state.items.map(it => (it.id === itemId ? {...it, unbound: false, conceptId} : it))};
   /** @type {Function | undefined} */ (options.onBindConcept)?.({itemId, conceptId});
   return emit();
  },
  promoteConcept(nodeId) {
   if (state.graph)
    promoteToActive(/** @type {Parameters<typeof promoteToActive>[0]} */ (state.graph), nodeId, {actorId: String(state.viewerPrincipalId || 'system')});
   if (Array.isArray(state.items))
    state = {...state, items: state.items.map(it => (it.id === nodeId ? {...it, lifecycleStatus: 'active', status: 'gällande'} : it))};
   return emit();
  },
  openGoalInArk(goalId) {
   const ctx = makeHubCtx(state);
   const res = openGoalInArk(resolveGoalArg(goalId), resolveBaseAccessibleItems(state, ctx), {
    viewerPrincipalId: ctx.viewerPrincipalId,
    audienceView: ctx.audienceView
   });
   state = {...state, lastArkExport: res};
   /** @type {Function | undefined} */ (options.onOpenInArk)?.(res);
   return emit();
  },
  exportGoalProofReport(goalId, mode = 'anonymized_aggregate') {
   /** @type {'internal_named' | 'anonymized_aggregate'} */
   const effectiveMode = state.audienceView || mode !== 'internal_named' ? 'anonymized_aggregate' : 'internal_named';
   const ctx = makeHubCtx(state);
   const res = exportGoalProof(resolveGoalArg(goalId), resolveBaseAccessibleItems(state, ctx), {
    mode: effectiveMode,
    actor: /** @type {Record<string, unknown> | undefined} */ (state.actor),
    ...ctx
   });
   state = {...state, lastProofExport: res};
   /** @type {Function | undefined} */ (options.onExportProof)?.(res);
   return emit();
  },
  update: patch => ((state = {...state, ...patch}), emit()),
  subscribe(fn) {
   subscribers.add(fn);
   return () => subscribers.delete(fn);
  }
 };
}
