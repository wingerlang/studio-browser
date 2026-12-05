import {itemMetaManifestOps} from '../core/itemMeta.mjs';
import {defineToolManifest} from '../protocol/manifest.mjs';
import {applyNotesOp} from './model.mjs';

export const NOTES_MANIFEST = defineToolManifest({
 tool: 'notes',
 label: 'Concept | Notes',
 summary: 'Anteckningsbok & snabbkort med rubriker, stycken, checklistor, tabeller och sektioner.',
 facilitateCapabilities: ['lockEditing', 'revealHidden', 'pingMention', 'rollDice', 'toast'],
 apply: (doc, op, actor) => applyNotesOp(doc, op, actor),
 ops: {
  'note:setTitle': {description: 'Byt titel på anteckningsboken.', risk: 'write', params: {title: 'string'}},
  'note:setViewMode': {description: 'Växla vy-läge (keep eller notebook).', risk: 'write', params: {viewMode: 'string'}},
  'note:setTheme': {description: 'Byt tema på anteckningarna.', risk: 'write', params: {theme: 'string'}},
  'note:setWatermark': {description: 'Uppdatera vattenmärke i anteckningarna.', risk: 'write', params: {watermark: 'object?'}},
  'note:setTimer': {description: 'Starta eller stoppa timer i anteckningarna.', risk: 'write', params: {timer: 'object?'}},
  'note:setPermissions': {description: 'Ändra redigeringsbehörighet för anteckningarna.', risk: 'write', params: {permissions: 'object'}},
  'section:add': {description: 'Skapa en ny sektion.', risk: 'write', params: {id: 'string?', title: 'string'}},
  'section:update': {
   description: 'Uppdatera titel, färg eller ordning på en sektion.',
   risk: 'write',
   params: {sectionId: 'string', title: 'string?', color: 'string?', order: 'number?'}
  },
  'section:delete': {description: 'Ta bort en sektion.', risk: 'destructive', params: {sectionId: 'string'}},
  'page:add': {description: 'Skapa en ny sida/anteckningskort.', risk: 'write', params: {id: 'string?', title: 'string', sectionId: 'string?'}},
  'page:update': {
   description: 'Uppdatera sidtitel, sektion eller arkivering.',
   risk: 'write',
   params: {pageId: 'string', title: 'string?', sectionId: 'string?', archived: 'boolean?'}
  },
  'page:togglePin': {description: 'Fäst eller lossa ett anteckningskort.', risk: 'write', params: {pageId: 'string'}},
  'page:setColor': {description: 'Ändra färg på en sida/kort.', risk: 'write', params: {pageId: 'string', color: 'string'}},
  'page:addTag': {description: 'Lägg till tagg på en sida.', risk: 'write', params: {pageId: 'string', tag: 'string'}},
  'page:removeTag': {description: 'Ta bort tagg från en sida.', risk: 'write', params: {pageId: 'string', tag: 'string'}},
  'page:delete': {description: 'Ta bort en sida/kort.', risk: 'destructive', params: {pageId: 'string'}},
  'block:add': {
   description: 'Lägg till ett innehållsblock (paragraph, heading, checklist, bullets, table, data_source, embed, image) på en sida.',
   risk: 'write',
   params: {pageId: 'string', id: 'string?', kind: 'enum', text: 'string?', items: 'array?', headers: 'string[]?', rows: 'array?'}
  },
  'block:update': {description: 'Uppdatera text eller data i ett block.', risk: 'write', params: {pageId: 'string', blockId: 'string', text: 'string?'}},
  'block:delete': {description: 'Ta bort ett block från en sida.', risk: 'destructive', params: {pageId: 'string', blockId: 'string'}},
  'block:move': {
   description: 'Flytta block inom en sida eller till annan sida.',
   risk: 'write',
   params: {pageId: 'string', blockId: 'string', targetPageId: 'string?', index: 'number?'}
  },
  'block:toggleCheck': {description: 'Bocka i/ur en checklista-punkt.', risk: 'write', params: {pageId: 'string', blockId: 'string', itemId: 'string'}},
  'block:addCheckItem': {
   description: 'Lägg till en punkt i en checklista.',
   risk: 'write',
   params: {pageId: 'string', blockId: 'string', itemId: 'string?', text: 'string'}
  },
  'block:updateCheckItem': {
   description: 'Uppdatera text eller status på en checklistapunkt.',
   risk: 'write',
   params: {pageId: 'string', blockId: 'string', itemId: 'string', text: 'string?', done: 'boolean?'}
  },
  'block:deleteCheckItem': {
   description: 'Ta bort en punkt ur en checklista.',
   risk: 'destructive',
   params: {pageId: 'string', blockId: 'string', itemId: 'string'}
  },
  'block:addBulletItem': {
   description: 'Lägg till en punkt i en punktlista.',
   risk: 'write',
   params: {pageId: 'string', blockId: 'string', itemId: 'string?', text: 'string'}
  },
  'block:updateBulletItem': {
   description: 'Uppdatera en punkt i en punktlista.',
   risk: 'write',
   params: {pageId: 'string', blockId: 'string', itemId: 'string', text: 'string'}
  },
  'block:deleteBulletItem': {
   description: 'Ta bort en punkt ur en punktlista.',
   risk: 'destructive',
   params: {pageId: 'string', blockId: 'string', itemId: 'string'}
  },
  'block:addTableCol': {
   description: 'Lägg till en ny kolumn i ett tabellblock.',
   risk: 'write',
   params: {pageId: 'string', blockId: 'string', header: 'string?'}
  },
  'block:syncDataSource': {
   description: 'Synka in färska rader i ett datakälleblock.',
   risk: 'write',
   params: {pageId: 'string', blockId: 'string', headers: 'string[]?', rows: 'array?'}
  },
  'widget.update': {
   description: 'Uppdatera inbäddad live-widget i Notes.',
   risk: 'write',
   params: {id: 'string', kind: 'string', action: 'string?', pageId: 'string?'}
  },
  ...itemMetaManifestOps({pageId: 'string?', blockId: 'string?', targetId: 'string?'})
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
