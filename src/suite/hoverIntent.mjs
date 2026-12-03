// Delad hovrings-avsikts- och rörelsevakt: hindrar hover-kort och verktygsrader från att blinka när pekaren sveper förbi objekt.

/**
 * Skapar en tillståndsmaskin för hover-intent baserad på både stilleståndstid och pekarhastighet.
 * Anropar `onIntent(target)` först när pekaren har stannat upp eller rört sig långsamt inom `maxDriftPx` under `delayMs`.
 */
export function createHoverIntent({
 delayMs = 240,
 maxSpeedPxPerSec = 180,
 maxDriftPx = 6,
 now = () => (typeof performance !== 'undefined' && typeof performance.now === 'function' ? performance.now() : Date.now()),
 setTimer = (fn, ms) => {
  const id = setTimeout(fn, ms);
  id?.unref?.();
  return id;
 },
 clearTimer = id => clearTimeout(id),
 onIntent = null
} = {}) {
 let timerId = null;
 let pendingTarget = null;
 let lastX = null;
 let lastY = null;
 let lastT = 0;
 let anchorX = null;
 let anchorY = null;

 const clearPendingTimer = () => {
  if (timerId !== null) {
   clearTimer(timerId);
   timerId = null;
  }
 };

 const schedule = () => {
  clearPendingTimer();
  const target = pendingTarget;
  if (!target) return;
  timerId = setTimer(() => {
   timerId = null;
   if (pendingTarget === target) {
    onIntent?.(target);
   }
  }, delayMs);
 };

 const enter = (target, x = null, y = null) => {
  if (!target) {
   cancel();
   return;
  }
  const hasCoords = Number.isFinite(x) && Number.isFinite(y);
  const t = Number(now());
  if (pendingTarget === target) {
   if (hasCoords) move(target, x, y);
   return;
  }
  pendingTarget = target;
  lastX = hasCoords ? x : null;
  lastY = hasCoords ? y : null;
  lastT = t;
  anchorX = hasCoords ? x : null;
  anchorY = hasCoords ? y : null;
  schedule();
 };

 const move = (target, x = null, y = null) => {
  if (!target) {
   cancel();
   return;
  }
  if (pendingTarget !== target) {
   enter(target, x, y);
   return;
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) return;
  const t = Number(now());
  if (lastX === null || lastY === null) {
   lastX = x;
   lastY = y;
   lastT = t;
   anchorX = x;
   anchorY = y;
   schedule();
   return;
  }
  const dtMs = Math.max(1, t - lastT);
  const stepDist = Math.hypot(x - lastX, y - lastY);
  const speed = (stepDist / dtMs) * 1000;
  const drift = anchorX !== null && anchorY !== null ? Math.hypot(x - anchorX, y - anchorY) : 0;
  lastX = x;
  lastY = y;
  lastT = t;
  if (speed > maxSpeedPxPerSec || drift > maxDriftPx) {
   anchorX = x;
   anchorY = y;
   schedule();
  }
 };

 const leave = target => {
  if (!target || target === pendingTarget) {
   cancel();
  }
 };

 const cancel = () => {
  clearPendingTimer();
  pendingTarget = null;
  lastX = null;
  lastY = null;
  lastT = 0;
  anchorX = null;
  anchorY = null;
 };

 return {
  enter,
  move,
  leave,
  cancel,
  destroy: cancel,
  getPendingTarget: () => pendingTarget
 };
}

/**
 * Sätter CSS-klassen `is-pointer-moving` på `targetEl` medan muspekaren är i snabb rörelse över `rootEl`,
 * och tar bort den efter `settleMs` i stillestånd (eller direkt vid `pointerdown`/`pointerleave`).
 */
export function attachPointerMotionGuard(
 rootEl,
 {
  targetEl = rootEl,
  className = 'is-pointer-moving',
  speedThresholdPxPerSec = 220,
  settleMs = 170,
  now = () => (typeof performance !== 'undefined' && typeof performance.now === 'function' ? performance.now() : Date.now()),
  setTimer = (fn, ms) => {
   const id = setTimeout(fn, ms);
   id?.unref?.();
   return id;
  },
  clearTimer = id => clearTimeout(id)
 } = {}
) {
 if (!rootEl || typeof rootEl.addEventListener !== 'function') return () => {};
 const clsTarget = targetEl || rootEl;
 let lastX = null;
 let lastY = null;
 let lastT = 0;
 let settleTimer = null;
 let isMoving = false;

 const stopMoving = () => {
  if (settleTimer !== null) {
   clearTimer(settleTimer);
   settleTimer = null;
  }
  if (isMoving) {
   isMoving = false;
   clsTarget?.classList?.remove?.(className);
  }
 };

 const scheduleSettle = () => {
  if (settleTimer !== null) clearTimer(settleTimer);
  settleTimer = setTimer(() => {
   settleTimer = null;
   isMoving = false;
   clsTarget?.classList?.remove?.(className);
  }, settleMs);
 };

 const onPointerMove = e => {
  const x = e?.clientX;
  const y = e?.clientY;
  if (!Number.isFinite(x) || !Number.isFinite(y)) return;
  const t = Number(now());
  if (lastX !== null && lastY !== null) {
   const dist = Math.hypot(x - lastX, y - lastY);
   const dtMs = Math.max(1, t - lastT);
   const speed = (dist / dtMs) * 1000;
   if (speed > speedThresholdPxPerSec && dist > 3) {
    if (!isMoving) {
     isMoving = true;
     clsTarget?.classList?.add?.(className);
    }
    scheduleSettle();
   }
  }
  lastX = x;
  lastY = y;
  lastT = t;
 };

 const onPointerDown = () => {
  stopMoving();
  lastX = null;
  lastY = null;
  lastT = 0;
 };

 const onPointerLeave = () => {
  stopMoving();
  lastX = null;
  lastY = null;
  lastT = 0;
 };

 rootEl.addEventListener('pointermove', onPointerMove, {passive: true});
 rootEl.addEventListener('pointerdown', onPointerDown, {passive: true});
 rootEl.addEventListener('pointerleave', onPointerLeave, {passive: true});

 return () => {
  stopMoving();
  rootEl.removeEventListener('pointermove', onPointerMove);
  rootEl.removeEventListener('pointerdown', onPointerDown);
  rootEl.removeEventListener('pointerleave', onPointerLeave);
 };
}
