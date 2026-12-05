// Tillstånds- och mallskapare samt behörighetshjälpare för Concept | Ark.

import {sanitizeCssColor} from '../core/sanitize.mjs';
import {cellKey} from './formulaRanges.mjs';

export const ARK_TEMPLATES = ['blank', 'budget', 'kpi_tracker', 'project_plan'];
export const ARK_COLUMN_TYPES = ['text', 'number', 'currency', 'percent', 'probabilistic', 'date', 'checkbox', 'status', 'person', 'progress'];
export const ARK_DEFAULT_STATUS_OPTIONS = ['Att göra', 'Pågår', 'Klart', 'Blockerad'];

export const safeStr = v => (v === null || v === undefined ? '' : String(v));

export function normalizeLiveRef(ref) {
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

export function nextId(prefix) {
 return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export function makeSheet({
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
 declassifiedKeys = undefined,
 cellMeta = undefined,
 rowMeta = undefined,
 projectionBindings = undefined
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
  ...(Array.isArray(declassifiedKeys) && declassifiedKeys.length ? {declassifiedKeys} : {}),
  ...(cellMeta && typeof cellMeta === 'object' ? {cellMeta} : {}),
  ...(rowMeta && typeof rowMeta === 'object' ? {rowMeta} : {}),
  ...(Array.isArray(projectionBindings) && projectionBindings.length ? {projectionBindings} : {})
 };
}

/** Avgör om stapelvisualisering ska appliceras horisontellt per rad ('row') eller vertikalt per kolumn ('col'). */
export function resolveDatabarAxis(bounds) {
 if (!bounds) return 'col';
 const spanC = Math.max(0, Number(bounds.c2) - Number(bounds.c1));
 const spanR = Math.max(0, Number(bounds.r2) - Number(bounds.r1));
 return spanC > spanR ? 'row' : 'col';
}

export function makeCell(raw, extra = {}) {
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
  widgets: {},
  ruleTemplates: {}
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

export function applyArkPatch(doc, patch) {
 if (!patch || typeof patch !== 'object') return doc;
 if (patch.full) return patch.full;
 return {...doc, ...patch};
}
