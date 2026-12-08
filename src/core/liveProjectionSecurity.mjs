// Zero-Leak ReBAC-filtrering, ItemMeta-brygga, sifferparsning och gränsdetektering för liveProjection (T-1768).
// Ren ESM utan Node-beroenden eller sidoeffekter; körs i både server och webbläsare.

import {mergeItemMetaList, normalizeItemMeta, pruneItemMeta, stripItemMetaForRedacted} from './itemMeta.mjs';
import {expandPrincipalIds} from './security.mjs';
import {extractCellPrecedents} from '../ark/deps.mjs';
import {parseCellKey, parseNumericInput} from '../ark/formula.mjs';

/** @typedef {import('../types/core.d.mts').ItemMeta} ItemMeta */
/** @typedef {import('../types/core.d.mts').PrincipalContext} PrincipalContext */

const safeStr = v => (v === null || v === undefined ? '' : String(v));

function ruleMatches(rule, expandedPrincipals, action) {
 if (!rule || !expandedPrincipals.has(rule.principalId)) return false;
 return Array.isArray(rule.actions) && (rule.actions.includes(action) || rule.actions.includes('*'));
}

/** Utvärderar strikt Zero-Leak ReBAC för en Board-entitet (sektion eller lapp). */
export function resolveBoardEntityVisibility(entity, boardDoc, principalCtx = null, parentSection = null) {
 if (!entity || typeof entity !== 'object') return {allowed: false, denyMode: 'invisible', labelHint: null};
 const principalId = safeStr(principalCtx?.principalId).trim();
 const tabId = entity.tabId || 'tab_main';
 const tabs = Array.isArray(boardDoc?.settings?.tabs) ? boardDoc.settings.tabs : [];
 const tab = tabs.find(t => t?.id === tabId);
 if (tab?.hidden) {
  const actorName = safeStr(principalCtx?.actor?.name).trim();
  const isAdmin = principalCtx?.actor?.role === 'admin';
  const isMember = actorName && Array.isArray(tab.members) && tab.members.includes(actorName);
  if (!isAdmin && !isMember) return {allowed: false, denyMode: 'invisible', labelHint: null};
 }

 if (entity.visibility === 'private' && (!principalId || principalId !== entity.authorId)) {
  return {allowed: false, denyMode: 'invisible', labelHint: 'Privat'};
 }
 if (entity.hidden || entity.masked) {
  if (!principalId || principalId !== entity.authorId) {
   return {
    allowed: false,
    denyMode: entity.denyMode === 'invisible' ? 'invisible' : 'redacted',
    labelHint: 'Hemlig'
   };
  }
 }
 if (entity.redacted) {
  return {
   allowed: false,
   denyMode: entity.denyMode === 'invisible' ? 'invisible' : 'redacted',
   labelHint: safeStr(entity.labelHint || '') || null
  };
 }

 const sec = entity.security && typeof entity.security === 'object' ? entity.security : null;
 const parentSec = parentSection?.security && typeof parentSection.security === 'object' ? parentSection.security : null;
 const inheritParent = sec ? sec.inheritParent !== false : true;
 const chain = [];
 if (inheritParent && parentSec) chain.push(parentSec);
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
   if (r.effect === 'DENY' && ruleMatches(r, expanded, action)) {
    return {allowed: false, denyMode, labelHint};
   }
  }
 }
 if (labelRegistry) {
  for (const lblId of labels) {
   const def = labelRegistry.labels?.get?.(lblId);
   if (!def) continue;
   if ((def.rules || []).some(r => r.effect === 'DENY' && ruleMatches(r, expanded, action))) {
    return {allowed: false, denyMode, labelHint};
   }
   if (def.restricted && !(def.rules || []).some(r => r.effect === 'ALLOW' && ruleMatches(r, expanded, action))) {
    return {allowed: false, denyMode, labelHint};
   }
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

/** Bygger effektiv `ItemMeta` från `note.meta` + eventuella äldre Board-reaktioner/kommentarer/poäng. */
export function buildNoteEffectiveMeta(note) {
 if (!note || typeof note !== 'object') return undefined;
 const base = normalizeItemMeta(note.meta);
 const legacy = {};
 if (note.reactions && typeof note.reactions === 'object') {
  const rx = {};
  for (const [em, list] of Object.entries(note.reactions)) {
   if (Array.isArray(list) && list.length) rx[em] = [...list];
  }
  if (Object.keys(rx).length) legacy.reactions = rx;
 }
 if (Array.isArray(note.comments) && note.comments.length) {
  legacy.comments = note.comments.map(c => ({
   id: c.id,
   by: c.authorId || 'anon',
   byName: c.authorName || 'Deltagare',
   text: c.text,
   at: Number(c.createdAt) || 0,
   visibility: c.visibility || 'all'
  }));
 }
 if (note.points && typeof note.points === 'object' && Object.keys(note.points).length) {
  legacy.votes = {...note.points};
 } else if (Array.isArray(note.picks) && note.picks.length && !base.votes) {
  const votes = {};
  for (const pid of note.picks) votes[pid] = 1;
  legacy.votes = votes;
 }
 return pruneItemMeta(mergeItemMetaList([legacy, base]));
}

/** Strippar all känslig metadata för skyddade rader (0 bytes läcka). */
export function stripProtectedEntityMeta(meta = null) {
 return stripItemMetaForRedacted(meta);
}

/** Extraherar numeriskt fält (`budget` / `effort` / `value` / poäng / parsat tal) från en Board-lapp. */
export function extractNoteNumericValue(note, settings = null) {
 if (!note || typeof note !== 'object') return null;
 for (const field of ['budget', 'effort', 'value']) {
  const raw = note[field];
  if (raw !== undefined && raw !== null && raw !== '' && Number.isFinite(Number(raw))) {
   return Number(raw);
  }
 }
 if (settings?.pickMode === 'points' && note.points && typeof note.points === 'object') {
  let sum = 0;
  for (const v of Object.values(note.points)) sum += Number(v) || 0;
  if (sum > 0) return sum;
 }
 const combined = [safeStr(note.text), safeStr(note.title)].filter(Boolean).join('\n');
 if (!combined) return null;
 const tagged = combined.match(/(?:budget|belopp|kostnad|timmar|effort|poäng|pris)\s*[:=]\s*([-+]?\d[\d\s.,]*)/i);
 if (tagged) {
  const parsed = parseNumericInput(tagged[1]);
  if (parsed && Number.isFinite(parsed.numeric)) return parsed.numeric;
 }
 const unitMatch = combined.match(/(?:^|\s)([-+]?\d[\d\s.,]*)\s*(?:kr|sek|eur|usd|€|\$|h|tim|p)\b/i);
 if (unitMatch) {
  const parsed = parseNumericInput(unitMatch[1]);
  if (parsed && Number.isFinite(parsed.numeric)) return parsed.numeric;
 }
 const pure = parseNumericInput(combined.trim());
 if (pure && Number.isFinite(pure.numeric)) return pure.numeric;
 return null;
}

/** Identifierar sektioner och lappar som flaggats som "Över gräns" av Ark-formler eller =KONTROLL. */
export function extractOverLimitTargets(arkDoc, sheetId, binding, evalCells = {}) {
 const sheet = arkDoc?.sheets?.[sheetId];
 const entityMap = binding?.entityMap || {};
 if (!sheet || !evalCells) return {sections: new Map(), notes: new Map()};

 const rowToEntity = new Map();
 for (const [ek, rStr] of Object.entries(entityMap)) {
  const r = Number(rStr);
  if (!Number.isInteger(r)) continue;
  if (ek.startsWith('sec:')) rowToEntity.set(r, {kind: 'section', id: ek.slice(4)});
  else if (ek.startsWith('note:')) rowToEntity.set(r, {kind: 'note', id: ek.slice(5)});
 }

 const sections = new Map();
 const notes = new Map();
 const flagTarget = (target, badge) => {
  if (!target) return;
  if (target.kind === 'section') sections.set(target.id, badge);
  else notes.set(target.id, badge);
 };

 for (const [k, rec] of Object.entries(evalCells)) {
  if (!rec || rec.redacted) continue;
  const isFailAssert = Boolean(rec.assertion && rec.assertion.passed === false);
  const disp = safeStr(rec.display ?? rec.value ?? '').trim();
  const isOverText = /över\s*gräns|over\s*limit/i.test(disp);
  if (!isFailAssert && !isOverText) continue;

  const badge = isFailAssert ? safeStr(rec.assertion.message || 'Över gräns').slice(0, 48) : disp.slice(0, 48) || 'Över gräns';
  const parsed = parseCellKey(k);
  if (!parsed) continue;
  const direct = rowToEntity.get(parsed.row);
  if (direct) {
   flagTarget(direct, badge);
   continue;
  }
  const prec = extractCellPrecedents(arkDoc, sheetId, k);
  const touchedTargets = new Map();
  for (const pk of prec.sameSheetKeys || []) {
   const pp = parseCellKey(pk);
   const ent = pp ? rowToEntity.get(pp.row) : null;
   if (ent) touchedTargets.set(`${ent.kind}:${ent.id}`, ent);
  }
  if (touchedTargets.size === 1) {
   flagTarget([...touchedTargets.values()][0], badge);
  }
 }

 return {sections, notes};
}
