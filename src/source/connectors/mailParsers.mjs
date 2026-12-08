// Rena webbläsarsäkra parsers för `.eml` (RFC 5322/MIME), `.ics` (RFC 5545) och synkron SHA-256.
// Noll Node-beroenden så både server och webbläsare kan importera samma logik (< 500 rader).

import {sanitizeMailHtml} from '../../messages/sanitizeHtml.mjs';

const SHA_K = new Uint32Array([
 0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74,
 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d,
 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e,
 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5,
 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
]);
const rotr = (x, n) => (x >>> n) | (x << (32 - n));

/**
 * Synkron webbläsarsäker SHA-256 (hex) för idempotensnycklar utan `node:crypto`.
 * @param {unknown} input
 * @returns {string}
 */
export function sha256Hex(input) {
 const bytes = input instanceof Uint8Array ? input : new TextEncoder().encode(typeof input === 'string' ? input : JSON.stringify(input ?? ''));
 const bitLen = bytes.length * 8;
 const padLen = ((bytes.length + 9 + 63) >> 6) << 6;
 const padded = new Uint8Array(padLen);
 padded.set(bytes);
 padded[bytes.length] = 0x80;
 const dv = new DataView(padded.buffer);
 dv.setUint32(padLen - 8, Math.floor(bitLen / 0x100000000), false);
 dv.setUint32(padLen - 4, bitLen >>> 0, false);

 const h = new Uint32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]);
 const w = new Uint32Array(64);
 for (let off = 0; off < padLen; off += 64) {
  for (let i = 0; i < 16; i += 1) w[i] = dv.getUint32(off + i * 4, false);
  for (let i = 16; i < 64; i += 1) {
   const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
   const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
   w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
  }
  let [a, b, c, d, e, f, g, hh] = h;
  for (let i = 0; i < 64; i += 1) {
   const t1 = (hh + (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) + ((e & f) ^ (~e & g)) + SHA_K[i] + w[i]) >>> 0;
   const t2 = ((rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) >>> 0;
   hh = g;
   g = f;
   f = e;
   e = (d + t1) >>> 0;
   d = c;
   c = b;
   b = a;
   a = (t1 + t2) >>> 0;
  }
  h[0] = (h[0] + a) >>> 0;
  h[1] = (h[1] + b) >>> 0;
  h[2] = (h[2] + c) >>> 0;
  h[3] = (h[3] + d) >>> 0;
  h[4] = (h[4] + e) >>> 0;
  h[5] = (h[5] + f) >>> 0;
  h[6] = (h[6] + g) >>> 0;
  h[7] = (h[7] + hh) >>> 0;
 }
 return Array.from(h, v => v.toString(16).padStart(8, '0')).join('');
}

function decodeBytes(bytes, charset = 'utf-8') {
 try {
  return new TextDecoder(charset || 'utf-8').decode(bytes);
 } catch {
  return new TextDecoder('utf-8').decode(bytes);
 }
}

function decodeBase64Bytes(b64) {
 const clean = String(b64 || '').replace(/[^A-Za-z0-9+/=]/g, '');
 if (!clean || typeof globalThis.atob !== 'function') return new Uint8Array(0);
 try {
  const bin = globalThis.atob(clean);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) out[i] = bin.charCodeAt(i);
  return out;
 } catch {
  return new Uint8Array(0);
 }
}

function decodeQuotedPrintableBytes(raw, underscoreAsSpace = false) {
 const unwrapped = String(raw || '').replace(/=\r?\n/g, '');
 const bytes = [];
 for (let i = 0; i < unwrapped.length; i += 1) {
  const ch = unwrapped[i];
  if (ch === '=' && /^[0-9A-Fa-f]{2}$/.test(unwrapped.slice(i + 1, i + 3))) {
   bytes.push(Number.parseInt(unwrapped.slice(i + 1, i + 3), 16));
   i += 2;
  } else if (underscoreAsSpace && ch === '_') {
   bytes.push(32);
  } else {
   for (const b of new TextEncoder().encode(ch)) bytes.push(b);
  }
 }
 return new Uint8Array(bytes);
}

/** Avkodar RFC 2047-kodade mejlhuvuden (`=?UTF-8?Q?...?=` / `=?UTF-8?B?...?=`). */
export function decodeRfc2047(text) {
 const collapsed = String(text ?? '').replace(/\?=\s+=\?/g, '?==?');
 return collapsed.replace(/=\?([^?]+)\?([BQbq])\?([^?]*)\?=/g, (_m, charset, enc, payload) => {
  const bytes = enc.toUpperCase() === 'B' ? decodeBase64Bytes(payload) : decodeQuotedPrintableBytes(payload, true);
  return decodeBytes(bytes, charset);
 });
}

function parseHeadersBlock(rawHeaders) {
 const unfolded = String(rawHeaders || '').replace(/\r?\n[ \t]+/g, ' ');
 /** @type {Record<string, string[]>} */
 const map = {};
 for (const line of unfolded.split(/\r?\n/)) {
  const colon = line.indexOf(':');
  if (colon <= 0) continue;
  const key = line.slice(0, colon).trim().toLowerCase();
  const val = decodeRfc2047(line.slice(colon + 1).trim());
  if (!map[key]) map[key] = [];
  map[key].push(val);
 }
 return map;
}

function parseContentType(raw) {
 const val = String(raw || 'text/plain; charset=utf-8');
 const parts = val.split(';').map(s => s.trim());
 const mime = (parts[0] || 'text/plain').toLowerCase();
 let boundary = '';
 let charset = 'utf-8';
 let name = '';
 for (const p of parts.slice(1)) {
  const eq = p.indexOf('=');
  if (eq <= 0) continue;
  const k = p.slice(0, eq).trim().toLowerCase();
  const v = p
   .slice(eq + 1)
   .trim()
   .replace(/^["']|["']$/g, '');
  if (k === 'boundary') boundary = v;
  else if (k === 'charset') charset = v;
  else if (k === 'name') name = decodeRfc2047(v);
 }
 return {mime, boundary, charset, name};
}

function decodeBodyContent(rawBody, transferEncoding, charset) {
 const enc = String(transferEncoding || '')
  .trim()
  .toLowerCase();
 if (enc === 'base64') return decodeBytes(decodeBase64Bytes(rawBody), charset);
 if (enc === 'quoted-printable') return decodeBytes(decodeQuotedPrintableBytes(rawBody, false), charset);
 return String(rawBody || '');
}

function parseAddressList(raw) {
 if (!raw) return [];
 const out = [];
 for (const seg of String(raw).split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/)) {
  const txt = decodeRfc2047(seg.trim());
  if (!txt) continue;
  const match = txt.match(/<([^<>\s]+@[^<>\s]+)>/);
  const email = match ? match[1].toLowerCase() : txt.includes('@') && !txt.includes(' ') ? txt.toLowerCase() : '';
  const name = match
   ? txt
      .slice(0, txt.indexOf('<'))
      .replace(/^["']|["']$/g, '')
      .trim() || email
   : txt;
  out.push({name: name || email || 'Okänd', ...(email ? {email} : {})});
 }
 return out;
}

function splitHeaderAndBody(rawPart) {
 const m = String(rawPart || '').match(/\r?\n\r?\n/);
 if (!m || m.index === undefined) return {headerText: String(rawPart || ''), bodyText: ''};
 return {headerText: rawPart.slice(0, m.index), bodyText: rawPart.slice(m.index + m[0].length)};
}

function collectMimeParts(rawSection, acc) {
 const {headerText, bodyText} = splitHeaderAndBody(rawSection);
 const headers = parseHeadersBlock(headerText);
 const ct = parseContentType(headers['content-type']?.[0]);
 const disp = String(headers['content-disposition']?.[0] || '');
 const fnameMatch = disp.match(/filename\*?=(?:UTF-8''|["'])?([^;"'\r\n]+)/i);
 const filename = fnameMatch ? decodeRfc2047(fnameMatch[1].trim().replace(/["']$/g, '')) : ct.name;
 const isAttachment = /^attachment/i.test(disp) || (Boolean(filename) && ct.mime !== 'text/plain' && ct.mime !== 'text/html');

 if (ct.mime.startsWith('multipart/') && ct.boundary) {
  const delim = `--${ct.boundary}`;
  for (const chunk of bodyText.split(delim)) {
   const trimmed = chunk.replace(/^\r?\n/, '');
   if (!trimmed || trimmed.startsWith('--')) continue;
   collectMimeParts(trimmed.replace(/\r?\n--$/, ''), acc);
  }
  return;
 }

 const enc = headers['content-transfer-encoding']?.[0] || '';
 const decodedText = ct.mime.startsWith('text/') ? decodeBodyContent(bodyText, enc, ct.charset) : '';
 if (ct.mime === 'text/calendar') {
  acc.icsParts.push(decodedText);
 }
 if (isAttachment) {
  const rawBytes = enc.toLowerCase() === 'base64' ? decodeBase64Bytes(bodyText) : new TextEncoder().encode(decodedText || bodyText);
  acc.attachments.push({
   filename: filename || 'bilaga',
   mime: ct.mime,
   sizeBytes: rawBytes.byteLength,
   sha256: sha256Hex(rawBytes)
  });
  return;
 }
 if (ct.mime === 'text/plain' && !acc.textBody) acc.textBody = decodedText;
 else if (ct.mime === 'text/html' && !acc.htmlBody) acc.htmlBody = decodedText;
}

/**
 * Parsar ett `.eml`-dokument (RFC 5322 / MIME) till normaliserat mejlobjekt med SHA-256-idempotens.
 * @param {string} rawEml
 * @param {{ ownerPrincipalId?: string, defaultPartition?: 'private' | 'office' | 'shared', now?: number }} [opts]
 */
export function parseEmlMessage(rawEml, {ownerPrincipalId = '', defaultPartition = 'office', now = Date.now()} = {}) {
 const src = String(rawEml || '');
 const {headerText} = splitHeaderAndBody(src);
 const headers = parseHeadersBlock(headerText);
 const acc = {textBody: '', htmlBody: '', attachments: [], icsParts: []};
 collectMimeParts(src, acc);

 const htmlInfo = acc.htmlBody ? sanitizeMailHtml(acc.htmlBody, {allowExternalImages: false}) : null;
 const bodyText = (acc.textBody || htmlInfo?.textFallback || '').replace(/\r\n/g, '\n').trim();
 const subject = headers.subject?.[0] || '(Inget ämne)';
 const fromList = parseAddressList(headers.from?.[0]);
 const to = parseAddressList(headers.to?.join(', '));
 const cc = parseAddressList(headers.cc?.join(', '));
 const messageId = (headers['message-id']?.[0] || '').replace(/^<|>$/g, '').trim();
 const inReplyTo = (headers['in-reply-to']?.[0] || '').replace(/^<|>$/g, '').trim();
 const references = (headers.references?.[0] || '')
  .split(/\s+/)
  .map(r => r.replace(/^<|>$/g, '').trim())
  .filter(Boolean);
 const dateMs = headers.date?.[0] ? Date.parse(headers.date[0]) : NaN;
 const occurredAt = Number.isFinite(dateMs) ? dateMs : now;
 const sensitivity = String(headers.sensitivity?.[0] || '').toLowerCase();
 const explicitPart = String(headers['x-visibility-partition']?.[0] || '').toLowerCase();
 const isPriv = explicitPart === 'private' || sensitivity === 'private' || sensitivity === 'company-confidential' || sensitivity === 'personal';
 const visibilityPartition = isPriv ? 'private' : explicitPart === 'shared' ? 'shared' : defaultPartition;
 const sha256 = sha256Hex(src);
 const externalId = messageId || sha256;

 return {
  kind: 'mail',
  sourceKind: 'eml',
  externalId,
  internetMessageId: messageId || '',
  inReplyTo,
  references,
  sha256,
  idempotencyKey: `eml:${externalId}`,
  subject,
  preview: bodyText.replace(/\s+/g, ' ').trim().slice(0, 240),
  bodyText: bodyText.slice(0, 8000),
  ...(htmlInfo?.html ? {sanitizedHtml: htmlInfo.html, blockedExternalImages: htmlInfo.blockedExternalImages} : {}),
  from: fromList[0] || {name: 'Okänd'},
  to,
  cc,
  occurredAt,
  attachments: acc.attachments,
  icsEvents: acc.icsParts.flatMap(ics => parseIcsEvents(ics, {ownerPrincipalId, defaultPartition: visibilityPartition, now})),
  sensitivity: sensitivity || (visibilityPartition === 'private' ? 'private' : 'normal'),
  visibilityPartition,
  visibility: visibilityPartition === 'private' ? 'private' : 'org',
  ownerPrincipalId: visibilityPartition === 'private' ? ownerPrincipalId || null : null,
  tags: ['mejl', 'eml'],
  removed: false
 };
}

function unescapeIcsText(val) {
 return String(val || '')
  .replace(/\\n/gi, '\n')
  .replace(/\\,/g, ',')
  .replace(/\\;/g, ';')
  .replace(/\\\\/g, '\\')
  .trim();
}

function parseIcsDate(rawVal, fallbackMs) {
 const v = String(rawVal || '').trim();
 const m = v.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z)?)?$/);
 if (!m) {
  const parsed = Date.parse(v);
  return Number.isFinite(parsed) ? new Date(parsed).toISOString() : new Date(fallbackMs).toISOString();
 }
 const [, y, mo, d, hh = '00', mm = '00', ss = '00', z] = m;
 const iso = `${y}-${mo}-${d}T${hh}:${mm}:${ss}${z ? 'Z' : 'Z'}`;
 const ms = Date.parse(iso);
 return Number.isFinite(ms) ? new Date(ms).toISOString() : new Date(fallbackMs).toISOString();
}

/**
 * Parsar RFC 5545 `.ics`-innehåll till normaliserade händelser med `iCalUId`-deduplicering & `isCancelled`-tombstones.
 * @param {string} rawIcs
 * @param {{ ownerPrincipalId?: string, defaultPartition?: 'private' | 'office' | 'shared', now?: number }} [opts]
 */
export function parseIcsEvents(rawIcs, {ownerPrincipalId = '', defaultPartition = 'office', now = Date.now()} = {}) {
 const unfolded = String(rawIcs || '').replace(/\r?\n[ \t]/g, '');
 const lines = unfolded.split(/\r?\n/);
 let calMethod = '';
 let inEvent = false;
 let blockLines = [];
 const events = [];

 for (const line of lines) {
  const upper = line.trim().toUpperCase();
  if (!inEvent && upper.startsWith('METHOD:')) {
   calMethod = upper.slice(7).trim();
   continue;
  }
  if (upper === 'BEGIN:VEVENT') {
   inEvent = true;
   blockLines = [line];
   continue;
  }
  if (upper === 'END:VEVENT' && inEvent) {
   blockLines.push(line);
   inEvent = false;
   events.push(buildIcsEvent(blockLines, {calMethod, ownerPrincipalId, defaultPartition, now}));
   blockLines = [];
   continue;
  }
  if (inEvent) blockLines.push(line);
 }
 return events;
}

function buildIcsEvent(blockLines, {calMethod, ownerPrincipalId, defaultPartition, now}) {
 const props = {attendees: []};
 for (const line of blockLines.slice(1, -1)) {
  const colon = line.indexOf(':');
  if (colon <= 0) continue;
  const keyPart = line.slice(0, colon);
  const val = line.slice(colon + 1).trim();
  const [rawName, ...params] = keyPart.split(';');
  const name = rawName.trim().toUpperCase();
  if (name === 'ATTENDEE') {
   const email = val
    .replace(/^mailto:/i, '')
    .trim()
    .toLowerCase();
   const cnParam = params.find(p => /^CN=/i.test(p));
   const psParam = params.find(p => /^PARTSTAT=/i.test(p));
   props.attendees.push({
    email,
    name: cnParam
     ? cnParam
        .slice(3)
        .replace(/^["']|["']$/g, '')
        .trim()
     : email,
    responseStatus: psParam ? psParam.slice(9).toLowerCase() : 'needs-action'
   });
  } else if (name === 'ORGANIZER') {
   props.organizer = val
    .replace(/^mailto:/i, '')
    .trim()
    .toLowerCase();
  } else {
   props[name] = val;
  }
 }

 const sha256 = sha256Hex(blockLines.join('\n'));
 const uid = String(props.UID || '').trim();
 const recId = String(props['RECURRENCE-ID'] || '').trim();
 const iCalUId = uid || sha256;
 const externalId = recId ? `${iCalUId}#${recId}` : iCalUId;
 const status = String(props.STATUS || '')
  .trim()
  .toUpperCase();
 const cls = String(props.CLASS || '')
  .trim()
  .toUpperCase();
 const isCancelled = status === 'CANCELLED' || calMethod === 'CANCEL';
 const isPrivateInCalendar = cls === 'PRIVATE' || cls === 'CONFIDENTIAL' || defaultPartition === 'private';
 const visibilityPartition = isPrivateInCalendar ? 'private' : defaultPartition;
 const startsAt = parseIcsDate(props.DTSTART, now);
 const endsAt = parseIcsDate(props.DTEND || props.DTSTART, now);
 const categories = props.CATEGORIES
  ? String(props.CATEGORIES)
     .split(',')
     .map(c => unescapeIcsText(c).toLowerCase())
     .filter(Boolean)
  : [];

 return {
  kind: 'event',
  sourceKind: 'ics',
  externalId,
  iCalUId,
  sha256,
  idempotencyKey: `ics:${externalId}`,
  subject: unescapeIcsText(props.SUMMARY || 'Kalenderhändelse'),
  description: unescapeIcsText(props.DESCRIPTION || ''),
  location: unescapeIcsText(props.LOCATION || ''),
  startsAt,
  endsAt,
  occurredAt: Date.parse(startsAt) || now,
  organizer: props.organizer || '',
  attendees: props.attendees,
  status: status ? status.toLowerCase() : 'confirmed',
  isCancelled,
  removed: isCancelled,
  isPrivateInCalendar,
  visibilityPartition,
  visibility: visibilityPartition === 'private' ? 'private' : 'org',
  ownerPrincipalId: visibilityPartition === 'private' ? ownerPrincipalId || null : null,
  tags: [...new Set(['kalender', 'ics', ...categories])]
 };
}
