// Spatial layout, sektionplacering och uppsamling av utspridda objekt på whiteboarden.

import {fail, isId, num} from './modelState.mjs';

/** Ordna lappar i sektionen vid grid/compact-läge och/eller låt sektionen växa automatiskt. */
export function arrangeSection(state, sectionId) {
 const section = sectionId ? state.sections[sectionId] : null;
 if (!section || (section.layout === 'free' && !section.autoGrow)) return {state, touchedNotes: [], sectionChanged: false};
 const items = Object.values(state.notes)
  .filter(n => n.sectionId === sectionId && !n.pinned)
  .sort((a, b) => a.createdAt - b.createdAt || (a.id < b.id ? -1 : 1));
 if (!items.length) return {state, touchedNotes: [], sectionChanged: false};

 let notes = state.notes;
 const touchedNotes = [];
 const padX = 20;
 const topPad = section.hint ? 84 : 68;
 if (section.layout === 'grid' || section.layout === 'compact') {
  const gapX = section.layout === 'compact' ? -18 : 16;
  const gapY = section.layout === 'compact' ? -14 : 16;
  const maxX = section.x + Math.max(240, section.w - padX);
  let cx = section.x + padX;
  let cy = section.y + topPad;
  let rowH = 0;
  notes = {...state.notes};
  for (const n of items) {
   if (cx > section.x + padX && cx + n.w > maxX) {
    cx = section.x + padX;
    cy += Math.max(48, rowH + gapY);
    rowH = 0;
   }
   const nx = Math.round(cx);
   const ny = Math.round(cy);
   if (nx !== n.x || ny !== n.y) {
    notes[n.id] = {...n, x: nx, y: ny};
    touchedNotes.push(n.id);
   }
   cx += Math.max(140, n.w + gapX);
   rowH = Math.max(rowH, n.h);
  }
 }

 let sections = state.sections;
 let sectionChanged = false;
 if (section.autoGrow) {
  let maxBottom = section.y + section.h;
  for (const n of items) {
   const latest = notes[n.id];
   if (latest.y + latest.h + 28 > maxBottom) maxBottom = latest.y + latest.h + 28;
  }
  const neededH = Math.round(maxBottom - section.y);
  if (neededH > section.h) {
   sections = {...state.sections, [section.id]: {...section, h: neededH}};
   sectionChanged = true;
  }
 }
 if (!touchedNotes.length && !sectionChanged) return {state, touchedNotes: [], sectionChanged: false};
 return {state: {...state, notes, sections}, touchedNotes, sectionChanged};
}

/** Flyttar underliggande kort nedåt när en instruktionslapp eller rubrik skapas rakt ovanpå dem. */
export function pushDownUnderOverlay(state, overlayNote, gap = 16) {
 if (!overlayNote) return {state, touchedNotes: [], sectionChanged: false};
 const oLeft = overlayNote.x;
 const oTop = overlayNote.y;
 const oBottom = overlayNote.y + (overlayNote.h ?? 110);
 const tabId = overlayNote.tabId || 'tab_main';
 const secId = overlayNote.sectionId || null;

 const candidates = Object.values(state.notes)
  .filter(n => n.id !== overlayNote.id && !n.pinned && (n.tabId || 'tab_main') === tabId && (!secId || n.sectionId === secId))
  .sort((a, b) => a.y - b.y || a.x - b.x);

 const notes = {...state.notes};
 const touchedNotes = [];
 const pushedBoxes = [{x: oLeft, y: oTop, w: overlayNote.w ?? 200, h: overlayNote.h ?? 110, bottom: oBottom}];

 for (const cand of candidates) {
  const nw = cand.w ?? 200;
  const nh = cand.h ?? 140;
  let curY = cand.y;
  let moved = false;
  for (const blocker of pushedBoxes) {
   const hOverlap = cand.x < blocker.x + blocker.w - 4 && cand.x + nw > blocker.x + 4;
   const vOverlap = curY < blocker.bottom + gap - 1 && curY + nh > blocker.y;
   if (hOverlap && vOverlap) {
    curY = Math.round(blocker.bottom + gap);
    moved = true;
   }
  }
  if (moved && curY !== cand.y) {
   notes[cand.id] = {...cand, y: curY};
   touchedNotes.push(cand.id);
   pushedBoxes.push({x: cand.x, y: curY, w: nw, h: nh, bottom: curY + nh});
  }
 }

 if (!touchedNotes.length) return {state, touchedNotes: [], sectionChanged: false};
 let nextState = {...state, notes};
 let sectionChanged = false;
 if (secId && nextState.sections[secId]?.autoGrow) {
  const sec = nextState.sections[secId];
  let maxB = sec.y + sec.h;
  for (const id of touchedNotes) {
   const nn = nextState.notes[id];
   if (nn.y + nn.h + 28 > maxB) maxB = nn.y + nn.h + 28;
  }
  if (maxB - sec.y > sec.h) {
   nextState = {...nextState, sections: {...nextState.sections, [secId]: {...sec, h: Math.round(maxB - sec.y)}}};
   sectionChanged = true;
  }
 }
 return {state: nextState, touchedNotes, sectionChanged};
}

/** Returnerar true om något objekt på fliken ligger långt ifrån huvudklustret. */
export function hasScatteredItems(state, tabId = 'tab_main', maxDist = 900) {
 if (!state) return false;
 const inTab = item => !tabId || (item?.tabId || 'tab_main') === tabId;
 const anchors = Object.values(state.sections ?? {}).filter(inTab);
 const pool = anchors.length
  ? anchors
  : [
     ...Object.values(state.notes ?? {}).filter(n => inTab(n) && !n.screenPin),
     ...Object.values(state.embeds ?? {}).filter(inTab),
     ...Object.values(state.checkins ?? {}).filter(inTab)
    ];
 if (pool.length < 2) return false;
 const xs = pool.map(i => i.x + (i.w ?? 200) / 2).sort((a, b) => a - b);
 const ys = pool.map(i => i.y + (i.h ?? 150) / 2).sort((a, b) => a - b);
 const cx = xs[Math.floor(xs.length / 2)];
 const cy = ys[Math.floor(ys.length / 2)];
 const check = item => Math.hypot(item.x + (item.w ?? 200) / 2 - cx, item.y + (item.h ?? 150) / 2 - cy) > maxDist;
 return (
  Object.values(state.sections ?? {}).some(i => inTab(i) && check(i)) ||
  Object.values(state.notes ?? {}).some(i => inTab(i) && !i.sectionId && !i.screenPin && check(i)) ||
  Object.values(state.embeds ?? {}).some(i => inTab(i) && check(i)) ||
  Object.values(state.checkins ?? {}).some(i => inTab(i) && check(i))
 );
}

/** Hittar en ledig position (x, y) på fliken så att nya objekt aldrig hamnar på/under befintliga. */
export function findOpenSpot(state, tabId = 'tab_main', w = 480, h = 320, preferCenter = {x: 40, y: 40}) {
 const inTab = item => !tabId || (item?.tabId || 'tab_main') === tabId;
 const boxes = [
  ...Object.values(state?.sections ?? {}).filter(inTab),
  ...Object.values(state?.embeds ?? {}).filter(inTab),
  ...Object.values(state?.checkins ?? {}).filter(inTab),
  ...Object.values(state?.notes ?? {}).filter(n => inTab(n) && !n.sectionId)
 ].map(b => ({x: b.x, y: b.y, w: b.w ?? 200, h: b.h ?? 150}));

 const overlaps = (x, y) => boxes.some(b => !(x + w + 24 <= b.x || b.x + b.w + 24 <= x || y + h + 24 <= b.y || b.y + b.h + 24 <= y));
 const startX = Math.round((preferCenter?.x ?? 300) - w / 2);
 const startY = Math.round((preferCenter?.y ?? 240) - h / 2);
 if (!overlaps(startX, startY)) return {x: startX, y: startY};

 if (boxes.length) {
  const maxX = Math.max(...boxes.map(b => b.x + b.w));
  const minY = Math.min(...boxes.map(b => b.y));
  const candX = Math.round(maxX + 40);
  const candY = Math.round(minY);
  if (!overlaps(candX, candY)) return {x: candX, y: candY};
  const minX = Math.min(...boxes.map(b => b.x));
  const maxY = Math.max(...boxes.map(b => b.y + b.h));
  return {x: Math.round(minX), y: Math.round(maxY + 40)};
 }
 return {x: startX, y: startY};
}

export function gatherBoardItems(state, op, actor) {
 if (state.closedAt && actor.role !== 'admin') return fail('Boardet är stängt.');
 const tabId = isId(op.tabId) ? op.tabId : null;
 const inTab = item => !tabId || (item?.tabId || 'tab_main') === tabId;
 const tabSections = Object.values(state.sections).filter(inTab);
 const looseNotes = Object.values(state.notes).filter(n => inTab(n) && !n.sectionId && !n.screenPin);
 const tabEmbeds = Object.values(state.embeds ?? {}).filter(inTab);
 const tabCheckins = Object.values(state.checkins ?? {}).filter(inTab);
 const anchors = tabSections.length ? tabSections : [...looseNotes, ...tabEmbeds, ...tabCheckins];
 if (!anchors.length) return {ok: true, state, touched: {}};
 const xs = anchors.map(i => i.x + (i.w ?? 200) / 2).sort((a, b) => a - b);
 const ys = anchors.map(i => i.y + (i.h ?? 150) / 2).sort((a, b) => a - b);
 const cx = xs[Math.floor(xs.length / 2)];
 const cy = ys[Math.floor(ys.length / 2)];
 const maxDist = num(op.maxDist, 900, 250, 5000);
 const distCenter = item => Math.hypot(item.x + (item.w ?? 200) / 2 - cx, item.y + (item.h ?? 150) / 2 - cy);
 const isNear = item => distCenter(item) <= maxDist;
 const readingOrder = (a, b) => Math.round(a.y / 220) - Math.round(b.y / 220) || a.x - b.x || a.y - b.y;

 const nearAll = [...tabSections.filter(isNear), ...looseNotes.filter(isNear), ...tabEmbeds.filter(isNear), ...tabCheckins.filter(isNear)];
 const farSections = tabSections.filter(s => !isNear(s)).sort(readingOrder);
 const farNotes = looseNotes.filter(n => !isNear(n)).sort(readingOrder);
 const farEmbeds = tabEmbeds.filter(e => !isNear(e)).sort(readingOrder);
 const farCheckins = tabCheckins.filter(c => !isNear(c)).sort(readingOrder);
 const farAll = [...farSections, ...farNotes, ...farEmbeds, ...farCheckins];
 if (!farAll.length) return {ok: true, state, touched: {}};

 const gap = 24;
 const notes = {...state.notes};
 const sections = {...state.sections};
 const embeds = {...(state.embeds ?? {})};
 const checkins = {...(state.checkins ?? {})};

 const applySectionMove = (s, nx, ny) => {
  const dx = nx - s.x;
  const dy = ny - s.y;
  sections[s.id] = {...s, x: nx, y: ny};
  for (const n of Object.values(notes)) {
   if (n.sectionId === s.id) notes[n.id] = {...n, x: Math.round(n.x + dx), y: Math.round(n.y + dy)};
  }
 };

 // Om allt ligger utspritt (ingen tydlig kärna): packa i ordnat rutnät i läsordning utan att byta plats.
 if (nearAll.length <= 1) {
  /** @type {Array<{kind: 'section', item: import('./modelState.mjs').Section} | {kind: 'note', item: import('./modelState.mjs').Note} | {kind: 'embed', item: import('./modelState.mjs').BoardEmbed} | {kind: 'checkin', item: import('./modelState.mjs').Checkin}>} */
  const ordered = [
   ...tabSections.map(item => /** @type {const} */ ({kind: 'section', item})),
   ...looseNotes.map(item => /** @type {const} */ ({kind: 'note', item})),
   ...tabEmbeds.map(item => /** @type {const} */ ({kind: 'embed', item})),
   ...tabCheckins.map(item => /** @type {const} */ ({kind: 'checkin', item}))
  ].sort((a, b) => readingOrder(a.item, b.item));
  const cols = Math.max(1, Math.min(ordered.length, Math.ceil(Math.sqrt(ordered.length))));
  const rows = Math.ceil(ordered.length / cols);
  const colWidths = Array.from({length: cols}, (_, cIdx) => {
   let wMax = 200;
   for (let rIdx = 0; rIdx < rows; rIdx++) {
    const entry = ordered[rIdx * cols + cIdx];
    if (entry) wMax = Math.max(wMax, entry.item.w ?? 200);
   }
   return wMax;
  });
  const rowHeights = Array.from({length: rows}, (_, rIdx) => {
   let hMax = 150;
   for (let cIdx = 0; cIdx < cols; cIdx++) {
    const entry = ordered[rIdx * cols + cIdx];
    if (entry) hMax = Math.max(hMax, entry.item.h ?? 150);
   }
   return hMax;
  });
  const totalW = colWidths.reduce((s, w) => s + w, 0) + gap * Math.max(0, cols - 1);
  const totalH = rowHeights.reduce((s, h) => s + h, 0) + gap * Math.max(0, rows - 1);
  const startX = Math.round(cx - totalW / 2);
  const startY = Math.round(cy - totalH / 2);
  const colXs = [];
  let accX = startX;
  for (const w of colWidths) {
   colXs.push(accX);
   accX += w + gap;
  }
  const rowYs = [];
  let accY = startY;
  for (const h of rowHeights) {
   rowYs.push(accY);
   accY += h + gap;
  }
  ordered.forEach((entry, idx) => {
   const rIdx = Math.floor(idx / cols);
   const cIdx = idx % cols;
   const nx = colXs[cIdx];
   const ny = rowYs[rIdx];
   if (entry.kind === 'section') applySectionMove(entry.item, nx, ny);
   else if (entry.kind === 'note') notes[entry.item.id] = {...entry.item, x: nx, y: ny};
   else if (entry.kind === 'embed') embeds[entry.item.id] = {...entry.item, x: nx, y: ny};
   else checkins[entry.item.id] = {...entry.item, x: nx, y: ny};
  });
  return {ok: true, state: {...state, sections, notes, embeds, checkins}, touched: {all: true}};
 }

 // Annars: dra yttre objekt inåt från deras egen riktning närmast kärnan, sorterat närmast först.
 const occupied = nearAll.map(i => ({x: i.x, y: i.y, w: i.w ?? 200, h: i.h ?? 150}));
 const overlapsAny = (x, y, w, h) => occupied.some(b => x < b.x + b.w + gap && x + w + gap > b.x && y < b.y + b.h + gap && y + h + gap > b.y);

 const placeOrdered = item => {
  const w = item.w ?? 200;
  const h = item.h ?? 150;
  const origDx = item.x + w / 2 - cx;
  const origDy = item.y + h / 2 - cy;
  const origLen = Math.hypot(origDx, origDy) || 1;
  const dirX = origDx / origLen;
  const dirY = origDy / origLen;
  const candXs = [...new Set(occupied.flatMap(b => [Math.round(b.x), Math.round(b.x + b.w + gap), Math.round(b.x - w - gap)]))].sort((a, b) => a - b);
  const candYs = [...new Set(occupied.flatMap(b => [Math.round(b.y), Math.round(b.y + b.h + gap), Math.round(b.y - h - gap)]))].sort((a, b) => a - b);

  let best = null;
  let bestScore = Infinity;
  for (const cyCand of candYs) {
   for (const cxCand of candXs) {
    if (overlapsAny(cxCand, cyCand, w, h)) continue;
    const dx = cxCand + w / 2 - cx;
    const dy = cyCand + h / 2 - cy;
    const candLen = Math.hypot(dx, dy) || 1;
    const dot = (dx * dirX + dy * dirY) / candLen;
    const dirPenalty = (1 - dot) * 240;
    const score = Math.hypot(dx * 0.85, dy * 1.05) + dirPenalty;
    if (score < bestScore) {
     bestScore = score;
     best = {x: cxCand, y: cyCand};
    }
   }
  }
  if (!best) {
   const minX = occupied.length ? Math.min(...occupied.map(b => b.x)) : Math.round(cx - w / 2);
   const bottom = occupied.length ? Math.max(...occupied.map(b => b.y + b.h + gap)) : Math.round(cy);
   best = {x: Math.round(minX), y: Math.round(bottom)};
  }
  occupied.push({x: best.x, y: best.y, w, h});
  return {x: best.x, y: best.y};
 };

 /** @type {Array<{kind: 'section', item: import('./modelState.mjs').Section} | {kind: 'note', item: import('./modelState.mjs').Note} | {kind: 'embed', item: import('./modelState.mjs').BoardEmbed} | {kind: 'checkin', item: import('./modelState.mjs').Checkin}>} */
 const taggedFar = [
  ...farSections.map(item => /** @type {const} */ ({kind: 'section', item})),
  ...farNotes.map(item => /** @type {const} */ ({kind: 'note', item})),
  ...farEmbeds.map(item => /** @type {const} */ ({kind: 'embed', item})),
  ...farCheckins.map(item => /** @type {const} */ ({kind: 'checkin', item}))
 ].sort((a, b) => distCenter(a.item) - distCenter(b.item) || readingOrder(a.item, b.item));

 for (const entry of taggedFar) {
  const pos = placeOrdered(entry.item);
  if (entry.kind === 'section') applySectionMove(entry.item, pos.x, pos.y);
  else if (entry.kind === 'note') notes[entry.item.id] = {...entry.item, x: pos.x, y: pos.y};
  else if (entry.kind === 'embed') embeds[entry.item.id] = {...entry.item, x: pos.x, y: pos.y};
  else checkins[entry.item.id] = {...entry.item, x: pos.x, y: pos.y};
 }
 return {ok: true, state: {...state, sections, notes, embeds, checkins}, touched: {all: true}};
}
