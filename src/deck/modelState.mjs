// Konstanter, behörigheter, projektion, patchning och rums-ID-tolkning för Studio | Deck.

import {stripItemMetaForRedacted} from '../core/itemMeta.mjs';

export const clampText = (s, max = 200) =>
 String(s ?? '')
  .replace(/\s+/g, ' ')
  .trim()
  .slice(0, max);

export const clampMultiline = (s, max = 2000) =>
 String(s ?? '')
  .replace(/\r\n/g, '\n')
  .trim()
  .slice(0, max);

export const isId = id => typeof id === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(id);
export const isEmbedRoomId = id => typeof id === 'string' && /^[A-Za-z0-9_-]{1,80}$/.test(id);
const RESERVED_EMBED_PATH_SEGMENTS = new Set(['new', 'edit', 'create', 'settings', 'index']);
export const fail = error => ({ok: false, error});

export const DECK_LAYOUTS = [
 'title',
 'bullets',
 'split',
 'quote',
 'embed',
 'toc',
 'upcoming',
 'spotlight',
 'qa-live',
 'kpi-digest',
 'source-view',
 'chart',
 'canvas'
];
export const DECK_TRANSITIONS = ['slide', 'fade', 'zoom', 'rotate', 'pixelate', 'flip', 'none'];
export const DECK_REVEAL_MODES = ['all', 'top-down', 'pop', 'unblur', 'slide-up', 'zoom-in', 'typewriter'];
export const DECK_FONTS = ['consid', 'sans', 'serif', 'mono'];
export const DECK_SLIDE_NUMBER_MODES = ['off', 'number', 'fraction'];
export const DECK_SLIDE_NUMBER_POSITIONS = ['bottom-right', 'bottom-left', 'top-right', 'top-left', 'header', 'footer'];
export const DECK_ZONE_ALIGNS = ['left', 'center', 'right'];
export const DECK_ZONE_ORIENTATIONS = ['horizontal', 'vertical'];
export const DECK_FREE_BLOCK_KINDS = ['text', 'heading', 'subheading', 'bullet', 'quote', 'badge', 'image', 'audio', 'video', 'file'];

export const DYNAMIC_EXPR_RE = /\{\{[^}]+\}\}|\[\[ref:[^\]]+\]\]|@(?:konst|const)\.[a-zA-ZåäöÅÄÖ_]/i;
export const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
export const capitalize = s => (s ? s.charAt(0).toUpperCase() + s.slice(1) : '');

export const clampRotation = (v, fallback = 0) => {
 const n = Number(v);
 return Number.isFinite(n) ? Math.max(-180, Math.min(180, Math.round(n))) : fallback;
};

export const clampOffset = (v, min, max, fallback = 0) => {
 const n = Number(v);
 return Number.isFinite(n) ? Math.max(min, Math.min(max, Math.round(n))) : fallback;
};

export function getDeckPermissions(state) {
 const p = state?.permissions ?? {};
 return {
  editMode: ['admin', 'collab', 'add_only'].includes(p.editMode) ? p.editMode : 'admin',
  navMode: p.navMode === 'follow' || state?.followOnly ? 'follow' : 'free',
  allowQa: p.allowQa !== false,
  allowReactions: p.allowReactions !== false
 };
}

export function canEditSlides(state, actor) {
 if (actor?.role === 'admin') return true;
 return getDeckPermissions(state).editMode === 'collab';
}

export function canAddSlides(state, actor) {
 if (actor?.role === 'admin') return true;
 const mode = getDeckPermissions(state).editMode;
 return mode === 'collab' || mode === 'add_only';
}

const normalizeEmbedTool = val => {
 const s = String(val ?? '')
  .trim()
  .toLowerCase();
 if (s === 'pulse') return 'pulse';
 if (s === 'mindmap' || s === 'mm') return 'mindmap';
 if (s === 'whiteboard' || s === 'wb' || s === 'board') return 'whiteboard';
 if (s === 'ark') return 'ark';
 return '';
};

const inferToolFromRoomId = id => {
 const s = String(id ?? '').toLowerCase();
 if (s.startsWith('p_')) return 'pulse';
 if (s.startsWith('m_') || s.startsWith('mm_')) return 'mindmap';
 if (s.startsWith('b_') || s.startsWith('wb_')) return 'whiteboard';
 if (s.startsWith('a_') || s.startsWith('ark_')) return 'ark';
 return '';
};

/**
 * Tolkar rums-ID, relativ sökväg, query-sträng eller fullständig länk för inbäddat verktyg.
 * Returnerar `{ok: true, roomId, tool}` eller `{ok: false, error}`.
 */
export function parseEmbedRoomInput(raw, _depth = 0) {
 if (typeof raw !== 'string') return fail('Ange ett rums-ID eller en länk.');
 const trimmed = raw.trim();
 if (!trimmed) return fail('Ange ett rums-ID eller en länk.');
 if (/\s/.test(trimmed)) return fail('Ogiltigt rums-ID eller länk (får inte innehålla mellanslag).');

 let decoded = trimmed;
 try {
  decoded = decodeURIComponent(trimmed);
 } catch {
  return fail('Ogiltig teckenkodning i länken.');
 }
 if (trimmed.includes('..') || decoded.includes('..') || trimmed.includes('\\') || decoded.includes('\\')) {
  return fail('Ogiltig sökväg i rums-ID eller länk.');
 }
 const qIdx = trimmed.indexOf('?');
 const beforeQuery = qIdx >= 0 ? trimmed.slice(0, qIdx) : trimmed;
 if (beforeQuery.includes(':') && !/^https?:\/\//i.test(trimmed)) {
  return fail('Ogiltigt format för rums-ID eller länk.');
 }

 if (trimmed.startsWith('?') || (!trimmed.includes('/') && !trimmed.includes('://') && trimmed.includes('='))) {
  const params = new URLSearchParams(trimmed.startsWith('?') ? trimmed.slice(1) : trimmed);
  const roomFromRoom = params.get('roomId') || params.get('room') || '';
  const roomFromBoard = params.get('board') || '';
  const candidate = roomFromRoom || roomFromBoard;
  if (!isEmbedRoomId(candidate)) return fail('Kunde inte hitta ett giltigt rums-ID i parametrarna.');
  const toolHint = normalizeEmbedTool(params.get('tool'));
  const tool = toolHint || inferToolFromRoomId(candidate) || (!roomFromRoom && roomFromBoard ? 'whiteboard' : '');
  return {ok: true, roomId: candidate, tool};
 }

 if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith('//') || trimmed.includes('/')) {
  let url;
  try {
   const urlStr = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : trimmed.startsWith('//')
      ? `https:${trimmed}`
      : trimmed.startsWith('/')
        ? `https://emergens.local${trimmed}`
        : `https://emergens.local/${trimmed}`;
   url = new URL(urlStr);
  } catch {
   return fail('Ogiltig länk.');
  }

  const roomFromRoom = url.searchParams.get('roomId') || url.searchParams.get('room') || '';
  const roomFromBoard = url.searchParams.get('board') || '';
  const roomFromQuery = roomFromRoom || roomFromBoard;
  const toolHint = normalizeEmbedTool(url.searchParams.get('tool'));

  const segs = url.pathname.split('/').filter(Boolean);
  let roomFromPath = '';
  let pathTool = '';
  for (let i = 0; i < segs.length; i++) {
   if (segs[i] === 'c' && segs[i + 1] === 'r' && segs[i + 2]) {
    const seg = segs[i + 2];
    if (!RESERVED_EMBED_PATH_SEGMENTS.has(seg.toLowerCase())) {
     roomFromPath = seg;
     break;
    }
   }
  }
  if (!roomFromPath) {
   for (let i = 0; i < segs.length; i++) {
    const t = normalizeEmbedTool(segs[i]);
    if (t) {
     pathTool = t;
     const nextSeg = segs[i + 1];
     if (nextSeg && !RESERVED_EMBED_PATH_SEGMENTS.has(nextSeg.toLowerCase())) {
      roomFromPath = nextSeg;
      break;
     }
    }
   }
  }
  if (!roomFromPath) {
   for (let i = 0; i < segs.length; i++) {
    if ((segs[i] === 'r' || segs[i] === 'room' || segs[i] === 'board') && segs[i + 1]) {
     const nextSeg = segs[i + 1];
     if (!RESERVED_EMBED_PATH_SEGMENTS.has(nextSeg.toLowerCase())) {
      roomFromPath = nextSeg;
      if (segs[i] === 'board' && !pathTool) pathTool = 'whiteboard';
      break;
     }
    }
   }
  }

  const candidate = roomFromQuery || roomFromPath;
  if (!candidate && _depth === 0 && url.hash && (url.hash.startsWith('#/') || url.hash.startsWith('#?'))) {
   return parseEmbedRoomInput(url.hash.slice(1), 1);
  }
  if (!isEmbedRoomId(candidate)) return fail('Kunde inte hitta ett giltigt rums-ID i länken.');
  const tool = toolHint || pathTool || inferToolFromRoomId(candidate) || (!roomFromRoom && roomFromBoard ? 'whiteboard' : '');
  return {ok: true, roomId: candidate, tool};
 }

 if (!isEmbedRoomId(trimmed)) return fail('Ogiltigt rums-ID. Använd endast bokstäver, siffror, _ och -.');
 return {ok: true, roomId: trimmed, tool: inferToolFromRoomId(trimmed)};
}

export function projectDeck(state, actor) {
 const isAdmin = actor?.role === 'admin';
 const liveWidgets = state?.liveWidgets && typeof state.liveWidgets === 'object' && !Array.isArray(state.liveWidgets) ? state.liveWidgets : {};
 return {
  ...state,
  liveWidgets,
  slides: (Array.isArray(state.slides) ? state.slides : []).map(s => {
   if (isAdmin) return s;
   const out = {...s, notes: ''};
   if (s.hidden && out.meta) {
    const stripped = stripItemMetaForRedacted(out.meta);
    if (stripped === undefined) delete out.meta;
    else out.meta = stripped;
   }
   return out;
  }),
  qa: Array.isArray(state.qa) ? state.qa : [],
  reactions: Array.isArray(state.reactions) ? state.reactions : []
 };
}

export function applyDeckPatch(state, patch) {
 if (!patch || typeof patch !== 'object') return state;
 if (patch.full) return patch.full;
 return {...state, ...patch};
}
