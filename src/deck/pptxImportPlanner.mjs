// Interaktiv importplanering för PowerPoint (.pptx) → Concept | Deck (layoutarv eller Deck-tema, hela eller delar av slides).

import {clampMultiline, clampText} from './modelState.mjs';

export const PPTX_IMPORT_MODES = Object.freeze(['append', 'replace-deck', 'merge-active', 'replace-active']);
export const PPTX_FIDELITY_MODES = Object.freeze(['preserve', 'deck-theme']);

export const PPTX_IMPORT_MODE_LABELS = Object.freeze({
 append: 'Lägg till som nya slides',
 'replace-deck': 'Ersätt hela presentationen',
 'merge-active': 'Komplettera aktiv slide',
 'replace-active': 'Ersätt aktiv slide'
});

export const PPTX_IMPORT_MODE_DESCS = Object.freeze({
 append: 'Infogar markerade slides efter den slide du står på',
 'replace-deck': 'Byt ut hela presentationen mot importerade slides',
 'merge-active': 'Lägg till valda delar på din nuvarande slide',
 'replace-active': 'Ersätt innehållet i din nuvarande slide med valet'
});

export const PPTX_FIDELITY_LABELS = Object.freeze({
 preserve: 'Bevara PowerPoint-layout',
 'deck-theme': 'Anpassa till Deck-tema'
});

export const PPTX_FIDELITY_DESCS = Object.freeze({
 preserve: 'Ärver placering, textstorlek, boxar, ramar & bakgrund',
 'deck-theme': 'Ren Deck-punktlista med korrekta bildpositioner'
});

/** Skapar ett redigerbart importutkast från parsad PPTX-data. */
export function createPptxImportDraft(parsed, fileName = 'presentation.pptx', existingSlides = []) {
 const rawSlides = Array.isArray(parsed?.slides) ? parsed.slides : [];
 const slides = rawSlides.map((s, idx) => {
  const bullets = String(s.body || '')
   .split(/\r?\n/)
   .map(l => l.replace(/^\s*[-*•]\s*/, '').trim())
   .filter(Boolean);
  const images = (Array.isArray(s.freeBlocks) ? s.freeBlocks : [])
   .filter(fb => fb?.kind === 'image' && fb?.imageUrl)
   .map(fb => ({...fb, text: '', alt: fb.alt || fb.text || ''}));
  const canvasBlocks = Array.isArray(s.canvasBlocks) ? s.canvasBlocks.map(b => ({...b})) : [];
  const title = clampText(s.title || `Slide ${idx + 1}`, 140) || `Slide ${idx + 1}`;
  const subtitle = clampText(s.subtitle || '', 240);
  const notes = clampMultiline(s.notes || '', 2000);
  const hasBg = Boolean(s.bgColor || s.bgImage);
  const hasCanvasLayout = Boolean(s.layout === 'canvas' || canvasBlocks.length > 0 || hasBg);
  return {
   index: idx,
   selected: true,
   layout: s.semanticLayout || (s.layout === 'canvas' ? 'bullets' : s.layout) || 'bullets',
   hasCanvasLayout,
   title,
   subtitle,
   bullets,
   images,
   canvasBlocks,
   bgColor: s.bgColor || '',
   bgImage: s.bgImage || '',
   bgTextColor: s.bgTextColor || '',
   stageSize: s.stageSize || null,
   includeBackground: hasBg,
   notes,
   includeTitle: true,
   includeSubtitle: Boolean(subtitle),
   selectedBullets: bullets.map(() => true),
   selectedImages: images.map(() => true),
   selectedBlocks: canvasBlocks.map(() => true),
   includeNotes: Boolean(notes)
  };
 });
 return {
  fileName: String(fileName || 'presentation.pptx'),
  mode: 'append',
  fidelity: 'preserve',
  focusIndex: 0,
  warnings: Array.isArray(parsed?.warnings) ? [...parsed.warnings] : [],
  existingCount: Array.isArray(existingSlides) ? existingSlides.length : 0,
  slides
 };
}

function collectSlideParts(item) {
 const bullets = (item.bullets || []).filter((_, i) => item.selectedBullets?.[i] !== false);
 const images = (item.images || []).filter((_, i) => item.selectedImages?.[i] !== false);
 const blocks = (item.canvasBlocks || []).filter((_, i) => item.selectedBlocks?.[i] !== false);
 return {
  title: item.includeTitle !== false ? item.title : '',
  subtitle: item.includeSubtitle ? item.subtitle : '',
  bullets,
  images,
  blocks,
  includeBg: item.includeBackground !== false,
  notes: item.includeNotes ? item.notes : ''
 };
}

/** Sammanfattar hur många slides, punkter och bilder som valts i importutkastet. */
export function summarizePptxDraft(draft) {
 const slides = Array.isArray(draft?.slides) ? draft.slides : [];
 const chosen = slides.filter(s => s.selected);
 let bulletCount = 0;
 let imageCount = 0;
 for (const s of chosen) {
  const parts = collectSlideParts(s);
  bulletCount += parts.bullets.length;
  imageCount += parts.images.length;
 }
 return {totalSlides: slides.length, selectedSlides: chosen.length, bulletCount, imageCount};
}

/** Bygger säkra Deck-operationer utifrån användarens val i PPTX-importutkastet. */
export function buildInteractivePptxOps(draft, {afterId = null, existingSlideIds = [], activeSlide = null, maxTotalSlides = 60} = {}) {
 const slides = Array.isArray(draft?.slides) ? draft.slides : [];
 const chosen = slides.filter(s => s.selected);
 if (!chosen.length) return {ops: [], warnings: ['Inga slides är markerade för import.']};

 const mode = PPTX_IMPORT_MODES.includes(draft?.mode) ? draft.mode : 'append';
 const preserveLayout = draft?.fidelity !== 'deck-theme';
 const uidBase = Date.now().toString(36);
 const ops = [];
 const warnings = [];

 if (mode === 'merge-active' || mode === 'replace-active') {
  if (!activeSlide?.id) return {ops: [], warnings: ['Ingen aktiv slide att importera till.']};
  const first = chosen[0];
  if (mode === 'replace-active' && preserveLayout && first?.hasCanvasLayout) {
   const parts = collectSlideParts(first);
   const merged = [...parts.blocks, ...parts.images]
    .sort((a, b) => (a.zIndex ?? 0) - (b.zIndex ?? 0))
    .slice(0, 24)
    .map((blk, i) => ({...blk, id: `fb_imp_${uidBase}_${i}`}));
   ops.push({
    type: 'slide.update',
    slideId: activeSlide.id,
    patch: {
     layout: 'canvas',
     title: parts.title || first.title,
     subtitle: parts.subtitle,
     body: clampMultiline(parts.bullets.map(b => `- ${b}`).join('\n'), 2000),
     ...(parts.notes ? {notes: parts.notes} : {}),
     bgColor: parts.includeBg ? first.bgColor || '' : '',
     bgImage: parts.includeBg ? first.bgImage || '' : '',
     bgTextColor: parts.includeBg ? first.bgTextColor || '' : '',
     ...(first.stageSize ? {stageSize: first.stageSize} : {}),
     freeBlocks: merged
    }
   });
   return {ops, warnings};
  }

  const allBullets = [];
  const allBlocks = [];
  const allImages = [];
  const allNotes = [];
  let chosenTitle = '';
  let chosenSubtitle = '';
  let bgSource = null;
  for (const item of chosen) {
   const parts = collectSlideParts(item);
   if (!chosenTitle && parts.title) chosenTitle = parts.title;
   if (!chosenSubtitle && parts.subtitle) chosenSubtitle = parts.subtitle;
   const usePreserveBlocks = preserveLayout && item.hasCanvasLayout && parts.blocks.length > 0;
   if (usePreserveBlocks) allBlocks.push(...parts.blocks);
   else allBullets.push(...parts.bullets);
   if (preserveLayout && item.hasCanvasLayout && !bgSource && parts.includeBg && (item.bgColor || item.bgImage)) {
    bgSource = item;
   }
   allImages.push(...parts.images);
   if (parts.notes) allNotes.push(parts.notes);
  }
  const formattedNewBullets = allBullets.map(b => `- ${b}`).join('\n');
  const patch = {};
  if (mode === 'replace-active') {
   if (chosenTitle) patch.title = chosenTitle;
   if (chosenSubtitle) patch.subtitle = chosenSubtitle;
   patch.body = clampMultiline(formattedNewBullets, 2000);
   if (allNotes.length) patch.notes = clampMultiline(allNotes.join('\n\n'), 2000);
   patch.freeBlocks = allImages.map((img, i) => ({...img, text: '', id: `fb_imp_${uidBase}_${i}`}));
   ops.push({type: 'slide.update', slideId: activeSlide.id, patch});
  } else {
   if (chosenTitle && (!activeSlide.title || activeSlide.title === 'Ny slide')) patch.title = chosenTitle;
   if (chosenSubtitle && !activeSlide.subtitle) patch.subtitle = chosenSubtitle;
   if (formattedNewBullets) {
    const mergedBody = activeSlide.body ? `${activeSlide.body}\n${formattedNewBullets}` : formattedNewBullets;
    patch.body = clampMultiline(mergedBody, 2000);
   }
   if (bgSource && !activeSlide.bgColor && !activeSlide.bgImage) {
    if (bgSource.bgColor) patch.bgColor = bgSource.bgColor;
    if (bgSource.bgImage) patch.bgImage = bgSource.bgImage;
    if (bgSource.bgTextColor) patch.bgTextColor = bgSource.bgTextColor;
    if (bgSource.stageSize && !activeSlide.stageSize) patch.stageSize = bgSource.stageSize;
   }
   if (allNotes.length) {
    const mergedNotes = activeSlide.notes ? `${activeSlide.notes}\n\n${allNotes.join('\n\n')}` : allNotes.join('\n\n');
    patch.notes = clampMultiline(mergedNotes, 2000);
   }
   if (Object.keys(patch).length) ops.push({type: 'slide.update', slideId: activeSlide.id, patch});
   const existingBlocks = Array.isArray(activeSlide.freeBlocks) ? activeSlide.freeBlocks : [];
   const maxZ = existingBlocks.reduce((m, b) => Math.max(m, Number(b?.zIndex) || 0), 0);
   const remainingSlots = Math.max(0, 24 - existingBlocks.length);
   const addItems = [
    ...allBlocks.map(blk => ({...blk})),
    ...allImages.map((img, i) => {
     const hasCoords = Number.isFinite(Number(img.x)) && Number.isFinite(Number(img.y)) && img.wPct !== undefined;
     return {
      ...img,
      text: '',
      ...(hasCoords ? {} : {x: Math.min(72, 18 + i * 6), y: Math.min(68, 22 + i * 8)})
     };
    })
   ]
    .sort((a, b) => (a.zIndex ?? 0) - (b.zIndex ?? 0))
    .slice(0, remainingSlots);
   addItems.forEach((blk, i) => {
    ops.push({
     type: 'slide.addFreeBlock',
     slideId: activeSlide.id,
     block: {
      ...blk,
      id: `fb_imp_${uidBase}_${i}`,
      zIndex: (Number(blk.zIndex) || i + 1) + maxZ
     }
    });
   });
  }
  return {ops, warnings};
 }

 const existingIds = Array.isArray(existingSlideIds) ? existingSlideIds.filter(Boolean) : [];
 const limit = mode === 'replace-deck' ? maxTotalSlides : Math.max(0, maxTotalSlides - existingIds.length);
 if (limit <= 0) return {ops: [], warnings: [`Max ${maxTotalSlides} slides per presentation är redan nått.`]};
 const toAdd = chosen.slice(0, limit);
 if (chosen.length > toAdd.length) {
  warnings.push(`Endast ${toAdd.length} av ${chosen.length} markerade slides fick plats (max ${maxTotalSlides} slides).`);
 }

 let cursorAfter = mode === 'replace-deck' ? existingIds[existingIds.length - 1] || afterId : afterId;
 toAdd.forEach((item, i) => {
  const parts = collectSlideParts(item);
  const newId = `pptx_${uidBase}_${i + 1}`;
  const useCanvas = preserveLayout && item.hasCanvasLayout;
  const mergedBlocks = useCanvas
   ? [...parts.blocks, ...parts.images]
      .sort((a, b) => (a.zIndex ?? 0) - (b.zIndex ?? 0))
      .slice(0, 24)
      .map((blk, j) => ({...blk, id: `fb_${uidBase}_${i}_${j}`}))
   : parts.images.map((img, j) => ({...img, text: '', id: `fb_${uidBase}_${i}_${j}`}));
  const slideObj = {
   layout: useCanvas ? 'canvas' : item.layout || 'bullets',
   title: parts.title || item.title || `Slide ${i + 1}`,
   subtitle: parts.subtitle,
   body: clampMultiline(parts.bullets.map(b => `- ${b}`).join('\n'), 2000),
   notes: parts.notes,
   ...(useCanvas && parts.includeBg && item.bgColor ? {bgColor: item.bgColor} : {}),
   ...(useCanvas && parts.includeBg && item.bgImage ? {bgImage: item.bgImage} : {}),
   ...(useCanvas && parts.includeBg && item.bgTextColor ? {bgTextColor: item.bgTextColor} : {}),
   ...(useCanvas && item.stageSize ? {stageSize: item.stageSize} : {}),
   freeBlocks: mergedBlocks
  };
  ops.push({type: 'slide.add', id: newId, ...(cursorAfter ? {afterId: cursorAfter} : {}), activate: i === 0, slide: slideObj});
  cursorAfter = newId;
 });

 if (mode === 'replace-deck') {
  for (const oldId of existingIds) ops.push({type: 'slide.delete', slideId: oldId});
 }
 return {ops, warnings};
}
