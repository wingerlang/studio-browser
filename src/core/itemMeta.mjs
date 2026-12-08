// Universell, deterministisk metadata-kärna (`itemMeta`) för alla Concept-verktyg (T-1766).
// Ren ESM utan Node-beroenden eller sidoeffekter; körs både i server och webbläsare.

/** @typedef {import('../types/core.d.mts').ItemMeta} ItemMeta */
/** @typedef {import('../types/core.d.mts').ItemMetaComment} ItemMetaComment */
/** @typedef {import('../types/core.d.mts').PrincipalIdentity} PrincipalIdentity */

export const ITEM_META_OP_TYPES = Object.freeze([
 'meta:toggleLike',
 'meta:toggleReaction',
 'meta:setVote',
 'meta:setIcon',
 'meta:addComment',
 'meta:deleteComment'
]);

export const DEFAULT_ITEM_META_EMOJIS = Object.freeze(['👍', '❤️', '🔥', '💡', '👏', '🎯', '👀', '✅']);
export const DEFAULT_ITEM_META_ICONS = Object.freeze(['⭐', '📌', '⚡', '🚨', '💬', '✅', '🎯', '🔒']);

const ITEM_META_OP_SET = new Set(ITEM_META_OP_TYPES);
const COMMENT_VISIBILITIES = new Set(['all', 'author', 'private']);

const safeStr = v => (v === null || v === undefined ? '' : String(v));

function cleanText(raw, maxLen) {
 return safeStr(raw)
  .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
  .trim()
  .slice(0, maxLen);
}

/** Avgör om en operationstyp tillhör den universella itemMeta-sviten. */
export function isItemMetaOpType(type) {
 return typeof type === 'string' && ITEM_META_OP_SET.has(type);
}

/**
 * Normaliserar valfri rå metadata till ett rent, deterministiskt `ItemMeta`-objekt utan tomma fält.
 * @param {unknown} raw
 * @returns {ItemMeta}
 */
export function normalizeItemMeta(raw) {
 if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
 const src = /** @type {Record<string, unknown>} */ (raw);
 /** @type {ItemMeta} */
 const out = {};

 const icon = cleanText(src.icon, 16);
 if (icon) out.icon = icon;

 if (src.reactions && typeof src.reactions === 'object' && !Array.isArray(src.reactions)) {
  /** @type {Record<string, string[]>} */
  const reactions = {};
  for (const [rawEmoji, rawList] of Object.entries(src.reactions)) {
   const emoji = cleanText(rawEmoji, 16);
   if (!emoji || !Array.isArray(rawList)) continue;
   const cleanList = [...new Set(rawList.map(v => cleanText(v, 96)).filter(Boolean))];
   if (cleanList.length > 0) reactions[emoji] = cleanList;
  }
  if (Object.keys(reactions).length > 0) out.reactions = reactions;
 }

 if (Array.isArray(src.likes)) {
  const likes = [...new Set(src.likes.map(v => cleanText(v, 96)).filter(Boolean))];
  if (likes.length > 0) out.likes = likes;
 }

 if (src.votes && typeof src.votes === 'object' && !Array.isArray(src.votes)) {
  /** @type {Record<string, number>} */
  const votes = {};
  for (const [rawActor, rawVal] of Object.entries(src.votes)) {
   const actorId = cleanText(rawActor, 96);
   const n = Number(rawVal);
   if (!actorId || !Number.isFinite(n) || n === 0) continue;
   votes[actorId] = Math.max(-1000, Math.min(1000, Math.round(n)));
  }
  if (Object.keys(votes).length > 0) out.votes = votes;
 }

 if (Array.isArray(src.comments)) {
  /** @type {ItemMetaComment[]} */
  const comments = [];
  const seenIds = new Set();
  for (const rawC of src.comments) {
   if (!rawC || typeof rawC !== 'object') continue;
   const c = /** @type {Record<string, unknown>} */ (rawC);
   const text = cleanText(c.text, 1000);
   const by = cleanText(c.by, 96) || 'anon';
   if (!text) continue;
   const id = cleanText(c.id, 80) || `cm_${comments.length + 1}`;
   if (seenIds.has(id)) continue;
   seenIds.add(id);
   const atNum = Number(c.at);
   /** @type {ItemMetaComment} */
   const entry = {
    id,
    by,
    text,
    at: Number.isFinite(atNum) && atNum > 0 ? Math.trunc(atNum) : 0
   };
   const byName = cleanText(c.byName, 80);
   if (byName) entry.byName = byName;
   if (Number.isFinite(Number(c.updatedAt)) && Number(c.updatedAt) > 0) {
    entry.updatedAt = Math.trunc(Number(c.updatedAt));
   }
   if (typeof c.parentId === 'string' && cleanText(c.parentId, 80)) {
    entry.parentId = cleanText(c.parentId, 80);
   }
   if (c.resolved === true) entry.resolved = true;
   if (typeof c.visibility === 'string' && COMMENT_VISIBILITIES.has(c.visibility)) {
    entry.visibility = /** @type {'all' | 'author' | 'private'} */ (c.visibility);
   }
   comments.push(entry);
  }
  if (comments.length > 0) out.comments = comments.slice(-200);
 }

 if (Array.isArray(src.tags)) {
  const tags = [...new Set(src.tags.map(t => cleanText(t, 40)).filter(Boolean))].slice(0, 12);
  if (tags.length > 0) out.tags = tags;
 }

 return out;
}

/** Returnerar `true` om `meta` saknar all metadata (inga reaktioner, likes, röster, ikon, kommentarer eller taggar). */
export function isItemMetaEmpty(meta) {
 const norm = normalizeItemMeta(meta);
 return Object.keys(norm).length === 0;
}

/** Returnerar normaliserad `ItemMeta` om innehåll finns, annars `undefined` för 100 % bakåtkompatibel lagring. */
export function pruneItemMeta(meta) {
 const norm = normalizeItemMeta(meta);
 return Object.keys(norm).length > 0 ? norm : undefined;
}

/**
 * Tillämpar en deterministisk `meta:*`-operation utan att mutera indata.
 * @param {ItemMeta | null | undefined} meta
 * @param {{ type: string, actorId?: string, actorName?: string, emoji?: string, value?: number | null, vote?: number | null, points?: number | null, delta?: number, icon?: string | null, text?: string, commentId?: string, id?: string, parentId?: string | null, visibility?: string, key?: string, cellKey?: string, targetId?: string, blockId?: string, row?: number | string }} op
 * @param {Partial<PrincipalIdentity> | null | undefined} [actor]
 * @param {number} [at]
 * @returns {ItemMeta}
 */
export function applyItemMetaOp(meta, op, actor = null, at = Date.now()) {
 const cur = normalizeItemMeta(meta);
 if (!op || typeof op.type !== 'string') return cur;
 const actorId = cleanText(op.actorId || actor?.id || 'anon', 96) || 'anon';
 const actorName = cleanText(op.actorName || actor?.name || 'Deltagare', 80) || 'Deltagare';
 const now = Number.isFinite(Number(at)) && Number(at) > 0 ? Math.trunc(Number(at)) : Date.now();

 switch (op.type) {
  case 'meta:toggleLike': {
   const likes = [...(cur.likes || [])];
   const idx = likes.indexOf(actorId);
   if (idx >= 0) likes.splice(idx, 1);
   else likes.push(actorId);
   return normalizeItemMeta({...cur, likes});
  }
  case 'meta:toggleReaction': {
   const emoji = cleanText(op.emoji, 16);
   if (!emoji) return cur;
   const reactions = {...(cur.reactions || {})};
   const list = [...(reactions[emoji] || [])];
   const idx = list.indexOf(actorId);
   if (idx >= 0) list.splice(idx, 1);
   else list.push(actorId);
   if (list.length > 0) reactions[emoji] = list;
   else delete reactions[emoji];
   return normalizeItemMeta({...cur, reactions});
  }
  case 'meta:setVote': {
   const votes = {...(cur.votes || {})};
   const rawVal = op.value !== undefined ? op.value : op.vote !== undefined ? op.vote : op.points;
   if (rawVal === undefined && op.delta !== undefined) {
    const delta = Number(op.delta);
    const nextVal = (votes[actorId] || 0) + (Number.isFinite(delta) ? Math.round(delta) : 0);
    if (nextVal === 0) delete votes[actorId];
    else votes[actorId] = Math.max(-1000, Math.min(1000, nextVal));
    return normalizeItemMeta({...cur, votes});
   }
   if (rawVal === undefined) {
    if (votes[actorId]) delete votes[actorId];
    else votes[actorId] = 1;
    return normalizeItemMeta({...cur, votes});
   }
   const numVal = rawVal === null ? 0 : Number(rawVal);
   if (!Number.isFinite(numVal) || numVal === 0) delete votes[actorId];
   else votes[actorId] = Math.max(-1000, Math.min(1000, Math.round(numVal)));
   return normalizeItemMeta({...cur, votes});
  }
  case 'meta:setIcon': {
   const icon = cleanText(op.icon, 16);
   const next = {...cur};
   if (icon) next.icon = icon;
   else delete next.icon;
   return normalizeItemMeta(next);
  }
  case 'meta:addComment': {
   const text = cleanText(op.text, 1000);
   if (!text) return cur;
   const comments = [...(cur.comments || [])];
   let id = cleanText(op.commentId || op.id, 80);
   if (!id) {
    const scopeRaw = cleanText(op.key || op.cellKey || op.targetId || op.blockId || (op.row !== undefined ? `r${op.row}` : ''), 24).replace(
     /[^A-Za-z0-9]/g,
     ''
    );
    const prefix = scopeRaw ? `cm_${scopeRaw}` : 'cm';
    let seq = comments.length + 1;
    id = `${prefix}_${now.toString(36)}_${seq}`;
    const existingIds = new Set(comments.map(c => c.id));
    while (existingIds.has(id)) {
     seq += 1;
     id = `${prefix}_${now.toString(36)}_${seq}`;
    }
   }
   if (comments.some(c => c.id === id)) return cur;
   /** @type {ItemMetaComment} */
   const entry = {
    id,
    by: actorId,
    byName: actorName,
    text,
    at: now
   };
   if (typeof op.parentId === 'string' && cleanText(op.parentId, 80)) {
    entry.parentId = cleanText(op.parentId, 80);
   }
   if (typeof op.visibility === 'string' && COMMENT_VISIBILITIES.has(op.visibility)) {
    entry.visibility = /** @type {'all' | 'author' | 'private'} */ (op.visibility);
   }
   comments.push(entry);
   return normalizeItemMeta({...cur, comments});
  }
  case 'meta:deleteComment': {
   const targetId = cleanText(op.commentId || op.id, 80);
   if (!targetId) return cur;
   const comments = cur.comments || [];
   const target = comments.find(c => c.id === targetId);
   if (!target) return cur;
   const isAdmin = actor?.role === 'admin';
   if (target.by !== actorId && !(isAdmin && target.visibility !== 'private')) {
    return cur;
   }
   return normalizeItemMeta({...cur, comments: comments.filter(c => c.id !== targetId)});
  }
  default:
   return cur;
 }
}

/**
 * Gemensam modellhjälpare för Board-lapp, Notes-block, Mindmap-nod och Deck-slide/block.
 * @template {Record<string, unknown> & { meta?: ItemMeta }} TEntity
 * @param {TEntity} entity
 * @param {{ type: string } & Record<string, unknown>} op
 * @param {Partial<PrincipalIdentity> | null | undefined} [actor]
 * @param {number} [at]
 * @returns {{ entity: TEntity, changed: boolean }}
 */
export function applyMetaOpToEntity(entity, op, actor = null, at = Date.now()) {
 if (!entity || typeof entity !== 'object' || !isItemMetaOpType(op?.type)) {
  return {entity, changed: false};
 }
 const prevPruned = pruneItemMeta(entity.meta);
 const nextPruned = pruneItemMeta(applyItemMetaOp(prevPruned, op, actor, at));
 if (JSON.stringify(prevPruned ?? null) === JSON.stringify(nextPruned ?? null)) {
  return {entity, changed: false};
 }
 const updated = /** @type {TEntity} */ ({...entity});
 if (nextPruned) updated.meta = nextPruned;
 else delete updated.meta;
 return {entity: updated, changed: true};
}

/**
 * Slår ihop flera `ItemMeta`-poster (t.ex. vid `cell:merge` i Ark eller `note.merge` i Board).
 * @param {Array<ItemMeta | null | undefined>} list
 * @returns {ItemMeta | undefined}
 */
export function mergeItemMetaList(list) {
 let icon = '';
 /** @type {Record<string, string[]>} */
 const reactions = {};
 const likes = [];
 /** @type {Record<string, number>} */
 const votes = {};
 /** @type {ItemMetaComment[]} */
 const comments = [];
 const seenCommentIds = new Set();
 const tags = [];

 for (const raw of Array.isArray(list) ? list : []) {
  const m = normalizeItemMeta(raw);
  if (!icon && m.icon) icon = m.icon;
  for (const [em, users] of Object.entries(m.reactions || {})) {
   reactions[em] = [...new Set([...(reactions[em] || []), ...users])];
  }
  if (m.likes?.length) likes.push(...m.likes);
  for (const [uid, v] of Object.entries(m.votes || {})) {
   votes[uid] = v;
  }
  for (const c of m.comments || []) {
   if (!seenCommentIds.has(c.id)) {
    seenCommentIds.add(c.id);
    comments.push(c);
   }
  }
  if (m.tags?.length) tags.push(...m.tags);
 }

 comments.sort((a, b) => (a.at || 0) - (b.at || 0));
 return pruneItemMeta({
  ...(icon ? {icon} : {}),
  reactions,
  likes,
  votes,
  comments,
  tags
 });
}

/** Summerar alla röster i `meta.votes`. @param {ItemMeta | null | undefined} meta */
export function countVotes(meta) {
 if (!meta || typeof meta !== 'object') return 0;
 if (Array.isArray(meta.votes)) return meta.votes.length;
 let total = 0;
 for (const val of Object.values(meta.votes || {})) {
  const n = Number(val);
  if (Number.isFinite(n)) total += n;
 }
 return total;
}

/** Räknar antal gillanden i `meta.likes`. @param {ItemMeta | null | undefined} meta */
export function countLikes(meta) {
 return Array.isArray(meta?.likes) ? meta.likes.length : 0;
}

/** Räknar antal kommentarer i `meta.comments`. @param {ItemMeta | null | undefined} meta */
export function countComments(meta) {
 return Array.isArray(meta?.comments) ? meta.comments.length : 0;
}

/** Räknar antal reaktioner totalt eller för en viss emoji. @param {ItemMeta | null | undefined} meta @param {string | null} [emoji] */
export function countReactions(meta, emoji = null) {
 const map = meta?.reactions;
 if (!map || typeof map !== 'object') return 0;
 if (emoji) return Array.isArray(map[emoji]) ? map[emoji].length : 0;
 let total = 0;
 for (const list of Object.values(map)) {
  if (Array.isArray(list)) total += list.length;
 }
 return total;
}

/**
 * Zero-Leak: strippar all `ItemMeta` för `redacted`/`invisible` objekt (returnerar alltid `undefined`, 0 bytes läcka).
 * @param {unknown} _meta
 * @returns {undefined}
 */
export function stripItemMetaForRedacted(_meta) {
 return undefined;
}

/**
 * Projicerar `ItemMeta` för en mottagare med stöd för tyst runda, kommentarsynlighet, dold röstning och anonymisering.
 * @param {ItemMeta | null | undefined} meta
 * @param {string} viewerId
 * @param {{ itemAuthorId?: string | null, hidden?: boolean, anonymous?: boolean, showVotes?: boolean }} [opts]
 * @returns {ItemMeta | undefined}
 */
export function projectItemMeta(meta, viewerId, {itemAuthorId = null, hidden = false, anonymous = false, showVotes = true} = {}) {
 if (hidden && itemAuthorId !== viewerId) return stripItemMetaForRedacted(meta);
 const norm = normalizeItemMeta(meta);
 if (Object.keys(norm).length === 0) return undefined;
 /** @type {ItemMeta} */
 const out = {...norm};
 if (showVotes === false && out.votes) {
  const ownVote = viewerId && out.votes[viewerId] !== undefined ? out.votes[viewerId] : undefined;
  if (ownVote !== undefined) out.votes = {[viewerId]: ownVote};
  else delete out.votes;
 }
 if (out.comments?.length) {
  const visible = out.comments
   .filter(c => !c.visibility || c.visibility === 'all' || c.by === viewerId || (c.visibility === 'author' && itemAuthorId === viewerId))
   .map(c => (anonymous && c.by !== viewerId ? {...c, byName: 'Anonym'} : c));
  if (visible.length > 0) out.comments = visible;
  else delete out.comments;
 }
 return pruneItemMeta(out);
}

/**
 * Delad manifest-deklaration för universella `meta:*`-operationer tvärs över Concept-verktyg.
 * @param {Record<string, string>} [targetParams]
 * @returns {Record<string, { description: string, risk: 'write' | 'destructive', params: Record<string, string> }>}
 */
export function itemMetaManifestOps(targetParams = {}) {
 return {
  'meta:toggleLike': {description: 'Växla gillande på ett objekt.', risk: 'write', params: {...targetParams}},
  'meta:toggleReaction': {description: 'Växla emoji-reaktion på ett objekt.', risk: 'write', params: {...targetParams, emoji: 'string'}},
  'meta:setVote': {description: 'Lägg, ta bort eller ändra röst på ett objekt.', risk: 'write', params: {...targetParams, delta: 'number?', vote: 'number?'}},
  'meta:setIcon': {description: 'Sätt eller rensa ikon på ett objekt.', risk: 'write', params: {...targetParams, icon: 'string?'}},
  'meta:addComment': {description: 'Lägg till en kommentar på ett objekt.', risk: 'write', params: {...targetParams, text: 'string', visibility: 'string?'}},
  'meta:deleteComment': {description: 'Ta bort en kommentar på ett objekt.', risk: 'destructive', params: {...targetParams, commentId: 'string'}}
 };
}
