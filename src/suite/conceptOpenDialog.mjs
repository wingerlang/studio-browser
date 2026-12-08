// Klassisk in-app "Öppna tidigare / Växla fil" (Ctrl+O) för alla Concept-program (T-1860).
// Ren webbläsarkompatibel ESM (< 500 rader, 0 .innerHTML =, 0 any, 0 node:*).

import {createConceptToolBadge} from './conceptAppIcons.mjs';
import {getConceptToolMeta, normalizeToolId} from './conceptDocumentCatalog.mjs';
import {mountConceptDocumentList} from './conceptDocumentList.mjs';
import {getHostAdapter} from './hostAdapter.mjs';
import {resolveElementThemeMode, syncOverlayThemeMode} from './themes.mjs';
import {handleTopSuiteOverlayEscape, pushSuiteOverlay, removeSuiteOverlay} from './toolElementBase.mjs';

/** @typedef {import('../types/suite.d.mts').ConceptDocumentAudienceOptions} ConceptDocumentAudienceOptions */
/** @typedef {import('../types/suite.d.mts').ConceptDocumentListItem} ConceptDocumentListItem */
/** @typedef {import('../types/suite.d.mts').ConceptDocumentSegment} ConceptDocumentSegment */

const OPEN_DIALOG_CSS = `
.cdl-open-backdrop {
 position: fixed; inset: 0; z-index: 1260; background: rgba(4, 6, 11, 0.72);
 backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px);
 display: flex; align-items: flex-start; justify-content: center;
 padding: clamp(24px, 7vh, 68px) 16px 24px; overflow: hidden;
}
.cdl-open-dialog {
 width: min(960px, calc(100vw - 32px)); max-height: min(82vh, 680px);
 display: flex; flex-direction: column; overflow: hidden;
 background: #0d111a; color: #f3f5f8; border: 1px solid rgba(226, 232, 240, 0.16);
 border-radius: 0; padding: 16px 18px; gap: 12px;
 box-shadow: 0 28px 72px rgba(0, 0, 0, 0.65); font-family: system-ui, -apple-system, sans-serif;
}
.cdl-open-backdrop[data-theme-mode="light"], :host([data-theme-mode="light"]) .cdl-open-backdrop { background: rgba(15, 23, 42, 0.42); }
.cdl-open-dialog[data-cdl-theme="light"], .cdl-open-dialog[data-theme-mode="light"], :host([data-theme-mode="light"]) .cdl-open-dialog {
 background: #ffffff; color: #0f172a; border-color: rgba(15, 23, 42, 0.14);
 box-shadow: 0 24px 64px rgba(15, 23, 42, 0.22);
}
.cdl-open-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-shrink: 0; }
.cdl-open-title { margin: 0; font-size: 14.5px; font-weight: 700; display: flex; align-items: center; gap: 8px; }
.cdl-open-hint { font-size: 11.5px; color: #94a3b8; margin-left: auto; }
.cdl-open-dialog[data-cdl-theme="light"] .cdl-open-hint, .cdl-open-dialog[data-theme-mode="light"] .cdl-open-hint, :host([data-theme-mode="light"]) .cdl-open-hint { color: #475569; }
.cdl-open-close {
 border: 1px solid rgba(148, 163, 184, 0.25); background: transparent; color: inherit;
 border-radius: 0; width: 28px; height: 28px; cursor: pointer; font-size: 16px;
 display: inline-flex; align-items: center; justify-content: center;
}
.cdl-open-close:hover { background: rgba(148, 163, 184, 0.14); }
.cdl-open-list-mount { min-height: 0; flex: 1; display: flex; flex-direction: column; overflow: hidden; }
.cdl-open-list-mount .cdl-root { min-height: 0; flex: 1; display: flex; flex-direction: column; }
.cdl-open-list-mount .cdl-rows { flex: 1; min-height: 0; overflow-y: auto; max-height: 440px; }
`;

let activeDialogHandle = null;

function el(doc, tag, attrs = {}, children = []) {
 const node = doc.createElement(tag);
 for (const [k, v] of Object.entries(attrs || {})) {
  if (v === undefined || v === null || v === false) continue;
  if (k === 'class') node.className = String(v);
  else if (k === 'text') node.textContent = String(v);
  else node.setAttribute(k, v === true ? '' : String(v));
 }
 for (const c of Array.isArray(children) ? children : [children]) {
  if (c !== null && c !== undefined && c !== false) node.append(typeof c === 'string' ? doc.createTextNode(c) : c);
 }
 return node;
}

function ensureOpenDialogStyles(rootOrDoc) {
 if (!rootOrDoc || typeof rootOrDoc !== 'object') return;
 const doc = 'createElement' in rootOrDoc ? rootOrDoc : rootOrDoc.ownerDocument;
 if (!doc || typeof doc.createElement !== 'function') return;
 const rootNode = typeof rootOrDoc.getRootNode === 'function' ? rootOrDoc.getRootNode() : rootOrDoc;
 const isShadow = (typeof ShadowRoot !== 'undefined' && rootNode instanceof ShadowRoot) || (rootNode?.nodeType === 11 && 'host' in rootNode);
 const target = /** @type {Document | HTMLElement | ShadowRoot} */ (isShadow ? rootNode : doc.head || doc.body || rootOrDoc);
 if (typeof target.querySelector === 'function' && target.querySelector('[data-cdl-open-styles="1"]')) return;
 const styleEl = doc.createElement('style');
 styleEl.setAttribute?.('data-cdl-open-styles', '1');
 styleEl.textContent = OPEN_DIALOG_CSS;
 if (typeof target.append === 'function') target.append(styleEl);
 else target.appendChild?.(styleEl);
}

/** Returnerar `true` om klassiska Öppna-väljaren är öppen just nu. */
export function isConceptOpenDialogOpen() {
 if (activeDialogHandle && !activeDialogHandle.isClosed() && activeDialogHandle.backdrop?.isConnected === false) {
  activeDialogHandle.close();
  activeDialogHandle = null;
 }
 return Boolean(activeDialogHandle && !activeDialogHandle.isClosed());
}

/**
 * Öppnar klassisk "Öppna tidigare / Växla fil"-modal driven av 1-radslistan (`T-1860`).
 * @param {HTMLElement | ShadowRoot | null} mountEl
 * @param {{
 *  tool?: string,
 *  initialSegment?: ConceptDocumentSegment,
 *  initialQuery?: string,
 *  activeDocumentId?: string | null,
 *  audienceView?: boolean,
 *  circles?: ConceptDocumentAudienceOptions['circles'],
 *  blockedCircleUuids?: Iterable<string> | null,
 *  themeMode?: 'dark' | 'light',
 *  themeSourceEl?: Node | Element | ShadowRoot | null,
 *  items?: ReadonlyArray<ConceptDocumentListItem | Record<string, unknown>>,
 *  loadDocuments?: ((opts?: Record<string, unknown>) => Promise<ReadonlyArray<Record<string, unknown>>>) | null,
 *  pinnedIds?: ReadonlyArray<string>,
 *  recentOpenedFallbackMap?: Record<string, number>,
 *  onOpenDocument?: ((item: ConceptDocumentListItem) => void | Promise<unknown>) | null,
 *  onCreateNew?: ((tool: string) => void | Promise<unknown>) | null,
 *  onTogglePin?: ((item: ConceptDocumentListItem, nextPinned: boolean) => unknown | Promise<unknown>) | null,
 *  onClose?: (() => void) | null
 * }} [opts]
 */
export function openConceptDocumentDialog(mountEl, opts = {}) {
 const root = mountEl || globalThis.document?.body;
 const doc = root?.ownerDocument || globalThis.document;
 if (!root || !doc) return null;

 if (activeDialogHandle && !activeDialogHandle.isClosed()) {
  activeDialogHandle.close();
 }
 root.querySelectorAll?.('.cdl-open-backdrop')?.forEach?.(n => {
  removeSuiteOverlay(n);
  n.remove();
 });

 ensureOpenDialogStyles(root);

 const initialTool = opts.tool && opts.tool !== 'all' ? normalizeToolId(opts.tool) : 'all';
 const toolMeta = initialTool !== 'all' ? getConceptToolMeta(initialTool) : null;
 const themeSource = opts.themeSourceEl || mountEl;
 const themeMode = opts.themeMode === 'light' || opts.themeMode === 'dark' ? opts.themeMode : resolveElementThemeMode(themeSource);
 const hostAdapter = getHostAdapter();

 let closed = false;
 const backdrop = el(doc, 'div', {
  class: 'cdl-open-backdrop',
  role: 'dialog',
  'aria-modal': 'true',
  'aria-label': toolMeta ? `Öppna ${toolMeta.name}-dokument` : 'Öppna dokument'
 });
 syncOverlayThemeMode(backdrop, themeSource, themeMode);
 const titleText = toolMeta ? `Öppna ${toolMeta.fullLabel}` : 'Öppna Concept-dokument';
 const closeBtn = el(doc, 'button', {type: 'button', class: 'cdl-open-close', 'aria-label': 'Stäng (Esc)', text: '×'});
 const listMount = el(doc, 'div', {class: 'cdl-open-list-mount'});
 const dialog = el(doc, 'div', {class: 'cdl-open-dialog', 'data-cdl-theme': themeMode, 'data-theme-mode': themeMode}, [
  el(doc, 'div', {class: 'cdl-open-head'}, [
   el(doc, 'h2', {class: 'cdl-open-title'}, [toolMeta ? createConceptToolBadge(doc, toolMeta.id, {size: 22, iconSize: 13, themeMode}) : null, titleText]),
   el(doc, 'span', {class: 'cdl-open-hint', text: '↑↓ Välj · Enter Öppna · Esc Stäng'}),
   closeBtn
  ]),
  listMount
 ]);
 backdrop.append(dialog);

 const close = () => {
  if (closed) return;
  closed = true;
  listHandle.destroy();
  removeSuiteOverlay(backdrop);
  globalThis.removeEventListener?.('keydown', onKeyDown, true);
  backdrop.remove();
  if (activeDialogHandle === handle) activeDialogHandle = null;
  opts.onClose?.();
 };

 let basePinnedIds = Array.isArray(opts.pinnedIds) ? opts.pinnedIds.map(String) : [];
 let baseItems = Array.isArray(opts.items) ? [...opts.items] : [];
 const localPinOverrides = new Map();
 const pinSeq = new Map();
 const applyPinOverrides = (items, pinnedIds) => {
  const nextPinned = new Set(pinnedIds.map(String));
  const nextItems = items.map(it => {
   const id = String(it?.uuid || it?.id || '');
   if (!id || !localPinOverrides.has(id)) return it;
   const pinned = Boolean(localPinOverrides.get(id));
   if (pinned) nextPinned.add(id);
   else nextPinned.delete(id);
   return {...it, isPinned: pinned, is_pinned: pinned, pinned};
  });
  return {items: nextItems, pinnedIds: [...nextPinned]};
 };
 const syncList = () => {
  if (closed) return;
  const applied = applyPinOverrides(baseItems, basePinnedIds);
  listHandle.update({items: applied.items, pinnedIds: applied.pinnedIds});
 };

 const listHandle = mountConceptDocumentList(listMount, {
  items: baseItems,
  segment: opts.initialSegment || 'recently_modified',
  tool: initialTool,
  query: opts.initialQuery || '',
  activeDocumentId: opts.activeDocumentId ?? null,
  audienceView: Boolean(opts.audienceView),
  circles: opts.circles,
  blockedCircleUuids: opts.blockedCircleUuids,
  themeMode,
  pinnedIds: basePinnedIds,
  recentOpenedFallbackMap: opts.recentOpenedFallbackMap || {},
  showControls: true,
  showSegments: true,
  showSearch: true,
  showToolFilter: true,
  showAllToolsToggle: true,
  showNewButton: true,
  newButtonLabel: toolMeta ? `+ Nytt tomt ${toolMeta.name}` : '+ Nytt tomt dokument',
  onOpenDocument: async item => {
   close();
   if (typeof opts.onOpenDocument === 'function') await opts.onOpenDocument(item);
   else if (typeof hostAdapter.openDocument === 'function') await hostAdapter.openDocument(item);
  },
  onTogglePin: async (item, nextPinned) => {
   const docId = String(item?.uuid || item?.id || '');
   const seq = docId ? (pinSeq.get(docId) || 0) + 1 : 0;
   const hadOverride = docId ? localPinOverrides.has(docId) : false;
   const prevOverride = docId ? localPinOverrides.get(docId) : undefined;
   if (docId) {
    pinSeq.set(docId, seq);
    localPinOverrides.set(docId, Boolean(nextPinned));
    syncList();
   }
   try {
    let res;
    if (typeof opts.onTogglePin === 'function') res = await opts.onTogglePin(item, nextPinned);
    else if (typeof hostAdapter.togglePinDocument === 'function') res = await hostAdapter.togglePinDocument(item.uuid, nextPinned);
    if (res === false && !closed && docId && pinSeq.get(docId) === seq) {
     if (hadOverride) localPinOverrides.set(docId, prevOverride);
     else localPinOverrides.delete(docId);
     syncList();
    }
   } catch {
    if (!closed && docId && pinSeq.get(docId) === seq) {
     if (hadOverride) localPinOverrides.set(docId, prevOverride);
     else localPinOverrides.delete(docId);
     syncList();
    }
   }
  },
  onCreateNew: async targetTool => {
   close();
   if (typeof opts.onCreateNew === 'function') {
    await opts.onCreateNew(targetTool);
   } else if (typeof hostAdapter.createDocument === 'function') {
    const created = await hostAdapter.createDocument({tool: targetTool, visibility: 'personal'});
    if (created && typeof hostAdapter.openDocument === 'function') {
     await hostAdapter.openDocument(/** @type {ConceptDocumentListItem} */ (/** @type {unknown} */ (created)));
    }
   }
  }
 });

 const onKeyDown = ev => {
  if (backdrop.isConnected === false) return close();
  if (ev.key === 'Escape') {
   handleTopSuiteOverlayEscape(ev, backdrop, close);
  }
 };

 closeBtn.addEventListener('click', close);
 backdrop.addEventListener('click', ev => {
  if (ev.target === backdrop) close();
 });
 globalThis.addEventListener?.('keydown', onKeyDown, true);
 pushSuiteOverlay({el: backdrop, kind: 'open-dialog', close});
 root.append(backdrop);
 listHandle.focusSearch();

 const loader =
  typeof opts.loadDocuments === 'function' ? opts.loadDocuments : typeof hostAdapter.listDocuments === 'function' ? hostAdapter.listDocuments : null;
 if (loader) {
  const loaderOpts = {
   audienceView: Boolean(opts.audienceView),
   ...(opts.circles !== undefined ? {circles: opts.circles} : {}),
   ...(opts.blockedCircleUuids !== undefined ? {blockedCircleUuids: opts.blockedCircleUuids} : {}),
   limit: 500
  };
  Promise.resolve(loader(loaderOpts))
   .then(docs => {
    if (!closed && Array.isArray(docs)) {
     baseItems = docs;
     syncList();
    }
   })
   .catch(() => {});
 }

 const handle = {
  close,
  isClosed: () => closed,
  list: listHandle,
  backdrop
 };
 activeDialogHandle = handle;
 return handle;
}

/** Öppnar Öppna-väljaren direkt från Concept Hub med bevarad Audience View och tema. */
export function openHubDocumentPicker(mountEl, ctrl, controllerOrOpts, themeMode) {
 const vmNow = ctrl.getViewModel();
 const docs = Array.isArray(controllerOrOpts?.documents) ? controllerOrOpts.documents : Array.isArray(controllerOrOpts?.items) ? controllerOrOpts.items : [];
 return openConceptDocumentDialog(mountEl?.ownerDocument?.body || mountEl, {
  tool: typeof controllerOrOpts?.tool === 'string' ? controllerOrOpts.tool : 'all',
  items: docs,
  audienceView: vmNow.audienceView,
  circles: controllerOrOpts?.circles ?? vmNow.circles,
  blockedCircleUuids: controllerOrOpts?.blockedCircleUuids ?? vmNow.blockedCircleUuids,
  themeMode,
  themeSourceEl: mountEl,
  onOpenDocument: item => /** @type {Function | undefined} */ (controllerOrOpts?.onOpenConcept)?.(item.uuid),
  onCreateNew: targetTool => /** @type {Function | undefined} */ (controllerOrOpts?.onCreateDocument)?.(targetTool)
 });
}
