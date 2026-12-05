// Talparsning och svensk cellvärdesformatering för Concept | Ark.

import {isArkError} from './formulaRanges.mjs';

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
