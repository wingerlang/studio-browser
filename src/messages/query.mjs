// Deterministisk, ReDoS-säker DSL-parser & Zero-Leak-sökmotor för Concept | Messages (`T-1810`).
// Kompatibel med Concept-DSL-fasetter (`kanal:`, `tråd:`, `oläst:`, `avsändare:`, `bilaga:`, `@privat`, `#Tagg`).
// Ren ESM utan Node-beroenden.

import {actorIdentityId, projectMessagesState} from './record.mjs';
import {buildMessageThreads} from './threading.mjs';

const CHANNEL_ALIASES = Object.freeze({
 mejl: 'mail',
 mail: 'mail',
 email: 'mail',
 epost: 'mail',
 chatt: 'chat',
 chat: 'chat',
 utskick: 'broadcast',
 broadcast: 'broadcast',
 notis: 'mention',
 mention: 'mention',
 kommentar: 'comment',
 comment: 'comment'
});

const STATUS_ALIASES = Object.freeze({
 inkorg: 'inbox',
 inbox: 'inbox',
 godkänd: 'approved',
 godkand: 'approved',
 approved: 'approved',
 arkiverad: 'archived',
 archived: 'archived',
 dold: 'hidden',
 hidden: 'hidden'
});

const SCOPE_ALIASES = Object.freeze({
 privat: 'private',
 private: 'private',
 kontoret: 'office',
 office: 'office',
 org: 'office',
 delat: 'shared',
 shared: 'shared'
});

const BOOL_TRUE = new Set(['ja', 'yes', 'true', '1', 'på']);
const BOOL_FALSE = new Set(['nej', 'no', 'false', '0', 'av']);

/** Tokeniserar söksträng tecken-för-tecken med citatstöd (`#"Tech Lunch"`, `"exakt fras"`). */
export function tokenizeMessageQuery(raw) {
 const src = String(raw ?? '').trim();
 const tokens = [];
 let i = 0;
 while (i < src.length) {
  while (i < src.length && /\s/.test(src[i])) i += 1;
  if (i >= src.length) break;
  let cur = '';
  let quote = '';
  let quoted = false;
  while (i < src.length) {
   const ch = src[i];
   if (quote) {
    if (ch === quote) {
     quote = '';
     i += 1;
     continue;
    }
    cur += ch;
    i += 1;
    continue;
   }
   if (ch === '"' || ch === "'") {
    quote = ch;
    quoted = true;
    i += 1;
    continue;
   }
   if (/\s/.test(ch)) break;
   cur += ch;
   i += 1;
  }
  if (cur) tokens.push({text: cur, quoted});
 }
 return tokens;
}

function parseBoolToken(val) {
 const low = String(val || '')
  .trim()
  .toLowerCase();
 if (BOOL_TRUE.has(low)) return true;
 if (BOOL_FALSE.has(low)) return false;
 return null;
}

function pushChip(chips, key, label, raw) {
 chips.push({key, label, raw});
}

function splitGroupOr(tokens) {
 const groups = [[]];
 for (const tok of tokens) {
  const low = tok.text.toLowerCase();
  if (!tok.quoted && (low === 'eller' || low === 'or')) {
   if (groups[groups.length - 1].length > 0) groups.push([]);
   continue;
  }
  groups[groups.length - 1].push(tok.text);
 }
 return groups.filter(g => g.length > 0);
}

function emptyGroupFilter() {
 return {
  channels: [],
  notChannels: [],
  unread: null,
  threadIds: [],
  notThreadIds: [],
  senders: [],
  notSenders: [],
  hasAttachment: null,
  scopes: [],
  notScopes: [],
  statuses: [],
  notStatuses: [],
  tags: [],
  notTags: [],
  conceptIds: [],
  notConceptIds: [],
  mineOnly: null,
  terms: [],
  notTerms: []
 };
}

function applyTokenToFilter(filter, chips, rawTok) {
 const negated = rawTok.startsWith('-') && rawTok.length > 1;
 const tok = negated ? rawTok.slice(1) : rawTok;
 const low = tok.toLowerCase();

 if (tok.startsWith('#') && tok.length > 1) {
  const tag = tok.slice(1).toLowerCase();
  (negated ? filter.notTags : filter.tags).push(tag);
  if (!negated) pushChip(chips, 'tag', `#${tok.slice(1)}`, rawTok);
  return;
 }

 if (tok.startsWith('@') && tok.length > 1) {
  const target = tok.slice(1).toLowerCase();
  if (SCOPE_ALIASES[target]) {
   const sc = SCOPE_ALIASES[target];
   (negated ? filter.notScopes : filter.scopes).push(sc);
   if (!negated) pushChip(chips, 'scope', sc === 'private' ? 'Privat' : sc === 'office' ? 'Kontoret' : 'Delat', rawTok);
  } else if (target === 'jag' || target === 'me') {
   filter.mineOnly = !negated;
   if (!negated) pushChip(chips, 'mine', '@jag', rawTok);
  } else {
   (negated ? filter.notSenders : filter.senders).push(target);
   if (!negated) pushChip(chips, 'sender', `@${tok.slice(1)}`, rawTok);
  }
  return;
 }

 const colonIdx = tok.indexOf(':');
 if (colonIdx > 0 && colonIdx < tok.length - 1) {
  const key = low.slice(0, colonIdx);
  const val = tok.slice(colonIdx + 1);
  const lowVal = val.toLowerCase();

  if (key === 'kanal' || key === 'channel') {
   const mapped = CHANNEL_ALIASES[lowVal];
   if (mapped) {
    (negated ? filter.notChannels : filter.channels).push(mapped);
    if (!negated) pushChip(chips, 'channel', `Kanal: ${val}`, rawTok);
    return;
   }
  }
  if (key === 'oläst' || key === 'olast' || key === 'unread') {
   const b = parseBoolToken(lowVal);
   if (b !== null) {
    filter.unread = negated ? !b : b;
    pushChip(chips, 'unread', filter.unread ? 'Olästa' : 'Lästa', rawTok);
    return;
   }
  }
  if (key === 'tråd' || key === 'trad' || key === 'thread') {
   (negated ? filter.notThreadIds : filter.threadIds).push(val);
   if (!negated) pushChip(chips, 'thread', `Tråd: ${val}`, rawTok);
   return;
  }
  if (key === 'avsändare' || key === 'avsandare' || key === 'from') {
   (negated ? filter.notSenders : filter.senders).push(lowVal);
   if (!negated) pushChip(chips, 'sender', `Från: ${val}`, rawTok);
   return;
  }
  if (key === 'bilaga' || key === 'has-attachment' || key === 'attachment') {
   const b = parseBoolToken(lowVal);
   if (b !== null) {
    filter.hasAttachment = negated ? !b : b;
    pushChip(chips, 'attachment', filter.hasAttachment ? 'Med bilaga' : 'Utan bilaga', rawTok);
    return;
   }
  }
  if (key === 'omfång' || key === 'omfang' || key === 'scope') {
   const sc = SCOPE_ALIASES[lowVal];
   if (sc) {
    (negated ? filter.notScopes : filter.scopes).push(sc);
    if (!negated) pushChip(chips, 'scope', sc === 'private' ? 'Privat' : sc === 'office' ? 'Kontoret' : 'Delat', rawTok);
    return;
   }
  }
  if (key === 'status') {
   const st = STATUS_ALIASES[lowVal];
   if (st) {
    (negated ? filter.notStatuses : filter.statuses).push(st);
    if (!negated) pushChip(chips, 'status', `Status: ${val}`, rawTok);
    return;
   }
  }
  if (key === 'koncept' || key === 'concept') {
   (negated ? filter.notConceptIds : filter.conceptIds).push(val);
   if (!negated) pushChip(chips, 'concept', `Koncept: ${val}`, rawTok);
   return;
  }
 }

 (negated ? filter.notTerms : filter.terms).push(low);
}

/**
 * Parsar en Concept-DSL-fråga för `Concept | Messages` till strukturerade filtergrupper och svenska UI-chips.
 * @param {string} queryStr
 */
export function parseMessageQuery(queryStr = '') {
 const tokens = tokenizeMessageQuery(queryStr);
 const groupsRaw = splitGroupOr(tokens);
 const chips = [];
 const groups = groupsRaw.map(toks => {
  const f = emptyGroupFilter();
  for (const t of toks) applyTokenToFilter(f, chips, t);
  return f;
 });
 return {
  normalizedQuery: String(queryStr ?? '').trim(),
  groups,
  chips
 };
}

function isRecordUnread(rec, actorId, now = Date.now()) {
 if (rec.direction === 'outbound' || rec.status === 'archived') return false;
 const rs = actorId ? rec.readStateByActor?.[actorId] : null;
 if (rs?.readAt || rs?.archivedAt) return false;
 if (rs?.snoozedUntil && Number(rs.snoozedUntil) > now) return false;
 return true;
}

function matchesGroup(rec, f, actorId, now) {
 if (f.channels.length && !f.channels.includes(rec.channel)) return false;
 if (f.notChannels.length && f.notChannels.includes(rec.channel)) return false;
 if (f.unread !== null && isRecordUnread(rec, actorId, now) !== f.unread) return false;
 if (f.threadIds.length && !f.threadIds.includes(rec.threadId)) return false;
 if (f.notThreadIds.length && f.notThreadIds.includes(rec.threadId)) return false;
 if (f.hasAttachment !== null && (Array.isArray(rec.attachments) && rec.attachments.length > 0) !== f.hasAttachment) return false;
 if (f.scopes.length && !f.scopes.includes(rec.visibilityPartition)) return false;
 if (f.notScopes.length && f.notScopes.includes(rec.visibilityPartition)) return false;
 if (f.statuses.length && !f.statuses.includes(rec.status)) return false;
 if (f.notStatuses.length && f.notStatuses.includes(rec.status)) return false;
 if (f.conceptIds.length && !f.conceptIds.includes(rec.boundConceptId || '')) return false;
 if (f.notConceptIds.length && f.notConceptIds.includes(rec.boundConceptId || '')) return false;

 const recTags = Array.isArray(rec.tags) ? rec.tags : [];
 if (f.tags.length && !f.tags.every(t => recTags.includes(t))) return false;
 if (f.notTags.length && f.notTags.some(t => recTags.includes(t))) return false;

 const senderHay = `${rec.from?.name || ''} ${rec.from?.email || ''} ${rec.from?.principalId || ''}`.toLowerCase();
 if (f.senders.length && !f.senders.some(s => senderHay.includes(s))) return false;
 if (f.notSenders.length && f.notSenders.some(s => senderHay.includes(s))) return false;

 if (f.mineOnly !== null) {
  if (!actorId) return f.mineOnly === false;
  const mentionsMe = (rec.to || []).some(a => a.principalId === actorId) || rec.ownerPrincipalId === actorId || rec.from?.principalId === actorId;
  if (f.mineOnly === true && !mentionsMe) return false;
  if (f.mineOnly === false && mentionsMe) return false;
 }

 if (f.terms.length || f.notTerms.length) {
  const hay = `${rec.subject || ''} ${rec.preview || ''} ${rec.bodyText || ''} ${senderHay} ${recTags.join(' ')}`.toLowerCase();
  if (f.terms.length && !f.terms.every(t => hay.includes(t))) return false;
  if (f.notTerms.length && f.notTerms.some(t => hay.includes(t))) return false;
 }

 return true;
}

/**
 * Söker i `MessagesDocState` med Zero-Leak-garanti:
 * `projectMessagesState` körs ALLTID först så skyddade meddelanden varken matchas eller räknas.
 * @param {Record<string, any>} state
 * @param {string} [queryStr]
 * @param {{ actor?: Record<string, any> | null, audienceView?: boolean, tabQuery?: string, limit?: number, sortBy?: 'newest' | 'oldest' | 'unread', now?: number }} [opts]
 */
export function queryMessages(
 state,
 queryStr = '',
 {actor = null, audienceView = false, tabQuery = '', limit = 100, sortBy = 'newest', now = Date.now()} = {}
) {
 const projected = projectMessagesState(state, actor, {audienceView});
 const actorId = actorIdentityId(actor);
 const parsedTab = tabQuery ? parseMessageQuery(tabQuery) : null;
 const parsed = parseMessageQuery(queryStr);
 const allVisible = Object.values(projected.objects || {});
 const matched = allVisible.filter(rec => {
  if (parsedTab?.groups.length && !parsedTab.groups.some(g => matchesGroup(rec, g, actorId, now))) return false;
  if (parsed.groups.length && !parsed.groups.some(g => matchesGroup(rec, g, actorId, now))) return false;
  return true;
 });

 if (sortBy === 'oldest') {
  matched.sort((a, b) => (Number(a.occurredAt) || 0) - (Number(b.occurredAt) || 0));
 } else if (sortBy === 'unread') {
  matched.sort(
   (a, b) => Number(isRecordUnread(b, actorId, now)) - Number(isRecordUnread(a, actorId, now)) || (Number(b.occurredAt) || 0) - (Number(a.occurredAt) || 0)
  );
 } else {
  matched.sort((a, b) => (Number(b.occurredAt) || 0) - (Number(a.occurredAt) || 0));
 }
 const totalCount = matched.length;
 const unreadCount = matched.filter(r => isRecordUnread(r, actorId, now)).length;
 const parsedLimit = Number(limit);
 const cap = Number.isFinite(parsedLimit) ? Math.max(1, Math.min(500, parsedLimit)) : 100;
 const items = matched.slice(0, cap);
 const threads = buildMessageThreads(matched, {actorId, sortBy});

 return {
  items,
  threads,
  totalCount,
  unreadCount,
  chips: parsed.chips,
  filters: parsed.groups
 };
}
