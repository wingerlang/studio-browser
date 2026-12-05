// Live inline-widgets för Concept-sviten: /timer, /status, /poll, /countdown, /slumpa, /progress, /qr, @timer & @online.
// Ren, deterministisk ESM utan externa beroenden.

import {extractDocumentReferences} from '../protocol/referenceIndex.mjs';
import {qrSvg} from '../qr/qr.mjs';

export const STATUS_STATES = Object.freeze(['Pågår', 'Blockerad', 'Klar', 'Beslutad']);
export const DEFAULT_POLL_OPTIONS = Object.freeze(['👍', '🤔', '✋']);

const STOCKHOLM_TZ = 'Europe/Stockholm';

let _widgetIdSeq = 0;

/** Genererar ett kort, kollisionsfritt och token-säkert widget-id. */
export function createWidgetId(prefix = 'w') {
 const cleanPrefix = String(prefix || 'w').replace(/[^A-Za-z0-9_-]/g, '') || 'w';
 _widgetIdSeq = (_widgetIdSeq + 1) % 1_000_000;
 const rand = Math.random().toString(36).slice(2, 6);
 return `${cleanPrefix}_${Date.now().toString(36)}_${_widgetIdSeq.toString(36)}_${rand}`;
}

function getStockholmWallParts(epochMs = Date.now()) {
 const ms = Number.isFinite(Number(epochMs)) ? Number(epochMs) : Date.now();
 const parts = new Intl.DateTimeFormat('en-CA', {
  timeZone: STOCKHOLM_TZ,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false
 }).formatToParts(new Date(ms));
 const get = t => Number(parts.find(p => p.type === t)?.value ?? 0);
 const hourRaw = get('hour');
 return {
  year: get('year'),
  month: get('month'),
  day: get('day'),
  hour: hourRaw === 24 ? 0 : hourRaw,
  minute: get('minute'),
  second: get('second')
 };
}

function stockholmWallToUtcMs(year, month, day, hour = 0, minute = 0, second = 0) {
 const utcGuess = Date.UTC(year, month - 1, day, hour, minute, second);
 const p1 = getStockholmWallParts(utcGuess);
 const actual1 = Date.UTC(p1.year, p1.month - 1, p1.day, p1.hour, p1.minute, p1.second);
 const corrected1 = utcGuess + (utcGuess - actual1);
 const p2 = getStockholmWallParts(corrected1);
 const actual2 = Date.UTC(p2.year, p2.month - 1, p2.day, p2.hour, p2.minute, p2.second);
 return corrected1 + (utcGuess - actual2);
}

function isValidCalendarDate(year, month, day) {
 if (month < 1 || month > 12 || day < 1 || day > 31) return false;
 const d = new Date(Date.UTC(year, month - 1, day));
 return d.getUTCFullYear() === year && d.getUTCMonth() === month - 1 && d.getUTCDate() === day;
}

function parseHhMmString(rawTime) {
 const m = String(rawTime || '')
  .trim()
  .match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
 if (!m) return null;
 const hour = Number(m[1]);
 const minute = Number(m[2]);
 const second = m[3] !== undefined ? Number(m[3]) : 0;
 if (hour < 0 || hour > 23 || minute < 0 || minute > 59 || second < 0 || second > 59) return null;
 const pad = n => String(n).padStart(2, '0');
 const targetHhMm = m[3] !== undefined ? `${pad(hour)}:${pad(minute)}:${pad(second)}` : `${pad(hour)}:${pad(minute)}`;
 return {hour, minute, second, targetHhMm};
}

/**
 * Beräknar antal millisekunder till nästa förekomst av `HH:MM` (eller `HH:MM:SS`) i svensk tid (Europe/Stockholm).
 */
export function msUntilNextOccurrence(targetHhMm, now = Date.now()) {
 const parsed = parseHhMmString(targetHhMm);
 if (!parsed) return 0;
 const nowMs = Number.isFinite(Number(now)) ? Number(now) : Date.now();
 const cur = getStockholmWallParts(nowMs);
 let candidate = stockholmWallToUtcMs(cur.year, cur.month, cur.day, parsed.hour, parsed.minute, parsed.second);
 if (candidate <= nowMs) {
  const nextDay = new Date(Date.UTC(cur.year, cur.month - 1, cur.day + 1));
  candidate = stockholmWallToUtcMs(nextDay.getUTCFullYear(), nextDay.getUTCMonth() + 1, nextDay.getUTCDate(), parsed.hour, parsed.minute, parsed.second);
 }
 return Math.max(0, candidate - nowMs);
}

/** Formaterar millisekunder som `MM:SS` eller `HH:MM:SS`. */
export function formatCountdownMs(ms) {
 const num = Number(ms || 0);
 if (!Number.isFinite(num) || num <= 0) return '00:00';
 const totalSec = Math.max(0, Math.ceil(num / 1000));
 const hours = Math.floor(totalSec / 3600);
 const mins = Math.floor((totalSec % 3600) / 60);
 const secs = totalSec % 60;
 const pad = n => String(n).padStart(2, '0');
 return hours > 0 ? `${pad(hours)}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
}

/**
 * Tolkar timer-specifikation som varaktighet (`5m`, `90s`, `1h30m`, `10m Paus`)
 * eller klockslag (`14:30`, `14:30 Återsamling`).
 */
export function parseTimerSpec(rawSpec, now = Date.now()) {
 const str = String(rawSpec ?? '').trim();
 if (!str) return null;

 // 1. Klockslag: HH:MM(:SS) [etikett]
 const clockMatch = str.match(/^(\d{1,2}:\d{2}(?::\d{2})?)(?:\s+([\s\S]+))?$/);
 if (clockMatch) {
  const parsedTime = parseHhMmString(clockMatch[1]);
  if (!parsedTime) return null;
  const label = String(clockMatch[2] || '').trim();
  return {
   kind: 'clock',
   targetHhMm: parsedTime.targetHhMm,
   specText: parsedTime.targetHhMm,
   durationMs: msUntilNextOccurrence(parsedTime.targetHhMm, now),
   label
  };
 }

 // 2. Varaktighet: t.ex. 5m, 90s, 1h30m, 1h 30m Paus
 const durMatch = str.match(/^((?:\d+\s*(?:h|tim|t|m|min|s|sek)(?:\s+(?=\d+\s*(?:h|tim|t|m|min|s|sek)))?)+)(?:\s+([\s\S]+))?$/i);
 if (!durMatch) return null;

 const durPart = durMatch[1];
 const label = String(durMatch[2] || '').trim();
 let totalMs = 0;
 let matchedUnits = 0;
 for (const u of durPart.matchAll(/(\d+)\s*(h|tim|t|m|min|s|sek)/gi)) {
  const val = Number(u[1]);
  const unit = u[2].toLowerCase();
  matchedUnits += 1;
  if (unit === 'h' || unit === 'tim' || unit === 't') totalMs += val * 3_600_000;
  else if (unit === 'm' || unit === 'min') totalMs += val * 60_000;
  else if (unit === 's' || unit === 'sek') totalMs += val * 1_000;
 }
 if (!matchedUnits) return null;

 return {
  kind: 'duration',
  specText: durPart.replace(/\s+/g, ''),
  durationMs: Math.max(0, totalMs),
  label
 };
}

/** Skapar kanonisk `[[timer:<id>|<spec>|<label>]]`-token (utan avslutande `|` om etikett saknas). */
export function createTimerToken(rawArg, id = createWidgetId('t')) {
 const safeId = String(id || createWidgetId('t')).replace(/[|\]]/g, '') || createWidgetId('t');
 const parsed = parseTimerSpec(rawArg);
 if (!parsed) {
  const fallbackLabel = String(rawArg ?? '')
   .replace(/[|\]]/g, '')
   .trim();
  return fallbackLabel ? `[[timer:${safeId}|5m|${fallbackLabel}]]` : `[[timer:${safeId}|5m]]`;
 }
 const cleanSpec = parsed.specText.replace(/[|\]]/g, '');
 const cleanLabel = parsed.label.replace(/[|\]]/g, '').trim();
 return cleanLabel ? `[[timer:${safeId}|${cleanSpec}|${cleanLabel}]]` : `[[timer:${safeId}|${cleanSpec}]]`;
}

/** Tolkar `[[timer:<id>|<spec>|<label>]]` eller `@timer`. */
export function parseTimerToken(rawToken, now = Date.now()) {
 const raw = String(rawToken || '').trim();
 if (/^@timer$/i.test(raw)) {
  return {
   isRoomTimer: true,
   id: 'room',
   spec: '',
   label: '',
   specInfo: {kind: 'duration', specText: '', durationMs: 0, label: ''}
  };
 }
 const m = raw.match(/^\[\[timer:([^|\]]+)(?:\|([^|\]]*))?(?:\|([^\]]*))?\]\]$/i);
 if (!m) return null;
 const id = m[1].trim();
 const specRaw = String(m[2] || '').trim();
 const explicitLabel = String(m[3] || '').trim();
 const specInfo = parseTimerSpec(specRaw, now);
 const label = explicitLabel || specInfo?.label || '';
 return {
  isRoomTimer: false,
  id,
  spec: specInfo?.specText || specRaw,
  label,
  specInfo: specInfo ? {...specInfo, label} : {kind: 'duration', specText: specRaw, durationMs: 0, label}
 };
}

/**
 * Tolkar fri timer-inmatning från redigeringsfält: stöder `parseTimerSpec` (`5m`, `90s`, `1h30m`, `14:30`)
 * samt rena minut-tal som `7` eller `2.5` (tolkas som minuter).
 */
export function parseTimerEditSpec(rawInput, now = Date.now()) {
 const str = String(rawInput ?? '').trim();
 if (!str) return null;
 const direct = parseTimerSpec(str, now);
 if (direct) return direct;
 const numOnly = str.match(/^(\d+(?:[.,]\d+)?)(?:\s+([\s\S]+))?$/);
 if (numOnly) {
  const mins = Number(numOnly[1].replace(',', '.'));
  if (Number.isFinite(mins) && mins > 0 && mins <= 1440) {
   const totalSec = Math.max(1, Math.round(mins * 60));
   const specText = totalSec % 60 === 0 ? `${totalSec / 60}m` : `${totalSec}s`;
   return {
    kind: 'duration',
    specText,
    durationMs: totalSec * 1000,
    label: String(numOnly[2] || '').trim()
   };
  }
 }
 return null;
}

/**
 * Returnerar tolkad timer-info om hela texten enbart består av en enstaka `[[timer:...]]` eller `@timer`-token.
 */
export function extractSingleTimerToken(rawText, now = Date.now()) {
 const trimmed = String(rawText ?? '').trim();
 if (!trimmed) return null;
 if (!/^@timer$/i.test(trimmed) && !/^\[\[timer:[^|\]]+(?:\|[^\]]*)?\]\]$/i.test(trimmed)) {
  return null;
 }
 return parseTimerToken(trimmed, now);
}

/**
 * Byter ut widget-ID:n på klonade/inklistrade `[[timer/status/poll/countdown/pick:...]]`-tokens
 * så att duplicerade kort/block aldrig delar livestatus med originalet.
 */
export function regenerateLiveWidgetIdsInText(rawText) {
 const str = String(rawText ?? '');
 if (!str || !str.includes('[[')) return str;
 const prefixByKind = {timer: 't', status: 'st', poll: 'pl', countdown: 'cd', pick: 'pk'};
 const idMap = new Map();
 return str.replace(/\[\[(timer|status|poll|countdown|pick):([^|\]]+)((?:\|[^\]]*)?)\]\]/gi, (_full, kindRaw, oldIdRaw, rest) => {
  const kind = String(kindRaw || '').toLowerCase();
  const oldId = String(oldIdRaw || '').trim();
  const mapKey = `${kind}:${oldId}`;
  let nextId = idMap.get(mapKey);
  if (!nextId) {
   nextId = createWidgetId(prefixByKind[kind] || 'w');
   idMap.set(mapKey, nextId);
  }
  return `[[${kind}:${nextId}${rest || ''}]]`;
 });
}

/** Beräknar visningstext och kvarvarande tid för en timer utifrån widgetState + specInfo + `now`. */
export function computeTimerStateDisplay(timerState, specInfo, now = Date.now()) {
 const nowMs = Number.isFinite(Number(now)) ? Number(now) : Date.now();
 const baseDuration = Number.isFinite(Number(timerState?.durationMs))
  ? Math.max(0, Number(timerState.durationMs))
  : Math.max(0, Number(specInfo?.durationMs || 0));

 let remainingMs;
 let running = false;

 if (timerState && typeof timerState === 'object') {
  if (timerState.running && Number.isFinite(Number(timerState.endsAt))) {
   remainingMs = Math.max(0, Number(timerState.endsAt) - nowMs);
   running = remainingMs > 0;
  } else if (timerState.running && Number.isFinite(Number(timerState.startedAt)) && Number.isFinite(Number(timerState.remainingMs))) {
   const elapsed = Math.max(0, nowMs - Number(timerState.startedAt));
   remainingMs = Math.max(0, Number(timerState.remainingMs) - elapsed);
   running = remainingMs > 0;
  } else if (Number.isFinite(Number(timerState.remainingMs))) {
   remainingMs = Math.max(0, Number(timerState.remainingMs));
  } else {
   remainingMs = baseDuration;
  }
 } else if (specInfo?.kind === 'clock' && specInfo.targetHhMm) {
  remainingMs = msUntilNextOccurrence(specInfo.targetHhMm, nowMs);
  running = remainingMs > 0;
 } else {
  remainingMs = baseDuration;
 }

 const hasTarget = Boolean(timerState || baseDuration > 0 || specInfo?.kind === 'clock');
 const done = hasTarget && remainingMs <= 0;
 const timeText = formatCountdownMs(remainingMs);
 const lbl = String(timerState?.label || specInfo?.label || '').trim();
 const text = lbl ? `${timeText} · ${lbl}` : timeText;

 return {
  text,
  remainingMs,
  running,
  done
 };
}

/**
 * Tolkar inline-tärning som `{{dice}}`, `{{tärning}}`, `{{d20}}`, `{{2d6}}`, `{{dice:2d6#roll1}}`.
 * @param {string} rawToken
 * @param {{scopeId?: string}} [opts]
 */
export function parseDiceToken(rawToken, {scopeId = ''} = {}) {
 const str = String(rawToken ?? '').trim();
 const m = str.match(/^\{\{\s*(dice|tärning|tarning|\d{0,2}d\d+)(?:\s*:\s*([^#}]+))?(?:\s*#\s*([A-Za-z0-9_-]+))?\s*\}\}$/i);
 if (!m) return null;
 const head = m[1].toLowerCase();
 const arg = String(m[2] || '')
  .trim()
  .toLowerCase();
 const tag = String(m[3] || '').trim();
 let count = 1;
 let sides = 6;
 const specSrc = arg || (head.includes('d') && !head.startsWith('dice') ? head : '');
 if (specSrc) {
  const dm = specSrc.match(/^(\d{0,2})d(\d+)$/i);
  const numM = specSrc.match(/^(\d+)$/);
  if (dm) {
   count = dm[1] ? Number(dm[1]) : 1;
   sides = Number(dm[2]);
  } else if (numM) {
   sides = Number(numM[1]);
  } else {
   return null;
  }
 }
 count = Math.max(1, Math.min(12, Math.floor(count) || 1));
 sides = Math.max(2, Math.min(1000, Math.floor(sides) || 6));
 const spec = `${count > 1 ? count : ''}d${sides}`;
 const cleanScope = String(scopeId || '').trim();
 const id = tag ? (cleanScope ? `dice:${cleanScope}:${tag}` : `dice:${tag}`) : cleanScope ? `dice:${cleanScope}` : `dice:${spec}`;
 return {id, count, sides, spec, tag, raw: str};
}

/**
 * Slår `count` tärningar med `sides` sidor (stöder valfritt deterministiskt `seed`).
 * @param {{count?: number, sides?: number, seed?: number | string}} [opts]
 */
export function rollDiceValues({count = 1, sides = 6, seed = undefined} = {}) {
 const n = Math.max(1, Math.min(12, Math.floor(Number(count) || 1)));
 const s = Math.max(2, Math.min(1000, Math.floor(Number(sides) || 6)));
 let rng = null;
 if (typeof seed === 'function') {
  rng = seed;
 } else if (seed !== undefined && seed !== null && seed !== '') {
  let h = 2166136261;
  const txt = String(seed);
  for (let i = 0; i < txt.length; i++) {
   h ^= txt.charCodeAt(i);
   h = Math.imul(h, 16777619);
  }
  let state = h >>> 0 || 123456789;
  rng = () => {
   state = (Math.imul(state ^ (state >>> 15), 2246822507) + 3266489917) >>> 0;
   return state / 4294967296;
  };
 } else {
  rng = () => {
   if (typeof globalThis.crypto?.getRandomValues === 'function') {
    const buf = new Uint32Array(1);
    globalThis.crypto.getRandomValues(buf);
    return buf[0] / 4294967296;
   }
   return Math.random();
  };
 }
 const rolls = [];
 for (let i = 0; i < n; i++) {
  const u = Math.min(0.999999999, Math.max(0, Number(rng()) || 0));
  rolls.push(1 + Math.floor(u * s));
 }
 return {count: n, sides: s, rolls, total: rolls.reduce((a, b) => a + b, 0)};
}

const D6_PIPS = {
 1: [[7, 7]],
 2: [
  [4.2, 4.2],
  [9.8, 9.8]
 ],
 3: [
  [4.2, 4.2],
  [7, 7],
  [9.8, 9.8]
 ],
 4: [
  [4.2, 4.2],
  [9.8, 4.2],
  [4.2, 9.8],
  [9.8, 9.8]
 ],
 5: [
  [4.2, 4.2],
  [9.8, 4.2],
  [7, 7],
  [4.2, 9.8],
  [9.8, 9.8]
 ],
 6: [
  [4.4, 3.8],
  [4.4, 7],
  [4.4, 10.2],
  [9.6, 3.8],
  [9.6, 7],
  [9.6, 10.2]
 ]
};

/** Renderar en skarp liten SVG-tärningsikon för d6-prickar eller siffertärning. */
export function renderDiceFaceSvg(value, sides = 6) {
 const val = Number(value);
 const hasVal = Number.isFinite(val) && val > 0;
 const s = Math.max(2, Math.floor(Number(sides) || 6));
 if (s === 6 && hasVal && val >= 1 && val <= 6) {
  const pips = D6_PIPS[val].map(([cx, cy]) => `<circle cx="${cx}" cy="${cy}" r="1.25" fill="currentColor"/>`).join('');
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
 const faceSvg = renderDiceFaceSvg(faceValue, sides);
 const faceKey = `${rolled ? faceValue : 'q'}:${sides}`;
 return {
  rolled,
  rolls,
  total,
  count,
  sides,
  spec,
  display,
  plain,
  faceSvg,
  faceKey,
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
 if (idx < 0) return STATUS_STATES[0];
 return STATUS_STATES[(idx + 1) % STATUS_STATES.length];
}

/** Tolkar `[[status:<id>|<state>|<label>]]`. */
export function parseStatusToken(rawToken) {
 const m = String(rawToken || '')
  .trim()
  .match(/^\[\[status:([^|\]]+)(?:\|([^|\]]*))?(?:\|([^\]]*))?\]\]$/i);
 if (!m) return null;
 const id = m[1].trim();
 const rawState = String(m[2] || '').trim();
 const matched = STATUS_STATES.find(s => s.toLowerCase() === rawState.toLowerCase());
 return {
  id,
  initialState: matched || STATUS_STATES[0],
  label: String(m[3] || '').trim()
 };
}

/** Tolkar `[[poll:<id>|<opt1>|<opt2>...]]` (standardalternativ `👍|🤔|✋`). */
export function parsePollToken(rawToken) {
 const m = String(rawToken || '')
  .trim()
  .match(/^\[\[poll:([^|\]]+)(?:\|([^\]]*))?\]\]$/i);
 if (!m) return null;
 const id = m[1].trim();
 const rawOpts = String(m[2] || '')
  .split('|')
  .map(s => s.trim())
  .filter(Boolean);
 const options = rawOpts.length > 0 ? rawOpts : [...DEFAULT_POLL_OPTIONS];
 return {id, options};
}

/** Beräknar röstantal per alternativ och aktuell aktörs röst. */
export function computePollDisplay(pollInfo, widgetState, actorId = '') {
 const options = Array.isArray(pollInfo?.options) && pollInfo.options.length > 0 ? pollInfo.options : [...DEFAULT_POLL_OPTIONS];
 const votes = widgetState?.votes && typeof widgetState.votes === 'object' ? widgetState.votes : {};
 const counts = new Array(options.length).fill(0);
 for (const v of Object.values(votes)) {
  const idx = Number(v);
  if (Number.isInteger(idx) && idx >= 0 && idx < options.length) {
   counts[idx] += 1;
  }
 }
 const rawActorVote = actorId && Object.hasOwn(votes, actorId) ? Number(votes[actorId]) : null;
 const myVote = rawActorVote !== null && Number.isInteger(rawActorVote) && rawActorVote >= 0 && rawActorVote < options.length ? rawActorVote : null;
 const totalVotes = counts.reduce((a, b) => a + b, 0);
 return {
  id: pollInfo?.id || '',
  options,
  counts,
  myVote,
  totalVotes,
  votes
 };
}

/**
 * Tolkar nedräkningsspecifikation: `YYYY-MM-DD`, `YYYY-MM-DD HH:MM`, `YYYY-MM-DDTHH:MM`, eller `HH:MM`.
 */
export function parseCountdownSpec(rawSpec, now = Date.now()) {
 const str = String(rawSpec ?? '').trim();
 if (!str) return null;

 // 1. YYYY-MM-DD[T| HH:MM(:SS)] [etikett]
 const dateMatch = str.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{1,2}:\d{2}(?::\d{2})?))?(?:\s+([\s\S]+))?$/);
 if (dateMatch) {
  const year = Number(dateMatch[1]);
  const month = Number(dateMatch[2]);
  const day = Number(dateMatch[3]);
  if (!isValidCalendarDate(year, month, day)) return null;
  let hour = 0;
  let minute = 0;
  let second = 0;
  let specText = `${dateMatch[1]}-${dateMatch[2]}-${dateMatch[3]}`;
  if (dateMatch[4]) {
   const parsedTime = parseHhMmString(dateMatch[4]);
   if (!parsedTime) return null;
   hour = parsedTime.hour;
   minute = parsedTime.minute;
   second = parsedTime.second;
   specText = `${specText} ${parsedTime.targetHhMm}`;
  }
  const targetMs = stockholmWallToUtcMs(year, month, day, hour, minute, second);
  return {
   kind: 'datetime',
   specText,
   targetMs,
   label: String(dateMatch[5] || '').trim()
  };
 }

 // 2. HH:MM(:SS) [etikett] -> dagens klockslag i Stockholm
 const timeMatch = str.match(/^(\d{1,2}:\d{2}(?::\d{2})?)(?:\s+([\s\S]+))?$/);
 if (timeMatch) {
  const parsedTime = parseHhMmString(timeMatch[1]);
  if (!parsedTime) return null;
  const cur = getStockholmWallParts(now);
  const targetMs = stockholmWallToUtcMs(cur.year, cur.month, cur.day, parsedTime.hour, parsedTime.minute, parsedTime.second);
  return {
   kind: 'time',
   specText: parsedTime.targetHhMm,
   targetMs,
   label: String(timeMatch[2] || '').trim()
  };
 }

 return null;
}

/** Skapar `[[countdown:<id>|<spec>|<label>]]`-token. */
export function createCountdownToken(rawArg, id = createWidgetId('cd')) {
 const safeId = String(id || createWidgetId('cd')).replace(/[|\]]/g, '') || createWidgetId('cd');
 const parsed = parseCountdownSpec(rawArg);
 if (!parsed) return '';
 const cleanSpec = parsed.specText.replace(/[|\]]/g, '');
 const cleanLabel = parsed.label.replace(/[|\]]/g, '').trim();
 return cleanLabel ? `[[countdown:${safeId}|${cleanSpec}|${cleanLabel}]]` : `[[countdown:${safeId}|${cleanSpec}]]`;
}

/** Tolkar `[[countdown:<id>|<spec>|<label>]]`. */
export function parseCountdownToken(rawToken, now = Date.now()) {
 const m = String(rawToken || '')
  .trim()
  .match(/^\[\[countdown:([^|\]]+)\|([^|\]]+)(?:\|([^\]]*))?\]\]$/i);
 if (!m) return null;
 const id = m[1].trim();
 const specRaw = m[2].trim();
 const explicitLabel = String(m[3] || '').trim();
 const specInfo = parseCountdownSpec(specRaw, now);
 if (!specInfo) return null;
 return {
  id,
  spec: specInfo.specText,
  targetMs: specInfo.targetMs,
  label: explicitLabel || specInfo.label || ''
 };
}

/** Beräknar visningstext, kvarvarande tid och `done` för en nedräkning. */
export function computeCountdownDisplay(specOrToken, now = Date.now()) {
 const nowMs = Number.isFinite(Number(now)) ? Number(now) : Date.now();
 let parsed = null;
 if (typeof specOrToken === 'string') {
  parsed = specOrToken.trim().startsWith('[[') ? parseCountdownToken(specOrToken, nowMs) : parseCountdownSpec(specOrToken, nowMs);
 } else if (specOrToken && typeof specOrToken === 'object') {
  if (Number.isFinite(Number(specOrToken.targetMs))) {
   parsed = specOrToken;
  } else if (specOrToken.spec) {
   parsed = parseCountdownSpec(specOrToken.spec, nowMs);
   if (parsed && specOrToken.label) parsed = {...parsed, label: specOrToken.label};
  }
 }
 if (!parsed || !Number.isFinite(Number(parsed.targetMs))) {
  return {text: 'Ogiltigt datum', remainingMs: 0, done: false, label: ''};
 }

 const rawDiff = Number(parsed.targetMs) - nowMs;
 const remainingMs = Math.max(0, rawDiff);
 const done = remainingMs <= 0;
 let timeStr;
 if (remainingMs >= 86_400_000) {
  const totalSec = Math.max(0, Math.ceil(remainingMs / 1000));
  const days = Math.floor(totalSec / 86_400);
  const remSec = totalSec % 86_400;
  const hours = Math.floor(remSec / 3600);
  const mins = Math.floor((remSec % 3600) / 60);
  const secs = remSec % 60;
  const pad = n => String(n).padStart(2, '0');
  timeStr = `${days}d ${pad(hours)}:${pad(mins)}:${pad(secs)}`;
 } else {
  timeStr = formatCountdownMs(remainingMs);
 }
 const label = String(parsed.label || '').trim();
 const text = label ? `${timeStr} · ${label}` : timeStr;
 return {
  text,
  remainingMs,
  done,
  targetMs: Number(parsed.targetMs),
  label
 };
}

/** Tolkar `[[pick:<id>|<mode>|<label>]]`. */
export function parsePickToken(rawToken) {
 const m = String(rawToken || '')
  .trim()
  .match(/^\[\[pick:([^|\]]+)(?:\|([^|\]]*))?(?:\|([^\]]*))?\]\]$/i);
 if (!m) return null;
 return {
  id: m[1].trim(),
  mode: String(m[2] || 'room').trim() || 'room',
  label: String(m[3] || '').trim()
 };
}

/** Slumpar fram en deltagare deterministiskt vid seed/rng eller med `Math.random`. */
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

 let idx = 0;
 if (typeof seedOrRng === 'function') {
  const r = Number(seedOrRng());
  const clamped = Number.isFinite(r) ? Math.min(0.999999999, Math.max(0, r)) : 0;
  idx = Math.floor(clamped * normalized.length);
 } else if (typeof seedOrRng === 'number' && Number.isFinite(seedOrRng)) {
  if (seedOrRng >= 0 && seedOrRng < 1 && seedOrRng !== 0) {
   idx = Math.floor(seedOrRng * normalized.length);
  } else {
   idx = Math.abs(Math.floor(seedOrRng)) % normalized.length;
  }
 } else if (typeof seedOrRng === 'string' && seedOrRng.length > 0) {
  let h = 2166136261;
  for (let i = 0; i < seedOrRng.length; i++) {
   h ^= seedOrRng.charCodeAt(i);
   h = Math.imul(h, 16777619);
  }
  idx = (h >>> 0) % normalized.length;
 } else {
  idx = Math.floor(Math.random() * normalized.length);
 }

 return normalized[idx];
}

/** Beräknar dokumentprogress (`done/total klara`) från `ctx.docProgress` eller `extractDocumentReferences(ctx.doc)`. */
export function computeProgressDisplay(_rawToken = '[[progress:doc]]', ctx = {}) {
 const direct = typeof ctx?.docProgress === 'function' ? ctx.docProgress() : ctx?.docProgress;
 if (direct && Number.isFinite(Number(direct.done)) && Number.isFinite(Number(direct.total))) {
  const done = Math.max(0, Math.floor(Number(direct.done)));
  const total = Math.max(done, Math.floor(Number(direct.total)));
  return {done, total, label: `${done}/${total} klara`};
 }
 if (ctx?.doc && typeof ctx.doc === 'object') {
  const {todos = []} = extractDocumentReferences(ctx.doc, {entraDoc: ctx.entraDoc || null});
  const total = todos.length;
  const done = todos.filter(t => t.done).length;
  return {done, total, label: `${done}/${total} klara`};
 }
 return {done: 0, total: 0, label: '0/0 klara'};
}

/** Beräknar antal aktiva användare för `@online`. */
export function computeOnlineDisplay(ctx = {}) {
 let count = 1;
 if (Number.isFinite(Number(ctx?.onlineCount))) {
  count = Math.max(0, Math.floor(Number(ctx.onlineCount)));
 } else if (Array.isArray(ctx?.peers)) {
  count = ctx.peers.length || 1;
 }
 return {count, label: `${count} online`};
}

/** Validerar QR-mål mot XSS (`javascript:`, `data:` etc.) och tillåter enbart säkra rumssökvägar och http(s)-URL:er. */
export function sanitizeQrTarget(rawTarget) {
 const s = String(rawTarget ?? '').trim();
 if (!s || s.length > 512) return '';
 // Kontrollera otillåtna styrtecken / blanksteg i skema
 if (/[\u0000-\u001f\u007f]/.test(s)) return '';

 // Relativ rumssökväg (men ej protokollrelativ //evil.com eller /\evil.com)
 if (s.startsWith('/')) {
  if (/^\/[\\/]/.test(s)) return '';
  return s;
 }

 // Ren rumsnyckel utan kolon/skema
 if (/^[A-Za-z0-9_-]{1,128}$/.test(s)) {
  return `/c/r/${s}`;
 }

 // Explicit http:// eller https://
 if (/^https?:\/\//i.test(s)) {
  try {
   const u = new URL(s);
   if (u.protocol === 'http:' || u.protocol === 'https:') {
    return u.href;
   }
  } catch {
   return '';
  }
 }

 return '';
}

/** Tolkar `[[qr:<target>|<label>]]` och stödjer `room`/`@room`/`/` som alias för aktuellt rum. */
export function parseQrToken(rawToken, opts = {}) {
 const m = String(rawToken || '')
  .trim()
  .match(/^\[\[qr:([^|\]]+)(?:\|([^\]]*))?\]\]$/i);
 if (!m) return null;
 const rawTarget = m[1].trim();
 const low = rawTarget.toLowerCase();
 const isCurrentRoom = low === 'room' || low === '@room' || rawTarget === '/';
 const fallbackUrl = String(opts?.joinUrl || opts?.roomUrl || globalThis.location?.href || '').trim();
 const safeTarget = isCurrentRoom ? sanitizeQrTarget(fallbackUrl) || '/' : sanitizeQrTarget(rawTarget);
 const label = String(m[2] || '').trim();
 return {
  rawTarget,
  safeTarget,
  isCurrentRoom,
  valid: Boolean(safeTarget),
  label: label || (isCurrentRoom ? 'Skanna för att gå med' : safeTarget || 'Ogiltig QR')
 };
}

/**
 * Extraherar en ensam giltig `[[qr:...]]`-token när hela blockets text enbart består av en QR-token.
 */
export function extractSingleQrToken(rawText, opts = {}) {
 const trimmed = String(rawText || '').trim();
 if (!trimmed.startsWith('[[') || !trimmed.endsWith(']]')) return null;
 const parsed = parseQrToken(trimmed, opts);
 if (!parsed || !parsed.valid) return null;
 return {
  raw: trimmed,
  ...parsed
 };
}

/** Skapar `[[qr:<target>|<label>]]`-token om målet är säkert (bevarar `room`-aliaset). */
export function createQrToken(rawTarget, label = '') {
 const raw = String(rawTarget ?? '').trim();
 const isAlias = raw.toLowerCase() === 'room' || raw.toLowerCase() === '@room' || raw === '/';
 const cleanTarget = isAlias ? (raw === '/' ? '/' : 'room') : sanitizeQrTarget(raw).replace(/[|\]]/g, '');
 if (!cleanTarget) return '';
 const cleanLabel = String(label || '')
  .replace(/[|\]]/g, '')
  .trim();
 return cleanLabel ? `[[qr:${cleanTarget}|${cleanLabel}]]` : `[[qr:${cleanTarget}]]`;
}

/** Renderar SVG-sträng för säker QR-måladdress (returnerar tom sträng vid osäker adress). */
export function renderQrWidgetSvg(rawTarget, opts = {}) {
 const safe = sanitizeQrTarget(rawTarget);
 if (!safe) return '';
 try {
  return qrSvg(safe, {size: opts.size || 136, border: opts.border ?? 2, ecl: opts.ecl || 'M', dark: opts.dark || '#0f172a', light: opts.light || '#ffffff'});
 } catch {
  return '';
 }
}

/** Avgör om en aktör får rösta i live-widgets utifrån dokumentets låsstatus och roll. */
export function canVoteInLiveWidgets(doc, actor, {allowVotes = true} = {}) {
 return Boolean(
  doc && !doc.locked && !doc.frozen && !doc.settings?.frozen && !doc.closedAt && !doc.context?.frozenAt && actor?.role !== 'viewer' && allowVotes !== false
 );
}

/**
 * Bygger en kanonisk `widget.update`-operation utifrån en widget-handling och rumskontext.
 * @param {Record<string, any>} [act]
 * @param {Record<string, any>} [roomCtx]
 */
export function buildWidgetUpdateOp(act = {}, roomCtx = {}) {
 const a = /** @type {Record<string, any>} */ (act && typeof act === 'object' ? act : {});
 const ctx = /** @type {Record<string, any>} */ (roomCtx && typeof roomCtx === 'object' ? roomCtx : {});
 const id = a.widgetId || a.id;
 const extra = {};
 for (const k of [
  'optionIdx',
  'optionCount',
  'state',
  'deltaMs',
  'durationMs',
  'spec',
  'label',
  'mode',
  'seed',
  'targetMs',
  'keepRunning',
  'autoStart',
  'count',
  'sides',
  'rolls',
  'now'
 ]) {
  if (a[k] !== undefined) extra[k] = a[k];
 }
 const payloadObj = a.payload && typeof a.payload === 'object' ? a.payload : null;
 if (a.kind === 'dice' && !Array.isArray(extra.rolls) && !Array.isArray(payloadObj?.rolls) && extra.seed === undefined && payloadObj?.seed === undefined) {
  extra.seed = createWidgetId('roll');
 } else if (a.kind === 'pick' && extra.seed === undefined && payloadObj?.seed === undefined) {
  extra.seed = createWidgetId('pick');
 }
 return {
  type: 'widget.update',
  id,
  widgetId: id,
  kind: a.kind,
  action: a.action,
  payload: a.payload,
  ...(a.pageId ? {pageId: a.pageId} : {}),
  ...extra,
  ...(a.payload && typeof a.payload === 'object' ? a.payload : {}),
  ...(a.kind === 'pick' ? {candidates: a.mode === 'online' ? ctx.onlineParticipants || ctx.participants : ctx.participants} : {})
 };
}

/**
 * Ren, additiv tillståndsreducerare för live-widgets i dokument/rum.
 * Bevarar okända widget-nycklar och okända fält samt skyddar mot gästmutationer på timer/status/slumpa.
 */
export function applyLiveWidgetUpdate(prevMap, op, actor, at = Date.now(), {canEdit = false, allowGuestPoll = true, participants = []} = {}) {
 const prev = prevMap && typeof prevMap === 'object' && !Array.isArray(prevMap) ? prevMap : {};
 if (!op || typeof op !== 'object') {
  return {ok: false, error: 'Ogiltig widget-operation.'};
 }
 const id = String(op?.id || op?.widgetId || '').trim();
 if (!id) {
  return {ok: false, error: 'Widget-id saknas.'};
 }
 const p = op?.payload && typeof op.payload === 'object' && !Array.isArray(op.payload) ? {...op, ...op.payload} : op || {};
 const kind = String(p.kind || op.kind || '')
  .trim()
  .toLowerCase();
 const action = String(p.action || op.action || '')
  .trim()
  .toLowerCase();
 const nowMs = Number.isFinite(Number(at)) ? Number(at) : Date.now();
 const trimmedActorName = actor?.name ? String(actor.name).trim() : '';
 const actorId = actor?.id || actor?.userId || actor?.cid || (trimmedActorName ? `name:${trimmedActorName}` : '');
 const updatedBy = String(actorId || 'anon').trim() || 'anon';

 // Behörighetskontroll: gäster får rösta i polls / slå tärning om allowGuestPoll, övriga ändringar kräver canEdit === true
 if ((kind === 'poll' && action === 'vote') || (kind === 'dice' && action === 'roll')) {
  if (!canEdit && !allowGuestPoll) {
   return {ok: false, error: 'Behörighet saknas.'};
  }
 } else if (canEdit !== true) {
  return {ok: false, error: 'Behörighet saknas.'};
 }

 const cur = prev[id] && typeof prev[id] === 'object' ? prev[id] : {};

 if (kind === 'timer') {
  const hasDuration = v => v !== null && v !== undefined && v !== '' && typeof v !== 'boolean' && Number.isFinite(Number(v));
  const parsedSpec = p.spec ? parseTimerSpec(p.spec, nowMs) : null;
  const baseDuration = hasDuration(p.durationMs)
   ? Math.max(0, Number(p.durationMs))
   : hasDuration(cur.durationMs)
     ? Math.max(0, Number(cur.durationMs))
     : Math.max(0, Number(parsedSpec?.durationMs || 0));

  let curRemaining;
  if (cur.running && Number.isFinite(Number(cur.endsAt))) {
   curRemaining = Math.max(0, Number(cur.endsAt) - nowMs);
  } else if (cur.running && Number.isFinite(Number(cur.startedAt)) && Number.isFinite(Number(cur.remainingMs))) {
   curRemaining = Math.max(0, Number(cur.remainingMs) - Math.max(0, nowMs - Number(cur.startedAt)));
  } else if (Number.isFinite(Number(cur.remainingMs))) {
   curRemaining = Math.max(0, Number(cur.remainingMs));
  } else {
   curRemaining = baseDuration;
  }

  const effectiveAction = action === 'toggle' ? (cur.running && curRemaining > 0 ? 'pause' : 'start') : action || 'start';
  const labelPatch = p.label !== undefined ? {label: String(p.label)} : parsedSpec?.label && !cur.label ? {label: parsedSpec.label} : {};

  let nextWidget;
  if (effectiveAction === 'start') {
   const nextRemaining = curRemaining > 0 ? curRemaining : baseDuration;
   nextWidget = {
    ...cur,
    ...labelPatch,
    kind: 'timer',
    id,
    durationMs: baseDuration,
    remainingMs: nextRemaining,
    running: nextRemaining > 0,
    startedAt: nowMs,
    endsAt: nextRemaining > 0 ? nowMs + nextRemaining : nowMs,
    updatedAt: nowMs,
    updatedBy
   };
  } else if (effectiveAction === 'pause') {
   nextWidget = {
    ...cur,
    ...labelPatch,
    kind: 'timer',
    id,
    durationMs: baseDuration,
    remainingMs: curRemaining,
    running: false,
    startedAt: null,
    endsAt: null,
    updatedAt: nowMs,
    updatedBy
   };
  } else if (effectiveAction === 'add') {
   const deltaMs = Number.isFinite(Number(p.deltaMs)) ? Number(p.deltaMs) : 60_000;
   const nextRemaining = Math.max(0, curRemaining + deltaMs);
   const nextDuration = Math.max(baseDuration, nextRemaining);
   nextWidget = cur.running
    ? {
       ...cur,
       ...labelPatch,
       kind: 'timer',
       id,
       durationMs: nextDuration,
       remainingMs: nextRemaining,
       running: nextRemaining > 0,
       startedAt: nowMs,
       endsAt: nowMs + nextRemaining,
       updatedAt: nowMs,
       updatedBy
      }
    : {
       ...cur,
       ...labelPatch,
       kind: 'timer',
       id,
       durationMs: nextDuration,
       remainingMs: nextRemaining,
       running: false,
       startedAt: null,
       endsAt: null,
       updatedAt: nowMs,
       updatedBy
      };
  } else if (effectiveAction === 'set') {
   const setSpec = p.spec !== undefined ? parseTimerEditSpec(p.spec, nowMs) : null;
   const targetMs = hasDuration(p.durationMs) ? Math.max(0, Number(p.durationMs)) : setSpec ? Math.max(0, Number(setSpec.durationMs || 0)) : baseDuration;
   const keepRunning = Boolean(p.autoStart || (p.keepRunning && cur.running)) && targetMs > 0;
   const explicitLabel =
    p.label !== undefined ? {label: String(p.label).trim()} : setSpec?.label !== undefined && setSpec.label !== '' ? {label: setSpec.label} : {};
   nextWidget = {
    ...cur,
    ...explicitLabel,
    kind: 'timer',
    id,
    durationMs: targetMs,
    remainingMs: targetMs,
    running: keepRunning,
    startedAt: keepRunning ? nowMs : null,
    endsAt: keepRunning ? nowMs + targetMs : null,
    updatedAt: nowMs,
    updatedBy
   };
  } else if (effectiveAction === 'reset') {
   const resetMs = hasDuration(p.durationMs)
    ? Math.max(0, Number(p.durationMs))
    : parsedSpec?.kind === 'clock' && p.durationMs === undefined
      ? Math.max(0, Number(parsedSpec.durationMs || 0))
      : baseDuration;
   nextWidget = {
    ...cur,
    ...labelPatch,
    kind: 'timer',
    id,
    durationMs: resetMs,
    remainingMs: resetMs,
    running: false,
    startedAt: null,
    endsAt: null,
    updatedAt: nowMs,
    updatedBy
   };
  } else {
   return {ok: false, error: `Okänd timer-åtgärd: ${effectiveAction}`};
  }

  return {ok: true, state: {...prev, [id]: nextWidget}, widget: nextWidget};
 }

 if (kind === 'status') {
  let nextState;
  if (action === 'set' && typeof p.state === 'string') {
   const matched = STATUS_STATES.find(s => s.toLowerCase() === p.state.trim().toLowerCase());
   if (!matched) return {ok: false, error: `Ogiltig status: ${p.state}`};
   nextState = matched;
  } else {
   nextState = nextStatusState(cur.state || p.currentState || STATUS_STATES[0]);
  }
  const nextWidget = {
   ...cur,
   kind: 'status',
   id,
   state: nextState,
   updatedAt: nowMs,
   updatedBy
  };
  return {ok: true, state: {...prev, [id]: nextWidget}, widget: nextWidget};
 }

 if (kind === 'poll') {
  if (action !== 'vote') {
   return {ok: false, error: `Okänd omröstningsåtgärd: ${action}`};
  }
  if (!actorId) {
   return {ok: false, error: 'Saknar identitet för att rösta.'};
  }
  const optionIdx = Number(p.optionIdx);
  const maxOpts = Math.min(12, Math.max(1, Number(p.optionCount) || 12));
  if (!Number.isInteger(optionIdx) || optionIdx < 0 || optionIdx >= maxOpts) {
   return {ok: false, error: 'Ogiltigt svarsalternativ.'};
  }
  const prevVotes = cur.votes && typeof cur.votes === 'object' ? cur.votes : {};
  const nextVotes = {...prevVotes};
  if (nextVotes[actorId] === optionIdx) {
   delete nextVotes[actorId];
  } else {
   nextVotes[actorId] = optionIdx;
  }
  const nextWidget = {
   ...cur,
   kind: 'poll',
   id,
   votes: nextVotes,
   updatedAt: nowMs,
   updatedBy
  };
  return {ok: true, state: {...prev, [id]: nextWidget}, widget: nextWidget};
 }

 if (kind === 'pick') {
  let pool = Array.isArray(p.candidates) && p.candidates.length > 0 ? p.candidates : participants;
  if (p.mode === 'online' && Array.isArray(pool) && pool.some(item => item && typeof item === 'object' && 'online' in item)) {
   pool = pool.filter(item => item?.online !== false);
  }
  const winner = pickRandomParticipant(pool, p.seed !== undefined ? p.seed : p.rng);
  if (!winner) {
   return {ok: false, error: 'Inga deltagare att slumpa bland.'};
  }
  const prevHistory = Array.isArray(cur.history) ? cur.history : [];
  const nextWidget = {
   ...cur,
   kind: 'pick',
   id,
   winner,
   history: [...prevHistory, {...winner, at: nowMs}].slice(-10),
   updatedAt: nowMs,
   updatedBy
  };
  return {ok: true, state: {...prev, [id]: nextWidget}, widget: nextWidget};
 }

 if (kind === 'dice') {
  const count = Math.max(1, Math.min(12, Math.floor(Number(p.count ?? cur.count ?? 1)) || 1));
  const sides = Math.max(2, Math.min(1000, Math.floor(Number(p.sides ?? cur.sides ?? 6)) || 6));
  let rolls = Array.isArray(p.rolls) ? p.rolls.map(n => Math.max(1, Math.min(sides, Math.floor(Number(n)) || 1))).slice(0, count) : null;
  if (!rolls || rolls.length !== count) {
   rolls = rollDiceValues({count, sides, seed: p.seed}).rolls;
  }
  const total = rolls.reduce((a, b) => a + b, 0);
  const prevHistory = Array.isArray(cur.history) ? cur.history : [];
  const nextWidget = {
   ...cur,
   kind: 'dice',
   id,
   count,
   sides,
   rolls,
   total,
   rollCount: (Number(cur.rollCount) || 0) + 1,
   history: [...prevHistory, {rolls, total, at: nowMs}].slice(-10),
   updatedAt: nowMs,
   updatedBy
  };
  return {ok: true, state: {...prev, [id]: nextWidget}, widget: nextWidget};
 }

 return {ok: false, error: `Okänd widget-typ: ${kind}`};
}

const LIVE_WIDGET_PLAIN_RE =
 /\[\[(?:timer|status|poll|countdown|pick|progress|qr):[^\]]+\]\]|\{\{(?:dice|tärning|tarning|\d{0,2}d\d+)[^}]*\}\}|(?:^|(?<=[^A-Za-z0-9ÅÄÖåäö_.]))@(?:timer|online)(?![A-Za-z0-9ÅÄÖåäö_:-])/gi;

/** Läser ett widget-tillstånd från ett kontextobjekt (`widgets`, `liveWidgets` eller `doc.liveWidgets`). */
export function readWidgetFromCtx(ctx, id, nowMs = Date.now()) {
 if (!id) return null;
 if (typeof ctx?.getWidgetState === 'function') {
  const ws = ctx.getWidgetState(id, nowMs);
  if (ws) return ws;
 }
 const map = ctx?.widgets ?? ctx?.liveWidgets ?? ctx?.doc?.liveWidgets;
 if (map && typeof map === 'object') return map[id] || null;
 return null;
}

/**
 * Konverterar live-widgettokens i text till läsbar svensk klartext för Markdown-, HTML- och CSV-rapporter.
 */
export function renderLiveWidgetsToPlainText(rawText, ctx = {}) {
 const str = String(rawText ?? '');
 if (!str) return '';
 const nowMs = Number.isFinite(Number(ctx?.now)) ? Number(ctx.now) : Date.now();
 const getWidget = id => readWidgetFromCtx(ctx, id, nowMs);
 const getTimer = id => {
  if (typeof ctx?.getRoomTimer === 'function') {
   const t = ctx.getRoomTimer(id, nowMs);
   if (t) return t;
  }
  return getWidget(id);
 };

 return str.replace(LIVE_WIDGET_PLAIN_RE, full => {
  const low = full.toLowerCase();
  if (low === '@timer') {
   const parsed = parseTimerToken(full, nowMs);
   const st = getTimer('room');
   const disp = computeTimerStateDisplay(st, parsed?.specInfo, nowMs);
   return `⏱ ${disp.text}`;
  }
  if (low === '@online') {
   return computeOnlineDisplay(ctx).label;
  }
  if (low.startsWith('[[timer:')) {
   const parsed = parseTimerToken(full, nowMs);
   if (!parsed) return full;
   const st = getTimer(parsed.id);
   const disp = computeTimerStateDisplay(st, parsed.specInfo, nowMs);
   return `⏱ ${disp.text}`;
  }
  if (low.startsWith('[[status:')) {
   const parsed = parseStatusToken(full);
   if (!parsed) return full;
   const st = getWidget(parsed.id);
   return st?.state || parsed.initialState;
  }
  if (low.startsWith('[[poll:')) {
   const parsed = parsePollToken(full);
   if (!parsed) return full;
   const st = getWidget(parsed.id);
   const disp = computePollDisplay(parsed, st, ctx?.actorId || '');
   return disp.options.map((opt, idx) => `${opt} ${disp.counts[idx]}`).join(' · ');
  }
  if (low.startsWith('[[countdown:')) {
   const parsed = parseCountdownToken(full, nowMs);
   if (!parsed) return full;
   const st = getWidget(parsed.id);
   const merged = st && typeof st === 'object' ? {...parsed, ...st, label: st.label || parsed.label} : parsed;
   return `⏳ ${computeCountdownDisplay(merged, nowMs).text}`;
  }
  if (low.startsWith('[[pick:')) {
   const parsed = parsePickToken(full);
   if (!parsed) return full;
   const st = getWidget(parsed.id);
   const winnerName = st?.winner?.name || '';
   return winnerName ? `🎲 ${winnerName}` : parsed.label ? `🎲 ${parsed.label}` : '🎲 Slumpa';
  }
  if (low.startsWith('[[progress:')) {
   return computeProgressDisplay(full, ctx).label;
  }
  if (low.startsWith('{{')) {
   const parsed = parseDiceToken(full, {scopeId: ctx?.widgetScope || ''});
   if (!parsed) return full;
   const st = getWidget(parsed.id);
   const disp = computeDiceDisplay(parsed, st);
   return disp.rolled ? `🎲 ${disp.display} (${parsed.spec})` : `🎲 ${disp.display}`;
  }
  if (low.startsWith('[[qr:')) {
   const parsed = parseQrToken(full);
   if (!parsed) return full;
   return `QR: ${parsed.label}`;
  }
  return full;
 });
}
