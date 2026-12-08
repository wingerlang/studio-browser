// Animerade grafer och visuella mätare för Concept | Deck (ren ESM, 0 .innerHTML, 0 externa beroenden).

import {getThemeSeriesColors} from '../ark/charts.mjs';
import {escHtml} from '../core/sanitize.mjs';
import {clampText} from './modelState.mjs';

const esc = escHtml;

export const DECK_CHART_TYPES = Object.freeze(['bar', 'hbar', 'line', 'donut', 'radial']);

export const DECK_CHART_TYPE_LABELS = Object.freeze({
 bar: 'Staplar',
 hbar: 'Liggande',
 line: 'Trendkurva',
 donut: 'Ringdiagram',
 radial: 'Målringar'
});

export const DECK_CHART_PRESETS = Object.freeze({
 growth: {
  type: 'bar',
  unit: 'MSEK',
  items: [
   {label: 'Q1', value: 68},
   {label: 'Q2', value: 74},
   {label: 'Q3', value: 82},
   {label: 'Q4', value: 96}
  ]
 },
 trend: {
  type: 'line',
  unit: '%',
  items: [
   {label: 'Jan', value: 42},
   {label: 'Feb', value: 49},
   {label: 'Mar', value: 58},
   {label: 'Apr', value: 64},
   {label: 'Maj', value: 79},
   {label: 'Jun', value: 91}
  ]
 },
 mix: {
  type: 'donut',
  unit: '%',
  items: [
   {label: 'Utveckling', value: 44},
   {label: 'Design & UX', value: 24},
   {label: 'Data & AI', value: 20},
   {label: 'Rådgivning', value: 12}
  ]
 },
 goals: {
  type: 'radial',
  unit: '%',
  items: [
   {label: 'Kundnöjdhet', value: 94},
   {label: 'Leveranstakt', value: 86},
   {label: 'Kompetensmål', value: 78},
   {label: 'Hållbarhet', value: 91}
  ]
 }
});

function fmtNum(n) {
 if (!Number.isFinite(n)) return '0';
 return new Intl.NumberFormat('sv-SE', {maximumFractionDigits: 1}).format(n).replace(/\u00a0/g, ' ');
}

/** Tolkar flerradig grafdata (`Etikett | Värde`, `Etikett; Värde` eller `Etikett, Värde`). */
export function parseChartItemsText(rawText) {
 const out = [];
 for (const line of String(rawText ?? '').split(/\r?\n/)) {
  const trimmed = line.trim();
  if (!trimmed) continue;
  let label = '';
  let valStr = '';
  if (trimmed.includes('|') || trimmed.includes(';') || trimmed.includes('\t')) {
   const parts = trimmed.split(/[|;\t]/);
   label = parts[0]?.trim() || '';
   valStr = parts[1]?.trim() || '';
  } else {
   const m = trimmed.match(/^(.+?)[,:]\s*(-?\d+(?:[.,]\d+)?)$/) || trimmed.match(/^(.+?)\s+(-?\d+(?:[.,]\d+)?)$/);
   if (m) {
    label = m[1].trim();
    valStr = m[2].trim();
   } else {
    label = trimmed;
    valStr = '0';
   }
  }
  const num = Number(valStr.replace(/\s+/g, '').replace(',', '.'));
  if (!label) continue;
  out.push({label: clampText(label, 48), value: Number.isFinite(num) ? num : 0});
  if (out.length >= 16) break;
 }
 return out;
}

export function formatChartItemsText(items = []) {
 return (Array.isArray(items) ? items : []).map(it => `${it.label || ''} | ${Number(it.value) || 0}`).join('\n');
}

export function sanitizeChartConfig(raw) {
 const src = raw && typeof raw === 'object' ? raw : {};
 const type = DECK_CHART_TYPES.includes(src.type) ? src.type : 'bar';
 const unit = clampText(src.unit || '', 16);
 const rawItems = Array.isArray(src.items) && src.items.length ? src.items : DECK_CHART_PRESETS.growth.items;
 const items = rawItems
  .slice(0, 16)
  .map((it, idx) => {
   const num = Number(it?.value);
   return {
    label: clampText(it?.label || `Post ${idx + 1}`, 48),
    value: Number.isFinite(num) ? num : 0,
    ...(typeof it?.color === 'string' && /^#[0-9a-fA-F]{3,6}$/.test(it.color) ? {color: it.color} : {})
   };
  })
  .filter(it => it.label);
 return {
  type,
  unit,
  showValues: src.showValues !== false,
  items: items.length ? items : DECK_CHART_PRESETS.growth.items.map(it => ({...it}))
 };
}

function buildPalette(themeId, accent) {
 const base = getThemeSeriesColors(themeId);
 const out = accent && /^#[0-9a-fA-F]{3,6}$/.test(accent) ? [accent, ...base.filter(c => c.toLowerCase() !== accent.toLowerCase())] : base;
 return out.length ? out : ['#38bdf8', '#a855f7', '#34d399', '#fbbf24'];
}

function renderBarChartHtml(items, unit, colors, showValues) {
 const max = Math.max(1, ...items.map(it => Math.max(0, Number(it.value) || 0)));
 const unitSuffix = unit ? ` ${esc(unit)}` : '';
 return `<div class="deck-chart-bars" role="img" aria-label="Animerat stapeldiagram">${items
  .map((it, idx) => {
   const val = Math.max(0, Number(it.value) || 0);
   const pct = Math.max(4, Math.round((val / max) * 100));
   const clr = it.color || colors[idx % colors.length];
   return `<div class="deck-chart-bar-col" style="--i:${idx};--bar-clr:${esc(clr)}">
     ${showValues ? `<span class="deck-chart-bar-val">${esc(fmtNum(val))}${unitSuffix}</span>` : ''}
     <div class="deck-chart-bar-track"><div class="deck-chart-bar-fill" style="height:${pct}%"></div></div>
     <span class="deck-chart-bar-lbl">${esc(it.label)}</span>
    </div>`;
  })
  .join('')}</div>`;
}

function renderHbarChartHtml(items, unit, colors, showValues) {
 const max = Math.max(1, ...items.map(it => Math.max(0, Number(it.value) || 0)));
 const unitSuffix = unit ? ` ${esc(unit)}` : '';
 return `<div class="deck-chart-hbars" role="img" aria-label="Animerat liggande stapeldiagram">${items
  .map((it, idx) => {
   const val = Math.max(0, Number(it.value) || 0);
   const pct = Math.max(3, Math.round((val / max) * 100));
   const clr = it.color || colors[idx % colors.length];
   return `<div class="deck-chart-hbar-row" style="--i:${idx};--bar-clr:${esc(clr)}">
     <span class="deck-chart-hbar-lbl">${esc(it.label)}</span>
     <div class="deck-chart-hbar-track"><div class="deck-chart-hbar-fill" style="width:${pct}%"></div></div>
     ${showValues ? `<span class="deck-chart-hbar-val">${esc(fmtNum(val))}${unitSuffix}</span>` : ''}
    </div>`;
  })
  .join('')}</div>`;
}

function renderLineChartHtml(items, unit, colors, showValues, animKey) {
 const w = 640;
 const h = 230;
 const padL = 36;
 const padR = 28;
 const padT = 30;
 const padB = 34;
 const vals = items.map(it => Number(it.value) || 0);
 const minV = Math.min(0, ...vals);
 const maxV = Math.max(minV + 1, ...vals);
 const span = maxV - minV || 1;
 const plotW = w - padL - padR;
 const plotH = h - padT - padB;
 const pts = items.map((it, idx) => {
  const x = items.length === 1 ? padL + plotW / 2 : padL + (idx / (items.length - 1)) * plotW;
  const y = padT + (1 - ((Number(it.value) || 0) - minV) / span) * plotH;
  return {x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, label: it.label, val: Number(it.value) || 0};
 });
 const lineD = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
 const areaD = pts.length ? `${lineD} L ${pts[pts.length - 1].x} ${padT + plotH} L ${pts[0].x} ${padT + plotH} Z` : '';
 const strokeClr = colors[0];
 const gradId = `dkGrad_${animKey}`;
 const unitSuffix = unit ? ` ${esc(unit)}` : '';
 const gridLines = [0, 0.25, 0.5, 0.75, 1]
  .map(f => {
   const y = Math.round(padT + f * plotH);
   return `<line x1="${padL}" y1="${y}" x2="${w - padR}" y2="${y}" stroke="currentColor" stroke-opacity="0.11" stroke-dasharray="3 4"/>`;
  })
  .join('');
 return `<div class="deck-chart-svg-wrap"><svg viewBox="0 0 ${w} ${h}" class="deck-chart-line-svg" role="img" aria-label="Animerad trendkurva">
   <defs><linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="${esc(strokeClr)}" stop-opacity="0.34"/><stop offset="100%" stop-color="${esc(strokeClr)}" stop-opacity="0.01"/></linearGradient></defs>
   ${gridLines}
   ${areaD ? `<path d="${areaD}" fill="url(#${gradId})" class="deck-chart-area"/>` : ''}
   ${lineD ? `<path d="${lineD}" fill="none" stroke="${esc(strokeClr)}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" pathLength="100" class="deck-chart-line-path"/>` : ''}
   ${pts
    .map(
     (p, idx) => `<g class="deck-chart-dot-group" style="--i:${idx}">
      <circle cx="${p.x}" cy="${p.y}" r="5.5" fill="${esc(strokeClr)}" stroke="var(--stage-bg)" stroke-width="2" class="deck-chart-dot"/>
      ${showValues ? `<text x="${p.x}" y="${Math.max(14, p.y - 11)}" text-anchor="middle" fill="currentColor" font-size="11.5" font-weight="700">${esc(fmtNum(p.val))}${unitSuffix}</text>` : ''}
      <text x="${p.x}" y="${h - 10}" text-anchor="middle" fill="currentColor" opacity="0.72" font-size="11.5">${esc(p.label)}</text>
     </g>`
    )
    .join('')}
  </svg></div>`;
}

function renderDonutChartHtml(items, unit, colors) {
 const valid = items.map((it, idx) => ({label: it.label, val: Math.max(0, Number(it.value) || 0), color: it.color || colors[idx % colors.length]}));
 const total = valid.reduce((s, x) => s + x.val, 0) || 1;
 const r = 68;
 const circ = 2 * Math.PI * r;
 let offset = 0;
 const segments = valid
  .map((it, idx) => {
   const segLen = (it.val / total) * circ;
   const gap = valid.length > 1 ? Math.min(3, segLen * 0.15) : 0;
   const dash = Math.max(0.5, segLen - gap);
   const el = `<circle cx="96" cy="96" r="${r}" fill="none" stroke="${esc(it.color)}" stroke-width="24" stroke-dasharray="${dash.toFixed(1)} ${circ.toFixed(1)}" stroke-dashoffset="${(-offset).toFixed(1)}" class="deck-chart-donut-seg" style="--i:${idx};--seg-dash:${dash.toFixed(1)};--circ:${circ.toFixed(1)}" transform="rotate(-90 96 96)"/>`;
   offset += segLen;
   return el;
  })
  .join('');
 const unitSuffix = unit ? ` ${esc(unit)}` : '';
 return `<div class="deck-chart-donut-wrap" role="img" aria-label="Animerat ringdiagram">
   <svg viewBox="0 0 192 192" class="deck-chart-donut-svg">
    <circle cx="96" cy="96" r="${r}" fill="none" stroke="currentColor" stroke-opacity="0.1" stroke-width="24"/>
    ${segments}
    <text x="96" y="92" text-anchor="middle" fill="currentColor" font-size="22" font-weight="800">${esc(fmtNum(total))}</text>
    <text x="96" y="111" text-anchor="middle" fill="currentColor" opacity="0.65" font-size="11">${unit ? esc(unit) : 'Totalt'}</text>
   </svg>
   <div class="deck-chart-legend">
    ${valid
     .map((it, idx) => {
      const pct = Math.round((it.val / total) * 100);
      return `<div class="deck-chart-leg-row" style="--i:${idx}">
        <span class="deck-chart-leg-dot" style="background:${esc(it.color)}"></span>
        <span class="deck-chart-leg-lbl">${esc(it.label)}</span>
        <strong class="deck-chart-leg-val">${esc(fmtNum(it.val))}${unitSuffix} <small>(${pct}%)</small></strong>
       </div>`;
     })
     .join('')}
   </div>
  </div>`;
}

function renderRadialChartHtml(items, unit, colors) {
 const r = 38;
 const circ = 2 * Math.PI * r;
 const maxRef = Math.max(100, ...items.map(it => Math.max(0, Number(it.value) || 0)));
 const unitSuffix = unit ? ` ${esc(unit)}` : '%';
 return `<div class="deck-chart-radials" role="img" aria-label="Animerade målringar">${items
  .map((it, idx) => {
   const val = Math.max(0, Number(it.value) || 0);
   const ratio = Math.max(0, Math.min(1, val / (unit && unit !== '%' ? maxRef : 100)));
   const targetOffset = circ * (1 - ratio);
   const clr = it.color || colors[idx % colors.length];
   return `<div class="deck-chart-radial-card" style="--i:${idx};--ring-clr:${esc(clr)};--circ:${circ.toFixed(1)};--ring-off:${targetOffset.toFixed(1)}">
     <svg viewBox="0 0 96 96" class="deck-chart-radial-svg">
      <circle cx="48" cy="48" r="${r}" fill="none" stroke="currentColor" stroke-opacity="0.12" stroke-width="9"/>
      <circle cx="48" cy="48" r="${r}" fill="none" stroke="${esc(clr)}" stroke-width="9" stroke-linecap="round" stroke-dasharray="${circ.toFixed(1)}" stroke-dashoffset="${targetOffset.toFixed(1)}" class="deck-chart-radial-arc" transform="rotate(-90 48 48)"/>
      <text x="48" y="52" text-anchor="middle" fill="currentColor" font-size="14" font-weight="800">${esc(fmtNum(val))}${unitSuffix}</text>
     </svg>
     <span class="deck-chart-radial-lbl">${esc(it.label)}</span>
    </div>`;
  })
  .join('')}</div>`;
}

/** Renderar en tema-anpassad animerad graf för Concept | Deck. */
export function renderAnimatedChartHtml(rawChart, {themeId = 'space', accent = '', animKey = 0, animate = true} = {}) {
 const cfg = sanitizeChartConfig(rawChart);
 const colors = buildPalette(themeId, accent);
 let inner;
 if (cfg.type === 'hbar') inner = renderHbarChartHtml(cfg.items, cfg.unit, colors, cfg.showValues);
 else if (cfg.type === 'line') inner = renderLineChartHtml(cfg.items, cfg.unit, colors, cfg.showValues, animKey);
 else if (cfg.type === 'donut') inner = renderDonutChartHtml(cfg.items, cfg.unit, colors);
 else if (cfg.type === 'radial') inner = renderRadialChartHtml(cfg.items, cfg.unit, colors);
 else inner = renderBarChartHtml(cfg.items, cfg.unit, colors, cfg.showValues);
 return `<div class="deck-chart-stage${animate !== false ? ' is-anim' : ''}" data-chart-anim="${Number(animKey) || 0}" data-chart-type="${esc(cfg.type)}">${inner}</div>`;
}
