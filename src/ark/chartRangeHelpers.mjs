// Hjälpare för dockade diagramstorlekar, kolumninspektion och extra dataserier i Concept | Ark.

import {cellKey, colIndexToLabel, evaluateWorkbook, parseNumericInput, parseRangeRef} from './formula.mjs';
import {findTableAtCell} from './tables.mjs';

export const ARK_CHART_DEFAULT_WIDTH = 440;
export const ARK_CHART_DEFAULT_HEIGHT = 270;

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
 return {placement, width, height, ...(x !== null ? {x} : {}), ...(y !== null ? {y} : {})};
}

/** Beräkna en smart standardposition ovanpå bladet intill diagrammets cellområde. */
export function computeDefaultChartFrame(sheet, rangeStr, {colLeft = [], rowTop = [], existingCount = 0} = {}) {
 const offset = Math.max(0, Math.trunc(Number(existingCount) || 0));
 const parsed = rangeStr ? parseRangeRef(rangeStr, sheet?.name) : null;
 if (!parsed) {
  return {x: 64 + 24 * offset, y: 48 + 24 * offset, width: ARK_CHART_DEFAULT_WIDTH, height: ARK_CHART_DEFAULT_HEIGHT};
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

/** Beräknar låsta SVG-mått för paneldiagram så de aldrig zoomar in förbi fönsterhöjd. */
export function computeDockChartSvgSize({dockHeight = 220, containerWidth = 960, chartCount = 1, isWide = false, isPicking = false, hasLegend = false} = {}) {
 const clampedDockH = Math.max(160, Math.min(520, Math.round(Number(dockHeight) || 220)));
 const count = Math.max(1, Math.trunc(Number(chartCount) || 1));
 const vw = Math.max(340, Math.round(Number(containerWidth) || 960));
 const bodyHeight = Math.max(108, clampedDockH - 54 - (hasLegend ? 22 : 0) - (isPicking ? 72 : 0));
 const singleCapW = Math.min(Math.max(340, vw - 28), 760);
 const cols = isWide ? 1 : Math.max(1, Math.min(count, Math.floor((vw - 20) / 360)));
 const cardW = count === 1 && !isWide ? singleCapW : Math.floor((vw - 20 - (cols - 1) * 8) / cols);
 return {
  dockHeight: clampedDockH,
  bodyHeight,
  width: Math.max(300, Math.min(1100, cardW - 24)),
  height: bodyHeight
 };
}

/** Extraherar kolumninformation och smarta standardval för diagramurval i ett blad eller en tabell. */
export function inspectChartRangeColumns(doc, sheetId, rangeStr, {excludeTotals = true} = {}) {
 const sid = sheetId || doc?.activeSheetId || doc?.sheetOrder?.[0];
 const sheet = doc?.sheets?.[sid];
 const parsed = sheet && rangeStr ? parseRangeRef(rangeStr, sheet.name) : null;
 if (!sheet || !parsed) {
  return {bounds: null, table: null, hasHeaderRow: false, hasTotalsRow: false, columns: [], defaultLabelCol: null, defaultValueCols: []};
 }
 const wb = evaluateWorkbook(doc);
 const evalCells = wb.sheets?.[sid]?.cells || {};
 const {start, end} = parsed;
 const c1 = start.col;
 const c2 = end.col;
 const r1 = start.row;
 let r2 = end.row;
 let hasTotalsRow = false;
 if (r2 > r1 + 1) {
  const firstLast = safeStr(evalCells[cellKey(c1, r2)]?.display ?? sheet.cells?.[cellKey(c1, r2)]?.raw)
   .trim()
   .toLowerCase();
  if (firstLast === 'totalt' || firstLast === 'summa' || firstLast === 'summering') {
   hasTotalsRow = true;
   if (excludeTotals) r2--;
  }
 }
 const hasHeaderRow = r2 > r1;
 const dataStartRow = hasHeaderRow ? r1 + 1 : r1;
 const columns = [];
 for (let c = c1; c <= c2; c++) {
  let numHits = 0;
  let totalHits = 0;
  let sampleValue = '';
  for (let r = dataStartRow; r <= r2; r++) {
   const k = cellKey(c, r);
   const rec = evalCells[k];
   const raw = sheet.cells?.[k]?.raw;
   const disp = safeStr(rec?.display ?? raw).trim();
   if (disp) {
    totalHits++;
    if (!sampleValue) sampleValue = disp;
   }
   if (typeof rec?.numeric === 'number' && Number.isFinite(rec.numeric)) {
    numHits++;
   } else if (raw !== undefined) {
    const p = parseNumericInput(rec?.display ?? raw);
    if (p && p.kind !== 'boolean') numHits++;
   }
  }
  const colLetter = colIndexToLabel(c);
  const hdrTitle = hasHeaderRow
   ? safeStr(evalCells[cellKey(c, r1)]?.display ?? sheet.cells?.[cellKey(c, r1)]?.raw).trim() || sheet.columns?.[String(c)]?.title || colLetter
   : sheet.columns?.[String(c)]?.title || colLetter;
  columns.push({
   col: c,
   colLetter,
   name: hdrTitle,
   isNumeric: totalHits > 0 && numHits >= Math.ceil(totalHits / 2),
   sampleValue
  });
 }
 let defaultLabelCol = columns.find(ci => !ci.isNumeric)?.col ?? null;
 let valueCols = columns.filter(ci => ci.isNumeric && ci.col !== defaultLabelCol);
 if (valueCols.length === 0 && columns.length > 0) {
  if (columns.length >= 2) {
   defaultLabelCol = columns[0].col;
   valueCols = columns.slice(1);
  } else {
   valueCols = [columns[0]];
  }
 }
 const table = findTableAtCell(sheet, c1, r1) || null;
 return {
  bounds: {c1, c2, r1, r2: end.row, dataEndRow: r2},
  table,
  hasHeaderRow,
  hasTotalsRow,
  columns,
  defaultLabelCol,
  defaultValueCols: valueCols.map(vc => vc.col)
 };
}

/** Lägger till extra enskilda punkter eller dataserier från `chart.extraSeries`. */
export function applyChartExtraSeries({labels, series, extras, sheet, evalCells, toNum, paletteColors}) {
 if (!Array.isArray(extras) || !extras.length) return;
 for (const extra of extras) {
  if (!extra) continue;
  if (extra.kind === 'point' && typeof extra.value === 'number' && Number.isFinite(extra.value)) {
   const ptLabel = safeStr(extra.label).trim() || `Värde ${labels.length + 1}`;
   if (series.length === 0) {
    series.push({
     name: 'Värden',
     color: paletteColors[0],
     values: Array(labels.length).fill(0),
     cellKeys: Array(labels.length).fill('')
    });
   }
   labels.push(ptLabel);
   series.forEach((sr, sIdx) => {
    sr.values.push(sIdx === 0 ? extra.value : 0);
    sr.cellKeys.push('');
   });
   continue;
  }
  const refInput = extra.range || extra.cell || '';
  const extraRef = refInput ? parseRangeRef(refInput, sheet.name) : null;
  if (!extraRef) continue;
  const es = extraRef.start;
  const ee = extraRef.end;
  const isSingle = es.col === ee.col && es.row === ee.row;
  if (extra.kind === 'point' || isSingle) {
   const pointKey = cellKey(es.col, es.row);
   const leftText = es.col > 0 ? safeStr(evalCells[cellKey(es.col - 1, es.row)]?.display ?? sheet.cells?.[cellKey(es.col - 1, es.row)]?.raw).trim() : '';
   const topText = es.row > 0 ? safeStr(evalCells[cellKey(es.col, es.row - 1)]?.display ?? sheet.cells?.[cellKey(es.col, es.row - 1)]?.raw).trim() : '';
   const ptLabel = safeStr(extra.label).trim() || (leftText && !parseNumericInput(leftText) ? leftText : topText || pointKey);
   const val = toNum(es.col, es.row);
   if (series.length === 0) {
    series.push({
     name: 'Värden',
     color: paletteColors[0],
     values: Array(labels.length).fill(0),
     cellKeys: Array(labels.length).fill('')
    });
   }
   labels.push(ptLabel);
   series.forEach((sr, sIdx) => {
    sr.values.push(sIdx === 0 ? val : 0);
    sr.cellKeys.push(sIdx === 0 ? pointKey : '');
   });
  } else {
   const isVertical = ee.col === es.col;
   const coords = [];
   if (isVertical) {
    for (let r = es.row; r <= ee.row; r++) coords.push({col: es.col, row: r});
   } else {
    for (let c = es.col; c <= ee.col; c++) coords.push({col: c, row: es.row});
   }
   if (!coords.length) continue;
   const firstCoord = coords[0];
   const firstRec = evalCells[cellKey(firstCoord.col, firstCoord.row)];
   const firstRaw = sheet.cells?.[cellKey(firstCoord.col, firstCoord.row)]?.raw;
   const firstIsHeader = coords.length > 1 && typeof firstRec?.numeric !== 'number' && !parseNumericInput(firstRec?.display ?? firstRaw ?? '');
   const dataCoords = firstIsHeader ? coords.slice(1) : coords;
   const seriesName =
    safeStr(extra.label).trim() || (firstIsHeader ? safeStr(firstRec?.display ?? firstRaw).trim() : sheet.columns?.[String(es.col)]?.title || extra.range);
   const vals = dataCoords.map(pt => toNum(pt.col, pt.row));
   const keys = dataCoords.map(pt => cellKey(pt.col, pt.row));
   while (labels.length < vals.length) labels.push(`Rad ${labels.length + 1}`);
   const paddedVals = labels.map((_, idx) => vals[idx] ?? 0);
   const paddedKeys = labels.map((_, idx) => keys[idx] ?? '');
   series.push({
    name: seriesName || `Serie ${series.length + 1}`,
    color: paletteColors[series.length % paletteColors.length],
    values: paddedVals,
    cellKeys: paddedKeys
   });
  }
 }
}
