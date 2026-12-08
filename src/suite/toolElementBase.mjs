// Gemensam Web Component-bas för Concept-verktygen (`ConceptToolElement`), modalspårning och livscykelstädning.
// Ren ESM utan Node-beroenden eller bundlade modulreferenser.

import {createFacilitateBarController} from './facilitateBar.mjs';
import {resolveToolApiBase} from './hostAdapter.mjs';

/** @typedef {import('../types/suite.d.mts').SuiteOverlayEntry} SuiteOverlayEntry */
/** @typedef {import('../types/suite.d.mts').SavedInputSelection} SavedInputSelection */

export const SUITE_MODAL_CLIP_SEL =
 '.suite-info-backdrop, .suite-shortcuts-backdrop, .suite-ref-popover, .panel-backdrop, .modal-backdrop, .s-modal-backdrop, .mf-backdrop, .suite-mv-backdrop, .suite-ai-backdrop';

const reviewMenuProviders = new WeakMap();

/** Registrerar kontextmeny-leverantör för markerad text i en root/ShadowRoot. */
export function registerSelectionReviewMenuProvider(rootEl, providerFn) {
 if (!rootEl || typeof rootEl !== 'object') return;
 if (typeof providerFn === 'function') reviewMenuProviders.set(rootEl, providerFn);
 else reviewMenuProviders.delete(rootEl);
}

/** Returnerar kontextmenyposter ("Kommentera" / "Föreslå rättning") om giltig textmarkering finns. */
export function getSelectionReviewMenuItems(rootEl) {
 const fn = rootEl && typeof rootEl === 'object' ? reviewMenuProviders.get(rootEl) : null;
 if (typeof fn !== 'function') return [];
 try {
  const items = fn();
  return Array.isArray(items) ? items : [];
 } catch {
  return [];
 }
}

function ensureOpenModalSet() {
 if (!globalThis.__conceptOpenSuiteModals || typeof globalThis.__conceptOpenSuiteModals.add !== 'function') {
  globalThis.__conceptOpenSuiteModals = new Set();
 }
 return globalThis.__conceptOpenSuiteModals;
}

function ensureOverlayStack() {
 if (!Array.isArray(globalThis.__conceptSuiteOverlayStack)) {
  globalThis.__conceptSuiteOverlayStack = [];
 }
 return /** @type {SuiteOverlayEntry[]} */ (globalThis.__conceptSuiteOverlayStack);
}

function pruneOverlayStack() {
 const stack = ensureOverlayStack();
 const set = ensureOpenModalSet();
 for (let i = stack.length - 1; i >= 0; i -= 1) {
  const entry = stack[i];
  if (!entry || (entry.el && entry.el.isConnected === false && !entry.allowDetached)) {
   if (entry?.el) set.delete(entry.el);
   stack.splice(i, 1);
  }
 }
 for (const el of [...set]) {
  if (el?.isConnected === false) set.delete(el);
 }
 return stack;
}

/**
 * Löser upp djupaste aktiva element över öppna ShadowRoot-gränser.
 * @param {Document | ShadowRoot | Node | null | undefined} [rootOrDoc]
 * @returns {Element | null}
 */
export function getDeepActiveElement(rootOrDoc = globalThis.document) {
 if (!rootOrDoc || typeof rootOrDoc !== 'object') return null;
 const node = /** @type {Node} */ (rootOrDoc);
 const startRoot =
  'activeElement' in rootOrDoc ? rootOrDoc : typeof node.getRootNode === 'function' ? node.getRootNode() : node.ownerDocument || globalThis.document;
 let active =
  startRoot && 'activeElement' in startRoot
   ? /** @type {{ activeElement?: Element | null }} */ (startRoot.activeElement ?? null)
   : (node.ownerDocument?.activeElement ?? globalThis.document?.activeElement ?? null);
 const seen = new Set();
 while (active && !seen.has(active)) {
  seen.add(active);
  const hostLike = /** @type {{ shadowRoot?: ShadowRoot | null, root?: ShadowRoot | null }} */ (active);
  const nextRoot = hostLike.shadowRoot || (hostLike.root && typeof hostLike.root === 'object' && 'activeElement' in hostLike.root ? hostLike.root : null);
  if (!nextRoot || !nextRoot.activeElement) break;
  active = nextRoot.activeElement;
 }
 return /** @type {Element | null} */ (active);
}

/**
 * Läser urvalsposition (`selectionStart`/`selectionEnd`) från ett textfält.
 * @param {Element | null | undefined} el
 * @returns {SavedInputSelection | null}
 */
export function captureInputSelection(el) {
 if (!el || !('selectionStart' in el) || !('selectionEnd' in el)) return null;
 const inp = /** @type {HTMLInputElement} */ (el);
 if (typeof inp.selectionStart !== 'number' || typeof inp.selectionEnd !== 'number') return null;
 const dir =
  inp.selectionDirection === 'forward' || inp.selectionDirection === 'backward' || inp.selectionDirection === 'none' ? inp.selectionDirection : undefined;
 return {start: inp.selectionStart, end: inp.selectionEnd, direction: dir};
}

/**
 * Återställer fokus och bevarat texturval på ett nyskapat input-element.
 * @param {Element | null | undefined} el
 * @param {SavedInputSelection | null | undefined} sel
 */
export function restoreInputFocusAndSelection(el, sel = null) {
 if (!el || typeof (/** @type {HTMLElement} */ (el).focus) !== 'function') return;
 const inp = /** @type {HTMLInputElement} */ (el);
 inp.focus();
 if (!sel || typeof sel.start !== 'number' || typeof sel.end !== 'number') return;
 if (typeof inp.setSelectionRange === 'function') {
  try {
   inp.setSelectionRange(sel.start, sel.end, sel.direction || 'none');
  } catch {
   // Ignorera för inputtyper som saknar urvalsstöd
  }
 } else {
  inp.selectionStart = sel.start;
  inp.selectionEnd = sel.end;
 }
}

/**
 * Lägger en öppen svit-overlay överst på den delade LIFO-stacken.
 * @param {SuiteOverlayEntry | Element | null | undefined} entryOrEl
 * @returns {() => void}
 */
export function pushSuiteOverlay(entryOrEl) {
 if (!entryOrEl) return () => {};
 const raw =
  typeof entryOrEl === 'object' && ('el' in entryOrEl || 'token' in entryOrEl || 'close' in entryOrEl || 'onEscape' in entryOrEl)
   ? /** @type {SuiteOverlayEntry} */ (entryOrEl)
   : /** @type {SuiteOverlayEntry} */ ({el: /** @type {Element} */ (entryOrEl), token: entryOrEl, kind: 'modal'});
 const token = raw.token ?? raw.el;
 if (!raw.el && !token) return () => {};
 const stack = pruneOverlayStack();
 for (let i = stack.length - 1; i >= 0; i -= 1) {
  const cur = stack[i];
  if ((token != null && (cur.token === token || cur.el === token)) || (raw.el && cur.el === raw.el)) {
   stack.splice(i, 1);
  }
 }
 const entry = {
  el: raw.el || null,
  token,
  kind: raw.kind || 'modal',
  close: typeof raw.close === 'function' ? raw.close : null,
  onEscape: typeof raw.onEscape === 'function' ? raw.onEscape : null,
  onCtrlEnter: typeof raw.onCtrlEnter === 'function' ? raw.onCtrlEnter : null,
  allowDetached: Boolean(raw.allowDetached)
 };
 stack.push(entry);
 if (entry.el) ensureOpenModalSet().add(entry.el);
 return () => removeSuiteOverlay(token ?? entry.el);
}

/**
 * Tar bort en overlay från den delade LIFO-stacken.
 * @param {unknown} elOrToken
 */
export function removeSuiteOverlay(elOrToken) {
 if (!elOrToken) return;
 const stack = ensureOverlayStack();
 const set = ensureOpenModalSet();
 for (let i = stack.length - 1; i >= 0; i -= 1) {
  const cur = stack[i];
  if (cur === elOrToken || cur.el === elOrToken || cur.token === elOrToken) {
   if (cur.el) set.delete(cur.el);
   stack.splice(i, 1);
  }
 }
 set.delete(/** @type {Element} */ (elOrToken));
}

/** Returnerar `true` om minst en Suite-modal/meny/popover är öppen. */
export function hasOpenSuiteOverlay() {
 return pruneOverlayStack().length > 0;
}

/**
 * Returnerar översta aktiva Suite-overlayn i LIFO-ordning (eller `null`).
 * @returns {SuiteOverlayEntry | null}
 */
export function getTopSuiteOverlay() {
 const stack = pruneOverlayStack();
 return stack.length > 0 ? stack[stack.length - 1] : null;
}

/** Returnerar en kopia av den aktiva overlay-stacken (underst -> överst). */
export function listOpenSuiteOverlays() {
 return [...pruneOverlayStack()];
}

/**
 * Returnerar `true` om angiven overlay/element/token är överst i LIFO-stacken.
 * @param {unknown} elOrToken
 */
export function isTopSuiteOverlay(elOrToken) {
 if (!elOrToken) return false;
 const top = getTopSuiteOverlay();
 if (!top) return false;
 return top === elOrToken || top.el === elOrToken || top.token === elOrToken;
}

/**
 * Hanterar `Escape` för en specifik overlay endast om den är överst i LIFO-stacken.
 * @param {KeyboardEvent | null | undefined} ev
 * @param {unknown} elOrToken
 * @param {(() => void) | null} [fallbackClose]
 */
export function handleTopSuiteOverlayEscape(ev, elOrToken, fallbackClose = null) {
 if (!ev || ev.key !== 'Escape') return false;
 const top = getTopSuiteOverlay();
 if (top && elOrToken && !isTopSuiteOverlay(elOrToken)) return false;
 ev.preventDefault?.();
 ev.stopPropagation?.();
 ev.stopImmediatePropagation?.();
 if (typeof top?.onEscape === 'function' && (!elOrToken || isTopSuiteOverlay(elOrToken))) {
  const res = top.onEscape(ev);
  if (res !== false) return true;
 }
 if (typeof fallbackClose === 'function') {
  fallbackClose();
  return true;
 }
 if (typeof top?.close === 'function' && (!elOrToken || isTopSuiteOverlay(elOrToken))) {
  top.close();
  return true;
 }
 return false;
}

/** Registrerar eller avregistrerar en öppen svitmodal (delad över hela sviten). */
export function trackOpenSuiteModal(el, open = true) {
 if (!el) return;
 if (!open) {
  removeSuiteOverlay(el);
  return;
 }
 const stack = pruneOverlayStack();
 const existing = stack.find(entry => entry.el === el);
 if (existing) pushSuiteOverlay(existing);
 else pushSuiteOverlay({el, token: el, kind: 'modal'});
}

/** Returnerar antal aktivt anslutna svitmodaler och rensar bortkopplade element. */
export function getOpenSuiteModalsCount() {
 pruneOverlayStack();
 return ensureOpenModalSet().size;
}

/** Registrerar ett custom element säkert om taggnamnet inte redan finns definierat. */
export function defineCustomElementOnce(tagName, ctor, registry = globalThis.customElements) {
 if (!registry || typeof registry.get !== 'function' || typeof registry.define !== 'function') return false;
 if (registry.get(tagName)) return false;
 registry.define(tagName, ctor);
 return true;
}

const BaseHtmlElement = /** @type {typeof HTMLElement} */ (typeof globalThis.HTMLElement === 'function' ? globalThis.HTMLElement : class {});

/**
 * Gemensam basklass för <emergens-*>-element med `AbortController`-livscykel,
 * automatisk cleanup i `disconnectedCallback`, `aria-live`-annonsör och API-basupplösning.
 */
export class ConceptToolElement extends BaseHtmlElement {
 /** @param {{ shadowMode?: ShadowRootMode }} [opts] */
 constructor({shadowMode = 'open'} = {}) {
  super();
  const host = /** @type {HTMLElement} */ (/** @type {unknown} */ (this));
  if (!host.shadowRoot && typeof host.attachShadow === 'function') {
   this.root = host.attachShadow({mode: shadowMode});
  } else {
   this.root = host.shadowRoot || null;
  }
  this._cleanups = [];
  this._abortController = null;
  this._liveRegionEl = null;
 }

 /** Skapar/returnerar en `AbortController` vars `signal` avbryts vid `disconnectedCallback`. */
 createLifecycleAbortSignal() {
  this._abortController?.abort?.();
  if (typeof AbortController === 'function') {
   this._abortController = new AbortController();
   return this._abortController.signal;
  }
  return undefined;
 }

 /** Registrerar en cleanup-funktion som körs automatiskt vid frånkoppling. */
 trackCleanup(fn) {
  if (typeof fn === 'function') this._cleanups.push(fn);
  return fn;
 }

 /** Kör och tömmer alla registrerade cleanup-funktioner samt avbryter `AbortController`. */
 runLifecycleCleanups() {
  this._abortController?.abort?.();
  this._abortController = null;
  while (this._cleanups.length > 0) {
   const fn = this._cleanups.pop();
   try {
    fn?.();
   } catch {
    // Städa vidare även om en enskild lyssnare redan släppts
   }
  }
 }

 /** Säkerställer en `aria-live="polite"` statusregion i Shadow DOM för skärmläsarmeddelanden. */
 ensureLiveRegion(parentEl = this.root) {
  const existing = this._liveRegionEl || parentEl?.querySelector?.('[data-suite-live-region]');
  if (existing) {
   this._liveRegionEl = existing;
   return existing;
  }
  const doc = globalThis.document;
  if (!doc || !parentEl?.appendChild) return null;
  const el = doc.createElement('div');
  el.setAttribute('data-suite-live-region', '1');
  el.setAttribute('role', 'status');
  el.setAttribute('aria-live', 'polite');
  el.style.cssText = 'position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0;';
  parentEl.appendChild(el);
  this._liveRegionEl = el;
  return el;
 }

 /** Skriver ett statusmeddelande till `aria-live`-regionen. */
 announceLive(message = '') {
  const region = this.ensureLiveRegion();
  if (region) region.textContent = String(message ?? '');
 }

 /** Hämtar rums-ID från angivna attributnamn (t.ex. `room`, `board`). */
 resolveRoomAttribute(attrNames = ['room']) {
  const host = /** @type {{ getAttribute?: (name: string) => string | null }} */ (/** @type {unknown} */ (this));
  for (const name of attrNames) {
   const val = host.getAttribute?.(name);
   if (val && String(val).trim()) return String(val).trim();
  }
  return '';
 }

 /** Hämtar API-basadress från `api-base`, host-adapter eller `server`. */
 resolveHostApiBase(server = '') {
  const host = /** @type {{ getAttribute?: (name: string) => string | null }} */ (/** @type {unknown} */ (this));
  const explicit = host.getAttribute?.('api-base') || '';
  return resolveToolApiBase(server, explicit);
 }

 /**
  * Monterar den slanka facilitator-pillret + popoveren i befintlig `.suite-docbar-right` (ingen extra verktygsrad)
  * och kopplar cleanup automatiskt till elementets livscykel.
  * @param {Parameters<typeof createFacilitateBarController>[0]} [opts]
  */
 attachFacilitateBar(opts = {}) {
  const mountEl = opts.mountEl || this.root?.querySelector?.('.suite-docbar-right') || null;
  const ctrl = createFacilitateBarController({
   ...opts,
   mountEl,
   popoverHostEl: opts.popoverHostEl || this.root
  });
  this.trackCleanup(() => ctrl.destroy());
  return ctrl;
 }
}
