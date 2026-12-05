// Omskrivning, skiftning, F4-låsning och färgmarkering av formelreferenser för Concept | Ark.

import {colIndexToLabel, colLabelToIndex, parseCellKey, parseColumnOnlyRef, parseColumnRangeRef} from './formulaRanges.mjs';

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
