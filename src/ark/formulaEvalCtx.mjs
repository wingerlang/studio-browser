// Hjälpare för statiska celler, beroendekoll och utvärderingskontext i Concept | Ark.

import {formatCellValue, parseMultiverseSpec, parseNumericInput} from './formulaFormat.mjs';
import {
 ArkFormulaError,
 cellKey,
 expandRange,
 parseCellKey,
 parseColumnOnlyRef,
 parseColumnRangeRef,
 parseRangeRef,
 unquoteSheetName
} from './formulaRanges.mjs';
import {extractFormulaRefTokens} from './formulaRefs.mjs';
import {parseProbabilisticSpec, sampleProbabilisticSpec} from './probSpec.mjs';
import {resolveSmartObjectCell} from './smartObjects.mjs';

export function cellFormulaDependsOn(sheets, sheetId, startKey, targetKey, seen = new Set()) {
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
    if (item.key !== startKey && cellFormulaDependsOn(sheets, sheetId, item.key, targetKey, seen)) return true;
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

export function evalStaticCell({doc, sid, canon, cell = null, rawVal, rawStr, colType, colMeta, now, opts}) {
 const smart = resolveSmartObjectCell(rawStr, {doc, sheetId: sid, cellKey: canon, now, roomContext: opts.roomContext || null});
 if (smart) {
  const diceDisplay = smart.numeric !== null ? String(smart.numeric) : rawStr;
  return {
   raw: rawStr,
   value: smart.value,
   display: opts.skipFormat ? '' : smart.kind === 'dice' ? diceDisplay : smart.text,
   error: null,
   numeric: smart.numeric,
   isFormula: false,
   isSmartObject: true,
   smartObject: smart,
   ...(smart.isDice ? {isDice: true} : {})
  };
 }

 let value = rawVal;
 let numeric = null;
 let probSpec = null;
 let mvSpec = null;
 let explicitParsed = null;
 if (colType === 'checkbox') {
  const s = rawStr.trim().toLowerCase();
  value = s === 'true' || s === '1' || s === 'sant' || s === 'ja';
 } else if (colType === 'number' || colType === 'currency' || colType === 'percent' || colType === 'progress' || colType === 'probabilistic') {
  const p = parseNumericInput(rawVal);
  if (p) {
   explicitParsed = p;
   value = colType === 'progress' && p.kind === 'percent' ? p.numeric * 100 : p.numeric;
   numeric = value;
  } else {
   mvSpec = parseMultiverseSpec(rawStr);
   if (!mvSpec) probSpec = parseProbabilisticSpec(rawVal);
   if (probSpec) {
    value = probSpec.expectedValue;
    numeric = probSpec.expectedValue;
   }
  }
 } else if (colType === 'text') {
  const p = parseNumericInput(rawVal);
  if (p && (p.kind === 'number' || p.kind === 'unit')) {
   explicitParsed = p;
   value = p.numeric;
   numeric = p.numeric;
  } else if (!p) {
   mvSpec = parseMultiverseSpec(rawStr);
   if (!mvSpec) probSpec = parseProbabilisticSpec(rawVal);
   if (probSpec) {
    value = probSpec.expectedValue;
    numeric = probSpec.expectedValue;
   }
  }
 }

 let effFmtType = colType;
 let effFmtMeta = colMeta;
 if (mvSpec) {
  const branchKey = opts.multiverseBranch === 'a' || opts.multiverseBranch === 'b' ? opts.multiverseBranch : cell?.multiverse?.activeBranch === 'b' ? 'b' : 'a';
  const branch = branchKey === 'b' ? mvSpec.b : mvSpec.a;
  value = branch.value;
  numeric = branch.numeric;
  if (numeric !== null) {
   if (mvSpec.unit === 'currency') {
    effFmtType = 'currency';
    effFmtMeta = colType === 'currency' ? colMeta : {...colMeta, currency: mvSpec.currency || 'SEK', decimals: Number.isInteger(numeric) ? 0 : 2};
   } else if (mvSpec.unit === 'percent') {
    effFmtType = 'percent';
   } else if (mvSpec.unit && mvSpec.unit !== 'number' && mvSpec.unit !== 'text' && mvSpec.unit !== 'mixed') {
    effFmtType = 'unit';
    effFmtMeta = {...colMeta, unit: mvSpec.unit, decimals: Number.isInteger(numeric) ? 0 : 2};
   } else {
    effFmtType = colType === 'currency' || colType === 'percent' ? colType : 'number';
   }
  } else {
   effFmtType = 'text';
  }
 } else if (probSpec) {
  if (probSpec.unit === 'currency') {
   effFmtType = 'currency';
   effFmtMeta = colType === 'currency' ? colMeta : {...colMeta, decimals: 0};
  } else if (probSpec.unit === 'percent') {
   effFmtType = 'percent';
  } else {
   effFmtType = colType === 'currency' || colType === 'percent' ? colType : 'number';
  }
 } else if (explicitParsed) {
  const rawCellFmt = cell?.format || '';
  if (rawCellFmt) {
   effFmtType = rawCellFmt;
  } else if (explicitParsed.kind === 'currency') {
   effFmtType = 'currency';
   const curCode = explicitParsed.unit === '€' ? 'EUR' : explicitParsed.unit === '$' ? 'USD' : explicitParsed.unit === '£' ? 'GBP' : 'SEK';
   effFmtMeta = {
    ...colMeta,
    currency: curCode,
    decimals: Number.isInteger(colMeta?.decimals) && colType === 'currency' ? colMeta.decimals : Number.isInteger(value) ? 0 : 2
   };
  } else if (explicitParsed.kind === 'percent' && colType !== 'progress') {
   effFmtType = 'percent';
  } else if (explicitParsed.kind === 'unit' && colType !== 'text') {
   effFmtType = 'unit';
   effFmtMeta = {
    ...colMeta,
    unit: explicitParsed.unit,
    decimals: Number.isInteger(value) ? 0 : 2
   };
  }
 }

 const display = opts.skipFormat
  ? ''
  : mvSpec
    ? typeof value === 'number'
     ? formatCellValue(value, effFmtType, effFmtMeta)
     : String(value ?? '')
    : !probSpec && colType === 'text' && !cell?.format && typeof rawVal === 'string' && !rawStr.startsWith('=') && colMeta.type !== 'number'
      ? rawStr
      : formatCellValue(value, effFmtType, effFmtMeta);

 return {
  raw: rawStr,
  value,
  display: !mvSpec && !probSpec && colType === 'text' && !cell?.format ? rawStr : display,
  error: null,
  numeric,
  isFormula: false,
  ...(probSpec ? {isProbabilistic: true, probSpec} : {})
 };
}

export function createFormulaEvalContext({
 doc,
 sheets,
 sheetOrder,
 sid,
 sheet,
 canon,
 fullId,
 docId,
 now,
 opts,
 visiting,
 guestActor,
 constList,
 resolveSheetId,
 evalCell
}) {
 const ctx = {
  now,
  evalOpts: opts,
  directory: opts.directory || null,
  labelRegistry: opts.labelRegistry || null,
  principalCtx: opts.principalCtx || null,
  notesDocs: opts.notesDocs || null,
  pulseDocs: opts.pulseDocs || null,
  boardDocs: opts.boardDocs || null,
  docsList: opts.docsList || null,
  docsById: opts.docsById || null,
  docRandomSeed: doc?.randomSeed || doc?.id || 'ark_seed',
  docRandomSeeds: doc?.randomSeeds && typeof doc.randomSeeds === 'object' ? doc.randomSeeds : {},
  sheetEvalNonce: Number(sheet?.evalNonce) || 0,
  currentSheetId: sid,
  currentCellKey: canon,
  currentColCount: sheet?.colCount || 26,
  actor: opts.actor || opts.principalCtx?.actor || opts.roomContext?.actor || null,
  viewerPrincipalId: opts.viewerPrincipalId || opts.principalCtx?.principalId || opts.actor?.principalId || opts.actor?.id || opts.roomContext?.actorId || '',
  entraDoc: opts.entraDoc || null,
  calendarCaches: opts.calendarCaches || opts.calendarCache || null,
  isSharedOfficeCalendar: Boolean(opts.isSharedOfficeCalendar),
  sharedAllowedPrincipalIds: Array.isArray(opts.sharedAllowedPrincipalIds) ? opts.sharedAllowedPrincipalIds : [],
  workdayHours: Number.isFinite(Number(opts.workdayHours)) && Number(opts.workdayHours) > 0 ? Number(opts.workdayHours) : 8,
  calendarWindow: opts.calendarWindow || null,
  resolveExternalRefRaw: typeof opts.resolveExternalRef === 'function' ? rawRef => opts.resolveExternalRef(rawRef, visiting) : null,
  sampleMcSpec:
   typeof opts.getTrialRng === 'function'
    ? spec => {
       const rng = opts.getTrialRng(fullId);
       return rng ? sampleProbabilisticSpec(spec, rng) : spec.expectedValue;
      }
    : null,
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
    if (targetSid === sid && cellFormulaDependsOn(sheets, targetSid, ent.key, canon)) continue;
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
   return res.__suiteDoc || res.__range || res.__notes ? res : res.value;
  },
  resolveCellRecord(tok) {
   if (!tok) return null;
   if (tok.type === 'ref') {
    const parsed = parseRangeRef(tok.value, null);
    if (!parsed || parsed.start.key !== parsed.end.key) return null;
    const targetSid = parsed.sheetName ? resolveSheetId(parsed.sheetName, null) : sid;
    if (!targetSid || !sheets[targetSid]) return null;
    return evalCell(targetSid, parsed.start.key);
   }
   if (tok.type === 'ident') {
    const low = String(tok.value ?? '')
     .trim()
     .toLowerCase();
    for (const checkSid of [sid, ...sheetOrder]) {
     for (const nr of Object.values(sheets[checkSid]?.namedRanges || {})) {
      if (
       String(nr?.name ?? '')
        .trim()
        .toLowerCase() === low &&
       nr.range
      ) {
       const parsed = parseRangeRef(nr.range, sheets[checkSid]?.name);
       if (!parsed || parsed.start.key !== parsed.end.key) continue;
       const targetSid = parsed.sheetName ? resolveSheetId(parsed.sheetName, null) : checkSid;
       if (targetSid && sheets[targetSid]) return evalCell(targetSid, parsed.start.key);
      }
     }
    }
   }
   return null;
  },
  resolveProbDist(tok) {
   if (!(opts.mcByFullId instanceof Map) || !tok) return null;
   if (tok.type === 'ref') {
    const parsed = parseRangeRef(tok.value, null);
    if (!parsed || parsed.start.key !== parsed.end.key) return null;
    const targetSid = parsed.sheetName ? resolveSheetId(parsed.sheetName, null) : sid;
    if (!targetSid) return null;
    return opts.mcByFullId.get(`${targetSid}!${parsed.start.key}`) || null;
   }
   if (tok.type === 'ident') {
    const low = String(tok.value ?? '')
     .trim()
     .toLowerCase();
    for (const checkSid of [sid, ...sheetOrder]) {
     for (const nr of Object.values(sheets[checkSid]?.namedRanges || {})) {
      if (
       String(nr?.name ?? '')
        .trim()
        .toLowerCase() === low &&
       nr.range
      ) {
       const parsed = parseRangeRef(nr.range, sheets[checkSid]?.name);
       if (!parsed || parsed.start.key !== parsed.end.key) continue;
       const targetSid = parsed.sheetName ? resolveSheetId(parsed.sheetName, null) : checkSid;
       if (targetSid) return opts.mcByFullId.get(`${targetSid}!${parsed.start.key}`) || null;
      }
     }
    }
   }
   return null;
  },
  resolveMetaList(tokens) {
   const toks = Array.isArray(tokens) ? tokens : [];
   if (!toks.length) throw new ArkFormulaError('#VALUE!');
   let targetSid = sid;
   let box = null;
   const resolveNamedRef = rawName => {
    const low = String(rawName ?? '')
     .trim()
     .toLowerCase();
    for (const checkSid of [sid, ...sheetOrder]) {
     for (const nr of Object.values(sheets[checkSid]?.namedRanges || {})) {
      if (
       String(nr?.name ?? '')
        .trim()
        .toLowerCase() === low &&
       nr.range
      ) {
       const p = parseRangeRef(nr.range, sheets[checkSid]?.name);
       if (p)
        return {sid: p.sheetName ? resolveSheetId(p.sheetName, checkSid) : checkSid, box: {c1: p.start.col, r1: p.start.row, c2: p.end.col, r2: p.end.row}};
      }
     }
    }
    return null;
   };
   if (toks.length === 1 && toks[0].type === 'ref') {
    const p = parseRangeRef(toks[0].value, null);
    if (!p) throw new ArkFormulaError('#REF!');
    targetSid = p.sheetName ? resolveSheetId(p.sheetName, null) : sid;
    box = {c1: p.start.col, r1: p.start.row, c2: p.end.col, r2: p.end.row};
   } else if (toks.length === 3 && toks[0].type === 'ref' && toks[1].type === 'colon' && toks[2].type === 'ref') {
    const p = parseRangeRef(`${toks[0].value}:${toks[2].value}`, null);
    if (!p) throw new ArkFormulaError('#REF!');
    targetSid = p.sheetName ? resolveSheetId(p.sheetName, null) : sid;
    box = {c1: p.start.col, r1: p.start.row, c2: p.end.col, r2: p.end.row};
   } else if (toks.length === 1 && toks[0].type === 'colref') {
    const cr = parseColumnRangeRef(toks[0].value);
    if (!cr) throw new ArkFormulaError('#REF!');
    targetSid = cr.sheetName ? resolveSheetId(cr.sheetName, null) : sid;
    box = {c1: Math.min(cr.col1, cr.col2), r1: 0, c2: Math.max(cr.col1, cr.col2), r2: Number.MAX_SAFE_INTEGER};
   } else if (toks.length === 3 && toks[0].type === 'ident' && toks[1].type === 'colon' && toks[2].type === 'ident') {
    const c1 = parseColumnOnlyRef(toks[0].value);
    const c2 = parseColumnOnlyRef(toks[2].value);
    if (!c1 || !c2) throw new ArkFormulaError('#REF!');
    box = {c1: Math.min(c1.col, c2.col), r1: 0, c2: Math.max(c1.col, c2.col), r2: Number.MAX_SAFE_INTEGER};
   } else if (toks.length === 1 && toks[0].type === 'ident') {
    const named = resolveNamedRef(toks[0].value);
    if (!named) throw new ArkFormulaError('#NAME?');
    targetSid = named.sid;
    box = named.box;
   } else {
    throw new ArkFormulaError('#VALUE!');
   }
   const targetSheet = targetSid ? sheets[targetSid] : null;
   if (!targetSheet || !box) throw new ArkFormulaError('#REF!');
   const out = [];
   const seenKeys = new Set();
   for (const [k, meta] of Object.entries(targetSheet.cellMeta || {})) {
    const p = parseCellKey(k);
    if (!p || p.col < box.c1 || p.col > box.c2 || p.row < box.r1 || p.row > box.r2) continue;
    if (targetSheet.cells?.[p.key]?.redacted) continue;
    seenKeys.add(p.key);
    if (meta && typeof meta === 'object') out.push(meta);
   }
   for (const [k, cell] of Object.entries(targetSheet.cells || {})) {
    if (!cell?.meta || cell.redacted) continue;
    const p = parseCellKey(k);
    if (!p || seenKeys.has(p.key) || p.col < box.c1 || p.col > box.c2 || p.row < box.r1 || p.row > box.r2) continue;
    out.push(cell.meta);
   }
   return out;
  }
 };
 return ctx;
}
