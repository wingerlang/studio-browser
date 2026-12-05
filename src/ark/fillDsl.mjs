// Hybrid Fill-DSL-kompilator för Concept | Ark (/fill och /sample). ZERO eval / new Function.
import {SV_MONTHS_SHORT_SV, SV_MONTHS_SV, SV_QUARTERS, SV_WEEKDAYS_SV, createPrng, generateSampleSchemaRows, pickSyntheticValue} from '../suite/datasets.mjs';
import {cellKey, colIndexToLabel, colLabelToIndex, shiftFormulaReferences} from './formula.mjs';

export const MAX_UI_FILL_CELLS = 2500;
export const MAX_API_FILL_CELLS = 5000;
export const MAX_UI_FILL_ROWS = 200;
export const MAX_UI_FILL_COLS = 26;

const HEADER_TITLES = {
 namn: ['Namn', 'text'],
 förnamn: ['Förnamn', 'text'],
 efternamn: ['Efternamn', 'text'],
 stad: ['Ort', 'text'],
 ort: ['Ort', 'text'],
 roll: ['Roll', 'text'],
 kund: ['Kund', 'text'],
 företag: ['Företag', 'text'],
 projekt: ['Projekt', 'text'],
 status: ['Status', 'status'],
 lorem: ['Anteckning', 'text'],
 epost: ['E-post', 'text'],
 'e-post': ['E-post', 'text'],
 telefon: ['Telefon', 'text'],
 bokstav: ['Bokstav', 'text'],
 månader: ['Månad', 'text'],
 manader: ['Månad', 'text'],
 veckodagar: ['Dag', 'text'],
 kvartal: ['Kvartal', 'text'],
 rad: ['Nr', 'number'],
 index: ['Nr', 'number']
};

function parseRangeBounds(rawArgs, defMin = 1, defMax = 100) {
 const m = String(rawArgs || '').match(/^(-?\d+(?:\.\d+)?)\s*(?:\.\.|,|;|-)\s*(-?\d+(?:\.\d+)?)$/);
 if (!m) return {min: defMin, max: defMax};
 return {min: Number(m[1]), max: Number(m[2])};
}

function translateFormulaExpr(exprRaw, {colIdx, excelRow, dataIdx, startCol}) {
 const expr = String(exprRaw || '').trim();
 if (!expr) return {ok: false, error: 'Tomt formeluttryck.'};
 if (/prev/i.test(expr) && dataIdx === 0) return {ok: true, value: '1'};
 const tokenRx = /\s*(@konst\.[A-Za-zÅÄÖåäö0-9_.-]+|\d+(?:\.\d+)?|[A-Za-z_][A-Za-z0-9_]*|[+\-*/^()])\s*/g;
 let cursor = 0;
 let out = '=';
 for (const m of expr.matchAll(tokenRx)) {
  if (m.index !== cursor) return {ok: false, error: `Otillåten syntax i uttryck: "${expr}"`};
  cursor = m.index + m[0].length;
  const tok = m[1];
  const low = tok.toLowerCase();
  if (/^\d+(?:\.\d+)?$/.test(tok) || tok.startsWith('@konst.') || /^[+\-*/^()]$/.test(tok)) {
   out += tok;
  } else if (low === 'prev') {
   out += `${colIndexToLabel(colIdx)}${excelRow - 1}`;
  } else if (low === 'rad' || low === 'row') {
   out += String(dataIdx + 1);
  } else if (/^[A-Za-z]{1,2}$/.test(tok)) {
   const c = colLabelToIndex(tok);
   if (c < 0 || c > 25) return {ok: false, error: `Ogiltig kolumnreferens "${tok}".`};
   out += `${colIndexToLabel(startCol + c)}${excelRow}`;
  } else {
   return {ok: false, error: `Okänd identifierare "${tok}" i uttryck.`};
  }
 }
 if (cursor !== expr.length) return {ok: false, error: `Otillåten syntax i uttryck: "${expr}"`};
 return {ok: true, value: out};
}

function compileColumnCellGenerator(specRaw, colIdx, startCol) {
 const spec = String(specRaw || '').trim();
 const low = spec.toLowerCase();
 if (!spec) return {error: 'Tom kolumnspecifikation.'};

 if (low.startsWith('ålder(') || low.startsWith('alder(') || low.startsWith('age(')) {
  const {min, max} = parseRangeBounds(spec.slice(spec.indexOf('(') + 1, -1), 20, 65);
  return {title: 'Ålder', type: 'number', cell: (_, prng) => String(prng.int(min, max))};
 }
 if (low.startsWith('slump(') || low.startsWith('rand(') || low.startsWith('random(')) {
  const {min, max} = parseRangeBounds(spec.slice(spec.indexOf('(') + 1, -1), 1, 100);
  return {title: 'Slump', type: 'number', cell: () => `=SLUMP(${min};${max})`};
 }
 if (low.startsWith('val(') || low.startsWith('pick(')) {
  const inner = spec
   .slice(spec.indexOf('(') + 1, -1)
   .split(/[;,|]/)
   .map(s => s.trim().replace(/^["']|["']$/g, ''))
   .filter(Boolean);
  if (!inner.length) return {error: 'val(...) kräver minst ett alternativ.'};
  return {title: 'Val', type: 'status', cell: () => `=VAL(${inner.map(v => `"${v}"`).join(';')})`};
 }
 if (low.startsWith('datum(') || low.startsWith('date(')) {
  const inner = spec.slice(spec.indexOf('(') + 1, -1).trim();
  const baseDate = /^\d{4}-\d{2}-\d{2}$/.test(inner) ? new Date(`${inner}T00:00:00Z`) : new Date('2026-01-01T00:00:00Z');
  return {title: 'Datum', type: 'date', cell: i => new Date(baseDate.getTime() + i * 86400000).toISOString().slice(0, 10)};
 }
 if (low.startsWith('serie(') || low.startsWith('seq(')) {
  const {min, max} = parseRangeBounds(spec.slice(spec.indexOf('(') + 1, -1), 1, 1);
  return {title: 'Serie', type: 'number', cell: i => String(min + i * max)};
 }
 const rangeDots = spec.match(/^(-?\d+)\.\.(-?\d+)$/);
 if (rangeDots) {
  const lo = Number(rangeDots[1]);
  const hi = Number(rangeDots[2]);
  return {title: 'Intervall', type: 'number', cell: (_, prng) => String(prng.int(lo, hi))};
 }

 const syn = pickSyntheticValue(low, createPrng(1));
 if (syn !== null) {
  const [title, type] = HEADER_TITLES[low] || [spec[0].toUpperCase() + spec.slice(1), 'text'];
  return {title, type, cell: (_, prng) => pickSyntheticValue(low, prng)};
 }
 if (low === 'bokstav' || low === 'alpha') {
  return {title: 'Bokstav', type: 'text', cell: i => colIndexToLabel(i)};
 }
 if (low === 'månader' || low === 'manader' || low === 'months') {
  return {title: 'Månad', type: 'text', cell: i => SV_MONTHS_SV[i % 12]};
 }
 if (low === 'kvartal' || low === 'quarters') {
  return {title: 'Kvartal', type: 'text', cell: i => SV_QUARTERS[i % 4]};
 }
 if (low === 'veckodagar' || low === 'weekdays') {
  return {title: 'Dag', type: 'text', cell: i => SV_WEEKDAYS_SV[i % 7]};
 }
 if (low === 'rad' || low === 'index') {
  return {title: 'Nr', type: 'number', cell: i => String(i + 1)};
 }

 // Uttrycksformel (t.ex. 2*B, 2*prev, 160 * @konst.timpris)
 const testCheck = translateFormulaExpr(spec, {colIdx, excelRow: 3, dataIdx: 1, startCol});
 if (!testCheck.ok) return {error: testCheck.error};
 return {
  title: spec.slice(0, 24),
  type: spec.includes('@konst.') ? 'currency' : 'number',
  cell: (i, _, excelRow) => translateFormulaExpr(spec, {colIdx, excelRow, dataIdx: i, startCol}).value
 };
}

function compileSampleCommand(argStr, {sheetId, startCol, startRow, seed, maxCells, maxRows, maxCols}) {
 const m = argStr.match(/^sample\s+(\S+)(?:\s+(\d+))?$/i);
 if (!m) return {ok: false, error: 'Ange t.ex. /sample konsulter [antal rader].'};
 const requestedRows = m[2] ? Math.trunc(Number(m[2])) : undefined;
 if (requestedRows !== undefined && (requestedRows < 1 || requestedRows > maxRows)) {
  return {ok: false, error: `Antal rader måste vara mellan 1 och ${maxRows}.`};
 }
 const dataset = generateSampleSchemaRows(m[1], {rows: requestedRows, seed, startRow});
 if (!dataset) {
  return {ok: false, error: `Okänt sample-schema "${m[1]}". Välj konsulter, försäljning, projekt, hr, ekonomi_q1_q4 eller event_deltagare.`};
 }
 const cols = dataset.columns.length;
 const rows = dataset.rows.length;
 if (cols > maxCols || rows * cols > maxCells) {
  return {ok: false, error: `Maxgräns överskriden (${rows * cols} > ${maxCells} celler).`};
 }
 const ops = [];
 dataset.columns.forEach((colMeta, c) => {
  ops.push({type: 'col:update', sheetId, col: startCol + c, patch: colMeta});
 });
 const changes = [];
 for (let r = 0; r < rows; r++) {
  for (let c = 0; c < cols; c++) {
   let raw = String(dataset.rows[r][c] ?? '');
   if (startCol > 0 && raw.startsWith('=')) raw = shiftFormulaReferences(raw, startCol, 0);
   changes.push({key: cellKey(startCol + c, startRow + r), raw, bold: r === 0});
  }
 }
 ops.push({type: 'cell:batch', sheetId, changes});
 const range = `${cellKey(startCol, startRow)}:${cellKey(startCol + cols - 1, startRow + rows - 1)}`;
 ops.push({type: 'table:create', sheetId, name: dataset.label, range, bandedRows: true, showTotalsRow: false});
 return {
  ok: true,
  ops,
  cellCount: changes.length,
  summary: `${dataset.label} (${rows - 1} rader)`,
  bounds: {c1: startCol, c2: startCol + cols - 1, r1: startRow, r2: startRow + rows - 1}
 };
}

/** Kompilera Hybrid Fill-DSL (/fill eller /sample) till säkra, atomiska Ark-operationer. */
export function compileFillDsl(
 input,
 {
  doc = null,
  sheetId = null,
  startCol = 0,
  startRow = 0,
  seed = null,
  maxCells = MAX_UI_FILL_CELLS,
  maxRows = MAX_UI_FILL_ROWS,
  maxCols = MAX_UI_FILL_COLS
 } = {}
) {
 const trimmed = String(input || '')
  .trim()
  .replace(/^\/(?:fill|sample)\s*/i, match => (/^\/sample/i.test(match) ? 'sample ' : ''));
 if (!trimmed) {
  return {ok: false, error: 'Skriv mönster, t.ex. "20 namn | ålder(24..62) | 2*B" eller "10x12 månader x slump(100..500)".'};
 }
 const sid = sheetId || doc?.activeSheetId || doc?.sheetOrder?.[0] || 'sheet_1';
 const prng = createPrng(seed || doc?.randomSeed || doc?.id || 'fill_seed');

 if (/^sample\b/i.test(trimmed)) {
  return compileSampleCommand(trimmed, {sheetId: sid, startCol, startRow, seed: seed || doc?.randomSeed || 'consid_sample_v1', maxCells, maxRows, maxCols});
 }

 // 1. Matris: RxC [spec]
 const mxMatch = trimmed.match(/^(\d+)\s*[x×]\s*(\d+)(?:\s+(.+))?$/i);
 if (mxMatch && !trimmed.includes('|')) {
  const rows = Math.trunc(Number(mxMatch[1]));
  const cols = Math.trunc(Number(mxMatch[2]));
  if (rows < 1 || cols < 1 || rows > maxRows || cols > maxCols || rows * cols > maxCells) {
   return {ok: false, error: `Matris ${rows}×${cols} överskrider gränsen (max ${maxRows}×${maxCols} och ${maxCells} celler).`};
  }
  const bodySpec = String(mxMatch[3] || 'slump(1..100)').trim();
  const splitX = bodySpec.split(/\s+[x×]\s+/i);
  const colHdrMode = splitX.length > 1 ? splitX[0].trim().toLowerCase() : '';
  const cellExpr = splitX.length > 1 ? splitX.slice(1).join(' x ').trim() : bodySpec;
  const gen = compileColumnCellGenerator(cellExpr, startCol, startCol);
  if (gen.error) return {ok: false, error: gen.error};

  const hasHdrRow = colHdrMode === 'månader' || colHdrMode === 'manader' || colHdrMode === 'months' || colHdrMode === 'kvartal';
  const ops = [];
  const changes = [];
  if (hasHdrRow) {
   for (let c = 0; c < cols; c++) {
    const hdr = colHdrMode === 'kvartal' ? SV_QUARTERS[c % 4] : SV_MONTHS_SHORT_SV[c % 12];
    ops.push({type: 'col:update', sheetId: sid, col: startCol + c, patch: {title: hdr, type: gen.type}});
    changes.push({key: cellKey(startCol + c, startRow), raw: hdr, bold: true});
   }
  }
  const dataOffset = hasHdrRow ? 1 : 0;
  for (let r = 0; r < rows; r++) {
   const targetRow = startRow + dataOffset + r;
   for (let c = 0; c < cols; c++) {
    const raw = gen.cell(r * cols + c, prng, targetRow + 1);
    changes.push({key: cellKey(startCol + c, targetRow), raw});
   }
  }
  ops.push({type: 'cell:batch', sheetId: sid, changes});
  return {
   ok: true,
   ops,
   cellCount: changes.length,
   summary: `Matris ${rows}×${cols} (${changes.length} celler)`,
   bounds: {c1: startCol, c2: startCol + cols - 1, r1: startRow, r2: startRow + dataOffset + rows - 1}
  };
 }

 // 2. Piped tabell: N col1 | col2 | ...
 const pipeMatch = trimmed.match(/^(\d+)\s+(.+)$/);
 if (!pipeMatch) {
  return {ok: false, error: 'Ogiltig Fill-syntax. Ange antal rader eller RxC (t.ex. "25 namn | stad | 2*B").'};
 }
 const rowCount = Math.trunc(Number(pipeMatch[1]));
 const colSpecs = pipeMatch[2]
  .split('|')
  .map(s => s.trim())
  .filter(Boolean);
 const colCount = colSpecs.length;
 if (rowCount < 1 || colCount < 1 || rowCount > maxRows || colCount > maxCols || (rowCount + 1) * colCount > maxCells) {
  return {ok: false, error: `Fill överskrider tillåten storlek (max ${maxRows} rader, ${maxCols} kolumner, ${maxCells} celler).`};
 }
 const compiledCols = [];
 for (let c = 0; c < colCount; c++) {
  const gen = compileColumnCellGenerator(colSpecs[c], startCol + c, startCol);
  if (gen.error) return {ok: false, error: gen.error};
  compiledCols.push(gen);
 }

 /** @type {Array<Record<string, unknown>>} */
 const ops = compiledCols.map((g, c) => ({type: 'col:update', sheetId: sid, col: startCol + c, patch: {title: g.title, type: g.type}}));
 const changes = [];
 compiledCols.forEach((g, c) => changes.push({key: cellKey(startCol + c, startRow), raw: g.title, bold: true}));
 for (let r = 0; r < rowCount; r++) {
  const targetRow = startRow + 1 + r;
  for (let c = 0; c < colCount; c++) {
   changes.push({key: cellKey(startCol + c, targetRow), raw: compiledCols[c].cell(r, prng, targetRow + 1)});
  }
 }
 ops.push({type: 'cell:batch', sheetId: sid, changes});
 return {
  ok: true,
  ops,
  cellCount: changes.length,
  summary: `Fyllde ${rowCount}×${colCount} (${changes.length} celler)`,
  bounds: {c1: startCol, c2: startCol + colCount - 1, r1: startRow, r2: startRow + rowCount}
 };
}
