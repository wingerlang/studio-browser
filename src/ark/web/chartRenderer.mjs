// HTML-rendering för diagram (övre panel, fria överlägg & diagramläge) i Concept | Ark.

import {iconSvg} from '../../suite/icons.mjs';
import {escHtml, getStudioTheme} from '../../suite/tokens.mjs';
import {
 ARK_CHART_TYPES,
 ARK_CHART_TYPE_LABELS,
 computeDefaultChartFrame,
 computeDockChartSvgSize,
 extractChartDataset,
 normalizeChartLayout,
 renderChartSvg
} from '../charts.mjs';
import {canEditArk} from '../model.mjs';
import {normalizeViewLayers} from '../viewLayers.mjs';
import {renderChartRangePickerHtml} from './chartRangePicker.mjs';

export function renderChartsDockHtml(host, sheet, themeId) {
 const charts = Object.values(sheet?.charts || {}).filter(ch => ch?.placement === 'dock');
 if (!charts.length) return '';
 const themeMode = getStudioTheme(themeId).mode === 'light' ? 'light' : 'dark';
 const canEdit = canEditArk(host.doc, host.me);

 if (host.chartsCollapsed) {
  return `<div class="a-charts-dock">
   <div class="a-charts-dock-head">
    <strong>${iconSvg('lineChart', {size: 13})} Diagram i panel (${charts.length})</strong>
    <button type="button" class="a-btn" data-charts-toggle>Visa diagram ▾</button>
   </div>
  </div>`;
 }

 const containerWidth = host.shell?.querySelector('.a-sheet-wrap')?.clientWidth || 960;
 const hasSingle = charts.length === 1;
 return `<section class="a-charts-dock" aria-label="Live-diagram" style="--a-dock-h:${Math.max(160, Math.min(520, host.dockChartHeight || 220))}px">
  <div class="a-charts-dock-head">
   <strong>${iconSvg('lineChart', {size: 13})} Diagram i panel (${charts.length}) — uppdateras direkt när du ändrar celler</strong>
   <div style="display:flex;gap:6px">
    ${canEdit ? `<button type="button" class="a-btn" data-action="create-chart">+ Nytt diagram</button>` : ''}
    <button type="button" class="a-btn" data-charts-toggle>Dölj diagram ▴</button>
   </div>
  </div>
  <div class="a-charts-grid${hasSingle ? ' is-single' : ''}">
   ${charts
    .map(ch => {
     const ds = extractChartDataset(host.workingDoc(), sheet.id, ch, {
      themeId
     });
     const isWide = host.expandedChartId === ch.id;
     const isPicking = host.editingChartRangeId === ch.id;
     const hasLegend = (ds.series.length > 1 || ds.hasMultiverseShadow) && ch.type !== 'donut';
     const dockSize = computeDockChartSvgSize({
      dockHeight: host.dockChartHeight || 220,
      containerWidth,
      chartCount: charts.length,
      isWide,
      isPicking,
      hasLegend
     });
     const svg = renderChartSvg(ds, {
      type: ch.type,
      width: dockSize.width,
      height: dockSize.height,
      showValues: ch.showValues !== false,
      themeMode,
      themeId,
      interactive: canEdit && !host.isTimeTraveling() && !host.previewProposalId
     });
     return `<article class="a-chart-card${isWide ? ' is-wide' : ''}${isPicking ? ' is-picking' : ''}" data-chart-card="${escHtml(ch.id)}">
      <div class="a-chart-head">
       <input type="text" class="a-chart-title" data-chart-title="${escHtml(ch.id)}" value="${escHtml(ch.title)}" aria-label="Diagrammets titel" ${canEdit ? '' : 'readonly'}>
       <button type="button" class="a-chart-range-btn${isPicking ? ' on' : ''}" data-chart-pick-range="${escHtml(ch.id)}" title="Klicka för att välja/ändra cellurval">${isPicking ? '⌖ Välj celler…' : `⌖ ${escHtml(ch.range)}`}</button>
       <div class="a-chart-types">
        ${ARK_CHART_TYPES.map(
         t =>
          `<button type="button" class="a-fx-chip${ch.type === t ? ' on' : ''}" data-chart-type="${escHtml(ch.id)}" data-type="${t}" ${canEdit ? '' : 'disabled'}>${escHtml(ARK_CHART_TYPE_LABELS[t] || t)}</button>`
        ).join('')}
       </div>
       <div style="display:flex;gap:4px">
        <button type="button" class="a-btn" style="height:22px;padding:0 6px;font-size:10.5px" data-chart-enlarge="${escHtml(ch.id)}" title="Förstora diagram (dubbelklick)">⤢</button>
        <button type="button" class="a-btn" style="height:22px;padding:0 6px;font-size:10.5px" data-chart-placement="${escHtml(ch.id)}" data-target-placement="overlay" title="Placera fritt ovanpå tabellens celler">⊞ Ovanpå ark</button>
        <button type="button" class="a-btn" style="height:22px;padding:0 6px;font-size:10.5px" data-chart-expand="${escHtml(ch.id)}" title="Växla storlek">${isWide ? 'Mindre' : 'Stor'}</button>
        <button type="button" class="a-btn" style="height:22px;padding:0 6px;font-size:10.5px" data-chart-deck="${escHtml(ch.id)}" title="Skicka till Deck">→ Deck</button>
        ${canEdit ? `<button type="button" class="a-btn" style="height:22px;padding:0 6px;font-size:11px" data-chart-del="${escHtml(ch.id)}" title="Ta bort diagram">×</button>` : ''}
       </div>
      </div>
      ${isPicking ? renderChartRangePickerHtml(host, sheet, ch) : ''}
      <div class="a-chart-dock-body" data-chart-body="${escHtml(ch.id)}" style="height:${dockSize.bodyHeight}px" title="${canEdit ? 'Klicka på diagrammet för att ändra cellurval' : ''}">${svg}</div>
      ${
       hasLegend
        ? `<div class="a-chart-legend">${ds.series
           .map(s => `<span class="a-chart-leg-item"><span class="a-chart-leg-dot" style="background:${s.color}"></span><span>${escHtml(s.name)}</span></span>`)
           .join(
            ''
           )}${ds.hasMultiverseShadow ? `<span class="a-chart-leg-item"><span class="a-chart-leg-dot is-shadow"></span><span>Värld B (streckad)</span></span>` : ''}</div>`
        : ''
      }
     </article>`;
    })
    .join('')}
  </div>
  <div class="a-charts-dock-resize" data-dock-resize title="Dra för att ändra höjd på diagrampanelen"></div>
 </section>`;
}

export function renderOverlayChartsHtml(host, sheet, themeId, colLeft, rowTop, scale = 1) {
 const charts = Object.values(sheet?.charts || {}).filter(ch => (ch?.placement || 'overlay') !== 'dock');
 if (!charts.length) return '';
 const themeMode = getStudioTheme(themeId).mode === 'light' ? 'light' : 'dark';
 const canEdit = canEditArk(host.doc, host.me);
 const logicalColLeft = colLeft.map(v => Math.round(v / scale));
 const logicalRowTop = rowTop.map(v => Math.round(v / scale));
 const viewportW = Math.max(320, host.shell?.querySelector?.('.a-grid-wrap')?.clientWidth || host.shell?.clientWidth || globalThis.innerWidth || 1200);

 return charts
  .map((ch, idx) => {
   const layout = normalizeChartLayout(ch);
   const fallback = computeDefaultChartFrame(sheet, ch.range, {
    colLeft: logicalColLeft,
    rowTop: logicalRowTop,
    existingCount: idx
   });
   const rawW = Math.round((layout.width || 440) * scale);
   const width = Math.min(rawW, Math.max(260, viewportW - 24));
   const height = Math.round((layout.height || 270) * scale);
   const rawX = Math.round((layout.x ?? fallback.x) * scale);
   const x = Math.max(12, Math.min(rawX, Math.max(12, viewportW - width - 16)));
   const y = Math.round((layout.y ?? fallback.y) * scale);
   const isSelected = host.selectedChartId === ch.id;
   const isPicking = host.editingChartRangeId === ch.id;
   const ds = extractChartDataset(host.workingDoc(), sheet.id, ch, {
    themeId
   });
   const hasLegend = (ds.series.length > 1 || ds.hasMultiverseShadow) && ch.type !== 'donut';
   const svgW = Math.max(220, width - 20);
   const svgH = Math.max(110, height - (isPicking ? 106 : 74) - (hasLegend ? 22 : 0));
   const svg = renderChartSvg(ds, {
    type: ch.type,
    width: svgW,
    height: svgH,
    showValues: ch.showValues !== false,
    themeMode,
    themeId,
    interactive: canEdit && !host.isTimeTraveling() && !host.previewProposalId
   });
   return `<article class="a-overlay-chart${isSelected ? ' is-selected' : ''}${isPicking ? ' is-picking' : ''}" data-overlay-chart="${escHtml(ch.id)}" style="left:${x}px;top:${y}px;width:${width}px;height:${height}px">
    <div class="a-overlay-chart-head" data-chart-drag="${escHtml(ch.id)}" title="${canEdit ? 'Dra för att flytta diagrammet över cellerna' : ''}">
     <span class="a-chart-grip" aria-hidden="true">⠿</span>
     <input type="text" class="a-chart-title" data-chart-title="${escHtml(ch.id)}" value="${escHtml(ch.title)}" aria-label="Diagrammets titel" ${canEdit ? '' : 'readonly'}>
     <button type="button" class="a-chart-range-btn${isPicking ? ' on' : ''}" data-chart-pick-range="${escHtml(ch.id)}" title="Klicka för att välja eller ändra cellurval">${isPicking ? '⌖ Välj celler…' : `⌖ ${escHtml(ch.range)}`}</button>
     <div class="a-overlay-chart-actions">
      <button type="button" class="a-btn a-chart-mini" data-chart-copy="${escHtml(ch.id)}" title="Kopiera diagramdata till urklipp">⧉</button>
      <button type="button" class="a-btn a-chart-mini" data-chart-enlarge="${escHtml(ch.id)}" title="Förstora diagram (dubbelklick)">⤢</button>
      ${canEdit ? `<button type="button" class="a-btn a-chart-mini" data-chart-placement="${escHtml(ch.id)}" data-target-placement="dock" title="Fäst diagram i övre panel">⬒</button>` : ''}
      <button type="button" class="a-btn a-chart-mini" data-chart-deck="${escHtml(ch.id)}" title="Skicka till Deck">→Deck</button>
      ${canEdit ? `<button type="button" class="a-btn a-chart-mini" data-chart-del="${escHtml(ch.id)}" title="Ta bort diagram">×</button>` : ''}
     </div>
    </div>
    <div class="a-overlay-chart-types">
     ${ARK_CHART_TYPES.map(
      t =>
       `<button type="button" class="a-fx-chip${ch.type === t ? ' on' : ''}" data-chart-type="${escHtml(ch.id)}" data-type="${t}" ${canEdit ? '' : 'disabled'}>${escHtml(ARK_CHART_TYPE_LABELS[t] || t)}</button>`
     ).join('')}
    </div>
    ${isPicking ? renderChartRangePickerHtml(host, sheet, ch) : ''}
    <div class="a-overlay-chart-body" data-chart-body="${escHtml(ch.id)}" title="${canEdit ? 'Klicka på diagrammet för att ändra urval' : ''}">${svg}</div>
    ${
     hasLegend
      ? `<div class="a-chart-legend a-overlay-chart-leg">${ds.series
         .map(s => `<span class="a-chart-leg-item"><span class="a-chart-leg-dot" style="background:${s.color}"></span><span>${escHtml(s.name)}</span></span>`)
         .join(
          ''
         )}${ds.hasMultiverseShadow ? `<span class="a-chart-leg-item"><span class="a-chart-leg-dot is-shadow"></span><span>Värld B (streckad)</span></span>` : ''}</div>`
      : ''
    }
    ${canEdit ? `<div class="a-chart-resize" data-chart-resize="${escHtml(ch.id)}" title="Dra för att ändra storlek på diagrammet"></div>` : ''}
   </article>`;
  })
  .join('');
}

export function renderChartsOnlyStageHtml(host, sheet, themeId) {
 const layers = normalizeViewLayers(host.viewLayers);
 if (layers.showGrid || !layers.showCharts) return '';
 const charts = Object.values(sheet?.charts || {});
 const themeMode = getStudioTheme(themeId).mode === 'light' ? 'light' : 'dark';
 const canEdit = canEditArk(host.doc, host.me);
 if (!charts.length) {
  return `<div class="a-charts-only-stage">
   <div class="a-charts-only-empty">
    <strong>Endast diagram</strong>
    <span>Det finns inga diagram på det här bladet ännu.</span>
    <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap">
     ${canEdit ? `<button type="button" class="a-btn primary" data-action="create-chart">+ Skapa diagram</button>` : ''}
     <button type="button" class="a-btn" data-view-reset-inline>Visa tabell igen</button>
    </div>
   </div>
  </div>`;
 }
 return `<div class="a-charts-only-stage"><div class="a-charts-only-grid">${charts
  .map(ch => {
   const ds = extractChartDataset(host.workingDoc(), sheet.id, ch, {
    themeId
   });
   const svg = renderChartSvg(ds, {
    type: ch.type,
    width: 560,
    height: 270,
    showValues: ch.showValues !== false,
    themeMode,
    themeId,
    interactive: canEdit && !host.isTimeTraveling() && !host.previewProposalId
   });
   return `<article class="a-chart-card is-wide" data-chart-card="${escHtml(ch.id)}">
    <div class="a-chart-head">
     <strong>${escHtml(ch.title || 'Diagram')}</strong>
     <span class="a-chart-range-btn">⌖ ${escHtml(ch.range)}</span>
    </div>
    <div class="a-chart-dock-body" style="height:270px">${svg}</div>
   </article>`;
  })
  .join('')}</div></div>`;
}
