// Referens- och Ark-områdesupplösare med cykelskydd och gästprojektion för Concept Graph.

import {cellKey, colIndexToLabel, evaluateWorkbook, parseRangeRef} from '../ark/formula.mjs';
import {GRAPH_BLOCKED_LABEL, buildDocLookup, isGuestActor, normalizeColName} from './graphBuiltins.mjs';
import {
 checkArkGuestAccess,
 findConstantInCtx,
 findEntraDocInCtx,
 findNamedRangeInArk,
 resolveArkDocument,
 resolveEntraRef,
 resolveMsgRef,
 resolveNotesRef,
 resolveStreamRef,
 resolveSuiteDocRef
} from './graphLookup.mjs';
import {parseGraphRefToken} from './graphRefs.mjs';

export function createGraphFormulaResolverCore(ctx = {}) {
 const {docsById, docsList} = buildDocLookup(ctx);

 const evalArkWithGraph = (rec, visiting) => {
  const arkState = rec.state || rec;
  const docId = rec.id || arkState.id || '';
  return evaluateWorkbook(arkState, {
   docId,
   visiting,
   constants: ctx.constants,
   actor: ctx.actor,
   viewerPrincipalId: ctx.viewerPrincipalId || ctx.actor?.principalId || ctx.actor?.id,
   entraDoc: findEntraDocInCtx(ctx, docsById, docsList),
   calendarCaches: ctx.calendarCaches || ctx.calendarCache,
   isSharedOfficeCalendar: ctx.isSharedOfficeCalendar,
   sharedAllowedPrincipalIds: ctx.sharedAllowedPrincipalIds,
   workdayHours: ctx.workdayHours,
   calendarWindow: ctx.calendarWindow,
   directory: ctx.directory,
   labelRegistry: ctx.labelRegistry,
   principalCtx: ctx.principalCtx,
   docsById,
   docsList,
   now: ctx.now,
   resolveExternalRef(rawRef, nextVisiting) {
    return resolveGraphReference(rawRef, {...ctx, docsById, docsList, visiting: nextVisiting});
   }
  });
 };

 function resolveGraphReference(rawOrParsed, overrideCtx = null) {
  const activeCtx = overrideCtx || ctx;
  const ref = typeof rawOrParsed === 'string' ? parseGraphRefToken(rawOrParsed) : rawOrParsed;
  if (!ref) return {ok: false, error: '#REF!'};

  if (ref.kind === 'const') {
   const hit = findConstantInCtx(ref, activeCtx);
   if (!hit) return {ok: false, error: '#REF!'};
   if (hit.blocked) return {ok: false, blocked: true, error: '#AUTH!', display: GRAPH_BLOCKED_LABEL};
   const rawStr = typeof hit.value === 'string' ? hit.value.trim() : '';
   const formulaInner = rawStr.startsWith('=') ? rawStr.slice(1).trim() : rawStr.startsWith('{{') && rawStr.endsWith('}}') ? rawStr.slice(2, -2).trim() : '';
   if (formulaInner) {
    const constKey = `const:${String(hit.id || hit.key || ref.constKey).toLowerCase()}`;
    const curVisiting = activeCtx.visiting instanceof Set ? new Set(activeCtx.visiting) : new Set();
    if (curVisiting.has(constKey)) {
     return {ok: false, error: '#CYCLE!', display: '#CYCLE!'};
    }
    curVisiting.add(constKey);
    const evalExpr = activeCtx.evaluateGraphExpression || ctx.evaluateGraphExpression;
    const evalRes = evalExpr ? evalExpr(formulaInner, {...activeCtx, visiting: curVisiting}) : {ok: false, error: '#ERR!'};
    if (!evalRes.ok) return evalRes;
    return {ok: true, value: evalRes.value, unit: hit.unit || '', constId: hit.id, key: hit.key};
   }
   return {ok: true, value: hit.value, unit: hit.unit || '', constId: hit.id, key: hit.key};
  }

  if (ref.kind === 'entra') return resolveEntraRef(ref, activeCtx, docsById, docsList);
  if (ref.kind === 'stream') return resolveStreamRef(ref, activeCtx);
  if (ref.kind === 'msg') return resolveMsgRef(ref, activeCtx, docsList);
  if (ref.kind === 'notes') return resolveNotesRef(ref, activeCtx, docsList);
  if (ref.kind === 'pulse' || ref.kind === 'board') return resolveSuiteDocRef(ref, activeCtx, docsById, docsList);

  const rec = resolveArkDocument(ref, docsById, docsList);
  const arkState = rec?.state || rec;
  if (!rec || !arkState?.sheets) {
   const extraList = Array.isArray(activeCtx.extraRanges) ? activeCtx.extraRanges : Array.isArray(ctx.extraRanges) ? ctx.extraRanges : [];
   if (ref.kind === 'ark-range' && extraList.length > 0) {
    const docNeedle = String(ref.docName || ref.docId || '')
     .trim()
     .toLowerCase();
    const rNeedle = String(ref.rangeName || '')
     .trim()
     .toLowerCase();
    const hit =
     extraList.find(e => {
      if (!e) return false;
      const docOk =
       (ref.docId && e.docId === ref.docId) ||
       (docNeedle &&
        String(e.docTitle || '')
         .trim()
         .toLowerCase() === docNeedle);
      if (!docOk) return false;
      return (
       (ref.rangeId && e.rangeId === ref.rangeId) ||
       (rNeedle &&
        String(e.rangeName || '')
         .trim()
         .toLowerCase() === rNeedle)
      );
     }) ||
     (rNeedle
      ? extraList.find(
         e =>
          e &&
          String(e.rangeName || '')
           .trim()
           .toLowerCase() === rNeedle
        )
      : null);
    if (hit) {
     if (activeCtx.actor && isGuestActor(activeCtx.actor) && (hit.visibility || 'org') !== 'public-approved') {
      return {ok: false, blocked: true, error: '#AUTH!', display: GRAPH_BLOCKED_LABEL};
     }
     if (hit.isSingleCell) {
      return {
       ok: true,
       docId: hit.docId || '',
       rangeId: hit.rangeId || '',
       value: hit.value ?? hit.display ?? '',
       display: String(hit.display ?? hit.value ?? '')
      };
     }
     const headers = Array.isArray(hit.headers) ? hit.headers.map(h => String(h ?? '')) : [];
     const rows = Array.isArray(hit.rows) ? hit.rows.map(r => (Array.isArray(r) ? r.map(v => v ?? '') : [])) : [];
     const flatValues = rows.flat();
     const objects = rows.map(row => {
      const obj = {};
      headers.forEach((h, idx) => {
       const colHdr = normalizeColName(h);
       if (colHdr) obj[colHdr] = row[idx] ?? '';
      });
      return obj;
     });
     return {
      ok: true,
      __table: true,
      __range: true,
      docId: hit.docId || '',
      rangeId: hit.rangeId || '',
      rows: rows.length,
      cols: headers.length,
      headers,
      tableRows: rows,
      objects,
      matrix: rows,
      values: flatValues
     };
    }
   }
   return {ok: false, error: '#REF!'};
  }
  const docId = rec.id || arkState.id || '';

  let sid = arkState.activeSheetId || arkState.sheetOrder?.[0];
  let rangeStr = '';
  let rangeEntry = null;

  if (ref.kind === 'ark-range') {
   rangeEntry = findNamedRangeInArk(arkState, ref);
   if (!rangeEntry) return {ok: false, error: '#REF!'};
   if (!checkArkGuestAccess(rec, rangeEntry, activeCtx.actor)) {
    return {ok: false, blocked: true, error: '#AUTH!', display: GRAPH_BLOCKED_LABEL};
   }
   sid = rangeEntry.sid;
   rangeStr = rangeEntry.nr.range || rangeEntry.nr.ref || '';
  } else if (ref.kind === 'ark-cell') {
   if (!checkArkGuestAccess(rec, {nr: {visibility: 'org'}}, activeCtx.actor)) {
    return {ok: false, blocked: true, error: '#AUTH!', display: GRAPH_BLOCKED_LABEL};
   }
   const bang = String(ref.addr || '').indexOf('!');
   if (bang > 0) {
    const sName = ref.addr.slice(0, bang).toLowerCase();
    const matchedSid = Object.keys(arkState.sheets).find(k => k.toLowerCase() === sName || String(arkState.sheets[k]?.name || '').toLowerCase() === sName);
    if (matchedSid) sid = matchedSid;
    rangeStr = ref.addr.slice(bang + 1);
   } else {
    rangeStr = ref.addr;
   }
  }

  const sheet = arkState.sheets?.[sid];
  const parsed = parseRangeRef(rangeStr, sheet?.name);
  if (!sheet || !parsed) return {ok: false, error: '#REF!'};

  const visitKey = `${docId}:${sid}:${parsed.start.key}:${parsed.end.key}`;
  const curVisiting = activeCtx.visiting instanceof Set ? new Set(activeCtx.visiting) : new Set();
  if (curVisiting.has(visitKey)) {
   return {ok: false, error: '#CYCLE!', display: '#CYCLE!'};
  }
  curVisiting.add(visitKey);

  const wb = evalArkWithGraph(rec, curVisiting);
  const evalCells = wb.sheets?.[sid]?.cells || {};

  // Enskild cell -> returnera skalär direkt
  if (parsed.start.key === parsed.end.key) {
   const cellRec = evalCells[parsed.start.key] || {value: '', display: '', error: null};
   if (cellRec.error) return {ok: false, error: cellRec.error};
   return {
    ok: true,
    docId,
    rangeId: rangeEntry?.nr?.id || parsed.start.key,
    value: cellRec.value,
    display: cellRec.display,
    numeric: cellRec.numeric
   };
  }

  const headers = [];
  for (let c = parsed.start.col; c <= parsed.end.col; c++) {
   const top = evalCells[cellKey(c, parsed.start.row)];
   headers.push(String(top?.display || top?.raw || sheet.columns?.[String(c)]?.title || colIndexToLabel(c)));
  }
  const rows = [];
  const objects = [];
  const flatValues = [];
  const matrix = [];
  const dataStartRow = parsed.end.row > parsed.start.row ? parsed.start.row + 1 : parsed.start.row;
  for (let r = dataStartRow; r <= parsed.end.row; r++) {
   const rowVals = [];
   const rowObj = {};
   for (let c = parsed.start.col; c <= parsed.end.col; c++) {
    const recCell = evalCells[cellKey(c, r)] || {value: '', display: ''};
    const val = recCell.error || recCell.value;
    rowVals.push(val);
    flatValues.push(val);
    const colHdr = normalizeColName(headers[c - parsed.start.col]);
    if (colHdr) rowObj[colHdr] = val;
   }
   rows.push(rowVals);
   matrix.push(rowVals);
   objects.push(rowObj);
  }

  return {
   ok: true,
   __table: true,
   __range: true,
   docId,
   rangeId: rangeEntry?.nr?.id || `${sid}!${parsed.start.key}:${parsed.end.key}`,
   rows: rows.length,
   cols: headers.length,
   headers,
   tableRows: rows,
   objects,
   matrix,
   values: flatValues
  };
 }

 return {resolveGraphReference};
}
