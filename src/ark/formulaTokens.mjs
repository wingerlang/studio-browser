// Formel-tokeniserare och värdekonvertering/jämförelse för Concept | Ark.

import {parseNumericInput} from './formulaFormat.mjs';
import {ArkFormulaError, isArkError, parseCellKey, parseColumnRangeRef} from './formulaRanges.mjs';

export const COMPARISON_OPS = ['<=', '>=', '<>', '!=', '==', '=', '<', '>'];
const TOKEN_CACHE = new Map();

export function tokenizeFormula(expr) {
 if (TOKEN_CACHE.has(expr)) return TOKEN_CACHE.get(expr);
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

  // Tal (inkl. decimalpunkt, exponent, % samt probabilistiska suffix som 120k och 1.5m)
  if (/[0-9]/.test(ch) || (ch === '.' && /[0-9]/.test(expr[i + 1] || ''))) {
   const m = expr.slice(i).match(/^(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+|%|[kmKM](?![A-Za-zÅÄÖåäö0-9_]))?/);
   if (m) {
    const raw = m[0];
    const last = raw.slice(-1).toLowerCase();
    const isPct = last === '%';
    const scale = isPct ? 0.01 : last === 'k' ? 1000 : last === 'm' ? 1e6 : 1;
    const num = Number(scale === 1 ? raw : raw.slice(0, -1));
    tokens.push({type: 'number', value: num * scale, ...(isPct ? {isPercent: true} : {})});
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

  // Extern Ark-, Notes-, Pulse-, Board-, Entra- eller grafreferens: Ark@doc@range / Notes@doc / Pulse@doc / Board@doc / ref:... / @person
  const extMatch = expr
   .slice(i)
   .match(
    /^(?:ref:(?:ark|konst|const|entra|stream|notes|pulse|puls|board|whiteboard):[A-Za-z0-9_:-]+|(?:Ark|Notes|Pulse|Puls|Board|Whiteboard)@[^\s@!|{}()[\],;"]+(?:[@!][^\s@!|{}()[\],;"]+)*|@[A-Za-zÅÄÖåäö_][A-Za-z0-9ÅÄÖåäö_.-]*)/i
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
 if (TOKEN_CACHE.size > 600) TOKEN_CACHE.clear();
 TOKEN_CACHE.set(expr, tokens);
 return tokens;
}

export function toNumber(v) {
 if (isArkError(v)) throw new ArkFormulaError(v);
 if (typeof v === 'number') return v;
 if (typeof v === 'boolean') return v ? 1 : 0;
 if (v === null || v === undefined || v === '') return 0;
 const parsed = parseNumericInput(v);
 if (parsed) return parsed.numeric;
 throw new ArkFormulaError('#VALUE!');
}

export function toBool(v) {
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

export function compareValues(a, b) {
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

export function matchesCriterion(cellVal, crit) {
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
