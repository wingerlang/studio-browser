// Ren, delad modell för live-whiteboarden. Körs både i servern (auktoritativ)
// och i webbläsaren (optimistisk förhandsvisning). Inga sidoeffekter, ingen I/O.
//
// applyOp(state, op, actor) -> {ok: true, state, touched} | {ok: false, error}
// projectState / projectNote ger varje mottagare sin vy (dold text i tyst runda,
// dolda picks i blindläge).

import {ITEM_META_OP_TYPES, applyMetaOpToEntity, mergeItemMetaList, projectItemMeta, pruneItemMeta} from '../core/itemMeta.mjs';
import {sanitizeImageUrl} from '../core/sanitize.mjs';
import {createBaseDocMeta} from '../protocol/modelPrimitives.mjs';
import {clusterNotes, layoutClusters} from './cluster.mjs';
import {applyLiveWidgetUpdate} from '../suite/liveWidgets.mjs';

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
 *  font?: string, theme?: string | null, anonymous?: boolean, blurOthers?: boolean,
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
function num(value, fallback, min = -LIMITS.coord, max = LIMITS.coord) {
 const n = Number(value);
 if (!Number.isFinite(n)) return fallback;
 return Math.min(max, Math.max(min, Math.round(n)));
}

function isColor(value) {
 return typeof value === 'string' && (/^#[0-9a-f]{6}$/i.test(value) || /^tone:[0-9]$/i.test(value));
}

function isId(value) {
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

function picksOf(state, userId, sectionId) {
 let count = 0;
 for (const n of Object.values(state.notes)) {
  if (sectionId !== undefined && n.sectionId !== sectionId) continue;
  for (const p of n.picks) if (p === userId) count++;
 }
 return count;
}

function claimsOf(state, userId) {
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

const fail = error => ({ok: false, error});

function withNote(state, note) {
 return {...state, notes: {...state.notes, [note.id]: note}};
}

const safeStr = v => (v === null || v === undefined ? '' : String(v));

function sanitizeBoardTable(headers, rows) {
 const normHeaders = Array.isArray(headers) && headers.length > 0 ? headers.slice(0, 12).map(h => clampText(safeStr(h), 120)) : ['Kolumn 1', 'Kolumn 2'];
 const w = normHeaders.length;
 const normRows = Array.isArray(rows)
  ? rows.slice(0, 50).map(r => {
     const arr = Array.isArray(r) ? r : [];
     return Array.from({length: w}, (_, i) => clampText(safeStr(arr[i]), 400));
    })
  : [['', '']];
 return {headers: normHeaders, rows: normRows};
}

function sanitizeBoardChecklist(items) {
 if (!Array.isArray(items) || items.length === 0) {
  return [{id: `ci_${Date.now().toString(36)}_1`, text: '', done: false, owner: ''}];
 }
 return items.slice(0, 50).map((it, i) => ({
  id: isId(it?.id) ? it.id : `ci_${Date.now().toString(36)}_${i}`,
  text: clampText(safeStr(it?.text), 240),
  done: Boolean(it?.done),
  ...(it?.owner ? {owner: clampText(safeStr(it.owner), 60)} : {})
 }));
}

function sanitizeLiveRef(raw) {
 if (!raw || typeof raw !== 'object') return null;
 const sourceRoomId = typeof raw.sourceRoomId === 'string' ? raw.sourceRoomId.slice(0, 80) : '';
 const sourcePageId = typeof raw.sourcePageId === 'string' ? raw.sourcePageId.slice(0, 80) : '';
 const sourceEntityId = typeof raw.sourceEntityId === 'string' ? raw.sourceEntityId.slice(0, 80) : '';
 if (!sourceRoomId || (!sourcePageId && !sourceEntityId)) return null;
 return {
  sourceTool: typeof raw.sourceTool === 'string' ? raw.sourceTool.slice(0, 24) : 'notes',
  sourceRoomId,
  sourcePageId,
  sourceBlockId: typeof raw.sourceBlockId === 'string' ? raw.sourceBlockId.slice(0, 80) : '',
  sourceEntityId,
  field: ['title', 'block', 'item', 'slide', 'table', 'checklist', 'entity'].includes(raw.field) ? raw.field : 'block',
  itemIndex: Math.max(0, Math.round(Number(raw.itemIndex) || 0))
 };
}

function sanitizeShortcut(raw) {
 if (!raw || typeof raw !== 'object') return null;
 const targetTool = typeof raw.targetTool === 'string' ? raw.targetTool.slice(0, 32) : 'notes';
 const targetRoomId = typeof raw.targetRoomId === 'string' ? raw.targetRoomId.slice(0, 80) : '';
 const sliceId = typeof raw.sliceId === 'string' ? raw.sliceId.slice(0, 80) : '';
 const label = clampText(safeStr(raw.label), 120);
 return {targetTool, targetRoomId, sliceId, label};
}

function sanitizeScreenPin(value) {
 if (!value || typeof value !== 'object') return null;
 return {
  x: Math.round(num(value.x, 24, 0, 8000)),
  y: Math.round(num(value.y, 72, 0, 8000)),
  w: Math.round(num(value.w, 220, 80, LIMITS.size)),
  h: Math.round(num(value.h, 160, 44, LIMITS.size))
 };
}

function noteFromInput(state, input, actor, at) {
 const kind = NOTE_KINDS.has(input.kind) ? input.kind : 'note';
 const defaultW =
  kind === 'qr'
   ? 210
   : kind === 'table'
     ? 440
     : kind === 'checklist'
       ? 300
       : kind === 'image'
         ? 280
         : kind === 'person' || kind === 'shortcut'
           ? 230
           : kind === 'heading'
             ? 360
             : kind === 'text'
               ? 280
               : kind === 'ticket'
                 ? 220
                 : input.shape === 'cloud'
                   ? 270
                   : input.shape === 'diamond'
                     ? 280
                     : 200;
 const defaultH =
  kind === 'qr'
   ? 250
   : kind === 'table'
     ? 240
     : kind === 'checklist'
       ? 230
       : kind === 'image'
         ? 220
         : kind === 'person' || kind === 'shortcut'
           ? 130
           : kind === 'heading'
             ? 60
             : kind === 'text'
               ? 96
               : kind === 'ticket'
                 ? 140
                 : input.shape === 'cloud'
                   ? 195
                   : input.shape === 'diamond'
                     ? 260
                     : 150;
 const w = num(input.w, defaultW, 80, LIMITS.size);
 const h = num(input.h, defaultH, 44, LIMITS.size);
 const x = num(input.x, 0);
 const y = num(input.y, 0);
 const screenPin = sanitizeScreenPin(input.screenPin);
 const assigned = colorFor(actor.id);
 const defaultColor = kind === 'heading' || kind === 'text' ? '#18181b' : kind === 'qr' ? 'tone:0' : assigned;
 const color = state.settings.colorMode === 'assigned' && actor.role !== 'admin' ? assigned : isColor(input.color) ? input.color.toLowerCase() : defaultColor;
 const tableData = kind === 'table' ? sanitizeBoardTable(input.headers, input.rows) : null;
 const checklistItems = kind === 'checklist' ? sanitizeBoardChecklist(input.items ?? input.checklist) : null;
 const imageUrl = kind === 'image' ? sanitizeImageUrl(input.imageUrl) : '';
 const shortcut = kind === 'shortcut' ? sanitizeShortcut(input.shortcut) : null;
 const summaryText =
  kind === 'table'
   ? (tableData.rows || [])
      .map(r => r.filter(Boolean).join(' · '))
      .filter(Boolean)
      .slice(0, 4)
      .join('\n')
   : kind === 'checklist'
     ? checklistItems
        .map(it => `${it.done ? '✅ ' : '☐ '}${it.text}`)
        .filter(Boolean)
        .slice(0, 5)
        .join('\n')
     : clampText(safeStr(input.text), LIMITS.text);
 return /** @type {Note} */ ({
  id: input.id,
  kind,
  title: clampText(safeStr(input.title), 120),
  text: clampText(summaryText, LIMITS.text),
  ...(tableData ? {headers: tableData.headers, rows: tableData.rows} : {}),
  ...(checklistItems ? {items: checklistItems} : {}),
  ...(imageUrl ? {imageUrl} : {}),
  ...(shortcut ? {shortcut} : {}),
  ...(kind === 'qr' && input.qrUrl ? {qrUrl: clampText(safeStr(input.qrUrl), 512)} : {}),
  ...(kind === 'qr' && input.qrCode ? {qrCode: clampText(safeStr(input.qrCode), 64)} : {}),
  ...(screenPin ? {screenPin} : {}),
  ...(kind === 'person'
   ? {
      personName: clampText(safeStr(input.personName || input.title), 120),
      personRole: clampText(safeStr(input.personRole), 120),
      personEmail: clampText(safeStr(input.personEmail), 160)
     }
   : {}),
  color,
  x,
  y,
  w,
  h,
  sectionId: screenPin ? null : sectionAt(state, x + w / 2, y + h / 2, input.tabId || 'tab_main'),
  authorId: actor.id,
  authorName: actor.name,
  coAuthors: [],
  contributorIds: [actor.id],
  createdAt: at,
  updatedAt: at,
  claimedBy: null,
  picks: [],
  points: {},
  reactions: {},
  comments: [],
  pinned: actor.role === 'admin' && input.pinned === true,
  hidden: Boolean(state.settings.ghost),
  cluster: null,
  tags: Array.isArray(input.tags) ? input.tags.slice(0, LIMITS.tags).map(t => clampText(t, 40)) : [],
  font: BOARD_FONTS.has(input.font) ? input.font : null,
  cardStyle: CARD_STYLES.has(input.cardStyle) ? input.cardStyle : 'solid',
  shape: NOTE_SHAPES.has(input.shape) ? input.shape : 'rect',
  collapsed: Boolean(input.collapsed),
  anonymous: Boolean(input.anonymous),
  ...(Number(input.pulseVotes) > 0 ? {pulseVotes: Math.round(Number(input.pulseVotes))} : {}),
  ...(input.budget !== undefined && input.budget !== null && input.budget !== '' && Number.isFinite(Number(input.budget))
   ? {budget: Number(input.budget)}
   : {}),
  ...(input.effort !== undefined && input.effort !== null && input.effort !== '' && Number.isFinite(Number(input.effort))
   ? {effort: Number(input.effort)}
   : {}),
  ...(input.overLimit ? {overLimit: true, limitBadge: clampText(safeStr(input.limitBadge || 'Över gräns'), 48)} : {}),
  ...(isId(input.tabId) && input.tabId !== 'tab_main' ? {tabId: input.tabId} : {}),
  ...(input.liveRef ? {liveRef: sanitizeLiveRef(input.liveRef)} : {}),
  ...(pruneItemMeta(input.meta) ? {meta: pruneItemMeta(input.meta)} : {})
 });
}

function sectionFromInput(input, existing) {
 const base = existing ?? {
  id: input.id,
  title: 'Sektion',
  hint: '',
  x: 0,
  y: 0,
  w: 600,
  h: 400,
  color: '#f1f3f5',
  pickLimit: null,
  locked: false,
  layout: 'free',
  autoGrow: true
 };
 return {
  ...base,
  title: input.title !== undefined ? clampText(input.title, LIMITS.title) : base.title,
  hint: input.hint !== undefined ? clampText(input.hint, 400) : base.hint,
  x: input.x !== undefined ? num(input.x, base.x) : base.x,
  y: input.y !== undefined ? num(input.y, base.y) : base.y,
  w: input.w !== undefined ? num(input.w, base.w, 120, LIMITS.coord) : base.w,
  h: input.h !== undefined ? num(input.h, base.h, 120, LIMITS.coord) : base.h,
  color: isColor(input.color) ? input.color : base.color,
  pickLimit: input.pickLimit === null ? null : input.pickLimit !== undefined ? num(input.pickLimit, 3, 0, 99) : base.pickLimit,
  locked: input.locked !== undefined ? Boolean(input.locked) : base.locked,
  layout: SECTION_LAYOUTS.has(input.layout) ? input.layout : (base.layout ?? 'free'),
  autoGrow: input.autoGrow !== undefined ? Boolean(input.autoGrow) : Boolean(base.autoGrow),
  stacked: input.stacked !== undefined ? Boolean(input.stacked) : Boolean(base.stacked),
  ...(input.budgetLimit !== undefined
   ? input.budgetLimit !== null && input.budgetLimit !== '' && Number.isFinite(Number(input.budgetLimit))
    ? {budgetLimit: Number(input.budgetLimit)}
    : {}
   : base.budgetLimit !== undefined
     ? {budgetLimit: base.budgetLimit}
     : {}),
  ...(input.overLimit !== undefined
   ? input.overLimit
    ? {overLimit: true, limitBadge: clampText(safeStr(input.limitBadge || 'Över gräns'), 48)}
    : {}
   : base.overLimit
     ? {overLimit: true, limitBadge: clampText(safeStr(base.limitBadge || 'Över gräns'), 48)}
     : {}),
  ...(isId(input.tabId) && input.tabId !== 'tab_main' ? {tabId: input.tabId} : base.tabId ? {tabId: base.tabId} : {})
 };
}

/** Ordna lappar i sektionen vid grid/compact-läge och/eller låt sektionen växa automatiskt. */
export function arrangeSection(state, sectionId) {
 const section = sectionId ? state.sections[sectionId] : null;
 if (!section || (section.layout === 'free' && !section.autoGrow)) return {state, touchedNotes: [], sectionChanged: false};
 const items = Object.values(state.notes)
  .filter(n => n.sectionId === sectionId && !n.pinned)
  .sort((a, b) => a.createdAt - b.createdAt || (a.id < b.id ? -1 : 1));
 if (!items.length) return {state, touchedNotes: [], sectionChanged: false};

 let notes = state.notes;
 const touchedNotes = [];
 const padX = 20;
 const topPad = section.hint ? 84 : 68;
 if (section.layout === 'grid' || section.layout === 'compact') {
  const gapX = section.layout === 'compact' ? -18 : 16;
  const gapY = section.layout === 'compact' ? -14 : 16;
  const maxX = section.x + Math.max(240, section.w - padX);
  let cx = section.x + padX;
  let cy = section.y + topPad;
  let rowH = 0;
  notes = {...state.notes};
  for (const n of items) {
   if (cx > section.x + padX && cx + n.w > maxX) {
    cx = section.x + padX;
    cy += Math.max(48, rowH + gapY);
    rowH = 0;
   }
   const nx = Math.round(cx);
   const ny = Math.round(cy);
   if (nx !== n.x || ny !== n.y) {
    notes[n.id] = {...n, x: nx, y: ny};
    touchedNotes.push(n.id);
   }
   cx += Math.max(140, n.w + gapX);
   rowH = Math.max(rowH, n.h);
  }
 }

 let sections = state.sections;
 let sectionChanged = false;
 if (section.autoGrow) {
  let maxBottom = section.y + section.h;
  for (const n of items) {
   const latest = notes[n.id];
   if (latest.y + latest.h + 28 > maxBottom) maxBottom = latest.y + latest.h + 28;
  }
  const neededH = Math.round(maxBottom - section.y);
  if (neededH > section.h) {
   sections = {...state.sections, [section.id]: {...section, h: neededH}};
   sectionChanged = true;
  }
 }
 if (!touchedNotes.length && !sectionChanged) return {state, touchedNotes: [], sectionChanged: false};
 return {state: {...state, notes, sections}, touchedNotes, sectionChanged};
}

/** Flyttar underliggande kort nedåt när en instruktionslapp eller rubrik skapas rakt ovanpå dem. */
export function pushDownUnderOverlay(state, overlayNote, gap = 16) {
 if (!overlayNote) return {state, touchedNotes: [], sectionChanged: false};
 const oLeft = overlayNote.x;
 const oRight = overlayNote.x + (overlayNote.w ?? 200);
 const oTop = overlayNote.y;
 const oBottom = overlayNote.y + (overlayNote.h ?? 110);
 const tabId = overlayNote.tabId || 'tab_main';
 const secId = overlayNote.sectionId || null;

 const candidates = Object.values(state.notes)
  .filter(n => n.id !== overlayNote.id && !n.pinned && (n.tabId || 'tab_main') === tabId && (!secId || n.sectionId === secId))
  .sort((a, b) => a.y - b.y || a.x - b.x);

 const notes = {...state.notes};
 const touchedNotes = [];
 const pushedBoxes = [{x: oLeft, y: oTop, w: overlayNote.w ?? 200, h: overlayNote.h ?? 110, bottom: oBottom}];

 for (const cand of candidates) {
  const nw = cand.w ?? 200;
  const nh = cand.h ?? 140;
  let curY = cand.y;
  let moved = false;
  for (const blocker of pushedBoxes) {
   const hOverlap = cand.x < blocker.x + blocker.w - 4 && cand.x + nw > blocker.x + 4;
   const vOverlap = curY < blocker.bottom + gap - 1 && curY + nh > blocker.y;
   if (hOverlap && vOverlap) {
    curY = Math.round(blocker.bottom + gap);
    moved = true;
   }
  }
  if (moved && curY !== cand.y) {
   notes[cand.id] = {...cand, y: curY};
   touchedNotes.push(cand.id);
   pushedBoxes.push({x: cand.x, y: curY, w: nw, h: nh, bottom: curY + nh});
  }
 }

 if (!touchedNotes.length) return {state, touchedNotes: [], sectionChanged: false};
 let nextState = {...state, notes};
 let sectionChanged = false;
 if (secId && nextState.sections[secId]?.autoGrow) {
  const sec = nextState.sections[secId];
  let maxB = sec.y + sec.h;
  for (const id of touchedNotes) {
   const nn = nextState.notes[id];
   if (nn.y + nn.h + 28 > maxB) maxB = nn.y + nn.h + 28;
  }
  if (maxB - sec.y > sec.h) {
   nextState = {...nextState, sections: {...nextState.sections, [secId]: {...sec, h: Math.round(maxB - sec.y)}}};
   sectionChanged = true;
  }
 }
 return {state: nextState, touchedNotes, sectionChanged};
}

/** Räkna om sektionstillhörighet för alla lappar (efter att en sektion flyttats eller tagits bort). */
function resection(state) {
 const notes = {};
 for (const n of Object.values(state.notes)) {
  if (n.screenPin) {
   notes[n.id] = n.sectionId ? {...n, sectionId: null} : n;
   continue;
  }
  const sectionId = sectionAt(state, n.x + n.w / 2, n.y + n.h / 2, n.tabId || 'tab_main');
  notes[n.id] = sectionId === n.sectionId ? n : {...n, sectionId};
 }
 return {...state, notes};
}

const SETTINGS_SCHEMA = {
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
 blurOthers: Boolean
};

/**
 * Alla operationer. Varje handler får (state, op, actor, at) och returnerar
 * {ok, state, touched} eller ett fel. Nya verktyg kan registrera egna med registerOp.
 * @type {Record<string, (state: BoardState, op: any, actor: Actor, at: number) => any>}
 */
const OPS = {
 'note.create'(state, op, actor, at) {
  if (!isId(op.id)) return fail('Ogiltigt id.');
  if (state.notes[op.id]) return fail('Lappen finns redan.');
  if (state.closedAt) return fail('Boardet är stängt.');
  if (actor.role !== 'admin') {
   if (state.settings.frozen) return fail('Facilitatorn har frusit boardet.');
   if (!state.settings.allowMemberCreate) return fail('Bara facilitatorn kan skapa lappar just nu.');
   const max = state.settings.maxNotesPerUser;
   if (max > 0 && Object.values(state.notes).filter(n => n.authorId === actor.id).length >= max) return fail(`Max ${max} lappar per person.`);
  }
  if (Object.keys(state.notes).length >= LIMITS.notes) return fail('Boardet är fullt.');
  const note = noteFromInput(state, op, actor, at);
  const section = note.sectionId ? state.sections[note.sectionId] : null;
  if (section?.locked && actor.role !== 'admin') return fail(`Sektionen ”${section.title}” är låst.`);
  let next = withNote(state, note);
  let pushedNotes = [];
  let pushedSecChanged = false;
  if (note.pinned || (note.kind === 'heading' && op.pushDown !== false)) {
   const pushed = pushDownUnderOverlay(next, note);
   next = pushed.state;
   pushedNotes = pushed.touchedNotes;
   pushedSecChanged = pushed.sectionChanged;
  }
  const arranged = arrangeSection(next, note.sectionId);
  next = arranged.state;
  return {
   ok: true,
   state: next,
   touched: {
    notes: [...new Set([note.id, ...pushedNotes, ...arranged.touchedNotes])],
    ...((arranged.sectionChanged || pushedSecChanged) && note.sectionId ? {sections: [note.sectionId]} : {})
   }
  };
 },

 'note.update'(state, op, actor, at) {
  const note = state.notes[op.id];
  if (!note) return fail('Lappen finns inte.');
  const allowed = canEdit(state, note, actor);
  if (!allowed.ok) return allowed;
  const p = op.patch ?? {};
  const next = {...note, updatedAt: at};
  if (p.title !== undefined) next.title = clampText(safeStr(p.title), 120);
  if (p.text !== undefined) next.text = clampText(safeStr(p.text), LIMITS.text);
  if (p.kind !== undefined && NOTE_KINDS.has(p.kind)) next.kind = p.kind;
  if (p.headers !== undefined || p.rows !== undefined || next.kind === 'table') {
   if (p.headers !== undefined || p.rows !== undefined || !Array.isArray(next.headers)) {
    const tbl = sanitizeBoardTable(p.headers ?? next.headers, p.rows ?? next.rows);
    next.headers = tbl.headers;
    next.rows = tbl.rows;
    if (p.text === undefined) {
     next.text = clampText(
      tbl.rows
       .map(r => r.filter(Boolean).join(' · '))
       .filter(Boolean)
       .slice(0, 4)
       .join('\n'),
      LIMITS.text
     );
    }
   }
  }
  if (p.items !== undefined || p.checklist !== undefined || (next.kind === 'checklist' && !Array.isArray(next.items))) {
   const items = sanitizeBoardChecklist(p.items ?? p.checklist ?? next.items);
   next.items = items;
   if (p.text === undefined) {
    next.text = clampText(
     items
      .map(it => `${it.done ? '✅ ' : '☐ '}${it.text}`)
      .filter(Boolean)
      .slice(0, 5)
      .join('\n'),
     LIMITS.text
    );
   }
  }
  if (p.color !== undefined && isColor(p.color) && (state.settings.colorMode === 'free' || actor.role === 'admin')) next.color = p.color.toLowerCase();
  if (p.x !== undefined) next.x = num(p.x, note.x);
  if (p.y !== undefined) next.y = num(p.y, note.y);
  if (p.w !== undefined) next.w = num(p.w, note.w, 80, LIMITS.size);
  if (p.h !== undefined) next.h = num(p.h, note.h, 44, LIMITS.size);
  if (p.tags !== undefined && Array.isArray(p.tags)) next.tags = p.tags.slice(0, LIMITS.tags).map(t => clampText(t, 40));
  if (p.font !== undefined) next.font = BOARD_FONTS.has(p.font) ? p.font : null;
  if (p.cardStyle !== undefined && CARD_STYLES.has(p.cardStyle)) next.cardStyle = p.cardStyle;
  if (p.shape !== undefined && NOTE_SHAPES.has(p.shape)) next.shape = p.shape;
  if (p.collapsed !== undefined) next.collapsed = Boolean(p.collapsed);
  if (p.anonymous !== undefined) next.anonymous = Boolean(p.anonymous);
  if (p.pinned !== undefined && actor.role === 'admin') next.pinned = Boolean(p.pinned);
  if ('screenPin' in p) next.screenPin = sanitizeScreenPin(p.screenPin);
  if ('budget' in p) {
   if (p.budget === null || p.budget === '') delete next.budget;
   else if (Number.isFinite(Number(p.budget))) next.budget = Number(p.budget);
  }
  if ('effort' in p) {
   if (p.effort === null || p.effort === '') delete next.effort;
   else if (Number.isFinite(Number(p.effort))) next.effort = Number(p.effort);
  }
  if ('claimedBy' in p) {
   next.claimedBy =
    p.claimedBy && typeof p.claimedBy === 'object' && safeStr(p.claimedBy.name).trim()
     ? {
        id: clampText(safeStr(p.claimedBy.id || p.claimedBy.name), 80),
        name: clampText(safeStr(p.claimedBy.name).trim(), 60),
        at: Number(p.claimedBy.at) || at
       }
     : null;
  }
  if ('overLimit' in p) {
   if (p.overLimit) {
    next.overLimit = true;
    next.limitBadge = clampText(safeStr(p.limitBadge || 'Över gräns'), 48);
   } else {
    delete next.overLimit;
    delete next.limitBadge;
   }
  }
  if ('meta' in p) {
   const pm = pruneItemMeta(p.meta);
   if (pm) next.meta = pm;
   else delete next.meta;
  }
  const contentTouched =
   p.title !== undefined ||
   p.text !== undefined ||
   p.items !== undefined ||
   p.checklist !== undefined ||
   p.headers !== undefined ||
   p.rows !== undefined ||
   p.kind !== undefined ||
   p.tags !== undefined;
  if (contentTouched && actor?.id) {
   next.contributorIds = [...new Set([...(Array.isArray(note.contributorIds) ? note.contributorIds : [note.authorId].filter(Boolean)), actor.id])];
   if (actor.name && actor.name !== next.authorName) {
    next.coAuthors = [...new Set([...(Array.isArray(note.coAuthors) ? note.coAuthors : []), actor.name])];
   }
  }
  const moved = p.x !== undefined || p.y !== undefined || p.w !== undefined || p.h !== undefined || 'screenPin' in p;
  if (next.screenPin) {
   next.sectionId = null;
  } else if (moved) {
   next.sectionId = sectionAt(state, next.x + next.w / 2, next.y + next.h / 2, next.tabId || 'tab_main');
   const target = next.sectionId ? state.sections[next.sectionId] : null;
   if (target?.locked && actor.role !== 'admin' && next.sectionId !== note.sectionId) return fail(`Sektionen ”${target.title}” är låst.`);
  }
  let nextState = withNote(state, next);
  const touchedNotes = [note.id];
  const touchedSections = [];
  if (moved) {
   for (const sid of new Set([note.sectionId, next.sectionId])) {
    if (!sid) continue;
    const arr = arrangeSection(nextState, sid);
    nextState = arr.state;
    touchedNotes.push(...arr.touchedNotes);
    if (arr.sectionChanged) touchedSections.push(sid);
   }
  }
  return {
   ok: true,
   state: nextState,
   touched: {notes: [...new Set(touchedNotes)], ...(touchedSections.length ? {sections: touchedSections} : {})}
  };
 },

 'note.delete'(state, op, actor) {
  const note = state.notes[op.id];
  if (!note) return fail('Lappen finns inte.');
  const allowed = canEdit(state, note, actor);
  if (!allowed.ok) return allowed;
  if (actor.role !== 'admin' && !state.settings.allowMemberDelete && note.authorId !== actor.id) return fail('Du kan bara ta bort egna lappar.');
  const notes = {...state.notes};
  delete notes[op.id];
  const clusters = state.clusters.map(c => (c.noteIds.includes(op.id) ? {...c, noteIds: c.noteIds.filter(id => id !== op.id)} : c));
  const connectors = {...(state.connectors ?? {})};
  const removedConnectors = [];
  for (const c of Object.values(connectors)) {
   if (c.fromId === op.id || c.toId === op.id) {
    delete connectors[c.id];
    removedConnectors.push(c.id);
   }
  }
  const settings = state.settings.spotlight?.noteId === op.id ? {...state.settings, spotlight: null} : state.settings;
  return {
   ok: true,
   state: {...state, notes, clusters, connectors, settings},
   touched: {
    notes: [op.id],
    clusters: true,
    ...(removedConnectors.length ? {connectors: removedConnectors} : {}),
    ...(settings !== state.settings ? {settings: true} : {})
   }
  };
 },

 'note.claim'(state, op, actor, at) {
  const note = state.notes[op.id];
  if (!note) return fail('Lappen finns inte.');
  const mode = state.settings.claimMode;
  if (mode === 'off' && actor.role !== 'admin') return fail('Claims är avstängda på det här boardet.');
  if (state.closedAt) return fail('Boardet är stängt.');
  if (note.claimedBy) return note.claimedBy.id === actor.id ? fail('Du har redan claimat lappen.') : fail(`${note.claimedBy.name} hann före!`);
  if (note.pinned && actor.role !== 'admin') return fail('Lappen är fastnålad av facilitatorn.');
  let notes = state.notes;
  const touched = [note.id];
  if (mode === 'single' && actor.role !== 'admin') {
   // Ett claim i taget: släpp det förra automatiskt.
   notes = {...notes};
   for (const n of Object.values(state.notes)) {
    if (n.claimedBy?.id === actor.id) {
     notes[n.id] = {...n, claimedBy: null};
     touched.push(n.id);
    }
   }
  } else if (state.settings.claimLimit > 0 && actor.role !== 'admin' && claimsOf(state, actor.id) >= state.settings.claimLimit) {
   return fail(`Du kan ha max ${state.settings.claimLimit} claims.`);
  }
  notes = {...notes, [note.id]: {...note, claimedBy: {id: actor.id, name: actor.name, at}, updatedAt: at}};
  return {ok: true, state: {...state, notes}, touched: {notes: touched}};
 },

 'note.release'(state, op, actor, at) {
  const note = state.notes[op.id];
  if (!note) return fail('Lappen finns inte.');
  if (!note.claimedBy) return fail('Lappen är inte claimad.');
  if (note.claimedBy.id !== actor.id && actor.role !== 'admin') return fail('Bara den som claimat eller facilitatorn kan släppa lappen.');
  return {ok: true, state: withNote(state, {...note, claimedBy: null, updatedAt: at}), touched: {notes: [note.id]}};
 },

 'note.pick'(state, op, actor) {
  const note = state.notes[op.id];
  if (!note) return fail('Lappen finns inte.');
  if (state.settings.pickMode === 'off') return fail('Röstning är inte aktiverad på det här boardet.');
  if (state.settings.ghost) return fail('Vänta tills lapparna är avslöjade.');
  if (state.closedAt) return fail('Boardet är stängt.');
  if (note.picks.includes(actor.id)) return fail('Du har redan röstat på den här.');
  const left = picksLeft(state, actor.id, note.sectionId);
  if (!left) {
   const where = state.settings.pickMode === 'section' ? ' i den här sektionen' : '';
   return fail(`Dina röster${where} är slut – ta tillbaka en röst först.`);
  }
  return {ok: true, state: withNote(state, {...note, picks: [...note.picks, actor.id]}), touched: {notes: [note.id]}};
 },

 'note.unpick'(state, op, actor) {
  const note = state.notes[op.id];
  if (!note) return fail('Lappen finns inte.');
  if (!note.picks.includes(actor.id)) return fail('Du har inte röstat på den här.');
  if (state.closedAt) return fail('Boardet är stängt.');
  return {ok: true, state: withNote(state, {...note, picks: note.picks.filter(p => p !== actor.id)}), touched: {notes: [note.id]}};
 },

 'note.points.set'(state, op, actor) {
  const note = state.notes[op.id];
  if (!note) return fail('Lappen finns inte.');
  if (state.settings.pickMode !== 'points') return fail('100-poängsläge är inte aktivt.');
  if (state.settings.ghost) return fail('Vänta tills lapparna är avslöjade.');
  if (state.closedAt) return fail('Boardet är stängt.');
  const pts = Math.max(0, Math.round(Number(op.points) || 0));
  const currentPts = Number(note.points?.[actor.id]) || 0;
  const remaining = pointsLeft(state, actor.id) ?? 0;
  if (pts - currentPts > remaining) return fail(`Det räcker inte (${remaining} p kvar av ${state.settings.pointBudget ?? 100}).`);
  const nextPoints = {...(note.points ?? {})};
  if (pts === 0) delete nextPoints[actor.id];
  else nextPoints[actor.id] = pts;
  return {ok: true, state: withNote(state, {...note, points: nextPoints}), touched: {notes: [note.id]}};
 },

 'note.merge'(state, op, actor, at) {
  const keep = state.notes[op.keepId ?? op.targetId];
  const drop = state.notes[op.dropId ?? op.sourceId];
  if (!keep || !drop || keep.id === drop.id) return fail('Välj två olika lappar att slå ihop.');
  if (state.closedAt) return fail('Boardet är stängt.');
  if (actor.role !== 'admin' && actor.id !== keep.authorId && actor.id !== drop.authorId) {
   return fail('Bara facilitatorn eller en av författarna kan slå ihop lapparna.');
  }
  const keepText = keep.text.trim();
  const dropText = drop.text.trim();
  let mergedText = keep.text;
  const suppliedText = op.text ?? op.mergedText;
  if (typeof suppliedText === 'string' && suppliedText.trim()) {
   mergedText = clampText(suppliedText, LIMITS.text);
  } else if (dropText && keepText.toLowerCase() !== dropText.toLowerCase() && !keepText.toLowerCase().includes(dropText.toLowerCase())) {
   mergedText = clampText(keepText ? `${keepText}\n— ${dropText}` : dropText, LIMITS.text);
  }
  const coAuthors = [...new Set([keep.authorName, ...(keep.coAuthors ?? []), drop.authorName, ...(drop.coAuthors ?? [])])];
  const picks = [...new Set([...(keep.picks ?? []), ...(drop.picks ?? [])])];
  const points = {...(keep.points ?? {})};
  for (const [uid, val] of Object.entries(drop.points ?? {})) points[uid] = (points[uid] ?? 0) + (Number(val) || 0);
  const reactions = {...(keep.reactions ?? {})};
  for (const [em, users] of Object.entries(drop.reactions ?? {})) {
   reactions[em] = [...new Set([...(reactions[em] ?? []), ...users])];
  }
  const comments = [...(keep.comments ?? []), ...(drop.comments ?? [])].sort((a, b) => a.createdAt - b.createdAt);
  const mergedMeta = mergeItemMetaList([keep.meta, drop.meta]);
  const notes = {...state.notes};
  delete notes[drop.id];
  notes[keep.id] = {
   ...keep,
   text: mergedText,
   coAuthors,
   picks,
   points,
   reactions,
   comments,
   ...(mergedMeta ? {meta: mergedMeta} : {}),
   claimedBy: keep.claimedBy ?? drop.claimedBy ?? null,
   updatedAt: at
  };
  const connectors = {...(state.connectors ?? {})};
  const touchedConnectors = [];
  const seenPairs = new Set();
  for (const c of Object.values(connectors)) {
   const fromId = c.fromId === drop.id ? keep.id : c.fromId;
   const toId = c.toId === drop.id ? keep.id : c.toId;
   const pairKey = `${fromId}->${toId}`;
   if (fromId === toId || seenPairs.has(pairKey)) {
    delete connectors[c.id];
    touchedConnectors.push(c.id);
    continue;
   }
   seenPairs.add(pairKey);
   if (fromId !== c.fromId || toId !== c.toId) {
    connectors[c.id] = {...c, fromId, toId};
    touchedConnectors.push(c.id);
   }
  }
  const clusters = state.clusters.map(c => ({
   ...c,
   noteIds: [...new Set(c.noteIds.map(nid => (nid === drop.id ? keep.id : nid)))]
  }));
  let next = {...state, notes, connectors, clusters};
  const arranged = arrangeSection(next, keep.sectionId);
  next = arranged.state;
  return {
   ok: true,
   state: next,
   touched: {
    notes: [...new Set([keep.id, drop.id, ...arranged.touchedNotes])],
    ...(touchedConnectors.length ? {connectors: touchedConnectors} : {}),
    clusters: true
   }
  };
 },

 'note.react'(state, op, actor) {
  const note = state.notes[op.id];
  if (!note) return fail('Lappen finns inte.');
  const current = note.reactions[op.emoji] ?? [];
  if (!REACTIONS.includes(op.emoji) && !current.includes(actor.id)) return fail('Okänd reaktion.');
  const nextList = current.includes(actor.id) ? current.filter(id => id !== actor.id) : [...current, actor.id];
  const reactions = {...note.reactions, [op.emoji]: nextList};
  if (!nextList.length) delete reactions[op.emoji];
  return {ok: true, state: withNote(state, {...note, reactions}), touched: {notes: [note.id]}};
 },

 'note.comment.add'(state, op, actor, at) {
  const note = state.notes[op.id];
  if (!note) return fail('Lappen finns inte.');
  if (state.closedAt) return fail('Boardet är stängt.');
  if (note.hidden && note.authorId !== actor.id) return fail('Vänta tills lappen är avslöjad.');
  const text = clampText(op.text, 600).trim();
  if (!text) return fail('Skriv en kommentar.');
  const comments = note.comments ?? [];
  if (comments.length >= 100) return fail('Max 100 kommentarer per lapp.');
  const id = isId(op.commentId) ? op.commentId : newId('cm');
  if (comments.some(c => c.id === id)) return fail('Kommentaren finns redan.');
  const visibility = ['all', 'author', 'private'].includes(op.visibility) ? op.visibility : 'all';
  const comment = {id, authorId: actor.id, authorName: actor.name, text, visibility, createdAt: at};
  return {ok: true, state: withNote(state, {...note, comments: [...comments, comment]}), touched: {notes: [note.id]}};
 },

 'note.comment.delete'(state, op, actor) {
  const note = state.notes[op.id];
  if (!note) return fail('Lappen finns inte.');
  const comments = note.comments ?? [];
  const target = comments.find(c => c.id === op.commentId);
  if (!target) return fail('Kommentaren finns inte.');
  if (target.authorId !== actor.id && !(actor.role === 'admin' && target.visibility !== 'private')) {
   return fail('Du får bara ta bort egna kommentarer.');
  }
  return {
   ok: true,
   state: withNote(state, {...note, comments: comments.filter(c => c.id !== op.commentId)}),
   touched: {notes: [note.id]}
  };
 },

 'section.create'(state, op, actor) {
  if (actor.role !== 'admin') return fail('Bara facilitatorn kan skapa sektioner.');
  if (!isId(op.id) || state.sections[op.id]) return fail('Ogiltigt sektions-id.');
  if (Object.keys(state.sections).length >= LIMITS.sections) return fail('För många sektioner.');
  const next = resection({...state, sections: {...state.sections, [op.id]: sectionFromInput(op, null)}});
  return {ok: true, state: next, touched: {sections: [op.id], notes: changedNotes(state, next)}};
 },

 'section.update'(state, op, actor) {
  if (actor.role !== 'admin') return fail('Bara facilitatorn kan ändra sektioner.');
  const section = state.sections[op.id];
  if (!section) return fail('Sektionen finns inte.');
  const updated = sectionFromInput(op.patch ?? {}, section);
  let next = {...state, sections: {...state.sections, [op.id]: updated}};
  // Flyttas sektionen följer dess lappar med, som på en riktig whiteboard.
  const dx = updated.x - section.x;
  const dy = updated.y - section.y;
  if ((dx || dy) && op.carry !== false) {
   const notes = {...next.notes};
   for (const n of Object.values(next.notes)) if (n.sectionId === op.id) notes[n.id] = {...n, x: n.x + dx, y: n.y + dy};
   next = {...next, notes};
  }
  next = resection(next);
  const arranged = arrangeSection(next, op.id);
  next = arranged.state;
  return {ok: true, state: next, touched: {sections: [op.id], notes: [...new Set([...changedNotes(state, next), ...arranged.touchedNotes])]}};
 },

 'section.delete'(state, op, actor) {
  if (actor.role !== 'admin') return fail('Bara facilitatorn kan ta bort sektioner.');
  if (!state.sections[op.id]) return fail('Sektionen finns inte.');
  const sections = {...state.sections};
  delete sections[op.id];
  let next = {...state, sections};
  if (op.withNotes) {
   const notes = {...next.notes};
   for (const n of Object.values(next.notes)) if (n.sectionId === op.id) delete notes[n.id];
   next = {...next, notes};
  }
  next = resection(next);
  const connectors = {...(state.connectors ?? {})};
  const removedConnectors = [];
  const stillExists = id => Boolean(next.notes[id] || next.sections[id] || next.embeds?.[id] || next.checkins?.[id]);
  for (const c of Object.values(connectors)) {
   if (c.fromId === op.id || c.toId === op.id || !stillExists(c.fromId) || !stillExists(c.toId)) {
    delete connectors[c.id];
    removedConnectors.push(c.id);
   }
  }
  next = {...next, connectors};
  return {
   ok: true,
   state: next,
   touched: {sections: [op.id], notes: changedNotes(state, next), ...(removedConnectors.length ? {connectors: removedConnectors} : {})}
  };
 },

 'connector.create'(state, op, actor) {
  if (!isId(op.id)) return fail('Ogiltigt kopplings-id.');
  const existing = state.connectors ?? {};
  if (existing[op.id]) return fail('Kopplingen finns redan.');
  if (state.closedAt) return fail('Boardet är stängt.');
  if (actor.role !== 'admin' && state.settings.frozen) return fail('Facilitatorn har frusit boardet.');
  if (Object.keys(existing).length >= LIMITS.connectors) return fail('För många kopplingar.');
  const exists = id => Boolean(state.notes[id] || state.sections[id] || state.embeds?.[id] || state.checkins?.[id]);
  if (!isId(op.fromId) || !isId(op.toId) || op.fromId === op.toId || !exists(op.fromId) || !exists(op.toId)) {
   return fail('Välj två olika objekt att koppla ihop.');
  }
  const connector = {
   id: op.id,
   fromId: op.fromId,
   toId: op.toId,
   routing: op.routing === 'straight' ? 'straight' : 'step',
   directed: op.directed !== false,
   label: clampText(op.label ?? '', 60),
   color: isColor(op.color) ? op.color.toLowerCase() : ''
  };
  return {ok: true, state: {...state, connectors: {...existing, [op.id]: connector}}, touched: {connectors: [op.id]}};
 },

 'connector.update'(state, op, actor) {
  const existing = state.connectors ?? {};
  const c = existing[op.id];
  if (!c) return fail('Kopplingen finns inte.');
  if (state.closedAt) return fail('Boardet är stängt.');
  if (actor.role !== 'admin' && state.settings.frozen) return fail('Facilitatorn har frusit boardet.');
  const p = op.patch ?? {};
  const next = {...c};
  if (p.routing === 'straight' || p.routing === 'step') next.routing = p.routing;
  if (p.directed !== undefined) next.directed = Boolean(p.directed);
  if (p.label !== undefined) next.label = clampText(p.label, 60);
  if (p.color !== undefined) next.color = isColor(p.color) ? p.color.toLowerCase() : '';
  if (p.flip) {
   next.fromId = c.toId;
   next.toId = c.fromId;
  }
  return {ok: true, state: {...state, connectors: {...existing, [c.id]: next}}, touched: {connectors: [c.id]}};
 },

 'connector.delete'(state, op, actor) {
  const existing = state.connectors ?? {};
  if (!existing[op.id]) return fail('Kopplingen finns inte.');
  if (state.closedAt) return fail('Boardet är stängt.');
  if (actor.role !== 'admin' && state.settings.frozen) return fail('Facilitatorn har frusit boardet.');
  const connectors = {...existing};
  delete connectors[op.id];
  return {ok: true, state: {...state, connectors}, touched: {connectors: [op.id]}};
 },

 'board.title'(state, op, actor) {
  if (actor.role !== 'admin') return fail('Bara facilitatorn kan byta namn.');
  return {ok: true, state: {...state, title: clampText(op.title, LIMITS.title) || state.title}, touched: {meta: true}};
 },

 'board.settings'(state, op, actor) {
  if (actor.role !== 'admin') return fail('Bara facilitatorn kan ändra inställningar.');
  const settings = {...state.settings};
  for (const [key, value] of Object.entries(op.patch ?? {})) {
   const parse = SETTINGS_SCHEMA[key];
   if (!parse) continue;
   const parsed = parse(value);
   if (parsed !== undefined) settings[key] = parsed;
  }
  // Inställningar kan ändra vad varje deltagare får se (blinda picks), så skicka hela vyn.
  return {ok: true, state: {...state, settings}, touched: {all: true}};
 },

 'round.ghost'(state, op, actor, at) {
  if (actor.role !== 'admin') return fail('Bara facilitatorn styr rundor.');
  if (state.settings.ghost) return fail('En tyst runda pågår redan.');
  const seconds = num(op.seconds, 0, 0, 3600);
  const ghost = {startedAt: at, endsAt: seconds ? at + seconds * 1000 : null};
  return {ok: true, state: {...state, settings: {...state.settings, ghost}}, touched: {settings: true}};
 },

 'round.reveal'(state, _op, actor) {
  if (actor.role !== 'admin' && actor.id !== 'system') return fail('Bara facilitatorn kan avslöja.');
  if (!state.settings.ghost) return fail('Ingen tyst runda pågår.');
  const notes = {...state.notes};
  const touched = [];
  for (const n of Object.values(state.notes)) {
   if (n.hidden) {
    notes[n.id] = {...n, hidden: false};
    touched.push(n.id);
   }
  }
  return {ok: true, state: {...state, notes, settings: {...state.settings, ghost: null}}, touched: {all: true, reveal: true, revealed: touched}};
 },

 'timer.start'(state, op, actor, at) {
  if (actor.role !== 'admin') return fail('Bara facilitatorn styr timern.');
  const seconds = num(op.seconds, 180, 5, 3600);
  const label = clampText(op.label ?? '', 60);
  const timer = {startedAt: at, endsAt: at + seconds * 1000, duration: seconds, ...(label ? {label} : {})};
  return {ok: true, state: {...state, settings: {...state.settings, timer}}, touched: {settings: true}};
 },

 'timer.add'(state, op, actor, at) {
  if (actor.role !== 'admin') return fail('Bara facilitatorn styr timern.');
  const current = state.settings.timer;
  if (!current) return fail('Ingen timer pågår.');
  const delta = num(op.seconds, 60, -3600, 3600);
  const endsAt = Math.max(at + 1000, current.endsAt + delta * 1000);
  const duration = Math.max(5, Math.round((endsAt - current.startedAt) / 1000));
  const timer = {...current, endsAt, duration};
  return {ok: true, state: {...state, settings: {...state.settings, timer}}, touched: {settings: true}};
 },

 'timer.stop'(state, op, actor) {
  if (actor.role !== 'admin' && actor.id !== 'system') return fail('Bara facilitatorn styr timern.');
  if (!state.settings.timer) return fail('Ingen timer pågår.');
  return {
   ok: true,
   state: {...state, settings: {...state.settings, timer: null}},
   touched: {settings: true, ...(op.expired ? {timerDone: true} : {})}
  };
 },

 'phase.set'(state, op, actor, at) {
  if (actor.role !== 'admin') return fail('Bara facilitatorn styr körschemat.');
  let nextSettings = {...state.settings};
  if (op.phase === null) {
   nextSettings.phase = null;
  } else {
   const steps = Array.isArray(op.phase?.steps)
    ? op.phase.steps
       .slice(0, 12)
       .map(s => clampText(s, 60))
       .filter(Boolean)
    : [];
   if (!steps.length) return fail('Körschemat saknar steg.');
   const index = num(op.phase?.index, 0, 0, steps.length - 1);
   nextSettings.phase = {index, steps};
  }
  let nextState = {...state, settings: nextSettings};
  if (op.settingsPatch && typeof op.settingsPatch === 'object') {
   nextState = OPS['board.settings'](nextState, {patch: op.settingsPatch}, actor, at).state;
  }
  return {ok: true, state: nextState, touched: {all: true}};
 },

 'spotlight.set'(state, op, actor, at) {
  if (actor.role !== 'admin') return fail('Bara facilitatorn styr Spotlight.');
  if (!op.noteId) {
   return {ok: true, state: {...state, settings: {...state.settings, spotlight: null}}, touched: {settings: true}};
  }
  if (!state.notes[op.noteId]) return fail('Lappen finns inte.');
  const spotlight = {noteId: op.noteId, startedAt: at};
  return {ok: true, state: {...state, settings: {...state.settings, spotlight}}, touched: {settings: true}};
 },

 'timepoll.start'(state, op, actor, at) {
  if (actor.role !== 'admin' && actor.id !== 'system') return fail('Bara facilitatorn startar omröstning.');
  const seconds = num(op.seconds, 10, 5, 30);
  const timePoll = {startedAt: at, endsAt: at + seconds * 1000, votes: {}};
  return {ok: true, state: {...state, settings: {...state.settings, timePoll}}, touched: {settings: true}};
 },

 'timepoll.vote'(state, op, actor) {
  const poll = state.settings.timePoll;
  if (!poll) return fail('Ingen tidsomröstning pågår.');
  if (op.choice !== 'more' && op.choice !== 'next') return fail('Ogiltigt val.');
  const timePoll = {...poll, votes: {...poll.votes, [actor.id]: op.choice}};
  return {ok: true, state: {...state, settings: {...state.settings, timePoll}}, touched: {settings: true}};
 },

 'timepoll.close'(state, op, actor, at) {
  if (actor.role !== 'admin' && actor.id !== 'system') return fail('Bara facilitatorn avslutar omröstningen.');
  const poll = state.settings.timePoll;
  if (!poll) return fail('Ingen tidsomröstning pågår.');
  let moreVotes = 0;
  let nextVotes = 0;
  for (const v of Object.values(poll.votes ?? {})) {
   if (v === 'more') moreVotes++;
   else if (v === 'next') nextVotes++;
  }
  let timer = state.settings.timer;
  if (op.applyWinner && moreVotes > nextVotes) {
   timer = {startedAt: at, endsAt: at + 120_000, duration: 120};
  }
  return {ok: true, state: {...state, settings: {...state.settings, timePoll: null, timer}}, touched: {settings: true}};
 },

 // Konkret resultat av magnetsortering (räknas fram i servern via expand).
 'notes.arrange'(state, op, actor, at) {
  if (actor.role !== 'admin') return fail('Bara facilitatorn kan sortera om boardet.');
  const notes = {...state.notes};
  const touched = [];
  for (const m of Array.isArray(op.moves) ? op.moves : []) {
   const n = notes[m.id];
   if (!n) continue;
   const x = num(m.x, n.x);
   const y = num(m.y, n.y);
   notes[n.id] = {...n, x, y, cluster: m.cluster ?? null, updatedAt: at};
   touched.push(n.id);
  }
  const toCluster = c => ({
   id: String(c.id),
   label: clampText(c.label, 80),
   x: num(c.x, 0),
   y: num(c.y, 0),
   noteIds: (c.noteIds ?? []).filter(id => notes[id]),
   keywords: (c.keywords ?? []).slice(0, 6)
  });
  const clusters = Array.isArray(op.clusters) ? op.clusters.slice(0, 100).map(toCluster) : state.clusters;
  const next = resection({...state, notes, clusters});
  return {ok: true, state: next, touched: {notes: [...new Set([...touched, ...changedNotes(state, next)])], clusters: true}};
 },

 // Magnetsortering räknas fram både här (optimistiskt/värdadaptrar) och via serverns expand.
 'magnet.run'(state, op, actor, at) {
  if (actor.role !== 'admin') return fail('Bara facilitatorn kan använda magneterna.');
  if (state.settings.ghost) return fail('Avslöja lapparna innan du sorterar.');
  const movable = Object.values(state.notes).filter(n => !n.pinned && !n.screenPin && n.kind !== 'heading' && n.kind !== 'text' && String(n.text ?? '').trim());
  const groups = op.sectionId ? [op.sectionId] : [...new Set(movable.map(n => n.sectionId))];
  let nextState = state;
  const moves = [];
  const placed = [];
  const sectionsAll = Object.values(state.sections);
  const touchedSections = [];
  for (const sectionId of groups) {
   const scope = movable.filter(n => n.sectionId === sectionId).slice(0, 800);
   if (scope.length < 2) continue;
   const section = sectionId ? nextState.sections[sectionId] : null;
   const area = section
    ? {x: section.x + 24, y: section.y + 72, width: section.w - 48}
    : sectionsAll.length
      ? {
         x: Math.max(...sectionsAll.map(sec => sec.x + sec.w)) + 160,
         y: Math.min(...sectionsAll.map(sec => sec.y)),
         width: Math.max(900, Math.sqrt(scope.length) * 480)
        }
      : {x: Math.min(...scope.map(n => n.x)), y: Math.min(...scope.map(n => n.y)), width: Math.max(1600, Math.sqrt(scope.length) * 520)};
   const layout = layoutClusters(scope, clusterNotes(scope, {threshold: op.threshold ?? 0.1}), area);
   moves.push(...layout.moves.map(m => ({...m, cluster: `${sectionId ?? 'free'}-${m.cluster}`})));
   placed.push(...layout.clusters.map(c => ({...c, id: `${sectionId ?? 'free'}-${c.id}`})));
   if (section && layout.height + 96 > section.h) {
    nextState = {
     ...nextState,
     sections: {...nextState.sections, [section.id]: {...section, h: num(layout.height + 120, section.h, 120, LIMITS.coord)}}
    };
    touchedSections.push(section.id);
   }
  }
  if (!moves.length) return {ok: true, state, touched: {}};
  const arranged = OPS['notes.arrange'](nextState, {moves, clusters: placed}, actor, at);
  if (!arranged.ok) return arranged;
  return {
   ok: true,
   state: arranged.state,
   touched: {
    ...arranged.touched,
    ...(touchedSections.length ? {sections: [...new Set([...(arranged.touched?.sections ?? []), ...touchedSections])]} : {})
   }
  };
 },

 'clusters.clear'(state, _op, actor) {
  if (actor.role !== 'admin') return fail('Bara facilitatorn kan rensa grupper.');
  const notes = {...state.notes};
  for (const n of Object.values(notes)) if (n.cluster) notes[n.id] = {...n, cluster: null};
  return {ok: true, state: {...state, notes, clusters: []}, touched: {notes: changedNotes(state, {...state, notes}), clusters: true}};
 },

 // Laddar en hel mall (sektioner, lappar, inställningar). Ersätter eller lägger till.
 'board.load'(state, op, actor, at) {
  if (actor.role !== 'admin') return fail('Bara facilitatorn kan ladda mallar.');
  const tpl = op.template ?? {};
  let next = op.replace
   ? {
      ...state,
      sections: {},
      notes: {},
      connectors: {},
      clusters: [],
      liveWidgets: tpl.liveWidgets && typeof tpl.liveWidgets === 'object' && !Array.isArray(tpl.liveWidgets) ? tpl.liveWidgets : {}
     }
   : state;
  const offsetX = num(op.offsetX, 0);
  const offsetY = num(op.offsetY, 0);
  const sections = {...next.sections};
  for (const s of (tpl.sections ?? []).slice(0, LIMITS.sections)) {
   if (!isId(s.id)) continue;
   sections[s.id] = sectionFromInput({...s, x: (s.x ?? 0) + offsetX, y: (s.y ?? 0) + offsetY}, null);
  }
  next = {...next, sections};
  const notes = {...next.notes};
  for (const raw of (tpl.notes ?? []).slice(0, LIMITS.notes)) {
   if (!isId(raw.id) || notes[raw.id]) continue;
   const note = noteFromInput(next, {...raw, x: (raw.x ?? 0) + offsetX, y: (raw.y ?? 0) + offsetY}, actor, at);
   notes[note.id] = {...note, pinned: raw.pinned === true, hidden: false};
  }
  next = {...next, notes};
  if (tpl.settings) next = OPS['board.settings'](next, {patch: tpl.settings}, actor, at).state;
  if (tpl.title && op.replace) next = {...next, title: clampText(tpl.title, LIMITS.title)};
  return {ok: true, state: next, touched: {all: true}};
 },

 'board.close'(state, op, actor, at) {
  if (actor.role !== 'admin') return fail('Bara facilitatorn kan stänga boardet.');
  return {ok: true, state: {...state, closedAt: op.reopen ? null : at}, touched: {meta: true}};
 },

 'checkin.create'(state, op, actor) {
  if (actor.role !== 'admin') return fail('Bara facilitatorn kan skapa incheckning.');
  const id = isId(op.id) ? op.id : `chk_${state.seq}`;
  const kind = op.kind === 'matrix' ? 'matrix' : 'scale';
  const checkins = {...(state.checkins ?? {})};
  if (Object.keys(checkins).length >= 12) return fail('Max 12 incheckningsytor per board.');
  checkins[id] = {
   id,
   kind,
   title: clampText(op.title || op.prompt || (kind === 'matrix' ? '2×2 Check-in' : 'Ställ er på linjen'), 100),
   leftLabel: clampText(op.leftLabel ?? op.xLabel ?? (kind === 'matrix' ? 'Låg insats' : 'Instämmer inte'), 40),
   rightLabel: clampText(op.rightLabel ?? (kind === 'matrix' ? 'Hög insats' : 'Instämmer helt'), 40),
   topLabel: clampText(op.topLabel ?? op.yLabel ?? (kind === 'matrix' ? 'Stor effekt' : ''), 40),
   bottomLabel: clampText(op.bottomLabel ?? (kind === 'matrix' ? 'Liten effekt' : ''), 40),
   x: num(op.x, 0),
   y: num(op.y, 0),
   w: num(op.w, kind === 'matrix' ? 440 : 520, 240, 2000),
   h: num(op.h, kind === 'matrix' ? 380 : 170, 120, 2000),
   marks: {},
   ...(isId(op.tabId) && op.tabId !== 'tab_main' ? {tabId: op.tabId} : {})
  };
  return {ok: true, state: {...state, checkins}, touched: {checkins: [id]}};
 },

 'checkin.update'(state, op, actor) {
  const existing = (state.checkins ?? {})[op.id];
  if (!existing) return fail('Incheckningen finns inte.');
  if (state.closedAt && actor.role !== 'admin') return fail('Boardet är stängt.');
  const p = op.patch ?? {};
  const next = {
   ...existing,
   ...(p.x !== undefined ? {x: num(p.x, existing.x)} : {}),
   ...(p.y !== undefined ? {y: num(p.y, existing.y)} : {}),
   ...(p.w !== undefined ? {w: num(p.w, existing.w, 200, 2000)} : {}),
   ...(p.h !== undefined ? {h: num(p.h, existing.h, 120, 2000)} : {})
  };
  return {ok: true, state: {...state, checkins: {...(state.checkins ?? {}), [op.id]: next}}, touched: {checkins: [op.id]}};
 },

 'checkin.move'(state, op, actor, at) {
  const existing = (state.checkins ?? {})[op.id];
  if (!existing) return fail('Incheckningen finns inte.');
  if (state.closedAt) return fail('Boardet är stängt.');
  const rawX = op.nx ?? op.x;
  const rawY = op.ny ?? op.y;
  const nx = Math.min(0.96, Math.max(0.04, Number(rawX) || 0.5));
  const ny = existing.kind === 'scale' ? 0.5 : Math.min(0.94, Math.max(0.06, Number(rawY) || 0.5));
  const updated = {
   ...existing,
   marks: {
    ...(existing.marks ?? {}),
    [actor.id]: {
     nx: Math.round(nx * 1000) / 1000,
     ny: Math.round(ny * 1000) / 1000,
     name: actor.name,
     color: actor.color ?? colorFor(actor.id, CURSOR_COLORS),
     at
    }
   }
  };
  return {ok: true, state: {...state, checkins: {...(state.checkins ?? {}), [op.id]: updated}}, touched: {checkins: [op.id]}};
 },

 'checkin.delete'(state, op, actor) {
  if (actor.role !== 'admin') return fail('Bara facilitatorn kan ta bort incheckning.');
  const checkins = {...(state.checkins ?? {})};
  if (!checkins[op.id]) return fail('Incheckningen finns inte.');
  delete checkins[op.id];
  return {ok: true, state: {...state, checkins}, touched: {checkins: [op.id]}};
 },

 'capsule.create'(state, op, actor, at) {
  if (actor.role !== 'admin') return fail('Bara facilitatorn kan lägga in tidskapsel.');
  const raw = Array.isArray(op.items) ? op.items.slice(0, 30) : [];
  const items = raw
   .map((item, i) => ({
    id: isId(item?.id) ? item.id : `ci_${i}`,
    text: clampText(typeof item === 'string' ? item : (item?.text ?? ''), 240).trim(),
    ownerName: clampText(typeof item === 'string' ? '' : (item?.ownerName ?? ''), 60),
    status: 'open'
   }))
   .filter(it => it.text);
  if (!items.length) return fail('Tidskapseln saknar punkter.');
  const capsule = {
   id: isId(op.id) ? op.id : `cap_${state.seq}`,
   sourceTitle: clampText(op.sourceTitle ?? op.title ?? 'Förra sessionen', 100),
   fromBoardId: typeof op.fromBoardId === 'string' ? op.fromBoardId : null,
   createdAt: at,
   opened: Boolean(op.opened),
   items
  };
  return {ok: true, state: {...state, capsule}, touched: {capsule: true}};
 },

 'capsule.open'(state, _op, actor) {
  if (actor.role !== 'admin') return fail('Bara facilitatorn öppnar tidskapseln.');
  if (!state.capsule) return fail('Ingen tidskapsel finns.');
  return {ok: true, state: {...state, capsule: {...state.capsule, opened: true}}, touched: {capsule: true}};
 },

 'capsule.item'(state, op, actor, at) {
  const cap = state.capsule;
  if (!cap || !cap.opened) return fail('Öppna tidskapseln först.');
  if (state.closedAt && actor.role !== 'admin') return fail('Boardet är stängt.');
  const idx = cap.items.findIndex(it => it.id === op.itemId);
  if (idx < 0) return fail('Punkten finns inte.');
  const item = cap.items[idx];
  const status = ['open', 'done', 'moved'].includes(op.status) ? op.status : op.done === false ? 'open' : 'done';
  if (status === 'moved' && actor.role !== 'admin') return fail('Bara facilitatorn flyttar punkter till boardet.');
  let nextState = state;
  let movedNoteId = item.movedNoteId;
  const touchedNotes = [];
  if (status === 'moved' && !movedNoteId) {
   const noteId = isId(op.noteId) ? op.noteId : `ncap_${item.id}`;
   const created = noteFromInput(
    nextState,
    {
     id: noteId,
     kind: 'ticket',
     title: 'Från förra mötet',
     text: item.ownerName ? `${item.text} (${item.ownerName})` : item.text,
     x: num(op.x, -340),
     y: num(op.y, 160 + idx * 150),
     w: 230,
     h: 140,
     color: '#ffd8a8'
    },
    actor,
    at
   );
   nextState = withNote(nextState, {...created, hidden: false});
   movedNoteId = noteId;
   touchedNotes.push(noteId);
  }
  const items = cap.items.map((it, i) => (i === idx ? {...it, status, ...(movedNoteId ? {movedNoteId} : {})} : it));
  return {
   ok: true,
   state: {...nextState, capsule: {...cap, items}},
   touched: {capsule: true, ...(touchedNotes.length ? {notes: touchedNotes} : {})}
  };
 },

 'embed.create'(state, op, actor, at) {
  if (state.closedAt && actor.role !== 'admin') return fail('Boardet är stängt.');
  const embeds = {...(state.embeds ?? {})};
  if (Object.keys(embeds).length >= 24) return fail('Max 24 inbäddningar per board.');
  const id = isId(op.id) && !embeds[op.id] ? op.id : `emb_${state.seq + 1}`;
  if (embeds[id]) return fail('Inbäddningens id används redan.');
  const vis = ['org', 'room', 'snapshot'].includes(op.visibility) ? op.visibility : 'room';
  embeds[id] = {
   id,
   kind: op.kind === 'entity' ? 'entity' : 'tool',
   tool: typeof op.tool === 'string' ? clampText(op.tool, 40) : null,
   roomId: isId(op.roomId) ? op.roomId : null,
   entityType: typeof op.entityType === 'string' ? clampText(op.entityType, 80) : null,
   entityId: typeof op.entityId === 'string' ? clampText(op.entityId, 120) : null,
   title: clampText(op.title ?? 'Inbäddat verktyg', 120),
   visibility: vis,
   snapshot: op.snapshot ?? null,
   frozenAt: op.snapshot ? at : null,
   frameless: Boolean(op.frameless),
   x: num(op.x, 0),
   y: num(op.y, 0),
   w: num(op.w, 420, 240, 1400),
   h: num(op.h, 300, 180, 1200),
   authorId: actor.id,
   authorName: actor.name,
   createdAt: at,
   ...(isId(op.tabId) && op.tabId !== 'tab_main' ? {tabId: op.tabId} : {})
  };
  return {ok: true, state: {...state, embeds}, touched: {embeds: [id]}};
 },

 'embed.update'(state, op, actor) {
  const existing = (state.embeds ?? {})[op.id];
  if (!existing) return fail('Inbäddningen finns inte.');
  if (state.closedAt && actor.role !== 'admin') return fail('Boardet är stängt.');
  const p = op.patch ?? {};
  const next = {
   ...existing,
   ...(typeof p.title === 'string' ? {title: clampText(p.title, 120)} : {}),
   ...(p.x !== undefined ? {x: num(p.x, existing.x)} : {}),
   ...(p.y !== undefined ? {y: num(p.y, existing.y)} : {}),
   ...(p.w !== undefined ? {w: num(p.w, existing.w, 240, 1400)} : {}),
   ...(p.h !== undefined ? {h: num(p.h, existing.h, 180, 1200)} : {}),
   ...(['org', 'room', 'snapshot'].includes(p.visibility) ? {visibility: p.visibility} : {}),
   ...('frameless' in p ? {frameless: Boolean(p.frameless)} : {}),
   ...('snapshot' in p ? {snapshot: p.snapshot} : {})
  };
  return {ok: true, state: {...state, embeds: {...(state.embeds ?? {}), [op.id]: next}}, touched: {embeds: [op.id]}};
 },

 'embed.freeze'(state, op, actor, at) {
  if (actor.role !== 'admin') return fail('Bara facilitatorn kan frysa en inbäddning.');
  const existing = (state.embeds ?? {})[op.id];
  if (!existing) return fail('Inbäddningen finns inte.');
  const next = {...existing, visibility: 'snapshot', snapshot: op.snapshot ?? existing.snapshot ?? {title: existing.title}, frozenAt: at};
  return {ok: true, state: {...state, embeds: {...(state.embeds ?? {}), [op.id]: next}}, touched: {embeds: [op.id]}};
 },

 'embed.delete'(state, op, actor) {
  const existing = (state.embeds ?? {})[op.id];
  if (!existing) return fail('Inbäddningen finns inte.');
  if (actor.role !== 'admin' && existing.authorId !== actor.id) return fail('Bara facilitatorn eller skaparen kan ta bort inbäddningen.');
  const embeds = {...(state.embeds ?? {})};
  delete embeds[op.id];
  return {ok: true, state: {...state, embeds}, touched: {embeds: [op.id]}};
 },

 'tab.create'(state, op, actor) {
  if (state.closedAt && actor.role !== 'admin') return fail('Boardet är stängt.');
  const tabs = Array.isArray(state.settings?.tabs) && state.settings.tabs.length ? [...state.settings.tabs] : [{id: 'tab_main', title: 'Huvudvy'}];
  if (tabs.length >= 12) return fail('Max 12 flikar per board.');
  const id = isId(op.id) && !tabs.some(t => t.id === op.id) ? op.id : `tab_${state.seq + 1}`;
  const title = clampText(op.title ?? `Grupp ${tabs.length}`, 32) || `Grupp ${tabs.length}`;
  const hidden = Boolean(op.hidden);
  const members = Array.isArray(op.members)
   ? op.members
      .map(m => clampText(m, 60))
      .filter(Boolean)
      .slice(0, 40)
   : [];
  tabs.push({id, title, ...(hidden ? {hidden: true} : {}), ...(members.length ? {members} : {})});
  return {ok: true, state: {...state, settings: {...state.settings, tabs}}, touched: {all: true}};
 },

 'tab.visibility'(state, op, actor) {
  if (actor.role !== 'admin') return fail('Bara facilitatorn kan ändra flikens synlighet.');
  const tabs = Array.isArray(state.settings?.tabs) && state.settings.tabs.length ? [...state.settings.tabs] : [{id: 'tab_main', title: 'Huvudvy'}];
  const idx = tabs.findIndex(t => t.id === op.id);
  if (idx < 0) return fail('Fliken finns inte.');
  if (op.id === 'tab_main') return fail('Huvudvy kan inte döljas.');
  const nextTab = {...tabs[idx], hidden: Boolean(op.hidden)};
  if (Array.isArray(op.members)) {
   nextTab.members = op.members
    .map(m => clampText(m, 60))
    .filter(Boolean)
    .slice(0, 40);
  }
  tabs[idx] = nextTab;
  return {ok: true, state: {...state, settings: {...state.settings, tabs}}, touched: {all: true}};
 },

 'tab.merge'(state, op, actor, at = Date.now()) {
  if (actor.role !== 'admin') return fail('Bara facilitatorn kan merga flikar.');
  const tabs = Array.isArray(state.settings?.tabs) && state.settings.tabs.length ? [...state.settings.tabs] : [{id: 'tab_main', title: 'Huvudvy'}];
  const targetId = isId(op.targetTabId) && tabs.some(t => t.id === op.targetTabId) ? op.targetTabId : tabs[0].id;
  const sourceIds =
   Array.isArray(op.sourceTabIds) && op.sourceTabIds.length
    ? op.sourceTabIds.filter(id => id !== targetId && tabs.some(t => t.id === id))
    : tabs.filter(t => t.id !== targetId).map(t => t.id);
  if (!sourceIds.length) return {ok: true, state, touched: {}};

  const sections = {...state.sections};
  const notes = {...state.notes};
  const embeds = {...(state.embeds ?? {})};
  const checkins = {...(state.checkins ?? {})};
  const targetProp = targetId === 'tab_main' ? undefined : targetId;
  const mergedAt = Number(at) || Date.now();

  const targetBoxes = [
   ...Object.values(sections),
   ...Object.values(embeds),
   ...Object.values(checkins),
   ...Object.values(notes).filter(n => !n.sectionId)
  ].filter(i => (i.tabId || 'tab_main') === targetId);

  let nextX = targetBoxes.length ? Math.max(...targetBoxes.map(b => b.x + (b.w ?? 200))) + 48 : 40;
  const baseY = targetBoxes.length ? Math.min(...targetBoxes.map(b => b.y)) : 40;

  for (const sid of sourceIds) {
   const tabMeta = tabs.find(t => t.id === sid);
   const mergedFromTab = tabMeta?.title || 'Gruppflik';
   const srcSections = Object.values(sections).filter(s => (s.tabId || 'tab_main') === sid);
   const srcNotes = Object.values(notes).filter(n => (n.tabId || 'tab_main') === sid);
   const srcEmbeds = Object.values(embeds).filter(e => (e.tabId || 'tab_main') === sid);
   const srcCheckins = Object.values(checkins).filter(c => (c.tabId || 'tab_main') === sid);
   const looseNotes = srcNotes.filter(n => !n.sectionId || !sections[n.sectionId]);

   const srcBoxes = [...srcSections, ...srcEmbeds, ...srcCheckins, ...looseNotes];
   const srcMinX = srcBoxes.length ? Math.min(...srcBoxes.map(b => b.x)) : 0;
   const srcMinY = srcBoxes.length ? Math.min(...srcBoxes.map(b => b.y)) : 0;
   const dx = nextX - srcMinX;
   const dy = baseY - srcMinY;

   for (const s of srcSections) {
    const moved = {...s, x: Math.round(s.x + dx), y: Math.round(s.y + dy), mergedFromTab, mergedAt};
    if (targetProp) moved.tabId = targetProp;
    else delete moved.tabId;
    sections[s.id] = moved;
   }
   for (const e of srcEmbeds) {
    const moved = {...e, x: Math.round(e.x + dx), y: Math.round(e.y + dy), mergedFromTab, mergedAt};
    if (targetProp) moved.tabId = targetProp;
    else delete moved.tabId;
    embeds[e.id] = moved;
   }
   for (const c of srcCheckins) {
    const moved = {...c, x: Math.round(c.x + dx), y: Math.round(c.y + dy), mergedFromTab, mergedAt};
    if (targetProp) moved.tabId = targetProp;
    else delete moved.tabId;
    checkins[c.id] = moved;
   }
   for (const n of srcNotes) {
    const moved = {...n, x: Math.round(n.x + dx), y: Math.round(n.y + dy), mergedFromTab, mergedAt};
    if (targetProp) moved.tabId = targetProp;
    else delete moved.tabId;
    notes[n.id] = moved;
   }

   // Wrap loose notes from a merged tab into a neat section named after the tab
   if (looseNotes.length) {
    const wrapId = `sec_merge_${sid}`;
    const wrapX = nextX;
    const wrapY = srcSections.length ? baseY + Math.max(...srcSections.map(s => s.h)) + 36 : baseY;
    sections[wrapId] = {
     id: wrapId,
     title: tabMeta?.title || 'Sammanslagen flik',
     hint: 'Sammanfogad från gruppflik',
     x: wrapX,
     y: wrapY,
     w: 440,
     h: 340,
     color: '#a5d8ff',
     pickLimit: null,
     locked: false,
     layout: 'grid',
     autoGrow: true,
     mergedFromTab,
     mergedAt,
     ...(targetProp ? {tabId: targetProp} : {})
    };
    for (const ln of looseNotes) {
     notes[ln.id] = {...notes[ln.id], sectionId: wrapId};
    }
   }

   const mergedBoxes = [...srcSections.map(s => sections[s.id]), ...srcEmbeds.map(e => embeds[e.id]), ...srcCheckins.map(c => checkins[c.id])];
   if (looseNotes.length) mergedBoxes.push(sections[`sec_merge_${sid}`]);
   if (mergedBoxes.length) {
    nextX = Math.max(...mergedBoxes.map(b => b.x + (b.w ?? 200))) + 48;
   }
  }

  let nextState = {
   ...state,
   sections,
   notes,
   embeds,
   checkins,
   settings: {
    ...state.settings,
    tabs: op.deleteSources === false ? tabs : tabs.filter(t => !sourceIds.includes(t.id))
   }
  };

  for (const sid of sourceIds) {
   if (nextState.sections[`sec_merge_${sid}`]) {
    nextState = arrangeSection(nextState, `sec_merge_${sid}`).state;
   }
  }

  return {ok: true, state: nextState, touched: {all: true}};
 },

 'tab.rename'(state, op, actor) {
  if (state.closedAt && actor.role !== 'admin') return fail('Boardet är stängt.');
  const tabs = Array.isArray(state.settings?.tabs) && state.settings.tabs.length ? [...state.settings.tabs] : [{id: 'tab_main', title: 'Huvudvy'}];
  const idx = tabs.findIndex(t => t.id === op.id);
  if (idx < 0) return fail('Fliken finns inte.');
  const title = clampText(op.title, 32);
  if (!title) return fail('Ange ett namn på fliken.');
  tabs[idx] = {...tabs[idx], title};
  return {ok: true, state: {...state, settings: {...state.settings, tabs}}, touched: {all: true}};
 },

 'tab.clear'(state, op, actor) {
  if (actor.role !== 'admin') return fail('Bara facilitatorn kan rensa en flik.');
  const tabId = isId(op.id) ? op.id : 'tab_main';
  const matchTab = item => (item?.tabId || 'tab_main') === tabId;
  const sections = Object.fromEntries(Object.entries(state.sections).filter(([, s]) => !matchTab(s)));
  const notes = Object.fromEntries(Object.entries(state.notes).filter(([, n]) => !matchTab(n)));
  const embeds = Object.fromEntries(Object.entries(state.embeds ?? {}).filter(([, e]) => !matchTab(e)));
  const checkins = Object.fromEntries(Object.entries(state.checkins ?? {}).filter(([, c]) => !matchTab(c)));
  const connectors = Object.fromEntries(Object.entries(state.connectors ?? {}).filter(([, c]) => notes[c.fromId] && notes[c.toId]));
  return {ok: true, state: {...state, sections, notes, embeds, checkins, connectors}, touched: {all: true}};
 },

 'tab.delete'(state, op, actor) {
  if (actor.role !== 'admin') return fail('Bara facilitatorn kan ta bort en flik.');
  const tabs = Array.isArray(state.settings?.tabs) && state.settings.tabs.length ? [...state.settings.tabs] : [{id: 'tab_main', title: 'Huvudvy'}];
  if (tabs.length <= 1) return fail('Minst en flik måste finnas kvar.');
  if (!tabs.some(t => t.id === op.id)) return fail('Fliken finns inte.');
  const nextTabs = tabs.filter(t => t.id !== op.id);
  const matchTab = item => (item?.tabId || 'tab_main') === op.id;
  const sections = Object.fromEntries(Object.entries(state.sections).filter(([, s]) => !matchTab(s)));
  const notes = Object.fromEntries(Object.entries(state.notes).filter(([, n]) => !matchTab(n)));
  const embeds = Object.fromEntries(Object.entries(state.embeds ?? {}).filter(([, e]) => !matchTab(e)));
  const checkins = Object.fromEntries(Object.entries(state.checkins ?? {}).filter(([, c]) => !matchTab(c)));
  const connectors = Object.fromEntries(Object.entries(state.connectors ?? {}).filter(([, c]) => notes[c.fromId] && notes[c.toId]));
  return {ok: true, state: {...state, sections, notes, embeds, checkins, connectors, settings: {...state.settings, tabs: nextTabs}}, touched: {all: true}};
 },

 'board.gather'(state, op, actor) {
  if (state.closedAt && actor.role !== 'admin') return fail('Boardet är stängt.');
  const tabId = isId(op.tabId) ? op.tabId : null;
  const inTab = item => !tabId || (item?.tabId || 'tab_main') === tabId;
  const tabSections = Object.values(state.sections).filter(inTab);
  const looseNotes = Object.values(state.notes).filter(n => inTab(n) && !n.sectionId && !n.screenPin);
  const tabEmbeds = Object.values(state.embeds ?? {}).filter(inTab);
  const tabCheckins = Object.values(state.checkins ?? {}).filter(inTab);
  const anchors = tabSections.length ? tabSections : [...looseNotes, ...tabEmbeds, ...tabCheckins];
  if (!anchors.length) return {ok: true, state, touched: {}};
  const xs = anchors.map(i => i.x + (i.w ?? 200) / 2).sort((a, b) => a - b);
  const ys = anchors.map(i => i.y + (i.h ?? 150) / 2).sort((a, b) => a - b);
  const cx = xs[Math.floor(xs.length / 2)];
  const cy = ys[Math.floor(ys.length / 2)];
  const maxDist = num(op.maxDist, 900, 250, 5000);
  const distCenter = item => Math.hypot(item.x + (item.w ?? 200) / 2 - cx, item.y + (item.h ?? 150) / 2 - cy);
  const isNear = item => distCenter(item) <= maxDist;
  const readingOrder = (a, b) => Math.round(a.y / 220) - Math.round(b.y / 220) || a.x - b.x || a.y - b.y;

  const nearAll = [...tabSections.filter(isNear), ...looseNotes.filter(isNear), ...tabEmbeds.filter(isNear), ...tabCheckins.filter(isNear)];
  const farSections = tabSections.filter(s => !isNear(s)).sort(readingOrder);
  const farNotes = looseNotes.filter(n => !isNear(n)).sort(readingOrder);
  const farEmbeds = tabEmbeds.filter(e => !isNear(e)).sort(readingOrder);
  const farCheckins = tabCheckins.filter(c => !isNear(c)).sort(readingOrder);
  const farAll = [...farSections, ...farNotes, ...farEmbeds, ...farCheckins];
  if (!farAll.length) return {ok: true, state, touched: {}};

  const gap = 24;
  const notes = {...state.notes};
  const sections = {...state.sections};
  const embeds = {...(state.embeds ?? {})};
  const checkins = {...(state.checkins ?? {})};

  const applySectionMove = (s, nx, ny) => {
   const dx = nx - s.x;
   const dy = ny - s.y;
   sections[s.id] = {...s, x: nx, y: ny};
   for (const n of Object.values(notes)) {
    if (n.sectionId === s.id) notes[n.id] = {...n, x: Math.round(n.x + dx), y: Math.round(n.y + dy)};
   }
  };

  // Om allt ligger utspritt (ingen tydlig kärna): packa i ordnat rutnät i läsordning utan att byta plats.
  if (nearAll.length <= 1) {
   /** @type {Array<{kind: 'section', item: Section} | {kind: 'note', item: Note} | {kind: 'embed', item: BoardEmbed} | {kind: 'checkin', item: Checkin}>} */
   const ordered = [
    ...tabSections.map(item => /** @type {const} */ ({kind: 'section', item})),
    ...looseNotes.map(item => /** @type {const} */ ({kind: 'note', item})),
    ...tabEmbeds.map(item => /** @type {const} */ ({kind: 'embed', item})),
    ...tabCheckins.map(item => /** @type {const} */ ({kind: 'checkin', item}))
   ].sort((a, b) => readingOrder(a.item, b.item));
   const cols = Math.max(1, Math.min(ordered.length, Math.ceil(Math.sqrt(ordered.length))));
   const rows = Math.ceil(ordered.length / cols);
   const colWidths = Array.from({length: cols}, (_, cIdx) => {
    let wMax = 200;
    for (let rIdx = 0; rIdx < rows; rIdx++) {
     const entry = ordered[rIdx * cols + cIdx];
     if (entry) wMax = Math.max(wMax, entry.item.w ?? 200);
    }
    return wMax;
   });
   const rowHeights = Array.from({length: rows}, (_, rIdx) => {
    let hMax = 150;
    for (let cIdx = 0; cIdx < cols; cIdx++) {
     const entry = ordered[rIdx * cols + cIdx];
     if (entry) hMax = Math.max(hMax, entry.item.h ?? 150);
    }
    return hMax;
   });
   const totalW = colWidths.reduce((s, w) => s + w, 0) + gap * Math.max(0, cols - 1);
   const totalH = rowHeights.reduce((s, h) => s + h, 0) + gap * Math.max(0, rows - 1);
   const startX = Math.round(cx - totalW / 2);
   const startY = Math.round(cy - totalH / 2);
   const colXs = [];
   let accX = startX;
   for (const w of colWidths) {
    colXs.push(accX);
    accX += w + gap;
   }
   const rowYs = [];
   let accY = startY;
   for (const h of rowHeights) {
    rowYs.push(accY);
    accY += h + gap;
   }
   ordered.forEach((entry, idx) => {
    const rIdx = Math.floor(idx / cols);
    const cIdx = idx % cols;
    const nx = colXs[cIdx];
    const ny = rowYs[rIdx];
    if (entry.kind === 'section') applySectionMove(entry.item, nx, ny);
    else if (entry.kind === 'note') notes[entry.item.id] = {...entry.item, x: nx, y: ny};
    else if (entry.kind === 'embed') embeds[entry.item.id] = {...entry.item, x: nx, y: ny};
    else checkins[entry.item.id] = {...entry.item, x: nx, y: ny};
   });
   return {ok: true, state: {...state, sections, notes, embeds, checkins}, touched: {all: true}};
  }

  // Annars: dra yttre objekt inåt från deras egen riktning närmast kärnan, sorterat närmast först.
  const occupied = nearAll.map(i => ({x: i.x, y: i.y, w: i.w ?? 200, h: i.h ?? 150}));
  const overlapsAny = (x, y, w, h) => occupied.some(b => x < b.x + b.w + gap && x + w + gap > b.x && y < b.y + b.h + gap && y + h + gap > b.y);

  const placeOrdered = item => {
   const w = item.w ?? 200;
   const h = item.h ?? 150;
   const origDx = item.x + w / 2 - cx;
   const origDy = item.y + h / 2 - cy;
   const origLen = Math.hypot(origDx, origDy) || 1;
   const dirX = origDx / origLen;
   const dirY = origDy / origLen;
   const candXs = [...new Set(occupied.flatMap(b => [Math.round(b.x), Math.round(b.x + b.w + gap), Math.round(b.x - w - gap)]))].sort((a, b) => a - b);
   const candYs = [...new Set(occupied.flatMap(b => [Math.round(b.y), Math.round(b.y + b.h + gap), Math.round(b.y - h - gap)]))].sort((a, b) => a - b);

   let best = null;
   let bestScore = Infinity;
   for (const cyCand of candYs) {
    for (const cxCand of candXs) {
     if (overlapsAny(cxCand, cyCand, w, h)) continue;
     const dx = cxCand + w / 2 - cx;
     const dy = cyCand + h / 2 - cy;
     const candLen = Math.hypot(dx, dy) || 1;
     const dot = (dx * dirX + dy * dirY) / candLen;
     const dirPenalty = (1 - dot) * 240;
     const score = Math.hypot(dx * 0.85, dy * 1.05) + dirPenalty;
     if (score < bestScore) {
      bestScore = score;
      best = {x: cxCand, y: cyCand};
     }
    }
   }
   if (!best) {
    const minX = occupied.length ? Math.min(...occupied.map(b => b.x)) : Math.round(cx - w / 2);
    const bottom = occupied.length ? Math.max(...occupied.map(b => b.y + b.h + gap)) : Math.round(cy);
    best = {x: Math.round(minX), y: Math.round(bottom)};
   }
   occupied.push({x: best.x, y: best.y, w, h});
   return {x: best.x, y: best.y};
  };

  /** @type {Array<{kind: 'section', item: Section} | {kind: 'note', item: Note} | {kind: 'embed', item: BoardEmbed} | {kind: 'checkin', item: Checkin}>} */
  const taggedFar = [
   ...farSections.map(item => /** @type {const} */ ({kind: 'section', item})),
   ...farNotes.map(item => /** @type {const} */ ({kind: 'note', item})),
   ...farEmbeds.map(item => /** @type {const} */ ({kind: 'embed', item})),
   ...farCheckins.map(item => /** @type {const} */ ({kind: 'checkin', item}))
  ].sort((a, b) => distCenter(a.item) - distCenter(b.item) || readingOrder(a.item, b.item));

  for (const entry of taggedFar) {
   const pos = placeOrdered(entry.item);
   if (entry.kind === 'section') applySectionMove(entry.item, pos.x, pos.y);
   else if (entry.kind === 'note') notes[entry.item.id] = {...entry.item, x: pos.x, y: pos.y};
   else if (entry.kind === 'embed') embeds[entry.item.id] = {...entry.item, x: pos.x, y: pos.y};
   else checkins[entry.item.id] = {...entry.item, x: pos.x, y: pos.y};
  }
  return {ok: true, state: {...state, sections, notes, embeds, checkins}, touched: {all: true}};
 },

 'fx.trigger'(state, op, actor, at) {
  const allowedKinds = new Set(['celebrate', 'summon', 'burst', 'highfive']);
  if (!allowedKinds.has(op.kind)) return fail('Ogiltig effekt.');
  if ((op.kind === 'celebrate' || op.kind === 'summon') && actor.role !== 'admin') {
   return fail('Bara facilitatorn kan trigga den effekten.');
  }
  const fxId = isId(op.id) ? op.id : newId('fx');
  let cleanData = null;
  if (op.data && typeof op.data === 'object') {
   cleanData = {};
   if (typeof op.data.id === 'string' && isId(op.data.id)) cleanData.id = op.data.id;
   if (typeof op.data.emoji === 'string') cleanData.emoji = clampText(op.data.emoji, 16);
   if (op.data.count !== undefined) cleanData.count = num(op.data.count, 6, 1, 120);
   if (op.data.x !== undefined) cleanData.x = num(op.data.x, 0, -LIMITS.coord, LIMITS.coord);
   if (op.data.y !== undefined) cleanData.y = num(op.data.y, 0, -LIMITS.coord, LIMITS.coord);
   if (op.data.z !== undefined) {
    const zVal = Number(op.data.z);
    cleanData.z = Number.isFinite(zVal) ? Math.round(Math.max(0.1, Math.min(4, zVal)) * 100) / 100 : 1;
   }
   if (typeof op.data.to === 'number' && Number.isFinite(op.data.to)) cleanData.to = op.data.to;
  }
  const lastFx = {
   id: fxId,
   kind: op.kind,
   by: actor.id,
   byName: actor.name,
   at,
   ...(cleanData && Object.keys(cleanData).length ? {data: cleanData} : {})
  };
  return {ok: true, state: {...state, settings: {...state.settings, lastFx}}, touched: {settings: true}};
 },

 'widget.update'(state, op, actor, at) {
  if (state.closedAt && actor?.role !== 'admin') return fail('Boardet är stängt.');
  const isLockedOrFrozen = Boolean(state.locked || state.frozen || state.settings?.frozen);
  const isGuest = !actor || actor.role === 'guest' || actor.isGuest === true || actor.via === 'name' || String(actor.id ?? '').startsWith('g:');
  const isViewer = actor?.role === 'viewer';
  const canEdit = actor?.role === 'admin' || (!isLockedOrFrozen && !isGuest && !isViewer && actor?.role === 'member');
  const allowGuestPoll = !state.closedAt && !isLockedOrFrozen && !isViewer;
  const participants = Object.values(state.people || {});
  const prevWidgets = state.liveWidgets && typeof state.liveWidgets === 'object' && !Array.isArray(state.liveWidgets) ? state.liveWidgets : {};
  const res = applyLiveWidgetUpdate(prevWidgets, op, actor, at, {canEdit, allowGuestPoll, participants});
  if (!res.ok) return fail(res.error);
  return {ok: true, state: {...state, liveWidgets: res.state}, touched: {widgets: true}};
 },

 'projection.bind'(state, op, actor, at) {
  if (state.closedAt && actor?.role !== 'admin') return fail('Boardet är stängt.');
  if (actor?.role === 'viewer') return fail('Läsbehörighet kan inte koppla live-projektion.');
  const b = op.binding;
  if (!b || typeof b !== 'object' || !b.id || !b.targetRoomId) return fail('Ogiltig projektionsbindning.');
  const clean = {
   id: clampText(safeStr(b.id), 80),
   sourceTool: 'whiteboard',
   sourceRoomId: clampText(safeStr(b.sourceRoomId || state.id), 80),
   ...(b.sourceSubId ? {sourceSubId: clampText(safeStr(b.sourceSubId), 64)} : {}),
   targetTool: clampText(safeStr(b.targetTool || 'ark'), 32),
   targetRoomId: clampText(safeStr(b.targetRoomId), 80),
   ...(b.targetSubId ? {targetSubId: clampText(safeStr(b.targetSubId), 64)} : {}),
   direction: b.direction === 'one-way' ? 'one-way' : 'two-way',
   ...(b.entityMap && typeof b.entityMap === 'object' ? {entityMap: {...b.entityMap}} : {}),
   ...(b.lastSourceOpId ? {lastSourceOpId: safeStr(b.lastSourceOpId)} : {}),
   ...(b.lastTargetOpId ? {lastTargetOpId: safeStr(b.lastTargetOpId)} : {}),
   ...(b.paused ? {paused: true} : {}),
   createdAt: Number(b.createdAt) || at,
   updatedAt: at
  };
  const existing = Array.isArray(state.projections) ? state.projections : [];
  const idx = existing.findIndex(item => item?.id === clean.id);
  const nextList = idx >= 0 ? existing.map((item, i) => (i === idx ? clean : item)) : [...existing, clean];
  return {ok: true, state: {...state, projections: nextList}, touched: {all: true}};
 },

 'projection.unbind'(state, op, actor) {
  if (actor?.role === 'viewer') return fail('Läsbehörighet kan inte koppla loss live-projektion.');
  const existing = Array.isArray(state.projections) ? state.projections : [];
  const nextList = existing.filter(item => item?.id !== op.id && item?.targetRoomId !== op.targetRoomId);
  if (nextList.length === existing.length) return {ok: true, state, touched: {}};
  const next = {...state};
  if (nextList.length) next.projections = nextList;
  else delete next.projections;
  return {ok: true, state: next, touched: {all: true}};
 }
};

function handleBoardNoteMetaOp(state, op, actor, at) {
 const noteId = op.noteId || op.id || op.targetId;
 const note = state.notes?.[noteId];
 if (!note) return fail('Lappen finns inte.');
 if (state.closedAt && actor?.role !== 'admin') return fail('Boardet är stängt.');
 if (actor?.role === 'viewer') return fail('Läsbehörighet kan inte ändra metadata.');
 if (note.hidden && note.authorId !== actor?.id) return fail('Vänta tills lappen är avslöjad.');
 if (op.type === 'meta:setIcon') {
  const allowed = canEdit(state, note, actor);
  if (!allowed.ok) return allowed;
 }
 const res = applyMetaOpToEntity(note, op, actor, at);
 if (!res.changed) return {ok: true, state, touched: {}};
 return {ok: true, state: withNote(state, res.entity), touched: {notes: [note.id]}};
}

for (const metaOpType of ITEM_META_OP_TYPES) {
 OPS[metaOpType] = handleBoardNoteMetaOp;
}

function changedNotes(before, after) {
 const ids = [];
 for (const id of new Set([...Object.keys(before.notes), ...Object.keys(after.notes)])) if (before.notes[id] !== after.notes[id]) ids.push(id);
 return ids;
}

/** Utbyggnad: registrera en egen operation (t.ex. ett nytt verktyg ovanpå boardet). */
export function registerOp(type, handler) {
 if (OPS[type]) throw new Error(`Operationen ${type} finns redan.`);
 OPS[type] = handler;
}

export function knownOps() {
 return Object.keys(OPS);
}

/** Returnerar true om något objekt på fliken ligger långt ifrån huvudklustret. */
export function hasScatteredItems(state, tabId = 'tab_main', maxDist = 900) {
 if (!state) return false;
 const inTab = item => !tabId || (item?.tabId || 'tab_main') === tabId;
 const anchors = Object.values(state.sections ?? {}).filter(inTab);
 const pool = anchors.length
  ? anchors
  : [
     ...Object.values(state.notes ?? {}).filter(n => inTab(n) && !n.screenPin),
     ...Object.values(state.embeds ?? {}).filter(inTab),
     ...Object.values(state.checkins ?? {}).filter(inTab)
    ];
 if (pool.length < 2) return false;
 const xs = pool.map(i => i.x + (i.w ?? 200) / 2).sort((a, b) => a - b);
 const ys = pool.map(i => i.y + (i.h ?? 150) / 2).sort((a, b) => a - b);
 const cx = xs[Math.floor(xs.length / 2)];
 const cy = ys[Math.floor(ys.length / 2)];
 const check = item => Math.hypot(item.x + (item.w ?? 200) / 2 - cx, item.y + (item.h ?? 150) / 2 - cy) > maxDist;
 return (
  Object.values(state.sections ?? {}).some(i => inTab(i) && check(i)) ||
  Object.values(state.notes ?? {}).some(i => inTab(i) && !i.sectionId && !i.screenPin && check(i)) ||
  Object.values(state.embeds ?? {}).some(i => inTab(i) && check(i)) ||
  Object.values(state.checkins ?? {}).some(i => inTab(i) && check(i))
 );
}

/** Hittar en ledig position (x, y) på fliken så att nya objekt aldrig hamnar på/under befintliga. */
export function findOpenSpot(state, tabId = 'tab_main', w = 480, h = 320, preferCenter = {x: 40, y: 40}) {
 const inTab = item => !tabId || (item?.tabId || 'tab_main') === tabId;
 const boxes = [
  ...Object.values(state?.sections ?? {}).filter(inTab),
  ...Object.values(state?.embeds ?? {}).filter(inTab),
  ...Object.values(state?.checkins ?? {}).filter(inTab),
  ...Object.values(state?.notes ?? {}).filter(n => inTab(n) && !n.sectionId)
 ].map(b => ({x: b.x, y: b.y, w: b.w ?? 200, h: b.h ?? 150}));

 const overlaps = (x, y) => boxes.some(b => !(x + w + 24 <= b.x || b.x + b.w + 24 <= x || y + h + 24 <= b.y || b.y + b.h + 24 <= y));
 const startX = Math.round((preferCenter?.x ?? 300) - w / 2);
 const startY = Math.round((preferCenter?.y ?? 240) - h / 2);
 if (!overlaps(startX, startY)) return {x: startX, y: startY};

 if (boxes.length) {
  const maxX = Math.max(...boxes.map(b => b.x + b.w));
  const minY = Math.min(...boxes.map(b => b.y));
  const candX = Math.round(maxX + 40);
  const candY = Math.round(minY);
  if (!overlaps(candX, candY)) return {x: candX, y: candY};
  const minX = Math.min(...boxes.map(b => b.x));
  const maxY = Math.max(...boxes.map(b => b.y + b.h));
  return {x: Math.round(minX), y: Math.round(maxY + 40)};
 }
 return {x: startX, y: startY};
}

/**
 * @param {BoardState} state
 * @param {{type: string} & Record<string, any>} op
 * @param {Actor} actor
 * @param {number} [at]
 */
const HISTORY_LABELS = {
 'note.create': (op, state) => (state.settings.ghost ? 'Hemlig lapp skapad' : `Lapp skapad${op.text ? `: ${clampText(op.text, 40)}` : ''}`),
 'note.merge': () => 'Tvilling-lappar slogs ihop',
 'note.pick': (op, state) => (state.settings.picksHidden ? 'Röst lagd' : `Röst på ”${clampText(state.notes[op.id]?.text ?? '', 36)}”`),
 'note.points.set': (op, state) => (state.settings.picksHidden ? 'Poäng lagda' : `${op.points} p på ”${clampText(state.notes[op.id]?.text ?? '', 32)}”`),
 'note.claim': (op, state) => (state.settings.ghost ? 'Lapp claimad' : `Claim: ”${clampText(state.notes[op.id]?.text ?? '', 36)}”`),
 'round.reveal': () => 'Tyst runda avslöjad',
 'magnet.run': () => 'Magnetsortering körd',
 'checkin.create': op => `Incheckning: ${clampText(op.title ?? op.prompt ?? 'Skala', 40)}`,
 'capsule.open': () => 'Tidskapsel öppnad',
 'board.close': op => (op.reopen ? 'Session återöppnad' : 'Session avslutad')
};

export function applyOp(state, op, actor, at = Date.now()) {
 if (!op || typeof op.type !== 'string') return fail('Saknar operationstyp.');
 const handler = OPS[op.type];
 if (!handler) return fail(`Okänd operation: ${op.type}`);
 const result = handler(state, op, actor, at);
 if (!result.ok) return result;
 const seq = state.seq + 1;
 const touched = {...(result.touched ?? {})};
 let nextState = {...result.state, seq};
 const makeLabel = HISTORY_LABELS[op.type];
 if (makeLabel) {
  const evt = {seq, type: op.type, actorName: actor.name, at, summary: makeLabel(op, nextState)};
  nextState = {...nextState, history: [...(nextState.history ?? []), evt].slice(-200)};
  touched.historyEvent = true;
 }
 return {ok: true, state: nextState, touched};
}

/** Mottagarens vy av en lapp: dold text i tyst runda, dolda röster i blindläge och filtrerade kommentarer. */
export function projectNote(note, viewerId, settings) {
 if (!note) return note;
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
    anonymous: Boolean(settings.anonymous || note.anonymous)
   });
   out = {...out};
   if (projectedMeta) out.meta = projectedMeta;
   else delete out.meta;
  }
 }
 if (settings.picksHidden && (note.picks.length || Object.keys(note.points ?? {}).length)) {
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

/** @param {BoardState} state @param {string} viewerId */
export function projectState(state, viewerId) {
 const liveWidgets = state?.liveWidgets && typeof state.liveWidgets === 'object' && !Array.isArray(state.liveWidgets) ? state.liveWidgets : {};
 if (!needsProjection(state)) return state?.liveWidgets === liveWidgets ? state : {...state, liveWidgets};
 const notes = {};
 for (const n of Object.values(state.notes)) notes[n.id] = projectNote(n, viewerId, state.settings);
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
  for (const id of touched.notes) patch.notes[id] = state.notes[id] ? projectNote(state.notes[id], viewerId, state.settings) : null;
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

/** Små hjälpare för id:n. */
export function newId(prefix = 'n') {
 const bytes = new Uint8Array(9);
 globalThis.crypto.getRandomValues(bytes);
 let s = '';
 for (const b of bytes) s += 'abcdefghijklmnopqrstuvwxyz0123456789'[b % 36];
 return `${prefix}_${s}`;
}
