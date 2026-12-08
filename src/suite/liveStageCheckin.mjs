// QR-incheckningsmodell & storskärmsräknare för suite/liveStage.mjs (T-1801, < 500 rader).
// Kopplar ihop `pulse/checkin.mjs` och `core/attendance.mjs` med Zero-Leak (0 PII på storskärm).

import {getFacilitatePhase, getFacilitateVisibility, getRemainingTimerMs, normalizeFacilitateState} from '../core/facilitate.mjs';
import {createAttendanceStore, resolveEventAttendance} from '../core/attendance.mjs';
import {computePulseCheckinSummary, emitPulseAttendanceToStore} from '../pulse/checkin.mjs';
import {qrSvg} from '../qr/qr.mjs';
import {toolShortName} from './brand.mjs';
import {escHtml} from './tokens.mjs';

export const STAGE_TRANSITION_MODES = Object.freeze(['twist', 'zoom', 'fade', 'none']);

/**
 * Skapar kompakt QR-SVG för expanderbar header-visning utan sidoeffekter.
 * @param {string} url
 * @param {number} [size]
 * @returns {string}
 */
export function buildCompactQrSvg(url, size = 148) {
 const trimmed = String(url || '').trim();
 if (!trimmed) return '';
 const safeSize = Math.max(72, Math.min(360, Math.round(Number(size) || 148)));
 return qrSvg(trimmed, {size: safeSize});
}

/**
 * Avgör ankare för Live Stage utan att tvinga användaren bort från aktuell vy (t.ex. till första anteckningen).
 * @param {{
 *  activeRoom?: { uuid?: string | null, title?: string | null, tool?: string | null } | null,
 *  viewMode?: string | null,
 *  viewTitle?: string | null,
 *  stageRooms?: ReadonlyArray<{ uuid?: string | null, title?: string | null, tool?: string | null }> | null
 * }} [opts]
 * @returns {{ kind: 'room' | 'view', roomUuid: string | null, title: string, shouldSwitchToRoom: boolean }}
 */
export function resolveLiveStageAnchor({activeRoom = null, viewMode = 'start', viewTitle = '', stageRooms = null} = {}) {
 if (viewMode === 'room' && activeRoom && typeof activeRoom.uuid === 'string' && activeRoom.uuid.trim()) {
  return {
   kind: 'room',
   roomUuid: activeRoom.uuid.trim(),
   title: String(activeRoom.title || toolShortName(activeRoom.tool || 'notes') || 'Dokument'),
   shouldSwitchToRoom: false
  };
 }
 const listCount = Array.isArray(stageRooms) ? stageRooms.length : 0;
 const fallbackTitle = String(viewTitle || '').trim() || (listCount > 0 ? 'Aktuell arbetsyta' : 'Startvy');
 return {
  kind: 'view',
  roomUuid: null,
  title: fallbackTitle,
  shouldSwitchToRoom: false
 };
}

const MOBILE_SCREEN_META = Object.freeze({
 'session-closed': {title: 'Session avslutad', interactive: false, ctaLabel: 'Tack för idag'},
 'big-screen': {title: 'Storskärmsläge', interactive: false, ctaLabel: ''},
 'deck-companion': {title: 'Följer presentationen', interactive: false, ctaLabel: 'Väntar på interaktion'},
 'deck-interact': {title: 'Presentation (Q&A & reaktioner)', interactive: true, ctaLabel: 'Skicka fråga / reaktion'},
 'board-watch': {title: 'Visar Board', interactive: false, ctaLabel: 'Skrivskyddat läge'},
 'board-collaborate': {title: 'Delta på Board', interactive: true, ctaLabel: 'Lägg till lapp / rösta'},
 'pulse-watch': {title: 'Visar Live-puls', interactive: false, ctaLabel: 'Resultat live'},
 'pulse-vote': {title: 'Rösta i Live-puls', interactive: true, ctaLabel: 'Skicka svar'},
 'pulse-checkin': {title: 'QR-incheckning', interactive: true, ctaLabel: 'Checka in nu'},
 'ark-read': {title: 'Läser Ark', interactive: false, ctaLabel: ''},
 'ark-edit': {title: 'Redigera Ark', interactive: true, ctaLabel: 'Redigera cell'},
 'notes-read': {title: 'Läser Notes', interactive: false, ctaLabel: ''},
 'notes-edit': {title: 'Redigera Notes', interactive: true, ctaLabel: 'Lägg till block'},
 'mindmap-watch': {title: 'Visar Tankekarta', interactive: false, ctaLabel: ''},
 'mindmap-collaborate': {title: 'Bygg Tankekarta', interactive: true, ctaLabel: 'Lägg till gren'},
 'locked-results': {title: 'Låst · Resultat visas', interactive: false, ctaLabel: 'Resultat live'},
 'vote-results': {title: 'Röstningsresultat', interactive: false, ctaLabel: 'Röster avslöjade'},
 'silent-vote': {title: 'Tyst röstning (anonym)', interactive: true, ctaLabel: 'Skicka anonym röst'},
 collaborate: {title: 'Öppen redigering', interactive: true, ctaLabel: 'Delta live'}
});

const LOCKED_MOBILE_SCREEN_MAP = Object.freeze({
 'board-collaborate': 'board-watch',
 'ark-edit': 'ark-read',
 'notes-edit': 'notes-read',
 'mindmap-collaborate': 'mindmap-watch',
 'pulse-vote': 'pulse-watch',
 'pulse-checkin': 'pulse-watch',
 'deck-interact': 'deck-companion',
 'silent-vote': 'vote-results',
 collaborate: 'locked-results'
});

const COLLAB_MOBILE_SCREEN_MAP = Object.freeze({
 'board-watch': 'board-collaborate',
 'ark-read': 'ark-edit',
 'notes-read': 'notes-edit',
 'mindmap-watch': 'mindmap-collaborate',
 'pulse-watch': 'pulse-vote',
 'deck-companion': 'deck-interact'
});

/**
 * Löser vilken övergångseffekt som ska användas, och stänger av 3D-rotationer när
 * `prefers-reduced-motion` (`reducedMotion: true`) är aktivt.
 */
export function resolveEffectiveTransition(requested = 'twist', {reducedMotion = false} = {}) {
 if (requested === 'none') return 'none';
 if (reducedMotion) return 'fade';
 return STAGE_TRANSITION_MODES.includes(requested) ? requested : 'twist';
}

const safeStr = v => (v === null || v === undefined ? '' : String(v)).trim();

/** Returnerar `true` när sessionen eller fasen befinner sig i QR-incheckningsläge. */
export function isCheckinScreenActive(sessionView, {screen = '', phase = null, pulseState = null, checkinMode = false} = {}) {
 if (checkinMode) return true;
 const effScreen = safeStr(screen || sessionView?.mobileView || phase?.mobileView);
 if (effScreen === 'pulse-checkin') return true;
 if (sessionView?.active?.subTargetId === 'checkin') return true;
 const p = pulseState || sessionView?.pulseState;
 return Boolean(sessionView?.activeNode?.appType === 'pulse' && p?.checkinConfig?.enabled);
}

/**
 * Bygger sammanställd live-inchecknings- och närvarostatus från `pulse/checkin` + `core/attendance`
 * med strikt Zero-Leak (`audienceView: true` på storskärm strippar alltid personuppgifter).
 */
export function buildStageAttendanceSummary({
 sessionView = null,
 pulseState = null,
 attendanceStore = null,
 eventId = '',
 entraPeople = [],
 audienceView = true,
 actorId = '',
 enabled = false
} = {}) {
 const pState = pulseState || sessionView?.pulseState || null;
 const store = attendanceStore || sessionView?.attendanceStore || null;
 const pre = sessionView?.attendanceSummary || sessionView?.checkinSummary || null;

 const pulseSummary = pState ? computePulseCheckinSummary(pState, actorId) : null;
 let attRes = null;
 let targetEventId = safeStr(eventId || pulseSummary?.eventId || sessionView?.active?.nodeId || sessionView?.contextNodeId);

 if (pState) {
  const emitOpts = {
   store: store || createAttendanceStore(),
   eventId: targetEventId || undefined,
   entraPeople
  };
  const emitted = emitPulseAttendanceToStore(pState, emitOpts);
  targetEventId = emitted.eventId || targetEventId;
  attRes = emitted.attendance;
 } else if (store?.events instanceof Map && targetEventId) {
  const ev = store.events.get(targetEventId);
  if (ev) attRes = resolveEventAttendance(ev, {viewerPrincipalId: actorId || 'stage:viewer', entraPeople, audienceView});
 }

 const isEnabled = Boolean(enabled || pulseSummary?.enabled || attRes?.accessible || pre?.enabled || sessionView?.mobileView === 'pulse-checkin');
 if (!isEnabled) {
  return {
   enabled: false,
   eventId: targetEventId,
   title: '',
   checkinCount: 0,
   uniqueParticipants: 0,
   verifiedCount: 0,
   averageRating: 0,
   ratingCount: 0,
   myCheckedIn: false,
   myRating: null,
   min: 1,
   max: 5,
   liveCounterLabel: ''
  };
 }

 const checkinCount = Number(attRes?.qrCheckinCount ?? pulseSummary?.checkinCount ?? pre?.checkinCount ?? 0) || 0;
 const uniqueParticipants = Math.max(checkinCount, Number(attRes?.uniqueParticipants ?? pre?.uniqueParticipants ?? checkinCount) || 0);
 const verifiedCount = Number(attRes?.verifiedCount ?? checkinCount) || 0;
 const averageRating = Number(attRes?.averageRating || pulseSummary?.averageRating || pre?.averageRating || 0) || 0;
 const ratingCount = Number(attRes?.ratingCount || pulseSummary?.ratingCount || pre?.ratingCount || 0) || 0;
 const title = safeStr(pulseSummary?.title || attRes?.title || pre?.title || sessionView?.activeNode?.title || 'Incheckning');
 const ratingPart = ratingCount > 0 ? ` · ★ ${averageRating.toFixed(1)}` : '';
 const liveCounterLabel = `✓ ${checkinCount} incheckade · ${uniqueParticipants} unika deltagare${ratingPart}`;

 return {
  enabled: true,
  eventId: targetEventId,
  title,
  checkinCount,
  uniqueParticipants,
  verifiedCount,
  averageRating,
  ratingCount,
  myCheckedIn: Boolean(pulseSummary?.myCheckedIn ?? pre?.myCheckedIn),
  myRating: pulseSummary?.myRating ?? pre?.myRating ?? null,
  min: Number(pulseSummary?.min ?? 1),
  max: Number(pulseSummary?.max ?? 5),
  liveCounterLabel
 };
}

/** Renderar interaktiv QR-incheckning & 1-trycksbetyg för deltagarmobil (`0` `.innerHTML =`). */
export function renderMobileCheckinControlsHtml(checkin, {interactive = true} = {}) {
 if (!checkin || !checkin.enabled) return '';
 const min = Math.max(1, Number(checkin.min) || 1);
 const max = Math.max(min, Math.min(10, Number(checkin.max) || 5));
 const stars = [];
 for (let v = min; v <= max; v++) {
  const active = Number(checkin.myRating) === v;
  stars.push(
   `<button type="button" class="cs-btn cs-rate-btn${active ? ' on' : ''}" data-mobile-action="rate" data-rating="${v}" aria-pressed="${active ? 'true' : 'false'}" ${interactive ? '' : 'disabled'}>${v}</button>`
  );
 }
 return `<div class="cs-mobile-checkin" data-event-id="${escHtml(checkin.eventId || '')}">
  <div class="cs-mobile-checkin-counter" aria-live="polite">${escHtml(checkin.liveCounterLabel)}</div>
  <button type="button" class="cs-btn cs-checkin-btn${checkin.myCheckedIn ? ' is-checked-in' : ''}" data-mobile-action="checkin" aria-pressed="${checkin.myCheckedIn ? 'true' : 'false'}" ${interactive ? '' : 'disabled'}>${checkin.myCheckedIn ? 'Incheckad ✓' : 'Checka in nu'}</button>
  <div class="cs-mobile-rating" role="group" aria-label="Betyg">${stars.join('')}</div>
 </div>`;
}

/** Renderar live-räknare för incheckade och unika deltagare på storskärm (`0` `.innerHTML =`). */
export function renderDirectorCheckinBannerHtml(attendance) {
 if (!attendance || !attendance.enabled) return '';
 return `<span class="cs-live-checkin-counter" data-checkin-count="${attendance.checkinCount}" data-unique-participants="${attendance.uniqueParticipants}" aria-live="polite">${escHtml(attendance.liveCounterLabel)}</span>`;
}

/**
 * Mappar sessionens projicerade läge och aktiva Facilitate-fas/synlighet till deltagarmobilens automatiska mobilmorfning.
 */
export function buildMobileMorphModel(
 sessionView,
 {
  reducedMotion = false,
  facilitate = null,
  pulseState = null,
  attendanceStore = null,
  actorId = '',
  entraPeople = [],
  checkinMode = false,
  now = Date.now()
 } = {}
) {
 const status = sessionView?.status || 'open';
 const facSource = facilitate ?? sessionView?.facilitate ?? sessionView?.activeNode?.facilitate ?? null;
 const fac = facSource && facSource.enabled !== false ? normalizeFacilitateState(facSource) : null;
 let screen = status !== 'open' ? 'session-closed' : sessionView?.mobileView || 'deck-companion';

 const vis = fac ? getFacilitateVisibility(fac) : {locked: false, showVotes: true, showAuthors: true, showHidden: true, anonymous: false};
 const phase = fac ? getFacilitatePhase(fac) : null;
 const remainingMs = fac ? getRemainingTimerMs(fac, now) : null;
 const checkinActive = isCheckinScreenActive(sessionView, {screen, phase, pulseState, checkinMode});

 if (status === 'open') {
  if (vis.locked) {
   screen = LOCKED_MOBILE_SCREEN_MAP[screen] || (phase?.mobileView && !MOBILE_SCREEN_META[phase.mobileView]?.interactive ? phase.mobileView : screen);
  } else if (checkinActive) {
   screen = 'pulse-checkin';
  } else if (fac && phase?.interactionMode === 'collaborate' && COLLAB_MOBILE_SCREEN_MAP[screen]) {
   screen = COLLAB_MOBILE_SCREEN_MAP[screen];
  } else if (fac && !sessionView?.mobileView && phase?.mobileView && MOBILE_SCREEN_META[phase.mobileView]) {
   screen = phase.mobileView;
  }
 }

 const checkin = buildStageAttendanceSummary({
  sessionView,
  pulseState,
  attendanceStore,
  entraPeople,
  audienceView: false,
  actorId,
  enabled: checkinActive
 });

 const meta = MOBILE_SCREEN_META[screen] || {
  title: sessionView?.activeNode?.title || 'Live',
  interactive: sessionView?.active?.interactionMode === 'collaborate',
  ctaLabel: sessionView?.active?.interactionMode === 'collaborate' ? 'Delta live' : 'Följer värd'
 };
 const interactive =
  status === 'open' &&
  !vis.locked &&
  (Boolean(meta.interactive) || sessionView?.active?.interactionMode === 'collaborate' || phase?.interactionMode === 'collaborate');
 const transition = resolveEffectiveTransition(phase?.transition || sessionView?.active?.transition || 'fade', {reducedMotion});
 const morphState =
  status !== 'open'
   ? 'closed'
   : vis.locked
     ? vis.showVotes
      ? 'locked-results'
      : 'locked'
     : vis.anonymous
       ? 'silent-vote'
       : screen === 'pulse-checkin'
         ? 'checkin'
         : interactive
           ? 'collaborate'
           : 'present';
 const title =
  status === 'open' && fac && vis.locked
   ? vis.showVotes
    ? `${meta.title} · Röstningsresultat`
    : `${meta.title} · Låst`
   : status === 'open' && fac && vis.anonymous
     ? `${meta.title} · Anonym`
     : meta.title;
 const ctaLabel =
  status === 'open' && fac && vis.locked
   ? vis.showVotes
    ? 'Visar resultat (låst)'
    : 'Redigering låst'
   : screen === 'pulse-checkin' && checkin.myCheckedIn
     ? 'Incheckad ✓'
     : meta.ctaLabel;

 return {
  screen,
  status,
  nodeId: sessionView?.active?.nodeId ?? null,
  nodeTitle: sessionView?.activeNode && !sessionView.activeNode.redacted ? sessionView.activeNode.title : meta.title,
  title,
  interactive,
  canInteract: interactive,
  ctaLabel,
  transition,
  joinCode: sessionView?.joinCode ?? null,
  locked: Boolean(vis.locked),
  showVotes: Boolean(vis.showVotes),
  showAuthors: Boolean(vis.showAuthors),
  showHidden: Boolean(vis.showHidden),
  anonymous: Boolean(vis.anonymous),
  phaseId: phase?.id ?? null,
  phaseLabel: phase?.label ?? null,
  remainingMs,
  morphState,
  checkin
 };
}
