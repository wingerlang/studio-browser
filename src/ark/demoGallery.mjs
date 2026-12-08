// Concept Showcase Demo-galleri (T-1777 / T-1802 / T-1819):
// Strikt isolerat register, URL-parser (?demo=<id>), /demo-autocomplete samt sandlådekörare för 9 offline-demos.
// Ren ESM utan DOM-beroenden eller cirkulära importer till protocol/graph.mjs (< 500 rader).

import {evaluateFacilitateCondition, normalizeFacilitateState} from '../core/facilitate.mjs';
import {projectBoardToArk} from '../core/liveProjection.mjs';
import {applyMindmapAndArkSync} from '../core/mindmapArkBridge.mjs';
import {applyDeckOp} from '../deck/model.mjs';
import {applyMessagesOp} from '../messages/model.mjs';
import {projectMessagesState} from '../messages/record.mjs';
import {applyMindmapOp} from '../mindmap/model.mjs';
import {applyNotesOp} from '../notes/model.mjs';
import {applyPulseOp} from '../pulse/model.mjs';
import {buildMobileMorphModel} from '../suite/liveStage.mjs';
import {applyOp as applyBoardOp} from '../whiteboard/model.mjs';
import {buildCircuitLayout} from './circuitLayout.mjs';
import {buildLockProfitCircuitDemo, buildMultiverseMonteCarloDemo, buildTimerImpulseFactoryDemo} from './demoBundles.mjs';
import {buildMessagesShowcaseDemo} from './demoBundlesMessages.mjs';
import {buildBoardArkSprintDemo, buildMindmapCalendarProseDemo, buildPulseArkDeckStageDemo} from './demoBundlesSuite.mjs';
import {applyWorkspaceDemoOp, buildConsidFriskvardDemo, buildPostFileVardagDemo, getWorkspaceDemoEvalOptions} from './demoBundlesWorkspace.mjs';
import {applyArkOp} from './model.mjs';
import {evaluateMultiverseWorkbook} from './multiverse.mjs';
import {evaluateWorkbookWithMonteCarlo} from './probabilistic.mjs';
import {reconcileLockedTargets} from './reverseSolve.mjs';

/** @typedef {import('../types/suite.d.mts').DemoBundleSpec} DemoBundleSpec */

export const DEMO_BANNER_COPY = Object.freeze({
 text: 'Demo-läge — ändringar sparas inte i dina dokument',
 resetLabel: 'Återställ',
 closeLabel: 'Stäng demo'
});

const DEMO_BUILDERS = Object.freeze([
 buildTimerImpulseFactoryDemo,
 buildLockProfitCircuitDemo,
 buildMultiverseMonteCarloDemo,
 buildBoardArkSprintDemo,
 buildPulseArkDeckStageDemo,
 buildMindmapCalendarProseDemo,
 buildConsidFriskvardDemo,
 buildPostFileVardagDemo,
 buildMessagesShowcaseDemo
]);

const DEMO_ADMIN = Object.freeze({id: 'demo:facilitator', name: 'Facilitator (Demo)', role: 'admin'});

function foldSv(s) {
 return String(s || '')
  .trim()
  .toLowerCase()
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '');
}

/** Returnerar läsbara metadata för alla 9 inbyggda offline-demos. */
export function listDemoBundles() {
 return DEMO_BUILDERS.map(build => {
  const b = build();
  return {
   id: b.id,
   title: b.title,
   subtitle: b.subtitle || '',
   description: b.description,
   category: b.category || 'Demo',
   icon: b.icon || '✨',
   primaryTool: b.primaryTool,
   tools: [...b.tools],
   tags: [...(b.tags || [])],
   stepCount: Array.isArray(b.steps) ? b.steps.length : 0
  };
 });
}

/**
 * Hämtar en djupklonad, isolerad DemoBundleSpec via id (eller alias/prefix).
 * Returnerar `null` om inget demopaket matchar.
 * @param {string} rawId
 * @returns {DemoBundleSpec | null}
 */
export function getDemoBundle(rawId) {
 const needle = foldSv(rawId);
 if (!needle) return null;
 for (const build of DEMO_BUILDERS) {
  const spec = build();
  if (foldSv(spec.id) === needle) return spec;
 }
 for (const build of DEMO_BUILDERS) {
  const spec = build();
  if (foldSv(spec.id).startsWith(needle) || foldSv(spec.title).includes(needle)) return spec;
 }
 return null;
}

/** Alltid en färsk klonad lista av alla 9 DemoBundleSpec-objekt. @returns {DemoBundleSpec[]} */
export function getAllDemoBundles() {
 return DEMO_BUILDERS.map(build => build());
}

/**
 * Tolkar `?demo=<id>` ur en URL eller query-sträng och returnerar matchande demo-id eller `null`.
 * @param {string} searchOrUrl
 */
export function parseDemoQueryParam(searchOrUrl = '') {
 const raw = String(searchOrUrl || '').trim();
 if (!raw) return null;
 try {
  const queryStr = raw.includes('?') ? raw.slice(raw.indexOf('?')) : raw.startsWith('demo=') ? `?${raw}` : raw;
  const params = new URLSearchParams(queryStr);
  const demoVal = params.get('demo');
  if (!demoVal) return null;
  const matched = getDemoBundle(demoVal);
  return matched ? matched.id : null;
 } catch {
  return null;
 }
}

/**
 * Bygger autocomplete-förslag för `/demo <id>` i Ark slash-kommandon.
 */
export function matchDemoSlashArgs(argRaw, raw, rawOffset) {
 const partial = String(argRaw || '').trimStart();
 const q = foldSv(partial);
 const items = listDemoBundles()
  .filter(d => !q || foldSv(d.id).includes(q) || foldSv(d.title).includes(q) || d.tags.some(t => foldSv(t).includes(q)))
  .map(d => ({
   id: `demo-${d.id}`,
   name: d.id,
   insertText: d.id,
   syntax: `/demo ${d.id}`,
   category: d.category,
   desc: `${d.icon} ${d.title} — ${d.subtitle}`
  }));
 return {
  mode: 'slash-arg',
  commandId: 'demo',
  arg: String(argRaw || '').trim(),
  header: 'Concept Showcase · Välj offline-demo',
  canExecute: true,
  replaceStart: rawOffset + (String(argRaw || '').length - partial.length),
  replaceEnd: raw.length,
  items
 };
}

function buildDocsListFromBundleDocs(docs) {
 const list = [];
 for (const key of ['ark', 'whiteboard', 'pulse', 'deck', 'mindmap', 'notes', 'messages', 'source']) {
  const doc = docs?.[key];
  if (doc && typeof doc === 'object' && doc.id) {
   list.push({id: String(doc.id), access: {mode: 'public'}, state: doc});
  }
 }
 return list;
}

function syncDemoProjections(session, changedTool, op) {
 const docs = session.docs;
 if (changedTool === 'whiteboard' && docs.whiteboard && docs.ark && session.projections?.length) {
  const binding = session.projections.find(b => b.sourceTool === 'whiteboard' && b.targetTool === 'ark');
  if (binding) {
   const res = projectBoardToArk(docs.whiteboard, docs.ark, binding, {
    seenOpIds: session.seenOpIds,
    sourceOp: op,
    sourceOpId: `demo_b2a_${session.revision}`
   });
   if (res.ok && !res.skipped) {
    docs.ark = res.arkDoc;
    session.projections = session.projections.map(b => (b.id === binding.id ? res.binding : b));
   }
  }
 }
 if (changedTool === 'mindmap' && docs.mindmap && docs.ark && session.projections?.length) {
  const binding = session.projections.find(b => b.sourceTool === 'mindmap' && b.targetTool === 'ark');
  if (binding) {
   const res = applyMindmapAndArkSync({
    direction: 'mindmap-to-ark',
    mindmapDoc: docs.mindmap,
    arkDoc: docs.ark,
    binding,
    seenOpIds: session.seenOpIds,
    op: {...(op || {}), sourceOpId: `demo_mm2a_${session.revision}`}
   });
   if (res.ok && !res.skipped) {
    docs.mindmap = res.mindmapDoc;
    docs.ark = res.arkDoc;
    session.projections = session.projections.map(b => (b.id === binding.id ? res.binding : b));
   }
  }
 }
}

/**
 * Skapar en isolerad sandlådesession för ett utvalt demo-paket (aldrig persistens till användardokument).
 * @param {string} id
 */
export function createDemoSandboxSession(id) {
 const bundle = getDemoBundle(id);
 if (!bundle) return null;
 return {
  id: bundle.id,
  isDemo: true,
  persistent: false,
  bundle,
  docs: bundle.docs,
  projections: Array.isArray(bundle.projections) ? structuredClone(bundle.projections) : [],
  facilitate: bundle.facilitate
   ? normalizeFacilitateState(bundle.facilitate)
   : bundle.docs?.ark?.facilitate
     ? normalizeFacilitateState(bundle.docs.ark.facilitate)
     : null,
  seenOpIds: new Set(),
  appliedSteps: [],
  audienceView: false,
  revision: 0
 };
}

/** Återställer sandlådesessionen deterministiskt till utgångsläget. */
export function resetDemoSandbox(session) {
 if (!session?.id) return null;
 const fresh = createDemoSandboxSession(session.id);
 if (!fresh) return null;
 session.bundle = fresh.bundle;
 session.docs = fresh.docs;
 session.projections = fresh.projections;
 session.facilitate = fresh.facilitate;
 session.seenOpIds = new Set();
 session.appliedSteps = [];
 session.audienceView = false;
 session.revision = 0;
 return session;
}

/**
 * Utför en op isolerat inuti sandlådan utan att röra några riktiga dokument eller localStorage.
 */
export function applyDemoSandboxOp(session, tool, op, actor = DEMO_ADMIN) {
 if (!session?.docs || !op) return {ok: false, error: 'Ogiltig sandlådesession.'};
 const targetTool = tool || session.bundle?.primaryTool || 'ark';
 const docs = session.docs;
 session.revision += 1;
 if (String(op.type || '').startsWith('demo:ws:')) return applyWorkspaceDemoOp(session, targetTool, op, actor);

 if (targetTool === 'ark' && docs.ark) {
  if (op.type === 'demo:evaluateFacilitateTimerZero') {
   const timerState = docs.ark.liveWidgets?.t_demo_round || null;
   const fac = normalizeFacilitateState(session.facilitate || docs.ark.facilitate);
   const rule = fac?.rules?.[0];
   const facState = fac
    ? {
       ...fac,
       timer: {
        ...(fac.timer || {}),
        durationMs: Number(fac.timer?.durationMs || timerState?.durationMs || 300_000),
        pausedRemainingMs: timerState?.remainingMs ?? 0
       }
      }
    : null;
   const matched = rule ? evaluateFacilitateCondition(rule.when, {timerRemainingMs: timerState?.remainingMs ?? 0}, facState) : true;
   if (matched && fac) {
    const nextFac = normalizeFacilitateState({
     ...fac,
     activePhaseId: 'reveal',
     phaseIndex: 1,
     locked: true,
     revealHidden: true,
     showHidden: true,
     showVotes: true
    });
    session.facilitate = nextFac;
    docs.ark = {...docs.ark, facilitate: nextFac};
   }
   return {ok: true, tool: 'ark', matched};
  }
  const prev = docs.ark;
  let next = applyArkOp(prev, op, actor);
  if (op.type === 'widget.update' && op.id === 't_demo_round' && session.facilitate && Number(op.durationMs) === 0) {
   session.facilitate = normalizeFacilitateState({
    ...session.facilitate,
    timer: {...(session.facilitate.timer || {}), durationMs: 300_000, pausedRemainingMs: 0, running: false}
   });
  }
  const sid = op.sheetId || next.activeSheetId || 'sheet_1';
  if (next.sheets?.[sid]?.lockedTargets && Object.keys(next.sheets[sid].lockedTargets).length > 0 && op.type !== 'target:lock') {
   const recRes = reconcileLockedTargets(next, sid, {actor});
   if (recRes?.ok && recRes.doc) next = recRes.doc;
  }
  docs.ark = next;
  return {ok: next !== prev || op.type === 'widget.update', tool: 'ark'};
 }

 if (targetTool === 'whiteboard' && docs.whiteboard) {
  const res = applyBoardOp(docs.whiteboard, op, actor);
  if (!res.ok) return {ok: false, error: res.error || 'Board-op nekad'};
  docs.whiteboard = res.state;
  syncDemoProjections(session, 'whiteboard', op);
  return {ok: true, tool: 'whiteboard'};
 }

 if (targetTool === 'mindmap' && docs.mindmap) {
  const res = applyMindmapOp(docs.mindmap, op, actor);
  if (!res.ok) return {ok: false, error: res.error || 'Mindmap-op nekad'};
  docs.mindmap = res.state;
  syncDemoProjections(session, 'mindmap', op);
  return {ok: true, tool: 'mindmap'};
 }

 if (targetTool === 'pulse' && docs.pulse) {
  const res = applyPulseOp(docs.pulse, op, actor);
  if (!res.ok) return {ok: false, error: res.error || 'Pulse-op nekad'};
  docs.pulse = res.state;
  return {ok: true, tool: 'pulse'};
 }

 if (targetTool === 'notes' && docs.notes) {
  const prevNotes = docs.notes;
  const nextNotes = applyNotesOp(prevNotes, op, actor);
  if (nextNotes === prevNotes) return {ok: false, error: 'Notes-op nekad'};
  docs.notes = nextNotes;
  return {ok: true, tool: 'notes'};
 }

 if (targetTool === 'deck') {
  if (op.type === 'demo:stagePhase' && docs.liveStage) {
   const phases = docs.liveStage.facilitate?.phases || [];
   const idx = Math.max(
    0,
    phases.findIndex(p => p.id === op.phaseId)
   );
   const phase = phases[idx] || phases[0];
   if (phase) {
    docs.liveStage = {
     ...docs.liveStage,
     mobileView: phase.mobileView || docs.liveStage.mobileView,
     active: {...docs.liveStage.active, interactionMode: phase.interactionMode},
     facilitate: {
      ...docs.liveStage.facilitate,
      activePhaseId: phase.id,
      phaseIndex: idx,
      locked: Boolean(phase.lockEditing),
      showVotes: Boolean(phase.showVotes)
     }
    };
   }
   return {ok: true, tool: 'deck'};
  }
  if (docs.deck) {
   const res = applyDeckOp(docs.deck, op, actor);
   if (!res.ok) return {ok: false, error: res.error || 'Deck-op nekad'};
   docs.deck = res.state;
   return {ok: true, tool: 'deck'};
  }
 }

 if (targetTool === 'messages' && docs.messages) {
  if (op.type === 'audience:set') {
   session.audienceView = Boolean(op.enabled);
   return {ok: true, tool: 'messages', audienceView: session.audienceView};
  }
  const res = applyMessagesOp(docs.messages, op, actor);
  if (!res.ok) return {ok: false, error: res.error || 'Messages-op nekad'};
  docs.messages = res.state;
  return {ok: true, tool: 'messages'};
 }

 return {ok: false, error: `Verktyget ${targetTool} saknas i detta demo.`};
}

/** Kör ett av paketets guidade steg deterministiskt i sandlådan. */
export function stepDemoSandbox(session, stepIndexOrId = 0) {
 const steps = session?.bundle?.steps || [];
 const step = typeof stepIndexOrId === 'number' ? steps[stepIndexOrId] : steps.find(s => s.id === stepIndexOrId);
 if (!step || !step.op) return {ok: false, error: 'Steget finns inte.'};
 const res = applyDemoSandboxOp(session, step.tool || session.bundle.primaryTool, step.op, DEMO_ADMIN);
 if (res.ok) session.appliedSteps.push(step.id || step.title);
 return {...res, step};
}

/**
 * Bygger utvärderingsalternativ (docsList, entraDoc, calendarCaches, actor, now) för en aktiv demosession.
 */
export function getDemoEvalOptions(session, opts = {}) {
 if (!session?.docs) return {};
 const docs = session.docs;
 const evalCtx = docs.evalContext || {};
 const docsList = buildDocsListFromBundleDocs(docs);
 return {
  docsList,
  resolveExternalRef: rawRef => {
   const str = String(rawRef || '').trim();
   const m = str.match(/^(Notes|Pulse|Board|Whiteboard)@([^@!]+)(?:[@!](.+))?$/i);
   if (m) {
    const kindPrefix = m[1].toLowerCase();
    const targetName = m[2].trim().toLowerCase();
    if (kindPrefix === 'notes' && docs.notes && (String(docs.notes.id).toLowerCase() === targetName || String(docs.notes.title).toLowerCase() === targetName)) {
     return {ok: true, __notes: true, docId: docs.notes.id, doc: docs.notes, access: {mode: 'public'}, pageName: (m[3] || '').trim()};
    }
    if (kindPrefix === 'pulse' && docs.pulse && (String(docs.pulse.id).toLowerCase() === targetName || String(docs.pulse.title).toLowerCase() === targetName)) {
     return {ok: true, __suiteDoc: true, kind: 'pulse', docId: docs.pulse.id, doc: docs.pulse, access: {mode: 'public'}};
    }
    if (
     (kindPrefix === 'board' || kindPrefix === 'whiteboard') &&
     docs.whiteboard &&
     (String(docs.whiteboard.id).toLowerCase() === targetName || String(docs.whiteboard.title).toLowerCase() === targetName)
    ) {
     return {ok: true, __suiteDoc: true, kind: 'board', docId: docs.whiteboard.id, doc: docs.whiteboard, access: {mode: 'public'}};
    }
   }
   return {ok: false, error: '#REF!'};
  },
  entraDoc: docs.entra || null,
  calendarCaches: docs.calendarCaches || null,
  now: opts.now instanceof Date ? opts.now : new Date(opts.now || evalCtx.now || '2026-12-09T10:00:00Z'),
  actor: opts.actor || evalCtx.actor || DEMO_ADMIN,
  viewerPrincipalId: opts.viewerPrincipalId || evalCtx.viewerPrincipalId || DEMO_ADMIN.id,
  isSharedOfficeCalendar: Boolean(evalCtx.isSharedOfficeCalendar),
  sharedAllowedPrincipalIds: evalCtx.sharedAllowedPrincipalIds || [],
  iterations: opts.iterations || 200,
  ...getWorkspaceDemoEvalOptions(docs, evalCtx, opts)
 };
}

/**
 * Evaluerar hela sandlådesessionen (Ark-blad, tvärsvitsformler, Monte Carlo, Multiversum, Kretskort & Live Stage)
 * och returnerar fullständig rapport med antal formelfel.
 */
export function evaluateDemoSandbox(session, opts = {}) {
 if (!session?.docs) return {ok: false, errorCount: 1, errors: [{message: 'Ingen sandlåda'}]};
 const docs = session.docs;
 const ark = docs.ark;
 const evalOpts = getDemoEvalOptions(session, opts);

 const evalWorkbook = ark ? evaluateWorkbookWithMonteCarlo(ark, evalOpts) : {sheets: {}, mc: {hasProbabilistic: false}};
 const multiverse = ark ? evaluateMultiverseWorkbook(ark, evalOpts) : {hasMultiverse: false};
 const sid = ark?.activeSheetId || ark?.sheetOrder?.[0] || 'sheet_1';
 const circuitLayout = ark
  ? buildCircuitLayout(ark, sid, {
     evalCells: evalWorkbook.sheets?.[sid]?.cells || {},
     mcByFullId: evalWorkbook.mc?.byFullId || null
    })
  : null;
 const mobileMorph = docs.liveStage ? buildMobileMorphModel(docs.liveStage, {facilitate: docs.liveStage.facilitate}) : null;
 const messagesView = docs.messages ? projectMessagesState(docs.messages, evalOpts.actor, {audienceView: Boolean(session.audienceView)}) : null;

 const errors = [];
 for (const [sheetId, sheetRes] of Object.entries(evalWorkbook.sheets || {})) {
  for (const [key, cell] of Object.entries(sheetRes?.cells || {})) {
   if (cell?.error) errors.push({sheetId, key, error: cell.error, raw: cell.raw || ''});
  }
 }

 return {
  ok: errors.length === 0,
  errorCount: errors.length,
  errors,
  evalWorkbook,
  mc: evalWorkbook.mc,
  multiverse,
  circuitLayout,
  mobileMorph,
  messagesView,
  banner: DEMO_BANNER_COPY
 };
}
