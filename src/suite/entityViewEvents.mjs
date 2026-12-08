// Kalenderblads-datumbrickor, expanderbara händelserader & interaktiv månadskalender för Entitetsvyn (`T-1885`, 0 .innerHTML =).

import {createConceptToolBadge} from './conceptAppIcons.mjs';

const EVENTS_CSS = `
.ev-ev-row { display: grid; gap: 0; border-top: 1px solid var(--ev-border); padding: 10px 0 0; }
.ev-ev-row:first-of-type { border-top: 0; padding-top: 0; }
.ev-ev-main { display: grid; grid-template-columns: 46px minmax(0, 1fr) auto; align-items: start; gap: 12px; }
.ev-cal-leaf {
 width: 46px; min-height: 48px; border: 1px solid var(--ev-border-strong); background: var(--ev-bg);
 display: grid; grid-template-rows: 15px 1fr; text-align: center; flex-shrink: 0;
}
.ev-cal-mon {
 font-size: 9px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase;
 background: var(--ev-accent-soft); color: var(--ev-accent); display: grid; place-items: center;
 border-bottom: 1px solid var(--ev-border);
}
.ev-cal-day { font-size: 16px; font-weight: 700; line-height: 1.1; font-variant-numeric: tabular-nums; display: grid; place-items: center; }
.ev-ev-drawer {
 margin: 8px 0 2px 58px; padding: 10px 12px; border: 1px solid var(--ev-border);
 background: var(--ev-row-hover); display: grid; gap: 8px;
}
.ev-cal-split { display: grid; grid-template-columns: 310px minmax(0, 1fr); gap: 16px; align-items: start; }
.ev-cal-panel { border: 1px solid var(--ev-border); background: var(--ev-bg); padding: 10px; display: grid; gap: 8px; }
.ev-cal-nav { display: flex; align-items: center; justify-content: space-between; gap: 8px; font-size: 12px; font-weight: 700; text-transform: capitalize; }
.ev-cal-weekdays, .ev-cal-days { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 3px; }
.ev-cal-wd { text-align: center; font-size: 10px; font-weight: 700; text-transform: uppercase; color: var(--ev-muted); padding: 2px 0; }
.ev-cal-cell {
 min-height: 34px; border: 1px solid transparent; background: transparent; color: var(--ev-text);
 font: inherit; font-size: 11.5px; font-variant-numeric: tabular-nums; cursor: pointer;
 display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; padding: 2px;
}
.ev-cal-cell.is-muted { opacity: 0.36; }
.ev-cal-cell.has-events { border-color: var(--ev-border); background: var(--ev-accent-soft); font-weight: 700; }
.ev-cal-cell.is-selected { border-color: var(--ev-accent); box-shadow: inset 0 -2px 0 var(--ev-accent); }
.ev-cal-cell:hover { border-color: var(--ev-accent); }
.ev-cal-dot { width: 12px; height: 2px; background: var(--ev-accent); }
.ev-rel-tag { font-size: 10.5px; font-weight: 700; padding: 1px 6px; border: 1px solid var(--ev-accent); color: var(--ev-accent); background: var(--ev-accent-soft); }
@media (max-width: 780px) {
 .ev-cal-split { grid-template-columns: 1fr; }
 .ev-ev-main { grid-template-columns: 44px minmax(0, 1fr); }
 .ev-ev-drawer { margin-left: 0; }
}
`;

const MONTHS_SHORT = ['JAN', 'FEB', 'MAR', 'APR', 'MAJ', 'JUN', 'JUL', 'AUG', 'SEP', 'OKT', 'NOV', 'DEC'];
const MONTHS_FULL = ['januari', 'februari', 'mars', 'april', 'maj', 'juni', 'juli', 'augusti', 'september', 'oktober', 'november', 'december'];
const WEEKDAYS_SHORT = ['Mån', 'Tis', 'Ons', 'Tor', 'Fre', 'Lör', 'Sön'];

const str = v => (v === null || v === undefined ? '' : String(v));

function el(doc, tag, attrs = {}, children = []) {
 const n = doc.createElement(tag);
 for (const [k, v] of Object.entries(attrs || {})) {
  if (v === undefined || v === null || v === false) continue;
  if (k === 'class') n.className = String(v);
  else if (k === 'text') n.textContent = String(v);
  else if (k === 'disabled') n.disabled = Boolean(v);
  else n.setAttribute(k, v === true ? '' : String(v));
 }
 for (const c of Array.isArray(children) ? children : [children]) {
  if (c !== null && c !== undefined && c !== false) n.append(typeof c === 'string' ? doc.createTextNode(c) : c);
 }
 return n;
}

const btn = (doc, text, attrs = {}) => el(doc, 'button', {type: 'button', class: 'ev-btn', text, ...attrs});

export function ensureEntityEventsStyles(rootOrDoc) {
 if (!rootOrDoc || typeof rootOrDoc !== 'object') return false;
 const doc = 'createElement' in rootOrDoc ? rootOrDoc : rootOrDoc.ownerDocument;
 if (!doc || typeof doc.createElement !== 'function') return false;
 const rootNode = typeof rootOrDoc.getRootNode === 'function' ? rootOrDoc.getRootNode() : rootOrDoc;
 const isShadow = (typeof ShadowRoot !== 'undefined' && rootNode instanceof ShadowRoot) || (rootNode?.nodeType === 11 && 'host' in rootNode);
 const target = /** @type {Document | HTMLElement | ShadowRoot} */ (isShadow ? rootNode : doc.head || doc.body || rootOrDoc);
 if (typeof target.querySelector === 'function' && target.querySelector('[data-eve-styles="1"]')) return true;
 const styleEl = doc.createElement('style');
 styleEl.setAttribute?.('data-eve-styles', '1');
 styleEl.textContent = EVENTS_CSS;
 if (typeof target.append === 'function') target.append(styleEl);
 else target.appendChild?.(styleEl);
 return true;
}

function eventDateParts(ev) {
 const raw = str(ev.startsAt || ev.date);
 const iso = /^\d{4}-\d{2}-\d{2}/.test(raw) ? raw.slice(0, 10) : '';
 const monIdx = iso ? Math.max(0, Math.min(11, Number(iso.slice(5, 7)) - 1)) : 0;
 const dayNum = iso ? iso.slice(8, 10).replace(/^0/, '') : '—';
 const timeLabel = ev.isAllDay
  ? 'Heldag'
  : str(ev.time)
    ? `kl. ${str(ev.time).slice(0, 5)}`
    : raw.includes('T') && /^\d{2}:\d{2}/.test(raw.slice(11, 16))
      ? `kl. ${raw.slice(11, 16)}`
      : '';
 let relLabel = '';
 if (iso) {
  const now = new Date();
  const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const diff = Math.round((Date.parse(`${iso}T12:00:00Z`) - Date.parse(`${todayIso}T12:00:00Z`)) / 86_400_000);
  if (diff === 0) relLabel = 'Idag';
  else if (diff === 1) relLabel = 'Imorgon';
  else if (diff > 1 && diff <= 21) relLabel = `Om ${diff} d`;
 }
 return {iso, mon: iso ? MONTHS_SHORT[monIdx] : 'AKT', day: dayNum, timeLabel, relLabel};
}

function renderEventDrawer(doc, ev, handlers, themeMode) {
 const facets = Array.isArray(ev.facets) ? ev.facets : Array.isArray(ev.documents) ? ev.documents : [];
 const docsRow = facets.length
  ? el(
     doc,
     'div',
     {class: 'ev-grid'},
     facets.map(f => {
      const b = el(doc, 'button', {type: 'button', class: 'ev-btn', 'data-ev-open-doc': str(f.uuid || f.id || f.title)}, [
       createConceptToolBadge(doc, str(f.tool || 'notes'), {size: 16, iconSize: 10, themeMode}),
       str(f.title || f.id)
      ]);
      b.addEventListener?.('click', () => handlers.onOpenDocument?.(f));
      return b;
     })
    )
  : el(doc, 'span', {class: 'ev-meta', text: 'Inga kopplade dokument ännu.'});

 const linksRow = el(doc, 'div', {class: 'ev-grid'}, [
  handlers.onOpenEvent
   ? (() => {
      const b = btn(doc, 'Öppna koncept ↗', {class: 'ev-origin-link'});
      b.addEventListener?.('click', () => handlers.onOpenEvent?.(ev));
      return b;
     })()
   : null,
  ev.entityKey ? btn(doc, 'Händelsevy →', {class: 'ev-btn', 'data-ev-entity': str(ev.entityKey)}) : null
 ]);

 return el(doc, 'div', {class: 'ev-ev-drawer', 'data-ev-event-drawer': str(ev.uuid || ev.id)}, [docsRow, linksRow]);
}

function renderEventItem(doc, ev, opts) {
 const {handlers, themeMode, expandedSet} = opts;
 const evId = str(ev.uuid || ev.id || ev.entityKey);
 const parts = eventDateParts(ev);
 const title = str(ev.title || ev.subject || evId || 'Händelse');
 const facets = Array.isArray(ev.facets) ? ev.facets : Array.isArray(ev.documents) ? ev.documents : [];
 const placeKey = str(
  ev.placeEntityKey || (ev.placeId ? `place:${str(ev.placeId).replace(/^place:/, '')}` : '') || (ev.officeId ? `place:office:${str(ev.officeId)}` : '')
 );
 const circleKey = str(ev.circleEntityKey || (ev.circleUuid ? `circle:${str(ev.circleUuid)}` : ''));
 const originKey = circleKey || str(ev.originEntityKey) || placeKey;
 const originName = circleKey ? str(ev.circleName || 'Krets') : str(ev.originLabel || ev.sourceLabel || ev.placeName || 'Kontor');
 const isExpanded = Boolean(expandedSet?.has(evId));

 const leaf = el(doc, 'div', {class: 'ev-cal-leaf', 'aria-hidden': 'true'}, [
  el(doc, 'span', {class: 'ev-cal-mon', text: parts.mon}),
  el(doc, 'span', {class: 'ev-cal-day', text: parts.day})
 ]);

 const titleBtn = btn(doc, title, {
  class: 'ev-link',
  'data-ev-open-event': evId,
  ...(!handlers.onOpenEvent && ev.entityKey ? {'data-ev-entity': str(ev.entityKey)} : {})
 });
 if (handlers.onOpenEvent) titleBtn.addEventListener?.('click', () => handlers.onOpenEvent?.(ev));

 const locText = str(typeof ev.location === 'string' ? ev.location : ev.location?.displayName);
 const metaLine = el(doc, 'div', {class: 'ev-grid'}, [
  parts.relLabel ? el(doc, 'span', {class: 'ev-rel-tag', text: parts.relLabel}) : null,
  parts.timeLabel ? el(doc, 'span', {class: 'ev-meta', text: parts.timeLabel}) : null,
  locText && locText !== originName ? el(doc, 'span', {class: 'ev-meta', text: locText}) : null
 ]);

 const originNode = originKey
  ? btn(doc, `Ursprung: ${originName} →`, {class: 'ev-origin-link', 'data-ev-entity': originKey})
  : str(ev.sourceLabel)
    ? el(doc, 'span', {class: 'ev-field-chip', text: `Ursprung: ${str(ev.sourceLabel)}`})
    : null;

 const expandBtn = btn(doc, facets.length > 0 ? `${facets.length} dok ${isExpanded ? '▴' : '▾'}` : isExpanded ? 'Dölj ▴' : 'Detaljer ▾', {
  class: 'ev-btn',
  'aria-expanded': isExpanded ? 'true' : 'false',
  'data-ev-expand-event': evId
 });

 return el(doc, 'div', {class: 'ev-ev-row', 'data-ev-event-id': evId}, [
  el(doc, 'div', {class: 'ev-ev-main'}, [leaf, el(doc, 'div', {}, [titleBtn, metaLine]), el(doc, 'div', {class: 'ev-grid'}, [originNode, expandBtn])]),
  isExpanded ? renderEventDrawer(doc, ev, handlers, themeMode) : null
 ]);
}

function shiftMonthIso(monthIso, delta) {
 const [y, m] = monthIso.split('-').map(Number);
 const d = new Date(Date.UTC(y || 2026, (m || 1) - 1 + delta, 1));
 return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

function renderMonthCalendar(doc, blockId, items, monthIso, selectedDay) {
 const [year, month] = monthIso.split('-').map(Number);
 const byDay = new Map();
 for (const ev of items) {
  const {iso} = eventDateParts(ev);
  if (iso) byDay.set(iso, [...(byDay.get(iso) || []), ev]);
 }
 const first = new Date(Date.UTC(year, month - 1, 1));
 const offset = (first.getUTCDay() + 6) % 7;
 const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
 const cells = [];
 for (let i = 0; i < offset; i++) cells.push(el(doc, 'div', {class: 'ev-cal-cell is-muted'}));
 for (let day = 1; day <= daysInMonth; day++) {
  const iso = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  const hits = byDay.get(iso) || [];
  const isSel = selectedDay === iso;
  cells.push(
   el(
    doc,
    'button',
    {
     type: 'button',
     class: `ev-cal-cell${hits.length ? ' has-events' : ''}${isSel ? ' is-selected' : ''}`,
     'data-ev-cal-day': iso,
     'data-ev-events-block': blockId,
     ...(hits.length ? {title: `${hits.length} aktivitet(er)`} : {})
    },
    [el(doc, 'span', {text: String(day)}), hits.length ? el(doc, 'span', {class: 'ev-cal-dot'}) : null]
   )
  );
 }

 return el(doc, 'div', {class: 'ev-cal-panel', 'data-ev-calendar': blockId}, [
  el(doc, 'div', {class: 'ev-cal-nav'}, [
   btn(doc, '←', {'data-ev-cal-month': shiftMonthIso(monthIso, -1), 'data-ev-events-block': blockId, 'aria-label': 'Föregående månad'}),
   el(doc, 'span', {text: `${MONTHS_FULL[month - 1]} ${year}`}),
   btn(doc, '→', {'data-ev-cal-month': shiftMonthIso(monthIso, 1), 'data-ev-events-block': blockId, 'aria-label': 'Nästa månad'})
  ]),
  el(
   doc,
   'div',
   {class: 'ev-cal-weekdays'},
   WEEKDAYS_SHORT.map(w => el(doc, 'div', {class: 'ev-cal-wd', text: w}))
  ),
  el(doc, 'div', {class: 'ev-cal-days'}, cells)
 ]);
}

/** Renderar blocket Kommande händelser/aktiviteter med Lista/Kalender-växel, datumblad & expanderbara rader. */
export function renderEntityEventsBlock(doc, block, opts = {}) {
 ensureEntityEventsStyles(doc);
 const items = Array.isArray(block.items) ? block.items : [];
 const mode = opts.mode === 'calendar' ? 'calendar' : 'list';
 const nextEv = items[0] ? eventDateParts(items[0]) : null;
 const summaryText = items.length ? `${items.length} kommande${nextEv?.relLabel ? ` · Nästa ${nextEv.relLabel.toLowerCase()}` : ''}` : '';

 const header = el(doc, 'header', {class: 'ev-blk-head'}, [
  el(doc, 'div', {class: 'ev-grid'}, [
   el(doc, 'h4', {class: 'ev-blk-title', text: block.title}),
   summaryText ? el(doc, 'span', {class: 'ev-blk-count', text: summaryText}) : null
  ]),
  items.length
   ? el(doc, 'div', {class: 'ev-grid'}, [
      btn(doc, 'Lista', {class: `ev-btn${mode === 'list' ? ' is-active' : ''}`, 'data-ev-events-mode': 'list', 'data-ev-events-block': block.id}),
      btn(doc, 'Kalender', {class: `ev-btn${mode === 'calendar' ? ' is-active' : ''}`, 'data-ev-events-mode': 'calendar', 'data-ev-events-block': block.id})
     ])
   : null
 ]);

 let bodyNodes;
 let pager = null;
 if (!items.length) {
  bodyNodes = [el(doc, 'p', {class: 'ev-empty', text: block.emptyText || 'Inga kommande aktiviteter.'})];
 } else if (mode === 'calendar') {
  const defaultMonth = (nextEv?.iso || new Date().toISOString().slice(0, 10)).slice(0, 7);
  const monthIso = opts.calendarMonth || defaultMonth;
  const calItems = items.filter(ev => {
   const d = eventDateParts(ev).iso;
   return opts.selectedDay ? d === opts.selectedDay : !d || d.startsWith(monthIso);
  });
  bodyNodes = [
   el(doc, 'div', {class: 'ev-cal-split'}, [
    renderMonthCalendar(doc, block.id, items, monthIso, opts.selectedDay || ''),
    el(
     doc,
     'div',
     {},
     calItems.length ? calItems.map(ev => renderEventItem(doc, ev, opts)) : [el(doc, 'p', {class: 'ev-empty', text: 'Inga aktiviteter vald dag.'})]
    )
   ])
  ];
 } else {
  const slice = Array.isArray(opts.pageSlice) ? opts.pageSlice : items;
  bodyNodes = slice.map(ev => renderEventItem(doc, ev, opts));
  pager = opts.pager || null;
 }

 return el(doc, 'article', {class: `ev-block is-wide${items.length === 0 ? ' is-empty' : ''}`, 'data-ev-block': block.id}, [header, ...bodyNodes, pager]);
}
