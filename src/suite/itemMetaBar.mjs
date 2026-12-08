// Enhetlig metadata-bricka och klick-utanför-stängbar snabbpopover för alla Concept-verktyg (T-1766).
// Ren DOM-konstruktion (0 direkta markup-tilldelningar) och delad händelsedelegering.

import {
 DEFAULT_ITEM_META_EMOJIS,
 DEFAULT_ITEM_META_ICONS,
 countComments,
 countLikes,
 countVotes,
 isItemMetaEmpty,
 normalizeItemMeta
} from '../core/itemMeta.mjs';
import {escHtml} from '../core/sanitize.mjs';
import {iconSvg} from './icons.mjs';
import {appendMetaIcon, buildMetaCommentsSection, formatMetaTargetTitle, isFloatingPickerOrCard} from './itemMetaCommentRender.mjs';
import {handleTopSuiteOverlayEscape, pushSuiteOverlay, removeSuiteOverlay} from './toolElementBase.mjs';

/**
 * @typedef {import('../types/core.d.mts').ItemMeta} ItemMeta
 * @typedef {(op: Record<string, unknown>) => ItemMeta | null | undefined | Promise<ItemMeta | null | undefined>} MetaOpHandler
 */

let activePopoverClose = null;

function el(doc, tag, className = '', text = null) {
 const node = doc.createElement(tag);
 if (className) node.className = className;
 if (text !== null && text !== undefined) node.textContent = String(text);
 return node;
}

function mkBtn(doc, className, text, onClick, disabled = false, attrKey = '', attrVal = '') {
 const btn = /** @type {HTMLButtonElement} */ (el(doc, 'button', className, text));
 btn.type = 'button';
 if (disabled) btn.disabled = true;
 if (attrKey) btn.setAttribute(attrKey, String(attrVal));
 if (onClick) btn.addEventListener('click', onClick);
 return btn;
}

function mkSection(doc, title, ...children) {
 const sec = el(doc, 'div', 'c-meta-sec');
 if (title) sec.append(el(doc, 'div', 'c-meta-lbl', title));
 sec.append(...children);
 return sec;
}

function resolveDoc(anchorEl, popoverHostEl) {
 return anchorEl?.ownerDocument || popoverHostEl?.ownerDocument || globalThis.document || null;
}

/**
 * Renderar kompakt HTML-bricka för `itemMeta` (används i strängrenderade verktyg med `bindItemMetaBarDelegation`).
 * @param {ItemMeta | null | undefined} meta
 * @param {{ targetId: string, actorId?: string | null, compact?: boolean, showAdd?: boolean, readOnly?: boolean }} opts
 * @returns {string}
 */
export function renderItemMetaBadgesHtml(meta, opts) {
 const targetId = String(opts?.targetId || '');
 if (!targetId) return '';
 const actorId = String(opts?.actorId || '');
 const norm = normalizeItemMeta(meta);
 const empty = isItemMetaEmpty(norm);
 const showAdd = opts?.showAdd !== false && !opts?.readOnly;
 if (empty && !showAdd) return '';

 const compact = Boolean(opts?.compact);
 const tid = escHtml(targetId);
 const parts = [];
 if (norm.icon)
  parts.push(`<button type="button" class="c-meta-pill is-icon" data-meta-open="${tid}" title="Ikon: ${escHtml(norm.icon)}">${escHtml(norm.icon)}</button>`);
 const rxEntries = Object.entries(norm.reactions || {}).filter(([, users]) => users.length > 0);
 const visibleRx = compact ? rxEntries.slice(0, 2) : rxEntries;
 for (const [emoji, users] of visibleRx) {
  const mine = actorId && users.includes(actorId);
  parts.push(
   `<button type="button" class="c-meta-pill is-rx${mine ? ' is-mine' : ''}" data-meta-react="${escHtml(emoji)}" data-meta-target="${tid}" aria-pressed="${mine ? 'true' : 'false'}" title="${escHtml(emoji)} (${users.length})">${escHtml(emoji)} <span>${users.length}</span></button>`
  );
 }
 if (compact && rxEntries.length > visibleRx.length) {
  parts.push(
   `<button type="button" class="c-meta-pill is-more" data-meta-open="${tid}" title="Visa alla reaktioner">+${rxEntries.length - visibleRx.length}</button>`
  );
 }
 const likes = countLikes(norm);
 if (likes > 0) {
  const mine = actorId && (norm.likes || []).includes(actorId);
  const likeIco = compact ? iconSvg('heart', {size: 10}) : '♥';
  parts.push(
   `<button type="button" class="c-meta-pill is-like${mine ? ' is-mine' : ''}" data-meta-like="1" data-meta-target="${tid}" aria-pressed="${mine ? 'true' : 'false'}" title="Gillanden (${likes})">${likeIco} <span>${likes}</span></button>`
  );
 }
 const votes = countVotes(norm);
 if (votes !== 0) {
  const myVote = actorId ? Number(norm.votes?.[actorId] || 0) : 0;
  const voteIco = compact ? iconSvg('arrowUp', {size: 10}) : '▲';
  parts.push(
   `<button type="button" class="c-meta-pill is-vote${myVote !== 0 ? ' is-mine' : ''}" data-meta-vote="1" data-meta-target="${tid}" aria-pressed="${myVote !== 0 ? 'true' : 'false'}" title="Röster (${votes})">${voteIco} <span>${votes}</span></button>`
  );
 }
 const comments = countComments(norm);
 if (comments > 0) {
  const cmtIco = compact ? iconSvg('messageCircle', {size: 10}) : '💬';
  parts.push(
   `<button type="button" class="c-meta-pill is-comment" data-meta-open="${tid}" title="Kommentarer (${comments})">${cmtIco} <span>${comments}</span></button>`
  );
 }
 if (showAdd) {
  const addIco = compact ? iconSvg('smile', {size: 11}) : '+';
  parts.push(
   `<button type="button" class="c-meta-add" data-meta-open="${tid}" aria-label="Reagera, rösta eller kommentera" title="Reagera, rösta, ikon eller kommentera">${addIco}</button>`
  );
 }
 return `<span class="c-meta-bar${compact ? ' is-compact' : ''}${empty ? ' is-empty' : ''}" data-meta-bar="${tid}">${parts.join('')}</span>`;
}

function positionPopover(pop, anchorEl) {
 const vw = globalThis.innerWidth || 1280;
 const vh = globalThis.innerHeight || 800;
 const aRect = anchorEl?.getBoundingClientRect?.();
 const pRect = pop.getBoundingClientRect?.() || {width: 280, height: 320};
 const w = pRect.width || 280;
 const h = pRect.height || 320;
 const rawLeft = aRect ? aRect.left : 24;
 const rawTop = aRect ? aRect.bottom + 6 : 64;
 const left = Math.max(8, Math.min(vw - w - 8, rawLeft));
 const top = rawTop + h + 8 > vh && aRect ? Math.max(8, aRect.top - h - 6) : Math.max(8, Math.min(vh - h - 8, rawTop));
 pop.style.left = `${Math.round(left)}px`;
 pop.style.top = `${Math.round(top)}px`;
}

/**
 * Öppnar klick-utanför-stängbar snabbpopover för reaktioner, like, röst, ikon & kommentar.
 * @param {{ anchorEl?: Element | null, popoverHostEl?: Element | ShadowRoot | null, meta?: ItemMeta | null, targetId: string, actorId?: string | null, actorRole?: string | null, canEdit?: boolean, readOnly?: boolean, getCatalog?: (() => import('./conceptChipsTokens.mjs').ChipCatalog) | null, getWidgetState?: ((id: string, now?: number) => Record<string, unknown> | null) | null, getRoomTimer?: ((id: string, now?: number) => Record<string, unknown> | null) | null, getRoomContext?: (() => Record<string, unknown>) | Record<string, unknown> | null, onWidgetAction?: ((act: Record<string, unknown>) => unknown) | null, onOp?: MetaOpHandler, onClose?: () => void }} opts
 */
export function openItemMetaPopover(opts) {
 if (activePopoverClose) activePopoverClose();
 const doc = resolveDoc(opts?.anchorEl, opts?.popoverHostEl);
 const host = opts?.popoverHostEl || doc?.body;
 if (!doc || !host) return {close: () => {}, update: () => {}, el: null};

 const targetId = String(opts?.targetId || '');
 const actorId = String(opts?.actorId || 'anon');
 const actorRole = String(opts?.actorRole || 'member');
 const canEdit = opts?.canEdit !== false && !opts?.readOnly;
 const readOnly = Boolean(opts?.readOnly);
 let currentMeta = normalizeItemMeta(opts?.meta);

 const pop = el(doc, 'div', 'c-meta-pop');
 pop.setAttribute('role', 'dialog');
 pop.setAttribute('aria-label', 'Reaktioner, röster och kommentarer');
 pop.dataset.metaTarget = targetId;

 const header = el(doc, 'div', 'c-meta-pop-head');
 const closeBtn = mkBtn(doc, 'c-meta-pop-close', null, null);
 appendMetaIcon(doc, closeBtn, 'x', '×', 13);
 closeBtn.title = 'Stäng (Esc)';
 header.append(el(doc, 'span', 'c-meta-pop-title', formatMetaTargetTitle(targetId)), closeBtn);

 const body = el(doc, 'div', 'c-meta-pop-body');
 pop.append(header, body);
 const localDiceMap = new Map();

 const runOp = async payload => {
  if (readOnly || typeof opts?.onOp !== 'function') return;
  const res = await opts.onOp({...payload, targetId});
  if (res && typeof res === 'object') {
   currentMeta = normalizeItemMeta(res);
   renderBody();
  }
 };

 const renderBody = () => {
  const draftText = body.querySelector?.('.c-meta-cmt-input')?.value ?? '';
  body.textContent = '';
  const m = currentMeta;

  const rxRow = el(doc, 'div', 'c-meta-grid');
  for (const emoji of DEFAULT_ITEM_META_EMOJIS) {
   const users = m.reactions?.[emoji] || [];
   const mine = users.includes(actorId);
   const txt = users.length ? `${emoji} ${users.length}` : emoji;
   rxRow.append(
    mkBtn(doc, `c-meta-chip${mine ? ' is-mine' : ''}`, txt, () => void runOp({type: 'meta:toggleReaction', emoji}), readOnly, 'data-pop-react', emoji)
   );
  }
  body.append(mkSection(doc, 'Reaktioner', rxRow));

  const actSec = el(doc, 'div', 'c-meta-sec c-meta-split');
  const likeCount = countLikes(m);
  const liked = (m.likes || []).includes(actorId);
  const likeBtn = mkBtn(doc, `c-meta-btn${liked ? ' is-mine' : ''}`, null, () => void runOp({type: 'meta:toggleLike'}), readOnly, 'data-pop-like', '1');
  appendMetaIcon(doc, likeBtn, 'heart', '♥', 12);
  likeBtn.append(el(doc, 'span', '', likeCount ? `Gilla (${likeCount})` : 'Gilla'));

  const voteWrap = el(doc, 'div', 'c-meta-vote-grp');
  const voteCount = countVotes(m);
  const myVote = Number(m.votes?.[actorId] || 0);
  const voteVal = el(doc, 'span', `c-meta-vote-val${myVote !== 0 ? ' is-mine' : ''}`);
  appendMetaIcon(doc, voteVal, 'arrowUp', '▲', 11);
  voteVal.append(el(doc, 'span', '', String(voteCount)));
  voteWrap.append(
   mkBtn(doc, 'c-meta-btn sm', '−', () => void runOp({type: 'meta:setVote', delta: -1}), readOnly, 'data-pop-vote-delta', '-1'),
   voteVal,
   mkBtn(doc, 'c-meta-btn sm', '+', () => void runOp({type: 'meta:setVote', delta: 1}), readOnly, 'data-pop-vote-delta', '1')
  );
  actSec.append(likeBtn, voteWrap);
  body.append(actSec);

  if (canEdit || m.icon) {
   const icoRow = el(doc, 'div', 'c-meta-grid');
   for (const icon of DEFAULT_ITEM_META_ICONS) {
    const active = m.icon === icon;
    icoRow.append(
     mkBtn(
      doc,
      `c-meta-chip${active ? ' is-mine' : ''}`,
      icon,
      () => void runOp({type: 'meta:setIcon', icon: active ? '' : icon}),
      !canEdit,
      'data-pop-icon',
      icon
     )
    );
   }
   if (m.icon && canEdit) {
    const clr = mkBtn(doc, 'c-meta-chip', null, () => void runOp({type: 'meta:setIcon', icon: ''}));
    appendMetaIcon(doc, clr, 'x', '✕', 11);
    clr.title = 'Rensa markör';
    icoRow.append(clr);
   }
   body.append(mkSection(doc, 'Markör', icoRow));
  }

  body.append(
   buildMetaCommentsSection(doc, {
    comments: m.comments || [],
    targetId,
    actorId,
    actorRole,
    readOnly,
    draftText,
    localDiceMap,
    opts,
    runOp,
    onRerender: renderBody
   })
  );
 };

 renderBody();
 host.append(pop);
 positionPopover(pop, opts?.anchorEl);

 let closed = false;
 const onOutside = ev => {
  const path = typeof ev?.composedPath === 'function' ? ev.composedPath() : [ev?.target];
  if (path.includes(pop) || (opts?.anchorEl && path.includes(opts.anchorEl)) || path.some(isFloatingPickerOrCard)) return;
  close();
 };
 const onKey = ev => {
  if (closed) return;
  if (pop.isConnected === false) return close();
  if (ev?.key === 'Escape') {
   handleTopSuiteOverlayEscape(ev, pop, close);
  }
 };
 const close = () => {
  if (closed) return;
  closed = true;
  removeSuiteOverlay(pop);
  pop.remove();
  doc.removeEventListener?.('pointerdown', onOutside, true);
  doc.removeEventListener?.('keydown', onKey, true);
  globalThis.removeEventListener?.('keydown', onKey, true);
  if (activePopoverClose === close) activePopoverClose = null;
  opts?.onClose?.();
 };

 closeBtn.addEventListener('click', close);
 pushSuiteOverlay({el: pop, kind: 'item-meta', close});
 globalThis.addEventListener?.('keydown', onKey, true);
 doc.addEventListener?.('keydown', onKey, true);
 const bindTimer = setTimeout(() => {
  if (closed) return;
  doc.addEventListener?.('pointerdown', onOutside, true);
 }, 0);
 bindTimer?.unref?.();

 activePopoverClose = close;
 return {
  el: pop,
  close,
  update(nextMeta) {
   currentMeta = normalizeItemMeta(nextMeta);
   if (!closed) renderBody();
  }
 };
}

/**
 * Skapar ett fristående DOM-element (`.c-meta-bar`) byggt helt via `document.createElement`.
 * @param {{ meta?: ItemMeta | null, targetId: string, actorId?: string | null, actorRole?: string | null, canEdit?: boolean, readOnly?: boolean, compact?: boolean, showAdd?: boolean, popoverHostEl?: Element | ShadowRoot | null, onOp?: MetaOpHandler }} opts
 */
export function createItemMetaBar(opts) {
 const doc = resolveDoc(null, opts?.popoverHostEl);
 if (!doc) return null;
 const bar = el(doc, 'span', `c-meta-bar${opts?.compact ? ' is-compact' : ''}`);
 bar.dataset.metaBar = String(opts?.targetId || '');
 let currentMeta = normalizeItemMeta(opts?.meta);
 let activePop = null;

 const dispatchBarOp = async payload => {
  const res = await opts?.onOp?.({...payload, targetId: opts.targetId});
  if (res && typeof res === 'object') {
   currentMeta = normalizeItemMeta(res);
   render();
  }
  return currentMeta;
 };

 const openPopFrom = anchorEl => {
  activePop = openItemMetaPopover({
   anchorEl,
   popoverHostEl: opts?.popoverHostEl,
   meta: currentMeta,
   targetId: opts.targetId,
   actorId: opts?.actorId,
   actorRole: opts?.actorRole,
   canEdit: opts?.canEdit,
   readOnly: opts?.readOnly,
   onOp: dispatchBarOp,
   onClose: () => {
    activePop = null;
   }
  });
 };

 const addPill = (cls, txt, fn, attrKey = '', attrVal = '') => {
  const btn = mkBtn(
   doc,
   cls,
   txt,
   e => {
    e.stopPropagation();
    fn(e.currentTarget);
   },
   false,
   attrKey,
   attrVal
  );
  bar.append(btn);
 };

 const render = () => {
  bar.textContent = '';
  const m = currentMeta;
  const empty = isItemMetaEmpty(m);
  const showAdd = opts?.showAdd !== false && !opts?.readOnly;
  bar.classList.toggle('is-empty', empty);

  if (m.icon) addPill('c-meta-pill is-icon', m.icon, openPopFrom);
  for (const [emoji, users] of Object.entries(m.reactions || {})) {
   if (!users.length) continue;
   const mine = Boolean(opts?.actorId && users.includes(opts.actorId));
   addPill(`c-meta-pill is-rx${mine ? ' is-mine' : ''}`, `${emoji} ${users.length}`, () => void dispatchBarOp({type: 'meta:toggleReaction', emoji}));
  }
  const likes = countLikes(m);
  if (likes > 0) {
   const mine = Boolean(opts?.actorId && (m.likes || []).includes(opts.actorId));
   addPill(`c-meta-pill is-like${mine ? ' is-mine' : ''}`, `♥ ${likes}`, () => void dispatchBarOp({type: 'meta:toggleLike'}));
  }
  const votes = countVotes(m);
  if (votes !== 0) {
   const myVote = opts?.actorId ? Number(m.votes?.[opts.actorId] || 0) : 0;
   addPill(`c-meta-pill is-vote${myVote !== 0 ? ' is-mine' : ''}`, `▲ ${votes}`, () => void dispatchBarOp({type: 'meta:setVote'}));
  }
  const cmts = countComments(m);
  if (cmts > 0) addPill('c-meta-pill is-comment', `💬 ${cmts}`, openPopFrom);
  if (showAdd) addPill('c-meta-add', '+', openPopFrom, 'aria-label', 'Reagera, rösta eller kommentera');
 };

 render();
 return {
  el: bar,
  update(nextMeta) {
   currentMeta = normalizeItemMeta(nextMeta);
   render();
   activePop?.update?.(currentMeta);
  },
  destroy() {
   activePop?.close?.();
   bar.remove();
  }
 };
}

/**
 * Kopplar gemensam klick-delegering för `renderItemMetaBadgesHtml` på en ShadowRoot eller container.
 * @param {Element | ShadowRoot | null | undefined} rootEl
 * @param {{ getMeta: (targetId: string) => ItemMeta | null | undefined, onOp: MetaOpHandler, getActorId?: () => string | null | undefined, getActorRole?: () => string | null | undefined, canEdit?: (targetId: string) => boolean, isReadOnly?: () => boolean, getPopoverHost?: () => Element | ShadowRoot | null | undefined, getCatalog?: (() => import('./conceptChipsTokens.mjs').ChipCatalog) | null, getWidgetState?: ((id: string, now?: number) => Record<string, unknown> | null) | null, getRoomTimer?: ((id: string, now?: number) => Record<string, unknown> | null) | null, getRoomContext?: (() => Record<string, unknown>) | Record<string, unknown> | null, onWidgetAction?: ((act: Record<string, unknown>) => unknown) | null }} opts
 * @returns {() => void}
 */
export function bindItemMetaBarDelegation(rootEl, opts) {
 if (!rootEl || typeof rootEl.addEventListener !== 'function') return () => {};
 let openTargetId = null;
 let activePop = null;

 const onPointerDown = e => {
  const target = e?.target && typeof e.target.closest === 'function' ? e.target : null;
  if (target?.closest('[data-meta-open], [data-meta-react], [data-meta-like], [data-meta-vote]')) e.stopPropagation();
 };

 const onClick = async e => {
  const target = e?.target && typeof e.target.closest === 'function' ? e.target : null;
  const btn = target?.closest('[data-meta-open], [data-meta-react], [data-meta-like], [data-meta-vote]');
  if (!btn) return;
  e.preventDefault();
  e.stopPropagation();
  if (opts?.isReadOnly?.()) return;

  const targetId = btn.getAttribute('data-meta-open') || btn.getAttribute('data-meta-target') || '';
  if (!targetId) return;

  if (btn.hasAttribute('data-meta-open')) {
   if (openTargetId === targetId && activePop) {
    activePop.close();
    return;
   }
   openTargetId = targetId;
   activePop = openItemMetaPopover({
    anchorEl: btn,
    popoverHostEl: opts?.getPopoverHost?.() || rootEl,
    meta: opts?.getMeta?.(targetId),
    targetId,
    actorId: opts?.getActorId?.() || 'anon',
    actorRole: opts?.getActorRole?.() || 'member',
    canEdit: opts?.canEdit ? opts.canEdit(targetId) : true,
    readOnly: Boolean(opts?.isReadOnly?.()),
    getCatalog: opts?.getCatalog,
    getWidgetState: opts?.getWidgetState,
    getRoomTimer: opts?.getRoomTimer,
    getRoomContext: opts?.getRoomContext,
    onWidgetAction: opts?.onWidgetAction,
    onOp: async op => (await opts?.onOp?.(op)) ?? opts?.getMeta?.(targetId),
    onClose: () => {
     openTargetId = null;
     activePop = null;
    }
   });
   return;
  }

  if (opts?.canEdit && !opts.canEdit(targetId)) return;

  const op = btn.hasAttribute('data-meta-react')
   ? {type: 'meta:toggleReaction', targetId, emoji: btn.getAttribute('data-meta-react')}
   : btn.hasAttribute('data-meta-like')
     ? {type: 'meta:toggleLike', targetId}
     : btn.hasAttribute('data-meta-vote')
       ? {type: 'meta:setVote', targetId}
       : null;
  if (op) await opts?.onOp?.(op);
 };

 rootEl.addEventListener('pointerdown', onPointerDown, true);
 rootEl.addEventListener('click', onClick);
 return () => {
  activePop?.close?.();
  rootEl.removeEventListener('pointerdown', onPointerDown, true);
  rootEl.removeEventListener('click', onClick);
 };
}
