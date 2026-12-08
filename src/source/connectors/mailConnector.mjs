// Enifierad Signal- & Graph Mail-connector för Concept | Source (`T-1796`):
// Microsoft Graph `/me/mailFolders/inbox/messages/delta`, webhook-validering, `.eml` & `.ics`-import,
// idempotensnyckel `(sourceKind, externalId || iCalUId || sha256)` samt `@removed` / `isCancelled`-tombstones.
// Ren webbläsarkompatibel ESM utan Node-beroenden (< 500 rader).

import {sanitizeMailHtml} from '../../messages/sanitizeHtml.mjs';
import {applySourceOp} from '../model.mjs';
import {decodeRfc2047, parseEmlMessage, parseIcsEvents, sha256Hex} from './mailParsers.mjs';

export {decodeRfc2047, parseEmlMessage, parseIcsEvents, sha256Hex};

const PARTITIONS = new Set(['private', 'office', 'shared']);
const clampStr = (s, max = 240) =>
 String(s ?? '')
  .replace(/\s+/g, ' ')
  .trim()
  .slice(0, max);

/** @param {number | string} [input] */
function toIso(input = Date.now()) {
 if (typeof input === 'string' && input.trim()) {
  const ms = Date.parse(input);
  if (Number.isFinite(ms)) return new Date(ms).toISOString();
 }
 const ms = Number.isFinite(Number(input)) ? Number(input) : Date.now();
 return new Date(ms).toISOString();
}

function mapEmailToPrincipal(rawEmail, entraPeople = []) {
 const email = String(rawEmail || '')
  .trim()
  .toLowerCase();
 if (!email) return '';
 const hit = entraPeople.find(p => String(p?.email || p?.mail || p?.fields?.email || '').toLowerCase() === email);
 if (hit?.id) return String(hit.id).includes(':') ? String(hit.id) : `u:${hit.id}`;
 return `email:${email}`;
}

function normalizeRecipientList(rawList) {
 if (!Array.isArray(rawList)) return [];
 return rawList
  .map(r => {
   if (typeof r === 'string') return {name: r, email: r.includes('@') ? r.toLowerCase() : undefined};
   const addr = r?.emailAddress || r;
   const email = String(addr?.address || addr?.email || '')
    .trim()
    .toLowerCase();
   const name = clampStr(addr?.name || email || 'Okänd', 120);
   return email || name ? {name, ...(email ? {email} : {})} : null;
  })
  .filter(Boolean);
}

/**
 * Bygger kanonisk idempotensnyckel `(sourceKind, externalId || iCalUId || sha256)`.
 * @param {{ sourceKind?: string, externalId?: string, iCalUId?: string, sha256?: string }} [input]
 */
export function buildSignalIdempotencyKey({sourceKind = 'mejl', externalId = '', iCalUId = '', sha256 = ''} = {}) {
 const normSource = String(sourceKind || 'mejl')
  .trim()
  .toLowerCase();
 const keyId = String(externalId || iCalUId || sha256 || '').trim();
 return {
  sourceKind: normSource || 'mejl',
  keyId,
  compositeKey: `${normSource || 'mejl'}:${keyId}`
 };
}

/**
 * Skapar en lokal minnescache för Graph Mail `/me/mailFolders/{folderId}/messages/delta`.
 * @param {{ ownerPrincipalId?: string, folderId?: string, defaultPartition?: 'private' | 'office' | 'shared', staleMs?: number }} [opts]
 */
export function createMailDeltaCache({ownerPrincipalId = '', folderId = 'inbox', defaultPartition = 'office', staleMs = 60_000} = {}) {
 const owner = String(ownerPrincipalId || '').trim();
 const part = PARTITIONS.has(defaultPartition) ? defaultPartition : 'office';
 return {
  ownerPrincipalId: owner,
  folderId: String(folderId || 'inbox').trim() || 'inbox',
  defaultPartition: part,
  staleMs: Math.max(1000, Number(staleMs) || 60_000),
  /** @type {Map<string, Record<string, unknown>>} */
  messagesById: new Map(),
  /** @type {Map<string, string>} */
  byIdempotencyKey: new Map(),
  /** @type {Set<string>} */
  tombstones: new Set(),
  deltaLink: null,
  lastSyncedAt: null
 };
}

/**
 * Normaliserar ett Microsoft Graph Mail delta-objekt (inkl. `@removed` / `isCancelled` tombstones).
 * @param {Record<string, unknown>} raw
 * @param {{ ownerPrincipalId?: string, defaultPartition?: 'private' | 'office' | 'shared', entraPeople?: Array<Record<string, unknown>>, now?: number }} [opts]
 */
export function normalizeGraphMailMessage(raw, {ownerPrincipalId = '', defaultPartition = 'office', entraPeople = [], now = Date.now()} = {}) {
 if (!raw || typeof raw !== 'object') return null;
 const sourceKind = String(raw.sourceKind || (raw.iCalUId && !raw.internetMessageId && !raw.from ? 'ics' : 'graph_mail')).toLowerCase();
 const externalId = String(raw.id || raw.externalId || raw.messageId || raw.internetMessageId || '').trim();
 const iCalUId = raw.iCalUId ? String(raw.iCalUId).trim() : '';

 if (raw['@removed'] || raw.removed === true || raw.isCancelled === true) {
  const key = buildSignalIdempotencyKey({sourceKind, externalId, iCalUId, sha256: String(raw.sha256 || '')});
  const removedMeta = raw['@removed'] && typeof raw['@removed'] === 'object' ? /** @type {{ reason?: string }} */ (raw['@removed']) : null;
  return {
   removed: true,
   isCancelled: Boolean(raw.isCancelled || removedMeta?.reason === 'deleted'),
   sourceKind: key.sourceKind,
   externalId: key.keyId,
   iCalUId: iCalUId || null,
   idempotencyKey: key.compositeKey
  };
 }

 const bodyObj = raw.body && typeof raw.body === 'object' ? /** @type {{ content?: string, contentType?: string }} */ (raw.body) : null;
 const bodyRaw = typeof raw.body === 'string' ? raw.body : String(bodyObj?.content || raw.text || raw.bodyPreview || '');
 const isHtml = bodyObj?.contentType === 'html' || /<[a-z][\s\S]*>/i.test(bodyRaw);
 const htmlInfo = isHtml ? sanitizeMailHtml(bodyRaw, {allowExternalImages: false}) : null;
 const bodyText = (htmlInfo ? htmlInfo.textFallback : bodyRaw).replace(/\r\n/g, '\n').trim();
 const subject = clampStr(raw.subject || raw.title || '(Inget ämne)', 200);
 const rawFrom =
  raw.from && typeof raw.from === 'object'
   ? /** @type {{ emailAddress?: { address?: string, name?: string, email?: string }, address?: string, email?: string, name?: string }} */ (raw.from)
   : null;
 const rawSender =
  raw.sender && typeof raw.sender === 'object' ? /** @type {{ emailAddress?: { address?: string, name?: string, email?: string } }} */ (raw.sender) : null;
 const fromAddr = rawFrom?.emailAddress || rawSender?.emailAddress || (typeof raw.from === 'string' ? {address: raw.from, name: raw.from} : rawFrom || {});
 const fromEmail = String(fromAddr?.address || fromAddr?.email || (typeof raw.sender === 'string' ? raw.sender : '') || '')
  .trim()
  .toLowerCase();
 const fromName = clampStr(fromAddr?.name || fromEmail || 'Okänd', 120);
 const fromPrincipal = mapEmailToPrincipal(fromEmail, entraPeople);
 const occurredMs = Date.parse(String(raw.receivedDateTime || raw.sentDateTime || raw.receivedAt || '')) || now;
 const sensitivity = String(raw.sensitivity || '').toLowerCase();
 const isPriv =
  raw.visibilityPartition === 'private' ||
  raw.visibility === 'private' ||
  sensitivity === 'private' ||
  sensitivity === 'confidential' ||
  sensitivity === 'personal';
 const rawPart = typeof raw.visibilityPartition === 'string' ? raw.visibilityPartition : '';
 const visibilityPartition = isPriv ? 'private' : PARTITIONS.has(rawPart) ? rawPart : defaultPartition;
 const sha256 = sha256Hex({
  sourceKind,
  externalId,
  iCalUId,
  subject,
  fromEmail,
  occurredAt: occurredMs,
  bodyText: bodyText.slice(0, 1000)
 });
 const key = buildSignalIdempotencyKey({sourceKind, externalId, iCalUId, sha256});
 const cats = Array.isArray(raw.categories) ? raw.categories.map(c => clampStr(c, 40).toLowerCase()).filter(Boolean) : [];
 const tags = [...new Set(['mejl', sourceKind === 'eml' ? 'eml' : 'graph_mail', ...cats, ...(Array.isArray(raw.tags) ? raw.tags : [])])];

 return {
  kind: 'mail',
  sourceKind: key.sourceKind,
  externalId: key.keyId,
  internetMessageId: String(raw.internetMessageId || '').trim(),
  conversationId: String(raw.conversationId || '').trim(),
  iCalUId,
  sha256,
  idempotencyKey: key.compositeKey,
  subject,
  preview: clampStr(raw.bodyPreview || bodyText, 240),
  bodyText: bodyText.slice(0, 8000),
  ...(htmlInfo?.html ? {sanitizedHtml: htmlInfo.html, blockedExternalImages: htmlInfo.blockedExternalImages} : {}),
  from: {name: fromName, ...(fromEmail ? {email: fromEmail} : {}), ...(fromPrincipal ? {principalId: fromPrincipal} : {})},
  to: normalizeRecipientList(raw.toRecipients || raw.to),
  cc: normalizeRecipientList(raw.ccRecipients || raw.cc),
  occurredAt: occurredMs,
  isRead: Boolean(raw.isRead),
  hasAttachments: Boolean(raw.hasAttachments || (Array.isArray(raw.attachments) && raw.attachments.length)),
  attachments: Array.isArray(raw.attachments) ? raw.attachments : [],
  sensitivity: sensitivity || (visibilityPartition === 'private' ? 'private' : 'normal'),
  ...(raw.status ? {status: String(raw.status)} : {}),
  visibilityPartition,
  visibility: visibilityPartition === 'private' ? 'private' : raw.visibility === 'public-approved' ? 'public-approved' : 'org',
  ownerPrincipalId: visibilityPartition === 'private' ? raw.ownerPrincipalId || ownerPrincipalId || null : raw.ownerPrincipalId || null,
  tags,
  removed: false
 };
}

/**
 * Applicerar ett Graph Mail delta-svar (upserts & `@removed` tombstones) på cachen.
 * @param {ReturnType<typeof createMailDeltaCache>} cache
 * @param {Record<string, unknown>} deltaPayload
 * @param {{ entraPeople?: Array<Record<string, unknown>>, now?: number }} [opts]
 */
export function applyMailDelta(cache, deltaPayload, {entraPeople = [], now = Date.now()} = {}) {
 if (!cache || !deltaPayload || typeof deltaPayload !== 'object') {
  return {upserted: 0, removed: 0, removedKeys: [], deltaLink: cache?.deltaLink ?? null, nextLink: null, totalCached: cache?.messagesById?.size ?? 0};
 }
 const items = Array.isArray(deltaPayload.value) ? deltaPayload.value : [];
 let upserted = 0;
 let removed = 0;
 const removedKeys = [];

 for (const raw of items) {
  const norm = normalizeGraphMailMessage(raw, {
   ownerPrincipalId: cache.ownerPrincipalId,
   defaultPartition: cache.defaultPartition,
   entraPeople,
   now
  });
  if (!norm) continue;
  if (norm.removed) {
   cache.tombstones.add(norm.idempotencyKey);
   if (norm.externalId) cache.tombstones.add(norm.externalId);
   const targetId = cache.byIdempotencyKey.get(norm.idempotencyKey) || norm.externalId;
   if (targetId && cache.messagesById.delete(targetId)) removed += 1;
   cache.byIdempotencyKey.delete(norm.idempotencyKey);
   removedKeys.push(norm.idempotencyKey);
   continue;
  }
  cache.tombstones.delete(norm.idempotencyKey);
  cache.messagesById.set(norm.externalId, norm);
  cache.byIdempotencyKey.set(norm.idempotencyKey, norm.externalId);
  upserted += 1;
 }

 const deltaLink = deltaPayload['@odata.deltaLink'] ?? deltaPayload.deltaLink ?? null;
 const nextLink = deltaPayload['@odata.nextLink'] ?? deltaPayload.nextLink ?? null;
 if (deltaLink) cache.deltaLink = String(deltaLink);
 cache.lastSyncedAt = toIso(now);

 return {
  upserted,
  removed,
  removedKeys,
  deltaLink: cache.deltaLink,
  nextLink: nextLink ? String(nextLink) : null,
  totalCached: cache.messagesById.size
 };
}

/**
 * Kör inkrementell `/me/mailFolders/{folderId}/messages/delta`-synk via injicerad `fetcher`.
 * @param {ReturnType<typeof createMailDeltaCache>} cache
 * @param {{ fetcher?: (url: string, init?: RequestInit) => Promise<unknown>, accessToken?: string, folderId?: string, maxPages?: number, entraPeople?: Array<Record<string, unknown>>, now?: number }} [opts]
 */
export async function syncOutlookMailDelta(
 cache,
 {fetcher = undefined, accessToken = '', folderId = cache?.folderId || 'inbox', maxPages = 20, entraPeople = [], now = Date.now()} = {}
) {
 if (typeof fetcher !== 'function') throw new Error('syncOutlookMailDelta kräver en `fetcher`-funktion.');
 let nextUrl = cache.deltaLink || `https://graph.microsoft.com/v1.0/me/mailFolders/${encodeURIComponent(folderId)}/messages/delta`;
 let pages = 0;
 let upserted = 0;
 let removed = 0;
 const removedKeys = [];

 while (nextUrl && pages < maxPages) {
  pages += 1;
  const headers = accessToken ? {Authorization: `Bearer ${accessToken}`} : {};
  const res = /** @type {{ ok?: boolean, status?: number, json?: () => Promise<Record<string, unknown>> } | Record<string, unknown>} */ (
   await fetcher(nextUrl, {headers})
  );
  const payload =
   res && typeof res === 'object' && 'json' in res && typeof res.json === 'function' ? await res.json() : /** @type {Record<string, unknown>} */ (res);
  if (res && typeof res === 'object' && 'ok' in res && typeof res.ok === 'boolean' && !res.ok) {
   throw new Error(`Graph Mail delta-synk misslyckades (HTTP ${'status' in res ? res.status : 500}).`);
  }
  const applied = applyMailDelta(cache, payload, {entraPeople, now});
  upserted += applied.upserted;
  removed += applied.removed;
  removedKeys.push(...applied.removedKeys);
  nextUrl = applied.nextLink;
 }

 return {
  pages,
  upserted,
  removed,
  removedKeys,
  deltaLink: cache.deltaLink,
  totalCached: cache.messagesById.size,
  lastSyncedAt: cache.lastSyncedAt
 };
}

/**
 * Hanterar Microsoft Graph Mail Webhook handshake (`?validationToken=...`) & `changeNotifications`.
 * @param {{ query?: Record<string, unknown>, body?: Record<string, unknown> | null, expectedClientState?: string }} [opts]
 */
export function handleMailWebhookNotification({query = {}, body = null, expectedClientState = ''} = {}) {
 if (query && query.validationToken !== undefined && query.validationToken !== null) {
  return {handshake: true, status: 200, text: String(query.validationToken), valid: true, matchedNotifications: [], shouldTriggerDeltaSync: false};
 }
 const notifications = Array.isArray(body?.value) ? body.value : [];
 const matched = [];
 let valid = notifications.length > 0;
 for (const n of notifications) {
  if (!n || typeof n !== 'object' || (expectedClientState && n.clientState !== expectedClientState)) {
   valid = false;
   continue;
  }
  matched.push({subscriptionId: String(n.subscriptionId || ''), changeType: String(n.changeType || 'created'), resource: String(n.resource || '')});
 }
 return {handshake: false, status: valid ? 202 : 401, valid, matchedNotifications: matched, shouldTriggerDeltaSync: valid && matched.length > 0};
}

/** Konverterar ett normaliserat mejl till enhetligt `SourceObject`. */
export function mailItemToSourceObject(normMail, {sourceId = '', connectorId = '', ownerPrincipalId = '', now = Date.now()} = {}) {
 const srcKind = connectorId || normMail.sourceKind || 'graph_mail';
 const key = buildSignalIdempotencyKey({sourceKind: srcKind, externalId: normMail.externalId, iCalUId: normMail.iCalUId, sha256: normMail.sha256});
 const isPrivate = normMail.visibilityPartition === 'private' || normMail.visibility === 'private';
 const effOwner = isPrivate ? normMail.ownerPrincipalId || ownerPrincipalId || null : normMail.ownerPrincipalId || null;
 return {
  kind: 'mail',
  title: normMail.subject || '(Inget ämne)',
  summary: normMail.preview || '',
  body: normMail.bodyText || '',
  category: normMail.category || '',
  tags: Array.isArray(normMail.tags) ? normMail.tags : ['mejl'],
  status: normMail.status || 'inbox',
  visibility: isPrivate ? 'private' : normMail.visibility || 'org',
  visibilityPartition: isPrivate ? 'private' : normMail.visibilityPartition || 'office',
  ownerPrincipalId: effOwner,
  occurredAt: normMail.occurredAt || now,
  participants: [normMail.from?.principalId || normMail.from?.email, ...(normMail.to || []).map(a => a.principalId || a.email)].filter(Boolean),
  fields: {
   sender: normMail.from?.email || normMail.from?.name || '',
   senderName: normMail.from?.name || '',
   subject: normMail.subject || '',
   direction: normMail.direction || 'inbound',
   isRead: Boolean(normMail.isRead),
   sensitivity: normMail.sensitivity || 'normal',
   ...(normMail.internetMessageId ? {internetMessageId: normMail.internetMessageId} : {}),
   ...(normMail.conversationId ? {conversationId: normMail.conversationId} : {}),
   ...(normMail.sanitizedHtml ? {sanitizedHtml: normMail.sanitizedHtml, blockedExternalImages: normMail.blockedExternalImages || 0} : {}),
   sha256: normMail.sha256,
   idempotencyKey: key.compositeKey
  },
  media: Array.isArray(normMail.attachments) ? normMail.attachments : [],
  sourceRef: {sourceId, connectorId: key.sourceKind, externalId: key.keyId, fingerprint: normMail.sha256, syncedAt: now}
 };
}

/** Konverterar en normaliserad `.ics`-händelse till `SourceObject` (`kind: 'event'`). */
export function icsEventToSourceObject(normEvent, {sourceId = '', connectorId = 'ics', ownerPrincipalId = '', now = Date.now()} = {}) {
 const key = buildSignalIdempotencyKey({sourceKind: connectorId, externalId: normEvent.externalId, iCalUId: normEvent.iCalUId, sha256: normEvent.sha256});
 const isPrivate = normEvent.visibilityPartition === 'private' || normEvent.isPrivateInCalendar;
 const effOwner = isPrivate ? normEvent.ownerPrincipalId || ownerPrincipalId || null : normEvent.ownerPrincipalId || null;
 return {
  kind: 'event',
  title: normEvent.subject || 'Kalenderhändelse',
  summary: [normEvent.startsAt?.slice(0, 16).replace('T', ' '), normEvent.location].filter(Boolean).join(' · '),
  body: normEvent.description || '',
  category: normEvent.category || '',
  tags: Array.isArray(normEvent.tags) ? normEvent.tags : ['kalender', 'ics'],
  status: 'inbox',
  visibility: isPrivate ? 'private' : 'org',
  visibilityPartition: isPrivate ? 'private' : normEvent.visibilityPartition || 'office',
  ownerPrincipalId: effOwner,
  occurredAt: normEvent.occurredAt || now,
  participants: [normEvent.organizer, ...(normEvent.attendees || []).map(a => a.email)].filter(Boolean),
  fields: {
   date: normEvent.startsAt ? normEvent.startsAt.slice(0, 10) : '',
   startsAt: normEvent.startsAt,
   endsAt: normEvent.endsAt,
   location: normEvent.location || '',
   organizer: normEvent.organizer || '',
   iCalUId: normEvent.iCalUId,
   isPrivateInCalendar: Boolean(normEvent.isPrivateInCalendar),
   sha256: normEvent.sha256,
   idempotencyKey: key.compositeKey
  },
  sourceRef: {sourceId, connectorId: key.sourceKind, externalId: key.keyId, fingerprint: normEvent.sha256, syncedAt: now}
 };
}

function findMatchingSourceObj(objects, key, item, effOwner = '') {
 const isRemoval = Boolean(item?.removed || item?.isCancelled);
 const isPrivIn = item?.visibilityPartition === 'private' || item?.visibility === 'private' || Boolean(item?.isPrivateInCalendar);
 const inOwner = String(item?.ownerPrincipalId || effOwner || '').trim();
 for (const obj of Object.values(objects || {})) {
  const isPrivObj = obj?.visibilityPartition === 'private' || obj?.visibility === 'private';
  if (!isRemoval && isPrivObj !== isPrivIn) continue;
  if (isPrivObj && obj?.ownerPrincipalId && obj.ownerPrincipalId !== inOwner) continue;
  const ref = obj?.sourceRef;
  if (obj?.fields?.idempotencyKey && obj.fields.idempotencyKey === key.compositeKey) return obj;
  if (ref && ref.connectorId === key.sourceKind && ref.externalId === key.keyId) return obj;
  if (item.iCalUId && (obj?.fields?.iCalUId === item.iCalUId || ref?.externalId === item.iCalUId)) return obj;
  if (item.sha256 && ref?.fingerprint === item.sha256 && ref?.connectorId === key.sourceKind) return obj;
 }
 return null;
}

/**
 * Bygger idempotenta `source.upsertBatch` + `source.delete` (tombstone) operationer från mejl/händelser.
 * @param {Array<Record<string, unknown>>} items
 * @param {{ currentState?: Record<string, unknown> | null, sourceId?: string, connectorId?: string, ownerPrincipalId?: string, now?: number }} [opts]
 */
export function buildMailSourceOps(items, {currentState = null, sourceId = '', connectorId = '', ownerPrincipalId = '', now = Date.now()} = {}) {
 const objectsMap = currentState?.objects || {};
 const deduped = new Map();
 const deleteIds = [];
 const tombstones = [];

 for (const item of Array.isArray(items) ? items : []) {
  if (!item || typeof item !== 'object') continue;
  const effConn = String(connectorId || item.sourceKind || (item.kind === 'event' ? 'ics' : 'graph_mail'));
  const key = buildSignalIdempotencyKey({
   sourceKind: effConn,
   externalId: String(item.externalId || ''),
   iCalUId: String(item.iCalUId || ''),
   sha256: String(item.sha256 || '')
  });
  const existing = findMatchingSourceObj(objectsMap, key, item, ownerPrincipalId);

  if (item.removed || item.isCancelled) {
   deduped.delete(key.compositeKey);
   tombstones.push(key.compositeKey);
   if (existing && !deleteIds.includes(existing.id)) deleteIds.push(existing.id);
   continue;
  }

  const srcObj =
   item.kind === 'event'
    ? icsEventToSourceObject(/** @type {Parameters<typeof icsEventToSourceObject>[0]} */ (item), {sourceId, connectorId: effConn, ownerPrincipalId, now})
    : mailItemToSourceObject(/** @type {Parameters<typeof mailItemToSourceObject>[0]} */ (item), {sourceId, connectorId: effConn, ownerPrincipalId, now});
  if (existing) srcObj.id = existing.id;
  deduped.set(key.compositeKey, srcObj);
 }

 const upserts = [...deduped.values()];
 const ops = [];
 if (deleteIds.length) ops.push({type: 'source.delete', ids: deleteIds});
 if (upserts.length) ops.push({type: 'source.upsertBatch', objects: upserts});
 return {ops, upserts, deleteIds, tombstones};
}

/** Parsar `.eml` och producerar idempotenta Source-operationer (inkl. ev. inbäddad `.ics`). */
export function importEmlToSourceOps(rawEml, opts = {}) {
 const mail = parseEmlMessage(rawEml, opts);
 const items = [mail, ...(opts.includeEmbeddedIcs !== false ? mail.icsEvents || [] : [])];
 return {mail, ...buildMailSourceOps(items, opts)};
}

/** Parsar `.ics` och producerar idempotenta Source-operationer (inkl. `isCancelled` tombstones). */
export function importIcsToSourceOps(rawIcs, opts = {}) {
 const events = parseIcsEvents(rawIcs, opts);
 return {events, ...buildMailSourceOps(events, opts)};
}

/** Synkar Graph Mail delta-payload direkt mot ett `Source`-dokument via `applySourceOp`. */
export function applyMailDeltaToSourceState(sourceDoc, deltaPayload, actor, opts = {}) {
 const rawList = Array.isArray(deltaPayload?.value) ? deltaPayload.value : Array.isArray(deltaPayload) ? deltaPayload : [];
 const normalized = rawList.map(r => normalizeGraphMailMessage(r, opts)).filter(Boolean);
 const built = buildMailSourceOps(normalized, {...opts, currentState: sourceDoc});
 let state = sourceDoc;
 for (const op of built.ops) {
  const res = applySourceOp(state, op, actor, opts.now || Date.now());
  if (!res.ok) return res;
  state = res.state;
 }
 return {ok: true, state, ...built};
}
