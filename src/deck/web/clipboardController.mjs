// Urklipp, inklistring och kommandopalett-insamling för Concept | Deck.

import {
 isToolElementActiveForClipboard,
 normalizePasteGroup,
 openClipboardHistoryModal,
 pushCanvasSelection,
 pushClipboardEntry,
 resolveClipboardEntryForPaste,
 writeClipboardEntryToNative
} from '../../suite/clipboardHistory.mjs';
import {parseQrToken, regenerateLiveWidgetIdsInText} from '../../suite/liveWidgets.mjs';
import {openShareQrModal, resolveShareInfo} from '../../suite/share.mjs';
import {openShortcutsModal} from '../../suite/shortcutsModal.mjs';
import {toolFullName} from '../../suite/tokens.mjs';
import {STRUCTURED_CLIP_KINDS} from './deckConstants.mjs';

export function getDeckStageRect(el) {
 const article = el.shell?.querySelector?.('.deck-slide');
 const slideRect = article?.getBoundingClientRect?.();
 return {
  width: slideRect?.width > 0 ? slideRect.width : 960,
  height: slideRect?.height > 0 ? slideRect.height : 540
 };
}

export function copySelectedDeckFreeBlocks(el, e = null, {overrideBlockIds = null, silentToast = false} = {}) {
 const slide = el.currentSlide;
 if (!slide) return false;
 const freeBlocks = Array.isArray(slide.freeBlocks) ? slide.freeBlocks : [];
 const wantedIds = Array.isArray(overrideBlockIds) ? overrideBlockIds : el.getSelectedFreeBlockIds(slide);
 let selectedFree = wantedIds.map(id => freeBlocks.find(b => b.id === id)).filter(Boolean);
 if (!selectedFree.length && !overrideBlockIds) {
  const fbId = el.selectedFreeBlockId || el.activeFreeBlockId;
  const fb = freeBlocks.find(b => b.id === fbId);
  if (fb) selectedFree = [fb];
 }
 if (!selectedFree.length) return false;

 const stageRect = getDeckStageRect(el);
 const stageSize = {w: Math.round(stageRect.width), h: Math.round(stageRect.height)};
 const items = selectedFree.map(fb => {
  const node = el.shell?.querySelector?.(`[data-free-block="${fb.id}"]`);
  const r = node?.getBoundingClientRect?.();
  const parsedQr = parseQrToken(String(fb.text || '').trim());
  const shareInfo = parsedQr
   ? resolveShareInfo({
      roomId: el.roomId,
      tool: 'deck',
      server: el.server,
      shareUrl: el.getAttribute?.('share-url') || '',
      code: el.getAttribute?.('room-code') || ''
     })
   : null;
  return {
   kind: parsedQr ? 'qr' : fb.kind || 'text',
   text: fb.text || '',
   ...(parsedQr
    ? {
       title: parsedQr.label || el.doc?.title || 'QR-kod',
       qrUrl: parsedQr.isCurrentRoom ? 'room' : parsedQr.safeTarget || 'room',
       qrCode: parsedQr.isCurrentRoom ? shareInfo?.code || '' : ''
      }
    : {}),
   imageUrl: fb.imageUrl || '',
   color: fb.color || '',
   align: fb.align || 'left',
   rotation: fb.rotation || 0,
   x: Math.round(((Number(fb.x) || 0) / 100) * stageSize.w),
   y: Math.round(((Number(fb.y) || 0) / 100) * stageSize.h),
   w: Math.round(r?.width > 0 ? r.width : fb.w || (fb.kind === 'image' ? 280 : parsedQr ? 220 : 240)),
   h: Math.round(r?.height > 0 ? r.height : fb.h || (fb.kind === 'image' ? 180 : parsedQr ? 250 : 120))
  };
 });
 const entry = pushCanvasSelection(items, {sourceTool: 'deck', sourceTitle: slide.title || 'Slide', coordUnit: 'px', stageSize});
 if (!entry) return false;
 el._lastCopyRecord = {entry, at: Date.now()};
 writeClipboardEntryToNative(entry, e?.clipboardData ? e : null);
 if (!silentToast) {
  el.showToast(selectedFree.length > 1 ? `Kopierade ${selectedFree.length} block ✓ (Ctrl+V klistrar in)` : 'Kopierade block ✓ (Ctrl+V klistrar in)');
 }
 return true;
}

export function copyDeckLayoutBlock(el, key, blockEl = null, e = null, {silentToast = false} = {}) {
 const slide = el.currentSlide;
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
 const stageRect = getDeckStageRect(el);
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
  {sourceTool: 'deck', sourceTitle: slide.title || 'Slide', coordUnit: 'px', stageSize}
 );
 if (!entry) return false;
 el._lastCopyRecord = {entry, at: Date.now()};
 writeClipboardEntryToNative(entry, e?.clipboardData ? e : null);
 if (!silentToast) el.showToast('Kopierade block ✓ (Ctrl+V klistrar in)');
 return true;
}

export function copyDeckSlides(el, slides, e = null, {silentToast = false} = {}) {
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
 el._lastCopyRecord = {entry, at: Date.now()};
 writeClipboardEntryToNative(entry, e?.clipboardData ? e : null);
 if (!silentToast) {
  el.showToast(list.length > 1 ? `Kopierade ${list.length} slides ✓ (Ctrl+V klistrar in)` : 'Kopierade slide ✓ (Ctrl+V klistrar in)');
 }
 return true;
}

export function handleDeckCopyEvent(el, e) {
 if (e && !isToolElementActiveForClipboard(el, e)) return;
 const now = Date.now();
 if (e?.clipboardData && el._lastCopyRecord && now - el._lastCopyRecord.at < 260 && el._lastCopyRecord.entry) {
  const cachedEntry = el._lastCopyRecord.entry;
  el._lastCopyRecord = null;
  writeClipboardEntryToNative(cachedEntry, e);
  return;
 }
 const selText = el.root?.getSelection?.()?.toString?.() || globalThis.getSelection?.()?.toString?.() || '';
 if (selText.trim()) {
  const entry = pushClipboardEntry({
   kind: 'text',
   sourceTool: 'deck',
   sourceTitle: el.currentSlide?.title || el.doc?.title || 'Deck',
   preview: selText.trim().slice(0, 140),
   plainText: selText
  });
  if (entry) el._lastCopyRecord = {entry, at: now};
  return;
 }
 if (copySelectedDeckFreeBlocks(el, e)) return;
 const firstLayout = [...(el.selectedBlockIds || [])].find(t => t.startsWith('block:'));
 if (firstLayout) {
  const key = firstLayout.slice(6);
  const node = el.shell?.querySelector?.(`[data-drag-block="${key}"]`);
  if (copyDeckLayoutBlock(el, key, node, e)) return;
 }
 if (el.selectedIds?.size) {
  const slides = (el.doc?.slides || []).filter(s => el.selectedIds.has(s.id));
  if (slides.length) {
   copyDeckSlides(el, slides, e);
   return;
  }
 }
 if (el.currentSlide) copyDeckSlides(el, [el.currentSlide], e);
}

export async function pasteClipboardEntryAsFreeBlocks(el, entry) {
 const slide = el.currentSlide;
 if (!slide || !el.canInteractiveEdit || !entry) return false;
 const stageRect = getDeckStageRect(el);
 const stageSize = {w: Math.round(stageRect.width), h: Math.round(stageRect.height)};
 const pasteKey = `${slide.id}:${entry.id || entry.copiedAt || entry.plainText || entry.imageUrl || ''}`;
 if (el._lastPasteKey === pasteKey) el._pasteRepeatCount += 1;
 else {
  el._lastPasteKey = pasteKey;
  el._pasteRepeatCount = 1;
 }
 const normalized = normalizePasteGroup(entry, {targetTool: 'deck', stageSize, pasteCount: el._pasteRepeatCount});
 if (!normalized.length) return false;
 const curBlocks = Array.isArray(slide.freeBlocks) ? slide.freeBlocks : [];
 const remaining = Math.max(0, 24 - curBlocks.length);
 const toInsert = normalized.slice(0, remaining);
 if (!toInsert.length) {
  el.showToast?.('Max 24 fria textblock per slide.');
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
 const ok = await el.commitDeckBatchOps(ops, 'Klistra in block');
 const updatedSlide = el.doc?.slides?.find(s => s.id === slide.id);
 const created = newIds.filter(id => (updatedSlide?.freeBlocks || []).some(b => b.id === id));
 if (ok && created.length) {
  el.selectedBlockIds = new Set(created.map(id => `free:${id}`));
  el.activeFreeBlockId = created[created.length - 1];
  el.syncBlockSelectionClasses();
  el.renderBulkBar();
  el.focusStageMain();
  el.showToast(created.length > 1 ? `Klistrade in ${created.length} block ✓` : 'Klistrade in block ✓');
  return true;
 }
 return false;
}

export async function pasteDeckSlideEntry(el, entry) {
 const slides = Array.isArray(entry?.payload?.slides) ? entry.payload.slides : [];
 if (!slides.length || !el.canInteractiveEdit || !el.doc) return false;
 const curIdx = Math.max(
  0,
  (el.doc.slides || []).findIndex(s => s.id === el.currentSlideId)
 );
 let insertAfterId = el.currentSlide?.id || null;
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
  await el.op({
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
  el.showToast(count > 1 ? `Klistrade in ${count} slides ✓` : 'Klistrade in slide ✓');
  return true;
 }
 return false;
}

export function handleDeckPasteEvent(el, e) {
 if (!el.canInteractiveEdit || !el.currentSlide || el.presenting || el.modalKind) return;
 if (!isToolElementActiveForClipboard(el, e)) return;
 if (el.root?.querySelector?.('.suite-ref-popover')) return;

 const resolved = resolveClipboardEntryForPaste(e.clipboardData, {structuredKinds: STRUCTURED_CLIP_KINDS});
 if (resolved.entry) {
  e.preventDefault();
  e.stopPropagation();
  if (resolved.entry.kind === 'deck-slide') void pasteDeckSlideEntry(el, resolved.entry);
  else void pasteClipboardEntryAsFreeBlocks(el, resolved.entry);
  return;
 }
 const trimmedNative = String(resolved.nativeText || '').trim();
 if (trimmedNative) {
  e.preventDefault();
  e.stopPropagation();
  void pasteClipboardEntryAsFreeBlocks(el, {kind: 'text', sourceTool: 'external', plainText: resolved.nativeText});
 }
}

export function openDeckClipboardHistory(el) {
 if (!el.root || !el.doc) return;
 openClipboardHistoryModal(el.root, {
  targetTool: 'deck',
  onPaste: async entry => {
   if (!el.currentSlide || !el.canInteractiveEdit) return;
   await pasteClipboardEntryAsFreeBlocks(el, entry);
  }
 });
}

export function handleDeckCommandCollect(el, e) {
 const collector = e.detail;
 if (!collector || !el.doc) return;
 collector.setCapability('openClipboard', () => openDeckClipboardHistory(el));
 collector.addLiveAction({
  id: 'open-shortcuts',
  title: 'Tangentbordsgenvägar (?)',
  subtitle: 'Visa översikt över kortkommandon och musgester',
  icon: '⌨️',
  aliases: ['shortcuts', 'genvägar', 'kortkommandon', 'help', 'hjälp', '?'],
  run: () => openShortcutsModal(el.root, {tool: 'deck'})
 });
 collector.setCapability('openQr', () => {
  const info = resolveShareInfo({
   roomId: el.roomId,
   tool: 'deck',
   server: el.server,
   shareUrl: el.getAttribute('share-url') || '',
   code: el.getAttribute('room-code') || ''
  });
  openShareQrModal(el.root, {title: `Dela: ${el.doc?.title || toolFullName('deck')}`, ...info});
 });
 collector.addLiveAction({
  id: 'present',
  title: el.presenting ? 'Avsluta presentation' : 'Starta presentation',
  subtitle: 'Helskärmsläge med talarstöd och publikreaktioner',
  icon: '🎬',
  badge: el.presenting ? 'PÅ' : '',
  active: Boolean(el.presenting),
  aliases: ['present', 'presentera', 'helskarm'],
  run: () => {
   el.presenting = !el.presenting;
   el.render();
  }
 });
 if (el.canAdd) {
  collector.addLiveAction({
   id: 'import-pptx',
   title: 'Importera PowerPoint (.pptx)',
   subtitle: 'Lägg till slides, text och bilder från en lokal .pptx-fil',
   icon: '📥',
   aliases: ['pptx', 'powerpoint', 'import', 'importera'],
   run: () => el.promptImportPptx()
  });
 }
 const activeSlide = (el.doc.slides || []).find(s => s.id === el.currentSlideId) || el.doc.slides?.[0] || null;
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
    run: () => el.sendSlidesTo(t.tool, [activeSlide])
   });
  }
 }
}
