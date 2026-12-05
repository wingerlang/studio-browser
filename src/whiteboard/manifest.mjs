import {itemMetaManifestOps} from '../core/itemMeta.mjs';
import {defineToolManifest} from '../protocol/manifest.mjs';
import {applyOp} from './model.mjs';

export const WHITEBOARD_MANIFEST = defineToolManifest({
 tool: 'whiteboard',
 label: 'Concept | Board',
 summary: 'Visuell whiteboard med lappar, sektioner, tabeller, checklistor, kopplingar, röstning och facilitering.',
 facilitateCapabilities: ['lockEditing', 'revealHidden', 'toggleAnonymousVotes', 'advanceStagePhase', 'pingMention', 'rollDice', 'toast'],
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
  'note.release': {description: 'Släpp ägarskap (claim) på en lapp.', risk: 'write', params: {id: 'string'}},
  'note.pick': {description: 'Lägg röst/pick på en lapp.', risk: 'write', params: {id: 'string'}},
  'note.unpick': {description: 'Ta bort egen röst/pick från en lapp.', risk: 'write', params: {id: 'string'}},
  'note.points.set': {description: 'Fördela poäng (100p) på en lapp.', risk: 'write', params: {id: 'string', points: 'number'}},
  'note.merge': {description: 'Slå ihop en lapp med en annan.', risk: 'destructive', params: {sourceId: 'string', targetId: 'string'}},
  'note.react': {description: 'Lägg till eller växla emoji-reaktion på en lapp.', risk: 'write', params: {id: 'string', emoji: 'string'}},
  'note.comment.add': {description: 'Lägg till kommentar på en lapp.', risk: 'write', params: {noteId: 'string', text: 'string', private: 'boolean?'}},
  'note.comment.delete': {description: 'Ta bort kommentar på en lapp.', risk: 'destructive', params: {noteId: 'string', commentId: 'string'}},
  'connector.update': {description: 'Uppdatera koppling mellan objekt.', risk: 'write', params: {id: 'string', patch: 'object'}},
  'connector.delete': {description: 'Ta bort koppling.', risk: 'destructive', params: {id: 'string'}},
  'round.ghost': {description: 'Aktivera tyst runda (dölj andras text).', risk: 'write', params: {enabled: 'boolean?'}},
  'round.reveal': {description: 'Avslöja alla lappar från tyst runda.', risk: 'write', params: {}},
  'timer.start': {description: 'Starta rundtimer.', risk: 'write', params: {seconds: 'number'}},
  'timer.add': {description: 'Lägg till tid på pågående timer.', risk: 'write', params: {seconds: 'number'}},
  'timer.stop': {description: 'Stoppa rundtimer.', risk: 'write', params: {}},
  'phase.set': {description: 'Växla workshop-fas.', risk: 'write', params: {phase: 'string'}},
  'spotlight.set': {description: 'Sätt eller rensa spotlight på ett objekt.', risk: 'write', params: {id: 'string?'}},
  'timepoll.start': {description: 'Starta snabb omröstning om tidsförlängning.', risk: 'write', params: {options: 'array?'}},
  'timepoll.vote': {description: 'Rösta i tidsomröstning.', risk: 'write', params: {option: 'string'}},
  'timepoll.close': {description: 'Avsluta tidsomröstning.', risk: 'write', params: {}},
  'notes.arrange': {description: 'Ordna markerade lappar i rutnät eller rad.', risk: 'write', params: {ids: 'array?', mode: 'string?'}},
  'board.gather': {description: 'Fös ihop markerade eller spridda lappar snyggt.', risk: 'write', params: {tabId: 'string?'}},
  'magnet.run': {description: 'Kör magnetgruppering på lappar.', risk: 'write', params: {tabId: 'string?'}},
  'clusters.clear': {description: 'Rensa automatiska klusterramar.', risk: 'destructive', params: {}},
  'board.load': {description: 'Ladda ersättande snapshot på boardet.', risk: 'destructive', params: {snapshot: 'object'}},
  'board.close': {description: 'Avsluta eller återöppna boardet.', risk: 'destructive', params: {closed: 'boolean?'}},
  'checkin.create': {description: 'Skapa incheckningskort.', risk: 'write', params: {id: 'string?', kind: 'string?', text: 'string?'}},
  'checkin.update': {description: 'Uppdatera incheckningskort.', risk: 'write', params: {id: 'string', patch: 'object'}},
  'checkin.move': {description: 'Flytta incheckningskort.', risk: 'write', params: {id: 'string', x: 'number', y: 'number'}},
  'checkin.delete': {description: 'Ta bort incheckningskort.', risk: 'destructive', params: {id: 'string'}},
  'capsule.create': {description: 'Skapa tids- eller idé-kapsel.', risk: 'write', params: {id: 'string?', title: 'string'}},
  'capsule.open': {description: 'Öppna kapsel.', risk: 'write', params: {id: 'string'}},
  'capsule.item': {description: 'Lägg till post i kapsel.', risk: 'write', params: {capsuleId: 'string', text: 'string'}},
  'embed.create': {description: 'Bädda in verktygsyta på boardet.', risk: 'write', params: {id: 'string?', tool: 'string', roomId: 'string'}},
  'embed.update': {description: 'Uppdatera inbäddad yta.', risk: 'write', params: {id: 'string', patch: 'object'}},
  'embed.freeze': {description: 'Frys eller tina inbäddad yta.', risk: 'write', params: {id: 'string', frozen: 'boolean?'}},
  'embed.delete': {description: 'Ta bort inbäddad yta.', risk: 'destructive', params: {id: 'string'}},
  'tab.create': {description: 'Skapa ny arbetsyteflik i boardet.', risk: 'write', params: {id: 'string?', title: 'string'}},
  'tab.visibility': {description: 'Ändra synlighet för en flik.', risk: 'write', params: {tabId: 'string', hidden: 'boolean'}},
  'tab.merge': {description: 'Slå ihop en flik med en annan.', risk: 'destructive', params: {fromTabId: 'string', toTabId: 'string'}},
  'tab.rename': {description: 'Byt namn på en flik.', risk: 'write', params: {tabId: 'string', title: 'string'}},
  'tab.clear': {description: 'Töm alla objekt på en flik.', risk: 'destructive', params: {tabId: 'string'}},
  'tab.delete': {description: 'Ta bort en arbetsyteflik.', risk: 'destructive', params: {tabId: 'string'}},
  'fx.trigger': {description: 'Utlös en kort visuell effekt på boardet.', risk: 'write', params: {kind: 'string'}},
  'widget.update': {description: 'Uppdatera inbäddad live-widget på boardet.', risk: 'write', params: {id: 'string', kind: 'string', action: 'string?'}},
  'projection.bind': {description: 'Koppla boardet till ett live-Ark 1:1.', risk: 'write', params: {binding: 'object'}},
  'projection.unbind': {description: 'Koppla loss en aktiv 1:1-projektion.', risk: 'destructive', params: {id: 'string?', targetRoomId: 'string?'}},
  ...itemMetaManifestOps({id: 'string'})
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
