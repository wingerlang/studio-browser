// Enhetlig addon-host för Concept-svitens verktyg i fristående och inbäddat läge (T-1861).
// Ren browser-ESM (< 500 rader, 0 innerHTML, 0 any, 0 node:*).

import {resolveToolAddons} from '../core/toolAddons.mjs';
import {COMMAND_COLLECT_EVENT} from './commands.mjs';

/** @typedef {import('../types/suite.d.mts').ConceptToolAddonContext} ConceptToolAddonContext */
/** @typedef {import('../types/suite.d.mts').ConceptToolAddonHostHandle} ConceptToolAddonHostHandle */
/** @typedef {import('../types/suite.d.mts').ConceptToolAddonHostOptions} ConceptToolAddonHostOptions */

const ADDON_HOST_CSS = `
.cta-host {
 --cta-bg: rgba(15, 23, 42, 0.72);
 --cta-border: rgba(148, 163, 184, 0.24);
 --cta-text: #f1f5f9;
 --cta-muted: #94a3b8;
 --cta-accent: #38bdf8;
 display: flex; flex-wrap: wrap; align-items: center; gap: 6px; padding: 5px 8px;
 border-radius: 9px; border: 1px solid var(--cta-border); background: var(--cta-bg);
 color: var(--cta-text); font-family: system-ui, -apple-system, sans-serif; font-size: 11.5px;
 position: relative;
}
.cta-host[data-cta-theme="light"], :host([data-theme-mode="light"]) .cta-host, [data-theme-mode="light"] .cta-host {
 --cta-bg: rgba(248, 250, 252, 0.96);
 --cta-border: rgba(15, 23, 42, 0.14);
 --cta-text: #0f172a;
 --cta-muted: #475569;
 --cta-accent: #0369a1;
}
.cta-btn {
 height: 26px; padding: 0 8px; border-radius: 7px; border: 1px solid var(--cta-border);
 background: rgba(255, 255, 255, 0.04); color: var(--cta-text); font: inherit; font-weight: 600;
 cursor: pointer; display: inline-flex; align-items: center; gap: 4px; white-space: nowrap;
}
.cta-host[data-cta-theme="light"] .cta-btn, :host([data-theme-mode="light"]) .cta-btn, [data-theme-mode="light"] .cta-btn {
 background: #ffffff;
}
.cta-btn:hover:not(:disabled) { border-color: var(--cta-accent); }
.cta-btn.is-active { border-color: var(--cta-accent); background: rgba(56, 189, 248, 0.16); }
.cta-host[data-cta-theme="light"] .cta-btn.is-active, :host([data-theme-mode="light"]) .cta-btn.is-active, [data-theme-mode="light"] .cta-btn.is-active {
 background: rgba(3, 105, 161, 0.12);
}
.cta-btn.is-picker { border-style: dashed; color: var(--cta-muted); }
.cta-btn:disabled { opacity: 0.45; cursor: not-allowed; }
.cta-picker {
 width: 100%; display: flex; flex-wrap: wrap; gap: 5px; padding-top: 5px;
 border-top: 1px dashed var(--cta-border);
}
.cta-empty { color: var(--cta-muted); font-size: 11px; }
@media (prefers-reduced-motion: reduce) { .cta-btn { transition: none !important; } }
`;

function el(doc, tag, attrs = {}, children = []) {
 const node = doc.createElement(tag);
 for (const [k, v] of Object.entries(attrs || {})) {
  if (v === undefined || v === null || v === false) continue;
  if (k === 'class') node.className = String(v);
  else if (k === 'text') node.textContent = String(v);
  else if (k === 'disabled') /** @type {HTMLButtonElement} */ (node).disabled = Boolean(v);
  else node.setAttribute(k, v === true ? '' : String(v));
 }
 for (const child of Array.isArray(children) ? children : [children]) {
  if (child !== null && child !== undefined && child !== false) {
   node.append(typeof child === 'string' ? doc.createTextNode(child) : child);
  }
 }
 return node;
}

/** Injicerar CSS för addon-host idempotent utan `.innerHTML =`. */
export function ensureToolAddonHostStyles(rootOrDoc) {
 if (!rootOrDoc || typeof rootOrDoc !== 'object') return false;
 const doc = 'createElement' in rootOrDoc ? rootOrDoc : rootOrDoc.ownerDocument;
 if (!doc || typeof doc.createElement !== 'function') return false;
 const rootNode = typeof rootOrDoc.getRootNode === 'function' ? rootOrDoc.getRootNode() : rootOrDoc;
 const isShadow = (typeof ShadowRoot !== 'undefined' && rootNode instanceof ShadowRoot) || (rootNode?.nodeType === 11 && 'host' in rootNode);
 const target = /** @type {Document | HTMLElement | ShadowRoot} */ (isShadow ? rootNode : doc.head || doc.body || rootOrDoc);
 if (typeof target.querySelector === 'function' && target.querySelector('[data-cta-styles="1"]')) return true;
 if (typeof target.append !== 'function' && typeof target.appendChild !== 'function') return false;
 const styleEl = doc.createElement('style');
 styleEl.setAttribute?.('data-cta-styles', '1');
 styleEl.textContent = ADDON_HOST_CSS;
 if (typeof target.append === 'function') target.append(styleEl);
 else target.appendChild(styleEl);
 return true;
}

/**
 * Monterar en isolerad addon-verktygsrad med valbar kontextuell addon-väljare ("+ Verktyg") i `embeddedBar`.
 * @param {HTMLElement | ShadowRoot | null} mountEl
 * @param {ConceptToolAddonHostOptions} [initialOpts]
 * @returns {ConceptToolAddonHostHandle}
 */
export function mountToolAddonHost(mountEl, initialOpts = /** @type {ConceptToolAddonHostOptions} */ ({tool: 'ark'})) {
 const doc = mountEl?.ownerDocument || globalThis.document;
 const state = {
  tool: initialOpts.tool || 'ark',
  hostTool: initialOpts.hostTool || '',
  documentId: initialOpts.documentId ?? null,
  embedded: Boolean(initialOpts.embedded),
  surface: initialOpts.surface || (initialOpts.embedded ? 'embeddedBar' : 'toolbar'),
  canEdit: initialOpts.canEdit !== false,
  audienceView: Boolean(initialOpts.audienceView),
  capabilities: initialOpts.capabilities || [],
  themeMode: /** @type {'dark' | 'light'} */ (initialOpts.themeMode === 'light' ? 'light' : 'dark'),
  doc: initialOpts.doc || null,
  activeAddonIds: Array.isArray(initialOpts.activeAddonIds) ? [...initialOpts.activeAddonIds] : null,
  allowPickAddons: initialOpts.allowPickAddons !== false,
  registry: initialOpts.registry || null,
  dispatchOp: initialOpts.dispatchOp || null,
  openUrl: initialOpts.openUrl || null,
  toast: initialOpts.toast || null,
  onAddonSelectionChange: initialOpts.onAddonSelectionChange || null,
  pickerOpen: false
 };

 const buildCtx = () =>
  /** @type {ConceptToolAddonContext} */ ({
   tool: state.tool,
   hostTool: state.hostTool || undefined,
   documentId: state.documentId,
   embedded: state.embedded,
   canEdit: state.canEdit,
   audienceView: state.audienceView,
   capabilities: state.capabilities,
   doc: state.doc,
   dispatchOp: state.dispatchOp,
   openUrl: state.openUrl,
   toast: state.toast
  });

 const resolveNow = () => {
  const ctx = buildCtx();
  const res = state.registry
   ? state.registry.resolveItems(ctx, {surface: state.surface, addonIds: state.activeAddonIds})
   : resolveToolAddons(ctx, {surface: state.surface, addonIds: state.activeAddonIds});
  return {ctx, ...res};
 };

 function render() {
  if (!mountEl || !doc) return;
  ensureToolAddonHostStyles(mountEl);
  const {addons, selectedAddons, items} = resolveNow();

  const bar = el(doc, 'div', {
   class: 'cta-host',
   role: 'toolbar',
   'aria-label': `Verktygs-addons för ${state.tool}`,
   'data-cta-tool': state.tool,
   'data-cta-surface': state.surface,
   'data-cta-theme': state.themeMode
  });

  if (items.length === 0) {
   bar.append(el(doc, 'span', {class: 'cta-empty', text: 'Inga verktyg valda'}));
  } else {
   for (const item of items) {
    bar.append(
     el(doc, 'button', {
      type: 'button',
      class: `cta-btn${item.active ? ' is-active' : ''}`,
      'data-cta-item': item.id,
      'data-cta-addon': item.addonId,
      disabled: Boolean(item.disabled) || !state.canEdit,
      title: item.description || `${item.addonTitle}: ${item.label}`,
      text: `${item.icon ? `${item.icon} ` : ''}${item.label}`
     })
    );
   }
  }

  if (state.allowPickAddons && addons.length > 0) {
   bar.append(
    el(doc, 'button', {
     type: 'button',
     class: `cta-btn is-picker${state.pickerOpen ? ' is-active' : ''}`,
     'data-cta-toggle-picker': '1',
     'aria-expanded': state.pickerOpen ? 'true' : 'false',
     text: '+ Verktyg'
    })
   );
  }

  if (state.pickerOpen && addons.length > 0) {
   const activeSet = new Set(selectedAddons.map(a => a.id));
   bar.append(
    el(
     doc,
     'div',
     {class: 'cta-picker', 'data-cta-picker-list': '1'},
     addons.map(addon =>
      el(doc, 'button', {
       type: 'button',
       class: `cta-btn${activeSet.has(addon.id) ? ' is-active' : ''}`,
       'data-cta-pick-addon': addon.id,
       'aria-pressed': activeSet.has(addon.id) ? 'true' : 'false',
       title: addon.description || addon.title,
       text: `${activeSet.has(addon.id) ? '✓ ' : '+ '}${addon.icon ? `${addon.icon} ` : ''}${addon.title}`
      })
     )
    )
   );
  }

  mountEl.replaceChildren(bar);
 }

 const toggleAddon = (addonId, force) => {
  const {addons, selectedAddons} = resolveNow();
  const currentSet = new Set((state.activeAddonIds ?? selectedAddons.map(a => a.id)).filter(Boolean));
  const nextActive = typeof force === 'boolean' ? force : !currentSet.has(addonId);
  if (nextActive) currentSet.add(addonId);
  else currentSet.delete(addonId);
  const ordered = addons.map(a => a.id).filter(id => currentSet.has(id));
  state.activeAddonIds = ordered;
  state.onAddonSelectionChange?.(ordered);
  render();
 };

 const onClick = ev => {
  const btn = ev.target?.closest?.('button');
  if (!btn) return;
  if (btn.getAttribute('data-cta-toggle-picker') === '1') {
   state.pickerOpen = !state.pickerOpen;
   render();
   return;
  }
  const pickAddonId = btn.getAttribute('data-cta-pick-addon');
  if (pickAddonId) {
   toggleAddon(pickAddonId);
   return;
  }
  const itemId = btn.getAttribute('data-cta-item');
  if (itemId) {
   const {ctx, items} = resolveNow();
   const hit = items.find(i => i.id === itemId);
   if (hit && !hit.disabled && state.canEdit) {
    void Promise.resolve(hit.run(ctx)).then(() => render());
   }
  }
 };

 mountEl?.addEventListener?.('click', onClick);
 render();

 return {
  update(patch = {}) {
   Object.assign(state, patch);
   if (Array.isArray(patch.activeAddonIds)) state.activeAddonIds = [...patch.activeAddonIds];
   render();
  },
  getActiveAddonIds() {
   return resolveNow().selectedAddons.map(a => a.id);
  },
  toggleAddon,
  render,
  destroy() {
   mountEl?.removeEventListener?.('click', onClick);
   mountEl?.replaceChildren?.();
  }
 };
}

/**
 * Kopplar registrerade addons för ett verktyg direkt till Ctrl+K-kommandopaletten via `concept-command-collect`.
 * @param {HTMLElement | null} hostEl
 * @param {() => ConceptToolAddonContext} getContext
 */
export function bridgeAddonsToCommandPalette(hostEl, getContext) {
 if (!hostEl || typeof hostEl.addEventListener !== 'function' || typeof getContext !== 'function') return () => {};
 const onCollect = ev => {
  const collector = ev?.detail;
  if (!collector || typeof collector.addCommand !== 'function') return;
  const ctx = {...getContext(), embedded: false};
  const {items} = resolveToolAddons(ctx, {surface: 'commandPalette'});
  for (const item of items) {
   collector.addCommand({
    id: `addon:${item.addonId}:${item.id}`,
    trigger: `/${item.id.replace(/[^a-z0-9_-]/gi, '-')}`,
    label: item.label,
    icon: item.icon || '⚙',
    category: item.addonTitle,
    desc: item.description || item.addonTitle,
    aliases: item.aliases || [item.addonTitle, item.id],
    isAvailable: () => !item.disabled,
    run: () => item.run(ctx)
   });
  }
 };
 hostEl.addEventListener(COMMAND_COLLECT_EVENT, onCollect);
 return () => hostEl.removeEventListener(COMMAND_COLLECT_EVENT, onCollect);
}

/** Bygger snabbmeny-poster för `openContextMenu` från registrerade verktygs-addons. @param {ConceptToolAddonContext} ctx */
export function buildAddonContextMenuItems(ctx) {
 const {items} = resolveToolAddons(ctx, {surface: 'contextMenu'});
 return items.map(item => ({
  id: item.id,
  label: `${item.icon ? `${item.icon} ` : ''}${item.label}`,
  hint: item.hint || item.addonTitle,
  disabled: Boolean(item.disabled) || ctx.canEdit === false,
  danger: Boolean(item.dangerous),
  onSelect: () => item.run(ctx)
 }));
}
