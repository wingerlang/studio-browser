// Kanonisk normalisering, konvertering (SourceObject <-> MessageRecord) och Zero-Leak-projektion
// för Concept | Messages (`T-1809`). Ren ESM utan Node-beroenden.

import {isGuestSourceActor, makeSourceObject, SOURCE_STATUSES, SOURCE_VISIBILITIES, SOURCE_VISIBILITY_PARTITIONS} from '../source/model.mjs';
import {sanitizeMailHtml} from './sanitizeHtml.mjs';
import {computeMessageFingerprint} from './threading.mjs';

export const MESSAGE_CHANNELS = Object.freeze(['mail', 'chat', 'broadcast', 'mention', 'comment']);
export const MESSAGE_DIRECTIONS = Object.freeze(['inbound', 'outbound', 'internal']);
export const MESSAGE_PARTITIONS = Object.freeze([...SOURCE_VISIBILITY_PARTITIONS]);

export const clampStr = (s, max = 240) =>
 String(s ?? '')
  .replace(/\s+/g, ' ')
  .trim()
  .slice(0, max);

export const clampBody = (s, max = 8000) =>
 String(s ?? '')
  .replace(/\r\n/g, '\n')
  .trim()
  .slice(0, max);

const RESERVED_MESSAGE_KEYS = new Set([
 '__proto__',
 'constructor',
 'prototype',
 'toString',
 'valueOf',
 'hasOwnProperty',
 'isPrototypeOf',
 'propertyIsEnumerable',
 'toLocaleString'
]);

export const isMessageId = id => typeof id === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(id) && !RESERVED_MESSAGE_KEYS.has(id);

export const isConceptBindId = id => typeof id === 'string' && /^[A-Za-z0-9_.:-]{1,120}$/.test(id) && !RESERVED_MESSAGE_KEYS.has(id);

export function actorIdentityId(actor) {
 return String(actor?.principalId || actor?.id || '').trim();
}

function normalizeActor(raw, role = 'from') {
 if (typeof raw === 'string') {
  const txt = clampStr(raw, 160);
  const emailMatch = txt.match(/<([^<>\s]+@[^<>\s]+)>/);
  const email = emailMatch ? emailMatch[1].toLowerCase() : txt.includes('@') && !txt.includes(' ') ? txt.toLowerCase() : undefined;
  const name = emailMatch ? clampStr(txt.slice(0, txt.indexOf('<')), 100) || email || 'Okänd' : txt || 'Okänd';
  return {name, ...(email ? {email} : {}), role};
 }
 if (!raw || typeof raw !== 'object') return {name: 'Okänd', role};
 const email = typeof raw.email === 'string' && raw.email.trim() ? clampStr(raw.email, 160).toLowerCase() : undefined;
 const principalId = typeof raw.principalId === 'string' && raw.principalId.trim() ? clampStr(raw.principalId, 120) : undefined;
 const name = clampStr(raw.name || email || principalId || 'Okänd', 120);
 return {...(principalId ? {principalId} : {}), name, ...(email ? {email} : {}), role: raw.role || role};
}

function normalizeActorList(raw, role) {
 if (!raw) return [];
 const arr = Array.isArray(raw) ? raw : [raw];
 return arr.slice(0, 25).map(a => normalizeActor(a, role));
}

function normalizeAttachments(raw) {
 if (!Array.isArray(raw)) return [];
 return raw
  .slice(0, 16)
  .map(a => {
   if (!a || typeof a !== 'object') return null;
   const filename = clampStr(a.filename || a.name || 'bilaga', 140);
   const mime = clampStr(a.mime || a.contentType || 'application/octet-stream', 100);
   const blobId = isMessageId(a.blobId) ? a.blobId : undefined;
   const url = typeof a.url === 'string' ? clampStr(a.url, 500) : blobId ? `/api/blobs/${blobId}` : undefined;
   const sizeBytes = Number.isFinite(Number(a.sizeBytes ?? a.size)) ? Math.max(0, Math.round(Number(a.sizeBytes ?? a.size))) : undefined;
   const cid = typeof a.cid === 'string' && a.cid.trim() ? clampStr(a.cid, 120) : undefined;
   return {...(blobId ? {blobId} : {}), filename, mime, ...(sizeBytes !== undefined ? {sizeBytes} : {}), ...(url ? {url} : {}), ...(cid ? {cid} : {})};
  })
  .filter(Boolean);
}

/** Skapar ett normaliserat `MessageRecord` (deterministisk form utan osäker HTML). */
export function makeMessageRecord(raw = {}, fallbackId = `msg_${Date.now().toString(36)}`, now = Date.now()) {
 const channel = MESSAGE_CHANNELS.includes(raw.channel) ? raw.channel : MESSAGE_CHANNELS.includes(raw.kind) ? raw.kind : 'mail';
 const direction = MESSAGE_DIRECTIONS.includes(raw.direction) ? raw.direction : 'inbound';
 const visibility = SOURCE_VISIBILITIES.includes(raw.visibility) ? raw.visibility : 'org';
 const defaultPartition = visibility === 'private' ? 'private' : 'office';
 const visibilityPartition = MESSAGE_PARTITIONS.includes(raw.visibilityPartition) ? raw.visibilityPartition : defaultPartition;
 const ownerPrincipalId =
  typeof raw.ownerPrincipalId === 'string' && raw.ownerPrincipalId.trim()
   ? clampStr(raw.ownerPrincipalId, 120)
   : visibilityPartition === 'private' && raw.actorId
     ? clampStr(raw.actorId, 120)
     : null;
 const id = isMessageId(raw.id) ? raw.id : fallbackId;
 const subject = clampStr(raw.subject ?? raw.title, 200) || '(Inget ämne)';
 const htmlInput = raw.sanitizedHtml ?? raw.bodyHtml ?? raw.html ?? '';
 const htmlInfo = htmlInput ? sanitizeMailHtml(htmlInput, {allowExternalImages: false}) : null;
 const bodyText = clampBody(raw.bodyText ?? raw.body ?? raw.text ?? htmlInfo?.textFallback ?? '', 8000);
 const preview = clampStr(raw.preview ?? raw.summary ?? bodyText, 240);
 const occurredAtNum = Number(raw.occurredAt ?? raw.sentAt ?? raw.receivedAt ?? raw.createdAt);
 const occurredAt = Number.isFinite(occurredAtNum) && occurredAtNum > 0 ? occurredAtNum : now;
 const from = normalizeActor(raw.from ?? raw.sender ?? raw.createdBy, 'from');
 const to = normalizeActorList(raw.to ?? raw.recipients, 'to');
 const cc = normalizeActorList(raw.cc, 'cc');
 const provRaw = raw.provenance && typeof raw.provenance === 'object' ? raw.provenance : {};
 const sourceRefRaw = raw.sourceRef && typeof raw.sourceRef === 'object' ? raw.sourceRef : {};
 const externalId = clampStr(provRaw.externalId || sourceRefRaw.externalId || id, 180);
 const provider = clampStr(provRaw.provider || sourceRefRaw.connectorId || 'manual', 40);
 const fingerprintSha256 = clampStr(
  provRaw.fingerprintSha256 ||
   sourceRefRaw.fingerprint ||
   computeMessageFingerprint({provider, externalId, subject, from: from.email || from.name, occurredAt, bodyText}),
  128
 );
 const status = SOURCE_STATUSES.includes(raw.status) ? raw.status : 'inbox';
 const boundConceptId = isMessageId(raw.boundConceptId) ? raw.boundConceptId : null;
 const attachments = normalizeAttachments(raw.attachments || raw.media);
 const tags = Array.isArray(raw.tags) ? [...new Set(raw.tags.map(t => clampStr(t, 40).toLowerCase()).filter(Boolean))].slice(0, 24) : [];

 return {
  id,
  sourceObjectId: isMessageId(raw.sourceObjectId) ? raw.sourceObjectId : id,
  channel,
  direction,
  visibilityPartition,
  ownerPrincipalId,
  threadId: isMessageId(raw.threadId) ? raw.threadId : '',
  subject,
  preview,
  bodyText,
  ...(htmlInfo?.html
   ? {
      sanitizedHtml: htmlInfo.html,
      blockedExternalImages: Math.max(Number(raw.blockedExternalImages) || 0, htmlInfo.blockedExternalImages)
     }
   : {}),
  from,
  to,
  ...(cc.length ? {cc} : {}),
  occurredAt,
  boundConceptId,
  sourceRoomUuid: typeof raw.sourceRoomUuid === 'string' && raw.sourceRoomUuid.trim() ? clampStr(raw.sourceRoomUuid, 100) : null,
  sourceAnchor: typeof raw.sourceAnchor === 'string' && raw.sourceAnchor.trim() ? clampStr(raw.sourceAnchor, 160) : null,
  status,
  visibility,
  tags,
  attachments,
  readStateByActor: raw.readStateByActor && typeof raw.readStateByActor === 'object' ? structuredClone(raw.readStateByActor) : {},
  provenance: {
   provider,
   externalId,
   ...(provRaw.internetMessageId ? {internetMessageId: clampStr(provRaw.internetMessageId, 200)} : {}),
   ...(provRaw.conversationId ? {conversationId: clampStr(provRaw.conversationId, 160)} : {}),
   ...(provRaw.inReplyTo ? {inReplyTo: clampStr(provRaw.inReplyTo, 200)} : {}),
   ...(Array.isArray(provRaw.references)
    ? {
       references: provRaw.references
        .slice(0, 20)
        .map(r => clampStr(r, 200))
        .filter(Boolean)
      }
    : {}),
   fingerprintSha256
  },
  createdAt: Number(raw.createdAt) || now,
  updatedAt: Number(raw.updatedAt) || now
 };
}

/** Konverterar ett `MessageRecord` till ett bakåtkompatibelt `SourceObject` (enifierad lagring). */
export function messageRecordToSourceObject(msg) {
 const m = makeMessageRecord(msg, msg?.id);
 return makeSourceObject(
  {
   id: m.sourceObjectId || m.id,
   kind: m.channel,
   title: m.subject,
   summary: m.preview,
   body: m.bodyText,
   category: m.channel === 'broadcast' ? 'Utskick' : m.channel === 'chat' ? 'Chatt' : 'Mejl',
   tags: m.tags,
   status: m.status,
   visibility: m.visibility,
   visibilityPartition: m.visibilityPartition,
   ownerPrincipalId: m.ownerPrincipalId,
   occurredAt: m.occurredAt,
   boundConceptId: m.boundConceptId,
   media: m.attachments,
   fields: {
    sender: m.from.email || m.from.name,
    senderName: m.from.name,
    direction: m.direction,
    threadId: m.threadId,
    ...(m.sourceRoomUuid ? {sourceRoomUuid: m.sourceRoomUuid} : {}),
    ...(m.sourceAnchor ? {sourceAnchor: m.sourceAnchor} : {}),
    ...(m.sanitizedHtml ? {sanitizedHtml: m.sanitizedHtml, blockedExternalImages: m.blockedExternalImages || 0} : {})
   },
   sourceRef: {
    sourceId: 'messages',
    connectorId: m.provenance.provider,
    externalId: m.provenance.externalId,
    fingerprint: m.provenance.fingerprintSha256,
    syncedAt: m.updatedAt || Date.now()
   },
   createdAt: m.createdAt,
   updatedAt: m.updatedAt,
   createdBy: m.from.principalId || m.from.name
  },
  m.id,
  m.createdAt
 );
}

/** Projicerar ett lagrat objekt (`SourceObject` eller `MessageRecord`) till kanoniskt `MessageRecord`. */
export function sourceObjectToMessageRecord(obj, readStateByActor = {}) {
 if (!obj || typeof obj !== 'object') return null;
 const id = String(obj.id || '');
 const fields = obj.fields && typeof obj.fields === 'object' ? obj.fields : {};
 const rsForMsg = {};
 for (const [actorId, actorMap] of Object.entries(readStateByActor || {})) {
  if (actorMap && typeof actorMap === 'object' && actorMap[id]) {
   rsForMsg[actorId] = actorMap[id];
  }
 }
 if (obj.channel && obj.from && obj.provenance) {
  const cleanHtml = obj.sanitizedHtml ? sanitizeMailHtml(obj.sanitizedHtml, {allowExternalImages: false}) : {html: '', blockedExternalImages: 0};
  return {
   ...obj,
   sanitizedHtml: cleanHtml.html,
   blockedExternalImages: Math.max(Number(obj.blockedExternalImages) || 0, cleanHtml.blockedExternalImages),
   readStateByActor: {...(obj.readStateByActor || {}), ...rsForMsg}
  };
 }
 return makeMessageRecord(
  {
   id,
   sourceObjectId: id,
   channel: MESSAGE_CHANNELS.includes(obj.kind) ? obj.kind : 'mail',
   direction: fields.direction || 'inbound',
   visibilityPartition: obj.visibilityPartition || (obj.visibility === 'private' ? 'private' : 'office'),
   ownerPrincipalId: obj.ownerPrincipalId ?? null,
   threadId: fields.threadId || obj.threadId || '',
   subject: obj.title,
   preview: obj.summary,
   bodyText: obj.body,
   sanitizedHtml: obj.sanitizedHtml ?? fields.sanitizedHtml,
   from: obj.from || {
    name: fields.senderName || fields.sender || obj.createdBy || 'Okänd',
    ...(typeof fields.sender === 'string' && fields.sender.includes('@') ? {email: fields.sender} : {})
   },
   to: obj.to || [],
   occurredAt: obj.occurredAt || obj.createdAt,
   boundConceptId: obj.boundConceptId ?? null,
   sourceRoomUuid: fields.sourceRoomUuid ?? obj.sourceRoomUuid ?? null,
   sourceAnchor: fields.sourceAnchor ?? obj.sourceAnchor ?? null,
   status: obj.status,
   visibility: obj.visibility,
   tags: obj.tags,
   attachments: obj.attachments || obj.media,
   readStateByActor: rsForMsg,
   provenance: obj.provenance || {
    provider: obj.sourceRef?.connectorId || 'manual',
    externalId: obj.sourceRef?.externalId || id,
    fingerprintSha256: obj.sourceRef?.fingerprint || computeMessageFingerprint(id)
   },
   createdAt: obj.createdAt,
   updatedAt: obj.updatedAt
  },
  id,
  obj.createdAt
 );
}

/** Kontrollerar om `actor` får läsa `rec` (strikt Zero-Leak inkl. `audienceView`). */
export function canSeeMessageRecord(rec, actor, {audienceView = false} = {}) {
 const isPrivate = rec.visibilityPartition === 'private' || rec.visibility === 'private';
 if (isGuestSourceActor(actor)) {
  return rec.status === 'approved' && rec.visibility === 'public-approved' && !isPrivate;
 }
 if (audienceView && isPrivate) return false;
 const actorId = actorIdentityId(actor);
 if (isPrivate) {
  if (!actorId || !rec.ownerPrincipalId || rec.ownerPrincipalId !== actorId) return false;
 }
 return true;
}

/**
 * Strikt Zero-Leak-projektion av `MessagesDocState`:
 * - `private` filtreras bort för andra aktörer, gäster och i `audienceView: true`.
 * - `readStateByActor` lämnar bara ut aktörens egen nyckel filtrerad till synliga meddelanden.
 * - `counts` räknas EFTER filtrering (0 count-leak).
 * @param {Record<string, any>} state
 * @param {Record<string, any> | null} [actor]
 * @param {{ audienceView?: boolean }} [opts]
 * @returns {Record<string, any>}
 */
export function projectMessagesState(state, actor = null, {audienceView = false} = {}) {
 const objects = {};
 const byChannel = {mail: 0, chat: 0, broadcast: 0, mention: 0, comment: 0};
 const actorId = actorIdentityId(actor);
 const isGuest = isGuestSourceActor(actor);
 const actorReadMap = !isGuest && actorId && state?.readStateByActor?.[actorId] ? state.readStateByActor[actorId] : {};
 const projectedActorReadMap = {};
 let total = 0;
 let unread = 0;

 for (const [id, rawObj] of Object.entries(state?.objects || {})) {
  const rec = sourceObjectToMessageRecord(rawObj, state?.readStateByActor);
  if (!rec || !canSeeMessageRecord(rec, actor, {audienceView})) continue;
  const rs = actorReadMap[id];
  const scopedReadMap = rs ? {[actorId]: rs} : {};
  objects[id] = {...rec, readStateByActor: scopedReadMap};
  if (rs) projectedActorReadMap[id] = rs;
  total += 1;
  byChannel[rec.channel] = (byChannel[rec.channel] || 0) + 1;
  if (
   rec.direction !== 'outbound' &&
   !rs?.readAt &&
   !rs?.archivedAt &&
   rec.status !== 'archived' &&
   !(rs?.snoozedUntil && Number(rs.snoozedUntil) > Date.now())
  ) {
   unread += 1;
  }
 }

 const drafts = {};
 if (!isGuest && !audienceView && actorId) {
  for (const [did, draft] of Object.entries(state?.broadcastDrafts || {})) {
   if (!draft || (draft.createdBy && draft.createdBy !== actorId && actor?.role !== 'admin')) continue;
   drafts[did] = draft;
  }
 }

 return {
  ...state,
  objects,
  readStateByActor: actorId && !isGuest ? {[actorId]: projectedActorReadMap} : {},
  broadcastDrafts: drafts,
  counts: {total, unread, byChannel}
 };
}
