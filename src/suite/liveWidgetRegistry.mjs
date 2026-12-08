// Centralt register, djup-räknande skanner, svensk /-katalog & chip-adapter för 22 live-widgets (< 500 rader).
// Ren ESM utan .innerHTML-tilldelning eller cirkulära beroenden.

import {
 computePomodoroDisplay,
 computeStopwatchDisplay,
 createCountdownToken,
 createTimerToken,
 createWidgetId,
 parseCountdownToken,
 parsePomodoroToken,
 parseStopwatchToken,
 parseTimerToken
} from './liveWidgetClock.mjs';
import {
 RAG_STATES,
 computeCoinDisplay,
 computeCounterDisplay,
 computeRagDisplay,
 computeRatingDisplay,
 computeWheelDisplay,
 parseCoinToken,
 parseCounterToken,
 parseDiceToken,
 parsePickToken,
 parsePollToken,
 parseRagToken,
 parseRatingToken,
 parseStatusToken,
 parseWheelToken
} from './liveWidgetInteractive.mjs';
import {
 DECISION_STATUSES,
 computeApproveDisplay,
 computeCheckinDisplay,
 computeDecisionDisplay,
 computeGoalDisplay,
 computeTodoDisplay,
 computeViewDisplay,
 parseApproveToken,
 parseCheckinToken,
 parseDecisionToken,
 parseGoalToken,
 parseQrToken,
 parseTodoToken,
 parseViewToken
} from './liveWidgetWorkspace.mjs';

const escHtml = s =>
 String(s ?? '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');

export const SLASH_WIDGET_CATEGORIES = Object.freeze(['Tid & Fokus', 'Uppgifter & Beslut', 'Närvaro & Omröstning', 'Slump & Lek', 'Smarta Vyer & Mål']);

const REGISTERED_MUSTACHE_PREFIXES = new Set(
 'timer,countdown,nedräkning,nedrakning,dice,tärning,tarning,slider,edit,chart,diagram,minichart,sparkline,todo,attgöra,attgora,beslut,decision,checka-in,checkain,checkin,mål,mal,goal,vy,view,räknare,raknare,counter,betyg,rating,slantsingling,coin,hjul,wheel,trafikljus,rag,tidtagning,stopwatch,pomodoro,fokus,signera,approve,godkänn,godkann'.split(
  ','
 )
);

export const WORKFLOW_CHIP_ICONS = Object.freeze({
 todo: '☑',
 decision: '⚖',
 checkin: '📍',
 goal: '🎯',
 view: '🔎',
 counter: '🔢',
 rating: '★',
 coin: '🪙',
 wheel: '🎡',
 rag: '🚦',
 stopwatch: '⏱',
 pomodoro: '🍅',
 approve: '✍'
});

/** Kontrollerar om ett inre `{{...}}`-uttryck börjar med ett registrerat widgetprefix. */
export function isRegisteredWidgetInner(inner) {
 const trimmed = String(inner ?? '').trim();
 if (!trimmed) return false;
 const head = trimmed.split(/[:#\s]/)[0].toLowerCase();
 return REGISTERED_MUSTACHE_PREFIXES.has(head) || /^\d{0,2}d\d+$/i.test(head);
}

/** Deterministisk tecken-för-tecken djup-räknande skanner för `{{...}}` (balanserar nästade `{{...}}` och `"..."`). */
export function scanBalancedMustacheSpans(text) {
 const str = String(text ?? '');
 const spans = [];
 let i = 0;
 while (i < str.length) {
  if (str[i] === '{' && str[i + 1] === '{') {
   const start = i;
   let depth = 1;
   let inQuotes = false;
   i += 2;
   while (i < str.length && depth > 0) {
    const ch = str[i];
    if (ch === '\\' && inQuotes) i += 2;
    else if (ch === '"') {
     inQuotes = !inQuotes;
     i += 1;
    } else if (!inQuotes && ch === '{' && str[i + 1] === '{') {
     depth += 1;
     i += 2;
    } else if (!inQuotes && ch === '}' && str[i + 1] === '}') {
     depth -= 1;
     i += 2;
    } else i += 1;
   }
   if (depth === 0) spans.push({start, end: i, raw: str.slice(start, i), inner: str.slice(start + 2, i - 2).trim()});
  } else i += 1;
 }
 return spans;
}

const BRACKET_OR_AT_RE =
 /^\[\[ref:(?:entra|konst|const|ark|stream|msg):[^\]]+\]\](?:\.[A-Za-zÅÄÖåäö0-9_-]+)*|^\[\[link:[^:\]]+:[^\]]+\]\]|^\[\[img:[^\]]+\]\]|^\[\[(?:timer|status|poll|countdown|pick|progress|qr):[^\]]+\]\]|^\[@[A-Za-zÅÄÖåäö_][A-Za-z0-9ÅÄÖåäö_.-]*\]|^@(?:konst|const|stream)\.[a-zA-ZåäöÅÄÖ_](?:[a-zA-Z0-9åäöÅÄÖ_:-]|(?:\.(?=[a-zA-Z0-9åäöÅÄÖ_:-])))*|^@hh:mm(?::ss)?(?![A-Za-z0-9ÅÄÖåäö_:-])|^@[A-Za-zÅÄÖåäö_](?:[a-zA-Z0-9ÅÄÖåäö_-]|(?:\.(?=[a-zA-Z0-9ÅÄÖåäö_:-])))*/i;

/** Skannar blandad text deterministiskt till balanserade `{{...}}`, `[[...]]`, `[@...]` och `@...`-tokens (0 ReDoS). */
export function scanConceptTokens(text) {
 const str = String(text ?? '');
 if (!str) return [];
 const out = [];
 let i = 0;
 while (i < str.length) {
  const ch = str[i];
  if (ch === '{' && str[i + 1] === '{') {
   const sub = scanBalancedMustacheSpans(str.slice(i));
   if (sub.length > 0 && sub[0].start === 0) {
    out.push({start: i, end: i + sub[0].end, raw: sub[0].raw});
    i += sub[0].end;
    continue;
   }
  }
  if (ch === '[' || ch === '@') {
   if (ch === '@' && i > 0 && /[A-Za-z0-9ÅÄÖåäö_.]/.test(str[i - 1])) {
    i += 1;
    continue;
   }
   const m = str.slice(i).match(BRACKET_OR_AT_RE);
   if (m) {
    out.push({start: i, end: i + m[0].length, raw: m[0]});
    i += m[0].length;
    continue;
   }
  }
  i += 1;
 }
 return out;
}

/** Tolkar valfri av de 22 live-widgets (`[[...]]`, `{{...}}`, `@timer`, `@online`). */
export function parseLiveWidgetToken(rawToken, opts = {}) {
 const raw = String(rawToken ?? '').trim();
 if (!raw) return null;
 const now = Number.isFinite(Number(opts.now)) ? Number(opts.now) : Date.now();
 const scopeId = String(opts.scopeId || '');
 if (/^@online$/i.test(raw)) return {kind: 'online', id: 'online', raw};
 if (/^\[\[progress(?::[^\]]*)?\]\]$/i.test(raw)) return {kind: 'progress', id: 'progress:doc', raw};
 return (
  parseDiceToken(raw, {scopeId}) ||
  parseStopwatchToken(raw, {scopeId}) ||
  parsePomodoroToken(raw, {scopeId}) ||
  parseCounterToken(raw, {scopeId}) ||
  parseRatingToken(raw, {scopeId}) ||
  parseCoinToken(raw, {scopeId}) ||
  parseWheelToken(raw, {scopeId}) ||
  parseRagToken(raw, {scopeId}) ||
  parseTodoToken(raw, {scopeId}) ||
  parseDecisionToken(raw, {scopeId}) ||
  parseCheckinToken(raw, {scopeId}) ||
  parseGoalToken(raw, {scopeId}) ||
  parseViewToken(raw, {scopeId}) ||
  parseApproveToken(raw, {scopeId}) ||
  (parseTimerToken(raw, now, {scopeId}) ? {kind: 'timer', ...parseTimerToken(raw, now, {scopeId}), raw} : null) ||
  (parseCountdownToken(raw, now, {scopeId}) ? {kind: 'countdown', ...parseCountdownToken(raw, now, {scopeId}), raw} : null) ||
  (parseStatusToken(raw) ? {kind: 'status', ...parseStatusToken(raw), raw} : null) ||
  (parsePollToken(raw) ? {kind: 'poll', ...parsePollToken(raw), raw} : null) ||
  (parsePickToken(raw) ? {kind: 'pick', ...parsePickToken(raw), raw} : null) ||
  (parseQrToken(raw, opts) ? {kind: 'qr', id: 'qr', ...parseQrToken(raw, opts), raw} : null)
 );
}

const CATS = SLASH_WIDGET_CATEGORIES;
/** @type {ReadonlyArray<[string, string, number, string, string, string, string, string, (arg?: string) => string]>} */
const CATALOG_ROWS = [
 ['timer', 'lww-state', 0, '⏱', '/timer', 'Nedräkningstimer', 't.ex. /timer 5m Paus', 'timer', a => createTimerToken(a || '5m')],
 [
  'stopwatch',
  'lww-state',
  0,
  '⏱',
  '/tidtagning',
  'Tidtagarur',
  'Uppräknande tidtagning',
  'stopwatch,tidtagare',
  a => (a ? `{{tidtagning:${a}}}` : '{{tidtagning}}')
 ],
 [
  'pomodoro',
  'lww-state',
  0,
  '🍅',
  '/pomodoro',
  'Fokustimer (25/5)',
  'Fokus- och pauscykler',
  'fokus,focus',
  a => (a ? `{{pomodoro:${a}}}` : '{{pomodoro:25/5}}')
 ],
 [
  'countdown',
  'lww-state',
  0,
  '⏳',
  '/countdown',
  'Nedräkning till datum/tid',
  't.ex. 2026-12-24',
  'nedräkning,nedrakning',
  a => createCountdownToken(a || '17:00') || `[[countdown:${createWidgetId('cd')}|17:00]]`
 ],
 ['todo', 'lww-state', 1, '☑', '/todo', 'Uppgift (!@person)', '2-vägs synkad uppgift', 'attgöra,attgora,uppgift', a => `{{todo:${a || 'Ny uppgift !@Anna'}}}`],
 ['decision', 'lww-state', 1, '⚖', '/beslut', 'Beslutsbricka', 'Föreslaget → Beslutat', 'decision', a => `{{beslut:${a || 'Vi kör alternativ B'}}}`],
 ['status', 'lww-state', 1, '●', '/status', 'Statusbricka', 'Pågår · Blockerad · Klar', 'status', a => `[[status:${createWidgetId('st')}|${a || 'Pågår'}]]`],
 [
  'approve',
  'per-actor-map',
  1,
  '✍',
  '/signera',
  'Godkännande & signatur',
  'Signering kopplad till Gällande',
  'approve,godkänn,godkann',
  a => `{{signera:${a || '@Eva; Godkänn'}}}`
 ],
 ['rag', 'lww-state', 1, '🚦', '/trafikljus', 'Grön / Gul / Röd', 'Risk- och hälsostatus', 'rag,risk', a => (a ? `{{trafikljus:${a}}}` : '{{trafikljus}}')],
 [
  'checkin',
  'per-actor-map',
  2,
  '📍',
  '/checka-in',
  'Närvaro & incheckning',
  '1-klicks närvaro för event',
  'checkin,närvaro',
  a => `{{checka-in:${a || 'Kontorsaktivitet'}}}`
 ],
 [
  'poll',
  'per-actor-map',
  2,
  '📊',
  '/poll',
  'Snabbomröstning',
  '👍 · 🤔 · ✋',
  'omröstning,omrostning',
  a => `[[poll:${createWidgetId('pl')}|${a || '👍|🤔|✋'}]]`
 ],
 ['rating', 'per-actor-map', 2, '★', '/betyg', 'Stjärnbetyg (1..5)', 'Per-aktör betyg & snitt', 'rating,stjärnor', a => `{{betyg:${a || '1..5'}}}`],
 ['progress', 'stateless', 2, '✅', '/progress', 'Dokumentprogress', 'Klara / totalt', 'framsteg', () => '[[progress:doc]]'],
 ['qr', 'stateless', 2, '▣', '/qr', 'QR-kod', 'Skanningsbar rumslänk', 'qr', () => '[[qr:room|Skanna för att gå med]]'],
 ['dice', 'seeded-atomic', 3, '🎲', '/tärning', 'Interaktiv tärning', '{{dice}} eller {{2d6}}', 'dice,tarning', a => (a ? `{{${a}}}` : '{{dice}}')],
 [
  'coin',
  'seeded-atomic',
  3,
  '🪙',
  '/slantsingling',
  'Krona eller Klave',
  'Seed-skyddad slantsingling',
  'coin,krona',
  a => (a ? `{{slantsingling:${a}}}` : '{{slantsingling}}')
 ],
 ['wheel', 'seeded-atomic', 3, '🎡', '/hjul', 'Snurrhjul', 't.ex. {{hjul:Pizza; Sushi; Tacos}}', 'wheel,snurra', a => `{{hjul:${a || 'Pizza; Sushi; Tacos'}}}`],
 ['pick', 'seeded-atomic', 3, '🎲', '/slumpa', 'Slumpa deltagare', 'Välj slumpmässigt', 'pick', () => `[[pick:${createWidgetId('pk')}|room]]`],
 [
  'goal',
  'stateless',
  4,
  '🎯',
  '/mål',
  'Levande DSL-målbricka',
  't.ex. #Friskvård 2026 | mål 10',
  'mal,goal',
  a => `{{mål:${a || '#Friskvård 2026 | mål 10'}}}`
 ],
 [
  'view',
  'stateless',
  4,
  '🔎',
  '/vy',
  'Inbäddad Smart Vy',
  'Zero-Leak Concept-DSL vy',
  'view,lins',
  a => `{{vy:${a || 'typ:beslut status:öppen | visa kort'}}}`
 ],
 [
  'counter',
  'commutative-delta',
  4,
  '🔢',
  '/räknare',
  'Klickbar +/- räknare',
  'Kommutativ deltaräknare',
  'raknare,counter',
  a => `{{räknare:${a || 'Kaffe; 0; steg:1'}}}`
 ]
];

export const LIVE_WIDGET_CATALOG = Object.freeze(
 CATALOG_ROWS.map(([kind, crdtClass, catIdx, icon, trigger, title, detail, aliasesStr, createDefaultToken]) => ({
  kind,
  crdtClass,
  category: CATS[catIdx],
  icon,
  trigger,
  label: `${trigger} · ${title}`,
  detail,
  aliases: aliasesStr.split(','),
  createDefaultToken
 }))
);

/** Returnerar kategoriserad svensk `/`-katalog för samtliga 8 appar. */
export function buildSlashWidgetCatalog({query = ''} = {}) {
 const q = String(query || '')
  .trim()
  .toLowerCase();
 return LIVE_WIDGET_CATALOG.filter(
  it =>
   !q ||
   it.trigger.toLowerCase().includes(q) ||
   it.label.toLowerCase().includes(q) ||
   it.detail.toLowerCase().includes(q) ||
   it.category.toLowerCase().includes(q) ||
   it.aliases.some(a => a.toLowerCase().includes(q))
 ).map(it => ({
  kind: `widget-${it.kind}`,
  category: it.category,
  trigger: it.trigger,
  label: it.label,
  detail: `${it.category} · ${it.detail}`,
  icon: it.icon,
  aliases: it.aliases,
  insertText: it.createDefaultToken(''),
  createInsertText: () => it.createDefaultToken('')
 }));
}

export const WORKFLOW_SLASH_MODES = new Set([
 '/todo',
 '/beslut',
 '/checka-in',
 '/mål',
 '/vy',
 '/räknare',
 '/betyg',
 '/slantsingling',
 '/hjul',
 '/trafikljus',
 '/tidtagning',
 '/pomodoro',
 '/signera',
 '/tärning'
]);

/** Bygger `/<widget> <args>`-förslag i `refPicker`. */
export function buildWorkflowSlashSuggestions(mode, rawQuery) {
 const entry = LIVE_WIDGET_CATALOG.find(it => it.trigger === mode);
 if (!entry) return [];
 const q = String(rawQuery || '').trim();
 return [
  {
   kind: `widget-${entry.kind}`,
   label: `${entry.icon} ${q ? `${entry.trigger.slice(1)}: ${q}` : entry.label}`,
   detail: `${entry.category} · ${entry.detail}`,
   insertText: entry.createDefaultToken(q),
   createInsertText: () => entry.createDefaultToken(q)
  }
 ];
}

/** Klassificerar de 12 nya arbetsflödeswidgetarna till ConceptChip. */
export function classifyWorkflowWidgetChip(raw, {getWidgetState = null, getRoomContext = null, widgetScope = '', now = Date.now()} = {}) {
 const parsed = parseLiveWidgetToken(raw, {scopeId: widgetScope, now});
 if (!parsed || !WORKFLOW_CHIP_ICONS[parsed.kind]) return null;
 const ctx = typeof getRoomContext === 'function' ? getRoomContext() || {} : getRoomContext || {};
 const readState = id => {
  if (typeof getWidgetState === 'function') {
   const ws = getWidgetState(id, now);
   if (ws) return ws;
  } else if (getWidgetState && typeof getWidgetState === 'object' && getWidgetState[id]) return getWidgetState[id];
  const map = ctx?.widgets ?? ctx?.liveWidgets ?? ctx?.doc?.liveWidgets;
  return map && typeof map === 'object' ? map[id] || null : null;
 };
 const wState = parsed.id ? readState(parsed.id) : null;
 const actorId = String(ctx?.actorId || ctx?.actor?.id || '').trim();
 const dispByKind = {
  todo: () => computeTodoDisplay(parsed, wState),
  decision: () => computeDecisionDisplay(parsed, wState),
  checkin: () => computeCheckinDisplay(parsed, wState, actorId),
  goal: () => computeGoalDisplay(parsed, wState, ctx),
  view: () => computeViewDisplay(parsed, ctx),
  counter: () => computeCounterDisplay(parsed, wState),
  rating: () => computeRatingDisplay(parsed, wState, actorId),
  coin: () => computeCoinDisplay(parsed, wState),
  wheel: () => computeWheelDisplay(parsed, wState),
  rag: () => computeRagDisplay(parsed, wState),
  stopwatch: () => computeStopwatchDisplay(parsed, wState, now),
  pomodoro: () => computePomodoroDisplay(parsed, wState, now),
  approve: () => computeApproveDisplay(parsed, wState)
 };
 const d = /** @type {Record<string, any>} */ (dispByKind[parsed.kind]?.() || {});
 return {
  kind: parsed.kind,
  raw,
  id: parsed.id,
  done: Boolean(d.done ?? d.decided ?? d.isFullySigned),
  running: Boolean(d.running),
  rolled: Boolean(d.flipped),
  status: d.status || d.state,
  statusKey: typeof d.state === 'string' ? d.state.toLowerCase() : undefined,
  count: d.count,
  value: d.value ?? d.average ?? d.current,
  step: d.step,
  min: d.min,
  max: d.max,
  options: d.options,
  winner: d.winner ? {name: d.winner} : null,
  display: d.display || '',
  plain: d.display || '',
  meta: {...parsed, state: wState, disp: d}
 };
}

/** Renderar valfri av de 12 nya widgetarna till läsbar svensk klartext. */
export function renderWorkflowWidgetPlainText(raw, ctx = {}) {
 const chip = classifyWorkflowWidgetChip(raw, {
  getWidgetState: ctx?.getWidgetState || ctx?.widgets || ctx?.liveWidgets || ctx?.doc?.liveWidgets || null,
  getRoomContext: ctx,
  widgetScope: ctx?.widgetScope || '',
  now: Number.isFinite(Number(ctx?.now)) ? Number(ctx.now) : Date.now()
 });
 return chip ? chip.plain || chip.display : null;
}

const BADGE_BY_KIND = {
 todo: 'UPPGIFT · ACTION',
 decision: 'BESLUT',
 checkin: 'NÄRVARO · CHECKA IN',
 goal: 'LIVE-MÅL',
 view: 'SMART VY · LINS',
 counter: 'RÄKNARE (DELTA)',
 rating: 'BETYG',
 coin: 'SLANTSINGLING',
 wheel: 'SNURRHJUL',
 rag: 'TRAFIKLJUS · HÄLSA',
 stopwatch: 'TIDTAGNING',
 pomodoro: 'POMODORO · FOKUS',
 approve: 'GODKÄNNANDE'
};

const hcBtn = (act, label, cls = 'c-hc-btn', val = '') =>
 `<button type="button" class="${cls}" data-hc-wf-act="${act}"${val !== '' ? ` data-hc-wf-val="${escHtml(val)}"` : ''}>${label}</button>`;

/** Bygger hovringskortsdelar för de 12 nya arbetsflödeswidgetarna. */
export function buildWorkflowHoverCardParts(info, {editable, pollVotable, onWidgetAction}) {
 if (!info || !WORKFLOW_CHIP_ICONS[info.kind]) return null;
 const d = info.meta?.disp || {};
 let [primaryBtn, viewsHtml] = ['', ''];
 const canAct = Boolean(onWidgetAction);
 if (info.kind === 'todo' && editable && canAct) primaryBtn = hcBtn('toggle', d.done ? '↺ Öppna igen' : '✓ Klarmarkera', 'c-hc-btn primary');
 else if (info.kind === 'decision' && editable && canAct)
  viewsHtml = `<div class="c-hc-views">${DECISION_STATUSES.map(st => hcBtn('set', escHtml(st), `c-hc-view-btn${d.status === st ? ' is-active' : ''}`, st)).join('')}</div>`;
 else if (info.kind === 'checkin' && pollVotable && canAct)
  primaryBtn = hcBtn('toggle', d.myCheckedIn ? '✓ Incheckad (avbryt)' : '📍 Checka in', 'c-hc-btn primary');
 else if (info.kind === 'counter' && editable && canAct)
  primaryBtn = `${hcBtn('decrement', `-${d.step || 1}`)}${hcBtn('increment', `+${d.step || 1}`, 'c-hc-btn primary')}`;
 else if (info.kind === 'rating' && pollVotable && canAct) {
  const btns = [];
  for (let s = d.min ?? 1; s <= (d.max ?? 5); s++) btns.push(hcBtn('rate', `★ ${s}`, `c-hc-view-btn${d.myRating === s ? ' is-active' : ''}`, String(s)));
  viewsHtml = `<div class="c-hc-views">${btns.join('')}</div>`;
 } else if (info.kind === 'coin' && pollVotable && canAct) primaryBtn = hcBtn('flip', '🪙 Singla slant', 'c-hc-btn primary');
 else if (info.kind === 'wheel' && pollVotable && canAct) primaryBtn = hcBtn('spin', '🎡 Snurra', 'c-hc-btn primary');
 else if (info.kind === 'rag' && editable && canAct)
  viewsHtml = `<div class="c-hc-views">${RAG_STATES.map((st, idx) => hcBtn('set', escHtml(st), `c-hc-view-btn${d.level === idx + 1 ? ' is-active' : ''}`, String(idx + 1))).join('')}</div>`;
 else if ((info.kind === 'stopwatch' || info.kind === 'pomodoro') && editable && canAct)
  primaryBtn = `${hcBtn(d.running ? 'pause' : 'start', d.running ? '⏸ Pausa' : '▶ Starta', 'c-hc-btn primary')}${hcBtn('reset', '↺')}`;
 else if (info.kind === 'approve' && editable && canAct) primaryBtn = hcBtn('approve', '✍ Signera', 'c-hc-btn primary');
 return {headerBadge: BADGE_BY_KIND[info.kind] || 'WIDGET', titleText: info.display || info.plain || '', metaLines: [], primaryBtn, viewsHtml};
}
