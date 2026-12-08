// Multiplayer Gruppgissning -> Empirisk Monte Carlo-fördelning för Concept | Ark (T-1772).
// Stöder 50+ samtidiga deltagare per actorId utan överskrivning, facilitate-dold/anonym vy och Zero-Leak ReBAC.

import {getFacilitateVisibility} from '../core/facilitate.mjs';
import {formatCellValue} from './formulaFormat.mjs';
import {cellKey, colIndexToLabel, parseCellKey} from './formulaRanges.mjs';

const safeStr = v => (v === null || v === undefined ? '' : String(v));

function isFacilitateHidingVotes(facilitate) {
 if (!facilitate || facilitate.enabled === false) return false;
 const vis = getFacilitateVisibility(facilitate);
 return !vis.showVotes || !vis.showHidden;
}

/** Returnerar true när en gruppgissning får avslöjas enligt eget `revealed` + `facilitate`. */
export function isGroupEstimateRevealed(spec, facilitate = null) {
 if (!spec || spec.enabled === false) return false;
 if (isFacilitateHidingVotes(facilitate)) return false;
 return spec.revealed !== false;
}

/** Returnerar true när `facilitate` kräver anonymisering av deltagarnamn och ID:n. */
export function isGroupEstimateAnonymous(facilitate = null) {
 if (!facilitate || facilitate.enabled === false) return false;
 const vis = getFacilitateVisibility(facilitate);
 return Boolean(vis.anonymous || vis.showAuthors === false);
}

/** Hämtar normaliserad gruppgissningsspec från `sheet.groupEstimates[key]` eller `cell.groupEstimate`. */
export function getGroupEstimateSpec(sheet, key) {
 if (!sheet || !key) return null;
 const canon = parseCellKey(key)?.key || safeStr(key).toUpperCase();
 const raw = sheet.groupEstimates?.[canon] || sheet.cells?.[canon]?.groupEstimate || null;
 return raw ? normalizeGroupEstimateSpec(raw, {sheetId: sheet.id, cellKey: canon}) : null;
}

/** Normaliserar en `GroupEstimateSpec` med trygga gränser och per-actorId-poster. */
export function normalizeGroupEstimateSpec(raw, {sheetId = undefined, cellKey: key = undefined, facilitate = null} = {}) {
 if (!raw || typeof raw !== 'object') return null;
 const rawMin = Number(raw.min);
 const rawMax = Number(raw.max);
 const hasBounds = Number.isFinite(rawMin) && Number.isFinite(rawMax);
 const min = hasBounds ? Math.min(rawMin, rawMax) : Number.isFinite(rawMin) ? rawMin : 0;
 const max = hasBounds ? Math.max(rawMin, rawMax) : Number.isFinite(rawMax) ? rawMax : Math.max(100, min + 100);
 const span = Math.max(1e-6, max - min);
 const rawStep = Number(raw.step);
 const step = Number.isFinite(rawStep) && rawStep > 0 ? rawStep : span <= 1 ? 0.01 : span <= 20 ? 0.5 : span <= 500 ? 1 : Math.max(1, Math.round(span / 100));
 const unit = raw.unit === 'currency' || raw.unit === 'percent' ? raw.unit : safeStr(raw.unit || 'number') || 'number';
 const revealed = raw.revealed !== undefined ? Boolean(raw.revealed) : !isFacilitateHidingVotes(facilitate);

 /** @type {Record<string, import('../types/ark.d.mts').GroupEstimateEntry>} */
 const entries = {};
 for (const [rawAid, ent] of Object.entries(raw.entries || {})) {
  if (!ent || typeof ent !== 'object') continue;
  const aid = safeStr(ent.actorId || rawAid).trim();
  const val = Number(ent.value);
  if (!aid || !Number.isFinite(val)) continue;
  const ts = Number(ent.updatedAt ?? ent.at) || 0;
  entries[aid] = {
   actorId: aid,
   ...(ent.actorName ? {actorName: safeStr(ent.actorName)} : {}),
   value: Math.max(min, Math.min(max, val)),
   updatedAt: ts,
   at: ts
  };
 }

 return {
  ...(raw.id ? {id: safeStr(raw.id)} : {}),
  ...(sheetId || raw.sheetId ? {sheetId: safeStr(sheetId || raw.sheetId)} : {}),
  ...(key || raw.cellKey ? {cellKey: safeStr(key || raw.cellKey)} : {}),
  ...(raw.label ? {label: safeStr(raw.label)} : {}),
  enabled: raw.enabled !== false,
  unit,
  min,
  max,
  step,
  revealed,
  entries
 };
}

/**
 * Skapar eller uppdaterar konfigurationen för en gruppgissningscell.
 * @param {Record<string, any>} doc
 * @param {Record<string, any>} [opts]
 */
export function configureGroupEstimate(doc, opts = {}) {
 const {sheetId = null, key, enabled = true, min, max, step, unit, label, revealed} = opts;
 const sid = sheetId || doc?.activeSheetId;
 const sheet = doc?.sheets?.[sid];
 const parsed = parseCellKey(key);
 if (!sheet || !parsed) return {ok: false, doc, error: 'Ogiltig cell för gruppgissning.'};
 const canon = parsed.key;
 if (sheet.cells?.[canon]?.redacted || sheet.cells?.[canon]?.invisible) return {ok: false, doc, error: 'Cellen är skyddad.'};

 const existing = getGroupEstimateSpec(sheet, canon);
 const nextRaw = {
  ...(existing || {entries: {}}),
  id: existing?.id || `ge_${sid}_${canon}`,
  sheetId: sid,
  cellKey: canon,
  enabled: Boolean(enabled),
  ...(label !== undefined ? {label: safeStr(label)} : {}),
  ...(unit !== undefined ? {unit} : {}),
  ...(min !== undefined ? {min: Number(min)} : {}),
  ...(max !== undefined ? {max: Number(max)} : {}),
  ...(step !== undefined ? {step: Number(step)} : {}),
  ...(revealed !== undefined ? {revealed: Boolean(revealed)} : {})
 };
 const spec = normalizeGroupEstimateSpec(nextRaw, {sheetId: sid, cellKey: canon, facilitate: doc?.facilitate});
 const nextDoc = structuredClone(doc);
 const nextSheet = nextDoc.sheets[sid];
 nextSheet.groupEstimates = {...(nextSheet.groupEstimates || {}), [canon]: spec};
 return {
  ok: true,
  doc: nextDoc,
  spec,
  op: {
   type: 'groupEstimate:configure',
   sheetId: sid,
   key: canon,
   enabled: spec.enabled,
   min: spec.min,
   max: spec.max,
   step: spec.step,
   unit: spec.unit,
   ...(spec.label ? {label: spec.label} : {}),
   revealed: spec.revealed
  }
 };
}

/**
 * Skickar in en deltagares reglagegissning utan att skriva över andra deltagares poster (stöder 50+ samtidiga deltagare).
 * @param {Record<string, any>} doc
 * @param {Record<string, any>} [opts]
 */
export function submitGroupEstimate(doc, opts = {}) {
 const {sheetId = null, key, actor = null, actorId = null, actorName = null, value, min, max, step, unit, label, revealed, at = null} = opts;
 const sid = sheetId || doc?.activeSheetId;
 const sheet = doc?.sheets?.[sid];
 const parsed = parseCellKey(key);
 if (!sheet || !parsed) return {ok: false, doc, error: 'Ogiltig cell.'};
 const canon = parsed.key;
 if (sheet.cells?.[canon]?.redacted || sheet.cells?.[canon]?.invisible) return {ok: false, doc, error: 'Cellen är skyddad.'};

 const aid = safeStr(actorId || actor?.id).trim();
 if (!aid) return {ok: false, doc, error: 'Saknar actorId.'};
 const numVal = Number(value);
 if (!Number.isFinite(numVal)) return {ok: false, doc, error: 'Ogiltigt gissningsvärde.'};

 const existing = getGroupEstimateSpec(sheet, canon);
 const baseSpec = normalizeGroupEstimateSpec(
  {
   ...(existing || {entries: {}}),
   ...(min !== undefined ? {min: Number(min)} : {}),
   ...(max !== undefined ? {max: Number(max)} : {}),
   ...(step !== undefined ? {step: Number(step)} : {}),
   ...(unit !== undefined ? {unit} : {}),
   ...(label !== undefined ? {label: safeStr(label)} : {}),
   ...(revealed !== undefined ? {revealed: Boolean(revealed)} : {}),
   enabled: existing ? existing.enabled : true
  },
  {sheetId: sid, cellKey: canon, facilitate: doc?.facilitate}
 );
 if (baseSpec.enabled === false) return {ok: false, doc, error: 'Gruppgissning är inaktiverad för cellen.'};

 const ts = Number.isFinite(Number(at)) ? Number(at) : Date.now();
 const prevEntry = baseSpec.entries[aid];
 if (prevEntry && prevEntry.updatedAt > ts && Number.isFinite(Number(at))) {
  return {ok: true, doc, spec: baseSpec, entry: prevEntry, entryCount: Object.keys(baseSpec.entries).length};
 }

 const clamped = Math.max(baseSpec.min, Math.min(baseSpec.max, numVal));
 const nameStr = safeStr(actorName || actor?.name).trim();
 const entry = {
  actorId: aid,
  ...(nameStr ? {actorName: nameStr} : {}),
  value: clamped,
  updatedAt: ts,
  at: ts
 };
 const nextSpec = {
  ...baseSpec,
  entries: {...baseSpec.entries, [aid]: entry}
 };

 const nextDoc = structuredClone(doc);
 const nextSheet = nextDoc.sheets[sid];
 nextSheet.groupEstimates = {...(nextSheet.groupEstimates || {}), [canon]: nextSpec};
 return {
  ok: true,
  doc: nextDoc,
  spec: nextSpec,
  entry,
  entryCount: Object.keys(nextSpec.entries).length,
  op: {type: 'groupEstimate:submit', sheetId: sid, key: canon, actorId: aid, ...(nameStr ? {actorName: nameStr} : {}), value: clamped, at: ts}
 };
}

/** Slår samman två versioner av samma `GroupEstimateSpec` per `actorId` utan dataförlust. */
export function mergeGroupEstimateSpecs(specA, specB) {
 if (!specA) return specB ? structuredClone(specB) : null;
 if (!specB) return structuredClone(specA);
 const mergedEntries = {...(specA.entries || {})};
 for (const [aid, ent] of Object.entries(specB.entries || {})) {
  const prev = mergedEntries[aid];
  if (!prev || (Number(ent.updatedAt ?? ent.at) || 0) >= (Number(prev.updatedAt ?? prev.at) || 0)) {
   mergedEntries[aid] = {...ent};
  }
 }
 return {...specA, ...specB, entries: mergedEntries};
}

/** Omvandlar insamlade deltagarvärden till en deterministisk empirisk fördelning för `probSpec.mjs` + `probabilistic.mjs`. */
export function buildEmpiricalProbSpec(spec, {facilitate = null} = {}) {
 if (!isGroupEstimateRevealed(spec, facilitate)) return null;
 const values = Object.values(spec.entries || {})
  .map(e => Number(e?.value))
  .filter(Number.isFinite)
  .sort((a, b) => a - b);
 if (!values.length) return null;
 const sum = values.reduce((acc, v) => acc + v, 0);
 const mean = sum / values.length;
 const unit = spec.unit === 'currency' || spec.unit === 'percent' ? spec.unit : 'number';
 return {
  kind: 'empirical',
  values,
  unit,
  expectedValue: mean,
  count: values.length,
  raw: `Gruppgissning(${values.length})`
 };
}

function defaultCellLabel(sheet, key) {
 const p = parseCellKey(key);
 if (!p) return key;
 const colHdr = safeStr(sheet?.cells?.[cellKey(p.col, 0)]?.raw || sheet?.columns?.[String(p.col)]?.title).trim();
 const rowLbl = p.row > 0 ? safeStr(sheet?.cells?.[cellKey(0, p.row)]?.raw).trim() : '';
 const parts = [];
 if (rowLbl && p.col > 0) parts.push(rowLbl);
 if (colHdr && p.row > 0 && colHdr !== colIndexToLabel(p.col)) parts.push(colHdr);
 return parts.length ? `${parts.join(' · ')} (${key})` : key;
}

/** Samlar alla aktiva och avslöjade gruppgissningsceller till `findProbabilisticInputs` i `probabilistic.mjs`. */
export function collectGroupEstimateProbInputs(doc) {
 const sheets = doc?.sheets || {};
 const sheetOrder = Array.isArray(doc?.sheetOrder) && doc.sheetOrder.length ? doc.sheetOrder.filter(id => sheets[id]) : Object.keys(sheets);
 const inputs = [];
 for (const sid of sheetOrder) {
  const sheet = sheets[sid];
  if (!sheet) continue;
  const keys = new Set([...Object.keys(sheet.groupEstimates || {}), ...Object.keys(sheet.cells || {}).filter(k => sheet.cells[k]?.groupEstimate)]);
  for (const rawKey of keys) {
   const canon = parseCellKey(rawKey)?.key || rawKey.toUpperCase();
   if (sheet.cells?.[canon]?.redacted || sheet.cells?.[canon]?.invisible) continue;
   const spec = getGroupEstimateSpec(sheet, canon);
   const emp = buildEmpiricalProbSpec(spec, {facilitate: doc?.facilitate});
   if (!emp) continue;
   inputs.push({
    sheetId: sid,
    sheetName: safeStr(sheet.name || sid),
    key: canon,
    fullId: `${sid}!${canon}`,
    spec: emp,
    isFormulaSource: false,
    label: spec?.label || defaultCellLabel(sheet, canon)
   });
  }
 }
 return inputs;
}

/** Returnerar evaluerad cellpost för en aktiv, avslöjad gruppgissningscell i `formulaEval.mjs`. */
export function resolveGroupEstimateEvalRecord(doc, sheet, key, colType, colMeta, opts = {}) {
 if (opts.ignoreGroupEstimate) return null;
 const cell = sheet?.cells?.[key];
 if (cell?.redacted || cell?.invisible) return null;
 const spec = getGroupEstimateSpec(sheet, key);
 const emp = buildEmpiricalProbSpec(spec, {facilitate: doc?.facilitate});
 if (!emp) return null;
 const fmtType =
  emp.unit === 'currency' ? 'currency' : emp.unit === 'percent' ? 'percent' : colType === 'currency' || colType === 'percent' ? colType : 'number';
 const fmtMeta = emp.unit === 'currency' && colType !== 'currency' ? {...colMeta, decimals: 0} : colMeta;
 return {
  raw: safeStr(cell?.raw),
  value: emp.expectedValue,
  display: opts.skipFormat ? '' : formatCellValue(emp.expectedValue, fmtType, fmtMeta),
  error: null,
  numeric: emp.expectedValue,
  isFormula: false,
  isProbabilistic: true,
  probSpec: emp
 };
}

/**
 * Zero-Leak-projicering av en enskild `GroupEstimateSpec` för `principalId`.
 * Dolda celler returnerar `null` (0 bytes). Oavslöjade gissningar döljer andras värden/ID:n (`0 bytes`).
 * Anonymt läge (via `facilitate`) strippar riktiga `actorId` och `actorName` (`0 bytes`).
 */
export function projectGroupEstimateForPrincipal(spec, principalId, {facilitate = null, cellRedacted = false, cellInvisible = false} = {}) {
 if (!spec || cellRedacted || cellInvisible) return null;
 const norm = normalizeGroupEstimateSpec(spec, {facilitate});
 if (!norm) return null;
 const revealed = isGroupEstimateRevealed(norm, facilitate);
 const anonymous = isGroupEstimateAnonymous(facilitate);
 const totalCount = Object.keys(norm.entries || {}).length;
 const base = {
  ...(norm.id ? {id: norm.id} : {}),
  ...(norm.sheetId ? {sheetId: norm.sheetId} : {}),
  ...(norm.cellKey ? {cellKey: norm.cellKey} : {}),
  ...(norm.label ? {label: norm.label} : {}),
  enabled: norm.enabled,
  unit: norm.unit,
  min: norm.min,
  max: norm.max,
  step: norm.step,
  revealed,
  entryCount: totalCount
 };

 if (!revealed) {
  const pid = safeStr(principalId).trim();
  const own = pid && norm.entries[pid] ? {[pid]: {...norm.entries[pid]}} : {};
  return {...base, entries: own};
 }

 if (anonymous) {
  const sortedVals = Object.values(norm.entries)
   .map(e => e.value)
   .sort((a, b) => a - b);
  /** @type {Record<string, import('../types/ark.d.mts').GroupEstimateEntry>} */
  const anonEntries = {};
  sortedVals.forEach((val, idx) => {
   const anonId = `anon_${idx + 1}`;
   anonEntries[anonId] = {actorId: anonId, actorName: 'Anonym', value: val, updatedAt: 0, at: 0};
  });
  return {...base, entries: anonEntries};
 }

 return {...base, entries: structuredClone(norm.entries)};
}

/** Zero-Leak-projicering av `sheet.groupEstimates` (samt `cell.groupEstimate` på tillåtna celler) för `projectArkSheetForPrincipal`. */
export function projectSheetGroupEstimatesForPrincipal(rawSheet, facilitate, isKeyAllowed, principalId, projectedCells = null) {
 if (projectedCells && typeof projectedCells === 'object') {
  for (const [k, cell] of Object.entries(projectedCells)) {
   if (!cell || cell.redacted || cell.invisible || !cell.groupEstimate) continue;
   const proj = projectGroupEstimateForPrincipal(cell.groupEstimate, principalId, {facilitate, cellRedacted: false});
   if (proj) cell.groupEstimate = proj;
   else delete cell.groupEstimate;
  }
 }
 if (!rawSheet?.groupEstimates || typeof rawSheet.groupEstimates !== 'object') return undefined;
 /** @type {Record<string, any>} */
 const out = {};
 for (const [rawKey, spec] of Object.entries(rawSheet.groupEstimates)) {
  const canon = parseCellKey(rawKey)?.key || rawKey.toUpperCase();
  if (!isKeyAllowed(canon)) continue;
  const proj = projectGroupEstimateForPrincipal(spec, principalId, {facilitate, cellRedacted: false});
  if (proj) out[canon] = proj;
 }
 return out;
}

/** Skiftar `sheet.groupEstimates` när rader eller kolumner infogas/tas bort. */
export function shiftSheetGroupEstimates(sheet, dCol, dRow, {minCol = 0, minRow = 0} = {}) {
 if (!sheet?.groupEstimates || typeof sheet.groupEstimates !== 'object') return;
 const nextMap = {};
 for (const [k, spec] of Object.entries(sheet.groupEstimates)) {
  const parsed = parseCellKey(k);
  if (!parsed || !spec || typeof spec !== 'object') continue;
  if (dRow < 0 && parsed.row >= minRow && parsed.row < minRow - dRow) continue;
  if (dCol < 0 && parsed.col >= minCol && parsed.col < minCol - dCol) continue;
  const newCol = dCol !== 0 && parsed.col >= minCol ? parsed.col + dCol : parsed.col;
  const newRow = dRow !== 0 && parsed.row >= minRow ? parsed.row + dRow : parsed.row;
  if (newCol < 0 || newRow < 0) continue;
  const nextKey = cellKey(newCol, newRow);
  nextMap[nextKey] = {...spec, cellKey: nextKey};
 }
 sheet.groupEstimates = nextMap;
}

/** Applicerar `groupEstimate:*`-operationer i `modelRules.mjs`. */
export function applyGroupEstimateOp(next, doc, op, actor, canEdit) {
 const sheet = next.sheets?.[op.sheetId || next.activeSheetId];
 if (!sheet) return undefined;
 const parsed = parseCellKey(op.key || op.cellKey);
 if (!parsed) return doc;
 const canon = parsed.key;

 if (op.type === 'groupEstimate:configure') {
  if (!canEdit) return doc;
  const res = configureGroupEstimate(next, {...op, sheetId: sheet.id, key: canon});
  if (!res.ok) return doc;
  sheet.groupEstimates = res.doc.sheets[sheet.id].groupEstimates;
  return next;
 }

 if (op.type === 'groupEstimate:submit') {
  if (next.closedAt && actor?.role !== 'admin') return doc;
  if (actor?.role === 'viewer') return doc;
  const res = submitGroupEstimate(next, {...op, sheetId: sheet.id, key: canon, actor});
  if (!res.ok) return doc;
  sheet.groupEstimates = res.doc.sheets[sheet.id].groupEstimates;
  return next;
 }

 if (op.type === 'groupEstimate:reveal') {
  if (!canEdit) return doc;
  const existing = getGroupEstimateSpec(sheet, canon);
  if (!existing) return doc;
  sheet.groupEstimates = {...(sheet.groupEstimates || {}), [canon]: {...existing, revealed: op.revealed !== false}};
  return next;
 }

 if (op.type === 'groupEstimate:remove') {
  if (!canEdit) return doc;
  if (!sheet.groupEstimates?.[canon]) return doc;
  sheet.groupEstimates = {...sheet.groupEstimates};
  delete sheet.groupEstimates[canon];
  return next;
 }

 return undefined;
}
