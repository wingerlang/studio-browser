// Interaktivt Zero-Leak Person-hovringskort (`T-1885`, `T-1887`) med roll, ålder/kretsar (Zero-Leak), anställning, kontorshistorik & snabbknappar (0 .innerHTML =).

import {createPersonIdentityResolver, translateSwedishRoleLabel} from '../core/entityIdentity.mjs';
import {filterVisibleOfficeHistory, filterVisiblePersonRoles, findRawPersonRecord, resolveVisiblePersonCircles} from './entityPersonCardFilters.mjs';
import {
 PERSON_CARD_CSS,
 buildPersonHoverCardElement,
 computeClampedCardPosition,
 createPersonAvatarElement,
 createPersonChipElement,
 ensurePersonCardStyles,
 formatSwedishAgeOrBirthday,
 formatSwedishTenure,
 personInitials,
 renderPersonBadgeHtml,
 renderPersonChipHtml,
 resolvePersonRingColor,
 sanitizeAvatarUrl
} from './entityPersonCardRenderer.mjs';
import {createHoverIntent} from './hoverIntent.mjs';
import {handleTopSuiteOverlayEscape, pushSuiteOverlay, removeSuiteOverlay} from './toolElementBase.mjs';

export {
 PERSON_CARD_CSS,
 computeClampedCardPosition,
 createPersonAvatarElement,
 createPersonChipElement,
 ensurePersonCardStyles,
 filterVisibleOfficeHistory,
 formatSwedishAgeOrBirthday,
 formatSwedishTenure,
 personInitials,
 renderPersonBadgeHtml,
 renderPersonChipHtml,
 resolvePersonRingColor,
 resolveVisiblePersonCircles,
 sanitizeAvatarUrl
};

const TRIGGER_SELECTOR = '[data-ev-person], [data-person-chip], .ev-person-trigger, [data-ev-entity^="person:"]';
const str = v => (v === null || v === undefined ? '' : String(v));

function resolveTriggerElement(ev) {
 const path = typeof ev?.composedPath === 'function' ? ev.composedPath() : null;
 if (Array.isArray(path)) {
  for (const node of path) {
   if (node?.nodeType !== 1) continue;
   if (typeof node.matches === 'function' && node.matches(TRIGGER_SELECTOR)) return node;
   if (
    node.getAttribute?.('data-ev-person') ||
    node.getAttribute?.('data-person-chip') ||
    String(node.className || '').includes('ev-person-trigger') ||
    str(node.getAttribute?.('data-ev-entity')).startsWith('person:')
   ) {
    return node;
   }
  }
 }
 const target = ev?.target;
 if (!target) return null;
 const byAttr = target.closest?.('[data-ev-person], [data-person-chip], .ev-person-trigger');
 if (byAttr) return byAttr;
 const byEnt = target.closest?.('[data-ev-entity]');
 return byEnt && str(byEnt.getAttribute?.('data-ev-entity')).startsWith('person:') ? byEnt : null;
}

function isNodeInside(container, target) {
 if (!container || !target) return false;
 if (container === target) return true;
 if (typeof container.contains === 'function' && container.contains(target)) return true;
 let cur = target;
 while (cur) {
  if (cur === container) return true;
  cur = cur.parentNode || cur.host || null;
 }
 return false;
}

function getCardFocusableElements(card) {
 if (!card || typeof card.querySelectorAll !== 'function') return [];
 return [...card.querySelectorAll('button, a, input, select, textarea, [tabindex]')].filter(n => !n.disabled && n.getAttribute?.('tabindex') !== '-1');
}

/**
 * Kopplar ett svävande Zero-Leak Person-kort (hover + fokus + LIFO Escape + tangentbordsnavigering + viewport-clamping) till `rootEl`.
 * @param {HTMLElement | ShadowRoot} rootEl
 * @param {{
 *  getContext?: (() => Record<string, unknown>) | null,
 *  themeMode?: 'dark' | 'light',
 *  delayMs?: number,
 *  leaveGraceMs?: number,
 *  onOpenProfile?: ((person: Record<string, unknown>) => void) | null,
 *  onMessagePerson?: ((person: Record<string, unknown>) => void) | null,
 *  onMentionPerson?: ((person: Record<string, unknown>) => void) | null,
 *  onSelectOffice?: ((officeEntityKey: string, person?: Record<string, unknown>) => void) | null,
 *  onOpenOffice?: ((officeEntityKey: string, person?: Record<string, unknown>) => void) | null
 * }} [opts]
 */
export function attachEntityPersonHoverCard(rootEl, opts = {}) {
 const state = {themeMode: opts.themeMode === 'light' ? 'light' : 'dark'};
 const leaveGraceMs = Number.isFinite(Number(opts.leaveGraceMs)) ? Math.max(0, Number(opts.leaveGraceMs)) : 180;
 let activeCard = null;
 let activeTrigger = null;
 let activePerson = null;
 let clickPinnedTrigger = null;
 let hideTimer = null;

 const readCtx = () => (typeof opts.getContext === 'function' ? opts.getContext() || {} : {});
 const getRootNodeSafe = () => (typeof rootEl?.getRootNode === 'function' ? rootEl.getRootNode() : rootEl);
 const getDocSafe = () => rootEl?.ownerDocument || globalThis.document || null;

 const clearHideTimer = () => {
  if (hideTimer !== null) {
   globalThis.clearTimeout?.(hideTimer);
   hideTimer = null;
  }
 };

 const hide = () => {
  clearHideTimer();
  activePerson = null;
  activeTrigger = null;
  clickPinnedTrigger = null;
  if (activeCard) {
   const closing = activeCard;
   activeCard = null;
   removeSuiteOverlay(closing);
   closing.remove?.();
  }
 };

 const scheduleHide = () => {
  clearHideTimer();
  hideTimer = globalThis.setTimeout?.(hide, leaveGraceMs) ?? null;
 };

 const onAvatarError = ev => {
  const img = ev?.target;
  if (!img || !String(img.className || '').includes('epc-avatar-img')) return;
  const av = img.closest?.('[data-epc-avatar]');
  av?.setAttribute?.('data-avatar-fallback', '1');
  if (img.style) img.style.display = 'none';
 };

 const showForTrigger = triggerEl => {
  if (!triggerEl || !rootEl) return;
  clearHideTimer();
  if (activeTrigger && activeTrigger.isConnected === false) hide();
  const doc = getDocSafe();
  if (!doc) return;
  const ctx = readCtx();
  const audienceView = Boolean(ctx.audienceView);
  const viewer = str(ctx.viewerPrincipalId).trim();
  const resolver = createPersonIdentityResolver(ctx.people || []);
  const token =
   triggerEl.getAttribute?.('data-ev-person') ||
   triggerEl.getAttribute?.('data-person-key') ||
   triggerEl.getAttribute?.('data-ev-entity') ||
   str(triggerEl.textContent).trim();
  if (!token) {
   hide();
   return;
  }
  const res = resolver.resolve(token, {allowUniqueHandle: true, viewerPrincipalId: viewer || null});
  if (!res.ok) {
   hide();
   return;
  }

  const person = res.person;
  const rawPerson = findRawPersonRecord(ctx, person, resolver);
  const mergedPerson = rawPerson ? {...rawPerson, ...person, jobTitle: person.jobTitle || str(rawPerson.jobTitle)} : {...person};

  ensurePersonCardStyles(rootEl);
  if (activeCard) hide();
  activePerson = mergedPerson;
  activeTrigger = triggerEl;

  const roles = filterVisiblePersonRoles(person, ctx, resolver);
  const roleTitle = translateSwedishRoleLabel(rawPerson?.roleTitle ?? rawPerson?.roleLabel ?? rawPerson?.role ?? person.jobTitle) || 'Konsult';
  const tenureText =
   str(rawPerson?.tenureLabel).trim() || formatSwedishTenure(rawPerson?.hiredAt ?? person.hiredAt, /** @type {number | string | undefined} */ (ctx.now));
  const ageText = formatSwedishAgeOrBirthday(rawPerson || person, {audienceView, now: ctx.now});
  const history = filterVisibleOfficeHistory(person, rawPerson, audienceView);
  const circles = resolveVisiblePersonCircles(person, rawPerson, ctx, resolver);

  const badgePerson = {
   ...mergedPerson,
   role: roleTitle,
   avatarUrl: rawPerson?.avatarUrl ?? rawPerson?.avatar ?? rawPerson?.photoUrl ?? null,
   ringColor: rawPerson?.ringColor ?? null,
   tone: rawPerson?.tone ?? rawPerson?.relation ?? null
  };

  const card = buildPersonHoverCardElement(
   doc,
   {
    person,
    badgePerson,
    roleTitle,
    department: str(rawPerson?.department || person.department),
    officeName: str(rawPerson?.officeName || person.officeName),
    officeId: str(rawPerson?.officeId || person.officeId),
    tenureText,
    ageText,
    history,
    circles,
    roles,
    audienceView,
    themeMode: state.themeMode
   },
   opts
  );

  const rootNode = getRootNodeSafe();
  const isShadow = (typeof ShadowRoot !== 'undefined' && rootNode instanceof ShadowRoot) || (rootNode?.nodeType === 11 && 'host' in rootNode);
  const host = /** @type {HTMLElement | ShadowRoot} */ (isShadow ? rootNode : doc.body || rootEl);
  host.append?.(card);
  activeCard = card;

  pushSuiteOverlay({
   el: card,
   token: card,
   kind: 'person-hover-card',
   close: () => hide(),
   onEscape: () => {
    const triggerToFocus = activeTrigger;
    hide();
    if (triggerToFocus && triggerToFocus.isConnected !== false) triggerToFocus.focus?.();
    return true;
   }
  });

  const rect = typeof triggerEl.getBoundingClientRect === 'function' ? triggerEl.getBoundingClientRect() : null;
  if (rect && typeof card.style === 'object') {
   const cardRect = typeof card.getBoundingClientRect === 'function' ? card.getBoundingClientRect() : null;
   const pos = computeClampedCardPosition(rect, cardRect, {width: globalThis.innerWidth, height: globalThis.innerHeight});
   card.style.left = `${pos.left}px`;
   card.style.top = `${pos.top}px`;
  }

  card.addEventListener?.('pointerenter', clearHideTimer);
  card.addEventListener?.('pointerleave', () => {
   if (clickPinnedTrigger && clickPinnedTrigger === activeTrigger) return;
   scheduleHide();
  });
  card.addEventListener?.('focusin', clearHideTimer);
  card.addEventListener?.('focusout', ev => {
   const nextTarget = ev?.relatedTarget;
   if (isNodeInside(card, nextTarget) || isNodeInside(activeTrigger, nextTarget)) {
    clearHideTimer();
    return;
   }
   if (clickPinnedTrigger && clickPinnedTrigger === activeTrigger) return;
   scheduleHide();
  });
  card.addEventListener?.('error', onAvatarError, true);
  card.addEventListener?.('click', ev => {
   const btn = ev.target?.closest?.('[data-epc-action]') || ev.target;
   const act = btn?.getAttribute?.('data-epc-action');
   if (!act || !activePerson) return;
   const p = activePerson;
   if (act === 'office') {
    const officeKey = p.officeId ? `place:office:${p.officeId}` : '';
    hide();
    if (officeKey) opts.onSelectOffice?.(officeKey, p);
    opts.onOpenOffice?.(officeKey || str(p.officeName), p);
   } else if (act === 'profile') {
    hide();
    opts.onOpenProfile?.(p);
   } else if (act === 'message') {
    const chooser = activeCard?.querySelector?.('[data-epc-message-chooser]');
    if (chooser) {
     chooser.hidden = !chooser.hidden;
     btn?.setAttribute?.('aria-expanded', chooser.hidden ? 'false' : 'true');
     return;
    }
    hide();
    opts.onMessagePerson?.(p);
   } else if (act === 'message-chat') {
    hide();
    opts.onMessagePerson?.(p);
   } else if (act === 'message-mail') {
    hide();
   } else if (act === 'mention') {
    hide();
    opts.onMentionPerson?.(p);
   }
  });
 };

 const intent = createHoverIntent({
  delayMs: Number.isFinite(opts.delayMs) ? Number(opts.delayMs) : 160,
  onIntent: target => showForTrigger(target)
 });

 const onPointerOver = ev => {
  if (activeTrigger && activeTrigger.isConnected === false) hide();
  const trigger = resolveTriggerElement(ev);
  if (!trigger) return;
  clearHideTimer();
  if (trigger === activeTrigger && activeCard) return;
  if (opts.delayMs === 0) showForTrigger(trigger);
  else intent.enter(trigger, ev.clientX, ev.clientY);
 };
 const onPointerMove = ev => {
  const trigger = resolveTriggerElement(ev);
  if (trigger) intent.move(trigger, ev.clientX, ev.clientY);
 };
 const onPointerOut = ev => {
  const trigger = resolveTriggerElement(ev);
  if (!trigger) return;
  intent.leave(trigger);
  if (clickPinnedTrigger && clickPinnedTrigger === activeTrigger) return;
  if (activeCard && !isNodeInside(activeCard, ev?.relatedTarget)) scheduleHide();
 };
 const onFocusIn = ev => {
  if (activeTrigger && activeTrigger.isConnected === false) hide();
  const trigger = resolveTriggerElement(ev);
  if (!trigger) return;
  clearHideTimer();
  intent.cancel();
  showForTrigger(trigger);
 };
 const onFocusOut = ev => {
  if (!activeCard) return;
  if (clickPinnedTrigger && clickPinnedTrigger === activeTrigger) return;
  const nextTarget = ev?.relatedTarget;
  if (isNodeInside(activeCard, nextTarget) || isNodeInside(activeTrigger, nextTarget)) {
   clearHideTimer();
   return;
  }
  scheduleHide();
 };
 const onTriggerClick = ev => {
  const trigger = resolveTriggerElement(ev);
  if (!trigger || trigger.hasAttribute?.('data-epc-direct-click')) return;
  if (clickPinnedTrigger === trigger && activeCard && activeTrigger === trigger) {
   if (typeof opts.onOpenProfile === 'function' && activePerson) {
    ev.preventDefault?.();
    const p = activePerson;
    hide();
    opts.onOpenProfile(p);
   }
   return;
  }
  clearHideTimer();
  intent.cancel();
  if (!activeCard || activeTrigger !== trigger) showForTrigger(trigger);
  if (activeCard && activeTrigger === trigger) clickPinnedTrigger = trigger;
 };
 const onOutsidePointerDown = ev => {
  if (!activeCard) return;
  if (isNodeInside(activeCard, ev?.target) || isNodeInside(activeTrigger, ev?.target)) return;
  hide();
 };
 const onKeyDown = ev => {
  if (!ev) return;
  if (ev.key === 'Escape' && (activeCard || intent.getPendingTarget())) {
   intent.cancel();
   if (activeCard) {
    handleTopSuiteOverlayEscape(ev, activeCard, () => {
     const triggerToFocus = activeTrigger;
     hide();
     if (triggerToFocus && triggerToFocus.isConnected !== false) triggerToFocus.focus?.();
    });
   }
   return;
  }
  if (!activeCard || !activeTrigger) return;
  if ((ev.key === 'Tab' && !ev.shiftKey) || ev.key === 'ArrowDown') {
   if (isNodeInside(activeTrigger, ev.target) || getDocSafe()?.activeElement === activeTrigger) {
    const focusables = getCardFocusableElements(activeCard);
    if (focusables.length > 0) {
     ev.preventDefault?.();
     clearHideTimer();
     focusables[0].focus?.();
    }
   }
  } else if (ev.key === 'Tab' && ev.shiftKey) {
   const focusables = getCardFocusableElements(activeCard);
   if (focusables.length > 0 && ev.target === focusables[0]) {
    ev.preventDefault?.();
    clearHideTimer();
    activeTrigger.focus?.();
   }
  }
 };

 const doc = getDocSafe();
 const rootNode = getRootNodeSafe();
 rootEl?.addEventListener?.('pointerover', onPointerOver);
 rootEl?.addEventListener?.('pointermove', onPointerMove);
 rootEl?.addEventListener?.('pointerout', onPointerOut);
 rootEl?.addEventListener?.('focusin', onFocusIn);
 rootEl?.addEventListener?.('focusout', onFocusOut);
 rootEl?.addEventListener?.('click', onTriggerClick);
 rootEl?.addEventListener?.('error', onAvatarError, true);
 doc?.addEventListener?.('pointerdown', onOutsidePointerDown, true);
 globalThis.addEventListener?.('keydown', onKeyDown, true);
 doc?.addEventListener?.('keydown', onKeyDown);
 if (rootNode && rootNode !== doc && rootNode !== rootEl) {
  rootNode.addEventListener?.('keydown', onKeyDown);
 }

 return {
  hide,
  setThemeMode(mode) {
   state.themeMode = mode === 'light' ? 'light' : 'dark';
   if (activeCard) activeCard.setAttribute?.('data-epc-theme', state.themeMode);
  },
  destroy() {
   intent.destroy();
   hide();
   rootEl?.removeEventListener?.('pointerover', onPointerOver);
   rootEl?.removeEventListener?.('pointermove', onPointerMove);
   rootEl?.removeEventListener?.('pointerout', onPointerOut);
   rootEl?.removeEventListener?.('focusin', onFocusIn);
   rootEl?.removeEventListener?.('focusout', onFocusOut);
   rootEl?.removeEventListener?.('click', onTriggerClick);
   rootEl?.removeEventListener?.('error', onAvatarError, true);
   doc?.removeEventListener?.('pointerdown', onOutsidePointerDown, true);
   globalThis.removeEventListener?.('keydown', onKeyDown, true);
   doc?.removeEventListener?.('keydown', onKeyDown);
   if (rootNode && rootNode !== doc && rootNode !== rootEl) {
    rootNode.removeEventListener?.('keydown', onKeyDown);
   }
  }
 };
}
