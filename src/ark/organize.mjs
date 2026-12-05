// Semantisk strukturering för markerade celler i Concept | Ark.
// Speglar Boards "Strukturera": tar hänsyn till rader, kolumner, par, enheter & svensk textklustring,
// skriver om formelreferenser atomiskt och rör aldrig redacted-celler (Zero-Leak).

import {clusterNotes} from '../whiteboard/cluster.mjs';
import {cellKey, colIndexToLabel, colLabelToIndex, parseCellKey, parseNumericInput} from './formula.mjs';
import {extractUnitFromRaw, formatUnitLabel} from './units.mjs';

export const ORGANIZE_MODES = Object.freeze(['compact-table', 'pairs', 'group', 'transpose']);
export const ORGANIZE_MODE_LABELS = Object.freeze({
 'compact-table': 'Kompakt tabell',
 pairs: 'Nyckel/Värde-par',
 group: 'Semantiska grupper',
 transpose: 'Transponerad'
});

const SUMMARY_FN_RE = /^=\s*(?:SUMMA|SUM|MEDEL|AVERAGE|ANTAL|COUNT|TOTAL)\s*\(/i;
const TOKEN_RE = /\[\[(?:ref|link|img|timer|status|poll|countdown|pick|progress|qr):/i;
const VALUE_KINDS = new Set(['currency', 'percent', 'unit', 'number', 'date', 'formula', 'summary']);

const safeStr = v => (v === null || v === undefined ? '' : String(v));

export function nextOrganizeCycleMode(currentMode) {
 const idx = ORGANIZE_MODES.indexOf(currentMode);
 return idx >= 0 ? ORGANIZE_MODES[(idx + 1) % ORGANIZE_MODES.length] : 'compact-table';
}

export function parseKeyValueCell(raw) {
 const s = safeStr(raw).trim();
 if (!s || s.startsWith('=') || /^https?:\/\//i.test(s) || /^\d{1,2}:\d{2}(?::\d{2})?$/.test(s) || TOKEN_RE.test(s)) return null;
 const m = s.match(/^([^:=]{1,42}?)\s*[:=]\s*(.+)$/);
 if (!m) return null;
 const label = m[1].trim();
 const value = m[2].trim();
 if (!label || !value || /^\d+(?:[.,]\d+)?$/.test(label)) return null;
 return {label, value};
}

export function classifyCellSemanticType(raw, evalRec = null, colMeta = {}, headerText = '') {
 const s = safeStr(raw).trim();
 if (!s) return 'empty';
 if (SUMMARY_FN_RE.test(s)) return 'summary';
 if (s.startsWith('=')) return 'formula';
 if (parseKeyValueCell(s)) return 'kv-pair';
 if (/^(true|false|sant|falskt|ja|nej)$/i.test(s) || colMeta?.type === 'checkbox') return 'checkbox';
 if (/^\d{4}-\d{2}-\d{2}$/.test(s) || colMeta?.type === 'date') return 'date';
 if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)) return 'email';
 const num = parseNumericInput(s);
 if (num) {
  if (num.kind === 'currency' || colMeta?.type === 'currency') return 'currency';
  if (num.kind === 'percent' || colMeta?.type === 'percent') return 'percent';
  if (num.kind === 'unit') return 'unit';
  const u = extractUnitFromRaw(s, colMeta, headerText);
  if (formatUnitLabel(u)) return 'unit';
  return 'number';
 }
 if (typeof evalRec?.numeric === 'number') return 'number';
 return 'text';
}

/**
 * Skriver om cellreferenser i en formel enligt oldKey -> newKey och bevarar $-lås samt strängar.
 */
export function rewriteFormulaCellMap(formula, keyMap) {
 const src = safeStr(formula);
 if (!src.startsWith('=') || !(keyMap instanceof Map) || !keyMap.size) return src;
 let out = '=';
 const body = src.slice(1);
 let i = 0;
 while (i < body.length) {
  if (body[i] === '"') {
   let j = i + 1;
   while (j < body.length && (body[j] !== '"' || body[j - 1] === '\\')) j++;
   out += body.slice(i, Math.min(body.length, j + 1));
   i = j + 1;
   continue;
  }
  if (body[i] === "'" && body.slice(i).match(/^'(?:[^']|'')*'!(?:\$?[A-Z]{1,2}\$?\d{1,3}(?::\$?[A-Z]{1,2}\$?\d{1,3})?)/i)) {
   const m = body.slice(i).match(/^'(?:[^']|'')*'!(?:\$?[A-Z]{1,2}\$?\d{1,3}(?::\$?[A-Z]{1,2}\$?\d{1,3})?)/i);
   out += m[0];
   i += m[0].length;
   continue;
  }
  const sheetRef = body.slice(i).match(/^[A-Za-zÅÄÖåäö0-9_]+!(?:\$?[A-Z]{1,2}\$?\d{1,3}(?::\$?[A-Z]{1,2}\$?\d{1,3})?)/i);
  if (sheetRef) {
   out += sheetRef[0];
   i += sheetRef[0].length;
   continue;
  }
  const cellRef = body.slice(i).match(/^(\$?)([A-Z]{1,2})(\$?)(\d{1,3})(?![A-Za-z0-9_])/);
  if (cellRef && (i === 0 || !/[A-Za-zÅÄÖåäö0-9_!]/.test(body[i - 1]))) {
   const [, colLock, colLbl, rowLock, rowStr] = cellRef;
   const col = colLabelToIndex(colLbl);
   const row = Number(rowStr) - 1;
   if (col >= 0 && row >= 0) {
    const mapped = keyMap.get(cellKey(col, row));
    const parsed = mapped ? parseCellKey(mapped) : null;
    if (parsed) {
     out += `${colLock}${colIndexToLabel(parsed.col)}${rowLock}${parsed.row + 1}`;
     i += cellRef[0].length;
     continue;
    }
   }
  }
  out += body[i++];
 }
 return out;
}

function pickStyle(cell) {
 if (!cell || typeof cell !== 'object') return {};
 const s = {};
 for (const k of ['bold', 'italic', 'underline', 'strike', 'kpi']) if (cell[k]) s[k] = true;
 if (cell.bg) s.bg = safeStr(cell.bg);
 if (cell.liveRef && typeof cell.liveRef === 'object') s.liveRef = {...cell.liveRef};
 return s;
}

function collectBoundsItems(sheet, bounds, evalCells = {}) {
 const items = [];
 const redactedKeys = new Set();
 const rowSet = new Set();
 const colSet = new Set();
 for (let r = bounds.r1; r <= bounds.r2; r++) {
  for (let c = bounds.c1; c <= bounds.c2; c++) {
   const k = cellKey(c, r);
   const cell = sheet?.cells?.[k];
   if (!cell) continue;
   if (cell.redacted) {
    redactedKeys.add(k);
    continue;
   }
   const raw = safeStr(cell.raw);
   if (raw.trim() === '') continue;
   const hdr = safeStr(sheet.columns?.[String(c)]?.title || sheet.cells?.[cellKey(c, 0)]?.raw).trim();
   const colMeta = sheet.columns?.[String(c)] || {};
   const kind = classifyCellSemanticType(raw, evalCells[k], colMeta, hdr);
   items.push({col: c, row: r, key: k, raw, kind, style: pickStyle(cell), unit: formatUnitLabel(extractUnitFromRaw(raw, colMeta, hdr))});
   rowSet.add(r);
   colSet.add(c);
  }
 }
 return {items, redactedKeys, activeRows: [...rowSet].sort((a, b) => a - b), activeCols: [...colSet].sort((a, b) => a - b)};
}

export function detectOrganizeIntent(sheet, bounds, evalCells = {}) {
 const {items, activeRows, activeCols} = collectBoundsItems(sheet, bounds, evalCells);
 if (!items.length) return 'compact-table';
 const kvCount = items.filter(i => i.kind === 'kv-pair').length;
 if (kvCount >= 2 || (kvCount >= 1 && items.length <= 2)) return 'pairs';

 // Kolla 2-kolumns / intilliggande Nyckel + Värde-mönster
 const byRow = new Map();
 for (const it of items) {
  if (!byRow.has(it.row)) byRow.set(it.row, []);
  byRow.get(it.row).push(it);
 }
 let pairRows = 0;
 let maxPerRow = 0;
 for (const row of byRow.values()) {
  maxPerRow = Math.max(maxPerRow, row.length);
  if (row.length === 2 && row[0].kind === 'text' && VALUE_KINDS.has(row[1].kind)) pairRows++;
 }
 if (activeCols.length === 2 && pairRows >= 2 && pairRows >= byRow.size * 0.6) return 'pairs';
 if (activeRows.length === 1 && items.length >= 4 && items.length % 2 === 0) {
  const alt = items.every((it, idx) => (idx % 2 === 0 ? it.kind === 'text' : VALUE_KINDS.has(it.kind)));
  if (alt) return 'pairs';
 }

 // Kompakt matris utan tomma rader/kolumner? Kolla om kategorier, enheter eller textkluster passar för gruppering
 const minR = activeRows[0];
 const maxR = activeRows[activeRows.length - 1];
 const minC = activeCols[0];
 const maxC = activeCols[activeCols.length - 1];
 const isDense = activeRows.length === maxR - minR + 1 && activeCols.length === maxC - minC + 1;
 if (isDense && activeRows.length >= 4 && maxPerRow >= 1) {
  const units = new Set(items.map(i => i.unit).filter(Boolean));
  if (units.size >= 2) return 'group';
  for (const colIdx of activeCols) {
   const vals = items.filter(i => i.col === colIdx && i.kind === 'text' && i.row > minR).map(i => i.raw.trim());
   const freq = new Map();
   for (const v of vals) freq.set(v, (freq.get(v) || 0) + 1);
   if (freq.size >= 2 && freq.size <= 6 && [...freq.values()].some(cnt => cnt >= 2)) return 'group';
  }
  const rowTexts = activeRows.map((r, idx) => ({
   id: String(idx),
   text: (byRow.get(r) || [])
    .filter(i => i.kind === 'text')
    .map(i => i.raw)
    .join(' ')
  }));
  const realClusters = clusterNotes(
   rowTexts.filter(r => r.text),
   {threshold: 0.1}
  ).filter(c => c.label !== 'Övrigt');
  if (realClusters.length >= 2) return 'group';
 }
 return 'compact-table';
}

function buildRowList(items) {
 const map = new Map();
 for (const it of items) {
  if (!map.has(it.row)) map.set(it.row, []);
  map.get(it.row).push(it);
 }
 return [...map.entries()].sort((a, b) => a[0] - b[0]).map(([, cells]) => cells.sort((a, b) => a.col - b.col));
}

function isSummaryRow(rowCells) {
 if (!rowCells.length) return false;
 if (rowCells.some(c => c.kind === 'summary')) return true;
 const first = rowCells[0].raw.trim().toLowerCase();
 return /^(summa|totalt?|total)\b/.test(first) && rowCells.some(c => c.kind === 'formula');
}

function splitHeaderAndSummary(rows) {
 const headerRow = rows.length >= 2 && rows[0].every(c => c.kind === 'text') && rows.slice(1).some(r => r.some(c => VALUE_KINDS.has(c.kind))) ? rows[0] : null;
 const rest = headerRow ? rows.slice(1) : rows;
 const dataRows = [];
 const summaryRows = [];
 for (const r of rest) {
  if (isSummaryRow(r)) summaryRows.push(r);
  else dataRows.push(r);
 }
 return {headerRow, dataRows, summaryRows};
}

const slotBucket = kind => (VALUE_KINDS.has(kind) ? 'num' : kind === 'date' ? 'date' : 'text');

function layoutCompactTable(items, activeCols) {
 const rows = buildRowList(items);
 const {headerRow, dataRows, summaryRows} = splitHeaderAndSummary(rows);
 const colIndexMap = new Map(activeCols.map((c, idx) => [c, idx]));
 const aligned = [];

 if (headerRow) {
  aligned.push(headerRow.map(c => ({...c, relCol: colIndexMap.get(c.col) ?? 0})));
 }
 const jagged = dataRows.some(r => r.some(c => c.col !== activeCols[0] && r.length < activeCols.length));
 let slotProfile = null;
 if (jagged && dataRows.length) {
  const widest = dataRows.reduce((best, r) => (r.length > best.length ? r : best), dataRows[0]);
  slotProfile = widest.map(c => slotBucket(c.kind));
 }

 const placeOrderedRow = r => {
  if (!slotProfile || r.length > slotProfile.length) {
   return r.map((c, idx) => ({...c, relCol: activeCols.length <= slotProfile?.length ? (colIndexMap.get(c.col) ?? idx) : idx}));
  }
  const used = new Set();
  return r.map(c => {
   const want = slotBucket(c.kind);
   let pick = slotProfile.findIndex((b, idx) => !used.has(idx) && b === want);
   if (pick < 0) pick = slotProfile.findIndex((_, idx) => !used.has(idx));
   if (pick < 0) pick = used.size;
   used.add(pick);
   return {...c, relCol: pick};
  });
 };

 for (const r of dataRows) aligned.push(jagged ? placeOrderedRow(r) : r.map(c => ({...c, relCol: colIndexMap.get(c.col) ?? 0})));
 for (const r of summaryRows) aligned.push(jagged ? placeOrderedRow(r) : r.map(c => ({...c, relCol: colIndexMap.get(c.col) ?? 0})));
 return aligned.map(row => row.map(c => ({col: c.relCol, raw: c.raw, style: c.style, srcKeys: [c.key]})));
}

function layoutPairs(items) {
 const out = [];
 const rows = buildRowList(items);
 const usedKeys = new Set();

 for (const row of rows) {
  const rowItems = row.filter(c => !usedKeys.has(c.key));
  for (let i = 0; i < rowItems.length; i++) {
   const cur = rowItems[i];
   const kv = parseKeyValueCell(cur.raw);
   if (kv) {
    usedKeys.add(cur.key);
    out.push([
     {col: 0, raw: kv.label, style: cur.style.bold ? {bold: true} : {}, srcKeys: []},
     {col: 1, raw: kv.value, style: cur.style, srcKeys: [cur.key]}
    ]);
    continue;
   }
   const next = rowItems[i + 1];
   if (next && cur.kind === 'text' && VALUE_KINDS.has(next.kind)) {
    usedKeys.add(cur.key);
    usedKeys.add(next.key);
    out.push([
     {col: 0, raw: cur.raw, style: cur.style, srcKeys: [cur.key]},
     {col: 1, raw: next.raw, style: next.style, srcKeys: [next.key]}
    ]);
    i++;
   }
  }
 }

 // Vertikala par (label ovanpå värde i samma kolumn) för återstående celler
 const rem = items.filter(c => !usedKeys.has(c.key));
 const byCol = new Map();
 for (const it of rem) {
  if (!byCol.has(it.col)) byCol.set(it.col, []);
  byCol.get(it.col).push(it);
 }
 for (const colItems of byCol.values()) {
  colItems.sort((a, b) => a.row - b.row);
  for (let i = 0; i + 1 < colItems.length; i++) {
   if (colItems[i].kind === 'text' && VALUE_KINDS.has(colItems[i + 1].kind)) {
    usedKeys.add(colItems[i].key);
    usedKeys.add(colItems[i + 1].key);
    out.push([
     {col: 0, raw: colItems[i].raw, style: colItems[i].style, srcKeys: [colItems[i].key]},
     {col: 1, raw: colItems[i + 1].raw, style: colItems[i + 1].style, srcKeys: [colItems[i + 1].key]}
    ]);
    i++;
   }
  }
 }

 for (const it of items) {
  if (usedKeys.has(it.key)) continue;
  out.push([{col: 0, raw: it.raw, style: it.style, srcKeys: [it.key]}]);
 }
 return out;
}

function layoutGrouped(items, activeCols) {
 const rows = buildRowList(items);
 const {headerRow, dataRows, summaryRows} = splitHeaderAndSummary(rows);
 const colMap = new Map(activeCols.map((c, idx) => [c, idx]));

 // 1) Prova kategorisk textkolumn som återkommer
 let groups = null;
 for (let cIdx = 0; cIdx < activeCols.length; cIdx++) {
  const c = activeCols[cIdx];
  const buckets = new Map();
  let multi = 0;
  for (const r of dataRows) {
   const cell = r.find(x => x.col === c);
   const cat = cell && cell.kind === 'text' ? cell.raw.trim() : 'Övrigt';
   if (!buckets.has(cat)) buckets.set(cat, []);
   buckets.get(cat).push(r);
  }
  for (const b of buckets.values()) if (b.length >= 2) multi++;
  if (buckets.size >= 2 && buckets.size <= 6 && multi >= 1) {
   groups = [...buckets.entries()].map(([label, rList]) => ({label, rows: rList}));
   break;
  }
 }

 // 2) Prova gemensam enhet per rad (t.ex. kr vs h)
 if (!groups) {
  const unitBuckets = new Map();
  for (const r of dataRows) {
   const u = r.map(x => x.unit).find(Boolean) || 'Övrigt';
   if (!unitBuckets.has(u)) unitBuckets.set(u, []);
   unitBuckets.get(u).push(r);
  }
  if (unitBuckets.size >= 2) {
   groups = [...unitBuckets.entries()].map(([u, rList]) => ({label: u === 'Övrigt' ? 'Övrigt' : `Enhet: ${u}`, rows: rList}));
  }
 }

 // 3) Semantisk textklustring via Board clusterNotes
 if (!groups) {
  const notes = dataRows.map((r, idx) => ({
   id: String(idx),
   text:
    r
     .filter(x => x.kind === 'text')
     .map(x => x.raw)
     .join(' ') || r.map(x => x.raw).join(' ')
  }));
  const cls = clusterNotes(notes, {threshold: 0.08});
  groups = cls.map(c => ({label: c.label, rows: c.noteIds.map(id => dataRows[Number(id)]).filter(Boolean)}));
 }

 const out = [];
 if (headerRow) out.push(headerRow.map(c => ({col: colMap.get(c.col) ?? 0, raw: c.raw, style: c.style, srcKeys: [c.key]})));
 for (const g of groups) {
  out.push([{col: 0, raw: `▸ ${g.label}`, style: {bold: true}, srcKeys: []}]);
  for (const r of g.rows) {
   out.push(r.map(c => ({col: colMap.get(c.col) ?? 0, raw: c.raw, style: c.style, srcKeys: [c.key]})));
  }
 }
 for (const r of summaryRows) out.push(r.map(c => ({col: colMap.get(c.col) ?? 0, raw: c.raw, style: c.style, srcKeys: [c.key]})));
 return out;
}

function layoutTranspose(items, activeRows, activeCols) {
 const rowMap = new Map(activeRows.map((r, idx) => [r, idx]));
 const colMap = new Map(activeCols.map((c, idx) => [c, idx]));
 const outRows = Array.from({length: activeCols.length}, () => []);
 for (const it of items) {
  const dr = rowMap.get(it.row) ?? 0;
  const dc = colMap.get(it.col) ?? 0;
  outRows[dc].push({col: dr, raw: it.raw, style: it.style, srcKeys: [it.key]});
 }
 return outRows;
}

/**
 * Planerar semantisk strukturering av ett urval som en atomisk reducer-batch + uppdaterade formler.
 */
export function planSemanticOrganize(doc, sheetId, bounds, {mode = 'auto', evalCells = null} = {}) {
 const sheet = doc?.sheets?.[sheetId];
 if (!sheet || !bounds) return {ok: false, reason: 'Inget aktivt blad att strukturera.'};
 const resolvedEval = evalCells || {};
 const {items, redactedKeys, activeRows, activeCols} = collectBoundsItems(sheet, bounds, resolvedEval);
 const hasPairCell = items.some(i => i.kind === 'kv-pair');
 if (items.length < 2 && !hasPairCell) {
  return {ok: false, reason: 'Markera minst två celler med innehåll för att strukturera.'};
 }

 const effectiveMode = ORGANIZE_MODES.includes(mode) ? mode : detectOrganizeIntent(sheet, bounds, resolvedEval);
 let outRows;
 if (effectiveMode === 'pairs') outRows = layoutPairs(items);
 else if (effectiveMode === 'group') outRows = layoutGrouped(items, activeCols);
 else if (effectiveMode === 'transpose') outRows = layoutTranspose(items, activeRows, activeCols);
 else outRows = layoutCompactTable(items, activeCols);

 // Placera rader från (bounds.c1, bounds.r1) och hoppa säkert förbi ev. redacted-positioner
 const placed = [];
 const keyMap = new Map();
 const writtenKeys = new Set();
 let dstRow = bounds.r1;
 let maxColUsed = bounds.c1;

 for (const rowEntries of outRows) {
  while (dstRow < 500 && rowEntries.some(e => redactedKeys.has(cellKey(bounds.c1 + e.col, dstRow)))) {
   dstRow++;
  }
  if (dstRow >= 500) break;
  for (const e of rowEntries) {
   const dstCol = Math.min(51, bounds.c1 + e.col);
   const dk = cellKey(dstCol, dstRow);
   if (redactedKeys.has(dk)) continue;
   placed.push({key: dk, raw: e.raw, style: e.style});
   writtenKeys.add(dk);
   maxColUsed = Math.max(maxColUsed, dstCol);
   for (const sk of e.srcKeys || []) keyMap.set(sk, dk);
  }
  dstRow++;
 }

 if (!placed.length) return {ok: false, reason: 'Inga celler kunde struktureras.'};

 const changes = [];
 const clearSet = new Set();
 for (const it of items) {
  if (!writtenKeys.has(it.key) && !redactedKeys.has(it.key)) {
   clearSet.add(it.key);
   changes.push({key: it.key, clear: true, skipHistory: true});
  }
 }

 let rewrittenFormulaCount = 0;
 for (const p of placed) {
  const nextRaw = p.raw.startsWith('=') ? rewriteFormulaCellMap(p.raw, keyMap) : p.raw;
  if (nextRaw !== p.raw) rewrittenFormulaCount++;
  changes.push({...(p.style || {}), key: p.key, raw: nextRaw});
 }

 // Uppdatera även formler utanför urvalet på samma blad som refererar till flyttade celler
 for (const [rawKey, cell] of Object.entries(sheet.cells || {})) {
  if (!cell || cell.redacted || !safeStr(cell.raw).startsWith('=')) continue;
  const parsed = parseCellKey(rawKey);
  if (!parsed || writtenKeys.has(parsed.key) || clearSet.has(parsed.key)) continue;
  if (items.some(it => it.key === parsed.key)) continue;
  const rewritten = rewriteFormulaCellMap(cell.raw, keyMap);
  if (rewritten !== cell.raw) {
   rewrittenFormulaCount++;
   changes.push({key: parsed.key, raw: rewritten});
  }
 }

 const targetBounds = {c1: bounds.c1, r1: bounds.r1, c2: maxColUsed, r2: Math.max(bounds.r1, dstRow - 1)};
 return {
  ok: true,
  mode: effectiveMode,
  label: ORGANIZE_MODE_LABELS[effectiveMode] || effectiveMode,
  nextMode: nextOrganizeCycleMode(effectiveMode),
  ops: [{type: 'cell:batch', sheetId, changes}],
  targetBounds,
  movedCount: placed.length,
  movedKeys: [...writtenKeys],
  rewrittenFormulaCount,
  suggestTable: effectiveMode === 'compact-table' || effectiveMode === 'pairs'
 };
}
