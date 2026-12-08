// 1-trycks QR-incheckning + betyg för Concept | Pulse (T-1797, < 500 rader).
// Kompatibel med `{{checka-in}}` / `{{betyg}}` och matar direkt till `core/attendance.mjs`.
// Ren ESM utan DOM-beroenden eller `.innerHTML`.

import {createAttendanceStore, ingestPulseCheckinsToAttendance, resolveEventAttendance} from '../core/attendance.mjs';
import {computeRatingDisplay, parseRatingToken} from '../suite/liveWidgetInteractive.mjs';
import {computeCheckinDisplay, parseCheckinToken} from '../suite/liveWidgetWorkspace.mjs';

const clampText = (s, max = 140) =>
 String(s ?? '')
  .replace(/\s+/g, ' ')
  .trim()
  .slice(0, max);

const fail = error => ({ok: false, error});

function getRangeBounds(state) {
 const min = Number.isFinite(Number(state?.checkinConfig?.min)) ? Number(state.checkinConfig.min) : 1;
 const max = Number.isFinite(Number(state?.checkinConfig?.max)) ? Number(state.checkinConfig.max) : 5;
 return {min: Math.max(0, min), max: Math.max(min + 1, Math.min(10, max))};
}

/**
 * Reducerar Pulse check-in- och betygsoperationer (`checkin.config`, `checkin.submit`, `checkin.checkout`, `checkin.rate`).
 */
export const PULSE_CHECKIN_OPS = {
 'checkin.config'(state, op, actor) {
  if (actor?.role !== 'admin') return fail('Bara facilitatorn kan ändra incheckningsinställningar.');
  const prev = state.checkinConfig || {};
  const min = op.min !== undefined ? Math.max(0, Math.round(Number(op.min) || 1)) : (prev.min ?? 1);
  const max = op.max !== undefined ? Math.max(min + 1, Math.min(10, Math.round(Number(op.max) || 5))) : (prev.max ?? 5);
  const nextConfig = {
   enabled: op.enabled !== undefined ? Boolean(op.enabled) : (prev.enabled ?? true),
   title: op.title !== undefined ? clampText(op.title, 120) : prev.title || state.title || 'Incheckning',
   eventId: op.eventId !== undefined ? clampText(op.eventId, 120) : prev.eventId || '',
   boundConceptId: op.boundConceptId !== undefined ? clampText(op.boundConceptId, 80) : prev.boundConceptId || '',
   visibilityPartition: ['private', 'office', 'shared'].includes(op.visibilityPartition) ? op.visibilityPartition : prev.visibilityPartition || 'office',
   min,
   max
  };
  return {ok: true, state: {...state, checkinConfig: nextConfig}, touched: {checkins: true}};
 },

 'checkin.submit'(state, op, actor, at) {
  if (state.closedAt) return fail('Pulsen är avslutad.');
  const actorId = String(actor?.id || '').trim();
  if (!actorId) return fail('Saknar identitet för att checka in.');
  const checkins = {...(state.checkins ?? {})};
  const ratings = {...(state.ratings ?? {})};
  const people = {...(state.people ?? {})};
  const {min, max} = getRangeBounds(state);
  const rawScore = op.rating !== undefined ? op.rating : op.score;
  const hasScore = rawScore !== undefined && rawScore !== null && rawScore !== '';

  if (op.toggle === true && !hasScore && Object.hasOwn(checkins, actorId)) {
   delete checkins[actorId];
   return {ok: true, state: {...state, checkins, ratings, people}, touched: {checkins: true}};
  }

  let validScore = null;
  if (hasScore) {
   const num = Number(rawScore);
   if (!Number.isFinite(num) || num < min || num > max) {
    return fail(`Betyg måste vara mellan ${min} och ${max}.`);
   }
   validScore = Math.round(num * 100) / 100;
   ratings[actorId] = validScore;
  }

  const prev = checkins[actorId];
  const method = op.method === 'click' ? 'click' : 'qr';
  const entry = {
   actorId,
   principalId: String(op.principalId || actorId),
   name: clampText(actor?.name || actorId, 80) || actorId,
   ...(op.email ? {email: clampText(op.email, 120).toLowerCase()} : prev?.email ? {email: prev.email} : {}),
   method,
   at: prev?.at || at,
   updatedAt: at,
   ...(op.eventId || state.checkinConfig?.eventId ? {eventId: String(op.eventId || state.checkinConfig?.eventId)} : {}),
   ...(validScore !== null ? {rating: validScore} : prev?.rating !== undefined ? {rating: prev.rating} : {})
  };
  checkins[actorId] = entry;
  people[actorId] = {...(people[actorId] || {}), id: actorId, name: entry.name, checkedInAt: entry.at, method};
  const checkinConfig = state.checkinConfig
   ? {...state.checkinConfig, enabled: true}
   : {enabled: true, title: clampText(op.title || state.title, 120), min, max};
  return {ok: true, state: {...state, checkinConfig, checkins, ratings, people}, touched: {checkins: true}};
 },

 'checkin.checkout'(state, op, actor) {
  if (state.closedAt && actor?.role !== 'admin') return fail('Pulsen är avslutad.');
  const targetId = String(op.actorId || actor?.id || '').trim();
  if (!targetId) return fail('Saknar identitet.');
  if (targetId !== actor?.id && actor?.role !== 'admin') return fail('Behörighet saknas.');
  const checkins = {...(state.checkins ?? {})};
  delete checkins[targetId];
  return {ok: true, state: {...state, checkins}, touched: {checkins: true}};
 },

 'checkin.rate'(state, op, actor, at) {
  if (state.closedAt) return fail('Pulsen är avslutad.');
  const actorId = String(actor?.id || '').trim();
  if (!actorId) return fail('Saknar identitet för att betygsätta.');
  const {min, max} = getRangeBounds(state);
  const ratings = {...(state.ratings ?? {})};
  const checkins = {...(state.checkins ?? {})};
  const people = {...(state.people ?? {})};
  const rawScore = op.rating !== undefined ? op.rating : op.score;

  if (op.clear || rawScore === null) {
   delete ratings[actorId];
   if (checkins[actorId]) checkins[actorId] = {...checkins[actorId], rating: undefined, updatedAt: at};
   return {ok: true, state: {...state, checkins, ratings, people}, touched: {checkins: true}};
  }

  const num = Number(rawScore);
  if (!Number.isFinite(num) || num < min || num > max) return fail(`Betyg måste vara mellan ${min} och ${max}.`);
  const score = Math.round(num * 100) / 100;
  ratings[actorId] = score;

  if (op.autoCheckin !== false || checkins[actorId]) {
   const prev = checkins[actorId];
   const method = prev?.method || (op.method === 'click' ? 'click' : 'qr');
   checkins[actorId] = {
    actorId,
    principalId: prev?.principalId || actorId,
    name: prev?.name || clampText(actor?.name || actorId, 80) || actorId,
    method,
    at: prev?.at || at,
    updatedAt: at,
    rating: score
   };
   people[actorId] = {...(people[actorId] || {}), id: actorId, name: checkins[actorId].name, checkedInAt: checkins[actorId].at, method};
  }
  const checkinConfig = state.checkinConfig ? state.checkinConfig : {enabled: true, title: clampText(state.title, 120), min, max};
  return {ok: true, state: {...state, checkinConfig, checkins, ratings, people}, touched: {checkins: true}};
 }
};

/** Maskerar personuppgifter eller andra användares betyg vid `anonymous` / `showVotes === false`. */
export function projectPulseCheckinFields(state, viewerId = '', {anonymous = false, showVotes = true} = {}) {
 const patch = {};
 const vid = String(viewerId || '').trim();
 if (anonymous && state.checkins && typeof state.checkins === 'object') {
  const masked = {};
  for (const [uid, entry] of Object.entries(state.checkins)) {
   if (!entry) continue;
   if (vid && uid === vid) {
    masked[uid] = entry;
   } else {
    masked[uid] = {actorId: uid, name: 'Deltagare', method: entry.method || 'qr', at: entry.at};
   }
  }
  patch.checkins = masked;
 }
 if (!showVotes && state.ratings && typeof state.ratings === 'object') {
  patch.ratings = vid && Object.hasOwn(state.ratings, vid) ? {[vid]: state.ratings[vid]} : {};
 }
 return patch;
}

/** Genererar `{{checka-in:...}}` / `{{betyg:...}}`-kompatibla tokens & widget-tillstånd från Pulse. */
export function buildPulseCheckinWidgetTokens(state) {
 const title = clampText(state?.checkinConfig?.title || state?.title || 'Aktivitet', 80).replace(/[{}|;]/g, '');
 const {min, max} = getRangeBounds(state);
 const scopeId = String(state?.id || 'pulse');
 const checkinToken = `{{checka-in:${title}}}`;
 const ratingToken = `{{betyg:${title}; ${min}..${max}}}`;
 const parsedCheckin = parseCheckinToken(checkinToken, {scopeId});
 const parsedRating = parseRatingToken(ratingToken, {scopeId});
 return {
  checkinToken,
  ratingToken,
  parsedCheckin,
  parsedRating,
  checkinWidgetState: {kind: 'checkin', id: parsedCheckin?.id || `checkin:${scopeId}`, title, checkins: {...(state?.checkins ?? {})}},
  ratingWidgetState: {kind: 'rating', id: parsedRating?.id || `rating:${scopeId}`, label: title, min, max, ratings: {...(state?.ratings ?? {})}}
 };
}

/** Beräknar sammanfattning för 1-trycks QR-incheckning + betyg via `computeCheckinDisplay` & `computeRatingDisplay`. */
export function computePulseCheckinSummary(state, actorId = '') {
 const {checkinToken, ratingToken, parsedCheckin, parsedRating, checkinWidgetState, ratingWidgetState} = buildPulseCheckinWidgetTokens(state);
 const checkinDisplay = computeCheckinDisplay(parsedCheckin, checkinWidgetState, actorId);
 const ratingDisplay = computeRatingDisplay(parsedRating, ratingWidgetState, actorId);
 const cfg = state?.checkinConfig || {};
 return {
  enabled: Boolean(cfg.enabled || Object.keys(state?.checkins || {}).length > 0 || Object.keys(state?.ratings || {}).length > 0),
  title: checkinDisplay.title,
  eventId: String(cfg.eventId || state?.eventId || ''),
  boundConceptId: String(cfg.boundConceptId || state?.boundConceptId || ''),
  checkinCount: checkinDisplay.count,
  myCheckedIn: checkinDisplay.myCheckedIn,
  myCheckin: actorId ? state?.checkins?.[actorId] || null : null,
  checkinNames: checkinDisplay.names,
  averageRating: ratingDisplay.average,
  ratingCount: ratingDisplay.count,
  myRating: ratingDisplay.myRating,
  min: ratingDisplay.min,
  max: ratingDisplay.max,
  checkinToken,
  ratingToken,
  checkinDisplay: checkinDisplay.display,
  ratingDisplay: ratingDisplay.display
 };
}

/** Matar ut Pulses incheckningar och betyg direkt till `core/attendance.mjs`. */
export function emitPulseAttendanceToStore(pulseState, {store = null, ...opts} = {}) {
 const targetStore = store || createAttendanceStore();
 const ingested = ingestPulseCheckinsToAttendance(targetStore, pulseState, opts);
 const ev = ingested.eventId ? targetStore.events.get(ingested.eventId) : null;
 const attendance = ev ? resolveEventAttendance(ev, opts) : null;
 return {store: targetStore, ...ingested, attendance};
}
