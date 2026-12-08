// Hjälpfunktioner för att flytta/remappa cellSecurity, declassifiedKeys och cellHistory vid Ark-strukturop.
// Ren ESM utan Node-beroenden.

import {mergeItemMetaList, stripItemMetaForRedacted} from '../core/itemMeta.mjs';
import {normalizeColumnSecurityKey, normalizeRowSecurityKey} from '../core/layerSecurity.mjs';
import {cellKey, parseCellKey} from './formula.mjs';
import {colIndexToLabel} from './formulaRanges.mjs';

function splitSheetPrefix(rawKey) {
 const s = String(rawKey ?? '').trim();
 const bang = s.indexOf('!');
 if (bang > 0) {
  return {prefix: s.slice(0, bang), cellPart: s.slice(bang + 1)};
 }
 return {prefix: null, cellPart: s};
}

function formatWithPrefix(prefix, canonKey) {
 return prefix ? `${prefix}!${canonKey}` : canonKey;
}

function mergeSecurityRecords(records) {
 const labels = [];
 const labelSet = new Set();
 const rules = [];
 const ruleKeys = new Set();
 let inheritParent = true;
 let denyMode = 'redacted';

 for (const rec of records) {
  if (!rec || typeof rec !== 'object') continue;
  if (rec.inheritParent === false) inheritParent = false;
  if (rec.denyMode === 'invisible') denyMode = 'invisible';
  for (const lbl of Array.isArray(rec.labels) ? rec.labels : []) {
   const clean = String(lbl ?? '').trim();
   if (clean && !labelSet.has(clean)) {
    labelSet.add(clean);
    labels.push(clean);
   }
  }
  for (const r of Array.isArray(rec.rules) ? rec.rules : []) {
   if (!r || !r.principalId) continue;
   const effect = r.effect === 'DENY' ? 'DENY' : 'ALLOW';
   const principalId = String(r.principalId).trim();
   const actions = Array.isArray(r.actions) ? [...new Set(r.actions.map(a => String(a).trim()).filter(Boolean))].sort() : ['READ'];
   const sig = `${effect}:${principalId}:${actions.join(',')}`;
   if (!ruleKeys.has(sig)) {
    ruleKeys.add(sig);
    rules.push({principalId, effect, actions});
   }
  }
 }

 return {inheritParent, denyMode, labels, rules};
}

/**
 * Propagerar säkerhetsregler från alla celler i ett sammanslaget område till `originKey`
 * och tar bort eventuella deklassificeringar när nya skyddade celler slås in i origin.
 */
export function mergeCellSecurityIntoOrigin(sheet, c1, r1, c2, r2) {
 if (!sheet || typeof sheet !== 'object') return;
 const originKey = cellKey(c1, r1);
 const hasSecMap = sheet.cellSecurity && typeof sheet.cellSecurity === 'object';
 const declassList = Array.isArray(sheet.declassifiedKeys) ? sheet.declassifiedKeys : null;
 if (!hasSecMap && !declassList) return;

 const rangeCanonSet = new Set();
 const collected = [];
 const matchedRawKeys = [];
 let mergedDeclassifiedSet = null;
 if (declassList) {
  mergedDeclassifiedSet = new Set(
   declassList.map(k => {
    const {prefix, cellPart} = splitSheetPrefix(k);
    if (prefix && prefix !== sheet.id) return String(k);
    return parseCellKey(cellPart)?.key || cellPart.toUpperCase();
   })
  );
 }
 let nonOriginProtected = false;

 for (let r = r1; r <= r2; r++) {
  for (let c = c1; c <= c2; c++) {
   const k = cellKey(c, r);
   rangeCanonSet.add(k);
  }
 }

 if (hasSecMap) {
  for (const [rawK, rec] of Object.entries(sheet.cellSecurity)) {
   const {prefix, cellPart} = splitSheetPrefix(rawK);
   if (prefix && prefix !== sheet.id) continue;
   const canon = parseCellKey(cellPart)?.key || cellPart.toUpperCase();
   if (!rangeCanonSet.has(canon)) continue;
   matchedRawKeys.push(rawK);
   if (rec && typeof rec === 'object') {
    collected.push(rec);
    const hasProtection =
     rec.inheritParent === false || (Array.isArray(rec.labels) && rec.labels.length > 0) || (Array.isArray(rec.rules) && rec.rules.length > 0);
    if (canon !== originKey && hasProtection && !mergedDeclassifiedSet?.has(canon)) {
     nonOriginProtected = true;
    }
   }
  }

  if (collected.length > 0) {
   for (const rk of matchedRawKeys) {
    delete sheet.cellSecurity[rk];
   }
   sheet.cellSecurity[originKey] = mergeSecurityRecords(collected);
  }
 }

 if (declassList) {
  const nextDeclass = [];
  const seen = new Set();
  for (const rawK of declassList) {
   const {prefix, cellPart} = splitSheetPrefix(rawK);
   if (prefix && prefix !== sheet.id) {
    if (!seen.has(rawK)) {
     seen.add(rawK);
     nextDeclass.push(rawK);
    }
    continue;
   }
   const canon = parseCellKey(cellPart)?.key || cellPart.toUpperCase();
   if (rangeCanonSet.has(canon) && canon !== originKey) continue;
   if (nonOriginProtected && canon === originKey) continue;
   if (!seen.has(rawK)) {
    seen.add(rawK);
    nextDeclass.push(rawK);
   }
  }
  sheet.declassifiedKeys = nextDeclass;
 }
}

/**
 * Skiftar `cellSecurity` och `declassifiedKeys` vid rad-/kolumninfogning eller radering.
 */
export function shiftSheetCellSecurity(sheet, dCol, dRow, {minCol = 0, minRow = 0} = {}) {
 if (!sheet || typeof sheet !== 'object') return;
 const shiftKey = rawKey => {
  const {prefix, cellPart} = splitSheetPrefix(rawKey);
  if (prefix && prefix !== sheet.id) return rawKey;
  const parsed = parseCellKey(cellPart);
  if (!parsed) return null;
  if (dRow < 0 && parsed.row >= minRow && parsed.row < minRow - dRow) return null;
  if (dCol < 0 && parsed.col >= minCol && parsed.col < minCol - dCol) return null;
  const newCol = dCol !== 0 && parsed.col >= minCol ? parsed.col + dCol : parsed.col;
  const newRow = dRow !== 0 && parsed.row >= minRow ? parsed.row + dRow : parsed.row;
  if (newCol < 0 || newRow < 0) return null;
  return formatWithPrefix(prefix, cellKey(newCol, newRow));
 };

 if (sheet.cellSecurity && typeof sheet.cellSecurity === 'object') {
  const nextSec = {};
  for (const [rawK, rec] of Object.entries(sheet.cellSecurity)) {
   const moved = shiftKey(rawK);
   if (moved) nextSec[moved] = rec;
  }
  sheet.cellSecurity = nextSec;
 }

 if (Array.isArray(sheet.declassifiedKeys)) {
  const nextDeclass = [];
  const seen = new Set();
  for (const rawK of sheet.declassifiedKeys) {
   const moved = shiftKey(rawK);
   if (moved && !seen.has(moved)) {
    seen.add(moved);
    nextDeclass.push(moved);
   }
  }
  sheet.declassifiedKeys = nextDeclass;
 }

 if (dCol !== 0 && sheet.columnSecurity && typeof sheet.columnSecurity === 'object') {
  const nextColSec = {};
  for (const [rawK, rule] of Object.entries(sheet.columnSecurity)) {
   const col = normalizeColumnSecurityKey(rawK);
   if (col < 0) continue;
   if (dCol < 0 && col >= minCol && col < minCol - dCol) continue;
   const newCol = col >= minCol ? col + dCol : col;
   if (newCol < 0) continue;
   const outKey = /^\d+$/.test(String(rawK).trim()) ? String(newCol) : colIndexToLabel(newCol);
   nextColSec[outKey] = rule;
  }
  sheet.columnSecurity = nextColSec;
 }

 if (dRow !== 0 && sheet.rowSecurity && typeof sheet.rowSecurity === 'object') {
  const nextRowSec = {};
  for (const [rawK, rule] of Object.entries(sheet.rowSecurity)) {
   const row = normalizeRowSecurityKey(rawK);
   if (row < 0) continue;
   if (dRow < 0 && row >= minRow && row < minRow - dRow) continue;
   const newRow = row >= minRow ? row + dRow : row;
   if (newRow >= 0) nextRowSec[String(newRow)] = rule;
  }
  sheet.rowSecurity = nextRowSec;
 }
}

/**
 * Remappar `cellSecurity`, `declassifiedKeys` och `cellHistory` enligt `resolveMovedCoord(col, row) -> {col, row} | null`.
 */
export function remapSheetCellMetadata(sheet, resolveMovedCoord) {
 if (!sheet || typeof sheet !== 'object' || typeof resolveMovedCoord !== 'function') return;
 const remapRawKey = rawKey => {
  const {prefix, cellPart} = splitSheetPrefix(rawKey);
  if (prefix && prefix !== sheet.id) return rawKey;
  const parsed = parseCellKey(cellPart);
  if (!parsed) return rawKey;
  const moved = resolveMovedCoord(parsed.col, parsed.row);
  if (!moved) return formatWithPrefix(prefix, parsed.key);
  return formatWithPrefix(prefix, cellKey(moved.col, moved.row));
 };

 if (sheet.cellSecurity && typeof sheet.cellSecurity === 'object') {
  const nextSec = {};
  for (const [rawK, rec] of Object.entries(sheet.cellSecurity)) {
   nextSec[remapRawKey(rawK)] = rec;
  }
  sheet.cellSecurity = nextSec;
 }

 if (Array.isArray(sheet.declassifiedKeys)) {
  const nextDeclass = [];
  const seen = new Set();
  for (const rawK of sheet.declassifiedKeys) {
   const mapped = remapRawKey(rawK);
   if (!seen.has(mapped)) {
    seen.add(mapped);
    nextDeclass.push(mapped);
   }
  }
  sheet.declassifiedKeys = nextDeclass;
 }

 if (sheet.cellHistory && typeof sheet.cellHistory === 'object') {
  const nextHist = {};
  for (const [rawK, list] of Object.entries(sheet.cellHistory)) {
   const mapped = remapRawKey(rawK);
   nextHist[mapped] = Array.isArray(list) ? [...list] : list;
  }
  sheet.cellHistory = nextHist;
 }

 if (sheet.cellMeta && typeof sheet.cellMeta === 'object') {
  const nextCellMeta = {};
  for (const [rawK, meta] of Object.entries(sheet.cellMeta)) {
   const mapped = remapRawKey(rawK);
   nextCellMeta[mapped] = meta;
  }
  sheet.cellMeta = nextCellMeta;
 }

 if (sheet.rowMeta && typeof sheet.rowMeta === 'object') {
  const maxCol = Math.max(1, (sheet.colCount || 10) - 1);
  const nextRowMeta = {};
  for (const [rStr, meta] of Object.entries(sheet.rowMeta)) {
   const r = Number(rStr);
   if (!Number.isInteger(r)) continue;
   const m0 = resolveMovedCoord(0, r);
   const mLast = resolveMovedCoord(maxCol, r);
   const targetRow = m0 && mLast && m0.row === mLast.row ? m0.row : r;
   nextRowMeta[String(targetRow)] = meta;
  }
  sheet.rowMeta = nextRowMeta;
 }

 if (sheet.lockedTargets && typeof sheet.lockedTargets === 'object') {
  const nextLocks = {};
  for (const [rawTKey, lock] of Object.entries(sheet.lockedTargets)) {
   if (!lock || typeof lock !== 'object') continue;
   const nextT = remapRawKey(lock.targetKey || rawTKey);
   const nextB = lock.byKey ? remapRawKey(lock.byKey) : '';
   nextLocks[nextT] = {...lock, targetKey: nextT, ...(nextB ? {byKey: nextB} : {})};
  }
  sheet.lockedTargets = nextLocks;
 }
}

/**
 * Slår ihop `cellMeta` från alla celler i ett sammanslaget område in i `originKey`.
 */
export function mergeCellMetaIntoOrigin(sheet, c1, r1, c2, r2) {
 if (!sheet?.cellMeta || typeof sheet.cellMeta !== 'object') return;
 const originKey = cellKey(c1, r1);
 const collected = [];
 if (sheet.cellMeta[originKey]) collected.push(sheet.cellMeta[originKey]);
 for (let r = r1; r <= r2; r++) {
  for (let c = c1; c <= c2; c++) {
   const k = cellKey(c, r);
   if (k !== originKey && sheet.cellMeta[k]) collected.push(sheet.cellMeta[k]);
   delete sheet.cellMeta[k];
  }
 }
 const merged = mergeItemMetaList(collected);
 if (merged) sheet.cellMeta[originKey] = merged;
}

/**
 * Zero-Leak-projicering av `cellMeta` och `rowMeta` i `projectArkSheetForPrincipal`.
 * @param {Record<string, any> | null | undefined} rawSheet
 * @param {Record<string, any>} taintByKey
 * @param {(key: string) => boolean} isKeyAllowed
 * @param {boolean} sheetAccessAllowed
 */
export function projectSheetItemMetaForPrincipal(rawSheet, taintByKey, isKeyAllowed, sheetAccessAllowed) {
 let cellMeta;
 if (rawSheet?.cellMeta && typeof rawSheet.cellMeta === 'object') {
  cellMeta = {};
  for (const [k, meta] of Object.entries(rawSheet.cellMeta)) {
   const canon = parseCellKey(k)?.key || k.toUpperCase();
   if (isKeyAllowed(canon)) {
    cellMeta[canon] = structuredClone(meta);
   } else {
    const stripped = stripItemMetaForRedacted(meta);
    if (stripped !== undefined) cellMeta[canon] = stripped;
   }
  }
 }

 let rowMeta;
 if (rawSheet?.rowMeta && typeof rawSheet.rowMeta === 'object') {
  rowMeta = {};
  const blockedRows = new Set();
  const checkKeys = new Set([
   ...Object.keys(rawSheet.cells || {}),
   ...Object.keys(rawSheet.cellSecurity || {}),
   ...Object.keys(rawSheet.cellMeta || {}),
   ...Object.keys(taintByKey || {})
  ]);
  for (const rawK of checkKeys) {
   const parsed = parseCellKey(rawK);
   if (!parsed) continue;
   if (!isKeyAllowed(parsed.key)) blockedRows.add(parsed.row);
  }
  for (const [rStr, meta] of Object.entries(rawSheet.rowMeta)) {
   const r = Number(rStr);
   if (!sheetAccessAllowed || !Number.isInteger(r) || blockedRows.has(r)) {
    const stripped = stripItemMetaForRedacted(meta);
    if (stripped !== undefined) rowMeta[rStr] = stripped;
    continue;
   }
   rowMeta[rStr] = structuredClone(meta);
  }
 }

 return {cellMeta, rowMeta};
}
