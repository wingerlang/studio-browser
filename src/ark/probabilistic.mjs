// Deterministisk Monte Carlo-motor, känslighetsanalys (variansdrivare) och fördelnings-SVG för Concept | Ark.
// Ren ESM utan DOM- eller externa beroenden.

import {createPrng, deriveCellSeed} from '../suite/datasets.mjs';
import {escHtml} from '../suite/tokens.mjs';
import {cellKey, colIndexToLabel, evaluateWorkbook, extractFormulaRefTokens, parseCellKey, parseColumnRangeRef, parseRangeRef} from './formula.mjs';
import {collectGroupEstimateProbInputs} from './groupEstimate.mjs';
import {collectWorkflowWidgetProbInputs} from './smartObjectWidgets.mjs';
import {isPulseDistributionFormula} from './suiteFormulas.mjs';
import {
 PROB_QUICK_TEMPLATES,
 describeProbSpec,
 formatCompactProbNumber,
 jitterProbabilisticSpec,
 matchProbAutocomplete,
 parseProbNumber,
 parseProbabilisticSpec,
 sampleProbabilisticSpec
} from './probSpec.mjs';

export {
 PROB_QUICK_TEMPLATES,
 describeProbSpec,
 formatCompactProbNumber,
 jitterProbabilisticSpec,
 matchProbAutocomplete,
 parseProbNumber,
 parseProbabilisticSpec,
 sampleProbabilisticSpec
};

const STOCHASTIC_FORMULA_RE =
 /(?:^|[^A-Za-zÅÄÖåäö0-9_])(?:INTERVALL|UNIFORM|LIKFORMIG|RANGE|NORMAL|NORM|N|TRIANGEL|TRIANGULAR|TRI|PERT|LOGNORMAL|BERNOULLI)\s*\(|(?:^|[^A-Za-zÅÄÖåäö0-9_])(?:CHANS|CHANCE)\s*\([^;,"']+(?:;|,)\s*[^"'\s)]/i;

function isStochasticFormulaRaw(rawStr) {
 if (!rawStr.startsWith('=') || isPureStatSummaryFormula(rawStr)) return false;
 return STOCHASTIC_FORMULA_RE.test(rawStr.slice(1)) || isPulseDistributionFormula(rawStr);
}

const safeStr = v => (v === null || v === undefined ? '' : String(v));

function buildSheetLookup(doc) {
 const sheets = doc?.sheets || {};
 const sheetOrder = Array.isArray(doc?.sheetOrder) && doc.sheetOrder.length ? doc.sheetOrder.filter(id => sheets[id]) : Object.keys(sheets);
 /** @type {Map<string, string>} */
 const byName = new Map();
 for (const sid of sheetOrder) {
  const name = safeStr(sheets[sid]?.name ?? sid)
   .trim()
   .toLowerCase();
  if (name) byName.set(name, sid);
  byName.set(String(sid).toLowerCase(), sid);
 }
 return {sheets, sheetOrder, byName};
}

function deriveCellLabel(sheet, key) {
 const p = parseCellKey(key);
 if (!p) return key;
 const colHdr = safeStr(sheet?.cells?.[cellKey(p.col, 0)]?.raw || sheet?.columns?.[String(p.col)]?.title).trim();
 const rowLbl = p.row > 0 ? safeStr(sheet?.cells?.[cellKey(0, p.row)]?.raw).trim() : '';
 const parts = [];
 if (rowLbl && p.col > 0) parts.push(rowLbl);
 if (colHdr && p.row > 0 && colHdr !== colIndexToLabel(p.col)) parts.push(colHdr);
 return parts.length ? `${parts.join(' · ')} (${key})` : key;
}

/**
 * Hitta alla icke-redigerade indataceller i arbetsboken med probabilistisk specifikation.
 * @param {any} doc
 * @returns {Array<{ sheetId: string, sheetName: string, key: string, fullId: string, spec: any, isFormulaSource?: boolean, label: string }>}
 */
export function findProbabilisticInputs(doc) {
 const {sheets, sheetOrder} = buildSheetLookup(doc);
 /** @type {Array<{ sheetId: string, sheetName: string, key: string, fullId: string, spec: any, isFormulaSource?: boolean, label: string }>} */
 const inputs = [];
 for (const sid of sheetOrder) {
  const sheet = sheets[sid];
  if (!sheet?.cells) continue;
  for (const [rawKey, cell] of Object.entries(sheet.cells)) {
   if (!cell || cell.redacted || cell.raw === undefined || cell.raw === null || cell.raw === '') continue;
   const rawStr = String(cell.raw);
   const key = parseCellKey(rawKey)?.key || rawKey.toUpperCase();
   if (rawStr.startsWith('=')) {
    if (!isStochasticFormulaRaw(rawStr)) continue;
    const directSpec = parseProbabilisticSpec(rawStr.slice(1).trim());
    inputs.push({
     sheetId: sid,
     sheetName: safeStr(sheet.name || sid),
     key,
     fullId: `${sid}!${key}`,
     spec: directSpec || {kind: 'formula', raw: rawStr, unit: 'number'},
     isFormulaSource: true,
     label: deriveCellLabel(sheet, key)
    });
    continue;
   }
   const spec = parseProbabilisticSpec(rawStr);
   if (!spec) continue;
   inputs.push({
    sheetId: sid,
    sheetName: safeStr(sheet.name || sid),
    key,
    fullId: `${sid}!${key}`,
    spec,
    isFormulaSource: false,
    label: deriveCellLabel(sheet, key)
   });
  }
 }
 inputs.push(...collectGroupEstimateProbInputs(doc));
 inputs.push(...collectWorkflowWidgetProbInputs(doc));
 return inputs;
}

function unquoteSheet(s) {
 const t = safeStr(s).trim();
 if (t.startsWith("'") && t.endsWith("'")) return t.slice(1, -1).replace(/''/g, "'");
 return t;
}

function isPureStatSummaryFormula(rawFormula) {
 const trimmed = safeStr(rawFormula).trim();
 if (!/^=\s*(?:P10|P50|P90|PERCENTIL|PERCENTILE|CHANS|CHANCE|PROB|RISK)\s*\([^()]*\)\s*$/i.test(trimmed)) return false;
 return !STOCHASTIC_FORMULA_RE.test(trimmed.slice(1));
}

/**
 * Hitta alla formelceller som direkt eller indirekt beror på givna indataceller.
 * @param {any} doc
 * @param {string[]} inputFullIds
 * @returns {Set<string>}
 */
export function findDependentFormulaFullIds(doc, inputFullIds) {
 const {sheets, sheetOrder, byName} = buildSheetLookup(doc);
 /** @type {Map<string, Set<string>>} */
 const dependents = new Map();
 /** @type {Map<string, Set<string>>} */
 const colSubscribers = new Map(); // `${targetSid}!${colIdx}` -> Set<dependentFullId>

 const addEdge = (fromFull, toFull) => {
  if (fromFull === toFull) return;
  let set = dependents.get(fromFull);
  if (!set) {
   set = new Set();
   dependents.set(fromFull, set);
  }
  set.add(toFull);
 };

 const registerBox = (targetSid, c1, c2, r1, r2, selfFull) => {
  const targetSheet = sheets[targetSid];
  if (!targetSheet?.cells) return;
  const keys = new Set([...Object.keys(targetSheet.cells), ...Object.keys(targetSheet.groupEstimates || {})]);
  for (const ck of keys) {
   const p = parseCellKey(ck);
   if (!p) continue;
   if (p.col >= c1 && p.col <= c2 && p.row >= r1 && p.row <= r2) {
    addEdge(`${targetSid}!${p.key}`, selfFull);
   }
  }
 };

 for (const sid of sheetOrder) {
  const sheet = sheets[sid];
  for (const [rawKey, cell] of Object.entries(sheet?.cells || {})) {
   if (!cell || cell.redacted) continue;
   const rawStr = safeStr(cell.raw);
   if (!rawStr.startsWith('=') || isPureStatSummaryFormula(rawStr)) continue;
   const selfKey = parseCellKey(rawKey)?.key || rawKey.toUpperCase();
   const selfFull = `${sid}!${selfKey}`;

   for (const tok of extractFormulaRefTokens(rawStr)) {
    const bang = tok.ref.lastIndexOf('!');
    let targetSid = sid;
    let addr = tok.ref;
    if (bang > 0) {
     targetSid = byName.get(unquoteSheet(tok.ref.slice(0, bang)).toLowerCase()) || '';
     addr = tok.ref.slice(bang + 1);
    }
    if (!targetSid || !sheets[targetSid]) continue;
    const pr = parseRangeRef(addr);
    if (pr) {
     registerBox(targetSid, pr.start.col, pr.end.col, pr.start.row, pr.end.row, selfFull);
     continue;
    }
    const cr = parseColumnRangeRef(addr);
    if (cr) {
     for (let c = cr.col1; c <= cr.col2; c++) {
      const colId = `${targetSid}!${c}`;
      let set = colSubscribers.get(colId);
      if (!set) {
       set = new Set();
       colSubscribers.set(colId, set);
      }
      set.add(selfFull);
     }
    }
   }

   // Matcha namngivna områden i formeln
   for (const checkSid of [sid, ...sheetOrder]) {
    for (const nr of Object.values(sheets[checkSid]?.namedRanges || {})) {
     const n = safeStr(nr?.name).trim();
     if (!n || !nr?.range) continue;
     const rx = new RegExp(`(^|[^A-Za-z0-9_.])${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![A-Za-z0-9_(])`, 'i');
     if (!rx.test(rawStr)) continue;
     const pr = parseRangeRef(nr.range, sheets[checkSid]?.name);
     if (pr) {
      const targetSid = pr.sheetName ? byName.get(unquoteSheet(pr.sheetName).toLowerCase()) || checkSid : checkSid;
      registerBox(targetSid, pr.start.col, pr.end.col, pr.start.row, pr.end.row, selfFull);
     }
    }
   }
  }
 }

 // Koppla kolumnreferenser mot kända celler i kolumnen
 if (colSubscribers.size > 0) {
  for (const sid of sheetOrder) {
   const colKeys = new Set([...Object.keys(sheets[sid]?.cells || {}), ...Object.keys(sheets[sid]?.groupEstimates || {})]);
   for (const ck of colKeys) {
    const p = parseCellKey(ck);
    if (!p) continue;
    const subs = colSubscribers.get(`${sid}!${p.col}`);
    if (subs) {
     for (const targetFull of subs) addEdge(`${sid}!${p.key}`, targetFull);
    }
   }
  }
 }

 const visited = new Set();
 const queue = [...inputFullIds];
 while (queue.length > 0) {
  const cur = queue.shift();
  const nextSet = dependents.get(cur);
  if (!nextSet) continue;
  for (const nxt of nextSet) {
   if (!visited.has(nxt)) {
    visited.add(nxt);
    queue.push(nxt);
   }
  }
 }
 return visited;
}

/**
 * Linjärinterpolerad kvantil på en redan sorterad talserie.
 * @param {ArrayLike<number>} sorted
 * @param {number} q
 * @returns {number}
 */
export function computeQuantileSorted(sorted, q) {
 if (!sorted?.length) return 0;
 if (sorted.length === 1) return sorted[0];
 const clamped = Math.max(0, Math.min(1, q));
 const pos = clamped * (sorted.length - 1);
 const lo = Math.floor(pos);
 const hi = Math.ceil(pos);
 if (lo === hi) return sorted[lo];
 return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}

/**
 * Skapa normaliserade histogramstaplar (0..1) för miniatyr- och popupvisualisering.
 * @param {ArrayLike<number>} sorted
 * @param {number} [binCount]
 */
export function computeHistogramBins(sorted, binCount = 12) {
 const n = sorted?.length || 0;
 if (n === 0) return {bins: [], counts: [], min: 0, max: 0};
 const min = sorted[0];
 const max = sorted[n - 1];
 const count = Math.max(4, Math.min(24, Math.trunc(binCount) || 12));
 const counts = Array.from({length: count}, () => 0);
 if (max - min <= 1e-12) {
  counts[Math.floor(count / 2)] = n;
  return {bins: counts.map(c => (c > 0 ? 1 : 0)), counts, min, max};
 }
 const span = max - min;
 for (let i = 0; i < n; i++) {
  const b = Math.min(count - 1, Math.max(0, Math.floor(((sorted[i] - min) / span) * count)));
  counts[b]++;
 }
 const maxC = Math.max(1, ...counts);
 return {bins: counts.map(c => c / maxC), counts, min, max};
}

/**
 * Beräkna känslighet (variansdrivare via R²) mot indataceller.
 * @param {Float64Array} outputSamples
 * @param {Array<{ fullId: string, sheetId: string, key: string, label: string }>} inputs
 * @param {Map<string, Float64Array>} inputSampleMap
 */
export function computeSensitivityDrivers(outputSamples, inputs, inputSampleMap) {
 const n = outputSamples.length;
 if (n < 8 || !inputs.length) return [];

 let outSum = 0;
 for (let i = 0; i < n; i++) outSum += outputSamples[i];
 const outMean = outSum / n;
 let outVarSum = 0;
 for (let i = 0; i < n; i++) {
  const d = outputSamples[i] - outMean;
  outVarSum += d * d;
 }
 if (outVarSum <= 1e-12) return [];

 /** @type {Array<{ fullId: string, sheetId: string, key: string, label: string, r: number, r2: number }>} */
 const rawDrivers = [];
 for (const inp of inputs) {
  const xs = inputSampleMap.get(inp.fullId);
  if (!xs || xs.length !== n) continue;
  let xSum = 0;
  for (let i = 0; i < n; i++) xSum += xs[i];
  const xMean = xSum / n;
  let xVarSum = 0;
  let covSum = 0;
  for (let i = 0; i < n; i++) {
   const dx = xs[i] - xMean;
   const dy = outputSamples[i] - outMean;
   xVarSum += dx * dx;
   covSum += dx * dy;
  }
  if (xVarSum <= 1e-12) continue;
  const r = covSum / Math.sqrt(xVarSum * outVarSum);
  if (!Number.isFinite(r) || Math.abs(r) < 0.04) continue;
  rawDrivers.push({
   fullId: inp.fullId,
   sheetId: inp.sheetId,
   key: inp.key,
   label: inp.label,
   r,
   r2: r * r
  });
 }
 if (!rawDrivers.length) return [];
 rawDrivers.sort((a, b) => b.r2 - a.r2);
 const top = rawDrivers.slice(0, 6);
 const totalR2 = top.reduce((s, d) => s + d.r2, 0) || 1;
 return top.map(d => ({
  fullId: d.fullId,
  sheetId: d.sheetId,
  key: d.key,
  label: d.label,
  correlation: Math.round(d.r * 1000) / 1000,
  sharePct: Math.max(1, Math.round((d.r2 / totalR2) * 100)),
  direction: d.r >= 0 ? 'up' : 'down'
 }));
}

function summarizeDistribution({samples, kind, unit, spec, sheetId, key, fullId, label, sensitivity}) {
 const finite = [];
 for (let i = 0; i < samples.length; i++) {
  if (Number.isFinite(samples[i])) finite.push(samples[i]);
 }
 if (!finite.length) return null;
 const n = finite.length;
 const sortedSamples = Float64Array.from(finite).sort();
 let sum = 0;
 let posCount = 0;
 let negCount = 0;
 for (let i = 0; i < n; i++) {
  const v = finite[i];
  sum += v;
  if (v > 0) posCount++;
  else if (v < 0) negCount++;
 }
 const mean = sum / n;
 let varSum = 0;
 for (let i = 0; i < n; i++) {
  const d = finite[i] - mean;
  varSum += d * d;
 }
 const stdDev = Math.sqrt(varSum / n);
 const hist = computeHistogramBins(sortedSamples, 12);
 return {
  kind,
  sheetId,
  key,
  fullId,
  label,
  unit: unit || 'number',
  spec: spec || null,
  iterations: n,
  mean,
  stdDev,
  min: sortedSamples[0],
  max: sortedSamples[n - 1],
  p10: computeQuantileSorted(sortedSamples, 0.1),
  p50: computeQuantileSorted(sortedSamples, 0.5),
  p90: computeQuantileSorted(sortedSamples, 0.9),
  chancePositive: posCount / n,
  chanceNegative: negCount / n,
  bins: hist.bins,
  counts: hist.counts,
  samples,
  sortedSamples,
  sensitivity
 };
}

/** Kör deterministisk Monte Carlo-simulering över hela arbetsboken och beräkna P10/P50/P90, histogram och känslighet. */
export function runWorkbookMonteCarlo(doc, opts = {}) {
 const {iterations = 400, seed = null} = opts;
 const inputs = findProbabilisticInputs(doc);
 /** @type {Map<string, any>} */
 const byFullId = new Map();
 /** @type {Record<string, Record<string, any>>} */
 const bySheet = {};

 if (!inputs.length) {
  return {hasProbabilistic: false, iterations: 0, inputs: [], bySheet, byFullId};
 }

 const count = Math.max(50, Math.min(2000, Math.trunc(Number(iterations) || 400)));
 const baseSeed = seed || doc?.randomSeed || doc?.id || 'ark_mc_v1';
 const inputRngByFullId = new Map();
 const inputRngs = inputs.map(inp => {
  const rng = createPrng(deriveCellSeed(baseSeed, inp.sheetId, inp.key, 'mc'));
  inputRngByFullId.set(inp.fullId, rng);
  return rng;
 });
 const formulaSourceInputs = inputs.filter(i => i.isFormulaSource);
 const directInputs = inputs.filter(i => !i.isFormulaSource);

 /** @type {Map<string, Float64Array>} */
 const inputSamples = new Map();
 for (const inp of inputs) inputSamples.set(inp.fullId, new Float64Array(count));

 const dependentFullIds = findDependentFormulaFullIds(
  doc,
  inputs.map(i => i.fullId)
 );
 /** @type {Set<string>} */
 const evalTargetFullIds = new Set(dependentFullIds);
 for (const inp of formulaSourceInputs) evalTargetFullIds.add(inp.fullId);
 /** @type {Map<string, Float64Array>} */
 const outputSamples = new Map();
 /** @type {Map<string, number>} */
 const outputInvalidCount = new Map();
 for (const fullId of evalTargetFullIds) {
  outputSamples.set(fullId, new Float64Array(count));
  outputInvalidCount.set(fullId, 0);
 }

 /** @type {Map<string, number>} */
 const overrides = new Map();
 for (let iter = 0; iter < count; iter++) {
  overrides.clear();
  for (const inp of directInputs) {
   const draw = sampleProbabilisticSpec(inp.spec, inputRngByFullId.get(inp.fullId));
   overrides.set(inp.fullId, draw);
   const arr = inputSamples.get(inp.fullId);
   if (arr) arr[iter] = draw;
  }

  if (evalTargetFullIds.size > 0) {
   const res = evaluateWorkbook(doc, {
    ...opts,
    cellValueOverrides: overrides,
    onlyFullIds: evalTargetFullIds,
    getTrialRng: fullId => inputRngByFullId.get(fullId) || null,
    skipFormat: true
   });
   for (const fullId of evalTargetFullIds) {
    const bang = fullId.indexOf('!');
    const sid = fullId.slice(0, bang);
    const key = fullId.slice(bang + 1);
    const rec = res.sheets?.[sid]?.cells?.[key];
    const isNum = rec && !rec.error && typeof rec.numeric === 'number' && Number.isFinite(rec.numeric);
    const arr = outputSamples.get(fullId);
    if (arr) {
     if (isNum) arr[iter] = rec.numeric;
     else {
      arr[iter] = Number.NaN;
      outputInvalidCount.set(fullId, (outputInvalidCount.get(fullId) || 0) + 1);
     }
    }
    const inArr = inputSamples.get(fullId);
    if (inArr) {
     inArr[iter] = isNum ? rec.numeric : Number.NaN;
    }
   }
  }
 }

 const sheets = doc?.sheets || {};
 const putDist = dist => {
  if (!dist) return;
  byFullId.set(dist.fullId, dist);
  if (!bySheet[dist.sheetId]) bySheet[dist.sheetId] = {};
  bySheet[dist.sheetId][dist.key] = dist;
 };

 for (const inp of inputs) {
  const arr = inputSamples.get(inp.fullId);
  if (!arr || inp.isFormulaSource) continue;
  putDist(
   summarizeDistribution({
    samples: arr,
    kind: 'input',
    unit: inp.spec?.unit || 'number',
    spec: inp.spec,
    sheetId: inp.sheetId,
    key: inp.key,
    fullId: inp.fullId,
    label: inp.label,
    sensitivity: []
   })
  );
 }

 for (const fullId of evalTargetFullIds) {
  const arr = outputSamples.get(fullId);
  if (!arr || (outputInvalidCount.get(fullId) || 0) > count * 0.5) continue;
  const bang = fullId.indexOf('!');
  const sid = fullId.slice(0, bang);
  const key = fullId.slice(bang + 1);
  const sheet = sheets[sid];
  const colP = parseCellKey(key);
  const colType = colP ? sheet?.columns?.[String(colP.col)]?.type || 'number' : 'number';
  const unit = colType === 'percent' ? 'percent' : colType === 'currency' ? 'currency' : 'number';
  const isSource = formulaSourceInputs.some(f => f.fullId === fullId);
  const sensInputs = isSource ? inputs.filter(i => i.fullId !== fullId) : inputs;
  const dist = summarizeDistribution({
   samples: arr,
   kind: isSource ? 'input' : 'derived',
   unit,
   spec: isSource ? formulaSourceInputs.find(f => f.fullId === fullId)?.spec || null : null,
   sheetId: sid,
   key,
   fullId,
   label: deriveCellLabel(sheet, key),
   sensitivity: computeSensitivityDrivers(arr, sensInputs, inputSamples)
  });
  if (dist && (dist.max - dist.min > 1e-12 || isSource)) {
   putDist(dist);
  }
 }

 return {hasProbabilistic: true, iterations: count, inputs, bySheet, byFullId};
}

/** Utvärdera arbetsboken tillsammans med Monte Carlo-simulering så P10/P50/P90/CHANS-formler alltid har aktuella fördelningar. */
export function evaluateWorkbookWithMonteCarlo(doc, opts = {}) {
 const mc = runWorkbookMonteCarlo(doc, opts);
 const wb = evaluateWorkbook(doc, {...opts, mcByFullId: mc.byFullId});
 return {sheets: wb.sheets, mc};
}

/** Rendera kompakt inline mini-histogram-SVG med medianmarkör för tabellceller. */
export function renderMiniDistributionSvg(dist, {width = 36, height = 14} = {}) {
 const bins = Array.isArray(dist?.bins) ? dist.bins : [];
 if (!bins.length) return '';
 const w = Math.max(20, Math.round(width));
 const h = Math.max(10, Math.round(height));
 const step = w / bins.length;
 const barW = Math.max(1.2, step - 0.8);
 const rects = bins
  .map((ratio, i) => {
   const bh = Math.max(1.5, Math.round(ratio * (h - 2) * 10) / 10);
   const x = Math.round(i * step * 10) / 10;
   const y = Math.round((h - bh) * 10) / 10;
   return `<rect x="${x}" y="${y}" width="${barW}" height="${bh}" rx="0.8" fill="currentColor" opacity="0.72"/>`;
  })
  .join('');
 const span = (dist.max || 0) - (dist.min || 0);
 const p50Ratio = span > 1e-12 ? Math.max(0.05, Math.min(0.95, (dist.p50 - dist.min) / span)) : 0.5;
 const p50X = Math.round(p50Ratio * w * 10) / 10;
 return `<svg class="a-prob-spark" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true">${rects}<line x1="${p50X}" y1="0" x2="${p50X}" y2="${h}" stroke="currentColor" stroke-width="1.2" opacity="0.95"/></svg>`;
}

/**
 * Rendera detaljerad histogram-SVG med P10 / P50 / P90-markeringar för osäkerhetspopovern.
 * @param {any} dist
 * @param {{ width?: number, height?: number }} [opts]
 * @returns {string}
 */
export function renderProbInspectorSvg(dist, {width = 276, height = 78} = {}) {
 const bins = Array.isArray(dist?.bins) ? dist.bins : [];
 if (!bins.length) return '';
 const w = Math.max(140, Math.round(width));
 const h = Math.max(52, Math.round(height));
 const plotH = h - 16;
 const step = w / bins.length;
 const barW = Math.max(4, step - 2);
 const rects = bins
  .map((ratio, i) => {
   const bh = Math.max(2, Math.round(ratio * (plotH - 4)));
   const x = Math.round((i * step + 1) * 10) / 10;
   const y = plotH - bh;
   return `<rect x="${x}" y="${y}" width="${barW}" height="${bh}" rx="2" fill="var(--accent, #38bdf8)" opacity="0.68"/>`;
  })
  .join('');
 const span = (dist.max || 0) - (dist.min || 0);
 const toX = val => (span > 1e-12 ? Math.max(2, Math.min(w - 2, ((val - dist.min) / span) * w)) : w / 2);
 const x10 = Math.round(toX(dist.p10) * 10) / 10;
 const x50 = Math.round(toX(dist.p50) * 10) / 10;
 const x90 = Math.round(toX(dist.p90) * 10) / 10;
 return `<svg class="a-prob-chart-svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="Monte Carlo-fördelning">${rects}<line x1="${x10}" y1="2" x2="${x10}" y2="${plotH}" stroke="#f59e0b" stroke-width="1.5" stroke-dasharray="3 2"/><line x1="${x50}" y1="0" x2="${x50}" y2="${plotH}" stroke="#10b981" stroke-width="2"/><line x1="${x90}" y1="2" x2="${x90}" y2="${plotH}" stroke="#38bdf8" stroke-width="1.5" stroke-dasharray="3 2"/><text x="${escHtml(String(x10))}" y="${h - 3}" text-anchor="middle" font-size="9" fill="#f59e0b">P10</text><text x="${escHtml(String(x50))}" y="${h - 3}" text-anchor="middle" font-size="9" font-weight="700" fill="#10b981">P50</text><text x="${escHtml(String(x90))}" y="${h - 3}" text-anchor="middle" font-size="9" fill="#38bdf8">P90</text></svg>`;
}
