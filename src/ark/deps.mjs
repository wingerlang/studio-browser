// Beroendegraf och härledningskedja ("Formula X-Ray" + Goal Seek-kandidater) för Concept | Ark.

import {cellKey, evaluateSheet, extractFormulaRefTokens, expandRange, parseCellKey, parseColumnRangeRef, parseRangeRef} from './formula.mjs';
import {finalizeArkLayerProjection, prepareArkLayerProjection} from '../core/layerSecurity.mjs';
import {expandPrincipalIds} from '../core/security.mjs';
import {projectSheetItemMetaForPrincipal} from './cellSecurityShift.mjs';
import {projectSheetGroupEstimatesForPrincipal} from './groupEstimate.mjs';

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
 for (const [key, entry] of Object.entries(named)) {
  const rangeName = typeof entry === 'string' ? key : String(entry?.name || key || '').trim();
  if (!rangeName) continue;
  const rx = new RegExp(`(^|[^A-Za-z0-9_.])${rangeName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![A-Za-z0-9_(])`, 'i');
  if (!rx.test(formulaRaw)) continue;
  const ref = typeof entry === 'string' ? entry : entry?.range || entry?.ref || '';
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
  if (parsed) {
   for (const item of expandRange(parsed.start, parsed.end, 200)) {
    if (item.key !== selfKey) sameSet.add(item.key);
   }
  } else {
   const colRange = parseColumnRangeRef(addr);
   if (colRange && sheet?.cells) {
    for (const ck of Object.keys(sheet.cells)) {
     const cp = parseCellKey(ck);
     const cr = sheet.cells[ck];
     if (!cp || cp.key === selfKey || !cr || cr.raw === '' || cr.raw === null || cr.raw === undefined) continue;
     if (cp.col >= colRange.col1 && cp.col <= colRange.col2) {
      // Undvik cykler om en nedströms cell i samma kolumn refererar tillbaka till formelcellen
      const cellRaw = String(cr.raw || '');
      if (cellRaw.startsWith('=') && extractFormulaRefTokens(cellRaw).some(t => t.ref.toUpperCase().includes(selfKey))) continue;
      sameSet.add(cp.key);
     }
    }
   }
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

 const chainSet = new Set([canon]);
 const componentQueue = [canon];
 while (componentQueue.length && chainSet.size < 40) {
  const cur = componentQueue.shift();
  for (const nxt of graph.precedents.get(cur) || []) {
   if (!chainSet.has(nxt) && chainSet.size < 40) {
    chainSet.add(nxt);
    componentQueue.push(nxt);
   }
  }
  for (const nxt of graph.dependents.get(cur) || []) {
   if (!chainSet.has(nxt) && chainSet.size < 40) {
    chainSet.add(nxt);
    componentQueue.push(nxt);
   }
  }
 }

 const chainNodes = [...chainSet].sort((a, b) => {
  const pa = parseCellKey(a);
  const pb = parseCellKey(b);
  if (!pa || !pb) return a.localeCompare(b);
  return pa.row - pb.row || pa.col - pb.col;
 });
 const nodeColors = {};
 chainNodes.forEach((k, idx) => {
  nodeColors[k] = idx % 6;
 });

 const nodeRoles = {};
 for (const k of chainNodes) {
  if (k === canon) nodeRoles[k] = 'active';
  else if (precedents.has(k)) nodeRoles[k] = 'precedent';
  else if (dependents.has(k)) nodeRoles[k] = 'dependent';
  else nodeRoles[k] = 'sibling';
 }

 const edgeSeen = new Set();
 const edges = [];
 for (const toKey of chainNodes) {
  for (const fromKey of graph.precedents.get(toKey) || []) {
   if (!chainSet.has(fromKey)) continue;
   const sig = `${fromKey}->${toKey}`;
   if (edgeSeen.has(sig)) continue;
   edgeSeen.add(sig);
   const isDirect = toKey === canon || fromKey === canon;
   const kind = fromKey === canon || dependents.has(fromKey) ? 'dependent' : 'precedent';
   edges.push({
    from: fromKey,
    to: toKey,
    kind,
    direct: isDirect,
    colorIdx: nodeColors[fromKey] ?? 0
   });
  }
 }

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
  chainNodes,
  nodeColors,
  nodeRoles,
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

function normalizeKeySet(keys, defaultSheetId) {
 const out = new Set();
 for (const k of keys || []) {
  const s = String(k ?? '').trim();
  if (!s) continue;
  if (s.includes('!')) {
   const [sid, cell] = s.split('!');
   const canon = parseCellKey(cell)?.key || cell.toUpperCase();
   out.add(`${sid}!${canon}`);
  } else {
   const canon = parseCellKey(s)?.key || s.toUpperCase();
   out.add(`${defaultSheetId}!${canon}`);
  }
 }
 return out;
}

function normalizeSecurityRecord(raw) {
 if (!raw || typeof raw !== 'object') return null;
 const labels = Array.isArray(raw.labels) ? [...new Set(raw.labels.map(v => String(v ?? '').trim()).filter(Boolean))] : [];
 const rules = Array.isArray(raw.rules)
  ? raw.rules
     .filter(r => r && r.principalId)
     .map(r => ({
      principalId: String(r.principalId).trim(),
      effect: r.effect === 'DENY' ? 'DENY' : 'ALLOW',
      actions: Array.isArray(r.actions) ? [...new Set(r.actions.map(a => String(a).trim()))] : ['READ']
     }))
  : [];
 return {
  labels,
  rules,
  inheritParent: raw.inheritParent !== false,
  denyMode: raw.denyMode === 'invisible' ? 'invisible' : 'redacted'
 };
}

/**
 * Sprider säkerhetsetiketter och taint transitivt från skyddade indataceller till beroende formler
 * (t.ex. `SUM(C1:C9)` eller kedjade formler), men stannar vid celler i `declassifiedKeys`.
 * @param {Record<string, any>} doc
 * @param {string} sheetId
 * @param {Record<string, { labels?: string[], rules?: any[], inheritParent?: boolean, denyMode?: 'invisible' | 'redacted' }>} [cellSecurityByKey]
 * @param {{ declassifiedKeys?: Iterable<string> }} [opts]
 */
export function computeFormulaTaint(doc, sheetId, cellSecurityByKey = {}, {declassifiedKeys = new Set()} = {}) {
 const sheets = doc?.sheets || {};
 const declassified = normalizeKeySet(declassifiedKeys, sheetId);

 const sheetNameToId = new Map();
 for (const [sid, sh] of Object.entries(sheets)) {
  sheetNameToId.set(String(sid).toLowerCase(), sid);
  if (sh?.name) sheetNameToId.set(String(sh.name).trim().toLowerCase(), sid);
 }

 const graphs = new Map();
 const relevantCellsBySheet = new Map();
 for (const [sid, sh] of Object.entries(sheets)) {
  graphs.set(sid, buildSheetDependencyGraph(doc, sid));
  const coordMap = new Map();
  for (const rawK of Object.keys(sh?.cells || {})) {
   const parsed = parseCellKey(rawK);
   if (parsed) coordMap.set(parsed.key, parsed);
  }
  relevantCellsBySheet.set(sid, coordMap);
 }
 for (const rawK of Object.keys(cellSecurityByKey || {})) {
  const bang = rawK.indexOf('!');
  const targetSid = bang > 0 ? rawK.slice(0, bang) : sheetId;
  const cellPart = bang > 0 ? rawK.slice(bang + 1) : rawK;
  const parsed = parseCellKey(cellPart);
  if (!parsed || !relevantCellsBySheet.has(targetSid)) continue;
  relevantCellsBySheet.get(targetSid).set(parsed.key, parsed);
 }

 function pushBoxDeps(targetSid, c1, c2, r1, r2, selfSid, selfKey, pushDep) {
  const coordMap = relevantCellsBySheet.get(targetSid);
  if (!coordMap) return;
  const minC = Math.min(c1, c2);
  const maxC = Math.max(c1, c2);
  const minR = Math.min(r1, r2);
  const maxR = Math.max(r1, r2);
  for (const [itemKey, p] of coordMap.entries()) {
   if (p.col < minC || p.col > maxC || p.row < minR || p.row > maxR) continue;
   if (targetSid === selfSid && itemKey === selfKey) continue;
   pushDep(targetSid, itemKey);
  }
 }

 function ownSecurityFor(sid, canon) {
  const full = `${sid}!${canon}`;
  const raw = cellSecurityByKey[full] ?? (sid === sheetId ? cellSecurityByKey[canon] : null);
  return normalizeSecurityRecord(raw);
 }

 function precedentsFor(sid, canon) {
  const g = graphs.get(sid);
  if (!g) return [];
  const out = [];
  const seen = new Set();
  const pushDep = (depSid, depKey) => {
   const k = `${depSid}!${depKey}`;
   if (seen.has(k)) return;
   seen.add(k);
   out.push({sid: depSid, key: depKey});
  };
  for (const k of g.precedents.get(canon) || []) {
   pushDep(sid, k);
  }
  // Fullständig områdestäckning (utan 200-cellers begränsning) för både samma blad och korsblad
  const rawFormula = String(sheets[sid]?.cells?.[canon]?.raw ?? '');
  if (rawFormula.startsWith('=')) {
   for (const tok of extractFormulaRefTokens(rawFormula)) {
    const ref = tok.ref;
    const bang = ref.lastIndexOf('!');
    let targetSid = sid;
    let addr = ref;
    if (bang > 0) {
     const prefix = cleanSheetToken(ref.slice(0, bang));
     const isSameSheet = prefix.toLowerCase() === String(sheets[sid]?.name || '').toLowerCase() || prefix === sid;
     if (!isSameSheet) {
      targetSid = sheetNameToId.get(prefix.trim().toLowerCase()) || '';
      if (!targetSid) continue;
     }
     addr = ref.slice(bang + 1);
    }
    const parsedRange = parseRangeRef(addr);
    if (parsedRange) {
     pushBoxDeps(targetSid, parsedRange.start.col, parsedRange.end.col, parsedRange.start.row, parsedRange.end.row, sid, canon, pushDep);
    } else {
     const colRange = parseColumnRangeRef(addr);
     if (colRange) {
      pushBoxDeps(targetSid, colRange.col1, colRange.col2, 0, Number.MAX_SAFE_INTEGER, sid, canon, pushDep);
     }
    }
   }
   // Korsblads- och lokalblads-namedRanges (matchar explicit entry.name + entry.range utan 200-cellgräns)
   for (const [nrSid, nrSheet] of Object.entries(sheets)) {
    for (const [nrKey, entry] of Object.entries(nrSheet?.namedRanges || {})) {
     const rangeName = typeof entry === 'string' ? nrKey : String(entry?.name || nrKey || '').trim();
     if (!rangeName) continue;
     const rx = new RegExp(`(^|[^A-Za-z0-9_.])${rangeName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![A-Za-z0-9_(])`, 'i');
     if (!rx.test(rawFormula)) continue;
     const refStr = typeof entry === 'string' ? entry : entry?.range || entry?.ref || '';
     const parsedRange = parseRangeRef(refStr);
     if (parsedRange) {
      const targetSid = parsedRange.sheetName ? sheetNameToId.get(String(parsedRange.sheetName).trim().toLowerCase()) || nrSid : nrSid;
      pushBoxDeps(targetSid, parsedRange.start.col, parsedRange.end.col, parsedRange.start.row, parsedRange.end.row, sid, canon, pushDep);
      continue;
     }
     const colRange = parseColumnRangeRef(refStr);
     if (colRange) {
      const targetSid = colRange.sheetName ? sheetNameToId.get(String(colRange.sheetName).trim().toLowerCase()) || nrSid : nrSid;
      pushBoxDeps(targetSid, colRange.col1, colRange.col2, 0, Number.MAX_SAFE_INTEGER, sid, canon, pushDep);
     }
    }
   }
  }
  return out;
 }

 const memo = new Map();
 const visiting = new Set();

 function resolveCellTaint(sid, key) {
  const canon = parseCellKey(key)?.key || String(key).toUpperCase();
  const full = `${sid}!${canon}`;
  if (memo.has(full)) return memo.get(full);

  const own = ownSecurityFor(sid, canon);
  const isDeclassified = declassified.has(full);
  const labelSet = new Set(own?.labels || []);
  const ruleList = [...(own?.rules || [])];
  const taintedByKeys = new Set();
  const requiredSources = [];
  if (own && (own.inheritParent === false || own.rules.length > 0 || own.labels.length > 0)) {
   requiredSources.push({inheritParent: own.inheritParent, rules: own.rules});
  }
  let inheritParent = own ? own.inheritParent : true;
  let denyMode = own?.denyMode || 'redacted';

  if (visiting.has(full)) {
   return {
    key: canon,
    fullKey: full,
    labels: [...labelSet],
    rules: ruleList,
    requiredSources,
    inheritParent,
    taintedByKeys: [],
    denyMode,
    declassified: isDeclassified
   };
  }

  if (!isDeclassified) {
   visiting.add(full);
   for (const dep of precedentsFor(sid, canon)) {
    const depTaint = resolveCellTaint(dep.sid, dep.key);
    if (depTaint.labels.length > 0 || depTaint.rules.length > 0 || depTaint.taintedByKeys.length > 0 || depTaint.inheritParent === false) {
     taintedByKeys.add(dep.sid === sheetId ? dep.key : depTaint.fullKey);
     for (const k of depTaint.taintedByKeys) taintedByKeys.add(k);
     for (const l of depTaint.labels) labelSet.add(l);
     for (const r of depTaint.rules) {
      if (r.effect === 'DENY') ruleList.push(r);
     }
     for (const src of depTaint.requiredSources || []) {
      requiredSources.push(src);
     }
     if (depTaint.inheritParent === false) inheritParent = false;
     if (depTaint.denyMode === 'invisible') denyMode = 'invisible';
    }
   }
   visiting.delete(full);
  }

  const record = {
   key: canon,
   fullKey: full,
   labels: [...labelSet],
   rules: ruleList,
   requiredSources,
   inheritParent,
   taintedByKeys: [...taintedByKeys],
   denyMode,
   declassified: isDeclassified
  };
  memo.set(full, record);
  return record;
 }

 const byKey = {};
 const taintedKeys = new Set();
 const sheet = sheets[sheetId];
 if (sheet) {
  const keysToCheck = new Set(Object.keys(sheet.cells || {}).map(k => parseCellKey(k)?.key || k.toUpperCase()));
  for (const rawK of Object.keys(cellSecurityByKey)) {
   if (!rawK.includes('!')) {
    keysToCheck.add(parseCellKey(rawK)?.key || rawK.toUpperCase());
   } else if (rawK.startsWith(`${sheetId}!`)) {
    const c = rawK.slice(sheetId.length + 1);
    keysToCheck.add(parseCellKey(c)?.key || c.toUpperCase());
   }
  }
  for (const key of keysToCheck) {
   const rec = resolveCellTaint(sheetId, key);
   if (rec.labels.length > 0 || rec.rules.length > 0 || rec.taintedByKeys.length > 0 || rec.inheritParent === false || rec.declassified) {
    byKey[key] = rec;
    if (rec.taintedByKeys.length > 0 && !rec.declassified) {
     taintedKeys.add(key);
    }
   }
  }
 }

 return {byKey, taintedKeys};
}

/**
 * Evaluerar ett Ark-blad på servern och projicerar celler + lagerskydd för `principalId` med formel-taint.
 * @param {Record<string, any>} doc
 * @param {string} sheetId
 * @param {string} principalId
 * @param {Record<string, any>} [cellSecurityByKey]
 * @param {{ directory?: any, labelRegistry?: any, declassifiedKeys?: Iterable<string>, sheetAccessAllowed?: boolean, audienceView?: boolean, placeId?: string | null, parentPlaceIds?: string[], resolver?: any }} [opts]
 */
export function projectArkSheetForPrincipal(doc, sheetId, principalId, cellSecurityByKey = {}, opts = {}) {
 const {directory = null, labelRegistry = null, declassifiedKeys = new Set(), sheetAccessAllowed = true} = opts || {};
 const evaluated = evaluateSheet(doc, sheetId);
 const prepared = prepareArkLayerProjection(doc, sheetId, principalId, cellSecurityByKey, opts);
 const effSec = prepared.effectiveCellSecurity;
 const taint = computeFormulaTaint(doc, sheetId, effSec, {declassifiedKeys});
 const expanded = expandPrincipalIds(directory, principalId);
 const projectedCells = {};

 function cellAllowed(secRec) {
  if (!secRec) return Boolean(sheetAccessAllowed);
  const rules = secRec.rules || [];
  const labels = secRec.labels || [];

  const ruleMatches = r => expanded.has(r.principalId) && (r.actions.includes('READ') || r.actions.includes('*'));

  // 1. Explicit DENY vinner alltid
  if (rules.some(r => r.effect === 'DENY' && ruleMatches(r))) {
   return false;
  }
  if (labelRegistry) {
   for (const lblId of labels) {
    const def = labelRegistry.labels.get(lblId);
    if (!def) continue;
    if (def.rules.some(r => r.effect === 'DENY' && ruleMatches(r))) return false;
   }
   for (const lblId of labels) {
    const def = labelRegistry.labels.get(lblId);
    if (!def || !def.restricted) continue;
    if (!def.rules.some(r => r.effect === 'ALLOW' && ruleMatches(r))) return false;
   }
  }

  // 2. Varje skyddad källa med inheritParent:false kräver egen ALLOW i sina regler
  for (const src of secRec.requiredSources || []) {
   if (src.rules?.some(r => r.effect === 'DENY' && ruleMatches(r))) return false;
   if (src.inheritParent === false) {
    if (!src.rules?.some(r => r.effect === 'ALLOW' && ruleMatches(r))) return false;
   }
  }

  // 3. Blad- eller cellnivå-ALLOW krävs när inheritParent !== false
  if (secRec.inheritParent === false) {
   return (secRec.requiredSources || []).length > 0;
  }
  if (sheetAccessAllowed) return true;
  return rules.some(r => r.effect === 'ALLOW' && ruleMatches(r));
 }

 for (const [key, cell] of Object.entries(evaluated.cells || {})) {
  const secRec = taint.byKey[key] || null;
  if (!secRec || (secRec.labels.length === 0 && secRec.rules.length === 0 && secRec.taintedByKeys.length === 0 && secRec.inheritParent !== false)) {
   if (sheetAccessAllowed) {
    projectedCells[key] = {...cell, redacted: false};
   }
   continue;
  }

  if (cellAllowed(secRec)) {
   projectedCells[key] = {
    ...cell,
    redacted: false,
    taintedByKeys: secRec.taintedByKeys,
    declassified: secRec.declassified
   };
   continue;
  }

  let denyMode = secRec.denyMode || 'redacted';
  if (labelRegistry) {
   for (const lblId of secRec.labels || []) {
    if (labelRegistry.labels.get(lblId)?.defaultDenyMode === 'invisible') {
     denyMode = 'invisible';
    }
   }
  }

  if (denyMode === 'invisible') {
   continue;
  }

  projectedCells[key] = {
   raw: null,
   value: null,
   display: '🔒',
   error: null,
   numeric: null,
   isFormula: false,
   redacted: true,
   labelHint: secRec.labels[0] ?? null
  };
 }

 const isKeyAllowed = rawKey => {
  const s = String(rawKey ?? '').trim();
  const bang = s.indexOf('!');
  if (bang > 0 && s.slice(0, bang) !== sheetId) return false;
  const cellPart = bang > 0 ? s.slice(bang + 1) : s;
  const canon = parseCellKey(cellPart)?.key || cellPart.toUpperCase();
  const secRec = taint.byKey[canon] || null;
  if (!secRec || (secRec.labels.length === 0 && secRec.rules.length === 0 && secRec.taintedByKeys.length === 0 && secRec.inheritParent !== false)) {
   return Boolean(sheetAccessAllowed);
  }
  return cellAllowed(secRec);
 };

 const rawSheet = doc?.sheets?.[sheetId];
 const projectedCellHistory = {};
 for (const [k, list] of Object.entries(rawSheet?.cellHistory || {})) {
  const canon = parseCellKey(k)?.key || k.toUpperCase();
  if (isKeyAllowed(canon)) projectedCellHistory[canon] = Array.isArray(list) ? list.map(entry => ({...entry})) : list;
 }
 const projectedCellSecurity = {};
 for (const [k, rec] of Object.entries(rawSheet?.cellSecurity || {})) {
  if (isKeyAllowed(k)) projectedCellSecurity[k] = structuredClone(rec);
 }
 const projectedDeclassifiedKeys = Array.isArray(rawSheet?.declassifiedKeys) ? rawSheet.declassifiedKeys.filter(k => isKeyAllowed(k)) : [];
 const projectedScenarios = Array.isArray(rawSheet?.scenarios)
  ? rawSheet.scenarios.map(sc => {
     if (!sc?.overrides || typeof sc.overrides !== 'object') return sc;
     const nextOverrides = {};
     for (const [k, v] of Object.entries(sc.overrides)) if (isKeyAllowed(k)) nextOverrides[k] = v;
     return {...sc, overrides: nextOverrides};
    })
  : undefined;
 const {cellMeta: projectedCellMeta, rowMeta: projectedRowMeta} = projectSheetItemMetaForPrincipal(rawSheet, taint.byKey, isKeyAllowed, sheetAccessAllowed);
 const projectedGroupEstimates = projectSheetGroupEstimatesForPrincipal(rawSheet, doc?.facilitate, isKeyAllowed, principalId, projectedCells);
 return finalizeArkLayerProjection(
  rawSheet,
  {
   id: evaluated.id,
   name: evaluated.name,
   cells: projectedCells,
   taintedKeys: [...taint.taintedKeys].filter(k => Boolean(projectedCells[k]) && !projectedCells[k].redacted),
   cellHistory: projectedCellHistory,
   cellSecurity: projectedCellSecurity,
   declassifiedKeys: projectedDeclassifiedKeys,
   ...(projectedScenarios !== undefined ? {scenarios: projectedScenarios} : {}),
   ...(projectedCellMeta !== undefined ? {cellMeta: projectedCellMeta} : {}),
   ...(projectedRowMeta !== undefined ? {rowMeta: projectedRowMeta} : {}),
   ...(projectedGroupEstimates !== undefined ? {groupEstimates: projectedGroupEstimates} : {})
  },
  prepared
 );
}

/**
 * Beräknar riktade impuls-kanter nedströms när en eller flera celler ändras
 * (för live animerad spänningsimpuls längs beroendepilar, inkl. transitiva kedjor som A1 -> B2 -> C3).
 */
export function computeImpulseEdges(doc, sheetId, changedKeys = [], prevEvalCells = null, nextEvalCells = null, {maxDepth = 24, maxEdges = 200} = {}) {
 const sheet = doc?.sheets?.[sheetId];
 if (!sheet) return {sourceKeys: [], targetKeys: [], edges: []};
 const normalizedStarts = [];
 const seenStarts = new Set();
 for (const k of Array.isArray(changedKeys) ? changedKeys : []) {
  const canon = parseCellKey(k)?.key;
  if (!canon || seenStarts.has(canon) || sheet.cells?.[canon]?.redacted) continue;
  seenStarts.add(canon);
  normalizedStarts.push(canon);
 }
 if (!normalizedStarts.length) return {sourceKeys: [], targetKeys: [], edges: []};

 const graph = buildSheetDependencyGraph(doc, sheetId);
 const edges = [];
 const seenEdges = new Set();
 const visited = new Set(normalizedStarts);
 const targetSet = new Set();
 const queue = normalizedStarts.map(key => ({key, depth: 0}));

 while (queue.length && edges.length < maxEdges) {
  const {key, depth} = queue.shift();
  if (depth >= maxDepth) continue;
  const deps = [...(graph.dependents.get(key) || [])];
  for (const depKey of deps) {
   if (sheet.cells?.[depKey]?.redacted) continue;
   const sig = `${key}->${depKey}`;
   if (!seenEdges.has(sig)) {
    seenEdges.add(sig);
    const prevRec = prevEvalCells?.[depKey];
    const nextRec = nextEvalCells?.[depKey];
    const changed = !prevEvalCells || !nextEvalCells || prevRec?.display !== nextRec?.display || prevRec?.value !== nextRec?.value;
    edges.push({from: key, to: depKey, depth, changed});
    targetSet.add(depKey);
    if (edges.length >= maxEdges) break;
   }
   if (!visited.has(depKey)) {
    visited.add(depKey);
    queue.push({key: depKey, depth: depth + 1});
   }
  }
 }

 return {
  sourceKeys: normalizedStarts,
  targetKeys: [...targetSet],
  edges
 };
}

/**
 * Inspekterar målceller framåt innan mönsterfyllning appliceras:
 * upptäcker ev. lucka fram till befintliga data (t.ex. 1, 2, 4, 8, <lucka>, <lucka>, 128)
 * samt hur många celler som annars skulle skrivas över med +defaultCount.
 */
export function inspectPatternFillAhead(sheet, evalCells = {}, bounds, pat, {defaultCount = 5, maxScan = 50} = {}) {
 if (!sheet || !pat || !bounds) {
  return {
   gapCount: null,
   hasDataAhead: false,
   blockerKey: '',
   blockerRaw: '',
   overwriteKeys: [],
   wouldOverwriteCount: 0,
   safeCount: defaultCount,
   needsConfirmation: false
  };
 }

 const fullOp = pat.toBatchOps({count: maxScan, asFormula: false, sheetId: sheet.id});
 const changes = Array.isArray(fullOp?.changes) ? fullOp.changes : [];
 if (!changes.length) {
  return {
   gapCount: null,
   hasDataAhead: false,
   blockerKey: '',
   blockerRaw: '',
   overwriteKeys: [],
   wouldOverwriteCount: 0,
   safeCount: defaultCount,
   needsConfirmation: false
  };
 }

 const {c1, r2} = bounds;
 let steps = [];
 if (pat.scope === '1d') {
  for (let s = 0; s < maxScan; s++) {
   const ch = changes[s];
   if (ch) steps.push([ch]);
  }
 } else {
  const byRow = new Map();
  for (const ch of changes) {
   const m = String(ch.key || '').match(/(\d+)$/);
   const rowNum = m ? Number(m[1]) : 0;
   if (!byRow.has(rowNum)) byRow.set(rowNum, []);
   byRow.get(rowNum).push(ch);
  }
  steps = [...byRow.values()];
 }

 let gapCount = null;
 let blockerKey = '';
 let blockerRaw = '';
 const overwriteKeys = [];

 for (let sIdx = 0; sIdx < steps.length; sIdx++) {
  const stepChanges = steps[sIdx];
  for (const ch of stepChanges) {
   const raw = String(sheet.cells?.[ch.key]?.raw ?? '').trim();
   if (raw !== '') {
    if (!blockerKey) {
     blockerKey = ch.key;
     blockerRaw = String(evalCells?.[ch.key]?.display ?? raw);
     gapCount = sIdx;
    }
    if (sIdx < defaultCount) {
     overwriteKeys.push({key: ch.key, raw});
    }
   }
  }
 }

 const hasDataAhead = gapCount !== null;
 const wouldOverwriteCount = overwriteKeys.length;
 const safeCount = hasDataAhead ? gapCount : defaultCount;

 return {
  gapCount,
  hasDataAhead,
  blockerKey,
  blockerRaw,
  overwriteKeys,
  wouldOverwriteCount,
  safeCount,
  needsConfirmation: wouldOverwriteCount > 0,
  targetStartKey: changes[0]?.key || cellKey(c1, r2 + 1)
 };
}

/**
 * Avgör om piltangenter i en formeleditor just nu kan peka/välja en cellreferens
 * (t.ex. direkt efter `=`, operator, `;`, `,`, `(` eller medan en pilvald referens redan är aktiv).
 * När `editMode` är aktivt eller markören står direkt före en befintlig identifierare/referens får piltangenterna flytta textmarkören fritt.
 */
export function canArrowPickFormulaRef(value, cursorPos, hasActivePick = false, {editMode = false} = {}) {
 const raw = String(value ?? '');
 if (!raw.startsWith('=')) return false;
 if (hasActivePick) return true;
 if (editMode) return false;
 const pos = Number.isInteger(cursorPos) ? Math.max(0, Math.min(raw.length, cursorPos)) : raw.length;
 const before = raw.slice(0, pos);
 const afterTrim = raw.slice(pos).trimStart();
 if (afterTrim && /^[A-Za-zÅÄÖåäö0-9_$("']/.test(afterTrim)) return false;
 return /[=(;,+\-*/^&<>:]\s*$/.test(before);
}

/**
 * Beräknar böjda Bézier-banor för spårpilar och impulser så att parallella/kollinjära
 * pilar längs samma rad eller kolumn böjer runt varandra med egna spår (lanes) utan att klippas under rubriken.
 */
export function computeRoutedArrowPaths(edges, boxes, {colHdrH = 28, rowHdrW = 44, width = 1200, height = 800} = {}) {
 if (!Array.isArray(edges) || !edges.length || !boxes) return [];
 const getBox = key => (boxes instanceof Map ? boxes.get(key) : boxes[key]);

 const valid = [];
 for (const edge of edges) {
  if (!edge?.from || !edge?.to || edge.from === edge.to) continue;
  const b1 = getBox(edge.from);
  const b2 = getBox(edge.to);
  if (!b1 || !b2) continue;
  const dx = b2.cx - b1.cx;
  const dy = b2.cy - b1.cy;
  const isHorizontal = Math.abs(dx) >= Math.abs(dy) * 0.65;
  const dist = Math.hypot(dx, dy);
  let corridor;
  if (isHorizontal && Math.abs(b1.cy - b2.cy) <= 18) {
   corridor = `H:${Math.round((b1.cy + b2.cy) / 2 / 18)}`;
  } else if (!isHorizontal && Math.abs(b1.cx - b2.cx) <= 26) {
   corridor = `V:${Math.round((b1.cx + b2.cx) / 2 / 26)}`;
  } else {
   const pair = edge.from < edge.to ? `${edge.from}|${edge.to}` : `${edge.to}|${edge.from}`;
   corridor = `D:${pair}`;
  }
  const interval = isHorizontal
   ? [Math.min(b1.cx, b2.cx) + 4, Math.max(b1.cx, b2.cx) - 4]
   : Math.abs(b1.cx - b2.cx) <= 26
     ? [Math.min(b1.cy, b2.cy) + 4, Math.max(b1.cy, b2.cy) - 4]
     : [0, 1];
  valid.push({edge, b1, b2, dx, dy, dist, isHorizontal, corridor, interval, lane: 0});
 }

 const groups = new Map();
 for (const item of valid) {
  if (!groups.has(item.corridor)) groups.set(item.corridor, []);
  groups.get(item.corridor).push(item);
 }

 const byEdge = new Map();
 for (const items of groups.values()) {
  items.sort((a, b) => a.dist - b.dist || String(a.edge.from).localeCompare(String(b.edge.from)) || String(a.edge.to).localeCompare(String(b.edge.to)));
  const laneIntervals = [];
  for (const item of items) {
   const [i0, i1] = item.interval;
   let lane = 0;
   while (lane < laneIntervals.length) {
    const conflicts = laneIntervals[lane].some(([a0, a1]) => a0 < i1 && i0 < a1);
    if (!conflicts) break;
    lane++;
   }
   if (!laneIntervals[lane]) laneIntervals[lane] = [];
   laneIntervals[lane].push([i0, i1]);
   item.lane = lane;
   byEdge.set(item.edge, item);
  }
 }

 const endpointUse = new Map();
 const nextEndOffset = (key, side) => {
  const k = `${key}:${side}`;
  const idx = endpointUse.get(k) || 0;
  endpointUse.set(k, idx + 1);
  if (idx === 0) return 0;
  const ring = Math.ceil(idx / 2);
  return (idx % 2 === 1 ? 1 : -1) * Math.min(8, ring * 4);
 };

 const minSafeY = colHdrH + 14;
 const pad = 4;
 const out = [];

 for (const item of valid) {
  const {edge, b1, b2, dx, dy, isHorizontal, lane} = item;
  let p1;
  let p2;
  let mx;
  let my;

  if (isHorizontal) {
   const fromSide = dx >= 0 ? 'R' : 'L';
   const toSide = dx >= 0 ? 'L' : 'R';
   const baseY1 = b1.cy + nextEndOffset(edge.from, fromSide);
   const baseY2 = b2.cy + nextEndOffset(edge.to, toSide);
   p1 = {x: dx >= 0 ? b1.right - pad : b1.left + pad, y: Math.max(b1.top + 3, Math.min(b1.bottom - 3, baseY1))};
   p2 = {x: dx >= 0 ? b2.left + pad : b2.right - pad, y: Math.max(b2.top + 3, Math.min(b2.bottom - 3, baseY2))};

   const baseBulge = Math.max(20, Math.abs(dx) * 0.16);
   const canBendUpBase = Math.min(p1.y, p2.y) - baseBulge >= minSafeY;
   const ring = Math.floor(lane / 2);
   const prefersUp = canBendUpBase && lane % 2 === 0;
   const upBulge = baseBulge + ring * 18;
   const downBulge = canBendUpBase ? baseBulge + 4 + ring * 18 : baseBulge + lane * 18;

   if (prefersUp && Math.min(p1.y, p2.y) - upBulge >= minSafeY) {
    my = Math.min(p1.y, p2.y) - upBulge;
    p1.y = Math.max(b1.top + 3, p1.y - Math.min(5, 2 + lane));
    p2.y = Math.max(b2.top + 3, p2.y - Math.min(5, 2 + lane));
   } else {
    my = Math.max(p1.y, p2.y) + downBulge;
    p1.y = Math.min(b1.bottom - 3, p1.y + Math.min(6, 3 + lane));
    p2.y = Math.min(b2.bottom - 3, p2.y + Math.min(6, 3 + lane));
   }
   mx = (p1.x + p2.x) / 2;
  } else {
   const fromSide = dy >= 0 ? 'B' : 'T';
   const toSide = dy >= 0 ? 'T' : 'B';
   const baseX1 = b1.cx + nextEndOffset(edge.from, fromSide);
   const baseX2 = b2.cx + nextEndOffset(edge.to, toSide);
   p1 = {x: Math.max(b1.left + 6, Math.min(b1.right - 6, baseX1)), y: dy >= 0 ? b1.bottom - pad : b1.top + pad};
   p2 = {x: Math.max(b2.left + 6, Math.min(b2.right - 6, baseX2)), y: dy >= 0 ? b2.top + pad : b2.bottom - pad};

   const baseBulge = Math.max(22, Math.abs(dy) * 0.16);
   const ring = Math.floor(lane / 2);
   const bulge = baseBulge + ring * 18;
   const rightX = Math.max(p1.x, p2.x) + bulge;
   const leftX = Math.min(p1.x, p2.x) - bulge;
   const canRight = rightX <= width - 14;
   const canLeft = leftX >= rowHdrW + 14;

   if (lane % 2 === 0) {
    mx = canRight ? rightX : Math.max(rowHdrW + 10, leftX);
   } else {
    mx = canLeft ? leftX : Math.min(width - 10, rightX);
   }
   my = (p1.y + p2.y) / 2;
  }

  mx = Math.max(rowHdrW + 10, Math.min(width - 10, mx));
  my = Math.max(minSafeY, Math.min(height - 10, my));

  const d = `M ${p1.x.toFixed(1)} ${p1.y.toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  out.push({edge, p1, p2, mx, my, lane, d});
 }

 return out;
}
