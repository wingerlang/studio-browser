// Modellkontroller (=ASSERT / =KONTROLL) och semantisk diff för förslagsgrenar i Concept | Ark.
// Ren ESM utan DOM-beroenden; exkluderar alltid skyddade (redacted) celler.

import {cellKey, colIndexToLabel, evaluateWorkbook, parseCellKey} from './formula.mjs';
import {formatDeltaNumber} from './scenarios.mjs';

const safeStr = v => (v === null || v === undefined ? '' : String(v));

function deriveCellLabel(sheet, key) {
 const p = parseCellKey(key);
 if (!p) return key;
 const rowLbl = p.col > 0 ? safeStr(sheet?.cells?.[cellKey(0, p.row)]?.raw).trim() : '';
 const colLbl = p.row > 0 ? safeStr(sheet?.columns?.[String(p.col)]?.title || sheet?.cells?.[cellKey(p.col, 0)]?.raw).trim() : '';
 const parts = [];
 if (rowLbl && !rowLbl.startsWith('=')) parts.push(rowLbl.slice(0, 24));
 if (colLbl && colLbl.length <= 22 && colLbl !== colIndexToLabel(p.col)) parts.push(colLbl);
 return parts.length ? `${parts.join(' · ')} (${key})` : key;
}

function sortKeysGrid(a, b) {
 const pa = parseCellKey(a);
 const pb = parseCellKey(b);
 if (!pa || !pb) return String(a).localeCompare(String(b));
 return pa.row - pb.row || pa.col - pb.col;
}

/**
 * Samlar alla modellkontroller (=ASSERT / =KONTROLL) i arbetsboken.
 * Hoppar över skyddade (redacted) celler (Zero-Leak).
 * @param {Record<string, any>} doc
 * @param {Record<string, any> | null} [evaluatedWb]
 */
export function collectWorkbookAssertions(doc, evaluatedWb = null) {
 const items = [];
 if (!doc?.sheets || typeof doc.sheets !== 'object') {
  return {total: 0, passed: 0, failed: 0, items};
 }
 const wb = evaluatedWb || evaluateWorkbook(doc);
 let passed = 0;
 let failed = 0;

 for (const sid of doc.sheetOrder || Object.keys(doc.sheets)) {
  const sheet = doc.sheets[sid];
  if (!sheet?.cells) continue;
  const evalCells = wb.sheets?.[sid]?.cells || {};
  const sortedKeys = Object.keys(sheet.cells).sort(sortKeysGrid);
  for (const rawKey of sortedKeys) {
   const cell = sheet.cells[rawKey];
   if (!cell || cell.redacted) continue;
   const key = parseCellKey(rawKey)?.key || rawKey.toUpperCase();
   const rec = evalCells[key];
   if (!rec?.assertion) continue;
   const isPassed = Boolean(rec.assertion.passed);
   if (isPassed) passed += 1;
   else failed += 1;
   items.push({
    sheetId: sid,
    sheetName: safeStr(sheet.name || sid),
    key,
    passed: isPassed,
    message: safeStr(rec.assertion.message),
    okLabel: safeStr(rec.assertion.okLabel || '✓ OK'),
    raw: safeStr(cell.raw),
    label: cell.kpiLabel || deriveCellLabel(sheet, key)
   });
  }
 }

 return {
  total: items.length,
  passed,
  failed,
  items
 };
}

/**
 * Normaliserar och skapar en isolerad förslagsgren (`proposal`) för AI- eller teamändringar.
 * @param {Record<string, any>} _doc
 * @param {Array<Record<string, any>>} ops
 * @param {{ id?: string, title?: string, summary?: string, source?: string, author?: Record<string, any> | null }} [opts]
 */
export function buildProposalRecord(_doc, ops = [], opts = {}) {
 const validOps = (Array.isArray(ops) ? ops : [])
  .filter(op => op && typeof op.type === 'string' && op.type !== 'proposal:accept' && op.type !== 'proposal:create' && op.type !== 'proposal:discard')
  .map(op => structuredClone(op));
 const rawId = safeStr(opts.id || `prop_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`).replace(/[^A-Za-z0-9_-]/g, '');
 const id = rawId || `prop_${Date.now().toString(36)}`;
 const title =
  safeStr(opts.title || 'Förslag')
   .trim()
   .slice(0, 80) || 'Förslag';
 const summary = safeStr(opts.summary || '')
  .trim()
  .slice(0, 220);
 const source = ['ai', 'sandbox', 'team'].includes(String(opts.source || '')) ? String(opts.source) : 'ai';
 const author = opts.author && typeof opts.author === 'object' ? {id: safeStr(opts.author.id), name: safeStr(opts.author.name || 'Författare')} : null;

 return {
  id,
  title,
  summary,
  source,
  author,
  createdAt: Date.now(),
  status: 'pending',
  visibility: 'org',
  ops: validOps
 };
}

function formatSemanticHeadline(changedInputs, impactedOutputs, assertionSummary) {
 if (assertionSummary.newlyBroken.length > 0) {
  const n = assertionSummary.newlyBroken.length;
  return `⚠ ${n} ${n === 1 ? 'ny bruten kontroll' : 'nya brutna kontroller'} · ${changedInputs.length} ${changedInputs.length === 1 ? 'ändring' : 'ändringar'}`;
 }
 const inputPart = `${changedInputs.length} ${changedInputs.length === 1 ? 'ändring' : 'ändringar'}`;
 const topOut = impactedOutputs[0];
 let outputPart = '';
 if (topOut && typeof topOut.delta === 'number') {
  const sign = topOut.delta > 0 ? '+' : '−';
  const pctStr = typeof topOut.pct === 'number' && Number.isFinite(topOut.pct) ? ` (${sign}${formatDeltaNumber(Math.abs(topOut.pct), 1)}%)` : '';
  const shortLbl = topOut.label.replace(/\s*\([A-Z]+\d+\)$/, '');
  outputPart = `${shortLbl} ${sign}${formatDeltaNumber(Math.abs(topOut.delta), 1)}${pctStr}`;
 }
 const assertPart =
  assertionSummary.total > 0 ? (assertionSummary.afterFailed === 0 ? '0 brutna kontroller' : `${assertionSummary.afterFailed} brutna kontroller`) : '';
 return [inputPart, outputPart, assertPart].filter(Boolean).join(' · ') || 'Inga skillnader';
}

/**
 * Beräknar semantisk diff för ett förslag utan att mutera originaldokumentet:
 * ändrade indata, påverkade utfall/KPI:er samt nybrutna/fixade kontroller (=ASSERT).
 * @param {Record<string, any>} doc
 * @param {Record<string, any>} proposal
 * @param {(curDoc: any, op: any, actor?: any, options?: any) => any} applyOpFn
 * @param {{ evalOpts?: Record<string, any>, actor?: Record<string, any> }} [opts]
 */
export function computeProposalSemanticDiff(doc, proposal, applyOpFn, {evalOpts = {}, actor = {id: 'preview', name: 'Granskning', role: 'editor'}} = {}) {
 if (!doc || !proposal || typeof applyOpFn !== 'function') {
  return {
   ok: false,
   proposedDoc: doc,
   changedInputs: [],
   impactedOutputs: [],
   assertions: {total: 0, beforeFailed: 0, afterFailed: 0, newlyBroken: [], newlyFixed: []},
   headline: 'Ogiltigt förslag'
  };
 }

 let proposedDoc = structuredClone(doc);
 for (const subOp of Array.isArray(proposal.ops) ? proposal.ops : []) {
  if (!subOp || typeof subOp.type !== 'string') continue;
  if (subOp.type === 'proposal:accept' || subOp.type === 'proposal:create' || subOp.type === 'proposal:discard') continue;
  proposedDoc = applyOpFn(proposedDoc, subOp, actor, {skipEditLog: true});
 }

 const beforeWb = evaluateWorkbook(doc, evalOpts);
 const afterWb = evaluateWorkbook(proposedDoc, evalOpts);

 const beforeAsserts = collectWorkbookAssertions(doc, beforeWb);
 const afterAsserts = collectWorkbookAssertions(proposedDoc, afterWb);

 const beforeAssertMap = new Map(beforeAsserts.items.map(it => [`${it.sheetId}!${it.key}`, it]));
 const afterAssertMap = new Map(afterAsserts.items.map(it => [`${it.sheetId}!${it.key}`, it]));

 const newlyBroken = [];
 const newlyFixed = [];
 for (const [fullId, afterItem] of afterAssertMap.entries()) {
  const prevItem = beforeAssertMap.get(fullId);
  if (!afterItem.passed && (!prevItem || prevItem.passed)) {
   newlyBroken.push(afterItem);
  } else if (afterItem.passed && prevItem && !prevItem.passed) {
   newlyFixed.push(afterItem);
  }
 }

 const changedInputs = [];
 const impactedOutputs = [];
 const sheetIds = proposedDoc.sheetOrder || Object.keys(proposedDoc.sheets || {});

 for (const sid of sheetIds) {
  const bSheet = doc.sheets?.[sid];
  const aSheet = proposedDoc.sheets?.[sid];
  if (!aSheet) continue;
  const sheetName = safeStr(aSheet.name || sid);
  const bRawCells = bSheet?.cells || {};
  const aRawCells = aSheet.cells || {};
  const bEval = beforeWb.sheets?.[sid]?.cells || {};
  const aEval = afterWb.sheets?.[sid]?.cells || {};

  const allKeys = new Set([...Object.keys(bRawCells), ...Object.keys(aRawCells)]);
  for (const k of [...allKeys].sort(sortKeysGrid)) {
   const bCell = bRawCells[k];
   const aCell = aRawCells[k];
   if (bCell?.redacted || aCell?.redacted) continue;

   const beforeRaw = safeStr(bCell?.raw);
   const afterRaw = safeStr(aCell?.raw);
   if (beforeRaw !== afterRaw) {
    changedInputs.push({
     sheetId: sid,
     sheetName,
     key: k,
     label: deriveCellLabel(aSheet, k),
     beforeRaw,
     afterRaw
    });
   }

   const bRec = bEval[k];
   const aRec = aEval[k];
   const isFormulaOrKpi = Boolean(aCell?.kpi || afterRaw.startsWith('=') || beforeRaw.startsWith('='));
   if (!isFormulaOrKpi || aRec?.assertion) continue;

   if (typeof bRec?.numeric === 'number' && typeof aRec?.numeric === 'number') {
    const delta = aRec.numeric - bRec.numeric;
    if (Math.abs(delta) <= 1e-9) continue;
    const pct = Math.abs(bRec.numeric) > 1e-9 ? (delta / Math.abs(bRec.numeric)) * 100 : null;
    impactedOutputs.push({
     sheetId: sid,
     sheetName,
     key: k,
     label: aCell?.kpiLabel || deriveCellLabel(aSheet, k),
     baseDisplay: safeStr(bRec.display || bRec.numeric),
     proposedDisplay: safeStr(aRec.display || aRec.numeric),
     delta,
     pct,
     direction: delta > 0 ? 'up' : 'down',
     isKpi: Boolean(aCell?.kpi)
    });
   }
  }
 }

 impactedOutputs.sort((a, b) => Number(b.isKpi) - Number(a.isKpi) || Math.abs(b.delta || 0) - Math.abs(a.delta || 0));

 const assertions = {
  total: afterAsserts.total,
  beforeFailed: beforeAsserts.failed,
  afterFailed: afterAsserts.failed,
  newlyBroken,
  newlyFixed
 };
 const headline = formatSemanticHeadline(changedInputs, impactedOutputs, assertions);

 return {
  ok: true,
  proposedDoc,
  changedInputs,
  impactedOutputs,
  assertions,
  headline
 };
}
