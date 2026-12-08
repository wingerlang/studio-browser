// Återanvändbar ultrakompakt 1-rads dokumentlista (~36 px/rad) för Concept (T-1859).
// Ren browser-ESM (< 500 rader, 0 .innerHTML =, 0 any, 0 node:*).

import {createConceptToolBadge, createConceptToolIconSvg} from './conceptAppIcons.mjs';
import {
 CONCEPT_DOCUMENT_SEGMENTS,
 CONCEPT_TOOL_META,
 describeDocumentHome,
 describeDocumentSharing,
 formatRelativeSwedishTime,
 getConceptToolMeta,
 queryConceptDocuments
} from './conceptDocumentCatalog.mjs';
import {captureInputSelection, getDeepActiveElement, restoreInputFocusAndSelection} from './toolElementBase.mjs';

/** @typedef {import('../types/suite.d.mts').ConceptDocumentHomeKind} ConceptDocumentHomeKind */
/** @typedef {import('../types/suite.d.mts').ConceptDocumentListItem} ConceptDocumentListItem */
/** @typedef {import('../types/suite.d.mts').ConceptDocumentListOptions} ConceptDocumentListOptions */
/** @typedef {import('../types/suite.d.mts').ConceptDocumentSegment} ConceptDocumentSegment */
/** @typedef {import('../types/suite.d.mts').MountedConceptDocumentListHandle} MountedConceptDocumentListHandle */

const LIST_CSS = `
.cdl-root {
 --cdl-bg: transparent; --cdl-row-hover: rgba(148, 163, 184, 0.08); --cdl-row-active: rgba(122, 184, 255, 0.13);
 --cdl-border: rgba(226, 232, 240, 0.1); --cdl-text: #f3f5f8; --cdl-muted: #96a2b5;
 --cdl-pill: rgba(226, 232, 240, 0.07); --cdl-accent: #7ab8ff; --cdl-star: #f59e0b;
 color: var(--cdl-text); font-family: inherit; display: grid; gap: 8px; min-width: 0;
}
.cdl-root[data-cdl-theme="light"], :host([data-theme-mode="light"]) .cdl-root, [data-theme-mode="light"] .cdl-root {
 --cdl-row-hover: rgba(15, 23, 42, 0.04); --cdl-row-active: rgba(3, 105, 161, 0.09);
 --cdl-border: rgba(15, 23, 42, 0.1); --cdl-text: #0f172a; --cdl-muted: #475569;
 --cdl-pill: rgba(15, 23, 42, 0.055); --cdl-accent: #0369a1;
}
.cdl-controls { display: grid; gap: 6px; min-width: 0; }
.cdl-top-row { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
.cdl-search {
 flex: 1 1 200px; min-width: 150px; height: 32px; padding: 0 10px;
 border-radius: 2px; border: 1px solid var(--cdl-border);
 background: rgba(15, 23, 42, 0.28); color: var(--cdl-text); font: inherit; font-size: 12.5px;
 transition: border-color 140ms ease;
}
.cdl-search:focus { outline: none; border-color: var(--cdl-accent); }
.cdl-root[data-cdl-theme="light"] .cdl-search, :host([data-theme-mode="light"]) .cdl-search, [data-theme-mode="light"] .cdl-search { background: #ffffff; }
.cdl-btn, .cdl-seg-btn {
 height: 28px; padding: 0 9px; border-radius: 2px; border: 1px solid var(--cdl-border);
 background: transparent; color: var(--cdl-muted); font: inherit; font-size: 11.5px; font-weight: 600;
 cursor: pointer; display: inline-flex; align-items: center; gap: 5px; white-space: nowrap;
 transition: background-color 140ms ease, border-color 140ms ease, color 140ms ease;
}
.cdl-btn:hover, .cdl-seg-btn:hover { color: var(--cdl-text); background: var(--cdl-row-hover); }
.cdl-seg-btn.is-active, .cdl-btn.is-active { border-color: var(--cdl-accent); background: var(--cdl-row-active); color: var(--cdl-text); }
.cdl-btn-new { border-color: rgba(16, 185, 129, 0.45); color: #34d399; }
.cdl-root[data-cdl-theme="light"] .cdl-btn-new, :host([data-theme-mode="light"]) .cdl-btn-new, [data-theme-mode="light"] .cdl-btn-new { color: #047857; border-color: rgba(4, 120, 87, 0.42); }
.cdl-seg-row, .cdl-tool-row { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; }
.cdl-rows { display: grid; border: 1px solid var(--cdl-border); border-radius: 0; overflow-x: hidden; overflow-y: auto; min-height: 0; container-type: inline-size; }
.cdl-row {
 display: grid; grid-template-columns: 24px minmax(180px, 1fr) auto auto 24px;
 align-items: center; gap: 8px; min-height: 36px; padding: 5px 8px;
 border-bottom: 1px solid var(--cdl-border); background: transparent; color: inherit;
 cursor: pointer; text-align: left; font-size: 12.5px; min-width: 0; transition: background-color 140ms ease;
}
.cdl-row:last-child { border-bottom: 0; }
.cdl-row:hover, .cdl-row.is-selected { background: var(--cdl-row-hover); }
.cdl-row.is-current { background: var(--cdl-row-active); }
.cdl-title { font-weight: 600; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.cdl-context { display: inline-flex; align-items: center; gap: 5px; min-width: 0; }
.cdl-pill {
 display: inline-flex; align-items: center; font-size: 11px; font-weight: 500;
 padding: 1px 6px; border-radius: 2px; border: 1px solid var(--cdl-border); background: transparent; color: var(--cdl-muted);
 max-width: 118px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}
.cdl-time-col { display: inline-flex; align-items: center; gap: 6px; max-width: 148px; min-width: 0; font-variant-numeric: tabular-nums; }
.cdl-meta { font-size: 11px; color: var(--cdl-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.cdl-opened { opacity: 0.78; }
.cdl-pin {
 width: 24px; height: 24px; border-radius: 2px; border: 1px solid transparent; background: transparent;
 color: var(--cdl-muted); cursor: pointer; display: inline-grid; place-items: center; font-size: 13px;
 transition: border-color 140ms ease, color 140ms ease;
}
.cdl-pin.is-pinned { color: var(--cdl-star); }
.cdl-pin:hover { border-color: var(--cdl-border); }
.cdl-empty { margin: 0; padding: 16px 12px; font-size: 12.5px; color: var(--cdl-muted); text-align: center; }
@container (max-width: 780px) {
 .cdl-share, .cdl-opened { display: none; }
 .cdl-home { max-width: 130px; }
 .cdl-time-col { max-width: 130px; }
}
@container (max-width: 500px) {
 .cdl-row { grid-template-columns: 24px minmax(0, 1fr) auto 24px; gap: 8px; }
 .cdl-context { display: none; }
}
@media (max-width: 720px) {
 .cdl-row { grid-template-columns: 24px minmax(0, 1fr) auto 24px; gap: 8px; }
 .cdl-context, .cdl-opened { display: none; }
}
@media (prefers-reduced-motion: reduce) { .cdl-row, .cdl-btn, .cdl-seg-btn, .cdl-search, .cdl-pin { transition: none !important; } }
`;

function el(doc, tag, attrs = {}, children = []) {
 const node = doc.createElement(tag);
 for (const [k, v] of Object.entries(attrs || {})) {
  if (v === undefined || v === null || v === false) continue;
  if (k === 'class') node.className = String(v);
  else if (k === 'text') node.textContent = String(v);
  else if (k === 'value') /** @type {HTMLInputElement} */ (node).value = String(v);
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

/** Injicerar kompakt CSS för 1-rads dokumentlista idempotent utan `.innerHTML =`. */
export function ensureConceptDocumentListStyles(rootOrDoc) {
 if (!rootOrDoc || typeof rootOrDoc !== 'object') return false;
 const doc = 'createElement' in rootOrDoc ? rootOrDoc : rootOrDoc.ownerDocument;
 if (!doc || typeof doc.createElement !== 'function') return false;
 const rootNode = typeof rootOrDoc.getRootNode === 'function' ? rootOrDoc.getRootNode() : rootOrDoc;
 const isShadow = (typeof ShadowRoot !== 'undefined' && rootNode instanceof ShadowRoot) || (rootNode?.nodeType === 11 && 'host' in rootNode);
 const target = /** @type {Document | HTMLElement | ShadowRoot} */ (isShadow ? rootNode : doc.head || doc.body || rootOrDoc);
 if (typeof target.querySelector === 'function' && target.querySelector('[data-cdl-styles="1"]')) return true;
 if (typeof target.append !== 'function' && typeof target.appendChild !== 'function') return false;
 const styleEl = doc.createElement('style');
 styleEl.setAttribute?.('data-cdl-styles', '1');
 styleEl.textContent = LIST_CSS;
 if (typeof target.append === 'function') target.append(styleEl);
 else target.appendChild(styleEl);
 return true;
}

/**
 * Renderar ren 1-rads dokumentlista i DOM (noll `.innerHTML =`).
 * @param {Document} doc
 * @param {ConceptDocumentListItem[]} items
 * @param {ConceptDocumentListOptions & { selectedIndex?: number }} [opts]
 */
export function renderConceptDocumentListDom(doc, items, opts = {}) {
 const themeMode = opts.themeMode === 'light' ? 'light' : 'dark';
 const segment = opts.segment || 'recently_modified';
 const tool = opts.tool || 'all';
 const query = opts.query || '';
 const now = opts.now ?? Date.now();
 const selectedIndex = Number(opts.selectedIndex ?? -1);

 const root = el(doc, 'section', {
  class: 'cdl-root',
  'data-cdl-theme': themeMode,
  'data-cdl-segment': segment,
  'data-cdl-tool': tool
 });

 if (opts.showControls !== false) {
  const controls = el(doc, 'div', {class: 'cdl-controls'});
  const topRow = el(doc, 'div', {class: 'cdl-top-row'});
  if (opts.showSearch !== false) {
   topRow.append(
    el(doc, 'input', {
     type: 'search',
     class: 'cdl-search',
     'data-cdl-search': '1',
     value: query,
     placeholder: 'Sök titel, verktyg, hemvist eller redigerare…',
     'aria-label': 'Sök dokument'
    })
   );
  }
  if (opts.showAllToolsToggle !== false && tool !== 'all') {
   topRow.append(
    el(doc, 'button', {
     type: 'button',
     class: 'cdl-btn',
     'data-cdl-all-tools': '1',
     text: 'Alla appar'
    })
   );
  }
  if (opts.showNewButton !== false) {
   const targetToolLabel = tool !== 'all' ? getConceptToolMeta(tool).name : 'dokument';
   topRow.append(
    el(doc, 'button', {
     type: 'button',
     class: 'cdl-btn cdl-btn-new',
     'data-cdl-create-new': tool !== 'all' ? tool : 'ark',
     text: opts.newButtonLabel || `+ Nytt tomt ${targetToolLabel}`
    })
   );
  }
  if (topRow.childNodes.length > 0) controls.append(topRow);

  if (opts.showSegments !== false) {
   controls.append(
    el(
     doc,
     'div',
     {class: 'cdl-seg-row', role: 'tablist', 'aria-label': 'Dokumentsegment'},
     CONCEPT_DOCUMENT_SEGMENTS.map(seg =>
      el(doc, 'button', {
       type: 'button',
       role: 'tab',
       class: `cdl-seg-btn${segment === seg.id ? ' is-active' : ''}`,
       'aria-selected': segment === seg.id ? 'true' : 'false',
       'data-cdl-segment-btn': seg.id,
       text: seg.label
      })
     )
    )
   );
  }

  if (opts.showToolFilter !== false && (segment === 'by_tool' || opts.showToolFilter === true)) {
   const tools = [{id: 'all', name: 'Alla appar'}, ...Object.values(CONCEPT_TOOL_META)];
   controls.append(
    el(
     doc,
     'div',
     {class: 'cdl-tool-row', role: 'group', 'aria-label': 'Filtrera per verktyg'},
     tools.map(t =>
      el(
       doc,
       'button',
       {type: 'button', class: `cdl-btn${tool === t.id ? ' is-active' : ''}`, 'data-cdl-tool-btn': t.id},
       t.id === 'all' ? ['Alla appar'] : [createConceptToolIconSvg(doc, t.id, {size: 13}), t.name]
      )
     )
    )
   );
  }
  root.append(controls);
 }

 const listWrap = el(doc, 'div', {class: 'cdl-rows', role: 'listbox', 'aria-label': 'Dokumentlista'});
 if (!items.length) {
  listWrap.append(el(doc, 'p', {class: 'cdl-empty', text: opts.emptyText || 'Inga matchande dokument ännu.'}));
 } else {
  items.forEach((item, idx) => {
   const share = describeDocumentSharing(item);
   const home = describeDocumentHome(item);
   const editorText = `${item.updatedByName || item.creatorName || 'Kollega'} · ${formatRelativeSwedishTime(item.updatedAt, now)}`;
   const openedText = item.lastOpenedAt ? `Öppnad ${formatRelativeSwedishTime(item.lastOpenedAt, now)}` : '';
   const isCurrent = Boolean(opts.activeDocumentId && opts.activeDocumentId === item.uuid);
   const row = el(
    doc,
    'div',
    {
     role: 'option',
     tabindex: '0',
     class: `cdl-row${idx === selectedIndex ? ' is-selected' : ''}${isCurrent ? ' is-current' : ''}`,
     'aria-selected': idx === selectedIndex || isCurrent ? 'true' : 'false',
     'data-cdl-doc-id': item.uuid,
     'data-cdl-doc-tool': item.tool,
     'data-cdl-index': String(idx)
    },
    [
     createConceptToolBadge(doc, item.tool, {size: 22, iconSize: 13, themeMode, dataCol: 'app', className: 'cdl-app-tile'}),
     el(doc, 'span', {class: 'cdl-title', 'data-cdl-col': 'title', text: item.title, title: item.title}),
     el(doc, 'span', {class: 'cdl-context'}, [
      el(doc, 'span', {class: 'cdl-pill cdl-home', 'data-cdl-col': 'home', text: home.label, title: home.label}),
      el(doc, 'span', {class: 'cdl-pill cdl-share', 'data-cdl-col': 'share', text: share.label, title: share.detail})
     ]),
     el(doc, 'span', {class: 'cdl-time-col'}, [
      el(doc, 'span', {class: 'cdl-meta cdl-editor', 'data-cdl-col': 'editor', text: editorText, title: `Senast ändrad av ${editorText}`}),
      openedText ? el(doc, 'span', {class: 'cdl-meta cdl-opened', 'data-cdl-col': 'opened', text: openedText}) : null
     ]),
     el(doc, 'button', {
      type: 'button',
      class: `cdl-pin${item.isPinned ? ' is-pinned' : ''}`,
      'data-cdl-pin-id': item.uuid,
      'aria-label': item.isPinned ? `Ta bort nål för ${item.title}` : `Nåla fast ${item.title}`,
      'aria-pressed': item.isPinned ? 'true' : 'false',
      text: item.isPinned ? '★' : '☆'
     })
    ]
   );
   listWrap.append(row);
  });
 }

 root.append(listWrap);
 return root;
}

/**
 * Monterar en interaktiv 1-rads dokumentlista på valfritt DOM-element / ShadowRoot (0 `.innerHTML =`).
 * @param {HTMLElement | ShadowRoot | null} mountEl
 * @param {ConceptDocumentListOptions} [initialOpts]
 * @returns {MountedConceptDocumentListHandle}
 */
export function mountConceptDocumentList(mountEl, initialOpts = {}) {
 const doc = mountEl?.ownerDocument || globalThis.document;
 const state = {
  items: initialOpts.items || [],
  segment: /** @type {ConceptDocumentSegment} */ (initialOpts.segment || 'recently_modified'),
  tool: initialOpts.tool || 'all',
  query: initialOpts.query || '',
  homeKind: /** @type {ConceptDocumentHomeKind | 'all'} */ (initialOpts.homeKind || 'all'),
  homeLabel: initialOpts.homeLabel || '',
  pinnedIds: initialOpts.pinnedIds || [],
  recentOpenedFallbackMap: initialOpts.recentOpenedFallbackMap || {},
  activeDocumentId: initialOpts.activeDocumentId ?? null,
  audienceView: Boolean(initialOpts.audienceView),
  circles: initialOpts.circles,
  blockedCircleUuids: initialOpts.blockedCircleUuids,
  themeMode: /** @type {'dark' | 'light'} */ (initialOpts.themeMode === 'light' ? 'light' : 'dark'),
  showControls: initialOpts.showControls,
  showSegments: initialOpts.showSegments,
  showSearch: initialOpts.showSearch,
  showToolFilter: initialOpts.showToolFilter,
  showAllToolsToggle: initialOpts.showAllToolsToggle,
  showNewButton: initialOpts.showNewButton,
  newButtonLabel: initialOpts.newButtonLabel,
  emptyText: initialOpts.emptyText,
  limit: initialOpts.limit ?? 0,
  now: initialOpts.now,
  onOpenDocument: initialOpts.onOpenDocument || null,
  onTogglePin: initialOpts.onTogglePin || null,
  onCreateNew: initialOpts.onCreateNew || null,
  onFilterChange: initialOpts.onFilterChange || null,
  selectedIndex: 0
 };

 const computeVisible = () =>
  queryConceptDocuments(state.items, {
   segment: state.segment,
   tool: state.tool,
   query: state.query,
   homeKind: state.homeKind,
   homeLabel: state.homeLabel,
   audienceView: state.audienceView,
   circles: state.circles,
   blockedCircleUuids: state.blockedCircleUuids,
   pinnedIds: state.pinnedIds,
   recentOpenedFallbackMap: state.recentOpenedFallbackMap,
   limit: state.limit,
   now: state.now
  });

 function notifyFilter() {
  state.onFilterChange?.({segment: state.segment, tool: state.tool, query: state.query, homeKind: state.homeKind});
 }

 function render() {
  if (!mountEl || !doc) return;
  ensureConceptDocumentListStyles(mountEl);
  const active = getDeepActiveElement(mountEl || doc);
  const keepSearchFocus = active?.getAttribute?.('data-cdl-search') === '1';
  const savedSel = keepSearchFocus ? captureInputSelection(active) : null;
  const visible = computeVisible();
  if (visible.length === 0) state.selectedIndex = -1;
  else if (state.selectedIndex < 0 || state.selectedIndex >= visible.length) state.selectedIndex = 0;

  const node = renderConceptDocumentListDom(doc, visible, {
   segment: state.segment,
   tool: state.tool,
   query: state.query,
   activeDocumentId: state.activeDocumentId,
   themeMode: state.themeMode,
   showControls: state.showControls,
   showSegments: state.showSegments,
   showSearch: state.showSearch,
   showToolFilter: state.showToolFilter,
   showAllToolsToggle: state.showAllToolsToggle,
   showNewButton: state.showNewButton,
   newButtonLabel: state.newButtonLabel,
   emptyText: state.emptyText,
   now: state.now,
   selectedIndex: state.selectedIndex
  });
  mountEl.replaceChildren(node);
  if (keepSearchFocus) {
   const inp = /** @type {HTMLInputElement | null} */ (mountEl.querySelector?.('[data-cdl-search]'));
   restoreInputFocusAndSelection(inp, savedSel);
  }
 }

 const onInput = ev => {
  const target = ev.target;
  if (target?.getAttribute?.('data-cdl-search') === '1') {
   state.query = String(target.value ?? '');
   state.selectedIndex = 0;
   notifyFilter();
   render();
  }
 };

 const onClick = ev => {
  const target = ev.target;
  const pinBtn = target?.closest?.('[data-cdl-pin-id]');
  if (pinBtn) {
   ev.stopPropagation();
   const docId = pinBtn.getAttribute('data-cdl-pin-id');
   const item = computeVisible().find(d => d.uuid === docId);
   if (item) void state.onTogglePin?.(item, !item.isPinned);
   return;
  }
  const segBtn = target?.closest?.('[data-cdl-segment-btn]');
  if (segBtn) {
   state.segment = /** @type {ConceptDocumentSegment} */ (segBtn.getAttribute('data-cdl-segment-btn') || 'recently_modified');
   state.selectedIndex = 0;
   notifyFilter();
   render();
   return;
  }
  const toolBtn = target?.closest?.('[data-cdl-tool-btn]');
  if (toolBtn) {
   state.tool = toolBtn.getAttribute('data-cdl-tool-btn') || 'all';
   state.selectedIndex = 0;
   notifyFilter();
   render();
   return;
  }
  if (target?.closest?.('[data-cdl-all-tools]')) {
   state.tool = 'all';
   state.selectedIndex = 0;
   notifyFilter();
   render();
   return;
  }
  const newBtn = target?.closest?.('[data-cdl-create-new]');
  if (newBtn) {
   void state.onCreateNew?.(newBtn.getAttribute('data-cdl-create-new') || state.tool || 'ark');
   return;
  }
  const row = target?.closest?.('[data-cdl-doc-id]');
  if (row) {
   const docId = row.getAttribute('data-cdl-doc-id');
   const item = computeVisible().find(d => d.uuid === docId);
   if (item) void state.onOpenDocument?.(item);
  }
 };

 const onKeyDown = ev => {
  const visible = computeVisible();
  if (ev.key === 'ArrowDown' && visible.length > 0) {
   ev.preventDefault();
   state.selectedIndex = Math.min(visible.length - 1, Math.max(0, state.selectedIndex + 1));
   render();
   mountEl?.querySelector?.(`[data-cdl-index="${state.selectedIndex}"]`)?.scrollIntoView?.({block: 'nearest'});
  } else if (ev.key === 'ArrowUp' && visible.length > 0) {
   ev.preventDefault();
   state.selectedIndex = Math.max(0, state.selectedIndex - 1);
   render();
   mountEl?.querySelector?.(`[data-cdl-index="${state.selectedIndex}"]`)?.scrollIntoView?.({block: 'nearest'});
  } else if (ev.key === 'Enter' && ev.target?.getAttribute?.('data-cdl-pin-id') === null && visible[state.selectedIndex]) {
   const isSearch = ev.target?.getAttribute?.('data-cdl-search') === '1';
   const isRow = ev.target?.hasAttribute?.('data-cdl-doc-id');
   if (isSearch || isRow) {
    ev.preventDefault();
    void state.onOpenDocument?.(visible[state.selectedIndex]);
   }
  }
 };

 mountEl?.addEventListener?.('input', onInput);
 mountEl?.addEventListener?.('click', onClick);
 mountEl?.addEventListener?.('keydown', onKeyDown);
 render();

 return {
  update(patch = {}) {
   Object.assign(state, patch);
   render();
  },
  getState() {
   return {
    segment: state.segment,
    tool: state.tool,
    query: state.query,
    homeKind: state.homeKind,
    selectedIndex: state.selectedIndex,
    visibleItems: computeVisible()
   };
  },
  focusSearch() {
   const inp = /** @type {HTMLInputElement | null} */ (mountEl?.querySelector?.('[data-cdl-search]'));
   inp?.focus?.();
  },
  render,
  destroy() {
   mountEl?.removeEventListener?.('input', onInput);
   mountEl?.removeEventListener?.('click', onClick);
   mountEl?.removeEventListener?.('keydown', onKeyDown);
   mountEl?.replaceChildren?.();
  }
 };
}
