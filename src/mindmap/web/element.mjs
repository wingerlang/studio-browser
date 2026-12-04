// Webbkomponent <emergens-mindmap>: Concept | Mind — radiell/organisk/träd-mindmap med live-förflyttningar, färgpalett, instant redigering, pan/zoom, Facilitera & Rapport.

import {escHtml} from '../../core/sanitize.mjs';
import {connectRealtime} from '../../realtime/client.mjs';
import {openContextMenu} from '../../suite/contextMenu.mjs';
import {
 clearActiveClipboardTool,
 flashCopiedElement,
 isToolElementActiveForClipboard,
 markActiveClipboardTool,
 openClipboardHistoryModal,
 pushClipboardEntry,
 resolveClipboardEntryForPaste,
 writeClipboardEntryToNative
} from '../../suite/clipboardHistory.mjs';
import {isEventInsideSuiteModal} from '../../suite/commandPalette.mjs';
import {COMMAND_COLLECT_EVENT} from '../../suite/commands.mjs';
import {docToTransferItems, mindToBoardState, transferItemsToTargetOps} from '../../suite/convert.mjs';
import {createDocumentBarController} from '../../suite/docBar.mjs';
import {syncIdleFooter} from '../../suite/docStats.mjs';
import {attachUniversalTextFormatShortcuts, applyInlineMarkdownHtml, toggleMarkdownWholeText} from '../../suite/textFormat.mjs';
import {
 bindConceptChipInteractions,
 convertBracketTokensToReadable,
 convertTokenToPlainText,
 renderRichConceptHtml,
 serializeRichEditable
} from '../../suite/conceptChips.mjs';
import {fetchGraphCatalog, queryLiveSpaceDocs} from '../../suite/graphClient.mjs';
import {resolveToolApiBase} from '../../suite/hostAdapter.mjs';
import {attachPointerMotionGuard} from '../../suite/hoverIntent.mjs';
import {attachLiveTokenTicker} from '../../suite/liveTokens.mjs';
import {
 buildWidgetUpdateOp,
 canVoteInLiveWidgets,
 parseTimerEditSpec,
 regenerateLiveWidgetIdsInText,
 renderLiveWidgetsToPlainText
} from '../../suite/liveWidgets.mjs';
import {attachRootRefPicker} from '../../suite/refPicker.mjs';
import {openShareQrModal, resolveShareInfo} from '../../suite/share.mjs';
import {openShortcutsModal} from '../../suite/shortcutsModal.mjs';
import {computePackLayout, computeSpreadLayout, computeTidyLayout, nextTidyCycleMode} from '../../suite/spatialLayout.mjs';
import {attachToolStyles} from '../../suite/styleLoader.mjs';
import {startCornerResize} from '../../suite/resize.mjs';
import {
 applyStudioTheme,
 bindHistoryShortcuts,
 bindRemoteBatchUndo,
 createHistoryStack,
 createSuiteSearchController,
 describeSaveState,
 findIdsInRect,
 formatTimerMs,
 getStudioTheme,
 getThemePaletteHexes,
 matchesSearchFilter,
 normalizeRect,
 normalizeStudioThemeId,
 openMagicFinder,
 renderBulkBarHtml,
 renderSurfaceBackdrop,
 renderThemeBackdrop,
 renderThemePickerOptions,
 renderWatermarkMarkup,
 SUITE_THEMES,
 suiteName,
 toggleSelection,
 toolFullName
} from '../../suite/tokens.mjs';
import {
 applyMindmapOp,
 applyMindmapPatch,
 canEditMindmap,
 createMindmapState,
 getMindmapPermissions,
 layoutMindmap,
 MINDMAP_COLORS,
 MINDMAP_DETAIL_MODES,
 MINDMAP_LAYOUTS,
 toLiveBoardItems
} from '../model.mjs';
import {buildMindmapReport, mindmapToHtml, mindmapToMarkdown} from '../report.mjs';

const esc = escHtml;
const LAYOUT_LABELS = {radial: 'Radiell', bilateral: 'Organisk', tree: 'Träd ↔', 'tree-v': 'Träd ↕', free: 'Fri'};
const DETAIL_LABELS = {compact: 'Kompakt', rich: 'Detaljer', facilitator: 'Talarstöd'};

function bezierPath(a, b, layoutMode = 'radial') {
 const x1 = a.x;
 const y1 = a.y;
 const x2 = b.x;
 const y2 = b.y;
 const dx = Math.abs(x2 - x1);
 const dy = Math.abs(y2 - y1);
 if (layoutMode === 'tree-v' || dy > dx) {
  const cy = Math.round((y1 + y2) / 2);
  return `M${x1} ${y1} C${x1} ${cy} ${x2} ${cy} ${x2} ${y2}`;
 }
 const cx = Math.round((x1 + x2) / 2);
 return `M${x1} ${y1} C${cx} ${y1} ${cx} ${y2} ${x2} ${y2}`;
}

export class EmergensMindmap extends HTMLElement {
 constructor() {
  super();
  this.root = this.attachShadow({mode: 'open'});
  this.doc = null;
  this.me = null;
  this.selected = 'root';
  this.selectedIds = new Set();
  this.hoveredId = null;
  this.editingId = null;
  this.inspectId = null;
  this.localDetailMode = null;
  this.recolorBranch = false;
  this.rt = null;
  this.view = {x: 0, y: 0, scale: 1};
  this.centeredOnce = false;
  this.modalKind = null; // null | 'facilitate' | 'report' | 'inspect'
  this.localTheme = null;
  this.themePopOpen = false;
  this.palettePopOpen = false;
  this.reportTab = 'html';
  this.timerInterval = null;
  this._searchCtrl = null;
  this._searchCursor = 0;
  this.history = createHistoryStack(50);
  this.saveState = 'saved';
  this.docAccess = null;
  this.docBar = null;
  this.docBarEl = null;
  this._lastSurfaceTheme = null;
  this._lastTidySig = '';
  this._lastTidyMode = null;
  this._layoutAnimTimer = null;
  this._graphCatalog = null;
  this._catalogLoading = false;
  this.graphResolved = new Map();
  this._unbindChips = null;
  this._liveTicker = null;
  this._detachRefPicker = null;
  this._toastTimer = null;
  this._lastCopyRecord = null;
  this._onFocusIn = () => markActiveClipboardTool(this);
  this._onPointerDownMark = () => markActiveClipboardTool(this);
  this._onKeyDown = e => this.handleKeyDown(e);
  this._onGlobalPointerDown = e => {
   if (!this.palettePopOpen && !this.themePopOpen) return;
   const path = e.composedPath?.() ?? [];
   if (
    path.some(
     el =>
      el?.classList?.contains?.('mm-palette-pop') ||
      el?.classList?.contains?.('suite-theme-pop') ||
      el?.dataset?.mmAct === 'palette-pop' ||
      el?.dataset?.mmAct === 'theme-pop'
    )
   ) {
    return;
   }
   this.palettePopOpen = false;
   this.themePopOpen = false;
   this.render();
  };
 }

 static get observedAttributes() {
  return ['mode', 'room', 'theme', 'surface'];
 }

 attributeChangedCallback(name, _oldVal, newVal) {
  if (name === 'surface' && this.root) {
   const host = this.root.querySelector('.mm-surface-host');
   if (host) {
    host.innerHTML = newVal ? renderSurfaceBackdrop(newVal) : renderThemeBackdrop(this.activeThemeId());
    this._lastSurfaceTheme = this.activeThemeId();
   }
  }
  if (name === 'theme') {
   this.localTheme = null;
   if (this.wrapEl) applyStudioTheme(this.wrapEl, this.activeThemeId());
  }
  this.render();
 }

 activeThemeId() {
  if (this.hasAttribute('in-studio') || this.dataset?.view === 'embedded') {
   return normalizeStudioThemeId(this.localTheme || this.getAttribute('theme') || this.doc?.theme || 'space');
  }
  return normalizeStudioThemeId(this.localTheme || this.doc?.theme || this.getAttribute('theme') || 'space');
 }

 setThemeInstant(id) {
  const normalized = normalizeStudioThemeId(id);
  this.localTheme = normalized;
  this.themePopOpen = false;
  if (this.wrapEl) applyStudioTheme(this.wrapEl, normalized);
  this.dispatchEvent(new CustomEvent('studio-theme-change', {bubbles: true, composed: true, detail: {theme: normalized}}));
  if (this.isAdmin && this.doc) this.op({type: 'mindmap.settings', theme: normalized});
  this.render();
 }

 get server() {
  return (this.getAttribute('server') || location.origin).replace(/\/$/, '');
 }

 get roomId() {
  return this.getAttribute('room') || '';
 }

 get mode() {
  return this.getAttribute('mode') || 'full';
 }

 get isAdmin() {
  return this.me?.role === 'admin';
 }

 get canEdit() {
  return canEditMindmap(this.doc, this.me);
 }

 get perms() {
  return getMindmapPermissions(this.doc);
 }

 connectedCallback() {
  this.root.innerHTML = `<div class="mm has-docbar" data-mode="${esc(this.mode)}">
 <div class="mm-backdrop"><div class="mm-orb a"></div><div class="mm-orb b"></div></div>
 <div class="mm-surface-host">${this.getAttribute('surface') ? renderSurfaceBackdrop(this.getAttribute('surface')) : renderThemeBackdrop(this.activeThemeId())}</div>
 <div class="suite-watermark" aria-hidden="true" hidden></div>
 <div class="suite-docbar"></div>
 <header class="mm-bar"></header>
 <div class="mm-canvas" tabindex="0" aria-label="Tankekarta. Piltangenter navigerar, Enter redigerar text, Tab skapar undergren, Dubbelklick centrerar."></div>
 <div class="mm-lasso" hidden></div>
 <div class="mm-bulk-wrap" hidden></div>
 <div class="mm-zoom-bar"></div>
 <footer class="mm-foot"></footer>
 <div class="mm-palette-pop" role="dialog" aria-label="Färgpalett" hidden></div>
 <div class="mm-modal-host"></div>
</div>`;

  this.wrapEl = this.root.querySelector('.mm');
  attachToolStyles(this.root, {
   hrefs: [new URL('../../suite/suite.css', import.meta.url).href, new URL('./mindmap.css', import.meta.url).href],
   hostCss: ':host{background:#070b18;color:#f8fafc}',
   revealEl: this.wrapEl
  });

  if (this.getAttribute('theme')) this.wrapEl.dataset.theme = this.getAttribute('theme');
  this.wrapEl.addEventListener('dblclick', e => e.stopPropagation());
  this.wrapEl.addEventListener('keydown', e => {
   if (e.target.closest?.('input, textarea, select') || this.mode === 'card') {
    e.stopPropagation();
   }
  });
  this.wmEl = this.root.querySelector('.suite-watermark');
  this.docBarEl = this.root.querySelector('.suite-docbar');
  this.barEl = this.root.querySelector('.mm-bar');
  this.docBar = createDocumentBarController({
   mountEl: this.docBarEl,
   popoverHostEl: this.root,
   tool: 'mindmap',
   getRoomId: () => this.roomId,
   getServer: () => this.server,
   getAdminKey: () => this.getAttribute('admin-key') || localStorage.getItem(`emergens.board.admin.${this.roomId}`) || '',
   getTicket: () => this.getAttribute('ticket') || '',
   getTitle: () => this.doc?.title || 'Concept | Mind',
   getAccess: () => this.docAccess,
   getSaveState: () => this.saveState || 'saved',
   getShareUrl: () => this.getAttribute('share-url') || '',
   isAdmin: () => Boolean(this.isAdmin),
   onRename: title => {
    if (title && this.doc?.rootId && title !== this.doc.title) this.op({type: 'node.update', id: this.doc.rootId, text: title});
   },
   onExport: () => {
    this.modalKind = 'report';
    this.renderModal();
   },
   onAccessChanged: access => {
    this.docAccess = access;
    this.docBar?.sync();
   }
  });
  this.canvasEl = this.root.querySelector('.mm-canvas');
  this.lassoEl = this.root.querySelector('.mm-lasso');
  this.bulkEl = this.root.querySelector('.mm-bulk-wrap');
  this.zoomBarEl = this.root.querySelector('.mm-zoom-bar');
  this.footEl = this.root.querySelector('.mm-foot');
  this.palettePopEl = this.root.querySelector('.mm-palette-pop');
  this.modalHostEl = this.root.querySelector('.mm-modal-host');
  this._searchCtrl = createSuiteSearchController({
   mountEl: this.root,
   placeholder: 'Sök grenar, noder och detaljer…',
   types: [
    {id: 'all', label: 'Alla'},
    {id: 'root', label: 'Rot'},
    {id: 'branch', label: 'Gren'}
   ],
   getPeople: () => this.getSearchPeople(),
   onChange: () => {
    this._searchCursor = 0;
    this.applySearchState();
   },
   onStepMatch: idx => this.focusSearchMatch(idx),
   onClose: () => {
    this.applySearchState();
    this.canvasEl?.focus();
   }
  });

  this._onCommandCollect = e => this.handleCommandCollect(e);
  this.addEventListener(COMMAND_COLLECT_EVENT, this._onCommandCollect);
  this._onCommandAction = e => {
   if (e.detail?.action === 'open-shortcuts') {
    e.preventDefault();
    this.openShortcutsModal();
   }
  };
  this.addEventListener('concept-command-action', this._onCommandAction);
  this.addEventListener('focusin', this._onFocusIn);
  this.root.addEventListener('focusin', this._onFocusIn);
  this.wrapEl.addEventListener('pointerdown', this._onPointerDownMark);
  this._onCopy = e => this.handleCopyEvent(e);
  this._onPaste = e => this.handlePasteEvent(e);
  globalThis.addEventListener('copy', this._onCopy, true);
  globalThis.addEventListener('paste', this._onPaste, true);
  this._unbindChips = bindConceptChipInteractions(this.root, {
   getCatalog: () => this._graphCatalog,
   canEdit: () => Boolean(this.canEdit),
   allowPollVote: () => canVoteInLiveWidgets(this.doc, this.me, {allowVotes: this.perms?.allowVotes !== false}),
   getWidgetState: id => this.getWidgetStateValue(id),
   getRoomTimer: id => this.getRoomTimerValue(id),
   getRoomContext: () => this.getRoomContextValue(),
   onWidgetAction: act => this.handleWidgetAction(act),
   onNavigateRoom: roomUuid => {
    const ev = new CustomEvent('concept-open-room', {bubbles: true, composed: true, cancelable: true, detail: {roomUuid}});
    const notCancelled = this.dispatchEvent(ev);
    if (notCancelled && typeof globalThis.location?.assign === 'function') {
     globalThis.location.assign(`/c/r/${encodeURIComponent(roomUuid)}`);
    }
   },
   onOpenView: view => {
    this.dispatchEvent(new CustomEvent('concept-open-view', {bubbles: true, composed: true, detail: {view}}));
   },
   onPingPerson: payload => {
    this.dispatchEvent(
     new CustomEvent('concept-chat-ping', {
      bubbles: true,
      composed: true,
      detail: {
       ...payload,
       sourceLabel: `Mind · ${this.doc?.title || 'Tankekarta'}`,
       quote: ''
      }
     })
    );
   },
   onConvertToText: ({chipEl, raw, plain, occurrence}) => {
    const nodeEl = chipEl?.closest?.('[data-mm-id]');
    const nodeId = nodeEl?.dataset?.mmId;
    const node = nodeId ? this.doc?.nodes?.[nodeId] : null;
    if (!node || !this.canEdit) return;
    const nextText = convertTokenToPlainText(node.text, raw, plain, occurrence);
    if (nextText !== node.text) void this.op({type: 'node.update', id: nodeId, text: nextText});
   },
   onUpdateToken: ({chipEl, oldRaw, newRaw, occurrence}) => {
    if (!oldRaw || oldRaw === newRaw) return;
    const nodeEl = chipEl?.closest?.('[data-mm-id]');
    const nodeId = nodeEl?.dataset?.mmId;
    const node = nodeId ? this.doc?.nodes?.[nodeId] : null;
    if (!node || !this.canEdit) return;
    const nextText = convertTokenToPlainText(node.text, oldRaw, newRaw, occurrence);
    if (nextText !== node.text) void this.op({type: 'node.update', id: nodeId, text: nextText});
   }
  });
  this._detachRefPicker = attachRootRefPicker(this.root, {
   getServer: () => this.server,
   getHeaders: () => this.graphHeaders(),
   popoverHostEl: this.root,
   queryDocs: () => queryLiveSpaceDocs(this),
   enableSlash: true,
   onOpenFinder: () => this.openFinder(),
   onOpenView: view => {
    this.dispatchEvent(new CustomEvent('concept-open-view', {bubbles: true, composed: true, detail: {view}}));
   }
  });
  this._detachTextFormat = attachUniversalTextFormatShortcuts(this.root, {
   shouldIgnore: isEventInsideSuiteModal,
   onObjectFormat: kind => {
    if (!this.doc || !this.canEdit) return false;
    const ids = this.selectedIds?.size ? [...this.selectedIds] : this.selected ? [this.selected] : [];
    let touched = false;
    for (const id of ids) {
     const node = this.doc.nodes?.[id];
     if (!node || typeof node.text !== 'string') continue;
     const nextText = toggleMarkdownWholeText(node.text, kind);
     if (nextText !== node.text) {
      void this.op({type: 'node.update', id, text: nextText});
      touched = true;
     }
    }
    return touched;
   }
  });
  globalThis.addEventListener('keydown', this._onKeyDown, true);
  globalThis.addEventListener('pointerdown', this._onGlobalPointerDown, true);
  this._detachMotionGuard?.();
  this._detachMotionGuard = attachPointerMotionGuard(this.wrapEl);
  this._unbindHistory = bindHistoryShortcuts(this.wrapEl, {
   onUndo: () => this.undo(),
   onRedo: () => this.redo(),
   onSave: () => this.saveNow()
  });

  if (!this.root.querySelector('[aria-live]')) {
   const sr = document.createElement('div');
   sr.setAttribute('aria-live', 'polite');
   sr.setAttribute('role', 'status');
   sr.style.cssText = 'position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0;';
   this.root.appendChild(sr);
  }
  this.timerInterval = setInterval(() => this.updateTimerChip(), 1000);

  this.canvasEl.addEventListener('keydown', e => {
   if (e.target?.closest?.('input, textarea, select, button, [contenteditable], .c-chip, .c-hover-card')) return;
   const cur = this.doc?.nodes?.[this.selected];
   if (!cur) return;
   e.stopPropagation();
   if (e.key === 'Tab') {
    e.preventDefault();
    if (e.shiftKey) {
     if (cur.parentId && this.doc.nodes[cur.parentId]) {
      this.selected = cur.parentId;
      this.selectedIds = new Set([this.selected]);
      this.render();
      this.canvasEl?.focus();
     }
     return;
    }
    this.addNode(cur.id, {dir: 'right'});
   } else if (e.key === 'Enter') {
    e.preventDefault();
    this.startEdit(cur.id);
   } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown' || e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    e.preventDefault();
    this.navigateByArrow(e.key);
   } else if (e.key === 'Delete' || e.key === 'Backspace') {
    if (this.selectedIds.size > 1) {
     e.preventDefault();
     this.bulkDeleteSelected();
     return;
    }
    if (cur.id !== this.doc.rootId) {
     e.preventDefault();
     this.op({type: 'node.delete', id: cur.id});
     this.selected = cur.parentId || this.doc.rootId;
     this.selectedIds = new Set([this.selected]);
     this.canvasEl?.focus();
    }
   } else if (e.key === 'Escape') {
    if (this.selectedIds.size > 1) {
     this.selectedIds = new Set(this.selected ? [this.selected] : []);
     this.render();
    }
   } else if (e.key === ' ') {
    e.preventDefault();
    this.startEdit(cur.id);
   } else if (e.key.length === 1 && e.key !== '?' && !e.ctrlKey && !e.metaKey && !e.altKey && this.canEdit) {
    e.preventDefault();
    this.startEdit(cur.id, e.key);
   }
  });

  this.wireCanvasPointer();

  if (this.roomId && !this.rt) this.connect();
  else if (!this.doc) {
   this.doc = createMindmapState({title: this.getAttribute('title') || 'Tankekarta'});
   this.me = {id: 'local', name: 'Facilitator', role: 'admin'};
   this.render();
  }
 }

 disconnectedCallback() {
  clearActiveClipboardTool(this);
  this._unbindHistory?.();
  this._unbindHistory = null;
  globalThis.removeEventListener('keydown', this._onKeyDown, true);
  this.removeEventListener(COMMAND_COLLECT_EVENT, this._onCommandCollect);
  this.removeEventListener('concept-command-action', this._onCommandAction);
  this.removeEventListener('focusin', this._onFocusIn);
  this.root?.removeEventListener?.('focusin', this._onFocusIn);
  this.wrapEl?.removeEventListener?.('pointerdown', this._onPointerDownMark);
  if (this._onCopy) globalThis.removeEventListener('copy', this._onCopy, true);
  if (this._onPaste) globalThis.removeEventListener('paste', this._onPaste, true);
  clearTimeout(this._toastTimer);
  this._detachTextFormat?.();
  this._detachTextFormat = null;
  this._detachMotionGuard?.();
  this._detachMotionGuard = null;
  this._unbindChips?.();
  this._unbindChips = null;
  this._liveTicker?.disconnect?.();
  this._liveTicker = null;
  this._detachRefPicker?.();
  this._detachRefPicker = null;
  globalThis.removeEventListener('pointerdown', this._onGlobalPointerDown, true);
  clearInterval(this.timerInterval);
  clearTimeout(this._clickEditTimer);
  clearTimeout(this._dblResetTimer);
  clearTimeout(this._layoutAnimTimer);
  this.docBar?.destroy?.();
  this.docBar = null;
  this.rt?.close();
  this.rt = null;
 }

 openSearch() {
  this._searchCtrl?.open();
 }

 openFinder() {
  if (!this.root || !this.doc) return;
  openMagicFinder({
   mountEl: this.root,
   targetTool: 'mindmap',
   apiBase: resolveToolApiBase(this.server, this.getAttribute('api-base')),
   getSourceDocs: () => {
    const docs = [{tool: 'mindmap', roomId: this.roomId, title: this.doc.title, doc: this.doc}];
    this.dispatchEvent(new CustomEvent('studio-query-sources', {bubbles: true, composed: true, detail: {docs}}));
    return docs;
   },
   onInsert: async (prepared, mode) => {
    const ops = transferItemsToTargetOps('mindmap', prepared, {targetDoc: this.doc, liveLink: mode === 'live'});
    for (const op of ops) await this.op(op);
   }
  });
 }

 showToast(msg) {
  if (!this.wrapEl || !msg) return;
  let el = this.wrapEl.querySelector('.mm-toast');
  if (!el) {
   el = document.createElement('div');
   el.className = 'mm-toast';
   this.wrapEl.append(el);
  }
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(this._toastTimer);
  this._toastTimer = setTimeout(() => {
   if (el.isConnected) el.hidden = true;
  }, 2400);
 }

 buildMindmapSubtreeSnapshot(nodeId, visited = new Set()) {
  const n = this.doc?.nodes?.[nodeId];
  if (!n || visited.has(nodeId)) return null;
  visited.add(nodeId);
  const children = Object.values(this.doc?.nodes || {})
   .filter(ch => ch.parentId === nodeId)
   .map(ch => this.buildMindmapSubtreeSnapshot(ch.id, visited))
   .filter(Boolean);
  return {
   text: n.text || '',
   color: n.color || '',
   note: n.note || '',
   link: n.link || '',
   dir: n.dir || 'right',
   ...(n.w ? {w: n.w} : {}),
   ...(n.h ? {h: n.h} : {}),
   children
  };
 }

 serializeMindmapOutline(tree, depth = 0) {
  if (!tree) return '';
  const indent = '  '.repeat(depth);
  const lines = [`${indent}${tree.text || ''}`];
  for (const ch of tree.children || []) {
   const sub = this.serializeMindmapOutline(ch, depth + 1);
   if (sub) lines.push(sub);
  }
  return lines.join('\n');
 }

 copySelectedNodes(e = null, {overrideIds = null, silentToast = false} = {}) {
  if (!this.doc) return false;
  const rawIds = Array.isArray(overrideIds) ? overrideIds : this.selectedIds?.size ? [...this.selectedIds] : this.selected ? [this.selected] : [];
  const rawSet = new Set(rawIds.filter(id => Boolean(this.doc?.nodes?.[id])));
  if (!rawSet.size) return false;

  // Prune nodes whose ancestor is already included so subtrees aren't copied twice
  const rootIds = [...rawSet].filter(id => {
   let cur = this.doc.nodes[id]?.parentId;
   while (cur) {
    if (rawSet.has(cur)) return false;
    cur = this.doc.nodes[cur]?.parentId;
   }
   return true;
  });
  const roots = rootIds.map(id => this.buildMindmapSubtreeSnapshot(id)).filter(Boolean);
  if (!roots.length) return false;

  const plain = roots
   .map(r => this.serializeMindmapOutline(r, 0))
   .filter(Boolean)
   .join('\n');
  const firstPreview = (roots[0].text || plain || 'Nod').replace(/\s+/g, ' ').trim();
  const entry = pushClipboardEntry({
   kind: 'mindmap-nodes',
   sourceTool: 'mindmap',
   sourceTitle: this.doc?.title || 'Mind',
   preview: (roots.length > 1 ? `${roots.length} grenar · ${firstPreview}` : firstPreview).slice(0, 140),
   plainText: plain,
   payload: {roots}
  });
  if (!entry) return false;
  this._lastCopyRecord = {entry, at: Date.now()};
  writeClipboardEntryToNative(entry, e?.clipboardData ? e : null);
  if (!silentToast) {
   const hasChildren = roots.some(r => r.children?.length > 0);
   this.showToast(
    roots.length > 1
     ? `Kopierade ${roots.length} grenar ✓ (Ctrl+V klistrar in)`
     : hasChildren
       ? 'Kopierade gren + undernoder ✓ (Ctrl+V klistrar in)'
       : 'Kopierade nod ✓ (Ctrl+V klistrar in)'
   );
  }
  return true;
 }

 handleCopyEvent(e) {
  if (e && !isToolElementActiveForClipboard(this, e)) return;
  const now = Date.now();
  if (e?.clipboardData && this._lastCopyRecord && now - this._lastCopyRecord.at < 260 && this._lastCopyRecord.entry) {
   const cachedEntry = this._lastCopyRecord.entry;
   this._lastCopyRecord = null;
   writeClipboardEntryToNative(cachedEntry, e);
   return;
  }
  const selText = this.root?.getSelection?.()?.toString?.() || globalThis.getSelection?.()?.toString?.() || '';
  if (selText.trim()) {
   const entry = pushClipboardEntry({
    kind: 'text',
    sourceTool: 'mindmap',
    sourceTitle: this.doc?.title || 'Mind',
    preview: selText.trim().slice(0, 140),
    plainText: selText
   });
   if (entry) this._lastCopyRecord = {entry, at: now};
   return;
  }
  this.copySelectedNodes(e);
 }

 async pasteMindmapTreeRecursive(tree, parentId) {
  if (!tree || !parentId) return null;
  const id = `n_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  await this.op({
   type: 'node.add',
   id,
   parentId,
   text: regenerateLiveWidgetIdsInText(String(tree.text || 'Nod')).slice(0, 160),
   color: tree.color || undefined,
   dir: tree.dir || 'right'
  });
  if (tree.note || tree.link || tree.w || tree.h) {
   await this.op({
    type: 'node.update',
    id,
    ...(tree.note ? {note: tree.note} : {}),
    ...(tree.link ? {link: tree.link} : {}),
    ...(tree.w ? {w: tree.w} : {}),
    ...(tree.h ? {h: tree.h} : {})
   });
  }
  for (const ch of tree.children || []) {
   await this.pasteMindmapTreeRecursive(ch, id);
  }
  return id;
 }

 async pasteClipboardEntryToMindmap(entry) {
  if (!this.canEdit || !this.doc || !entry) return false;
  const parentId = this.selected || this.doc.rootId;
  if (!parentId) return false;

  if (entry.kind === 'mindmap-nodes' && Array.isArray(entry.payload?.roots) && entry.payload.roots.length) {
   const createdRoots = [];
   for (const r of entry.payload.roots) {
    const nid = await this.pasteMindmapTreeRecursive(r, parentId);
    if (nid) createdRoots.push(nid);
   }
   if (createdRoots.length) {
    this.selected = createdRoots[createdRoots.length - 1];
    this.selectedIds = new Set(createdRoots);
    this.render();
    this.showToast(createdRoots.length > 1 ? `Klistrade in ${createdRoots.length} grenar ✓` : 'Klistrade in gren ✓');
    return true;
   }
   return false;
  }

  if (entry.kind === 'canvas-group' && Array.isArray(entry.payload?.items)) {
   const createdIds = [];
   for (const it of entry.payload.items) {
    const label = [it.title, it.text].filter(Boolean).join(': ').replace(/\s+/g, ' ').trim().slice(0, 140);
    if (!label) continue;
    const id = `n_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    await this.op({type: 'node.add', id, parentId, text: regenerateLiveWidgetIdsInText(label), color: it.color || undefined, dir: 'right'});
    createdIds.push(id);
   }
   if (createdIds.length) {
    this.selected = createdIds[createdIds.length - 1];
    this.selectedIds = new Set(createdIds);
    this.render();
    this.showToast(createdIds.length > 1 ? `Klistrade in ${createdIds.length} noder ✓` : 'Klistrade in nod ✓');
    return true;
   }
  }

  const rawText = String(entry.plainText || entry.preview || '').trim();
  if (!rawText) return false;
  const lines = rawText
   .split(/\r?\n/)
   .map(l => l.trim())
   .filter(Boolean)
   .slice(0, 20);
  const createdIds = [];
  for (const line of lines) {
   const id = `n_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
   await this.op({
    type: 'node.add',
    id,
    parentId,
    text: regenerateLiveWidgetIdsInText(line).slice(0, 140),
    color: entry.payload?.color || undefined,
    dir: 'right'
   });
   createdIds.push(id);
  }
  if (createdIds.length) {
   this.selected = createdIds[createdIds.length - 1];
   this.selectedIds = new Set(createdIds);
   this.render();
   this.showToast(createdIds.length > 1 ? `Klistrade in ${createdIds.length} noder ✓` : 'Klistrade in nod ✓');
   return true;
  }
  return false;
 }

 handlePasteEvent(e) {
  if (!this.canEdit || !this.doc || !isToolElementActiveForClipboard(this, e)) return;
  const resolved = resolveClipboardEntryForPaste(e.clipboardData);
  if (resolved.entry) {
   e.preventDefault();
   e.stopPropagation();
   void this.pasteClipboardEntryToMindmap(resolved.entry);
   return;
  }
  const text = String(resolved.nativeText || '').trim();
  if (text) {
   e.preventDefault();
   e.stopPropagation();
   void this.pasteClipboardEntryToMindmap({kind: 'text', sourceTool: 'external', plainText: text});
  }
 }

 openClipboardHistory() {
  if (!this.root || !this.doc) return;
  openClipboardHistoryModal(this.root, {
   targetTool: 'mindmap',
   onPaste: async entry => {
    await this.pasteClipboardEntryToMindmap(entry);
   }
  });
 }

 openShortcutsModal() {
  if (!this.root) return null;
  return openShortcutsModal(this.root, {tool: 'mindmap'});
 }

 handleCommandCollect(e) {
  const collector = e.detail;
  if (!collector || !this.doc) return;
  collector.setCapability('openClipboard', () => this.openClipboardHistory());
  collector.setCapability('openShortcuts', () => this.openShortcutsModal());
  collector.setCapability('openQr', () => this.openMindmapQrModal());
  const nodeId = this.selected || null;
  const nodeLabel = nodeId && this.doc.nodes?.[nodeId]?.text ? `Gren: ${this.doc.nodes[nodeId].text}` : 'Hela tankekartan';
  collector.addMoveAction({
   id: 'mind-send:board-copy',
   title: 'Skicka till Board (kopia)',
   subtitle: nodeLabel,
   icon: '↗',
   aliases: ['board', 'whiteboard'],
   run: () => this.sendToTarget('whiteboard', 'copy', nodeId)
  });
  collector.addMoveAction({
   id: 'mind-send:board-live',
   title: 'Länka till Board (live)',
   subtitle: nodeLabel,
   icon: '⚡',
   aliases: ['board', 'live'],
   run: () => this.sendToTarget('whiteboard', 'live', nodeId)
  });
  collector.addMoveAction({
   id: 'mind-send:notes-copy',
   title: 'Skicka till Notes (kopia)',
   subtitle: nodeLabel,
   icon: '↗',
   aliases: ['notes'],
   run: () => this.sendToTarget('notes', 'copy', nodeId)
  });
  collector.addMoveAction({
   id: 'mind-send:notes-live',
   title: 'Länka till Notes (live)',
   subtitle: nodeLabel,
   icon: '⚡',
   aliases: ['notes', 'live'],
   run: () => this.sendToTarget('notes', 'live', nodeId)
  });
  collector.addMoveAction({
   id: 'mind-send:deck',
   title: 'Skicka till Deck',
   subtitle: nodeLabel,
   icon: '↗',
   aliases: ['deck', 'slides'],
   run: () => this.sendToTarget('deck', 'copy', nodeId)
  });
  collector.addMoveAction({
   id: 'mind-send:pulse',
   title: 'Skicka till Pulse',
   subtitle: nodeLabel,
   icon: '↗',
   aliases: ['pulse'],
   run: () => this.sendToTarget('pulse', 'copy', nodeId)
  });
 }

 handleKeyDown(e) {
  if (isEventInsideSuiteModal(e)) return;
  if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'c') {
   if (!this.editingId && isToolElementActiveForClipboard(this, e)) {
    const selText = this.root?.getSelection?.()?.toString?.() || globalThis.getSelection?.()?.toString?.() || '';
    if (!selText.trim()) {
     this.copySelectedNodes(null);
     return;
    }
   }
  }
  if ((e.ctrlKey || e.metaKey) && e.altKey && !e.shiftKey && e.key.toLowerCase() === 'v') {
   const composed = e.composedPath ? e.composedPath() : [];
   const active = composed[0] || this.root.activeElement;
   if (composed.includes(this) || this.root.contains(active)) {
    e.preventDefault();
    e.stopPropagation();
    this.openClipboardHistory();
    return;
   }
  }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
   const composed = e.composedPath ? e.composedPath() : [];
   const active = composed[0] || this.root.activeElement;
   if (composed.includes(this) || this.root.contains(active)) {
    e.preventDefault();
    e.stopPropagation();
    this.openSearch();
    return;
   }
  }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
   const composed = e.composedPath ? e.composedPath() : [];
   const active = composed[0] || this.root.activeElement;
   if (composed.includes(this) || this.root.contains(active)) {
    e.preventDefault();
    e.stopPropagation();
    this.openFinder();
    return;
   }
  }
  if (e.key === 'Escape' && (this.palettePopOpen || this.themePopOpen)) {
   e.preventDefault();
   e.stopPropagation();
   this.palettePopOpen = false;
   this.themePopOpen = false;
   this.render();
   this.canvasEl?.focus({preventScroll: true});
   return;
  }
  if (e.key === 'Escape' && this.modalKind) {
   e.preventDefault();
   e.stopPropagation();
   this.modalKind = null;
   this.renderModal();
   this.canvasEl?.focus({preventScroll: true});
   return;
  }
  if (e.key === '?' && !e.ctrlKey && !e.metaKey && !e.altKey) {
   const composed = e.composedPath ? e.composedPath() : [];
   const active = composed[0] || this.root.activeElement;
   if (!composed.includes(this) && !this.root.contains(active)) return;
   const isField = node =>
    Boolean(
     node &&
      (node.isContentEditable ||
       node.tagName === 'INPUT' ||
       node.tagName === 'TEXTAREA' ||
       node.tagName === 'SELECT' ||
       node.matches?.('input, textarea, select, [contenteditable], [contenteditable="true"]'))
    );
   if (isField(active) || isField(e.target) || this.editingId) return;
   if (
    this.modalKind ||
    this.palettePopOpen ||
    this.themePopOpen ||
    this._searchCtrl?.isOpen() ||
    this.root?.querySelector?.('.suite-ref-popover, .mm-ctx-menu, .suite-context-menu')
   ) {
    return;
   }
   e.preventDefault();
   e.stopPropagation();
   this.openShortcutsModal();
  }
 }

 graphHeaders() {
  const h = {'content-type': 'application/json'};
  const tkt = this.getAttribute('ticket') || '';
  const adm = this.getAttribute('admin-key') || localStorage.getItem(`emergens.board.admin.${this.roomId}`) || '';
  if (tkt) h.authorization = `Bearer ${tkt}`;
  if (adm) h['x-admin-key'] = adm;
  return h;
 }

 ensureGraphCatalog(force = false) {
  if (this._graphCatalog && !force) return this._graphCatalog;
  if (this._catalogLoading) return this._graphCatalog;
  this._catalogLoading = true;
  fetchGraphCatalog({
   server: this.server,
   getHeaders: () => this.graphHeaders(),
   queryDocs: queryLiveSpaceDocs(this),
   force
  })
   .then(cat => {
    this._graphCatalog = cat;
    if (!this.editingId) this.render();
   })
   .catch(() => {})
   .finally(() => {
    this._catalogLoading = false;
   });
  return this._graphCatalog;
 }

 getWidgetStateValue(id) {
  return (id && this.doc?.liveWidgets?.[id]) || null;
 }

 getRoomTimerValue(id) {
  if (id && id !== 'room') return null;
  const t = this.doc?.timer;
  if (!t || !Number.isFinite(Number(t.endsAt))) return null;
  const rem = Math.max(0, Number(t.endsAt) - Date.now());
  return {
   ...t,
   running: t.running !== undefined ? Boolean(t.running) : rem > 0,
   durationMs: Number(t.durationMs) || 0
  };
 }

 getRoomContextValue() {
  const map = new Map();
  const add = p => {
   if (!p) return;
   const name = String(p.displayName || p.name || p.handle || p.id || '').trim();
   const id = String(p.id || p.userId || name).trim();
   if (!id || !name) return;
   if (!map.has(id)) map.set(id, {id, name});
  };
  add(this.me);
  const peers = Array.isArray(this.rt?.peers) ? this.rt.peers : [...(this.rt?.peers?.values?.() || [])];
  for (const p of peers) add(p);
  for (const p of this.getSearchPeople()) add(p);
  const onlineIds = new Set();
  const onlineMap = new Map();
  const addOnline = p => {
   if (!p) return;
   onlineIds.add(p.cid || p.id || p.name || 'me');
   const name = String(p.displayName || p.name || p.handle || p.id || '').trim();
   const id = String(p.id || p.userId || name).trim();
   if (id && name && !onlineMap.has(id)) onlineMap.set(id, {id, name, online: true});
  };
  if (this.me) addOnline(this.me);
  for (const p of peers) addOnline(p);
  return {
   doc: this.doc,
   actorId: this.me?.id || this.me?.userId || this.me?.name || '',
   actor: this.me || null,
   onlineCount: Math.max(1, onlineIds.size || peers.length + (this.me ? 1 : 0)),
   onlineParticipants: [...onlineMap.values()],
   participants: [...map.values()],
   roomUrl: resolveShareInfo({
    roomId: this.roomId,
    tool: 'mindmap',
    server: this.server,
    shareUrl: this.getAttribute('share-url') || '',
    code: this.getAttribute('room-code') || ''
   }).joinUrl
  };
 }

 updateOnlineChips() {
  if (!this.root) return;
  const label = `${this.getRoomContextValue().onlineCount} online`;
  for (const chip of this.root.querySelectorAll('.c-chip-online')) {
   const lbl = chip.querySelector('.c-chip-lbl');
   if (lbl && lbl.textContent !== label) lbl.textContent = label;
   if (chip.dataset?.chipPlain !== undefined) chip.dataset.chipPlain = label;
  }
 }

 handleWidgetAction(act) {
  if (!act || !this.doc) return;
  const widgetId = act.id || act.widgetId || '';
  const isRoomTimer = act.kind === 'room-timer' || (act.kind === 'timer' && (widgetId === 'room' || /^@timer$/i.test(String(act.raw || ''))));
  if (isRoomTimer) {
   if (!this.isAdmin) return;
   const cur = this.doc?.timer || null;
   const now = Date.now();
   const curRem = cur?.endsAt ? Math.max(0, Number(cur.endsAt) - now) : Number(cur?.durationMs || 0);
   if (act.action === 'set') {
    const parsed = act.spec !== undefined ? parseTimerEditSpec(act.spec, now) : null;
    const hasMs =
     act.durationMs !== null &&
     act.durationMs !== undefined &&
     act.durationMs !== '' &&
     typeof act.durationMs !== 'boolean' &&
     Number.isFinite(Number(act.durationMs));
    const ms = Math.max(5000, hasMs ? Number(act.durationMs) : parsed?.durationMs || 300_000);
    const lbl = act.label !== undefined ? String(act.label).trim() : parsed?.label || '';
    return this.op({type: 'mindmap.settings', timer: {endsAt: now + ms, durationMs: ms, ...(lbl ? {label: lbl} : {})}});
   }
   if (act.action === 'start') {
    const ms = curRem > 0 ? curRem : Number(act.durationMs) || 300_000;
    return this.op({type: 'mindmap.settings', timer: {endsAt: now + ms, durationMs: ms}});
   }
   if (act.action === 'pause' || act.action === 'reset') {
    return this.op({type: 'mindmap.settings', timer: null});
   }
   if (act.action === 'add') {
    const delta = Number(act.deltaMs) || 60_000;
    const nextRem = Math.max(1000, curRem + delta);
    const dur = Math.max(Number(cur?.durationMs) || 0, nextRem);
    return this.op({type: 'mindmap.settings', timer: {endsAt: now + nextRem, durationMs: dur}});
   }
   return;
  }
  const roomCtx = this.getRoomContextValue();
  const op = buildWidgetUpdateOp(act, roomCtx);
  if (!op) return;
  return this.op(op);
 }

 renderMindmapNodeText(text) {
  const raw = String(text ?? '');
  if (
   /\[\[(?:timer|status|poll|countdown|pick|progress|qr|ref|link|img):|\[@[A-Za-zÅÄÖåäö_]|@(?:timer|online|hh:mm|tid|klocka|clock|time|datum|vecka|konst\.|const\.)|\{\{/i.test(
    raw
   )
  ) {
   this.ensureGraphCatalog();
   return renderRichConceptHtml(raw, {
    graphResolved: this.graphResolved,
    catalog: this._graphCatalog,
    getWidgetState: id => this.getWidgetStateValue(id),
    getRoomTimer: id => this.getRoomTimerValue(id),
    getRoomContext: () => this.getRoomContextValue()
   });
  }
  return applyInlineMarkdownHtml(esc(raw));
 }

 getSearchPeople() {
  const map = new Map();
  for (const n of Object.values(this.doc?.nodes || {})) {
   if (n.authorName) map.set(n.authorId || n.authorName, n.authorName);
  }
  return [...map.entries()].map(([id, name]) => ({id, name}));
 }

 applySearchState() {
  if (!this.wrapEl || !this._searchCtrl || !this.doc) return;
  const active = this._searchCtrl.isActive();
  const f = this._searchCtrl.getState();
  this.wrapEl.dataset.searchActive = active ? 'on' : 'off';
  this.wrapEl.dataset.searchMode = f.mode || 'dim';
  const nodeEls = [...(this.canvasEl?.querySelectorAll('.mm-node[data-mm-id]') ?? [])];
  const matched = [];
  for (const el of nodeEls) {
   const n = this.doc.nodes?.[el.dataset.mmId];
   if (!n) continue;
   const type = n.id === this.doc.rootId ? 'root' : 'branch';
   const searchText = `${n.text || ''} ${n.description || ''} ${(n.tags || []).join(' ')}`;
   const ok = !active || matchesSearchFilter({searchText, type, authorId: n.authorId || n.authorName, authorName: n.authorName}, f);
   el.dataset.searchMatch = ok ? 'true' : 'false';
   delete el.dataset.searchCurrent;
   if (ok) matched.push({id: n.id, el});
  }
  this._searchCtrl.setStats(active ? matched.length : 0, nodeEls.length, this._searchCursor);
  if (active && matched.length) {
   const cur = matched[Math.min(this._searchCursor, matched.length - 1)];
   cur.el.dataset.searchCurrent = 'true';
  }
 }

 focusSearchMatch(idx) {
  this._searchCursor = idx;
  this.applySearchState();
  const cur = this.canvasEl?.querySelector('[data-search-current="true"]');
  const id = cur?.dataset?.mmId;
  if (id) {
   this.selected = id;
   this.selectedIds = new Set([id]);
   this.centerOnNode(id);
  }
 }

 bulkDeleteSelected() {
  if (!this.canEdit || !this.doc) return;
  const ids = [...this.selectedIds].filter(id => id !== this.doc.rootId && this.doc.nodes[id]);
  if (!ids.length) return;
  this.selected = this.doc.rootId;
  this.selectedIds = new Set([this.doc.rootId]);
  for (const id of ids) this.op({type: 'node.delete', id});
 }

 animateLayoutNodes(movedIds, prevPositions = {}) {
  clearTimeout(this._layoutAnimTimer);
  if (!Array.isArray(movedIds) || !movedIds.length) return;
  const nextPositions = this._lastLayout?.positions || {};
  const els = [];
  for (const id of movedIds) {
   const el = this.canvasEl?.querySelector?.(`.mm-node[data-mm-id="${id}"]`);
   if (!el || el.classList?.contains?.('dragging')) continue;
   const prev = prevPositions[id];
   const next = nextPositions[id];
   if (prev && next && el.style) {
    const offX = Math.round(prev.x - next.x);
    const offY = Math.round(prev.y - next.y);
    if (offX || offY) {
     el.style.transform = `translate(calc(-50% + ${offX}px), calc(-50% + ${offY}px))`;
     void el.offsetWidth;
    }
   }
   el.classList?.add?.('suite-layout-animating');
   if (el.style) el.style.transform = '';
   els.push(el);
  }
  this._layoutAnimTimer = setTimeout(() => {
   for (const el of els) {
    el.classList?.remove?.('suite-layout-animating');
   }
  }, 190);
 }

 async applyBulkSpatialLayout(kind, ids) {
  if (!this.canEdit || !this.doc || !Array.isArray(ids) || ids.length < 2) return false;
  const layout = this._lastLayout || layoutMindmap(this.doc);
  const positions = layout?.positions || {};
  const layoutMode = this.doc.layoutMode || 'radial';
  const items = [];
  for (const id of ids) {
   if (layoutMode !== 'free' && id === this.doc.rootId) continue;
   const node = this.doc.nodes?.[id];
   const p = positions[id];
   if (!node || !p) continue;
   const nodeEl = this.canvasEl?.querySelector?.(`.mm-node[data-mm-id="${id}"]`);
   const w = Math.max(40, Number(node.w) || nodeEl?.offsetWidth || 160);
   const h = Math.max(28, Number(node.h) || nodeEl?.offsetHeight || 44);
   items.push({
    id,
    x: p.x - w / 2,
    y: p.y - h / 2,
    w,
    h,
    p,
    node
   });
  }
  if (items.length < 2) return false;

  const sig = [...items.map(it => it.id)].sort().join(',');
  let moves = [];
  let label = 'Strukturera grenar';
  if (kind === 'tidy') {
   const mode = this._lastTidySig === sig && this._lastTidyMode ? nextTidyCycleMode(this._lastTidyMode) : 'auto';
   const res = computeTidyLayout(items, {mode, gapX: 28, gapY: 24, align: 'center'});
   this._lastTidySig = sig;
   this._lastTidyMode = res.mode;
   moves = res.moves;
  } else if (kind === 'pack') {
   this._lastTidyMode = null;
   moves = computePackLayout(items, {gapX: 22, gapY: 22});
   label = 'Fös ihop grenar';
  } else {
   this._lastTidyMode = null;
   moves = computeSpreadLayout(items, {gapX: 32, gapY: 28});
   label = 'Separera grenar';
  }

  let freeShiftX = 0;
  let freeShiftY = 0;
  if (layoutMode === 'free') {
   const isFin = v => v !== null && v !== undefined && v !== '' && typeof v !== 'boolean' && Number.isFinite(Number(v));
   const refNode = Object.values(this.doc.nodes || {}).find(n => n && isFin(n.fx) && isFin(n.fy) && positions[n.id]);
   if (refNode) {
    freeShiftX = positions[refNode.id].x - Number(refNode.fx);
    freeShiftY = positions[refNode.id].y - Number(refNode.fy);
   } else {
    const rootNode = this.doc.nodes?.[this.doc.rootId];
    const rootPos = positions[this.doc.rootId];
    if (rootPos) {
     freeShiftX = rootPos.x - (420 + (rootNode?.dx ?? 0));
     freeShiftY = rootPos.y - (270 + (rootNode?.dy ?? 0));
    }
   }
  }

  const itemById = new Map(items.map(it => [it.id, it]));
  const prevPositions = {};
  const ops = [];
  for (const mv of moves) {
   const item = itemById.get(mv.id);
   if (!item) continue;
   const targetCenterX = Math.round(mv.x + item.w / 2);
   const targetCenterY = Math.round(mv.y + item.h / 2);
   const deltaX = targetCenterX - item.p.x;
   const deltaY = targetCenterY - item.p.y;
   if (Math.abs(deltaX) < 0.5 && Math.abs(deltaY) < 0.5) continue;
   prevPositions[mv.id] = {x: item.p.x, y: item.p.y};
   if (layoutMode === 'free') {
    const hasFx =
     item.node.fx !== null && item.node.fx !== undefined && item.node.fx !== '' && typeof item.node.fx !== 'boolean' && Number.isFinite(Number(item.node.fx));
    const hasFy =
     item.node.fy !== null && item.node.fy !== undefined && item.node.fy !== '' && typeof item.node.fy !== 'boolean' && Number.isFinite(Number(item.node.fy));
    const baseFx = hasFx ? Number(item.node.fx) : item.p.x - freeShiftX;
    const baseFy = hasFy ? Number(item.node.fy) : item.p.y - freeShiftY;
    ops.push({type: 'node.update', id: mv.id, fx: Math.round(baseFx + deltaX), fy: Math.round(baseFy + deltaY)});
   } else {
    const nextDx = Math.max(-1200, Math.min(1200, Math.round((item.node.dx ?? 0) + deltaX)));
    const nextDy = Math.max(-1200, Math.min(1200, Math.round((item.node.dy ?? 0) + deltaY)));
    ops.push({type: 'node.update', id: mv.id, dx: nextDx, dy: nextDy});
   }
  }
  if (!ops.length) return false;

  if (typeof this.rt?.batch === 'function') {
   const res = await this.rt.batch(ops, {label});
   if (res?.ok === false) return false;
  } else {
   const undoEntries = ops.map(op => this.buildUndoEntry(op)).filter(Boolean);
   for (const op of ops) {
    await this.op(op, {skipHistory: true});
   }
   if (undoEntries.length) {
    this.history.push({
     label,
     undo: async () => {
      for (let i = undoEntries.length - 1; i >= 0; i--) {
       await undoEntries[i].undo();
      }
      return true;
     },
     redo: async () => {
      for (const entry of undoEntries) {
       await entry.redo();
      }
      return true;
     }
    });
   }
  }

  this.animateLayoutNodes(Object.keys(prevPositions), prevPositions);
  return true;
 }

 renderBulkBar() {
  if (!this.bulkEl || !this.doc) return;
  const ids = [...this.selectedIds].filter(id => this.doc.nodes?.[id]);
  if (ids.length < 2) {
   this.bulkEl.hidden = true;
   this.bulkEl.innerHTML = '';
   return;
  }
  const actions = [
   ...(this.canEdit
    ? [
       {id: 'tidy', label: 'Strukturera', title: 'Städa markerade noder i rad, kolumn eller rutnät'},
       {id: 'pack', label: 'Fös ihop', title: 'Dra samman markerade noder med jämnt mellanrum'},
       {id: 'spread', label: 'Separera', title: 'Sprid ut överlappande noder med luftutrymme'},
       {id: 'to-board', label: '-> Board', title: 'Skicka markerade grenar till Board'},
       {id: 'delete', label: 'Ta bort', danger: true, title: 'Ta bort markerade grenar'}
      ]
    : [])
  ];
  this.bulkEl.hidden = false;
  this.bulkEl.innerHTML = `<div class="suite-bulk-bar">${renderBulkBarHtml({
   count: ids.length,
   unitLabel: 'grenar markerade',
   palette: this.canEdit ? getThemePaletteHexes(this.activeThemeId()) : [],
   actions
  })}</div>`;
  this.bulkEl.onclick = e => {
   e.stopPropagation();
   const color = e.target.closest('[data-bulk-color]')?.dataset.bulkColor;
   if (color && this.canEdit) {
    for (const id of ids) this.op({type: 'node.update', id, color, recolorSubtree: false});
    return;
   }
   const act = e.target.closest('[data-bulk-act]')?.dataset.bulkAct;
   if (!act) return;
   if (act === 'clear') {
    this.selectedIds = new Set(this.selected ? [this.selected] : []);
    this.render();
   } else if (act === 'tidy' || act === 'pack' || act === 'spread') {
    void this.applyBulkSpatialLayout(act, ids);
   } else if (act === 'delete') {
    this.bulkDeleteSelected();
   } else if (act === 'to-board') {
    const items = ids.flatMap(id => this.collectSubtreeItems(id));
    this.dispatchEvent(
     new CustomEvent('studio-transfer', {
      bubbles: true,
      composed: true,
      detail: {sourceTool: 'mindmap', sourceRoomId: this.roomId, sourceTitle: this.doc?.title || 'Mindmap', targetTool: 'whiteboard', mode: 'copy', items}
     })
    );
   }
  };
 }

 setState(doc, me = {id: 'local', name: 'Facilitator', role: 'admin'}) {
  this.doc = doc;
  this.me = me;
  this.render();
 }

 async connect() {
  const wsBase = this.server.replace(/^http/, 'ws');
  const ticket = this.getAttribute('ticket') || undefined;
  const adminKey = this.getAttribute('admin-key') || localStorage.getItem(`emergens.board.admin.${this.roomId}`) || undefined;
  const name = this.getAttribute('name') || localStorage.getItem('emergens.board.name') || 'Deltagare';
  const rt = connectRealtime({
   url: `${wsBase}/ws`,
   room: this.roomId,
   hello: {ticket, adminKey, name},
   reducer: {apply: (doc, op, me) => applyMindmapOp(doc, op, me), patch: applyMindmapPatch}
  });
  this.rt = rt;
  bindRemoteBatchUndo(rt, this.history, {getActorId: () => this.me?.id});
  rt.on('welcome', (msg, initialDoc) => {
   this.me = msg?.me ?? rt.me;
   this.docAccess = msg?.meta?.access ?? this.docAccess;
   this.doc = initialDoc ?? msg?.doc ?? this.doc;
   this.render();
  });
  rt.on('doc', doc => {
   this.doc = doc;
   this.render();
   this.dispatchEvent(new CustomEvent('studio-activity', {bubbles: true, composed: true, detail: {source: 'mindmap', room: this.roomId}}));
   this.dispatchEvent(new CustomEvent('studio-source-updated', {bubbles: true, composed: true, detail: {tool: 'mindmap', roomId: this.roomId, doc: this.doc}}));
  });
  rt.on('peers', () => this.updateOnlineChips());
  rt.on('signal', (kind, data) => {
   if (kind === 'access-changed' && data?.access) {
    this.docAccess = data.access;
    this.docBar?.sync();
   }
  });
  rt.on('saveState', st => {
   this.saveState = st || 'saved';
   this.updateSaveUi();
  });
 }

 updateSaveUi() {
  this.docBar?.sync();
  if (this.doc) syncIdleFooter(this.footEl, this, 'mindmap', {inlineSlot: true});
  const btn = this.barEl?.querySelector('[data-mm-act="save"]');
  if (!btn) return;
  const ui = describeSaveState(this.saveState);
  btn.dataset.saveState = this.saveState || 'saved';
  btn.title = ui.title;
  const span = btn.querySelector('span');
  if (span) span.textContent = ui.label;
 }

 async saveNow() {
  if (!this.rt) {
   this.saveState = 'saved';
   this.updateSaveUi();
   return true;
  }
  if (typeof this.rt.flushNow === 'function') {
   this.saveState = 'saving';
   this.updateSaveUi();
   try {
    await this.rt.flushNow();
    this.saveState = 'saved';
    this.updateSaveUi();
    return true;
   } catch {
    this.saveState = 'dirty';
    this.updateSaveUi();
    return false;
   }
  }
  this.saveState = 'saved';
  this.updateSaveUi();
  return true;
 }

 buildUndoEntry(operation) {
  if (!this.doc || !operation?.type) return null;
  const run = o => this.op(o, {skipHistory: true});
  if (operation.type === 'node.add' && operation.id) {
   return {undo: () => run({type: 'node.delete', id: operation.id}), redo: () => run(operation)};
  }
  if (operation.type === 'node.delete' && operation.id) {
   const prev = this.doc.nodes?.[operation.id];
   if (!prev) return null;
   const copy = structuredClone(prev);
   return {undo: () => run({type: 'node.add', ...copy}), redo: () => run(operation)};
  }
  if (operation.type === 'node.update' && operation.id) {
   const prev = this.doc.nodes?.[operation.id];
   if (!prev) return null;
   const restore = {type: 'node.update', id: operation.id};
   for (const key of ['text', 'color', 'description', 'fx', 'fy', 'dx', 'dy', 'w', 'h']) {
    if (key in operation) restore[key] = prev[key] === undefined ? null : prev[key];
   }
   return {undo: () => run(restore), redo: () => run(operation)};
  }
  if (operation.type === 'node.move' && operation.id) {
   const prev = this.doc.nodes?.[operation.id];
   if (!prev) return null;
   return {undo: () => run({type: 'node.move', id: operation.id, parentId: prev.parentId}), redo: () => run(operation)};
  }
  if (operation.type === 'mindmap.settings' && 'theme' in operation) {
   const prevTheme = this.doc.theme;
   return {undo: () => run({type: 'mindmap.settings', theme: prevTheme}), redo: () => run(operation)};
  }
  return null;
 }

 async undo() {
  if (!this.canEdit) return false;
  if (!this.history.canUndo()) return false;
  return this.history.undo();
 }

 async redo() {
  if (!this.canEdit) return false;
  if (!this.history.canRedo()) return false;
  return this.history.redo();
 }

 async op(operation, {skipHistory = false} = {}) {
  const undoEntry = skipHistory ? null : this.buildUndoEntry(operation);
  this.dispatchEvent(new CustomEvent('studio-activity', {bubbles: true, composed: true, detail: {source: 'mindmap', room: this.roomId, op: operation?.type}}));
  if (this.rt) {
   const res = await this.rt.op(operation);
   if (res?.ok !== false) {
    if (undoEntry) this.history.push(undoEntry);
    if (!this.rt?.flushNow && this.saveState === 'saved') {
     this.saveState = 'dirty';
     this.updateSaveUi();
    }
   }
   return res;
  }
  const res = applyMindmapOp(this.doc, operation, this.me);
  if (res.ok) {
   this.doc = res.state;
   if (undoEntry) this.history.push(undoEntry);
   this.render();
   this.dispatchEvent(new CustomEvent('studio-source-updated', {bubbles: true, composed: true, detail: {tool: 'mindmap', roomId: this.roomId, doc: this.doc}}));
  }
  return res;
 }

 collectSubtreeItems(nodeId = null) {
  if (!this.doc) return [];
  if (!nodeId || nodeId === this.doc.rootId) {
   return docToTransferItems('mindmap', this.doc).map(it => ({...it, sourceTool: 'mindmap', sourceRoomId: this.roomId}));
  }
  const nodes = this.doc.nodes || {};
  const rootNode = nodes[nodeId];
  if (!rootNode) return [];
  const children = Object.values(nodes)
   .filter(n => n.parentId === nodeId)
   .map(n => n.text)
   .filter(Boolean);
  const items = children.length
   ? [
      {
       kind: 'bullets',
       title: rootNode.text,
       items: children,
       color: rootNode.color,
       sourceTool: 'mindmap',
       sourceRoomId: this.roomId,
       sourceEntityId: rootNode.id
      }
     ]
   : [
      {
       kind: 'note',
       title: rootNode.text,
       text: rootNode.text,
       color: rootNode.color,
       sourceTool: 'mindmap',
       sourceRoomId: this.roomId,
       sourceEntityId: rootNode.id
      }
     ];
  return items;
 }

 sendToTarget(targetTool, mode = 'copy', nodeId = null) {
  const items = this.collectSubtreeItems(nodeId);
  if (!items.length) return;
  this.dispatchEvent(
   new CustomEvent('studio-transfer', {
    bubbles: true,
    composed: true,
    detail: {sourceTool: 'mindmap', sourceRoomId: this.roomId, sourceTitle: this.doc?.title || 'Mindmap', targetTool, mode, items}
   })
  );
 }

 openMindmapQrModal() {
  const {joinUrl, code} = resolveShareInfo({
   roomId: this.roomId,
   tool: 'mindmap',
   server: this.server,
   shareUrl: this.getAttribute('share-url') || '',
   code: this.getAttribute('room-code') || ''
  });
  openShareQrModal(this.modalHostEl || this.root, {
   title: `Dela & QR · ${toolFullName('mindmap')}`,
   joinUrl,
   code,
   extraHtml: '<p style="margin:0 0 8px;color:#94a3b8;font-size:12.5px">Skanna QR-koden eller skicka länken för att samarbeta i tankekartan.</p>'
  });
 }

 openNodeContextMenu(x, y, nodeId = null) {
  const node = nodeId ? this.doc?.nodes?.[nodeId] : null;
  const label = node ? `Gren: ${node.text}` : 'Hela tankekartan';
  openContextMenu(this.root, {
   x,
   y,
   title: label,
   items: [
    {header: `Skicka till ${suiteName()}-flik`},
    {label: 'Board (kopia)', onSelect: () => this.sendToTarget('whiteboard', 'copy', nodeId)},
    {label: 'Board (live-länk)', hint: 'live', onSelect: () => this.sendToTarget('whiteboard', 'live', nodeId)},
    {label: 'Anteckningar (kopia)', onSelect: () => this.sendToTarget('notes', 'copy', nodeId)},
    {label: 'Anteckningar (live-länk)', hint: 'live', onSelect: () => this.sendToTarget('notes', 'live', nodeId)},
    {label: 'Deck (slides)', onSelect: () => this.sendToTarget('deck', 'copy', nodeId)},
    {label: 'Pulse (ord)', onSelect: () => this.sendToTarget('pulse', 'copy', nodeId)}
   ]
  });
 }

 addNode(anchorId, {dir = 'right'} = {}) {
  if (!this.canEdit || !this.doc) return;
  const anchor = this.doc.nodes?.[anchorId] || this.doc.nodes?.[this.doc.rootId];
  if (!anchor) return;
  const layoutMode = this.doc.layoutMode || 'radial';
  const beforePos = this._lastLayout?.positions?.[anchor.id];
  const id = `mm_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
  const isRoot = anchor.id === this.doc.rootId;
  let op;
  if (layoutMode === 'free') {
   const baseFx = Number.isFinite(Number(anchor.fx)) ? Number(anchor.fx) : Math.round(beforePos?.x ?? 420);
   const baseFy = Number.isFinite(Number(anchor.fy)) ? Number(anchor.fy) : Math.round(beforePos?.y ?? 270);
   const fx = dir === 'right' ? baseFx + 230 : dir === 'left' ? baseFx - 230 : baseFx;
   const fy = dir === 'up' ? baseFy - 95 : dir === 'down' ? baseFy + 95 : baseFy;
   op = {type: 'node.add', id, parentId: anchor.id, text: 'Ny idé', dir, fx, fy};
  } else if (isRoot) {
   op = {type: 'node.add', id, parentId: anchor.id, text: 'Ny idé', dir};
  } else {
   const side = beforePos?.side || 'right';
   const outward = layoutMode === 'tree' ? 'right' : layoutMode === 'tree-v' ? 'down' : side === 'bottom' ? 'down' : side;
   if (dir === outward) {
    op = {type: 'node.add', id, parentId: anchor.id, text: 'Ny idé', dir};
   } else {
    const insertDir = dir === 'up' || dir === 'left' ? 'up' : 'down';
    const parentId = anchor.parentId && this.doc.nodes[anchor.parentId] ? anchor.parentId : this.doc.rootId;
    op = {
     type: 'node.add',
     id,
     parentId,
     text: 'Ny idé',
     insertDir,
     anchorId: anchor.id,
     ...(anchor.dir ? {dir: anchor.dir} : {})
    };
   }
  }
  const res = applyMindmapOp(this.doc, op, this.me || {id: 'local', name: 'Facilitator', role: 'admin'});
  if (!res?.ok) return;
  const run = o => this.op(o, {skipHistory: true});
  this.history?.push({
   undo: () => run({type: 'node.delete', id}),
   redo: () => run(op)
  });
  this.doc = res.state;
  this.selected = id;
  this.selectedIds = new Set([id]);
  this.editingId = null;
  this.render();
  const afterPos = this._lastLayout?.positions?.[anchor.id];
  if (beforePos && afterPos) {
   this.view.x -= Math.round((afterPos.x - beforePos.x) * this.view.scale);
   this.view.y -= Math.round((afterPos.y - beforePos.y) * this.view.scale);
   this.applyStageTransform();
  }
  this.startEdit(id);
  if (this.rt) {
   void this.rt.op(op);
  }
 }

 addNodeAtClientPoint(clientX, clientY) {
  if (!this.canEdit || !this.doc || !this.canvasEl) return;
  const anchorId = this.selected && this.doc.nodes?.[this.selected] ? this.selected : this.doc.rootId;
  const anchor = this.doc.nodes?.[anchorId] || this.doc.nodes?.[this.doc.rootId];
  if (!anchor) return;
  const rect = this.canvasEl.getBoundingClientRect();
  const sc = this.view.scale || 1;
  const worldX = (clientX - rect.left - this.view.x) / sc;
  const worldY = (clientY - rect.top - this.view.y) / sc;
  const layoutMode = this.doc.layoutMode || 'radial';
  const beforePos = this._lastLayout?.positions?.[anchor.id];
  const relX = beforePos ? worldX - beforePos.x : 220;
  const relY = beforePos ? worldY - beforePos.y : 0;
  let dir = 'right';
  if (layoutMode === 'tree-v') dir = 'down';
  else if (layoutMode === 'tree') dir = 'right';
  else if (Math.abs(relX) >= Math.abs(relY)) dir = relX >= 0 ? 'right' : 'left';
  else dir = relY >= 0 ? 'down' : 'up';

  const id = `mm_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
  const actor = this.me || {id: 'local', name: 'Facilitator', role: 'admin'};
  let op;
  if (layoutMode === 'free') {
   const anchorRawX = Number.isFinite(Number(anchor.fx)) ? Number(anchor.fx) : anchor.id === this.doc.rootId ? 420 : Math.round(beforePos?.x ?? 420);
   const anchorRawY = Number.isFinite(Number(anchor.fy)) ? Number(anchor.fy) : anchor.id === this.doc.rootId ? 270 : Math.round(beforePos?.y ?? 270);
   const fx = Math.round(beforePos ? anchorRawX + (worldX - beforePos.x) : worldX);
   const fy = Math.round(beforePos ? anchorRawY + (worldY - beforePos.y) : worldY);
   op = {type: 'node.add', id, parentId: anchor.id, text: 'Ny idé', dir, fx, fy};
  } else {
   const baseOp = {type: 'node.add', id, parentId: anchor.id, text: 'Ny idé', dir, dx: 0, dy: 0};
   const probe = applyMindmapOp(this.doc, baseOp, actor);
   let dx = 0;
   let dy = 0;
   if (probe?.ok && beforePos) {
    const probeLayout = layoutMindmap(probe.state);
    const probeAnchor = probeLayout?.positions?.[anchor.id];
    const probeNode = probeLayout?.positions?.[id];
    if (probeAnchor && probeNode) {
     dx = Math.max(-1200, Math.min(1200, Math.round(worldX - beforePos.x - (probeNode.x - probeAnchor.x))));
     dy = Math.max(-1200, Math.min(1200, Math.round(worldY - beforePos.y - (probeNode.y - probeAnchor.y))));
    }
   }
   op = {type: 'node.add', id, parentId: anchor.id, text: 'Ny idé', dir, dx, dy};
  }
  const res = applyMindmapOp(this.doc, op, actor);
  if (!res?.ok) return;
  const run = o => this.op(o, {skipHistory: true});
  this.history?.push({
   undo: () => run({type: 'node.delete', id}),
   redo: () => run(op)
  });
  this.doc = res.state;
  this.selected = id;
  this.selectedIds = new Set([id]);
  this.editingId = null;
  this.render();
  const afterPos = this._lastLayout?.positions?.[anchor.id];
  if (beforePos && afterPos) {
   this.view.x -= Math.round((afterPos.x - beforePos.x) * this.view.scale);
   this.view.y -= Math.round((afterPos.y - beforePos.y) * this.view.scale);
   this.applyStageTransform();
  }
  this.startEdit(id);
  if (this.rt) {
   void this.rt.op(op);
  }
 }

 startEdit(id, initialChar = null) {
  if (!this.canEdit) return;
  const nodeEl = this.canvasEl.querySelector(`[data-mm-id="${id}"]`);
  const node = this.doc?.nodes?.[id];
  if (!nodeEl || !node) return;
  this.selected = id;
  this.selectedIds = new Set([id]);
  this.editingId = id;
  const span = nodeEl.querySelector('.mm-node-text');
  if (!span) return;
  const ed = document.createElement('div');
  ed.className = 'mm-node-edit';
  ed.contentEditable = 'true';
  ed.setAttribute('role', 'textbox');
  ed.setAttribute('aria-label', 'Redigera nodtext');
  if (initialChar !== null) {
   ed.textContent = initialChar;
  } else {
   ed.innerHTML = this.renderMindmapNodeText(node.text || '');
  }
  span.replaceWith(ed);
  ed.focus();
  const sel = this.root?.getSelection?.() || globalThis.getSelection?.();
  if (sel && ed.isConnected && typeof document?.createRange === 'function') {
   try {
    const range = document.createRange();
    range.selectNodeContents(ed);
    if (initialChar !== null) range.collapse(false);
    sel.removeAllRanges?.();
    sel.addRange?.(range);
   } catch {
    // Ignorera mock-DOM
   }
  }
  let pendingBlurCommit = null;
  const commit = save => {
   clearTimeout(pendingBlurCommit);
   pendingBlurCommit = null;
   if (this.editingId !== id) return;
   if (save && this.root?.querySelector?.('.suite-ref-popover')) return;
   this.editingId = null;
   this.selected = id;
   this.selectedIds = new Set([id]);
   const next = serializeRichEditable(ed).trim();
   if (save && next && next !== node.text) {
    void Promise.resolve(this.op({type: 'node.update', id, text: next})).finally(() => {
     this.canvasEl?.focus({preventScroll: true});
    });
   } else {
    this.render();
   }
   this.canvasEl?.focus({preventScroll: true});
  };
  ed.addEventListener('keydown', e => {
   e.stopPropagation();
   if (this.root?.querySelector?.('.suite-ref-popover')) return;
   if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
    e.preventDefault();
    commit(true);
   } else if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    commit(true);
   } else if (e.key === 'Escape') {
    e.preventDefault();
    commit(false);
   } else if (e.key === 'Tab') {
    e.preventDefault();
    const curId = id;
    commit(true);
    if (!e.shiftKey) {
     requestAnimationFrame(() => this.addNode(curId, {dir: 'right'}));
    }
   }
  });
  ed.addEventListener('blur', () => {
   if (this.root?.querySelector?.('.suite-ref-popover')) {
    clearTimeout(pendingBlurCommit);
    pendingBlurCommit = setTimeout(() => {
     pendingBlurCommit = null;
     if (this.editingId !== id) return;
     if (this.root?.activeElement === ed || this.root?.querySelector?.('.suite-ref-popover')) return;
     commit(true);
    }, 150);
    return;
   }
   commit(true);
  });
 }

 navigateByArrow(key) {
  const positions = this._lastLayout?.positions;
  const curPos = positions?.[this.selected];
  if (!positions || !curPos) return;
  const vec = key === 'ArrowRight' ? {x: 1, y: 0} : key === 'ArrowLeft' ? {x: -1, y: 0} : key === 'ArrowDown' ? {x: 0, y: 1} : {x: 0, y: -1};
  let best = null;
  let bestScore = Infinity;
  for (const cand of Object.values(positions)) {
   if (cand.id === this.selected) continue;
   const dx = cand.x - curPos.x;
   const dy = cand.y - curPos.y;
   const along = dx * vec.x + dy * vec.y;
   if (along <= 12) continue;
   const perp = Math.abs(dx * vec.y - dy * vec.x);
   if (perp > along * 2.2 + 60) continue;
   const score = along + perp * 2.1;
   if (score < bestScore) {
    bestScore = score;
    best = cand.id;
   }
  }
  if (!best) {
   const curNode = this.doc?.nodes?.[this.selected];
   if ((key === 'ArrowLeft' || key === 'ArrowUp') && curNode?.parentId && positions[curNode.parentId]) {
    best = curNode.parentId;
   } else if (key === 'ArrowRight' || key === 'ArrowDown') {
    const firstChild = Object.values(this.doc?.nodes || {}).find(n => n.parentId === this.selected && positions[n.id]);
    if (firstChild) best = firstChild.id;
   }
  }
  if (best) {
   this.selected = best;
   this.render();
   this.canvasEl?.focus();
  }
 }

 exportToBoard() {
  if (!this.doc) return;
  const items = toLiveBoardItems(this.doc, this.selected !== this.doc.rootId ? this.selected : null, 8);
  this.dispatchEvent(new CustomEvent('tool-export-items', {bubbles: true, composed: true, detail: {source: 'mindmap', title: this.doc.title, items}}));
 }

 convertToBoard() {
  if (!this.doc) return;
  const boardState = mindToBoardState(this.doc, {actor: this.me || {id: 'sys', name: 'Studio'}});
  if (this.onConvertToBoard) {
   this.onConvertToBoard(boardState);
   return;
  }
  this.dispatchEvent(new CustomEvent('tool-convert-board', {bubbles: true, composed: true, detail: {source: 'mindmap', state: boardState}}));
 }

 fitStage(layout, animate = false) {
  const rect = this.canvasEl?.getBoundingClientRect();
  const vals = Object.values(layout?.positions || {});
  if (!rect || !rect.width || !rect.height || !vals.length) return;
  const padW = 140;
  const padH = 65;
  const minX = Math.min(...vals.map(v => v.x - padW));
  const maxX = Math.max(...vals.map(v => v.x + padW));
  const minY = Math.min(...vals.map(v => v.y - padH));
  const maxY = Math.max(...vals.map(v => v.y + padH));
  const boxW = Math.max(260, maxX - minX);
  const boxH = Math.max(200, maxY - minY);
  const maxScale = this.mode === 'card' ? 0.92 : 1.05;
  const scale = Math.max(0.24, Math.min(maxScale, Math.min(rect.width / boxW, rect.height / boxH)));
  const midX = (minX + maxX) / 2;
  const midY = (minY + maxY) / 2;
  this.view = {
   x: Math.round(rect.width / 2 - midX * scale),
   y: Math.round(rect.height / 2 - midY * scale),
   scale
  };
  this.applyStageTransform(animate);
 }

 centerStage(layout) {
  this.fitStage(layout);
 }

 centerOnNode(id) {
  const rect = this.canvasEl?.getBoundingClientRect();
  const pos = this._lastLayout?.positions?.[id];
  if (!rect || !rect.width || !rect.height || !pos) return;
  this.selected = id;
  const nextScale = Math.max(this.view.scale, 1);
  this.view = {
   x: Math.round(rect.width / 2 - pos.x * nextScale),
   y: Math.round(rect.height / 2 - pos.y * nextScale),
   scale: nextScale
  };
  this.applyStageTransform(true);
  this.canvasEl?.querySelectorAll('[data-mm-id]').forEach(el => {
   el.classList.toggle('selected', el.dataset.mmId === id);
  });
 }

 applyStageTransform(animate = false) {
  const stage = this.canvasEl?.querySelector('.mm-stage');
  if (stage) {
   if (animate) {
    stage.style.transition = 'transform 0.24s cubic-bezier(0.2, 0.8, 0.2, 1)';
    setTimeout(() => {
     if (stage.isConnected) stage.style.transition = '';
    }, 260);
   } else {
    stage.style.transition = '';
   }
   stage.style.transform = `translate(${this.view.x}px, ${this.view.y}px) scale(${this.view.scale})`;
  }
  const pct = this.zoomBarEl?.querySelector('[data-mm-zoom-label]');
  if (pct) pct.textContent = `${Math.round(this.view.scale * 100)}%`;
 }

 wireCanvasPointer() {
  let drag = null;
  this.canvasEl.addEventListener('pointerdown', e => {
   if (e.button !== 0) return;
   const resizeHandle = e.target.closest('[data-mm-resize]');
   if (resizeHandle && this.canEdit) {
    const id = resizeHandle.dataset.mmResize;
    const nodeEl = resizeHandle.closest('[data-mm-id]');
    const node = this.doc?.nodes?.[id];
    if (!nodeEl || !node) return;
    this.selected = id;
    this.selectedIds = new Set([id]);
    const startW = Math.round(nodeEl.offsetWidth || node.w || 160);
    const startH = Math.round(nodeEl.offsetHeight || node.h || 44);
    startCornerResize({
     event: e,
     startW,
     startH,
     minW: 112,
     maxW: 560,
     minH: 36,
     maxH: 360,
     scale: this.view.scale || 1,
     onPreview: ({w, h}) => {
      nodeEl.classList.add('resizing', 'is-resized');
      nodeEl.style.width = `${w}px`;
      nodeEl.style.minHeight = `${h}px`;
      nodeEl.style.maxWidth = 'none';
     },
     onCommit: ({w, h, changed}) => {
      nodeEl.classList.remove('resizing');
      if (changed) this.op({type: 'node.update', id, w, h});
     }
    });
    return;
   }
   const nodeEl = e.target.closest('[data-mm-id]');
   if (nodeEl && (e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey) {
    if (e.target.closest('button, input, a[href]')) return;
    const selText = this.root?.getSelection?.()?.toString?.() || globalThis.getSelection?.()?.toString?.() || '';
    if (selText.trim()) return;
    e.preventDefault();
    e.stopPropagation();
    const id = nodeEl.dataset.mmId;
    const idsToCopy = this.selectedIds?.has?.(id) && this.selectedIds.size > 1 ? [...this.selectedIds] : [id];
    if (this.copySelectedNodes(null, {overrideIds: idsToCopy})) {
     flashCopiedElement(nodeEl);
    }
    return;
   }
   if (e.target.closest('button, input, .mm-node-edit, [contenteditable], .c-chip')) return;
   if (nodeEl && e.shiftKey) {
    e.preventDefault();
    e.stopPropagation();
    const id = nodeEl.dataset.mmId;
    this.selectedIds = toggleSelection(this.selectedIds, id, {additive: true});
    this.selected = id;
    this.render();
    return;
   }
   if (nodeEl && this.canEdit) {
    const id = nodeEl.dataset.mmId;
    const node = this.doc?.nodes?.[id];
    if (!node) return;
    const wasSelected = this.selected === id;
    this.selected = id;
    if (this.selectedIds.size <= 1 || !this.selectedIds.has(id)) {
     this.selectedIds = new Set([id]);
    }
    drag = {
     kind: 'node',
     id,
     wasSelected,
     clickedText: Boolean(e.target.closest('.mm-node-text')),
     nodeEl,
     sx: e.clientX,
     sy: e.clientY,
     odx: node.dx ?? 0,
     ody: node.dy ?? 0,
     ox: parseFloat(nodeEl.style.left) || 0,
     oy: parseFloat(nodeEl.style.top) || 0,
     dx: node.dx ?? 0,
     dy: node.dy ?? 0,
     moved: false
    };
    this.canvasEl.setPointerCapture?.(e.pointerId);
    return;
   }
   if (e.shiftKey) {
    const cRect = this.canvasEl.getBoundingClientRect();
    const sx = e.clientX - cRect.left;
    const sy = e.clientY - cRect.top;
    drag = {kind: 'lasso', sx, sy, cx: sx, cy: sy, moved: true};
    this.canvasEl.setPointerCapture?.(e.pointerId);
    return;
   }
   this.selectedIds = new Set(this.selected ? [this.selected] : []);
   drag = {kind: 'pan', sx: e.clientX, sy: e.clientY, vx: this.view.x, vy: this.view.y, moved: false};
   this.canvasEl.classList.add('panning');
   this.canvasEl.setPointerCapture?.(e.pointerId);
  });

  this.canvasEl.addEventListener('pointermove', e => {
   if (!drag) return;
   if (drag.kind === 'lasso') {
    const cRect = this.canvasEl.getBoundingClientRect();
    drag.cx = e.clientX - cRect.left;
    drag.cy = e.clientY - cRect.top;
    const r = normalizeRect(drag.sx, drag.sy, drag.cx, drag.cy);
    if (this.lassoEl) {
     this.lassoEl.hidden = false;
     this.lassoEl.style.cssText = `left:${r.left}px;top:${r.top + this.canvasEl.offsetTop}px;width:${r.width}px;height:${r.height}px;`;
    }
    const sc = this.view.scale || 1;
    const wRect = normalizeRect((r.left - this.view.x) / sc, (r.top - this.view.y) / sc, (r.right - this.view.x) / sc, (r.bottom - this.view.y) / sc);
    const items = Object.values(this._lastLayout?.positions || {}).map(p => ({id: p.id, x: p.x - 80, y: p.y - 22, w: 160, h: 44}));
    const hits = findIdsInRect(items, wRect);
    this.selectedIds = new Set(hits);
    if (hits.length) this.selected = hits[hits.length - 1];
    this.canvasEl.querySelectorAll('[data-mm-id]').forEach(el => {
     el.classList.toggle('selected', this.selectedIds.has(el.dataset.mmId) || this.selected === el.dataset.mmId);
    });
    this.renderBulkBar();
    return;
   }
   const rawDx = e.clientX - drag.sx;
   const rawDy = e.clientY - drag.sy;
   if (Math.hypot(rawDx, rawDy) > 3) drag.moved = true;
   if (!drag.moved) return;
   if (drag.kind === 'pan') {
    this.view.x = Math.round(drag.vx + rawDx);
    this.view.y = Math.round(drag.vy + rawDy);
    this.applyStageTransform();
    return;
   }
   const s = this.view.scale || 1;
   drag.dx = Math.round(drag.odx + rawDx / s);
   drag.dy = Math.round(drag.ody + rawDy / s);
   const nx = Math.round(drag.ox + rawDx / s);
   const ny = Math.round(drag.oy + rawDy / s);
   drag.nodeEl.classList.add('dragging');
   drag.nodeEl.style.left = `${nx}px`;
   drag.nodeEl.style.top = `${ny}px`;
   // Update connected SVG Bezier edges live at 60fps
   if (this._lastLayout) {
    const pos = this._lastLayout.positions;
    if (pos[drag.id]) {
     pos[drag.id] = {...pos[drag.id], x: nx, y: ny};
     this.canvasEl.querySelectorAll(`[data-edge-from="${drag.id}"], [data-edge-to="${drag.id}"]`).forEach(pathEl => {
      const a = pos[pathEl.dataset.edgeFrom];
      const b = pos[pathEl.dataset.edgeTo];
      if (a && b) pathEl.setAttribute('d', bezierPath(a, b, this.doc?.layoutMode || 'radial'));
     });
    }
   }
  });

  const end = () => {
   if (!drag) return;
   const cur = drag;
   drag = null;
   if (this.lassoEl) this.lassoEl.hidden = true;
   this.canvasEl.classList.remove('panning');
   if (cur.kind === 'lasso') {
    this.render();
    return;
   }
   if (cur.kind === 'node') {
    cur.nodeEl.classList.remove('dragging');
    if (cur.moved && (cur.dx !== cur.odx || cur.dy !== cur.ody)) {
     if (this.doc?.layoutMode === 'free') {
      const nx = Math.round(parseFloat(cur.nodeEl.style.left) || 0);
      const ny = Math.round(parseFloat(cur.nodeEl.style.top) || 0);
      this.op({type: 'node.update', id: cur.id, fx: nx, fy: ny});
     } else {
      this.op({type: 'node.update', id: cur.id, dx: cur.dx, dy: cur.dy});
     }
    } else if (!cur.moved) {
     const nowClick = Date.now();
     const isDbl = this._lastNodeClick && this._lastNodeClick.id === cur.id && nowClick - this._lastNodeClick.at < 360;
     if (isDbl) {
      this._lastNodeClick = null;
      clearTimeout(this._clickEditTimer);
      clearTimeout(this._dblResetTimer);
      this._justDblClicked = true;
      this._dblResetTimer = setTimeout(() => {
       this._justDblClicked = false;
      }, 380);
      this.centerOnNode(cur.id);
     } else {
      this._lastNodeClick = {id: cur.id, at: nowClick};
      if (cur.wasSelected && cur.clickedText) {
       clearTimeout(this._clickEditTimer);
       this._clickEditTimer = setTimeout(() => {
        if (!this.editingId && !this._justDblClicked) this.startEdit(cur.id);
        this._justDblClicked = false;
       }, 260);
      } else {
       this.render();
       this.canvasEl?.focus();
      }
     }
    }
   }
  };
  this.canvasEl.addEventListener('pointerover', e => {
   const nodeEl = e.target.closest?.('[data-mm-id]');
   const nextHover = nodeEl?.dataset?.mmId || null;
   if (nextHover !== this.hoveredId) {
    this.hoveredId = nextHover;
    this.updateSubtreeHoverHighlight();
   }
  });
  this.canvasEl.addEventListener('pointerleave', () => {
   if (this.hoveredId) {
    this.hoveredId = null;
    this.updateSubtreeHoverHighlight();
   }
  });

  this.canvasEl.addEventListener('pointerup', end);
  this.canvasEl.addEventListener('pointercancel', end);

  this.canvasEl.addEventListener(
   'wheel',
   e => {
    e.preventDefault();
    const rect = this.canvasEl.getBoundingClientRect();
    const factor = Math.exp(-e.deltaY * 0.0014);
    const nextScale = Math.max(0.35, Math.min(2.2, this.view.scale * factor));
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const ratio = nextScale / this.view.scale;
    this.view.x = Math.round(mx - (mx - this.view.x) * ratio);
    this.view.y = Math.round(my - (my - this.view.y) * ratio);
    this.view.scale = nextScale;
    this.applyStageTransform();
   },
   {passive: false}
  );
 }

 updateSubtreeHoverHighlight() {
  if (!this.canvasEl || !this.doc?.nodes) return;
  const depths = new Map();
  if (this.hoveredId && this.doc.nodes[this.hoveredId]) {
   const queue = [[this.hoveredId, 0]];
   depths.set(this.hoveredId, 0);
   while (queue.length > 0) {
    const [curId, d] = queue.shift();
    for (const n of Object.values(this.doc.nodes)) {
     if (n.parentId === curId && !depths.has(n.id)) {
      depths.set(n.id, d + 1);
      queue.push([n.id, d + 1]);
     }
    }
   }
  }
  this.canvasEl.querySelectorAll('[data-mm-id]').forEach(el => {
   const id = el.dataset.mmId;
   const d = depths.get(id);
   if (d !== undefined) {
    el.style.setProperty('--mm-pulse-delay', `${d * 75}ms`);
    el.classList.toggle('mm-hover-root', d === 0);
    el.classList.add('mm-branch-hover');
   } else {
    el.classList.remove('mm-branch-hover', 'mm-hover-root');
    el.style.removeProperty('--mm-pulse-delay');
   }
  });
  this.canvasEl.querySelectorAll('[data-edge-to]').forEach(pathEl => {
   const toId = pathEl.dataset.edgeTo;
   const fromId = pathEl.dataset.edgeFrom;
   const d = depths.get(toId);
   if (d !== undefined && depths.has(fromId)) {
    pathEl.style.setProperty('--mm-pulse-delay', `${Math.max(0, (d - 1) * 75)}ms`);
    pathEl.classList.add('mm-edge-pulse');
   } else {
    pathEl.classList.remove('mm-edge-pulse');
    pathEl.style.removeProperty('--mm-pulse-delay');
   }
  });
 }

 updateTimerChip() {
  const chip = this.barEl?.querySelector('[data-mm-timer]');
  if (!chip || !this.doc) return;
  if (!this.doc.timer?.endsAt) {
   chip.hidden = true;
   return;
  }
  const left = Math.max(0, this.doc.timer.endsAt - Date.now());
  chip.hidden = false;
  chip.textContent = left > 0 ? `⏱ ${formatTimerMs(left)}` : '⏱ Tiden är ute!';
 }

 renderModal() {
  if (!this.modalHostEl) return;
  if (!this.modalKind || !this.doc) {
   this.modalHostEl.innerHTML = '';
   return;
  }
  if (this.modalKind === 'report') {
   const rep = buildMindmapReport(this.doc);
   const md = mindmapToMarkdown(rep);
   const html = mindmapToHtml(rep);
   this.modalHostEl.innerHTML = `<div class="mm-modal-bg"><div class="mm-modal" role="dialog" aria-label="Rapport & Export">
    <div class="mm-modal-head"><strong>Rapport &amp; Export</strong><button type="button" class="mm-btn sm" data-mm-mclose>Stäng (Esc)</button></div>
    <div class="mm-row"><button type="button" class="mm-btn sm ${this.reportTab === 'html' ? 'primary' : ''}" data-mm-rtab="html">HTML</button><button type="button" class="mm-btn sm ${this.reportTab === 'md' ? 'primary' : ''}" data-mm-rtab="md">Markdown</button></div>
    ${this.reportTab === 'html' ? `<iframe class="mm-rep-frame" srcdoc="${esc(html)}"></iframe>` : `<pre class="mm-rep-pre">${esc(md)}</pre>`}
    <div class="mm-row"><button type="button" class="mm-btn sm" data-mm-rcopy>Kopiera Markdown</button><button type="button" class="mm-btn sm primary" data-mm-rdl>Ladda ner HTML</button></div>
   </div></div>`;
   this.modalHostEl.querySelector('[data-mm-mclose]')?.addEventListener('click', () => {
    this.modalKind = null;
    this.renderModal();
   });
   this.modalHostEl.querySelectorAll('[data-mm-rtab]').forEach(b =>
    b.addEventListener('click', () => {
     this.reportTab = b.dataset.mmRtab;
     this.renderModal();
    })
   );
   this.modalHostEl.querySelector('[data-mm-rcopy]')?.addEventListener('click', () => navigator.clipboard?.writeText?.(md));
   this.modalHostEl.querySelector('[data-mm-rdl]')?.addEventListener('click', () => {
    const blob = new Blob([html], {type: 'text/html;charset=utf-8'});
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${this.doc.title || 'mindmap'}.html`;
    a.click();
    URL.revokeObjectURL(a.href);
   });
   return;
  }
  if (this.modalKind === 'facilitate' && this.isAdmin) {
   const p = this.perms;
   const wm = this.doc.watermark ?? {preset: 'none', text: ''};
   this.modalHostEl.innerHTML = `<div class="mm-modal-bg"><div class="mm-modal" role="dialog" aria-label="Facilitera · ${esc(toolFullName('mindmap'))}">
    <div class="mm-modal-head"><strong>Facilitera · ${esc(toolFullName('mindmap'))}</strong><button type="button" class="mm-btn sm" data-mm-mclose>Stäng (Esc)</button></div>
    <div class="mm-field">Live-läge &amp; Behörigheter
     <div class="mm-row">
      <button type="button" class="mm-btn sm ${p.editMode === 'collab' ? 'primary' : ''}" data-mm-perm="collab">Live-läge (alla redigerar &amp; drar)</button>
      <button type="button" class="mm-btn sm ${p.editMode === 'admin' ? 'primary' : ''}" data-mm-perm="admin">Endast facilitator</button>
      <button type="button" class="mm-btn sm ${p.allowVotes ? 'primary' : ''}" data-mm-votes="${p.allowVotes ? '0' : '1'}">Röstning: ${p.allowVotes ? 'På' : 'Av'}</button>
     </div>
    </div>
    <div class="mm-field">Tema
     <div class="mm-row">${SUITE_THEMES.map(t => `<button type="button" class="mm-btn sm ${this.activeThemeId() === t.id ? 'primary' : ''}" data-mm-theme="${t.id}">${esc(t.label)}</button>`).join('')}</div>
    </div>
    <div class="mm-field">Timer
     <div class="mm-row"><button type="button" class="mm-btn sm" data-mm-timer-set="60000">⏱ 1 min</button><button type="button" class="mm-btn sm" data-mm-timer-set="180000">⏱ 3 min</button><button type="button" class="mm-btn sm" data-mm-timer-set="300000">⏱ 5 min</button><button type="button" class="mm-btn sm" data-mm-timer-set="0">Stoppa</button></div>
    </div>
    <div class="mm-field">Vattenmärke
     <div class="mm-row"><button type="button" class="mm-btn sm ${wm.preset === 'none' ? 'primary' : ''}" data-mm-wm="none">Inget</button><button type="button" class="mm-btn sm ${wm.preset === 'consid' ? 'primary' : ''}" data-mm-wm="consid">Consid-logotyp</button><input type="text" data-mm-wm-text data-no-ref-picker value="${esc(wm.text || '')}" placeholder="Valfri text…" style="flex:1;padding:6px 10px;border-radius:8px;border:1px solid rgba(148,163,184,.3);background:rgba(15,23,42,.9);color:#fff"><button type="button" class="mm-btn sm primary" data-mm-wm="save">Spara</button></div>
    </div>
   </div></div>`;
   this.modalHostEl.querySelector('[data-mm-mclose]')?.addEventListener('click', () => {
    this.modalKind = null;
    this.renderModal();
   });
   this.modalHostEl
    .querySelectorAll('[data-mm-perm]')
    .forEach(b => b.addEventListener('click', () => this.op({type: 'mindmap.settings', permissions: {editMode: b.dataset.mmPerm}})));
   this.modalHostEl
    .querySelector('[data-mm-votes]')
    ?.addEventListener('click', e => this.op({type: 'mindmap.settings', permissions: {allowVotes: e.currentTarget.dataset.mmVotes === '1'}}));
   this.modalHostEl.querySelectorAll('[data-mm-theme]').forEach(b => b.addEventListener('click', () => this.setThemeInstant(b.dataset.mmTheme)));
   this.modalHostEl.querySelectorAll('[data-mm-timer-set]').forEach(b =>
    b.addEventListener('click', () => {
     const ms = Number(b.dataset.mmTimerSet);
     this.op({type: 'mindmap.settings', timer: ms > 0 ? {endsAt: Date.now() + ms, durationMs: ms} : null});
    })
   );
   this.modalHostEl.querySelectorAll('[data-mm-wm]').forEach(b =>
    b.addEventListener('click', () => {
     const act = b.dataset.mmWm;
     if (act === 'none') return this.op({type: 'mindmap.settings', watermark: null});
     if (act === 'consid') return this.op({type: 'mindmap.settings', watermark: {preset: 'consid', text: '', style: 'center', opacity: 0.08}});
     const text = this.modalHostEl.querySelector('[data-mm-wm-text]')?.value?.trim() || '';
     this.op({type: 'mindmap.settings', watermark: text ? {preset: 'custom', text, style: 'center', opacity: 0.08} : null});
    })
   );
  }
  if (this.modalKind === 'inspect') {
   const n = this.doc.nodes[this.inspectId];
   if (!n) {
    this.modalKind = null;
    this.modalHostEl.innerHTML = '';
    return;
   }
   this.modalHostEl.innerHTML = `<div class="mm-modal-bg"><form class="mm-modal" data-mm-inspect-form role="dialog" aria-label="Nod-detaljer">
     <div class="mm-modal-head"><strong>Nod-detaljer</strong><button type="button" class="mm-btn sm" data-mm-mclose>Stäng (Esc)</button></div>
     <div class="mm-field">Rubrik
      <input type="text" name="text" value="${esc(n.text || '')}" maxlength="240" required style="padding:7px 9px;border-radius:2px;border:1px solid var(--line-strong);background:var(--bg);color:var(--ink);font:inherit">
     </div>
     <div class="mm-field">Utförlig beskrivning (syns i läget Detaljer)
      <textarea name="description" rows="3" maxlength="1200" placeholder="Fördjupande text, kontext eller kriterier…" style="padding:7px 9px;border-radius:2px;border:1px solid var(--line-strong);background:var(--bg);color:var(--ink);font:inherit;resize:vertical">${esc(n.description || '')}</textarea>
     </div>
     <div class="mm-field">Dolda kommentarer / talarstöd (syns i läget Talarstöd)
      <textarea name="hiddenNotes" rows="2" maxlength="1000" placeholder="Privata anteckningar eller frågor till mötet…" style="padding:7px 9px;border-radius:2px;border:1px solid var(--line-strong);background:var(--bg);color:var(--ink);font:inherit;resize:vertical">${esc(n.hiddenNotes || '')}</textarea>
     </div>
     <div class="mm-field">Taggar (komma-separerade)
      <input type="text" name="tags" data-no-ref-picker value="${esc((n.tags || []).join(', '))}" placeholder="t.ex. Prioriterad, Q4, UX" style="padding:7px 9px;border-radius:2px;border:1px solid var(--line-strong);background:var(--bg);color:var(--ink);font:inherit">
     </div>
     <div class="mm-row" style="justify-content:flex-end">
      <button type="submit" class="mm-btn primary">Spara detaljer</button>
     </div>
    </form></div>`;
   this.modalHostEl.querySelector('[data-mm-mclose]')?.addEventListener('click', () => {
    this.modalKind = null;
    this.renderModal();
    this.canvasEl?.focus({preventScroll: true});
   });
   const inspectForm = this.modalHostEl.querySelector('[data-mm-inspect-form]');
   inspectForm?.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
     e.preventDefault();
     e.stopPropagation();
     inspectForm.requestSubmit();
    }
   });
   inspectForm?.addEventListener('submit', e => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const tags = String(fd.get('tags') || '')
     .split(',')
     .map(t => t.trim())
     .filter(Boolean);
    this.op({
     type: 'node.update',
     id: n.id,
     text: String(fd.get('text') || '').trim() || n.text,
     description: String(fd.get('description') || ''),
     hiddenNotes: String(fd.get('hiddenNotes') || ''),
     tags
    });
    this.modalKind = null;
    this.renderModal();
    this.canvasEl?.focus({preventScroll: true});
   });
  }
 }

 render() {
  if (!this.wrapEl || !this.doc) return;
  this.wrapEl.dataset.mode = this.mode;
  const theme = this.activeThemeId();
  const themeDef = getStudioTheme(theme);
  const themePalette = getThemePaletteHexes(theme);
  applyStudioTheme(this.wrapEl, theme);
  this.docBar?.sync();
  if (!this.getAttribute('surface') && this._lastSurfaceTheme !== theme) {
   const sHost = this.root.querySelector('.mm-surface-host');
   if (sHost) sHost.innerHTML = renderThemeBackdrop(theme);
   this._lastSurfaceTheme = theme;
  }
  const wmHtml = renderWatermarkMarkup(this.doc.watermark);
  if (this.wmEl) {
   this.wmEl.hidden = !wmHtml;
   this.wmEl.innerHTML = wmHtml;
  }

  const count = Math.max(0, Object.keys(this.doc.nodes).length - 1);
  const compact = this.mode === 'card';
  const curNode = this.doc.nodes[this.selected] ?? this.doc.nodes[this.doc.rootId];
  const layoutMode = this.doc.layoutMode || 'radial';
  const detailMode = this.localDetailMode || this.doc.detailMode || 'compact';
  const hasOffsets = Object.values(this.doc.nodes).some(n => n.dx || n.dy);
  const saveUi = describeSaveState(this.saveState);

  this.barEl.innerHTML = `<span class="mm-badge">${esc(toolFullName('mindmap'))}</span>
<h2>${esc(this.doc.title)}</h2>
<span class="mm-pill">${this.perms.editMode === 'collab' ? '🟢 Live-läge' : '🔒 Endast facilitator'}</span>
<span class="mm-pill" data-mm-timer ${this.doc.timer?.endsAt ? '' : 'hidden'}></span>
<span class="suite-history-group" role="group" aria-label="Historik"><button type="button" class="suite-history-btn" data-mm-act="undo" ${this.history.canUndo() ? '' : 'disabled'} title="Ångra (Ctrl+Z)">↶</button><button type="button" class="suite-history-btn" data-mm-act="redo" ${this.history.canRedo() ? '' : 'disabled'} title="Gör om (Ctrl+Y)">↷</button></span>
<button type="button" class="suite-save-btn" data-mm-act="save" data-save-state="${esc(this.saveState || 'saved')}" title="${esc(saveUi.title)}">💾 <span>${esc(saveUi.label)}</span></button>
${
 !compact && this.isAdmin
  ? `<div class="mm-seg" role="group" aria-label="Layout">${MINDMAP_LAYOUTS.map(m => `<button type="button" class="${layoutMode === m ? 'on' : ''}" data-mm-layout="${m}">${esc(LAYOUT_LABELS[m])}</button>`).join('')}</div>`
  : ''
}
${
 !compact
  ? `<div class="mm-seg" role="group" aria-label="Detaljnivå">${MINDMAP_DETAIL_MODES.map(d => `<button type="button" class="${detailMode === d ? 'on' : ''}" data-mm-detail="${d}">${esc(DETAIL_LABELS[d])}</button>`).join('')}</div>`
  : ''
}
${
 this.canEdit
  ? `<div class="mm-palette-wrap">
     <div class="mm-palette mm-palette-inline" title="Färg på vald nod (${esc(themeDef.shortLabel)})">${themePalette
      .slice(0, 8)
      .map(
       c =>
        `<button type="button" class="mm-swatch ${curNode?.color === c ? 'on' : ''}" style="background:${c}" data-mm-color="${c}" aria-label="Färg ${c}"></button>`
      )
      .join(
       ''
      )}<button type="button" class="mm-btn sm ${this.recolorBranch ? 'primary' : ''}" data-mm-branch-color title="Färga hela undergrenen">Gren</button></div>
     <button type="button" class="mm-btn sm mm-palette-trigger ${this.palettePopOpen ? 'primary' : ''}" data-mm-act="palette-pop" aria-haspopup="dialog" aria-expanded="${this.palettePopOpen ? 'true' : 'false'}" title="Färgpalett (${esc(themeDef.shortLabel)})"><span class="mm-swatch-dot" style="background:${esc(curNode?.color || themePalette[0])}"></span><span>Färg</span></button>
    </div>`
  : ''
}
<div class="suite-theme-wrap">
 <button type="button" class="mm-btn ${this.themePopOpen ? 'primary' : ''}" data-mm-act="theme-pop" aria-haspopup="menu" aria-expanded="${this.themePopOpen ? 'true' : 'false'}" title="Byt tema i ett klick">🎨 ${esc(themeDef.shortLabel)}</button>
 ${this.themePopOpen ? `<div class="suite-theme-pop" role="menu" aria-label="Välj tema">${renderThemePickerOptions(theme, {attrName: 'data-mm-theme-opt'})}</div>` : ''}
</div>
${this.canEdit ? `<button type="button" class="mm-btn primary" data-mm-act="add-child">+ Gren</button>` : ''}
${this.perms.allowVotes || this.isAdmin ? `<button type="button" class="mm-btn" data-mm-act="vote" title="Rösta på vald gren">⭐ Rösta</button>` : ''}
${hasOffsets && this.canEdit ? `<button type="button" class="mm-btn" data-mm-act="reset-layout">Återställ</button>` : ''}
<button type="button" class="mm-btn" data-mm-act="finder" title="Infoga från andra flikar eller datakällor (Ctrl+K)">+ Infoga</button>
<button type="button" class="mm-btn" data-mm-act="search" title="Sök och filtrera (Ctrl+F)">🔍</button>
<button type="button" class="mm-btn" data-mm-act="qr" title="QR-kod och deltagarlänk">QR</button>
${!compact ? `<button type="button" class="mm-btn" data-mm-act="send" title="Skicka till annan flik">Skicka ↗</button>` : ''}
${!compact ? `<button type="button" class="mm-btn" data-mm-act="report">Rapport</button>` : ''}
${!compact && this.isAdmin ? `<button type="button" class="mm-btn" data-mm-act="facilitate">Facilitera</button>` : ''}
${!compact ? `<button type="button" class="mm-btn primary" data-mm-act="convert">→ Board</button>` : ''}
${compact ? `<button type="button" class="mm-btn" data-mm-act="expand">Expandera</button>` : ''}`;

  this.updateTimerChip();

  this.barEl.onclick = e => {
   const pickedTheme = e.target.closest('[data-mm-theme-opt]')?.dataset.mmThemeOpt;
   if (pickedTheme) {
    e.stopPropagation();
    this.setThemeInstant(pickedTheme);
    return;
   }
   const layout = e.target.closest('[data-mm-layout]')?.dataset.mmLayout;
   if (layout) {
    this.centeredOnce = false;
    return this.op({type: 'mindmap.settings', layoutMode: layout});
   }
   const det = e.target.closest('[data-mm-detail]')?.dataset.mmDetail;
   if (det) {
    this.localDetailMode = det;
    this.centeredOnce = false;
    if (this.isAdmin) this.op({type: 'mindmap.settings', detailMode: det});
    else this.render();
    return;
   }
   const color = e.target.closest('[data-mm-color]')?.dataset.mmColor;
   if (color && curNode) {
    return this.op({type: 'node.update', id: curNode.id, color, recolorSubtree: this.recolorBranch});
   }
   if (e.target.closest('[data-mm-branch-color]')) {
    this.recolorBranch = !this.recolorBranch;
    return this.render();
   }
   const actBtn = e.target.closest('[data-mm-act]');
   const act = actBtn?.dataset.mmAct;
   if (act === 'palette-pop') {
    e.stopPropagation();
    this.palettePopOpen = !this.palettePopOpen;
    this.themePopOpen = false;
    this.render();
    return;
   }
   if (act === 'theme-pop') {
    e.stopPropagation();
    this.themePopOpen = !this.themePopOpen;
    this.palettePopOpen = false;
    this.render();
    return;
   }
   if (act === 'undo') return void this.undo();
   if (act === 'redo') return void this.redo();
   if (act === 'save') return void this.saveNow();
   if (act === 'add-child') this.addNode(this.selected || this.doc.rootId, {dir: 'right'});
   if (act === 'vote' && this.selected !== this.doc.rootId) this.op({type: 'node.vote', id: this.selected});
   if (act === 'reset-layout') {
    this.centeredOnce = false;
    this.op({type: 'mindmap.resetLayout'});
   }
   if (act === 'finder') this.openFinder();
   if (act === 'search') this.openSearch();
   if (act === 'qr') this.openMindmapQrModal();
   if (act === 'send' && actBtn) {
    const r = actBtn.getBoundingClientRect();
    this.openNodeContextMenu(r.left, r.bottom + 6, null);
   }
   if (act === 'report') {
    this.modalKind = 'report';
    this.renderModal();
   }
   if (act === 'facilitate') {
    this.modalKind = 'facilitate';
    this.renderModal();
   }
   if (act === 'convert') this.convertToBoard();
   if (act === 'export') this.exportToBoard();
   if (act === 'expand') this.dispatchEvent(new CustomEvent('tool-expand', {bubbles: true, composed: true, detail: {tool: 'mindmap', room: this.roomId}}));
  };

  if (this.editingId) return;
  const effectiveDoc = detailMode !== this.doc.detailMode ? {...this.doc, detailMode} : this.doc;
  const layout = layoutMindmap(effectiveDoc);
  this._lastLayout = layout;
  const {positions, edges, width, height} = layout;

  const paths = edges
   .map(ed => {
    const a = positions[ed.from];
    const b = positions[ed.to];
    if (!a || !b) return '';
    const sw = ed.depth === 1 ? 4 : ed.depth === 2 ? 2.8 : 2;
    return `<path data-edge-from="${esc(ed.from)}" data-edge-to="${esc(ed.to)}" d="${bezierPath(a, b, layoutMode)}" fill="none" stroke="${esc(ed.color)}" stroke-width="${sw}" stroke-linecap="round" stroke-opacity="0.65"/>`;
   })
   .join('');

  const roomCtx = this.getRoomContextValue();
  const nodeTitleCtx = {
   catalog: this._graphCatalog,
   graphResolved: this.graphResolved,
   doc: this.doc,
   widgets: this.doc?.liveWidgets,
   actorId: roomCtx.actorId,
   onlineCount: roomCtx.onlineCount,
   getWidgetState: id => this.getWidgetStateValue(id),
   getRoomTimer: id => this.getRoomTimerValue(id),
   getRoomContext: () => roomCtx
  };
  const formatNodeTitle = raw => renderLiveWidgetsToPlainText(convertBracketTokensToReadable(raw, nodeTitleCtx), nodeTitleCtx);

  const nodesHtml = Object.values(positions)
   .map(p => {
    const n = p.node;
    const sel = this.selected === n.id || this.selectedIds.has(n.id) ? ' selected' : '';
    const isRoot = n.id === this.doc.rootId;
    const voteCount = n.votes?.length ?? 0;
    const showRich = detailMode !== 'compact' && (n.description || (n.tags && n.tags.length));
    const showSecret = detailMode === 'facilitator' && n.hiddenNotes;
    const dirButtons = !this.canEdit
     ? ''
     : layoutMode === 'free' || (isRoot && (layoutMode === 'radial' || layoutMode === 'bilateral'))
       ? `<button type="button" class="mm-dir-add top" data-mm-add-dir="up" data-mm-anchor="${n.id}" title="Lägg till nod ovanför">+</button>
          <button type="button" class="mm-dir-add right" data-mm-add-dir="right" data-mm-anchor="${n.id}" title="Lägg till till höger">+</button>
          <button type="button" class="mm-dir-add bottom" data-mm-add-dir="down" data-mm-anchor="${n.id}" title="Lägg till nod under">+</button>
          <button type="button" class="mm-dir-add left" data-mm-add-dir="left" data-mm-anchor="${n.id}" title="Lägg till till vänster">+</button>`
       : isRoot && layoutMode === 'tree-v'
         ? `<button type="button" class="mm-dir-add bottom" data-mm-add-dir="down" data-mm-anchor="${n.id}" title="Lägg till undergren">+</button>`
         : isRoot
           ? `<button type="button" class="mm-dir-add right" data-mm-add-dir="right" data-mm-anchor="${n.id}" title="Lägg till undergren">+</button>`
           : layoutMode === 'tree-v' || p.side === 'down' || p.side === 'bottom'
             ? `<button type="button" class="mm-dir-add bottom" data-mm-add-dir="down" data-mm-anchor="${n.id}" title="Lägg till undergren">+</button>
                <button type="button" class="mm-dir-add left" data-mm-add-dir="left" data-mm-anchor="${n.id}" title="Lägg till syskon till vänster">+</button>
                <button type="button" class="mm-dir-add right" data-mm-add-dir="right" data-mm-anchor="${n.id}" title="Lägg till syskon till höger">+</button>`
             : p.side === 'up'
               ? `<button type="button" class="mm-dir-add top" data-mm-add-dir="up" data-mm-anchor="${n.id}" title="Lägg till undergren">+</button>
                  <button type="button" class="mm-dir-add left" data-mm-add-dir="left" data-mm-anchor="${n.id}" title="Lägg till syskon till vänster">+</button>
                  <button type="button" class="mm-dir-add right" data-mm-add-dir="right" data-mm-anchor="${n.id}" title="Lägg till syskon till höger">+</button>`
               : p.side === 'left'
                 ? `<button type="button" class="mm-dir-add left" data-mm-add-dir="left" data-mm-anchor="${n.id}" title="Lägg till undergren">+</button>
                    <button type="button" class="mm-dir-add top" data-mm-add-dir="up" data-mm-anchor="${n.id}" title="Lägg till nod ovanför">+</button>
                    <button type="button" class="mm-dir-add bottom" data-mm-add-dir="down" data-mm-anchor="${n.id}" title="Lägg till nod under">+</button>`
                 : `<button type="button" class="mm-dir-add right" data-mm-add-dir="right" data-mm-anchor="${n.id}" title="Lägg till undergren">+</button>
                    <button type="button" class="mm-dir-add top" data-mm-add-dir="up" data-mm-anchor="${n.id}" title="Lägg till nod ovanför">+</button>
                    <button type="button" class="mm-dir-add bottom" data-mm-add-dir="down" data-mm-anchor="${n.id}" title="Lägg till nod under">+</button>`;
    const hasCustomSize = Number.isFinite(Number(n.w)) || Number.isFinite(Number(n.h));
    const sizeStyle = `${Number.isFinite(Number(n.w)) ? `width:${Number(n.w)}px;max-width:none;` : ''}${Number.isFinite(Number(n.h)) ? `min-height:${Number(n.h)}px;` : ''}`;
    return `<div class="mm-node${isRoot ? ' root' : ''}${sel}${n.liveRef ? ' is-live' : ''}${showRich || showSecret ? ' is-rich' : ''}${hasCustomSize ? ' is-resized' : ''}" data-mm-id="${n.id}" style="left:${p.x}px;top:${p.y}px;--c:${esc(n.color)};${sizeStyle}" tabindex="0" role="button">
 <div class="mm-node-main">
  <span class="mm-node-text" title="${esc(formatNodeTitle(n.text))}">${this.renderMindmapNodeText(n.text)}</span>
  ${n.liveRef ? `<span class="mm-mini" title="Live-länkad — uppdateras automatiskt från anteckning">⚡</span>` : ''}
  ${n.description && detailMode === 'compact' ? `<span class="mm-mini" title="Har anteckning/beskrivning">📝</span>` : ''}
  ${n.hiddenNotes && detailMode === 'compact' ? `<span class="mm-mini" title="Har dold kommentar">🔒</span>` : ''}
  ${voteCount ? `<span class="mm-mini" title="${voteCount} röster">★${voteCount}</span>` : ''}
  ${
   this.canEdit
    ? `<span class="mm-node-actions">
        <button type="button" class="mm-mini" data-mm-inspect="${n.id}" title="Detaljer &amp; dolda kommentarer">📝</button>
        ${!isRoot ? `<button type="button" class="mm-mini" data-mm-del="${n.id}" title="Ta bort gren">×</button>` : ''}
       </span>`
    : ''
  }
  ${!isRoot && p.childCount ? `<button type="button" class="mm-mini" data-mm-collapse="${n.id}" title="${n.collapsed ? 'Fäll ut' : 'Fäll ihop'}">${n.collapsed ? `+${p.childCount}` : '−'}</button>` : ''}
 </div>
 ${showRich && n.description ? `<div class="mm-node-desc">${esc(n.description)}</div>` : ''}
 ${showRich && n.tags?.length ? `<div class="mm-node-tags">${n.tags.map(t => `<span class="mm-node-tag">#${esc(t)}</span>`).join('')}</div>` : ''}
 ${showSecret ? `<div class="mm-node-secret">🔒 ${esc(n.hiddenNotes)}</div>` : ''}
 ${dirButtons}
 ${this.canEdit ? `<div class="mm-node-resize" data-mm-resize="${n.id}" title="Dra för att ändra storlek (dubbelklick = återställ)"></div>` : ''}
</div>`;
   })
   .join('');

  this.canvasEl.innerHTML = `<div class="mm-stage" style="width:${width}px;height:${height}px">
 <svg class="mm-edges" width="${width}" height="${height}" aria-hidden="true">${paths}</svg>
 ${nodesHtml}
</div>`;

  if (!this.centeredOnce) {
   this.centeredOnce = true;
   requestAnimationFrame(() => this.fitStage(layout));
  } else {
   this.applyStageTransform();
  }

  this.zoomBarEl.innerHTML = `<button type="button" class="mm-btn sm" data-mm-z="-0.15" aria-label="Zooma ut">−</button>
<span class="mm-pill" data-mm-zoom-label>${Math.round(this.view.scale * 100)}%</span>
<button type="button" class="mm-btn sm" data-mm-z="0.15" aria-label="Zooma in">+</button>
<button type="button" class="mm-btn sm" data-mm-z="center">Visa alla</button>`;
  this.zoomBarEl.onclick = e => {
   const z = e.target.closest('[data-mm-z]')?.dataset.mmZ;
   if (!z) return;
   if (z === 'center') return this.fitStage(layout, true);
   this.view.scale = Math.max(0.25, Math.min(2.2, this.view.scale + Number(z)));
   this.applyStageTransform();
  };

  this.canvasEl.onclick = e => {
   const colId = e.target.closest('[data-mm-collapse]')?.dataset.mmCollapse;
   if (colId) return this.op({type: 'node.toggleCollapse', id: colId});
   const dirBtn = e.target.closest('[data-mm-add-dir]');
   if (dirBtn) {
    e.stopPropagation();
    return this.addNode(dirBtn.dataset.mmAnchor, {dir: dirBtn.dataset.mmAddDir});
   }
   const addId = e.target.closest('[data-mm-add]')?.dataset.mmAdd;
   if (addId) return this.addNode(addId, {dir: 'right'});
   const insId = e.target.closest('[data-mm-inspect]')?.dataset.mmInspect;
   if (insId) {
    this.inspectId = insId;
    this.modalKind = 'inspect';
    this.renderModal();
    return;
   }
   const editId = e.target.closest('[data-mm-edit]')?.dataset.mmEdit;
   if (editId) return this.startEdit(editId);
   const delId = e.target.closest('[data-mm-del]')?.dataset.mmDel;
   if (delId) {
    this.selected = this.doc.nodes[delId]?.parentId || this.doc.rootId;
    return this.op({type: 'node.delete', id: delId});
   }
  };

  this.canvasEl.ondblclick = e => {
   const resizeEl = e.target.closest('[data-mm-resize]');
   if (resizeEl && this.canEdit) {
    e.stopPropagation();
    const id = resizeEl.dataset.mmResize;
    if (id) this.op({type: 'node.update', id, w: null, h: null});
    return;
   }
   if (this._justDblClicked || e.target.closest('button, input, textarea, select, [contenteditable]')) return;
   const nodeEl = e.target.closest('[data-mm-id]');
   if (nodeEl) {
    clearTimeout(this._clickEditTimer);
    clearTimeout(this._dblResetTimer);
    this._justDblClicked = true;
    this._dblResetTimer = setTimeout(() => {
     this._justDblClicked = false;
    }, 380);
    this._dblResetTimer?.unref?.();
    this.centerOnNode(nodeEl.dataset.mmId);
    return;
   }
   if (this.canEdit && this.doc) {
    this.addNodeAtClientPoint(e.clientX, e.clientY);
   }
  };
  this.canvasEl.oncontextmenu = e => {
   if (e.target.closest('input, textarea, select')) return;
   e.preventDefault();
   e.stopPropagation();
   const nodeEl = e.target.closest('[data-mm-id]');
   this.openNodeContextMenu(e.clientX, e.clientY, nodeEl?.dataset?.mmId || null);
  };

  this.footEl.innerHTML = `<span>${count} grenar · Layout: ${esc(LAYOUT_LABELS[layoutMode])}</span><span>Pilar = navigera · Enter/klick = redigera · Tab = undergren · Dubbelklick = centrera</span>`;
  syncIdleFooter(this.footEl, this, 'mindmap', {inlineSlot: true});
  this.renderPalettePopover(themePalette, curNode, themeDef);
  this.updateSubtreeHoverHighlight();
  this.renderBulkBar();
  this.applySearchState();
  if (this._searchCtrl?.isOpen()) this._searchCtrl.refreshPeople();
  this.renderModal();
  if (this.root) {
   if (!this._liveTicker) {
    this._liveTicker = attachLiveTokenTicker(this.root, {
     getWidgetState: id => this.getWidgetStateValue(id),
     getRoomTimer: id => this.getRoomTimerValue(id)
    });
   } else {
    this._liveTicker.refresh();
   }
  }
 }

 renderPalettePopover(themePalette, curNode, themeDef) {
  const pop = this.palettePopEl;
  if (!pop) return;
  if (!this.palettePopOpen || !this.canEdit) {
   pop.hidden = true;
   pop.innerHTML = '';
   return;
  }
  pop.hidden = false;
  pop.innerHTML = `
   <div class="mm-palette-pop-head">Färg · ${esc(themeDef.shortLabel)}</div>
   <div class="mm-palette-pop-grid">
    ${themePalette
     .slice(0, 8)
     .map(
      c =>
       `<button type="button" class="mm-swatch ${curNode?.color === c ? 'on' : ''}" style="background:${c}" data-mm-color="${c}" aria-label="Färg ${c}"></button>`
     )
     .join('')}
   </div>
   <button type="button" class="mm-btn sm ${this.recolorBranch ? 'primary' : ''}" data-mm-branch-color title="Färga hela undergrenen">Färga hela grenen</button>
  `;
  const trigger = this.barEl?.querySelector('[data-mm-act="palette-pop"]');
  if (trigger) {
   const tr = trigger.getBoundingClientRect();
   const pr = pop.getBoundingClientRect();
   const vw = globalThis.innerWidth || 1024;
   const vh = globalThis.innerHeight || 768;
   const pw = pr.width || 168;
   const ph = pr.height || 120;
   const left = Math.round(Math.max(8, Math.min(vw - pw - 8, tr.left)));
   const top = tr.bottom + ph + 12 <= vh ? Math.round(tr.bottom + 6) : Math.round(Math.max(8, tr.top - ph - 6));
   pop.style.left = `${left}px`;
   pop.style.top = `${top}px`;
  }
  pop.onclick = e => {
   e.stopPropagation();
   const color = e.target.closest('[data-mm-color]')?.dataset.mmColor;
   if (color && curNode) {
    this.palettePopOpen = false;
    this.op({type: 'node.update', id: curNode.id, color, recolorSubtree: this.recolorBranch});
    return;
   }
   if (e.target.closest('[data-mm-branch-color]')) {
    this.recolorBranch = !this.recolorBranch;
    this.renderPalettePopover(themePalette, curNode, themeDef);
   }
  };
 }
}

if (!customElements.get('emergens-mindmap')) customElements.define('emergens-mindmap', EmergensMindmap);
