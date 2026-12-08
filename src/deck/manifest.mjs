import {itemMetaManifestOps} from '../core/itemMeta.mjs';
import {defineToolManifest} from '../protocol/manifest.mjs';
import {applyDeckOp} from './model.mjs';

export const DECK_MANIFEST = defineToolManifest({
 tool: 'deck',
 label: 'Concept | Deck',
 summary: 'Interaktiva presentationer med slides, layouter, teman, möteskontext, Q&A och live-bindningar.',
 facilitateCapabilities: ['lockEditing', 'revealHidden', 'advanceStagePhase', 'pingMention', 'toast'],
 apply: (doc, op, actor) => applyDeckOp(doc, op, actor),
 ops: {
  'slide.add': {
   description: 'Lägg till en ny slide med layout, rubrik, brödtext, kolumner, KPI:er, talaranteckningar eller fria block.',
   risk: 'write',
   params: {
    id: 'string?',
    afterId: 'string?',
    layout: 'string?',
    title: 'string',
    subtitle: 'string?',
    body: 'string?',
    leftTitle: 'string?',
    leftBody: 'string?',
    rightTitle: 'string?',
    rightBody: 'string?',
    quoteAuthor: 'string?',
    accent: 'string?',
    notes: 'string?',
    revealMode: 'string?',
    transition: 'string?',
    kpis: 'array?',
    freeBlocks: 'array?',
    activate: 'boolean?'
   }
  },
  'slide.update': {
   description: 'Uppdatera fält på en befintlig slide via patch.',
   risk: 'write',
   params: {slideId: 'string', patch: 'object'}
  },
  'slide.addFreeBlock': {
   description:
    'Lägg till ett fritt block (kort/badge/rubrik/bild) på sliden. block: {kind: heading|subheading|text|bullet|quote|badge|image, text, imageUrl?, x: 0..92, y: 0..90, w: 110..900, h?: 60..760, color?, bg?, align?, rotation?}.',
   risk: 'write',
   params: {slideId: 'string?', block: 'object'}
  },
  'slide.updateFreeBlock': {
   description: 'Uppdatera ett befintligt fritt block på sliden.',
   risk: 'write',
   params: {slideId: 'string?', blockId: 'string', patch: 'object'}
  },
  'slide.deleteFreeBlock': {
   description: 'Ta bort ett fritt block från sliden.',
   risk: 'destructive',
   params: {slideId: 'string?', blockId: 'string'}
  },
  'slide.reorderFreeBlock': {
   description: 'Ändra lagerordning för ett fritt block (forward|backward|front|back).',
   risk: 'write',
   params: {slideId: 'string?', blockId: 'string?', blockIds: 'array?', action: 'string'}
  },
  'slide.moveBlocks': {
   description: 'Flytta flera fria block eller standardblock på en slide.',
   risk: 'write',
   params: {slideId: 'string?', freeBlockPatches: 'array?', offsetsPatch: 'object?'}
  },
  'slide.appendBullet': {
   description: 'Lägg till en punkt i en slides brödtext.',
   risk: 'write',
   params: {slideId: 'string', text: 'string'}
  },
  'slide.delete': {
   description: 'Ta bort en slide (kräver minst 1 kvar).',
   risk: 'destructive',
   params: {slideId: 'string'}
  },
  'slide.move': {
   description: 'Flytta en slide i ordningen.',
   risk: 'write',
   params: {slideId: 'string', index: 'number?'}
  },
  'slide.goto': {
   description: 'Byt aktiv slide.',
   risk: 'write',
   params: {slideId: 'string'}
  },
  'slide.bindSource': {
   description: 'Koppla en slide live (eller som fryst snapshot) till en vy i Concept | Source.',
   risk: 'write',
   params: {
    slideId: 'string?',
    sourceId: 'string',
    viewId: 'string?',
    layout: 'string?',
    limit: 'number?',
    mode: 'string?'
   }
  },
  'slide.freezeSource': {
   description: 'Frys en live-kopplad Source-slide till ögonblicksbild med 1 klick, eller lås upp till live igen.',
   risk: 'write',
   params: {slideId: 'string', action: 'string?', snapshotItems: 'array?'}
  },
  'deck.title': {
   description: 'Byt titel på presentationen.',
   risk: 'write',
   params: {title: 'string'}
  },
  'deck.theme': {
   description: 'Byt tema på presentationen.',
   risk: 'write',
   params: {theme: 'string'}
  },
  'deck.surface': {
   description: 'Byt bakgrundsyta på presentationen (nebula|aurora|void|solar|cyber|clean).',
   risk: 'write',
   params: {surface: 'string'}
  },
  'deck.context.set': {
   description: 'Uppdatera möteskontext, datum, kontor eller snapshot-låsning.',
   risk: 'write',
   params: {
    action: 'string?',
    officeName: 'string?',
    meetingDate: 'string?'
   }
  },
  'slide.deleteBlocks': {description: 'Ta bort flera fria block från en slide.', risk: 'destructive', params: {slideId: 'string?', blockIds: 'array'}},
  'slide.duplicateFreeBlocks': {description: 'Duplicera markerade fria block på en slide.', risk: 'write', params: {slideId: 'string?', blockIds: 'array'}},
  'slide.step': {description: 'Stega avslöjandenivå (revealStep) på en slide.', risk: 'write', params: {slideId: 'string?', step: 'number?', delta: 'number?'}},
  'slide.createFromEvent': {description: 'Skapa spotlight-slide utifrån ett händelseobjekt.', risk: 'write', params: {afterId: 'string?', event: 'object'}},
  'deck.follow': {
   description: 'Styr följ-ledare och aktiv slide vid presentation.',
   risk: 'write',
   params: {followLeader: 'boolean?', leaderSlideId: 'string?', revealStep: 'number?'}
  },
  'deck.permissions': {
   description: 'Uppdatera Q&A-, redigerings- och reaktionsrättigheter i Deck.',
   risk: 'write',
   params: {editMode: 'string?', allowQuestions: 'boolean?', allowReactions: 'boolean?'}
  },
  'deck.master': {
   description: 'Konfigurera Master-layout (sidhuvud/sidfot, font, scenstorlek, sidnummer).',
   risk: 'write',
   params: {header: 'string?', footer: 'string?', font: 'string?', stageSize: 'object?'}
  },
  'deck.restore': {description: 'Återställ presentationens snapshot (t.ex. historisk återställning).', risk: 'destructive', params: {snapshot: 'object'}},
  'deck.timer': {description: 'Starta, pausa eller rensa presentations-timer.', risk: 'write', params: {action: 'string?', durationMs: 'number?'}},
  'deck.dataSource.upsert': {
   description: 'Skapa eller uppdatera namngiven datakälla (slide-baksida) och valfritt koppla slide.',
   risk: 'write',
   params: {id: 'string?', name: 'string?', kind: 'string?', raw: 'string?', bindSlideId: 'string?', dataView: 'object?'}
  },
  'deck.dataSource.delete': {description: 'Ta bort namngiven datakälla.', risk: 'destructive', params: {id: 'string'}},
  'deck.accessScope': {description: 'Ställ in åtkomstetikett i footern (private|circle|office|org|public).', risk: 'write', params: {scope: 'string'}},
  'deck.watermark': {description: 'Uppdatera vattenmärke på presentationen.', risk: 'write', params: {preset: 'string?', text: 'string?', imageUrl: 'string?'}},
  'qa.add': {description: 'Ställ en publik fråga (Q&A) kopplad till en slide.', risk: 'write', params: {slideId: 'string?', text: 'string'}},
  'qa.resolve': {description: 'Markera en Q&A-fråga som besvarad/löst.', risk: 'write', params: {qaId: 'string', resolved: 'boolean?'}},
  'qa.delete': {description: 'Ta bort en Q&A-fråga.', risk: 'destructive', params: {qaId: 'string'}},
  'reaction.send': {description: 'Skicka reaktionsemoji eller reaktion under presentation.', risk: 'write', params: {emoji: 'string'}},
  'widget.update': {description: 'Uppdatera inbäddad live-widget i Deck.', risk: 'write', params: {id: 'string', kind: 'string', action: 'string?'}},
  ...itemMetaManifestOps({slideId: 'string?', blockId: 'string?', targetId: 'string?'})
 },
 summarize(doc, {focusId = null} = {}) {
  const slides = Array.isArray(doc.slides) ? doc.slides : [];
  const activeId = focusId || doc.activeSlideId || slides[0]?.id || null;
  const items = slides.slice(0, 40).map((s, idx) => ({
   index: idx + 1,
   id: s.id,
   layout: s.layout,
   title: s.title || '',
   subtitle: s.subtitle || '',
   bodyPreview: String(s.body || '').slice(0, 120),
   freeBlockCount: Array.isArray(s.freeBlocks) ? s.freeBlocks.length : 0,
   active: s.id === activeId
  }));
  const focusSlideRaw = slides.find(s => s.id === activeId) || slides[0] || null;
  const focusedSlide = focusSlideRaw
   ? {
      id: focusSlideRaw.id,
      layout: focusSlideRaw.layout,
      title: focusSlideRaw.title || '',
      subtitle: focusSlideRaw.subtitle || '',
      body: focusSlideRaw.body || '',
      leftTitle: focusSlideRaw.leftTitle || '',
      leftBody: focusSlideRaw.leftBody || '',
      rightTitle: focusSlideRaw.rightTitle || '',
      rightBody: focusSlideRaw.rightBody || '',
      quoteAuthor: focusSlideRaw.quoteAuthor || '',
      accent: focusSlideRaw.accent || '#38bdf8',
      revealMode: focusSlideRaw.revealMode || 'all',
      transition: focusSlideRaw.transition || 'slide',
      notes: focusSlideRaw.notes || '',
      kpis: Array.isArray(focusSlideRaw.kpis) ? focusSlideRaw.kpis : [],
      ...(focusSlideRaw.chart ? {chart: focusSlideRaw.chart} : {}),
      freeBlocks: Array.isArray(focusSlideRaw.freeBlocks)
       ? focusSlideRaw.freeBlocks.map(fb => ({
          id: fb.id,
          kind: fb.kind || 'text',
          x: fb.x,
          y: fb.y,
          w: fb.w ?? null,
          h: fb.h ?? null,
          color: fb.color || '',
          bg: fb.bg || '',
          align: fb.align || 'left',
          text: fb.text || ''
         }))
       : []
     }
   : null;
  const lines = [
   `# Deck: ${doc.title || 'Deck'} (${doc.id || ''})`,
   `Aktiv slide: ${activeId || '-'} | Tema: ${doc.theme || 'space'} | Yta: ${doc.surface || 'nebula'} | Antal: ${slides.length}`,
   ...items.map(
    s =>
     `- [${s.id}] #${s.index}${s.active ? ' (aktiv)' : ''} [${s.layout}] ${s.title}${s.freeBlockCount ? ` (${s.freeBlockCount} fria block)` : ''}${s.bodyPreview ? ` — ${s.bodyPreview.replace(/\n/g, ' / ')}` : ''}`
   )
  ];
  if (focusedSlide) {
   lines.push(
    '',
    `## Aktiv slide (${focusedSlide.id})`,
    `Layout: ${focusedSlide.layout} | Accent: ${focusedSlide.accent} | Reveal: ${focusedSlide.revealMode} | Övergång: ${focusedSlide.transition}`,
    `Rubrik: ${focusedSlide.title}`
   );
   if (focusedSlide.subtitle) lines.push(`Underrubrik: ${focusedSlide.subtitle}`);
   if (focusedSlide.body) lines.push(`Brödtext:\n${focusedSlide.body}`);
   if (focusedSlide.leftTitle || focusedSlide.leftBody) lines.push(`Vänster [${focusedSlide.leftTitle}]: ${focusedSlide.leftBody}`);
   if (focusedSlide.rightTitle || focusedSlide.rightBody) lines.push(`Höger [${focusedSlide.rightTitle}]: ${focusedSlide.rightBody}`);
   if (focusedSlide.quoteAuthor) lines.push(`Citat av: ${focusedSlide.quoteAuthor}`);
   if (focusedSlide.notes) lines.push(`Talaranteckningar: ${focusedSlide.notes}`);
   if (focusedSlide.kpis.length) lines.push(`KPI:er: ${JSON.stringify(focusedSlide.kpis)}`);
   if (focusedSlide.freeBlocks.length) {
    lines.push('Fria block:');
    for (const fb of focusedSlide.freeBlocks) {
     lines.push(
      `  - [${fb.id}] kind=${fb.kind} pos=(${fb.x}%,${fb.y}%) size=(${fb.w ?? 'auto'}x${fb.h ?? 'auto'}) bg=${fb.bg || '-'} color=${fb.color || '-'} :: ${String(fb.text || '').replace(/\n/g, ' / ')}`
     );
    }
   }
  }
  return {
   data: {
    title: doc.title,
    theme: doc.theme || 'space',
    surface: doc.surface || 'nebula',
    activeSlideId: activeId,
    slideCount: slides.length,
    slides: items,
    focusedSlide
   },
   markdown: lines.join('\n')
  };
 }
});
