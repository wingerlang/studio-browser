// Snabba 1-klicksdiagram för Concept | Ark (stapel, liggande, linje, yta, cirkel) med ren SVG utan externa beroenden.

import {getStudioTheme} from '../suite/themes.mjs';
import {cellKey, colIndexToLabel, evaluateWorkbook, parseNumericInput, parseRangeRef} from './formula.mjs';
import {findContiguousDataBounds, findTableAtCell, parseTableBounds} from './tables.mjs';

export const ARK_CHART_TYPES = Object.freeze(['bar', 'hbar', 'line', 'area', 'donut']);
export const ARK_CHART_PLACEMENTS = Object.freeze(['overlay', 'dock']);
export const ARK_CHART_DEFAULT_WIDTH = 440;
export const ARK_CHART_DEFAULT_HEIGHT = 270;

export const ARK_CHART_TYPE_LABELS = Object.freeze({
 bar: 'Stapel',
 hbar: 'Liggande',
 line: 'Linje',
 area: 'Yta',
 donut: 'Cirkel'
});

const SERIES_COLORS = ['#38bdf8', '#a855f7', '#34d399', '#fbbf24', '#f472b6', '#fb7185', '#60a5fa'];

/** Returnerar temaanpassad serie-palett för diagram beroende på valt tema. */
export function getThemeSeriesColors(themeId = null) {
 if (!themeId) return SERIES_COLORS;
 const theme = getStudioTheme(themeId);
 const v = /** @type {Record<string, string>} */ (theme?.vars || {});
 const rawList = [v.accent, v.accent2, v.vote, v.danger, ...(Array.isArray(theme?.palette) ? theme.palette.map(p => p?.hex) : []), ...SERIES_COLORS];
 const seen = new Set();
 const out = [];
 for (const clr of rawList) {
  const s = String(clr || '').trim();
  if (!s || seen.has(s.toLowerCase())) continue;
  seen.add(s.toLowerCase());
  out.push(s);
 }
 return out.length ? out : SERIES_COLORS;
}

const safeStr = v => (v === null || v === undefined ? '' : String(v));

function clampFinite(val, min, max) {
 const n = Number(val);
 if (!Number.isFinite(n)) return null;
 return Math.max(min, Math.min(max, Math.round(n)));
}

/** Normalisera placering och storlek (overlay/dock, x, y, width, height) för ett Ark-diagram. */
export function normalizeChartLayout(input = {}, existing = null) {
 const placement = input?.placement === 'dock' ? 'dock' : input?.placement === 'overlay' ? 'overlay' : existing?.placement === 'dock' ? 'dock' : 'overlay';
 const width = clampFinite(input?.width, 260, 1100) ?? clampFinite(existing?.width, 260, 1100) ?? ARK_CHART_DEFAULT_WIDTH;
 const height = clampFinite(input?.height, 190, 760) ?? clampFinite(existing?.height, 190, 760) ?? ARK_CHART_DEFAULT_HEIGHT;
 const x =
  input?.x !== undefined && input?.x !== null
   ? clampFinite(input.x, 0, 6000)
   : existing?.x !== undefined && existing?.x !== null
     ? clampFinite(existing.x, 0, 6000)
     : null;
 const y =
  input?.y !== undefined && input?.y !== null
   ? clampFinite(input.y, 0, 12000)
   : existing?.y !== undefined && existing?.y !== null
     ? clampFinite(existing.y, 0, 12000)
     : null;
 return {
  placement,
  width,
  height,
  ...(x !== null ? {x} : {}),
  ...(y !== null ? {y} : {})
 };
}

/** Beräkna en smart standardposition ovanpå bladet intill diagrammets cellområde. */
export function computeDefaultChartFrame(sheet, rangeStr, {colLeft = [], rowTop = [], existingCount = 0} = {}) {
 const offset = Math.max(0, Math.trunc(Number(existingCount) || 0));
 const parsed = rangeStr ? parseRangeRef(rangeStr, sheet?.name) : null;
 if (!parsed) {
  return {
   x: 64 + 24 * offset,
   y: 48 + 24 * offset,
   width: ARK_CHART_DEFAULT_WIDTH,
   height: ARK_CHART_DEFAULT_HEIGHT
  };
 }
 const {start, end} = parsed;
 const colCount = sheet?.colCount || 10;
 const preferBelow = end.col >= Math.max(1, colCount - 2);
 if (preferBelow) {
  const rawX = colLeft[start.col] ?? 44 + start.col * 130;
  const rawY = rowTop[end.row + 1] ?? 28 + (end.row + 1) * 29;
  return {
   x: Math.max(52, Math.round(rawX + 20 * offset)),
   y: Math.round(rawY + 14 + 20 * offset),
   width: ARK_CHART_DEFAULT_WIDTH,
   height: ARK_CHART_DEFAULT_HEIGHT
  };
 }
 const rawX = colLeft[end.col + 1] ?? 44 + (end.col + 1) * 130;
 const rawY = rowTop[start.row] ?? 28 + start.row * 29;
 return {
  x: Math.round(rawX + 16 + 24 * offset),
  y: Math.max(34, Math.round(rawY + 24 * offset)),
  width: ARK_CHART_DEFAULT_WIDTH,
  height: ARK_CHART_DEFAULT_HEIGHT
 };
}

function escSvg(s) {
 return String(s ?? '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');
}

function fmtSvNum(n) {
 if (typeof n !== 'number' || !Number.isFinite(n)) return '';
 return new Intl.NumberFormat('sv-SE', {maximumFractionDigits: 1}).format(n).replace(/\u00a0/g, ' ');
}

/** Härled smart diagramkonfiguration från markerat område (eller omgivande tabell/datablock). */
export function inferChartFromRange(doc, sheetId = null, rangeStr = null, activeCell = {col: 0, row: 0}) {
 const sid = sheetId || doc?.activeSheetId || doc?.sheetOrder?.[0];
 const sheet = doc?.sheets?.[sid];
 if (!sheet) return null;

 let c1 = 0;
 let c2 = 0;
 let r1 = 0;
 let r2 = 0;
 let tableId = null;

 const parsed = rangeStr ? parseRangeRef(rangeStr, sheet.name) : null;
 const isSingle = !parsed || (parsed.start.col === parsed.end.col && parsed.start.row === parsed.end.row);

 if (!isSingle && parsed) {
  c1 = parsed.start.col;
  c2 = parsed.end.col;
  r1 = parsed.start.row;
  r2 = parsed.end.row;
 } else {
  const ac = parsed ? parsed.start : activeCell || {col: 0, row: 0};
  const tbl = findTableAtCell(sheet, ac.col, ac.row);
  if (tbl) {
   const tb = parseTableBounds(tbl, sheet.name);
   if (tb) {
    c1 = tb.c1;
    c2 = tb.c2;
    r1 = tb.r1;
    r2 = tb.r2;
    tableId = tbl.id;
   }
  } else {
   const b = findContiguousDataBounds(sheet, ac.col, ac.row);
   c1 = b.c1;
   c2 = b.c2;
   r1 = b.r1;
   r2 = b.r2;
  }
 }

 const rangeOut = `${cellKey(c1, r1)}:${cellKey(c2, r2)}`;
 const previewChart = {
  range: rangeOut,
  tableId,
  excludeTotals: true
 };
 const dataset = extractChartDataset(doc, sid, previewChart);
 const looksLikeTime = dataset.labels.some(lbl => /^(20\d{2}|q[1-4]|jan|feb|mar|apr|maj|jun|jul|aug|sep|okt|nov|dec|v\.\s?\d+|\d{4}-\d{2})/i.test(lbl));
 /** @type {string} */
 const defaultType = looksLikeTime ? 'line' : 'bar';
 const defaultTitle = dataset.series.length === 1 ? dataset.series[0].name : sheet.tables?.[tableId]?.name || `${sheet.name} (${rangeOut})`;

 return {
  title: defaultTitle,
  type: defaultType,
  range: rangeOut,
  tableId,
  excludeTotals: true,
  showValues: true,
  showLegend: dataset.series.length > 1 || defaultType === 'donut'
 };
}

/** Extrahera etiketter och numeriska serier från utvärderad arbetsbok. */
export function extractChartDataset(doc, sheetId, chart, {themeId = null} = {}) {
 const sid = sheetId || doc?.activeSheetId || doc?.sheetOrder?.[0];
 const sheet = doc?.sheets?.[sid];
 if (!sheet || !chart?.range) return {labels: [], series: [], min: 0, max: 0, sumFirst: 0, isEmpty: true};

 const parsed = parseRangeRef(chart.range, sheet.name);
 if (!parsed) return {labels: [], series: [], min: 0, max: 0, sumFirst: 0, isEmpty: true};

 const wb = evaluateWorkbook(doc);
 const evalCells = wb.sheets?.[sid]?.cells || {};
 const {start, end} = parsed;
 const c1 = start.col;
 const c2 = end.col;
 const r1 = start.row;
 let r2 = end.row;

 // Hoppa över eventuell "Totalt" / "Summering"-rad längst ner så staplar inte snedvrids
 if (chart.excludeTotals !== false && r2 > r1 + 1) {
  const firstLast = safeStr(evalCells[cellKey(c1, r2)]?.display ?? sheet.cells?.[cellKey(c1, r2)]?.raw)
   .trim()
   .toLowerCase();
  if (firstLast === 'totalt' || firstLast === 'summa' || firstLast === 'summering') {
   r2--;
  }
 }

 const hasHeaderRow = r2 > r1;
 const dataStartRow = hasHeaderRow ? r1 + 1 : r1;

 // Identifiera vilka kolumner i [c1..c2] som är numeriska vs etikettkolumn
 const colInfo = [];
 for (let c = c1; c <= c2; c++) {
  let numHits = 0;
  let totalHits = 0;
  for (let r = dataStartRow; r <= r2; r++) {
   const k = cellKey(c, r);
   const rec = evalCells[k];
   const raw = sheet.cells?.[k]?.raw;
   if (rec?.display || raw) totalHits++;
   if (typeof rec?.numeric === 'number' && Number.isFinite(rec.numeric)) {
    numHits++;
   } else if (raw !== undefined) {
    const p = parseNumericInput(rec?.display ?? raw);
    if (p && p.kind !== 'boolean') numHits++;
   }
  }
  const hdrTitle = hasHeaderRow
   ? safeStr(evalCells[cellKey(c, r1)]?.display ?? sheet.cells?.[cellKey(c, r1)]?.raw).trim() || sheet.columns?.[String(c)]?.title || colIndexToLabel(c)
   : sheet.columns?.[String(c)]?.title || colIndexToLabel(c);
  colInfo.push({
   col: c,
   name: hdrTitle,
   isNumeric: totalHits > 0 && numHits >= Math.ceil(totalHits / 2)
  });
 }

 let labelCol = colInfo.find(ci => !ci.isNumeric)?.col ?? null;
 let valueCols = colInfo.filter(ci => ci.isNumeric && ci.col !== labelCol);
 if (valueCols.length === 0 && colInfo.length > 0) {
  // Om alla kolumner är tal eller om bara en kolumn valts, ta sista kolumnen som värdeserie
  if (colInfo.length >= 2) {
   labelCol = colInfo[0].col;
   valueCols = colInfo.slice(1);
  } else {
   valueCols = [colInfo[0]];
  }
 }

 const paletteColors = getThemeSeriesColors(themeId);
 const labels = [];
 const series = valueCols.map((vc, idx) => ({
  name: vc.name,
  color: paletteColors[idx % paletteColors.length],
  values: [],
  cellKeys: []
 }));

 const toNum = (col, row) => {
  const k = cellKey(col, row);
  const rec = evalCells[k];
  if (typeof rec?.numeric === 'number' && Number.isFinite(rec.numeric)) return rec.numeric;
  const p = parseNumericInput(rec?.display ?? sheet.cells?.[k]?.raw ?? '');
  return p && p.kind !== 'boolean' ? p.numeric : 0;
 };

 for (let r = dataStartRow; r <= r2; r++) {
  let rowHasAny = false;
  for (let c = c1; c <= c2; c++) {
   if (safeStr(evalCells[cellKey(c, r)]?.display ?? sheet.cells?.[cellKey(c, r)]?.raw).trim() !== '') {
    rowHasAny = true;
    break;
   }
  }
  if (!rowHasAny) continue;

  const lbl =
   labelCol !== null ? safeStr(evalCells[cellKey(labelCol, r)]?.display ?? sheet.cells?.[cellKey(labelCol, r)]?.raw).trim() || `Rad ${r + 1}` : `Rad ${r + 1}`;
  labels.push(lbl);
  valueCols.forEach((vc, idx) => {
   series[idx].values.push(toNum(vc.col, r));
   series[idx].cellKeys.push(cellKey(vc.col, r));
  });
 }

 const allVals = series.flatMap(s => s.values);
 const min = allVals.length ? Math.min(0, ...allVals) : 0;
 const max = allVals.length ? Math.max(0, ...allVals) : 0;
 const sumFirst = series[0]?.values?.reduce((a, b) => a + b, 0) ?? 0;

 return {
  sheetId: sid,
  labels,
  series,
  min,
  max,
  sumFirst,
  isEmpty: labels.length === 0 || series.length === 0
 };
}

/** Rendera ren, kontraststark SVG för 5 diagramtyper (`bar`, `hbar`, `line`, `area`, `donut`). */
export function renderChartSvg(
 dataset,
 {type = 'bar', width = 520, height = 220, showValues = true, themeMode = 'dark', themeId = null, interactive = false} = {}
) {
 if (!dataset || dataset.isEmpty) {
  return `<svg viewBox="0 0 ${width} ${height}" class="a-chart-svg" role="img" aria-label="Tomt diagram"><text x="${width / 2}" y="${height / 2}" text-anchor="middle" fill="currentColor" opacity="0.55" font-size="12">Markera rader med siffror för att rita diagram</text></svg>`;
 }

 const theme = themeId ? getStudioTheme(themeId) : null;
 const inkColor = theme?.vars?.ink || (themeMode === 'light' ? '#0f172a' : '#e2e8f0');
 const mutedColor = theme?.vars?.muted || (themeMode === 'light' ? '#475569' : '#94a3b8');
 const gridColor = theme?.vars?.line || (themeMode === 'light' ? 'rgba(15,23,42,0.1)' : 'rgba(148,163,184,0.16)');
 const slicePalette = getThemeSeriesColors(themeId);

 const {labels, series, min, max} = dataset;

 if (type === 'donut') {
  const s0 = series[0];
  const items = labels.map((lbl, i) => ({lbl, val: Math.max(0, s0.values[i] || 0), color: slicePalette[i % slicePalette.length]})).filter(x => x.val > 0);
  const total = items.reduce((a, b) => a + b.val, 0);
  if (total <= 0) {
   return `<svg viewBox="0 0 ${width} ${height}" class="a-chart-svg"><text x="${width / 2}" y="${height / 2}" text-anchor="middle" fill="${mutedColor}" font-size="12">Inga positiva värden för cirkeldiagram</text></svg>`;
  }
  const cx = Math.round(width * 0.32);
  const cy = Math.round(height * 0.5);
  const rOut = Math.min(cx - 16, cy - 14);
  const rIn = Math.round(rOut * 0.56);
  let startAngle = -Math.PI / 2;
  const paths = [];
  items.forEach(it => {
   const slice = (it.val / total) * Math.PI * 2;
   const endAngle = startAngle + slice;
   const large = slice > Math.PI ? 1 : 0;
   const x1 = cx + rOut * Math.cos(startAngle);
   const y1 = cy + rOut * Math.sin(startAngle);
   const x2 = cx + rOut * Math.cos(endAngle);
   const y2 = cy + rOut * Math.sin(endAngle);
   const x3 = cx + rIn * Math.cos(endAngle);
   const y3 = cy + rIn * Math.sin(endAngle);
   const x4 = cx + rIn * Math.cos(startAngle);
   const y4 = cy + rIn * Math.sin(startAngle);
   const pct = Math.round((it.val / total) * 100);
   if (items.length === 1) {
    paths.push(
     `<circle cx="${cx}" cy="${cy}" r="${(rOut + rIn) / 2}" fill="none" stroke="${it.color}" stroke-width="${rOut - rIn}"><title>${escSvg(it.lbl)}: ${escSvg(fmtSvNum(it.val))} (100%)</title></circle>`
    );
   } else {
    paths.push(
     `<path d="M ${x1.toFixed(1)} ${y1.toFixed(1)} A ${rOut} ${rOut} 0 ${large} 1 ${x2.toFixed(1)} ${y2.toFixed(1)} L ${x3.toFixed(1)} ${y3.toFixed(1)} A ${rIn} ${rIn} 0 ${large} 0 ${x4.toFixed(1)} ${y4.toFixed(1)} Z" fill="${it.color}"><title>${escSvg(it.lbl)}: ${escSvg(fmtSvNum(it.val))} (${pct}%)</title></path>`
    );
   }
   startAngle = endAngle;
  });

  const legX = Math.round(width * 0.6);
  const legendItems = items.slice(0, 7).map((it, idx) => {
   const ly = 26 + idx * 24;
   const pct = Math.round((it.val / total) * 100);
   const shortLbl = it.lbl.length > 18 ? `${it.lbl.slice(0, 17)}…` : it.lbl;
   return `<rect x="${legX}" y="${ly - 9}" width="10" height="10" rx="2" fill="${it.color}"/><text x="${legX + 16}" y="${ly}" fill="${inkColor}" font-size="11">${escSvg(shortLbl)} (${pct}%)</text>`;
  });

  return `<svg viewBox="0 0 ${width} ${height}" class="a-chart-svg" role="img" aria-label="Cirkeldiagram">${paths.join('')}<text x="${cx}" y="${cy - 4}" text-anchor="middle" fill="${mutedColor}" font-size="10">TOTALT</text><text x="${cx}" y="${cy + 13}" text-anchor="middle" fill="${inkColor}" font-weight="700" font-size="13">${escSvg(fmtSvNum(total))}</text>${legendItems.join('')}</svg>`;
 }

 if (type === 'hbar') {
  const padL = 112;
  const padR = 54;
  const padT = 14;
  const padB = 18;
  const plotW = Math.max(80, width - padL - padR);
  const plotH = Math.max(60, height - padT - padB);
  const span = Math.max(1e-6, max - min);
  const s0 = series[0];
  const barH = Math.max(6, Math.min(24, (plotH / Math.max(1, labels.length)) * 0.66));
  const rowStep = plotH / Math.max(1, labels.length);
  const items = labels.map((lbl, i) => {
   const val = s0.values[i] || 0;
   const ck = s0.cellKeys?.[i] || '';
   const y = padT + i * rowStep + (rowStep - barH) / 2;
   const w = Math.max(2, (Math.max(0, val) / span) * plotW);
   const shortLbl = lbl.length > 14 ? `${lbl.slice(0, 13)}…` : lbl;
   const dragAttrs =
    interactive && ck
     ? ` class="a-chart-drag-pt" data-pt-key="${escSvg(ck)}" data-pt-series="0" data-pt-index="${i}" data-pt-label="${escSvg(lbl)}" data-pt-series-name="${escSvg(s0.name || '')}" data-pt-val="${val}"`
     : '';
   return `<text x="${padL - 8}" y="${(y + barH * 0.72).toFixed(1)}" text-anchor="end" fill="${mutedColor}" font-size="11">${escSvg(shortLbl)}</text><rect${dragAttrs} x="${padL}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${barH.toFixed(1)}" rx="2" fill="${s0.color}"><title>${escSvg(lbl)}: ${escSvg(fmtSvNum(val))}</title></rect>${showValues ? `<text x="${(padL + w + 5).toFixed(1)}" y="${(y + barH * 0.72).toFixed(1)}" fill="${inkColor}" font-size="10.5">${escSvg(fmtSvNum(val))}</text>` : ''}`;
  });
  return `<svg viewBox="0 0 ${width} ${height}" class="a-chart-svg" role="img" aria-label="Liggande stapeldiagram" data-chart-type="hbar" data-plot-pad-l="${padL}" data-plot-pad-t="${padT}" data-plot-w="${plotW}" data-plot-h="${plotH}" data-plot-min="0" data-plot-max="${span}" data-svg-w="${width}" data-svg-h="${height}">${items.join('')}</svg>`;
 }

 // Stapel, Linje & Yta
 const padL = 48;
 const padR = 16;
 const padT = 18;
 const padB = 34;
 const plotW = Math.max(100, width - padL - padR);
 const plotH = Math.max(60, height - padT - padB);
 const rangeSpan = max === min ? Math.max(1, Math.abs(max) || 1) : max - min;
 const plotMin = max - rangeSpan;
 const plotMax = max;
 const yFor = v => padT + ((max - v) / rangeSpan) * plotH;
 const zeroY = yFor(0);

 const parts = [];
 // Rutnätslinjer
 for (let t = 0; t <= 3; t++) {
  const val = min + (rangeSpan * t) / 3;
  const yy = yFor(val);
  parts.push(`<line x1="${padL}" y1="${yy.toFixed(1)}" x2="${width - padR}" y2="${yy.toFixed(1)}" stroke="${gridColor}" stroke-width="1"/>`);
  parts.push(`<text x="${padL - 6}" y="${(yy + 3.5).toFixed(1)}" text-anchor="end" fill="${mutedColor}" font-size="10">${escSvg(fmtSvNum(val))}</text>`);
 }

 const count = labels.length;
 const stepX = plotW / Math.max(1, count);

 if (type === 'bar') {
  const groupW = Math.max(10, stepX * 0.72);
  const bw = Math.max(4, groupW / Math.max(1, series.length) - 2);
  series.forEach((s, si) => {
   labels.forEach((lbl, li) => {
    const val = s.values[li] || 0;
    const ck = s.cellKeys?.[li] || '';
    const x = padL + li * stepX + (stepX - groupW) / 2 + si * (bw + 2);
    const vy = yFor(val);
    const topY = Math.min(vy, zeroY);
    const h = Math.max(2, Math.abs(vy - zeroY));
    const dragAttrs =
     interactive && ck
      ? ` class="a-chart-drag-pt" data-pt-key="${escSvg(ck)}" data-pt-series="${si}" data-pt-index="${li}" data-pt-label="${escSvg(lbl)}" data-pt-series-name="${escSvg(s.name || '')}" data-pt-val="${val}"`
      : '';
    parts.push(
     `<rect${dragAttrs} x="${x.toFixed(1)}" y="${topY.toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" rx="2" fill="${s.color}"><title>${escSvg(lbl)} · ${escSvg(s.name)}: ${escSvg(fmtSvNum(val))}</title></rect>`
    );
    if (showValues && series.length <= 2 && labels.length <= 10) {
     parts.push(
      `<text x="${(x + bw / 2).toFixed(1)}" y="${(topY - 4).toFixed(1)}" text-anchor="middle" fill="${inkColor}" font-size="9.5">${escSvg(fmtSvNum(val))}</text>`
     );
    }
   });
  });
 } else {
  series.forEach((s, si) => {
   const pts = labels.map((lbl, li) => {
    const x = count === 1 ? padL + plotW / 2 : padL + (li / (count - 1)) * plotW;
    const y = yFor(s.values[li] || 0);
    return {x, y, val: s.values[li] || 0, lbl, li, ck: s.cellKeys?.[li] || ''};
   });
   const polyPts = pts.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
   if (type === 'area' && pts.length >= 2) {
    const areaD = `M ${pts[0].x.toFixed(1)} ${zeroY.toFixed(1)} ${pts.map(p => `L ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ')} L ${pts[pts.length - 1].x.toFixed(1)} ${zeroY.toFixed(1)} Z`;
    parts.push(`<path d="${areaD}" fill="${s.color}" fill-opacity="0.2"/>`);
   }
   if (pts.length >= 2) {
    parts.push(`<polyline fill="none" stroke="${s.color}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round" points="${polyPts}"/>`);
   }
   pts.forEach(p => {
    parts.push(
     `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="3.6" fill="${s.color}"><title>${escSvg(p.lbl)} · ${escSvg(s.name)}: ${escSvg(fmtSvNum(p.val))}</title></circle>`
    );
    if (interactive && p.ck) {
     parts.push(
      `<circle class="a-chart-drag-pt is-hit" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="11" fill="transparent" data-pt-key="${escSvg(p.ck)}" data-pt-series="${si}" data-pt-index="${p.li}" data-pt-label="${escSvg(p.lbl)}" data-pt-series-name="${escSvg(s.name || '')}" data-pt-val="${p.val}"><title>${escSvg(p.lbl)} · ${escSvg(s.name)}: ${escSvg(fmtSvNum(p.val))} (dra för att ändra)</title></circle>`
     );
    }
    if (showValues && series.length === 1 && labels.length <= 12) {
     parts.push(
      `<text x="${p.x.toFixed(1)}" y="${(p.y - 7).toFixed(1)}" text-anchor="middle" fill="${inkColor}" font-size="9.5">${escSvg(fmtSvNum(p.val))}</text>`
     );
    }
   });
  });
 }

 // X-etiketter
 const maxLabels = Math.max(2, Math.floor(plotW / 64));
 const skipEvery = Math.max(1, Math.ceil(count / maxLabels));
 labels.forEach((lbl, li) => {
  if (li % skipEvery !== 0 && li !== count - 1) return;
  const x = type === 'bar' ? padL + li * stepX + stepX / 2 : count === 1 ? padL + plotW / 2 : padL + (li / (count - 1)) * plotW;
  const shortLbl = lbl.length > 12 ? `${lbl.slice(0, 11)}…` : lbl;
  parts.push(`<text x="${x.toFixed(1)}" y="${height - 10}" text-anchor="middle" fill="${mutedColor}" font-size="10">${escSvg(shortLbl)}</text>`);
 });

 return `<svg viewBox="0 0 ${width} ${height}" class="a-chart-svg" role="img" aria-label="Diagram" data-chart-type="${escSvg(type)}" data-plot-pad-l="${padL}" data-plot-pad-t="${padT}" data-plot-w="${plotW}" data-plot-h="${plotH}" data-plot-min="${plotMin}" data-plot-max="${plotMax}" data-svg-w="${width}" data-svg-h="${height}">${parts.join('')}</svg>`;
}
