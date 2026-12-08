// Formatering, tolkning och extraktion av stabila och mänskliga Concept Graph-referenser samt live-klockkadens.

import {parseNotesRefSpec} from '../ark/notesFormulas.mjs';
import {BUILTIN_CONST_EXTRACTORS} from './graphBuiltins.mjs';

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

/** Formatera stabil [[ref:msg:...]]-tagg för ett mejl/meddelande (ev. med fryst snapshot-citat). */
export function formatStableMsgRef({id, subject = '', frozenQuote = ''}) {
 const cleanId = String(id || '')
  .replace(/[^A-Za-z0-9_.:-]/g, '')
  .trim();
 // Strip characters that could break [[ref:...]] tokens or inject control chars.
 const stripTokenChars = val =>
  String(val || '')
   .replace(/[\r\n\u0000-\u001f\u007f|\]]+/g, ' ')
   .trim();
 const cleanSubject = stripTokenChars(subject);
 const cleanSlug = cleanSubject
  .toLowerCase()
  .replace(/[^a-z0-9åäö_-]+/gi, '-')
  .replace(/^-+|-+$/g, '')
  .slice(0, 48);
 const cleanQuote = stripTokenChars(frozenQuote).slice(0, 200);
 const labelPart = `@msg.${cleanSlug || cleanId || 'meddelande'}`;
 if (!cleanId) return cleanQuote || labelPart;
 if (cleanQuote) {
  return `[[ref:msg:${cleanId}|${labelPart}|snapshot=${cleanQuote}]]`;
 }
 return `[[ref:msg:${cleanId}|${labelPart}]]`;
}

const KNOWN_DIRECT_ENTRA_PROPS = new Set([
 'office',
 'officelocation',
 'mail',
 'email',
 'role',
 'jobtitle',
 'title',
 'department',
 'dept',
 'team',
 'kc',
 'name',
 'displayname',
 'phone',
 'mobile',
 'handle',
 'id',
 'manager',
 'people',
 'count'
]);

function splitDirectEntraIdAndProp(rawBody) {
 const body = String(rawBody || '');
 const atIdx = body.lastIndexOf('@');
 if (atIdx === -1) {
  const dotIdx = body.indexOf('.');
  if (dotIdx > 0) {
   return {id: body.slice(0, dotIdx), prop: body.slice(dotIdx + 1)};
  }
  return {id: body, prop: ''};
 }
 const afterAt = body.slice(atIdx + 1);
 const dotParts = afterAt.split('.');
 if (dotParts.length >= 3) {
  const propIdx = dotParts.findIndex((seg, idx) => idx >= 2 && KNOWN_DIRECT_ENTRA_PROPS.has(seg.toLowerCase()));
  if (propIdx >= 2) {
   const domainPart = dotParts.slice(0, propIdx).join('.');
   const propPart = dotParts.slice(propIdx).join('.');
   return {id: `${body.slice(0, atIdx + 1)}${domainPart}`, prop: propPart};
  }
 }
 return {id: body, prop: ''};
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
 const brEntra = s.match(/^\[\[ref:entra:([A-Za-z0-9_.:@-]+)(?:\|([^\]]*))?\]\](?:\.([A-Za-zÅÄÖåäö0-9_.-]+))?$/);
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

 // [[ref:msg:msgId|@msg.label]] eller [[ref:msg:msgId|@msg.label|snapshot=...]]
 const brMsg = s.match(/^\[\[ref:msg:([A-Za-z0-9_.:-]+)(?:\|([^\]]*))?\]\]$/i);
 if (brMsg) {
  const metaParts = String(brMsg[2] || '')
   .split('|')
   .map(p => p.trim())
   .filter(Boolean);
  let lblPart = '';
  let frozenQuote = '';
  for (const part of metaParts) {
   const sm = part.match(/^snapshot=([\s\S]+)$/i);
   if (sm) frozenQuote = sm[1].trim();
   else if (!lblPart) lblPart = part;
  }
  const label = lblPart.replace(/^@?msg\./i, '').trim();
  return {kind: 'msg', msgId: brMsg[1], label, frozenQuote, raw: s};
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
 const dirEntra = s.match(/^ref:entra:([A-Za-z0-9_.:@-]+)$/);
 if (dirEntra) {
  const {id, prop} = splitDirectEntraIdAndProp(dirEntra[1]);
  const suffix = prop ? `.${prop}` : '';
  return {kind: 'entra', entraId: id, expr: `@${id}${suffix}`, handle: id, raw: s};
 }

 // [[ref:place:office:kristianstad|Kristianstad]] / ref:place:office:kristianstad
 const brPlace = s.match(/^\[\[ref:place:([A-Za-z0-9_.:-]+)(?:\|([^\]]*))?\]\]$/i);
 if (brPlace) {
  return {
   kind: 'place',
   placeId: brPlace[1],
   label: String(brPlace[2] || '')
    .replace(/^@/, '')
    .trim(),
   raw: s
  };
 }
 const dirPlace = s.match(/^ref:place:([A-Za-z0-9_.:-]+)$/i);
 if (dirPlace) {
  return {kind: 'place', placeId: dirPlace[1], label: '', raw: s};
 }

 // ref:msg:<msgId>
 const dirMsg = s.match(/^ref:msg:([A-Za-z0-9_.:-]+)$/i);
 if (dirMsg) {
  return {kind: 'msg', msgId: dirMsg[1], label: '', frozenQuote: '', raw: s};
 }

 // [[ref:pulse:docId|Pulse@Title]] / [[ref:board:docId|Board@Title]] / [[ref:whiteboard:docId|...]]
 const brSuite = s.match(/^\[\[ref:(pulse|puls|board|whiteboard):([A-Za-z0-9_-]+)(?:\|([^\]]*))?\]\]$/i);
 if (brSuite) {
  const kind = brSuite[1].toLowerCase().startsWith('puls') ? 'pulse' : 'board';
  const lbl = String(brSuite[3] || '')
   .replace(/^(?:Pulse|Puls|Board|Whiteboard)@/i, '')
   .trim();
  return {kind, docId: brSuite[2], docName: lbl, raw: s};
 }

 // ref:pulse:<docId> / ref:board:<docId> / ref:whiteboard:<docId>
 const dirSuite = s.match(/^ref:(pulse|puls|board|whiteboard):([A-Za-z0-9_-]+)$/i);
 if (dirSuite) {
  const kind = dirSuite[1].toLowerCase().startsWith('puls') ? 'pulse' : 'board';
  return {kind, docId: dirSuite[2], docName: '', raw: s};
 }

 // Pulse@<doc> / Puls@<doc> / Board@<doc> / Whiteboard@<doc>
 const humSuite = s.match(/^(Pulse|Puls|Board|Whiteboard)@([^\s@!|{}()[\],;"]+)$/i);
 if (humSuite) {
  const kind = humSuite[1].toLowerCase().startsWith('puls') ? 'pulse' : 'board';
  return {kind, docId: '', docName: humSuite[2], raw: s};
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

 // Notes@<doc>, Notes@<doc>!<page>, [[ref:notes:...]], ref:notes:...
 const notesRef = parseNotesRefSpec(s);
 if (notesRef) {
  return {kind: 'notes', docId: notesRef.docId, docName: notesRef.docName, pageName: notesRef.pageName, raw: s};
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
 if (eMatch && !/^@?(?:konst|const|stream)\./i.test(s) && !/^(?:Ark|Pulse|Puls|Board|Whiteboard)@/i.test(s)) {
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
 /\[\[ref:(?:ark|konst|const|entra|place|stream|msg|notes|pulse|puls|board|whiteboard):[^\]]+\]\](?:\.[A-Za-zÅÄÖåäö0-9_.-]+)?|\{\{([\s\S]*?)\}\}|ref:(?:ark|konst|const|entra|place|stream|msg|notes|pulse|puls|board|whiteboard):[A-Za-z0-9_.:@-]+(?:\.[A-Za-zÅÄÖåäö0-9_.-]+)?|(?:Ark|Notes|Pulse|Puls|Board|Whiteboard)@[^\s@!|{}()[\],;"]+(?:@[^\s@!|{}()[\],;"]+|![A-Za-z0-9_:$!ÅÄÖåäö.-]+)?|(?:^|[^A-Za-z0-9ÅÄÖåäö_.])(@(?:(?:konst|const)\.(?:hh:mm:ss|hh:mm|[a-zA-ZåäöÅÄÖ_][a-zA-Z0-9åäöÅÄÖ_.-]*)|stream\.[a-zA-ZåäöÅÄÖ_][a-zA-Z0-9åäöÅÄÖ_-]*(?:\.[a-zA-ZåäöÅÄÖ_][a-zA-Z0-9åäöÅÄÖ_.-]*)?|hh:mm:ss|hh:mm|[A-Za-zÅÄÖåäö_][A-Za-z0-9ÅÄÖåäö_.-]*))/gi;

/** Extrahera alla Concept Graph-referenser i en textsträng eller cellformel. */
export function extractGraphRefs(text) {
 const str = String(text ?? '');
 if (!str) return [];
 const out = [];
 const seen = new Set();

 const pushParsed = rawTok => {
  const parsed = parseGraphRefToken(rawTok);
  if (!parsed) return;
  const sig = `${parsed.kind}:${parsed.docId || parsed.docName || parsed.streamId || parsed.msgId || parsed.placeId || ''}:${parsed.rangeId || parsed.rangeName || parsed.addr || parsed.slug || ''}:${parsed.constId || parsed.constKey || parsed.field || ''}:${parsed.entraId || parsed.expr || ''}`;
  if (seen.has(sig)) return;
  seen.add(sig);
  out.push(parsed);
 };

 for (const m of str.matchAll(REF_SCAN_RE)) {
  if (m[1] !== undefined) {
   // Inuti {{ ... }}: plocka alla referenser inuti uttrycket
   for (const inner of m[1].matchAll(
    /\[\[ref:(?:ark|konst|const|entra|place|stream|msg|notes|pulse|puls|board|whiteboard):[^\]]+\]\](?:\.[A-Za-zÅÄÖåäö0-9_.-]+)?|ref:(?:ark|konst|const|entra|place|stream|msg|notes|pulse|puls|board|whiteboard):[A-Za-z0-9_.:@-]+(?:\.[A-Za-zÅÄÖåäö0-9_.-]+)?|(?:Ark|Notes|Pulse|Puls|Board|Whiteboard)@[^\s@!|{}()[\],;"]+(?:@[^\s@!|{}()[\],;"]+|![A-Za-z0-9_:$!ÅÄÖåäö.-]+)?|@?(?:konst|const)\.(?:hh:mm:ss|hh:mm|[a-zA-ZåäöÅÄÖ_][a-zA-Z0-9åäöÅÄÖ_.-]*)|@stream\.[a-zA-ZåäöÅÄÖ_][a-zA-Z0-9åäöÅÄÖ_-]*(?:\.[a-zA-ZåäöÅÄÖ_][a-zA-Z0-9åäöÅÄÖ_.-]*)?|@(?:hh:mm:ss|hh:mm|[A-Za-zÅÄÖåäö_][A-Za-z0-9ÅÄÖåäö_.-]*)/gi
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
