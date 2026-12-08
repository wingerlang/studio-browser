// Kanoniska, tidlösa arkitektoniska 24x24 SVG-ikoner & färgkodade brickor för alla Concept-program (T-1883).
// Ren webbläsarkompatibel ESM (< 300 rader, 0 .innerHTML =, 0 any, 0 node:*).

const SVG_NS = 'http://www.w3.org/2000/svg';

const ALIASES = Object.freeze({
 live_board: 'whiteboard',
 board: 'whiteboard',
 live_pulse: 'pulse',
 mind: 'mindmap',
 src: 'source',
 msg: 'messages',
 mail: 'messages',
 inbox: 'messages',
 space: 'studio'
});

/**
 * @typedef {{ tag: string, attrs: Record<string, string | undefined> }} ConceptAppIconShape
 * @typedef {{
 *  id: string,
 *  name: string,
 *  fullLabel: string,
 *  dark: { fg: string, bg: string, border: string },
 *  light: { fg: string, bg: string, border: string },
 *  shapes: readonly ConceptAppIconShape[]
 * }} ConceptAppIconSpec
 */

/** @type {Readonly<Record<string, ConceptAppIconSpec>>} */
export const CONCEPT_APP_ICON_SPECS = Object.freeze({
 ark: Object.freeze({
  id: 'ark',
  name: 'Ark',
  fullLabel: 'Concept | Ark',
  dark: Object.freeze({fg: '#5eead4', bg: 'rgba(94, 234, 212, 0.13)', border: 'rgba(94, 234, 212, 0.34)'}),
  light: Object.freeze({fg: '#047857', bg: 'rgba(4, 120, 87, 0.10)', border: 'rgba(4, 120, 87, 0.28)'}),
  shapes: Object.freeze([
   {tag: 'rect', attrs: {x: '3', y: '3', width: '18', height: '18', rx: '2'}},
   {tag: 'path', attrs: {d: 'M3 9H21', 'stroke-opacity': '0.34'}},
   {tag: 'path', attrs: {d: 'M3 15H21', 'stroke-opacity': '0.34'}},
   {tag: 'path', attrs: {d: 'M9 9V21', 'stroke-opacity': '0.34'}},
   {tag: 'path', attrs: {d: 'M15 9V21', 'stroke-opacity': '0.34'}},
   {tag: 'path', attrs: {d: 'M8.2 18.2L12 6.8L15.8 18.2', 'stroke-width': '2.1'}},
   {tag: 'path', attrs: {d: 'M9.6 15H14.4', 'stroke-width': '2.1'}}
  ])
 }),
 notes: Object.freeze({
  id: 'notes',
  name: 'Notes',
  fullLabel: 'Concept | Notes',
  dark: Object.freeze({fg: '#f0c36d', bg: 'rgba(240, 195, 109, 0.13)', border: 'rgba(240, 195, 109, 0.34)'}),
  light: Object.freeze({fg: '#b45309', bg: 'rgba(180, 83, 9, 0.10)', border: 'rgba(180, 83, 9, 0.28)'}),
  shapes: Object.freeze([
   {tag: 'path', attrs: {d: 'M6 3H14.5L19 7.5V19A2 2 0 0 1 17 21H6A2 2 0 0 1 4 19V5A2 2 0 0 1 6 3Z'}},
   {tag: 'path', attrs: {d: 'M14 3V8H19'}},
   {tag: 'path', attrs: {d: 'M8 12.5H15.5'}},
   {tag: 'path', attrs: {d: 'M8 16.5H13', 'stroke-opacity': '0.7'}}
  ])
 }),
 deck: Object.freeze({
  id: 'deck',
  name: 'Deck',
  fullLabel: 'Concept | Deck',
  dark: Object.freeze({fg: '#c4b5fd', bg: 'rgba(196, 181, 253, 0.13)', border: 'rgba(196, 181, 253, 0.34)'}),
  light: Object.freeze({fg: '#6d28d9', bg: 'rgba(109, 40, 217, 0.10)', border: 'rgba(109, 40, 217, 0.28)'}),
  shapes: Object.freeze([
   {tag: 'rect', attrs: {x: '2.5', y: '4', width: '19', height: '13', rx: '2'}},
   {tag: 'path', attrs: {d: 'M7 9.5H12.5'}},
   {tag: 'path', attrs: {d: 'M7 12.8H10.5', 'stroke-opacity': '0.55'}},
   {tag: 'path', attrs: {d: 'M15 9V13.5'}},
   {tag: 'path', attrs: {d: 'M17.5 10.5V13.5', 'stroke-opacity': '0.65'}},
   {tag: 'path', attrs: {d: 'M8.5 20.5H15.5'}},
   {tag: 'path', attrs: {d: 'M12 17V20.5'}}
  ])
 }),
 whiteboard: Object.freeze({
  id: 'whiteboard',
  name: 'Board',
  fullLabel: 'Concept | Board',
  dark: Object.freeze({fg: '#7ab8ff', bg: 'rgba(122, 184, 255, 0.13)', border: 'rgba(122, 184, 255, 0.34)'}),
  light: Object.freeze({fg: '#0369a1', bg: 'rgba(3, 105, 161, 0.10)', border: 'rgba(3, 105, 161, 0.28)'}),
  shapes: Object.freeze([
   {tag: 'rect', attrs: {x: '3', y: '4', width: '18', height: '16', rx: '2'}},
   {tag: 'rect', attrs: {x: '6.5', y: '7.5', width: '5', height: '5', rx: '0.8'}},
   {tag: 'rect', attrs: {x: '13', y: '10.5', width: '5', height: '5', rx: '0.8'}},
   {tag: 'path', attrs: {d: 'M12.5 8.5H17', 'stroke-opacity': '0.55'}}
  ])
 }),
 pulse: Object.freeze({
  id: 'pulse',
  name: 'Pulse',
  fullLabel: 'Concept | Pulse',
  dark: Object.freeze({fg: '#fda4af', bg: 'rgba(253, 164, 175, 0.13)', border: 'rgba(253, 164, 175, 0.34)'}),
  light: Object.freeze({fg: '#be123c', bg: 'rgba(190, 18, 60, 0.10)', border: 'rgba(190, 18, 60, 0.28)'}),
  shapes: Object.freeze([{tag: 'path', attrs: {d: 'M2.5 12H6.5L9.5 5L14.5 19L17.5 12H21.5', 'stroke-width': '1.95'}}])
 }),
 mindmap: Object.freeze({
  id: 'mindmap',
  name: 'Mind',
  fullLabel: 'Concept | Mind',
  dark: Object.freeze({fg: '#a5b4fc', bg: 'rgba(165, 180, 252, 0.13)', border: 'rgba(165, 180, 252, 0.34)'}),
  light: Object.freeze({fg: '#4338ca', bg: 'rgba(67, 56, 202, 0.10)', border: 'rgba(67, 56, 202, 0.28)'}),
  shapes: Object.freeze([
   {tag: 'circle', attrs: {cx: '12', cy: '12', r: '2.75'}},
   {tag: 'circle', attrs: {cx: '5', cy: '6.5', r: '1.75'}},
   {tag: 'circle', attrs: {cx: '19', cy: '6.5', r: '1.75'}},
   {tag: 'circle', attrs: {cx: '18.5', cy: '18', r: '1.75'}},
   {tag: 'path', attrs: {d: 'M9.8 10.2L6.5 7.7'}},
   {tag: 'path', attrs: {d: 'M14.2 10.2L17.5 7.7'}},
   {tag: 'path', attrs: {d: 'M14.1 13.9L17.1 16.7'}}
  ])
 }),
 source: Object.freeze({
  id: 'source',
  name: 'Source',
  fullLabel: 'Concept | Source',
  dark: Object.freeze({fg: '#67e8f9', bg: 'rgba(103, 232, 249, 0.13)', border: 'rgba(103, 232, 249, 0.34)'}),
  light: Object.freeze({fg: '#0e7490', bg: 'rgba(14, 116, 144, 0.10)', border: 'rgba(14, 116, 144, 0.28)'}),
  shapes: Object.freeze([
   {tag: 'ellipse', attrs: {cx: '12', cy: '6.5', rx: '7.5', ry: '3'}},
   {tag: 'path', attrs: {d: 'M4.5 6.5V12C4.5 13.66 7.86 15 12 15C16.14 15 19.5 13.66 19.5 12V6.5'}},
   {tag: 'path', attrs: {d: 'M4.5 12V17.5C4.5 19.16 7.86 20.5 12 20.5C16.14 20.5 19.5 19.16 19.5 17.5V12'}}
  ])
 }),
 studio: Object.freeze({
  id: 'studio',
  name: 'Space',
  fullLabel: 'Concept | Space',
  dark: Object.freeze({fg: '#d8b4fe', bg: 'rgba(216, 180, 254, 0.13)', border: 'rgba(216, 180, 254, 0.34)'}),
  light: Object.freeze({fg: '#86198f', bg: 'rgba(134, 25, 143, 0.10)', border: 'rgba(134, 25, 143, 0.28)'}),
  shapes: Object.freeze([
   {tag: 'rect', attrs: {x: '3', y: '4', width: '18', height: '16', rx: '2'}},
   {tag: 'path', attrs: {d: 'M11 4V20'}},
   {tag: 'path', attrs: {d: 'M11 12H21'}}
  ])
 }),
 messages: Object.freeze({
  id: 'messages',
  name: 'Messages',
  fullLabel: 'Concept | Messages',
  dark: Object.freeze({fg: '#93c5fd', bg: 'rgba(147, 197, 253, 0.13)', border: 'rgba(147, 197, 253, 0.34)'}),
  light: Object.freeze({fg: '#1d4ed8', bg: 'rgba(29, 78, 216, 0.10)', border: 'rgba(29, 78, 216, 0.28)'}),
  shapes: Object.freeze([
   {tag: 'rect', attrs: {x: '3', y: '5', width: '18', height: '14', rx: '2'}},
   {tag: 'path', attrs: {d: 'M3.5 6.5L12 13L20.5 6.5'}}
  ])
 })
});

/** @param {string | null | undefined} rawTool @returns {ConceptAppIconSpec} */
export function getConceptAppIconSpec(rawTool) {
 const raw = String(rawTool || '')
  .trim()
  .toLowerCase();
 const key = ALIASES[raw] || raw;
 return CONCEPT_APP_ICON_SPECS[key] || CONCEPT_APP_ICON_SPECS.whiteboard;
}

/**
 * Bygger en ren 24x24 `<svg>`-ikon för angivet Concept-verktyg (0 `.innerHTML =`, MiniDOM-säker).
 * @param {Document} doc
 * @param {string | null | undefined} rawTool
 * @param {{ size?: number, className?: string }} [opts]
 */
export function createConceptToolIconSvg(doc, rawTool, opts = {}) {
 const spec = getConceptAppIconSpec(rawTool);
 const size = Number(opts.size) > 0 ? Number(opts.size) : 14;
 const makeSvg = tag => (typeof doc.createElementNS === 'function' ? doc.createElementNS(SVG_NS, tag) : doc.createElement(tag));
 const svg = makeSvg('svg');
 svg.setAttribute('viewBox', '0 0 24 24');
 svg.setAttribute('width', String(size));
 svg.setAttribute('height', String(size));
 svg.setAttribute('fill', 'none');
 svg.setAttribute('stroke', 'currentColor');
 svg.setAttribute('stroke-width', '1.85');
 svg.setAttribute('stroke-linecap', 'round');
 svg.setAttribute('stroke-linejoin', 'round');
 svg.setAttribute('aria-hidden', 'true');
 if (opts.className) svg.setAttribute('class', String(opts.className));
 for (const shape of spec.shapes) {
  const node = makeSvg(shape.tag);
  for (const [k, v] of Object.entries(shape.attrs)) {
   if (v !== undefined) node.setAttribute(k, v);
  }
  svg.append(node);
 }
 return svg;
}

/**
 * Bygger en färgkodad, tidlös arkitektonisk program-bricka (`22x22` ikon som standard) utan överflödig text.
 * @param {Document} doc
 * @param {string | null | undefined} rawTool
 * @param {{ size?: number, iconSize?: number, themeMode?: 'dark' | 'light', showLabel?: boolean, className?: string, dataCol?: string | null, title?: string }} [opts]
 */
export function createConceptToolBadge(doc, rawTool, opts = {}) {
 const spec = getConceptAppIconSpec(rawTool);
 const palette = opts.themeMode === 'light' ? spec.light : spec.dark;
 const boxSize = Number(opts.size) > 0 ? Number(opts.size) : 22;
 const iconSize = Number(opts.iconSize) > 0 ? Number(opts.iconSize) : Math.max(12, Math.round(boxSize * 0.64));
 const showLabel = Boolean(opts.showLabel);
 const tile = doc.createElement('span');
 if (opts.className) tile.className = String(opts.className);
 tile.setAttribute('data-tool', spec.id);
 tile.setAttribute('title', opts.title || spec.fullLabel);
 tile.setAttribute('aria-label', spec.name);
 if (opts.dataCol) tile.setAttribute('data-cdl-col', opts.dataCol);
 const baseCss = `display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;border-radius:2px;box-sizing:border-box;color:${palette.fg};background:${palette.bg};border:1px solid ${palette.border};`;
 if (showLabel) {
  tile.style.cssText = `${baseCss}gap:5px;padding:2px 7px;font-size:11px;font-weight:600;line-height:1.2;`;
  tile.append(createConceptToolIconSvg(doc, spec.id, {size: iconSize}), doc.createTextNode(spec.name));
 } else {
  tile.style.cssText = `${baseCss}width:${boxSize}px;height:${boxSize}px;padding:0;`;
  tile.append(createConceptToolIconSvg(doc, spec.id, {size: iconSize}));
 }
 return tile;
}
