// Concept Graph: stabila @-referenser, namngivna Ark-intervall, delade @konst.* / @const.*,
// säker {{...}}-motor (utan eval), cross-doc cykelskydd, strikt org/gäst-projektion och where-used-index.

import {cellKey, colIndexToLabel, evaluateWorkbook, parseCellKey, parseNumericInput, parseRangeRef} from '../ark/formula.mjs';
import {ENTRA_SOURCE_ID, buildEntraCatalogEntries, queryEntraTraversal} from '../source/connectors/entraConnector.mjs';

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

const BUILTIN_CONST_EXTRACTORS = {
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
 if (actor.role === 'guest' || actor.isGuest === true) return true;
 if (actor.via === 'name') return true;
 return String(actor.id || '').startsWith('g:');
}

export function formatStableArkRef({docId, rangeId, docTitle = 'Ark', rangeName = 'område'}) {
 const cleanTitle = String(docTitle || 'Ark')
  .replace(/[\]|]/g, '')
  .trim();
 const cleanRange = String(rangeName || 'område')
  .replace(/[\]|]/g, '')
  .trim();
 return `[[ref:ark:${docId}:${rangeId}|Ark@${cleanTitle}@${cleanRange}]]`;
}

export function formatStableConstRef({id, key}) {
 const cleanKey = String(key || '')
  .replace(/^@?konst\./i, '')
  .replace(/[\]|]/g, '')
  .trim();
 return id ? `[[ref:konst:${id}|@konst.${cleanKey}]]` : `@konst.${cleanKey}`;
}

export function formatStableStreamRef({id, slug = '', field = '', title = ''}) {
 const cleanId = String(id || '')
  .replace(/[\]|:]/g, '')
  .trim();
 const cleanSlug = String(slug || cleanId)
  .replace(/^@?stream\./i, '')
  .replace(/[\]|]/g, '')
  .trim();
 const cleanField = String(field || '')
  .replace(/[\]|:]/g, '')
  .trim();
 if (!cleanId) {
  return cleanField ? `@stream.${cleanSlug}.${cleanField}` : `@stream.${cleanSlug}`;
 }
 if (cleanField) {
  return `[[ref:stream:${cleanId}:${cleanField}|@stream.${cleanSlug}.${cleanField}]]`;
 }
 const cleanTitle = String(title || cleanSlug)
  .replace(/[\]|]/g, '')
  .trim();
 return `[[ref:stream:${cleanId}|Stream@${cleanTitle}]]`;
}

/** Tolkar en enskild stabil- eller mänsklig referenssträng till strukturerad referens. */
export function parseGraphRefToken(raw) {
 const s = String(raw || '').trim();
 if (!s) return null;

 // [[ref:ark:docId:rangeId|Ark@Title@Range]]
 const brArk = s.match(/^\[\[ref:ark:([A-Za-z0-9_-]+):([A-Za-z0-9_-]+)(?:\|([^\]]*))?\]\]$/);
 if (brArk) {
  const label = brArk[3] || '';
  const atParts = label.match(/^Ark@([^@]+)@(.+)$/i);
  return {
   kind: 'ark-range',
   docId: brArk[1],
   rangeId: brArk[2],
   docName: atParts?.[1] || '',
   rangeName: atParts?.[2] || '',
   raw: s
  };
 }

 // [[ref:konst:constId|@konst.key]] eller [[ref:const:constId|@const.key]]
 const brConst = s.match(/^\[\[ref:(?:konst|const):([A-Za-z0-9_:-]+)(?:\|([^\]]*))?\]\]$/);
 if (brConst) {
  const lbl = (brConst[2] || '').replace(/^@?(?:konst|const)\./i, '');
  const fallbackKey = !lbl && brConst[1].startsWith('builtin:') ? brConst[1].slice(8) : '';
  return {kind: 'const', constId: brConst[1], constKey: lbl || fallbackKey, raw: s};
 }

 // [[ref:stream:streamId(:field)?|@stream.slug.field]] eller [[ref:stream:streamId|Stream@Title]]
 const brStream = s.match(/^\[\[ref:stream:([A-Za-z0-9_-]+)(?::([A-Za-zÅÄÖåäö0-9_.-]+))?(?:\|([^\]]*))?\]\]$/);
 if (brStream) {
  const lbl = String(brStream[3] || '').trim();
  const atSlugMatch = lbl.match(/^@?stream\.([a-zA-ZåäöÅÄÖ_][a-zA-Z0-9åäöÅÄÖ_-]*)(?:\.([a-zA-ZåäöÅÄÖ_][a-zA-Z0-9åäöÅÄÖ_.-]*))?$/i);
  const titleMatch = lbl.match(/^Stream@(.+)$/i);
  return {
   kind: 'stream',
   streamId: brStream[1],
   field: brStream[2] || atSlugMatch?.[2] || '',
   slug: atSlugMatch?.[1] || '',
   label: titleMatch?.[1] || lbl,
   raw: s
  };
 }

 // [[ref:entra:entId|@Handle]] eller [[ref:entra:entId|@Handle|view=full]] eller .prop
 const brEntra = s.match(/^\[\[ref:entra:([A-Za-z0-9_-]+)(?:\|([^\]]*))?\]\](?:\.([A-Za-zÅÄÖåäö0-9_.-]+))?$/);
 if (brEntra) {
  const metaParts = String(brEntra[2] || '')
   .split('|')
   .map(p => p.trim())
   .filter(Boolean);
  let lblPart = '';
  let viewMode = '';
  for (const part of metaParts) {
   const vm = part.match(/^view=([A-Za-z0-9_-]+)$/i);
   if (vm) viewMode = vm[1];
   else if (!lblPart) lblPart = part;
  }
  const lbl = lblPart || brEntra[1];
  const baseExpr = lbl.startsWith('@') ? lbl : `@${brEntra[1]}`;
  const suffix = brEntra[3] ? `.${brEntra[3]}` : '';
  const out = {
   kind: 'entra',
   entraId: brEntra[1],
   expr: `${baseExpr}${suffix}`,
   handle: lbl.replace(/^@+/, '').split('.')[0],
   raw: s
  };
  if (viewMode) out.view = viewMode;
  return out;
 }

 // ref:ark:<docId>:<rangeId>
 const dirArk = s.match(/^ref:ark:([A-Za-z0-9_-]+):([A-Za-z0-9_-]+)$/);
 if (dirArk) return {kind: 'ark-range', docId: dirArk[1], rangeId: dirArk[2], docName: '', rangeName: '', raw: s};

 // ref:konst:<constId> / ref:const:<constId>
 const dirConst = s.match(/^ref:(?:konst|const):([A-Za-z0-9_:-]+)$/);
 if (dirConst) {
  const fallbackKey = dirConst[1].startsWith('builtin:') ? dirConst[1].slice(8) : '';
  return {kind: 'const', constId: dirConst[1], constKey: fallbackKey, raw: s};
 }

 // ref:stream:<streamId>(:<field>)?
 const dirStream = s.match(/^ref:stream:([A-Za-z0-9_-]+)(?::([A-Za-zÅÄÖåäö0-9_.-]+))?$/);
 if (dirStream) {
  return {kind: 'stream', streamId: dirStream[1], field: dirStream[2] || '', slug: '', raw: s};
 }

 // ref:entra:<entId>
 const dirEntra = s.match(/^ref:entra:([A-Za-z0-9_-]+)(?:\.([A-Za-zÅÄÖåäö0-9_.-]+))?$/);
 if (dirEntra) {
  const suffix = dirEntra[2] ? `.${dirEntra[2]}` : '';
  return {kind: 'entra', entraId: dirEntra[1], expr: `@${dirEntra[1]}${suffix}`, handle: dirEntra[1], raw: s};
 }

 // Ark@<doc>@<range> eller Ark@<doc>!<sheet!A1:C5>
 const humArk = s.match(/^Ark@([^\s@!|{}()[\]]+)@([^\s@!|{}()[\]]+)$/i);
 if (humArk) {
  return {kind: 'ark-range', docId: '', rangeId: '', docName: humArk[1], rangeName: humArk[2], raw: s};
 }
 const humCellArk = s.match(/^Ark@([^\s@!|{}()[\]]+)!([^\s|{}()[\]]+)$/i);
 if (humCellArk) {
  return {kind: 'ark-cell', docId: '', docName: humCellArk[1], addr: humCellArk[2], raw: s};
 }

 // @stream.<slug>(.<field>)?
 const stMatch = s.match(/^@stream\.([a-zA-ZåäöÅÄÖ_][a-zA-Z0-9åäöÅÄÖ_-]*)(?:\.([a-zA-ZåäöÅÄÖ_][a-zA-Z0-9åäöÅÄÖ_.-]*))?$/i);
 if (stMatch) {
  return {kind: 'stream', streamId: '', slug: stMatch[1], field: stMatch[2] || '', raw: s};
 }

 // @konst.<key> / @const.<key>
 const kMatch = s.match(/^@?(?:konst|const)\.(hh:mm:ss|hh:mm|[a-zA-ZåäöÅÄÖ_][a-zA-Z0-9åäöÅÄÖ_.-]*)$/i);
 if (kMatch) {
  return {kind: 'const', constId: '', constKey: kMatch[1], raw: s};
 }

 // Korta inbyggda tids- och datumreferenser (@hh:mm, @hh:mm:ss, @tid, @klocka, @clock, @time, @datum, @vecka)
 const shortBuiltinMatch = s.match(/^@(hh:mm:ss|hh:mm|tid|klocka|clock|time|datum|vecka)$/i);
 if (shortBuiltinMatch) {
  return {kind: 'const', constId: '', constKey: shortBuiltinMatch[1].toLowerCase(), raw: s};
 }

 // Entra-traversering: @offices, @offices.Malmö.people, @Roger, @Roger.KC, @Roger.team
 const eMatch = s.match(/^@([A-Za-zÅÄÖåäö_][A-Za-z0-9ÅÄÖåäö_.-]*)$/);
 if (eMatch && !/^@?(?:konst|const|stream)\./i.test(s) && !/^Ark@/i.test(s)) {
  const segs = eMatch[1].split('.').filter(Boolean);
  return {
   kind: 'entra',
   entraId: '',
   expr: s,
   handle: segs[0] || eMatch[1],
   raw: s
  };
 }

 return null;
}

const REF_SCAN_RE =
 /\[\[ref:(?:ark|konst|const|entra|stream):[^\]]+\]\](?:\.[A-Za-zÅÄÖåäö0-9_.-]+)?|\{\{([\s\S]*?)\}\}|ref:(?:ark|konst|const|entra|stream):[A-Za-z0-9_:-]+(?:\.[A-Za-zÅÄÖåäö0-9_.-]+)?|Ark@[^\s@!|{}()[\],;"]+(?:@[^\s@!|{}()[\],;"]+|![A-Za-z0-9_:$!]+)|(?:^|[^A-Za-z0-9ÅÄÖåäö_.])(@(?:(?:konst|const)\.(?:hh:mm:ss|hh:mm|[a-zA-ZåäöÅÄÖ_][a-zA-Z0-9åäöÅÄÖ_.-]*)|stream\.[a-zA-ZåäöÅÄÖ_][a-zA-Z0-9åäöÅÄÖ_-]*(?:\.[a-zA-ZåäöÅÄÖ_][a-zA-Z0-9åäöÅÄÖ_.-]*)?|hh:mm:ss|hh:mm|[A-Za-zÅÄÖåäö_][A-Za-z0-9ÅÄÖåäö_.-]*))/gi;

/** Extrahera alla Concept Graph-referenser i en textsträng eller cellformel. */
export function extractGraphRefs(text) {
 const str = String(text ?? '');
 if (!str) return [];
 const out = [];
 const seen = new Set();

 const pushParsed = rawTok => {
  const parsed = parseGraphRefToken(rawTok);
  if (!parsed) return;
  const sig = `${parsed.kind}:${parsed.docId || parsed.docName || parsed.streamId || ''}:${parsed.rangeId || parsed.rangeName || parsed.addr || parsed.slug || ''}:${parsed.constId || parsed.constKey || parsed.field || ''}:${parsed.entraId || parsed.expr || ''}`;
  if (seen.has(sig)) return;
  seen.add(sig);
  out.push(parsed);
 };

 for (const m of str.matchAll(REF_SCAN_RE)) {
  if (m[1] !== undefined) {
   // Inuti {{ ... }}: plocka alla referenser inuti uttrycket
   for (const inner of m[1].matchAll(
    /\[\[ref:(?:ark|konst|const|entra|stream):[^\]]+\]\](?:\.[A-Za-zÅÄÖåäö0-9_.-]+)?|ref:(?:ark|konst|const|entra|stream):[A-Za-z0-9_:-]+(?:\.[A-Za-zÅÄÖåäö0-9_.-]+)?|Ark@[^\s@!|{}()[\],;"]+(?:@[^\s@!|{}()[\],;"]+|![A-Za-z0-9_:$!]+)|@?(?:konst|const)\.(?:hh:mm:ss|hh:mm|[a-zA-ZåäöÅÄÖ_][a-zA-Z0-9åäöÅÄÖ_.-]*)|@stream\.[a-zA-ZåäöÅÄÖ_][a-zA-Z0-9åäöÅÄÖ_-]*(?:\.[a-zA-ZåäöÅÄÖ_][a-zA-Z0-9åäöÅÄÖ_.-]*)?|@(?:hh:mm:ss|hh:mm|[A-Za-zÅÄÖåäö_][A-Za-z0-9ÅÄÖåäö_.-]*)/gi
   )) {
    pushParsed(inner[0]);
   }
  } else if (m[2] !== undefined) {
   pushParsed(m[2]);
  } else {
   pushParsed(m[0]);
  }
 }
 return out;
}

function buildDocLookup(ctx = {}) {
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

function findConstantInCtx(ref, ctx = {}) {
 const list = Array.isArray(ctx.constants) ? ctx.constants : ctx.constants && typeof ctx.constants === 'object' ? Object.values(ctx.constants) : [];
 const byId = ref.constId ? list.find(c => c.id === ref.constId) : null;
 const lowKey = String(ref.constKey || '').toLowerCase();
 const byKey = !byId && lowKey ? list.find(c => String(c.key || '').toLowerCase() === lowKey) : null;
 const hit = byId || byKey || null;
 if (hit) {
  if (ctx.actor && isGuestActor(ctx.actor) && hit.visibility !== 'public-approved') {
   return {blocked: true, id: hit.id, key: hit.key};
  }
  return hit;
 }
 const builtinKey = lowKey || (ref.constId?.startsWith('builtin:') ? ref.constId.slice(8).toLowerCase() : '');
 return builtinKey ? resolveBuiltinConst(builtinKey, ctx.now) : null;
}

function findStreamInCtx(ref, ctx = {}) {
 const list = Array.isArray(ctx.streams) ? ctx.streams : ctx.streams && typeof ctx.streams === 'object' ? Object.values(ctx.streams) : [];
 const idNeedle = String(ref.streamId || '').trim();
 const slugNeedle = String(ref.slug || '')
  .trim()
  .toLowerCase();
 const byId = idNeedle ? list.find(s => s && (s.id === idNeedle || s.uuid === idNeedle)) : null;
 const bySlug = !byId && slugNeedle ? list.find(s => s && String(s.slug || '').toLowerCase() === slugNeedle) : null;
 const hit = byId || bySlug || null;
 if (!hit) return null;
 if (hit.blocked) return {blocked: true, id: hit.id || hit.uuid, slug: hit.slug};
 if (ctx.actor && isGuestActor(ctx.actor)) {
  const allowPublic = hit.visibility === 'public-approved' && (hit.allowPublicGuests === true || hit.allow_public_guests === true);
  if (!allowPublic) return {blocked: true, id: hit.id || hit.uuid, slug: hit.slug};
 }
 return hit;
}

function normalizeColName(s) {
 return String(s || '')
  .trim()
  .toLowerCase()
  .replace(/\s+/g, '_');
}

function resolveArkDocument(ref, docsById, docsList) {
 if (ref.docId && docsById.has(ref.docId)) return docsById.get(ref.docId);
 const needle = String(ref.docName || ref.docId || '')
  .trim()
  .toLowerCase();
 if (!needle) return null;
 if (docsById.has(ref.docName)) return docsById.get(ref.docName);
 return (
  docsList.find(rec => {
   const st = rec.state || rec;
   if (!st?.sheets) return false;
   return (
    String(st.title || '')
     .trim()
     .toLowerCase() === needle || String(rec.id || '').toLowerCase() === needle
   );
  }) || null
 );
}

function findNamedRangeInArk(arkState, ref) {
 const ranges = [];
 for (const sid of arkState.sheetOrder || Object.keys(arkState.sheets || {})) {
  const sheet = arkState.sheets?.[sid];
  if (!sheet) continue;
  for (const nr of Object.values(sheet.namedRanges || {})) {
   ranges.push({sid, sheet, nr});
  }
 }
 if (ref.rangeId) {
  const byId = ranges.find(x => x.nr.id === ref.rangeId);
  if (byId) return byId;
 }
 const rNeedle = String(ref.rangeName || '')
  .trim()
  .toLowerCase();
 if (rNeedle) {
  const byName = ranges.find(
   x =>
    String(x.nr.name || '')
     .trim()
     .toLowerCase() === rNeedle
  );
  if (byName) return byName;
 }
 return null;
}

function checkArkGuestAccess(rec, rangeEntry, actor) {
 if (!actor || !isGuestActor(actor)) return true;
 const accessMode = rec?.access?.mode ?? (rec?.access ? 'private' : 'public');
 if (accessMode !== 'public') return false;
 if (rangeEntry && rangeEntry.nr?.visibility !== 'public-approved') return false;
 return true;
}

export function createGraphFormulaResolver(ctx = {}) {
 const {docsById, docsList} = buildDocLookup(ctx);

 const evalArkWithGraph = (rec, visiting) => {
  const arkState = rec.state || rec;
  const docId = rec.id || arkState.id || '';
  return evaluateWorkbook(arkState, {
   docId,
   visiting,
   constants: ctx.constants,
   actor: ctx.actor,
   now: ctx.now,
   resolveExternalRef(rawRef, nextVisiting) {
    return resolveGraphReference(rawRef, {...ctx, docsById, docsList, visiting: nextVisiting});
   }
  });
 };

 function findEntraDocInCtx(activeCtx, docsById, docsList) {
  if (activeCtx.entraDoc) return activeCtx.entraDoc.state || activeCtx.entraDoc;
  const direct = docsById.get(ENTRA_SOURCE_ID);
  if (direct) return direct.state || direct;
  const hit = docsList.find(rec => {
   const st = rec?.state || rec;
   return rec?.id === ENTRA_SOURCE_ID || st?.id === ENTRA_SOURCE_ID || st?.connector?.kind === 'entra';
  });
  return hit ? hit.state || hit : null;
 }

 function resolveGraphReference(rawOrParsed, overrideCtx = null) {
  const activeCtx = overrideCtx || ctx;
  const ref = typeof rawOrParsed === 'string' ? parseGraphRefToken(rawOrParsed) : rawOrParsed;
  if (!ref) return {ok: false, error: '#REF!'};

  if (ref.kind === 'const') {
   const hit = findConstantInCtx(ref, activeCtx);
   if (!hit) return {ok: false, error: '#REF!'};
   if (hit.blocked) return {ok: false, blocked: true, error: '#AUTH!', display: GRAPH_BLOCKED_LABEL};
   const rawStr = typeof hit.value === 'string' ? hit.value.trim() : '';
   const formulaInner = rawStr.startsWith('=') ? rawStr.slice(1).trim() : rawStr.startsWith('{{') && rawStr.endsWith('}}') ? rawStr.slice(2, -2).trim() : '';
   if (formulaInner) {
    const constKey = `const:${String(hit.id || hit.key || ref.constKey).toLowerCase()}`;
    const curVisiting = activeCtx.visiting instanceof Set ? new Set(activeCtx.visiting) : new Set();
    if (curVisiting.has(constKey)) {
     return {ok: false, error: '#CYCLE!', display: '#CYCLE!'};
    }
    curVisiting.add(constKey);
    const evalRes = evaluateGraphExpression(formulaInner, {...activeCtx, visiting: curVisiting});
    if (!evalRes.ok) return evalRes;
    return {ok: true, value: evalRes.value, unit: hit.unit || '', constId: hit.id, key: hit.key};
   }
   return {ok: true, value: hit.value, unit: hit.unit || '', constId: hit.id, key: hit.key};
  }

  if (ref.kind === 'entra') {
   const entraDoc = findEntraDocInCtx(activeCtx, docsById, docsList);
   if (!entraDoc) {
    return activeCtx.actor && isGuestActor(activeCtx.actor)
     ? {ok: false, blocked: true, error: '#AUTH!', display: GRAPH_BLOCKED_LABEL}
     : {ok: false, error: '#REF!'};
   }
   return queryEntraTraversal(entraDoc, ref.expr || ref.raw, {actor: activeCtx.actor, entraId: ref.entraId || ''});
  }

  if (ref.kind === 'stream') {
   const hit = findStreamInCtx(ref, activeCtx);
   if (!hit) return {ok: false, error: '#REF!'};
   if (hit.blocked) return {ok: false, blocked: true, error: '#AUTH!', display: GRAPH_BLOCKED_LABEL};
   const status = String(hit.status || 'fresh');
   if (status === 'revoked') {
    return {ok: false, blocked: true, error: '#REVOKED!', display: '🔒 Stream frånkopplad'};
   }
   const streamId = hit.id || hit.uuid || '';
   if (!ref.field && (hit.mode === 'table' || Array.isArray(hit.tableRows))) {
    const headers = Array.isArray(hit.headers) ? hit.headers : [];
    const tableRows = Array.isArray(hit.tableRows) ? hit.tableRows : [];
    const objects = Array.isArray(hit.objects)
     ? hit.objects
     : tableRows.map(row => {
        const obj = {};
        headers.forEach((h, idx) => {
         obj[normalizeColName(h)] = row?.[idx] ?? '';
        });
        return obj;
       });
    const flatValues = Array.isArray(hit.values) ? hit.values : tableRows.flat();
    return {
     ok: true,
     __table: true,
     __stream: true,
     streamId,
     slug: hit.slug || '',
     status,
     cachedAt: hit.cachedAt || hit.cached_at || null,
     rows: tableRows.length,
     cols: headers.length,
     headers,
     tableRows,
     objects,
     matrix: tableRows,
     values: flatValues
    };
   }
   const fields = hit.fields && typeof hit.fields === 'object' ? hit.fields : {};
   let entry = null;
   if (ref.field) {
    if (Object.prototype.hasOwnProperty.call(fields, ref.field)) {
     entry = fields[ref.field];
    } else {
     const lowF = ref.field.toLowerCase();
     const matchKey = Object.keys(fields).find(k => k.toLowerCase() === lowF);
     if (matchKey) entry = fields[matchKey];
    }
    if (entry === null || entry === undefined) return {ok: false, error: '#REF!'};
   } else {
    entry = hit.value !== undefined ? hit.value : (Object.values(fields)[0] ?? null);
    if (entry === null || entry === undefined) return {ok: false, error: '#REF!'};
   }
   const isObj = entry && typeof entry === 'object' && !Array.isArray(entry);
   const value = isObj ? entry.value : entry;
   const unit = isObj ? entry.unit || hit.unit || '' : hit.unit || '';
   return {
    ok: true,
    value,
    unit,
    streamId,
    slug: hit.slug || '',
    field: ref.field || '',
    status,
    cachedAt: hit.cachedAt || hit.cached_at || null
   };
  }

  const rec = resolveArkDocument(ref, docsById, docsList);
  if (!rec) return {ok: false, error: '#REF!'};
  const arkState = rec.state || rec;
  if (!arkState?.sheets) return {ok: false, error: '#REF!'};
  const docId = rec.id || arkState.id || '';

  let sid = arkState.activeSheetId || arkState.sheetOrder?.[0];
  let rangeStr = '';
  let rangeEntry = null;

  if (ref.kind === 'ark-range') {
   rangeEntry = findNamedRangeInArk(arkState, ref);
   if (!rangeEntry) return {ok: false, error: '#REF!'};
   if (!checkArkGuestAccess(rec, rangeEntry, activeCtx.actor)) {
    return {ok: false, blocked: true, error: '#AUTH!', display: GRAPH_BLOCKED_LABEL};
   }
   sid = rangeEntry.sid;
   rangeStr = rangeEntry.nr.range || rangeEntry.nr.ref || '';
  } else if (ref.kind === 'ark-cell') {
   if (!checkArkGuestAccess(rec, {nr: {visibility: 'org'}}, activeCtx.actor)) {
    return {ok: false, blocked: true, error: '#AUTH!', display: GRAPH_BLOCKED_LABEL};
   }
   const bang = String(ref.addr || '').indexOf('!');
   if (bang > 0) {
    const sName = ref.addr.slice(0, bang).toLowerCase();
    const matchedSid = Object.keys(arkState.sheets).find(k => k.toLowerCase() === sName || String(arkState.sheets[k]?.name || '').toLowerCase() === sName);
    if (matchedSid) sid = matchedSid;
    rangeStr = ref.addr.slice(bang + 1);
   } else {
    rangeStr = ref.addr;
   }
  }

  const sheet = arkState.sheets?.[sid];
  const parsed = parseRangeRef(rangeStr, sheet?.name);
  if (!sheet || !parsed) return {ok: false, error: '#REF!'};

  const visitKey = `${docId}:${sid}:${parsed.start.key}:${parsed.end.key}`;
  const curVisiting = activeCtx.visiting instanceof Set ? new Set(activeCtx.visiting) : new Set();
  if (curVisiting.has(visitKey)) {
   return {ok: false, error: '#CYCLE!', display: '#CYCLE!'};
  }
  curVisiting.add(visitKey);

  const wb = evalArkWithGraph(rec, curVisiting);
  const evalCells = wb.sheets?.[sid]?.cells || {};

  // Enskild cell -> returnera skalär direkt
  if (parsed.start.key === parsed.end.key) {
   const cellRec = evalCells[parsed.start.key] || {value: '', display: '', error: null};
   if (cellRec.error) return {ok: false, error: cellRec.error};
   return {
    ok: true,
    docId,
    rangeId: rangeEntry?.nr?.id || parsed.start.key,
    value: cellRec.value,
    display: cellRec.display,
    numeric: cellRec.numeric
   };
  }

  const headers = [];
  for (let c = parsed.start.col; c <= parsed.end.col; c++) {
   const top = evalCells[cellKey(c, parsed.start.row)];
   headers.push(String(top?.display || top?.raw || sheet.columns?.[String(c)]?.title || colIndexToLabel(c)));
  }
  const rows = [];
  const objects = [];
  const flatValues = [];
  const matrix = [];
  const dataStartRow = parsed.end.row > parsed.start.row ? parsed.start.row + 1 : parsed.start.row;
  for (let r = dataStartRow; r <= parsed.end.row; r++) {
   const rowVals = [];
   const rowObj = {};
   for (let c = parsed.start.col; c <= parsed.end.col; c++) {
    const recCell = evalCells[cellKey(c, r)] || {value: '', display: ''};
    const val = recCell.error || recCell.value;
    rowVals.push(val);
    flatValues.push(val);
    const colHdr = normalizeColName(headers[c - parsed.start.col]);
    if (colHdr) rowObj[colHdr] = val;
   }
   rows.push(rowVals);
   matrix.push(rowVals);
   objects.push(rowObj);
  }

  return {
   ok: true,
   __table: true,
   __range: true,
   docId,
   rangeId: rangeEntry?.nr?.id || `${sid}!${parsed.start.key}:${parsed.end.key}`,
   rows: rows.length,
   cols: headers.length,
   headers,
   tableRows: rows,
   objects,
   matrix,
   values: flatValues
  };
 }

 return {resolveGraphReference};
}

// --- Säker {{ ... }} uttryckstolkare (ZERO eval / new Function) ---

class GraphBlockedError extends Error {
 constructor(display = GRAPH_BLOCKED_LABEL, code = '#AUTH!') {
  super(display);
  this.code = code;
 }
}
class GraphCycleError extends Error {
 constructor() {
  super('#CYCLE!');
 }
}
class GraphRefError extends Error {
 constructor(code = '#REF!') {
  super(code);
 }
}

function tokenizeGraphExpr(expr) {
 const tokens = [];
 let i = 0;
 while (i < expr.length) {
  const ch = expr[i];
  if (/\s/.test(ch)) {
   i += 1;
   continue;
  }
  // [[ref:...]] stabil referenstag (inkl. ev. .egenskap efteråt, t.ex. [[ref:entra:...|@daniel]].office)
  if (expr.startsWith('[[ref:', i)) {
   const end = expr.indexOf(']]', i);
   if (end > i) {
    const restMatch = expr.slice(end + 2).match(/^\.[A-Za-zÅÄÖåäö0-9_.-]+/);
    const fullEnd = end + 2 + (restMatch ? restMatch[0].length : 0);
    tokens.push({type: 'ref', value: expr.slice(i, fullEnd)});
    i = fullEnd;
    continue;
   }
  }
  // Strängliteral
  if (ch === '"' || ch === "'") {
   const q = ch;
   let j = i + 1;
   let str = '';
   while (j < expr.length) {
    if (expr[j] === '\\' && j + 1 < expr.length) {
     str += expr[j + 1];
     j += 2;
    } else if (expr[j] === q) {
     j += 1;
     break;
    } else {
     str += expr[j];
     j += 1;
    }
   }
   tokens.push({type: 'string', value: str});
   i = j;
   continue;
  }
  // Jämförelseoperatorer
  const cmp = ['<=', '>=', '<>', '!=', '==', '=', '<', '>'].find(op => expr.startsWith(op, i));
  if (cmp) {
   tokens.push({type: 'op', value: cmp});
   i += cmp.length;
   continue;
  }
  if ('+-*/&(),;'.includes(ch)) {
   tokens.push({type: ch === '(' ? 'lparen' : ch === ')' ? 'rparen' : ch === ',' || ch === ';' ? 'sep' : 'op', value: ch});
   i += 1;
   continue;
  }
  // Tal (inkl. valfritt %-suffix, t.ex. 25% -> 0.25, 12.5% -> 0.125)
  if (/[0-9]/.test(ch) || (ch === '.' && /[0-9]/.test(expr[i + 1] || ''))) {
   const m = expr.slice(i).match(/^(?:\d+\.?\d*|\.\d+)/);
   if (m) {
    const nextPos = i + m[0].length;
    const isPct = expr[nextPos] === '%';
    tokens.push(isPct ? {type: 'number', value: Number(m[0]) / 100, percent: true} : {type: 'number', value: Number(m[0])});
    i = nextPos + (isPct ? 1 : 0);
    continue;
   }
  }
  // Ark@..., ref:..., @konst..., konst... eller funktionsnamn / kolumnnamn
  const wordMatch = expr.slice(i).match(/^(@?[A-Za-zÅÄÖåäö_][A-Za-z0-9ÅÄÖåäö_.@!:-]*)/);
  if (wordMatch) {
   const raw = wordMatch[1];
   if (expr[i + raw.length] === '(') {
    tokens.push({type: 'func', value: raw.toLowerCase()});
   } else if (/^(true|sant)$/i.test(raw)) {
    tokens.push({type: 'bool', value: true});
   } else if (/^(false|falskt)$/i.test(raw)) {
    tokens.push({type: 'bool', value: false});
   } else if (parseGraphRefToken(raw)) {
    tokens.push({type: 'ref', value: raw});
   } else {
    tokens.push({type: 'ident', value: raw});
   }
   i += raw.length;
   continue;
  }
  return null;
 }
 return tokens;
}

function toNum(v) {
 if (typeof v === 'number') return v;
 if (typeof v === 'boolean') return v ? 1 : 0;
 const p = parseNumericInput(v);
 return p ? p.numeric : 0;
}

function extractColumnNumbers(arg, colName = null) {
 if (!arg) return [];
 if (arg.__table) {
  const hdrIdx = colName ? arg.headers.findIndex(h => normalizeColName(h) === normalizeColName(colName)) : -1;
  const pool = hdrIdx >= 0 ? arg.tableRows.map(r => r[hdrIdx]) : colName ? [] : arg.values;
  const nums = [];
  for (const v of pool) {
   if (typeof v === 'number' && Number.isFinite(v)) nums.push(v);
   else {
    const p = parseNumericInput(v);
    if (p) nums.push(p.numeric);
   }
  }
  return nums;
 }
 const p = parseNumericInput(arg);
 return typeof arg === 'number' ? [arg] : p ? [p.numeric] : [];
}

function evalGraphFilter(table, predTokens) {
 if (!table?.__table) throw new GraphRefError('#VALUE!');
 // Förväntar colName <op> value (t.ex. status="Ledig" eller pris > 5000)
 if (!predTokens || predTokens.length < 3 || predTokens[1]?.type !== 'op') throw new GraphRefError('#ERR!');
 const colKey = normalizeColName(predTokens[0].value);
 const op = predTokens[1].value;
 const rhsTok = predTokens[2];
 const rhs = rhsTok.value;

 const keepIndices = [];
 table.objects.forEach((rowObj, idx) => {
  const cellVal = rowObj[colKey] ?? '';
  const numL = typeof cellVal === 'number' ? cellVal : parseNumericInput(cellVal)?.numeric;
  const numR = typeof rhs === 'number' ? rhs : parseNumericInput(rhs)?.numeric;
  const bothNum = typeof numL === 'number' && typeof numR === 'number' && Number.isFinite(numL) && Number.isFinite(numR);
  const cmp = bothNum ? numL - numR : String(cellVal).trim().toLowerCase().localeCompare(String(rhs).trim().toLowerCase(), 'sv');
  let ok = false;
  if (op === '=' || op === '==') ok = cmp === 0;
  else if (op === '!=' || op === '<>') ok = cmp !== 0;
  else if (op === '<') ok = cmp < 0;
  else if (op === '<=') ok = cmp <= 0;
  else if (op === '>') ok = cmp > 0;
  else if (op === '>=') ok = cmp >= 0;
  if (ok) keepIndices.push(idx);
 });

 const tableRows = keepIndices.map(i => table.tableRows[i]);
 const objects = keepIndices.map(i => table.objects[i]);
 return {
  ...table,
  rows: tableRows.length,
  tableRows,
  objects,
  matrix: tableRows,
  values: tableRows.flat()
 };
}

/** Utvärdera ett enskilt uttryck eller referens mot Concept Graph. */
export function evaluateGraphExpression(expr, ctx = {}) {
 const raw = String(expr || '').trim();
 if (!raw) return {matched: false, ok: false};

 const tokens = tokenizeGraphExpr(raw);
 if (!tokens || !tokens.length) return {matched: false, ok: false};

 // Rena icke-graf Deck-tokens (t.ex. today.long, office.name, daysUntil:...) lämnas orörda
 const directRef = parseGraphRefToken(raw);
 const hasGraphConstruct =
  Boolean(directRef) ||
  tokens.some(t => t.type === 'ref') ||
  /\[\[ref:|ref:(?:ark|konst|const|entra|stream):|Ark@|@?[A-Za-zÅÄÖåäö_][A-Za-z0-9ÅÄÖåäö_.-]*\.(?:KC|CS|team|manager|office|people)\b|@(?:offices|kontor|konst|const|stream)\b|\b(?:count|antal|filter|filtrera|sum|summa|avg|average|medel|min|max|first|första|join|sammanfoga|round|avrunda)\s*\(/i.test(
   raw
  );
 const hasPureMathOrString =
  !hasGraphConstruct &&
  !tokens.some(t => t.type === 'ident') &&
  tokens.some(t => (t.type === 'op' && ['+', '-', '*', '/', '&'].includes(t.value)) || t.percent);

 if (!hasGraphConstruct && !hasPureMathOrString) {
  return {matched: false, ok: false};
 }

 const {resolveGraphReference} = createGraphFormulaResolver(ctx);

 try {
  const evalRefToken = tokVal => {
   const res = resolveGraphReference(tokVal);
   if (res.blocked) throw new GraphBlockedError(res.display || GRAPH_BLOCKED_LABEL, res.error || '#AUTH!');
   if (!res.ok) {
    if (res.error === '#CYCLE!') throw new GraphCycleError();
    throw new GraphRefError(res.error || '#REF!');
   }
   return res.__table ? res : res.value;
  };

  const evalTokenStream = stream => {
   let pos = 0;
   const peek = () => stream[pos] || null;
   const consume = () => stream[pos++] || null;

   const evalAdd = () => {
    let left = evalMul();
    while (peek()?.type === 'op' && (peek().value === '+' || peek().value === '-' || peek().value === '&')) {
     const op = consume().value;
     const right = evalMul();
     if (op === '&') left = String(left ?? '') + String(right ?? '');
     else left = op === '+' ? toNum(left) + toNum(right) : toNum(left) - toNum(right);
    }
    return left;
   };

   const evalMul = () => {
    let left = evalUnary();
    while (peek()?.type === 'op' && (peek().value === '*' || peek().value === '/')) {
     const op = consume().value;
     const right = evalUnary();
     if (op === '/' && toNum(right) === 0) throw new GraphRefError('#DIV/0!');
     left = op === '*' ? toNum(left) * toNum(right) : toNum(left) / toNum(right);
    }
    return left;
   };

   const evalUnary = () => {
    if (peek()?.type === 'op' && (peek().value === '+' || peek().value === '-')) {
     const op = consume().value;
     const v = toNum(evalUnary());
     return op === '-' ? -v : v;
    }
    return evalPrimary();
   };

   const evalPrimary = () => {
    const tok = peek();
    if (!tok) throw new GraphRefError('#ERR!');
    if (tok.type === 'number' || tok.type === 'string' || tok.type === 'bool') {
     consume();
     return tok.value;
    }
    if (tok.type === 'ref') {
     consume();
     return evalRefToken(tok.value);
    }
    if (tok.type === 'lparen') {
     consume();
     const v = evalAdd();
     if (peek()?.type !== 'rparen') throw new GraphRefError('#ERR!');
     consume();
     return v;
    }
    if (tok.type === 'func') {
     const fnName = consume().value;
     if (peek()?.type !== 'lparen') throw new GraphRefError('#ERR!');
     consume();
     const argSlices = [];
     if (peek()?.type !== 'rparen') {
      while (true) {
       const start = pos;
       let depth = 0;
       while (pos < stream.length) {
        const t = stream[pos];
        if (t.type === 'lparen') depth += 1;
        else if (t.type === 'rparen') {
         if (depth === 0) break;
         depth -= 1;
        } else if (t.type === 'sep' && depth === 0) break;
        pos += 1;
       }
       argSlices.push(stream.slice(start, pos));
       if (peek()?.type === 'sep') {
        consume();
        continue;
       }
       break;
      }
     }
     if (peek()?.type !== 'rparen') throw new GraphRefError('#ERR!');
     consume();

     const evalArgVal = idx => {
      const slice = argSlices[idx];
      if (!slice?.length) return '';
      if (slice.length === 1 && slice[0].type === 'ident') return slice[0].value;
      return evalTokenStream(slice);
     };

     if (fnName === 'filter' || fnName === 'filtrera') {
      const tbl = evalArgVal(0);
      return evalGraphFilter(tbl, argSlices[1] || []);
     }
     if (fnName === 'count' || fnName === 'antal') {
      const target = evalArgVal(0);
      if (target?.__table) return target.tableRows.length;
      return target === '' || target === null || target === undefined ? 0 : 1;
     }
     const collectAggregateNumbers = () => {
      const target = evalArgVal(0);
      if (target?.__table) {
       const col = argSlices[1] ? String(evalArgVal(1)) : null;
       return extractColumnNumbers(target, col);
      }
      if (argSlices.length > 1) {
       const allNums = [];
       for (let i = 0; i < argSlices.length; i++) {
        allNums.push(...extractColumnNumbers(evalArgVal(i), null));
       }
       return allNums;
      }
      return extractColumnNumbers(target, null);
     };

     if (fnName === 'sum' || fnName === 'summa') {
      return collectAggregateNumbers().reduce((a, b) => a + b, 0);
     }
     if (fnName === 'avg' || fnName === 'average' || fnName === 'medel') {
      const nums = collectAggregateNumbers();
      if (!nums.length) throw new GraphRefError('#DIV/0!');
      return nums.reduce((a, b) => a + b, 0) / nums.length;
     }
     if (fnName === 'min' || fnName === 'max') {
      const nums = collectAggregateNumbers();
      if (!nums.length) return 0;
      return fnName === 'min' ? Math.min(...nums) : Math.max(...nums);
     }
     if (fnName === 'round' || fnName === 'avrunda') {
      const n = toNum(evalArgVal(0));
      const d = argSlices[1] ? Math.trunc(toNum(evalArgVal(1))) : 0;
      const f = 10 ** d;
      return Math.round(n * f) / f;
     }
     if (fnName === 'first' || fnName === 'första') {
      const target = evalArgVal(0);
      if (target?.__table) {
       const col = argSlices[1] ? normalizeColName(evalArgVal(1)) : '';
       return col ? (target.objects[0]?.[col] ?? '') : (target.tableRows[0]?.[0] ?? '');
      }
      return target;
     }
     if (fnName === 'join' || fnName === 'sammanfoga') {
      const target = evalArgVal(0);
      const col = argSlices[1] ? normalizeColName(evalArgVal(1)) : '';
      const sep = argSlices[2] ? String(evalArgVal(2)) : ', ';
      if (target?.__table) {
       return target.objects
        .map(o => (col ? o[col] : Object.values(o)[0]))
        .filter(v => v !== '' && v !== null && v !== undefined)
        .join(sep);
      }
      return String(target ?? '');
     }
     throw new GraphRefError('#NAME?');
    }
    throw new GraphRefError('#ERR!');
   };

   const result = evalAdd();
   if (pos < stream.length) throw new GraphRefError('#ERR!');
   return result;
  };

  const val = evalTokenStream(tokens);
  if (val && val.__table) {
   return {
    matched: true,
    ok: true,
    rawResult: val,
    value: val.tableRows,
    display: `${val.headers.join(' | ')}\n${val.tableRows.map(r => r.join(' · ')).join('\n')}`
   };
  }
  return {matched: true, ok: true, rawResult: val, value: val, display: String(val ?? '')};
 } catch (err) {
  if (err instanceof GraphBlockedError) {
   return {matched: true, ok: false, blocked: true, error: err.code || '#AUTH!', display: err.message || GRAPH_BLOCKED_LABEL};
  }
  if (err instanceof GraphCycleError) {
   return {matched: true, ok: false, error: '#CYCLE!', display: '#CYCLE!'};
  }
  const code = err instanceof GraphRefError ? err.message : '#ERR!';
  return {matched: true, ok: false, error: code, display: code};
 }
}

/**
 * Utvärderar rena matematik-/stränguttryck och inbyggda datum-/tidskonstanter synkront utan serveranrop.
 */
export function evaluateSyncMathOrBuiltin(expr, ctx = {}) {
 let raw = String(expr || '').trim();
 if (!raw) return {matched: false, ok: false};
 if (raw.startsWith('{{') && raw.endsWith('}}')) {
  const inner = raw.slice(2, -2).trim();
  if (!inner.includes('{{') && !inner.includes('}}')) raw = inner;
 }

 const tokens = tokenizeGraphExpr(raw);
 if (!tokens || !tokens.length) return {matched: false, ok: false};
 if (tokens.some(t => t.type === 'ident')) return {matched: false, ok: false};

 const constList = Array.isArray(ctx.constants) ? ctx.constants : ctx.constants && typeof ctx.constants === 'object' ? Object.values(ctx.constants) : [];

 for (const tok of tokens) {
  if (tok.type !== 'ref') continue;
  const parsed = parseGraphRefToken(tok.value);
  if (!parsed || parsed.kind !== 'const') return {matched: false, ok: false};
  const key = parsed.constKey || (parsed.constId?.startsWith('builtin:') ? parsed.constId.slice(8) : '');
  const isBuiltin = Boolean(key && resolveBuiltinConst(key, ctx.now));
  const inCtx = constList.some(c => (parsed.constId && c.id === parsed.constId) || (key && String(c.key || '').toLowerCase() === key.toLowerCase()));
  if (!isBuiltin && !inCtx) return {matched: false, ok: false};
 }

 return evaluateGraphExpression(raw, ctx);
}

const LIVE_SECOND_KEYS = new Set(['hh:mm:ss', 'hhmmss', 'ss', 'sek', 'sekund', 'second', 'klocka', 'clock']);
const LIVE_MINUTE_SHORT_KEYS = new Set(['hh:mm', 'hhmm', 'tid', 'time', 'hh', 'mm', 'datum', 'vecka']);

/** Returnerar uppdateringsintervall ('second' | 'minute' | null) för live-tid/datum-tokens. */
export function getLiveClockCadence(raw) {
 const s = String(raw || '').trim();
 if (!s) return null;

 // {{ ... }}-uttryck: använd snabbaste kadensen bland ingående referenser
 if (s.startsWith('{{') && s.endsWith('}}')) {
  const refs = extractGraphRefs(s);
  let cadence = null;
  for (const r of refs) {
   const c = getLiveClockCadence(r.raw);
   if (c === 'second') return 'second';
   if (c === 'minute') cadence = 'minute';
  }
  return cadence;
 }

 // [[ref:konst:builtin:...|...]] eller [[ref:const:builtin:...|...]]
 const brConst = s.match(/^\[\[ref:(?:konst|const):([A-Za-z0-9_:-]+)(?:\|([^\]]*))?\]\]$/i);
 if (brConst) {
  const id = brConst[1];
  if (!/^builtin:/i.test(id)) return null;
  const key = (brConst[2] ? brConst[2].replace(/^@?(?:konst|const)\./i, '') : id.slice(8)).trim().toLowerCase();
  if (LIVE_SECOND_KEYS.has(key)) return 'second';
  if (BUILTIN_CONST_EXTRACTORS[key]) return 'minute';
  return null;
 }

 // @const.<key> / @konst.<key>
 const kMatch = s.match(/^@?(?:konst|const)\.([a-zA-ZåäöÅÄÖ0-9_.:-]+)$/i);
 if (kMatch) {
  const key = kMatch[1].toLowerCase();
  if (LIVE_SECOND_KEYS.has(key)) return 'second';
  if (BUILTIN_CONST_EXTRACTORS[key]) return 'minute';
  return null;
 }

 // Korta tokens (@hh:mm:ss, @hh:mm, @klocka, @ss, @tid, @datum, @vecka, @hh, @mm)
 const shortMatch = s.match(/^@([a-zA-ZåäöÅÄÖ0-9_.:-]+)$/);
 if (shortMatch) {
  const key = shortMatch[1].toLowerCase();
  if (LIVE_SECOND_KEYS.has(key)) return 'second';
  if (LIVE_MINUTE_SHORT_KEYS.has(key)) return 'minute';
  return null;
 }

 return null;
}

/**
 * Löser upp alla {{...}}-uttryck, [[ref:...]]-taggar och fristående @konst.* / @hh:mm / @tid / @datum / @vecka i valfri text
 * med säkerhet (org vs QR-gäst) och utan att röra vanliga Deck-tokens som {{office.name}}.
 */
export function resolveGraphText(text, ctx = {}) {
 const str = String(text ?? '');
 if (!str) return {text: '', refs: []};
 const refs = [];

 // 1. Utvärdera {{ ... }}-uttryck först
 let out = str.replace(/\{\{([\s\S]*?)\}\}/g, (full, inner) => {
  const res = evaluateGraphExpression(inner, ctx);
  if (!res.matched) return full;
  refs.push({raw: full, display: res.display, value: res.value, blocked: Boolean(res.blocked), error: res.error || null});
  return res.display;
 });

 // 2. Utvärdera fristående [[ref:...]], @konst.<key>, @const.<key>, @stream.<slug>, korta tids-/datumtokens, @offices... och @Person.<prop>
 out = out.replace(
  /\[\[ref:(?:ark|konst|const|entra|stream):[^\]]+\]\](?:\.[A-Za-zÅÄÖåäö0-9_.-]+)?|@(?:konst|const)\.(?:hh:mm:ss|hh:mm|[a-zA-ZåäöÅÄÖ_][a-zA-Z0-9åäöÅÄÖ_.-]*)|@stream\.[a-zA-ZåäöÅÄÖ_][a-zA-Z0-9åäöÅÄÖ_-]*(?:\.[a-zA-ZåäöÅÄÖ_][a-zA-Z0-9åäöÅÄÖ_.-]*)?|(?:^|(?<=[^A-Za-z0-9ÅÄÖåäö_.]))@(?:(?:hh:mm:ss|hh:mm|tid|klocka|datum|vecka)(?![A-Za-z0-9ÅÄÖåäö_:])|(?:offices|kontor)(?:\.[A-Za-zÅÄÖåäö0-9_.-]+)*|[A-Za-zÅÄÖåäö_][A-Za-z0-9ÅÄÖåäö_.-]*\.(?:KC|CS|team|reports|directReports|medarbetare|manager|chef|office|kontor|email|mail|epost|upn|role|roll|title|jobTitle|department|dept|avdelning|name|displayName|namn|handle))/gi,
  match => {
   const res = evaluateGraphExpression(match, ctx);
   if (!res.matched) return match;
   if (!res.ok && !res.blocked && !match.startsWith('[[') && !/^@(?:konst|const|stream)\./i.test(match)) {
    return match;
   }
   refs.push({raw: match, display: res.display, value: res.value, blocked: Boolean(res.blocked), error: res.error || null});
   return res.display;
  }
 );

 return {text: out, refs};
}

/** Bygger den sökbara referenskatalogen för @- och {{-väljaren (respekterar gästbehörighet). */
export function buildGraphCatalog(records = [], constants = [], {actor = null, entraDoc = null, streams = [], now = Date.now()} = {}) {
 const guest = actor ? isGuestActor(actor) : false;
 const orgConstants = (Array.isArray(constants) ? constants : [])
  .filter(c => !guest || c.visibility === 'public-approved')
  .map(c => ({
   kind: 'const',
   id: c.id,
   key: c.key,
   value: c.value,
   unit: c.unit || '',
   labelText: c.label || '',
   category: c.category || '',
   sourceNote: c.sourceNote || c.source_note || '',
   visibility: c.visibility || 'org',
   label: `@konst.${c.key}`,
   insertText: formatStableConstRef(c),
   formulaToken: `@konst.${c.key}`,
   detail: `${c.value}${c.unit ? ` ${c.unit}` : ''}${c.label ? ` · ${c.label}` : ''}`
  }));
 const seenConstKeys = new Set(orgConstants.map(c => String(c.key || '').toLowerCase()));
 const builtinConstants = !guest ? listBuiltinConstCatalogEntries(now).filter(c => !seenConstKeys.has(c.key.toLowerCase())) : [];
 const outConstants = [...orgConstants, ...builtinConstants];

 const outRanges = [];
 let detectedEntra = entraDoc?.state || entraDoc || null;
 for (const rec of Array.isArray(records) ? records : []) {
  const doc = rec?.state || rec;
  if (!detectedEntra && (rec?.id === ENTRA_SOURCE_ID || doc?.id === ENTRA_SOURCE_ID || doc?.connector?.kind === 'entra')) {
   detectedEntra = doc;
  }
  if (!doc?.sheets) continue;
  const docId = rec?.id || doc.id || '';
  const accessMode = rec?.access?.mode ?? (rec?.access ? 'private' : 'public');
  if (guest && accessMode !== 'public') continue;

  for (const sid of doc.sheetOrder || Object.keys(doc.sheets)) {
   const sheet = doc.sheets[sid];
   if (!sheet) continue;
   for (const nr of Object.values(sheet.namedRanges || {})) {
    const vis = nr.visibility || 'org';
    if (guest && vis !== 'public-approved') continue;
    outRanges.push({
     kind: 'ark-range',
     docId,
     docTitle: doc.title || 'Ark',
     sheetId: sid,
     sheetName: sheet.name,
     rangeId: nr.id,
     rangeName: nr.name,
     range: nr.range,
     visibility: vis,
     label: `Ark@${doc.title || docId}@${nr.name}`,
     insertText: formatStableArkRef({docId, rangeId: nr.id, docTitle: doc.title, rangeName: nr.name}),
     countSnippet: `{{count(${formatStableArkRef({docId, rangeId: nr.id, docTitle: doc.title, rangeName: nr.name})})}}`,
     detail: `${sheet.name} (${nr.range})`
    });
   }
  }
 }
 const outEntra = detectedEntra ? buildEntraCatalogEntries(detectedEntra, {actor}) : [];
 const outStreams = [];
 for (const st of Array.isArray(streams) ? streams : []) {
  if (!st || typeof st !== 'object') continue;
  const allowGuest = st.visibility === 'public-approved' && (st.allowPublicGuests === true || st.allow_public_guests === true);
  if (guest && !allowGuest) continue;
  if (st.status === 'revoked' || st.blocked) continue;
  const id = String(st.id || st.uuid || '');
  const slug = String(st.slug || id);
  const title = String(st.title || slug);
  const scope = st.scope || 'personal';
  const visibility = st.visibility || 'org';
  const status = st.status || 'fresh';
  const cachedAt = st.cachedAt || st.cached_at || null;
  if (st.mode === 'table' || Array.isArray(st.tableRows)) {
   const stableRef = formatStableStreamRef({id, slug, title});
   outStreams.push({
    kind: 'stream',
    id,
    streamId: id,
    slug,
    field: '',
    isTable: true,
    scope,
    visibility,
    status,
    cachedAt,
    title,
    label: `@stream.${slug}`,
    insertText: stableRef,
    formulaToken: `@stream.${slug}`,
    countSnippet: `{{count(${stableRef})}}`,
    detail: `${title} (${Array.isArray(st.tableRows) ? st.tableRows.length : 0} rader)`
   });
   continue;
  }
  const fieldsObj = st.fields && typeof st.fields === 'object' ? st.fields : {};
  const entries = Object.entries(fieldsObj);
  if (entries.length === 0 && st.value !== undefined) {
   const stableRef = formatStableStreamRef({id, slug, title});
   outStreams.push({
    kind: 'stream',
    id,
    streamId: id,
    slug,
    field: '',
    value: st.value,
    unit: st.unit || '',
    scope,
    visibility,
    status,
    cachedAt,
    title,
    label: `@stream.${slug}`,
    insertText: stableRef,
    formulaToken: `@stream.${slug}`,
    detail: `${st.value}${st.unit ? ` ${st.unit}` : ''} · ${title}`
   });
   continue;
  }
  for (const [fKey, fVal] of entries) {
   const isObj = fVal && typeof fVal === 'object' && !Array.isArray(fVal);
   const val = isObj ? fVal.value : fVal;
   const unit = isObj ? fVal.unit || st.unit || '' : st.unit || '';
   const fLabel = isObj && fVal.label ? fVal.label : fKey;
   const stableRef = formatStableStreamRef({id, slug, field: fKey, title});
   outStreams.push({
    kind: 'stream',
    id,
    streamId: id,
    slug,
    field: fKey,
    value: val,
    unit,
    scope,
    visibility,
    status,
    cachedAt,
    title,
    labelText: fLabel,
    label: `@stream.${slug}.${fKey}`,
    insertText: stableRef,
    formulaToken: `@stream.${slug}.${fKey}`,
    detail: `${val ?? '—'}${unit ? ` ${unit}` : ''} · ${title}`
   });
  }
 }
 return {constants: outConstants, ranges: outRanges, entra: outEntra, streams: outStreams};
}

function collectDocumentTextSnippets(doc) {
 const snippets = [];
 if (Array.isArray(doc?.slides)) {
  doc.slides.forEach((s, idx) => {
   const anchor = `Slide #${idx + 1}: ${s.title || s.id}`;
   for (const field of ['title', 'subtitle', 'body', 'leftTitle', 'leftBody', 'rightTitle', 'rightBody']) {
    if (typeof s[field] === 'string' && s[field]) snippets.push({anchor, field, text: s[field]});
   }
  });
 }
 if (doc?.pages) {
  for (const p of Object.values(doc.pages)) {
   for (const b of p.blocks || []) {
    if (typeof b.text === 'string' && b.text) snippets.push({anchor: `${p.title || p.id}`, field: b.id, text: b.text});
    for (const it of b.items || []) {
     if (typeof it.text === 'string' && it.text) snippets.push({anchor: `${p.title || p.id}`, field: b.id, text: it.text});
    }
   }
  }
 }
 if (doc?.notes) {
  for (const n of Object.values(doc.notes)) {
   if (typeof n.text === 'string' && n.text) snippets.push({anchor: n.title || n.id, field: 'text', text: n.text});
   for (const it of n.items || []) {
    if (typeof it.text === 'string' && it.text) snippets.push({anchor: n.title || n.id, field: 'checklist', text: it.text});
   }
  }
 }
 if (doc?.nodes) {
  for (const nd of Object.values(doc.nodes)) {
   if (typeof nd.text === 'string' && nd.text) snippets.push({anchor: nd.id, field: 'text', text: nd.text});
  }
 }
 if (doc?.sheets) {
  for (const [sid, sh] of Object.entries(doc.sheets)) {
   for (const [key, cell] of Object.entries(sh.cells || {})) {
    if (typeof cell?.raw === 'string' && cell.raw) snippets.push({anchor: `${sh.name || sid}!${key}`, field: key, text: cell.raw});
   }
  }
 }
 return snippets;
}

/** Indexerar "Var används detta?" för ett namngivet Ark-område, @konst.* eller @person/@offices tvärs över hela sviten. */
export function findWhereUsed(records = [], targetQuery = '') {
 const q = String(targetQuery || '').trim();
 const parsedQ = parseGraphRefToken(q);
 const lowQ = q.toLowerCase();
 const usages = [];

 const matchesRef = ref => {
  if (!q) return true;
  if (parsedQ) {
   if (parsedQ.kind === 'const' && ref.kind === 'const') {
    if (parsedQ.constId && ref.constId) return parsedQ.constId === ref.constId;
    return String(parsedQ.constKey || '').toLowerCase() === String(ref.constKey || '').toLowerCase();
   }
   if (parsedQ.kind === 'ark-range' && ref.kind === 'ark-range') {
    if (parsedQ.rangeId && ref.rangeId) return parsedQ.docId === ref.docId && parsedQ.rangeId === ref.rangeId;
    if (parsedQ.docId && ref.docId === parsedQ.docId && !parsedQ.rangeId) return true;
    return (
     String(parsedQ.docName || '').toLowerCase() === String(ref.docName || '').toLowerCase() &&
     String(parsedQ.rangeName || '').toLowerCase() === String(ref.rangeName || '').toLowerCase()
    );
   }
   if (parsedQ.kind === 'entra' && ref.kind === 'entra') {
    if (parsedQ.entraId && ref.entraId) return parsedQ.entraId === ref.entraId;
    const qExpr = String(parsedQ.expr || '').toLowerCase();
    const rExpr = String(ref.expr || '').toLowerCase();
    if (qExpr && rExpr && (rExpr === qExpr || rExpr.startsWith(`${qExpr}.`))) return true;
    if (parsedQ.handle && ref.handle && parsedQ.handle.toLowerCase() === ref.handle.toLowerCase()) return true;
   }
   if (parsedQ.kind === 'stream' && ref.kind === 'stream') {
    if (parsedQ.streamId && ref.streamId) return parsedQ.streamId === ref.streamId && (!parsedQ.field || parsedQ.field === ref.field);
    if (parsedQ.slug && ref.slug) {
     return parsedQ.slug.toLowerCase() === ref.slug.toLowerCase() && (!parsedQ.field || parsedQ.field.toLowerCase() === String(ref.field || '').toLowerCase());
    }
   }
  }
  return (
   String(ref.docId || '').toLowerCase() === lowQ ||
   String(ref.rangeId || '').toLowerCase() === lowQ ||
   String(ref.constId || '').toLowerCase() === lowQ ||
   String(ref.streamId || '').toLowerCase() === lowQ ||
   String(ref.entraId || '').toLowerCase() === lowQ ||
   (lowQ === ENTRA_SOURCE_ID && ref.kind === 'entra') ||
   String(ref.constKey || '').toLowerCase() === lowQ.replace(/^@?konst\./, '') ||
   String(ref.slug || '').toLowerCase() === lowQ.replace(/^@?stream\./, '').split('.')[0] ||
   String(ref.raw || '')
    .toLowerCase()
    .includes(lowQ)
  );
 };

 for (const rec of Array.isArray(records) ? records : []) {
  const doc = rec?.state || rec;
  if (!doc) continue;
  const docId = rec?.id || doc.id || '';
  const tool = rec?.meta?.kind || doc.kind || 'whiteboard';
  for (const snip of collectDocumentTextSnippets(doc)) {
   const refs = extractGraphRefs(snip.text);
   for (const r of refs) {
    if (matchesRef(r)) {
     usages.push({docId, tool, title: doc.title || docId, anchor: snip.anchor, raw: r.raw, ref: r});
    }
   }
  }
 }
 return {target: q, count: usages.length, usages};
}

/** Returnerar öppna rums-ID:n som refererar till ett ändrat Ark-dokument, Entra eller en ändrad konstant. */
export function findDependentRoomEvaluations(activeRooms = [], changed = {}, ctx = {}) {
 const {changedDocId = '', changedConstId = '', changedConstKey = ''} = changed;
 const lowKey = String(changedConstKey || '')
  .replace(/^@?konst\./i, '')
  .toLowerCase();
 const results = [];

 for (const {roomId, doc} of activeRooms) {
  if (!doc || roomId === changedDocId) continue;
  const snippets = collectDocumentTextSnippets(doc);
  const matchingTexts = [];
  for (const s of snippets) {
   const refs = extractGraphRefs(s.text);
   const hitsChanged = refs.some(r => {
    if (changedDocId === ENTRA_SOURCE_ID && r.kind === 'entra') return true;
    if (changedDocId && r.docId === changedDocId) return true;
    if (changedDocId && r.docName && String(ctx.changedDocTitle || '').toLowerCase() === r.docName.toLowerCase()) return true;
    if (changedConstId && r.constId === changedConstId) return true;
    if (lowKey && r.constKey && r.constKey.toLowerCase() === lowKey) return true;
    return false;
   });
   if (hitsChanged) matchingTexts.push(s.text);
  }
  if (!matchingTexts.length) continue;
  results.push({
   roomId,
   doc,
   snippets: [...new Set(matchingTexts)]
  });
 }
 return results;
}
