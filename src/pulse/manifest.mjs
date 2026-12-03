import {defineToolManifest} from '../protocol/manifest.mjs';
import {applyPulseOp} from './model.mjs';

export const PULSE_MANIFEST = defineToolManifest({
 tool: 'pulse',
 label: 'Concept | Pulse',
 summary: 'Live-omröstning, ordmoln (korsord/klump/kaos/konstellation), skala, duell och tidtagning.',
 apply: (doc, op, actor) => applyPulseOp(doc, op, actor),
 ops: {
  'pulse.title': {description: 'Byt titel på pulsen.', risk: 'write', params: {title: 'string'}},
  'question.add': {
   description: 'Lägg till en ny fråga (wordcloud, choice eller scale).',
   risk: 'write',
   params: {id: 'string?', kind: 'enum', prompt: 'string', options: 'array?'}
  },
  'question.activate': {description: 'Aktivera en befintlig fråga.', risk: 'write', params: {questionId: 'string'}},
  'response.submit': {
   description: 'Skicka ett ord, val eller skalpoäng till aktiv fråga.',
   risk: 'write',
   params: {questionId: 'string?', value: 'string|number'}
  },
  'word.echo': {
   description: 'Rösta upp (+1/-1) ett befintligt ord i ordmolnet.',
   risk: 'write',
   params: {questionId: 'string?', word: 'string', delta: 'number?'}
  },
  'results.toggle': {description: 'Visa eller dölj live-resultaten.', risk: 'write', params: {visible: 'boolean?'}},
  'layout.set': {description: 'Byt visualisering (crossword, cluster, chaos, constellation).', risk: 'write', params: {vizMode: 'string'}},
  'duel.vote': {description: 'Rösta i Topp-2-duellen (a eller b).', risk: 'write', params: {questionId: 'string?', choice: 'enum'}}
 },
 summarize(doc, {focusId = null} = {}) {
  const questions = Object.values(doc.questions || {});
  const activeQ = doc.questions?.[focusId || doc.activeQuestionId] || questions[0];
  const resps = (doc.responses || []).filter(r => !activeQ || r.questionId === activeQ.id);
  const lines = [
   `# Pulse: ${doc.title || 'Live-puls'} (${doc.id || ''})`,
   `Frågor (${questions.length}):`,
   ...questions.map(q => `- [${q.id}]${q.id === doc.activeQuestionId ? ' (aktiv)' : ''} (${q.kind}) ${q.prompt}`),
   `Svar på aktiv fråga: ${resps.length} st`
  ];
  return {
   data: {
    title: doc.title,
    activeQuestionId: doc.activeQuestionId,
    questionCount: questions.length,
    responseCount: resps.length,
    questions: questions.map(q => ({id: q.id, kind: q.kind, prompt: q.prompt}))
   },
   markdown: lines.join('\n')
  };
 }
});
