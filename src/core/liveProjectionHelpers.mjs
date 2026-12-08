// Hjälpare för radplanering, formelomskrivning, kolumnmetadata och riktad diff i liveProjection (T-1768).
// Ren ESM utan Node-beroenden; hålls < 500 rader.

import {isItemMetaOpType, pruneItemMeta} from './itemMeta.mjs';
import {cellKey, parseCellKey} from '../ark/formula.mjs';

const safeStr = v => (v === null || v === undefined ? '' : String(v));

export const LIVE_PROJECTION_COLUMNS = Object.freeze([
 {key: 'title', title: 'Titel', type: 'text', width: 220},
 {key: 'section', title: 'Sektion', type: 'status', width: 140},
 {key: 'owner', title: 'Ansvarig', type: 'person', width: 130},
 {key: 'value', title: 'Värde', type: 'number', width: 110},
 {key: 'limit', title: 'Gräns / Status', type: 'text', width: 150},
 {key: 'text', title: 'Anteckning', type: 'text', width: 200}
]);

export function rememberOpId(seenOpIds, opId, limit = 256) {
 if (!seenOpIds || !opId) return;
 seenOpIds.add(opId);
 if (seenOpIds.size > limit) {
  const first = seenOpIds.values().next().value;
  if (first !== undefined) seenOpIds.delete(first);
 }
}

export function invertEntityMap(entityMap = {}) {
 const rowToEntity = new Map();
 for (const [k, v] of Object.entries(entityMap || {})) {
  const r = Number(v);
  if (Number.isInteger(r) && r >= 0) rowToEntity.set(r, k);
 }
 return rowToEntity;
}

export function remapFormulaRowRefs(rawFormula, rowRemap) {
 const raw = safeStr(rawFormula);
 if (!raw.startsWith('=') || !rowRemap || rowRemap.size === 0) return raw;
 return raw.replace(/(\$?[A-Z]{1,2})(\$?)(\d+)\b/g, (full, colPart, dollarRow, rowStr) => {
  const oldRow = Number(rowStr) - 1;
  if (!rowRemap.has(oldRow)) return full;
  return `${colPart}${dollarRow}${rowRemap.get(oldRow) + 1}`;
 });
}

export function sanitizeToneOrBg(color) {
 const c = safeStr(color).trim();
 if (/^#[0-9a-f]{6}$/i.test(c) || /^tone:[0-9]$/i.test(c)) return c;
 return '';
}

export function buildSectionOrder(sections, prevEntityMap, tabId) {
 return Object.values(sections || {})
  .filter(s => s && (tabId === '*' || (s.tabId || 'tab_main') === tabId))
  .sort((a, b) => {
   const ra = Number(prevEntityMap?.[`sec:${a.id}`]);
   const rb = Number(prevEntityMap?.[`sec:${b.id}`]);
   const hasA = Number.isInteger(ra);
   const hasB = Number.isInteger(rb);
   if (hasA && hasB) return ra - rb;
   if (hasA) return -1;
   if (hasB) return 1;
   return (a.y || 0) - (b.y || 0) || (a.x || 0) - (b.x || 0) || (a.id < b.id ? -1 : 1);
  });
}

export function buildNotesOrder(notesList, prevEntityMap) {
 return [...notesList].sort((a, b) => {
  const ra = Number(prevEntityMap?.[`note:${a.id}`]);
  const rb = Number(prevEntityMap?.[`note:${b.id}`]);
  const hasA = Number.isInteger(ra);
  const hasB = Number.isInteger(rb);
  if (hasA && hasB) return ra - rb;
  if (hasA) return -1;
  if (hasB) return 1;
  return (a.createdAt || 0) - (b.createdAt || 0) || (a.id < b.id ? -1 : 1);
 });
}

export function resolveFormulaCell(prevSheet, col, oldRow, rowRemap, fallbackRaw = '') {
 if (!Number.isInteger(oldRow) || oldRow < 0) return fallbackRaw;
 const prevCell = prevSheet?.cells?.[cellKey(col, oldRow)];
 if (prevCell && typeof prevCell.raw === 'string' && prevCell.raw.startsWith('=')) {
  return remapFormulaRowRefs(prevCell.raw, rowRemap);
 }
 return fallbackRaw;
}

/** Bygger kolumnmetadata enbart från tillåtna/synliga sektioner (Zero-Leak). */
export function buildColumnsMeta(allowedSections) {
 const sectionOptions = [...allowedSections.map(s => s.title).filter(Boolean), 'Utan sektion'];
 const cols = {};
 LIVE_PROJECTION_COLUMNS.forEach((def, idx) => {
  cols[String(idx)] = {
   title: def.title,
   type: def.type,
   width: def.width,
   ...(def.key === 'section' ? {options: sectionOptions} : {})
  };
 });
 return cols;
}

export function applyRowMetaEntry(rowMeta, cellMeta, rowIdx, meta) {
 const pruned = pruneItemMeta(meta);
 if (!pruned) return;
 rowMeta[String(rowIdx)] = pruned;
 cellMeta[cellKey(0, rowIdx)] = structuredClone(pruned);
}

export function reconcileSectionBudgetLimits(boardDoc, arkDoc, sheetId, binding, overLimitTargets, extractNumFn) {
 const sheet = arkDoc?.sheets?.[sheetId];
 const entityMap = binding?.entityMap || {};
 for (const sec of Object.values(boardDoc.sections || {})) {
  const limit = Number(sec?.budgetLimit);
  if (!Number.isFinite(limit) || limit <= 0) continue;
  let sum = 0;
  for (const n of Object.values(boardDoc.notes || {})) {
   if (!n || n.hidden || n.masked || n.redacted || n.sectionId !== sec.id) continue;
   const val = extractNumFn(n, boardDoc.settings);
   if (Number.isFinite(val)) sum += val;
  }
  const secRow = Number(entityMap[`sec:${sec.id}`]);
  const eRaw = Number.isInteger(secRow) ? safeStr(sheet?.cells?.[cellKey(4, secRow)]?.raw).trim() : '';
  const isAutoFormula = !eRaw || new RegExp(`^=OM\\(D\\d+>${limit};\\s*"Över gräns";\\s*"OK"\\)$`).test(eRaw);
  if (sum > limit) {
   overLimitTargets.sections.set(sec.id, overLimitTargets.sections.get(sec.id) || 'Över gräns');
  } else if (isAutoFormula) {
   overLimitTargets.sections.delete(sec.id);
  }
 }
}

export function buildBoardLimitOps(boardDoc, overLimitTargets, projectionId, sourceOpId) {
 const ops = [];
 for (const sec of Object.values(boardDoc.sections || {})) {
  const badge = overLimitTargets.sections.get(sec.id) || null;
  const want = Boolean(badge);
  if (Boolean(sec.overLimit) !== want || (want && sec.limitBadge !== badge)) {
   ops.push({
    type: 'section.update',
    id: sec.id,
    patch: want ? {overLimit: true, limitBadge: badge} : {overLimit: false},
    sourceProjectionId: projectionId,
    sourceOpId
   });
  }
 }
 for (const note of Object.values(boardDoc.notes || {})) {
  const badge = overLimitTargets.notes.get(note.id) || null;
  const want = Boolean(badge);
  if (Boolean(note.overLimit) !== want || (want && note.limitBadge !== badge)) {
   ops.push({
    type: 'note.update',
    id: note.id,
    patch: want ? {overLimit: true, limitBadge: badge} : {overLimit: false},
    sourceProjectionId: projectionId,
    sourceOpId
   });
  }
 }
 return ops;
}

export function computeDropCoordsInSection(boardDoc, section, excludeId, note = null) {
 if (!section) {
  const maxX = Math.max(80, ...Object.values(boardDoc.sections || {}).map(s => (s.x || 0) + (s.w || 400)));
  return {x: maxX + 80, y: 120};
 }
 const count = Object.values(boardDoc.notes || {}).filter(n => n.sectionId === section.id && n.id !== excludeId).length;
 const nw = Number(note?.w) || 200;
 const nh = Number(note?.h) || 140;
 const rawX = section.x + 24 + (count % 2) * 200;
 const rawY = section.y + 76 + Math.floor(count / 2) * 140;
 const maxX = section.x + Math.max(8, (section.w || 400) - nw - 8);
 const maxY = section.y + Math.max(40, (section.h || 300) - nh - 8);
 return {
  x: Math.round(Math.max(section.x + 8, Math.min(maxX, rawX))),
  y: Math.round(Math.max(section.y + 40, Math.min(maxY, rawY)))
 };
}

export function resolveArkMetaOpRow(arkOp) {
 if (Number.isInteger(Number(arkOp?.row))) return Math.trunc(Number(arkOp.row));
 const target = safeStr(arkOp?.targetId);
 if (target.startsWith('row:')) return Math.trunc(Number(target.slice(4)));
 const rawKey = arkOp?.key || arkOp?.cellKey || (target.startsWith('cell:') ? target.slice(5) : '');
 return parseCellKey(rawKey)?.row ?? null;
}

/** Returnerar berörda cellnycklar för riktade Ark-operationer (`null` = full radsynk). */
export function extractTouchedKeysFromArkOp(arkOp) {
 if (!arkOp || typeof arkOp !== 'object') return null;
 if (isItemMetaOpType(arkOp.type)) return new Set();
 if ((arkOp.type === 'cell:set' || arkOp.type === 'cell:toggleCheckbox') && arkOp.key) {
  const canon = parseCellKey(arkOp.key)?.key;
  return canon ? new Set([canon]) : null;
 }
 if (arkOp.type === 'cell:batch' && Array.isArray(arkOp.changes)) {
  const set = new Set();
  for (const ch of arkOp.changes) {
   const canon = parseCellKey(ch?.key)?.key;
   if (canon) set.add(canon);
  }
  return set.size ? set : null;
 }
 return null;
}
