// Datamodell för Live-puls (Mentimeter-läge): ordmoln, omröstning, skala och mobil + storskärm.

import {getFacilitateVisibility} from '../core/facilitate.mjs';
import {ITEM_META_OP_TYPES, applyMetaOpToEntity, projectItemMeta, pruneItemMeta} from '../core/itemMeta.mjs';
import {sanitizeCssColor, sanitizeImageUrl} from '../core/sanitize.mjs';
import {
 PULSE_CHECKIN_OPS,
 buildPulseCheckinWidgetTokens,
 computePulseCheckinSummary,
 emitPulseAttendanceToStore,
 projectPulseCheckinFields
} from './checkin.mjs';

export {buildPulseCheckinWidgetTokens, computePulseCheckinSummary, emitPulseAttendanceToStore};

const clampText = (s, max = 140) =>
 String(s ?? '')
  .replace(/\s+/g, ' ')
  .trim()
  .slice(0, max);
const isId = id => typeof id === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(id);
const fail = error => ({ok: false, error});

export function createPulseState({
 id = 'p_1',
 title = 'Live-puls',
 prompt = 'Vad är viktigast just nu?',
 kind = 'wordcloud',
 options = [],
 checkin = false,
 eventId = '',
 boundConceptId = '',
 createdAt = Date.now()
} = {}) {
 const validKind = ['wordcloud', 'choice', 'scale', 'checkin'].includes(kind) ? kind : 'wordcloud';
 const q1 = {
  id: 'q_1',
  kind: validKind,
  prompt: clampText(prompt, 140) || (validKind === 'checkin' ? 'Checka in och betygsätt' : 'Vad är viktigast just nu?'),
  options: Array.isArray(options)
   ? options
      .slice(0, 12)
      .map((o, i) => ({id: `opt_${i + 1}`, label: clampText(typeof o === 'string' ? o : o?.label, 60)}))
      .filter(o => o.label)
   : [],
  min: 1,
  max: 5
 };
 const state = {
  kind: 'pulse',
  id,
  title: clampText(title, 120) || 'Live-puls',
  createdAt,
  seq: 0,
  closedAt: null,
  resultsVisible: true,
  answerPreview: 'all',
  maxVotesPerWord: 1,
  wordVotes: {},
  activeQuestionId: 'q_1',
  people: {},
  questions: {q_1: q1},
  responses: []
 };
 if (validKind === 'checkin' || checkin || eventId || boundConceptId) {
  state.checkinConfig = {
   enabled: true,
   title: state.title,
   eventId: clampText(eventId, 120),
   boundConceptId: clampText(boundConceptId, 80),
   visibilityPartition: 'office',
   min: 1,
   max: 5
  };
  state.checkins = {};
  state.ratings = {};
 }
 return state;
}

function isEchoResponse(r) {
 return Boolean(r && (r.kind === 'echo' || (typeof r.id === 'string' && r.id.endsWith('_echo'))));
}

export function getUserWordVoteCount(state, questionId, word, userId) {
 const key = clampText(word, 48).toLowerCase();
 if (!key || !userId) return 0;
 const explicit = state?.wordVotes?.[questionId]?.[key]?.[userId];
 if (typeof explicit === 'number') return explicit;
 return (state?.responses ?? []).filter(
  r => r.questionId === questionId && r.userId === userId && isEchoResponse(r) && clampText(r.value, 48).toLowerCase() === key
 ).length;
}

export function hasUserContributedWord(state, questionId, word, userId) {
 const key = clampText(word, 48).toLowerCase();
 if (!key || !userId) return false;
 return (state?.responses ?? []).some(
  r => r.questionId === questionId && r.userId === userId && !isEchoResponse(r) && clampText(r.value, 48).toLowerCase() === key
 );
}

export const PULSE_OPS = {
 'question.add'(state, op, actor) {
  if (actor.role !== 'admin') return fail('Bara facilitatorn kan lägga till frågor.');
  const id = isId(op.id) && !state.questions[op.id] ? op.id : `q_${Object.keys(state.questions).length + 1}`;
  const kind = ['wordcloud', 'choice', 'scale', 'checkin'].includes(op.kind) ? op.kind : 'wordcloud';
  const prompt = clampText(op.prompt, 140) || 'Ny fråga';
  const options = Array.isArray(op.options)
   ? op.options
      .slice(0, 12)
      .map((o, i) => ({id: `opt_${i + 1}`, label: clampText(typeof o === 'string' ? o : o?.label, 60)}))
      .filter(o => o.label)
   : kind === 'choice'
     ? [
        {id: 'opt_1', label: 'Ja'},
        {id: 'opt_2', label: 'Nej'}
       ]
     : [];
  const q = {id, kind, prompt, options, min: Number(op.min) || 1, max: Number(op.max) || 5};
  return {
   ok: true,
   state: {...state, activeQuestionId: op.activate === false ? state.activeQuestionId : id, questions: {...state.questions, [id]: q}},
   touched: {questions: [id], ...(op.activate === false ? {} : {meta: true})}
  };
 },

 'question.activate'(state, op, actor) {
  if (actor.role !== 'admin') return fail('Bara facilitatorn kan byta fråga.');
  if (!state.questions[op.questionId]) return fail('Frågan finns inte.');
  return {ok: true, state: {...state, activeQuestionId: op.questionId}, touched: {meta: true}};
 },

 'response.submit'(state, op, actor, at) {
  if (state.closedAt) return fail('Pulsen är avslutad.');
  const q = state.questions[op.questionId ?? state.activeQuestionId];
  if (!q) return fail('Ingen aktiv fråga.');
  const responses = [...state.responses];
  if (q.kind === 'scale') {
   const num = Math.min(q.max, Math.max(q.min, Math.round(Number(op.value) || q.min)));
   const filtered = responses.filter(r => !(r.questionId === q.id && r.userId === actor.id));
   filtered.push({id: `r_${q.id}_${actor.id}`, questionId: q.id, userId: actor.id, userName: actor.name, value: num, at});
   return {ok: true, state: {...state, responses: filtered}, touched: {responses: true}};
  }
  if (q.kind === 'choice') {
   const valid = q.options.some(o => o.id === op.value);
   if (!valid) return fail('Välj ett giltigt alternativ.');
   const filtered = responses.filter(r => !(r.questionId === q.id && r.userId === actor.id));
   filtered.push({id: `r_${q.id}_${actor.id}`, questionId: q.id, userId: actor.id, userName: actor.name, value: op.value, at});
   return {ok: true, state: {...state, responses: filtered}, touched: {responses: true}};
  }
  // wordcloud: tillåt 1-3 ord/korta fraser per sändning (komma-separerade eller enstaka)
  const parts = String(op.value ?? '')
   .split(',')
   .map(s => clampText(s, 48))
   .filter(Boolean)
   .slice(0, 3);
  if (!parts.length) return fail('Skriv minst ett ord.');
  const seenBatch = new Set();
  const ownExisting = new Set(
   responses.filter(r => r.questionId === q.id && r.userId === actor.id && !isEchoResponse(r)).map(r => clampText(r.value, 48).toLowerCase())
  );
  const freshParts = [];
  for (const p of parts) {
   const key = p.toLowerCase();
   if (seenBatch.has(key) || ownExisting.has(key)) continue;
   seenBatch.add(key);
   freshParts.push(p);
  }
  if (!freshParts.length) {
   return {ok: false, error: `Du har redan lagt till ”${parts[0]}” — rösta på det i ordlistan i stället.`, duplicateWord: parts[0]};
  }
  for (let i = 0; i < freshParts.length; i++) {
   responses.push({
    id: isId(op.id) && i === 0 ? op.id : `r_${state.seq + 1}_${i}`,
    questionId: q.id,
    userId: actor.id,
    userName: actor.name,
    value: freshParts[i],
    kind: 'contribution',
    at
   });
  }
  return {ok: true, state: {...state, responses: responses.slice(-500)}, touched: {responses: true}};
 },

 'response.update'(state, op, actor) {
  if (state.closedAt) return fail('Pulsen är avslutad.');
  const idx = state.responses.findIndex(r => r.id === op.id);
  if (idx < 0) return fail('Svaret finns inte.');
  const cur = state.responses[idx];
  if (cur.userId !== actor.id && actor.role !== 'admin') return fail('Bara författaren eller facilitatorn kan ändra.');
  const nextVal = clampText(op.value, 48);
  if (!nextVal) return fail('Skriv minst ett ord.');
  const nextKey = nextVal.toLowerCase();
  const duplicateOwn = state.responses.some(
   r => r.id !== cur.id && r.questionId === cur.questionId && r.userId === cur.userId && !isEchoResponse(r) && clampText(r.value, 48).toLowerCase() === nextKey
  );
  if (duplicateOwn) return fail(`”${nextVal}” finns redan i dina ord.`);
  const responses = [...state.responses];
  responses[idx] = {...cur, value: nextVal};
  return {ok: true, state: {...state, responses}, touched: {responses: true}};
 },

 'response.delete'(state, op, actor) {
  if (state.closedAt) return fail('Pulsen är avslutad.');
  const cur = state.responses.find(r => r.id === op.id);
  if (!cur) return fail('Svaret finns inte.');
  if (cur.userId !== actor.id && actor.role !== 'admin') return fail('Bara författaren eller facilitatorn kan ta bort.');
  const responses = state.responses.filter(r => r.id !== op.id);
  return {ok: true, state: {...state, responses}, touched: {responses: true}};
 },

 'results.toggle'(state, op, actor) {
  if (actor.role !== 'admin') return fail('Bara facilitatorn kan visa/dölja resultat.');
  const next = typeof op.visible === 'boolean' ? op.visible : !state.resultsVisible;
  return {ok: true, state: {...state, resultsVisible: next}, touched: {meta: true}};
 },

 'preview.set'(state, op, actor) {
  if (actor.role !== 'admin') return fail('Bara facilitatorn kan ändra förhandsvisning i Svara-läget.');
  const mode = ['all', 'mine', 'off'].includes(op.mode) ? op.mode : 'all';
  return {ok: true, state: {...state, answerPreview: mode}, touched: {meta: true}};
 },

 'votes.limit.set'(state, op, actor) {
  if (actor.role !== 'admin') return fail('Bara facilitatorn kan styra antal röster per ord.');
  const raw = Math.round(Number(op.maxVotesPerWord));
  const maxVotesPerWord = Number.isFinite(raw) ? Math.max(0, Math.min(20, raw)) : 1;
  return {ok: true, state: {...state, maxVotesPerWord}, touched: {meta: true}};
 },

 'reaction.bump'(state, op, actor) {
  if (state.closedAt && actor?.role !== 'admin') return fail('Pulsen är avslutad.');
  const allowed = ['🔥', '💡', '🎯', '🚀', '👏'];
  const emoji = allowed.includes(op.emoji) ? op.emoji : '🔥';
  const reactions = {...(state.reactions ?? {})};
  reactions[emoji] = (Number(reactions[emoji]) || 0) + 1;
  return {ok: true, state: {...state, reactions}, touched: {reactions: true}};
 },

 'duel.vote'(state, op, actor) {
  if (state.closedAt) return fail('Pulsen är avslutad.');
  const qId = isId(op.questionId) ? op.questionId : state.activeQuestionId;
  const side = op.side === 'b' ? 'b' : 'a';
  const duelVotes = {...(state.duelVotes ?? {})};
  const qMap = {...(duelVotes[qId] ?? {})};
  qMap[actor.id] = side;
  duelVotes[qId] = qMap;
  return {ok: true, state: {...state, duelVotes}, touched: {duelVotes: true}};
 },

 'layout.set'(state, op, actor) {
  if (actor.role !== 'admin') return fail('Bara facilitatorn kan byta visningsläge.');
  const vizMode = ['crossword', 'packed', 'chaos', 'constellation', 'free'].includes(op.vizMode) ? op.vizMode : 'crossword';
  return {ok: true, state: {...state, vizMode}, touched: {meta: true}};
 },

 'word.color'(state, op, actor) {
  if (state.closedAt && actor?.role !== 'admin') return fail('Pulsen är avslutad.');
  const color = typeof op.color === 'string' && /^#[0-9a-f]{3,8}$/i.test(op.color) ? op.color.toLowerCase() : null;
  if (!color) return fail('Ogiltig färg.');
  const list = Array.isArray(op.words) ? op.words : [op.word];
  const wordColors = {...(state.wordColors ?? {})};
  for (const w of list) {
   const key = clampText(w, 48).toLowerCase();
   if (key) wordColors[key] = color;
  }
  return {ok: true, state: {...state, wordColors}, touched: {wordColors: true}};
 },

 'word.move'(state, op, actor) {
  if (state.closedAt && actor?.role !== 'admin') return fail('Pulsen är avslutad.');
  const moves = op.moves && typeof op.moves === 'object' ? op.moves : {};
  const wordPositions = {...(state.wordPositions ?? {})};
  for (const [rawKey, pos] of Object.entries(moves)) {
   const key = clampText(rawKey, 48).toLowerCase();
   if (!key || !pos || typeof pos !== 'object') continue;
   const x = Math.max(20, Math.min(2400, Math.round(Number(pos.x) || 0)));
   const y = Math.max(20, Math.min(1600, Math.round(Number(pos.y) || 0)));
   wordPositions[key] = {x, y};
  }
  return {ok: true, state: {...state, wordPositions}, touched: {wordPositions: true}};
 },

 'annotation.create'(state, op, actor) {
  if (state.closedAt && actor?.role !== 'admin') return fail('Pulsen är avslutad.');
  const id = isId(op.id) ? op.id : `ann_${state.seq + 1}`;
  const kind = op.kind === 'heading' ? 'heading' : 'text';
  const text = clampText(op.text || (kind === 'heading' ? 'Rubrik' : 'Text'), 200);
  const annotations = {...(state.annotations ?? {})};
  annotations[id] = {
   id,
   kind,
   text,
   color: sanitizeCssColor(op.color, '#f8fafc'),
   x: Math.round(Number(op.x) || 40),
   y: Math.round(Number(op.y) || 40),
   authorId: actor.id
  };
  return {ok: true, state: {...state, annotations}, touched: {annotations: true}};
 },

 'annotation.update'(state, op, actor) {
  if (state.closedAt && actor?.role !== 'admin') return fail('Pulsen är avslutad.');
  const cur = (state.annotations ?? {})[op.id];
  if (!cur) return fail('Anteckningen finns inte.');
  if (actor.role !== 'admin' && cur.authorId !== actor.id) return fail('Bara författaren eller facilitatorn kan ändra.');
  const next = {
   ...cur,
   ...(op.text !== undefined ? {text: clampText(op.text, 200)} : {}),
   ...(op.color !== undefined ? {color: sanitizeCssColor(op.color, cur.color || '#f8fafc')} : {}),
   ...(op.x !== undefined ? {x: Math.round(Number(op.x) || cur.x)} : {}),
   ...(op.y !== undefined ? {y: Math.round(Number(op.y) || cur.y)} : {})
  };
  return {ok: true, state: {...state, annotations: {...(state.annotations ?? {}), [op.id]: next}}, touched: {annotations: true}};
 },

 'annotation.delete'(state, op, actor) {
  if (state.closedAt && actor?.role !== 'admin') return fail('Pulsen är avslutad.');
  const cur = (state.annotations ?? {})[op.id];
  if (!cur) return fail('Anteckningen finns inte.');
  if (actor.role !== 'admin' && cur.authorId !== actor.id) return fail('Bara författaren eller facilitatorn kan ta bort.');
  const annotations = {...(state.annotations ?? {})};
  delete annotations[op.id];
  return {ok: true, state: {...state, annotations}, touched: {annotations: true}};
 },

 'timer.start'(state, op, actor, at) {
  if (actor.role !== 'admin') return fail('Bara facilitatorn styr timern.');
  const seconds = Math.min(3600, Math.max(5, Math.round(Number(op.seconds) || 180)));
  return {ok: true, state: {...state, timer: {startedAt: at, endsAt: at + seconds * 1000, duration: seconds}}, touched: {meta: true}};
 },

 'timer.stop'(state, _op, actor) {
  if (actor.role !== 'admin') return fail('Bara facilitatorn styr timern.');
  return {ok: true, state: {...state, timer: null}, touched: {meta: true}};
 },

 'watermark.set'(state, op, actor) {
  if (actor.role !== 'admin') return fail('Bara facilitatorn ändrar vattenmärke.');
  const rawWm = op.watermark && typeof op.watermark === 'object' ? op.watermark : null;
  const watermark = rawWm
   ? {
      ...rawWm,
      ...(rawWm.imageUrl !== undefined ? {imageUrl: sanitizeImageUrl(rawWm.imageUrl)} : {})
     }
   : null;
  return {ok: true, state: {...state, watermark}, touched: {meta: true}};
 },

 'pulse.title'(state, op, actor) {
  if (actor.role !== 'admin') return fail('Bara facilitatorn kan byta titel.');
  const title = clampText(op.title, 120);
  if (!title) return fail('Titeln kan inte vara tom.');
  return {ok: true, state: {...state, title}, touched: {meta: true}};
 },

 'word.echo'(state, op, actor, at) {
  if (state.closedAt) return fail('Pulsen är avslutad.');
  const q = state.questions[op.questionId ?? state.activeQuestionId];
  if (!q || q.kind !== 'wordcloud') return fail('Eko stöds bara för ordmoln.');
  const word = clampText(op.word, 48);
  if (!word) return fail('Saknar ord.');
  const key = word.toLowerCase();
  const limit = Number.isFinite(Number(state.maxVotesPerWord)) ? Number(state.maxVotesPerWord) : 1;
  const wordVotes = {...(state.wordVotes ?? {})};
  const qVotes = {...(wordVotes[q.id] ?? {})};
  const wVotes = {...(qVotes[key] ?? {})};
  const currentUserVotes = getUserWordVoteCount(state, q.id, word, actor.id);

  if (op.delta === -1) {
   if (currentUserVotes <= 0) return fail('Du har ingen röst att ångra.');
   let removed = false;
   const responses = state.responses.filter(r => {
    if (!removed && r.questionId === q.id && r.userId === actor.id && isEchoResponse(r) && clampText(r.value, 48).toLowerCase() === key) {
     removed = true;
     return false;
    }
    return true;
   });
   wVotes[actor.id] = Math.max(0, currentUserVotes - 1);
   qVotes[key] = wVotes;
   wordVotes[q.id] = qVotes;
   return {ok: true, state: {...state, responses, wordVotes}, touched: {responses: true}};
  }

  if (limit > 0 && currentUserVotes >= limit) {
   return fail(limit === 1 ? `Du har redan röstat på ”${word}”.` : `Max ${limit} röster per ord (${word}).`);
  }
  const responses = [
   ...state.responses,
   {
    id: `r_${state.seq + 1}_echo`,
    questionId: q.id,
    userId: actor.id,
    userName: actor.name,
    value: word,
    kind: 'echo',
    at
   }
  ].slice(-500);
  wVotes[actor.id] = currentUserVotes + 1;
  qVotes[key] = wVotes;
  wordVotes[q.id] = qVotes;
  return {ok: true, state: {...state, responses, wordVotes}, touched: {responses: true}};
 }
};

PULSE_OPS['word.vote'] = PULSE_OPS['word.echo'];
Object.assign(PULSE_OPS, PULSE_CHECKIN_OPS);

function applyPulseMetaResult(entity, op, actor, at) {
 const res = applyMetaOpToEntity(entity, op, actor, at);
 return res;
}

function handlePulseMetaOp(state, op, actor, at) {
 if (state.closedAt && actor?.role !== 'admin') return fail('Pulsen är avslutad.');
 if (actor?.role === 'viewer') return fail('Läsbehörighet kan inte ändra metadata.');
 const rawTid = String(op.targetId ?? '');
 const isAdmin = actor?.role === 'admin';
 const actorId = String(actor?.id ?? '');

 if (op.word !== undefined || op.wordKey !== undefined || rawTid.startsWith('word:')) {
  const rawWord = op.word ?? op.wordKey ?? rawTid.slice(5);
  const key = clampText(rawWord, 48).toLowerCase();
  if (!key) return fail('Saknar ord för metadata.');
  if (op.type === 'meta:setIcon' && !isAdmin) return fail('Bara facilitatorn kan ändra ikon på ord.');
  const prevMeta = state.wordMeta?.[key];
  const res = applyPulseMetaResult(prevMeta ? {meta: prevMeta} : {}, op, actor, at);
  if (!res.changed) return {ok: true, state, touched: {}};
  const nextWordMeta = {...(state.wordMeta ?? {})};
  const pruned = pruneItemMeta(res.entity.meta);
  if (pruned) nextWordMeta[key] = pruned;
  else delete nextWordMeta[key];
  const nextState = {...state};
  if (Object.keys(nextWordMeta).length > 0) nextState.wordMeta = nextWordMeta;
  else delete nextState.wordMeta;
  return {ok: true, state: nextState, touched: {wordMeta: true}};
 }

 if (op.responseId || rawTid.startsWith('response:')) {
  const respId = op.responseId || rawTid.slice(9);
  const idx = (state.responses ?? []).findIndex(r => r.id === respId);
  if (idx < 0) return fail('Svaret finns inte.');
  const cur = state.responses[idx];
  if (op.type === 'meta:setIcon' && !isAdmin && cur.userId !== actorId) return fail('Behörighet saknas för att ändra ikon.');
  const res = applyPulseMetaResult(cur, op, actor, at);
  if (!res.changed) return {ok: true, state, touched: {}};
  const responses = [...state.responses];
  responses[idx] = res.entity;
  return {ok: true, state: {...state, responses}, touched: {responses: true}};
 }

 if (op.annotationId || rawTid.startsWith('annotation:')) {
  const annId = op.annotationId || rawTid.slice(11);
  const cur = (state.annotations ?? {})[annId];
  if (!cur) return fail('Anteckningen finns inte.');
  if (op.type === 'meta:setIcon' && !isAdmin && cur.authorId !== actorId) return fail('Behörighet saknas för att ändra ikon.');
  const res = applyPulseMetaResult(cur, op, actor, at);
  if (!res.changed) return {ok: true, state, touched: {}};
  return {ok: true, state: {...state, annotations: {...(state.annotations ?? {}), [annId]: res.entity}}, touched: {annotations: true}};
 }

 const rawId = op.questionId || (rawTid.startsWith('question:') ? rawTid.slice(9) : op.id || rawTid || '');
 if (rawId) {
  if (state.questions?.[rawId]) {
   if (op.type === 'meta:setIcon' && !isAdmin) return fail('Bara facilitatorn kan ändra ikon på fråga.');
   const res = applyPulseMetaResult(state.questions[rawId], op, actor, at);
   if (!res.changed) return {ok: true, state, touched: {}};
   return {ok: true, state: {...state, questions: {...state.questions, [rawId]: res.entity}}, touched: {questions: [rawId]}};
  }
  if (state.annotations?.[rawId]) {
   const cur = state.annotations[rawId];
   if (op.type === 'meta:setIcon' && !isAdmin && cur.authorId !== actorId) return fail('Behörighet saknas för att ändra ikon.');
   const res = applyPulseMetaResult(cur, op, actor, at);
   if (!res.changed) return {ok: true, state, touched: {}};
   return {ok: true, state: {...state, annotations: {...state.annotations, [rawId]: res.entity}}, touched: {annotations: true}};
  }
  const rIdx = (state.responses ?? []).findIndex(r => r.id === rawId);
  if (rIdx >= 0) {
   const cur = state.responses[rIdx];
   if (op.type === 'meta:setIcon' && !isAdmin && cur.userId !== actorId) return fail('Behörighet saknas för att ändra ikon.');
   const res = applyPulseMetaResult(cur, op, actor, at);
   if (!res.changed) return {ok: true, state, touched: {}};
   const responses = [...state.responses];
   responses[rIdx] = res.entity;
   return {ok: true, state: {...state, responses}, touched: {responses: true}};
  }
  return fail('Objektet finns inte.');
 }

 const activeQ = state.questions?.[state.activeQuestionId];
 if (!activeQ) return fail('Ingen aktiv fråga.');
 if (op.type === 'meta:setIcon' && !isAdmin) return fail('Bara facilitatorn kan ändra ikon på fråga.');
 const res = applyPulseMetaResult(activeQ, op, actor, at);
 if (!res.changed) return {ok: true, state, touched: {}};
 return {ok: true, state: {...state, questions: {...state.questions, [activeQ.id]: res.entity}}, touched: {questions: [activeQ.id]}};
}

for (const metaOpType of ITEM_META_OP_TYPES) {
 PULSE_OPS[metaOpType] = handlePulseMetaOp;
}

export function applyPulseOp(state, op, actor = {id: 'sys', name: 'Facilitator', role: 'admin'}, at = Date.now()) {
 if (!op || typeof op.type !== 'string') return fail('Saknar operation.');
 const fn = PULSE_OPS[op.type];
 if (!fn) return fail(`Okänd pulse-operation: ${op.type}`);
 const res = fn(state, op, actor, at);
 if (!res.ok) return res;
 return {ok: true, state: {...res.state, seq: state.seq + 1}, touched: res.touched ?? {}};
}

function projectEntityMetaField(entity, viewerId, {itemAuthorId = null, anonymous = false, showVotes = true} = {}) {
 if (!entity || !entity.meta) return entity;
 const projected = projectItemMeta(entity.meta, viewerId, {itemAuthorId, anonymous, showVotes});
 const next = {...entity};
 if (projected) next.meta = projected;
 else delete next.meta;
 return next;
}

export function projectPulseState(state, viewerId = '', opts = {}) {
 if (!state || typeof state !== 'object') return state;
 const facVis = state.facilitate && state.facilitate.enabled !== false ? getFacilitateVisibility(state.facilitate) : null;
 const showVotes = opts?.showVotes !== undefined ? Boolean(opts.showVotes) : facVis ? facVis.showVotes : true;
 const anonymous = Boolean(opts?.anonymous || facVis?.anonymous);
 const vid = String(viewerId || '').trim();
 const hasMetaInQuestions = Object.values(state.questions || {}).some(q => Boolean(q?.meta));
 const hasMetaInResponses = (state.responses || []).some(r => Boolean(r?.meta));
 const hasMetaInAnnotations = Object.values(state.annotations || {}).some(a => Boolean(a?.meta));
 const hasWordMeta = Boolean(state.wordMeta && Object.keys(state.wordMeta).length > 0);
 const hasCheckinData = Boolean(state.checkins || state.ratings);
 if (showVotes && !anonymous && !hasMetaInQuestions && !hasMetaInResponses && !hasMetaInAnnotations && !hasWordMeta) {
  return state;
 }

 const next = {...state};
 if (hasCheckinData && (anonymous || !showVotes)) {
  Object.assign(next, projectPulseCheckinFields(state, vid, {anonymous, showVotes}));
 }
 if (hasMetaInQuestions) {
  const questions = {};
  for (const [id, q] of Object.entries(state.questions || {})) {
   questions[id] = projectEntityMetaField(q, vid, {anonymous, showVotes});
  }
  next.questions = questions;
 }
 if (hasMetaInResponses) {
  next.responses = (state.responses || []).map(r => projectEntityMetaField(r, vid, {itemAuthorId: r?.userId || null, anonymous, showVotes}));
 }
 if (hasMetaInAnnotations && state.annotations) {
  const annotations = {};
  for (const [id, ann] of Object.entries(state.annotations)) {
   annotations[id] = projectEntityMetaField(ann, vid, {itemAuthorId: ann?.authorId || null, anonymous, showVotes});
  }
  next.annotations = annotations;
 }
 if (hasWordMeta && state.wordMeta) {
  const wordMeta = {};
  for (const [key, m] of Object.entries(state.wordMeta)) {
   const proj = projectItemMeta(m, vid, {anonymous, showVotes});
   if (proj) wordMeta[key] = proj;
  }
  if (Object.keys(wordMeta).length > 0) next.wordMeta = wordMeta;
  else delete next.wordMeta;
 }
 if (!showVotes) {
  if (state.wordVotes && typeof state.wordVotes === 'object') {
   const maskedWordVotes = {};
   for (const [qId, qMap] of Object.entries(state.wordVotes)) {
    const nextQ = {};
    for (const [wKey, uMap] of Object.entries(qMap || {})) {
     if (vid && uMap && uMap[vid] !== undefined) nextQ[wKey] = {[vid]: uMap[vid]};
    }
    if (Object.keys(nextQ).length > 0) maskedWordVotes[qId] = nextQ;
   }
   next.wordVotes = maskedWordVotes;
  }
  if (state.duelVotes && typeof state.duelVotes === 'object') {
   const maskedDuel = {};
   for (const [qId, uMap] of Object.entries(state.duelVotes)) {
    if (vid && uMap && uMap[vid] !== undefined) maskedDuel[qId] = {[vid]: uMap[vid]};
   }
   next.duelVotes = maskedDuel;
  }
 }
 return next;
}

export function patchForPulse(state, touched) {
 if (touched.all) return {seq: state.seq, full: state};
 const patch = {seq: state.seq};
 if (touched.questions?.length) {
  patch.questions = {};
  for (const id of touched.questions) patch.questions[id] = state.questions[id] ?? null;
 }
 if (touched.responses) {
  patch.responses = state.responses;
  if ('wordVotes' in state) patch.wordVotes = state.wordVotes;
 }
 if (touched.reactions) patch.reactions = state.reactions;
 if (touched.duelVotes) patch.duelVotes = state.duelVotes;
 if (touched.wordColors) patch.wordColors = state.wordColors;
 if (touched.wordPositions) patch.wordPositions = state.wordPositions;
 if (touched.wordMeta) patch.wordMeta = state.wordMeta;
 if (touched.annotations) patch.annotations = state.annotations;
 if (touched.checkins) {
  if ('checkinConfig' in state) patch.checkinConfig = state.checkinConfig;
  if ('checkins' in state) patch.checkins = state.checkins;
  if ('ratings' in state) patch.ratings = state.ratings;
  if ('people' in state) patch.people = state.people;
 }
 if (touched.meta) {
  patch.activeQuestionId = state.activeQuestionId;
  patch.resultsVisible = state.resultsVisible;
  patch.title = state.title;
  if ('answerPreview' in state) patch.answerPreview = state.answerPreview;
  if ('maxVotesPerWord' in state) patch.maxVotesPerWord = state.maxVotesPerWord;
  if ('vizMode' in state) patch.vizMode = state.vizMode;
  if ('timer' in state) patch.timer = state.timer;
  if ('watermark' in state) patch.watermark = state.watermark;
 }
 return patch;
}

export function applyPulsePatch(state, patch) {
 if (patch.full) return patch.full;
 const next = {...state, seq: patch.seq ?? state.seq};
 if (patch.questions) {
  next.questions = {...state.questions};
  for (const [id, q] of Object.entries(patch.questions)) {
   if (q) next.questions[id] = q;
   else delete next.questions[id];
  }
 }
 if (patch.responses) next.responses = patch.responses;
 if ('wordVotes' in patch) next.wordVotes = patch.wordVotes;
 if (patch.reactions) next.reactions = patch.reactions;
 if (patch.duelVotes) next.duelVotes = patch.duelVotes;
 if (patch.wordColors) next.wordColors = patch.wordColors;
 if (patch.wordPositions) next.wordPositions = patch.wordPositions;
 if ('wordMeta' in patch) {
  if (patch.wordMeta) next.wordMeta = patch.wordMeta;
  else delete next.wordMeta;
 }
 if (patch.annotations) next.annotations = patch.annotations;
 if ('checkinConfig' in patch) next.checkinConfig = patch.checkinConfig;
 if ('checkins' in patch) next.checkins = patch.checkins;
 if ('ratings' in patch) next.ratings = patch.ratings;
 if ('people' in patch) next.people = patch.people;
 if ('activeQuestionId' in patch) next.activeQuestionId = patch.activeQuestionId;
 if ('resultsVisible' in patch) next.resultsVisible = patch.resultsVisible;
 if ('answerPreview' in patch) next.answerPreview = patch.answerPreview;
 if ('maxVotesPerWord' in patch) next.maxVotesPerWord = patch.maxVotesPerWord;
 if ('title' in patch) next.title = patch.title;
 if ('vizMode' in patch) next.vizMode = patch.vizMode;
 if ('timer' in patch) next.timer = patch.timer;
 if ('watermark' in patch) next.watermark = patch.watermark;
 return next;
}

/** Räkna frekvenser för ordmoln med skiftlägesoberoende gruppering. */
export function computeWordFrequencies(responses, questionId) {
 const map = new Map();
 for (const r of responses ?? []) {
  if (questionId && r.questionId !== questionId) continue;
  const raw = clampText(r.value, 48);
  if (!raw) continue;
  const key = raw.toLowerCase();
  const prev = map.get(key) ?? {word: raw, count: 0};
  prev.count += 1;
  map.set(key, prev);
 }
 const list = [...map.values()].sort((a, b) => b.count - a.count || a.word.localeCompare(b.word, 'sv'));
 const max = list[0]?.count ?? 1;
 return list.map(it => ({...it, weight: Math.round((it.count / max) * 100) / 100}));
}

export function computeChoiceStats(question, responses) {
 const counts = new Map();
 for (const r of responses ?? []) {
  if (r.questionId !== question.id) continue;
  counts.set(r.value, (counts.get(r.value) ?? 0) + 1);
 }
 const total = [...counts.values()].reduce((a, b) => a + b, 0);
 return (question.options ?? []).map(o => {
  const count = counts.get(o.id) ?? 0;
  return {id: o.id, label: o.label, count, pct: total ? Math.round((count / total) * 100) : 0};
 });
}

export function computeScaleStats(responses, questionId, min = 1, max = 5) {
 const vals = (responses ?? [])
  .filter(r => r.questionId === questionId)
  .map(r => Number(r.value))
  .filter(n => Number.isFinite(n));
 const buckets = {};
 for (let v = min; v <= max; v++) buckets[v] = 0;
 for (const v of vals) if (v in buckets) buckets[v] += 1;
 const avg = vals.length ? Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10 : 0;
 return {avg, count: vals.length, buckets};
}

/** Konvertera topp 5 ord eller alternativ till Live Board-lappar. */
export function topPulseItems(state, limit = 5) {
 const q = state.questions?.[state.activeQuestionId];
 if (!q) return [];
 if (q.kind === 'wordcloud') {
  return computeWordFrequencies(state.responses, q.id)
   .slice(0, limit)
   .map(w => ({kind: 'note', text: `${w.word} (${w.count})`, color: '#a5f3fc'}));
 }
 if (q.kind === 'choice') {
  return computeChoiceStats(q, state.responses)
   .sort((a, b) => b.count - a.count)
   .slice(0, limit)
   .map(c => ({kind: 'note', text: `${c.label}: ${c.count} (${c.pct}%)`, color: '#bbf7d0'}));
 }
 if (q.kind === 'checkin') {
  const sum = computePulseCheckinSummary(state);
  return [{kind: 'note', text: `${sum.checkinDisplay} · ${sum.ratingDisplay}`, color: '#bbf7d0'}];
 }
 const st = computeScaleStats(state.responses, q.id, q.min, q.max);
 return [{kind: 'note', text: `${q.prompt}: snitt ${st.avg}/${q.max} (${st.count} svar)`, color: '#fde68a'}];
}

/**
 * Placerar ord i ett sammanflätat korsordsliknande rutnät där gemensamma bokstäver korsar varandra.
 * @param {{word: string, count: number, weight: number}[]} words
 */
export function buildCrosswordLayout(words) {
 const raw = (words ?? []).slice(0, 20).map((w, idx) => ({
  ...w,
  idx,
  chars: [...w.word.toUpperCase().replace(/\s+/g, '·')]
 }));
 // Score each word by how many letters it shares with the rest of the set so the best hub word starts at (0,0)
 const charCounts = new Map();
 for (const item of raw) {
  for (const ch of new Set(item.chars)) charCounts.set(ch, (charCounts.get(ch) ?? 0) + 1);
 }
 const list = [...raw].sort((a, b) => {
  const sa = a.chars.reduce((acc, ch) => acc + (charCounts.get(ch) ?? 0), 0);
  const sb = b.chars.reduce((acc, ch) => acc + (charCounts.get(ch) ?? 0), 0);
  return sb - sa || b.chars.length - a.chars.length;
 });

 const grid = new Map();
 const key = (x, y) => `${x},${y}`;
 const placed = [];

 const canPlace = (chars, sx, sy, dx, dy, relaxed = false) => {
  let intersections = 0;
  for (let i = 0; i < chars.length; i++) {
   const x = sx + dx * i;
   const y = sy + dy * i;
   const existing = grid.get(key(x, y));
   if (existing) {
    if (existing.ch !== chars[i]) return -1;
    intersections++;
   } else if (!relaxed) {
    const px = dy;
    const py = dx;
    if (grid.has(key(x + px, y + py)) || grid.has(key(x - px, y - py))) return -1;
   }
  }
  if (!relaxed && (grid.has(key(sx - dx, sy - dy)) || grid.has(key(sx + dx * chars.length, sy + dy * chars.length)))) return -1;
  return intersections;
 };

 const put = (item, sx, sy, dx, dy) => {
  placed.push({idx: item.idx, word: item.word, count: item.count, weight: item.weight, sx, sy, dx, dy});
  for (let i = 0; i < item.chars.length; i++) {
   const x = sx + dx * i;
   const y = sy + dy * i;
   const k = key(x, y);
   const prev = grid.get(k);
   if (prev) {
    prev.wordIndices.push(item.idx);
    prev.isAnchor = true;
   } else {
    grid.set(k, {x, y, ch: item.chars[i], wordIndices: [item.idx], isAnchor: false});
   }
  }
 };

 if (list.length) {
  put(list[0], 0, 0, 1, 0);
  let remaining = list.slice(1);
  // Multi-pass placement so words can hook onto newly placed branches
  for (let pass = 0; pass < 3 && remaining.length; pass++) {
   const nextRemaining = [];
   let placedAny = false;
   for (const item of remaining) {
    let best = null;
    for (const cell of grid.values()) {
     for (let j = 0; j < item.chars.length; j++) {
      if (item.chars[j] !== cell.ch) continue;
      for (const [dx, dy] of [
       [0, 1],
       [1, 0]
      ]) {
       const sx = cell.x - dx * j;
       const sy = cell.y - dy * j;
       const hits = canPlace(item.chars, sx, sy, dx, dy);
       if (hits > 0) {
        const cx = sx + (dx * item.chars.length) / 2;
        const cy = sy + (dy * item.chars.length) / 2;
        const score = hits * 100 - Math.hypot(cx, cy);
        if (!best || score > best.score) best = {sx, sy, dx, dy, score};
       }
      }
     }
    }
    if (best) {
     put(item, best.sx, best.sy, best.dx, best.dy);
     placedAny = true;
    } else {
     nextRemaining.push(item);
    }
   }
   remaining = nextRemaining;
   if (!placedAny) break;
  }

  // Relaxed pass so short words sharing a letter (e.g. AI & CI) still interlock cleanly
  if (remaining.length) {
   const stillLeft = [];
   for (const item of remaining) {
    let best = null;
    for (const cell of grid.values()) {
     for (let j = 0; j < item.chars.length; j++) {
      if (item.chars[j] !== cell.ch) continue;
      for (const [dx, dy] of [
       [0, 1],
       [1, 0]
      ]) {
       const sx = cell.x - dx * j;
       const sy = cell.y - dy * j;
       const hits = canPlace(item.chars, sx, sy, dx, dy, true);
       if (hits > 0 && (!best || hits > best.hits)) best = {sx, sy, dx, dy, hits};
      }
     }
    }
    if (best) put(item, best.sx, best.sy, best.dx, best.dy);
    else stillLeft.push(item);
   }
   remaining = stillLeft;
  }

  // Tuck any remaining words tightly at the bottom edge
  if (remaining.length) {
   let minX = 0;
   let maxY = 0;
   for (const c of grid.values()) {
    minX = Math.min(minX, c.x);
    maxY = Math.max(maxY, c.y);
   }
   let rowY = maxY + 2;
   for (const item of remaining) {
    put(item, minX, rowY, 1, 0);
    rowY += 2;
   }
  }
 }

 const cells = [...grid.values()];
 const xs = cells.map(c => c.x);
 const ys = cells.map(c => c.y);
 return {
  cells,
  placed,
  bounds: cells.length ? {minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys)} : {minX: 0, maxX: 0, minY: 0, maxY: 0}
 };
}

/**
 * Packar ord tätt i en sammanhängande typografisk klump (blandat horisontellt och vertikalt).
 * @param {{word: string, count: number, weight: number}[]} words
 */
export function buildPackedPosterLayout(words, compact = false) {
 const list = (words ?? []).slice(0, 28);
 const boxes = [];
 const overlaps = (a, b) => !(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y);

 for (let i = 0; i < list.length; i++) {
  const wItem = list[i];
  const fontSize = Math.round(16 + wItem.weight * (compact ? 22 : 34));
  const vertical = i > 0 && i % 3 === 1;
  const textW = Math.max(36, Math.round(wItem.word.length * fontSize * 0.62)) + 14;
  const textH = Math.round(fontSize * 1.18) + 8;
  const bw = vertical ? textH : textW;
  const bh = vertical ? textW : textH;

  let placedBox = null;
  if (i === 0) {
   placedBox = {x: Math.round(-bw / 2), y: Math.round(-bh / 2), w: bw, h: bh};
  } else {
   for (let step = 0; step < 900; step++) {
    const angle = step * 0.35;
    const radius = 4 + step * 1.4;
    const cx = Math.round(Math.cos(angle) * radius * 1.25 - bw / 2);
    const cy = Math.round(Math.sin(angle) * radius * 0.85 - bh / 2);
    const cand = {x: cx, y: cy, w: bw, h: bh};
    if (!boxes.some(b => overlaps(cand, b))) {
     placedBox = cand;
     break;
    }
   }
  }
  if (!placedBox) placedBox = {x: 0, y: boxes.length * 36, w: bw, h: bh};
  boxes.push({...placedBox, idx: i, word: wItem.word, count: wItem.count, weight: wItem.weight, fontSize, vertical});
 }

 if (!boxes.length) return {items: [], width: 300, height: 180};
 const minX = Math.min(...boxes.map(b => b.x)) - 12;
 const minY = Math.min(...boxes.map(b => b.y)) - 12;
 const maxX = Math.max(...boxes.map(b => b.x + b.w)) + 12;
 const maxY = Math.max(...boxes.map(b => b.y + b.h)) + 12;
 return {
  items: boxes.map(b => ({...b, x: b.x - minX, y: b.y - minY})),
  width: maxX - minX,
  height: maxY - minY
 };
}

/**
 * Placerar ord i en gyllene vinkel-konstellation med kollisionslösning så att inga noder klipps eller överlappar.
 * @param {{word: string, count: number, weight: number}[]} words
 */
export function buildConstellationLayout(words, compact = false) {
 const top = (words ?? []).slice(0, 14);
 if (!top.length) return {width: 300, height: 180, items: []};
 const raw = top.map((w, i) => {
  const fontSize = Math.round(13 + (w.weight ?? 0) * (compact ? 11 : 18));
  const labelLen = String(w.word || '').length + String(w.count ?? '').length + 2;
  const boxW = Math.max(70, Math.round(labelLen * fontSize * 0.62) + 28);
  const boxH = Math.round(fontSize * 1.38) + 12;
  if (i === 0) return {word: w.word, count: w.count, weight: w.weight, fontSize, boxW, boxH, x: 0, y: 0};
  const angle = i * 2.39996;
  const radius = (compact ? 68 : 92) + Math.sqrt(i) * (compact ? 42 : 56);
  return {
   word: w.word,
   count: w.count,
   weight: w.weight,
   fontSize,
   boxW,
   boxH,
   x: Math.cos(angle) * radius * 1.28,
   y: Math.sin(angle) * radius * 0.88
  };
 });

 const padX = 14;
 const padY = 10;
 for (let iter = 0; iter < 36; iter++) {
  let moved = false;
  for (let i = 0; i < raw.length; i++) {
   for (let j = i + 1; j < raw.length; j++) {
    const a = raw[i];
    const b = raw[j];
    const reqX = (a.boxW + b.boxW) / 2 + padX;
    const reqY = (a.boxH + b.boxH) / 2 + padY;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);
    if (absX < reqX && absY < reqY) {
     moved = true;
     const ovX = reqX - absX;
     const ovY = reqY - absY;
     let sx = 0;
     let sy = 0;
     if (ovY <= ovX * 1.15) {
      sy = (dy >= 0 ? 1 : -1) * (ovY / 2 + 2);
     } else {
      sx = (dx >= 0 ? 1 : -1) * (ovX / 2 + 2);
     }
     if (i === 0) {
      b.x += sx * 2;
      b.y += sy * 2;
     } else {
      a.x -= sx;
      a.y -= sy;
      b.x += sx;
      b.y += sy;
     }
    }
   }
  }
  if (!moved) break;
 }

 const pad = 18;
 for (const p of raw) {
  p.x = Math.round(p.x);
  p.y = Math.round(p.y);
 }
 const minX = Math.min(...raw.map(p => p.x - p.boxW / 2)) - pad;
 const minY = Math.min(...raw.map(p => p.y - p.boxH / 2)) - pad;
 const items = raw.map(p => ({
  ...p,
  x: Math.round(p.x - minX),
  y: Math.round(p.y - minY)
 }));
 const width = Math.max(300, Math.max(...items.map(p => Math.ceil(p.x + p.boxW / 2))) + pad);
 const height = Math.max(180, Math.max(...items.map(p => Math.ceil(p.y + p.boxH / 2))) + pad);
 return {width, height, items};
}
