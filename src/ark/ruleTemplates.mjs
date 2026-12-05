// Återanvändbara regelmallar (inbyggda och användarsparade) för villkorlig färgsättning i Concept | Ark.
// Ren ESM utan DOM- eller Node-beroenden.

import {describeFormatRule, normalizeFormatRule, normalizeRuleScope} from './formatRules.mjs';

const safeStr = v => (v === null || v === undefined ? '' : String(v));

export const BUILTIN_RULE_TEMPLATES = Object.freeze([
 {
  id: 'tpl_budget_variance',
  name: 'Budget & Avvikelse',
  description: 'Grön vid överskott (>0), röd vid underskott (<0)',
  builtin: true,
  rules: [
   {op: 'gt', value: '0', bg: 'semantic:ok', bold: false},
   {op: 'lt', value: '0', bg: 'semantic:bad', bold: true}
  ]
 },
 {
  id: 'tpl_traffic_light',
  name: 'Trafikljus (0–100)',
  description: 'Grön ≥ 80, gul 40–79, röd < 40',
  builtin: true,
  rules: [
   {op: 'gte', value: '80', bg: 'semantic:ok', bold: true},
   {op: 'between', value: '40', value2: '79', bg: 'semantic:warn', bold: false},
   {op: 'lt', value: '40', bg: 'semantic:bad', bold: false}
  ]
 },
 {
  id: 'tpl_status_badges',
  name: 'Status-markering',
  description: 'Färgar Klart (grön), Pågår (gul) och Blockerad/Risk (röd)',
  builtin: true,
  rules: [
   {op: 'contains', value: 'klart', bg: 'semantic:ok', bold: false},
   {op: 'contains', value: 'pågår', bg: 'semantic:warn', bold: false},
   {op: 'contains', value: 'block', bg: 'semantic:bad', bold: true}
  ]
 },
 {
  id: 'tpl_risk_prob',
  name: 'Risk & Osäkerhet (P10/Chans)',
  description: 'Röd om P10 < 0, gul om Chans < 70%, grön om P10 > 0',
  builtin: true,
  rules: [
   {metric: 'p10', op: 'lt', value: '0', bg: 'semantic:bad', bold: true},
   {metric: 'chance_pos', op: 'lt', value: '0.7', bg: 'semantic:warn', bold: false},
   {metric: 'p10', op: 'gt', value: '0', bg: 'semantic:ok', bold: false}
  ]
 },
 {
  id: 'tpl_missing_data',
  name: 'Saknade värden',
  description: 'Gul markering på tomma celler',
  builtin: true,
  rules: [{op: 'empty', value: '', bg: 'semantic:warn', bold: false}]
 },
 {
  id: 'tpl_summary_row',
  name: 'Summeringsrad',
  description: 'Tydlig blå fetstil för hela raden eller området',
  builtin: true,
  rules: [{op: 'always', value: '', bg: 'semantic:info', bold: true}]
 }
]);

/**
 * Normalisera en regelmall så den säkert kan sparas i arbetsbok eller personligt bibliotek.
 * @param {any} raw
 * @param {{ existing?: any }} [opts]
 */
export function normalizeRuleTemplate(raw = {}, {existing = null} = {}) {
 const rawId = safeStr(raw.id || existing?.id || `rtpl_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`)
  .replace(/[^A-Za-z0-9_-]/g, '')
  .slice(0, 48);
 const name =
  safeStr(raw.name ?? existing?.name ?? 'Min regelmall')
   .trim()
   .slice(0, 60) || 'Min regelmall';
 const description = safeStr(raw.description ?? existing?.description ?? '')
  .trim()
  .slice(0, 140);
 const srcRules = Array.isArray(raw.rules) ? raw.rules : Array.isArray(existing?.rules) ? existing.rules : [];
 const rules = srcRules
  .filter(r => r && typeof r === 'object')
  .slice(0, 16)
  .map(r => {
   const norm = normalizeFormatRule({...r, id: 'tpl', scope: 'all'});
   const out = {op: norm.op, value: norm.value, value2: norm.value2, bg: norm.bg, bold: norm.bold};
   if (norm.metric && norm.metric !== 'value') out.metric = norm.metric;
   return out;
  });
 return {
  id: rawId || `rtpl_${Date.now().toString(36)}`,
  name,
  description: description || `${rules.length} ${rules.length === 1 ? 'regel' : 'regler'}`,
  builtin: false,
  rules,
  updatedAt: Number(raw.updatedAt) || Date.now()
 };
}

/**
 * Stämpla en regelmall på en specifik omfattning ('col:N', 'row:N', 'A1:C10', 'all').
 * @param {any} template
 * @param {{ scope?: string, fallbackCol?: number, ruleIds?: string[] }} [opts]
 */
export function instantiateRuleTemplate(template, {scope = 'col:0', fallbackCol = 0, ruleIds = []} = {}) {
 const targetScope = normalizeRuleScope(scope, fallbackCol);
 const srcRules = Array.isArray(template?.rules) ? template.rules : [];
 return srcRules.map((r, idx) =>
  normalizeFormatRule(
   {
    ...r,
    id: ruleIds[idx] || undefined,
    scope: targetScope,
    enabled: true
   },
   {fallbackCol}
  )
 );
}

/**
 * Extrahera aktiva regler från ett blad (valfritt filtrerat på scope) till mallregler utan scope.
 * @param {any} sheet
 * @param {{ scope?: string | null }} [opts]
 */
export function extractTemplateRulesFromSheet(sheet, {scope = null} = {}) {
 const list = Array.isArray(sheet?.formatRules) ? sheet.formatRules : [];
 const filtered = scope ? list.filter(r => r && r.scope === scope) : list;
 const source = filtered.length ? filtered : list;
 return source.slice(0, 16).map(r => ({
  ...(r.metric && r.metric !== 'value' ? {metric: r.metric} : {}),
  op: r.op,
  value: r.value || '',
  value2: r.value2 || '',
  bg: r.bg || 'semantic:ok',
  bold: Boolean(r.bold)
 }));
}

/**
 * Slå samman inbyggda mallar, arbetsbokens mallar och personliga biblioteksmallar.
 * @param {Record<string, any>} [docTemplates]
 * @param {Array<any>} [personalTemplates]
 */
export function mergeRuleTemplates(docTemplates = {}, personalTemplates = []) {
 const byId = new Map();
 for (const tpl of BUILTIN_RULE_TEMPLATES) byId.set(tpl.id, tpl);
 for (const tpl of Array.isArray(personalTemplates) ? personalTemplates : []) {
  if (!tpl?.id || !Array.isArray(tpl?.rules) || !tpl.rules.length) continue;
  byId.set(tpl.id, normalizeRuleTemplate(tpl));
 }
 if (docTemplates && typeof docTemplates === 'object') {
  for (const tpl of Object.values(docTemplates)) {
   if (!tpl?.id || !Array.isArray(tpl?.rules) || !tpl.rules.length) continue;
   byId.set(tpl.id, normalizeRuleTemplate(tpl));
  }
 }
 return [...byId.values()];
}

/**
 * Kort hover-sammanfattning av alla regler i en mall.
 * @param {any} template
 * @returns {string}
 */
export function describeRuleTemplate(template) {
 if (!template?.rules?.length) return template?.description || '';
 return template.rules.map(r => describeFormatRule({...r, scope: 'all'})).join(' · ');
}
