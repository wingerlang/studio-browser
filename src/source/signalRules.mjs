// Lager-3 Concept-DSL signalregler (`när ... → föreslå ...`), reversibel `appliedByRuleId`-spårning,
// `rule:revert` samt säkerhetspartitionering för Source-objekt (`private` -> `partitionStore`, 0 bytes i `nodes.json`).
// Ren webbläsarkompatibel ESM utan Node-beroenden (< 500 rader).

import {parseDslRule} from '../core/dslGrammar.mjs';
import {requiresSecurityPartition} from '../core/security.mjs';

const SOURCE_OBJECT_KINDS = new Set([
 'photo',
 'card',
 'event',
 'kpi',
 'person',
 'note',
 'file',
 'org-node',
 'mail',
 'decision',
 'chat',
 'broadcast',
 'mention',
 'comment'
]);
const SOURCE_STATUSES = new Set(['inbox', 'approved', 'archived', 'hidden']);
const SOURCE_VISIBILITIES = new Set(['private', 'org', 'public-approved']);

const SOURCE_KIND_ALIASES = Object.freeze({
 mail: 'mejl',
 email: 'mejl',
 graph_mail: 'mejl',
 eml: 'mejl',
 mejl: 'mejl',
 calendar: 'kalender',
 outlook: 'kalender',
 outlook_calendar: 'kalender',
 ics: 'kalender',
 kalender: 'kalender',
 manual: 'manuell',
 manuell: 'manuell',
 power_automate: 'webhook',
 powerautomate: 'webhook',
 webhook: 'webhook'
});

const OBJECT_TYPE_ALIASES = Object.freeze({
 mail: 'mejl',
 event: 'händelse',
 decision: 'beslut',
 file: 'bilaga',
 photo: 'bilaga',
 note: 'notes',
 card: 'facet',
 person: 'person'
});

const clampStr = (s, max = 240) =>
 String(s ?? '')
  .replace(/\s+/g, ' ')
  .trim()
  .slice(0, max);

const RESERVED_KEYS = new Set(['__proto__', 'constructor', 'prototype', 'toString', 'valueOf', 'hasOwnProperty']);
const isId = id => typeof id === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(id) && !RESERVED_KEYS.has(id);

export function normalizeRuleTags(raw) {
 if (!Array.isArray(raw)) return [];
 const out = [];
 const seen = new Set();
 for (const t of raw) {
  const clean = clampStr(t, 40).toLowerCase();
  if (!clean || seen.has(clean)) continue;
  seen.add(clean);
  out.push(clean);
  if (out.length >= 24) break;
 }
 return out;
}

export function isPrivateSourceObject(obj) {
 return obj?.visibilityPartition === 'private' || obj?.visibility === 'private';
}

function parseDslRuleThen(parsedRule, explicitMode) {
 const actions = Array.isArray(parsedRule?.actions) ? parsedRule.actions : [];
 let mode = explicitMode === 'auto' || explicitMode === 'suggest' ? explicitMode : 'suggest';
 const addTags = [];
 let category = '';
 let status = '';
 let visibility = '';
 let boundConceptId = null;

 for (const rawAct of actions) {
  const act = String(rawAct || '').trim();
  if (!act) continue;
  const low = act.toLowerCase();
  const isSuggestVerb = /^(?:föreslå|foresla|suggest)\b/i.test(low);
  const isAutoVerb = /^(?:tagga|sätt|satt|godkänn|godkann|auto|kategorisera|tillämpa|tillampa)\b/i.test(low);
  if (isSuggestVerb && !explicitMode) mode = 'suggest';
  else if (isAutoVerb && !isSuggestVerb && !explicitMode) mode = 'auto';

  const rest = act.replace(/^(?:föreslå|foresla|suggest|tagga|sätt|satt|tillämpa|tillampa)\s+/i, '').trim();
  for (const m of rest.matchAll(/#(?:"([^"]+)"|([A-Za-zÅÄÖåäö0-9_-]+))/g)) {
   const tag = (m[1] || m[2] || '').trim().toLowerCase();
   if (tag) addTags.push(tag);
  }
  const catMatch = rest.match(/(?:samling|kategori|category)\s*:\s*(?:"([^"]+)"|([^\s]+))/i);
  if (catMatch) category = clampStr(catMatch[1] || catMatch[2], 60);
  const stMatch = rest.match(/status\s*:\s*([A-Za-zÅÄÖåäö_-]+)/i);
  if (stMatch) {
   const stLow = stMatch[1].toLowerCase();
   if (stLow === 'godkänd' || stLow === 'godkand' || stLow === 'approved') status = 'approved';
   else if (SOURCE_STATUSES.has(stLow)) status = stLow;
  }
  const visMatch = rest.match(/(?:synlighet|visibility)\s*:\s*([A-Za-z_-]+)/i);
  if (visMatch && SOURCE_VISIBILITIES.has(visMatch[1].toLowerCase())) visibility = visMatch[1].toLowerCase();
  const conMatch = rest.match(/(?:koncept|concept)\s*:\s*([A-Za-z0-9_-]+)/i);
  if (conMatch && isId(conMatch[1])) boundConceptId = conMatch[1];
  if (/^(?:godkänn|godkann|approve)\b/i.test(low) && !status) status = 'approved';
 }
 return {mode, addTags: normalizeRuleTags(addTags), category, status, visibility, boundConceptId};
}

/** Skapar en normaliserad Source-regel (stöder både `{match, set}` och Lager-3 DSL `när … → föreslå …`). */
export function makeSourceRule(rawInput = {}, fallbackId = `rule_${Date.now().toString(36)}`) {
 const raw = typeof rawInput === 'string' ? {dsl: rawInput} : rawInput || {};
 const dsl = typeof raw.dsl === 'string' ? raw.dsl.trim() : typeof raw.ruleText === 'string' ? raw.ruleText.trim() : '';
 const parsed = dsl ? parseDslRule(dsl) : null;
 const dslThen = parsed ? parseDslRuleThen(parsed, raw.mode) : null;
 const m = raw.match && typeof raw.match === 'object' ? raw.match : {};
 const set = raw.set && typeof raw.set === 'object' ? raw.set : {};
 const mode = raw.mode === 'suggest' || raw.mode === 'auto' ? raw.mode : dslThen ? dslThen.mode : 'auto';
 return {
  id: isId(raw.id) ? raw.id : fallbackId,
  name: clampStr(raw.name || dsl, 100) || 'Ny regel',
  enabled: raw.enabled !== false,
  mode,
  ...(dsl ? {dsl} : {}),
  ...(parsed?.when ? {parsedWhen: parsed.when} : {}),
  match: {
   kind: SOURCE_OBJECT_KINDS.has(m.kind) ? m.kind : '',
   titleContains: clampStr(m.titleContains, 80).toLowerCase(),
   tag: clampStr(m.tag, 40).toLowerCase(),
   senderContains: clampStr(m.senderContains, 80).toLowerCase(),
   folderContains: clampStr(m.folderContains, 80).toLowerCase(),
   fieldKey: clampStr(m.fieldKey, 48),
   fieldContains: clampStr(m.fieldContains, 80).toLowerCase()
  },
  set: {
   category: set.category ? clampStr(set.category, 60) : dslThen?.category || '',
   addTags: normalizeRuleTags([...(set.addTags || []), ...(dslThen?.addTags || [])]),
   status: SOURCE_STATUSES.has(set.status) ? set.status : dslThen?.status || '',
   visibility: SOURCE_VISIBILITIES.has(set.visibility) ? set.visibility : dslThen?.visibility || '',
   boundConceptId: isId(set.boundConceptId) ? set.boundConceptId : dslThen?.boundConceptId || null
  }
 };
}

function haystackForObj(obj) {
 const sender = String(obj.fields?.sender || obj.fields?.from || obj.fields?.email || '');
 const subject = String(obj.fields?.subject || '');
 return `${obj.title || ''} ${obj.summary || ''} ${obj.body || ''} ${obj.category || ''} ${(obj.tags || []).join(' ')} ${sender} ${subject}`.toLowerCase();
}

function matchesPhraseOrAlt(hay, phrase) {
 const p = String(phrase || '').toLowerCase();
 if (!p) return true;
 if (p.includes('|')) return p.split('|').some(alt => alt.trim() && hay.includes(alt.trim()));
 return hay.includes(p);
}

function dslGroupMatchesObject(g, obj) {
 const rawSrc = String(obj.sourceRef?.connectorId || (obj.kind === 'mail' ? 'mejl' : obj.kind === 'event' ? 'kalender' : 'source')).toLowerCase();
 const normSrc = SOURCE_KIND_ALIASES[rawSrc] || rawSrc;
 const rawKind = String(obj.kind || '').toLowerCase();
 const kindType = OBJECT_TYPE_ALIASES[rawKind] || rawKind;
 const part = obj.visibilityPartition || (obj.visibility === 'private' ? 'private' : 'office');
 const tags = Array.isArray(obj.tags) ? obj.tags.map(t => String(t).toLowerCase()) : [];

 if (g.sources?.length && !g.sources.includes(normSrc) && !g.sources.includes(rawSrc)) return false;
 if (g.notSources?.length && (g.notSources.includes(normSrc) || g.notSources.includes(rawSrc))) return false;
 if (g.types?.length && !g.types.includes(kindType) && !g.types.includes(rawKind)) return false;
 if (g.notTypes?.length && (g.notTypes.includes(kindType) || g.notTypes.includes(rawKind))) return false;
 if (g.scopes?.length && !g.scopes.includes('all') && !g.scopes.includes(part)) return false;
 if (g.notScopes?.length && g.notScopes.includes(part)) return false;
 if (g.tags?.length && !g.tags.every(t => tags.includes(t))) return false;
 if (g.notTags?.length && g.notTags.some(t => tags.includes(t))) return false;
 if (g.hasAttachment !== null && g.hasAttachment !== undefined && Boolean(obj.media?.length) !== g.hasAttachment) return false;

 const hay = haystackForObj(obj);
 if (g.phrases?.some(ph => !matchesPhraseOrAlt(hay, ph))) return false;
 if (g.notPhrases?.some(ph => matchesPhraseOrAlt(hay, ph))) return false;
 for (const tm of g.terms || []) {
  const senderPrefix = tm.match(/^(?:avsändare|avsandare|sender|from):(.+)$/i);
  if (senderPrefix) {
   const sender = String(obj.fields?.sender || obj.fields?.from || obj.fields?.email || '').toLowerCase();
   if (!matchesPhraseOrAlt(sender, senderPrefix[1])) return false;
   continue;
  }
  if (!matchesPhraseOrAlt(hay, tm)) return false;
 }
 if (g.notTerms?.some(tm => matchesPhraseOrAlt(hay, tm))) return false;
 return true;
}

/** Utvärderar om en regel matchar ett Source-objekt (aldrig på `private`-objekt). */
export function ruleMatches(rule, obj) {
 if (!rule?.enabled || isPrivateSourceObject(obj)) return false;
 const m = rule.match || {};
 if (m.kind && obj.kind !== m.kind) return false;
 if (m.titleContains && !`${obj.title || ''} ${obj.summary || ''}`.toLowerCase().includes(m.titleContains)) return false;
 if (m.tag && !(obj.tags || []).includes(m.tag)) return false;
 if (m.senderContains) {
  const sender = String(obj.fields?.sender || obj.fields?.from || obj.fields?.email || '').toLowerCase();
  if (!sender.includes(m.senderContains)) return false;
 }
 if (m.folderContains) {
  const ext = `${obj.sourceRef?.externalId || ''} ${obj.fields?.folder || ''}`.toLowerCase();
  if (!ext.includes(m.folderContains)) return false;
 }
 if (m.fieldKey) {
  const val = String(obj.fields?.[m.fieldKey] ?? '').toLowerCase();
  if (!val || (m.fieldContains && !val.includes(m.fieldContains))) return false;
 }
 const groups = rule.parsedWhen?.filter?.groups;
 if (Array.isArray(groups) && groups.length > 0) {
  return groups.some(g => dslGroupMatchesObject(g, obj));
 }
 return true;
}

function applySetToObj(obj, ruleId, set, {force = false, now = Date.now()} = {}) {
 const existingTags = Array.isArray(obj.tags) ? obj.tags : [];
 const existingSet = new Set(existingTags);
 const addedTags = (set.addTags || []).filter(t => t && !existingSet.has(t));
 const nextTags = addedTags.length ? normalizeRuleTags([...existingTags, ...addedTags]) : existingTags;
 const nextCategory = set.category && (!obj.category || force) ? set.category : obj.category;
 const nextStatus = set.status && (!obj.manualCurated || force) ? set.status : obj.status;
 const nextVisibility = set.visibility && (!obj.manualCurated || force) ? set.visibility : obj.visibility;
 const nextBound = set.boundConceptId && (!obj.boundConceptId || force) ? set.boundConceptId : obj.boundConceptId || null;

 const prevSnap = obj.ruleSnapshots?.[ruleId];
 const snap = {
  ruleId,
  addedTags: prevSnap ? [...new Set([...(prevSnap.addedTags || []), ...addedTags])] : addedTags,
  prevCategory: prevSnap ? prevSnap.prevCategory : obj.category || '',
  nextCategory,
  prevStatus: prevSnap ? prevSnap.prevStatus : obj.status,
  nextStatus,
  prevVisibility: prevSnap ? prevSnap.prevVisibility : obj.visibility,
  nextVisibility,
  prevBoundConceptId: prevSnap ? prevSnap.prevBoundConceptId : obj.boundConceptId || null,
  nextBoundConceptId: nextBound,
  appliedAt: now
 };
 const appliedIds = [...new Set([...(Array.isArray(obj.appliedByRuleIds) ? obj.appliedByRuleIds : []), ruleId])];
 const suggestions = Array.isArray(obj.ruleSuggestions)
  ? obj.ruleSuggestions.map(s => (s.ruleId === ruleId ? {...s, state: 'accepted', acceptedAt: now} : s))
  : [];

 return {
  ...obj,
  tags: nextTags,
  category: nextCategory,
  status: nextStatus,
  visibility: nextVisibility,
  boundConceptId: nextBound,
  appliedByRuleId: ruleId,
  appliedByRuleIds: appliedIds,
  ruleSnapshots: {...(obj.ruleSnapshots || {}), [ruleId]: snap},
  ...(suggestions.length ? {ruleSuggestions: suggestions} : {})
 };
}

/** Applicerar signal- och kategoriseringsregler (`föreslå` som standard för Lager-3 DSL-regler). */
export function applySourceRules(obj, rules = [], {force = false, applySuggestions = false, now = Date.now()} = {}) {
 if (isPrivateSourceObject(obj)) return obj;
 let next = obj;
 for (const rawRule of rules) {
  const rule = rawRule?.parsedWhen || rawRule?.mode ? rawRule : makeSourceRule(rawRule, rawRule?.id);
  if (!ruleMatches(rule, next)) continue;
  const dismissed = Array.isArray(next.dismissedRuleIds) && next.dismissedRuleIds.includes(rule.id);
  if (dismissed && !force) continue;
  const set = rule.set || {};
  const isSuggest = rule.mode === 'suggest' && !applySuggestions;
  if (isSuggest) {
   if (Array.isArray(next.appliedByRuleIds) && next.appliedByRuleIds.includes(rule.id) && !force) continue;
   const prevSugg = Array.isArray(next.ruleSuggestions) ? next.ruleSuggestions : [];
   const sugg = {
    ruleId: rule.id,
    ruleName: rule.name,
    dsl: rule.dsl || '',
    mode: 'suggest',
    state: 'pending',
    addTags: set.addTags || [],
    category: set.category || '',
    status: set.status || '',
    visibility: set.visibility || '',
    boundConceptId: set.boundConceptId || null,
    appliedByRuleId: rule.id,
    suggestedAt: now
   };
   const has = prevSugg.some(s => s.ruleId === rule.id);
   next = {...next, ruleSuggestions: has ? prevSugg.map(s => (s.ruleId === rule.id ? sugg : s)) : [...prevSugg, sugg]};
   continue;
  }
  next = applySetToObj(next, rule.id, set, {force, now});
 }
 return next;
}

/** Accepterar ett `föreslå`-förslag och spårar ändringen under `appliedByRuleId`. */
export function acceptSourceRuleSuggestion(obj, ruleId, {force = false, now = Date.now()} = {}) {
 const sugg = (obj?.ruleSuggestions || []).find(s => s.ruleId === ruleId);
 if (!sugg) return null;
 return applySetToObj(obj, ruleId, sugg, {force, now});
}

/** Ångrar/återställer enbart de ändringar eller förslag som gjorts av `ruleId` (`rule:revert`). */
export function revertSourceRuleOnObject(obj, ruleId) {
 if (!obj || !ruleId) return {obj, changed: false};
 const snap = obj.ruleSnapshots?.[ruleId];
 const hadSuggestion = Array.isArray(obj.ruleSuggestions) && obj.ruleSuggestions.some(s => s.ruleId === ruleId);
 if (!snap && !hadSuggestion) return {obj, changed: false};

 let next = {...obj};
 if (snap) {
  const removeTags = new Set(snap.addedTags || []);
  next.tags = (next.tags || []).filter(t => !removeTags.has(t));
  if (next.category === snap.nextCategory) next.category = snap.prevCategory || '';
  if (next.status === snap.nextStatus && snap.prevStatus) next.status = snap.prevStatus;
  if (next.visibility === snap.nextVisibility && snap.prevVisibility) next.visibility = snap.prevVisibility;
  if (next.boundConceptId === snap.nextBoundConceptId) next.boundConceptId = snap.prevBoundConceptId ?? null;
  const nextSnaps = {...(next.ruleSnapshots || {})};
  delete nextSnaps[ruleId];
  next.ruleSnapshots = nextSnaps;
  const remainingIds = (next.appliedByRuleIds || []).filter(id => id !== ruleId);
  next.appliedByRuleIds = remainingIds;
  if (remainingIds.length) next.appliedByRuleId = remainingIds[remainingIds.length - 1];
  else delete next.appliedByRuleId;
 }
 if (hadSuggestion) {
  next.ruleSuggestions = (next.ruleSuggestions || []).filter(s => s.ruleId !== ruleId);
 }
 next.dismissedRuleIds = [...new Set([...(next.dismissedRuleIds || []), ruleId])];
 return {obj: next, changed: true};
}

/** Lindar in ett `SourceObject` som Core-nod där `private` strippas helt ur öppen metadata och kräver `partitionStore`. */
export function wrapSourceObjectAsCoreNode(obj, {conceptNodeId = null, actorId = 'system', now = Date.now()} = {}) {
 const isPriv = isPrivateSourceObject(obj);
 const owner = obj.ownerPrincipalId || actorId || 'system';
 const part = isPriv ? 'private' : obj.visibilityPartition || 'office';
 const security = isPriv
  ? {
     inheritParent: false,
     denyMode: 'invisible',
     labels: ['PRIVAT'],
     rules: [{principalId: owner, effect: 'ALLOW', actions: ['READ', 'WRITE', 'SHARE', 'PRESENT', 'DECLASSIFY']}]
    }
  : {
     inheritParent: true,
     denyMode: 'redacted',
     labels: [],
     rules:
      part === 'shared' && obj.visibility === 'public-approved'
       ? [
          {principalId: 'authenticated', effect: 'ALLOW', actions: ['READ']},
          {principalId: 'g:anon', effect: 'ALLOW', actions: ['READ']}
         ]
       : []
    };
 return {
  id: `src_${obj.id}`,
  kind: 'facet',
  appType: 'source',
  parentId: conceptNodeId || obj.boundConceptId || null,
  tags: isPriv ? [] : [...(obj.tags || [])],
  title: isPriv ? 'Privat källpost' : String(obj.title || ''),
  properties: isPriv
   ? {visibilityPartition: 'private', sourceObjectId: obj.id, ownerPrincipalId: owner}
   : {visibilityPartition: part, sourceObjectId: obj.id, kind: obj.kind, status: obj.status, occurredAt: obj.occurredAt || null},
  payloadRef: `source:${obj.id}`,
  payload: structuredClone(obj),
  security,
  provenance: {
   createdBy: owner,
   createdAt: new Date(Number(obj.createdAt || now)).toISOString(),
   updatedBy: owner,
   updatedAt: new Date(Number(now)).toISOString()
  }
 };
}

/** Sparar ett `SourceObject` i `coreStore` så `'private'` alltid går via `requiresSecurityPartition()` till `partitionStore` (`0 bytes` i `nodes.json`). */
export async function saveSourceObjectPartitioned(coreStore, obj, opts = {}) {
 const node = wrapSourceObjectAsCoreNode(obj, opts);
 const partitioned = requiresSecurityPartition(node);
 const saved = await coreStore.saveNode(node, {partitionPayload: partitioned ? node.payload : undefined});
 return {node: saved, partitioned};
}

/** Flyttar alla `private`-objekt ur ett `Source`-dokument till `partitionStore` (`0 bytes` kvar i öppet dokument). */
export function partitionPrivateSourceObjects(state, partitionStore) {
 const publicObjects = {};
 const privateRefs = [];
 for (const [id, obj] of Object.entries(state?.objects || {})) {
  if (isPrivateSourceObject(obj)) {
   const ref = `source:${state.id || 'src'}:private:${id}`;
   partitionStore?.set?.(ref, structuredClone(obj));
   privateRefs.push({id, ref, ownerPrincipalId: obj.ownerPrincipalId || null});
  } else {
   publicObjects[id] = obj;
  }
 }
 return {state: {...state, objects: publicObjects, privateRefs}, privateRefs};
}

/** Återförenar enbart ägarens egna `private`-objekt från `partitionStore` (Zero-Leak för alla andra). */
export function rehydratePrivateSourceObjects(state, partitionStore, actor) {
 const viewerId = String(actor?.principalId || actor?.id || '').trim();
 const isGuest = !viewerId || actor?.role === 'guest' || actor?.isGuest === true || actor?.via === 'name' || viewerId.startsWith('g:');
 if (isGuest || !partitionStore) return state;
 const objects = {...(state?.objects || {})};
 for (const entry of state?.privateRefs || []) {
  if (entry.ownerPrincipalId && entry.ownerPrincipalId !== viewerId) continue;
  if (!entry.ownerPrincipalId && actor?.role !== 'admin') continue;
  const secretObj = partitionStore.get(entry.ref);
  if (secretObj) objects[entry.id] = secretObj;
 }
 return {...state, objects};
}
