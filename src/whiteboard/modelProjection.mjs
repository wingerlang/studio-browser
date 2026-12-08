// Per-mottagar-projektion och inkrementell patchhantering för live-whiteboarden.

import {getFacilitateVisibility} from '../core/facilitate.mjs';
import {projectItemMeta} from '../core/itemMeta.mjs';

/** Mottagarens vy av en lapp: dold text i tyst runda, dolda röster i blindläge och filtrerade kommentarer. */
export function projectNote(note, viewerId, settings = {}, facilitate = null) {
 if (!note) return note;
 const facObj = /** @type {import('../types/core.d.mts').FacilitateState | null} */ (
  facilitate ?? /** @type {Record<string, unknown> | null} */ (settings)?.facilitate ?? null
 );
 const facShowVotes = !facObj || facObj.enabled === false ? true : getFacilitateVisibility(facObj).showVotes;
 const showVotes = !settings?.picksHidden && facShowVotes;
 let out = note;
 if (note.hidden && note.authorId !== viewerId) {
  out = {
   ...out,
   text: '',
   title: '',
   ...(out.headers ? {headers: []} : {}),
   ...(out.rows ? {rows: []} : {}),
   ...(out.items ? {items: []} : {}),
   masked: true,
   reactions: {},
   comments: [],
   tags: []
  };
  if ('meta' in out) delete out.meta;
  if ('budget' in out) delete out.budget;
  if ('effort' in out) delete out.effort;
  if ('overLimit' in out) delete out.overLimit;
  if ('limitBadge' in out) delete out.limitBadge;
 } else {
  if (out.comments?.some(c => c.visibility !== 'all')) {
   out = {
    ...out,
    comments: out.comments.filter(c => c.visibility === 'all' || c.authorId === viewerId || (c.visibility === 'author' && note.authorId === viewerId))
   };
  }
  if (out.meta) {
   const projectedMeta = projectItemMeta(out.meta, viewerId, {
    itemAuthorId: note.authorId,
    anonymous: Boolean(settings.anonymous || note.anonymous),
    showVotes
   });
   out = {...out};
   if (projectedMeta) out.meta = projectedMeta;
   else delete out.meta;
  }
 }
 if (!showVotes && (note.picks.length || Object.keys(note.points ?? {}).length)) {
  const ownPts = note.points?.[viewerId];
  out = {
   ...out,
   picks: note.picks.filter(p => p === viewerId),
   points: ownPts ? {[viewerId]: ownPts} : {}
  };
 }
 if (settings.anonymous || note.anonymous) {
  out = {
   ...out,
   authorName: out.authorId === viewerId && !settings.anonymous ? out.authorName : 'Anonym',
   coAuthors: [],
   claimedBy: out.claimedBy ? {...out.claimedBy, name: out.claimedBy.id === viewerId && !settings.anonymous ? out.claimedBy.name : 'Anonym'} : null,
   comments: (out.comments ?? []).map(c => ({...c, authorName: c.authorId === viewerId && !settings.anonymous ? c.authorName : 'Anonym'}))
  };
 }
 return out;
}

export function projectEmbed(embed, viewerId) {
 if (!embed) return embed;
 const isGuest = !viewerId || String(viewerId).startsWith('g:');
 if (embed.visibility === 'org' && isGuest) {
  return {
   ...embed,
   masked: true,
   title: 'Begränsat innehåll (kräver inloggning)',
   snapshot: null,
   roomId: null,
   entityId: null
  };
 }
 return embed;
}

/** Behöver tillståndet projiceras per mottagare? (Annars kan samma meddelande sändas till alla.) */
export function needsProjection(state) {
 if (state.settings.picksHidden || state.settings.anonymous) return true;
 if (state.facilitate && state.facilitate.enabled !== false && !getFacilitateVisibility(state.facilitate).showVotes) return true;
 for (const e of Object.values(state.embeds ?? {})) {
  if (e.visibility === 'org') return true;
 }
 for (const n of Object.values(state.notes)) {
  if (n.hidden || n.anonymous) return true;
  if (n.comments?.some(c => c.visibility !== 'all')) return true;
  if (n.meta?.comments?.some(c => c.visibility && c.visibility !== 'all')) return true;
 }
 return false;
}

/** @param {import('./modelState.mjs').BoardState} state @param {string} viewerId */
export function projectState(state, viewerId) {
 const liveWidgets = state?.liveWidgets && typeof state.liveWidgets === 'object' && !Array.isArray(state.liveWidgets) ? state.liveWidgets : {};
 if (!needsProjection(state)) return state?.liveWidgets === liveWidgets ? state : {...state, liveWidgets};
 const notes = {};
 for (const n of Object.values(state.notes)) notes[n.id] = projectNote(n, viewerId, state.settings, state.facilitate);
 const embeds = {};
 for (const e of Object.values(state.embeds ?? {})) embeds[e.id] = projectEmbed(e, viewerId);
 const people = state.settings.anonymous
  ? Object.fromEntries(Object.entries(state.people ?? {}).map(([pid, p]) => [pid, {...p, name: 'Anonym'}]))
  : state.people;
 return {...state, liveWidgets, notes, embeds, people};
}

/** Bygg en patch (ändrade entiteter) som klienter kan applicera utan reducer. */
export function patchFor(state, touched, viewerId) {
 if (touched.all) return {seq: state.seq, full: projectState(state, viewerId)};
 const patch = {seq: state.seq};
 if (touched.notes?.length) {
  patch.notes = {};
  for (const id of touched.notes) patch.notes[id] = state.notes[id] ? projectNote(state.notes[id], viewerId, state.settings, state.facilitate) : null;
 }
 if (touched.sections?.length) {
  patch.sections = {};
  for (const id of touched.sections) patch.sections[id] = state.sections[id] ?? null;
 }
 if (touched.connectors?.length) {
  patch.connectors = {};
  const conns = state.connectors ?? {};
  for (const id of touched.connectors) patch.connectors[id] = conns[id] ?? null;
 }
 if (touched.checkins?.length) {
  patch.checkins = {};
  const chks = state.checkins ?? {};
  for (const id of touched.checkins) patch.checkins[id] = chks[id] ?? null;
 }
 if (touched.embeds?.length) {
  patch.embeds = {};
  const embs = state.embeds ?? {};
  for (const id of touched.embeds) patch.embeds[id] = embs[id] ? projectEmbed(embs[id], viewerId) : null;
 }
 if (touched.capsule) patch.capsule = state.capsule;
 if (touched.settings) patch.settings = state.settings;
 if (touched.clusters) patch.clusters = state.clusters;
 if (touched.widgets) patch.liveWidgets = state.liveWidgets ?? {};
 if (touched.historyEvent && state.history?.length) patch.historyEvent = state.history.at(-1);
 if (touched.meta) {
  patch.title = state.title;
  patch.closedAt = state.closedAt;
 }
 return patch;
}

/** Applicera en patch från servern på klientens bekräftade tillstånd. */
export function applyPatch(state, patch) {
 if (patch.full) return patch.full;
 const next = {...state, seq: patch.seq ?? state.seq};
 if (patch.notes) {
  next.notes = {...state.notes};
  for (const [id, note] of Object.entries(patch.notes)) {
   if (note) next.notes[id] = note;
   else delete next.notes[id];
  }
 }
 if (patch.sections) {
  next.sections = {...state.sections};
  for (const [id, section] of Object.entries(patch.sections)) {
   if (section) next.sections[id] = section;
   else delete next.sections[id];
  }
 }
 if (patch.connectors) {
  next.connectors = {...(state.connectors ?? {})};
  for (const [id, connector] of Object.entries(patch.connectors)) {
   if (connector) next.connectors[id] = connector;
   else delete next.connectors[id];
  }
 }
 if (patch.checkins) {
  next.checkins = {...(state.checkins ?? {})};
  for (const [id, chk] of Object.entries(patch.checkins)) {
   if (chk) next.checkins[id] = chk;
   else delete next.checkins[id];
  }
 }
 if (patch.embeds) {
  next.embeds = {...(state.embeds ?? {})};
  for (const [id, emb] of Object.entries(patch.embeds)) {
   if (emb) next.embeds[id] = emb;
   else delete next.embeds[id];
  }
 }
 if ('capsule' in patch) next.capsule = patch.capsule;
 if (patch.settings) next.settings = patch.settings;
 if (patch.clusters) next.clusters = patch.clusters;
 if (patch.liveWidgets && typeof patch.liveWidgets === 'object') next.liveWidgets = patch.liveWidgets;
 if (patch.historyEvent) next.history = [...(state.history ?? []), patch.historyEvent].slice(-200);
 if ('title' in patch) next.title = patch.title;
 if ('closedAt' in patch) next.closedAt = patch.closedAt;
 return next;
}
