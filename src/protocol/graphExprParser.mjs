// Tokeniserare, felklasser och tabell-/kolumnhjälpare för {{ ... }}-uttryck i Concept Graph (ZERO eval / new Function).

import {parseNumericInput} from '../ark/formula.mjs';
import {GRAPH_BLOCKED_LABEL, normalizeColName} from './graphBuiltins.mjs';
import {parseGraphRefToken} from './graphRefs.mjs';

export class GraphBlockedError extends Error {
 constructor(display = GRAPH_BLOCKED_LABEL, code = '#AUTH!') {
  super(display);
  this.code = code;
 }
}

export class GraphCycleError extends Error {
 constructor() {
  super('#CYCLE!');
 }
}

export class GraphRefError extends Error {
 constructor(code = '#REF!') {
  super(code);
 }
}

export function tokenizeGraphExpr(expr) {
 const tokens = [];
 let i = 0;
 while (i < expr.length) {
  const ch = expr[i];
  if (/\s/.test(ch)) {
   i += 1;
   continue;
  }
  // [[ref:...]] stabil referenstag (inkl. ev. .egenskap efteråt, t.ex. [[ref:entra:...|@daniel]].office)
  if (expr.slice(i, i + 6).toLowerCase() === '[[ref:') {
   const end = expr.indexOf(']]', i);
   if (end > i) {
    const restMatch = expr.slice(end + 2).match(/^\.[A-Za-zÅÄÖåäö0-9_.-]+/);
    const fullEnd = end + 2 + (restMatch ? restMatch[0].length : 0);
    tokens.push({type: 'ref', value: expr.slice(i, fullEnd)});
    i = fullEnd;
    continue;
   }
  }
  // Strängliteral
  if (ch === '"' || ch === "'") {
   const q = ch;
   let j = i + 1;
   let str = '';
   while (j < expr.length) {
    if (expr[j] === '\\' && j + 1 < expr.length) {
     str += expr[j + 1];
     j += 2;
    } else if (expr[j] === q) {
     j += 1;
     break;
    } else {
     str += expr[j];
     j += 1;
    }
   }
   tokens.push({type: 'string', value: str});
   i = j;
   continue;
  }
  // Jämförelseoperatorer
  const cmp = ['<=', '>=', '<>', '!=', '==', '=', '<', '>'].find(op => expr.startsWith(op, i));
  if (cmp) {
   tokens.push({type: 'op', value: cmp});
   i += cmp.length;
   continue;
  }
  if ('+-*/&(),;'.includes(ch)) {
   tokens.push({type: ch === '(' ? 'lparen' : ch === ')' ? 'rparen' : ch === ',' || ch === ';' ? 'sep' : 'op', value: ch});
   i += 1;
   continue;
  }
  // Tal (inkl. valfritt %-suffix, t.ex. 25% -> 0.25, 12.5% -> 0.125)
  if (/[0-9]/.test(ch) || (ch === '.' && /[0-9]/.test(expr[i + 1] || ''))) {
   const m = expr.slice(i).match(/^(?:\d+\.?\d*|\.\d+)/);
   if (m) {
    const nextPos = i + m[0].length;
    const isPct = expr[nextPos] === '%';
    tokens.push(isPct ? {type: 'number', value: Number(m[0]) / 100, percent: true} : {type: 'number', value: Number(m[0])});
    i = nextPos + (isPct ? 1 : 0);
    continue;
   }
  }
  // Ark@..., ref:..., @konst..., konst... eller funktionsnamn / kolumnnamn
  const wordMatch = expr.slice(i).match(/^(@?[A-Za-zÅÄÖåäö_][A-Za-z0-9ÅÄÖåäö_.@!:-]*)/);
  if (wordMatch) {
   const raw = wordMatch[1];
   if (expr[i + raw.length] === '(') {
    tokens.push({type: 'func', value: raw.toLowerCase()});
   } else if (/^(true|sant)$/i.test(raw)) {
    tokens.push({type: 'bool', value: true});
   } else if (/^(false|falskt)$/i.test(raw)) {
    tokens.push({type: 'bool', value: false});
   } else if (parseGraphRefToken(raw)) {
    tokens.push({type: 'ref', value: raw});
   } else {
    tokens.push({type: 'ident', value: raw});
   }
   i += raw.length;
   continue;
  }
  return null;
 }
 return tokens;
}

export function toNum(v) {
 if (typeof v === 'number') return v;
 if (typeof v === 'boolean') return v ? 1 : 0;
 const p = parseNumericInput(v);
 return p ? p.numeric : 0;
}

export function extractColumnNumbers(arg, colName = null) {
 if (!arg) return [];
 if (arg.__table) {
  const hdrIdx = colName ? arg.headers.findIndex(h => normalizeColName(h) === normalizeColName(colName)) : -1;
  const pool = hdrIdx >= 0 ? arg.tableRows.map(r => r[hdrIdx]) : colName ? [] : arg.values;
  const nums = [];
  for (const v of pool) {
   if (typeof v === 'number' && Number.isFinite(v)) nums.push(v);
   else {
    const p = parseNumericInput(v);
    if (p) nums.push(p.numeric);
   }
  }
  return nums;
 }
 const p = parseNumericInput(arg);
 return typeof arg === 'number' ? [arg] : p ? [p.numeric] : [];
}

export function evalGraphFilter(table, predTokens) {
 if (!table?.__table) throw new GraphRefError('#VALUE!');
 // Förväntar colName <op> value (t.ex. status="Ledig" eller pris > 5000)
 if (!predTokens || predTokens.length < 3 || predTokens[1]?.type !== 'op') throw new GraphRefError('#ERR!');
 const colKey = normalizeColName(predTokens[0].value);
 const op = predTokens[1].value;
 const rhsTok = predTokens[2];
 const rhs = rhsTok.value;

 const keepIndices = [];
 table.objects.forEach((rowObj, idx) => {
  const cellVal = rowObj[colKey] ?? '';
  const numL = typeof cellVal === 'number' ? cellVal : parseNumericInput(cellVal)?.numeric;
  const numR = typeof rhs === 'number' ? rhs : parseNumericInput(rhs)?.numeric;
  const bothNum = typeof numL === 'number' && typeof numR === 'number' && Number.isFinite(numL) && Number.isFinite(numR);
  const cmp = bothNum ? numL - numR : String(cellVal).trim().toLowerCase().localeCompare(String(rhs).trim().toLowerCase(), 'sv');
  let ok = false;
  if (op === '=' || op === '==') ok = cmp === 0;
  else if (op === '!=' || op === '<>') ok = cmp !== 0;
  else if (op === '<') ok = cmp < 0;
  else if (op === '<=') ok = cmp <= 0;
  else if (op === '>') ok = cmp > 0;
  else if (op === '>=') ok = cmp >= 0;
  if (ok) keepIndices.push(idx);
 });

 const tableRows = keepIndices.map(i => table.tableRows[i]);
 const objects = keepIndices.map(i => table.objects[i]);
 return {
  ...table,
  rows: tableRows.length,
  tableRows,
  objects,
  matrix: tableRows,
  values: tableRows.flat()
 };
}

export function hasGraphExpressionConstructs(raw, tokens) {
 const directRef = parseGraphRefToken(raw);
 const hasGraphConstruct =
  Boolean(directRef) ||
  tokens.some(t => t.type === 'ref') ||
  /\[\[ref:|ref:(?:ark|konst|const|entra|stream|msg|notes|pulse|puls|board|whiteboard):|(?:Ark|Notes|Pulse|Puls|Board|Whiteboard)@|@?[A-Za-zÅÄÖåäö_][A-Za-z0-9ÅÄÖåäö_.-]*\.(?:KC|CS|team|manager|office|people)\b|@(?:offices|kontor|konst|const|stream)\b|\b(?:count|antal|filter|filtrera|sum|summa|avg|average|medel|min|max|first|första|join|sammanfoga|round|avrunda|mötestid|motestid|meeting_hours|tillgänglig|tillganglig|available_hours|teamstorlek|team_size|klara|done|att_göra|att_gora|todo|puls|pulse|board|whiteboard|lins|lens|händelser|handelser|events|deltagare|participants|attendees)\s*\(/i.test(
   raw
  );
 const hasPureMathOrString =
  !hasGraphConstruct &&
  !tokens.some(t => t.type === 'ident') &&
  tokens.some(t => (t.type === 'op' && ['+', '-', '*', '/', '&'].includes(t.value)) || t.percent);

 return hasGraphConstruct || hasPureMathOrString;
}
