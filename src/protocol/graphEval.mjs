// Utvärderare för {{ ... }}-uttryck, synkron matte/klocka och textupplösning i Concept Graph (ZERO eval / new Function).

import {ArkFormulaError} from '../ark/formula.mjs';
import {evaluateNotesChecklistFormula} from '../ark/notesFormulas.mjs';
import {ORG_ACCESS_ERROR, evalOrgFormula, isOrgFormulaName} from '../ark/orgFormulas.mjs';
import {evalBoardFormula, evalPulseFormula} from '../ark/suiteFormulas.mjs';
import {ENTRA_SOURCE_ID} from '../source/connectors/entraConnector.mjs';
import {isRegisteredWidgetInner, scanBalancedMustacheSpans} from '../suite/liveWidgetRegistry.mjs';
import {GRAPH_BLOCKED_LABEL, buildDocLookup, normalizeColName, resolveBuiltinConst} from './graphBuiltins.mjs';
import {
 GraphBlockedError,
 GraphCycleError,
 GraphRefError,
 evalGraphFilter,
 extractColumnNumbers,
 hasGraphExpressionConstructs,
 toNum,
 tokenizeGraphExpr
} from './graphExprParser.mjs';
import {parseGraphRefToken} from './graphRefs.mjs';
import {createGraphFormulaResolverCore} from './graphResolver.mjs';
import {evalWorkspaceGraphFormula, isWorkspaceGraphFormulaName} from './workspaceGraphResolver.mjs';

export function createGraphFormulaResolver(ctx = {}) {
 return createGraphFormulaResolverCore({evaluateGraphExpression, ...ctx});
}

function evalGraphFunctionCall(fnName, argSlices, evalArgVal, ctx, resolveGraphReference) {
 if (fnName === 'filter' || fnName === 'filtrera') {
  const tbl = evalArgVal(0);
  return evalGraphFilter(tbl, argSlices[1] || []);
 }
 if (fnName === 'count' || fnName === 'antal') {
  const target = evalArgVal(0);
  if (target?.__table) return target.tableRows.length;
  return target === '' || target === null || target === undefined ? 0 : 1;
 }
 const collectAggregateNumbers = () => {
  const target = evalArgVal(0);
  if (target?.__table) {
   const col = argSlices[1] ? String(evalArgVal(1)) : null;
   return extractColumnNumbers(target, col);
  }
  if (argSlices.length > 1) {
   const allNums = [];
   for (let i = 0; i < argSlices.length; i++) {
    allNums.push(...extractColumnNumbers(evalArgVal(i), null));
   }
   return allNums;
  }
  return extractColumnNumbers(target, null);
 };

 if (fnName === 'sum' || fnName === 'summa') {
  return collectAggregateNumbers().reduce((a, b) => a + b, 0);
 }
 if (fnName === 'avg' || fnName === 'average' || fnName === 'medel') {
  const nums = collectAggregateNumbers();
  if (!nums.length) throw new GraphRefError('#DIV/0!');
  return nums.reduce((a, b) => a + b, 0) / nums.length;
 }
 if (fnName === 'min' || fnName === 'max') {
  const nums = collectAggregateNumbers();
  if (!nums.length) return 0;
  return fnName === 'min' ? Math.min(...nums) : Math.max(...nums);
 }
 if (fnName === 'round' || fnName === 'avrunda') {
  const n = toNum(evalArgVal(0));
  const d = argSlices[1] ? Math.trunc(toNum(evalArgVal(1))) : 0;
  const f = 10 ** d;
  return Math.round(n * f) / f;
 }
 if (fnName === 'first' || fnName === 'första') {
  const target = evalArgVal(0);
  if (target?.__table) {
   const col = argSlices[1] ? normalizeColName(evalArgVal(1)) : '';
   return col ? (target.objects[0]?.[col] ?? '') : (target.tableRows[0]?.[0] ?? '');
  }
  return target;
 }
 if (fnName === 'join' || fnName === 'sammanfoga') {
  const target = evalArgVal(0);
  const col = argSlices[1] ? normalizeColName(evalArgVal(1)) : '';
  const sep = argSlices[2] ? String(evalArgVal(2)) : ', ';
  if (target?.__table) {
   return target.objects
    .map(o => (col ? o[col] : Object.values(o)[0]))
    .filter(v => v !== '' && v !== null && v !== undefined)
    .join(sep);
  }
  return String(target ?? '');
 }
 if (isOrgFormulaName(fnName)) {
  const {docsById: gById, docsList: gList} = buildDocLookup(ctx);
  const entraState =
   ctx.entraDoc?.state ||
   ctx.entraDoc ||
   gById.get(ENTRA_SOURCE_ID)?.state ||
   gById.get(ENTRA_SOURCE_ID) ||
   gList.find(r => (r?.id || r?.state?.id) === ENTRA_SOURCE_ID || r?.state?.connector?.kind === 'entra')?.state ||
   null;
  const thunks = argSlices.map((sl, i) =>
   Object.assign(() => evalArgVal(i), {
    tokens: sl.map(t => (t.type === 'ref' ? {type: 'extref', value: t.value} : t))
   })
  );
  try {
   return evalOrgFormula(fnName, thunks, {
    actor: ctx.actor || null,
    viewerPrincipalId: ctx.viewerPrincipalId || ctx.actor?.principalId || ctx.actor?.id || '',
    entraDoc: entraState,
    calendarCaches: ctx.calendarCaches || ctx.calendarCache || null,
    isSharedOfficeCalendar: ctx.isSharedOfficeCalendar,
    sharedAllowedPrincipalIds: ctx.sharedAllowedPrincipalIds,
    workdayHours: ctx.workdayHours,
    calendarWindow: ctx.calendarWindow,
    now: ctx.now,
    resolveExternalRefRaw: rawRef => resolveGraphReference(rawRef, ctx)
   });
  } catch (err) {
   if (err?.code === ORG_ACCESS_ERROR || err?.code === '#AUTH!') {
    throw new GraphBlockedError(GRAPH_BLOCKED_LABEL, ORG_ACCESS_ERROR);
   }
   throw new GraphRefError(err?.code || '#ERR!');
  }
 }
 if (fnName === 'klara' || fnName === 'done' || fnName === 'att_göra' || fnName === 'att_gora' || fnName === 'todo') {
  const target = evalArgVal(0);
  const heading = argSlices[1] ? evalArgVal(1) : '';
  return evaluateNotesChecklistFormula(fnName.toUpperCase(), target, heading, {...ctx, docsList: buildDocLookup(ctx).docsList});
 }
 if (isWorkspaceGraphFormulaName(fnName)) {
  return evalWorkspaceGraphFormula(fnName, argSlices, evalArgVal, ctx, {GraphBlockedError, GraphRefError, blockedLabel: GRAPH_BLOCKED_LABEL});
 }
 if (fnName === 'puls' || fnName === 'pulse' || fnName === 'board' || fnName === 'whiteboard') {
  try {
   const src = evalArgVal(0);
   const a1 = argSlices[1] ? evalArgVal(1) : undefined;
   const a2 = argSlices[2] ? evalArgVal(2) : undefined;
   const fCtx = {
    ...buildDocLookup(ctx),
    actor: ctx.actor,
    principalCtx: ctx.principalCtx,
    resolveExternalRef: r => resolveGraphReference(r, ctx)
   };
   if (fnName === 'puls' || fnName === 'pulse') return evalPulseFormula(src, a1, a2, fCtx);
   return evalBoardFormula(src, a1, a2, fCtx);
  } catch (err) {
   if (err instanceof ArkFormulaError) {
    if (err.code === '#AUTH!') throw new GraphBlockedError(GRAPH_BLOCKED_LABEL, '#AUTH!');
    throw new GraphRefError(err.code);
   }
   throw err;
  }
 }
 throw new GraphRefError('#NAME?');
}

/** Utvärdera ett enskilt uttryck eller referens mot Concept Graph. */
export function evaluateGraphExpression(expr, ctx = {}) {
 const raw = String(expr || '').trim();
 if (!raw) return {matched: false, ok: false};

 const tokens = tokenizeGraphExpr(raw);
 if (!tokens || !tokens.length) return {matched: false, ok: false};
 if (!hasGraphExpressionConstructs(raw, tokens)) return {matched: false, ok: false};

 const {resolveGraphReference} = createGraphFormulaResolver(ctx);

 try {
  const evalRefToken = tokVal => {
   const res = resolveGraphReference(tokVal);
   if (res.blocked) throw new GraphBlockedError(res.display || GRAPH_BLOCKED_LABEL, res.error || '#AUTH!');
   if (!res.ok) {
    if (res.error === '#CYCLE!') throw new GraphCycleError();
    throw new GraphRefError(res.error || '#REF!');
   }
   return res.__suiteDoc ? res : res.__table ? res : res.value;
  };

  const evalTokenStream = stream => {
   let pos = 0;
   const peek = () => stream[pos] || null;
   const consume = () => stream[pos++] || null;

   const evalAdd = () => {
    let left = evalMul();
    while (peek()?.type === 'op' && (peek().value === '+' || peek().value === '-' || peek().value === '&')) {
     const op = consume().value;
     const right = evalMul();
     if (op === '&') left = String(left ?? '') + String(right ?? '');
     else left = op === '+' ? toNum(left) + toNum(right) : toNum(left) - toNum(right);
    }
    return left;
   };

   const evalMul = () => {
    let left = evalUnary();
    while (peek()?.type === 'op' && (peek().value === '*' || peek().value === '/')) {
     const op = consume().value;
     const right = evalUnary();
     if (op === '/' && toNum(right) === 0) throw new GraphRefError('#DIV/0!');
     left = op === '*' ? toNum(left) * toNum(right) : toNum(left) / toNum(right);
    }
    return left;
   };

   const evalUnary = () => {
    if (peek()?.type === 'op' && (peek().value === '+' || peek().value === '-')) {
     const op = consume().value;
     const v = toNum(evalUnary());
     return op === '-' ? -v : v;
    }
    return evalPrimary();
   };

   const evalPrimary = () => {
    const tok = peek();
    if (!tok) throw new GraphRefError('#ERR!');
    if (tok.type === 'number' || tok.type === 'string' || tok.type === 'bool') {
     consume();
     return tok.value;
    }
    if (tok.type === 'ref') {
     consume();
     return evalRefToken(tok.value);
    }
    if (tok.type === 'lparen') {
     consume();
     const v = evalAdd();
     if (peek()?.type !== 'rparen') throw new GraphRefError('#ERR!');
     consume();
     return v;
    }
    if (tok.type === 'func') {
     const fnName = consume().value;
     if (peek()?.type !== 'lparen') throw new GraphRefError('#ERR!');
     consume();
     const argSlices = [];
     if (peek()?.type !== 'rparen') {
      while (true) {
       const start = pos;
       let depth = 0;
       while (pos < stream.length) {
        const t = stream[pos];
        if (t.type === 'lparen') depth += 1;
        else if (t.type === 'rparen') {
         if (depth === 0) break;
         depth -= 1;
        } else if (t.type === 'sep' && depth === 0) break;
        pos += 1;
       }
       argSlices.push(stream.slice(start, pos));
       if (peek()?.type === 'sep') {
        consume();
        continue;
       }
       break;
      }
     }
     if (peek()?.type !== 'rparen') throw new GraphRefError('#ERR!');
     consume();

     const evalArgVal = idx => {
      const slice = argSlices[idx];
      if (!slice?.length) return '';
      if (slice.length === 1 && slice[0].type === 'ident') return slice[0].value;
      return evalTokenStream(slice);
     };

     return evalGraphFunctionCall(fnName, argSlices, evalArgVal, ctx, resolveGraphReference);
    }
    throw new GraphRefError('#ERR!');
   };

   const result = evalAdd();
   if (pos < stream.length) throw new GraphRefError('#ERR!');
   return result;
  };

  const val = evalTokenStream(tokens);
  if (val && val.__table) {
   return {
    matched: true,
    ok: true,
    rawResult: val,
    value: val.tableRows,
    display: `${val.headers.join(' | ')}\n${val.tableRows.map(r => r.join(' · ')).join('\n')}`
   };
  }
  return {matched: true, ok: true, rawResult: val, value: val, display: String(val ?? '')};
 } catch (err) {
  if (err instanceof GraphBlockedError || err?.code === '#AUTH!') {
   return {matched: true, ok: false, blocked: true, error: err.code || '#AUTH!', display: err instanceof GraphBlockedError ? err.message : GRAPH_BLOCKED_LABEL};
  }
  if (err instanceof GraphCycleError) {
   return {matched: true, ok: false, error: '#CYCLE!', display: '#CYCLE!'};
  }
  const code = err instanceof GraphRefError ? err.message : err?.code || '#ERR!';
  return {matched: true, ok: false, error: code, display: code};
 }
}

/**
 * Utvärderar rena matematik-/stränguttryck och inbyggda datum-/tidskonstanter synkront utan serveranrop.
 */
export function evaluateSyncMathOrBuiltin(expr, ctx = {}) {
 let raw = String(expr || '').trim();
 if (!raw) return {matched: false, ok: false};
 if (raw.startsWith('{{') && raw.endsWith('}}')) {
  const inner = raw.slice(2, -2).trim();
  if (!inner.includes('{{') && !inner.includes('}}')) raw = inner;
 }

 const tokens = tokenizeGraphExpr(raw);
 if (!tokens || !tokens.length) return {matched: false, ok: false};
 if (tokens.some(t => t.type === 'ident')) return {matched: false, ok: false};

 const constList = Array.isArray(ctx.constants) ? ctx.constants : ctx.constants && typeof ctx.constants === 'object' ? Object.values(ctx.constants) : [];

 for (const tok of tokens) {
  if (tok.type !== 'ref') continue;
  const parsed = parseGraphRefToken(tok.value);
  if (!parsed || parsed.kind !== 'const') return {matched: false, ok: false};
  const key = parsed.constKey || (parsed.constId?.startsWith('builtin:') ? parsed.constId.slice(8) : '');
  const isBuiltin = Boolean(key && resolveBuiltinConst(key, ctx.now));
  const inCtx = constList.some(c => (parsed.constId && c.id === parsed.constId) || (key && String(c.key || '').toLowerCase() === key.toLowerCase()));
  if (!isBuiltin && !inCtx) return {matched: false, ok: false};
 }

 return evaluateGraphExpression(raw, ctx);
}

/**
 * Löser upp alla {{...}}-uttryck, [[ref:...]]-taggar och fristående @konst.* / @hh:mm / @tid / @datum / @vecka i valfri text
 * med säkerhet (org vs QR-gäst) och utan att röra vanliga Deck-tokens som {{office.name}}.
 */
export function resolveGraphText(text, ctx = {}) {
 const str = String(text ?? '');
 if (!str) return {text: '', refs: []};
 const refs = [];

 // 1. Utvärdera {{ ... }}-uttryck först med djup-räknande skanner: (1) registrerat widgetprefix → (2) evaluateGraphExpression
 const spans = scanBalancedMustacheSpans(str);
 let out = '';
 let lastIdx = 0;
 for (const span of spans) {
  if (span.start > lastIdx) out += str.slice(lastIdx, span.start);
  if (isRegisteredWidgetInner(span.inner)) {
   out += span.raw;
  } else {
   const res = evaluateGraphExpression(span.inner, ctx);
   if (!res.matched) out += span.raw;
   else {
    refs.push({raw: span.raw, display: res.display, value: res.value, blocked: Boolean(res.blocked), error: res.error || null});
    out += res.display;
   }
  }
  lastIdx = span.end;
 }
 if (lastIdx < str.length) out += str.slice(lastIdx);

 // 2. Utvärdera fristående [[ref:...]], @konst.<key>, @const.<key>, @stream.<slug>, korta tids-/datumtokens, @offices... och @Person.<prop>
 out = out.replace(
  /\[\[ref:(?:ark|konst|const|entra|stream|msg):[^\]]+\]\](?:\.[A-Za-zÅÄÖåäö0-9_.-]+)?|@(?:konst|const)\.(?:hh:mm:ss|hh:mm|[a-zA-ZåäöÅÄÖ_][a-zA-Z0-9åäöÅÄÖ_.-]*)|@stream\.[a-zA-ZåäöÅÄÖ_][a-zA-Z0-9åäöÅÄÖ_-]*(?:\.[a-zA-ZåäöÅÄÖ_][a-zA-Z0-9åäöÅÄÖ_.-]*)?|(?:^|(?<=[^A-Za-z0-9ÅÄÖåäö_.]))@(?:(?:hh:mm:ss|hh:mm|tid|klocka|datum|vecka)(?![A-Za-z0-9ÅÄÖåäö_:])|(?:offices|kontor)(?:\.[A-Za-zÅÄÖåäö0-9_.-]+)*|[A-Za-zÅÄÖåäö_][A-Za-z0-9ÅÄÖåäö_.-]*\.(?:KC|CS|team|reports|directReports|medarbetare|manager|chef|office|kontor|email|mail|epost|upn|role|roll|title|jobTitle|department|dept|avdelning|name|displayName|namn|handle))/gi,
  match => {
   const res = evaluateGraphExpression(match, ctx);
   if (!res.matched) return match;
   if (!res.ok && !res.blocked && !match.startsWith('[[') && !/^@(?:konst|const|stream)\./i.test(match)) {
    return match;
   }
   refs.push({raw: match, display: res.display, value: res.value, blocked: Boolean(res.blocked), error: res.error || null});
   return res.display;
  }
 );

 return {text: out, refs};
}
