// Bakåtläsande formelutvinnare, 1D/2D-mönster och semantisk kolumnprofilering för Concept | Ark.
import {SV_CITIES, SV_CUSTOMERS, SV_FIRST_NAMES, SV_ROLES, SV_STATUS_LIST} from '../suite/datasets.mjs';
import {cellKey, colIndexToLabel, colLabelToIndex, parseNumericInput} from './formula.mjs';

const EPS = 1e-6;
const roundClean = n => (Math.abs(n) < 1e-12 ? 0 : Math.round(n * 1e9) / 1e9);
const CYCLES = [
 'januari,februari,mars,april,maj,juni,juli,augusti,september,oktober,november,december',
 'jan,feb,mar,apr,maj,jun,jul,aug,sep,okt,nov,dec',
 'january,february,march,april,may,june,july,august,september,october,november,december',
 'jan,feb,mar,apr,may,jun,jul,aug,sep,oct,nov,dec',
 'måndag,tisdag,onsdag,torsdag,fredag,lördag,söndag',
 'mån,tis,ons,tor,fre,lör,sön',
 'monday,tuesday,wednesday,thursday,friday,saturday,sunday',
 'q1,q2,q3,q4'
].map(s => s.split(','));
const SV_ALPHA = 'ABCDEFGHIJKLMNOPQRSTUVWXYZÅÄÖ';

const applyCase = (sample, low) =>
 !sample ? low : sample === sample.toUpperCase() ? low.toUpperCase() : sample[0] === sample[0].toUpperCase() ? low[0].toUpperCase() + low.slice(1) : low;

function parseIsoDate(raw) {
 const m = String(raw || '')
  .trim()
  .match(/^(\d{4})-(\d{2})-(\d{2})$/);
 if (!m) return null;
 const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
 return Number.isNaN(d.getTime()) ? null : {y: Number(m[1]), m: Number(m[2]) - 1, day: Number(m[3]), date: d};
}

function inferCyclePattern(strs) {
 const low = strs.map(s => s.toLowerCase());
 for (const cycle of CYCLES) {
  const idxs = low.map(s => cycle.indexOf(s));
  if (idxs.some(i => i < 0)) continue;
  const len = cycle.length;
  const step = (((idxs[1] - idxs[0]) % len) + len) % len;
  if (step === 0 || idxs.some((v, i) => i >= 2 && (((v - idxs[i - 1]) % len) + len) % len !== step)) continue;
  const lastIdx = idxs[idxs.length - 1];
  const sample = strs[strs.length - 1];
  return {
   kind: 'cycle',
   label: len === 4 ? 'Kvartal' : len === 7 ? 'Veckodagar' : 'Månader',
   confidence: 0.96,
   formulaTemplate: null,
   nextValues: n => Array.from({length: n}, (_, i) => applyCase(sample, cycle[(lastIdx + step * (i + 1)) % len]))
  };
 }
 return null;
}

function inferAlphaPattern(strs) {
 const hasSv = strs.some(s => 'ÅÄÖåäö'.includes(s));
 if (hasSv && strs.every(s => s.length === 1 && SV_ALPHA.includes(s.toUpperCase()))) {
  const idxs = strs.map(s => SV_ALPHA.indexOf(s.toUpperCase()));
  const step = idxs[1] - idxs[0];
  if (step !== 0 && idxs.every((v, i) => i === 0 || v - idxs[i - 1] === step)) {
   const isLower = strs[0] === strs[0].toLowerCase();
   const last = idxs[idxs.length - 1];
   return {
    kind: 'alpha',
    label: step > 0 ? 'Alfabetisk serie' : 'Omvänd alfabetisk serie',
    confidence: 0.94,
    formulaTemplate: null,
    nextValues: n =>
     Array.from({length: n}, (_, i) => {
      const ch = SV_ALPHA[(((last + step * (i + 1)) % 29) + 29) % 29];
      return isLower ? ch.toLowerCase() : ch;
     })
   };
  }
 }
 if (strs.every(s => /^[A-Za-z]{1,3}$/.test(s))) {
  const isLower = strs.every(s => s === s.toLowerCase());
  const isUpper = strs.every(s => s === s.toUpperCase());
  if (isLower || isUpper) {
   const idxs = strs.map(colLabelToIndex);
   const step = idxs[1] - idxs[0];
   if (step !== 0 && Math.abs(step) <= 5 && idxs.every((v, i) => i === 0 || v - idxs[i - 1] === step)) {
    const last = idxs[idxs.length - 1];
    return {
     kind: 'alpha',
     label: step > 0 ? 'Bokstavsserie' : 'Omvänd bokstavsserie',
     confidence: 0.94,
     formulaTemplate: null,
     nextValues: n =>
      Array.from({length: n}, (_, i) => {
       const pos = last + step * (i + 1);
       const lbl = pos < 0 ? SV_ALPHA[((pos % 26) + 26) % 26] : colIndexToLabel(pos);
       return isLower ? lbl.toLowerCase() : lbl;
      })
    };
   }
  }
 }
 return null;
}

function inferDatePattern(strs) {
 const dates = strs.map(parseIsoDate);
 if (dates.some(d => !d)) return null;
 const months = dates.map(d => d.y * 12 + d.m);
 const mStep = months[1] - months[0];
 if (mStep !== 0 && dates.every((d, i) => i === 0 || (months[i] - months[i - 1] === mStep && d.day === dates[0].day))) {
  const last = dates[dates.length - 1];
  return {
   kind: 'date_step',
   label: `Datum (+${mStep} mån)`,
   confidence: 0.95,
   formulaTemplate: null,
   nextValues: n =>
    Array.from({length: n}, (_, i) => {
     const totalM = last.y * 12 + last.m + mStep * (i + 1);
     const y = Math.floor(totalM / 12);
     const m = ((totalM % 12) + 12) % 12;
     const maxDay = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
     return new Date(Date.UTC(y, m, Math.min(last.day, maxDay))).toISOString().slice(0, 10);
    })
  };
 }
 const diffs = dates.slice(1).map((d, i) => Math.round((d.date - dates[i].date) / 86400000));
 const step = diffs[0];
 if (step !== 0 && diffs.every(d => d === step)) {
  const lastMs = dates[dates.length - 1].date.getTime();
  return {
   kind: 'date_step',
   label: `Datum (${step > 0 ? `+${step}` : step} d)`,
   confidence: 0.95,
   formulaTemplate: null,
   nextValues: n => Array.from({length: n}, (_, i) => new Date(lastMs + step * (i + 1) * 86400000).toISOString().slice(0, 10))
  };
 }
 return null;
}

function inferPrefixNumPattern(strs) {
 const parts = strs.map(s => s.match(/^(.*?)(\d+)$/));
 if (parts.some(p => !p)) return null;
 const prefix = parts[0][1];
 if (!prefix || parts.some(p => p[1] !== prefix)) return null;
 const width = parts[0][2].length;
 const padded = parts.some(p => p[2].startsWith('0') && p[2].length > 1);
 const nums = parts.map(p => Number(p[2]));
 const step = nums[1] - nums[0];
 if (step === 0 || nums.some((v, i) => i > 0 && v - nums[i - 1] !== step)) return null;
 const last = nums[nums.length - 1];
 return {
  kind: 'prefix_num',
  label: `Text + löpnummer (${step > 0 ? `+${step}` : step})`,
  confidence: 0.95,
  formulaTemplate: null,
  nextValues: n =>
   Array.from({length: n}, (_, i) => {
    const s = String(Math.max(0, last + step * (i + 1)));
    return `${prefix}${padded ? s.padStart(width, '0') : s}`;
   })
 };
}

function inferNumericPattern(nums) {
 const n = nums.length;
 const d0 = roundClean(nums[1] - nums[0]);
 if (Math.abs(d0) > EPS && nums.every((v, i) => i === 0 || Math.abs(v - nums[i - 1] - d0) < EPS)) {
  const last = nums[n - 1];
  return {
   kind: 'arithmetic',
   label: `Aritmetisk (${d0 > 0 ? `+${d0}` : d0})`,
   confidence: 0.96,
   formulaTemplate: d0 >= 0 ? `={PREV}+${d0}` : `={PREV}${d0}`,
   toFormula: prev => (d0 >= 0 ? `=${prev}+${d0}` : `=${prev}${d0}`),
   nextValues: c => Array.from({length: c}, (_, i) => String(roundClean(last + d0 * (i + 1))))
  };
 }
 if (n >= 3 && nums.every(v => Math.abs(v) > EPS)) {
  const r0 = roundClean(nums[1] / nums[0]);
  if (Math.abs(r0 - 1) > EPS && nums.every((v, i) => i === 0 || Math.abs(v / nums[i - 1] - r0) < EPS)) {
   const last = nums[n - 1];
   return {
    kind: 'geometric',
    label: `Geometrisk (×${r0})`,
    confidence: 0.95,
    formulaTemplate: `={PREV}*${r0}`,
    toFormula: prev => `=${prev}*${r0}`,
    nextValues: c => Array.from({length: c}, (_, i) => String(roundClean(last * Math.pow(r0, i + 1))))
   };
  }
 }
 if (n >= 3) {
  for (const exp of [2, 3]) {
   const roots = nums.map(v => (v >= 0 ? Math.round(Math.pow(v, 1 / exp)) : -1));
   if (roots.every((r, i) => r >= 0 && Math.abs(Math.pow(r, exp) - nums[i]) < EPS)) {
    const step = roots[1] - roots[0];
    if (step !== 0 && roots.every((r, i) => i === 0 || r - roots[i - 1] === step)) {
     const last = roots[n - 1];
     return {
      kind: 'power',
      label: exp === 2 ? 'Kvadratserie (n²)' : 'Kubikserie (n³)',
      confidence: 0.93,
      formulaTemplate: null,
      nextValues: c => Array.from({length: c}, (_, i) => String(Math.pow(last + step * (i + 1), exp)))
     };
    }
   }
  }
 }
 if (n >= 4 && nums.every((v, i) => i < 2 || Math.abs(v - (nums[i - 1] + nums[i - 2])) < EPS)) {
  return {
   kind: 'fibonacci',
   label: 'Fibonacci',
   confidence: 0.94,
   formulaTemplate: '={PREV2}+{PREV}',
   toFormula: (prev, prev2) => (prev2 ? `=${prev2}+${prev}` : null),
   nextValues: c => {
    const out = [];
    let [a, b] = [nums[n - 2], nums[n - 1]];
    for (let i = 0; i < c; i++) {
     const v = roundClean(a + b);
     out.push(String(v));
     [a, b] = [b, v];
    }
    return out;
   }
  };
 }
 return null;
}

/** Identifiera 1D-mönster i en sekvens av värden. Returnerar null vid brus. */
export function inferSeries1D(values) {
 const list = (Array.isArray(values) ? values : []).map(v => (v === null || v === undefined ? '' : String(v).trim()));
 if (list.length < 2 || list.some(s => !s)) return null;
 if (list.every(s => s === list[0])) {
  return {kind: 'constant', label: 'Konstant värde', confidence: 0.75, formulaTemplate: null, nextValues: n => Array(n).fill(list[0])};
 }
 const nums = list.map(s => (/^\d{4}-\d{2}-\d{2}$/.test(s) ? null : parseNumericInput(s)?.kind === 'number' ? parseNumericInput(s).numeric : null));
 if (nums.every(v => v !== null)) return inferNumericPattern(nums);
 return inferDatePattern(list) || inferCyclePattern(list) || inferAlphaPattern(list) || inferPrefixNumPattern(list);
}

function getEval(sheet, evalCells, col, row) {
 const k = cellKey(col, row);
 const rec = evalCells?.[k];
 if (rec) return {raw: rec.raw ?? '', value: rec.value ?? '', numeric: rec.numeric};
 const cell = sheet?.cells?.[k];
 if (!cell) return {raw: '', value: '', numeric: null};
 const p = parseNumericInput(cell.raw);
 return {raw: String(cell.raw ?? ''), value: p ? p.numeric : String(cell.raw ?? ''), numeric: p ? p.numeric : null};
}

const isClean = n => Number.isFinite(n) && Math.abs(Math.round(n * 100) - n * 100) < EPS;

function scanRelationsInRows(sheet, evalCells, c1, c2, dataStart, r2) {
 const rows = Array.from({length: r2 - dataStart + 1}, (_, i) => dataStart + i);
 if (rows.length < 2) return null;
 const mkRel = (tc, kind, label, confidence, formulaTemplate, formulaForRow) => ({
  kind,
  label,
  confidence,
  targetCol: tc,
  dataStart,
  formulaTemplate,
  formulaForRow
 });
 for (let tc = c2; tc > c1; tc--) {
  const tRaw = rows.map(r => getEval(sheet, evalCells, tc, r));
  if (tRaw.every(v => v.raw === '')) continue;
  const tNum = tRaw.map(v => v.numeric);
  const lt = colIndexToLabel(tc);
  if (tNum.every(v => v !== null)) {
   for (let ca = c1; ca < tc; ca++) {
    const aV = rows.map(r => getEval(sheet, evalCells, ca, r).numeric);
    if (aV.some(v => v === null)) continue;
    const la = colIndexToLabel(ca);
    for (let cb = ca + 1; cb < tc; cb++) {
     const bV = rows.map(r => getEval(sheet, evalCells, cb, r).numeric);
     if (bV.some(v => v === null)) continue;
     const lb = colIndexToLabel(cb);
     /** @type {Array<[string, (a: number, b: number) => number]>} */
     const binaryOps = [
      ['+', (a, b) => a + b],
      ['-', (a, b) => a - b],
      ['*', (a, b) => a * b],
      ['/', (a, b) => (Math.abs(b) > EPS ? a / b : NaN)]
     ];
     for (const [sym, fn] of binaryOps) {
      if (rows.every((_, i) => Math.abs(fn(aV[i], bV[i]) - tNum[i]) < EPS)) {
       return mkRel(tc, 'binary_relation', `${lt} = ${la} ${sym} ${lb}`, 0.96, `=${la}{r}${sym}${lb}{r}`, r => `=${la}${r + 1}${sym}${lb}${r + 1}`);
      }
     }
    }
    if (aV.every(v => Math.abs(v) > EPS)) {
     const k = roundClean(tNum[0] / aV[0]);
     if (k !== 1 && (isClean(k) || rows.length >= 3) && rows.every((_, i) => Math.abs(aV[i] * k - tNum[i]) < EPS)) {
      return mkRel(tc, 'linear_scale', `${lt} = ${k} × ${la}`, isClean(k) ? 0.96 : 0.91, `=${la}{r}*${k}`, r => `=${la}${r + 1}*${k}`);
     }
    }
    if (rows.length >= 3) {
     const i2 = aV.findIndex(v => Math.abs(v - aV[0]) > EPS);
     if (i2 > 0) {
      const a = roundClean((tNum[i2] - tNum[0]) / (aV[i2] - aV[0]));
      const b = roundClean(tNum[0] - a * aV[0]);
      if (isClean(a) && isClean(b) && Math.abs(b) > EPS && rows.every((_, i) => Math.abs(a * aV[i] + b - tNum[i]) < EPS)) {
       const bPart = b >= 0 ? `+${b}` : String(b);
       return mkRel(tc, 'affine', `${lt} = ${a}×${la} ${bPart}`, 0.93, `=${la}{r}*${a}${bPart}`, r => `=${la}${r + 1}*${a}${bPart}`);
      }
     }
    }
   }
  } else if (tRaw.every(v => typeof v.value === 'string' && v.value !== '')) {
   const tS = tRaw.map(v => String(v.value));
   for (let ca = c1; ca < tc; ca++) {
    const aS = rows.map(r => String(getEval(sheet, evalCells, ca, r).value ?? ''));
    if (aS.some(s => !s)) continue;
    const la = colIndexToLabel(ca);
    if (rows.every((_, i) => aS[i].toUpperCase() === tS[i])) {
     return mkRel(tc, 'flash_upper', `${lt} = VERSALER(${la})`, 0.94, `=VERSALER(${la}{r})`, r => `=VERSALER(${la}${r + 1})`);
    }
    const len0 = tS[0].length;
    if (len0 > 0 && len0 <= 8 && tS.every((s, i) => s.length === len0 && aS[i].startsWith(s))) {
     return mkRel(tc, 'flash_left', `${lt} = VÄNSTER(${la}; ${len0})`, 0.93, `=VÄNSTER(${la}{r};${len0})`, r => `=VÄNSTER(${la}${r + 1};${len0})`);
    }
    for (let cb = ca + 1; cb < tc; cb++) {
     const bS = rows.map(r => String(getEval(sheet, evalCells, cb, r).value ?? ''));
     if (bS.some(s => !s)) continue;
     const lb = colIndexToLabel(cb);
     if (rows.every((_, i) => `${aS[i]} ${bS[i]}` === tS[i])) {
      return mkRel(
       tc,
       'flash_concat',
       `${lt} = CONCAT(${la}; " "; ${lb})`,
       0.95,
       `=CONCAT(${la}{r};" ";${lb}{r})`,
       r => `=CONCAT(${la}${r + 1};" ";${lb}${r + 1})`
      );
     }
    }
   }
  }
 }
 return null;
}

/** Upptäck 2D-kolumnrelationer i en tabellmarkering (max 500×30). */
export function inferTableRelations(sheet, evalCells = {}, bounds = {c1: 0, c2: 0, r1: 0, r2: 0}) {
 if (!sheet) return null;
 const c1 = Math.max(0, Math.min(bounds.c1, bounds.c2));
 const c2 = Math.min(c1 + 29, Math.max(bounds.c1, bounds.c2));
 const r1 = Math.max(0, Math.min(bounds.r1, bounds.r2));
 const r2 = Math.min(r1 + 499, Math.max(bounds.r1, bounds.r2));
 if (c2 <= c1 || r2 <= r1) return null;
 const firstHasText = Array.from({length: c2 - c1 + 1}, (_, i) => getEval(sheet, evalCells, c1 + i, r1)).some(v => v.raw && v.numeric === null);
 if (firstHasText && r2 - r1 >= 2) {
  return scanRelationsInRows(sheet, evalCells, c1, c2, r1 + 1, r2) || scanRelationsInRows(sheet, evalCells, c1, c2, r1, r2);
 }
 return scanRelationsInRows(sheet, evalCells, c1, c2, r1, r2);
}

/** Analysera markering och returnera högkonfidens-mönster + batch-generator. */
export function analyzeSelectionPattern(sheet, evalCells = {}, bounds = {c1: 0, c2: 0, r1: 0, r2: 0}) {
 if (!sheet) return null;
 const c1 = Math.max(0, Math.min(bounds.c1, bounds.c2));
 const c2 = Math.min(c1 + 29, Math.max(bounds.c1, bounds.c2));
 const r1 = Math.max(0, Math.min(bounds.r1, bounds.r2));
 const r2 = Math.min(r1 + 499, Math.max(bounds.r1, bounds.r2));

 if (c2 > c1 && r2 > r1) {
  const rel = inferTableRelations(sheet, evalCells, {c1, c2, r1, r2});
  if (rel) {
   return {
    scope: '2d',
    axis: 'table',
    ...rel,
    toBatchOps: ({count = 5, asFormula = true, sheetId = sheet.id} = {}) => ({
     type: 'cell:batch',
     sheetId,
     changes: asFormula
      ? Array.from({length: r2 - rel.dataStart + 1 + Math.max(0, count)}, (_, i) => ({
         key: cellKey(rel.targetCol, rel.dataStart + i),
         raw: rel.formulaForRow(rel.dataStart + i)
        }))
      : []
    })
   };
  }
 }
 if (c1 === c2 && r2 > r1) {
  const pat = inferSeries1D(Array.from({length: r2 - r1 + 1}, (_, i) => getEval(sheet, evalCells, c1, r1 + i).value));
  if (!pat) return null;
  return {
   scope: '1d',
   axis: 'col',
   ...pat,
   toBatchOps: ({count = 5, asFormula = false, sheetId = sheet.id} = {}) => ({
    type: 'cell:batch',
    sheetId,
    changes: pat.nextValues(count).map((val, idx) => {
     const r = r2 + 1 + idx;
     const raw = asFormula && pat.toFormula ? pat.toFormula(cellKey(c1, r - 1), cellKey(c1, r - 2)) || val : val;
     return {key: cellKey(c1, r), raw};
    })
   })
  };
 }
 if (r1 === r2 && c2 > c1) {
  const pat = inferSeries1D(Array.from({length: c2 - c1 + 1}, (_, i) => getEval(sheet, evalCells, c1 + i, r1).value));
  if (!pat) return null;
  return {
   scope: '1d',
   axis: 'row',
   ...pat,
   toBatchOps: ({count = 5, asFormula = false, sheetId = sheet.id} = {}) => ({
    type: 'cell:batch',
    sheetId,
    changes: pat.nextValues(count).map((val, idx) => {
     const c = c2 + 1 + idx;
     const raw = asFormula && pat.toFormula ? pat.toFormula(cellKey(c - 1, r1), cellKey(c - 2, r1)) || val : val;
     return {key: cellKey(c, r1), raw};
    })
   })
  };
 }
 return null;
}

export {inspectPatternFillAhead} from './deps.mjs';

const CITY_SET = new Set(SV_CITIES.map(s => s.toLowerCase()));
const FIRST_SET = new Set(SV_FIRST_NAMES.map(s => s.toLowerCase()));
const CUST_SET = new Set(SV_CUSTOMERS.map(s => s.toLowerCase()));
const ROLE_SET = new Set(SV_ROLES.map(s => s.toLowerCase()));
const STATUS_SET = new Set(SV_STATUS_LIST.map(s => s.toLowerCase()));

/** Semantisk profilering av bladets kolumner samt numerisk statistik. */
export function classifySheetColumns(sheet, evalCells = {}, bounds = null) {
 if (!sheet) return {};
 let [maxC, maxR] = bounds ? [bounds.c2, bounds.r2] : [0, 0];
 if (!bounds) {
  for (const k of Object.keys(sheet.cells || {})) {
   const m = k.match(/^([A-Z]+)(\d+)$/);
   if (m) [maxC, maxR] = [Math.max(maxC, colLabelToIndex(m[1])), Math.max(maxR, Number(m[2]) - 1)];
  }
 }
 const cStart = bounds ? Math.max(0, bounds.c1) : 0;
 const rStart = bounds ? Math.max(0, bounds.r1) : 0;
 const out = {};
 for (let c = cStart; c <= Math.min(cStart + 29, maxC); c++) {
  const meta = sheet.columns?.[String(c)] || {};
  const hCell = sheet.cells?.[cellKey(c, rStart)]?.raw || '';
  const title = String(meta.title || hCell || colIndexToLabel(c)).trim();
  const tl = title.toLowerCase();
  const hasHeader = maxR > rStart && Boolean(hCell) && parseNumericInput(hCell) === null;
  const dataRowStart = hasHeader ? rStart + 1 : rStart;
  const samples = [];
  let fCount = 0;
  for (let r = dataRowStart; r <= Math.min(dataRowStart + 499, maxR); r++) {
   const ev = getEval(sheet, evalCells, c, r);
   if (ev.raw === '') continue;
   if (String(ev.raw).startsWith('=')) fCount++;
   samples.push(ev);
  }
  const vals = samples.map(s => String(s.value ?? '').trim()).filter(Boolean);
  const nums = samples.map(s => s.numeric).filter(v => typeof v === 'number' && Number.isFinite(v));
  let semanticType = 'text';
  if (meta.semanticHint) semanticType = String(meta.semanticHint);
  else if (samples.length && fCount === samples.length) semanticType = 'formula';
  else if (vals.some(v => /^(?:\d{6}|\d{8})[-+]\d{4}$/.test(v))) semanticType = 'ssn_like';
  else if (vals.some(v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) || /e-?post|mail/.test(tl)) semanticType = 'email';
  else if (vals.some(v => /^(?:\+46|07\d)[\s-]?\d{2,3}[\s-]?\d{2,4}/.test(v)) || /telefon|mobil|tel/.test(tl)) semanticType = 'phone';
  else if (meta.type === 'date' || (vals.length && vals.every(v => /^\d{4}-\d{2}-\d{2}$/.test(v)))) semanticType = 'date';
  else if (meta.type === 'checkbox' || (vals.length && vals.every(v => ['true', 'false'].includes(v.toLowerCase())))) semanticType = 'boolean';
  else if (meta.type === 'percent' || /beläggning|sannolikhet|procent|marginal/.test(tl)) semanticType = 'percent';
  else if (meta.type === 'currency' || /lön|pris|belopp|budget|utfall|intäkt|kostnad|affär|värde/.test(tl)) semanticType = 'currency';
  else if (/ålder|age/.test(tl) && nums.length) semanticType = 'age';
  else if (nums.length && nums.length >= vals.length * 0.8) semanticType = 'number';
  else if (meta.type === 'person' || /namn|ansvarig|kontakt|konsult|chef|ägare/.test(tl) || vals.some(v => FIRST_SET.has(v.split(/\s+/)[0]?.toLowerCase())))
   semanticType = 'person_name';
  else if (/stad|ort|kontor|city/.test(tl) || vals.some(v => CITY_SET.has(v.toLowerCase()))) semanticType = 'city';
  else if (/kund|företag|bolag|organisation|org/.test(tl) || vals.some(v => CUST_SET.has(v.toLowerCase()) || /\bAB$/i.test(v))) semanticType = 'company';
  else if (/roll|titel|befattning/.test(tl) || vals.some(v => ROLE_SET.has(v.toLowerCase()))) semanticType = 'role';
  else if (meta.type === 'status' || /status|fas/.test(tl) || vals.some(v => STATUS_SET.has(v.toLowerCase()))) semanticType = 'status';
  const isInt = nums.every(n => Number.isInteger(n));
  const stats = nums.length
   ? {
      min: Math.min(...nums),
      max: Math.max(...nums),
      mean: roundClean(nums.reduce((a, b) => a + b, 0) / nums.length),
      decimals: isInt ? 0 : 2,
      isInteger: isInt,
      stepRounding: isInt && nums.every(n => n % 1000 === 0) ? 1000 : isInt && nums.every(n => n % 100 === 0) ? 100 : isInt ? 1 : 0.01
     }
   : null;
  out[String(c)] = {col: c, title, colType: meta.type || 'text', semanticType, hasHeader, dataRowStart, stats, sampleCount: samples.length};
 }
 return out;
}
