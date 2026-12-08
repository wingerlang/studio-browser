// Delade Concept-chips: fasad som re-exporterar token-, klassificerings- och renderingshjälpare samt binder chip-interaktion.

import {createHoverIntent} from './hoverIntent.mjs';
import {escHtml, syncOverlayThemeMode} from './tokens.mjs';
import {
 PERSON_CHIP_VIEWS,
 PERSON_CHIP_VIEW_LABELS,
 evaluateSyncChipExpression,
 resolveChipWidgetScope,
 resolveClockBuiltinToken,
 resolveContextObject,
 setClockChipViewMode,
 setPersonChipViewMode
} from './conceptChipsTokens.mjs';
import {classifyTokenToChip, rewritePersonViewsInText, textHasPersonChips} from './conceptChipsClassify.mjs';
import {
 convertBracketTokensToReadable,
 convertTokenToPlainText,
 createChipElement,
 renderChipSpanHtml,
 renderRichConceptHtml,
 serializeRichEditable
} from './conceptChipsRender.mjs';
import {buildHoverCardParts, createContainerEventHandlers} from './conceptChipsHover.mjs';
import {wireHoverCardListeners} from './conceptChipsInteract.mjs';

/** @typedef {import('./conceptChipsTokens.mjs').ConceptChip} ConceptChip */
/** @typedef {import('./conceptChipsTokens.mjs').ChipCatalog} ChipCatalog */

export {
 PERSON_CHIP_VIEWS,
 PERSON_CHIP_VIEW_LABELS,
 resolveClockBuiltinToken,
 evaluateSyncChipExpression,
 setPersonChipViewMode,
 textHasPersonChips,
 rewritePersonViewsInText,
 setClockChipViewMode,
 classifyTokenToChip,
 renderChipSpanHtml,
 renderRichConceptHtml,
 createChipElement,
 serializeRichEditable,
 convertTokenToPlainText,
 convertBracketTokensToReadable
};

const LIVE_WIDGET_CHIP_SELECTOR =
 '.c-chip[data-chip-kind="poll"], .c-chip[data-chip-kind="status"], .c-chip[data-chip-kind="pick"], .c-chip[data-chip-kind="online"], .c-chip[data-chip-kind="progress"], .c-chip[data-chip-kind="dice"], .c-chip[data-chip-kind="todo"], .c-chip[data-chip-kind="decision"], .c-chip[data-chip-kind="checkin"], .c-chip[data-chip-kind="goal"], .c-chip[data-chip-kind="view"], .c-chip[data-chip-kind="counter"], .c-chip[data-chip-kind="rating"], .c-chip[data-chip-kind="coin"], .c-chip[data-chip-kind="wheel"], .c-chip[data-chip-kind="rag"], .c-chip[data-chip-kind="stopwatch"], .c-chip[data-chip-kind="pomodoro"], .c-chip[data-chip-kind="approve"]';

function syncWidgetChipDom(hostChip, nextInfo) {
 if (!hostChip || !nextInfo) return;
 if (hostChip.dataset) {
  const nextPlain = nextInfo.plain || nextInfo.display || hostChip.dataset.chipRaw || '';
  if (hostChip.dataset.chipPlain !== nextPlain) hostChip.dataset.chipPlain = nextPlain;
  if (nextInfo.kind === 'status' && nextInfo.statusKey && hostChip.dataset.status !== nextInfo.statusKey) {
   hostChip.dataset.status = nextInfo.statusKey;
  }
 }
 hostChip.classList?.toggle?.('is-done', Boolean(nextInfo.done));
 hostChip.classList?.toggle?.('is-running', Boolean(nextInfo.running));
 hostChip.classList?.toggle?.('is-rolled', Boolean(nextInfo.rolled));
 const lbl = hostChip.querySelector?.('.c-chip-lbl');
 if (!lbl) return;
 if (nextInfo.kind === 'dice') {
  const btn = hostChip.querySelector?.('.c-dice-btn');
  if (btn && nextInfo.faceSvg && btn.dataset?.diceFace !== String(nextInfo.faceKey || '')) {
   btn.innerHTML = nextInfo.faceSvg;
   if (btn.dataset) btn.dataset.diceFace = String(nextInfo.faceKey || '');
  }
  if (nextInfo.display !== undefined && lbl.textContent !== nextInfo.display) lbl.textContent = nextInfo.display;
  return;
 }
 if (nextInfo.kind === 'poll' && Array.isArray(nextInfo.options)) {
  const btns = [...(hostChip.querySelectorAll?.('[data-poll-opt]') || [])];
  if (btns.length > 0) {
   btns.forEach((btn, idx) => {
    const rawOpt = btn.dataset?.pollOpt ?? btn.getAttribute?.('data-poll-opt');
    const optIdx = rawOpt !== undefined && rawOpt !== null && rawOpt !== '' ? Number(rawOpt) : idx;
    if (!Number.isInteger(optIdx) || optIdx < 0 || optIdx >= nextInfo.options.length) return;
    const isVoted = nextInfo.myVote === optIdx;
    btn.classList?.toggle?.('is-voted', isVoted);
    btn.setAttribute?.('aria-pressed', isVoted ? 'true' : 'false');
    const cnt = btn.querySelector?.('.c-poll-cnt');
    const nextCount = String(nextInfo.counts?.[optIdx] ?? 0);
    if (cnt && cnt.textContent !== nextCount) cnt.textContent = nextCount;
   });
  } else if (nextInfo.display !== undefined && lbl.textContent !== nextInfo.display) {
   lbl.textContent = nextInfo.display;
  }
 } else if (nextInfo.display !== undefined && lbl.textContent !== nextInfo.display) {
  lbl.textContent = nextInfo.display;
 }
}

/**
 * Synkroniserar live-widgetchips (poll, status, pick, online, progress) in-place i en DOM-behållare
 * utan att återskapa DOM-noder, omgivande textnoder eller markörposition i fokuserad `[contenteditable]`.
 * @param {HTMLElement | ShadowRoot} containerEl
 * @param {{
 *  catalog?: unknown,
 *  getWidgetState?: ((id: string, now?: number) => Record<string, unknown> | null) | Record<string, Record<string, unknown>> | null,
 *  getRoomTimer?: ((id: string, now?: number) => Record<string, unknown> | null) | null,
 *  getRoomContext?: (() => Record<string, unknown>) | Record<string, unknown> | null,
 *  now?: (() => number) | number
 * }} [opts]
 */
export function syncLiveWidgetChipsInPlace(containerEl, {getWidgetState = null, getRoomTimer = null, getRoomContext = null, now = Date.now()} = {}) {
 if (!containerEl || typeof containerEl.querySelectorAll !== 'function') return 0;
 const currentNow = typeof now === 'function' ? now() : now;
 const chips = [...containerEl.querySelectorAll(LIVE_WIDGET_CHIP_SELECTOR)];
 let synced = 0;
 for (const node of chips) {
  const chipEl = /** @type {HTMLElement} */ (node);
  const raw = chipEl?.dataset?.chipRaw || chipEl?.getAttribute?.('data-chip-raw') || '';
  if (!raw) continue;
  const nextInfo = classifyTokenToChip(raw, {
   getWidgetState,
   getRoomTimer,
   getRoomContext,
   widgetScope: resolveChipWidgetScope(chipEl),
   now: currentNow
  });
  if (!nextInfo) continue;
  syncWidgetChipDom(chipEl, nextInfo);
  synced += 1;
 }
 return synced;
}

/**
 * Kopplar hovrings-/fokuskort, klicknavigering, visningslägen, widget-åtgärder och "Konvertera till text" till valfri container/shadowRoot.
 * @param {HTMLElement | ShadowRoot} rootEl
 * @param {{
 *  getCatalog?: (() => ChipCatalog) | null,
 *  canEdit?: ((el?: HTMLElement) => boolean) | boolean,
 *  allowPollVote?: ((el?: HTMLElement) => boolean) | boolean | null,
 *  getWidgetState?: ((id: string, now?: number) => Record<string, unknown> | null) | Record<string, Record<string, unknown>> | null,
 *  getRoomTimer?: ((id: string, now?: number) => Record<string, unknown> | null) | null,
 *  getRoomContext?: (() => Record<string, unknown>) | Record<string, unknown> | null,
 *  now?: (() => number) | number,
 *  preserveContextTokens?: boolean,
 *  resolveToken?: ((raw: string) => string) | null,
 *  hoverDelayMs?: number,
 *  hoverMaxSpeed?: number,
 *  onWidgetAction?: ((payload: Record<string, unknown> & { chipEl?: HTMLElement | null, id?: string, widgetId?: string, kind?: string, raw?: string, pageId?: string }) => unknown) | null,
 *  onConvertToText?: ((payload: { parentEditable?: HTMLElement | null, chipEl?: HTMLElement | null, raw?: string, plain?: string, occurrence?: number }) => unknown) | null,
 *  onUpdateToken?: ((payload: { parentEditable?: HTMLElement | null, chipEl?: HTMLElement | null, oldRaw?: string, newRaw?: string, occurrence?: number }) => unknown) | null,
 *  onNavigateRoom?: ((roomId: string) => unknown) | null,
 *  onOpenView?: ((payload: Record<string, unknown>) => unknown) | null,
 *  onPingPerson?: ((payload: Record<string, unknown>) => unknown) | null,
 *  onOpenEntity?: ((payload: { entityRef: string, raw?: string, titleText?: string, meta?: Record<string, unknown> | null }) => unknown) | null
 * }} [opts]
 */
export function bindConceptChipInteractions(
 rootEl,
 {
  getCatalog = null,
  canEdit = () => false,
  allowPollVote = null,
  getWidgetState = null,
  getRoomTimer = null,
  getRoomContext = null,
  now = () => Date.now(),
  preserveContextTokens = false,
  resolveToken = null,
  hoverDelayMs = 240,
  hoverMaxSpeed = 180,
  onWidgetAction = null,
  onConvertToText = null,
  onUpdateToken = null,
  onNavigateRoom = null,
  onOpenView = null,
  onPingPerson = null,
  onOpenEntity = null
 } = {}
) {
 if (!rootEl || typeof rootEl.addEventListener !== 'function') return () => {};
 const readNow = () => (typeof now === 'function' ? now() : now);
 let card = null;
 let activeChip = null;
 let hideTimer = null;

 const removeCard = () => {
  clearTimeout(hideTimer);
  hideTimer = null;
  card?.remove();
  card = null;
  activeChip = null;
 };

 const scheduleHide = () => {
  clearTimeout(hideTimer);
  if (activeChip && !activeChip.isConnected) {
   removeCard();
   return;
  }
  hideTimer = setTimeout(() => removeCard(), 200);
 };

 const applyInPlaceChipUpdate = (hostChip, parentEditable, newRaw, nextInfo, fallbackPlain) => {
  if (!hostChip || !parentEditable) return;
  if (hostChip.dataset) {
   hostChip.dataset.chipRaw = newRaw;
   hostChip.dataset.chipPlain = nextInfo?.plain || fallbackPlain || nextInfo?.display || newRaw;
   if (nextInfo?.liveClock) hostChip.dataset.liveClock = nextInfo.liveClock;
   else delete hostChip.dataset.liveClock;
   if (nextInfo?.liveKey) hostChip.dataset.liveKey = nextInfo.liveKey;
   else delete hostChip.dataset.liveKey;
  }
  const lbl = hostChip.querySelector?.('.c-chip-lbl');
  if (lbl && nextInfo?.display !== undefined) lbl.textContent = nextInfo.display;
  hostChip.classList?.toggle?.('c-chip-compact', Boolean(nextInfo?.compact));
  const hideAv = Boolean(nextInfo?.kind === 'person' && nextInfo?.hideAvatar && !nextInfo?.compact);
  hostChip.classList?.toggle?.('c-chip-no-av', hideAv);
  if (nextInfo?.kind === 'person') {
   const av = hostChip.querySelector?.('.c-chip-av');
   if (hideAv || nextInfo?.compact) {
    av?.remove?.();
   } else if (!av && typeof document?.createElement === 'function') {
    const nextAv = document.createElement('span');
    nextAv.className = 'c-chip-av';
    nextAv.setAttribute('aria-hidden', 'true');
    const nameStr = nextInfo?.meta?.displayName || nextInfo?.plain || nextInfo?.display || '';
    const parts = String(nameStr).replace(/^@+/, '').trim().split(/\s+/).filter(Boolean);
    nextAv.textContent = parts.length > 1 ? (parts[0][0] + parts[parts.length - 1][0]).toUpperCase() : (parts[0]?.slice(0, 2) || '?').toUpperCase();
    if (lbl?.parentNode === hostChip) hostChip.insertBefore?.(nextAv, lbl);
    else hostChip.prepend?.(nextAv);
   }
  }
  if (nextInfo?.compact && (nextInfo?.plain || fallbackPlain)) {
   const label = nextInfo.plain || fallbackPlain;
   hostChip.setAttribute?.('title', label);
   hostChip.setAttribute?.('aria-label', label);
  } else {
   hostChip.removeAttribute?.('title');
   hostChip.removeAttribute?.('aria-label');
  }
  parentEditable.dispatchEvent?.(new Event('input', {bubbles: true}));
 };

 const canVoteOnPoll = chipEl => {
  if (typeof allowPollVote === 'function') return Boolean(allowPollVote(chipEl));
  if (allowPollVote !== null && allowPollVote !== undefined) return Boolean(allowPollVote);
  const editable = typeof canEdit === 'function' ? Boolean(canEdit(chipEl)) : Boolean(canEdit);
  const ctx = resolveContextObject(getRoomContext);
  return editable || ctx?.allowGuestPoll !== false;
 };

 const invokeWidgetAction = (chipEl, payload) => {
  if (!onWidgetAction) return;
  const targetRaw = payload?.raw || chipEl?.dataset?.chipRaw || '';
  const targetKind = payload?.kind || chipEl?.dataset?.chipKind || '';
  const targetOcc = Number(chipEl?.dataset?.chipOcc || 0) || 0;
  const hostCellKey = chipEl?.closest?.('[data-key]')?.dataset?.key || '';
  const resolveTargetChip = () => {
   if (chipEl?.isConnected) return chipEl;
   const escKey = hostCellKey && typeof CSS?.escape === 'function' ? CSS.escape(hostCellKey) : hostCellKey;
   const scopeRoot = hostCellKey ? rootEl.querySelector?.(`[data-key="${escKey}"]`) || rootEl : rootEl;
   const candidates = /** @type {HTMLElement[]} */ ([...(scopeRoot?.querySelectorAll?.('.c-chip') || [])]);
   return (
    candidates.find(el => el.dataset?.chipRaw === targetRaw && Number(el.dataset?.chipOcc || 0) === targetOcc) ||
    candidates.find(el => el.dataset?.chipRaw === targetRaw) ||
    (targetKind ? candidates.find(el => el.dataset?.chipKind === targetKind) : null) ||
    null
   );
  };
  const res = onWidgetAction(payload);
  const refresh = () => {
   const targetChip = resolveTargetChip();
   if (!targetChip?.isConnected) return;
   const catalog = typeof getCatalog === 'function' ? getCatalog() : null;
   const nextInfo = classifyTokenToChip(targetChip.dataset?.chipRaw || '', {
    catalog,
    getWidgetState,
    getRoomTimer,
    getRoomContext,
    widgetScope: resolveChipWidgetScope(targetChip),
    now: readNow()
   });
   if (nextInfo) syncWidgetChipDom(targetChip, nextInfo);
   if (activeChip === chipEl || activeChip === targetChip || !activeChip?.isConnected) {
    activeChip = targetChip;
    showCardForChip(targetChip);
   }
  };
  if (res && typeof res === 'object' && 'then' in res && typeof res.then === 'function') {
   /** @type {Promise<unknown>} */ (res).then(refresh).catch(() => {});
  } else {
   refresh();
  }
 };

 const showCardForChip = chipEl => {
  clearTimeout(hideTimer);
  if (!chipEl || !chipEl.isConnected) {
   if (activeChip && !activeChip.isConnected) removeCard();
   return;
  }
  activeChip = chipEl;
  const hostEditable = /** @type {HTMLElement | null} */ (chipEl.closest?.('[contenteditable]') || null);
  const chipOccurrence = Number(chipEl.dataset?.chipOcc || 0) || 0;
  const catalog = typeof getCatalog === 'function' ? getCatalog() : null;
  const raw = chipEl.dataset.chipRaw || '';
  const plain = chipEl.dataset.chipPlain || chipEl.textContent || '';
  /** @type {ConceptChip} */
  const info = classifyTokenToChip(raw, {
   catalog,
   getWidgetState,
   getRoomTimer,
   getRoomContext,
   widgetScope: resolveChipWidgetScope(chipEl),
   now: readNow(),
   preserveContextTokens,
   resolveToken
  }) || {kind: chipEl.dataset.chipKind || 'person', raw, display: chipEl.textContent || '', plain};

  if (!card) {
   card = document.createElement('div');
   card.className = 'c-hover-card';
   card.setAttribute('role', 'dialog');
   const preventFocusSteal = ev => {
    ev.stopPropagation();
    if (!ev.target?.closest?.('input, textarea, select')) ev.preventDefault();
   };
   card.addEventListener('pointerdown', preventFocusSteal);
   card.addEventListener('mousedown', preventFocusSteal);
   card.addEventListener('click', ev => ev.stopPropagation());
   card.addEventListener('pointerenter', () => clearTimeout(hideTimer));
   card.addEventListener('pointerleave', scheduleHide);
   (rootEl.nodeType === 11 ? rootEl : rootEl.ownerDocument?.body || document.body).appendChild(card);
  }
  syncOverlayThemeMode(card, chipEl || rootEl);

  const editable = typeof canEdit === 'function' ? Boolean(canEdit(chipEl)) : Boolean(canEdit);
  const pollVotable = canVoteOnPoll(chipEl);
  const {headerBadge, titleText, metaLines, primaryBtn, viewsHtml, liveHeaderHtml} = buildHoverCardParts(info, {
   raw,
   plain,
   chipEl,
   editable,
   pollVotable,
   onUpdateToken,
   onWidgetAction,
   onOpenView,
   now: readNow()
  });

  const isFormulaToken = raw.startsWith('{{') && raw.endsWith('}}');
  const editFormulaBtn =
   editable && onUpdateToken && isFormulaToken ? `<button type="button" class="c-hc-btn" data-hc-formula-open="1">Ändra formel</button>` : '';
  const pingBtn = info.kind === 'person' && onPingPerson ? `<button type="button" class="c-hc-btn primary" data-hc-ping-open="1">💬 Skicka notis</button>` : '';
  const convertBtn = editable && onConvertToText ? `<button type="button" class="c-hc-btn" data-hc-convert="1">Konvertera till text</button>` : '';

  card.classList.toggle('c-hover-card--live', Boolean(liveHeaderHtml || info.kind === 'person' || info.kind === 'link' || info.kind === 'stream'));
  card.innerHTML = `
   <div class="c-hc-head"><span>${escHtml(headerBadge)}</span></div>
   ${liveHeaderHtml || `<div class="c-hc-title">${escHtml(titleText)}</div>`}
   ${metaLines.map(line => (line.startsWith('<img ') || line.startsWith('<div class="c-hc-qr-box">') ? line : `<div class="c-hc-meta">${escHtml(line)}</div>`)).join('')}
   ${viewsHtml}
   ${primaryBtn || pingBtn || editFormulaBtn || convertBtn ? `<div class="c-hc-actions">${primaryBtn}${pingBtn}${editFormulaBtn}${convertBtn}</div>` : ''}
   ${
    info.kind === 'person' && onPingPerson
     ? `<form class="c-hc-ping-form" data-hc-ping-form="1" hidden><input type="text" class="c-hc-ping-input" data-hc-ping-input="1" placeholder="Notis till ${escHtml(titleText)}…"><button type="submit" class="c-hc-btn primary">Skicka</button></form>`
     : ''
   }
   ${
    editable && onUpdateToken && isFormulaToken
     ? `<form class="c-hc-formula-form" data-hc-formula-form="1" hidden><input type="text" class="c-hc-ping-input" data-hc-formula-input="1" value="${escHtml(raw.slice(2, -2).trim())}" placeholder="t.ex. 10 + 10 eller sum(...)"><button type="submit" class="c-hc-btn primary">Spara</button></form>`
     : ''
   }
   ${
    info.kind === 'timer' && editable && onWidgetAction
     ? `<form class="c-hc-timer-form" data-hc-timer-form="1"><input type="text" class="c-hc-ping-input c-hc-timer-spec" data-hc-timer-spec="1" value="${escHtml(info.spec || (info.specInfo?.durationMs ? `${Math.max(1, Math.round(info.specInfo.durationMs / 60000))}m` : '5m'))}" placeholder="Tid (5m, 90s, 14:30)" aria-label="Timerns tid"><input type="text" class="c-hc-ping-input c-hc-timer-lbl" data-hc-timer-lbl="1" value="${escHtml(info.meta?.state?.label ?? info.specInfo?.label ?? '')}" placeholder="Etikett (valfri)" aria-label="Timerns etikett"><button type="submit" class="c-hc-btn primary">Uppdatera</button></form>`
     : ''
   }`;

  const rect = chipEl.getBoundingClientRect();
  const vw = globalThis.innerWidth || 1200;
  const vh = globalThis.innerHeight || 800;
  card.style.left = `${Math.round(Math.max(8, Math.min(vw - 296, rect.left)))}px`;
  card.style.top = `${Math.round(Math.max(8, Math.min(vh - 190, rect.bottom + 6)))}px`;

  wireHoverCardListeners(card, {
   rootEl,
   getActiveChip: () => activeChip,
   hostEditable,
   chipOccurrence,
   raw,
   plain,
   titleText,
   info,
   catalog,
   getWidgetState,
   getRoomTimer,
   getRoomContext,
   readNow,
   applyInPlaceChipUpdate,
   invokeWidgetAction,
   showCardForChip,
   removeCard,
   onUpdateToken,
   onNavigateRoom,
   onOpenView,
   onConvertToText,
   onPingPerson,
   onOpenEntity
  });
 };

 const hoverIntent = createHoverIntent({
  delayMs: hoverDelayMs,
  maxSpeedPxPerSec: hoverMaxSpeed,
  onIntent: chipEl => {
   if (chipEl?.isConnected) showCardForChip(chipEl);
  }
 });

 const {onPointerDown, onPointerOver, onPointerMove, onPointerOut, onClick} = createContainerEventHandlers({
  getActiveChip: () => activeChip,
  getCard: () => card,
  clearHideTimer: () => clearTimeout(hideTimer),
  scheduleHide,
  removeCard,
  hoverIntent,
  canVoteOnPoll,
  onWidgetAction,
  getCatalog,
  getWidgetState,
  getRoomTimer,
  getRoomContext,
  resolveChipWidgetScope,
  readNow,
  invokeWidgetAction,
  showCardForChip,
  onNavigateRoom
 });

 const doc = rootEl.ownerDocument || (typeof document !== 'undefined' ? document : null);
 const onDocCheckDetached = () => {
  if (activeChip && !activeChip.isConnected) removeCard();
 };

 rootEl.addEventListener('pointerdown', onPointerDown);
 rootEl.addEventListener('pointerover', onPointerOver);
 rootEl.addEventListener('pointermove', onPointerMove, {passive: true});
 rootEl.addEventListener('pointerout', onPointerOut);
 rootEl.addEventListener('click', onClick);
 if (doc && typeof doc.addEventListener === 'function') {
  doc.addEventListener('pointermove', onDocCheckDetached);
  doc.addEventListener('click', onDocCheckDetached);
 }

 return () => {
  hoverIntent.destroy();
  removeCard();
  rootEl.removeEventListener('pointerdown', onPointerDown);
  rootEl.removeEventListener('pointerover', onPointerOver);
  rootEl.removeEventListener('pointermove', onPointerMove);
  rootEl.removeEventListener('pointerout', onPointerOut);
  rootEl.removeEventListener('click', onClick);
  if (doc && typeof doc.removeEventListener === 'function') {
   doc.removeEventListener('pointermove', onDocCheckDetached);
   doc.removeEventListener('click', onDocCheckDetached);
  }
 };
}
