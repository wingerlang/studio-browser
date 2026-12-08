// Interaktiv Kretskortsvy ("Kretskort") för Concept | Ark — rena DOM- och SVG-noder med 0 direkta HTML-strängtilldelningar.

import {createIconEl} from '../../suite/icons.mjs';
import {extractChartDataset} from '../charts.mjs';
import {buildCircuitLayout} from '../circuitLayout.mjs';
import {computeImpulseEdges} from '../deps.mjs';
import {evaluateSheet, parseCellKey} from '../formula.mjs';
import {getGroupEstimateSpec, isGroupEstimateRevealed} from '../groupEstimate.mjs';
import {canEditArk} from '../model.mjs';
import {reconcileLockedTargets} from '../reverseSolve.mjs';

const SVG_NS = 'http://www.w3.org/2000/svg';
const safeStr = v => (v === null || v === undefined ? '' : String(v));

function appendIconLabel(target, iconName, text, size = 12) {
 target.append(createIconEl(iconName, {size}));
 if (text) target.append(typeof document?.createTextNode === 'function' ? document.createTextNode(text) : el('span', '', text));
 return target;
}

function wireStopClick(btn, fn) {
 btn.addEventListener('pointerdown', e => e.stopPropagation());
 btn.addEventListener('click', e => {
  e.stopPropagation();
  fn(e);
 });
 return btn;
}

function el(tag, cls = '', text = '', attrs = null) {
 const node = document.createElement(tag);
 if (cls) node.className = cls;
 if (text !== '') node.textContent = text;
 if (attrs) for (const [k, v] of Object.entries(attrs)) if (v !== undefined && v !== null) node.setAttribute(k, String(v));
 return node;
}

function svgEl(tag, attrs = null) {
 const node = document.createElementNS(SVG_NS, tag);
 if (attrs) for (const [k, v] of Object.entries(attrs)) if (v !== undefined && v !== null) node.setAttribute(k, String(v));
 return node;
}

function buildCablePath(edge, fromNode, toNode, reverseGeom = false) {
 const src = reverseGeom ? toNode : fromNode;
 const dst = reverseGeom ? fromNode : toNode;
 const x1 = reverseGeom ? src.ports.in.x : src.ports.out.x;
 const y1 = reverseGeom ? src.ports.in.y : src.ports.out.y;
 const x2 = reverseGeom ? dst.ports.out.x : dst.ports.in.x;
 const y2 = reverseGeom ? dst.ports.out.y : dst.ports.in.y;

 if (edge.isCycle || (!reverseGeom && x1 >= x2 - 8)) {
  const arch = Math.max(48, Math.min(110, Math.abs(x1 - x2) * 0.25 + 42));
  const cy = Math.min(y1, y2) - arch;
  return `M ${x1} ${y1} C ${x1 + 54} ${cy}, ${x2 - 54} ${cy}, ${x2} ${y2}`;
 }
 const dx = Math.max(38, Math.abs(x2 - x1) * 0.48);
 const cx1 = reverseGeom ? x1 - dx : x1 + dx;
 const cx2 = reverseGeom ? x2 + dx : x2 - dx;
 return `M ${x1} ${y1} C ${cx1} ${y1}, ${cx2} ${y2}, ${x2} ${y2}`;
}

function renderMiniChartSvg(doc, sheetId, chartSpec, themeId) {
 const ds = extractChartDataset(doc, sheetId, chartSpec, {themeId});
 const w = 220;
 const h = 76;
 const svg = svgEl('svg', {
  class: 'a-circuit-chart-svg',
  viewBox: `0 0 ${w} ${h}`,
  width: w,
  height: h,
  role: 'img',
  'aria-label': chartSpec.title || 'Diagram'
 });
 if (ds.isEmpty || !ds.series.length) {
  const txt = svgEl('text', {x: w / 2, y: h / 2 + 4, 'text-anchor': 'middle', 'font-size': '11', fill: 'currentColor', opacity: '0.65'});
  txt.textContent = 'Inga data i urval';
  svg.append(txt);
  return svg;
 }
 const vals = ds.series[0].values || [];
 const color = ds.series[0].color || 'var(--accent, #38bdf8)';
 const maxV = Math.max(1, ...vals.map(v => Math.abs(Number(v) || 0)));
 const n = Math.min(12, Math.max(1, vals.length));
 const step = (w - 16) / n;
 if (chartSpec.type === 'line' || chartSpec.type === 'area') {
  const pts = vals
   .slice(0, n)
   .map((v, i) => `${(8 + i * step + step / 2).toFixed(1)},${(h - 10 - (Math.max(0, Number(v) || 0) / maxV) * (h - 20)).toFixed(1)}`);
  svg.append(
   svgEl('polyline', {fill: 'none', stroke: color, 'stroke-width': '2', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', points: pts.join(' ')})
  );
 } else {
  const barW = Math.max(4, step - 4);
  for (let i = 0; i < n; i++) {
   const bh = Math.max(3, (Math.max(0, Number(vals[i]) || 0) / maxV) * (h - 16));
   svg.append(
    svgEl('rect', {
     x: (8 + i * step + 2).toFixed(1),
     y: (h - 8 - bh).toFixed(1),
     width: barW.toFixed(1),
     height: bh.toFixed(1),
     rx: '2',
     fill: color,
     opacity: '0.82'
    })
   );
  }
 }
 return svg;
}

function renderProbBandEl(prob) {
 const wrap = el('div', 'a-circuit-prob');
 const bins = Array.isArray(prob.bins) ? prob.bins : [];
 if (bins.length > 0) {
  const w = 216;
  const h = 22;
  const svg = svgEl('svg', {class: 'a-circuit-prob-svg', viewBox: `0 0 ${w} ${h}`, width: w, height: h, 'aria-hidden': 'true'});
  const step = w / bins.length;
  const bw = Math.max(2, step - 1.5);
  bins.forEach((ratio, i) => {
   const bh = Math.max(2, Math.round(Number(ratio) * (h - 4)));
   svg.append(
    svgEl('rect', {
     x: (i * step).toFixed(1),
     y: (h - bh).toFixed(1),
     width: bw.toFixed(1),
     height: bh,
     rx: '1',
     fill: 'var(--accent, #38bdf8)',
     opacity: '0.68'
    })
   );
  });
  wrap.append(svg);
 }
 const row = el('div', 'a-circuit-prob-row');
 row.append(
  el('span', 'a-circuit-prob-pill is-p10', `P10 ${prob.p10Display}`),
  el('span', 'a-circuit-prob-pill is-p50', `P50 ${prob.p50Display}`),
  el('span', 'a-circuit-prob-pill is-p90', `P90 ${prob.p90Display}`)
 );
 wrap.append(row);
 return wrap;
}

function renderNodeControls(host, sheet, node, canEdit) {
 const parts = [];
 if (node.slider) {
  const sl = node.slider;
  const slWrap = el('div', 'a-circuit-ctrl');
  const rng = el('input', 'a-circuit-slider', '', {
   type: 'range',
   min: sl.min,
   max: sl.max,
   step: sl.step,
   value: sl.value,
   'aria-label': `Reglage ${node.label || node.key}`,
   'data-circuit-slider': node.key
  });
  if (!canEdit || node.isElasticLever) rng.disabled = true;
  if (node.isElasticLever) rng.title = 'Elastisk hävstång för låst mål — lås upp målet för att ändra manuellt';
  rng.addEventListener('pointerdown', e => e.stopPropagation());
  rng.addEventListener('input', () => previewCircuitSlider(host, sheet, node.key, rng.value));
  rng.addEventListener('change', () => host.sendOp?.({type: 'cell:set', sheetId: sheet.id, key: node.key, raw: String(rng.value)}));
  slWrap.append(rng);
  parts.push(slWrap);
 }
 if (node.timer) {
  const tm = node.timer;
  const row = el('div', 'a-circuit-ctrl-row');
  const toggleBtn = appendIconLabel(
   el('button', 'a-btn a-circuit-mini-btn', '', {type: 'button', 'data-circuit-timer': tm.running ? 'pause' : 'start'}),
   tm.running ? 'pause' : 'play',
   tm.running ? ' Paus' : ' Start',
   11
  );
  const addBtn = el('button', 'a-btn a-circuit-mini-btn', '+1m', {type: 'button', 'data-circuit-timer': 'add'});
  const resetBtn = el('button', 'a-btn a-circuit-mini-btn', '↺', {type: 'button', title: 'Återställ timer', 'data-circuit-timer': 'reset'});
  for (const b of [toggleBtn, addBtn, resetBtn]) {
   if (!canEdit) b.disabled = true;
   b.addEventListener('pointerdown', e => e.stopPropagation());
  }
  const fire = (action, extra = {}) =>
   host.handleWidgetAction?.({
    kind: 'timer',
    action,
    id: tm.isRoomTimer ? 'room' : tm.widgetId,
    durationMs: (tm.duration || 300) * 1000,
    label: tm.label,
    ...extra
   });
  toggleBtn.addEventListener('click', e => {
   e.stopPropagation();
   fire(tm.running ? 'pause' : 'start');
  });
  addBtn.addEventListener('click', e => {
   e.stopPropagation();
   fire('add', {deltaMs: 60_000});
  });
  resetBtn.addEventListener('click', e => {
   e.stopPropagation();
   fire('reset');
  });
  row.append(toggleBtn, addBtn, resetBtn);
  parts.push(row);
 }
 if (node.dice) {
  const dc = node.dice;
  const row = el('div', 'a-circuit-ctrl-row');
  const rollBtn = appendIconLabel(
   el('button', 'a-btn a-circuit-mini-btn', '', {type: 'button', 'data-circuit-dice': dc.widgetId}),
   'dice',
   ` Slå ${dc.spec || 'd6'}`,
   12
  );
  wireStopClick(rollBtn, () => host.handleWidgetAction?.({kind: 'dice', action: 'roll', id: dc.widgetId, count: dc.count, sides: dc.sides}));
  row.append(rollBtn);
  parts.push(row);
 }
 return parts;
}

function buildNodeCard(host, sheet, node, selectedId, canEdit, themeId) {
 const isSel = selectedId === node.id;
 const card = el('article', 'a-circuit-node', '', {
  'data-node-id': node.id,
  'data-zone': node.zone,
  'data-cell-key': node.key,
  ...(node.redacted ? {'data-redacted': 'true'} : {}),
  ...(node.locked ? {'data-locked': 'true'} : {})
 });
 if (isSel) card.classList.add('is-selected');
 if (!node.redacted) {
  if (node.impulseRole === 'source') card.classList.add('is-impulse-src');
  else if (node.impulseRole === 'hit') card.classList.add('is-impulse-hit');
  else if (node.impulseRole === 'reverse-hit') card.classList.add('is-reverse-impulse');
 }
 card.style.left = `${node.x}px`;
 card.style.top = `${node.y}px`;
 card.style.width = `${node.width}px`;
 card.style.minHeight = `${node.height}px`;

 if (node.zone !== 'inputs') card.append(el('span', 'a-circuit-port is-in', '', {'aria-hidden': 'true'}));
 if (node.zone !== 'outputs') card.append(el('span', 'a-circuit-port is-out', '', {'aria-hidden': 'true'}));

 const head = el('div', 'a-circuit-node-head');
 const keyBadge = el('span', 'a-circuit-key', node.kind === 'chart' ? '' : node.key);
 if (node.kind === 'chart') keyBadge.append(createIconEl('lineChart', {size: 12}));
 const title = el('span', 'a-circuit-title', node.label || node.key);
 head.append(keyBadge, title);
 if (node.isKpi) head.append(appendIconLabel(el('span', 'a-circuit-tag is-kpi'), 'star', ' KPI', 11));
 if (node.locked) {
  const lockTag = el('button', 'a-circuit-tag is-lock', '', {type: 'button', title: 'Hantera låst mål (Alt+L)', 'data-circuit-lock': node.key});
  lockTag.append(createIconEl('lock', {size: 11}));
  wireStopClick(lockTag, () => host.openCellLockPopover?.(node.key));
  head.append(lockTag);
 }
 if (node.isElasticLever) head.append(appendIconLabel(el('span', 'a-circuit-tag is-lever'), 'bolt', ' Hävstång', 11));
 if (node.inScenario) head.append(appendIconLabel(el('span', 'a-circuit-tag is-scen'), 'layers', '', 11));
 card.append(head);

 if (node.redacted) {
  card.append(appendIconLabel(el('div', 'a-circuit-redacted'), 'lock', ' Skyddad cell', 12));
  return card;
 }

 const mvEntry = host.multiverseForCell?.(sheet.id, node.key) || host._multiverseCache?.bySheet?.[sheet.id]?.[node.key] || null;
 const geSpec = getGroupEstimateSpec(sheet, node.key);
 const geEnabled = Boolean(geSpec && geSpec.enabled !== false);
 const geRevealed = geEnabled ? isGroupEstimateRevealed(geSpec, host.workingDoc?.()?.facilitate ?? host.doc?.facilitate) : false;
 const geCount = geEnabled ? Object.keys(geSpec.entries || {}).length : 0;

 if (node.kind === 'chart' && node.chart) {
  const chartBox = el('div', 'a-circuit-chart-mini');
  chartBox.append(renderMiniChartSvg(host.workingDoc(), sheet.id, node.chart, themeId));
  card.append(chartBox);
  if (node.chart.range) card.append(el('div', 'a-circuit-formula', `Urval: ${node.chart.range}`));
 } else if (geEnabled && !geRevealed) {
  card.append(appendIconLabel(el('div', 'a-circuit-val', '', {'data-circuit-ge-val': node.key}), 'eyeOff', ` ${geCount} dolda`, 12));
  const geBtn = appendIconLabel(
   el('button', 'a-ge-pill', '', {type: 'button', 'data-circuit-ge': node.key, title: 'Öppna Gruppgissning'}),
   'users',
   ` ${geCount} dolda`,
   12
  );
  card.append(wireStopClick(geBtn, () => host.openGroupEstimatePopover?.(node.key)));
 } else if (mvEntry?.diverges) {
  if (node.isFormula && node.formula) card.append(el('div', 'a-circuit-formula', node.formula));
  const mvBox = el('div', 'a-mv-cell');
  const mvTop = el('div', 'a-mv-top');
  mvTop.append(el('span', 'a-mv-val-a', mvEntry.a.display));
  if (mvEntry.isInput && canEdit) {
   const picks = el('span', 'a-mv-picks');
   for (const [br, lbl] of [
    ['a', 'Välj A'],
    ['b', 'B']
   ]) {
    const btn = el('button', 'a-mv-pick', lbl, {type: 'button', 'data-circuit-mv-key': node.key, 'data-circuit-mv-branch': br});
    picks.append(wireStopClick(btn, () => host.collapseMultiverseCell?.(node.key, br)));
   }
   mvTop.append(picks);
  }
  const mvBot = el('div', 'a-mv-bot');
  const dCls = mvEntry.b.direction ? `a-mv-delta is-${mvEntry.b.direction}` : 'a-mv-delta';
  mvBot.append(el('span', 'a-mv-val-b', mvEntry.b.display), el('span', dCls, mvEntry.b.deltaDisplay || ''));
  mvBox.append(mvTop, mvBot);
  card.append(mvBox);
 } else {
  if (node.isFormula && node.formula) card.append(el('div', 'a-circuit-formula', node.formula));
  const valEl = el('div', node.error ? 'a-circuit-val is-err' : 'a-circuit-val', node.display || '—', {'data-circuit-val-for': node.key});
  card.append(valEl);
  for (const ctrl of renderNodeControls(host, sheet, node, canEdit)) card.append(ctrl);
  if (node.prob) card.append(renderProbBandEl(node.prob));
  if (geEnabled) {
   const geBtn = appendIconLabel(
    el('button', 'a-ge-pill is-mini', '', {type: 'button', 'data-circuit-ge': node.key, title: 'Öppna Gruppgissning'}),
    'users',
    ` ${geCount} st`,
    12
   );
   card.append(wireStopClick(geBtn, () => host.openGroupEstimatePopover?.(node.key)));
  }
 }

 card.addEventListener('pointerdown', e => e.stopPropagation());
 card.addEventListener('click', () => {
  host.circuitSelectedNodeId = host.circuitSelectedNodeId === node.id ? null : node.id;
  if (!node.id.startsWith('chart:')) {
   const p = parseCellKey(node.id);
   if (p) {
    host.activeCell = {col: p.col, row: p.row};
    host.selAnchor = {col: p.col, row: p.row};
    host.selFocus = {col: p.col, row: p.row};
   }
  }
  syncSelectionHighlight(host);
 });
 return card;
}

function renderSvgCables(svg, layout, selectedId) {
 svg.replaceChildren();
 const defs = svgEl('defs');
 const mkArr = (id, color) => {
  const m = svgEl('marker', {id, viewBox: '0 0 10 10', refX: '8', refY: '5', markerWidth: '6', markerHeight: '6', orient: 'auto-start-reverse'});
  m.append(svgEl('path', {d: 'M 0 1 L 10 5 L 0 9 z', fill: color}));
  return m;
 };
 defs.append(mkArr('ac-arr-fwd', 'var(--border-strong, #64748b)'));
 defs.append(mkArr('ac-arr-imp', 'var(--accent, #38bdf8)'));
 defs.append(mkArr('ac-arr-rev', '#fbbf24'));
 defs.append(mkArr('ac-arr-cyc', '#fb7185'));
 svg.append(defs);

 const nodeMap = new Map(layout.nodes.map(n => [n.id, n]));
 for (const edge of layout.edges) {
  const fromNode = nodeMap.get(edge.from);
  const toNode = nodeMap.get(edge.to);
  if (!fromNode || !toNode) continue;

  const isRev = edge.impulse === 'reverse';
  const d = buildCablePath(edge, fromNode, toNode, false);
  const isRelated = Boolean(selectedId && (edge.from === selectedId || edge.to === selectedId));
  const cls = [
   'a-circuit-cable',
   edge.isCycle ? 'is-cycle' : '',
   isRelated ? 'is-selected' : '',
   edge.impulse === 'forward' ? 'is-impulse-forward' : '',
   isRev ? 'is-impulse-reverse' : ''
  ]
   .filter(Boolean)
   .join(' ');
  const marker = edge.isCycle ? 'url(#ac-arr-cyc)' : isRev ? 'url(#ac-arr-rev)' : edge.impulse === 'forward' ? 'url(#ac-arr-imp)' : 'url(#ac-arr-fwd)';

  svg.append(
   svgEl('path', {class: cls, d, 'data-edge-from': edge.from, 'data-edge-to': edge.to, 'marker-end': edge.kind === 'impulse' || !isRev ? marker : undefined})
  );

  if (edge.impulse) {
   const beamD = isRev && edge.kind !== 'impulse' ? buildCablePath(edge, fromNode, toNode, true) : d;
   const delay = `${Math.min(320, (edge.impulseDepth || 0) * 100)}ms`;
   svg.append(
    svgEl('path', {
     class: `a-circuit-beam ${isRev ? 'is-reverse' : 'is-forward'}`,
     d: beamD,
     pathLength: '100',
     style: `animation-delay:${delay}`,
     'marker-end': isRev ? 'url(#ac-arr-rev)' : 'url(#ac-arr-imp)'
    })
   );
  }
 }
}

function syncSelectionHighlight(host) {
 const stage = host.shell?.querySelector('[data-circuit-stage]');
 const layout = host._circuitLayout;
 if (!stage || !layout) return;
 const sel = host.circuitSelectedNodeId;
 const connected = new Set(sel ? [sel] : []);
 if (sel) {
  for (const e of layout.edges) {
   if (e.from === sel) connected.add(e.to);
   if (e.to === sel) connected.add(e.from);
  }
 }
 for (const card of stage.querySelectorAll('.a-circuit-node')) {
  const nid = card.getAttribute('data-node-id');
  card.classList.toggle('is-selected', nid === sel);
  card.classList.toggle('is-dimmed', Boolean(sel && !connected.has(nid)));
 }
 const svg = stage.querySelector('.a-circuit-svg');
 if (svg) renderSvgCables(svg, layout, sel);
}

function previewCircuitSlider(host, sheet, key, nextVal) {
 const workDoc = host.workingDoc();
 if (!workDoc?.sheets?.[sheet.id]) return;
 const previewDoc = {
  ...workDoc,
  sheets: {
   ...workDoc.sheets,
   [sheet.id]: {
    ...sheet,
    cells: {...(sheet.cells || {}), [key]: {...(sheet.cells?.[key] || {}), raw: String(nextVal)}}
   }
  }
 };
 let targetDoc = previewDoc;
 let solvedLocks = [];
 if (sheet.lockedTargets && Object.keys(sheet.lockedTargets).length > 0) {
  const rec = reconcileLockedTargets(previewDoc, sheet.id, {changedKeys: [key], maxTimeMs: 16});
  if (!rec.ok) return;
  targetDoc = rec.doc;
  solvedLocks = rec.solvedLocks || [];
 }
 const evalNext = evaluateSheet(targetDoc, sheet.id, {now: new Date(), roomContext: host.getRoomContextValue?.()})?.cells || {};
 const stage = host.shell?.querySelector('[data-circuit-stage]');
 if (!stage) return;
 for (const sl of solvedLocks) {
  const leverSlider = stage.querySelector(`[data-circuit-slider="${sl.byKey}"]`);
  if (leverSlider) leverSlider.value = String(sl.solvedInput);
 }
 for (const valEl of stage.querySelectorAll('[data-circuit-val-for]')) {
  const k = valEl.getAttribute('data-circuit-val-for');
  if (!k || !evalNext[k]) continue;
  if (sheet.cells?.[k]?.redacted || valEl.closest?.('[data-redacted="true"]')) continue;
  valEl.textContent = safeStr(evalNext[k].error || evalNext[k].display || '—');
 }
 const impulse = computeImpulseEdges(targetDoc, sheet.id, [key, ...solvedLocks.map(sl => sl.byKey).filter(Boolean)], null, evalNext, {
  maxDepth: 24,
  maxEdges: 200
 });
 const activeEdgeSigs = new Set(
  (impulse.edges || []).filter(ed => !sheet.cells?.[ed.from]?.redacted && !sheet.cells?.[ed.to]?.redacted).map(ed => `${ed.from}->${ed.to}`)
 );
 const impulseTargets = new Set(impulse.targetKeys || []);
 for (const cable of stage.querySelectorAll('.a-circuit-cable')) {
  const from = cable.getAttribute('data-edge-from');
  const to = cable.getAttribute('data-edge-to');
  const hit = Boolean(
   from &&
    !sheet.cells?.[from]?.redacted &&
    (!to || !sheet.cells?.[to]?.redacted) &&
    (activeEdgeSigs.has(`${from}->${to || ''}`) || from === key || (to?.startsWith('chart:') && impulseTargets.has(from)))
  );
  cable.classList.toggle('is-impulse-forward', hit);
 }
}

export function computeCircuitWheelZoom(curZoom, deltaY, deltaMode = 0, ctrlKey = false) {
 const scale = deltaMode === 1 ? 24 : deltaMode === 2 ? 240 : 1;
 const dy = Math.max(-120, Math.min(120, (Number(deltaY) || 0) * scale));
 if (!dy) return Number(curZoom) || 1;
 const factor = Math.exp(-dy * (ctrlKey ? 0.0022 : 0.0009));
 return Math.max(0.35, Math.min(2, Math.round((Number(curZoom) || 1) * factor * 1000) / 1000));
}

/** Beräknar ny zoom och panorering runt en angiven punkt i kretskortets yta. */
export function computeCircuitZoomAroundPoint({zoom = 1, pan = {x: 24, y: 20}, nextZoom = 1, localX = 0, localY = 0} = {}) {
 const curZ = Math.max(0.35, Math.min(2, Number(zoom) || 1));
 const clamped = Math.max(0.35, Math.min(2, Math.round((Number(nextZoom) || 1) * 1000) / 1000));
 const p = pan || {x: 24, y: 20};
 const wx = (localX - p.x) / curZ;
 const wy = (localY - p.y) / curZ;
 return {zoom: clamped, pan: {x: Math.round((localX - wx * clamped) * 10) / 10, y: Math.round((localY - wy * clamped) * 10) / 10}};
}

/** Beräknar zoom och panorering så att hela kretskortets layout passar i vyytan. */
export function computeCircuitFitTransform({
 stageWidth = 900,
 stageHeight = 560,
 contentBounds = {width: 800, height: 420},
 hudHeight = 46,
 padding = 28
} = {}) {
 const cw = Math.max(120, Number(contentBounds?.width) || 800);
 const ch = Math.max(120, Number(contentBounds?.height) || 420);
 const sw = Math.max(240, Number(stageWidth) || 900);
 const sh = Math.max(200, Number(stageHeight) || 560);
 const rawZoom = Math.min(Math.max(120, sw - padding * 2) / cw, Math.max(120, sh - hudHeight - padding * 2) / ch, 1.5);
 const zoom = Math.max(0.35, Math.min(1.5, Math.round(rawZoom * 100) / 100));
 return {
  zoom,
  pan: {x: Math.round(((sw - cw * zoom) / 2) * 10) / 10, y: Math.round((hudHeight + Math.max(8, (sh - hudHeight - ch * zoom) / 2)) * 10) / 10}
 };
}

function applyViewportTransform(host, stage) {
 const vp = stage?.querySelector('.a-circuit-viewport');
 if (!vp) return;
 const pan = host.circuitPan || {x: 24, y: 20};
 const zoom = Math.max(0.35, Math.min(2, Number(host.circuitZoom) || 1));
 vp.style.transform = `translate(${Math.round(pan.x)}px, ${Math.round(pan.y)}px) scale(${zoom})`;
 const lbl = stage.querySelector('[data-circuit-zoom-label]');
 if (lbl) lbl.textContent = `${Math.round(zoom * 100)}%`;
}

function wirePanZoom(host, stage) {
 let drag = null;
 stage.addEventListener('pointerdown', e => {
  if (e.button !== 0 || e.target?.closest?.('.a-circuit-node, .a-circuit-hud, button, input')) return;
  const pan = host.circuitPan || {x: 24, y: 20};
  drag = {sx: e.clientX, sy: e.clientY, px: pan.x, py: pan.y};
  stage.classList.add('is-panning');
 });
 stage.addEventListener('pointermove', e => {
  if (!drag) return;
  host.circuitPan = {x: drag.px + (e.clientX - drag.sx), y: drag.py + (e.clientY - drag.sy)};
  applyViewportTransform(host, stage);
 });
 const endPan = () => {
  drag = null;
  stage.classList.remove('is-panning');
 };
 stage.addEventListener('pointerup', endPan);
 stage.addEventListener('pointercancel', endPan);
 stage.addEventListener(
  'wheel',
  e => {
   e.preventDefault();
   const cur = Number(host.circuitZoom) || 1;
   const nextZoom = computeCircuitWheelZoom(cur, e.deltaY, e.deltaMode, e.ctrlKey);
   const rect = stage.getBoundingClientRect?.() || {left: 0, top: 0, width: stage.clientWidth || 900, height: stage.clientHeight || 560};
   const localX = typeof e.clientX === 'number' && rect.width ? e.clientX - rect.left : (rect.width || 900) / 2;
   const localY = typeof e.clientY === 'number' && rect.height ? e.clientY - rect.top : (rect.height || 560) / 2;
   const next = computeCircuitZoomAroundPoint({zoom: cur, pan: host.circuitPan, nextZoom, localX, localY});
   host.circuitZoom = next.zoom;
   host.circuitPan = next.pan;
   applyViewportTransform(host, stage);
  },
  {passive: false}
 );
}

/**
 * Monterar den interaktiva Kretskortsvyn i `[data-circuit-host]` utan någon direkt HTML-tilldelning.
 * @param {HTMLElement & { shell?: HTMLElement | null, workingDoc: () => import('../../types/ark.d.mts').ArkDoc, _mcCache?: { bySheet?: Record<string, Record<string, Record<string, unknown>>> } | null, _activeImpulses?: unknown, getRoomContextValue?: () => Record<string, unknown>, _circuitLayout?: unknown, applyScenario?: (id: string) => void, circuitZoom?: number, circuitPan?: { x: number, y: number }, circuitSelectedNodeId?: string | null, doc?: import('../../types/ark.d.mts').ArkDoc | null, me?: unknown, isTimeTraveling?: () => boolean, previewProposalId?: string | null, activeThemeId?: () => string }} host
 * @param {import('../../types/ark.d.mts').Sheet} sheet
 * @param {Record<string, import('../../types/ark.d.mts').EvalCellRecord>} evalCells
 */
export function mountCircuitView(host, sheet, evalCells) {
 const mount = host.shell?.querySelector('[data-circuit-host]');
 if (!mount || !sheet) return;
 const layout = buildCircuitLayout(host.workingDoc(), sheet.id, {
  evalCells,
  mcByKey: host._mcCache?.bySheet?.[sheet.id] || null,
  activeImpulses: host._activeImpulses || null,
  now: new Date(),
  roomContext: host.getRoomContextValue?.() || null
 });
 host._circuitLayout = layout;

 const stage = el('div', 'a-circuit-stage', '', {'data-circuit-stage': 'true'});
 const hud = el('div', 'a-circuit-hud');
 const leftHud = el('div', 'a-circuit-hud-group');
 for (const sc of layout.scenarios) {
  const pill = appendIconLabel(
   el('button', `a-fx-chip${sc.isActive ? ' on' : ''}`, '', {type: 'button', 'data-circuit-scenario': sc.id}),
   'layers',
   ` ${sc.name}`,
   12
  );
  leftHud.append(wireStopClick(pill, () => host.applyScenario?.(sc.id)));
 }
 if (layout.cycleCount > 0) leftHud.append(appendIconLabel(el('span', 'a-circuit-cycle-badge'), 'history', ` ${layout.cycleCount} cykel bruten`, 12));

 const rightHud = el('div', 'a-circuit-hud-group');
 rightHud.append(el('span', 'a-circuit-stats', `${layout.nodes.length} noder · ${layout.edges.length} kablar`));
 const zoomOut = el('button', 'a-btn a-circuit-zoom-btn', '−', {type: 'button', title: 'Zooma ut', 'data-circuit-zoom-out': 'true'});
 const zoomLbl = el('span', 'a-circuit-zoom-val', `${Math.round((host.circuitZoom || 1) * 100)}%`, {'data-circuit-zoom-label': 'true'});
 const zoomIn = el('button', 'a-btn a-circuit-zoom-btn', '+', {type: 'button', title: 'Zooma in', 'data-circuit-zoom-in': 'true'});
 const zoomFit = appendIconLabel(
  el('button', 'a-btn a-circuit-zoom-btn', '', {type: 'button', title: 'Anpassa till vy', 'data-circuit-fit': 'true'}),
  'target',
  ' Passa',
  12
 );
 const zoomStageCenter = delta => {
  const next = computeCircuitZoomAroundPoint({
   zoom: host.circuitZoom || 1,
   pan: host.circuitPan,
   nextZoom: (host.circuitZoom || 1) + delta,
   localX: (stage.clientWidth || 900) / 2,
   localY: (stage.clientHeight || 560) / 2
  });
  host.circuitZoom = next.zoom;
  host.circuitPan = next.pan;
  applyViewportTransform(host, stage);
 };
 zoomOut.addEventListener('click', () => zoomStageCenter(-0.1));
 zoomIn.addEventListener('click', () => zoomStageCenter(0.1));
 zoomFit.addEventListener('click', () => {
  const fit = computeCircuitFitTransform({
   stageWidth: stage.clientWidth || 900,
   stageHeight: stage.clientHeight || 560,
   contentBounds: layout.bounds
  });
  host.circuitZoom = fit.zoom;
  host.circuitPan = fit.pan;
  applyViewportTransform(host, stage);
 });
 rightHud.append(zoomOut, zoomLbl, zoomIn, zoomFit);
 hud.append(leftHud, rightHud);

 const viewport = el('div', 'a-circuit-viewport');
 viewport.style.width = `${layout.bounds.width}px`;
 viewport.style.height = `${layout.bounds.height}px`;

 for (const col of layout.columns) {
  const hdr = el('div', 'a-circuit-col-hdr', col.label, {'data-zone': col.zone});
  hdr.style.left = `${col.x}px`;
  viewport.append(hdr);
 }

 const svg = svgEl('svg', {
  class: 'a-circuit-svg',
  width: layout.bounds.width,
  height: layout.bounds.height,
  viewBox: `0 0 ${layout.bounds.width} ${layout.bounds.height}`,
  'aria-hidden': 'true'
 });
 renderSvgCables(svg, layout, host.circuitSelectedNodeId);
 viewport.append(svg);

 const nodesLayer = el('div', 'a-circuit-nodes');
 if (layout.nodes.length === 0) {
  nodesLayer.append(el('div', 'a-circuit-empty', 'Tomt kretskort — lägg till värden, formler, timers eller diagram i bladet.'));
 } else {
  const canEdit = canEditArk(host.doc, host.me) && !host.isTimeTraveling?.() && !host.previewProposalId;
  const themeId = host.activeThemeId?.() || 'space';
  for (const node of layout.nodes) nodesLayer.append(buildNodeCard(host, sheet, node, host.circuitSelectedNodeId, canEdit, themeId));
 }
 viewport.append(nodesLayer);
 stage.append(hud, viewport);
 wirePanZoom(host, stage);
 mount.replaceChildren(stage);
 applyViewportTransform(host, stage);
}

/** Uppdaterar glödande framåt- och bakåtriktade SVG Bézier-impulskablar utan full DOM-ombyggnad. */
export function updateCircuitImpulses(host) {
 const stage = host.shell?.querySelector('[data-circuit-stage]');
 const sheet = host.activeSheet?.();
 if (!stage || !sheet) return;
 const layout = buildCircuitLayout(host.workingDoc(), sheet.id, {
  evalCells: host.lastEvalCells || host.evaluatedSheet?.(sheet.id)?.cells || null,
  mcByKey: host._mcCache?.bySheet?.[sheet.id] || null,
  activeImpulses: host._activeImpulses || null,
  now: new Date()
 });
 host._circuitLayout = layout;
 const svg = stage.querySelector('.a-circuit-svg');
 if (svg) renderSvgCables(svg, layout, host.circuitSelectedNodeId);
 const roleById = new Map(layout.nodes.map(n => [n.id, n.impulseRole || null]));
 for (const card of stage.querySelectorAll('.a-circuit-node')) {
  const isRedacted = card.getAttribute('data-redacted') === 'true';
  const role = isRedacted ? null : roleById.get(card.getAttribute('data-node-id'));
  card.classList.toggle('is-impulse-src', role === 'source');
  card.classList.toggle('is-impulse-hit', role === 'hit');
  card.classList.toggle('is-reverse-impulse', role === 'reverse-hit');
 }
}

/** Uppdaterar värden in-place på Kretskortet när tickande smartobjekt (@timer/@klocka) ändras. */
export function syncCircuitLiveTick(host, nextEvalCells) {
 const stage = host.shell?.querySelector('[data-circuit-stage]');
 if (!stage || !nextEvalCells) return;
 const sheet = host.activeSheet?.();
 for (const valEl of stage.querySelectorAll('[data-circuit-val-for]')) {
  const key = valEl.getAttribute('data-circuit-val-for');
  if (!key || sheet?.cells?.[key]?.redacted || valEl.closest?.('[data-redacted="true"]')) continue;
  const rec = nextEvalCells[key];
  if (rec) valEl.textContent = safeStr(rec.error || rec.display || '—');
 }
}
