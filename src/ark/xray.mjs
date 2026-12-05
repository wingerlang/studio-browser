// Utökad röntgenanalys ("X-Ray Overlays") för Concept | Ark:
// 1. Beroendepilar (befintlig lineage), 2. Härkomst & Override, 3. Känslighets-heatmap, 4. Död kod.
// Ren ESM utan DOM-beroenden; hoppar alltid över skyddade (redacted) celler.

import {buildSheetDependencyGraph, getExternalUsageBadges, traceCellLineage} from './deps.mjs';
import {cellKey, evaluateSheet, expandRange, parseCellKey, parseNumericInput, parseRangeRef} from './formula.mjs';
import {parseProbabilisticSpec} from './probSpec.mjs';

export const XRAY_LENSES = Object.freeze(['lineage', 'provenance', 'sensitivity', 'deadcode']);

export const XRAY_LENS_META = Object.freeze({
 lineage: {
  id: 'lineage',
  icon: '☍',
  label: 'Beroendepilar',
  shortLabel: 'Pilar',
  desc: 'Visar uppströms källor, nedströms beroenden och formler i flödet'
 },
 provenance: {
  id: 'provenance',
  icon: '🧬',
  label: 'Härkomst & Override',
  shortLabel: 'Härkomst',
  desc: 'Färgkodar live-data, formler, gissningar och manuella overrides'
 },
 sensitivity: {
  id: 'sensitivity',
  icon: '🔥',
  label: 'Känslighet',
  shortLabel: 'Känslighet',
  desc: 'Heatmap som avslöjar vilka indataceller som styr utfallet mest'
 },
 deadcode: {
  id: 'deadcode',
  icon: '👻',
  label: 'Död kod',
  shortLabel: 'Död kod',
  desc: 'Hittar spökformler och övergivna indataceller som inget beror på'
 }
});

const safeStr = v => (v === null || v === undefined ? '' : String(v));

function isSummaryRow(sheet, row) {
 const first = safeStr(sheet?.cells?.[cellKey(0, row)]?.raw).trim().toLowerCase();
 if (!first) return false;
 return /^(totalt|summa|summering|resultat|netto|prognos|marginal)\b/.test(first);
}

function isLiveFormula(raw) {
 const s = safeStr(raw);
 if (!s.startsWith('=')) return false;
 return /@konst\./i.test(s) || /Ark@/i.test(s) || /![A-Za-z$]{1,4}\d+/.test(s);
}

function deriveShortCellLabel(sheet, key) {
 const p = parseCellKey(key);
 if (!p) return key;
 const rowLbl = p.col > 0 ? safeStr(sheet?.cells?.[cellKey(0, p.row)]?.raw).trim() : '';
 const colLbl = p.row > 0 ? safeStr(sheet?.columns?.[String(p.col)]?.title || sheet?.cells?.[cellKey(p.col, 0)]?.raw).trim() : '';
 const parts = [];
 if (rowLbl && !rowLbl.startsWith('=')) parts.push(rowLbl.slice(0, 22));
 if (colLbl && colLbl.length <= 20) parts.push(colLbl);
 return parts.length ? `${parts.join(' · ')} (${key})` : key;
}

function sortKeysGridOrder(a, b) {
 const pa = parseCellKey(a);
 const pb = parseCellKey(b);
 if (!pa || !pb) return String(a).localeCompare(String(b));
 return pa.row - pb.row || pa.col - pb.col;
}

/**
 * Klassificerar varje icke-redigerad cell efter härkomst:
 * live | probabilistic | formula | override | manual | label.
 * @param {Record<string, any>} doc
 * @param {string} sheetId
 * @param {Record<string, any> | null} [evalCells]
 */
export function analyzeSheetProvenance(doc, sheetId, evalCells = null) {
 const sheet = doc?.sheets?.[sheetId];
 const cells = {};
 const counts = {live: 0, probabilistic: 0, formula: 0, override: 0, manual: 0, label: 0};
 /** @type {Array<{ key: string, reason: 'history' | 'pattern', previousFormula: string, tooltip: string }>} */
 const overrides = [];
 if (!sheet?.cells || typeof sheet.cells !== 'object') {
  return {cells, counts, overrides};
 }

 const frozenRows = Math.max(0, Number(sheet.frozenRows) || 0);
 const colStats = new Map();

 // Förbered kolumnstatistik för mönsterbaserad override-detektion
 for (const [rawKey, cell] of Object.entries(sheet.cells)) {
  if (!cell || cell.redacted) continue;
  const p = parseCellKey(rawKey);
  if (!p || p.row < frozenRows) continue;
  const raw = safeStr(cell.raw).trim();
  if (!raw) continue;
  let stat = colStats.get(p.col);
  if (!stat) {
   stat = {formulaCount: 0, filledCount: 0, formulaRows: new Set()};
   colStats.set(p.col, stat);
  }
  stat.filledCount += 1;
  if (raw.startsWith('=')) {
   stat.formulaCount += 1;
   stat.formulaRows.add(p.row);
  }
 }

 const sortedKeys = Object.keys(sheet.cells).sort(sortKeysGridOrder);
 for (const rawKey of sortedKeys) {
  const cell = sheet.cells[rawKey];
  if (!cell || cell.redacted) continue;
  const p = parseCellKey(rawKey);
  if (!p) continue;
  const key = p.key;
  const raw = safeStr(cell.raw);
  if (!raw.trim()) continue;

  const evalRec = evalCells?.[key] || null;
  let kind = 'label';
  let overrideReason = null;
  let previousFormula = '';
  let tooltip = '';

  if (cell.liveRef || isLiveFormula(raw)) {
   kind = 'live';
   tooltip = cell.liveRef ? `Live-länkad källa (${cell.liveRef.sourceTitle || cell.liveRef.sourceTool || 'extern'})` : 'Live-länkad formel';
  } else if (raw.startsWith('=')) {
   kind = 'formula';
   tooltip = `Beräknad formel: ${raw}`;
  } else if (evalRec?.isProbabilistic || parseProbabilisticSpec(raw)) {
   kind = 'probabilistic';
   tooltip = `Osäkerhet / probabilistisk uppskattning (${raw})`;
  } else {
   const histList = Array.isArray(sheet.cellHistory?.[key]) ? sheet.cellHistory[key] : [];
   const prevFormulaEntry = [...histList].reverse().find(h =>
    safeStr(h?.from ?? h?.prevRaw)
     .trim()
     .startsWith('=')
   );
   const colType = sheet.columns?.[String(p.col)]?.type || 'text';
   const numParsed = parseNumericInput(raw);
   const isNumericOrTyped = Boolean(numParsed) || colType === 'number' || colType === 'currency' || colType === 'percent';

   if (prevFormulaEntry) {
    kind = 'override';
    overrideReason = 'history';
    previousFormula = safeStr(prevFormulaEntry.from ?? prevFormulaEntry.prevRaw).trim();
    tooltip = `Manuell override på formel (${previousFormula} → ${raw})`;
   } else if (isNumericOrTyped && p.row >= frozenRows && !isSummaryRow(sheet, p.row)) {
    const stat = colStats.get(p.col);
    const hasFormulaAboveAndBelow = Boolean(stat?.formulaRows.has(p.row - 1) && stat?.formulaRows.has(p.row + 1));
    const formulaMajority = Boolean(stat && stat.filledCount >= 3 && stat.formulaCount / stat.filledCount >= 0.6);
    if (hasFormulaAboveAndBelow || formulaMajority) {
     kind = 'override';
     overrideReason = 'pattern';
     tooltip = 'Manuellt värde i en formelkolumn (avvikande från grannrader)';
    } else {
     kind = 'manual';
     tooltip = 'Manuell indata';
    }
   } else if (numParsed || p.row >= frozenRows) {
    kind = numParsed ? 'manual' : 'label';
    tooltip = numParsed ? 'Manuell indata' : 'Etikett / text';
   } else {
    kind = 'label';
    tooltip = 'Rubrik / etikett';
   }
  }

  counts[kind] += 1;
  cells[key] = {
   key,
   kind,
   ...(overrideReason ? {overrideReason, previousFormula} : {}),
   tooltip
  };
  if (kind === 'override' && overrideReason) {
   overrides.push({
    key,
    reason: overrideReason,
    previousFormula,
    tooltip
   });
  }
 }

 return {cells, counts, overrides};
}

function resolveSensitivityTargetKey(doc, sheetId, targetKey, evalCells) {
 const sheet = doc?.sheets?.[sheetId];
 if (!sheet?.cells) return {targetKey: null, autoPicked: false};
 if (targetKey) {
  const canon = parseCellKey(targetKey)?.key;
  const cell = canon ? sheet.cells[canon] : null;
  const rec = canon ? evalCells[canon] : null;
  if (canon && cell && !cell.redacted && safeStr(cell.raw).startsWith('=') && typeof rec?.numeric === 'number' && Number.isFinite(rec.numeric)) {
   return {targetKey: canon, autoPicked: false};
  }
 }

 // Auto-välj nedersta-högraste numeriska formelcellen som trolig utfallscell
 const formulaKeys = Object.keys(sheet.cells)
  .filter(k => {
   const c = sheet.cells[k];
   const rec = evalCells[k];
   return c && !c.redacted && safeStr(c.raw).startsWith('=') && typeof rec?.numeric === 'number' && Number.isFinite(rec.numeric);
  })
  .sort(sortKeysGridOrder);
 if (!formulaKeys.length) return {targetKey: null, autoPicked: false};
 return {targetKey: formulaKeys[formulaKeys.length - 1], autoPicked: true};
}

function evalWithPerturbedInput(doc, sheetId, inputKey, nextRaw, targetKey) {
 const sheet = doc.sheets[sheetId];
 const clonedSheet = {
  ...sheet,
  cells: {
   ...(sheet.cells || {}),
   [inputKey]: {
    ...(sheet.cells?.[inputKey] || {}),
    raw: String(nextRaw)
   }
  }
 };
 const candidateDoc = {
  ...doc,
  sheets: {
   ...(doc.sheets || {}),
   [sheetId]: clonedSheet
  }
 };
 const res = evaluateSheet(candidateDoc, sheetId, {skipFormat: true});
 const rec = res?.cells?.[targetKey];
 return typeof rec?.numeric === 'number' && Number.isFinite(rec.numeric) ? rec.numeric : null;
}

/**
 * Beräknar känslighets-heatmap över uppströms indataceller mot vald eller auto-detekterad formelcell.
 * @param {Record<string, any>} doc
 * @param {string} sheetId
 * @param {string | null} [targetKey]
 * @param {{ perturbPct?: number, maxInputs?: number, maxTimeMs?: number, mcByFullId?: Map<string, any> | null }} [opts]
 */
export function analyzeSheetSensitivity(doc, sheetId, targetKey = null, {perturbPct = 0.1, maxInputs = 40, maxTimeMs = 120, mcByFullId = null} = {}) {
 const sheet = doc?.sheets?.[sheetId];
 if (!sheet?.cells) {
  return {targetKey: null, targetLabel: '', targetDisplay: '', autoPicked: false, perturbPct, drivers: [], byCell: {}};
 }

 const startedAt = Date.now();
 const baseEval = evaluateSheet(doc, sheetId)?.cells || {};
 const resolved = resolveSensitivityTargetKey(doc, sheetId, targetKey, baseEval);
 if (!resolved.targetKey) {
  return {targetKey: null, targetLabel: '', targetDisplay: '', autoPicked: false, perturbPct, drivers: [], byCell: {}};
 }

 const tKey = resolved.targetKey;
 const targetRec = baseEval[tKey];
 const targetLabel = deriveShortCellLabel(sheet, tKey);
 const targetDisplay = safeStr(targetRec?.display || targetRec?.value || '');

 const lineage = traceCellLineage(doc, sheetId, tKey);
 const mcDist = mcByFullId?.get(`${sheetId}!${tKey}`) || null;
 const mcMap = new Map();
 for (const item of mcDist?.sensitivity || []) {
  if (item?.key) mcMap.set(item.key, item.sharePct);
 }

 const rawDrivers = [];
 const seenInputs = new Set();
 for (const cand of lineage.inputCandidates || []) {
  if (rawDrivers.length >= maxInputs) break;
  if (Date.now() - startedAt > maxTimeMs) break;
  const k = cand?.key;
  if (!k || seenInputs.has(k)) continue;
  seenInputs.add(k);

  const cell = sheet.cells?.[k];
  if (!cell || cell.redacted) continue;

  const x0 = Number(cand.value);
  if (!Number.isFinite(x0)) continue;
  const delta = Math.abs(x0) > 1e-9 ? Math.abs(x0) * perturbPct : 1;
  const yPlus = evalWithPerturbedInput(doc, sheetId, k, x0 + delta, tKey);
  const yMinus = evalWithPerturbedInput(doc, sheetId, k, x0 - delta, tKey);
  if (yPlus === null || yMinus === null) continue;

  const impact = Math.abs(yPlus - yMinus) / 2;
  if (!Number.isFinite(impact) || impact <= 1e-9) continue;

  rawDrivers.push({
   key: k,
   label: deriveShortCellLabel(sheet, k),
   value: x0,
   impact,
   direction: yPlus - yMinus >= 0 ? 'up' : 'down',
   mcSharePct: mcMap.has(k) ? mcMap.get(k) : null
  });
 }

 const totalImpact = rawDrivers.reduce((acc, d) => acc + d.impact, 0);
 rawDrivers.sort((a, b) => b.impact - a.impact || sortKeysGridOrder(a.key, b.key));

 const byCell = {};
 const drivers = rawDrivers.map((d, idx) => {
  const sharePct = totalImpact > 0 ? Math.round((d.impact / totalImpact) * 1000) / 10 : 0;
  const intensity = Math.max(0.18, Math.min(1, sharePct / 65));
  const entry = {
   key: d.key,
   label: d.label,
   value: d.value,
   impact: d.impact,
   sharePct,
   direction: d.direction,
   intensity,
   rank: idx + 1,
   ...(d.mcSharePct !== null ? {mcSharePct: d.mcSharePct} : {})
  };
  byCell[d.key] = entry;
  return entry;
 });

 return {
  targetKey: tKey,
  targetLabel,
  targetDisplay,
  autoPicked: resolved.autoPicked,
  perturbPct,
  drivers,
  byCell
 };
}

/**
 * Identifierar spökformler (oanvända formler) och övergivna indataceller som inget nedströms beror på.
 * @param {Record<string, any>} doc
 * @param {string} sheetId
 * @param {{ externalUsages?: any[] }} [opts]
 */
export function analyzeSheetDeadCode(doc, sheetId, {externalUsages = []} = {}) {
 const sheet = doc?.sheets?.[sheetId];
 const cells = {};
 const deadFormulas = [];
 const orphanInputs = [];
 const endpoints = [];
 const counts = {'dead-formula': 0, 'orphan-input': 0, endpoint: 0, used: 0};
 if (!sheet?.cells || typeof sheet.cells !== 'object') {
  return {cells, deadFormulas, orphanInputs, endpoints, counts};
 }

 const frozenRows = Math.max(0, Number(sheet.frozenRows) || 0);
 const graph = buildSheetDependencyGraph(doc, sheetId);
 const referencedKeys = new Set();

 for (const key of graph.dependents.keys()) {
  referencedKeys.add(key);
 }

 // Korsbladsreferenser från övriga blad i samma arbetsbok
 const targetNames = new Set([String(sheetId).toLowerCase(), safeStr(sheet.name).trim().toLowerCase()].filter(Boolean));
 for (const otherId of doc.sheetOrder || Object.keys(doc.sheets || {})) {
  if (otherId === sheetId) continue;
  const otherGraph = buildSheetDependencyGraph(doc, otherId);
  for (const refs of otherGraph.crossSheet.values()) {
   for (const r of refs || []) {
    if (!targetNames.has(safeStr(r?.sheetName).trim().toLowerCase())) continue;
    const pr = parseRangeRef(r.addr);
    if (!pr) continue;
    for (const item of expandRange(pr.start, pr.end, 200)) {
     referencedKeys.add(item.key);
    }
   }
  }
 }

 // Celler som används av diagram, widgets eller namngivna intervall räknas som konsumerade slutpunkter
 const consumerTargetKeys = new Set();
 for (const ch of Object.values(sheet.charts || {})) {
  const pr = parseRangeRef(ch?.range || '', sheet.name);
  if (!pr) continue;
  for (const item of expandRange(pr.start, pr.end, 300)) {
   consumerTargetKeys.add(item.key);
  }
 }
 for (const w of Object.values(doc?.widgets || {})) {
  if (w?.cellKey && (!w.sheetId || w.sheetId === sheetId)) {
   const canon = parseCellKey(w.cellKey)?.key;
   if (canon) consumerTargetKeys.add(canon);
  }
 }
 for (const nr of Object.values(sheet.namedRanges || {})) {
  const pr = parseRangeRef(nr?.range || nr?.ref || '', sheet.name);
  if (!pr) continue;
  for (const item of expandRange(pr.start, pr.end, 200)) {
   consumerTargetKeys.add(item.key);
  }
 }

 for (const rawKey of Object.keys(sheet.cells).sort(sortKeysGridOrder)) {
  const cell = sheet.cells[rawKey];
  if (!cell || cell.redacted) continue;
  const p = parseCellKey(rawKey);
  if (!p || p.row < frozenRows) continue;
  const key = p.key;
  const raw = safeStr(cell.raw).trim();
  if (!raw) continue;

  const isFormula = raw.startsWith('=');
  const numParsed = !isFormula ? parseNumericInput(raw) : null;
  const isProb = !isFormula && Boolean(parseProbabilisticSpec(raw));
  const hasDownstream = referencedKeys.has(key);
  const extHits = getExternalUsageBadges(doc, sheetId, key, externalUsages);
  const isEndpointConsumer = Boolean(cell.kpi || consumerTargetKeys.has(key) || extHits.length > 0);

  let status = null;
  let tooltip = '';

  if (hasDownstream) {
   status = 'used';
   tooltip = 'Används av nedströms formler';
  } else if (isEndpointConsumer) {
   status = 'endpoint';
   tooltip = cell.kpi ? 'KPI-slutpunkt' : 'Slutpunkt (diagram, widget eller extern länk)';
  } else if (isFormula) {
   if (isSummaryRow(sheet, p.row)) {
    status = 'endpoint';
    tooltip = 'Summerings-/resultatrad';
   } else {
    status = 'dead-formula';
    tooltip = 'Spökformel: ingen cell, graf eller KPI beror av denna formel';
   }
  } else if (numParsed || isProb) {
   status = 'orphan-input';
   tooltip = 'Övergiven siffra: används inte i någon beräkning';
  }

  if (!status) continue;
  counts[status] += 1;
  const entry = {key, label: deriveShortCellLabel(sheet, key), status, raw, tooltip};
  cells[key] = entry;
  if (status === 'dead-formula') deadFormulas.push(entry);
  else if (status === 'orphan-input') orphanInputs.push(entry);
  else if (status === 'endpoint') endpoints.push(entry);
 }

 return {cells, deadFormulas, orphanInputs, endpoints, counts};
}

/**
 * Gemensam ingångspunkt för Röntgen-analys beroende på aktiv lins.
 * @param {Record<string, any>} doc
 * @param {string} sheetId
 * @param {'lineage' | 'provenance' | 'sensitivity' | 'deadcode' | string} lens
 * @param {Record<string, any>} [opts]
 */
export function analyzeSheetXray(doc, sheetId, lens = 'lineage', opts = {}) {
 const normLens = XRAY_LENSES.includes(/** @type {any} */ (lens)) ? lens : 'lineage';
 if (normLens === 'provenance') {
  return {lens: 'provenance', provenance: analyzeSheetProvenance(doc, sheetId, opts.evalCells || null)};
 }
 if (normLens === 'sensitivity') {
  return {
   lens: 'sensitivity',
   sensitivity: analyzeSheetSensitivity(doc, sheetId, opts.targetKey || null, {
    perturbPct: opts.perturbPct ?? 0.1,
    maxInputs: opts.maxInputs ?? 40,
    maxTimeMs: opts.maxTimeMs ?? 120,
    mcByFullId: opts.mcByFullId || null
   })
  };
 }
 if (normLens === 'deadcode') {
  return {
   lens: 'deadcode',
   deadcode: analyzeSheetDeadCode(doc, sheetId, {externalUsages: opts.externalUsages || []})
  };
 }
 return {
  lens: 'lineage',
  lineage: opts.activeKey ? traceCellLineage(doc, sheetId, opts.activeKey) : null
 };
}
