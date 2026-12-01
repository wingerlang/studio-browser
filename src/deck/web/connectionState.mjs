// Hjälpfunktioner för anslutningsläge, 4 s timeout-räddning och initialt presentationsläge i Concept | Deck.

export const DECK_CONNECT_TIMEOUT_MS = 4000;

/** Avgör om Deck ska starta i presentationsläge (aldrig sparat i localStorage). */
export function resolveInitialDeckPresenting({inStudio = false, search = ''} = {}) {
 if (inStudio) return false;
 try {
  return new URLSearchParams(String(search || '')).get('present') === '1';
 } catch {
  return false;
 }
}

/** Bygger visningsmodell för laddnings- och räddningsvyn när Deck saknar dokument. */
export function describeDeckPendingView({timedOut = false, error = '', roomId = '', creating = false} = {}) {
 if (!timedOut && !error) {
  return {
   mode: 'loading',
   title: 'Ansluter till presentation…',
   detail: roomId ? `Hämtar ${roomId}` : ''
  };
 }
 return {
  mode: 'rescue',
  title: 'Kunde inte öppna presentationen',
  detail: error || 'Tidsgränsen (4 s) nåddes. Rummet kan saknas, sakna behörighet eller servern kan vara tillfälligt otillgänglig.',
  creating: Boolean(creating)
 };
}
