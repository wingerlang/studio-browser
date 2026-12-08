// Popover-rendering, positionering och stängningshantering för Concept | Ark.

import {iconSvg} from '../../suite/icons.mjs';
import {escHtml, renderThemePickerOptions} from '../../suite/tokens.mjs';
import {collectWorkbookAssertions} from '../assertions.mjs';
import {analyzeSheetFormulaRows} from '../calcRows.mjs';
import {buildQuickCalcFormula, cellKey, colIndexToLabel, previewFormulaResult} from '../formula.mjs';
import {expandBoundsForMerges} from '../merges.mjs';
import {analyzeMergeSelection, computePopulatedMergeBounds} from '../mergeStrategies.mjs';
import {canEditArk} from '../model.mjs';
import {mergeRuleTemplates} from '../ruleTemplates.mjs';
import {detectAdjacentSortData} from '../sort.mjs';
import {hasArkEditLog} from '../timeline.mjs';
import {XRAY_LENSES, analyzeSheetXray} from '../xray.mjs';
import {renderAssertPopoverHtml} from './assertPopover.mjs';
import {renderCalcRowsPopoverHtml} from './calcRowsPopover.mjs';
import {renderLockPopoverHtml} from './lockPopover.mjs';
import {getGroupEstimateSpec} from '../groupEstimate.mjs';
import {renderGroupEstimatePopoverHtml} from './groupEstimatePopover.mjs';
import {renderMergePopoverHtml} from './mergePopover.mjs';
import {renderProbInspectorPopoverHtml} from './probPopover.mjs';
import {renderColorAndRulesPopoverHtml} from './rulesPopover.mjs';
import {renderScenarioPopoverHtml} from './scenarioPopover.mjs';
import {renderTableSmartPopoverHtml, renderTableTotalFnPopoverHtml} from './tableSmartPopover.mjs';
import {renderViewLayersPopoverHtml} from './viewLayersPopover.mjs';
import {renderXrayPopoverHtml} from './xrayPopover.mjs';

export function hasOpenPopover(host) {
 return Boolean(
  host.themePopOpen ||
   host.colorPopOpen ||
   host.sendPopOpen ||
   host.freezePopOpen ||
   host.calcPopOpen ||
   host.viewPopOpen ||
   host.mergePopOpen ||
   host.xrayPopOpen ||
   host.sortPopOpen ||
   host.scenarioPopOpen ||
   host.assertPopOpen ||
   host.probPopKey ||
   host.lockPopKey ||
   host.gePopKey ||
   host.activeTableFilterPop ||
   host.tableSmartPopId ||
   host.tableTotalFnPop ||
   host.quickCalcPop
 );
}

export function closeAllPopovers(host) {
 host.themePopOpen = false;
 host.colorPopOpen = false;
 host.sendPopOpen = false;
 host.freezePopOpen = false;
 host.calcPopOpen = false;
 host.viewPopOpen = false;
 host.mergePopOpen = false;
 host.xrayPopOpen = false;
 host.sortPopOpen = false;
 host.scenarioPopOpen = false;
 host.assertPopOpen = false;
 host.probPopKey = null;
 host.lockPopKey = null;
 host.lockDraft = null;
 host.gePopKey = null;
 host.activeTableFilterPop = null;
 host.tableSmartPopId = null;
 host.tableTotalFnPop = null;
 host.quickCalcPop = null;
}

export function positionFixedPopovers(host) {
 if (!host.shell) return;
 const place = (popSel, triggerSel, {alignRight = false} = {}) => {
  const pop = host.shell.querySelector(popSel);
  const trg = host.shell.querySelector(triggerSel);
  if (!pop || !trg) return;
  const rect = trg.getBoundingClientRect();
  const popW = pop.offsetWidth || 260;
  const vw = globalThis.innerWidth || 1200;
  const vh = globalThis.innerHeight || 800;
  const rawLeft = alignRight ? rect.right - popW : rect.left;
  const left = Math.max(8, Math.min(vw - popW - 8, rawLeft));
  const top = Math.max(8, Math.min(vh - Math.min(pop.offsetHeight || 220, vh - 24) - 8, rect.bottom + 6));
  pop.style.left = `${Math.round(left)}px`;
  pop.style.right = 'auto';
  pop.style.top = `${Math.round(top)}px`;
 };
 if (host.colorPopOpen) place('[data-color-pop]', '[data-action="color-pop"]');
 if (host.themePopOpen)
  place('[data-theme-pop]', '[data-action="theme-pop"]', {
   alignRight: true
  });
 if (host.sendPopOpen) place('[data-send-pop]', '[data-action="send-pop"]', {alignRight: true});
 if (host.freezePopOpen) place('[data-freeze-pop]', '[data-action="freeze-pop"]');
 if (host.calcPopOpen) place('[data-calc-pop]', '[data-action="calc-pop"]', {alignRight: true});
 if (host.viewPopOpen) place('[data-view-pop]', '[data-action="view-pop"]');
 if (host.mergePopOpen) {
  const sheet = host.activeSheet();
  const b = sheet ? expandBoundsForMerges(sheet.merges, host.selectionBounds()) : null;
  const originKey = b ? cellKey(b.c1, b.r1) : '';
  if (host.mergePopAnchor === 'cell' && originKey && host.shell.querySelector(`[data-key="${originKey}"]`)) {
   place('[data-merge-pop]', `[data-key="${originKey}"]`);
  } else {
   place('[data-merge-pop]', '[data-action="merge-cells"]');
  }
 }
 if (host.xrayPopOpen) place('[data-xray-pop]', '[data-action="xray-pop"]');
 if (host.sortPopOpen) place('[data-sort-pop]', '[data-action="sort-pop"]');
 if (host.scenarioPopOpen)
  place('.a-scenario-pop', '[data-action="scenario-pop"]', {
   alignRight: true
  });
 if (host.assertPopOpen)
  place('[data-assert-pop]', '[data-action="assert-pop"]', {
   alignRight: true
  });
 if (host.probPopKey) {
  const escKey = escHtml(host.probPopKey);
  place('[data-prob-pop]', `[data-prob-inspect="${escKey}"]`);
  if (!host.shell.querySelector(`[data-prob-inspect="${escKey}"]`)) {
   place('[data-prob-pop]', `[data-key="${escKey}"], [data-cell-key="${escKey}"]`);
  }
 }
 if (host.lockPopKey) {
  const escKey = escHtml(host.lockPopKey);
  const circuitSel = `[data-circuit-lock="${escKey}"], [data-node-id="cell:${escKey}"]`;
  const gridSel = `[data-key="${escKey}"], [data-cell-key="${escKey}"]`;
  if (host.circuitMode && host.shell.querySelector(circuitSel)) {
   place('[data-lock-pop]', circuitSel);
  } else if (host.shell.querySelector(gridSel)) {
   place('[data-lock-pop]', gridSel);
  } else {
   const pop = host.shell.querySelector('[data-lock-pop]');
   if (pop) {
    const vw = globalThis.innerWidth || 1200;
    const vh = globalThis.innerHeight || 800;
    const popW = pop.offsetWidth || 288;
    const popH = pop.offsetHeight || 220;
    pop.style.left = `${Math.round(Math.max(8, (vw - popW) / 2))}px`;
    pop.style.right = 'auto';
    pop.style.top = `${Math.round(Math.max(8, (vh - popH) / 2))}px`;
   }
  }
 }
 if (host.gePopKey) {
  const escKey = escHtml(host.gePopKey);
  place('[data-ge-pop]', `[data-ge-open="${escKey}"], [data-circuit-ge="${escKey}"]`);
  if (!host.shell.querySelector(`[data-ge-open="${escKey}"], [data-circuit-ge="${escKey}"]`)) {
   place('[data-ge-pop]', `[data-key="${escKey}"], [data-cell-key="${escKey}"]`);
  }
 }
 if (host.activeTableFilterPop) {
  place('[data-tbl-filter-pop]', `[data-tbl-filter="${host.activeTableFilterPop.tableId}"][data-tbl-col="${host.activeTableFilterPop.col}"]`);
 }
 if (host.tableSmartPopId) {
  place('[data-tbl-smart-pop]', `[data-table-smart-trigger="${escHtml(host.tableSmartPopId)}"]`);
 }
 if (host.tableTotalFnPop) {
  place('[data-tbl-total-fn-pop]', `[data-tbl-total-fn-btn="${escHtml(host.tableTotalFnPop.tableId)}"][data-tbl-col="${host.tableTotalFnPop.col}"]`);
 }
}

export function renderQuickCalcPopoverHtml(host, sheet, _evalCells) {
 const qc = host.quickCalcPop;
 if (!qc || !sheet) return '';
 const formula = buildQuickCalcFormula(qc.fn, qc.rangeRef);
 const previewKey = qc.hereKey || qc.belowKey;
 const res = previewFormulaResult(host.workingDoc(), sheet.id, previewKey, formula, {now: new Date(), roomContext: host.getRoomContextValue()});
 const valText = res?.error ? res.error : res?.display || String(res?.value ?? '');
 const fns = ['SUMMA', 'MEDEL', 'ANTAL', 'MIN', 'MAX'];
 const belowBtnText = qc.belowOccupied ? `↓ Flytta undan & placera (${qc.belowKey})` : `↓ Placera nedanför (${qc.belowKey})`;
 const belowTitle = qc.belowOccupied
  ? `Infogar en rad före ${qc.belowKey} så befintligt värde flyttas ned och lägger ${formula}`
  : `Lägger ${formula} i ${qc.belowKey}`;
 const rightBtnText = qc.rightOccupied ? `→ Flytta undan & placera (${qc.rightKey})` : `→ Placera till höger (${qc.rightKey})`;
 const rightTitle = qc.rightOccupied
  ? `Infogar en kolumn före ${qc.rightKey} så befintligt värde flyttas åt höger och lägger ${formula}`
  : `Lägger ${formula} i ${qc.rightKey}`;
 return `<div class="a-qcalc-pop" role="dialog" aria-label="Snabbräkning och placering">
  <div class="a-qcalc-head">
   <div>
    <div style="font-size:11px;color:var(--muted)">${escHtml(qc.fn)}(${escHtml(qc.rangeRef)})</div>
    <div class="a-qcalc-val">${escHtml(valText)}</div>
   </div>
   <button type="button" class="a-btn" data-qcalc-place="close" aria-label="Stäng">×</button>
  </div>
  <div class="a-qcalc-fns">
   ${fns.map(f => `<button type="button" class="a-fx-chip${qc.fn === f ? ' on' : ''}" style="${qc.fn === f ? 'border-color:var(--accent);color:var(--accent)' : ''}" data-qcalc-fn="${f}">${f}</button>`).join('')}
  </div>
  <div class="a-qcalc-acts">
   ${qc.hereKey ? `<button type="button" class="a-btn primary" data-qcalc-place="here" title="Lägger ${escHtml(formula)} i ${escHtml(qc.hereKey)}">Placera här (${escHtml(qc.hereKey)})</button>` : ''}
   <button type="button" class="a-btn${qc.hereKey ? '' : ' primary'}" data-qcalc-place="below" title="${escHtml(belowTitle)}">${escHtml(belowBtnText)}</button>
   <button type="button" class="a-btn" data-qcalc-place="right" title="${escHtml(rightTitle)}">${escHtml(rightBtnText)}</button>
   <button type="button" class="a-btn" data-qcalc-place="pick">${iconSvg('target', {size: 12})}<span>Välj cell på arket…</span></button>
   <button type="button" class="a-btn" data-qcalc-place="copy">${iconSvg('clipboard', {size: 12})}<span>Kopiera värdet (${escHtml(valText)})</span></button>
  </div>
 </div>`;
}

export function renderSortPopoverHtml(host, sheet) {
 if (!sheet) return '';
 const bounds = host.selectionBounds();
 const col = host.activeCell.col;
 const row = host.activeCell.row;
 const colLbl = colIndexToLabel(col);
 const colRangeLbl = bounds.c1 === bounds.c2 ? colLbl : `${colIndexToLabel(bounds.c1)}–${colIndexToLabel(bounds.c2)}`;
 const rowRangeLbl = bounds.r1 === bounds.r2 ? String(row + 1) : `${bounds.r1 + 1}–${bounds.r2 + 1}`;
 const draft = host.sortDraft || {
  axis: 'rows',
  scope: 'rows',
  keepHeaderRow: true,
  keepHeaderCol: false
 };
 const axis = draft.axis === 'cols' ? 'cols' : 'rows';
 const scope = axis === 'cols' ? (draft.scope === 'row' ? 'row' : 'cols') : draft.scope === 'col' ? 'col' : 'rows';
 const selectedTbl = host.selectedTable(sheet);
 const activeSort = sheet.sortState || null;
 const hasAnySort = Boolean(activeSort || selectedTbl?.sortDir);
 const adj = detectAdjacentSortData(sheet, {
  axis,
  col,
  row,
  colStart: bounds.c1,
  colEnd: bounds.c2,
  rowStart: bounds.r1,
  rowEnd: bounds.r2,
  keepHeaderRow: draft.keepHeaderRow,
  keepHeaderCol: draft.keepHeaderCol
 });

 const activeDesc = activeSort
  ? activeSort.axis === 'cols'
   ? `Kolumner sorterade efter rad ${activeSort.row + 1} (${activeSort.dir === 'desc' ? 'Ö–A' : 'A–Ö'})`
   : `Rader sorterade efter kolumn ${colIndexToLabel(activeSort.col)} (${activeSort.dir === 'desc' ? 'Ö–A' : 'A–Ö'})`
  : selectedTbl?.sortDir
    ? `Tabell "${selectedTbl.name}" sorterad (${colIndexToLabel(selectedTbl.sortCol)} ${selectedTbl.sortDir === 'desc' ? 'Ö–A' : 'A–Ö'})`
    : '';

 return `<div class="a-sort-pop" data-sort-pop role="dialog" aria-label="Sortera rader eller kolumner">
  <div class="a-pop-head">
   <span>Sortera ${selectedTbl && axis === 'rows' && scope === 'rows' ? `· ${escHtml(selectedTbl.name)}` : 'bladet'}</span>
   <button type="button" class="a-btn" style="height:20px;padding:0 6px" data-sort-close aria-label="Stäng">×</button>
  </div>
  ${activeDesc ? `<div class="a-sort-active"><span>${escHtml(activeDesc)}</span><button type="button" class="a-btn primary" style="height:22px;padding:0 7px;font-size:11px" data-sort-run="none">↺ Återgå till normal</button></div>` : ''}
  <div class="a-sort-sec">
   <span class="a-sort-lbl">Vad vill du sortera?</span>
   <div class="a-sort-seg">
    <button type="button" class="a-fx-chip${axis === 'rows' ? ' on' : ''}" data-sort-axis="rows">Rader (efter kol ${escHtml(colLbl)})</button>
    <button type="button" class="a-fx-chip${axis === 'cols' ? ' on' : ''}" data-sort-axis="cols">Kolumner (efter rad ${row + 1})</button>
   </div>
  </div>
  ${
   adj.hasOtherValues
    ? `<div class="a-sort-warn">${
       axis === 'rows'
        ? `Andra värden finns på samma rader (kol ${escHtml(adj.otherColLabels.slice(0, 6).join(', '))}${adj.otherColLabels.length > 6 ? '…' : ''}). Välj hur de ska hanteras:`
        : `Andra värden finns i samma kolumner (rad ${escHtml(
           adj.otherRows
            .slice(0, 6)
            .map(r => r + 1)
            .join(', ')
          )}${adj.otherRows.length > 6 ? '…' : ''}). Välj hur de ska hanteras:`
      }</div>`
    : ''
  }
  <div class="a-sort-sec">
   <span class="a-sort-lbl">Omfattning</span>
   <div class="a-sort-scope">
    ${
     axis === 'rows'
      ? `<button type="button" class="a-pop-item${scope === 'rows' ? ' is-picked' : ''}" data-sort-scope="rows"><span>Hela rader (håll ihop alla kolumner)</span>${scope === 'rows' ? '<span class="a-pop-sub">Vald</span>' : ''}</button>
         <button type="button" class="a-pop-item${scope === 'col' ? ' is-picked' : ''}" data-sort-scope="col"><span>Endast kolumn ${escHtml(colRangeLbl)}</span>${scope === 'col' ? '<span class="a-pop-sub">Vald</span>' : ''}</button>`
      : `<button type="button" class="a-pop-item${scope === 'cols' ? ' is-picked' : ''}" data-sort-scope="cols"><span>Hela kolumner (flytta hela kolumner)</span>${scope === 'cols' ? '<span class="a-pop-sub">Vald</span>' : ''}</button>
         <button type="button" class="a-pop-item${scope === 'row' ? ' is-picked' : ''}" data-sort-scope="row"><span>Endast rad ${escHtml(rowRangeLbl)}</span>${scope === 'row' ? '<span class="a-pop-sub">Vald</span>' : ''}</button>`
    }
   </div>
  </div>
  <label class="a-tbl-val-item" style="padding:2px 4px">
   <input type="checkbox" class="a-chk" data-sort-keep-hdr ${(axis === 'rows' ? draft.keepHeaderRow : draft.keepHeaderCol) ? 'checked' : ''}>
   <span>${axis === 'rows' ? 'Behåll rubrikrad (rad 1) överst' : 'Behåll etikettkolumn (kol A) längst till vänster'}</span>
  </label>
  <div class="a-sort-actions">
   <button type="button" class="a-btn" data-sort-run="asc">↑ Stigande (A–Ö)</button>
   <button type="button" class="a-btn" data-sort-run="desc">↓ Fallande (Ö–A)</button>
   <button type="button" class="a-btn" data-sort-run="none" ${hasAnySort ? '' : 'disabled'}>↺ Normal</button>
  </div>
 </div>`;
}

export function renderActivePopoversHtml(host, sheet, themeId, palette) {
 if (!sheet) return '';
 const rangeRef = host.selectionRangeRef();
 const frozenRows = Math.max(0, Number(sheet.frozenRows) || 0);
 const parts = [];
 if (host.colorPopOpen) {
  const draft = {scope: `col:${host.activeCell.col}`, ...host.ruleDraft};
  const templates = mergeRuleTemplates(host.doc?.ruleTemplates || {}, host.personalRuleTemplates || []);
  parts.push(
   renderColorAndRulesPopoverHtml({
    sheet,
    activeCol: host.activeCell.col,
    activeRow: host.activeCell.row,
    rangeRef,
    themeId,
    palette,
    activeCellBg: String(sheet.cells?.[cellKey(host.activeCell.col, host.activeCell.row)]?.bg || ''),
    draft,
    templates,
    quickRuleText: host.quickRuleText,
    quickRuleError: host.quickRuleError
   })
  );
 }
 if (host.themePopOpen) {
  parts.push(`<div class="a-theme-pop" data-theme-pop role="dialog" aria-label="Byt tema">${renderThemePickerOptions(themeId)}</div>`);
 }
 if (host.sendPopOpen) {
  const activeRec = host.evaluatedSheet(sheet.id).cells?.[cellKey(host.activeCell.col, host.activeCell.row)];
  const activeRaw = sheet.cells?.[cellKey(host.activeCell.col, host.activeCell.row)]?.raw || '';
  const canWidget = Boolean(
   !activeRaw.startsWith('=') && (typeof activeRec?.numeric === 'number' || sheet.columns?.[String(host.activeCell.col)]?.type === 'checkbox')
  );
  parts.push(`<div class="a-send-pop" data-send-pop role="menu" aria-label="Skicka till Concept-verktyg">
   <div class="a-pop-head">Skicka ${escHtml(rangeRef)} till…</div>
   <button type="button" class="a-pop-item" data-send-menu="notes" data-send-mode="live"><span>${iconSvg('bolt', {size: 12})} Concept | Notes (live)</span><span class="a-pop-sub">Synkas</span></button>
   <button type="button" class="a-pop-item" data-send-menu="notes" data-send-mode="copy"><span>Concept | Notes (kopia)</span><span class="a-pop-sub">Statisk</span></button>
   <button type="button" class="a-pop-item" data-send-menu="deck"><span>Concept | Deck</span><span class="a-pop-sub">Slides</span></button>
   <button type="button" class="a-pop-item" data-send-menu="whiteboard"><span>Concept | Board</span><span class="a-pop-sub">Tavla</span></button>
   <button type="button" class="a-pop-item" data-send-menu="live-board"><span>⇄ Synka 1:1 med Board</span><span class="a-pop-sub">Live</span></button>
   <button type="button" class="a-pop-item" data-send-menu="vault-ark"><span>${iconSvg('lock', {size: 12})} Skapa skyddat Chefs-Ark (speglar A–C)</span><span class="a-pop-sub">Vault</span></button>
   ${canWidget ? `<div style="height:1px;background:var(--border);margin:2px 0"></div><button type="button" class="a-pop-item" data-send-menu="widget"><span>${iconSvg('sliders', {size: 12})} Skapa interaktivt reglage</span><span class="a-pop-sub">Widget</span></button>` : ''}
  </div>`);
 }
 if (host.freezePopOpen) {
  const frozenCols = Math.max(0, Number(sheet.frozenCols) || 0);
  const curRow = host.activeCell.row + 1;
  const curCol = host.activeCell.col + 1;
  const curColLbl = colIndexToLabel(host.activeCell.col);
  parts.push(`<div class="a-freeze-pop" data-freeze-pop role="menu" aria-label="Lås sidhuvud, rader och kolumner">
   <div class="a-pop-head">Lås rader &amp; kolumner (${frozenRows} ${frozenRows === 1 ? 'rad' : 'rader'} · ${frozenCols} kol)</div>
   <div style="padding:2px 8px 6px;font-size:10.5px;color:var(--muted)">Kolumnhuvud (A, B, C…) &amp; radnummer är alltid låsta vid scrollning.</div>
   <button type="button" class="a-pop-item" data-freeze-rows="1"><span>${iconSvg('lock', {size: 12})} Lås sidhuvud / rad 1</span>${frozenRows === 1 ? '<span class="a-pop-sub">Aktiv</span>' : ''}</button>
   ${curRow > 1 && curRow <= 10 ? `<button type="button" class="a-pop-item" data-freeze-rows="${curRow}"><span>${iconSvg('snowflake', {size: 12})} Frys t.o.m. rad ${curRow}</span>${frozenRows === curRow ? '<span class="a-pop-sub">Aktiv</span>' : ''}</button>` : ''}
   <button type="button" class="a-pop-item" data-freeze-cols="1"><span>${iconSvg('lock', {size: 12})} Lås kolumn A</span>${frozenCols === 1 ? '<span class="a-pop-sub">Aktiv</span>' : ''}</button>
   ${curCol > 1 && curCol <= 5 ? `<button type="button" class="a-pop-item" data-freeze-cols="${curCol}"><span>${iconSvg('lock', {size: 12})} Lås t.o.m. kolumn ${escHtml(curColLbl)}</span>${frozenCols === curCol ? '<span class="a-pop-sub">Aktiv</span>' : ''}</button>` : ''}
   <button type="button" class="a-pop-item" data-freeze-reset ${frozenRows === 0 && frozenCols === 0 ? 'disabled' : ''}><span>Lås upp alla frysningar</span></button>
   <div style="padding:4px 8px 2px;font-size:10.5px;color:var(--muted)">Tips: dra i listen vid hörnet ◢ för att låsa fritt.</div>
  </div>`);
 }
 if (host.calcPopOpen) {
  parts.push(
   renderCalcRowsPopoverHtml({
    prefs: host.calcRowPrefs,
    analysis: analyzeSheetFormulaRows(sheet, host.evaluatedSheet(sheet.id).cells || {})
   })
  );
 }
 if (host.viewPopOpen) {
  const chartCount = Object.values(sheet.charts || {}).length;
  const formulaCount = analyzeSheetFormulaRows(sheet, host.evaluatedSheet(sheet.id).cells || {}).totalFormulaCells;
  const hasHistory = hasArkEditLog(host.doc);
  parts.push(
   renderViewLayersPopoverHtml({
    layers: host.viewLayers,
    chartCount,
    formulaCount,
    allowReactions: Boolean(sheet.allowReactions),
    canToggleReactions: host.canMutateDoc() && !host.isTimeTraveling(),
    hasHistory,
    timelineOpen: Boolean(host.timelineOpen || host.isTimeTraveling?.())
   })
  );
 }
 if (host.mergePopOpen) {
  const bounds = expandBoundsForMerges(sheet.merges, host.selectionBounds());
  const evalCells = host.evaluatedSheet(sheet.id).cells || {};
  const analysis = bounds ? analyzeMergeSelection(sheet, bounds, evalCells) : null;
  if (analysis?.hasChoice) {
   const populatedBounds = computePopulatedMergeBounds(sheet, bounds);
   const scope = populatedBounds && host.mergePopScope !== 'full' ? 'populated' : 'full';
   const activeBounds = scope === 'populated' && populatedBounds ? populatedBounds : bounds;
   parts.push(
    renderMergePopoverHtml({
     rangeRef: `${cellKey(activeBounds.c1, activeBounds.r1)}:${cellKey(activeBounds.c2, activeBounds.r2)}`,
     fullRangeRef: `${cellKey(bounds.c1, bounds.r1)}:${cellKey(bounds.c2, bounds.r2)}`,
     populatedRangeRef: populatedBounds ? `${cellKey(populatedBounds.c1, populatedBounds.r1)}:${cellKey(populatedBounds.c2, populatedBounds.r2)}` : null,
     scope,
     analysis
    })
   );
  }
 }
 if (host.xrayPopOpen) {
  const curLens = XRAY_LENSES.includes(host.xrayLens) ? host.xrayLens : 'lineage';
  const activeKey = cellKey(host.activeCell.col, host.activeCell.row);
  const evalCells = host.evaluatedSheet(sheet.id).cells || {};
  const analysis =
   host._lastXrayAnalysis?.lens === curLens && (host.xrayPinned || host.xrayAltHeld)
    ? host._lastXrayAnalysis
    : analyzeSheetXray(host.workingDoc(), sheet.id, curLens, {
       evalCells,
       activeKey,
       targetKey: host.xraySensitivityTarget,
       mcByFullId: host._mcCache?.byFullId || null,
       externalUsages: host.externalUsages || []
      });
  parts.push(
   renderXrayPopoverHtml({
    active: Boolean(host.xrayPinned || host.xrayAltHeld),
    lens: curLens,
    analysis,
    sheet,
    activeKey
   })
  );
 }
 if (host.activeTableFilterPop) parts.push(host.renderTableFilterPopoverHtml(sheet));
 if (host.tableSmartPopId) parts.push(renderTableSmartPopoverHtml(host, sheet));
 if (host.tableTotalFnPop) parts.push(renderTableTotalFnPopoverHtml(host, sheet));
 if (host.sortPopOpen) parts.push(renderSortPopoverHtml(host, sheet));
 if (host.scenarioPopOpen) {
  parts.push(
   renderScenarioPopoverHtml({
    doc: host.doc,
    scenarioDraftName: host.scenarioDraftName,
    showScenarioDiff: host.showScenarioDiff,
    canEdit: canEditArk(host.doc, host.me),
    previewProposalId: host.previewProposalId,
    sandboxActive: Array.isArray(host.sandboxDraftOps),
    sandboxOpCount: Array.isArray(host.sandboxDraftOps) ? host.sandboxDraftOps.length : 0
   })
  );
 }
 if (host.assertPopOpen) {
  const summary = collectWorkbookAssertions(host.workingDoc(), host.evaluatedWorkbook());
  parts.push(
   renderAssertPopoverHtml({
    summary,
    canEdit: canEditArk(host.doc, host.me)
   })
  );
 }
 if (host.probPopKey) {
  const dist = host.probDistForCell(sheet.id, host.probPopKey);
  if (dist)
   parts.push(
    renderProbInspectorPopoverHtml({
     sheet,
     cellKey: host.probPopKey,
     dist
    })
   );
 }
 if (host.lockPopKey) {
  parts.push(renderLockPopoverHtml(host, sheet, host.evaluatedSheet(sheet.id).cells || {}));
 }
 if (host.gePopKey) {
  const geSpec = getGroupEstimateSpec(sheet, host.gePopKey);
  const dist = host.probDistForCell(sheet.id, host.gePopKey);
  const evalRec = host.evaluatedSheet(sheet.id).cells?.[host.gePopKey];
  parts.push(
   renderGroupEstimatePopoverHtml({
    doc: host.workingDoc(),
    sheet,
    cellKey: host.gePopKey,
    spec: geSpec,
    dist,
    actorId: host.me?.id || 'local',
    defaultNumeric: evalRec?.numeric ?? null,
    canEdit: canEditArk(host.doc, host.me)
   })
  );
 }
 return parts.join('');
}
