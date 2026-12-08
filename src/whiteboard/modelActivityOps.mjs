// Check-in-, tidskapsel-, inbäddnings-, effekt-, widget- och projektionsoperationer för live-whiteboarden.

import {applyLiveWidgetUpdate} from '../suite/liveWidgets.mjs';
import {noteFromInput} from './modelBuilders.mjs';
import {CURSOR_COLORS, LIMITS, clampText, colorFor, fail, isId, newId, num, safeStr, withNote} from './modelState.mjs';

export const ACTIVITY_OPS = {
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
    status: /** @type {'open'} */ ('open')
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
