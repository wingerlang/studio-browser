// Scen, lasso, block-selektion, smart guides och drag/resize-händelser för Concept | Deck (0 .innerHTML).

import {openContextMenu} from '../../suite/contextMenu.mjs';
import {flashCopiedElement} from '../../suite/clipboardHistory.mjs';
import {startCornerResize} from '../../suite/resize.mjs';
import {computeSmartGuides, createVelocityTracker} from '../../suite/smartGuides.mjs';
import {findIdsInRect, normalizeRect, toggleSelection} from '../../suite/tokens.mjs';
import {EDITABLE_CE_SEL} from './deckConstants.mjs';

const SLIDE_IGNORE_SEL =
 'button, input, textarea, select, a, [contenteditable], [data-free-block], [data-drag-block], [data-stage-resize], [data-embed-mount], [data-master-item], .deck-embed-frame, .deck-master-item, .deck-master-stamp, .deck-chapter-bar, .deck-slide-number, .deck-auto-badge, .deck-smart-actions, .deck-qa-stage, .deck-toc-list, .deck-upcoming, .deck-source-head, .deck-source-gallery, .deck-source-list, .deck-inline-add, .deck-slide-back';
const INSERT_CONTROL_IGNORE_SEL =
 'button, input, textarea, select, a, [data-stage-resize], [data-fb-resize], .deck-fb-bar, [data-fb-drag-pill], [data-master-item], .deck-slide-back';
const DBLCLICK_IGNORE_SEL =
 'button, input, textarea, select, a, .deck-free-block, [data-free-block], [data-inline-field], [data-inline-bullet], [data-kpi-idx], [data-stage-resize], [data-block-resize], [data-fb-resize], [data-grip], [data-fb-grip], [data-fb-drag-pill], [data-embed-mount], [data-master-item], .deck-embed-frame, .deck-master-item, .deck-master-stamp, .deck-chapter-bar, .deck-slide-number, .deck-auto-badge, .deck-smart-actions, .deck-qa-stage, .deck-toc-list, .deck-upcoming, .deck-source-head, .deck-source-gallery, .deck-source-list, .deck-inline-add, .deck-fb-bar, .deck-slide-back';
const CONTROL_IGNORE_SEL =
 'button, input, textarea, select, a, .c-chip, [data-embed-mount], [data-block-resize], [data-fb-resize], .deck-fb-bar, [data-fb-drag-pill], [data-kpi-del], [data-kpi-add], [data-toc-jump], [data-toc-hide], [data-lift-uid], [data-add-bullet]';

function wireSlideLassoAndContextMenu(el, slideEl, slide) {
 let suppressSlideClick = false;
 if (slideEl && el.canInteractiveEdit && slide) {
  slideEl.addEventListener('pointerdown', e => {
   const active = el.root.activeElement;
   el._lastFocusedWasEditable = el.isEditableElement(active);
   if (e.button !== 0 || el.insertTool) return;
   if (e.target?.closest?.(SLIDE_IGNORE_SEL)) return;
   const slideRect = slideEl.getBoundingClientRect?.();
   if (!slideRect?.width || !slideRect?.height) return;
   const sx = e.clientX - slideRect.left;
   const sy = e.clientY - slideRect.top;
   const baseSelection = e.shiftKey ? new Set(el.selectedBlockIds) : new Set();
   let lassoEl = null;
   let lassoActive = false;
   const onMove = mv => {
    const cx = mv.clientX - slideRect.left;
    const cy = mv.clientY - slideRect.top;
    if (!lassoActive) {
     if (Math.hypot(cx - sx, cy - sy) < 5) return;
     lassoActive = true;
     suppressSlideClick = true;
     const focused = el.root?.activeElement;
     if (el.isEditableElement(focused)) focused.blur?.();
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
    slideEl.querySelectorAll('[data-free-block]').forEach(node => {
     const r = node.getBoundingClientRect?.();
     if (r) items.push({id: `free:${node.dataset.freeBlock}`, x: r.left - slideRect.left, y: r.top - slideRect.top, w: r.width, h: r.height});
    });
    slideEl.querySelectorAll('[data-drag-block]').forEach(node => {
     const r = node.getBoundingClientRect?.();
     if (r) items.push({id: `block:${node.dataset.dragBlock}`, x: r.left - slideRect.left, y: r.top - slideRect.top, w: r.width, h: r.height});
    });
    el.selectedBlockIds = new Set([...baseSelection, ...findIdsInRect(items, box)]);
    if (!el.selectedBlockIds.has(`free:${el.activeFreeBlockId}`)) {
     const lastFree = [...el.selectedBlockIds].reverse().find(t => t.startsWith('free:'));
     el.activeFreeBlockId = lastFree ? lastFree.slice(5) : null;
    }
    el.syncBlockSelectionClasses();
   };
   const onUp = () => {
    globalThis.removeEventListener('pointermove', onMove);
    globalThis.removeEventListener('pointerup', onUp);
    globalThis.removeEventListener('pointercancel', onUp);
    lassoEl?.remove?.();
    if (lassoActive) {
     el.syncBlockSelectionClasses();
     el.renderBulkBar();
     el.focusStageMain();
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
   if (el.insertTool && !e.target?.closest?.(INSERT_CONTROL_IGNORE_SEL)) {
    e.preventDefault();
    e.stopPropagation();
    el._lastFocusedWasEditable = false;
    void el.insertFreeBlockAt(slide, el.insertTool, e.clientX, e.clientY);
    return;
   }
   if (e.target?.closest?.(SLIDE_IGNORE_SEL)) return;
   el._lastFocusedWasEditable = false;
   const active = el.root?.activeElement;
   el.selectedBlockIds = new Set();
   el.activeFreeBlockId = null;
   el._pendingFocusStageMain = true;
   if (el.isEditableElement(active)) active.blur?.();
   el._pendingFocusStageMain = false;
   el.syncBlockSelectionClasses();
   el.renderBulkBar();
   el.focusStageMain();
  });
  slideEl.addEventListener('dblclick', e => {
   if (e.button !== 0 || e.defaultPrevented || e.target?.closest?.(DBLCLICK_IGNORE_SEL)) return;
   const inKpiGrid = Boolean(e.target?.closest?.('.deck-kpi-grid')) && !e.target?.closest?.('.deck-kpi-card');
   const inEmptyKpiDigest =
    slide.layout === 'kpi-digest' && !e.target?.closest?.('.deck-kpi-card, .deck-bullets') && Boolean(e.target?.closest?.('[data-drag-block="body"]'));
   if (inKpiGrid || inEmptyKpiDigest) {
    const kpis = Array.isArray(slide.kpis) ? [...slide.kpis] : [];
    kpis.push({value: 'Ny siffra', label: 'Nyckeltal', delta: '+0%', source: 'Manuell'});
    el.pendingFocusSelector = `[data-kpi-idx="${kpis.length - 1}"][data-kpi-field="value"]`;
    void el.op({type: 'slide.update', slideId: slide.id, patch: {kpis}});
    return;
   }
   if (e.target?.closest?.('.deck-bullets')) {
    const lines = String(slide.body || '')
     .split('\n')
     .map(l => l.replace(/^\s*[-*•]\s*/, '').trim())
     .filter(Boolean);
    el.pendingFocusSelector = `[data-inline-bullet="${lines.length}"]`;
    void el.op({type: 'slide.appendBullet', slideId: slide.id, text: 'Ny punkt'});
    return;
   }
   void el.insertFreeBlockAt(slide, 'text', e.clientX, e.clientY);
  });
 }

 slideEl?.addEventListener('contextmenu', e => {
  if (!slide || e.target?.closest?.('[data-embed-mount], [data-master-item]')) return;
  e.preventDefault();
  e.stopPropagation();
  const slideFreeBlocks = Array.isArray(slide.freeBlocks) ? slide.freeBlocks : [];
  const selectedFreeIds = el.getSelectedFreeBlockIds(slide);
  const selectedFreeBlocks = selectedFreeIds.map(id => slideFreeBlocks.find(b => b.id === id)).filter(Boolean);
  const layoutTargets = selectedFreeBlocks.length >= 2 ? selectedFreeBlocks : slideFreeBlocks;
  openContextMenu(el.root, {
   x: e.clientX,
   y: e.clientY,
   title: `Slide: ${slide.title || 'Slide'}`,
   items: [
    ...(el.canInteractiveEdit
     ? [
        {label: 'H+ Infoga rubrik här', onSelect: () => void el.insertFreeBlockAt(slide, 'heading', e.clientX, e.clientY)},
        {label: 'T+ Infoga text här', onSelect: () => void el.insertFreeBlockAt(slide, 'text', e.clientX, e.clientY)},
        ...(layoutTargets.length >= 2
         ? [
            {divider: true},
            {header: 'Magisk layout'},
            {label: '✨ Strukturera', onSelect: () => void el.runDeckSpatialLayout('bulk-tidy', layoutTargets)},
            {label: '🧲 Fös ihop', onSelect: () => void el.runDeckSpatialLayout('bulk-pack', layoutTargets)},
            {label: '↔ Separera', onSelect: () => void el.runDeckSpatialLayout('bulk-spread', layoutTargets)}
           ]
         : []),
        {divider: true},
        {
         label: el.flippedSlideId === slide.id ? '↩ Vänd tillbaka (Framsida)' : '🔄 Vänd slide / Datakälla',
         onSelect: () => {
          el.flippedSlideId = el.flippedSlideId === slide.id ? null : slide.id;
          el._flipAnimSlideId = slide.id;
          el.render();
         }
        },
        {
         label: '✎ Redigera slide',
         onSelect: () => {
          el.modalKind = 'edit';
          el.render();
         }
        },
        {
         label: 'Duplicera slide',
         onSelect: () =>
          el.op({type: 'slide.add', afterId: slide.id, slide: {...structuredClone(slide), id: undefined, liveRef: undefined, title: `${slide.title} (kopia)`}})
        },
        {
         label: (el.doc?.slides?.length ?? 0) <= 1 ? '🗑 Återställ till tom slide' : '🗑 Ta bort slide',
         danger: true,
         onSelect: () => el.op({type: 'slide.delete', slideId: slide.id, replaceIfLast: (el.doc?.slides?.length ?? 0) <= 1})
        },
        {divider: true}
       ]
     : []),
    {header: 'Skicka slide till…'},
    {label: '📝 Skicka till Notes', onSelect: () => el.sendSlidesTo('notes', [slide])},
    {label: '📋 Skicka till Live Board', onSelect: () => el.sendSlidesTo('whiteboard', [slide])},
    {label: '🧠 Skicka till Mindmap', onSelect: () => el.sendSlidesTo('mindmap', [slide])},
    {label: '📊 Skicka ord till Pulse', onSelect: () => el.sendSlidesTo('pulse', [slide])},
    {label: '✨ Välj flik eller ny flik…', onSelect: () => el.sendSlidesTo(null, [slide])}
   ]
  });
 });

 const resizeHandle = el.shell.querySelector('[data-stage-resize]');
 if (resizeHandle && slide && el.canInteractiveEdit) {
  resizeHandle.addEventListener('pointerdown', e => {
   e.preventDefault();
   e.stopPropagation();
   const article = el.shell.querySelector('.deck-slide-resizable');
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
    if (el.resizeMode === 'slide') el.op({type: 'slide.update', slideId: slide.id, patch: {stageSize: size}});
    else el.op({type: 'deck.master', stageSize: size});
   };
   globalThis.addEventListener('pointermove', onMove);
   globalThis.addEventListener('pointerup', onUp);
  });
 }
}

function collectGuideState(el, slide, article, slideRect, rectW, rectH, freeBlocks, dragFreeItems, dragLayoutItems, isAltClone) {
 const dragFreeSet = isAltClone ? new Set() : new Set(dragFreeItems.map(it => it.id));
 const dragLayoutSet = isAltClone ? new Set() : new Set(dragLayoutItems.map(it => it.key));
 const guideCandidates = [];
 if (article) {
  article.querySelectorAll?.('[data-free-block]')?.forEach?.(node => {
   const id = node.dataset.freeBlock;
   if (!id || dragFreeSet.has(id)) return;
   const r = node.getBoundingClientRect?.();
   if (slideRect && r && r.width > 0 && r.height > 0) {
    guideCandidates.push({id: `free:${id}`, x: r.left - slideRect.left, y: r.top - slideRect.top, w: r.width, h: r.height, kind: 'item'});
   } else {
    const fb = freeBlocks.find(b => b.id === id);
    if (fb)
     guideCandidates.push({
      id: `free:${id}`,
      x: ((Number(fb.x) || 0) / 100) * rectW,
      y: ((Number(fb.y) || 0) / 100) * rectH,
      w: Number(fb.w) > 0 ? Number(fb.w) : 200,
      h: Number(fb.h) > 0 ? Number(fb.h) : 120,
      kind: 'item'
     });
   }
  });
  article.querySelectorAll?.('[data-drag-block]')?.forEach?.(node => {
   const k = node.dataset.dragBlock;
   if (!k || dragLayoutSet.has(k)) return;
   const r = node.getBoundingClientRect?.();
   if (slideRect && r && r.width > 0 && r.height > 0)
    guideCandidates.push({id: `block:${k}`, x: r.left - slideRect.left, y: r.top - slideRect.top, w: r.width, h: r.height, kind: 'item'});
  });
 }
 const dragBoxes = [];
 for (const it of dragFreeItems) {
  const r = it.el.getBoundingClientRect?.();
  if (slideRect && r && r.width > 0 && r.height > 0) dragBoxes.push({x: r.left - slideRect.left, y: r.top - slideRect.top, w: r.width, h: r.height});
  else
   dragBoxes.push({
    x: ((Number(it.startX) || 0) / 100) * rectW,
    y: ((Number(it.startY) || 0) / 100) * rectH,
    w: Number(it.fb?.w) > 0 ? Number(it.fb.w) : 200,
    h: Number(it.fb?.h) > 0 ? Number(it.fb.h) : 120
   });
 }
 if (!isAltClone) {
  for (const it of dragLayoutItems) {
   const r = it.el.getBoundingClientRect?.();
   if (slideRect && r && r.width > 0 && r.height > 0) dragBoxes.push({x: r.left - slideRect.left, y: r.top - slideRect.top, w: r.width, h: r.height});
  }
 }
 const dragBaseBox = dragBoxes.length
  ? {
     x: Math.min(...dragBoxes.map(b => b.x)),
     y: Math.min(...dragBoxes.map(b => b.y)),
     w: Math.max(...dragBoxes.map(b => b.x + b.w)) - Math.min(...dragBoxes.map(b => b.x)),
     h: Math.max(...dragBoxes.map(b => b.y + b.h)) - Math.min(...dragBoxes.map(b => b.y))
    }
  : null;
 return {guideCandidates, dragBaseBox};
}

export function wireDeckDragAndLassoEvents(el, slide) {
 const slideEl = el.shell.querySelector('.deck-slide');
 wireSlideLassoAndContextMenu(el, slideEl, slide);

 if (!el.canInteractiveEdit || !slide) return {startGroupBlockInteraction: null};

 const freeBlocks = Array.isArray(slide.freeBlocks) ? slide.freeBlocks : [];
 let suppressBlockClick = false;

 const startGroupBlockInteraction = (token, blockEl, downEvent, {fromGrip = false} = {}) => {
  if (downEvent.button !== 0 || el.insertTool) return;
  if ((downEvent.ctrlKey || downEvent.metaKey) && !downEvent.shiftKey && !downEvent.altKey) return;
  const target = downEvent.target;
  if (!fromGrip) {
   if (target?.closest?.(CONTROL_IGNORE_SEL)) return;
   const focused = el.root?.activeElement;
   if (focused && blockEl.contains(focused) && focused.isContentEditable && !downEvent.shiftKey) return;
  }
  if (fromGrip || downEvent.shiftKey || target?.closest?.('[data-fb-img]')) downEvent.preventDefault();
  if (fromGrip) downEvent.stopPropagation();
  el._activeDragCleanup?.();

  const article = el.shell.querySelector('.deck-slide');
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
   if (!el.selectedBlockIds.has(token)) {
    el.selectedBlockIds = new Set([token]);
    el.activeFreeBlockId = token.startsWith('free:') ? token.slice(5) : null;
    el.syncBlockSelectionClasses();
    el.renderBulkBar();
   }
   const tokens = [...el.selectedBlockIds];
   const freeTokens = tokens.filter(t => t.startsWith('free:'));
   isAltClone = Boolean(downEvent.altKey && freeTokens.length > 0);
   if (isAltClone) {
    const layer = el.shell.querySelector('.deck-free-layer');
    dragFreeItems = freeTokens
     .map(t => {
      const id = t.slice(5);
      const fb = freeBlocks.find(b => b.id === id);
      const node = el.shell.querySelector(`[data-free-block="${id}"]`);
      if (!fb || !node) return null;
      const ghost = node.cloneNode(true);
      ghost.classList.add('deck-drag-ghost');
      ghost.classList.remove('is-selected', 'is-active');
      ghost.querySelector('.deck-fb-bar')?.remove?.();
      ghost.querySelector('.deck-fb-resize')?.remove?.();
      layer?.append?.(ghost);
      cloneGhosts.push(ghost);
      return {id, fb, el: node, ghost, startX: fb.x, startY: fb.y};
     })
     .filter(Boolean);
   } else {
    dragFreeItems = freeTokens
     .map(t => {
      const id = t.slice(5);
      const fb = freeBlocks.find(b => b.id === id);
      const node = el.shell.querySelector(`[data-free-block="${id}"]`);
      if (!fb || !node) return null;
      node.classList.add('dragging');
      return {id, fb, el: node, startX: fb.x, startY: fb.y, nx: fb.x, ny: fb.y};
     })
     .filter(Boolean);
    dragLayoutItems = tokens
     .filter(t => t.startsWith('block:'))
     .map(t => {
      const k = t.slice(6);
      const node = el.shell.querySelector(`[data-drag-block="${k}"]`);
      if (!node) return null;
      const startOff = slide.offsets?.[k] ?? {x: 0, y: 0};
      const scaleVal = slide.sizes?.[k]?.scale;
      const scaleSuffix = scaleVal && Math.abs(scaleVal - 1) > 0.005 ? ` scale(${scaleVal})` : '';
      node.classList.add('dragging');
      return {key: k, el: node, startOff, scaleSuffix, nx: startOff.x, ny: startOff.y};
     })
     .filter(Boolean);
   }
   ({guideCandidates, dragBaseBox} = collectGuideState(el, slide, article, slideRect, rectW, rectH, freeBlocks, dragFreeItems, dragLayoutItems, isAltClone));
  };

  if (dragged) {
   el._isDraggingBlock = true;
   const focused = el.root?.activeElement;
   if (el.isEditableElement(focused)) focused.blur?.();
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
    el._isDraggingBlock = true;
    suppressBlockClick = true;
    const focused = el.root?.activeElement;
    if (el.isEditableElement(focused)) focused.blur?.();
    initDragItems();
   }
   let finalDxPx = dxPx;
   let finalDyPx = dyPx;
   if (dragBaseBox) {
    const altBypass = isAltClone ? Boolean(ev.ctrlKey || ev.metaKey) : Boolean(ev.altKey || ev.ctrlKey || ev.metaKey);
    const guideRes = computeSmartGuides(
     {id: '__drag__', x: dragBaseBox.x + dxPx, y: dragBaseBox.y + dyPx, w: dragBaseBox.w, h: dragBaseBox.h},
     guideCandidates,
     {zoom: 1, velocityPxPerSec: velocityTracker.speedPxPerSec(), altBypass, prevSnap, stageRect: {x: 0, y: 0, w: rectW, h: rectH}}
    );
    prevSnap = guideRes.nextSnap;
    finalDxPx = dxPx + guideRes.dx;
    finalDyPx = dyPx + guideRes.dy;
    el._syncSmartGuides(article, guideRes, {width: rectW, height: rectH, viewBox: `0 0 ${rectW} ${rectH}`});
   }
   const dxPct = Math.round((finalDxPx / rectW) * 100 * 10) / 10;
   const dyPct = Math.round((finalDyPx / rectH) * 100 * 10) / 10;
   lastDxPct = dxPct;
   lastDyPct = dyPct;
   if (isAltClone) {
    for (const item of dragFreeItems) {
     item.ghost.style.left = `${Math.max(0, Math.min(92, Math.round((item.startX + dxPct) * 10) / 10))}%`;
     item.ghost.style.top = `${Math.max(0, Math.min(90, Math.round((item.startY + dyPct) * 10) / 10))}%`;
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
   el._syncSmartGuides(article, null);
   for (const g of cloneGhosts) g.remove?.();
   for (const item of dragFreeItems) item.el.classList.remove('dragging');
   for (const item of dragLayoutItems) item.el.classList.remove('dragging');
   el._isDraggingBlock = false;
   if (el._activeDragCleanup === cleanupDrag) el._activeDragCleanup = null;
  };
  const onCancel = () => {
   cleanupDrag();
   if (el._deferredDocRender) {
    el._deferredDocRender = false;
    el.render();
   } else if (dragged && !isAltClone) {
    for (const item of dragFreeItems) {
     item.el.style.left = `${item.startX}%`;
     item.el.style.top = `${item.startY}%`;
     item.el.classList.toggle('bar-below', item.startY < 10);
    }
    for (const item of dragLayoutItems) item.el.style.transform = `translate(${item.startOff.x}px, ${item.startOff.y}px)${item.scaleSuffix}`;
   }
   if (suppressBlockClick) setTimeout(() => (suppressBlockClick = false), 60);
  };
  const onUp = () => {
   cleanupDrag();
   if (dragged) {
    if (isAltClone) {
     if (Math.abs(lastDxPct) >= 0.1 || Math.abs(lastDyPct) >= 0.1) {
      const beforeIds = new Set((slide.freeBlocks || []).map(b => b.id));
      el._pendingSelectNewClones = {slideId: slide.id, beforeIds};
      void el
       .op({type: 'slide.duplicateFreeBlocks', slideId: slide.id, blockIds: dragFreeItems.map(it => it.id), dx: lastDxPct, dy: lastDyPct, clampOnly: true})
       .then(res => {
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
         el.syncBlockSelectionClasses();
         el.renderBulkBar();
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
      void el.op({type: 'slide.moveBlocks', slideId: slide.id, freeBlockPatches, ...(Object.keys(offsetsPatch).length ? {offsetsPatch} : {})});
     }
    }
   }
   if (el._deferredDocRender) {
    el._deferredDocRender = false;
    el.render();
   }
   if (suppressBlockClick) setTimeout(() => (suppressBlockClick = false), 60);
  };
  el._activeDragCleanup = cleanupDrag;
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
     const selText = el.root?.getSelection?.()?.toString?.() || globalThis.getSelection?.()?.toString?.() || '';
     if (selText.trim()) return;
     e.preventDefault();
     e.stopPropagation();
     if (token.startsWith('free:')) {
      const fbId = token.slice(5);
      const idsToCopy = el.selectedBlockIds.has(token) ? el.getSelectedFreeBlockIds() : [fbId];
      if (el.copySelectedFreeBlocks(null, {overrideBlockIds: idsToCopy})) flashCopiedElement(blockEl);
     } else if (token.startsWith('block:')) {
      if (el.copyLayoutBlock(token.slice(6), blockEl)) flashCopiedElement(blockEl);
     }
     return;
    }
    const onChip = Boolean(e.target?.closest?.('.c-chip'));
    if (e.target?.closest?.(CONTROL_IGNORE_SEL) && !(e.shiftKey && onChip)) return;
    if (e.shiftKey) {
     e.preventDefault();
     e.stopPropagation();
     el.selectedBlockIds = toggleSelection(el.selectedBlockIds, token, {additive: true});
     if (token.startsWith('free:') && el.selectedBlockIds.has(token)) el.activeFreeBlockId = token.slice(5);
     else if (!el.selectedBlockIds.has(`free:${el.activeFreeBlockId}`)) {
      const lastFree = [...el.selectedBlockIds].reverse().find(t => t.startsWith('free:'));
      el.activeFreeBlockId = lastFree ? lastFree.slice(5) : null;
     }
     el.syncBlockSelectionClasses();
     el.renderBulkBar();
     el.focusStageMain();
     return;
    }
    if (el.selectedBlockIds.has(token) && Boolean(e.target?.closest?.(EDITABLE_CE_SEL))) return;
    e.stopPropagation();
    const prevFocused = el.root?.activeElement;
    if (prevFocused && !blockEl.contains(prevFocused) && el.isEditableElement(prevFocused)) prevFocused.blur?.();
    el.selectedBlockIds = toggleSelection(el.selectedBlockIds, token, {additive: false});
    el.activeFreeBlockId = token.startsWith('free:') ? token.slice(5) : null;
    el.syncBlockSelectionClasses();
    el.renderBulkBar();
    el.focusStageMain();
   },
   true
  );
  blockEl.addEventListener('dblclick', e => {
   if (e.button !== 0 || e.target?.closest?.(CONTROL_IGNORE_SEL) || e.target?.closest?.('[data-fb-img]')) return;
   const directEd = e.target?.closest?.(
    `${EDITABLE_CE_SEL}, [data-inline-field], [data-inline-bullet], [data-kpi-idx], [data-free-block-text], [data-toc-edit-slide]`
   );
   if (
    !directEd &&
    (e.target?.closest?.('.deck-bullets') || e.target?.closest?.('.deck-kpi-grid') || (slide.layout === 'kpi-digest' && token === 'block:body'))
   )
    return;
   const ed = directEd || blockEl.querySelector?.('[data-free-block-text], [data-inline-field], [data-inline-bullet], [data-kpi-idx], [data-toc-edit-slide]');
   if (ed) {
    e.stopPropagation();
    el.selectedBlockIds = new Set([token]);
    el.activeFreeBlockId = token.startsWith('free:') ? token.slice(5) : null;
    el.syncBlockSelectionClasses();
    el.renderBulkBar();
    el.focusEditableElement(ed);
   }
  });
 };

 el.shell.querySelectorAll('[data-drag-block]').forEach(block => {
  const token = `block:${block.dataset.dragBlock}`;
  block.addEventListener('pointerdown', e => startGroupBlockInteraction(token, block, e, {fromGrip: Boolean(e.target?.closest?.('[data-grip]'))}));
  bindBlockSelectionAndDblClick(block, token);
 });
 el.shell.querySelectorAll('[data-block-resize]').forEach(handle => {
  const key = handle.dataset.blockResize;
  const block = handle.closest('[data-drag-block]');
  if (!key || !block) return;
  handle.addEventListener('dblclick', e => {
   e.preventDefault();
   e.stopPropagation();
   el.op({type: 'slide.update', slideId: slide.id, patch: {sizes: {[key]: null}}});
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
     el.op({type: 'slide.update', slideId: slide.id, patch: {sizes: {[key]: key === 'title' || key === 'subtitle' ? {w, scale: lastScale} : {w, h}}}});
    }
   });
  });
 });
 el.shell.querySelectorAll('[data-free-block]').forEach(block => {
  const id = block.dataset.freeBlock;
  if (!freeBlocks.some(b => b.id === id)) return;
  const token = `free:${id}`;
  block.addEventListener('pointerdown', e => startGroupBlockInteraction(token, block, e, {fromGrip: false}));
  bindBlockSelectionAndDblClick(block, token);
 });

 return {startGroupBlockInteraction};
}
