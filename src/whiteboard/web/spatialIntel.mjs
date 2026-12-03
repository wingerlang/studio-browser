// Spatial intelligens för Whiteboard: staplade kort, genomträngning, utspridning & målsektion.

import {computeSpreadLayout} from '../../suite/spatialLayout.mjs';

/**
 * Hittar alla kort på aktiv flik som ligger under en världskoordinat, överst först.
 */
export function notesAtPoint(notesMap, worldX, worldY, tabId = 'tab_main') {
 const list = Object.values(notesMap ?? {}).filter(n => {
  if ((n.tabId || 'tab_main') !== tabId) return false;
  const w = n.w ?? 200;
  const h = n.h ?? 140;
  return worldX >= n.x && worldX <= n.x + w && worldY >= n.y && worldY <= n.y + h;
 });
 return list.reverse();
}

/**
 * Stegar vidare till nästa underliggande kort i en stapel.
 */
export function nextStackedNoteId(stack, currentId) {
 if (!Array.isArray(stack) || !stack.length) return null;
 const idx = stack.findIndex(n => n.id === currentId);
 if (idx < 0) return stack[0].id;
 return stack[(idx + 1) % stack.length].id;
}

/**
 * Räknar ut snygga icke-överlappande positioner för att sprida ut överlappande kort i sidled.
 */
export function computeSpreadPositions(notes, gap = 22) {
 if (!Array.isArray(notes) || notes.length < 2) return [];
 return computeSpreadLayout(notes, {gap, maxCols: 3}).map(m => ({
  id: m.id,
  x: Math.round(m.x),
  y: Math.round(m.y)
 }));
}

/**
 * Hittar en ledig koordinat inuti en markerad målsektion utan att täcka befintliga kort.
 */
export function findOpenSpotInSection(doc, sectionId, w = 200, h = 150) {
 const sec = sectionId ? doc?.sections?.[sectionId] : null;
 if (!sec) return null;
 const padX = 20;
 const topPad = sec.hint ? 84 : 68;
 const gap = 16;
 const notes = Object.values(doc?.notes ?? {}).filter(n => n.sectionId === sectionId);
 const maxX = sec.x + Math.max(w + padX, sec.w - padX);
 const overlaps = (cx, cy) =>
  notes.some(n => cx < n.x + (n.w ?? 200) + gap - 4 && cx + w + gap - 4 > n.x && cy < n.y + (n.h ?? 150) + gap - 4 && cy + h + gap - 4 > n.y);

 for (let y = sec.y + topPad; y <= sec.y + Math.max(topPad + h, sec.h + 400); y += 44) {
  for (let x = sec.x + padX; x + w <= maxX; x += 48) {
   if (!overlaps(x, y)) {
    return {x: Math.round(x), y: Math.round(y)};
   }
  }
 }
 const lowest = notes.length ? Math.max(...notes.map(n => n.y + (n.h ?? 150))) + gap : sec.y + topPad;
 return {x: Math.round(sec.x + padX), y: Math.round(lowest)};
}
