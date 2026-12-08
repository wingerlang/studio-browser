// Delade typer, konstanter, initialtillstånd och rena hjälpfunktioner för live-whiteboarden.

import {createBaseDocMeta} from '../protocol/modelPrimitives.mjs';
import {sanitizeImageUrl} from '../core/sanitize.mjs';

/** @typedef {{id: string, name: string, role: 'admin' | 'member' | 'guest' | 'viewer' | string, color?: string, isGuest?: boolean, via?: string}} Actor */
/** @typedef {{id: string, name: string, at: number}} Claim */
/** @typedef {{id: string, authorId: string, authorName: string, text: string, visibility: 'all' | 'author' | 'private', createdAt: number}} Comment */
/**
 * @typedef {{
 *  id: string, kind: 'note' | 'ticket' | 'heading' | 'text' | 'table' | 'checklist' | 'shortcut' | 'image' | 'person' | 'qr',
 *  title: string, text: string, color: string, x: number, y: number, w: number, h: number,
 *  sectionId: string | null, authorId: string, authorName: string, coAuthors: string[], createdAt: number, updatedAt: number,
 *  claimedBy: Claim | null, picks: string[], points: Record<string, number>, reactions: Record<string, string[]>, comments: Comment[], pinned: boolean,
 *  hidden: boolean, masked?: boolean, cluster: string | null, tags: string[],
 *  font?: string | null, cardStyle?: string, shape?: string, collapsed?: boolean, anonymous?: boolean, pulseVotes?: number,
 *  screenPin?: {x: number, y: number, w: number, h: number} | null, contributorIds?: string[], tabId?: string,
 *  headers?: string[], rows?: string[][], items?: Array<{id?: string, text: string, done?: boolean}>,
 *  mergedFromTab?: string | null, mergedAt?: number, imageUrl?: string, shortcut?: Record<string, unknown> | null,
 *  personName?: string, personRole?: string, personEmail?: string, qrValue?: string,
 *  budget?: number, effort?: number, overLimit?: boolean, limitBadge?: string,
 *  meta?: import('../types/core.d.mts').ItemMeta
 * }} Note
 */
/** @typedef {{id: string, title: string, hint: string, x: number, y: number, w: number, h: number, color: string, pickLimit: number | null, locked: boolean, layout: 'free' | 'grid' | 'compact', autoGrow: boolean, tabId?: string, mergedFromTab?: string | null, mergedAt?: number, budgetLimit?: number, overLimit?: boolean, limitBadge?: string}} Section */
/** @typedef {{id: string, fromId: string, toId: string, routing: 'straight' | 'step', directed: boolean, label: string, color: string}} Connector */
/** @typedef {{id: string, label: string, x: number, y: number, noteIds: string[], keywords: string[]}} Cluster */
/** @typedef {{id: string, kind: 'scale' | 'matrix', title: string, leftLabel: string, rightLabel: string, topLabel: string, bottomLabel: string, x: number, y: number, w: number, h: number, marks: Record<string, {nx: number, ny: number, name: string, color: string, at: number}>, tabId?: string, mergedFromTab?: string | null, mergedAt?: number}} Checkin */
/** @typedef {{seq: number, type: string, actorName: string, at: number, summary: string}} HistoryEvent */
/** @typedef {{id: string, sourceTitle: string, createdAt: number, opened: boolean, items: Array<{id: string, text: string, ownerName: string, status: 'open' | 'done' | 'moved', movedNoteId?: string}>}} TimeCapsule */
/** @typedef {{id: string, kind?: 'entity' | 'tool' | string, title?: string, x: number, y: number, w?: number, h?: number, tabId?: string, visibility?: string, frameless?: boolean, snapshot?: unknown, authorId?: string, authorName?: string, createdAt?: number, frozenAt?: number | null, mergedFromTab?: string | null, mergedAt?: number, tool?: string | null, roomId?: string | null, entityType?: string | null, entityId?: string | null}} BoardEmbed */
/**
 * @typedef {{
 *  pickMode: 'off' | 'board' | 'section' | 'points', pickLimit: number, pointBudget: number, picksHidden: boolean, allowMemberCreate: boolean,
 *  allowMemberDelete: boolean, colorMode: 'assigned' | 'free', claimMode: 'off' | 'single' | 'multi', claimLimit: number,
 *  ghost: null | {startedAt: number, endsAt: number | null},
 *  timer: null | {startedAt: number, endsAt: number, duration: number, label?: string},
 *  watermark: null | {text: string, opacity: number, style: 'center' | 'diagonal' | 'corner'},
 *  phase: null | {index: number, steps: string[]},
 *  spotlight: null | {noteId: string, startedAt: number},
 *  timePoll: null | {startedAt: number, endsAt: number, votes: Record<string, 'more' | 'next'>},
 *  lastFx?: Record<string, unknown> | null,
 *  frozen: boolean, maxNotesPerUser: number,
 *  font?: string, theme?: string | null, anonymous?: boolean, blurOthers?: boolean, authorDisplay?: 'initials' | 'full',
 *  tabs?: Array<{id: string, title: string, hidden?: boolean, members?: string[]}>
 * }} Settings
 */
/**
 * @typedef {{
 *  id: string, title: string, createdAt: number, seq: number, settings: Settings,
 *  sections: Record<string, Section>, notes: Record<string, Note>, connectors: Record<string, Connector>, clusters: Cluster[],
 *  checkins: Record<string, Checkin>, history: HistoryEvent[], capsule: TimeCapsule | null,
 *  embeds?: Record<string, BoardEmbed>,
 *  liveWidgets?: Record<string, Record<string, unknown>>,
 *  projections?: import('../types/core.d.mts').LiveProjectionBinding[],
 *  facilitate?: import('../types/core.d.mts').FacilitateState | null,
 *  locked?: boolean, frozen?: boolean,
 *  people: Record<string, {id: string, name: string, color: string, role: string, firstSeen: number}>,
 *  closedAt: number | null
 * }} BoardState
 */

export const NOTE_KINDS = new Set(['note', 'ticket', 'heading', 'text', 'table', 'checklist', 'shortcut', 'image', 'person', 'qr']);
export const NOTE_SHAPES = new Set(['rect', 'cloud', 'diamond']);
export const SECTION_LAYOUTS = new Set(['free', 'grid', 'compact']);
export const BOARD_FONTS = new Set(['consid', 'sans', 'serif', 'mono', 'hand']);
export const CARD_STYLES = new Set(['solid', 'striped', 'outline', 'glass', 'nordic']);
export const NOTE_COLORS = ['#ffe066', '#ffa8c5', '#a5d8ff', '#b2f2bb', '#ffc078', '#d0bfff', '#96f2d7', '#ffd8a8', '#e9ecef'];
export const CURSOR_COLORS = [
 '#e8590c',
 '#1971c2',
 '#2f9e44',
 '#c2255c',
 '#7048e8',
 '#0c8599',
 '#f08c00',
 '#5c940d',
 '#ae3ec9',
 '#1864ab',
 '#d6336c',
 '#087f5b'
];
export const REACTIONS = ['👍', '❤️', '🔥', '💡', '👏', '🎯', '👀', '🙌'];
export const LIMITS = Object.freeze({text: 2000, title: 140, notes: 3000, sections: 200, connectors: 1500, coord: 200000, size: 4000, tags: 8});

/** @returns {Settings} */
export function defaultSettings() {
 return {
  pickMode: 'off',
  pickLimit: 3,
  pointBudget: 100,
  picksHidden: false,
  allowMemberCreate: true,
  allowMemberDelete: true,
  colorMode: 'free',
  claimMode: 'multi',
  claimLimit: 0,
  ghost: null,
  timer: null,
  watermark: null,
  phase: null,
  spotlight: null,
  timePoll: null,
  lastFx: null,
  frozen: false,
  maxNotesPerUser: 0,
  font: 'consid',
  theme: null,
  anonymous: false,
  blurOthers: false,
  authorDisplay: 'initials',
  tabs: [{id: 'tab_main', title: 'Huvudvy'}]
 };
}

/** @param {{id: string, title?: string, createdAt?: number}} init @returns {BoardState} */
export function createBoardState({id, title = 'Nytt board', createdAt = Date.now()}) {
 return {
  ...createBaseDocMeta('whiteboard', {createdAt}),
  id,
  title: clampText(title, LIMITS.title),
  createdAt,
  seq: 0,
  settings: defaultSettings(),
  sections: {},
  notes: {},
  connectors: {},
  clusters: [],
  checkins: {},
  history: [],
  capsule: null,
  embeds: {},
  people: {},
  liveWidgets: {},
  closedAt: null
 };
}

/** Stabil färg ur en sträng (användar-id) – samma användare får samma färg överallt. */
export function colorFor(seed, palette = NOTE_COLORS.slice(0, 8)) {
 let h = 2166136261;
 for (let i = 0; i < seed.length; i++) {
  h ^= seed.charCodeAt(i);
  h = Math.imul(h, 16777619);
 }
 return palette[(h >>> 0) % palette.length];
}

export function clampText(value, max) {
 return String(value ?? '')
  .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
  .slice(0, max);
}

/** @param {unknown} value @param {number} fallback @param {number} [min] @param {number} [max] */
export function num(value, fallback, min = -LIMITS.coord, max = LIMITS.coord) {
 const n = Number(value);
 if (!Number.isFinite(n)) return fallback;
 return Math.min(max, Math.max(min, Math.round(n)));
}

export function isColor(value) {
 return typeof value === 'string' && (/^#[0-9a-f]{6}$/i.test(value) || /^tone:[0-9]$/i.test(value));
}

export function isId(value) {
 return typeof value === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(value);
}

/** Vilken sektion ligger en punkt i? Minsta träffade sektion vinner (sektioner kan nästlas). */
export function sectionAt(state, x, y, tabId = null) {
 let best = null;
 let bestArea = Infinity;
 for (const s of Object.values(state.sections)) {
  if (tabId && (s.tabId || 'tab_main') !== (tabId || 'tab_main')) continue;
  if (x >= s.x && x <= s.x + s.w && y >= s.y && y <= s.y + s.h) {
   const area = s.w * s.h;
   if (area < bestArea) {
    best = s;
    bestArea = area;
   }
  }
 }
 return best ? best.id : null;
}

export function picksOf(state, userId, sectionId) {
 let count = 0;
 for (const n of Object.values(state.notes)) {
  if (sectionId !== undefined && n.sectionId !== sectionId) continue;
  for (const p of n.picks) if (p === userId) count++;
 }
 return count;
}

export function claimsOf(state, userId) {
 let count = 0;
 for (const n of Object.values(state.notes)) if (n.claimedBy?.id === userId) count++;
 return count;
}

/** Hur många picks har användaren kvar? null = picks av. */
export function picksLeft(state, userId, sectionId = null) {
 const s = state.settings;
 if (s.pickMode === 'off' || s.pickMode === 'points') return null;
 if (s.pickMode === 'section') {
  const section = sectionId ? state.sections[sectionId] : null;
  const limit = section?.pickLimit ?? s.pickLimit;
  return Math.max(0, limit - picksOf(state, userId, sectionId));
 }
 return Math.max(0, s.pickLimit - picksOf(state, userId));
}

/** Totala poäng (polletter) som satts på en lapp. */
export function notePoints(note) {
 let sum = 0;
 for (const v of Object.values(note?.points ?? {})) sum += Number(v) || 0;
 return sum;
}

/** Hur många poäng har användaren kvar i 100-poängsläget? null = inte aktivt. */
export function pointsLeft(state, userId) {
 const s = state.settings;
 if (s.pickMode !== 'points') return null;
 const budget = s.pointBudget ?? 100;
 let used = 0;
 for (const n of Object.values(state.notes)) used += Number(n.points?.[userId]) || 0;
 return Math.max(0, budget - used);
}

/** Får aktören ändra lappen? Ger orsak när svaret är nej. */
export function canEdit(state, note, actor) {
 if (actor.role === 'admin') return {ok: true};
 if (state.closedAt) return {ok: false, error: 'Boardet är stängt.'};
 if (state.settings.frozen) return {ok: false, error: 'Facilitatorn har frusit boardet.'};
 if (note.pinned) return {ok: false, error: 'Lappen är fastnålad av facilitatorn.'};
 if (note.claimedBy && note.claimedBy.id !== actor.id) return {ok: false, error: `${note.claimedBy.name} har claimat lappen.`};
 const section = note.sectionId ? state.sections[note.sectionId] : null;
 if (section?.locked) return {ok: false, error: `Sektionen ”${section.title}” är låst.`};
 return {ok: true};
}

export const fail = error => ({ok: false, error});

export function withNote(state, note) {
 return {...state, notes: {...state.notes, [note.id]: note}};
}

export const safeStr = v => (v === null || v === undefined ? '' : String(v));

export function changedNotes(before, after) {
 const ids = [];
 for (const id of new Set([...Object.keys(before.notes), ...Object.keys(after.notes)])) if (before.notes[id] !== after.notes[id]) ids.push(id);
 return ids;
}

/** Små hjälpare för id:n. */
export function newId(prefix = 'n') {
 const bytes = new Uint8Array(9);
 globalThis.crypto.getRandomValues(bytes);
 let s = '';
 for (const b of bytes) s += 'abcdefghijklmnopqrstuvwxyz0123456789'[b % 36];
 return `${prefix}_${s}`;
}

export const SETTINGS_SCHEMA = {
 pickMode: v => (['off', 'board', 'section', 'points'].includes(v) ? v : undefined),
 pickLimit: v => num(v, 3, 0, 99),
 pointBudget: v => num(v, 100, 10, 1000),
 picksHidden: Boolean,
 allowMemberCreate: Boolean,
 allowMemberDelete: Boolean,
 colorMode: v => (['assigned', 'free'].includes(v) ? v : undefined),
 claimMode: v => (['off', 'single', 'multi'].includes(v) ? v : undefined),
 claimLimit: v => num(v, 0, 0, 99),
 watermark: v => {
  if (!v || typeof v !== 'object') return null;
  const preset = ['none', 'consid', 'image'].includes(v.preset) ? v.preset : 'none';
  const text = clampText(v.text ?? '', 80).trim();
  const imageUrl = sanitizeImageUrl(v.imageUrl, {maxLength: 500});
  if (preset === 'none' && !text && !imageUrl) return null;
  const rawOp = Number(v.opacity);
  const opacity = Number.isFinite(rawOp) ? Math.min(0.35, Math.max(0.02, Math.round(rawOp * 100) / 100)) : 0.08;
  const style = ['center', 'diagonal', 'corner'].includes(v.style) ? v.style : 'center';
  return {preset, text, imageUrl, opacity, style};
 },
 frozen: Boolean,
 maxNotesPerUser: v => num(v, 0, 0, 999),
 font: v => (BOARD_FONTS.has(v) ? v : undefined),
 theme: v => (v === null ? null : typeof v === 'string' && v.trim() ? clampText(v.trim().toLowerCase(), 40) : undefined),
 anonymous: Boolean,
 blurOthers: Boolean,
 authorDisplay: v => (v === 'full' || v === 'initials' ? v : undefined)
};
