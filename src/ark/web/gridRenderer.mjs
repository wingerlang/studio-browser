// Rutnäts-, cell- och tabellrendering (rena HTML-strängsbyggare) för Concept | Ark.

import {renderRichConceptHtml} from '../../suite/conceptChips.mjs';
import {renderItemMetaBadgesHtml} from '../../suite/itemMetaBar.mjs';
import {escHtml, pickReadableInk, resolveColorTone, toolShortName} from '../../suite/tokens.mjs';
import {isFormulaRaw} from '../calcRows.mjs';
import {resolveCellConditionalStyle} from '../formatRules.mjs';
import {cellKey, colIndexToLabel, parseNumericInput, parseRangeRef} from '../formula.mjs';
import {findMergeAt, isMergeOrigin} from '../merges.mjs';
import {formatCompactProbNumber, renderMiniDistributionSvg} from '../probabilistic.mjs';
import {formatDiffBadge} from '../scenarios.mjs';
import {findTableAtCell, parseTableBounds} from '../tables.mjs';
import {classifyCellLayerKind} from '../viewLayers.mjs';
import {renderChartsOnlyStageHtml, renderOverlayChartsHtml} from './chartRenderer.mjs';

const safeStr = v => (v === null || v === undefined ? '' : String(v));

export const COL_TYPE_LABELS = {
 text: 'Text',
 number: 'Tal',
 currency: 'Valuta',
 percent: 'Procent',
 probabilistic: 'Osäkerhet',
 date: 'Datum',
 checkbox: 'Kryssruta',
 status: 'Status',
 person: 'Person',
 progress: 'Framsteg'
};

/** Renderar inre HTML-innehåll för en enskild cell (redigerare, kryssruta, status, chip eller formel). */
export function renderCellInner(
 host,
 sheet,
 colIdx,
 rowIdx,
 key,
 evalCells,
 themeId,
 databarPct = 0,
 condStyle = null,
 databarAxis = 'col',
 showFormulaRaw = false,
 probDist = null
) {
 const cell = sheet.cells?.[key];
 const rec = evalCells[key];
 const colMeta = sheet.columns?.[String(colIdx)] || {};
 const colType = colMeta.type || 'text';
 const isEditing = host.editingKey === key;

 if (isEditing) {
  const rowH = sheet.rowHeights?.[String(rowIdx)] || 29;
  const draftStr = safeStr(host.editingDraft);
  const draftLines = draftStr.split('\n').length;
  const useMultiLine = rowH > 36 || draftStr.includes('\n');
  if (useMultiLine) {
   const editorH = Math.max(rowH + 2, draftLines * 19 + 14);
   return `<textarea class="a-cell-editor is-multiline" style="height:${editorH}px" aria-label="Redigera ${escHtml(key)}">${escHtml(host.editingDraft)}</textarea>`;
  }
  return `<input type="text" class="a-cell-editor" value="${escHtml(host.editingDraft)}" aria-label="Redigera ${escHtml(key)}">`;
 }

 const barHtml = databarPct > 0 ? `<span class="a-databar${databarAxis === 'row' ? ' is-row-bar' : ''}" style="width:${databarPct}%"></span>` : '';
 const kpiBadge = cell?.kpi ? '<span class="a-kpi-dot" title="KPI-cell (visas i Magic Finder & rapport)">★</span>' : '';
 const liveSourceLabel = cell?.liveRef
  ? [toolShortName(cell.liveRef.sourceTool) || cell.liveRef.sourceTool, cell.liveRef.sourceTitle].filter(Boolean).join(' · ')
  : '';
 const liveBadge = cell?.liveRef
  ? `<button type="button" class="a-live-badge" data-live-jump="${escHtml(key)}" title="⚡ Live-länkad från ${escHtml(liveSourceLabel || 'källa')} — klicka för att öppna källan">⚡ LIVE</button>`
  : '';
 if (showFormulaRaw && isFormulaRaw(cell?.raw)) {
  const resolvedBgRaw = cell?.bg ? resolveColorTone(cell.bg, themeId) : condStyle?.bgHex || '';
  const textColorRaw = resolvedBgRaw ? pickReadableInk(resolvedBgRaw) : '';
  const spanStyleRaw = textColorRaw ? ` style="color:${escHtml(textColorRaw)}"` : '';
  return `${barHtml}${kpiBadge}${liveBadge}<span class="a-cell-text is-formula-raw"${spanStyleRaw}>${escHtml(cell.raw)}</span>`;
 }
 const isFrozenRow = (sheet.frozenRows || 0) > 0 && rowIdx < sheet.frozenRows;
 const rawTrim = safeStr(cell?.raw).trim();
 const isBoolOrEmpty = rawTrim === '' || /^(true|false|1|0|sant|falskt|ja|nej)$/i.test(rawTrim);

 if (colType === 'checkbox' && !isFrozenRow && (rowIdx > 0 || isBoolOrEmpty)) {
  const checked = rec?.value === true || /^(true|1|sant|ja)$/i.test(rawTrim);
  return `${barHtml}${kpiBadge}${liveBadge}<input type="checkbox" class="a-chk" data-chk-key="${escHtml(key)}" ${checked ? 'checked' : ''} ${host.isTimeTraveling() ? 'disabled' : ''} aria-label="Kryssruta ${escHtml(key)}">`;
 }

 if (!cell && !rec?.display) return '';
 if (rec?.error) {
  return `${barHtml}${kpiBadge}${liveBadge}<span class="a-cell-text">${escHtml(rec.error)}</span>`;
 }

 if (!isFrozenRow && (rowIdx > 0 || !sheet.frozenRows)) {
  if (colType === 'status' && rec?.display) {
   const low = rec.display.toLowerCase();
   return `${barHtml}${kpiBadge}${liveBadge}<button type="button" class="a-status-pill" data-status-key="${escHtml(key)}" data-status="${escHtml(low)}">${escHtml(rec.display)}</button>`;
  }
  if (colType === 'progress' && (typeof rec?.value === 'number' || parseNumericInput(rec?.display))) {
   const num = typeof rec?.value === 'number' ? rec.value : parseNumericInput(rec?.display)?.numeric || 0;
   const pct = Math.max(0, Math.min(100, Math.round(num)));
   return `${kpiBadge}${liveBadge}<div class="a-progress"><div class="a-progress-track"><div class="a-progress-fill" style="width:${pct}%"></div></div><span class="a-progress-val">${pct}%</span></div>`;
  }
 }

 const resolvedBg = cell?.bg ? resolveColorTone(cell.bg, themeId) : condStyle?.bgHex || '';
 const textColor = resolvedBg ? pickReadableInk(resolvedBg) : '';
 const spanStyle = textColor ? ` style="color:${escHtml(textColor)}"` : '';
 const isSmartCell = Boolean(rec?.isSmartObject || rec?.isDice);
 const dispText = isSmartCell ? rawTrim : safeStr(rec?.display ?? cell?.raw ?? '');
 if (probDist && !isFrozenRow) {
  const p10Str = formatCompactProbNumber(probDist.p10, probDist.unit);
  const p90Str = formatCompactProbNumber(probDist.p90, probDist.unit);
  const tip = `P10 ${p10Str} · Median ${formatCompactProbNumber(probDist.p50, probDist.unit)} · P90 ${p90Str} — klicka för fördelning & känslighet`;
  return `${barHtml}${kpiBadge}${liveBadge}<div class="a-prob-cell"><span class="a-cell-text"${spanStyle}>${escHtml(dispText)}</span><button type="button" class="a-prob-chip" data-prob-inspect="${escHtml(key)}" title="${escHtml(tip)}">${renderMiniDistributionSvg(probDist)}<span class="a-prob-range">${escHtml(p10Str)}–${escHtml(p90Str)}</span></button></div>`;
 }
 const widgetScope = `${sheet.id}:${key}`;
 const hasChipToken =
  !String(cell?.raw || '').startsWith('=') &&
  (isSmartCell || /\[\[(?:ref|link|img|timer|status|poll|countdown|pick|progress|qr):|\[@[A-Za-zÅÄÖåäö_]|\{\{|(?:^|[\s(])@[A-Za-zÅÄÖåäö_]/i.test(dispText));
 const innerTextHtml = hasChipToken
  ? renderRichConceptHtml(dispText, {
     catalog: host._graphCatalog,
     allowUnmatchedMention: true,
     widgetScope,
     getWidgetState: id => host.getWidgetStateValue(id),
     getRoomTimer: id => host.getRoomTimerValue(id),
     getRoomContext: () => host.getRoomContextValue()
    })
  : escHtml(dispText);
 return `${barHtml}${kpiBadge}${liveBadge}<span class="a-cell-text"${hasChipToken ? ` data-widget-scope="${escHtml(widgetScope)}"` : ''}${spanStyle}>${innerTextHtml}</span>`;
}

function computeGridMetrics(sheet, evalCells, scale) {
 const colHdrH = Math.round(28 * scale);
 const rowHdrW = Math.round(44 * scale);
 const colAddW = Math.round(34 * scale);
 const tableFontPx = Math.round(13 * scale * 10) / 10;
 const colCount = sheet?.colCount || 10;
 const rowCount = sheet?.rowCount || 25;
 const colWidths = Array.from({length: colCount}, (_, c) => Math.round((sheet?.columns?.[String(c)]?.width || 130) * scale));
 const tableWidthPx = rowHdrW + colWidths.reduce((sum, w) => sum + w, 0) + colAddW;
 const colLeft = [rowHdrW];
 for (let c = 0; c < colCount; c++) colLeft.push(colLeft[c] + colWidths[c]);
 const merges = Array.isArray(sheet?.merges) ? sheet.merges : [];
 const logicalRowHeights = Array.from({length: rowCount}, (_, r) => {
  const rawH = Number(sheet?.rowHeights?.[String(r)]);
  if (Number.isFinite(rawH) && rawH > 0) return Math.max(24, Math.min(360, Math.round(rawH)));
  let maxLines = 1;
  for (let c = 0; c < colCount; c++) {
   const merge = findMergeAt(merges, c, r);
   if (merge && !isMergeOrigin(merge, c, r)) continue;
   const k = cellKey(c, r);
   const disp = safeStr(evalCells[k]?.display ?? sheet?.cells?.[k]?.raw);
   if (disp.includes('\n')) maxLines = Math.max(maxLines, disp.split('\n').length);
  }
  return maxLines > 1 ? Math.min(360, Math.max(29, maxLines * 19 + 10)) : 29;
 });
 const rowHeights = logicalRowHeights.map(h => Math.round(h * scale));
 const rowTop = [colHdrH];
 for (let r = 0; r < rowCount; r++) rowTop.push(rowTop[r] + rowHeights[r]);
 return {
  colHdrH,
  rowHdrW,
  colAddW,
  tableFontPx,
  colCount,
  rowCount,
  colWidths,
  tableWidthPx,
  colLeft,
  merges,
  logicalRowHeights,
  rowHeights,
  rowTop
 };
}

function computeDatabarMaxima(sheet, evalCells, colCount, rowCount, frozenRows, frozenCols) {
 const colMaxAbs = {};
 for (let c = 0; c < colCount; c++) {
  if (!sheet?.columns?.[String(c)]?.databar) continue;
  let maxAbs = 0;
  for (let r = frozenRows; r < rowCount; r++) {
   const rec = evalCells[cellKey(c, r)];
   if (typeof rec?.numeric === 'number' && Number.isFinite(rec.numeric)) maxAbs = Math.max(maxAbs, Math.abs(rec.numeric));
  }
  if (maxAbs > 0) colMaxAbs[c] = maxAbs;
 }
 const rowMaxAbs = {};
 for (const [rKey, dbSpec] of Object.entries(sheet?.rowDatabars || {})) {
  const r = Math.trunc(Number(rKey));
  if (!Number.isInteger(r) || r < 0 || r >= rowCount || !dbSpec) continue;
  const sc = typeof dbSpec === 'object' ? Math.max(0, Math.trunc(Number(dbSpec.c1) || 0)) : frozenCols;
  const ec = typeof dbSpec === 'object' ? Math.min(colCount - 1, Math.trunc(Number(dbSpec.c2) ?? colCount - 1)) : colCount - 1;
  let maxAbs = 0;
  for (let c = sc; c <= ec; c++) {
   const rec = evalCells[cellKey(c, r)];
   if (typeof rec?.numeric === 'number' && Number.isFinite(rec.numeric)) maxAbs = Math.max(maxAbs, Math.abs(rec.numeric));
  }
  if (maxAbs > 0) rowMaxAbs[r] = {maxAbs, c1: sc, c2: ec};
 }
 return {colMaxAbs, rowMaxAbs};
}

/** Renderar hela rutnätscontainern (.a-grid-wrap) inklusive frysreglage, celler och överläggsdiagram. */
export function renderGridStageHtml(host, ctx) {
 const {
  sheet,
  themeId,
  evalCells,
  unitAnalysis,
  formulaAnalysis,
  calcHiddenRows,
  effectiveCalc,
  viewLayers,
  scenarioDiff,
  selectedTbl,
  activeKey,
  c2,
  r2,
  isReadOnlyTimeline,
  frozenRows,
  frozenCols,
  gsTargetKey,
  gsByKey,
  scale
 } = ctx;
 const m = computeGridMetrics(sheet, evalCells, scale);
 const {colMaxAbs, rowMaxAbs} = computeDatabarMaxima(sheet, evalCells, m.colCount, m.rowCount, frozenRows, frozenCols);
 const bottomRightKey = cellKey(c2, r2);
 const hlChartId = host.editingChartRangeId || host.selectedChartId;
 const hlChart = hlChartId ? sheet?.charts?.[hlChartId] : null;
 const hlChartBounds =
  hlChart?.range && (!hlChart.placement || hlChart.placement === 'overlay' || host.editingChartRangeId === hlChart.id)
   ? parseRangeRef(hlChart.range, sheet.name)
   : null;

 const colHeadersHtml = Array.from({length: m.colCount}, (_, c) => {
  const meta = sheet.columns?.[String(c)] || {};
  const width = m.colWidths[c];
  const lbl = colIndexToLabel(c);
  const rawTitle = safeStr(meta.title).trim();
  const customName = rawTitle && rawTitle !== lbl ? rawTitle : '';
  const isRenaming = host.editingColHeader === c;
  const typeBadge = meta.type && meta.type !== 'text' ? `<span class="a-col-type">${escHtml(COL_TYPE_LABELS[meta.type] || meta.type)}</span>` : '';
  const sortInd =
   sheet.sortState?.axis === 'rows' && sheet.sortState.col === c ? `<span class="a-col-sort-ind">${sheet.sortState.dir === 'desc' ? '↓' : '↑'}</span>` : '';
  const isFrozenCol = frozenCols > 0 && c < frozenCols;
  const isFrozenColEdge = isFrozenCol && c === frozenCols - 1;
  const thCls = [
   'a-col-hdr',
   host.isColSelected(c) ? 'sel' : '',
   isFrozenCol ? 'is-frozen-col' : '',
   isFrozenColEdge ? 'is-frozen-col-edge' : '',
   isRenaming ? 'is-renaming' : ''
  ]
   .filter(Boolean)
   .join(' ');
  const leftStyle = isFrozenCol ? `left:${m.colLeft[c]}px;` : '';
  const innerHtml = isRenaming
   ? `<span class="a-col-id is-named">${escHtml(lbl)}</span><input type="text" class="a-col-rename-input" data-col-rename="${c}" value="${escHtml(customName)}" placeholder="Namn…" aria-label="Döp om kolumn ${escHtml(lbl)}">`
   : `<span class="a-col-title"><span class="a-col-id${customName ? ' is-named' : ''}">${escHtml(lbl)}</span>${customName ? `<span class="a-col-name">${escHtml(customName)}</span>` : ''}${typeBadge}${sortInd}</span><button type="button" class="a-hdr-plus a-col-plus" data-insert-col-at="${c + 1}" title="Infoga kolumn efter ${lbl}">+</button><span class="a-col-resize" data-col-resize="${c}" title="Dra för att ändra bredd · Dubbelklicka för kortast möjliga"></span>`;
  return `<th class="${thCls}" data-col-hdr="${c}" style="width:${width}px;min-width:${width}px;max-width:${width}px;${leftStyle}" title="Klicka för att markera · Dubbelklicka för att döpa · Högerklicka för meny">${innerHtml}</th>`;
 }).join('');

 const colGroupHtml = `<colgroup><col style="width:${m.rowHdrW}px">${m.colWidths.map((w, c) => `<col data-col-spec="${c}" style="width:${w}px">`).join('')}<col style="width:${m.colAddW}px"></colgroup>`;
 const {hiddenRows: tblHiddenRows} = host.computeSheetTableVisibility(sheet, evalCells);

 const rowsHtml = Array.from({length: m.rowCount}, (_, r) => {
  const isFrozenRow = frozenRows > 0 && r < frozenRows;
  const isFrozenEdge = isFrozenRow && r === frozenRows - 1;
  const rowH = m.rowHeights[r];
  const isTallRow = m.logicalRowHeights[r] > 36;
  const frozenTopPx = m.rowTop[r];
  const frozenTopStyle = isFrozenRow ? `top:${frozenTopPx}px;` : '';
  const rowHeightStyle = `height:${rowH}px;`;

  const cellsHtml = Array.from({length: m.colCount}, (_, c) => {
   const merge = findMergeAt(m.merges, c, r);
   if (merge && !isMergeOrigin(merge, c, r)) return '';
   const mc2 = merge ? merge.c2 : c;
   const mr2 = merge ? merge.r2 : r;
   const colspan = merge ? mc2 - merge.c1 + 1 : 1;
   const rowspan = merge ? mr2 - merge.r1 + 1 : 1;
   const cellHeightStyle = merge ? `height:${m.rowHeights.slice(merge.r1, Math.min(m.rowCount, merge.r2 + 1)).reduce((a, b) => a + b, 0)}px;` : rowHeightStyle;
   const k = cellKey(c, r);
   const cell = sheet.cells?.[k];
   const rec = evalCells[k];
   const colType = sheet.columns?.[String(c)]?.type || 'text';
   const isFrozenCol = frozenCols > 0 && c < frozenCols;
   const isFrozenColEdge = isFrozenCol && mc2 === frozenCols - 1;
   const frozenLeftStyle = isFrozenCol ? `left:${m.colLeft[c]}px;` : '';
   const probDist = !isFrozenRow ? host.probDistForCell(sheet.id, k) : null;
   const isNum =
    !isFrozenRow && !rec?.isSmartObject && (['number', 'currency', 'percent', 'probabilistic'].includes(colType) || typeof rec?.numeric === 'number');
   const isCenter = !isFrozenRow && colType === 'checkbox';
   const isMultiLine = safeStr(rec?.display ?? cell?.raw ?? '').includes('\n');
   const inSel = host.getAllSelectionBounds().some(b => mc2 >= b.c1 && c <= b.c2 && mr2 >= b.r1 && r <= b.r2);
   const isActive = k === activeKey || (host.activeCell.col >= c && host.activeCell.col <= mc2 && host.activeCell.row >= r && host.activeCell.row <= mr2);
   const condStyle = !isFrozenRow ? resolveCellConditionalStyle(sheet, c, r, k, cell, rec, themeId, null, probDist) : null;
   const bgHex = cell?.bg ? resolveColorTone(cell.bg, themeId) : condStyle?.bgHex || '';
   const bgStyle = bgHex ? `background:${escHtml(bgHex)};color:${escHtml(pickReadableInk(bgHex))};` : '';
   const styleStr = `${cellHeightStyle}${frozenTopStyle}${frozenLeftStyle}${bgStyle}`;
   const rowBar = !isFrozenCol ? rowMaxAbs[r] : null;
   const useRowBar = Boolean(rowBar && c >= rowBar.c1 && c <= rowBar.c2 && !rec?.isSmartObject && typeof rec?.numeric === 'number');
   const databarAxis = useRowBar ? 'row' : 'col';
   const databarPct = useRowBar
    ? Math.max(4, Math.min(96, Math.round((Math.abs(rec.numeric) / rowBar.maxAbs) * 96)))
    : !isFrozenRow && !rec?.isSmartObject && colMaxAbs[c] && typeof rec?.numeric === 'number'
      ? Math.max(4, Math.min(96, Math.round((Math.abs(rec.numeric) / colMaxAbs[c]) * 96)))
      : 0;

   const tblHere = findTableAtCell(sheet, c, r);
   const tb = tblHere ? parseTableBounds(tblHere, sheet.name) : null;
   const isTblSelected = Boolean(tblHere && selectedTbl?.id === tblHere.id);
   const isTblHdr = Boolean(tb && r === tb.r1);
   const isTblTotal = Boolean(tb && tblHere.showTotalsRow && r === tb.r2 && tb.r2 > tb.r1);
   const isTblBanded = Boolean(tb && tblHere.bandedRows !== false && !isTblHdr && !isTblTotal && (r - tb.r1) % 2 === 0);
   const st = tblHere ? host.getTableFilterState(tblHere.id) : null;
   const colFilterActive = Boolean(isTblHdr && st?.colFilters?.[c] instanceof Set);
   const colSortActive = Boolean(isTblHdr && tblHere?.sortCol === c);
   const isPopOpenOnBtn = Boolean(isTblHdr && host.activeTableFilterPop?.tableId === tblHere.id && host.activeTableFilterPop?.col === c);
   const isFormulaCell = formulaAnalysis.formulaKeys.has(k);
   const isTimelineChanged = isReadOnlyTimeline && host.timelineChangedKeys.includes(k);

   const cls = [
    'a-cell',
    isFrozenRow ? 'is-frozen-row' : '',
    isFrozenEdge ? 'is-frozen-edge' : '',
    isFrozenCol ? 'is-frozen-col' : '',
    isFrozenColEdge ? 'is-frozen-col-edge' : '',
    isFormulaCell ? 'is-formula-cell' : '',
    probDist ? 'is-prob-cell' : '',
    probDist?.kind === 'input' ? 'is-prob-input' : probDist ? 'is-prob-derived' : '',
    effectiveCalc.showFormulas && isFormulaCell ? 'is-showing-formula' : '',
    isTimelineChanged ? 'is-timeline-changed' : '',
    tblHere ? 'is-tbl-cell' : '',
    isTblSelected ? 'is-tbl-selected' : '',
    isTblHdr ? 'is-tbl-hdr' : '',
    isTblBanded ? 'is-tbl-banded' : '',
    isTblTotal ? 'is-tbl-total' : '',
    tb && r === tb.r1 ? 'is-tbl-top' : '',
    tb && r === tb.r2 ? 'is-tbl-bottom' : '',
    tb && c === tb.c1 ? 'is-tbl-left' : '',
    tb && c === tb.c2 ? 'is-tbl-right' : '',
    isNum ? 'is-num' : '',
    isCenter ? 'is-center' : '',
    isMultiLine ? 'is-multiline' : '',
    merge ? 'is-merged' : '',
    cell?.bold || (!cell?.bg && condStyle?.bold) ? 'is-bold' : '',
    cell?.italic ? 'is-italic' : '',
    cell?.underline ? 'is-underline' : '',
    cell?.strike ? 'is-strike' : '',
    rec?.error ? 'is-error' : '',
    cell?.liveRef ? 'is-live' : '',
    cell?.liveRef && host._liveUpdatedKeys?.has(`${sheet.id}:${k}`) ? 'is-live-pulse' : '',
    rec?.assertion ? (rec.assertion.passed ? 'is-assert-pass' : 'is-assert-fail') : '',
    !isFrozenRow && unitAnalysis.byCell?.[k]?.warning ? 'has-unit-warn' : '',
    inSel ? 'in-sel' : '',
    isActive ? 'is-active' : '',
    host.editingKey === k ? 'is-editing' : '',
    host._pulseKind === 'evicted' && host._pulseKeys?.has(k) ? 'is-evicted-pulse' : '',
    host._pulseKind === 'organized' && host._pulseKeys?.has(k) ? 'is-organized-pulse' : '',
    host.pendingPlacement ? 'is-place-target' : ''
   ]
    .filter(Boolean)
    .join(' ');

   const isBottomRightMerge = merge && c2 >= merge.c1 && c2 <= merge.c2 && r2 >= merge.r1 && r2 <= merge.r2 && c2 === merge.c2 && r2 === merge.r2;
   const fillHtml =
    (k === bottomRightKey || isBottomRightMerge) && !host.editingKey && !host.pendingPlacement && !isReadOnlyTimeline
     ? '<div class="a-fill-handle" title="Dra för att fylla nedåt eller åt höger"></div>'
     : '';
   const diffEntry = scenarioDiff?.bySheet?.[sheet.id]?.[k] || null;
   const diffAttr = diffEntry && (diffEntry.direction === 'up' || diffEntry.direction === 'down') ? ` data-whatif-delta="${diffEntry.direction}"` : '';
   const gsRoleAttr = host.goalSeek ? (k === gsTargetKey ? ' data-gs-role="target"' : k === gsByKey ? ' data-gs-role="by"' : '') : '';
   const inChartHl = Boolean(
    hlChartBounds && c >= hlChartBounds.start.col && c <= hlChartBounds.end.col && r >= hlChartBounds.start.row && r <= hlChartBounds.end.row
   );
   const chartHlAttr = inChartHl ? ' data-chart-range-hl="true"' : '';
   const liveSrcLabel = cell?.liveRef
    ? [toolShortName(cell.liveRef.sourceTool) || cell.liveRef.sourceTool, cell.liveRef.sourceTitle].filter(Boolean).join(' · ')
    : '';
   const liveAttrs = cell?.liveRef
    ? ` data-live-source="${escHtml(liveSrcLabel || 'källa')}" title="⚡ Live-länkad från ${escHtml(liveSrcLabel || 'källa')} — uppdateras automatiskt"`
    : !isFrozenRow && unitAnalysis.byCell?.[k]?.warning
      ? ` title="⚠ ${escHtml(unitAnalysis.byCell[k].warning.message)}"`
      : !isFrozenRow && isFormulaCell && colType === 'text' && unitAnalysis.byCell?.[k]?.label
        ? ` title="Härledd enhet: ${escHtml(unitAnalysis.byCell[k].label)}"`
        : '';
   const diffBadgeHtml = diffEntry ? `<span class="a-whatif-badge">${escHtml(formatDiffBadge(diffEntry))}</span>` : '';
   const tblAttr = tblHere ? ` data-tbl-id="${escHtml(tblHere.id)}"` : '';
   const tblBtnHtml =
    isTblHdr && !host.editingKey
     ? `<button type="button" class="a-tbl-col-btn${colFilterActive || colSortActive ? ' on' : ''}${isPopOpenOnBtn ? ' is-pop-open' : ''}" data-tbl-filter="${escHtml(tblHere.id)}" data-tbl-col="${c}" title="Sortera & filtrera kolumn">${colFilterActive ? '▽' : colSortActive ? (tblHere.sortDir === 'desc' ? '↓' : '↑') : '▾'}</button>`
     : '';
   const showFormulasEffective = Boolean(effectiveCalc.showFormulas || viewLayers.showFormulas);
   const cellKind = classifyCellLayerKind(cell, rec);
   const inner = renderCellInner(host, sheet, c, r, k, evalCells, themeId, databarPct, condStyle, databarAxis, showFormulasEffective, probDist);
   const cellMetaHtml =
    host.editingKey === k
     ? ''
     : renderItemMetaBadgesHtml(sheet.cellMeta?.[k], {targetId: `cell:${k}`, actorId: host.me?.id, compact: true, showAdd: !isReadOnlyTimeline});
   const mergeAttrs = merge
    ? `${colspan > 1 ? ` colspan="${colspan}"` : ''}${rowspan > 1 ? ` rowspan="${rowspan}"` : ''} data-merge-c2="${mc2}" data-merge-r2="${mr2}"`
    : '';
   return `<td class="${cls}" data-key="${escHtml(k)}" data-cell-kind="${cellKind}" data-col="${c}" data-row="${r}"${mergeAttrs}${tblAttr}${diffAttr}${gsRoleAttr}${chartHlAttr}${liveAttrs}${styleStr ? ` style="${styleStr}"` : ''}>${inner}${tblBtnHtml}${diffBadgeHtml}${cellMetaHtml}${fillHtml}</td>`;
  }).join('');

  const isCalcRow = formulaAnalysis.formulaRows.has(r);
  const isCalcHidden = calcHiddenRows.has(r);
  const rowHdrCls = [
   'a-row-hdr',
   host.isRowSelected(r) ? 'sel' : '',
   isFrozenRow ? 'is-frozen-row' : '',
   isFrozenEdge ? 'is-frozen-edge' : '',
   isCalcRow ? 'is-calc-row' : ''
  ]
   .filter(Boolean)
   .join(' ');
  const hiddenAttr = `${tblHiddenRows.has(r) ? ' data-tbl-hidden="true"' : ''}${isCalcHidden ? ' data-calc-hidden="true"' : ''}`;
  const rowHdrStyle = `${rowHeightStyle}${frozenTopStyle}`;
  const rowMetaHtml = renderItemMetaBadgesHtml(sheet.rowMeta?.[String(r)], {
   targetId: `row:${r}`,
   actorId: host.me?.id,
   compact: true,
   showAdd: !isReadOnlyTimeline
  });
  return `<tr class="a-row${isTallRow ? ' is-tall-row' : ''}${isCalcRow ? ' is-calc-row' : ''}" data-row="${r}"${hiddenAttr} style="${rowHeightStyle}"><th class="${rowHdrCls}" data-row-hdr="${r}" style="${rowHdrStyle}" title="Klicka för att markera rad · Högerklicka för meny"><span>${r + 1}</span>${rowMetaHtml}<button type="button" class="a-hdr-plus a-row-plus" data-insert-row-at="${r + 1}" title="Infoga rad under rad ${r + 1}">+</button><span class="a-row-resize" data-row-resize="${r}" title="Dra för att ändra radhöjd · Dubbelklicka för autoanpassa"></span></th>${cellsHtml}<td class="a-edge-spacer"></td></tr>`;
 }).join('');

 return `<div class="a-grid-wrap">
  <div class="a-freeze-handle-row" data-freeze-drag="row" style="top:${m.rowTop[Math.min(frozenRows, m.rowCount)] - 3}px" title="Dra nedåt/uppåt för att frysa rader (${frozenRows} frysta)"></div>
  <div class="a-freeze-handle-col" data-freeze-drag="col" style="left:${m.colLeft[Math.min(frozenCols, m.colCount)] - 3}px" title="Dra åt höger/vänster för att frysa kolumner (${frozenCols} frysta)"></div>
  <svg class="a-xray-svg" aria-hidden="true"></svg>
  <svg class="a-impulse-svg" aria-hidden="true"></svg>
  <table class="a-table" role="grid" aria-label="${escHtml(sheet?.name || 'Kalkylblad')}" style="width:${m.tableWidthPx}px;--a-col-hdr-h:${m.colHdrH}px;--a-row-hdr-w:${m.rowHdrW}px;--a-table-font:${m.tableFontPx}px">
   ${colGroupHtml}
   <thead><tr><th class="a-corner" data-select-all title="Markera allt">◢</th>${colHeadersHtml}<th class="a-col-add"><button type="button" class="a-col-add-btn" data-append-col title="Lägg till kolumn">+</button></th></tr></thead>
   <tbody>${rowsHtml}<tr class="a-row-add"><td colspan="${m.colCount + 2}"><div class="a-add-strip"><button type="button" class="a-add-strip-btn" data-append-row>+ Lägg till rad</button><button type="button" class="a-add-strip-btn" data-append-rows="5">+ 5 rader</button></div></td></tr></tbody>
  </table>
  <div class="a-overlay-charts" data-overlay-charts>${renderOverlayChartsHtml(host, sheet, themeId, m.colLeft, m.rowTop, scale)}</div>
  ${renderChartsOnlyStageHtml(host, sheet, themeId)}
 </div>`;
}
