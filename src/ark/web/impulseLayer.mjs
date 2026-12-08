// Röntgenlager (X-Ray) och live-beroendeimpulser (rena SVG-DOM-noder) för Concept | Ark.

import {getStudioTheme} from '../../suite/tokens.mjs';
import {isFormulaRaw} from '../calcRows.mjs';
import {computeImpulseEdges, computeRoutedArrowPaths, getExternalUsageBadges, traceCellLineage} from '../deps.mjs';
import {cellKey, evaluateWorkbook, extractFormulaRefTokens, parseCellKey} from '../formula.mjs';
import {findTickingSmartObjectKeys} from '../smartObjects.mjs';
import {XRAY_LENSES, XRAY_LENS_META, analyzeSheetXray} from '../xray.mjs';
import {syncCircuitLiveTick, updateCircuitImpulses} from './circuitView.mjs';

const SVG_NS = 'http://www.w3.org/2000/svg';
const safeStr = v => (v === null || v === undefined ? '' : String(v));

function mkSvg(tag, attrs = {}) {
 const el = document.createElementNS(SVG_NS, tag);
 for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
 return el;
}

export function clearXrayHold(host) {
 if (!host.xrayAltHeld) return;
 host.xrayAltHeld = false;
 host.syncTableSelectionUi();
 host.syncCalcAutoRevealDom?.();
 renderXrayOverlay(host);
}

export function toggleXray(host) {
 host.xrayPinned = !host.xrayPinned;
 host.syncTableSelectionUi();
 host.syncCalcAutoRevealDom?.();
 renderXrayOverlay(host);
}

export function setXrayLens(host, lens, {enable = true} = {}) {
 if (!XRAY_LENSES.includes(lens)) return;
 host.xrayLens = lens;
 if (enable) host.xrayPinned = true;
 const meta = XRAY_LENS_META[lens];
 if (meta) host.showToast(`Röntgen: ${meta.label}`);
 host.render();
}

export function cycleXrayLens(host) {
 const idx = XRAY_LENSES.indexOf(host.xrayLens);
 const next = XRAY_LENSES[(idx + 1) % XRAY_LENSES.length];
 setXrayLens(host, next, {enable: true});
}

function clearXrayDom(host) {
 host._lastXrayDomSig = '';
 for (const td of host.shell.querySelectorAll(
  '.a-cell[data-xray-role], .a-cell[data-xray-provenance], .a-cell[data-xray-sens-dir], .a-cell[data-xray-dead], .a-cell.is-xray-formula-cell'
 )) {
  delete td.dataset.xrayRole;
  delete td.dataset.xrayProvenance;
  delete td.dataset.xraySensDir;
  delete td.dataset.xrayDead;
  td.classList.remove('is-xray-formula-cell');
  td.style.removeProperty('--xray-color');
  td.style.removeProperty('--xray-heat');
  if (td.dataset.xrayOrigTitle !== undefined) {
   if (td.dataset.xrayOrigTitle) td.title = td.dataset.xrayOrigTitle;
   else td.removeAttribute('title');
   delete td.dataset.xrayOrigTitle;
  }
 }
 for (const el of host.shell.querySelectorAll('.a-xray-badge, .a-xray-formula, .a-xray-val, .a-xray-tag')) el.remove();
 const svg = host.shell.querySelector('.a-xray-svg');
 svg?.replaceChildren?.();
 return svg;
}

/** Renderar Röntgen-överlägg (linjer, härkomst, känslighet eller död kod) med rena SVG-DOM-noder. */
export function renderXrayOverlay(host) {
 if (!host.shell) return;
 const active = Boolean(host.xrayPinned || host.xrayAltHeld);
 const curLens = XRAY_LENSES.includes(host.xrayLens) ? host.xrayLens : 'lineage';
 const sheet = host.activeSheet();
 const curActiveKey = host.activeCell ? cellKey(host.activeCell.col, host.activeCell.row) : '';
 const sig = active
  ? `${active}|${sheet?.id || ''}|${curLens}|${curActiveKey}|${host.editingKey || ''}|${(host.externalUsages || []).length}|${host.doc?.updatedAt || ''}|${Object.keys(sheet?.cells || {}).length}|${host.xraySensitivityTarget || ''}`
  : '';
 if (active && sheet && host._lastXrayDomSig === sig && host.shell.classList.contains('is-xray')) {
  return;
 }
 host.shell.classList.toggle('is-xray', active);
 const badgeBtn = host.shell.querySelector('[data-action="toggle-xray"]');
 if (badgeBtn) {
  badgeBtn.classList.toggle('on', active);
  badgeBtn.setAttribute('aria-pressed', active ? 'true' : 'false');
 }

 const svg = clearXrayDom(host);
 host.shell.dataset.xrayLens = curLens;
 if (!active || !sheet) {
  host._lastXrayAnalysis = null;
  host._lastXrayDomSig = '';
  return;
 }
 host._lastXrayDomSig = sig;
 void host.fetchExternalUsages();

 const evalCells = host.evaluatedSheet(sheet.id).cells || {};
 const setCellTag = (td, text, extraCls = '') => {
  const tag = document.createElement('span');
  tag.className = extraCls ? `a-xray-tag ${extraCls}` : 'a-xray-tag';
  tag.textContent = text;
  td.append(tag);
 };
 const setCellTooltip = (td, tip) => {
  if (!tip) return;
  if (td.dataset.xrayOrigTitle === undefined) td.dataset.xrayOrigTitle = td.getAttribute('title') || '';
  td.title = tip;
 };

 if (curLens !== 'lineage') {
  const analysis = analyzeSheetXray(host.workingDoc(), sheet.id, curLens, {
   evalCells,
   targetKey: host.xraySensitivityTarget,
   mcByFullId: host._mcCache?.byFullId || null,
   externalUsages: host.externalUsages || []
  });
  host._lastXrayAnalysis = analysis;

  if (curLens === 'provenance') {
   const provCells = analysis.provenance?.cells || {};
   for (const td of host.shell.querySelectorAll('.a-cell[data-key]')) {
    const info = provCells[td.dataset.key];
    if (!info) continue;
    td.dataset.xrayProvenance = info.kind;
    setCellTooltip(td, info.tooltip);
    if (info.kind === 'override') setCellTag(td, 'Override', 'is-override');
    else if (info.kind === 'live') setCellTag(td, 'LIVE', 'is-live');
   }
  } else if (curLens === 'sensitivity') {
   const sens =
    /** @type {{ targetKey?: string, targetLabel?: string, byCell?: Record<string, { direction?: string, intensity?: number, label?: string, sharePct?: number }> }} */ (
     analysis.sensitivity || {}
    );
   const byCell = sens.byCell || {};
   for (const td of host.shell.querySelectorAll('.a-cell[data-key]')) {
    const k = td.dataset.key;
    if (k === sens.targetKey) {
     td.dataset.xraySensDir = 'target';
     td.style.setProperty('--xray-heat', '1');
     setCellTooltip(td, `Målcell: ${sens.targetLabel || k}`);
     setCellTag(td, 'Mål', 'is-target');
     continue;
    }
    const drv = byCell[k];
    if (drv) {
     td.dataset.xraySensDir = drv.direction;
     td.style.setProperty('--xray-heat', String(drv.intensity));
     const sign = drv.direction === 'down' ? '−' : '+';
     setCellTooltip(td, `${drv.label}: ${sign}${drv.sharePct.toFixed(1)}% av utfallets känslighet`);
     setCellTag(td, `${sign}${Math.round(drv.sharePct)}%`, drv.direction === 'down' ? 'is-neg' : 'is-pos');
    } else if (sheet.cells?.[k]?.raw) {
     td.dataset.xraySensDir = 'dim';
    }
   }
  } else if (curLens === 'deadcode') {
   const dcCells = analysis.deadcode?.cells || {};
   for (const td of host.shell.querySelectorAll('.a-cell[data-key]')) {
    const info = dcCells[td.dataset.key];
    if (!info) continue;
    td.dataset.xrayDead = info.status;
    setCellTooltip(td, info.tooltip);
    if (info.status === 'dead-formula') setCellTag(td, 'Spökformel', 'is-dead');
    else if (info.status === 'orphan-input') setCellTag(td, 'Oanvänd', 'is-orphan');
   }
  }
  return;
 }

 const palette = getStudioTheme(host.activeThemeId());
 const pv = /** @type {Record<string, string>} */ (palette?.vars || {});
 const XRAY_PALETTE = [pv.accent || '#38bdf8', pv.accent2 || '#a855f7', '#34d399', pv.vote || '#fbbf24', '#f472b6', pv.danger || '#fb7185'];
 const activeKey = cellKey(host.activeCell.col, host.activeCell.row);
 const lineage = traceCellLineage(host.workingDoc(), sheet.id, activeKey);
 host._lastXrayAnalysis = {lens: 'lineage', lineage};
 const chainSet = new Set(lineage.chainNodes || [activeKey, ...lineage.directPrecedents, ...lineage.directDependents]);
 const nodeColors = lineage.nodeColors || {};
 const nodeRoles = lineage.nodeRoles || {};

 const colorForKey = k => {
  const idx = nodeColors[k] ?? 0;
  return XRAY_PALETTE[((idx % XRAY_PALETTE.length) + XRAY_PALETTE.length) % XRAY_PALETTE.length];
 };

 for (const td of host.shell.querySelectorAll('.a-cell[data-key]')) {
  const k = td.dataset.key;
  const inChain = chainSet.has(k);
  const raw = String(sheet.cells?.[k]?.raw || '');
  const isFormula = raw.startsWith('=');
  if (!inChain && !isFormula) continue;
  td.dataset.xrayRole = inChain ? nodeRoles[k] || (k === activeKey ? 'active' : 'sibling') : 'formula';
  td.style.setProperty('--xray-color', inChain ? colorForKey(k) : XRAY_PALETTE[0]);

  if (isFormula && host.editingKey !== k) {
   td.classList.add('is-xray-formula-cell');
   const fEl = document.createElement('span');
   fEl.className = 'a-xray-formula';
   const toks = extractFormulaRefTokens(raw);
   let cursor = 0;
   for (const tok of toks) {
    if (tok.start > cursor) fEl.append(document.createTextNode(raw.slice(cursor, tok.start)));
    const refSpan = document.createElement('span');
    refSpan.className = 'a-xray-ref-tok';
    const firstCellKey = parseCellKey(String(tok.ref).split('!').pop().split(':')[0])?.key;
    const tokColor =
     firstCellKey && nodeColors[firstCellKey] !== undefined ? colorForKey(firstCellKey) : XRAY_PALETTE[(tok.colorIdx ?? 0) % XRAY_PALETTE.length];
    refSpan.style.setProperty('--tok-color', tokColor);
    refSpan.textContent = tok.ref;
    fEl.append(refSpan);
    cursor = tok.end;
   }
   if (cursor < raw.length) fEl.append(document.createTextNode(raw.slice(cursor)));
   td.append(fEl);

   const rec = evalCells[k];
   const dispVal = rec?.error || rec?.display || '';
   if (dispVal !== '') {
    const valPill = document.createElement('span');
    valPill.className = 'a-xray-val';
    valPill.textContent = dispVal;
    td.append(valPill);
   }
  }

  if (inChain && k === activeKey) {
   const extHits = getExternalUsageBadges(host.workingDoc(), sheet.id, k, host.externalUsages);
   if (extHits.length) {
    const extTag = document.createElement('span');
    extTag.className = 'a-xray-badge';
    extTag.style.bottom = '2px';
    extTag.style.top = 'auto';
    extTag.textContent = `↗ ${extHits.length} extern${extHits.length > 1 ? 'a' : ''} (${extHits[0].title})`;
    td.append(extTag);
   }
  }
 }

 const table = host.shell.querySelector('.a-table');
 if (!svg || !table) return;
 const tableRect = table.getBoundingClientRect();
 if (!tableRect.width || !tableRect.height) return;
 svg.setAttribute('width', String(Math.ceil(tableRect.width)));
 svg.setAttribute('height', String(Math.ceil(tableRect.height)));
 svg.style.width = `${Math.ceil(tableRect.width)}px`;
 svg.style.height = `${Math.ceil(tableRect.height)}px`;

 const colHdrH = table.querySelector('thead')?.getBoundingClientRect?.().height || 28;
 const rowHdrW = table.querySelector('.a-corner')?.getBoundingClientRect?.().width || 44;

 const boxOf = k => {
  const td = host.shell.querySelector(`.a-cell[data-key="${k}"]`);
  if (!td) return null;
  const r = td.getBoundingClientRect();
  const left = r.left - tableRect.left;
  const top = r.top - tableRect.top;
  return {
   left,
   top,
   right: left + r.width,
   bottom: top + r.height,
   width: r.width,
   height: r.height,
   cx: left + r.width / 2,
   cy: top + r.height / 2
  };
 };

 const defs = mkSvg('defs');
 XRAY_PALETTE.forEach((clr, idx) => {
  const m = mkSvg('marker', {
   id: `ax-c${idx}`,
   viewBox: '0 0 10 10',
   refX: '8',
   refY: '5',
   markerWidth: '6',
   markerHeight: '6',
   orient: 'auto-start-reverse'
  });
  m.append(mkSvg('path', {d: 'M 0 1 L 10 5 L 0 9 z', fill: clr}));
  defs.append(m);
 });
 svg.append(defs);

 const boxMap = new Map();
 for (const edge of lineage.edges || []) {
  if (edge?.from && !boxMap.has(edge.from)) {
   const b = boxOf(edge.from);
   if (b) boxMap.set(edge.from, b);
  }
  if (edge?.to && !boxMap.has(edge.to)) {
   const b = boxOf(edge.to);
   if (b) boxMap.set(edge.to, b);
  }
 }
 const routed = computeRoutedArrowPaths(lineage.edges || [], boxMap, {
  colHdrH,
  rowHdrW,
  width: tableRect.width,
  height: tableRect.height
 });
 for (const {edge, p1, d} of routed) {
  const colorIdx = (((nodeColors[edge.from] ?? edge.colorIdx ?? 0) % XRAY_PALETTE.length) + XRAY_PALETTE.length) % XRAY_PALETTE.length;
  const stroke = XRAY_PALETTE[colorIdx];
  const sw = edge.direct === false ? '1.8' : '2.2';
  const op = edge.direct === false ? '0.8' : '0.94';
  svg.append(
   mkSvg('circle', {
    cx: p1.x.toFixed(1),
    cy: p1.y.toFixed(1),
    r: '3',
    fill: stroke,
    'fill-opacity': op
   })
  );
  svg.append(
   mkSvg('path', {
    d,
    fill: 'none',
    stroke,
    'stroke-width': sw,
    'stroke-dasharray': '5 3',
    'stroke-linecap': 'round',
    'stroke-opacity': op,
    'marker-end': `url(#ax-c${colorIdx})`
   })
  );
 }
}

/** Startar beroendeimpuls-strålar mellan källcell och beroende celler. */
export function triggerDependencyImpulse(host, sheetId, impulse, {continuous = false} = {}) {
 if (!impulse?.edges?.length) return;
 cancelAnimationFrame(host._impulseRafId);
 host._impulseRafId = 0;
 clearTimeout(host._impulseFadeTimer);
 clearTimeout(host._impulseClearTimer);
 const nextSrcSet = new Set(impulse.sourceKeys || []);
 for (const td of host.shell?.querySelectorAll('.a-cell.is-impulse-src, .a-cell.is-impulse-hit') || []) {
  if (!continuous || !nextSrcSet.has(td.dataset?.key)) td.classList.remove('is-impulse-src', 'is-impulse-reverse');
  td.classList.remove('is-impulse-hit', 'is-impulse-reverse');
  td.style.removeProperty('--impulse-delay');
 }
 host._activeImpulses = {
  sheetId,
  sourceKeys: impulse.sourceKeys || [],
  targetKeys: impulse.targetKeys || [],
  edges: impulse.edges,
  fading: false,
  continuous: Boolean(continuous),
  played: false
 };
 host._impulseRafId = requestAnimationFrame(() => {
  host._impulseRafId = 0;
  renderImpulseOverlay(host, {replay: true});
 });
 const fadeMs = continuous ? 1450 : 950;
 const clearMs = continuous ? 1800 : 1300;
 host._impulseFadeTimer = setTimeout(() => {
  if (!host._activeImpulses) return;
  host._activeImpulses.fading = true;
  host.shell?.querySelector('.a-impulse-svg')?.classList?.add('is-fading');
  for (const td of host.shell?.querySelectorAll('.a-cell.is-impulse-src, .a-cell.is-impulse-hit') || []) {
   td.classList.remove('is-impulse-src', 'is-impulse-hit', 'is-impulse-reverse');
   td.style.removeProperty('--impulse-delay');
  }
 }, fadeMs);
 host._impulseClearTimer = setTimeout(() => {
  host._activeImpulses = null;
  const svg = host.shell?.querySelector('.a-impulse-svg');
  svg?.replaceChildren?.();
  svg?.classList?.remove('is-fading');
  if (host.circuitMode) updateCircuitImpulses(host);
 }, clearMs);
}

/** Uppdaterar beroende celler in-place när ett tickande smartobjekt (@klocka/@timer) ändras. */
export function handleLiveObjectTick(host, stats = null) {
 if (!host.isConnected || !host.shell || !host.doc) return;
 if (host.isTimeTraveling() || host.previewProposalId || host.getAttribute('mode') === 'widget') return;
 const sheet = host.activeSheet();
 if (!sheet || !sheet.cells) return;
 const workDoc = host.workingDoc();
 if (!workDoc) return;
 const nowMs = Number.isFinite(Number(stats?.now)) ? Number(stats.now) : Date.now();
 const roomContext = host.getRoomContextValue();
 const prevEvalCells = host.lastEvalCells || host.evaluatedSheet(sheet.id).cells || {};
 const candidateKeys = findTickingSmartObjectKeys(sheet, workDoc, sheet.id, nowMs, roomContext, prevEvalCells);
 if (!candidateKeys.length) return;

 const hasFormula = Object.values(sheet.cells).some(c => isFormulaRaw(c?.raw));
 if (!hasFormula) return;

 const nextWb = evaluateWorkbook(workDoc, {
  now: new Date(nowMs),
  roomContext,
  mcByFullId: host._mcCache?.byFullId
 });
 const nextEvalCells = nextWb.sheets?.[sheet.id]?.cells || {};
 const changedSourceKeys = candidateKeys.filter(k => {
  const prev = prevEvalCells[k];
  const next = nextEvalCells[k];
  return prev?.value !== next?.value || prev?.numeric !== next?.numeric || prev?.display !== next?.display;
 });
 if (!changedSourceKeys.length) return;

 host._evalCache = nextWb;
 host.lastEvalCells = nextEvalCells;

 const impulse = computeImpulseEdges(workDoc, sheet.id, changedSourceKeys, prevEvalCells, nextEvalCells);
 if (!impulse.edges.length) return;

 for (const targetKey of impulse.targetKeys) {
  if (sheet.cells?.[targetKey]?.redacted) continue;
  if (host.editingKey === targetKey) continue;
  if (host.viewLayers?.showFormulas && isFormulaRaw(sheet.cells?.[targetKey]?.raw)) continue;
  const td = host.shell.querySelector(`.a-cell[data-key="${targetKey}"]`);
  if (!td) continue;
  const rec = nextEvalCells[targetKey];
  const nextDisp = rec?.error || safeStr(rec?.display ?? '');
  const progFill = td.querySelector('.a-progress-fill');
  const progVal = td.querySelector('.a-progress-val');
  if (progFill && progVal && typeof rec?.numeric === 'number') {
   const pct = Math.max(0, Math.min(100, Math.round(rec.numeric)));
   progFill.style.width = `${pct}%`;
   progVal.textContent = `${pct}%`;
   continue;
  }
  const statusPill = td.querySelector('.a-status-pill');
  if (statusPill) {
   statusPill.textContent = nextDisp;
   statusPill.dataset.status = nextDisp.toLowerCase();
   continue;
  }
  const textEl = td.querySelector('.a-cell-text');
  if (textEl && !textEl.hasAttribute('data-widget-scope')) {
   textEl.textContent = nextDisp;
  }
 }
 if (host.circuitMode) syncCircuitLiveTick(host, nextEvalCells);

 triggerDependencyImpulse(host, sheet.id, impulse, {continuous: true});
}

/** Renderar aktiva beroendeimpulser som animerade SVG-strålar. */
export function renderImpulseOverlay(host, {replay = true} = {}) {
 if (!host.shell) return;
 if (host.circuitMode) {
  updateCircuitImpulses(host);
  return;
 }
 const imp = host._activeImpulses;
 const sheet = host.activeSheet();
 const activeForSheet = Boolean(imp && sheet && imp.sheetId === sheet.id && imp.edges?.length);
 const srcSet = new Set(activeForSheet ? imp.sourceKeys || [] : []);
 for (const td of host.shell.querySelectorAll('.a-cell.is-impulse-src, .a-cell.is-impulse-hit')) {
  if (!activeForSheet || !srcSet.has(td.dataset?.key)) td.classList.remove('is-impulse-src', 'is-impulse-reverse');
  td.classList.remove('is-impulse-hit', 'is-impulse-reverse');
  td.style.removeProperty('--impulse-delay');
 }
 const svg = host.shell.querySelector('.a-impulse-svg');
 if (!svg) return;
 svg.replaceChildren();
 svg.classList.toggle('is-fading', Boolean(imp?.fading));

 if (!activeForSheet) return;
 const shouldAnimate = Boolean(replay && !imp.played);
 if (shouldAnimate) imp.played = true;

 const table = host.shell.querySelector('.a-table');
 if (!table) return;
 const tableRect = table.getBoundingClientRect();
 if (!tableRect.width || !tableRect.height) return;

 const w = Math.ceil(tableRect.width);
 const h = Math.ceil(tableRect.height);
 svg.setAttribute('width', String(w));
 svg.setAttribute('height', String(h));
 svg.style.width = `${w}px`;
 svg.style.height = `${h}px`;

 const colHdrH = table.querySelector('thead')?.getBoundingClientRect?.().height || 28;
 const rowHdrW = table.querySelector('.a-corner')?.getBoundingClientRect?.().width || 44;

 const theme = getStudioTheme(host.activeThemeId());
 const tv = /** @type {Record<string, string>} */ (theme?.vars || {});
 const IMPULSE_COLORS = [tv.accent || '#38bdf8', tv.accent2 || '#a855f7', '#34d399', tv.vote || '#fbbf24'];
 const REVERSE_COLORS = [tv.vote || '#fbbf24', tv.accent2 || '#a855f7'];

 const defs = mkSvg('defs');
 IMPULSE_COLORS.forEach((clr, idx) => {
  const m = mkSvg('marker', {
   id: `aimp-${idx}`,
   viewBox: '0 0 10 10',
   refX: '8',
   refY: '5',
   markerWidth: '6',
   markerHeight: '6',
   orient: 'auto-start-reverse'
  });
  m.append(mkSvg('path', {d: 'M 0 1 L 10 5 L 0 9 z', fill: clr}));
  defs.append(m);
 });
 REVERSE_COLORS.forEach((clr, idx) => {
  const m = mkSvg('marker', {
   id: `aimp-rev-${idx}`,
   viewBox: '0 0 10 10',
   refX: '8',
   refY: '5',
   markerWidth: '6',
   markerHeight: '6',
   orient: 'auto-start-reverse'
  });
  m.append(mkSvg('path', {d: 'M 0 1 L 10 5 L 0 9 z', fill: clr}));
  defs.append(m);
 });
 svg.append(defs);

 const tgtSet = new Set(imp.targetKeys || []);
 const revSrcSet = new Set(imp.edges.filter(ed => ed.direction === 'reverse').map(ed => ed.from));
 const revTgtSet = new Set(imp.edges.filter(ed => ed.direction === 'reverse').map(ed => ed.to));
 const targetDepth = new Map();
 for (const ed of imp.edges) {
  const d = ed.depth || 0;
  const prev = targetDepth.get(ed.to);
  if (prev === undefined || d < prev) targetDepth.set(ed.to, d);
 }
 const cellBoxes = new Map();
 for (const td of host.shell.querySelectorAll('.a-cell[data-key]')) {
  const k = td.dataset.key;
  if (srcSet.has(k) || revSrcSet.has(k)) {
   td.classList.add('is-impulse-src');
   if (revSrcSet.has(k)) td.classList.add('is-impulse-reverse');
  }
  if (shouldAnimate && (tgtSet.has(k) || revTgtSet.has(k))) {
   const delayMs = Math.min(330, (targetDepth.get(k) || 0) * 110);
   td.style.setProperty('--impulse-delay', `${delayMs}ms`);
   td.classList.add('is-impulse-hit');
   if (revTgtSet.has(k)) td.classList.add('is-impulse-reverse');
  }
  if (imp.edges.some(ed => ed.from === k || ed.to === k)) {
   const r = td.getBoundingClientRect();
   const left = r.left - tableRect.left;
   const top = r.top - tableRect.top;
   cellBoxes.set(k, {
    left,
    top,
    right: left + r.width,
    bottom: top + r.height,
    cx: left + r.width / 2,
    cy: top + r.height / 2
   });
  }
 }

 const routed = computeRoutedArrowPaths(imp.edges, cellBoxes, {
  colHdrH,
  rowHdrW,
  width: w,
  height: h
 });
 for (const {edge, p1, d: dStr} of routed) {
  const isReverse = edge.direction === 'reverse';
  const colorIdx = isReverse ? (edge.depth || 0) % REVERSE_COLORS.length : (edge.depth || 0) % IMPULSE_COLORS.length;
  const stroke = isReverse ? REVERSE_COLORS[colorIdx] : IMPULSE_COLORS[colorIdx];
  const markerId = isReverse ? `aimp-rev-${colorIdx}` : `aimp-${colorIdx}`;
  const delayMs = Math.min(330, (edge.depth || 0) * 110);

  svg.append(
   mkSvg('circle', {
    cx: p1.x.toFixed(1),
    cy: p1.y.toFixed(1),
    r: '3.5',
    fill: stroke
   })
  );
  svg.append(
   mkSvg('path', {
    class: isReverse ? 'a-impulse-track is-reverse' : 'a-impulse-track',
    d: dStr,
    stroke,
    'marker-end': `url(#${markerId})`
   })
  );
  if (shouldAnimate) {
   svg.append(
    mkSvg('path', {
     class: isReverse ? 'a-impulse-beam is-reverse' : 'a-impulse-beam',
     pathLength: '100',
     d: dStr,
     stroke,
     style: `animation-delay:${delayMs}ms`
    })
   );
  }
 }
}
