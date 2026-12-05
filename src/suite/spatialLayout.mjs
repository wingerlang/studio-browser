// Delad ren geometrimotor för "Städa", "Fös ihop" & "Separera" (Board, Mindmap & Deck).
// Helt beroendefri, deterministisk och stöder både pixelkoordinater och avgränsade scenkoordinater.

/** @type {Array<'row' | 'column' | 'grid'>} */
const TIDY_CYCLE = ['row', 'column', 'grid'];
const DEFAULT_W = 200;
const DEFAULT_H = 150;

function roundCoord(value) {
 return Math.round(value * 100) / 100;
}

function clamp(value, min, max) {
 return Math.max(min, Math.min(max, value));
}

function average(values) {
 if (!values.length) return 0;
 let sum = 0;
 for (const v of values) sum += v;
 return sum / values.length;
}

function normalizeItems(items) {
 if (!Array.isArray(items)) return [];
 return items
  .filter(item => item && item.id != null)
  .map((item, originalIndex) => {
   const x = Number.isFinite(Number(item.x)) ? Number(item.x) : 0;
   const y = Number.isFinite(Number(item.y)) ? Number(item.y) : 0;
   const rawW = Number(item.w ?? item.width);
   const rawH = Number(item.h ?? item.height);
   const w = Number.isFinite(rawW) && rawW > 0 ? rawW : DEFAULT_W;
   const h = Number.isFinite(rawH) && rawH > 0 ? rawH : DEFAULT_H;
   return {
    id: item.id,
    x,
    y,
    w,
    h,
    label: item.label,
    index: Number.isFinite(Number(item.index)) ? Number(item.index) : null,
    originalIndex
   };
  });
}

function normalizeBounds(bounds) {
 if (!bounds || typeof bounds !== 'object') return null;
 const minX = Number.isFinite(Number(bounds.minX)) ? Number(bounds.minX) : null;
 const minY = Number.isFinite(Number(bounds.minY)) ? Number(bounds.minY) : null;
 const maxX = Number.isFinite(Number(bounds.maxX)) ? Number(bounds.maxX) : null;
 const maxY = Number.isFinite(Number(bounds.maxY)) ? Number(bounds.maxY) : null;
 if (minX === null && minY === null && maxX === null && maxY === null) return null;
 return {minX, minY, maxX, maxY};
}

function countClusters(sortedValues, tolerance) {
 if (!sortedValues.length) return 0;
 let count = 1;
 let anchor = sortedValues[0];
 for (let i = 1; i < sortedValues.length; i++) {
  if (sortedValues[i] - anchor > tolerance) {
   count += 1;
   anchor = sortedValues[i];
  }
 }
 return count;
}

function sortReadingOrder(items) {
 if (items.length <= 1) return [...items];
 const avgH = average(items.map(i => i.h));
 const bandTol = Math.max(24, avgH * 0.45);
 const byY = [...items].sort((a, b) => a.y - b.y || a.x - b.x || a.originalIndex - b.originalIndex);
 const bands = [];
 let currentBand = [byY[0]];
 let bandAnchorY = byY[0].y;
 for (let i = 1; i < byY.length; i++) {
  const item = byY[i];
  if (item.y - bandAnchorY <= bandTol) {
   currentBand.push(item);
  } else {
   bands.push(currentBand);
   currentBand = [item];
   bandAnchorY = item.y;
  }
 }
 bands.push(currentBand);
 const ordered = [];
 for (const band of bands) {
  band.sort((a, b) => a.x - b.x || a.y - b.y || a.originalIndex - b.originalIndex);
  ordered.push(...band);
 }
 return ordered;
}

function clampItemToBounds(rect, bounds) {
 if (!bounds) return rect;
 let {x, y} = rect;
 const {w, h} = rect;
 if (bounds.minX !== null) x = Math.max(bounds.minX, x);
 if (bounds.maxX !== null) {
  const hiX = bounds.minX !== null ? Math.max(bounds.minX, bounds.maxX - w) : bounds.maxX - w;
  x = Math.min(hiX, x);
 }
 if (bounds.minY !== null) y = Math.max(bounds.minY, y);
 if (bounds.maxY !== null) {
  const hiY = bounds.minY !== null ? Math.max(bounds.minY, bounds.maxY - h) : bounds.maxY - h;
  y = Math.min(hiY, y);
 }
 return {...rect, x, y};
}

/**
 * Förskjuter hela layouten så att den ryms i bounds om möjligt, och klipper annars mot kanterna.
 */
function fitRectsToBounds(rects, bounds) {
 if (!bounds || !rects.length) return rects;
 let minX = Infinity;
 let minY = Infinity;
 let maxX = -Infinity;
 let maxY = -Infinity;
 for (const r of rects) {
  minX = Math.min(minX, r.x);
  minY = Math.min(minY, r.y);
  maxX = Math.max(maxX, r.x + r.w);
  maxY = Math.max(maxY, r.y + r.h);
 }

 let dx = 0;
 let dy = 0;
 if (bounds.maxX !== null && maxX > bounds.maxX) {
  dx = bounds.maxX - maxX;
 }
 if (bounds.minX !== null && minX + dx < bounds.minX) {
  dx = bounds.minX - minX;
 }
 if (bounds.maxY !== null && maxY > bounds.maxY) {
  dy = bounds.maxY - maxY;
 }
 if (bounds.minY !== null && minY + dy < bounds.minY) {
  dy = bounds.minY - minY;
 }

 return rects.map(r => clampItemToBounds({...r, x: r.x + dx, y: r.y + dy}, bounds));
}

function hasOverlap(rects, gapX = 0, gapY = 0) {
 const eps = 0.5;
 for (let i = 0; i < rects.length; i++) {
  const a = rects[i];
  for (let j = i + 1; j < rects.length; j++) {
   const b = rects[j];
   const overlapX = a.x < b.x + b.w + gapX - eps && a.x + a.w + gapX - eps > b.x;
   const overlapY = a.y < b.y + b.h + gapY - eps && a.y + a.h + gapY - eps > b.y;
   if (overlapX && overlapY) return true;
  }
 }
 return false;
}

function separateOverlaps(rects, gapX, gapY, bounds, maxIter = 60) {
 for (let iter = 0; iter < maxIter; iter++) {
  let moved = false;
  for (let i = 0; i < rects.length; i++) {
   for (let j = i + 1; j < rects.length; j++) {
    const a = rects[i];
    const b = rects[j];
    const penLeft = a.x + a.w + gapX - b.x;
    const penRight = b.x + b.w + gapX - a.x;
    const penTop = a.y + a.h + gapY - b.y;
    const penBottom = b.y + b.h + gapY - a.y;

    if (penLeft > 0.1 && penRight > 0.1 && penTop > 0.1 && penBottom > 0.1) {
     const penX = Math.min(penLeft, penRight);
     const penY = Math.min(penTop, penBottom);
     const acx = a.x + a.w / 2;
     const acy = a.y + a.h / 2;
     const bcx = b.x + b.w / 2;
     const bcy = b.y + b.h / 2;

     if (penX <= penY) {
      const dir = acx <= bcx ? -1 : 1;
      const shift = penX / 2 + 0.1;
      a.x += dir * shift;
      b.x -= dir * shift;
     } else {
      const dir = acy <= bcy ? -1 : 1;
      const shift = penY / 2 + 0.1;
      a.y += dir * shift;
      b.y -= dir * shift;
     }
     moved = true;
    }
   }
  }
  if (bounds) {
   for (let i = 0; i < rects.length; i++) {
    rects[i] = clampItemToBounds(rects[i], bounds);
   }
  }
  if (!moved) break;
 }
 return !hasOverlap(rects, 0, 0);
}

function toMoves(rects) {
 return rects.map(r => ({
  id: r.id,
  x: roundCoord(r.x),
  y: roundCoord(r.y)
 }));
}

/**
 * Analyserar objektens spridning och föreslår lämpligt städläge: 'row', 'column' eller 'grid'.
 * @param {Array<{id: string, x: number, y: number, w?: number, h?: number}>} items
 * @returns {'row'|'column'|'grid'}
 */
export function detectLayoutIntent(items) {
 const norm = normalizeItems(items);
 if (norm.length < 2) return 'row';

 const centersX = norm.map(i => i.x + i.w / 2);
 const centersY = norm.map(i => i.y + i.h / 2);
 const spanX = Math.max(...centersX) - Math.min(...centersX);
 const spanY = Math.max(...centersY) - Math.min(...centersY);

 if (norm.length === 2) {
  return spanX >= spanY ? 'row' : 'column';
 }

 if (norm.length >= 4) {
  const avgW = average(norm.map(i => i.w));
  const avgH = average(norm.map(i => i.h));
  const yBands = countClusters(
   [...centersY].sort((a, b) => a - b),
   avgH * 0.55
  );
  const xBands = countClusters(
   [...centersX].sort((a, b) => a - b),
   avgW * 0.55
  );
  const heavilyStacked = spanX < avgW * 0.25 && spanY < avgH * 0.25;

  if (heavilyStacked || (yBands >= 2 && xBands >= 2)) {
   return 'grid';
  }
 }

 if (spanY > spanX * 1.15) return 'column';
 if (spanX >= spanY * 0.85) return 'row';
 return norm.length >= 4 ? 'grid' : 'row';
}

/**
 * Stegar mellan städlägen i ordningen row -> column -> grid -> row.
 * @param {'row'|'column'|'grid'|string} currentMode
 * @returns {'row'|'column'|'grid'}
 */
export function nextTidyCycleMode(currentMode) {
 const idx = TIDY_CYCLE.indexOf(/** @type {'row' | 'column' | 'grid'} */ (currentMode));
 return idx >= 0 ? TIDY_CYCLE[(idx + 1) % TIDY_CYCLE.length] : 'row';
}

function layoutRow(norm, {gapX, gapY, bounds, align, preserveOrder}) {
 const ordered = preserveOrder ? [...norm].sort((a, b) => a.x - b.x || a.y - b.y || a.originalIndex - b.originalIndex) : [...norm];

 const maxW = Math.max(...ordered.map(i => i.w));
 const totalW = ordered.reduce((s, i) => s + i.w, 0) + gapX * Math.max(0, ordered.length - 1);
 const rawMinX = Math.min(...ordered.map(i => i.x));
 let startX = rawMinX;
 if (bounds) {
  if (bounds.minX !== null) startX = Math.max(bounds.minX, startX);
  if (bounds.maxX !== null) {
   const availW = bounds.minX !== null ? bounds.maxX - bounds.minX : Infinity;
   if (totalW <= availW + 0.5 && startX + totalW > bounds.maxX) {
    const shifted = bounds.maxX - totalW;
    startX = bounds.minX !== null ? Math.max(bounds.minX, shifted) : shifted;
   } else {
    const maxAllowed = bounds.minX !== null ? Math.max(bounds.minX, bounds.maxX - maxW) : bounds.maxX - maxW;
    startX = Math.min(startX, maxAllowed);
   }
  }
 }

 const baseAnchorY = average(ordered.map(i => i.y));
 const baseCenterY = average(ordered.map(i => i.y + i.h / 2));

 // Dela upp i rader om bounds.maxX överskrids
 const rows = [];
 let row = [];
 let cx = startX;
 for (const item of ordered) {
  if (row.length > 0 && bounds?.maxX !== null && bounds?.maxX !== undefined && cx + item.w > bounds.maxX + 0.5) {
   rows.push(row);
   row = [item];
   cx = startX + item.w + gapX;
  } else {
   row.push(item);
   cx += item.w + gapX;
  }
 }
 if (row.length) rows.push(row);

 const placed = [];
 let rowTop = rows.length === 1 && align === 'center' ? baseCenterY - Math.max(...rows[0].map(i => i.h)) / 2 : baseAnchorY;
 if (bounds?.minY !== null && bounds?.minY !== undefined) {
  rowTop = Math.max(bounds.minY, rowTop);
 }

 for (const rItems of rows) {
  const rowH = Math.max(...rItems.map(i => i.h));
  let x = startX;
  for (const item of rItems) {
   const y = align === 'center' ? (rows.length === 1 ? baseCenterY - item.h / 2 : rowTop + (rowH - item.h) / 2) : rowTop;
   placed.push({...item, x, y});
   x += item.w + gapX;
  }
  rowTop += rowH + gapY;
 }

 return fitRectsToBounds(placed, bounds);
}

function layoutColumn(norm, {gapX, gapY, bounds, align, preserveOrder}) {
 const ordered = preserveOrder ? [...norm].sort((a, b) => a.y - b.y || a.x - b.x || a.originalIndex - b.originalIndex) : [...norm];

 const maxH = Math.max(...ordered.map(i => i.h));
 const totalH = ordered.reduce((s, i) => s + i.h, 0) + gapY * Math.max(0, ordered.length - 1);
 const rawMinY = Math.min(...ordered.map(i => i.y));
 let startY = rawMinY;
 if (bounds) {
  if (bounds.minY !== null) startY = Math.max(bounds.minY, startY);
  if (bounds.maxY !== null) {
   const availH = bounds.minY !== null ? bounds.maxY - bounds.minY : Infinity;
   if (totalH <= availH + 0.5 && startY + totalH > bounds.maxY) {
    const shifted = bounds.maxY - totalH;
    startY = bounds.minY !== null ? Math.max(bounds.minY, shifted) : shifted;
   } else {
    const maxAllowed = bounds.minY !== null ? Math.max(bounds.minY, bounds.maxY - maxH) : bounds.maxY - maxH;
    startY = Math.min(startY, maxAllowed);
   }
  }
 }

 const baseAnchorX = average(ordered.map(i => i.x));
 const baseCenterX = average(ordered.map(i => i.x + i.w / 2));

 const cols = [];
 let col = [];
 let cy = startY;
 for (const item of ordered) {
  if (col.length > 0 && bounds?.maxY !== null && bounds?.maxY !== undefined && cy + item.h > bounds.maxY + 0.5) {
   cols.push(col);
   col = [item];
   cy = startY + item.h + gapY;
  } else {
   col.push(item);
   cy += item.h + gapY;
  }
 }
 if (col.length) cols.push(col);

 const placed = [];
 let colLeft = cols.length === 1 && align === 'center' ? baseCenterX - Math.max(...cols[0].map(i => i.w)) / 2 : baseAnchorX;
 if (bounds?.minX !== null && bounds?.minX !== undefined) {
  colLeft = Math.max(bounds.minX, colLeft);
 }

 for (const cItems of cols) {
  const colW = Math.max(...cItems.map(i => i.w));
  let y = startY;
  for (const item of cItems) {
   const x = align === 'center' ? (cols.length === 1 ? baseCenterX - item.w / 2 : colLeft + (colW - item.w) / 2) : colLeft;
   placed.push({...item, x, y});
   y += item.h + gapY;
  }
  colLeft += colW + gapX;
 }

 return fitRectsToBounds(placed, bounds);
}

function measureGrid(ordered, cols, gapX, gapY) {
 const rowsCount = Math.ceil(ordered.length / cols);
 const colWidths = new Array(cols).fill(0);
 const rowHeights = new Array(rowsCount).fill(0);
 ordered.forEach((item, idx) => {
  const r = Math.floor(idx / cols);
  const c = idx % cols;
  colWidths[c] = Math.max(colWidths[c], item.w);
  rowHeights[r] = Math.max(rowHeights[r], item.h);
 });
 const totalW = colWidths.reduce((s, w) => s + w, 0) + gapX * Math.max(0, cols - 1);
 const totalH = rowHeights.reduce((s, h) => s + h, 0) + gapY * Math.max(0, rowsCount - 1);
 return {rowsCount, colWidths, rowHeights, totalW, totalH};
}

function layoutGrid(norm, {gapX, gapY, bounds, align, preserveOrder, maxCols = 4, forcedCols = null}) {
 const ordered = preserveOrder ? sortReadingOrder(norm) : [...norm];
 const n = ordered.length;
 const avgW = average(ordered.map(i => i.w));

 let cols = forcedCols || Math.min(maxCols, Math.ceil(Math.sqrt(n * 1.4)));
 cols = Math.max(1, Math.min(n, cols));

 const availW = bounds && bounds.maxX !== null ? bounds.maxX - (bounds.minX ?? 0) : Infinity;
 const availH = bounds && bounds.maxY !== null && bounds.minY !== null ? bounds.maxY - bounds.minY : Infinity;

 if (Number.isFinite(availW)) {
  const fitByAvg = Math.max(1, Math.floor((availW + gapX) / (avgW + gapX)));
  cols = Math.max(1, Math.min(cols, fitByAvg));

  // Säkerställ att även olikbredda objekt ryms inom availW
  while (cols > 1) {
   const m = measureGrid(ordered, cols, gapX, gapY);
   if (m.totalW <= availW + 0.5) break;
   cols -= 1;
  }
 }

 let effectiveGapY = gapY;
 let metrics = measureGrid(ordered, cols, gapX, effectiveGapY);

 if (Number.isFinite(availH) && metrics.totalH > availH + 0.5) {
  const sumHeights = metrics.rowHeights.reduce((s, h) => s + h, 0);
  if (metrics.rowsCount > 1 && sumHeights <= availH + 0.5) {
   effectiveGapY = Math.max(0, (availH - sumHeights) / (metrics.rowsCount - 1));
   metrics = measureGrid(ordered, cols, gapX, effectiveGapY);
  } else if (!forcedCols && cols < n) {
   for (let candCols = cols + 1; candCols <= n; candCols++) {
    const candFull = measureGrid(ordered, candCols, gapX, gapY);
    if (Number.isFinite(availW) && candFull.totalW > availW + 0.5) break;
    if (candFull.totalH <= availH + 0.5) {
     cols = candCols;
     effectiveGapY = gapY;
     metrics = candFull;
     break;
    }
    const candSumH = candFull.rowHeights.reduce((s, h) => s + h, 0);
    if (candFull.rowsCount > 1 && candSumH <= availH + 0.5) {
     cols = candCols;
     effectiveGapY = Math.max(0, (availH - candSumH) / (candFull.rowsCount - 1));
     metrics = measureGrid(ordered, cols, gapX, effectiveGapY);
     break;
    }
    if (candFull.totalH < metrics.totalH) {
     cols = candCols;
     metrics = candFull;
    }
   }
  }
 }

 const {rowsCount, colWidths, rowHeights, totalW, totalH} = metrics;

 let startX = Math.min(...ordered.map(i => i.x));
 let startY = Math.min(...ordered.map(i => i.y));

 if (bounds) {
  if (bounds.minX !== null) startX = Math.max(bounds.minX, startX);
  if (bounds.maxX !== null) {
   const hiX = bounds.minX !== null ? Math.max(bounds.minX, bounds.maxX - totalW) : bounds.maxX - totalW;
   startX = Math.min(startX, hiX);
  }
  if (bounds.minY !== null) startY = Math.max(bounds.minY, startY);
  if (bounds.maxY !== null) {
   const hiY = bounds.minY !== null ? Math.max(bounds.minY, bounds.maxY - totalH) : bounds.maxY - totalH;
   startY = Math.min(startY, hiY);
  }
 }

 const colOffsets = [startX];
 for (let c = 1; c < cols; c++) {
  colOffsets.push(colOffsets[c - 1] + colWidths[c - 1] + gapX);
 }
 const rowOffsets = [startY];
 for (let r = 1; r < rowsCount; r++) {
  rowOffsets.push(rowOffsets[r - 1] + rowHeights[r - 1] + effectiveGapY);
 }

 const placed = ordered.map((item, idx) => {
  const r = Math.floor(idx / cols);
  const c = idx % cols;
  const x = align === 'center' ? colOffsets[c] + (colWidths[c] - item.w) / 2 : colOffsets[c];
  const y = align === 'center' ? rowOffsets[r] + (rowHeights[r] - item.h) / 2 : rowOffsets[r];
  return {...item, x, y};
 });

 if (bounds && Number.isFinite(availH) && totalH > availH + 0.5) {
  // Undvik att nedre rader trycks ihop ovanpå tidigare rader vid fysiskt trånga bounds.maxY
  return placed.map(r => clampItemToBounds(r, {...bounds, maxY: null}));
 }
 return fitRectsToBounds(placed, bounds);
}

/**
 * Städar objekt till en prydlig rad, kolumn eller rutnät utan överlapp.
 * @param {Array<{id: string, x: number, y: number, w?: number, h?: number}>} items
 * @param {{mode?: 'auto'|'row'|'column'|'grid', gap?: number, gapX?: number, gapY?: number, bounds?: {minX?: number, minY?: number, maxX?: number, maxY?: number}|null, align?: 'start'|'center', preserveOrder?: boolean}} [opts]
 * @returns {{mode: 'row'|'column'|'grid', moves: Array<{id: string, x: number, y: number}>}}
 */
export function computeTidyLayout(items, opts = {}) {
 const norm = normalizeItems(items);
 const explicitMode = opts.mode === 'row' || opts.mode === 'column' || opts.mode === 'grid' ? opts.mode : null;
 const resolvedMode = explicitMode || detectLayoutIntent(norm);

 if (norm.length < 2) {
  return {mode: resolvedMode, moves: []};
 }

 const baseGap = Number.isFinite(Number(opts.gap)) ? Number(opts.gap) : 20;
 const gapX = Number.isFinite(Number(opts.gapX)) ? Number(opts.gapX) : baseGap;
 const gapY = Number.isFinite(Number(opts.gapY)) ? Number(opts.gapY) : baseGap;
 const bounds = normalizeBounds(opts.bounds);
 const align = opts.align === 'center' ? 'center' : 'start';
 const preserveOrder = opts.preserveOrder !== false;

 let placed;
 if (resolvedMode === 'row') {
  placed = layoutRow(norm, {gapX, gapY, bounds, align, preserveOrder});
 } else if (resolvedMode === 'column') {
  placed = layoutColumn(norm, {gapX, gapY, bounds, align, preserveOrder});
 } else {
  placed = layoutGrid(norm, {gapX, gapY, bounds, align, preserveOrder});
 }

 return {
  mode: resolvedMode,
  moves: toMoves(placed)
 };
}

/**
 * "Fös ihop": drar samman objekt kring deras tyngdpunkt med tajt enhetligt mellanrum och noll överlapp.
 * @param {Array<{id: string, x: number, y: number, w?: number, h?: number}>} items
 * @param {{gap?: number, gapX?: number, gapY?: number, bounds?: object|null, anchor?: 'centroid'|'top-left'}} [opts]
 * @returns {Array<{id: string, x: number, y: number}>}
 */
export function computePackLayout(items, opts = {}) {
 const norm = normalizeItems(items);
 if (norm.length < 2) return [];

 const baseGap = Number.isFinite(Number(opts.gap)) ? Math.max(0, Number(opts.gap)) : 12;
 const gapX = Number.isFinite(Number(opts.gapX)) ? Math.max(0, Number(opts.gapX)) : baseGap;
 const gapY = Number.isFinite(Number(opts.gapY)) ? Math.max(0, Number(opts.gapY)) : baseGap;
 const bounds = normalizeBounds(opts.bounds);
 const anchor = opts.anchor === 'top-left' ? 'top-left' : 'centroid';

 const origCx = average(norm.map(i => i.x + i.w / 2));
 const origCy = average(norm.map(i => i.y + i.h / 2));
 const origMinX = Math.min(...norm.map(i => i.x));
 const origMinY = Math.min(...norm.map(i => i.y));

 const centersX = norm.map(i => i.x + i.w / 2);
 const centersY = norm.map(i => i.y + i.h / 2);
 const spanX = Math.max(...centersX) - Math.min(...centersX);
 const spanY = Math.max(...centersY) - Math.min(...centersY);
 const avgW = average(norm.map(i => i.w));
 const avgH = average(norm.map(i => i.h));
 const yBands = countClusters(
  [...centersY].sort((a, b) => a - b),
  avgH * 0.55
 );
 const xBands = countClusters(
  [...centersX].sort((a, b) => a - b),
  avgW * 0.55
 );

 let working;
 if (yBands === 1 && spanX >= avgW * 0.5) {
  working = layoutRow(norm, {gapX, gapY, bounds, align: 'start', preserveOrder: true});
 } else if (xBands === 1 && spanY >= avgH * 0.5) {
  working = layoutColumn(norm, {gapX, gapY, bounds, align: 'start', preserveOrder: true});
 } else {
  working = norm.map((item, idx) => ({...item, _idx: idx}));

  // Lös upp identiska mittpunkter deterministiskt innan attraktion
  for (let i = 0; i < working.length; i++) {
   for (let j = i + 1; j < working.length; j++) {
    const dx = working[j].x + working[j].w / 2 - (working[i].x + working[i].w / 2);
    const dy = working[j].y + working[j].h / 2 - (working[i].y + working[i].h / 2);
    if (Math.abs(dx) < 2 && Math.abs(dy) < 2) {
     working[j].x += ((j % 3) + 1) * 4;
     working[j].y += (Math.floor(j / 3) + 1) * 4;
    }
   }
  }

  for (let iter = 0; iter < 55; iter++) {
   const pull = iter < 25 ? 0.22 : 0.1;
   for (const r of working) {
    const targetX = origCx - r.w / 2;
    const targetY = origCy - r.h / 2;
    r.x += (targetX - r.x) * pull;
    r.y += (targetY - r.y) * pull;
   }
   separateOverlaps(working, gapX, gapY, bounds, 2);
  }

  const clean = separateOverlaps(working, gapX, gapY, bounds, 50);
  if (!clean) {
   working = layoutGrid(norm, {gapX, gapY, bounds, align: 'start', preserveOrder: true});
  }
 }

 // Återförankra kring ursprunglig tyngdpunkt eller top-left om inte bounds tvingar annat
 if (anchor === 'top-left') {
  const curMinX = Math.min(...working.map(r => r.x));
  const curMinY = Math.min(...working.map(r => r.y));
  const dx = origMinX - curMinX;
  const dy = origMinY - curMinY;
  working = working.map(r => ({...r, x: r.x + dx, y: r.y + dy}));
 } else {
  const curCx = average(working.map(r => r.x + r.w / 2));
  const curCy = average(working.map(r => r.y + r.h / 2));
  const dx = origCx - curCx;
  const dy = origCy - curCy;
  working = working.map(r => ({...r, x: r.x + dx, y: r.y + dy}));
 }

 working = fitRectsToBounds(working, bounds);
 if (hasOverlap(working, 0, 0)) {
  working = layoutGrid(norm, {gapX, gapY, bounds, align: 'start', preserveOrder: true});
 }

 return toMoves(working);
}

/**
 * "Separera": löser alla överlapp och ökar luftutrymmet mellan objekten i läsordning.
 * @param {Array<{id: string, x: number, y: number, w?: number, h?: number}>} items
 * @param {{gap?: number, gapX?: number, gapY?: number, bounds?: object|null, expandFactor?: number, maxCols?: number}} [opts]
 * @returns {Array<{id: string, x: number, y: number}>}
 */
export function computeSpreadLayout(items, opts = {}) {
 const norm = normalizeItems(items);
 if (norm.length < 2) return [];

 const baseGap = Number.isFinite(Number(opts.gap)) ? Math.max(0, Number(opts.gap)) : 28;
 const gapX = Number.isFinite(Number(opts.gapX)) ? Math.max(0, Number(opts.gapX)) : baseGap;
 const gapY = Number.isFinite(Number(opts.gapY)) ? Math.max(0, Number(opts.gapY)) : baseGap;
 const bounds = normalizeBounds(opts.bounds);
 const expandFactor = Number.isFinite(Number(opts.expandFactor)) ? opts.expandFactor : 1.2;
 const maxCols = Number.isFinite(Number(opts.maxCols)) ? opts.maxCols : 3;

 const centersX = norm.map(i => i.x + i.w / 2);
 const centersY = norm.map(i => i.y + i.h / 2);
 const spanX = Math.max(...centersX) - Math.min(...centersX);
 const spanY = Math.max(...centersY) - Math.min(...centersY);
 const avgW = average(norm.map(i => i.w));
 const avgH = average(norm.map(i => i.h));

 let overlappingPairs = 0;
 for (let i = 0; i < norm.length; i++) {
  for (let j = i + 1; j < norm.length; j++) {
   const a = norm[i];
   const b = norm[j];
   if (a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y) {
    overlappingPairs += 1;
   }
  }
 }

 const tightlyStacked = spanX < avgW * 0.65 && spanY < avgH * 0.65;
 if (tightlyStacked || overlappingPairs >= norm.length) {
  const ordered = tightlyStacked ? [...norm].sort((a, b) => a.y - b.y || a.x - b.x || a.originalIndex - b.originalIndex) : sortReadingOrder(norm);
  const placed = layoutGrid(ordered, {
   gapX,
   gapY,
   bounds,
   align: 'start',
   preserveOrder: false,
   maxCols
  });
  return toMoves(placed);
 }

 // Expandera lätt från tyngdpunkt och säkerställ minst gapX/gapY mellan alla par
 const cx = average(centersX);
 const cy = average(centersY);
 let working = sortReadingOrder(norm).map(item => {
  const icx = item.x + item.w / 2;
  const icy = item.y + item.h / 2;
  const nx = cx + (icx - cx) * expandFactor - item.w / 2;
  const ny = cy + (icy - cy) * expandFactor - item.h / 2;
  return {...item, x: nx, y: ny};
 });

 working = fitRectsToBounds(working, bounds);
 const clean = separateOverlaps(working, gapX, gapY, bounds, 80);
 if (!clean) {
  working = layoutGrid(working, {gapX, gapY, bounds, align: 'start', preserveOrder: true, maxCols});
 } else {
  working = fitRectsToBounds(working, bounds);
 }

 return toMoves(working);
}

/**
 * Beräknar säkra scengränser i pixlar för Deck-fribilder (4%..96% X, 8%..92% Y).
 * @param {{width?: number, height?: number, w?: number, h?: number}} stageRect
 * @returns {{minX: number, minY: number, maxX: number, maxY: number}}
 */
export function deckStageBounds(stageRect) {
 const stageW = Math.max(1, Number(stageRect?.width ?? stageRect?.w) || 960);
 const stageH = Math.max(1, Number(stageRect?.height ?? stageRect?.h) || 540);
 return {
  minX: stageW * 0.04,
  minY: stageH * 0.08,
  maxX: stageW * 0.96,
  maxY: stageH * 0.92
 };
}

/**
 * Konverterar Deck-block i procentkoordinater (x/y i %) med uppmätta px-dimensioner till px-objekt.
 * @param {Array<{id: string, x: number, y: number, w?: number, h?: number, width?: number, height?: number, label?: string, index?: number}>} freeBlocks
 * @param {{width?: number, height?: number, w?: number, h?: number}} stageRect
 * @returns {Array<{id: string, x: number, y: number, w: number, h: number}>}
 */
export function percentToPxItems(freeBlocks, stageRect) {
 if (!Array.isArray(freeBlocks)) return [];
 const stageW = Math.max(1, Number(stageRect?.width ?? stageRect?.w) || 960);
 const stageH = Math.max(1, Number(stageRect?.height ?? stageRect?.h) || 540);
 return freeBlocks
  .filter(b => b && b.id != null)
  .map(b => {
   const rawW = Number(b.w ?? b.width);
   const rawH = Number(b.h ?? b.height);
   const item = {
    id: b.id,
    x: ((Number(b.x) || 0) / 100) * stageW,
    y: ((Number(b.y) || 0) / 100) * stageH,
    w: Number.isFinite(rawW) && rawW > 0 ? rawW : DEFAULT_W,
    h: Number.isFinite(rawH) && rawH > 0 ? rawH : DEFAULT_H
   };
   if (b.label !== undefined) item.label = b.label;
   if (b.index !== undefined) item.index = b.index;
   return item;
  });
}

/**
 * Konverterar tillbaka px-flyttar till klampade Deck-procentkoordinater (x: 0..92, y: 0..90).
 * @param {Array<{id: string, w?: number, h?: number}>} itemsPx
 * @param {Array<{id: string, x: number, y: number}>} movesPx
 * @param {{width?: number, height?: number, w?: number, h?: number}} stageRect
 * @returns {Array<{id: string, x: number, y: number}>}
 */
export function normalizeDeckPercentMoves(itemsPx, movesPx, stageRect) {
 if (!Array.isArray(movesPx)) return [];
 const stageW = Math.max(1, Number(stageRect?.width ?? stageRect?.w) || 960);
 const stageH = Math.max(1, Number(stageRect?.height ?? stageRect?.h) || 540);
 const itemById = new Map((Array.isArray(itemsPx) ? itemsPx : []).map(it => [it.id, it]));

 return movesPx.map(move => {
  const item = itemById.get(move.id);
  const maxXPct = item && item.w > 0 ? Math.min(92, Math.max(0, 100 - (item.w / stageW) * 100)) : 92;
  const maxYPct = item && item.h > 0 ? Math.min(90, Math.max(0, 100 - (item.h / stageH) * 100)) : 90;
  const xPct = clamp((Number(move.x) / stageW) * 100, 0, maxXPct);
  const yPct = clamp((Number(move.y) / stageH) * 100, 0, maxYPct);
  return {
   id: move.id,
   x: roundCoord(xPct),
   y: roundCoord(yPct)
  };
 });
}
