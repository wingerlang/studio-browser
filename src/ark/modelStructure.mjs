// Blad-, rad- och kolumnoperationer för Concept | Ark.

import {shiftSheetCellSecurity} from './cellSecurityShift.mjs';
import {evaluateSheet} from './formulaEval.mjs';
import {colIndexToLabel} from './formulaRanges.mjs';
import {rewriteFormulaSheetRename} from './formulaRefs.mjs';
import {shiftMerges} from './merges.mjs';
import {
 resetSortHistories,
 shiftCrossSheetReferencesInWorkbook,
 shiftSheetCellHistory,
 shiftSheetCells,
 shiftSheetColumns,
 shiftSheetItemMeta,
 shiftSheetObjects,
 shiftSheetRowDatabars,
 shiftSheetRowHeights
} from './modelShift.mjs';
import {ARK_COLUMN_TYPES, canEditArk, makeSheet, nextId, safeStr} from './modelState.mjs';
import {sortSheetInPlace} from './sort.mjs';

export function applyStructureOp(next, doc, op, actor) {
 switch (op.type) {
  case 'sheet:add': {
   if (!canEditArk(next, actor)) return doc;
   const id = op.id || nextId('sheet');
   const count = next.sheetOrder.length + 1;
   const name = safeStr(op.name).trim() || `Blad ${count}`;
   next.sheets[id] = makeSheet({
    id,
    name,
    color: op.color || '#38bdf8',
    rowCount: op.rowCount || 25,
    colCount: op.colCount || 10
   });
   next.sheetOrder.push(id);
   next.activeSheetId = id;
   return next;
  }
  case 'sheet:rename': {
   if (!canEditArk(next, actor)) return doc;
   const sheet = next.sheets?.[op.sheetId];
   if (!sheet) return doc;
   const name = safeStr(op.name).trim().slice(0, 60);
   if (!name) return doc;
   const oldName = sheet.name;
   sheet.name = name;
   if (oldName && oldName !== name) {
    for (const s of Object.values(next.sheets || {})) {
     if (!s?.cells) continue;
     for (const [k, cell] of Object.entries(s.cells)) {
      if (cell?.raw && cell.raw.startsWith('=')) {
       const rewritten = rewriteFormulaSheetRename(cell.raw, oldName, name);
       if (rewritten !== cell.raw) s.cells[k] = {...cell, raw: rewritten};
      }
     }
    }
   }
   return next;
  }
  case 'sheet:delete': {
   if (!canEditArk(next, actor)) return doc;
   if (next.sheetOrder.length <= 1 || !next.sheets?.[op.sheetId]) return doc;
   delete next.sheets[op.sheetId];
   next.sheetOrder = next.sheetOrder.filter(id => id !== op.sheetId);
   if (next.activeSheetId === op.sheetId) {
    next.activeSheetId = next.sheetOrder[0] || null;
   }
   if (next.widgets && typeof next.widgets === 'object') {
    for (const [wid, w] of Object.entries(next.widgets)) {
     if (w?.sheetId === op.sheetId) delete next.widgets[wid];
    }
   }
   if (next.scenarios && typeof next.scenarios === 'object') {
    for (const [scId, sc] of Object.entries(next.scenarios)) {
     if (sc?.sheetId === op.sheetId) {
      delete next.scenarios[scId];
      if (next.activeScenarioId === scId) next.activeScenarioId = null;
      if (next.baseScenarioId === scId) next.baseScenarioId = null;
     } else if (sc?.sheetValues && typeof sc.sheetValues === 'object' && op.sheetId in sc.sheetValues) {
      delete sc.sheetValues[op.sheetId];
     }
    }
   }
   return next;
  }
  case 'sheet:duplicate': {
   if (!canEditArk(next, actor)) return doc;
   const src = next.sheets?.[op.sheetId];
   if (!src) return doc;
   const newId = op.newId || nextId('sheet');
   const clone = structuredClone(src);
   clone.id = newId;
   clone.name = safeStr(op.name).trim() || `${src.name} (kopia)`;
   next.sheets[newId] = clone;
   next.sheetOrder.push(newId);
   next.activeSheetId = newId;
   return next;
  }
  case 'sheet:setActive': {
   if (!next.sheets?.[op.sheetId]) return doc;
   next.activeSheetId = op.sheetId;
   return next;
  }
  case 'sheet:setFrozen': {
   if (!canEditArk(next, actor)) return doc;
   const sheet = next.sheets?.[op.sheetId || next.activeSheetId];
   if (!sheet) return doc;
   if (op.frozenRows !== undefined) sheet.frozenRows = Math.max(0, Math.min(10, Number(op.frozenRows) || 0));
   if (op.frozenCols !== undefined) sheet.frozenCols = Math.max(0, Math.min(5, Number(op.frozenCols) || 0));
   return next;
  }
  case 'sheet:sort': {
   if (!canEditArk(next, actor)) return doc;
   const sheet = next.sheets?.[op.sheetId || next.activeSheetId];
   if (!sheet) return doc;
   const evaluated = evaluateSheet(next, sheet.id);
   const changed = sortSheetInPlace(sheet, evaluated.cells, op);
   return changed ? next : doc;
  }

  case 'row:insert': {
   if (!canEditArk(next, actor)) return doc;
   const sheet = next.sheets?.[op.sheetId || next.activeSheetId];
   if (!sheet) return doc;
   const atRow = Math.max(0, Math.trunc(Number(op.atRow) || 0));
   const count = Math.max(1, Math.min(50, Math.trunc(Number(op.count) || 1)));
   const sheetTargetNames = [sheet.name, sheet.id].filter(Boolean);
   shiftSheetCells(sheet, 0, count, {minCol: 0, minRow: atRow, sheetTargetNames});
   shiftCrossSheetReferencesInWorkbook(next, sheet, 0, count, {minCol: 0, minRow: atRow});
   shiftSheetCellHistory(sheet, 0, count, {minCol: 0, minRow: atRow});
   shiftSheetCellSecurity(sheet, 0, count, {minCol: 0, minRow: atRow});
   shiftSheetItemMeta(sheet, 0, count, {minCol: 0, minRow: atRow});
   shiftSheetRowHeights(sheet, count, atRow);
   shiftSheetRowDatabars(sheet, {dRow: count, minRow: atRow});
   shiftSheetObjects(sheet, {dRow: count, minRow: atRow}, next);
   if (Array.isArray(sheet.merges) && sheet.merges.length) {
    sheet.merges = shiftMerges(sheet.merges, {dRow: count, minRow: atRow});
   }
   resetSortHistories(sheet);
   sheet.rowCount = Math.min(500, sheet.rowCount + count);
   return next;
  }
  case 'row:delete': {
   if (!canEditArk(next, actor)) return doc;
   const sheet = next.sheets?.[op.sheetId || next.activeSheetId];
   if (!sheet || sheet.rowCount <= 1) return doc;
   const atRow = Math.max(0, Math.trunc(Number(op.atRow) || 0));
   const count = Math.max(1, Math.min(50, Math.trunc(Number(op.count) || 1)));
   const sheetTargetNames = [sheet.name, sheet.id].filter(Boolean);
   shiftSheetCells(sheet, 0, -count, {minCol: 0, minRow: atRow, sheetTargetNames});
   shiftCrossSheetReferencesInWorkbook(next, sheet, 0, -count, {minCol: 0, minRow: atRow});
   shiftSheetCellHistory(sheet, 0, -count, {minCol: 0, minRow: atRow});
   shiftSheetCellSecurity(sheet, 0, -count, {minCol: 0, minRow: atRow});
   shiftSheetItemMeta(sheet, 0, -count, {minCol: 0, minRow: atRow});
   shiftSheetRowHeights(sheet, -count, atRow);
   shiftSheetRowDatabars(sheet, {dRow: -count, minRow: atRow});
   shiftSheetObjects(sheet, {dRow: -count, minRow: atRow}, next);
   if (Array.isArray(sheet.merges) && sheet.merges.length) {
    sheet.merges = shiftMerges(sheet.merges, {dRow: -count, minRow: atRow});
   }
   resetSortHistories(sheet);
   sheet.rowCount = Math.max(5, sheet.rowCount - count);
   return next;
  }
  case 'col:insert': {
   if (!canEditArk(next, actor)) return doc;
   const sheet = next.sheets?.[op.sheetId || next.activeSheetId];
   if (!sheet) return doc;
   const atCol = Math.max(0, Math.trunc(Number(op.atCol) || 0));
   const count = Math.max(1, Math.min(20, Math.trunc(Number(op.count) || 1)));
   const sheetTargetNames = [sheet.name, sheet.id].filter(Boolean);
   shiftSheetCells(sheet, count, 0, {minCol: atCol, minRow: 0, sheetTargetNames});
   shiftCrossSheetReferencesInWorkbook(next, sheet, count, 0, {minCol: atCol, minRow: 0});
   shiftSheetCellHistory(sheet, count, 0, {minCol: atCol, minRow: 0});
   shiftSheetCellSecurity(sheet, count, 0, {minCol: atCol, minRow: 0});
   shiftSheetItemMeta(sheet, count, 0, {minCol: atCol, minRow: 0});
   shiftSheetColumns(sheet, count, atCol);
   shiftSheetRowDatabars(sheet, {dCol: count, minCol: atCol});
   shiftSheetObjects(sheet, {dCol: count, minCol: atCol}, next);
   if (Array.isArray(sheet.merges) && sheet.merges.length) {
    sheet.merges = shiftMerges(sheet.merges, {dCol: count, minCol: atCol});
   }
   resetSortHistories(sheet);
   sheet.colCount = Math.min(52, sheet.colCount + count);
   return next;
  }
  case 'col:delete': {
   if (!canEditArk(next, actor)) return doc;
   const sheet = next.sheets?.[op.sheetId || next.activeSheetId];
   if (!sheet || sheet.colCount <= 1) return doc;
   const atCol = Math.max(0, Math.trunc(Number(op.atCol) || 0));
   const count = Math.max(1, Math.min(20, Math.trunc(Number(op.count) || 1)));
   const sheetTargetNames = [sheet.name, sheet.id].filter(Boolean);
   shiftSheetCells(sheet, -count, 0, {minCol: atCol, minRow: 0, sheetTargetNames});
   shiftCrossSheetReferencesInWorkbook(next, sheet, -count, 0, {minCol: atCol, minRow: 0});
   shiftSheetCellHistory(sheet, -count, 0, {minCol: atCol, minRow: 0});
   shiftSheetCellSecurity(sheet, -count, 0, {minCol: atCol, minRow: 0});
   shiftSheetItemMeta(sheet, -count, 0, {minCol: atCol, minRow: 0});
   shiftSheetColumns(sheet, -count, atCol);
   shiftSheetRowDatabars(sheet, {dCol: -count, minCol: atCol});
   shiftSheetObjects(sheet, {dCol: -count, minCol: atCol}, next);
   if (Array.isArray(sheet.merges) && sheet.merges.length) {
    sheet.merges = shiftMerges(sheet.merges, {dCol: -count, minCol: atCol});
   }
   resetSortHistories(sheet);
   sheet.colCount = Math.max(3, sheet.colCount - count);
   return next;
  }
  case 'col:update': {
   if (!canEditArk(next, actor)) return doc;
   const sheet = next.sheets?.[op.sheetId || next.activeSheetId];
   if (!sheet || !op.patch) return doc;
   const rawCols = Array.isArray(op.cols) ? op.cols : op.col !== undefined ? [op.col] : [];
   const cols = rawCols.map(v => Math.trunc(Number(v))).filter(c => Number.isInteger(c) && c >= 0);
   if (!cols.length) return doc;
   for (const col of cols) {
    const cur = sheet.columns[String(col)] || {title: colIndexToLabel(col), type: 'text', width: 130};
    const updated = {...cur};
    if (op.patch.title !== undefined && cols.length === 1) {
     const cleanTitle = safeStr(op.patch.title).trim().slice(0, 60);
     updated.title = cleanTitle || colIndexToLabel(col);
    }
    if (op.patch.type !== undefined && ARK_COLUMN_TYPES.includes(op.patch.type)) updated.type = op.patch.type;
    if (op.patch.width !== undefined) updated.width = Math.max(36, Math.min(800, Math.round(Number(op.patch.width) || 130)));
    if (op.patch.currency !== undefined) updated.currency = safeStr(op.patch.currency).toUpperCase().slice(0, 6) || 'SEK';
    if (op.patch.decimals !== undefined) {
     updated.decimals = op.patch.decimals === null ? null : Math.max(0, Math.min(6, Math.trunc(Number(op.patch.decimals) || 0)));
    }
    if (Array.isArray(op.patch.options)) updated.options = op.patch.options.map(safeStr).filter(Boolean).slice(0, 24);
    if (op.patch.align !== undefined) updated.align = ['left', 'center', 'right'].includes(op.patch.align) ? op.patch.align : undefined;
    if (op.patch.databar !== undefined) updated.databar = Boolean(op.patch.databar);
    if (op.patch.unit !== undefined) {
     const cleanUnit = safeStr(op.patch.unit).trim().slice(0, 16);
     if (cleanUnit) updated.unit = cleanUnit;
     else delete updated.unit;
    }
    sheet.columns[String(col)] = updated;
   }
   return next;
  }
  case 'row:update': {
   if (!canEditArk(next, actor)) return doc;
   const sheet = next.sheets?.[op.sheetId || next.activeSheetId];
   if (!sheet) return doc;
   const maxRows = Math.max(500, sheet.rowCount || 25);
   sheet.rowHeights = {...(sheet.rowHeights || {})};
   sheet.rowDatabars = {...(sheet.rowDatabars || {})};
   let changed = false;
   if (op.heights && typeof op.heights === 'object') {
    for (const [rKey, hVal] of Object.entries(op.heights)) {
     const r = Math.trunc(Number(rKey));
     if (!Number.isInteger(r) || r < 0 || r >= maxRows) continue;
     if (hVal === null || hVal === '' || hVal === undefined || Number(hVal) <= 0) {
      delete sheet.rowHeights[String(r)];
     } else {
      const h = Math.max(24, Math.min(360, Math.round(Number(hVal) || 29)));
      if (h === 29) delete sheet.rowHeights[String(r)];
      else sheet.rowHeights[String(r)] = h;
     }
     changed = true;
    }
    return changed ? next : doc;
   }
   if (op.databars && typeof op.databars === 'object') {
    for (const [rKey, dbVal] of Object.entries(op.databars)) {
     const r = Math.trunc(Number(rKey));
     if (!Number.isInteger(r) || r < 0 || r >= maxRows) continue;
     if (!dbVal) delete sheet.rowDatabars[String(r)];
     else if (typeof dbVal === 'object') {
      const c1 = Math.max(0, Math.trunc(Number(dbVal.c1) || 0));
      const c2 = Math.max(c1, Math.trunc(Number(dbVal.c2) || 0));
      sheet.rowDatabars[String(r)] = {c1, c2};
     } else sheet.rowDatabars[String(r)] = true;
     changed = true;
    }
    return changed ? next : doc;
   }
   if (!op.patch || typeof op.patch !== 'object' || (op.patch.height === undefined && op.patch.databar === undefined)) return doc;
   const rawRows = Array.isArray(op.rows) ? op.rows : op.row !== undefined ? [op.row] : [];
   const rows = rawRows.map(v => Math.trunc(Number(v))).filter(r => Number.isInteger(r) && r >= 0 && r < maxRows);
   if (!rows.length) return doc;
   if (op.patch.height !== undefined) {
    const rawH = op.patch.height;
    for (const r of rows) {
     if (rawH === null || rawH === '' || Number(rawH) <= 0) {
      delete sheet.rowHeights[String(r)];
     } else {
      const h = Math.max(24, Math.min(360, Math.round(Number(rawH) || 29)));
      if (h === 29) delete sheet.rowHeights[String(r)];
      else sheet.rowHeights[String(r)] = h;
     }
     changed = true;
    }
   }
   if (op.patch.databar !== undefined) {
    const rawDb = op.patch.databar;
    for (const r of rows) {
     if (!rawDb) {
      delete sheet.rowDatabars[String(r)];
     } else if (typeof rawDb === 'object') {
      const c1 = Math.max(0, Math.trunc(Number(rawDb.c1) || 0));
      const c2 = Math.max(c1, Math.trunc(Number(rawDb.c2) || 0));
      sheet.rowDatabars[String(r)] = {c1, c2};
     } else {
      sheet.rowDatabars[String(r)] = true;
     }
     changed = true;
    }
   }
   return changed ? next : doc;
  }
  default:
   return undefined;
 }
}
