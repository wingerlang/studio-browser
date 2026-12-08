import {itemMetaManifestOps} from '../core/itemMeta.mjs';
import {defineToolManifest} from '../protocol/manifest.mjs';
import {applyPulseOp, computePulseCheckinSummary} from './model.mjs';

export const PULSE_MANIFEST = defineToolManifest({
 tool: 'pulse',
 label: 'Concept | Pulse',
 summary: 'Live-omröstning, ordmoln (korsord/klump/kaos/konstellation), skala, duell och tidtagning.',
 facilitateCapabilities: ['lockEditing', 'revealHidden', 'toggleAnonymousVotes', 'advanceStagePhase', 'toast'],
 apply: (doc, op, actor) => applyPulseOp(doc, op, actor),
 ops: {
  'pulse.title': {description: 'Byt titel på pulsen.', risk: 'write', params: {title: 'string'}},
  'question.add': {
   description: 'Lägg till en ny fråga (wordcloud, choice, scale eller checkin).',
   risk: 'write',
   params: {id: 'string?', kind: 'enum', prompt: 'string', options: 'array?'}
  },
  'question.activate': {description: 'Aktivera en befintlig fråga.', risk: 'write', params: {questionId: 'string'}},
  'response.submit': {
   description: 'Skicka ett ord, val eller skalpoäng till aktiv fråga.',
   risk: 'write',
   params: {questionId: 'string?', value: 'string|number'}
  },
  'response.update': {description: 'Uppdatera eget inskickat svar.', risk: 'write', params: {id: 'string', value: 'string|number'}},
  'response.delete': {description: 'Ta bort ett inskickat svar.', risk: 'destructive', params: {id: 'string'}},
  'word.echo': {
   description: 'Rösta upp (+1/-1) ett befintligt ord i ordmolnet.',
   risk: 'write',
   params: {questionId: 'string?', word: 'string', delta: 'number?'}
  },
  'word.vote': {
   description: 'Alias för word.echo (+1/-1 röst på ord).',
   risk: 'write',
   params: {questionId: 'string?', word: 'string', delta: 'number?'}
  },
  'word.color': {description: 'Färgsätt ett eller flera ord i ordmolnet.', risk: 'write', params: {word: 'string?', words: 'string[]?', color: 'string'}},
  'word.move': {description: 'Flytta ord i fri layout.', risk: 'write', params: {moves: 'object'}},
  'results.toggle': {description: 'Visa eller dölj live-resultaten.', risk: 'write', params: {visible: 'boolean?'}},
  'preview.set': {description: 'Styr förhandsvisning för deltagare (all, mine, off).', risk: 'write', params: {mode: 'enum'}},
  'votes.limit.set': {description: 'Sätt max antal röster per ord.', risk: 'write', params: {maxVotesPerWord: 'number'}},
  'reaction.bump': {description: 'Skicka reaktionsemoji.', risk: 'write', params: {emoji: 'string'}},
  'layout.set': {description: 'Byt visualisering (crossword, packed, chaos, constellation, free).', risk: 'write', params: {vizMode: 'string'}},
  'duel.vote': {description: 'Rösta i Topp-2-duellen (a eller b).', risk: 'write', params: {questionId: 'string?', side: 'enum'}},
  'annotation.create': {
   description: 'Skapa text eller rubrik-annotation på ytan.',
   risk: 'write',
   params: {id: 'string?', kind: 'string?', text: 'string', color: 'string?', x: 'number?', y: 'number?'}
  },
  'annotation.update': {
   description: 'Uppdatera annotation.',
   risk: 'write',
   params: {id: 'string', text: 'string?', color: 'string?', x: 'number?', y: 'number?'}
  },
  'annotation.delete': {description: 'Ta bort annotation.', risk: 'destructive', params: {id: 'string'}},
  'timer.start': {description: 'Starta timer (sekunder).', risk: 'write', params: {seconds: 'number'}},
  'timer.stop': {description: 'Stoppa aktiv timer.', risk: 'write', params: {}},
  'watermark.set': {description: 'Uppdatera vattenmärke i pulsen.', risk: 'write', params: {watermark: 'object?'}},
  'checkin.config': {
   description: 'Konfigurera 1-trycks QR-incheckning och betyg.',
   risk: 'write',
   params: {enabled: 'boolean?', title: 'string?', eventId: 'string?', boundConceptId: 'string?', min: 'number?', max: 'number?'}
  },
  'checkin.submit': {
   description: '1-trycks incheckning (QR/klick) med valfritt betyg.',
   risk: 'write',
   params: {eventId: 'string?', method: 'string?', rating: 'number?', score: 'number?', toggle: 'boolean?'}
  },
  'checkin.checkout': {
   description: 'Checka ut deltagare från närvarolistan.',
   risk: 'write',
   params: {actorId: 'string?'}
  },
  'checkin.rate': {
   description: 'Sätt eller rensa betyg (1–5) i incheckningsflödet.',
   risk: 'write',
   params: {rating: 'number?', score: 'number?', clear: 'boolean?', autoCheckin: 'boolean?'}
  },
  ...itemMetaManifestOps({id: 'string?', questionId: 'string?', responseId: 'string?', annotationId: 'string?', word: 'string?', targetId: 'string?'})
 },
 summarize(doc, {focusId = null} = {}) {
  const questions = Object.values(doc.questions || {});
  const activeQ = doc.questions?.[focusId || doc.activeQuestionId] || questions[0];
  const resps = (doc.responses || []).filter(r => !activeQ || r.questionId === activeQ.id);
  const checkin = computePulseCheckinSummary(doc);
  const lines = [
   `# Pulse: ${doc.title || 'Live-puls'} (${doc.id || ''})`,
   `Frågor (${questions.length}):`,
   ...questions.map(q => `- [${q.id}]${q.id === doc.activeQuestionId ? ' (aktiv)' : ''} (${q.kind}) ${q.prompt}`),
   `Svar på aktiv fråga: ${resps.length} st`,
   ...(checkin.enabled ? [`Incheckade: ${checkin.checkinCount} st · Betyg: ${checkin.averageRating}/${checkin.max} (${checkin.ratingCount} st)`] : [])
  ];
  return {
   data: {
    title: doc.title,
    activeQuestionId: doc.activeQuestionId,
    questionCount: questions.length,
    responseCount: resps.length,
    checkinCount: checkin.checkinCount,
    averageRating: checkin.averageRating,
    questions: questions.map(q => ({id: q.id, kind: q.kind, prompt: q.prompt}))
   },
   markdown: lines.join('\n')
  };
 }
});
