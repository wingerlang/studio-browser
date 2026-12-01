// Beroendegraf och härledningskedja ("Formula X-Ray" + Goal Seek-kandidater) för Concept | Ark.

import {evaluateSheet, extractFormulaRefTokens, expandRange, parseCellKey, parseRangeRef} from './formula.mjs';

function cleanSheetToken(sheetPrefix) {
 const raw = String(sheetPrefix || '').trim();
 if (raw.startsWith("'") && raw.endsWith("'") && raw.length >= 2) {
  return raw.slice(1, -1).replace(/''/g, "'");
 }
 return raw;
}

function resolveNamedRangeKeys(sheet, formulaRaw, selfKey) {
 const keys = [];
 const named = sheet?.namedRanges || {};
 for (const [name, entry] of Object.entries(named)) {
  if (!name) continue;
  const rx = new RegExp(`(^|[^A-Za-z0-9_.])${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![A-Za-z0-9_(])`, 'i');
  if (!rx.test(formulaRaw)) continue;
  const ref = typeof entry === 'string' ? entry : entry?.ref || '';
  const parsed = parseRangeRef(ref);
  if (!parsed) continue;
  for (const item of expandRange(parsed.start, parsed.end, 200)) {
   if (item.key !== selfKey) keys.push(item.key);
  }
 }
 return keys;
}

/**
 * Extraherar celler och namngivna intervall som `key` direkt beror av (precedents).
 * Returnerar både celler på samma blad (`sameSheetKeys`) och korsbladsreferenser (`crossSheetRefs`).
 */
export function extractCellPrecedents(doc, sheetId, key) {
 const parsedSelf = parseCellKey(key);
 const selfKey = parsedSelf?.key || String(key || '').toUpperCase();
 const sheet = doc?.sheets?.[sheetId];
 const cell = sheet?.cells?.[selfKey];
 const raw = String(cell?.raw ?? '');
 if (!raw.startsWith('=')) {
  return {sameSheetKeys: [], crossSheetRefs: [], tokens: []};
 }

 const tokens = extractFormulaRefTokens(raw);
 const sameSet = new Set();
 const crossSheetRefs = [];

 for (const tok of tokens) {
  const ref = tok.ref;
  const bang = ref.lastIndexOf('!');
  if (bang > 0) {
   const prefix = cleanSheetToken(ref.slice(0, bang));
   const isSameSheet = prefix.toLowerCase() === String(sheet?.name || '').toLowerCase() || prefix === sheetId;
   if (!isSameSheet) {
    crossSheetRefs.push({ref, sheetName: prefix, addr: ref.slice(bang + 1), colorIdx: tok.colorIdx});
    continue;
   }
  }
  const addr = bang > 0 ? ref.slice(bang + 1) : ref;
  const parsed = parseRangeRef(addr);
  if (!parsed) continue;
  for (const item of expandRange(parsed.start, parsed.end, 200)) {
   if (item.key !== selfKey) sameSet.add(item.key);
  }
 }

 for (const nk of resolveNamedRangeKeys(sheet, raw, selfKey)) {
  sameSet.add(nk);
 }

 return {
  sameSheetKeys: [...sameSet],
  crossSheetRefs,
  tokens
 };
}

/** Bygger dubbelriktad beroendegraf (precedents + dependents) för ett kalkylblad. */
export function buildSheetDependencyGraph(doc, sheetId) {
 const sheet = doc?.sheets?.[sheetId];
 const precedents = new Map();
 const dependents = new Map();
 const crossSheet = new Map();
 const formulaKeys = new Set();
 if (!sheet) return {precedents, dependents, crossSheet, formulaKeys};

 for (const [k, cell] of Object.entries(sheet.cells || {})) {
  if (!String(cell?.raw || '').startsWith('=')) continue;
  const canon = parseCellKey(k)?.key || k;
  formulaKeys.add(canon);
  const res = extractCellPrecedents(doc, sheetId, canon);
  precedents.set(canon, new Set(res.sameSheetKeys));
  if (res.crossSheetRefs.length) crossSheet.set(canon, res.crossSheetRefs);
  for (const srcKey of res.sameSheetKeys) {
   if (!dependents.has(srcKey)) dependents.set(srcKey, new Set());
   dependents.get(srcKey).add(canon);
  }
 }
 return {precedents, dependents, crossSheet, formulaKeys};
}

function labelForInputCell(sheet, key) {
 const p = parseCellKey(key);
 if (!p) return key;
 if (p.col > 0) {
  const left = sheet?.cells?.[`${String.fromCharCode(65 + Math.min(25, p.col - 1))}${p.row + 1}`];
  if (left?.raw && !String(left.raw).startsWith('=')) return `${String(left.raw).slice(0, 28)} (${key})`;
 }
 const colTitle = sheet?.columns?.[String(p.col)]?.title;
 return colTitle ? `${colTitle} · ${key}` : key;
}

/**
 * Spårar hela beroendekedjan (uppströms källor & nedströms konsumenter) runt en cell.
 * Tar fram automatiska `inputCandidates` för Målsökning.
 */
export function traceCellLineage(doc, sheetId, targetKey, {maxDepth = 12} = {}) {
 const canon = parseCellKey(targetKey)?.key || String(targetKey || '').toUpperCase();
 const graph = buildSheetDependencyGraph(doc, sheetId);
 const directPrecedents = [...(graph.precedents.get(canon) || [])];
 const directDependents = [...(graph.dependents.get(canon) || [])];

 const precedents = new Set();
 const upQueue = directPrecedents.map(k => ({key: k, depth: 1}));
 while (upQueue.length) {
  const {key, depth} = upQueue.shift();
  if (precedents.has(key) || key === canon || depth > maxDepth) continue;
  precedents.add(key);
  for (const p of graph.precedents.get(key) || []) {
   if (!precedents.has(p) && p !== canon) upQueue.push({key: p, depth: depth + 1});
  }
 }

 const dependents = new Set();
 const downQueue = directDependents.map(k => ({key: k, depth: 1}));
 while (downQueue.length) {
  const {key, depth} = downQueue.shift();
  if (dependents.has(key) || key === canon || depth > maxDepth) continue;
  dependents.add(key);
  for (const d of graph.dependents.get(key) || []) {
   if (!dependents.has(d) && d !== canon) downQueue.push({key: d, depth: depth + 1});
  }
 }

 const edges = [...directPrecedents.map(from => ({from, to: canon, kind: 'precedent'})), ...directDependents.map(to => ({from: canon, to, kind: 'dependent'}))];

 const sheet = doc?.sheets?.[sheetId];
 const evaluated = doc && sheet ? evaluateSheet(doc, sheetId) : {cells: {}};
 const inputCandidates = [];
 for (const k of precedents) {
  const raw = String(sheet?.cells?.[k]?.raw ?? '');
  if (raw.startsWith('=')) continue;
  const rec = evaluated.cells?.[k];
  if (typeof rec?.numeric === 'number' && Number.isFinite(rec.numeric)) {
   inputCandidates.push({
    key: k,
    label: labelForInputCell(sheet, k),
    value: rec.numeric
   });
  }
 }

 return {
  key: canon,
  directPrecedents,
  precedents: [...precedents],
  directDependents,
  dependents: [...dependents],
  crossSheetRefs: graph.crossSheet.get(canon) || [],
  edges,
  inputCandidates
 };
}

/** Kopplar Concept Graph ("Var används detta?") till en cell eller dess omgivande namngivna område. */
export function getExternalUsageBadges(doc, sheetId, key, externalConsumers = []) {
 if (!Array.isArray(externalConsumers) || !externalConsumers.length) return [];
 const p = parseCellKey(key);
 const canon = p?.key || String(key || '').toUpperCase();
 const sheet = doc?.sheets?.[sheetId];
 const matchingRangeIds = new Set();
 if (sheet && p) {
  for (const nr of Object.values(sheet.namedRanges || {})) {
   const parsed = parseRangeRef(nr?.range || nr?.ref || '', sheet.name);
   if (!parsed) continue;
   if (p.col >= parsed.start.col && p.col <= parsed.end.col && p.row >= parsed.start.row && p.row <= parsed.end.row) {
    matchingRangeIds.add(nr.id);
   }
  }
 }
 return externalConsumers.filter(c => (c?.key === canon && (!c.sheetId || c.sheetId === sheetId)) || (c?.ref?.rangeId && matchingRangeIds.has(c.ref.rangeId)));
}
