// Concept Live Stage & QR Mobile Morph (Concept Core 3C):
// Helskärms-regissör för körschema, Alt-Tab-rutnät, inbäddad Board-som-slide,
// GPU-snälla `twist`/`zoom`/`fade`-övergångar (med `prefers-reduced-motion`-stöd),
// tydlig `Audience View`-spärr samt automatisk realtidsmorfning för anslutna QR-mobiler.

import {normalizeFacilitateState} from '../core/facilitate.mjs';
import {PULSE_CHECKIN_OPS} from '../pulse/checkin.mjs';
import {qrSvg} from '../qr/qr.mjs';
import {toolShortName} from './brand.mjs';
import {createFacilitateBarController, describeFacilitatePill} from './facilitateBar.mjs';
import {
 STAGE_TRANSITION_MODES,
 buildCompactQrSvg,
 buildMobileMorphModel,
 buildStageAttendanceSummary,
 isCheckinScreenActive,
 renderDirectorCheckinBannerHtml,
 renderMobileCheckinControlsHtml,
 resolveEffectiveTransition,
 resolveLiveStageAnchor
} from './liveStageCheckin.mjs';
import {escHtml} from './tokens.mjs';
import {hasOpenSuiteOverlay} from './toolElementBase.mjs';

export {STAGE_TRANSITION_MODES, buildCompactQrSvg, buildMobileMorphModel, resolveEffectiveTransition, resolveLiveStageAnchor};
export const STAGE_MODES = Object.freeze(['present', 'collaborate']);

/**
 * Bygger Alt-Tab-kortrutnät från sessionens `stageCards` (filtrerar bort `redacted`).
 */
export function buildAltTabGridModel(sessionView, {selectedIndex = 0} = {}) {
 const rawCards = Array.isArray(sessionView?.stageCards) ? sessionView.stageCards : [];
 const visible = rawCards.filter(c => c && !c.redacted);
 const activeNodeId = sessionView?.active?.nodeId ?? null;
 const clampedSel = visible.length > 0 ? Math.max(0, Math.min(visible.length - 1, Number(selectedIndex) || 0)) : 0;

 return visible.map((card, index) => ({
  id: card.id,
  title: String(card.title || toolShortName(card.appType || 'notes') || 'Vy'),
  appType: card.appType || 'notes',
  appLabel: toolShortName(card.appType || 'notes'),
  isActive: card.id === activeNodeId,
  isSelected: index === clampedSel,
  index,
  shortcutHint: index < 9 ? `${index + 1}` : ''
 }));
}

/**
 * Bygger presenterarens/regissörens vy-modell inklusive Alt-Tab, körschema, Board-som-slide, Facilitate & Audience View-status.
 */
export function buildLiveDirectorModel({
 sessionView = null,
 altTabOpen = false,
 altTabIndex = 0,
 reducedMotion = false,
 qrUrl = '',
 canControl = false,
 facilitate = null,
 pulseState = null,
 attendanceStore = null,
 eventId = '',
 entraPeople = [],
 checkinMode = false,
 now = Date.now()
} = {}) {
 const grid = buildAltTabGridModel(sessionView, {selectedIndex: altTabIndex});
 const activeId = sessionView?.active?.nodeId ?? null;
 const runIdx = grid.findIndex(c => c.id === activeId);
 const interactionMode = sessionView?.active?.interactionMode === 'collaborate' ? 'collaborate' : 'present';
 const transition = resolveEffectiveTransition(sessionView?.active?.transition || 'twist', {reducedMotion});
 const audienceViewActive = Boolean(sessionView?.audienceViewActive || sessionView?.presentWithAudienceView);
 const facSource = facilitate ?? sessionView?.facilitate ?? null;
 const fac = facSource ? normalizeFacilitateState(facSource) : null;
 const attendance = buildStageAttendanceSummary({
  sessionView,
  pulseState,
  attendanceStore,
  eventId,
  entraPeople,
  audienceView: true,
  enabled: isCheckinScreenActive(sessionView, {pulseState, checkinMode})
 });

 return {
  sessionId: sessionView?.sessionId ?? sessionView?.id ?? null,
  status: sessionView?.status ?? 'open',
  joinCode: sessionView?.joinCode ?? null,
  activeNodeId: activeId,
  activeTitle: sessionView?.activeNode && !sessionView.activeNode.redacted ? sessionView.activeNode.title : 'Aktiv scen',
  activeAppType: sessionView?.activeNode?.appType ?? 'deck',
  interactionMode,
  roomToggleLabel: interactionMode === 'collaborate' ? 'Återgå till presentation' : 'Öppna rummet',
  transition,
  audienceViewActive,
  audienceViewLabel: audienceViewActive ? 'Audience View PÅ — skyddat projektorläge' : 'Audience View AV — privata noder kan synas',
  canControl: Boolean(canControl),
  canReturnFromEmbed: Boolean(sessionView?.canReturnFromEmbed),
  altTabOpen: Boolean(altTabOpen),
  altTabGrid: grid,
  facilitate: fac ? describeFacilitatePill(fac, now) : null,
  attendance,
  runOrder: {
   index: runIdx,
   total: grid.length,
   canPrev: runIdx > 0,
   canNext: runIdx >= 0 && runIdx < grid.length - 1
  },
  qrSvgHtml: qrUrl ? qrSvg(String(qrUrl), {size: 132}) : ''
 };
}

/**
 * Renderar regissörens live-vy med `twist`/`zoom`/`fade`-klass, Alt-Tab-overlay och Audience View-indikator.
 */
export function renderLiveDirectorMarkup(model) {
 const stageAnimClass = `cs-stage-${escHtml(model.transition)}`;
 const cardsHtml = model.altTabGrid
  .map(
   c =>
    `<button type="button" class="cs-alt-tab-card${c.isSelected ? ' selected' : ''}${c.isActive ? ' active' : ''}" data-live-action="select-stage" data-node-id="${escHtml(c.id)}" data-index="${c.index}"><span class="cs-badge">${escHtml(c.appLabel)}</span><strong>${escHtml(c.title)}</strong>${c.shortcutHint ? `<kbd>${escHtml(c.shortcutHint)}</kbd>` : ''}</button>`
  )
  .join('');

 return `<div class="cs-live-stage" data-mode="${escHtml(model.interactionMode)}" data-transition="${escHtml(model.transition)}" data-audience-view="${model.audienceViewActive ? 'on' : 'off'}" data-alt-tab="${model.altTabOpen ? 'open' : 'closed'}">
 <div class="cs-live-topbar">
  <span class="cs-live-audience-pill" data-state="${model.audienceViewActive ? 'safe' : 'warn'}">${escHtml(model.audienceViewLabel)}</span>
  ${renderDirectorCheckinBannerHtml(model.attendance)}
  <span class="cs-live-announce" aria-live="polite">${escHtml(model.activeTitle)} · ${model.interactionMode === 'collaborate' ? 'Samarbetsläge' : 'Presentationsläge'}</span>
  <div class="cs-live-controls">
   <button type="button" class="cs-btn" data-live-action="prev-stage" ${model.runOrder.canPrev ? '' : 'disabled'}>Föregående</button>
   <button type="button" class="cs-btn" data-live-action="next-stage" ${model.runOrder.canNext ? '' : 'disabled'}>Nästa</button>
   <button type="button" class="cs-btn" data-live-action="toggle-room">${escHtml(model.roomToggleLabel)}</button>
   ${model.canReturnFromEmbed ? '<button type="button" class="cs-btn" data-live-action="exit-embed">Tillbaka till Deck</button>' : ''}
   <span class="cs-live-fac-slot" data-fac-slot="1"></span>
   <button type="button" class="cs-btn" data-live-action="toggle-alt-tab" aria-expanded="${model.altTabOpen ? 'true' : 'false'}">Scener (Tab)</button>
  </div>
 </div>
 <div class="cs-stage-viewport ${stageAnimClass}" data-node-id="${escHtml(model.activeNodeId || '')}">
  <div class="cs-stage-frame">
   <h2>${escHtml(model.activeTitle)}</h2>
   ${model.qrSvgHtml ? `<div class="cs-live-qr" aria-label="QR-kod för deltagare">${model.qrSvgHtml}<span class="cs-muted">Kod: ${escHtml(model.joinCode || '')}</span></div>` : ''}
  </div>
 </div>
 ${model.altTabOpen ? `<div class="cs-alt-tab-overlay" role="dialog" aria-label="Byt aktiv scen"><div class="cs-alt-tab-grid">${cardsHtml}</div></div>` : ''}
</div>`;
}

/**
 * Renderar deltagarmobilens minimalistiska realtidsmorfning vid Deck <-> Board-växlingar och Facilitate-faser.
 */
export function renderMobileMorphMarkup(mobileModel) {
 return `<div class="cs-mobile-morph cs-stage-${escHtml(mobileModel.transition)}" data-screen="${escHtml(mobileModel.screen)}" data-transition="${escHtml(mobileModel.transition)}" data-interactive="${mobileModel.interactive ? 'true' : 'false'}" data-locked="${mobileModel.locked ? 'true' : 'false'}" data-show-votes="${mobileModel.showVotes ? 'true' : 'false'}" data-morph-state="${escHtml(mobileModel.morphState || 'present')}" data-status="${escHtml(mobileModel.status)}">
 <div class="cs-mobile-head">
  <span class="cs-badge">${mobileModel.interactive ? 'Aktiv interaktion' : mobileModel.locked ? 'Låst vy' : 'Följer presentation'}</span>
  ${mobileModel.phaseLabel ? `<span class="cs-badge cs-mobile-phase">${escHtml(mobileModel.phaseLabel)}</span>` : ''}
  ${mobileModel.joinCode ? `<span class="cs-muted">Kod ${escHtml(mobileModel.joinCode)}</span>` : ''}
 </div>
 <div class="cs-mobile-body" aria-live="polite">
  <h2>${escHtml(mobileModel.nodeTitle || mobileModel.title)}</h2>
  <p class="cs-muted">${escHtml(mobileModel.title)}</p>
  ${mobileModel.screen === 'pulse-checkin' || mobileModel.checkin?.enabled ? renderMobileCheckinControlsHtml(mobileModel.checkin, {interactive: mobileModel.interactive}) : mobileModel.ctaLabel ? `<button type="button" class="cs-btn" data-mobile-action="interact" ${mobileModel.interactive ? '' : 'disabled'}>${escHtml(mobileModel.ctaLabel)}</button>` : ''}
 </div>
</div>`;
}

/**
 * Skapar controller för Live Stage / Mobile Morph som enkelt kopplas mot realtidsklient (`welcome` + `session`).
 */
export function createLiveStageController(options = {}) {
 let state = {
  mode: options.mode === 'mobile' ? 'mobile' : 'director',
  sessionView: options.sessionView || null,
  facilitate: normalizeFacilitateState(options.facilitate ?? options.sessionView?.facilitate ?? null),
  altTabOpen: Boolean(options.altTabOpen),
  altTabIndex: Number(options.altTabIndex ?? 0) || 0,
  reducedMotion: Boolean(options.reducedMotion),
  qrUrl: options.qrUrl || '',
  canControl: Boolean(options.canControl),
  pulseState: options.pulseState || options.sessionView?.pulseState || null,
  attendanceStore: options.attendanceStore || null,
  eventId: options.eventId || '',
  entraPeople: Array.isArray(options.entraPeople) ? options.entraPeople : [],
  actorId: String(options.actorId || ''),
  actorName: String(options.actorName || ''),
  checkinMode: Boolean(options.checkinMode)
 };

 let mountEl = options.mountEl || null;
 let facBar = null;
 const subscribers = new Set();
 const readNow = typeof options.now === 'function' ? options.now : () => Date.now();

 function ensureFacilitateBar() {
  if (facBar) return facBar;
  facBar = createFacilitateBarController({
   tool: state.sessionView?.activeNode?.appType || options.tool,
   capabilities: options.facilitateCapabilities,
   getState: () => state.facilitate,
   getContext: options.getFacilitateContext,
   now: readNow,
   onChange: (nextFac, meta) => {
    state = {...state, facilitate: nextFac};
    options.onFacilitateChange?.(nextFac, meta);
    notify();
   },
   onActions: options.onFacilitateActions
  });
  return facBar;
 }

 function getModel() {
  if (state.mode === 'mobile') {
   return buildMobileMorphModel(state.sessionView, {
    reducedMotion: state.reducedMotion,
    facilitate: state.facilitate,
    pulseState: state.pulseState,
    attendanceStore: state.attendanceStore,
    actorId: state.actorId,
    entraPeople: state.entraPeople,
    checkinMode: state.checkinMode,
    now: readNow()
   });
  }
  return buildLiveDirectorModel({
   sessionView: state.sessionView,
   altTabOpen: state.altTabOpen,
   altTabIndex: state.altTabIndex,
   reducedMotion: state.reducedMotion,
   qrUrl: state.qrUrl,
   canControl: state.canControl,
   facilitate: state.facilitate,
   pulseState: state.pulseState,
   attendanceStore: state.attendanceStore,
   eventId: state.eventId,
   entraPeople: state.entraPeople,
   checkinMode: state.checkinMode,
   now: readNow()
  });
 }

 function notify() {
  const m = getModel();
  if (mountEl) {
   mountEl.innerHTML = state.mode === 'mobile' ? renderMobileMorphMarkup(m) : renderLiveDirectorMarkup(m);
   if (state.mode === 'director' && (state.facilitate || options.enableFacilitateBar !== false)) {
    const slot = mountEl.querySelector?.('[data-fac-slot]');
    if (slot) ensureFacilitateBar().mount(slot, options.popoverHostEl || mountEl);
   }
  }
  for (const fn of subscribers) fn(m);
  return m;
 }

 function applyFacilitateState(nextFac) {
  state = {...state, facilitate: normalizeFacilitateState(nextFac)};
  facBar?.sync?.();
  return notify();
 }

 function applySessionView(nextView) {
  const nextFac = nextView?.facilitate !== undefined ? normalizeFacilitateState(nextView.facilitate) : state.facilitate;
  state = {...state, sessionView: nextView, facilitate: nextFac};
  facBar?.sync?.();
  return notify();
 }

 function applyPulseState(nextPulse) {
  state = {...state, pulseState: nextPulse || null};
  return notify();
 }

 function applyAttendanceStore(nextStore) {
  state = {...state, attendanceStore: nextStore || null};
  return notify();
 }

 function applySessionEvent(wsMsg) {
  if (!wsMsg || typeof wsMsg !== 'object') return getModel();
  if (wsMsg.t === 'welcome' && wsMsg.doc?.sessionId) {
   return applySessionView(wsMsg.doc);
  }
  if (wsMsg.t === 'session' && wsMsg.view) {
   return applySessionView(wsMsg.view);
  }
  if (wsMsg.t === 'facilitate' && 'facilitate' in wsMsg) {
   return applyFacilitateState(wsMsg.facilitate);
  }
  return getModel();
 }

 function toggleAltTab(force = null) {
  const nextOpen = force === null ? !state.altTabOpen : Boolean(force);
  const grid = buildAltTabGridModel(state.sessionView);
  const activeIdx = Math.max(
   0,
   grid.findIndex(c => c.isActive)
  );
  state = {...state, altTabOpen: nextOpen, altTabIndex: activeIdx};
  return notify();
 }

 function handleAction(action, payload = {}) {
  if (action === 'toggle-alt-tab') return toggleAltTab();
  if (action === 'select-stage' && payload.nodeId) {
   state = {...state, altTabOpen: false};
   options.onSwitchStage?.({
    targetNodeId: payload.nodeId,
    transition: payload.transition || resolveEffectiveTransition('twist', {reducedMotion: state.reducedMotion})
   });
   return notify();
  }
  if (action === 'next-stage') {
   options.onNextStage?.({transition: resolveEffectiveTransition('fade', {reducedMotion: state.reducedMotion})});
   return getModel();
  }
  if (action === 'prev-stage') {
   options.onPrevStage?.({transition: resolveEffectiveTransition('fade', {reducedMotion: state.reducedMotion})});
   return getModel();
  }
  if (action === 'toggle-room') {
   const current = state.sessionView?.active?.interactionMode === 'collaborate' ? 'collaborate' : 'present';
   options.onSetInteractionMode?.(current === 'collaborate' ? 'present' : 'collaborate');
   return getModel();
  }
  if (action === 'exit-embed') {
   options.onExitEmbed?.({transition: resolveEffectiveTransition('twist', {reducedMotion: state.reducedMotion})});
   return getModel();
  }
  if ((action === 'checkin' || action === 'rate') && state.pulseState) {
   const opType = action === 'checkin' ? 'checkin.submit' : 'checkin.rate';
   const actor = {id: state.actorId || payload.actorId || 'mobile_guest', name: state.actorName || payload.actorName || 'Deltagare'};
   const op =
    action === 'checkin'
     ? {type: opType, method: 'qr', toggle: true, eventId: state.eventId || undefined}
     : {type: opType, rating: Number(payload.rating), method: 'qr'};
   const res = PULSE_CHECKIN_OPS[opType](state.pulseState, op, actor, readNow());
   if (res.ok) {
    state = {...state, pulseState: res.state};
    if (action === 'checkin') options.onCheckin?.({pulseState: res.state, actor});
    else options.onRate?.({pulseState: res.state, rating: Number(payload.rating), actor});
    return notify();
   }
  }
  return getModel();
 }

 function isTypingTarget(target) {
  if (!target || typeof target !== 'object') return false;
  const tag = String(target.tagName || '').toUpperCase();
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  return Boolean(target.isContentEditable);
 }

 function handleKeyDown(ev) {
  if (!ev || state.mode === 'mobile') return false;
  const key = String(ev.key || '');
  if (key === 'Escape' && hasOpenSuiteOverlay()) return false;
  const low = key.toLowerCase();
  if (isTypingTarget(ev.target) && key !== 'Escape') return false;
  if (key === 'Tab' || low === 'g') {
   ev.preventDefault?.();
   toggleAltTab();
   return true;
  }
  if (state.altTabOpen) {
   const grid = buildAltTabGridModel(state.sessionView);
   if (key === 'ArrowRight' || key === 'ArrowDown') {
    ev.preventDefault?.();
    state = {...state, altTabIndex: grid.length ? (state.altTabIndex + 1) % grid.length : 0};
    notify();
    return true;
   }
   if (key === 'ArrowLeft' || key === 'ArrowUp') {
    ev.preventDefault?.();
    state = {...state, altTabIndex: grid.length ? (state.altTabIndex - 1 + grid.length) % grid.length : 0};
    notify();
    return true;
   }
   if (key === 'Enter' && grid[state.altTabIndex]) {
    ev.preventDefault?.();
    handleAction('select-stage', {nodeId: grid[state.altTabIndex].id});
    return true;
   }
   if (key === 'Escape') {
    ev.preventDefault?.();
    toggleAltTab(false);
    return true;
   }
  } else if (key === 'Escape' && state.sessionView?.canReturnFromEmbed) {
   ev.preventDefault?.();
   handleAction('exit-embed');
   return true;
  } else if (low === 'o') {
   ev.preventDefault?.();
   handleAction('toggle-room');
   return true;
  } else if (key === 'ArrowRight') {
   ev.preventDefault?.();
   handleAction('next-stage');
   return true;
  } else if (key === 'ArrowLeft') {
   ev.preventDefault?.();
   handleAction('prev-stage');
   return true;
  }
  return false;
 }

 function mount(el) {
  mountEl = el;
  if (!mountEl) return;
  mountEl.addEventListener?.('click', ev => {
   const mobileBtn = ev.target?.closest?.('[data-mobile-action]');
   if (mobileBtn) {
    handleAction(mobileBtn.getAttribute('data-mobile-action'), {rating: mobileBtn.getAttribute('data-rating')});
    return;
   }
   const btn = ev.target?.closest?.('[data-live-action]');
   if (!btn) return;
   handleAction(btn.getAttribute('data-live-action'), {nodeId: btn.getAttribute('data-node-id')});
  });
  notify();
 }

 if (mountEl) mount(mountEl);

 return {
  getModel,
  applySessionView,
  applySessionEvent,
  applyFacilitateState,
  applyPulseState,
  applyAttendanceStore,
  getFacilitateController: () => ensureFacilitateBar(),
  mountFacilitateBar(targetEl, popoverHostEl = undefined) {
   ensureFacilitateBar().mount(targetEl, popoverHostEl);
   return facBar;
  },
  toggleAltTab,
  setReducedMotion(val) {
   state = {...state, reducedMotion: Boolean(val)};
   return notify();
  },
  handleAction,
  handleKeyDown,
  render() {
   const m = getModel();
   return state.mode === 'mobile' ? renderMobileMorphMarkup(m) : renderLiveDirectorMarkup(m);
  },
  mount,
  subscribe(fn) {
   subscribers.add(fn);
   return () => subscribers.delete(fn);
  },
  destroy() {
   facBar?.destroy?.();
   facBar = null;
   subscribers.clear();
  }
 };
}
