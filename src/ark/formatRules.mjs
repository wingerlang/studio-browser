// Regelbaserad färgsättning (Conditional Formatting) för Concept | Ark.
// Ren ESM utan Node-beroenden; används i både UI och eventuell validering/rapport.

import {colIndexToLabel, parseCellKey, parseNumericInput, parseRangeRef} from './formula.mjs';
import {getStudioTheme, pickReadableInk, resolveColorTone} from '../suite/tokens.mjs';

export const FORMAT_RULE_OPS = Object.freeze([
 {id: 'gt', label: '> Större än', needsValue: true},
 {id: 'gte', label: '≥ Minst', needsValue: true},
 {id: 'lt', label: '< Mindre än', needsValue: true},
 {id: 'lte', label: '≤ Högst', needsValue: true},
 {id: 'between', label: 'Mellan', needsValue: true, needsValue2: true},
 {id: 'eq', label: '= Lika med', needsValue: true},
 {id: 'neq', label: '≠ Skilt från', needsValue: true},
 {id: 'contains', label: 'Innehåller text', needsValue: true},
 {id: 'not_contains', label: 'Innehåller ej', needsValue: true},
 {id: 'empty', label: 'Är tom', needsValue: false},
 {id: 'not_empty', label: 'Är ifylld', needsValue: false}
]);

export const SEMANTIC_RULE_TONES = Object.freeze([
 {id: 'semantic:ok', label: 'Grön', darkBg: 'rgba(16, 185, 129, 0.24)', lightBg: '#dcfce7', darkHex: '#065f46', lightHex: '#dcfce7'},
 {id: 'semantic:warn', label: 'Gul', darkBg: 'rgba(245, 158, 11, 0.24)', lightBg: '#fef3c7', darkHex: '#78350f', lightHex: '#fef3c7'},
 {id: 'semantic:bad', label: 'Röd', darkBg: 'rgba(244, 63, 94, 0.24)', lightBg: '#ffe4e6', darkHex: '#881337', lightHex: '#ffe4e6'},
 {id: 'semantic:info', label: 'Blå', darkBg: 'rgba(56, 189, 248, 0.22)', lightBg: '#dbeafe', darkHex: '#0c4a6e', lightHex: '#dbeafe'}
]);

const VALID_OPS = new Set(FORMAT_RULE_OPS.map(o => o.id));
const safeStr = v => (v === null || v === undefined ? '' : String(v));

export function normalizeRuleScope(rawScope, fallbackCol = 0) {
 const raw = safeStr(rawScope).trim();
 if (!raw) return `col:${Math.max(0, Math.trunc(Number(fallbackCol) || 0))}`;
 if (raw === 'all') return 'all';
 if (raw.startsWith('col:')) {
  const n = Math.trunc(Number(raw.slice(4)));
  if (Number.isInteger(n) && n >= 0) return `col:${n}`;
 }
 const upper = raw.toUpperCase();
 if (parseRangeRef(upper)) return upper;
 return `col:${Math.max(0, Math.trunc(Number(fallbackCol) || 0))}`;
}

export function normalizeFormatRule(raw = {}, {fallbackCol = 0, existing = null} = {}) {
 const id = safeStr(raw.id || existing?.id || `fr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`)
  .replace(/[^A-Za-z0-9_-]/g, '')
  .slice(0, 48);
 const opRaw = safeStr(raw.op ?? existing?.op ?? 'gt');
 const op = VALID_OPS.has(opRaw) ? opRaw : 'gt';
 const scope = normalizeRuleScope(raw.scope ?? existing?.scope, fallbackCol);
 const value = safeStr(raw.value ?? existing?.value ?? '').slice(0, 120);
 const value2 = safeStr(raw.value2 ?? existing?.value2 ?? '').slice(0, 120);
 const bg = safeStr(raw.bg ?? existing?.bg ?? 'semantic:ok').slice(0, 48) || 'semantic:ok';
 const bold = Boolean(raw.bold ?? existing?.bold ?? false);
 const enabled = raw.enabled !== undefined ? Boolean(raw.enabled) : existing?.enabled !== undefined ? Boolean(existing.enabled) : true;
 return {id, scope, op, value, value2, bg, bold, enabled};
}

export function ruleMatchesScope(rule, colIdx, rowIdx, sheet) {
 const frozenRows = Math.max(0, Number(sheet?.frozenRows) || 0);
 if (rowIdx < frozenRows) return false;
 const scope = safeStr(rule?.scope || 'all');
 if (scope === 'all') return true;
 if (scope.startsWith('col:')) {
  const targetCol = Number(scope.slice(4));
  return Number.isInteger(targetCol) && targetCol === colIdx;
 }
 const parsed = parseRangeRef(scope, sheet?.name);
 if (!parsed) return false;
 return colIdx >= parsed.start.col && colIdx <= parsed.end.col && rowIdx >= parsed.start.row && rowIdx <= parsed.end.row;
}

function resolveNumericCandidate(cell, evalRec) {
 if (typeof evalRec?.numeric === 'number' && Number.isFinite(evalRec.numeric)) return evalRec.numeric;
 if (typeof evalRec?.value === 'number' && Number.isFinite(evalRec.value)) return evalRec.value;
 const parsedEval = parseNumericInput(evalRec?.display);
 if (parsedEval && parsedEval.kind !== 'boolean') return parsedEval.numeric;
 const parsedRaw = parseNumericInput(cell?.raw);
 if (parsedRaw && parsedRaw.kind !== 'boolean') return parsedRaw.numeric;
 return null;
}

function resolveTextCandidate(cell, evalRec) {
 const disp = safeStr(evalRec?.display);
 if (disp !== '') return disp;
 return safeStr(cell?.raw);
}

export function evaluateFormatRule(rule, cell, evalRec) {
 if (!rule || rule.enabled === false) return false;
 const op = rule.op;
 const text = resolveTextCandidate(cell, evalRec).trim();
 const isEmpty = text === '';

 if (op === 'empty') return isEmpty;
 if (op === 'not_empty') return !isEmpty;

 if (op === 'contains') {
  const needle = safeStr(rule.value).trim().toLowerCase();
  if (!needle) return false;
  return text.toLowerCase().includes(needle);
 }
 if (op === 'not_contains') {
  const needle = safeStr(rule.value).trim().toLowerCase();
  if (!needle) return false;
  return !text.toLowerCase().includes(needle);
 }

 const cellNum = resolveNumericCandidate(cell, evalRec);
 const target1Parsed = parseNumericInput(rule.value);
 const target1Num = target1Parsed && target1Parsed.kind !== 'boolean' ? target1Parsed.numeric : null;

 if (op === 'between') {
  if (cellNum === null || target1Num === null) return false;
  const target2Parsed = parseNumericInput(rule.value2);
  const target2Num = target2Parsed && target2Parsed.kind !== 'boolean' ? target2Parsed.numeric : null;
  if (target2Num === null) return false;
  const lo = Math.min(target1Num, target2Num);
  const hi = Math.max(target1Num, target2Num);
  return cellNum >= lo && cellNum <= hi;
 }

 if (op === 'gt' || op === 'gte' || op === 'lt' || op === 'lte') {
  if (cellNum === null || target1Num === null) return false;
  if (op === 'gt') return cellNum > target1Num;
  if (op === 'gte') return cellNum >= target1Num;
  if (op === 'lt') return cellNum < target1Num;
  return cellNum <= target1Num;
 }

 if (op === 'eq' || op === 'neq') {
  if (isEmpty && safeStr(rule.value).trim() !== '') return op === 'neq';
  let isEqual = false;
  if (cellNum !== null && target1Num !== null) {
   isEqual = Math.abs(cellNum - target1Num) < 1e-9;
  } else {
   isEqual = text.toLowerCase() === safeStr(rule.value).trim().toLowerCase();
  }
  return op === 'eq' ? isEqual : !isEqual;
 }

 return false;
}

export function resolveRuleToneColors(toneSpec, themeId = 'space', themeMode = null) {
 const theme = getStudioTheme(themeId);
 const mode = themeMode || theme.mode || 'dark';
 const semantic = SEMANTIC_RULE_TONES.find(t => t.id === toneSpec);
 if (semantic) {
  const bg = mode === 'light' ? semantic.lightBg : semantic.darkHex;
  const ink = pickReadableInk(bg);
  return {bgHex: bg, inkHex: ink, label: semantic.label};
 }
 const toneIdx = resolveColorTone(toneSpec);
 const hex = toneIdx !== null ? theme.palette[toneIdx]?.hex || null : /^#[0-9a-f]{3,8}$/i.test(String(toneSpec || '').trim()) ? String(toneSpec).trim() : null;
 if (!hex) return null;
 return {bgHex: hex, inkHex: pickReadableInk(hex), label: toneSpec};
}

export function resolveCellConditionalStyle(sheet, colIdx, rowIdx, key, cell, evalRec, themeId = 'space', themeMode = null) {
 const rules = Array.isArray(sheet?.formatRules) ? sheet.formatRules : [];
 if (rules.length === 0) return null;
 if (!parseCellKey(key)) return null;
 for (const rule of rules) {
  if (!rule || rule.enabled === false) continue;
  if (!ruleMatchesScope(rule, colIdx, rowIdx, sheet)) continue;
  if (!evaluateFormatRule(rule, cell, evalRec)) continue;
  const colors = resolveRuleToneColors(rule.bg || 'semantic:ok', themeId, themeMode);
  if (!colors) continue;
  return {
   ruleId: rule.id,
   bgHex: colors.bgHex,
   inkHex: colors.inkHex,
   bold: Boolean(rule.bold)
  };
 }
 return null;
}

export function describeFormatRule(rule, sheet = null) {
 if (!rule) return '';
 const scope = safeStr(rule.scope || 'all');
 let scopeLbl = 'Bladet';
 if (scope.startsWith('col:')) {
  const c = Number(scope.slice(4));
  const lbl = colIndexToLabel(c);
  const title = sheet?.columns?.[String(c)]?.title;
  scopeLbl = title && title !== lbl ? `${lbl} (${title})` : `Kol ${lbl}`;
 } else if (scope !== 'all') {
  scopeLbl = scope;
 }
 const opObj = FORMAT_RULE_OPS.find(o => o.id === rule.op);
 const opSym =
  rule.op === 'gt'
   ? '>'
   : rule.op === 'gte'
     ? '≥'
     : rule.op === 'lt'
       ? '<'
       : rule.op === 'lte'
         ? '≤'
         : rule.op === 'eq'
           ? '='
           : rule.op === 'neq'
             ? '≠'
             : opObj?.label || rule.op;
 const valPart = rule.op === 'empty' || rule.op === 'not_empty' ? '' : rule.op === 'between' ? ` ${rule.value}–${rule.value2}` : ` ${rule.value}`;
 const sem = SEMANTIC_RULE_TONES.find(t => t.id === rule.bg);
 const toneLbl = sem ? sem.label : rule.bg;
 return `${scopeLbl} ${opSym}${valPart} → ${toneLbl}${rule.bold ? ' · Fet' : ''}`;
}
