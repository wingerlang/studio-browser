// Slide-navigering, undo/batch, AI/PPTX/Finder och block-åtgärder för Concept | Deck (0 .innerHTML).

import {buildDeckOpsFromPptx} from '../pptxImport.mjs';
import {transferItemsToTargetOps} from '../../suite/convert.mjs';
import {attachLiveTokenTicker} from '../../suite/liveTokens.mjs';
import {formatTimerMs, openMagicFinder, saveViewState} from '../../suite/tokens.mjs';
import {DECK_MANIFEST} from '../manifest.mjs';
import {computeAutoToc} from '../model.mjs';
import {computeNudgeMoveBlocksOp, SMART_SLIDE_PRESETS} from './deckConstants.mjs';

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
 input.accept = '.pptx,application/vnd.openxmlformats-officedocument.presentationml.presentation';
 input.addEventListener('change', async () => {
  const file = input.files?.[0];
  if (!file) return;
  const remaining = Math.max(0, 60 - (el.doc?.slides?.length || 0));
  if (remaining <= 0) {
   el.showToast('Max 60 slides per presentation är nått.');
   return;
  }
  try {
   const buffer = await file.arrayBuffer();
   const {ops, warnings} = await buildDeckOpsFromPptx(buffer, {afterId: el.currentSlide?.id, maxSlides: remaining});
   let added = 0;
   for (const op of ops) {
    const res = await el.op(op);
    if (res && res.ok === false) {
     if (res.error) el.showToast(res.error);
     break;
    }
    added += 1;
   }
   const warnSuffix = warnings.length ? ` (${warnings.length} varning)` : '';
   el.showToast(`Importerade ${added} slide(s) från .pptx ✓${warnSuffix}`);
  } catch (err) {
   el.showToast(err instanceof Error ? err.message : 'Kunde inte importera .pptx-filen.');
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
 const chip = el.shell?.querySelector('[data-deck-timer]');
 if (!chip || !el.doc) return;
 if (!el.doc.timer?.endsAt) {
  chip.hidden = true;
  return;
 }
 const left = Math.max(0, el.doc.timer.endsAt - Date.now());
 chip.hidden = false;
 chip.textContent = left > 0 ? `⏱ ${formatTimerMs(left)}` : '⏱ Tiden är ute!';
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
