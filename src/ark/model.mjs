// Datamodell och realtime-reducer för Concept | Ark (<emergens-ark>):
// Flera blad, kolumntyper, säkra formler, namngivna områden, KPI-markörer och atomiska batch-operationer.

import {cellKey, colIndexToLabel, evaluateSheet, evaluateWorkbook, parseCellKey, parseNumericInput, parseRangeRef, shiftFormulaReferences} from './formula.mjs';
import {normalizeFormatRule} from './formatRules.mjs';
import {ARK_VISIBILITIES, ARK_WIDGET_KINDS, snapshotArkInputs} from './scenarios.mjs';

export const ARK_TEMPLATES = ['blank', 'budget', 'kpi_tracker', 'project_plan'];
export const ARK_COLUMN_TYPES = ['text', 'number', 'currency', 'percent', 'date', 'checkbox', 'status', 'person', 'progress'];
export const ARK_DEFAULT_STATUS_OPTIONS = ['Att göra', 'Pågår', 'Klart', 'Blockerad'];

const safeStr = v => (v === null || v === undefined ? '' : String(v));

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
 cells = {},
 namedRanges = {},
 formatRules = []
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
  cells,
  namedRanges,
  formatRules: Array.isArray(formatRules) ? formatRules : []
 };
}

function makeCell(raw, extra = {}) {
 const cell = {raw: safeStr(raw)};
 if (extra.bg) cell.bg = safeStr(extra.bg);
 if (extra.bold) cell.bold = true;
 if (extra.italic) cell.italic = true;
 if (extra.align) cell.align = safeStr(extra.align);
 if (extra.note) cell.note = safeStr(extra.note);
 if (extra.kpi) cell.kpi = true;
 if (extra.kpiLabel) cell.kpiLabel = safeStr(extra.kpiLabel);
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

export function createArkState({id = `a_${Date.now().toString(36)}`, title = 'Concept | Ark', theme = 'space', watermark = null, template = 'blank'} = {}) {
 const now = Date.now();
 const base = {
  kind: 'ark',
  id,
  title: safeStr(title).trim() || 'Concept | Ark',
  theme: safeStr(theme) || 'space',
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

function cleanCellRecord(cell) {
 if (!cell || typeof cell !== 'object') return null;
 const out = {raw: safeStr(cell.raw)};
 if (cell.bg) out.bg = safeStr(cell.bg);
 if (cell.bold) out.bold = true;
 if (cell.italic) out.italic = true;
 if (cell.align && ['left', 'center', 'right'].includes(cell.align)) out.align = cell.align;
 if (cell.note) out.note = safeStr(cell.note);
 if (cell.kpi) out.kpi = true;
 if (cell.kpiLabel) out.kpiLabel = safeStr(cell.kpiLabel);
 const hasAttr = Boolean(out.bg || out.bold || out.italic || out.align || out.note || out.kpi || out.kpiLabel);
 if (out.raw === '' && !hasAttr) return null;
 return out;
}

function applySingleCellChange(sheet, change) {
 const parsed = parseCellKey(change?.key);
 if (!parsed) return false;
 const canon = parsed.key;
 if (parsed.row + 1 > sheet.rowCount) sheet.rowCount = Math.min(500, parsed.row + 5);
 if (parsed.col + 1 > sheet.colCount) sheet.colCount = Math.min(52, parsed.col + 2);

 if (change.clear) {
  delete sheet.cells[canon];
  return true;
 }

 const existing = sheet.cells[canon] || {raw: ''};
 const nextCell = {...existing};
 if (change.raw !== undefined) nextCell.raw = safeStr(change.raw);
 if (change.bg !== undefined) {
  if (change.bg) nextCell.bg = safeStr(change.bg);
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

 const cleaned = cleanCellRecord(nextCell);
 if (cleaned) sheet.cells[canon] = cleaned;
 else delete sheet.cells[canon];
 return true;
}

function shiftSheetCells(sheet, dCol, dRow, {minCol = 0, minRow = 0} = {}) {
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
   cloned.raw = shiftFormulaReferences(cloned.raw, dCol, dRow, {minCol, minRow, ignoreAbsolute: false});
  }
  nextCells[cellKey(newCol, newRow)] = cloned;
 }
 sheet.cells = nextCells;
}

function shiftSheetColumns(sheet, dCol, minCol) {
 const nextCols = {};
 for (const [idxStr, meta] of Object.entries(sheet.columns || {})) {
  const idx = Number(idxStr);
  if (!Number.isInteger(idx)) continue;
  if (dCol < 0 && idx >= minCol && idx < minCol - dCol) continue;
  const newIdx = idx >= minCol ? idx + dCol : idx;
  if (newIdx >= 0) nextCols[String(newIdx)] = meta;
 }
 sheet.columns = nextCols;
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
    imageUrl: safeStr(op.watermark?.imageUrl)
   };
   return next;
  }
  case 'ark:setTimer': {
   if (!isAdmin) return doc;
   next.timer = op.timer?.endsAt ? {endsAt: Number(op.timer.endsAt), durationMs: Number(op.timer.durationMs || 0), label: safeStr(op.timer.label)} : null;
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
   const name = safeStr(op.name).trim();
   if (!name) return doc;
   sheet.name = name.slice(0, 60);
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
   const col = Math.max(0, Math.trunc(Number(op.col) || 0));
   const dir = op.dir === 'desc' ? -1 : 1;
   const keepHeaderRow = op.keepHeaderRow !== false;
   const startRow = keepHeaderRow ? 1 : 0;

   const evaluated = evaluateSheet(next, sheet.id);
   const rowsMap = new Map();
   let maxRow = -1;
   for (const [k, cell] of Object.entries(sheet.cells || {})) {
    const p = parseCellKey(k);
    if (!p) continue;
    if (p.row > maxRow) maxRow = p.row;
    if (p.row < startRow) continue;
    if (!rowsMap.has(p.row)) rowsMap.set(p.row, {});
    rowsMap.get(p.row)[p.col] = {cell, evalRec: evaluated.cells[k]};
   }
   const rowIndices = [...rowsMap.keys()].sort((a, b) => a - b);
   if (rowIndices.length < 2) return doc;

   // Exkludera eventuell ren summeringsrad längst ner om första kolumnen säger "Totalt" eller "Summering" och har formler
   let sortable = rowIndices;
   let footerRowIdx = null;
   const lastIdx = rowIndices[rowIndices.length - 1];
   const lastCells = rowsMap.get(lastIdx) || {};
   const lastFirstRaw = safeStr(lastCells[0]?.cell?.raw).trim().toLowerCase();
   const hasFooterFormula = Object.values(lastCells).some(x => x.cell?.raw?.startsWith('='));
   if ((lastFirstRaw === 'totalt' || lastFirstRaw === 'summa' || lastFirstRaw === 'summering') && hasFooterFormula) {
    footerRowIdx = lastIdx;
    sortable = rowIndices.slice(0, -1);
   }

   const getSortKey = rIdx => {
    const entry = rowsMap.get(rIdx)?.[col];
    if (!entry) return {empty: true, num: null, str: ''};
    const val = entry.evalRec ? entry.evalRec.value : entry.cell?.raw;
    if (val === '' || val === null || val === undefined) return {empty: true, num: null, str: ''};
    if (typeof val === 'number' && Number.isFinite(val)) return {empty: false, num: val, str: String(val)};
    const p = parseNumericInput(val);
    if (p && p.kind !== 'boolean') return {empty: false, num: p.numeric, str: String(val)};
    return {empty: false, num: null, str: String(val).toLowerCase()};
   };

   const sorted = [...sortable].sort((ra, rb) => {
    const a = getSortKey(ra);
    const b = getSortKey(rb);
    if (a.empty && b.empty) return ra - rb;
    if (a.empty) return 1;
    if (b.empty) return -1;
    if (a.num !== null && b.num !== null) return (a.num - b.num) * dir;
    return a.str.localeCompare(b.str, 'sv') * dir;
   });

   const nextCells = {};
   // Bevara rader ovanför startRow och eventuell footerRow
   for (const [k, cell] of Object.entries(sheet.cells || {})) {
    const p = parseCellKey(k);
    if (!p) continue;
    if (p.row < startRow || (footerRowIdx !== null && p.row === footerRowIdx)) {
     nextCells[k] = cell;
    }
   }
   sorted.forEach((oldRow, idx) => {
    const targetRow = startRow + idx;
    const dRow = targetRow - oldRow;
    const rowCols = rowsMap.get(oldRow) || {};
    for (const [cStr, entry] of Object.entries(rowCols)) {
     const c = Number(cStr);
     const cloned = {...entry.cell};
     if (cloned.raw && cloned.raw.startsWith('=') && dRow !== 0) {
      cloned.raw = shiftFormulaReferences(cloned.raw, 0, dRow);
     }
     nextCells[cellKey(c, targetRow)] = cloned;
    }
   });
   sheet.cells = nextCells;
   return next;
  }

  // Celloperationer
  case 'cell:set': {
   if (!canEditArk(next, actor)) return doc;
   const sheet = next.sheets?.[op.sheetId || next.activeSheetId];
   if (!sheet) return doc;
   if (!applySingleCellChange(sheet, op)) return doc;
   return next;
  }
  case 'cell:batch': {
   if (!canEditArk(next, actor)) return doc;
   const sheet = next.sheets?.[op.sheetId || next.activeSheetId];
   if (!sheet || !Array.isArray(op.changes) || op.changes.length === 0) return doc;
   let changed = false;
   for (const ch of op.changes) {
    if (applySingleCellChange(sheet, ch)) changed = true;
   }
   return changed ? next : doc;
  }
  case 'cell:style': {
   if (!canEditArk(next, actor)) return doc;
   const sheet = next.sheets?.[op.sheetId || next.activeSheetId];
   if (!sheet || !Array.isArray(op.keys) || !op.patch) return doc;
   let changed = false;
   for (const key of op.keys) {
    if (applySingleCellChange(sheet, {key, ...op.patch})) changed = true;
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
   applySingleCellChange(sheet, {key: parsed.key, raw: isOn ? 'false' : 'true'});
   return next;
  }

  // Rad- & kolumnoperationer
  case 'row:insert': {
   if (!canEditArk(next, actor)) return doc;
   const sheet = next.sheets?.[op.sheetId || next.activeSheetId];
   if (!sheet) return doc;
   const atRow = Math.max(0, Math.trunc(Number(op.atRow) || 0));
   const count = Math.max(1, Math.min(50, Math.trunc(Number(op.count) || 1)));
   shiftSheetCells(sheet, 0, count, {minCol: 0, minRow: atRow});
   sheet.rowCount = Math.min(500, sheet.rowCount + count);
   return next;
  }
  case 'row:delete': {
   if (!canEditArk(next, actor)) return doc;
   const sheet = next.sheets?.[op.sheetId || next.activeSheetId];
   if (!sheet || sheet.rowCount <= 1) return doc;
   const atRow = Math.max(0, Math.trunc(Number(op.atRow) || 0));
   const count = Math.max(1, Math.min(50, Math.trunc(Number(op.count) || 1)));
   shiftSheetCells(sheet, 0, -count, {minCol: 0, minRow: atRow});
   sheet.rowCount = Math.max(5, sheet.rowCount - count);
   return next;
  }
  case 'col:insert': {
   if (!canEditArk(next, actor)) return doc;
   const sheet = next.sheets?.[op.sheetId || next.activeSheetId];
   if (!sheet) return doc;
   const atCol = Math.max(0, Math.trunc(Number(op.atCol) || 0));
   const count = Math.max(1, Math.min(20, Math.trunc(Number(op.count) || 1)));
   shiftSheetCells(sheet, count, 0, {minCol: atCol, minRow: 0});
   shiftSheetColumns(sheet, count, atCol);
   sheet.colCount = Math.min(52, sheet.colCount + count);
   return next;
  }
  case 'col:delete': {
   if (!canEditArk(next, actor)) return doc;
   const sheet = next.sheets?.[op.sheetId || next.activeSheetId];
   if (!sheet || sheet.colCount <= 1) return doc;
   const atCol = Math.max(0, Math.trunc(Number(op.atCol) || 0));
   const count = Math.max(1, Math.min(20, Math.trunc(Number(op.count) || 1)));
   shiftSheetCells(sheet, -count, 0, {minCol: atCol, minRow: 0});
   shiftSheetColumns(sheet, -count, atCol);
   sheet.colCount = Math.max(3, sheet.colCount - count);
   return next;
  }
  case 'col:update': {
   if (!canEditArk(next, actor)) return doc;
   const sheet = next.sheets?.[op.sheetId || next.activeSheetId];
   const col = Math.trunc(Number(op.col));
   if (!sheet || !Number.isInteger(col) || col < 0 || !op.patch) return doc;
   const cur = sheet.columns[String(col)] || {title: colIndexToLabel(col), type: 'text', width: 130};
   const updated = {...cur};
   if (op.patch.title !== undefined) updated.title = safeStr(op.patch.title).slice(0, 60);
   if (op.patch.type !== undefined && ARK_COLUMN_TYPES.includes(op.patch.type)) updated.type = op.patch.type;
   if (op.patch.width !== undefined) updated.width = Math.max(56, Math.min(480, Math.round(Number(op.patch.width) || 130)));
   if (op.patch.currency !== undefined) updated.currency = safeStr(op.patch.currency).toUpperCase().slice(0, 6) || 'SEK';
   if (op.patch.decimals !== undefined) {
    updated.decimals = op.patch.decimals === null ? null : Math.max(0, Math.min(6, Math.trunc(Number(op.patch.decimals) || 0)));
   }
   if (Array.isArray(op.patch.options)) updated.options = op.patch.options.map(safeStr).filter(Boolean).slice(0, 24);
   if (op.patch.align !== undefined) updated.align = ['left', 'center', 'right'].includes(op.patch.align) ? op.patch.align : undefined;
   if (op.patch.databar !== undefined) updated.databar = Boolean(op.patch.databar);
   sheet.columns[String(col)] = updated;
   return next;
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
