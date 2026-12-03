import {defineToolManifest} from '../protocol/manifest.mjs';
import {applyNotesOp} from './model.mjs';

export const NOTES_MANIFEST = defineToolManifest({
 tool: 'notes',
 label: 'Concept | Notes',
 summary: 'Anteckningsbok & snabbkort med rubriker, stycken, checklistor, tabeller och sektioner.',
 apply: (doc, op, actor) => applyNotesOp(doc, op, actor),
 ops: {
  'note:setTitle': {description: 'Byt titel på anteckningsboken.', risk: 'write', params: {title: 'string'}},
  'note:setTheme': {description: 'Byt tema på anteckningarna.', risk: 'write', params: {theme: 'string'}},
  'section:add': {description: 'Skapa en ny sektion.', risk: 'write', params: {id: 'string?', title: 'string'}},
  'section:delete': {description: 'Ta bort en sektion.', risk: 'destructive', params: {id: 'string'}},
  'page:add': {description: 'Skapa en ny sida/anteckningskort.', risk: 'write', params: {id: 'string?', title: 'string', sectionId: 'string?'}},
  'page:update': {description: 'Uppdatera sidtitel eller fält.', risk: 'write', params: {id: 'string', title: 'string?'}},
  'page:delete': {description: 'Ta bort en sida/kort.', risk: 'destructive', params: {id: 'string'}},
  'block:add': {
   description: 'Lägg till ett innehållsblock (paragraph, heading, checklist, bullets, table) på en sida.',
   risk: 'write',
   params: {pageId: 'string', id: 'string?', kind: 'enum', text: 'string?', items: 'array?', headers: 'string[]?', rows: 'array?'}
  },
  'block:update': {description: 'Uppdatera text eller data i ett block.', risk: 'write', params: {pageId: 'string', blockId: 'string', text: 'string?'}},
  'block:delete': {description: 'Ta bort ett block från en sida.', risk: 'destructive', params: {pageId: 'string', blockId: 'string'}},
  'block:toggleCheck': {description: 'Bocka i/ur en checklista-punkt.', risk: 'write', params: {pageId: 'string', blockId: 'string', itemId: 'string'}},
  'block:addCheckItem': {description: 'Lägg till en punkt i en checklista.', risk: 'write', params: {pageId: 'string', blockId: 'string', text: 'string'}}
 },
 summarize(doc, {focusId = null} = {}) {
  const sections = Object.values(doc.sections || {}).map(s => ({id: s.id, title: s.title}));
  const pages = Object.values(doc.pages || {});
  const sorted = focusId ? [...pages.filter(p => p.id === focusId), ...pages.filter(p => p.id !== focusId)] : pages;
  const items = sorted.slice(0, 30).map(p => ({
   id: p.id,
   title: p.title || 'Anteckning',
   sectionId: p.sectionId || null,
   blocks: (p.blocks || []).slice(0, 10).map(b => ({
    id: b.id,
    kind: b.kind,
    preview:
     b.kind === 'checklist'
      ? `${(b.items || []).filter(i => i.done).length}/${(b.items || []).length} klara`
      : b.kind === 'bullets'
        ? `${(b.items || []).length} punkter`
        : String(b.text || '').slice(0, 100)
   }))
  }));
  const lines = [
   `# Notes: ${doc.title || 'Notes'} (${doc.id || ''})`,
   `Sektioner (${sections.length}): ${sections.map(s => `${s.title} [${s.id}]`).join(', ') || 'inga'}`,
   `Sidor (${pages.length}):`,
   ...items.map(p => `- [${p.id}] ${p.title} (${(doc.pages?.[p.id]?.blocks || []).length} block)${p.blocks[0]?.preview ? `: ${p.blocks[0].preview}` : ''}`)
  ];
  return {
   data: {title: doc.title, activePageId: doc.activePageId, sectionCount: sections.length, pageCount: pages.length, pages: items},
   markdown: lines.join('\n')
  };
 }
});
