// Gemensamt 2060-ikonsystem för Concept-sviten (`T-1932`):
// Skarpa monokroma SVG-ikoner (`currentColor`) med noll innerHTML-tilldelning och noll beroenden.
// Migreringstabell för kommande verktyg utöver Ark:
// - Notes (18+): ✦ -> sparkles, 🔒 -> lock, 💬 -> megaphone/comment, 📌 -> star, ⚡ -> bolt, 📊 -> barChart, 👤 -> user, 🕒 -> clock
// - Source (11+): ⇄ -> shuffle, ⚡ -> bolt, 📊 -> barChart, ⚠ -> alert, ✓ -> check, ✕ -> x, 🔒 -> lock
// - Pulse (4+): 📊 -> barChart, 👥 -> users, 🔒 -> lock, ⚡ -> bolt
// - Deck (3+): 🎨 -> palette, ✨ -> sparkles, 📈 -> lineChart, 👁 -> eye
// - Mindmap (3+): 🌿 -> branch, ✦ -> sparkles, 🔒 -> lock, 🎯 -> target

import {escHtml} from './tokens.mjs';

const SVG_NS = 'http://www.w3.org/2000/svg';

/** @type {Readonly<Record<string, ReadonlyArray<{ tag: 'path' | 'rect' | 'circle' | 'line' | 'polyline' | 'polygon', attrs: Record<string, string | number> }>>>} */
const ICON_SHAPES = Object.freeze({
 palette: [
  {
   tag: 'path',
   attrs: {d: 'M8 2a6 6 0 1 0 0 12 1.4 1.4 0 0 0 1.4-1.4c0-.4-.2-.7-.4-1-.3-.3-.4-.6-.4-1A1.4 1.4 0 0 1 10 9.2h1.6A2.4 2.4 0 0 0 14 6.8 5 5 0 0 0 8 2Z'}
  },
  {tag: 'circle', attrs: {cx: 5.5, cy: 6.5, r: 0.7}},
  {tag: 'circle', attrs: {cx: 8, cy: 4.8, r: 0.7}},
  {tag: 'circle', attrs: {cx: 10.6, cy: 6.2, r: 0.7}}
 ],
 barChart: [
  {tag: 'line', attrs: {x1: 3, y1: 13.5, x2: 13, y2: 13.5}},
  {tag: 'rect', attrs: {x: 3.5, y: 8.5, width: 2, height: 5, rx: 0.5}},
  {tag: 'rect', attrs: {x: 7, y: 5, width: 2, height: 8.5, rx: 0.5}},
  {tag: 'rect', attrs: {x: 10.5, y: 2.8, width: 2, height: 10.7, rx: 0.5}}
 ],
 lineChart: [
  {tag: 'polyline', attrs: {points: '2.5 13 2.5 3'}},
  {tag: 'polyline', attrs: {points: '2.5 13 13.5 13'}},
  {tag: 'polyline', attrs: {points: '4.5 10 7.5 6.8 10 8.5 13 4.2'}}
 ],
 star: [{tag: 'polygon', attrs: {points: '8 2.2 9.8 5.8 13.8 6.4 10.9 9.2 11.6 13.2 8 11.3 4.4 13.2 5.1 9.2 2.2 6.4 6.2 5.8'}}],
 lock: [
  {tag: 'rect', attrs: {x: 3.2, y: 7, width: 9.6, height: 6.5, rx: 1.4}},
  {tag: 'path', attrs: {d: 'M5.2 7V5a2.8 2.8 0 0 1 5.6 0v2'}}
 ],
 unlock: [
  {tag: 'rect', attrs: {x: 3.2, y: 7, width: 9.6, height: 6.5, rx: 1.4}},
  {tag: 'path', attrs: {d: 'M5.2 7V5a2.8 2.8 0 0 1 5.4-1'}}
 ],
 eye: [
  {tag: 'path', attrs: {d: 'M1.8 8s2.4-4.2 6.2-4.2S14.2 8 14.2 8s-2.4 4.2-6.2 4.2S1.8 8 1.8 8Z'}},
  {tag: 'circle', attrs: {cx: 8, cy: 8, r: 1.7}}
 ],
 eyeOff: [
  {tag: 'path', attrs: {d: 'M2.2 2.2 13.8 13.8'}},
  {tag: 'path', attrs: {d: 'M6.5 4.1A6.8 6.8 0 0 1 8 3.9c3.8 0 6.2 4.1 6.2 4.1a10 10 0 0 1-2.1 2.5'}},
  {tag: 'path', attrs: {d: 'M9.7 11.9a6.6 6.6 0 0 1-1.7.2c-3.8 0-6.2-4.1-6.2-4.1a10 10 0 0 1 2.2-2.6'}}
 ],
 grid: [
  {tag: 'rect', attrs: {x: 2.5, y: 2.5, width: 11, height: 11, rx: 1.5}},
  {tag: 'line', attrs: {x1: 2.5, y1: 6.8, x2: 13.5, y2: 6.8}},
  {tag: 'line', attrs: {x1: 7.2, y1: 2.5, x2: 7.2, y2: 13.5}}
 ],
 circuit: [
  {tag: 'rect', attrs: {x: 2.2, y: 3, width: 3.6, height: 3.6, rx: 0.8}},
  {tag: 'rect', attrs: {x: 10.2, y: 9.4, width: 3.6, height: 3.6, rx: 0.8}},
  {tag: 'path', attrs: {d: 'M5.8 4.8h2.4v6.4h2'}}
 ],
 sparkles: [
  {tag: 'path', attrs: {d: 'M8.5 2 9.7 5.3 13 6.5 9.7 7.7 8.5 11 7.3 7.7 4 6.5 7.3 5.3Z'}},
  {tag: 'path', attrs: {d: 'M3.5 10.5 4.1 12 5.5 12.5 4.1 13 3.5 14.5 2.9 13 1.5 12.5 2.9 12Z'}}
 ],
 user: [
  {tag: 'circle', attrs: {cx: 8, cy: 5.2, r: 2.5}},
  {tag: 'path', attrs: {d: 'M3.2 13.5a4.8 4.8 0 0 1 9.6 0'}}
 ],
 users: [
  {tag: 'circle', attrs: {cx: 6, cy: 5.5, r: 2.1}},
  {tag: 'path', attrs: {d: 'M2.2 13.2a3.8 3.8 0 0 1 7.6 0'}},
  {tag: 'circle', attrs: {cx: 11.2, cy: 6.2, r: 1.6}},
  {tag: 'path', attrs: {d: 'M10.8 13.2h3a2.8 2.8 0 0 0-2-2.7'}}
 ],
 folder: [{tag: 'path', attrs: {d: 'M2.2 4.2a1.2 1.2 0 0 1 1.2-1.2H6l1.3 1.6h5.3a1.2 1.2 0 0 1 1.2 1.2v6a1.2 1.2 0 0 1-1.2 1.2H3.4a1.2 1.2 0 0 1-1.2-1.2Z'}}],
 fileText: [
  {tag: 'path', attrs: {d: 'M4 2.2h5.2L12.5 5.5v8.3H4Z'}},
  {tag: 'polyline', attrs: {points: '9 2.2 9 5.5 12.5 5.5'}},
  {tag: 'line', attrs: {x1: 6, y1: 8.4, x2: 10.2, y2: 8.4}},
  {tag: 'line', attrs: {x1: 6, y1: 10.9, x2: 9.2, y2: 10.9}}
 ],
 target: [
  {tag: 'circle', attrs: {cx: 8, cy: 8, r: 5.5}},
  {tag: 'circle', attrs: {cx: 8, cy: 8, r: 2.8}},
  {tag: 'circle', attrs: {cx: 8, cy: 8, r: 0.7}}
 ],
 sliders: [
  {tag: 'line', attrs: {x1: 2.5, y1: 4.8, x2: 13.5, y2: 4.8}},
  {tag: 'line', attrs: {x1: 2.5, y1: 11.2, x2: 13.5, y2: 11.2}},
  {tag: 'circle', attrs: {cx: 6, cy: 4.8, r: 1.4}},
  {tag: 'circle', attrs: {cx: 10.5, cy: 11.2, r: 1.4}}
 ],
 branch: [
  {tag: 'circle', attrs: {cx: 4.5, cy: 3.8, r: 1.4}},
  {tag: 'circle', attrs: {cx: 4.5, cy: 12.2, r: 1.4}},
  {tag: 'circle', attrs: {cx: 11.8, cy: 5.5, r: 1.4}},
  {tag: 'path', attrs: {d: 'M4.5 5.2v5.6M11.8 6.9a4.5 4.5 0 0 1-7.3 3.2'}}
 ],
 dice: [
  {tag: 'rect', attrs: {x: 2.6, y: 2.6, width: 10.8, height: 10.8, rx: 2}},
  {tag: 'circle', attrs: {cx: 5.6, cy: 5.6, r: 0.7}},
  {tag: 'circle', attrs: {cx: 10.4, cy: 5.6, r: 0.7}},
  {tag: 'circle', attrs: {cx: 8, cy: 8, r: 0.7}},
  {tag: 'circle', attrs: {cx: 5.6, cy: 10.4, r: 0.7}},
  {tag: 'circle', attrs: {cx: 10.4, cy: 10.4, r: 0.7}}
 ],
 clock: [
  {tag: 'circle', attrs: {cx: 8, cy: 8, r: 5.6}},
  {tag: 'polyline', attrs: {points: '8 4.8 8 8.2 10.5 9.6'}}
 ],
 tag: [
  {tag: 'path', attrs: {d: 'M2.5 8.2V3.2h5l6 6a1.1 1.1 0 0 1 0 1.6l-3.4 3.4a1.1 1.1 0 0 1-1.6 0Z'}},
  {tag: 'circle', attrs: {cx: 5.2, cy: 5.8, r: 0.7}}
 ],
 snowflake: [
  {tag: 'line', attrs: {x1: 8, y1: 2, x2: 8, y2: 14}},
  {tag: 'line', attrs: {x1: 2.8, y1: 5, x2: 13.2, y2: 11}},
  {tag: 'line', attrs: {x1: 13.2, y1: 5, x2: 2.8, y2: 11}}
 ],
 shield: [{tag: 'path', attrs: {d: 'M8 2.2 13 4.2v3.6c0 3-2.1 5.2-5 6-2.9-.8-5-3-5-6V4.2Z'}}],
 shuffle: [
  {tag: 'polyline', attrs: {points: '11 2.8 13.5 5.2 11 7.6'}},
  {tag: 'line', attrs: {x1: 2.5, y1: 5.2, x2: 13.5, y2: 5.2}},
  {tag: 'polyline', attrs: {points: '5 13.2 2.5 10.8 5 8.4'}},
  {tag: 'line', attrs: {x1: 13.5, y1: 10.8, x2: 2.5, y2: 10.8}}
 ],
 bolt: [{tag: 'polygon', attrs: {points: '9 2 3.8 8.8 7.6 8.8 6.8 14 12.2 7.2 8.4 7.2'}}],
 alert: [
  {tag: 'path', attrs: {d: 'M8 2.5 13.8 13H2.2Z'}},
  {tag: 'line', attrs: {x1: 8, y1: 6.4, x2: 8, y2: 9.2}},
  {tag: 'circle', attrs: {cx: 8, cy: 11.2, r: 0.5}}
 ],
 check: [{tag: 'polyline', attrs: {points: '3.2 8.4 6.6 11.6 12.8 4.6'}}],
 x: [
  {tag: 'line', attrs: {x1: 3.8, y1: 3.8, x2: 12.2, y2: 12.2}},
  {tag: 'line', attrs: {x1: 12.2, y1: 3.8, x2: 3.8, y2: 12.2}}
 ],
 search: [
  {tag: 'circle', attrs: {cx: 7, cy: 7, r: 4.3}},
  {tag: 'line', attrs: {x1: 10.2, y1: 10.2, x2: 13.5, y2: 13.5}}
 ],
 merge: [
  {tag: 'rect', attrs: {x: 2.5, y: 3, width: 11, height: 10, rx: 1.4}},
  {tag: 'polyline', attrs: {points: '6.2 6.2 4.6 8 6.2 9.8'}},
  {tag: 'polyline', attrs: {points: '9.8 6.2 11.4 8 9.8 9.8'}}
 ],
 unmerge: [
  {tag: 'rect', attrs: {x: 2.5, y: 3, width: 11, height: 10, rx: 1.4}},
  {tag: 'line', attrs: {x1: 8, y1: 3, x2: 8, y2: 13}}
 ],
 table: [
  {tag: 'rect', attrs: {x: 2.5, y: 3, width: 11, height: 10, rx: 1.4}},
  {tag: 'line', attrs: {x1: 2.5, y1: 6.5, x2: 13.5, y2: 6.5}},
  {tag: 'line', attrs: {x1: 6.5, y1: 6.5, x2: 6.5, y2: 13}},
  {tag: 'line', attrs: {x1: 10, y1: 6.5, x2: 10, y2: 13}}
 ],
 plus: [
  {tag: 'line', attrs: {x1: 8, y1: 3.2, x2: 8, y2: 12.8}},
  {tag: 'line', attrs: {x1: 3.2, y1: 8, x2: 12.8, y2: 8}}
 ],
 history: [
  {tag: 'path', attrs: {d: 'M3.2 7.8a4.9 4.9 0 1 1 1.4 3.6'}},
  {tag: 'polyline', attrs: {points: '2.5 5 3.2 8 6 7.2'}},
  {tag: 'polyline', attrs: {points: '8 5.2 8 8.2 10.2 9.4'}}
 ],
 megaphone: [
  {tag: 'path', attrs: {d: 'M3 9.2V6.8h2.6L11.8 4v8L5.6 9.2Z'}},
  {tag: 'path', attrs: {d: 'M5.2 9.2 6.2 12.5'}}
 ],
 layers: [
  {tag: 'polygon', attrs: {points: '8 2.4 13.6 5.4 8 8.4 2.4 5.4'}},
  {tag: 'polyline', attrs: {points: '2.4 8.2 8 11.2 13.6 8.2'}},
  {tag: 'polyline', attrs: {points: '2.4 11 8 14 13.6 11'}}
 ],
 mask: [
  {tag: 'path', attrs: {d: 'M2.5 4.2h11v4.2c0 2.9-2.4 5-5.5 5s-5.5-2.1-5.5-5Z'}},
  {tag: 'line', attrs: {x1: 5.2, y1: 7.4, x2: 6.8, y2: 7.4}},
  {tag: 'line', attrs: {x1: 9.2, y1: 7.4, x2: 10.8, y2: 7.4}}
 ],
 copy: [
  {tag: 'rect', attrs: {x: 5.2, y: 5.2, width: 8, height: 8, rx: 1.2}},
  {tag: 'path', attrs: {d: 'M10.5 3.2H3.6a1 1 0 0 0-1 1v6.9'}}
 ],
 trash: [
  {tag: 'line', attrs: {x1: 2.8, y1: 4.4, x2: 13.2, y2: 4.4}},
  {tag: 'path', attrs: {d: 'M6 4.4V3h4v1.4M4.4 4.4l.6 8.6h6l.6-8.6'}}
 ],
 functionX: [
  {tag: 'path', attrs: {d: 'M5 13c.7-1.6 1.3-5.2 1.8-8.2.3-1.4 1-2.2 2.2-2.2.7 0 1.2.3 1.4.6'}},
  {tag: 'line', attrs: {x1: 3.8, y1: 7.2, x2: 8.6, y2: 7.2}},
  {tag: 'line', attrs: {x1: 9.4, y1: 7.2, x2: 13.2, y2: 12.2}},
  {tag: 'line', attrs: {x1: 13.2, y1: 7.2, x2: 9.4, y2: 12.2}}
 ],
 edit: [
  {tag: 'path', attrs: {d: 'M11.2 2.6 13.4 4.8 5.6 12.6 2.8 13.2 3.4 10.4Z'}},
  {tag: 'line', attrs: {x1: 9.5, y1: 4.3, x2: 11.7, y2: 6.5}}
 ],
 globe: [
  {tag: 'circle', attrs: {cx: 8, cy: 8, r: 5.5}},
  {tag: 'path', attrs: {d: 'M2.6 8h10.8M8 2.5a8.5 8.5 0 0 1 0 11M8 2.5a8.5 8.5 0 0 0 0 11'}}
 ],
 building: [
  {tag: 'rect', attrs: {x: 3.2, y: 2.5, width: 9.6, height: 11, rx: 1}},
  {tag: 'line', attrs: {x1: 6, y1: 5.2, x2: 7, y2: 5.2}},
  {tag: 'line', attrs: {x1: 9, y1: 5.2, x2: 10, y2: 5.2}},
  {tag: 'line', attrs: {x1: 6, y1: 8, x2: 7, y2: 8}},
  {tag: 'line', attrs: {x1: 9, y1: 8, x2: 10, y2: 8}},
  {tag: 'path', attrs: {d: 'M6.8 13.5V11h2.4v2.5'}}
 ],
 ghost: [
  {tag: 'path', attrs: {d: 'M3.5 13.2V7.4a4.5 4.5 0 0 1 9 0v5.8l-1.5-1.1-1.5 1.1-1.5-1.1-1.5 1.1-1.5-1.1Z'}},
  {tag: 'circle', attrs: {cx: 6.4, cy: 7.2, r: 0.7}},
  {tag: 'circle', attrs: {cx: 9.6, cy: 7.2, r: 0.7}}
 ],
 clipboard: [
  {tag: 'rect', attrs: {x: 3.5, y: 3.5, width: 9, height: 10.5, rx: 1.2}},
  {tag: 'rect', attrs: {x: 6, y: 2.2, width: 4, height: 2.2, rx: 0.6}}
 ],
 compass: [
  {tag: 'circle', attrs: {cx: 8, cy: 8, r: 5.5}},
  {tag: 'polygon', attrs: {points: '10.6 5.4 9 9 5.4 10.6 7 7'}}
 ],
 play: [{tag: 'polygon', attrs: {points: '4.5 3.2 12.8 8 4.5 12.8'}}],
 pause: [
  {tag: 'rect', attrs: {x: 4.2, y: 3.2, width: 2.6, height: 9.6, rx: 0.6}},
  {tag: 'rect', attrs: {x: 9.2, y: 3.2, width: 2.6, height: 9.6, rx: 0.6}}
 ],
 skipBack: [
  {tag: 'line', attrs: {x1: 3.5, y1: 3.5, x2: 3.5, y2: 12.5}},
  {tag: 'polygon', attrs: {points: '12.5 3.5 5.8 8 12.5 12.5'}}
 ],
 skipForward: [
  {tag: 'line', attrs: {x1: 12.5, y1: 3.5, x2: 12.5, y2: 12.5}},
  {tag: 'polygon', attrs: {points: '3.5 3.5 10.2 8 3.5 12.5'}}
 ],
 chevronLeft: [{tag: 'polyline', attrs: {points: '10 3.5 5.5 8 10 12.5'}}],
 chevronRight: [{tag: 'polyline', attrs: {points: '6 3.5 10.5 8 6 12.5'}}],
 heart: [{tag: 'path', attrs: {d: 'M8 13.7S2.2 10.1 2.2 5.9a3.1 3.1 0 0 1 5.8-1.5 3.1 3.1 0 0 1 5.8 1.5c0 4.2-5.8 7.8-5.8 7.8Z'}}],
 messageCircle: [{tag: 'path', attrs: {d: 'M13.5 7.6a5.4 5.4 0 0 1-7.8 4.8L2.5 13.5l1.1-3A5.4 5.4 0 1 1 13.5 7.6Z'}}],
 arrowUp: [
  {tag: 'line', attrs: {x1: 8, y1: 12.8, x2: 8, y2: 3.2}},
  {tag: 'polyline', attrs: {points: '4.3 6.8 8 3.1 11.7 6.8'}}
 ],
 smile: [
  {tag: 'circle', attrs: {cx: 8, cy: 8, r: 5.8}},
  {tag: 'path', attrs: {d: 'M5.6 9.5a3 3 0 0 0 4.8 0'}},
  {tag: 'circle', attrs: {cx: 6.1, cy: 6.5, r: 0.45}},
  {tag: 'circle', attrs: {cx: 9.9, cy: 6.5, r: 0.45}}
 ]
});

export const SUITE_ICON_NAMES = Object.freeze(Object.keys(ICON_SHAPES));

/**
 * Kontrollerar om angivet ikonnammn finns i svitens 2060-bibliotek.
 * @param {unknown} name
 * @returns {boolean}
 */
export function hasSuiteIcon(name) {
 return typeof name === 'string' && Object.prototype.hasOwnProperty.call(ICON_SHAPES, name);
}

/**
 * Renderar monokrom 2060 SVG-ikon som XSS-säker HTML-sträng (`currentColor`).
 * @param {string} name
 * @param {{ size?: number, className?: string, label?: string }} [opts]
 * @returns {string}
 */
export function iconSvg(name, {size = 14, className = 'suite-ico', label = ''} = {}) {
 const shapes = hasSuiteIcon(name) ? ICON_SHAPES[name] : ICON_SHAPES.sparkles;
 const safeSize = Math.max(10, Math.min(32, Math.round(Number(size) || 14)));
 const cleanLabel = String(label || '').trim();
 const aria = cleanLabel ? `role="img" aria-label="${escHtml(cleanLabel)}"` : 'aria-hidden="true"';
 const cls = String(className || '').trim();
 const clsAttr = cls ? ` class="${escHtml(cls)}"` : '';
 const body = shapes
  .map(s => {
   const attrs = Object.entries(s.attrs)
    .map(([k, v]) => `${escHtml(k)}="${escHtml(String(v))}"`)
    .join(' ');
   return `<${s.tag} ${attrs}/>`;
  })
  .join('');
 return `<svg${clsAttr} viewBox="0 0 16 16" width="${safeSize}" height="${safeSize}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" ${aria}>${body}</svg>`;
}

/**
 * Skapar en riktig `SVGSVGElement`-nod via DOM-API (utan innerHTML-tilldelning).
 * @param {string} name
 * @param {{ size?: number, className?: string, label?: string, doc?: Document }} [opts]
 * @returns {SVGSVGElement | null}
 */
export function createIconEl(name, {size = 14, className = 'suite-ico', label = '', doc = globalThis.document} = {}) {
 if (!doc || typeof doc.createElementNS !== 'function') return null;
 const shapes = hasSuiteIcon(name) ? ICON_SHAPES[name] : ICON_SHAPES.sparkles;
 const safeSize = Math.max(10, Math.min(32, Math.round(Number(size) || 14)));
 const svg = doc.createElementNS(SVG_NS, 'svg');
 if (className) svg.setAttribute('class', String(className));
 svg.setAttribute('viewBox', '0 0 16 16');
 svg.setAttribute('width', String(safeSize));
 svg.setAttribute('height', String(safeSize));
 svg.setAttribute('fill', 'none');
 svg.setAttribute('stroke', 'currentColor');
 svg.setAttribute('stroke-width', '1.6');
 svg.setAttribute('stroke-linecap', 'round');
 svg.setAttribute('stroke-linejoin', 'round');
 const cleanLabel = String(label || '').trim();
 if (cleanLabel) {
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', cleanLabel);
 } else {
  svg.setAttribute('aria-hidden', 'true');
 }
 for (const shape of shapes) {
  const node = doc.createElementNS(SVG_NS, shape.tag);
  for (const [k, v] of Object.entries(shape.attrs)) {
   node.setAttribute(k, String(v));
  }
  svg.append(node);
 }
 return svg;
}
