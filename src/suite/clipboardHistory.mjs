// Delad intern urklippshistorik för hela Concept-sviten (Ark, Notes, Deck, Board, Mind).
// Lagras lokalt i webbläsaren och ger Ctrl+Alt+V / `/clipboard` med snabbsökning,
// fästning och formel- vs värde-inklistring.

import {normalizeBrandToolKey, toolShortName} from './brand.mjs';
import {syncOverlayThemeMode} from './themes.mjs';
import {
 SUITE_MODAL_CLIP_SEL,
 getDeepActiveElement,
 handleTopSuiteOverlayEscape,
 hasOpenSuiteOverlay,
 isTopSuiteOverlay,
 pushSuiteOverlay,
 removeSuiteOverlay,
 trackOpenSuiteModal
} from './toolElementBase.mjs';

export const CLIPBOARD_STORAGE_KEY = 'concept.suite.clipboardHistory.v1';
export const CONCEPT_CLIPBOARD_MIME = 'application/x-concept-clipboard';
export const CLIPBOARD_MAX_ENTRIES = 30;

const memoryStore = new Map();
let lastProgrammaticCopy = null;
const EDITABLE_CLIP_SEL = 'input, textarea, select, [contenteditable]';

function isNodeEditableForClipboard(node) {
 if (!node || typeof node !== 'object') return false;
 return Boolean(node.isContentEditable || (typeof node.matches === 'function' && node.matches(EDITABLE_CLIP_SEL)));
}

function resolveFirstToolHostInPath(path) {
 for (const node of Array.isArray(path) ? path : []) {
  const tag = node?.tagName;
  if (typeof tag === 'string' && /^EMERGENS-/i.test(tag)) return node;
 }
 return null;
}

/** Markerar vilket Concept-verktyg som senast tog emot användarfokus eller pekarklick. */
export function markActiveClipboardTool(el) {
 if (el) globalThis.__conceptLastActiveTool = el;
}

/** Rensar aktivt urklippsverktyg när komponenten tas bort ur DOM. */
export function clearActiveClipboardTool(el) {
 if (globalThis.__conceptLastActiveTool === el) {
  globalThis.__conceptLastActiveTool = null;
 }
}

/**
 * Avgör säkert om just detta verktygselement ska hantera ett urklippsevent (`copy` / `paste` / `Ctrl+C`).
 */
export function isToolElementActiveForClipboard(el, event = null, {allowEditable = false} = {}) {
 if (!el || el.isConnected === false) return false;
 if (globalThis.__conceptOpenSuiteModals?.size > 0) return false;
 if (globalThis.document?.querySelector?.('.mf-backdrop')) return false;

 const path = typeof event?.composedPath === 'function' ? event.composedPath() : event?.target ? [event.target] : [];
 if (path.some(node => typeof node?.matches === 'function' && node.matches(SUITE_MODAL_CLIP_SEL))) {
  return false;
 }

 const firstHost = resolveFirstToolHostInPath(path);
 if (firstHost && firstHost !== el) return false;

 if (!allowEditable) {
  if (path.some(node => isNodeEditableForClipboard(node))) return false;
  const shadowActive = getDeepActiveElement(el.root);
  if (isNodeEditableForClipboard(shadowActive)) return false;
  const docActive = getDeepActiveElement(globalThis.document);
  if (docActive && docActive !== el && isNodeEditableForClipboard(docActive)) return false;
 }

 if (path.includes(el)) return true;
 const shadowActive = getDeepActiveElement(el.root);
 if (shadowActive && el.root?.contains?.(shadowActive)) return true;
 if (globalThis.document?.activeElement === el) return true;

 const studioPane = typeof el.closest === 'function' ? el.closest('.s-pane') : null;
 if (studioPane) {
  return Boolean(studioPane.classList?.contains('active') && (!globalThis.__conceptLastActiveTool || globalThis.__conceptLastActiveTool === el));
 }
 return globalThis.__conceptLastActiveTool === el;
}

/**
 * Skriver en urklippspost både till native clipboardEvent (`clipboardData`) och async systemurklipp.
 */
export function writeClipboardEntryToNative(entry, clipboardEvent = null) {
 if (!entry || typeof entry !== 'object') return false;
 const plain = String(entry.plainText ?? entry.imageUrl ?? entry.preview ?? '');
 lastProgrammaticCopy = {
  entryId: entry.id || '',
  copiedAt: Date.now(),
  plainText: plain,
  osWriteSucceeded: false
 };

 if (clipboardEvent?.clipboardData) {
  clipboardEvent.preventDefault?.();
  try {
   clipboardEvent.clipboardData.setData('text/plain', plain);
  } catch {
   // Ignorera om webbläsaren begränsar clipboardData
  }
  try {
   clipboardEvent.clipboardData.setData(
    CONCEPT_CLIPBOARD_MIME,
    JSON.stringify({
     id: entry.id || '',
     kind: entry.kind || 'text',
     sourceTool: entry.sourceTool || 'concept',
     copiedAt: entry.copiedAt || Date.now()
    })
   );
  } catch {
   // Ignorera om webbläsaren begränsar anpassade MIME-typer
  }
  lastProgrammaticCopy.osWriteSucceeded = true;
  return true;
 }

 try {
  const writer = globalThis.navigator?.clipboard?.writeText;
  if (typeof writer === 'function') {
   const p = writer.call(globalThis.navigator.clipboard, plain);
   if (p && typeof p.then === 'function') {
    p.then(
     () => {
      if (lastProgrammaticCopy && lastProgrammaticCopy.entryId === (entry.id || '')) {
       lastProgrammaticCopy.osWriteSucceeded = true;
      }
     },
     () => {}
    );
   } else {
    lastProgrammaticCopy.osWriteSucceeded = true;
   }
  }
 } catch {
  // Best-effort — intern urklippshistorik fungerar ändå via fallback
 }
 return false;
}

/**
 * Tolkar `paste`-eventets `clipboardData` mot Concept MIME, extern bild eller synkad historikpost.
 */
export function resolveClipboardEntryForPaste(clipboardData, {structuredKinds = null, storage = null} = {}) {
 const mimeRaw = clipboardData?.getData?.(CONCEPT_CLIPBOARD_MIME) || '';
 if (mimeRaw) {
  try {
   const parsed = JSON.parse(mimeRaw);
   const list = listClipboardEntries({storage});
   const matched = (parsed?.id && list.find(it => it.id === parsed.id)) || getLatestClipboardEntry({storage});
   if (matched && (!structuredKinds || structuredKinds.has(matched.kind))) {
    return {entry: matched, source: 'concept-mime', hasExternalImage: false, nativeText: String(clipboardData?.getData?.('text/plain') || '')};
   }
  } catch {
   // Fall tillbaka till textmatchning
  }
 }

 const hasExternalImage =
  (clipboardData?.files?.length || 0) > 0 || Array.from(clipboardData?.items || []).some(it => Boolean(it?.type?.startsWith?.('image/')));
 if (hasExternalImage) {
  return {entry: null, source: 'external-image', hasExternalImage: true, nativeText: ''};
 }

 const nativeText = String(clipboardData?.getData?.('text/plain') || '');
 const trimmedNative = nativeText.trim();
 const latest = getLatestClipboardEntry({storage});
 const isAllowed = Boolean(latest && (!structuredKinds || structuredKinds.has(latest.kind)));

 if (isAllowed) {
  const norm = s =>
   String(s || '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .trim();
  const entryPlain = norm(latest.plainText || latest.imageUrl || '');
  const recentUnwrittenCopy = Boolean(
   lastProgrammaticCopy &&
    lastProgrammaticCopy.entryId === latest.id &&
    !lastProgrammaticCopy.osWriteSucceeded &&
    Date.now() - lastProgrammaticCopy.copiedAt < 5 * 60 * 1000
  );
  if (!trimmedNative || (entryPlain && norm(nativeText) === entryPlain) || recentUnwrittenCopy) {
   return {entry: latest, source: 'history-match', hasExternalImage: false, nativeText};
  }
 }

 return {entry: null, source: trimmedNative ? 'native-text' : 'empty', hasExternalImage: false, nativeText};
}

/** Ger ett tydligt visuellt blixt-kvitto när ett objekt kopierats med t.ex. Ctrl+Klick. */
export function flashCopiedElement(el) {
 if (!el?.classList) return;
 clearTimeout(el.__copyFlashTimer);
 el.classList.remove('is-copy-flash');
 void el.offsetWidth;
 el.classList.add('is-copy-flash');
 el.__copyFlashTimer = setTimeout(() => {
  el.classList?.remove('is-copy-flash');
 }, 420);
}

function getStorage(override = null) {
 if (override && typeof override.getItem === 'function' && typeof override.setItem === 'function') {
  return override;
 }
 try {
  if (typeof globalThis.window !== 'undefined' && globalThis.window.localStorage) {
   return globalThis.window.localStorage;
  }
 } catch {
  // Ignorera om localStorage är blockerat
 }
 return null;
}

function readRawList(opts = {}) {
 const store = getStorage(opts.storage);
 let raw = '';
 try {
  raw = store ? store.getItem(CLIPBOARD_STORAGE_KEY) : memoryStore.get(CLIPBOARD_STORAGE_KEY) || '';
 } catch {
  raw = memoryStore.get(CLIPBOARD_STORAGE_KEY) || '';
 }
 if (!raw) return [];
 try {
  const parsed = JSON.parse(raw);
  return Array.isArray(parsed) ? parsed.filter(it => it && typeof it === 'object') : [];
 } catch {
  return [];
 }
}

function writeRawList(list, opts = {}) {
 const serialized = JSON.stringify(list);
 const store = getStorage(opts.storage);
 if (store) {
  try {
   store.setItem(CLIPBOARD_STORAGE_KEY, serialized);
  } catch {
   // Fall tillbaka tyst om lagringskvot överskrids (behåll slimmad historik)
   try {
    const slim = list.slice(0, 12).map(it => ({...it, imageUrl: it.imageUrl && it.imageUrl.length > 16000 ? '' : it.imageUrl}));
    store.setItem(CLIPBOARD_STORAGE_KEY, JSON.stringify(slim));
   } catch {
    memoryStore.set(CLIPBOARD_STORAGE_KEY, serialized);
   }
  }
 } else {
  memoryStore.set(CLIPBOARD_STORAGE_KEY, serialized);
 }
 try {
  globalThis.window?.dispatchEvent?.(new CustomEvent('concept-clipboard-updated'));
 } catch {
  // Ignorera i headless Node
 }
}

function registerModalOpen(el, open) {
 trackOpenSuiteModal(el, open);
}

function safeClonePayload(payload) {
 if (payload === undefined || payload === null) return null;
 try {
  return JSON.parse(JSON.stringify(payload));
 } catch {
  return null;
 }
}

function entrySignature(entry) {
 if (entry.kind === 'canvas-group' && Array.isArray(entry.payload?.items)) {
  const sigItems = entry.payload.items
   .map(it => {
    const extra = [
     Array.isArray(it.items) ? JSON.stringify(it.items) : '',
     Array.isArray(it.headers) ? JSON.stringify(it.headers) : '',
     Array.isArray(it.rows) ? JSON.stringify(it.rows) : '',
     it.shortcut ? JSON.stringify(it.shortcut) : '',
     it.personName || '',
     it.personRole || '',
     it.personEmail || '',
     it.qrUrl || '',
     it.qrCode || ''
    ]
     .filter(Boolean)
     .join(';');
    return `${it.kind || ''}:${it.dx ?? 0},${it.dy ?? 0}:${it.title || ''}:${it.text || ''}:${it.imageUrl || ''}${extra ? `:${extra}` : ''}`;
   })
   .join('|');
  return `canvas-group::${sigItems}`;
 }
 if (entry.kind === 'ark-cells' && entry.payload?.matrixRaw) {
  return `ark-cells::${entry.plainText || ''}::${JSON.stringify(entry.payload.matrixRaw)}`;
 }
 return `${entry.kind || 'text'}::${entry.plainText || ''}::${entry.imageUrl || ''}`;
}

/** Lägger till ett kopierat objekt i Concept-urklippshistoriken (dedupliceras automatiskt). */
export function pushClipboardEntry(entry = {}, opts = {}) {
 const kind = String(entry.kind || 'text').trim() || 'text';
 const plainText = String(entry.plainText ?? '').trimEnd();
 const imageUrl = String(entry.imageUrl ?? '').trim();
 const payload = safeClonePayload(entry.payload);
 if (!plainText && !imageUrl && !payload) return null;

 const now = Number(opts.now || Date.now());
 const sourceTool =
  String(entry.sourceTool || 'concept')
   .trim()
   .toLowerCase() || 'concept';
 const sourceTitle = String(entry.sourceTitle || '')
  .trim()
  .slice(0, 100);
 const rawPreview = String(entry.preview || plainText || sourceTitle || (imageUrl ? 'Bild' : ''))
  .replace(/\s+/g, ' ')
  .trim();
 const preview = rawPreview.slice(0, 160) || 'Kopierat innehåll';

 const list = readRawList(opts);
 const nextSig = entrySignature({kind, plainText, imageUrl, payload});
 const existing = list.find(it => entrySignature(it) === nextSig);

 const item = {
  id: existing?.id || `clip_${now.toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
  kind,
  sourceTool,
  sourceTitle,
  preview,
  plainText,
  imageUrl,
  payload,
  pinned: Boolean(entry.pinned ?? existing?.pinned),
  copiedAt: now
 };

 const rest = list.filter(it => it.id !== item.id && entrySignature(it) !== nextSig);
 const combined = [item, ...rest];
 const maxItems = Math.max(1, Number(opts.maxEntries || CLIPBOARD_MAX_ENTRIES));
 let out = combined;
 if (combined.length > maxItems) {
  const pinned = combined.filter(it => it.pinned);
  const unpinned = combined.filter(it => !it.pinned);
  const keepUnpinned = Math.max(0, maxItems - pinned.length);
  out = [...pinned, ...unpinned.slice(0, keepUnpinned)].sort((a, b) => (b.copiedAt || 0) - (a.copiedAt || 0));
 }
 writeRawList(out, opts);
 return item;
}

/** Returnerar sparade urklippsposter (fästa först, sedan nyast först). */
export function listClipboardEntries(opts = {}) {
 const list = readRawList(opts);
 return [...list].sort((a, b) => {
  const pa = a.pinned ? 1 : 0;
  const pb = b.pinned ? 1 : 0;
  if (pa !== pb) return pb - pa;
  return (b.copiedAt || 0) - (a.copiedAt || 0);
 });
}

export function getLatestClipboardEntry(opts = {}) {
 const list = readRawList(opts).sort((a, b) => (b.copiedAt || 0) - (a.copiedAt || 0));
 return list[0] || null;
}

export function togglePinClipboardEntry(id, opts = {}) {
 const targetId = String(id || '').trim();
 if (!targetId) return false;
 const list = readRawList(opts);
 let toggled = false;
 const next = list.map(it => {
  if (it.id !== targetId) return it;
  toggled = true;
  return {...it, pinned: !it.pinned};
 });
 if (toggled) writeRawList(next, opts);
 return toggled;
}

export function removeClipboardEntry(id, opts = {}) {
 const targetId = String(id || '').trim();
 if (!targetId) return false;
 const list = readRawList(opts);
 const next = list.filter(it => it.id !== targetId);
 if (next.length === list.length) return false;
 writeRawList(next, opts);
 return true;
}

export function clearClipboardHistory({keepPinned = false} = {}, opts = {}) {
 if (!keepPinned) {
  writeRawList([], opts);
  return 0;
 }
 const kept = readRawList(opts).filter(it => it.pinned);
 writeRawList(kept, opts);
 return kept.length;
}

export function formatRelativeCopyTime(ts, now = Date.now()) {
 const num = typeof ts === 'number' ? ts : Number(ts);
 if (!Number.isFinite(num) || num <= 0) return '';
 const sec = Math.max(0, Math.round((now - num) / 1000));
 if (sec < 15) return 'nyss';
 if (sec < 60) return `${sec} s sen`;
 const min = Math.round(sec / 60);
 if (min < 60) return `${min} min sen`;
 const hr = Math.round(min / 60);
 if (hr < 24) return `${hr} h sen`;
 const d = new Date(num);
 return `${d.getDate()}/${d.getMonth() + 1}`;
}

const KIND_LABELS = Object.freeze({
 'ark-cells': 'Celler',
 'note-card': 'Anteckning',
 'note-cards': 'Anteckningar',
 'note-block': 'Fält',
 'note-blocks': 'Anteckningsfält',
 'mindmap-nodes': 'Gren / noder',
 'deck-slide': 'Slide',
 image: 'Bild',
 'deck-block': 'Slide-objekt',
 'board-item': 'Tavleobjekt',
 'canvas-group': 'Objektgrupp',
 text: 'Text'
});

/**
 * Öppnar den gemensamma Concept-urklippshistoriken som modal i valfri verktygsskugga eller document.body.
 */
export function openClipboardHistoryModal(mountEl, {targetTool = '', onPaste = null, onToast = null, storage = null} = {}) {
 const root = mountEl || globalThis.document?.body;
 const doc = root?.ownerDocument || globalThis.document;
 if (!root || !doc) return null;

 root.querySelectorAll?.('.suite-clip-backdrop')?.forEach?.(el => {
  registerModalOpen(el, false);
  el.remove();
 });

 const backdrop = doc.createElement('div');
 backdrop.className = 'suite-info-backdrop suite-clip-backdrop';
 syncOverlayThemeMode(backdrop, mountEl);
 backdrop.setAttribute('role', 'dialog');
 backdrop.setAttribute('aria-modal', 'true');
 backdrop.setAttribute('aria-label', 'Concept urklippshistorik');

 const dialog = doc.createElement('div');
 dialog.className = 'suite-info-dialog suite-clip-dialog';

 const head = doc.createElement('header');
 head.className = 'suite-info-head';
 const titleWrap = doc.createElement('div');
 const titleEl = doc.createElement('div');
 titleEl.className = 'suite-info-title';
 titleEl.textContent = '📋 Urklippshistorik inom Concept';
 const subEl = doc.createElement('div');
 subEl.className = 'suite-info-sub';
 subEl.textContent = targetTool
  ? `Klistra in i ${toolShortName(targetTool) || targetTool} · Enter klistrar in · Shift+Enter = bara text/värde`
  : 'Enter klistrar in markerad post · Ctrl+Alt+V öppnar när som helst';
 titleWrap.append(titleEl, subEl);

 const headBtns = doc.createElement('div');
 headBtns.className = 'suite-clip-head-btns';
 const clearBtn = doc.createElement('button');
 clearBtn.type = 'button';
 clearBtn.className = 'suite-clip-mini-btn';
 clearBtn.textContent = 'Rensa ofästa';
 clearBtn.title = 'Ta bort alla ofästa poster ur historiken';
 const closeBtn = doc.createElement('button');
 closeBtn.type = 'button';
 closeBtn.className = 'suite-mv-btn suite-mv-close';
 closeBtn.setAttribute('aria-label', 'Stäng (Esc)');
 closeBtn.textContent = '×';
 headBtns.append(clearBtn, closeBtn);
 head.append(titleWrap, headBtns);

 const searchWrap = doc.createElement('div');
 searchWrap.className = 'suite-clip-search-wrap';
 const searchInp = doc.createElement('input');
 searchInp.type = 'text';
 searchInp.className = 'suite-clip-search';
 searchInp.placeholder = 'Sök i urklippshistoriken (text, källverktyg, titel)…';
 searchInp.setAttribute('aria-label', 'Sök i urklippshistoriken');
 searchWrap.append(searchInp);

 const listEl = doc.createElement('div');
 listEl.className = 'suite-clip-list';
 listEl.setAttribute('role', 'listbox');

 dialog.append(head, searchWrap, listEl);
 backdrop.append(dialog);

 let activeIdx = 0;
 let currentItems = [];

 const close = () => {
  removeSuiteOverlay(backdrop);
  globalThis.removeEventListener?.('keydown', onKeyDown, true);
  backdrop.remove();
 };

 const triggerPaste = async (item, {valuesOnly = false} = {}) => {
  if (!item) return;
  close();
  if (typeof onPaste === 'function') {
   await onPaste(item, {valuesOnly});
   return;
  }
  const textToCopy = item.plainText || item.imageUrl || item.preview || '';
  if (textToCopy) {
   try {
    await navigator.clipboard?.writeText?.(textToCopy);
    onToast?.('Kopierade tillbaka till urklipp (Ctrl+V för att klistra in)');
   } catch {
    onToast?.('Valde post från urklippshistoriken');
   }
  }
 };

 const renderItems = () => {
  const all = listClipboardEntries({storage});
  const q = searchInp.value.trim().toLowerCase();
  currentItems = q
   ? all.filter(it => [it.preview, it.sourceTitle, it.plainText, it.sourceTool, KIND_LABELS[it.kind]].filter(Boolean).join(' ').toLowerCase().includes(q))
   : all;
  if (activeIdx >= currentItems.length) activeIdx = Math.max(0, currentItems.length - 1);

  if (!currentItems.length) {
   const empty = doc.createElement('div');
   empty.className = 'suite-info-empty';
   empty.textContent = all.length
    ? 'Inga poster matchade din sökning.'
    : 'Ingen urklippshistorik ännu. Kopiera celler, anteckningar, fält eller bilder med Ctrl+C eller klicka ⧉ på valfritt objekt.';
   listEl.replaceChildren(empty);
   return;
  }

  const nodes = currentItems.map((it, idx) => {
   const row = doc.createElement('div');
   row.className = `suite-clip-item${idx === activeIdx ? ' is-active' : ''}${it.pinned ? ' is-pinned' : ''}`;
   row.setAttribute('role', 'option');
   row.setAttribute('aria-selected', idx === activeIdx ? 'true' : 'false');
   row.dataset.clipId = it.id;

   if (it.imageUrl) {
    const thumb = doc.createElement('img');
    thumb.className = 'suite-clip-thumb';
    thumb.src = it.imageUrl;
    thumb.alt = it.preview || 'Bild';
    row.append(thumb);
   }

   const main = doc.createElement('div');
   main.className = 'suite-clip-main';

   const meta = doc.createElement('div');
   meta.className = 'suite-clip-meta';
   const toolBadge = doc.createElement('span');
   toolBadge.className = 'suite-clip-badge';
   toolBadge.textContent = toolShortName(it.sourceTool) || it.sourceTool;
   const kindBadge = doc.createElement('span');
   kindBadge.className = 'suite-clip-kind';
   kindBadge.textContent = KIND_LABELS[it.kind] || it.kind;
   meta.append(toolBadge, kindBadge);

   if (it.kind === 'ark-cells' && it.payload?.hasFormula) {
    const fxBadge = doc.createElement('span');
    fxBadge.className = 'suite-clip-badge is-fx';
    fxBadge.textContent = 'ƒx Formel';
    meta.append(fxBadge);
   }
   if (it.sourceTitle) {
    const srcSpan = doc.createElement('span');
    srcSpan.className = 'suite-clip-src';
    srcSpan.textContent = it.sourceTitle;
    meta.append(srcSpan);
   }
   const timeSpan = doc.createElement('span');
   timeSpan.className = 'suite-clip-time';
   timeSpan.textContent = formatRelativeCopyTime(it.copiedAt);
   meta.append(timeSpan);

   const previewEl = doc.createElement('div');
   previewEl.className = 'suite-clip-preview';
   previewEl.textContent = it.preview || it.plainText || it.imageUrl;

   main.append(meta, previewEl);

   const actions = doc.createElement('div');
   actions.className = 'suite-clip-actions';

   const pasteBtn = doc.createElement('button');
   pasteBtn.type = 'button';
   pasteBtn.className = 'suite-clip-btn primary';
   pasteBtn.textContent = 'Klistra in';
   pasteBtn.addEventListener('click', e => {
    e.stopPropagation();
    void triggerPaste(it, {valuesOnly: false});
   });
   actions.append(pasteBtn);

   if (it.kind === 'ark-cells' && it.payload?.hasFormula) {
    const valBtn = doc.createElement('button');
    valBtn.type = 'button';
    valBtn.className = 'suite-clip-btn';
    valBtn.textContent = 'Värden';
    valBtn.title = 'Klistra in enbart beräknade värden utan formler';
    valBtn.addEventListener('click', e => {
     e.stopPropagation();
     void triggerPaste(it, {valuesOnly: true});
    });
    actions.append(valBtn);
   }

   const pinBtn = doc.createElement('button');
   pinBtn.type = 'button';
   pinBtn.className = `suite-clip-mini-btn${it.pinned ? ' on' : ''}`;
   pinBtn.textContent = it.pinned ? '★' : '☆';
   pinBtn.title = it.pinned ? 'Sluta fästa' : 'Fäst överst';
   pinBtn.addEventListener('click', e => {
    e.stopPropagation();
    togglePinClipboardEntry(it.id, {storage});
    renderItems();
   });

   const delBtn = doc.createElement('button');
   delBtn.type = 'button';
   delBtn.className = 'suite-clip-mini-btn';
   delBtn.textContent = '🗑';
   delBtn.title = 'Ta bort från historiken';
   delBtn.addEventListener('click', e => {
    e.stopPropagation();
    removeClipboardEntry(it.id, {storage});
    renderItems();
   });

   actions.append(pinBtn, delBtn);
   row.append(main, actions);

   row.addEventListener('click', () => {
    void triggerPaste(it, {valuesOnly: false});
   });
   row.addEventListener('pointerenter', () => {
    activeIdx = idx;
    listEl.querySelectorAll('.suite-clip-item').forEach((el, i) => {
     el.classList.toggle('is-active', i === activeIdx);
     el.setAttribute('aria-selected', i === activeIdx ? 'true' : 'false');
    });
   });

   return row;
  });

  listEl.replaceChildren(...nodes);
 };

 const onKeyDown = e => {
  if (backdrop.isConnected === false) {
   close();
   return;
  }
  if (e.key === 'Escape') {
   handleTopSuiteOverlayEscape(e, backdrop, close);
   return;
  }
  if (hasOpenSuiteOverlay() && !isTopSuiteOverlay(backdrop)) return;
  if (e.key === 'ArrowDown' && currentItems.length) {
   e.preventDefault();
   e.stopPropagation();
   activeIdx = (activeIdx + 1) % currentItems.length;
   renderItems();
   listEl.querySelector('.suite-clip-item.is-active')?.scrollIntoView?.({block: 'nearest'});
   return;
  }
  if (e.key === 'ArrowUp' && currentItems.length) {
   e.preventDefault();
   e.stopPropagation();
   activeIdx = (activeIdx - 1 + currentItems.length) % currentItems.length;
   renderItems();
   listEl.querySelector('.suite-clip-item.is-active')?.scrollIntoView?.({block: 'nearest'});
   return;
  }
  if (e.key === 'Enter' && currentItems[activeIdx]) {
   e.preventDefault();
   e.stopPropagation();
   void triggerPaste(currentItems[activeIdx], {valuesOnly: Boolean(e.shiftKey)});
  }
 };

 searchInp.addEventListener('input', () => {
  activeIdx = 0;
  renderItems();
 });
 clearBtn.addEventListener('click', () => {
  clearClipboardHistory({keepPinned: true}, {storage});
  renderItems();
 });
 closeBtn.addEventListener('click', () => close());
 backdrop.addEventListener('click', e => {
  if (e.target === backdrop) close();
 });

 globalThis.addEventListener?.('keydown', onKeyDown, true);
 pushSuiteOverlay({el: backdrop, kind: 'clipboard-history', close});
 root.append(backdrop);
 renderItems();
 globalThis.requestAnimationFrame?.(() => searchInp.focus?.());

 return {close, backdrop};
}

const DECK_PASTE_KINDS = new Set(['text', 'heading', 'subheading', 'bullet', 'quote', 'badge', 'image']);
const BOARD_PASTE_KINDS = new Set(['note', 'ticket', 'heading', 'text', 'image', 'table', 'checklist', 'shortcut', 'person', 'qr']);
const BOARD_SHAPES = new Set(['rect', 'cloud', 'diamond']);
const DECK_ALIGNS = new Set(['left', 'center', 'right']);

function finiteNum(val, fallback = 0) {
 if (val === null || val === undefined || val === '' || typeof val === 'boolean') return fallback;
 const n = Number(val);
 return Number.isFinite(n) ? n : fallback;
}

function finitePos(val, fallback = null) {
 if (val === null || val === undefined || val === '' || typeof val === 'boolean') return fallback;
 const n = Number(val);
 return Number.isFinite(n) && n > 0 ? Math.round(n) : fallback;
}

function roundCoord(val) {
 return Math.round(val * 100) / 100;
}

function roundPct(val) {
 return Math.round(val * 10) / 10;
}

function clampNum(val, min, max) {
 return Math.max(min, Math.min(max, val));
}

function inferCanvasCoordUnit(items, sourceTool, explicitUnit) {
 if (explicitUnit === 'pct' || explicitUnit === 'px') return explicitUnit;
 const normTool = normalizeBrandToolKey(sourceTool || 'deck');
 if (normTool !== 'deck') return 'px';
 if (items.some(it => it.xPct !== undefined || it.yPct !== undefined)) return 'pct';
 const allPctRange = items.every(it => {
  const x = finiteNum(it.x, 0);
  const y = finiteNum(it.y, 0);
  return x >= 0 && x <= 100 && y >= 0 && y <= 100;
 });
 return allPctRange ? 'pct' : 'px';
}

function mapDeckKind(rawKind, hasImage, hasText) {
 const k = String(rawKind || '')
  .trim()
  .toLowerCase();
 if (hasImage && !hasText) return 'image';
 if (DECK_PASTE_KINDS.has(k)) return k;
 return 'text';
}

function mapBoardKind(rawKind, hasImage, hasText) {
 const k = String(rawKind || '')
  .trim()
  .toLowerCase();
 if (hasImage && !hasText) return 'image';
 if (k === 'subheading') return 'heading';
 if (BOARD_PASTE_KINDS.has(k)) return k;
 return 'note';
}

function extractStructuredFields(raw, {freshChecklistIds = false} = {}) {
 if (!raw || typeof raw !== 'object') return {};
 const out = {};
 const rawItems = Array.isArray(raw.items) ? raw.items : Array.isArray(raw.checklist) ? raw.checklist : null;
 if (rawItems) {
  const stamp = Date.now().toString(36);
  const rand = Math.random().toString(36).slice(2, 6);
  out.items = rawItems
   .filter(ci => ci && typeof ci === 'object')
   .map((ci, idx) => ({
    ...(freshChecklistIds ? {id: `chk_${stamp}_${rand}_${idx}`} : ci.id ? {id: String(ci.id)} : {}),
    text: String(ci.text ?? ''),
    done: Boolean(ci.done),
    ...(ci.owner ? {owner: String(ci.owner)} : {})
   }));
 }
 if (Array.isArray(raw.headers)) {
  out.headers = raw.headers.map(h => String(h ?? ''));
 }
 if (Array.isArray(raw.rows)) {
  out.rows = raw.rows.map(r => (Array.isArray(r) ? r.map(c => String(c ?? '')) : []));
 }
 if (raw.shortcut && typeof raw.shortcut === 'object') {
  const cloned = safeClonePayload(raw.shortcut);
  if (cloned) out.shortcut = cloned;
 }
 if (raw.personName !== undefined && raw.personName !== '') out.personName = String(raw.personName);
 if (raw.personRole !== undefined && raw.personRole !== '') out.personRole = String(raw.personRole);
 if (raw.personEmail !== undefined && raw.personEmail !== '') out.personEmail = String(raw.personEmail);
 if (raw.qrUrl !== undefined && raw.qrUrl !== '') out.qrUrl = String(raw.qrUrl);
 if (raw.qrCode !== undefined && raw.qrCode !== '') out.qrCode = String(raw.qrCode);
 return out;
}

function structuredSummaryText(it) {
 if (!it || typeof it !== 'object') return '';
 if (it.kind === 'qr' && (it.qrUrl || it.qrCode)) {
  return [it.title || 'QR-kod', it.qrCode ? `Kod: ${it.qrCode}` : '', it.qrUrl || ''].filter(Boolean).join('\n');
 }
 if (it.personName) return [it.personName, it.personRole, it.personEmail].filter(Boolean).join(' · ');
 if (it.shortcut?.label) return String(it.shortcut.label);
 if (Array.isArray(it.items) && it.items.length) {
  return it.items
   .map(ci => ci?.text)
   .filter(Boolean)
   .join('\n');
 }
 if (Array.isArray(it.headers) || Array.isArray(it.rows)) {
  const head = Array.isArray(it.headers) ? it.headers.filter(Boolean).join(' · ') : '';
  const rows = Array.isArray(it.rows)
   ? it.rows
      .map(r => (Array.isArray(r) ? r.filter(Boolean).join(' · ') : ''))
      .filter(Boolean)
      .join('\n')
   : '';
  return [head, rows].filter(Boolean).join('\n');
 }
 return '';
}

/**
 * Bygger en ren `canvas-group`-urklippspost av 1+ markerade canvasobjekt utan att röra lagring.
 */
export function buildCanvasGroupClipboardEntry(
 items,
 {sourceTool = 'deck', sourceTitle = '', originRect = null, coordUnit = null, stageSize = {w: 960, h: 540}} = {}
) {
 const rawList = Array.isArray(items) ? items.filter(it => it && typeof it === 'object') : [];
 if (!rawList.length) return null;

 const normSource = normalizeBrandToolKey(sourceTool || 'deck') || 'deck';
 const resolvedUnit = inferCanvasCoordUnit(rawList, normSource, coordUnit);
 const stageW = finitePos(stageSize?.w, 960);
 const stageH = finitePos(stageSize?.h, 540);

 const coords = rawList.map(it => ({
  raw: it,
  x: finiteNum(it.x ?? it.xPct, 0),
  y: finiteNum(it.y ?? it.yPct, 0)
 }));

 const minX = Math.min(...coords.map(c => c.x));
 const minY = Math.min(...coords.map(c => c.y));
 const maxX = Math.max(...coords.map(c => c.x));
 const maxY = Math.max(...coords.map(c => c.y));

 const normalizedItems = coords.map(({raw, x, y}) => {
  const text = String(raw.text ?? '');
  const title = String(raw.title ?? '');
  const imageUrl = String(raw.imageUrl ?? '').trim();
  const structured = extractStructuredFields(raw);
  const kind = String(raw.kind || (imageUrl && !text && !title ? 'image' : 'note')).trim() || 'note';
  const fontSize = finitePos(raw.fontSize, null);
  return {
   dx: roundCoord(x - minX),
   dy: roundCoord(y - minY),
   w: finitePos(raw.w, null),
   h: finitePos(raw.h, null),
   kind,
   text,
   title,
   color: String(raw.color ?? ''),
   shape: String(raw.shape ?? ''),
   ...(raw.cardStyle ? {cardStyle: String(raw.cardStyle)} : {}),
   ...(raw.font ? {font: String(raw.font)} : {}),
   imageUrl,
   align: DECK_ALIGNS.has(raw.align) ? raw.align : 'left',
   rotation: Number.isFinite(Number(raw.rotation)) ? Number(raw.rotation) : 0,
   ...(fontSize !== null ? {fontSize} : {}),
   ...structured
  };
 });

 const textLines = normalizedItems
  .map(it => {
   if (it.title && it.text && it.title !== it.text) return `${it.title}\n${it.text}`;
   return it.text || it.title || structuredSummaryText(it) || '';
  })
  .filter(Boolean);
 const plainText = textLines.join('\n').trimEnd();
 const singleImageUrl = normalizedItems.length === 1 && normalizedItems[0].imageUrl ? normalizedItems[0].imageUrl : '';

 const firstSnippet = (textLines[0] || '').replace(/\s+/g, ' ').trim().slice(0, 120);
 const preview =
  normalizedItems.length === 1
   ? firstSnippet || (singleImageUrl ? 'Bild' : `${toolShortName(normSource) || 'Canvas'}-objekt`)
   : `${normalizedItems.length} objekt${firstSnippet ? ` · ${firstSnippet}` : ''}`.slice(0, 160);

 const resolvedOrigin =
  originRect && typeof originRect === 'object'
   ? {...originRect}
   : {
      x: roundCoord(minX),
      y: roundCoord(minY),
      w: roundCoord(Math.max(0, maxX - minX)),
      h: roundCoord(Math.max(0, maxY - minY))
     };

 return {
  kind: 'canvas-group',
  sourceTool: normSource,
  sourceTitle: String(sourceTitle || '').trim(),
  preview,
  plainText,
  imageUrl: singleImageUrl,
  payload: {
   version: 1,
   sourceTool: normSource,
   coordUnit: resolvedUnit,
   stageSize: {w: stageW, h: stageH},
   originRect: resolvedOrigin,
   minX: roundCoord(minX),
   minY: roundCoord(minY),
   items: normalizedItems
  }
 };
}

/**
 * Bygger och sparar en `canvas-group` i Concept-urklippshistoriken.
 */
export function pushCanvasSelection(items, meta = {}, opts = {}) {
 const entry = buildCanvasGroupClipboardEntry(items, meta);
 if (!entry) return null;
 return pushClipboardEntry(entry, opts);
}

/**
 * Serialiserar 1+ markerade canvasobjekt till en portabel `canvas-group` och sparar i urklippshistoriken.
 */
export function serializeCanvasSelection(
 items,
 {sourceTool = 'deck', sourceTitle = '', originRect = null, coordUnit = null, stageSize = {w: 960, h: 540}, ...restOpts} = {},
 opts = undefined
) {
 const entry = buildCanvasGroupClipboardEntry(items, {sourceTool, sourceTitle, originRect, coordUnit, stageSize});
 if (!entry) return null;
 return pushClipboardEntry(entry, opts || restOpts);
}

function extractNoteCardItems(entry) {
 const payload = entry?.payload && typeof entry.payload === 'object' ? entry.payload : {};
 const title = String(payload.title || entry.sourceTitle || '').trim();
 const blockTexts = Array.isArray(payload.blocks)
  ? payload.blocks
     .map(b => {
      if (!b || typeof b !== 'object') return '';
      if (b.text) return String(b.text);
      if (Array.isArray(b.items))
       return b.items
        .map(it => it?.text)
        .filter(Boolean)
        .join('\n');
      return '';
     })
     .filter(Boolean)
  : [];
 const rawPlain = String(entry.plainText || '').trim();
 let bodyText = blockTexts.join('\n').trim();
 if (!bodyText && rawPlain) {
  if (title && rawPlain.startsWith(`${title}\n\n`)) {
   bodyText = rawPlain.slice(title.length + 2).trim();
  } else if (title && rawPlain === title) {
   bodyText = '';
  } else {
   bodyText = rawPlain;
  }
 }
 const imageUrl = String(
  entry.imageUrl || (Array.isArray(payload.blocks) ? payload.blocks.find(b => b?.kind === 'image' && b?.imageUrl)?.imageUrl : '') || ''
 ).trim();
 const qrBlk = Array.isArray(payload.blocks) ? payload.blocks.find(b => b?.kind === 'qr') : null;
 if (qrBlk && !title && !bodyText && !imageUrl) {
  return [
   {
    dx: 0,
    dy: 0,
    w: 220,
    h: 250,
    kind: 'qr',
    title: String(qrBlk.title || qrBlk.text || payload.title || 'QR-kod'),
    text: '',
    imageUrl: '',
    qrUrl: String(qrBlk.qrUrl || 'room'),
    ...(qrBlk.qrCode ? {qrCode: String(qrBlk.qrCode)} : {}),
    color: String(payload.color || ''),
    shape: 'rect',
    align: 'left',
    rotation: 0
   }
  ];
 }
 if (!title && !bodyText && !imageUrl) return [];
 return [
  {
   dx: 0,
   dy: 0,
   w: null,
   h: null,
   kind: imageUrl && !title && !bodyText ? 'image' : 'note',
   title,
   text: bodyText,
   imageUrl,
   color: String(payload.color || ''),
   shape: 'rect',
   align: 'left',
   rotation: 0
  }
 ];
}

/**
 * Normaliserar en urklippspost (`canvas-group`, `deck-block`, `board-item`, `note-card`, `image` m.fl.)
 * till färdiga objekt för inklistring i målverktyget (`deck` eller `whiteboard`) med bevarad relativ layout.
 */
export function normalizePasteGroup(
 entry,
 {targetTool = 'deck', anchor = {x: 120, y: 120}, stageSize = {w: 960, h: 540}, stepOffset = 24, pasteCount = 1} = {}
) {
 if (!entry || typeof entry !== 'object') return [];

 const target = normalizeBrandToolKey(targetTool || 'deck') || 'deck';
 const stageW = finitePos(stageSize?.w, 960);
 const stageH = finitePos(stageSize?.h, 540);
 const repeat = Number.isFinite(Number(pasteCount)) ? Math.max(0, Number(pasteCount)) : 1;
 const offsetPx = finiteNum(stepOffset, 24) * repeat;

 let coordUnit = 'px';
 let rawItems = [];

 if (entry.kind === 'canvas-group' && Array.isArray(entry.payload?.items)) {
  coordUnit = entry.payload.coordUnit === 'pct' ? 'pct' : 'px';
  rawItems = entry.payload.items.filter(it => it && typeof it === 'object');
 } else if (entry.kind === 'deck-block') {
  const p = entry.payload && typeof entry.payload === 'object' ? entry.payload : {};
  const text = String(p.text ?? entry.plainText ?? '');
  const imageUrl = String(p.imageUrl ?? entry.imageUrl ?? '').trim();
  if (text || imageUrl) {
   rawItems = [
    {
     dx: 0,
     dy: 0,
     w: finitePos(p.w, null),
     h: finitePos(p.h, null),
     kind: String(p.kind || (imageUrl ? 'image' : 'text')),
     title: '',
     text,
     imageUrl,
     color: String(p.color ?? ''),
     shape: 'rect',
     align: DECK_ALIGNS.has(p.align) ? p.align : 'left',
     rotation: Number.isFinite(Number(p.rotation)) ? Number(p.rotation) : 0,
     ...(finitePos(p.fontSize, null) !== null ? {fontSize: finitePos(p.fontSize, null)} : {})
    }
   ];
  }
 } else if (entry.kind === 'board-item') {
  const p = entry.payload && typeof entry.payload === 'object' ? entry.payload : {};
  const title = String(p.title ?? '');
  const text = String(p.text ?? entry.plainText ?? '');
  const imageUrl = String(p.imageUrl ?? entry.imageUrl ?? '').trim();
  const structured = extractStructuredFields(p);
  if (title || text || imageUrl || p.kind === 'qr' || Object.keys(structured).length > 0) {
   rawItems = [
    {
     dx: 0,
     dy: 0,
     w: finitePos(p.w, null),
     h: finitePos(p.h, null),
     kind: String(p.kind || (imageUrl ? 'image' : 'note')),
     title,
     text,
     imageUrl,
     color: String(p.color ?? ''),
     shape: String(p.shape ?? 'rect'),
     align: 'left',
     rotation: 0,
     ...structured
    }
   ];
  }
 } else if (entry.kind === 'note-card') {
  rawItems = extractNoteCardItems(entry);
 } else if (entry.kind === 'note-cards' && Array.isArray(entry.payload?.pages)) {
  rawItems = entry.payload.pages.flatMap((page, idx) =>
   extractNoteCardItems({payload: page, plainText: ''}).map(it => ({
    ...it,
    dx: idx * 240,
    dy: 0
   }))
  );
 } else if (entry.kind === 'note-block' || entry.kind === 'note-blocks') {
  const blks = entry.kind === 'note-blocks' ? entry.payload?.blocks || [] : entry.payload ? [entry.payload] : [];
  rawItems = blks
   .filter(b => b && typeof b === 'object')
   .map((b, idx) => ({
    dx: 0,
    dy: idx * 160,
    w: null,
    h: null,
    kind:
     b.kind === 'qr'
      ? 'qr'
      : b.kind === 'table' || b.kind === 'data_source'
        ? 'table'
        : b.kind === 'checklist'
          ? 'checklist'
          : b.kind === 'heading'
            ? 'heading'
            : b.kind === 'image'
              ? 'image'
              : 'note',
    title: b.kind === 'qr' ? String(b.title || b.text || 'QR-kod') : b.kind === 'heading' ? String(b.text || '') : String(entry.sourceTitle || ''),
    text: b.kind === 'heading' || b.kind === 'qr' ? '' : String(b.text || ''),
    imageUrl: String(b.imageUrl || ''),
    ...(b.kind === 'qr' ? {qrUrl: String(b.qrUrl || 'room'), ...(b.qrCode ? {qrCode: String(b.qrCode)} : {})} : {}),
    color: '',
    shape: 'rect',
    align: 'left',
    rotation: 0,
    ...(Array.isArray(b.items) ? {items: b.items} : {}),
    ...(Array.isArray(b.headers) ? {headers: b.headers} : {}),
    ...(Array.isArray(b.rows) ? {rows: b.rows} : {})
   }));
 } else if (entry.kind === 'mindmap-nodes' && Array.isArray(entry.payload?.roots)) {
  const flattenMindTree = (node, depth = 0) => {
   const prefix = depth > 0 ? `${'  '.repeat(depth - 1)}• ` : '';
   const lines = node?.text ? [`${prefix}${String(node.text)}`] : [];
   for (const ch of node?.children || []) lines.push(...flattenMindTree(ch, depth + 1));
   return lines;
  };
  rawItems = entry.payload.roots
   .filter(r => r && typeof r === 'object')
   .map((root, idx) => {
    const childLines = (root.children || []).flatMap(ch => flattenMindTree(ch, 1));
    return {
     dx: idx * 240,
     dy: 0,
     w: finitePos(root.w, null),
     h: finitePos(root.h, null),
     kind: 'note',
     title: String(root.text || ''),
     text: childLines.join('\n'),
     imageUrl: '',
     color: String(root.color || ''),
     shape: 'rect',
     align: 'left',
     rotation: 0
    };
   });
 } else if (entry.kind === 'deck-slide') {
  const slides = Array.isArray(entry.payload?.slides) ? entry.payload.slides : entry.payload ? [entry.payload] : [];
  rawItems = slides
   .filter(s => s && typeof s === 'object')
   .map((sl, idx) => ({
    dx: idx * 260,
    dy: 0,
    w: null,
    h: null,
    kind: sl.layout === 'title' ? 'heading' : 'note',
    title: String(sl.title || ''),
    text: String(sl.body || sl.subtitle || (Array.isArray(sl.bullets) ? sl.bullets.join('\n') : '') || ''),
    imageUrl: String(sl.imageUrl || ''),
    color: String(sl.accent || ''),
    shape: 'rect',
    align: 'left',
    rotation: 0
   }));
 } else if (entry.kind === 'image') {
  const imageUrl = String(entry.imageUrl || entry.payload?.imageUrl || '').trim();
  const text = String(entry.payload?.text || entry.preview || '').trim();
  if (imageUrl || text) {
   rawItems = [
    {
     dx: 0,
     dy: 0,
     w: finitePos(entry.payload?.w, 280),
     h: finitePos(entry.payload?.h, 180),
     kind: 'image',
     title: String(entry.sourceTitle || 'Bild'),
     text,
     imageUrl,
     color: '',
     shape: 'rect',
     align: 'left',
     rotation: 0
    }
   ];
  }
 } else {
  const fallbackText = String(entry.plainText || entry.preview || '').trim();
  const fallbackImg = String(entry.imageUrl || '').trim();
  if (fallbackText || fallbackImg) {
   rawItems = [
    {
     dx: 0,
     dy: 0,
     w: null,
     h: null,
     kind: fallbackImg && !fallbackText ? 'image' : 'note',
     title: String(entry.sourceTitle || ''),
     text: fallbackText,
     imageUrl: fallbackImg,
     color: '',
     shape: 'rect',
     align: 'left',
     rotation: 0
    }
   ];
  }
 }

 if (!rawItems.length) return [];

 const anchorObj = /** @type {{ x?: number, y?: number, xPct?: number, yPct?: number } | null} */ (anchor);
 const anchorX = anchorObj?.xPct !== undefined ? (finiteNum(anchorObj.xPct, 12.5) / 100) * stageW : finiteNum(anchorObj?.x, 120);
 const anchorY = anchorObj?.yPct !== undefined ? (finiteNum(anchorObj.yPct, 22.2) / 100) * stageH : finiteNum(anchorObj?.y, 120);

 if (target === 'whiteboard') {
  return rawItems.map(it => {
   const dxPx = coordUnit === 'pct' ? (finiteNum(it.dx, 0) / 100) * stageW : finiteNum(it.dx, 0);
   const dyPx = coordUnit === 'pct' ? (finiteNum(it.dy, 0) / 100) * stageH : finiteNum(it.dy, 0);
   const imageUrl = String(it.imageUrl || '').trim();
   const title = String(it.title || '');
   const text = String(it.text || '');
   const structured = extractStructuredFields(it, {freshChecklistIds: true});
   const hasContent = Boolean(title || text || it.kind === 'qr' || Object.keys(structured).length > 0);
   const kind = mapBoardKind(it.kind, Boolean(imageUrl), hasContent);
   return {
    kind,
    title,
    text,
    imageUrl,
    x: Math.round(anchorX + offsetPx + dxPx),
    y: Math.round(anchorY + offsetPx + dyPx),
    w: finitePos(it.w, kind === 'image' ? 280 : kind === 'qr' ? 220 : 220),
    h: finitePos(it.h, kind === 'image' ? 200 : kind === 'qr' ? 250 : 140),
    color: String(it.color || ''),
    shape: BOARD_SHAPES.has(it.shape) ? it.shape : 'rect',
    ...structured
   };
  });
 }

 const baseXPct = ((anchorX + offsetPx) / stageW) * 100;
 const baseYPct = ((anchorY + offsetPx) / stageH) * 100;

 return rawItems.map(it => {
  const dxPct = coordUnit === 'pct' ? finiteNum(it.dx, 0) : (finiteNum(it.dx, 0) / stageW) * 100;
  const dyPct = coordUnit === 'pct' ? finiteNum(it.dy, 0) : (finiteNum(it.dy, 0) / stageH) * 100;
  const imageUrl = String(it.imageUrl || '').trim();
  const title = String(it.title || '').trim();
  const rawText = String(it.text || '').trim();
  const isQr = String(it.kind || '').toLowerCase() === 'qr';
  const qrTokenText = isQr ? `[[qr:${String(it.qrUrl || 'room').replace(/[|\]]/g, '')}|${(title || 'Skanna för att gå med').replace(/[|\]]/g, '')}]]` : '';
  const bodyOrStructured = isQr ? qrTokenText : rawText || structuredSummaryText(it);
  const combinedText = isQr
   ? qrTokenText
   : title && bodyOrStructured && title !== bodyOrStructured
     ? `${title}\n${bodyOrStructured}`
     : bodyOrStructured || title;
  const kind = mapDeckKind(isQr ? 'text' : it.kind, Boolean(imageUrl), Boolean(combinedText));
  const w = finitePos(it.w, kind === 'image' ? 280 : 240);
  const h = finitePos(it.h, kind === 'image' ? 180 : 120);
  const maxXPct = w > 0 ? Math.min(92, Math.max(4, 100 - (w / stageW) * 100)) : 92;
  const maxYPct = h > 0 ? Math.min(90, Math.max(6, 100 - (h / stageH) * 100)) : 90;
  const xPct = roundPct(clampNum(baseXPct + dxPct, 4, maxXPct));
  const yPct = roundPct(clampNum(baseYPct + dyPct, 6, maxYPct));
  return {
   kind,
   text: combinedText,
   imageUrl,
   xPct,
   yPct,
   w,
   h,
   color: String(it.color || ''),
   align: DECK_ALIGNS.has(it.align) ? it.align : 'left',
   rotation: Number.isFinite(Number(it.rotation)) ? Number(it.rotation) : 0,
   ...(finitePos(it.fontSize, null) !== null ? {fontSize: finitePos(it.fontSize, null)} : {})
  };
 });
}
