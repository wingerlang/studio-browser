// Cellnycklar, kolumnetiketter, felkoder och intervallparsning för Concept | Ark.

export const ARK_ERRORS = Object.freeze(['#DIV/0!', '#CYCLE!', '#NAME?', '#VALUE!', '#REF!', '#N/A', '#AUTH!', '#ÅTKOMST!', '#ERR!']);

export class ArkFormulaError extends Error {
 constructor(code) {
  super(code);
  this.code = ARK_ERRORS.includes(code) ? code : '#ERR!';
 }
}

export function isArkError(val) {
 return typeof val === 'string' && ARK_ERRORS.includes(val);
}

/** Konvertera 0-baserat kolumnindex (0 -> 'A', 25 -> 'Z', 26 -> 'AA'). */
export function colIndexToLabel(idx) {
 let n = Math.floor(Number(idx));
 if (!Number.isFinite(n) || n < 0) return 'A';
 let out = '';
 while (n >= 0) {
  out = String.fromCharCode(65 + (n % 26)) + out;
  n = Math.floor(n / 26) - 1;
 }
 return out;
}

/** Konvertera kolumnbokstäver till 0-baserat index ('A' -> 0, 'AA' -> 26). */
export function colLabelToIndex(label) {
 const clean = String(label ?? '')
  .trim()
  .toUpperCase();
 if (!/^[A-Z]{1,4}$/.test(clean)) return -1;
 let idx = 0;
 for (let i = 0; i < clean.length; i++) {
  idx = idx * 26 + (clean.charCodeAt(i) - 64);
 }
 return idx - 1;
}

/** Skapa kanonisk cellnyckel ('A1') från 0-baserad kolumn och rad. */
export function cellKey(col, row) {
 return `${colIndexToLabel(col)}${Math.max(0, Math.floor(Number(row) || 0)) + 1}`;
}

/** Tolka cellnyckel ('A1', '$B$12', 'AA$3') till {col, row, absCol, absRow, key}. */
export function parseCellKey(ref) {
 const m = String(ref ?? '')
  .trim()
  .match(/^(\$?)([A-Za-z]{1,4})(\$?)([1-9][0-9]{0,5})$/);
 if (!m) return null;
 const col = colLabelToIndex(m[2]);
 const row = Number(m[4]) - 1;
 if (col < 0 || row < 0) return null;
 return {
  col,
  row,
  absCol: m[1] === '$',
  absRow: m[3] === '$',
  key: `${colIndexToLabel(col)}${row + 1}`
 };
}

/** Tolkar en ren kolumnreferens ('D', '$D', '$AA') till {col, absCol, label}. */
export function parseColumnOnlyRef(ref) {
 const m = String(ref ?? '')
  .trim()
  .match(/^(\$?)([A-Za-z]{1,2})$/);
 if (!m) return null;
 const col = colLabelToIndex(m[2]);
 if (col < 0 || col > 701) return null;
 return {
  col,
  absCol: m[1] === '$',
  label: colIndexToLabel(col)
 };
}

/** Avcitera ett eventuellt enkelciterat bladnamn ('Q4 Budget' -> Q4 Budget). */
export function unquoteSheetName(raw) {
 const s = String(raw ?? '').trim();
 if (s.startsWith("'") && s.endsWith("'") && s.length >= 2) {
  return s.slice(1, -1).replace(/''/g, "'");
 }
 return s;
}

/** Tolkar ett helkolumnsintervall med valfritt bladnamn ('D', '$D', 'D:D', 'B:F', 'Blad2!D:E'). */
export function parseColumnRangeRef(ref, defaultSheetName = null) {
 const raw = String(ref ?? '').trim();
 if (!raw) return null;
 let sheetName = defaultSheetName;
 let addr = raw;
 const bang = raw.lastIndexOf('!');
 if (bang > 0) {
  sheetName = unquoteSheetName(raw.slice(0, bang));
  addr = raw.slice(bang + 1).trim();
 }
 const parts = addr.split(':');
 if (parts.length === 1) {
  const c = parseColumnOnlyRef(parts[0]);
  if (!c) return null;
  return {sheetName, col1: c.col, col2: c.col, absCol1: c.absCol, absCol2: c.absCol};
 }
 if (parts.length === 2) {
  const c1 = parseColumnOnlyRef(parts[0]);
  const c2 = parseColumnOnlyRef(parts[1]);
  if (!c1 || !c2) return null;
  return {
   sheetName,
   col1: Math.min(c1.col, c2.col),
   col2: Math.max(c1.col, c2.col),
   absCol1: c1.absCol,
   absCol2: c2.absCol
  };
 }
 return null;
}

/** Tolka områdes- eller cellreferens med valfritt bladnamn ('Blad2!A1:C5', "'Q4 Budget'!B2"). */
export function parseRangeRef(ref, defaultSheetName = null) {
 const raw = String(ref ?? '').trim();
 if (!raw) return null;
 let sheetName = defaultSheetName;
 let addr = raw;
 const bang = raw.lastIndexOf('!');
 if (bang > 0) {
  sheetName = unquoteSheetName(raw.slice(0, bang));
  addr = raw.slice(bang + 1).trim();
 }
 const parts = addr.split(':');
 if (parts.length === 1) {
  const c = parseCellKey(parts[0]);
  if (!c) return null;
  return {sheetName, start: c, end: c};
 }
 if (parts.length === 2) {
  const a = parseCellKey(parts[0]);
  const b = parseCellKey(parts[1]);
  if (!a || !b) return null;
  const minCol = Math.min(a.col, b.col);
  const maxCol = Math.max(a.col, b.col);
  const minRow = Math.min(a.row, b.row);
  const maxRow = Math.max(a.row, b.row);
  return {
   sheetName,
   start: {col: minCol, row: minRow, absCol: a.absCol, absRow: a.absRow, key: cellKey(minCol, minRow)},
   end: {col: maxCol, row: maxRow, absCol: b.absCol, absRow: b.absRow, key: cellKey(maxCol, maxRow)}
  };
 }
 return null;
}

/** Expandera rektangulärt intervall till lista av {col, row, key}. */
export function expandRange(start, end, maxCells = 5000) {
 if (!start || !end) return [];
 const c1 = Math.min(start.col, end.col);
 const c2 = Math.max(start.col, end.col);
 const r1 = Math.min(start.row, end.row);
 const r2 = Math.max(start.row, end.row);
 const out = [];
 for (let r = r1; r <= r2; r++) {
  for (let c = c1; c <= c2; c++) {
   out.push({col: c, row: r, key: cellKey(c, r)});
   if (out.length >= maxCells) return out;
  }
 }
 return out;
}
