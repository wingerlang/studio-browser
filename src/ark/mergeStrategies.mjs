// Kontextmedvetna strategier för sammanslagning av celler (smart merge) i Concept | Ark.
// Ren ESM utan DOM-beroenden eller eval: analyserar markerade celler, föreslår smartast val
// och beräknar sammanslaget råvärde och formaterad förhandsvisning för varje strategi.

import {cellKey, extractFormulaRefTokens, parseCellKey, parseNumericInput, parseRangeRef} from './formula.mjs';

const safeStr = v => (v === null || v === undefined ? '' : String(v));

function roundClean(num) {
 if (!Number.isFinite(num)) return 0;
 const r = Math.round(num * 1_000_000) / 1_000_000;
 return Object.is(r, -0) ? 0 : r;
}

/**
 * Samlar upp alla icke-tomma celler i radordning inom sammanslagningsområdet.
 * @param {any} sheet
 * @param {{c1: number, r1: number, c2: number, r2: number}} bounds
 * @param {Record<string, any> | null} [evalCells]
 */
export function collectMergeCells(sheet, bounds, evalCells = null) {
 const items = [];
 if (!sheet || !bounds) return items;
 const c1 = Math.min(bounds.c1, bounds.c2);
 const c2 = Math.max(bounds.c1, bounds.c2);
 const r1 = Math.min(bounds.r1, bounds.r2);
 const r2 = Math.max(bounds.r1, bounds.r2);

 for (let r = r1; r <= r2; r++) {
  for (let c = c1; c <= c2; c++) {
   const key = cellKey(c, r);
   const raw = safeStr(sheet.cells?.[key]?.raw);
   if (raw === '') continue;
   const colType = sheet.columns?.[String(c)]?.type || 'text';
   const evalRec = evalCells?.[key] || null;
   const isFormula = raw.startsWith('=');
   let numeric = null;
   let numKind = 'text';
   let unit = '';
   if (isFormula) {
    if (typeof evalRec?.numeric === 'number' && Number.isFinite(evalRec.numeric)) {
     numeric = evalRec.numeric;
     numKind = colType === 'percent' ? 'percent' : colType === 'currency' ? 'currency' : 'number';
     unit = colType === 'currency' ? 'kr' : '';
    }
   } else {
    const p = parseNumericInput(raw);
    if (p) {
     numeric = p.numeric;
     numKind = p.kind;
     unit = p.unit || '';
    }
   }
   items.push({
    key,
    c,
    r,
    raw,
    evalDisplay: safeStr(evalRec?.display ?? raw),
    isFormula,
    numeric,
    numKind,
    unit
   });
  }
 }
 return items;
}

/**
 * Kontrollerar om samtliga icke-tomma celler har numeriska värden med kompatibel enhet/valuta/procent.
 * @param {any[]} items
 * @returns {{ok: boolean, kind: string, unit: string}}
 */
function detectCompatibleNumericFormat(items) {
 if (!items.length || items.some(it => typeof it.numeric !== 'number' || !Number.isFinite(it.numeric))) {
  return {ok: false, kind: 'text', unit: ''};
 }
 const pctItems = items.filter(it => it.numKind === 'percent');
 if (pctItems.length > 0) {
  return pctItems.length === items.length ? {ok: true, kind: 'percent', unit: '%'} : {ok: false, kind: 'mixed', unit: ''};
 }
 const curItems = items.filter(it => it.numKind === 'currency');
 const unitItems = items.filter(it => it.numKind === 'unit');
 if (curItems.length > 0 && unitItems.length > 0) {
  return {ok: false, kind: 'mixed', unit: ''};
 }
 if (curItems.length > 0) {
  const firstUnit = curItems[0].unit || 'kr';
  const sameCurrency = curItems.every(it => (it.unit || 'kr').toLowerCase() === firstUnit.toLowerCase());
  return sameCurrency ? {ok: true, kind: 'currency', unit: firstUnit} : {ok: false, kind: 'mixed', unit: ''};
 }
 if (unitItems.length > 0) {
  const firstUnit = unitItems[0].unit;
  const sameUnit = unitItems.every(it => it.unit.toLowerCase() === firstUnit.toLowerCase());
  return sameUnit ? {ok: true, kind: 'unit', unit: firstUnit} : {ok: false, kind: 'mixed', unit: ''};
 }
 return {ok: true, kind: 'number', unit: ''};
}

function formatMergedNumeric(num, numFormat) {
 const clean = roundClean(num);
 if (numFormat.kind === 'percent') {
  return `${roundClean(clean * 100)}%`;
 }
 if (numFormat.kind === 'currency') {
  return `${clean} ${numFormat.unit || 'kr'}`;
 }
 if (numFormat.kind === 'unit' && numFormat.unit) {
  return `${clean} ${numFormat.unit}`;
 }
 return String(clean);
}

function formatIntervalRaw(minNum, maxNum, numFormat) {
 const lo = Math.min(minNum, maxNum);
 const hi = Math.max(minNum, maxNum);
 if (numFormat.kind === 'percent') {
  return `${roundClean(lo * 100)}%..${roundClean(hi * 100)}%`;
 }
 if (numFormat.kind === 'currency') {
  return `${roundClean(lo)}..${roundClean(hi)} ${numFormat.unit || 'kr'}`;
 }
 if (numFormat.kind === 'unit' && numFormat.unit) {
  return `${roundClean(lo)}..${roundClean(hi)} ${numFormat.unit}`;
 }
 return `${roundClean(lo)}..${roundClean(hi)}`;
}

function hasInternalFormulaRef(formulaRaw, bounds, sheetName = '') {
 const curSheetLow = String(sheetName || '')
  .trim()
  .toLowerCase();
 for (const tok of extractFormulaRefTokens(formulaRaw)) {
  const parsed = parseRangeRef(tok.ref, null);
  if (!parsed) {
   const pk = parseCellKey(tok.ref);
   if (pk && pk.col >= bounds.c1 && pk.col <= bounds.c2 && pk.row >= bounds.r1 && pk.row <= bounds.r2) return true;
   continue;
  }
  if (parsed.sheetName && curSheetLow && parsed.sheetName.toLowerCase() !== curSheetLow) continue;
  const overlaps = parsed.start.col <= bounds.c2 && parsed.end.col >= bounds.c1 && parsed.start.row <= bounds.r2 && parsed.end.row >= bounds.r1;
  if (overlaps) return true;
 }
 return false;
}

function deduplicateItems(items) {
 const out = [];
 const seen = new Set();
 for (const it of items) {
  const norm = it.raw.trim();
  if (seen.has(norm)) continue;
  seen.add(norm);
  out.push(it);
 }
 return out;
}

function computeFormulaSumRaw(items) {
 const exprs = items.map(it => {
  const body = it.raw.slice(1).trim();
  return body ? `(${body})` : '0';
 });
 return `=${exprs.join('+')}`;
}

function resolveStrategyResult(id, items, uniqueItems, numFormat, canCombineFormulas, separator, sameCol, sameRow) {
 const first = items[0];
 const last = items[items.length - 1];
 const nums = items.map(i => i.numeric).filter(n => typeof n === 'number' && Number.isFinite(n));
 const total = nums.reduce((a, b) => a + b, 0);
 const avg = nums.length ? total / nums.length : 0;
 const min = nums.length ? Math.min(...nums) : 0;
 const max = nums.length ? Math.max(...nums) : 0;

 switch (id) {
  case 'formula-sum':
   if (items.every(i => i.isFormula) && canCombineFormulas) {
    const raw = computeFormulaSumRaw(items);
    const disp = numFormat.ok ? `${raw}  (= ${formatMergedNumeric(total, numFormat)})` : raw;
    return {raw, display: disp};
   }
   if (numFormat.ok) {
    const formatted = formatMergedNumeric(total, numFormat);
    return {raw: formatted, display: formatted};
   }
   return {raw: first.raw, display: first.evalDisplay};
  case 'sum': {
   const formatted = formatMergedNumeric(total, numFormat);
   return {raw: formatted, display: formatted};
  }
  case 'avg': {
   const formatted = formatMergedNumeric(avg, numFormat);
   return {raw: formatted, display: formatted};
  }
  case 'min': {
   const formatted = formatMergedNumeric(min, numFormat);
   return {raw: formatted, display: formatted};
  }
  case 'max': {
   const formatted = formatMergedNumeric(max, numFormat);
   return {raw: formatted, display: formatted};
  }
  case 'range': {
   const formatted = formatIntervalRaw(min, max, numFormat);
   return {raw: formatted, display: formatted};
  }
  case 'unique': {
   const sep = uniqueItems.length <= 1 ? '' : sameCol && !sameRow ? '\n' : ', ';
   const raw = uniqueItems.map(i => i.raw).join(sep);
   const display = uniqueItems.map(i => i.evalDisplay).join(sep);
   return {raw, display};
  }
  case 'first':
   return {raw: first.raw, display: first.evalDisplay};
  case 'last':
   return {raw: last.raw, display: last.evalDisplay};
  case 'space':
   return {raw: items.map(i => i.raw).join(' '), display: items.map(i => i.evalDisplay).join(' ')};
  case 'comma':
   return {raw: items.map(i => i.raw).join(', '), display: items.map(i => i.evalDisplay).join(', ')};
  case 'newline':
   return {raw: items.map(i => i.raw).join('\n'), display: items.map(i => i.evalDisplay).join('\n')};
  case 'slash':
   return {raw: items.map(i => i.raw).join(' / '), display: items.map(i => i.evalDisplay).join(' / ')};
  case 'custom': {
   const sep = String(separator ?? ' ');
   return {raw: items.map(i => i.raw).join(sep), display: items.map(i => i.evalDisplay).join(sep)};
  }
  default:
   return {raw: items.map(i => i.raw).join(' '), display: items.map(i => i.evalDisplay).join(' ')};
 }
}

/**
 * Krymper ett markerat cellområde till den minsta rektangeln som omsluter alla icke-tomma celler.
 * Returnerar `null` om inga eller färre än två icke-tomma celler finns, eller om inget tomt yttre område finns att skära bort.
 * @param {any} sheet
 * @param {{c1: number, r1: number, c2: number, r2: number}} bounds
 * @returns {{c1: number, r1: number, c2: number, r2: number} | null}
 */
export function computePopulatedMergeBounds(sheet, bounds) {
 if (!bounds) return null;
 let minC = Infinity;
 let maxC = -1;
 let minR = Infinity;
 let maxR = -1;
 for (let r = bounds.r1; r <= bounds.r2; r++) {
  for (let c = bounds.c1; c <= bounds.c2; c++) {
   const raw = safeStr(sheet?.cells?.[cellKey(c, r)]?.raw);
   if (raw === '') continue;
   if (c < minC) minC = c;
   if (c > maxC) maxC = c;
   if (r < minR) minR = r;
   if (r > maxR) maxR = r;
  }
 }
 if (maxR < minR || maxC < minC) return null;
 if (minC === maxC && minR === maxR) return null;
 const hasOuterEmpty = minC > bounds.c1 || maxC < bounds.c2 || minR > bounds.r1 || maxR < bounds.r2;
 return hasOuterEmpty ? {c1: minC, r1: minR, c2: maxC, r2: maxR} : null;
}

/**
 * Analyserar ett markerat område inför sammanslagning: avgör datatyp/kontext,
 * tar fram den smartaste rekommendationen och bygger valbara alternativ med förhandsvisning.
 * @param {any} sheet
 * @param {{c1: number, r1: number, c2: number, r2: number}} bounds
 * @param {Record<string, any> | null} [evalCells]
 */
export function analyzeMergeSelection(sheet, bounds, evalCells = null) {
 const items = collectMergeCells(sheet, bounds, evalCells);
 const nonEmptyCount = items.length;
 const hasChoice = nonEmptyCount >= 2;
 if (!hasChoice) {
  return {
   items,
   nonEmptyCount,
   hasChoice: false,
   contextKind: nonEmptyCount === 1 ? 'single' : 'empty',
   contextLabel: nonEmptyCount === 1 ? '1 värde' : 'Tomt område',
   recommendedId: 'first',
   options: []
  };
 }

 const uniqueItems = deduplicateItems(items);
 const allIdentical = uniqueItems.length === 1;
 const sameRow = items.every(i => i.r === items[0].r);
 const sameCol = items.every(i => i.c === items[0].c);
 const allFormulas = items.every(i => i.isFormula);
 const anyFormula = items.some(i => i.isFormula);
 const numCheck = detectCompatibleNumericFormat(items);
 const canCombineFormulas = allFormulas && items.every(i => !hasInternalFormulaRef(i.raw, bounds, sheet?.name));

 let contextKind = 'text';
 let contextLabel = `${items.length} celler`;
 let recommendedId = 'space';
 /** @type {Array<{id: string, label: string}>} */
 const specs = [];

 if (allFormulas && numCheck.ok) {
  contextKind = 'formulas';
  contextLabel = `${items.length} formler`;
  recommendedId = canCombineFormulas ? 'formula-sum' : 'sum';
  if (canCombineFormulas) specs.push({id: 'formula-sum', label: 'Summera formler'});
  specs.push({id: 'sum', label: 'Summera värden'});
  specs.push({id: 'avg', label: 'Medelvärde'});
  specs.push({id: 'first', label: `Behåll första (${items[0].key})`});
  specs.push({id: 'last', label: `Behåll sista (${items[items.length - 1].key})`});
 } else if (anyFormula && numCheck.ok) {
  contextKind = 'formulas';
  contextLabel = 'Formel & tal';
  recommendedId = 'sum';
  specs.push({id: 'sum', label: 'Summera värden'});
  specs.push({id: 'avg', label: 'Medelvärde'});
  const nums = items.map(i => i.numeric);
  if (Math.min(...nums) !== Math.max(...nums)) {
   specs.push({id: 'range', label: 'Intervall (osäkerhet)'});
  }
  specs.push({id: 'first', label: `Behåll första (${items[0].key})`});
  specs.push({id: 'last', label: `Behåll sista (${items[items.length - 1].key})`});
 } else if (anyFormula) {
  contextKind = 'formulas';
  contextLabel = 'Innehåller formel';
  recommendedId = 'first';
  specs.push({id: 'first', label: `Behåll första (${items[0].key})`});
  specs.push({id: 'last', label: `Behåll sista (${items[items.length - 1].key})`});
  specs.push({id: 'space', label: 'Mellanslag (som text)'});
  specs.push({id: 'newline', label: 'Radbrytning'});
 } else if (numCheck.ok) {
  contextKind = numCheck.kind === 'percent' ? 'percent' : allIdentical ? 'identical-numbers' : 'numbers';
  contextLabel =
   numCheck.kind === 'percent'
    ? `${items.length} procenttal`
    : allIdentical
      ? `${items.length} identiska tal`
      : numCheck.kind === 'currency'
        ? `${items.length} belopp`
        : `${items.length} tal`;
  recommendedId = numCheck.kind === 'percent' ? 'avg' : 'sum';
  specs.push({id: 'sum', label: 'Summa'});
  specs.push({id: 'avg', label: 'Medelvärde'});
  if (allIdentical) specs.push({id: 'unique', label: 'Behåll ett värde'});
  const nums = items.map(i => i.numeric);
  if (Math.min(...nums) !== Math.max(...nums)) {
   specs.push({id: 'range', label: 'Intervall (osäkerhet)'});
  }
  specs.push({id: 'first', label: `Bara första (${items[0].key})`});
  specs.push({id: 'comma', label: 'Komma (, )'});
  specs.push({id: 'space', label: 'Mellanslag'});
  specs.push({id: 'newline', label: 'Radbrytning'});
 } else if (allIdentical) {
  contextKind = 'identical';
  contextLabel = `${items.length} identiska värden`;
  recommendedId = 'unique';
  specs.push({id: 'unique', label: 'Behåll unikt (1 värde)'});
  specs.push({id: 'first', label: `Bara första (${items[0].key})`});
  specs.push({id: 'space', label: 'Mellanslag'});
  specs.push({id: 'comma', label: 'Komma (, )'});
  specs.push({id: 'newline', label: 'Radbrytning'});
 } else {
  contextKind = sameCol && !sameRow ? 'text-vertical' : 'text';
  contextLabel = sameCol && !sameRow ? `${items.length} rader text` : `${items.length} celler`;
  recommendedId = sameCol && !sameRow ? 'newline' : 'space';
  specs.push({id: 'space', label: 'Mellanslag'});
  specs.push({id: 'newline', label: 'Radbrytning'});
  specs.push({id: 'comma', label: 'Komma (, )'});
  specs.push({id: 'slash', label: 'Snedstreck ( / )'});
  if (uniqueItems.length < items.length) specs.push({id: 'unique', label: 'Endast unika'});
  specs.push({id: 'first', label: `Bara första (${items[0].key})`});
  specs.push({id: 'last', label: `Bara sista (${items[items.length - 1].key})`});
 }

 // Flytta det rekommenderade alternativet överst
 const orderedSpecs = [...specs.filter(s => s.id === recommendedId), ...specs.filter(s => s.id !== recommendedId)];
 const options = orderedSpecs.map(s => {
  const res = resolveStrategyResult(s.id, items, uniqueItems, numCheck, canCombineFormulas, ' ', sameCol, sameRow);
  return {
   id: s.id,
   label: s.label,
   previewRaw: res.raw,
   previewDisplay: res.display,
   recommended: s.id === recommendedId
  };
 });

 return {
  items,
  nonEmptyCount,
  hasChoice: true,
  contextKind,
  contextLabel,
  recommendedId,
  options
 };
}

/**
 * Beräknar det färdiga råvärdet för ursprungscellen vid `cell:merge`.
 * Vid 0 eller 1 icke-tom cell returneras det ensamma värdet utan ändring.
 * @param {any} sheet
 * @param {{c1: number, r1: number, c2: number, r2: number}} bounds
 * @param {{strategy?: string, separator?: string, evalCells?: Record<string, any> | null}} [opts]
 * @returns {string}
 */
export function computeMergedCellRaw(sheet, bounds, {strategy = 'smart', separator = ' ', evalCells = null} = {}) {
 const analysis = analyzeMergeSelection(sheet, bounds, evalCells);
 if (analysis.items.length === 0) return '';
 if (analysis.items.length === 1) return analysis.items[0].raw;

 const items = analysis.items;
 const uniqueItems = deduplicateItems(items);
 const numCheck = detectCompatibleNumericFormat(items);
 const sameRow = items.every(i => i.r === items[0].r);
 const sameCol = items.every(i => i.c === items[0].c);
 const canCombineFormulas = items.every(i => i.isFormula) && items.every(i => !hasInternalFormulaRef(i.raw, bounds, sheet?.name));

 const effId = !strategy || strategy === 'smart' ? analysis.recommendedId : strategy;
 if ((effId === 'sum' || effId === 'avg' || effId === 'min' || effId === 'max' || effId === 'range') && !numCheck.ok) {
  return items[0].raw;
 }
 return resolveStrategyResult(effId, items, uniqueItems, numCheck, canCombineFormulas, separator, sameCol, sameRow).raw;
}
