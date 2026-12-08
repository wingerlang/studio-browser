// Deterministiska smart-objekt-utvärderare i Concept | Ark för de 12 nya arbetsflödeswidgetarna.
// Ren ESM utan beroenden till protocol/graph.mjs eller DOM (< 500 rader, 0 .innerHTML).

import {
 computeApproveDisplay,
 computeCheckinDisplay,
 computeCoinDisplay,
 computeCounterDisplay,
 computeDecisionDisplay,
 computeGoalDisplay,
 computePomodoroDisplay,
 computeRagDisplay,
 computeRatingDisplay,
 computeStopwatchDisplay,
 computeTodoDisplay,
 computeViewDisplay,
 computeWheelDisplay,
 parseApproveToken,
 parseCheckinToken,
 parseCoinToken,
 parseCounterToken,
 parseDecisionToken,
 parseGoalToken,
 parsePomodoroToken,
 parseRagToken,
 parseRatingToken,
 parseStopwatchToken,
 parseTodoToken,
 parseViewToken,
 parseWheelToken
} from '../suite/liveWidgets.mjs';

function scopeOf(sheetId, cellKey) {
 return sheetId && cellKey ? `${sheetId}:${cellKey}` : '';
}

function resolveWorkflowParsed(trimmed, {sheetId = '', cellKey = ''} = {}) {
 const scopeId = scopeOf(sheetId, cellKey);
 return (
  parseTodoToken(trimmed, {scopeId}) ||
  parseDecisionToken(trimmed, {scopeId}) ||
  parseCheckinToken(trimmed, {scopeId}) ||
  parseGoalToken(trimmed, {scopeId}) ||
  parseViewToken(trimmed, {scopeId}) ||
  parseCounterToken(trimmed, {scopeId}) ||
  parseRatingToken(trimmed, {scopeId}) ||
  parseCoinToken(trimmed, {scopeId}) ||
  parseWheelToken(trimmed, {scopeId}) ||
  parseRagToken(trimmed, {scopeId}) ||
  parseStopwatchToken(trimmed, {scopeId}) ||
  parsePomodoroToken(trimmed, {scopeId}) ||
  parseApproveToken(trimmed, {scopeId})
 );
}

/**
 * Utvärderar en Ark-cell med en av de 12 nya universella arbetsflödeswidgetarna
 * för `=TONUMBER`/`=TAL`/`=TOTEXT`/`=SMART` och live-impulser.
 * @param {string} trimmed
 * @param {{doc?: any, sheetId?: string, cellKey?: string, nowMs?: number, roomContext?: any}} [opts]
 */
export function resolveWorkflowSmartObjectCell(trimmed, {doc = null, sheetId = '', cellKey = '', nowMs = Date.now(), roomContext = null} = {}) {
 if (!trimmed || !trimmed.startsWith('{{') || !trimmed.endsWith('}}')) return null;
 const parsed = resolveWorkflowParsed(trimmed, {sheetId, cellKey});
 if (!parsed) return null;

 const state = doc?.liveWidgets?.[parsed.id] || null;
 const actorId = String(roomContext?.actorId || roomContext?.actor?.id || '').trim();
 const ctx = {...(roomContext || {}), doc, now: nowMs};

 if (parsed.kind === 'todo') {
  const d = computeTodoDisplay(parsed, state);
  return {
   kind: 'todo',
   widgetId: parsed.id,
   value: d.done ? 1 : 0,
   numeric: d.done ? 1 : 0,
   text: d.display,
   seconds: null,
   ticking: false,
   fields: {
    done: d.done,
    klar: d.done,
    open: !d.done,
    blocked: d.blocked,
    status: d.status,
    title: d.title,
    titel: d.title,
    due: d.due,
    assignees: d.assignees.join(', '),
    text: d.display
   }
  };
 }

 if (parsed.kind === 'decision') {
  const d = computeDecisionDisplay(parsed, state);
  return {
   kind: 'decision',
   widgetId: parsed.id,
   value: d.status,
   numeric: d.decided ? 1 : 0,
   text: d.display,
   seconds: null,
   ticking: false,
   fields: {
    status: d.status,
    statuslabel: d.statusLabel,
    decided: d.decided,
    beslutad: d.decided,
    proposed: d.status === 'proposed',
    revisited: d.status === 'revisited',
    title: d.title,
    titel: d.title,
    owner: d.owner,
    ägare: d.owner,
    text: d.display
   }
  };
 }

 if (parsed.kind === 'checkin') {
  const d = computeCheckinDisplay(parsed, state, actorId);
  return {
   kind: 'checkin',
   widgetId: parsed.id,
   value: d.count,
   numeric: d.count,
   text: d.display,
   seconds: null,
   ticking: false,
   fields: {
    count: d.count,
    antal: d.count,
    checkedin: d.count,
    mycheckedin: d.myCheckedIn,
    names: d.names.join(', '),
    title: d.title,
    titel: d.title,
    text: d.display
   }
  };
 }

 if (parsed.kind === 'goal') {
  const d = computeGoalDisplay(parsed, state, ctx);
  const numVal = d.target > 0 ? d.percent : d.current;
  return {
   kind: 'goal',
   widgetId: parsed.id,
   value: numVal,
   numeric: numVal,
   text: d.display,
   seconds: null,
   ticking: false,
   fields: {
    current: d.current,
    antal: d.current,
    target: d.target,
    mål: d.target,
    mal: d.target,
    percent: d.percent,
    procent: d.percent,
    ratio: d.ratio,
    unit: d.unit,
    dsl: d.dsl,
    text: d.display
   }
  };
 }

 if (parsed.kind === 'view') {
  const d = computeViewDisplay(parsed, ctx);
  return {
   kind: 'view',
   widgetId: parsed.id,
   value: d.count,
   numeric: d.count,
   text: d.display,
   seconds: null,
   ticking: false,
   fields: {count: d.count, antal: d.count, mode: d.viewMode, blocked: d.blocked, reason: d.reason, dsl: d.dsl, text: d.display}
  };
 }

 if (parsed.kind === 'counter') {
  const d = computeCounterDisplay(parsed, state);
  return {
   kind: 'counter',
   widgetId: parsed.id,
   value: d.value,
   numeric: d.value,
   text: d.display,
   seconds: null,
   ticking: false,
   fields: {value: d.value, värde: d.value, delta: d.totalDelta, step: d.step, steg: d.step, label: d.label, updatedby: state?.updatedBy || '', text: d.display}
  };
 }

 if (parsed.kind === 'rating') {
  const d = computeRatingDisplay(parsed, state, actorId);
  return {
   kind: 'rating',
   widgetId: parsed.id,
   value: d.average,
   numeric: d.average,
   text: d.display,
   seconds: null,
   ticking: false,
   fields: {
    average: d.average,
    snitt: d.average,
    avg: d.average,
    count: d.count,
    antal: d.count,
    min: d.min,
    max: d.max,
    myrating: d.myRating ?? '',
    text: d.display
   }
  };
 }

 if (parsed.kind === 'coin') {
  const d = computeCoinDisplay(parsed, state);
  return {
   kind: 'coin',
   widgetId: parsed.id,
   value: d.flipped ? d.side : 'Slantsingling',
   numeric: d.numericValue,
   text: d.display,
   seconds: null,
   ticking: false,
   fields: {
    side: d.side || '',
    sida: d.side || '',
    value: d.numericValue ?? 0,
    flipped: d.flipped,
    krona: d.side === 'Krona',
    klave: d.side === 'Klave',
    count: d.flipCount,
    text: d.display
   }
  };
 }

 if (parsed.kind === 'wheel') {
  const d = computeWheelDisplay(parsed, state);
  return {
   kind: 'wheel',
   widgetId: parsed.id,
   value: d.winner || '',
   numeric: d.winnerIdx >= 0 ? d.winnerIdx + 1 : null,
   text: d.display,
   seconds: null,
   ticking: false,
   fields: {winner: d.winner, vinnare: d.winner, index: d.winnerIdx, options: d.options.length, count: d.spinCount, antal: d.spinCount, text: d.display}
  };
 }

 if (parsed.kind === 'rag') {
  const d = computeRagDisplay(parsed, state);
  return {
   kind: 'rag',
   widgetId: parsed.id,
   value: d.state,
   numeric: d.level,
   text: d.display,
   seconds: null,
   ticking: false,
   fields: {
    state: d.state,
    status: d.state,
    level: d.level,
    nivå: d.level,
    green: d.level === 1,
    yellow: d.level === 2,
    red: d.level === 3,
    röd: d.level === 3,
    label: d.label,
    text: d.state
   }
  };
 }

 if (parsed.kind === 'stopwatch') {
  const d = computeStopwatchDisplay(parsed, state, nowMs);
  return {
   kind: 'stopwatch',
   widgetId: parsed.id,
   value: d.seconds,
   numeric: d.seconds,
   text: d.display,
   seconds: d.seconds,
   ticking: d.running,
   fields: {
    seconds: d.seconds,
    sekunder: d.seconds,
    ms: d.elapsedMs,
    minutes: d.seconds / 60,
    minuter: d.seconds / 60,
    running: d.running,
    aktiv: d.running,
    laps: d.laps.length,
    label: d.label,
    text: d.display
   }
  };
 }

 if (parsed.kind === 'pomodoro') {
  const d = computePomodoroDisplay(parsed, state, nowMs);
  return {
   kind: 'pomodoro',
   widgetId: parsed.id,
   value: d.seconds,
   numeric: d.seconds,
   text: d.display,
   seconds: d.seconds,
   ticking: Boolean(d.running && d.remainingMs > 0),
   fields: {
    seconds: d.seconds,
    sekunder: d.seconds,
    ms: d.remainingMs,
    minutes: d.seconds / 60,
    minuter: d.seconds / 60,
    phase: d.phase,
    fas: d.phaseLabel,
    running: d.running,
    aktiv: d.running,
    done: d.done,
    klar: d.done,
    cycles: d.cycles,
    cykler: d.cycles,
    label: d.label,
    text: d.display
   }
  };
 }

 const d = computeApproveDisplay(parsed, state);
 return {
  kind: 'approve',
  widgetId: parsed.id,
  value: d.isFullySigned ? 1 : 0,
  numeric: d.isFullySigned ? 1 : 0,
  text: d.display,
  seconds: null,
  ticking: false,
  fields: {
   approved: d.isFullySigned,
   godkänd: d.isFullySigned,
   promoteready: d.promoteReady,
   count: d.approvedCount,
   antal: d.approvedCount,
   required: d.requiredSigners.length,
   rejected: d.rejectedCount,
   signers: d.signerNames.join(', '),
   label: d.label,
   text: d.display
  }
 };
}

/** Fallback för `=TONUMBER`/`=TAL` på smarta arbetsflödesobjekt utan direkt numeriskt värde. */
export function parseWorkflowSmartToNumber(smartObj) {
 if (!smartObj) return null;
 if (smartObj.kind === 'coin') return smartObj.fields?.flipped ? Number(smartObj.fields.value || 0) : 0;
 if (smartObj.kind === 'wheel') return Number(smartObj.fields?.count || 0);
 return null;
}

/** Matchar om en cell innehåller en given arbetsflödeswidget via `widgetId`. */
export function matchWorkflowSmartObjectWidgetId(trimmed, {sheetId = '', cellKey = '', widgetId = ''} = {}) {
 if (!trimmed || !widgetId) return false;
 const parsed = resolveWorkflowParsed(trimmed, {sheetId, cellKey});
 return Boolean(parsed && parsed.id === widgetId);
}

/** Samlar empiriska Monte Carlo-indata från `{{betyg:...}}`-celler i arbetsboken. */
export function collectWorkflowWidgetProbInputs(doc) {
 const inputs = [];
 const sheets = doc?.sheets || {};
 const order = Array.isArray(doc?.sheetOrder) && doc.sheetOrder.length ? doc.sheetOrder.filter(id => sheets[id]) : Object.keys(sheets);
 for (const sid of order) {
  const sheet = sheets[sid];
  for (const [key, cell] of Object.entries(sheet?.cells || {})) {
   if (!cell || cell.redacted) continue;
   const rawStr = String(cell.raw ?? '').trim();
   if (!rawStr.startsWith('{{')) continue;
   const parsed = parseRatingToken(rawStr, {scopeId: `${sid}:${key}`});
   if (!parsed) continue;
   const disp = computeRatingDisplay(parsed, doc?.liveWidgets?.[parsed.id] || null);
   if (!disp.values.length) continue;
   inputs.push({
    sheetId: sid,
    sheetName: String(sheet?.name || sid),
    key,
    fullId: `${sid}!${key}`,
    spec: {kind: 'empirical', values: disp.values, expectedValue: disp.average, unit: 'number', raw: rawStr},
    isFormulaSource: false,
    label: parsed.label || `Betyg (${key})`
   });
  }
 }
 return inputs;
}
