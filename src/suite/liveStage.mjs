// Concept Live Stage & QR Mobile Morph (Concept Core 3C):
// Helskärms-regissör för körschema, Alt-Tab-rutnät, inbäddad Board-som-slide,
// GPU-snälla `twist`/`zoom`/`fade`-övergångar (med `prefers-reduced-motion`-stöd),
// tydlig `Audience View`-spärr samt automatisk realtidsmorfning för anslutna QR-mobiler.

import {qrSvg} from '../qr/qr.mjs';
import {toolShortName} from './brand.mjs';
import {escHtml} from './tokens.mjs';

export const STAGE_TRANSITION_MODES = Object.freeze(['twist', 'zoom', 'fade', 'none']);
export const STAGE_MODES = Object.freeze(['present', 'collaborate']);

const MOBILE_SCREEN_META = Object.freeze({
 'session-closed': {title: 'Session avslutad', interactive: false, ctaLabel: 'Tack för idag'},
 'big-screen': {title: 'Storskärmsläge', interactive: false, ctaLabel: ''},
 'deck-companion': {title: 'Följer presentationen', interactive: false, ctaLabel: 'Väntar på interaktion'},
 'deck-interact': {title: 'Presentation (Q&A & reaktioner)', interactive: true, ctaLabel: 'Skicka fråga / reaktion'},
 'board-watch': {title: 'Visar Board', interactive: false, ctaLabel: 'Skrivskyddat läge'},
 'board-collaborate': {title: 'Delta på Board', interactive: true, ctaLabel: 'Lägg till lapp / rösta'},
 'pulse-watch': {title: 'Visar Live-puls', interactive: false, ctaLabel: 'Resultat live'},
 'pulse-vote': {title: 'Rösta i Live-puls', interactive: true, ctaLabel: 'Skicka svar'},
 'ark-read': {title: 'Läser Ark', interactive: false, ctaLabel: ''},
 'ark-edit': {title: 'Redigera Ark', interactive: true, ctaLabel: 'Redigera cell'},
 'notes-read': {title: 'Läser Notes', interactive: false, ctaLabel: ''},
 'notes-edit': {title: 'Redigera Notes', interactive: true, ctaLabel: 'Lägg till block'},
 'mindmap-watch': {title: 'Visar Tankekarta', interactive: false, ctaLabel: ''},
 'mindmap-collaborate': {title: 'Bygg Tankekarta', interactive: true, ctaLabel: 'Lägg till gren'}
});

/**
 * Löser vilken övergångseffekt som ska användas, och stänger av 3D-rotationer när
 * `prefers-reduced-motion` (`reducedMotion: true`) är aktivt.
 */
export function resolveEffectiveTransition(requested = 'twist', {reducedMotion = false} = {}) {
 if (requested === 'none') return 'none';
 if (reducedMotion) return 'fade';
 return STAGE_TRANSITION_MODES.includes(requested) ? requested : 'twist';
}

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
 * Mappar sessionens projicerade läge till ansluten deltagares automatiska mobilmorfning.
 */
export function buildMobileMorphModel(sessionView, {reducedMotion = false} = {}) {
 const status = sessionView?.status || 'open';
 const screen = status !== 'open' ? 'session-closed' : sessionView?.mobileView || 'deck-companion';
 const meta = MOBILE_SCREEN_META[screen] || {
  title: sessionView?.activeNode?.title || 'Live',
  interactive: sessionView?.active?.interactionMode === 'collaborate',
  ctaLabel: sessionView?.active?.interactionMode === 'collaborate' ? 'Delta live' : 'Följer värd'
 };
 const interactive = status === 'open' && (Boolean(meta.interactive) || sessionView?.active?.interactionMode === 'collaborate');
 const transition = resolveEffectiveTransition(sessionView?.active?.transition || 'fade', {reducedMotion});

 return {
  screen,
  status,
  nodeId: sessionView?.active?.nodeId ?? null,
  nodeTitle: sessionView?.activeNode && !sessionView.activeNode.redacted ? sessionView.activeNode.title : meta.title,
  title: meta.title,
  interactive,
  canInteract: interactive,
  ctaLabel: meta.ctaLabel,
  transition,
  joinCode: sessionView?.joinCode ?? null
 };
}

/**
 * Bygger presenterarens/regissörens vy-modell inklusive Alt-Tab, körschema, Board-som-slide & Audience View-status.
 */
export function buildLiveDirectorModel({sessionView = null, altTabOpen = false, altTabIndex = 0, reducedMotion = false, qrUrl = '', canControl = false} = {}) {
 const grid = buildAltTabGridModel(sessionView, {selectedIndex: altTabIndex});
 const activeId = sessionView?.active?.nodeId ?? null;
 const runIdx = grid.findIndex(c => c.id === activeId);
 const interactionMode = sessionView?.active?.interactionMode === 'collaborate' ? 'collaborate' : 'present';
 const transition = resolveEffectiveTransition(sessionView?.active?.transition || 'twist', {reducedMotion});
 const audienceViewActive = Boolean(sessionView?.audienceViewActive || sessionView?.presentWithAudienceView);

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
  <span class="cs-live-announce" aria-live="polite">${escHtml(model.activeTitle)} · ${model.interactionMode === 'collaborate' ? 'Samarbetsläge' : 'Presentationsläge'}</span>
  <div class="cs-live-controls">
   <button type="button" class="cs-btn" data-live-action="prev-stage" ${model.runOrder.canPrev ? '' : 'disabled'}>Föregående</button>
   <button type="button" class="cs-btn" data-live-action="next-stage" ${model.runOrder.canNext ? '' : 'disabled'}>Nästa</button>
   <button type="button" class="cs-btn" data-live-action="toggle-room">${escHtml(model.roomToggleLabel)}</button>
   ${model.canReturnFromEmbed ? '<button type="button" class="cs-btn" data-live-action="exit-embed">Tillbaka till Deck</button>' : ''}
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
 * Renderar deltagarmobilens minimalistiska realtidsmorfning vid Deck <-> Board-växlingar.
 */
export function renderMobileMorphMarkup(mobileModel) {
 return `<div class="cs-mobile-morph cs-stage-${escHtml(mobileModel.transition)}" data-screen="${escHtml(mobileModel.screen)}" data-transition="${escHtml(mobileModel.transition)}" data-interactive="${mobileModel.interactive ? 'true' : 'false'}" data-status="${escHtml(mobileModel.status)}">
 <div class="cs-mobile-head">
  <span class="cs-badge">${mobileModel.interactive ? 'Aktiv interaktion' : 'Följer presentation'}</span>
  ${mobileModel.joinCode ? `<span class="cs-muted">Kod ${escHtml(mobileModel.joinCode)}</span>` : ''}
 </div>
 <div class="cs-mobile-body" aria-live="polite">
  <h2>${escHtml(mobileModel.nodeTitle || mobileModel.title)}</h2>
  <p class="cs-muted">${escHtml(mobileModel.title)}</p>
  ${mobileModel.ctaLabel ? `<button type="button" class="cs-btn" data-mobile-action="interact" ${mobileModel.interactive ? '' : 'disabled'}>${escHtml(mobileModel.ctaLabel)}</button>` : ''}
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
  altTabOpen: Boolean(options.altTabOpen),
  altTabIndex: Number(options.altTabIndex ?? 0) || 0,
  reducedMotion: Boolean(options.reducedMotion),
  qrUrl: options.qrUrl || '',
  canControl: Boolean(options.canControl)
 };

 let mountEl = options.mountEl || null;
 const subscribers = new Set();

 function getModel() {
  if (state.mode === 'mobile') {
   return buildMobileMorphModel(state.sessionView, {reducedMotion: state.reducedMotion});
  }
  return buildLiveDirectorModel({
   sessionView: state.sessionView,
   altTabOpen: state.altTabOpen,
   altTabIndex: state.altTabIndex,
   reducedMotion: state.reducedMotion,
   qrUrl: state.qrUrl,
   canControl: state.canControl
  });
 }

 function notify() {
  const m = getModel();
  if (mountEl) {
   mountEl.innerHTML = state.mode === 'mobile' ? renderMobileMorphMarkup(m) : renderLiveDirectorMarkup(m);
  }
  for (const fn of subscribers) fn(m);
  return m;
 }

 function applySessionView(nextView) {
  state = {...state, sessionView: nextView};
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
  }
 };
}
