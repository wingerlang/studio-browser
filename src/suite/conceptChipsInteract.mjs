// Händelsekoppling för Concept-chip-hovringskort.

import {parseTimerEditSpec} from './liveWidgets.mjs';
import {openShareQrModal} from './share.mjs';
import {setClockChipViewMode, setPersonChipViewMode, togglePersonChipAvatar} from './conceptChipsTokens.mjs';
import {classifyTokenToChip} from './conceptChipsClassify.mjs';

/** @typedef {import('./conceptChipsTokens.mjs').ConceptChip} ConceptChip */
/** @typedef {import('./conceptChipsTokens.mjs').ChipCatalog} ChipCatalog */

/**
 * Kopplar klick- och formulärhändelser inne i hovringskortet.
 * @param {HTMLElement} card
 * @param {{
 *  rootEl: HTMLElement | ShadowRoot,
 *  getActiveChip: () => HTMLElement | null,
 *  hostEditable: HTMLElement | null,
 *  chipOccurrence: number,
 *  raw: string,
 *  plain: string,
 *  titleText: string,
 *  info: ConceptChip,
 *  catalog: ChipCatalog,
 *  getWidgetState: ((id: string, now?: number) => Record<string, unknown> | null) | Record<string, Record<string, unknown>> | null,
 *  getRoomTimer: ((id: string, now?: number) => Record<string, unknown> | null) | null,
 *  getRoomContext: (() => Record<string, unknown>) | Record<string, unknown> | null,
 *  readNow: () => number,
 *  applyInPlaceChipUpdate: (hostChip: HTMLElement, parentEditable: HTMLElement | null, newRaw: string, nextInfo: ConceptChip, fallbackPlain: string) => void,
 *  invokeWidgetAction: (chipEl: HTMLElement | null, payload: Record<string, unknown>) => void,
 *  showCardForChip: (chipEl: HTMLElement) => void,
 *  removeCard: () => void,
 *  onUpdateToken?: ((payload: Record<string, unknown>) => unknown) | null,
 *  onNavigateRoom?: ((roomId: string) => unknown) | null,
 *  onOpenView?: ((payload: Record<string, unknown>) => unknown) | null,
 *  onConvertToText?: ((payload: Record<string, unknown>) => unknown) | null,
 *  onPingPerson?: ((payload: Record<string, unknown>) => unknown) | null,
 *  onOpenEntity?: ((payload: Record<string, unknown>) => unknown) | null
 * }} ctx
 */
export function wireHoverCardListeners(card, ctx) {
 const {
  rootEl,
  getActiveChip,
  hostEditable,
  chipOccurrence,
  plain,
  titleText,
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
 } = ctx;
 let raw = ctx.raw;
 let info = ctx.info;

 const getParentEditable = hostChip =>
  /** @type {HTMLElement | null} */ ((hostChip?.isConnected ? hostChip.closest?.('[contenteditable]') : null) || hostEditable || null);

 card.querySelectorAll('[data-hc-person-view]').forEach(btn => {
  btn.addEventListener('click', ev => {
   ev.preventDefault();
   ev.stopPropagation();
   const nextView = /** @type {HTMLElement} */ (ev.currentTarget).dataset.hcPersonView;
   const hostChip = getActiveChip();
   const parentEditable = getParentEditable(hostChip);
   const newRaw = setPersonChipViewMode(raw, nextView, {catalog});
   const nextInfo = classifyTokenToChip(newRaw, {catalog}) || info;
   if (hostChip?.isConnected) applyInPlaceChipUpdate(hostChip, parentEditable, newRaw, nextInfo, plain);
   onUpdateToken?.({chipEl: hostChip, parentEditable, oldRaw: raw, newRaw, viewMode: nextView, occurrence: chipOccurrence});
   if (hostChip?.isConnected && parentEditable) showCardForChip(hostChip);
   else removeCard();
  });
 });

 card.querySelectorAll('[data-hc-person-avatar]').forEach(btn => {
  btn.addEventListener('click', ev => {
   ev.preventDefault();
   ev.stopPropagation();
   const hostChip = getActiveChip();
   const parentEditable = getParentEditable(hostChip);
   const newRaw = togglePersonChipAvatar(raw, {catalog});
   const nextInfo = classifyTokenToChip(newRaw, {catalog}) || info;
   if (hostChip?.isConnected) applyInPlaceChipUpdate(hostChip, parentEditable, newRaw, nextInfo, plain);
   onUpdateToken?.({chipEl: hostChip, parentEditable, oldRaw: raw, newRaw, hideAvatar: Boolean(nextInfo.hideAvatar), occurrence: chipOccurrence});
   if (hostChip?.isConnected && parentEditable) showCardForChip(hostChip);
   else removeCard();
  });
 });

 card.querySelectorAll('[data-hc-clock-mode]').forEach(btn => {
  btn.addEventListener('click', ev => {
   ev.preventDefault();
   ev.stopPropagation();
   const targetMode = /** @type {HTMLElement} */ (ev.currentTarget).dataset.hcClockMode;
   const hostChip = getActiveChip();
   const parentEditable = getParentEditable(hostChip);
   const newRaw = setClockChipViewMode(raw, targetMode);
   const nextInfo = classifyTokenToChip(newRaw, {catalog}) || info;
   if (hostChip?.isConnected) applyInPlaceChipUpdate(hostChip, parentEditable, newRaw, nextInfo, nextInfo.display);
   onUpdateToken?.({chipEl: hostChip, parentEditable, oldRaw: raw, newRaw, clockMode: targetMode, occurrence: chipOccurrence});
   if (hostChip?.isConnected && parentEditable) showCardForChip(hostChip);
   else removeCard();
  });
 });

 card.querySelectorAll('[data-hc-timer-action]').forEach(btn => {
  btn.addEventListener('click', ev => {
   ev.preventDefault();
   ev.stopPropagation();
   const curEl = /** @type {HTMLElement} */ (ev.currentTarget);
   const action = curEl.dataset.hcTimerAction;
   const deltaMs = curEl.dataset.deltaMs ? Number(curEl.dataset.deltaMs) : undefined;
   const hostChip = getActiveChip();
   invokeWidgetAction(hostChip, {
    kind: 'timer',
    action,
    id: info.id,
    ...(deltaMs !== undefined ? {deltaMs} : {}),
    durationMs: info.specInfo?.durationMs,
    spec: info.spec,
    label: info.specInfo?.label,
    raw,
    chipEl: hostChip,
    parentEditable: getParentEditable(hostChip),
    occurrence: chipOccurrence
   });
  });
 });

 const applyTimerEdit = (specInputRaw, labelInputRaw) => {
  const parsed = parseTimerEditSpec(specInputRaw, readNow());
  if (!parsed) return;
  const hostChip = getActiveChip();
  const parentEditable = getParentEditable(hostChip);
  const cleanSpec = String(parsed.specText || specInputRaw)
   .replace(/[|\]]/g, '')
   .trim();
  const nextLabel = String(labelInputRaw !== undefined ? labelInputRaw : parsed.label || '')
   .replace(/[|\]]/g, '')
   .trim();
  let updatedRaw = raw;
  let targetId = info.id;
  if (!info.isRoomTimer && info.id) {
   updatedRaw = raw.startsWith('{{')
    ? nextLabel
     ? `{{timer:${cleanSpec}; ${nextLabel}}}`
     : `{{timer:${cleanSpec}}}`
    : nextLabel
      ? `[[timer:${info.id}|${cleanSpec}|${nextLabel}]]`
      : `[[timer:${info.id}|${cleanSpec}]]`;
   if (hostChip?.isConnected && onUpdateToken && updatedRaw !== raw) {
    const nextInfo = classifyTokenToChip(updatedRaw, {catalog, getWidgetState, getRoomTimer, getRoomContext, now: readNow()}) || info;
    targetId = nextInfo.id || info.id;
    applyInPlaceChipUpdate(hostChip, parentEditable, updatedRaw, nextInfo, nextInfo.display);
    onUpdateToken({chipEl: hostChip, parentEditable, oldRaw: raw, newRaw: updatedRaw, occurrence: chipOccurrence});
    raw = updatedRaw;
    info = nextInfo;
   }
  }
  invokeWidgetAction(hostChip, {
   kind: 'timer',
   action: 'set',
   id: targetId,
   spec: cleanSpec,
   durationMs: parsed.durationMs,
   label: nextLabel,
   keepRunning: Boolean(info.running),
   raw: updatedRaw,
   chipEl: hostChip,
   parentEditable,
   occurrence: chipOccurrence
  });
  if (hostChip?.isConnected) showCardForChip(hostChip);
 };

 card.querySelectorAll('[data-hc-timer-preset]').forEach(btn => {
  btn.addEventListener('click', ev => {
   ev.preventDefault();
   ev.stopPropagation();
   const specInput = /** @type {HTMLElement} */ (ev.currentTarget).dataset.hcTimerPreset || '5m';
   const lblEl = /** @type {HTMLInputElement | null} */ (card.querySelector('[data-hc-timer-lbl]'));
   applyTimerEdit(specInput, lblEl?.value ?? info.specInfo?.label ?? '');
  });
 });

 card.querySelector('[data-hc-timer-form]')?.addEventListener('submit', ev => {
  ev.preventDefault();
  ev.stopPropagation();
  const form = /** @type {HTMLElement} */ (ev.currentTarget);
  const specVal = /** @type {HTMLInputElement | null} */ (form.querySelector('[data-hc-timer-spec]'))?.value?.trim() || '';
  const lblVal = /** @type {HTMLInputElement | null} */ (form.querySelector('[data-hc-timer-lbl]'))?.value ?? '';
  applyTimerEdit(specVal, lblVal);
 });

 card.querySelectorAll('[data-hc-status-set]').forEach(btn => {
  btn.addEventListener('click', ev => {
   ev.preventDefault();
   ev.stopPropagation();
   const hostChip = getActiveChip();
   invokeWidgetAction(hostChip, {
    kind: 'status',
    action: 'set',
    id: info.id,
    state: /** @type {HTMLElement} */ (ev.currentTarget).dataset.hcStatusSet,
    raw,
    chipEl: hostChip,
    parentEditable: getParentEditable(hostChip),
    occurrence: chipOccurrence
   });
  });
 });

 card.querySelectorAll('[data-hc-poll-vote]').forEach(btn => {
  btn.addEventListener('click', ev => {
   ev.preventDefault();
   ev.stopPropagation();
   const hostChip = getActiveChip();
   invokeWidgetAction(hostChip, {
    kind: 'poll',
    action: 'vote',
    id: info.id,
    optionIdx: Number(/** @type {HTMLElement} */ (ev.currentTarget).dataset.hcPollVote),
    optionCount: info.options?.length || 2,
    raw,
    chipEl: hostChip,
    parentEditable: getParentEditable(hostChip),
    occurrence: chipOccurrence
   });
  });
 });

 card.querySelector('[data-hc-pick-roll]')?.addEventListener('click', ev => {
  ev.preventDefault();
  ev.stopPropagation();
  const hostChip = getActiveChip();
  invokeWidgetAction(hostChip, {
   kind: 'pick',
   action: 'roll',
   id: info.id,
   mode: info.mode,
   raw,
   chipEl: hostChip,
   parentEditable: getParentEditable(hostChip),
   occurrence: chipOccurrence
  });
 });

 card.querySelector('[data-hc-dice-roll]')?.addEventListener('click', ev => {
  ev.preventDefault();
  ev.stopPropagation();
  const hostChip = getActiveChip();
  if (hostChip?.classList) {
   hostChip.classList.remove('is-rolling');
   hostChip.classList.add('is-rolling');
   setTimeout(() => hostChip.classList?.remove('is-rolling'), 240);
  }
  invokeWidgetAction(hostChip, {
   kind: 'dice',
   action: 'roll',
   id: info.id,
   count: info.count,
   sides: info.sides,
   raw,
   chipEl: hostChip,
   parentEditable: getParentEditable(hostChip),
   occurrence: chipOccurrence
  });
 });

 card.querySelectorAll('[data-hc-wf-act]').forEach(btn => {
  btn.addEventListener('click', ev => {
   ev.preventDefault();
   ev.stopPropagation();
   const curEl = /** @type {HTMLElement} */ (ev.currentTarget);
   const action = curEl.dataset.hcWfAct;
   const val = curEl.dataset.hcWfVal;
   const hostChip = getActiveChip();
   const extra = {};
   if (info.kind === 'rating' && val !== undefined) extra.score = Number(val);
   else if (info.kind === 'rag' && val !== undefined) extra.level = Number(val);
   else if (info.kind === 'decision' && val !== undefined) extra.status = val;
   if (info.kind === 'wheel' && Array.isArray(info.options)) extra.options = info.options;
   if (info.kind === 'counter' && info.step) extra.step = info.step;
   invokeWidgetAction(hostChip, {
    kind: info.kind,
    action,
    id: info.id,
    ...extra,
    raw,
    chipEl: hostChip,
    parentEditable: getParentEditable(hostChip),
    occurrence: chipOccurrence
   });
  });
 });

 card.querySelector('[data-hc-qr-open]')?.addEventListener('click', ev => {
  ev.preventDefault();
  ev.stopPropagation();
  const hostMount = rootEl.nodeType === 11 ? rootEl : rootEl.ownerDocument?.body || document.body;
  removeCard();
  openShareQrModal(hostMount, {title: `QR · ${info.meta?.label || 'Skanna för att gå med'}`, joinUrl: info.safeTarget, themeSourceEl: rootEl});
 });

 card.querySelector('[data-hc-formula-open]')?.addEventListener('click', ev => {
  ev.preventDefault();
  ev.stopPropagation();
  const form = /** @type {HTMLElement | null} */ (card.querySelector('[data-hc-formula-form]'));
  if (!form) return;
  form.hidden = false;
  const inp = /** @type {HTMLInputElement | null} */ (form.querySelector('[data-hc-formula-input]'));
  inp?.focus();
  inp?.select?.();
 });

 card.querySelector('[data-hc-formula-form]')?.addEventListener('submit', ev => {
  ev.preventDefault();
  ev.stopPropagation();
  const inp = /** @type {HTMLInputElement | null} */ (/** @type {HTMLElement} */ (ev.currentTarget).querySelector('[data-hc-formula-input]'));
  const expr = inp?.value?.trim() || '';
  if (!expr) return;
  const newRaw = expr.startsWith('{{') && expr.endsWith('}}') ? expr : `{{ ${expr} }}`;
  const hostChip = getActiveChip();
  const parentEditable = getParentEditable(hostChip);
  const nextInfo = classifyTokenToChip(newRaw, {catalog}) || info;
  if (hostChip?.isConnected) applyInPlaceChipUpdate(hostChip, parentEditable, newRaw, nextInfo, nextInfo.display);
  removeCard();
  onUpdateToken?.({chipEl: hostChip, parentEditable, oldRaw: raw, newRaw, occurrence: chipOccurrence});
 });

 card.querySelector('[data-hc-nav]')?.addEventListener('click', ev => {
  ev.preventDefault();
  ev.stopPropagation();
  const rid = /** @type {HTMLElement} */ (ev.currentTarget).dataset.hcNav;
  removeCard();
  if (rid) onNavigateRoom?.(rid);
 });
 card.querySelector('[data-hc-view]')?.addEventListener('click', ev => {
  ev.preventDefault();
  ev.stopPropagation();
  const view = /** @type {HTMLElement} */ (ev.currentTarget).dataset.hcView;
  removeCard();
  if (view) onOpenView?.({view});
 });
 card.querySelector('[data-hc-entity]')?.addEventListener('click', ev => {
  ev.preventDefault();
  ev.stopPropagation();
  const entityRef = /** @type {HTMLElement} */ (ev.currentTarget).dataset.hcEntity;
  const hostChip = getActiveChip();
  removeCard();
  if (!entityRef) return;
  const dispatchHost = ('host' in rootEl ? rootEl.host : null) || hostChip || rootEl;
  dispatchHost?.dispatchEvent?.(new CustomEvent('concept-open-entity', {bubbles: true, composed: true, detail: {entityRef, raw, titleText}}));
  onOpenEntity?.({entityRef, raw, titleText, meta: info.meta || null});
 });
 card.querySelector('[data-hc-stream-refresh]')?.addEventListener('click', ev => {
  ev.preventDefault();
  ev.stopPropagation();
  const streamId = /** @type {HTMLElement} */ (ev.currentTarget).dataset.hcStreamRefresh;
  const hostChip = getActiveChip();
  removeCard();
  const dispatchHost = ('host' in rootEl ? rootEl.host : null) || hostChip || rootEl;
  dispatchHost?.dispatchEvent?.(new CustomEvent('concept-stream-refresh', {bubbles: true, composed: true, detail: {streamId, slug: info.slug || ''}}));
 });
 card.querySelector('[data-hc-convert]')?.addEventListener('click', ev => {
  ev.preventDefault();
  ev.stopPropagation();
  const hostChip = getActiveChip();
  const parentEditable = getParentEditable(hostChip);
  const targetRaw = raw;
  const targetPlain = hostChip?.dataset?.chipPlain || plain;
  const isConnected = Boolean(hostChip?.isConnected);
  removeCard();
  if (isConnected && hostChip && parentEditable) {
   hostChip.replaceWith(document.createTextNode(targetPlain));
   parentEditable.dispatchEvent(new Event('input', {bubbles: true}));
  }
  onConvertToText?.({chipEl: hostChip, parentEditable, raw: targetRaw, plain: targetPlain, occurrence: chipOccurrence});
 });
 card.querySelector('[data-hc-ping-open]')?.addEventListener('click', ev => {
  ev.preventDefault();
  ev.stopPropagation();
  const form = /** @type {HTMLElement | null} */ (card.querySelector('[data-hc-ping-form]'));
  if (!form) return;
  form.hidden = false;
  /** @type {HTMLInputElement | null} */ (form.querySelector('[data-hc-ping-input]'))?.focus();
 });
 card.querySelector('[data-hc-ping-form]')?.addEventListener('submit', ev => {
  ev.preventDefault();
  ev.stopPropagation();
  const inp = /** @type {HTMLInputElement | null} */ (/** @type {HTMLElement} */ (ev.currentTarget).querySelector('[data-hc-ping-input]'));
  const msg = inp?.value?.trim() || '';
  if (!msg) return;
  const personMeta = info.meta || {};
  const payload = {targetUserId: personMeta.id || null, targetHandle: raw, targetName: titleText, message: msg};
  removeCard();
  onPingPerson?.(payload);
 });
}
