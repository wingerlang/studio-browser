// Namngivna datakällor (slide-baksida & tvärreferenser {{data:...}}) för Concept | Deck (0 .innerHTML).

import {clampMultiline, clampText, isId} from './modelState.mjs';

export const DECK_DATA_KINDS = Object.freeze(['list', 'quotes', 'table', 'metrics', 'text']);
export const DECK_DATA_VIEW_MODES = Object.freeze(['none', 'rotating-quote', 'cards', 'table', 'bullets', 'chart']);

export const DECK_DATA_KIND_LABELS = Object.freeze({
 list: 'Punktlista',
 quotes: 'Citat & röster',
 table: 'Tabell (Excel/Ark)',
 metrics: 'Siffror & diagram',
 text: 'Fritt manus / text'
});

export const DECK_DATA_VIEW_LABELS = Object.freeze({
 'rotating-quote': 'Roterande citat',
 cards: 'Kortrutnät',
 table: 'Tabell',
 bullets: 'Punktlista',
 chart: 'Animerad graf',
 none: 'Endast datakälla'
});

export const DECK_DATA_PRESETS = Object.freeze({
 quotes:
  '"Det bästa med årets möten är att allt är levande i samma vy." — Anna\n"Snabbare än PowerPoint när vi jobbar ihop i realtid." — André\n"Kul att se teamets siffror uppdateras live på skärmen." — Sara',
 list: '- Q4 Fokus: Leveranskvalitet och kundvärde\n- Ny onboarding klar inför januari\n- Gemensam demo varannan fredag kl 14:00',
 table: 'Område | Utfall | Mål\nUtveckling | 94% | 90%\nDesign & UX | 91% | 88%\nData & AI | 87% | 85%',
 metrics: 'Kundnöjdhet | 94\nLeveranstakt | 88\nAutomation | 82\nSvarsfrekvens | 96',
 text: 'Sammanfattning av bakgrundsdata som kan länkas från valfri slide med {{data:Namn}}.'
});

/** Sanerar visningsläget på framsidan när en slide är kopplad till en datakälla. */
export function sanitizeSlideDataView(raw) {
 const src = raw && typeof raw === 'object' ? raw : {};
 const mode = DECK_DATA_VIEW_MODES.includes(src.mode) ? src.mode : 'none';
 const chartType = ['bar', 'hbar', 'line', 'donut', 'radial'].includes(src.chartType) ? src.chartType : 'bar';
 const rawInt = Number(src.intervalSec);
 const intervalSec = Number.isFinite(rawInt) ? Math.max(0, Math.min(120, Math.round(rawInt))) : 6;
 return {
  mode,
  chartType,
  intervalSec,
  autoRotate: src.autoRotate !== false && intervalSec > 0
 };
}

/** Sanerar en enskild namngiven datakälla i presentationen. */
export function sanitizeDataSource(raw, fallbackIdx = 0) {
 const src = raw && typeof raw === 'object' ? raw : {};
 const id = isId(src.id) ? src.id : `ds_${fallbackIdx + 1}`;
 const name = clampText(src.name || `Datakälla ${fallbackIdx + 1}`, 80) || `Datakälla ${fallbackIdx + 1}`;
 const kind = DECK_DATA_KINDS.includes(src.kind) ? src.kind : 'list';
 return {
  id,
  name,
  kind,
  raw: clampMultiline(src.raw ?? '', 12000),
  updatedAt: Number.isFinite(Number(src.updatedAt)) ? Number(src.updatedAt) : 0
 };
}

/** Sanerar samtliga datakällor i ett Deck-dokument (max 30 st). */
export function sanitizeDataSources(rawList) {
 if (!Array.isArray(rawList)) return [];
 const out = [];
 const seen = new Set();
 for (const item of rawList.slice(0, 30)) {
  const clean = sanitizeDataSource(item, out.length);
  if (seen.has(clean.id)) continue;
  seen.add(clean.id);
  out.push(clean);
 }
 return out;
}

function parseNumSv(str) {
 if (typeof str !== 'string' && typeof str !== 'number') return null;
 const cleaned = String(str)
  .replace(/[\s\u00a0%a-zA-ZåäöÅÄÖ]+$/g, '')
  .replace(/\s+/g, '')
  .replace(',', '.');
 if (!cleaned || !/^-?\d+(?:\.\d+)?$/.test(cleaned)) return null;
 const num = Number(cleaned);
 return Number.isFinite(num) ? num : null;
}

function splitQuoteLine(line) {
 const emMatch = line.match(/^(.*?)\s+[—–]\s+(.+)$/) || line.match(/^(.*?)\s+-\s+([A-ZÅÄÖ][^\d]{1,60})$/);
 if (emMatch) {
  const txt = emMatch[1].trim().replace(/^[""»„]|[""»„]$/g, '');
  const author = emMatch[2].trim();
  if (txt) return {text: txt, author};
 }
 if (line.includes('|')) {
  const parts = line.split('|').map(s => s.trim());
  if (parts[0]) return {text: parts[0].replace(/^[""»„]|[""»„]$/g, ''), author: parts[1] || ''};
 }
 return {text: line.replace(/^[""»„]|[""»„]$/g, ''), author: ''};
}

function parseDelimitedRows(lines) {
 const hasTab = lines.some(l => l.includes('\t'));
 const hasPipe = !hasTab && lines.some(l => l.includes('|'));
 if (!hasTab && !hasPipe) return null;
 const sep = hasTab ? '\t' : '|';
 const rows = [];
 for (const line of lines) {
  if (/^\|?(?:\s*:?-+:?\s*\|)+\s*:?-+:?\s*\|?$/.test(line)) continue;
  const rawCols = line.split(sep).map(c => c.trim());
  const cols = hasPipe && line.startsWith('|') ? rawCols.slice(1, line.endsWith('|') ? -1 : undefined) : rawCols;
  if (cols.some(Boolean)) rows.push(cols);
 }
 return rows.length ? rows : null;
}

/**
 * Tolkar rå text (inklistrad Excel/TSV, Markdown-tabell, citat, punktlista eller siffror)
 * till strukturerade rader, objekt och diagramdata.
 */
export function parseDataSourceContent(ds) {
 const kind = DECK_DATA_KINDS.includes(ds?.kind) ? ds.kind : 'list';
 const raw = String(ds?.raw ?? '').replace(/\r\n/g, '\n');
 const nonEmptyLines = raw
  .split('\n')
  .map(l => l.trim())
  .filter(Boolean);

 if (!nonEmptyLines.length) {
  return {kind, headers: [], rows: [], items: [], chartItems: []};
 }

 const delimited = parseDelimitedRows(nonEmptyLines);
 if (delimited && (kind === 'table' || delimited[0]?.length >= 2)) {
  const isTwoColQuoteOrMetric = delimited[0]?.length === 2 && (kind === 'quotes' || kind === 'metrics');
  if (!isTwoColQuoteOrMetric && delimited[0]?.length >= 2) {
   const isMdHeader = nonEmptyLines.length >= 2 && /^\|?(?:\s*:?-+:?\s*\|)+/.test(nonEmptyLines[1]);
   const headers = kind === 'table' || isMdHeader || delimited.length > 1 ? delimited[0] : [];
   const rows = headers.length ? delimited.slice(1) : delimited;
   const items = rows.map(r => {
    const num = parseNumSv(r[1] ?? r[r.length - 1]);
    return {
     label: r[0] || '',
     text: headers.length
      ? r
         .map((cell, i) => (headers[i] ? `${headers[i]}: ${cell}` : cell))
         .filter(Boolean)
         .join(' · ')
      : r.join(' · '),
     author: r.length === 2 ? r[1] : '',
     value: num
    };
   });
   const chartItems = rows
    .map((r, i) => ({label: r[0] || `Rad ${i + 1}`, value: parseNumSv(r[1] ?? r[r.length - 1])}))
    .filter(c => c.value !== null)
    .slice(0, 16);
   return {kind, headers, rows, items, chartItems};
  }
 }

 const items = nonEmptyLines.map((rawLine, idx) => {
  const cleanLine = rawLine.replace(/^\s*[-*•]\s*/, '').trim();
  if (kind === 'quotes') {
   const q = splitQuoteLine(cleanLine);
   return {text: q.text, author: q.author, label: q.author || `Citat ${idx + 1}`, value: null};
  }
  const metricMatch = cleanLine.match(/^(.+?)\s*[|:;]\s*(-?\d[\d\s.,]*(?:\s*%|\s*[a-zA-ZåäöÅÄÖ]+)?)$/) || cleanLine.match(/^(.+?)\s+(-?\d+(?:[.,]\d+)?)$/);
  if (metricMatch) {
   const num = parseNumSv(metricMatch[2]);
   if (num !== null) {
    return {text: cleanLine, label: metricMatch[1].trim(), author: metricMatch[2].trim(), value: num};
   }
  }
  const q = splitQuoteLine(cleanLine);
  return {text: q.text, author: q.author, label: q.text.slice(0, 32), value: null};
 });

 const rows = items.map(it => (it.author ? [it.text, it.author] : [it.text]));
 const headers = kind === 'quotes' ? ['Citat', 'Avsändare'] : [];
 const chartItems = items
  .filter(it => it.value !== null)
  .map((it, idx) => ({label: clampText(it.label || `Post ${idx + 1}`, 40), value: /** @type {number} */ (it.value)}))
  .slice(0, 16);

 return {kind, headers, rows, items, chartItems};
}

/**
 * Löser tvärreferenser från andra slides, t.ex.:
 * `{{data:Kundcitat}}`, `{{data:Kundcitat.count}}`, `{{data:Kundcitat[2]}}`, `{{data:Nyckeltal.sum}}`.
 */
export function resolveDataSourceToken(state, expr) {
 const rawExpr = String(expr ?? '').trim();
 if (!/^data:/i.test(rawExpr)) return null;
 const rest = rawExpr.slice(5).trim();
 if (!rest) return null;

 let namePart = rest;
 let prop = '';
 let index1 = null;

 const idxMatch = rest.match(/^(.*?)\[(\d+)\](?:\.([a-z]+))?$/i);
 if (idxMatch) {
  namePart = idxMatch[1].trim();
  index1 = Number(idxMatch[2]);
  prop = (idxMatch[3] || '').toLowerCase();
 } else {
  const dotIdx = rest.lastIndexOf('.');
  if (dotIdx > 0) {
   const maybeProp = rest.slice(dotIdx + 1).toLowerCase();
   if (['count', 'sum', 'avg', 'max', 'min', 'first', 'last', 'list'].includes(maybeProp)) {
    namePart = rest.slice(0, dotIdx).trim();
    prop = maybeProp;
   }
  }
 }

 const sources = Array.isArray(state?.dataSources) ? state.dataSources : [];
 const lowTarget = namePart.toLowerCase();
 const hit = sources.find(ds => String(ds.name || '').toLowerCase() === lowTarget || String(ds.id || '').toLowerCase() === lowTarget);
 if (!hit) return null;

 const parsed = parseDataSourceContent(hit);
 if (prop === 'count') return String(parsed.items.length || parsed.rows.length);

 if (index1 !== null) {
  const item = parsed.items[index1 - 1];
  if (!item) return '';
  return item.author && hit.kind === 'quotes' ? `”${item.text}” — ${item.author}` : item.text;
 }

 const nums = parsed.items.map(it => it.value).filter(v => typeof v === 'number' && Number.isFinite(v));
 const fmt = n => new Intl.NumberFormat('sv-SE', {maximumFractionDigits: 1}).format(n).replace(/\u00a0/g, ' ');
 if (prop === 'sum') return fmt(nums.reduce((a, b) => a + b, 0));
 if (prop === 'avg') return nums.length ? fmt(nums.reduce((a, b) => a + b, 0) / nums.length) : '0';
 if (prop === 'max') return nums.length ? fmt(Math.max(...nums)) : '0';
 if (prop === 'min') return nums.length ? fmt(Math.min(...nums)) : '0';
 if (prop === 'last') {
  const item = parsed.items[parsed.items.length - 1];
  return item ? (item.author && hit.kind === 'quotes' ? `”${item.text}” — ${item.author}` : item.text) : '';
 }
 if (prop === 'list') {
  return parsed.items
   .map(it => it.text)
   .slice(0, 6)
   .join(' · ');
 }

 const first = parsed.items[0];
 if (!first) return hit.name;
 return first.author && hit.kind === 'quotes' ? `”${first.text}” — ${first.author}` : first.text;
}
