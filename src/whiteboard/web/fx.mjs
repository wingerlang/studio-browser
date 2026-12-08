// Små effekter: toasts (ihopslagna & stilrena), konfetti, high-five, emoji-skurar och nedräkning.

import {classifyToastGroup, formatCoalescedToast} from '../../suite/toastCoalescer.mjs';

const reduceMotion = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const MAX_VISIBLE_TOASTS = 2;
const toastTimers = new WeakMap();
const toastCounts = new WeakMap();
const toastKeys = new WeakMap();

/**
 * @param {HTMLElement} root
 * @param {string} text
 * @param {{ tone?: string, ms?: number, actionLabel?: string, actionHref?: string, onAction?: (() => void) | null, key?: string }} [opts]
 */
export function toast(root, text, {tone = 'info', ms = undefined, actionLabel = '', actionHref = '', onAction = null, key = ''} = {}) {
 let stack = root.querySelector('.toasts');
 if (!stack) {
  stack = document.createElement('div');
  stack.className = 'toasts';
  stack.setAttribute?.('role', 'status');
  stack.setAttribute?.('aria-live', 'polite');
  root.append(stack);
 }
 const hasClass = (node, clsName) =>
  Boolean(
   node?.classList?.contains?.(clsName) ||
    String(node?.className || '')
     .split(/\s+/)
     .includes(clsName)
  );
 const listActiveToasts = container =>
  typeof container?.querySelectorAll === 'function'
   ? [...container.querySelectorAll('.toast:not(.out)')]
   : [...(container?.children || [])].filter(node => hasClass(node, 'toast') && !hasClass(node, 'out'));

 const cls = classifyToastGroup(text, key);
 const durationMs = Number.isFinite(Number(ms)) ? Number(ms) : actionLabel ? 7500 : 3200;

 const existing = !actionLabel
  ? listActiveToasts(stack).find(node => (toastKeys.get(node) ?? node.dataset?.toastKey) === cls.key && !hasClass(node, 'has-action'))
  : null;

 if (existing) {
  const prevState = toastCounts.get(existing) || {count: 1, items: cls.itemDelta, kind: cls.kind};
  const nextCount = prevState.count + 1;
  const nextItems = prevState.items + cls.itemDelta;
  toastCounts.set(existing, {count: nextCount, items: nextItems, kind: cls.kind});
  const formatted = formatCoalescedToast(cls.text, nextCount, nextItems, cls.kind);
  const msgEl = existing.querySelector?.('.toast-msg') || [...(existing.children || [])].find(c => hasClass(c, 'toast-msg'));
  if (msgEl) msgEl.textContent = formatted.text;
  let badgeEl = existing.querySelector?.('.toast-count') || [...(existing.children || [])].find(c => hasClass(c, 'toast-count'));
  if (formatted.badge) {
   if (!badgeEl) {
    badgeEl = document.createElement('span');
    badgeEl.className = 'toast-count';
    existing.append(badgeEl);
   }
   badgeEl.textContent = formatted.badge;
  }
  existing.classList?.remove?.('bump');
  void existing.offsetWidth;
  existing.classList?.add?.('bump');
  const arm = toastTimers.get(existing);
  arm?.(durationMs);
  return existing;
 }

 const activeToasts = listActiveToasts(stack);
 while (activeToasts.length >= MAX_VISIBLE_TOASTS) {
  const oldest = activeToasts.shift();
  if (oldest) oldest.remove?.();
 }

 const el = document.createElement('div');
 el.className = `toast toast-${tone}${actionLabel ? ' has-action' : ''}`;
 toastKeys.set(el, cls.key);
 if (el.dataset) el.dataset.toastKey = cls.key;
 toastCounts.set(el, {count: 1, items: cls.itemDelta, kind: cls.kind});

 const dotEl = document.createElement('span');
 dotEl.className = 'toast-dot';
 dotEl.setAttribute?.('aria-hidden', 'true');
 el.append(dotEl);

 const msgEl = document.createElement('span');
 msgEl.className = 'toast-msg';
 msgEl.textContent = cls.text;
 el.append(msgEl);

 let dismissTimer = null;
 const dismiss = () => {
  clearTimeout(dismissTimer);
  el.classList.add('out');
  const t = setTimeout(() => el.remove(), 220);
  t?.unref?.();
 };
 const armDismiss = (customMs = durationMs) => {
  clearTimeout(dismissTimer);
  dismissTimer = setTimeout(dismiss, customMs);
  dismissTimer?.unref?.();
 };
 toastTimers.set(el, armDismiss);

 if (actionLabel) {
  const actEl = actionHref && !onAction ? document.createElement('a') : document.createElement('button');
  actEl.className = 'toast-action';
  actEl.textContent = actionLabel;
  if (actEl.tagName === 'A') {
   const linkEl = /** @type {HTMLAnchorElement} */ (actEl);
   linkEl.href = actionHref;
   linkEl.target = '_blank';
   linkEl.rel = 'noopener';
   linkEl.addEventListener('click', () => dismiss());
  } else {
   const btnEl = /** @type {HTMLButtonElement} */ (actEl);
   btnEl.type = 'button';
   btnEl.addEventListener('click', ev => {
    ev.stopPropagation();
    onAction?.();
    dismiss();
   });
  }
  el.append(actEl);
  el.addEventListener('pointerenter', () => clearTimeout(dismissTimer));
  el.addEventListener('pointerleave', () => armDismiss());
 }

 stack.append(el);
 armDismiss();
 return el;
}

/**
 * Emojis som sprutar ut från en punkt (skärmkoordinater i root).
 * @param {HTMLElement} root
 * @param {number} x
 * @param {number} y
 * @param {string | string[]} [emoji]
 * @param {number} [count]
 */
export function burst(root, x, y, emoji = '🎉', count = 14) {
 if (reduceMotion()) count = 3;
 for (let i = 0; i < count; i++) {
  const el = document.createElement('div');
  el.className = 'burst';
  el.textContent = Array.isArray(emoji) ? emoji[i % emoji.length] : emoji;
  const angle = (Math.PI * 2 * i) / count + Math.random() * 0.5;
  const dist = 50 + Math.random() * 70;
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  el.style.setProperty('--dx', `${Math.cos(angle) * dist}px`);
  el.style.setProperty('--dy', `${Math.sin(angle) * dist - 30}px`);
  el.style.setProperty('--r', `${Math.random() * 120 - 60}deg`);
  root.append(el);
  setTimeout(() => el.remove(), 1100);
 }
}

export function confetti(root, count = 120) {
 if (reduceMotion()) return;
 const colors = ['#ffe066', '#ff8787', '#74c0fc', '#8ce99a', '#d0bfff', '#ffa94d'];
 const rect = root.getBoundingClientRect();
 for (let i = 0; i < count; i++) {
  const el = document.createElement('i');
  el.className = 'confetti';
  el.style.left = `${Math.random() * rect.width}px`;
  el.style.background = colors[i % colors.length];
  el.style.setProperty('--fall', `${rect.height + 40}px`);
  el.style.setProperty('--drift', `${Math.random() * 200 - 100}px`);
  el.style.setProperty('--spin', `${Math.random() * 1080 - 540}deg`);
  el.style.animationDelay = `${Math.random() * 400}ms`;
  el.style.animationDuration = `${1600 + Math.random() * 1400}ms`;
  root.append(el);
  setTimeout(() => el.remove(), 3600);
 }
}

/** Stor nedräkning mitt på skärmen: 3, 2, 1 och sedan valfri text. */
export function countdown(root, finalText = 'Avslöjat!') {
 return new Promise(
  /** @param {(value?: void) => void} resolve */ resolve => {
   const el = document.createElement('div');
   el.className = 'countdown';
   root.append(el);
   const steps = reduceMotion() ? [finalText] : ['3', '2', '1', finalText];
   let i = 0;
   const next = () => {
    if (i >= steps.length) {
     el.remove();
     resolve();
     return;
    }
    el.textContent = steps[i];
    el.classList.remove('pop');
    void el.offsetWidth;
    el.classList.add('pop');
    i++;
    setTimeout(next, i === steps.length ? 900 : 650);
   };
   next();
  }
 );
}
