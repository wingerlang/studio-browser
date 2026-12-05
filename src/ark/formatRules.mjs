// Regelbaserad färgsättning (Conditional Formatting) + enkelskrivet regelspråk för Concept | Ark.
// Ren ESM utan Node-beroenden; används i både UI, snabbsyntax (/regel) och mallar.

import {colIndexToLabel, colLabelToIndex, parseCellKey, parseNumericInput, parseRangeRef} from './formula.mjs';
import {parseProbNumber} from './probSpec.mjs';
import {getStudioTheme, pickReadableInk, resolveColorTone} from '../suite/themes.mjs';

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
 {id: 'not_empty', label: 'Är ifylld', needsValue: false},
 {id: 'always', label: 'Alltid (hela omfattningen)', needsValue: false}
]);

export const FORMAT_RULE_METRICS = Object.freeze(['value', 'p10', 'p50', 'p90', 'mean', 'chance_pos', 'chance_neg']);

export const SEMANTIC_RULE_TONES = Object.freeze([
 {id: 'semantic:ok', label: 'Grön', darkBg: 'rgba(16, 185, 129, 0.24)', lightBg: '#dcfce7', darkHex: '#065f46', lightHex: '#dcfce7'},
 {id: 'semantic:warn', label: 'Gul', darkBg: 'rgba(245, 158, 11, 0.24)', lightBg: '#fef3c7', darkHex: '#78350f', lightHex: '#fef3c7'},
 {id: 'semantic:bad', label: 'Röd', darkBg: 'rgba(244, 63, 94, 0.24)', lightBg: '#ffe4e6', darkHex: '#881337', lightHex: '#ffe4e6'},
 {id: 'semantic:info', label: 'Blå', darkBg: 'rgba(56, 189, 248, 0.22)', lightBg: '#dbeafe', darkHex: '#0c4a6e', lightHex: '#dbeafe'}
]);

const VALID_OPS = new Set(FORMAT_RULE_OPS.map(o => o.id));
const VALID_METRICS = new Set(FORMAT_RULE_METRICS);
const safeStr = v => (v === null || v === undefined ? '' : String(v));

export function normalizeRuleScope(rawScope, fallbackCol = 0) {
 const raw = safeStr(rawScope).trim();
 if (!raw) return `col:${Math.max(0, Math.trunc(Number(fallbackCol) || 0))}`;
 if (raw === 'all') return 'all';
 if (raw.startsWith('col:')) {
  const n = Math.trunc(Number(raw.slice(4)));
  if (Number.isInteger(n) && n >= 0) return `col:${n}`;
 }
 if (raw.startsWith('row:')) {
  const n = Math.trunc(Number(raw.slice(4)));
  if (Number.isInteger(n) && n >= 0) return `row:${n}`;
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
 const metricRaw = safeStr(raw.metric ?? existing?.metric ?? 'value').toLowerCase();
 const metric = VALID_METRICS.has(metricRaw) ? metricRaw : 'value';
 const value = safeStr(raw.value ?? existing?.value ?? '').slice(0, 120);
 const value2 = safeStr(raw.value2 ?? existing?.value2 ?? '').slice(0, 120);
 const bg = safeStr(raw.bg ?? existing?.bg ?? 'semantic:ok').slice(0, 48) || 'semantic:ok';
 const bold = Boolean(raw.bold ?? existing?.bold ?? false);
 const enabled = raw.enabled !== undefined ? Boolean(raw.enabled) : existing?.enabled !== undefined ? Boolean(existing.enabled) : true;
 return {
  id,
  scope,
  ...(metric !== 'value' ? {metric} : {}),
  op,
  value,
  value2,
  bg,
  bold,
  enabled
 };
}

export function ruleMatchesScope(rule, colIdx, rowIdx, sheet) {
 const scope = safeStr(rule?.scope || 'all');
 if (scope.startsWith('row:')) {
  const targetRow = Number(scope.slice(4));
  return Number.isInteger(targetRow) && targetRow === rowIdx;
 }
 const frozenRows = Math.max(0, Number(sheet?.frozenRows) || 0);
 if (scope === 'all') return rowIdx >= frozenRows;
 if (scope.startsWith('col:')) {
  if (rowIdx < frozenRows) return false;
  const targetCol = Number(scope.slice(4));
  return Number.isInteger(targetCol) && targetCol === colIdx;
 }
 const parsed = parseRangeRef(scope, sheet?.name);
 if (!parsed) return false;
 if (rowIdx < frozenRows && parsed.start.row >= frozenRows) return false;
 return colIdx >= parsed.start.col && colIdx <= parsed.end.col && rowIdx >= parsed.start.row && rowIdx <= parsed.end.row;
}

function parseRuleThreshold(raw) {
 const p = parseNumericInput(raw);
 if (p && p.kind !== 'boolean') return p.numeric;
 const prob = parseProbNumber(raw);
 if (prob) return prob.value;
 return null;
}

function resolveNumericCandidate(cell, evalRec, metric = 'value', probDist = null) {
 if (metric && metric !== 'value') {
  if (!probDist) return null;
  if (metric === 'p10') return Number.isFinite(probDist.p10) ? probDist.p10 : null;
  if (metric === 'p50') return Number.isFinite(probDist.p50) ? probDist.p50 : null;
  if (metric === 'p90') return Number.isFinite(probDist.p90) ? probDist.p90 : null;
  if (metric === 'mean') return Number.isFinite(probDist.mean) ? probDist.mean : null;
  if (metric === 'chance_pos') return Number.isFinite(probDist.chancePositive) ? probDist.chancePositive : null;
  if (metric === 'chance_neg') return Number.isFinite(probDist.chanceNegative) ? probDist.chanceNegative : null;
  return null;
 }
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

export function evaluateFormatRule(rule, cell, evalRec, probDist = null) {
 if (!rule || rule.enabled === false) return false;
 const op = rule.op;
 if (op === 'always') return true;
 const metric = rule.metric || 'value';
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

 const cellNum = resolveNumericCandidate(cell, evalRec, metric, probDist);
 const target1Num = parseRuleThreshold(rule.value);

 if (op === 'between') {
  if (cellNum === null || target1Num === null) return false;
  const target2Num = parseRuleThreshold(rule.value2);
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

export function resolveCellConditionalStyle(sheet, colIdx, rowIdx, key, cell, evalRec, themeId = 'space', themeMode = null, probDist = null) {
 const rules = Array.isArray(sheet?.formatRules) ? sheet.formatRules : [];
 if (rules.length === 0) return null;
 if (!parseCellKey(key)) return null;
 for (const rule of rules) {
  if (!rule || rule.enabled === false) continue;
  if (!ruleMatchesScope(rule, colIdx, rowIdx, sheet)) continue;
  if (!evaluateFormatRule(rule, cell, evalRec, probDist)) continue;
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

const METRIC_LABELS = Object.freeze({
 p10: 'P10',
 p50: 'P50',
 p90: 'P90',
 mean: 'Snitt',
 chance_pos: 'Chans >0',
 chance_neg: 'Risk <0'
});

export function describeFormatRule(rule, sheet = null) {
 if (!rule) return '';
 const scope = safeStr(rule.scope || 'all');
 let scopeLbl = 'Bladet';
 if (scope.startsWith('col:')) {
  const c = Number(scope.slice(4));
  const lbl = colIndexToLabel(c);
  const title = sheet?.columns?.[String(c)]?.title;
  scopeLbl = title && title !== lbl ? `${lbl} (${title})` : `Kol ${lbl}`;
 } else if (scope.startsWith('row:')) {
  const r = Number(scope.slice(4));
  scopeLbl = `Rad ${r + 1}`;
 } else if (scope !== 'all') {
  scopeLbl = scope;
 }
 const metricLbl = rule.metric && rule.metric !== 'value' ? `${METRIC_LABELS[rule.metric] || rule.metric} ` : '';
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
             : rule.op === 'always'
               ? 'alltid'
               : opObj?.label || rule.op;
 const valPart =
  rule.op === 'empty' || rule.op === 'not_empty' || rule.op === 'always' ? '' : rule.op === 'between' ? ` ${rule.value}–${rule.value2}` : ` ${rule.value}`;
 const sem = SEMANTIC_RULE_TONES.find(t => t.id === rule.bg);
 const toneLbl = sem ? sem.label : rule.bg;
 return `${scopeLbl} ${metricLbl}${opSym}${valPart} → ${toneLbl}${rule.bold ? ' · Fet' : ''}`;
}

const COLOR_TOKEN_MAP = {
 grön: 'semantic:ok',
 gron: 'semantic:ok',
 green: 'semantic:ok',
 ok: 'semantic:ok',
 gul: 'semantic:warn',
 yellow: 'semantic:warn',
 orange: 'semantic:warn',
 warn: 'semantic:warn',
 varning: 'semantic:warn',
 röd: 'semantic:bad',
 rod: 'semantic:bad',
 red: 'semantic:bad',
 bad: 'semantic:bad',
 fel: 'semantic:bad',
 blå: 'semantic:info',
 bla: 'semantic:info',
 blue: 'semantic:info',
 info: 'semantic:info'
};

function stripQuotes(s) {
 const t = safeStr(s).trim();
 if ((t.startsWith('"') && t.endsWith('"')) || (t.startsWith("'") && t.endsWith("'"))) {
  return t.slice(1, -1);
 }
 return t;
}

/**
 * Tolka en ultrakort svensk/engelsk regelsträng som "> 0 grön", "< 0 röd fet", "P10 < 0 röd", "rad 7 blå fet".
 * @param {string} text
 * @param {{ defaultScope?: string, activeCol?: number, activeRow?: number }} [opts]
 * @returns {{ ok: boolean, rule?: any, error?: string }}
 */
export function parseSimpleRule(text, {defaultScope = 'col:0', activeCol = 0, activeRow = 0} = {}) {
 let work = safeStr(text).trim().replace(/->|→/g, ' ');
 if (!work) return {ok: false, error: 'Skriv ett regelvillkor, t.ex. "> 0 grön".'};

 let scope = normalizeRuleScope(defaultScope, activeCol);
 let scopeExplicit = false;

 const rowScopeM = work.match(/^(?:rad|row)\s*(\d+)\b\s*(.*)$/i);
 const thisRowM = work.match(/^(?:denna\s+rad|rad)\b\s*(.*)$/i);
 const colScopeM = work.match(/^(?:kol|kolumn|col)\s*([A-Za-z]{1,2}|\d+)\b\s*(.*)$/i);
 const thisColM = work.match(/^(?:denna\s+kolumn|kol|kolumn)\b\s*(.*)$/i);
 const allScopeM = work.match(/^(?:hela\s+bladet|bladet|alla|all)\b\s*(.*)$/i);
 const rangeScopeM = work.match(/^([A-Za-z]{1,4}[1-9][0-9]*:[A-Za-z]{1,4}[1-9][0-9]*)\b\s*(.*)$/);

 if (rowScopeM) {
  const rowNum = Math.max(1, Math.trunc(Number(rowScopeM[1])));
  scope = `row:${rowNum - 1}`;
  work = rowScopeM[2].trim();
  scopeExplicit = true;
 } else if (colScopeM) {
  const rawCol = colScopeM[1];
  const cIdx = /^\d+$/.test(rawCol) ? Math.max(0, Math.trunc(Number(rawCol)) - 1) : Math.max(0, colLabelToIndex(rawCol));
  scope = `col:${cIdx}`;
  work = colScopeM[2].trim();
  scopeExplicit = true;
 } else if (allScopeM) {
  scope = 'all';
  work = allScopeM[1].trim();
  scopeExplicit = true;
 } else if (rangeScopeM && parseRangeRef(rangeScopeM[1])) {
  scope = rangeScopeM[1].toUpperCase();
  work = rangeScopeM[2].trim();
  scopeExplicit = true;
 } else if (thisRowM) {
  scope = `row:${Math.max(0, Math.trunc(Number(activeRow) || 0))}`;
  work = thisRowM[1].trim();
  scopeExplicit = true;
 } else if (thisColM) {
  scope = `col:${Math.max(0, Math.trunc(Number(activeCol) || 0))}`;
  work = thisColM[1].trim();
  scopeExplicit = true;
 }

 // Extrahera färg och fetstil från slutet av uttrycket
 let bg = 'semantic:ok';
 let hasColorOrStyle = false;
 let bold = false;
 let guard = 0;
 while (work && guard < 4) {
  guard++;
  const hexM = work.match(/(?:^|\s)(#[0-9a-f]{3,8})$/i);
  if (hexM) {
   bg = hexM[1];
   hasColorOrStyle = true;
   work = work.slice(0, work.length - hexM[0].length).trim();
   continue;
  }
  const tailM = work.match(/(?:^|\s)([A-Za-zÅÄÖåäö]+)$/);
  if (!tailM) break;
  const tok = tailM[1].toLowerCase();
  if (tok === 'fet' || tok === 'bold') {
   bold = true;
   hasColorOrStyle = true;
   work = work.slice(0, work.length - tailM[0].length).trim();
   continue;
  }
  if (COLOR_TOKEN_MAP[tok]) {
   bg = COLOR_TOKEN_MAP[tok];
   hasColorOrStyle = true;
   work = work.slice(0, work.length - tailM[0].length).trim();
   continue;
  }
  break;
 }

 // Kontrollera valfritt probabilistiskt mått i början av villkoret (t.ex. "P10 < 0", "chans < 50%")
 let metric = 'value';
 const metricM = work.match(/^(p10|p50|p90|snitt|mean|chans|prob|risk)\b\s*(.*)$/i);
 if (metricM) {
  const mTok = metricM[1].toLowerCase();
  if (mTok === 'p10' || mTok === 'p50' || mTok === 'p90') metric = mTok;
  else if (mTok === 'snitt' || mTok === 'mean') metric = 'mean';
  else if (mTok === 'chans' || mTok === 'prob') metric = 'chance_pos';
  else if (mTok === 'risk') metric = 'chance_neg';
  work = metricM[2].trim();
 }

 let op = 'gt';
 let value = '';
 let value2 = '';

 if (!work && (scopeExplicit || hasColorOrStyle)) {
  op = 'always';
 } else if (/^(?:alltid|always)$/i.test(work)) {
  op = 'always';
 } else if (/^(?:tom|empty|saknas)$/i.test(work)) {
  op = 'empty';
 } else if (/^(?:ej\s+tom|inte\s+tom|ifylld|not\s+empty|filled)$/i.test(work)) {
  op = 'not_empty';
 } else {
  const betWordM = work.match(/^(?:mellan|between)\s+(.+?)\s+(?:och|till|and|-)\s+(.+)$/i);
  const betDotsM = work.match(/^([^\s]+)\.\.([^\s]+)$/);
  const notContM = work.match(/^(?:innehåller\s+ej|innehaller\s+ej|saknar|inte|not\s+contains?)\s+(.+)$/i);
  const contM = work.match(/^(?:innehåller|innehaller|har|contains?)\s+(.+)$/i);
  const cmpM = work.match(/^(>=|<=|<>|!=|≥|≤|≠|>|<|=)\s*(.+)$/);

  if (betWordM) {
   op = 'between';
   value = stripQuotes(betWordM[1]);
   value2 = stripQuotes(betWordM[2]);
  } else if (betDotsM && parseRuleThreshold(betDotsM[1]) !== null && parseRuleThreshold(betDotsM[2]) !== null) {
   op = 'between';
   value = betDotsM[1];
   value2 = betDotsM[2];
  } else if (notContM) {
   op = 'not_contains';
   value = stripQuotes(notContM[1]);
  } else if (contM) {
   op = 'contains';
   value = stripQuotes(contM[1]);
  } else if (cmpM) {
   const sym = cmpM[1];
   op = sym === '>' ? 'gt' : sym === '>=' || sym === '≥' ? 'gte' : sym === '<' ? 'lt' : sym === '<=' || sym === '≤' ? 'lte' : sym === '=' ? 'eq' : 'neq';
   value = stripQuotes(cmpM[2]);
  } else {
   return {ok: false, error: `Kunde inte tolka villkoret "${work}". Prova t.ex. "> 0 grön", "tom gul" eller "rad 7 blå fet".`};
  }
 }

 return {
  ok: true,
  rule: normalizeFormatRule({scope, metric, op, value, value2, bg, bold}, {fallbackCol: activeCol})
 };
}

/**
 * Tolka en eller flera semikolon-separerade regler (t.ex. "> 0 grön; < 0 röd fet").
 * @param {string} text
 * @param {{ defaultScope?: string, activeCol?: number, activeRow?: number }} [opts]
 */
export function parseSimpleRules(text, opts = {}) {
 const raw = safeStr(text).trim();
 if (!raw) return {ok: false, rules: [], error: 'Skriv minst en regel.'};
 const parts = [];
 let cur = '';
 let inQuotes = false;
 for (let i = 0; i < raw.length; i++) {
  const ch = raw[i];
  if (ch === '"' && raw[i - 1] !== '\\') {
   inQuotes = !inQuotes;
   cur += ch;
  } else if (ch === ';' && !inQuotes) {
   if (cur.trim()) parts.push(cur.trim());
   cur = '';
  } else {
   cur += ch;
  }
 }
 if (cur.trim()) parts.push(cur.trim());
 const rules = [];
 for (const part of parts) {
  const res = parseSimpleRule(part, opts);
  if (!res.ok) return {ok: false, rules: [], error: res.error};
  rules.push(res.rule);
 }
 return {ok: true, rules};
}
