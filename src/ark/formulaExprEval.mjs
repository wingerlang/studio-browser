// Rekursiv nedåtgående uttrycksutvärderare för tokeniserade formler i Concept | Ark.

import {callBuiltinFunction} from './formulaFunctions.mjs';
import {ArkFormulaError, isArkError, parseColumnOnlyRef, parseColumnRangeRef} from './formulaRanges.mjs';
import {COMPARISON_OPS, compareValues, toNumber} from './formulaTokens.mjs';

export function evalExpressionTokens(tokens, ctx) {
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
     const baseFn = slice.length === 0 ? () => '' : () => evalExpressionTokens(slice, ctx);
     const thunk = Object.assign(baseFn, {tokens: slice});
     argSlices.push(thunk);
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
