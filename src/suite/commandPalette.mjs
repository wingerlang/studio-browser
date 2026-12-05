// Gemensam Ctrl+K kommandopalett & Magic Finder för hela Concept-sviten.
// Hybrid-läge: vanlig sök visar snabbkommandon + Magic Finder; inledande `/` växlar till rena masterkommandon.

import {escHtml} from '../core/sanitize.mjs';
import {listEntityProviders, searchEntityProviders} from '../protocol/contract.mjs';
import {normalizeBrandToolKey, suiteName, toolFullName} from './brand.mjs';
import {COMMAND_COLLECT_EVENT, filterSubItems, foldSv, matchMasterCommands, parsePaletteInput, resolveAvailableCommands} from './commands.mjs';
import {docToTransferItems} from './convert.mjs';
import {openClipboardHistoryModal} from './clipboardHistory.mjs';
import {openDocAboutModal, openDocRevisionsModal} from './docStats.mjs';
import {resolveToolApiBase} from './hostAdapter.mjs';
import {openShareQrModal, resolveShareInfo} from './share.mjs';
import {trackOpenSuiteModal as trackGlobalModal} from './toolElementBase.mjs';

const esc = escHtml;

const registeredHosts = new Map(); // hostEl -> getProvider
const hostListenerCleanups = new Map(); // hostEl -> cleanupFn
const openModalRegistry = new Set();
let lastActiveHost = null;
let activePalette = null;
let pendingPaletteIntent = null;
let globalShortcutInstalled = false;

/** Returnerar `true` när den gemensamma Ctrl+K-kommandopaletten är öppen. */
export function isCommandPaletteOpen() {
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
 if (isCommandPaletteOpen()) return true;
 for (const set of [openModalRegistry, globalThis.__conceptOpenSuiteModals]) {
  if (!set) continue;
  for (const el of [...set]) {
   if (!el?.isConnected) set.delete(el);
  }
  if (set.size > 0) return true;
 }
 return Boolean(globalThis.document?.querySelector?.('.mf-backdrop, .suite-info-backdrop, .suite-mv-backdrop, .suite-ai-backdrop'));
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
   el?.classList?.contains?.('suite-ai-backdrop')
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

function resolveEffectiveHost(hostEl) {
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

function onGlobalCommandPaletteKeyDown(e) {
 if (!e || e.defaultPrevented) return;
 if (e.key === 'Escape' && activePalette && !activePalette.isClosed()) {
  e.preventDefault();
  e.stopPropagation();
  e.stopImmediatePropagation?.();
  activePalette.handleEscape?.();
  return;
 }
 const mod = Boolean(e.ctrlKey || e.metaKey);
 const key = String(e.key || '').toLowerCase();
 if (!mod || e.altKey || e.shiftKey || key !== 'k') return;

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
 void openPaletteForHost(host, {initialMode: 'hybrid'});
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

function buildDefaultQrOpener({hostEl, getRoomId, tool, getServer, getShareUrl, getTitle, popoverHostEl, toast}) {
 return () => {
  const container = popoverHostEl || hostEl?.modalHostEl || hostEl?.layerEl || hostEl?.shell || hostEl?.root || globalThis.document?.body;
  if (!container) return;
  const info = resolveShareInfo({
   roomId: getRoomId(),
   tool,
   server: getServer(),
   shareUrl: getShareUrl(),
   code: hostEl?.getAttribute?.('room-code') || ''
  });
  let joinUrl = info.joinUrl;
  if (tool === 'pulse' && joinUrl && !joinUrl.includes('view=')) {
   joinUrl = `${joinUrl}${joinUrl.includes('?') ? '&' : '?'}view=participant`;
  }
  openShareQrModal(container, {
   title: `Dela & QR · ${getTitle()}`,
   joinUrl,
   code: info.code,
   onCopied: () => toast('Länk kopierad!')
  });
 };
}

/**
 * Samlar kapabiliteter och kontext från aktivt verktyg, `docBar`-provider samt bubblande `concept-command-collect`.
 */
export function collectCommandContext(hostEl, overrides = {}) {
 const providerFn = hostEl ? registeredHosts.get(hostEl) : null;
 const provider = {...(typeof providerFn === 'function' ? providerFn() : {}), ...(overrides.provider || {})};
 const rawTool = overrides.tool || provider.tool || hostEl?.tagName?.toLowerCase?.()?.replace?.(/^emergens-/, '') || 'whiteboard';
 const tool = normalizeBrandToolKey(rawTool) || 'whiteboard';
 const getRoomId = () => String(overrides.roomId ?? provider.getRoomId?.() ?? hostEl?.roomId ?? hostEl?.boardId ?? hostEl?.doc?.id ?? '');
 const getServer = () => String(overrides.server ?? provider.getServer?.() ?? hostEl?.server ?? '');
 const getTitle = () => String(overrides.title ?? provider.getTitle?.() ?? hostEl?.doc?.title ?? toolFullName(tool));
 const getAccess = () => overrides.access ?? provider.getAccess?.() ?? hostEl?.docAccess ?? null;
 const isAdmin = () =>
  Boolean(
   typeof overrides.isAdmin === 'function'
    ? overrides.isAdmin()
    : (overrides.isAdmin ?? provider.isAdmin?.() ?? hostEl?.isAdmin ?? hostEl?.me?.role === 'admin')
  );
 const getShareUrl = () => String(overrides.getShareUrl?.() || provider.getShareUrl?.() || hostEl?.getAttribute?.('share-url') || '');
 const getTheme = () => String(overrides.getTheme?.() || hostEl?.activeThemeId?.() || hostEl?.doc?.theme || hostEl?.getAttribute?.('theme') || 'space');

 const toast = msg => {
  if (!msg) return;
  if (typeof overrides.onToast === 'function') return overrides.onToast(msg);
  if (typeof provider.onToast === 'function') return provider.onToast(msg);
  if (typeof hostEl?.showToast === 'function') return hostEl.showToast(msg);
  if (typeof hostEl?.spawnFloat === 'function') return hostEl.spawnFloat(msg);
 };

 const adapter = overrides.adapter || provider.adapter || null;
 const popoverHostEl =
  overrides.popoverHostEl || provider.popoverHostEl || hostEl?.modalHostEl || hostEl?.shell || hostEl?.root || globalThis.document?.body || null;

 const openTabs = [...(Array.isArray(overrides.openTabs) ? overrides.openTabs : [])];
 const hostDocs = [...(Array.isArray(overrides.hostDocs) ? overrides.hostDocs : [])];
 const liveActions = [...(Array.isArray(overrides.liveActions) ? overrides.liveActions : [])];
 const moveActions = [...(Array.isArray(overrides.moveActions) ? overrides.moveActions : [])];
 const extraCommands = [...(Array.isArray(overrides.extraCommands) ? overrides.extraCommands : [])];

 const serverStr = getServer();
 const isC3Host = Boolean(resolveToolApiBase(serverStr)) && Boolean(overrides.adapter || provider.adapter || hostEl?.getAttribute?.('api-base'));

 const ctx = {
  hostEl,
  tool,
  get roomId() {
   return getRoomId();
  },
  get server() {
   return getServer();
  },
  hasFinder: Boolean(overrides.hasFinder ?? typeof hostEl?.openFinder === 'function'),
  getTitle,
  getAccess,
  isAdmin,
  getShareUrl,
  getTheme,
  toast,
  getOpenTabs: () => openTabs,
  getHostDocs: () => hostDocs,
  getLiveActions: () => liveActions,
  getMoveActions: () => moveActions,
  extraCommands,

  save:
   typeof overrides.save === 'function'
    ? overrides.save
    : typeof hostEl?.saveAll === 'function'
      ? () => hostEl.saveAll()
      : typeof hostEl?.saveNow === 'function'
        ? () => hostEl.saveNow()
        : typeof hostEl?.rt?.flushNow === 'function'
          ? () => hostEl.rt.flushNow()
          : null,

  undo: typeof overrides.undo === 'function' ? overrides.undo : typeof hostEl?.undo === 'function' ? () => hostEl.undo() : null,
  redo: typeof overrides.redo === 'function' ? overrides.redo : typeof hostEl?.redo === 'function' ? () => hostEl.redo() : null,
  openSearch:
   typeof overrides.openSearch === 'function'
    ? overrides.openSearch
    : typeof hostEl?.openSearch === 'function'
      ? () => hostEl.openSearch()
      : typeof hostEl?.openActiveSearch === 'function'
        ? () => hostEl.openActiveSearch()
        : null,

  setTheme:
   typeof overrides.setTheme === 'function'
    ? overrides.setTheme
    : typeof hostEl?.setThemeInstant === 'function'
      ? id => hostEl.setThemeInstant(id)
      : typeof hostEl?.setTheme === 'function'
        ? id => hostEl.setTheme(id)
        : null,

  openQr:
   typeof overrides.openQr === 'function'
    ? overrides.openQr
    : typeof hostEl?.openStudioQrModal === 'function'
      ? () => hostEl.openStudioQrModal()
      : typeof hostEl?.openNotesQrModal === 'function'
        ? () => hostEl.openNotesQrModal()
        : typeof hostEl?.openPulseQrModal === 'function'
          ? () => hostEl.openPulseQrModal()
          : buildDefaultQrOpener({hostEl, getRoomId, tool, getServer, getShareUrl, getTitle, popoverHostEl, toast}),

  openExport: typeof overrides.openExport === 'function' ? overrides.openExport : typeof provider.onExport === 'function' ? () => provider.onExport() : null,

  exportFormat:
   typeof overrides.exportFormat === 'function'
    ? overrides.exportFormat
    : !isC3Host && typeof adapter?.exportUrl === 'function'
      ? fmt => {
         const rid = getRoomId();
         if (!rid) return;
         const url = adapter.exportUrl(rid, fmt);
         const doc = globalThis.document;
         if (doc?.createElement) {
          const a = doc.createElement('a');
          a.href = url;
          a.download = '';
          a.target = '_blank';
          a.rel = 'noopener';
          doc.body?.append?.(a);
          a.click?.();
          a.remove?.();
         } else {
          globalThis.open?.(url, '_blank');
         }
         toast(`Exporterar ${String(fmt).toUpperCase()}…`);
        }
      : null,

  openHistory:
   typeof overrides.openHistory === 'function' ? overrides.openHistory : typeof provider.onHistory === 'function' ? () => provider.onHistory() : null,

  openAi:
   typeof overrides.openAi === 'function' ? overrides.openAi : provider.aiBar && typeof provider.aiBar.open === 'function' ? () => provider.aiBar.open() : null,

  openInbox:
   typeof overrides.openInbox === 'function'
    ? overrides.openInbox
    : provider.inbox && typeof provider.inbox.open === 'function'
      ? () => provider.inbox.open()
      : null,

  renameDoc:
   typeof overrides.renameDoc === 'function' ? overrides.renameDoc : typeof provider.onRename === 'function' ? title => provider.onRename(title) : null,

  listDocs: typeof overrides.listDocs === 'function' ? overrides.listDocs : typeof adapter?.listDocs === 'function' ? () => adapter.listDocs() : null,

  openDoc:
   typeof overrides.openDoc === 'function'
    ? overrides.openDoc
    : typeof provider.navigateToDoc === 'function'
      ? item => provider.navigateToDoc(item.roomId || item.id, item.tool || tool, item.adminKey || '')
      : typeof provider.onOpenDoc === 'function'
        ? item => provider.onOpenDoc(item)
        : null,

  duplicateDoc:
   typeof overrides.duplicateDoc === 'function'
    ? overrides.duplicateDoc
    : typeof adapter?.duplicateDoc === 'function' && typeof provider.navigateToDoc === 'function'
      ? async () => {
         const rid = getRoomId();
         if (!rid) return;
         const copy = await adapter.duplicateDoc(rid, {title: `${getTitle()} (kopia)`});
         toast('Kopia skapad ✓');
         await provider.navigateToDoc(copy.id, copy.tool || tool, copy.adminKey || '');
        }
      : null,

  newDoc:
   typeof overrides.newDoc === 'function'
    ? overrides.newDoc
    : typeof adapter?.createDoc === 'function' && typeof provider.navigateToDoc === 'function'
      ? async ({tool: targetTool = tool, title = ''} = {}) => {
         const created = await adapter.createDoc({
          targetTool,
          title: String(title || '').trim() || undefined,
          access: 'private'
         });
         await provider.navigateToDoc(created.id, targetTool, created.adminKey || '');
        }
      : null,

  setAccess:
   typeof overrides.setAccess === 'function'
    ? overrides.setAccess
    : typeof adapter?.setAccess === 'function'
      ? async patch => {
         const rid = getRoomId();
         if (!rid) return;
         const next = await adapter.setAccess(rid, patch);
         provider.onAccessChanged?.(next);
         toast(patch?.mode === 'public' ? 'Live-läge aktiverat 🟢' : 'Åtkomst uppdaterad ✓');
         return next;
        }
      : null,

  inviteEmail:
   typeof overrides.inviteEmail === 'function'
    ? overrides.inviteEmail
    : typeof adapter?.setAccess === 'function'
      ? async email => {
         const rid = getRoomId();
         const clean = String(email || '')
          .trim()
          .toLowerCase();
         if (!rid || !clean) return;
         const existing = Array.isArray(getAccess()?.invites) ? getAccess().invites : [];
         const next = await adapter.setAccess(rid, {
          mode: 'invite',
          invites: [...existing.filter(i => i.email !== clean), {email: clean, role: 'editor'}]
         });
         provider.onAccessChanged?.(next);
         toast(`Bjöd in ${clean} ✓`);
         return next;
        }
      : null,

  copyShareUrl:
   typeof overrides.copyShareUrl === 'function'
    ? overrides.copyShareUrl
    : () => {
       const info = resolveShareInfo({
        roomId: getRoomId(),
        tool,
        server: getServer(),
        shareUrl: getShareUrl(),
        code: hostEl?.getAttribute?.('room-code') || ''
       });
       const url = info.joinUrl || globalThis.location?.href || '';
       if (url) globalThis.navigator?.clipboard?.writeText?.(url);
       toast('Delningslänk kopierad ✓');
      },

  metadata: {...(overrides.metadata && typeof overrides.metadata === 'object' ? overrides.metadata : {})},

  openShareModal: typeof overrides.openShareModal === 'function' ? overrides.openShareModal : null,

  openAbout:
   typeof overrides.openAbout === 'function'
    ? overrides.openAbout
    : hostEl
      ? () =>
         openDocAboutModal(popoverHostEl, {
          tool,
          doc: hostEl.doc || null,
          roomId: getRoomId(),
          saveState: hostEl.saveState || 'saved',
          lastSavedAt: hostEl.lastSavedAt || null,
          shareUrl: getShareUrl(),
          metadata: ctx.metadata,
          onOpenRevisions: () => ctx.openRevisions?.()
         })
      : null,

  openRevisions:
   typeof overrides.openRevisions === 'function'
    ? overrides.openRevisions
    : hostEl
      ? () =>
         openDocRevisionsModal(popoverHostEl, {
          tool,
          doc: hostEl.doc || null,
          roomId: getRoomId(),
          history: hostEl.history || null,
          lastSavedAt: hostEl.lastSavedAt || null,
          onUndoSteps:
           typeof hostEl.undo === 'function' || typeof hostEl.history?.undo === 'function'
            ? async steps => {
               for (let i = 0; i < steps; i++) {
                if (typeof hostEl.undo === 'function') await hostEl.undo();
                else await hostEl.history.undo();
               }
              }
            : null,
          onRedoSteps:
           typeof hostEl.redo === 'function' || typeof hostEl.history?.redo === 'function'
            ? async steps => {
               for (let i = 0; i < steps; i++) {
                if (typeof hostEl.redo === 'function') await hostEl.redo();
                else await hostEl.history.redo();
               }
              }
            : null,
          onRestoreSnapshot: typeof hostEl.restoreSnapshot === 'function' ? (snap, item) => hostEl.restoreSnapshot(snap, item) : null
         })
      : null,

  openClipboard:
   typeof overrides.openClipboard === 'function'
    ? overrides.openClipboard
    : typeof hostEl?.openClipboardHistory === 'function'
      ? () => hostEl.openClipboardHistory()
      : popoverHostEl
        ? () => openClipboardHistoryModal(popoverHostEl, {targetTool: tool, onToast: toast})
        : null,

  sendToTool:
   typeof overrides.sendToTool === 'function'
    ? overrides.sendToTool
    : typeof hostEl?.sendSelectionTo === 'function'
      ? targetTool => hostEl.sendSelectionTo(targetTool)
      : typeof hostEl?.sendToTarget === 'function'
        ? targetTool => hostEl.sendToTarget(targetTool)
        : typeof hostEl?.emitTransfer === 'function' && hostEl?.doc
          ? targetTool => {
             const items = docToTransferItems(tool, hostEl.doc, getRoomId());
             if (!items.length) {
              toast('Inget innehåll att skicka ännu.');
              return;
             }
             hostEl.emitTransfer(targetTool, items, 'copy');
            }
          : hostEl?.doc && typeof hostEl?.dispatchEvent === 'function' && tool !== 'studio'
            ? targetTool => {
               const items = docToTransferItems(tool, hostEl.doc, getRoomId());
               if (!items.length) {
                toast('Inget innehåll att skicka ännu.');
                return;
               }
               hostEl.dispatchEvent(
                new CustomEvent('studio-transfer', {
                 bubbles: true,
                 composed: true,
                 cancelable: true,
                 detail: {
                  targetTool,
                  sourceTool: tool,
                  sourceRoomId: getRoomId(),
                  items
                 }
                })
               );
              }
            : null
 };

 if (hostEl && typeof hostEl.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
  const collector = {
   tool,
   roomId: getRoomId(),
   hostEl,
   getTool: () => tool,
   getRoomId,
   getHost: () => hostEl,
   addCommand(def) {
    if (def) extraCommands.push(def);
   },
   addCommands(defs) {
    for (const def of Array.isArray(defs) ? defs : []) collector.addCommand(def);
   },
   addLiveAction(act) {
    if (act) liveActions.push(act);
   },
   addMoveAction(act) {
    if (act) moveActions.push(act);
   },
   addOpenDocs(docs) {
    for (const d of Array.isArray(docs) ? docs : []) {
     if (d) hostDocs.push(d);
    }
   },
   setCapability(key, fn) {
    if (typeof key === 'string' && key in ctx && (typeof fn === 'function' || fn === null)) {
     ctx[key] = fn;
    }
   },
   setMetadata(patch) {
    if (patch && typeof patch === 'object') {
     Object.assign(ctx.metadata, patch);
    }
   }
  };
  try {
   hostEl.dispatchEvent(
    new CustomEvent(COMMAND_COLLECT_EVENT, {
     bubbles: true,
     composed: true,
     detail: collector
    })
   );
  } catch {
   // Ignorera om miljön saknar full DOM-dispatch
  }
 }

 return ctx;
}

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
 *  contextOverrides?: Record<string, unknown> | null,
 *  finderHelpers?: {
 *   CATEGORIES?: Array<{ id: string, label: string }>,
 *   INSERT_MODES?: Array<{ id: string, label: string, hint: string }>,
 *   extractRoomSlices?: (tool: string, doc: unknown, roomId: string, title?: string) => Array<Record<string, unknown>>,
 *   extractFileSlices?: (file?: { name?: string, mimeType?: string, textContent?: string, dataUrl?: string }) => Array<Record<string, unknown>>,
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
 contextOverrides = null,
 finderHelpers = null
} = {}) {
 if (!mountEl) return null;

 if (activePalette && !activePalette.isClosed()) {
  activePalette.close();
 }
 mountEl.querySelector?.('.mf-backdrop')?.remove();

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
 backdrop.innerHTML = `<div class="mf-modal" role="dialog" aria-modal="true" aria-label="${esc(suiteName())} Kommandopalett" data-palette-mode="${esc(state.baseMode)}">
  <header class="mf-head">
   <span class="mf-badge" data-mf-badge>⌘K ${esc(suiteName())}</span>
   <input type="search" class="mf-search" data-mf-q placeholder="Skriv / för masterkommandon (/save, /open, /qr, /live…) eller sök…" aria-label="Sök kommandon och innehåll" value="${esc(state.query)}">
   <div class="mf-modes" role="group" aria-label="Infogningsläge (Tab växlar)">
    ${INSERT_MODES.map(m => `<button type="button" class="mf-mode-btn${state.mode === m.id ? ' on' : ''}" data-mf-mode="${m.id}" title="${esc(m.hint)}">${esc(m.label)}</button>`).join('')}
   </div>
   <button type="button" class="mf-close" data-mf-close aria-label="Stäng (Esc)">×</button>
  </header>
  <div class="mf-quick-cmds" data-mf-quick-cmds></div>
  <nav class="mf-cats" role="tablist" aria-label="Kategorier" data-mf-cats>
   <button type="button" class="mf-cat" data-mf-cat="__commands__" role="tab" aria-selected="false">/ Kommandon</button>
   ${CATEGORIES.map(c => `<button type="button" class="mf-cat${state.category === c.id ? ' on' : ''}" data-mf-cat="${c.id}" role="tab" aria-selected="${state.category === c.id ? 'true' : 'false'}">${esc(c.label)}</button>`).join('')}
  </nav>
  <div class="mf-crumb" data-mf-crumb hidden></div>
  <div class="mf-dropzone" data-mf-drop>
   <span>📎 Släpp filer / bilder här, <button type="button" class="mf-pick-file" data-mf-pick>välj fil</button> eller tryck <kbd>Ctrl+V</kbd> för att klistra in skärmdump/text</span>
   <input type="file" multiple accept="image/*,.txt,.md,.csv,.tsv,.json" data-mf-file-inp hidden>
  </div>
  <div class="mf-list" data-mf-list tabindex="0" aria-label="Träffar"></div>
  <footer class="mf-foot">
   <span class="mf-hints" data-mf-hints></span>
   <div class="mf-foot-right">
    <span class="mf-sel-count" data-mf-count></span>
    <button type="button" class="mf-insert-btn" data-mf-insert>Infoga vald</button>
   </div>
  </footer>
 </div>`;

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

 const quickCreateTools =
  finderHelpers && onCreateTool
   ? [
      {
       selectable: true,
       tags: [],
       children: [],
       id: 'new:table',
       category: 'all',
       kind: 'create-card',
       cardKind: 'table',
       title: '📊 Nytt Tabell-kort',
       subtitle: 'Skapa tom tabell direkt här'
      },
      {
       selectable: true,
       tags: [],
       children: [],
       id: 'new:checklist',
       category: 'all',
       kind: 'create-card',
       cardKind: 'checklist',
       title: '☑ Ny Checklista',
       subtitle: 'Skapa interaktiv checklista direkt här'
      },
      ...(unlockedTools === null || unlockedTools?.has?.('mindmap')
       ? [
          {
           selectable: true,
           tags: [],
           children: [],
           id: 'new:mindmap',
           category: 'mindmap',
           kind: 'create-tool',
           tool: 'mindmap',
           title: '🧠 Bädda in ny Tankekarta',
           subtitle: `${toolFullName('mindmap')} direkt på ytan`
          }
         ]
       : []),
      ...(unlockedTools === null || unlockedTools?.has?.('live_pulse')
       ? [
          {
           selectable: true,
           tags: [],
           children: [],
           id: 'new:pulse-word',
           category: 'pulse',
           kind: 'create-tool',
           tool: 'pulse',
           pulseKind: 'wordcloud',
           title: '☁️ Bädda in Live Ordmoln',
           subtitle: `${toolFullName('pulse')} direkt på ytan`
          },
          {
           selectable: true,
           tags: [],
           children: [],
           id: 'new:pulse-poll',
           category: 'pulse',
           kind: 'create-tool',
           tool: 'pulse',
           pulseKind: 'choice',
           title: '📊 Bädda in Live Omröstning',
           subtitle: 'Flervalsfråga med realtidsstaplar'
          }
         ]
       : [])
     ]
   : [];

 const collectRootFinderItems = () => {
  if (!finderHelpers) return [];
  const docs = typeof getSourceDocs === 'function' ? getSourceDocs() || [] : [];
  const roomItems = docs.flatMap(d => {
   const slices = finderHelpers.extractRoomSlices(d.tool, d.doc, d.roomId, d.title);
   if (!slices.length) return [];
   return [
    {
     selectable: true,
     tags: [],
     id: `roomwrap:${d.tool}:${d.roomId}`,
     category: d.tool,
     kind: 'shortcut',
     title: d.title || d.doc?.title || d.tool,
     text: `${slices.length} delar i ${d.tool}`,
     subtitle: `Öppen flik (${d.tool}) · ${slices.length} objekt`,
     sourceTool: d.tool,
     sourceRoomId: d.roomId,
     shortcut: {targetTool: d.tool, targetRoomId: d.roomId, label: d.title || d.tool},
     children: slices
    }
   ];
  });
  const entItems = listEntityProviders()
   .filter(p => !unlockedTools || unlockedTools.has?.(p.type))
   .map(p => ({
    selectable: true,
    tags: [],
    children: [],
    id: `ent:${p.type}`,
    category: 'data',
    kind: 'entity-provider',
    entityType: p.type,
    title: p.label || p.type,
    text: p.description || 'Värd-entitet',
    subtitle: 'Extern C3-entitet'
   }));
  return [...roomItems, ...state.localFiles, ...state.builtinItems, ...state.providerItems, ...entItems, ...quickCreateTools];
 };

 const visibleFinderItems = () => {
  if (!finderHelpers) return [];
  const q = foldSv(state.query);
  const base = state.drillStack.length ? state.drillStack[state.drillStack.length - 1].items : collectRootFinderItems();
  return base.filter(it => {
   if (!state.drillStack.length && state.category !== 'all' && it.category !== state.category) return false;
   if (!q) return true;
   const hay = foldSv(`${it.title || ''} ${it.text || ''} ${it.subtitle || ''}`);
   return hay.includes(q);
  });
 };

 const findExactSubCommand = token => {
  if (!token) return null;
  return (
   availableCommands.find(c => {
    const trig = foldSv(c.trigger.replace(/^\/+/, ''));
    const id = foldSv(c.id);
    const aliases = (c.aliases || []).map(foldSv);
    return (trig === token || id === token || aliases.includes(token)) && typeof c.getSubItems === 'function';
   }) || null
  );
 };

 const loadCommandSubView = async (cmd, argQuery = '', {push = false} = {}) => {
  const gen = ++state.subLoadGen;
  if (push) {
   state.cmdSubStack = [{cmd, title: `${cmd.trigger} · ${cmd.label}`, items: [], loading: true}];
  } else if (state.cmdSubStack.length && state.cmdSubStack[state.cmdSubStack.length - 1].cmd.id === cmd.id) {
   state.cmdSubStack[state.cmdSubStack.length - 1].loading = true;
  } else {
   state.cmdSubStack = [{cmd, title: `${cmd.trigger} · ${cmd.label}`, items: [], loading: true}];
  }
  state.cursor = 0;
  render();
  try {
   const rawItems = await Promise.resolve(cmd.getSubItems(cmdCtx, argQuery));
   if (state.closed || gen !== state.subLoadGen) return;
   const filtered = filterSubItems(Array.isArray(rawItems) ? rawItems : [], argQuery);
   if (state.cmdSubStack.length) {
    state.cmdSubStack[state.cmdSubStack.length - 1] = {
     cmd,
     title: `${cmd.trigger} · ${cmd.label}`,
     items: filtered,
     loading: false
    };
   }
   render();
  } catch {
   if (state.closed || gen !== state.subLoadGen) return;
   if (state.cmdSubStack.length) {
    state.cmdSubStack[state.cmdSubStack.length - 1].items = [];
    state.cmdSubStack[state.cmdSubStack.length - 1].loading = false;
   }
   render();
  }
 };

 const activePaletteMode = () => {
  if (state.cmdSubStack.length > 0) return 'subview';
  const parsed = parsePaletteInput(state.query);
  if (parsed.isSlash) return 'command';
  return hasFinder ? state.baseMode : 'command';
 };

 const computeVisibleRows = () => {
  if (state.cmdSubStack.length > 0) {
   const top = state.cmdSubStack[state.cmdSubStack.length - 1];
   return {
    loading: top.loading,
    rows: (top.items || []).map(sub => ({rowKind: 'subitem', id: sub.id, item: sub}))
   };
  }

  const parsed = parsePaletteInput(state.query);
  if (parsed.isSlash) {
   const matched = matchMasterCommands(availableCommands, state.query, {slashOnly: true, limit: 40});
   return {
    loading: false,
    rows: matched.map(cmd => ({rowKind: 'command', id: `cmd:${cmd.id}`, cmd, args: parsed.args}))
   };
  }

  if (!hasFinder) {
   const list = state.query.trim() ? matchMasterCommands(availableCommands, state.query, {limit: 30}) : availableCommands;
   return {
    loading: false,
    rows: list.map(cmd => ({rowKind: 'command', id: `cmd:${cmd.id}`, cmd, args: ''}))
   };
  }

  const q = state.query.trim();
  const finderRows = visibleFinderItems().map(it => ({rowKind: 'finder', id: it.id, item: it}));
  if (!q || state.drillStack.length > 0 || state.baseMode === 'insert') {
   return {loading: false, rows: finderRows};
  }

  const topCmds = matchMasterCommands(availableCommands, q, {limit: 4});
  const cmdRows = topCmds.map(cmd => ({rowKind: 'command', id: `cmd:${cmd.id}`, cmd, args: ''}));
  return {
   loading: false,
   rows: [...cmdRows, ...finderRows],
   hasMixedGroups: cmdRows.length > 0 && finderRows.length > 0
  };
 };

 const renderRowHtml = (row, idx, focused) => {
  if (row.rowKind === 'command') {
   const cmd = row.cmd;
   const hasSub = typeof cmd.getSubItems === 'function';
   return `<div class="mf-item is-cmd${focused ? ' focused' : ''}" data-mf-idx="${idx}" data-mf-cmd="${esc(cmd.id)}" role="option" aria-selected="${focused}">
    <span class="mf-cmd-icon" aria-hidden="true">${esc(cmd.icon || '⌘')}</span>
    <div class="mf-item-body">
     <div class="mf-item-title"><code class="mf-cmd-trigger">${esc(cmd.trigger)}</code> ${esc(cmd.label)}${cmd.syntax && cmd.syntax !== cmd.trigger ? ` <span class="mf-cmd-syntax">${esc(cmd.syntax)}</span>` : ''}</div>
     ${cmd.desc ? `<div class="mf-item-sub">${esc(cmd.desc)}</div>` : ''}
    </div>
    <span class="mf-cmd-cat">${esc(cmd.category)}</span>
    ${hasSub ? '<span class="mf-drill-btn" aria-hidden="true">›</span>' : ''}
   </div>`;
  }

  if (row.rowKind === 'subitem') {
   const it = row.item;
   return `<div class="mf-item is-cmd${focused ? ' focused' : ''}" data-mf-idx="${idx}" data-mf-sub="${esc(it.id)}" role="option" aria-selected="${focused}">
    <span class="mf-cmd-icon" aria-hidden="true">${esc(it.icon || '•')}</span>
    <div class="mf-item-body">
     <div class="mf-item-title">${esc(it.title)}</div>
     ${it.subtitle ? `<div class="mf-item-sub">${esc(it.subtitle)}</div>` : ''}
    </div>
    ${it.badge ? `<span class="mf-cmd-cat${it.active ? ' on' : ''}">${esc(it.badge)}</span>` : ''}
   </div>`;
  }

  const it = row.item;
  const checked = state.checked.has(it.id);
  const hasChildren = Array.isArray(it.children) && it.children.length > 0;
  return `<div class="mf-item${focused ? ' focused' : ''}${checked ? ' checked' : ''}" data-mf-idx="${idx}" data-mf-id="${esc(it.id)}" role="option" aria-selected="${focused}">
   <input type="checkbox" class="mf-chk" data-mf-chk="${esc(it.id)}" ${checked ? 'checked' : ''} tabindex="-1" aria-label="Markera ${esc(it.title)}">
   <div class="mf-item-body">
    <div class="mf-item-title">${esc(it.title || 'Objekt')}</div>
    ${it.subtitle ? `<div class="mf-item-sub">${esc(it.subtitle)}</div>` : ''}
   </div>
   ${hasChildren ? `<button type="button" class="mf-drill-btn" data-mf-drill="${idx}" title="Öppna (${it.children.length} delar) →">${it.children.length} ›</button>` : ''}
  </div>`;
 };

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
   quickEl.innerHTML =
    pinnedCommands
     .map(
      c =>
       `<button type="button" class="mf-quick-cmd" data-mf-quick="${esc(c.id)}" title="${esc(c.desc)}">${esc(c.icon)} <span>${esc(c.trigger)}</span></button>`
     )
     .join('') + `<button type="button" class="mf-quick-cmd is-all" data-mf-quick="__all__" title="Visa alla /-kommandon">Alla /…</button>`;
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

  if (state.cmdSubStack.length) {
   const top = state.cmdSubStack[state.cmdSubStack.length - 1];
   crumbEl.hidden = false;
   crumbEl.innerHTML = `<button type="button" class="mf-back-btn" data-mf-back>← Tillbaka</button><span>${esc(top.title)}</span>`;
  } else if (state.drillStack.length) {
   crumbEl.hidden = false;
   crumbEl.innerHTML = `<button type="button" class="mf-back-btn" data-mf-back>← Tillbaka</button><span>${state.drillStack.map(d => esc(d.title)).join(' / ')}</span>`;
  } else {
   crumbEl.hidden = true;
  }

  const {rows, loading, hasMixedGroups} = computeVisibleRows();
  if (state.cursor >= rows.length) state.cursor = Math.max(0, rows.length - 1);

  if (loading) {
   listEl.innerHTML = '<div class="mf-empty">Laddar…</div>';
  } else if (!rows.length) {
   listEl.innerHTML =
    mode === 'command' || mode === 'subview'
     ? '<div class="mf-empty">Inga kommandon matchar sökningen.</div>'
     : '<div class="mf-empty">Inga träffar matchar sökningen.</div>';
  } else {
   const html = [];
   let groupInserted = false;
   rows.forEach((row, idx) => {
    if (hasMixedGroups && idx === 0 && row.rowKind === 'command') {
     html.push('<div class="mf-group-label">Snabbkommandon (/)</div>');
    } else if (hasMixedGroups && !groupInserted && row.rowKind === 'finder') {
     groupInserted = true;
     html.push('<div class="mf-group-label">Infoga &amp; innehåll</div>');
    }
    html.push(renderRowHtml(row, idx, idx === state.cursor));
   });
   listEl.innerHTML = html.join('');
  }

  if (mode === 'command' || mode === 'subview') {
   hintsEl.innerHTML = '<kbd>↑↓</kbd> navigera · <kbd>Tab</kbd> komplettera · <kbd>Enter</kbd> kör · <kbd>Esc</kbd> tillbaka/stäng';
  } else {
   hintsEl.innerHTML =
    '<kbd>/</kbd> kommandon · <kbd>↑↓</kbd> navigera · <kbd>→</kbd> gå in i · <kbd>Mellanslag</kbd> markera · <kbd>Tab</kbd> läge · <kbd>Enter</kbd> kör/infoga';
  }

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
  if (activePalette?.backdrop === backdrop) activePalette = null;
  backdrop.remove();
 };

 const handleEscape = () => {
  if (state.closed) return;
  if (state.cmdSubStack.length) {
   state.cmdSubStack.pop();
   setInputValue('/');
   state.cursor = 0;
   render();
   return;
  }
  if (state.drillStack.length) {
   state.drillStack.pop();
   state.cursor = 0;
   render();
   return;
  }
  close();
 };

 const setInputValue = nextVal => {
  state.query = nextVal;
  if (qInput) {
   qInput.value = nextVal;
   qInput.focus();
   const len = nextVal.length;
   try {
    qInput.setSelectionRange?.(len, len);
   } catch {
    // search input i vissa miljöer saknar setSelectionRange
   }
  }
 };

 const runCommandRow = async (cmd, args = '') => {
  if (!cmd) return;
  if (typeof cmd.run === 'function') {
   const res = await cmd.run(cmdCtx, args);
   if (res?.switchMode === 'insert' && hasFinder) {
    state.baseMode = 'insert';
    state.cmdSubStack = [];
    setInputValue(res.nextQuery ?? '');
    state.cursor = 0;
    render();
    return;
   }
   if (res && typeof res.nextQuery === 'string') {
    state.cmdSubStack = [];
    setInputValue(res.nextQuery);
    state.cursor = 0;
    render();
    return;
   }
   if (res?.openSubView && typeof cmd.getSubItems === 'function') {
    setInputValue(`${cmd.trigger} `);
    await loadCommandSubView(cmd, args, {push: true});
    return;
   }
   close();
   return;
  }
  if (typeof cmd.getSubItems === 'function') {
   setInputValue(`${cmd.trigger} `);
   await loadCommandSubView(cmd, args, {push: true});
  }
 };

 const runSubItem = async subItem => {
  if (!subItem || typeof subItem.run !== 'function') return;
  if (!subItem.keepOpen) close();
  await subItem.run();
 };

 const commitSelection = async () => {
  const {rows} = computeVisibleRows();
  if (state.checked.size > 0 && hasFinder) {
   const picked = [...state.checked.values()];
   close();
   const special = picked.filter(it => it.kind === 'create-card' || it.kind === 'create-tool' || it.kind === 'entity-provider');
   if (special.length && onCreateTool) {
    for (const sp of special) await onCreateTool(sp);
   }
   const normal = picked.filter(it => it.kind !== 'create-card' && it.kind !== 'create-tool' && it.kind !== 'entity-provider');
   if (normal.length && finderHelpers) {
    const prepared = finderHelpers.prepareFinderInsertItems(normal, state.mode);
    await onInsert(prepared, state.mode);
   }
   return;
  }

  const row = rows[state.cursor];
  if (!row) return;

  if (row.rowKind === 'command') {
   await runCommandRow(row.cmd, row.args || '');
   return;
  }
  if (row.rowKind === 'subitem') {
   await runSubItem(row.item);
   return;
  }

  const picked = [row.item];
  close();
  const special = picked.filter(it => it.kind === 'create-card' || it.kind === 'create-tool' || it.kind === 'entity-provider');
  if (special.length && onCreateTool) {
   for (const sp of special) await onCreateTool(sp);
  }
  const normal = picked.filter(it => it.kind !== 'create-card' && it.kind !== 'create-tool' && it.kind !== 'entity-provider');
  if (normal.length && finderHelpers) {
   const prepared = finderHelpers.prepareFinderInsertItems(normal, state.mode);
   await onInsert(prepared, state.mode);
  }
 };

 const handleFiles = async fileList => {
  if (!finderHelpers) return;
  const arr = [...(fileList || [])];
  if (!arr.length) return;
  const extracted = (await Promise.all(arr.map(finderHelpers.readLocalFile))).flat();
  if (extracted.length) {
   state.localFiles.unshift(...extracted);
   for (const ex of extracted) state.checked.set(ex.id, ex);
   if (extracted.every(ex => ex.category === 'images')) state.category = 'images';
   else state.category = 'files';
   render();
  }
 };

 const handleQueryChanged = val => {
  state.query = val;
  state.cursor = 0;
  const parsed = parsePaletteInput(val);
  if (parsed.isSlash && parsed.hasSpaceAfterToken) {
   const exactCmd = findExactSubCommand(parsed.commandToken);
   if (exactCmd) {
    void loadCommandSubView(exactCmd, parsed.args);
    return;
   }
  }
  state.cmdSubStack = [];
  state.subLoadGen += 1;
  render();

  if (finderHelpers && !parsed.isSlash) {
   Promise.allSettled(finderHelpers.listFinderProviders().map(p => Promise.resolve(p.search(state.query, {targetTool, apiBase})))).then(results => {
    if (state.closed) return;
    const extra = results.flatMap(r => (r.status === 'fulfilled' && Array.isArray(r.value) ? r.value : []));
    if (extra.length) {
     state.providerItems = extra;
     render();
    }
   });
   searchEntityProviders?.(state.query, {actorRole: 'member'}).catch?.(() => {});
  }
 };

 backdrop.addEventListener('click', e => {
  const target = e.target instanceof Element ? e.target : null;
  if (e.target === backdrop || target?.closest?.('[data-mf-close]')) return close();

  const quickBtn = /** @type {HTMLElement | null} */ (target?.closest?.('[data-mf-quick]'));
  if (quickBtn) {
   const qId = quickBtn.dataset.mfQuick;
   if (qId === '__all__') {
    setInputValue('/');
    handleQueryChanged('/');
    return;
   }
   const cmd = availableCommands.find(c => c.id === qId);
   if (cmd) void runCommandRow(cmd, '');
   return;
  }

  const modeBtn = /** @type {HTMLElement | null} */ (target?.closest?.('[data-mf-mode]'));
  if (modeBtn) {
   state.mode = modeBtn.dataset.mfMode || 'copy';
   return render();
  }

  const catBtn = /** @type {HTMLElement | null} */ (target?.closest?.('[data-mf-cat]'));
  if (catBtn) {
   const cat = catBtn.dataset.mfCat || 'all';
   if (cat === '__commands__') {
    setInputValue('/');
    handleQueryChanged('/');
    return;
   }
   state.category = cat;
   state.drillStack = [];
   state.cursor = 0;
   return render();
  }

  if (target?.closest?.('[data-mf-back]')) {
   if (state.cmdSubStack.length) {
    state.cmdSubStack.pop();
    setInputValue('/');
    state.cursor = 0;
    return render();
   }
   state.drillStack.pop();
   state.cursor = 0;
   return render();
  }

  if (target?.closest?.('[data-mf-pick]')) return fileInp?.click();
  if (target?.closest?.('[data-mf-insert]')) return void commitSelection();

  const drillBtn = /** @type {HTMLElement | null} */ (target?.closest?.('[data-mf-drill]'));
  if (drillBtn) {
   const {rows} = computeVisibleRows();
   const targetRow = rows[Number(drillBtn.dataset.mfDrill)];
   if (targetRow?.rowKind === 'finder' && targetRow.item?.children?.length) {
    state.drillStack.push({title: targetRow.item.title, items: targetRow.item.children});
    state.cursor = 0;
    render();
   }
   return;
  }

  const chk = /** @type {HTMLElement | null} */ (target?.closest?.('[data-mf-chk]'));
  if (chk) {
   const items = visibleFinderItems();
   const item = items.find(it => it.id === chk.dataset.mfChk);
   if (item) {
    if (state.checked.has(item.id)) state.checked.delete(item.id);
    else state.checked.set(item.id, item);
    render();
   }
   return;
  }

  const rowEl = /** @type {HTMLElement | null} */ (target?.closest?.('[data-mf-idx]'));
  if (rowEl) {
   state.cursor = Number(rowEl.dataset.mfIdx);
   const {rows} = computeVisibleRows();
   const targetRow = rows[state.cursor];
   if (!targetRow) return;
   if (targetRow.rowKind === 'command' || targetRow.rowKind === 'subitem') {
    void commitSelection();
    return;
   }
   if (e instanceof MouseEvent && e.detail >= 2) {
    if (targetRow.item?.children?.length) {
     state.drillStack.push({title: targetRow.item.title, items: targetRow.item.children});
     state.cursor = 0;
    } else {
     void commitSelection();
     return;
    }
   }
   render();
  }
 });

 modal.addEventListener('keydown', rawEvent => {
  const e = /** @type {KeyboardEvent} */ (rawEvent);
  if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && String(e.key || '').toLowerCase() === 'k') {
   e.preventDefault();
   e.stopPropagation();
   e.stopImmediatePropagation?.();
   close();
   return;
  }
  e.stopPropagation();
  const {rows} = computeVisibleRows();
  const mode = activePaletteMode();

  if (e.key === 'Escape') {
   e.preventDefault();
   e.stopImmediatePropagation?.();
   handleEscape();
  } else if (e.key === 'Tab') {
   e.preventDefault();
   if (mode === 'command') {
    const cur = rows[state.cursor];
    if (cur?.rowKind === 'command') {
     const nextVal = typeof cur.cmd.getSubItems === 'function' || cur.cmd.id === 'rename' ? `${cur.cmd.trigger} ` : cur.cmd.trigger;
     setInputValue(nextVal);
     handleQueryChanged(nextVal);
    }
    return;
   }
   if (hasFinder && mode !== 'subview') {
    const idx = INSERT_MODES.findIndex(m => m.id === state.mode);
    state.mode = INSERT_MODES[(idx + 1) % INSERT_MODES.length].id;
    render();
   }
  } else if (e.key === 'ArrowDown') {
   e.preventDefault();
   if (rows.length) state.cursor = (state.cursor + 1) % rows.length;
   render();
  } else if (e.key === 'ArrowUp') {
   e.preventDefault();
   if (rows.length) state.cursor = (state.cursor - 1 + rows.length) % rows.length;
   render();
  } else if (e.key === 'ArrowRight' && (globalThis.document?.activeElement !== qInput || qInput.selectionStart === qInput.value.length)) {
   const cur = rows[state.cursor];
   if (cur?.rowKind === 'finder' && cur.item?.children?.length) {
    e.preventDefault();
    state.drillStack.push({title: cur.item.title, items: cur.item.children});
    state.cursor = 0;
    render();
   } else if (cur?.rowKind === 'command' && typeof cur.cmd.getSubItems === 'function') {
    e.preventDefault();
    setInputValue(`${cur.cmd.trigger} `);
    void loadCommandSubView(cur.cmd, '', {push: true});
   }
  } else if (
   e.key === 'ArrowLeft' &&
   (state.drillStack.length || state.cmdSubStack.length) &&
   (globalThis.document?.activeElement !== qInput || qInput.selectionStart === 0)
  ) {
   e.preventDefault();
   if (state.cmdSubStack.length) {
    state.cmdSubStack.pop();
    setInputValue('/');
   } else {
    state.drillStack.pop();
   }
   state.cursor = 0;
   render();
  } else if (e.key === ' ' && (e.ctrlKey || globalThis.document?.activeElement !== qInput)) {
   const cur = rows[state.cursor];
   if (cur?.rowKind === 'finder') {
    e.preventDefault();
    if (state.checked.has(cur.item.id)) state.checked.delete(cur.item.id);
    else state.checked.set(cur.item.id, cur.item);
    render();
   }
  } else if (e.key === 'Enter') {
   e.preventDefault();
   void commitSelection();
  }
 });

 qInput.addEventListener('input', () => {
  handleQueryChanged(qInput.value);
 });

 if (finderHelpers) {
  fileInp?.addEventListener('change', () => void handleFiles(fileInp.files));
  dropZone?.addEventListener('dragover', e => {
   e.preventDefault();
   dropZone.classList.add('dragover');
  });
  dropZone?.addEventListener('dragleave', () => dropZone.classList.remove('dragover'));
  dropZone?.addEventListener('drop', rawEvent => {
   const e = /** @type {DragEvent} */ (rawEvent);
   e.preventDefault();
   dropZone.classList.remove('dragover');
   void handleFiles(e.dataTransfer?.files);
  });
  modal.addEventListener('paste', rawEvent => {
   const e = /** @type {ClipboardEvent} */ (rawEvent);
   const files = [...(e.clipboardData?.files || [])];
   if (files.length) {
    e.preventDefault();
    void handleFiles(files);
   }
  });
 }

 const parsedInitial = parsePaletteInput(state.query);
 if (parsedInitial.isSlash && parsedInitial.hasSpaceAfterToken) {
  const exactCmd = findExactSubCommand(parsedInitial.commandToken);
  if (exactCmd) void loadCommandSubView(exactCmd, parsedInitial.args, {push: true});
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
  handleEscape,
  isClosed: () => state.closed,
  backdrop
 };
 activePalette = handle;
 return handle;
}

/**
 * Öppnar den enade kommandopaletten för ett registrerat Concept-verktyg (eller dess aktiva Studio-flik).
 * @param {HTMLElement | null} hostEl
 * @param {{ initialMode?: 'hybrid' | 'insert', initialQuery?: string, toggle?: boolean }} [opts]
 */
export function openPaletteForHost(hostEl, {initialMode = 'hybrid', initialQuery = '', toggle = false} = {}) {
 if (toggle && activePalette && !activePalette.isClosed()) {
  activePalette.close();
  return null;
 }
 const targetHost = resolveEffectiveHost(hostEl);
 if (!targetHost) return null;

 if (typeof targetHost.openFinder === 'function') {
  pendingPaletteIntent = {mode: initialMode, initialQuery};
  try {
   targetHost.openFinder();
  } finally {
   // Rensa om openFinder avbröt tidigt utan att anropa openMagicFinder
   pendingPaletteIntent = null;
  }
  return activePalette;
 }

 const providerFn = registeredHosts.get(targetHost);
 const provider = typeof providerFn === 'function' ? providerFn() : {};
 const tool = normalizeBrandToolKey(provider.tool || targetHost.tagName?.toLowerCase?.()?.replace?.(/^emergens-/, '') || 'source');
 const mountEl = provider.popoverHostEl || targetHost.modalHostEl || targetHost.shell || targetHost.root || globalThis.document?.body;
 return openCommandPalette({
  mountEl,
  hostEl: targetHost,
  targetTool: tool,
  initialMode,
  initialQuery
 });
}

export function openPaletteForActiveHost(opts = {}) {
 const host =
  (lastActiveHost && registeredHosts.has(lastActiveHost) && lastActiveHost.isConnected !== false ? lastActiveHost : null) ||
  [...registeredHosts.keys()].find(el => el && el.isConnected !== false) ||
  null;
 return host ? openPaletteForHost(host, opts) : null;
}

export {BUILTIN_MASTER_COMMANDS, COMMAND_COLLECT_EVENT, registerGlobalCommand, unregisterGlobalCommand} from './commands.mjs';
