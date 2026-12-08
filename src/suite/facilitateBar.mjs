// Slank kontextuell facilitator-pill + klick-utanför-stängbar popover (T-1767).
// Ingen extra verktygsrad: monteras direkt i befintlig header/docbar/liveStage-rad.
// Enbart säker DOM-nodskapande (0 rå HTML-strängsättning) och < 500 rader.

import {syncOverlayThemeMode} from './themes.mjs';
import {
 FACILITATE_RECIPES,
 advanceFacilitatePhase,
 applyFacilitateRecipe,
 createFacilitateState,
 formatFacilitateRuleText,
 getFacilitatePhase,
 getFacilitateVisibility,
 getRemainingTimerMs,
 hasFacilitateCapability,
 normalizeCapabilities,
 normalizeFacilitateState,
 parseFacilitateRuleText,
 pauseFacilitateTimer,
 resetFacilitateTimer,
 setFacilitatePhase,
 setFacilitateVisibility,
 startFacilitateTimer,
 tickFacilitateState
} from '../core/facilitate.mjs';
import {getToolManifest} from '../protocol/registry.mjs';
import {handleTopSuiteOverlayEscape, pushSuiteOverlay, removeSuiteOverlay} from './toolElementBase.mjs';

/** @typedef {import('../types/core.d.mts').FacilitateAction} FacilitateAction */
/** @typedef {import('../types/core.d.mts').FacilitateState} FacilitateState */

function fmtMs(ms) {
 if (ms === null || ms === undefined) return '--:--';
 const sec = Math.max(0, Math.ceil(Number(ms) / 1000));
 return `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
}

function el(doc, tag, className, text) {
 const node = doc.createElement(tag);
 if (className) node.className = className;
 if (text !== undefined && text !== null) node.textContent = String(text);
 return node;
}

function makeBtn(doc, className, text, onClick, attrs = {}) {
 const btn = /** @type {HTMLButtonElement} */ (el(doc, 'button', className, text));
 btn.type = attrs.type || 'button';
 if (attrs.title) btn.title = attrs.title;
 if (attrs.ariaLabel) btn.setAttribute('aria-label', attrs.ariaLabel);
 if (attrs.dataset) Object.assign(btn.dataset, attrs.dataset);
 if (onClick) btn.addEventListener('click', onClick);
 return btn;
}

function clampPopoverPos(anchorRect, doc = globalThis.document, actualWidth = 0) {
 const vw = Math.max(240, Math.min(globalThis.innerWidth || 1200, doc?.documentElement?.clientWidth || Infinity));
 const vh = Math.max(240, Math.min(globalThis.innerHeight || 800, doc?.documentElement?.clientHeight || Infinity));
 const width = actualWidth > 0 ? Math.min(actualWidth, vw - 20) : Math.min(352, vw - 20);
 const rawRight = anchorRect && Number.isFinite(anchorRect.right) ? anchorRect.right : vw - 12;
 return {
  left: Math.round(Math.max(10, Math.min(vw - width - 10, rawRight - width))),
  top: Math.round(Math.max(10, Math.min(vh - Math.min(440, vh - 24) - 12, (anchorRect?.bottom ?? 44) + 6)))
 };
}

/**
 * Bygger kompakt sammanfattningstext för facilitator-pillret utan extra verktygsrad.
 * @param {FacilitateState | null} state
 * @param {number} [now]
 */
export function describeFacilitatePill(state, now = Date.now()) {
 if (!state || state.enabled === false) {
  return {active: false, locked: false, icon: '⚡', label: 'Facilitera', title: 'Öppna facilitering, timer & regler'};
 }
 const vis = getFacilitateVisibility(state);
 const phase = getFacilitatePhase(state);
 const rem = getRemainingTimerMs(state, now);
 const timerPart = rem !== null && (state.timer?.running || rem > 0) ? fmtMs(rem) : '';
 const icon = vis.locked ? '🔒' : timerPart ? '⏱' : '⚡';
 const parts = [];
 if (timerPart) parts.push(timerPart);
 if (phase?.label) parts.push(phase.label);
 else if (vis.locked) parts.push('Låst');
 else if (vis.anonymous) parts.push('Anonym');
 const label = parts.length > 0 ? parts.join(' · ') : 'Facilitera';
 return {active: true, locked: vis.locked, icon, label, title: `${label} — klicka för reglage`};
}

/**
 * Skapar en reaktiv controller för Facilitator-pill + popover (DOM + headless).
 * @param {{
 *  mountEl?: HTMLElement | null, popoverHostEl?: HTMLElement | ShadowRoot | null,
 *  tool?: string, capabilities?: Parameters<typeof normalizeCapabilities>[0],
 *  initialState?: FacilitateState | null, getState?: (() => FacilitateState | null) | null,
 *  getContext?: (() => Record<string, unknown>) | null,
 *  onChange?: ((state: FacilitateState | null, meta?: { source?: string }) => void) | null,
 *  onActions?: ((actions: FacilitateAction[], result: Record<string, unknown>) => void) | null,
 *  onOpen?: (() => void) | null,
 *  now?: () => number
 * }} [options]
 */
export function createFacilitateBarController(options = {}) {
 const readNow = typeof options.now === 'function' ? options.now : () => Date.now();
 let mountEl = options.mountEl || null;
 let popoverHostEl = options.popoverHostEl || null;
 let internalState = normalizeFacilitateState(options.initialState ?? null);
 let open = false;
 let customMinutes = 5;
 let ruleDraft = '';
 let pillBtn = /** @type {HTMLButtonElement | null} */ (null);
 let popoverEl = /** @type {HTMLElement | null} */ (null);
 let intervalId = null;
 let listenersAttached = false;
 const subscribers = new Set();

 const resolveCapabilities = () => {
  if (options.capabilities !== undefined) return normalizeCapabilities(options.capabilities);
  if (options.tool) {
   const m = getToolManifest(options.tool);
   if (m?.facilitateCapabilities) return normalizeCapabilities(m.facilitateCapabilities);
  }
  return null;
 };

 const readState = () => {
  const external = typeof options.getState === 'function' ? options.getState() : undefined;
  return external !== undefined ? normalizeFacilitateState(external) : internalState;
 };

 const ensureActiveState = () => readState() || createFacilitateState({enabled: true});
 const docOf = () => mountEl?.ownerDocument || popoverHostEl?.ownerDocument || globalThis.document || null;

 const emitState = (next, source = 'ui') => {
  internalState = normalizeFacilitateState(next);
  options.onChange?.(internalState, {source});
  for (const fn of subscribers) fn(internalState);
  sync();
  return internalState;
 };

 const close = () => {
  if (!open) return false;
  open = false;
  removeSuiteOverlay(popoverEl);
  popoverEl?.remove?.();
  popoverEl = null;
  syncPill();
  return true;
 };

 const onGlobalPointerDown = ev => {
  if (!open) return;
  const path = typeof ev?.composedPath === 'function' ? ev.composedPath() : [ev?.target];
  if (
   path.some(node => node === pillBtn || node === popoverEl || node?.classList?.contains?.('suite-fac-popover')) ||
   (ev?.target && (popoverEl?.contains?.(ev.target) || pillBtn?.contains?.(ev.target)))
  ) {
   return;
  }
  close();
 };

 const onGlobalKeyDown = ev => {
  if (!ev || ev.key !== 'Escape' || !open) return;
  if (popoverEl?.isConnected === false) return void close();
  handleTopSuiteOverlayEscape(ev, popoverEl, close);
 };

 const syncInterval = () => {
  const running = Boolean(readState()?.enabled !== false && readState()?.timer?.running);
  if (running && !intervalId && (mountEl || options.onActions)) {
   intervalId = setInterval(() => {
    tick();
    if (mountEl) syncPill();
    if (open && popoverEl) renderPopoverBody();
   }, 500);
   intervalId.unref?.();
  } else if (!running && intervalId) {
   clearInterval(intervalId);
   intervalId = null;
  }
 };

 function syncPill() {
  if (!mountEl) return;
  const doc = docOf();
  if (!doc) return;
  if (!pillBtn || !mountEl.contains(pillBtn)) {
   pillBtn = makeBtn(
    doc,
    'suite-doc-pill suite-fac-pill',
    '',
    ev => {
     ev.stopPropagation();
     toggle();
    },
    {dataset: {facTrigger: '1'}}
   );
   pillBtn.setAttribute('aria-haspopup', 'dialog');
   mountEl.appendChild(pillBtn);
  }
  const summary = describeFacilitatePill(readState(), readNow());
  pillBtn.dataset.active = summary.active ? 'true' : 'false';
  pillBtn.dataset.locked = summary.locked ? 'true' : 'false';
  pillBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
  pillBtn.title = summary.title;
  const iconSpan = el(doc, 'span', 'suite-fac-icon', summary.icon);
  iconSpan.setAttribute('aria-hidden', 'true');
  pillBtn.replaceChildren(iconSpan, el(doc, 'span', 'suite-fac-label', summary.label));
 }

 function makeSection(doc, titleText) {
  const sec = el(doc, 'section', 'suite-fac-section');
  sec.appendChild(el(doc, 'div', 'suite-fac-sec-title', titleText));
  return sec;
 }

 function renderPopoverBody() {
  if (!popoverEl) return;
  const doc = docOf();
  if (!doc) return;
  const state = readState();
  const vis = getFacilitateVisibility(state);
  const phase = getFacilitatePhase(state);
  const rem = getRemainingTimerMs(state, readNow());
  const caps = resolveCapabilities();

  const head = el(doc, 'div', 'suite-pop-head');
  head.append(
   el(doc, 'strong', 'suite-fac-title', 'Facilitering & Triggers'),
   makeBtn(doc, 'suite-pop-back', '×', () => close(), {ariaLabel: 'Stäng facilitering'})
  );

  const recipeSec = makeSection(doc, 'Recept');
  const recipeList = el(doc, 'div', 'suite-fac-chips');
  for (const r of FACILITATE_RECIPES) {
   recipeList.appendChild(
    makeBtn(doc, `suite-fac-chip${state?.recipeId === r.id ? ' is-on' : ''}`, r.label, () => selectRecipe(r.id), {
     title: r.description,
     dataset: {facRecipe: r.id}
    })
   );
  }
  recipeSec.appendChild(recipeList);

  const timerSec = makeSection(doc, phase ? `Timer & Fas (${phase.label})` : 'Nedräkningstimer');
  const timerRow = el(doc, 'div', 'suite-fac-row');
  const minInput = /** @type {HTMLInputElement} */ (el(doc, 'input', 'suite-fac-min'));
  minInput.type = 'number';
  minInput.min = '1';
  minInput.max = '120';
  minInput.value = String(customMinutes);
  minInput.setAttribute('aria-label', 'Minuter');
  minInput.addEventListener('change', () => {
   customMinutes = Math.max(1, Math.min(120, Number(minInput.value) || 5));
  });
  const toggleBtn = makeBtn(
   doc,
   'suite-fac-btn primary',
   state?.timer?.running ? 'Pausa' : 'Starta',
   () => {
    const cur = readState();
    if (!cur?.timer || (!cur.timer.running && !cur.timer.pausedRemainingMs)) startCustomTimer(customMinutes * 60_000);
    else toggleTimer();
   },
   {dataset: {facAction: 'toggle-timer'}}
  );
  const resetBtn = makeBtn(doc, 'suite-fac-btn', 'Återställ', () => resetTimer(), {dataset: {facAction: 'reset-timer'}});
  timerRow.append(el(doc, 'span', 'suite-fac-clock', fmtMs(rem)), minInput, toggleBtn, resetBtn);
  timerSec.appendChild(timerRow);

  if (state?.phases && state.phases.length > 1) {
   const phaseRow = el(doc, 'div', 'suite-fac-chips');
   for (const p of state.phases) {
    phaseRow.appendChild(makeBtn(doc, `suite-fac-chip${p.id === phase?.id ? ' is-on' : ''}`, p.label, () => setPhase(p.id), {dataset: {facPhase: p.id}}));
   }
   timerSec.appendChild(phaseRow);
  }

  const visSec = makeSection(doc, 'Lås & Synlighet');
  const visGrid = el(doc, 'div', 'suite-fac-toggles');
  /** @type {Array<{ key: 'locked' | 'showVotes' | 'showHidden' | 'showAuthors' | 'anonymous', label: string, cap: string, val: boolean }>} */
  const toggles = [
   {key: 'locked', label: 'Lås redigering', cap: 'lockEditing', val: vis.locked},
   {key: 'showVotes', label: 'Visa röster', cap: 'revealHidden', val: vis.showVotes},
   {key: 'showHidden', label: 'Visa dolda', cap: 'revealHidden', val: vis.showHidden},
   {key: 'showAuthors', label: 'Visa författare', cap: 'toggleAnonymousVotes', val: vis.showAuthors},
   {key: 'anonymous', label: 'Anonymitet', cap: 'toggleAnonymousVotes', val: vis.anonymous}
  ];
  for (const item of toggles) {
   const supported = hasFacilitateCapability(caps, item.cap);
   const lbl = el(doc, 'label', `suite-fac-toggle${supported ? '' : ' is-disabled'}`);
   const cb = /** @type {HTMLInputElement} */ (el(doc, 'input'));
   cb.type = 'checkbox';
   cb.checked = item.val;
   cb.disabled = !supported;
   cb.dataset.facToggle = item.key;
   if (!supported) lbl.title = `Stöds ej i ${options.tool || 'detta verktyg'}`;
   cb.addEventListener('change', () => toggleVisibility(item.key, cb.checked));
   lbl.append(cb, el(doc, 'span', '', item.label));
   visGrid.appendChild(lbl);
  }
  visSec.appendChild(visGrid);

  const ruleSec = makeSection(doc, 'Regler (när → gör)');
  const ruleList = el(doc, 'div', 'suite-fac-rules');
  for (const r of state?.rules || []) {
   const row = el(doc, 'div', 'suite-fac-rule-row');
   const chk = /** @type {HTMLInputElement} */ (el(doc, 'input'));
   chk.type = 'checkbox';
   chk.checked = r.enabled !== false;
   chk.addEventListener('change', () => toggleRule(r.id));
   row.append(
    chk,
    el(doc, 'span', 'suite-fac-rule-text', formatFacilitateRuleText(r)),
    makeBtn(doc, 'suite-fac-del', '×', () => removeRule(r.id), {ariaLabel: 'Ta bort regel'})
   );
   ruleList.appendChild(row);
  }
  const addRow = el(doc, 'form', 'suite-fac-add-row');
  const ruleInp = /** @type {HTMLInputElement} */ (el(doc, 'input', 'suite-fac-rule-input'));
  ruleInp.type = 'text';
  ruleInp.placeholder = 'när Timer = 0 → slå {{dice}}';
  ruleInp.value = ruleDraft;
  ruleInp.addEventListener('input', () => {
   ruleDraft = ruleInp.value;
  });
  addRow.addEventListener('submit', ev => {
   ev.preventDefault();
   if (addRule(ruleInp.value)) {
    ruleDraft = '';
    ruleInp.value = '';
   }
  });
  addRow.append(ruleInp, makeBtn(doc, 'suite-fac-btn', '+ Lägg till', null, {type: 'submit'}));
  ruleSec.append(ruleList, addRow);

  popoverEl.replaceChildren(head, recipeSec, timerSec, visSec, ruleSec);
 }

 function ensurePopover() {
  const doc = docOf();
  if (!doc) return;
  const host = popoverHostEl || mountEl?.getRootNode?.() || doc.body;
  const container = host === doc ? doc.body : host;
  if (!container?.appendChild) return;
  if (!popoverEl || !container.contains(popoverEl)) {
   if (popoverEl) removeSuiteOverlay(popoverEl), popoverEl.remove?.();
   popoverEl = el(doc, 'div', 'suite-doc-popover suite-fac-popover');
   popoverEl.setAttribute('role', 'dialog');
   popoverEl.setAttribute('aria-label', 'Facilitering och regler');
   syncOverlayThemeMode(popoverEl, mountEl || container);
   container.appendChild(popoverEl);
   pushSuiteOverlay({el: popoverEl, kind: 'facilitate', close});
  } else {
   syncOverlayThemeMode(popoverEl, mountEl || container);
  }
  const pos = clampPopoverPos(pillBtn?.getBoundingClientRect?.(), doc, popoverEl.offsetWidth || 0);
  popoverEl.style.left = `${pos.left}px`;
  popoverEl.style.right = 'auto';
  popoverEl.style.top = `${pos.top}px`;
  renderPopoverBody();
  const postPos = clampPopoverPos(pillBtn?.getBoundingClientRect?.(), doc, popoverEl.offsetWidth || 0);
  popoverEl.style.left = `${postPos.left}px`;
 }

 const onViewportResize = () => {
  if (open && popoverEl) ensurePopover();
 };

 function openPopover() {
  if (!listenersAttached) {
   globalThis.addEventListener?.('pointerdown', onGlobalPointerDown, true);
   globalThis.addEventListener?.('keydown', onGlobalKeyDown, true);
   globalThis.addEventListener?.('resize', onViewportResize);
   listenersAttached = true;
  }
  options.onOpen?.();
  open = true;
  syncPill();
  ensurePopover();
  return true;
 }

 const toggle = () => (open ? close() : openPopover());
 const selectRecipe = (recipeId, opts = {}) => emitState(applyFacilitateRecipe(readState(), recipeId, {now: readNow(), ...opts}), 'recipe');
 const startCustomTimer = (durationMs = customMinutes * 60_000) =>
  emitState(startFacilitateTimer(ensureActiveState(), durationMs, {now: readNow()}), 'timer-start');
 function toggleTimer() {
  const cur = ensureActiveState();
  const next = cur.timer?.running
   ? pauseFacilitateTimer(cur, {now: readNow()})
   : startFacilitateTimer(cur, cur.timer?.pausedRemainingMs ?? cur.timer?.durationMs ?? customMinutes * 60_000, {now: readNow()});
  return emitState(next, 'timer-toggle');
 }
 const resetTimer = (durationMs = undefined) => emitState(resetFacilitateTimer(ensureActiveState(), durationMs), 'timer-reset');
 const setPhase = phaseIdOrIndex => emitState(setFacilitatePhase(ensureActiveState(), phaseIdOrIndex, {now: readNow(), startTimer: true}), 'phase');

 function toggleVisibility(key, forceVal = undefined) {
  const cur = ensureActiveState();
  const vis = getFacilitateVisibility(cur);
  const nextVal = forceVal !== undefined ? Boolean(forceVal) : !vis[key];
  return emitState(setFacilitateVisibility(cur, key === 'showHidden' ? {showHidden: nextVal, revealHidden: nextVal} : {[key]: nextVal}), 'visibility');
 }

 function addRule(ruleOrText) {
  const parsed = typeof ruleOrText === 'string' ? parseFacilitateRuleText(ruleOrText) : ruleOrText;
  if (!parsed) return null;
  const cur = ensureActiveState();
  emitState({...cur, rules: [...(cur.rules || []), parsed]}, 'rule-add');
  return parsed;
 }

 function removeRule(ruleId) {
  const cur = readState();
  return cur ? emitState({...cur, rules: (cur.rules || []).filter(r => r.id !== ruleId)}, 'rule-remove') : null;
 }

 function toggleRule(ruleId) {
  const cur = readState();
  return cur ? emitState({...cur, rules: (cur.rules || []).map(r => (r.id === ruleId ? {...r, enabled: r.enabled === false} : r))}, 'rule-toggle') : null;
 }

 function tick(extraContext = {}, nowOverride = undefined) {
  const cur = readState();
  if (!cur || cur.enabled === false) return {state: cur, changed: false, triggeredRules: [], actions: [], skippedActions: [], blockedRules: []};
  const res = tickFacilitateState(
   cur,
   {...(options.getContext?.() || {}), ...extraContext},
   {now: nowOverride ?? readNow(), capabilities: resolveCapabilities()}
  );
  if (res.changed) emitState(res.state, 'trigger');
  if (res.actions.length > 0) options.onActions?.(res.actions, res);
  return res;
 }

 function sync() {
  syncPill();
  syncInterval();
  if (open) ensurePopover();
 }

 function destroy() {
  if (intervalId) clearInterval(intervalId);
  intervalId = null;
  if (listenersAttached) {
   globalThis.removeEventListener?.('pointerdown', onGlobalPointerDown, true);
   globalThis.removeEventListener?.('keydown', onGlobalKeyDown, true);
   globalThis.removeEventListener?.('resize', onViewportResize);
   listenersAttached = false;
  }
  open = false;
  removeSuiteOverlay(popoverEl);
  popoverEl?.remove?.();
  pillBtn?.remove?.();
  popoverEl = null;
  pillBtn = null;
  subscribers.clear();
 }

 if (mountEl) sync();

 return {
  getState: readState,
  setState: (next, source = 'external') => emitState(next, source),
  getSummary: () => describeFacilitatePill(readState(), readNow()),
  isOpen: () => open,
  open: openPopover,
  close,
  toggle,
  selectRecipe,
  startCustomTimer,
  toggleTimer,
  resetTimer,
  setPhase,
  nextPhase: () => emitState(advanceFacilitatePhase(ensureActiveState(), 1, {now: readNow(), startTimer: true}), 'phase'),
  prevPhase: () => emitState(advanceFacilitatePhase(ensureActiveState(), -1, {now: readNow(), startTimer: true}), 'phase'),
  toggleVisibility,
  addRule,
  removeRule,
  toggleRule,
  tick,
  sync,
  mount(nextMountEl, nextPopoverHostEl = undefined) {
   mountEl = nextMountEl || null;
   if (nextPopoverHostEl !== undefined) popoverHostEl = nextPopoverHostEl;
   sync();
  },
  subscribe: fn => (subscribers.add(fn), () => subscribers.delete(fn)),
  destroy
 };
}
