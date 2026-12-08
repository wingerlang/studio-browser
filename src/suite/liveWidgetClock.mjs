// Klock-, timer-, nedräknings-, tidtagnings- och pomodoro-widgets för Concept-sviten (< 500 rader).
// Ren, deterministisk ESM utan externa beroenden eller .innerHTML.

const STOCKHOLM_TZ = 'Europe/Stockholm';
let _widgetIdSeq = 0;

/** Genererar ett kort, kollisionsfritt och token-säkert widget-id. */
export function createWidgetId(prefix = 'w') {
 const cleanPrefix = String(prefix || 'w').replace(/[^A-Za-z0-9_-]/g, '') || 'w';
 _widgetIdSeq = (_widgetIdSeq + 1) % 1_000_000;
 return `${cleanPrefix}_${Date.now().toString(36)}_${_widgetIdSeq.toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

/** Skapar stabilt hash-id för deterministiska inline-widgets. */
export function hashWidgetKey(input) {
 let h = 2166136261;
 const txt = String(input ?? '');
 for (let i = 0; i < txt.length; i++) {
  h ^= txt.charCodeAt(i);
  h = Math.imul(h, 16777619);
 }
 return (h >>> 0).toString(36);
}

/** Delar upp `raw` på semikolon `;` utanför citattecken `"..."` och nästade `{{...}}`. */
export function splitMustacheParams(raw) {
 const str = String(raw ?? '');
 if (!str) return [];
 const out = [];
 let start = 0;
 let depth = 0;
 let inQuotes = false;
 for (let i = 0; i < str.length; i++) {
  const ch = str[i];
  if (ch === '\\' && inQuotes) {
   i += 1;
  } else if (ch === '"') {
   inQuotes = !inQuotes;
  } else if (!inQuotes) {
   if (ch === '{' && str[i + 1] === '{') {
    depth += 1;
    i += 1;
   } else if (ch === '}' && str[i + 1] === '}') {
    depth = Math.max(0, depth - 1);
    i += 1;
   } else if (ch === ';' && depth === 0) {
    out.push(str.slice(start, i).trim());
    start = i + 1;
   }
  }
 }
 out.push(str.slice(start).trim());
 return out.filter(Boolean).map(s => (s.length >= 2 && s.startsWith('"') && s.endsWith('"') ? s.slice(1, -1).replace(/\\"/g, '"') : s));
}

const STOCKHOLM_FMT = new Intl.DateTimeFormat('en-CA', {
 timeZone: STOCKHOLM_TZ,
 year: 'numeric',
 month: '2-digit',
 day: '2-digit',
 hour: '2-digit',
 minute: '2-digit',
 second: '2-digit',
 hour12: false
});

function getStockholmWallParts(epochMs = Date.now()) {
 const ms = Number.isFinite(Number(epochMs)) ? Number(epochMs) : Date.now();
 const parts = STOCKHOLM_FMT.formatToParts(new Date(ms));
 const get = t => Number(parts.find(p => p.type === t)?.value ?? 0);
 const hourRaw = get('hour');
 return {year: get('year'), month: get('month'), day: get('day'), hour: hourRaw === 24 ? 0 : hourRaw, minute: get('minute'), second: get('second')};
}

function stockholmWallToUtcMs(year, month, day, hour = 0, minute = 0, second = 0) {
 const utcGuess = Date.UTC(year, month - 1, day, hour, minute, second);
 const p1 = getStockholmWallParts(utcGuess);
 const c1 = utcGuess + (utcGuess - Date.UTC(p1.year, p1.month - 1, p1.day, p1.hour, p1.minute, p1.second));
 const p2 = getStockholmWallParts(c1);
 return c1 + (utcGuess - Date.UTC(p2.year, p2.month - 1, p2.day, p2.hour, p2.minute, p2.second));
}

function isValidCalendarDate(year, month, day) {
 if (month < 1 || month > 12 || day < 1 || day > 31) return false;
 const d = new Date(Date.UTC(year, month - 1, day));
 return d.getUTCFullYear() === year && d.getUTCMonth() === month - 1 && d.getUTCDate() === day;
}

const pad2 = n => String(n).padStart(2, '0');

function parseHhMmString(rawTime) {
 const m = String(rawTime || '')
  .trim()
  .match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
 if (!m) return null;
 const [hour, minute, second] = [Number(m[1]), Number(m[2]), m[3] !== undefined ? Number(m[3]) : 0];
 if (hour > 23 || minute > 59 || second > 59) return null;
 return {hour, minute, second, targetHhMm: m[3] !== undefined ? `${pad2(hour)}:${pad2(minute)}:${pad2(second)}` : `${pad2(hour)}:${pad2(minute)}`};
}

/** Beräknar ms till nästa förekomst av `HH:MM` (eller `HH:MM:SS`) i Europe/Stockholm. */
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

const formatSecClock = totalSec => {
 const [hours, mins, secs] = [Math.floor(totalSec / 3600), Math.floor((totalSec % 3600) / 60), totalSec % 60];
 return hours > 0 ? `${pad2(hours)}:${pad2(mins)}:${pad2(secs)}` : `${pad2(mins)}:${pad2(secs)}`;
};
const scopedWidgetId = (prefix, scopeId, key) => (String(scopeId || '').trim() ? `${prefix}:${String(scopeId).trim()}:${key}` : `${prefix}:${key}`);
const ROOM_TIMER_INFO = {isRoomTimer: true, id: 'room', spec: '', label: '', specInfo: {kind: 'duration', specText: '', durationMs: 0, label: ''}};

/** Formaterar millisekunder som `MM:SS` eller `HH:MM:SS`. */
export function formatCountdownMs(ms) {
 const num = Number(ms || 0);
 if (!Number.isFinite(num) || num <= 0) return '00:00';
 return formatSecClock(Math.max(0, Math.ceil(num / 1000)));
}

/** Tolkar timer-specifikation som varaktighet (`5m`, `90s`, `1h30m Paus`) eller klockslag (`14:30`). */
export function parseTimerSpec(rawSpec, now = Date.now()) {
 const str = String(rawSpec ?? '').trim();
 if (!str) return null;
 const clockMatch = str.match(/^(\d{1,2}:\d{2}(?::\d{2})?)(?:\s+([\s\S]+))?$/);
 if (clockMatch) {
  const pt = parseHhMmString(clockMatch[1]);
  if (!pt) return null;
  return {
   kind: 'clock',
   targetHhMm: pt.targetHhMm,
   specText: pt.targetHhMm,
   durationMs: msUntilNextOccurrence(pt.targetHhMm, now),
   label: String(clockMatch[2] || '').trim()
  };
 }
 const durMatch = str.match(/^((?:\d+\s*(?:h|tim|t|m|min|s|sek)(?:\s+(?=\d+\s*(?:h|tim|t|m|min|s|sek)))?)+)(?:\s+([\s\S]+))?$/i);
 if (!durMatch) return null;
 let totalMs = 0;
 let matchedUnits = 0;
 for (const u of durMatch[1].matchAll(/(\d+)\s*(h|tim|t|m|min|s|sek)/gi)) {
  const val = Number(u[1]);
  const unit = u[2].toLowerCase();
  matchedUnits += 1;
  totalMs += unit === 'h' || unit === 'tim' || unit === 't' ? val * 3_600_000 : unit === 'm' || unit === 'min' ? val * 60_000 : val * 1_000;
 }
 if (!matchedUnits) return null;
 return {kind: 'duration', specText: durMatch[1].replace(/\s+/g, ''), durationMs: Math.max(0, totalMs), label: String(durMatch[2] || '').trim()};
}

/** Skapar kanonisk `[[timer:<id>|<spec>|<label>]]`-token. */
export function createTimerToken(rawArg, id = createWidgetId('t')) {
 const safeId = String(id || createWidgetId('t')).replace(/[|\]]/g, '') || createWidgetId('t');
 const parsed = parseTimerSpec(rawArg);
 if (!parsed) {
  const lbl = String(rawArg ?? '')
   .replace(/[|\]]/g, '')
   .trim();
  return lbl ? `[[timer:${safeId}|5m|${lbl}]]` : `[[timer:${safeId}|5m]]`;
 }
 const cleanSpec = parsed.specText.replace(/[|\]]/g, '');
 const cleanLabel = parsed.label.replace(/[|\]]/g, '').trim();
 return cleanLabel ? `[[timer:${safeId}|${cleanSpec}|${cleanLabel}]]` : `[[timer:${safeId}|${cleanSpec}]]`;
}

/** Tolkar `[[timer:<id>|<spec>|<label>]]`, `{{timer(:spec)}}` eller `@timer`. */
export function parseTimerToken(rawToken, now = Date.now(), {scopeId = ''} = {}) {
 const raw = String(rawToken || '').trim();
 if (/^@timer$/i.test(raw)) return ROOM_TIMER_INFO;
 const mm = raw.match(/^\{\{\s*timer(?:\s*:\s*([\s\S]*?))?\s*\}\}$/i);
 if (mm) {
  const {clean, tag} = extractHashTag(mm[1] || '');
  if (/^(?:room|rum)$/i.test(clean)) return ROOM_TIMER_INFO;
  const parts = splitMustacheParams(clean);
  const first = parts[0] || '';
  const parsedFirst = first ? parseTimerSpec(first, now) || parseTimerEditSpec(first, now) : null;
  const specInfo = parsedFirst || parseTimerSpec('5m', now);
  const label = parts[1] || (!parsedFirst && first ? first : parsedFirst?.label || '');
  const key = tag || (clean ? hashWidgetKey(clean) : 'default');
  return {isRoomTimer: false, id: scopedWidgetId('timer', scopeId, key), spec: specInfo.specText, label, specInfo: {...specInfo, label}};
 }
 const m = raw.match(/^\[\[timer:([^|\]]+)(?:\|([^|\]]*))?(?:\|([^\]]*))?\]\]$/i);
 if (!m) return null;
 const specRaw = String(m[2] || '').trim();
 const specInfo = parseTimerSpec(specRaw, now);
 const label = String(m[3] || '').trim() || specInfo?.label || '';
 return {
  isRoomTimer: false,
  id: m[1].trim(),
  spec: specInfo?.specText || specRaw,
  label,
  specInfo: specInfo ? {...specInfo, label} : {kind: 'duration', specText: specRaw, durationMs: 0, label}
 };
}

/** Tolkar fri timer-inmatning (`5m`, `90s`, `14:30`, `7`). */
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
   return {
    kind: 'duration',
    specText: totalSec % 60 === 0 ? `${totalSec / 60}m` : `${totalSec}s`,
    durationMs: totalSec * 1000,
    label: String(numOnly[2] || '').trim()
   };
  }
 }
 return null;
}

/** Returnerar tolkad timer-info om hela texten enbart består av en `[[timer:...]]`, `{{timer...}}` eller `@timer`. */
export function extractSingleTimerToken(rawText, now = Date.now()) {
 const trimmed = String(rawText ?? '').trim();
 if (
  !trimmed ||
  (!/^@timer$/i.test(trimmed) && !/^\[\[timer:[^|\]]+(?:\|[^\]]*)?\]\]$/i.test(trimmed) && !/^\{\{\s*timer(?:\s*:[\s\S]*)?\s*\}\}$/i.test(trimmed))
 )
  return null;
 return parseTimerToken(trimmed, now);
}

function readTimerRemainingMs(state, baseDuration, nowMs) {
 if (!state || typeof state !== 'object') return baseDuration;
 if (state.running && Number.isFinite(Number(state.endsAt))) return Math.max(0, Number(state.endsAt) - nowMs);
 if (state.running && Number.isFinite(Number(state.startedAt)) && Number.isFinite(Number(state.remainingMs))) {
  return Math.max(0, Number(state.remainingMs) - Math.max(0, nowMs - Number(state.startedAt)));
 }
 return Number.isFinite(Number(state.remainingMs)) ? Math.max(0, Number(state.remainingMs)) : baseDuration;
}

/** Beräknar visningstext och kvarvarande tid för en timer. */
export function computeTimerStateDisplay(timerState, specInfo, now = Date.now()) {
 const nowMs = Number.isFinite(Number(now)) ? Number(now) : Date.now();
 const baseDuration = Number.isFinite(Number(timerState?.durationMs))
  ? Math.max(0, Number(timerState.durationMs))
  : Math.max(0, Number(specInfo?.durationMs || 0));
 const isClockInit = (!timerState || typeof timerState !== 'object') && specInfo?.kind === 'clock' && specInfo.targetHhMm;
 const remainingMs = isClockInit ? msUntilNextOccurrence(specInfo.targetHhMm, nowMs) : readTimerRemainingMs(timerState, baseDuration, nowMs);
 const running = isClockInit ? remainingMs > 0 : Boolean(timerState?.running && remainingMs > 0);
 const hasTarget = Boolean(timerState || baseDuration > 0 || specInfo?.kind === 'clock');
 const done = hasTarget && remainingMs <= 0;
 const timeText = formatCountdownMs(remainingMs);
 const lbl = String(timerState?.label || specInfo?.label || '').trim();
 return {text: lbl ? `${timeText} · ${lbl}` : timeText, remainingMs, running, done};
}

/** Tolkar nedräkningsspecifikation: `YYYY-MM-DD`, `YYYY-MM-DD HH:MM`, eller `HH:MM`. */
export function parseCountdownSpec(rawSpec, now = Date.now()) {
 const str = String(rawSpec ?? '').trim();
 if (!str) return null;
 const dm = str.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{1,2}:\d{2}(?::\d{2})?))?(?:\s+([\s\S]+))?$/);
 if (dm) {
  const [year, month, day] = [Number(dm[1]), Number(dm[2]), Number(dm[3])];
  if (!isValidCalendarDate(year, month, day)) return null;
  let [hour, minute, second, specText] = [0, 0, 0, `${dm[1]}-${dm[2]}-${dm[3]}`];
  if (dm[4]) {
   const pt = parseHhMmString(dm[4]);
   if (!pt) return null;
   ({hour, minute, second} = pt);
   specText = `${specText} ${pt.targetHhMm}`;
  }
  return {kind: 'datetime', specText, targetMs: stockholmWallToUtcMs(year, month, day, hour, minute, second), label: String(dm[5] || '').trim()};
 }
 const tm = str.match(/^(\d{1,2}:\d{2}(?::\d{2})?)(?:\s+([\s\S]+))?$/);
 if (!tm) return null;
 const pt = parseHhMmString(tm[1]);
 if (!pt) return null;
 const cur = getStockholmWallParts(now);
 return {
  kind: 'time',
  specText: pt.targetHhMm,
  targetMs: stockholmWallToUtcMs(cur.year, cur.month, cur.day, pt.hour, pt.minute, pt.second),
  label: String(tm[2] || '').trim()
 };
}

/** Skapar `[[countdown:<id>|<spec>|<label>]]`-token. */
export function createCountdownToken(rawArg, id = createWidgetId('cd')) {
 const safeId = String(id || createWidgetId('cd')).replace(/[|\]]/g, '') || createWidgetId('cd');
 const parsed = parseCountdownSpec(rawArg);
 if (!parsed) return '';
 const cleanLabel = parsed.label.replace(/[|\]]/g, '').trim();
 return cleanLabel ? `[[countdown:${safeId}|${parsed.specText}|${cleanLabel}]]` : `[[countdown:${safeId}|${parsed.specText}]]`;
}

/** Tolkar `[[countdown:<id>|<spec>|<label>]]` eller `{{countdown:...}}`. */
export function parseCountdownToken(rawToken, now = Date.now(), {scopeId = ''} = {}) {
 const raw = String(rawToken || '').trim();
 const mm = raw.match(/^\{\{\s*(?:countdown|nedräkning|nedrakning)(?:\s*:\s*([\s\S]*?))?\s*\}\}$/i);
 if (mm) {
  const {clean, tag} = extractHashTag(mm[1] || '');
  const parts = splitMustacheParams(clean);
  const specInfo = parseCountdownSpec(parts[0] || '17:00', now);
  if (!specInfo) return null;
  const label = parts[1] || specInfo.label || '';
  const key = tag || (clean ? hashWidgetKey(clean) : 'default');
  return {id: scopedWidgetId('cd', scopeId, key), spec: specInfo.specText, targetMs: specInfo.targetMs, label};
 }
 const m = raw.match(/^\[\[countdown:([^|\]]+)\|([^|\]]+)(?:\|([^\]]*))?\]\]$/i);
 if (!m) return null;
 const specInfo = parseCountdownSpec(m[2].trim(), now);
 if (!specInfo) return null;
 return {id: m[1].trim(), spec: specInfo.specText, targetMs: specInfo.targetMs, label: String(m[3] || '').trim() || specInfo.label || ''};
}

/** Beräknar visningstext, kvarvarande tid och `done` för en nedräkning. */
export function computeCountdownDisplay(specOrToken, now = Date.now()) {
 const nowMs = Number.isFinite(Number(now)) ? Number(now) : Date.now();
 let parsed = null;
 if (typeof specOrToken === 'string')
  parsed = specOrToken.trim().startsWith('[[') ? parseCountdownToken(specOrToken, nowMs) : parseCountdownSpec(specOrToken, nowMs);
 else if (specOrToken && typeof specOrToken === 'object') {
  parsed = Number.isFinite(Number(specOrToken.targetMs)) ? specOrToken : specOrToken.spec ? parseCountdownSpec(specOrToken.spec, nowMs) : null;
  if (parsed && specOrToken.label) parsed = {...parsed, label: specOrToken.label};
 }
 if (!parsed || !Number.isFinite(Number(parsed.targetMs))) return {text: 'Ogiltigt datum', remainingMs: 0, done: false, label: ''};
 const remainingMs = Math.max(0, Number(parsed.targetMs) - nowMs);
 const done = remainingMs <= 0;
 let timeStr = formatCountdownMs(remainingMs);
 if (remainingMs >= 86_400_000) {
  const totalSec = Math.max(0, Math.ceil(remainingMs / 1000));
  const days = Math.floor(totalSec / 86_400);
  const remSec = totalSec % 86_400;
  timeStr = `${days}d ${pad2(Math.floor(remSec / 3600))}:${pad2(Math.floor((remSec % 3600) / 60))}:${pad2(remSec % 60)}`;
 }
 const label = String(parsed.label || '').trim();
 return {text: label ? `${timeStr} · ${label}` : timeStr, remainingMs, done, targetMs: Number(parsed.targetMs), label};
}

function extractHashTag(str) {
 const m = String(str || '').match(/#([A-Za-z0-9_-]+)\s*$/);
 return m ? {clean: str.slice(0, m.index).trim(), tag: m[1].trim()} : {clean: String(str || '').trim(), tag: ''};
}

/** Tolkar `{{tidtagning}}` / `{{stopwatch}}` / `{{tidtagning:Etikett}}`. */
export function parseStopwatchToken(rawToken, {scopeId = ''} = {}) {
 const str = String(rawToken ?? '').trim();
 const m = str.match(/^\{\{\s*(tidtagning|stopwatch)(?:\s*:\s*([\s\S]*?))?\s*\}\}$/i);
 if (!m) return null;
 const {clean, tag} = extractHashTag(m[2] || '');
 const label = splitMustacheParams(clean)[0] || '';
 const key = tag || (label ? hashWidgetKey(label) : 'default');
 return {kind: 'stopwatch', id: scopedWidgetId('stopwatch', scopeId, key), label, tag, raw: str};
}

/** Beräknar förfluten tid och visning för uppräknande tidtagning. */
export function computeStopwatchDisplay(parsed, state, now = Date.now()) {
 const nowMs = Number.isFinite(Number(now)) ? Number(now) : Date.now();
 const baseAcc = Number.isFinite(Number(state?.accumulatedMs)) ? Math.max(0, Number(state.accumulatedMs)) : 0;
 const running = Boolean(state?.running && Number.isFinite(Number(state?.startedAt)));
 const elapsedMs = running ? baseAcc + Math.max(0, nowMs - Number(state.startedAt)) : baseAcc;
 const totalSec = Math.floor(elapsedMs / 1000);
 const timeText = formatSecClock(totalSec);
 const label = String(state?.label || parsed?.label || '').trim();
 const text = label ? `${timeText} · ${label}` : timeText;
 return {elapsedMs, seconds: totalSec, running, laps: Array.isArray(state?.laps) ? state.laps : [], label, text, display: text};
}

/** Tolkar `{{pomodoro}}` / `{{fokus}}` / `{{pomodoro:25/5; Etikett}}`. */
export function parsePomodoroToken(rawToken, {scopeId = ''} = {}) {
 const str = String(rawToken ?? '').trim();
 const m = str.match(/^\{\{\s*(pomodoro|fokus)(?:\s*:\s*([\s\S]*?))?\s*\}\}$/i);
 if (!m) return null;
 const {clean, tag} = extractHashTag(m[2] || '');
 let [workMin, breakMin, label] = [25, 5, ''];
 for (const part of splitMustacheParams(clean)) {
  const rm = part.match(/^(\d{1,3})\s*\/\s*(\d{1,3})$/);
  if (rm) {
   workMin = Math.max(1, Math.min(180, Number(rm[1])));
   breakMin = Math.max(1, Math.min(60, Number(rm[2])));
  } else if (!label) label = part;
 }
 const key = tag || (label ? hashWidgetKey(`${label}:${workMin}/${breakMin}`) : 'default');
 const id = scopedWidgetId('pomodoro', scopeId, key);
 return {kind: 'pomodoro', id, workMs: workMin * 60_000, breakMs: breakMin * 60_000, workMin, breakMin, label, tag, raw: str};
}

/** Beräknar aktiv fas, kvarvarande tid och antal cykler för Pomodoro / Fokus-timer. */
export function computePomodoroDisplay(parsed, state, now = Date.now()) {
 const nowMs = Number.isFinite(Number(now)) ? Number(now) : Date.now();
 const workMs = Number.isFinite(Number(state?.workMs)) ? Number(state.workMs) : Number(parsed?.workMs || 25 * 60_000);
 const breakMs = Number.isFinite(Number(state?.breakMs)) ? Number(state.breakMs) : Number(parsed?.breakMs || 5 * 60_000);
 const phase = state?.phase === 'break' ? 'break' : 'work';
 const phaseLabel = phase === 'work' ? 'Fokus' : 'Paus';
 const phaseDur = phase === 'work' ? workMs : breakMs;
 const disp = computeTimerStateDisplay(state ? {...state, durationMs: phaseDur} : null, {kind: 'duration', durationMs: phaseDur, label: ''}, nowMs);
 const label = String(state?.label || parsed?.label || '').trim();
 const text = `${formatCountdownMs(disp.remainingMs)} · ${phaseLabel}${label ? ` · ${label}` : ''}`;
 return {
  phase,
  phaseLabel,
  remainingMs: disp.remainingMs,
  seconds: Math.ceil(disp.remainingMs / 1000),
  running: disp.running,
  done: disp.done,
  cycles: Number(state?.cycles) || 0,
  label,
  text,
  display: text
 };
}

/** Reducer för timer-operationer (`start`, `pause`, `add`, `set`, `reset`, `toggle`). */
export function applyTimerUpdate(cur, id, p, action, nowMs, updatedBy) {
 const hasDuration = v => v !== null && v !== undefined && v !== '' && typeof v !== 'boolean' && Number.isFinite(Number(v));
 const parsedSpec = p.spec ? parseTimerSpec(p.spec, nowMs) : null;
 const baseDuration = hasDuration(p.durationMs)
  ? Math.max(0, Number(p.durationMs))
  : hasDuration(cur.durationMs)
    ? Math.max(0, Number(cur.durationMs))
    : Math.max(0, Number(parsedSpec?.durationMs || 0));
 const curRemaining = readTimerRemainingMs(cur, baseDuration, nowMs);
 const act = action === 'toggle' ? (cur.running && curRemaining > 0 ? 'pause' : 'start') : action || 'start';
 const labelPatch = p.label !== undefined ? {label: String(p.label)} : parsedSpec?.label && !cur.label ? {label: parsedSpec.label} : {};
 const build = (dur, rem, run, extraLabel = labelPatch) => ({
  ok: true,
  widget: {
   ...cur,
   ...extraLabel,
   kind: 'timer',
   id,
   durationMs: dur,
   remainingMs: rem,
   running: run,
   startedAt: run ? nowMs : null,
   endsAt: run ? nowMs + rem : null,
   updatedAt: nowMs,
   updatedBy
  }
 });
 if (act === 'start') {
  const rem = curRemaining > 0 ? curRemaining : baseDuration;
  return build(baseDuration, rem, rem > 0);
 }
 if (act === 'pause') return build(baseDuration, curRemaining, false);
 if (act === 'add') {
  const rem = Math.max(0, curRemaining + (Number.isFinite(Number(p.deltaMs)) ? Number(p.deltaMs) : 60_000));
  return build(Math.max(baseDuration, rem), rem, Boolean(cur.running && rem > 0));
 }
 if (act === 'set') {
  const setSpec = p.spec !== undefined ? parseTimerEditSpec(p.spec, nowMs) : null;
  const targetMs = hasDuration(p.durationMs) ? Math.max(0, Number(p.durationMs)) : setSpec ? Math.max(0, Number(setSpec.durationMs || 0)) : baseDuration;
  const explicitLbl = p.label !== undefined ? {label: String(p.label).trim()} : setSpec?.label ? {label: setSpec.label} : {};
  return build(targetMs, targetMs, Boolean(p.autoStart || (p.keepRunning && cur.running)) && targetMs > 0, explicitLbl);
 }
 if (act === 'reset') {
  const resetMs = hasDuration(p.durationMs)
   ? Math.max(0, Number(p.durationMs))
   : parsedSpec?.kind === 'clock' && p.durationMs === undefined
     ? Math.max(0, Number(parsedSpec.durationMs || 0))
     : baseDuration;
  return build(resetMs, resetMs, false);
 }
 return {ok: false, error: `Okänd timer-åtgärd: ${act}`};
}

/** Reducer för `stopwatch` och `pomodoro`. */
export function applyClockWorkflowUpdate(kind, cur, id, p, action, nowMs, updatedBy) {
 const ok = extra => ({ok: true, widget: {...cur, kind, id, ...extra, updatedAt: nowMs, updatedBy}});
 if (kind === 'stopwatch') {
  const baseAcc = Number.isFinite(Number(cur.accumulatedMs)) ? Math.max(0, Number(cur.accumulatedMs)) : 0;
  const elapsed = cur.running && Number.isFinite(Number(cur.startedAt)) ? baseAcc + Math.max(0, nowMs - Number(cur.startedAt)) : baseAcc;
  const act = action === 'toggle' ? (cur.running ? 'pause' : 'start') : action || 'start';
  if (act === 'start') return ok({running: true, startedAt: cur.running ? cur.startedAt : nowMs, accumulatedMs: baseAcc});
  if (act === 'pause') return ok({running: false, startedAt: null, accumulatedMs: elapsed});
  if (act === 'lap') return ok({laps: [...(Array.isArray(cur.laps) ? cur.laps : []), {at: nowMs, elapsedMs: elapsed}].slice(-20)});
  if (act === 'reset') return ok({running: false, startedAt: null, accumulatedMs: 0, laps: []});
  return {ok: false, error: `Okänd tidtagningsåtgärd: ${act}`};
 }
 const workMs = Number.isFinite(Number(p.workMs ?? cur.workMs)) ? Number(p.workMs ?? cur.workMs) : 25 * 60_000;
 const breakMs = Number.isFinite(Number(p.breakMs ?? cur.breakMs)) ? Number(p.breakMs ?? cur.breakMs) : 5 * 60_000;
 const phase = cur.phase === 'break' ? 'break' : 'work';
 const phaseDur = phase === 'work' ? workMs : breakMs;
 const act = action === 'skip' || action === 'next' || action === 'nextphase' ? 'next' : action;
 if (act === 'next') {
  const nextPhase = phase === 'work' ? 'break' : 'work';
  const nextDur = nextPhase === 'work' ? workMs : breakMs;
  const cycles = (Number(cur.cycles) || 0) + (phase === 'work' ? 1 : 0);
  return ok({workMs, breakMs, phase: nextPhase, durationMs: nextDur, remainingMs: nextDur, running: false, startedAt: null, endsAt: null, cycles});
 }
 const tr = applyTimerUpdate({...cur, durationMs: cur.durationMs ?? phaseDur}, id, {...p, durationMs: p.durationMs ?? phaseDur}, act, nowMs, updatedBy);
 return tr.ok ? {ok: true, widget: {...tr.widget, kind, workMs, breakMs, phase, cycles: Number(cur.cycles) || 0}} : tr;
}
