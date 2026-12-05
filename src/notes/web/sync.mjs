// Realtidssynk-hjälpare för Concept | Notes: 50 ms leading+trailing throttle och live block-närvaro.

/**
 * Skapar en nyckelstyrd throttle (leading + trailing) med explicit flush/clear.
 * Första ändringen inom ett fönster sänds direkt; snabba efterföljande ändringar
 * samlas ihop och skickas efter högst `delayMs` ms.
 */
export function createKeyedThrottle({
 delayMs = 50,
 now = () => Date.now(),
 setTimer = (fn, ms) => setTimeout(fn, ms),
 clearTimer = id => clearTimeout(id),
 onSend
} = {}) {
 const entries = new Map();

 function sendEntry(key, entry) {
  if (!entry.hasPending) return;
  const payload = entry.pending;
  entry.hasPending = false;
  entry.pending = undefined;
  entry.lastSentAt = now();
  onSend?.(key, payload);
 }

 function schedule(key, payload) {
  let entry = entries.get(key);
  if (!entry) {
   entry = {
    lastSentAt: -Infinity,
    hasPending: false,
    pending: undefined,
    timer: null
   };
   entries.set(key, entry);
  }
  entry.pending = payload;
  entry.hasPending = true;

  const elapsed = now() - entry.lastSentAt;
  if (elapsed >= delayMs) {
   if (entry.timer) {
    clearTimer(entry.timer);
    entry.timer = null;
   }
   sendEntry(key, entry);
   return;
  }

  if (!entry.timer) {
   const waitMs = Math.max(1, delayMs - elapsed);
   entry.timer = setTimer(() => {
    entry.timer = null;
    sendEntry(key, entry);
   }, waitMs);
  }
 }

 function flush(key = null) {
  if (key !== null) {
   const entry = entries.get(key);
   if (!entry) return;
   if (entry.timer) {
    clearTimer(entry.timer);
    entry.timer = null;
   }
   sendEntry(key, entry);
   return;
  }
  for (const [k, entry] of entries.entries()) {
   if (entry.timer) {
    clearTimer(entry.timer);
    entry.timer = null;
   }
   sendEntry(k, entry);
  }
 }

 function clear() {
  for (const entry of entries.values()) {
   if (entry.timer) clearTimer(entry.timer);
  }
  entries.clear();
 }

 function pendingCount() {
  let count = 0;
  for (const entry of entries.values()) if (entry.hasPending) count += 1;
  return count;
 }

 return {schedule, flush, clear, pendingCount};
}

/** Grupperar kollegors live-närvaro per blockId och pageId (exkluderar alltid egen användare). */
export function collectRemoteBlockPresence(peers, myId = null) {
 const byBlockId = new Map();
 const byPageId = new Map();
 const list = peers instanceof Map ? [...peers.values()] : Array.isArray(peers) ? peers : [...(peers || [])];

 for (const peer of list) {
  if (!peer || (myId && peer.id === myId)) continue;
  const info = {
   id: String(peer.id || peer.cid || ''),
   name: String(peer.name || 'Kollega'),
   color: String(peer.color || '#38bdf8'),
   selectionStart: typeof peer.selectionStart === 'number' ? peer.selectionStart : null
  };
  if (peer.focusBlockId) {
   const arr = byBlockId.get(peer.focusBlockId) || [];
   arr.push(info);
   byBlockId.set(peer.focusBlockId, arr);
  }
  if (peer.focusPageId) {
   const arr = byPageId.get(peer.focusPageId) || [];
   arr.push(info);
   byPageId.set(peer.focusPageId, arr);
  }
 }

 return {byBlockId, byPageId};
}
