// Parser och sampler för probabilistiska celluttryck ("Osäkerhet som datatyp").
// Ren ESM utan DOM- eller cirkulära beroenden så både formula.mjs, probabilistic.mjs och anonymize.mjs kan importera den.

const safeStr = v => (v === null || v === undefined ? '' : String(v));

/** @typedef {'number' | 'percent' | 'currency'} ProbUnit */

/**
 * Tolka ett enskilt tal med stöd för svenska decimaler, tusentalmellanslag, procent, valuta och k/m/b/tkr/mkr.
 * @param {unknown} raw
 * @returns {{ value: number, unit: ProbUnit } | null}
 */
export function parseProbNumber(raw) {
 if (typeof raw === 'number') {
  return Number.isFinite(raw) ? {value: raw, unit: 'number'} : null;
 }
 let work = safeStr(raw).trim();
 if (!work) return null;

 /** @type {ProbUnit} */
 let unit = 'number';
 let factor = 1;

 // Ta bort valutaord/symboler först
 const curRx = /^(?:sek|kr|eur|usd|\$|€|£)\s*|\s*(?:sek|kr|eur|usd|\$|€|£)$/gi;
 if (curRx.test(work)) {
  unit = 'currency';
  work = work.replace(curRx, '').trim();
 }

 if (work.endsWith('%')) {
  unit = 'percent';
  factor = 0.01;
  work = work.slice(0, -1).trim();
 } else {
  const sufMatch = work.match(/\s*(mnkr|mdkr|tkr|mkr|k|m|b)$/i);
  if (sufMatch) {
   const suf = sufMatch[1].toLowerCase();
   work = work.slice(0, work.length - sufMatch[0].length).trim();
   if (suf === 'k') factor = 1_000;
   else if (suf === 'tkr') {
    factor = 1_000;
    unit = 'currency';
   } else if (suf === 'm') factor = 1_000_000;
   else if (suf === 'mkr' || suf === 'mnkr') {
    factor = 1_000_000;
    unit = 'currency';
   } else if (suf === 'b') factor = 1_000_000_000;
   else if (suf === 'mdkr') {
    factor = 1_000_000_000;
    unit = 'currency';
   }
  }
 }

 work = work.replace(/[\s\u00a0]/g, '').replace(/\u2212/g, '-');
 if (!work || !/^[+-]?[\d.,]+$/.test(work)) return null;

 const lastComma = work.lastIndexOf(',');
 const lastDot = work.lastIndexOf('.');
 if (lastComma >= 0 && lastDot >= 0) {
  if (lastComma > lastDot) work = work.replace(/\./g, '').replace(',', '.');
  else work = work.replace(/,/g, '');
 } else if (lastComma >= 0) {
  const commas = (work.match(/,/g) || []).length;
  const after = work.slice(lastComma + 1);
  work = commas > 1 && after.length === 3 ? work.replace(/,/g, '') : work.replace(',', '.');
 } else if (lastDot >= 0) {
  const dots = (work.match(/\./g) || []).length;
  const after = work.slice(lastDot + 1);
  if (dots > 1 && after.length === 3) work = work.replace(/\./g, '');
 }

 if (!/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(work)) return null;
 const num = Number(work);
 if (!Number.isFinite(num)) return null;
 return {value: num * factor, unit};
}

/**
 * Formatera ett kompakt talvärde för små fördelningsbrickor i celler (t.ex. 125k, 1,4M, 42 %).
 * @param {number} num
 * @param {ProbUnit} [unit]
 * @returns {string}
 */
export function formatCompactProbNumber(num, unit = 'number') {
 if (!Number.isFinite(num)) return '';
 const fixed = Object.is(num, -0) ? 0 : num;
 if (unit === 'percent') {
  const pct = Math.round(fixed * 1000) / 10;
  return `${String(pct).replace('.', ',')} %`;
 }
 const abs = Math.abs(fixed);
 const suf = unit === 'currency' ? ' kr' : '';
 if (abs >= 1_000_000_000) {
  return `${String(Math.round((fixed / 1_000_000_000) * 10) / 10).replace('.', ',')}B${suf}`;
 }
 if (abs >= 1_000_000) {
  return `${String(Math.round((fixed / 1_000_000) * 10) / 10).replace('.', ',')}M${suf}`;
 }
 if (abs >= 10_000) {
  return `${String(Math.round((fixed / 1_000) * 10) / 10).replace('.', ',')}k${suf}`;
 }
 const rounded = abs >= 100 ? Math.round(fixed) : Math.round(fixed * 10) / 10;
 return `${String(rounded).replace('.', ',')}${suf}`;
}

function splitDistArgs(inner) {
 if (inner.includes(';')) {
  return inner
   .split(';')
   .map(s => s.trim())
   .filter(s => s !== '');
 }
 const parts = inner
  .split(/,\s+/)
  .map(s => s.trim())
  .filter(s => s !== '');
 if (parts.length >= 2) return parts;
 return inner
  .split(',')
  .map(s => s.trim())
  .filter(s => s !== '');
}

function parseProbFraction(raw) {
 const trimmed = safeStr(raw).trim();
 if (!trimmed) return null;
 const p = parseProbNumber(trimmed);
 if (!p) return null;
 if (trimmed.endsWith('%')) return Math.max(0, Math.min(1, p.value));
 if (p.value > 1 && p.value <= 100) return Math.max(0, Math.min(1, p.value / 100));
 return Math.max(0, Math.min(1, p.value));
}

function parseOutcomeOperand(raw, allowNested) {
 const s = safeStr(raw).trim();
 if (!s) return null;
 const num = parseProbNumber(s);
 if (num) return {kind: 'scalar', value: num.value, unit: num.unit};
 if (allowNested) {
  const sub = parseProbabilisticSpecInner(s, false);
  if (sub) return {kind: 'spec', spec: sub, unit: sub.unit};
 }
 return null;
}

function parseProbabilisticSpecInner(raw, allowNested) {
 if (typeof raw !== 'string' && typeof raw !== 'number') return null;
 let s = safeStr(raw).trim();
 if (!s || s.startsWith('=')) return null;
 if ((s.startsWith('?') || s.startsWith('~')) && s.length > 1) {
  s = s.slice(1).trim();
 }
 if (!s || s.startsWith('=')) return null;
 // Undvik att matcha ISO-datum som 2026-12-05
 if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;

 // 1. Funktionssyntax: Normal(...), N(...), Uniform(...), Intervall(...), Triangel(...), Triangular(...), PERT(...), LogNormal(...), Chans(...), Chance(...), Bernoulli(...)
 const fnMatch = s.match(/^([A-Za-zÅÄÖåäö]+)\s*\((.+)\)$/);
 if (fnMatch) {
  const name = fnMatch[1].toLowerCase();
  const args = splitDistArgs(fnMatch[2]);

  if ((name === 'normal' || name === 'norm' || name === 'n') && args.length >= 2) {
   const meanP = parseProbNumber(args[0]);
   const sdP = parseProbNumber(args[1]);
   if (meanP && sdP && sdP.value >= 0) {
    return {
     kind: 'normal',
     mean: meanP.value,
     stdDev: sdP.value,
     unit: meanP.unit,
     expectedValue: meanP.value,
     raw: s
    };
   }
  }

  if ((name === 'lognormal' || name === 'lognorm') && args.length >= 2) {
   const meanP = parseProbNumber(args[0]);
   const sdP = parseProbNumber(args[1]);
   if (meanP && sdP && meanP.value > 0 && sdP.value >= 0) {
    const varianceRatio = (sdP.value / meanP.value) ** 2;
    const sigma = Math.sqrt(Math.log(1 + varianceRatio));
    const mu = Math.log(meanP.value) - (sigma * sigma) / 2;
    return {
     kind: 'lognormal',
     mean: meanP.value,
     stdDev: sdP.value,
     mu,
     sigma,
     unit: meanP.unit,
     expectedValue: meanP.value,
     raw: s
    };
   }
  }

  if ((name === 'uniform' || name === 'likformig' || name === 'intervall' || name === 'range') && args.length >= 2) {
   const aP = parseProbNumber(args[0]);
   const bP = parseProbNumber(args[1]);
   if (aP && bP) {
    const min = Math.min(aP.value, bP.value);
    const max = Math.max(aP.value, bP.value);
    return {
     kind: 'uniform',
     min,
     max,
     unit: aP.unit !== 'number' ? aP.unit : bP.unit,
     expectedValue: (min + max) / 2,
     raw: s
    };
   }
  }

  if ((name === 'triangel' || name === 'triangular' || name === 'tri' || name === 'pert') && args.length >= 3) {
   const aP = parseProbNumber(args[0]);
   const bP = parseProbNumber(args[1]);
   const cP = parseProbNumber(args[2]);
   if (aP && bP && cP) {
    const sorted = [aP.value, bP.value, cP.value].sort((x, y) => x - y);
    const min = sorted[0];
    const mode = Math.max(min, Math.min(sorted[2], bP.value));
    const max = sorted[2];
    const kind = name === 'pert' ? 'pert' : 'triangular';
    const expectedValue = kind === 'pert' ? (min + 4 * mode + max) / 6 : (min + mode + max) / 3;
    return {
     kind,
     min,
     mode,
     max,
     unit: aP.unit !== 'number' ? aP.unit : bP.unit !== 'number' ? bP.unit : cP.unit,
     expectedValue,
     raw: s
    };
   }
  }

  if ((name === 'chans' || name === 'chance' || name === 'bernoulli') && args.length >= 1) {
   const p = parseProbFraction(args[0]);
   if (p !== null) {
    const hitOut = args[1] !== undefined ? parseOutcomeOperand(args[1], allowNested) : {kind: 'scalar', value: 1, unit: 'number'};
    const missOut = args[2] !== undefined ? parseOutcomeOperand(args[2], allowNested) : {kind: 'scalar', value: 0, unit: 'number'};
    if (hitOut && missOut) {
     const hitE = hitOut.kind === 'spec' ? hitOut.spec.expectedValue : hitOut.value;
     const missE = missOut.kind === 'spec' ? missOut.spec.expectedValue : missOut.value;
     const unit = hitOut.unit !== 'number' ? hitOut.unit : missOut.unit;
     return {
      kind: 'chance',
      p,
      hitVal: hitOut.kind === 'scalar' ? hitOut.value : null,
      hitSpec: hitOut.kind === 'spec' ? hitOut.spec : null,
      missVal: missOut.kind === 'scalar' ? missOut.value : null,
      missSpec: missOut.kind === 'spec' ? missOut.spec : null,
      unit,
      expectedValue: p * hitE + (1 - p) * missE,
      raw: s
     };
    }
   }
  }
  return null;
 }

 // 2. Snabb "chans"-syntax: "60% chans på 100k..150k annars 20k", "60% chans 100k", "60% chans"
 const chanceNatural = s.match(/^(.+?)\s+(?:chans|chance)(?:\s+(?:på|att|av|for|för|to))?(?:\s+(.+?))?(?:\s+(?:annars|else|otherwise)\s+(.+))?$/i);
 if (chanceNatural) {
  const p = parseProbFraction(chanceNatural[1]);
  if (p !== null) {
   const hitRaw = chanceNatural[2]?.trim();
   const missRaw = chanceNatural[3]?.trim();
   const hitOut = hitRaw ? parseOutcomeOperand(hitRaw, allowNested) : {kind: 'scalar', value: 1, unit: 'number'};
   const missOut = missRaw ? parseOutcomeOperand(missRaw, allowNested) : {kind: 'scalar', value: 0, unit: 'number'};
   if (hitOut && missOut) {
    const hitE = hitOut.kind === 'spec' ? hitOut.spec.expectedValue : hitOut.value;
    const missE = missOut.kind === 'spec' ? missOut.spec.expectedValue : missOut.value;
    const unit = hitOut.unit !== 'number' ? hitOut.unit : missOut.unit;
    return {
     kind: 'chance',
     p,
     hitVal: hitOut.kind === 'scalar' ? hitOut.value : null,
     hitSpec: hitOut.kind === 'spec' ? hitOut.spec : null,
     missVal: missOut.kind === 'scalar' ? missOut.value : null,
     missSpec: missOut.kind === 'spec' ? missOut.spec : null,
     unit,
     expectedValue: p * hitE + (1 - p) * missE,
     raw: s
    };
   }
  }
 }

 // 3. Plus-minus syntax: "120k ± 15k" eller "120k +- 15k"
 const pmMatch = s.match(/^(.+?)\s*(?:±|\+-|\+\/-)\s*(.+)$/);
 if (pmMatch) {
  const meanP = parseProbNumber(pmMatch[1]);
  const sdP = parseProbNumber(pmMatch[2]);
  if (meanP && sdP && sdP.value >= 0) {
   return {
    kind: 'normal',
    mean: meanP.value,
    stdDev: sdP.value,
    unit: meanP.unit,
    expectedValue: meanP.value,
    raw: s
   };
  }
 }

 // 4. Intervall med ".." eller "..." (2 delar = likformig "från och till", 3 delar = triangel)
 if (s.includes('..')) {
  const parts = s.split(/\.{2,3}/).map(x => x.trim());
  if (parts.length === 2 && parts[0] && parts[1]) {
   const aP = parseProbNumber(parts[0]);
   const bP = parseProbNumber(parts[1]);
   if (aP && bP) {
    const min = Math.min(aP.value, bP.value);
    const max = Math.max(aP.value, bP.value);
    return {
     kind: 'uniform',
     min,
     max,
     unit: aP.unit !== 'number' ? aP.unit : bP.unit,
     expectedValue: (min + max) / 2,
     raw: s
    };
   }
  }
  if (parts.length === 3 && parts[0] && parts[1] && parts[2]) {
   const aP = parseProbNumber(parts[0]);
   const bP = parseProbNumber(parts[1]);
   const cP = parseProbNumber(parts[2]);
   if (aP && bP && cP) {
    const sorted = [aP.value, bP.value, cP.value].sort((x, y) => x - y);
    const min = sorted[0];
    const max = sorted[2];
    const mode = Math.max(min, Math.min(max, bP.value));
    return {
     kind: 'triangular',
     min,
     mode,
     max,
     unit: aP.unit !== 'number' ? aP.unit : bP.unit !== 'number' ? bP.unit : cP.unit,
     expectedValue: (min + mode + max) / 3,
     raw: s
    };
   }
  }
 }

 // 5. Naturligt svenskt "från X till Y", "X till Y" eller tankstreck "50–100"
 const tillMatch = s.match(/^(?:från\s+)?(.+?)\s+till\s+(.+)$/i) || s.match(/^([^–]+?)\s*–\s*([^–]+?)$/);
 if (tillMatch) {
  const aP = parseProbNumber(tillMatch[1]);
  const bP = parseProbNumber(tillMatch[2]);
  if (aP && bP) {
   const min = Math.min(aP.value, bP.value);
   const max = Math.max(aP.value, bP.value);
   return {
    kind: 'uniform',
    min,
    max,
    unit: aP.unit !== 'number' ? aP.unit : bP.unit,
    expectedValue: (min + max) / 2,
    raw: s
   };
  }
 }

 return null;
}

/**
 * Tolka ett probabilistiskt cellvärde (t.ex. "100k..150k", "Normal(120k, 15k)", "60% chans 100k", "80k..120k..180k").
 * @param {unknown} raw
 * @returns {any | null}
 */
export function parseProbabilisticSpec(raw) {
 return parseProbabilisticSpecInner(raw, true);
}

function sampleStandardNormal(rng) {
 const u1 = Math.max(1e-12, rng.next());
 const u2 = rng.next();
 return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

function sampleGammaGe1(alpha, rng) {
 if (alpha < 1) {
  const u = Math.max(1e-12, rng.next());
  return sampleGammaGe1(alpha + 1, rng) * Math.pow(u, 1 / alpha);
 }
 const d = alpha - 1 / 3;
 const c = 1 / Math.sqrt(9 * d);
 for (let i = 0; i < 64; i++) {
  const z = sampleStandardNormal(rng);
  const vRaw = 1 + c * z;
  if (vRaw <= 0) continue;
  const v = vRaw * vRaw * vRaw;
  const u = rng.next();
  if (u < 1 - 0.0331 * (z * z) * (z * z)) return d * v;
  if (Math.log(Math.max(1e-12, u)) < 0.5 * z * z + d * (1 - v + Math.log(v))) return d * v;
 }
 return d;
}

/** Dra ett deterministiskt stickprov från en parsad probabilistisk specifikation.
 * @param {any} spec
 * @param {{ next: () => number }} rng
 * @returns {number} */
export function sampleProbabilisticSpec(spec, rng) {
 if (!spec || typeof spec !== 'object') return 0;
 const u = rng.next();
 switch (spec.kind) {
  case 'uniform': {
   const span = spec.max - spec.min;
   return span <= 0 ? spec.min : spec.min + u * span;
  }
  case 'triangular': {
   const {min, mode, max} = spec;
   const span = max - min;
   if (span <= 0) return min;
   const fc = (mode - min) / span;
   return u < fc ? min + Math.sqrt(u * span * (mode - min)) : max - Math.sqrt((1 - u) * span * (max - mode));
  }
  case 'pert': {
   const {min, mode, max} = spec;
   const span = max - min;
   if (span <= 0) return min;
   const alpha = 1 + (4 * (mode - min)) / span;
   const beta = 1 + (4 * (max - mode)) / span;
   const g1 = sampleGammaGe1(alpha, rng);
   const g2 = sampleGammaGe1(beta, rng);
   const sum = g1 + g2;
   return sum > 0 ? min + (g1 / sum) * span : (min + 4 * mode + max) / 6;
  }
  case 'normal': {
   if (spec.stdDev <= 0) return spec.mean;
   return spec.mean + spec.stdDev * sampleStandardNormal(rng);
  }
  case 'lognormal': {
   if (spec.sigma <= 0) return spec.mean;
   return Math.exp(spec.mu + spec.sigma * sampleStandardNormal(rng));
  }
  case 'chance': {
   const hit = u < spec.p;
   if (hit) return spec.hitSpec ? sampleProbabilisticSpec(spec.hitSpec, rng) : Number(spec.hitVal) || 0;
   return spec.missSpec ? sampleProbabilisticSpec(spec.missSpec, rng) : Number(spec.missVal) || 0;
  }
  case 'empirical': {
   const vals = Array.isArray(spec.values) ? spec.values : [];
   return vals.length ? vals[Math.min(vals.length - 1, Math.floor(u * vals.length))] : Number(spec.expectedValue) || 0;
  }
  default:
   return Number(spec.expectedValue) || 0;
 }
}

/** Skapa en anonymiserad/jitterad version av ett probabilistiskt celluttryck (bevarar syntax/typ).
 * @param {string} raw
 * @param {{ float: (a: number, b: number, d?: number) => number }} prng
 * @returns {string} */
export function jitterProbabilisticSpec(raw, prng) {
 const spec = parseProbabilisticSpec(raw);
 if (!spec) return safeStr(raw);
 const jitter = v => {
  const f = 1 + (prng.float(-0.08, 0.08, 4) || 0.03);
  return Math.round(v * f * 100) / 100;
 };
 const fmt = (v, unit) => (unit === 'percent' ? `${Math.round(Math.max(0, Math.min(1, v)) * 1000) / 10}%` : formatCompactProbNumber(v, unit));
 if (spec.kind === 'uniform') return `${fmt(jitter(spec.min), spec.unit)}..${fmt(jitter(spec.max), spec.unit)}`;
 if (spec.kind === 'triangular') {
  return `${fmt(jitter(spec.min), spec.unit)}..${fmt(jitter(spec.mode), spec.unit)}..${fmt(jitter(spec.max), spec.unit)}`;
 }
 if (spec.kind === 'pert') {
  return `PERT(${fmt(jitter(spec.min), spec.unit)}; ${fmt(jitter(spec.mode), spec.unit)}; ${fmt(jitter(spec.max), spec.unit)})`;
 }
 if (spec.kind === 'normal') return `Normal(${fmt(jitter(spec.mean), spec.unit)}; ${fmt(Math.max(0, jitter(spec.stdDev)), spec.unit)})`;
 if (spec.kind === 'lognormal') return `LogNormal(${fmt(Math.max(1, jitter(spec.mean)), spec.unit)}; ${fmt(Math.max(0, jitter(spec.stdDev)), spec.unit)})`;
 if (spec.kind === 'chance') {
  const jp = Math.max(0.05, Math.min(0.95, spec.p + (prng.float(-0.08, 0.08, 3) || 0.03)));
  const hitTxt = spec.hitSpec ? jitterProbabilisticSpec(spec.hitSpec.raw, prng) : fmt(jitter(Number(spec.hitVal) || 0), spec.unit);
  const missTxt = spec.missSpec ? jitterProbabilisticSpec(spec.missSpec.raw, prng) : fmt(jitter(Number(spec.missVal) || 0), spec.unit);
  return `Chans(${Math.round(jp * 100)}%; ${hitTxt}; ${missTxt})`;
 }
 return safeStr(raw);
}

/** Kort läsbar sammanfattning på svenska av en probabilistisk cell.
 * @param {any} spec
 * @returns {string} */
export function describeProbSpec(spec) {
 if (!spec) return '';
 const u = spec.unit || 'number';
 if (spec.kind === 'uniform') return `Intervall ${formatCompactProbNumber(spec.min, u)}..${formatCompactProbNumber(spec.max, u)}`;
 if (spec.kind === 'triangular') {
  return `Triangel (${formatCompactProbNumber(spec.min, u)} / ${formatCompactProbNumber(spec.mode, u)} / ${formatCompactProbNumber(spec.max, u)})`;
 }
 if (spec.kind === 'pert')
  return `PERT (${formatCompactProbNumber(spec.min, u)} / ${formatCompactProbNumber(spec.mode, u)} / ${formatCompactProbNumber(spec.max, u)})`;
 if (spec.kind === 'normal') return `Normal(${formatCompactProbNumber(spec.mean, u)}; ±${formatCompactProbNumber(spec.stdDev, u)})`;
 if (spec.kind === 'lognormal') return `LogNormal(${formatCompactProbNumber(spec.mean, u)}; ±${formatCompactProbNumber(spec.stdDev, u)})`;
 if (spec.kind === 'chance') {
  const pct = Math.round(spec.p * 100);
  const hitStr = spec.hitSpec ? describeProbSpec(spec.hitSpec) : formatCompactProbNumber(Number(spec.hitVal) || 0, u);
  return `${pct}% chans → ${hitStr}`;
 }
 if (spec.kind === 'empirical') return `Gruppgissning (${Array.isArray(spec.values) ? spec.values.length : 0} st)`;
 return safeStr(spec.raw);
}

/** @type {ReadonlyArray<{id: string, name: string, sig: string, desc: string, insert: string, example: string, aliases: string[]}>} */
export const PROB_QUICK_TEMPLATES = Object.freeze([
 {
  id: 'intervall',
  name: 'Intervall (a..b)',
  sig: '100k..150k eller =INTERVALL(min; max)',
  desc: 'Likformigt intervall från och till (stöder .., ... och –)',
  insert: '100..150',
  example: '100...50',
  aliases: ['intervall', 'range', 'uniform', 'likformig', 'från', 'fran', 'till']
 },
 {
  id: 'normal',
  name: 'Normalfördelning',
  sig: 'Normal(medel; stdavvikelse) eller =NORMAL(...)',
  desc: 'Klockkurva kring medelvärde med osäkerhet (±)',
  insert: 'Normal(120k; 15k)',
  example: 'Normal(120k; 15k)',
  aliases: ['normal', 'norm', 'n', 'klocka', 'std']
 },
 {
  id: 'triangel',
  name: 'Triangel (min..typisk..max)',
  sig: '80k..120k..180k eller =TRIANGEL(min; typisk; max)',
  desc: 'Minst, mest troligt och högst',
  insert: '80k..120k..180k',
  example: '80k..120k..180k',
  aliases: ['triangel', 'triangular', 'tri', 'trepunkt']
 },
 {
  id: 'pert',
  name: 'PERT-estimat',
  sig: 'PERT(min; typisk; max) eller =PERT(...)',
  desc: 'Viktad projektkalkyl med fokus på typvärde',
  insert: 'PERT(80k; 120k; 180k)',
  example: 'PERT(80k; 120k; 180k)',
  aliases: ['pert', 'projekt', 'estimat']
 },
 {
  id: 'chans',
  name: 'Chans / Risk',
  sig: '60% chans på 100k annars 0 eller =CHANS(p; träff; miss)',
  desc: 'Binärt utfall med sannolikhet i %',
  insert: '60% chans på 100k annars 0',
  example: '60% chans på 100k annars 0',
  aliases: ['chans', 'chance', 'risk', 'bernoulli', 'sannolikhet']
 },
 {
  id: 'lognormal',
  name: 'LogNormal (skev positiv)',
  sig: 'LogNormal(medel; stdavvikelse) eller =LOGNORMAL(...)',
  desc: 'Alltid positiva värden med höger-svans',
  insert: 'LogNormal(100k; 30k)',
  example: 'LogNormal(100k; 30k)',
  aliases: ['lognormal', 'log', 'skev']
 }
]);

/** Matcha `?` eller `~` i cell-/formelfältet för snabbförslag av osäkerhetsuttryck.
 * @param {string} rawInput
 * @returns {Array<{id: string, name: string, sig: string, desc: string, insert: string}>} */
export function matchProbAutocomplete(rawInput) {
 const raw = safeStr(rawInput).trimStart();
 if (!raw.startsWith('?') && !raw.startsWith('~')) return [];
 const q = raw.slice(1).trim().toLowerCase();
 if (!q) return PROB_QUICK_TEMPLATES.map(({id, name, sig, desc, insert}) => ({id, name, sig, desc, insert}));
 if (/^[-+\d.]/.test(q)) {
  const parsed = parseProbabilisticSpec(raw);
  if (parsed) {
   return [
    {
     id: 'parsed-preview',
     name: describeProbSpec(parsed),
     sig: parsed.raw,
     desc: 'Giltigt probabilistiskt värde (Enter sparar)',
     insert: parsed.raw
    }
   ];
  }
  const cleanNum = q.replace(/\.+$/, '').trim();
  if (/^-?(?:\d+\.?\d*|\.\d+)[km%]?$/i.test(cleanNum)) {
   return [
    {
     id: 'complete-range',
     name: `Intervall från ${cleanNum}`,
     sig: `${cleanNum}..`,
     desc: 'Fyll i övre gräns efter .. (t.ex. 100...50)',
     insert: `${cleanNum}..`
    },
    {
     id: 'complete-chance',
     name: `${cleanNum} chans på …`,
     sig: `${cleanNum.endsWith('%') ? cleanNum : `${cleanNum}%`} chans på 100k annars 0`,
     desc: 'Skapa sannolikhetsutfall',
     insert: `${cleanNum.endsWith('%') ? cleanNum : `${cleanNum}%`} chans på 100k annars 0`
    }
   ];
  }
  return [];
 }
 return PROB_QUICK_TEMPLATES.filter(t => t.name.toLowerCase().includes(q) || t.aliases.some(a => a.includes(q) || q.startsWith(a))).map(
  ({id, name, sig, desc, insert}) => ({id, name, sig, desc, insert})
 );
}
