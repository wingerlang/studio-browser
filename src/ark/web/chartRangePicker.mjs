// Urvalspanel och smart tabellklick-detektering för diagram i Concept | Ark.

import {escHtml} from '../../suite/tokens.mjs';
import {inspectChartRangeColumns} from '../charts.mjs';
import {cellKey, colIndexToLabel, evaluateWorkbook, parseCellKey, parseNumericInput, parseRangeRef} from '../formula.mjs';
import {findContiguousDataBounds, findTableAtCell, parseTableBounds} from '../tables.mjs';

function isTotalsLabel(rawVal) {
 const normalized = String(rawVal ?? '')
  .trim()
  .toLowerCase();
 return normalized === 'totalt' || normalized === 'summa' || normalized === 'summering';
}

/**
 * Löser ut ett smart diagramurval vid enkelklick på en cell:
 * tabell (exklusive eventuell summeringsrad) -> sammanhängande datamängd -> enskild cell.
 */
export function smartResolveClickRange(sheet, evalCells, col, row) {
 if (!sheet) return null;
 const tbl = findTableAtCell(sheet, col, row);
 if (tbl) {
  const bounds = parseTableBounds(tbl, sheet.name);
  if (bounds) {
   let r2 = bounds.r2;
   const lastLabel = evalCells?.[cellKey(bounds.c1, r2)]?.display ?? sheet.cells?.[cellKey(bounds.c1, r2)]?.raw;
   if (r2 > bounds.r1 + 1 && (tbl.showTotalsRow || tbl.hasTotalsRow || isTotalsLabel(lastLabel))) {
    r2--;
   }
   return {
    range: `${cellKey(bounds.c1, bounds.r1)}:${cellKey(bounds.c2, r2)}`,
    kind: 'table',
    table: tbl
   };
  }
 }
 const block = findContiguousDataBounds(sheet, col, row);
 if (block && (block.c2 > block.c1 || block.r2 > block.r1)) {
  let r2 = block.r2;
  const lastLabel = evalCells?.[cellKey(block.c1, r2)]?.display ?? sheet.cells?.[cellKey(block.c1, r2)]?.raw;
  if (r2 > block.r1 + 1 && isTotalsLabel(lastLabel)) {
   r2--;
  }
  return {
   range: `${cellKey(block.c1, block.r1)}:${cellKey(block.c2, r2)}`,
   kind: 'block',
   table: null
  };
 }
 const single = cellKey(col, row);
 return {range: `${single}:${single}`, kind: 'cell', table: null};
}

/** Renderar urvalspanel med smart kolumnväljare, rad/kolumn-växling och '+ Lägg till värde'. */
export function renderChartRangePickerHtml(host, sheet, ch) {
 const doc = host.workingDoc();
 const colInfo = inspectChartRangeColumns(doc, sheet.id, ch.range, {excludeTotals: false});
 const pickMode = host.chartPickMode === 'add' ? 'add' : 'replace';
 const extraSeries = Array.isArray(ch.extraSeries) ? ch.extraSeries : [];
 const hasCustomLabel = ch.labelCol !== null && ch.labelCol !== undefined;
 const activeLabelCol = hasCustomLabel ? ch.labelCol : colInfo.defaultLabelCol;
 const activeValueCols = Array.isArray(ch.valueCols) && ch.valueCols.length ? ch.valueCols : colInfo.defaultValueCols;
 const showCols = !ch.switchRowsCols && colInfo.columns.length >= 2;
 const idEsc = escHtml(ch.id);

 return `<div class="a-chart-range-panel" data-chart-range-panel="${idEsc}">
  <div class="a-chart-range-bar" style="border-bottom:0;padding:0;background:transparent">
   <span>${pickMode === 'add' ? '+ Lägg till:' : 'Urval:'}</span>
   <input type="text" class="a-chart-range-input" data-chart-range-input="${idEsc}" value="${escHtml(ch.range)}" aria-label="Diagrammets cellurval">
   <button type="button" class="a-fx-chip${pickMode === 'add' ? ' on' : ''}" data-chart-pick-mode="${idEsc}" title="Lägg till enskilt värde eller extra serie utan att ersätta">${pickMode === 'add' ? '⌖ Lägger till…' : '+ Lägg till värde'}</button>
   <button type="button" class="a-fx-chip${ch.switchRowsCols ? ' on' : ''}" data-chart-switch-rc="${idEsc}" title="Växla rader och kolumner">⇄ Byt rader/kol</button>
   ${colInfo.hasTotalsRow ? `<button type="button" class="a-fx-chip" data-chart-trim-totals="${idEsc}" title="Exkludera sista totalraden från urvalet">Utan totalrad</button>` : ''}
   <button type="button" class="a-btn" style="height:22px;padding:0 8px;font-size:11px;margin-left:auto" data-chart-pick-done>Klar ✓</button>
  </div>
  ${
   showCols
    ? `<div class="a-chart-range-row">
     <label style="display:inline-flex;align-items:center;gap:4px;color:var(--muted)">
      Etiketter
      <select class="a-inp" style="height:22px;font-size:11px;padding:0 4px" data-chart-label-col="${idEsc}">
       <option value=""${activeLabelCol === null ? ' selected' : ''}>Radnummer</option>
       ${colInfo.columns
        .map(c => `<option value="${c.col}"${activeLabelCol === c.col ? ' selected' : ''}>${escHtml(c.colLetter)}: ${escHtml(c.name)}</option>`)
        .join('')}
      </select>
     </label>
     <div class="a-chart-col-chips" aria-label="Välj värdekolumner">
      ${colInfo.columns
       .filter(c => c.col !== activeLabelCol)
       .map(c => {
        const isActive = activeValueCols.includes(c.col);
        return `<button type="button" class="a-chart-col-chip${isActive ? ' is-active' : ''}" data-chart-toggle-col="${idEsc}" data-col-idx="${c.col}" title="Visa/dölj kolumnen ${escHtml(c.name)}">${escHtml(c.name)}${c.isNumeric ? '' : ' (text)'}</button>`;
       })
       .join('')}
     </div>
    </div>`
    : ''
  }
  ${
   extraSeries.length
    ? `<div class="a-chart-col-chips" aria-label="Tillagda värden">
     ${extraSeries
      .map(
       (es, idx) =>
        `<span class="a-chart-extra-chip">${escHtml(es.label || es.range || es.cell || `Värde ${idx + 1}`)} ${es.kind === 'point' ? '(punkt)' : '(serie)'}<button type="button" data-chart-remove-extra="${idEsc}" data-extra-idx="${idx}" title="Ta bort tillagt värde" aria-label="Ta bort tillagt värde">×</button></span>`
      )
      .join('')}
    </div>`
    : ''
  }
  ${
   pickMode === 'add'
    ? `<div class="a-chart-manual-form" data-chart-manual-form="${idEsc}">
     <span style="color:var(--muted);width:100%">Klicka en cell (punkt) eller dra ett område (serie), eller fyll i:</span>
     <input type="text" data-chart-add-label="${idEsc}" placeholder="Etikett (t.ex. Q4)" aria-label="Etikett för nytt värde">
     <input type="text" data-chart-add-value="${idEsc}" placeholder="Tal eller cell (42 / D5)" aria-label="Värde eller cellreferens">
     <button type="button" class="a-btn primary" style="height:24px;padding:0 8px;font-size:11px" data-chart-add-submit="${idEsc}">+ Lägg till</button>
    </div>`
    : ''
  }
 </div>`;
}

/**
 * Kopplar händelser för avancerad urvalspanel, smart kolumnval och extra värden.
 * @param {import('../../types/ark.d.mts').EmergensArkHost} host
 * @param {{applyChartRangeHighlight?: Function, previewChartRangeLive?: Function}} [callbacks]
 */
export function wireChartRangePickerEvents(host, callbacks = {}) {
 const {applyChartRangeHighlight, previewChartRangeLive} = callbacks;
 const shell = host.shell;
 const sendChartPatch = (sheet, ch, patch) => {
  host.sendOp({
   ...ch,
   ...patch,
   type: 'chart:upsert',
   sheetId: sheet.id,
   id: ch.id,
   chartType: ch.type
  });
 };

 shell.querySelectorAll('[data-chart-pick-mode]').forEach(rawBtn => {
  const btn = /** @type {HTMLElement} */ (rawBtn);
  btn.addEventListener('click', ev => {
   ev.stopPropagation();
   const id = btn.dataset.chartPickMode || '';
   host.editingChartRangeId = id || null;
   host.chartPickMode = host.chartPickMode === 'add' ? 'replace' : 'add';
   const sheet = host.activeSheet();
   const ch = sheet?.charts?.[id];
   if (ch?.range) applyChartRangeHighlight?.(host, ch.range);
   host.render();
  });
 });

 shell.querySelectorAll('[data-chart-switch-rc]').forEach(rawBtn => {
  const btn = /** @type {HTMLElement} */ (rawBtn);
  btn.addEventListener('click', ev => {
   ev.stopPropagation();
   const sheet = host.activeSheet();
   const id = btn.dataset.chartSwitchRc || '';
   const ch = sheet?.charts?.[id];
   if (!sheet || !ch) return;
   sendChartPatch(sheet, ch, {switchRowsCols: !ch.switchRowsCols});
  });
 });

 shell.querySelectorAll('[data-chart-trim-totals]').forEach(rawBtn => {
  const btn = /** @type {HTMLElement} */ (rawBtn);
  btn.addEventListener('click', ev => {
   ev.stopPropagation();
   const sheet = host.activeSheet();
   const id = btn.dataset.chartTrimTotals || '';
   const ch = sheet?.charts?.[id];
   if (!sheet || !ch) return;
   const colInfo = inspectChartRangeColumns(host.workingDoc(), sheet.id, ch.range, {excludeTotals: true});
   if (!colInfo.bounds) return;
   const nextRange = `${cellKey(colInfo.bounds.c1, colInfo.bounds.r1)}:${cellKey(colInfo.bounds.c2, colInfo.bounds.dataEndRow)}`;
   if (nextRange !== ch.range) {
    sendChartPatch(sheet, ch, {range: nextRange});
    host.showToast('Totalrad exkluderad ur diagrammet ✓');
   }
  });
 });

 shell.querySelectorAll('[data-chart-label-col]').forEach(rawSel => {
  const sel = /** @type {HTMLSelectElement} */ (rawSel);
  sel.addEventListener('change', () => {
   const sheet = host.activeSheet();
   const id = sel.dataset.chartLabelCol || '';
   const ch = sheet?.charts?.[id];
   if (!sheet || !ch) return;
   const nextLabelCol = sel.value === '' ? null : Number(sel.value);
   const colInfo = inspectChartRangeColumns(host.workingDoc(), sheet.id, ch.range, {excludeTotals: false});
   const currVals = Array.isArray(ch.valueCols) && ch.valueCols.length ? ch.valueCols : colInfo.defaultValueCols;
   const nextVals = nextLabelCol === null ? currVals : currVals.filter(c => c !== nextLabelCol);
   sendChartPatch(sheet, ch, {labelCol: nextLabelCol, valueCols: nextVals.length ? nextVals : colInfo.defaultValueCols});
  });
 });

 shell.querySelectorAll('[data-chart-toggle-col]').forEach(rawBtn => {
  const btn = /** @type {HTMLElement} */ (rawBtn);
  btn.addEventListener('click', ev => {
   ev.stopPropagation();
   const sheet = host.activeSheet();
   const id = btn.dataset.chartToggleCol || '';
   const ch = sheet?.charts?.[id];
   if (!sheet || !ch) return;
   const colIdx = Number(btn.dataset.colIdx);
   const colInfo = inspectChartRangeColumns(host.workingDoc(), sheet.id, ch.range, {excludeTotals: false});
   const curr = Array.isArray(ch.valueCols) && ch.valueCols.length ? [...ch.valueCols] : [...colInfo.defaultValueCols];
   const pos = curr.indexOf(colIdx);
   if (pos >= 0) {
    if (curr.length <= 1) {
     host.showToast('Minst en värdekolumn måste vara aktiv i diagrammet.');
     return;
    }
    curr.splice(pos, 1);
   } else {
    curr.push(colIdx);
    curr.sort((a, b) => a - b);
   }
   sendChartPatch(sheet, ch, {valueCols: curr});
  });
 });

 shell.querySelectorAll('[data-chart-remove-extra]').forEach(rawBtn => {
  const btn = /** @type {HTMLElement} */ (rawBtn);
  btn.addEventListener('click', ev => {
   ev.stopPropagation();
   const sheet = host.activeSheet();
   const id = btn.dataset.chartRemoveExtra || '';
   const ch = sheet?.charts?.[id];
   if (!sheet || !ch) return;
   const idx = Number(btn.dataset.extraIdx);
   const nextExtra = (Array.isArray(ch.extraSeries) ? ch.extraSeries : []).filter((_, i) => i !== idx);
   sendChartPatch(sheet, ch, {extraSeries: nextExtra});
  });
 });

 shell.querySelectorAll('[data-chart-add-submit]').forEach(rawBtn => {
  const btn = /** @type {HTMLElement} */ (rawBtn);
  btn.addEventListener('click', ev => {
   ev.stopPropagation();
   const id = btn.dataset.chartAddSubmit || '';
   const sheet = host.activeSheet();
   const ch = sheet?.charts?.[id];
   if (!sheet || !ch) return;
   const labelEl = /** @type {HTMLInputElement | null} */ (shell.querySelector(`[data-chart-add-label="${id}"]`));
   const valEl = /** @type {HTMLInputElement | null} */ (shell.querySelector(`[data-chart-add-value="${id}"]`));
   const labelText = String(labelEl?.value || '').trim();
   const valText = String(valEl?.value || '').trim();
   if (!valText) {
    host.showToast('Ange ett tal eller en cellreferens.');
    valEl?.focus?.();
    return;
   }
   const extra = Array.isArray(ch.extraSeries) ? [...ch.extraSeries] : [];
   const rangeRef = parseRangeRef(valText, sheet.name);
   if (rangeRef) {
    const rStr = `${cellKey(rangeRef.start.col, rangeRef.start.row)}:${cellKey(rangeRef.end.col, rangeRef.end.row)}`;
    extra.push({kind: 'series', range: rStr, label: labelText || rStr});
   } else {
    const cellRef = parseCellKey(valText);
    if (cellRef) {
     const cStr = cellRef.key || cellKey(cellRef.col, cellRef.row);
     extra.push({kind: 'point', cell: cStr, label: labelText || cStr});
    } else {
     const num = parseNumericInput(valText);
     if (!num || num.kind === 'boolean' || !Number.isFinite(num.numeric)) {
      host.showToast('Ange ett tal (t.ex. 42), en cell (D5) eller ett område (D2:D6).');
      return;
     }
     extra.push({kind: 'point', value: num.numeric, label: labelText || `Värde ${extra.length + 1}`});
    }
   }
   sendChartPatch(sheet, ch, {extraSeries: extra});
   host.showToast('Värde tillagt i diagrammet ✓');
  });
 });

 // Stöd Enter direkt i snabbformuläret.
 shell.querySelectorAll('[data-chart-add-label], [data-chart-add-value]').forEach(rawInp => {
  const inp = /** @type {HTMLInputElement} */ (rawInp);
  inp.addEventListener('keydown', rawEv => {
   const ev = /** @type {KeyboardEvent} */ (rawEv);
   ev.stopPropagation();
   if (ev.key === 'Enter') {
    ev.preventDefault();
    const id = inp.dataset.chartAddLabel || inp.dataset.chartAddValue || '';
    const submitBtn = /** @type {HTMLElement | null} */ (shell.querySelector(`[data-chart-add-submit="${id}"]`));
    submitBtn?.click();
   }
  });
 });

 // Undvik att klick inne i urvalspanelen kastar bort fokus.
 shell.querySelectorAll('[data-chart-range-panel]').forEach(panel => {
  panel.addEventListener('pointerdown', ev => ev.stopPropagation());
 });
}
