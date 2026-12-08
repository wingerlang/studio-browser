// Realtidsanslutning, tangentbordsgenvägar, sökning och chip-redigering för Concept | Deck (0 .innerHTML).

import {connectRealtime} from '../../realtime/client.mjs';
import {createCrdtText} from '../../realtime/textCrdt.mjs';
import {isToolElementActiveForClipboard} from '../../suite/clipboardHistory.mjs';
import {isEventInsideSuiteModal} from '../../suite/commandPalette.mjs';
import {convertTokenToPlainText, serializeRichEditable, syncLiveWidgetChipsInPlace} from '../../suite/conceptChips.mjs';
import {openShortcutsModal} from '../../suite/shortcutsModal.mjs';
import {bindRemoteBatchUndo, loadViewState, matchesSearchFilter} from '../../suite/tokens.mjs';
import {applyDeckOp, applyDeckPatch} from '../model.mjs';
import {DECK_CONNECT_TIMEOUT_MS, resolveInitialDeckPresenting} from './connectionState.mjs';
import {EDITABLE_CE_SEL, resolveDeckEscapeAction} from './deckConstants.mjs';

export function computeDeckVisualSignature(doc) {
 if (!doc || typeof doc !== 'object') return '';
 try {
  return JSON.stringify({
   title: doc.title ?? '',
   theme: doc.theme ?? '',
   surface: doc.surface ?? '',
   activeSlideId: doc.activeSlideId ?? '',
   slides: doc.slides ?? [],
   master: doc.master ?? null,
   context: doc.context ?? null,
   permissions: doc.permissions ?? null,
   followOnly: Boolean(doc.followOnly),
   qa: doc.qa ?? [],
   timer: doc.timer ?? null,
   watermark: doc.watermark ?? null,
   liveWidgets: doc.liveWidgets ?? null,
   dataSources: doc.dataSources ?? [],
   accessScope: doc.accessScope ?? ''
  });
 } catch {
  return '';
 }
}

export function handleDeckCrdtMessage(el, msg) {
 const sep = String(msg?.key || '').indexOf(':');
 if (sep <= 0 || !el.doc?.slides) return;
 const slideId = msg.key.slice(0, sep);
 const field = msg.key.slice(sep + 1);
 const slide = el.doc.slides.find(s => s.id === slideId);
 if (!slide) return;
 let crdt = el._crdtMap.get(msg.key);
 if (!crdt) {
  crdt = createCrdtText({clientId: el.me?.id || `dk_${Math.random().toString(36).slice(2, 7)}`, initialText: slide[field] ?? ''});
  el._crdtMap.set(msg.key, crdt);
 }
 const res = crdt.applyUpdate(msg.ops || []);
 if (res.changed || (msg.op === 'sync' && typeof msg.text === 'string' && crdt.toString() !== slide[field])) {
  slide[field] = crdt.toString();
  const activeEl = el.root?.activeElement;
  if (activeEl?.dataset?.inlineField === field && el.currentSlide?.id === slideId) {
   if (serializeRichEditable(activeEl) !== slide[field]) {
    const curIdx = Math.max(
     0,
     (el.doc?.slides || []).findIndex(s => s.id === slideId)
    );
    el._setNodeHtml(activeEl, el.rich(slide[field], slide, curIdx));
   }
  } else el.render();
 }
}

export function connectDeckRealtime(el) {
 el._detachBatchUndo?.();
 el._detachBatchUndo = null;
 el.rt?.close?.();
 el.clearConnectTimer();
 el.connectTimedOut = false;
 el.connectError = '';
 el.rescueCreating = false;
 el.presenting = resolveInitialDeckPresenting({inStudio: el.hasAttribute('in-studio'), search: globalThis.location?.search || ''});
 if (!el.roomId) {
  el.initLocalDoc();
  return;
 }
 el._connectTimer = setTimeout(() => {
  el._connectTimer = null;
  if (!el.doc && !el.connectError) {
   el.connectTimedOut = true;
   el.render();
  }
 }, DECK_CONNECT_TIMEOUT_MS);
 el._connectTimer.unref?.();
 if (!el.doc) el.render();

 const wsBase = el.server.replace(/^http/, 'ws');
 const ticket = el.getAttribute('ticket') || undefined;
 const adminKey = el.getAttribute('admin-key') || localStorage.getItem(`emergens.board.admin.${el.roomId}`) || undefined;
 const name = el.getAttribute('name') || localStorage.getItem('emergens.board.name') || 'Deltagare';
 let rt;
 try {
  rt = connectRealtime({
   url: `${wsBase}/ws`,
   room: el.roomId,
   hello: {tool: 'deck', ticket, adminKey, name},
   reducer: {apply: (doc, op, me) => applyDeckOp(doc, op, me), patch: applyDeckPatch}
  });
 } catch (err) {
  el.clearConnectTimer();
  el.connectError = String(err?.message || 'Kunde inte öppna realtidsanslutning.');
  el.connectTimedOut = true;
  el.render();
  return;
 }
 el.rt = rt;
 rt.on('welcome', (msg, initialDoc) => {
  el.clearConnectTimer();
  el.connectTimedOut = false;
  el.connectError = '';
  const doc = initialDoc ?? msg?.doc ?? null;
  el.me = rt.me || msg?.you || null;
  el.docAccess = msg?.meta?.access ?? el.docAccess;
  el.doc = doc;
  const slides = Array.isArray(doc?.slides) ? doc.slides : [];
  const saved = loadViewState(el.roomId);
  const validSavedSlide = saved.localSlideId && slides.some(s => s.id === saved.localSlideId) ? saved.localSlideId : null;
  el.localSlideId = validSavedSlide || el.doc?.activeSlideId || slides[0]?.id || null;
  if (saved.resizeMode === 'slide' || saved.resizeMode === 'global') el.resizeMode = saved.resizeMode;
  if (typeof saved.showSidebar === 'boolean') el.showSidebar = saved.showSidebar;
  for (const r of Array.isArray(el.doc?.reactions) ? el.doc.reactions : []) el.lastRxIds.add(r.id);
  try {
   el.render();
  } catch (err) {
   el.doc = null;
   el.connectError = String(err?.message || 'Kunde inte visa presentationen.');
   el.connectTimedOut = true;
   el.render();
  }
 });
 rt.on('doc', doc => {
  el.clearConnectTimer();
  el.connectTimedOut = false;
  el.connectError = '';
  const activeEl = el.root.activeElement;
  const inEmbedPicker = Boolean(activeEl?.closest?.('.deck-embed-picker'));
  const activeTyping = Boolean(
   activeEl?.dataset?.inlineField ||
    activeEl?.dataset?.freeBlockText ||
    activeEl?.dataset?.inlineBullet !== undefined ||
    activeEl?.dataset?.masterLiveText ||
    activeEl?.dataset?.kpiIdx !== undefined ||
    inEmbedPicker
  );
  el.doc = doc;
  const slides = Array.isArray(el.doc?.slides) ? el.doc.slides : [];
  if (!el.localSlideId || !slides.some(s => s.id === el.localSlideId)) {
   el.localSlideId = el.doc?.activeSlideId || slides[0]?.id || null;
  }
  if (el._pendingSelectNewClones) {
   const {slideId, beforeIds} = el._pendingSelectNewClones;
   const targetSlide = slides.find(s => s.id === slideId);
   const newClones = (targetSlide?.freeBlocks || []).filter(b => !beforeIds.has(b.id));
   if (newClones.length) {
    el._pendingSelectNewClones = null;
    el.selectedBlockIds = new Set(newClones.map(b => `free:${b.id}`));
    el.activeFreeBlockId = newClones[newClones.length - 1].id;
   }
  }
  el.checkNewReactions();
  el.dispatchEvent(new CustomEvent('studio-source-updated', {bubbles: true, composed: true, detail: {sourceTool: 'deck', sourceRoomId: el.roomId, doc}}));
  const nextSig = computeDeckVisualSignature(doc);
  if (el._isDraggingBlock) el._deferredDocRender = true;
  else if (!activeTyping) {
   if (!nextSig || nextSig !== el._lastRenderedDocSig) el.render();
  } else {
   if (inEmbedPicker) el.refreshEmbedPickerList?.();
   if (activeEl) {
    syncLiveWidgetChipsInPlace(activeEl, {
     catalog: el._graphCatalog,
     getWidgetState: id => el.getWidgetStateValue(id),
     getRoomTimer: id => el.getRoomTimerValue(id),
     getRoomContext: () => el.getRoomContextValue()
    });
   }
   el._liveTicker?.refresh?.();
  }
 });
 rt.on('peers', () => el.updateOnlineChips());
 rt.on('error', message => {
  if (el.doc) return;
  el.clearConnectTimer();
  el.connectError = String(message || 'Kunde inte ansluta till presentationen.');
  el.render();
 });
 rt.on('status', st => {
  if (el.doc) return;
  if (st === 'rejected') {
   el.clearConnectTimer();
   if (!el.connectError) el.connectError = 'Åtkomst nekad eller ogiltig biljett.';
   el.render();
  } else if (st === 'closed' && !el.connectError) {
   el.clearConnectTimer();
   el.connectError = 'Anslutningen avbröts.';
   el.render();
  } else if (st === 'reconnecting' && !el.connectError && !el.connectTimedOut) {
   el.clearConnectTimer();
   el._connectTimer = setTimeout(() => {
    el._connectTimer = null;
    if (!el.doc && !el.connectError) {
     el.connectError = 'Kunde inte nå realtidsservern lokalt. Kontrollera anslutningen eller fortsätt lokalt.';
     el.connectTimedOut = true;
     el.render();
    }
   }, 900);
   el._connectTimer.unref?.();
  }
 });
 rt.on('signal', (kind, data) => {
  if (kind === 'access-changed' && data?.access) {
   el.docAccess = data.access;
   el.docBar?.sync();
  } else if (kind === 'source-updated' && data?.sourceId) {
   for (const k of [...el.sourceViewCache.keys()]) if (k.startsWith(`${data.sourceId}:`)) el.sourceViewCache.delete(k);
   for (const s of el.doc?.slides || []) {
    if (s.sourceBinding?.sourceId === data.sourceId && s.sourceBinding?.mode !== 'snapshot') void el.fetchLiveSourceView(s.sourceBinding, {force: true});
   }
  }
 });
 rt.on('ref-update', msg => {
  if (Array.isArray(msg?.updates) && msg.updates.length) {
   for (const u of msg.updates) if (u?.raw) el.graphResolved.set(u.raw, u.display ?? '');
   el.render();
  }
 });
 rt.on('crdt', msg => handleDeckCrdtMessage(el, msg));
 el._detachBatchUndo = bindRemoteBatchUndo(rt, el.history, {onBatch: () => el.render(), getActorId: () => el.me?.id || ''});
 rt.on('saveState', st => {
  el.saveState = st || 'saved';
  el.updateSaveUi();
 });
}

export async function createNewDeckFromRescue(el) {
 if (el.rescueCreating) return;
 el.rescueCreating = true;
 el.connectError = '';
 el.render();
 try {
  const res = await fetch(`${el.server}/api/decks`, {
   method: 'POST',
   headers: {'content-type': 'application/json'},
   body: JSON.stringify({title: 'Ny presentation'})
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.id) throw new Error(data?.error || 'Kunde inte skapa ny Deck.');
  if (data.adminKey) localStorage.setItem(`emergens.board.admin.${data.id}`, data.adminKey);
  el.doc = null;
  el.connectTimedOut = false;
  el.connectError = '';
  el.rescueCreating = false;
  if (!el.hasAttribute('in-studio') && globalThis.history?.replaceState) {
   const base = /** @type {HTMLMetaElement | null} */ (document.querySelector('meta[name=emergens-base]'))?.content ?? '';
   globalThis.history.replaceState(null, '', `${base}/d/${data.id}`);
  }
  el.setAttribute('room', data.id);
 } catch (err) {
  el.rescueCreating = false;
  el.connectTimedOut = true;
  el.connectError = String(err?.message || 'Kunde inte nå servern för att skapa en ny Deck.');
  el.render();
 }
}

export function handleDeckKeyDown(el, e) {
 if (isEventInsideSuiteModal(e)) return;
 const path = e.composedPath?.() ?? [e.target];
 const inRoot = path.includes(el) || Boolean(el.root?.contains?.(el.root?.activeElement));
 const isHiddenHost = Boolean(el.hidden || el.style?.display === 'none' || el.closest?.('[hidden]'));
 const isPresentingActive = Boolean(el.presenting && !isHiddenHost);
 const isRootModalEscape = e.key === 'Escape' && Boolean(el.modalKind && el.root?.querySelector?.('.deck-modal-bg, .deck-master-drawer, [role="dialog"]'));
 const inOtherToolHost = path.some(node => node?.nodeType === 1 && node !== el && /^EMERGENS-/.test(String(node.tagName || '')));
 if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'f' && !isHiddenHost && (!inOtherToolHost || isPresentingActive)) {
  e.preventDefault();
  e.stopPropagation();
  el.openSearch();
  return;
 }
 if (!inRoot && !isPresentingActive && !isRootModalEscape) return;

 if ((e.ctrlKey || e.metaKey) && e.altKey && !e.shiftKey && e.key.toLowerCase() === 'v' && (inRoot || el.presenting)) {
  e.preventDefault();
  e.stopPropagation();
  el.openClipboardHistory();
  return;
 }
 if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
  e.preventDefault();
  void el.saveNow();
  return;
 }
 if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f' && (inRoot || el.presenting)) {
  e.preventDefault();
  e.stopPropagation();
  el.openSearch();
  return;
 }
 if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' && (inRoot || el.presenting)) {
  e.preventDefault();
  e.stopPropagation();
  el.openFinder();
  return;
 }
 if (e.key === 'Escape') {
  const rootActive = el.root?.activeElement;
  const activeEditableEl = rootActive && el.isEditableElement(rootActive) ? rootActive : null;
  const action = resolveDeckEscapeAction({
   hasSuiteModal: false,
   hasRefPopover: Boolean(el.root?.querySelector?.('.suite-ref-popover')),
   modalKind: el.modalKind,
   themePopOpen: el.themePopOpen,
   embedPickerOpen: Boolean(el._embedPickerSlideId),
   activeEditable: Boolean(activeEditableEl),
   selectedBlockCount: el.selectedBlockIds.size,
   hasActiveFreeBlock: Boolean(el.activeFreeBlockId),
   selectedThumbCount: el.selectedIds.size,
   hasInsertTool: Boolean(el.insertTool),
   presenting: el.presenting
  });
  if (action === 'ref-popover') return;
  if (action === 'close-modal') {
   e.preventDefault();
   e.stopPropagation();
   el.modalKind = null;
   el.themePopOpen = false;
   el._embedPickerSlideId = null;
   el.render();
   el.focusStageMain();
   return;
  }
  if (action === 'blur-editable' && activeEditableEl) {
   e.preventDefault();
   e.stopPropagation();
   const ed = activeEditableEl.isContentEditable ? activeEditableEl : activeEditableEl.closest?.(EDITABLE_CE_SEL) || activeEditableEl;
   el.commitEditableAndKeepSelected(ed);
   return;
  }
  if (action === 'clear-selection') {
   e.preventDefault();
   e.stopPropagation();
   el.selectedBlockIds = new Set();
   el.activeFreeBlockId = null;
   el.selectedIds = new Set();
   el.insertTool = null;
   el.render();
   el.focusStageMain();
   return;
  }
  if (action === 'exit-present') {
   e.preventDefault();
   e.stopPropagation();
   el.presenting = false;
   el.render();
   return;
  }
 }
 const activeEl = path[0];
 if (el.isEditableElement(activeEl) || el.isEditableElement(el.root?.activeElement)) return;
 if (el.root.querySelector('.suite-ref-popover')) return;
 if (!el.presenting && !el.modalKind && !inRoot) return;
 if (!el.presenting && !el.modalKind && path.some(node => node instanceof Element && node !== el && /^EMERGENS-/.test(node.tagName))) return;

 if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
  e.preventDefault();
  el.undo();
  return;
 }
 if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey))) {
  e.preventDefault();
  el.redo();
  return;
 }
 if (el.modalKind) return;
 if (e.key === '?' && !e.ctrlKey && !e.metaKey && !e.altKey && !el.themePopOpen && !el._embedPickerSlideId) {
  if (el.root?.querySelector?.('.suite-shortcuts-backdrop, .suite-context-menu')) return;
  e.preventDefault();
  e.stopPropagation();
  openShortcutsModal(el.root, {tool: 'deck'});
  return;
 }
 if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'c') {
  const selText = el.root?.getSelection?.()?.toString?.() || globalThis.getSelection?.()?.toString?.() || '';
  if (!selText.trim() && isToolElementActiveForClipboard(el, e)) {
   el.handleCopyEvent(null);
   return;
  }
 }
 if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'd' && el.canInteractiveEdit && el.getSelectedFreeBlockIds().length > 0) {
  e.preventDefault();
  e.stopPropagation();
  void el.duplicateSelectedFreeBlocks();
  return;
 }
 if ((e.key === 'Delete' || e.key === 'Backspace') && el.canInteractiveEdit && el.getSelectedFreeBlockIds().length > 0) {
  e.preventDefault();
  e.stopPropagation();
  void el.deleteSelectedFreeBlocks();
  return;
 }
 if (e.key === 'Enter' && el.canInteractiveEdit && el.selectedBlockIds.size > 0 && el.focusFirstSelectedEditable()) {
  e.preventDefault();
  e.stopPropagation();
  return;
 }
 if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key) && el.canInteractiveEdit && el.selectedBlockIds.size > 0) {
  e.preventDefault();
  e.stopPropagation();
  void el.nudgeSelectedBlocks(e.key, e.shiftKey ? 10 : 1);
  return;
 }
 if (el.presenting && (e.key === ' ' || e.code === 'Space')) {
  e.preventDefault();
  el.stepForward();
  return;
 }
 if (el.presenting && e.key.toLowerCase() === 'n' && !e.ctrlKey && !e.metaKey && !e.altKey && el.isAdmin) {
  e.preventDefault();
  el.presentShowNotes = !el.presentShowNotes;
  el.render();
  return;
 }
 if (e.key === 'ArrowDown') {
  e.preventDefault();
  el.stepReveal(1);
 } else if (e.key === 'ArrowUp') {
  e.preventDefault();
  el.stepReveal(-1);
 } else if (e.key === 'ArrowRight' || e.key === 'PageDown') {
  e.preventDefault();
  el.stepSlide(1);
 } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
  e.preventDefault();
  el.stepSlide(-1);
 } else if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey && !el.presenting && !el.modalKind && el.canAdd) {
  e.preventDefault();
  el.modalKind = 'slash';
  el.slashQuery = '';
  el.render();
 }
}

export function applyDeckSearchState(el) {
 if (!el.shell || !el._searchCtrl || !el.doc) return;
 const active = el._searchCtrl.isActive();
 const f = el._searchCtrl.getState();
 el.shell.dataset.searchActive = active ? 'on' : 'off';
 el.shell.dataset.searchMode = f.mode || 'dim';
 const slides = el.doc.slides || [];
 const thumbs = [...el.shell.querySelectorAll('.deck-thumb[data-goto]')];
 const matched = [];
 for (const node of thumbs) {
  const s = slides.find(x => x.id === node.dataset.goto);
  if (!s) continue;
  const searchText = [s.title, s.subtitle, s.body, ...(s.bullets || []), ...(s.freeBlocks || []).map(fb => fb.text), s.notes].filter(Boolean).join(' ');
  const ok = !active || matchesSearchFilter({searchText, type: s.layout || 'bullets', authorId: s.authorId || s.authorName, authorName: s.authorName}, f);
  node.dataset.searchMatch = ok ? 'true' : 'false';
  delete node.dataset.searchCurrent;
  if (ok) matched.push({id: s.id, el: node});
 }
 el._searchCtrl.setStats(active ? matched.length : 0, slides.length, el._searchCursor);
 if (active && matched.length) matched[Math.min(el._searchCursor, matched.length - 1)].el.dataset.searchCurrent = 'true';
}

export function applyDeckChipTokenEdit(el, {parentEditable, chipEl, oldRaw, nextValue, occurrence = 0}) {
 const slide = el.doc?.slides?.find(s => s.id === el.currentSlideId);
 if (!slide || !el.canInteractiveEdit) return;
 if (el.rt?.crdt && parentEditable?.dataset?.inlineField && el.root?.activeElement === parentEditable) return;
 if (parentEditable?.dataset?.inlineField) {
  const field = parentEditable.dataset.inlineField;
  const nextVal = parentEditable.isConnected
   ? serializeRichEditable(parentEditable).trim()
   : convertTokenToPlainText(slide[field], oldRaw, nextValue, occurrence);
  el.op({type: 'slide.update', slideId: slide.id, patch: {[field]: nextVal}});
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
   el.op({type: 'slide.update', slideId: slide.id, patch: {body: lines.map(l => `- ${l}`).join('\n')}});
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
   el.op({type: 'slide.update', slideId: slide.id, patch: {kpis}});
  }
  return;
 }
 if (parentEditable?.dataset?.freeBlockText) {
  const id = parentEditable.dataset.freeBlockText;
  const fb = (slide.freeBlocks || []).find(b => b.id === id);
  const nextText = parentEditable.isConnected ? serializeRichEditable(parentEditable).trim() : convertTokenToPlainText(fb?.text, oldRaw, nextValue, occurrence);
  el.op({type: 'slide.updateFreeBlock', slideId: slide.id, blockId: id, patch: {text: nextText}});
  return;
 }
 const fbHost = chipEl?.closest?.('[data-free-block-text]');
 if (fbHost) {
  const fb = (slide.freeBlocks || []).find(b => b.id === fbHost.dataset.freeBlockText);
  if (fb)
   el.op({type: 'slide.updateFreeBlock', slideId: slide.id, blockId: fb.id, patch: {text: convertTokenToPlainText(fb.text, oldRaw, nextValue, occurrence)}});
  return;
 }
 const kpiHost = chipEl?.closest?.('[data-kpi-idx]');
 if (kpiHost) {
  const idx = Number(kpiHost.dataset.kpiIdx);
  const field = kpiHost.dataset.kpiField;
  const kpis = Array.isArray(slide.kpis) ? slide.kpis.map(k => ({...k})) : [];
  if (field && kpis[idx]) {
   kpis[idx][field] = convertTokenToPlainText(kpis[idx][field], oldRaw, nextValue, occurrence);
   el.op({type: 'slide.update', slideId: slide.id, patch: {kpis}});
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
   el.op({type: 'slide.update', slideId: slide.id, patch: {body: lines.map(l => `- ${l}`).join('\n')}});
  }
  return;
 }
 const fieldHost = chipEl?.closest?.('[data-inline-field]');
 if (fieldHost) {
  const field = fieldHost.dataset.inlineField;
  el.op({type: 'slide.update', slideId: slide.id, patch: {[field]: convertTokenToPlainText(slide[field], oldRaw, nextValue, occurrence)}});
 }
}
