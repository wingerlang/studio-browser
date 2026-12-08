// Gemensam Ctrl+K kommandopalett & Magic Finder för hela Concept-sviten.
// Hybrid-läge: vanlig sök visar snabbkommandon + Magic Finder; inledande `/` växlar till rena masterkommandon.

import {normalizeBrandToolKey, suiteName} from './brand.mjs';
import {syncOverlayThemeMode} from './themes.mjs';
import {createPaletteActions} from './commandPaletteActions.mjs';
import {collectCommandContext} from './commandPaletteContext.mjs';
import {
 buildQuickCreateTools,
 collectRootFinderItems,
 computeVisibleRows as computeRows,
 findExactSubCommand,
 getActivePaletteMode,
 getVisibleFinderItems,
 renderCrumbHtml,
 renderHintsHtml,
 renderListHtml,
 renderPaletteShellHtml,
 renderQuickCmdsHtml
} from './commandPaletteData.mjs';
import {attachPaletteEvents} from './commandPaletteEvents.mjs';
import {
 getActivePalette,
 getLastActiveHost,
 getRegisteredHostProvider,
 listRegisteredCommandHosts,
 resolveEffectiveHost,
 setActivePalette,
 setDocumentPickerOpener,
 setPaletteHostOpener,
 setPendingPaletteIntent
} from './commandPaletteHosts.mjs';
import {parsePaletteInput, resolveAvailableCommands} from './commands.mjs';
import {openConceptDocumentDialog} from './conceptOpenDialog.mjs';
import {getHostAdapter} from './hostAdapter.mjs';
import {resolvePaletteSecurityContext} from './paletteDslBridge.mjs';
import {pushSuiteOverlay, removeSuiteOverlay} from './toolElementBase.mjs';

export {collectCommandContext} from './commandPaletteContext.mjs';
export {
 consumePendingPaletteIntent,
 getTopSuiteOverlay,
 hasOpenSuiteOverlay,
 isCommandPaletteOpen,
 isEventInsideSuiteModal,
 isSuiteModalOpen,
 listRegisteredCommandHosts,
 registerCommandHost,
 trackOpenSuiteModal
} from './commandPaletteHosts.mjs';
export {BUILTIN_MASTER_COMMANDS, COMMAND_COLLECT_EVENT, registerGlobalCommand, unregisterGlobalCommand} from './commands.mjs';

/**
 * Öppnar den gemensamma Ctrl+K-kommandopaletten & Magic Finder i angiven container.
 * @param {{
 *  mountEl?: HTMLElement | ShadowRoot | null,
 *  hostEl?: HTMLElement | null,
 *  targetTool?: string,
 *  apiBase?: string,
 *  unlockedTools?: Set<string> | null,
 *  getSourceDocs?: () => Array<{ tool: string, doc?: { title?: string }, roomId: string, title?: string }>,
 *  onInsert?: (items: unknown[], mode: string) => void | Promise<void>,
 *  onCreateTool?: ((spec: Record<string, unknown>) => void | Promise<void>) | null,
 *  initialMode?: 'hybrid' | 'insert',
 *  initialQuery?: string,
 *  workspace?: Record<string, unknown> | Array<Record<string, unknown>> | null,
 *  contextOverrides?: Record<string, unknown> | null,
 *  finderHelpers?: {
 *   CATEGORIES?: Array<{ id: string, label: string }>,
 *   INSERT_MODES?: Array<{ id: string, label: string, hint: string }>,
 *   extractRoomSlices?: (tool: string, doc: unknown, roomId: string, title?: string) => Array<Record<string, unknown>>,
 *   extractFileSlices?: (file?: { name?: string, mimeType?: string, textContent?: string, dataUrl?: string }) => Array<Record<string, unknown>>,
 *   filterFinderItems?: (items: Array<Record<string, unknown>>, query?: string, ctx?: Record<string, unknown>) => Array<Record<string, unknown>>,
 *   searchWorkspaceFinder?: (workspaceInput: Record<string, unknown>, query?: string, ctx?: Record<string, unknown>) => Array<Record<string, unknown>>,
 *   queryWorkspaceForPalette?: (workspaceInput: Record<string, unknown> | Array<Record<string, unknown>>, query?: string, ctx?: Record<string, unknown>) => Record<string, unknown>,
 *   fetchRemoteWorkspacePaletteQuery?: (apiBase: string, query?: string, opts?: Record<string, unknown>) => Promise<Record<string, unknown> | null>,
 *   prepareFinderInsertItems?: (items: unknown[], mode: string) => unknown[],
 *   readLocalFile?: (file: File) => Promise<Array<Record<string, unknown>>>,
 *   listFinderProviders?: () => Array<{ search: (query: string, ctx: Record<string, unknown>) => unknown }>,
 *   fetchC3BuiltinItems?: (apiBase: string) => Promise<Array<Record<string, unknown>>>,
 *   fetchHostBuiltinItems?: (apiBase: string) => Promise<Array<Record<string, unknown>>>
 *  } | null
 * }} [opts]
 */
export function openCommandPalette({
 mountEl = null,
 hostEl = null,
 targetTool = 'whiteboard',
 apiBase = '',
 unlockedTools = null,
 getSourceDocs = () => [],
 onInsert = async () => {},
 onCreateTool = null,
 initialMode = 'hybrid',
 initialQuery = '',
 workspace = null,
 contextOverrides = null,
 finderHelpers = null
} = {}) {
 if (!mountEl) return null;

 const prevPalette = getActivePalette();
 if (prevPalette && !prevPalette.isClosed()) {
  prevPalette.close();
 }
 const prevMf = mountEl.querySelector?.('.mf-backdrop');
 if (prevMf) {
  removeSuiteOverlay(prevMf);
  prevMf.remove();
 }

 const rootNode = /** @type {ShadowRoot | Document | null} */ (mountEl?.getRootNode?.() ?? null);
 const resolvedHost = hostEl || (rootNode && 'host' in rootNode ? rootNode.host : null);
 const hasFinder = Boolean(finderHelpers);
 const cmdCtx = collectCommandContext(resolvedHost, {
  tool: targetTool,
  popoverHostEl: mountEl,
  hasFinder,
  ...(contextOverrides || {})
 });
 if (typeof cmdCtx.listDocs === 'function') {
  const rawListDocs = cmdCtx.listDocs;
  let cachedDocsPromise = null;
  cmdCtx.listDocs = () => {
   if (!cachedDocsPromise) {
    cachedDocsPromise = Promise.resolve(rawListDocs()).catch(() => []);
   }
   return cachedDocsPromise;
  };
 }
 const availableCommands = resolveAvailableCommands(cmdCtx);
 const pinnedCommands = availableCommands.filter(c => c.pinned).slice(0, 7);
 const secCtx = resolvePaletteSecurityContext({hostEl: resolvedHost, cmdCtx, opts: {workspace}, contextOverrides});
 const getWorkspaceSource = () =>
  workspace ?? contextOverrides?.workspace ?? (typeof cmdCtx.getWorkspaceIndex === 'function' ? cmdCtx.getWorkspaceIndex() : cmdCtx.workspace) ?? null;

 const CATEGORIES = finderHelpers?.CATEGORIES || [{id: 'all', label: 'Alla'}];
 const INSERT_MODES = finderHelpers?.INSERT_MODES || [
  {id: 'copy', label: '📋 Kopia', hint: 'Fristående kopia'},
  {id: 'live', label: '⚡ Live', hint: 'Live-länkad spegel'},
  {id: 'shortcut', label: '🔗 Genväg', hint: 'Klickbart navigationskort'}
 ];

 const state = {
  query: String(initialQuery || ''),
  baseMode: initialMode === 'insert' && hasFinder ? 'insert' : 'hybrid',
  category: 'all',
  mode: 'copy',
  cursor: 0,
  drillStack: [], // Magic Finder drill-down
  cmdSubStack: [], // Array<{cmd, title, items, loading}>
  subLoadGen: 0,
  checked: new Map(),
  localFiles: [],
  builtinItems: [],
  providerItems: [],
  closed: false
 };

 const backdrop = document.createElement('div');
 backdrop.className = 'mf-backdrop';
 syncOverlayThemeMode(backdrop, resolvedHost || mountEl);
 backdrop.innerHTML = renderPaletteShellHtml({
  baseMode: state.baseMode,
  query: state.query,
  mode: state.mode,
  category: state.category,
  categories: CATEGORIES,
  insertModes: INSERT_MODES
 });

 mountEl.append(backdrop);
 const modal = /** @type {HTMLElement} */ (backdrop.querySelector('.mf-modal'));
 const badgeEl = /** @type {HTMLElement} */ (backdrop.querySelector('[data-mf-badge]'));
 const qInput = /** @type {HTMLInputElement} */ (backdrop.querySelector('[data-mf-q]'));
 const quickEl = /** @type {HTMLElement} */ (backdrop.querySelector('[data-mf-quick-cmds]'));
 const listEl = /** @type {HTMLElement} */ (backdrop.querySelector('[data-mf-list]'));
 const crumbEl = /** @type {HTMLElement} */ (backdrop.querySelector('[data-mf-crumb]'));
 const countEl = /** @type {HTMLElement} */ (backdrop.querySelector('[data-mf-count]'));
 const insertBtn = /** @type {HTMLElement} */ (backdrop.querySelector('[data-mf-insert]'));
 const hintsEl = /** @type {HTMLElement} */ (backdrop.querySelector('[data-mf-hints]'));
 const fileInp = /** @type {HTMLInputElement | null} */ (backdrop.querySelector('[data-mf-file-inp]'));
 const dropZone = /** @type {HTMLElement | null} */ (backdrop.querySelector('[data-mf-drop]'));

 const quickCreateTools = buildQuickCreateTools({finderHelpers, onCreateTool, unlockedTools});
 const collectRoot = () => collectRootFinderItems({finderHelpers, getSourceDocs, unlockedTools, getWorkspaceSource, secCtx, state, quickCreateTools});
 const visibleFinderItems = () => getVisibleFinderItems({finderHelpers, state, secCtx, collectRoot});
 const activePaletteMode = () => getActivePaletteMode(state, hasFinder);
 const computeVisibleRows = () => computeRows({state, availableCommands, hasFinder, getWorkspaceSource, secCtx, visibleFinderItems});

 const render = () => {
  const mode = activePaletteMode();
  modal.dataset.paletteMode = mode;

  if (mode === 'command') {
   badgeEl.textContent = '/ Kommandon';
   badgeEl.classList.add('is-cmd');
  } else if (mode === 'subview') {
   const top = state.cmdSubStack[state.cmdSubStack.length - 1];
   badgeEl.textContent = top?.cmd?.trigger || '/ Kommando';
   badgeEl.classList.add('is-cmd');
  } else if (mode === 'insert') {
   badgeEl.textContent = `✦ Infoga · ${targetTool}`;
   badgeEl.classList.remove('is-cmd');
  } else {
   badgeEl.textContent = `⌘K ${suiteName()}`;
   badgeEl.classList.remove('is-cmd');
  }

  const showQuickBar = hasFinder && mode === 'hybrid' && !state.query.trim() && !state.drillStack.length && pinnedCommands.length > 0;
  if (showQuickBar) {
   quickEl.hidden = false;
   quickEl.innerHTML = renderQuickCmdsHtml(pinnedCommands);
  } else {
   quickEl.hidden = true;
   quickEl.innerHTML = '';
  }

  backdrop.querySelectorAll('[data-mf-mode]').forEach(node => {
   const b = /** @type {HTMLElement} */ (node);
   b.classList.toggle('on', b.dataset.mfMode === state.mode);
  });
  backdrop.querySelectorAll('[data-mf-cat]').forEach(node => {
   const b = /** @type {HTMLElement} */ (node);
   const on = b.dataset.mfCat === state.category;
   b.classList.toggle('on', on);
   b.setAttribute('aria-selected', on ? 'true' : 'false');
  });

  const crumbHtml = renderCrumbHtml(state);
  if (crumbHtml) {
   crumbEl.hidden = false;
   crumbEl.innerHTML = crumbHtml;
  } else {
   crumbEl.hidden = true;
  }

  const {rows, loading, hasMixedGroups} = computeVisibleRows();
  if (state.cursor >= rows.length) state.cursor = Math.max(0, rows.length - 1);

  listEl.innerHTML = renderListHtml({rows, loading, hasMixedGroups, mode, cursor: state.cursor, checkedSet: state.checked});
  hintsEl.innerHTML = renderHintsHtml(mode);

  const selCount = state.checked.size;
  countEl.textContent = selCount > 0 ? `${selCount} markerade` : '';
  insertBtn.textContent =
   selCount > 0
    ? `Infoga ${selCount} st (${INSERT_MODES.find(m => m.id === state.mode)?.label || ''})`
    : `Infoga (${INSERT_MODES.find(m => m.id === state.mode)?.label || ''})`;
  listEl.querySelector('.mf-item.focused')?.scrollIntoView?.({block: 'nearest'});
 };

 const close = () => {
  if (state.closed) return;
  state.closed = true;
  removeSuiteOverlay(backdrop);
  if (getActivePalette()?.backdrop === backdrop) setActivePalette(null);
  backdrop.remove();
 };

 const actions = createPaletteActions({
  state,
  cmdCtx,
  resolvedHost,
  targetTool,
  apiBase,
  hasFinder,
  finderHelpers,
  availableCommands,
  qInput,
  computeVisibleRows,
  onInsert,
  onCreateTool,
  close,
  render
 });
 pushSuiteOverlay({el: backdrop, kind: 'command-palette', close, onEscape: actions.handleEscape});

 attachPaletteEvents({
  backdrop,
  modal,
  qInput,
  fileInp,
  dropZone,
  state,
  hasFinder,
  finderHelpers,
  availableCommands,
  insertModes: INSERT_MODES,
  activePaletteMode,
  computeVisibleRows,
  visibleFinderItems,
  ...actions,
  close,
  render
 });

 const parsedInitial = parsePaletteInput(state.query);
 if (parsedInitial.isSlash && parsedInitial.hasSpaceAfterToken) {
  const exactCmd = findExactSubCommand(availableCommands, parsedInitial.commandToken);
  if (exactCmd) void actions.loadCommandSubView(exactCmd, parsedInitial.args, {push: true});
  else render();
 } else {
  render();
 }
 qInput?.focus();

 if (finderHelpers) {
  Promise.all([
   finderHelpers.fetchC3BuiltinItems(apiBase),
   Promise.allSettled(finderHelpers.listFinderProviders().map(p => Promise.resolve(p.search('', {targetTool, apiBase}))))
  ]).then(([builtin, customRes]) => {
   if (state.closed) return;
   state.builtinItems = builtin;
   state.providerItems = customRes.flatMap(r => (r.status === 'fulfilled' && Array.isArray(r.value) ? r.value : []));
   render();
  });
 }

 const handle = {
  close,
  handleEscape: actions.handleEscape,
  isClosed: () => state.closed,
  backdrop
 };
 setActivePalette(handle);
 return handle;
}

/**
 * Öppnar den enade kommandopaletten för ett registrerat Concept-verktyg (eller dess aktiva Studio-flik).
 * @param {HTMLElement | null} hostEl
 * @param {{ initialMode?: 'hybrid' | 'insert', initialQuery?: string, toggle?: boolean, workspace?: Record<string, unknown> | Array<Record<string, unknown>> | null, contextOverrides?: Record<string, unknown> | null }} [opts]
 */
export function openPaletteForHost(hostEl, {initialMode = 'hybrid', initialQuery = '', toggle = false, workspace = null, contextOverrides = null} = {}) {
 const curPalette = getActivePalette();
 if (toggle && curPalette && !curPalette.isClosed()) {
  curPalette.close();
  return null;
 }
 const targetHost = resolveEffectiveHost(hostEl);
 if (!targetHost) return null;

 if (typeof targetHost.openFinder === 'function') {
  setPendingPaletteIntent({mode: initialMode, initialQuery});
  try {
   targetHost.openFinder();
  } finally {
   // Rensa om openFinder avbröt tidigt utan att anropa openMagicFinder
   setPendingPaletteIntent(null);
  }
  return getActivePalette();
 }

 const providerFn = getRegisteredHostProvider(targetHost);
 const provider = typeof providerFn === 'function' ? providerFn() : {};
 const tool = normalizeBrandToolKey(provider.tool || targetHost.tagName?.toLowerCase?.()?.replace?.(/^emergens-/, '') || 'source');
 const mountEl = provider.popoverHostEl || targetHost.modalHostEl || targetHost.shell || targetHost.root || globalThis.document?.body;
 return openCommandPalette({
  mountEl,
  hostEl: targetHost,
  targetTool: tool,
  initialMode,
  initialQuery,
  workspace,
  contextOverrides
 });
}

setPaletteHostOpener(openPaletteForHost);

export function openPaletteForActiveHost(opts = {}) {
 const last = getLastActiveHost();
 const host =
  (last && getRegisteredHostProvider(last) && last.isConnected !== false ? last : null) ||
  listRegisteredCommandHosts().find(el => el && el.isConnected !== false) ||
  null;
 return host ? openPaletteForHost(host, opts) : null;
}

/**
 * Öppnar klassiska Öppna-väljaren (Ctrl+O) för angiven Concept-värd (eller aktiv Studio-flik).
 * @param {HTMLElement | null} hostEl
 * @param {Record<string, unknown>} [opts]
 */
export function openDocumentPickerForHost(hostEl, opts = {}) {
 const targetHost = resolveEffectiveHost(hostEl);
 if (!targetHost) return null;
 const providerFn = getRegisteredHostProvider(targetHost);
 const provider = typeof providerFn === 'function' ? providerFn() : {};
 if (typeof provider.openDocumentPicker === 'function') {
  return provider.openDocumentPicker(opts);
 }
 const hostAdapter = getHostAdapter();
 const tool = normalizeBrandToolKey(provider.tool || targetHost.tagName?.toLowerCase?.()?.replace?.(/^emergens-/, '') || 'ark');
 const mountEl = globalThis.document?.body || provider.popoverHostEl || targetHost.modalHostEl || targetHost.root;
 return openConceptDocumentDialog(mountEl, {
  tool,
  themeSourceEl: targetHost,
  activeDocumentId: provider.getRoomId?.() || null,
  loadDocuments: typeof hostAdapter.listDocuments === 'function' ? hostAdapter.listDocuments : () => provider.adapter?.listDocs?.().catch?.(() => []) || [],
  onOpenDocument: item => provider.navigateToDoc?.(item.uuid, item.tool || tool) || provider.onOpenDoc?.({id: item.uuid, tool: item.tool || tool}),
  ...opts
 });
}

setDocumentPickerOpener(openDocumentPickerForHost);

export function openDocumentPickerForActiveHost(opts = {}) {
 const last = getLastActiveHost();
 const host =
  (last && getRegisteredHostProvider(last) && last.isConnected !== false ? last : null) ||
  listRegisteredCommandHosts().find(el => el && el.isConnected !== false) ||
  null;
 return host ? openDocumentPickerForHost(host, opts) : null;
}
