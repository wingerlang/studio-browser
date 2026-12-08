// Dokumentmetadata, formateringsregler, regel-mallar, namngivna områden och förslagsgrenar för Concept | Ark.

import {applyItemMetaOp, isItemMetaOpType, pruneItemMeta} from '../core/itemMeta.mjs';
import {sanitizeImageUrl} from '../core/sanitize.mjs';
import {applyLiveWidgetUpdate} from '../suite/liveWidgets.mjs';
import {buildProposalRecord} from './assertions.mjs';
import {normalizeFormatRule} from './formatRules.mjs';
import {parseCellKey, parseRangeRef} from './formulaRanges.mjs';
import {applyGroupEstimateOp} from './groupEstimate.mjs';
import {collapseMultiverseToWorld} from './multiverse.mjs';
import {canEditArk, nextId, safeStr} from './modelState.mjs';
import {applyLockTarget} from './reverseSolve.mjs';
import {extractTemplateRulesFromSheet, instantiateRuleTemplate, mergeRuleTemplates, normalizeRuleTemplate} from './ruleTemplates.mjs';

function applySheetItemMetaOp(next, doc, op, actor) {
 const sheet = next.sheets?.[op.sheetId || next.activeSheetId];
 if (!sheet || actor?.role === 'viewer' || (next.closedAt && actor?.role !== 'admin')) return doc;
 if (op.type === 'meta:setIcon' && !canEditArk(next, actor)) return doc;
 const rawTarget = safeStr(op.targetId);
 const isRowTarget = rawTarget.startsWith('row:') || (op.row !== undefined && op.row !== null && !op.key && !op.cellKey);
 if (isRowTarget) {
  const rowIdx = Math.trunc(Number(rawTarget.startsWith('row:') ? rawTarget.slice(4) : op.row));
  if (!Number.isInteger(rowIdx) || rowIdx < 0 || rowIdx >= 500) return doc;
  const rowKey = String(rowIdx);
  sheet.rowMeta = {...(sheet.rowMeta || {})};
  const prev = pruneItemMeta(sheet.rowMeta[rowKey]);
  const updated = pruneItemMeta(applyItemMetaOp(prev, op, actor, op.at));
  if (JSON.stringify(prev ?? null) === JSON.stringify(updated ?? null)) return doc;
  if (updated) sheet.rowMeta[rowKey] = updated;
  else delete sheet.rowMeta[rowKey];
  return next;
 }
 const rawKey = op.key || op.cellKey || (rawTarget.startsWith('cell:') ? rawTarget.slice(5) : rawTarget);
 const parsed = parseCellKey(rawKey);
 if (!parsed) return doc;
 sheet.cellMeta = {...(sheet.cellMeta || {})};
 const prev = pruneItemMeta(sheet.cellMeta[parsed.key]);
 const updated = pruneItemMeta(applyItemMetaOp(prev, op, actor, op.at));
 if (JSON.stringify(prev ?? null) === JSON.stringify(updated ?? null)) return doc;
 if (updated) sheet.cellMeta[parsed.key] = updated;
 else delete sheet.cellMeta[parsed.key];
 return next;
}

export function applyRuleAndMetaOp(next, doc, op, actor, isAdmin, applyOpFn) {
 if (isItemMetaOpType(op.type)) return applySheetItemMetaOp(next, doc, op, actor);
 if (op.type.startsWith('groupEstimate:')) {
  const geRes = applyGroupEstimateOp(next, doc, op, actor, canEditArk(next, actor));
  if (geRes !== undefined) return geRes;
 }
 switch (op.type) {
  case 'multiverse:collapse': {
   if (!canEditArk(next, actor)) return doc;
   const res = collapseMultiverseToWorld(next, op.sheetId || next.activeSheetId, op.key, op.branch === 'b' ? 'b' : 'a', actor);
   if (!res.ok) return doc;
   const sid = op.sheetId || next.activeSheetId;
   next.sheets[sid] = res.doc.sheets[sid];
   return next;
  }
  case 'ark:setTitle': {
   if (!canEditArk(next, actor)) return doc;
   next.title = safeStr(op.title).trim() || 'Concept | Ark';
   return next;
  }
  case 'ark:setTheme': {
   if (!isAdmin) return doc;
   if (op.theme) next.theme = safeStr(op.theme);
   return next;
  }
  case 'ark:setWatermark': {
   if (!isAdmin) return doc;
   next.watermark = {
    preset: safeStr(op.watermark?.preset || 'none'),
    text: safeStr(op.watermark?.text),
    imageUrl: sanitizeImageUrl(op.watermark?.imageUrl)
   };
   return next;
  }
  case 'ark:setTimer': {
   if (!isAdmin) return doc;
   next.timer = op.timer?.endsAt ? {endsAt: Number(op.timer.endsAt), durationMs: Number(op.timer.durationMs || 0), label: safeStr(op.timer.label)} : null;
   return next;
  }
  case 'widget.update': {
   const isLockedOrFrozen = Boolean(next.locked || next.frozen || next.closedAt || next.settings?.frozen);
   const isGuest = !actor || actor.role === 'guest' || actor.isGuest === true || actor.via === 'name' || String(actor.id ?? '').startsWith('g:');
   const isViewer = actor?.role === 'viewer';
   const canEdit = isAdmin || (!isLockedOrFrozen && !isGuest && !isViewer && canEditArk(next, actor));
   const allowGuestPoll = !isLockedOrFrozen && !isViewer;
   const prevWidgets = next.liveWidgets && typeof next.liveWidgets === 'object' && !Array.isArray(next.liveWidgets) ? next.liveWidgets : {};
   const res = applyLiveWidgetUpdate(prevWidgets, op, actor, Number.isFinite(Number(op.now)) ? Number(op.now) : Date.now(), {
    canEdit,
    allowGuestPoll,
    participants: []
   });
   if (!res.ok) return doc;
   next.liveWidgets = res.state;
   return next;
  }
  case 'ark:setPermissions': {
   if (!isAdmin) return doc;
   next.permissions = {editMode: op.editMode === 'admin' ? 'admin' : 'collab'};
   return next;
  }
  case 'ark:rerollSeed': {
   if (!canEditArk(next, actor)) return doc;
   if (op.randomSeed !== undefined || op.randomSeeds !== undefined || op.evalNonces !== undefined) {
    if (op.randomSeed !== undefined) next.randomSeed = safeStr(op.randomSeed) || next.id || 'ark_seed';
    if (op.randomSeeds && typeof op.randomSeeds === 'object') next.randomSeeds = {...op.randomSeeds};
    if (op.evalNonces && typeof op.evalNonces === 'object') {
     for (const [sid, val] of Object.entries(op.evalNonces)) {
      if (next.sheets?.[sid]) next.sheets[sid].evalNonce = Number(val) || 0;
     }
    }
    return next;
   }
   if (op.group) {
    const groupKey = safeStr(op.group).trim();
    if (!groupKey) return doc;
    next.randomSeeds = {...(next.randomSeeds || {}), [groupKey]: safeStr(op.seed).trim() || nextId('seed')};
    return next;
   }
   next.randomSeed = safeStr(op.seed).trim() || nextId('seed');
   if (op.all) {
    const updatedGroups = {...(next.randomSeeds || {})};
    for (const k of Object.keys(updatedGroups)) {
     updatedGroups[k] = nextId('seed');
    }
    next.randomSeeds = updatedGroups;
    for (const s of Object.values(next.sheets || {})) {
     if (s) s.evalNonce = (Number(s.evalNonce) || 0) + 1;
    }
   }
   return next;
  }

  case 'formatRule:upsert': {
   if (!canEditArk(next, actor)) return doc;
   const sheet = next.sheets?.[op.sheetId || next.activeSheetId];
   if (!sheet || !op.rule || typeof op.rule !== 'object') return doc;
   const rules = Array.isArray(sheet.formatRules) ? [...sheet.formatRules] : [];
   const idx = op.rule.id ? rules.findIndex(r => r?.id === op.rule.id) : -1;
   const normalized = normalizeFormatRule(op.rule, {existing: idx >= 0 ? rules[idx] : null});
   if (idx >= 0) rules[idx] = normalized;
   else rules.push(normalized);
   sheet.formatRules = rules;
   return next;
  }
  case 'formatRule:delete': {
   if (!canEditArk(next, actor)) return doc;
   const sheet = next.sheets?.[op.sheetId || next.activeSheetId];
   if (!sheet || !Array.isArray(sheet.formatRules)) return doc;
   const delSet = Array.isArray(op.ruleIds) ? new Set(op.ruleIds) : op.ruleId ? new Set([op.ruleId]) : null;
   if (!delSet || delSet.size === 0) return doc;
   const nextRules = sheet.formatRules.filter(r => !delSet.has(r?.id));
   if (nextRules.length === sheet.formatRules.length) return doc;
   sheet.formatRules = nextRules;
   return next;
  }
  case 'ruleTemplate:save': {
   if (!canEditArk(next, actor)) return doc;
   if (!op.template && !op.name) return doc;
   const sheet = next.sheets?.[op.sheetId || next.activeSheetId];
   const src = op.template && typeof op.template === 'object' ? op.template : op;
   const rulesInput = Array.isArray(src.rules) && src.rules.length ? src.rules : sheet ? extractTemplateRulesFromSheet(sheet, {scope: op.scope || null}) : [];
   if (!rulesInput.length) return doc;
   next.ruleTemplates = {...(next.ruleTemplates || {})};
   const existing = src.id && next.ruleTemplates[src.id] ? next.ruleTemplates[src.id] : null;
   const normalized = normalizeRuleTemplate({...src, rules: rulesInput}, {existing});
   next.ruleTemplates[normalized.id] = normalized;
   return next;
  }
  case 'ruleTemplate:delete': {
   if (!canEditArk(next, actor)) return doc;
   const id = safeStr(op.id).trim();
   if (!id || !next.ruleTemplates?.[id]) return doc;
   next.ruleTemplates = {...next.ruleTemplates};
   delete next.ruleTemplates[id];
   return next;
  }
  case 'ruleTemplate:apply': {
   if (!canEditArk(next, actor)) return doc;
   const sheet = next.sheets?.[op.sheetId || next.activeSheetId];
   if (!sheet) return doc;
   const allTemplates = mergeRuleTemplates(next.ruleTemplates || {});
   const tpl = Array.isArray(op.rules) ? {rules: op.rules} : allTemplates.find(t => t.id === op.templateId);
   if (!tpl || !Array.isArray(tpl.rules) || !tpl.rules.length) return doc;
   const newRules = instantiateRuleTemplate(tpl, {
    scope: op.scope,
    fallbackCol: Number(op.fallbackCol) || 0,
    ruleIds: Array.isArray(op.ruleIds) ? op.ruleIds : []
   });
   const existing = Array.isArray(sheet.formatRules) ? [...sheet.formatRules] : [];
   const targetScope = newRules[0]?.scope;
   const filtered = op.replaceScope === true && targetScope ? existing.filter(r => r?.scope !== targetScope) : existing;
   sheet.formatRules = [...filtered, ...newRules];
   return next;
  }

  case 'range:upsert': {
   if (!canEditArk(next, actor)) return doc;
   const sheet = next.sheets?.[op.sheetId || next.activeSheetId];
   if (!sheet) return doc;
   const name = safeStr(op.name).trim().slice(0, 60);
   const rawRange = op.range !== undefined ? op.range : op.ref;
   const range = safeStr(rawRange).trim().toUpperCase();
   if (!name || !parseRangeRef(range)) return doc;
   const existingById = op.id && sheet.namedRanges?.[op.id] ? sheet.namedRanges[op.id] : null;
   const existingByName = !existingById ? Object.values(sheet.namedRanges || {}).find(r => String(r?.name || '').toLowerCase() === name.toLowerCase()) : null;
   const existing = existingById || existingByName;
   const id = existing?.id || op.id || nextId('nr');
   const visibility = ['org', 'public-approved'].includes(op.visibility) ? op.visibility : (existing?.visibility ?? 'org');
   sheet.namedRanges[id] = {
    id,
    name,
    range,
    kind: op.kind === 'kpi' ? 'kpi' : existing?.kind === 'kpi' && !op.kind ? 'kpi' : 'range',
    visibility,
    createdAt: existing?.createdAt || Date.now(),
    updatedAt: Date.now()
   };
   return next;
  }
  case 'range:delete': {
   if (!canEditArk(next, actor)) return doc;
   const sheet = next.sheets?.[op.sheetId || next.activeSheetId];
   if (!sheet) return doc;
   const targetId = op.id
    ? op.id
    : Object.values(sheet.namedRanges || {}).find(r => String(r?.name || '').toLowerCase() === safeStr(op.name).trim().toLowerCase())?.id;
   if (!targetId || !sheet.namedRanges?.[targetId]) return doc;
   delete sheet.namedRanges[targetId];
   return next;
  }

  case 'target:lock': {
   if (!canEditArk(next, actor)) return doc;
   const sid = op.sheetId || next.activeSheetId;
   const res = applyLockTarget(next, sid, op, actor);
   return res.ok ? res.doc : doc;
  }
  case 'target:unlock': {
   if (!canEditArk(next, actor)) return doc;
   const sid = op.sheetId || next.activeSheetId;
   const sheet = next.sheets?.[sid];
   if (!sheet?.lockedTargets || typeof sheet.lockedTargets !== 'object') return doc;
   const tKey = parseCellKey(op.targetKey)?.key;
   const matchKey =
    (tKey && sheet.lockedTargets[tKey] ? tKey : null) ||
    Object.keys(sheet.lockedTargets).find(k => (op.id && sheet.lockedTargets[k]?.id === op.id) || (tKey && sheet.lockedTargets[k]?.targetKey === tKey));
   if (!matchKey) return doc;
   delete sheet.lockedTargets[matchKey];
   if (Object.keys(sheet.lockedTargets).length === 0) delete sheet.lockedTargets;
   if (op.restoreByKey && op.restoreInputRaw !== undefined) {
    const rbKey = parseCellKey(op.restoreByKey)?.key;
    if (rbKey) {
     const rawStr = safeStr(op.restoreInputRaw);
     const prevCell = sheet.cells?.[rbKey];
     if (rawStr === '' && (!prevCell || Object.keys(prevCell).every(k => k === 'raw' || k === 'updatedBy' || k === 'updatedById'))) {
      delete sheet.cells[rbKey];
     } else {
      sheet.cells[rbKey] = {...(prevCell || {}), raw: rawStr};
     }
    }
   }
   return next;
  }

  case 'proposal:create': {
   if (!canEditArk(next, actor)) return doc;
   const ops = Array.isArray(op.ops) ? op.ops : [];
   if (!ops.length) return doc;
   next.proposals = {...(next.proposals || {})};
   const rec = buildProposalRecord(next, ops, {
    id: op.id,
    title: op.title,
    summary: op.summary,
    source: op.source || 'ai',
    author: op.author || actor
   });
   if (!rec.ops.length) return doc;
   next.proposals[rec.id] = rec;
   return next;
  }
  case 'proposal:accept': {
   if (!canEditArk(next, actor)) return doc;
   const existing = next.proposals?.[op.id];
   if (!existing || existing.status === 'accepted') return doc;
   let cur = next;
   cur.proposals = {...cur.proposals};
   for (const subOp of Array.isArray(existing.ops) ? existing.ops : []) {
    if (!subOp || typeof subOp.type !== 'string') continue;
    if (subOp.type === 'proposal:accept' || subOp.type === 'proposal:create' || subOp.type === 'proposal:discard') continue;
    cur = applyOpFn(cur, subOp, actor, {skipEditLog: true});
   }
   cur.proposals = {...(cur.proposals || {})};
   if (op.remove === true) {
    delete cur.proposals[op.id];
   } else {
    cur.proposals[op.id] = {
     ...existing,
     status: 'accepted',
     decidedAt: Date.now(),
     decidedBy: safeStr(actor?.name || actor?.id || 'Användare')
    };
   }
   return cur;
  }
  case 'proposal:discard': {
   if (!canEditArk(next, actor)) return doc;
   if (!next.proposals?.[op.id]) return doc;
   next.proposals = {...next.proposals};
   delete next.proposals[op.id];
   return next;
  }
  case 'projection:bind': {
   if (!canEditArk(next, actor)) return doc;
   const sheet = next.sheets?.[op.sheetId || next.activeSheetId];
   const b = op.binding;
   if (!sheet || !b || typeof b !== 'object' || !b.id || !b.sourceRoomId) return doc;
   const existing = Array.isArray(sheet.projectionBindings) ? [...sheet.projectionBindings] : [];
   const idx = existing.findIndex(item => item?.id === b.id);
   const clean = structuredClone(b);
   if (idx >= 0) existing[idx] = clean;
   else existing.push(clean);
   sheet.projectionBindings = existing;
   return next;
  }
  case 'projection:unbind': {
   if (!canEditArk(next, actor)) return doc;
   const sheet = next.sheets?.[op.sheetId || next.activeSheetId];
   if (!sheet || !Array.isArray(sheet.projectionBindings)) return doc;
   const filtered = sheet.projectionBindings.filter(b => b?.id !== op.id && b?.sourceRoomId !== op.sourceRoomId);
   if (filtered.length === sheet.projectionBindings.length) return doc;
   if (filtered.length) sheet.projectionBindings = filtered;
   else delete sheet.projectionBindings;
   return next;
  }
  case 'projection:syncSheet': {
   if (!canEditArk(next, actor)) return doc;
   const sheet = next.sheets?.[op.sheetId || next.activeSheetId];
   const patch = op.sheetPatch;
   if (!sheet || !patch || typeof patch !== 'object') return doc;
   if (patch.columns && typeof patch.columns === 'object') sheet.columns = structuredClone(patch.columns);
   if (patch.cells && typeof patch.cells === 'object') sheet.cells = structuredClone(patch.cells);
   if ('rowMeta' in patch) {
    if (patch.rowMeta && Object.keys(patch.rowMeta).length) sheet.rowMeta = structuredClone(patch.rowMeta);
    else delete sheet.rowMeta;
   }
   if ('cellMeta' in patch) {
    if (patch.cellMeta && Object.keys(patch.cellMeta).length) sheet.cellMeta = structuredClone(patch.cellMeta);
    else delete sheet.cellMeta;
   }
   if ('cellSecurity' in patch) {
    if (patch.cellSecurity && Object.keys(patch.cellSecurity).length) sheet.cellSecurity = structuredClone(patch.cellSecurity);
    else delete sheet.cellSecurity;
   }
   if (Number.isInteger(patch.rowCount) && patch.rowCount >= 5) sheet.rowCount = Math.min(500, patch.rowCount);
   if (Number.isInteger(patch.colCount) && patch.colCount >= 3) sheet.colCount = Math.min(52, patch.colCount);
   if (Number.isInteger(patch.frozenRows) && patch.frozenRows >= 0) sheet.frozenRows = Math.min(10, patch.frozenRows);
   if (op.binding && typeof op.binding === 'object') {
    const existing = Array.isArray(sheet.projectionBindings) ? [...sheet.projectionBindings] : [];
    const idx = existing.findIndex(item => item?.id === op.binding.id);
    const clean = structuredClone(op.binding);
    if (idx >= 0) existing[idx] = clean;
    else existing.push(clean);
    sheet.projectionBindings = existing;
   }
   return next;
  }
  default:
   return undefined;
 }
}
