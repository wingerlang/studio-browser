// Deterministisk trådning och idempotent fingeravtryckshantering för Concept | Messages (`T-1809`).
// Ren ESM utan Node-beroenden. Matchar ALDRIG trådar över olika säkerhetspartitioner.

const SUBJECT_PREFIX_RE = /^(?:re|sv|fwd|vb|aw)\s*:\s*/i;

/**
 * Normaliserar ämnesrader genom att strippa upprepade svar-/vidarebefordransprefix (`Re:`, `Sv:`, `Fwd:`, `Vb:`, `AW:`).
 * @param {unknown} subject
 */
export function normalizeThreadSubject(subject) {
 let cur = String(subject ?? '')
  .replace(/\s+/g, ' ')
  .trim();
 while (SUBJECT_PREFIX_RE.test(cur)) {
  cur = cur.replace(SUBJECT_PREFIX_RE, '').trim();
 }
 return cur.toLowerCase();
}

/**
 * Beräknar ett deterministiskt 64-bitars hex-fingeravtryck (dubbel FNV-1a) utan `node:crypto`.
 * @param {unknown} input
 */
export function computeMessageFingerprint(input) {
 const str = typeof input === 'string' ? input : JSON.stringify(input ?? '');
 let h1 = 0x811c9dc5;
 let h2 = 0x9e3779b9;
 for (let i = 0; i < str.length; i += 1) {
  const c = str.charCodeAt(i);
  h1 ^= c;
  h1 = Math.imul(h1, 0x01000193) >>> 0;
  h2 ^= (c + i) & 0xffff;
  h2 = Math.imul(h2, 0x85ebca6b) >>> 0;
 }
 return `${h1.toString(16).padStart(8, '0')}${h2.toString(16).padStart(8, '0')}`;
}

function samePartitionScope(a, b) {
 const partA = a?.visibilityPartition === 'private' || a?.visibility === 'private' ? 'private' : a?.visibilityPartition || 'office';
 const partB = b?.visibilityPartition === 'private' || b?.visibility === 'private' ? 'private' : b?.visibilityPartition || 'office';
 if (partA !== partB) return false;
 if (partA === 'private') {
  const ownerA = String(a?.ownerPrincipalId || '');
  const ownerB = String(b?.ownerPrincipalId || '');
  if (!ownerA || !ownerB || ownerA !== ownerB) return false;
 }
 return true;
}

/**
 * Löser upp `threadId` deterministiskt inom samma säkerhetspartition:
 * 1) explicit `threadId` (om den inte kolliderar med annan partition) eller `conversationId`,
 * 2) RFC 5322 `inReplyTo` / `references` mot `internetMessageId`,
 * 3) normaliserat ämne inom tidsfönstret (`30` dagar),
 * 4) ny tråd `thr_<msg.id>`.
 * @param {Record<string, any>} msg
 * @param {Iterable<Record<string, any>>} existingRecords
 * @param {{ windowMs?: number }} [opts]
 */
export function resolveThreadId(msg, existingRecords = [], {windowMs = 30 * 24 * 3600 * 1000} = {}) {
 const list = Array.isArray(existingRecords) ? existingRecords : [...existingRecords];
 if (typeof msg?.threadId === 'string' && msg.threadId.trim()) {
  const explicitTid = msg.threadId.trim();
  const conflict = list.some(cand => cand?.threadId === explicitTid && !samePartitionScope(msg, cand));
  if (!conflict) return explicitTid;
 }
 const convId = String(msg?.provenance?.conversationId || '').trim();
 if (convId) {
  for (const cand of list) {
   if (!samePartitionScope(msg, cand)) continue;
   if (String(cand?.provenance?.conversationId || '').trim() === convId && cand?.threadId) {
    return cand.threadId;
   }
  }
  const part = msg?.visibilityPartition === 'private' || msg?.visibility === 'private' ? 'private' : msg?.visibilityPartition || 'office';
  const owner = part === 'private' ? String(msg?.ownerPrincipalId || 'anon') : part;
  return `thr_conv_${computeMessageFingerprint(`${part}|${owner}|${convId}`)}`;
 }

 const replyRefs = new Set(
  [msg?.provenance?.inReplyTo, ...(Array.isArray(msg?.provenance?.references) ? msg.provenance.references : [])]
   .map(v => String(v || '').trim())
   .filter(Boolean)
 );
 if (replyRefs.size > 0) {
  for (const cand of list) {
   if (!samePartitionScope(msg, cand)) continue;
   const inetId = String(cand?.provenance?.internetMessageId || '').trim();
   if (inetId && replyRefs.has(inetId) && cand?.threadId) {
    return cand.threadId;
   }
  }
 }

 const normSubj = normalizeThreadSubject(msg?.subject);
 const atMs = Number(msg?.occurredAt) || Date.now();
 if (normSubj && normSubj.length >= 2) {
  for (const cand of list) {
   if (!samePartitionScope(msg, cand)) continue;
   if (normalizeThreadSubject(cand?.subject) !== normSubj) continue;
   const candMs = Number(cand?.occurredAt) || 0;
   if (Math.abs(atMs - candMs) <= windowMs && cand?.threadId) {
    return cand.threadId;
   }
  }
 }

 const idPart = String(msg?.id || computeMessageFingerprint(msg)).replace(/[^A-Za-z0-9_-]/g, '_');
 return `thr_${idPart}`;
}

/**
 * Grupperar redan säkerhetsfiltrerade `MessageRecord`-poster i deterministiska trådar.
 * @param {Array<Record<string, any>>} records
 * @param {{ actorId?: string, sortBy?: 'newest' | 'oldest' | 'unread' }} [opts]
 */
export function buildMessageThreads(records = [], {actorId = '', sortBy = 'newest'} = {}) {
 const byThread = new Map();
 const cleanActor = String(actorId || '').trim();

 for (const rec of Array.isArray(records) ? records : []) {
  if (!rec || typeof rec !== 'object') continue;
  const tid = rec.threadId || `thr_${rec.id}`;
  let bucket = byThread.get(tid);
  if (!bucket) {
   bucket = {
    threadId: tid,
    subject: rec.subject || '(Inget ämne)',
    preview: rec.preview || '',
    channel: rec.channel || 'mail',
    visibilityPartition: rec.visibilityPartition || 'office',
    ownerPrincipalId: rec.ownerPrincipalId ?? null,
    items: [],
    participantsMap: new Map(),
    conceptIds: new Set(),
    tags: new Set(),
    hasAttachments: false,
    unreadCount: 0
   };
   byThread.set(tid, bucket);
  }
  bucket.items.push(rec);
  if (rec.boundConceptId) bucket.conceptIds.add(rec.boundConceptId);
  for (const t of rec.tags || []) bucket.tags.add(t);
  if (Array.isArray(rec.attachments) && rec.attachments.length > 0) bucket.hasAttachments = true;

  for (const actor of [rec.from, ...(rec.to || [])]) {
   if (!actor || !actor.name) continue;
   const key = (actor.email || actor.principalId || actor.name).toLowerCase();
   if (!bucket.participantsMap.has(key)) bucket.participantsMap.set(key, actor);
  }

  const rs = cleanActor ? rec.readStateByActor?.[cleanActor] : null;
  if (
   rec.direction !== 'outbound' &&
   rec.status !== 'archived' &&
   rec.status !== 'hidden' &&
   !rs?.readAt &&
   !rs?.archivedAt &&
   !(rs?.snoozedUntil && Number(rs.snoozedUntil) > Date.now())
  ) {
   bucket.unreadCount += 1;
  }
 }

 const threads = [];
 for (const b of byThread.values()) {
  b.items.sort((a, z) => (Number(a.occurredAt) || 0) - (Number(z.occurredAt) || 0));
  const latest = b.items[b.items.length - 1];
  const first = b.items[0];
  threads.push({
   threadId: b.threadId,
   subject: first?.subject || b.subject,
   preview: latest?.preview || b.preview,
   channel: latest?.channel || b.channel,
   visibilityPartition: b.visibilityPartition,
   ownerPrincipalId: b.ownerPrincipalId,
   messageIds: b.items.map(i => i.id),
   latestMessageId: latest?.id || '',
   latestOccurredAt: Number(latest?.occurredAt) || 0,
   messageCount: b.items.length,
   unreadCount: b.unreadCount,
   hasAttachments: b.hasAttachments,
   participants: [...b.participantsMap.values()],
   boundConceptIds: [...b.conceptIds],
   tags: [...b.tags]
  });
 }

 if (sortBy === 'oldest') {
  threads.sort((a, b) => a.latestOccurredAt - b.latestOccurredAt);
 } else if (sortBy === 'unread') {
  threads.sort((a, b) => Number(b.unreadCount > 0) - Number(a.unreadCount > 0) || b.latestOccurredAt - a.latestOccurredAt);
 } else {
  threads.sort((a, b) => b.latestOccurredAt - a.latestOccurredAt);
 }
 return threads;
}
