// Hjälpare för Mindmap <-> Ark rollup-träd: Zero-Leak ReBAC-synlighet, sifferextraktion och =SUMMA-bygge (T-1776).

import {parseNumericInput} from '../ark/formula.mjs';
import {expandPrincipalIds} from './security.mjs';

export const MINDMAP_ARK_COLUMNS = Object.freeze([
 {key: 'title', title: 'Nod', type: 'text', width: 260},
 {key: 'depth', title: 'Nivå', type: 'number', width: 72},
 {key: 'parent', title: 'Förälder', type: 'text', width: 150},
 {key: 'value', title: 'Värde', type: 'number', width: 120},
 {key: 'description', title: 'Anteckning', type: 'text', width: 200}
]);

const safeStr = v => (v === null || v === undefined ? '' : String(v));

function ruleMatches(rule, expandedPrincipals, action) {
 if (!rule || !expandedPrincipals.has(rule.principalId)) return false;
 return Array.isArray(rule.actions) && (rule.actions.includes(action) || rule.actions.includes('*'));
}

/** Utvärderar strikt Zero-Leak ReBAC för en Mindmap-nod. */
export function resolveMindmapNodeVisibility(node, mindmapDoc = null, principalCtx = null, parentVis = null) {
 if (!node || typeof node !== 'object') return {allowed: false, denyMode: 'invisible', labelHint: null};
 if (parentVis && !parentVis.allowed && node.security?.inheritParent !== false) {
  return {allowed: false, denyMode: parentVis.denyMode, labelHint: parentVis.labelHint};
 }
 const principalId = safeStr(principalCtx?.principalId).trim();
 if (node.hidden || node.masked) {
  if (!principalId || principalId !== node.authorId) {
   return {allowed: false, denyMode: node.denyMode === 'redacted' ? 'redacted' : 'invisible', labelHint: 'Dold gren'};
  }
 }
 if (node.redacted) {
  return {allowed: false, denyMode: node.denyMode === 'invisible' ? 'invisible' : 'redacted', labelHint: safeStr(node.labelHint || '') || null};
 }

 const sec = node.security && typeof node.security === 'object' ? node.security : null;
 const docSec = mindmapDoc?.security && typeof mindmapDoc.security === 'object' ? mindmapDoc.security : null;
 const chain = [];
 if (docSec && sec?.inheritParent !== false) chain.push(docSec);
 if (sec) chain.push(sec);
 if (chain.length === 0) return {allowed: true, denyMode: null, labelHint: null};

 const directory = principalCtx?.directory || null;
 const labelRegistry = principalCtx?.labelRegistry || null;
 const action = principalCtx?.action || 'READ';
 const expanded = principalId ? expandPrincipalIds(directory, principalId) : new Set(['anonymous']);
 const labels = [...new Set(chain.flatMap(s => (Array.isArray(s.labels) ? s.labels : [])))];
 const hasInvisible =
  chain.some(s => s.denyMode === 'invisible') || (labelRegistry ? labels.some(l => labelRegistry.labels?.get?.(l)?.defaultDenyMode === 'invisible') : false);
 const denyMode = hasInvisible ? 'invisible' : 'redacted';
 const labelHint = labels[0] ?? null;

 if (principalCtx?.actor?.role === 'admin' && !chain.some(s => (s.rules || []).some(r => r.effect === 'DENY' && ruleMatches(r, expanded, action)))) {
  return {allowed: true, denyMode: null, labelHint};
 }
 for (const item of chain) {
  for (const r of item.rules || []) {
   if (r.effect === 'DENY' && ruleMatches(r, expanded, action)) return {allowed: false, denyMode, labelHint};
  }
 }
 if (labelRegistry) {
  for (const lblId of labels) {
   const def = labelRegistry.labels?.get?.(lblId);
   if (!def) continue;
   if ((def.rules || []).some(r => r.effect === 'DENY' && ruleMatches(r, expanded, action))) return {allowed: false, denyMode, labelHint};
   if (def.restricted && !(def.rules || []).some(r => r.effect === 'ALLOW' && ruleMatches(r, expanded, action))) return {allowed: false, denyMode, labelHint};
  }
 } else if (labels.length > 0 && !chain.some(s => (s.rules || []).some(r => r.effect === 'ALLOW' && ruleMatches(r, expanded, action)))) {
  return {allowed: false, denyMode, labelHint};
 }
 const allRules = chain.flatMap(s => (Array.isArray(s.rules) ? s.rules : []));
 if (allRules.length > 0 && !allRules.some(r => r.effect === 'ALLOW' && ruleMatches(r, expanded, action))) {
  return {allowed: false, denyMode, labelHint};
 }
 return {allowed: true, denyMode: null, labelHint};
}

/** Extraherar numeriskt värde från en Mindmap-nod (`value`, `budget`, `effort` eller tal i text). */
export function extractMindmapNodeValue(node) {
 if (!node || typeof node !== 'object') return null;
 for (const field of ['value', 'budget', 'effort']) {
  const raw = node[field];
  if (raw !== undefined && raw !== null && raw !== '' && Number.isFinite(Number(raw))) return Number(raw);
 }
 const combined = [safeStr(node.text), safeStr(node.description)].filter(Boolean).join('\n');
 if (!combined) return null;
 const tagged = combined.match(/(?:budget|belopp|kostnad|timmar|effort|värde|pris|antal)\s*[:=]\s*([-+]?\d[\d\s.,]*)/i);
 if (tagged) {
  const parsed = parseNumericInput(tagged[1]);
  if (parsed && Number.isFinite(parsed.numeric)) return parsed.numeric;
 }
 const unitMatch = combined.match(/(?:^|\s)([-+]?\d[\d\s.,]*)\s*(?:kr|sek|eur|usd|€|\$|h|tim|st|p)\b/i);
 if (unitMatch) {
  const parsed = parseNumericInput(unitMatch[1]);
  if (parsed && Number.isFinite(parsed.numeric)) return parsed.numeric;
 }
 const parenNum = safeStr(node.text).match(/\(([-+]?\d[\d\s.,]*)\)\s*$/);
 if (parenNum) {
  const parsed = parseNumericInput(parenNum[1]);
  if (parsed && Number.isFinite(parsed.numeric)) return parsed.numeric;
 }
 const pure = parseNumericInput(safeStr(node.text).trim());
 return pure && Number.isFinite(pure.numeric) ? pure.numeric : null;
}

/** Bygger `=SUMMA(...)` över en föräldranods direkta barnrader utan att dubbelräkna barnbarn. */
export function buildDirectChildrenSumFormula(colLetter, childSheetRows = []) {
 const sorted = [...new Set(childSheetRows.map(Number).filter(r => Number.isInteger(r) && r > 0))].sort((a, b) => a - b);
 if (sorted.length === 0) return '0';
 const segments = [];
 let start = sorted[0];
 let prev = sorted[0];
 for (let i = 1; i < sorted.length; i++) {
  if (sorted[i] === prev + 1) {
   prev = sorted[i];
  } else {
   segments.push(start === prev ? `${colLetter}${start}` : `${colLetter}${start}:${colLetter}${prev}`);
   start = sorted[i];
   prev = sorted[i];
  }
 }
 segments.push(start === prev ? `${colLetter}${start}` : `${colLetter}${start}:${colLetter}${prev}`);
 return `=SUMMA(${segments.join('; ')})`;
}

export function sortMindmapChildren(nodes, parentId) {
 return Object.values(nodes || {})
  .filter(n => n && n.parentId === parentId)
  .sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || (a.createdAt || 0) - (b.createdAt || 0) || (a.id < b.id ? -1 : 1));
}

export function buildMindmapColumnsMeta() {
 const cols = {};
 MINDMAP_ARK_COLUMNS.forEach((def, idx) => {
  cols[String(idx)] = {title: def.title, type: def.type, width: def.width};
 });
 return cols;
}

export function isNodeDescendant(nodes, ancestorId, candidateId) {
 let cur = nodes[candidateId];
 let guard = 0;
 while (cur && guard++ < 250) {
  if (cur.id === ancestorId) return true;
  cur = cur.parentId ? nodes[cur.parentId] : null;
 }
 return false;
}

export function nodeDepth(nodes, id) {
 let d = 0;
 let cur = nodes[id];
 while (cur?.parentId && nodes[cur.parentId] && d < 50) {
  d += 1;
  cur = nodes[cur.parentId];
 }
 return d;
}

export function findPrecedingParentByDepth(rowToEntity, nodes, beforeRow, desiredDepth, excludeId = '') {
 for (let pr = beforeRow - 1; pr >= 1; pr--) {
  const pEnt = rowToEntity.get(pr);
  if (!pEnt?.startsWith('node:')) continue;
  const pId = pEnt.slice(5);
  if (pId === excludeId) continue;
  if (nodeDepth(nodes, pId) === desiredDepth - 1) return pId;
 }
 return null;
}

export function shouldApplySourceMindmapOp(doc, op) {
 if (!op || typeof op.type !== 'string' || op.type === 'projection.bind' || op.type === 'projection.unbind') return false;
 const n = op.id ? doc?.nodes?.[op.id] : null;
 if (op.type === 'node.add') return !op.id || !n;
 if (op.type === 'node.delete') return Boolean(n);
 if (op.type === 'node.move') return Boolean(n && op.newParentId && n.parentId !== op.newParentId);
 if (op.type === 'node.update') {
  if (!n) return false;
  return (
   (op.text !== undefined && op.text !== n.text) ||
   (op.value !== undefined && op.value !== n.value) ||
   (op.description !== undefined && op.description !== (n.description ?? ''))
  );
 }
 return false;
}

export function shouldApplySourceArkOp(doc, sheetId, op) {
 const sh = doc?.sheets?.[sheetId];
 if (!sh || !op || typeof op.type !== 'string') return false;
 if (op.type === 'cell:set' && op.key) return safeStr(sh.cells?.[op.key]?.raw) !== safeStr(op.raw);
 if (op.type === 'cell:batch' && Array.isArray(op.changes)) {
  return op.changes.some(ch => ch?.key && safeStr(sh.cells?.[ch.key]?.raw) !== safeStr(ch.raw));
 }
 return false;
}
