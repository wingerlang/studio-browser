// Gemensam Web Component-bas för Concept-verktygen (`ConceptToolElement`), modalspårning och livscykelstädning.
// Ren ESM utan Node-beroenden eller bundlade modulreferenser.

import {createFacilitateBarController} from './facilitateBar.mjs';
import {resolveToolApiBase} from './hostAdapter.mjs';

export const SUITE_MODAL_CLIP_SEL =
 '.suite-info-backdrop, .suite-shortcuts-backdrop, .suite-ref-popover, .panel-backdrop, .modal-backdrop, .s-modal-backdrop, .mf-backdrop, .suite-mv-backdrop, .suite-ai-backdrop';

function ensureOpenModalSet() {
 if (!globalThis.__conceptOpenSuiteModals || typeof globalThis.__conceptOpenSuiteModals.add !== 'function') {
  globalThis.__conceptOpenSuiteModals = new Set();
 }
 return globalThis.__conceptOpenSuiteModals;
}

/** Registrerar eller avregistrerar en öppen svitmodal (delad över hela sviten). */
export function trackOpenSuiteModal(el, open = true) {
 if (!el) return;
 const set = ensureOpenModalSet();
 if (open) set.add(el);
 else set.delete(el);
}

/** Returnerar antal aktivt anslutna svitmodaler och rensar bortkopplade element. */
export function getOpenSuiteModalsCount() {
 const set = ensureOpenModalSet();
 for (const el of [...set]) {
  if (el?.isConnected === false) set.delete(el);
 }
 return set.size;
}

/** Registrerar ett custom element säkert om taggnamnet inte redan finns definierat. */
export function defineCustomElementOnce(tagName, ctor, registry = globalThis.customElements) {
 if (!registry || typeof registry.get !== 'function' || typeof registry.define !== 'function') return false;
 if (registry.get(tagName)) return false;
 registry.define(tagName, ctor);
 return true;
}

const BaseHtmlElement = typeof globalThis.HTMLElement === 'function' ? globalThis.HTMLElement : class {};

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
