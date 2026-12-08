// Inbyggda datum-/tidskonstanter, gästkontroll och uppslagshjälpare för Concept Graph.

export const GRAPH_BLOCKED_LABEL = '🔒 Intern data';

function computeIsoWeekFromYmd(year, month, day) {
 const d = new Date(Date.UTC(year, month - 1, day));
 const dayNum = d.getUTCDay() || 7;
 d.setUTCDate(d.getUTCDate() + 4 - dayNum);
 const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
 return Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
}

/** @param {Date | number | string} [nowInput] */
function getStockholmParts(nowInput = Date.now()) {
 const d = nowInput instanceof Date ? nowInput : new Date(nowInput ?? Date.now());
 const safeDate = Number.isNaN(d.getTime()) ? new Date() : d;
 const parts = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Stockholm',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false
 }).formatToParts(safeDate);
 const get = t => parts.find(p => p.type === t)?.value ?? '';
 const yearStr = get('year');
 const monthStr = get('month');
 const dayStr = get('day');
 const hourRaw = get('hour');
 const hour = hourRaw === '24' ? '00' : hourRaw.padStart(2, '0');
 const minute = get('minute').padStart(2, '0');
 const second = get('second').padStart(2, '0');
 const noonUtc = new Date(Date.UTC(Number(yearStr), Number(monthStr) - 1, Number(dayStr), 12, 0, 0));
 const svFmt = opts => new Intl.DateTimeFormat('sv-SE', {timeZone: 'UTC', ...opts}).format(noonUtc);
 const week = computeIsoWeekFromYmd(Number(yearStr), Number(monthStr), Number(dayStr));
 const quarter = Math.ceil(Number(monthStr) / 3);
 return {
  year: yearStr,
  yy: yearStr.slice(-2),
  monthNr: monthStr,
  day: dayStr,
  hour,
  minute,
  second,
  isoDate: `${yearStr}-${monthStr}-${dayStr}`,
  longDate: svFmt({day: 'numeric', month: 'long', year: 'numeric'}),
  monthLong: svFmt({month: 'long'}).toLowerCase(),
  monthShort: svFmt({month: 'short'}).replace(/\./g, '').toLowerCase(),
  weekday: svFmt({weekday: 'long'}).toLowerCase(),
  week: String(week),
  quarter: `Q${quarter}`,
  tid: `${hour}:${minute}`,
  hhmmss: `${hour}:${minute}:${second}`
 };
}

export const BUILTIN_CONST_EXTRACTORS = {
 ar: p => p.year,
 år: p => p.year,
 year: p => p.year,
 yyyy: p => p.year,
 yy: p => p.yy,
 man: p => p.monthLong,
 mån: p => p.monthLong,
 manad: p => p.monthLong,
 månad: p => p.monthLong,
 month: p => p.monthLong,
 'man.kort': p => p.monthShort,
 'mån.kort': p => p.monthShort,
 mmm: p => p.monthShort,
 'man.nr': p => p.monthNr,
 'mån.nr': p => p.monthNr,
 kvartal: p => p.quarter,
 q: p => p.quarter,
 quarter: p => p.quarter,
 vecka: p => p.week,
 v: p => p.week,
 week: p => p.week,
 dag: p => p.day,
 day: p => p.day,
 dd: p => p.day,
 veckodag: p => p.weekday,
 weekday: p => p.weekday,
 datum: p => p.isoDate,
 idag: p => p.isoDate,
 today: p => p.isoDate,
 date: p => p.isoDate,
 'datum.lang': p => p.longDate,
 'idag.lang': p => p.longDate,
 hh: p => p.hour,
 timme: p => p.hour,
 hour: p => p.hour,
 mm: p => p.minute,
 min: p => p.minute,
 minut: p => p.minute,
 minute: p => p.minute,
 ss: p => p.second,
 sek: p => p.second,
 sekund: p => p.second,
 second: p => p.second,
 tid: p => p.tid,
 hhmm: p => p.tid,
 'hh:mm': p => p.tid,
 time: p => p.tid,
 hhmmss: p => p.hhmmss,
 'hh:mm:ss': p => p.hhmmss,
 klocka: p => p.hhmmss,
 clock: p => p.hhmmss
};

const BUILTIN_CONST_CATALOG_SPECS = [
 {key: 'man', desc: 'Aktuell månad'},
 {key: 'man.nr', desc: 'Månadsnummer (01–12)'},
 {key: 'dag', desc: 'Dag i månaden (01–31)'},
 {key: 'veckodag', desc: 'Veckodag'},
 {key: 'vecka', desc: 'Veckonummer'},
 {key: 'ar', desc: 'Årtal'},
 {key: 'kvartal', desc: 'Kvartal (Q1–Q4)'},
 {key: 'datum', desc: 'Dagens datum (YYYY-MM-DD)'},
 {key: 'tid', desc: 'Klockslag (HH:MM)'},
 {key: 'hh:mm', desc: 'Klockslag live (HH:MM)'},
 {key: 'hh', desc: 'Timme (HH)'},
 {key: 'mm', desc: 'Minut (MM)'},
 {key: 'ss', desc: 'Sekund (SS)'},
 {key: 'hhmmss', desc: 'Klockslag med sekunder (HH:MM:SS)'},
 {key: 'hh:mm:ss', desc: 'Klockslag live med sekunder (HH:MM:SS)'}
];

/** Löser upp inbyggda datum- och tidskonstanter (`@const.man`, `@hh:mm`, `@hh:mm:ss`, `@tid`, `@datum` osv.). */
export function resolveBuiltinConst(rawKey, nowInput = Date.now()) {
 const clean = String(rawKey || '')
  .trim()
  .replace(/^@?(?:konst|const)\./i, '')
  .replace(/^@+/, '')
  .toLowerCase();
 if (!clean) return null;
 const getter = BUILTIN_CONST_EXTRACTORS[clean];
 if (!getter) return null;
 const parts = getStockholmParts(nowInput);
 const value = getter(parts);
 return {
  id: `builtin:${clean}`,
  key: clean,
  value,
  unit: '',
  visibility: 'public-approved',
  builtin: true
 };
}

/** Returnerar inbyggda datum- och tidskonstanter för `@`- och `{{`-väljaren. */
export function listBuiltinConstCatalogEntries(nowInput = Date.now()) {
 const parts = getStockholmParts(nowInput);
 return BUILTIN_CONST_CATALOG_SPECS.map(({key, desc}) => {
  const value = BUILTIN_CONST_EXTRACTORS[key](parts);
  return {
   kind: 'const',
   id: `builtin:${key}`,
   key,
   value,
   unit: '',
   visibility: 'public-approved',
   builtin: true,
   label: `@const.${key}`,
   insertText: `@const.${key}`,
   formulaToken: `@const.${key}`,
   detail: `${value} · ${desc}`
  };
 });
}

export function isGuestActor(actor) {
 if (!actor) return true;
 if (actor.role === 'guest' || actor.isGuest === true || actor.kind === 'external_guest') return true;
 if (actor.via === 'name') return true;
 const aid = String(actor.id || '');
 return aid.startsWith('g:') || aid.startsWith('guest:') || aid.startsWith('external_guest:');
}

export function normalizeColName(s) {
 return String(s || '')
  .trim()
  .toLowerCase()
  .replace(/\s+/g, '_');
}

export function buildDocLookup(ctx = {}) {
 const docsById = new Map();
 const docsList = [];
 if (ctx.docsById instanceof Map) {
  for (const [id, rec] of ctx.docsById.entries()) {
   const wrapped = rec?.state ? rec : {id, state: rec, access: rec?.access};
   docsById.set(id, wrapped);
   docsList.push(wrapped);
  }
 } else if (ctx.docsById && typeof ctx.docsById === 'object') {
  for (const [id, rec] of Object.entries(ctx.docsById)) {
   const wrapped = rec?.state ? rec : {id, state: rec, access: rec?.access};
   docsById.set(id, wrapped);
   docsList.push(wrapped);
  }
 }
 if (Array.isArray(ctx.docsList)) {
  for (const rec of ctx.docsList) {
   const id = rec?.id || rec?.state?.id;
   if (!id || docsById.has(id)) continue;
   const wrapped = rec?.state ? rec : {id, state: rec, access: rec?.access};
   docsById.set(id, wrapped);
   docsList.push(wrapped);
  }
 }
 return {docsById, docsList};
}
