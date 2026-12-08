// 1-klicks fakta-, uppgifts- och beslutsextraktion från meddelanden till ActionItem, Decision,
// Concept | Data (@konst.*) och Concept | Ark (cell:batch) med strikt formelinjektionsskydd (`T-1810`).
// Ren ESM utan Node-beroenden.

import {cellKey} from '../ark/formulaRanges.mjs';
import {clampStr, isMessageId} from './record.mjs';

const FORMULA_PREFIX_RE = /^[=+\-@|\t\r]/;
const STRIP_CTRL_RE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

/**
 * Skyddar cell- och datavärden mot formelinjektion (`=`, `+`, `-`, `@`, `|`, `\t`, `\r` samt ledande kontrolltecken).
 * Numeriska belopp/antal får förbli tal endast när `allowNumber: true` och indatat är ett giltigt ändligt tal.
 * @param {unknown} value
 * @param {{ allowNumber?: boolean }} [opts]
 */
export function sanitizeFormulaCellValue(value, {allowNumber = false} = {}) {
 if (allowNumber && typeof value === 'number' && Number.isFinite(value)) {
  return value;
 }
 const raw = String(value ?? '').replace(/[\r\n]+/g, ' ');
 const normalizedForCheck = raw.replace(STRIP_CTRL_RE, '').trimStart();
 if (FORMULA_PREFIX_RE.test(raw) || FORMULA_PREFIX_RE.test(normalizedForCheck)) {
  return `'${raw.replace(STRIP_CTRL_RE, '')}`;
 }
 return raw.replace(STRIP_CTRL_RE, '');
}

function parseSwedishOrIsoNumber(rawNum) {
 let cleaned = String(rawNum ?? '').replace(/[ \t\u00A0]/g, '');
 if (/^\d{1,3}(?:\.\d{3})+,\d{1,2}$/.test(cleaned)) {
  cleaned = cleaned.replace(/\./g, '').replace(',', '.');
 } else if (/^\d{1,3}(?:,\d{3})+\.\d{1,2}$/.test(cleaned)) {
  cleaned = cleaned.replace(/,/g, '');
 } else {
  cleaned = cleaned.replace(',', '.');
 }
 const num = Number.parseFloat(cleaned);
 return Number.isFinite(num) ? num : null;
}

function slugifyKey(raw, fallback = 'post') {
 const s = String(raw ?? '')
  .toLowerCase()
  .replace(/å|ä/g, 'a')
  .replace(/ö/g, 'o')
  .replace(/[^a-z0-9]+/g, '_')
  .replace(/^_+|_+$/g, '')
  .slice(0, 40);
 return s || fallback;
}

function detectAmount(text) {
 const m = String(text ?? '').match(/(\d[\d \t\u00A0.,]{0,14}?)[ \t\u00A0]*(kr|sek|eur|usd)\b/i);
 if (!m) return null;
 const amount = parseSwedishOrIsoNumber(m[1]);
 if (amount === null) return null;
 const unitRaw = m[2].toUpperCase();
 const currency = unitRaw === 'KR' ? 'SEK' : unitRaw;
 return {amount, currency};
}

function detectParticipantCount(text) {
 const m = String(text ?? '').match(/\b(\d{1,4})\s+(?:deltagare|anmälda|personer|platser)\b/i);
 if (!m) return null;
 const n = Number.parseInt(m[1], 10);
 return Number.isFinite(n) && n > 0 ? n : null;
}

function detectInvoiceNumber(text) {
 const m = String(text ?? '').match(
  /(?:faktura\s*(?:nr|nummer)|fakturanr|invoice\s*(?:no|number|#)|boknings\s*(?:nr|nummer)|bokningsnr|ref(?:erens)?\s*nr)\s*[:#]?\s*([A-Za-z0-9_-]{3,40})/i
 );
 return m ? m[1] : null;
}

function detectDateIso(text) {
 const iso = String(text ?? '').match(/\b(20\d{2}-\d{2}-\d{2})\b/);
 return iso ? iso[1] : null;
}

/**
 * Bygger ett `ActionItem`-underlag kompatibelt med `createAction()` i `core/actions.mjs`.
 * @param {Record<string, any>} msg
 * @param {{ assignee?: string, dueAt?: string, title?: string, weight?: number }} [opts]
 */
export function buildActionFromMessage(msg, {assignee = '', dueAt = '', title = '', weight = 3} = {}) {
 const rawId = String(msg?.id || msg?.sourceObjectId || '').trim();
 const sourceNodeId = isMessageId(rawId) ? rawId : 'msg_unknown';
 const cleanTitle = clampStr(title || msg?.subject || msg?.preview || 'Uppföljning från meddelande', 160);
 const assignees = [];
 const rawAssignee = String(assignee || '').trim();
 if (rawAssignee) {
  assignees.push(rawAssignee.startsWith('@') ? rawAssignee : `@${rawAssignee.replace(/^!+/, '')}`);
 }
 const detectedDate = dueAt || detectDateIso(`${msg?.subject || ''} ${msg?.bodyText || ''}`) || undefined;
 const w = Number.isFinite(Number(weight)) ? Math.max(1, Math.min(5, Math.round(Number(weight)))) : 3;
 return {
  sourceNodeId,
  title: cleanTitle,
  assignees,
  ...(detectedDate ? {dueAt: detectedDate} : {}),
  weight: w,
  status: 'open',
  blockedBy: [],
  boundConceptId: msg?.boundConceptId ?? null
 };
}

/**
 * Bygger ett förstklassigt `DecisionItem`-förslag (`proposed`) kopplat till meddelande & Koncept.
 * @param {Record<string, any>} msg
 * @param {{ title?: string, owner?: string, conceptId?: string | null }} [opts]
 */
export function buildDecisionFromMessage(msg, {title = '', owner = '', conceptId = null} = {}) {
 const rawId = String(msg?.id || msg?.sourceObjectId || '').trim();
 const sourceMessageId = isMessageId(rawId) ? rawId : 'msg_unknown';
 return {
  kind: 'decision',
  status: 'proposed',
  title: clampStr(title || msg?.subject || 'Beslut från tråd', 180),
  owner: clampStr(owner || msg?.from?.name || '', 120) || null,
  sourceMessageId,
  boundConceptId: conceptId ?? msg?.boundConceptId ?? null,
  excerpt: clampStr(msg?.preview || msg?.bodyText || '', 240),
  createdAt: Date.now()
 };
}

/**
 * Extraherar förhandsgranskningsbara fakta (`belopp`, `deltagare`, `datum`, `fakturanummer`, `avsändare`)
 * från ett meddelande till `Concept | Data` (`@konst.*`) eller `Ark`, med strikt formelinjektionsskydd.
 * @param {Record<string, any>} msg
 * @param {{ key?: string, label?: string, category?: string }} [opts]
 */
const SAFE_PROP_ID_RE = /^(?:__proto__|constructor|prototype|toString|valueOf|hasOwnProperty)$/;

export function extractDataProposalFromMessage(msg, {key = '', label = '', category = 'Meddelande'} = {}) {
 const combined = `${msg?.subject || ''}\n${msg?.bodyText || ''}`;
 const amt = detectAmount(combined);
 const participants = detectParticipantCount(combined);
 const invoiceNo = detectInvoiceNumber(combined);
 const dateIso = detectDateIso(combined);
 const sender = String(msg?.from?.name || msg?.from?.email || 'Okänd');
 const occurredDate = Number.isFinite(Number(msg?.occurredAt)) ? new Date(Number(msg.occurredAt)).toISOString().slice(0, 10) : '';

 /** @type {string | number} */
 let value = clampStr(msg?.preview || msg?.subject || '', 180);
 /** @type {'number' | 'text' | 'date'} */
 let valueType = 'text';
 let unit;
 let currency;
 if (amt) {
  value = amt.amount;
  valueType = 'number';
  unit = amt.currency;
  currency = amt.currency;
 } else if (participants !== null) {
  value = participants;
  valueType = 'number';
  unit = 'deltagare';
 } else if (dateIso) {
  value = dateIso;
  valueType = 'date';
 }

 const safeLabel = String(sanitizeFormulaCellValue(clampStr(label || msg?.subject || 'Meddelandefakta', 120)));
 const safeSuggestedKey = slugifyKey(key || label || msg?.subject || msg?.id, 'msg_fakta');
 const safeSourceNote = String(sanitizeFormulaCellValue(`Från meddelande (${occurredDate || 'odaterat'}): ${sender}`));
 const safeValue = sanitizeFormulaCellValue(value, {allowNumber: valueType === 'number'});

 const extractedFields = {
  avsändare: String(sanitizeFormulaCellValue(clampStr(sender, 120))),
  ...(amt ? {belopp: amt.amount, valuta: String(sanitizeFormulaCellValue(amt.currency))} : {}),
  ...(participants !== null ? {deltagare: participants} : {}),
  ...(invoiceNo ? {fakturanummer: String(sanitizeFormulaCellValue(invoiceNo))} : {}),
  ...(dateIso ? {datum: String(sanitizeFormulaCellValue(dateIso))} : {})
 };

 const rawMsgId = String(msg?.id || '').trim();
 const safeSourceMsgId = !rawMsgId || SAFE_PROP_ID_RE.test(rawMsgId) ? 'msg_unknown' : String(sanitizeFormulaCellValue(rawMsgId));

 return {
  sourceMessageId: safeSourceMsgId,
  suggestedKey: safeSuggestedKey,
  label: safeLabel,
  value: safeValue,
  valueType,
  ...(unit ? {unit} : {}),
  ...(currency ? {currency} : {}),
  category: String(sanitizeFormulaCellValue(clampStr(category, 60) || 'Meddelande')),
  sourceNote: safeSourceNote,
  extractedFields
 };
}

/**
 * Konverterar ett `MessageExtractionProposal` till en atomisk `cell:batch`-operation för `Concept | Ark`.
 * Alla textsträngar går genom `sanitizeFormulaCellValue` så extern mejltext aldrig tolkas som Ark-formel.
 * @param {ReturnType<typeof extractDataProposalFromMessage>} proposal
 * @param {{ sheetId?: string, startRow?: number, startCol?: number, includeHeaders?: boolean }} [opts]
 */
export function proposalToArkCellBatch(proposal, {sheetId = '', startRow = 1, startCol = 0, includeHeaders = false} = {}) {
 if (!proposal || typeof proposal !== 'object') {
  throw new Error('Ett giltigt extraktionsförslag krävs.');
 }
 const r0 = Math.max(0, Math.round(Number(startRow) || 0));
 const c0 = Math.max(0, Math.round(Number(startCol) || 0));
 const changes = [];
 let dataRow = r0;

 if (includeHeaders) {
  const headers = ['Etikett', 'Värde', 'Enhet', 'Källa'];
  for (let i = 0; i < headers.length; i += 1) {
   changes.push({key: cellKey(c0 + i, r0), raw: headers[i], bold: true});
  }
  dataRow = r0 + 1;
 }

 const rawValue =
  proposal.valueType === 'number' && typeof proposal.value === 'number' && Number.isFinite(proposal.value)
   ? String(proposal.value)
   : String(sanitizeFormulaCellValue(proposal.value));

 changes.push({key: cellKey(c0, dataRow), raw: String(sanitizeFormulaCellValue(proposal.label))});
 changes.push({key: cellKey(c0 + 1, dataRow), raw: rawValue});
 changes.push({key: cellKey(c0 + 2, dataRow), raw: String(sanitizeFormulaCellValue(proposal.unit || ''))});
 changes.push({key: cellKey(c0 + 3, dataRow), raw: String(sanitizeFormulaCellValue(proposal.sourceNote))});

 return {
  type: 'cell:batch',
  ...(sheetId ? {sheetId} : {}),
  changes
 };
}

/**
 * Build a safe embed payload when linking a message inside another Concept document.
 * Private messages embedded outside private scope are frozen as a minimal text snapshot
 * so raw body/attachments/sender email can never leak to co-editors or guests.
 * @param {Record<string, any>} message
 * @param {{ targetVisibility?: string, actor?: Record<string, any> | null, quote?: string }} [opts]
 * @returns {Record<string, any>}
 */
export function buildMessageEmbedPayload(message, {targetVisibility = 'org', actor = null, quote = ''} = {}) {
 const msg = message && typeof message === 'object' ? message : {};
 const msgVis = String(msg.visibility || 'org').toLowerCase();
 const msgPartition = String(msg.visibilityPartition || '').toLowerCase();
 const isPrivate = msgVis === 'private' || msgPartition === 'private';
 const targetVis = String(targetVisibility || 'org').toLowerCase();
 const actorId = String(actor?.principalId || actor?.id || actor?.userId || '').trim();
 const ownerId = String(msg.ownerPrincipalId || '').trim();
 const isPrivateOwner = isPrivate && Boolean(actorId) && actorId === ownerId;
 if (isPrivate && !isPrivateOwner) {
  return {
   ok: false,
   blocked: true,
   error: '#AUTH!',
   mode: 'blocked',
   messageId: String(msg.id || ''),
   liveRefAllowed: false
  };
 }
 const cleanId = String(msg.id || '')
  .replace(/[^A-Za-z0-9_.:-]/g, '')
  .trim();
 const stripTokenChars = val =>
  String(val || '')
   .replace(/[\r\n]+/g, ' ')
   .replace(STRIP_CTRL_RE, '')
   .replace(/[|\]]+/g, ' ')
   .trim();
 const cleanQuote = stripTokenChars(quote || msg.preview || msg.subject || '').slice(0, 200);
 const cleanSubject = stripTokenChars(msg.subject || '');
 const slug =
  cleanSubject
   .toLowerCase()
   .replace(/[^a-z0-9åäö_-]+/gi, '-')
   .replace(/^-+|-+$/g, '')
   .slice(0, 48) ||
  cleanId ||
  'meddelande';
 const mustFreezePrivate = isPrivate && targetVis !== 'private';
 if (mustFreezePrivate) {
  const snap = cleanQuote || cleanSubject || 'Privat referens';
  return {
   ok: true,
   mode: 'frozen_snapshot',
   messageId: String(msg.id || ''),
   subject: String(msg.subject || ''),
   frozenQuote: snap,
   refToken: cleanId ? `[[ref:msg:${cleanId}|@msg.${slug}|snapshot=${snap}]]` : snap,
   ownerLocked: false,
   liveRefAllowed: false
  };
 }
 return {
  ok: true,
  mode: 'live_ref',
  messageId: String(msg.id || ''),
  stream: String(msg.stream || 'inbox'),
  visibility: msgVis,
  subject: String(msg.subject || ''),
  frozenQuote: cleanQuote,
  refToken: cleanId ? `[[ref:msg:${cleanId}|@msg.${slug}]]` : `@msg.${slug}`,
  liveRefAllowed: !isPrivate
 };
}
