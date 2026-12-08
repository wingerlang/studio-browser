// Extra formelfunktioner: datum, slump/sekvenser, sannolikhetsfördelningar och smarta objekt.

import {countComments, countLikes, countVotes} from '../core/itemMeta.mjs';
import {createPrng, deriveCellSeed, pickSyntheticValue} from '../suite/datasets.mjs';
import {parseNumericInput} from './formulaFormat.mjs';
import {ArkFormulaError} from './formulaRanges.mjs';
import {toNumber} from './formulaTokens.mjs';
import {evaluateNotesChecklistFormula} from './notesFormulas.mjs';
import {parseProbNumber} from './probSpec.mjs';
import {evalOrgFormula} from './orgFormulas.mjs';
import {evalGoalFormula} from './goalFormulas.mjs';
import {getSmartObjectField, parseDurationToSeconds, parseSmartToNumber} from './smartObjects.mjs';
import {evalSuiteFormulaFunction} from './suiteFormulas.mjs';

export {evalGoalFormula, evalOrgFormula, evalSuiteFormulaFunction};

function evalFormulaDistribution(spec, ctx) {
 if (typeof ctx?.sampleMcSpec === 'function') {
  return ctx.sampleMcSpec(spec);
 }
 return spec.expectedValue;
}

function resolveDistFromArgNode(argNode, ctx) {
 const toks = argNode?.tokens;
 if (!toks || toks.length !== 1 || typeof ctx?.resolveProbDist !== 'function') return null;
 if (toks[0].type === 'ref' || toks[0].type === 'ident') {
  return ctx.resolveProbDist(toks[0]);
 }
 return null;
}

function resolveSmartFromArgNode(argNode, ctx) {
 const toks = argNode?.tokens;
 if (!toks || toks.length !== 1 || typeof ctx?.resolveCellRecord !== 'function') return null;
 if (toks[0].type === 'ref' || toks[0].type === 'ident') {
  return ctx.resolveCellRecord(toks[0])?.smartObject || null;
 }
 return null;
}

function interpolateSortedQuantile(sorted, q) {
 if (!sorted?.length) return 0;
 if (sorted.length === 1) return sorted[0];
 const clamped = Math.max(0, Math.min(1, q));
 const pos = clamped * (sorted.length - 1);
 const lo = Math.floor(pos);
 const hi = Math.ceil(pos);
 if (lo === hi) return sorted[lo];
 return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}

function matchesProbCriterion(val, critRaw) {
 const s = String(critRaw ?? '>0').trim() || '>0';
 const m = s.match(/^(<=|>=|<>|!=|=|<|>)\s*(.+)$/);
 const op = m ? m[1] : '>=';
 const rhsStr = m ? m[2] : s;
 const rhsNum = parseProbNumber(rhsStr)?.value ?? parseNumericInput(rhsStr)?.numeric;
 if (rhsNum === undefined || !Number.isFinite(rhsNum)) throw new ArkFormulaError('#VALUE!');
 if (op === '>') return val > rhsNum;
 if (op === '>=') return val >= rhsNum;
 if (op === '<') return val < rhsNum;
 if (op === '<=') return val <= rhsNum;
 if (op === '=') return Math.abs(val - rhsNum) < 1e-9;
 if (op === '<>' || op === '!=') return Math.abs(val - rhsNum) >= 1e-9;
 return false;
}

function resolveRngForCell(ctx, modeOrGroup = '') {
 const baseSeed = ctx?.docRandomSeed || 'ark_seed';
 const sid = ctx?.currentSheetId || 'sheet_1';
 const ck = ctx?.currentCellKey || 'A1';
 const mode = modeOrGroup !== undefined && modeOrGroup !== null ? String(modeOrGroup).trim() : '';
 if (mode.toLowerCase() === 'renew') {
  return createPrng(deriveCellSeed(baseSeed, sid, ck, `renew:${Number(ctx?.sheetEvalNonce) || 0}`));
 }
 if (mode) {
  const groupSeed = ctx?.docRandomSeeds?.[mode] || `${baseSeed}:g:${mode}`;
  return createPrng(deriveCellSeed(groupSeed, sid, ck, `group:${mode}`));
 }
 return createPrng(deriveCellSeed(baseSeed, sid, ck, ''));
}

/** Expandera en SERIE/SEQUENCE-specifikation till en 2D-matris av tal. */
export function expandSequenceArgs(count = 1, cols = 1, start = 1, step = 1) {
 const rMax = Math.max(1, Math.min(500, Math.trunc(Number(count) || 1)));
 const cMax = Math.max(1, Math.min(26, Math.trunc(Number(cols) || 1)));
 const s0 = Number(start) || 0;
 const st = Number.isFinite(Number(step)) ? Number(step) : 1;
 const matrix = [];
 let cur = s0;
 for (let r = 0; r < rMax; r++) {
  const row = [];
  for (let c = 0; c < cMax; c++) {
   row.push(cur);
   cur += st;
  }
  matrix.push(row);
 }
 return matrix;
}

function flattenRangeArg(arg) {
 if (arg && arg.__range) return arg.values;
 return [arg];
}

/** Räknar röster, gillanden eller kommentarer från `itemMeta` över celler/intervall. */
export function evalMetaCountFunction(name, evalArgNodes, ctx) {
 if (!Array.isArray(evalArgNodes) || evalArgNodes.length === 0) throw new ArkFormulaError('#VALUE!');
 if (typeof ctx?.resolveMetaList !== 'function') throw new ArkFormulaError('#VALUE!');
 const countFn = name === 'VOTES' ? countVotes : name === 'LIKES' ? countLikes : countComments;
 let total = 0;
 for (const argNode of evalArgNodes) {
  const metas = ctx.resolveMetaList(argNode?.tokens || []);
  for (const meta of metas) total += countFn(meta);
 }
 return total;
}

export function callExtraFunction(name, args, evalArgNodes, ctx) {
 switch (name) {
  case 'TODAY': {
   const d = ctx?.now instanceof Date ? ctx.now : new Date();
   return d.toISOString().slice(0, 10);
  }
  case 'NOW': {
   const d = ctx?.now instanceof Date ? ctx.now : new Date();
   return `${d.toISOString().slice(0, 10)} ${d.toISOString().slice(11, 16)}`;
  }
  case 'RANDOM': {
   if (args.length === 0) {
    return Math.round(resolveRngForCell(ctx, '').next() * 10000) / 10000;
   }
   if (args.length === 1) {
    const a0 = args[0];
    if (typeof a0 === 'string' && !parseNumericInput(a0)) {
     return Math.round(resolveRngForCell(ctx, a0).next() * 10000) / 10000;
    }
    const maxVal = toNumber(a0);
    const prng = resolveRngForCell(ctx, '');
    return Number.isInteger(maxVal) && maxVal >= 1 ? prng.int(1, maxVal) : prng.float(0, maxVal, 2);
   }
   const lo = toNumber(args[0]);
   const hi = toNumber(args[1]);
   const mode = args[2] !== undefined ? String(args[2]) : '';
   const prng = resolveRngForCell(ctx, mode);
   if (Number.isInteger(lo) && Number.isInteger(hi)) {
    return prng.int(lo, hi);
   }
   return prng.float(lo, hi, 2);
  }
  case 'PICK': {
   if (args.length === 0) throw new ArkFormulaError('#VALUE!');
   let modeOrGroup = '';
   let poolArgs = args;
   if (args.length >= 2 && typeof args[args.length - 1] === 'string') {
    const tail = args[args.length - 1].trim();
    const lowTail = tail.toLowerCase();
    if (lowTail === 'renew') {
     modeOrGroup = 'renew';
     poolArgs = args.slice(0, -1);
    } else if (lowTail.startsWith('group:')) {
     modeOrGroup = tail.slice(6).trim();
     poolArgs = args.slice(0, -1);
    }
   }
   const candidates = poolArgs.flatMap(flattenRangeArg).filter(v => v !== '' && v !== null && v !== undefined);
   if (candidates.length === 0) throw new ArkFormulaError('#VALUE!');
   return resolveRngForCell(ctx, modeOrGroup).pick(candidates);
  }
  case 'SAMPLE': {
   if (args.length === 0) throw new ArkFormulaError('#VALUE!');
   const category = String(args[0] ?? '').trim();
   const mode = args[1] !== undefined ? String(args[1]) : '';
   const val = pickSyntheticValue(category, resolveRngForCell(ctx, mode));
   if (val === null) throw new ArkFormulaError('#VALUE!');
   return val;
  }
  case 'SEQUENCE': {
   if (args.length === 0) throw new ArkFormulaError('#VALUE!');
   const start = args[2] !== undefined ? toNumber(args[2]) : 1;
   return start;
  }
  case 'P10':
  case 'P50':
  case 'P90': {
   if (args.length === 0) throw new ArkFormulaError('#VALUE!');
   const dist = resolveDistFromArgNode(evalArgNodes[0], ctx);
   if (dist) {
    if (name === 'P10') return dist.p10;
    if (name === 'P90') return dist.p90;
    return dist.p50;
   }
   return toNumber(args[0]);
  }
  case 'PERCENTIL': {
   if (args.length < 2) throw new ArkFormulaError('#VALUE!');
   const pctRaw = toNumber(args[1]);
   const q = Math.max(0, Math.min(1, pctRaw > 1 ? pctRaw / 100 : pctRaw));
   const dist = resolveDistFromArgNode(evalArgNodes[0], ctx);
   if (dist?.sortedSamples?.length) {
    return interpolateSortedQuantile(dist.sortedSamples, q);
   }
   return toNumber(args[0]);
  }
  case 'INTERVALL': {
   if (args.length < 2) throw new ArkFormulaError('#VALUE!');
   const a = toNumber(args[0]);
   const b = toNumber(args[1]);
   const min = Math.min(a, b);
   const max = Math.max(a, b);
   return evalFormulaDistribution({kind: 'uniform', min, max, expectedValue: (min + max) / 2}, ctx);
  }
  case 'NORMAL': {
   if (args.length < 2) throw new ArkFormulaError('#VALUE!');
   const mean = toNumber(args[0]);
   const stdDev = toNumber(args[1]);
   if (stdDev < 0) throw new ArkFormulaError('#VALUE!');
   return evalFormulaDistribution({kind: 'normal', mean, stdDev, expectedValue: mean}, ctx);
  }
  case 'TRIANGEL':
  case 'PERT': {
   if (args.length < 3) throw new ArkFormulaError('#VALUE!');
   const a = toNumber(args[0]);
   const b = toNumber(args[1]);
   const c = toNumber(args[2]);
   const sorted = [a, b, c].sort((x, y) => x - y);
   const min = sorted[0];
   const max = sorted[2];
   const mode = Math.max(min, Math.min(max, b));
   const kind = name === 'PERT' ? 'pert' : 'triangular';
   const expectedValue = kind === 'pert' ? (min + 4 * mode + max) / 6 : (min + mode + max) / 3;
   return evalFormulaDistribution({kind, min, mode, max, expectedValue}, ctx);
  }
  case 'LOGNORMAL': {
   if (args.length < 2) throw new ArkFormulaError('#VALUE!');
   const mean = toNumber(args[0]);
   const stdDev = toNumber(args[1]);
   if (mean <= 0 || stdDev < 0) throw new ArkFormulaError('#VALUE!');
   return evalFormulaDistribution({kind: 'lognormal', mean, stdDev, expectedValue: mean}, ctx);
  }
  case 'BERNOULLI':
  case 'CHANS':
  case 'RISK': {
   if (args.length === 0) throw new ArkFormulaError('#VALUE!');
   const toChanceVal = v => (typeof v === 'number' ? v : (parseProbNumber(String(v ?? ''))?.value ?? toNumber(v)));
   const isPayoffSecondArg =
    args.length >= 2 && (typeof args[1] === 'number' || (typeof args[1] === 'string' && !/^[<>!=]/.test(args[1].trim()) && parseProbNumber(args[1]) !== null));
   if (name === 'BERNOULLI' || (name === 'CHANS' && (args.length >= 3 || isPayoffSecondArg))) {
    const pRaw = toChanceVal(args[0]);
    const p = Math.max(0, Math.min(1, pRaw > 1 && pRaw <= 100 ? pRaw / 100 : pRaw));
    const hitVal = args[1] !== undefined ? toChanceVal(args[1]) : 1;
    const missVal = args[2] !== undefined ? toChanceVal(args[2]) : 0;
    return evalFormulaDistribution({kind: 'chance', p, hitVal, hitSpec: null, missVal, missSpec: null, expectedValue: p * hitVal + (1 - p) * missVal}, ctx);
   }
   const crit = args[1] !== undefined && args[1] !== '' ? args[1] : name === 'RISK' ? '<0' : '>0';
   const dist = resolveDistFromArgNode(evalArgNodes[0], ctx);
   if (dist?.samples?.length) {
    let hits = 0;
    let valid = 0;
    for (let idx = 0; idx < dist.samples.length; idx++) {
     const sv = dist.samples[idx];
     if (!Number.isFinite(sv)) continue;
     valid++;
     if (matchesProbCriterion(sv, crit)) hits++;
    }
    return valid > 0 ? hits / valid : 0;
   }
   return matchesProbCriterion(toNumber(args[0]), crit) ? 1 : 0;
  }
  case 'TOSECONDS': {
   if (args.length === 0) throw new ArkFormulaError('#VALUE!');
   const smart = resolveSmartFromArgNode(evalArgNodes[0], ctx);
   const secs = parseDurationToSeconds(args[0], smart);
   if (secs === null) throw new ArkFormulaError('#VALUE!');
   return secs;
  }
  case 'TOMINUTES': {
   if (args.length === 0) throw new ArkFormulaError('#VALUE!');
   const smart = resolveSmartFromArgNode(evalArgNodes[0], ctx);
   const secs = parseDurationToSeconds(args[0], smart);
   if (secs === null) throw new ArkFormulaError('#VALUE!');
   return secs / 60;
  }
  case 'TONUMBER': {
   if (args.length === 0) throw new ArkFormulaError('#VALUE!');
   const smart = resolveSmartFromArgNode(evalArgNodes[0], ctx);
   const num = parseSmartToNumber(args[0], smart);
   if (num === null) throw new ArkFormulaError('#VALUE!');
   return num;
  }
  case 'TOTEXT': {
   if (args.length === 0) throw new ArkFormulaError('#VALUE!');
   const smart = resolveSmartFromArgNode(evalArgNodes[0], ctx);
   return smart ? String(smart.text ?? '') : String(args[0] ?? '');
  }
  case 'SMART': {
   if (args.length === 0) throw new ArkFormulaError('#VALUE!');
   const smart = resolveSmartFromArgNode(evalArgNodes[0], ctx);
   return getSmartObjectField(smart, args[1], args[0]);
  }
  case 'KLARA':
  case 'ATT_GÖRA': {
   if (args.length === 0) throw new ArkFormulaError('#VALUE!');
   return evaluateNotesChecklistFormula(name, args[0], args[1] ?? '', ctx);
  }
  default:
   throw new ArkFormulaError('#NAME?');
 }
}
