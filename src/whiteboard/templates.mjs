// Inbyggda mallar. En mall är ren data: titel, sektioner, förskapade lappar och inställningar.
// Värdar kan lägga till egna mallar via createWhiteboardServer({templates}).

function columns(titles, {w = 520, h = 900, gap = 40, colors = [], hints = []} = {}) {
 return titles.map((title, i) => ({
  id: `s${i + 1}`,
  title,
  hint: hints[i] ?? '',
  x: i * (w + gap),
  y: 0,
  w,
  h,
  color: colors[i] ?? '#f1f3f5'
 }));
}

function guide(id, text, x, y, color = '#ffffff') {
 return {id, text, x, y, w: 300, h: 110, color, pinned: true};
}

/** @type {Record<string, {id: string, name: string, description: string, emoji: string, title: string, sections: any[], notes: any[], settings: Record<string, unknown>}>} */
export const TEMPLATES = {
 blank: {
  id: 'blank',
  name: 'Tom yta',
  emoji: '◻️',
  description: 'Fri yta utan sektioner.',
  title: 'Nytt board',
  sections: [],
  notes: [],
  settings: {}
 },
 retro: {
  id: 'retro',
  name: 'Retrospektiv',
  emoji: '🌱',
  description: 'Bra, Bättre, Idéer och Actions – med tyst runda och tre röster.',
  title: 'Retro',
  sections: columns(['🌟 Det gick bra', '🔧 Kan bli bättre', '💡 Idéer', '✅ Actions'], {
   colors: ['#ebfbee', '#fff4e6', '#e7f5ff', '#f3f0ff'],
   hints: ['Vad vill vi fortsätta med?', 'Vad skavde?', 'Vad borde vi testa?', 'Claima en action – den blir din.']
  }),
  notes: [guide('g1', 'Steg 1: Skriv i tysthet. Steg 2: Avslöjande. Steg 3: Tre röster var. Steg 4: Claima actions.', -360, 0)],
  settings: {pickMode: 'board', pickLimit: 3, claimMode: 'multi'}
 },
 pickThree: {
  id: 'pickThree',
  name: 'Tre röster',
  emoji: '🎯',
  description: 'Alla lägger förslag, alla lägger tre röster. Blinda val tills facilitatorn visar.',
  title: 'Tre röster',
  sections: columns(['💡 Förslag', '🏆 Topplistan'], {
   w: 900,
   colors: ['#f8f9fa', '#fff9db'],
   hints: ['Lägg så många förslag du vill.', 'Facilitatorn flyttar hit vinnarna.']
  }),
  notes: [guide('g1', 'Du har tre röster. Klicka på stjärnan på lappen för att välja. Ingen ser vad andra valt förrän facilitatorn visar.', -360, 0)],
  settings: {pickMode: 'board', pickLimit: 3, picksHidden: true}
 },
 kanban: {
  id: 'kanban',
  name: 'Tickets (Kanban)',
  emoji: '⚡',
  description: 'Backlogg till Klart. Claima en ticket för att låsa den – en i taget.',
  title: 'Ticket-board',
  sections: columns(['📥 Backlogg', '🎯 Att göra', '⚡ Pågår', '🚀 Klart'], {colors: ['#f8f9fa', '#e7f5ff', '#fff4e6', '#ebfbee']}),
  notes: [
   {id: 't1', kind: 'ticket', text: 'Exempel: Sätt upp demo-miljö', x: 40, y: 80, w: 220, h: 140, color: '#a5d8ff'},
   {id: 't2', kind: 'ticket', text: 'Exempel: Skriv release notes', x: 40, y: 250, w: 220, h: 140, color: '#ffe066'}
  ],
  settings: {claimMode: 'single', pickMode: 'off'}
 },
 brainstorm: {
  id: 'brainstorm',
  name: 'Brainstorm + Magneter',
  emoji: '💡',
  description: 'Släpp lappar fritt, tryck på Magneter så grupperar sig idéerna själva.',
  title: 'Brainstorm',
  sections: [
   {id: 's1', title: '💡 Idéstorm', hint: 'Skriv allt. Kvantitet före kvalitet.', x: 0, y: 0, w: 1600, h: 1000, color: '#f8f9fa'},
   {id: 's2', title: '🌙 Parkering', hint: 'Bra, men inte nu.', x: 1660, y: 0, w: 500, h: 1000, color: '#fff9db'}
  ],
  notes: [guide('g1', 'Tips: Starta en tyst runda, avslöja, och tryck sedan Magneter för att gruppera.', -360, 0)],
  settings: {pickMode: 'board', pickLimit: 3}
 },
 startStopContinue: {
  id: 'startStopContinue',
  name: 'Start · Stop · Continue',
  emoji: '🧭',
  description: 'Klassisk återkoppling i tre kolumner med röster per sektion.',
  title: 'Start, stop, continue',
  sections: columns(['🚀 Start', '🛑 Stop', '🔄 Continue'], {colors: ['#ebfbee', '#fff5f5', '#e7f5ff']}),
  notes: [],
  settings: {pickMode: 'section', pickLimit: 2}
 },
 leanCoffee: {
  id: 'leanCoffee',
  name: 'Lean Coffee',
  emoji: '☕',
  description: 'Föreslå ämnen, rösta, diskutera i tidsboxar.',
  title: 'Lean Coffee',
  sections: columns(['☕ Att diskutera', '💬 Diskuteras', '✅ Diskuterat'], {colors: ['#fff9db', '#fff4e6', '#ebfbee']}),
  notes: [],
  settings: {pickMode: 'board', pickLimit: 2, claimMode: 'off'}
 }
};

export function listTemplates(extra = {}) {
 return Object.values({...TEMPLATES, ...extra}).map(({id, name, description, emoji}) => ({id, name, description, emoji}));
}

/** Gör en mall av ett befintligt board (admin: ”Spara som mall”). */
export function templateFromState(state, {id, name, description = ''}) {
 return {
  id,
  name,
  emoji: '✨',
  description,
  title: state.title,
  sections: Object.values(state.sections).map(({id: sid, title, hint, x, y, w, h, color, pickLimit, locked}) => ({
   id: sid,
   title,
   hint,
   x,
   y,
   w,
   h,
   color,
   pickLimit,
   locked
  })),
  notes: Object.values(state.notes)
   .filter(n => n.pinned)
   .map(({id: nid, kind, text, color, x, y, w, h}) => ({id: nid, kind, text, color, x, y, w, h, pinned: true})),
  settings: {...state.settings, ghost: null, timer: null, frozen: false, watermark: state.settings.watermark ?? null}
 };
}
