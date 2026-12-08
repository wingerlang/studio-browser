// Ark-formler för Notes-checklistor: =KLARA / =DONE och =ATT_GÖRA / =TODO.
// Ren ESM utan beroende på protocol/graph.mjs (förhindrar cirkulära importer) och med strikt Zero-Leak-filtrering.

import {expandPrincipalIds} from '../core/security.mjs';
import {canAccessDocument} from '../protocol/access.mjs';
import {ArkFormulaError} from './formulaRanges.mjs';

const safeStr = v => (v === null || v === undefined ? '' : String(v));
const normText = v =>
 safeStr(v)
  .trim()
  .replace(/^#+\s*/, '')
  .replace(/\s+/g, ' ')
  .toLowerCase();

function isGuestActor(actor) {
 if (!actor) return true;
 if (actor.role === 'guest' || actor.isGuest === true) return true;
 if (actor.via === 'name') return true;
 return String(actor.id || '').startsWith('g:');
}

function ruleMatches(rule, expandedPrincipals, action) {
 if (!rule || !expandedPrincipals.has(rule.principalId)) return false;
 return Array.isArray(rule.actions) && (rule.actions.includes(action) || rule.actions.includes('*'));
}

function checkSecurityObject(sec, actor, {directory = null, labelRegistry = null, action = 'READ'} = {}) {
 if (!sec || typeof sec !== 'object') return true;
 const principalId = safeStr(actor?.id).trim();
 const expanded = principalId ? expandPrincipalIds(directory, principalId) : new Set(['anonymous']);
 const rules = Array.isArray(sec.rules) ? sec.rules : [];
 const labels = Array.isArray(sec.labels) ? sec.labels : [];

 if (actor?.role === 'admin' && !isGuestActor(actor)) {
  if (!rules.some(r => r.effect === 'DENY' && ruleMatches(r, expanded, action))) {
   let labelDenied = false;
   if (labelRegistry) {
    for (const lblId of labels) {
     const def = labelRegistry.labels?.get?.(lblId);
     if (def && (def.rules || []).some(r => r.effect === 'DENY' && ruleMatches(r, expanded, action))) {
      labelDenied = true;
      break;
     }
    }
   }
   if (!labelDenied) return true;
  }
 }

 for (const r of rules) {
  if (r.effect === 'DENY' && ruleMatches(r, expanded, action)) return false;
 }
 if (labelRegistry) {
  for (const lblId of labels) {
   const def = labelRegistry.labels?.get?.(lblId);
   if (!def) continue;
   if ((def.rules || []).some(r => r.effect === 'DENY' && ruleMatches(r, expanded, action))) return false;
   if (def.restricted && !(def.rules || []).some(r => r.effect === 'ALLOW' && ruleMatches(r, expanded, action))) return false;
  }
 } else if (labels.length > 0 && !rules.some(r => r.effect === 'ALLOW' && ruleMatches(r, expanded, action))) {
  return false;
 }
 if (rules.length > 0 && !rules.some(r => r.effect === 'ALLOW' && ruleMatches(r, expanded, action))) {
  return false;
 }
 return true;
}

/**
 * Kontrollerar om en Notes-entitet (sida, block eller checklistepost) får läsas av aktören (Zero-Leak).
 * @param {Record<string, unknown> | null | undefined} entity
 * @param {Record<string, unknown> | null} [actor]
 * @param {{ directory?: unknown, labelRegistry?: unknown, action?: string }} [opts]
 * @returns {boolean}
 */
export function isNotesEntityVisible(entity, actor = null, opts = {}) {
 if (!entity || typeof entity !== 'object') return false;
 if (entity.redacted || entity.invisible || entity.protected || entity.secret) return false;
 const principalId = safeStr(actor?.id).trim();
 const guest = actor ? isGuestActor(actor) : false;

 if (entity.hidden || entity.masked) {
  if (!principalId || !entity.authorId || principalId !== entity.authorId) return false;
 }
 if (entity.visibility === 'private') {
  if (!principalId || (principalId !== entity.authorId && actor?.role !== 'admin')) return false;
 }
 if (entity.visibility === 'admin') {
  if (!actor || actor.role !== 'admin' || guest) return false;
 }
 if (entity.visibility === 'org' && guest) {
  return false;
 }
 if (entity.security && !checkSecurityObject(entity.security, actor, opts)) {
  return false;
 }
 return true;
}

/**
 * Tolkar en Notes-referens (`Notes@Doc`, `Notes@Doc!Sida`, `Notes@Doc@Sida`, `[[ref:notes:id|...]]`, `ref:notes:id`).
 * @param {unknown} raw
 */
export function parseNotesRefSpec(raw) {
 const s = safeStr(raw).trim();
 if (!s) return null;

 const br = s.match(/^\[\[ref:notes:([A-Za-z0-9_-]+)(?::([^|\]]+))?(?:\|([^\]]*))?\]\]$/i);
 if (br) {
  const lbl = safeStr(br[3]);
  const parts = lbl.match(/^Notes@([^@!]+)(?:[@!](.+))?$/i);
  return {
   docId: br[1],
   docName: parts?.[1]?.trim() || '',
   pageName: safeStr(br[2] || parts?.[2] || '').trim(),
   raw: s
  };
 }

 const dir = s.match(/^ref:notes:([A-Za-z0-9_-]+)(?::(.+))?$/i);
 if (dir) {
  return {docId: dir[1], docName: '', pageName: safeStr(dir[2]).trim(), raw: s};
 }

 const hum = s.match(/^Notes@([^@!]+)(?:[@!](.+))?$/i);
 if (hum) {
  return {docId: '', docName: hum[1].trim(), pageName: safeStr(hum[2]).trim(), raw: s};
 }

 return null;
}

/**
 * Söker upp ett Notes-dokument bland tillgängliga dokumentposter.
 * @param {ReturnType<typeof parseNotesRefSpec>} spec
 * @param {Array<Record<string, unknown>>} docsList
 */
export function resolveNotesDocInList(spec, docsList = []) {
 if (!spec || !Array.isArray(docsList)) return null;
 const idNeedle = safeStr(spec.docId).trim();
 const nameNeedle = normText(spec.docName);
 for (const rec of docsList) {
  if (!rec || typeof rec !== 'object') continue;
  const st = /** @type {Record<string, unknown>} */ (rec.state || rec);
  if (!st || typeof st.pages !== 'object' || st.pages === null) continue;
  const recId = safeStr(rec.id || st.id).trim();
  if (idNeedle && recId === idNeedle) {
   return {id: recId, state: st, access: rec.access ?? st.access ?? null};
  }
  if (nameNeedle && (normText(st.title) === nameNeedle || normText(recId) === nameNeedle)) {
   return {id: recId, state: st, access: rec.access ?? st.access ?? null};
  }
 }
 return null;
}

function checkNotesDocAccess(rec, actor, opts = {}) {
 if (!rec?.state) return {allowed: false, error: '#REF!'};
 const st = /** @type {Record<string, unknown>} */ (rec.state);
 const access = rec.access ?? st.access ?? null;
 const guest = actor ? isGuestActor(actor) : false;

 if (access && typeof access === 'object') {
  const normAccess = access.mode === 'public' && !access.publicSession ? {...access, legacy: true} : access;
  if (actor) {
   const res = canAccessDocument(normAccess, {identity: actor, isAdminKey: Boolean(actor.isAdminKey)});
   if (!res.allowed) return {allowed: false, blocked: true, error: '#AUTH!'};
  } else if (access.mode === 'private' || access.mode === 'invite') {
   return {allowed: false, blocked: true, error: '#AUTH!'};
  }
 }
 if (guest && (st.visibility === 'org' || st.visibility === 'private')) {
  return {allowed: false, blocked: true, error: '#AUTH!'};
 }
 if (st.visibility === 'private' && !actor) {
  return {allowed: false, blocked: true, error: '#AUTH!'};
 }
 if (!isNotesEntityVisible(st, actor, opts)) {
  return {allowed: false, blocked: true, error: '#AUTH!'};
 }
 return {allowed: true};
}

function parseChecklistLine(line) {
 const sq = line.match(/^\s*(?:[-*+•]\s*)?\[([ xX])\]\s*(.*)$/);
 if (sq) return {done: sq[1].toLowerCase() === 'x', text: sq[2].trim()};
 const doneSym = line.match(/^\s*(?:☑|✅|☑️)\s+(.+)$/);
 if (doneSym) return {done: true, text: doneSym[1].trim()};
 const openSym = line.match(/^\s*☐\s+(.+)$/);
 if (openSym) return {done: false, text: openSym[1].trim()};
 return null;
}

function itemMatchesHeadingFilter(meta, filterNeedle) {
 if (!filterNeedle) return true;
 if (normText(meta.pageTitle) === filterNeedle) return true;
 if (normText(meta.sectionTitle) === filterNeedle) return true;
 return meta.headings.some(h => normText(h) === filterNeedle);
}

/**
 * @typedef {Record<string, unknown> & {
 *  id?: string, title?: string, order?: number, archived?: boolean, sectionId?: string,
 *  blocks?: Array<Record<string, unknown>>, pages?: Record<string, Record<string, unknown>>,
 *  sections?: Record<string, Record<string, unknown>>, state?: Record<string, unknown>,
 *  access?: Record<string, unknown> | null, visibility?: string
 * }} NotesDocLike
 */
/**
 * Extraherar synliga checklisteposter (`[x]`/`[ ]`) från ett Notes-dokument med strikt Zero-Leak.
 * @param {NotesDocLike} recOrDoc
 * @param {{
 *  actor?: Record<string, unknown> | null,
 *  pageFilter?: string,
 *  headingFilter?: string,
 *  directory?: unknown,
 *  labelRegistry?: unknown
 * }} [opts]
 */
export function extractVisibleNotesChecklists(recOrDoc, opts = {}) {
 const rec = recOrDoc?.state
  ? /** @type {{ id?: string, state: NotesDocLike, access?: Record<string, unknown> | null }} */ (recOrDoc)
  : {id: safeStr(recOrDoc?.id), state: recOrDoc, access: recOrDoc?.access ?? null};
 const actor = opts.actor ?? null;
 const secOpts = {directory: opts.directory ?? null, labelRegistry: opts.labelRegistry ?? null, action: 'READ'};
 const acc = checkNotesDocAccess(rec, actor, secOpts);
 if (!acc.allowed) {
  return {ok: false, blocked: Boolean(acc.blocked), error: acc.error || '#AUTH!', items: [], doneCount: 0, todoCount: 0, totalCount: 0};
 }

 const doc = rec.state;
 const pageNeedle = normText(opts.pageFilter);
 const headingNeedle = normText(opts.headingFilter);
 const items = [];
 const pages = Object.values(doc.pages || {}).sort((a, b) => Number(a?.order ?? 0) - Number(b?.order ?? 0));

 for (const page of pages) {
  if (!page || page.archived) continue;
  if (!isNotesEntityVisible(page, actor, secOpts)) continue;

  const pageTitle = safeStr(page.title);
  const secTitle = safeStr(doc.sections?.[safeStr(page.sectionId)]?.title);
  if (pageNeedle && normText(pageTitle) !== pageNeedle && normText(page.id) !== pageNeedle && normText(secTitle) !== pageNeedle) {
   continue;
  }

  /** @type {string[]} */
  const activeHeadings = [];
  let hiddenUnderLevel = null;

  for (const blk of Array.isArray(page.blocks) ? page.blocks : []) {
   if (!blk || typeof blk !== 'object') continue;
   if (blk.kind === 'heading') {
    const lvl = Number(blk.level) || 1;
    if (!isNotesEntityVisible(blk, actor, secOpts)) {
     if (hiddenUnderLevel === null || lvl <= hiddenUnderLevel) hiddenUnderLevel = lvl;
     continue;
    }
    if (hiddenUnderLevel !== null && lvl <= hiddenUnderLevel) hiddenUnderLevel = null;
    if (hiddenUnderLevel !== null) continue;
    activeHeadings[lvl] = safeStr(blk.text);
    activeHeadings.length = lvl + 1;
    continue;
   }

   if (hiddenUnderLevel !== null) continue;
   if (!isNotesEntityVisible(blk, actor, secOpts)) continue;

   if (blk.kind === 'checklist' && Array.isArray(blk.items)) {
    const headingsSnap = activeHeadings.filter(Boolean);
    for (const it of blk.items) {
     if (!it || typeof it !== 'object') continue;
     if (!isNotesEntityVisible(it, actor, secOpts)) continue;
     const meta = {pageTitle, sectionTitle: secTitle, headings: headingsSnap};
     if (!itemMatchesHeadingFilter(meta, headingNeedle)) continue;
     items.push({id: safeStr(it.id), text: safeStr(it.text), done: Boolean(it.done)});
    }
   } else if (blk.kind === 'bullets' && Array.isArray(blk.items)) {
    const headingsSnap = activeHeadings.filter(Boolean);
    for (const it of blk.items) {
     if (!it || typeof it !== 'object') continue;
     if (!isNotesEntityVisible(it, actor, secOpts)) continue;
     const parsed = parseChecklistLine(safeStr(it.text));
     if (!parsed) continue;
     const meta = {pageTitle, sectionTitle: secTitle, headings: headingsSnap};
     if (!itemMatchesHeadingFilter(meta, headingNeedle)) continue;
     items.push({id: safeStr(it.id), text: parsed.text, done: parsed.done});
    }
   } else if (blk.kind === 'paragraph' && typeof blk.text === 'string' && blk.text) {
    for (const line of blk.text.split(/\r?\n/)) {
     const hMatch = line.match(/^(#{1,6})\s+(.+)$/);
     if (hMatch) {
      const lvl = hMatch[1].length;
      activeHeadings[lvl] = hMatch[2].trim();
      activeHeadings.length = lvl + 1;
      continue;
     }
     const parsed = parseChecklistLine(line);
     if (!parsed) continue;
     const meta = {pageTitle, sectionTitle: secTitle, headings: activeHeadings.filter(Boolean)};
     if (!itemMatchesHeadingFilter(meta, headingNeedle)) continue;
     items.push({id: '', text: parsed.text, done: parsed.done});
    }
   }
  }
 }

 let doneCount = 0;
 let todoCount = 0;
 for (const it of items) {
  if (it.done) doneCount += 1;
  else todoCount += 1;
 }
 return {ok: true, blocked: false, error: null, items, doneCount, todoCount, totalCount: items.length};
}

/**
 * Utvärderar `=KLARA(Notes@...; [rubrik])` / `=DONE(...)` eller `=ATT_GÖRA(...)` / `=TODO(...)`.
 * @param {string} fnName
 * @param {unknown} targetArg
 * @param {unknown} [headingArg]
 * @param {{ resolveExternalRef?: (r: string) => unknown, notesDocs?: Array<Record<string, unknown>>, docsList?: Array<Record<string, unknown>>, actor?: Record<string, unknown> | null, directory?: unknown, labelRegistry?: unknown }} [ctx]
 */
export function evaluateNotesChecklistFormula(fnName, targetArg, headingArg = '', ctx = {}) {
 const wantTodo = fnName === 'ATT_GÖRA' || fnName === 'ATT_GORA' || fnName === 'TODO';
 const headingFilter = headingArg !== undefined && headingArg !== null ? safeStr(headingArg).trim() : '';

 /** @type {NotesDocLike | null} */
 let resolvedRec = null;
 let pageFilter = '';

 if (targetArg && typeof targetArg === 'object' && /** @type {Record<string, unknown>} */ (targetArg).__notes) {
  const obj = /** @type {{ docId?: string, doc?: NotesDocLike, access?: Record<string, unknown> | null, pageName?: string }} */ (targetArg);
  resolvedRec = {id: obj.docId || safeStr(obj.doc?.id), state: obj.doc || {}, access: obj.access ?? obj.doc?.access ?? null};
  pageFilter = safeStr(obj.pageName || '').trim();
 } else if (typeof targetArg === 'string') {
  const rawStr = targetArg.trim();
  const spec = parseNotesRefSpec(rawStr);
  if (spec) pageFilter = spec.pageName;
  if (typeof ctx?.resolveExternalRef === 'function' && spec) {
   try {
    const ext = ctx.resolveExternalRef(rawStr);
    if (ext && typeof ext === 'object' && /** @type {Record<string, unknown>} */ (ext).__notes) {
     const extObj = /** @type {{ docId?: string, doc?: NotesDocLike, access?: Record<string, unknown> | null, pageName?: string }} */ (ext);
     resolvedRec = {id: extObj.docId || safeStr(extObj.doc?.id), state: extObj.doc || {}, access: extObj.access ?? extObj.doc?.access ?? null};
     if (!pageFilter) pageFilter = safeStr(extObj.pageName || '').trim();
    }
   } catch (err) {
    if (!(err instanceof ArkFormulaError && err.code === '#REF!')) throw err;
   }
  }
  if (!resolvedRec) {
   const pool = [...(Array.isArray(ctx?.notesDocs) ? ctx.notesDocs : []), ...(Array.isArray(ctx?.docsList) ? ctx.docsList : [])];
   const lookupSpec = spec || {docId: rawStr, docName: rawStr, pageName: '', raw: rawStr};
   resolvedRec = /** @type {NotesDocLike | null} */ (resolveNotesDocInList(lookupSpec, pool));
  }
 }

 if (!resolvedRec || !resolvedRec.state) {
  throw new ArkFormulaError('#REF!');
 }

 const res = extractVisibleNotesChecklists(resolvedRec, {
  actor: ctx?.actor ?? null,
  pageFilter,
  headingFilter,
  directory: ctx?.directory ?? null,
  labelRegistry: ctx?.labelRegistry ?? null
 });
 if (!res.ok) {
  throw new ArkFormulaError(res.error || '#AUTH!');
 }
 return wantTodo ? res.todoCount : res.doneCount;
}
