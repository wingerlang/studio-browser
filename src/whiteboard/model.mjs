// Ren, delad modell för live-whiteboarden. Körs både i servern (auktoritativ)
// och i webbläsaren (optimistisk förhandsvisning). Inga sidoeffekter, ingen I/O.
//
// applyOp(state, op, actor) -> {ok: true, state, touched} | {ok: false, error}
// projectState / projectNote ger varje mottagare sin vy (dold text i tyst runda,
// dolda picks i blindläge).

import {ACTIVITY_OPS} from './modelActivityOps.mjs';
import {NOTE_OPS} from './modelNoteOps.mjs';
import {SESSION_OPS} from './modelSessionOps.mjs';
import {clampText, fail} from './modelState.mjs';
import {TAB_OPS} from './modelTabOps.mjs';

/** @typedef {import('./modelState.mjs').Actor} Actor */
/** @typedef {import('./modelState.mjs').Claim} Claim */
/** @typedef {import('./modelState.mjs').Comment} Comment */
/** @typedef {import('./modelState.mjs').Note} Note */
/** @typedef {import('./modelState.mjs').Section} Section */
/** @typedef {import('./modelState.mjs').Connector} Connector */
/** @typedef {import('./modelState.mjs').Cluster} Cluster */
/** @typedef {import('./modelState.mjs').Checkin} Checkin */
/** @typedef {import('./modelState.mjs').HistoryEvent} HistoryEvent */
/** @typedef {import('./modelState.mjs').TimeCapsule} TimeCapsule */
/** @typedef {import('./modelState.mjs').BoardEmbed} BoardEmbed */
/** @typedef {import('./modelState.mjs').Settings} Settings */
/** @typedef {import('./modelState.mjs').BoardState} BoardState */

export {arrangeSection, findOpenSpot, hasScatteredItems, pushDownUnderOverlay} from './modelLayout.mjs';
export {applyPatch, needsProjection, patchFor, projectEmbed, projectNote, projectState} from './modelProjection.mjs';
export {
 BOARD_FONTS,
 CARD_STYLES,
 CURSOR_COLORS,
 LIMITS,
 NOTE_COLORS,
 NOTE_KINDS,
 NOTE_SHAPES,
 REACTIONS,
 SECTION_LAYOUTS,
 canEdit,
 clampText,
 colorFor,
 createBoardState,
 defaultSettings,
 newId,
 notePoints,
 picksLeft,
 pointsLeft,
 sectionAt
} from './modelState.mjs';

/**
 * Alla operationer. Varje handler får (state, op, actor, at) och returnerar
 * {ok, state, touched} eller ett fel. Nya verktyg kan registrera egna med registerOp.
 */
const OPS = {
 ...NOTE_OPS,
 ...SESSION_OPS,
 ...ACTIVITY_OPS,
 ...TAB_OPS
};

/** Utbyggnad: registrera en egen operation (t.ex. ett nytt verktyg ovanpå boardet). */
export function registerOp(type, handler) {
 if (OPS[type]) throw new Error(`Operationen ${type} finns redan.`);
 OPS[type] = handler;
}

export function knownOps() {
 return Object.keys(OPS);
}

/**
 * @param {BoardState} state
 * @param {{type: string} & Record<string, unknown>} op
 * @param {Actor} actor
 * @param {number} [at]
 */
const HISTORY_LABELS = {
 'note.create': (op, state) => (state.settings.ghost ? 'Hemlig lapp skapad' : `Lapp skapad${op.text ? `: ${clampText(op.text, 40)}` : ''}`),
 'note.merge': () => 'Tvilling-lappar slogs ihop',
 'note.pick': (op, state) => (state.settings.picksHidden ? 'Röst lagd' : `Röst på ”${clampText(state.notes[op.id]?.text ?? '', 36)}”`),
 'note.points.set': (op, state) => (state.settings.picksHidden ? 'Poäng lagda' : `${op.points} p på ”${clampText(state.notes[op.id]?.text ?? '', 32)}”`),
 'note.claim': (op, state) => (state.settings.ghost ? 'Lapp claimad' : `Claim: ”${clampText(state.notes[op.id]?.text ?? '', 36)}”`),
 'round.reveal': () => 'Tyst runda avslöjad',
 'magnet.run': () => 'Magnetsortering körd',
 'checkin.create': op => `Incheckning: ${clampText(op.title ?? op.prompt ?? 'Skala', 40)}`,
 'capsule.open': () => 'Tidskapsel öppnad',
 'board.close': op => (op.reopen ? 'Session återöppnad' : 'Session avslutad')
};

export function applyOp(state, op, actor, at = Date.now()) {
 if (!op || typeof op.type !== 'string') return fail('Saknar operationstyp.');
 const handler = OPS[op.type];
 if (!handler) return fail(`Okänd operation: ${op.type}`);
 const result = handler(state, op, actor, at);
 if (!result.ok) return result;
 const seq = state.seq + 1;
 const touched = {...(result.touched ?? {})};
 let nextState = {...result.state, seq};
 const makeLabel = HISTORY_LABELS[op.type];
 if (makeLabel) {
  const evt = {seq, type: op.type, actorName: actor.name, at, summary: makeLabel(op, nextState)};
  nextState = {...nextState, history: [...(nextState.history ?? []), evt].slice(-200)};
  touched.historyEvent = true;
 }
 return {ok: true, state: nextState, touched};
}
