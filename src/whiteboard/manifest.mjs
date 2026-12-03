import {defineToolManifest} from '../protocol/manifest.mjs';
import {applyOp} from './model.mjs';

export const WHITEBOARD_MANIFEST = defineToolManifest({
 tool: 'whiteboard',
 label: 'Concept | Board',
 summary: 'Visuell whiteboard med lappar, sektioner, tabeller, checklistor, kopplingar, röstning och facilitering.',
 apply: (doc, op, actor) => applyOp(doc, op, actor),
 ops: {
  'note.create': {
   description: 'Skapa en ny lapp, rubrik, ticket, checklista eller tabell på boardet.',
   risk: 'write',
   params: {id: 'string?', kind: 'enum?', title: 'string?', text: 'string', x: 'number?', y: 'number?', color: 'string?', sectionId: 'string?'}
  },
  'note.update': {
   description: 'Uppdatera text, titel, färg, position eller metadata på en befintlig lapp.',
   risk: 'write',
   params: {id: 'string', patch: 'object'}
  },
  'note.delete': {description: 'Ta bort en lapp från boardet.', risk: 'destructive', params: {id: 'string'}},
  'section.create': {
   description: 'Skapa en sektion som grupperar objekt.',
   risk: 'write',
   params: {id: 'string?', title: 'string', x: 'number?', y: 'number?', w: 'number?', h: 'number?'}
  },
  'section.update': {description: 'Uppdatera titel, storlek eller position på en sektion.', risk: 'write', params: {id: 'string', patch: 'object'}},
  'section.delete': {description: 'Ta bort en sektion.', risk: 'destructive', params: {id: 'string'}},
  'connector.create': {description: 'Dra en pil/koppling mellan två objekt.', risk: 'write', params: {from: 'string', to: 'string', label: 'string?'}},
  'board.title': {description: 'Byt titel på boardet.', risk: 'write', params: {title: 'string'}},
  'board.settings': {description: 'Uppdatera inställningar som tema, röstläge eller faser.', risk: 'write', params: {patch: 'object'}},
  'note.claim': {description: 'Ta ägarskap (claim) på en lapp.', risk: 'write', params: {id: 'string'}},
  'note.pick': {description: 'Lägg röst/pick på en lapp.', risk: 'write', params: {id: 'string'}},
  'board.gather': {description: 'Fös ihop markerade eller spridda lappar snyggt.', risk: 'write', params: {tabId: 'string?'}},
  'tab.create': {description: 'Skapa ny arbetsyteflik i boardet.', risk: 'write', params: {id: 'string?', title: 'string'}}
 },
 summarize(doc, {focusId = null} = {}) {
  const sections = Object.values(doc.sections || {}).map(s => ({id: s.id, title: s.title, x: s.x, y: s.y}));
  const notes = Object.values(doc.notes || {});
  const highlighted = focusId && doc.notes?.[focusId] ? [doc.notes[focusId]] : [];
  const sampleNotes = [...highlighted, ...notes.filter(n => n.id !== focusId)].slice(0, 40).map(n => ({
   id: n.id,
   kind: n.kind || 'note',
   title: n.title || '',
   text: String(n.text || '').slice(0, 140),
   sectionId: n.sectionId || null,
   picks: n.picks?.length || 0,
   claimedBy: n.claimedBy || null
  }));
  const lines = [
   `# Board: ${doc.title || 'Board'} (${doc.id || ''})`,
   `Sektioner (${sections.length}): ${sections.map(s => `${s.title} [${s.id}]`).join(', ') || 'inga'}`,
   `Objekt (${notes.length} st):`,
   ...sampleNotes.map(n => `- [${n.id}] (${n.kind}${n.sectionId ? ` @ ${n.sectionId}` : ''}) ${n.title ? `${n.title}: ` : ''}${n.text || '(tom)'}`)
  ];
  return {
   data: {title: doc.title, sectionCount: sections.length, noteCount: notes.length, sections, notes: sampleNotes},
   markdown: lines.join('\n')
  };
 }
});
