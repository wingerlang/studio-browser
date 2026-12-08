// Tabellramar, sökning, kolumnfilter, totalrader och flytande tabellist för Concept | Ark.

import {createIconEl} from '../../suite/icons.mjs';
import {escHtml} from '../../suite/tokens.mjs';
import {cellKey, colIndexToLabel} from '../formula.mjs';
import {canEditArk} from '../model.mjs';
import {findContiguousDataBounds, findSelectedTable, findTableAtCell, getTableRowVisibility, parseTableBounds} from '../tables.mjs';

const safeStr = v => (v === null || v === undefined ? '' : String(v));

export function selectedTable(host, sheet) {
 if (!sheet?.tables || typeof sheet.tables !== 'object') return null;
 const tbl = findSelectedTable(sheet, host.selectionBounds(), host.activeCell);
 if (!tbl) {
  host.dismissedTableBarId = null;
  return null;
 }
 if (host.dismissedTableBarId === tbl.id) return null;
 return tbl;
}

export function getTableFilterState(host, tableId) {
 let st = host.tableFilters.get(tableId);
 if (!st) {
  st = {query: '', colFilters: {}};
  host.tableFilters.set(tableId, st);
 }
 return st;
}

export function computeSheetTableVisibility(host, sheet, evalCells) {
 const hiddenRows = new Set();
 const tableVis = new Map();
 if (!sheet?.tables) return {hiddenRows, tableVis};
 for (const tbl of Object.values(sheet.tables)) {
  const st = getTableFilterState(host, tbl.id);
  const vis = getTableRowVisibility(sheet, evalCells, tbl, st);
  tableVis.set(tbl.id, vis);
  for (const r of vis.hiddenRows) hiddenRows.add(r);
 }
 return {hiddenRows, tableVis};
}

export function updateTableSearchLive(host, tableId) {
 const sheet = host.activeSheet();
 if (!sheet || !host.shell) return;
 const evalCells = host.evaluatedSheet(sheet.id).cells || {};
 const {hiddenRows, tableVis} = computeSheetTableVisibility(host, sheet, evalCells);
 for (const tr of host.shell.querySelectorAll('.a-row[data-row]')) {
  const r = Number(tr.dataset.row);
  if (hiddenRows.has(r)) tr.dataset.tblHidden = 'true';
  else delete tr.dataset.tblHidden;
 }
 const vis = tableVis.get(tableId);
 const countEl = host.shell.querySelector(`[data-table-count="${tableId}"]`);
 if (countEl && vis) {
  countEl.textContent = `Visar ${vis.visibleCount} / ${vis.totalCount} rader`;
 }
}

export function createTableFromSelection(host, explicitName = '') {
 const sheet = host.activeSheet();
 if (!sheet || !host.canMutateDoc()) {
  if (host.isTimeTraveling()) host.showTimeTravelReadOnlyToast();
  return;
 }
 const existing = findTableAtCell(sheet, host.activeCell.col, host.activeCell.row);
 if (existing) {
  host.showToast(`Cellen ligger redan i "${existing.name}" — använd tabellisten ovanför arket.`);
  return;
 }
 let {c1, c2, r1, r2} = host.selectionBounds();
 if (c1 === c2 && r1 === r2) {
  const expanded = findContiguousDataBounds(sheet, c1, r1);
  c1 = expanded.c1;
  c2 = expanded.c2;
  r1 = expanded.r1;
  r2 = expanded.r2;
 }
 if (r2 <= r1) {
  r2 = Math.min((sheet.rowCount || 25) - 1, r1 + 3);
  if (c2 === c1) c2 = Math.min((sheet.colCount || 10) - 1, c1 + 2);
 }
 const range = `${cellKey(c1, r1)}:${cellKey(c2, r2)}`;
 const id = `tbl_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
 const count = Object.keys(sheet.tables || {}).length + 1;
 host.sendOp({
  type: 'table:create',
  sheetId: sheet.id,
  id,
  name: safeStr(explicitName).trim() || `Tabell ${count}`,
  range,
  bandedRows: true
 });
 host.showToast(`Skapade sök- och sorteringsbar tabell (${range})`);
}

export function syncTableSelectionUi(host, forceRebuild = false) {
 if (!host.shell) return;
 const sheet = host.activeSheet();
 const tbl = sheet ? selectedTable(host, sheet) : null;
 const tblId = tbl?.id || null;

 for (const td of host.shell.querySelectorAll('.a-cell[data-tbl-id]')) {
  td.classList.toggle('is-tbl-selected', Boolean(tblId && td.dataset.tblId === tblId));
 }
 host.shell.querySelector('.a-topbar [data-action="create-table"]')?.classList.toggle('on', Boolean(tblId));

 const slot = host.shell.querySelector('[data-table-bar-slot]');
 if (!slot) return;
 if (!tbl || !sheet) {
  host._renderedTableBarId = null;
  slot.replaceChildren();
  return;
 }

 const isTypingInBar = Boolean(host.root.activeElement?.closest?.('[data-table-bar-slot]'));
 if (!forceRebuild && !isTypingInBar && host._renderedTableBarId === tblId) return;
 if (isTypingInBar && host._renderedTableBarId === tblId) return;
 host._renderedTableBarId = tblId;
 slot.replaceChildren(buildTableBarElement(host, sheet, tbl));
}

export function buildTableBarElement(host, sheet, tbl) {
 const evalCells = host.evaluatedSheet(sheet.id).cells || {};
 const st = getTableFilterState(host, tbl.id);
 const vis = getTableRowVisibility(sheet, evalCells, tbl, st);
 const hasColFilter = Object.values(st.colFilters || {}).some(s => s instanceof Set);
 const canEdit = canEditArk(host.doc, host.me);

 const bar = document.createElement('div');
 bar.className = 'a-table-bar';
 bar.dataset.tableBar = tbl.id;

 const dismissBtn = document.createElement('button');
 dismissBtn.type = 'button';
 dismissBtn.className = 'a-btn a-table-dismiss';
 dismissBtn.textContent = '×';
 dismissBtn.title = 'Dölj tabellverktyg (Esc)';
 dismissBtn.setAttribute('aria-label', 'Stäng tabellverktyg (Esc)');
 dismissBtn.addEventListener('click', e => {
  e.stopPropagation();
  host.dismissedTableBarId = tbl.id;
  syncTableSelectionUi(host);
  host.shell?.focus({preventScroll: true});
 });

 const pill = document.createElement('span');
 pill.className = 'a-table-range-pill';
 pill.textContent = `⊞ ${tbl.range}`;
 bar.append(pill);

 const nameInp = document.createElement('input');
 nameInp.type = 'text';
 nameInp.className = 'a-table-name';
 nameInp.dataset.tableName = tbl.id;
 nameInp.value = tbl.name;
 nameInp.setAttribute('aria-label', 'Tabellens namn');
 if (!canEdit) nameInp.readOnly = true;
 nameInp.addEventListener('keydown', e => {
  e.stopPropagation();
  if (e.key === 'Enter' || e.key === 'Escape') {
   e.preventDefault();
   if (e.key === 'Escape') nameInp.value = tbl.name;
   nameInp.blur();
  }
 });
 nameInp.addEventListener('change', () => {
  const nextName = nameInp.value.trim();
  if (nextName)
   host.sendOp({
    type: 'table:update',
    sheetId: sheet.id,
    tableId: tbl.id,
    patch: {name: nextName}
   });
 });
 bar.append(nameInp);

 const searchInp = document.createElement('input');
 searchInp.type = 'search';
 searchInp.className = 'a-table-search';
 searchInp.dataset.tableSearch = tbl.id;
 searchInp.value = st.query || '';
 searchInp.placeholder = `Sök i ${tbl.name}…`;
 searchInp.setAttribute('aria-label', 'Sök i tabell');
 searchInp.addEventListener('keydown', e => {
  e.stopPropagation();
  if (e.key === 'Escape') {
   e.preventDefault();
   if (searchInp.value) {
    searchInp.value = '';
    st.query = '';
    updateTableSearchLive(host, tbl.id);
   } else {
    searchInp.blur();
   }
  }
 });

 const countSpan = document.createElement('span');
 countSpan.className = 'a-table-count';
 countSpan.dataset.tableCount = tbl.id;
 countSpan.textContent = `Visar ${vis.visibleCount} / ${vis.totalCount} rader`;

 const actionsWrap = document.createElement('div');
 actionsWrap.className = 'a-table-actions';

 const clearBtn = document.createElement('button');
 clearBtn.type = 'button';
 clearBtn.className = 'a-btn';
 clearBtn.dataset.tableClearFilter = tbl.id;
 clearBtn.textContent = 'Rensa filter';
 clearBtn.hidden = !(hasColFilter || st.query);
 clearBtn.addEventListener('click', () => {
  host.tableFilters.set(tbl.id, {query: '', colFilters: {}});
  host.activeTableFilterPop = null;
  host.render();
 });
 actionsWrap.append(clearBtn);

 searchInp.addEventListener('input', () => {
  st.query = searchInp.value;
  updateTableSearchLive(host, tbl.id);
  const hasF = Object.values(st.colFilters || {}).some(s => s instanceof Set);
  clearBtn.hidden = !(hasF || st.query);
 });
 bar.append(searchInp, countSpan);

 if (canEdit) {
  const mkBtn = (cls, dsKey, text, onClick, title = '') => {
   const b = document.createElement('button');
   b.type = 'button';
   b.className = cls;
   b.dataset[dsKey] = tbl.id;
   b.textContent = text;
   if (title) b.title = title;
   b.addEventListener('click', onClick);
   return b;
  };
  actionsWrap.append(
   mkBtn(`a-btn${tbl.bandedRows !== false ? ' on' : ''}`, 'tableBanded', 'Ränder', () => {
    host.sendOp({
     type: 'table:update',
     sheetId: sheet.id,
     tableId: tbl.id,
     patch: {bandedRows: tbl.bandedRows === false}
    });
   }),
   mkBtn(`a-btn${tbl.showTotalsRow ? ' on' : ''}`, 'tableTotals', 'Σ Totalrad', () => {
    host.sendOp({
     type: 'table:update',
     sheetId: sheet.id,
     tableId: tbl.id,
     patch: {showTotalsRow: !tbl.showTotalsRow}
    });
   }),
   mkBtn(
    `a-btn${host.tableSmartPopId === tbl.id ? ' on' : ''}`,
    'tableSmartTrigger',
    '✦ Smarta verktyg ▾',
    e => {
     e.stopPropagation();
     const nextId = host.tableSmartPopId === tbl.id ? null : tbl.id;
     host.closeAllPopovers();
     host.tableSmartPopId = nextId;
     host.render();
    },
    'Aggregera, vänd rader, transponera, dubbletter och beräknade kolumner'
   ),
   mkBtn('a-btn', 'tableAddRow', '+ Rad i tabell', () => {
    const tb = parseTableBounds(tbl, sheet.name);
    if (!tb) return;
    const insertAt = tbl.showTotalsRow && tb.r2 > tb.r1 ? tb.r2 : tb.r2 + 1;
    host.sendOp({
     type: 'row:insert',
     sheetId: sheet.id,
     atRow: insertAt,
     count: 1
    });
    if (!tbl.showTotalsRow || tb.r2 <= tb.r1) {
     const nextRange = `${colIndexToLabel(tb.c1)}${tb.r1 + 1}:${colIndexToLabel(tb.c2)}${tb.r2 + 2}`;
     host.sendOp({
      type: 'table:update',
      sheetId: sheet.id,
      tableId: tbl.id,
      patch: {range: nextRange}
     });
    }
   }),
   mkBtn('a-btn primary', 'tableChart', '', () => {
    host.createChartFromSelection(tbl.name, tbl.id);
   }),
   mkBtn(
    'a-btn',
    'tableDel',
    '×',
    () => {
     host.activeTableFilterPop = null;
     host.sendOp({
      type: 'table:delete',
      sheetId: sheet.id,
      tableId: tbl.id
     });
    },
    'Ta bort tabellramen (data finns kvar)'
   )
  );
  const chartBtn = actionsWrap.querySelector('[data-table-chart]');
  if (chartBtn) {
   const lbl = document.createElement('span');
   lbl.textContent = ' Diagram';
   chartBtn.append(createIconEl('lineChart', {size: 12}), lbl);
  }
 }

 actionsWrap.append(dismissBtn);
 bar.append(actionsWrap);
 return bar;
}

export function renderTableFilterPopoverHtml(host, sheet) {
 const pop = host.activeTableFilterPop;
 const tbl = pop && sheet?.tables?.[pop.tableId];
 if (!pop || !tbl) return '';
 const col = pop.col;
 const st = getTableFilterState(host, tbl.id);
 const evalCells = host.evaluatedSheet(sheet.id).cells || {};
 const vis = getTableRowVisibility(sheet, evalCells, tbl, {
  query: '',
  colFilters: {}
 });
 const values = vis.uniqueValuesByCol.get(col) || [];
 const activeSet = st.colFilters?.[col] instanceof Set ? st.colFilters[col] : null;
 const colLbl = safeStr(sheet.cells?.[cellKey(col, parseTableBounds(tbl, sheet.name)?.r1 || 0)]?.raw).trim() || colIndexToLabel(col);

 return `<div class="a-tbl-filter-pop" data-tbl-filter-pop role="dialog" aria-label="Sortera och filtrera kolumn">
  <div class="a-pop-head">${escHtml(tbl.name)} · ${escHtml(colLbl)}</div>
  <button type="button" class="a-pop-item" data-tbl-sort-col="${col}" data-tbl-sort-tbl="${escHtml(tbl.id)}" data-tbl-sort-dir="asc"><span>↑ Sortera A–Ö / lägst först</span>${tbl.sortCol === col && tbl.sortDir === 'asc' ? '<span class="a-pop-sub">Aktiv</span>' : ''}</button>
  <button type="button" class="a-pop-item" data-tbl-sort-col="${col}" data-tbl-sort-tbl="${escHtml(tbl.id)}" data-tbl-sort-dir="desc"><span>↓ Sortera Ö–A / högst först</span>${tbl.sortCol === col && tbl.sortDir === 'desc' ? '<span class="a-pop-sub">Aktiv</span>' : ''}</button>
  ${
   tbl.sortDir
    ? `<button type="button" class="a-pop-item" data-tbl-sort-col="${col}" data-tbl-sort-tbl="${escHtml(tbl.id)}" data-tbl-sort-dir="none"><span>↺ Återgå till normal ordning</span></button>`
    : ''
  }
  <div style="display:flex;justify-content:space-between;align-items:center;padding-top:4px;font-size:11px;color:var(--muted)">
   <span>Filtrera värden</span>
   <span style="display:flex;gap:6px">
    <button type="button" class="a-fx-chip" data-tbl-filter-all="${escHtml(tbl.id)}" data-tbl-col="${col}">Alla</button>
    <button type="button" class="a-fx-chip" data-tbl-filter-none="${escHtml(tbl.id)}" data-tbl-col="${col}">Inga</button>
   </span>
  </div>
  <div class="a-tbl-val-list">
   ${
    values.length
     ? values
        .map(val => {
         const checked = !activeSet || activeSet.has(val);
         return `<label class="a-tbl-val-item"><input type="checkbox" data-tbl-val-chk="${escHtml(tbl.id)}" data-tbl-col="${col}" data-tbl-val="${escHtml(val)}" ${checked ? 'checked' : ''}><span>${escHtml(val || '(Tom)')}</span></label>`;
        })
        .join('')
     : '<div style="opacity:.7;font-size:11px">Inga värden</div>'
   }
  </div>
 </div>`;
}

export function wireTableFilterEvents(host, s, sheet, evalCells) {
 s.querySelectorAll('[data-tbl-filter]').forEach(btn => {
  btn.addEventListener('click', e => {
   e.stopPropagation();
   const tableId = btn.dataset.tblFilter;
   const col = Number(btn.dataset.tblCol);
   const same = host.activeTableFilterPop?.tableId === tableId && host.activeTableFilterPop?.col === col;
   host.closeAllPopovers();
   host.activeTableFilterPop = same ? null : {tableId, col};
   host.render();
  });
 });
 s.querySelector('[data-tbl-filter-pop]')?.addEventListener('pointerdown', e => e.stopPropagation());
 s.querySelectorAll('[data-tbl-sort-col]').forEach(btn => {
  btn.addEventListener('click', () => {
   const id = btn.dataset.tblSortTbl;
   const col = Number(btn.dataset.tblSortCol);
   const rawDir = btn.dataset.tblSortDir;
   const dir = rawDir === 'none' ? 'none' : rawDir === 'desc' ? 'desc' : 'asc';
   host.activeTableFilterPop = null;
   if (id)
    host.sendOp({
     type: 'table:sort',
     sheetId: sheet.id,
     tableId: id,
     col,
     dir,
     evaluatedCells: evalCells
    });
  });
 });
 s.querySelectorAll('[data-tbl-filter-all]').forEach(btn => {
  btn.addEventListener('click', () => {
   const id = btn.dataset.tblFilterAll;
   const col = Number(btn.dataset.tblCol);
   delete getTableFilterState(host, id).colFilters[col];
   host.render();
  });
 });
 s.querySelectorAll('[data-tbl-filter-none]').forEach(btn => {
  btn.addEventListener('click', () => {
   const id = btn.dataset.tblFilterNone;
   const col = Number(btn.dataset.tblCol);
   getTableFilterState(host, id).colFilters[col] = new Set();
   host.render();
  });
 });
 s.querySelectorAll('[data-tbl-val-chk]').forEach(chk => {
  chk.addEventListener('change', () => {
   const id = chk.dataset.tblValChk;
   const col = Number(chk.dataset.tblCol);
   const val = chk.dataset.tblVal ?? '';
   const tbl = sheet.tables?.[id];
   if (!tbl) return;
   const st = getTableFilterState(host, id);
   if (!(st.colFilters[col] instanceof Set)) {
    const visAll = getTableRowVisibility(sheet, evalCells, tbl, {
     query: '',
     colFilters: {}
    });
    st.colFilters[col] = new Set(visAll.uniqueValuesByCol.get(col) || []);
   }
   if (chk.checked) st.colFilters[col].add(val);
   else st.colFilters[col].delete(val);
   host.render();
  });
 });
}
