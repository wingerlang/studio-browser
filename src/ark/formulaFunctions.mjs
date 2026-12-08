// Kärnfunktioner för formler (bas, logik, villkor, matte, text och uppslag) samt alias-mappning.

import {parseNumericInput} from './formulaFormat.mjs';
import {callExtraFunction, evalGoalFormula, evalMetaCountFunction, evalOrgFormula, evalSuiteFormulaFunction} from './formulaFunctionsExtra.mjs';
import {ArkFormulaError, isArkError} from './formulaRanges.mjs';
import {compareValues, matchesCriterion, toBool, toNumber} from './formulaTokens.mjs';

const FUNC_ALIASES = Object.freeze({
 SUMMA: 'SUM',
 AVG: 'AVERAGE',
 MEDEL: 'AVERAGE',
 ANTAL: 'COUNT',
 ANTALV: 'COUNTA',
 OM: 'IF',
 OMFEL: 'IFERROR',
 OCH: 'AND',
 ELLER: 'OR',
 ICKE: 'NOT',
 'SUMMA.OM': 'SUMIF',
 SUMMAOM: 'SUMIF',
 'ANTAL.OM': 'COUNTIF',
 ANTALOM: 'COUNTIF',
 'MEDEL.OM': 'AVERAGEIF',
 MEDELOM: 'AVERAGEIF',
 'MIN.OM': 'MINIF',
 MINOM: 'MINIF',
 'MAX.OM': 'MAXIF',
 MAXOM: 'MAXIF',
 UNIKA: 'COUNTUNIQUE',
 UNIK: 'COUNTUNIQUE',
 AVRUNDA: 'ROUND',
 LÄNGD: 'LEN',
 VERSALER: 'UPPER',
 GEMENER: 'LOWER',
 RENSA: 'TRIM',
 VÄNSTER: 'LEFT',
 HÖGER: 'RIGHT',
 PASSA: 'MATCH',
 LETARAD: 'VLOOKUP',
 IDAG: 'TODAY',
 NU: 'NOW',
 SLUMP: 'RANDOM',
 RAND: 'RANDOM',
 RANDBETWEEN: 'RANDOM',
 'SLUMP.MELLAN': 'RANDOM',
 VAL: 'PICK',
 CHOOSE_RANDOM: 'PICK',
 EXEMPEL: 'SAMPLE',
 SERIE: 'SEQUENCE',
 PERCENTILE: 'PERCENTIL',
 PROB: 'CHANS',
 KONTROLL: 'ASSERT',
 UNIFORM: 'INTERVALL',
 LIKFORMIG: 'INTERVALL',
 RANGE: 'INTERVALL',
 NORM: 'NORMAL',
 N: 'NORMAL',
 TRIANGULAR: 'TRIANGEL',
 TRI: 'TRIANGEL',
 CHANCE: 'CHANS',
 SEKUNDER: 'TOSECONDS',
 TILLSEKUNDER: 'TOSECONDS',
 SECONDS: 'TOSECONDS',
 TOSEC: 'TOSECONDS',
 SEK: 'TOSECONDS',
 MINUTER: 'TOMINUTES',
 TILLMINUTER: 'TOMINUTES',
 MINUTES: 'TOMINUTES',
 TOMIN: 'TOMINUTES',
 TAL: 'TONUMBER',
 TILLTAL: 'TONUMBER',
 VALUE: 'TONUMBER',
 VÄRDE: 'TONUMBER',
 VARDE: 'TONUMBER',
 NUM: 'TONUMBER',
 TILLTEXT: 'TOTEXT',
 TEXTVALUE: 'TOTEXT',
 OBJ: 'SMART',
 OBJVÄRDE: 'SMART',
 OBJVARDE: 'SMART',
 SMARTVÄRDE: 'SMART',
 SMARTVARDE: 'SMART',
 OBJECTVALUE: 'SMART',
 PROP: 'SMART',
 RÖSTER: 'VOTES',
 ROSTER: 'VOTES',
 GILLAR: 'LIKES',
 KOMMENTARER: 'COMMENTS',
 MÖTESTID: 'MEETING_HOURS',
 MOTESTID: 'MEETING_HOURS',
 MEETINGHOURS: 'MEETING_HOURS',
 TILLGÄNGLIG: 'AVAILABLE_HOURS',
 TILLGANGLIG: 'AVAILABLE_HOURS',
 AVAILABLEHOURS: 'AVAILABLE_HOURS',
 TEAMSTORLEK: 'TEAM_SIZE',
 TEAMSIZE: 'TEAM_SIZE',
 DONE: 'KLARA',
 ATT_GORA: 'ATT_GÖRA',
 TODO: 'ATT_GÖRA',
 PULSE: 'PULS',
 WHITEBOARD: 'BOARD',
 LENS: 'LINS',
 HANDELSER: 'HÄNDELSER',
 EVENTS: 'HÄNDELSER',
 PARTICIPANTS: 'DELTAGARE',
 ATTENDEES: 'DELTAGARE'
});

function flattenArgValues(arg) {
 if (arg && arg.__range) {
  return arg.values;
 }
 return [arg];
}

function extractNumbersFromArgs(args) {
 const nums = [];
 for (const arg of args) {
  if (arg && arg.__range) {
   for (const v of arg.values) {
    if (isArkError(v)) throw new ArkFormulaError(v);
    if (typeof v === 'number' && Number.isFinite(v)) nums.push(v);
   }
  } else {
   if (isArkError(arg)) throw new ArkFormulaError(arg);
   if (arg !== null && arg !== undefined && arg !== '') {
    const parsed = parseNumericInput(arg);
    if (parsed) nums.push(parsed.numeric);
    else if (typeof arg === 'string') throw new ArkFormulaError('#VALUE!');
   }
  }
 }
 return nums;
}

export function callBuiltinFunction(rawName, evalArgNodes, ctx) {
 const name = FUNC_ALIASES[rawName] || rawName;

 // Kortslutande funktioner (utvärderar argument först vid behov)
 if (name === 'IF') {
  if (evalArgNodes.length < 2 || evalArgNodes.length > 3) throw new ArkFormulaError('#VALUE!');
  const cond = toBool(evalArgNodes[0]());
  if (cond) return evalArgNodes[1]();
  return evalArgNodes[2] ? evalArgNodes[2]() : false;
 }
 if (name === 'IFERROR') {
  if (evalArgNodes.length !== 2) throw new ArkFormulaError('#VALUE!');
  try {
   const primary = evalArgNodes[0]();
   if (isArkError(primary)) return evalArgNodes[1]();
   return primary;
  } catch (err) {
   if (err instanceof ArkFormulaError) return evalArgNodes[1]();
   throw err;
  }
 }
 if (name === 'ASSERT') {
  if (evalArgNodes.length < 1 || evalArgNodes.length > 3) throw new ArkFormulaError('#VALUE!');
  let condErr = null;
  let passed = false;
  try {
   const primary = evalArgNodes[0]();
   if (isArkError(primary)) {
    condErr = primary;
   } else {
    passed = toBool(primary);
   }
  } catch (err) {
   if (err instanceof ArkFormulaError) {
    condErr = err.code;
   } else {
    throw err;
   }
  }
  const msgArg = evalArgNodes[1] ? evalArgNodes[1]() : '';
  const okArg = evalArgNodes[2] ? evalArgNodes[2]() : '';
  const failMsg =
   msgArg !== undefined && msgArg !== null && String(msgArg).trim() ? String(msgArg).trim() : condErr ? `Formelfel (${condErr})` : 'Kontroll bruten';
  const okLabel = okArg !== undefined && okArg !== null && String(okArg).trim() ? String(okArg).trim() : '✓ OK';
  ctx.cellAssertion = {passed, message: failMsg, okLabel};
  return passed;
 }
 if (name === 'VOTES' || name === 'LIKES' || name === 'COMMENTS') {
  return evalMetaCountFunction(name, evalArgNodes, ctx);
 }
 if (name === 'MEETING_HOURS' || name === 'AVAILABLE_HOURS' || name === 'TEAM_SIZE') {
  return evalOrgFormula(name, evalArgNodes, ctx);
 }
 if (name === 'PULS' || name === 'BOARD') {
  return evalSuiteFormulaFunction(name, evalArgNodes, ctx);
 }
 if (name === 'LINS' || name === 'HÄNDELSER' || name === 'DELTAGARE') {
  return evalGoalFormula(name, evalArgNodes, ctx);
 }

 const args = evalArgNodes.map(fn => fn());

 switch (name) {
  case 'SUM': {
   const nums = extractNumbersFromArgs(args);
   return nums.reduce((a, b) => a + b, 0);
  }
  case 'AVERAGE': {
   const nums = extractNumbersFromArgs(args);
   if (nums.length === 0) throw new ArkFormulaError('#DIV/0!');
   return nums.reduce((a, b) => a + b, 0) / nums.length;
  }
  case 'MIN': {
   const nums = extractNumbersFromArgs(args);
   return nums.length ? Math.min(...nums) : 0;
  }
  case 'MAX': {
   const nums = extractNumbersFromArgs(args);
   return nums.length ? Math.max(...nums) : 0;
  }
  case 'COUNT': {
   let c = 0;
   for (const arg of args) {
    for (const v of flattenArgValues(arg)) {
     if (typeof v === 'number' && Number.isFinite(v)) c++;
    }
   }
   return c;
  }
  case 'COUNTA': {
   let c = 0;
   for (const arg of args) {
    for (const v of flattenArgValues(arg)) {
     if (v !== null && v !== undefined && v !== '') c++;
    }
   }
   return c;
  }
  case 'MEDIAN': {
   const nums = extractNumbersFromArgs(args).sort((a, b) => a - b);
   if (nums.length === 0) throw new ArkFormulaError('#DIV/0!');
   const mid = Math.floor(nums.length / 2);
   return nums.length % 2 === 1 ? nums[mid] : (nums[mid - 1] + nums[mid]) / 2;
  }
  case 'AND': {
   if (args.length === 0) throw new ArkFormulaError('#VALUE!');
   for (const arg of args) {
    for (const v of flattenArgValues(arg)) {
     if (v === '' || v === null || v === undefined) continue;
     if (!toBool(v)) return false;
    }
   }
   return true;
  }
  case 'OR': {
   if (args.length === 0) throw new ArkFormulaError('#VALUE!');
   for (const arg of args) {
    for (const v of flattenArgValues(arg)) {
     if (v === '' || v === null || v === undefined) continue;
     if (toBool(v)) return true;
    }
   }
   return false;
  }
  case 'NOT':
   return !toBool(args[0]);
  case 'SUMIF': {
   if (args.length < 2) throw new ArkFormulaError('#VALUE!');
   const rangeArg = args[0];
   const crit = args[1];
   const sumRangeArg = args[2] || rangeArg;
   const vals = flattenArgValues(rangeArg);
   const sumVals = flattenArgValues(sumRangeArg);
   let total = 0;
   for (let i = 0; i < vals.length; i++) {
    if (matchesCriterion(vals[i], crit)) {
     const sv = sumVals[i];
     if (typeof sv === 'number' && Number.isFinite(sv)) total += sv;
     else {
      const p = parseNumericInput(sv);
      if (p) total += p.numeric;
     }
    }
   }
   return total;
  }
  case 'COUNTIF': {
   if (args.length < 2) throw new ArkFormulaError('#VALUE!');
   const vals = flattenArgValues(args[0]);
   const crit = args[1];
   let count = 0;
   for (const v of vals) {
    if (matchesCriterion(v, crit)) count++;
   }
   return count;
  }
  case 'AVERAGEIF': {
   if (args.length < 2) throw new ArkFormulaError('#VALUE!');
   const vals = flattenArgValues(args[0]);
   const crit = args[1];
   const avgVals = flattenArgValues(args[2] || args[0]);
   let total = 0;
   let hits = 0;
   for (let i = 0; i < vals.length; i++) {
    if (!matchesCriterion(vals[i], crit)) continue;
    const sv = avgVals[i];
    if (typeof sv === 'number' && Number.isFinite(sv)) {
     total += sv;
     hits++;
    } else {
     const p = parseNumericInput(sv);
     if (p) {
      total += p.numeric;
      hits++;
     }
    }
   }
   return hits ? total / hits : 0;
  }
  case 'MINIF':
  case 'MAXIF': {
   if (args.length < 2) throw new ArkFormulaError('#VALUE!');
   const vals = flattenArgValues(args[0]);
   const crit = args[1];
   const targetVals = flattenArgValues(args[2] || args[0]);
   let best = null;
   const isMin = name === 'MINIF';
   for (let i = 0; i < vals.length; i++) {
    if (!matchesCriterion(vals[i], crit)) continue;
    const sv = targetVals[i];
    let num = null;
    if (typeof sv === 'number' && Number.isFinite(sv)) num = sv;
    else {
     const p = parseNumericInput(sv);
     if (p) num = p.numeric;
    }
    if (num !== null) {
     best = best === null ? num : isMin ? Math.min(best, num) : Math.max(best, num);
    }
   }
   return best ?? 0;
  }
  case 'COUNTUNIQUE': {
   const seen = new Set();
   for (const a of args) {
    for (const v of flattenArgValues(a)) {
     if (v === null || v === undefined || v === '') continue;
     seen.add(String(v).trim());
    }
   }
   return seen.size;
  }
  case 'ROUND': {
   const val = toNumber(args[0]);
   const digits = args[1] !== undefined ? Math.trunc(toNumber(args[1])) : 0;
   const factor = 10 ** digits;
   return Math.round(val * factor) / factor;
  }
  case 'ABS':
   return Math.abs(toNumber(args[0]));
  case 'FLOOR': {
   const val = toNumber(args[0]);
   const sig = args[1] !== undefined ? toNumber(args[1]) : 1;
   if (sig === 0) throw new ArkFormulaError('#DIV/0!');
   return Math.floor(val / sig) * sig;
  }
  case 'CEIL': {
   const val = toNumber(args[0]);
   const sig = args[1] !== undefined ? toNumber(args[1]) : 1;
   if (sig === 0) throw new ArkFormulaError('#DIV/0!');
   return Math.ceil(val / sig) * sig;
  }
  case 'INT':
   return Math.floor(toNumber(args[0]));
  case 'SQRT': {
   const val = toNumber(args[0]);
   if (val < 0) throw new ArkFormulaError('#VALUE!');
   return Math.sqrt(val);
  }
  case 'POW':
   return Math.pow(toNumber(args[0]), toNumber(args[1]));
  case 'MOD': {
   const a = toNumber(args[0]);
   const b = toNumber(args[1]);
   if (b === 0) throw new ArkFormulaError('#DIV/0!');
   return a % b;
  }
  case 'CONCAT':
   return args
    .flatMap(flattenArgValues)
    .map(v => (v === null || v === undefined ? '' : String(v)))
    .join('');
  case 'LEN':
   return String(args[0] ?? '').length;
  case 'UPPER':
   return String(args[0] ?? '').toUpperCase();
  case 'LOWER':
   return String(args[0] ?? '').toLowerCase();
  case 'TRIM':
   return String(args[0] ?? '').trim();
  case 'LEFT': {
   const s = String(args[0] ?? '');
   const n = args[1] !== undefined ? Math.max(0, Math.trunc(toNumber(args[1]))) : 1;
   return s.slice(0, n);
  }
  case 'RIGHT': {
   const s = String(args[0] ?? '');
   const n = args[1] !== undefined ? Math.max(0, Math.trunc(toNumber(args[1]))) : 1;
   return n === 0 ? '' : s.slice(-n);
  }
  case 'INDEX': {
   const area = args[0];
   if (!area?.__range) throw new ArkFormulaError('#VALUE!');
   const rowNum = Math.trunc(toNumber(args[1]));
   const colNum = args[2] !== undefined ? Math.trunc(toNumber(args[2])) : 1;
   if (rowNum < 1 || colNum < 1 || rowNum > area.rows || colNum > area.cols) throw new ArkFormulaError('#REF!');
   return area.matrix[rowNum - 1]?.[colNum - 1] ?? '';
  }
  case 'MATCH': {
   if (args.length < 2 || !args[1]?.__range) throw new ArkFormulaError('#N/A');
   const needle = args[0];
   const vals = args[1].values;
   const matchType = args[2] !== undefined ? Math.trunc(toNumber(args[2])) : 1;
   if (matchType === 0) {
    const idx = vals.findIndex(v => compareValues(v, needle) === 0);
    if (idx < 0) throw new ArkFormulaError('#N/A');
    return idx + 1;
   }
   if (matchType > 0) {
    let best = -1;
    for (let i = 0; i < vals.length; i++) {
     if (compareValues(vals[i], needle) <= 0) best = i;
    }
    if (best < 0) throw new ArkFormulaError('#N/A');
    return best + 1;
   }
   let best = -1;
   for (let i = 0; i < vals.length; i++) {
    if (compareValues(vals[i], needle) >= 0) best = i;
   }
   if (best < 0) throw new ArkFormulaError('#N/A');
   return best + 1;
  }
  case 'VLOOKUP': {
   if (args.length < 3 || !args[1]?.__range) throw new ArkFormulaError('#VALUE!');
   const needle = args[0];
   const tbl = args[1];
   const colIdx = Math.trunc(toNumber(args[2]));
   const exact = args[3] !== undefined ? !toBool(args[3]) : false;
   if (colIdx < 1 || colIdx > tbl.cols) throw new ArkFormulaError('#REF!');
   for (let r = 0; r < tbl.rows; r++) {
    const first = tbl.matrix[r][0];
    if (compareValues(first, needle) === 0) return tbl.matrix[r][colIdx - 1];
   }
   if (!exact) {
    let best = -1;
    for (let r = 0; r < tbl.rows; r++) {
     if (compareValues(tbl.matrix[r][0], needle) <= 0) best = r;
    }
    if (best >= 0) return tbl.matrix[best][colIdx - 1];
   }
   throw new ArkFormulaError('#N/A');
  }
  case 'XLOOKUP': {
   if (args.length < 3 || !args[1]?.__range || !args[2]?.__range) throw new ArkFormulaError('#VALUE!');
   const needle = args[0];
   const searchVals = args[1].values;
   const returnVals = args[2].values;
   const notFound = args[3];
   const idx = searchVals.findIndex(v => compareValues(v, needle) === 0);
   if (idx >= 0) return returnVals[idx] ?? '';
   if (args.length >= 4) return notFound;
   throw new ArkFormulaError('#N/A');
  }
  default:
   return callExtraFunction(name, args, evalArgNodes, ctx);
 }
}
