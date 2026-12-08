// Slide-CRUD-, ordning-, spotlight- och Source-kopplingsoperationer för Studio | Deck.

import {createSourceBinding, freezeSourceBinding, unfreezeSourceBinding} from '../protocol/contract.mjs';
import {makeSlide} from './modelSlide.mjs';
import {canAddSlides, canEditSlides, clampText, fail, isId} from './modelState.mjs';

export const SLIDE_OPS = {
 'slide.goto'(state, op, actor) {
  if (actor.role !== 'admin') return fail('Bara facilitatorn kan styra allas aktiva slide.');
  const exists = state.slides.some(s => s.id === op.slideId);
  if (!exists) return fail('Sliden finns inte.');
  return {
   ok: true,
   state: {...state, activeSlideId: op.slideId},
   touched: {meta: true}
  };
 },

 'slide.step'(state, op, actor) {
  if (!canEditSlides(state, actor)) return fail('Bara facilitatorn kan stega avslöjandet.');
  const idx = state.slides.findIndex(s => s.id === (op.slideId || state.activeSlideId));
  if (idx < 0) return fail('Sliden finns inte.');
  const prev = state.slides[idx];
  const nextStep =
   typeof op.step === 'number' ? Math.max(0, Math.min(30, op.step)) : Math.max(0, Math.min(30, (prev.revealStep ?? 0) + (Number(op.delta) || 1)));
  const slides = state.slides.map((s, i) => (i === idx ? {...s, revealStep: nextStep} : s));
  return {ok: true, state: {...state, slides}, touched: {slides: true}};
 },

 'slide.add'(state, op, actor) {
  if (!canAddSlides(state, actor)) return fail('Behörighet saknas för att lägga till slides.');
  if (state.slides.length >= 60) return fail('Max 60 slides per presentation.');
  const nextNum = state.slides.length + 1 + Math.floor(Math.random() * 100);
  const id = isId(op.id) && !state.slides.some(s => s.id === op.id) ? op.id : `s_${state.seq + 1}_${nextNum}`;
  const slide = makeSlide({...op, ...(op.slide ?? {}), id}, id);
  const idx = op.afterId ? state.slides.findIndex(s => s.id === op.afterId) : -1;
  const slides = [...state.slides];
  if (idx >= 0) slides.splice(idx + 1, 0, slide);
  else slides.push(slide);
  return {
   ok: true,
   state: {
    ...state,
    slides,
    activeSlideId: op.activate === false ? state.activeSlideId : slide.id
   },
   touched: {slides: true}
  };
 },

 'slide.update'(state, op, actor) {
  if (!canEditSlides(state, actor)) return fail('Behörighet saknas för att redigera slides.');
  const idx = state.slides.findIndex(s => s.id === op.slideId);
  if (idx < 0) return fail('Sliden finns inte.');
  const prev = state.slides[idx];
  const mergedOffsets = op.patch?.offsets === null ? {} : op.patch?.offsets ? {...(prev.offsets ?? {}), ...op.patch.offsets} : prev.offsets;
  const mergedSizes = op.patch?.sizes === null ? {} : op.patch?.sizes ? {...(prev.sizes ?? {}), ...op.patch.sizes} : prev.sizes;
  const mergedBlockEffects =
   op.patch?.blockEffects === null
    ? {}
    : op.patch?.replaceBlockEffects && op.patch?.blockEffects
      ? op.patch.blockEffects
      : op.patch?.blockEffects
        ? {...(prev.blockEffects ?? {}), ...op.patch.blockEffects}
        : prev.blockEffects;
  const next = makeSlide(
   {
    ...prev,
    ...(op.patch ?? {}),
    offsets: mergedOffsets,
    sizes: mergedSizes,
    blockEffects: mergedBlockEffects,
    id: prev.id,
    ...(actor?.id ? {updatedById: actor.id} : {}),
    ...(actor?.name ? {updatedByName: actor.name} : {})
   },
   prev.id
  );
  const slides = state.slides.map((s, i) => (i === idx ? next : s));
  return {ok: true, state: {...state, slides}, touched: {slides: true}};
 },

 'slide.appendBullet'(state, op, actor) {
  if (!canAddSlides(state, actor)) return fail('Behörighet saknas för att lägga till punkter.');
  const text = clampText(op.text, 200);
  if (!text) return fail('Skriv en punkt.');
  const idx = state.slides.findIndex(s => s.id === op.slideId);
  if (idx < 0) return fail('Sliden finns inte.');
  const prev = state.slides[idx];
  const body = prev.body ? `${prev.body}\n- ${text}` : `- ${text}`;
  const slides = state.slides.map((s, i) => (i === idx ? makeSlide({...s, body}, s.id) : s));
  return {ok: true, state: {...state, slides}, touched: {slides: true}};
 },

 'slide.delete'(state, op, actor) {
  if (!canEditSlides(state, actor)) return fail('Behörighet saknas för att ta bort slides.');
  if (state.slides.length <= 1) {
   if (op.replaceIfLast !== true) return fail('Minst en slide måste finnas kvar.');
   const prev = state.slides[0];
   const replacement = makeSlide({id: prev?.id || 's_1', layout: 'title', title: 'Ny presentation', subtitle: 'Klicka för att redigera'}, prev?.id || 's_1');
   return {
    ok: true,
    state: {...state, slides: [replacement], activeSlideId: replacement.id},
    touched: {slides: true}
   };
  }
  const idx = state.slides.findIndex(s => s.id === op.slideId);
  if (idx < 0) return fail('Sliden finns inte.');
  const slides = state.slides.filter(s => s.id !== op.slideId);
  const activeSlideId = state.activeSlideId === op.slideId ? (slides[Math.min(idx, slides.length - 1)]?.id ?? slides[0].id) : state.activeSlideId;
  return {
   ok: true,
   state: {...state, slides, activeSlideId},
   touched: {slides: true}
  };
 },

 'slide.move'(state, op, actor) {
  if (!canEditSlides(state, actor)) return fail('Behörighet saknas för att ändra ordning.');
  const idx = state.slides.findIndex(s => s.id === op.slideId);
  if (idx < 0) return fail('Sliden finns inte.');
  const target =
   typeof op.index === 'number'
    ? Math.max(0, Math.min(state.slides.length - 1, op.index))
    : Math.max(0, Math.min(state.slides.length - 1, idx + (Number(op.direction) || 0)));
  if (target === idx) return {ok: true, state, touched: {}};
  const slides = [...state.slides];
  const [item] = slides.splice(idx, 1);
  slides.splice(target, 0, item);
  return {ok: true, state: {...state, slides}, touched: {slides: true}};
 },

 'slide.createFromEvent'(state, op, actor) {
  if (!canAddSlides(state, actor)) return fail('Behörighet saknas för att skapa Spotlight-slide.');
  if (state.slides.length >= 60) return fail('Max 60 slides per presentation.');
  const ev = op.event;
  if (!ev || !ev.title) return fail('Välj en händelse för Spotlight.');
  const nextNum = state.slides.length + 1 + Math.floor(Math.random() * 100);
  const id = isId(op.id) && !state.slides.some(s => s.id === op.id) ? op.id : `s_${state.seq + 1}_${nextNum}`;
  const dateText = ev.date ? `${ev.date}${ev.time ? ` · ${ev.time}` : ''}` : ev.time || 'Kommande';
  const facts = [
   {label: 'När', value: dateText},
   {label: 'Var', value: ev.location || 'Meddelas / Kontoret'},
   ...(ev.signupDeadline ? [{label: 'Sista anmälan', value: ev.signupDeadline}] : []),
   ...(ev.rsvpSummary ? [{label: 'Anmälda', value: `${ev.rsvpSummary.yes ?? 0} kommer`}] : []),
   ...(ev.subtitle ? [{label: 'Detaljer', value: ev.subtitle}] : [])
  ];
  const slide = makeSlide(
   {
    id,
    layout: 'spotlight',
    title: ev.title,
    subtitle: ev.subtitle || 'Event-spotlight',
    sectionGroup: ev.title,
    accent: '#ec4899',
    spotlight: {
     dateBadge: dateText,
     facts,
     qrUrl: ev.url || '',
     qrLabel: ev.url ? 'Scanna för mer info & anmälan' : ''
    }
   },
   id
  );
  const idx = op.afterId ? state.slides.findIndex(s => s.id === op.afterId) : -1;
  const slides = [...state.slides];
  if (idx >= 0) slides.splice(idx + 1, 0, slide);
  else slides.push(slide);
  return {
   ok: true,
   state: {
    ...state,
    slides,
    activeSlideId: op.activate === false ? state.activeSlideId : slide.id
   },
   touched: {slides: true}
  };
 },

 'slide.bindSource'(state, op, actor) {
  if (!canEditSlides(state, actor)) return fail('Behörighet saknas för att koppla Source-vy.');
  const binding = createSourceBinding({
   sourceId: op.sourceId || op.sourceBinding?.sourceId,
   viewId: op.viewId || op.sourceBinding?.viewId || 'v_approved',
   mode: op.mode || op.sourceBinding?.mode || 'live',
   layout: op.layout || op.sourceBinding?.layout || 'gallery',
   limit: op.limit ?? op.sourceBinding?.limit ?? 12,
   filter: op.filter ?? op.sourceBinding?.filter ?? null,
   snapshotItems: op.snapshotItems ?? op.sourceBinding?.snapshotItems ?? []
  });
  if (!binding) return fail('Ange giltigt sourceId.');
  if (op.slideId) {
   const idx = state.slides.findIndex(s => s.id === op.slideId);
   if (idx < 0) return fail('Sliden finns inte.');
   const prev = state.slides[idx];
   const next = makeSlide(
    {
     ...prev,
     layout: op.preserveLayout ? prev.layout : 'source-view',
     ...(op.title ? {title: op.title} : {}),
     sourceBinding: binding
    },
    prev.id
   );
   return {
    ok: true,
    state: {
     ...state,
     slides: state.slides.map((s, i) => (i === idx ? next : s))
    },
    touched: {slides: true}
   };
  }
  const id = isId(op.id) && !state.slides.some(s => s.id === op.id) ? op.id : `s_${state.seq + 1}_${state.slides.length + 1}`;
  const slide = makeSlide(
   {
    id,
    layout: 'source-view',
    title: op.title || 'Live Source',
    subtitle: op.subtitle || '',
    sourceBinding: binding
   },
   id
  );
  return {
   ok: true,
   state: {
    ...state,
    slides: [...state.slides, slide],
    activeSlideId: op.activate === false ? state.activeSlideId : slide.id
   },
   touched: {slides: true}
  };
 },

 'slide.freezeSource'(state, op, actor, at) {
  if (!canEditSlides(state, actor)) return fail('Behörighet saknas för att frysa Source-snapshot.');
  const idx = state.slides.findIndex(s => s.id === (op.slideId || state.activeSlideId));
  if (idx < 0) return fail('Sliden finns inte.');
  const prev = state.slides[idx];
  if (!prev.sourceBinding) return fail('Sliden har ingen Source-koppling att frysa.');
  const action = op.action === 'unfreeze' ? 'unfreeze' : 'freeze';
  const nextBinding = action === 'unfreeze' ? unfreezeSourceBinding(prev.sourceBinding) : freezeSourceBinding(prev.sourceBinding, op.snapshotItems, actor, at);
  const slides = state.slides.map((s, i) => (i === idx ? {...s, sourceBinding: nextBinding} : s));
  return {ok: true, state: {...state, slides}, touched: {slides: true}};
 }
};
