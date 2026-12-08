// Läsning och fältextraktion av smarta live-objekt i Concept | Ark-celler:
// timers ([[timer:...]] / @timer), nedräkningar, live-klockor, tärningar ({{dice}}),
// omröstningar, status, slumpväljare, dokumentprogress och @online.
// Ren ESM utan beroenden till graph.mjs eller DOM för att undvika cirkulära beroenden.

import {
 STATUS_STATES,
 computeCountdownDisplay,
 computeDiceDisplay,
 computeOnlineDisplay,
 computePollDisplay,
 computeProgressDisplay,
 computeTimerStateDisplay,
 parseCountdownToken,
 parseDiceToken,
 parsePickToken,
 parsePollToken,
 parseStatusToken,
 parseTimerToken
} from '../suite/liveWidgets.mjs';
import {matchWorkflowSmartObjectWidgetId, parseWorkflowSmartToNumber, resolveWorkflowSmartObjectCell} from './smartObjectWidgets.mjs';

const STOCKHOLM_TZ = 'Europe/Stockholm';
const CLOCK_SECOND_KEYS = new Set(['hh:mm:ss', 'hhmmss', 'klocka', 'clock']);
const CLOCK_SEC_PART_KEYS = new Set(['ss', 'sek', 'sekund', 'second']);
const CLOCK_MINUTE_KEYS = new Set(['hh:mm', 'hhmm', 'tid', 'time']);
const CLOCK_MIN_PART_KEYS = new Set(['mm', 'min', 'minut', 'minute']);
const CLOCK_HOUR_PART_KEYS = new Set(['hh', 'timme', 'hour']);
const CURRENCY_SYMBOL_OR_CODE_RE = /\b(kr|sek|eur|usd|gbp|nok|dkk)\b|[€$£]/gi;

/** Normaliserar `now` till epoch ms. @param {Date | number | string | null | undefined} now */
function normalizeNowMs(now) {
 if (now instanceof Date) {
  const ms = now.getTime();
  return Number.isFinite(ms) ? ms : Date.now();
 }
 const n = Number(now);
 return Number.isFinite(n) && now !== null && now !== undefined && now !== '' ? n : Date.now();
}

/** Hämtar timme/minut/sekund i svensk tid (Europe/Stockholm). @param {number} nowMs */
function getStockholmClockParts(nowMs) {
 const safeDate = new Date(Number.isFinite(nowMs) ? nowMs : Date.now());
 const parts = new Intl.DateTimeFormat('en-CA', {
  timeZone: STOCKHOLM_TZ,
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false
 }).formatToParts(safeDate);
 const getNum = type => {
  const raw = Number(parts.find(p => p.type === type)?.value ?? 0);
  return Number.isFinite(raw) ? raw : 0;
 };
 const rawHour = getNum('hour');
 const hour = rawHour === 24 ? 0 : rawHour;
 const minute = getNum('minute');
 const second = getNum('second');
 const pad = n => String(n).padStart(2, '0');
 return {
  hour,
  minute,
  second,
  hhmm: `${pad(hour)}:${pad(minute)}`,
  hhmmss: `${pad(hour)}:${pad(minute)}:${pad(second)}`,
  hhStr: pad(hour),
  mmStr: pad(minute),
  ssStr: pad(second),
  secondsOfDay: hour * 3600 + minute * 60 + second
 };
}

/** Tolkar ensam live-klocktoken (`@hh:mm:ss`, `@tid`, `{{@konst.hhmmss}}` etc.). @param {string} trimmed @param {number} nowMs */
function resolveLiveClockSmartObject(trimmed, nowMs) {
 let key = '';
 if (/^@[A-Za-zÅÄÖåäö0-9_.:-]+$/i.test(trimmed)) key = trimmed.slice(1).toLowerCase();
 else {
  const m = trimmed.match(/^\{\{\s*@?(?:konst|const)\.([A-Za-zÅÄÖåäö0-9_.:-]+)\s*\}\}$/i);
  if (m) key = m[1].toLowerCase();
 }
 if (!key) return null;

 const p = getStockholmClockParts(nowMs);
 const hit = CLOCK_SECOND_KEYS.has(key)
  ? {seconds: p.secondsOfDay, text: p.hhmmss}
  : CLOCK_SEC_PART_KEYS.has(key)
    ? {seconds: p.second, text: p.ssStr}
    : CLOCK_MINUTE_KEYS.has(key)
      ? {seconds: p.hour * 3600 + p.minute * 60, text: p.hhmm}
      : CLOCK_MIN_PART_KEYS.has(key)
        ? {seconds: p.minute * 60, text: p.mmStr}
        : CLOCK_HOUR_PART_KEYS.has(key)
          ? {seconds: p.hour * 3600, text: p.hhStr}
          : null;
 if (!hit) return null;

 const val = CLOCK_SEC_PART_KEYS.has(key) ? p.second : CLOCK_MIN_PART_KEYS.has(key) ? p.minute : CLOCK_HOUR_PART_KEYS.has(key) ? p.hour : hit.seconds;
 const fields = {
  seconds: hit.seconds,
  sekunder: hit.seconds,
  minutes: hit.seconds / 60,
  minuter: hit.seconds / 60,
  hour: p.hour,
  timme: p.hour,
  minute: p.minute,
  minut: p.minute,
  second: p.second,
  sekund: p.second,
  text: hit.text
 };
 return {kind: 'clock', widgetId: `clock:${key}`, value: val, numeric: val, text: hit.text, seconds: hit.seconds, ticking: true, fields};
}

/**
 * Tolkar en Ark-cell med ett smart inline-objekt och returnerar dess aktuella värde, sekunder,
 * metadatafält och om objektet tickar i realtid. Returnerar `null` för vanliga celler och formler.
 * @param {string} rawStr
 * @param {{doc?: any, sheetId?: string, cellKey?: string, now?: Date | number | string, roomContext?: any}} [opts]
 */
export function resolveSmartObjectCell(rawStr, {doc = null, sheetId = '', cellKey = '', now = Date.now(), roomContext = null} = {}) {
 const trimmed = String(rawStr ?? '').trim();
 if (!trimmed || trimmed.startsWith('=') || !/^(\[\[|\{\{|@)/.test(trimmed)) return null;
 const nowMs = normalizeNowMs(now);

 const dice = parseDiceToken(trimmed, {scopeId: `${sheetId}:${cellKey}`});
 if (dice) {
  const disp = computeDiceDisplay(dice, doc?.liveWidgets?.[dice.id] ?? null);
  const fields = {
   total: disp.total ?? 0,
   summa: disp.total ?? 0,
   rolled: disp.rolled,
   slagen: disp.rolled,
   rolls: disp.rolls ? disp.rolls.join(',') : '',
   count: disp.count,
   sides: disp.sides,
   spec: disp.spec,
   rollcount: disp.rollCount
  };
  return {
   kind: 'dice',
   widgetId: dice.id,
   isDice: true,
   value: disp.rolled ? disp.total : trimmed,
   numeric: disp.rolled ? disp.total : null,
   text: disp.plain,
   seconds: null,
   ticking: false,
   fields
  };
 }

 const timer = parseTimerToken(trimmed, nowMs);
 if (timer) {
  const state = timer.isRoomTimer || timer.id === 'room' ? doc?.timer || doc?.liveWidgets?.room || null : doc?.liveWidgets?.[timer.id] || null;
  const disp = computeTimerStateDisplay(state, timer.specInfo, nowMs);
  const remainingMs = Math.max(0, Number(disp.remainingMs) || 0);
  const seconds = Math.max(0, Math.ceil(remainingMs / 1000));
  const durationMs = Number.isFinite(Number(state?.durationMs)) ? Math.max(0, Number(state.durationMs)) : Math.max(0, Number(timer.specInfo?.durationMs || 0));
  const elapsed = durationMs > 0 ? Math.max(0, Math.round((durationMs - remainingMs) / 1000)) : 0;
  const progress = durationMs > 0 ? Math.max(0, Math.min(1, (durationMs - remainingMs) / durationMs)) : 0;
  const ticking = Boolean(disp.running || (timer.specInfo?.kind === 'clock' && remainingMs > 0));
  const fields = {
   seconds,
   sekunder: seconds,
   ms: remainingMs,
   minutes: seconds / 60,
   minuter: seconds / 60,
   hours: seconds / 3600,
   timmar: seconds / 3600,
   running: disp.running,
   aktiv: disp.running,
   done: disp.done,
   klar: disp.done,
   duration: Math.round(durationMs / 1000),
   elapsed,
   forfluten: elapsed,
   progress,
   label: String(state?.label || timer.label || ''),
   text: disp.text
  };
  return {
   kind: 'timer',
   widgetId: timer.id,
   isRoomTimer: Boolean(timer.isRoomTimer),
   value: seconds,
   numeric: seconds,
   text: disp.text,
   seconds,
   ticking,
   fields
  };
 }

 const cd = parseCountdownToken(trimmed, nowMs);
 if (cd) {
  const wState = doc?.liveWidgets?.[cd.id] || null;
  const disp = computeCountdownDisplay(wState && typeof wState === 'object' ? {...cd, ...wState, label: wState.label || cd.label} : cd, nowMs);
  const remainingMs = Math.max(0, Number(disp.remainingMs) || 0);
  const seconds = Math.max(0, Math.ceil(remainingMs / 1000));
  const fields = {
   seconds,
   sekunder: seconds,
   ms: remainingMs,
   minutes: seconds / 60,
   minuter: seconds / 60,
   hours: seconds / 3600,
   timmar: seconds / 3600,
   days: seconds / 86400,
   dagar: seconds / 86400,
   done: disp.done,
   klar: disp.done,
   label: disp.label || '',
   text: disp.text
  };
  return {kind: 'countdown', widgetId: cd.id, value: seconds, numeric: seconds, text: disp.text, seconds, ticking: !disp.done && remainingMs > 0, fields};
 }

 const poll = parsePollToken(trimmed);
 if (poll) {
  const disp = computePollDisplay(poll, doc?.liveWidgets?.[poll.id] || null, roomContext?.actorId || '');
  let maxCount = 0;
  let topOption = '';
  for (let i = 0; i < disp.options.length; i++) {
   if (disp.counts[i] > maxCount) {
    maxCount = disp.counts[i];
    topOption = disp.options[i];
   }
  }
  const text = topOption || `${disp.totalVotes} röster`;
  const fields = {
   votes: disp.totalVotes,
   roster: disp.totalVotes,
   röster: disp.totalVotes,
   total: disp.totalVotes,
   top: topOption,
   vinnare: topOption,
   winner: topOption,
   topcount: maxCount,
   options: disp.options.length,
   myvote: disp.myVote !== null ? disp.options[disp.myVote] : '',
   text
  };
  return {
   kind: 'poll',
   widgetId: poll.id,
   value: disp.totalVotes,
   numeric: disp.totalVotes,
   text,
   seconds: null,
   ticking: false,
   options: disp.options,
   counts: disp.counts,
   fields
  };
 }

 const st = parseStatusToken(trimmed);
 if (st) {
  const state = String(doc?.liveWidgets?.[st.id]?.state || st.initialState || STATUS_STATES[0]);
  const low = state.toLowerCase();
  const done = low === 'klar' || low === 'beslutad';
  const idx = STATUS_STATES.findIndex(s => s.toLowerCase() === low);
  const fields = {state, status: state, label: st.label || '', done, klar: done, blocked: low === 'blockerad', index: idx >= 0 ? idx : 0, text: state};
  return {kind: 'status', widgetId: st.id, value: state, numeric: null, text: state, seconds: null, ticking: false, fields};
 }

 const pk = parsePickToken(trimmed);
 if (pk) {
  const wState = doc?.liveWidgets?.[pk.id] || null;
  const winner = String(wState?.winnerName || wState?.winner?.name || (typeof wState?.winner === 'string' ? wState.winner : '') || '');
  const count = Array.isArray(wState?.history) ? wState.history.length : winner ? 1 : 0;
  const fields = {winner, vinnare: winner, name: winner, namn: winner, count, antal: count, label: pk.label || '', text: winner};
  return {kind: 'pick', widgetId: pk.id, value: winner, numeric: null, text: winner, seconds: null, ticking: false, fields};
 }

 if (/^\[\[progress(?::[^\]]*)?\]\]$/i.test(trimmed)) {
  const disp = computeProgressDisplay(trimmed, {doc, ...(roomContext || {})});
  const ratio = disp.total > 0 ? disp.done / disp.total : 0;
  const fields = {
   done: disp.done,
   klar: disp.done,
   klara: disp.done,
   total: disp.total,
   totalt: disp.total,
   ratio,
   percent: Math.round(ratio * 100),
   procent: Math.round(ratio * 100),
   text: disp.label
  };
  return {kind: 'progress', widgetId: 'progress:doc', value: ratio, numeric: ratio, text: disp.label, seconds: null, ticking: false, fields};
 }

 if (/^@online$/i.test(trimmed)) {
  const disp = computeOnlineDisplay(roomContext || {});
  const fields = {count: disp.count, antal: disp.count, online: disp.count, text: disp.label};
  return {kind: 'online', widgetId: 'online', value: disp.count, numeric: disp.count, text: disp.label, seconds: null, ticking: false, fields};
 }

 return resolveWorkflowSmartObjectCell(trimmed, {doc, sheetId, cellKey, nowMs, roomContext}) || resolveLiveClockSmartObject(trimmed, nowMs);
}

/**
 * Konverterar smart objekt, tal eller tidssträng (`"04:30"`, `"1h 30m"`, `"⏱ 02:15 · Paus"`) till sekunder.
 * @param {any} val
 * @param {any} [smartObj]
 * @returns {number | null}
 */
export function parseDurationToSeconds(val, smartObj = null) {
 if (smartObj && typeof smartObj.seconds === 'number' && Number.isFinite(smartObj.seconds)) return smartObj.seconds;
 if (typeof val === 'number' && Number.isFinite(val)) return val;
 if (typeof val !== 'string') return null;

 // Rensa ikonprefix och eventuell etikett efter '·'
 const stripped = val
  .trim()
  .replace(/^[^\dA-Za-z+-]+/, '')
  .split('·')[0]
  .trim();
 if (!stripped) return null;

 const dayClockMatch = stripped.match(/^(\d+)\s*d\s+(\d{1,2}):(\d{2}):(\d{2})$/i);
 if (dayClockMatch) return Number(dayClockMatch[1]) * 86400 + Number(dayClockMatch[2]) * 3600 + Number(dayClockMatch[3]) * 60 + Number(dayClockMatch[4]);
 const hmsMatch = stripped.match(/^(\d{1,3}):(\d{2}):(\d{2})$/);
 if (hmsMatch) return Number(hmsMatch[1]) * 3600 + Number(hmsMatch[2]) * 60 + Number(hmsMatch[3]);
 const msMatch = stripped.match(/^(\d{1,3}):(\d{2})$/);
 if (msMatch) return Number(msMatch[1]) * 60 + Number(msMatch[2]);

 const unitParts = [...stripped.matchAll(/(\d+(?:[.,]\d+)?)\s*(dagar|dag|d|tim|h|t|hrs|hr|min|m|sek|sec|s)\b/gi)];
 const matchedLen = unitParts.reduce((acc, m) => acc + m[0].replace(/\s+/g, '').length, 0);
 if (unitParts.length > 0 && matchedLen === stripped.replace(/\s+/g, '').length) {
  let total = 0;
  for (const m of unitParts) {
   const num = Number(m[1].replace(',', '.'));
   const u = m[2].toLowerCase();
   if (!Number.isFinite(num)) return null;
   total +=
    u === 'd' || u === 'dag' || u === 'dagar'
     ? num * 86400
     : u === 'h' || u === 'tim' || u === 't' || u === 'hr' || u === 'hrs'
       ? num * 3600
       : u === 'm' || u === 'min'
         ? num * 60
         : num;
  }
  return total;
 }

 const compact = stripped.replace(/\s+/g, '');
 const plainNum = Number(compact.replace(',', '.'));
 return Number.isFinite(plainNum) && /^[-+]?\d+(?:[.,]\d+)?$/.test(compact) ? plainNum : null;
}

/**
 * Konverterar smart objekt eller text/tid/valuta/procent till rent tal.
 * @param {any} val
 * @param {any} [smartObj]
 * @returns {number | null}
 */
export function parseSmartToNumber(val, smartObj = null) {
 if (smartObj) {
  if (typeof smartObj.numeric === 'number' && Number.isFinite(smartObj.numeric)) return smartObj.numeric;
  if (typeof smartObj.seconds === 'number' && Number.isFinite(smartObj.seconds)) return smartObj.seconds;
  if (smartObj.kind === 'dice') return 0;
  if (smartObj.kind === 'status') return smartObj.fields?.done ? 1 : 0;
  if (smartObj.kind === 'pick') return Number(smartObj.fields?.count || 0);
  const wfNum = parseWorkflowSmartToNumber(smartObj);
  if (wfNum !== null) return wfNum;
 }
 if (typeof val === 'number' && Number.isFinite(val)) return val;
 if (typeof val === 'boolean') return val ? 1 : 0;
 if (typeof val !== 'string') return null;

 const trimmed = val.trim();
 if (!trimmed) return null;
 if (trimmed.includes(':') || /\d\s*(?:dagar|dag|d|tim|h|t|hrs|hr|min|m|sek|sec|s)\b/i.test(trimmed)) {
  const durSec = parseDurationToSeconds(trimmed);
  if (durSec !== null) return durSec;
 }

 const isPct = /%$/.test(trimmed);
 const cleaned = trimmed
  .replace(/%$/, '')
  .replace(CURRENCY_SYMBOL_OR_CODE_RE, '')
  .replace(/[\s\u00a0]+/g, '')
  .replace(',', '.');
 if (!/^[-+]?(?:\d+\.?\d*|\.\d+)$/.test(cleaned)) return null;
 const num = Number(cleaned);
 return Number.isFinite(num) ? (isPct ? num / 100 : num) : null;
}

/**
 * Hämtar namngivet fält eller röstalternativ från ett smart objekt (`=SMART(A1; "running")` etc.).
 * @param {any} smartObj
 * @param {any} fieldName
 * @param {any} [fallbackVal]
 */
export function getSmartObjectField(smartObj, fieldName, fallbackVal = '') {
 if (fieldName === undefined || fieldName === null || String(fieldName).trim() === '') {
  return smartObj ? (smartObj.numeric ?? smartObj.value ?? smartObj.text ?? '') : (fallbackVal ?? '');
 }
 const key = String(fieldName).trim().toLowerCase();
 if (smartObj) {
  if (key === 'kind' || key === 'typ') return smartObj.kind;
  if (smartObj.fields && Object.hasOwn(smartObj.fields, key)) return smartObj.fields[key];
  if (smartObj.kind === 'poll' && Array.isArray(smartObj.options) && Array.isArray(smartObj.counts)) {
   if (/^\d+$/.test(key)) {
    const idx = Number(key) - 1;
    if (idx >= 0 && idx < smartObj.counts.length) return smartObj.counts[idx];
   }
   const optIdx = smartObj.options.findIndex(opt => String(opt).trim().toLowerCase() === key);
   if (optIdx >= 0) return smartObj.counts[optIdx] ?? 0;
  }
 }
 if (key === 'seconds' || key === 'sekunder') return parseDurationToSeconds(fallbackVal, smartObj) ?? '';
 if (key === 'number' || key === 'tal' || key === 'value' || key === 'värde') return parseSmartToNumber(fallbackVal, smartObj) ?? '';
 if (key === 'text') return String(smartObj?.text ?? fallbackVal ?? '');
 return '';
}

/**
 * Hittar alla cellnycklar i ett blad som innehåller en viss live-widget (eller rums-timer).
 * @param {any} sheet
 * @param {string} sheetId
 * @param {string} widgetId
 * @param {{isRoomTimer?: boolean}} [opts]
 * @returns {string[]}
 */
export function findSmartObjectCellKeysForWidget(sheet, sheetId, widgetId, {isRoomTimer = false} = {}) {
 const keys = [];
 const cells = sheet?.cells;
 if (!cells || (!widgetId && !isRoomTimer)) return keys;
 for (const [key, cell] of Object.entries(cells)) {
  const trimmed = String(cell?.raw ?? '').trim();
  if (!trimmed || trimmed.startsWith('=')) continue;
  if (isRoomTimer) {
   const t = parseTimerToken(trimmed);
   if (t && (t.isRoomTimer || t.id === 'room')) keys.push(key);
   continue;
  }
  const matched =
   parseTimerToken(trimmed)?.id === widgetId ||
   parseCountdownToken(trimmed)?.id === widgetId ||
   parsePollToken(trimmed)?.id === widgetId ||
   parseStatusToken(trimmed)?.id === widgetId ||
   parsePickToken(trimmed)?.id === widgetId ||
   parseDiceToken(trimmed, {scopeId: `${sheetId}:${key}`})?.id === widgetId ||
   matchWorkflowSmartObjectWidgetId(trimmed, {sheetId, cellKey: key, widgetId});
  if (matched) keys.push(key);
 }
 return keys;
}

/**
 * Returnerar cellnycklar i ett blad vars smarta objekt tickar nu eller nyss avslutade ett tick (1 -> 0).
 * @param {any} sheet
 * @param {any} doc
 * @param {string} sheetId
 * @param {Date | number} [now]
 * @param {any} [roomContext]
 * @param {Record<string, any> | null} [prevEvalCells]
 * @returns {string[]}
 */
export function findTickingSmartObjectKeys(sheet, doc, sheetId, now = Date.now(), roomContext = null, prevEvalCells = null) {
 const keys = [];
 const cells = sheet?.cells;
 if (!cells) return keys;
 for (const [key, cell] of Object.entries(cells)) {
  const trimmed = String(cell?.raw ?? '').trim();
  if (!trimmed || trimmed.startsWith('=') || !/^(\[\[|\{\{|@)/.test(trimmed)) continue;
  const smart = resolveSmartObjectCell(trimmed, {doc, sheetId, cellKey: key, now, roomContext});
  if (!smart) continue;
  const wasTicking = Boolean(prevEvalCells?.[key]?.smartObject?.ticking);
  if (
   smart.ticking ||
   (wasTicking && (smart.kind === 'timer' || smart.kind === 'countdown' || smart.kind === 'clock' || smart.kind === 'stopwatch' || smart.kind === 'pomodoro'))
  ) {
   keys.push(key);
  }
 }
 return keys;
}
