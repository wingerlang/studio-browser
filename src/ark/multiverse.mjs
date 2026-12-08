// Inline Multiversum (100k | 160k): parser, parallell Värld A / Värld B-utvärdering,
// exakt diffKeys-beräkning, skuggserier för diagram och 1-klicksfällning till vald värld.
// Ren ESM utan DOM- eller cirkulära beroenden.

import {evaluateWorkbook} from './formulaEval.mjs';
import {parseMultiverseSpec, parseNumericInput} from './formulaFormat.mjs';
import {parseCellKey} from './formulaRanges.mjs';
import {formatCompactProbNumber} from './probSpec.mjs';

export {parseMultiverseSpec};

const safeStr = v => (v === null || v === undefined ? '' : String(v));

function escSvg(s) {
 return String(s ?? '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');
}

function fmtCompactDelta(delta, unit = 'number') {
 if (typeof delta !== 'number' || !Number.isFinite(delta) || Math.abs(delta) <= 1e-9) return '';
 const sign = delta > 0 ? '+' : '−';
 return `${sign}${formatCompactProbNumber(Math.abs(delta), unit === 'currency' || unit === 'percent' ? unit : 'number')}`;
}

/**
 * Hittar alla icke-redigerade multiversum-celler (`A | B`) i arbetsboken.
 * @param {Record<string, any>} doc
 */
export function findMultiverseInputs(doc) {
 const sheets = doc?.sheets || {};
 const sheetOrder = Array.isArray(doc?.sheetOrder) && doc.sheetOrder.length ? doc.sheetOrder.filter(id => sheets[id]) : Object.keys(sheets);
 /** @type {Array<{ sheetId: string, key: string, fullId: string, spec: import('../types/ark.d.mts').MultiverseSpec }>} */
 const out = [];
 for (const sid of sheetOrder) {
  const sheet = sheets[sid];
  if (!sheet?.cells) continue;
  for (const [rawKey, cell] of Object.entries(sheet.cells)) {
   if (!cell || cell.redacted || cell.invisible || cell.raw === undefined || cell.raw === null) continue;
   const spec = parseMultiverseSpec(cell.raw);
   if (!spec) continue;
   const key = parseCellKey(rawKey)?.key || rawKey.toUpperCase();
   out.push({sheetId: sid, key, fullId: `${sid}!${key}`, spec});
  }
 }
 return out;
}

/**
 * Utvärderar Värld A och Värld B via befintlig formelmotor och beräknar exakt `diffKeys`
 * så enbart celler vars faktiska värde ändras markeras för dubbellager.
 * @param {Record<string, any>} doc
 * @param {Record<string, any>} [opts]
 */
export function evaluateMultiverseWorkbook(doc, opts = {}) {
 const inputs = findMultiverseInputs(doc);
 /** @type {Record<string, Set<string>>} */
 const diffKeysBySheet = {};
 /** @type {Record<string, Record<string, any>>} */
 const bySheet = {};
 /** @type {Map<string, any>} */
 const byFullId = new Map();

 if (!inputs.length) {
  return {hasMultiverse: false, inputs: [], diffKeysBySheet, bySheet, byFullId, worldA: null, worldB: null};
 }

 const inputByFullId = new Map(inputs.map(i => [i.fullId, i.spec]));
 const worldA = evaluateWorkbook(doc, {...opts, multiverseBranch: 'a'});
 const worldB = evaluateWorkbook(doc, {...opts, multiverseBranch: 'b'});

 const sheets = doc?.sheets || {};
 const sheetOrder = Array.isArray(doc?.sheetOrder) && doc.sheetOrder.length ? doc.sheetOrder.filter(id => sheets[id]) : Object.keys(sheets);

 for (const sid of sheetOrder) {
  const rawCells = sheets[sid]?.cells || {};
  const aCells = worldA.sheets?.[sid]?.cells || {};
  const bCells = worldB.sheets?.[sid]?.cells || {};
  const allKeys = new Set([...Object.keys(aCells), ...Object.keys(bCells)]);
  const diffSet = new Set();
  /** @type {Record<string, any>} */
  const sheetEntries = {};

  for (const key of allKeys) {
   if (rawCells[key]?.redacted || rawCells[key]?.invisible) continue;
   const recA = aCells[key] || {value: '', display: '', numeric: null};
   const recB = bCells[key] || {value: '', display: '', numeric: null};
   const numA = typeof recA.numeric === 'number' && Number.isFinite(recA.numeric) ? recA.numeric : null;
   const numB = typeof recB.numeric === 'number' && Number.isFinite(recB.numeric) ? recB.numeric : null;
   let delta = null;
   let pct = null;
   let direction = null;
   let diverges = false;
   if (numA !== null && numB !== null) {
    delta = numB - numA;
    diverges = Math.abs(delta) > 1e-9;
    if (diverges) {
     pct = Math.abs(numA) > 1e-9 ? (delta / Math.abs(numA)) * 100 : null;
     direction = delta > 0 ? 'up' : 'down';
    }
   } else {
    diverges = safeStr(recA.value) !== safeStr(recB.value) || safeStr(recA.display) !== safeStr(recB.display);
   }
   if (!diverges) continue;

   const fullId = `${sid}!${key}`;
   const inputSpec = inputByFullId.get(fullId) || null;
   const colType = sheets[sid]?.columns?.[String(parseCellKey(key)?.col)]?.type || 'number';
   const unit = inputSpec?.unit || (colType === 'currency' ? 'currency' : colType === 'percent' ? 'percent' : 'number');
   const deltaDisplay = delta !== null ? fmtCompactDelta(delta, unit) : '≠';
   const entry = {
    sheetId: sid,
    key,
    fullId,
    isInput: Boolean(inputSpec),
    spec: inputSpec,
    diverges: true,
    a: {
     value: recA.value ?? '',
     display: safeStr(recA.display || recA.value),
     numeric: numA
    },
    b: {
     value: recB.value ?? '',
     display: safeStr(recB.display || recB.value),
     numeric: numB,
     delta,
     pct,
     direction,
     deltaDisplay
    }
   };
   diffSet.add(key);
   sheetEntries[key] = entry;
   byFullId.set(fullId, entry);
  }

  diffKeysBySheet[sid] = diffSet;
  bySheet[sid] = sheetEntries;
 }

 return {
  hasMultiverse: true,
  inputs,
  diffKeysBySheet,
  bySheet,
  byFullId,
  worldA,
  worldB
 };
}

/**
 * 1-klicksfällning av en multiversum-cell (eller hela bladets `*`) till vald värld (`'a'` eller `'b'`).
 * @param {Record<string, any>} doc
 * @param {string | null} sheetId
 * @param {string | null} key
 * @param {'a' | 'b'} [branch]
 * @param {{ id?: string, name?: string } | null} [actor]
 */
export function collapseMultiverseToWorld(doc, sheetId, key, branch = 'a', actor = null) {
 const sid = sheetId || doc?.activeSheetId;
 const sheet = doc?.sheets?.[sid];
 if (!sheet) return {ok: false, doc, error: 'Kalkylbladet finns inte.', collapsedKeys: []};
 const world = branch === 'b' ? 'b' : 'a';
 const targetAll = !key || key === '*';
 const canon = targetAll ? null : parseCellKey(key)?.key || safeStr(key).toUpperCase();
 const targetKeys = targetAll ? Object.keys(sheet.cells || {}) : canon ? [canon] : [];

 const changes = [];
 for (const k of targetKeys) {
  const cell = sheet.cells?.[k];
  if (!cell || cell.redacted || cell.invisible) continue;
  const spec = parseMultiverseSpec(cell.raw);
  if (!spec) continue;
  const picked = world === 'b' ? spec.b : spec.a;
  const chosenRaw =
   picked.numeric !== null && !parseNumericInput(picked.raw) ? (spec.unit === 'currency' ? `${picked.numeric} kr` : String(picked.numeric)) : picked.raw;
  changes.push({key: k, raw: chosenRaw, prevRaw: cell.raw});
 }
 if (!changes.length) {
  return {ok: false, doc, error: 'Ingen multiversum-cell att fälla ihop.', collapsedKeys: []};
 }

 const nextDoc = structuredClone(doc);
 const nextSheet = nextDoc.sheets[sid];
 for (const ch of changes) {
  const prev = nextSheet.cells[ch.key] || {};
  const nextCell = {...prev, raw: ch.raw};
  delete nextCell.multiverse;
  if (actor?.name) nextCell.updatedBy = safeStr(actor.name);
  if (actor?.id) nextCell.updatedById = safeStr(actor.id);
  nextSheet.cells[ch.key] = nextCell;
 }

 const op =
  changes.length === 1
   ? {type: 'cell:set', sheetId: sid, key: changes[0].key, raw: changes[0].raw}
   : {type: 'cell:batch', sheetId: sid, changes: changes.map(({key: k, raw}) => ({key: k, raw}))};

 return {
  ok: true,
  doc: nextDoc,
  op,
  branch: world,
  raw: changes.length === 1 ? changes[0].raw : null,
  collapsedKeys: changes.map(c => c.key)
 };
}

/**
 * Bygger skuggserier (Värld B) ovanpå ett extraherat diagram-dataset för berörda celler.
 * @param {Record<string, any>} doc
 * @param {string} sheetId
 * @param {Record<string, any>} dataset
 * @param {ReturnType<typeof evaluateMultiverseWorkbook> | null} [mvEval]
 */
export function applyMultiverseToChartDataset(doc, sheetId, dataset, mvEval = null) {
 if (!doc || !sheetId || !dataset || dataset.isEmpty || !Array.isArray(dataset.series)) return dataset;
 const mv = mvEval || evaluateMultiverseWorkbook(doc);
 if (!mv.hasMultiverse) return dataset;
 const diffKeys = mv.diffKeysBySheet?.[sheetId];
 if (!diffKeys || diffKeys.size === 0) return dataset;

 const sheetMap = mv.bySheet?.[sheetId] || {};
 const shadowSeries = [];
 for (const s of dataset.series) {
  const keys = Array.isArray(s.cellKeys) ? s.cellKeys : [];
  if (!keys.some(k => diffKeys.has(k))) continue;
  const shadowVals = keys.map((k, idx) => {
   const entry = sheetMap[k];
   return entry && typeof entry.b?.numeric === 'number' && Number.isFinite(entry.b.numeric) ? entry.b.numeric : (s.values[idx] ?? 0);
  });
  shadowSeries.push({
   name: `${s.name} (Värld B)`,
   color: s.color,
   isShadow: true,
   values: shadowVals,
   cellKeys: keys
  });
 }
 if (!shadowSeries.length) return dataset;

 const allVals = [...dataset.series.flatMap(s => s.values), ...shadowSeries.flatMap(s => s.values)];
 dataset.shadowSeries = shadowSeries;
 dataset.hasMultiverseShadow = true;
 dataset.min = allVals.length ? Math.min(0, ...allVals) : dataset.min;
 dataset.max = allVals.length ? Math.max(0, ...allVals) : dataset.max;
 return dataset;
}

/**
 * Renderar streckade/translucent Värld B-skuggserier för SVG-diagram i `ark/charts.mjs`.
 * @param {Record<string, any>} dataset
 * @param {Record<string, any>} ctx
 * @returns {string}
 */
export function renderChartShadowSvg(dataset, ctx) {
 const shadows = Array.isArray(dataset?.shadowSeries) ? dataset.shadowSeries : [];
 if (!shadows.length) return '';
 const {type, labels, padL, padT, plotW, plotH, zeroY, yFor, stepX, count, span, barH, rowStep} = ctx;
 const parts = [];

 if (type === 'hbar') {
  const s0 = shadows[0];
  labels.forEach((lbl, i) => {
   const val = s0.values[i] || 0;
   const y = padT + i * rowStep + (rowStep - barH) / 2;
   const w = Math.max(2, (Math.max(0, val) / span) * plotW);
   parts.push(
    `<rect class="a-chart-shadow" x="${padL}" y="${(y + 1).toFixed(1)}" width="${w.toFixed(1)}" height="${Math.max(3, barH - 2).toFixed(1)}" rx="2" fill="none" stroke="${s0.color}" stroke-width="1.5" stroke-dasharray="4 2" opacity="0.72"><title>${escSvg(lbl)} · ${escSvg(s0.name)}: ${escSvg(String(val))}</title></rect>`
   );
  });
  return parts.join('');
 }

 if (type === 'bar') {
  const baseCount = Math.max(1, dataset.series?.length || 1);
  const groupW = Math.max(10, stepX * 0.72);
  const bw = Math.max(4, groupW / baseCount - 2);
  shadows.forEach((s, si) => {
   labels.forEach((lbl, li) => {
    const val = s.values[li] || 0;
    const x = padL + li * stepX + (stepX - groupW) / 2 + si * (bw + 2) + 2;
    const vy = yFor(val);
    const topY = Math.min(vy, zeroY);
    const h = Math.max(2, Math.abs(vy - zeroY));
    parts.push(
     `<rect class="a-chart-shadow" x="${x.toFixed(1)}" y="${topY.toFixed(1)}" width="${Math.max(3, bw - 2).toFixed(1)}" height="${h.toFixed(1)}" rx="2" fill="${s.color}" fill-opacity="0.18" stroke="${s.color}" stroke-width="1.4" stroke-dasharray="4 2"><title>${escSvg(lbl)} · ${escSvg(s.name)}: ${escSvg(String(val))}</title></rect>`
    );
   });
  });
  return parts.join('');
 }

 // line & area
 shadows.forEach(s => {
  const pts = labels.map((lbl, li) => {
   const x = count === 1 ? padL + plotW / 2 : padL + (li / (count - 1)) * plotW;
   const y = yFor(s.values[li] || 0);
   return {x, y, val: s.values[li] || 0, lbl};
  });
  if (pts.length >= 2) {
   const polyPts = pts.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
   parts.push(
    `<polyline class="a-chart-shadow" fill="none" stroke="${s.color}" stroke-width="2" stroke-dasharray="5 4" stroke-linecap="round" opacity="0.72" points="${polyPts}"/>`
   );
  }
  pts.forEach(p => {
   parts.push(
    `<circle class="a-chart-shadow" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="3.2" fill="var(--panel, #0f172a)" stroke="${s.color}" stroke-width="1.6"><title>${escSvg(p.lbl)} · ${escSvg(s.name)}: ${escSvg(String(p.val))}</title></circle>`
   );
  });
 });
 return parts.join('');
}
