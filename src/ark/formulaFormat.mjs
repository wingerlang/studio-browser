// Talparsning och svensk cellvärdesformatering för Concept | Ark.

import {isArkError} from './formulaRanges.mjs';
import {parseProbNumber} from './probSpec.mjs';

const PHYSICAL_UNIT_ALIASES = Object.freeze({
 'kr/h': 'kr/h',
 'sek/h': 'kr/h',
 'kr/tim': 'kr/h',
 'kr/kwh': 'kr/kWh',
 'kr/st': 'kr/st',
 'kr/man': 'kr/mån',
 'kr/mån': 'kr/mån',
 'km/h': 'km/h',
 'kwh/m2': 'kWh/m²',
 'kwh/m²': 'kWh/m²',
 kwh: 'kWh',
 mwh: 'MWh',
 wh: 'Wh',
 kw: 'kW',
 w: 'W',
 km: 'km',
 cm: 'cm',
 m: 'm',
 m2: 'm²',
 'm²': 'm²',
 kvm: 'm²',
 kg: 'kg',
 g: 'g',
 ton: 'ton',
 timmar: 'h',
 tim: 'h',
 h: 'h',
 min: 'min',
 sekunder: 's',
 sekund: 's',
 s: 's',
 dagar: 'd',
 dag: 'd',
 d: 'd',
 manader: 'mån',
 månader: 'mån',
 manad: 'mån',
 månad: 'mån',
 man: 'mån',
 mån: 'mån',
 ar: 'år',
 år: 'år',
 styck: 'st',
 st: 'st',
 fte: 'FTE',
 heltid: 'FTE'
});

/** Tolka svenskt/internationellt talformat ('1 250,50', '42.5', '15%', '1200 kr', '150 km', '8 h'). */
export function parseNumericInput(raw) {
 if (typeof raw === 'number') {
  return Number.isFinite(raw) ? {numeric: raw, kind: 'number'} : null;
 }
 if (typeof raw === 'boolean') {
  return {numeric: raw ? 1 : 0, kind: 'boolean'};
 }
 const s = String(raw ?? '').trim();
 if (!s) return null;

 if (/^(true|sant)$/i.test(s)) return {numeric: 1, kind: 'boolean'};
 if (/^(false|falskt)$/i.test(s)) return {numeric: 0, kind: 'boolean'};

 let kind = 'number';
 let unit = null;
 let work = s;
 if (work.endsWith('%')) {
  kind = 'percent';
  unit = '%';
  work = work.slice(0, -1).trim();
 } else if (/^(sek|kr|eur|usd|\$|€|£)\s*/i.test(work) || /\s*(sek|kr|eur|usd|\$|€|£)$/i.test(work)) {
  kind = 'currency';
  const curM = work.match(/^(sek|kr|eur|usd|\$|€|£)\b/i) || work.match(/(sek|kr|eur|usd|\$|€|£)$/i);
  const rawCur = curM ? curM[1].toLowerCase() : 'kr';
  unit = rawCur === 'eur' || rawCur === '€' ? '€' : rawCur === 'usd' || rawCur === '$' ? '$' : rawCur === '£' ? '£' : 'kr';
  work = work
   .replace(/^(sek|kr|eur|usd|\$|€|£)\s*/i, '')
   .replace(/\s*(sek|kr|eur|usd|\$|€|£)$/i, '')
   .trim();
 } else {
  const unitM = work.match(/^(.+?)\s+([A-Za-zÅÄÖåäö²/]+)$/);
  if (unitM) {
   const mapped = PHYSICAL_UNIT_ALIASES[unitM[2].toLowerCase()];
   if (mapped) {
    kind = 'unit';
    unit = mapped;
    work = unitM[1].trim();
   }
  }
 }

 work = work.replace(/[\s\u00a0]/g, '').replace(/\u2212/g, '-');
 if (!work || !/^[+-]?[\d.,]+$/.test(work)) return null;

 // Hantera både 1.250,50 (svensk/EU) och 1,250.50 (US) och 1250,5
 const lastComma = work.lastIndexOf(',');
 const lastDot = work.lastIndexOf('.');
 if (lastComma >= 0 && lastDot >= 0) {
  if (lastComma > lastDot) {
   work = work.replace(/\./g, '').replace(',', '.');
  } else {
   work = work.replace(/,/g, '');
  }
 } else if (lastComma >= 0) {
  const commas = (work.match(/,/g) || []).length;
  const after = work.slice(lastComma + 1);
  if (commas > 1 && after.length === 3) {
   work = work.replace(/,/g, '');
  } else {
   work = work.replace(',', '.');
  }
 } else if (lastDot >= 0) {
  const dots = (work.match(/\./g) || []).length;
  const after = work.slice(lastDot + 1);
  if (dots > 1 && after.length === 3) {
   work = work.replace(/\./g, '');
  }
 }

 if (!/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(work)) return null;
 const num = Number(work);
 if (!Number.isFinite(num)) return null;
 return {numeric: kind === 'percent' ? num / 100 : num, kind, ...(unit ? {unit} : {})};
}

function formatSvNumber(num, maxDecimals = 2, minDecimals = 0) {
 if (!Number.isFinite(num)) return '';
 const fixed = Object.is(num, -0) ? 0 : num;
 const formatted = new Intl.NumberFormat('sv-SE', {
  minimumFractionDigits: minDecimals,
  maximumFractionDigits: maxDecimals
 }).format(fixed);
 return formatted.replace(/\u00a0/g, ' ').replace(/\u2212/g, '-');
}

/** Formatera beräknat cellvärde enligt kolumntyp och metadata. */
export function formatCellValue(value, colType = 'text', colMeta = {}) {
 if (value === null || value === undefined || value === '') return '';
 if (isArkError(value)) return value;

 if (colType === 'checkbox') {
  if (typeof value === 'boolean') return value ? 'Sant' : 'Falskt';
  const s = String(value).trim().toLowerCase();
  if (s === 'true' || s === '1' || s === 'sant' || s === 'ja') return 'Sant';
  return 'Falskt';
 }

 if (colType === 'progress') {
  const parsed = typeof value === 'number' ? value : parseNumericInput(value)?.numeric;
  if (parsed === undefined || !Number.isFinite(parsed)) return String(value);
  const clamped = Math.max(0, Math.min(100, Math.round(parsed)));
  return `${clamped} %`;
 }

 if (colType === 'percent') {
  const parsed = typeof value === 'number' ? value : parseNumericInput(value)?.numeric;
  if (parsed === undefined || !Number.isFinite(parsed)) return String(value);
  const decimals = Number.isInteger(colMeta?.decimals) ? Math.max(0, Math.min(6, colMeta.decimals)) : 1;
  return `${formatSvNumber(parsed * 100, decimals, 0)} %`;
 }

 if (colType === 'currency') {
  const parsed = typeof value === 'number' ? value : parseNumericInput(value)?.numeric;
  if (parsed === undefined || !Number.isFinite(parsed)) return String(value);
  const decimals = Number.isInteger(colMeta?.decimals) ? Math.max(0, Math.min(4, colMeta.decimals)) : 0;
  const cur = String(colMeta?.currency || 'SEK').toUpperCase();
  const formatted = formatSvNumber(parsed, decimals, decimals);
  if (cur === 'EUR') return `${formatted} €`;
  if (cur === 'USD') return `$${formatted}`;
  if (cur === 'GBP') return `£${formatted}`;
  return `${formatted} kr`;
 }

 if (colType === 'unit') {
  const parsed = typeof value === 'number' ? value : parseNumericInput(value)?.numeric;
  if (parsed === undefined || !Number.isFinite(parsed)) return String(value);
  const decimals = Number.isInteger(colMeta?.decimals) ? Math.max(0, Math.min(6, colMeta.decimals)) : 2;
  const minDec = Number.isInteger(colMeta?.decimals) ? decimals : 0;
  const formatted = formatSvNumber(parsed, decimals, minDec);
  return colMeta?.unit ? `${formatted} ${colMeta.unit}` : formatted;
 }

 if (colType === 'number' || colType === 'probabilistic') {
  const parsed = typeof value === 'number' ? value : parseNumericInput(value)?.numeric;
  if (parsed === undefined || !Number.isFinite(parsed)) return String(value);
  if (colType === 'probabilistic' && colMeta?.currency) {
   const cur = String(colMeta.currency).toUpperCase();
   const formatted = formatSvNumber(parsed, 0, 0);
   return cur === 'EUR' ? `${formatted} €` : cur === 'USD' ? `$${formatted}` : `${formatted} kr`;
  }
  const decimals = Number.isInteger(colMeta?.decimals) ? Math.max(0, Math.min(6, colMeta.decimals)) : 2;
  const minDec = Number.isInteger(colMeta?.decimals) ? decimals : 0;
  return formatSvNumber(parsed, decimals, minDec);
 }

 if (typeof value === 'number') {
  return formatSvNumber(value, 2, 0);
 }
 if (typeof value === 'boolean') {
  return value ? 'SANT' : 'FALSKT';
 }
 return String(value);
}

function detectCurrencyCode(text) {
 const s = String(text || '');
 if (/(?:€|\beur\b)/i.test(s)) return 'EUR';
 if (/(?:\$|\busd\b)/i.test(s)) return 'USD';
 if (/(?:£|\bgbp\b)/i.test(s)) return 'GBP';
 return 'SEK';
}

/** @returns {{ label?: string, raw: string, value: number | string, numeric: number | null, unit: string, currency?: string } | null} */
function parseMultiverseBranch(rawBranch) {
 const raw = String(rawBranch ?? '').trim();
 if (!raw) return null;
 let label;
 let valueStr = raw;
 const lblM = raw.match(/^([A-Za-zÅÄÖåäö][A-Za-zÅÄÖåäö\s_-]{0,22}):\s*(.+)$/);
 if (lblM && (parseProbNumber(lblM[2]) || parseNumericInput(lblM[2]))) {
  label = lblM[1].trim();
  valueStr = lblM[2].trim();
 }
 const prob = parseProbNumber(valueStr);
 if (prob) {
  return {
   ...(label ? {label} : {}),
   raw,
   value: prob.value,
   numeric: prob.value,
   unit: prob.unit,
   ...(prob.unit === 'currency' ? {currency: detectCurrencyCode(valueStr)} : {})
  };
 }
 const num = parseNumericInput(valueStr);
 if (num && num.kind !== 'boolean') {
  return {
   ...(label ? {label} : {}),
   raw,
   value: num.numeric,
   numeric: num.numeric,
   unit: num.kind === 'unit' ? num.unit : num.kind,
   ...(num.kind === 'currency' ? {currency: detectCurrencyCode(valueStr)} : {})
  };
 }
 return {
  ...(label ? {label} : {}),
  raw,
  value: raw,
  numeric: null,
  unit: 'text'
 };
}

/**
 * Tolkar Inline Multiversum (`100k | 160k`, `12,5 % | 18,5 %`, `120 kr | 180 kr`, `Bas | Hög`).
 * Returnerar `null` för formler (`=...`), smarta objekt (`[[...]]`/`{{...}}`) och vanliga celler.
 * @param {unknown} raw
 * @returns {import('../types/ark.d.mts').MultiverseSpec & { currency?: string } | null}
 */
export function parseMultiverseSpec(raw) {
 if (typeof raw !== 'string') return null;
 const s = raw.trim();
 if (!s || s.startsWith('=') || !s.includes('|')) return null;
 if (s.includes('[[') || s.includes('{{') || /https?:\/\//i.test(s)) return null;
 const parts = s.split('|').map(p => p.trim());
 if (parts.length !== 2 || !parts[0] || !parts[1]) return null;
 if (/^[:-\s]+$/.test(parts[0]) && /^[:-\s]+$/.test(parts[1])) return null;
 const a = parseMultiverseBranch(parts[0]);
 const b = parseMultiverseBranch(parts[1]);
 if (!a || !b) return null;
 const bothNumeric = a.numeric !== null && b.numeric !== null;
 const unit = bothNumeric ? (a.unit !== 'number' ? a.unit : b.unit) : a.numeric === null && b.numeric === null ? 'text' : 'mixed';
 const currency = a.currency || b.currency;
 return {
  kind: 'multiverse',
  raw: s,
  unit,
  ...(currency ? {currency} : {}),
  activeBranch: 'a',
  a: {
   ...(a.label ? {label: a.label} : {}),
   raw: a.raw,
   value: a.value,
   numeric: a.numeric
  },
  b: {
   ...(b.label ? {label: b.label} : {}),
   raw: b.raw,
   value: b.value,
   numeric: b.numeric
  }
 };
}
