// Datamodell för Studio | Mind: radiell/organisk/träd-tankekarta med live-förflyttningar, färgpalett, hopfällning, röster och behörighetsstyrning.
// Ren ESM utan beroenden så samma kod körs i webbläsaren och servern.

import {ITEM_META_OP_TYPES, applyMetaOpToEntity} from '../core/itemMeta.mjs';
import {applyLiveWidgetUpdate} from '../suite/liveWidgets.mjs';

export const MINDMAP_COLORS = [
 '#38bdf8',
 '#a855f7',
 '#34d399',
 '#fbbf24',
 '#f472b6',
 '#fb7185',
 '#2563eb',
 '#0d9488',
 '#d97706',
 '#e11d48',
 '#7c3aed',
 '#0284c7'
];

export const MINDMAP_LAYOUTS = ['radial', 'bilateral', 'tree', 'tree-v', 'free'];
export const MINDMAP_DETAIL_MODES = ['compact', 'rich', 'facilitator'];
const NODE_DIRS = new Set(['up', 'down', 'left', 'right']);

const clampText = (s, max = 240) =>
 String(s ?? '')
  .replace(/\s+/g, ' ')
  .trim()
  .slice(0, max);
const clampMultiline = (s, max = 1200) =>
 String(s ?? '')
  .trim()
  .slice(0, max);
const sanitizeTags = raw =>
 Array.isArray(raw)
  ? raw
     .map(t => clampText(t, 28))
     .filter(Boolean)
     .slice(0, 5)
  : [];
const isId = id => typeof id === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(id);
const isHex = c => typeof c === 'string' && /^#[0-9a-fA-F]{6}$/.test(c);
const fail = error => ({ok: false, error});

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
  field: ['title', 'block', 'item', 'slide', 'table', 'checklist', 'entity'].includes(raw.field) ? raw.field : 'title',
  itemIndex: Math.max(0, Math.round(Number(raw.itemIndex) || 0))
 };
}

export function getMindmapPermissions(state) {
 const p = state?.permissions ?? {};
 return {
  editMode: p.editMode === 'admin' ? 'admin' : 'collab',
  allowVotes: p.allowVotes !== false
 };
}

export function canEditMindmap(state, actor) {
 if (actor?.role === 'admin') return true;
 return getMindmapPermissions(state).editMode === 'collab';
}

/** Skapa en ny tankekarta med en rotnod. */
export function createMindmapState({id = 'm_1', title = 'Tankekarta', rootLabel = 'Kärna', layoutMode = 'radial', createdAt = Date.now()} = {}) {
 return {
  kind: 'mindmap',
  id,
  title: clampText(title, 120) || 'Tankekarta',
  createdAt,
  seq: 0,
  closedAt: null,
  theme: 'space',
  layoutMode: MINDMAP_LAYOUTS.includes(layoutMode) ? layoutMode : 'radial',
  detailMode: 'compact',
  permissions: {editMode: 'collab', allowVotes: true},
  timer: null,
  watermark: null,
  liveWidgets: {},
  rootId: 'root',
  people: {},
  nodes: {
   root: {
    id: 'root',
    parentId: null,
    text: clampText(rootLabel, 240) || 'Kärna',
    description: '',
    hiddenNotes: '',
    tags: [],
    color: MINDMAP_COLORS[0],
    collapsed: false,
    votes: [],
    order: 0,
    dx: 0,
    dy: 0,
    authorId: 'system',
    authorName: 'System',
    createdAt
   }
  }
 };
}

function isDescendant(nodes, ancestorId, targetId) {
 let cur = nodes[targetId];
 let guard = 0;
 while (cur && guard++ < 200) {
  if (cur.id === ancestorId) return true;
  cur = cur.parentId ? nodes[cur.parentId] : null;
 }
 return false;
}

function collectSubtreeIds(nodes, rootId) {
 const out = new Set([rootId]);
 let added = true;
 while (added) {
  added = false;
  for (const n of Object.values(nodes)) {
   if (n.parentId && out.has(n.parentId) && !out.has(n.id)) {
    out.add(n.id);
    added = true;
   }
  }
 }
 return [...out];
}

export const MINDMAP_OPS = {
 'node.add'(state, op, actor, at) {
  if (state.closedAt && actor.role !== 'admin') return fail('Tankekartan är avslutad.');
  if (!canEditMindmap(state, actor)) return fail('Bara facilitatorn kan lägga till grenar just nu.');
  const parentId = isId(op.parentId) && state.nodes[op.parentId] ? op.parentId : state.rootId;
  if (Object.keys(state.nodes).length >= 250) return fail('Max 250 noder i en tankekarta.');
  const id = isId(op.id) && !state.nodes[op.id] ? op.id : `mm_${state.seq + 1}`;
  if (state.nodes[id]) return fail('Nod-id används redan.');
  const existingSiblings = Object.values(state.nodes)
   .filter(n => n.parentId === parentId)
   .sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || (a.id < b.id ? -1 : 1));
  let nextOrder = existingSiblings.length ? Math.max(...existingSiblings.map(n => n.order ?? 0)) + 1 : 0;
  const reorderedNodes = {};
  if ((op.insertDir === 'up' || op.insertDir === 'down') && op.anchorId) {
   const idx = existingSiblings.findIndex(s => s.id === op.anchorId);
   if (idx >= 0) {
    const insertAt = op.insertDir === 'up' ? idx : idx + 1;
    existingSiblings.forEach((sib, i) => {
     const ord = i >= insertAt ? i + 1 : i;
     if (sib.order !== ord) reorderedNodes[sib.id] = {...sib, order: ord};
    });
    nextOrder = insertAt;
   }
  }
  const dir = NODE_DIRS.has(op.dir) ? op.dir : null;
  const parent = state.nodes[parentId];
  const depthColor = MINDMAP_COLORS[(Object.keys(state.nodes).length + nextOrder) % MINDMAP_COLORS.length];
  const color = isHex(op.color) ? op.color : parentId === state.rootId ? depthColor : parent.color;
  const nodes = {
   ...state.nodes,
   ...reorderedNodes,
   [parentId]: parent.collapsed ? {...parent, collapsed: false} : parent,
   [id]: {
    id,
    parentId,
    text: clampText(op.text, 240) || 'Ny gren',
    description: clampMultiline(op.description, 1200),
    hiddenNotes: clampMultiline(op.hiddenNotes, 1000),
    tags: sanitizeTags(op.tags),
    color,
    collapsed: false,
    votes: [],
    order: nextOrder,
    dx: Number.isFinite(Number(op.dx)) ? Math.round(Number(op.dx)) : 0,
    dy: Number.isFinite(Number(op.dy)) ? Math.round(Number(op.dy)) : 0,
    ...(Number.isFinite(Number(op.w)) ? {w: Math.max(112, Math.min(560, Math.round(Number(op.w))))} : {}),
    ...(Number.isFinite(Number(op.h)) ? {h: Math.max(36, Math.min(360, Math.round(Number(op.h))))} : {}),
    ...(dir ? {dir} : {}),
    ...(Number.isFinite(Number(op.fx)) && Number.isFinite(Number(op.fy)) ? {fx: Math.round(Number(op.fx)), fy: Math.round(Number(op.fy))} : {}),
    ...(op.value !== undefined && op.value !== null && op.value !== '' && Number.isFinite(Number(op.value)) ? {value: Number(op.value)} : {}),
    ...(op.security && typeof op.security === 'object' ? {security: structuredClone(op.security)} : {}),
    ...(op.hidden ? {hidden: true} : {}),
    ...(op.redacted ? {redacted: true} : {}),
    ...(op.denyMode === 'invisible' || op.denyMode === 'redacted' ? {denyMode: op.denyMode} : {}),
    authorId: actor.id,
    authorName: actor.name,
    createdAt: at,
    ...(op.liveRef ? {liveRef: sanitizeLiveRef(op.liveRef)} : {})
   }
  };
  return {ok: true, state: {...state, nodes}, touched: {nodes: [id, parentId, ...Object.keys(reorderedNodes)]}};
 },

 'node.update'(state, op, actor) {
  if (state.closedAt && actor.role !== 'admin') return fail('Tankekartan är avslutad.');
  if (!canEditMindmap(state, actor)) return fail('Bara facilitatorn kan redigera grenar just nu.');
  const n = state.nodes[op.id];
  if (!n) return fail('Noden finns inte.');
  const text = typeof op.text === 'string' ? clampText(op.text, 240) : n.text;
  const description = typeof op.description === 'string' ? clampMultiline(op.description, 1200) : (n.description ?? '');
  const hiddenNotes = typeof op.hiddenNotes === 'string' ? clampMultiline(op.hiddenNotes, 1000) : (n.hiddenNotes ?? '');
  const tags = Array.isArray(op.tags) ? sanitizeTags(op.tags) : (n.tags ?? []);
  const color = isHex(op.color) ? op.color : n.color;
  const dx = op.dx !== undefined ? Math.max(-1200, Math.min(1200, Math.round(Number(op.dx) || 0))) : (n.dx ?? 0);
  const dy = op.dy !== undefined ? Math.max(-1200, Math.min(1200, Math.round(Number(op.dy) || 0))) : (n.dy ?? 0);
  const fx = op.fx !== undefined && Number.isFinite(Number(op.fx)) ? Math.round(Number(op.fx)) : n.fx;
  const fy = op.fy !== undefined && Number.isFinite(Number(op.fy)) ? Math.round(Number(op.fy)) : n.fy;
  const w = op.w === null ? undefined : op.w !== undefined && Number.isFinite(Number(op.w)) ? Math.max(112, Math.min(560, Math.round(Number(op.w)))) : n.w;
  const h = op.h === null ? undefined : op.h !== undefined && Number.isFinite(Number(op.h)) ? Math.max(36, Math.min(360, Math.round(Number(op.h)))) : n.h;
  const updated = {
   ...n,
   text: text || n.text,
   description,
   hiddenNotes,
   tags,
   color,
   dx,
   dy,
   ...(Number.isFinite(fx) && Number.isFinite(fy) ? {fx, fy} : {})
  };
  if (Number.isFinite(w)) updated.w = w;
  else delete updated.w;
  if (Number.isFinite(h)) updated.h = h;
  else delete updated.h;
  if (op.value === null || op.value === '') delete updated.value;
  else if (op.value !== undefined && Number.isFinite(Number(op.value))) updated.value = Number(op.value);
  if (op.security !== undefined) {
   if (op.security && typeof op.security === 'object') updated.security = structuredClone(op.security);
   else delete updated.security;
  }
  const nextNodes = {...state.nodes, [n.id]: updated};
  const touchedNodes = [n.id];
  if (op.recolorSubtree && isHex(op.color)) {
   for (const sid of collectSubtreeIds(state.nodes, n.id)) {
    if (sid !== n.id && nextNodes[sid]) {
     nextNodes[sid] = {...nextNodes[sid], color};
     touchedNodes.push(sid);
    }
   }
  }
  const nextTitle = n.id === state.rootId ? text || state.title : state.title;
  return {
   ok: true,
   state: {...state, title: nextTitle, nodes: nextNodes},
   touched: {nodes: touchedNodes, ...(nextTitle !== state.title ? {meta: true} : {})}
  };
 },

 'node.delete'(state, op, actor) {
  if (state.closedAt && actor.role !== 'admin') return fail('Tankekartan är avslutad.');
  if (!canEditMindmap(state, actor)) return fail('Bara facilitatorn kan ta bort grenar just nu.');
  const n = state.nodes[op.id];
  if (!n || n.id === state.rootId) return fail('Rotnoden kan inte tas bort.');
  if (actor.role !== 'admin' && n.authorId !== actor.id) return fail('Du kan bara ta bort dina egna grenar.');
  const toDelete = collectSubtreeIds(state.nodes, n.id);
  const nodes = {...state.nodes};
  for (const id of toDelete) delete nodes[id];
  return {ok: true, state: {...state, nodes}, touched: {nodes: toDelete}};
 },

 'node.move'(state, op, actor) {
  if (state.closedAt && actor.role !== 'admin') return fail('Tankekartan är avslutad.');
  if (!canEditMindmap(state, actor)) return fail('Bara facilitatorn kan flytta grenar.');
  const n = state.nodes[op.id];
  const target = state.nodes[op.newParentId];
  if (!n || !target || n.id === state.rootId) return fail('Ogiltig flytt.');
  if (isDescendant(state.nodes, n.id, target.id)) return fail('Kan inte flytta en gren in i sin egen undergren.');
  const nodes = {
   ...state.nodes,
   [n.id]: {...n, parentId: target.id, dx: 0, dy: 0},
   [target.id]: target.collapsed ? {...target, collapsed: false} : target
  };
  return {ok: true, state: {...state, nodes}, touched: {nodes: [n.id, target.id]}};
 },

 'node.toggleCollapse'(state, op) {
  const n = state.nodes[op.id];
  if (!n || n.id === state.rootId) return fail('Kan inte fälla ihop roten.');
  return {
   ok: true,
   state: {...state, nodes: {...state.nodes, [n.id]: {...n, collapsed: !n.collapsed}}},
   touched: {nodes: [n.id]}
  };
 },

 'node.vote'(state, op, actor) {
  if (!getMindmapPermissions(state).allowVotes && actor.role !== 'admin') return fail('Röstning är avstängd.');
  const n = state.nodes[op.id];
  if (!n || n.id === state.rootId) return fail('Välj en gren att rösta på.');
  const has = (n.votes ?? []).includes(actor.id);
  const votes = has ? n.votes.filter(id => id !== actor.id) : [...(n.votes ?? []), actor.id];
  return {
   ok: true,
   state: {...state, nodes: {...state.nodes, [n.id]: {...n, votes}}},
   touched: {nodes: [n.id]}
  };
 },

 'mindmap.resetLayout'(state, _op, actor) {
  if (!canEditMindmap(state, actor)) return fail('Bara facilitatorn kan återställa layout.');
  const nodes = {};
  const touched = [];
  for (const [id, n] of Object.entries(state.nodes)) {
   nodes[id] = {...n, dx: 0, dy: 0};
   touched.push(id);
  }
  return {ok: true, state: {...state, nodes}, touched: {nodes: touched}};
 },

 'mindmap.settings'(state, op, actor) {
  if (actor.role !== 'admin') return fail('Bara facilitatorn kan ändra inställningar.');
  const next = {...state};
  if (MINDMAP_DETAIL_MODES.includes(op.detailMode)) {
   next.detailMode = op.detailMode;
  }
  if (MINDMAP_LAYOUTS.includes(op.layoutMode)) {
   if (op.layoutMode === 'free' && state.layoutMode !== 'free') {
    const curLayout = layoutMindmap(state);
    const snapNodes = {};
    for (const [nid, node] of Object.entries(next.nodes || {})) {
     if (Number.isFinite(node.fx) && Number.isFinite(node.fy)) {
      snapNodes[nid] = node;
     } else {
      const p = curLayout.positions[nid];
      snapNodes[nid] = p ? {...node, fx: Math.round(p.x), fy: Math.round(p.y)} : node;
     }
    }
    next.nodes = snapNodes;
   } else if (op.layoutMode !== state.layoutMode && !op.keepOffsets) {
    const cleanNodes = {};
    for (const [nid, node] of Object.entries(next.nodes || {})) {
     cleanNodes[nid] = node.dx || node.dy ? {...node, dx: 0, dy: 0} : node;
    }
    next.nodes = cleanNodes;
   }
   next.layoutMode = op.layoutMode;
  }
  if (typeof op.theme === 'string') {
   const normalizedTheme = {ambience: 'space', aurora: 'space', sky: 'space', dark: 'space', water: 'ocean', light: 'simple'}[op.theme] ?? op.theme;
   if (['space', 'ocean', 'simple', 'consid', 'christmas'].includes(normalizedTheme)) next.theme = normalizedTheme;
  }
  if (op.permissions && typeof op.permissions === 'object') {
   const cur = getMindmapPermissions(state);
   next.permissions = {
    editMode: op.permissions.editMode === 'admin' ? 'admin' : op.permissions.editMode === 'collab' ? 'collab' : cur.editMode,
    allowVotes: op.permissions.allowVotes === undefined ? cur.allowVotes : Boolean(op.permissions.allowVotes)
   };
  }
  if ('timer' in op) {
   next.timer = op.timer && Number(op.timer.endsAt) > 0 ? {endsAt: Number(op.timer.endsAt), durationMs: Number(op.timer.durationMs) || 0} : null;
  }
  if ('watermark' in op) {
   next.watermark = op.watermark
    ? {
       preset: ['none', 'consid', 'custom'].includes(op.watermark.preset) ? op.watermark.preset : 'none',
       text: clampText(op.watermark.text, 60),
       style: ['center', 'tile', 'corner'].includes(op.watermark.style) ? op.watermark.style : 'center',
       opacity: Math.max(0.02, Math.min(0.4, Number(op.watermark.opacity) || 0.08))
      }
    : null;
  }
  return {ok: true, state: next, touched: {all: true}};
 },

 'widget.update'(state, op, actor, at) {
  if (state.closedAt && actor?.role !== 'admin') return fail('Tankekartan är avslutad.');
  const isLockedOrFrozen = Boolean(state.locked || state.frozen || state.settings?.frozen);
  const isGuest = !actor || actor.role === 'guest' || actor.isGuest === true || actor.via === 'name' || String(actor.id ?? '').startsWith('g:');
  const isViewer = actor?.role === 'viewer';
  const allowVotes = getMindmapPermissions(state).allowVotes !== false;
  if (String(op?.kind || '').toLowerCase() === 'poll' && String(op?.action || '').toLowerCase() === 'vote' && !allowVotes && actor?.role !== 'admin') {
   return fail('Röstning är avstängd.');
  }
  const canEdit = actor?.role === 'admin' || (!isLockedOrFrozen && !isGuest && !isViewer && canEditMindmap(state, actor));
  const allowGuestPoll = !state.closedAt && !isLockedOrFrozen && !isViewer && allowVotes;
  const prevWidgets = state.liveWidgets && typeof state.liveWidgets === 'object' && !Array.isArray(state.liveWidgets) ? state.liveWidgets : {};
  const res = applyLiveWidgetUpdate(prevWidgets, op, actor, at, {canEdit, allowGuestPoll, participants: []});
  if (!res.ok) return fail(res.error);
  return {ok: true, state: {...state, liveWidgets: res.state}, touched: {widgets: true}};
 },

 'projection.bind'(state, op, actor, at) {
  if (state.closedAt && actor?.role !== 'admin') return fail('Tankekartan är avslutad.');
  if (actor?.role === 'viewer') return fail('Läsbehörighet kan inte koppla live-projektion.');
  const b = op.binding;
  if (!b || typeof b !== 'object' || !b.id || !b.targetRoomId) return fail('Ogiltig projektionsbindning.');
  const clean = {
   id: clampText(String(b.id), 80),
   sourceTool: 'mindmap',
   sourceRoomId: clampText(String(b.sourceRoomId || state.id), 80),
   ...(b.sourceSubId ? {sourceSubId: clampText(String(b.sourceSubId), 64)} : {}),
   targetTool: clampText(String(b.targetTool || 'ark'), 32),
   targetRoomId: clampText(String(b.targetRoomId), 80),
   ...(b.targetSubId ? {targetSubId: clampText(String(b.targetSubId), 64)} : {}),
   direction: b.direction === 'one-way' ? 'one-way' : 'two-way',
   ...(b.entityMap && typeof b.entityMap === 'object' ? {entityMap: {...b.entityMap}} : {}),
   ...(b.lastSourceOpId ? {lastSourceOpId: String(b.lastSourceOpId)} : {}),
   ...(b.lastTargetOpId ? {lastTargetOpId: String(b.lastTargetOpId)} : {}),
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

function handleMindmapNodeMetaOp(state, op, actor, at) {
 if (state.closedAt && actor?.role !== 'admin') return fail('Tankekartan är avslutad.');
 if (actor?.role === 'viewer') return fail('Läsbehörighet kan inte ändra metadata.');
 const nodeId = op.id || op.nodeId || op.targetId;
 const n = state.nodes?.[nodeId];
 if (!n) return fail('Noden finns inte.');
 if (op.type === 'meta:setVote' && !getMindmapPermissions(state).allowVotes && actor?.role !== 'admin') {
  return fail('Röstning är avstängd.');
 }
 if (op.type === 'meta:setIcon' && !canEditMindmap(state, actor)) {
  return fail('Bara facilitatorn kan ändra ikon just nu.');
 }
 const res = applyMetaOpToEntity(n, op, actor, at);
 if (!res.changed) return {ok: true, state, touched: {}};
 return {ok: true, state: {...state, nodes: {...state.nodes, [n.id]: res.entity}}, touched: {nodes: [n.id]}};
}

for (const metaOpType of ITEM_META_OP_TYPES) {
 MINDMAP_OPS[metaOpType] = handleMindmapNodeMetaOp;
}

export function applyMindmapOp(state, op, actor = {id: 'sys', name: 'Facilitator', role: 'admin'}, at = Date.now()) {
 if (!op || typeof op.type !== 'string') return fail('Saknar operation.');
 const fn = MINDMAP_OPS[op.type];
 if (!fn) return fail(`Okänd mindmap-operation: ${op.type}`);
 const res = fn(state, op, actor, at);
 if (!res.ok) return res;
 return {ok: true, state: {...res.state, seq: state.seq + 1}, touched: res.touched ?? {}};
}

export function projectMindmapState(state) {
 if (!state || typeof state !== 'object') return state;
 const liveWidgets = state.liveWidgets && typeof state.liveWidgets === 'object' && !Array.isArray(state.liveWidgets) ? state.liveWidgets : {};
 return state.liveWidgets === liveWidgets ? state : {...state, liveWidgets};
}

export function patchForMindmap(state, touched) {
 if (touched.all) return {seq: state.seq, full: state};
 const patch = {seq: state.seq};
 if (touched.nodes?.length) {
  patch.nodes = {};
  for (const id of touched.nodes) patch.nodes[id] = state.nodes[id] ?? null;
 }
 if (touched.widgets) patch.liveWidgets = state.liveWidgets ?? {};
 if (touched.meta) patch.title = state.title;
 return patch;
}

export function applyMindmapPatch(state, patch) {
 if (patch.full) return patch.full;
 const next = {...state, seq: patch.seq ?? state.seq};
 if (patch.nodes) {
  next.nodes = {...state.nodes};
  for (const [id, node] of Object.entries(patch.nodes)) {
   if (node) next.nodes[id] = node;
   else delete next.nodes[id];
  }
 }
 if (patch.liveWidgets && typeof patch.liveWidgets === 'object') next.liveWidgets = patch.liveWidgets;
 if ('title' in patch) next.title = patch.title;
 return next;
}

function buildChildrenMap(nodes) {
 const children = new Map();
 for (const n of Object.values(nodes)) {
  if (!n.parentId || !nodes[n.parentId]) continue;
  const list = children.get(n.parentId) ?? [];
  list.push(n);
  children.set(n.parentId, list);
 }
 for (const list of children.values()) list.sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || (a.id < b.id ? -1 : 1));
 return children;
}

function resolveNodeOverlaps(rawPos, rootId, detailMode = 'compact') {
 const list = Object.values(rawPos);
 if (list.length < 2) return;
 const dims = new Map();
 const isRich = detailMode !== 'compact';
 for (const p of list) {
  const len = String(p.node?.text || '').length;
  const descLines = isRich && p.node?.description ? Math.min(3, Math.ceil(String(p.node.description).length / 32)) : 0;
  const secretExtra = detailMode === 'facilitator' && p.node?.hiddenNotes ? 26 : 0;
  const isRoot = p.id === rootId;
  const autoW = isRoot ? Math.max(170, Math.min(270, len * 9.2 + 76)) : Math.max(isRich ? 190 : 144, Math.min(266, len * 8.6 + 70));
  const autoH = (isRoot ? 60 : 52) + descLines * 16 + secretExtra;
  dims.set(p.id, {
   w: Number.isFinite(p.node?.w) ? Math.max(autoW, p.node.w) : autoW,
   h: Number.isFinite(p.node?.h) ? Math.max(autoH, p.node.h) : autoH
  });
 }
 const padX = 20;
 const padY = 20;
 for (let iter = 0; iter < 28; iter++) {
  let moved = false;
  for (let i = 0; i < list.length; i++) {
   for (let j = i + 1; j < list.length; j++) {
    const a = list[i];
    const b = list[j];
    const da = dims.get(a.id);
    const db = dims.get(b.id);
    const reqX = (da.w + db.w) / 2 + padX;
    const reqY = (da.h + db.h) / 2 + padY;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);
    if (absX < reqX && absY < reqY) {
     moved = true;
     const overlapX = reqX - absX;
     const overlapY = reqY - absY;
     let shiftX = 0;
     let shiftY = 0;
     if (overlapY <= overlapX * 1.15) {
      shiftY = (dy >= 0 ? 1 : -1) * (overlapY / 2 + 2);
     } else {
      shiftX = (dx >= 0 ? 1 : -1) * (overlapX / 2 + 2);
     }
     if (a.id === rootId) {
      b.x += shiftX * 2;
      b.y += shiftY * 2;
     } else if (b.id === rootId) {
      a.x -= shiftX * 2;
      a.y -= shiftY * 2;
     } else {
      a.x -= shiftX;
      a.y -= shiftY;
      b.x += shiftX;
      b.y += shiftY;
     }
    }
   }
  }
  if (!moved) break;
 }
 for (const p of list) {
  p.x = Math.round(p.x);
  p.y = Math.round(p.y);
 }
}

/** Beräkna layout (radial, bilateral eller tree) med x/y för varje synlig nod + kanter. */
export function layoutMindmap(state, modeOverride = null) {
 const nodes = state.nodes ?? {};
 const children = buildChildrenMap(nodes);
 const mode = MINDMAP_LAYOUTS.includes(modeOverride) ? modeOverride : MINDMAP_LAYOUTS.includes(state.layoutMode) ? state.layoutMode : 'radial';

 const leafCount = new Map();
 const countLeaves = id => {
  const n = nodes[id];
  if (!n) return 0;
  const kids = n.collapsed ? [] : (children.get(id) ?? []);
  if (!kids.length) {
   leafCount.set(id, 1);
   return 1;
  }
  const sum = kids.reduce((acc, k) => acc + countLeaves(k.id), 0);
  leafCount.set(id, Math.max(1, sum));
  return leafCount.get(id);
 };
 countLeaves(state.rootId);

 const positions = {};
 const edges = [];

 if (mode === 'radial') {
  const root = nodes[state.rootId];
  const rawPos = {};
  if (root) rawPos[root.id] = {id: root.id, node: root, x: 0, y: 0, depth: 0, childCount: (children.get(root.id) ?? []).length, side: 'center'};

  const placeRadial = (id, depth, aStart, aEnd) => {
   const n = nodes[id];
   if (!n || n.collapsed) return;
   const kids = children.get(id) ?? [];
   if (!kids.length) return;
   const total = kids.reduce((acc, k) => acc + (leafCount.get(k.id) ?? 1), 0);
   let cur = aStart;
   const radius = depth === 0 ? 225 : 185;
   const parentPos = rawPos[id];
   for (const kid of kids) {
    const share = (leafCount.get(kid.id) ?? 1) / total;
    const span = (aEnd - aStart) * share;
    const mid = cur + span / 2;
    const px = parentPos.x + Math.cos(mid) * radius;
    const py = parentPos.y + Math.sin(mid) * radius;
    rawPos[kid.id] = {
     id: kid.id,
     node: kid,
     x: Math.round(px),
     y: Math.round(py),
     depth: depth + 1,
     childCount: (children.get(kid.id) ?? []).length,
     side: Math.cos(mid) >= 0 ? 'right' : 'left'
    };
    edges.push({from: id, to: kid.id, color: kid.color, depth: depth + 1});
    placeRadial(kid.id, depth + 1, cur, cur + span);
    cur += span;
   }
  };
  const topKids = root && !root.collapsed ? (children.get(root.id) ?? []) : [];
  const hasDir = topKids.some(k => NODE_DIRS.has(k.dir));
  if (!hasDir) {
   placeRadial(state.rootId, 0, -Math.PI, Math.PI);
  } else {
   const buckets = {right: [], down: [], left: [], up: []};
   for (const k of topKids) buckets[NODE_DIRS.has(k.dir) ? k.dir : 'right'].push(k);
   const placeDirectionalSubtree = (parentId, depth, parentAngle, span, fixedSide) => {
    const n = nodes[parentId];
    if (!n || n.collapsed) return;
    const kids = children.get(parentId) ?? [];
    if (!kids.length) return;
    const total = kids.reduce((acc, k) => acc + (leafCount.get(k.id) ?? 1), 0);
    let cur = parentAngle - span / 2;
    const radius = depth === 0 ? 225 : 185;
    const parentPos = rawPos[parentId];
    for (const kid of kids) {
     const share = (leafCount.get(kid.id) ?? 1) / total;
     const subSpan = span * share;
     const mid = cur + subSpan / 2;
     rawPos[kid.id] = {
      id: kid.id,
      node: kid,
      x: Math.round(parentPos.x + Math.cos(mid) * radius),
      y: Math.round(parentPos.y + Math.sin(mid) * radius),
      depth: depth + 1,
      childCount: (children.get(kid.id) ?? []).length,
      side: fixedSide
     };
     edges.push({from: parentId, to: kid.id, color: kid.color, depth: depth + 1});
     const childFan = Math.min(Math.PI * 0.45, Math.max(0.32, ((children.get(kid.id) ?? []).length || 1) * 0.34));
     placeDirectionalSubtree(kid.id, depth + 1, mid, childFan, fixedSide);
     cur += subSpan;
    }
   };
   const placeBucket = (kids, baseAngle, dirKey, reverseSweep = false) => {
    if (!kids.length) return;
    const ordered = reverseSweep ? [...kids].reverse() : kids;
    const total = ordered.reduce((acc, k) => acc + (leafCount.get(k.id) ?? 1), 0);
    const span = Math.min(Math.PI * 0.62, Math.max(0.36, total * 0.42));
    let cur = baseAngle - span / 2;
    for (const kid of ordered) {
     const share = (leafCount.get(kid.id) ?? 1) / total;
     const subSpan = span * share;
     const mid = cur + subSpan / 2;
     rawPos[kid.id] = {
      id: kid.id,
      node: kid,
      x: Math.round(Math.cos(mid) * 225),
      y: Math.round(Math.sin(mid) * 225),
      depth: 1,
      childCount: (children.get(kid.id) ?? []).length,
      side: dirKey
     };
     edges.push({from: state.rootId, to: kid.id, color: kid.color, depth: 1});
     const childFan = Math.min(Math.PI * 0.45, Math.max(0.32, ((children.get(kid.id) ?? []).length || 1) * 0.34));
     placeDirectionalSubtree(kid.id, 1, mid, childFan, dirKey);
     cur += subSpan;
    }
   };
   placeBucket(buckets.right, 0, 'right', false);
   placeBucket(buckets.down, Math.PI / 2, 'down', true);
   placeBucket(buckets.left, Math.PI, 'left', true);
   placeBucket(buckets.up, -Math.PI / 2, 'up', false);
  }

  // Apply user dx/dy offsets, then resolve overlaps and normalize into positive canvas space
  for (const p of Object.values(rawPos)) {
   p.x += p.node.dx ?? 0;
   p.y += p.node.dy ?? 0;
  }
  resolveNodeOverlaps(rawPos, state.rootId, state.detailMode || 'compact');
  const vals = Object.values(rawPos);
  const minX = vals.length ? Math.min(...vals.map(v => v.x)) : 0;
  const maxX = vals.length ? Math.max(...vals.map(v => v.x)) : 0;
  const minY = vals.length ? Math.min(...vals.map(v => v.y)) : 0;
  const maxY = vals.length ? Math.max(...vals.map(v => v.y)) : 0;
  const padX = 240;
  const padY = 140;
  for (const [id, p] of Object.entries(rawPos)) {
   positions[id] = {...p, x: p.x - minX + padX, y: p.y - minY + padY};
  }
  return {positions, edges, width: Math.max(820, maxX - minX + padX * 2 + 120), height: Math.max(540, maxY - minY + padY * 2)};
 }

 if (mode === 'bilateral') {
  const root = nodes[state.rootId];
  const topKids = root && !root.collapsed ? (children.get(root.id) ?? []) : [];
  const rightKids = [];
  const leftKids = [];
  const upKids = [];
  const downKids = [];
  let altIdx = 0;
  for (const k of topKids) {
   if (k.dir === 'right') rightKids.push(k);
   else if (k.dir === 'left') leftKids.push(k);
   else if (k.dir === 'up') upKids.push(k);
   else if (k.dir === 'down') downKids.push(k);
   else if (altIdx++ % 2 === 0) rightKids.push(k);
   else leftKids.push(k);
  }
  const rawPos = {};
  if (root) rawPos[root.id] = {id: root.id, node: root, x: 0, y: 0, depth: 0, childCount: topKids.length, side: 'center'};

  const placeOrganicSide = (kids, baseAngle, arcSpan, sideName, reverseSweep = false) => {
   if (!kids.length) return;
   const ordered = reverseSweep ? [...kids].reverse() : kids;
   const totalLeaves = ordered.reduce((acc, k) => acc + (leafCount.get(k.id) ?? 1), 0);
   let curAngle = baseAngle - arcSpan / 2;

   const placeSub = (parentId, kid, depth, angle) => {
    const parentPos = rawPos[parentId];
    const radius = depth === 1 ? 250 + Math.min(80, (leafCount.get(kid.id) ?? 1) * 14) : 190;
    const rx = depth === 1 ? radius * 1.08 : radius;
    const ry = depth === 1 ? radius * 0.88 : radius * 0.92;
    rawPos[kid.id] = {
     id: kid.id,
     node: kid,
     x: Math.round(parentPos.x + Math.cos(angle) * rx),
     y: Math.round(parentPos.y + Math.sin(angle) * ry),
     depth,
     childCount: (children.get(kid.id) ?? []).length,
     side: sideName
    };
    if (kid.collapsed) return;
    const subKids = children.get(kid.id) ?? [];
    if (!subKids.length) return;
    const subSpan = Math.min(Math.PI * 0.85, Math.max(0.55, subKids.length * 0.36));
    const startA = angle - subSpan / 2;
    subKids.forEach((ch, idx) => {
     const chAngle = subKids.length === 1 ? angle : startA + (subSpan * idx) / (subKids.length - 1);
     edges.push({from: kid.id, to: ch.id, color: ch.color, depth: depth + 1});
     placeSub(kid.id, ch, depth + 1, chAngle);
    });
   };

   for (const kid of ordered) {
    const share = (leafCount.get(kid.id) ?? 1) / totalLeaves;
    const span = arcSpan * share;
    const mid = curAngle + span / 2;
    edges.push({from: state.rootId, to: kid.id, color: kid.color, depth: 1});
    placeSub(state.rootId, kid, 1, mid);
    curAngle += span;
   }
  };

  const hasPole = upKids.length > 0 || downKids.length > 0;
  const sideMax = hasPole ? Math.PI * 0.56 : Math.PI * 0.82;
  placeOrganicSide(rightKids, 0, hasPole ? Math.min(sideMax, Math.max(0.42, rightKids.length * 0.42)) : sideMax, 'right', false);
  placeOrganicSide(leftKids, Math.PI, hasPole ? Math.min(sideMax, Math.max(0.42, leftKids.length * 0.42)) : sideMax, 'left', true);
  placeOrganicSide(upKids, -Math.PI / 2, Math.min(Math.PI * 0.52, Math.max(0.38, upKids.length * 0.42)), 'up', false);
  placeOrganicSide(downKids, Math.PI / 2, Math.min(Math.PI * 0.52, Math.max(0.38, downKids.length * 0.42)), 'down', true);

  for (const p of Object.values(rawPos)) {
   p.x += p.node.dx ?? 0;
   p.y += p.node.dy ?? 0;
  }
  resolveNodeOverlaps(rawPos, state.rootId, state.detailMode || 'compact');
  const vals = Object.values(rawPos);
  const minX = vals.length ? Math.min(...vals.map(v => v.x)) : 0;
  const maxX = vals.length ? Math.max(...vals.map(v => v.x)) : 0;
  const minY = vals.length ? Math.min(...vals.map(v => v.y)) : 0;
  const maxY = vals.length ? Math.max(...vals.map(v => v.y)) : 0;
  const padX = 240;
  const padY = 130;
  for (const [id, p] of Object.entries(rawPos)) {
   positions[id] = {...p, x: p.x - minX + padX, y: p.y - minY + padY};
  }
  return {positions, edges, width: Math.max(820, maxX - minX + padX * 2 + 120), height: Math.max(540, maxY - minY + padY * 2)};
 }

 if (mode === 'free') {
  const rawPos = {};
  const walkFree = (id, depth, fallbackX, fallbackY) => {
   const n = nodes[id];
   if (!n) return;
   const px = Number.isFinite(Number(n.fx)) ? Number(n.fx) : fallbackX + (n.dx ?? 0);
   const py = Number.isFinite(Number(n.fy)) ? Number(n.fy) : fallbackY + (n.dy ?? 0);
   const kids = children.get(id) ?? [];
   rawPos[id] = {
    id,
    node: n,
    x: Math.round(px),
    y: Math.round(py),
    depth,
    childCount: kids.length,
    side: px >= (rawPos[state.rootId]?.x ?? px) ? 'right' : 'left'
   };
   if (n.collapsed) return;
   kids.forEach((kid, idx) => {
    edges.push({from: id, to: kid.id, color: kid.color, depth: depth + 1});
    const offsetY = (idx - (kids.length - 1) / 2) * 90;
    walkFree(kid.id, depth + 1, px + 230, py + offsetY);
   });
  };
  walkFree(state.rootId, 0, 420, 270);
  const vals = Object.values(rawPos);
  const minX = vals.length ? Math.min(...vals.map(v => v.x)) : 0;
  const maxX = vals.length ? Math.max(...vals.map(v => v.x)) : 0;
  const minY = vals.length ? Math.min(...vals.map(v => v.y)) : 0;
  const maxY = vals.length ? Math.max(...vals.map(v => v.y)) : 0;
  const padX = 200;
  const padY = 120;
  for (const [id, p] of Object.entries(rawPos)) {
   positions[id] = {...p, x: p.x - minX + padX, y: p.y - minY + padY};
  }
  return {positions, edges, width: Math.max(820, maxX - minX + padX * 2 + 120), height: Math.max(540, maxY - minY + padY * 2)};
 }

 if (mode === 'tree-v') {
  const isRich = (state.detailMode || 'compact') !== 'compact';
  const colW = isRich ? 255 : 205;
  const rowH = isRich ? 148 : 108;
  const placeVerticalTree = (id, depth, leftCol) => {
   const n = nodes[id];
   if (!n) return;
   const span = leafCount.get(id) ?? 1;
   const centerCol = leftCol + (span - 1) / 2;
   positions[id] = {
    id,
    node: n,
    x: Math.round(160 + centerCol * colW + (n.dx ?? 0)),
    y: Math.round(72 + depth * rowH + (n.dy ?? 0)),
    depth,
    childCount: (children.get(id) ?? []).length,
    side: 'bottom'
   };
   if (n.collapsed) return;
   let cur = leftCol;
   for (const kid of children.get(id) ?? []) {
    edges.push({from: id, to: kid.id, color: kid.color, depth: depth + 1});
    placeVerticalTree(kid.id, depth + 1, cur);
    cur += leafCount.get(kid.id) ?? 1;
   }
  };
  placeVerticalTree(state.rootId, 0, 0);
  const vals = Object.values(positions);
  const width = vals.length ? Math.max(820, Math.max(...vals.map(v => v.x)) + 200) : 820;
  const height = vals.length ? Math.max(520, Math.max(...vals.map(v => v.y)) + 140) : 520;
  return {positions, edges, width, height};
 }

 // Default / classic 'tree' layout (left-to-right horizontal)
 const isRich = (state.detailMode || 'compact') !== 'compact';
 const rowH = isRich ? 112 : 76;
 const colW = isRich ? 265 : 225;
 const placeTree = (id, depth, topRow) => {
  const n = nodes[id];
  if (!n) return;
  const span = leafCount.get(id) ?? 1;
  const centerRow = topRow + (span - 1) / 2;
  positions[id] = {
   id,
   node: n,
   x: 48 + depth * colW + (n.dx ?? 0),
   y: 54 + centerRow * rowH + (n.dy ?? 0),
   depth,
   childCount: (children.get(id) ?? []).length,
   side: 'right'
  };
  if (n.collapsed) return;
  let cur = topRow;
  for (const kid of children.get(id) ?? []) {
   edges.push({from: id, to: kid.id, color: kid.color, depth: depth + 1});
   placeTree(kid.id, depth + 1, cur);
   cur += leafCount.get(kid.id) ?? 1;
  }
 };

 placeTree(state.rootId, 0, 0);
 const vals = Object.values(positions);
 const width = vals.length ? Math.max(760, Math.max(...vals.map(v => v.x)) + 240) : 760;
 const height = vals.length ? Math.max(460, Math.max(...vals.map(v => v.y)) + 100) : 460;
 return {positions, edges, width, height};
}

/** Omvandla valda grenar eller toppröstade noder till Live Board-lappar. */
export function toLiveBoardItems(state, rootNodeId = null, limit = 8) {
 const nodes = Object.values(state.nodes ?? {}).filter(n => n.id !== state.rootId);
 const chosen =
  rootNodeId && state.nodes[rootNodeId]
   ? collectSubtreeIds(state.nodes, rootNodeId)
      .map(id => state.nodes[id])
      .filter(Boolean)
   : nodes.sort((a, b) => (b.votes?.length ?? 0) - (a.votes?.length ?? 0) || a.createdAt - b.createdAt);
 return chosen.slice(0, limit).map(n => ({
  kind: 'note',
  text: n.text,
  color: '#fef08a'
 }));
}
