// Ark Scenario-snapshots (Bas / Optimistisk / Kris), live Δ-diff mot bas-scenariot,
// inbäddningsbara kalkylverktyg (sliders/toggles/scenarieväxlare/KPI) och strikt org/gäst-projektion.
// Ren ESM utan Node-beroenden så både server och webbläsare kan importera samma regler.

import {anonymizeWorkbookInMemory} from './anonymize.mjs';
import {cellKey, evaluateWorkbook, parseRangeRef} from './formula.mjs';

export const ARK_WIDGET_KINDS = ['slider', 'toggle', 'select', 'scenario-switch', 'kpi'];
export const ARK_VISIBILITIES = ['org', 'public-approved'];

export function isGuestArkActor(actor) {
 if (!actor) return true;
 if (actor.role === 'guest' || actor.isGuest === true) return true;
 if (actor.via === 'name') return true;
 return String(actor.id || '').startsWith('g:');
}

export function formatDeltaNumber(val, maxDecimals = 1) {
 if (!Number.isFinite(val)) return '';
 return new Intl.NumberFormat('sv-SE', {maximumFractionDigits: maxDecimals})
  .format(val)
  .replace(/\u00a0/g, ' ')
  .replace(/\u2212/g, '-');
}

export function formatDiffBadge(entry) {
 if (!entry) return '';
 if (typeof entry.delta === 'number' && Number.isFinite(entry.delta)) {
  const sign = entry.delta > 0 ? '+' : '−';
  const absStr = formatDeltaNumber(Math.abs(entry.delta), 1);
  if (typeof entry.pct === 'number' && Number.isFinite(entry.pct) && Math.abs(entry.pct) >= 0.05) {
   return `${sign}${absStr} (${sign}${formatDeltaNumber(Math.abs(entry.pct), 1)}%)`;
  }
  return `${sign}${absStr}`;
 }
 return 'ändrad';
}

/** Tar en ögonblicksbild av alla indatavärden (icke-formler) per blad i arbetsboken. */
export function snapshotArkInputs(doc, {sheetId = null, keys = null} = {}) {
 const out = {};
 const keySet = Array.isArray(keys) && keys.length ? new Set(keys.map(k => String(k).toUpperCase())) : null;
 const sids = sheetId ? [sheetId] : doc?.sheetOrder || Object.keys(doc?.sheets || {});
 for (const sid of sids) {
  const sheet = doc?.sheets?.[sid];
  if (!sheet) continue;
  const vals = {};
  for (const [k, cell] of Object.entries(sheet.cells || {})) {
   if (keySet && !keySet.has(k)) continue;
   const raw = String(cell?.raw ?? '');
   if (!raw) continue;
   if (!keySet && raw.startsWith('=')) continue;
   vals[k] = raw;
  }
  if (Object.keys(vals).length) out[sid] = vals;
 }
 return out;
}

/** Lägger ett scenarios sparade indatavärden ovanpå arbetsboken utan att röra formler. */
export function overlayScenarioOnDoc(doc, scenario) {
 if (!doc?.sheets || !scenario?.sheetValues) return doc;
 const sheets = {...doc.sheets};
 for (const [sid, vals] of Object.entries(scenario.sheetValues || {})) {
  const sh = sheets[sid];
  if (!sh || !vals || typeof vals !== 'object') continue;
  const nextCells = {...(sh.cells || {})};
  for (const [k, rawVal] of Object.entries(vals)) {
   const prev = nextCells[k];
   const prevRaw = String(prev?.raw ?? '');
   const nextRaw = String(rawVal ?? '');
   if (prevRaw.startsWith('=') && !nextRaw.startsWith('=')) continue;
   nextCells[k] = prev ? {...prev, raw: nextRaw} : {raw: nextRaw};
  }
  sheets[sid] = {...sh, cells: nextCells};
 }
 return {...doc, sheets};
}

function findBaseScenario(doc, baseScenarioId = null) {
 const scenarios = doc?.scenarios || {};
 if (baseScenarioId && scenarios[baseScenarioId]) return scenarios[baseScenarioId];
 if (doc?.baseScenarioId && scenarios[doc.baseScenarioId]) return scenarios[doc.baseScenarioId];
 return (
  Object.values(scenarios).find(
   s =>
    String(s?.name || '')
     .trim()
     .toLowerCase() === 'bas'
  ) || null
 );
}

/**
 * Beräknar live cell-för-cell Δ-diff mellan aktivt tillstånd (eller targetDoc) och bas-scenariot.
 */
export function computeScenarioDiff(doc, {baseScenarioId = null, targetDoc = null, evalOpts = {}} = {}) {
 if (!doc?.sheets) {
  return {
   hasBase: false,
   baseId: null,
   baseName: '',
   activeId: null,
   activeName: '',
   bySheet: {},
   cells: {},
   summary: {changedCount: 0, upCount: 0, downCount: 0}
  };
 }
 const baseSc = findBaseScenario(doc, baseScenarioId);
 if (!baseSc) {
  return {
   hasBase: false,
   baseId: null,
   baseName: '',
   activeId: doc.activeScenarioId || null,
   activeName: '',
   bySheet: {},
   cells: {},
   summary: {changedCount: 0, upCount: 0, downCount: 0}
  };
 }

 const activeDoc = targetDoc || doc;
 const baseDoc = overlayScenarioOnDoc(doc, baseSc);
 const baseWb = evaluateWorkbook(baseDoc, evalOpts);
 const activeWb = evaluateWorkbook(activeDoc, evalOpts);

 const bySheet = {};
 const cells = {};
 let changedCount = 0;
 let upCount = 0;
 let downCount = 0;

 for (const sid of activeDoc.sheetOrder || Object.keys(activeDoc.sheets || {})) {
  const bCells = baseWb.sheets?.[sid]?.cells || {};
  const aCells = activeWb.sheets?.[sid]?.cells || {};
  const allKeys = new Set([...Object.keys(bCells), ...Object.keys(aCells)]);
  const shDiff = {};

  for (const k of allKeys) {
   const b = bCells[k] || {value: '', display: '', numeric: null};
   const a = aCells[k] || {value: '', display: '', numeric: null};
   if (typeof b.numeric === 'number' && typeof a.numeric === 'number') {
    const delta = a.numeric - b.numeric;
    if (Math.abs(delta) <= 1e-9) continue;
    const pct = Math.abs(b.numeric) > 1e-9 ? (delta / Math.abs(b.numeric)) * 100 : null;
    const direction = delta > 0 ? 'up' : 'down';
    const entry = {
     sheetId: sid,
     key: k,
     baseValue: b.numeric,
     activeValue: a.numeric,
     baseDisplay: b.display,
     activeDisplay: a.display,
     delta,
     pct,
     direction
    };
    shDiff[k] = entry;
    cells[`${sid}!${k}`] = entry;
    changedCount += 1;
    if (direction === 'up') upCount += 1;
    else downCount += 1;
   } else if (String(a.display ?? '') !== String(b.display ?? '')) {
    const entry = {
     sheetId: sid,
     key: k,
     baseValue: b.value,
     activeValue: a.value,
     baseDisplay: b.display,
     activeDisplay: a.display,
     delta: null,
     pct: null,
     direction: 'changed'
    };
    shDiff[k] = entry;
    cells[`${sid}!${k}`] = entry;
    changedCount += 1;
   }
  }
  if (Object.keys(shDiff).length) bySheet[sid] = shDiff;
 }

 const activeSc = activeDoc.activeScenarioId ? doc.scenarios?.[activeDoc.activeScenarioId] : null;
 return {
  hasBase: true,
  baseId: baseSc.id,
  baseName: baseSc.name || 'Bas',
  activeId: activeDoc.activeScenarioId || null,
  activeName: activeSc?.name || '',
  bySheet,
  cells,
  summary: {changedCount, upCount, downCount}
 };
}

/**
 * Strikt säkerhetsprojektion för Ark-dokument:
 * anonyma QR-gäster ser ENDAST `public-approved` scenarier/widgets/intervall
 * och ALDRIG råa interna indata-antaganden (`sheetValues`) eller dolda formler.
 */
export function projectArkState(doc, actor = null, options = {}) {
 if (!doc || typeof doc !== 'object') return doc;
 const demoOn = options?.demoAnonymize === false ? false : Boolean(options?.demoAnonymize || doc?.anonymizePolicy?.liveDemo);
 if (actor && !isGuestArkActor(actor)) {
  return demoOn ? anonymizeWorkbookInMemory(doc, {seed: options?.demoSeed || `demo_live_${doc.id || 'ark'}`}) : doc;
 }

 const scenarios = doc.scenarios || {};
 const widgets = doc.widgets || {};
 const hasScenarioModel = Object.keys(scenarios).length > 0 || Object.keys(widgets).length > 0;

 const publicScenarios = {};
 for (const [id, sc] of Object.entries(scenarios)) {
  if (!sc || sc.visibility !== 'public-approved') continue;
  publicScenarios[id] = {
   id: sc.id,
   name: sc.name,
   description: sc.description || '',
   visibility: 'public-approved',
   createdAt: sc.createdAt,
   updatedAt: sc.updatedAt
   // OBS: strippar alltid sheetValues så antaganden inte läcker
  };
 }

 const publicWidgets = {};
 const allowedBySheet = new Map();
 const allowKey = (sid, k) => {
  if (!sid || !k) return;
  if (!allowedBySheet.has(sid)) allowedBySheet.set(sid, new Set());
  allowedBySheet.get(sid).add(k);
 };

 for (const [id, w] of Object.entries(widgets)) {
  if (!w || w.visibility !== 'public-approved') continue;
  publicWidgets[id] = {...w};
  if (w.cellKey) allowKey(w.sheetId || doc.activeSheetId, w.cellKey);
 }

 const evalWb = hasScenarioModel ? evaluateWorkbook(doc) : null;
 const projectedSheets = {};

 for (const [sid, sh] of Object.entries(doc.sheets || {})) {
  if (!sh) continue;
  const pubRanges = {};
  for (const [rid, nr] of Object.entries(sh.namedRanges || {})) {
   if (!nr || nr.visibility !== 'public-approved') continue;
   pubRanges[rid] = {...nr};
   if (hasScenarioModel) {
    const parsed = parseRangeRef(nr.range || nr.ref || '', sh.name);
    if (parsed) {
     for (let r = parsed.start.row; r <= parsed.end.row; r++) {
      for (let c = parsed.start.col; c <= parsed.end.col; c++) {
       allowKey(sid, cellKey(c, r));
      }
     }
    }
   }
  }

  if (!hasScenarioModel) {
   const nextSheet = {...sh, namedRanges: pubRanges};
   delete nextSheet.cellHistory;
   projectedSheets[sid] = nextSheet;
   continue;
  }

  const allowedKeys = allowedBySheet.get(sid) || new Set();
  const evalCells = evalWb?.sheets?.[sid]?.cells || {};
  const nextCells = {};
  for (const [k, cell] of Object.entries(sh.cells || {})) {
   if (!cell?.kpi && !allowedKeys.has(k)) continue;
   const ev = evalCells[k];
   const rawStr = String(cell.raw ?? '');
   nextCells[k] = {
    ...cell,
    raw: rawStr.startsWith('=') ? String(ev?.display ?? ev?.value ?? '') : rawStr
   };
  }
  const nextSheet = {
   ...sh,
   cells: nextCells,
   namedRanges: pubRanges
  };
  if (sh.cellMeta && typeof sh.cellMeta === 'object') {
   const nextCellMeta = {};
   for (const [k, meta] of Object.entries(sh.cellMeta)) {
    if (k in nextCells) nextCellMeta[k] = meta;
   }
   nextSheet.cellMeta = nextCellMeta;
  }
  delete nextSheet.rowMeta;
  delete nextSheet.cellHistory;
  projectedSheets[sid] = nextSheet;
 }

 const activeVis = doc.activeScenarioId && publicScenarios[doc.activeScenarioId] ? doc.activeScenarioId : null;
 const baseVis = doc.baseScenarioId && publicScenarios[doc.baseScenarioId] ? doc.baseScenarioId : null;

 const projected = {
  ...doc,
  sheets: projectedSheets,
  scenarios: publicScenarios,
  widgets: publicWidgets,
  activeScenarioId: activeVis,
  baseScenarioId: baseVis
 };
 delete projected.editLog;
 delete projected.proposals;
 if (hasScenarioModel) delete projected.ruleTemplates;
 return demoOn ? anonymizeWorkbookInMemory(projected, {seed: options?.demoSeed || `demo_live_${doc.id || 'ark'}`}) : projected;
}

/**
 * Returnerar beräknad widget-, scenario- & Δ-diff-vy anpassad efter användarens behörighet.
 */
export function evaluateArkWidgetsPayload(doc, {actor = null, demoAnonymize = false, demoSeed = null} = {}) {
 if (!doc || typeof doc !== 'object') {
  return {
   id: '',
   title: '',
   activeScenarioId: null,
   baseScenarioId: null,
   scenarios: [],
   widgets: [],
   diffSummary: {changedCount: 0, upCount: 0, downCount: 0},
   blocked: false
  };
 }
 const effectiveDemo = demoAnonymize === false ? false : Boolean(demoAnonymize || doc?.anonymizePolicy?.liveDemo);
 const effectiveDoc = effectiveDemo ? anonymizeWorkbookInMemory(doc, {seed: demoSeed || `demo_live_${doc.id || 'ark'}`}) : doc;
 const guest = isGuestArkActor(actor);
 const wb = evaluateWorkbook(effectiveDoc);
 const diff = computeScenarioDiff(effectiveDoc);

 const scenarios = Object.values(effectiveDoc.scenarios || {})
  .filter(sc => !guest || sc.visibility === 'public-approved')
  .map(sc => ({
   id: sc.id,
   name: sc.name,
   description: sc.description || '',
   visibility: sc.visibility || 'org',
   isBase: sc.id === (diff.baseId || effectiveDoc.baseScenarioId),
   isActive: sc.id === effectiveDoc.activeScenarioId
  }));

 const widgets = Object.values(effectiveDoc.widgets || {})
  .filter(w => !guest || w.visibility === 'public-approved')
  .sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0))
  .map(w => {
   const sid = w.sheetId || effectiveDoc.activeSheetId || effectiveDoc.sheetOrder?.[0];
   const k = String(w.cellKey || '').toUpperCase();
   const cell = effectiveDoc.sheets?.[sid]?.cells?.[k] || null;
   const ev = wb.sheets?.[sid]?.cells?.[k] || null;
   const cellDiff = k && sid ? diff.bySheet?.[sid]?.[k] || null : null;
   const rawStr = String(cell?.raw ?? '');
   return {
    ...w,
    sheetId: sid,
    cellKey: k,
    currentRaw: guest && rawStr.startsWith('=') ? String(ev?.display ?? '') : rawStr,
    currentValue: ev?.value ?? '',
    currentDisplay: ev?.display ?? rawStr,
    numeric: ev?.numeric ?? null,
    delta: cellDiff?.delta ?? null,
    pct: cellDiff?.pct ?? null,
    direction: cellDiff?.direction ?? null,
    diffBadge: cellDiff ? formatDiffBadge(cellDiff) : ''
   };
  });

 return {
  id: effectiveDoc.id || '',
  title: effectiveDoc.title || 'Concept | Ark',
  activeScenarioId:
   !guest || effectiveDoc.scenarios?.[effectiveDoc.activeScenarioId]?.visibility === 'public-approved' ? effectiveDoc.activeScenarioId || null : null,
  baseScenarioId: !guest || effectiveDoc.scenarios?.[diff.baseId]?.visibility === 'public-approved' ? diff.baseId || null : null,
  scenarios,
  widgets,
  diffSummary: diff.summary,
  ...(effectiveDoc.demoAnonymized ? {demoAnonymized: true} : {})
 };
}
