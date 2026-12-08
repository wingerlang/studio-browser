// Live-uppdatering för tids-, datum-, timer- och nedräknings-chips utan full omrendering.
// Ren, deterministisk ESM utan externa beroenden.

import {evaluateSyncMathOrBuiltin, getLiveClockCadence, resolveBuiltinConst} from '../protocol/graph.mjs';
import {
 computeCountdownDisplay,
 computePomodoroDisplay,
 computeStopwatchDisplay,
 computeTimerStateDisplay,
 formatCountdownMs,
 parseCountdownSpec,
 parseCountdownToken,
 parsePomodoroToken,
 parseStopwatchToken,
 parseTimerSpec,
 parseTimerToken
} from './liveWidgets.mjs';

function readAttr(el, attrName, datasetKey) {
 if (!el) return '';
 if (typeof el.getAttribute === 'function') {
  const val = el.getAttribute(attrName);
  if (val !== null && val !== undefined && val !== '') return String(val);
 }
 if (el.dataset && datasetKey && el.dataset[datasetKey] !== undefined && el.dataset[datasetKey] !== '') {
  return String(el.dataset[datasetKey]);
 }
 return '';
}

function queryAll(root, selector) {
 if (!root || typeof root.querySelectorAll !== 'function') return [];
 return [...root.querySelectorAll(selector)];
}

function queryOne(el, selector) {
 if (!el || typeof el.querySelector !== 'function') return null;
 return el.querySelector(selector);
}

/**
 * Kopplar ett lättviktigt ticker-intervall till `rootEl` som uppdaterar `.c-chip-lbl` in-place
 * för live-klockor (`.c-chip[data-live-clock]`) och timer-/nedräkningstokens (`[data-live-timer]`, `[data-live-countdown]`).
 * @param {HTMLElement | ShadowRoot | null} rootEl
 * @param {{
 *   getRoomTimer?: ((id: string, now?: number) => unknown) | null,
 *   getWidgetState?: ((id: string, now?: number) => unknown) | null,
 *   getRoomContext?: (() => unknown) | null,
 *   now?: (() => number) | number,
 *   onTick?: ((stats: unknown) => void) | null
 * }} [opts]
 */
export function attachLiveTokenTicker(rootEl, {getRoomTimer = null, getWidgetState = null, now = () => Date.now(), onTick = null} = {}) {
 let timerId = null;
 let activeIntervalMs = 0;
 let disconnected = false;

 const readNow = () => (typeof now === 'function' ? now() : now);

 const clearActiveTimer = () => {
  if (timerId !== null) {
   clearInterval(timerId);
   timerId = null;
  }
  activeIntervalMs = 0;
 };

 const scanTargets = () => {
  const clocks = queryAll(rootEl, '.c-chip[data-live-clock]');
  const timers = queryAll(rootEl, '[data-live-timer], [data-live-countdown]');
  const wfClocks = queryAll(rootEl, '[data-live-workflow-clock]');
  let targetMs = 0;

  if (timers.length > 0 || wfClocks.length > 0) {
   targetMs = 1000;
  } else {
   for (const chip of clocks) {
    const rawCadence = readAttr(chip, 'data-live-clock', 'liveClock').toLowerCase();
    const liveKey = readAttr(chip, 'data-live-key', 'liveKey') || readAttr(chip, 'data-chip-raw', 'chipRaw');
    const cadence = rawCadence === 'second' || rawCadence === 'minute' ? rawCadence : getLiveClockCadence(liveKey);
    if (cadence === 'second') {
     targetMs = 1000;
     break;
    }
    if (cadence === 'minute') {
     targetMs = 15000;
    }
   }
  }

  return {clocks, timers, wfClocks, targetMs};
 };

 const updateElements = ({clocks, timers, wfClocks = []}) => {
  const currentNow = readNow();
  let changedCount = 0;

  for (const chip of clocks) {
   const liveKey = readAttr(chip, 'data-live-key', 'liveKey') || readAttr(chip, 'data-chip-raw', 'chipRaw');
   if (!liveKey) continue;
   const hit = resolveBuiltinConst(liveKey, currentNow);
   let nextText = hit ? String(hit.value) : null;
   if (nextText === null) {
    const evalRes = evaluateSyncMathOrBuiltin(liveKey, {now: currentNow});
    if (evalRes.matched && evalRes.ok) nextText = String(evalRes.display);
   }
   if (nextText === null) continue;
   const lbl = queryOne(chip, '.c-chip-lbl');
   if (lbl && lbl.textContent !== nextText) {
    lbl.textContent = nextText;
    changedCount += 1;
   }
   if (chip.dataset?.chipPlain !== undefined && chip.dataset.chipPlain !== nextText) {
    chip.dataset.chipPlain = nextText;
   }
  }

  for (const el of timers) {
   const timerKey = readAttr(el, 'data-live-timer', 'liveTimer');
   const countdownKey = readAttr(el, 'data-live-countdown', 'liveCountdown');
   let state = null;
   try {
    if (timerKey) {
     if (typeof getRoomTimer === 'function') state = getRoomTimer(timerKey, currentNow);
     if (!state && typeof getWidgetState === 'function') state = getWidgetState(timerKey, currentNow);
    } else if (countdownKey && typeof getWidgetState === 'function') {
     state = getWidgetState(countdownKey, currentNow);
    }
   } catch {
    state = null;
   }

   let nextText = null;
   let isDone = false;
   let isRunning = null;

   if (timerKey) {
    const specRaw = readAttr(el, 'data-timer-spec', 'timerSpec') || readAttr(el, 'data-chip-raw', 'chipRaw');
    const parsedToken = specRaw ? parseTimerToken(specRaw, currentNow) : null;
    const specInfo = parsedToken?.specInfo || (specRaw ? parseTimerSpec(specRaw, currentNow) : null);

    if (typeof state === 'string') {
     nextText = state;
    } else if (state && typeof state.display === 'string') {
     nextText = state.display;
     isDone = Boolean(state.done || (Number.isFinite(Number(state.remainingMs)) && Number(state.remainingMs) <= 0));
     if (typeof state.running === 'boolean') isRunning = state.running;
    } else if (state && Number.isFinite(Number(state.elapsedMs)) && !Number.isFinite(Number(state.remainingMs)) && !Number.isFinite(Number(state.endsAt))) {
     nextText = formatCountdownMs(state.elapsedMs);
    } else if (state || specInfo?.kind === 'clock' || readAttr(el, 'data-timer-clock-only', 'timerClockOnly') === '1') {
     const disp = computeTimerStateDisplay(state, specInfo, currentNow);
     const clockOnly = readAttr(el, 'data-timer-clock-only', 'timerClockOnly') === '1';
     nextText = clockOnly ? formatCountdownMs(disp.remainingMs) : disp.text;
     isDone = disp.done;
     isRunning = disp.running;
    }
   } else if (countdownKey) {
    const specRaw = readAttr(el, 'data-countdown-spec', 'countdownSpec') || readAttr(el, 'data-chip-raw', 'chipRaw');
    if (typeof state === 'string') {
     nextText = state;
    } else if (state && typeof state.display === 'string') {
     nextText = state.display;
     isDone = Boolean(state.done || (Number.isFinite(Number(state.remainingMs)) && Number(state.remainingMs) <= 0));
    } else if (state && Number.isFinite(Number(state.remainingMs)) && !specRaw) {
     nextText = formatCountdownMs(state.remainingMs);
     isDone = Number(state.remainingMs) <= 0;
    } else if (state || specRaw) {
     /** @type {{ label?: string, targetMs?: number, raw?: string }} */
     const parsedSpec = specRaw
      ? /** @type {{ label?: string, targetMs?: number, raw?: string }} */ (
         (String(specRaw).trim().startsWith('[[') ? parseCountdownToken(specRaw, currentNow) : parseCountdownSpec(specRaw, currentNow)) || {}
        )
      : {};
     const targetInput =
      state && typeof state === 'object' ? {...parsedSpec, ...state, label: state?.label || parsedSpec.label} : parsedSpec.targetMs ? parsedSpec : specRaw;
     const disp = computeCountdownDisplay(targetInput, currentNow);
     nextText = disp.text;
     isDone = disp.done;
    }
   }

   if (nextText === null) continue;
   const lbl = queryOne(el, '.c-chip-lbl');
   if (lbl && lbl.textContent !== nextText) {
    lbl.textContent = nextText;
    changedCount += 1;
   }
   if (el.dataset?.chipPlain !== undefined && el.dataset.chipPlain !== nextText) {
    el.dataset.chipPlain = nextText;
   }
   const wasDone = el.classList?.contains?.('is-done');
   el.classList?.toggle?.('is-done', Boolean(isDone));
   if (Boolean(isDone) !== Boolean(wasDone)) changedCount += 1;
   if (isRunning !== null) {
    const wasRunning = el.classList?.contains?.('is-running');
    el.classList?.toggle?.('is-running', Boolean(isRunning));
    if (Boolean(isRunning) !== Boolean(wasRunning)) changedCount += 1;
   }
   if (timerKey && state && typeof state === 'object') {
    const durMs = Number(state.durationMs) || (Number(state.duration) ? Number(state.duration) * 1000 : 0);
    const remMs =
     state.running && Number.isFinite(Number(state.endsAt))
      ? Math.max(0, Number(state.endsAt) - currentNow)
      : Number.isFinite(Number(state.remainingMs))
        ? Math.max(0, Number(state.remainingMs))
        : durMs;
    const cardHost = el.closest?.('.b-timer-card');
    const fill = cardHost?.querySelector?.('.b-timer-bar-fill');
    if (fill && durMs > 0) {
     const pct = Math.max(0, Math.min(100, Math.round((remMs / durMs) * 100)));
     fill.style.width = `${pct}%`;
     fill.classList?.toggle?.('is-urgent', remMs > 0 && remMs <= 10_000);
    }
   }
  }
  for (const el of wfClocks) {
   const kind = readAttr(el, 'data-live-workflow-clock', 'liveWorkflowClock');
   const wid = readAttr(el, 'data-widget-id', 'widgetId');
   const raw = readAttr(el, 'data-chip-raw', 'chipRaw');
   const state = wid && typeof getWidgetState === 'function' ? getWidgetState(wid, currentNow) : null;
   const parsed = kind === 'pomodoro' ? parsePomodoroToken(raw) : parseStopwatchToken(raw);
   if (!parsed) continue;
   const disp = kind === 'pomodoro' ? computePomodoroDisplay(parsed, state, currentNow) : computeStopwatchDisplay(parsed, state, currentNow);
   const lbl = queryOne(el, '.c-chip-lbl');
   if (lbl && lbl.textContent !== disp.display) {
    lbl.textContent = disp.display;
    changedCount += 1;
   }
   el.classList?.toggle?.('is-running', Boolean(disp.running));
   if (kind === 'pomodoro') el.classList?.toggle?.('is-done', Boolean(disp.done));
  }
  return {now: currentNow, changedCount, clockCount: clocks.length, timerCount: timers.length + wfClocks.length};
 };

 const syncCadence = targetMs => {
  if (disconnected) return;
  if (targetMs === activeIntervalMs) return;
  clearActiveTimer();
  activeIntervalMs = targetMs;
  if (activeIntervalMs > 0) {
   timerId = setInterval(() => {
    tick();
   }, activeIntervalMs);
   timerId?.unref?.();
  }
 };

 function tick() {
  if (disconnected || !rootEl) return;
  const scanned = scanTargets();
  const stats = updateElements(scanned);
  if (scanned.targetMs !== activeIntervalMs) {
   syncCadence(scanned.targetMs);
  }
  if (typeof onTick === 'function') {
   try {
    onTick(stats);
   } catch {
    // Isolera callback-fel från ticker-loopen
   }
  }
 }

 function refresh() {
  if (disconnected || !rootEl) return;
  const scanned = scanTargets();
  updateElements(scanned);
  syncCadence(scanned.targetMs);
 }

 function disconnect() {
  disconnected = true;
  clearActiveTimer();
 }

 // Synka direkt vid montering så att initialt värde och kadens stämmer
 refresh();

 return {
  refresh,
  disconnect,
  tick,
  getIntervalMs: () => activeIntervalMs
 };
}
