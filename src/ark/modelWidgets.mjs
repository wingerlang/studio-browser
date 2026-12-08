// Scenarion, kalkylreglage (widgets), strukturerade tabeller och live-diagram för Concept | Ark.

import {ARK_CHART_TYPES, normalizeChartLayout} from './charts.mjs';
import {evaluateSheet} from './formulaEval.mjs';
import {cellKey, parseCellKey, parseRangeRef} from './formulaRanges.mjs';
import {canEditArk, makeCell, nextId, safeStr} from './modelState.mjs';
import {ARK_VISIBILITIES, ARK_WIDGET_KINDS, snapshotArkInputs} from './scenarios.mjs';
import {buildTableTotalsCells, isTotalsRowAt, parseTableBounds, restoreTableSortOrderInSheet, sortTableRowsInSheet} from './tables.mjs';
import {
 addTableCalculatedColumn,
 aggregateTableInSheet,
 applyTableSnapshotToSheet,
 deduplicateTableRowsInSheet,
 reverseTableRowsInSheet,
 transposeTableInSheet
} from './tableSmartOps.mjs';

export function applyWidgetOp(next, doc, op, actor) {
 switch (op.type) {
  case 'scenario:save': {
   if (!canEditArk(next, actor)) return doc;
   const name = safeStr(op.name).trim().slice(0, 60) || 'Scenario';
   next.scenarios = {...(next.scenarios || {})};
   const existing =
    (op.id && next.scenarios[op.id]) ||
    Object.values(next.scenarios).find(
     s =>
      String(s?.name || '')
       .trim()
       .toLowerCase() === name.toLowerCase()
    ) ||
    null;
   const rawId = safeStr(op.id || existing?.id || nextId('sc')).replace(/[^A-Za-z0-9_-]/g, '');
   const id = rawId || nextId('sc');
   const visibility = ARK_VISIBILITIES.includes(op.visibility) ? op.visibility : (existing?.visibility ?? 'org');
   const sheetValues =
    op.sheetValues && typeof op.sheetValues === 'object' ? structuredClone(op.sheetValues) : snapshotArkInputs(next, {sheetId: op.sheetId, keys: op.keys});
   next.scenarios[id] = {
    id,
    name,
    description: safeStr(op.description ?? existing?.description)
     .trim()
     .slice(0, 200),
    visibility,
    sheetValues,
    createdAt: existing?.createdAt || Date.now(),
    updatedAt: Date.now()
   };
   next.activeScenarioId = id;
   if (op.setBase === true || !next.baseScenarioId || name.toLowerCase() === 'bas') {
    next.baseScenarioId = id;
   }
   return next;
  }
  case 'scenario:apply': {
   if (!canEditArk(next, actor)) return doc;
   const scenarios = {...(next.scenarios || {})};
   const sc =
    (op.id && scenarios[op.id]) ||
    (op.name
     ? Object.values(scenarios).find(
        s =>
         String(s?.name || '')
          .trim()
          .toLowerCase() === safeStr(op.name).trim().toLowerCase()
       )
     : null);
   if (!sc) return doc;
   if (!next.baseScenarioId && sc.name?.toLowerCase() !== 'bas') {
    scenarios.sc_bas = {
     id: 'sc_bas',
     name: 'Bas',
     description: 'Automatiskt bas-läge',
     visibility: 'org',
     sheetValues: snapshotArkInputs(next),
     createdAt: Date.now(),
     updatedAt: Date.now()
    };
    next.baseScenarioId = 'sc_bas';
   }
   next.scenarios = scenarios;
   for (const [sid, vals] of Object.entries(sc.sheetValues || {})) {
    const sh = next.sheets?.[sid];
    if (!sh || !vals || typeof vals !== 'object') continue;
    sh.cells = {...(sh.cells || {})};
    for (const [k, val] of Object.entries(vals)) {
     const cellKeyNorm = safeStr(k).toUpperCase();
     const existing = sh.cells[cellKeyNorm];
     const valStr = safeStr(val);
     if (existing?.raw?.startsWith('=') && !valStr.startsWith('=')) continue;
     if (existing) sh.cells[cellKeyNorm] = {...existing, raw: valStr};
     else sh.cells[cellKeyNorm] = makeCell(valStr);
    }
   }
   next.activeScenarioId = sc.id;
   return next;
  }
  case 'scenario:delete': {
   if (!canEditArk(next, actor)) return doc;
   if (!next.scenarios?.[op.id]) return doc;
   next.scenarios = {...next.scenarios};
   delete next.scenarios[op.id];
   if (next.activeScenarioId === op.id) next.activeScenarioId = null;
   if (next.baseScenarioId === op.id) next.baseScenarioId = Object.keys(next.scenarios)[0] || null;
   return next;
  }

  case 'widget:upsert': {
   if (!canEditArk(next, actor)) return doc;
   next.widgets = {...(next.widgets || {})};
   const existing = op.id && next.widgets[op.id] ? next.widgets[op.id] : null;
   const id = safeStr(op.id || existing?.id || nextId('w')).replace(/[^A-Za-z0-9_-]/g, '') || nextId('w');
   const kind = ARK_WIDGET_KINDS.includes(op.kind) ? op.kind : (existing?.kind ?? 'slider');
   const visibility = ARK_VISIBILITIES.includes(op.visibility) ? op.visibility : (existing?.visibility ?? 'org');
   const parsedCell = parseCellKey(op.cellKey ?? existing?.cellKey ?? '');
   next.widgets[id] = {
    id,
    kind,
    title:
     safeStr(op.title ?? existing?.title ?? parsedCell?.key ?? 'Kalkylreglage')
      .trim()
      .slice(0, 80) || 'Kalkylreglage',
    sheetId: safeStr(op.sheetId ?? existing?.sheetId ?? next.activeSheetId),
    cellKey: parsedCell?.key || safeStr(existing?.cellKey || ''),
    ...(op.min !== undefined || existing?.min !== undefined ? {min: Number(op.min ?? existing?.min)} : {}),
    ...(op.max !== undefined || existing?.max !== undefined ? {max: Number(op.max ?? existing?.max)} : {}),
    ...(op.step !== undefined || existing?.step !== undefined ? {step: Number(op.step ?? existing?.step)} : {}),
    unit: safeStr(op.unit ?? existing?.unit ?? '').slice(0, 24),
    options: Array.isArray(op.options)
     ? op.options
        .map(o => safeStr(o).trim())
        .filter(Boolean)
        .slice(0, 24)
     : (existing?.options ?? []),
    visibility,
    order: Number.isFinite(Number(op.order ?? existing?.order)) ? Number(op.order ?? existing?.order) : Object.keys(next.widgets).length,
    updatedAt: Date.now()
   };
   return next;
  }
  case 'widget:delete': {
   if (!canEditArk(next, actor)) return doc;
   if (!next.widgets?.[op.id]) return doc;
   next.widgets = {...next.widgets};
   delete next.widgets[op.id];
   return next;
  }

  case 'table:create': {
   if (!canEditArk(next, actor)) return doc;
   const sheet = next.sheets?.[op.sheetId || next.activeSheetId];
   if (!sheet) return doc;
   const parsed = parseRangeRef(op.range, sheet.name);
   if (!parsed || parsed.end.row <= parsed.start.row) return doc;
   sheet.tables = {...(sheet.tables || {})};
   const count = Object.keys(sheet.tables).length + 1;
   const id = safeStr(op.id || nextId('tbl')).replace(/[^A-Za-z0-9_-]/g, '') || nextId('tbl');
   const canonRange = `${parsed.start.key}:${parsed.end.key}`;
   const showTotalsRow = op.showTotalsRow !== undefined ? Boolean(op.showTotalsRow) : isTotalsRowAt(sheet, parsed.start.col, parsed.end.row);
   for (let c = parsed.start.col; c <= parsed.end.col; c++) {
    const hdrKey = cellKey(c, parsed.start.row);
    if (sheet.cells?.[hdrKey]?.raw) {
     sheet.cells[hdrKey] = {...sheet.cells[hdrKey], bold: true};
    } else if (op.seedHeaders !== false && !sheet.cells?.[hdrKey]) {
     sheet.cells[hdrKey] = makeCell(sheet.columns?.[String(c)]?.title || `Kolumn ${c - parsed.start.col + 1}`, {bold: true});
    }
   }
   sheet.tables[id] = {
    id,
    name: safeStr(op.name).trim().slice(0, 60) || `Tabell ${count}`,
    range: canonRange,
    bandedRows: op.bandedRows !== false,
    showTotalsRow,
    autoTotalsRow: false,
    sortCol: null,
    sortDir: null,
    createdAt: Date.now()
   };
   return next;
  }
  case 'table:update': {
   if (!canEditArk(next, actor)) return doc;
   const sheet = next.sheets?.[op.sheetId || next.activeSheetId];
   const tbl = sheet?.tables?.[op.tableId];
   if (!sheet || !tbl || !op.patch) return doc;
   const updated = {...tbl};
   if (op.patch.name !== undefined) updated.name = safeStr(op.patch.name).trim().slice(0, 60) || tbl.name;
   if (op.patch.bandedRows !== undefined) updated.bandedRows = Boolean(op.patch.bandedRows);
   if (op.patch.range !== undefined) {
    const parsed = parseRangeRef(op.patch.range, sheet.name);
    if (parsed && parsed.end.row > parsed.start.row) {
     updated.range = `${parsed.start.key}:${parsed.end.key}`;
    }
   }
   if (op.patch.totalsFns !== undefined && op.patch.totalsFns && typeof op.patch.totalsFns === 'object') {
    updated.totalsFns = {...op.patch.totalsFns};
    const bounds = parseTableBounds(updated, sheet.name);
    if (bounds && updated.showTotalsRow) {
     const totalsRowIdx = isTotalsRowAt(sheet, bounds.c1, bounds.r2) ? bounds.r2 : bounds.r2;
     const ev = evaluateSheet(next, sheet.id);
     const totalsCells = buildTableTotalsCells(sheet, ev.cells, updated, totalsRowIdx);
     for (const [k, cell] of Object.entries(totalsCells)) {
      if (cell === null) delete sheet.cells[k];
      else sheet.cells[k] = cell;
     }
    }
   }
   if (op.patch.showTotalsRow !== undefined) {
    const nextTotals = Boolean(op.patch.showTotalsRow);
    const bounds = parseTableBounds(updated, sheet.name);
    if (bounds && nextTotals && !tbl.showTotalsRow) {
     const lastIsTotals = isTotalsRowAt(sheet, bounds.c1, bounds.r2);
     const totalsRowIdx = lastIsTotals ? bounds.r2 : bounds.r2 + 1;
     if (!lastIsTotals) {
      if (totalsRowIdx + 1 > sheet.rowCount) sheet.rowCount = Math.min(500, totalsRowIdx + 3);
      updated.range = `${cellKey(bounds.c1, bounds.r1)}:${cellKey(bounds.c2, totalsRowIdx)}`;
      updated.autoTotalsRow = true;
     }
     const ev = evaluateSheet(next, sheet.id);
     const totalsCells = buildTableTotalsCells(sheet, ev.cells, updated, totalsRowIdx);
     for (const [k, cell] of Object.entries(totalsCells)) {
      if (cell === null) delete sheet.cells[k];
      else sheet.cells[k] = cell;
     }
     updated.showTotalsRow = true;
    } else if (bounds && !nextTotals && tbl.showTotalsRow) {
     if (tbl.autoTotalsRow && bounds.r2 > bounds.r1 + 1) {
      for (let c = bounds.c1; c <= bounds.c2; c++) {
       delete sheet.cells[cellKey(c, bounds.r2)];
      }
      updated.range = `${cellKey(bounds.c1, bounds.r1)}:${cellKey(bounds.c2, bounds.r2 - 1)}`;
     }
     updated.autoTotalsRow = false;
     updated.showTotalsRow = false;
    }
   }
   sheet.tables[op.tableId] = updated;
   return next;
  }
  case 'table:reverse': {
   if (!canEditArk(next, actor)) return doc;
   const sid = op.sheetId || next.activeSheetId;
   const res = reverseTableRowsInSheet(next, sid, op.tableId);
   return res.ok ? next : doc;
  }
  case 'table:transpose': {
   if (!canEditArk(next, actor)) return doc;
   const sid = op.sheetId || next.activeSheetId;
   const res = transposeTableInSheet(next, sid, op.tableId);
   return res.ok ? next : doc;
  }
  case 'table:dedupe': {
   if (!canEditArk(next, actor)) return doc;
   const sid = op.sheetId || next.activeSheetId;
   const res = deduplicateTableRowsInSheet(next, sid, op.tableId, op.keyCol);
   return res.ok ? next : doc;
  }
  case 'table:addCalcCol': {
   if (!canEditArk(next, actor)) return doc;
   const sid = op.sheetId || next.activeSheetId;
   const res = addTableCalculatedColumn(next, sid, op.tableId, {
    calcKind: op.calcKind,
    sourceCol: op.sourceCol
   });
   return res.ok ? next : doc;
  }
  case 'table:aggregate': {
   if (!canEditArk(next, actor)) return doc;
   const sid = op.sheetId || next.activeSheetId;
   const res = aggregateTableInSheet(next, sid, op.tableId, {
    groupCol: op.groupCol,
    valueCol: op.valueCol,
    aggFns: op.aggFns,
    target: op.target,
    newSheetId: op.newSheetId || nextId('sh'),
    newTableId: op.newTableId || nextId('tbl')
   });
   return res.ok ? next : doc;
  }
  case 'table:restoreSnapshot': {
   if (!canEditArk(next, actor)) return doc;
   const sid = op.sheetId || next.activeSheetId;
   if (op.deleteSheetId && next.sheets?.[op.deleteSheetId]) {
    next.sheets = {...next.sheets};
    delete next.sheets[op.deleteSheetId];
    next.sheetOrder = (next.sheetOrder || []).filter(id => id !== op.deleteSheetId);
    if (next.activeSheetId === op.deleteSheetId) {
     next.activeSheetId = next.sheets[sid] ? sid : next.sheetOrder[0];
    }
    return next;
   }
   const sheet = next.sheets?.[sid];
   if (!sheet || !op.snapshot) return doc;
   applyTableSnapshotToSheet(sheet, op.snapshot, {removeTableId: op.removeTableId || null});
   return next;
  }
  case 'table:delete': {
   if (!canEditArk(next, actor)) return doc;
   const sheet = next.sheets?.[op.sheetId || next.activeSheetId];
   if (!sheet?.tables?.[op.tableId]) return doc;
   sheet.tables = {...sheet.tables};
   delete sheet.tables[op.tableId];
   return next;
  }
  case 'table:sort': {
   if (!canEditArk(next, actor)) return doc;
   const sheet = next.sheets?.[op.sheetId || next.activeSheetId];
   const tbl = sheet?.tables?.[op.tableId];
   if (!sheet || !tbl) return doc;
   const updatedTbl = {...tbl};
   if (op.dir === 'none') {
    const restored = restoreTableSortOrderInSheet(sheet, updatedTbl);
    if (!restored) return doc;
    sheet.tables[op.tableId] = {...updatedTbl, sortCol: null, sortDir: null, sortOriginOrder: null};
    return next;
   }
   const ev = evaluateSheet(next, sheet.id);
   const dir = op.dir === 'desc' ? 'desc' : 'asc';
   const col = Math.trunc(Number(op.col));
   const changed = sortTableRowsInSheet(sheet, ev.cells, updatedTbl, col, dir);
   if (!changed) return doc;
   sheet.tables[op.tableId] = {...updatedTbl, sortCol: col, sortDir: dir};
   return next;
  }

  case 'chart:upsert': {
   if (!canEditArk(next, actor)) return doc;
   const sheet = next.sheets?.[op.sheetId || next.activeSheetId];
   if (!sheet) return doc;
   const parsed = parseRangeRef(op.range, sheet.name);
   if (!parsed) return doc;
   sheet.charts = {...(sheet.charts || {})};
   const existing = op.id && sheet.charts[op.id] ? sheet.charts[op.id] : null;
   const id = safeStr(op.id || existing?.id || nextId('ch')).replace(/[^A-Za-z0-9_-]/g, '') || nextId('ch');
   const chartType = op.chartType ?? existing?.type ?? 'bar';
   const type = ARK_CHART_TYPES.includes(chartType) ? chartType : (existing?.type ?? 'bar');
   const canonRange = `${parsed.start.key}:${parsed.end.key}`;
   const labelCol =
    op.labelCol === null
     ? null
     : op.labelCol !== undefined && Number.isInteger(Number(op.labelCol)) && Number(op.labelCol) >= 0
       ? Math.trunc(Number(op.labelCol))
       : (existing?.labelCol ?? null);
   const valueCols =
    op.valueCols === null
     ? null
     : Array.isArray(op.valueCols)
       ? [...new Set(op.valueCols.map(n => Math.trunc(Number(n))).filter(n => Number.isInteger(n) && n >= 0))]
       : (existing?.valueCols ?? null);
   const switchRowsCols = op.switchRowsCols !== undefined ? Boolean(op.switchRowsCols) : Boolean(existing?.switchRowsCols);
   const rawExtra = op.extraSeries !== undefined ? op.extraSeries : existing?.extraSeries;
   const extraSeries = Array.isArray(rawExtra)
    ? rawExtra
       .filter(
        entry =>
         entry &&
         ((typeof entry.range === 'string' && entry.range.trim() !== '') ||
          (typeof entry.cell === 'string' && entry.cell.trim() !== '') ||
          (typeof entry.value === 'number' && Number.isFinite(entry.value)))
       )
       .slice(0, 12)
       .map((entry, idx) => ({
        id: safeStr(entry.id || `xs_${idx}`).replace(/[^A-Za-z0-9_-]/g, '') || `xs_${idx}`,
        kind: entry.kind === 'point' ? 'point' : 'series',
        ...(typeof entry.range === 'string' && entry.range.trim() ? {range: safeStr(entry.range).trim().toUpperCase()} : {}),
        ...(typeof entry.cell === 'string' && entry.cell.trim() ? {cell: safeStr(entry.cell).trim().toUpperCase()} : {}),
        ...(typeof entry.value === 'number' && Number.isFinite(entry.value) ? {value: entry.value} : {}),
        ...(safeStr(entry.label).trim() ? {label: safeStr(entry.label).trim().slice(0, 60)} : {})
       }))
    : [];
   sheet.charts[id] = {
    id,
    title:
     safeStr(op.title ?? existing?.title ?? `Diagram (${canonRange})`)
      .trim()
      .slice(0, 80) || 'Diagram',
    type,
    range: canonRange,
    tableId: op.tableId !== undefined ? (op.tableId ? safeStr(op.tableId) : null) : (existing?.tableId ?? null),
    labelCol,
    ...(valueCols && valueCols.length > 0 ? {valueCols} : {}),
    ...(switchRowsCols ? {switchRowsCols: true} : {}),
    ...(extraSeries.length > 0 ? {extraSeries} : {}),
    excludeTotals: op.excludeTotals !== undefined ? Boolean(op.excludeTotals) : (existing?.excludeTotals ?? true),
    showValues: op.showValues !== undefined ? Boolean(op.showValues) : (existing?.showValues ?? true),
    showLegend: op.showLegend !== undefined ? Boolean(op.showLegend) : (existing?.showLegend ?? true),
    ...normalizeChartLayout(op, existing),
    updatedAt: Date.now()
   };
   return next;
  }
  case 'chart:delete': {
   if (!canEditArk(next, actor)) return doc;
   const sheet = next.sheets?.[op.sheetId || next.activeSheetId];
   if (!sheet?.charts?.[op.chartId]) return doc;
   sheet.charts = {...sheet.charts};
   delete sheet.charts[op.chartId];
   return next;
  }
  default:
   return undefined;
 }
}
