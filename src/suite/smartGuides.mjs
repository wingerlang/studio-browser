// Hastighetsstyrda smarta hjälplinjer ("korsade streck") och jämnt avstånd för Board och Deck.

import {escHtml} from '../core/sanitize.mjs';

const esc = escHtml;
const num = v => {
 const n = Number(v);
 return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0;
};

const EPS = 1e-6;
const LINE_EPS = 0.05;
const HYSTERESIS_FACTOR = 1.45;
const DEFAULT_SCREEN_THRESHOLD = 5;
const DEFAULT_MAX_SNAP_VELOCITY = 280;

/**
 * Skapar en lättviktig hastighetsmätare i skärmpixlar/sekund med glidande tidsfönster.
 * Används för att endast aktivera snäpp och hjälplinjer när användaren saktar in eller siktar.
 * @param {{ windowMs?: number }} [opts]
 */
export function createVelocityTracker({windowMs = 90} = {}) {
 const spanMs = Math.max(16, Number.isFinite(Number(windowMs)) ? Number(windowMs) : 90);
 /** @type {Array<{ x: number, y: number, t: number }>} */
 const samples = [];

 const prune = refNow => {
  const cutoff = refNow - spanMs;
  while (samples.length > 0 && samples[0].t < cutoff) {
   samples.shift();
  }
 };

 return {
  /**
   * Registrerar en ny pekposition i skärmkoordinater.
   * @param {number} clientX
   * @param {number} clientY
   * @param {number} [now]
   */
  push(clientX, clientY, now = performance.now()) {
   const x = Number(clientX);
   const y = Number(clientY);
   const t = Number(now);
   if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(t)) return;
   // Om klockan backar (t.ex. nytt testpass) nollställs fönstret rent.
   if (samples.length > 0 && t < samples[samples.length - 1].t) {
    samples.length = 0;
   }
   samples.push({x, y, t});
   prune(t);
  },

  /**
   * Beräknar aktuell pekhastighet i px/s över det aktiva tidsfönstret.
   * @param {number} [now]
   * @returns {number}
   */
  speedPxPerSec(now) {
   if (samples.length < 2) return 0;
   const latestT = samples[samples.length - 1].t;
   const refNow = Number.isFinite(Number(now)) ? Number(now) : latestT;
   if (refNow - latestT >= spanMs) return 0;

   const cutoff = refNow - spanMs;
   let firstIdx = -1;
   for (let i = 0; i < samples.length; i += 1) {
    if (samples[i].t >= cutoff && samples[i].t <= refNow) {
     firstIdx = i;
     break;
    }
   }
   if (firstIdx === -1) return 0;

   let lastIdx = samples.length - 1;
   while (lastIdx > firstIdx && samples[lastIdx].t > refNow) {
    lastIdx -= 1;
   }
   if (lastIdx <= firstIdx) return 0;

   const elapsedMs = Math.max(samples[lastIdx].t - samples[firstIdx].t, refNow - samples[firstIdx].t);
   if (elapsedMs <= 0) return 0;

   let dist = 0;
   for (let i = firstIdx + 1; i <= lastIdx; i += 1) {
    dist += Math.hypot(samples[i].x - samples[i - 1].x, samples[i].y - samples[i - 1].y);
   }
   return (dist * 1000) / elapsedMs;
  },

  /**
   * Returnerar true när pekaren har saktat in eller står stilla vid ett mål.
   * @param {number} [thresholdPxPerSec]
   * @param {number} [now]
   * @returns {boolean}
   */
  isSlow(thresholdPxPerSec = 260, now) {
   const limit = Number.isFinite(Number(thresholdPxPerSec)) ? Number(thresholdPxPerSec) : 260;
   return this.speedPxPerSec(now) <= limit;
  },

  reset() {
   samples.length = 0;
  }
 };
}

function normalizeBox(rect, fallbackKind = 'item') {
 if (!rect || typeof rect !== 'object') return null;
 const x = Number(rect.x ?? rect.left);
 const y = Number(rect.y ?? rect.top);
 const w = Number(rect.w ?? rect.width ?? 0);
 const h = Number(rect.h ?? rect.height ?? 0);
 if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(w) || !Number.isFinite(h)) return null;
 const safeW = Math.max(0, w);
 const safeH = Math.max(0, h);
 return {
  id: rect.id != null ? String(rect.id) : '',
  kind: rect.kind || fallbackKind,
  x,
  y,
  w: safeW,
  h: safeH,
  left: x,
  centerX: x + safeW / 2,
  right: x + safeW,
  top: y,
  centerY: y + safeH / 2,
  bottom: y + safeH
 };
}

function perpDistance1D(aStart, aEnd, bStart, bEnd) {
 if (aEnd < bStart) return bStart - aEnd;
 if (bEnd < aStart) return aStart - bEnd;
 return 0;
}

function edgePriority(dragEdge, kind) {
 let p = kind === 'stage' ? 0 : 10;
 if (dragEdge === 'centerX' || dragEdge === 'centerY') p += 0;
 else if (dragEdge === 'left' || dragEdge === 'top') p += 1;
 else p += 2;
 return p;
}

function dedupeAnchors(anchors) {
 const out = [];
 const seen = new Set();
 for (const pt of anchors) {
  const x = num(pt.x);
  const y = num(pt.y);
  const k = `${x}:${y}`;
  if (!seen.has(k)) {
   seen.add(k);
   out.push({x, y});
  }
 }
 return out;
}

function pickBestAlignment(dragBox, targets, axis, worldThreshold, prevKey) {
 const dragEdges =
  axis === 'x'
   ? [
      ['left', dragBox.left],
      ['centerX', dragBox.centerX],
      ['right', dragBox.right]
     ]
   : [
      ['top', dragBox.top],
      ['centerY', dragBox.centerY],
      ['bottom', dragBox.bottom]
     ];

 let best = null;

 for (const target of targets) {
  const targetEdges =
   target.kind === 'stage'
    ? axis === 'x'
     ? [['centerX', target.centerX]]
     : [['centerY', target.centerY]]
    : axis === 'x'
      ? [
         ['left', target.left],
         ['centerX', target.centerX],
         ['right', target.right]
        ]
      : [
         ['top', target.top],
         ['centerY', target.centerY],
         ['bottom', target.bottom]
        ];

  const perpDist =
   axis === 'x'
    ? perpDistance1D(dragBox.top, dragBox.bottom, target.top, target.bottom)
    : perpDistance1D(dragBox.left, dragBox.right, target.left, target.right);

  for (const [dragEdge, dragVal] of dragEdges) {
   for (const [candEdge, candVal] of targetEdges) {
    const key = `${dragEdge}->${target.id}:${candEdge}`;
    const limit = prevKey && key === prevKey ? worldThreshold * HYSTERESIS_FACTOR : worldThreshold;
    const delta = candVal - dragVal;
    const absDelta = Math.abs(delta);
    if (absDelta > limit + EPS) continue;

    const prio = edgePriority(dragEdge, target.kind);
    const isPrev = prevKey && key === prevKey ? 0 : 1;

    if (
     !best ||
     absDelta < best.absDelta - EPS ||
     (Math.abs(absDelta - best.absDelta) <= EPS &&
      (isPrev < best.isPrev || (isPrev === best.isPrev && (prio < best.prio || (prio === best.prio && perpDist < best.perpDist)))))
    ) {
     best = {
      key,
      delta,
      absDelta,
      guideCoord: candVal,
      dragEdge,
      candEdge,
      kind: target.kind,
      isPrev,
      prio,
      perpDist
     };
    }
   }
  }
 }

 return best;
}

function collectMatchedTargets(targets, guideCoord, axis) {
 const edges = axis === 'x' ? ['left', 'centerX', 'right'] : ['top', 'centerY', 'bottom'];
 const matched = [];
 for (const target of targets) {
  const activeEdges = target.kind === 'stage' ? [axis === 'x' ? 'centerX' : 'centerY'] : edges;
  const matchedEdge = activeEdges.find(edge => Math.abs(target[edge] - guideCoord) <= LINE_EPS);
  if (matchedEdge) {
   matched.push({target, matchedEdge});
  }
 }
 return matched;
}

function anchorsForRectEdge(box, edge, axis, guideCoord) {
 if (axis === 'x') {
  if (edge === 'centerX') return [{x: guideCoord, y: box.centerY}];
  return [
   {x: guideCoord, y: box.top},
   {x: guideCoord, y: box.bottom}
  ];
 }
 if (edge === 'centerY') return [{x: box.centerX, y: guideCoord}];
 return [
  {x: box.left, y: guideCoord},
  {x: box.right, y: guideCoord}
 ];
}

function buildAxisGuide(snappedDragBox, targets, match, axis) {
 if (!match) return null;
 const guideCoord = match.guideCoord;
 const matched = collectMatchedTargets(targets, guideCoord, axis);

 let minSpan = axis === 'x' ? snappedDragBox.top : snappedDragBox.left;
 let maxSpan = axis === 'x' ? snappedDragBox.bottom : snappedDragBox.right;
 let kind = match.kind;

 const rawAnchors = [...anchorsForRectEdge(snappedDragBox, match.dragEdge, axis, guideCoord)];

 for (const {target, matchedEdge} of matched) {
  if (target.kind === 'stage') kind = 'stage';
  else if (target.kind === 'section' && kind !== 'stage') kind = 'section';

  if (axis === 'x') {
   minSpan = Math.min(minSpan, target.top);
   maxSpan = Math.max(maxSpan, target.bottom);
  } else {
   minSpan = Math.min(minSpan, target.left);
   maxSpan = Math.max(maxSpan, target.right);
  }
  rawAnchors.push(...anchorsForRectEdge(target, matchedEdge, axis, guideCoord));
 }

 const anchors = dedupeAnchors(rawAnchors);

 if (axis === 'x') {
  return {
   x: num(guideCoord),
   y1: num(minSpan),
   y2: num(maxSpan),
   kind,
   anchors
  };
 }

 return {
  y: num(guideCoord),
  x1: num(minSpan),
  x2: num(maxSpan),
  kind,
  anchors
 };
}

function overlapMidpoint(aStart, aEnd, bStart, bEnd) {
 const lo = Math.max(aStart, bStart);
 const hi = Math.min(aEnd, bEnd);
 return (lo + hi) / 2;
}

function findEqualSpacingCandidate(dragBox, items, axis, threshold, prevKey) {
 const isX = axis === 'x';
 const dStart = isX ? dragBox.left : dragBox.top;
 const dEnd = isX ? dragBox.right : dragBox.bottom;
 const dSize = isX ? dragBox.w : dragBox.h;
 const dPerpStart = isX ? dragBox.top : dragBox.left;
 const dPerpEnd = isX ? dragBox.bottom : dragBox.right;

 // Filtrera objekt som delar rad/kolumn (överlappar i vinkelrät axel).
 const aligned = items.filter(it => {
  if (it.kind === 'stage') return false;
  const pStart = isX ? it.top : it.left;
  const pEnd = isX ? it.bottom : it.right;
  return Math.min(dPerpEnd, pEnd) > Math.max(dPerpStart, pStart);
 });

 if (aligned.length < 2) return null;

 const leftSide = aligned
  .filter(it => (isX ? it.right : it.bottom) <= dStart + threshold * HYSTERESIS_FACTOR)
  .sort((a, b) => (isX ? a.left - b.left : a.top - b.top));

 const rightSide = aligned
  .filter(it => (isX ? it.left : it.top) >= dEnd - threshold * HYSTERESIS_FACTOR)
  .sort((a, b) => (isX ? a.left - b.left : a.top - b.top));

 const candidates = [];

 // Fall 1: [prev2, prev1, drag]
 if (leftSide.length >= 2) {
  const prev1 = leftSide[leftSide.length - 1];
  const prev2 = leftSide[leftSide.length - 2];
  const refGap = isX ? prev1.left - prev2.right : prev1.top - prev2.bottom;
  if (refGap >= 1) {
   const targetStart = (isX ? prev1.right : prev1.bottom) + refGap;
   const delta = targetStart - dStart;
   const key = `spacing:${axis}:${prev2.id}:${prev1.id}:trail`;
   const limit = prevKey === key ? threshold * HYSTERESIS_FACTOR : threshold;
   if (Math.abs(delta) <= limit + EPS) {
    candidates.push({key, delta, absDelta: Math.abs(delta), gap: refGap});
   }
  }
 }

 // Fall 2: [drag, next1, next2]
 if (rightSide.length >= 2) {
  const next1 = rightSide[0];
  const next2 = rightSide[1];
  const refGap = isX ? next2.left - next1.right : next2.top - next1.bottom;
  if (refGap >= 1) {
   const targetStart = (isX ? next1.left : next1.top) - refGap - dSize;
   const delta = targetStart - dStart;
   const key = `spacing:${axis}:${next1.id}:${next2.id}:lead`;
   const limit = prevKey === key ? threshold * HYSTERESIS_FACTOR : threshold;
   if (Math.abs(delta) <= limit + EPS) {
    candidates.push({key, delta, absDelta: Math.abs(delta), gap: refGap});
   }
  }
 }

 // Fall 3: [prev1, drag, next1]
 if (leftSide.length >= 1 && rightSide.length >= 1) {
  const prev1 = leftSide[leftSide.length - 1];
  const next1 = rightSide[0];
  const freeSpace = (isX ? next1.left - prev1.right : next1.top - prev1.bottom) - dSize;
  const refGap = freeSpace / 2;
  if (refGap >= 1) {
   const targetStart = (isX ? prev1.right : prev1.bottom) + refGap;
   const delta = targetStart - dStart;
   const key = `spacing:${axis}:${prev1.id}:${next1.id}:mid`;
   const limit = prevKey === key ? threshold * HYSTERESIS_FACTOR : threshold;
   if (Math.abs(delta) <= limit + EPS) {
    candidates.push({key, delta, absDelta: Math.abs(delta), gap: refGap});
   }
  }
 }

 if (candidates.length === 0) return null;
 candidates.sort((a, b) => a.absDelta - b.absDelta);
 return candidates[0];
}

function collectSpacingGuideForAxis(snappedBox, items, axis) {
 const isX = axis === 'x';
 const dStart = isX ? snappedBox.left : snappedBox.top;
 const dEnd = isX ? snappedBox.right : snappedBox.bottom;
 const dPerpStart = isX ? snappedBox.top : snappedBox.left;
 const dPerpEnd = isX ? snappedBox.bottom : snappedBox.right;

 const rowItems = items
  .filter(it => {
   if (it.kind === 'stage') return false;
   const pStart = isX ? it.top : it.left;
   const pEnd = isX ? it.bottom : it.right;
   if (Math.min(dPerpEnd, pEnd) <= Math.max(dPerpStart, pStart)) return false;
   const s = isX ? it.left : it.top;
   const e = isX ? it.right : it.bottom;
   // Exkludera objekt som överlappar dragBox på samma axel.
   return e <= dStart + 0.5 || s >= dEnd - 0.5;
  })
  .map(it => ({...it, isDrag: false}));

 if (rowItems.length < 2) return null;

 const dragEntry = {...snappedBox, id: '__drag__', isDrag: true};
 const chain = [...rowItems, dragEntry].sort((a, b) => (isX ? a.left - b.left : a.top - b.top));
 const dragIdx = chain.findIndex(item => item.isDrag);
 if (dragIdx === -1) return null;

 const gapOf = (a, b) => (isX ? b.left - a.right : b.top - a.bottom);
 const makeSeg = (a, b) => {
  if (isX) {
   const y = num(overlapMidpoint(a.top, a.bottom, b.top, b.bottom));
   return {x1: num(a.right), y1: y, x2: num(b.left), y2: y};
  }
  const x = num(overlapMidpoint(a.left, a.right, b.left, b.right));
  return {x1: x, y1: num(a.bottom), x2: x, y2: num(b.top)};
 };

 const tol = 0.75;
 let targetGap = null;

 // Kontrollera först om vänster och höger gap runt drag matchar (mittläge).
 if (dragIdx > 0 && dragIdx < chain.length - 1) {
  const gLeft = gapOf(chain[dragIdx - 1], chain[dragIdx]);
  const gRight = gapOf(chain[dragIdx], chain[dragIdx + 1]);
  if (gLeft >= 1 && Math.abs(gLeft - gRight) <= tol) {
   targetGap = (gLeft + gRight) / 2;
  }
 }

 // Kontrollera kedja bakåt från drag.
 if (targetGap === null && dragIdx >= 2) {
  const g1 = gapOf(chain[dragIdx - 1], chain[dragIdx]);
  const g2 = gapOf(chain[dragIdx - 2], chain[dragIdx - 1]);
  if (g1 >= 1 && Math.abs(g1 - g2) <= tol) {
   targetGap = (g1 + g2) / 2;
  }
 }

 // Kontrollera kedja framåt från drag.
 if (targetGap === null && dragIdx <= chain.length - 3) {
  const g1 = gapOf(chain[dragIdx], chain[dragIdx + 1]);
  const g2 = gapOf(chain[dragIdx + 1], chain[dragIdx + 2]);
  if (g1 >= 1 && Math.abs(g1 - g2) <= tol) {
   targetGap = (g1 + g2) / 2;
  }
 }

 if (targetGap === null) return null;

 // Samla alla sammanhängande segment runt drag som matchar targetGap.
 let startIdx = dragIdx;
 while (startIdx > 0 && Math.abs(gapOf(chain[startIdx - 1], chain[startIdx]) - targetGap) <= tol) {
  startIdx -= 1;
 }
 let endIdx = dragIdx;
 while (endIdx < chain.length - 1 && Math.abs(gapOf(chain[endIdx], chain[endIdx + 1]) - targetGap) <= tol) {
  endIdx += 1;
 }

 const segments = [];
 for (let i = startIdx; i < endIdx; i += 1) {
  segments.push(makeSeg(chain[i], chain[i + 1]));
 }
 if (segments.length < 2) return null;

 const roundedGap = Math.abs(targetGap - Math.round(targetGap)) < 0.05 ? Math.round(targetGap) : Math.round(targetGap * 10) / 10;
 return {axis, gap: roundedGap, segments};
}

/**
 * Beräknar hastighetsstyrda smarta hjälplinjer, snäpp och jämna avstånd för ett draget objekt.
 * Beräknas alltid mot rått osnäppt `dragRect` så att frigöring sker direkt utan gummibandshopp.
/**
 * @param {{ id: string, left: number, right: number, top: number, bottom: number, w: number, h: number }} dragBox
 * @param {Array<{ id: string, kind?: string, left: number, right: number, top: number, bottom: number, w: number, h: number }>} items
 * @param {'x' | 'y'} axis
 * @param {number} dockThreshold
 * @param {number} dockGap
 * @param {string | null | undefined} prevKey
 */
function findDockMatch(dragBox, items, axis, dockThreshold, dockGap, prevKey) {
 const isX = axis === 'x';
 const dStart = isX ? dragBox.left : dragBox.top;
 const dEnd = isX ? dragBox.right : dragBox.bottom;
 const dSize = isX ? dragBox.w : dragBox.h;
 const dPerpStart = isX ? dragBox.top : dragBox.left;
 const dPerpEnd = isX ? dragBox.bottom : dragBox.right;
 const gaps = dockGap > 0 ? [0, dockGap] : [0];
 let best = null;

 for (const cand of items) {
  if (cand.kind === 'stage') continue;
  const cPerpStart = isX ? cand.top : cand.left;
  const cPerpEnd = isX ? cand.bottom : cand.right;
  const perpOverlap = Math.min(dPerpEnd, cPerpEnd) - Math.max(dPerpStart, cPerpStart);
  if (perpOverlap <= -12) continue;

  const cStart = isX ? cand.left : cand.top;
  const cEnd = isX ? cand.right : cand.bottom;

  for (const gap of gaps) {
   const startTarget = cEnd + gap;
   const d1 = startTarget - dStart;
   const k1 = `dock:${axis}:after:${cand.id}:${gap}`;
   const lim1 = prevKey === k1 ? dockThreshold * HYSTERESIS_FACTOR : dockThreshold;
   if (Math.abs(d1) <= lim1 + EPS) {
    const absD = Math.abs(d1);
    if (!best || absD < best.absDelta - EPS || (Math.abs(absD - best.absDelta) <= EPS && gap < best.gap)) {
     best = {key: k1, delta: d1, absDelta: absD, gap, side: 'after', cand};
    }
   }

   const endTarget = cStart - gap - dSize;
   const d2 = endTarget - dStart;
   const k2 = `dock:${axis}:before:${cand.id}:${gap}`;
   const lim2 = prevKey === k2 ? dockThreshold * HYSTERESIS_FACTOR : dockThreshold;
   if (Math.abs(d2) <= lim2 + EPS) {
    const absD = Math.abs(d2);
    if (!best || absD < best.absDelta - EPS || (Math.abs(absD - best.absDelta) <= EPS && gap < best.gap)) {
     best = {key: k2, delta: d2, absDelta: absD, gap, side: 'before', cand};
    }
   }
  }
 }
 return best;
}

function collectDockGuidesForAxis(snappedBox, items, axis, dockGap) {
 const isX = axis === 'x';
 const dStart = isX ? snappedBox.left : snappedBox.top;
 const dEnd = isX ? snappedBox.right : snappedBox.bottom;
 const dPerpStart = isX ? snappedBox.top : snappedBox.left;
 const dPerpEnd = isX ? snappedBox.bottom : snappedBox.right;
 const gaps = dockGap > 0 ? [0, dockGap] : [0];
 const guides = [];

 for (const cand of items) {
  if (cand.kind === 'stage') continue;
  const cPerpStart = isX ? cand.top : cand.left;
  const cPerpEnd = isX ? cand.bottom : cand.right;
  const lo = Math.max(dPerpStart, cPerpStart);
  const hi = Math.min(dPerpEnd, cPerpEnd);
  if (hi - lo <= 0) continue;

  const cStart = isX ? cand.left : cand.top;
  const cEnd = isX ? cand.right : cand.bottom;
  for (const gap of gaps) {
   if (Math.abs(dStart - (cEnd + gap)) <= LINE_EPS) {
    const pos = gap === 0 ? cEnd : cEnd + gap / 2;
    guides.push({
     axis,
     gap,
     seam: isX ? {x1: num(pos), y1: num(lo), x2: num(pos), y2: num(hi)} : {x1: num(lo), y1: num(pos), x2: num(hi), y2: num(pos)}
    });
   } else if (Math.abs(dEnd + gap - cStart) <= LINE_EPS) {
    const pos = gap === 0 ? cStart : dEnd + gap / 2;
    guides.push({
     axis,
     gap,
     seam: isX ? {x1: num(pos), y1: num(lo), x2: num(pos), y2: num(hi)} : {x1: num(lo), y1: num(pos), x2: num(hi), y2: num(pos)}
    });
   }
  }
 }
 return guides;
}

/**
 * Beräknar smarta hjälplinjer, jämna avstånd och valfri kant-till-kant-dockning vid förflyttning av ett canvas-objekt.
 * Returnerar snäppad position, delta och geometridata för SVG-rendering.
 * @param {{ id?: string, x: number, y: number, w: number, h: number }} dragRect
 * @param {Array<{ id: string, x: number, y: number, w: number, h: number, kind?: 'item'|'section'|'stage' }>} [candidates]
 * @param {{
 *  zoom?: number,
 *  velocityPxPerSec?: number,
 *  maxSnapVelocity?: number,
 *  screenThresholdPx?: number,
 *  altBypass?: boolean,
 *  prevSnap?: { xKey?: string | null, yKey?: string | null } | null,
 *  stageRect?: { id?: string, x?: number, y?: number, w?: number, h?: number } | null,
 *  checkEqualSpacing?: boolean,
 *  enableDock?: boolean,
 *  dockGap?: number,
 *  dockThresholdPx?: number,
 *  checkDocking?: boolean
 * }} [opts]
 */
export function computeSmartGuides(dragRect, candidates = [], opts = {}) {
 const dragBox = normalizeBox(dragRect, 'drag');
 if (!dragBox) {
  return {
   snappedX: 0,
   snappedY: 0,
   dx: 0,
   dy: 0,
   vGuide: null,
   hGuide: null,
   spacingGuides: [],
   dockGuides: [],
   nextSnap: {xKey: null, yKey: null}
  };
 }

 const rawX = dragBox.x;
 const rawY = dragBox.y;
 const altBypass = Boolean(opts.altBypass);
 const maxSnapVelocity = Number.isFinite(Number(opts.maxSnapVelocity)) ? Number(opts.maxSnapVelocity) : DEFAULT_MAX_SNAP_VELOCITY;
 const velocity = Number.isFinite(Number(opts.velocityPxPerSec)) ? Math.max(0, Number(opts.velocityPxPerSec)) : 0;

 if (altBypass || velocity > maxSnapVelocity) {
  return {
   snappedX: rawX,
   snappedY: rawY,
   dx: 0,
   dy: 0,
   vGuide: null,
   hGuide: null,
   spacingGuides: [],
   dockGuides: [],
   nextSnap: {xKey: null, yKey: null}
  };
 }

 const rawZoom = Number.isFinite(Number(opts.zoom)) ? Number(opts.zoom) : 1;
 const safeZoom = Math.max(0.15, rawZoom);
 const screenThresholdPx = Number.isFinite(Number(opts.screenThresholdPx)) ? Number(opts.screenThresholdPx) : DEFAULT_SCREEN_THRESHOLD;
 const worldThreshold = screenThresholdPx / safeZoom;
 const enableDock = Boolean(opts.enableDock);
 const dockGap = Number.isFinite(Number(opts.dockGap)) ? Math.max(0, Number(opts.dockGap)) : 12;
 const dockThreshold = (Number.isFinite(Number(opts.dockThresholdPx)) ? Number(opts.dockThresholdPx) : 10) / safeZoom;

 const prevXKey = opts.prevSnap?.xKey ?? null;
 const prevYKey = opts.prevSnap?.yKey ?? null;
 const checkEqualSpacing = opts.checkEqualSpacing !== false;

 const normalizedItems = [];
 if (Array.isArray(candidates)) {
  for (let i = 0; i < candidates.length; i += 1) {
   const box = normalizeBox(candidates[i], 'item');
   if (!box) continue;
   if (!box.id) box.id = `cand-${i}`;
   if (dragBox.id && box.id === dragBox.id) continue;
   normalizedItems.push(box);
  }
 }

 const targets = [...normalizedItems];
 if (opts.stageRect) {
  const stageBox = normalizeBox({x: 0, y: 0, ...opts.stageRect, id: opts.stageRect.id || '__stage__', kind: 'stage'}, 'stage');
  if (stageBox) targets.push(stageBox);
 }

 const xMatch = pickBestAlignment(dragBox, targets, 'x', worldThreshold, prevXKey);
 const yMatch = pickBestAlignment(dragBox, targets, 'y', worldThreshold, prevYKey);

 let dx = xMatch ? xMatch.delta : 0;
 let dy = yMatch ? yMatch.delta : 0;
 let nextXKey = xMatch ? xMatch.key : null;
 let nextYKey = yMatch ? yMatch.key : null;

 if (enableDock) {
  const xDock = findDockMatch(dragBox, normalizedItems, 'x', dockThreshold, dockGap, prevXKey);
  if (xDock && (!xMatch || xDock.absDelta + EPS < xMatch.absDelta)) {
   dx = xDock.delta;
   nextXKey = xDock.key;
  }
  const yDock = findDockMatch(dragBox, normalizedItems, 'y', dockThreshold, dockGap, prevYKey);
  if (yDock && (!yMatch || yDock.absDelta + EPS < yMatch.absDelta)) {
   dy = yDock.delta;
   nextYKey = yDock.key;
  }
 }

 // Om kant/mittlinje inte snäppte på axeln, kontrollera om jämnt avstånd kan snäppa.
 if (checkEqualSpacing) {
  if (!nextXKey) {
   const spX = findEqualSpacingCandidate(dragBox, normalizedItems, 'x', worldThreshold, prevXKey);
   if (spX) {
    dx = spX.delta;
    nextXKey = spX.key;
   }
  }
  if (!nextYKey) {
   const spY = findEqualSpacingCandidate(dragBox, normalizedItems, 'y', worldThreshold, prevYKey);
   if (spY) {
    dy = spY.delta;
    nextYKey = spY.key;
   }
  }
 }

 const snappedX = rawX + dx;
 const snappedY = rawY + dy;
 const snappedBox = normalizeBox({...dragBox, x: snappedX, y: snappedY});

 const vGuide = buildAxisGuide(snappedBox, targets, nextXKey === xMatch?.key ? xMatch : null, 'x');
 const hGuide = buildAxisGuide(snappedBox, targets, nextYKey === yMatch?.key ? yMatch : null, 'y');

 const spacingGuides = [];
 if (checkEqualSpacing) {
  const xSpacing = collectSpacingGuideForAxis(snappedBox, normalizedItems, 'x');
  if (xSpacing) spacingGuides.push(xSpacing);
  const ySpacing = collectSpacingGuideForAxis(snappedBox, normalizedItems, 'y');
  if (ySpacing) spacingGuides.push(ySpacing);
 }

 const dockGuides = enableDock
  ? [...collectDockGuidesForAxis(snappedBox, normalizedItems, 'x', dockGap), ...collectDockGuidesForAxis(snappedBox, normalizedItems, 'y', dockGap)]
  : [];

 return {
  snappedX,
  snappedY,
  dx,
  dy,
  vGuide,
  hGuide,
  spacingGuides,
  dockGuides,
  nextSnap: {xKey: nextXKey, yKey: nextYKey}
 };
}

/**
 * Renderar ren, XSS-säker SVG-markup för aktiva hjälplinjer, ankar-kryss och avståndsbrickor.
 * @param {{
 *  vGuide?: { x: number, y1: number, y2: number, kind?: string, anchors?: Array<{ x: number, y: number }> } | null,
 *  hGuide?: { y: number, x1: number, x2: number, kind?: string, anchors?: Array<{ x: number, y: number }> } | null,
 *  spacingGuides?: Array<{ axis: 'x'|'y', gap: number, segments: Array<{ x1: number, y1: number, x2: number, y2: number }> }>,
 *  dockGuides?: Array<{ axis: 'x'|'y', x?: number, y?: number, gap: number, targetId?: string, seam?: { x1: number, y1: number, x2: number, y2: number } }>
 * } | null} result
 * @param {{ width?: number, height?: number, viewBox?: string | null, color?: string, zoom?: number }} [opts]
 * @returns {string}
 */
export function renderSmartGuidesSvg(result, {width, height, viewBox = null, color = '#38bdf8', zoom = 1} = {}) {
 if (!result) return '';
 const hasV = Boolean(result.vGuide);
 const hasH = Boolean(result.hGuide);
 const spacings = Array.isArray(result.spacingGuides) ? result.spacingGuides : [];
 const docks = Array.isArray(result.dockGuides) ? result.dockGuides : [];
 if (!hasV && !hasH && spacings.length === 0 && docks.length === 0) return '';

 const safeColor = esc(typeof color === 'string' && color.trim() ? color.trim() : '#38bdf8');
 const invZoom = 1 / Math.max(0.2, Number(zoom) || 1);
 const arm = num(3 * invZoom);
 const capLen = num(3 * invZoom);
 const badgeRx = num(4 * invZoom);
 const fontSize = num(10 * invZoom);
 const parts = [];

 if (hasV) {
  const v = result.vGuide;
  const dash = v.kind === 'stage' ? ' stroke-dasharray="4 3"' : '';
  parts.push(
   `<line class="sg-line sg-line-v" x1="${num(v.x)}" y1="${num(v.y1)}" x2="${num(v.x)}" y2="${num(v.y2)}" stroke="${safeColor}" stroke-width="1" vector-effect="non-scaling-stroke"${dash}/>`
  );
 }

 if (hasH) {
  const h = result.hGuide;
  const dash = h.kind === 'stage' ? ' stroke-dasharray="4 3"' : '';
  parts.push(
   `<line class="sg-line sg-line-h" x1="${num(h.x1)}" y1="${num(h.y)}" x2="${num(h.x2)}" y2="${num(h.y)}" stroke="${safeColor}" stroke-width="1" vector-effect="non-scaling-stroke"${dash}/>`
  );
 }

 const allAnchors = dedupeAnchors([
  ...(Array.isArray(result.vGuide?.anchors) ? result.vGuide.anchors : []),
  ...(Array.isArray(result.hGuide?.anchors) ? result.hGuide.anchors : [])
 ]);

 for (const pt of allAnchors) {
  const ax = num(pt.x);
  const ay = num(pt.y);
  parts.push(
   `<path class="sg-anchor" d="M${num(ax - arm)} ${num(ay - arm)} L${num(ax + arm)} ${num(ay + arm)} M${num(ax + arm)} ${num(ay - arm)} L${num(ax - arm)} ${num(ay + arm)}" stroke="${safeColor}" stroke-width="1.2" vector-effect="non-scaling-stroke"/>`
  );
 }

 for (const sg of spacings) {
  const gapText = String(num(sg.gap));
  const badgeW = num(Math.max(22, gapText.length * 7 + 10) * invZoom);
  const badgeH = num(16 * invZoom);
  const segs = Array.isArray(sg.segments) ? sg.segments : [];
  for (const seg of segs) {
   const x1 = num(seg.x1);
   const y1 = num(seg.y1);
   const x2 = num(seg.x2);
   const y2 = num(seg.y2);
   const mx = num((x1 + x2) / 2);
   const my = num((y1 + y2) / 2);

   parts.push(
    `<line class="sg-spacing-line" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${safeColor}" stroke-width="1" vector-effect="non-scaling-stroke"/>`
   );
   if (sg.axis === 'x') {
    parts.push(
     `<path class="sg-spacing-cap" d="M${x1} ${num(y1 - capLen)} L${x1} ${num(y1 + capLen)} M${x2} ${num(y2 - capLen)} L${x2} ${num(y2 + capLen)}" stroke="${safeColor}" stroke-width="1" vector-effect="non-scaling-stroke"/>`
    );
   } else {
    parts.push(
     `<path class="sg-spacing-cap" d="M${num(x1 - capLen)} ${y1} L${num(x1 + capLen)} ${y1} M${num(x2 - capLen)} ${y2} L${num(x2 + capLen)} ${y2}" stroke="${safeColor}" stroke-width="1" vector-effect="non-scaling-stroke"/>`
    );
   }
   parts.push(
    `<g class="sg-badge"><rect x="${num(mx - badgeW / 2)}" y="${num(my - badgeH / 2)}" width="${badgeW}" height="${badgeH}" rx="${badgeRx}" fill="${safeColor}"/><text x="${mx}" y="${my}" fill="#0f172a" font-family="system-ui,sans-serif" font-size="${fontSize}" font-weight="600" text-anchor="middle" dominant-baseline="central">${esc(gapText)}</text></g>`
   );
  }
 }

 for (const dg of docks) {
  const s = dg?.seam;
  if (!s) continue;
  parts.push(
   `<line class="sg-dock-seam" x1="${num(s.x1)}" y1="${num(s.y1)}" x2="${num(s.x2)}" y2="${num(s.y2)}" stroke="#10b981" stroke-width="2" stroke-dasharray="4 3" vector-effect="non-scaling-stroke"/>`
  );
 }

 const attrs = ['class="sg-overlay"', 'xmlns="http://www.w3.org/2000/svg"', 'aria-hidden="true"', 'style="pointer-events:none"'];
 if (Number.isFinite(Number(width)) && Number(width) > 0) attrs.push(`width="${num(width)}"`);
 if (Number.isFinite(Number(height)) && Number(height) > 0) attrs.push(`height="${num(height)}"`);
 if (typeof viewBox === 'string' && viewBox.trim()) attrs.push(`viewBox="${esc(viewBox.trim())}"`);

 return `<svg ${attrs.join(' ')}>${parts.join('')}</svg>`;
}
