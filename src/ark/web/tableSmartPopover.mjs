// UI-popover för smarta tabellfunktioner ("99% av Excel, 99% enklare") och totalradsfunktioner.

import {escHtml} from '../../suite/tokens.mjs';
import {colIndexToLabel} from '../formula.mjs';
import {ARK_TABLE_TOTAL_FNS} from '../tables.mjs';
import {inspectTableColumns} from '../tableSmartOps.mjs';

/** Renderar "✦ Smarta verktyg"-popover för vald strukturerad tabell. */
export function renderTableSmartPopoverHtml(host, sheet) {
 const id = host.tableSmartPopId;
 const tbl = id && sheet?.tables?.[id];
 if (!tbl) return '';
 const info = inspectTableColumns(host.workingDoc(), sheet.id, id);
 if (!info) return '';
 const idEsc = escHtml(id);
 const colsOpts = (selectedCol, fallbackIdx = 0) =>
  info.cols
   .map(c => {
    const isSel = selectedCol !== null && selectedCol !== undefined ? c.col === selectedCol : c.col === info.cols[fallbackIdx]?.col;
    return `<option value="${c.col}"${isSel ? ' selected' : ''}>${escHtml(c.colLetter)}: ${escHtml(c.title)}</option>`;
   })
   .join('');

 return `<div class="a-tbl-smart-pop" data-tbl-smart-pop="${idEsc}" role="dialog" aria-label="Smarta tabellverktyg">
  <div class="a-tbl-smart-section">
   <div class="a-tbl-smart-title">Radordning & form</div>
   <button type="button" class="a-tbl-smart-btn" data-tbl-smart-action="reverse" data-tbl-id="${idEsc}">
    <span>⇅ Vänd radordning</span><span style="color:var(--muted);font-size:10.5px">Upp ↔ Ned</span>
   </button>
   <button type="button" class="a-tbl-smart-btn" data-tbl-smart-action="transpose" data-tbl-id="${idEsc}">
    <span>⇄ Transponera tabell</span><span style="color:var(--muted);font-size:10.5px">Rader ↔ Kol</span>
   </button>
   <div style="display:flex;gap:4px;align-items:center;margin-top:2px">
    <select class="a-inp" style="height:24px;font-size:11px;flex:1;padding:0 4px" data-tbl-dedupe-col aria-label="Nyckelkolumn för dubbletter">
     ${colsOpts(info.defaultGroupCol)}
    </select>
    <button type="button" class="a-btn" style="height:24px;padding:0 8px;font-size:11px" data-tbl-smart-action="dedupe" data-tbl-id="${idEsc}" title="Ta bort dubblettrader på vald kolumn">⊘ Dubbletter</button>
   </div>
  </div>
  <div class="a-tbl-smart-section">
   <div class="a-tbl-smart-title">Aggregera / Gruppera på… (live-formler)</div>
   <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px">
    <label style="font-size:10.5px;color:var(--muted)">Gruppera
     <select class="a-inp" style="height:24px;font-size:11px;width:100%;padding:0 4px" data-tbl-agg-group>
      ${colsOpts(info.defaultGroupCol)}
     </select>
    </label>
    <label style="font-size:10.5px;color:var(--muted)">Värde
     <select class="a-inp" style="height:24px;font-size:11px;width:100%;padding:0 4px" data-tbl-agg-value>
      ${colsOpts(info.defaultValueCol)}
     </select>
    </label>
   </div>
   <div style="display:flex;flex-wrap:wrap;gap:6px;font-size:11px;margin:2px 0">
    ${[
     ['sum', 'Summa'],
     ['avg', 'Medel'],
     ['count', 'Antal'],
     ['min', 'Min'],
     ['max', 'Max']
    ]
     .map(
      ([fnId, lbl]) =>
       `<label style="display:inline-flex;align-items:center;gap:3px;cursor:pointer"><input type="checkbox" data-tbl-agg-fn="${fnId}"${fnId === 'sum' ? ' checked' : ''}>${lbl}</label>`
     )
     .join('')}
   </div>
   <div style="display:flex;gap:4px;align-items:center">
    <select class="a-inp" style="height:24px;font-size:11px;flex:1;padding:0 4px" data-tbl-agg-target aria-label="Placering av sammanställning">
     <option value="beside">Bredvid tabellen</option>
     <option value="new_sheet">På nytt blad</option>
    </select>
    <button type="button" class="a-btn primary" style="height:24px;padding:0 8px;font-size:11px" data-tbl-smart-action="aggregate" data-tbl-id="${idEsc}">✦ Skapa</button>
   </div>
  </div>
  <div class="a-tbl-smart-section">
   <div class="a-tbl-smart-title">Lägg till beräknad kolumn</div>
   <label style="display:flex;align-items:center;gap:6px;font-size:11px;color:var(--muted)">
    Utgå från
    <select class="a-inp" style="height:22px;font-size:11px;flex:1;padding:0 4px" data-tbl-calc-src>
     ${colsOpts(info.defaultValueCol)}
    </select>
   </label>
   <div style="display:flex;flex-wrap:wrap;gap:4px">
    <button type="button" class="a-btn" style="height:24px;padding:0 8px;font-size:11px" data-tbl-smart-calc="pct" data-tbl-id="${idEsc}">+ % av totalt</button>
    <button type="button" class="a-btn" style="height:24px;padding:0 8px;font-size:11px" data-tbl-smart-calc="cumul" data-tbl-id="${idEsc}">+ Ackumulerat</button>
    <button type="button" class="a-btn" style="height:24px;padding:0 8px;font-size:11px" data-tbl-smart-calc="rank" data-tbl-id="${idEsc}">+ Rankning</button>
   </div>
  </div>
 </div>`;
}

/** Renderar val av summeringsfunktion för en kolumn i tabellens Totalrad. */
export function renderTableTotalFnPopoverHtml(host, sheet) {
 const pop = host.tableTotalFnPop;
 const tbl = pop && sheet?.tables?.[pop.tableId];
 if (!pop || !tbl) return '';
 const col = Number(pop.col);
 const curFn = tbl.totalsFns?.[String(col)] || 'sum';
 return `<div class="a-tbl-total-fn-pop" data-tbl-total-fn-pop="${escHtml(tbl.id)}" data-col="${col}" role="dialog" aria-label="Summeringsfunktion">
  <div class="a-tbl-smart-title">Totalrad · kolumn ${escHtml(colIndexToLabel(col))}</div>
  ${ARK_TABLE_TOTAL_FNS.map(
   f =>
    `<button type="button" class="a-tbl-smart-btn" data-tbl-set-total-fn="${f.id}" data-tbl-id="${escHtml(tbl.id)}" data-col="${col}">
     <span>${escHtml(f.label)}</span>
     <span>${curFn === f.id ? '✓' : f.formula ? `=${f.formula}` : '—'}</span>
    </button>`
  ).join('')}
 </div>`;
}

/** Kopplar klickhändelser för totalradsfunktioner och smarta tabellverktyg. */
export function wireTableSmartPopoverEvents(host, s, sheet) {
 s.querySelectorAll('[data-tbl-smart-pop], [data-tbl-total-fn-pop]').forEach(el => {
  el.addEventListener('pointerdown', e => e.stopPropagation());
 });

 s.querySelectorAll('[data-tbl-total-fn-btn]').forEach(btn => {
  btn.addEventListener('click', e => {
   e.stopPropagation();
   const tableId = btn.dataset.tblTotalFnBtn;
   const col = Number(btn.dataset.tblCol);
   const same = host.tableTotalFnPop?.tableId === tableId && host.tableTotalFnPop?.col === col;
   host.closeAllPopovers();
   host.tableTotalFnPop = same ? null : {tableId, col};
   host.render();
  });
 });

 s.querySelectorAll('[data-tbl-set-total-fn]').forEach(btn => {
  btn.addEventListener('click', () => {
   const tableId = btn.dataset.tblId;
   const col = Number(btn.dataset.col);
   const fnId = btn.dataset.tblSetTotalFn;
   const tbl = sheet?.tables?.[tableId];
   if (!tbl) return;
   const nextFns = {...(tbl.totalsFns || {}), [String(col)]: fnId};
   host.tableTotalFnPop = null;
   host.sendOp({
    type: 'table:update',
    sheetId: sheet.id,
    tableId,
    patch: {totalsFns: nextFns}
   });
   const label = ARK_TABLE_TOTAL_FNS.find(f => f.id === fnId)?.label || fnId;
   host.showToast(`Totalrad (${colIndexToLabel(col)}): ${label} ✓`);
  });
 });

 s.querySelectorAll('[data-tbl-smart-action]').forEach(btn => {
  btn.addEventListener('click', () => {
   const action = btn.dataset.tblSmartAction;
   const tableId = btn.dataset.tblId;
   const pop = s.querySelector('[data-tbl-smart-pop]');
   if (!tableId) return;

   if (action === 'reverse') {
    host.tableSmartPopId = null;
    host.sendOp({type: 'table:reverse', sheetId: sheet.id, tableId});
    host.showToast('Vände radordningen i tabellen (Ctrl+Z ångrar) ✓');
   } else if (action === 'transpose') {
    host.tableSmartPopId = null;
    host.sendOp({type: 'table:transpose', sheetId: sheet.id, tableId});
    host.showToast('Transponerade tabellen (Ctrl+Z ångrar) ✓');
   } else if (action === 'dedupe') {
    const keyCol = Number(pop?.querySelector('[data-tbl-dedupe-col]')?.value ?? 0);
    host.tableSmartPopId = null;
    host.sendOp({type: 'table:dedupe', sheetId: sheet.id, tableId, keyCol});
    host.showToast('Rensade eventuella dubblettrader (Ctrl+Z ångrar) ✓');
   } else if (action === 'aggregate') {
    const groupCol = Number(pop?.querySelector('[data-tbl-agg-group]')?.value ?? 0);
    const valueCol = Number(pop?.querySelector('[data-tbl-agg-value]')?.value ?? 1);
    const aggFns = Array.from(pop?.querySelectorAll('[data-tbl-agg-fn]:checked') || []).map(el => el.dataset.tblAggFn);
    if (!aggFns.length) aggFns.push('sum');
    const target = pop?.querySelector('[data-tbl-agg-target]')?.value === 'new_sheet' ? 'new_sheet' : 'beside';
    const uid = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
    host.tableSmartPopId = null;
    host.sendOp({
     type: 'table:aggregate',
     sheetId: sheet.id,
     tableId,
     groupCol,
     valueCol,
     aggFns,
     target,
     newSheetId: `sh_agg_${uid}`,
     newTableId: `tbl_agg_${uid}`
    });
    host.showToast(target === 'new_sheet' ? 'Skapade sammanställning på nytt blad ✓' : 'Skapade sammanställning bredvid tabellen ✓');
   }
  });
 });

 s.querySelectorAll('[data-tbl-smart-calc]').forEach(btn => {
  btn.addEventListener('click', () => {
   const calcKind = btn.dataset.tblSmartCalc;
   const tableId = btn.dataset.tblId;
   const pop = s.querySelector('[data-tbl-smart-pop]');
   const sourceCol = Number(pop?.querySelector('[data-tbl-calc-src]')?.value ?? 1);
   host.tableSmartPopId = null;
   host.sendOp({
    type: 'table:addCalcCol',
    sheetId: sheet.id,
    tableId,
    calcKind,
    sourceCol
   });
   const lbl = calcKind === 'cumul' ? 'Ackumulerat' : calcKind === 'rank' ? 'Rankning' : '% av totalt';
   host.showToast(`La till kolumnen "${lbl}" ✓`);
  });
 });
}
