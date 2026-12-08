// Hovringskortsbygge och containerhändelser för Concept-chips (utan .innerHTML-tilldelning).

import {translateSwedishRoleLabel} from '../core/entityIdentity.mjs';
import {STATUS_STATES, buildWorkflowHoverCardParts} from './liveWidgets.mjs';
import {formatSwedishTenure, personInitials, resolvePersonRingColor, sanitizeAvatarUrl} from './entityPersonCardRenderer.mjs';
import {escHtml, formatRelativeTimeSv} from './tokens.mjs';
import {PERSON_CHIP_VIEWS, PERSON_CHIP_VIEW_LABELS, parseEntraBracketToken, setClockChipViewMode} from './conceptChipsTokens.mjs';
import {classifyTokenToChip} from './conceptChipsClassify.mjs';

/** @typedef {import('./conceptChipsTokens.mjs').ConceptChip} ConceptChip */
/** @typedef {import('./conceptChipsTokens.mjs').ChipCatalog} ChipCatalog */

/**
 * Skapar klick-, pek- och hovringslyssnare för chip-behållaren.
 * @param {{
 *  getActiveChip: () => HTMLElement | null,
 *  getCard: () => HTMLElement | null,
 *  clearHideTimer: () => void,
 *  scheduleHide: () => void,
 *  removeCard: () => void,
 *  hoverIntent: { enter: (el: HTMLElement, x: number, y: number) => void, move: (el: HTMLElement, x: number, y: number) => void, leave: (el: HTMLElement) => void, cancel: () => void },
 *  canVoteOnPoll: (chipEl: HTMLElement) => boolean,
 *  onWidgetAction: ((payload: Record<string, unknown>) => unknown) | null,
 *  getCatalog: (() => ChipCatalog) | null,
 *  getWidgetState: ((id: string, now?: number) => Record<string, unknown> | null) | Record<string, Record<string, unknown>> | null,
 *  getRoomTimer: ((id: string, now?: number) => Record<string, unknown> | null) | null,
 *  getRoomContext: (() => Record<string, unknown>) | Record<string, unknown> | null,
 *  resolveChipWidgetScope: (chipEl: HTMLElement) => string,
 *  readNow: () => number,
 *  invokeWidgetAction: (chipEl: HTMLElement | null, payload: Record<string, unknown>) => void,
 *  showCardForChip: (chipEl: HTMLElement) => void,
 *  onNavigateRoom: ((roomId: string) => unknown) | null
 * }} ctx
 */
export function createContainerEventHandlers(ctx) {
 const {
  getActiveChip,
  getCard,
  clearHideTimer,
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
 } = ctx;

 const findMatching = (e, matcher) => {
  const path = typeof e.composedPath === 'function' ? e.composedPath() : [e.target];
  for (const node of path) {
   if (node?.nodeType === 1 && matcher(node)) return node;
  }
  return null;
 };
 const findChip = e => findMatching(e, n => n.classList?.contains('c-chip')) || e.target?.closest?.('.c-chip') || null;
 const findPollOptBtn = e =>
  findMatching(e, n => n.classList?.contains('c-poll-opt') || n.dataset?.pollOpt !== undefined) || e.target?.closest?.('[data-poll-opt]') || null;
 const findDiceBtn = e =>
  findMatching(e, n => n.classList?.contains('c-dice-btn') || n.dataset?.diceRoll !== undefined) || e.target?.closest?.('[data-dice-roll]') || null;

 const onPointerDown = e => {
  if (findPollOptBtn(e) || findDiceBtn(e)) e.preventDefault();
 };
 const onPointerOver = e => {
  const activeChip = getActiveChip();
  if (activeChip && !activeChip.isConnected) removeCard();
  const chipEl = findChip(e);
  if (!chipEl) return;
  if (chipEl === getActiveChip() && getCard()) {
   clearHideTimer();
   return;
  }
  hoverIntent.enter(chipEl, e.clientX, e.clientY);
 };
 const onPointerMove = e => {
  const chipEl = findChip(e);
  if (chipEl) hoverIntent.move(chipEl, e.clientX, e.clientY);
  else hoverIntent.cancel();
 };
 const onPointerOut = e => {
  const activeChip = getActiveChip();
  if (activeChip && !activeChip.isConnected) {
   removeCard();
   return;
  }
  const chipEl = findChip(e);
  if (chipEl) hoverIntent.leave(chipEl);
  if (chipEl && chipEl === activeChip) scheduleHide();
 };
 const onClick = e => {
  hoverIntent.cancel();
  if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey) return;
  if (e.target?.closest?.('[data-lp-slider]')) return;
  const chipEl = findChip(e);
  if (!chipEl) return;
  const pollBtn = findPollOptBtn(e);
  if (pollBtn && chipEl.dataset.chipKind === 'poll') {
   e.preventDefault();
   e.stopPropagation();
   if (canVoteOnPoll(chipEl) && onWidgetAction) {
    const raw = chipEl.dataset.chipRaw || '';
    const catalog = typeof getCatalog === 'function' ? getCatalog() : null;
    const info = classifyTokenToChip(raw, {catalog, getWidgetState, getRoomTimer, getRoomContext, now: readNow()});
    const optionIdx = Number(pollBtn.dataset?.pollOpt ?? pollBtn.getAttribute?.('data-poll-opt'));
    if (info && Number.isInteger(optionIdx)) {
     invokeWidgetAction(chipEl, {
      kind: 'poll',
      action: 'vote',
      id: info.id,
      optionIdx,
      optionCount: info.options?.length || 2,
      raw,
      chipEl,
      parentEditable: chipEl.closest?.('[contenteditable]') || null,
      occurrence: Number(chipEl.dataset?.chipOcc || 0) || 0
     });
     return;
    }
   }
   showCardForChip(chipEl);
   return;
  }
  if (chipEl.dataset.chipKind === 'dice') {
   e.preventDefault();
   e.stopPropagation();
   if (canVoteOnPoll(chipEl) && onWidgetAction) {
    const raw = chipEl.dataset.chipRaw || '';
    const catalog = typeof getCatalog === 'function' ? getCatalog() : null;
    const info = classifyTokenToChip(raw, {
     catalog,
     getWidgetState,
     getRoomTimer,
     getRoomContext,
     widgetScope: resolveChipWidgetScope(chipEl),
     now: readNow()
    });
    if (info) {
     chipEl.classList?.remove('is-rolling');
     chipEl.classList?.add('is-rolling');
     setTimeout(() => chipEl.classList?.remove('is-rolling'), 240);
     invokeWidgetAction(chipEl, {
      kind: 'dice',
      action: 'roll',
      id: info.id,
      count: info.count,
      sides: info.sides,
      raw,
      chipEl,
      parentEditable: chipEl.closest?.('[contenteditable]') || null,
      occurrence: Number(chipEl.dataset?.chipOcc || 0) || 0
     });
     return;
    }
   }
   showCardForChip(chipEl);
   return;
  }
  if (chipEl.dataset.chipKind === 'link') {
   const m = String(chipEl.dataset.chipRaw || '').match(/^\[\[link:[^:\]]+:([^|\]]+)/i);
   if (m?.[1] && !chipEl.closest?.('[contenteditable]')) {
    e.preventDefault();
    e.stopPropagation();
    removeCard();
    onNavigateRoom?.(m[1]);
    return;
   }
  }
  if (chipEl.closest?.('[contenteditable]')) e.stopPropagation();
  showCardForChip(chipEl);
 };

 return {onPointerDown, onPointerOver, onPointerMove, onPointerOut, onClick};
}

/**
 * Bygger innehållsdelar för ett chips hovringskort.
 * @param {ConceptChip} info
 * @param {{
 *  raw: string,
 *  plain: string,
 *  chipEl: HTMLElement,
 *  editable: boolean,
 *  pollVotable: boolean,
 *  onUpdateToken?: ((payload: Record<string, unknown>) => unknown) | null,
 *  onWidgetAction?: ((payload: Record<string, unknown>) => unknown) | null,
 *  onOpenView?: ((payload: Record<string, unknown>) => unknown) | null,
 *  now?: number
 * }} opts
 */
export function buildHoverCardParts(
 info,
 {raw, plain, chipEl, editable, pollVotable, onUpdateToken = null, onWidgetAction = null, onOpenView = null, now = Date.now()}
) {
 let headerBadge = 'CONCEPT';
 let titleText = info.display || plain;
 /** @type {string[]} */
 const metaLines = [];
 let primaryBtn = '';
 let viewsHtml = '';
 let liveHeaderHtml = '';

 if (info.kind === 'person') {
  headerBadge = 'LIVE-KORT · KOLLEGA';
  const p = info.meta || {};
  titleText = p.displayName || info.plain || info.display;
  const rawRole = p.roleTitle || p.roleLabel || p.role || p.jobTitle || '';
  const roleLabel = translateSwedishRoleLabel(rawRole) || rawRole || '';
  const email = String(p.mail || p.email || '').trim();
  const safeEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : '';
  const office = String(p.officeName || p.office || p.officeLocation || '').trim();
  const tenure = p.tenureLabel ? String(p.tenureLabel).trim() : p.hiredAt ? formatSwedishTenure(p.hiredAt, now) : '';
  const ringClr = resolvePersonRingColor(p);
  const avatarUrl = sanitizeAvatarUrl(p.avatarUrl || p.avatar || p.photoUrl || '');
  const initials = personInitials(titleText, 3) || '?';
  const subParts = [roleLabel, p.department && p.department !== office ? p.department : '', office].filter(Boolean);
  liveHeaderHtml = `<div class="c-hc-person-head">
   <span class="c-hc-avatar" style="--c-hc-ring:${escHtml(ringClr)}">
    ${avatarUrl ? `<img class="c-hc-avatar-img" src="${escHtml(avatarUrl)}" alt="">` : ''}
    <span class="c-hc-avatar-init">${escHtml(initials)}</span>
   </span>
   <div class="c-hc-person-meta">
    <div class="c-hc-person-name">${escHtml(titleText)}</div>
    ${subParts.length ? `<div class="c-hc-person-sub">${escHtml(subParts.join(' · '))}</div>` : ''}
    ${safeEmail ? `<a class="c-hc-mail-link" href="mailto:${escHtml(safeEmail)}">${escHtml(safeEmail)}</a>` : ''}
   </div>
  </div>`;
  if (tenure) metaLines.push(`Anställning: ${tenure}`);
  const backlinkCount = typeof info.backlinkCount === 'number' ? info.backlinkCount : typeof p.backlinkCount === 'number' ? p.backlinkCount : 0;
  if (backlinkCount > 0) metaLines.push(`${backlinkCount} ${backlinkCount === 1 ? 'omnämnande' : 'omnämnanden'} i arbetsytan`);
  const parsedPersonRef = parseEntraBracketToken(raw);
  const entityId = String(p.id || info.id || parsedPersonRef?.id || '').trim();
  const entityBtn = entityId
   ? `<button type="button" class="c-hc-btn primary" data-hc-entity="${escHtml(entityId.startsWith('person:') ? entityId : `person:${entityId}`)}">Öppna profil →</button>`
   : '';
  const mailBtn = safeEmail ? `<a class="c-hc-btn" href="mailto:${escHtml(safeEmail)}">✉ Mejl</a>` : '';
  primaryBtn = `${entityBtn}${mailBtn}`;
  if (
   editable &&
   onUpdateToken &&
   !info.prop &&
   (raw.startsWith('[[ref:entra:') || p.id || raw.startsWith('[@') || raw.startsWith('{{@') || raw.startsWith('@'))
  ) {
   const activeView = info.view || 'handle';
   const hideAv = Boolean(info.hideAvatar && activeView !== 'avatar');
   viewsHtml = `<div class="c-hc-views" role="group" aria-label="Visningsläge">${PERSON_CHIP_VIEWS.map(
    v =>
     `<button type="button" class="c-hc-view-btn${v === activeView ? ' is-active' : ''}" data-hc-person-view="${v}" aria-pressed="${v === activeView ? 'true' : 'false'}">${escHtml(PERSON_CHIP_VIEW_LABELS[v])}</button>`
   ).join(
    ''
   )}<button type="button" class="c-hc-view-btn${hideAv ? ' is-active' : ''}" data-hc-person-avatar="toggle" aria-pressed="${hideAv ? 'true' : 'false'}" title="Visa eller dölj initialer bredvid namnet">Utan initialer</button></div>`;
  }
 } else if (info.kind === 'link') {
  headerBadge = `LÄNK · ${String(info.tool || 'DOKUMENT').toUpperCase()}`;
  titleText = info.display;
  metaLines.push(`/c/r/${info.roomId || ''}`);
  if (info.roomId) {
   primaryBtn = `<button type="button" class="c-hc-btn primary" data-hc-nav="${escHtml(info.roomId)}">Öppna dokument ↗</button>`;
  }
 } else if (info.kind === 'img') {
  headerBadge = 'BILDBANK';
  titleText = info.display;
  if (info.url) {
   metaLines.push(`<img class="c-hc-img" src="${escHtml(info.url)}" alt="${escHtml(titleText)}">`);
  }
 } else if (info.kind === 'clock') {
  headerBadge = info.liveClock === 'second' ? 'LIVE KLOCKA · SEKUND' : 'LIVE TID & DATUM';
  titleText = chipEl.textContent || info.display;
  metaLines.push(`Token: ${raw}`);
  if (info.meta?.desc) metaLines.push(info.meta.desc);
  const supportsToggle = setClockChipViewMode(raw, 'hh:mm') !== setClockChipViewMode(raw, 'hh:mm:ss');
  if (editable && onUpdateToken && supportsToggle) {
   const isSec = info.liveClock === 'second';
   viewsHtml = `<div class="c-hc-views" role="group" aria-label="Tidsformat"><button type="button" class="c-hc-view-btn${!isSec ? ' is-active' : ''}" data-hc-clock-mode="hh:mm" aria-pressed="${!isSec ? 'true' : 'false'}">HH:MM</button><button type="button" class="c-hc-view-btn${isSec ? ' is-active' : ''}" data-hc-clock-mode="hh:mm:ss" aria-pressed="${isSec ? 'true' : 'false'}">HH:MM:SS</button></div>`;
  }
 } else if (info.kind === 'timer') {
  headerBadge = info.isRoomTimer ? 'RUMMETS DELADE TIMER' : 'FRISTÅENDE TIMER';
  titleText = chipEl.querySelector?.('.c-chip-lbl')?.textContent || info.display;
  if (info.specInfo?.targetHhMm) metaLines.push(`Måltid: ${info.specInfo.targetHhMm}`);
  metaLines.push(info.isRoomTimer ? 'Synkad för hela rummet (@timer)' : `Egen instans · #${String(info.id || '').slice(0, 12)}`);
  if (editable && onWidgetAction) {
   const isRunning = Boolean(info.running);
   primaryBtn = `<button type="button" class="c-hc-btn primary" data-hc-timer-action="${isRunning ? 'pause' : 'start'}">${isRunning ? '⏸ Pausa' : '▶ Starta'}</button><button type="button" class="c-hc-btn" data-hc-timer-action="add" data-delta-ms="-60000">-1m</button><button type="button" class="c-hc-btn" data-hc-timer-action="add" data-delta-ms="60000">+1m</button><button type="button" class="c-hc-btn" data-hc-timer-action="reset">↺ Återställ</button>`;
   viewsHtml = `<div class="c-hc-views" role="group" aria-label="Snabbval tid">${['1m', '3m', '5m', '10m', '15m']
    .map(p => `<button type="button" class="c-hc-view-btn${info.spec === p ? ' is-active' : ''}" data-hc-timer-preset="${p}">${p}</button>`)
    .join('')}</div>`;
  }
 } else if (info.kind === 'status') {
  headerBadge = 'STATUS';
  titleText = info.display;
  if (info.meta?.label) metaLines.push(info.meta.label);
  if (editable && onWidgetAction) {
   viewsHtml = `<div class="c-hc-views" role="group" aria-label="Statusläge">${STATUS_STATES.map(
    st =>
     `<button type="button" class="c-hc-view-btn${st === info.status ? ' is-active' : ''}" data-hc-status-set="${escHtml(st)}" aria-pressed="${st === info.status ? 'true' : 'false'}">${escHtml(st)}</button>`
   ).join('')}</div>`;
  }
 } else if (info.kind === 'poll') {
  headerBadge = 'SNABBOMRÖSTNING';
  titleText = 'Rösta direkt';
  metaLines.push(`Totalt ${info.totalVotes || 0} röster`);
  if (pollVotable && onWidgetAction && Array.isArray(info.options)) {
   viewsHtml = `<div class="c-hc-views" role="group" aria-label="Röstningsalternativ">${info.options
    .map(
     (opt, idx) =>
      `<button type="button" class="c-hc-view-btn${info.myVote === idx ? ' is-active' : ''}" data-hc-poll-vote="${idx}" aria-pressed="${info.myVote === idx ? 'true' : 'false'}">${escHtml(opt)} (${info.counts?.[idx] ?? 0})</button>`
    )
    .join('')}</div>`;
  }
 } else if (info.kind === 'countdown') {
  headerBadge = 'NEDRÄKNING';
  titleText = chipEl.querySelector?.('.c-chip-lbl')?.textContent || info.display;
  if (info.spec) metaLines.push(`Mål: ${info.spec}`);
 } else if (info.kind === 'pick') {
  headerBadge = 'SLUMPA DELTAGARE';
  titleText = info.display;
  if (info.meta?.state?.history?.length) metaLines.push(`Tidigare val: ${info.meta.state.history.length}`);
  if (editable && onWidgetAction) {
   primaryBtn = `<button type="button" class="c-hc-btn primary" data-hc-pick-roll="1">🎲 Slumpa ny</button>`;
  }
 } else if (info.kind === 'dice') {
  headerBadge = `TÄRNING · ${String(info.spec || 'd6').toUpperCase()}`;
  titleText = info.rolled ? `Resultat: ${info.display}` : `Slå ${info.spec || 'd6'}`;
  if (info.count > 1 && Array.isArray(info.rolls)) {
   metaLines.push(`Tärningar: ${info.rolls.join(' + ')} = ${info.total}`);
  }
  if (info.rollCount > 0) {
   const hist = (info.history || [])
    .slice(-5)
    .map(h => h.total)
    .join(', ');
   metaLines.push(`Slagen ${info.rollCount} gång${info.rollCount === 1 ? '' : 'er'}${hist ? ` · Senaste: ${hist}` : ''}`);
  } else {
   metaLines.push('Klicka på tärningen för att slå direkt.');
  }
  if (pollVotable && onWidgetAction) {
   primaryBtn = `<button type="button" class="c-hc-btn primary" data-hc-dice-roll="1">🎲 Slå igen</button>`;
  }
 } else if (info.kind === 'progress') {
  headerBadge = 'DOKUMENTPROGRESS';
  titleText = info.display;
  metaLines.push(`${info.done ?? 0} av ${info.total ?? 0} uppgifter avklarade`);
 } else if (info.kind === 'online') {
  headerBadge = 'NÄRVARO LIVE';
  titleText = info.display;
  metaLines.push('Aktiva deltagare i rummet just nu');
 } else if (info.kind === 'qr') {
  headerBadge = 'QR-KOD';
  titleText = info.meta?.label || info.safeTarget || 'Ogiltig QR';
  if (info.svg) {
   metaLines.push(`<div class="c-hc-qr-box">${info.svg}</div>`);
   if (info.safeTarget) metaLines.push(info.safeTarget);
   primaryBtn = `<button type="button" class="c-hc-btn primary" data-hc-qr-open="1">⤢ Visa stor QR</button>`;
  } else {
   metaLines.push('Ogiltig eller osäker QR-adress.');
  }
 } else if (info.kind === 'stream') {
  const statusMap = {fresh: 'LIVE', stale: 'STALE', frozen: 'FRYST', locked: 'LÅST'};
  headerBadge = `LIVE STREAM · ${statusMap[info.status] || 'LIVE'}`;
  titleText = chipEl.textContent || info.display;
  const tokenSlug = info.slug || info.streamId || 'stream';
  metaLines.push(`Token: @stream.${tokenSlug}${info.field ? `.${info.field}` : ''}`);
  if (info.meta?.title) metaLines.push(`Källa: ${info.meta.title}`);
  if (info.cachedAt) {
   const rel = formatRelativeTimeSv(info.cachedAt, now);
   if (rel) metaLines.push(`Uppdaterad ${rel}`);
  }
  const refreshBtn =
   editable && info.streamId ? `<button type="button" class="c-hc-btn primary" data-hc-stream-refresh="${escHtml(info.streamId)}">↻ Uppdatera nu</button>` : '';
  const viewBtn = onOpenView ? `<button type="button" class="c-hc-btn" data-hc-view="data">Hantera streams</button>` : '';
  primaryBtn = `${refreshBtn}${viewBtn}`;
 } else {
  headerBadge = 'LIVE DATA & FORMEL';
  titleText = chipEl.textContent || info.display;
  if (info.meta?.key) metaLines.push(`Nyckel: @konst.${info.meta.key}`);
  else if (raw.startsWith('{{')) metaLines.push(`Formel: ${raw}`);
  if (info.meta?.labelText || info.meta?.detail) metaLines.push(info.meta.labelText || info.meta.detail);
  if (info.meta?.sourceNote) metaLines.push(`Källa: ${info.meta.sourceNote}`);
  if (onOpenView) {
   primaryBtn = `<button type="button" class="c-hc-btn primary" data-hc-view="data">Hantera datapunkter</button>`;
  }
 }

 const wfParts = buildWorkflowHoverCardParts(info, {editable, pollVotable, onWidgetAction});
 if (wfParts) return wfParts;

 return {headerBadge, titleText, metaLines, primaryBtn, viewsHtml, liveHeaderHtml};
}
