// Levande prosa-tokens (slider, chart/diagram, data/Ark-uttryck) för Concept-chips.

import {evaluateSyncMathOrBuiltin, getLiveClockCadence} from '../protocol/graph.mjs';

/** Beräknar min/max/steg för ett inline sifferreglage utifrån basvärde och ev. explicita gränser. */
export function deriveSliderBounds(baseValue = 0, spec = {}) {
 const base = Number.isFinite(Number(baseValue)) ? Number(baseValue) : 0;
 const hasMin = spec?.min !== undefined && spec?.min !== null && Number.isFinite(Number(spec.min));
 const hasMax = spec?.max !== undefined && spec?.max !== null && Number.isFinite(Number(spec.max));
 const hasStep = spec?.step !== undefined && spec?.step !== null && Number.isFinite(Number(spec.step)) && Number(spec.step) > 0;
 let min = hasMin ? Number(spec.min) : base < 0 ? Math.floor(base * 2) : 0;
 let max = hasMax
  ? Number(spec.max)
  : Math.abs(base) <= 2
    ? Math.max(2, Math.round(Math.abs(base) * 20) / 10 || 1)
    : Math.max(10, Math.ceil(Math.abs(base) * 2));
 if (max <= min) max = min + 100;
 const span = max - min;
 const autoStep = span <= 5 ? 0.1 : span >= 1000 ? Math.max(1, Math.round(span / 100)) : span >= 100 ? Math.max(1, Math.round(span / 50)) : 1;
 const step = hasStep ? Number(spec.step) : autoStep;
 return {min, max, step};
}

/** Tolkar `{{slider:Ark@Doc!B4|0..500|step=10|unit=kr}}` eller `{{edit:Ark@...}}`. */
export function parseLivingSliderToken(raw) {
 const s = String(raw || '').trim();
 const m = s.match(/^\{\{\s*(slider|edit)\s*:\s*([\s\S]+?)\s*\}\}$/i);
 if (!m) return null;
 const parts = m[2]
  .split('|')
  .map(p => p.trim())
  .filter(Boolean);
 const target = parts[0] || '';
 if (!target) return null;
 /** @type {number | undefined} */
 let min;
 /** @type {number | undefined} */
 let max;
 /** @type {number | undefined} */
 let step;
 let unit = '';
 let label = '';
 for (const part of parts.slice(1)) {
  const rng = part.match(/^(-?\d+(?:\.\d+)?)\s*\.\.\s*(-?\d+(?:\.\d+)?)(?::(\d+(?:\.\d+)?))?$/);
  if (rng) {
   min = Number(rng[1]);
   max = Number(rng[2]);
   if (rng[3]) step = Number(rng[3]);
   continue;
  }
  const kv = part.match(/^([a-zA-ZåäöÅÄÖ_]+)\s*=\s*(.+)$/);
  if (!kv) continue;
  const k = kv[1].toLowerCase();
  const v = kv[2].trim();
  if (k === 'min' && Number.isFinite(Number(v))) min = Number(v);
  else if (k === 'max' && Number.isFinite(Number(v))) max = Number(v);
  else if ((k === 'step' || k === 'steg') && Number.isFinite(Number(v))) step = Number(v);
  else if (k === 'unit' || k === 'enhet') unit = v;
  else if (k === 'label' || k === 'rubrik') label = v;
 }
 return {kind: 'slider', raw: s, target, min, max, step, unit, label, hasExplicitBounds: min !== undefined && max !== undefined};
}

/** Tolkar `{{chart:Ark@Doc!A1:B5|type=bar}}` / `{{diagram:...}}` / `{{sparkline:...}}`. */
export function parseLivingChartToken(raw) {
 const s = String(raw || '').trim();
 const m = s.match(/^\{\{\s*(chart|diagram|minichart|sparkline)\s*:\s*([\s\S]+?)\s*\}\}$/i);
 if (!m) return null;
 const prefix = m[1].toLowerCase();
 const parts = m[2]
  .split('|')
  .map(p => p.trim())
  .filter(Boolean);
 const target = parts[0] || '';
 if (!target) return null;
 let chartType = prefix === 'sparkline' ? 'line' : 'bar';
 let title = '';
 for (const part of parts.slice(1)) {
  const kv = part.match(/^([a-zA-ZåäöÅÄÖ_]+)\s*=\s*(.+)$/);
  if (!kv) continue;
  const k = kv[1].toLowerCase();
  const v = kv[2].trim();
  if (k === 'type' || k === 'typ') {
   const norm = v.toLowerCase();
   if (['bar', 'hbar', 'line', 'area', 'donut'].includes(norm)) chartType = norm;
  } else if (k === 'title' || k === 'titel') {
   title = v;
  }
 }
 return {kind: 'chart', raw: s, target, chartType, title};
}

/** Klassificerar levande prosa-tokens (`{{slider:...}}`, `{{edit:...}}`, `{{chart:...}}`) till ConceptChip. */
export function classifyLivingProseChip(raw, {resolveToken = null, graphResolved = null, catalog = null} = {}) {
 const sliderSpec = parseLivingSliderToken(raw);
 if (sliderSpec) {
  const lp = typeof catalog?.livingProseResolve === 'function' ? catalog.livingProseResolve(raw) : null;
  const lpObj = lp && typeof lp === 'object' ? lp : null;
  const fallbackVal = typeof lpObj?.value === 'number' && Number.isFinite(lpObj.value) ? lpObj.value : (sliderSpec.min ?? 0);
  const bounds = deriveSliderBounds(fallbackVal, {
   min: sliderSpec.min ?? lpObj?.min,
   max: sliderSpec.max ?? lpObj?.max,
   step: sliderSpec.step ?? lpObj?.step
  });
  const unit = sliderSpec.unit || String(lpObj?.unit || '');
  const display = String(
   lpObj?.display || graphResolved?.get?.(raw) || (resolveToken ? resolveToken(raw) : '') || (unit ? `${fallbackVal} ${unit}` : String(fallbackVal))
  );
  return {
   kind: 'slider',
   raw,
   target: sliderSpec.target,
   min: bounds.min,
   max: bounds.max,
   step: bounds.step,
   value: fallbackVal,
   unit,
   label: sliderSpec.label || String(lpObj?.label || sliderSpec.target),
   dirty: Boolean(lpObj?.dirty),
   display,
   plain: display,
   meta: lpObj || {target: sliderSpec.target, value: fallbackVal}
  };
 }
 const chartSpec = parseLivingChartToken(raw);
 if (chartSpec) {
  const lp = typeof catalog?.livingProseResolve === 'function' ? catalog.livingProseResolve(raw) : null;
  const lpObj = lp && typeof lp === 'object' ? lp : null;
  const display = chartSpec.title || String(lpObj?.title || chartSpec.target);
  return {
   kind: 'chart',
   raw,
   target: chartSpec.target,
   chartType: chartSpec.chartType,
   display,
   plain: display,
   meta: lpObj || {target: chartSpec.target, chartType: chartSpec.chartType}
  };
 }
 return null;
}

/** Klassificerar `[[ref:ark:...]]`, `{{...}}` samt levande prosa-tokens. */
export function classifyDataOrLivingToken(raw, {resolveToken = null, graphResolved = null, catalog = null, preserveContextTokens = false} = {}) {
 const lpChip = classifyLivingProseChip(raw, {resolveToken, graphResolved, catalog});
 if (lpChip) return lpChip;
 const isMustache = raw.startsWith('{{') && raw.endsWith('}}');
 const inner = isMustache ? raw.slice(2, -2).trim() : '';
 const isDeckContextTok = isMustache && /^(?:today(?:\.|$)|meeting\.|office\.|period\.|daysUntil:|slide\.)/i.test(inner);
 if (isDeckContextTok && !preserveContextTokens) return null;
 const lpDirect = typeof catalog?.livingProseResolve === 'function' ? catalog.livingProseResolve(raw) : null;
 const lpObj = lpDirect && typeof lpDirect === 'object' ? lpDirect : null;
 const cached = graphResolved?.get?.(raw);
 const resolved = lpObj?.display ?? (cached || (resolveToken ? resolveToken(raw) : ''));
 let display = resolved && resolved !== raw ? String(resolved) : '';
 if (!display && inner) {
  const syncRes = evaluateSyncMathOrBuiltin(inner, {catalog, constants: catalog?.constants});
  if (syncRes?.matched && syncRes.display !== undefined && syncRes.display !== '') display = String(syncRes.display);
 }
 if (isMustache && !display) return null;
 if (!display) display = inner || raw;
 const liveClock = inner ? getLiveClockCadence(raw) || getLiveClockCadence(inner) : null;
 const isArkRef = raw.startsWith('[[ref:ark:') || /^Ark@/i.test(inner);
 const isArkNumeric = Boolean(lpObj?.isArkNumeric ?? (isArkRef && /^-?\d[\d\s.,]*$/.test(display.trim())));
 return {
  kind: 'data',
  raw,
  ...(liveClock ? {liveClock, liveKey: inner} : {}),
  ...(isArkNumeric ? {isArkNumeric: true} : {}),
  ...(lpObj?.dirty ? {dirty: true} : {}),
  display,
  plain: display,
  meta: lpObj || {expr: raw, value: display}
 };
}
