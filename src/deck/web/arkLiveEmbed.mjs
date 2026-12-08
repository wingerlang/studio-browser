// Interaktiva Ark-reglage, Scenario- & Multiversumväljare (Värld A / B) inuti Deck-slides (T-1774).
// Stöder lokalt sandlådeläge (what-if utan källmutation) samt live-läge med Zero-Leak-projektion (ren DOM-montering).

import {evaluateWorkbook, parseCellKey, parseNumericInput} from '../../ark/formula.mjs';
import {applyArkOp, canEditArk} from '../../ark/model.mjs';
import {evaluateMultiverseWorkbook, findMultiverseInputs} from '../../ark/multiverse.mjs';
import {formatDiffBadge, isGuestArkActor, overlayScenarioOnDoc, projectArkState} from '../../ark/scenarios.mjs';

const safeStr = v => (v === null || v === undefined ? '' : String(v));
const isCellHiddenOrRedacted = cell => Boolean(!cell || cell.redacted || cell.invisible);
const toArkActor = a => ({id: safeStr(a?.id || 'local'), name: safeStr(a?.name || 'Deltagare'), role: safeStr(a?.role || 'member')});

/**
 * Projicerar ett Ark-dokument med strikt Zero-Leak-filtrering för inbäddning i Deck.
 * @param {Record<string, unknown>} rawDoc
 * @param {{ id?: string, name?: string, role?: string, isGuest?: boolean, via?: string } | null} [actor]
 */
export function projectArkDocForDeck(rawDoc, actor = null) {
 if (!rawDoc || typeof rawDoc !== 'object') return null;
 const guest = isGuestArkActor(actor);
 const rawPolicy = /** @type {Record<string, Record<string, unknown>>} */ (rawDoc)?.anonymizePolicy;
 const base = guest || rawPolicy?.liveDemo ? projectArkState(rawDoc, actor) : structuredClone(rawDoc);
 if (!base || typeof base !== 'object') return null;

 const hiddenKeysBySheet = new Map();
 const nextSheets = {};
 for (const [sid, sheet] of Object.entries(base.sheets || {})) {
  if (!sheet) continue;
  const hiddenSet = new Set();
  const nextCells = {};
  for (const [rawKey, cell] of Object.entries(sheet.cells || {})) {
   const canon = parseCellKey(rawKey)?.key || rawKey.toUpperCase();
   if (isCellHiddenOrRedacted(cell)) hiddenSet.add(canon);
   else nextCells[canon] = {...cell};
  }
  hiddenKeysBySheet.set(sid, hiddenSet);
  const nextSheet = {...sheet, cells: nextCells};
  if (guest) {
   delete nextSheet.cellSecurity;
   delete nextSheet.cellHistory;
  }
  nextSheets[sid] = nextSheet;
 }

 const nextWidgets = {};
 for (const [wid, w] of Object.entries(base.widgets || {})) {
  if (!w || (guest && w.visibility !== 'public-approved')) continue;
  const sid = w.sheetId || base.activeSheetId || base.sheetOrder?.[0];
  const ck = parseCellKey(w.cellKey)?.key || safeStr(w.cellKey).toUpperCase();
  if (ck && hiddenKeysBySheet.get(sid)?.has(ck)) continue;
  nextWidgets[wid] = {...w, ...(ck ? {cellKey: ck} : {})};
 }

 const nextScenarios = {};
 for (const [scId, sc] of Object.entries(base.scenarios || {})) {
  if (!sc || (guest && sc.visibility !== 'public-approved')) continue;
  const scEntry = {...sc};
  if (guest) delete scEntry.sheetValues;
  nextScenarios[scId] = scEntry;
 }
 return {...base, sheets: nextSheets, widgets: nextWidgets, scenarios: nextScenarios};
}

function deriveSliderBounds(numericVal, explicit = {}) {
 const num = typeof numericVal === 'number' && Number.isFinite(numericVal) ? numericVal : 0;
 const min = Number.isFinite(Number(explicit.min)) ? Number(explicit.min) : num === 0 ? 0 : Math.min(0, Math.round(num * 0.25 * 100) / 100);
 const max = Number.isFinite(Number(explicit.max)) ? Number(explicit.max) : num === 0 ? 100 : Math.max(Math.abs(num) * 2.5, 10);
 const rawStep = Number(explicit.step);
 const step =
  Number.isFinite(rawStep) && rawStep > 0
   ? rawStep
   : Math.abs(num) >= 100
     ? Math.max(1, Math.round(Math.abs(num) / 50))
     : Math.abs(num) > 0 && Math.abs(num) <= 2
       ? 0.05
       : 1;
 return {num, min, max, step};
}

function computeDelta(ev, baseEv) {
 const d =
  typeof ev?.numeric === 'number' && typeof baseEv?.numeric === 'number' && Math.abs(ev.numeric - baseEv.numeric) > 1e-6 ? ev.numeric - baseEv.numeric : null;
 const pct = d !== null && Math.abs(baseEv.numeric) > 1e-9 ? (d / Math.abs(baseEv.numeric)) * 100 : null;
 return {delta: d, deltaBadge: d !== null ? formatDiffBadge({delta: d, pct}) : ''};
}

const mkSlider = (id, sheetId, cellKey, title, unit, ev, b, {delta, deltaBadge}) => ({
 id,
 sheetId,
 cellKey,
 title,
 unit,
 display: safeStr(ev?.display || b.num),
 value: b.num,
 min: b.min,
 max: b.max,
 step: b.step,
 delta,
 deltaBadge
});

const mkKpi = (id, sheetId, cellKey, title, ev, rawStr, {delta, deltaBadge}, mvEntry) => ({
 id,
 sheetId,
 cellKey,
 title,
 display: safeStr(ev?.display || ev?.value || rawStr),
 numeric: ev?.numeric ?? null,
 delta,
 deltaBadge,
 multiverse: mvEntry ? {aDisplay: mvEntry.a.display, bDisplay: mvEntry.b.display, deltaDisplay: mvEntry.b.deltaDisplay, diverges: mvEntry.diverges} : null
});

function buildEmbedItems(activeDoc, sourceDoc, evalWb, mvEval, {actor = null, activeWorld = 'a'} = {}) {
 const guest = isGuestArkActor(actor);
 const baseWb = sourceDoc ? evaluateWorkbook(sourceDoc, {multiverseBranch: activeWorld}) : evalWb;
 const activeSid = activeDoc?.activeSheetId || activeDoc?.sheetOrder?.[0] || Object.keys(activeDoc?.sheets || {})[0];
 const explicitWidgets = Object.values(activeDoc?.widgets || {})
  .filter(w => w && (!guest || w.visibility === 'public-approved'))
  .sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0));

 const sliders = [];
 const toggles = [];
 const kpis = [];
 const seen = new Set();

 for (const w of explicitWidgets) {
  if (w.kind === 'scenario-switch') continue;
  const sid = w.sheetId || activeSid;
  const sheet = activeDoc?.sheets?.[sid];
  const ck = parseCellKey(w.cellKey)?.key || safeStr(w.cellKey).toUpperCase();
  if (!sheet || !ck || isCellHiddenOrRedacted(sheet.cells?.[ck])) continue;
  const fullId = `${sid}!${ck}`;
  const ev = evalWb?.sheets?.[sid]?.cells?.[ck] || null;
  const d = computeDelta(ev, baseWb?.sheets?.[sid]?.cells?.[ck] || null);
  const rawStr = safeStr(sheet.cells?.[ck]?.raw);

  if (w.kind === 'slider') {
   seen.add(`slider:${fullId}`);
   sliders.push(
    mkSlider(w.id, sid, ck, safeStr(w.title || ck), safeStr(w.unit || ''), ev, deriveSliderBounds(ev?.numeric ?? parseNumericInput(rawStr)?.numeric ?? 0, w), d)
   );
  } else if (w.kind === 'toggle') {
   seen.add(`toggle:${fullId}`);
   toggles.push({id: w.id, sheetId: sid, cellKey: ck, title: safeStr(w.title || ck), checked: ev?.value === true || /^(true|1|sant|ja)$/i.test(rawStr.trim())});
  } else {
   seen.add(`kpi:${fullId}`);
   kpis.push(mkKpi(w.id, sid, ck, safeStr(w.title || ck), ev, rawStr, d, mvEval?.bySheet?.[sid]?.[ck]));
  }
 }

 const activeSheet = activeSid ? activeDoc?.sheets?.[activeSid] : null;
 if (activeSheet) {
  for (const [rawK, cell] of Object.entries(activeSheet.cells || {})) {
   if (isCellHiddenOrRedacted(cell)) continue;
   const ck = parseCellKey(rawK)?.key || rawK.toUpperCase();
   const raw = safeStr(cell.raw);
   const ev = evalWb?.sheets?.[activeSid]?.cells?.[ck];
   const mvEntry = mvEval?.bySheet?.[activeSid]?.[ck] || null;
   if (cell.kpi && !seen.has(`kpi:${activeSid}!${ck}`)) {
    seen.add(`kpi:${activeSid}!${ck}`);
    kpis.push(
     mkKpi(`auto_kpi_${ck}`, activeSid, ck, safeStr(cell.kpiLabel || ck), ev, raw, computeDelta(ev, baseWb?.sheets?.[activeSid]?.cells?.[ck] || null), mvEntry)
    );
   } else if (
    !guest &&
    explicitWidgets.length === 0 &&
    !raw.startsWith('=') &&
    !mvEntry &&
    typeof ev?.numeric === 'number' &&
    sliders.length < 4 &&
    !seen.has(`slider:${activeSid}!${ck}`)
   ) {
    const p = parseCellKey(ck);
    const lbl = (p && p.col > 0 ? safeStr(activeSheet.cells?.[parseCellKey(`A${p.row + 1}`)?.key]?.raw) : '') || ck;
    sliders.push(mkSlider(`auto_sl_${ck}`, activeSid, ck, lbl, '', ev, deriveSliderBounds(ev.numeric), {delta: null, deltaBadge: ''}));
   }
  }
 }
 return {sliders, toggles, kpis};
}

/**
 * Skapar en reaktiv kontroller för inbäddade Ark-reglage, scenarier och Multiversum (Värld A / B) i Deck.
 * @param {{
 *  doc: Record<string, unknown>,
 *  actor?: { id?: string, name?: string, role?: string, isGuest?: boolean, via?: string } | null,
 *  presenting?: boolean,
 *  initialMode?: 'sandbox' | 'live',
 *  onLiveOp?: ((op: Record<string, unknown>) => void | Promise<void>) | null,
 *  onStateChange?: ((state: Record<string, unknown>) => void) | null
 * }} opts
 */
export function createDeckArkLiveController(opts) {
 let actor = opts?.actor || {id: 'g:anon', role: 'guest', via: 'name'};
 let rawSourceDoc = opts?.doc || null;
 let sourceDoc = projectArkDocForDeck(rawSourceDoc, actor);
 let sandboxDoc = sourceDoc ? structuredClone(sourceDoc) : null;
 let activeWorld = 'a';
 let dirtyCount = 0;

 const canLiveEdit = () => Boolean(rawSourceDoc && !isGuestArkActor(actor) && canEditArk(rawSourceDoc, toArkActor(actor)));
 let mode = opts?.initialMode === 'live' && canLiveEdit() ? 'live' : 'sandbox';
 const getActiveDoc = () => (mode === 'live' ? sourceDoc : sandboxDoc);
 const emitChange = () => opts?.onStateChange?.(getState());

 function getState() {
  const doc = getActiveDoc();
  const guest = isGuestArkActor(actor);
  const evalWb = doc ? evaluateWorkbook(doc, {multiverseBranch: activeWorld}) : null;
  const mvEval = doc ? evaluateMultiverseWorkbook(doc) : null;
  const mvInputs = doc ? findMultiverseInputs(doc) : [];
  const items = doc ? buildEmbedItems(doc, sourceDoc, evalWb, mvEval, {actor, activeWorld}) : {sliders: [], toggles: [], kpis: []};
  const scenarios = doc
   ? Object.values(doc.scenarios || {}).map(sc => ({
      id: sc.id,
      name: safeStr(sc.name || sc.id),
      isActive: sc.id === doc.activeScenarioId,
      isBase: sc.id === doc.baseScenarioId
     }))
   : [];
  return {
   ready: Boolean(doc),
   title: safeStr(doc?.title || 'Concept | Ark'),
   mode,
   canLiveEdit: doc ? canLiveEdit() : false,
   guest,
   activeWorld,
   hasMultiverse: mvInputs.length > 0,
   multiverseInputs: mvInputs,
   scenarios,
   activeScenarioId: doc?.activeScenarioId || null,
   ...items,
   dirtyCount,
   ...(evalWb ? {evalWorkbook: evalWb, multiverse: mvEval} : {})
  };
 }

 function runOp(op) {
  if (mode === 'sandbox') {
   sandboxDoc = applyArkOp(sandboxDoc, op, {id: actor?.id || 'sandbox', name: actor?.name || 'Sandlåda', role: 'admin'}, {skipEditLog: true});
   dirtyCount += 1;
  } else if (canLiveEdit()) {
   const nextLive = applyArkOp(sourceDoc, op, toArkActor(actor));
   sourceDoc = projectArkDocForDeck(nextLive, actor);
   rawSourceDoc = nextLive;
   void opts?.onLiveOp?.(op);
  }
 }

 function applyCellValue(cellKey, rawStr, sheetId = null) {
  const doc = getActiveDoc();
  const sid = sheetId || doc?.activeSheetId || doc?.sheetOrder?.[0];
  const canon = parseCellKey(cellKey)?.key || safeStr(cellKey).toUpperCase();
  if (!doc || !sid || !canon || isCellHiddenOrRedacted(doc.sheets?.[sid]?.cells?.[canon])) return getState();
  runOp({type: 'cell:set', sheetId: sid, key: canon, raw: rawStr});
  emitChange();
  return getState();
 }

 function setMode(nextMode) {
  const want = nextMode === 'live' && canLiveEdit() ? 'live' : 'sandbox';
  if (want === mode) return getState();
  mode = want;
  if (mode === 'live') {
   sandboxDoc = sourceDoc ? structuredClone(sourceDoc) : null;
   dirtyCount = 0;
  }
  emitChange();
  return getState();
 }

 const setSliderValue = (cellKey, rawValue, sheetId = null) =>
  Number.isFinite(Number(rawValue)) ? applyCellValue(cellKey, String(Number(rawValue)), sheetId) : getState();
 const toggleCell = (cellKey, checked, sheetId = null) => applyCellValue(cellKey, checked ? 'true' : 'false', sheetId);

 function selectMultiverseWorld(branch) {
  const next = branch === 'b' ? 'b' : 'a';
  if (next === activeWorld) return getState();
  activeWorld = next;
  if (mode === 'sandbox') dirtyCount += 1;
  else if (canLiveEdit()) void opts?.onLiveOp?.({type: 'multiverse:select', branch: next});
  emitChange();
  return getState();
 }

 function selectScenario(scenarioId) {
  const doc = getActiveDoc();
  const sc = doc?.scenarios?.[scenarioId];
  if (!doc || !sc) return getState();
  if (mode === 'sandbox') {
   sandboxDoc = {...(sc.sheetValues ? overlayScenarioOnDoc(sandboxDoc, sc) : sandboxDoc), activeScenarioId: sc.id};
   dirtyCount += 1;
  } else if (canLiveEdit()) {
   runOp({type: 'scenario:apply', id: sc.id});
  }
  emitChange();
  return getState();
 }

 function resetSandbox() {
  sandboxDoc = sourceDoc ? structuredClone(sourceDoc) : null;
  activeWorld = 'a';
  dirtyCount = 0;
  emitChange();
  return getState();
 }

 function updateSourceDoc(nextDoc, nextActor = actor) {
  actor = nextActor || actor;
  rawSourceDoc = nextDoc;
  sourceDoc = projectArkDocForDeck(rawSourceDoc, actor);
  if (!canLiveEdit() && mode === 'live') mode = 'sandbox';
  if (mode === 'live' || dirtyCount === 0) sandboxDoc = sourceDoc ? structuredClone(sourceDoc) : null;
  emitChange();
  return getState();
 }

 return {getState, setMode, setSliderValue, toggleCell, selectMultiverseWorld, selectScenario, resetSandbox, updateSourceDoc};
}

function makeEl(doc, tag, cls = '', text = null, attrs = null) {
 const node = doc.createElement(tag);
 if (cls) node.className = cls;
 if (text !== null && text !== undefined) node.textContent = String(text);
 if (attrs) for (const [k, v] of Object.entries(attrs)) if (v !== undefined && v !== null) node.setAttribute(k, String(v));
 return node;
}

/**
 * Monterar interaktiva Ark-sliders, Scenario- och Multiversumväljare (Värld A / B) i en Deck-container.
 * Använder endast rena DOM-noder utan HTML-injektion.
 * @param {HTMLElement} hostEl
 * @param {Parameters<typeof createDeckArkLiveController>[0]} options
 */
export function mountDeckArkLiveEmbed(hostEl, options) {
 if (!hostEl) return null;
 const doc = hostEl.ownerDocument || globalThis.document;
 if (typeof doc?.createElement !== 'function') return null;

 const ctrl = createDeckArkLiveController(options);
 const root = makeEl(doc, 'section', 'deck-ark-live', null, {'data-ark-live-embed': 'true'});
 hostEl.replaceChildren(root);

 const makeBtn = (cls, label, attrs, onClick) => {
  const btn = makeEl(doc, 'button', cls, label, {type: 'button', ...attrs});
  btn.addEventListener('click', e => {
   e.stopPropagation();
   onClick();
  });
  return btn;
 };

 const makeSegGroup = (label, items, onPick, attrName) => {
  const grp = makeEl(doc, 'div', 'deck-ark-live-seg', null, {role: 'group', 'aria-label': label});
  for (const it of items) {
   grp.append(makeBtn(`deck-ark-live-seg-btn ${it.on ? 'on' : ''}`, it.label, {[attrName]: it.id}, () => (onPick(it.id), renderFull())));
  }
  return grp;
 };

 function syncDynamicReadouts(st) {
  for (const sl of st.sliders) {
   const r = root.querySelector(`[data-ark-readout="${sl.cellKey}"]`);
   if (r) r.textContent = sl.unit ? `${sl.display} ${sl.unit}` : sl.display;
  }
  for (const kpi of st.kpis) {
   const kv = root.querySelector(`[data-ark-kpi-val="${kpi.cellKey}"]`);
   if (kv) kv.textContent = kpi.display;
  }
 }

 function renderFull() {
  const st = ctrl.getState();
  root.setAttribute('data-embed-mode', st.mode);
  root.setAttribute('data-active-world', st.activeWorld);
  if (!st.ready) {
   root.replaceChildren(makeEl(doc, 'div', 'deck-embed-empty', 'Laddar live-kalkyl…'));
   return;
  }

  const head = makeEl(doc, 'header', 'deck-ark-live-head');
  const titleWrap = makeEl(doc, 'div', 'deck-ark-live-title-wrap');
  titleWrap.append(
   makeEl(doc, 'strong', 'deck-ark-live-title', `◈ ${st.title}`),
   makeEl(
    doc,
    'span',
    `deck-ark-live-pill ${st.mode === 'sandbox' ? 'is-sandbox' : 'is-live'}`,
    st.mode === 'sandbox' ? '🧪 Sandlåda (scenen)' : '⚡ Live-synk'
   )
  );
  const actions = makeEl(doc, 'div', 'deck-ark-live-actions');
  if (st.mode === 'sandbox' && st.dirtyCount > 0) {
   actions.append(makeBtn('deck-btn sm', '↺ Återställ', {'data-ark-sandbox-reset': 'true'}, () => (ctrl.resetSandbox(), renderFull())));
  }
  if (st.canLiveEdit) {
   const nextMode = st.mode === 'sandbox' ? 'live' : 'sandbox';
   actions.append(
    makeBtn(
     `deck-btn sm ${st.mode === 'live' ? 'primary' : ''}`,
     st.mode === 'sandbox' ? 'Växla till Live' : 'Växla till Sandlåda',
     {'data-ark-mode-toggle': nextMode},
     () => (ctrl.setMode(nextMode), renderFull())
    )
   );
  } else {
   actions.append(makeEl(doc, 'span', 'deck-ark-live-lock', st.guest ? '🌐 Publikt sandlådeläge' : '🧪 Sandlådeläge'));
  }
  head.append(titleWrap, actions);

  const nodes = [head];
  if (st.hasMultiverse || st.scenarios.length > 0) {
   const bar = makeEl(doc, 'div', 'deck-ark-live-switches');
   const worlds = [
    {id: 'a', label: 'Värld A', on: st.activeWorld === 'a'},
    {id: 'b', label: 'Värld B', on: st.activeWorld === 'b'}
   ];
   if (st.hasMultiverse) bar.append(makeSegGroup('Multiversum Värld A / B', worlds, id => ctrl.selectMultiverseWorld(id), 'data-ark-world'));
   if (st.scenarios.length > 0)
    bar.append(
     makeSegGroup(
      'Scenarier',
      st.scenarios.map(s => ({id: s.id, label: s.name, on: s.isActive})),
      id => ctrl.selectScenario(id),
      'data-ark-scenario'
     )
    );
   nodes.push(bar);
  }

  const grid = makeEl(doc, 'div', 'deck-ark-live-grid');
  for (const sl of st.sliders) {
   const card = makeEl(doc, 'div', 'deck-ark-live-card');
   const valRow = makeEl(doc, 'div', 'deck-ark-live-val');
   valRow.append(makeEl(doc, 'strong', 'deck-ark-live-num', sl.unit ? `${sl.display} ${sl.unit}` : sl.display, {'data-ark-readout': sl.cellKey}));
   if (sl.deltaBadge) valRow.append(makeEl(doc, 'span', 'deck-ark-live-delta', sl.deltaBadge));
   const inp = makeEl(doc, 'input', 'deck-ark-live-range', null, {
    type: 'range',
    'data-ark-slider': sl.cellKey,
    'data-ark-sheet': sl.sheetId,
    'aria-label': sl.title
   });
   Object.assign(inp, {min: String(sl.min), max: String(sl.max), step: String(sl.step), value: String(sl.value)});
   inp.addEventListener('pointerdown', e => e.stopPropagation());
   inp.addEventListener('input', e => (e.stopPropagation(), syncDynamicReadouts(ctrl.setSliderValue(sl.cellKey, inp.value, sl.sheetId))));
   card.append(makeEl(doc, 'span', 'deck-ark-live-lbl', sl.title), valRow, inp);
   grid.append(card);
  }
  for (const tg of st.toggles) {
   const card = makeEl(doc, 'label', 'deck-ark-live-card deck-ark-live-toggle');
   const chk = makeEl(doc, 'input', 'deck-ark-live-chk', null, {type: 'checkbox', 'data-ark-toggle': tg.cellKey});
   chk.checked = tg.checked;
   chk.addEventListener('change', e => (e.stopPropagation(), ctrl.toggleCell(tg.cellKey, chk.checked, tg.sheetId), renderFull()));
   card.append(chk, makeEl(doc, 'span', 'deck-ark-live-lbl', tg.title));
   grid.append(card);
  }
  for (const kpi of st.kpis) {
   const card = makeEl(doc, 'div', 'deck-ark-live-card is-kpi', null, {'data-ark-kpi': kpi.cellKey});
   card.append(makeEl(doc, 'span', 'deck-ark-live-lbl', kpi.title), makeEl(doc, 'strong', 'deck-ark-live-num', kpi.display, {'data-ark-kpi-val': kpi.cellKey}));
   if (kpi.deltaBadge) card.append(makeEl(doc, 'span', 'deck-ark-live-delta', kpi.deltaBadge));
   else if (kpi.multiverse?.diverges)
    card.append(makeEl(doc, 'span', 'deck-ark-live-mv', `A: ${kpi.multiverse.aDisplay} | B: ${kpi.multiverse.bDisplay} (${kpi.multiverse.deltaDisplay})`));
   grid.append(card);
  }
  if (!grid.children.length) {
   grid.append(
    makeEl(
     doc,
     'div',
     'deck-embed-empty',
     st.guest ? '🔒 Endast publikt godkända reglage och KPI:er visas här.' : 'Inga reglage eller KPI-celler definierade i detta Ark ännu.'
    )
   );
  }
  nodes.push(grid);
  root.replaceChildren(...nodes);
 }

 renderFull();
 return {
  controller: ctrl,
  render: renderFull,
  updateDoc: (nextDoc, nextActor) => {
   ctrl.updateSourceDoc(nextDoc, nextActor);
   renderFull();
  },
  destroy: () => hostEl.replaceChildren()
 };
}
