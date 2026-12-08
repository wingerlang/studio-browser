// Värdregistrering, modalspårning och global Ctrl+K/Cmd+K-genväg för kommandopaletten.

import {
 getTopSuiteOverlay,
 handleTopSuiteOverlayEscape,
 hasOpenSuiteOverlay,
 isTopSuiteOverlay,
 trackOpenSuiteModal as trackGlobalModal
} from './toolElementBase.mjs';

export {getTopSuiteOverlay, hasOpenSuiteOverlay};

const registeredHosts = new Map(); // hostEl -> getProvider
const hostListenerCleanups = new Map(); // hostEl -> cleanupFn
const openModalRegistry = new Set();
let lastActiveHost = null;
let activePalette = null;
let pendingPaletteIntent = null;
let globalShortcutInstalled = false;
let paletteHostOpener = null;
let documentPickerOpener = null;

export function setPaletteHostOpener(openerFn) {
 paletteHostOpener = typeof openerFn === 'function' ? openerFn : null;
}

export function setDocumentPickerOpener(openerFn) {
 documentPickerOpener = typeof openerFn === 'function' ? openerFn : null;
}

export function getRegisteredHostProvider(hostEl) {
 return hostEl ? registeredHosts.get(hostEl) : null;
}

export function getActivePalette() {
 return activePalette;
}

export function setActivePalette(pal) {
 activePalette = pal;
}

export function setPendingPaletteIntent(intent) {
 pendingPaletteIntent = intent;
}

export function getLastActiveHost() {
 return lastActiveHost;
}

/** Returnerar `true` när den gemensamma Ctrl+K-kommandopaletten är öppen. */
export function isCommandPaletteOpen() {
 if (activePalette && !activePalette.isClosed() && activePalette.backdrop?.isConnected === false) {
  activePalette.close();
 }
 return Boolean(activePalette && !activePalette.isClosed());
}

/** Registrerar eller avregistrerar en öppen modal-backdrop (även inne i Shadow DOM). */
export function trackOpenSuiteModal(backdropEl, isOpen = true) {
 if (!backdropEl) return;
 if (isOpen) openModalRegistry.add(backdropEl);
 else openModalRegistry.delete(backdropEl);
 trackGlobalModal(backdropEl, isOpen);
}

/** Returnerar `true` när Ctrl+K-paletten eller en gemensam Concept-modal (/about, /revisions, media-viewer) är öppen. */
export function isSuiteModalOpen() {
 if (isCommandPaletteOpen() || hasOpenSuiteOverlay()) return true;
 for (const set of [openModalRegistry, globalThis.__conceptOpenSuiteModals]) {
  if (!set) continue;
  for (const el of [...set]) {
   if (el?.isConnected === false) set.delete(el);
  }
  if (set.size > 0) return true;
 }
 return Boolean(globalThis.document?.querySelector?.('.mf-backdrop, .suite-info-backdrop, .suite-mv-backdrop, .suite-ai-backdrop, .cdl-open-backdrop'));
}

/** Returnerar `true` om en tangentbordshändelse kommer inifrån en gemensam palett eller svit-modal. */
export function isEventInsideSuiteModal(e) {
 if (isSuiteModalOpen()) return true;
 const path = typeof e?.composedPath === 'function' ? e.composedPath() : [e?.target];
 return path.some(
  el =>
   el?.classList?.contains?.('mf-backdrop') ||
   el?.classList?.contains?.('suite-info-backdrop') ||
   el?.classList?.contains?.('suite-mv-backdrop') ||
   el?.classList?.contains?.('suite-ai-backdrop') ||
   el?.classList?.contains?.('cdl-open-backdrop')
 );
}

function isEditableElement(el) {
 return Boolean(el && typeof el.matches === 'function' && el.matches('input, textarea, select, [contenteditable]'));
}

function resolveInnerHostFromPath(path) {
 for (const node of Array.isArray(path) ? path : []) {
  if (node && registeredHosts.has(node)) return node;
 }
 return null;
}

export function resolveEffectiveHost(hostEl) {
 if (!hostEl) return null;
 if (typeof hostEl.getActivePaneElement === 'function') {
  const paneEl = hostEl.getActivePaneElement();
  if (paneEl && (registeredHosts.has(paneEl) || typeof paneEl.openFinder === 'function')) {
   return paneEl;
  }
 }
 return hostEl;
}

function resolveHostForGlobalShortcut(ev) {
 const path = typeof ev?.composedPath === 'function' ? ev.composedPath() : [ev?.target];
 const fromPath = resolveInnerHostFromPath(path);
 if (fromPath) return resolveEffectiveHost(fromPath);

 // Om fokus ligger inne i sidans globala sök/input utanför Concept-verktyg, stjäl inte Ctrl+K
 const target = ev?.target;
 const doc = globalThis.document;
 const neutralTarget = !target || target === doc || target === doc?.body || target === doc?.documentElement || target === globalThis;
 if (!neutralTarget && isEditableElement(target)) return null;

 if (lastActiveHost && registeredHosts.has(lastActiveHost) && lastActiveHost.isConnected !== false) {
  return resolveEffectiveHost(lastActiveHost);
 }

 const connected = [...registeredHosts.keys()].filter(el => el && el.isConnected !== false);
 if (!connected.length) return null;
 const leaf = connected.find(el => typeof el.getActivePaneElement !== 'function');
 return resolveEffectiveHost(leaf || connected[0]);
}

/** @param {EventTarget | null | undefined} node */
function isNodeInsideRegisteredHost(node) {
 let cur = /** @type {(Node & { host?: EventTarget | null }) | null} */ (node && typeof node === 'object' ? node : null);
 while (cur) {
  if (registeredHosts.has(cur)) return true;
  cur = /** @type {(Node & { host?: EventTarget | null }) | null} */ (cur.parentNode || cur.host || null);
 }
 return false;
}

/** @param {KeyboardEvent & { isTrusted?: boolean }} e */
function isAllowedGlobalShortcutEvent(e) {
 if (e.isTrusted !== false) return true;
 const target = e.target;
 const doc = globalThis.document;
 if (!target || target === globalThis || target === doc || target === doc?.body || target === doc?.documentElement) {
  return true;
 }
 const path = typeof e.composedPath === 'function' ? e.composedPath() : [target];
 if (resolveInnerHostFromPath(path) || isNodeInsideRegisteredHost(target)) return true;
 if (activePalette && !activePalette.isClosed() && activePalette.backdrop) {
  return path.includes(activePalette.backdrop) || Boolean(activePalette.backdrop.contains?.(/** @type {Node} */ (target)));
 }
 return false;
}

function onGlobalCommandPaletteKeyDown(e) {
 if (!e || e.defaultPrevented || !isAllowedGlobalShortcutEvent(e)) return;
 if (activePalette && !activePalette.isClosed() && activePalette.backdrop?.isConnected === false) {
  activePalette.close();
 }
 if (e.key === 'Escape' && activePalette && !activePalette.isClosed()) {
  if (hasOpenSuiteOverlay() && !isTopSuiteOverlay(activePalette.backdrop)) return;
  handleTopSuiteOverlayEscape(e, activePalette.backdrop, () => activePalette.handleEscape?.());
  return;
 }
 const mod = Boolean(e.ctrlKey || e.metaKey);
 const key = String(e.key || '').toLowerCase();
 if (!mod || e.altKey || e.shiftKey) return;

 if (key === 'o') {
  const host = resolveHostForGlobalShortcut(e);
  if (!host || !documentPickerOpener) return;
  e.preventDefault();
  e.stopPropagation();
  e.stopImmediatePropagation?.();
  if (activePalette && !activePalette.isClosed()) activePalette.close();
  void documentPickerOpener(host);
  return;
 }

 if (key !== 'k') return;

 if (activePalette && !activePalette.isClosed()) {
  e.preventDefault();
  e.stopPropagation();
  e.stopImmediatePropagation?.();
  activePalette.close();
  return;
 }

 const host = resolveHostForGlobalShortcut(e);
 if (!host) return;
 e.preventDefault();
 e.stopPropagation();
 e.stopImmediatePropagation?.();
 void paletteHostOpener?.(host, {initialMode: 'hybrid'});
}

function ensureGlobalShortcutListener() {
 if (globalShortcutInstalled || typeof globalThis.addEventListener !== 'function') return;
 globalThis.addEventListener('keydown', onGlobalCommandPaletteKeyDown, true);
 globalShortcutInstalled = true;
}

function teardownGlobalShortcutIfEmpty() {
 if (!globalShortcutInstalled || registeredHosts.size > 0) return;
 globalThis.removeEventListener?.('keydown', onGlobalCommandPaletteKeyDown, true);
 globalShortcutInstalled = false;
}

/**
 * Registrerar en Concept-komponent som värd för global `Ctrl+K` / `Cmd+K`-kommandopalett.
 */
export function registerCommandHost(hostEl, getProvider = () => ({})) {
 if (!hostEl || typeof getProvider !== 'function') return () => {};
 registeredHosts.set(hostEl, getProvider);
 ensureGlobalShortcutListener();

 const markActive = () => {
  lastActiveHost = hostEl;
 };
 const cleanups = [];
 if (typeof hostEl.addEventListener === 'function') {
  hostEl.addEventListener('focusin', markActive);
  hostEl.addEventListener('pointerdown', markActive);
  cleanups.push(() => {
   hostEl.removeEventListener('focusin', markActive);
   hostEl.removeEventListener('pointerdown', markActive);
  });
 }
 if (hostEl.root && typeof hostEl.root.addEventListener === 'function') {
  hostEl.root.addEventListener('focusin', markActive);
  hostEl.root.addEventListener('pointerdown', markActive);
  cleanups.push(() => {
   hostEl.root.removeEventListener('focusin', markActive);
   hostEl.root.removeEventListener('pointerdown', markActive);
  });
 }
 hostListenerCleanups.get(hostEl)?.();
 hostListenerCleanups.set(hostEl, () => {
  for (const fn of cleanups) fn();
 });

 return () => {
  registeredHosts.delete(hostEl);
  hostListenerCleanups.get(hostEl)?.();
  hostListenerCleanups.delete(hostEl);
  if (lastActiveHost === hostEl) lastActiveHost = null;
  teardownGlobalShortcutIfEmpty();
 };
}

export function listRegisteredCommandHosts() {
 return [...registeredHosts.keys()];
}

/** Läser och rensar en väntande palett-intention (t.ex. öppna via Ctrl+K i hybrid-läge i stället för rent Infoga-läge). */
export function consumePendingPaletteIntent() {
 const cur = pendingPaletteIntent;
 pendingPaletteIntent = null;
 return cur;
}
