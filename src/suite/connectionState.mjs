// Delad anslutningsmodell, 4 s timeout-räddningsvy och initialt presentationsläge för Concept-verktyg.

export const TOOL_CONNECT_TIMEOUT_MS = 4000;
export const DECK_CONNECT_TIMEOUT_MS = TOOL_CONNECT_TIMEOUT_MS;

const TOOL_LABELS = {
 deck: {loading: 'Ansluter till presentation…', failed: 'Kunde inte öppna presentationen'},
 ark: {loading: 'Ansluter till kalkyl…', failed: 'Kunde inte öppna kalkylarket'},
 whiteboard: {loading: 'Ansluter till whiteboard…', failed: 'Kunde inte öppna whiteboarden'},
 notes: {loading: 'Ansluter till anteckningar…', failed: 'Kunde inte öppna anteckningarna'},
 mindmap: {loading: 'Ansluter till tankekarta…', failed: 'Kunde inte öppna tankekartan'},
 pulse: {loading: 'Ansluter till puls…', failed: 'Kunde inte öppna pulsen'},
 source: {loading: 'Ansluter till källa…', failed: 'Kunde inte öppna källflödet'},
 studio: {loading: 'Ansluter till Space…', failed: 'Kunde inte öppna arbetsytan'}
};

/** Avgör om Deck ska starta i presentationsläge (aldrig sparat i localStorage). */
export function resolveInitialDeckPresenting({inStudio = false, search = ''} = {}) {
 if (inStudio) return false;
 try {
  return new URLSearchParams(String(search || '')).get('present') === '1';
 } catch {
  return false;
 }
}

/** Bygger visningsmodell för laddnings- och 4 s räddningsvy när valfritt verktyg saknar dokument. */
export function describeToolPendingView({tool = 'deck', timedOut = false, error = '', roomId = '', creating = false} = {}) {
 const copy = TOOL_LABELS[tool] || TOOL_LABELS.deck;
 if (!timedOut && !error) {
  return {
   mode: 'loading',
   title: copy.loading,
   detail: roomId ? `Hämtar ${roomId}` : ''
  };
 }
 return {
  mode: 'rescue',
  title: copy.failed,
  detail: error || 'Tidsgränsen (4 s) nåddes. Rummet kan saknas, sakna behörighet eller servern kan vara tillfälligt otillgänglig.',
  creating: Boolean(creating)
 };
}

/** Bakåtkompatibelt alias för Deck. */
export function describeDeckPendingView(opts = {}) {
 return describeToolPendingView({tool: 'deck', ...opts});
}
