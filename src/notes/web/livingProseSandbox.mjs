// Ren sandlådemotor för Notes <-> Ark Levande prosa (utan DOM-beroenden, < 500 rader).
// Räknar om nedströmsceller, konsekvenstext och diagramdata utan att mutera källa-Arket
// samt bygger rena `proposal:create`-operationer.

import {computeProposalSemanticDiff} from '../../ark/assertions.mjs';
import {extractChartDataset} from '../../ark/charts.mjs';
import {cellKey, parseNumericInput, parseRangeRef} from '../../ark/formula.mjs';
import {applyArkOp} from '../../ark/model.mjs';
import {canAccessDocument} from '../../protocol/access.mjs';
import {evaluateGraphExpression, isGuestActor, parseGraphRefToken} from '../../protocol/graph.mjs';
import {deriveSliderBounds, parseLivingChartToken, parseLivingSliderToken} from '../../suite/conceptChipsTokens.mjs';

export {deriveSliderBounds, parseLivingChartToken, parseLivingSliderToken};

const safeStr = v => (v === null || v === undefined ? '' : String(v));

export function fmtLivingNumber(n, maxDecimals = 2) {
 if (typeof n !== 'number' || !Number.isFinite(n)) return '';
 return new Intl.NumberFormat('sv-SE', {maximumFractionDigits: maxDecimals}).format(n).replace(/\u00a0/g, ' ');
}

function normalizeDocsList(rawDocs = []) {
 const out = [];
 const seen = new Set();
 for (const item of Array.isArray(rawDocs) ? rawDocs : []) {
  if (!item || typeof item !== 'object') continue;
  const st = item.state || item.doc || item;
  const id = safeStr(item.id || item.roomId || st?.id).trim();
  if (!id || !st || typeof st !== 'object' || seen.has(id)) continue;
  seen.add(id);
  out.push({id, state: st, access: item.access ?? st.access ?? null});
 }
 return out;
}

function findArkRecord(parsed, docsList) {
 if (!parsed) return null;
 const idNeedle = safeStr(parsed.docId).trim();
 const nameNeedle = safeStr(parsed.docName).trim().toLowerCase();
 for (const rec of docsList) {
  const st = rec.state;
  if (!st?.sheets) continue;
  if (idNeedle && rec.id === idNeedle) return rec;
  if (nameNeedle && (safeStr(st.title).trim().toLowerCase() === nameNeedle || rec.id.toLowerCase() === nameNeedle)) {
   return rec;
  }
 }
 return null;
}

function checkArkTargetAccess(rec, namedRange, actor) {
 if (!actor) return true;
 if (rec.access) {
  const normAccess = rec.access.mode === 'public' && !rec.access.publicSession ? {...rec.access, legacy: true} : rec.access;
  if (!canAccessDocument(normAccess, {identity: actor, isAdminKey: Boolean(actor.isAdminKey)}).allowed) {
   return false;
  }
 }
 if (isGuestActor(actor)) {
  const mode = rec.access?.mode ?? (rec.access ? 'private' : 'public');
  if (mode !== 'public') return false;
  if (namedRange && namedRange.visibility !== 'public-approved') return false;
 }
 return true;
}

/**
 * Löser upp en Ark-referens (`Ark@Doc!B4`, `Ark@Doc@Range`, `[[ref:ark:...]]`, `ref:ark:...`)
 * mot tillgängliga dokument med behörighets- och redacted-kontroll (Zero-Leak).
 * @param {string} targetRaw
 * @param {Array<Record<string, unknown>>} rawDocs
 * @param {{ actor?: Record<string, unknown> | null }} [opts]
 */
export function resolveArkCellTarget(targetRaw, rawDocs = [], {actor = null} = {}) {
 const docsList = normalizeDocsList(rawDocs);
 const parsed = parseGraphRefToken(safeStr(targetRaw).trim());
 if (!parsed || (parsed.kind !== 'ark-cell' && parsed.kind !== 'ark-range')) {
  return {ok: false, blocked: false, error: '#REF!'};
 }
 const rec = findArkRecord(parsed, docsList);
 if (!rec) return {ok: false, blocked: false, error: '#REF!'};
 const doc = rec.state;
 let sid = doc.activeSheetId || doc.sheetOrder?.[0] || Object.keys(doc.sheets || {})[0];
 let rangeStr = '';
 let rangeObj = null;

 if (parsed.kind === 'ark-range') {
  for (const checkSid of doc.sheetOrder || Object.keys(doc.sheets || {})) {
   const sh = doc.sheets?.[checkSid];
   for (const nr of Object.values(sh?.namedRanges || {})) {
    const idOk = parsed.rangeId && nr.id === parsed.rangeId;
    const nameOk = parsed.rangeName && safeStr(nr.name).trim().toLowerCase() === parsed.rangeName.toLowerCase();
    if (idOk || nameOk) {
     sid = checkSid;
     rangeObj = nr;
     rangeStr = nr.range || nr.ref || '';
     break;
    }
   }
   if (rangeObj) break;
  }
  if (!rangeObj) return {ok: false, blocked: false, error: '#REF!'};
 } else {
  const addr = safeStr(parsed.addr);
  const bang = addr.indexOf('!');
  if (bang > 0) {
   const sNeedle = addr.slice(0, bang).trim().toLowerCase();
   const hitSid = Object.keys(doc.sheets || {}).find(k => k.toLowerCase() === sNeedle || safeStr(doc.sheets[k]?.name).trim().toLowerCase() === sNeedle);
   if (hitSid) sid = hitSid;
   rangeStr = addr.slice(bang + 1);
  } else {
   rangeStr = addr;
  }
 }

 if (!checkArkTargetAccess(rec, rangeObj, actor)) {
  return {ok: false, blocked: true, error: '#AUTH!'};
 }
 const sheet = doc.sheets?.[sid];
 const pr = parseRangeRef(rangeStr, sheet?.name);
 if (!sheet || !pr) return {ok: false, blocked: false, error: '#REF!'};

 for (let r = pr.start.row; r <= pr.end.row; r++) {
  for (let c = pr.start.col; c <= pr.end.col; c++) {
   const ck = cellKey(c, r);
   if (ck && sheet.cells?.[ck]?.redacted) {
    return {ok: false, blocked: true, error: '#AUTH!'};
   }
  }
 }

 const isSingle = pr.start.key === pr.end.key;
 const cell = isSingle ? sheet.cells?.[pr.start.key] || null : null;
 if (cell?.redacted) return {ok: false, blocked: true, error: '#AUTH!'};
 const baseRaw = safeStr(cell?.raw);
 const parsedNum = parseNumericInput(baseRaw);
 const baseValue = parsedNum ? parsedNum.numeric : Number.isFinite(Number(baseRaw)) && baseRaw !== '' ? Number(baseRaw) : 0;

 return {
  ok: true,
  blocked: false,
  docRec: rec,
  docId: rec.id,
  docTitle: safeStr(doc.title || rec.id),
  sheetId: sid,
  sheetName: safeStr(sheet.name || sid),
  cellKey: pr.start.key,
  isSingle,
  rangeStr: isSingle ? pr.start.key : `${pr.start.key}:${pr.end.key}`,
  rangeName: safeStr(rangeObj?.name || ''),
  isFormula: baseRaw.startsWith('='),
  baseRaw,
  baseValue
 };
}

/**
 * Skapar en isolerad sandlådesession för levande prosa i Notes.
 * Muterar aldrig käll-Arket — räknar om nedströmsceller, konsekvenstext och mini-diagram lokalt.
 */
export function createNotesSandboxSession({
 getSourceDocs = () => [],
 getConstants = () => [],
 getStreams = () => [],
 getEntraDoc = () => null,
 getActor = () => null,
 onChange = null,
 onSendProposal = null
} = {}) {
 /** @type {Map<string, { docId: string, docTitle: string, sheetId: string, cellKey: string, value: number, raw: string, baseRaw: string, baseValue: number, label: string }>} */
 const overrides = new Map();
 const sandboxDocCache = new Map();

 const rawDocs = () => normalizeDocsList(typeof getSourceDocs === 'function' ? getSourceDocs() : getSourceDocs);
 const actor = () => (typeof getActor === 'function' ? getActor() : getActor);

 function getSandboxedArkDoc(docId) {
  if (sandboxDocCache.has(docId)) return sandboxDocCache.get(docId);
  const rec = rawDocs().find(r => r.id === docId);
  if (!rec) return null;
  const docOverrides = [...overrides.values()].filter(ov => ov.docId === docId);
  if (!docOverrides.length) return rec.state;
  const clone = structuredClone(rec.state);
  for (const ov of docOverrides) {
   const sh = clone.sheets?.[ov.sheetId];
   if (!sh) continue;
   sh.cells = sh.cells || {};
   const prev = sh.cells[ov.cellKey] || {};
   sh.cells[ov.cellKey] = {...prev, raw: ov.raw};
  }
  sandboxDocCache.set(docId, clone);
  return clone;
 }

 function getSandboxedDocsList() {
  return rawDocs().map(rec => {
   if (!rec.state?.sheets) return rec;
   const sb = getSandboxedArkDoc(rec.id);
   return sb && sb !== rec.state ? {...rec, state: sb} : rec;
  });
 }

 function setValue(targetOrToken, nextValue) {
  const slider = parseLivingSliderToken(targetOrToken);
  const targetRef = slider
   ? slider.target
   : safeStr(targetOrToken)
      .replace(/^\{\{|\}\}$/g, '')
      .trim();
  const info = resolveArkCellTarget(targetRef, rawDocs(), {actor: actor()});
  if (!info.ok) return {ok: false, blocked: info.blocked, error: info.error};
  if (!info.isSingle || info.isFormula) return {ok: false, blocked: false, error: '#VALUE!'};
  const num = Number(nextValue);
  if (!Number.isFinite(num)) return {ok: false, blocked: false, error: '#VALUE!'};
  const key = `${info.docId}!${info.sheetId}!${info.cellKey}`;
  overrides.set(key, {
   docId: info.docId,
   docTitle: info.docTitle,
   sheetId: info.sheetId,
   cellKey: info.cellKey,
   value: num,
   raw: String(num),
   baseRaw: info.baseRaw,
   baseValue: info.baseValue,
   label: slider?.label || info.rangeName || `${info.sheetName}!${info.cellKey}`
  });
  sandboxDocCache.clear();
  onChange?.(getSnapshot());
  return {ok: true, docId: info.docId, sheetId: info.sheetId, cellKey: info.cellKey, value: num, baseValue: info.baseValue};
 }

 function reset() {
  if (!overrides.size) return false;
  overrides.clear();
  sandboxDocCache.clear();
  onChange?.(getSnapshot());
  return true;
 }

 function resolveToken(rawToken) {
  const raw = safeStr(rawToken).trim();
  const curActor = actor();
  const docs = getSandboxedDocsList();

  const slider = parseLivingSliderToken(raw);
  if (slider) {
   const info = resolveArkCellTarget(slider.target, docs, {actor: curActor});
   if (!info.ok) {
    return {
     kind: 'slider',
     ok: false,
     blocked: info.blocked,
     value: 0,
     display: info.blocked ? '🔒 Intern data' : info.error,
     min: slider.min ?? 0,
     max: slider.max ?? 100,
     step: slider.step ?? 1,
     dirty: false
    };
   }
   const ov = overrides.get(`${info.docId}!${info.sheetId}!${info.cellKey}`);
   const val = ov ? ov.value : info.baseValue;
   const baseForBounds = ov ? ov.baseValue : info.baseValue;
   const bounds = deriveSliderBounds(baseForBounds, slider);
   const unitSuffix = slider.unit ? ` ${slider.unit}` : '';
   return {
    kind: 'slider',
    ok: true,
    blocked: false,
    docId: info.docId,
    sheetId: info.sheetId,
    cellKey: info.cellKey,
    target: slider.target,
    value: val,
    baseValue: baseForBounds,
    dirty: Boolean(ov && Math.abs(ov.value - ov.baseValue) > 1e-9),
    min: bounds.min,
    max: bounds.max,
    step: bounds.step,
    unit: slider.unit,
    label: slider.label || info.rangeName || `${info.docTitle}!${info.cellKey}`,
    display: `${fmtLivingNumber(val)}${unitSuffix}`
   };
  }

  const chart = parseLivingChartToken(raw);
  if (chart) {
   const info = resolveArkCellTarget(chart.target, docs, {actor: curActor});
   if (!info.ok) {
    return {
     kind: 'chart',
     ok: false,
     blocked: info.blocked,
     chartType: chart.chartType,
     title: chart.title || chart.target,
     dataset: {labels: [], series: [], min: 0, max: 0, sumFirst: 0, isEmpty: true},
     display: info.blocked ? '🔒 Intern data' : info.error
    };
   }
   const sbDoc = getSandboxedArkDoc(info.docId);
   const dataset = extractChartDataset(sbDoc, info.sheetId, {range: info.rangeStr, excludeTotals: true});
   return {
    kind: 'chart',
    ok: true,
    blocked: false,
    docId: info.docId,
    sheetId: info.sheetId,
    range: info.rangeStr,
    chartType: chart.chartType,
    title: chart.title || info.rangeName || `${info.docTitle} (${info.rangeStr})`,
    dataset,
    display: chart.title || info.rangeName || `${info.docTitle} (${info.rangeStr})`
   };
  }

  const inner = raw.startsWith('{{') && raw.endsWith('}}') ? raw.slice(2, -2).trim() : raw;
  const res = evaluateGraphExpression(inner, {
   docsList: docs,
   constants: typeof getConstants === 'function' ? getConstants() : [],
   streams: typeof getStreams === 'function' ? getStreams() : [],
   entraDoc: typeof getEntraDoc === 'function' ? getEntraDoc() : null,
   actor: curActor
  });
  if (!res.matched) return null;
  const isArkRef = raw.startsWith('[[ref:ark:') || /^Ark@/i.test(inner);
  const numVal = typeof res.value === 'number' && Number.isFinite(res.value) ? res.value : null;
  let dirty = false;
  if (isArkRef) {
   const info = resolveArkCellTarget(raw.startsWith('[[') ? raw : inner, docs, {actor: curActor});
   if (info.ok && info.isSingle) dirty = overrides.has(`${info.docId}!${info.sheetId}!${info.cellKey}`);
  }
  return {
   kind: 'data',
   ok: res.ok,
   blocked: Boolean(res.blocked),
   value: res.value,
   display: numVal !== null ? fmtLivingNumber(numVal) : safeStr(res.display),
   dirty,
   isArkNumeric: Boolean(isArkRef && numVal !== null && res.ok)
  };
 }

 function buildProposals({title = '', author = null} = {}) {
  const byDoc = new Map();
  for (const ov of overrides.values()) {
   if (!byDoc.has(ov.docId)) byDoc.set(ov.docId, []);
   byDoc.get(ov.docId).push(ov);
  }
  const origDocs = rawDocs();
  const out = [];
  for (const [docId, docOvs] of byDoc.entries()) {
   const rec = origDocs.find(r => r.id === docId);
   if (!rec?.state) continue;
   const bySheet = new Map();
   for (const ov of docOvs) {
    if (!bySheet.has(ov.sheetId)) bySheet.set(ov.sheetId, []);
    bySheet.get(ov.sheetId).push({key: ov.cellKey, raw: ov.raw});
   }
   const ops = [...bySheet.entries()].map(([sheetId, changes]) => ({type: 'cell:batch', sheetId, changes}));
   const propTitle = safeStr(title).trim() || `Notes-sandlåda (${docOvs.length} ${docOvs.length === 1 ? 'antagande' : 'antaganden'})`;
   const diff = computeProposalSemanticDiff(rec.state, {id: 'tmp', ops}, applyArkOp);
   const propId = `prop_lp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
   out.push({
    arkDocId: docId,
    docTitle: safeStr(rec.state.title || docId),
    diff,
    op: {
     type: 'proposal:create',
     id: propId,
     title: propTitle,
     summary: diff.headline || propTitle,
     source: 'sandbox',
     author: author || actor() || {id: 'notes', name: 'Notes-sandlåda'},
     ops
    }
   });
  }
  return out;
 }

 async function sendProposals(opts = {}) {
  const proposals = buildProposals(opts);
  if (!proposals.length) return {ok: false, sent: [], error: 'Inga ändringar i sandlådan.'};
  const sent = [];
  for (const item of proposals) {
   if (typeof onSendProposal === 'function') await onSendProposal(item);
   sent.push(item);
  }
  overrides.clear();
  sandboxDocCache.clear();
  onChange?.(getSnapshot());
  return {ok: true, sent};
 }

 function getSnapshot() {
  const proposals = overrides.size > 0 ? buildProposals() : [];
  const headline = proposals
   .map(p => p.diff?.headline)
   .filter(Boolean)
   .join(' · ');
  return {active: overrides.size > 0, count: overrides.size, headline, overrides: [...overrides.values()]};
 }

 return {
  setValue,
  reset,
  hasOverrides: () => overrides.size > 0,
  getOverrides: () => [...overrides.values()],
  getOverride: (docId, sheetId, cellKeyArg) => overrides.get(`${docId}!${sheetId}!${cellKeyArg}`) || null,
  getSandboxedArkDoc,
  getSandboxedDocsList,
  resolveToken,
  buildProposals,
  sendProposals,
  getSnapshot
 };
}
