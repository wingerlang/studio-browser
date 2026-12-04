// Säker, beroendefri formel- och formateringsmotor för Concept | Ark.
// ZERO eval / new Function. Stöder svenska och engelska funktionsnamn, bladreferenser och cykelskydd.

import {createPrng, deriveCellSeed, pickSyntheticValue} from '../suite/datasets.mjs';

export const ARK_ERRORS = Object.freeze(['#DIV/0!', '#CYCLE!', '#NAME?', '#VALUE!', '#REF!', '#N/A', '#AUTH!', '#ERR!']);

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

function unquoteSheetName(raw) {
 const s = String(raw ?? '').trim();
 if (s.startsWith("'") && s.endsWith("'") && s.length >= 2) {
  return s.slice(1, -1).replace(/''/g, "'");
 }
 return s;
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

function formatSheetPrefixForRename(name) {
 const s = String(name ?? '').trim();
 if (/^[A-Za-z_][A-Za-z0-9_]*$/.test(s)) return `${s}!`;
 return `'${s.replace(/'/g, "''")}'!`;
}

/** Skriver om bladsreferenser ('Gammalt namn'! / GammaltNamn!) i en formel vid bladnamnbyte. */
export function rewriteFormulaSheetRename(formula, oldNames, newName) {
 const raw = String(formula ?? '');
 if (!raw.startsWith('=') || !newName) return raw;
 const matchSet = new Set((Array.isArray(oldNames) ? oldNames : [oldNames]).map(x => String(x || '').trim()).filter(Boolean));
 if (matchSet.size === 0) return raw;
 const nextPrefix = formatSheetPrefixForRename(newName);

 let out = '';
 let i = 0;
 while (i < raw.length) {
  const ch = raw[i];
  if (ch === '"') {
   let j = i + 1;
   while (j < raw.length) {
    if (raw[j] === '"' && raw[j + 1] === '"') j += 2;
    else if (raw[j] === '"') {
     j++;
     break;
    } else j++;
   }
   out += raw.slice(i, j);
   i = j;
   continue;
  }
  if (ch === "'") {
   let j = i + 1;
   while (j < raw.length) {
    if (raw[j] === "'" && raw[j + 1] === "'") j += 2;
    else if (raw[j] === "'") {
     j++;
     break;
    } else j++;
   }
   if (raw[j] === '!') {
    const inner = raw.slice(i + 1, j - 1).replace(/''/g, "'");
    if (matchSet.has(inner)) {
     out += nextPrefix;
     i = j + 1;
     continue;
    }
   }
   out += raw.slice(i, j);
   i = j;
   continue;
  }
  const prev = i > 0 ? raw[i - 1] : '';
  if (!/[A-Za-z0-9_.!]/.test(prev) && /[A-Za-zÅÄÖåäö_]/.test(ch)) {
   const sub = raw.slice(i);
   const m = sub.match(/^([A-Za-zÅÄÖåäö_][A-Za-z0-9ÅÄÖåäö_.-]*)!/);
   if (m && matchSet.has(m[1])) {
    out += nextPrefix;
    i += m[0].length;
    continue;
   }
  }
  out += ch;
  i++;
 }
 return out;
}

/**
 * Skifta relativa cellreferenser i en formel utan att röra absoluta ($) eller strängliteraler.
 * Om `fromCol`/`fromRow` anges skiftas endast referenser på eller efter den positionen (t.ex. vid rad/kolumn-infogning).
 */
export function shiftFormulaReferences(
 formula,
 dCol = 0,
 dRow = 0,
 {minCol = -1, minRow = -1, ignoreAbsolute = true, targetSheetNames = null, includeUnqualified = true} = {}
) {
 const raw = String(formula ?? '');
 if (!raw.startsWith('=') || (!dCol && !dRow)) return raw;
 const sheetSet = Array.isArray(targetSheetNames) ? new Set(targetSheetNames.map(x => String(x || '').trim()).filter(Boolean)) : null;

 const shiftToken = sub => {
  const m = sub.match(/^(\$?)([A-Za-z]{1,4})(\$?)([1-9][0-9]{0,5})(?![A-Za-z0-9_(])/);
  if (m) {
   const absCol = m[1] === '$';
   const colIdx = colLabelToIndex(m[2]);
   const absRow = m[3] === '$';
   const rowIdx = Number(m[4]) - 1;
   if (colIdx >= 0 && rowIdx >= 0 && colIdx < 16384 && rowIdx < 1048576) {
    const shouldShiftCol = dCol !== 0 && (!ignoreAbsolute || !absCol) && colIdx >= minCol;
    const shouldShiftRow = dRow !== 0 && (!ignoreAbsolute || !absRow) && rowIdx >= minRow;
    const nextCol = shouldShiftCol ? colIdx + dCol : colIdx;
    const nextRow = shouldShiftRow ? rowIdx + dRow : rowIdx;
    const rep = nextCol < 0 || nextRow < 0 ? '#REF!' : `${absCol ? '$' : ''}${colIndexToLabel(nextCol)}${absRow ? '$' : ''}${nextRow + 1}`;
    return {len: m[0].length, rep};
   }
  }
  const colRangeM = sub.match(/^(\$?)([A-Za-z]{1,2}):(\$?)([A-Za-z]{1,2})(?![A-Za-z0-9_(])/);
  if (colRangeM) {
   const abs1 = colRangeM[1] === '$';
   const c1 = colLabelToIndex(colRangeM[2]);
   const abs2 = colRangeM[3] === '$';
   const c2 = colLabelToIndex(colRangeM[4]);
   if (c1 >= 0 && c1 <= 701 && c2 >= 0 && c2 <= 701) {
    const next1 = dCol !== 0 && (!ignoreAbsolute || !abs1) && c1 >= minCol ? c1 + dCol : c1;
    const next2 = dCol !== 0 && (!ignoreAbsolute || !abs2) && c2 >= minCol ? c2 + dCol : c2;
    const rep = next1 < 0 || next2 < 0 ? '#REF!' : `${abs1 ? '$' : ''}${colIndexToLabel(next1)}:${abs2 ? '$' : ''}${colIndexToLabel(next2)}`;
    return {len: colRangeM[0].length, rep};
   }
  }
  const singleColM = sub.match(/^(\$?)([A-Za-z]{1,2})(?=$|[,);+\-*/^&<>\s])/);
  if (singleColM && (singleColM[1] === '$' || singleColM[2].length === 1)) {
   const absC = singleColM[1] === '$';
   const cIdx = colLabelToIndex(singleColM[2]);
   if (cIdx >= 0 && cIdx <= 701) {
    const nextC = dCol !== 0 && (!ignoreAbsolute || !absC) && cIdx >= minCol ? cIdx + dCol : cIdx;
    const rep = nextC < 0 ? '#REF!' : `${absC ? '$' : ''}${colIndexToLabel(nextC)}`;
    return {len: singleColM[0].length, rep};
   }
  }
  return null;
 };

 let out = '';
 let i = 0;
 while (i < raw.length) {
  const ch = raw[i];
  if (ch === '"') {
   let j = i + 1;
   while (j < raw.length) {
    if (raw[j] === '"' && raw[j + 1] === '"') j += 2;
    else if (raw[j] === '"') {
     j++;
     break;
    } else j++;
   }
   out += raw.slice(i, j);
   i = j;
   continue;
  }
  if (ch === "'") {
   let j = i + 1;
   while (j < raw.length) {
    if (raw[j] === "'" && raw[j + 1] === "'") j += 2;
    else if (raw[j] === "'") {
     j++;
     break;
    } else j++;
   }
   const quotedName = raw.slice(i + 1, j - 1).replace(/''/g, "'");
   if (raw[j] === '!') {
    out += raw.slice(i, j + 1);
    i = j + 1;
    const shouldShift = !sheetSet || sheetSet.has(quotedName);
    const tail = raw.slice(i);
    if (shouldShift) {
     const r1 = shiftToken(tail);
     if (r1) {
      out += r1.rep;
      i += r1.len;
      if (raw[i] === ':') {
       out += ':';
       i += 1;
       const r2 = shiftToken(raw.slice(i));
       if (r2) {
        out += r2.rep;
        i += r2.len;
       }
      }
     }
    } else {
     const skip = tail.match(/^(\$?[A-Za-z]{1,4}\$?[1-9][0-9]{0,5}(?::\$?[A-Za-z]{1,4}\$?[1-9][0-9]{0,5})?|\$?[A-Za-z]{1,2}(?::\$?[A-Za-z]{1,2})?)/);
     if (skip) {
      out += skip[0];
      i += skip[0].length;
     }
    }
    continue;
   }
   out += raw.slice(i, j);
   i = j;
   continue;
  }

  const prev = i > 0 ? raw[i - 1] : '';
  const canStartRef = !/[A-Za-z0-9_.]/.test(prev);
  if (canStartRef) {
   const sub = raw.slice(i);
   const uqSheetM = sub.match(/^([A-Za-zÅÄÖåäö_][A-Za-z0-9ÅÄÖåäö_.-]*)!/);
   if (uqSheetM) {
    out += uqSheetM[0];
    i += uqSheetM[0].length;
    const shouldShift = !sheetSet || sheetSet.has(uqSheetM[1]);
    const tail = raw.slice(i);
    if (shouldShift) {
     const r1 = shiftToken(tail);
     if (r1) {
      out += r1.rep;
      i += r1.len;
      if (raw[i] === ':') {
       out += ':';
       i += 1;
       const r2 = shiftToken(raw.slice(i));
       if (r2) {
        out += r2.rep;
        i += r2.len;
       }
      }
     }
    } else {
     const skip = tail.match(/^(\$?[A-Za-z]{1,4}\$?[1-9][0-9]{0,5}(?::\$?[A-Za-z]{1,4}\$?[1-9][0-9]{0,5})?|\$?[A-Za-z]{1,2}(?::\$?[A-Za-z]{1,2})?)/);
     if (skip) {
      out += skip[0];
      i += skip[0].length;
     }
    }
    continue;
   }
   if (includeUnqualified && (ch === '$' || /[A-Za-z]/.test(ch))) {
    const res = shiftToken(sub);
    if (res) {
     out += res.rep;
     i += res.len;
     continue;
    }
   }
  }
  out += ch;
  i++;
 }
 return out;
}

/**
 * Växlar $A$1-låsning (F4) på cell- eller kolumnreferensen vid markörpositionen i en formel.
 * Cyklar: A1 -> $A$1 -> A$1 -> $A1 -> A1 respektive D -> $D -> D.
 */
export function cycleRefLockAtCursor(formula, cursorPos = 0) {
 const raw = String(formula ?? '');
 if (!raw.startsWith('=')) return {value: raw, cursorStart: cursorPos, cursorEnd: cursorPos};
 const pos = Math.max(0, Math.min(raw.length, Number(cursorPos) || 0));
 const rx = /(^|[^A-Za-z0-9_.])(\$?[A-Za-z]{1,4}\$?[1-9][0-9]{0,5}|\$?[A-Za-z]{1,2})(?=$|[:),;+\-*/^&<>\s])/g;
 for (const m of raw.matchAll(rx)) {
  const lead = m[1] || '';
  const tok = m[2];
  const start = (m.index ?? 0) + lead.length;
  const end = start + tok.length;
  if (pos < start || pos > end) continue;
  const cellP = parseCellKey(tok);
  let nextTok = tok;
  if (cellP) {
   const col = colIndexToLabel(cellP.col);
   const row = String(cellP.row + 1);
   if (!cellP.absCol && !cellP.absRow) nextTok = `$${col}$${row}`;
   else if (cellP.absCol && cellP.absRow) nextTok = `${col}$${row}`;
   else if (!cellP.absCol && cellP.absRow) nextTok = `$${col}${row}`;
   else nextTok = `${col}${row}`;
  } else {
   const colP = parseColumnOnlyRef(tok);
   if (!colP || (tok.length > 1 && !colP.absCol)) continue;
   nextTok = colP.absCol ? colP.label : `$${colP.label}`;
  }
  const value = `${raw.slice(0, start)}${nextTok}${raw.slice(end)}`;
  return {value, cursorStart: start, cursorEnd: start + nextTok.length};
 }
 return {value: raw, cursorStart: pos, cursorEnd: pos};
}

/** Tolka svenskt/internationellt talformat ('1 250,50', '42.5', '15%', '1200 kr'). */
export function parseNumericInput(raw) {
 if (typeof raw === 'number') {
  return Number.isFinite(raw) ? {numeric: raw, kind: 'number'} : null;
 }
 if (typeof raw === 'boolean') {
  return {numeric: raw ? 1 : 0, kind: 'boolean'};
 }
 const s = String(raw ?? '').trim();
 if (!s) return null;

 if (/^(true|sant)$/i.test(s)) return {numeric: 1, kind: 'boolean'};
 if (/^(false|falskt)$/i.test(s)) return {numeric: 0, kind: 'boolean'};

 let kind = 'number';
 let work = s;
 if (work.endsWith('%')) {
  kind = 'percent';
  work = work.slice(0, -1).trim();
 } else if (/^(sek|kr|eur|usd|\$|€|£)\s*/i.test(work) || /\s*(sek|kr|eur|usd|\$|€|£)$/i.test(work)) {
  kind = 'currency';
  work = work
   .replace(/^(sek|kr|eur|usd|\$|€|£)\s*/i, '')
   .replace(/\s*(sek|kr|eur|usd|\$|€|£)$/i, '')
   .trim();
 }

 work = work.replace(/[\s\u00a0]/g, '').replace(/\u2212/g, '-');
 if (!work || !/^[+-]?[\d.,]+$/.test(work)) return null;

 // Hantera både 1.250,50 (svensk/EU) och 1,250.50 (US) och 1250,5
 const lastComma = work.lastIndexOf(',');
 const lastDot = work.lastIndexOf('.');
 if (lastComma >= 0 && lastDot >= 0) {
  if (lastComma > lastDot) {
   work = work.replace(/\./g, '').replace(',', '.');
  } else {
   work = work.replace(/,/g, '');
  }
 } else if (lastComma >= 0) {
  const commas = (work.match(/,/g) || []).length;
  const after = work.slice(lastComma + 1);
  if (commas > 1 && after.length === 3) {
   work = work.replace(/,/g, '');
  } else {
   work = work.replace(',', '.');
  }
 } else if (lastDot >= 0) {
  const dots = (work.match(/\./g) || []).length;
  const after = work.slice(lastDot + 1);
  if (dots > 1 && after.length === 3) {
   work = work.replace(/\./g, '');
  }
 }

 if (!/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(work)) return null;
 const num = Number(work);
 if (!Number.isFinite(num)) return null;
 return {numeric: kind === 'percent' ? num / 100 : num, kind};
}

function formatSvNumber(num, maxDecimals = 2, minDecimals = 0) {
 if (!Number.isFinite(num)) return '';
 const fixed = Object.is(num, -0) ? 0 : num;
 const formatted = new Intl.NumberFormat('sv-SE', {
  minimumFractionDigits: minDecimals,
  maximumFractionDigits: maxDecimals
 }).format(fixed);
 return formatted.replace(/\u00a0/g, ' ').replace(/\u2212/g, '-');
}

/** Formatera beräknat cellvärde enligt kolumntyp och metadata. */
export function formatCellValue(value, colType = 'text', colMeta = {}) {
 if (value === null || value === undefined || value === '') return '';
 if (isArkError(value)) return value;

 if (colType === 'checkbox') {
  if (typeof value === 'boolean') return value ? 'Sant' : 'Falskt';
  const s = String(value).trim().toLowerCase();
  if (s === 'true' || s === '1' || s === 'sant' || s === 'ja') return 'Sant';
  return 'Falskt';
 }

 if (colType === 'progress') {
  const parsed = typeof value === 'number' ? value : parseNumericInput(value)?.numeric;
  if (parsed === undefined || !Number.isFinite(parsed)) return String(value);
  const clamped = Math.max(0, Math.min(100, Math.round(parsed)));
  return `${clamped} %`;
 }

 if (colType === 'percent') {
  const parsed = typeof value === 'number' ? value : parseNumericInput(value)?.numeric;
  if (parsed === undefined || !Number.isFinite(parsed)) return String(value);
  const decimals = Number.isInteger(colMeta?.decimals) ? Math.max(0, Math.min(6, colMeta.decimals)) : 1;
  return `${formatSvNumber(parsed * 100, decimals, 0)} %`;
 }

 if (colType === 'currency') {
  const parsed = typeof value === 'number' ? value : parseNumericInput(value)?.numeric;
  if (parsed === undefined || !Number.isFinite(parsed)) return String(value);
  const decimals = Number.isInteger(colMeta?.decimals) ? Math.max(0, Math.min(4, colMeta.decimals)) : 0;
  const cur = String(colMeta?.currency || 'SEK').toUpperCase();
  const formatted = formatSvNumber(parsed, decimals, decimals);
  if (cur === 'EUR') return `${formatted} €`;
  if (cur === 'USD') return `$${formatted}`;
  return `${formatted} kr`;
 }

 if (colType === 'number') {
  const parsed = typeof value === 'number' ? value : parseNumericInput(value)?.numeric;
  if (parsed === undefined || !Number.isFinite(parsed)) return String(value);
  const decimals = Number.isInteger(colMeta?.decimals) ? Math.max(0, Math.min(6, colMeta.decimals)) : 2;
  const minDec = Number.isInteger(colMeta?.decimals) ? decimals : 0;
  return formatSvNumber(parsed, decimals, minDec);
 }

 if (typeof value === 'number') {
  return formatSvNumber(value, 2, 0);
 }
 if (typeof value === 'boolean') {
  return value ? 'SANT' : 'FALSKT';
 }
 return String(value);
}

// --- Formel-tokeniserare ---

const COMPARISON_OPS = ['<=', '>=', '<>', '!=', '==', '=', '<', '>'];

function tokenizeFormula(expr) {
 const tokens = [];
 let i = 0;
 while (i < expr.length) {
  const ch = expr[i];
  if (/\s/.test(ch)) {
   i++;
   continue;
  }

  // Strängliteral "..."
  if (ch === '"') {
   let j = i + 1;
   let str = '';
   while (j < expr.length) {
    if (expr[j] === '"' && expr[j + 1] === '"') {
     str += '"';
     j += 2;
    } else if (expr[j] === '"') {
     j++;
     break;
    } else {
     str += expr[j];
     j++;
    }
   }
   tokens.push({type: 'string', value: str});
   i = j;
   continue;
  }

  // Citerat bladnamn t.ex. 'Q4 Budget'!A1:B5
  if (ch === "'") {
   let j = i + 1;
   let sheet = '';
   while (j < expr.length) {
    if (expr[j] === "'" && expr[j + 1] === "'") {
     sheet += "'";
     j += 2;
    } else if (expr[j] === "'") {
     j++;
     break;
    } else {
     sheet += expr[j];
     j++;
    }
   }
   const rest = expr.slice(j);
   const refMatch = rest.match(/^!(\$?[A-Za-z]{1,4}\$?[1-9][0-9]{0,5}(?::\$?[A-Za-z]{1,4}\$?[1-9][0-9]{0,5})?)/);
   if (refMatch) {
    tokens.push({type: 'ref', value: `'${sheet.replace(/'/g, "''")}'!${refMatch[1]}`});
    i = j + refMatch[0].length;
    continue;
   }
   const colRefMatch = rest.match(/^!(\$?[A-Za-z]{1,2}(?::\$?[A-Za-z]{1,2})?)(?![A-Za-z0-9_(])/);
   if (colRefMatch) {
    tokens.push({type: 'colref', value: `'${sheet.replace(/'/g, "''")}'!${colRefMatch[1]}`});
    i = j + colRefMatch[0].length;
    continue;
   }
   throw new ArkFormulaError('#REF!');
  }

  // Tal (inkl. decimalpunkt och procenttecken)
  if (/[0-9]/.test(ch) || (ch === '.' && /[0-9]/.test(expr[i + 1] || ''))) {
   const m = expr.slice(i).match(/^(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?%?/);
   if (m) {
    const raw = m[0];
    const isPct = raw.endsWith('%');
    const num = Number(isPct ? raw.slice(0, -1) : raw);
    tokens.push({type: 'number', value: isPct ? num / 100 : num});
    i += raw.length;
    continue;
   }
  }

  // Jämförelseoperatorer
  let matchedCmp = null;
  for (const op of COMPARISON_OPS) {
   if (expr.startsWith(op, i)) {
    matchedCmp = op;
    break;
   }
  }
  if (matchedCmp) {
   tokens.push({type: 'op', value: matchedCmp});
   i += matchedCmp.length;
   continue;
  }

  if ('+-*/^&(),;:'.includes(ch)) {
   const type = ch === '(' ? 'lparen' : ch === ')' ? 'rparen' : ch === ',' || ch === ';' ? 'sep' : ch === ':' ? 'colon' : 'op';
   tokens.push({type, value: ch});
   i++;
   continue;
  }

  // Stabil inbäddad Concept Graph-referens: [[ref:ark:...|...]] eller [[ref:konst:...|...]]
  if (expr.startsWith('[[ref:', i)) {
   const endIdx = expr.indexOf(']]', i);
   if (endIdx > i) {
    tokens.push({type: 'extref', value: expr.slice(i, endIdx + 2)});
    i = endIdx + 2;
    continue;
   }
  }

  // Delad konstant: @konst.<key> eller konst.<key>
  const constMatch = expr.slice(i).match(/^@?konst\.([a-zA-ZåäöÅÄÖ_][a-zA-Z0-9åäöÅÄÖ_.-]*)/i);
  if (constMatch) {
   tokens.push({type: 'const', value: constMatch[1]});
   i += constMatch[0].length;
   continue;
  }

  // Extern Ark-, Entra- eller grafreferens: Ark@doc@range / Ark@doc!A1 / ref:... / @person / @offices
  const extMatch = expr
   .slice(i)
   .match(
    /^(?:ref:(?:ark|konst|entra):[A-Za-z0-9_:-]+|Ark@[^\s@!|{}()[\],;"]+(?:@[^\s@!|{}()[\],;"]+|![A-Za-z0-9_:$!]+)|@[A-Za-zÅÄÖåäö_][A-Za-z0-9ÅÄÖåäö_.-]*)/i
   );
  if (extMatch) {
   tokens.push({type: 'extref', value: extMatch[0]});
   i += extMatch[0].length;
   continue;
  }

  // Bladreferens utan citat, t.ex. Blad2!A1:B5 eller Blad2!D:E / Blad2!D
  const sheetRefMatch = expr
   .slice(i)
   .match(/^([A-Za-zÅÄÖåäö_][A-Za-z0-9ÅÄÖåäö_.-]*)!(\$?[A-Za-z]{1,4}\$?[1-9][0-9]{0,5}(?::\$?[A-Za-z]{1,4}\$?[1-9][0-9]{0,5})?)/);
  if (sheetRefMatch) {
   tokens.push({type: 'ref', value: sheetRefMatch[0]});
   i += sheetRefMatch[0].length;
   continue;
  }
  const sheetColMatch = expr.slice(i).match(/^([A-Za-zÅÄÖåäö_][A-Za-z0-9ÅÄÖåäö_.-]*)!(\$?[A-Za-z]{1,2}(?::\$?[A-Za-z]{1,2})?)(?![A-Za-z0-9_(])/);
  if (sheetColMatch && parseColumnRangeRef(sheetColMatch[0])) {
   tokens.push({type: 'colref', value: sheetColMatch[0]});
   i += sheetColMatch[0].length;
   continue;
  }

  // Identifierare, cellreferens, funktionsnamn eller boolesk literal
  const identMatch = expr.slice(i).match(/^(\$?[A-Za-zÅÄÖåäö_][A-Za-z0-9ÅÄÖåäö_.$]*)/);
  if (identMatch) {
   const raw = identMatch[1];
   const nextChar = expr[i + raw.length] || '';
   if (nextChar === '(') {
    tokens.push({type: 'func', value: raw.toUpperCase()});
   } else if (parseCellKey(raw)) {
    tokens.push({type: 'ref', value: raw});
   } else if (/^(TRUE|SANT)$/i.test(raw)) {
    tokens.push({type: 'bool', value: true});
   } else if (/^(FALSE|FALSKT)$/i.test(raw)) {
    tokens.push({type: 'bool', value: false});
   } else {
    tokens.push({type: 'ident', value: raw});
   }
   i += raw.length;
   continue;
  }

  throw new ArkFormulaError('#ERR!');
 }
 return tokens;
}

function toNumber(v) {
 if (isArkError(v)) throw new ArkFormulaError(v);
 if (typeof v === 'number') return v;
 if (typeof v === 'boolean') return v ? 1 : 0;
 if (v === null || v === undefined || v === '') return 0;
 const parsed = parseNumericInput(v);
 if (parsed) return parsed.numeric;
 throw new ArkFormulaError('#VALUE!');
}

function toBool(v) {
 if (isArkError(v)) throw new ArkFormulaError(v);
 if (typeof v === 'boolean') return v;
 if (typeof v === 'number') return v !== 0;
 const s = String(v ?? '')
  .trim()
  .toLowerCase();
 if (!s || s === 'false' || s === 'falskt' || s === '0') return false;
 if (s === 'true' || s === 'sant' || s === '1') return true;
 throw new ArkFormulaError('#VALUE!');
}

function compareValues(a, b) {
 if (isArkError(a)) throw new ArkFormulaError(a);
 if (isArkError(b)) throw new ArkFormulaError(b);
 const na = typeof a === 'number' ? a : typeof a === 'boolean' ? (a ? 1 : 0) : a === '' ? 0 : parseNumericInput(a)?.numeric;
 const nb = typeof b === 'number' ? b : typeof b === 'boolean' ? (b ? 1 : 0) : b === '' ? 0 : parseNumericInput(b)?.numeric;
 if (typeof na === 'number' && typeof nb === 'number' && Number.isFinite(na) && Number.isFinite(nb)) {
  if (a === '' && typeof b === 'string' && b !== '') return String(a).localeCompare(String(b), 'sv');
  if (b === '' && typeof a === 'string' && a !== '') return String(a).localeCompare(String(b), 'sv');
  return na - nb;
 }
 return String(a ?? '')
  .toLowerCase()
  .localeCompare(String(b ?? '').toLowerCase(), 'sv');
}

function matchesCriterion(cellVal, crit) {
 if (isArkError(cellVal)) return false;
 if (typeof crit === 'number' || typeof crit === 'boolean') {
  return compareValues(cellVal, crit) === 0;
 }
 const s = String(crit ?? '').trim();
 const opMatch = s.match(/^(<=|>=|<>|!=|=|<|>)(.*)$/);
 if (opMatch) {
  const op = opMatch[1];
  const rhsRaw = opMatch[2].trim();
  const rhsParsed = parseNumericInput(rhsRaw);
  const rhs = rhsParsed ? rhsParsed.numeric : rhsRaw;
  const cmp = compareValues(cellVal ?? '', rhs);
  if (op === '=') return cmp === 0;
  if (op === '<>' || op === '!=') return cmp !== 0;
  if (op === '<') return cmp < 0;
  if (op === '<=') return cmp <= 0;
  if (op === '>') return cmp > 0;
  if (op === '>=') return cmp >= 0;
 }
 if (s.includes('*') || s.includes('?')) {
  const esc = s
   .replace(/[.+^${}()|[\]\\]/g, '\\$&')
   .replace(/\*/g, '.*')
   .replace(/\?/g, '.');
  return new RegExp(`^${esc}$`, 'i').test(String(cellVal ?? ''));
 }
 return String(cellVal ?? '').toLowerCase() === s.toLowerCase();
}

const FUNC_ALIASES = Object.freeze({
 SUMMA: 'SUM',
 AVG: 'AVERAGE',
 MEDEL: 'AVERAGE',
 ANTAL: 'COUNT',
 ANTALV: 'COUNTA',
 OM: 'IF',
 OMFEL: 'IFERROR',
 OCH: 'AND',
 ELLER: 'OR',
 ICKE: 'NOT',
 'SUMMA.OM': 'SUMIF',
 SUMMAOM: 'SUMIF',
 'ANTAL.OM': 'COUNTIF',
 ANTALOM: 'COUNTIF',
 AVRUNDA: 'ROUND',
 LÄNGD: 'LEN',
 VERSALER: 'UPPER',
 GEMENER: 'LOWER',
 RENSA: 'TRIM',
 VÄNSTER: 'LEFT',
 HÖGER: 'RIGHT',
 PASSA: 'MATCH',
 LETARAD: 'VLOOKUP',
 IDAG: 'TODAY',
 NU: 'NOW',
 SLUMP: 'RANDOM',
 RAND: 'RANDOM',
 RANDBETWEEN: 'RANDOM',
 'SLUMP.MELLAN': 'RANDOM',
 VAL: 'PICK',
 CHOOSE_RANDOM: 'PICK',
 EXEMPEL: 'SAMPLE',
 SERIE: 'SEQUENCE'
});

function resolveRngForCell(ctx, modeOrGroup = '') {
 const baseSeed = ctx?.docRandomSeed || 'ark_seed';
 const sid = ctx?.currentSheetId || 'sheet_1';
 const ck = ctx?.currentCellKey || 'A1';
 const mode = modeOrGroup !== undefined && modeOrGroup !== null ? String(modeOrGroup).trim() : '';
 if (mode.toLowerCase() === 'renew') {
  return createPrng(deriveCellSeed(baseSeed, sid, ck, `renew:${Number(ctx?.sheetEvalNonce) || 0}`));
 }
 if (mode) {
  const groupSeed = ctx?.docRandomSeeds?.[mode] || `${baseSeed}:g:${mode}`;
  return createPrng(deriveCellSeed(groupSeed, sid, ck, `group:${mode}`));
 }
 return createPrng(deriveCellSeed(baseSeed, sid, ck, ''));
}

/** Expandera en SERIE/SEQUENCE-specifikation till en 2D-matris av tal. */
export function expandSequenceArgs(count = 1, cols = 1, start = 1, step = 1) {
 const rMax = Math.max(1, Math.min(500, Math.trunc(Number(count) || 1)));
 const cMax = Math.max(1, Math.min(26, Math.trunc(Number(cols) || 1)));
 const s0 = Number(start) || 0;
 const st = Number.isFinite(Number(step)) ? Number(step) : 1;
 const matrix = [];
 let cur = s0;
 for (let r = 0; r < rMax; r++) {
  const row = [];
  for (let c = 0; c < cMax; c++) {
   row.push(cur);
   cur += st;
  }
  matrix.push(row);
 }
 return matrix;
}

function flattenArgValues(arg) {
 if (arg && arg.__range) {
  return arg.values;
 }
 return [arg];
}

function extractNumbersFromArgs(args) {
 const nums = [];
 for (const arg of args) {
  if (arg && arg.__range) {
   for (const v of arg.values) {
    if (isArkError(v)) throw new ArkFormulaError(v);
    if (typeof v === 'number' && Number.isFinite(v)) nums.push(v);
   }
  } else {
   if (isArkError(arg)) throw new ArkFormulaError(arg);
   if (arg !== null && arg !== undefined && arg !== '') {
    const parsed = parseNumericInput(arg);
    if (parsed) nums.push(parsed.numeric);
    else if (typeof arg === 'string') throw new ArkFormulaError('#VALUE!');
   }
  }
 }
 return nums;
}

function callBuiltinFunction(rawName, evalArgNodes, ctx) {
 const name = FUNC_ALIASES[rawName] || rawName;

 // Kortslutande funktioner (utvärderar argument först vid behov)
 if (name === 'IF') {
  if (evalArgNodes.length < 2 || evalArgNodes.length > 3) throw new ArkFormulaError('#VALUE!');
  const cond = toBool(evalArgNodes[0]());
  if (cond) return evalArgNodes[1]();
  return evalArgNodes[2] ? evalArgNodes[2]() : false;
 }
 if (name === 'IFERROR') {
  if (evalArgNodes.length !== 2) throw new ArkFormulaError('#VALUE!');
  try {
   const primary = evalArgNodes[0]();
   if (isArkError(primary)) return evalArgNodes[1]();
   return primary;
  } catch (err) {
   if (err instanceof ArkFormulaError) return evalArgNodes[1]();
   throw err;
  }
 }

 const args = evalArgNodes.map(fn => fn());

 switch (name) {
  case 'SUM': {
   const nums = extractNumbersFromArgs(args);
   return nums.reduce((a, b) => a + b, 0);
  }
  case 'AVERAGE': {
   const nums = extractNumbersFromArgs(args);
   if (nums.length === 0) throw new ArkFormulaError('#DIV/0!');
   return nums.reduce((a, b) => a + b, 0) / nums.length;
  }
  case 'MIN': {
   const nums = extractNumbersFromArgs(args);
   return nums.length ? Math.min(...nums) : 0;
  }
  case 'MAX': {
   const nums = extractNumbersFromArgs(args);
   return nums.length ? Math.max(...nums) : 0;
  }
  case 'COUNT': {
   let c = 0;
   for (const arg of args) {
    for (const v of flattenArgValues(arg)) {
     if (typeof v === 'number' && Number.isFinite(v)) c++;
    }
   }
   return c;
  }
  case 'COUNTA': {
   let c = 0;
   for (const arg of args) {
    for (const v of flattenArgValues(arg)) {
     if (v !== null && v !== undefined && v !== '') c++;
    }
   }
   return c;
  }
  case 'MEDIAN': {
   const nums = extractNumbersFromArgs(args).sort((a, b) => a - b);
   if (nums.length === 0) throw new ArkFormulaError('#DIV/0!');
   const mid = Math.floor(nums.length / 2);
   return nums.length % 2 === 1 ? nums[mid] : (nums[mid - 1] + nums[mid]) / 2;
  }
  case 'AND': {
   if (args.length === 0) throw new ArkFormulaError('#VALUE!');
   for (const arg of args) {
    for (const v of flattenArgValues(arg)) {
     if (v === '' || v === null || v === undefined) continue;
     if (!toBool(v)) return false;
    }
   }
   return true;
  }
  case 'OR': {
   if (args.length === 0) throw new ArkFormulaError('#VALUE!');
   for (const arg of args) {
    for (const v of flattenArgValues(arg)) {
     if (v === '' || v === null || v === undefined) continue;
     if (toBool(v)) return true;
    }
   }
   return false;
  }
  case 'NOT': {
   return !toBool(args[0]);
  }
  case 'SUMIF': {
   if (args.length < 2) throw new ArkFormulaError('#VALUE!');
   const rangeArg = args[0];
   const crit = args[1];
   const sumRangeArg = args[2] || rangeArg;
   const vals = flattenArgValues(rangeArg);
   const sumVals = flattenArgValues(sumRangeArg);
   let total = 0;
   for (let i = 0; i < vals.length; i++) {
    if (matchesCriterion(vals[i], crit)) {
     const sv = sumVals[i];
     if (typeof sv === 'number' && Number.isFinite(sv)) total += sv;
     else {
      const p = parseNumericInput(sv);
      if (p) total += p.numeric;
     }
    }
   }
   return total;
  }
  case 'COUNTIF': {
   if (args.length < 2) throw new ArkFormulaError('#VALUE!');
   const vals = flattenArgValues(args[0]);
   const crit = args[1];
   let count = 0;
   for (const v of vals) {
    if (matchesCriterion(v, crit)) count++;
   }
   return count;
  }
  case 'ROUND': {
   const val = toNumber(args[0]);
   const digits = args[1] !== undefined ? Math.trunc(toNumber(args[1])) : 0;
   const factor = 10 ** digits;
   return Math.round(val * factor) / factor;
  }
  case 'ABS':
   return Math.abs(toNumber(args[0]));
  case 'FLOOR': {
   const val = toNumber(args[0]);
   const sig = args[1] !== undefined ? toNumber(args[1]) : 1;
   if (sig === 0) throw new ArkFormulaError('#DIV/0!');
   return Math.floor(val / sig) * sig;
  }
  case 'CEIL': {
   const val = toNumber(args[0]);
   const sig = args[1] !== undefined ? toNumber(args[1]) : 1;
   if (sig === 0) throw new ArkFormulaError('#DIV/0!');
   return Math.ceil(val / sig) * sig;
  }
  case 'INT':
   return Math.floor(toNumber(args[0]));
  case 'SQRT': {
   const val = toNumber(args[0]);
   if (val < 0) throw new ArkFormulaError('#VALUE!');
   return Math.sqrt(val);
  }
  case 'POW':
   return Math.pow(toNumber(args[0]), toNumber(args[1]));
  case 'MOD': {
   const a = toNumber(args[0]);
   const b = toNumber(args[1]);
   if (b === 0) throw new ArkFormulaError('#DIV/0!');
   return a % b;
  }
  case 'CONCAT':
   return args
    .flatMap(flattenArgValues)
    .map(v => (v === null || v === undefined ? '' : String(v)))
    .join('');
  case 'LEN':
   return String(args[0] ?? '').length;
  case 'UPPER':
   return String(args[0] ?? '').toUpperCase();
  case 'LOWER':
   return String(args[0] ?? '').toLowerCase();
  case 'TRIM':
   return String(args[0] ?? '').trim();
  case 'LEFT': {
   const s = String(args[0] ?? '');
   const n = args[1] !== undefined ? Math.max(0, Math.trunc(toNumber(args[1]))) : 1;
   return s.slice(0, n);
  }
  case 'RIGHT': {
   const s = String(args[0] ?? '');
   const n = args[1] !== undefined ? Math.max(0, Math.trunc(toNumber(args[1]))) : 1;
   return n === 0 ? '' : s.slice(-n);
  }
  case 'INDEX': {
   const area = args[0];
   if (!area?.__range) throw new ArkFormulaError('#VALUE!');
   const rowNum = Math.trunc(toNumber(args[1]));
   const colNum = args[2] !== undefined ? Math.trunc(toNumber(args[2])) : 1;
   if (rowNum < 1 || colNum < 1 || rowNum > area.rows || colNum > area.cols) throw new ArkFormulaError('#REF!');
   return area.matrix[rowNum - 1]?.[colNum - 1] ?? '';
  }
  case 'MATCH': {
   if (args.length < 2 || !args[1]?.__range) throw new ArkFormulaError('#N/A');
   const needle = args[0];
   const vals = args[1].values;
   const matchType = args[2] !== undefined ? Math.trunc(toNumber(args[2])) : 1;
   if (matchType === 0) {
    const idx = vals.findIndex(v => compareValues(v, needle) === 0);
    if (idx < 0) throw new ArkFormulaError('#N/A');
    return idx + 1;
   }
   if (matchType > 0) {
    let best = -1;
    for (let i = 0; i < vals.length; i++) {
     if (compareValues(vals[i], needle) <= 0) best = i;
    }
    if (best < 0) throw new ArkFormulaError('#N/A');
    return best + 1;
   }
   let best = -1;
   for (let i = 0; i < vals.length; i++) {
    if (compareValues(vals[i], needle) >= 0) best = i;
   }
   if (best < 0) throw new ArkFormulaError('#N/A');
   return best + 1;
  }
  case 'VLOOKUP': {
   if (args.length < 3 || !args[1]?.__range) throw new ArkFormulaError('#VALUE!');
   const needle = args[0];
   const tbl = args[1];
   const colIdx = Math.trunc(toNumber(args[2]));
   const exact = args[3] !== undefined ? !toBool(args[3]) : false;
   if (colIdx < 1 || colIdx > tbl.cols) throw new ArkFormulaError('#REF!');
   for (let r = 0; r < tbl.rows; r++) {
    const first = tbl.matrix[r][0];
    if (compareValues(first, needle) === 0) return tbl.matrix[r][colIdx - 1];
   }
   if (!exact) {
    let best = -1;
    for (let r = 0; r < tbl.rows; r++) {
     if (compareValues(tbl.matrix[r][0], needle) <= 0) best = r;
    }
    if (best >= 0) return tbl.matrix[best][colIdx - 1];
   }
   throw new ArkFormulaError('#N/A');
  }
  case 'XLOOKUP': {
   if (args.length < 3 || !args[1]?.__range || !args[2]?.__range) throw new ArkFormulaError('#VALUE!');
   const needle = args[0];
   const searchVals = args[1].values;
   const returnVals = args[2].values;
   const notFound = args[3];
   const idx = searchVals.findIndex(v => compareValues(v, needle) === 0);
   if (idx >= 0) return returnVals[idx] ?? '';
   if (args.length >= 4) return notFound;
   throw new ArkFormulaError('#N/A');
  }
  case 'TODAY': {
   const d = ctx?.now instanceof Date ? ctx.now : new Date();
   return d.toISOString().slice(0, 10);
  }
  case 'NOW': {
   const d = ctx?.now instanceof Date ? ctx.now : new Date();
   return `${d.toISOString().slice(0, 10)} ${d.toISOString().slice(11, 16)}`;
  }
  case 'RANDOM': {
   if (args.length === 0) {
    return Math.round(resolveRngForCell(ctx, '').next() * 10000) / 10000;
   }
   if (args.length === 1) {
    const a0 = args[0];
    if (typeof a0 === 'string' && !parseNumericInput(a0)) {
     return Math.round(resolveRngForCell(ctx, a0).next() * 10000) / 10000;
    }
    const maxVal = toNumber(a0);
    const prng = resolveRngForCell(ctx, '');
    return Number.isInteger(maxVal) && maxVal >= 1 ? prng.int(1, maxVal) : prng.float(0, maxVal, 2);
   }
   const lo = toNumber(args[0]);
   const hi = toNumber(args[1]);
   const mode = args[2] !== undefined ? String(args[2]) : '';
   const prng = resolveRngForCell(ctx, mode);
   if (Number.isInteger(lo) && Number.isInteger(hi)) {
    return prng.int(lo, hi);
   }
   return prng.float(lo, hi, 2);
  }
  case 'PICK': {
   if (args.length === 0) throw new ArkFormulaError('#VALUE!');
   let modeOrGroup = '';
   let poolArgs = args;
   if (args.length >= 2 && typeof args[args.length - 1] === 'string') {
    const tail = args[args.length - 1].trim();
    const lowTail = tail.toLowerCase();
    if (lowTail === 'renew') {
     modeOrGroup = 'renew';
     poolArgs = args.slice(0, -1);
    } else if (lowTail.startsWith('group:')) {
     modeOrGroup = tail.slice(6).trim();
     poolArgs = args.slice(0, -1);
    }
   }
   const candidates = poolArgs.flatMap(flattenArgValues).filter(v => v !== '' && v !== null && v !== undefined);
   if (candidates.length === 0) throw new ArkFormulaError('#VALUE!');
   return resolveRngForCell(ctx, modeOrGroup).pick(candidates);
  }
  case 'SAMPLE': {
   if (args.length === 0) throw new ArkFormulaError('#VALUE!');
   const category = String(args[0] ?? '').trim();
   const mode = args[1] !== undefined ? String(args[1]) : '';
   const val = pickSyntheticValue(category, resolveRngForCell(ctx, mode));
   if (val === null) throw new ArkFormulaError('#VALUE!');
   return val;
  }
  case 'SEQUENCE': {
   if (args.length === 0) throw new ArkFormulaError('#VALUE!');
   const start = args[2] !== undefined ? toNumber(args[2]) : 1;
   return start;
  }
  default:
   throw new ArkFormulaError('#NAME?');
 }
}

function evalExpressionTokens(tokens, ctx) {
 let pos = 0;
 const peek = () => tokens[pos] || null;
 const consume = () => tokens[pos++] || null;

 function resolveScalar(val) {
  if (val && val.__range) {
   return val.values[0] ?? '';
  }
  return val;
 }

 function parseComparison() {
  let left = parseConcat();
  while (peek()?.type === 'op' && COMPARISON_OPS.includes(peek().value)) {
   const op = consume().value;
   const right = parseConcat();
   const a = resolveScalar(left);
   const b = resolveScalar(right);
   const cmp = compareValues(a, b);
   if (op === '=' || op === '==') left = cmp === 0;
   else if (op === '<>' || op === '!=') left = cmp !== 0;
   else if (op === '<') left = cmp < 0;
   else if (op === '<=') left = cmp <= 0;
   else if (op === '>') left = cmp > 0;
   else if (op === '>=') left = cmp >= 0;
  }
  return left;
 }

 function parseConcat() {
  let left = parseAddSub();
  while (peek()?.type === 'op' && peek().value === '&') {
   consume();
   const right = parseAddSub();
   const a = resolveScalar(left);
   const b = resolveScalar(right);
   if (isArkError(a)) throw new ArkFormulaError(a);
   if (isArkError(b)) throw new ArkFormulaError(b);
   left = String(a ?? '') + String(b ?? '');
  }
  return left;
 }

 function parseAddSub() {
  let left = parseMulDiv();
  while (peek()?.type === 'op' && (peek().value === '+' || peek().value === '-')) {
   const op = consume().value;
   const right = parseMulDiv();
   const a = toNumber(resolveScalar(left));
   const b = toNumber(resolveScalar(right));
   left = op === '+' ? a + b : a - b;
  }
  return left;
 }

 function parseMulDiv() {
  let left = parsePower();
  while (peek()?.type === 'op' && (peek().value === '*' || peek().value === '/')) {
   const op = consume().value;
   const right = parsePower();
   const a = toNumber(resolveScalar(left));
   const b = toNumber(resolveScalar(right));
   if (op === '/' && b === 0) throw new ArkFormulaError('#DIV/0!');
   left = op === '*' ? a * b : a / b;
  }
  return left;
 }

 function parsePower() {
  let left = parseUnary();
  if (peek()?.type === 'op' && peek().value === '^') {
   consume();
   const right = parsePower();
   left = Math.pow(toNumber(resolveScalar(left)), toNumber(resolveScalar(right)));
  }
  return left;
 }

 function parseUnary() {
  if (peek()?.type === 'op' && (peek().value === '+' || peek().value === '-')) {
   const op = consume().value;
   const val = toNumber(resolveScalar(parseUnary()));
   return op === '-' ? -val : val;
  }
  return parsePrimary();
 }

 function parsePrimary() {
  const tok = peek();
  if (!tok) throw new ArkFormulaError('#ERR!');

  if (tok.type === 'number' || tok.type === 'string' || tok.type === 'bool') {
   consume();
   return tok.value;
  }

  if (tok.type === 'lparen') {
   consume();
   const val = parseComparison();
   if (peek()?.type !== 'rparen') throw new ArkFormulaError('#ERR!');
   consume();
   return val;
  }

  if (tok.type === 'func') {
   consume();
   if (peek()?.type !== 'lparen') throw new ArkFormulaError('#ERR!');
   consume();
   const argSlices = [];
   if (peek()?.type !== 'rparen') {
    while (true) {
     const startIdx = pos;
     let depth = 0;
     while (pos < tokens.length) {
      const t = tokens[pos];
      if (t.type === 'lparen') depth++;
      else if (t.type === 'rparen') {
       if (depth === 0) break;
       depth--;
      } else if (t.type === 'sep' && depth === 0) {
       break;
      }
      pos++;
     }
     const slice = tokens.slice(startIdx, pos);
     if (slice.length === 0) {
      argSlices.push(() => '');
     } else {
      argSlices.push(() => evalExpressionTokens(slice, ctx));
     }
     if (peek()?.type === 'sep') {
      consume();
      continue;
     }
     break;
    }
   }
   if (peek()?.type !== 'rparen') throw new ArkFormulaError('#ERR!');
   consume();
   return callBuiltinFunction(tok.value, argSlices, ctx);
  }

  if (tok.type === 'ref') {
   consume();
   if (peek()?.type === 'colon' && tokens[pos + 1]?.type === 'ref') {
    consume();
    const endTok = consume();
    return ctx.resolveRange(`${tok.value}:${endTok.value}`);
   }
   if (tok.value.includes(':')) {
    return ctx.resolveRange(tok.value);
   }
   return ctx.resolveCell(tok.value);
  }

  if (tok.type === 'const') {
   consume();
   if (typeof ctx.resolveConstant === 'function') return ctx.resolveConstant(tok.value);
   throw new ArkFormulaError('#NAME?');
  }

  if (tok.type === 'extref') {
   consume();
   if (typeof ctx.resolveExternalRef === 'function') return ctx.resolveExternalRef(tok.value);
   throw new ArkFormulaError('#REF!');
  }

  if (tok.type === 'colref') {
   consume();
   const p = parseColumnRangeRef(tok.value);
   if (p && typeof ctx.resolveColumnRange === 'function') {
    return ctx.resolveColumnRange(p.col1, p.col2, p.sheetName);
   }
   throw new ArkFormulaError('#REF!');
  }

  if (tok.type === 'ident') {
   consume();
   const named = ctx.resolveNamedRange(tok.value);
   if (named !== undefined) return named;
   const c1 = parseColumnOnlyRef(tok.value);
   if (c1 && typeof ctx.resolveColumnRange === 'function') {
    if (peek()?.type === 'colon' && tokens[pos + 1]?.type === 'ident') {
     const c2 = parseColumnOnlyRef(tokens[pos + 1].value);
     if (c2) {
      consume();
      consume();
      return ctx.resolveColumnRange(c1.col, c2.col, null);
     }
    }
    const maxColLimit = Math.max(ctx.currentColCount || 26, 26);
    if (c1.col < maxColLimit && (tok.value.startsWith('$') || tok.value.length === 1 || c1.col < (ctx.currentColCount || 26))) {
     return ctx.resolveColumnRange(c1.col, c1.col, null);
    }
   }
   throw new ArkFormulaError('#NAME?');
  }

  throw new ArkFormulaError('#ERR!');
 }

 const result = parseComparison();
 if (pos < tokens.length) throw new ArkFormulaError('#ERR!');
 return result;
}

/** Utvärdera hela arbetsboken med memoisering och direkt/indirekt cykelskydd. */
export function evaluateWorkbook(doc, opts = {}) {
 const sheets = doc?.sheets || {};
 const sheetOrder = Array.isArray(doc?.sheetOrder) && doc.sheetOrder.length ? doc.sheetOrder.filter(id => sheets[id]) : Object.keys(sheets);
 const byName = new Map();
 for (const sid of sheetOrder) {
  const name = String(sheets[sid]?.name ?? sid)
   .trim()
   .toLowerCase();
  byName.set(name, sid);
  byName.set(String(sid).toLowerCase(), sid);
 }

 const memo = new Map(); // `${sid}!${key}` -> evaluated cell record
 const visiting = opts.visiting instanceof Set ? opts.visiting : new Set();
 const docId = opts.docId || doc?.id || '';
 const now = opts.now instanceof Date ? opts.now : new Date();
 const guestActor = Boolean(
  opts.actor && (opts.actor.role === 'guest' || opts.actor.isGuest === true || opts.actor.via === 'name' || String(opts.actor.id || '').startsWith('g:'))
 );
 const constList = Array.isArray(opts.constants) ? opts.constants : opts.constants && typeof opts.constants === 'object' ? Object.values(opts.constants) : [];

 function resolveSheetId(nameOrId, fallbackSheetId) {
  if (!nameOrId) return fallbackSheetId;
  const hit = byName.get(String(nameOrId).trim().toLowerCase());
  return hit || null;
 }

 function cellFormulaDependsOn(sheetId, startKey, targetKey, seen = new Set()) {
  if (seen.has(startKey) || seen.size > 40) return false;
  seen.add(startKey);
  const sh = sheets[sheetId];
  const raw = String(sh?.cells?.[startKey]?.raw || '');
  if (!raw.startsWith('=')) return false;
  for (const tok of extractFormulaRefTokens(raw)) {
   const r = tok.ref;
   const bang = r.lastIndexOf('!');
   if (bang > 0) {
    const pre = unquoteSheetName(r.slice(0, bang)).toLowerCase();
    if (pre !== String(sh?.name || '').toLowerCase() && pre !== String(sheetId).toLowerCase()) continue;
   }
   const addr = bang > 0 ? r.slice(bang + 1) : r;
   const pr = parseRangeRef(addr);
   if (pr) {
    const t = parseCellKey(targetKey);
    if (t && t.col >= pr.start.col && t.col <= pr.end.col && t.row >= pr.start.row && t.row <= pr.end.row) return true;
    for (const item of expandRange(pr.start, pr.end, 120)) {
     if (item.key !== startKey && cellFormulaDependsOn(sheetId, item.key, targetKey, seen)) return true;
    }
   } else {
    const cr = parseColumnRangeRef(addr);
    const t = parseCellKey(targetKey);
    if (cr && t && t.col >= cr.col1 && t.col <= cr.col2 && startKey !== targetKey) {
     // Helkolumnsberoende exkluderas redan via självexkludering
     continue;
    }
   }
  }
  return false;
 }

 function evalCell(sid, key) {
  const canon = parseCellKey(key)?.key || String(key).toUpperCase();
  const fullId = `${sid}!${canon}`;
  const visitId = docId ? `${docId}:${fullId}` : fullId;
  if (memo.has(fullId)) return memo.get(fullId);

  const sheet = sheets[sid];
  const cell = sheet?.cells?.[canon];
  if (!cell || cell.raw === undefined || cell.raw === null || cell.raw === '') {
   const empty = {raw: '', value: '', display: '', error: null, numeric: null, isFormula: false};
   memo.set(fullId, empty);
   return empty;
  }

  const parsedKey = parseCellKey(canon);
  const colMeta = parsedKey ? sheet.columns?.[String(parsedKey.col)] || {} : {};
  const colType = colMeta.type || 'text';
  const rawVal = cell.raw;
  const rawStr = String(rawVal);

  if (!rawStr.startsWith('=')) {
   let value = rawVal;
   let numeric = null;
   if (colType === 'checkbox') {
    const s = rawStr.trim().toLowerCase();
    value = s === 'true' || s === '1' || s === 'sant' || s === 'ja';
   } else if (colType === 'number' || colType === 'currency' || colType === 'percent' || colType === 'progress') {
    const p = parseNumericInput(rawVal);
    if (p) {
     value = colType === 'progress' && p.kind === 'percent' ? p.numeric * 100 : p.numeric;
     numeric = value;
    }
   } else if (colType === 'text') {
    const p = parseNumericInput(rawVal);
    if (p && p.kind === 'number') {
     value = p.numeric;
     numeric = p.numeric;
    }
   }
   const display =
    colType === 'text' && typeof rawVal === 'string' && !rawStr.startsWith('=') && colMeta.type !== 'number'
     ? rawStr
     : formatCellValue(value, colType, colMeta);
   const rec = {
    raw: rawStr,
    value,
    display: colType === 'text' ? rawStr : display,
    error: null,
    numeric,
    isFormula: false
   };
   memo.set(fullId, rec);
   return rec;
  }

  if (visiting.has(visitId)) {
   throw new ArkFormulaError('#CYCLE!');
  }

  visiting.add(visitId);
  try {
   const tokens = tokenizeFormula(rawStr.slice(1));
   const ctx = {
    now,
    docRandomSeed: doc?.randomSeed || doc?.id || 'ark_seed',
    docRandomSeeds: doc?.randomSeeds && typeof doc.randomSeeds === 'object' ? doc.randomSeeds : {},
    sheetEvalNonce: Number(sheet?.evalNonce) || 0,
    currentSheetId: sid,
    currentCellKey: canon,
    currentColCount: sheet?.colCount || 26,
    resolveCell(refStr) {
     const parsed = parseRangeRef(refStr, null);
     if (!parsed) throw new ArkFormulaError('#REF!');
     const targetSid = parsed.sheetName ? resolveSheetId(parsed.sheetName, null) : sid;
     if (!targetSid || !sheets[targetSid]) throw new ArkFormulaError('#REF!');
     const target = evalCell(targetSid, parsed.start.key);
     if (target.error) throw new ArkFormulaError(target.error);
     return target.value;
    },
    resolveRange(refStr) {
     const parsed = parseRangeRef(refStr, null);
     if (!parsed) throw new ArkFormulaError('#REF!');
     const targetSid = parsed.sheetName ? resolveSheetId(parsed.sheetName, null) : sid;
     if (!targetSid || !sheets[targetSid]) throw new ArkFormulaError('#REF!');
     const rows = parsed.end.row - parsed.start.row + 1;
     const cols = parsed.end.col - parsed.start.col + 1;
     const matrix = [];
     const values = [];
     for (let r = parsed.start.row; r <= parsed.end.row; r++) {
      const rowArr = [];
      for (let c = parsed.start.col; c <= parsed.end.col; c++) {
       const res = evalCell(targetSid, cellKey(c, r));
       const val = res.error ? res.error : res.value;
       rowArr.push(val);
       values.push(val);
      }
      matrix.push(rowArr);
     }
     return {__range: true, rows, cols, matrix, values};
    },
    resolveColumnRange(colA, colB, sheetName = null) {
     const targetSid = sheetName ? resolveSheetId(sheetName, null) : sid;
     if (!targetSid || !sheets[targetSid]) throw new ArkFormulaError('#REF!');
     const targetSheet = sheets[targetSid];
     const c1 = Math.min(colA, colB);
     const c2 = Math.max(colA, colB);
     let maxRow = Math.max(0, (targetSheet.rowCount || 25) - 1);
     const entries = [];
     for (const k of Object.keys(targetSheet.cells || {})) {
      const p = parseCellKey(k);
      if (!p || p.col < c1 || p.col > c2) continue;
      if (p.row > maxRow) maxRow = p.row;
      const cellRec = targetSheet.cells[k];
      if (!cellRec || cellRec.raw === undefined || cellRec.raw === null || cellRec.raw === '') continue;
      entries.push({c: p.col, r: p.row, key: p.key});
     }
     entries.sort((a, b) => a.r - b.r || a.c - b.c);
     const values = [];
     const matrix = [];
     for (const ent of entries) {
      // Exkludera sig själv (t.ex. D12 med =SUM(D)) samt aktiva/nedströms beroende celler så #CYCLE! inte uppstår
      if (targetSid === sid && ent.key === canon) continue;
      const entFull = `${targetSid}!${ent.key}`;
      const entVisit = docId ? `${docId}:${entFull}` : entFull;
      if (visiting.has(entVisit)) continue;
      if (targetSid === sid && cellFormulaDependsOn(targetSid, ent.key, canon)) continue;
      const res = evalCell(targetSid, ent.key);
      const val = res.error ? res.error : res.value;
      values.push(val);
      matrix.push([val]);
     }
     return {__range: true, rows: Math.max(1, maxRow + 1), cols: c2 - c1 + 1, matrix, values};
    },
    resolveNamedRange(name) {
     const low = String(name ?? '')
      .trim()
      .toLowerCase();
     for (const checkSid of [sid, ...sheetOrder]) {
      const ranges = sheets[checkSid]?.namedRanges || {};
      for (const nr of Object.values(ranges)) {
       if (
        String(nr?.name ?? '')
         .trim()
         .toLowerCase() === low &&
        nr.range
       ) {
        const parsed = parseRangeRef(nr.range, sheets[checkSid]?.name);
        if (!parsed) continue;
        if (parsed.start.key === parsed.end.key) {
         return ctx.resolveCell(nr.range.includes('!') ? nr.range : `${sheets[checkSid].name}!${nr.range}`);
        }
        return ctx.resolveRange(nr.range.includes('!') ? nr.range : `${sheets[checkSid].name}!${nr.range}`);
       }
      }
     }
     return undefined;
    },
    resolveConstant(rawKey) {
     const low = String(rawKey || '')
      .trim()
      .replace(/^@?konst\./i, '')
      .toLowerCase();
     const hit = constList.find(c => String(c?.key || '').toLowerCase() === low || c?.id === rawKey);
     if (!hit) throw new ArkFormulaError('#REF!');
     if (guestActor && hit.visibility !== 'public-approved') throw new ArkFormulaError('#AUTH!');
     return hit.value;
    },
    resolveExternalRef(rawRef) {
     if (typeof opts.resolveExternalRef !== 'function') throw new ArkFormulaError('#REF!');
     const res = opts.resolveExternalRef(rawRef, visiting);
     if (res?.blocked) throw new ArkFormulaError('#AUTH!');
     if (!res || !res.ok) throw new ArkFormulaError(res?.error || '#REF!');
     return res.__range ? res : res.value;
    }
   };

   const rawResult = evalExpressionTokens(tokens, ctx);
   const value = rawResult && rawResult.__range ? (rawResult.values[0] ?? '') : rawResult;
   const error = isArkError(value) ? value : null;
   const numeric = typeof value === 'number' && Number.isFinite(value) ? value : null;
   const display = error ? error : formatCellValue(value, colType, colMeta);
   const rec = {raw: rawStr, value, display, error, numeric, isFormula: true};
   memo.set(fullId, rec);
   return rec;
  } catch (err) {
   const code = err instanceof ArkFormulaError ? err.code : '#ERR!';
   const rec = {raw: rawStr, value: code, display: code, error: code, numeric: null, isFormula: true};
   memo.set(fullId, rec);
   return rec;
  } finally {
   visiting.delete(visitId);
  }
 }

 const outSheets = {};
 for (const sid of sheetOrder) {
  const sheet = sheets[sid];
  const cells = {};
  for (const key of Object.keys(sheet.cells || {})) {
   cells[key] = evalCell(sid, key);
  }
  outSheets[sid] = {id: sid, name: sheet.name, cells};
 }
 return {sheets: outSheets};
}

/** Utvärdera ett enskilt blad (använder hela arbetsboken för tvärbladsreferenser). */
export function evaluateSheet(doc, sheetId, opts = {}) {
 const wb = evaluateWorkbook(doc, opts);
 return wb.sheets[sheetId] || {id: sheetId, name: '', cells: {}};
}

export const ARK_FUNCTION_CATALOG = Object.freeze([
 {name: 'SUMMA', syntax: 'SUMMA(område)', desc: 'Summerar alla tal i ett område', category: 'Bas', popular: true},
 {name: 'SUM', syntax: 'SUM(range)', desc: 'Engelskt alias för SUMMA', category: 'Bas', aliasOf: 'SUMMA'},
 {name: 'MEDEL', syntax: 'MEDEL(område)', desc: 'Beräknar aritmetiskt medelvärde', category: 'Bas', popular: true},
 {name: 'AVERAGE', syntax: 'AVERAGE(range)', desc: 'Engelskt alias för MEDEL', category: 'Bas', aliasOf: 'MEDEL'},
 {name: 'ANTAL', syntax: 'ANTAL(område)', desc: 'Räknar antal celler med tal', category: 'Bas', popular: true},
 {name: 'COUNT', syntax: 'COUNT(range)', desc: 'Engelskt alias för ANTAL', category: 'Bas', aliasOf: 'ANTAL'},
 {name: 'ANTALV', syntax: 'ANTALV(område)', desc: 'Räknar alla icke-tomma celler', category: 'Bas'},
 {name: 'COUNTA', syntax: 'COUNTA(range)', desc: 'Engelskt alias för ANTALV', category: 'Bas', aliasOf: 'ANTALV'},
 {name: 'MIN', syntax: 'MIN(område)', desc: 'Hittar minsta värdet', category: 'Bas', popular: true},
 {name: 'MAX', syntax: 'MAX(område)', desc: 'Hittar största värdet', category: 'Bas', popular: true},
 {name: 'MEDIAN', syntax: 'MEDIAN(område)', desc: 'Beräknar medianvärdet', category: 'Statistik'},
 {name: 'OM', syntax: 'OM(villkor; sant; falskt)', desc: 'Returnerar olika värden beroende på villkor', category: 'Logik', popular: true},
 {name: 'IF', syntax: 'IF(cond; trueVal; falseVal)', desc: 'Engelskt alias för OM', category: 'Logik', aliasOf: 'OM'},
 {name: 'OMFEL', syntax: 'OMFEL(uttryck; ersättning)', desc: 'Ersätter formelfel som #DIV/0! med eget värde', category: 'Logik'},
 {name: 'IFERROR', syntax: 'IFERROR(expr; fallback)', desc: 'Engelskt alias för OMFEL', category: 'Logik', aliasOf: 'OMFEL'},
 {name: 'OCH', syntax: 'OCH(v1; v2; …)', desc: 'Sant om alla villkor är sanna', category: 'Logik'},
 {name: 'AND', syntax: 'AND(v1; v2; …)', desc: 'Engelskt alias för OCH', category: 'Logik', aliasOf: 'OCH'},
 {name: 'ELLER', syntax: 'ELLER(v1; v2; …)', desc: 'Sant om minst ett villkor är sant', category: 'Logik'},
 {name: 'OR', syntax: 'OR(v1; v2; …)', desc: 'Engelskt alias för ELLER', category: 'Logik', aliasOf: 'ELLER'},
 {name: 'ICKE', syntax: 'ICKE(villkor)', desc: 'Vänder sant till falskt och tvärtom', category: 'Logik'},
 {name: 'NOT', syntax: 'NOT(cond)', desc: 'Engelskt alias för ICKE', category: 'Logik', aliasOf: 'ICKE'},
 {name: 'SUMMA.OM', syntax: 'SUMMA.OM(område; villkor; [summaområde])', desc: 'Summerar celler som matchar villkor', category: 'Villkor', popular: true},
 {name: 'SUMIF', syntax: 'SUMIF(range; criteria; [sumRange])', desc: 'Engelskt alias för SUMMA.OM', category: 'Villkor', aliasOf: 'SUMMA.OM'},
 {name: 'ANTAL.OM', syntax: 'ANTAL.OM(område; villkor)', desc: 'Räknar celler som matchar villkor', category: 'Villkor'},
 {name: 'COUNTIF', syntax: 'COUNTIF(range; criteria)', desc: 'Engelskt alias för ANTAL.OM', category: 'Villkor', aliasOf: 'ANTAL.OM'},
 {name: 'AVRUNDA', syntax: 'AVRUNDA(tal; antal_siffror)', desc: 'Avrundar tal till angivna decimaler', category: 'Matte'},
 {name: 'ROUND', syntax: 'ROUND(num; digits)', desc: 'Engelskt alias för AVRUNDA', category: 'Matte', aliasOf: 'AVRUNDA'},
 {name: 'ABS', syntax: 'ABS(tal)', desc: 'Absolutbelopp utan tecken', category: 'Matte'},
 {name: 'FLOOR', syntax: 'FLOOR(tal; [steg])', desc: 'Avrundar nedåt', category: 'Matte'},
 {name: 'CEIL', syntax: 'CEIL(tal; [steg])', desc: 'Avrundar uppåt', category: 'Matte'},
 {name: 'INT', syntax: 'INT(tal)', desc: 'Närmaste lägre heltal', category: 'Matte'},
 {name: 'SQRT', syntax: 'SQRT(tal)', desc: 'Kvadratrot', category: 'Matte'},
 {name: 'POW', syntax: 'POW(bas; exponent)', desc: 'Upphöjer bas med exponent', category: 'Matte'},
 {name: 'MOD', syntax: 'MOD(tal; nämnare)', desc: 'Rest vid division', category: 'Matte'},
 {name: 'CONCAT', syntax: 'CONCAT(a; b; …)', desc: 'Slår ihop text och värden', category: 'Text'},
 {name: 'LÄNGD', syntax: 'LÄNGD(text)', desc: 'Antal tecken i text', category: 'Text'},
 {name: 'LEN', syntax: 'LEN(text)', desc: 'Engelskt alias för LÄNGD', category: 'Text', aliasOf: 'LÄNGD'},
 {name: 'VERSALER', syntax: 'VERSALER(text)', desc: 'Gör om text till VERSALER', category: 'Text'},
 {name: 'UPPER', syntax: 'UPPER(text)', desc: 'Engelskt alias för VERSALER', category: 'Text', aliasOf: 'VERSALER'},
 {name: 'GEMENER', syntax: 'GEMENER(text)', desc: 'Gör om text till gemener', category: 'Text'},
 {name: 'LOWER', syntax: 'LOWER(text)', desc: 'Engelskt alias för GEMENER', category: 'Text', aliasOf: 'GEMENER'},
 {name: 'RENSA', syntax: 'RENSA(text)', desc: 'Tar bort inledande och avslutande mellanslag', category: 'Text'},
 {name: 'TRIM', syntax: 'TRIM(text)', desc: 'Engelskt alias för RENSA', category: 'Text', aliasOf: 'RENSA'},
 {name: 'VÄNSTER', syntax: 'VÄNSTER(text; [n])', desc: 'Första n tecknen från vänster', category: 'Text'},
 {name: 'LEFT', syntax: 'LEFT(text; [n])', desc: 'Engelskt alias för VÄNSTER', category: 'Text', aliasOf: 'VÄNSTER'},
 {name: 'HÖGER', syntax: 'HÖGER(text; [n])', desc: 'Sista n tecknen från höger', category: 'Text'},
 {name: 'RIGHT', syntax: 'RIGHT(text; [n])', desc: 'Engelskt alias för HÖGER', category: 'Text', aliasOf: 'HÖGER'},
 {name: 'INDEX', syntax: 'INDEX(område; rad; [kolumn])', desc: 'Hämtar värde på viss rad/kolumn', category: 'Sök'},
 {name: 'PASSA', syntax: 'PASSA(sök; område; [typ])', desc: 'Returnerar position i ett område', category: 'Sök'},
 {name: 'MATCH', syntax: 'MATCH(lookup; range; [type])', desc: 'Engelskt alias för PASSA', category: 'Sök', aliasOf: 'PASSA'},
 {name: 'LETARAD', syntax: 'LETARAD(sök; tabell; kolumn; [exakt])', desc: 'Slår upp värde i första kolumnen', category: 'Sök', popular: true},
 {name: 'VLOOKUP', syntax: 'VLOOKUP(lookup; table; col; [approx])', desc: 'Engelskt alias för LETARAD', category: 'Sök', aliasOf: 'LETARAD'},
 {name: 'XLOOKUP', syntax: 'XLOOKUP(sök; sökområde; retur; [saknas])', desc: 'Flexibelt uppslag mellan två kolumner', category: 'Sök'},
 {name: 'IDAG', syntax: 'IDAG()', desc: 'Dagens datum (ÅÅÅÅ-MM-DD)', category: 'Datum'},
 {name: 'TODAY', syntax: 'TODAY()', desc: 'Engelskt alias för IDAG', category: 'Datum', aliasOf: 'IDAG'},
 {name: 'NU', syntax: 'NU()', desc: 'Dagens datum och tid', category: 'Datum'},
 {name: 'NOW', syntax: 'NOW()', desc: 'Engelskt alias för NU', category: 'Datum', aliasOf: 'NU'},
 {name: 'SLUMP', syntax: 'SLUMP([min]; [max]; [grupp])', desc: 'Deterministiskt slumptal eller heltal i intervall', category: 'Data & Slump', popular: true},
 {name: 'RANDOM', syntax: 'RANDOM([min]; [max]; [group])', desc: 'Engelskt alias för SLUMP', category: 'Data & Slump', aliasOf: 'SLUMP'},
 {
  name: 'VAL',
  syntax: 'VAL(alt1; alt2; … | område)',
  desc: 'Väljer deterministiskt ett alternativ eller från cellområde',
  category: 'Data & Slump',
  popular: true
 },
 {
  name: 'EXEMPEL',
  syntax: 'EXEMPEL(kategori; [grupp])',
  desc: 'Genererar syntetiskt svenskt värde (namn, stad, roll, kund, lorem)',
  category: 'Data & Slump',
  popular: true
 },
 {name: 'SERIE', syntax: 'SERIE(antal; [kol]; [start]; [steg])', desc: 'Skapar en talsekvens', category: 'Data & Slump'}
]);

/** Matcha formelfunktioner och namngivna områden för autocomplete vid markörpositionen. */
export function matchFormulaAutocomplete(input, cursorPos = null, namedRanges = []) {
 const str = String(input ?? '');
 if (!str.startsWith('=')) return null;
 const pos = Math.max(0, Math.min(str.length, cursorPos === null || cursorPos === undefined ? str.length : Math.trunc(Number(cursorPos) || 0)));
 if (pos === 0) return null;

 // Kontrollera att markören inte står inuti en strängliteral "..."
 let inQuotes = false;
 for (let i = 1; i < pos; i++) {
  if (str[i] === '"') inQuotes = !inQuotes;
 }
 if (inQuotes) return null;

 const delimiters = '=();,+-*/^&<> \t\n';
 let tokenStart = pos;
 while (tokenStart > 1 && !delimiters.includes(str[tokenStart - 1])) {
  tokenStart--;
 }
 const query = str.slice(tokenStart, pos);
 if (query.startsWith("'") || query.startsWith('"')) return null;

 // Visa populära funktioner direkt när man skriver '=' utan tecken än
 if (!query) {
  if (tokenStart !== 1 || pos !== 1) return null;
  const items = ARK_FUNCTION_CATALOG.filter(f => f.popular)
   .slice(0, 10)
   .map(f => ({
    name: f.name,
    syntax: f.syntax,
    desc: f.desc,
    kind: 'func',
    insertText: `${f.name}(`
   }));
  return {tokenStart: 1, tokenEnd: 1, query: '', items};
 }

 // Ignorera rena tal eller uppenbara cellreferenser med radnummer (t.ex. C2, $B$4)
 if (/^[0-9.,]+$/.test(query) || /^\$?[A-Za-z]{1,4}\$?[1-9][0-9]*$/.test(query)) {
  return null;
 }

 const upperQ = query.toUpperCase();
 const fnEntries = ARK_FUNCTION_CATALOG.map(f => ({
  name: f.name,
  syntax: f.syntax,
  desc: f.desc,
  kind: 'func',
  insertText: `${f.name}(`,
  isAlias: Boolean(f.aliasOf)
 }));
 const rangeEntries = (Array.isArray(namedRanges) ? namedRanges : [])
  .filter(nr => nr?.name)
  .map(nr => ({
   name: String(nr.name),
   syntax: `${nr.name} -> ${nr.range || ''}`,
   desc: nr.kind === 'kpi' ? 'Namngivet KPI-område' : 'Namngivet område',
   kind: 'range',
   insertText: String(nr.name),
   isAlias: false
  }));

 const all = [...fnEntries, ...rangeEntries];
 const prefix = [];
 const sub = [];
 for (const item of all) {
  const up = item.name.toUpperCase();
  if (up.startsWith(upperQ)) prefix.push(item);
  else if (up.includes(upperQ)) sub.push(item);
 }
 prefix.sort((a, b) => Number(a.isAlias) - Number(b.isAlias) || a.name.localeCompare(b.name, 'sv'));
 sub.sort((a, b) => Number(a.isAlias) - Number(b.isAlias) || a.name.localeCompare(b.name, 'sv'));
 const items = [...prefix, ...sub].slice(0, 10);
 return items.length ? {tokenStart, tokenEnd: pos, query, items} : null;
}

/** Hitta cell- och områdesreferenser i en formelsträng med stabil färgindex för visuell markering. */
export function extractFormulaRefTokens(formula) {
 const raw = String(formula ?? '');
 if (!raw.startsWith('=')) return [];
 const out = [];
 const colorByRef = new Map();
 let i = 1;
 while (i < raw.length) {
  const ch = raw[i];
  if (ch === '"') {
   let j = i + 1;
   while (j < raw.length) {
    if (raw[j] === '"' && raw[j + 1] === '"') j += 2;
    else if (raw[j] === '"') {
     j++;
     break;
    } else j++;
   }
   i = j;
   continue;
  }
  const rest = raw.slice(i);
  const quotedMatch = rest.match(/^'(?:[^']|'')+'!\$?[A-Za-z]{1,4}\$?[1-9][0-9]{0,5}(?::\$?[A-Za-z]{1,4}\$?[1-9][0-9]{0,5})?/);
  if (quotedMatch) {
   const ref = quotedMatch[0];
   const key = ref.toUpperCase();
   if (!colorByRef.has(key)) colorByRef.set(key, colorByRef.size % 6);
   out.push({ref, start: i, end: i + ref.length, colorIdx: colorByRef.get(key)});
   i += ref.length;
   continue;
  }
  const prev = i > 0 ? raw[i - 1] : '';
  const canStart = !/[A-Za-z0-9_.]/.test(prev);
  if (canStart) {
   const plainMatch = rest.match(
    /^(?:[A-Za-zÅÄÖåäö_][A-Za-z0-9ÅÄÖåäö_.-]*!)?\$?[A-Za-z]{1,4}\$?[1-9][0-9]{0,5}(?::\$?[A-Za-z]{1,4}\$?[1-9][0-9]{0,5})?(?![A-Za-z0-9_(])/
   );
   if (plainMatch) {
    const ref = plainMatch[0];
    const cleanCheck = ref.includes('!') ? ref.split('!').pop() : ref;
    const firstPart = cleanCheck.split(':')[0];
    if (parseCellKey(firstPart)) {
     const key = ref.toUpperCase();
     if (!colorByRef.has(key)) colorByRef.set(key, colorByRef.size % 6);
     out.push({ref, start: i, end: i + ref.length, colorIdx: colorByRef.get(key)});
     i += ref.length;
     continue;
    }
   }
   const colMatch = rest.match(/^(?:[A-Za-zÅÄÖåäö_][A-Za-z0-9ÅÄÖåäö_.-]*!)?(\$?[A-Za-z]{1,2}:\$?[A-Za-z]{1,2}|\$?[A-Za-z])(?![A-Za-z0-9_(])/);
   if (colMatch && parseColumnRangeRef(colMatch[0])) {
    const ref = colMatch[0];
    const key = ref.toUpperCase();
    if (!colorByRef.has(key)) colorByRef.set(key, colorByRef.size % 6);
    out.push({ref, start: i, end: i + ref.length, colorIdx: colorByRef.get(key)});
    i += ref.length;
    continue;
   }
  }
  i++;
 }
 return out;
}

/** Förhandsgranska resultatet av en pågående formel utan att ändra originaldokumentet. */
export function previewFormulaResult(doc, sheetId, targetKey, draftFormula) {
 if (!doc || !sheetId || !doc.sheets?.[sheetId]) return null;
 const raw = String(draftFormula ?? '');
 if (!raw.startsWith('=')) return null;
 const parsed = parseCellKey(targetKey);
 const canon = parsed?.key || String(targetKey || 'A1').toUpperCase();
 const sheet = doc.sheets[sheetId];
 const previewDoc = {
  ...doc,
  sheets: {
   ...doc.sheets,
   [sheetId]: {
    ...sheet,
    cells: {
     ...(sheet.cells || {}),
     [canon]: {raw}
    }
   }
  }
 };
 const wb = evaluateWorkbook(previewDoc);
 const rec = wb.sheets?.[sheetId]?.cells?.[canon];
 return rec ? {display: rec.display, value: rec.value, numeric: rec.numeric, error: rec.error} : null;
}

/**
 * Smalnar av ett markerat område (t.ex. 3 hela rader) till de numeriska cellerna inom markeringen
 * och föreslår placeringsmål nedanför respektive till höger.
 */
export function resolveSmartRangeForQuickCalc(sheet, evalCells = {}, bounds = {c1: 0, c2: 0, r1: 0, r2: 0}) {
 const c1 = Math.min(bounds.c1 ?? 0, bounds.c2 ?? 0);
 const c2 = Math.max(bounds.c1 ?? 0, bounds.c2 ?? 0);
 const r1 = Math.min(bounds.r1 ?? 0, bounds.r2 ?? 0);
 const r2 = Math.max(bounds.r1 ?? 0, bounds.r2 ?? 0);
 const frozen = sheet?.frozenRows || 0;

 const collectNumeric = skipFrozen => {
  const hits = [];
  for (let r = r1; r <= r2; r++) {
   if (skipFrozen && r < frozen) continue;
   for (let c = c1; c <= c2; c++) {
    const k = cellKey(c, r);
    const rec = evalCells?.[k];
    if (!rec || rec.display === '') continue;
    if ((typeof rec.numeric === 'number' && Number.isFinite(rec.numeric)) || (typeof rec.value === 'number' && Number.isFinite(rec.value))) {
     hits.push({c, r, k});
    }
   }
  }
  return hits;
 };

 let hits = collectNumeric(true);
 if (!hits.length) hits = collectNumeric(false);

 if (hits.length > 0) {
  const nc1 = Math.min(...hits.map(h => h.c));
  const nc2 = Math.max(...hits.map(h => h.c));
  const nr1 = Math.min(...hits.map(h => h.r));
  const nr2 = Math.max(...hits.map(h => h.r));
  const rangeRef = nc1 === nc2 && nr1 === nr2 ? cellKey(nc1, nr1) : `${cellKey(nc1, nr1)}:${cellKey(nc2, nr2)}`;
  return {
   c1: nc1,
   c2: nc2,
   r1: nr1,
   r2: nr2,
   rangeRef,
   belowKey: cellKey(nc1, nr2 + 1),
   rightKey: cellKey(nc2 + 1, nr1),
   numCount: hits.length
  };
 }

 const rangeRef = c1 === c2 && r1 === r2 ? cellKey(c1, r1) : `${cellKey(c1, r1)}:${cellKey(c2, r2)}`;
 return {
  c1,
  c2,
  r1,
  r2,
  rangeRef,
  belowKey: cellKey(c1, r2 + 1),
  rightKey: cellKey(c2 + 1, r1),
  numCount: 0
 };
}

/** Bygg en snabbräkningsformel t.ex. '=SUMMA(C2:C4)'. */
export function buildQuickCalcFormula(fnName, rangeRef) {
 const fn =
  String(fnName || 'SUMMA')
   .trim()
   .toUpperCase() || 'SUMMA';
 return `=${fn}(${rangeRef})`;
}

export {solveGoalSeek} from './goalSeek.mjs';
