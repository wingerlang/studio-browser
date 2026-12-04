// Webbkomponent <emergens-deck>: Studio | Deck — instant inline-redigering, stegvis avslöjande, live-förflyttningar, effekter & granulär behörighetsstyrning.

import {escHtml} from '../../core/sanitize.mjs';
import {buildDeckOpsFromPptx} from '../pptxImport.mjs';
import {getHostAdapter, resolveToolApiBase} from '../../suite/hostAdapter.mjs';
import {connectRealtime} from '../../realtime/client.mjs';
import {createCrdtText} from '../../realtime/textCrdt.mjs';
import {qrSvg} from '../../qr/qr.mjs';
import {openContextMenu} from '../../suite/contextMenu.mjs';
import {isEventInsideSuiteModal} from '../../suite/commandPalette.mjs';
import {COMMAND_COLLECT_EVENT} from '../../suite/commands.mjs';
import {transferItemsToTargetOps} from '../../suite/convert.mjs';
import {createDocumentBarController} from '../../suite/docBar.mjs';
import {syncIdleFooter} from '../../suite/docStats.mjs';
import {attachUniversalTextFormatShortcuts, toggleMarkdownWholeText} from '../../suite/textFormat.mjs';
import {evalGraphExpression, fetchGraphCatalog, queryLiveSpaceDocs} from '../../suite/graphClient.mjs';
import {attachPointerMotionGuard} from '../../suite/hoverIntent.mjs';
import {attachLiveTokenTicker} from '../../suite/liveTokens.mjs';
import {buildWidgetUpdateOp, canVoteInLiveWidgets, extractSingleQrToken, parseTimerEditSpec, regenerateLiveWidgetIdsInText} from '../../suite/liveWidgets.mjs';
import {evaluateSyncMathOrBuiltin, getLiveClockCadence, resolveBuiltinConst} from '../../protocol/graph.mjs';
import {buildDeckSampleOps} from '../../suite/sampleGenerators.mjs';
import {
 bindConceptChipInteractions,
 convertTokenToPlainText,
 PERSON_CHIP_VIEWS,
 PERSON_CHIP_VIEW_LABELS,
 renderRichConceptHtml,
 rewritePersonViewsInText,
 serializeRichEditable,
 syncLiveWidgetChipsInPlace,
 textHasPersonChips
} from '../../suite/conceptChips.mjs';
import {
 clearActiveClipboardTool,
 flashCopiedElement,
 isToolElementActiveForClipboard,
 markActiveClipboardTool,
 normalizePasteGroup,
 openClipboardHistoryModal,
 pushCanvasSelection,
 pushClipboardEntry,
 resolveClipboardEntryForPaste,
 writeClipboardEntryToNative
} from '../../suite/clipboardHistory.mjs';
import {attachRefPicker} from '../../suite/refPicker.mjs';
import {attachSelectionReviewToolbar} from '../../suite/reviewToolbar.mjs';
import {openMediaViewer} from '../../suite/mediaViewer.mjs';
import {startCornerResize} from '../../suite/resize.mjs';
import {formatQrHostHint, openShareQrModal, renderUnifiedQrCardHtml, resolveShareInfo} from '../../suite/share.mjs';
import {openShortcutsModal} from '../../suite/shortcutsModal.mjs';
import {computeSmartGuides, createVelocityTracker, renderSmartGuidesSvg} from '../../suite/smartGuides.mjs';
import {
 computePackLayout,
 computeSpreadLayout,
 computeTidyLayout,
 deckStageBounds,
 nextTidyCycleMode,
 normalizeDeckPercentMoves,
 percentToPxItems
} from '../../suite/spatialLayout.mjs';
import {attachToolStyles} from '../../suite/styleLoader.mjs';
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
 getThemePalette,
 loadViewState,
 matchesSearchFilter,
 normalizeRect,
 normalizeStudioThemeId,
 openMagicFinder,
 renderBulkBarHtml,
 renderSurfaceBackdrop,
 renderThemeBackdrop,
 renderThemePickerOptions,
 renderWatermarkMarkup,
 saveViewState,
 SUITE_PALETTE,
 SUITE_SURFACES,
 SUITE_THEMES,
 suiteName,
 toggleSelection,
 toolFullName,
 toolShortName
} from '../../suite/tokens.mjs';
import {
 applyDeckOp,
 applyDeckPatch,
 canAddSlides,
 canEditSlides,
 computeAutoToc,
 createDeckState,
 DECK_FONTS,
 DECK_FREE_BLOCK_KINDS,
 DECK_LAYOUTS,
 DECK_REVEAL_MODES,
 DECK_SLIDE_NUMBER_MODES,
 DECK_SLIDE_NUMBER_POSITIONS,
 DECK_TRANSITIONS,
 DECK_ZONE_ALIGNS,
 getDeckContext,
 getDeckMaster,
 getDeckPermissions,
 getSlideAutoStatus,
 parseEmbedRoomInput,
 resolveDeckTokens,
 toIsoDateStockholm
} from '../model.mjs';
import {deckToHtml, deckToMarkdown} from '../report.mjs';
import {DECK_MANIFEST} from '../manifest.mjs';
import {DECK_CONNECT_TIMEOUT_MS, describeDeckPendingView, resolveInitialDeckPresenting} from './connectionState.mjs';

export const EDITABLE_CE_SEL = '[contenteditable="true"], [contenteditable="plaintext-only"]';

const FREE_BLOCK_KIND_LABELS = {
 heading: 'H1',
 subheading: 'H2',
 text: 'T',
 bullet: '•',
 quote: '”',
 badge: '◆'
};

const SMART_SLIDE_PRESETS = {
 upcoming: {
  layout: 'upcoming',
  title: 'Planerade aktiviteter',
  subtitle: 'Levande aggregat från C3 & Outlook'
 },
 toc: {
  layout: 'toc',
  title: 'Agenda',
  subtitle: 'Uppdateras automatiskt'
 },
 'kpi-digest': {
  layout: 'kpi-digest',
  title: 'Siffror och annat kul',
  kpis: [{value: '304 MSEK', label: 'Omsättning', delta: 'Rekord', source: 'Fredagsmejlet'}],
  body: '- Viktiga höjdpunkter'
 },
 spotlight: {
  layout: 'spotlight',
  title: 'Event-spotlight',
  spotlight: {
   dateBadge: '{{meeting.date}}',
   facts: [
    {label: 'När', value: 'Tid & datum'},
    {label: 'Var', value: '{{office.name}}'}
   ]
  }
 },
 'qa-live': {
  layout: 'qa-live',
  title: 'Frågor? Eller har jag missat något?',
  subtitle: 'Scanna QR-koden eller skicka i Q&A'
 },
 bullets: {
  layout: 'bullets',
  title: 'Ny slide',
  body: '- Punkt 1\n- Punkt 2'
 },
 split: {
  layout: 'split',
  title: 'Två kolumner',
  leftTitle: 'Spår A',
  leftBody: '…',
  rightTitle: 'Spår B',
  rightBody: '…'
 },
 quote: {
  layout: 'quote',
  title: 'Citat',
  body: 'Vad är viktigast härnäst?',
  quoteAuthor: 'Facilitator'
 },
 embed: {
  layout: 'embed',
  title: 'Live-verktyg',
  embedTool: 'pulse',
  embedRoomId: ''
 },
 'source-view': {
  layout: 'source-view',
  title: 'Live Source',
  subtitle: 'Kopplad vy från Concept | Source'
 },
 title: {
  layout: 'title',
  title: 'Ny rubrikslide',
  subtitle: 'Underrubrik'
 }
};

const esc = escHtml;
const LAYOUT_LABELS = {
 title: 'Titelsida',
 bullets: 'Punktlista / Text',
 split: 'Två kolumner',
 quote: 'Citat / Highlight',
 embed: 'Inbäddat Concept-rum',
 toc: 'Agenda (Auto-TOC)',
 upcoming: 'Kommande aktiviteter',
 spotlight: 'Event-spotlight',
 'qa-live': 'Frågor? (Live Q&A)',
 'kpi-digest': 'Siffror & KPI-kort',
 'source-view': 'Live Source (Galleri / Kort)'
};
const EVENT_SOURCE_LABELS = {
 c3_activity: 'C3',
 c3_food: 'Mat',
 c3_holiday: 'Helgdag',
 outlook: 'Outlook',
 routine: 'Rutin',
 manual: 'Egen'
};
const TRANSITION_LABELS = {
 slide: 'Glid',
 fade: 'Tona',
 zoom: 'Zoom',
 rotate: 'Rotera 3D',
 pixelate: 'Pixelera',
 flip: 'Vänd 3D',
 none: 'Ingen'
};
const REVEAL_LABELS = {
 all: 'Visa allt',
 'top-down': 'Uppifrån & ner',
 pop: 'Poppa fram',
 unblur: 'Skärpa (Unblur)',
 'slide-up': 'Glid upp',
 'zoom-in': 'Zooma in',
 typewriter: 'Skriv in'
};
const FONT_LABELS = {
 consid: 'Consid Sans',
 sans: 'Modern Sans',
 serif: 'Klassisk Serif',
 mono: 'Monospace'
};
const RX_EMOJIS = ['👏', '🔥', '💡', '❤️', '🚀'];
const EMBED_TOOL_META = [
 {id: 'pulse', label: 'Pulse', createLabel: '+ Ny Pulse', prefix: 'p', defaultTitle: 'Ny Pulse'},
 {id: 'whiteboard', label: 'Board', createLabel: '+ Ny Board', prefix: 'b', defaultTitle: 'Ny Board'},
 {id: 'mindmap', label: 'Mindmap', createLabel: '+ Ny Mindmap', prefix: 'm', defaultTitle: 'Ny Mindmap'},
 {id: 'ark', label: 'Ark', createLabel: '+ Nytt Ark', prefix: 'a', defaultTitle: 'Nytt Ark'}
];
const EMBED_TOOL_SET = new Set(EMBED_TOOL_META.map(t => t.id));
const normalizeEmbedToolId = raw => {
 const s = String(raw ?? '')
  .trim()
  .toLowerCase();
 if (s === 'board' || s === 'wb') return 'whiteboard';
 if (s === 'mm') return 'mindmap';
 return EMBED_TOOL_SET.has(s) ? s : '';
};

/**
 * Samlar och filtrerar inbäddningsbara rum från Graph-katalogen och öppna Space-flikar.
 */
export function collectEmbedRoomCandidates({catalogLinks = [], liveDocs = [], currentRoomId = '', query = '', toolFilter = 'all'} = {}) {
 const byId = new Map();
 const addEntry = (raw, isLiveTab) => {
  const id = String(raw?.roomId || raw?.uuid || raw?.id || '').trim();
  if (!id || id === currentRoomId) return;
  const tool = normalizeEmbedToolId(raw?.tool);
  if (!tool) return;
  const prev = byId.get(id);
  const toolLabel = toolShortName(tool) || tool;
  const title = String(raw?.title || prev?.title || toolLabel).trim() || toolLabel;
  const live = Boolean(isLiveTab || raw?.live || prev?.live);
  byId.set(id, {
   id,
   tool,
   toolLabel,
   title,
   url: String(raw?.url || prev?.url || '').trim(),
   live
  });
 };
 for (const r of Array.isArray(catalogLinks) ? catalogLinks : []) addEntry(r, false);
 for (const d of Array.isArray(liveDocs) ? liveDocs : []) addEntry(d, true);

 const normFilter = toolFilter && toolFilter !== 'all' ? normalizeEmbedToolId(toolFilter) : 'all';
 const q = String(query ?? '')
  .trim()
  .toLowerCase();
 return [...byId.values()]
  .filter(entry => normFilter === 'all' || entry.tool === normFilter)
  .filter(entry => {
   if (!q) return true;
   return entry.title.toLowerCase().includes(q) || entry.id.toLowerCase().includes(q) || entry.toolLabel.toLowerCase().includes(q);
  })
  .sort((a, b) => {
   if (a.live !== b.live) return a.live ? -1 : 1;
   return a.title.localeCompare(b.title, 'sv');
  });
}

const STRUCTURED_CLIP_KINDS = new Set([
 'canvas-group',
 'deck-block',
 'deck-slide',
 'board-item',
 'note-card',
 'note-cards',
 'note-block',
 'note-blocks',
 'mindmap-nodes',
 'image'
]);

function syncSmartGuidesOverlay(hostEl, guideResult, renderOpts = {}) {
 if (!hostEl) return;
 const existing = hostEl.querySelector?.('.suite-smart-guides-svg') || null;
 if (!guideResult) {
  existing?.remove?.();
  return;
 }
 const markup = renderSmartGuidesSvg(guideResult, renderOpts);
 if (!markup) {
  existing?.remove?.();
  return;
 }
 const patched = markup.replace('class="sg-overlay"', 'class="sg-overlay suite-smart-guides-svg"');
 const doc = hostEl.ownerDocument || globalThis.document;
 if (typeof doc?.createElement !== 'function') return;
 const tpl = doc.createElement('template');
 tpl.innerHTML = patched;
 const nextSvg = tpl.content?.firstElementChild || null;
 if (nextSvg) {
  if (existing?.replaceWith) existing.replaceWith(nextSvg);
  else {
   existing?.remove?.();
   hostEl.append?.(nextSvg);
  }
  return;
 }
 const wrap = doc.createElement('div');
 wrap.innerHTML = patched;
 const fallbackSvg = wrap.firstElementChild || null;
 if (fallbackSvg) {
  if (existing?.replaceWith) existing.replaceWith(fallbackSvg);
  else {
   existing?.remove?.();
   hostEl.append?.(fallbackSvg);
  }
 }
}

/**
 * Beräknar atomär `slide.moveBlocks`-operation vid piltangents-nudge av markerade block.
 */
export function computeNudgeMoveBlocksOp({slide, selectedBlockIds, key, stepPx = 1, slideRect = null} = {}) {
 if (!slide || !(selectedBlockIds instanceof Set) || selectedBlockIds.size === 0) return null;
 const dxPx = key === 'ArrowLeft' ? -stepPx : key === 'ArrowRight' ? stepPx : 0;
 const dyPx = key === 'ArrowUp' ? -stepPx : key === 'ArrowDown' ? stepPx : 0;
 if (dxPx === 0 && dyPx === 0) return null;

 const rectW = slideRect?.width > 0 ? slideRect.width : 960;
 const rectH = slideRect?.height > 0 ? slideRect.height : 540;
 const dxPct = (dxPx / rectW) * 100;
 const dyPct = (dyPx / rectH) * 100;

 const freeBlocks = Array.isArray(slide.freeBlocks) ? slide.freeBlocks : [];
 const freeBlockPatches = [];
 const offsetsPatch = {};

 for (const token of selectedBlockIds) {
  if (typeof token !== 'string') continue;
  if (token.startsWith('free:')) {
   const id = token.slice(5);
   const fb = freeBlocks.find(b => b.id === id);
   if (!fb) continue;
   let nx = Math.round((fb.x + dxPct) * 10) / 10;
   let ny = Math.round((fb.y + dyPct) * 10) / 10;
   if (dxPx !== 0 && nx === fb.x) nx = Math.round((fb.x + Math.sign(dxPx) * 0.1) * 10) / 10;
   if (dyPx !== 0 && ny === fb.y) ny = Math.round((fb.y + Math.sign(dyPx) * 0.1) * 10) / 10;
   nx = Math.max(0, Math.min(92, nx));
   ny = Math.max(0, Math.min(90, ny));
   if (nx !== fb.x || ny !== fb.y) freeBlockPatches.push({id, x: nx, y: ny});
  } else if (token.startsWith('block:')) {
   const blockKey = token.slice(6);
   if (!blockKey) continue;
   const cur = slide.offsets?.[blockKey] ?? {x: 0, y: 0};
   const nx = Math.max(-500, Math.min(500, Math.round(cur.x + dxPx)));
   const ny = Math.max(-350, Math.min(350, Math.round(cur.y + dyPx)));
   if (nx !== cur.x || ny !== cur.y) offsetsPatch[blockKey] = {x: nx, y: ny};
  }
 }

 if (freeBlockPatches.length === 0 && Object.keys(offsetsPatch).length === 0) return null;
 return {
  type: 'slide.moveBlocks',
  slideId: slide.id,
  freeBlockPatches,
  ...(Object.keys(offsetsPatch).length ? {offsetsPatch} : {})
 };
}

/**
 * Avgör vilket steg i Esc-hierarkin som ska köras.
 */
export function resolveDeckEscapeAction({
 hasSuiteModal = false,
 hasRefPopover = false,
 modalKind = null,
 themePopOpen = false,
 embedPickerOpen = false,
 activeEditable = false,
 selectedBlockCount = 0,
 hasActiveFreeBlock = false,
 selectedThumbCount = 0,
 hasInsertTool = false,
 presenting = false
} = {}) {
 if (hasSuiteModal) return 'ignore';
 if (hasRefPopover) return 'ref-popover';
 if (modalKind || themePopOpen || embedPickerOpen) return 'close-modal';
 if (activeEditable) return 'blur-editable';
 if (selectedBlockCount > 0 || hasActiveFreeBlock || selectedThumbCount > 0 || hasInsertTool) return 'clear-selection';
 if (presenting) return 'exit-present';
 return 'none';
}

const BaseHtmlElement = globalThis.HTMLElement || class {};

export class EmergensDeck extends BaseHtmlElement {
 constructor() {
  super();
  this.root = this.attachShadow({mode: 'open'});
  this.doc = null;
  this.me = null;
  this.rt = null;
  this.localSlideId = null;
  this.presenting = false;
  this.modalKind = null; // null | 'edit' | 'master' | 'context' | 'upcoming' | 'slash' | 'qa' | 'report' | 'facilitate'
  this.masterTab = 'slideNumber';
  this.insertTool = null; // null | 'text' | 'heading'
  this.pendingFocusFreeBlockId = null;
  this.pendingFocusSelector = null;
  this._pendingFocusStageMain = false;
  this.activeFreeBlockId = null;
  this.selectedBlockIds = new Set();
  this._lastRenderedSlideId = null;
  this._lastFocusedWasEditable = false;
  this._embedPickerSlideId = null;
  this.embedPickerQuery = '';
  this.embedPickerTool = 'all';
  this.embedPickerError = '';
  this.embedPickerInput = '';
  this.embedPickerCreating = false;
  this.reportTab = 'html';
  this.slashQuery = '';
  this.upcomingSyncing = false;
  this.upcomingStatus = null;
  this.lastRxIds = new Set();
  this.lastAnimatedSlideId = null;
  this._prevRevealSlideId = null;
  this._prevRevealStep = 0;
  this.dragBlock = null;
  this.dragThumbId = null;
  this.resizeMode = 'global'; // 'global' | 'slide'
  this.showEffectsBar = false;
  this.history = createHistoryStack(40);
  this._detachBatchUndo = null;
  this.saveState = 'saved';
  this.docAccess = null;
  this.docBar = null;
  this.docBarEl = null;
  this.timerInterval = null;
  this._clockInterval = null;
  this._clockStepMs = 0;
  this._liveTicker = null;
  this.localTheme = null;
  this.themePopOpen = false;
  this.connectTimedOut = false;
  this.connectError = '';
  this.rescueCreating = false;
  this._connectTimer = null;
  this.selectedIds = new Set();
  this._searchCtrl = null;
  this._searchCursor = 0;
  this.sourceViewCache = new Map();
  this.sourceViewFetching = new Set();
  this.availableSources = null;
  this.availableSourcesLoading = false;
  this.graphResolved = new Map();
  this._graphPending = new Set();
  this._graphCatalog = null;
  this._unbindChips = null;
  this._crdtMap = new Map();
  this._toastTimer = null;
  this._lastTidyMode = null;
  this._lastTidySelSig = '';
  this._layoutAnimTimer = null;
  this._lastPasteKey = '';
  this._pasteRepeatCount = 0;
  this._lastCopyRecord = null;
  this._onFocusIn = () => markActiveClipboardTool(this);
  this._onPointerDownMark = () => markActiveClipboardTool(this);
  this._isDraggingBlock = false;
  this._activeDragCleanup = null;
  this._deferredDocRender = false;
  this._onKeyDown = e => this.handleKeyDown(e);
  this._onPaste = e => this.handlePasteEvent(e);
 }

 graphHeaders() {
  const h = {'content-type': 'application/json'};
  const tkt = this.getAttribute('ticket') || '';
  const adm = this.getAttribute('admin-key') || localStorage.getItem(`emergens.board.admin.${this.roomId}`) || '';
  if (tkt) h.authorization = `Bearer ${tkt}`;
  if (adm) h['x-admin-key'] = adm;
  return h;
 }

 csrfHeaders() {
  const h = {};
  const meta = document?.querySelector?.('meta[name="csrf-token"]')?.getAttribute?.('content');
  if (meta) h['X-CSRF-TOKEN'] = meta;
  const m = String(document?.cookie || '').match(/(?:^|;\s*)XSRF-TOKEN=([^;]+)/);
  if (m?.[1]) {
   try {
    h['X-XSRF-TOKEN'] = decodeURIComponent(m[1]);
   } catch {
    h['X-XSRF-TOKEN'] = m[1];
   }
  }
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
    const active = this.root?.activeElement;
    if (active?.closest?.('.deck-embed-picker')) {
     this.refreshEmbedPickerList?.(this.currentSlide);
     return;
    }
    this.render();
   })
   .catch(() => {})
   .finally(() => {
    this._catalogLoading = false;
   });
  return this._graphCatalog;
 }

 async uploadWorkspaceImage(file) {
  if (!file) return null;
  try {
   const fd = new FormData();
   fd.append('file', file);
   fd.append('title', String(file.name || 'Bild').replace(/\.[^.]+$/, ''));
   const hdrs = {...this.graphHeaders(), ...this.csrfHeaders()};
   delete hdrs['content-type'];
   const res = await fetch(`${this.apiBase}/api/workspace/media`, {
    method: 'POST',
    credentials: 'same-origin',
    headers: hdrs,
    body: fd
   });
   if (!res.ok) return null;
   const data = await res.json().catch(() => null);
   const asset = data?.asset || data;
   if (!asset?.url) return null;
   globalThis.dispatchEvent?.(new CustomEvent('concept-catalog-dirty'));
   void this.ensureGraphCatalog(true);
   return {url: asset.url, title: asset.title || file.name || 'Bild'};
  } catch {
   return null;
  }
 }

 async insertImageFreeBlock(slide, item) {
  if (!slide || !item?.url || !this.canInteractiveEdit) return;
  const id = `fb_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
  this.activeFreeBlockId = id;
  await this.op({
   type: 'slide.addFreeBlock',
   slideId: slide.id,
   block: {id, kind: 'image', imageUrl: item.url, text: item.title || '', x: 18, y: 20, w: 360}
  });
 }

 async resolveGraphTokensAsync(tokens = []) {
  const missing = tokens.filter(t => !this.graphResolved.has(t) && !this._graphPending.has(t));
  if (!missing.length) return;
  for (const t of missing) this._graphPending.add(t);
  try {
   let changed = false;
   const queryDocs = queryLiveSpaceDocs(this);
   for (const raw of missing) {
    const isMustache = raw.startsWith('{{') && raw.endsWith('}}');
    const expr = isMustache ? raw.slice(2, -2) : raw;
    const data = await evalGraphExpression(expr, {
     server: this.server,
     getHeaders: () => this.graphHeaders(),
     queryDocs
    }).catch(() => null);
    if (data?.matched) {
     this.graphResolved.set(raw, data.display ?? '');
     changed = true;
    } else {
     this.graphResolved.set(raw, raw);
    }
   }
   if (changed) this.render();
  } catch {
   // Ignorera offline-fel tills nästa push/render
  } finally {
   for (const t of missing) this._graphPending.delete(t);
  }
 }

 async fetchLiveSourceView(binding, {force = false} = {}) {
  if (!binding?.sourceId || binding.mode === 'snapshot') return;
  const viewId = binding.viewId || 'v_approved';
  const cacheKey = `${binding.sourceId}:${viewId}:${binding.limit || 12}`;
  if (!force && (this.sourceViewFetching.has(cacheKey) || this.sourceViewCache.has(cacheKey))) return;
  this.sourceViewFetching.add(cacheKey);
  try {
   const headers = {};
   const tkt = this.getAttribute('ticket') || '';
   const adm = localStorage.getItem(`emergens.board.admin.${binding.sourceId}`) || '';
   if (tkt) headers.authorization = `Bearer ${tkt}`;
   if (adm) headers['x-admin-key'] = adm;
   const limitParam = binding.limit ? `?limit=${encodeURIComponent(binding.limit)}` : '';
   const res = await fetch(`${this.server}/api/sources/${encodeURIComponent(binding.sourceId)}/views/${encodeURIComponent(viewId)}${limitParam}`, {
    headers
   });
   const data = await res.json().catch(() => ({}));
   this.sourceViewCache.set(cacheKey, {
    ok: res.ok,
    items: Array.isArray(data.items) ? data.items : [],
    title: data.title || '',
    error: res.ok ? '' : data.error || 'Kunde inte hämta Source-vy.',
    fetchedAt: Date.now()
   });
  } catch (err) {
   this.sourceViewCache.set(cacheKey, {
    ok: false,
    items: [],
    error: err?.message || 'Nätverksfel.',
    fetchedAt: Date.now()
   });
  } finally {
   this.sourceViewFetching.delete(cacheKey);
   this.render();
  }
 }

 async loadAvailableSources({force = false} = {}) {
  if (!force && (this.availableSourcesLoading || Array.isArray(this.availableSources))) return;
  this.availableSourcesLoading = true;
  try {
   const headers = {};
   const tkt = this.getAttribute('ticket') || '';
   if (tkt) headers.authorization = `Bearer ${tkt}`;
   const res = await fetch(`${this.server}/api/sources`, {
    headers,
    credentials: 'same-origin'
   });
   const list = res.ok ? await res.json().catch(() => []) : [];
   this.availableSources = Array.isArray(list) ? list : [];
  } catch {
   this.availableSources = [];
  } finally {
   this.availableSourcesLoading = false;
   if (this.modalKind === 'edit') this.render();
  }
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
  if (this.shell) applyStudioTheme(this.shell, normalized);
  this.dispatchEvent(
   new CustomEvent('studio-theme-change', {
    bubbles: true,
    composed: true,
    detail: {theme: normalized}
   })
  );
  if (this.isAdmin && this.doc) void this.op({type: 'deck.theme', theme: normalized});
  this.render();
 }

 static get observedAttributes() {
  return ['room', 'theme', 'mode', 'surface', 'office-name'];
 }

 get server() {
  return (this.getAttribute('server') || location.origin).replace(/\/$/, '');
 }

 get apiBase() {
  return resolveToolApiBase(this.server, this.getAttribute('api-base'));
 }

 get roomId() {
  return this.getAttribute('room') || '';
 }

 get isAdmin() {
  return this.me?.role === 'admin';
 }

 get canEdit() {
  return canEditSlides(this.doc, this.me);
 }

 get canInteractiveEdit() {
  return this.canEdit && !this.presenting;
 }

 get master() {
  return getDeckMaster(this.doc);
 }

 get canAdd() {
  return canAddSlides(this.doc, this.me);
 }

 get perms() {
  return getDeckPermissions(this.doc);
 }

 connectedCallback() {
  if (!this._initialized) {
   this._initialized = true;
   attachToolStyles(this.root, {
    hrefs: [new URL('../../suite/suite.css', import.meta.url).href, new URL('./deck.css', import.meta.url).href],
    hostCss: ':host{min-height:460px}'
   });
   this.docBarEl = document.createElement('div');
   this.docBarEl.className = 'suite-docbar';
   this.shell = document.createElement('div');
   this.shell.className = 'deck has-docbar';
   this.root.append(this.docBarEl, this.shell);
   this.docBar = createDocumentBarController({
    mountEl: this.docBarEl,
    popoverHostEl: this.root,
    tool: 'deck',
    getRoomId: () => this.roomId,
    getServer: () => this.server,
    getAdminKey: () => this.getAttribute('admin-key') || localStorage.getItem(`emergens.board.admin.${this.roomId}`) || '',
    getTicket: () => this.getAttribute('ticket') || '',
    getTitle: () => this.doc?.title || 'Concept | Deck',
    getAccess: () => this.docAccess,
    getSaveState: () => this.saveState || 'saved',
    getShareUrl: () => this.getAttribute('share-url') || '',
    isAdmin: () => Boolean(this.isAdmin),
    canShowInbox: () => !this.hasAttribute('in-studio') && Boolean(this.isAdmin || this.getAttribute('ticket') || this.getAttribute('admin-key')),
    onRename: title => {
     if (title && title !== this.doc?.title) void this.op({type: 'deck.title', title});
    },
    onExport: () => {
     this.modalKind = 'report';
     this.render();
    },
    onAccessChanged: access => {
     this.docAccess = access;
     this.docBar?.sync();
    }
   });
   this._searchCtrl = createSuiteSearchController({
    mountEl: this.root,
    placeholder: 'Sök slides, rubriker, punkter, talaranteckningar…',
    types: [
     {id: 'all', label: 'Alla'},
     {id: 'title', label: 'Titel'},
     {id: 'bullets', label: 'Punktlista'},
     {id: 'split', label: 'Kolumner'},
     {id: 'quote', label: 'Citat'},
     {id: 'embed', label: 'Inbäddat'}
    ],
    getPeople: () => this.getSearchPeople(),
    onChange: () => {
     this._searchCursor = 0;
     this.applySearchState();
    },
    onStepMatch: idx => this.focusSearchMatch(idx),
    onClose: () => this.applySearchState()
   });
   this._unbindChips = bindConceptChipInteractions(this.root, {
    getCatalog: () => this._graphCatalog,
    canEdit: () => this.canInteractiveEdit,
    allowPollVote: () => canVoteInLiveWidgets(this.doc, this.me),
    getWidgetState: id => this.getWidgetStateValue(id),
    getRoomTimer: id => this.getRoomTimerValue(id),
    getRoomContext: () => this.getRoomContextValue(),
    onWidgetAction: act => this.handleWidgetAction(act),
    onNavigateRoom: roomUuid => this.openConceptRoom(roomUuid),
    onOpenView: view => {
     this.dispatchEvent(new CustomEvent('concept-open-view', {bubbles: true, composed: true, detail: {view}}));
    },
    onPingPerson: payload => {
     const idx = Math.max(
      0,
      this.slides.findIndex(s => s.id === this.currentSlideId)
     );
     this.dispatchEvent(
      new CustomEvent('concept-chat-ping', {
       bubbles: true,
       composed: true,
       detail: {
        ...payload,
        sourceLabel: `Deck · Slide ${idx + 1}`,
        quote: ''
       }
      })
     );
    },
    onConvertToText: ({parentEditable, chipEl, raw, plain, occurrence}) => {
     if (this.rt?.crdt && parentEditable?.dataset?.inlineField && this.root?.activeElement === parentEditable) return;
     this.applyChipTokenEdit({parentEditable, chipEl, oldRaw: raw, nextValue: plain, occurrence});
    },
    onUpdateToken: ({parentEditable, chipEl, oldRaw, newRaw, occurrence}) => {
     if (!oldRaw || oldRaw === newRaw) return;
     if (this.rt?.crdt && parentEditable?.dataset?.inlineField && this.root?.activeElement === parentEditable) return;
     this.applyChipTokenEdit({parentEditable, chipEl, oldRaw, nextValue: newRaw, occurrence});
    }
   });
   this._detachReviewToolbar = attachSelectionReviewToolbar(this.root, {
    tool: 'deck',
    hostEl: this,
    getRoomId: () => this.roomId,
    getTargetForSelection: sel => {
     const slide = this.doc?.slides?.find(s => s.id === this.currentSlideId);
     if (!slide) return null;
     const slideIdx = Math.max(
      0,
      (this.doc?.slides || []).findIndex(s => s.id === slide.id)
     );
     const fbHost = sel.anchorEl?.closest?.('[data-free-block-text]');
     if (fbHost) {
      const fbId = fbHost.dataset.freeBlockText;
      const fb = (slide.freeBlocks || []).find(b => b.id === fbId);
      return {
       targetType: 'deck_freeblock',
       targetId: `${slide.id}:${fbId}`,
       anchorLabel: `Deck · Slide ${slideIdx + 1} · Block`,
       authorName: fb?.updatedByName || slide.updatedByName || slide.ownerName || null,
       authorId: fb?.updatedById || slide.updatedById || null,
       currentUserName: this.me?.name || null,
       currentUserId: this.me?.id || null
      };
     }
     const fieldHost = sel.anchorEl?.closest?.('[data-inline-field]');
     const bulletHost = sel.anchorEl?.closest?.('[data-inline-bullet]');
     const fieldKey = fieldHost?.dataset?.inlineField || (bulletHost ? 'body' : 'body');
     return {
      targetType: 'deck_field',
      targetId: `${slide.id}:${fieldKey}`,
      anchorLabel: `Deck · Slide ${slideIdx + 1}`,
      authorName: slide.updatedByName || slide.ownerName || null,
      authorId: slide.updatedById || null,
      currentUserName: this.me?.name || null,
      currentUserId: this.me?.id || null
     };
    }
   });
  }
  this._onCommandCollect = e => this.handleCommandCollect(e);
  this.addEventListener(COMMAND_COLLECT_EVENT, this._onCommandCollect);
  this.addEventListener('focusin', this._onFocusIn);
  this.root.addEventListener('focusin', this._onFocusIn);
  this.shell.addEventListener('pointerdown', this._onPointerDownMark);
  this._onCopy = e => this.handleCopyEvent(e);
  globalThis.addEventListener('copy', this._onCopy, true);
  this._detachTextFormat = attachUniversalTextFormatShortcuts(this.root, {
   shouldIgnore: isEventInsideSuiteModal,
   onObjectFormat: kind => {
    if (!this.canInteractiveEdit || !this.selectedFreeBlockId) return false;
    const sl = this.currentSlide;
    const fb = (sl?.freeBlocks || []).find(b => b.id === this.selectedFreeBlockId);
    if (!fb || typeof fb.text !== 'string') return false;
    const nextText = toggleMarkdownWholeText(fb.text, kind);
    if (nextText === fb.text) return false;
    void this.op({type: 'slide.updateFreeBlock', slideId: sl.id, blockId: fb.id, patch: {text: nextText}});
    return true;
   }
  });
  globalThis.addEventListener('keydown', this._onKeyDown, true);
  globalThis.addEventListener('paste', this._onPaste, true);
  this._detachMotionGuard?.();
  this._detachMotionGuard = attachPointerMotionGuard(this.shell);
  this.timerInterval = setInterval(() => this.updateTimerChip(), 1000);
  if (this.roomId && !this.rt) this.connect();
  else if (!this.doc) this.initLocalDoc();
  else this.render();
 }

 openSearch() {
  this._searchCtrl?.open();
 }

 openFinder() {
  if (!this.shell || !this.doc) return;
  openMagicFinder({
   mountEl: this.root,
   targetTool: 'deck',
   apiBase: this.apiBase,
   getSourceDocs: () => {
    const docs = [
     {
      tool: 'deck',
      roomId: this.roomId,
      title: this.doc.title,
      doc: this.doc
     }
    ];
    this.dispatchEvent(
     new CustomEvent('studio-query-sources', {
      bubbles: true,
      composed: true,
      detail: {docs}
     })
    );
    return docs;
   },
   onInsert: async (prepared, mode) => {
    const ops = transferItemsToTargetOps('deck', prepared, {
     targetDoc: this.doc,
     liveLink: mode === 'live'
    });
    for (const op of ops) await this.op(op);
   }
  });
 }

 getDeckStageRect() {
  const article = this.shell?.querySelector?.('.deck-slide');
  const slideRect = article?.getBoundingClientRect?.();
  return {
   width: slideRect?.width > 0 ? slideRect.width : 960,
   height: slideRect?.height > 0 ? slideRect.height : 540
  };
 }

 copySelectedFreeBlocks(e = null, {overrideBlockIds = null, silentToast = false} = {}) {
  const slide = this.currentSlide;
  if (!slide) return false;
  const freeBlocks = Array.isArray(slide.freeBlocks) ? slide.freeBlocks : [];
  const wantedIds = Array.isArray(overrideBlockIds) ? overrideBlockIds : this.getSelectedFreeBlockIds(slide);
  let selectedFree = wantedIds.map(id => freeBlocks.find(b => b.id === id)).filter(Boolean);
  if (!selectedFree.length && !overrideBlockIds) {
   const fbId = this.selectedFreeBlockId || this.activeFreeBlockId;
   const fb = freeBlocks.find(b => b.id === fbId);
   if (fb) selectedFree = [fb];
  }
  if (!selectedFree.length) return false;

  const stageRect = this.getDeckStageRect();
  const stageSize = {w: Math.round(stageRect.width), h: Math.round(stageRect.height)};
  const items = selectedFree.map(fb => {
   const el = this.shell?.querySelector?.(`[data-free-block="${fb.id}"]`);
   const r = el?.getBoundingClientRect?.();
   return {
    kind: fb.kind || 'text',
    text: fb.text || '',
    imageUrl: fb.imageUrl || '',
    color: fb.color || '',
    align: fb.align || 'left',
    rotation: fb.rotation || 0,
    x: Math.round(((Number(fb.x) || 0) / 100) * stageSize.w),
    y: Math.round(((Number(fb.y) || 0) / 100) * stageSize.h),
    w: Math.round(r?.width > 0 ? r.width : fb.w || (fb.kind === 'image' ? 280 : 240)),
    h: Math.round(r?.height > 0 ? r.height : fb.h || (fb.kind === 'image' ? 180 : 120))
   };
  });
  const entry = pushCanvasSelection(items, {
   sourceTool: 'deck',
   sourceTitle: slide.title || 'Slide',
   coordUnit: 'px',
   stageSize
  });
  if (!entry) return false;
  this._lastCopyRecord = {entry, at: Date.now()};
  writeClipboardEntryToNative(entry, e?.clipboardData ? e : null);
  if (!silentToast) {
   this.showToast(selectedFree.length > 1 ? `Kopierade ${selectedFree.length} block ✓ (Ctrl+V klistrar in)` : 'Kopierade block ✓ (Ctrl+V klistrar in)');
  }
  return true;
 }

 copyLayoutBlock(key, blockEl = null, e = null, {silentToast = false} = {}) {
  const slide = this.currentSlide;
  if (!slide || !key) return false;
  let text = '';
  let kind = 'text';
  if (key === 'title') {
   text = slide.title || '';
   kind = 'heading';
  } else if (key === 'subtitle') {
   text = slide.subtitle || '';
  } else if (key === 'body') {
   text = slide.body || '';
  } else if (key === 'leftBody') {
   text = slide.leftBody || '';
  } else if (key === 'rightBody') {
   text = slide.rightBody || '';
  } else if (key === 'bullets') {
   text = Array.isArray(slide.bullets) ? slide.bullets.map(b => `- ${b}`).join('\n') : slide.body || '';
  } else if (blockEl) {
   text = String(blockEl.innerText || blockEl.textContent || '').trim();
  }
  if (!text) return false;
  const r = blockEl?.getBoundingClientRect?.();
  const stageRect = this.getDeckStageRect();
  const stageSize = {w: Math.round(stageRect.width), h: Math.round(stageRect.height)};
  const entry = pushCanvasSelection(
   [
    {
     kind,
     text,
     color: slide.accent || '',
     x: 120,
     y: 120,
     w: Math.round(r?.width > 0 ? Math.min(r.width, 640) : 340),
     h: Math.round(r?.height > 0 ? Math.min(r.height, 420) : 140)
    }
   ],
   {
    sourceTool: 'deck',
    sourceTitle: slide.title || 'Slide',
    coordUnit: 'px',
    stageSize
   }
  );
  if (!entry) return false;
  this._lastCopyRecord = {entry, at: Date.now()};
  writeClipboardEntryToNative(entry, e?.clipboardData ? e : null);
  if (!silentToast) this.showToast('Kopierade block ✓ (Ctrl+V klistrar in)');
  return true;
 }

 copyDeckSlides(slides, e = null, {silentToast = false} = {}) {
  const list = (Array.isArray(slides) ? slides : [slides]).filter(s => s && typeof s === 'object');
  if (!list.length) return false;
  const plainParts = list.map(s => [s.title, s.subtitle, s.body, ...(s.freeBlocks || []).map(fb => fb.text)].filter(Boolean).join('\n'));
  const plain = plainParts.filter(Boolean).join('\n\n---\n\n');
  const firstImg = list.flatMap(s => s.freeBlocks || []).find(fb => fb.imageUrl)?.imageUrl || '';
  const entry = pushClipboardEntry({
   kind: 'deck-slide',
   sourceTool: 'deck',
   sourceTitle: list.length === 1 ? list[0].title || 'Slide' : `${list.length} slides`,
   preview: (list.length === 1 ? list[0].title || plain || 'Slide' : `${list.length} slides · ${list[0].title || ''}`).slice(0, 140),
   plainText: plain || list[0].title || 'Slide',
   imageUrl: firstImg,
   payload: {slides: structuredClone(list)}
  });
  if (!entry) return false;
  this._lastCopyRecord = {entry, at: Date.now()};
  writeClipboardEntryToNative(entry, e?.clipboardData ? e : null);
  if (!silentToast) {
   this.showToast(list.length > 1 ? `Kopierade ${list.length} slides ✓ (Ctrl+V klistrar in)` : 'Kopierade slide ✓ (Ctrl+V klistrar in)');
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
    sourceTool: 'deck',
    sourceTitle: this.currentSlide?.title || this.doc?.title || 'Deck',
    preview: selText.trim().slice(0, 140),
    plainText: selText
   });
   if (entry) this._lastCopyRecord = {entry, at: now};
   return;
  }
  if (this.copySelectedFreeBlocks(e)) return;
  const firstLayout = [...(this.selectedBlockIds || [])].find(t => t.startsWith('block:'));
  if (firstLayout) {
   const key = firstLayout.slice(6);
   const el = this.shell?.querySelector?.(`[data-drag-block="${key}"]`);
   if (this.copyLayoutBlock(key, el, e)) return;
  }
  if (this.selectedIds?.size) {
   const slides = (this.doc?.slides || []).filter(s => this.selectedIds.has(s.id));
   if (slides.length) {
    this.copyDeckSlides(slides, e);
    return;
   }
  }
  if (this.currentSlide) {
   this.copyDeckSlides([this.currentSlide], e);
  }
 }

 pushDeckSnapshotUndo(label, beforeSnap) {
  if (!beforeSnap || !this.history?.push) return;
  const self = this;
  let afterSnap = null;
  this.history.push({
   label: label || 'Ändring',
   undo: async () => {
    if (!afterSnap) afterSnap = self.makeSnapshot();
    const res = await self.op({type: 'deck.restore', snapshot: beforeSnap}, {skipHistory: true});
    return res?.ok !== false;
   },
   redo: async () => {
    if (!afterSnap) return false;
    const res = await self.op({type: 'deck.restore', snapshot: afterSnap}, {skipHistory: true});
    return res?.ok !== false;
   }
  });
 }

 async commitDeckBatchOps(ops, label = 'Ändring') {
  if (!Array.isArray(ops) || !ops.length) return false;
  if (typeof this.rt?.batch === 'function') {
   const res = await this.rt.batch(ops, {label});
   return res?.ok !== false;
  }
  if (this.doc) {
   this.pushDeckSnapshotUndo(label, this.makeSnapshot());
  }
  let ok = true;
  for (const op of ops) {
   const res = await this.op(op, {skipHistory: true});
   if (res?.ok === false) ok = false;
  }
  return ok;
 }

 async pasteClipboardEntryAsFreeBlocks(entry) {
  const slide = this.currentSlide;
  if (!slide || !this.canInteractiveEdit || !entry) return false;
  const stageRect = this.getDeckStageRect();
  const stageSize = {w: Math.round(stageRect.width), h: Math.round(stageRect.height)};
  const pasteKey = `${slide.id}:${entry.id || entry.copiedAt || entry.plainText || entry.imageUrl || ''}`;
  if (this._lastPasteKey === pasteKey) this._pasteRepeatCount += 1;
  else {
   this._lastPasteKey = pasteKey;
   this._pasteRepeatCount = 1;
  }
  const normalized = normalizePasteGroup(entry, {
   targetTool: 'deck',
   stageSize,
   pasteCount: this._pasteRepeatCount
  });
  if (!normalized.length) return false;
  const curBlocks = Array.isArray(slide.freeBlocks) ? slide.freeBlocks : [];
  const remaining = Math.max(0, 24 - curBlocks.length);
  const toInsert = normalized.slice(0, remaining);
  if (!toInsert.length) {
   this.showToast?.('Max 24 fria textblock per slide.');
   return false;
  }
  const newIds = [];
  const ops = toInsert.map((it, idx) => {
   const id = `fb_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}_${idx}`;
   newIds.push(id);
   return {
    type: 'slide.addFreeBlock',
    slideId: slide.id,
    block: {
     id,
     kind: it.kind || 'text',
     text: regenerateLiveWidgetIdsInText(it.text || ''),
     imageUrl: it.imageUrl || '',
     x: it.xPct,
     y: it.yPct,
     w: it.w,
     h: it.h,
     color: it.color || '',
     align: it.align || 'left',
     rotation: it.rotation || 0
    }
   };
  });
  const ok = await this.commitDeckBatchOps(ops, 'Klistra in block');
  const updatedSlide = this.doc?.slides?.find(s => s.id === slide.id);
  const created = newIds.filter(id => (updatedSlide?.freeBlocks || []).some(b => b.id === id));
  if (ok && created.length) {
   this.selectedBlockIds = new Set(created.map(id => `free:${id}`));
   this.activeFreeBlockId = created[created.length - 1];
   this.syncBlockSelectionClasses();
   this.renderBulkBar();
   this.focusStageMain();
   this.showToast(created.length > 1 ? `Klistrade in ${created.length} block ✓` : 'Klistrade in block ✓');
   return true;
  }
  return false;
 }

 async pasteDeckSlideEntry(entry) {
  const slides = Array.isArray(entry?.payload?.slides) ? entry.payload.slides : [];
  if (!slides.length || !this.canInteractiveEdit || !this.doc) return false;
  const curIdx = Math.max(
   0,
   (this.doc.slides || []).findIndex(s => s.id === this.currentSlideId)
  );
  let insertAfterId = this.currentSlide?.id || null;
  let count = 0;
  for (const sl of slides) {
   const newId = `sl_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
   const freeBlocks = Array.isArray(sl.freeBlocks)
    ? sl.freeBlocks.map((fb, idx) => ({
       ...fb,
       id: `fb_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}_${idx}`,
       text: regenerateLiveWidgetIdsInText(fb.text || '')
      }))
    : undefined;
   await this.op({
    type: 'slide.add',
    id: newId,
    layout: sl.layout || 'bullets',
    title: regenerateLiveWidgetIdsInText(sl.title || ''),
    subtitle: regenerateLiveWidgetIdsInText(sl.subtitle || ''),
    body: regenerateLiveWidgetIdsInText(sl.body || ''),
    accent: sl.accent || undefined,
    notes: sl.notes || '',
    ...(freeBlocks ? {freeBlocks} : {}),
    ...(insertAfterId ? {afterId: insertAfterId} : {index: curIdx + 1 + count})
   });
   insertAfterId = newId;
   count++;
  }
  if (count > 0) {
   this.showToast(count > 1 ? `Klistrade in ${count} slides ✓` : 'Klistrade in slide ✓');
   return true;
  }
  return false;
 }

 handlePasteEvent(e) {
  if (!this.canInteractiveEdit || !this.currentSlide || this.presenting || this.modalKind) return;
  if (!isToolElementActiveForClipboard(this, e)) return;
  if (this.root?.querySelector?.('.suite-ref-popover')) return;

  const resolved = resolveClipboardEntryForPaste(e.clipboardData, {structuredKinds: STRUCTURED_CLIP_KINDS});
  if (resolved.entry) {
   e.preventDefault();
   e.stopPropagation();
   if (resolved.entry.kind === 'deck-slide') {
    void this.pasteDeckSlideEntry(resolved.entry);
   } else {
    void this.pasteClipboardEntryAsFreeBlocks(resolved.entry);
   }
   return;
  }
  const trimmedNative = String(resolved.nativeText || '').trim();
  if (trimmedNative) {
   e.preventDefault();
   e.stopPropagation();
   void this.pasteClipboardEntryAsFreeBlocks({
    kind: 'text',
    sourceTool: 'external',
    plainText: resolved.nativeText
   });
  }
 }

 openClipboardHistory() {
  if (!this.root || !this.doc) return;
  openClipboardHistoryModal(this.root, {
   targetTool: 'deck',
   onPaste: async entry => {
    if (!this.currentSlide || !this.canInteractiveEdit) return;
    await this.pasteClipboardEntryAsFreeBlocks(entry);
   }
  });
 }

 handleCommandCollect(e) {
  const collector = e.detail;
  if (!collector || !this.doc) return;
  collector.setCapability('openClipboard', () => this.openClipboardHistory());
  collector.addLiveAction({
   id: 'open-shortcuts',
   title: 'Tangentbordsgenvägar (?)',
   subtitle: 'Visa översikt över kortkommandon och musgester',
   icon: '⌨️',
   aliases: ['shortcuts', 'genvägar', 'kortkommandon', 'help', 'hjälp', '?'],
   run: () => openShortcutsModal(this.root, {tool: 'deck'})
  });
  collector.setCapability('openQr', () => {
   const info = resolveShareInfo({
    roomId: this.roomId,
    tool: 'deck',
    server: this.server,
    shareUrl: this.getAttribute('share-url') || '',
    code: this.getAttribute('room-code') || ''
   });
   openShareQrModal(this.root, {
    title: `Dela: ${this.doc?.title || toolFullName('deck')}`,
    ...info
   });
  });
  collector.addLiveAction({
   id: 'present',
   title: this.presenting ? 'Avsluta presentation' : 'Starta presentation',
   subtitle: 'Helskärmsläge med talarstöd och publikreaktioner',
   icon: '🎬',
   badge: this.presenting ? 'PÅ' : '',
   active: Boolean(this.presenting),
   aliases: ['present', 'presentera', 'helskarm'],
   run: () => {
    this.presenting = !this.presenting;
    this.render();
   }
  });
  if (this.canAdd) {
   collector.addLiveAction({
    id: 'import-pptx',
    title: 'Importera PowerPoint (.pptx)',
    subtitle: 'Lägg till slides, text och bilder från en lokal .pptx-fil',
    icon: '📥',
    aliases: ['pptx', 'powerpoint', 'import', 'importera'],
    run: () => this.promptImportPptx()
   });
  }
  const activeSlide = (this.doc.slides || []).find(s => s.id === this.currentSlideId) || this.doc.slides?.[0] || null;
  if (activeSlide) {
   for (const t of [
    {tool: 'whiteboard', label: 'Skicka slide till Board', aliases: ['board', 'whiteboard']},
    {tool: 'notes', label: 'Skicka slide till Notes', aliases: ['notes']},
    {tool: 'mindmap', label: 'Skicka slide till Mind', aliases: ['mind', 'mindmap']},
    {tool: 'pulse', label: 'Skicka slide till Pulse', aliases: ['pulse']}
   ]) {
    collector.addMoveAction({
     id: `deck-send:${t.tool}`,
     title: t.label,
     subtitle: `Aktiv slide: ${activeSlide.title || 'Slide'}`,
     icon: '↗',
     aliases: t.aliases,
     run: () => this.sendSlidesTo(t.tool, [activeSlide])
    });
   }
  }
 }

 getSearchPeople() {
  const map = new Map();
  for (const s of this.doc?.slides || []) {
   if (s.authorName) map.set(s.authorId || s.authorName, s.authorName);
  }
  return [...map.entries()].map(([id, name]) => ({id, name}));
 }

 applySearchState() {
  if (!this.shell || !this._searchCtrl || !this.doc) return;
  const active = this._searchCtrl.isActive();
  const f = this._searchCtrl.getState();
  this.shell.dataset.searchActive = active ? 'on' : 'off';
  this.shell.dataset.searchMode = f.mode || 'dim';
  const slides = this.doc.slides || [];
  const thumbs = [...this.shell.querySelectorAll('.deck-thumb[data-goto]')];
  const matched = [];
  for (const el of thumbs) {
   const s = slides.find(x => x.id === el.dataset.goto);
   if (!s) continue;
   const searchText = [s.title, s.subtitle, s.body, ...(s.bullets || []), ...(s.freeBlocks || []).map(fb => fb.text), s.notes].filter(Boolean).join(' ');
   const ok =
    !active ||
    matchesSearchFilter(
     {
      searchText,
      type: s.layout || 'bullets',
      authorId: s.authorId || s.authorName,
      authorName: s.authorName
     },
     f
    );
   el.dataset.searchMatch = ok ? 'true' : 'false';
   delete el.dataset.searchCurrent;
   if (ok) matched.push({id: s.id, el});
  }
  this._searchCtrl.setStats(active ? matched.length : 0, slides.length, this._searchCursor);
  if (active && matched.length) {
   const cur = matched[Math.min(this._searchCursor, matched.length - 1)];
   cur.el.dataset.searchCurrent = 'true';
  }
 }

 focusSearchMatch(idx) {
  this._searchCursor = idx;
  this.applySearchState();
  const cur = this.shell?.querySelector('[data-search-current="true"]');
  const id = cur?.dataset?.goto;
  if (id) {
   if (this.isAdmin) void this.op({type: 'slide.goto', slideId: id});
   else {
    this.localSlideId = id;
    this.render();
   }
  }
 }

 applyChipTokenEdit({parentEditable, chipEl, oldRaw, nextValue, occurrence = 0}) {
  const slide = this.doc?.slides?.find(s => s.id === this.currentSlideId);
  if (!slide || !this.canInteractiveEdit) return;
  if (this.rt?.crdt && parentEditable?.dataset?.inlineField && this.root?.activeElement === parentEditable) {
   return;
  }
  if (parentEditable?.dataset?.inlineField) {
   const field = parentEditable.dataset.inlineField;
   const nextVal = parentEditable.isConnected
    ? serializeRichEditable(parentEditable).trim()
    : convertTokenToPlainText(slide[field], oldRaw, nextValue, occurrence);
   this.op({type: 'slide.update', slideId: slide.id, patch: {[field]: nextVal}});
   return;
  }
  if (parentEditable?.dataset?.inlineBullet !== undefined) {
   const idx = Number(parentEditable.dataset.inlineBullet);
   const lines = String(slide.body || '')
    .split('\n')
    .map(l => l.replace(/^\s*[-*•]\s*/, '').trim())
    .filter(Boolean);
   const nextVal = parentEditable.isConnected
    ? serializeRichEditable(parentEditable).trim()
    : lines[idx] !== undefined
      ? convertTokenToPlainText(lines[idx], oldRaw, nextValue, occurrence).trim()
      : '';
   if (lines[idx] !== undefined || parentEditable.isConnected) {
    if (nextVal) lines[idx] = nextVal;
    else if (lines[idx] !== undefined) lines.splice(idx, 1);
    this.op({type: 'slide.update', slideId: slide.id, patch: {body: lines.map(l => `- ${l}`).join('\n')}});
   }
   return;
  }
  if (parentEditable?.dataset?.kpiIdx !== undefined) {
   const idx = Number(parentEditable.dataset.kpiIdx);
   const field = parentEditable.dataset.kpiField;
   const kpis = Array.isArray(slide.kpis) ? slide.kpis.map(k => ({...k})) : [];
   if (field && kpis[idx]) {
    kpis[idx][field] = parentEditable.isConnected
     ? serializeRichEditable(parentEditable).trim()
     : convertTokenToPlainText(kpis[idx][field], oldRaw, nextValue, occurrence);
    this.op({type: 'slide.update', slideId: slide.id, patch: {kpis}});
   }
   return;
  }
  if (parentEditable?.dataset?.freeBlockText) {
   const id = parentEditable.dataset.freeBlockText;
   const fb = (slide.freeBlocks || []).find(b => b.id === id);
   const nextText = parentEditable.isConnected
    ? serializeRichEditable(parentEditable).trim()
    : convertTokenToPlainText(fb?.text, oldRaw, nextValue, occurrence);
   this.op({type: 'slide.updateFreeBlock', slideId: slide.id, blockId: id, patch: {text: nextText}});
   return;
  }
  const fbHost = chipEl?.closest?.('[data-free-block-text]');
  if (fbHost) {
   const fb = (slide.freeBlocks || []).find(b => b.id === fbHost.dataset.freeBlockText);
   if (fb) {
    this.op({type: 'slide.updateFreeBlock', slideId: slide.id, blockId: fb.id, patch: {text: convertTokenToPlainText(fb.text, oldRaw, nextValue, occurrence)}});
    return;
   }
  }
  const kpiHost = chipEl?.closest?.('[data-kpi-idx]');
  if (kpiHost) {
   const idx = Number(kpiHost.dataset.kpiIdx);
   const field = kpiHost.dataset.kpiField;
   const kpis = Array.isArray(slide.kpis) ? slide.kpis.map(k => ({...k})) : [];
   if (field && kpis[idx]) {
    kpis[idx][field] = convertTokenToPlainText(kpis[idx][field], oldRaw, nextValue, occurrence);
    this.op({type: 'slide.update', slideId: slide.id, patch: {kpis}});
   }
   return;
  }
  const bulletHost = chipEl?.closest?.('[data-inline-bullet]');
  if (bulletHost) {
   const idx = Number(bulletHost.dataset.inlineBullet);
   const lines = String(slide.body || '')
    .split('\n')
    .map(l => l.replace(/^\s*[-*•]\s*/, '').trim())
    .filter(Boolean);
   if (lines[idx] !== undefined) {
    const nextVal = convertTokenToPlainText(lines[idx], oldRaw, nextValue, occurrence).trim();
    if (nextVal) lines[idx] = nextVal;
    else lines.splice(idx, 1);
    this.op({type: 'slide.update', slideId: slide.id, patch: {body: lines.map(l => `- ${l}`).join('\n')}});
   }
   return;
  }
  const fieldHost = chipEl?.closest?.('[data-inline-field]');
  if (fieldHost) {
   const field = fieldHost.dataset.inlineField;
   this.op({type: 'slide.update', slideId: slide.id, patch: {[field]: convertTokenToPlainText(slide[field], oldRaw, nextValue, occurrence)}});
  }
 }

 slideHasPersonChips(slide) {
  if (!slide) return false;
  const catalog = this._graphCatalog;
  for (const f of ['title', 'subtitle', 'body', 'leftTitle', 'leftBody', 'rightTitle', 'rightBody', 'quoteAuthor', 'notes']) {
   if (textHasPersonChips(slide[f], {catalog})) return true;
  }
  if (Array.isArray(slide.freeBlocks) && slide.freeBlocks.some(fb => textHasPersonChips(fb?.text, {catalog}))) return true;
  if (Array.isArray(slide.kpis) && slide.kpis.some(k => textHasPersonChips(k?.value, {catalog}) || textHasPersonChips(k?.label, {catalog}))) return true;
  return false;
 }

 bulkRewritePersonViews(slides, viewMode) {
  if (!viewMode || !this.canInteractiveEdit) return;
  const catalog = this._graphCatalog;
  const ops = [];
  for (const slide of slides) {
   const patch = {};
   for (const f of ['title', 'subtitle', 'body', 'leftTitle', 'leftBody', 'rightTitle', 'rightBody', 'quoteAuthor', 'notes']) {
    if (typeof slide[f] !== 'string' || !slide[f]) continue;
    const nextVal = rewritePersonViewsInText(slide[f], viewMode, {catalog});
    if (nextVal !== slide[f]) patch[f] = nextVal;
   }
   if (Array.isArray(slide.kpis)) {
    let kpisChanged = false;
    const nextKpis = slide.kpis.map(k => {
     if (!k) return k;
     let changed = false;
     const nextK = {...k};
     for (const kf of ['value', 'label']) {
      if (typeof k[kf] === 'string' && k[kf]) {
       const nv = rewritePersonViewsInText(k[kf], viewMode, {catalog});
       if (nv !== k[kf]) {
        nextK[kf] = nv;
        changed = true;
       }
      }
     }
     if (changed) kpisChanged = true;
     return nextK;
    });
    if (kpisChanged) patch.kpis = nextKpis;
   }
   if (Object.keys(patch).length > 0) {
    ops.push({type: 'slide.update', slideId: slide.id, patch});
   }
   if (Array.isArray(slide.freeBlocks)) {
    for (const fb of slide.freeBlocks) {
     if (typeof fb?.text !== 'string' || !fb.text) continue;
     const nextFbText = rewritePersonViewsInText(fb.text, viewMode, {catalog});
     if (nextFbText !== fb.text) {
      ops.push({type: 'slide.updateFreeBlock', slideId: slide.id, blockId: fb.id, patch: {text: nextFbText}});
     }
    }
   }
  }
  if (!ops.length) return;
  void this.commitDeckBatchOps(ops, 'Byt visningsläge på personer');
 }

 get currentSlide() {
  const slides = Array.isArray(this.doc?.slides) ? this.doc.slides : [];
  const cid = this.currentSlideId;
  return slides.find(s => s.id === cid) || slides[0] || null;
 }

 get selectedFreeBlockId() {
  if (this.activeFreeBlockId) return this.activeFreeBlockId;
  for (const tok of this.selectedBlockIds) {
   if (tok.startsWith('free:')) return tok.slice(5);
  }
  return null;
 }

 openConceptRoom(roomUuid, tool = '') {
  if (!roomUuid) return;
  const ev = new CustomEvent('concept-open-room', {
   bubbles: true,
   composed: true,
   cancelable: true,
   detail: {roomUuid, roomId: roomUuid, ...(tool ? {tool} : {})}
  });
  const notCancelled = this.dispatchEvent(ev);
  if (notCancelled && typeof globalThis.location?.assign === 'function') {
   globalThis.location.assign(`/c/r/${encodeURIComponent(roomUuid)}`);
  }
 }

 focusStageMain() {
  this.shell?.querySelector?.('.deck-stage-main')?.focus?.({preventScroll: true});
 }

 getAiContext() {
  return {
   tool: 'deck',
   docId: this.roomId || this.doc?.id || '',
   doc: this.doc ? structuredClone(this.doc) : null,
   focusId: this.currentSlideId || this.doc?.activeSlideId || null,
   catalog: this._graphCatalog || {},
   canEdit: Boolean(this.canInteractiveEdit)
  };
 }

 async applyAiBatch(ops, {label = 'AI-uppdatering'} = {}) {
  if (!this.canInteractiveEdit || !this.doc) return {ok: false, error: 'Behörighet saknas för att redigera presentationen.'};
  const list = Array.isArray(ops) ? ops : [];
  const dry = DECK_MANIFEST.dryRunBatch(this.doc, list, this.me || {id: 'ai', name: 'AI', role: 'admin'});
  if (!dry.ok) return {ok: false, error: dry.error || 'Kunde inte validera AI-ändringarna.'};
  this.pushDeckSnapshotUndo(String(label || 'AI-uppdatering'), this.makeSnapshot());
  for (const op of list) {
   const res = await this.op(op, {skipHistory: true});
   if (res?.ok === false) return {ok: false, error: res.error || 'Kunde inte applicera AI-ändring.'};
  }
  await this.saveNow?.();
  this.showToast(`✓ ${String(label || 'AI-uppdatering')} (Ctrl+Z ångrar)`);
  return {ok: true, count: list.length};
 }

 openAiAssistant() {
  const ev = new CustomEvent('concept-open-ai', {
   bubbles: true,
   composed: true,
   cancelable: true,
   detail: this.getAiContext()
  });
  const notCancelled = this.dispatchEvent(ev);
  if (notCancelled) {
   this.docBar?.aiBar?.toggle?.();
  }
 }

 showToast(message, durationMs = 3200) {
  const text = String(message ?? '').trim();
  if (!text || !this.shell) return;
  clearTimeout(this._toastTimer);
  let el = this.shell.querySelector?.('.deck-toast');
  if (!el && typeof document?.createElement === 'function') {
   el = document.createElement('div');
   el.className = 'deck-toast';
   el.setAttribute('role', 'status');
   el.setAttribute('aria-live', 'polite');
   this.shell.append(el);
  }
  if (!el) return;
  el.textContent = text;
  el.hidden = false;
  this._toastTimer = setTimeout(() => {
   el.hidden = true;
   el.textContent = '';
  }, durationMs);
 }

 promptImportPptx() {
  if (!this.canAdd || !this.doc) return;
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = '.pptx,application/vnd.openxmlformats-officedocument.presentationml.presentation';
  input.addEventListener('change', async () => {
   const file = input.files?.[0];
   if (!file) return;
   const remaining = Math.max(0, 60 - (this.doc?.slides?.length || 0));
   if (remaining <= 0) {
    this.showToast('Max 60 slides per presentation är nått.');
    return;
   }
   try {
    const buffer = await file.arrayBuffer();
    const afterId = this.currentSlide?.id;
    const {ops, warnings} = await buildDeckOpsFromPptx(buffer, {afterId, maxSlides: remaining});
    let added = 0;
    for (const op of ops) {
     const res = await this.op(op);
     if (res && res.ok === false) {
      if (res.error) this.showToast(res.error);
      break;
     }
     added += 1;
    }
    const warnSuffix = warnings.length ? ` (${warnings.length} varning)` : '';
    this.showToast(`Importerade ${added} slide(s) från .pptx ✓${warnSuffix}`);
   } catch (err) {
    this.showToast(err instanceof Error ? err.message : 'Kunde inte importera .pptx-filen.');
   }
  });
  input.click();
 }

 isEditableElement(el) {
  if (!el) return false;
  const tag = el.tagName;
  return Boolean(tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable || el.closest?.(EDITABLE_CE_SEL));
 }

 blockTokenForElement(el) {
  if (!el) return '';
  const fbEl = el.closest?.('[data-free-block]');
  if (fbEl?.dataset?.freeBlock) return `free:${fbEl.dataset.freeBlock}`;
  if (el.dataset?.freeBlockText) return `free:${el.dataset.freeBlockText}`;
  const dragEl = el.closest?.('[data-drag-block]');
  if (dragEl?.dataset?.dragBlock) return `block:${dragEl.dataset.dragBlock}`;
  return '';
 }

 getSelectedFreeBlockIds(slide = this.currentSlide) {
  const existing = new Set((slide?.freeBlocks || []).map(b => b.id));
  const ids = [];
  for (const tok of this.selectedBlockIds) {
   if (tok.startsWith('free:')) {
    const id = tok.slice(5);
    if (existing.has(id)) ids.push(id);
   }
  }
  return ids;
 }

 getSelectedLayoutBlockKeys() {
  const keys = [];
  for (const tok of this.selectedBlockIds) {
   if (tok.startsWith('block:')) {
    const key = tok.slice(6);
    if (key) keys.push(key);
   }
  }
  return keys;
 }

 syncBlockSelectionClasses() {
  if (!this.shell) return;
  this.shell.querySelectorAll('[data-free-block]').forEach(el => {
   const id = el.dataset.freeBlock;
   el.classList.toggle('is-selected', this.selectedBlockIds.has(`free:${id}`));
   el.classList.toggle('is-active', this.activeFreeBlockId === id);
  });
  this.shell.querySelectorAll('[data-drag-block]').forEach(el => {
   const key = el.dataset.dragBlock;
   el.classList.toggle('is-selected', this.selectedBlockIds.has(`block:${key}`));
  });
 }

 commitEditableAndKeepSelected(el) {
  if (!el) return;
  const token = this.blockTokenForElement(el);
  if (token) {
   this.selectedBlockIds = new Set([token]);
   this.activeFreeBlockId = token.startsWith('free:') ? token.slice(5) : null;
  } else {
   this.selectedBlockIds = new Set();
   this.activeFreeBlockId = null;
  }
  this._pendingFocusStageMain = true;
  el.blur?.();
  this._pendingFocusStageMain = false;
  this.syncBlockSelectionClasses();
  this.renderBulkBar();
  this.focusStageMain();
 }

 focusEditableElement(el, {atEnd = true} = {}) {
  if (!el) return;
  el.focus?.();
  const sel = this.root?.getSelection?.() || globalThis.getSelection?.();
  if (sel && typeof document?.createRange === 'function') {
   try {
    const r = document.createRange();
    r.selectNodeContents(el);
    if (atEnd) r.collapse(false);
    sel.removeAllRanges?.();
    sel.addRange?.(r);
   } catch {
    // Ignorera i mockad DOM
   }
  }
 }

 focusFirstSelectedEditable() {
  if (!this.shell) return false;
  for (const tok of this.selectedBlockIds) {
   if (tok.startsWith('free:')) {
    const id = tok.slice(5);
    const el = this.shell.querySelector(`[data-free-block-text="${id}"]`);
    if (el) {
     this.activeFreeBlockId = id;
     this.focusEditableElement(el);
     return true;
    }
   } else if (tok.startsWith('block:')) {
    const key = tok.slice(6);
    const block = this.shell.querySelector(`[data-drag-block="${key}"]`);
    const ed = block?.querySelector?.('[data-inline-field], [data-inline-bullet], [data-kpi-idx], [data-toc-edit-slide]');
    if (ed) {
     this.focusEditableElement(ed);
     return true;
    }
   }
  }
  return false;
 }

 async duplicateSelectedFreeBlocks(dx = 3, dy = 4) {
  const slide = this.currentSlide;
  if (!slide || !this.canInteractiveEdit) return;
  const freeIds = this.getSelectedFreeBlockIds(slide);
  if (!freeIds.length) return;
  const beforeIds = new Set((slide.freeBlocks || []).map(b => b.id));
  this._pendingSelectNewClones = {slideId: slide.id, beforeIds};
  const res = await this.op({type: 'slide.duplicateFreeBlocks', slideId: slide.id, blockIds: freeIds, dx, dy});
  if (res?.ok === false) {
   this._pendingSelectNewClones = null;
   if (res.error) this.showToast?.(res.error);
   return;
  }
  const updatedSlide = this.doc?.slides?.find(s => s.id === slide.id);
  const newClones = (updatedSlide?.freeBlocks || []).filter(b => !beforeIds.has(b.id));
  if (newClones.length) {
   this._pendingSelectNewClones = null;
   this.selectedBlockIds = new Set(newClones.map(b => `free:${b.id}`));
   this.activeFreeBlockId = newClones[newClones.length - 1].id;
   this.syncBlockSelectionClasses();
   this.renderBulkBar();
   this.focusStageMain();
  }
 }

 async deleteSelectedFreeBlocks() {
  const slide = this.currentSlide;
  if (!slide || !this.canInteractiveEdit) return;
  const freeIds = this.getSelectedFreeBlockIds(slide);
  if (!freeIds.length) return;
  for (const id of freeIds) {
   this.selectedBlockIds.delete(`free:${id}`);
   if (this.activeFreeBlockId === id) this.activeFreeBlockId = null;
  }
  await this.op({type: 'slide.deleteBlocks', slideId: slide.id, blockIds: freeIds});
  this.syncBlockSelectionClasses();
  this.renderBulkBar();
  this.focusStageMain();
 }

 async nudgeSelectedBlocks(key, stepPx = 1) {
  const slide = this.currentSlide;
  if (!slide || !this.canInteractiveEdit || !this.selectedBlockIds.size) return;
  const slideRect = this.shell?.querySelector?.('.deck-slide')?.getBoundingClientRect?.() ?? null;
  const moveOp = computeNudgeMoveBlocksOp({
   slide,
   selectedBlockIds: this.selectedBlockIds,
   key,
   stepPx,
   slideRect
  });
  if (!moveOp) return;
  this._pendingFocusStageMain = true;
  await this.op(moveOp);
  this._pendingFocusStageMain = false;
  this.focusStageMain();
 }

 layoutBlockFields(key) {
  if (key === 'title') return ['title'];
  if (key === 'subtitle') return ['subtitle'];
  if (key === 'left') return ['leftTitle', 'leftBody'];
  if (key === 'right') return ['rightTitle', 'rightBody'];
  if (key === 'quote') return ['body', 'quoteAuthor'];
  if (key === 'body') return ['body'];
  return [];
 }

 blockListHasPersonChips(slide, freeBlocks, layoutKeys) {
  const catalog = this._graphCatalog;
  if (freeBlocks.some(fb => textHasPersonChips(fb?.text, {catalog}))) return true;
  for (const key of layoutKeys) {
   for (const f of this.layoutBlockFields(key)) {
    if (textHasPersonChips(slide?.[f], {catalog})) return true;
   }
   if (key === 'body' && Array.isArray(slide?.kpis)) {
    if (slide.kpis.some(k => textHasPersonChips(k?.value, {catalog}) || textHasPersonChips(k?.label, {catalog}))) return true;
   }
  }
  return false;
 }

 bulkRewriteBlockPersonViews(slide, freeBlocks, layoutKeys, viewMode) {
  if (!slide || !viewMode || !this.canInteractiveEdit) return;
  const catalog = this._graphCatalog;
  const ops = [];
  const patch = {};
  for (const key of layoutKeys) {
   for (const f of this.layoutBlockFields(key)) {
    if (typeof slide[f] !== 'string' || !slide[f]) continue;
    const nextVal = rewritePersonViewsInText(slide[f], viewMode, {catalog});
    if (nextVal !== slide[f]) patch[f] = nextVal;
   }
   if (key === 'body' && Array.isArray(slide.kpis)) {
    let kpisChanged = false;
    const nextKpis = slide.kpis.map(k => {
     if (!k) return k;
     let changed = false;
     const nextK = {...k};
     for (const kf of ['value', 'label']) {
      if (typeof k[kf] === 'string' && k[kf]) {
       const nv = rewritePersonViewsInText(k[kf], viewMode, {catalog});
       if (nv !== k[kf]) {
        nextK[kf] = nv;
        changed = true;
       }
      }
     }
     if (changed) kpisChanged = true;
     return nextK;
    });
    if (kpisChanged) patch.kpis = nextKpis;
   }
  }
  if (Object.keys(patch).length > 0) ops.push({type: 'slide.update', slideId: slide.id, patch});
  for (const fb of freeBlocks) {
   if (typeof fb?.text !== 'string' || !fb.text) continue;
   const nextFbText = rewritePersonViewsInText(fb.text, viewMode, {catalog});
   if (nextFbText !== fb.text) {
    ops.push({type: 'slide.updateFreeBlock', slideId: slide.id, blockId: fb.id, patch: {text: nextFbText}});
   }
  }
  if (!ops.length) return;
  void this.commitDeckBatchOps(ops, 'Byt visningsläge på personer');
 }

 sendBlocksTo(targetTool, slide, freeBlocks, layoutKeys) {
  if (!slide) return;
  const items = [];
  for (const fb of freeBlocks) {
   items.push({
    kind: fb.kind === 'image' ? 'image' : fb.kind === 'heading' || fb.kind === 'subheading' ? 'heading' : fb.kind === 'quote' ? 'quote' : 'note',
    title: fb.kind === 'heading' || fb.kind === 'subheading' ? fb.text || 'Rubrik' : slide.title || 'Block',
    text: fb.text || '',
    ...(fb.imageUrl ? {imageUrl: fb.imageUrl} : {}),
    color: fb.color || slide.accent || '#a5d8ff',
    sourceTool: 'deck',
    sourceRoomId: this.roomId,
    sourceEntityId: `${slide.id}:${fb.id}`
   });
  }
  for (const key of layoutKeys) {
   if (key === 'title') {
    items.push({
     kind: 'heading',
     title: slide.title || 'Rubrik',
     text: slide.title || '',
     color: slide.accent || '#a5d8ff',
     sourceTool: 'deck',
     sourceRoomId: this.roomId,
     sourceEntityId: `${slide.id}:title`
    });
   } else if (key === 'subtitle') {
    items.push({
     kind: 'note',
     title: slide.title || 'Underrubrik',
     text: slide.subtitle || '',
     color: slide.accent || '#a5d8ff',
     sourceTool: 'deck',
     sourceRoomId: this.roomId,
     sourceEntityId: `${slide.id}:subtitle`
    });
   } else if (key === 'left') {
    items.push({
     kind: 'note',
     title: slide.leftTitle || 'Vänster',
     text: slide.leftBody || '',
     color: slide.accent || '#a5d8ff',
     sourceTool: 'deck',
     sourceRoomId: this.roomId,
     sourceEntityId: `${slide.id}:left`
    });
   } else if (key === 'right') {
    items.push({
     kind: 'note',
     title: slide.rightTitle || 'Höger',
     text: slide.rightBody || '',
     color: slide.accent || '#a5d8ff',
     sourceTool: 'deck',
     sourceRoomId: this.roomId,
     sourceEntityId: `${slide.id}:right`
    });
   } else if (key === 'quote' || key === 'body') {
    const lines = String(slide.body || '')
     .split(/\r?\n/)
     .map(l => l.replace(/^\s*[-*•]\s*/, '').trim())
     .filter(Boolean);
    items.push({
     kind: slide.layout === 'quote' ? 'quote' : 'bullets',
     title: slide.title || 'Slide',
     text: slide.body || '',
     items: lines,
     color: slide.accent || '#a5d8ff',
     sourceTool: 'deck',
     sourceRoomId: this.roomId,
     sourceEntityId: `${slide.id}:${key}`
    });
   }
  }
  if (!items.length) return;
  this.dispatchEvent(
   new CustomEvent('studio-transfer', {
    bubbles: true,
    composed: true,
    detail: {
     sourceTool: 'deck',
     sourceRoomId: this.roomId,
     sourceLabel: `${items.length} block`,
     targetTool,
     items
    }
   })
  );
 }

 async runDeckSpatialLayout(action, blocks) {
  const slide = this.currentSlide;
  if (!slide || !this.canInteractiveEdit) return false;
  const targets = (Array.isArray(blocks) ? blocks : []).filter(Boolean);
  if (targets.length < 2) return false;

  const stageRect = this.getDeckStageRect();
  const freeWithDims = targets.map((fb, idx) => {
   const el = this.shell?.querySelector?.(`[data-free-block="${fb.id}"]`);
   const r = el?.getBoundingClientRect?.();
   const w = r?.width > 0 ? r.width : Number(fb.w) > 0 ? Number(fb.w) : 200;
   const h = r?.height > 0 ? r.height : Number(fb.h) > 0 ? Number(fb.h) : 120;
   return {...fb, w, h, index: idx};
  });

  const itemsPx = percentToPxItems(freeWithDims, stageRect);
  const bounds = deckStageBounds(stageRect);
  let movesPx = [];
  if (action === 'bulk-tidy') {
   const selSig = `${slide.id}:${targets
    .map(b => b.id)
    .sort()
    .join(',')}`;
   if (this._lastTidySelSig !== selSig) {
    this._lastTidyMode = null;
    this._lastTidySelSig = selSig;
   }
   const requestedMode = this._lastTidyMode ? nextTidyCycleMode(this._lastTidyMode) : 'auto';
   const tidyRes = computeTidyLayout(itemsPx, {mode: requestedMode, bounds, gap: 16});
   this._lastTidyMode = tidyRes.mode;
   movesPx = tidyRes.moves;
  } else if (action === 'bulk-pack') {
   this._lastTidyMode = null;
   movesPx = computePackLayout(itemsPx, {bounds, gap: 12});
  } else if (action === 'bulk-spread') {
   this._lastTidyMode = null;
   movesPx = computeSpreadLayout(itemsPx, {bounds, gap: 22});
  } else {
   return false;
  }

  const origById = new Map(targets.map(b => [b.id, b]));
  const pctMoves = normalizeDeckPercentMoves(itemsPx, movesPx, stageRect);
  const freeBlockPatches = pctMoves.filter(m => {
   const orig = origById.get(m.id);
   return orig && (Math.abs(orig.x - m.x) >= 0.05 || Math.abs(orig.y - m.y) >= 0.05);
  });
  if (!freeBlockPatches.length) return false;

  clearTimeout(this._layoutAnimTimer);
  const res = await this.op({
   type: 'slide.moveBlocks',
   slideId: slide.id,
   freeBlockPatches
  });
  if (res?.ok === false) return false;

  const movedEls = [];
  for (const patch of freeBlockPatches) {
   const el = this.shell?.querySelector?.(`[data-free-block="${patch.id}"]`);
   const orig = origById.get(patch.id);
   if (!el || !orig || el.classList?.contains?.('dragging')) continue;
   el.style.left = `${orig.x}%`;
   el.style.top = `${orig.y}%`;
   void el.offsetWidth;
   el.classList.add('suite-layout-animating');
   el.style.left = `${patch.x}%`;
   el.style.top = `${patch.y}%`;
   movedEls.push(el);
  }
  if (movedEls.length) {
   this._layoutAnimTimer = setTimeout(() => {
    this._layoutAnimTimer = null;
    for (const el of movedEls) el.classList?.remove?.('suite-layout-animating');
   }, 190);
  }
  return true;
 }

 renderBulkBar() {
  const wrap = this.shell?.querySelector('.deck-bulk-wrap');
  if (!wrap || !this.doc) return;
  const slide = this.currentSlide;
  const freeBlocks = Array.isArray(slide?.freeBlocks) ? slide.freeBlocks : [];
  const freeById = new Map(freeBlocks.map(b => [b.id, b]));
  const validBlockTokens = slide
   ? [...this.selectedBlockIds].filter(tok => {
      if (tok.startsWith('free:')) return freeById.has(tok.slice(5));
      if (tok.startsWith('block:')) {
       const k = tok.slice(6);
       return Boolean(this.shell.querySelector(`[data-drag-block="${k}"]`) || this.layoutBlockFields(k).length > 0);
      }
      return false;
     })
   : [];

  if (validBlockTokens.length >= 2 && !this.presenting) {
   const selectedFree = validBlockTokens
    .filter(t => t.startsWith('free:'))
    .map(t => freeById.get(t.slice(5)))
    .filter(Boolean);
   const selectedLayoutKeys = validBlockTokens.filter(t => t.startsWith('block:')).map(t => t.slice(6));
   const hasPersons = this.canInteractiveEdit && this.blockListHasPersonChips(slide, selectedFree, selectedLayoutKeys);
   const personSelectHtml = hasPersons
    ? `<select class="suite-bulk-btn" data-bulk-person-view aria-label="Byt visningsläge på personer" title="Byt visningsläge för alla personer i markerade block"><option value="">Personer: @Handle ▾</option>${PERSON_CHIP_VIEWS.map(v => `<option value="${v}">${esc(PERSON_CHIP_VIEW_LABELS[v])}</option>`).join('')}</select>`
    : '';
   const palette = this.canInteractiveEdit && selectedFree.length > 0 ? getThemePalette(this.activeThemeId()) || SUITE_PALETTE : [];
   const actions = [
    ...(this.canInteractiveEdit && selectedFree.length >= 2
     ? [
        {id: 'bulk-tidy', label: 'Strukturera', title: 'Ordna markerade block i rad, kolumn eller rutnät (klicka igen för att växla)'},
        {id: 'bulk-pack', label: 'Fös ihop', title: 'Fös ihop markerade block utan överlapp'},
        {id: 'bulk-spread', label: 'Separera', title: 'Separera överlappande eller trånga block'}
       ]
     : []),
    ...(this.canInteractiveEdit && selectedFree.length > 0
     ? [
        {id: 'dup', label: 'Duplicera', title: 'Duplicera markerade block (Ctrl+D)'},
        {id: 'forward', label: 'Framåt', title: 'Flytta markerade block framåt'},
        {id: 'backward', label: 'Bakåt', title: 'Flytta markerade block bakåt'}
       ]
     : []),
    {id: 'to-board', label: 'Skicka -> Board', title: 'Skicka markerade block till Board'},
    {id: 'to-notes', label: 'Skicka -> Notes', title: 'Skicka markerade block till Notes'},
    ...(this.canInteractiveEdit && selectedFree.length > 0 ? [{id: 'delete', label: 'Ta bort', danger: true, title: 'Ta bort markerade block (Del)'}] : [])
   ];
   wrap.hidden = false;
   wrap.innerHTML = `<div class="suite-bulk-bar">${renderBulkBarHtml({count: validBlockTokens.length, unitLabel: 'block markerade', palette, actions})}${personSelectHtml}</div>`;
   wrap.onchange = e => {
    const sel = e.target.closest('[data-bulk-person-view]');
    if (!sel) return;
    e.stopPropagation();
    const viewMode = sel.value;
    sel.value = '';
    if (viewMode) this.bulkRewriteBlockPersonViews(slide, selectedFree, selectedLayoutKeys, viewMode);
   };
   wrap.onclick = e => {
    e.stopPropagation();
    const swatch = e.target.closest('[data-bulk-color]');
    if (swatch && this.canInteractiveEdit && selectedFree.length > 0) {
     const color = swatch.dataset.bulkColor;
     const ops = selectedFree.map(fb => ({type: 'slide.updateFreeBlock', slideId: slide.id, blockId: fb.id, patch: {color}}));
     void this.commitDeckBatchOps(ops, 'Färga markerade block');
     return;
    }
    const act = e.target.closest('[data-bulk-act]')?.dataset.bulkAct;
    if (!act) return;
    if (act === 'clear') {
     this.selectedBlockIds = new Set();
     this.activeFreeBlockId = null;
     this.syncBlockSelectionClasses();
     this.renderBulkBar();
    } else if ((act === 'bulk-tidy' || act === 'bulk-pack' || act === 'bulk-spread') && this.canInteractiveEdit && selectedFree.length >= 2) {
     void this.runDeckSpatialLayout(act, selectedFree);
    } else if (act === 'dup' && this.canInteractiveEdit) {
     void this.duplicateSelectedFreeBlocks();
    } else if ((act === 'forward' || act === 'backward') && this.canInteractiveEdit && selectedFree.length > 0) {
     void this.op({type: 'slide.reorderFreeBlock', slideId: slide.id, blockIds: selectedFree.map(b => b.id), action: act});
    } else if (act === 'to-board') {
     this.sendBlocksTo('whiteboard', slide, selectedFree, selectedLayoutKeys);
    } else if (act === 'to-notes') {
     this.sendBlocksTo('notes', slide, selectedFree, selectedLayoutKeys);
    } else if (act === 'delete' && this.canInteractiveEdit) {
     void this.deleteSelectedFreeBlocks();
    }
   };
   return;
  }

  const slides = this.doc.slides || [];
  const ids = [...this.selectedIds].filter(id => slides.some(s => s.id === id));
  if (ids.length < 2 || this.presenting) {
   wrap.hidden = true;
   wrap.innerHTML = '';
   return;
  }
  const selectedSlides = ids.map(id => slides.find(s => s.id === id)).filter(Boolean);
  const hasPersons = this.canInteractiveEdit && selectedSlides.some(s => this.slideHasPersonChips(s));
  const personSelectHtml = hasPersons
   ? `<select class="suite-bulk-btn" data-bulk-person-view aria-label="Byt visningsläge på personer" title="Byt visningsläge för alla personer i markerade slides"><option value="">Personer: @Handle ▾</option>${PERSON_CHIP_VIEWS.map(v => `<option value="${v}">${esc(PERSON_CHIP_VIEW_LABELS[v])}</option>`).join('')}</select>`
   : '';
  const actions = [
   ...(this.canInteractiveEdit
    ? [
       {
        id: 'dup',
        label: 'Duplicera',
        title: 'Duplicera markerade slides'
       }
      ]
    : []),
   {
    id: 'to-board',
    label: '-> Board',
    title: 'Skicka markerade slides till Board'
   },
   ...(this.isAdmin && slides.length - ids.length >= 1
    ? [
       {
        id: 'delete',
        label: 'Ta bort',
        danger: true,
        title: 'Ta bort markerade slides'
       }
      ]
    : [])
  ];
  wrap.hidden = false;
  wrap.innerHTML = `<div class="suite-bulk-bar">${renderBulkBarHtml({count: ids.length, unitLabel: 'slides markerade', actions})}${personSelectHtml}</div>`;
  wrap.onchange = e => {
   const sel = e.target.closest('[data-bulk-person-view]');
   if (!sel) return;
   e.stopPropagation();
   const viewMode = sel.value;
   sel.value = '';
   if (viewMode) this.bulkRewritePersonViews(selectedSlides, viewMode);
  };
  wrap.onclick = e => {
   e.stopPropagation();
   const act = e.target.closest('[data-bulk-act]')?.dataset.bulkAct;
   if (!act) return;
   if (act === 'clear') {
    this.selectedIds = new Set();
    this.render();
   } else if (act === 'dup' && this.canInteractiveEdit) {
    for (const s of selectedSlides) {
     this.op({
      type: 'slide.add',
      afterId: s.id,
      slide: {
       ...structuredClone(s),
       id: undefined,
       liveRef: undefined,
       title: `${s.title} (kopia)`
      }
     });
    }
    this.selectedIds = new Set();
   } else if (act === 'to-board') {
    this.sendSlidesTo('whiteboard', selectedSlides);
   } else if (act === 'delete' && this.isAdmin) {
    this.selectedIds = new Set();
    for (const id of ids) {
     if ((this.doc?.slides?.length ?? 0) > 1) this.op({type: 'slide.delete', slideId: id});
    }
   }
  };
 }

 disconnectedCallback() {
  clearActiveClipboardTool(this);
  this._activeDragCleanup?.();
  this._activeDragCleanup = null;
  this._isDraggingBlock = false;
  this._deferredDocRender = false;
  this.shell?.querySelector?.('.suite-smart-guides-svg')?.remove?.();
  globalThis.removeEventListener('keydown', this._onKeyDown, true);
  globalThis.removeEventListener('paste', this._onPaste, true);
  this.removeEventListener(COMMAND_COLLECT_EVENT, this._onCommandCollect);
  this.removeEventListener('focusin', this._onFocusIn);
  this.root?.removeEventListener?.('focusin', this._onFocusIn);
  this.shell?.removeEventListener?.('pointerdown', this._onPointerDownMark);
  if (this._onCopy) globalThis.removeEventListener('copy', this._onCopy, true);
  clearTimeout(this._layoutAnimTimer);
  this._layoutAnimTimer = null;
  this._detachTextFormat?.();
  this._detachTextFormat = null;
  this._detachMotionGuard?.();
  this._detachMotionGuard = null;
  clearInterval(this.timerInterval);
  clearTimeout(this._toastTimer);
  this._toastTimer = null;
  this.clearLiveClockTimer();
  this.clearConnectTimer();
  this._unbindChips?.();
  this._unbindChips = null;
  this._detachReviewToolbar?.();
  this._detachReviewToolbar = null;
  this.docBar?.destroy?.();
  this.docBar = null;
  this._detachBatchUndo?.();
  this._detachBatchUndo = null;
  this.rt?.close?.();
  this.rt = null;
 }

 clearConnectTimer() {
  if (this._connectTimer) {
   clearTimeout(this._connectTimer);
   this._connectTimer = null;
  }
 }

 clearLiveClockTimer() {
  if (this._clockInterval) {
   clearInterval(this._clockInterval);
   this._clockInterval = null;
  }
  this._clockStepMs = 0;
  this._liveTicker?.disconnect?.();
  this._liveTicker = null;
 }

 syncLiveClockTimer(slide) {
  if (this.deckContext.frozenAt || !slide || !this.shell) {
   this.clearLiveClockTimer();
   return;
  }
  if (!this._liveTicker) {
   this._liveTicker = attachLiveTokenTicker(this.shell, {
    getWidgetState: id => this.getWidgetStateValue(id),
    getRoomTimer: id => this.getRoomTimerValue(id)
   });
  } else {
   this._liveTicker.refresh();
  }
 }

 initLocalDoc() {
  this.clearConnectTimer();
  this.rt?.close?.();
  this.rt = null;
  this.connectTimedOut = false;
  this.connectError = '';
  this.rescueCreating = false;
  this.me = {id: 'local', name: this.getAttribute('name') || 'Jag', role: 'admin', color: '#38bdf8'};
  this.doc = createDeckState({
   id: this.roomId || 'deck_local',
   title: this.getAttribute('title') || 'Concept | Deck',
   template: this.getAttribute('template') || 'blank',
   officeName: this.officeFallback
  });
  this.localSlideId = this.doc.activeSlideId || this.doc.slides?.[0]?.id || null;
  this.saveState = 'local';
  this.render();
 }

 attributeChangedCallback(name, oldVal, newVal) {
  if (name === 'room') {
   if (oldVal !== newVal && this.isConnected) {
    if (newVal) this.connect();
    else this.initLocalDoc();
   }
  } else {
   if (name === 'theme' && oldVal !== newVal) {
    this.localTheme = null;
    if (this.shell) applyStudioTheme(this.shell, this.activeThemeId());
   }
   if (this.doc || this.connectTimedOut || this.connectError) this.render();
  }
 }

 connect() {
  this._detachBatchUndo?.();
  this._detachBatchUndo = null;
  this.rt?.close?.();
  this.clearConnectTimer();
  this.connectTimedOut = false;
  this.connectError = '';
  this.rescueCreating = false;
  this.presenting = resolveInitialDeckPresenting({
   inStudio: this.hasAttribute('in-studio'),
   search: globalThis.location?.search || ''
  });
  if (!this.roomId) {
   this.initLocalDoc();
   return;
  }
  this._connectTimer = setTimeout(() => {
   this._connectTimer = null;
   if (!this.doc && !this.connectError) {
    this.connectTimedOut = true;
    this.render();
   }
  }, DECK_CONNECT_TIMEOUT_MS);
  this._connectTimer.unref?.();
  if (!this.doc) this.render();

  const wsBase = this.server.replace(/^http/, 'ws');
  const ticket = this.getAttribute('ticket') || undefined;
  const adminKey = this.getAttribute('admin-key') || localStorage.getItem(`emergens.board.admin.${this.roomId}`) || undefined;
  const name = this.getAttribute('name') || localStorage.getItem('emergens.board.name') || 'Deltagare';
  let rt;
  try {
   rt = connectRealtime({
    url: `${wsBase}/ws`,
    room: this.roomId,
    hello: {tool: 'deck', ticket, adminKey, name},
    reducer: {
     apply: (doc, op, me) => applyDeckOp(doc, op, me),
     patch: applyDeckPatch
    }
   });
  } catch (err) {
   this.clearConnectTimer();
   this.connectError = String(err?.message || 'Kunde inte öppna realtidsanslutning.');
   this.connectTimedOut = true;
   this.render();
   return;
  }
  this.rt = rt;
  rt.on('welcome', (msg, initialDoc) => {
   this.clearConnectTimer();
   this.connectTimedOut = false;
   this.connectError = '';
   const doc = initialDoc ?? msg?.doc ?? null;
   this.me = rt.me || msg?.you || null;
   this.docAccess = msg?.meta?.access ?? this.docAccess;
   this.doc = doc;
   const slides = Array.isArray(doc?.slides) ? doc.slides : [];
   const saved = loadViewState(this.roomId);
   const validSavedSlide = saved.localSlideId && slides.some(s => s.id === saved.localSlideId) ? saved.localSlideId : null;
   this.localSlideId = validSavedSlide || this.doc?.activeSlideId || slides[0]?.id || null;
   if (saved.resizeMode === 'slide' || saved.resizeMode === 'global') this.resizeMode = saved.resizeMode;
   for (const r of Array.isArray(this.doc?.reactions) ? this.doc.reactions : []) this.lastRxIds.add(r.id);
   try {
    this.render();
   } catch (err) {
    this.doc = null;
    this.connectError = String(err?.message || 'Kunde inte visa presentationen.');
    this.connectTimedOut = true;
    this.render();
   }
  });
  rt.on('doc', doc => {
   this.clearConnectTimer();
   this.connectTimedOut = false;
   this.connectError = '';
   // Avoid wiping active inline typing if user is editing inside shadow DOM
   const activeEl = this.root.activeElement;
   const inEmbedPicker = Boolean(activeEl?.closest?.('.deck-embed-picker'));
   const activeTyping = Boolean(
    activeEl?.dataset?.inlineField ||
     activeEl?.dataset?.freeBlockText ||
     activeEl?.dataset?.inlineBullet !== undefined ||
     activeEl?.dataset?.masterLiveText ||
     activeEl?.dataset?.kpiIdx !== undefined ||
     inEmbedPicker
   );
   this.doc = doc;
   const slides = Array.isArray(this.doc?.slides) ? this.doc.slides : [];
   if (!this.localSlideId || !slides.some(s => s.id === this.localSlideId)) {
    this.localSlideId = this.doc?.activeSlideId || slides[0]?.id || null;
   }
   if (this._pendingSelectNewClones) {
    const {slideId, beforeIds} = this._pendingSelectNewClones;
    const targetSlide = slides.find(s => s.id === slideId);
    const newClones = (targetSlide?.freeBlocks || []).filter(b => !beforeIds.has(b.id));
    if (newClones.length) {
     this._pendingSelectNewClones = null;
     this.selectedBlockIds = new Set(newClones.map(b => `free:${b.id}`));
     this.activeFreeBlockId = newClones[newClones.length - 1].id;
    }
   }
   this.checkNewReactions();
   this.dispatchEvent(
    new CustomEvent('studio-source-updated', {
     bubbles: true,
     composed: true,
     detail: {sourceTool: 'deck', sourceRoomId: this.roomId, doc}
    })
   );
   if (this._isDraggingBlock) this._deferredDocRender = true;
   else if (!activeTyping) this.render();
   else {
    if (inEmbedPicker) this.refreshEmbedPickerList?.();
    if (activeEl) {
     syncLiveWidgetChipsInPlace(activeEl, {
      catalog: this._graphCatalog,
      getWidgetState: id => this.getWidgetStateValue(id),
      getRoomTimer: id => this.getRoomTimerValue(id),
      getRoomContext: () => this.getRoomContextValue()
     });
    }
    this._liveTicker?.refresh?.();
   }
  });
  rt.on('peers', () => this.updateOnlineChips());
  rt.on('error', message => {
   if (this.doc) return;
   this.clearConnectTimer();
   this.connectError = String(message || 'Kunde inte ansluta till presentationen.');
   this.render();
  });
  rt.on('status', st => {
   if (this.doc) return;
   if (st === 'rejected') {
    this.clearConnectTimer();
    if (!this.connectError) this.connectError = 'Åtkomst nekad eller ogiltig biljett.';
    this.render();
   } else if (st === 'closed' && !this.connectError) {
    this.clearConnectTimer();
    this.connectError = 'Anslutningen avbröts.';
    this.render();
   } else if (st === 'reconnecting' && !this.connectError && !this.connectTimedOut) {
    this.clearConnectTimer();
    this._connectTimer = setTimeout(() => {
     this._connectTimer = null;
     if (!this.doc && !this.connectError) {
      this.connectError = 'Kunde inte nå realtidsservern lokalt. Kontrollera anslutningen eller fortsätt lokalt.';
      this.connectTimedOut = true;
      this.render();
     }
    }, 900);
    this._connectTimer.unref?.();
   }
  });
  rt.on('signal', (kind, data) => {
   if (kind === 'access-changed' && data?.access) {
    this.docAccess = data.access;
    this.docBar?.sync();
   } else if (kind === 'source-updated' && data?.sourceId) {
    for (const k of [...this.sourceViewCache.keys()]) {
     if (k.startsWith(`${data.sourceId}:`)) this.sourceViewCache.delete(k);
    }
    for (const s of this.doc?.slides || []) {
     if (s.sourceBinding?.sourceId === data.sourceId && s.sourceBinding?.mode !== 'snapshot') {
      void this.fetchLiveSourceView(s.sourceBinding, {force: true});
     }
    }
   }
  });
  rt.on('ref-update', msg => {
   if (Array.isArray(msg?.updates) && msg.updates.length) {
    for (const u of msg.updates) {
     if (u?.raw) this.graphResolved.set(u.raw, u.display ?? '');
    }
    this.render();
   }
  });
  rt.on('crdt', msg => {
   const sep = String(msg?.key || '').indexOf(':');
   if (sep <= 0 || !this.doc?.slides) return;
   const slideId = msg.key.slice(0, sep);
   const field = msg.key.slice(sep + 1);
   const slide = this.doc.slides.find(s => s.id === slideId);
   if (!slide) return;
   let crdt = this._crdtMap.get(msg.key);
   if (!crdt) {
    crdt = createCrdtText({clientId: this.me?.id || `dk_${Math.random().toString(36).slice(2, 7)}`, initialText: slide[field] ?? ''});
    this._crdtMap.set(msg.key, crdt);
   }
   const res = crdt.applyUpdate(msg.ops || []);
   if (res.changed || (msg.op === 'sync' && typeof msg.text === 'string' && crdt.toString() !== slide[field])) {
    slide[field] = crdt.toString();
    const activeEl = this.root?.activeElement;
    if (activeEl?.dataset?.inlineField === field && this.activeSlide()?.id === slideId) {
     activeEl.textContent = slide[field];
    } else {
     this.render();
    }
   }
  });
  this._detachBatchUndo?.();
  this._detachBatchUndo = bindRemoteBatchUndo(rt, this.history, {
   onBatch: () => this.render(),
   getActorId: () => this.me?.id || ''
  });
  rt.on('saveState', st => {
   this.saveState = st || 'saved';
   this.updateSaveUi();
  });
 }

 async createNewDeckFromRescue() {
  if (this.rescueCreating) return;
  this.rescueCreating = true;
  this.connectError = '';
  this.render();
  try {
   const res = await fetch(`${this.server}/api/decks`, {
    method: 'POST',
    headers: {'content-type': 'application/json'},
    body: JSON.stringify({title: 'Ny presentation'})
   });
   const data = await res.json().catch(() => ({}));
   if (!res.ok || !data?.id) throw new Error(data?.error || 'Kunde inte skapa ny Deck.');
   if (data.adminKey) localStorage.setItem(`emergens.board.admin.${data.id}`, data.adminKey);
   this.doc = null;
   this.connectTimedOut = false;
   this.connectError = '';
   this.rescueCreating = false;
   if (!this.hasAttribute('in-studio') && globalThis.history?.replaceState) {
    const base = document.querySelector('meta[name=emergens-base]')?.content ?? '';
    globalThis.history.replaceState(null, '', `${base}/d/${data.id}`);
   }
   this.setAttribute('room', data.id);
  } catch (err) {
   this.rescueCreating = false;
   this.connectTimedOut = true;
   this.connectError = String(err?.message || 'Kunde inte nå servern för att skapa en ny Deck.');
   this.render();
  }
 }

 emitActivity() {
  this.dispatchEvent(
   new CustomEvent('studio-activity', {
    bubbles: true,
    composed: true,
    detail: {sourceTool: 'deck', sourceRoomId: this.roomId}
   })
  );
 }

 get officeFallback() {
  return this.getAttribute('office-name') || '';
 }

 get deckContext() {
  return getDeckContext(this.doc, this.officeFallback);
 }

 tok(val, slide = null, idx = 0) {
  const total = (this.doc?.slides ?? []).length || 1;
  let out = resolveDeckTokens(val, this.doc, {
   fallbackOfficeName: this.officeFallback,
   slideNumber: idx + 1,
   slideTotal: total,
   sectionName: slide?.sectionGroup || ''
  });
  if (
   typeof out === 'string' &&
   (out.includes('{{') ||
    out.includes('[[ref:') ||
    /@(?:konst|const|offices|kontor)\b/i.test(out) ||
    /@(?:hh:mm(?::ss)?|tid|klocka|clock|time|datum|vecka)(?![A-Za-z0-9ÅÄÖåäö_:-])/i.test(out) ||
    /@[A-Za-zÅÄÖåäö_][A-Za-z0-9ÅÄÖåäö_.-]*\./i.test(out))
  ) {
   const uncached = [];
   const ctx = this.deckContext;
   const frozenNow = ctx?.frozenAt ? new Date(`${ctx.frozenValues?.nowIso || toIsoDateStockholm(new Date())}T12:00:00Z`) : undefined;
   const syncCtx = {constants: this._graphCatalog?.constants, ...(frozenNow ? {now: frozenNow} : {})};
   const tokenRe =
    /\{\{[\s\S]*?\}\}|\[\[ref:(?:ark|konst|const|entra):[^\]]+\]\](?:\.[A-Za-zÅÄÖåäö0-9_.-]+)?|@(?:konst|const)\.[a-zA-ZåäöÅÄÖ_][a-zA-Z0-9åäöÅÄÖ_.:-]*|(?:^|(?<=[^A-Za-z0-9ÅÄÖåäö_.]))@(?:(?:hh:mm(?::ss)?|tid|klocka|clock|time|datum|vecka)(?![A-Za-z0-9ÅÄÖåäö_:-])|(?:offices|kontor)(?:\.[A-Za-zÅÄÖåäö0-9_.-]+)*|[A-Za-zÅÄÖåäö_][A-Za-z0-9ÅÄÖåäö_.-]*\.(?:KC|CS|team|reports|directReports|medarbetare|manager|chef|office|kontor|email|mail|epost|upn|role|roll|title|jobTitle|department|dept|avdelning|name|displayName|namn|handle))/gi;
   out = out.replace(tokenRe, match => {
    if (
     (match.startsWith('{{') && match.endsWith('}}')) ||
     /^@(?:hh:mm(?::ss)?|tid|klocka|clock|time|datum|vecka)$/i.test(match) ||
     /^@(?:konst|const)\./i.test(match) ||
     /^\[\[ref:(?:konst|const):/i.test(match)
    ) {
     const syncRes = evaluateSyncMathOrBuiltin(match, syncCtx);
     if (syncRes?.matched && syncRes.display !== undefined) return String(syncRes.display);
    }
    if (this.graphResolved.has(match)) return this.graphResolved.get(match);
    if (
     match.startsWith('[[ref:') ||
     /^@(?:konst|const|offices|kontor)\b/i.test(match) ||
     match.startsWith('@') ||
     /\[\[ref:|ref:(?:ark|konst|const|entra):|Ark@|@?(?:konst|const)\.|@[A-Za-zÅÄÖåäö_]|\b(?:count|antal|filter|filtrera|sum|summa|avg|average|medel|min|max|first|första|join|sammanfoga|round|avrunda)\s*\(/i.test(
      match
     )
    ) {
     uncached.push(match);
    }
    return match;
   });
   if (uncached.length) void this.resolveGraphTokensAsync(uncached);
  }
  return out;
 }

 renderChromeTokens(val, slide = null, idx = 0) {
  const str = String(val ?? '');
  if (!str) return '';
  if (this.deckContext?.frozenAt) return esc(this.tok(str, slide, idx));
  const liveTokRe =
   /\{\{[\s\S]*?\}\}|\[\[ref:(?:konst|const):[^\]]+\]\]|@(?:konst|const)\.[a-zA-ZåäöÅÄÖ_][a-zA-Z0-9åäöÅÄÖ_.:-]*|(?:^|(?<=[^A-Za-z0-9ÅÄÖåäö_.]))@(?:hh:mm(?::ss)?|tid|klocka|clock|time|datum|vecka)(?![A-Za-z0-9ÅÄÖåäö_:-])/gi;
  let out = '';
  let lastIdx = 0;
  for (const m of str.matchAll(liveTokRe)) {
   const full = m[0];
   const mIdx = m.index ?? 0;
   if (mIdx > lastIdx) out += esc(this.tok(str.slice(lastIdx, mIdx), slide, idx));
   const cadence = getLiveClockCadence(full);
   if (cadence) {
    const inner = full.startsWith('{{') && full.endsWith('}}') ? full.slice(2, -2).trim() : full;
    const hit = resolveBuiltinConst(inner);
    const liveKey = full.startsWith('{{') ? inner : hit?.key || inner;
    out += `<span class="c-chip c-chip-clock c-live-tok" data-live-clock="${esc(cadence)}" data-live-key="${esc(liveKey)}"><span class="c-chip-lbl">${esc(this.tok(full, slide, idx))}</span></span>`;
   } else {
    out += esc(this.tok(full, slide, idx));
   }
   lastIdx = mIdx + full.length;
  }
  if (lastIdx < str.length) out += esc(this.tok(str.slice(lastIdx), slide, idx));
  return out;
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

 collectParticipants() {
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
  return [...map.values()];
 }

 getRoomContextValue() {
  const peerList = Array.isArray(this.rt?.peers) ? this.rt.peers : [...(this.rt?.peers?.values?.() || [])];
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
  for (const p of peerList) addOnline(p);
  const onlineCount = Math.max(1, onlineIds.size || peerList.length + (this.me ? 1 : 0));
  return {
   doc: this.doc,
   actorId: this.me?.id || this.me?.userId || this.me?.name || '',
   actor: this.me || null,
   onlineCount,
   onlineParticipants: [...onlineMap.values()],
   participants: this.collectParticipants(),
   roomUrl: this.getShareJoinUrl?.() || ''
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
    return this.op({type: 'deck.timer', timer: {endsAt: now + ms, durationMs: ms, ...(lbl ? {label: lbl} : {})}});
   }
   if (act.action === 'start') {
    const ms = curRem > 0 ? curRem : Number(act.durationMs) || 300_000;
    return this.op({type: 'deck.timer', timer: {endsAt: now + ms, durationMs: ms}});
   }
   if (act.action === 'pause' || act.action === 'reset') {
    return this.op({type: 'deck.timer', timer: null});
   }
   if (act.action === 'add') {
    const delta = Number(act.deltaMs) || 60_000;
    const nextRem = Math.max(1000, curRem + delta);
    const dur = Math.max(Number(cur?.durationMs) || 0, nextRem);
    return this.op({type: 'deck.timer', timer: {endsAt: now + nextRem, durationMs: dur}});
   }
   return;
  }
  const roomCtx = this.getRoomContextValue();
  const op = buildWidgetUpdateOp(act, roomCtx);
  if (!op) return;
  return this.op(op);
 }

 rich(val, slide = null, idx = 0) {
  this.ensureGraphCatalog();
  const str = String(val ?? '');
  if (str.includes('[[') || str.includes('{{') || str.includes('@')) {
   this.tok(str, slide, idx);
  }
  return renderRichConceptHtml(str, {
   resolveToken: t => this.tok(t, slide, idx),
   graphResolved: this.graphResolved,
   catalog: this._graphCatalog,
   getWidgetState: id => this.getWidgetStateValue(id),
   getRoomTimer: id => this.getRoomTimerValue(id),
   getRoomContext: () => this.getRoomContextValue()
  });
 }

 resolveUpcomingDisplay(slide) {
  const b = slide?.dataBinding;
  if (!b) return [];
  const byUid = new Map();
  for (const it of b.cachedItems ?? []) byUid.set(it.uid, it);
  for (const it of b.manualItems ?? []) byUid.set(it.uid, it);
  const selected = (b.selectedUids ?? []).map(uid => byUid.get(uid)).filter(Boolean);
  const list = selected.length ? selected : (b.manualItems ?? []);
  return [...list].sort((a, x) => String(a.date || '9999').localeCompare(String(x.date || '9999')));
 }

 makeSnapshot() {
  return structuredClone({
   title: this.doc.title,
   theme: this.doc.theme,
   master: this.doc.master,
   context: this.doc.context,
   slides: this.doc.slides,
   activeSlideId: this.doc.activeSlideId
  });
 }

 async op(op, {skipHistory = false} = {}) {
  if (!this.doc) return;
  this.emitActivity();
  let nextOp = op;
  const nonUndoable = ['slide.goto', 'slide.step', 'reaction.send', 'qa.add', 'qa.resolve', 'qa.delete', 'deck.restore', 'widget.update'];
  if (!skipHistory && !nonUndoable.includes(op.type)) {
   this.pushDeckSnapshotUndo(op.type, this.makeSnapshot());
  }
  if (op.type === 'slide.add' && !op.slideId && !op.slide?.id) {
   const slideId = `s_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
   nextOp = {...op, slideId, slide: {...(op.slide || {}), id: slideId}};
  }
  if (nextOp.type === 'slide.goto' || nextOp.type === 'slide.add' || nextOp.type === 'slide.delete') {
   this.localSlideId = nextOp.slideId ?? nextOp.slide?.id ?? this.doc.activeSlideId;
  }
  if (!this.rt) {
   const res = applyDeckOp(this.doc, nextOp, this.me || {id: 'local', role: 'admin'});
   if (res.ok) {
    this.doc = res.state;
    const activeEl = this.root?.activeElement;
    const activeCe = activeEl?.isContentEditable ? activeEl : activeEl?.closest?.(EDITABLE_CE_SEL);
    if (nextOp.type === 'widget.update' && activeCe) {
     syncLiveWidgetChipsInPlace(activeCe, {
      catalog: this._graphCatalog,
      getWidgetState: id => this.getWidgetStateValue(id),
      getRoomTimer: id => this.getRoomTimerValue(id),
      getRoomContext: () => this.getRoomContextValue()
     });
     this._liveTicker?.refresh?.();
    } else {
     this.render();
    }
   }
   return res;
  }
  const res = await this.rt?.op?.(nextOp);
  if (!this.rt?.flushNow && this.saveState === 'saved') {
   this.saveState = 'dirty';
   this.updateSaveUi();
  }
  return res;
 }

 updateSaveUi() {
  this.docBar?.sync();
  if (!this.presenting && this.doc) syncIdleFooter(this.shell, this, 'deck');
  const btn = this.shell?.querySelector('[data-act="save"]');
  if (!btn) return;
  const ui = describeSaveState(this.saveState);
  btn.dataset.saveState = this.saveState || 'saved';
  btn.title = ui.title;
  const span = btn.querySelector('span');
  if (span) span.textContent = ui.label;
 }

 async saveNow() {
  if (!this.rt) return false;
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

 async undo() {
  if (!this.canInteractiveEdit || !this.history.canUndo()) return false;
  return await this.history.undo();
 }

 async redo() {
  if (!this.canInteractiveEdit || !this.history.canRedo()) return false;
  return await this.history.redo();
 }

 get currentSlideId() {
  if (!this.doc?.slides?.length) return null;
  if (this.perms.navMode === 'follow' && !this.isAdmin) return this.doc.activeSlideId;
  if (this.localSlideId && this.doc.slides.some(s => s.id === this.localSlideId)) return this.localSlideId;
  return this.doc.activeSlideId || this.doc.slides[0].id;
 }

 getRevealTotal(slide) {
  if (!slide || slide.revealMode === 'all') return 0;
  if (slide.layout === 'bullets') {
   return String(slide.body || '')
    .split('\n')
    .filter(l => l.trim()).length;
  }
  if (slide.layout === 'toc') {
   return computeAutoToc(this.doc, {
    tocSlideId: slide.id,
    fallbackOfficeName: this.officeFallback
   }).items.length;
  }
  if (slide.layout === 'upcoming') return this.resolveUpcomingDisplay(slide).length;
  if (slide.layout === 'kpi-digest') {
   const bulletCount = String(slide.body || '')
    .split('\n')
    .filter(l => l.trim()).length;
   return (slide.kpis?.length || 0) + bulletCount;
  }
  if (slide.layout === 'spotlight') return slide.spotlight?.facts?.length || 1;
  if (slide.layout === 'split') return 2;
  if (slide.layout === 'title') return slide.subtitle ? 1 : 0;
  if (slide.layout === 'quote') return 1;
  return 0;
 }

 stepReveal(delta) {
  const slide = this.doc?.slides?.find(s => s.id === this.currentSlideId);
  if (!slide || slide.revealMode === 'all') return false;
  const total = this.getRevealTotal(slide);
  const cur = slide.revealStep ?? 0;
  const next = Math.max(0, Math.min(total, cur + delta));
  if (next === cur) return false;
  this.op({type: 'slide.step', slideId: slide.id, step: next});
  return true;
 }

 stepForward() {
  if (this.stepReveal(1)) return;
  this.stepSlide(1);
 }

 stepSlide(delta) {
  if (!this.doc?.slides?.length) return;
  if (this.perms.navMode === 'follow' && !this.isAdmin) return;
  const idx = this.doc.slides.findIndex(s => s.id === this.currentSlideId);
  const next = this.doc.slides[Math.max(0, Math.min(this.doc.slides.length - 1, idx + delta))];
  if (!next || next.id === this.currentSlideId) return;
  this.selectedBlockIds = new Set();
  this.activeFreeBlockId = null;
  this._embedPickerSlideId = null;
  this._pendingFocusStageMain = true;
  if (this.isAdmin) this.op({type: 'slide.goto', slideId: next.id});
  else {
   this.localSlideId = next.id;
   this.render();
  }
  saveViewState(this.roomId, {localSlideId: next.id});
 }

 handleKeyDown(e) {
  if (isEventInsideSuiteModal(e)) return;
  const path = e.composedPath?.() ?? [e.target];
  const inRoot = path.includes(this) || Boolean(this.root?.contains?.(this.root?.activeElement));
  const isPresentingEscape = e.key === 'Escape' && this.presenting;
  const isRootModalEscape = e.key === 'Escape' && Boolean(this.modalKind && this.root?.querySelector?.('.deck-modal-bg, .deck-master-drawer, [role="dialog"]'));
  if (!inRoot && !isPresentingEscape && !isRootModalEscape) return;

  if ((e.ctrlKey || e.metaKey) && e.altKey && !e.shiftKey && e.key.toLowerCase() === 'v') {
   if (inRoot || this.presenting) {
    e.preventDefault();
    e.stopPropagation();
    this.openClipboardHistory();
    return;
   }
  }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
   e.preventDefault();
   void this.saveNow();
   return;
  }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
   if (inRoot || this.presenting) {
    e.preventDefault();
    e.stopPropagation();
    this.openSearch();
    return;
   }
  }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
   if (inRoot || this.presenting) {
    e.preventDefault();
    e.stopPropagation();
    this.openFinder();
    return;
   }
  }
  if (e.key === 'Escape') {
   const rootActive = this.root?.activeElement;
   const activeEditableEl = rootActive && this.isEditableElement(rootActive) ? rootActive : null;
   const action = resolveDeckEscapeAction({
    hasSuiteModal: false,
    hasRefPopover: Boolean(this.root?.querySelector?.('.suite-ref-popover')),
    modalKind: this.modalKind,
    themePopOpen: this.themePopOpen,
    embedPickerOpen: Boolean(this._embedPickerSlideId),
    activeEditable: Boolean(activeEditableEl),
    selectedBlockCount: this.selectedBlockIds.size,
    hasActiveFreeBlock: Boolean(this.activeFreeBlockId),
    selectedThumbCount: this.selectedIds.size,
    hasInsertTool: Boolean(this.insertTool),
    presenting: this.presenting
   });
   if (action === 'ref-popover') return;
   if (action === 'close-modal') {
    e.preventDefault();
    e.stopPropagation();
    this.modalKind = null;
    this.themePopOpen = false;
    this._embedPickerSlideId = null;
    this.render();
    this.focusStageMain();
    return;
   }
   if (action === 'blur-editable' && activeEditableEl) {
    e.preventDefault();
    e.stopPropagation();
    const ed = activeEditableEl.isContentEditable ? activeEditableEl : activeEditableEl.closest?.(EDITABLE_CE_SEL) || activeEditableEl;
    this.commitEditableAndKeepSelected(ed);
    return;
   }
   if (action === 'clear-selection') {
    e.preventDefault();
    e.stopPropagation();
    this.selectedBlockIds = new Set();
    this.activeFreeBlockId = null;
    this.selectedIds = new Set();
    this.insertTool = null;
    this.render();
    this.focusStageMain();
    return;
   }
   if (action === 'exit-present') {
    e.preventDefault();
    e.stopPropagation();
    this.presenting = false;
    this.render();
    return;
   }
  }
  const activeEl = path[0];
  if (this.isEditableElement(activeEl) || this.isEditableElement(this.root?.activeElement)) return;
  if (this.root.querySelector('.suite-ref-popover')) return;
  if (!this.presenting && !this.modalKind && !inRoot) return;
  if (!this.presenting && !this.modalKind && path.some(el => el instanceof Element && el !== this && /^EMERGENS-/.test(el.tagName))) return;

  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
   e.preventDefault();
   this.undo();
   return;
  }
  if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey))) {
   e.preventDefault();
   this.redo();
   return;
  }

  if (this.modalKind) return;

  if (e.key === '?' && !e.ctrlKey && !e.metaKey && !e.altKey && !this.themePopOpen && !this._embedPickerSlideId) {
   if (this.root?.querySelector?.('.suite-shortcuts-backdrop, .suite-context-menu')) return;
   e.preventDefault();
   e.stopPropagation();
   openShortcutsModal(this.root, {tool: 'deck'});
   return;
  }

  if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'c') {
   const selText = this.root?.getSelection?.()?.toString?.() || globalThis.getSelection?.()?.toString?.() || '';
   if (!selText.trim() && isToolElementActiveForClipboard(this, e)) {
    this.handleCopyEvent(null);
    return;
   }
  }

  if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'd' && this.canInteractiveEdit && this.getSelectedFreeBlockIds().length > 0) {
   e.preventDefault();
   e.stopPropagation();
   void this.duplicateSelectedFreeBlocks();
   return;
  }

  if ((e.key === 'Delete' || e.key === 'Backspace') && this.canInteractiveEdit && this.getSelectedFreeBlockIds().length > 0) {
   e.preventDefault();
   e.stopPropagation();
   void this.deleteSelectedFreeBlocks();
   return;
  }

  if (e.key === 'Enter' && this.canInteractiveEdit && this.selectedBlockIds.size > 0) {
   if (this.focusFirstSelectedEditable()) {
    e.preventDefault();
    e.stopPropagation();
    return;
   }
  }

  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key) && this.canInteractiveEdit && this.selectedBlockIds.size > 0) {
   e.preventDefault();
   e.stopPropagation();
   void this.nudgeSelectedBlocks(e.key, e.shiftKey ? 10 : 1);
   return;
  }

  if (this.presenting && (e.key === ' ' || e.code === 'Space')) {
   e.preventDefault();
   this.stepForward();
   return;
  }

  // Pil upp/ner = bläddra mellan objekt; Pil höger/vänster = byta slide
  if (e.key === 'ArrowDown') {
   e.preventDefault();
   this.stepReveal(1);
  } else if (e.key === 'ArrowUp') {
   e.preventDefault();
   this.stepReveal(-1);
  } else if (e.key === 'ArrowRight' || e.key === 'PageDown') {
   e.preventDefault();
   this.stepSlide(1);
  } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
   e.preventDefault();
   this.stepSlide(-1);
  } else if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey && !this.presenting && !this.modalKind && this.canAdd) {
   e.preventDefault();
   this.modalKind = 'slash';
   this.slashQuery = '';
   this.render();
  }
 }

 checkNewReactions() {
  if (this.canInteractiveEdit && !this.presenting) {
   for (const r of Array.isArray(this.doc?.reactions) ? this.doc.reactions : []) {
    this.lastRxIds.add(r.id);
   }
   return;
  }
  const floats = this.shell?.querySelector('.deck-floats');
  for (const r of Array.isArray(this.doc?.reactions) ? this.doc.reactions : []) {
   if (this.lastRxIds.has(r.id)) continue;
   this.lastRxIds.add(r.id);
   if (floats) {
    const el = document.createElement('span');
    el.className = 'deck-float';
    el.textContent = r.emoji;
    el.style.left = `${15 + Math.random() * 70}%`;
    floats.append(el);
    setTimeout(() => el.remove(), 2200);
   }
  }
 }

 updateTimerChip() {
  const chip = this.shell?.querySelector('[data-deck-timer]');
  if (!chip || !this.doc) return;
  if (!this.doc.timer?.endsAt) {
   chip.hidden = true;
   return;
  }
  const left = Math.max(0, this.doc.timer.endsAt - Date.now());
  chip.hidden = false;
  chip.textContent = left > 0 ? `⏱ ${formatTimerMs(left)}` : '⏱ Tiden är ute!';
 }

 blockAttrs(slide, key) {
  const off = slide?.offsets?.[key] ?? {x: 0, y: 0};
  const sz = slide?.sizes?.[key] ?? null;
  const isSelected = this.selectedBlockIds.has(`block:${key}`);
  const cls = `deck-block ${this.canInteractiveEdit ? 'can-drag' : ''}${sz ? ' is-resized' : ''}${isSelected ? ' is-selected' : ''}`;
  const transforms = [];
  if (off.x || off.y) transforms.push(`translate(${off.x}px, ${off.y}px)`);
  if (sz?.scale && Math.abs(sz.scale - 1) > 0.005) transforms.push(`scale(${sz.scale})`);
  const styles = [];
  if (transforms.length) styles.push(`transform:${transforms.join(' ')}`);
  if (sz?.w) styles.push(`width:${sz.w}px;max-width:100%`);
  if (sz?.h) styles.push(`min-height:${sz.h}px`);
  return `class="${cls}" data-drag-block="${key}"${styles.length ? ` style="${styles.join(';')}"` : ''}`;
 }

 blockResizeHandleHtml(key) {
  return this.canInteractiveEdit
   ? `<div class="deck-obj-resize" data-block-resize="${esc(key)}" title="Dra för att ändra storlek (dubbelklick = återställ)"></div>`
   : '';
 }

 gripHtml(key) {
  return this.canInteractiveEdit ? `<span class="deck-drag-grip" data-grip="${key}" title="Dra för att flytta blocket live" aria-hidden="true">⋮⋮</span>` : '';
 }

 objFxBtn(slide, key) {
  if (!this.canInteractiveEdit) return '';
  const cur = slide?.blockEffects?.[key];
  const label = cur ? `✨ ${REVEAL_LABELS[cur] ?? cur}` : '✨ Effekt';
  return `<button type="button" class="deck-obj-fx-btn" data-obj-fx="${esc(key)}" title="Byt innehållseffekt för just detta objekt">${esc(label)}</button>`;
 }

 inlineAttrs(field, placeholder = '', rawValue = null) {
  const ph = placeholder ? ` data-placeholder="${esc(placeholder)}"` : '';
  const raw = rawValue !== null ? ` data-raw-value="${esc(rawValue)}"` : '';
  return this.canInteractiveEdit ? `contenteditable="true" data-inline-field="${field}"${ph}${raw} title="Klicka för att redigera direkt"` : '';
 }

 async syncUpcomingEvents(slide) {
  if (!slide || slide.layout !== 'upcoming' || this.upcomingSyncing) return;
  const ctx = this.deckContext;
  const b = slide.dataBinding || {};
  const from = ctx.meetingDate || toIsoDateStockholm(new Date());
  const d = new Date(`${from}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + (b.horizonDays || 60));
  const to = d.toISOString().slice(0, 10);
  const sourceKey = encodeURIComponent(b.source || getHostAdapter().eventsSourceKey || 'upcoming_events');
  const url = `${this.apiBase}/api/data-sources/${sourceKey}?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}&include_outlook=${b.includeOutlook !== false ? '1' : '0'}`;
  this.upcomingSyncing = true;
  this.upcomingStatus = null;
  this.render();
  try {
   const res = await fetch(url, {
    headers: {Accept: 'application/json'},
    credentials: 'same-origin'
   });
   if (!res.ok) throw new Error(`HTTP ${res.status}`);
   const data = await res.json();
   const items = Array.isArray(data?.items) ? data.items : [];
   const hadPrevSelection = (b.selectedUids?.length ?? 0) > 0 || Boolean(b.lastSyncedAt);
   const prevSet = new Set(b.selectedUids ?? []);
   const nextSelected = hadPrevSelection
    ? items
       .filter(it => prevSet.has(it.uid))
       .map(it => it.uid)
       .concat((b.manualItems ?? []).map(m => m.uid).filter(uid => prevSet.has(uid)))
    : items.filter(it => it.defaultSelected !== false).map(it => it.uid);
   const uniqueSelected = [...new Set(nextSelected)];
   this.upcomingSyncing = false;
   this.upcomingStatus = `${items.length} händelser hämtade`;
   await this.op({
    type: 'slide.update',
    slideId: slide.id,
    patch: {
     dataBinding: {
      ...b,
      cachedItems: items,
      selectedUids: uniqueSelected,
      lastSyncedAt: new Date().toISOString()
     }
    }
   });
  } catch (err) {
   this.upcomingSyncing = false;
   this.upcomingStatus = `Kunde inte synka C3 (${err?.message || 'offline'}) — använd "+ Lägg till egen rad".`;
   this.render();
  }
 }

 getShareJoinUrl() {
  return resolveShareInfo({
   roomId: this.roomId,
   tool: 'deck',
   server: this.server,
   shareUrl: this.getAttribute('share-url') || '',
   code: this.getAttribute('room-code') || ''
  }).joinUrl;
 }

 slideToTransferItem(slide) {
  if (!slide) return null;
  const lines =
   slide.layout === 'split'
    ? [
       slide.leftTitle ? `${slide.leftTitle}: ${slide.leftBody || ''}` : slide.leftBody,
       slide.rightTitle ? `${slide.rightTitle}: ${slide.rightBody || ''}` : slide.rightBody
      ]
    : String(slide.body || slide.subtitle || '')
       .split(/\r?\n/)
       .map(l => l.replace(/^\s*[-*•]\s*/, '').trim());
  return {
   kind: slide.layout === 'title' ? 'heading' : slide.layout === 'quote' ? 'quote' : 'bullets',
   title: slide.title || 'Slide',
   items: lines.filter(Boolean),
   color: slide.accent || '#a5d8ff',
   sourceTool: 'deck',
   sourceRoomId: this.roomId,
   sourceEntityId: slide.id
  };
 }

 sendSlidesTo(targetTool, targetSlides) {
  const items = (targetSlides || []).map(s => this.slideToTransferItem(s)).filter(Boolean);
  if (!items.length) return;
  this.dispatchEvent(
   new CustomEvent('studio-transfer', {
    bubbles: true,
    composed: true,
    detail: {
     sourceTool: 'deck',
     sourceRoomId: this.roomId,
     sourceLabel: items.length === 1 ? items[0].title : `${items.length} slides`,
     targetTool: targetTool || undefined,
     items,
     supportsLiveLink: true
    }
   })
  );
 }

 revealClass(slide, index, blockKey = '') {
  const objFx = blockKey ? slide?.blockEffects?.[blockKey] : null;
  const effectiveMode = objFx || slide?.revealMode || 'all';
  if (!slide || effectiveMode === 'all') return '';
  const step = slide.revealStep ?? 0;
  if (index > step) return 'reveal-hidden';
  const entering = slide.id === this._prevRevealSlideId && index > this._prevRevealStep && index <= step;
  return entering ? `reveal-shown reveal-entering mode-${effectiveMode}` : 'reveal-shown';
 }

 renderSlideBody(slide, curIdx = 0) {
  const resolvedSub = this.tok(slide.subtitle || '', slide, curIdx);
  const titleHtml = `<div ${this.blockAttrs(slide, 'title')}>${this.gripHtml('title')}${this.objFxBtn(slide, 'title')}${this.blockResizeHandleHtml('title')}<h1 ${this.inlineAttrs('title', 'Rubrik…', slide.title)}>${this.rich(slide.title, slide, curIdx)}</h1></div>`;
  const subHtml =
   resolvedSub || this.canInteractiveEdit
    ? `<div ${this.blockAttrs(slide, 'subtitle')}><div class="${this.revealClass(slide, 1, 'subtitle')}">${this.gripHtml('subtitle')}${this.objFxBtn(slide, 'subtitle')}${this.blockResizeHandleHtml('subtitle')}<p class="sub" ${this.inlineAttrs('subtitle', 'Klicka för att lägga till underrubrik…', slide.subtitle || '')}>${this.rich(slide.subtitle || '', slide, curIdx)}</p></div></div>`
    : '';

  if (slide.layout === 'title') {
   return `${titleHtml}${subHtml}`;
  }
  if (slide.layout === 'toc') {
   const toc = computeAutoToc(this.doc, {
    tocSlideId: slide.id,
    fallbackOfficeName: this.officeFallback
   });
   return `${titleHtml}${slide.subtitle ? subHtml : ''}
    <div ${this.blockAttrs(slide, 'body')}>
     ${this.gripHtml('body')}${this.objFxBtn(slide, 'body')}${this.blockResizeHandleHtml('body')}
     <div class="deck-toc-meta"><span>${toc.items.length} punkter</span>${toc.totalMinutes > 0 ? `<span class="deck-pill">⏱ ~${toc.totalMinutes} min</span>` : ''}</div>
     ${
      toc.items.length
       ? `<ol class="deck-toc-list">${toc.items
          .map(item => {
           const editingToc = this.canInteractiveEdit && !this.presenting;
           const rowIdx = toc.items.indexOf(item);
           const titleBody = editingToc
            ? `<div class="deck-toc-jump">
                <span class="deck-toc-num">${item.isDone ? '✓' : item.number}</span>
                <span class="deck-toc-title" contenteditable="plaintext-only" data-toc-edit-slide="${esc(item.slideId)}" data-raw-value="${esc(item.title)}" title="Klicka för att byta titel i agendan">${esc(item.title)}</span>
                <span class="deck-toc-right">
                 ${item.ownerName ? `<span class="deck-toc-owner">${esc(item.ownerName)}</span>` : ''}
                 ${item.estimatedMinutes ? `<span class="deck-toc-min">${item.estimatedMinutes} min</span>` : ''}
                </span>
               </div>
               <button type="button" class="deck-btn sm" data-toc-jump="${esc(item.slideId)}" title="Gå till slide">↗</button>`
            : `<button type="button" class="deck-toc-jump" data-toc-jump="${esc(item.slideId)}">
                <span class="deck-toc-num">${item.isDone ? '✓' : item.number}</span>
                <span class="deck-toc-title">${esc(item.title)}${item.slideCount > 1 ? ` <small class="deck-toc-grp">(${item.slideCount} slides)</small>` : ''}</span>
                <span class="deck-toc-right">
                 ${item.ownerName ? `<span class="deck-toc-owner">${esc(item.ownerName)}</span>` : ''}
                 ${item.estimatedMinutes ? `<span class="deck-toc-min">${item.estimatedMinutes} min</span>` : ''}
                </span>
               </button>`;
           return `<li class="deck-toc-row ${item.isDone ? 'is-done' : ''} ${this.revealClass(slide, rowIdx + 1, 'body')}">
            ${titleBody}
            ${editingToc ? `<button type="button" class="deck-btn sm deck-toc-eye" data-toc-hide="${esc(item.slideId)}" title="Dölj från agendan">👁</button>` : ''}
           </li>`;
          })
          .join('')}</ol>`
       : `<p class="deck-empty-hint">Lägg till innehållsslides så byggs agendan automatiskt här.</p>`
     }
    </div>`;
  }
  if (slide.layout === 'upcoming') {
   const b = slide.dataBinding || {};
   const items = this.resolveUpcomingDisplay(slide);
   const style = b.viewStyle || 'timeline';
   const ov = b.customOverrides || {};
   const dense = items.length >= 5 ? 'is-dense' : '';
   return `${titleHtml}${slide.subtitle ? subHtml : ''}
    ${
     this.canInteractiveEdit
      ? `<div class="deck-smart-actions">
         <button type="button" class="deck-btn sm primary" data-act="open-upcoming">✨ Välj händelser (${items.length})</button>
         <button type="button" class="deck-btn sm" data-act="sync-upcoming" ${this.upcomingSyncing ? 'disabled' : ''}>${this.upcomingSyncing ? 'Synkar…' : '↻ Synka C3/Outlook'}</button>
         ${b.lastSyncedAt ? `<span class="deck-smart-meta">Synkad ${esc(b.lastSyncedAt.slice(11, 16))}</span>` : ''}
        </div>`
      : ''
    }
    <div ${this.blockAttrs(slide, 'body')}>
     ${this.gripHtml('body')}${this.objFxBtn(slide, 'body')}${this.blockResizeHandleHtml('body')}
     ${
      items.length
       ? `<div class="deck-upcoming mode-${esc(style)} ${dense}">${items
          .map((it, idx) => {
           const note = ov[it.uid]?.note || '';
           const displayTitle = ov[it.uid]?.titleOverride || it.title;
           const srcLabel = EVENT_SOURCE_LABELS[it.source] ?? it.source;
           return `<div class="deck-up-item ${this.revealClass(slide, idx + 1, 'body')}">
            <div class="deck-up-date">${esc(it.date || 'Löpande')}${it.time ? ` <small>${esc(it.time)}</small>` : ''}</div>
            <div class="deck-up-main">
             <div class="deck-up-top"><strong>${esc(displayTitle)}</strong><span class="deck-up-src">${esc(srcLabel)}</span></div>
             ${it.location ? `<div class="deck-up-loc">${esc(it.location)}</div>` : ''}
             ${note || it.subtitle ? `<div class="deck-up-note">${esc(note || it.subtitle)}</div>` : ''}
             ${it.signupDeadline || it.rsvpSummary?.yes ? `<div class="deck-up-badges">${it.signupDeadline ? `<span>Sista anmälan ${esc(it.signupDeadline)}</span>` : ''}${it.rsvpSummary?.yes ? `<span>${it.rsvpSummary.yes} anmälda</span>` : ''}</div>` : ''}
            </div>
            ${this.canInteractiveEdit ? `<button type="button" class="deck-btn sm deck-up-spot" data-lift-uid="${esc(it.uid)}" title="Skapa en Spotlight-slide om denna händelse">★ Spotlight</button>` : ''}
           </div>`;
          })
          .join('')}</div>`
       : `<div class="deck-empty-hint">Klicka <strong>✨ Välj händelser</strong> eller <strong>↻ Synka C3/Outlook</strong> för att hämta kommande aktiviteter.</div>`
     }
     ${b.routineFooter || b.promptFooter ? `<div class="deck-up-foot">${b.routineFooter ? `<span>${esc(this.tok(b.routineFooter, slide, curIdx))}</span>` : ''}${b.promptFooter ? `<strong>${esc(b.promptFooter)}</strong>` : ''}</div>` : ''}
    </div>`;
  }
  if (slide.layout === 'spotlight') {
   const sp = slide.spotlight || {};
   const facts = sp.facts || [];
   const qrMarkup = sp.qrUrl ? qrSvg(sp.qrUrl, {size: 132, dark: '#0f172a', light: '#ffffff'}) : '';
   return `${titleHtml}${slide.subtitle ? subHtml : ''}
    <div class="deck-spotlight">
     <div class="deck-spot-left">
      ${sp.dateBadge ? `<span class="deck-spot-badge">${esc(this.tok(sp.dateBadge, slide, curIdx))}</span>` : ''}
      <div class="deck-spot-facts">
       ${facts.map((f, idx) => `<div class="deck-spot-fact ${this.revealClass(slide, idx + 1, 'body')}"><strong>${esc(f.label)}</strong><span>${esc(this.tok(f.value, slide, curIdx))}</span></div>`).join('')}
      </div>
     </div>
     ${qrMarkup ? `<div class="deck-spot-qr"><div class="deck-qr-box">${qrMarkup}</div><span>${esc(sp.qrLabel || 'Scanna för anmälan')}</span></div>` : ''}
    </div>`;
  }
  if (slide.layout === 'kpi-digest') {
   const kpis = slide.kpis || [];
   const lines = String(slide.body || '')
    .split('\n')
    .map(l => l.replace(/^\s*[-*•]\s*/, '').trim())
    .filter(Boolean);
   const kpiEditable = this.canInteractiveEdit && !this.presenting;
   return `${titleHtml}${slide.subtitle ? subHtml : ''}
    <div ${this.blockAttrs(slide, 'body')}>
     ${this.gripHtml('body')}${this.objFxBtn(slide, 'body')}${this.blockResizeHandleHtml('body')}
     ${
      kpis.length
       ? `<div class="deck-kpi-grid">${kpis
          .map((k, idx) => {
           const rawVal = String(k.value || '');
           const isLiveRef = rawVal.includes('{{') || rawVal.includes('[[ref:') || rawVal.includes('@');
           const originBadge = isLiveRef ? `⚡ Live-källa: ${k.source || 'Graph'}` : `✎ Källa: ${k.source || 'Ange ursprung…'}`;
           return `<div class="deck-kpi-card ${this.revealClass(slide, idx + 1, 'body')}">
            ${kpiEditable ? `<button type="button" class="deck-kpi-del" data-kpi-del="${idx}" title="Ta bort KPI-kort">×</button>` : ''}
            <div class="deck-kpi-val" ${kpiEditable ? `contenteditable="true" data-kpi-idx="${idx}" data-kpi-field="value" data-raw-value="${esc(rawVal)}" title="Klicka för att ändra siffra"` : ''}>${this.rich(rawVal, slide, curIdx)}</div>
            <div class="deck-kpi-lbl" ${kpiEditable ? `contenteditable="true" data-kpi-idx="${idx}" data-kpi-field="label" data-raw-value="${esc(k.label || '')}" title="Klicka för att ändra rubrik"` : ''}>${this.rich(k.label || '', slide, curIdx)}</div>
            <div class="deck-kpi-meta">
             <span ${kpiEditable ? `contenteditable="plaintext-only" data-kpi-idx="${idx}" data-kpi-field="delta" data-raw-value="${esc(k.delta || '')}" data-placeholder="Delta…" title="Klicka för att ändra delta"` : ''}>${esc(k.delta || '')}</span>
             <small class="deck-kpi-origin ${isLiveRef ? 'is-live' : ''}" ${kpiEditable && !isLiveRef ? `contenteditable="plaintext-only" data-kpi-idx="${idx}" data-kpi-field="source" data-raw-value="${esc(k.source || '')}" title="Klicka för att ange källa/ursprung"` : ''}>${kpiEditable && !isLiveRef ? esc(k.source || 'Manuell (klicka för källa)') : esc(originBadge)}</small>
            </div>
           </div>`;
          })
          .join('')}</div>`
       : ''
     }
     ${kpiEditable ? `<div style="margin-bottom:8px"><button type="button" class="deck-btn sm" data-kpi-add>+ Lägg till KPI-kort</button></div>` : ''}
     ${lines.length ? `<ul class="deck-bullets">${lines.map((l, idx) => `<li class="${this.revealClass(slide, kpis.length + idx + 1, 'body')}" ${this.canInteractiveEdit ? `contenteditable="true" data-inline-bullet="${idx}"` : ''}>${this.rich(l, slide, curIdx)}</li>`).join('')}</ul>` : ''}
    </div>`;
  }
  if (slide.layout === 'qa-live') {
   const qc = slide.qaConfig || {showQr: true};
   const openQa = (this.doc?.qa ?? []).filter(q => !q.resolved).slice(-6);
   const joinUrl = this.getShareJoinUrl();
   const qrMarkup = qc.showQr !== false && joinUrl ? qrSvg(joinUrl, {size: 148, dark: '#0f172a', light: '#ffffff'}) : '';
   return `${titleHtml}${slide.subtitle ? subHtml : ''}
    <div class="deck-qa-stage">
     <div class="deck-qa-stage-left">
      ${qrMarkup ? `<div class="deck-qr-box">${qrMarkup}</div>` : ''}
      ${qc.subprompt ? `<p class="deck-qa-subprompt">${esc(this.tok(qc.subprompt, slide, curIdx))}</p>` : ''}
      <div class="deck-row">
       <button type="button" class="deck-btn sm primary" data-act="qa">+ Skicka fråga / tips</button>
       ${openQa.length ? `<button type="button" class="deck-btn sm" data-act="qa-to-notes">Spara till anteckningar ↗</button>` : ''}
      </div>
     </div>
     <div class="deck-qa-stage-feed">
      <strong>Inkommet live (${openQa.length})</strong>
      ${
       openQa.length
        ? openQa
           .map(
            q =>
             `<div class="deck-qa-card"><span>${esc(q.text)}</span><div class="deck-qa-card-meta"><small>${esc(q.authorName)}</small>${this.isAdmin ? `<button type="button" class="deck-btn sm" data-qa-resolve-inline="${esc(q.id)}">✓ Besvarad</button>` : ''}</div></div>`
           )
           .join('')
        : `<p class="deck-empty-hint">Inga frågor ännu — perfekt läge att fråga om något missats!</p>`
      }
     </div>
    </div>`;
  }
  if (slide.layout === 'split') {
   return `${titleHtml}
    <div class="deck-split">
     <div ${this.blockAttrs(slide, 'left')}><div class="deck-col ${this.revealClass(slide, 1, 'left')}">${this.gripHtml('left')}${this.objFxBtn(slide, 'left')}${this.blockResizeHandleHtml('left')}<h3 ${this.inlineAttrs('leftTitle', 'Vänster', slide.leftTitle || '')}>${this.rich(slide.leftTitle || '', slide, curIdx)}</h3><p ${this.inlineAttrs('leftBody', 'Klicka för att skriva…', slide.leftBody || '')}>${this.rich(slide.leftBody || '', slide, curIdx)}</p></div></div>
     <div ${this.blockAttrs(slide, 'right')}><div class="deck-col ${this.revealClass(slide, 2, 'right')}">${this.gripHtml('right')}${this.objFxBtn(slide, 'right')}${this.blockResizeHandleHtml('right')}<h3 ${this.inlineAttrs('rightTitle', 'Höger', slide.rightTitle || '')}>${this.rich(slide.rightTitle || '', slide, curIdx)}</h3><p ${this.inlineAttrs('rightBody', 'Klicka för att skriva…', slide.rightBody || '')}>${this.rich(slide.rightBody || '', slide, curIdx)}</p></div></div>
    </div>`;
  }
  if (slide.layout === 'quote') {
   return `${titleHtml}
    <div ${this.blockAttrs(slide, 'quote')}><blockquote class="deck-quote ${this.revealClass(slide, 1, 'quote')}">${this.gripHtml('quote')}${this.objFxBtn(slide, 'quote')}${this.blockResizeHandleHtml('quote')}<span ${this.inlineAttrs('body', 'Skriv ett citat eller en fråga…', slide.body || '')}>${this.rich(slide.body || '', slide, curIdx)}</span><div class="deck-quote-author">— <span ${this.inlineAttrs('quoteAuthor', 'Avsändare', slide.quoteAuthor || '')}>${this.rich(slide.quoteAuthor || '', slide, curIdx)}</span></div></blockquote></div>`;
  }
  if (slide.layout === 'embed') {
   return `${titleHtml}<div class="deck-embed-frame" data-embed-mount="${esc(slide.id)}"></div>`;
  }
  if (slide.layout === 'source-view') {
   const b = slide.sourceBinding;
   if (!b?.sourceId) {
    return `${titleHtml}${slide.subtitle ? subHtml : ''}<div class="deck-empty-hint">Klicka på Redigera för att koppla denna slide till en vy i Concept | Source.</div>`;
   }
   const isSnapshot = b.mode === 'snapshot';
   const viewId = b.viewId || 'v_approved';
   const cacheKey = `${b.sourceId}:${viewId}:${b.limit || 12}`;
   const cached = isSnapshot ? null : this.sourceViewCache.get(cacheKey);
   if (!isSnapshot && !cached) void this.fetchLiveSourceView(b);
   const items = isSnapshot ? b.snapshotItems || [] : cached?.items || [];
   const style = b.layout || 'gallery';
   const frozenDate = b.frozenAt ? new Date(b.frozenAt).toLocaleDateString('sv-SE') : '';
   const statusLabel = isSnapshot ? `❄ Fryst${frozenDate ? ` · ${frozenDate}` : ''}` : '🟢 Live från Source';
   const controls = this.canInteractiveEdit
    ? `<div class="deck-row">
       ${isSnapshot ? `<button type="button" class="deck-btn sm primary" data-source-unfreeze="${esc(slide.id)}">↻ Återgå till live</button>` : `<button type="button" class="deck-btn sm" data-source-freeze="${esc(slide.id)}">❄ Frys snapshot</button><button type="button" class="deck-btn sm" data-source-refresh="${esc(slide.id)}" title="Uppdatera nu">↻</button>`}
      </div>`
    : '';
   const bodyMarkup =
    !isSnapshot && !cached
     ? `<div class="deck-loading"><span class="deck-spinner"></span><span>Hämtar live-flöde från Source…</span></div>`
     : !isSnapshot && cached && !cached.ok
       ? `<div class="deck-empty-hint">${esc(cached.error || 'Kunde inte läsa Source-vyn.')}</div>`
       : !items.length
         ? `<div class="deck-empty-hint">Inga godkända objekt i denna Source-vy ännu.</div>`
         : style === 'list'
           ? `<div class="deck-source-list">${items
              .map((it, idx) => {
               const f = it.fields || {};
               const meta =
                it.kind === 'kpi'
                 ? [f.value !== undefined && f.value !== '' ? `${f.value}${f.unit ? ` ${f.unit}` : ''}` : '', f.trend].filter(Boolean).join(' · ')
                 : it.kind === 'event'
                   ? [f.date, f.location].filter(Boolean).join(' · ')
                   : it.kind === 'person'
                     ? [f.role, f.office].filter(Boolean).join(' · ')
                     : it.summary;
               return `<div class="deck-source-row ${this.revealClass(slide, idx + 1, 'body')}"><div><strong>${esc(it.title)}</strong>${meta ? `<div style="font-size:12px;color:var(--stage-muted)">${esc(meta)}</div>` : ''}</div>${it.category ? `<span class="deck-pill">${esc(it.category)}</span>` : ''}</div>`;
              })
              .join('')}</div>`
           : `<div class="deck-source-gallery">${items
              .map((it, idx) => {
               const f = it.fields || {};
               const imgUrl = it.media?.[0]?.url || '';
               const sub =
                it.kind === 'kpi'
                 ? [f.value !== undefined && f.value !== '' ? `${f.value}${f.unit ? ` ${f.unit}` : ''}` : '', f.trend, f.target ? `Mål: ${f.target}` : '']
                    .filter(Boolean)
                    .join(' · ')
                 : it.kind === 'event'
                   ? [f.date, f.location].filter(Boolean).join(' · ')
                   : it.kind === 'person'
                     ? [f.role, f.office].filter(Boolean).join(' · ')
                     : it.summary || it.category;
               return `<article class="deck-source-card ${this.revealClass(slide, idx + 1, 'body')}">${imgUrl ? `<img src="${esc(imgUrl)}" alt="${esc(it.title)}">` : ''}<div class="deck-source-card-body"><strong>${esc(it.title)}</strong>${sub ? `<span>${esc(sub)}</span>` : ''}</div></article>`;
              })
              .join('')}</div>`;
   return `${titleHtml}${slide.subtitle ? subHtml : ''}
    <div ${this.blockAttrs(slide, 'body')}>
     <div class="deck-source-head">
      <span class="deck-source-status ${isSnapshot ? 'is-snapshot' : ''}">${esc(statusLabel)}</span>
      ${controls}
     </div>
     ${bodyMarkup}
    </div>`;
  }
  const lines = String(slide.body || '')
   .split('\n')
   .map(l => l.replace(/^\s*[-*•]\s*/, '').trim())
   .filter(Boolean);
  return `${titleHtml}${slide.subtitle ? subHtml : ''}
   <div ${this.blockAttrs(slide, 'body')}>
    ${this.gripHtml('body')}${this.objFxBtn(slide, 'body')}${this.blockResizeHandleHtml('body')}
    ${
     lines.length
      ? `<ul class="deck-bullets">${lines.map((l, idx) => `<li class="${this.revealClass(slide, idx + 1, 'body')}" ${this.canInteractiveEdit ? `contenteditable="true" data-inline-bullet="${idx}"` : ''}>${this.rich(l, slide, curIdx)}</li>`).join('')}</ul>`
      : ''
    }
    ${this.canAdd && !this.presenting ? `<form class="deck-inline-add" data-add-bullet><input type="text" name="bullet" placeholder="+ Lägg till punkt direkt (Enter)…"><button type="submit" class="deck-btn sm">+</button></form>` : ''}
   </div>`;
 }

 buildZoneMeta(zone = {}, {isSide = false} = {}) {
  const align = zone.align || 'left';
  const orientation = zone.orientation || 'horizontal';
  const rot = Number(zone.rotation) || 0;
  const ox = Number(zone.offsetX) || 0;
  const oy = Number(zone.offsetY) || 0;
  const effRot = rot !== 0 ? rot : !isSide && orientation === 'vertical' ? -90 : 0;
  const transforms = [];
  if (ox || oy) transforms.push(`translate(${ox}px, ${oy}px)`);
  if (effRot) transforms.push(`rotate(${effRot}deg)`);
  return {
   cls: `align-${align} orient-${orientation}`,
   style: transforms.length ? `transform:${transforms.join(' ')}` : ''
  };
 }

 renderSlideNumberBadge(m, curIdx, total, position) {
  const sn = m?.slideNumber;
  if (!sn || sn.mode === 'off' || sn.position !== position) return '';
  const text = sn.mode === 'number' ? String(curIdx + 1) : `${curIdx + 1} / ${total}`;
  if (position === 'header' || position === 'footer') {
   return `<span class="deck-master-num">${esc(text)}</span>`;
  }
  const meta = this.buildZoneMeta(sn);
  return `<div class="deck-slide-number pos-${esc(position)} ${meta.cls}" style="${esc(meta.style)}" aria-label="Sidnummer ${esc(text)}">${esc(text)}</div>`;
 }

 renderAutoBadgeHtml(slide) {
  const st = getSlideAutoStatus(slide, this.doc);
  if (!st) return '';
  return `<span class="deck-auto-badge ${st.isAuto ? 'is-auto' : 'is-frozen'}" title="${esc(st.title)}"><span class="deck-pulse-dot" aria-hidden="true"></span><span>${esc(st.label)}</span></span>`;
 }

 renderFreeBlocksHtml(slide, curIdx) {
  const list = Array.isArray(slide?.freeBlocks) ? slide.freeBlocks : [];
  if (!list.length) return '';
  const shareInfo = resolveShareInfo({
   roomId: this.roomId,
   tool: 'deck',
   server: this.server,
   shareUrl: this.getAttribute('share-url') || '',
   code: this.getAttribute('room-code') || ''
  });
  const cycleAlign = cur => (cur === 'left' ? 'center' : cur === 'center' ? 'right' : 'left');
  return `<div class="deck-free-layer">${list
   .map(fb => {
    const styles = [`left:${fb.x}%`, `top:${fb.y}%`];
    if (fb.w) styles.push(`width:${fb.w}px`);
    if (fb.h && fb.kind !== 'image') styles.push(`min-height:${fb.h}px`);
    if (fb.rotation) styles.push(`transform:rotate(${fb.rotation}deg)`);
    if (fb.color) styles.push(`color:${esc(fb.color)}`);
    if (Number.isFinite(fb.zIndex)) styles.push(`z-index:${fb.zIndex}`);
    const nextAlign = cycleAlign(fb.align);
    const barBelow = Number(fb.y) < 10;
    const isImage = fb.kind === 'image' && Boolean(fb.imageUrl);
    const singleQr = !isImage && this.editingQrBlockId !== fb.id ? extractSingleQrToken(fb.text, {joinUrl: shareInfo.joinUrl}) : null;
    const isSelected = this.selectedBlockIds.has(`free:${fb.id}`);
    const enlargeBtn = isImage
     ? `<button type="button" class="deck-fb-btn" data-fb-enlarge="${esc(fb.id)}" title="Förstora bild (dubbelklick)">⤢</button>`
     : singleQr
       ? `<button type="button" class="deck-fb-btn" data-fb-qr-edit="${esc(fb.id)}" title="Redigera QR-text">✎</button>`
       : '';
    const bar = this.canInteractiveEdit
     ? `<div class="deck-fb-bar">
        <span class="deck-fb-grip" data-fb-grip="${esc(fb.id)}" title="Dra för att flytta">⋮⋮</span>
        ${Object.entries(FREE_BLOCK_KIND_LABELS)
         .map(
          ([k, lbl]) =>
           `<button type="button" class="deck-fb-btn ${fb.kind === k ? 'on' : ''}" data-fb-kind="${k}" data-fb-id="${esc(fb.id)}" title="Stil: ${k}">${lbl}</button>`
         )
         .join('')}
        <button type="button" class="deck-fb-btn" data-fb-size="${esc(fb.id)}" data-delta="-60" title="Minska bredd">−</button>
        <button type="button" class="deck-fb-btn" data-fb-size="${esc(fb.id)}" data-delta="60" title="Öka bredd">+</button>
        ${enlargeBtn}
        <button type="button" class="deck-fb-btn" data-fb-align="${esc(fb.id)}" data-fb-next-align="${nextAlign}" title="Justering: ${esc(fb.align)}">${fb.align === 'center' ? '↔' : fb.align === 'right' ? '⇥' : '⇤'}</button>
        <button type="button" class="deck-fb-btn" data-fb-rot="${esc(fb.id)}" title="Rotera +15° (dubbelklick = 0°)">↻</button>
        <button type="button" class="deck-fb-btn" data-fb-z="${esc(fb.id)}" data-z-act="forward" title="Framåt (högre lager)">↑</button>
        <button type="button" class="deck-fb-btn" data-fb-z="${esc(fb.id)}" data-z-act="backward" title="Bakåt (lägre lager)">↓</button>
        <button type="button" class="deck-fb-btn" data-fb-copy="${esc(fb.id)}" title="Kopiera objekt till Urklippshistorik">⧉</button>
        <button type="button" class="deck-fb-btn danger" data-fb-del="${esc(fb.id)}" title="Ta bort">×</button>
       </div>
       <div class="deck-fb-resize" data-fb-resize="${esc(fb.id)}" title="Dra för att ändra storlek (dubbelklick = återställ)"></div>`
     : '';
    const imgWrapStyle = fb.h ? `style="height:${fb.h}px"` : '';
    const qrJoinUrl = singleQr?.isCurrentRoom ? shareInfo.joinUrl : singleQr?.safeTarget || shareInfo.joinUrl;
    const qrCode = singleQr?.isCurrentRoom ? shareInfo.code : '';
    const innerHtml = isImage
     ? `<div class="deck-fb-img-wrap" ${imgWrapStyle}><img class="deck-fb-img" data-fb-img="${esc(fb.id)}" draggable="false" src="${esc(fb.imageUrl)}" alt="${esc(fb.text || 'Bild')}"></div>
         ${
          fb.text || this.canInteractiveEdit
           ? `<div class="deck-fb-text deck-fb-caption" data-free-block-text="${esc(fb.id)}" ${this.canInteractiveEdit ? `contenteditable="true" data-placeholder="Bildtext…" data-raw-value="${esc(fb.text)}"` : ''}>${this.rich(fb.text || '', slide, curIdx)}</div>`
           : ''
         }`
     : singleQr
       ? `<div class="deck-fb-qr-card" data-fb-qr="${esc(fb.id)}"><button type="button" class="deck-fb-qr-open" data-fb-qr-open="${esc(fb.id)}" data-qr-url="${esc(qrJoinUrl)}" data-qr-code="${esc(qrCode)}" data-qr-label="${esc(singleQr.label)}" title="Klicka för att visa stor QR-kod">${renderUnifiedQrCardHtml({joinUrl: qrJoinUrl, code: qrCode, label: singleQr.label, hostHint: formatQrHostHint(qrJoinUrl), size: Math.max(120, Math.min(260, (Number(fb.w) || 210) - 36))})}</button></div>`
       : `<div class="deck-fb-text" data-free-block-text="${esc(fb.id)}" ${this.canInteractiveEdit ? `contenteditable="true" data-placeholder="Skriv… (@, /link, /data, /sum, /img)" data-raw-value="${esc(fb.text)}"` : ''}>${this.rich(fb.text || '', slide, curIdx)}</div>`;
    return `<div class="deck-free-block kind-${esc(singleQr ? 'qr' : fb.kind)} align-${esc(fb.align)}${barBelow ? ' bar-below' : ''}${fb.h ? ' has-custom-h' : ''} ${this.activeFreeBlockId === fb.id ? 'is-active' : ''} ${isSelected ? 'is-selected' : ''}" data-free-block="${esc(fb.id)}" style="${styles.join(';')}">
     ${bar}
     ${innerHtml}
    </div>`;
   })
   .join('')}</div>`;
 }

 async addSmartSlidePreset(presetId, afterId) {
  const def = SMART_SLIDE_PRESETS[presetId] || {layout: 'bullets', title: 'Ny slide'};
  this.modalKind = null;
  await this.op({type: 'slide.add', afterId, slide: structuredClone(def)});
 }

 async insertFreeBlockAt(slide, kind, clientX, clientY) {
  if (!slide || !this.canInteractiveEdit) return;
  const article = this.shell?.querySelector('.deck-slide');
  const rect = article?.getBoundingClientRect?.();
  const x = rect && rect.width > 0 ? Math.max(4, Math.min(82, ((clientX - rect.left) / rect.width) * 100)) : 12;
  const y = rect && rect.height > 0 ? Math.max(8, Math.min(84, ((clientY - rect.top) / rect.height) * 100)) : 22;
  const id = `fb_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
  this.insertTool = null;
  this.pendingFocusFreeBlockId = id;
  this.activeFreeBlockId = id;
  this.selectedBlockIds = new Set([`free:${id}`]);
  await this.op({
   type: 'slide.addFreeBlock',
   slideId: slide.id,
   block: {id, kind: kind || 'text', text: '', x, y}
  });
 }

 getEmbedRoomCandidates() {
  return collectEmbedRoomCandidates({
   catalogLinks: this._graphCatalog?.links || [],
   liveDocs: queryLiveSpaceDocs(this),
   currentRoomId: this.roomId,
   query: this.embedPickerQuery,
   toolFilter: this.embedPickerTool
  });
 }

 renderEmbedPickerListHtml(rooms = this.getEmbedRoomCandidates()) {
  if (!rooms.length) {
   return `<div class="deck-embed-empty-list">${this._catalogLoading ? 'Hämtar rum…' : 'Inga matchande rum hittades — skapa ett nytt eller klistra in ett rums-ID nedan.'}</div>`;
  }
  return rooms
   .slice(0, 18)
   .map(
    r => `<button type="button" class="deck-embed-room-btn" data-embed-pick-room="${esc(r.id)}" data-embed-pick-tool="${esc(r.tool)}">
     <span class="deck-embed-room-title">${esc(r.title)}</span>
     <span class="deck-embed-room-meta">
      ${r.live ? `<span class="deck-embed-tag live">Öppen flik</span>` : ''}
      <span class="deck-embed-tag">${esc(r.toolLabel)}</span>
     </span>
    </button>`
   )
   .join('');
 }

 renderEmbedPickerHtml(slide, {isOverlay = false} = {}) {
  const rooms = this.getEmbedRoomCandidates();
  const filters = [{id: 'all', label: 'Alla'}, ...EMBED_TOOL_META.map(t => ({id: t.id, label: t.label}))];
  return `<div class="deck-embed-picker${isOverlay ? ' is-overlay' : ''}" data-embed-picker="${esc(slide.id)}">
   <div class="deck-embed-picker-head">
    <strong>Välj eller skapa live-verktyg att bädda in</strong>
    ${isOverlay ? `<button type="button" class="deck-btn sm" data-embed-picker-cancel>Avbryt</button>` : ''}
   </div>
   <div class="deck-embed-picker-search">
    <input type="search" data-embed-picker-search value="${esc(this.embedPickerQuery)}" placeholder="Sök befintliga rum eller öppna flikar…" aria-label="Sök rum att bädda in">
    <div class="deck-embed-filters" role="group" aria-label="Filtrera verktyg">
     ${filters.map(f => `<button type="button" class="deck-btn sm ${this.embedPickerTool === f.id ? 'primary' : ''}" data-embed-filter="${esc(f.id)}">${esc(f.label)}</button>`).join('')}
    </div>
   </div>
   <div class="deck-embed-room-list" data-embed-picker-list>${this.renderEmbedPickerListHtml(rooms)}</div>
   <div class="deck-embed-create-row">
    ${EMBED_TOOL_META.map(t => `<button type="button" class="deck-btn sm" data-embed-create="${esc(t.id)}" ${this.embedPickerCreating ? 'disabled' : ''}>${esc(t.createLabel)}</button>`).join('')}
   </div>
   <form class="deck-embed-paste-form" data-embed-paste-form>
    <input type="text" data-embed-picker-input value="${esc(this.embedPickerInput)}" placeholder="Eller klistra in rums-länk / ID" aria-label="Eller klistra in rums-länk / ID">
    <button type="submit" class="deck-btn sm primary">Koppla</button>
   </form>
   ${this.embedPickerError ? `<div class="deck-embed-error" role="alert">${esc(this.embedPickerError)}</div>` : ''}
  </div>`;
 }

 refreshEmbedPickerList() {
  const listEl = this.shell?.querySelector?.('[data-embed-picker-list]');
  if (listEl) listEl.innerHTML = this.renderEmbedPickerListHtml();
  this.shell?.querySelectorAll?.('[data-embed-filter]')?.forEach(btn => {
   btn.classList.toggle('primary', btn.dataset.embedFilter === this.embedPickerTool);
  });
 }

 showEmbedPickerError(message) {
  this.embedPickerError = String(message || 'Kunde inte koppla rum.');
  const pickerEl = this.shell?.querySelector?.('[data-embed-picker]');
  if (pickerEl) {
   pickerEl.querySelectorAll?.('[data-embed-create]')?.forEach?.(btn => {
    btn.disabled = this.embedPickerCreating;
   });
   let errEl = pickerEl.querySelector('.deck-embed-error');
   if (!errEl) {
    errEl = document.createElement('div');
    errEl.className = 'deck-embed-error';
    errEl.setAttribute('role', 'alert');
    pickerEl.append(errEl);
   }
   errEl.textContent = this.embedPickerError;
  } else {
   this.render();
  }
 }

 async createAndBindEmbedRoom(slide, rawTool) {
  if (!slide || !this.canInteractiveEdit || this.embedPickerCreating) return;
  const tool = normalizeEmbedToolId(rawTool) || 'pulse';
  const meta = EMBED_TOOL_META.find(t => t.id === tool) || EMBED_TOOL_META[0];
  const title = slide.title && slide.title !== 'Live-verktyg' ? `${slide.title} · ${meta.label}` : meta.defaultTitle;
  this.embedPickerCreating = true;
  this.embedPickerError = '';
  let roomId = '';
  let serverError = '';

  let resolved = null;
  const ev = new CustomEvent('studio-create-room', {
   bubbles: true,
   composed: true,
   cancelable: true,
   detail: {
    tool,
    title,
    resolve: res => {
     resolved = res;
    }
   }
  });
  this.dispatchEvent(ev);
  if (resolved?.roomId || resolved?.id) {
   roomId = String(resolved.roomId || resolved.id).trim();
  }

  const isLocalOffline = !this.rt || !this.server;
  if (!roomId && this.server && typeof fetch === 'function') {
   try {
    const res = await fetch(`${this.server}/api/tools/rooms`, {
     method: 'POST',
     credentials: 'same-origin',
     headers: {...this.graphHeaders(), ...this.csrfHeaders()},
     body: JSON.stringify({tool, title})
    });
    if (res?.ok) {
     const data = await res.json().catch(() => null);
     const candidate = data?.roomId || data?.room_id || data?.id || data?.uuid || '';
     if (candidate) {
      roomId = String(candidate).trim();
      if (data?.adminKey && typeof localStorage !== 'undefined') {
       localStorage.setItem(`emergens.board.admin.${roomId}`, data.adminKey);
      }
     } else {
      serverError = 'Servern returnerade inget rums-ID.';
     }
    } else if (res) {
     const data = await res.json().catch(() => null);
     serverError =
      data?.error ||
      (res.status === 401 || res.status === 403 ? 'Behörighet saknas för att skapa nytt rum.' : `Kunde inte skapa nytt rum (HTTP ${res.status}).`);
    }
   } catch {
    if (!isLocalOffline) {
     serverError = 'Kunde inte nå servern för att skapa nytt rum.';
    }
   }
  }

  if (!roomId && !serverError && isLocalOffline) {
   roomId = `${meta.prefix}_${Date.now().toString(36)}`;
  }

  this.embedPickerCreating = false;
  if (!roomId) {
   this.showEmbedPickerError(serverError || 'Kunde inte skapa nytt rum.');
   return;
  }

  this._embedPickerSlideId = null;
  this.embedPickerError = '';
  this.embedPickerInput = '';
  await this.op({type: 'slide.update', slideId: slide.id, patch: {embedTool: tool, embedRoomId: roomId}});
 }

 async bindEmbedFromInput(slide, rawValue) {
  if (!slide || !this.canInteractiveEdit) return;
  const parsed = parseEmbedRoomInput(rawValue);
  if (!parsed.ok) {
   this.embedPickerInput = String(rawValue ?? '');
   this.showEmbedPickerError(parsed.error || 'Ogiltigt rums-ID eller länk.');
   return;
  }
  const embedTool = parsed.tool || (EMBED_TOOL_SET.has(slide.embedTool) ? slide.embedTool : 'pulse');
  this._embedPickerSlideId = null;
  this.embedPickerError = '';
  this.embedPickerInput = '';
  await this.op({type: 'slide.update', slideId: slide.id, patch: {embedTool, embedRoomId: parsed.roomId}});
 }

 bindEmbedPickerEvents(embedHost, slide) {
  if (!embedHost || !slide) return;
  const stopBubble = e => e.stopPropagation();
  const picker = embedHost.querySelector('[data-embed-picker]');
  if (picker) {
   picker.addEventListener('pointerdown', stopBubble);
   picker.addEventListener('click', e => {
    e.stopPropagation();
    const cancelBtn = e.target?.closest?.('[data-embed-picker-cancel]');
    if (cancelBtn) {
     this._embedPickerSlideId = null;
     this.embedPickerError = '';
     this.render();
     return;
    }
    const filterBtn = e.target?.closest?.('[data-embed-filter]');
    if (filterBtn) {
     this.embedPickerTool = filterBtn.dataset.embedFilter || 'all';
     this.refreshEmbedPickerList();
     return;
    }
    const roomBtn = e.target?.closest?.('[data-embed-pick-room]');
    if (roomBtn) {
     const embedRoomId = roomBtn.dataset.embedPickRoom;
     const embedTool = normalizeEmbedToolId(roomBtn.dataset.embedPickTool) || 'pulse';
     this._embedPickerSlideId = null;
     this.embedPickerError = '';
     void this.op({type: 'slide.update', slideId: slide.id, patch: {embedTool, embedRoomId}});
     return;
    }
    const createBtn = e.target?.closest?.('[data-embed-create]');
    if (createBtn) {
     void this.createAndBindEmbedRoom(slide, createBtn.dataset.embedCreate);
    }
   });
   picker.addEventListener('dblclick', stopBubble);
   const searchEl = picker.querySelector('[data-embed-picker-search]');
   searchEl?.addEventListener('input', e => {
    this.embedPickerQuery = e.target.value;
    this.refreshEmbedPickerList();
   });
   const pasteInp = picker.querySelector('[data-embed-picker-input]');
   pasteInp?.addEventListener('input', e => {
    this.embedPickerInput = e.target.value;
    if (this.embedPickerError) {
     this.embedPickerError = '';
     picker.querySelector('.deck-embed-error')?.remove?.();
    }
   });
   picker.querySelector('[data-embed-paste-form]')?.addEventListener('submit', e => {
    e.preventDefault();
    e.stopPropagation();
    void this.bindEmbedFromInput(slide, pasteInp?.value ?? this.embedPickerInput);
   });
  }
  const switchBtn = embedHost.querySelector('[data-embed-switch]');
  switchBtn?.addEventListener('pointerdown', stopBubble);
  switchBtn?.addEventListener('click', e => {
   e.stopPropagation();
   this._embedPickerSlideId = this._embedPickerSlideId === slide.id ? null : slide.id;
   this.embedPickerError = '';
   if (this._embedPickerSlideId) this.ensureGraphCatalog();
   this.render();
  });
  const openBtn = embedHost.querySelector('[data-embed-open]');
  openBtn?.addEventListener('pointerdown', stopBubble);
  openBtn?.addEventListener('click', e => {
   e.stopPropagation();
   this.openConceptRoom(openBtn.dataset.embedOpen, slide.embedTool);
  });
 }

 buildDeckInlinePickerOptions(slide, freeBlock = null) {
  return {
   server: this.server,
   getHeaders: () => this.graphHeaders(),
   shadowRoot: this.root,
   enableSlash: true,
   onOpenFinder: () => this.openFinder(),
   onOpenView: view => {
    this.dispatchEvent(new CustomEvent('concept-open-view', {bubbles: true, composed: true, detail: {view}}));
   },
   onInsertImage: item => {
    void this.insertImageFreeBlock(slide, item);
   },
   onUploadImage: async file => {
    const uploaded = await this.uploadWorkspaceImage(file);
    if (uploaded) await this.insertImageFreeBlock(slide, uploaded);
   },
   getExtraItems: mode => {
    const curIdx = Math.max(
     0,
     (this.doc?.slides ?? []).findIndex(s => s.id === slide?.id)
    );
    if (mode === '{{') {
     return [
      {kind: 'deck-token', label: '{{office.name}}', detail: this.tok('{{office.name}}', slide, curIdx), insertText: '{{office.name}}'},
      {kind: 'deck-token', label: '{{today.long}}', detail: this.tok('{{today.long}}', slide, curIdx), insertText: '{{today.long}}'},
      {kind: 'deck-token', label: '{{today}}', detail: this.tok('{{today}}', slide, curIdx), insertText: '{{today}}'},
      {kind: 'deck-token', label: '{{today.weekday}}', detail: this.tok('{{today.weekday}}', slide, curIdx), insertText: '{{today.weekday}}'},
      {kind: 'deck-token', label: '{{meeting.date.long}}', detail: this.tok('{{meeting.date.long}}', slide, curIdx), insertText: '{{meeting.date.long}}'},
      {kind: 'deck-token', label: '{{meeting.month}}', detail: this.tok('{{meeting.month}}', slide, curIdx), insertText: '{{meeting.month}}'},
      {kind: 'deck-token', label: '{{period.range}}', detail: this.tok('{{period.range}}', slide, curIdx), insertText: '{{period.range}}'},
      {kind: 'deck-token', label: '{{slide.number}}', detail: String(curIdx + 1), insertText: '{{slide.number}}'},
      {kind: 'deck-token', label: '{{slide.total}}', detail: String((this.doc?.slides ?? []).length || 1), insertText: '{{slide.total}}'}
     ];
    }
    if (mode === '/') {
     const freeItems = freeBlock
      ? [
         {kind: 'slash-action', actionId: 'fb-kind', payload: 'heading', label: '/rubrik · Stor rubrik', detail: 'Stil på block'},
         {kind: 'slash-action', actionId: 'fb-kind', payload: 'subheading', label: '/underrubrik · Mellanrubrik', detail: 'Stil på block'},
         {kind: 'slash-action', actionId: 'fb-kind', payload: 'text', label: '/text · Brödtext', detail: 'Stil på block'},
         {kind: 'slash-action', actionId: 'fb-kind', payload: 'bullet', label: '/punkt · Punktblock', detail: 'Stil på block'},
         {kind: 'slash-action', actionId: 'fb-kind', payload: 'quote', label: '/citat · Citatblock', detail: 'Stil på block'},
         {kind: 'slash-action', actionId: 'fb-kind', payload: 'badge', label: '/badge · Etikett / Tag', detail: 'Stil på block'}
        ]
      : [];
     return [
      ...freeItems,
      {kind: 'slash-action', actionId: 'add-slide', payload: 'upcoming', label: '/kommande · Kommande aktiviteter', detail: 'Smart slide'},
      {kind: 'slash-action', actionId: 'add-slide', payload: 'toc', label: '/agenda · Auto-TOC', detail: 'Smart slide'},
      {kind: 'slash-action', actionId: 'add-slide', payload: 'kpi-digest', label: '/kpi · Siffror & KPI-kort', detail: 'Smart slide'},
      {kind: 'slash-action', actionId: 'add-slide', payload: 'spotlight', label: '/spotlight · Event-spotlight', detail: 'Smart slide'},
      {kind: 'slash-action', actionId: 'add-slide', payload: 'qa-live', label: '/qa · Frågor? Live Q&A', detail: 'Smart slide'},
      {kind: 'slash-action', actionId: 'add-slide', payload: 'source-view', label: '/source · Live Source-vy', detail: 'Smart slide'},
      {kind: 'slash-action', actionId: 'add-slide', payload: 'embed', label: '/embed · Inbäddat rum', detail: 'Smart slide'},
      {kind: 'slash-action', actionId: 'add-slide', payload: 'split', label: '/split · Två kolumner', detail: 'Ny slide'},
      {kind: 'slash-action', actionId: 'add-slide', payload: 'quote', label: '/quote · Citat / Highlight', detail: 'Ny slide'},
      {kind: 'slash-action', actionId: 'add-slide', payload: 'bullets', label: '/bullets · Punktlista / Text', detail: 'Ny slide'},
      {kind: 'slash-action', actionId: 'add-slide', payload: 'title', label: '/titel · Titelsida', detail: 'Ny slide'},
      {kind: 'deck-token', label: '/tid · Klockslag (HH:MM)', detail: this.tok('@const.tid', slide, curIdx), insertText: '@const.tid'},
      {kind: 'deck-token', label: '/klocka · Tid med sekunder', detail: this.tok('@const.hhmmss', slide, curIdx), insertText: '@const.hhmmss'},
      {kind: 'deck-token', label: '/idag · Dagens datum', detail: this.tok('{{today.long}}', slide, curIdx), insertText: '{{today.long}}'},
      {kind: 'deck-token', label: '/man · Månad (@const.man)', detail: this.tok('@const.man', slide, curIdx), insertText: '@const.man'},
      {kind: 'deck-token', label: '/dag · Dag (@const.dag)', detail: this.tok('@const.dag', slide, curIdx), insertText: '@const.dag'},
      {kind: 'deck-token', label: '/vecka · Vecka (@const.vecka)', detail: this.tok('@const.vecka', slide, curIdx), insertText: '@const.vecka'},
      {kind: 'deck-token', label: '/kvartal · Kvartal (@const.kvartal)', detail: this.tok('@const.kvartal', slide, curIdx), insertText: '@const.kvartal'},
      {kind: 'deck-token', label: '/möte · Mötesdatum', detail: this.tok('{{meeting.date.long}}', slide, curIdx), insertText: '{{meeting.date.long}}'},
      {kind: 'deck-token', label: '/kontor · Kontorets namn', detail: this.tok('{{office.name}}', slide, curIdx), insertText: '{{office.name}}'},
      {kind: 'deck-token', label: '/period · Periodintervall', detail: this.tok('{{period.range}}', slide, curIdx), insertText: '{{period.range}}'},
      {kind: 'deck-token', label: '/sidnummer · Slidens nummer', detail: String(curIdx + 1), insertText: '{{slide.number}}'},
      {kind: 'slash-action', actionId: 'open-finder', label: '/finder · Öppna Magic Finder', detail: 'Infoga från flikar & källor'},
      {kind: 'slash-action', actionId: 'insert-sample', payload: 'försäljning', label: '/sample · Infoga Consid | Sample-slide', detail: 'Syntetisk demo'},
      {kind: 'slash-action', actionId: 'deck-tool', payload: 'context', label: '/kontext · Möteskontext & tokens', detail: 'Öppna verktyg'},
      {kind: 'slash-action', actionId: 'deck-tool', payload: 'master', label: '/master · Header, footer & sidnummer', detail: 'Öppna panel'},
      {kind: 'slash-action', actionId: 'deck-tool', payload: 'toggle-fx', label: '/effekter · Animationer & avslöjande', detail: 'Växla verktyg'},
      {
       kind: 'slash-action',
       actionId: 'deck-tool',
       payload: 'freeze',
       label: this.deckContext.frozenAt ? '/frys · Lås upp ögonblicksbild' : '/frys · Lås ögonblicksbild',
       detail: 'Arkivläge'
      },
      {kind: 'slash-action', actionId: 'deck-tool', payload: 'present', label: '/presentera · Starta presentation', detail: 'Helskärm'}
     ];
    }
    return [];
   },
   onAction: (item, {el}) => {
    if (item.actionId === 'fb-kind' && freeBlock && slide) {
     const raw = el?.isContentEditable ? serializeRichEditable(el).trim() : freeBlock.text;
     this.pendingFocusFreeBlockId = freeBlock.id;
     this.activeFreeBlockId = freeBlock.id;
     void this.op({
      type: 'slide.updateFreeBlock',
      slideId: slide.id,
      blockId: freeBlock.id,
      patch: {kind: item.payload, text: raw}
     });
    } else if (item.actionId === 'add-slide') {
     void this.addSmartSlidePreset(item.payload, slide?.id);
    } else if (item.actionId === 'open-finder') {
     this.openFinder();
    } else if (item.actionId === 'insert-sample') {
     for (const sop of buildDeckSampleOps(this.doc, {schema: item.payload || 'försäljning', afterId: slide?.id})) {
      void this.op(sop);
     }
    } else if (item.actionId === 'deck-tool') {
     if (item.payload === 'context' && this.canInteractiveEdit) {
      this.modalKind = 'context';
      this.render();
     } else if (item.payload === 'master' && this.canInteractiveEdit) {
      this.modalKind = 'master';
      this.render();
     } else if (item.payload === 'toggle-fx' && this.canInteractiveEdit) {
      this.showEffectsBar = !this.showEffectsBar;
      this.render();
     } else if (item.payload === 'freeze' && this.canInteractiveEdit) {
      void this.op({type: 'deck.context.set', action: this.deckContext.frozenAt ? 'unfreeze' : 'freeze'});
     } else if (item.payload === 'present') {
      this.presenting = true;
      this.modalKind = null;
      this.render();
     }
    }
   }
  };
 }

 renderMasterDrawer(slide, curIdx, total) {
  if (this.modalKind !== 'master' || !this.canInteractiveEdit) return '';
  const m = this.master;
  const tab = this.masterTab || 'slideNumber';
  const tabs = [
   {id: 'slideNumber', label: 'Sidnr'},
   {id: 'header', label: 'Header'},
   {id: 'footer', label: 'Footer'},
   {id: 'leftZone', label: 'Vänster'},
   {id: 'rightZone', label: 'Höger'},
   {id: 'content', label: 'Innehåll'},
   {id: 'layout', label: 'Typsnitt & yta'}
  ];
  const renderNudgePad = (target, rotVal, orientVal, allowAlign = true, alignVal = 'left') => `
   ${
    allowAlign
     ? `<div class="deck-field">Justering
        <div class="deck-row">
         <button type="button" class="deck-btn sm ${alignVal === 'left' ? 'primary' : ''}" data-m-align="${target}:left">Vänster</button>
         <button type="button" class="deck-btn sm ${alignVal === 'center' ? 'primary' : ''}" data-m-align="${target}:center">Center</button>
         <button type="button" class="deck-btn sm ${alignVal === 'right' ? 'primary' : ''}" data-m-align="${target}:right">Höger</button>
        </div>
       </div>`
     : ''
   }
   <div class="deck-field">Riktning &amp; snabb rotation (${rotVal}°)
    <div class="deck-row">
     <button type="button" class="deck-btn sm ${orientVal === 'horizontal' ? 'primary' : ''}" data-m-orient="${target}:horizontal">Horisontell</button>
     <button type="button" class="deck-btn sm ${orientVal === 'vertical' ? 'primary' : ''}" data-m-orient="${target}:vertical">Vertikal</button>
     <button type="button" class="deck-btn sm" data-m-rot-delta="${target}:-15" title="Rotera 15° motsols">↺ -15°</button>
     <button type="button" class="deck-btn sm" data-m-rot-delta="${target}:15" title="Rotera 15° medsols">↻ +15°</button>
     <button type="button" class="deck-btn sm" data-m-rot-set="${target}:0">0°</button>
    </div>
   </div>
   <div class="deck-field">Finjustera placering (Shift = större steg)
    <div class="deck-nudge-pad">
     <span></span><button type="button" class="deck-btn sm" data-m-nudge="${target}:0:-8">↑</button><span></span>
     <button type="button" class="deck-btn sm" data-m-nudge="${target}:-8:0">←</button>
     <button type="button" class="deck-btn sm" data-m-reset-pos="${target}" title="Nollställ position &amp; rotation">↺</button>
     <button type="button" class="deck-btn sm" data-m-nudge="${target}:8:0">→</button>
     <span></span><button type="button" class="deck-btn sm" data-m-nudge="${target}:0:8">↓</button><span></span>
    </div>
   </div>`;

  let body = '';
  if (tab === 'slideNumber') {
   const sn = m.slideNumber;
   const positions = [
    {id: 'bottom-right', label: '↘ Nere höger'},
    {id: 'bottom-left', label: '↙ Nere vänster'},
    {id: 'top-right', label: '↗ Uppe höger'},
    {id: 'top-left', label: '↖ Uppe vänster'},
    {id: 'header', label: 'I header'},
    {id: 'footer', label: 'I footer'}
   ];
   body = `
    <div class="deck-field">Visning
     <div class="deck-row">
      <button type="button" class="deck-btn sm ${sn.mode === 'off' ? 'primary' : ''}" data-m-sn-mode="off">Av</button>
      <button type="button" class="deck-btn sm ${sn.mode === 'number' ? 'primary' : ''}" data-m-sn-mode="number">Bara siffra (${curIdx + 1})</button>
      <button type="button" class="deck-btn sm ${sn.mode === 'fraction' ? 'primary' : ''}" data-m-sn-mode="fraction">Med total (${curIdx + 1}/${total})</button>
     </div>
    </div>
    <div class="deck-field">Placering
     <div class="deck-row">
      ${positions.map(p => `<button type="button" class="deck-btn sm ${sn.position === p.id ? 'primary' : ''}" data-m-sn-pos="${p.id}">${esc(p.label)}</button>`).join('')}
     </div>
    </div>
    ${renderNudgePad('slideNumber', sn.rotation, sn.orientation, false)}`;
  } else if (tab === 'header' || tab === 'footer' || tab === 'leftZone' || tab === 'rightZone') {
   const zone = m.zones[tab];
   const lbl = {header: 'Header-text', footer: 'Footer-text', leftZone: 'Vänster marginal', rightZone: 'Höger marginal'}[tab];
   body = `
    <label class="deck-field">${lbl}
     <input type="text" data-m-live-text="${tab}" value="${esc(m[tab])}" placeholder="Skriv text eller {{token}}…">
    </label>
    ${
     tab === 'footer'
      ? `<label class="deck-row" style="align-items:center;font-size:12px"><input type="checkbox" data-m-footer-title ${m.showDeckTitleInFooter ? 'checked' : ''}> Visa presentationstitel i sidfot</label>`
      : ''
    }
    ${renderNudgePad(tab, zone.rotation, zone.orientation, true, zone.align)}`;
  } else if (tab === 'content') {
   const cz = m.zones.content;
   body = renderNudgePad('content', cz.rotation, cz.orientation, true, cz.align);
  } else {
   body = `
    <div class="deck-field">Typsnitt (Font)
     <select data-m="font">${DECK_FONTS.map(f => `<option value="${f}" ${m.font === f ? 'selected' : ''}>${esc(FONT_LABELS[f] ?? f)}</option>`).join('')}</select>
    </div>
    <div class="deck-row">
     <label class="deck-field" style="flex:1">Global bredd (px)<input type="number" min="480" max="1600" data-m="stageW" value="${m.stageSize.w}"></label>
     <label class="deck-field" style="flex:1">Global höjd (px)<input type="number" min="300" max="1000" data-m="stageH" value="${m.stageSize.h}"></label>
    </div>
    <div class="deck-row" style="justify-content:space-between">
     ${slide?.stageSize ? `<button type="button" class="deck-btn sm" data-m-reset-slide>Återställ slidens storlek</button>` : '<span></span>'}
     <button type="button" class="deck-btn sm primary" data-m-apply-size>Tillämpa storlek</button>
    </div>`;
  }

  return `<aside class="deck-master-drawer" role="region" aria-label="Tema &amp; Master-layout">
   <div class="deck-modal-head"><strong>🎨 Master &amp; Placering</strong><button type="button" class="deck-btn sm" data-modal-close>Klar</button></div>
   <div class="deck-master-tabs" role="tablist">
    ${tabs.map(t => `<button type="button" role="tab" aria-selected="${tab === t.id ? 'true' : 'false'}" class="deck-btn sm ${tab === t.id ? 'primary' : ''}" data-m-tab="${t.id}">${esc(t.label)}</button>`).join('')}
   </div>
   <div class="deck-master-drawer-body">${body}</div>
  </aside>`;
 }

 renderModal(slide) {
  if (!this.modalKind) return '';
  if (this.modalKind === 'edit' && slide && this.canEdit) {
   const factsText = (slide.spotlight?.facts || []).map(f => `${f.label} | ${f.value}`).join('\n');
   return `<div class="deck-modal-bg"><div class="deck-modal" role="dialog" aria-label="Redigera slide">
    <div class="deck-modal-head"><strong>Redigera slide</strong><button type="button" class="deck-btn sm" data-modal-close>Stäng (Esc)</button></div>
    <div class="deck-row">
     <label class="deck-field" style="flex:1">Layout
      <select data-ed="layout">${DECK_LAYOUTS.map(l => `<option value="${l}" ${slide.layout === l ? 'selected' : ''}>${esc(LAYOUT_LABELS[l] ?? l)}</option>`).join('')}</select>
     </label>
     <label class="deck-field" style="flex:1">Övergångseffekt
      <select data-ed="transition">${DECK_TRANSITIONS.map(t => `<option value="${t}" ${slide.transition === t ? 'selected' : ''}>${esc(TRANSITION_LABELS[t] ?? t)}</option>`).join('')}</select>
     </label>
     <label class="deck-field" style="flex:1">Avslöjande
      <select data-ed="revealMode">${DECK_REVEAL_MODES.map(r => `<option value="${r}" ${slide.revealMode === r ? 'selected' : ''}>${esc(REVEAL_LABELS[r] ?? r)}</option>`).join('')}</select>
     </label>
    </div>
    <label class="deck-field">Rubrik<input type="text" data-ed="title" value="${esc(slide.title)}"></label>
    <label class="deck-field">Underrubrik<input type="text" data-ed="subtitle" value="${esc(slide.subtitle)}"></label>
    ${
     slide.layout === 'split'
      ? `<div class="deck-row"><label class="deck-field" style="flex:1">Vänster rubrik<input type="text" data-ed="leftTitle" value="${esc(slide.leftTitle)}"></label><label class="deck-field" style="flex:1">Höger rubrik<input type="text" data-ed="rightTitle" value="${esc(slide.rightTitle)}"></label></div>
         <div class="deck-row"><label class="deck-field" style="flex:1">Vänster text<textarea rows="3" data-ed="leftBody">${esc(slide.leftBody)}</textarea></label><label class="deck-field" style="flex:1">Höger text<textarea rows="3" data-ed="rightBody">${esc(slide.rightBody)}</textarea></label></div>`
      : slide.layout === 'embed'
        ? `<div class="deck-row"><label class="deck-field" style="flex:1">Verktyg<select data-ed="embedTool"><option value="pulse" ${slide.embedTool === 'pulse' ? 'selected' : ''}>${esc(toolFullName('pulse'))}</option><option value="mindmap" ${slide.embedTool === 'mindmap' ? 'selected' : ''}>${esc(toolFullName('mindmap'))}</option><option value="whiteboard" ${slide.embedTool === 'whiteboard' ? 'selected' : ''}>${esc(toolFullName('whiteboard'))}</option><option value="ark" ${slide.embedTool === 'ark' ? 'selected' : ''}>${esc(toolFullName('ark'))} (Reglage & Scenarier)</option></select></label><label class="deck-field" style="flex:2">Rums-ID (t.ex. p_... eller m_...)<input type="text" data-ed="embedRoomId" value="${esc(slide.embedRoomId)}" placeholder="p_..."></label></div>`
        : slide.layout === 'kpi-digest'
          ? `<div class="deck-field">KPI-kort (värde, rubrik, delta, källa/ursprung)
              <div style="display:grid;gap:6px;margin-top:4px" data-modal-kpi-list>
               ${(slide.kpis || [])
                .map(
                 (k, idx) => `<div class="deck-row" data-kpi-row="${idx}">
                  <input type="text" data-kpi-col="value" placeholder="Värde (t.ex. 304 MSEK)" value="${esc(k.value || '')}" style="flex:1">
                  <input type="text" data-kpi-col="label" placeholder="Rubrik" value="${esc(k.label || '')}" style="flex:1.2">
                  <input type="text" data-kpi-col="delta" placeholder="Delta" value="${esc(k.delta || '')}" style="flex:0.9">
                  <input type="text" data-kpi-col="source" placeholder="Källa / Ursprung" value="${esc(k.source || '')}" style="flex:1">
                  <button type="button" class="deck-btn sm" data-modal-kpi-del="${idx}" title="Ta bort rad">×</button>
                 </div>`
                )
                .join('')}
              </div>
              <button type="button" class="deck-btn sm" data-modal-kpi-add style="margin-top:6px;align-self:flex-start">+ Lägg till KPI-rad</button>
             </div>
             <label class="deck-field">Punkter under KPI-korten<textarea rows="3" data-ed="body">${esc(slide.body)}</textarea></label>`
          : slide.layout === 'spotlight'
            ? `<div class="deck-row"><label class="deck-field" style="flex:1">Datumbadge<input type="text" data-ed="spotBadge" value="${esc(slide.spotlight?.dateBadge || '')}"></label><label class="deck-field" style="flex:1">QR-länk (valfri URL)<input type="text" data-ed="spotQr" value="${esc(slide.spotlight?.qrUrl || '')}" placeholder="https://..."></label></div>
               <label class="deck-field">Faktarutor (ett per rad: Etikett | Värde)<textarea rows="3" data-ed="spotFacts">${esc(factsText)}</textarea></label>`
            : slide.layout === 'qa-live'
              ? `<label class="deck-field">Undertext på scen<input type="text" data-ed="qaSubprompt" value="${esc(slide.qaConfig?.subprompt || '')}"></label>`
              : slide.layout === 'toc'
                ? `<label class="deck-row" style="align-items:center;gap:8px;font-size:12px"><input type="checkbox" data-ed="showTocProgress" ${slide.showTocProgress ? 'checked' : ''}> Visa diskret kapitel-indikator i sidfoten på övriga slides</label>`
                : slide.layout === 'source-view'
                  ? (() => {
                     if (!Array.isArray(this.availableSources) && !this.availableSourcesLoading) void this.loadAvailableSources();
                     const srcOpts = Array.isArray(this.availableSources) ? this.availableSources : [];
                     const curId = slide.sourceBinding?.sourceId || '';
                     const curView = slide.sourceBinding?.viewId || 'v_approved';
                     const matched = srcOpts.find(s => s.id === curId);
                     const viewList =
                      Array.isArray(matched?.views) && matched.views.length
                       ? matched.views
                       : [
                          {id: 'v_all', name: 'Alla objekt'},
                          {id: 'v_approved', name: 'Godkända'},
                          {id: 'v_starred', name: '★ Stjärnmärkta'},
                          {id: 'v_public', name: 'Publikt godkända'}
                         ];
                     return `${srcOpts.length ? `<label class="deck-field">Välj Source-källa<select data-ed="sourcePicker"><option value="">– Välj en befintlig källa –</option>${srcOpts.map(s => `<option value="${esc(s.id)}" ${curId === s.id ? 'selected' : ''}>${s.starred ? '★ ' : ''}${esc(s.title || s.id)} (${Number(s.objectCount || 0)})</option>`).join('')}</select></label>` : ''}
                      <div class="deck-row"><label class="deck-field" style="flex:2">Source Rums-ID<input type="text" data-ed="sourceId" value="${esc(curId)}" placeholder="src_..."></label><label class="deck-field" style="flex:1">Vy<select data-ed="sourceViewId">${viewList.map(v => `<option value="${esc(v.id)}" ${curView === v.id ? 'selected' : ''}>${esc(v.name || v.id)}</option>`).join('')}</select></label></div>
                      <div class="deck-row"><label class="deck-field" style="flex:1">Visning<select data-ed="sourceLayout"><option value="gallery" ${slide.sourceBinding?.layout === 'gallery' ? 'selected' : ''}>Galleri</option><option value="cards" ${slide.sourceBinding?.layout === 'cards' ? 'selected' : ''}>Kort</option><option value="list" ${slide.sourceBinding?.layout === 'list' ? 'selected' : ''}>Lista</option></select></label><label class="deck-field" style="width:110px">Max antal<input type="number" min="1" max="40" data-ed="sourceLimit" value="${slide.sourceBinding?.limit || 12}"></label></div>`;
                    })()
                  : `<label class="deck-field">${slide.layout === 'quote' ? 'Citat' : 'Punkter / text (en per rad)'}<textarea rows="4" data-ed="body">${esc(slide.body)}</textarea></label>
                   ${slide.layout === 'quote' ? `<label class="deck-field">Avsändare<input type="text" data-ed="quoteAuthor" value="${esc(slide.quoteAuthor)}"></label>` : ''}`
    }
    <div class="deck-row">
     <label class="deck-field" style="flex:1">Visa i Agenda
      <select data-ed="includeInToc"><option value="auto" ${slide.includeInToc === 'auto' ? 'selected' : ''}>Auto</option><option value="true" ${slide.includeInToc === true ? 'selected' : ''}>Alltid med</option><option value="false" ${slide.includeInToc === false ? 'selected' : ''}>Uteslut</option></select>
     </label>
     <label class="deck-field" style="flex:1">Talare / Ägare<input type="text" data-ed="ownerName" value="${esc(slide.ownerName || '')}" placeholder="T.ex. Sälj / Viktor"></label>
     <label class="deck-field" style="width:90px">Tid (min)<input type="number" min="0" max="240" data-ed="estimatedMinutes" value="${slide.estimatedMinutes ?? ''}"></label>
     <label class="deck-field" style="flex:1">Sektionsgrupp<input type="text" data-ed="sectionGroup" value="${esc(slide.sectionGroup || '')}" placeholder="Valfri grupprubrik"></label>
    </div>
    <div class="deck-field">Accentfärg (${esc(getStudioTheme(this.activeThemeId()).label)})
     <div class="deck-row">${getThemePalette(this.activeThemeId())
      .map(
       c =>
        `<button type="button" class="deck-btn sm" data-ed-color="${c.hex}" style="background:${c.hex};color:#0f172a;border:${slide.accent === c.hex ? '2px solid #fff' : '1px solid transparent'}">${esc(c.label)}</button>`
      )
      .join('')}</div>
    </div>
    ${this.isAdmin ? `<label class="deck-field">Talaranteckningar (syns bara för facilitator)<textarea rows="2" data-ed="notes">${esc(slide.notes)}</textarea></label>` : ''}
    <div class="deck-row" style="justify-content:flex-end"><button type="button" class="deck-btn primary" data-ed-save>Spara slide</button></div>
   </div></div>`;
  }
  if (this.modalKind === 'context' && this.canInteractiveEdit) {
   const c = this.deckContext;
   const frozen = Boolean(c.frozenAt);
   const tokens = [
    '{{office.name}}',
    '{{meeting.date.long}}',
    '{{today.long}}',
    '{{period.range}}',
    '{{daysUntil:2026-12-12}}',
    '{{slide.number}} / {{slide.total}}'
   ];
   return `<div class="deck-modal-bg"><div class="deck-modal" role="dialog" aria-label="Möteskontext och smarta tokens">
    <div class="deck-modal-head"><strong>📅 Möteskontext &amp; Dynamiska Tokens</strong><button type="button" class="deck-btn sm" data-modal-close>Stäng (Esc)</button></div>
    <div class="deck-row">
     <label class="deck-field" style="flex:1">Kontor<input type="text" data-ctx="officeName" value="${esc(c.officeName)}" placeholder="T.ex. Kristianstad"></label>
     <label class="deck-field" style="flex:1">Mötesdatum<input type="date" data-ctx="meetingDate" value="${esc(c.meetingDate)}"></label>
     <label class="deck-field" style="width:110px">Tid<input type="text" data-ctx="meetingTime" value="${esc(c.meetingTime)}" placeholder="08:30"></label>
    </div>
    <div class="deck-row">
     <label class="deck-field" style="flex:1">Period från (förra mötet)<input type="date" data-ctx="periodStart" value="${esc(c.periodStart)}"></label>
     <label class="deck-field" style="flex:1">Period till<input type="date" data-ctx="periodEnd" value="${esc(c.periodEnd)}"></label>
    </div>
    <div class="deck-field">Klicka för att kopiera smart token till urklipp:
     <div class="deck-row">${tokens.map(t => `<button type="button" class="deck-btn sm" data-ctx-token="${esc(t)}" title="Förhandsvisning: ${esc(this.tok(t, slide, 0))}"><code>${esc(t)}</code> → ${esc(this.tok(t, slide, 0))}</button>`).join('')}</div>
    </div>
    <div class="deck-row" style="justify-content:space-between;margin-top:6px">
     <button type="button" class="deck-btn sm ${frozen ? 'primary' : ''}" data-ctx-freeze="${frozen ? 'unfreeze' : 'freeze'}">${frozen ? '🔓 Lås upp ögonblicksbild' : '🔒 Lås ögonblicksbild (arkiv)'}</button>
     <button type="button" class="deck-btn primary" data-ctx-save>Spara möteskontext</button>
    </div>
   </div></div>`;
  }
  if (this.modalKind === 'upcoming' && slide && this.canInteractiveEdit) {
   const b = slide.dataBinding || {};
   const allMap = new Map();
   for (const it of b.cachedItems ?? []) allMap.set(it.uid, it);
   for (const it of b.manualItems ?? []) allMap.set(it.uid, it);
   const allItems = [...allMap.values()].sort((a, x) => String(a.date || '9999').localeCompare(String(x.date || '9999')));
   const selectedSet = new Set(b.selectedUids ?? []);
   const ov = b.customOverrides || {};
   return `<div class="deck-modal-bg"><div class="deck-modal" role="dialog" aria-label="Kuratera kommande händelser" style="width:min(760px,100%)">
    <div class="deck-modal-head"><strong>✨ Välj händelser för ”Kommande”</strong><button type="button" class="deck-btn sm" data-modal-close>Stäng (Esc)</button></div>
    <div class="deck-row" style="justify-content:space-between">
     <div class="deck-row">
      <label class="deck-field" style="width:120px">Horisont (dagar)<input type="number" min="7" max="365" data-up="horizonDays" value="${b.horizonDays || 60}"></label>
      <label class="deck-field" style="width:140px">Visningsläge
       <select data-up="viewStyle">
        <option value="timeline" ${b.viewStyle === 'timeline' ? 'selected' : ''}>Tidslinje</option>
        <option value="cards" ${b.viewStyle === 'cards' ? 'selected' : ''}>Kort</option>
        <option value="list" ${b.viewStyle === 'list' ? 'selected' : ''}>Lista</option>
       </select>
      </label>
      <label class="deck-row" style="align-items:center;font-size:12px;margin-top:16px"><input type="checkbox" data-up="includeOutlook" ${b.includeOutlook !== false ? 'checked' : ''}> Inkludera Outlook</label>
     </div>
     <button type="button" class="deck-btn primary sm" data-up-sync ${this.upcomingSyncing ? 'disabled' : ''}>${this.upcomingSyncing ? 'Synkar…' : '↻ Synka C3/Outlook nu'}</button>
    </div>
    ${this.upcomingStatus ? `<div class="deck-pill">${esc(this.upcomingStatus)}</div>` : ''}
    <div class="deck-up-curate-list">
     ${
      allItems.length
       ? allItems
          .map(
           it => `<div class="deck-up-curate-row">
            <label class="deck-up-check"><input type="checkbox" data-up-pick="${esc(it.uid)}" ${selectedSet.has(it.uid) ? 'checked' : ''}><span><strong>${esc(it.date || 'Löpande')}</strong> · ${esc(it.title)} <small class="deck-up-src">${esc(EVENT_SOURCE_LABELS[it.source] ?? it.source)}</small></span></label>
            <div class="deck-row">
             <input type="text" data-up-note="${esc(it.uid)}" value="${esc(ov[it.uid]?.note || '')}" placeholder="Valfri egen kommentar på sliden…" style="flex:1;padding:4px 8px;border:1px solid rgba(148,163,184,.25);background:rgba(15,23,42,.85);color:#fff;font-size:12px">
             <button type="button" class="deck-btn sm" data-up-lift="${esc(it.uid)}" title="Skapa separat Spotlight-slide direkt efteråt">★ Lyft till Spotlight</button>
            </div>
           </div>`
          )
          .join('')
       : `<p class="deck-empty-hint">Inga hämtade händelser ännu — klicka <strong>↻ Synka C3/Outlook nu</strong> eller lägg till en egen nedan.</p>`
     }
    </div>
    <form class="deck-row" data-up-manual-form>
     <input type="date" name="mDate" style="width:140px;padding:6px 8px;border:1px solid rgba(148,163,184,.3);background:rgba(15,23,42,.9);color:#fff">
     <input type="text" name="mTitle" placeholder="+ Lägg till egen händelse…" style="flex:1;padding:6px 8px;border:1px solid rgba(148,163,184,.3);background:rgba(15,23,42,.9);color:#fff">
     <input type="text" name="mLoc" placeholder="Plats" style="width:120px;padding:6px 8px;border:1px solid rgba(148,163,184,.3);background:rgba(15,23,42,.9);color:#fff">
     <button type="submit" class="deck-btn sm">+ Lägg till</button>
    </form>
    <div class="deck-row">
     <label class="deck-field" style="flex:1">Fotnot (rutiner)<input type="text" data-up="routineFooter" value="${esc(b.routineFooter || '')}"></label>
     <label class="deck-field" style="flex:1">Avslutningsfråga<input type="text" data-up="promptFooter" value="${esc(b.promptFooter || '')}"></label>
    </div>
    <div class="deck-row" style="justify-content:flex-end"><button type="button" class="deck-btn primary" data-up-save>Verkställ &amp; stäng</button></div>
   </div></div>`;
  }
  if (this.modalKind === 'slash' && this.canAdd) {
   const q = (this.slashQuery || '').trim().toLowerCase();
   const commands = [
    {
     id: 'upcoming',
     title: 'Kommande aktiviteter (C3 + Outlook)',
     hint: 'Levande eventlista med Tidslinje / Kort'
    },
    {
     id: 'toc',
     title: 'Agenda (Auto-TOC)',
     hint: 'Uppdateras automatiskt från presentationens slides'
    },
    {
     id: 'kpi-digest',
     title: 'Siffror & KPI-kort',
     hint: 'Stora nyckeltal + källor (t.ex. Fredagsmejlet)'
    },
    {
     id: 'spotlight',
     title: 'Event-spotlight + QR',
     hint: 'Fakta-rutor (När/Var/Anmälan) + QR-kod'
    },
    {
     id: 'qa-live',
     title: 'Frågor? (Live Q&A + QR)',
     hint: 'Publik QR-kod + live frågekö'
    },
    {
     id: 'bullets',
     title: 'Punktlista / Text',
     hint: 'Klassisk innehållsslide'
    },
    {
     id: 'split',
     title: 'Två kolumner',
     hint: 'Jämförelse eller delat innehåll'
    },
    {
     id: 'quote',
     title: 'Citat / Highlight',
     hint: 'Stort citat eller huvudfråga'
    },
    {
     id: 'embed',
     title: `Inbäddat ${suiteName()}-rum`,
     hint: 'Live Pulse, Mindmap eller Board på sliden'
    },
    {
     id: 'source-view',
     title: 'Live Source-vy (Galleri / Kort)',
     hint: 'Dynamisk datavy kopplad till Concept | Source'
    },
    {
     id: 'title',
     title: 'Titelsida',
     hint: 'Stor rubrik + underrubrik'
    }
   ].filter(c => !q || c.title.toLowerCase().includes(q) || c.hint.toLowerCase().includes(q) || c.id.includes(q));
   return `<div class="deck-modal-bg"><div class="deck-modal" role="dialog" aria-label="Lägg till smart slide" style="width:min(540px,100%)">
    <div class="deck-modal-head"><strong>/ Lägg till smart slide</strong><button type="button" class="deck-btn sm" data-modal-close>Stäng (Esc)</button></div>
    <input type="text" data-slash-search value="${esc(this.slashQuery)}" placeholder="Sök slidetyp (t.ex. kommande, agenda, frågor, kpi)…" style="padding:8px 10px;border:1px solid rgba(148,163,184,.3);background:rgba(15,23,42,.9);color:#fff">
    <div class="deck-slash-list">${commands.map(c => `<button type="button" class="deck-slash-item" data-slash-add="${esc(c.id)}"><strong>/${esc(c.id)} · ${esc(c.title)}</strong><span>${esc(c.hint)}</span></button>`).join('')}</div>
   </div></div>`;
  }
  if (this.modalKind === 'qa') {
   const items = (this.doc?.qa ?? []).filter(q => q.slideId === slide?.id);
   return `<div class="deck-modal-bg"><div class="deck-modal" role="dialog" aria-label="Q&A för sliden">
    <div class="deck-modal-head"><strong>Q&amp;A · ${esc(slide?.title)}</strong><button type="button" class="deck-btn sm" data-modal-close>Stäng (Esc)</button></div>
    ${this.perms.allowQa || this.isAdmin ? `<form class="deck-row" data-qa-form><input type="text" name="qaText" placeholder="Ställ en fråga eller lämna en kommentar…" style="flex:1;padding:8px 10px;border-radius:8px;border:1px solid rgba(148,163,184,.3);background:rgba(15,23,42,.9);color:#fff"><button type="submit" class="deck-btn primary">Skicka</button></form>` : '<p style="color:#94a3b8;font-size:13px">Q&amp;A är tillfälligt pausat av facilitatorn.</p>'}
    ${items.length ? items.map(q => `<div class="deck-qa-item ${q.resolved ? 'resolved' : ''}"><div class="deck-row" style="justify-content:space-between"><strong>${esc(q.authorName)}</strong><div class="deck-row">${this.isAdmin ? `<button type="button" class="deck-btn sm" data-qa-res="${q.id}">${q.resolved ? 'Återöppna' : 'Besvarad'}</button>` : ''}${this.isAdmin || q.authorId === this.me?.id ? `<button type="button" class="deck-btn sm" data-qa-del="${q.id}">Ta bort</button>` : ''}</div></div><span>${esc(q.text)}</span></div>`).join('') : '<p style="color:#94a3b8;font-size:13px">Inga frågor på den här sliden ännu.</p>'}
   </div></div>`;
  }
  if (this.modalKind === 'report') {
   const md = deckToMarkdown(this.doc);
   const html = deckToHtml(this.doc);
   return `<div class="deck-modal-bg"><div class="deck-modal" role="dialog" aria-label="Rapport & Export">
    <div class="deck-modal-head"><strong>Rapport &amp; Export</strong><button type="button" class="deck-btn sm" data-modal-close>Stäng (Esc)</button></div>
    <div class="deck-row"><button type="button" class="deck-btn sm ${this.reportTab === 'html' ? 'primary' : ''}" data-rep-tab="html">HTML</button><button type="button" class="deck-btn sm ${this.reportTab === 'md' ? 'primary' : ''}" data-rep-tab="md">Markdown</button></div>
    ${this.reportTab === 'html' ? `<iframe class="deck-rep-frame" srcdoc="${esc(html)}"></iframe>` : `<pre class="deck-rep-pre">${esc(md)}</pre>`}
    <div class="deck-row"><button type="button" class="deck-btn sm" data-rep-copy>Kopiera Markdown</button><button type="button" class="deck-btn sm primary" data-rep-dl>Ladda ner HTML</button></div>
   </div></div>`;
  }
  if (this.modalKind === 'facilitate' && this.isAdmin) {
   const wm = this.doc?.watermark ?? {preset: 'none', text: ''};
   const p = this.perms;
   return `<div class="deck-modal-bg"><div class="deck-modal" role="dialog" aria-label="Facilitera · ${esc(toolFullName('deck'))}">
    <div class="deck-modal-head"><strong>Facilitera · ${esc(toolFullName('deck'))}</strong><button type="button" class="deck-btn sm" data-modal-close>Stäng (Esc)</button></div>
    <div class="deck-field">Behörigheter &amp; Live-bygge (vem får göra vad?)
     <div class="deck-row">
      <button type="button" class="deck-btn sm ${p.editMode === 'admin' ? 'primary' : ''}" data-perm-edit="admin">Endast facilitator</button>
      <button type="button" class="deck-btn sm ${p.editMode === 'add_only' ? 'primary' : ''}" data-perm-edit="add_only">Alla lägger till punkter/slides</button>
      <button type="button" class="deck-btn sm ${p.editMode === 'collab' ? 'primary' : ''}" data-perm-edit="collab">Live-bygge (alla redigerar &amp; flyttar)</button>
     </div>
    </div>
    <div class="deck-field">Navigering &amp; Interaktion
     <div class="deck-row">
      <button type="button" class="deck-btn sm ${p.navMode === 'free' ? 'primary' : ''}" data-perm-nav="free">Fri bläddring</button>
      <button type="button" class="deck-btn sm ${p.navMode === 'follow' ? 'primary' : ''}" data-perm-nav="follow">Följ ledare</button>
      <button type="button" class="deck-btn sm ${p.allowQa ? 'primary' : ''}" data-perm-qa="${p.allowQa ? '0' : '1'}">Q&amp;A: ${p.allowQa ? 'På' : 'Av'}</button>
      <button type="button" class="deck-btn sm ${p.allowReactions ? 'primary' : ''}" data-perm-rx="${p.allowReactions ? '0' : '1'}">Reaktioner: ${p.allowReactions ? 'På' : 'Av'}</button>
     </div>
    </div>
    <div class="deck-field">Tema
     <div class="deck-row">${SUITE_THEMES.map(t => `<button type="button" class="deck-btn sm ${this.activeThemeId() === t.id ? 'primary' : ''}" data-fac-theme="${t.id}">${esc(t.label)}</button>`).join('')}</div>
    </div>
    <div class="deck-field">Timer
     <div class="deck-row"><button type="button" class="deck-btn sm" data-fac-timer="60000">⏱ 1 min</button><button type="button" class="deck-btn sm" data-fac-timer="180000">⏱ 3 min</button><button type="button" class="deck-btn sm" data-fac-timer="300000">⏱ 5 min</button><button type="button" class="deck-btn sm" data-fac-timer="0">Stoppa</button></div>
    </div>
    <div class="deck-field">Vattenmärke
     <div class="deck-row"><button type="button" class="deck-btn sm ${wm.preset === 'none' ? 'primary' : ''}" data-fac-wm="none">Inget</button><button type="button" class="deck-btn sm ${wm.preset === 'consid' ? 'primary' : ''}" data-fac-wm="consid">Consid-logotyp</button><input type="text" data-fac-wm-text value="${esc(wm.text || '')}" placeholder="Valfri text…" style="flex:1;padding:6px 10px;border-radius:8px;border:1px solid rgba(148,163,184,.3);background:rgba(15,23,42,.9);color:#fff"><button type="button" class="deck-btn sm" data-fac-wm="save">Verkställ</button></div>
    </div>
    <div class="deck-row" style="justify-content:flex-end;margin-top:6px"><button type="button" class="deck-btn primary" data-fac-save-close>Spara &amp; stäng</button></div>
   </div></div>`;
  }
  return '';
 }

 render() {
  if (!this.shell) return;
  const keepStageFocus = Boolean(this.root?.activeElement?.classList?.contains('deck-stage-main'));
  if (!this.doc) {
   this.clearLiveClockTimer();
   const theme = this.activeThemeId();
   applyStudioTheme(this.shell, theme);
   const pending = describeDeckPendingView({
    timedOut: this.connectTimedOut,
    error: this.connectError,
    roomId: this.roomId,
    creating: this.rescueCreating
   });
   if (pending.mode === 'loading') {
    this.shell.innerHTML = `<div class="deck-stage-wrap"><div class="deck-loading" role="status" aria-live="polite"><span class="deck-spinner" aria-hidden="true"></span><span>${esc(pending.title)}</span></div></div>`;
    return;
   }
   this.shell.innerHTML = `
    <div class="deck-stage-wrap">
     <section class="deck-rescue" role="alert">
      <h2>${esc(pending.title)}</h2>
      <p>${esc(pending.detail)}</p>
      <div class="deck-rescue-actions">
       <button type="button" class="deck-btn primary" data-rescue="retry">Försök igen</button>
       <button type="button" class="deck-btn" data-rescue="open">Öppna annat dokument</button>
       <button type="button" class="deck-btn" data-rescue="create" ${pending.creating ? 'disabled' : ''}>${pending.creating ? 'Skapar…' : 'Skapa ny Deck'}</button>
       <button type="button" class="deck-btn" data-rescue="local">Fortsätt lokalt</button>
      </div>
     </section>
    </div>
   `;
   this.shell.querySelector('[data-rescue="retry"]')?.addEventListener('click', () => this.connect());
   this.shell.querySelector('[data-rescue="local"]')?.addEventListener('click', () => this.initLocalDoc());
   this.shell.querySelector('[data-rescue="open"]')?.addEventListener('click', () => {
    const ev = new CustomEvent('studio-open-picker', {
     bubbles: true,
     composed: true,
     cancelable: true,
     detail: {tool: 'deck'}
    });
    this.dispatchEvent(ev);
    if (!ev.defaultPrevented && !this.hasAttribute('in-studio') && globalThis.location) {
     globalThis.location.href = this.getAttribute('home-url') || '/';
    }
   });
   this.shell.querySelector('[data-rescue="create"]')?.addEventListener('click', () => {
    void this.createNewDeckFromRescue();
   });
   return;
  }
  const theme = this.activeThemeId();
  const themeDef = getStudioTheme(theme);
  const surface = this.getAttribute('surface') || this.doc.surface || themeDef.surface || 'nebula';
  const useCustomSurface = Boolean(this.getAttribute('surface') || this.doc.surface);
  applyStudioTheme(this.shell, theme);
  if (this.docBarEl) {
   applyStudioTheme(this.docBarEl, theme);
   this.docBarEl.hidden = Boolean(this.presenting);
  }
  this.docBar?.sync();
  this.shell.setAttribute('data-surface', surface);
  this.shell.setAttribute('data-font', this.master.font || 'consid');
  this.shell.classList.toggle('presenting', this.presenting);

  const slides = Array.isArray(this.doc.slides) ? this.doc.slides : [];
  const curId = this.currentSlideId;
  const curIdx = Math.max(
   0,
   slides.findIndex(s => s.id === curId)
  );
  const slide = slides[curIdx] ?? slides[0];
  if (this._lastRenderedSlideId && slide?.id !== this._lastRenderedSlideId) {
   this.selectedBlockIds = new Set();
   this.activeFreeBlockId = null;
   this._embedPickerSlideId = null;
  }
  this._lastRenderedSlideId = slide?.id ?? null;
  if (slide) {
   const validFree = new Set((slide.freeBlocks || []).map(b => b.id));
   for (const tok of [...this.selectedBlockIds]) {
    if (tok.startsWith('free:') && !validFree.has(tok.slice(5))) this.selectedBlockIds.delete(tok);
   }
   if (this.activeFreeBlockId && !validFree.has(this.activeFreeBlockId)) this.activeFreeBlockId = null;
  }
  const canStepNav = !(this.perms.navMode === 'follow' && !this.isAdmin);
  const canPrevSlide = canStepNav && curIdx > 0;
  const canNextSlide = canStepNav && curIdx < slides.length - 1;
  const qaList = Array.isArray(this.doc.qa) ? this.doc.qa : [];
  const slideQaCount = qaList.filter(q => q.slideId === slide?.id && !q.resolved).length;
  const followingOther = !this.isAdmin && this.perms.navMode !== 'follow' && curId !== this.doc.activeSlideId;
  const wmHtml = renderWatermarkMarkup(this.doc.watermark);
  const animateTx = slide && this.lastAnimatedSlideId !== slide.id ? `tr-${slide.transition || 'slide'}` : '';
  this.lastAnimatedSlideId = slide?.id ?? null;
  const hasOffsets = slide?.offsets && Object.keys(slide.offsets).length > 0;
  const revealTotal = this.getRevealTotal(slide);
  const atRevealEnd = slide && slide.revealMode !== 'all' && (slide.revealStep ?? 0) >= revealTotal && revealTotal > 0;
  const m = this.master;
  const ctx = this.deckContext;
  const todayIso = toIsoDateStockholm(new Date());
  const isPastUnfrozen = Boolean(this.isAdmin && !this.presenting && !ctx.frozenAt && ctx.meetingDate && ctx.meetingDate < todayIso);
  const effectiveSize = slide?.stageSize || m.stageSize || {w: 960, h: 540};
  const showChapterBar = slides.some(s => s.layout === 'toc' && s.showTocProgress) && slide?.layout !== 'toc' && slide?.layout !== 'title';
  const tocProgress = showChapterBar ? computeAutoToc(this.doc, {fallbackOfficeName: this.officeFallback}) : null;
  const saveUi = describeSaveState(this.saveState);
  const headerMeta = this.buildZoneMeta(m.zones.header);
  const footerMeta = this.buildZoneMeta(m.zones.footer);
  const leftMeta = this.buildZoneMeta(m.zones.leftZone, {isSide: true});
  const rightMeta = this.buildZoneMeta(m.zones.rightZone, {isSide: true});
  const contentMeta = this.buildZoneMeta(m.zones.content);
  const headerNum = this.renderSlideNumberBadge(m, curIdx, slides.length, 'header');
  const footerNum = this.renderSlideNumberBadge(m, curIdx, slides.length, 'footer');
  const cornerNum =
   ['bottom-right', 'bottom-left', 'top-right', 'top-left'].map(pos => this.renderSlideNumberBadge(m, curIdx, slides.length, pos)).find(Boolean) || '';
  const showHeader = Boolean(m.header || headerNum);
  const showFooter = Boolean(m.footer || m.showDeckTitleInFooter || footerNum);
  const masterDrawerHtml = this.renderMasterDrawer(slide, curIdx, slides.length);

  this.shell.innerHTML = `
   <div class="deck-backdrop"><div class="deck-orb a"></div><div class="deck-orb b"></div></div>
   ${useCustomSurface ? renderSurfaceBackdrop(surface) : renderThemeBackdrop(theme)}
   <div class="suite-watermark" aria-hidden="true" ${wmHtml ? '' : 'hidden'}>${wmHtml}</div>
   <div class="deck-floats" aria-hidden="true"></div>
   <header class="deck-bar">
    <span class="deck-badge">${esc(toolFullName('deck'))}</span>
    <span class="deck-title">${this.renderChromeTokens(this.doc.title, slide, curIdx)}</span>
    <span class="deck-pill">${curIdx + 1} / ${slides.length}</span>
    ${ctx.frozenAt ? `<span class="deck-pill deck-frozen-pill" title="Fryst ögonblicksbild (${esc(ctx.frozenAt.slice(0, 10))})">🔒 Arkivkopia</span>` : ''}
    <span class="deck-pill" data-deck-timer ${this.doc.timer?.endsAt ? '' : 'hidden'}></span>
    ${followingOther ? `<button type="button" class="deck-btn sm primary" data-act="sync">Hoppa till ledare</button>` : ''}
    <div class="suite-theme-wrap">
     <button type="button" class="deck-btn sm ${this.themePopOpen ? 'primary' : ''}" data-act="theme-pop" aria-haspopup="menu" aria-expanded="${this.themePopOpen ? 'true' : 'false'}" title="Byt tema i ett klick">🎨 ${esc(themeDef.shortLabel)}</button>
     ${this.themePopOpen ? `<div class="suite-theme-pop" role="menu" aria-label="Välj tema">${renderThemePickerOptions(theme, {attrName: 'data-deck-theme-opt'})}</div>` : ''}
    </div>
    ${this.canInteractiveEdit ? `<select class="deck-btn sm" data-surface-select aria-label="Bakgrundsyta">${SUITE_SURFACES.map(sf => `<option value="${sf.id}" ${surface === sf.id ? 'selected' : ''}>🌌 ${esc(sf.label)}</option>`).join('')}</select>` : ''}
    <span class="suite-history-group" role="group" aria-label="Historik"><button type="button" class="suite-history-btn" data-act="undo" ${!this.canInteractiveEdit || !this.history.canUndo() ? 'disabled' : ''} title="Ångra (Ctrl+Z)">↶</button><button type="button" class="suite-history-btn" data-act="redo" ${!this.canInteractiveEdit || !this.history.canRedo() ? 'disabled' : ''} title="Gör om (Ctrl+Y)">↷</button></span>
    <button type="button" class="suite-save-btn" data-act="save" data-save-state="${esc(this.saveState || 'saved')}" title="${esc(saveUi.title)}">💾 <span>${esc(saveUi.label)}</span></button>
    ${
     this.canInteractiveEdit
      ? `<button type="button" class="deck-btn sm ${this.insertTool === 'heading' ? 'primary' : ''}" data-act="insert-heading" title="Klicka var som helst på sliden för rubrik">H+ Rubrik</button><button type="button" class="deck-btn sm ${this.insertTool === 'text' ? 'primary' : ''}" data-act="insert-text" title="Klicka var som helst på sliden för text">T+ Text</button><button type="button" class="deck-btn sm" data-act="edit">Redigera</button><button type="button" class="deck-btn sm" data-act="context" title="Möteskontext, datum, tokens &amp; ögonblicksbild">📅 Kontext</button><button type="button" class="deck-btn sm ${this.showEffectsBar ? 'primary' : ''}" data-act="toggle-fx" title="Visa/dölj animationskontroller">✨ Effekter</button><button type="button" class="deck-btn sm ${this.modalKind === 'master' ? 'primary' : ''}" data-act="master">🎨 Master</button><button type="button" class="deck-btn sm" data-act="open-ai" title="Fixa slide med Gemini AI (Ctrl+J)">✦ AI</button>`
      : ''
    }
    <button type="button" class="deck-btn sm" data-act="finder" title="Infoga objekt, media, mallar eller datakällor">+ Infoga</button>
    <button type="button" class="deck-btn sm" data-act="search" title="Sök och filtrera (Ctrl+F)">🔍</button>
    <button type="button" class="deck-btn sm" data-act="qa">Q&amp;A (${slideQaCount})</button>
    <button type="button" class="deck-btn sm" data-act="send-slide" title="Skicka denna slide till Notes, Board, Mind eller Pulse">Skicka ↗</button>
    <button type="button" class="deck-btn sm" data-act="qr" title="QR-kod &amp; länk till denna presentation">QR</button>
    <button type="button" class="deck-btn sm ${!this.presenting ? 'primary' : ''}" data-act="preview-mode">Förhandsvisning</button>
    <button type="button" class="deck-btn sm ${this.presenting ? 'primary' : ''}" data-act="present">Presentera</button>
    <button type="button" class="deck-btn sm" data-act="report">Rapport</button>
    ${this.isAdmin ? `<button type="button" class="deck-btn sm" data-act="facilitate">Facilitera</button>` : ''}
   </header>
   ${this.presenting ? `<button type="button" class="deck-btn sm deck-present-exit" data-act="exit-present">Avsluta presentation (Esc)</button>` : ''}
   <main class="deck-stage-wrap ${masterDrawerHtml ? 'has-drawer' : ''}">
    <div class="deck-stage-main" tabindex="-1">
     <div class="deck-margin-nav prev${canPrevSlide ? '' : ' is-disabled'}" data-margin-nav="-1" aria-hidden="true" title="Föregående slide">‹</div>
     <div class="deck-margin-nav next${canNextSlide ? '' : ' is-disabled'}" data-margin-nav="1" aria-hidden="true" title="Nästa slide">›</div>
     ${isPastUnfrozen ? `<div class="deck-freeze-banner"><span>Mötet (${esc(ctx.meetingDate)}) har passerat — vill du frysa datum &amp; siffror som arkivkopia?</span><button type="button" class="deck-btn sm primary" data-act="freeze-now">🔒 Lås ögonblicksbild</button></div>` : ''}
     ${
      this.canInteractiveEdit && slide && this.showEffectsBar
       ? `<div class="deck-quick-bar">
          <strong>Inuti slide:</strong>
          ${DECK_REVEAL_MODES.map(r => `<button type="button" class="deck-btn sm ${slide.revealMode === r ? 'primary' : ''}" data-q-reveal="${r}">${esc(REVEAL_LABELS[r])}</button>`).join('')}
          ${slide.revealMode !== 'all' ? `<button type="button" class="deck-btn sm" data-q-step="1">↓ Nästa (${Math.min(slide.revealStep ?? 0, revealTotal)}/${revealTotal})</button><button type="button" class="deck-btn sm" data-q-step="all">Alla</button><button type="button" class="deck-btn sm" data-q-step="0">0</button>` : ''}
          <span style="opacity:.4">|</span>
          <strong>Mellan slides:</strong>
          ${DECK_TRANSITIONS.map(t => `<button type="button" class="deck-btn sm ${slide.transition === t ? 'primary' : ''}" data-q-tx="${t}">${esc(TRANSITION_LABELS[t])}</button>`).join('')}
          <span style="opacity:.4">|</span>
          <button type="button" class="deck-btn sm" data-q-resize-scope title="Växla om drag-resize gäller hela presentationen eller bara denna slide">${this.resizeMode === 'slide' ? '📐 Resize: Denna slide' : '📐 Resize: Alla slides'}</button>
          ${hasOffsets ? `<button type="button" class="deck-btn sm" data-q-reset-pos>Återställ placering</button>` : ''}
         </div>`
       : ''
     }
     ${
      slide
       ? `<article class="deck-slide deck-slide-resizable layout-${esc(slide.layout)} ${animateTx} ${this.insertTool ? 'insert-armed' : ''}" style="--slide-accent:${esc(slide.accent)};--stage-w:${effectiveSize.w}px;--stage-h:${effectiveSize.h}px">
          ${showHeader ? `<header class="deck-master-header ${headerMeta.cls}" style="${esc(headerMeta.style)}"><span>${this.renderChromeTokens(m.header, slide, curIdx)}</span>${headerNum}</header>` : ''}
          <div class="deck-master-sides">
           ${m.leftZone ? `<aside class="deck-master-side ${leftMeta.cls}" style="${esc(leftMeta.style)}"><span>${this.renderChromeTokens(m.leftZone, slide, curIdx)}</span></aside>` : ''}
           <div class="deck-master-content ${contentMeta.cls}" style="${esc(contentMeta.style)}">${this.renderSlideBody(slide, curIdx)}</div>
           ${m.rightZone ? `<aside class="deck-master-side right ${rightMeta.cls}" style="${esc(rightMeta.style)}"><span>${this.renderChromeTokens(m.rightZone, slide, curIdx)}</span></aside>` : ''}
          </div>
          ${showFooter ? `<footer class="deck-master-footer ${footerMeta.cls}" style="${esc(footerMeta.style)}">${m.footer ? `<span>${this.renderChromeTokens(m.footer, slide, curIdx)}</span>` : ''}${m.showDeckTitleInFooter ? `<span class="deck-master-title-foot">${this.renderChromeTokens(this.doc.title, slide, curIdx)}</span>` : ''}${footerNum}</footer>` : ''}
          ${cornerNum}
          ${tocProgress?.items?.length ? `<nav class="deck-chapter-bar" aria-label="Agenda-översikt">${tocProgress.items.map(it => `<button type="button" class="deck-chap ${it.isCurrent ? 'on' : ''}" data-toc-jump="${esc(it.slideId)}">${it.number}. ${esc(it.title)}</button>`).join('')}</nav>` : ''}
          ${this.renderAutoBadgeHtml(slide)}
          ${this.renderFreeBlocksHtml(slide, curIdx)}
          ${atRevealEnd ? `<div class="deck-speaker-hint">✓ Sista objektet · → Nästa slide</div>` : ''}
          ${this.canInteractiveEdit ? `<div class="deck-stage-resize" data-stage-resize title="Dra för att ändra presentationsytans storlek"></div>` : ''}
         </article>`
       : ''
     }
     <div class="deck-controls">
      <button type="button" class="deck-btn sm" data-act="prev" ${curIdx <= 0 || (this.perms.navMode === 'follow' && !this.isAdmin) ? 'disabled' : ''}>← Föregående slide</button>
      ${slide && slide.revealMode !== 'all' ? `<button type="button" class="deck-btn sm" data-act="rev-prev">↑</button><button type="button" class="deck-btn sm" data-act="rev-next">↓ (${Math.min(slide.revealStep ?? 0, revealTotal)}/${revealTotal})</button>` : ''}
      ${(this.presenting || !this.canInteractiveEdit) && this.perms.allowReactions ? `<div class="deck-rx-bar">${RX_EMOJIS.map(em => `<button type="button" class="deck-rx-btn" data-rx="${em}" aria-label="Reagera med ${em}">${em}</button>`).join('')}</div>` : ''}
      <button type="button" class="deck-btn sm" data-act="next" ${curIdx >= slides.length - 1 || (this.perms.navMode === 'follow' && !this.isAdmin) ? 'disabled' : ''}>Nästa slide →</button>
     </div>
     ${this.isAdmin && slide?.notes && !this.presenting ? `<aside class="deck-notes"><strong>Talaranteckningar:</strong> ${esc(slide.notes)}</aside>` : ''}
    </div>
    ${masterDrawerHtml}
   </main>
   <footer class="deck-strip">
    ${slides
     .map((s, i) => {
      const thumbAuto = getSlideAutoStatus(s, this.doc)?.isAuto;
      return `<button type="button" class="deck-thumb ${s.id === slide?.id ? 'on' : ''} ${this.selectedIds.has(s.id) ? 'multi-selected' : ''} ${s.hidden ? 'is-hidden-slide' : ''}" ${this.canInteractiveEdit ? 'draggable="true"' : ''} data-goto="${esc(s.id)}"><small><span>${i + 1} · ${esc(LAYOUT_LABELS[s.layout] ?? s.layout)}</span>${thumbAuto ? `<span class="deck-thumb-pulse" title="Uppdateras automatiskt"></span>` : ''}</small><b>${esc(this.tok(s.title, s, i))}</b></button>`;
     })
     .join('')}
    ${this.canAdd && !this.presenting ? `<button type="button" class="deck-btn sm primary" data-act="slash-open" title="Öppna snabbmeny för smarta slides (/)">+ Smart slide (/)</button><button type="button" class="deck-btn sm" data-act="add-slide">+ Ny slide</button><button type="button" class="deck-btn sm" data-act="import-pptx" title="Importera slides från PowerPoint (.pptx)">Importera .pptx</button>` : ''}
    ${this.isAdmin && slides.length > 1 && !this.presenting ? `<button type="button" class="deck-btn sm" data-act="del-slide">Ta bort aktiv</button>` : ''}
   </footer>
   <div class="deck-bulk-wrap" hidden></div>
   ${this.renderModal(slide)}
  `;

  this.updateTimerChip();
  this.syncLiveClockTimer(slide);

  const embedHost = this.shell.querySelector('[data-embed-mount]');
  if (embedHost && slide?.embedRoomId) {
   const tool = slide.embedTool === 'mindmap' ? 'mindmap' : slide.embedTool === 'whiteboard' ? 'whiteboard' : slide.embedTool === 'ark' ? 'ark' : 'pulse';
   const cacheKey = `${slide.id}:${tool}:${slide.embedRoomId}`;
   let el = this._embedCache?.key === cacheKey ? this._embedCache.el : null;
   if (!el) {
    const tag = tool === 'mindmap' ? 'emergens-mindmap' : tool === 'whiteboard' ? 'emergens-whiteboard' : tool === 'ark' ? 'emergens-ark' : 'emergens-pulse';
    el = document.createElement(tag);
    el.setAttribute(tool === 'whiteboard' ? 'board' : 'room', slide.embedRoomId);
    el.setAttribute('server', this.server);
    el.setAttribute('mode', tool === 'ark' ? 'widget' : 'card');
    if (tool === 'whiteboard') el.setAttribute('no-qr', '');
    if (this.getAttribute('ticket')) el.setAttribute('ticket', this.getAttribute('ticket'));
    if (this.getAttribute('admin-key')) el.setAttribute('admin-key', this.getAttribute('admin-key'));
    this._embedCache = {key: cacheKey, el};
   }
   el.setAttribute('name', this.me?.name || 'Deltagare');
   el.setAttribute('theme', theme);
   embedHost.append(el);
   if (this.canInteractiveEdit && !this.presenting) {
    const pill = document.createElement('div');
    pill.className = 'deck-embed-pill';
    pill.innerHTML = `<button type="button" class="deck-btn sm" data-embed-switch="${esc(slide.id)}" title="Byt inbäddat rum">Byt rum</button><button type="button" class="deck-btn sm" data-embed-open="${esc(slide.embedRoomId)}" title="Öppna i eget fönster">Öppna ↗</button>`;
    embedHost.append(pill);
    if (this._embedPickerSlideId === slide.id) {
     const overlayHost = document.createElement('div');
     overlayHost.className = 'deck-embed-overlay-wrap';
     overlayHost.innerHTML = this.renderEmbedPickerHtml(slide, {isOverlay: true});
     embedHost.append(overlayHost);
    }
    this.bindEmbedPickerEvents(embedHost, slide);
   }
   embedHost.addEventListener('pointerenter', () => {
    const focused = this.root.activeElement;
    if (focused?.dataset?.inlineField) focused.blur();
   });
   embedHost.addEventListener('pointerdown', e => {
    e.stopPropagation();
    const focused = this.root.activeElement;
    if (focused?.dataset?.inlineField) focused.blur();
   });
  } else if (embedHost) {
   this._embedCache = null;
   if (this.canInteractiveEdit && !this.presenting && slide) {
    this.ensureGraphCatalog();
    embedHost.innerHTML = this.renderEmbedPickerHtml(slide, {isOverlay: false});
    this.bindEmbedPickerEvents(embedHost, slide);
   } else {
    embedHost.innerHTML = `<div class="deck-embed-empty">Inget inbäddat rum valt ännu.</div>`;
   }
  } else {
   this._embedCache = null;
  }

  this.wireEvents(slide, revealTotal);
  const shouldFocusStageMain = (keepStageFocus || this._pendingFocusStageMain) && !this.pendingFocusFreeBlockId && !this.pendingFocusSelector;
  this._pendingFocusStageMain = false;
  if (this.pendingFocusFreeBlockId) {
   const targetId = this.pendingFocusFreeBlockId;
   this.pendingFocusFreeBlockId = null;
   const el = this.shell.querySelector(`[data-free-block-text="${targetId}"]`);
   if (el) this.focusEditableElement(el);
  }
  if (this.pendingFocusSelector) {
   const selStr = this.pendingFocusSelector;
   this.pendingFocusSelector = null;
   const el = this.shell.querySelector(selStr);
   if (el) this.focusEditableElement(el, {atEnd: false});
  }
  if (shouldFocusStageMain) {
   this.focusStageMain();
  }
  this.renderBulkBar();
  this.applySearchState();
  if (this._searchCtrl?.isOpen()) this._searchCtrl.refreshPeople();
  this._prevRevealSlideId = slide?.id ?? null;
  this._prevRevealStep = slide?.revealStep ?? 0;
  if (!this.presenting) syncIdleFooter(this.shell, this, 'deck');
 }

 wireEvents(slide, revealTotal) {
  this.shell.querySelector('[data-act="finder"]')?.addEventListener('click', () => this.openFinder());
  this.shell.querySelector('[data-act="search"]')?.addEventListener('click', () => this.openSearch());
  this.shell.querySelector('[data-act="theme-pop"]')?.addEventListener('click', e => {
   e.stopPropagation();
   this.themePopOpen = !this.themePopOpen;
   this.render();
  });
  this.shell.querySelectorAll('[data-deck-theme-opt]').forEach(btn => {
   btn.addEventListener('click', e => {
    e.stopPropagation();
    this.setThemeInstant(btn.dataset.deckThemeOpt);
   });
  });
  this.shell.querySelector('[data-surface-select]')?.addEventListener('change', e => {
   this.op({type: 'deck.surface', surface: e.target.value});
  });
  this.shell.querySelector('[data-act="prev"]')?.addEventListener('click', () => this.stepSlide(-1));
  this.shell.querySelector('[data-act="next"]')?.addEventListener('click', () => this.stepSlide(1));
  this.shell.querySelector('[data-act="rev-prev"]')?.addEventListener('click', () => this.stepReveal(-1));
  this.shell.querySelector('[data-act="rev-next"]')?.addEventListener('click', () => this.stepReveal(1));
  this.shell.querySelector('[data-act="undo"]')?.addEventListener('click', () => this.undo());
  this.shell.querySelector('[data-act="redo"]')?.addEventListener('click', () => this.redo());
  this.shell.querySelector('[data-act="save"]')?.addEventListener('click', () => void this.saveNow());
  this.shell.querySelector('[data-act="sync"]')?.addEventListener('click', () => {
   this.localSlideId = this.doc.activeSlideId;
   this.render();
  });
  this.shell.querySelector('[data-act="preview-mode"]')?.addEventListener('click', () => {
   this.presenting = false;
   this.render();
  });
  this.shell.querySelector('[data-act="present"]')?.addEventListener('click', () => {
   this.presenting = true;
   this.modalKind = null;
   this.render();
  });
  this.shell.querySelector('[data-act="exit-present"]')?.addEventListener('click', () => {
   this.presenting = false;
   this.render();
  });
  this.shell.querySelector('[data-act="edit"]')?.addEventListener('click', () => {
   this.modalKind = 'edit';
   this.render();
  });
  this.shell.querySelector('[data-act="toggle-fx"]')?.addEventListener('click', () => {
   this.showEffectsBar = !this.showEffectsBar;
   this.render();
  });
  this.shell.querySelector('[data-act="insert-heading"]')?.addEventListener('click', () => {
   this.insertTool = this.insertTool === 'heading' ? null : 'heading';
   this.render();
  });
  this.shell.querySelector('[data-act="insert-text"]')?.addEventListener('click', () => {
   this.insertTool = this.insertTool === 'text' ? null : 'text';
   this.render();
  });
  this.shell.querySelector('[data-act="master"]')?.addEventListener('click', () => {
   this.modalKind = this.modalKind === 'master' ? null : 'master';
   this.render();
  });
  this.shell.querySelector('[data-act="open-ai"]')?.addEventListener('click', () => {
   this.openAiAssistant();
  });
  this.shell.querySelector('[data-act="context"]')?.addEventListener('click', () => {
   this.modalKind = 'context';
   this.render();
  });
  this.shell.querySelector('[data-act="slash-open"]')?.addEventListener('click', () => {
   this.modalKind = 'slash';
   this.slashQuery = '';
   this.render();
  });
  this.shell.querySelector('[data-act="freeze-now"]')?.addEventListener('click', () => {
   this.op({type: 'deck.context.set', action: 'freeze'});
  });
  this.shell.querySelector('[data-act="open-upcoming"]')?.addEventListener('click', () => {
   this.modalKind = 'upcoming';
   this.upcomingStatus = null;
   this.render();
  });
  this.shell.querySelector('[data-act="sync-upcoming"]')?.addEventListener('click', () => this.syncUpcomingEvents(slide));
  this.shell.querySelectorAll('[data-source-freeze]').forEach(b =>
   b.addEventListener('click', () => {
    const sid = b.dataset.sourceFreeze;
    const targetSlide = this.doc?.slides?.find(s => s.id === sid);
    const bind = targetSlide?.sourceBinding;
    if (!bind) return;
    const cacheKey = `${bind.sourceId}:${bind.viewId || 'v_approved'}:${bind.limit || 12}`;
    const cached = this.sourceViewCache.get(cacheKey);
    this.op({
     type: 'slide.freezeSource',
     slideId: sid,
     action: 'freeze',
     snapshotItems: cached?.items || bind.snapshotItems || []
    });
   })
  );
  this.shell.querySelectorAll('[data-source-unfreeze]').forEach(b =>
   b.addEventListener('click', () => {
    const sid = b.dataset.sourceUnfreeze;
    this.op({
     type: 'slide.freezeSource',
     slideId: sid,
     action: 'unfreeze'
    });
   })
  );
  this.shell.querySelectorAll('[data-source-refresh]').forEach(b =>
   b.addEventListener('click', () => {
    const sid = b.dataset.sourceRefresh;
    const targetSlide = this.doc?.slides?.find(s => s.id === sid);
    if (targetSlide?.sourceBinding)
     void this.fetchLiveSourceView(targetSlide.sourceBinding, {
      force: true
     });
   })
  );
  this.shell.querySelectorAll('[data-toc-jump]').forEach(b =>
   b.addEventListener('click', () => {
    const id = b.dataset.tocJump;
    if (!id) return;
    if (this.isAdmin) this.op({type: 'slide.goto', slideId: id});
    else {
     this.localSlideId = id;
     this.render();
    }
   })
  );
  this.shell.querySelectorAll('[data-toc-hide]').forEach(b =>
   b.addEventListener('click', e => {
    e.stopPropagation();
    const id = b.dataset.tocHide;
    if (id)
     this.op({
      type: 'slide.update',
      slideId: id,
      patch: {includeInToc: false}
     });
   })
  );
  this.shell.querySelectorAll('[data-lift-uid]').forEach(b =>
   b.addEventListener('click', async e => {
    e.stopPropagation();
    const uid = b.dataset.liftUid;
    const pool = [...(slide?.dataBinding?.cachedItems ?? []), ...(slide?.dataBinding?.manualItems ?? [])];
    const item = pool.find(it => it.uid === uid);
    if (!item) return;
    await this.op({
     type: 'slide.createFromEvent',
     afterId: slide.id,
     event: item
    });
   })
  );
  this.shell.querySelectorAll('[data-qa-resolve-inline]').forEach(b =>
   b.addEventListener('click', () =>
    this.op({
     type: 'qa.resolve',
     qaId: b.dataset.qaResolveInline,
     resolved: true
    })
   )
  );
  this.shell.querySelector('[data-act="qa-to-notes"]')?.addEventListener('click', () => {
   const openQa = (this.doc?.qa ?? []).filter(q => !q.resolved);
   if (!openQa.length) return;
   this.dispatchEvent(
    new CustomEvent('studio-transfer', {
     bubbles: true,
     composed: true,
     detail: {
      sourceTool: 'deck',
      sourceRoomId: this.roomId,
      sourceLabel: 'Öppna frågor & tips',
      targetTool: 'notes',
      items: [
       {
        kind: 'bullets',
        title: `Frågor & tips · ${this.tok(this.doc?.title || 'Deck', slide, 0)}`,
        items: openQa.map(q => `${q.text} (${q.authorName})`),
        color: slide?.accent || '#fbbf24',
        sourceTool: 'deck',
        sourceRoomId: this.roomId,
        sourceEntityId: slide?.id
       }
      ]
     }
    })
   );
  });
  this.shell.querySelector('[data-q-resize-scope]')?.addEventListener('click', () => {
   this.resizeMode = this.resizeMode === 'global' ? 'slide' : 'global';
   saveViewState(this.roomId, {resizeMode: this.resizeMode});
   this.render();
  });

  // Per-objekt effekt override
  this.shell.querySelectorAll('[data-obj-fx]').forEach(btn => {
   btn.addEventListener('click', e => {
    e.stopPropagation();
    if (!slide || !this.canInteractiveEdit) return;
    const key = btn.dataset.objFx;
    const cur = slide.blockEffects?.[key] || '';
    const idx = cur ? DECK_REVEAL_MODES.indexOf(cur) : -1;
    const nextFx = idx < DECK_REVEAL_MODES.length - 1 ? DECK_REVEAL_MODES[idx + 1] : null;
    const nextMap = {...(slide.blockEffects || {})};
    if (nextFx) nextMap[key] = nextFx;
    else delete nextMap[key];
    this.op({
     type: 'slide.update',
     slideId: slide.id,
     patch: {blockEffects: nextMap, replaceBlockEffects: true}
    });
   });
  });

  this.shell.querySelector('[data-act="qr"]')?.addEventListener('click', () => {
   const info = resolveShareInfo({
    roomId: this.roomId,
    tool: 'deck',
    server: this.server,
    shareUrl: this.getAttribute('share-url') || '',
    code: this.getAttribute('room-code') || ''
   });
   openShareQrModal(this.root, {
    title: `Dela: ${this.doc?.title || toolFullName('deck')}`,
    ...info
   });
  });

  this.shell.querySelector('[data-act="send-slide"]')?.addEventListener('click', () => {
   if (slide) this.sendSlidesTo(null, [slide]);
  });

  const slideEl = this.shell.querySelector('.deck-slide');
  const stageMainEl = this.shell.querySelector('.deck-stage-main');
  if (stageMainEl) {
   let stageDown = null;
   stageMainEl.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    if (e.target?.closest?.('.deck-slide, .deck-controls, .deck-quick-bar, .deck-freeze-banner, .deck-notes')) {
     stageDown = null;
     return;
    }
    const active = this.root?.activeElement;
    stageDown = {
     x: e.clientX,
     y: e.clientY,
     wasEditable: this.isEditableElement(active),
     hadSelection: this.selectedBlockIds.size > 0 || Boolean(this.activeFreeBlockId)
    };
   });
   stageMainEl.addEventListener('click', e => {
    if (e.button !== 0 || !stageDown) return;
    const down = stageDown;
    stageDown = null;
    if (Math.hypot(e.clientX - down.x, e.clientY - down.y) >= 5) return;
    if (e.target?.closest?.('.deck-slide, .deck-controls, .deck-quick-bar, .deck-freeze-banner, .deck-notes')) return;
    const active = this.root?.activeElement;
    const nowEditable = this.isEditableElement(active);
    if (down.wasEditable || nowEditable || down.hadSelection || this.selectedBlockIds.size > 0 || this.activeFreeBlockId) {
     this.selectedBlockIds = new Set();
     this.activeFreeBlockId = null;
     this.insertTool = null;
     this._pendingFocusStageMain = true;
     if (nowEditable) active.blur?.();
     this._pendingFocusStageMain = false;
     this.syncBlockSelectionClasses();
     this.renderBulkBar();
     this.focusStageMain();
     return;
    }
    const navBtn = e.target?.closest?.('[data-margin-nav]');
    let dir = navBtn ? Number(navBtn.dataset.marginNav) : 0;
    if (!dir && slideEl) {
     const r = slideEl.getBoundingClientRect?.();
     if (r && r.width > 0) {
      if (e.clientX < r.left) dir = -1;
      else if (e.clientX > r.right) dir = 1;
     }
    }
    if (dir === -1 || dir === 1) {
     if (this.perms.navMode === 'follow' && !this.isAdmin) return;
     const prevSlideId = this.currentSlideId;
     this.stepSlide(dir);
     if (this.currentSlideId !== prevSlideId) this.focusStageMain();
    }
   });
  }

  let suppressSlideClick = false;
  if (slideEl && this.canInteractiveEdit && slide) {
   const slideIgnoreSel =
    'button, input, textarea, select, a, [contenteditable], [data-free-block], [data-drag-block], [data-stage-resize], [data-embed-mount], .deck-embed-frame, .deck-master-header, .deck-master-footer, .deck-master-side, .deck-chapter-bar, .deck-slide-number, .deck-auto-badge, .deck-smart-actions, .deck-qa-stage, .deck-toc-list, .deck-upcoming, .deck-source-head, .deck-source-gallery, .deck-source-list, .deck-inline-add';
   slideEl.addEventListener('pointerdown', e => {
    const active = this.root.activeElement;
    this._lastFocusedWasEditable = this.isEditableElement(active);
    if (e.button !== 0 || this.insertTool) return;
    if (e.target?.closest?.(slideIgnoreSel)) return;
    const slideRect = slideEl.getBoundingClientRect?.();
    if (!slideRect?.width || !slideRect?.height) return;
    const sx = e.clientX - slideRect.left;
    const sy = e.clientY - slideRect.top;
    const baseSelection = e.shiftKey ? new Set(this.selectedBlockIds) : new Set();
    let lassoEl = null;
    let lassoActive = false;

    const onMove = mv => {
     const cx = mv.clientX - slideRect.left;
     const cy = mv.clientY - slideRect.top;
     if (!lassoActive) {
      if (Math.hypot(cx - sx, cy - sy) < 5) return;
      lassoActive = true;
      suppressSlideClick = true;
      const focused = this.root?.activeElement;
      if (this.isEditableElement(focused)) focused.blur?.();
      lassoEl = document.createElement('div');
      lassoEl.className = 'deck-lasso';
      slideEl.append(lassoEl);
     }
     const box = normalizeRect(sx, sy, cx, cy);
     lassoEl.style.left = `${box.left + (slideEl.scrollLeft || 0)}px`;
     lassoEl.style.top = `${box.top + (slideEl.scrollTop || 0)}px`;
     lassoEl.style.width = `${box.width}px`;
     lassoEl.style.height = `${box.height}px`;

     const items = [];
     slideEl.querySelectorAll('[data-free-block]').forEach(el => {
      const r = el.getBoundingClientRect?.();
      if (r) items.push({id: `free:${el.dataset.freeBlock}`, x: r.left - slideRect.left, y: r.top - slideRect.top, w: r.width, h: r.height});
     });
     slideEl.querySelectorAll('[data-drag-block]').forEach(el => {
      const r = el.getBoundingClientRect?.();
      if (r) items.push({id: `block:${el.dataset.dragBlock}`, x: r.left - slideRect.left, y: r.top - slideRect.top, w: r.width, h: r.height});
     });
     const hits = findIdsInRect(items, box);
     this.selectedBlockIds = new Set([...baseSelection, ...hits]);
     if (!this.selectedBlockIds.has(`free:${this.activeFreeBlockId}`)) {
      const lastFree = [...this.selectedBlockIds].reverse().find(t => t.startsWith('free:'));
      this.activeFreeBlockId = lastFree ? lastFree.slice(5) : null;
     }
     this.syncBlockSelectionClasses();
    };
    const onUp = () => {
     globalThis.removeEventListener('pointermove', onMove);
     globalThis.removeEventListener('pointerup', onUp);
     globalThis.removeEventListener('pointercancel', onUp);
     lassoEl?.remove?.();
     if (lassoActive) {
      this.syncBlockSelectionClasses();
      this.renderBulkBar();
      this.focusStageMain();
      setTimeout(() => {
       suppressSlideClick = false;
      }, 60);
     }
    };
    globalThis.addEventListener('pointermove', onMove);
    globalThis.addEventListener('pointerup', onUp);
    globalThis.addEventListener('pointercancel', onUp);
   });
   slideEl.addEventListener('click', e => {
    if (e.button !== 0 || e.defaultPrevented || suppressSlideClick) return;
    if (e.target?.closest?.(slideIgnoreSel)) return;
    if (this.insertTool) {
     this._lastFocusedWasEditable = false;
     void this.insertFreeBlockAt(slide, this.insertTool, e.clientX, e.clientY);
     return;
    }
    this._lastFocusedWasEditable = false;
    const active = this.root?.activeElement;
    this.selectedBlockIds = new Set();
    this.activeFreeBlockId = null;
    this._pendingFocusStageMain = true;
    if (this.isEditableElement(active)) active.blur?.();
    this._pendingFocusStageMain = false;
    this.syncBlockSelectionClasses();
    this.renderBulkBar();
    this.focusStageMain();
   });
   slideEl.addEventListener('dblclick', e => {
    if (e.button !== 0 || e.defaultPrevented) return;
    if (
     e.target?.closest?.(
      'button, input, textarea, select, a, .deck-free-block, [data-free-block], [data-inline-field], [data-inline-bullet], [data-kpi-idx], [data-stage-resize], [data-block-resize], [data-fb-resize], [data-grip], [data-fb-grip], [data-embed-mount], .deck-embed-frame, .deck-master-header, .deck-master-footer, .deck-master-side, .deck-chapter-bar, .deck-slide-number, .deck-auto-badge, .deck-smart-actions, .deck-qa-stage, .deck-toc-list, .deck-upcoming, .deck-source-head, .deck-source-gallery, .deck-source-list, .deck-inline-add, .deck-fb-bar'
     )
    ) {
     return;
    }
    const inKpiGrid = Boolean(e.target?.closest?.('.deck-kpi-grid')) && !e.target?.closest?.('.deck-kpi-card');
    const inEmptyKpiDigest =
     slide.layout === 'kpi-digest' && !e.target?.closest?.('.deck-kpi-card, .deck-bullets') && Boolean(e.target?.closest?.('[data-drag-block="body"]'));
    if (inKpiGrid || inEmptyKpiDigest) {
     const kpis = Array.isArray(slide.kpis) ? [...slide.kpis] : [];
     kpis.push({value: 'Ny siffra', label: 'Nyckeltal', delta: '+0%', source: 'Manuell'});
     this.pendingFocusSelector = `[data-kpi-idx="${kpis.length - 1}"][data-kpi-field="value"]`;
     void this.op({type: 'slide.update', slideId: slide.id, patch: {kpis}});
     return;
    }
    if (e.target?.closest?.('.deck-bullets')) {
     const lines = String(slide.body || '')
      .split('\n')
      .map(l => l.replace(/^\s*[-*•]\s*/, '').trim())
      .filter(Boolean);
     this.pendingFocusSelector = `[data-inline-bullet="${lines.length}"]`;
     void this.op({type: 'slide.appendBullet', slideId: slide.id, text: 'Ny punkt'});
     return;
    }
    void this.insertFreeBlockAt(slide, 'text', e.clientX, e.clientY);
   });
  }

  slideEl?.addEventListener('contextmenu', e => {
   if (!slide) return;
   if (e.target?.closest?.('[data-embed-mount]')) return;
   e.preventDefault();
   e.stopPropagation();
   const slideFreeBlocks = Array.isArray(slide.freeBlocks) ? slide.freeBlocks : [];
   const selectedFreeIds = this.getSelectedFreeBlockIds(slide);
   const selectedFreeBlocks = selectedFreeIds.map(id => slideFreeBlocks.find(b => b.id === id)).filter(Boolean);
   const layoutTargets = selectedFreeBlocks.length >= 2 ? selectedFreeBlocks : slideFreeBlocks;
   openContextMenu(this.root, {
    x: e.clientX,
    y: e.clientY,
    title: `Slide: ${slide.title || 'Slide'}`,
    items: [
     ...(this.canInteractiveEdit
      ? [
         {
          label: 'H+ Infoga rubrik här',
          onSelect: () => void this.insertFreeBlockAt(slide, 'heading', e.clientX, e.clientY)
         },
         {
          label: 'T+ Infoga text här',
          onSelect: () => void this.insertFreeBlockAt(slide, 'text', e.clientX, e.clientY)
         },
         ...(layoutTargets.length >= 2
          ? [
             {divider: true},
             {header: 'Magisk layout'},
             {
              label: '✨ Strukturera',
              onSelect: () => void this.runDeckSpatialLayout('bulk-tidy', layoutTargets)
             },
             {
              label: '🧲 Fös ihop',
              onSelect: () => void this.runDeckSpatialLayout('bulk-pack', layoutTargets)
             },
             {
              label: '↔ Separera',
              onSelect: () => void this.runDeckSpatialLayout('bulk-spread', layoutTargets)
             }
            ]
          : []),
         {divider: true},
         {
          label: '✎ Redigera slide',
          onSelect: () => {
           this.modalKind = 'edit';
           this.render();
          }
         },
         {
          label: 'Duplicera slide',
          onSelect: () =>
           this.op({
            type: 'slide.add',
            afterId: slide.id,
            slide: {
             ...structuredClone(slide),
             id: undefined,
             liveRef: undefined,
             title: `${slide.title} (kopia)`
            }
           })
         },
         {divider: true}
        ]
      : []),
     {header: 'Skicka slide till…'},
     {
      label: '📝 Skicka till Notes',
      onSelect: () => this.sendSlidesTo('notes', [slide])
     },
     {
      label: '📋 Skicka till Live Board',
      onSelect: () => this.sendSlidesTo('whiteboard', [slide])
     },
     {
      label: '🧠 Skicka till Mindmap',
      onSelect: () => this.sendSlidesTo('mindmap', [slide])
     },
     {
      label: '📊 Skicka ord till Pulse',
      onSelect: () => this.sendSlidesTo('pulse', [slide])
     },
     {
      label: '✨ Välj flik eller ny flik…',
      onSelect: () => this.sendSlidesTo(null, [slide])
     }
    ]
   });
  });

  // Resizable presentationsyta (global eller per-slide override)
  const resizeHandle = this.shell.querySelector('[data-stage-resize]');
  if (resizeHandle && slide && this.canInteractiveEdit) {
   resizeHandle.addEventListener('pointerdown', e => {
    e.preventDefault();
    e.stopPropagation();
    const article = this.shell.querySelector('.deck-slide-resizable');
    if (!article) return;
    const rect = article.getBoundingClientRect();
    const startX = e.clientX;
    const startY = e.clientY;
    const startW = rect.width;
    const startH = rect.height;
    let curW = startW;
    let curH = startH;
    const onMove = ev => {
     curW = Math.max(480, Math.min(1600, Math.round(startW + (ev.clientX - startX))));
     curH = Math.max(300, Math.min(1000, Math.round(startH + (ev.clientY - startY))));
     article.style.setProperty('--stage-w', `${curW}px`);
     article.style.setProperty('--stage-h', `${curH}px`);
    };
    const onUp = () => {
     globalThis.removeEventListener('pointermove', onMove);
     globalThis.removeEventListener('pointerup', onUp);
     const size = {w: curW, h: curH};
     if (this.resizeMode === 'slide') {
      this.op({
       type: 'slide.update',
       slideId: slide.id,
       patch: {stageSize: size}
      });
     } else {
      this.op({type: 'deck.master', stageSize: size});
     }
    };
    globalThis.addEventListener('pointermove', onMove);
    globalThis.addEventListener('pointerup', onUp);
   });
  }
  this.shell.querySelector('[data-act="qa"]')?.addEventListener('click', () => {
   this.modalKind = 'qa';
   this.render();
  });
  this.shell.querySelector('[data-act="report"]')?.addEventListener('click', () => {
   this.modalKind = 'report';
   this.render();
  });
  this.shell.querySelector('[data-act="facilitate"]')?.addEventListener('click', () => {
   this.modalKind = 'facilitate';
   this.render();
  });
  this.shell.querySelector('[data-act="add-slide"]')?.addEventListener('click', () =>
   this.op({
    type: 'slide.add',
    afterId: slide?.id,
    slide: {
     layout: 'bullets',
     title: 'Ny slide',
     body: '- Punkt 1\n- Punkt 2'
    }
   })
  );
  this.shell.querySelector('[data-act="import-pptx"]')?.addEventListener('click', () => this.promptImportPptx());
  this.shell.querySelector('[data-act="del-slide"]')?.addEventListener('click', () => slide && this.op({type: 'slide.delete', slideId: slide.id}));

  // Quick reveal / transition / reset position controls
  this.shell.querySelectorAll('[data-q-reveal]').forEach(b =>
   b.addEventListener(
    'click',
    () =>
     slide &&
     this.op({
      type: 'slide.update',
      slideId: slide.id,
      patch: {revealMode: b.dataset.qReveal, revealStep: 0}
     })
   )
  );
  this.shell.querySelectorAll('[data-q-step]').forEach(b =>
   b.addEventListener('click', () => {
    if (!slide) return;
    const v = b.dataset.qStep;
    const step = v === 'all' ? revealTotal : v === '0' ? 0 : (slide.revealStep ?? 0) + 1;
    this.op({type: 'slide.step', slideId: slide.id, step});
   })
  );
  this.shell.querySelectorAll('[data-q-tx]').forEach(b =>
   b.addEventListener(
    'click',
    () =>
     slide &&
     this.op({
      type: 'slide.update',
      slideId: slide.id,
      patch: {transition: b.dataset.qTx}
     })
   )
  );
  this.shell.querySelector('[data-q-reset-pos]')?.addEventListener(
   'click',
   () =>
    slide &&
    this.op({
     type: 'slide.update',
     slideId: slide.id,
     patch: {offsets: null}
    })
  );

  // Instant inline text editing (rich Concept chips preserved in contenteditable)
  if (this.canInteractiveEdit && slide) {
   const curIdx = Math.max(
    0,
    (this.doc?.slides ?? []).findIndex(s => s.id === slide.id)
   );
   const handleCommitShortcut = (el, e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
     e.preventDefault();
     e.stopPropagation();
     this.commitEditableAndKeepSelected(el);
     return true;
    }
    return false;
   };

   this.shell.querySelectorAll('[data-inline-field]').forEach(el => {
    attachRefPicker(el, this.buildDeckInlinePickerOptions(slide));
    el.addEventListener('focus', () => {
     const field = el.dataset.inlineField;
     if (field && this.rt?.crdt && slide?.id) {
      const crdtKey = `${slide.id}:${field}`;
      let crdt = this._crdtMap.get(crdtKey);
      if (!crdt) {
       crdt = createCrdtText({clientId: this.me?.id || `dk_${Math.random().toString(36).slice(2, 7)}`, initialText: slide[field] ?? ''});
       this._crdtMap.set(crdtKey, crdt);
      }
      this.rt.crdt(crdtKey, {op: 'sync', vector: crdt.getStateVector(), baseText: slide[field] ?? ''});
     }
    });
    el.addEventListener('input', () => {
     const field = el.dataset.inlineField;
     if (!field || !this.rt?.crdt || !slide?.id) return;
     const crdtKey = `${slide.id}:${field}`;
     let crdt = this._crdtMap.get(crdtKey);
     if (!crdt) {
      crdt = createCrdtText({clientId: this.me?.id || `dk_${Math.random().toString(36).slice(2, 7)}`, initialText: slide[field] ?? ''});
      this._crdtMap.set(crdtKey, crdt);
     }
     const nextVal = serializeRichEditable(el);
     const {changed, ops} = crdt.applyDiff(nextVal);
     if (changed && ops.length) {
      slide[field] = crdt.toString();
      this.rt.crdt(crdtKey, {op: 'update', ops});
     }
    });
    el.addEventListener('blur', () => {
     if (this.root.querySelector('.suite-ref-popover')) return;
     const field = el.dataset.inlineField;
     const val = serializeRichEditable(el).trim();
     if (val !== (slide[field] ?? '')) {
      this.op({
       type: 'slide.update',
       slideId: slide.id,
       patch: {[field]: val}
      });
     } else {
      el.innerHTML = this.rich(val, slide, curIdx);
     }
    });
    el.addEventListener('keydown', e => {
     if (handleCommitShortcut(el, e)) return;
     if (this.root.querySelector('.suite-ref-popover')) return;
     if (
      e.key === 'Enter' &&
      !e.shiftKey &&
      el.dataset.inlineField !== 'body' &&
      el.dataset.inlineField !== 'leftBody' &&
      el.dataset.inlineField !== 'rightBody'
     ) {
      e.preventDefault();
      el.blur();
     }
    });
   });
   this.shell.querySelectorAll('[data-inline-bullet]').forEach(el => {
    attachRefPicker(el, this.buildDeckInlinePickerOptions(slide));
    el.addEventListener('blur', () => {
     if (this.root.querySelector('.suite-ref-popover')) return;
     const idx = Number(el.dataset.inlineBullet);
     const lines = String(slide.body || '')
      .split('\n')
      .map(l => l.replace(/^\s*[-*•]\s*/, '').trim())
      .filter(Boolean);
     const nextVal = serializeRichEditable(el).trim();
     if (nextVal) lines[idx] = nextVal;
     else lines.splice(idx, 1);
     const nextBody = lines.map(l => `- ${l}`).join('\n');
     if (nextBody !== slide.body)
      this.op({
       type: 'slide.update',
       slideId: slide.id,
       patch: {body: nextBody}
      });
    });
    el.addEventListener('keydown', e => {
     if (handleCommitShortcut(el, e)) return;
     if (this.root.querySelector('.suite-ref-popover')) return;
     if (e.key === 'Enter') {
      e.preventDefault();
      el.blur();
     }
    });
   });

   // Inline Agenda/TOC title editing (without jumping to slide when clicking title in edit mode)
   this.shell.querySelectorAll('[data-toc-edit-slide]').forEach(el => {
    el.addEventListener('click', e => e.stopPropagation());
    el.addEventListener('blur', () => {
     const targetSlideId = el.dataset.tocEditSlide;
     const val = el.textContent.trim();
     if (targetSlideId && val !== (el.dataset.rawValue ?? '')) {
      this.op({
       type: 'slide.update',
       slideId: targetSlideId,
       patch: {tocTitle: val}
      });
     }
    });
    el.addEventListener('keydown', e => {
     if (handleCommitShortcut(el, e)) return;
     if (e.key === 'Enter') {
      e.preventDefault();
      el.blur();
     }
    });
   });

   // Inline KPI-card editing + source/origin + add/delete
   this.shell.querySelectorAll('[data-kpi-idx]').forEach(el => {
    const field = el.dataset.kpiField;
    if (field === 'value' || field === 'label') {
     attachRefPicker(el, this.buildDeckInlinePickerOptions(slide));
    }
    el.addEventListener('blur', () => {
     if (this.root.querySelector('.suite-ref-popover')) return;
     const idx = Number(el.dataset.kpiIdx);
     const kpis = Array.isArray(slide.kpis) ? slide.kpis.map(k => ({...k})) : [];
     if (!field || !kpis[idx]) return;
     const nextVal = serializeRichEditable(el).trim();
     if (nextVal === (kpis[idx][field] ?? '')) {
      if (field === 'value' || field === 'label') {
       el.innerHTML = this.rich(nextVal, slide, curIdx);
      }
      return;
     }
     kpis[idx][field] = nextVal;
     this.op({type: 'slide.update', slideId: slide.id, patch: {kpis}});
    });
    el.addEventListener('keydown', e => {
     if (handleCommitShortcut(el, e)) return;
     if (this.root.querySelector('.suite-ref-popover')) return;
     if (e.key === 'Enter') {
      e.preventDefault();
      el.blur();
     }
    });
   });
   this.shell.querySelectorAll('[data-kpi-del]').forEach(btn =>
    btn.addEventListener('click', e => {
     e.stopPropagation();
     const idx = Number(btn.dataset.kpiDel);
     const kpis = (Array.isArray(slide.kpis) ? slide.kpis : []).filter((_, i) => i !== idx);
     this.op({type: 'slide.update', slideId: slide.id, patch: {kpis}});
    })
   );
   this.shell.querySelector('[data-kpi-add]')?.addEventListener('click', e => {
    e.stopPropagation();
    const kpis = Array.isArray(slide.kpis) ? [...slide.kpis] : [];
    kpis.push({value: 'Ny siffra', label: 'Nyckeltal', delta: '+0%', source: 'Manuell'});
    this.op({type: 'slide.update', slideId: slide.id, patch: {kpis}});
   });

   const freeBlocks = Array.isArray(slide.freeBlocks) ? slide.freeBlocks : [];
   let suppressBlockClick = false;
   const controlIgnoreSel =
    'button, input, textarea, select, a, .c-chip, [data-embed-mount], [data-block-resize], [data-fb-resize], .deck-fb-bar, [data-kpi-del], [data-kpi-add], [data-toc-jump], [data-toc-hide], [data-lift-uid], [data-add-bullet]';

   const startGroupBlockInteraction = (token, blockEl, downEvent, {fromGrip = false} = {}) => {
    if (downEvent.button !== 0) return;
    if ((downEvent.ctrlKey || downEvent.metaKey) && !downEvent.shiftKey && !downEvent.altKey) return;
    const target = downEvent.target;
    if (!fromGrip) {
     if (target?.closest?.(controlIgnoreSel)) return;
     const focused = this.root?.activeElement;
     if (focused && blockEl.contains(focused) && focused.isContentEditable && !downEvent.shiftKey) return;
     if (!downEvent.shiftKey && this.selectedBlockIds.has(token) && target?.closest?.(EDITABLE_CE_SEL)) {
      return;
     }
    }
    if (fromGrip || downEvent.shiftKey || target?.closest?.(EDITABLE_CE_SEL) || target?.closest?.('[data-fb-img]')) {
     downEvent.preventDefault();
    }
    if (fromGrip) {
     downEvent.stopPropagation();
    }
    this._activeDragCleanup?.();

    const article = this.shell.querySelector('.deck-slide');
    const slideRect = article?.getBoundingClientRect?.();
    const rectW = slideRect?.width > 0 ? slideRect.width : 960;
    const rectH = slideRect?.height > 0 ? slideRect.height : 540;
    const sx = downEvent.clientX;
    const sy = downEvent.clientY;
    let dragged = Boolean(fromGrip);
    let isAltClone = false;
    let dragFreeItems = [];
    let dragLayoutItems = [];
    let cloneGhosts = [];
    let lastDxPct = 0;
    let lastDyPct = 0;
    const velocityTracker = createVelocityTracker();
    velocityTracker.push(sx, sy);
    let prevSnap = {xKey: null, yKey: null};
    let guideCandidates = [];
    let dragBaseBox = null;

    const initDragItems = () => {
     if (!this.selectedBlockIds.has(token)) {
      this.selectedBlockIds = new Set([token]);
      this.activeFreeBlockId = token.startsWith('free:') ? token.slice(5) : null;
      this.syncBlockSelectionClasses();
      this.renderBulkBar();
     }
     const tokens = [...this.selectedBlockIds];
     const freeTokens = tokens.filter(t => t.startsWith('free:'));
     isAltClone = Boolean(downEvent.altKey && freeTokens.length > 0);
     if (isAltClone) {
      const layer = this.shell.querySelector('.deck-free-layer');
      dragFreeItems = freeTokens
       .map(t => {
        const id = t.slice(5);
        const fb = freeBlocks.find(b => b.id === id);
        const el = this.shell.querySelector(`[data-free-block="${id}"]`);
        if (!fb || !el) return null;
        const ghost = el.cloneNode(true);
        ghost.classList.add('deck-drag-ghost');
        ghost.classList.remove('is-selected', 'is-active');
        ghost.querySelector('.deck-fb-bar')?.remove?.();
        ghost.querySelector('.deck-fb-resize')?.remove?.();
        layer?.append?.(ghost);
        cloneGhosts.push(ghost);
        return {id, fb, el, ghost, startX: fb.x, startY: fb.y};
       })
       .filter(Boolean);
     } else {
      dragFreeItems = freeTokens
       .map(t => {
        const id = t.slice(5);
        const fb = freeBlocks.find(b => b.id === id);
        const el = this.shell.querySelector(`[data-free-block="${id}"]`);
        if (!fb || !el) return null;
        el.classList.add('dragging');
        return {id, fb, el, startX: fb.x, startY: fb.y, nx: fb.x, ny: fb.y};
       })
       .filter(Boolean);
      dragLayoutItems = tokens
       .filter(t => t.startsWith('block:'))
       .map(t => {
        const k = t.slice(6);
        const el = this.shell.querySelector(`[data-drag-block="${k}"]`);
        if (!el) return null;
        const startOff = slide.offsets?.[k] ?? {x: 0, y: 0};
        const scaleVal = slide.sizes?.[k]?.scale;
        const scaleSuffix = scaleVal && Math.abs(scaleVal - 1) > 0.005 ? ` scale(${scaleVal})` : '';
        el.classList.add('dragging');
        return {key: k, el, startOff, scaleSuffix, nx: startOff.x, ny: startOff.y};
       })
       .filter(Boolean);
     }

     const dragFreeSet = isAltClone ? new Set() : new Set(dragFreeItems.map(it => it.id));
     const dragLayoutSet = isAltClone ? new Set() : new Set(dragLayoutItems.map(it => it.key));
     guideCandidates = [];
     if (article) {
      article.querySelectorAll?.('[data-free-block]')?.forEach?.(el => {
       const id = el.dataset.freeBlock;
       if (!id || dragFreeSet.has(id)) return;
       const r = el.getBoundingClientRect?.();
       if (slideRect && r && r.width > 0 && r.height > 0) {
        guideCandidates.push({
         id: `free:${id}`,
         x: r.left - slideRect.left,
         y: r.top - slideRect.top,
         w: r.width,
         h: r.height,
         kind: 'item'
        });
       } else {
        const fb = freeBlocks.find(b => b.id === id);
        if (fb) {
         guideCandidates.push({
          id: `free:${id}`,
          x: ((Number(fb.x) || 0) / 100) * rectW,
          y: ((Number(fb.y) || 0) / 100) * rectH,
          w: Number(fb.w) > 0 ? Number(fb.w) : 200,
          h: Number(fb.h) > 0 ? Number(fb.h) : 120,
          kind: 'item'
         });
        }
       }
      });
      article.querySelectorAll?.('[data-drag-block]')?.forEach?.(el => {
       const k = el.dataset.dragBlock;
       if (!k || dragLayoutSet.has(k)) return;
       const r = el.getBoundingClientRect?.();
       if (slideRect && r && r.width > 0 && r.height > 0) {
        guideCandidates.push({
         id: `block:${k}`,
         x: r.left - slideRect.left,
         y: r.top - slideRect.top,
         w: r.width,
         h: r.height,
         kind: 'item'
        });
       }
      });
     }

     const dragBoxes = [];
     for (const it of dragFreeItems) {
      const r = it.el.getBoundingClientRect?.();
      if (slideRect && r && r.width > 0 && r.height > 0) {
       dragBoxes.push({x: r.left - slideRect.left, y: r.top - slideRect.top, w: r.width, h: r.height});
      } else {
       dragBoxes.push({
        x: ((Number(it.startX) || 0) / 100) * rectW,
        y: ((Number(it.startY) || 0) / 100) * rectH,
        w: Number(it.fb?.w) > 0 ? Number(it.fb.w) : 200,
        h: Number(it.fb?.h) > 0 ? Number(it.fb.h) : 120
       });
      }
     }
     if (!isAltClone) {
      for (const it of dragLayoutItems) {
       const r = it.el.getBoundingClientRect?.();
       if (slideRect && r && r.width > 0 && r.height > 0) {
        dragBoxes.push({x: r.left - slideRect.left, y: r.top - slideRect.top, w: r.width, h: r.height});
       }
      }
     }
     if (dragBoxes.length) {
      const minX = Math.min(...dragBoxes.map(b => b.x));
      const minY = Math.min(...dragBoxes.map(b => b.y));
      const maxX = Math.max(...dragBoxes.map(b => b.x + b.w));
      const maxY = Math.max(...dragBoxes.map(b => b.y + b.h));
      dragBaseBox = {x: minX, y: minY, w: maxX - minX, h: maxY - minY};
     }
    };

    if (dragged) {
     this._isDraggingBlock = true;
     const focused = this.root?.activeElement;
     if (this.isEditableElement(focused)) focused.blur?.();
     initDragItems();
     target?.setPointerCapture?.(downEvent.pointerId);
    }

    const onMove = ev => {
     const dxPx = ev.clientX - sx;
     const dyPx = ev.clientY - sy;
     velocityTracker.push(ev.clientX, ev.clientY);
     if (!dragged) {
      if (Math.hypot(dxPx, dyPx) < 5) return;
      dragged = true;
      this._isDraggingBlock = true;
      suppressBlockClick = true;
      const focused = this.root?.activeElement;
      if (this.isEditableElement(focused)) focused.blur?.();
      initDragItems();
     }
     let finalDxPx = dxPx;
     let finalDyPx = dyPx;
     if (dragBaseBox) {
      const altBypass = isAltClone ? Boolean(ev.ctrlKey || ev.metaKey) : Boolean(ev.altKey || ev.ctrlKey || ev.metaKey);
      const velocityPxPerSec = velocityTracker.speedPxPerSec();
      const rawDragRect = {
       id: '__drag__',
       x: dragBaseBox.x + dxPx,
       y: dragBaseBox.y + dyPx,
       w: dragBaseBox.w,
       h: dragBaseBox.h
      };
      const stageRect = {x: 0, y: 0, w: rectW, h: rectH};
      const guideRes = computeSmartGuides(rawDragRect, guideCandidates, {
       zoom: 1,
       velocityPxPerSec,
       altBypass,
       prevSnap,
       stageRect
      });
      prevSnap = guideRes.nextSnap;
      finalDxPx = dxPx + guideRes.dx;
      finalDyPx = dyPx + guideRes.dy;
      syncSmartGuidesOverlay(article, guideRes, {
       width: rectW,
       height: rectH,
       viewBox: `0 0 ${rectW} ${rectH}`
      });
     }
     const dxPct = Math.round((finalDxPx / rectW) * 100 * 10) / 10;
     const dyPct = Math.round((finalDyPx / rectH) * 100 * 10) / 10;
     lastDxPct = dxPct;
     lastDyPct = dyPct;
     if (isAltClone) {
      for (const item of dragFreeItems) {
       const gx = Math.max(0, Math.min(92, Math.round((item.startX + dxPct) * 10) / 10));
       const gy = Math.max(0, Math.min(90, Math.round((item.startY + dyPct) * 10) / 10));
       item.ghost.style.left = `${gx}%`;
       item.ghost.style.top = `${gy}%`;
      }
      return;
     }
     for (const item of dragFreeItems) {
      item.nx = Math.max(0, Math.min(92, Math.round((item.startX + dxPct) * 10) / 10));
      item.ny = Math.max(0, Math.min(90, Math.round((item.startY + dyPct) * 10) / 10));
      item.el.style.left = `${item.nx}%`;
      item.el.style.top = `${item.ny}%`;
      item.el.classList.toggle('bar-below', item.ny < 10);
     }
     for (const item of dragLayoutItems) {
      item.nx = Math.max(-500, Math.min(500, Math.round(item.startOff.x + finalDxPx)));
      item.ny = Math.max(-350, Math.min(350, Math.round(item.startOff.y + finalDyPx)));
      item.el.style.transform = `translate(${item.nx}px, ${item.ny}px)${item.scaleSuffix}`;
     }
    };

    const cleanupDrag = () => {
     globalThis.removeEventListener('pointermove', onMove);
     globalThis.removeEventListener('pointerup', onUp);
     globalThis.removeEventListener('pointercancel', onCancel);
     syncSmartGuidesOverlay(article, null);
     for (const g of cloneGhosts) g.remove?.();
     for (const item of dragFreeItems) item.el.classList.remove('dragging');
     for (const item of dragLayoutItems) item.el.classList.remove('dragging');
     this._isDraggingBlock = false;
     if (this._activeDragCleanup === cleanupDrag) this._activeDragCleanup = null;
    };

    const onCancel = () => {
     cleanupDrag();
     if (this._deferredDocRender) {
      this._deferredDocRender = false;
      this.render();
     } else if (dragged && !isAltClone) {
      for (const item of dragFreeItems) {
       item.el.style.left = `${item.startX}%`;
       item.el.style.top = `${item.startY}%`;
       item.el.classList.toggle('bar-below', item.startY < 10);
      }
      for (const item of dragLayoutItems) {
       item.el.style.transform = `translate(${item.startOff.x}px, ${item.startOff.y}px)${item.scaleSuffix}`;
      }
     }
     if (suppressBlockClick) {
      setTimeout(() => {
       suppressBlockClick = false;
      }, 60);
     }
    };

    const onUp = () => {
     cleanupDrag();

     if (dragged) {
      if (isAltClone) {
       if (Math.abs(lastDxPct) >= 0.1 || Math.abs(lastDyPct) >= 0.1) {
        const beforeIds = new Set((slide.freeBlocks || []).map(b => b.id));
        const blockIds = dragFreeItems.map(it => it.id);
        this._pendingSelectNewClones = {slideId: slide.id, beforeIds};
        void this.op({type: 'slide.duplicateFreeBlocks', slideId: slide.id, blockIds, dx: lastDxPct, dy: lastDyPct, clampOnly: true}).then(res => {
         if (res?.ok === false) {
          this._pendingSelectNewClones = null;
          if (res.error) this.showToast?.(res.error);
          return;
         }
         const updatedSlide = this.doc?.slides?.find(s => s.id === slide.id);
         const newClones = (updatedSlide?.freeBlocks || []).filter(b => !beforeIds.has(b.id));
         if (newClones.length) {
          this._pendingSelectNewClones = null;
          this.selectedBlockIds = new Set(newClones.map(b => `free:${b.id}`));
          this.activeFreeBlockId = newClones[newClones.length - 1].id;
          this.syncBlockSelectionClasses();
          this.renderBulkBar();
         }
        });
       }
      } else {
       const freeBlockPatches = dragFreeItems.filter(it => it.nx !== it.startX || it.ny !== it.startY).map(it => ({id: it.id, x: it.nx, y: it.ny}));
       const offsetsPatch = {};
       for (const it of dragLayoutItems) {
        if (it.nx !== it.startOff.x || it.ny !== it.startOff.y) offsetsPatch[it.key] = {x: it.nx, y: it.ny};
       }
       if (freeBlockPatches.length > 0 || Object.keys(offsetsPatch).length > 0) {
        void this.op({
         type: 'slide.moveBlocks',
         slideId: slide.id,
         freeBlockPatches,
         ...(Object.keys(offsetsPatch).length ? {offsetsPatch} : {})
        });
       }
      }
     }
     if (this._deferredDocRender) {
      this._deferredDocRender = false;
      this.render();
     }
     if (suppressBlockClick) {
      setTimeout(() => {
       suppressBlockClick = false;
      }, 60);
     }
    };

    this._activeDragCleanup = cleanupDrag;
    globalThis.addEventListener('pointermove', onMove);
    globalThis.addEventListener('pointerup', onUp);
    globalThis.addEventListener('pointercancel', onCancel);
   };

   const bindBlockSelectionAndDblClick = (blockEl, token) => {
    blockEl.addEventListener(
     'click',
     e => {
      if (suppressBlockClick) {
       e.preventDefault();
       e.stopPropagation();
       return;
      }
      if (e.button !== 0) return;
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey) {
       if (e.target?.closest?.('button, input, textarea, select, a[href]')) return;
       const selText = this.root?.getSelection?.()?.toString?.() || globalThis.getSelection?.()?.toString?.() || '';
       if (selText.trim()) return;
       e.preventDefault();
       e.stopPropagation();
       if (token.startsWith('free:')) {
        const fbId = token.slice(5);
        const idsToCopy = this.selectedBlockIds.has(token) ? this.getSelectedFreeBlockIds() : [fbId];
        if (this.copySelectedFreeBlocks(null, {overrideBlockIds: idsToCopy})) flashCopiedElement(blockEl);
       } else if (token.startsWith('block:')) {
        if (this.copyLayoutBlock(token.slice(6), blockEl)) flashCopiedElement(blockEl);
       }
       return;
      }
      const onChip = Boolean(e.target?.closest?.('.c-chip'));
      if (e.target?.closest?.(controlIgnoreSel) && !(e.shiftKey && onChip)) return;
      if (e.shiftKey) {
       e.preventDefault();
       e.stopPropagation();
       this.selectedBlockIds = toggleSelection(this.selectedBlockIds, token, {additive: true});
       if (token.startsWith('free:') && this.selectedBlockIds.has(token)) {
        this.activeFreeBlockId = token.slice(5);
       } else if (!this.selectedBlockIds.has(`free:${this.activeFreeBlockId}`)) {
        const lastFree = [...this.selectedBlockIds].reverse().find(t => t.startsWith('free:'));
        this.activeFreeBlockId = lastFree ? lastFree.slice(5) : null;
       }
       this.syncBlockSelectionClasses();
       this.renderBulkBar();
       this.focusStageMain();
       return;
      }
      const inEditable = Boolean(e.target?.closest?.(EDITABLE_CE_SEL));
      if (this.selectedBlockIds.has(token) && inEditable) {
       return;
      }
      e.stopPropagation();
      const prevFocused = this.root?.activeElement;
      if (prevFocused && !blockEl.contains(prevFocused) && this.isEditableElement(prevFocused)) {
       prevFocused.blur?.();
      }
      this.selectedBlockIds = toggleSelection(this.selectedBlockIds, token, {additive: false});
      this.activeFreeBlockId = token.startsWith('free:') ? token.slice(5) : null;
      this.syncBlockSelectionClasses();
      this.renderBulkBar();
      this.focusStageMain();
     },
     true
    );
    blockEl.addEventListener('dblclick', e => {
     if (e.button !== 0) return;
     if (e.target?.closest?.(controlIgnoreSel)) return;
     if (e.target?.closest?.('[data-fb-img]')) return;
     const directEd = e.target?.closest?.(
      `${EDITABLE_CE_SEL}, [data-inline-field], [data-inline-bullet], [data-kpi-idx], [data-free-block-text], [data-toc-edit-slide]`
     );
     if (
      !directEd &&
      (e.target?.closest?.('.deck-bullets') || e.target?.closest?.('.deck-kpi-grid') || (slide.layout === 'kpi-digest' && token === 'block:body'))
     ) {
      return;
     }
     const ed = directEd || blockEl.querySelector?.('[data-free-block-text], [data-inline-field], [data-inline-bullet], [data-kpi-idx], [data-toc-edit-slide]');
     if (ed) {
      e.stopPropagation();
      this.selectedBlockIds = new Set([token]);
      this.activeFreeBlockId = token.startsWith('free:') ? token.slice(5) : null;
      this.syncBlockSelectionClasses();
      this.renderBulkBar();
      this.focusEditableElement(ed);
     }
    });
   };

   this.shell.querySelectorAll('[data-drag-block]').forEach(block => {
    const key = block.dataset.dragBlock;
    const token = `block:${key}`;
    block.addEventListener('pointerdown', e => {
     const fromGrip = Boolean(e.target?.closest?.('[data-grip]'));
     startGroupBlockInteraction(token, block, e, {fromGrip});
    });
    bindBlockSelectionAndDblClick(block, token);
   });

   this.shell.querySelectorAll('[data-block-resize]').forEach(handle => {
    const key = handle.dataset.blockResize;
    const block = handle.closest('[data-drag-block]');
    if (!key || !block) return;
    handle.addEventListener('dblclick', e => {
     e.preventDefault();
     e.stopPropagation();
     this.op({type: 'slide.update', slideId: slide.id, patch: {sizes: {[key]: null}}});
    });
    handle.addEventListener('pointerdown', e => {
     if (e.button !== 0) return;
     const rect = block.getBoundingClientRect();
     const startW = Math.round(rect.width || slide.sizes?.[key]?.w || 320);
     const startH = Math.round(rect.height || slide.sizes?.[key]?.h || 90);
     const startScale = slide.sizes?.[key]?.scale || 1;
     const off = slide.offsets?.[key] ?? {x: 0, y: 0};
     let lastScale = startScale;
     block.classList.add('is-resizing');
     startCornerResize({
      event: e,
      startW,
      startH,
      minW: 140,
      maxW: 1200,
      minH: 60,
      maxH: 800,
      onPreview: ({w}) => {
       block.style.width = `${w}px`;
       block.style.maxWidth = '100%';
       if (key === 'title' || key === 'subtitle') {
        lastScale = Math.max(0.7, Math.min(1.8, Math.round(startScale * (w / Math.max(1, startW)) * 100) / 100));
        const tx = off.x || off.y ? `translate(${off.x}px, ${off.y}px) ` : '';
        block.style.transform = `${tx}scale(${lastScale})`;
       }
      },
      onCommit: ({w, h, changed}) => {
       block.classList.remove('is-resizing');
       if (!changed) return;
       const patchEntry = key === 'title' || key === 'subtitle' ? {w, scale: lastScale} : {w, h};
       this.op({type: 'slide.update', slideId: slide.id, patch: {sizes: {[key]: patchEntry}}});
      }
     });
    });
   });

   // Freeform text / heading / image blocks (select, multi-drag, Alt+drag clone, z-order, corner resize, rotate, enlarge, smart inline @, /link, /data, /sum, /img)
   this.shell.querySelectorAll('[data-free-block-text]').forEach(el => {
    const id = el.dataset.freeBlockText;
    const fb = freeBlocks.find(b => b.id === id);
    if (!fb) return;
    attachRefPicker(el, this.buildDeckInlinePickerOptions(slide, fb));
    el.addEventListener('focus', () => {
     this.activeFreeBlockId = id;
    });
    el.addEventListener('keydown', e => {
     if (handleCommitShortcut(el, e)) return;
    });
    el.addEventListener('blur', () => {
     const pickerOpen = Boolean(this.root.querySelector('.suite-ref-popover'));
     const val = serializeRichEditable(el).trim();
     const wasEditingQr = this.editingQrBlockId === id;
     if (wasEditingQr) this.editingQrBlockId = null;
     if (!val && !pickerOpen && fb.kind !== 'image') {
      if (this.activeFreeBlockId === id) this.activeFreeBlockId = null;
      this.selectedBlockIds.delete(`free:${id}`);
      this.op({type: 'slide.deleteFreeBlock', slideId: slide.id, blockId: id});
      return;
     }
     if (val !== (fb.text ?? '')) {
      this.op({type: 'slide.updateFreeBlock', slideId: slide.id, blockId: id, patch: {text: val}});
     } else if (wasEditingQr) {
      this.render();
     } else {
      el.innerHTML = this.rich(val, slide, curIdx);
     }
    });
   });

   this.shell.querySelectorAll('[data-fb-kind]').forEach(btn =>
    btn.addEventListener('click', e => {
     e.stopPropagation();
     const id = btn.dataset.fbId;
     const kind = btn.dataset.fbKind;
     if (id && kind) {
      this.activeFreeBlockId = id;
      this.op({type: 'slide.updateFreeBlock', slideId: slide.id, blockId: id, patch: {kind}});
     }
    })
   );
   this.shell.querySelectorAll('[data-fb-align]').forEach(btn =>
    btn.addEventListener('click', e => {
     e.stopPropagation();
     const id = btn.dataset.fbAlign;
     const align = btn.dataset.fbNextAlign || 'left';
     if (id) this.op({type: 'slide.updateFreeBlock', slideId: slide.id, blockId: id, patch: {align}});
    })
   );
   this.shell.querySelectorAll('[data-fb-rot]').forEach(btn => {
    btn.addEventListener('click', e => {
     e.stopPropagation();
     const id = btn.dataset.fbRot;
     const fb = freeBlocks.find(b => b.id === id);
     if (!fb) return;
     const nextRot = (fb.rotation || 0) + 15 > 180 ? (fb.rotation || 0) + 15 - 360 : (fb.rotation || 0) + 15;
     this.op({type: 'slide.updateFreeBlock', slideId: slide.id, blockId: id, patch: {rotation: nextRot}});
    });
    btn.addEventListener('dblclick', e => {
     e.stopPropagation();
     const id = btn.dataset.fbRot;
     if (id) this.op({type: 'slide.updateFreeBlock', slideId: slide.id, blockId: id, patch: {rotation: 0}});
    });
   });
   this.shell.querySelectorAll('[data-fb-z]').forEach(btn =>
    btn.addEventListener('click', e => {
     e.stopPropagation();
     const id = btn.dataset.fbZ;
     const action = btn.dataset.zAct;
     if (id && action) {
      this.activeFreeBlockId = id;
      this.op({type: 'slide.reorderFreeBlock', slideId: slide.id, blockId: id, action});
     }
    })
   );
   this.shell.querySelectorAll('[data-fb-copy]').forEach(btn =>
    btn.addEventListener('click', e => {
     e.stopPropagation();
     const id = btn.dataset.fbCopy;
     const fb = freeBlocks.find(b => b.id === id);
     if (!fb) return;
     const plain = fb.imageUrl || fb.text || '';
     void navigator.clipboard?.writeText?.(plain);
     pushClipboardEntry({
      kind: fb.kind === 'image' ? 'image' : 'deck-block',
      sourceTool: 'deck',
      sourceTitle: slide.title || 'Deck-objekt',
      preview: fb.text || (fb.imageUrl ? 'Bild i Deck' : 'Objekt'),
      plainText: plain,
      imageUrl: fb.imageUrl || '',
      payload: fb
     });
    })
   );
   this.shell.querySelectorAll('[data-fb-del]').forEach(btn =>
    btn.addEventListener('click', e => {
     e.stopPropagation();
     const id = btn.dataset.fbDel;
     if (id) {
      this.selectedBlockIds.delete(`free:${id}`);
      if (this.activeFreeBlockId === id) this.activeFreeBlockId = null;
      this.op({type: 'slide.deleteFreeBlock', slideId: slide.id, blockId: id});
     }
    })
   );
   this.shell.querySelectorAll('[data-fb-grip]').forEach(grip =>
    grip.addEventListener('pointerdown', e => {
     const id = grip.dataset.fbGrip;
     const block = grip.closest('[data-free-block]');
     if (id && block) startGroupBlockInteraction(`free:${id}`, block, e, {fromGrip: true});
    })
   );
   this.shell.querySelectorAll('[data-fb-resize]').forEach(handle => {
    const id = handle.dataset.fbResize;
    const block = handle.closest('[data-free-block]');
    const fb = freeBlocks.find(b => b.id === id);
    if (!block || !fb) return;
    handle.addEventListener('dblclick', e => {
     e.stopPropagation();
     this.op({type: 'slide.updateFreeBlock', slideId: slide.id, blockId: id, patch: {w: null, h: null}});
    });
    handle.addEventListener('pointerdown', e => {
     if (e.button !== 0) return;
     const imgWrap = block.querySelector('.deck-fb-img-wrap');
     const imgEl = block.querySelector('.deck-fb-img');
     const curW = Math.round(block.getBoundingClientRect().width || fb.w || 220);
     const curH = Math.round(
      fb.h || imgWrap?.getBoundingClientRect?.().height || imgEl?.getBoundingClientRect?.().height || block.getBoundingClientRect().height || 140
     );
     const isImg = fb.kind === 'image';
     startCornerResize({
      event: e,
      startW: curW,
      startH: curH,
      minW: 110,
      maxW: 900,
      minH: 60,
      maxH: 760,
      lockAspect: isImg,
      onPreview: ({w, h}) => {
       block.style.width = `${w}px`;
       if (isImg && imgWrap) {
        block.classList.add('has-custom-h');
        imgWrap.style.height = `${h}px`;
       }
      },
      onCommit: ({w, h, changed}) => {
       if (changed) {
        this.op({
         type: 'slide.updateFreeBlock',
         slideId: slide.id,
         blockId: id,
         patch: isImg ? {w, h} : {w}
        });
       }
      }
     });
    });
   });

   this.shell.querySelectorAll('[data-fb-size]').forEach(btn =>
    btn.addEventListener('click', e => {
     e.stopPropagation();
     const id = btn.dataset.fbSize;
     const delta = Number(btn.dataset.delta) || 0;
     const block = btn.closest('[data-free-block]');
     const fb = freeBlocks.find(b => b.id === id);
     if (!fb || !block || !delta) return;
     const curW = Math.round(fb.w || block.getBoundingClientRect().width || 240);
     const nextW = Math.max(110, Math.min(900, curW + delta));
     const patch = {w: nextW};
     if (fb.kind === 'image' && fb.h) {
      patch.h = Math.max(60, Math.min(760, Math.round(fb.h * (nextW / Math.max(1, curW)))));
     }
     this.activeFreeBlockId = id;
     this.op({type: 'slide.updateFreeBlock', slideId: slide.id, blockId: id, patch});
    })
   );

   this.shell.querySelectorAll('[data-fb-enlarge]').forEach(btn =>
    btn.addEventListener('click', e => {
     e.stopPropagation();
     const fb = freeBlocks.find(b => b.id === btn.dataset.fbEnlarge);
     if (fb?.imageUrl) {
      openMediaViewer(this.root, {src: fb.imageUrl, title: fb.text || 'Bild', caption: fb.text || ''});
     }
    })
   );

   this.shell.querySelectorAll('[data-fb-qr-edit]').forEach(btn =>
    btn.addEventListener('click', e => {
     e.stopPropagation();
     const id = btn.dataset.fbQrEdit;
     if (!id) return;
     this.editingQrBlockId = id;
     this.pendingFocusFreeBlockId = id;
     this.activeFreeBlockId = id;
     this.render();
    })
   );

   // Direct grab-and-move & selection on any [data-free-block]
   this.shell.querySelectorAll('[data-free-block]').forEach(block => {
    const id = block.dataset.freeBlock;
    const fb = freeBlocks.find(b => b.id === id);
    if (!fb) return;
    const token = `free:${id}`;
    block.addEventListener('pointerdown', e => {
     startGroupBlockInteraction(token, block, e, {fromGrip: false});
    });
    bindBlockSelectionAndDblClick(block, token);
   });
  }

  this.shell.querySelectorAll('[data-fb-qr-open]').forEach(btn =>
   btn.addEventListener('click', e => {
    e.stopPropagation();
    const joinUrl = btn.dataset.qrUrl || this.getShareJoinUrl();
    const code = btn.dataset.qrCode || '';
    const label = btn.dataset.qrLabel || 'Skanna för att gå med';
    openShareQrModal(this.root, {title: `QR · ${label}`, joinUrl, code});
   })
  );

  this.shell.querySelectorAll('[data-fb-img]').forEach(img => {
   img.addEventListener('dragstart', e => e.preventDefault());
   img.addEventListener('dblclick', e => {
    e.stopPropagation();
    const fb = (slide?.freeBlocks || []).find(b => b.id === img.dataset.fbImg);
    if (fb?.imageUrl) {
     openMediaViewer(this.root, {src: fb.imageUrl, title: fb.text || 'Bild', caption: fb.text || ''});
    }
   });
  });

  this.shell.querySelectorAll('.deck-source-card img').forEach(img => {
   img.addEventListener('click', e => {
    e.stopPropagation();
    const src = img.getAttribute('src') || img.src;
    if (src) openMediaViewer(this.root, {src, title: img.alt || 'Bild'});
   });
  });

  // Inline bullet quick-add (works in collab and add_only modes!)
  this.shell.querySelector('[data-add-bullet]')?.addEventListener('submit', e => {
   e.preventDefault();
   const input = e.target.querySelector('[name="bullet"]');
   const text = input?.value?.trim();
   if (!text || !slide) return;
   input.value = '';
   this.op({type: 'slide.appendBullet', slideId: slide.id, text});
  });

  // Slide thumbnails: click + drag-and-drop reorder
  this.shell.querySelectorAll('[data-goto]').forEach(b => {
   b.addEventListener('click', e => {
    const id = b.dataset.goto;
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey) {
     e.preventDefault();
     e.stopPropagation();
     const allSlides = this.doc?.slides || [];
     const targets =
      this.selectedIds.has(id) && this.selectedIds.size > 1 ? allSlides.filter(s => this.selectedIds.has(s.id)) : allSlides.filter(s => s.id === id);
     if (targets.length && this.copyDeckSlides(targets)) {
      flashCopiedElement(b);
     }
     return;
    }
    if (e.shiftKey) {
     e.preventDefault();
     e.stopPropagation();
     this.selectedIds = toggleSelection(this.selectedIds, id, {
      additive: true
     });
     this.render();
     return;
    }
    if (this.selectedIds.size) this.selectedIds = new Set();
    if (this.perms.navMode === 'follow' && !this.isAdmin) return;
    saveViewState(this.roomId, {localSlideId: id});
    if (this.isAdmin) this.op({type: 'slide.goto', slideId: id});
    else {
     this.localSlideId = id;
     this.render();
    }
   });
   b.addEventListener('contextmenu', e => {
    e.preventDefault();
    e.stopPropagation();
    const targetSlide = (this.doc?.slides ?? []).find(s => s.id === b.dataset.goto);
    if (!targetSlide) return;
    const slideItem = {
     title: targetSlide.title || 'Slide',
     text: [targetSlide.title, ...(targetSlide.bullets || [])].filter(Boolean).join('\n'),
     bullets: [...(targetSlide.bullets || [])],
     kind: 'note',
     color: targetSlide.accent || '#38bdf8',
     sourceTool: 'deck',
     sourceRoomId: this.roomId,
     sourceEntityId: targetSlide.id
    };
    openContextMenu(this.root, {
     x: e.clientX,
     y: e.clientY,
     title: `Slide: ${targetSlide.title || 'Slide'}`,
     items: [
      {header: 'Skicka slide till'},
      {
       label: 'Board (kopia)',
       onSelect: () => this.dispatchTransfer('whiteboard', [slideItem], 'copy')
      },
      {
       label: 'Board (live-länk)',
       hint: 'live',
       onSelect: () => this.dispatchTransfer('whiteboard', [slideItem], 'live')
      },
      {
       label: 'Anteckningar',
       onSelect: () => this.dispatchTransfer('notes', [slideItem], 'copy')
      },
      {
       label: 'Mindmap',
       onSelect: () => this.dispatchTransfer('mindmap', [slideItem], 'copy')
      },
      {
       label: 'Pulse',
       onSelect: () => this.dispatchTransfer('pulse', [slideItem], 'copy')
      }
     ]
    });
   });
   if (this.canEdit) {
    b.addEventListener('dragstart', () => {
     this.dragThumbId = b.dataset.goto;
    });
    b.addEventListener('dragover', e => {
     e.preventDefault();
     b.classList.add('drag-over');
    });
    b.addEventListener('dragleave', () => b.classList.remove('drag-over'));
    b.addEventListener('drop', e => {
     e.preventDefault();
     b.classList.remove('drag-over');
     const targetId = b.dataset.goto;
     if (!this.dragThumbId || this.dragThumbId === targetId) return;
     const targetIdx = (this.doc?.slides ?? []).findIndex(s => s.id === targetId);
     if (targetIdx >= 0)
      this.op({
       type: 'slide.move',
       slideId: this.dragThumbId,
       index: targetIdx
      });
     this.dragThumbId = null;
    });
   }
  });

  this.shell.querySelectorAll('[data-rx]').forEach(b =>
   b.addEventListener('click', () =>
    this.op({
     type: 'reaction.send',
     slideId: slide?.id,
     emoji: b.dataset.rx
    })
   )
  );
  this.shell.querySelector('[data-modal-close]')?.addEventListener('click', () => {
   this.modalKind = null;
   this.render();
  });

  if (this.modalKind === 'edit' && slide) {
   let selectedColor = slide.accent;
   this.shell.querySelectorAll('[data-ed-color]').forEach(b =>
    b.addEventListener('click', () => {
     selectedColor = b.dataset.edColor;
     this.op({
      type: 'slide.update',
      slideId: slide.id,
      patch: {accent: selectedColor}
     });
    })
   );
   this.shell.querySelector('[data-ed="layout"]')?.addEventListener('change', e => {
    this.op({
     type: 'slide.update',
     slideId: slide.id,
     patch: {layout: e.target.value}
    });
   });
   this.shell.querySelector('[data-ed="sourcePicker"]')?.addEventListener('change', e => {
    const chosenId = e.target.value;
    const idInput = this.shell.querySelector('[data-ed="sourceId"]');
    if (idInput && chosenId) idInput.value = chosenId;
   });
   this.shell.querySelector('[data-modal-kpi-add]')?.addEventListener('click', () => {
    const kpis = Array.isArray(slide.kpis) ? [...slide.kpis] : [];
    kpis.push({value: 'Ny siffra', label: 'Nyckeltal', delta: '+0%', source: 'Manuell'});
    this.op({type: 'slide.update', slideId: slide.id, patch: {kpis}});
   });
   this.shell.querySelectorAll('[data-modal-kpi-del]').forEach(btn =>
    btn.addEventListener('click', () => {
     const idx = Number(btn.dataset.modalKpiDel);
     const kpis = (Array.isArray(slide.kpis) ? slide.kpis : []).filter((_, i) => i !== idx);
     this.op({type: 'slide.update', slideId: slide.id, patch: {kpis}});
    })
   );
   this.shell.querySelector('[data-ed-save]')?.addEventListener('click', () => {
    const val = key => this.shell.querySelector(`[data-ed="${key}"]`)?.value;
    const rawInc = val('includeInToc');
    const includeInToc = rawInc === 'true' ? true : rawInc === 'false' ? false : 'auto';
    const estRaw = val('estimatedMinutes');
    const estimatedMinutes = estRaw !== '' && estRaw !== undefined ? Number(estRaw) : null;
    const patch = {
     layout: val('layout') ?? slide.layout,
     transition: val('transition') ?? slide.transition,
     revealMode: val('revealMode') ?? slide.revealMode,
     title: val('title') ?? slide.title,
     subtitle: val('subtitle') ?? '',
     body: val('body') ?? slide.body,
     leftTitle: val('leftTitle') ?? slide.leftTitle,
     leftBody: val('leftBody') ?? slide.leftBody,
     rightTitle: val('rightTitle') ?? slide.rightTitle,
     rightBody: val('rightBody') ?? slide.rightBody,
     quoteAuthor: val('quoteAuthor') ?? slide.quoteAuthor,
     embedTool: val('embedTool') ?? slide.embedTool,
     embedRoomId: val('embedRoomId') ?? slide.embedRoomId,
     includeInToc,
     ownerName: val('ownerName') ?? slide.ownerName,
     sectionGroup: val('sectionGroup') ?? slide.sectionGroup,
     estimatedMinutes,
     accent: selectedColor,
     notes: val('notes') ?? slide.notes
    };
    const kpiRows = [...this.shell.querySelectorAll('[data-kpi-row]')];
    if (kpiRows.length || this.shell.querySelector('[data-modal-kpi-list]')) {
     patch.kpis = kpiRows
      .map(row => ({
       value: row.querySelector('[data-kpi-col="value"]')?.value?.trim() || '',
       label: row.querySelector('[data-kpi-col="label"]')?.value?.trim() || '',
       delta: row.querySelector('[data-kpi-col="delta"]')?.value?.trim() || '',
       source: row.querySelector('[data-kpi-col="source"]')?.value?.trim() || ''
      }))
      .filter(k => k.value || k.label);
    }
    const spotFacts = val('spotFacts');
    if (spotFacts !== undefined || val('spotBadge') !== undefined || val('spotQr') !== undefined) {
     const facts = (spotFacts || '')
      .split(/\r?\n/)
      .map(l => l.trim())
      .filter(Boolean)
      .map(l => {
       const [label = '', value = ''] = l.split('|').map(x => x.trim());
       return {label, value};
      });
     patch.spotlight = {
      ...(slide.spotlight || {}),
      dateBadge: val('spotBadge') ?? slide.spotlight?.dateBadge ?? '',
      qrUrl: val('spotQr') ?? slide.spotlight?.qrUrl ?? '',
      facts
     };
    }
    if (val('qaSubprompt') !== undefined) {
     patch.qaConfig = {
      ...(slide.qaConfig || {}),
      subprompt: val('qaSubprompt')
     };
    }
    const progEl = this.shell.querySelector('[data-ed="showTocProgress"]');
    if (progEl) patch.showTocProgress = progEl.checked;
    const srcId = val('sourceId');
    if (srcId !== undefined && srcId.trim()) {
     patch.sourceBinding = {
      ...(slide.sourceBinding || {}),
      sourceId: srcId.trim(),
      viewId: (val('sourceViewId') || 'v_approved').trim(),
      layout: val('sourceLayout') || 'gallery',
      limit: Number(val('sourceLimit')) || 12,
      mode: slide.sourceBinding?.mode || 'live'
     };
     for (const k of [...this.sourceViewCache.keys()]) {
      if (k.startsWith(`${patch.sourceBinding.sourceId}:`)) this.sourceViewCache.delete(k);
     }
    }
    this.modalKind = null;
    this.op({type: 'slide.update', slideId: slide.id, patch});
   });
  }

  if (this.modalKind === 'context') {
   const cval = k => this.shell.querySelector(`[data-ctx="${k}"]`)?.value ?? '';
   this.shell.querySelectorAll('[data-ctx-token]').forEach(btn =>
    btn.addEventListener('click', () => {
     const t = btn.dataset.ctxToken;
     navigator.clipboard?.writeText?.(t);
     btn.classList.add('primary');
    })
   );
   this.shell.querySelector('[data-ctx-freeze]')?.addEventListener('click', async e => {
    const action = e.currentTarget.dataset.ctxFreeze;
    await this.op({
     type: 'deck.context.set',
     action,
     officeName: cval('officeName'),
     meetingDate: cval('meetingDate'),
     meetingTime: cval('meetingTime'),
     periodStart: cval('periodStart'),
     periodEnd: cval('periodEnd')
    });
    this.modalKind = null;
    this.render();
   });
   this.shell.querySelector('[data-ctx-save]')?.addEventListener('click', async () => {
    await this.op({
     type: 'deck.context.set',
     officeName: cval('officeName'),
     meetingDate: cval('meetingDate'),
     meetingTime: cval('meetingTime'),
     periodStart: cval('periodStart'),
     periodEnd: cval('periodEnd')
    });
    this.modalKind = null;
    this.render();
   });
  }

  if (this.modalKind === 'upcoming' && slide) {
   const b = slide.dataBinding || {};
   const gatherUpcomingPatch = () => {
    const selectedUids = [...this.shell.querySelectorAll('[data-up-pick]:checked')].map(el => el.dataset.upPick);
    const customOverrides = {...(b.customOverrides || {})};
    this.shell.querySelectorAll('[data-up-note]').forEach(inp => {
     const uid = inp.dataset.upNote;
     const note = inp.value.trim();
     if (note) customOverrides[uid] = {...(customOverrides[uid] || {}), note};
     else if (customOverrides[uid]) delete customOverrides[uid].note;
    });
    const horizonDays = Number(this.shell.querySelector('[data-up="horizonDays"]')?.value) || 60;
    const viewStyle = this.shell.querySelector('[data-up="viewStyle"]')?.value || 'timeline';
    const includeOutlook = Boolean(this.shell.querySelector('[data-up="includeOutlook"]')?.checked);
    const routineFooter = this.shell.querySelector('[data-up="routineFooter"]')?.value ?? '';
    const promptFooter = this.shell.querySelector('[data-up="promptFooter"]')?.value ?? '';
    return {
     ...b,
     horizonDays,
     viewStyle,
     includeOutlook,
     selectedUids,
     customOverrides,
     routineFooter,
     promptFooter
    };
   };
   this.shell.querySelector('[data-up-sync]')?.addEventListener('click', async () => {
    await this.op({
     type: 'slide.update',
     slideId: slide.id,
     patch: {dataBinding: gatherUpcomingPatch()}
    });
    const updatedSlide = this.doc?.slides?.find(s => s.id === slide.id) ?? slide;
    await this.syncUpcomingEvents(updatedSlide);
   });
   this.shell.querySelector('[data-up-manual-form]')?.addEventListener('submit', async e => {
    e.preventDefault();
    const title = e.target.querySelector('[name="mTitle"]')?.value?.trim();
    const date = e.target.querySelector('[name="mDate"]')?.value?.trim() || '';
    const location = e.target.querySelector('[name="mLoc"]')?.value?.trim() || '';
    if (!title) return;
    const cur = gatherUpcomingPatch();
    const uid = `manual_${Date.now().toString(36)}`;
    const nextManual = [...(b.manualItems || []), {uid, source: 'manual', date, title, location}];
    await this.op({
     type: 'slide.update',
     slideId: slide.id,
     patch: {
      dataBinding: {
       ...cur,
       manualItems: nextManual,
       selectedUids: [...cur.selectedUids, uid]
      }
     }
    });
   });
   this.shell.querySelectorAll('[data-up-lift]').forEach(btn =>
    btn.addEventListener('click', async () => {
     const uid = btn.dataset.upLift;
     const pool = [...(b.cachedItems ?? []), ...(b.manualItems ?? [])];
     const item = pool.find(it => it.uid === uid);
     if (!item) return;
     this.modalKind = null;
     await this.op({
      type: 'slide.createFromEvent',
      afterId: slide.id,
      event: item
     });
    })
   );
   this.shell.querySelector('[data-up-save]')?.addEventListener('click', async () => {
    const nextBinding = gatherUpcomingPatch();
    this.modalKind = null;
    await this.op({
     type: 'slide.update',
     slideId: slide.id,
     patch: {dataBinding: nextBinding}
    });
   });
  }

  if (this.modalKind === 'slash') {
   const searchEl = this.shell.querySelector('[data-slash-search]');
   searchEl?.focus();
   searchEl?.addEventListener('input', e => {
    this.slashQuery = e.target.value;
    this.render();
    const nextInp = this.shell.querySelector('[data-slash-search]');
    if (nextInp) {
     nextInp.focus();
     nextInp.setSelectionRange(nextInp.value.length, nextInp.value.length);
    }
   });
   this.shell
    .querySelectorAll('[data-slash-add]')
    .forEach(btn => btn.addEventListener('click', () => void this.addSmartSlidePreset(btn.dataset.slashAdd, slide?.id)));
  }

  if (this.modalKind === 'qa') {
   this.shell.querySelector('[data-qa-form]')?.addEventListener('submit', e => {
    e.preventDefault();
    const input = e.target.querySelector('[name="qaText"]');
    const text = input?.value?.trim();
    if (!text) return;
    input.value = '';
    this.op({type: 'qa.add', slideId: slide?.id, text});
   });
   this.shell.querySelectorAll('[data-qa-res]').forEach(b => b.addEventListener('click', () => this.op({type: 'qa.resolve', qaId: b.dataset.qaRes})));
   this.shell.querySelectorAll('[data-qa-del]').forEach(b => b.addEventListener('click', () => this.op({type: 'qa.delete', qaId: b.dataset.qaDel})));
  }

  if (this.modalKind === 'report') {
   this.shell.querySelectorAll('[data-rep-tab]').forEach(b =>
    b.addEventListener('click', () => {
     this.reportTab = b.dataset.repTab;
     this.render();
    })
   );
   this.shell.querySelector('[data-rep-copy]')?.addEventListener('click', () => {
    navigator.clipboard?.writeText?.(deckToMarkdown(this.doc));
   });
   this.shell.querySelector('[data-rep-dl]')?.addEventListener('click', () => {
    const blob = new Blob([deckToHtml(this.doc)], {
     type: 'text/html;charset=utf-8'
    });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${this.doc.title || 'studio-deck'}.html`;
    a.click();
    URL.revokeObjectURL(a.href);
   });
  }

  if (this.modalKind === 'facilitate') {
   this.shell
    .querySelectorAll('[data-perm-edit]')
    .forEach(b => b.addEventListener('click', () => this.op({type: 'deck.permissions', editMode: b.dataset.permEdit})));
   this.shell
    .querySelectorAll('[data-perm-nav]')
    .forEach(b => b.addEventListener('click', () => this.op({type: 'deck.permissions', navMode: b.dataset.permNav})));
   this.shell.querySelector('[data-perm-qa]')?.addEventListener('click', e =>
    this.op({
     type: 'deck.permissions',
     allowQa: e.currentTarget.dataset.permQa === '1'
    })
   );
   this.shell.querySelector('[data-perm-rx]')?.addEventListener('click', e =>
    this.op({
     type: 'deck.permissions',
     allowReactions: e.currentTarget.dataset.permRx === '1'
    })
   );
   this.shell.querySelectorAll('[data-fac-theme]').forEach(b => b.addEventListener('click', () => this.setThemeInstant(b.dataset.facTheme)));
   this.shell.querySelectorAll('[data-fac-timer]').forEach(b =>
    b.addEventListener('click', () => {
     const ms = Number(b.dataset.facTimer);
     this.op({
      type: 'deck.timer',
      timer: ms > 0 ? {endsAt: Date.now() + ms, durationMs: ms} : null
     });
    })
   );
   this.shell.querySelectorAll('[data-fac-wm]').forEach(b =>
    b.addEventListener('click', () => {
     const act = b.dataset.facWm;
     if (act === 'none') return this.op({type: 'deck.watermark', watermark: null});
     if (act === 'consid')
      return this.op({
       type: 'deck.watermark',
       watermark: {
        preset: 'consid',
        text: '',
        style: 'center',
        opacity: 0.08
       }
      });
     const text = this.shell.querySelector('[data-fac-wm-text]')?.value?.trim() || '';
     this.op({
      type: 'deck.watermark',
      watermark: text ? {preset: 'custom', text, style: 'center', opacity: 0.08} : null
     });
    })
   );
   this.shell.querySelector('[data-fac-save-close]')?.addEventListener('click', async () => {
    const text = this.shell.querySelector('[data-fac-wm-text]')?.value?.trim() || '';
    if (text) {
     await this.op({
      type: 'deck.watermark',
      watermark: {
       preset: 'custom',
       text,
       style: 'center',
       opacity: 0.08
      }
     });
    }
    this.modalKind = null;
    this.render();
   });
  }

  if (this.modalKind === 'master') {
   const val = k => this.shell.querySelector(`[data-m="${k}"]`)?.value ?? '';
   const updateTarget = (target, patch) => {
    if (target === 'slideNumber') {
     return this.op({type: 'deck.master', slideNumber: patch});
    }
    return this.op({type: 'deck.master', zones: {[target]: patch}});
   };
   const getTargetCfg = target => (target === 'slideNumber' ? this.master.slideNumber : this.master.zones[target] || {});

   this.shell.querySelectorAll('[data-m-tab]').forEach(btn =>
    btn.addEventListener('click', () => {
     this.masterTab = btn.dataset.mTab;
     this.render();
    })
   );
   this.shell
    .querySelectorAll('[data-m-sn-mode]')
    .forEach(btn => btn.addEventListener('click', () => void this.op({type: 'deck.master', slideNumber: {mode: btn.dataset.mSnMode}})));
   this.shell.querySelectorAll('[data-m-sn-pos]').forEach(btn =>
    btn.addEventListener('click', () => {
     const pos = btn.dataset.mSnPos;
     const curMode = this.master.slideNumber.mode;
     void this.op({
      type: 'deck.master',
      slideNumber: {position: pos, ...(curMode === 'off' ? {mode: 'number'} : {})}
     });
    })
   );
   this.shell.querySelectorAll('[data-m-align]').forEach(btn =>
    btn.addEventListener('click', () => {
     const [target, align] = btn.dataset.mAlign.split(':');
     void updateTarget(target, {align});
    })
   );
   this.shell.querySelectorAll('[data-m-orient]').forEach(btn =>
    btn.addEventListener('click', () => {
     const [target, orientation] = btn.dataset.mOrient.split(':');
     void updateTarget(target, {orientation, rotation: 0});
    })
   );
   this.shell.querySelectorAll('[data-m-rot-delta]').forEach(btn =>
    btn.addEventListener('click', () => {
     const [target, d] = btn.dataset.mRotDelta.split(':');
     const cur = Number(getTargetCfg(target).rotation) || 0;
     let next = cur + Number(d);
     if (next > 180) next -= 360;
     if (next < -180) next += 360;
     void updateTarget(target, {rotation: next});
    })
   );
   this.shell.querySelectorAll('[data-m-rot-set]').forEach(btn =>
    btn.addEventListener('click', () => {
     const [target, angle] = btn.dataset.mRotSet.split(':');
     void updateTarget(target, {rotation: Number(angle), orientation: 'horizontal'});
    })
   );
   this.shell.querySelectorAll('[data-m-nudge]').forEach(btn =>
    btn.addEventListener('click', e => {
     const [target, dxRaw, dyRaw] = btn.dataset.mNudge.split(':');
     const mult = e.shiftKey ? 3 : 1;
     const cur = getTargetCfg(target);
     void updateTarget(target, {
      offsetX: (Number(cur.offsetX) || 0) + Number(dxRaw) * mult,
      offsetY: (Number(cur.offsetY) || 0) + Number(dyRaw) * mult
     });
    })
   );
   this.shell.querySelectorAll('[data-m-reset-pos]').forEach(btn =>
    btn.addEventListener('click', () => {
     const target = btn.dataset.mResetPos;
     void updateTarget(target, {offsetX: 0, offsetY: 0, rotation: 0, orientation: 'horizontal'});
    })
   );
   this.shell.querySelector('[data-m-footer-title]')?.addEventListener('change', e => {
    void this.op({type: 'deck.master', showDeckTitleInFooter: Boolean(e.target.checked)});
   });
   const liveTextInp = this.shell.querySelector('[data-m-live-text]');
   if (liveTextInp) {
    attachRefPicker(liveTextInp, this.buildDeckInlinePickerOptions(slide));
    const zoneKey = liveTextInp.dataset.mLiveText;
    liveTextInp.addEventListener('change', e => void this.op({type: 'deck.master', [zoneKey]: e.target.value}));
    liveTextInp.addEventListener('blur', e => {
     if (e.target.value !== this.master[zoneKey]) {
      void this.op({type: 'deck.master', [zoneKey]: e.target.value});
     }
    });
   }
   this.shell.querySelector('[data-m="font"]')?.addEventListener('change', e => {
    void this.op({type: 'deck.master', font: e.target.value});
   });
   this.shell.querySelector('[data-m-reset-slide]')?.addEventListener('click', () => {
    if (slide) void this.op({type: 'slide.update', slideId: slide.id, patch: {stageSize: null}});
   });
   this.shell.querySelector('[data-m-apply-size]')?.addEventListener('click', () => {
    void this.op({
     type: 'deck.master',
     stageSize: {w: Number(val('stageW')) || 960, h: Number(val('stageH')) || 540}
    });
   });
  }
 }

 applySuggestedEdit(review) {
  if (!review?.targetId || typeof review.suggestedText !== 'string') return false;
  const sep = review.targetId.indexOf(':');
  if (sep < 0) return false;
  const slideId = review.targetId.slice(0, sep);
  const targetKey = review.targetId.slice(sep + 1);
  const slide = this.doc?.slides?.find(s => s.id === slideId);
  if (!slide) return false;
  const selTxt = String(review.selectedText || '');
  if (review.targetType === 'deck_freeblock') {
   const fb = (slide.freeBlocks || []).find(b => b.id === targetKey);
   if (!fb) return false;
   const cur = String(fb.text || '');
   const nextText = selTxt && cur.includes(selTxt) ? cur.replace(selTxt, review.suggestedText) : review.suggestedText;
   return Boolean(this.op({type: 'slide.updateFreeBlock', slideId, blockId: targetKey, patch: {text: nextText}}));
  }
  const allowedFields = ['title', 'subtitle', 'body', 'leftTitle', 'leftBody', 'rightTitle', 'rightBody', 'quoteAuthor', 'notes'];
  const field = allowedFields.includes(targetKey) ? targetKey : 'body';
  const cur = String(slide[field] || '');
  const nextVal = selTxt && cur.includes(selTxt) ? cur.replace(selTxt, review.suggestedText) : review.suggestedText;
  return Boolean(this.op({type: 'slide.update', slideId, patch: {[field]: nextVal}}));
 }
}

if (!globalThis.customElements?.get?.('emergens-deck')) {
 globalThis.customElements?.define?.('emergens-deck', EmergensDeck);
}
