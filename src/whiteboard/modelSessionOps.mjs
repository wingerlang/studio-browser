// Sektions-, kopplings-, sessions- och magnetoperationer för live-whiteboarden.

import {clusterNotes, layoutClusters} from './cluster.mjs';
import {noteFromInput, resection, sectionFromInput} from './modelBuilders.mjs';
import {arrangeSection} from './modelLayout.mjs';
import {LIMITS, SETTINGS_SCHEMA, changedNotes, clampText, fail, isColor, isId, num} from './modelState.mjs';

export const SESSION_OPS = {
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
   nextState = SESSION_OPS['board.settings'](nextState, {patch: op.settingsPatch}, actor).state;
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
  const arranged = SESSION_OPS['notes.arrange'](nextState, {moves, clusters: placed}, actor, at);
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
  if (tpl.settings) next = SESSION_OPS['board.settings'](next, {patch: tpl.settings}, actor).state;
  if (tpl.title && op.replace) next = {...next, title: clampText(tpl.title, LIMITS.title)};
  return {ok: true, state: next, touched: {all: true}};
 },

 'board.close'(state, op, actor, at) {
  if (actor.role !== 'admin') return fail('Bara facilitatorn kan stänga boardet.');
  return {ok: true, state: {...state, closedAt: op.reopen ? null : at}, touched: {meta: true}};
 }
};
