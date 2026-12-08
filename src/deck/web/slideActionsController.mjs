// Slide-navigering, undo/batch, AI/PPTX/Finder och block-åtgärder för Concept | Deck (0 .innerHTML).

import {isFacilitateEditingLocked} from '../../core/facilitate.mjs';
import {parsePptxBuffer} from '../pptxImport.mjs';
import {createPptxImportDraft} from '../pptxImportPlanner.mjs';
import {transferItemsToTargetOps} from '../../suite/convert.mjs';
import {attachLiveTokenTicker} from '../../suite/liveTokens.mjs';
import {formatTimerMs, openMagicFinder, saveViewState} from '../../suite/tokens.mjs';
import {coalesceHostToast} from '../../suite/toastCoalescer.mjs';
import {DECK_MANIFEST} from '../manifest.mjs';
import {computeAutoToc} from '../model.mjs';
import {computeNudgeMoveBlocksOp, SMART_SLIDE_PRESETS} from './deckConstants.mjs';
import {insertDeckImageFreeBlock, uploadDeckWorkspaceMedia} from './graphWidgetController.mjs';

function readFileAsDataUrl(file) {
 return new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(String(reader.result || ''));
  reader.onerror = () => reject(new Error('Kunde inte läsa filen.'));
  reader.readAsDataURL(file);
 });
}

function makeFreeBlockId() {
 return `fb_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
}

async function compressPptxRasterImage(el, {bytes, mime, fileName, isBackground}) {
 const keepOriginalMax = isBackground ? 280_000 : 220_000;
 if (bytes.byteLength <= keepOriginalMax || mime === 'image/gif') return null;
 if (typeof createImageBitmap !== 'function' || typeof Blob !== 'function' || typeof document === 'undefined') return null;
 const blob = new Blob([bytes], {type: mime});
 let bitmap = null;
 try {
  bitmap = await createImageBitmap(blob);
  const maxEdge = isBackground ? 1440 : 1200;
  const scale = Math.min(1, maxEdge / Math.max(1, bitmap.width, bitmap.height));
  const w = Math.max(1, Math.round(bitmap.width * scale));
  const h = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.drawImage(bitmap, 0, 0, w, h);
  const outMime = mime === 'image/png' ? 'image/webp' : mime === 'image/jpeg' ? 'image/jpeg' : 'image/webp';
  const compressed = canvas.toDataURL(outMime, isBackground ? 0.84 : 0.82);
  if (el.server && compressed.length > 360_000 && typeof canvas.toBlob === 'function') {
   const outBlob = await new Promise(res => canvas.toBlob(res, outMime, 0.82));
   if (outBlob) {
    const upFile = new File([outBlob], fileName, {type: outMime});
    const uploaded = await uploadDeckWorkspaceMedia(el, upFile);
    if (uploaded?.url) return uploaded.url;
   }
  }
  return compressed || null;
 } catch {
  return null;
 } finally {
  bitmap?.close?.();
 }
}

async function importSingleUniversalFile(el, file, idx) {
 const name = String(file?.name || 'fil');
 const lower = name.toLowerCase();
 const mime = String(file?.type || '').toLowerCase();
 const slide = el.currentSlide;

 if (lower.endsWith('.pptx') || mime === 'application/vnd.openxmlformats-officedocument.presentationml.presentation') {
  const buffer = await file.arrayBuffer();
  const parsed = await parsePptxBuffer(buffer, {processImage: info => compressPptxRasterImage(el, info)});
  el.pptxDraft = createPptxImportDraft(parsed, name, el.doc?.slides || []);
  el.modalKind = 'pptx-import';
  el.render();
  return 'pptx-modal';
 }
 if (!slide) return 'skip';

 if (mime.startsWith('image/') || /\.(?:png|jpe?g|gif|webp|avif)$/i.test(lower)) {
  let uploaded = await el.uploadWorkspaceImage(file);
  if (!uploaded && file.size <= 900_000) {
   uploaded = {url: await readFileAsDataUrl(file), title: name.replace(/\.[^.]+$/, '')};
  }
  if (!uploaded?.url) throw new Error(`Kunde inte importera bilden ${name}.`);
  await insertDeckImageFreeBlock(el, slide, uploaded);
  return 'image';
 }

 if (mime.startsWith('audio/') || /\.(?:mp3|wav|ogg|m4a|aac|flac)$/i.test(lower)) {
  const uploaded = await uploadDeckWorkspaceMedia(el, file);
  const mediaUrl = uploaded?.url || (file.size <= 3_000_000 ? await readFileAsDataUrl(file) : '');
  if (!mediaUrl) throw new Error(`Ljudfilen ${name} kräver uppladdning till arbetsytan eller max 3 MB lokalt.`);
  await el.op({
   type: 'slide.addFreeBlock',
   slideId: slide.id,
   block: {
    id: makeFreeBlockId(),
    kind: 'audio',
    mediaUrl,
    mediaMime: uploaded?.mime || mime || 'audio/mpeg',
    mediaName: name,
    text: uploaded?.title || name.replace(/\.[^.]+$/, ''),
    x: Math.min(58, 16 + idx * 5),
    y: Math.min(72, 22 + idx * 8),
    w: 320
   }
  });
  return 'audio';
 }

 if (mime.startsWith('video/') || /\.(?:mp4|webm|mov|ogv)$/i.test(lower)) {
  const uploaded = await uploadDeckWorkspaceMedia(el, file);
  const mediaUrl = uploaded?.url || (file.size <= 3_000_000 ? await readFileAsDataUrl(file) : '');
  if (!mediaUrl) throw new Error(`Videon ${name} kräver uppladdning till arbetsytan eller max 3 MB lokalt.`);
  await el.op({
   type: 'slide.addFreeBlock',
   slideId: slide.id,
   block: {
    id: makeFreeBlockId(),
    kind: 'video',
    mediaUrl,
    mediaMime: uploaded?.mime || mime || 'video/mp4',
    mediaName: name,
    text: uploaded?.title || name.replace(/\.[^.]+$/, ''),
    x: Math.min(54, 18 + idx * 5),
    y: Math.min(68, 20 + idx * 8),
    w: 420
   }
  });
  return 'video';
 }

 if (mime.startsWith('text/') || /\.(?:txt|md|markdown|csv)$/i.test(lower)) {
  const rawText = (await file.text()).trim().slice(0, 1000);
  if (!rawText) throw new Error(`Textfilen ${name} är tom.`);
  await el.op({
   type: 'slide.addFreeBlock',
   slideId: slide.id,
   block: {
    id: makeFreeBlockId(),
    kind: 'text',
    text: rawText,
    x: Math.min(58, 16 + idx * 5),
    y: Math.min(72, 22 + idx * 8),
    w: 380
   }
  });
  return 'text';
 }

 const uploaded = await uploadDeckWorkspaceMedia(el, file);
 const mediaUrl = uploaded?.url || (mime === 'application/pdf' && file.size <= 3_000_000 ? await readFileAsDataUrl(file) : '');
 if (!mediaUrl) throw new Error(`Kunde inte importera filen ${name} (kräver uppladdning till arbetsytan).`);
 await el.op({
  type: 'slide.addFreeBlock',
  slideId: slide.id,
  block: {
   id: makeFreeBlockId(),
   kind: 'file',
   mediaUrl,
   mediaMime: uploaded?.mime || mime || 'application/octet-stream',
   mediaName: name,
   text: uploaded?.title || name,
   x: Math.min(58, 16 + idx * 5),
   y: Math.min(72, 24 + idx * 8),
   w: 340
  }
 });
 return 'file';
}

export function openDeckFinder(el) {
 if (!el.shell || !el.doc) return;
 openMagicFinder({
  mountEl: el.root,
  targetTool: 'deck',
  apiBase: el.apiBase,
  getSourceDocs: () => {
   const docs = [{tool: 'deck', roomId: el.roomId, title: el.doc.title, doc: el.doc}];
   el.dispatchEvent(new CustomEvent('studio-query-sources', {bubbles: true, composed: true, detail: {docs}}));
   return docs;
  },
  onInsert: async (prepared, mode) => {
   const ops = transferItemsToTargetOps('deck', prepared, {targetDoc: el.doc, liveLink: mode === 'live'});
   for (const op of ops) await el.op(op);
  }
 });
}

export function promptDeckImportPptx(el) {
 if (!el.canAdd || !el.doc) return;
 const input = document.createElement('input');
 input.type = 'file';
 input.multiple = true;
 input.accept = '.pptx,application/vnd.openxmlformats-officedocument.presentationml.presentation,image/*,audio/*,video/*,.pdf,.txt,.md,.csv';
 input.addEventListener('change', async () => {
  const files = [...(input.files || [])];
  if (!files.length) return;
  let importedCount = 0;
  let openedPptxModal = false;
  for (let i = 0; i < files.length; i++) {
   try {
    const kind = await importSingleUniversalFile(el, files[i], i);
    if (kind === 'pptx-modal') {
     openedPptxModal = true;
     break;
    }
    if (kind !== 'skip') importedCount += 1;
   } catch (err) {
    el.showToast(err instanceof Error ? err.message : 'Kunde inte importera filen.');
   }
  }
  if (!openedPptxModal && importedCount > 0) {
   el.showToast(`Importerade ${importedCount} fil(er) till aktiv slide ✓`);
  }
 });
 input.click();
}

export function pushDeckSnapshotUndo(el, label, beforeSnap) {
 if (!beforeSnap || !el.history?.push) return;
 let afterSnap = null;
 el.history.push({
  label: label || 'Ändring',
  undo: async () => {
   if (!afterSnap) afterSnap = el.makeSnapshot();
   const res = await el.op({type: 'deck.restore', snapshot: beforeSnap}, {skipHistory: true});
   return res?.ok !== false;
  },
  redo: async () => {
   if (!afterSnap) return false;
   const res = await el.op({type: 'deck.restore', snapshot: afterSnap}, {skipHistory: true});
   return res?.ok !== false;
  }
 });
}

export async function commitDeckBatchOps(el, ops, label = 'Ändring') {
 if (!Array.isArray(ops) || !ops.length) return false;
 if (typeof el.rt?.batch === 'function') {
  const res = await el.rt.batch(ops, {label});
  return res?.ok !== false;
 }
 if (el.doc) pushDeckSnapshotUndo(el, label, el.makeSnapshot());
 let ok = true;
 for (const op of ops) {
  const res = await el.op(op, {skipHistory: true});
  if (res?.ok === false) ok = false;
 }
 return ok;
}

export function getDeckAiContext(el) {
 return {
  tool: 'deck',
  docId: el.roomId || el.doc?.id || '',
  doc: el.doc ? structuredClone(el.doc) : null,
  focusId: el.currentSlideId || el.doc?.activeSlideId || null,
  catalog: el._graphCatalog || {},
  canEdit: Boolean(el.canInteractiveEdit)
 };
}

export async function applyDeckAiBatch(el, ops, {label = 'AI-uppdatering'} = {}) {
 if (!el.canInteractiveEdit || !el.doc) return {ok: false, error: 'Behörighet saknas för att redigera presentationen.'};
 const list = Array.isArray(ops) ? ops : [];
 const dry = DECK_MANIFEST.dryRunBatch(el.doc, list, el.me || {id: 'ai', name: 'AI', role: 'admin'});
 if (!dry.ok) return {ok: false, error: dry.error || 'Kunde inte validera AI-ändringarna.'};
 pushDeckSnapshotUndo(el, String(label || 'AI-uppdatering'), el.makeSnapshot());
 for (const op of list) {
  const res = await el.op(op, {skipHistory: true});
  if (res?.ok === false) return {ok: false, error: res.error || 'Kunde inte applicera AI-ändring.'};
 }
 await el.saveNow?.();
 el.showToast(`✓ ${String(label || 'AI-uppdatering')} (Ctrl+Z ångrar)`);
 return {ok: true, count: list.length};
}

export function syncDeckBlockSelectionClasses(el) {
 if (!el.shell) return;
 el.shell.querySelectorAll('[data-free-block]').forEach(node => {
  const id = node.dataset.freeBlock;
  node.classList.toggle('is-selected', el.selectedBlockIds.has(`free:${id}`));
  node.classList.toggle('is-active', el.activeFreeBlockId === id);
 });
 el.shell.querySelectorAll('[data-drag-block]').forEach(node => {
  node.classList.toggle('is-selected', el.selectedBlockIds.has(`block:${node.dataset.dragBlock}`));
 });
}

export function commitDeckEditableAndKeepSelected(el, node) {
 if (!node) return;
 const token = el.blockTokenForElement(node);
 if (token) {
  el.selectedBlockIds = new Set([token]);
  el.activeFreeBlockId = token.startsWith('free:') ? token.slice(5) : null;
 } else {
  el.selectedBlockIds = new Set();
  el.activeFreeBlockId = null;
 }
 el._pendingFocusStageMain = true;
 node.blur?.();
 el._pendingFocusStageMain = false;
 syncDeckBlockSelectionClasses(el);
 el.renderBulkBar();
 el.focusStageMain();
}

export function focusDeckEditableElement(el, node, {atEnd = true} = {}) {
 if (!node) return;
 node.focus?.();
 const sel = el.root?.getSelection?.() || globalThis.getSelection?.();
 if (sel && typeof document?.createRange === 'function') {
  try {
   const r = document.createRange();
   r.selectNodeContents(node);
   if (atEnd) r.collapse(false);
   sel.removeAllRanges?.();
   sel.addRange?.(r);
  } catch {
   // Ignorera i mockad DOM
  }
 }
}

export function focusFirstSelectedDeckEditable(el) {
 if (!el.shell) return false;
 for (const tok of el.selectedBlockIds) {
  if (tok.startsWith('free:')) {
   const id = tok.slice(5);
   const node = el.shell.querySelector(`[data-free-block-text="${id}"]`);
   if (node) {
    el.activeFreeBlockId = id;
    focusDeckEditableElement(el, node);
    return true;
   }
  } else if (tok.startsWith('block:')) {
   const ed = el.shell
    .querySelector(`[data-drag-block="${tok.slice(6)}"]`)
    ?.querySelector?.('[data-inline-field], [data-inline-bullet], [data-kpi-idx], [data-toc-edit-slide]');
   if (ed) {
    focusDeckEditableElement(el, ed);
    return true;
   }
  }
 }
 return false;
}

export async function duplicateSelectedDeckFreeBlocks(el, dx = 3, dy = 4) {
 const slide = el.currentSlide;
 if (!slide || !el.canInteractiveEdit) return;
 const freeIds = el.getSelectedFreeBlockIds(slide);
 if (!freeIds.length) return;
 const beforeIds = new Set((slide.freeBlocks || []).map(b => b.id));
 el._pendingSelectNewClones = {slideId: slide.id, beforeIds};
 const res = await el.op({type: 'slide.duplicateFreeBlocks', slideId: slide.id, blockIds: freeIds, dx, dy});
 if (res?.ok === false) {
  el._pendingSelectNewClones = null;
  if (res.error) el.showToast?.(res.error);
  return;
 }
 const updatedSlide = el.doc?.slides?.find(s => s.id === slide.id);
 const newClones = (updatedSlide?.freeBlocks || []).filter(b => !beforeIds.has(b.id));
 if (newClones.length) {
  el._pendingSelectNewClones = null;
  el.selectedBlockIds = new Set(newClones.map(b => `free:${b.id}`));
  el.activeFreeBlockId = newClones[newClones.length - 1].id;
  syncDeckBlockSelectionClasses(el);
  el.renderBulkBar();
  el.focusStageMain();
 }
}

export async function deleteSelectedDeckFreeBlocks(el) {
 const slide = el.currentSlide;
 if (!slide || !el.canInteractiveEdit) return;
 const freeIds = el.getSelectedFreeBlockIds(slide);
 if (!freeIds.length) return;
 for (const id of freeIds) {
  el.selectedBlockIds.delete(`free:${id}`);
  if (el.activeFreeBlockId === id) el.activeFreeBlockId = null;
 }
 await el.op({type: 'slide.deleteBlocks', slideId: slide.id, blockIds: freeIds});
 syncDeckBlockSelectionClasses(el);
 el.renderBulkBar();
 el.focusStageMain();
}

export async function nudgeSelectedDeckBlocks(el, key, stepPx = 1) {
 const slide = el.currentSlide;
 if (!slide || !el.canInteractiveEdit || !el.selectedBlockIds.size) return;
 const slideRect = el.shell?.querySelector?.('.deck-slide')?.getBoundingClientRect?.() ?? null;
 const moveOp = computeNudgeMoveBlocksOp({slide, selectedBlockIds: el.selectedBlockIds, key, stepPx, slideRect});
 if (!moveOp) return;
 el._pendingFocusStageMain = true;
 await el.op(moveOp);
 el._pendingFocusStageMain = false;
 el.focusStageMain();
}

export async function addDeckSmartSlidePreset(el, presetId, afterId) {
 const def = SMART_SLIDE_PRESETS[presetId] || {layout: 'bullets', title: 'Ny slide'};
 el.modalKind = null;
 await el.op({type: 'slide.add', afterId, slide: structuredClone(def)});
}

export async function insertDeckFreeBlockAt(el, slide, kind, clientX, clientY) {
 if (!slide || !el.canInteractiveEdit) return;
 const article = el.shell?.querySelector('.deck-slide');
 const rect = article?.getBoundingClientRect?.();
 const x = rect && rect.width > 0 ? Math.max(4, Math.min(82, ((clientX - rect.left) / rect.width) * 100)) : 12;
 const y = rect && rect.height > 0 ? Math.max(8, Math.min(84, ((clientY - rect.top) / rect.height) * 100)) : 22;
 const id = `fb_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
 el.insertTool = null;
 el.pendingFocusFreeBlockId = id;
 el.activeFreeBlockId = id;
 el.selectedBlockIds = new Set([`free:${id}`]);
 await el.op({type: 'slide.addFreeBlock', slideId: slide.id, block: {id, kind: kind || 'text', text: '', x, y}});
}

export function getDeckRevealTotal(el, slide) {
 if (!slide || slide.revealMode === 'all') return 0;
 if (slide.layout === 'bullets')
  return String(slide.body || '')
   .split('\n')
   .filter(l => l.trim()).length;
 if (slide.layout === 'toc') return computeAutoToc(el.doc, {tocSlideId: slide.id, fallbackOfficeName: el.officeFallback}).items.length;
 if (slide.layout === 'upcoming') return el.resolveUpcomingDisplay(slide).length;
 if (slide.layout === 'kpi-digest')
  return (
   (slide.kpis?.length || 0) +
   String(slide.body || '')
    .split('\n')
    .filter(l => l.trim()).length
  );
 if (slide.layout === 'spotlight') return slide.spotlight?.facts?.length || 1;
 if (slide.layout === 'split') return 2;
 if (slide.layout === 'title') return slide.subtitle ? 1 : 0;
 if (slide.layout === 'quote') return 1;
 return 0;
}

export function stepDeckSlide(el, delta) {
 if (!el.doc?.slides?.length) return;
 if (el.perms.navMode === 'follow' && !el.isAdmin) return;
 const idx = el.doc.slides.findIndex(s => s.id === el.currentSlideId);
 const next = el.doc.slides[Math.max(0, Math.min(el.doc.slides.length - 1, idx + delta))];
 if (!next || next.id === el.currentSlideId) return;
 el.selectedBlockIds = new Set();
 el.activeFreeBlockId = null;
 el._embedPickerSlideId = null;
 el._pendingFocusStageMain = true;
 if (el.isAdmin) el.op({type: 'slide.goto', slideId: next.id});
 else {
  el.localSlideId = next.id;
  el.render();
 }
 saveViewState(el.roomId, {localSlideId: next.id});
}

export function checkNewDeckReactions(el) {
 if (el.canInteractiveEdit && !el.presenting) {
  for (const r of Array.isArray(el.doc?.reactions) ? el.doc.reactions : []) el.lastRxIds.add(r.id);
  return;
 }
 const floats = el.shell?.querySelector('.deck-floats');
 for (const r of Array.isArray(el.doc?.reactions) ? el.doc.reactions : []) {
  if (el.lastRxIds.has(r.id)) continue;
  el.lastRxIds.add(r.id);
  if (floats) {
   const node = document.createElement('span');
   node.className = 'deck-float';
   node.textContent = r.emoji;
   node.style.left = `${15 + Math.random() * 70}%`;
   floats.append(node);
   setTimeout(() => node.remove(), 2200);
  }
 }
}

export function updateDeckTimerChip(el) {
 const chips = [...(el.shell?.querySelectorAll?.('[data-deck-timer]') || [])];
 if (!chips.length || !el.doc) return;
 if (!el.doc.timer?.endsAt) {
  for (const chip of chips) chip.hidden = true;
  return;
 }
 const left = Math.max(0, el.doc.timer.endsAt - Date.now());
 const txt = left > 0 ? `⏱ ${formatTimerMs(left)}` : '⏱ Tiden är ute!';
 for (const chip of chips) {
  chip.hidden = false;
  chip.textContent = txt;
 }
}

export function syncDeckLiveClockTimer(el, slide) {
 if (el.deckContext.frozenAt || !slide || !el.shell) {
  el.clearLiveClockTimer();
  return;
 }
 if (!el._liveTicker) {
  el._liveTicker = attachLiveTokenTicker(el.shell, {
   getWidgetState: id => el.getWidgetStateValue(id),
   getRoomTimer: id => el.getRoomTimerValue(id)
  });
 } else {
  el._liveTicker.refresh();
 }
}

export function updateDeckOnlineChips(el) {
 if (!el.root) return;
 const label = `${el.getRoomContextValue().onlineCount} online`;
 for (const chip of el.root.querySelectorAll('.c-chip-online')) {
  const lbl = chip.querySelector('.c-chip-lbl');
  if (lbl && lbl.textContent !== label) lbl.textContent = label;
  if (chip.dataset?.chipPlain !== undefined) chip.dataset.chipPlain = label;
 }
}

export function showDeckToast(el, message, durationMs = 3200) {
 const rawText = String(message ?? '').trim();
 if (!rawText || !el.shell) return;
 const {text} = coalesceHostToast(el, rawText);
 el.announceLive(text);
 clearTimeout(el._toastTimer);
 let node = /** @type {HTMLElement | null} */ (el.shell.querySelector?.('.deck-toast'));
 if (!node && typeof document?.createElement === 'function') {
  node = document.createElement('div');
  node.className = 'deck-toast';
  node.setAttribute('role', 'status');
  node.setAttribute('aria-live', 'polite');
  el.shell.append(node);
 }
 if (!node) return;
 node.textContent = text;
 node.hidden = false;
 el._toastTimer = setTimeout(() => {
  node.hidden = true;
  node.textContent = '';
 }, durationMs);
}

export async function applyDeckSuggestedEdit(el, review) {
 if (
  !el.doc ||
  el.me?.role === 'viewer' ||
  (el.doc.closedAt && !el.isAdmin) ||
  (isFacilitateEditingLocked(el.doc) && !el.isAdmin) ||
  !el.canInteractiveEdit ||
  el.docAccess?.readOnly ||
  el.hasAttribute?.('readonly') ||
  typeof review?.targetId !== 'string' ||
  typeof review.suggestedText !== 'string'
 ) {
  return false;
 }
 const sep = review.targetId.indexOf(':');
 if (sep < 0) return false;
 const slideId = review.targetId.slice(0, sep);
 const targetKey = review.targetId.slice(sep + 1);
 const slide = el.doc.slides?.find(s => s.id === slideId);
 if (!slide) return false;
 const selTxt = String(review.selectedText || '');
 let op;
 if (review.targetType === 'deck_freeblock') {
  const fb = (slide.freeBlocks || []).find(b => b.id === targetKey);
  if (!fb) return false;
  const cur = String(fb.text || '');
  op = {
   type: 'slide.updateFreeBlock',
   slideId,
   blockId: targetKey,
   patch: {text: selTxt && cur.includes(selTxt) ? cur.replace(selTxt, review.suggestedText) : review.suggestedText}
  };
 } else {
  const allowedFields = ['title', 'subtitle', 'body', 'leftTitle', 'leftBody', 'rightTitle', 'rightBody', 'quoteAuthor', 'notes'];
  if (!allowedFields.includes(targetKey)) return false;
  const cur = String(slide[targetKey] || '');
  op = {
   type: 'slide.update',
   slideId,
   patch: {[targetKey]: selTxt && cur.includes(selTxt) ? cur.replace(selTxt, review.suggestedText) : review.suggestedText}
  };
 }
 try {
  const res = await el.op(op);
  return Boolean(res) && (typeof res !== 'object' || res.ok !== false);
 } catch {
  return false;
 }
}
