// Celländringar, historik, sammanslagningar (merges) och stiloperationer för Concept | Ark.

import {sanitizeCssColor} from '../core/sanitize.mjs';
import {mergeCellMetaIntoOrigin, mergeCellSecurityIntoOrigin} from './cellSecurityShift.mjs';
import {resolveEmptyCellCollision} from './collabGuard.mjs';
import {cellKey, parseCellKey} from './formulaRanges.mjs';
import {expandBoundsForMerges, mergesOverlap, normalizeMergeRange, resolveCellMergeRangeFromOp} from './merges.mjs';
import {computeMergedCellRaw} from './mergeStrategies.mjs';
import {canEditArk, normalizeLiveRef, safeStr} from './modelState.mjs';
import {reconcileLockedTargets} from './reverseSolve.mjs';

const VALID_CELL_FORMATS = new Set(['currency', 'percent', 'number', 'text']);
const safeFormat = v => (typeof v === 'string' && VALID_CELL_FORMATS.has(v.trim()) ? v.trim() : '');

function sheetHasRenewFormula(sheet) {
 for (const cell of Object.values(sheet?.cells || {})) {
  if (
   typeof cell?.raw === 'string' &&
   cell.raw.startsWith('=') &&
   /\b(?:SLUMP|RANDOM|RAND|RANDBETWEEN|VAL|PICK|EXEMPEL|SAMPLE)\s*\([^)]*["']renew["']/i.test(cell.raw)
  ) {
   return true;
  }
 }
 return false;
}

function cleanCellRecord(cell) {
 if (!cell || typeof cell !== 'object') return null;
 const out = {raw: safeStr(cell.raw)};
 const safeBg = sanitizeCssColor(cell.bg);
 if (safeBg) out.bg = safeBg;
 if (cell.bold) out.bold = true;
 if (cell.italic) out.italic = true;
 if (cell.underline) out.underline = true;
 if (cell.strike) out.strike = true;
 if (cell.align && ['left', 'center', 'right'].includes(cell.align)) out.align = cell.align;
 if (cell.note) out.note = safeStr(cell.note);
 if (cell.kpi) out.kpi = true;
 if (cell.kpiLabel) out.kpiLabel = safeStr(cell.kpiLabel);
 if (cell.format) {
  const fmt = safeFormat(cell.format);
  if (fmt) out.format = fmt;
 }
 if (cell.updatedBy) out.updatedBy = safeStr(cell.updatedBy);
 if (cell.updatedById) out.updatedById = safeStr(cell.updatedById);
 if (cell.redacted) out.redacted = true;
 if (cell.labelHint) out.labelHint = safeStr(cell.labelHint);
 if (cell.groupEstimate && typeof cell.groupEstimate === 'object') out.groupEstimate = structuredClone(cell.groupEstimate);
 if (cell.multiverse && typeof cell.multiverse === 'object') out.multiverse = structuredClone(cell.multiverse);
 const liveRef = normalizeLiveRef(cell.liveRef);
 if (liveRef) out.liveRef = liveRef;
 const hasAttr = Boolean(
  out.bg ||
   out.bold ||
   out.italic ||
   out.underline ||
   out.strike ||
   out.align ||
   out.note ||
   out.kpi ||
   out.kpiLabel ||
   out.format ||
   out.liveRef ||
   out.redacted ||
   out.groupEstimate ||
   out.multiverse
 );
 if (out.raw === '' && !hasAttr) return null;
 return out;
}

function recordCellHistory(sheet, canonKey, prevRaw, nextRaw, actor = null, at = null) {
 const prevStr = safeStr(prevRaw);
 const nextStr = safeStr(nextRaw);
 if (prevStr === nextStr) return;
 sheet.cellHistory = sheet.cellHistory && typeof sheet.cellHistory === 'object' ? {...sheet.cellHistory} : {};
 const existing = Array.isArray(sheet.cellHistory[canonKey]) ? [...sheet.cellHistory[canonKey]] : [];
 existing.push({
  at: Number(at) || Date.now(),
  by: safeStr(actor?.name).trim() || 'Användare',
  byId: safeStr(actor?.id),
  from: prevStr,
  to: nextStr
 });
 sheet.cellHistory[canonKey] = existing.slice(-30);
}

function applySingleCellChange(sheet, change, actor = null) {
 const parsed = parseCellKey(change?.key);
 if (!parsed) return false;
 const canon = parsed.key;
 if (parsed.row + 1 > sheet.rowCount) sheet.rowCount = Math.min(500, parsed.row + 5);
 if (parsed.col + 1 > sheet.colCount) sheet.colCount = Math.min(52, parsed.col + 2);

 const prevRaw = safeStr(sheet.cells?.[canon]?.raw);

 const existing = sheet.cells[canon] || {raw: ''};
 if (existing.redacted && !change.allowRedactedOverride) return false;
 if (existing.liveRef?.readOnly && !change.allowReadOnlySync) return false;

 if (change.clear) {
  if (prevRaw !== '' && !change.skipHistory) {
   recordCellHistory(sheet, canon, prevRaw, '', actor, change.at);
  }
  delete sheet.cells[canon];
  return true;
 }

 const nextCell = {...existing};
 if (change.raw !== undefined) {
  nextCell.raw = safeStr(change.raw);
  if (actor?.name) nextCell.updatedBy = safeStr(actor.name);
  if (actor?.id) nextCell.updatedById = safeStr(actor.id);
 }
 if (change.bg !== undefined) {
  const safeBg = sanitizeCssColor(change.bg);
  if (safeBg) nextCell.bg = safeBg;
  else delete nextCell.bg;
 }
 if (change.bold !== undefined) {
  if (change.bold) nextCell.bold = true;
  else delete nextCell.bold;
 }
 if (change.italic !== undefined) {
  if (change.italic) nextCell.italic = true;
  else delete nextCell.italic;
 }
 if (change.underline !== undefined) {
  if (change.underline) nextCell.underline = true;
  else delete nextCell.underline;
 }
 if (change.strike !== undefined) {
  if (change.strike) nextCell.strike = true;
  else delete nextCell.strike;
 }
 if (change.align !== undefined) {
  if (change.align) nextCell.align = safeStr(change.align);
  else delete nextCell.align;
 }
 if (change.note !== undefined) {
  if (change.note) nextCell.note = safeStr(change.note);
  else delete nextCell.note;
 }
 if (change.kpi !== undefined) {
  if (change.kpi) nextCell.kpi = true;
  else {
   delete nextCell.kpi;
   delete nextCell.kpiLabel;
  }
 }
 if (change.kpiLabel !== undefined) {
  if (change.kpiLabel) nextCell.kpiLabel = safeStr(change.kpiLabel);
  else delete nextCell.kpiLabel;
 }
 if (change.format !== undefined) {
  const fmt = safeFormat(change.format);
  if (fmt) nextCell.format = fmt;
  else delete nextCell.format;
 }
 if (change.liveRef !== undefined) {
  const normalized = change.liveRef ? normalizeLiveRef(change.liveRef) : null;
  if (normalized) nextCell.liveRef = normalized;
  else delete nextCell.liveRef;
 }

 if (change.raw !== undefined && !change.skipHistory) {
  recordCellHistory(sheet, canon, prevRaw, nextCell.raw, actor, change.at);
 }

 const cleaned = cleanCellRecord(nextCell);
 if (cleaned) sheet.cells[canon] = cleaned;
 else delete sheet.cells[canon];
 return true;
}

function reconcileLocksAfterCellOp(next, doc, sheet, changedKeys, clearedKeys, actor) {
 if (!sheet?.lockedTargets || typeof sheet.lockedTargets !== 'object' || Object.keys(sheet.lockedTargets).length === 0) {
  return next;
 }
 const nextLocks = {...sheet.lockedTargets};
 for (const [k, lock] of Object.entries(nextLocks)) {
  const tKey = parseCellKey(lock?.targetKey || k)?.key;
  const bKey = parseCellKey(lock?.byKey)?.key;
  if (!tKey || !bKey || clearedKeys.has(tKey) || clearedKeys.has(bKey)) {
   delete nextLocks[k];
   continue;
  }
  const tRaw = safeStr(sheet.cells?.[tKey]?.raw).trim();
  if (!tRaw.startsWith('=')) delete nextLocks[k];
 }
 if (Object.keys(nextLocks).length === 0) delete sheet.lockedTargets;
 else sheet.lockedTargets = nextLocks;

 if (!sheet.lockedTargets) return next;
 const res = reconcileLockedTargets(next, sheet.id, {changedKeys, actor});
 if (!res.ok) return doc;
 return res.doc;
}

export function applyCellOp(next, doc, op, actor) {
 switch (op.type) {
  case 'cell:set': {
   if (!canEditArk(next, actor)) return doc;
   const sheet = next.sheets?.[op.sheetId || next.activeSheetId];
   if (!sheet) return doc;
   const collision = resolveEmptyCellCollision(sheet, op, actor);
   const effectiveOp = collision.shifted ? {...op, key: collision.targetKey} : op;
   if (collision.shifted) {
    sheet.rowCount = Math.max(sheet.rowCount || 25, Math.min(500, collision.emptyRow + 1));
   }
   if (!applySingleCellChange(sheet, effectiveOp, actor)) return doc;
   const canon = parseCellKey(effectiveOp.key)?.key;
   if (collision.shifted && canon) {
    sheet.lastAutoShift = {
     actorId: safeStr(actor?.id),
     fromKey: parseCellKey(op.key)?.key || safeStr(op.key),
     toKey: canon,
     at: Date.now()
    };
   }
   const cleared = new Set();
   if (canon && (effectiveOp.clear || effectiveOp.raw === '')) cleared.add(canon);
   const reconciled = reconcileLocksAfterCellOp(next, doc, sheet, canon ? [canon] : [], cleared, actor);
   if (reconciled === doc) return doc;
   const targetSheet = reconciled.sheets?.[sheet.id] || sheet;
   if (sheetHasRenewFormula(targetSheet)) targetSheet.evalNonce = (Number(targetSheet.evalNonce) || 0) + 1;
   return reconciled;
  }
  case 'cell:batch': {
   if (!canEditArk(next, actor)) return doc;
   const sheet = next.sheets?.[op.sheetId || next.activeSheetId];
   if (!sheet || !Array.isArray(op.changes) || op.changes.length === 0) return doc;
   let changed = false;
   const changedKeys = [];
   const cleared = new Set();
   for (const ch of op.changes) {
    if (applySingleCellChange(sheet, ch, actor)) {
     changed = true;
     const canon = parseCellKey(ch?.key)?.key;
     if (canon) {
      changedKeys.push(canon);
      if (ch.clear || ch.raw === '') cleared.add(canon);
     }
    }
   }
   if (!changed) return doc;
   const reconciled = reconcileLocksAfterCellOp(next, doc, sheet, changedKeys, cleared, actor);
   if (reconciled === doc) return doc;
   const targetSheet = reconciled.sheets?.[sheet.id] || sheet;
   if (sheetHasRenewFormula(targetSheet)) targetSheet.evalNonce = (Number(targetSheet.evalNonce) || 0) + 1;
   return reconciled;
  }
  case 'cell:merge': {
   if (!canEditArk(next, actor)) return doc;
   const sheet = next.sheets?.[op.sheetId || next.activeSheetId];
   if (!sheet) return doc;
   const rawBounds = resolveCellMergeRangeFromOp(op, sheet.name);
   if (!rawBounds) return doc;
   const expanded = expandBoundsForMerges(sheet.merges, rawBounds);
   const maxCol = Math.max(0, (sheet.colCount || 10) - 1);
   const maxRow = Math.max(0, (sheet.rowCount || 25) - 1);
   const c1 = Math.max(0, Math.min(maxCol, expanded.c1));
   const c2 = Math.max(c1, Math.min(maxCol, expanded.c2));
   const r1 = Math.max(0, Math.min(maxRow, expanded.r1));
   const r2 = Math.max(r1, Math.min(maxRow, expanded.r2));
   if (c1 === c2 && r1 === r2) return doc;

   const nextMerge = {c1, r1, c2, r2};
   const originKey = cellKey(c1, r1);
   const originRaw = safeStr(sheet.cells?.[originKey]?.raw);
   const collected = [];
   for (let r = r1; r <= r2; r++) {
    for (let c = c1; c <= c2; c++) {
     const k = cellKey(c, r);
     const raw = safeStr(sheet.cells?.[k]?.raw);
     if (raw !== '') collected.push({key: k, raw});
    }
   }
   let targetOriginRaw = originRaw;
   if (typeof op.mergedRaw === 'string') {
    targetOriginRaw = op.mergedRaw;
   } else if (collected.length > 0) {
    if (op.joinValues === false) {
     targetOriginRaw = originRaw !== '' ? originRaw : collected[0].raw;
    } else {
     targetOriginRaw = computeMergedCellRaw(sheet, nextMerge, {
      strategy: op.strategy || 'smart',
      separator: op.separator
     });
    }
   }
   if (targetOriginRaw !== originRaw) {
    applySingleCellChange(sheet, {key: originKey, raw: targetOriginRaw}, actor);
   }
   for (let r = r1; r <= r2; r++) {
    for (let c = c1; c <= c2; c++) {
     if (c === c1 && r === r1) continue;
     const k = cellKey(c, r);
     if (safeStr(sheet.cells?.[k]?.raw) !== '') {
      applySingleCellChange(sheet, {key: k, raw: ''}, actor);
     }
    }
   }
   mergeCellSecurityIntoOrigin(sheet, c1, r1, c2, r2);
   mergeCellMetaIntoOrigin(sheet, c1, r1, c2, r2);
   const existingMerges = Array.isArray(sheet.merges) ? sheet.merges : [];
   sheet.merges = [...existingMerges.filter(m => !mergesOverlap(m, nextMerge)), nextMerge];
   return next;
  }
  case 'cell:unmerge': {
   if (!canEditArk(next, actor)) return doc;
   const sheet = next.sheets?.[op.sheetId || next.activeSheetId];
   if (!sheet || !Array.isArray(sheet.merges) || !sheet.merges.length) return doc;
   const target = resolveCellMergeRangeFromOp(op, sheet.name);
   if (!target) return doc;
   const remaining = sheet.merges.filter(m => !mergesOverlap(m, target));
   if (remaining.length === sheet.merges.length) return doc;
   sheet.merges = remaining;
   return next;
  }
  case 'cell:setMerges': {
   if (!canEditArk(next, actor)) return doc;
   const sheet = next.sheets?.[op.sheetId || next.activeSheetId];
   if (!sheet) return doc;
   const nextMerges = Array.isArray(op.merges) ? op.merges.map(m => normalizeMergeRange(m, sheet.name)).filter(Boolean) : [];
   sheet.merges = nextMerges;
   if (Array.isArray(op.cellChanges)) {
    for (const ch of op.cellChanges) {
     applySingleCellChange(sheet, {...ch, skipHistory: ch.skipHistory ?? false}, actor);
    }
   }
   return next;
  }
  case 'cell:style': {
   if (!canEditArk(next, actor)) return doc;
   const sheet = next.sheets?.[op.sheetId || next.activeSheetId];
   if (!sheet || !Array.isArray(op.keys) || !op.patch) return doc;
   let changed = false;
   for (const key of op.keys) {
    if (applySingleCellChange(sheet, {key, ...op.patch}, actor)) changed = true;
   }
   return changed ? next : doc;
  }
  case 'cell:toggleCheckbox': {
   if (!canEditArk(next, actor)) return doc;
   const sheet = next.sheets?.[op.sheetId || next.activeSheetId];
   if (!sheet) return doc;
   const parsed = parseCellKey(op.key);
   if (!parsed) return doc;
   const cur = safeStr(sheet.cells?.[parsed.key]?.raw).trim().toLowerCase();
   const isOn = cur === 'true' || cur === '1' || cur === 'sant' || cur === 'ja';
   applySingleCellChange(sheet, {key: parsed.key, raw: isOn ? 'false' : 'true'}, actor);
   return reconcileLocksAfterCellOp(next, doc, sheet, [parsed.key], new Set(), actor);
  }
  default:
   return undefined;
 }
}
