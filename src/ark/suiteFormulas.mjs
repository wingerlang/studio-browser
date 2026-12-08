// Live svitformler för Concept | Ark (T-1774): =PULS(...) / =PULSE(...) och =BOARD(...).
// Omvandlar strömmande Pulse-svar till empiriska Monte Carlo-fördelningar, aggregerar Board-sektioner/lappar
// med itemMeta och upprätthåller strikt Zero-Leak ReBAC & facilitate-doldhet (0 importer till protocol/graph.mjs).

import {getFacilitateVisibility} from '../core/facilitate.mjs';
import {countComments, countLikes, countVotes} from '../core/itemMeta.mjs';
import {expandPrincipalIds} from '../core/security.mjs';
import {parseNumericInput} from './formulaFormat.mjs';
import {ArkFormulaError, expandRange, parseCellKey, parseColumnRangeRef, parseRangeRef} from './formulaRanges.mjs';
import {extractFormulaRefTokens} from './formulaRefs.mjs';
import {parseProbNumber} from './probSpec.mjs';

const safeStr = v => (v === null || v === undefined ? '' : String(v));
const PULSE_DIST_METRICS = new Set(['fördelning', 'fordelning', 'distribution', 'dist', 'mc']);
const PULSE_ALL_METRICS = new Set([
 ...PULSE_DIST_METRICS,
 'snitt',
 'medel',
 'avg',
 'average',
 'mean',
 'antal',
 'count',
 'n',
 'p10',
 'p50',
 'median',
 'p90',
 'min',
 'max'
]);

const isGuest = actor =>
 Boolean(actor && (actor.role === 'guest' || actor.isGuest === true || actor.via === 'name' || String(actor.id || '').startsWith('g:')));
const isEchoResponse = r => Boolean(r && (r.kind === 'echo' || (typeof r.id === 'string' && r.id.endsWith('_echo'))));

/** Returnerar true om en formelsträng är en stokastisk =PULS(...; "fördelning")-källa för Monte Carlo. */
export function isPulseDistributionFormula(rawFormula) {
 const s = safeStr(rawFormula).trim();
 if (!s.startsWith('=')) return false;
 const inner = s.slice(1);
 return /(?:^|[^A-Za-zÅÄÖåäö0-9_])(?:PULS|PULSE)\s*\(/i.test(inner) && /"(?:f[öo]rdelning|fordelning|distribution|dist|mc)"/i.test(inner);
}

function interpolateQuantile(sorted, q) {
 if (!sorted?.length) return 0;
 if (sorted.length === 1) return sorted[0];
 const pos = Math.max(0, Math.min(1, q)) * (sorted.length - 1);
 const lo = Math.floor(pos);
 const hi = Math.ceil(pos);
 return lo === hi ? sorted[lo] : sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}

function parseDocRefToken(rawRef, expectedKind = null) {
 const s = safeStr(rawRef).trim();
 if (!s) return {kind: expectedKind, docId: '', docName: ''};
 const br = s.match(/^\[\[ref:(pulse|puls|board|whiteboard):([A-Za-z0-9_-]+)(?:\|([^\]]*))?\]\]$/i);
 if (br) {
  return {
   kind: br[1].toLowerCase().startsWith('puls') ? 'pulse' : 'board',
   docId: br[2],
   docName: safeStr(br[3])
    .replace(/^(?:Pulse|Puls|Board|Whiteboard)@/i, '')
    .trim()
  };
 }
 const dir = s.match(/^ref:(pulse|puls|board|whiteboard):([A-Za-z0-9_-]+)$/i);
 if (dir) return {kind: dir[1].toLowerCase().startsWith('puls') ? 'pulse' : 'board', docId: dir[2], docName: ''};
 const atM = s.match(/^(Pulse|Puls|Board|Whiteboard)@(.+)$/i);
 if (atM) return {kind: atM[1].toLowerCase().startsWith('puls') ? 'pulse' : 'board', docId: '', docName: atM[2].trim()};
 return {kind: expectedKind, docId: s, docName: s};
}

function matchesDocKind(doc, expectedKind) {
 if (!doc || typeof doc !== 'object') return false;
 if (expectedKind === 'pulse') return doc.kind === 'pulse' || Boolean(doc.questions && Array.isArray(doc.responses));
 if (expectedKind === 'board') return doc.kind === 'whiteboard' || doc.kind === 'board' || Boolean(doc.sections && doc.notes);
 return true;
}

function collectCandidateRecords(ctx, expectedKind) {
 const list = [];
 const pushRec = (rec, explicitId = '') => {
  if (!rec || typeof rec !== 'object') return;
  const st = rec.state || rec.doc || rec;
  if (matchesDocKind(st, expectedKind)) list.push({id: explicitId || rec.id || rec.roomId || st.id || '', state: st, access: rec.access || null});
 };
 if (ctx?.docsById instanceof Map) for (const [id, rec] of ctx.docsById.entries()) pushRec(rec, id);
 else if (ctx?.docsById && typeof ctx.docsById === 'object') for (const [id, rec] of Object.entries(ctx.docsById)) pushRec(rec, id);
 for (const arr of [ctx?.docsList, expectedKind === 'pulse' ? ctx?.pulseDocs : null, expectedKind === 'board' ? ctx?.boardDocs : null]) {
  if (Array.isArray(arr)) for (const rec of arr) pushRec(rec);
 }
 return list;
}

/** Löser upp ett Pulse- eller Board-dokument ur exekveringskontexten med behörighetskontroll. */
export function resolveSuiteDocInContext(rawRef, expectedKind, ctx = {}) {
 if (rawRef && typeof rawRef === 'object' && rawRef.__suiteDoc) {
  if (expectedKind && rawRef.kind !== expectedKind) throw new ArkFormulaError('#REF!');
  return {doc: rawRef.doc, access: rawRef.access || null};
 }
 if (rawRef && typeof rawRef === 'object' && matchesDocKind(rawRef, expectedKind)) return {doc: rawRef, access: rawRef.access || null};

 const parsed = parseDocRefToken(rawRef, expectedKind);
 const candidates = collectCandidateRecords(ctx, parsed.kind || expectedKind);
 const idNeedle = safeStr(parsed.docId).trim();
 const nameNeedle = safeStr(parsed.docName).trim().toLowerCase();

 let hit = idNeedle ? candidates.find(r => r.id === idNeedle || r.state?.id === idNeedle) : null;
 if (!hit && nameNeedle) {
  hit =
   candidates.find(r => safeStr(r.state?.title).trim().toLowerCase() === nameNeedle) ||
   candidates.find(r => safeStr(r.id).toLowerCase() === nameNeedle) ||
   null;
 }
 if (!hit && typeof ctx?.resolveExternalRef === 'function' && typeof rawRef === 'string') {
  const ext = ctx.resolveExternalRef(rawRef);
  if (ext?.__suiteDoc && ext.doc) hit = {id: ext.docId || ext.doc.id || '', state: ext.doc, access: ext.access || null};
 }
 if (!hit) throw new ArkFormulaError('#REF!');

 const actor = ctx?.actor || ctx?.principalCtx?.actor || null;
 if (actor && isGuest(actor)) {
  const accessMode = hit.access?.mode ?? (hit.access ? 'private' : 'public');
  if (accessMode !== 'public') throw new ArkFormulaError('#AUTH!');
 }
 return {doc: hit.state, access: hit.access};
}

const ruleMatches = (rule, expanded, action) =>
 Boolean(rule && expanded.has(rule.principalId) && Array.isArray(rule.actions) && (rule.actions.includes(action) || rule.actions.includes('*')));

function checkSecurityChain(chain, principalCtx, fallbackAllow = true) {
 if (!chain.length) return fallbackAllow;
 const principalId = safeStr(principalCtx?.principalId || principalCtx?.actor?.id).trim();
 const labelRegistry = principalCtx?.labelRegistry || null;
 const action = principalCtx?.action || 'READ';
 const expanded = principalId ? expandPrincipalIds(principalCtx?.directory || null, principalId) : new Set(['anonymous']);
 const labels = [...new Set(chain.flatMap(s => (Array.isArray(s.labels) ? s.labels : [])))];

 if (principalCtx?.actor?.role === 'admin' && !chain.some(s => (s.rules || []).some(r => r.effect === 'DENY' && ruleMatches(r, expanded, action)))) return true;
 for (const item of chain) if ((item.rules || []).some(r => r.effect === 'DENY' && ruleMatches(r, expanded, action))) return false;
 if (labelRegistry) {
  for (const lblId of labels) {
   const def = labelRegistry.labels?.get?.(lblId);
   if (!def) continue;
   if ((def.rules || []).some(r => r.effect === 'DENY' && ruleMatches(r, expanded, action))) return false;
   if (def.restricted && !(def.rules || []).some(r => r.effect === 'ALLOW' && ruleMatches(r, expanded, action))) return false;
  }
 } else if (labels.length > 0 && !chain.some(s => (s.rules || []).some(r => r.effect === 'ALLOW' && ruleMatches(r, expanded, action)))) {
  return false;
 }
 const allRules = chain.flatMap(s => (Array.isArray(s.rules) ? s.rules : []));
 return allRules.length > 0 ? allRules.some(r => r.effect === 'ALLOW' && ruleMatches(r, expanded, action)) : true;
}

function resolvePulseVisibility(pulseDoc, question, ctx) {
 if (!pulseDoc || !question || question.hidden || question.redacted || question.masked) return false;
 const fac = pulseDoc.facilitate;
 if (fac && fac.enabled !== false) {
  const vis = getFacilitateVisibility(fac);
  if (!vis.showVotes || !vis.showHidden) return false;
 }
 if (pulseDoc.resultsVisible === false) return false;
 const principalCtx = ctx?.principalCtx || (ctx?.actor ? {actor: ctx.actor, principalId: ctx.actor.id} : null);
 return question.security && typeof question.security === 'object' ? checkSecurityChain([question.security], principalCtx, false) : true;
}

function resolvePulseQuestion(pulseDoc, selector) {
 const questions = pulseDoc?.questions || {};
 const sel = safeStr(selector).trim();
 if (!sel) return questions[pulseDoc.activeQuestionId] || Object.values(questions)[0] || null;
 if (questions[sel]) return questions[sel];
 const low = sel.toLowerCase();
 const list = Object.values(questions);
 return (
  list.find(q => safeStr(q?.id).toLowerCase() === low) ||
  list.find(q => safeStr(q?.prompt).trim().toLowerCase() === low) ||
  list.find(q => safeStr(q?.prompt).trim().toLowerCase().includes(low)) ||
  null
 );
}

function parseFlexibleNumber(raw) {
 const probP = parseProbNumber(raw);
 if (probP) return {num: probP.value, unit: probP.unit};
 const numP = parseNumericInput(raw);
 return numP ? {num: numP.numeric, unit: 'number'} : null;
}

/** Extraherar synliga numeriska svar och svarsantal ur en Pulse-fråga (respekterar dolda/anonyma svar). */
export function extractPulseNumericValues(pulseDoc, questionSelector = '', ctx = {}) {
 const q = resolvePulseQuestion(pulseDoc, questionSelector);
 if (!q) throw new ArkFormulaError('#REF!');
 if (!resolvePulseVisibility(pulseDoc, q, ctx)) throw new ArkFormulaError('#AUTH!');

 const qResponses = (Array.isArray(pulseDoc.responses) ? pulseDoc.responses : []).filter(r => r && r.questionId === q.id && !isEchoResponse(r));
 const nums = [];
 let unit = 'number';

 for (const r of qResponses) {
  if (q.kind === 'scale') {
   const n = Number(r.value);
   if (Number.isFinite(n)) nums.push(n);
   continue;
  }
  const rawVal = q.kind === 'choice' ? ((q.options || []).find(o => o.id === r.value)?.label ?? r.value) : r.value;
  const parsed = parseFlexibleNumber(rawVal);
  const n = parsed ? parsed.num : q.kind === 'choice' ? Number(r.value) : Number.NaN;
  if (Number.isFinite(n)) {
   nums.push(n);
   if (parsed?.unit && parsed.unit !== 'number') unit = parsed.unit;
  }
 }
 return {question: q, values: nums.filter(Number.isFinite).sort((a, b) => a - b), responseCount: qResponses.length, unit};
}

/** Bygger en deterministisk empirisk Monte Carlo-fördelning från live Pulse-svar. */
export function buildPulseEmpiricalProbSpec(pulseDoc, questionSelector = '', ctx = {}) {
 const {question, values, responseCount, unit} = extractPulseNumericValues(pulseDoc, questionSelector, ctx);
 if (!values.length) return null;
 return {
  kind: 'empirical',
  values,
  unit,
  expectedValue: values.reduce((acc, v) => acc + v, 0) / values.length,
  count: values.length,
  responseCount,
  raw: `Puls(${question.prompt || question.id}; ${values.length} st)`
 };
}

/** Utvärderar `=PULS(Pulse@...; "fråga"; "fördelning"|"snitt"|"antal"|"p50")` / `=PULSE(...)`. */
export function evalPulseFormula(sourceRefOrDoc, questionSelector = '', metric = undefined, ctx = {}) {
 const {doc: pulseDoc} = resolveSuiteDocInContext(sourceRefOrDoc, 'pulse', ctx);
 let qSel = questionSelector !== undefined && questionSelector !== null ? safeStr(questionSelector) : '';
 let mRaw = metric !== undefined && metric !== null ? safeStr(metric) : '';
 if (metric === undefined) {
  const low = qSel.trim().toLowerCase();
  if (qSel && PULSE_ALL_METRICS.has(low) && !resolvePulseQuestion(pulseDoc, qSel)) {
   mRaw = qSel;
   qSel = '';
  } else mRaw = 'snitt';
 }
 const m = safeStr(mRaw || 'snitt')
  .trim()
  .toLowerCase();

 if (PULSE_DIST_METRICS.has(m)) {
  const emp = buildPulseEmpiricalProbSpec(pulseDoc, qSel, ctx);
  if (!emp) return 0;
  if (ctx && typeof ctx === 'object') /** @type {Record<string, unknown>} */ (ctx).cellProbSpec = emp;
  return typeof ctx?.sampleMcSpec === 'function' ? ctx.sampleMcSpec(emp) : emp.expectedValue;
 }

 const {values, responseCount} = extractPulseNumericValues(pulseDoc, qSel, ctx);
 if (m === 'antal' || m === 'count' || m === 'n') return responseCount;
 if (m === 'snitt' || m === 'medel' || m === 'avg' || m === 'average' || m === 'mean')
  return values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0;
 if (m === 'p50' || m === 'median') return interpolateQuantile(values, 0.5);
 if (m === 'p10') return interpolateQuantile(values, 0.1);
 if (m === 'p90') return interpolateQuantile(values, 0.9);
 if (m === 'min') return values.length ? values[0] : 0;
 if (m === 'max') return values.length ? values[values.length - 1] : 0;
 throw new ArkFormulaError('#VALUE!');
}

function resolveBoardEntityVis(entity, boardDoc, principalCtx = null, parentSection = null) {
 if (!entity || typeof entity !== 'object') return false;
 const principalId = safeStr(principalCtx?.principalId || principalCtx?.actor?.id).trim();
 const tabs = Array.isArray(boardDoc?.settings?.tabs) ? boardDoc.settings.tabs : [];
 const tab = tabs.find(t => t?.id === (entity.tabId || 'tab_main'));
 if (tab?.hidden) {
  const actorName = safeStr(principalCtx?.actor?.name).trim();
  if (principalCtx?.actor?.role !== 'admin' && (!actorName || !Array.isArray(tab.members) || !tab.members.includes(actorName))) return false;
 }
 if ((entity.hidden || entity.masked) && (!principalId || principalId !== entity.authorId)) return false;
 if (entity.redacted) return false;
 const sec = entity.security && typeof entity.security === 'object' ? entity.security : null;
 const parentSec = parentSection?.security && typeof parentSection.security === 'object' ? parentSection.security : null;
 const chain = [];
 if ((sec ? sec.inheritParent !== false : true) && parentSec) chain.push(parentSec);
 if (sec) chain.push(sec);
 return chain.length ? checkSecurityChain(chain, principalCtx, true) : true;
}

function extractNoteFieldNumber(note, fieldName = '') {
 if (!note || typeof note !== 'object') return null;
 const field = safeStr(fieldName).trim();
 const combined = [safeStr(note.text), safeStr(note.title)].filter(Boolean).join('\n');
 if (field) {
  const keyHit = Object.prototype.hasOwnProperty.call(note, field) ? field : Object.keys(note).find(k => k.toLowerCase() === field.toLowerCase());
  if (keyHit && note[keyHit] !== '' && Number.isFinite(Number(note[keyHit]))) return Number(note[keyHit]);
  if (combined) {
   const esc = field.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
   const m = combined.match(new RegExp(`(?:^|\\s|\\b)${esc}\\s*[:=]\\s*([-+]?\\d(?:[\\d .,\\u00a0]*\\d)?(?:\\s*(?:k|m|b|tkr|mkr|kr|sek|%))?)`, 'i'));
   if (m) return parseFlexibleNumber(m[1])?.num ?? null;
  }
  return null;
 }
 for (const f of ['budget', 'effort', 'value']) {
  if (note[f] !== undefined && note[f] !== null && note[f] !== '' && Number.isFinite(Number(note[f]))) return Number(note[f]);
 }
 const tagged = combined.match(/(?:budget|belopp|kostnad|timmar|effort|poäng|pris)\s*[:=]\s*([-+]?\d(?:[\d .,\u00a0]*\d)?(?:\s*(?:k|m|b|tkr|mkr|kr|sek|%))?)/i);
 if (tagged) return parseFlexibleNumber(tagged[1])?.num ?? null;
 return parseFlexibleNumber(combined.trim())?.num ?? null;
}

function countNoteVotesTotal(note) {
 if (note?.meta?.votes && typeof note.meta.votes === 'object') return countVotes(note.meta);
 if (note?.points && typeof note.points === 'object' && Object.keys(note.points).length > 0) {
  return Object.values(note.points).reduce((s, v) => s + (Number(v) || 0), 0);
 }
 return Array.isArray(note?.picks) && note.picks.length > 0 ? note.picks.length : Number(note?.pulseVotes) || 0;
}

const isBoardMetricKeyword = raw =>
 /^(?:antal|count|röster|roster|votes|gillar|likes|kommentarer|comments|(?:summa|sum|medel|snitt|avg|average|min|max)(?::.+)?)$/i.test(safeStr(raw).trim());

/** Utvärderar `=BOARD(Board@...; "Sektion"; "summa:budget"|"antal"|"röster"|"gillar")`. */
export function evalBoardFormula(sourceRefOrDoc, sectionSelector = '*', metric = undefined, ctx = {}) {
 const {doc: boardDoc} = resolveSuiteDocInContext(sourceRefOrDoc, 'board', ctx);
 const principalCtx = ctx?.principalCtx || (ctx?.actor ? {actor: ctx.actor, principalId: ctx.actor.id} : null);
 const sections = boardDoc?.sections || {};
 let sel = safeStr(sectionSelector).trim();
 let effectiveMetric = metric !== undefined && metric !== null ? safeStr(metric) : '';
 if (metric === undefined) {
  const low = sel.toLowerCase();
  const hasSec = Boolean(
   sel && (sections[sel] || Object.values(sections).some(s => safeStr(s?.title).trim().toLowerCase() === low || safeStr(s?.id).toLowerCase() === low))
  );
  if (sel && !hasSec && isBoardMetricKeyword(sel)) {
   effectiveMetric = sel;
   sel = '*';
  } else effectiveMetric = 'antal';
 }

 const isAll = !sel || sel === '*' || sel.toLowerCase() === 'alla' || sel.toLowerCase() === 'all';
 let targetSection = null;
 if (!isAll) {
  const lowSel = sel.toLowerCase();
  targetSection =
   sections[sel] || Object.values(sections).find(s => safeStr(s?.id).toLowerCase() === lowSel || safeStr(s?.title).trim().toLowerCase() === lowSel) || null;
  if (!targetSection) throw new ArkFormulaError('#REF!');
  if (!resolveBoardEntityVis(targetSection, boardDoc, principalCtx, null)) throw new ArkFormulaError('#AUTH!');
 }

 const visibleNotes = Object.values(boardDoc?.notes || {}).filter(note => {
  if (!note) return false;
  const parentSec = note.sectionId ? sections[note.sectionId] || null : null;
  if (targetSection && note.sectionId !== targetSection.id) return false;
  if (parentSec && !resolveBoardEntityVis(parentSec, boardDoc, principalCtx, null)) return false;
  return resolveBoardEntityVis(note, boardDoc, principalCtx, parentSec);
 });

 const mRaw = safeStr(effectiveMetric || 'antal').trim();
 const mLow = mRaw.toLowerCase();
 if (mLow === 'antal' || mLow === 'count') return visibleNotes.length;
 if (mLow === 'röster' || mLow === 'roster' || mLow === 'votes') {
  const fac = boardDoc.facilitate;
  if ((boardDoc.settings?.picksHidden && principalCtx?.actor?.role !== 'admin') || (fac && fac.enabled !== false && !getFacilitateVisibility(fac).showVotes)) {
   throw new ArkFormulaError('#AUTH!');
  }
  return visibleNotes.reduce((sum, n) => sum + countNoteVotesTotal(n), 0);
 }
 if (mLow === 'gillar' || mLow === 'likes') return visibleNotes.reduce((sum, n) => sum + countLikes(n.meta), 0);
 if (mLow === 'kommentarer' || mLow === 'comments') return visibleNotes.reduce((sum, n) => sum + countComments(n.meta), 0);

 const aggMatch = mRaw.match(/^(summa|sum|medel|snitt|avg|average|min|max)(?::(.+))?$/i);
 if (aggMatch) {
  const op = aggMatch[1].toLowerCase();
  const nums = visibleNotes.map(n => extractNoteFieldNumber(n, safeStr(aggMatch[2]).trim())).filter(v => typeof v === 'number' && Number.isFinite(v));
  if (op === 'summa' || op === 'sum') return nums.reduce((a, b) => a + b, 0);
  if (op === 'medel' || op === 'snitt' || op === 'avg' || op === 'average') return nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : 0;
  return op === 'min' ? (nums.length ? Math.min(...nums) : 0) : nums.length ? Math.max(...nums) : 0;
 }
 throw new ArkFormulaError('#VALUE!');
}

/** Exekverar `=PULS(...)` eller `=BOARD(...)` från Ark-formelmotorn. */
export function evalSuiteFormulaFunction(name, evalArgNodes, ctx) {
 if (!Array.isArray(evalArgNodes) || evalArgNodes.length === 0) throw new ArkFormulaError('#VALUE!');
 const toks = evalArgNodes[0]?.tokens;
 const sourceRef = toks?.length === 1 && (toks[0].type === 'extref' || toks[0].type === 'ident') ? toks[0].value : evalArgNodes[0]();
 const arg1 = evalArgNodes.length >= 2 ? evalArgNodes[1]() : undefined;
 const arg2 = evalArgNodes.length >= 3 ? evalArgNodes[2]() : undefined;
 if (name === 'PULS') return evalPulseFormula(sourceRef, arg1 !== undefined ? safeStr(arg1) : '', arg2 !== undefined ? safeStr(arg2) : undefined, ctx);
 if (name === 'BOARD') return evalBoardFormula(sourceRef, arg1 !== undefined ? safeStr(arg1) : '*', arg2 !== undefined ? safeStr(arg2) : undefined, ctx);
 throw new ArkFormulaError('#NAME?');
}

/** Hittar cellnycklar per blad som innehåller `=PULS(...)` eller `=BOARD(...)` riktade mot ett visst dokument. */
export function findSuiteFormulaCellKeys(arkDoc, {tool = '', docId = '', docTitle = ''} = {}) {
 const out = {};
 const fnRe = tool === 'pulse' ? /\b(?:PULS|PULSE)\s*\(/i : tool === 'board' || tool === 'whiteboard' ? /\bBOARD\s*\(/i : /\b(?:PULS|PULSE|BOARD)\s*\(/i;
 const idLow = safeStr(docId).trim().toLowerCase();
 const titleLow = safeStr(docTitle).trim().toLowerCase();
 for (const [sid, sheet] of Object.entries(arkDoc?.sheets || {})) {
  const keys = [];
  for (const [k, cell] of Object.entries(sheet?.cells || {})) {
   const raw = safeStr(cell?.raw);
   if (!raw.startsWith('=') || !fnRe.test(raw)) continue;
   const lowRaw = raw.toLowerCase();
   if ((idLow && lowRaw.includes(idLow)) || (titleLow && lowRaw.includes(titleLow)) || (!idLow && !titleLow))
    keys.push(parseCellKey(k)?.key || k.toUpperCase());
  }
  if (keys.length) out[sid] = keys;
 }
 return out;
}

/** Beräknar nedströms omräkningsimpuls när en `=BOARD(...)`- eller `=PULS(...)`-cell uppdateras. */
export function computeSuiteRefreshImpulse(arkDoc, sheetId, startKeys = [], prevCells = null, nextCells = null, {maxDepth = 5, maxEdges = 28} = {}) {
 const sheet = arkDoc?.sheets?.[sheetId];
 if (!sheet) return {sourceKeys: [], targetKeys: [], edges: []};
 const dependents = new Map();
 const addEdge = (fromK, toK) => {
  if (fromK === toK) return;
  if (!dependents.has(fromK)) dependents.set(fromK, new Set());
  dependents.get(fromK).add(toK);
 };
 for (const [rawK, cell] of Object.entries(sheet.cells || {})) {
  const raw = safeStr(cell?.raw);
  if (!raw.startsWith('=')) continue;
  const selfK = parseCellKey(rawK)?.key || rawK.toUpperCase();
  for (const tok of extractFormulaRefTokens(raw)) {
   const addr = tok.ref.includes('!') ? tok.ref.slice(tok.ref.lastIndexOf('!') + 1) : tok.ref;
   const pr = parseRangeRef(addr);
   if (pr) for (const item of expandRange(pr.start, pr.end, 200)) addEdge(item.key, selfK);
   else {
    const cr = parseColumnRangeRef(addr);
    if (cr)
     for (const ck of Object.keys(sheet.cells || {})) {
      const p = parseCellKey(ck);
      if (p && p.col >= cr.col1 && p.col <= cr.col2) addEdge(p.key, selfK);
     }
   }
  }
 }
 const starts = [...new Set(startKeys.map(k => parseCellKey(k)?.key).filter(Boolean))];
 const edges = [];
 const seenEdges = new Set();
 const visited = new Set(starts);
 const targets = new Set();
 const queue = starts.map(k => ({key: k, depth: 0}));
 while (queue.length && edges.length < maxEdges) {
  const {key, depth} = queue.shift();
  if (depth >= maxDepth) continue;
  for (const depKey of dependents.get(key) || []) {
   const sig = `${key}->${depKey}`;
   if (!seenEdges.has(sig)) {
    seenEdges.add(sig);
    const p = prevCells?.[depKey];
    const n = nextCells?.[depKey];
    const changed = !p || !n || safeStr(p.display) !== safeStr(n.display) || safeStr(p.value) !== safeStr(n.value);
    edges.push({from: key, to: depKey, depth: depth + 1, changed, direction: 'forward', sheetId});
    targets.add(depKey);
   }
   if (!visited.has(depKey)) {
    visited.add(depKey);
    queue.push({key: depKey, depth: depth + 1});
   }
  }
 }
 return {sourceKeys: starts, targetKeys: [...targets], edges};
}
