// Lagersäkerhet (kolumn-, rad-, sid-, slide- och blocklager), Audience View, formel-taint och write-safe merge (`T-1835`).
// Ren webbläsarkompatibel ESM utan `node:*`-beroenden (< 500 rader, 0 `any`).

import {colLabelToIndex, parseCellKey} from '../ark/formulaRanges.mjs';
import {canViewerSeeDepthTier} from './entityLensHelpers.mjs';
import {mergeTopLevelArkSecurityState} from './scenarioProjection.mjs';
import {expandPrincipalIds} from './securityAccess.mjs';

export function normalizeColumnSecurityKey(rawKey) {
 if (typeof rawKey === 'number') return Number.isInteger(rawKey) && rawKey >= 0 ? rawKey : -1;
 const s = String(rawKey ?? '').trim();
 if (!s) return -1;
 if (/^\d+$/.test(s)) return Number(s);
 if (/^[A-Za-z]{1,4}$/.test(s)) return colLabelToIndex(s);
 return -1;
}

export function normalizeRowSecurityKey(rawKey) {
 if (typeof rawKey === 'number') return Number.isInteger(rawKey) && rawKey >= 0 ? rawKey : -1;
 const s = String(rawKey ?? '').trim();
 return /^\d+$/.test(s) ? Number(s) : -1;
}

function evalRuleWithAudience(rule, ctx, audienceOverride) {
 if (!rule || typeof rule !== 'object') return true;
 const effAudience = audienceOverride !== undefined ? Boolean(audienceOverride) : Boolean(ctx?.audienceView);
 if (rule.depthTier !== undefined && rule.depthTier !== null && rule.depthTier !== '') {
  if (!canViewerSeeDepthTier(String(rule.depthTier), {...ctx, audienceView: effAudience})) return false;
 }
 const labels = Array.isArray(rule.labels) ? rule.labels : [];
 const rules = Array.isArray(rule.rules) ? rule.rules : [];
 const hasCustomGuard = rule.inheritParent === false || labels.length > 0 || rules.length > 0;
 if (hasCustomGuard && effAudience) return false;
 const viewer = String(ctx?.viewerPrincipalId || '').trim();
 const expanded = expandPrincipalIds(ctx?.directory || null, viewer);
 const matchesRule = r => expanded.has(r.principalId) && (Array.isArray(r.actions) ? r.actions.includes('READ') || r.actions.includes('*') : true);
 if (rules.some(r => r?.effect === 'DENY' && matchesRule(r))) return false;
 if (ctx?.labelRegistry?.labels) {
  for (const lblId of labels) {
   const def = ctx.labelRegistry.labels.get(lblId);
   if (!def) continue;
   if (def.rules?.some(r => r.effect === 'DENY' && matchesRule(r))) return false;
   if (def.restricted && !def.rules?.some(r => r.effect === 'ALLOW' && matchesRule(r))) return false;
  }
 }
 if (rule.inheritParent === false) {
  const ownAllow = rules.some(r => r?.effect === 'ALLOW' && matchesRule(r));
  const lblAllow = Boolean(
   ctx?.labelRegistry?.labels && labels.some(id => ctx.labelRegistry.labels.get(id)?.rules?.some(r => r.effect === 'ALLOW' && matchesRule(r)))
  );
  if (!ownAllow && !lblAllow) return false;
 } else if (rules.some(r => r?.effect === 'ALLOW') && !rule.depthTier) {
  if (!rules.some(r => r?.effect === 'ALLOW' && matchesRule(r))) return false;
 }
 return true;
}

/** @param {import('../types/core.d.mts').LayerSecurityRule | null | undefined} rule */
export function evaluateLayerRule(rule, ctx = {}) {
 return evalRuleWithAudience(rule, ctx, undefined);
}

/** @param {import('../types/core.d.mts').LayerSecurityRule | null | undefined} rule */
export function wouldLayerBeVisibleWithoutAudience(rule, ctx = {}) {
 return Boolean(ctx?.audienceView) && !evalRuleWithAudience(rule, ctx, true) && evalRuleWithAudience(rule, ctx, false);
}

function mergeCellSecEntry(target, rule, principalId, allowed, audienceView) {
 const labels = [...new Set([...(target?.labels || []), ...(Array.isArray(rule.labels) ? rule.labels : [])])];
 const rules = [...(target?.rules || []), ...(Array.isArray(rule.rules) ? rule.rules : [])];
 if (!allowed) rules.push({principalId: principalId || '*', effect: 'DENY', actions: ['READ']});
 let denyMode = target?.denyMode || 'redacted';
 if (audienceView || rule.denyMode === 'invisible') denyMode = 'invisible';
 else if (rule.denyMode === 'redacted' && denyMode !== 'invisible') denyMode = 'redacted';
 return {labels, rules, inheritParent: allowed ? target?.inheritParent !== false && rule.inheritParent !== false : false, denyMode};
}

/** Förbereder effektiv cellSecurity & kolumn-/rad-skydd inför `computeFormulaTaint` / `projectArkSheetForPrincipal`. */
export function prepareArkLayerProjection(doc, sheetId, principalId, baseCellSecurity = {}, opts = {}) {
 const rawSheet = doc?.sheets?.[sheetId] || {};
 const audienceView = Boolean(opts?.audienceView);
 const layerCtx = {
  viewerPrincipalId: principalId,
  directory: opts?.directory || null,
  labelRegistry: opts?.labelRegistry || null,
  placeId: opts?.placeId ?? null,
  parentPlaceIds: Array.isArray(opts?.parentPlaceIds) ? opts.parentPlaceIds : [],
  resolver: opts?.resolver || null,
  audienceView
 };
 const colRules = new Map();
 const hiddenColumns = new Set();
 const invisibleColumns = new Set();
 let hiddenByAudienceCount = 0;

 for (const [rawCol, rule] of Object.entries(rawSheet.columnSecurity || {})) {
  const colIdx = normalizeColumnSecurityKey(rawCol);
  if (colIdx < 0 || !rule || typeof rule !== 'object') continue;
  const allowed = evaluateLayerRule(rule, layerCtx);
  colRules.set(colIdx, {rawKey: rawCol, colIdx, rule, allowed});
  if (!allowed) {
   hiddenColumns.add(colIdx);
   if (audienceView || rule.denyMode === 'invisible') invisibleColumns.add(colIdx);
   if (wouldLayerBeVisibleWithoutAudience(rule, layerCtx)) hiddenByAudienceCount += 1;
  }
 }

 const rowRules = new Map();
 const hiddenRows = new Set();
 for (const [rawRow, rule] of Object.entries(rawSheet.rowSecurity || {})) {
  const rowIdx = normalizeRowSecurityKey(rawRow);
  if (rowIdx < 0 || !rule || typeof rule !== 'object') continue;
  const allowed = evaluateLayerRule(rule, layerCtx);
  rowRules.set(rowIdx, {rawKey: rawRow, rowIdx, rule, allowed});
  if (!allowed) {
   hiddenRows.add(rowIdx);
   if (wouldLayerBeVisibleWithoutAudience(rule, layerCtx)) hiddenByAudienceCount += 1;
  }
 }

 const effectiveCellSecurity = {...(baseCellSecurity || {})};
 const allKeys = new Set([
  ...Object.keys(rawSheet.cells || {}),
  ...Object.keys(baseCellSecurity || {}),
  ...Object.keys(rawSheet.cellMeta || {}),
  ...Object.keys(rawSheet.cellHistory || {})
 ]);
 for (const rawK of allKeys) {
  const bang = rawK.indexOf('!');
  if (bang > 0 && rawK.slice(0, bang) !== sheetId) continue;
  const cellPart = bang > 0 ? rawK.slice(bang + 1) : rawK;
  const parsed = parseCellKey(cellPart);
  if (!parsed) continue;
  const canon = parsed.key;
  let merged = effectiveCellSecurity[canon] || null;
  const cHit = colRules.get(parsed.col);
  if (cHit) merged = mergeCellSecEntry(merged, cHit.rule, principalId, cHit.allowed, audienceView);
  const rHit = rowRules.get(parsed.row);
  if (rHit) merged = mergeCellSecEntry(merged, rHit.rule, principalId, rHit.allowed, audienceView);
  if (merged && !merged.rules?.some(r => r.effect === 'DENY') && merged.inheritParent === false && !merged.rules?.some(r => r.effect === 'ALLOW')) {
   merged = mergeCellSecEntry(merged, {inheritParent: false}, principalId, false, audienceView);
  }
  const baseRec = baseCellSecurity?.[rawK] || baseCellSecurity?.[canon];
  if (baseRec && audienceView && !evaluateLayerRule(baseRec, layerCtx)) {
   merged = mergeCellSecEntry(merged, baseRec, principalId, false, true);
   if (wouldLayerBeVisibleWithoutAudience(baseRec, layerCtx)) hiddenByAudienceCount += 1;
  }
  if (merged) effectiveCellSecurity[canon] = merged;
 }
 return {effectiveCellSecurity, hiddenColumns, invisibleColumns, hiddenRows, colRules, rowRules, hiddenByAudienceCount, audienceView};
}

/** Strippar kolumnmeta och otillåtna/osynliga lagerregler från det projicerade arket (`0 bytes` läcka). */
export function finalizeArkLayerProjection(rawSheet, projResult, prepared) {
 if (!prepared) return projResult;
 const out = {...projResult, hiddenByAudienceCount: prepared.hiddenByAudienceCount};
 if (rawSheet?.columns && typeof rawSheet.columns === 'object') {
  const nextCols = {};
  for (const [k, meta] of Object.entries(rawSheet.columns)) {
   const idx = normalizeColumnSecurityKey(k);
   if (idx >= 0 && prepared.invisibleColumns.has(idx)) continue;
   if (idx >= 0 && prepared.hiddenColumns.has(idx)) {
    nextCols[k] = {width: meta?.width, title: '🔒', redacted: true};
    continue;
   }
   nextCols[k] = structuredClone(meta);
  }
  out.columns = nextCols;
 }
 if (rawSheet?.columnSecurity && typeof rawSheet.columnSecurity === 'object') {
  const nextColSec = {};
  for (const entry of prepared.colRules.values()) {
   if (prepared.invisibleColumns.has(entry.colIdx)) continue;
   if (entry.allowed) nextColSec[entry.rawKey] = structuredClone(entry.rule);
  }
  out.columnSecurity = nextColSec;
 }
 if (rawSheet?.rowSecurity && typeof rawSheet.rowSecurity === 'object') {
  const nextRowSec = {};
  for (const entry of prepared.rowRules.values()) {
   if (entry.allowed || (!prepared.audienceView && entry.rule.denyMode !== 'invisible')) {
    if (entry.allowed) nextRowSec[entry.rawKey] = structuredClone(entry.rule);
   }
  }
  out.rowSecurity = nextRowSec;
 }
 if (prepared.invisibleColumns.size > 0) {
  out.hiddenColumnIndices = [...prepared.invisibleColumns].sort((a, b) => a - b);
 }
 return out;
}

function ruleOfItem(item) {
 const sec = item?.security && typeof item.security === 'object' ? item.security : {};
 return item?.depthTier ? {...sec, depthTier: item.depthTier} : Object.keys(sec).length > 0 ? sec : null;
}

/** Projicerar ett Notes-dokument med sid-/blocklager och `audienceView` (`0 bytes` vid dolda/invisible block). */
export function projectNotesDocForPrincipal(doc, principalId, opts = {}) {
 if (!doc || typeof doc !== 'object') return {doc, hiddenByAudienceCount: 0};
 const ctx = {
  viewerPrincipalId: principalId,
  directory: opts?.directory || null,
  labelRegistry: opts?.labelRegistry || null,
  placeId: opts?.placeId ?? doc.placeId ?? null,
  parentPlaceIds: opts?.parentPlaceIds || [],
  resolver: opts?.resolver || null,
  audienceView: Boolean(opts?.audienceView)
 };
 let hiddenByAudienceCount = 0;
 const projectPage = page => {
  if (!page || typeof page !== 'object') return null;
  const pRule = ruleOfItem(page);
  if (pRule && !evaluateLayerRule(pRule, ctx)) {
   if (wouldLayerBeVisibleWithoutAudience(pRule, ctx)) hiddenByAudienceCount += 1;
   return null;
  }
  const nextBlocks = [];
  for (const b of Array.isArray(page.blocks) ? page.blocks : []) {
   const bRule = ruleOfItem(b);
   if (bRule && !evaluateLayerRule(bRule, ctx)) {
    if (wouldLayerBeVisibleWithoutAudience(bRule, ctx)) hiddenByAudienceCount += 1;
    if (!ctx.audienceView && bRule.denyMode === 'redacted') nextBlocks.push({id: b.id, kind: 'redacted', redacted: true, labelHint: bRule.labelHint ?? null});
    continue;
   }
   nextBlocks.push(structuredClone(b));
  }
  return {...structuredClone(page), blocks: nextBlocks};
 };
 const nextDoc = structuredClone(doc);
 if (Array.isArray(doc.pages)) {
  nextDoc.pages = doc.pages.map(projectPage).filter(Boolean);
 } else if (doc.pages && typeof doc.pages === 'object') {
  nextDoc.pages = {};
  for (const [pid, page] of Object.entries(doc.pages)) {
   const proj = projectPage(page);
   if (proj) nextDoc.pages[pid] = proj;
  }
 }
 nextDoc.hiddenByAudienceCount = hiddenByAudienceCount;
 return {doc: nextDoc, hiddenByAudienceCount};
}

/** Projicerar ett Deck-dokument med slide-lager och talaranteckningar. */
export function projectDeckDocForPrincipal(doc, principalId, opts = {}) {
 if (!doc || typeof doc !== 'object') return {doc, hiddenByAudienceCount: 0};
 const ctx = {
  viewerPrincipalId: principalId,
  directory: opts?.directory || null,
  labelRegistry: opts?.labelRegistry || null,
  placeId: opts?.placeId ?? doc.placeId ?? null,
  parentPlaceIds: opts?.parentPlaceIds || [],
  resolver: opts?.resolver || null,
  audienceView: Boolean(opts?.audienceView)
 };
 const canNotes = !ctx.audienceView && Boolean(opts?.canSeeSpeakerNotes);
 let hiddenByAudienceCount = 0;
 const nextSlides = [];
 for (const s of Array.isArray(doc.slides) ? doc.slides : []) {
  const sRule = ruleOfItem(s);
  if (sRule && !evaluateLayerRule(sRule, ctx)) {
   if (wouldLayerBeVisibleWithoutAudience(sRule, ctx)) hiddenByAudienceCount += 1;
   continue;
  }
  const copy = structuredClone(s);
  if (!canNotes) {
   if (ctx.audienceView && opts?.canSeeSpeakerNotesWithoutAudience && s?.notes) hiddenByAudienceCount += 1;
   copy.notes = '';
  }
  nextSlides.push(copy);
 }
 return {doc: {...structuredClone(doc), slides: nextSlides, hiddenByAudienceCount}, hiddenByAudienceCount};
}

function mergeArkSheetsSafe(curSheets, incSheets, principalId, opts, canManageSecurity, counters) {
 const outSheets = structuredClone(incSheets || {});
 for (const [sid, curSheet] of Object.entries(curSheets || {})) {
  if (!curSheet || typeof curSheet !== 'object') continue;
  const prep = prepareArkLayerProjection({sheets: {[sid]: curSheet}}, sid, principalId, curSheet.cellSecurity || {}, opts);
  const incSheet = outSheets[sid] && typeof outSheets[sid] === 'object' ? outSheets[sid] : structuredClone(curSheet);
  const nextCells = {...(incSheet.cells || {})};
  const isIncomingKeyHidden = rawKey => {
   const parsed = parseCellKey(rawKey);
   const canon = parsed?.key || String(rawKey).toUpperCase();
   const hiddenBySec = prep.effectiveCellSecurity[canon] && prep.effectiveCellSecurity[canon].rules?.some(r => r.effect === 'DENY');
   return Boolean(hiddenBySec || (parsed && (prep.hiddenColumns.has(parsed.col) || prep.hiddenRows.has(parsed.row))));
  };
  for (const [k, curCell] of Object.entries(curSheet.cells || {})) {
   if (!isIncomingKeyHidden(k)) continue;
   if (Object.prototype.hasOwnProperty.call(nextCells, k) && !nextCells[k]?.redacted && nextCells[k]?.raw !== curCell?.raw) counters.rejected += 1;
   else counters.preserved += 1;
   nextCells[k] = structuredClone(curCell);
  }
  for (const k of Object.keys(nextCells)) {
   if (!Object.prototype.hasOwnProperty.call(curSheet.cells || {}, k) && isIncomingKeyHidden(k)) {
    delete nextCells[k];
    counters.rejected += 1;
   }
  }
  incSheet.cells = nextCells;
  for (const field of ['columns', 'columnSecurity', 'rowSecurity', 'cellSecurity', 'cellHistory', 'cellMeta', 'rowMeta', 'declassifiedKeys']) {
   if (!(field in curSheet)) continue;
   if (field === 'columns' && incSheet.columns) {
    const cols = {...incSheet.columns};
    for (const colIdx of prep.hiddenColumns) {
     if (colIdx in curSheet.columns) cols[colIdx] = structuredClone(curSheet.columns[colIdx]);
     if (String(colIdx) in curSheet.columns) cols[String(colIdx)] = structuredClone(curSheet.columns[String(colIdx)]);
    }
    incSheet.columns = cols;
   } else if (field === 'cellHistory' || field === 'cellMeta') {
    const mergedMap = {...(incSheet[field] && typeof incSheet[field] === 'object' ? incSheet[field] : {})};
    for (const [hk, hv] of Object.entries(curSheet[field] || {})) {
     const p = parseCellKey(hk);
     if (p && (prep.hiddenColumns.has(p.col) || prep.hiddenRows.has(p.row))) mergedMap[hk] = structuredClone(hv);
    }
    incSheet[field] = mergedMap;
   } else if (field === 'rowMeta') {
    const mergedRows = {...(incSheet.rowMeta && typeof incSheet.rowMeta === 'object' ? incSheet.rowMeta : {})};
    for (const [rk, rv] of Object.entries(curSheet.rowMeta || {})) {
     if (prep.hiddenRows.has(Number(rk))) mergedRows[rk] = structuredClone(rv);
    }
    incSheet.rowMeta = mergedRows;
   } else if (!canManageSecurity || opts?.audienceView || !incSheet[field]) {
    if (field === 'columnSecurity' || field === 'rowSecurity' || field === 'cellSecurity' || field === 'declassifiedKeys') {
     if (JSON.stringify(incSheet[field] ?? null) !== JSON.stringify(curSheet[field] ?? null)) counters.preserved += 1;
     incSheet[field] = structuredClone(curSheet[field]);
    } else if (!incSheet[field]) {
     incSheet[field] = structuredClone(curSheet[field]);
    }
   }
  }
  if (Array.isArray(curSheet.scenarios) && Array.isArray(incSheet.scenarios)) {
   incSheet.scenarios = incSheet.scenarios.map((sc, idx) => {
    const curSc = curSheet.scenarios[idx];
    if (!curSc?.overrides || !sc?.overrides) return sc;
    const overrides = {...sc.overrides};
    for (const [ok, ov] of Object.entries(curSc.overrides)) {
     const p = parseCellKey(ok);
     if (p && (prep.hiddenColumns.has(p.col) || prep.hiddenRows.has(p.row))) overrides[ok] = ov;
    }
    return {...sc, overrides};
   });
  } else if (Array.isArray(curSheet.scenarios) && !incSheet.scenarios) {
   incSheet.scenarios = structuredClone(curSheet.scenarios);
  }
  outSheets[sid] = incSheet;
 }
 return outSheets;
}

function mergeNotesPagesSafe(curPages, incPages, ctx, counters) {
 if (!curPages || typeof curPages !== 'object' || Array.isArray(curPages)) return incPages;
 const out = structuredClone(incPages && typeof incPages === 'object' ? incPages : {});
 for (const [pid, curPage] of Object.entries(curPages)) {
  const pRule = ruleOfItem(curPage);
  if (pRule && !evaluateLayerRule(pRule, ctx)) {
   if (out[pid]) counters.rejected += 1;
   else counters.preserved += 1;
   out[pid] = structuredClone(curPage);
   continue;
  }
  const incPage = out[pid];
  if (!incPage || !Array.isArray(curPage?.blocks)) continue;
  const curBlocks = curPage.blocks;
  const hiddenById = new Map();
  const anchors = [];
  let lastVisibleId = null;
  for (const b of curBlocks) {
   const bRule = ruleOfItem(b);
   if (bRule && !evaluateLayerRule(bRule, ctx)) {
    hiddenById.set(b.id, structuredClone(b));
    anchors.push({afterVisibleId: lastVisibleId, block: structuredClone(b)});
   } else if (b?.id) {
    lastVisibleId = b.id;
   }
  }
  if (hiddenById.size === 0) continue;
  const visibleInc = [];
  for (const ib of Array.isArray(incPage.blocks) ? incPage.blocks : []) {
   if (ib?.id && hiddenById.has(ib.id)) {
    if (!ib.redacted) counters.rejected += 1;
    continue;
   }
   visibleInc.push(ib);
  }
  const rebuilt = [...visibleInc];
  for (const entry of anchors.reverse()) {
   counters.preserved += 1;
   if (!entry.afterVisibleId) {
    rebuilt.unshift(entry.block);
   } else {
    const idx = rebuilt.findIndex(b => b?.id === entry.afterVisibleId);
    rebuilt.splice(idx >= 0 ? idx + 1 : rebuilt.length, 0, entry.block);
   }
  }
  incPage.blocks = rebuilt;
 }
 return out;
}

/** Write-safe sammanslagning vid rumssparande: klientens sparande skriver aldrig över dolda kolumner, block eller säkerhetsregler. */
export function mergeProjectedRoomState(currentState, incomingState, principalId, opts = {}) {
 const cur = currentState && typeof currentState === 'object' ? currentState : {};
 const next = structuredClone(incomingState && typeof incomingState === 'object' ? incomingState : {});
 const ctx = {
  viewerPrincipalId: principalId,
  directory: opts?.directory || null,
  labelRegistry: opts?.labelRegistry || null,
  placeId: opts?.placeId ?? cur.placeId ?? null,
  parentPlaceIds: opts?.parentPlaceIds || [],
  resolver: opts?.resolver || null,
  audienceView: Boolean(opts?.audienceView)
 };
 const expanded = expandPrincipalIds(opts?.directory || null, principalId);
 const canManageSecurity = Boolean(opts?.canManageSecurity || opts?.canFacilitate || expanded.has('role:superadmin') || expanded.has('role:admin'));
 const counters = {preserved: 0, rejected: 0};

 if (cur.sheets && typeof cur.sheets === 'object') {
  next.sheets = mergeArkSheetsSafe(cur.sheets, next.sheets || {}, principalId, opts, canManageSecurity, counters);
  mergeTopLevelArkSecurityState(cur, next, principalId, opts, prepareArkLayerProjection, counters);
 }
 if (cur.pages && typeof cur.pages === 'object') {
  next.pages = mergeNotesPagesSafe(cur.pages, next.pages, ctx, counters);
 }
 if (Array.isArray(cur.slides) && Array.isArray(next.slides)) {
  const curById = new Map(cur.slides.filter(s => s?.id).map(s => [s.id, s]));
  const nextIds = new Set(next.slides.map(s => s?.id).filter(Boolean));
  next.slides = next.slides.map(s => {
   const orig = s?.id ? curById.get(s.id) : null;
   if (orig && !opts?.canSeeSpeakerNotes && orig.notes && !s.notes) {
    counters.preserved += 1;
    return {...s, notes: orig.notes};
   }
   return s;
  });
  for (const s of cur.slides) {
   const sRule = ruleOfItem(s);
   if (sRule && !evaluateLayerRule(sRule, ctx) && !nextIds.has(s.id)) {
    counters.preserved += 1;
    next.slides.push(structuredClone(s));
   }
  }
 }
 return {state: next, preservedProtectedCount: counters.preserved, rejectedProtectedAttempts: counters.rejected};
}

const BADGE_BY_TIER = {
 'elevated:hr': {tier: 'elevated:hr', label: 'HR-lager (begränsat)', shortLabel: 'HR'},
 'elevated:amo': {tier: 'elevated:amo', label: 'AMO-lager (skyddsombud)', shortLabel: 'AMO'},
 'elevated:manager': {tier: 'elevated:manager', label: 'Chefslager (begränsat)', shortLabel: 'Chef'}
};

/** @param {unknown} ruleOrTier @returns {{tier: string, label: string, shortLabel: string} | null} */
export function describeLayerBadge(ruleOrTier) {
 if (!ruleOrTier) return null;
 const obj =
  typeof ruleOrTier === 'object' ? /** @type {{depthTier?: unknown, inheritParent?: unknown, labels?: unknown[], rules?: unknown[]}} */ (ruleOrTier) : null;
 const tier = typeof ruleOrTier === 'string' ? ruleOrTier.trim() : typeof obj?.depthTier === 'string' ? obj.depthTier.trim() : '';
 if (BADGE_BY_TIER[tier]) return BADGE_BY_TIER[tier];
 if (obj && (obj.inheritParent === false || obj.labels?.length || obj.rules?.length)) {
  return {tier: 'custom', label: 'Begränsat lager', shortLabel: 'Lager'};
 }
 return null;
}

/** @param {string | null | undefined} rawHash @returns {{sheetRef: string | null, cellKey: string, col: number, row: number} | null} */
export function parseArkCellHash(rawHash) {
 let s = String(rawHash || '')
  .trim()
  .replace(/^#/, '')
  .trim();
 if (/^cell=/i.test(s)) s = s.slice(5).trim();
 if (!s) return null;
 try {
  s = decodeURIComponent(s);
 } catch {}
 const bang = s.lastIndexOf('!');
 const sheetRef =
  bang >= 0
   ? s
      .slice(0, bang)
      .trim()
      .replace(/^['"]|['"]$/g, '') || null
   : null;
 const parsed = parseCellKey(bang >= 0 ? s.slice(bang + 1).trim() : s);
 return parsed ? {sheetRef, cellKey: parsed.key, col: parsed.col, row: parsed.row} : null;
}
