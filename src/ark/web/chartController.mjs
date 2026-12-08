// Diagramhändelser, urvalsförhandsvisning, flytt/storlek och Deck-export i Concept | Ark.

import {pushClipboardEntry} from '../../suite/clipboardHistory.mjs';
import {getStudioTheme} from '../../suite/tokens.mjs';
import {computeDefaultChartFrame, computeDockChartSvgSize, extractChartDataset, inferChartFromRange, renderChartSvg} from '../charts.mjs';
import {cellKey, parseRangeRef} from '../formula.mjs';
import {canEditArk} from '../model.mjs';
import {wireChartDirectDrag} from './chartDirectDrag.mjs';
import {wireChartRangePickerEvents} from './chartRangePicker.mjs';

export function applyChartRangeHighlight(host, rangeStr, extraSeries = []) {
 if (!host.shell) return;
 for (const td of host.shell.querySelectorAll('.a-cell[data-chart-range-hl]')) delete td.dataset.chartRangeHl;
 const sheet = host.activeSheet();
 const markRange = rStr => {
  const parsed = sheet && rStr ? parseRangeRef(rStr, sheet.name) : null;
  if (!parsed) return;
  for (let r = parsed.start.row; r <= parsed.end.row; r++) {
   for (let c = parsed.start.col; c <= parsed.end.col; c++) {
    const td = host.shell.querySelector(`.a-cell[data-key="${cellKey(c, r)}"]`);
    if (td) td.dataset.chartRangeHl = 'true';
   }
  }
 };
 markRange(rangeStr);
 if (Array.isArray(extraSeries)) {
  for (const es of extraSeries) {
   if (es?.kind === 'series' && es.range) markRange(es.range);
   else if (es?.kind === 'point' && es.cell) {
    const td = host.shell.querySelector(`.a-cell[data-key="${es.cell}"]`);
    if (td) td.dataset.chartRangeHl = 'true';
   }
  }
 }
}

export function previewChartRangeLive(host, chartId, rangeStr) {
 const sheet = host.activeSheet();
 const ch = sheet?.charts?.[chartId];
 if (!sheet || !ch || !host.shell) return;
 applyChartRangeHighlight(host, rangeStr, ch.extraSeries);
 const pillBtn = host.shell.querySelector(`[data-chart-pick-range="${chartId}"]`);
 if (pillBtn) pillBtn.textContent = `⌖ ${rangeStr}`;
 const rangeInp = host.shell.querySelector(`[data-chart-range-input="${chartId}"]`);
 if (rangeInp && host.root.activeElement !== rangeInp) rangeInp.value = rangeStr;

 const bodyEl = host.shell.querySelector(`[data-chart-body="${chartId}"]`);
 if (!bodyEl) return;
 const themeId = host.activeThemeId();
 const ds = extractChartDataset(host.workingDoc(), sheet.id, {...ch, range: rangeStr}, {themeId});
 const themeMode = getStudioTheme(themeId).mode === 'light' ? 'light' : 'dark';
 const card = bodyEl.closest('.a-overlay-chart, .a-chart-card');
 const scale = host.gridZoom || 1;
 const containerWidth = host.shell.querySelector('.a-sheet-wrap')?.clientWidth || 960;
 const dockCharts = Object.values(sheet?.charts || {}).filter(c => c?.placement === 'dock');
 const hasLegend = (ds.series.length > 1 || ds.hasMultiverseShadow) && ch.type !== 'donut';
 const dockSize = computeDockChartSvgSize({
  dockHeight: host.dockChartHeight || 220,
  containerWidth,
  chartCount: Math.max(1, dockCharts.length),
  isWide: host.expandedChartId === ch.id,
  isPicking: host.editingChartRangeId === ch.id,
  hasLegend
 });
 const w = card?.classList.contains('a-overlay-chart') ? Math.max(220, Math.round((ch.width || 440) * scale) - 20) : dockSize.width;
 const h = card?.classList.contains('a-overlay-chart') ? Math.max(120, Math.round((ch.height || 270) * scale) - 118) : dockSize.height;
 const svgStr = renderChartSvg(ds, {
  type: ch.type,
  width: w,
  height: h,
  showValues: ch.showValues !== false,
  themeMode,
  themeId
 });
 const docFrag = new DOMParser().parseFromString(svgStr, 'image/svg+xml');
 if (docFrag?.documentElement && docFrag.documentElement.nodeName.toLowerCase() === 'svg') {
  bodyEl.replaceChildren(document.importNode(docFrag.documentElement, true));
 }
}

export function createChartFromSelection(host, explicitTitle = '', explicitTableId = null) {
 const sheet = host.activeSheet();
 if (!sheet || !host.canMutateDoc()) {
  if (host.isTimeTraveling()) host.showTimeTravelReadOnlyToast();
  return;
 }
 let rangeStr = host.selectionRangeRef();
 if (explicitTableId && sheet.tables?.[explicitTableId]?.range) rangeStr = sheet.tables[explicitTableId].range;
 const inferred = inferChartFromRange(host.workingDoc(), sheet.id, rangeStr, host.activeCell);
 if (!inferred) return;
 const dataset = extractChartDataset(host.workingDoc(), sheet.id, inferred);
 if (dataset.isEmpty) {
  host.showToast('Markera några celler med etiketter och siffror så ritas diagrammet direkt.');
  return;
 }
 const colCount = sheet.colCount || 10;
 const rowCount = sheet.rowCount || 25;
 const colLeft = [44];
 for (let c = 0; c < colCount; c++) colLeft.push(colLeft[c] + (sheet.columns?.[String(c)]?.width || 130));
 const rowTop = [28];
 for (let r = 0; r < rowCount; r++) rowTop.push(rowTop[r] + (sheet.rowHeights?.[String(r)] || 29));
 const existingOverlayCount = Object.values(sheet.charts || {}).filter(c => (c?.placement || 'overlay') === 'overlay').length;
 const frame = computeDefaultChartFrame(sheet, inferred.range, {
  colLeft,
  rowTop,
  existingCount: existingOverlayCount
 });

 const id = `ch_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
 host.chartsCollapsed = false;
 host.selectedChartId = id;
 host.sendOp({
  ...inferred,
  type: 'chart:upsert',
  sheetId: sheet.id,
  id,
  chartType: inferred.type,
  placement: 'overlay',
  x: frame.x,
  y: frame.y,
  width: frame.width,
  height: frame.height,
  ...(explicitTitle ? {title: explicitTitle} : {})
 });
 host.showToast(`Diagram "${explicitTitle || inferred.title}" skapat ovanpå arket — klicka för att ändra urval ✓`);
}

export function sendChartToDeck(host, chartId) {
 const sheet = host.activeSheet();
 const chart = sheet?.charts?.[chartId];
 if (!sheet || !chart) return;
 const dataset = extractChartDataset(host.workingDoc(), sheet.id, chart);
 const headers = ['Kategori', ...dataset.series.map(s => s.name)];
 const rows = dataset.labels.map((lbl, i) => [lbl, ...dataset.series.map(s => String(s.values[i] ?? 0))]);
 host.dispatchEvent(
  new CustomEvent('studio-transfer', {
   bubbles: true,
   composed: true,
   detail: {
    sourceTool: 'ark',
    sourceRoomId: host.roomId || host.doc.id,
    targetTool: 'deck',
    items: [
     {
      kind: 'table',
      title: chart.title || 'Diagramdata',
      items: headers,
      rows,
      sourceTool: 'ark',
      sourceRoomId: host.roomId || host.doc.id,
      sourceEntityId: `${sheet.id}!${chart.range}`,
      blockKind: 'table'
     }
    ]
   }
  })
 );
 host.showToast(`Skickade "${chart.title}" till Concept | Deck ✓`);
}

export function wireChartEvents(host, s, sheet) {
 const fxInp = s.querySelector('.a-fx-input');
 s.querySelector('[data-charts-toggle]')?.addEventListener('click', () => {
  host.chartsCollapsed = !host.chartsCollapsed;
  host.render();
 });
 s.querySelectorAll('[data-chart-title]').forEach(inp => {
  inp.addEventListener('change', () => {
   const id = inp.dataset.chartTitle;
   const ch = sheet.charts?.[id];
   const title = inp.value.trim();
   if (ch && title)
    host.sendOp({
     ...ch,
     type: 'chart:upsert',
     sheetId: sheet.id,
     id,
     chartType: ch.type,
     title
    });
  });
 });
 s.querySelectorAll('[data-chart-type]').forEach(btn => {
  btn.addEventListener('click', () => {
   const id = btn.dataset.chartType;
   const ch = sheet.charts?.[id];
   const nextType = btn.dataset.type;
   if (ch && nextType)
    host.sendOp({
     ...ch,
     type: 'chart:upsert',
     sheetId: sheet.id,
     id,
     chartType: nextType
    });
  });
 });
 s.querySelectorAll('[data-chart-expand]').forEach(btn => {
  btn.addEventListener('click', () => {
   const id = btn.dataset.chartExpand;
   host.expandedChartId = host.expandedChartId === id ? null : id;
   host.render();
  });
 });
 s.querySelectorAll('[data-chart-rebind]').forEach(btn => {
  btn.addEventListener('click', () => {
   const id = btn.dataset.chartRebind;
   const ch = sheet.charts?.[id];
   const range = host.selectionRangeRef();
   if (!ch || !range) return;
   host.sendOp({
    ...ch,
    type: 'chart:upsert',
    sheetId: sheet.id,
    id,
    chartType: ch.type,
    range
   });
   host.showToast(`Diagrammet hämtar nu data från ${range}`);
  });
 });
 s.querySelectorAll('[data-chart-deck]').forEach(btn => {
  btn.addEventListener('click', () => sendChartToDeck(host, btn.dataset.chartDeck));
 });
 s.querySelectorAll('[data-chart-copy]').forEach(btn => {
  btn.addEventListener('click', async e => {
   e.stopPropagation();
   const id = btn.dataset.chartCopy;
   const ch = id ? sheet.charts?.[id] : null;
   if (!ch) return;
   const ds = extractChartDataset(host.workingDoc(), sheet.id, ch, {
    themeId: host.activeThemeId()
   });
   const tsv = [
    ['Kategori', ...ds.series.map(sr => sr.name)].join('\t'),
    ...ds.labels.map((lbl, li) => [lbl, ...ds.series.map(sr => String(sr.values[li] ?? 0))].join('\t'))
   ].join('\n');
   try {
    await navigator.clipboard?.writeText?.(tsv);
   } catch {
    // Ignorera clipboard-fel
   }
   pushClipboardEntry({
    kind: 'text',
    sourceTool: 'ark',
    sourceTitle: ch.title || 'Diagram',
    preview: `${ch.title || 'Diagram'} (${ch.range || ''})`,
    plainText: tsv
   });
   host.showToast(`Kopierade diagrammet "${ch.title || 'Diagram'}" ✓`);
  });
 });
 const enlargeChart = id => {
  const ch = id ? sheet.charts?.[id] : null;
  if (!ch) return;
  const themeId = host.activeThemeId();
  const ds = extractChartDataset(host.workingDoc(), sheet.id, ch, {
   themeId
  });
  const themeMode = getStudioTheme(themeId).mode === 'light' ? 'light' : 'dark';
  const svgHtml = renderChartSvg(ds, {
   type: ch.type,
   width: 960,
   height: 480,
   showValues: ch.showValues !== false,
   themeMode,
   themeId
  });
  host.openChartMediaViewer({
   svgHtml,
   title: ch.title || 'Diagram',
   caption: `Urval: ${ch.range || ''}`
  });
 };
 s.querySelectorAll('[data-chart-enlarge]').forEach(btn => {
  btn.addEventListener('click', e => {
   e.stopPropagation();
   enlargeChart(btn.dataset.chartEnlarge);
  });
 });
 s.querySelectorAll('[data-chart-del]').forEach(btn => {
  btn.addEventListener('click', () => {
   const id = btn.dataset.chartDel;
   if (host.selectedChartId === id) host.selectedChartId = null;
   if (host.editingChartRangeId === id) host.editingChartRangeId = null;
   if (id) host.sendOp({type: 'chart:delete', sheetId: sheet.id, chartId: id});
  });
 });
 s.querySelectorAll('[data-chart-pick-range]').forEach(btn => {
  btn.addEventListener('click', e => {
   e.stopPropagation();
   const id = btn.dataset.chartPickRange;
   host.selectedChartId = id;
   const nextId = host.editingChartRangeId === id ? null : id;
   host.editingChartRangeId = nextId;
   if (!nextId) host.chartPickMode = 'replace';
   host.render();
   if (host.editingChartRangeId === id) requestAnimationFrame(() => host.shell?.querySelector(`[data-chart-range-input="${id}"]`)?.focus?.());
  });
 });
 s.querySelectorAll('[data-chart-body]').forEach(body => {
  body.addEventListener('dblclick', e => {
   e.stopPropagation();
   enlargeChart(body.dataset.chartBody);
  });
  body.addEventListener('click', e => {
   e.stopPropagation();
   if (Date.now() < (host._suppressChartClickUntil || 0)) return;
   const id = body.dataset.chartBody;
   const canEdit = canEditArk(host.doc, host.me);
   const nextEditId = canEdit ? id : host.editingChartRangeId;
   const changed = host.selectedChartId !== id || host.editingChartRangeId !== nextEditId;
   host.selectedChartId = id;
   if (canEdit) {
    if (host.editingChartRangeId !== id) host.chartPickMode = 'replace';
    host.editingChartRangeId = id;
   }
   if (changed) host.render();
  });
 });
 wireChartDirectDrag({
  shell: s,
  getDoc: () => host.workingDoc(),
  getSheetId: () => host.activeSheet()?.id || null,
  canEdit: () => host.canMutateDoc(),
  onSuppressClick: () => {
   host._suppressChartClickUntil = Date.now() + 250;
  },
  onNotify: msg => msg && host.showToast(msg),
  onCommitOp: (op, msg) => {
   if (op) host.sendOp(op);
   if (msg) host.showToast(msg);
  }
 });
 s.querySelectorAll('[data-chart-pick-done]').forEach(btn => {
  btn.addEventListener('click', e => {
   e.stopPropagation();
   host.editingChartRangeId = null;
   host.isPickingChartRange = false;
   host.chartPickMode = 'replace';
   host.render();
  });
 });
 s.querySelectorAll('[data-chart-range-input]').forEach(inp => {
  const id = inp.dataset.chartRangeInput;
  inp.addEventListener('pointerdown', e => e.stopPropagation());
  inp.addEventListener('click', e => e.stopPropagation());
  inp.addEventListener('input', () => {
   const parsed = parseRangeRef(inp.value.trim(), sheet.name);
   if (parsed) previewChartRangeLive(host, id, `${parsed.start.key}:${parsed.end.key}`);
  });
  inp.addEventListener('keydown', e => {
   e.stopPropagation();
   if (e.key === 'Enter') {
    e.preventDefault();
    if (host.isTimeTraveling()) {
     host.showTimeTravelReadOnlyToast();
     if (fxInp) fxInp.value = sheet?.cells?.[cellKey(host.activeCell.col, host.activeCell.row)]?.raw ?? '';
     host.shell?.focus({preventScroll: true});
     return;
    }
    const ch = sheet.charts?.[id];
    const parsed = parseRangeRef(inp.value.trim(), sheet.name);
    if (ch && parsed) {
     const nextRange = `${parsed.start.key}:${parsed.end.key}`;
     host.editingChartRangeId = null;
     host.chartPickMode = 'replace';
     host.sendOp({
      ...ch,
      type: 'chart:upsert',
      sheetId: sheet.id,
      id,
      chartType: ch.type,
      range: nextRange
     });
     host.showToast(`Diagrammets urval uppdaterat till ${nextRange} ✓`);
    } else host.showToast('Ogiltigt cellområde — ange t.ex. A1:C6 eller dra över celler.');
   } else if (e.key === 'Escape') {
    e.preventDefault();
    host.editingChartRangeId = null;
    host.chartPickMode = 'replace';
    host.render();
   }
  });
 });
 s.querySelectorAll('[data-chart-placement]').forEach(btn => {
  btn.addEventListener('click', e => {
   e.stopPropagation();
   const id = btn.dataset.chartPlacement;
   const target = btn.dataset.targetPlacement === 'dock' ? 'dock' : 'overlay';
   const ch = sheet.charts?.[id];
   if (!ch) return;
   let extra = {};
   if (target === 'overlay' && (ch.x === undefined || ch.y === undefined)) {
    const colCount = sheet.colCount || 10;
    const rowCount = sheet.rowCount || 25;
    const colLeft = [44];
    for (let c = 0; c < colCount; c++) colLeft.push(colLeft[c] + (sheet.columns?.[String(c)]?.width || 130));
    const rowTop = [28];
    for (let r = 0; r < rowCount; r++) rowTop.push(rowTop[r] + (sheet.rowHeights?.[String(r)] || 29));
    const frame = computeDefaultChartFrame(sheet, ch.range, {
     colLeft,
     rowTop
    });
    extra = {
     x: frame.x,
     y: frame.y,
     width: ch.width || frame.width,
     height: ch.height || frame.height
    };
   }
   host.selectedChartId = id;
   host.sendOp({
    ...ch,
    ...extra,
    type: 'chart:upsert',
    sheetId: sheet.id,
    id,
    chartType: ch.type,
    placement: target
   });
  });
 });
 s.querySelectorAll('[data-chart-drag]').forEach(head => {
  head.addEventListener('dblclick', e => {
   if (e.target.closest?.('input, button, .a-chart-resize')) return;
   e.preventDefault();
   e.stopPropagation();
   enlargeChart(head.dataset.chartDrag);
  });
  head.addEventListener('pointerdown', e => {
   if (e.button !== 0 || e.target.closest?.('input, button, .a-chart-resize')) return;
   e.preventDefault();
   e.stopPropagation();
   const id = head.dataset.chartDrag;
   host.selectedChartId = id;
   s.querySelectorAll('.a-overlay-chart').forEach(el => el.classList.toggle('is-selected', el.dataset.overlayChart === id));
   const ch = sheet.charts?.[id];
   if (ch?.range) applyChartRangeHighlight(host, ch.range);
   if (!canEditArk(host.doc, host.me)) return;
   const card = head.closest('.a-overlay-chart');
   if (!card) return;
   card.classList.add('is-dragging-chart');
   const origLeft = parseFloat(card.style.left) || 0;
   const origTop = parseFloat(card.style.top) || 0;
   host.chartDrag = {
    chartId: id,
    el: card,
    scale: host.gridZoom || 1,
    startX: e.clientX,
    startY: e.clientY,
    origLeft,
    origTop,
    lastX: origLeft,
    lastY: origTop
   };
  });
 });
 s.querySelectorAll('[data-chart-resize]').forEach(handle => {
  handle.addEventListener('pointerdown', e => {
   if (e.button !== 0 || !canEditArk(host.doc, host.me)) return;
   e.preventDefault();
   e.stopPropagation();
   const id = handle.dataset.chartResize;
   const card = handle.closest('.a-overlay-chart');
   if (!card) return;
   host.selectedChartId = id;
   const startW = card.offsetWidth || 440;
   const startH = card.offsetHeight || 270;
   host.chartResize = {
    chartId: id,
    el: card,
    scale: host.gridZoom || 1,
    startX: e.clientX,
    startY: e.clientY,
    startW,
    startH,
    lastW: startW,
    lastH: startH
   };
  });
 });
 s.querySelector('[data-dock-resize]')?.addEventListener('pointerdown', e => {
  if (e.button !== 0) return;
  e.preventDefault();
  e.stopPropagation();
  const startY = e.clientY;
  const startH = host.dockChartHeight || 220;
  const dock = s.querySelector('.a-charts-dock');
  let lastH = startH;
  const onMove = mv => {
   lastH = Math.max(160, Math.min(520, Math.round(startH + (mv.clientY - startY))));
   if (dock) {
    dock.style.setProperty('--a-dock-h', `${lastH}px`);
    const nextSize = computeDockChartSvgSize({dockHeight: lastH});
    dock.querySelectorAll('.a-chart-dock-body').forEach(b => {
     b.style.height = `${nextSize.bodyHeight}px`;
    });
   }
  };
  const onUp = () => {
   globalThis.removeEventListener('pointermove', onMove);
   globalThis.removeEventListener('pointerup', onUp);
   if (lastH !== startH) {
    host.dockChartHeight = lastH;
    host.render();
   }
  };
  globalThis.addEventListener('pointermove', onMove);
  globalThis.addEventListener('pointerup', onUp);
 });
 wireChartRangePickerEvents(host, {applyChartRangeHighlight, previewChartRangeLive});
}
