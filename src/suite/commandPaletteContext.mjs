// Kapabilitets- och kontextinsamling för Concept-kommandopaletten.

import {normalizeBrandToolKey, toolFullName} from './brand.mjs';
import {openClipboardHistoryModal} from './clipboardHistory.mjs';
import {getRegisteredHostProvider} from './commandPaletteHosts.mjs';
import {COMMAND_COLLECT_EVENT} from './commands.mjs';
import {docToTransferItems} from './convert.mjs';
import {openDocAboutModal, openDocRevisionsModal} from './docStats.mjs';
import {resolveToolApiBase} from './hostAdapter.mjs';
import {openShareQrModal, resolveShareInfo} from './share.mjs';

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

function buildDefaultExportFormat({isC3Host, adapter, overrides, getRoomId, toast}) {
 if (typeof overrides.exportFormat === 'function') return overrides.exportFormat;
 if (isC3Host || typeof adapter?.exportUrl !== 'function') return null;
 return fmt => {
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
 };
}

function buildDefaultSendToTool({hostEl, overrides, tool, getRoomId, toast}) {
 if (typeof overrides.sendToTool === 'function') return overrides.sendToTool;
 if (typeof hostEl?.sendSelectionTo === 'function') return targetTool => hostEl.sendSelectionTo(targetTool);
 if (typeof hostEl?.sendToTarget === 'function') return targetTool => hostEl.sendToTarget(targetTool);
 if (typeof hostEl?.emitTransfer === 'function' && hostEl?.doc) {
  return targetTool => {
   const items = docToTransferItems(tool, hostEl.doc, getRoomId());
   if (!items.length) {
    toast('Inget innehåll att skicka ännu.');
    return;
   }
   hostEl.emitTransfer(targetTool, items, 'copy');
  };
 }
 if (hostEl?.doc && typeof hostEl?.dispatchEvent === 'function' && tool !== 'studio') {
  return targetTool => {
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
  };
 }
 return null;
}

function dispatchCommandCollectEvent(hostEl, ctx, {tool, getRoomId, extraCommands, liveActions, moveActions, hostDocs}) {
 if (!hostEl || typeof hostEl.dispatchEvent !== 'function' || typeof CustomEvent !== 'function') return;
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

/**
 * Samlar kapabiliteter och kontext från aktivt verktyg, `docBar`-provider samt bubblande `concept-command-collect`.
 */
export function collectCommandContext(hostEl, overrides = {}) {
 const providerFn = getRegisteredHostProvider(hostEl);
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
  exportFormat: buildDefaultExportFormat({isC3Host, adapter, overrides, getRoomId, toast}),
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

  sendToTool: buildDefaultSendToTool({hostEl, overrides, tool, getRoomId, toast})
 };

 dispatchCommandCollectEvent(hostEl, ctx, {tool, getRoomId, extraCommands, liveActions, moveActions, hostDocs});
 return ctx;
}
