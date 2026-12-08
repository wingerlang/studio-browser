// Fasad för universella live inline-widgets i Concept-sviten (22 widgets, 4 CRDT-klasser, < 500 rader).
// Ren, deterministisk ESM utan externa beroenden eller .innerHTML-tilldelning.

import {
 applyClockWorkflowUpdate,
 applyTimerUpdate,
 computeCountdownDisplay,
 computeTimerStateDisplay,
 createWidgetId,
 parseCountdownToken,
 parseTimerToken
} from './liveWidgetClock.mjs';
import {
 applyInteractiveWidgetUpdate,
 computeDiceDisplay,
 computePollDisplay,
 parseDiceToken,
 parsePickToken,
 parsePollToken,
 parseStatusToken
} from './liveWidgetInteractive.mjs';
import {renderWorkflowWidgetPlainText, scanConceptTokens} from './liveWidgetRegistry.mjs';
import {applyWorkspaceWidgetUpdate, computeOnlineDisplay, computeProgressDisplay, parseQrToken} from './liveWidgetWorkspace.mjs';

export {
 applyClockWorkflowUpdate,
 applyTimerUpdate,
 computeCountdownDisplay,
 computePomodoroDisplay,
 computeStopwatchDisplay,
 computeTimerStateDisplay,
 createCountdownToken,
 createTimerToken,
 createWidgetId,
 extractSingleTimerToken,
 formatCountdownMs,
 msUntilNextOccurrence,
 parseCountdownSpec,
 parseCountdownToken,
 parsePomodoroToken,
 parseStopwatchToken,
 parseTimerEditSpec,
 parseTimerSpec,
 parseTimerToken,
 splitMustacheParams
} from './liveWidgetClock.mjs';
export {
 DEFAULT_POLL_OPTIONS,
 RAG_STATES,
 STATUS_STATES,
 applyInteractiveWidgetUpdate,
 computeCoinDisplay,
 computeCounterDisplay,
 computeDiceDisplay,
 computePollDisplay,
 computeRagDisplay,
 computeRatingDisplay,
 computeWheelDisplay,
 nextStatusState,
 parseCoinToken,
 parseCounterToken,
 parseDiceToken,
 parsePickToken,
 parsePollToken,
 parseRagToken,
 parseRatingToken,
 parseStatusToken,
 parseWheelToken,
 pickRandomParticipant,
 renderDiceFaceSvg,
 rollDiceValues
} from './liveWidgetInteractive.mjs';
export {
 LIVE_WIDGET_CATALOG,
 SLASH_WIDGET_CATEGORIES,
 WORKFLOW_CHIP_ICONS,
 WORKFLOW_SLASH_MODES,
 buildSlashWidgetCatalog,
 buildWorkflowHoverCardParts,
 buildWorkflowSlashSuggestions,
 classifyWorkflowWidgetChip,
 isRegisteredWidgetInner,
 parseLiveWidgetToken,
 renderWorkflowWidgetPlainText,
 scanBalancedMustacheSpans,
 scanConceptTokens
} from './liveWidgetRegistry.mjs';
export {
 DECISION_STATUSES,
 applyWorkspaceWidgetUpdate,
 computeApproveDisplay,
 computeCheckinDisplay,
 computeDecisionDisplay,
 computeGoalDisplay,
 computeOnlineDisplay,
 computeProgressDisplay,
 computeTodoDisplay,
 computeViewDisplay,
 createQrToken,
 extractSingleQrToken,
 parseApproveToken,
 parseCheckinToken,
 parseDecisionToken,
 parseGoalToken,
 parseQrToken,
 parseTodoToken,
 parseViewToken,
 renderQrWidgetSvg,
 sanitizeQrTarget
} from './liveWidgetWorkspace.mjs';

const SEEDED_KINDS = new Set(['dice', 'pick', 'coin', 'wheel']);
const INTERACTIVE_KINDS = new Set(['status', 'poll', 'pick', 'dice', 'counter', 'rating', 'coin', 'wheel', 'rag']);
const WORKSPACE_KINDS = new Set(['todo', 'decision', 'checkin', 'approve']);
const KIND_ALIASES = {
 attgöra: 'todo',
 attgora: 'todo',
 beslut: 'decision',
 'checka-in': 'checkin',
 checkain: 'checkin',
 räknare: 'counter',
 raknare: 'counter',
 betyg: 'rating',
 slantsingling: 'coin',
 hjul: 'wheel',
 trafikljus: 'rag',
 tidtagning: 'stopwatch',
 fokus: 'pomodoro',
 signera: 'approve',
 godkänn: 'approve',
 godkann: 'approve',
 mål: 'goal',
 mal: 'goal',
 vy: 'view',
 tärning: 'dice',
 tarning: 'dice'
};

/** Byter ut widget-ID:n på klonade/inklistrade `[[timer/status/poll/countdown/pick:...]]`-tokens. */
export function regenerateLiveWidgetIdsInText(rawText) {
 const str = String(rawText ?? '');
 if (!str || !str.includes('[[')) return str;
 const prefixByKind = {timer: 't', status: 'st', poll: 'pl', countdown: 'cd', pick: 'pk'};
 const idMap = new Map();
 return str.replace(/\[\[(timer|status|poll|countdown|pick):([^|\]]+)((?:\|[^\]]*)?)\]\]/gi, (_full, kindRaw, oldIdRaw, rest) => {
  const kind = String(kindRaw || '').toLowerCase();
  const mapKey = `${kind}:${String(oldIdRaw || '').trim()}`;
  let nextId = idMap.get(mapKey);
  if (!nextId) {
   nextId = createWidgetId(prefixByKind[kind] || 'w');
   idMap.set(mapKey, nextId);
  }
  return `[[${kind}:${nextId}${rest || ''}]]`;
 });
}

/** Avgör om en aktör får rösta i live-widgets utifrån dokumentets låsstatus och roll. */
export function canVoteInLiveWidgets(doc, actor, {allowVotes = true} = {}) {
 return Boolean(
  doc && !doc.locked && !doc.frozen && !doc.settings?.frozen && !doc.closedAt && !doc.context?.frozenAt && actor?.role !== 'viewer' && allowVotes !== false
 );
}

/** Bygger en kanonisk `widget.update`-operation utifrån en widget-handling och rumskontext. */
export function buildWidgetUpdateOp(act = {}, roomCtx = {}) {
 const a = /** @type {Record<string, any>} */ (act && typeof act === 'object' ? act : {});
 const ctx = /** @type {Record<string, any>} */ (roomCtx && typeof roomCtx === 'object' ? roomCtx : {});
 const id = a.widgetId || a.id;
 const extra = {};
 for (const k of [
  'optionIdx',
  'optionCount',
  'state',
  'level',
  'deltaMs',
  'durationMs',
  'spec',
  'label',
  'mode',
  'seed',
  'targetMs',
  'keepRunning',
  'autoStart',
  'count',
  'sides',
  'rolls',
  'now',
  'delta',
  'score',
  'value',
  'done',
  'status',
  'title',
  'options',
  'min',
  'max',
  'step',
  'initial',
  'method',
  'handle',
  'workMs',
  'breakMs'
 ]) {
  if (a[k] !== undefined) extra[k] = a[k];
 }
 const payloadObj = a.payload && typeof a.payload === 'object' ? a.payload : null;
 const normKind = KIND_ALIASES[String(a.kind || '').toLowerCase()] || String(a.kind || '').toLowerCase();
 if (
  SEEDED_KINDS.has(normKind) &&
  !Array.isArray(extra.rolls) &&
  !Array.isArray(payloadObj?.rolls) &&
  extra.seed === undefined &&
  payloadObj?.seed === undefined
 ) {
  extra.seed = createWidgetId(normKind === 'dice' ? 'roll' : normKind);
 }
 return {
  type: 'widget.update',
  id,
  widgetId: id,
  kind: a.kind,
  action: a.action,
  payload: a.payload,
  ...(a.pageId ? {pageId: a.pageId} : {}),
  ...extra,
  ...(payloadObj || {}),
  ...(normKind === 'pick' ? {candidates: a.mode === 'online' ? ctx.onlineParticipants || ctx.participants : ctx.participants} : {})
 };
}

/** Ren, additiv tillståndsreducerare för samtliga 22 live-widgets. */
export function applyLiveWidgetUpdate(prevMap, op, actor, at = Date.now(), {canEdit = false, allowGuestPoll = true, participants = []} = {}) {
 const prev = prevMap && typeof prevMap === 'object' && !Array.isArray(prevMap) ? prevMap : {};
 if (!op || typeof op !== 'object') return {ok: false, error: 'Ogiltig widget-operation.'};
 const id = String(op?.id || op?.widgetId || '').trim();
 if (!id) return {ok: false, error: 'Widget-id saknas.'};
 const p = op?.payload && typeof op.payload === 'object' && !Array.isArray(op.payload) ? {...op, ...op.payload} : op || {};
 const rawKind = String(p.kind || op.kind || '')
  .trim()
  .toLowerCase();
 const kind = KIND_ALIASES[rawKind] || rawKind;
 const action = String(p.action || op.action || '')
  .trim()
  .toLowerCase();
 const nowMs = Number.isFinite(Number(at)) ? Number(at) : Date.now();
 const trimmedActorName = actor?.name ? String(actor.name).trim() : '';
 const actorId = actor?.id || actor?.userId || actor?.cid || (trimmedActorName ? `name:${trimmedActorName}` : '');
 const updatedBy = String(actorId || 'anon').trim() || 'anon';

 const isParticipantAction =
  (kind === 'poll' && action === 'vote') ||
  (kind === 'dice' && action === 'roll') ||
  (kind === 'rating' && (!action || action === 'rate' || action === 'set' || action === 'toggle' || action === 'clear')) ||
  (kind === 'checkin' && (!action || action === 'checkin' || action === 'checkout' || action === 'toggle')) ||
  (kind === 'coin' && (!action || action === 'flip' || action === 'roll')) ||
  (kind === 'wheel' && (!action || action === 'spin' || action === 'roll'));

 if (isParticipantAction) {
  if (!canEdit && !allowGuestPoll) return {ok: false, error: 'Behörighet saknas.'};
 } else if (canEdit !== true) {
  return {ok: false, error: 'Behörighet saknas.'};
 }

 const cur = prev[id] && typeof prev[id] === 'object' ? prev[id] : {};
 let res;
 if (kind === 'timer') res = applyTimerUpdate(cur, id, p, action, nowMs, updatedBy);
 else if (kind === 'stopwatch' || kind === 'pomodoro') res = applyClockWorkflowUpdate(kind, cur, id, p, action, nowMs, updatedBy);
 else if (INTERACTIVE_KINDS.has(kind)) res = applyInteractiveWidgetUpdate(kind, cur, id, p, action, actorId, nowMs, updatedBy, participants);
 else if (WORKSPACE_KINDS.has(kind)) res = applyWorkspaceWidgetUpdate(kind, cur, id, p, action, actorId, trimmedActorName, nowMs, updatedBy);
 else return {ok: false, error: `Okänd widget-typ: ${kind}`};

 if (!res.ok) return res;
 return {ok: true, state: {...prev, [id]: res.widget}, widget: res.widget};
}

/** Läser ett widget-tillstånd från ett kontextobjekt (`widgets`, `liveWidgets` eller `doc.liveWidgets`). */
export function readWidgetFromCtx(ctx, id, nowMs = Date.now()) {
 if (!id) return null;
 if (typeof ctx?.getWidgetState === 'function') {
  const ws = ctx.getWidgetState(id, nowMs);
  if (ws) return ws;
 }
 const map = ctx?.widgets ?? ctx?.liveWidgets ?? ctx?.doc?.liveWidgets;
 return map && typeof map === 'object' ? map[id] || null : null;
}

/** Konverterar live-widgettokens i text till läsbar svensk klartext för rapporter (använder deterministisk skanner). */
export function renderLiveWidgetsToPlainText(rawText, ctx = {}) {
 const str = String(rawText ?? '');
 if (!str) return '';
 const nowMs = Number.isFinite(Number(ctx?.now)) ? Number(ctx.now) : Date.now();
 const getWidget = id => readWidgetFromCtx(ctx, id, nowMs);
 const getTimer = id => (typeof ctx?.getRoomTimer === 'function' ? ctx.getRoomTimer(id, nowMs) : null) || getWidget(id);
 const tokens = scanConceptTokens(str);
 if (!tokens.length) return str;
 let out = '';
 let last = 0;
 for (const tok of tokens) {
  if (tok.start > last) out += str.slice(last, tok.start);
  const full = tok.raw;
  const low = full.toLowerCase();
  let repl = full;
  if (low === '@timer') repl = `⏱ ${computeTimerStateDisplay(getTimer('room'), parseTimerToken(full, nowMs)?.specInfo, nowMs).text}`;
  else if (low === '@online') repl = computeOnlineDisplay(ctx).label;
  else if (low.startsWith('[[timer:')) {
   const parsed = parseTimerToken(full, nowMs);
   if (parsed) repl = `⏱ ${computeTimerStateDisplay(getTimer(parsed.id), parsed.specInfo, nowMs).text}`;
  } else if (low.startsWith('[[status:')) {
   const parsed = parseStatusToken(full);
   if (parsed) repl = getWidget(parsed.id)?.state || parsed.initialState;
  } else if (low.startsWith('[[poll:')) {
   const parsed = parsePollToken(full);
   if (parsed) {
    const disp = computePollDisplay(parsed, getWidget(parsed.id), ctx?.actorId || '');
    repl = disp.options.map((opt, idx) => `${opt} ${disp.counts[idx]}`).join(' · ');
   }
  } else if (low.startsWith('[[countdown:')) {
   const parsed = parseCountdownToken(full, nowMs);
   if (parsed) {
    const st = getWidget(parsed.id);
    repl = `⏳ ${computeCountdownDisplay(st && typeof st === 'object' ? {...parsed, ...st, label: st.label || parsed.label} : parsed, nowMs).text}`;
   }
  } else if (low.startsWith('[[pick:')) {
   const parsed = parsePickToken(full);
   if (parsed) {
    const w = getWidget(parsed.id)?.winner?.name || '';
    repl = w ? `🎲 ${w}` : parsed.label ? `🎲 ${parsed.label}` : '🎲 Slumpa';
   }
  } else if (low.startsWith('[[progress:')) repl = computeProgressDisplay(full, ctx).label;
  else if (low.startsWith('[[qr:')) {
   const parsed = parseQrToken(full);
   if (parsed) repl = `QR: ${parsed.label}`;
  } else if (low.startsWith('{{')) {
   const tmParsed = parseTimerToken(full, nowMs, {scopeId: ctx?.widgetScope || ''});
   if (tmParsed) {
    repl = `⏱ ${computeTimerStateDisplay(getTimer(tmParsed.id), tmParsed.specInfo, nowMs).text}`;
   } else {
    const cdParsed = parseCountdownToken(full, nowMs, {scopeId: ctx?.widgetScope || ''});
    if (cdParsed) {
     const st = getWidget(cdParsed.id);
     repl = `⏳ ${computeCountdownDisplay(st && typeof st === 'object' ? {...cdParsed, ...st, label: st.label || cdParsed.label} : cdParsed, nowMs).text}`;
    } else {
     const diceParsed = parseDiceToken(full, {scopeId: ctx?.widgetScope || ''});
     if (diceParsed) {
      const disp = computeDiceDisplay(diceParsed, getWidget(diceParsed.id));
      repl = disp.rolled ? `🎲 ${disp.display} (${diceParsed.spec})` : `🎲 ${disp.display}`;
     } else {
      const wfPlain = renderWorkflowWidgetPlainText(full, ctx);
      if (wfPlain !== null) repl = wfPlain;
     }
    }
   }
  }
  out += repl;
  last = tok.end;
 }
 if (last < str.length) out += str.slice(last);
 return out;
}
