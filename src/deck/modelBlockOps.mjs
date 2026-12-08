// Operationer för fria text-/mediablock och itemMeta på slides och block i Studio | Deck.

import {ITEM_META_OP_TYPES, applyMetaOpToEntity} from '../core/itemMeta.mjs';
import {regenerateLiveWidgetIdsInText} from '../suite/liveWidgets.mjs';
import {sanitizeFreeBlock, sanitizeOffsets} from './modelSlide.mjs';
import {canEditSlides, fail} from './modelState.mjs';

function handleDeckMetaOp(state, op, actor, at) {
 if (actor?.role === 'viewer') return fail('Läsbehörighet kan inte ändra metadata.');
 const rawTid = String(op.targetId ?? '');
 let slideId = op.slideId || state.activeSlideId;
 let blockId = op.blockId || null;
 if (rawTid.startsWith('block:')) {
  const parts = rawTid.split(':');
  if (parts[1]) slideId = parts[1];
  if (parts[2]) blockId = parts[2];
 } else if (rawTid.startsWith('slide:')) {
  slideId = rawTid.slice(6) || slideId;
 }
 const slides = Array.isArray(state.slides) ? state.slides : [];
 const idx = slides.findIndex(s => s.id === slideId);
 if (idx < 0) return fail('Sliden finns inte.');
 const slide = slides[idx];
 if (op.type === 'meta:setIcon' && !canEditSlides(state, actor)) {
  return fail('Behörighet saknas för att ändra ikon.');
 }
 if (blockId) {
  const curBlocks = Array.isArray(slide.freeBlocks) ? slide.freeBlocks : [];
  const bIdx = curBlocks.findIndex(b => b.id === blockId);
  if (bIdx < 0) return fail('Textblocket finns inte.');
  const res = applyMetaOpToEntity(curBlocks[bIdx], op, actor, at);
  if (!res.changed) return {ok: true, state, touched: {}};
  const nextBlocks = curBlocks.map((b, i) => (i === bIdx ? res.entity : b));
  const nextSlides = slides.map((s, i) => (i === idx ? {...s, freeBlocks: nextBlocks} : s));
  return {ok: true, state: {...state, slides: nextSlides}, touched: {slides: true}};
 }
 const res = applyMetaOpToEntity(slide, op, actor, at);
 if (!res.changed) return {ok: true, state, touched: {}};
 const nextSlides = slides.map((s, i) => (i === idx ? res.entity : s));
 return {ok: true, state: {...state, slides: nextSlides}, touched: {slides: true}};
}

export const BLOCK_OPS = {
 'slide.addFreeBlock'(state, op, actor) {
  if (!canEditSlides(state, actor)) return fail('Behörighet saknas för att lägga till fria textblock.');
  const idx = state.slides.findIndex(s => s.id === (op.slideId || state.activeSlideId));
  if (idx < 0) return fail('Sliden finns inte.');
  const prev = state.slides[idx];
  const curBlocks = Array.isArray(prev.freeBlocks) ? prev.freeBlocks : [];
  if (curBlocks.length >= 24) return fail('Max 24 fria textblock per slide.');
  const fallbackId = `fb_${(state.seq ?? 0) + 1}_${curBlocks.length + 1}`;
  const rawBlock = op.block && typeof op.block === 'object' ? op.block : op;
  const block = sanitizeFreeBlock(rawBlock, fallbackId);
  if (curBlocks.some(b => b.id === block.id)) block.id = `${block.id}_${curBlocks.length + 1}`;
  const slides = state.slides.map((s, i) => (i === idx ? {...s, freeBlocks: [...curBlocks, block]} : s));
  return {ok: true, state: {...state, slides}, touched: {slides: true}};
 },

 'slide.updateFreeBlock'(state, op, actor) {
  if (!canEditSlides(state, actor)) return fail('Behörighet saknas för att uppdatera textblock.');
  const idx = state.slides.findIndex(s => s.id === (op.slideId || state.activeSlideId));
  if (idx < 0) return fail('Sliden finns inte.');
  const prev = state.slides[idx];
  const curBlocks = Array.isArray(prev.freeBlocks) ? prev.freeBlocks : [];
  const bIdx = curBlocks.findIndex(b => b.id === op.blockId);
  if (bIdx < 0) return fail('Textblocket finns inte.');
  const nextBlock = sanitizeFreeBlock(
   {
    ...curBlocks[bIdx],
    ...(op.patch || {}),
    id: curBlocks[bIdx].id,
    ...(actor?.id ? {updatedById: actor.id} : {}),
    ...(actor?.name ? {updatedByName: actor.name} : {})
   },
   curBlocks[bIdx].id
  );
  const nextBlocks = curBlocks.map((b, i) => (i === bIdx ? nextBlock : b));
  const slides = state.slides.map((s, i) => (i === idx ? {...s, freeBlocks: nextBlocks} : s));
  return {ok: true, state: {...state, slides}, touched: {slides: true}};
 },

 'slide.deleteFreeBlock'(state, op, actor) {
  if (!canEditSlides(state, actor)) return fail('Behörighet saknas för att ta bort textblock.');
  const idx = state.slides.findIndex(s => s.id === (op.slideId || state.activeSlideId));
  if (idx < 0) return fail('Sliden finns inte.');
  const prev = state.slides[idx];
  const curBlocks = Array.isArray(prev.freeBlocks) ? prev.freeBlocks : [];
  const nextBlocks = curBlocks.filter(b => b.id !== op.blockId);
  if (nextBlocks.length === curBlocks.length) return {ok: true, state, touched: {}};
  const slides = state.slides.map((s, i) => (i === idx ? {...s, freeBlocks: nextBlocks} : s));
  return {ok: true, state: {...state, slides}, touched: {slides: true}};
 },

 'slide.reorderFreeBlock'(state, op, actor) {
  if (!canEditSlides(state, actor)) return fail('Behörighet saknas för att ändra lagerordning.');
  const idx = state.slides.findIndex(s => s.id === (op.slideId || state.activeSlideId));
  if (idx < 0) return fail('Sliden finns inte.');
  const action = op.action;
  if (!['forward', 'backward', 'front', 'back'].includes(action)) return fail('Ogiltig lagerordning.');
  const prev = state.slides[idx];
  const curBlocks = Array.isArray(prev.freeBlocks) ? prev.freeBlocks : [];
  const requestedIds = Array.isArray(op.blockIds) && op.blockIds.length > 0 ? op.blockIds.filter(Boolean) : op.blockId ? [op.blockId] : [];
  const existingSet = new Set(curBlocks.map(b => b.id));
  const targetIds = requestedIds.filter(id => existingSet.has(id));
  if (targetIds.length === 0) return fail('Textblocket finns inte.');
  const targetSet = new Set(targetIds);

  const ordered = curBlocks.map((b, i) => ({b, i, effZ: Number.isFinite(b.zIndex) ? b.zIndex : i})).sort((a, b) => a.effZ - b.effZ || a.i - b.i);

  let nextOrder;
  if (action === 'front') {
   nextOrder = [...ordered.filter(x => !targetSet.has(x.b.id)), ...ordered.filter(x => targetSet.has(x.b.id))];
  } else if (action === 'back') {
   nextOrder = [...ordered.filter(x => targetSet.has(x.b.id)), ...ordered.filter(x => !targetSet.has(x.b.id))];
  } else if (action === 'forward') {
   nextOrder = [...ordered];
   for (let i = nextOrder.length - 2; i >= 0; i--) {
    if (targetSet.has(nextOrder[i].b.id) && !targetSet.has(nextOrder[i + 1].b.id)) {
     [nextOrder[i], nextOrder[i + 1]] = [nextOrder[i + 1], nextOrder[i]];
    }
   }
  } else {
   nextOrder = [...ordered];
   for (let i = 1; i < nextOrder.length; i++) {
    if (targetSet.has(nextOrder[i].b.id) && !targetSet.has(nextOrder[i - 1].b.id)) {
     [nextOrder[i], nextOrder[i - 1]] = [nextOrder[i - 1], nextOrder[i]];
    }
   }
  }

  const zMap = new Map(nextOrder.map((entry, rank) => [entry.b.id, rank + 1]));
  const nextBlocks = curBlocks.map(b => sanitizeFreeBlock({...b, zIndex: zMap.get(b.id)}, b.id));
  const slides = state.slides.map((s, i) => (i === idx ? {...s, freeBlocks: nextBlocks} : s));
  return {ok: true, state: {...state, slides}, touched: {slides: true}};
 },

 'slide.moveBlocks'(state, op, actor) {
  if (!canEditSlides(state, actor)) return fail('Behörighet saknas för att flytta block.');
  const idx = state.slides.findIndex(s => s.id === (op.slideId || state.activeSlideId));
  if (idx < 0) return fail('Sliden finns inte.');
  const prev = state.slides[idx];
  const curBlocks = Array.isArray(prev.freeBlocks) ? prev.freeBlocks : [];
  const patchMap = new Map();
  if (Array.isArray(op.freeBlockPatches)) {
   for (const p of op.freeBlockPatches) {
    if (p && typeof p.id === 'string' && p.id) patchMap.set(p.id, p);
   }
  }
  const nextBlocks =
   patchMap.size > 0
    ? curBlocks.map(b => {
       const p = patchMap.get(b.id);
       if (!p) return b;
       return sanitizeFreeBlock(
        {
         ...b,
         ...(p.x !== undefined ? {x: p.x} : {}),
         ...(p.y !== undefined ? {y: p.y} : {}),
         id: b.id,
         ...(actor?.id ? {updatedById: actor.id} : {}),
         ...(actor?.name ? {updatedByName: actor.name} : {})
        },
        b.id
       );
      })
    : curBlocks;
  const hasOffsetsPatch = op.offsetsPatch && typeof op.offsetsPatch === 'object' && !Array.isArray(op.offsetsPatch);
  const nextOffsets = hasOffsetsPatch ? sanitizeOffsets({...(prev.offsets ?? {}), ...op.offsetsPatch}) : prev.offsets;
  const slides = state.slides.map((s, i) => (i === idx ? {...s, freeBlocks: nextBlocks, offsets: nextOffsets} : s));
  return {ok: true, state: {...state, slides}, touched: {slides: true}};
 },

 'slide.deleteBlocks'(state, op, actor) {
  if (!canEditSlides(state, actor)) return fail('Behörighet saknas för att ta bort block.');
  const idx = state.slides.findIndex(s => s.id === (op.slideId || state.activeSlideId));
  if (idx < 0) return fail('Sliden finns inte.');
  const prev = state.slides[idx];
  const curBlocks = Array.isArray(prev.freeBlocks) ? prev.freeBlocks : [];
  const ids = new Set(Array.isArray(op.blockIds) ? op.blockIds.filter(Boolean) : op.blockId ? [op.blockId] : []);
  if (ids.size === 0) return {ok: true, state, touched: {}};
  const nextBlocks = curBlocks.filter(b => !ids.has(b.id));
  if (nextBlocks.length === curBlocks.length) return {ok: true, state, touched: {}};
  const slides = state.slides.map((s, i) => (i === idx ? {...s, freeBlocks: nextBlocks} : s));
  return {ok: true, state: {...state, slides}, touched: {slides: true}};
 },

 'slide.duplicateFreeBlocks'(state, op, actor) {
  if (!canEditSlides(state, actor)) return fail('Behörighet saknas för att duplicera textblock.');
  const idx = state.slides.findIndex(s => s.id === (op.slideId || state.activeSlideId));
  if (idx < 0) return fail('Sliden finns inte.');
  const prev = state.slides[idx];
  const curBlocks = Array.isArray(prev.freeBlocks) ? prev.freeBlocks : [];
  const idSet = new Set(Array.isArray(op.blockIds) ? op.blockIds.filter(Boolean) : op.blockId ? [op.blockId] : []);
  const sources = curBlocks.filter(b => idSet.has(b.id));
  if (sources.length === 0) return fail('Välj minst ett textblock att duplicera.');
  if (curBlocks.length + sources.length > 24) return fail('Max 24 fria textblock per slide.');

  const hasNum = v => v !== null && v !== undefined && v !== '' && typeof v !== 'boolean' && Number.isFinite(Number(v));
  const dx = hasNum(op.dx) ? Number(op.dx) : 3;
  const dy = hasNum(op.dy) ? Number(op.dy) : 4;
  const usedIds = new Set(curBlocks.map(b => b.id));
  const hasZ = curBlocks.some(b => Number.isFinite(b.zIndex));
  const maxZ = curBlocks.reduce((m, b, i) => Math.max(m, Number.isFinite(b.zIndex) ? b.zIndex : i + 1), 0);

  const clampOnly = op.clampOnly === true;

  const clones = sources.map((b, i) => {
   let candidate = `fb_${(state.seq ?? 0) + 1}_${curBlocks.length + i + 1}`;
   let salt = 1;
   while (usedIds.has(candidate)) {
    candidate = `fb_${(state.seq ?? 0) + 1}_${curBlocks.length + i + 1}_${salt++}`;
   }
   usedIds.add(candidate);
   const rawX = clampOnly || (b.x + dx <= 92 && b.x + dx >= 0) ? b.x + dx : b.x - dx;
   const rawY = clampOnly || (b.y + dy <= 90 && b.y + dy >= 0) ? b.y + dy : b.y - dy;
   return sanitizeFreeBlock(
    {
     ...b,
     id: candidate,
     ...(typeof b.text === 'string' ? {text: regenerateLiveWidgetIdsInText(b.text)} : {}),
     ...(typeof b.title === 'string' ? {title: regenerateLiveWidgetIdsInText(b.title)} : {}),
     x: Math.max(0, Math.min(92, rawX)),
     y: Math.max(0, Math.min(90, rawY)),
     ...(hasZ ? {zIndex: Math.min(999, maxZ + i + 1)} : {}),
     ...(actor?.id ? {updatedById: actor.id} : {}),
     ...(actor?.name ? {updatedByName: actor.name} : {})
    },
    candidate
   );
  });

  const slides = state.slides.map((s, i) => (i === idx ? {...s, freeBlocks: [...curBlocks, ...clones]} : s));
  return {ok: true, state: {...state, slides}, touched: {slides: true}};
 }
};

for (const metaOpType of ITEM_META_OP_TYPES) {
 BLOCK_OPS[metaOpType] = handleDeckMetaOp;
}
