// Skiktad vänster-till-höger DAG-layout för Concept | Ark ("⚡ Kretskortsvy").
// Ren ESM utan DOM-beroenden eller cirkulära importer; strikt Zero-Leak ReBAC för skyddade celler.

import {parseDiceToken} from '../suite/liveWidgets.mjs';
import {buildSheetDependencyGraph, projectArkSheetForPrincipal} from './deps.mjs';
import {cellKey, evaluateSheet, expandRange, parseCellKey, parseRangeRef} from './formula.mjs';
import {parseMultiverseSpec} from './formulaFormat.mjs';
import {findProbabilisticInputs, formatCompactProbNumber, runWorkbookMonteCarlo} from './probabilistic.mjs';
import {resolveSmartObjectCell} from './smartObjects.mjs';

export const CIRCUIT_ZONES = Object.freeze(['inputs', 'formulas', 'outputs']);

const L = {W: 248, COL_GAP: 86, ROW_GAP: 16, PAD_X: 32, PAD_Y: 52};

const safeStr = v => (v === null || v === undefined ? '' : String(v));
const isInvisible = (cell, sec) => Boolean(cell?.invisible || cell?.denyMode === 'invisible' || (cell?.redacted && sec?.denyMode === 'invisible'));
const isRedacted = (cell, rec) => Boolean(cell?.redacted || rec?.redacted);

function compareNodeIds(a, b) {
 const aC = a.startsWith('chart:');
 const bC = b.startsWith('chart:');
 if (aC !== bC) return aC ? 1 : -1;
 if (aC && bC) return a.localeCompare(b);
 const pa = parseCellKey(a);
 const pb = parseCellKey(b);
 return pa && pb ? pa.col - pb.col || pa.row - pb.row : a.localeCompare(b);
}

function deriveSafeLabel(sheet, key, cell, evalCells, secMap) {
 if (cell?.kpiLabel) return safeStr(cell.kpiLabel).trim();
 const p = parseCellKey(key);
 if (!p) return key;
 const parts = [];
 if (p.col > 0) {
  const rk = cellKey(0, p.row);
  const rc = sheet?.cells?.[rk];
  if (rc && !isRedacted(rc, evalCells[rk]) && !isInvisible(rc, secMap?.[rk])) {
   const txt = safeStr(rc.raw).trim();
   if (txt && !txt.startsWith('=')) parts.push(txt.slice(0, 26));
  }
 }
 if (p.row > 0) {
  const hk = cellKey(p.col, 0);
  const hc = sheet?.cells?.[hk];
  const ok = hc && !isRedacted(hc, evalCells[hk]) && !isInvisible(hc, secMap?.[hk]);
  const hdr = ok ? safeStr(hc.raw).trim() : '';
  const colTitle = safeStr(sheet?.columns?.[String(p.col)]?.title).trim();
  const colLbl = hdr && !hdr.startsWith('=') ? hdr.slice(0, 22) : colTitle.slice(0, 22);
  if (colLbl) parts.push(colLbl);
 }
 return parts.length ? parts.join(' · ') : key;
}

function buildSliderMeta(doc, sheet, key, rec, smartObj, prob) {
 const rawStr = safeStr(sheet?.cells?.[key]?.raw);
 const hasGe = sheet?.groupEstimates?.[key] && sheet.groupEstimates[key].enabled !== false;
 if (smartObj || prob || rawStr.startsWith('=') || parseMultiverseSpec(rawStr) || hasGe) return null;
 const widget = Object.values(doc?.widgets || {}).find(w => w?.kind === 'slider' && w.cellKey === key && (!w.sheetId || w.sheetId === sheet.id));
 const num = typeof rec?.numeric === 'number' && Number.isFinite(rec.numeric) ? rec.numeric : null;
 if (!widget && num === null) return null;
 const value = num ?? Number(widget?.min ?? 0);
 const span = value === 0 ? 100 : Math.max(10, Math.abs(value));
 const min = Number.isFinite(Number(widget?.min)) ? Number(widget.min) : value >= 0 ? 0 : Math.round(value - span);
 const max = Number.isFinite(Number(widget?.max)) ? Number(widget.max) : Math.round(Math.max(value + span, value * 2, 10));
 const step = Number.isFinite(Number(widget?.step)) && Number(widget.step) > 0 ? Number(widget.step) : span >= 1000 ? 10 : span >= 50 ? 1 : 0.5;
 const unit = safeStr(widget?.unit || sheet?.columns?.[String(parseCellKey(key)?.col ?? '')]?.unit || '');
 return {widgetId: widget?.id || null, min, max: max > min ? max : min + 10, step, value, unit};
}

function buildLockedLookup(doc, sheet, sheetId) {
 /** @type {Map<string, Record<string, unknown>>} */
 const byTarget = new Map();
 const elasticLevers = new Set();
 for (const map of [sheet?.lockedTargets, doc?.lockedTargets]) {
  if (!map || typeof map !== 'object') continue;
  for (const entry of Object.values(map)) {
   if (!entry || entry.enabled === false || (entry.sheetId && entry.sheetId !== sheetId)) continue;
   const tKey = parseCellKey(entry.targetKey)?.key || safeStr(entry.targetKey).toUpperCase();
   const bKey = parseCellKey(entry.byKey)?.key || safeStr(entry.byKey).toUpperCase();
   if (tKey) byTarget.set(tKey, entry);
   if (bKey) elasticLevers.add(bKey);
  }
 }
 return {byTarget, elasticLevers};
}

function buildProbSummary(dist) {
 if (!dist || typeof dist !== 'object') return null;
 const u = dist.unit || 'number';
 const disp = {
  p10Display: formatCompactProbNumber(dist.p10, u),
  p50Display: formatCompactProbNumber(dist.p50, u),
  p90Display: formatCompactProbNumber(dist.p90, u)
 };
 const extra = {
  chancePositive: typeof dist.chancePositive === 'number' ? dist.chancePositive : null,
  bins: Array.isArray(dist.bins) ? dist.bins.slice(0, 14) : []
 };
 return Object.assign({p10: dist.p10, p50: dist.p50, p90: dist.p90, min: dist.min, max: dist.max, unit: u}, disp, extra);
}

function breakCyclesDeterministic(nodeIds, rawEdges) {
 /** @type {Map<string, Array<{ from: string, to: string, kind: string }>>} */
 const outMap = new Map(nodeIds.map(id => [id, []]));
 for (const ed of rawEdges) if (outMap.has(ed.from) && outMap.has(ed.to)) outMap.get(ed.from).push(ed);
 for (const list of outMap.values()) list.sort((a, b) => compareNodeIds(a.to, b.to));
 const color = new Map(nodeIds.map(id => [id, 0]));
 const cycleSigs = new Set();
 for (const startId of nodeIds) {
  if (color.get(startId) !== 0) continue;
  const stack = [{id: startId, idx: 0, edges: outMap.get(startId) || []}];
  color.set(startId, 1);
  while (stack.length > 0) {
   const top = stack[stack.length - 1];
   if (top.idx >= top.edges.length) {
    color.set(top.id, 2);
    stack.pop();
    continue;
   }
   const edge = top.edges[top.idx++];
   const c = color.get(edge.to) ?? 0;
   if (c === 1) cycleSigs.add(`${edge.from}->${edge.to}`);
   else if (c === 0) {
    color.set(edge.to, 1);
    stack.push({id: edge.to, idx: 0, edges: outMap.get(edge.to) || []});
   }
  }
 }
 const dagEdges = [];
 const cycleEdges = [];
 for (const ed of rawEdges) {
  const isCycle = cycleSigs.has(`${ed.from}->${ed.to}`);
  (isCycle ? cycleEdges : dagEdges).push({...ed, isCycle});
 }
 return {dagEdges, cycleEdges};
}

function computeDagLayers(nodeIds, dagEdges) {
 /** @type {Map<string, string[]>} */
 const adj = new Map(nodeIds.map(id => [id, []]));
 const inDeg = new Map(nodeIds.map(id => [id, 0]));
 const outDeg = new Map(nodeIds.map(id => [id, 0]));
 const depth = new Map(nodeIds.map(id => [id, 0]));
 for (const ed of dagEdges) {
  if (ed.from === ed.to) continue;
  adj.get(ed.from)?.push(ed.to);
  inDeg.set(ed.to, (inDeg.get(ed.to) || 0) + 1);
  outDeg.set(ed.from, (outDeg.get(ed.from) || 0) + 1);
 }
 const queue = nodeIds.filter(id => (inDeg.get(id) || 0) === 0);
 for (let head = 0; head < queue.length; head++) {
  const u = queue[head];
  const du = depth.get(u) || 0;
  for (const v of adj.get(u) || []) {
   if (du + 1 > (depth.get(v) || 0)) depth.set(v, du + 1);
   const rem = (inDeg.get(v) || 0) - 1;
   inDeg.set(v, rem);
   if (rem === 0) queue.push(v);
  }
 }
 return {depth, outDeg};
}

function estimateNodeHeight(node) {
 if (node.redacted) return 68;
 if (node.kind === 'chart') return 146;
 let h = 76;
 if (node.slider) h += 38;
 else if (node.timer) h += 36;
 else if (node.dice) h += 34;
 else if (node.smart) h += 24;
 return h + (node.isFormula ? 26 : 0) + (node.prob ? 46 : 0) + (node.locked ? 20 : 0);
}

function collectChartInputs(charts, sheet, evalCells, graph, invisibleKeys, redactedKeys, taintedSet) {
 /** @type {Map<string, { refs: Set<string>, hasRedacted: boolean }>} */
 const chartInputs = new Map();
 const chartRefKeys = new Set();
 for (const ch of charts) {
  if (!ch?.id) continue;
  const parsed = ch.range ? parseRangeRef(ch.range, sheet.name) : null;
  const refs = new Set();
  let hasRedacted = false;
  if (parsed) {
   for (const item of expandRange(parsed.start, parsed.end, 200)) {
    if (invisibleKeys.has(item.key)) {
     hasRedacted = true;
     continue;
    }
    if (redactedKeys.has(item.key) || taintedSet.has(item.key)) hasRedacted = true;
    const c = sheet.cells?.[item.key];
    const r = evalCells[item.key];
    if ((c || r?.display) && (typeof r?.numeric === 'number' || safeStr(c?.raw).startsWith('=') || graph.dependents.has(item.key))) {
     refs.add(item.key);
     chartRefKeys.add(item.key);
    }
   }
  }
  chartInputs.set(ch.id, {refs, hasRedacted});
 }
 return {chartInputs, chartRefKeys};
}

function buildSmartControls(workDoc, sheet, sid, id, rawStr, rec, prob, now, roomContext) {
 const smart =
  !rawStr.startsWith('=') && /^(\[\[|\{\{|@)/.test(rawStr.trim())
   ? resolveSmartObjectCell(rawStr, {doc: workDoc, sheetId: sid, cellKey: id, now, roomContext})
   : null;
 const f = /** @type {Record<string, unknown>} */ (smart?.fields || {});
 const isTm = smart && (smart.kind === 'timer' || smart.kind === 'countdown');
 const timer = isTm
  ? Object.assign(
     {kind: smart.kind, widgetId: smart.widgetId, isRoomTimer: Boolean(smart.isRoomTimer), running: Boolean(f.running), done: Boolean(f.done)},
     {seconds: smart.seconds ?? 0, duration: Number(f.duration ?? 0), label: safeStr(f.label), text: safeStr(smart.text)}
    )
  : null;
 const pd = smart?.kind === 'dice' ? parseDiceToken(rawStr.trim(), {scopeId: `${sid}:${id}`}) : null;
 const dice =
  smart?.kind === 'dice'
   ? Object.assign(
      {widgetId: smart.widgetId, count: pd?.count || Number(f.count) || 1, sides: pd?.sides || Number(f.sides) || 6, spec: pd?.spec || safeStr(f.spec) || 'd6'},
      {rolled: Boolean(f.rolled), total: typeof smart.numeric === 'number' ? smart.numeric : null, rolls: safeStr(f.rolls), text: safeStr(smart.text)}
     )
   : null;
 const slider = buildSliderMeta(workDoc, sheet, id, rec, smart, prob);
 const smartMeta =
  smart && !timer && !dice ? {kind: smart.kind, widgetId: smart.widgetId, text: safeStr(smart.text), value: smart.value, numeric: smart.numeric} : null;
 return {smart, timer, dice, slider, smartMeta};
}

function layoutNodeColumns(nodeById) {
 const formulaNodes = [...nodeById.values()].filter(n => n.zone === 'formulas');
 let maxFormulaLayer = 0;
 for (const fn of formulaNodes) {
  const l = Math.max(1, fn.dagDepth || 1);
  fn.layer = l;
  if (l > maxFormulaLayer) maxFormulaLayer = l;
 }
 const outputLayer = maxFormulaLayer > 0 ? maxFormulaLayer + 1 : 1;
 for (const n of nodeById.values()) {
  if (n.zone === 'inputs') n.layer = 0;
  else if (n.zone === 'outputs') n.layer = outputLayer;
 }
 /** @type {Map<number, Array<Record<string, unknown>>>} */
 const byLayer = new Map();
 for (const n of nodeById.values()) {
  const layer = Number(n.layer) || 0;
  if (!byLayer.has(layer)) byLayer.set(layer, []);
  byLayer.get(layer).push(n);
 }
 const sortedLayers = [...byLayer.keys()].sort((a, b) => a - b);
 let maxX = L.PAD_X + L.W;
 let maxY = 280;
 const sortLayer = (a, b) =>
  (a.kind === 'chart' ? 1 : 0) - (b.kind === 'chart' ? 1 : 0) ||
  Number(a.row) - Number(b.row) ||
  Number(a.col) - Number(b.col) ||
  String(a.id).localeCompare(String(b.id));
 const columns = sortedLayers.map(layerIdx => {
  const list = byLayer.get(layerIdx).sort(sortLayer);
  const x = L.PAD_X + layerIdx * (L.W + L.COL_GAP);
  let y = L.PAD_Y;
  for (const n of list) {
   const h = estimateNodeHeight(n);
   Object.assign(n, {x, y, width: L.W, height: h, ports: {in: {x, y: y + Math.round(h / 2)}, out: {x: x + L.W, y: y + Math.round(h / 2)}}});
   y += h + L.ROW_GAP;
  }
  maxX = Math.max(maxX, x + L.W + L.PAD_X);
  maxY = Math.max(maxY, y + L.PAD_Y);
  const zone = list[0]?.zone || 'formulas';
  return {layer: layerIdx, zone, x, label: zone === 'inputs' ? 'Indata & Reglage' : zone === 'outputs' ? 'KPI, Resultat & Diagram' : 'Formler'};
 });
 return {nodes: sortedLayers.flatMap(l => byLayer.get(l)), columns, bounds: {width: maxX, height: maxY}};
}

function applyImpulseOverlay(nodeById, allEdges, invisibleKeys, redactedKeys, imp) {
 if (!imp || !Array.isArray(imp.edges) || imp.edges.length === 0) return;
 const blocked = k => invisibleKeys.has(k) || redactedKeys.has(k);
 const edgeBySig = new Map(allEdges.map(e => [`${e.from}->${e.to}`, e]));
 const srcSet = new Set(imp.sourceKeys || []);
 const tgtSet = new Set(imp.targetKeys || []);
 for (const n of nodeById.values()) {
  if (!n.redacted && !redactedKeys.has(n.id)) n.impulseRole = srcSet.has(n.id) ? 'source' : tgtSet.has(n.id) ? 'hit' : n.impulseRole;
 }
 for (const ie of imp.edges) {
  if (!ie?.from || !ie?.to || blocked(ie.from) || blocked(ie.to)) continue;
  const dir = ie.direction === 'reverse' ? 'reverse' : 'forward';
  const direct = edgeBySig.get(`${ie.from}->${ie.to}`);
  const revMatch = dir === 'reverse' ? edgeBySig.get(`${ie.to}->${ie.from}`) : null;
  if (direct) Object.assign(direct, {impulse: dir, impulseDepth: ie.depth || 0});
  else if (revMatch) {
   Object.assign(revMatch, {impulse: 'reverse', impulseDepth: ie.depth || 0});
   const tgtNode = nodeById.get(ie.to);
   if (tgtNode && !tgtNode.redacted && !redactedKeys.has(ie.to)) tgtNode.impulseRole = 'reverse-hit';
  } else if (nodeById.has(ie.from) && nodeById.has(ie.to)) {
   allEdges.push(
    Object.assign(
     {id: `imp_${ie.from}_${ie.to}`, from: ie.from, to: ie.to},
     {kind: 'impulse', isCycle: false, direction: dir, impulse: dir, impulseDepth: ie.depth || 0}
    )
   );
  }
 }
}

function makeNode(id, zone, col, row, dagDepth, extra) {
 return Object.assign(
  {id, key: id, zone, col, row, dagDepth, layer: 0, isFormula: false, isKpi: false, isOutput: zone === 'outputs', redacted: false, locked: false},
  extra
 );
}

function buildChartEntry(ch, ci, dagDepth) {
 const chId = ch.id;
 const red = Boolean(ci?.hasRedacted);
 const chart = red
  ? {id: chId, title: '🔒 Skyddat', type: 'redacted', range: '', redacted: true}
  : {id: chId, title: safeStr(ch.title || 'Diagram'), type: ch.type || 'bar', range: safeStr(ch.range || ''), redacted: false};
 const extra = {chartId: chId, kind: 'chart', label: red ? '🔒 Skyddat diagram' : chart.title, display: red ? '🔒' : `${chart.type} · ${chart.range}`};
 return makeNode(`chart:${chId}`, 'outputs', 9999, 9999, dagDepth, Object.assign(extra, {chart, redacted: red, locked: red}));
}

function buildRawEdges(graph, charts, chartInputs, nodeIdSet, invisibleKeys, redactedKeys) {
 const rawEdges = [];
 const seen = new Set();
 const okNode = k => Boolean(k && nodeIdSet.has(k) && !invisibleKeys.has(k) && !redactedKeys.has(k));
 const push = (from, to, kind) => {
  if (from === to || !okNode(from) || !okNode(to)) return;
  const sig = `${from}->${to}`;
  if (seen.has(sig)) return;
  seen.add(sig);
  rawEdges.push({from, to, kind});
 };
 for (const [toKey, precSet] of graph.precedents.entries()) if (!redactedKeys.has(toKey)) for (const fk of precSet) push(fk, toKey, 'formula');
 for (const ch of charts) if (ch?.id) for (const fk of chartInputs.get(ch.id)?.refs || []) push(fk, `chart:${ch.id}`, 'chart');
 return rawEdges;
}

/**
 * Bygger en skiktad vänster-till-höger kretslayout för ett Concept | Ark-blad.
 * @param {import('../types/ark.d.mts').ArkDoc} doc
 * @param {string | null} [sheetId]
 * @param {{ evalCells?: Record<string, import('../types/ark.d.mts').EvalCellRecord> | null, mcByKey?: Record<string, Record<string, unknown>> | null, mcByFullId?: Map<string, Record<string, unknown>> | null, activeImpulses?: { sourceKeys?: string[], targetKeys?: string[], edges?: Array<Record<string, unknown>> } | null, principalId?: string | null, security?: Record<string, unknown> | null, now?: Date | number, roomContext?: Record<string, unknown> | null, mcIterations?: number }} [opts]
 */
export function buildCircuitLayout(doc, sheetId = null, opts = {}) {
 const sid = sheetId || doc?.activeSheetId || doc?.sheetOrder?.[0];
 const rawSheet = /** @type {import('../types/ark.d.mts').Sheet | undefined} */ (doc?.sheets?.[sid]);
 if (!doc || !rawSheet) {
  return {sheetId: sid || '', sheetName: '', nodes: [], edges: [], columns: [], scenarios: [], cycleCount: 0, bounds: {width: 800, height: 320}};
 }

 let workDoc = doc;
 /** @type {import('../types/ark.d.mts').Sheet} */
 let sheet = rawSheet;
 /** @type {Record<string, import('../types/ark.d.mts').EvalCellRecord> | null} */
 let evalCells = opts.evalCells || null;
 if (opts.principalId && opts.security) {
  const proj = projectArkSheetForPrincipal(doc, sid, opts.principalId, rawSheet.cellSecurity || {}, opts.security);
  sheet = {
   ...rawSheet,
   cells: /** @type {Record<string, import('../types/ark.d.mts').CellRecord>} */ (proj.cells || {}),
   cellSecurity: proj.cellSecurity || {},
   taintedKeys: proj.taintedKeys || []
  };
  if (proj.scenarios) sheet.scenarios = proj.scenarios;
  workDoc = {...doc, sheets: {...doc.sheets, [sid]: sheet}};
  evalCells = /** @type {Record<string, import('../types/ark.d.mts').EvalCellRecord>} */ (proj.cells || {});
 }

 const now = opts.now ?? Date.now();
 const roomContext = opts.roomContext ?? null;
 if (!evalCells) evalCells = evaluateSheet(workDoc, sid, {now: now instanceof Date ? now : new Date(now), roomContext})?.cells || {};

 /** @type {Record<string, Record<string, unknown>> | null} */
 let mcByKey = opts.mcByKey || null;
 if (!mcByKey && opts.mcByFullId) {
  mcByKey = {};
  const prefix = `${sid}!`;
  for (const [fid, dist] of opts.mcByFullId.entries()) if (fid.startsWith(prefix)) mcByKey[fid.slice(prefix.length)] = dist;
 }
 if (!mcByKey) {
  const hasProb = findProbabilisticInputs(workDoc).some(inp => inp.sheetId === sid);
  mcByKey = hasProb ? runWorkbookMonteCarlo(workDoc, {iterations: opts.mcIterations ?? 200}).bySheet?.[sid] || {} : {};
 }

 const secMap = sheet.cellSecurity || {};
 const taintedSet = new Set(Array.isArray(sheet.taintedKeys) ? sheet.taintedKeys : []);
 const graph = buildSheetDependencyGraph(workDoc, sid);
 const {byTarget: lockedByTarget, elasticLevers} = buildLockedLookup(workDoc, sheet, sid);

 const invisibleKeys = new Set();
 const redactedKeys = new Set();
 for (const [k, cell] of Object.entries(sheet.cells || {})) {
  const canon = parseCellKey(k)?.key || k;
  if (isInvisible(cell, secMap[canon])) invisibleKeys.add(canon);
  else if (isRedacted(cell, evalCells[canon])) redactedKeys.add(canon);
 }

 const charts = Object.values(sheet.charts || {});
 const {chartInputs, chartRefKeys} = collectChartInputs(charts, sheet, evalCells, graph, invisibleKeys, redactedKeys, taintedSet);
 const widgetCellKeys = new Set(
  Object.values(workDoc.widgets || {})
   .filter(w => w?.cellKey && (!w.sheetId || w.sheetId === sid))
   .map(w => w.cellKey)
 );
 const cellNodeSet = new Set();
 for (const [rawKey, cell] of Object.entries(sheet.cells || {})) {
  const key = parseCellKey(rawKey)?.key || rawKey;
  if (invisibleKeys.has(key)) continue;
  const rec = evalCells[key];
  const rawStr = safeStr(cell?.raw).trim();
  const red = redactedKeys.has(key);
  const isSmart = /^(\[\[|\{\{|@)/.test(rawStr) && !rawStr.startsWith('=');
  const isNum = typeof rec?.numeric === 'number' && Number.isFinite(rec.numeric);
  const isAct = red || rawStr.startsWith('=') || graph.precedents.has(key) || graph.dependents.has(key) || chartRefKeys.has(key);
  const hasGe = Boolean(sheet.groupEstimates?.[key] && sheet.groupEstimates[key].enabled !== false);
  if (isAct || cell?.kpi || isSmart || isNum || hasGe || Boolean(rec?.isProbabilistic || mcByKey[key]) || widgetCellKeys.has(key) || lockedByTarget.has(key)) {
   cellNodeSet.add(key);
  }
 }
 for (const rawKey of Object.keys(sheet.groupEstimates || {})) {
  const key = parseCellKey(rawKey)?.key || rawKey;
  if (!invisibleKeys.has(key) && sheet.groupEstimates[rawKey]?.enabled !== false) cellNodeSet.add(key);
 }
 for (const key of graph.precedents.keys()) if (!invisibleKeys.has(key)) cellNodeSet.add(key);
 for (const key of graph.dependents.keys()) if (!invisibleKeys.has(key)) cellNodeSet.add(key);

 const nodeIds = [...cellNodeSet, ...charts.filter(c => c?.id).map(c => `chart:${c.id}`)].sort(compareNodeIds);
 const rawEdges = buildRawEdges(graph, charts, chartInputs, new Set(nodeIds), invisibleKeys, redactedKeys);
 const {dagEdges, cycleEdges} = breakCyclesDeterministic(nodeIds, rawEdges);
 const {depth, outDeg} = computeDagLayers(nodeIds, dagEdges);
 const scObj = /** @type {Record<string, Record<string, string>> | undefined} */ (
  workDoc.activeScenarioId ? workDoc.scenarios?.[workDoc.activeScenarioId]?.sheetValues : undefined
 );
 const scOverrides = scObj?.[sid] || {};

 /** @type {Map<string, Record<string, unknown>>} */
 const nodeById = new Map();
 for (const id of nodeIds) {
  if (id.startsWith('chart:')) {
   const ch = charts.find(c => c?.id === id.slice(6));
   if (ch) nodeById.set(id, buildChartEntry(ch, chartInputs.get(ch.id), depth.get(id) || 0));
   continue;
  }
  const parsed = parseCellKey(id);
  const cell = sheet.cells?.[id] || null;
  const rec = evalCells[id] || null;
  const d = depth.get(id) || 0;
  if (redactedKeys.has(id)) {
   const hasIn = (graph.precedents.get(id)?.size || 0) > 0;
   const zone = hasIn && (outDeg.get(id) || 0) > 0 ? 'formulas' : hasIn ? 'outputs' : 'inputs';
   const redStub = {kind: 'redacted', label: '🔒 Skyddad', display: '🔒', raw: '', formula: '', redacted: true, locked: true};
   nodeById.set(id, makeNode(id, zone, parsed?.col ?? 0, parsed?.row ?? 0, d, redStub));
   continue;
  }
  const rawStr = safeStr(cell?.raw);
  const isFormula = rawStr.startsWith('=');
  const prob = buildProbSummary(mcByKey[id]);
  const lockedEntry = lockedByTarget.get(id) || null;
  const isKpi = Boolean(cell?.kpi);
  const zone = !isFormula && !isKpi ? 'inputs' : isKpi || (outDeg.get(id) || 0) === 0 ? 'outputs' : 'formulas';
  const {smart, timer, dice, slider, smartMeta} = buildSmartControls(workDoc, sheet, sid, id, rawStr, rec, prob, now, roomContext);
  const kind = isKpi ? 'kpi' : isFormula ? 'formula' : timer ? 'timer' : dice ? 'dice' : slider ? 'slider' : smart ? smart.kind : 'input';
  const display = safeStr(rec?.error || (smart ? smart.text : rec?.display) || rawStr || '—');
  const numeric = typeof rec?.numeric === 'number' && Number.isFinite(rec.numeric) ? rec.numeric : null;
  const node = makeNode(id, zone, parsed?.col ?? 0, parsed?.row ?? 0, d, {kind, label: deriveSafeLabel(sheet, id, cell, evalCells, secMap), display});
  const lockInfo = {locked: Boolean(lockedEntry || rec?.locked), lockedTargetValue: lockedEntry?.targetValue ?? null, lockedByKey: lockedEntry?.byKey ?? null};
  Object.assign(node, {raw: rawStr, formula: isFormula ? rawStr : '', numeric, error: rec?.error || null, isFormula, isKpi}, lockInfo);
  Object.assign(node, {isElasticLever: elasticLevers.has(id), inScenario: Object.hasOwn(scOverrides, id), slider, timer, dice, smart: smartMeta, prob});
  nodeById.set(id, node);
 }

 const layout = layoutNodeColumns(nodeById);
 const allEdges = [...dagEdges, ...cycleEdges].map((ed, i) =>
  Object.assign({id: `e_${i}`, from: ed.from, to: ed.to, kind: ed.kind}, {isCycle: Boolean(ed.isCycle), direction: 'forward', impulse: null, impulseDepth: 0})
 );
 applyImpulseOverlay(nodeById, allEdges, invisibleKeys, redactedKeys, opts.activeImpulses);
 const scenarios = Object.values(workDoc?.scenarios || {}).map(sc =>
  Object.assign(
   {id: safeStr(sc.id), name: safeStr(sc.name || 'Scenario')},
   {isActive: sc.id === workDoc?.activeScenarioId, isBase: sc.id === workDoc?.baseScenarioId}
  )
 );
 return Object.assign(
  {sheetId: sid, sheetName: safeStr(sheet.name || sid), nodes: layout.nodes, edges: allEdges},
  {columns: layout.columns, scenarios, cycleCount: cycleEdges.length, bounds: layout.bounds}
 );
}
