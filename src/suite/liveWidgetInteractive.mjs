// Interaktiva, slump-, röstnings- och räknar-widgets för Concept-sviten (< 500 rader).
// Ren, deterministisk ESM utan DOM-beroenden eller .innerHTML.

import {hashWidgetKey, splitMustacheParams} from './liveWidgetClock.mjs';

export const STATUS_STATES = Object.freeze(['Pågår', 'Blockerad', 'Klar', 'Beslutad']);
export const DEFAULT_POLL_OPTIONS = Object.freeze(['👍', '🤔', '✋']);
export const RAG_STATES = Object.freeze(['Grön', 'Gul', 'Röd']);

function createSeededRng(seed) {
 if (typeof seed === 'function') return seed;
 if (seed !== undefined && seed !== null && seed !== '') {
  let h = 2166136261;
  const txt = String(seed);
  for (let i = 0; i < txt.length; i++) {
   h ^= txt.charCodeAt(i);
   h = Math.imul(h, 16777619);
  }
  let state = h >>> 0 || 123456789;
  return () => {
   state = (Math.imul(state ^ (state >>> 15), 2246822507) + 3266489917) >>> 0;
   return state / 4294967296;
  };
 }
 return () => {
  if (typeof globalThis.crypto?.getRandomValues === 'function') {
   const buf = new Uint32Array(1);
   globalThis.crypto.getRandomValues(buf);
   return buf[0] / 4294967296;
  }
  return Math.random();
 };
}

function seededFraction(seed) {
 if (typeof seed === 'number' && Number.isFinite(seed) && seed >= 0 && seed < 1) return seed;
 const v = Number(createSeededRng(seed)()) || 0;
 return Math.min(0.999999999, Math.max(0, v));
}

function extractTagSuffix(raw) {
 const m = String(raw || '').match(/#([A-Za-z0-9_-]+)\s*$/);
 return m ? {clean: raw.slice(0, m.index).trim(), tag: m[1].trim()} : {clean: String(raw || '').trim(), tag: ''};
}

function scopedId(kind, scopeId, key) {
 const cleanScope = String(scopeId || '').trim();
 return cleanScope ? `${kind}:${cleanScope}:${key}` : `${kind}:${key}`;
}

/** Tolkar inline-tärning som `{{dice}}`, `{{tärning}}`, `{{d20}}`, `{{2d6}}`, `{{dice:2d6#roll1}}`. */
export function parseDiceToken(rawToken, {scopeId = ''} = {}) {
 const str = String(rawToken ?? '').trim();
 const m = str.match(/^\{\{\s*(dice|tärning|tarning|\d{0,2}d\d+)(?:\s*:\s*([^#}]+))?(?:\s*#\s*([A-Za-z0-9_-]+))?\s*\}\}$/i);
 if (!m) return null;
 const head = m[1].toLowerCase();
 const arg = String(m[2] || '')
  .trim()
  .toLowerCase();
 const tag = String(m[3] || '').trim();
 let [count, sides] = [1, 6];
 const specSrc = arg || (head.includes('d') && !head.startsWith('dice') ? head : '');
 if (specSrc) {
  const dm = specSrc.match(/^(\d{0,2})d(\d+)$/i);
  const numM = specSrc.match(/^(\d+)$/);
  if (dm) [count, sides] = [dm[1] ? Number(dm[1]) : 1, Number(dm[2])];
  else if (numM) sides = Number(numM[1]);
  else return null;
 }
 count = Math.max(1, Math.min(12, Math.floor(count) || 1));
 sides = Math.max(2, Math.min(1000, Math.floor(sides) || 6));
 const spec = `${count > 1 ? count : ''}d${sides}`;
 const cleanScope = String(scopeId || '').trim();
 const id = tag ? scopedId('dice', cleanScope, tag) : cleanScope ? `dice:${cleanScope}` : `dice:${spec}`;
 return {kind: 'dice', id, count, sides, spec, tag, raw: str};
}

/** Slår `count` tärningar med `sides` sidor (stöder valfritt deterministiskt `seed`). */
export function rollDiceValues({count = 1, sides = 6, seed = undefined} = {}) {
 const n = Math.max(1, Math.min(12, Math.floor(Number(count) || 1)));
 const s = Math.max(2, Math.min(1000, Math.floor(Number(sides) || 6)));
 const rng = createSeededRng(seed);
 const rolls = [];
 for (let i = 0; i < n; i++) {
  const u = Math.min(0.999999999, Math.max(0, Number(rng()) || 0));
  rolls.push(1 + Math.floor(u * s));
 }
 return {count: n, sides: s, rolls, total: rolls.reduce((a, b) => a + b, 0)};
}

const D6_PIP_SPECS = {
 1: '7,7',
 2: '4.2,4.2|9.8,9.8',
 3: '4.2,4.2|7,7|9.8,9.8',
 4: '4.2,4.2|9.8,4.2|4.2,9.8|9.8,9.8',
 5: '4.2,4.2|9.8,4.2|7,7|4.2,9.8|9.8,9.8',
 6: '4.4,3.8|4.4,7|4.4,10.2|9.6,3.8|9.6,7|9.6,10.2'
};

/** Renderar en skarp liten SVG-tärningsikon för d6-prickar eller siffertärning. */
export function renderDiceFaceSvg(value, sides = 6) {
 const val = Number(value);
 const hasVal = Number.isFinite(val) && val > 0;
 const s = Math.max(2, Math.floor(Number(sides) || 6));
 if (s === 6 && hasVal && val >= 1 && val <= 6) {
  const pips = D6_PIP_SPECS[val]
   .split('|')
   .map(pt => pt.split(','))
   .map(([cx, cy]) => `<circle cx="${cx}" cy="${cy}" r="1.25" fill="currentColor"/>`)
   .join('');
  return `<svg class="c-dice-svg" viewBox="0 0 14 14" width="14" height="14" aria-hidden="true"><rect x="1" y="1" width="12" height="12" rx="2.6" fill="none" stroke="currentColor" stroke-width="1.35"/>${pips}</svg>`;
 }
 const label = hasVal ? String(val) : '?';
 const fontSize = label.length >= 3 ? '5.2' : label.length === 2 ? '6.4' : '7.4';
 return `<svg class="c-dice-svg" viewBox="0 0 14 14" width="14" height="14" aria-hidden="true"><rect x="1" y="1" width="12" height="12" rx="2.6" fill="none" stroke="currentColor" stroke-width="1.35"/><text x="7" y="9.6" text-anchor="middle" font-size="${fontSize}" font-weight="700" fill="currentColor" font-family="inherit">${label}</text></svg>`;
}

/** Beräknar visning och SVG för `{{dice}}` utifrån `parsed` + sparat `widgetState`. */
export function computeDiceDisplay(parsed, widgetState) {
 const count = parsed?.count || 1;
 const sides = parsed?.sides || 6;
 const spec = parsed?.spec || `${count > 1 ? count : ''}d${sides}`;
 const rolls = Array.isArray(widgetState?.rolls) && widgetState.rolls.length ? widgetState.rolls.map(Number).filter(Number.isFinite) : null;
 const total = rolls ? rolls.reduce((a, b) => a + b, 0) : Number.isFinite(Number(widgetState?.total)) ? Number(widgetState.total) : null;
 const rolled = total !== null;
 const display = !rolled ? `Slå ${spec}` : rolls && rolls.length > 1 ? `${total} (${rolls.join('+')})` : String(total);
 const plain = rolled ? String(total) : spec;
 const faceValue = rolled && rolls?.length === 1 ? rolls[0] : total;
 return {
  rolled,
  rolls,
  total,
  count,
  sides,
  spec,
  display,
  plain,
  faceSvg: renderDiceFaceSvg(faceValue, sides),
  faceKey: `${rolled ? faceValue : 'q'}:${sides}`,
  rollCount: Number(widgetState?.rollCount) || 0,
  history: Array.isArray(widgetState?.history) ? widgetState.history : []
 };
}

/** Cyklar status i ordningen Pågår -> Blockerad -> Klar -> Beslutad -> Pågår. */
export function nextStatusState(cur) {
 const low = String(cur || '')
  .trim()
  .toLowerCase();
 const idx = STATUS_STATES.findIndex(s => s.toLowerCase() === low);
 return idx < 0 ? STATUS_STATES[0] : STATUS_STATES[(idx + 1) % STATUS_STATES.length];
}

/** Tolkar `[[status:<id>|<state>|<label>]]`. */
export function parseStatusToken(rawToken) {
 const m = String(rawToken || '')
  .trim()
  .match(/^\[\[status:([^|\]]+)(?:\|([^|\]]*))?(?:\|([^\]]*))?\]\]$/i);
 if (!m) return null;
 const rawState = String(m[2] || '').trim();
 const matched = STATUS_STATES.find(s => s.toLowerCase() === rawState.toLowerCase());
 return {id: m[1].trim(), initialState: matched || STATUS_STATES[0], label: String(m[3] || '').trim()};
}

/** Tolkar `[[poll:<id>|<opt1>|<opt2>...]]`. */
export function parsePollToken(rawToken) {
 const m = String(rawToken || '')
  .trim()
  .match(/^\[\[poll:([^|\]]+)(?:\|([^\]]*))?\]\]$/i);
 if (!m) return null;
 const rawOpts = String(m[2] || '')
  .split('|')
  .map(s => s.trim())
  .filter(Boolean);
 return {id: m[1].trim(), options: rawOpts.length > 0 ? rawOpts : [...DEFAULT_POLL_OPTIONS]};
}

/** Beräknar röstantal per alternativ och aktuell aktörs röst. */
export function computePollDisplay(pollInfo, widgetState, actorId = '') {
 const options = Array.isArray(pollInfo?.options) && pollInfo.options.length > 0 ? pollInfo.options : [...DEFAULT_POLL_OPTIONS];
 const votes = widgetState?.votes && typeof widgetState.votes === 'object' ? widgetState.votes : {};
 const counts = new Array(options.length).fill(0);
 for (const v of Object.values(votes)) {
  const idx = Number(v);
  if (Number.isInteger(idx) && idx >= 0 && idx < options.length) counts[idx] += 1;
 }
 const rawActorVote = actorId && Object.hasOwn(votes, actorId) ? Number(votes[actorId]) : null;
 const myVote = rawActorVote !== null && Number.isInteger(rawActorVote) && rawActorVote >= 0 && rawActorVote < options.length ? rawActorVote : null;
 return {id: pollInfo?.id || '', options, counts, myVote, totalVotes: counts.reduce((a, b) => a + b, 0), votes};
}

/** Tolkar `[[pick:<id>|<mode>|<label>]]`. */
export function parsePickToken(rawToken) {
 const m = String(rawToken || '')
  .trim()
  .match(/^\[\[pick:([^|\]]+)(?:\|([^|\]]*))?(?:\|([^\]]*))?\]\]$/i);
 return m ? {id: m[1].trim(), mode: String(m[2] || 'room').trim() || 'room', label: String(m[3] || '').trim()} : null;
}

/** Slumpar fram en deltagare deterministiskt vid seed/rng eller kryptografisk slump. */
export function pickRandomParticipant(candidates = [], seedOrRng = undefined) {
 const normalized = [];
 const seen = new Set();
 for (const item of Array.isArray(candidates) ? candidates : []) {
  if (!item) continue;
  const name = typeof item === 'string' ? item.trim() : String(item.displayName || item.name || item.handle || item.id || '').trim();
  if (!name) continue;
  const id = typeof item === 'string' ? name : String(item.id || item.handle || name).trim() || name;
  const key = `${id}::${name}`.toLowerCase();
  if (seen.has(key)) continue;
  seen.add(key);
  normalized.push({id, name});
 }
 if (!normalized.length) return null;
 const idx =
  typeof seedOrRng === 'number' && Number.isFinite(seedOrRng) && (seedOrRng < 0 || seedOrRng >= 1 || seedOrRng === 0)
   ? Math.abs(Math.floor(seedOrRng)) % normalized.length
   : Math.floor(seededFraction(seedOrRng) * normalized.length);
 return normalized[idx];
}

/** Tolkar `{{räknare:Kaffe; 0; steg:1}}` / `{{counter:...}}` (kommutativ delta). */
export function parseCounterToken(rawToken, {scopeId = ''} = {}) {
 const str = String(rawToken ?? '').trim();
 const m = str.match(/^\{\{\s*(räknare|raknare|counter)(?:\s*:\s*([\s\S]*?))?\s*\}\}$/i);
 if (!m) return null;
 const {clean, tag} = extractTagSuffix(m[2] || '');
 let [label, initial, step] = ['', 0, 1];
 for (const part of splitMustacheParams(clean)) {
  const stepM = part.match(/^(?:steg|step)\s*[:=]\s*(-?\d+(?:[.,]\d+)?)$/i);
  const numM = !stepM ? part.match(/^(-?\d+(?:[.,]\d+)?)$/) : null;
  if (stepM) {
   const n = Number(stepM[1].replace(',', '.'));
   if (Number.isFinite(n) && n !== 0) step = Math.abs(n);
  } else if (numM) {
   const n = Number(numM[1].replace(',', '.'));
   if (Number.isFinite(n)) initial = n;
  } else if (!label) label = part;
 }
 return {kind: 'counter', id: scopedId('counter', scopeId, tag || (label ? hashWidgetKey(label) : 'default')), label, initial, step, tag, raw: str};
}

/** Beräknar visning och delta för `{{räknare:...}}`. */
export function computeCounterDisplay(parsed, state) {
 const baseValue = Number.isFinite(Number(state?.baseValue)) ? Number(state.baseValue) : Number(parsed?.initial || 0);
 const actorDeltas = state?.actorDeltas && typeof state.actorDeltas === 'object' ? state.actorDeltas : {};
 const summed = Object.values(actorDeltas).reduce((acc, v) => acc + (Number(v) || 0), 0);
 const totalDelta = Number.isFinite(Number(state?.totalDelta)) ? Number(state.totalDelta) : summed;
 const value = Number.isFinite(Number(state?.value)) ? Number(state.value) : baseValue + totalDelta;
 const step = Number.isFinite(Number(state?.step)) ? Number(state.step) : Number(parsed?.step || 1);
 const label = String(state?.label || parsed?.label || '').trim();
 return {value, baseValue, totalDelta, step, label, display: label ? `${label}: ${value}` : String(value), actorDeltas};
}

/** Tolkar `{{betyg:1..5}}` / `{{rating:Titel; 1..5}}`. */
export function parseRatingToken(rawToken, {scopeId = ''} = {}) {
 const str = String(rawToken ?? '').trim();
 const m = str.match(/^\{\{\s*(betyg|rating)(?:\s*:\s*([\s\S]*?))?\s*\}\}$/i);
 if (!m) return null;
 const {clean, tag} = extractTagSuffix(m[2] || '');
 let [min, max, label] = [1, 5, ''];
 for (const part of splitMustacheParams(clean)) {
  const rng = part.match(/^(\d+)\s*\.\.\s*(\d+)$/);
  if (rng) [min, max] = [Math.max(0, Math.min(99, Number(rng[1]))), Math.max(Number(rng[1]) + 1, Math.min(100, Number(rng[2])))];
  else if (!label) label = part;
 }
 return {
  kind: 'rating',
  id: scopedId('rating', scopeId, tag || (label ? hashWidgetKey(`${label}:${min}..${max}`) : `s${min}_${max}`)),
  min,
  max,
  label,
  tag,
  raw: str
 };
}

/** Beräknar medelvärde, fördelning och aktörens betyg för `{{betyg:...}}`. */
export function computeRatingDisplay(parsed, state, actorId = '') {
 const min = Number.isFinite(Number(state?.min)) ? Number(state.min) : Number(parsed?.min ?? 1);
 const max = Number.isFinite(Number(state?.max)) ? Number(state.max) : Number(parsed?.max ?? 5);
 const ratings = state?.ratings && typeof state.ratings === 'object' ? state.ratings : {};
 const values = Object.values(ratings)
  .map(Number)
  .filter(n => Number.isFinite(n) && n >= min && n <= max);
 const average = values.length > 0 ? Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 100) / 100 : 0;
 const rawMine = actorId && Object.hasOwn(ratings, actorId) ? Number(ratings[actorId]) : null;
 const label = String(state?.label || parsed?.label || '').trim();
 const scoreTxt = values.length > 0 ? `${average}/${max} (${values.length})` : `–/${max}`;
 return {
  min,
  max,
  count: values.length,
  average,
  values,
  myRating: rawMine !== null && Number.isFinite(rawMine) ? rawMine : null,
  ratings,
  label,
  display: label ? `${label} · ★ ${scoreTxt}` : `★ ${scoreTxt}`
 };
}

/** Tolkar `{{slantsingling}}` / `{{coin}}`. */
export function parseCoinToken(rawToken, {scopeId = ''} = {}) {
 const str = String(rawToken ?? '').trim();
 const m = str.match(/^\{\{\s*(slantsingling|coin)(?:\s*:\s*([\s\S]*?))?\s*\}\}$/i);
 if (!m) return null;
 const {clean, tag} = extractTagSuffix(m[2] || '');
 const label = splitMustacheParams(clean)[0] || '';
 return {kind: 'coin', id: scopedId('coin', scopeId, tag || (label ? hashWidgetKey(label) : 'default')), label, tag, raw: str};
}

/** Beräknar visning för `{{slantsingling}}` (`Krona` = 1, `Klave` = 0). */
export function computeCoinDisplay(parsed, state) {
 const side = state?.side === 'Krona' || state?.side === 'Klave' ? state.side : null;
 const label = String(parsed?.label || '').trim();
 return {
  flipped: Boolean(side),
  side,
  numericValue: side === 'Krona' ? 1 : side === 'Klave' ? 0 : null,
  flipCount: Number(state?.flipCount) || 0,
  history: Array.isArray(state?.history) ? state.history : [],
  label,
  display: side || (label ? `Singla · ${label}` : 'Singla slant')
 };
}

/** Tolkar `{{hjul:Pizza; Sushi; Tacos}}` / `{{wheel:...}}` (`;` standard, `|` fallback). */
export function parseWheelToken(rawToken, {scopeId = ''} = {}) {
 const str = String(rawToken ?? '').trim();
 const m = str.match(/^\{\{\s*(hjul|wheel)(?:\s*:\s*([\s\S]*?))?\s*\}\}$/i);
 if (!m) return null;
 const {clean, tag} = extractTagSuffix(m[2] || '');
 const rawOpts = (clean.includes(';') ? splitMustacheParams(clean) : clean.split('|').map(s => s.trim())).filter(Boolean);
 const options = rawOpts.length > 0 ? rawOpts : ['Alternativ 1', 'Alternativ 2'];
 return {kind: 'wheel', id: scopedId('wheel', scopeId, tag || hashWidgetKey(options.join(';'))), options, tag, raw: str};
}

/** Beräknar visning för `{{hjul:...}}`. */
export function computeWheelDisplay(parsed, state) {
 const options = Array.isArray(parsed?.options) && parsed.options.length > 0 ? parsed.options : ['Alternativ 1', 'Alternativ 2'];
 const winner = typeof state?.winner === 'string' && state.winner ? state.winner : '';
 const winnerIdx = Number.isInteger(Number(state?.winnerIdx)) ? Number(state.winnerIdx) : options.indexOf(winner);
 return {
  options,
  winner,
  winnerIdx,
  spun: Boolean(winner),
  spinCount: Number(state?.spinCount) || 0,
  history: Array.isArray(state?.history) ? state.history : [],
  display: winner || 'Snurra hjul'
 };
}

function normalizeRagLevel(val) {
 if (val === 1 || val === '1' || val === 2 || val === '2' || val === 3 || val === '3') return Number(val);
 const low = String(val || '')
  .trim()
  .toLowerCase();
 return low === 'grön' || low === 'gron' || low === 'green'
  ? 1
  : low === 'gul' || low === 'yellow' || low === 'amber'
    ? 2
    : low === 'röd' || low === 'rod' || low === 'red'
      ? 3
      : null;
}

/** Tolkar `{{trafikljus}}` / `{{rag}}` (`1|2|3` = Grön/Gul/Röd). */
export function parseRagToken(rawToken, {scopeId = ''} = {}) {
 const str = String(rawToken ?? '').trim();
 const m = str.match(/^\{\{\s*(trafikljus|rag)(?:\s*:\s*([\s\S]*?))?\s*\}\}$/i);
 if (!m) return null;
 const {clean, tag} = extractTagSuffix(m[2] || '');
 let [initialLevel, label] = [1, ''];
 for (const part of splitMustacheParams(clean)) {
  const lvl = normalizeRagLevel(part);
  if (lvl) initialLevel = lvl;
  else if (!label) label = part;
 }
 return {kind: 'rag', id: scopedId('rag', scopeId, tag || (label ? hashWidgetKey(label) : 'default')), initialLevel, label, tag, raw: str};
}

/** Beräknar visning och triggarvärde för `{{trafikljus}}`. */
export function computeRagDisplay(parsed, state) {
 const level = normalizeRagLevel(state?.level ?? state?.state) || parsed?.initialLevel || 1;
 const stateName = RAG_STATES[level - 1] || RAG_STATES[0];
 const emoji = level === 1 ? '🟢' : level === 2 ? '🟡' : '🔴';
 const label = String(state?.label || parsed?.label || '').trim();
 return {level, state: stateName, emoji, label, display: label ? `${emoji} ${stateName} · ${label}` : `${emoji} ${stateName}`};
}

/** Reducerar interaktiva widgets (`status`, `poll`, `pick`, `dice`, `counter`, `rating`, `coin`, `wheel`, `rag`). */
export function applyInteractiveWidgetUpdate(kind, cur, id, p, action, actorId, nowMs, updatedBy, participants = []) {
 const ok = extra => ({ok: true, widget: {...cur, kind, id, ...extra, updatedAt: nowMs, updatedBy}});
 if (kind === 'status') {
  let nextState = nextStatusState(cur.state || p.currentState || STATUS_STATES[0]);
  if (action === 'set' && typeof p.state === 'string') {
   nextState = STATUS_STATES.find(s => s.toLowerCase() === p.state.trim().toLowerCase());
   if (!nextState) return {ok: false, error: `Ogiltig status: ${p.state}`};
  }
  return ok({state: nextState});
 }
 if (kind === 'poll') {
  if (action !== 'vote') return {ok: false, error: `Okänd omröstningsåtgärd: ${action}`};
  if (!actorId) return {ok: false, error: 'Saknar identitet för att rösta.'};
  const optionIdx = Number(p.optionIdx);
  const maxOpts = Math.min(12, Math.max(1, Number(p.optionCount) || 12));
  if (!Number.isInteger(optionIdx) || optionIdx < 0 || optionIdx >= maxOpts) return {ok: false, error: 'Ogiltigt svarsalternativ.'};
  const nextVotes = {...(cur.votes && typeof cur.votes === 'object' ? cur.votes : {})};
  if (nextVotes[actorId] === optionIdx) delete nextVotes[actorId];
  else nextVotes[actorId] = optionIdx;
  return ok({votes: nextVotes});
 }
 if (kind === 'pick') {
  let pool = Array.isArray(p.candidates) && p.candidates.length > 0 ? p.candidates : participants;
  if (p.mode === 'online' && Array.isArray(pool) && pool.some(item => item && typeof item === 'object' && 'online' in item))
   pool = pool.filter(item => item?.online !== false);
  const winner = pickRandomParticipant(pool, p.seed !== undefined ? p.seed : p.rng);
  if (!winner) return {ok: false, error: 'Inga deltagare att slumpa bland.'};
  return ok({winner, history: [...(Array.isArray(cur.history) ? cur.history : []), {...winner, at: nowMs}].slice(-10)});
 }
 if (kind === 'dice') {
  const count = Math.max(1, Math.min(12, Math.floor(Number(p.count ?? cur.count ?? 1)) || 1));
  const sides = Math.max(2, Math.min(1000, Math.floor(Number(p.sides ?? cur.sides ?? 6)) || 6));
  let rolls = Array.isArray(p.rolls) ? p.rolls.map(n => Math.max(1, Math.min(sides, Math.floor(Number(n)) || 1))).slice(0, count) : null;
  if (!rolls || rolls.length !== count) rolls = rollDiceValues({count, sides, seed: p.seed}).rolls;
  const total = rolls.reduce((a, b) => a + b, 0);
  const history = [...(Array.isArray(cur.history) ? cur.history : []), {rolls, total, at: nowMs}].slice(-10);
  return ok({count, sides, rolls, total, rollCount: (Number(cur.rollCount) || 0) + 1, history});
 }
 if (kind === 'counter') {
  const baseValue = Number.isFinite(Number(cur.baseValue)) ? Number(cur.baseValue) : Number.isFinite(Number(p.initial)) ? Number(p.initial) : 0;
  const step = Number.isFinite(Number(p.step ?? cur.step)) && Number(p.step ?? cur.step) > 0 ? Number(p.step ?? cur.step) : 1;
  if (action === 'reset') return ok({baseValue, totalDelta: 0, value: baseValue, step, actorDeltas: {}, lastDelta: 0});
  const sign = action === 'decrement' || action === 'dec' || action === 'minus' ? -1 : action === 'increment' || action === 'inc' || action === 'plus' ? 1 : 0;
  const delta = sign !== 0 ? sign * (Math.abs(Number(p.delta)) || step) : Number(p.delta);
  if (!Number.isFinite(delta)) return {ok: false, error: 'Ogiltig delta för räknare.'};
  const prevAD = cur.actorDeltas && typeof cur.actorDeltas === 'object' ? cur.actorDeltas : {};
  const totalDelta = (Number(cur.totalDelta) || 0) + delta;
  return ok({
   baseValue,
   totalDelta,
   value: baseValue + totalDelta,
   step,
   actorDeltas: {...prevAD, [updatedBy]: (Number(prevAD[updatedBy]) || 0) + delta},
   lastDelta: delta
  });
 }
 if (kind === 'rating') {
  if (!actorId) return {ok: false, error: 'Saknar identitet för att betygsätta.'};
  const min = Number.isFinite(Number(p.min ?? cur.min)) ? Number(p.min ?? cur.min) : 1;
  const max = Number.isFinite(Number(p.max ?? cur.max)) ? Number(p.max ?? cur.max) : 5;
  const nextRatings = {...(cur.ratings && typeof cur.ratings === 'object' ? cur.ratings : {})};
  if (p.score === null || action === 'clear') delete nextRatings[actorId];
  else {
   const score = Number(p.score ?? p.value);
   if (!Number.isFinite(score) || score < min || score > max) return {ok: false, error: `Betyg måste vara mellan ${min} och ${max}.`};
   if (nextRatings[actorId] === score && action === 'toggle') delete nextRatings[actorId];
   else nextRatings[actorId] = score;
  }
  return ok({min, max, ratings: nextRatings});
 }
 if (kind === 'coin') {
  const side = p.side === 'Krona' || p.side === 'Klave' ? p.side : seededFraction(p.seed !== undefined ? p.seed : p.rng) < 0.5 ? 'Krona' : 'Klave';
  const history = [...(Array.isArray(cur.history) ? cur.history : []), {side, at: nowMs}].slice(-10);
  return ok({side, numericValue: side === 'Krona' ? 1 : 0, flipCount: (Number(cur.flipCount) || 0) + 1, history});
 }
 if (kind === 'wheel') {
  const options =
   Array.isArray(p.options) && p.options.length > 0 ? p.options.map(String) : Array.isArray(cur.options) && cur.options.length > 0 ? cur.options : [];
  if (!options.length) return {ok: false, error: 'Hjulet saknar alternativ.'};
  const winnerIdx = Math.min(options.length - 1, Math.floor(seededFraction(p.seed !== undefined ? p.seed : p.rng) * options.length));
  const winner = options[winnerIdx];
  const history = [...(Array.isArray(cur.history) ? cur.history : []), {winner, winnerIdx, at: nowMs}].slice(-10);
  return ok({options, winner, winnerIdx, spinCount: (Number(cur.spinCount) || 0) + 1, history});
 }
 if (kind === 'rag') {
  const curLevel = normalizeRagLevel(cur.level ?? cur.state ?? p.currentLevel) || 1;
  const nextLevel = action === 'set' ? normalizeRagLevel(p.level ?? p.state) || curLevel : (curLevel % 3) + 1;
  return ok({level: nextLevel, state: RAG_STATES[nextLevel - 1]});
 }
 return {ok: false, error: `Okänd interaktiv widget-typ: ${kind}`};
}
