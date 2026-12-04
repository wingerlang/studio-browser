// Datamodell och realtime-reducer för Concept | Ark (<emergens-ark>):
// Flera blad, kolumntyper, säkra formler, namngivna områden, KPI-markörer och atomiska batch-operationer.

import {ARK_CHART_TYPES, normalizeChartLayout} from './charts.mjs';
import {mergeCellSecurityIntoOrigin, shiftSheetCellSecurity} from './cellSecurityShift.mjs';
import {sanitizeCssColor, sanitizeImageUrl} from '../core/sanitize.mjs';
import {
 cellKey,
 colIndexToLabel,
 evaluateSheet,
 evaluateWorkbook,
 parseCellKey,
 parseNumericInput,
 parseRangeRef,
 rewriteFormulaSheetRename,
 shiftFormulaReferences
} from './formula.mjs';
import {normalizeFormatRule} from './formatRules.mjs';
import {expandBoundsForMerges, findMergeAt, mergesOverlap, normalizeMergeRange, resolveCellMergeRangeFromOp, shiftMerges} from './merges.mjs';
import {ARK_VISIBILITIES, ARK_WIDGET_KINDS, snapshotArkInputs} from './scenarios.mjs';
import {applyLiveWidgetUpdate} from '../suite/liveWidgets.mjs';
import {sortSheetInPlace} from './sort.mjs';
import {buildTableTotalsCells, isTotalsRowAt, parseTableBounds, restoreTableSortOrderInSheet, shiftRangeRefByEdit, sortTableRowsInSheet} from './tables.mjs';

export const ARK_TEMPLATES = ['blank', 'budget', 'kpi_tracker', 'project_plan'];
export const ARK_COLUMN_TYPES = ['text', 'number', 'currency', 'percent', 'date', 'checkbox', 'status', 'person', 'progress'];
export const ARK_DEFAULT_STATUS_OPTIONS = ['Att göra', 'Pågår', 'Klart', 'Blockerad'];

const safeStr = v => (v === null || v === undefined ? '' : String(v));

function normalizeLiveRef(ref) {
 if (!ref || typeof ref !== 'object') return null;
 const sourceRoomId = safeStr(ref.sourceRoomId).trim();
 const sourcePageId = safeStr(ref.sourcePageId).trim();
 const sourceEntityId = safeStr(ref.sourceEntityId).trim();
 if (!sourceRoomId || (!sourcePageId && !sourceEntityId)) return null;
 const out = {
  sourceTool: safeStr(ref.sourceTool || 'notes').trim() || 'notes',
  sourceRoomId,
  field: safeStr(ref.field || 'block').trim() || 'block'
 };
 if (sourcePageId) out.sourcePageId = sourcePageId;
 if (ref.sourceBlockId) out.sourceBlockId = safeStr(ref.sourceBlockId).trim();
 if (sourceEntityId) out.sourceEntityId = sourceEntityId;
 if (ref.sourceTitle) out.sourceTitle = safeStr(ref.sourceTitle).trim().slice(0, 120);
 if (ref.itemIndex !== undefined && ref.itemIndex !== null && Number.isInteger(Number(ref.itemIndex))) {
  out.itemIndex = Number(ref.itemIndex);
 }
 if (ref.rowIndex !== undefined && ref.rowIndex !== null && Number.isInteger(Number(ref.rowIndex))) {
  out.rowIndex = Number(ref.rowIndex);
 }
 if (ref.colIndex !== undefined && ref.colIndex !== null && Number.isInteger(Number(ref.colIndex))) {
  out.colIndex = Number(ref.colIndex);
 }
 if (ref.itemId) out.itemId = safeStr(ref.itemId).trim();
 return out;
}

function nextId(prefix) {
 return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

function makeSheet({
 id,
 name = 'Blad 1',
 color = '#38bdf8',
 frozenRows = 1,
 frozenCols = 0,
 rowCount = 25,
 colCount = 10,
 columns = {},
 rowHeights = {},
 rowDatabars = {},
 cells = {},
 namedRanges = {},
 formatRules = [],
 tables = {},
 charts = {},
 merges = [],
 cellHistory = {},
 sortState = null,
 cellSecurity = undefined,
 declassifiedKeys = undefined
}) {
 return {
  id,
  name: safeStr(name).trim() || 'Blad 1',
  color: safeStr(color) || '#38bdf8',
  frozenRows: Math.max(0, Math.min(10, Number(frozenRows) || 0)),
  frozenCols: Math.max(0, Math.min(5, Number(frozenCols) || 0)),
  rowCount: Math.max(5, Math.min(500, Number(rowCount) || 25)),
  colCount: Math.max(3, Math.min(52, Number(colCount) || 10)),
  columns,
  rowHeights: rowHeights && typeof rowHeights === 'object' ? rowHeights : {},
  rowDatabars: rowDatabars && typeof rowDatabars === 'object' ? rowDatabars : {},
  cells,
  namedRanges,
  formatRules: Array.isArray(formatRules) ? formatRules : [],
  tables: tables && typeof tables === 'object' ? tables : {},
  charts: charts && typeof charts === 'object' ? charts : {},
  merges: Array.isArray(merges) ? merges : [],
  cellHistory: cellHistory && typeof cellHistory === 'object' ? cellHistory : {},
  ...(sortState && typeof sortState === 'object' ? {sortState} : {}),
  ...(cellSecurity && typeof cellSecurity === 'object' ? {cellSecurity} : {}),
  ...(Array.isArray(declassifiedKeys) && declassifiedKeys.length ? {declassifiedKeys} : {})
 };
}

/** Avgör om stapelvisualisering ska appliceras horisontellt per rad ('row') eller vertikalt per kolumn ('col'). */
export function resolveDatabarAxis(bounds) {
 if (!bounds) return 'col';
 const spanC = Math.max(0, Number(bounds.c2) - Number(bounds.c1));
 const spanR = Math.max(0, Number(bounds.r2) - Number(bounds.r1));
 return spanC > spanR ? 'row' : 'col';
}

function makeCell(raw, extra = {}) {
 const cell = {raw: safeStr(raw)};
 const safeBg = sanitizeCssColor(extra.bg);
 if (safeBg) cell.bg = safeBg;
 if (extra.bold) cell.bold = true;
 if (extra.italic) cell.italic = true;
 if (extra.align) cell.align = safeStr(extra.align);
 if (extra.note) cell.note = safeStr(extra.note);
 if (extra.kpi) cell.kpi = true;
 if (extra.kpiLabel) cell.kpiLabel = safeStr(extra.kpiLabel);
 const liveRef = normalizeLiveRef(extra.liveRef);
 if (liveRef) cell.liveRef = liveRef;
 return cell;
}

function buildBudgetTemplate(now) {
 const sheetId = 'sheet_budget';
 const columns = {
  0: {title: 'Kategori', type: 'text', width: 180},
  1: {title: 'Ansvarig', type: 'person', width: 130},
  2: {title: 'Budget', type: 'currency', currency: 'SEK', decimals: 0, width: 130},
  3: {title: 'Utfall', type: 'currency', currency: 'SEK', decimals: 0, width: 130},
  4: {title: 'Avvikelse', type: 'currency', currency: 'SEK', decimals: 0, width: 130},
  5: {title: 'Utnyttjat', type: 'percent', decimals: 1, width: 110},
  6: {title: 'Status', type: 'status', width: 120},
  7: {title: 'Godkänd', type: 'checkbox', width: 92}
 };
 const rows = [
  ['Kategori', 'Ansvarig', 'Budget', 'Utfall', 'Avvikelse', 'Utnyttjat', 'Status', 'Godkänd'],
  ['Molndrift & Infra', 'Anna', '85000', '79500', '=D2-C2', '=D2/C2', 'Klart', 'true'],
  ['Design & UX', 'Bo', '60000', '58000', '=D3-C3', '=D3/C3', 'Klart', 'true'],
  ['Marknadsföring', 'Clara', '95000', '102000', '=D4-C4', '=D4/C4', 'Pågår', 'false'],
  ['Utbildning & Workshop', 'David', '40000', '31000', '=D5-C5', '=D5/C5', 'Pågår', 'true'],
  ['Teamaktiviteter', 'Anna', '30000', '28500', '=D6-C6', '=D6/C6', 'Klart', 'true'],
  ['Totalt', '', '=SUM(C2:C6)', '=SUM(D2:D6)', '=D7-C7', '=D7/C7', '', '']
 ];
 const cells = {};
 rows.forEach((row, r) => {
  row.forEach((val, c) => {
   if (val === '') return;
   const k = cellKey(c, r);
   const extra = {};
   if (r === 0 || r === 6) extra.bold = true;
   if (r === 6 && c === 2) {
    extra.kpi = true;
    extra.kpiLabel = 'Total budget';
   }
   if (r === 6 && c === 3) {
    extra.kpi = true;
    extra.kpiLabel = 'Totalt utfall';
   }
   if (r === 6 && c === 4) {
    extra.kpi = true;
    extra.kpiLabel = 'Budgetavvikelse';
   }
   if (r === 6 && c === 5) {
    extra.kpi = true;
    extra.kpiLabel = 'Budgetutnyttjande';
   }
   cells[k] = makeCell(val, extra);
  });
 });
 return {
  sheet: makeSheet({
   id: sheetId,
   name: 'Q4 Budget',
   color: '#38bdf8',
   frozenRows: 1,
   rowCount: 25,
   colCount: 10,
   columns,
   cells,
   namedRanges: {
    nr_budget: {id: 'nr_budget', name: 'Budgettabell', range: 'A1:H7', kind: 'range', createdAt: now}
   }
  }),
  activeSheetId: sheetId
 };
}

function buildKpiTemplate(now) {
 const sheetId = 'sheet_kpi';
 const columns = {
  0: {title: 'Mätetal', type: 'text', width: 200},
  1: {title: 'Ägare', type: 'person', width: 130},
  2: {title: 'Status', type: 'status', width: 120},
  3: {title: 'Nuläge', type: 'number', decimals: 0, width: 110},
  4: {title: 'Mål', type: 'number', decimals: 0, width: 110},
  5: {title: 'Måluppfyllelse', type: 'progress', width: 140}
 };
 const rows = [
  ['Mätetal', 'Ägare', 'Status', 'Nuläge', 'Mål', 'Måluppfyllelse'],
  ['Aktiva team per vecka', 'Anna', 'Pågår', '42', '50', '=ROUND(D2/E2*100; 0)'],
  ['NPS-betyg', 'Bo', 'Klart', '68', '65', '=ROUND(D3/E3*100; 0)'],
  ['Lanseringstid (dagar)', 'Clara', 'Klart', '14', '14', '=ROUND(D4/E4*100; 0)'],
  ['Kundmöten bokade', 'David', 'Pågår', '27', '40', '=ROUND(D5/E5*100; 0)'],
  ['Snitt måluppfyllelse', '', '', '=SUM(D2:D5)', '=SUM(E2:E5)', '=ROUND(AVERAGE(F2:F5); 0)']
 ];
 const cells = {};
 rows.forEach((row, r) => {
  row.forEach((val, c) => {
   if (val === '') return;
   const k = cellKey(c, r);
   const extra = {};
   if (r === 0 || r === 5) extra.bold = true;
   if (r === 5 && c === 5) {
    extra.kpi = true;
    extra.kpiLabel = 'Snitt måluppfyllelse';
   }
   if (r === 1 && c === 3) {
    extra.kpi = true;
    extra.kpiLabel = 'Aktiva team';
   }
   if (r === 2 && c === 3) {
    extra.kpi = true;
    extra.kpiLabel = 'NPS-betyg';
   }
   cells[k] = makeCell(val, extra);
  });
 });
 return {
  sheet: makeSheet({
   id: sheetId,
   name: 'KPI & Mål',
   color: '#22d3ee',
   frozenRows: 1,
   rowCount: 25,
   colCount: 8,
   columns,
   cells,
   namedRanges: {
    nr_kpi: {id: 'nr_kpi', name: 'KPI_Oversikt', range: 'A1:F6', kind: 'range', createdAt: now}
   }
  }),
  activeSheetId: sheetId
 };
}

function buildProjectPlanTemplate(now) {
 const sheetId = 'sheet_plan';
 const columns = {
  0: {title: 'Leverabel', type: 'text', width: 210},
  1: {title: 'Ansvarig', type: 'person', width: 120},
  2: {title: 'Status', type: 'status', width: 120},
  3: {title: 'Framsteg', type: 'progress', width: 130},
  4: {title: 'Timmar', type: 'number', decimals: 0, width: 100},
  5: {title: 'Deadline', type: 'date', width: 120},
  6: {title: 'Klar', type: 'checkbox', width: 84}
 };
 const rows = [
  ['Leverabel', 'Ansvarig', 'Status', 'Framsteg', 'Timmar', 'Deadline', 'Klar'],
  ['Specifikation & Arkitektur', 'Anna', 'Klart', '100', '16', '2026-12-03', 'true'],
  ['Kalkylmotor & Formler', 'Bo', 'Klart', '100', '24', '2026-12-06', 'true'],
  ['Webbkomponent & UX', 'Clara', 'Pågår', '65', '32', '2026-12-10', 'false'],
  ['Magic Finder Live-länkar', 'David', 'Att göra', '20', '12', '2026-12-14', 'false'],
  ['Summering', '', '', '=AVERAGE(D2:D5)', '=SUM(E2:E5)', '', '']
 ];
 const cells = {};
 rows.forEach((row, r) => {
  row.forEach((val, c) => {
   if (val === '') return;
   const k = cellKey(c, r);
   const extra = {};
   if (r === 0 || r === 5) extra.bold = true;
   if (r === 5 && c === 3) {
    extra.kpi = true;
    extra.kpiLabel = 'Projektframsteg';
   }
   if (r === 5 && c === 4) {
    extra.kpi = true;
    extra.kpiLabel = 'Estimerade timmar';
   }
   cells[k] = makeCell(val, extra);
  });
 });
 return {
  sheet: makeSheet({
   id: sheetId,
   name: 'Projektplan',
   color: '#a855f7',
   frozenRows: 1,
   rowCount: 25,
   colCount: 9,
   columns,
   cells,
   namedRanges: {
    nr_plan: {id: 'nr_plan', name: 'Leverabler', range: 'A1:G6', kind: 'range', createdAt: now}
   }
  }),
  activeSheetId: sheetId
 };
}

export function createArkState({
 id = `a_${Date.now().toString(36)}`,
 title = 'Concept | Ark',
 theme = 'space',
 watermark = null,
 template = 'blank',
 randomSeed = null
} = {}) {
 const now = Date.now();
 const base = {
  kind: 'ark',
  id,
  title: safeStr(title).trim() || 'Concept | Ark',
  theme: safeStr(theme) || 'space',
  randomSeed: safeStr(randomSeed).trim() || id,
  randomSeeds: {},
  watermark: watermark || {preset: 'none', text: '', imageUrl: ''},
  timer: null,
  permissions: {
   editMode: 'collab' // 'collab' | 'admin'
  },
  people: {},
  sheetOrder: [],
  sheets: {},
  activeSheetId: null,
  scenarios: {},
  activeScenarioId: null,
  baseScenarioId: null,
  widgets: {}
 };

 if (template === 'budget') {
  base.title = title === 'Concept | Ark' ? 'Kvartalsbudget & Utfall' : base.title;
  const tpl = buildBudgetTemplate(now);
  base.sheets[tpl.sheet.id] = tpl.sheet;
  base.sheetOrder = [tpl.sheet.id];
  base.activeSheetId = tpl.activeSheetId;
 } else if (template === 'kpi_tracker') {
  base.title = title === 'Concept | Ark' ? 'KPI & Måluppföljning' : base.title;
  const tpl = buildKpiTemplate(now);
  base.sheets[tpl.sheet.id] = tpl.sheet;
  base.sheetOrder = [tpl.sheet.id];
  base.activeSheetId = tpl.activeSheetId;
 } else if (template === 'project_plan') {
  base.title = title === 'Concept | Ark' ? 'Projektplan & Leverabler' : base.title;
  const tpl = buildProjectPlanTemplate(now);
  base.sheets[tpl.sheet.id] = tpl.sheet;
  base.sheetOrder = [tpl.sheet.id];
  base.activeSheetId = tpl.activeSheetId;
 } else {
  const sid = 'sheet_1';
  base.sheets[sid] = makeSheet({id: sid, name: 'Blad 1', rowCount: 25, colCount: 10});
  base.sheetOrder = [sid];
  base.activeSheetId = sid;
 }

 return base;
}

export function getArkPermissions(doc) {
 const mode = doc?.permissions?.editMode;
 return {
  editMode: mode === 'admin' ? 'admin' : 'collab'
 };
}

export function canEditArk(doc, actor) {
 if (actor?.role === 'admin') return true;
 return getArkPermissions(doc).editMode === 'collab';
}

function sheetHasRenewFormula(sheet) {
 for (const cell of Object.values(sheet?.cells || {})) {
  if (
   typeof cell?.raw === 'string' &&
   cell.raw.startsWith('=') &&
   /\b(?:SLUMP|RANDOM|RAND|RANDBETWEEN|VAL|PICK|EXEMPEL|SAMPLE)\s*\([^)]*["']renew["']/i.test(cell.raw)
  ) {
   return true;
  }
 }
 return false;
}

function cleanCellRecord(cell) {
 if (!cell || typeof cell !== 'object') return null;
 const out = {raw: safeStr(cell.raw)};
 const safeBg = sanitizeCssColor(cell.bg);
 if (safeBg) out.bg = safeBg;
 if (cell.bold) out.bold = true;
 if (cell.italic) out.italic = true;
 if (cell.underline) out.underline = true;
 if (cell.strike) out.strike = true;
 if (cell.align && ['left', 'center', 'right'].includes(cell.align)) out.align = cell.align;
 if (cell.note) out.note = safeStr(cell.note);
 if (cell.kpi) out.kpi = true;
 if (cell.kpiLabel) out.kpiLabel = safeStr(cell.kpiLabel);
 if (cell.updatedBy) out.updatedBy = safeStr(cell.updatedBy);
 if (cell.updatedById) out.updatedById = safeStr(cell.updatedById);
 const liveRef = normalizeLiveRef(cell.liveRef);
 if (liveRef) out.liveRef = liveRef;
 const hasAttr = Boolean(out.bg || out.bold || out.italic || out.underline || out.strike || out.align || out.note || out.kpi || out.kpiLabel || out.liveRef);
 if (out.raw === '' && !hasAttr) return null;
 return out;
}

function recordCellHistory(sheet, canonKey, prevRaw, nextRaw, actor = null, at = null) {
 const prevStr = safeStr(prevRaw);
 const nextStr = safeStr(nextRaw);
 if (prevStr === nextStr) return;
 sheet.cellHistory = sheet.cellHistory && typeof sheet.cellHistory === 'object' ? {...sheet.cellHistory} : {};
 const existing = Array.isArray(sheet.cellHistory[canonKey]) ? [...sheet.cellHistory[canonKey]] : [];
 existing.push({
  at: Number(at) || Date.now(),
  by: safeStr(actor?.name).trim() || 'Användare',
  byId: safeStr(actor?.id),
  from: prevStr,
  to: nextStr
 });
 sheet.cellHistory[canonKey] = existing.slice(-30);
}

function applySingleCellChange(sheet, change, actor = null) {
 const parsed = parseCellKey(change?.key);
 if (!parsed) return false;
 const canon = parsed.key;
 if (parsed.row + 1 > sheet.rowCount) sheet.rowCount = Math.min(500, parsed.row + 5);
 if (parsed.col + 1 > sheet.colCount) sheet.colCount = Math.min(52, parsed.col + 2);

 const prevRaw = safeStr(sheet.cells?.[canon]?.raw);

 if (change.clear) {
  if (prevRaw !== '' && !change.skipHistory) {
   recordCellHistory(sheet, canon, prevRaw, '', actor, change.at);
  }
  delete sheet.cells[canon];
  return true;
 }

 const existing = sheet.cells[canon] || {raw: ''};
 const nextCell = {...existing};
 if (change.raw !== undefined) {
  nextCell.raw = safeStr(change.raw);
  if (actor?.name) nextCell.updatedBy = safeStr(actor.name);
  if (actor?.id) nextCell.updatedById = safeStr(actor.id);
 }
 if (change.bg !== undefined) {
  const safeBg = sanitizeCssColor(change.bg);
  if (safeBg) nextCell.bg = safeBg;
  else delete nextCell.bg;
 }
 if (change.bold !== undefined) {
  if (change.bold) nextCell.bold = true;
  else delete nextCell.bold;
 }
 if (change.italic !== undefined) {
  if (change.italic) nextCell.italic = true;
  else delete nextCell.italic;
 }
 if (change.underline !== undefined) {
  if (change.underline) nextCell.underline = true;
  else delete nextCell.underline;
 }
 if (change.strike !== undefined) {
  if (change.strike) nextCell.strike = true;
  else delete nextCell.strike;
 }
 if (change.align !== undefined) {
  if (change.align) nextCell.align = safeStr(change.align);
  else delete nextCell.align;
 }
 if (change.note !== undefined) {
  if (change.note) nextCell.note = safeStr(change.note);
  else delete nextCell.note;
 }
 if (change.kpi !== undefined) {
  if (change.kpi) nextCell.kpi = true;
  else {
   delete nextCell.kpi;
   delete nextCell.kpiLabel;
  }
 }
 if (change.kpiLabel !== undefined) {
  if (change.kpiLabel) nextCell.kpiLabel = safeStr(change.kpiLabel);
  else delete nextCell.kpiLabel;
 }
 if (change.liveRef !== undefined) {
  const normalized = change.liveRef ? normalizeLiveRef(change.liveRef) : null;
  if (normalized) nextCell.liveRef = normalized;
  else delete nextCell.liveRef;
 }

 if (change.raw !== undefined && !change.skipHistory) {
  recordCellHistory(sheet, canon, prevRaw, nextCell.raw, actor, change.at);
 }

 const cleaned = cleanCellRecord(nextCell);
 if (cleaned) sheet.cells[canon] = cleaned;
 else delete sheet.cells[canon];
 return true;
}

function shiftSheetCellHistory(sheet, dCol, dRow, {minCol = 0, minRow = 0} = {}) {
 if (!sheet?.cellHistory || typeof sheet.cellHistory !== 'object') return;
 const nextHist = {};
 for (const [k, list] of Object.entries(sheet.cellHistory)) {
  const parsed = parseCellKey(k);
  if (!parsed || !Array.isArray(list) || !list.length) continue;
  if (dRow < 0 && parsed.row >= minRow && parsed.row < minRow - dRow) continue;
  if (dCol < 0 && parsed.col >= minCol && parsed.col < minCol - dCol) continue;
  const newCol = dCol !== 0 && parsed.col >= minCol ? parsed.col + dCol : parsed.col;
  const newRow = dRow !== 0 && parsed.row >= minRow ? parsed.row + dRow : parsed.row;
  if (newCol < 0 || newRow < 0) continue;
  nextHist[cellKey(newCol, newRow)] = [...list];
 }
 sheet.cellHistory = nextHist;
}

function shiftSheetCells(sheet, dCol, dRow, {minCol = 0, minRow = 0, sheetTargetNames = null} = {}) {
 const nextCells = {};
 for (const [k, cell] of Object.entries(sheet.cells || {})) {
  const parsed = parseCellKey(k);
  if (!parsed) continue;
  // Om vi tar bort rader/kolumner och cellen ligger i borttaget område: droppa den
  if (dRow < 0 && parsed.row >= minRow && parsed.row < minRow - dRow) continue;
  if (dCol < 0 && parsed.col >= minCol && parsed.col < minCol - dCol) continue;

  const newCol = dCol !== 0 && parsed.col >= minCol ? parsed.col + dCol : parsed.col;
  const newRow = dRow !== 0 && parsed.row >= minRow ? parsed.row + dRow : parsed.row;
  if (newCol < 0 || newRow < 0) continue;

  const cloned = {...cell};
  if (cloned.raw && cloned.raw.startsWith('=')) {
   cloned.raw = shiftFormulaReferences(cloned.raw, dCol, dRow, {
    minCol,
    minRow,
    ignoreAbsolute: false,
    ...(sheetTargetNames ? {targetSheetNames: sheetTargetNames, includeUnqualified: true} : {})
   });
  }
  nextCells[cellKey(newCol, newRow)] = cloned;
 }
 sheet.cells = nextCells;
}

function shiftCrossSheetReferencesInWorkbook(doc, editedSheet, dCol, dRow, {minCol = 0, minRow = 0} = {}) {
 const targetNames = [editedSheet?.name, editedSheet?.id].filter(Boolean);
 if (targetNames.length === 0) return;
 for (const other of Object.values(doc.sheets || {})) {
  if (!other || other.id === editedSheet.id || !other.cells) continue;
  for (const [key, cell] of Object.entries(other.cells)) {
   if (cell?.raw && cell.raw.startsWith('=')) {
    const updated = shiftFormulaReferences(cell.raw, dCol, dRow, {
     minCol,
     minRow,
     ignoreAbsolute: false,
     targetSheetNames: targetNames,
     includeUnqualified: false
    });
    if (updated !== cell.raw) {
     other.cells[key] = {...cell, raw: updated};
    }
   }
  }
 }
}

function shiftSheetObjects(sheet, {dCol = 0, dRow = 0, minCol = 0, minRow = 0} = {}, doc = null) {
 for (const mapKey of ['tables', 'charts', 'namedRanges']) {
  const map = sheet?.[mapKey];
  if (!map || typeof map !== 'object') continue;
  for (const item of Object.values(map)) {
   if (item?.range) {
    item.range = shiftRangeRefByEdit(item.range, {dCol, dRow, minCol, minRow});
   }
  }
 }
 if (Array.isArray(sheet?.formatRules)) {
  for (const rule of sheet.formatRules) {
   if (rule?.range) {
    rule.range = shiftRangeRefByEdit(rule.range, {dCol, dRow, minCol, minRow});
   }
   if (typeof rule?.scope === 'string' && rule.scope !== 'all') {
    if (rule.scope.startsWith('col:')) {
     const cIdx = Number(rule.scope.slice(4));
     if (dCol !== 0 && Number.isInteger(cIdx) && cIdx >= minCol) {
      const nextCol = cIdx + dCol;
      if (nextCol >= 0) rule.scope = `col:${nextCol}`;
     }
    } else if (parseRangeRef(rule.scope, sheet?.name)) {
     rule.scope = shiftRangeRefByEdit(rule.scope, {dCol, dRow, minCol, minRow});
    }
   }
  }
 }
 if (doc?.widgets && typeof doc.widgets === 'object') {
  for (const w of Object.values(doc.widgets)) {
   if (w && w.sheetId === sheet.id && w.cellKey) {
    const shifted = shiftRangeRefByEdit(w.cellKey, {dCol, dRow, minCol, minRow});
    const parts = shifted.split(':');
    w.cellKey = parts.length === 2 && parts[0] === parts[1] ? parts[0] : shifted;
   }
  }
 }
}

function shiftSheetColumns(sheet, dCol, minCol) {
 const nextCols = {};
 for (const [idxStr, meta] of Object.entries(sheet.columns || {})) {
  const idx = Number(idxStr);
  if (!Number.isInteger(idx)) continue;
  if (dCol < 0 && idx >= minCol && idx < minCol - dCol) continue;
  const newIdx = idx >= minCol ? idx + dCol : idx;
  if (newIdx >= 0) {
   const clonedMeta = meta && typeof meta === 'object' ? {...meta} : {};
   if (clonedMeta.title === colIndexToLabel(idx)) {
    clonedMeta.title = colIndexToLabel(newIdx);
   }
   nextCols[String(newIdx)] = clonedMeta;
  }
 }
 sheet.columns = nextCols;
}

function shiftSheetRowHeights(sheet, dRow, minRow) {
 if (!sheet?.rowHeights || typeof sheet.rowHeights !== 'object') return;
 const nextHeights = {};
 for (const [idxStr, hVal] of Object.entries(sheet.rowHeights)) {
  const idx = Number(idxStr);
  if (!Number.isInteger(idx)) continue;
  if (dRow < 0 && idx >= minRow && idx < minRow - dRow) continue;
  const newIdx = idx >= minRow ? idx + dRow : idx;
  if (newIdx >= 0 && Number.isFinite(Number(hVal))) {
   nextHeights[String(newIdx)] = Number(hVal);
  }
 }
 sheet.rowHeights = nextHeights;
}

function shiftSheetRowDatabars(sheet, {dRow = 0, minRow = 0, dCol = 0, minCol = 0} = {}) {
 if (!sheet?.rowDatabars || typeof sheet.rowDatabars !== 'object') return;
 const nextBars = {};
 for (const [idxStr, val] of Object.entries(sheet.rowDatabars)) {
  const idx = Number(idxStr);
  if (!Number.isInteger(idx) || !val) continue;
  if (dRow !== 0) {
   if (dRow < 0 && idx >= minRow && idx < minRow - dRow) continue;
   const newIdx = idx >= minRow ? idx + dRow : idx;
   if (newIdx >= 0) nextBars[String(newIdx)] = val;
   continue;
  }
  if (dCol !== 0 && typeof val === 'object') {
   let c1 = Math.trunc(Number(val.c1) || 0);
   let c2 = Math.trunc(Number(val.c2) || 0);
   if (c1 >= minCol) c1 = Math.max(minCol, c1 + dCol);
   if (c2 >= minCol) c2 = Math.max(minCol - 1, c2 + dCol);
   if (c2 >= c1) nextBars[String(idx)] = {c1, c2};
   continue;
  }
  nextBars[String(idx)] = val;
 }
 sheet.rowDatabars = nextBars;
}

function resetSortHistories(sheet) {
 if (!sheet) return;
 if (sheet.sortState) sheet.sortState = null;
 if (sheet.tables && typeof sheet.tables === 'object') {
  for (const tbl of Object.values(sheet.tables)) {
   if (tbl && tbl.sortOriginOrder) tbl.sortOriginOrder = null;
  }
 }
}

export function applyArkOp(doc, op, actor = {id: 'anon', name: 'Deltagare', role: 'member'}) {
 if (!doc || !op || typeof op.type !== 'string') return doc;
 const isAdmin = actor?.role === 'admin';
 const next = structuredClone(doc);

 switch (op.type) {
  case 'ark:setTitle': {
   if (!canEditArk(next, actor)) return doc;
   next.title = safeStr(op.title).trim() || 'Concept | Ark';
   return next;
  }
  case 'ark:setTheme': {
   if (!isAdmin) return doc;
   if (op.theme) next.theme = safeStr(op.theme);
   return next;
  }
  case 'ark:setWatermark': {
   if (!isAdmin) return doc;
   next.watermark = {
    preset: safeStr(op.watermark?.preset || 'none'),
    text: safeStr(op.watermark?.text),
    imageUrl: sanitizeImageUrl(op.watermark?.imageUrl)
   };
   return next;
  }
  case 'ark:setTimer': {
   if (!isAdmin) return doc;
   next.timer = op.timer?.endsAt ? {endsAt: Number(op.timer.endsAt), durationMs: Number(op.timer.durationMs || 0), label: safeStr(op.timer.label)} : null;
   return next;
  }
  case 'widget.update': {
   const isLockedOrFrozen = Boolean(next.locked || next.frozen || next.closedAt || next.settings?.frozen);
   const isGuest = !actor || actor.role === 'guest' || actor.isGuest === true || actor.via === 'name' || String(actor.id ?? '').startsWith('g:');
   const isViewer = actor?.role === 'viewer';
   const canEdit = isAdmin || (!isLockedOrFrozen && !isGuest && !isViewer && canEditArk(next, actor));
   const allowGuestPoll = !isLockedOrFrozen && !isViewer;
   const prevWidgets = next.liveWidgets && typeof next.liveWidgets === 'object' && !Array.isArray(next.liveWidgets) ? next.liveWidgets : {};
   const res = applyLiveWidgetUpdate(prevWidgets, op, actor, Number.isFinite(Number(op.now)) ? Number(op.now) : Date.now(), {
    canEdit,
    allowGuestPoll,
    participants: []
   });
   if (!res.ok) return doc;
   next.liveWidgets = res.state;
   return next;
  }
  case 'ark:setPermissions': {
   if (!isAdmin) return doc;
   next.permissions = {editMode: op.editMode === 'admin' ? 'admin' : 'collab'};
   return next;
  }

  // Bladoperationer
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
  case 'formatRule:upsert': {
   if (!canEditArk(next, actor)) return doc;
   const sheet = next.sheets?.[op.sheetId || next.activeSheetId];
   if (!sheet || !op.rule || typeof op.rule !== 'object') return doc;
   const rules = Array.isArray(sheet.formatRules) ? [...sheet.formatRules] : [];
   const idx = op.rule.id ? rules.findIndex(r => r?.id === op.rule.id) : -1;
   const normalized = normalizeFormatRule(op.rule, {existing: idx >= 0 ? rules[idx] : null});
   if (idx >= 0) rules[idx] = normalized;
   else rules.push(normalized);
   sheet.formatRules = rules;
   return next;
  }
  case 'formatRule:delete': {
   if (!canEditArk(next, actor)) return doc;
   const sheet = next.sheets?.[op.sheetId || next.activeSheetId];
   if (!sheet || !Array.isArray(sheet.formatRules)) return doc;
   const nextRules = sheet.formatRules.filter(r => r?.id !== op.ruleId);
   if (nextRules.length === sheet.formatRules.length) return doc;
   sheet.formatRules = nextRules;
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

  // Celloperationer
  case 'cell:set': {
   if (!canEditArk(next, actor)) return doc;
   const sheet = next.sheets?.[op.sheetId || next.activeSheetId];
   if (!sheet) return doc;
   if (!applySingleCellChange(sheet, op, actor)) return doc;
   if (sheetHasRenewFormula(sheet)) sheet.evalNonce = (Number(sheet.evalNonce) || 0) + 1;
   return next;
  }
  case 'cell:batch': {
   if (!canEditArk(next, actor)) return doc;
   const sheet = next.sheets?.[op.sheetId || next.activeSheetId];
   if (!sheet || !Array.isArray(op.changes) || op.changes.length === 0) return doc;
   let changed = false;
   for (const ch of op.changes) {
    if (applySingleCellChange(sheet, ch, actor)) changed = true;
   }
   if (changed && sheetHasRenewFormula(sheet)) sheet.evalNonce = (Number(sheet.evalNonce) || 0) + 1;
   return changed ? next : doc;
  }
  case 'cell:merge': {
   if (!canEditArk(next, actor)) return doc;
   const sheet = next.sheets?.[op.sheetId || next.activeSheetId];
   if (!sheet) return doc;
   const rawBounds = resolveCellMergeRangeFromOp(op, sheet.name);
   if (!rawBounds) return doc;
   const expanded = expandBoundsForMerges(sheet.merges, rawBounds);
   const maxCol = Math.max(0, (sheet.colCount || 10) - 1);
   const maxRow = Math.max(0, (sheet.rowCount || 25) - 1);
   const c1 = Math.max(0, Math.min(maxCol, expanded.c1));
   const c2 = Math.max(c1, Math.min(maxCol, expanded.c2));
   const r1 = Math.max(0, Math.min(maxRow, expanded.r1));
   const r2 = Math.max(r1, Math.min(maxRow, expanded.r2));
   if (c1 === c2 && r1 === r2) return doc;

   const nextMerge = {c1, r1, c2, r2};
   const originKey = cellKey(c1, r1);
   const originRaw = safeStr(sheet.cells?.[originKey]?.raw);
   const collected = [];
   for (let r = r1; r <= r2; r++) {
    for (let c = c1; c <= c2; c++) {
     const k = cellKey(c, r);
     const raw = safeStr(sheet.cells?.[k]?.raw);
     if (raw !== '') collected.push({key: k, raw});
    }
   }
   let targetOriginRaw = originRaw;
   if (collected.length > 0) {
    if (originRaw === '') {
     targetOriginRaw = collected[0].raw;
    } else if (op.joinValues !== false && collected.length > 1) {
     const nonFormulas = collected.filter(item => !item.raw.startsWith('='));
     if (nonFormulas.length === collected.length) {
      targetOriginRaw = nonFormulas.map(item => item.raw).join(' ');
     }
    }
   }
   if (targetOriginRaw !== originRaw) {
    applySingleCellChange(sheet, {key: originKey, raw: targetOriginRaw}, actor);
   }
   for (let r = r1; r <= r2; r++) {
    for (let c = c1; c <= c2; c++) {
     if (c === c1 && r === r1) continue;
     const k = cellKey(c, r);
     if (safeStr(sheet.cells?.[k]?.raw) !== '') {
      applySingleCellChange(sheet, {key: k, raw: ''}, actor);
     }
    }
   }
   mergeCellSecurityIntoOrigin(sheet, c1, r1, c2, r2);
   const existingMerges = Array.isArray(sheet.merges) ? sheet.merges : [];
   sheet.merges = [...existingMerges.filter(m => !mergesOverlap(m, nextMerge)), nextMerge];
   return next;
  }
  case 'cell:unmerge': {
   if (!canEditArk(next, actor)) return doc;
   const sheet = next.sheets?.[op.sheetId || next.activeSheetId];
   if (!sheet || !Array.isArray(sheet.merges) || !sheet.merges.length) return doc;
   const target = resolveCellMergeRangeFromOp(op, sheet.name);
   if (!target) return doc;
   const remaining = sheet.merges.filter(m => !mergesOverlap(m, target));
   if (remaining.length === sheet.merges.length) return doc;
   sheet.merges = remaining;
   return next;
  }
  case 'cell:setMerges': {
   if (!canEditArk(next, actor)) return doc;
   const sheet = next.sheets?.[op.sheetId || next.activeSheetId];
   if (!sheet) return doc;
   const nextMerges = Array.isArray(op.merges) ? op.merges.map(m => normalizeMergeRange(m, sheet.name)).filter(Boolean) : [];
   sheet.merges = nextMerges;
   if (Array.isArray(op.cellChanges)) {
    for (const ch of op.cellChanges) {
     applySingleCellChange(sheet, {...ch, skipHistory: ch.skipHistory ?? false}, actor);
    }
   }
   return next;
  }
  case 'ark:rerollSeed': {
   if (!canEditArk(next, actor)) return doc;
   if (op.randomSeed !== undefined || op.randomSeeds !== undefined || op.evalNonces !== undefined) {
    if (op.randomSeed !== undefined) next.randomSeed = safeStr(op.randomSeed) || next.id || 'ark_seed';
    if (op.randomSeeds && typeof op.randomSeeds === 'object') next.randomSeeds = {...op.randomSeeds};
    if (op.evalNonces && typeof op.evalNonces === 'object') {
     for (const [sid, val] of Object.entries(op.evalNonces)) {
      if (next.sheets?.[sid]) next.sheets[sid].evalNonce = Number(val) || 0;
     }
    }
    return next;
   }
   if (op.group) {
    const groupKey = safeStr(op.group).trim();
    if (!groupKey) return doc;
    next.randomSeeds = {...(next.randomSeeds || {}), [groupKey]: safeStr(op.seed).trim() || nextId('seed')};
    return next;
   }
   next.randomSeed = safeStr(op.seed).trim() || nextId('seed');
   if (op.all) {
    const updatedGroups = {...(next.randomSeeds || {})};
    for (const k of Object.keys(updatedGroups)) {
     updatedGroups[k] = nextId('seed');
    }
    next.randomSeeds = updatedGroups;
    for (const s of Object.values(next.sheets || {})) {
     if (s) s.evalNonce = (Number(s.evalNonce) || 0) + 1;
    }
   }
   return next;
  }
  case 'cell:style': {
   if (!canEditArk(next, actor)) return doc;
   const sheet = next.sheets?.[op.sheetId || next.activeSheetId];
   if (!sheet || !Array.isArray(op.keys) || !op.patch) return doc;
   let changed = false;
   for (const key of op.keys) {
    if (applySingleCellChange(sheet, {key, ...op.patch}, actor)) changed = true;
   }
   return changed ? next : doc;
  }
  case 'cell:toggleCheckbox': {
   if (!canEditArk(next, actor)) return doc;
   const sheet = next.sheets?.[op.sheetId || next.activeSheetId];
   if (!sheet) return doc;
   const parsed = parseCellKey(op.key);
   if (!parsed) return doc;
   const cur = safeStr(sheet.cells?.[parsed.key]?.raw).trim().toLowerCase();
   const isOn = cur === 'true' || cur === '1' || cur === 'sant' || cur === 'ja';
   applySingleCellChange(sheet, {key: parsed.key, raw: isOn ? 'false' : 'true'}, actor);
   return next;
  }

  // Rad- & kolumnoperationer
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

  // Namngivna områden & KPI-publicering
  case 'range:upsert': {
   if (!canEditArk(next, actor)) return doc;
   const sheet = next.sheets?.[op.sheetId || next.activeSheetId];
   if (!sheet) return doc;
   const name = safeStr(op.name).trim().slice(0, 60);
   const rawRange = op.range !== undefined ? op.range : op.ref;
   const range = safeStr(rawRange).trim().toUpperCase();
   if (!name || !parseRangeRef(range)) return doc;
   const existingById = op.id && sheet.namedRanges?.[op.id] ? sheet.namedRanges[op.id] : null;
   const existingByName = !existingById ? Object.values(sheet.namedRanges || {}).find(r => String(r?.name || '').toLowerCase() === name.toLowerCase()) : null;
   const existing = existingById || existingByName;
   const id = existing?.id || op.id || nextId('nr');
   const visibility = ['org', 'public-approved'].includes(op.visibility) ? op.visibility : (existing?.visibility ?? 'org');
   sheet.namedRanges[id] = {
    id,
    name,
    range,
    kind: op.kind === 'kpi' ? 'kpi' : existing?.kind === 'kpi' && !op.kind ? 'kpi' : 'range',
    visibility,
    createdAt: existing?.createdAt || Date.now(),
    updatedAt: Date.now()
   };
   return next;
  }
  case 'range:delete': {
   if (!canEditArk(next, actor)) return doc;
   const sheet = next.sheets?.[op.sheetId || next.activeSheetId];
   if (!sheet) return doc;
   const targetId = op.id
    ? op.id
    : Object.values(sheet.namedRanges || {}).find(r => String(r?.name || '').toLowerCase() === safeStr(op.name).trim().toLowerCase())?.id;
   if (!targetId || !sheet.namedRanges?.[targetId]) return doc;
   delete sheet.namedRanges[targetId];
   return next;
  }

  // Scenario-snapshots (Bas / Optimistisk / Kris)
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

  // Inbäddningsbara interaktiva kalkylverktyg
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

  // Strukturerade sök- och sorteringsbara tabeller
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
   // Markera rubrikraden som fet om den har text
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
      sheet.cells[k] = cell;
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

  // Live-diagram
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
   sheet.charts[id] = {
    id,
    title:
     safeStr(op.title ?? existing?.title ?? `Diagram (${canonRange})`)
      .trim()
      .slice(0, 80) || 'Diagram',
    type,
    range: canonRange,
    tableId: op.tableId !== undefined ? (op.tableId ? safeStr(op.tableId) : null) : (existing?.tableId ?? null),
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
   return doc;
 }
}

export function applyArkPatch(doc, patch) {
 if (!patch || typeof patch !== 'object') return doc;
 if (patch.full) return patch.full;
 return {...doc, ...patch};
}

/** Beräkna den använda rektangeln (bounding box) i ett blad. */
export function getSheetUsedBounds(sheet) {
 let minCol = Infinity;
 let maxCol = -1;
 let minRow = Infinity;
 let maxRow = -1;
 for (const k of Object.keys(sheet?.cells || {})) {
  const p = parseCellKey(k);
  if (!p) continue;
  if (p.col < minCol) minCol = p.col;
  if (p.col > maxCol) maxCol = p.col;
  if (p.row < minRow) minRow = p.row;
  if (p.row > maxRow) maxRow = p.row;
 }
 if (maxRow < 0 || maxCol < 0) return null;
 return {minCol, maxCol, minRow, maxRow};
}

/** Extrahera ett beräknat tabellområde (headers + rows) för visning, export eller Magic Finder. */
export function extractArkRangeTable(doc, sheetId = null, rangeStr = null) {
 const sid = sheetId || doc?.activeSheetId || doc?.sheetOrder?.[0];
 const sheet = doc?.sheets?.[sid];
 if (!sheet) return {title: doc?.title || 'Ark', sheetId: sid || '', sheetName: '', range: '', headers: [], rows: []};

 const wb = evaluateWorkbook(doc);
 const evalCells = wb.sheets?.[sid]?.cells || {};

 let c1;
 let c2;
 let r1;
 let r2;
 if (rangeStr) {
  const parsed = parseRangeRef(rangeStr, sheet.name);
  if (!parsed) return {title: sheet.name, sheetId: sid, sheetName: sheet.name, range: '', headers: [], rows: []};
  c1 = parsed.start.col;
  c2 = parsed.end.col;
  r1 = parsed.start.row;
  r2 = parsed.end.row;
 } else {
  const bounds = getSheetUsedBounds(sheet);
  if (!bounds) return {title: sheet.name, sheetId: sid, sheetName: sheet.name, range: '', headers: [], rows: []};
  c1 = bounds.minCol;
  c2 = bounds.maxCol;
  r1 = bounds.minRow;
  r2 = bounds.maxRow;
 }

 const headers = [];
 for (let c = c1; c <= c2; c++) {
  const topKey = cellKey(c, r1);
  const topVal = evalCells[topKey]?.display;
  headers.push(topVal || sheet.columns?.[String(c)]?.title || colIndexToLabel(c));
 }

 const rows = [];
 const startDataRow = r2 > r1 ? r1 + 1 : r1;
 if (r2 > r1) {
  for (let r = startDataRow; r <= r2; r++) {
   const row = [];
   for (let c = c1; c <= c2; c++) {
    const rec = evalCells[cellKey(c, r)];
    row.push(rec ? rec.display : '');
   }
   rows.push(row);
  }
 }

 return {
  title: `${doc?.title || 'Concept | Ark'} · ${sheet.name}`,
  sheetId: sid,
  sheetName: sheet.name,
  range: `${cellKey(c1, r1)}:${cellKey(c2, r2)}`,
  headers,
  rows
 };
}

/** Extrahera alla publicerade KPI-celler (eller automatiska summeringsformler som fallback). */
export function extractArkKpis(doc, sheetId = null) {
 const wb = evaluateWorkbook(doc);
 const targetIds = sheetId ? [sheetId] : doc?.sheetOrder || Object.keys(doc?.sheets || {});
 const explicit = [];
 const fallback = [];

 for (const sid of targetIds) {
  const sheet = doc?.sheets?.[sid];
  if (!sheet) continue;
  const evalCells = wb.sheets?.[sid]?.cells || {};
  const seenKeys = new Set();

  // 1. Celler markerade med kpi: true
  for (const [k, cell] of Object.entries(sheet.cells || {})) {
   if (!cell.kpi) continue;
   const p = parseCellKey(k);
   const colHeader = p ? safeStr(sheet.cells?.[cellKey(p.col, 0)]?.raw || sheet.columns?.[String(p.col)]?.title) : '';
   const rowLabel = p ? safeStr(sheet.cells?.[cellKey(0, p.row)]?.raw) : '';
   const rec = evalCells[k] || {raw: cell.raw, value: cell.raw, display: cell.raw, error: null};
   const label = cell.kpiLabel || [rowLabel, colHeader].filter(Boolean).join(' · ') || `${sheet.name} ${k}`;
   seenKeys.add(k);
   explicit.push({
    id: `${sid}!${k}`,
    sheetId: sid,
    sheetName: sheet.name,
    key: k,
    label,
    raw: rec.raw,
    value: rec.value,
    display: rec.display || rec.raw,
    error: rec.error
   });
  }

  // 2. Namngivna KPI-områden
  for (const nr of Object.values(sheet.namedRanges || {})) {
   if (nr.kind !== 'kpi') continue;
   const parsed = parseRangeRef(nr.range, sheet.name);
   if (!parsed) continue;
   const k = parsed.start.key;
   if (seenKeys.has(k)) continue;
   const rec = evalCells[k] || {raw: '', value: '', display: '', error: null};
   seenKeys.add(k);
   explicit.push({
    id: `${sid}!${k}`,
    sheetId: sid,
    sheetName: sheet.name,
    key: k,
    label: nr.name || `${sheet.name} ${k}`,
    raw: rec.raw,
    value: rec.value,
    display: rec.display || rec.raw,
    error: rec.error
   });
  }

  // 3. Fallback: summeringsformler (SUM / AVERAGE) om inga explicita KPI:er finns i bladet
  if (explicit.length === 0) {
   for (const [k, cell] of Object.entries(sheet.cells || {})) {
    if (!cell.raw?.startsWith('=') || seenKeys.has(k)) continue;
    if (!/=(?:SUM|SUMMA|AVERAGE|MEDEL|COUNT|ANTAL|MAX|MIN)\b/i.test(cell.raw)) continue;
    const p = parseCellKey(k);
    const colHeader = p ? safeStr(sheet.cells?.[cellKey(p.col, 0)]?.raw || sheet.columns?.[String(p.col)]?.title) : '';
    const rowLabel = p ? safeStr(sheet.cells?.[cellKey(0, p.row)]?.raw) : '';
    const rec = evalCells[k];
    if (!rec) continue;
    fallback.push({
     id: `${sid}!${k}`,
     sheetId: sid,
     sheetName: sheet.name,
     key: k,
     label: [rowLabel, colHeader].filter(Boolean).join(' · ') || `${sheet.name} ${k}`,
     raw: rec.raw,
     value: rec.value,
     display: rec.display,
     error: rec.error
    });
   }
  }
 }

 return explicit.length > 0 ? explicit : fallback;
}
