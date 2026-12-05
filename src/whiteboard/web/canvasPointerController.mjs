// Canvas pekare, drag, resize, lasso, pan, pinch, wheel och smart guides för Concept | Board (0 .innerHTML).

import {canEdit, newId} from '../model.mjs';
import {markActiveClipboardTool} from '../../suite/clipboardHistory.mjs';
import {findIdsInRect, normalizeRect, toggleSelection} from '../../suite/tokens.mjs';
import {bindBoardCanvasDragListeners} from './canvasDragController.mjs';
import {nextStackedNoteId, notesAtPoint} from './spatialIntel.mjs';

function handleNotePointerDown(el, vp, e, noteEl, resize, resizeAxis) {
 const targetNote = el.doc?.notes[noteEl.dataset.id];
 if (!targetNote) return;
 if (e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
  const vRect = el._vpRect || vp.getBoundingClientRect();
  const wPt = el.screenToWorld(e.clientX - vRect.left, e.clientY - vRect.top);
  const stack = notesAtPoint(el.doc?.notes, wPt.x, wPt.y, el.activeTabId || 'tab_main');
  const beneathId = nextStackedNoteId(stack, targetNote.id);
  const altStackBeneathId = beneathId && beneathId !== targetNote.id && el.doc?.notes[beneathId] ? beneathId : null;
  if (
   !resize &&
   el.canAddNotes() &&
   !targetNote.masked &&
   !el.getScreenPin(targetNote) &&
   canEdit(el.doc, targetNote, el.me).ok &&
   !e.target.closest('.c-chip, .c-hover-card') &&
   el.editing !== targetNote.id
  ) {
   if (el.selectedIds.size <= 1 || !el.selectedIds.has(targetNote.id)) el.select(targetNote.id);
   const tabId = el.activeTabId || 'tab_main';
   const sourceIds =
    el.selectedIds.size > 1 && el.selectedIds.has(targetNote.id)
     ? [...el.selectedIds].filter(sid => {
        const sn = el.doc?.notes?.[sid];
        return sn && (sn.tabId || 'tab_main') === tabId && !el.getScreenPin(sn) && !sn.masked && canEdit(el.doc, sn, el.me).ok;
       })
     : [targetNote.id];
   el.localDrag = {
    kind: 'note-clone',
    id: targetNote.id,
    sourceIds: sourceIds.length ? sourceIds : [targetNote.id],
    altStackBeneathId,
    pointerId: e.pointerId,
    captured: false,
    sx: e.clientX,
    sy: e.clientY,
    ox: targetNote.x,
    oy: targetNote.y,
    x: targetNote.x,
    y: targetNote.y,
    moved: false
   };
   return;
  }
  if (altStackBeneathId) {
   el.bringNoteToFront(altStackBeneathId);
   el.select(altStackBeneathId);
   return;
  }
 }
 if (e.shiftKey) {
  el.selectedIds = toggleSelection(el.selectedIds, targetNote.id, {additive: true});
  el.selected = el.selectedIds.size ? targetNote.id : null;
  el.rt?.presence({focusNote: el.selected ?? null});
  el.queueRender();
  return;
 }
 if (el.selectedIds.size <= 1 || !el.selectedIds.has(targetNote.id)) el.select(targetNote.id);
 if (e.target.closest('.c-chip, .c-hover-card, .b-timer-controls, .b-timer-editor') || el.editing === targetNote.id) return;
 if (!canEdit(el.doc, targetNote, el.me).ok) {
  noteEl.classList.remove('shake');
  void noteEl.offsetWidth;
  noteEl.classList.add('shake');
  return;
 }
 const clickedText = Boolean(e.target.closest('.note-text, .ticket-title'));
 const editableKind = targetNote.kind === 'note' || targetNote.kind === 'ticket' || targetNote.kind === 'heading' || targetNote.kind === 'text';
 el.localDrag = {
  kind: resize ? 'note-resize' : 'note',
  axis: resizeAxis,
  id: targetNote.id,
  pointerId: e.pointerId,
  captured: false,
  sx: e.clientX,
  sy: e.clientY,
  ox: targetNote.x,
  oy: targetNote.y,
  ow: targetNote.w,
  oh: targetNote.h,
  x: targetNote.x,
  y: targetNote.y,
  w: targetNote.w,
  h: targetNote.h,
  clickEdit: Boolean(!resize && clickedText && editableKind && !targetNote.masked && !targetNote.collapsed),
  moved: false
 };
}

function handleSecondaryTargetsPointerDown(el, e, {embedHead, checkinHead, resize, resizeAxis}) {
 if (embedHead && !e.target.closest('button')) {
  const emb = el.doc?.embeds?.[embedHead.closest('.embed-card')?.dataset.embedId];
  if (emb) {
   el.localDrag = {
    kind: 'embed',
    id: emb.id,
    pointerId: e.pointerId,
    captured: false,
    sx: e.clientX,
    sy: e.clientY,
    ox: emb.x,
    oy: emb.y,
    x: emb.x,
    y: emb.y,
    moved: false
   };
   return true;
  }
 }
 if (checkinHead && !e.target.closest('button')) {
  const chk = el.doc?.checkins?.[checkinHead.closest('.checkin-box')?.dataset.checkin];
  if (chk) {
   el.localDrag = {
    kind: 'checkin',
    id: chk.id,
    pointerId: e.pointerId,
    captured: false,
    sx: e.clientX,
    sy: e.clientY,
    ox: chk.x,
    oy: chk.y,
    x: chk.x,
    y: chk.y,
    moved: false
   };
   return true;
  }
 }
 if (resize) {
  const embEl = resize.closest('.embed-card');
  if (embEl) {
   const emb = el.doc?.embeds?.[embEl.dataset.embedId];
   if (emb && (el.isAdmin || emb.authorId === el.me?.id)) {
    el.localDrag = {
     kind: 'embed-resize',
     axis: resizeAxis,
     id: emb.id,
     pointerId: e.pointerId,
     captured: false,
     sx: e.clientX,
     sy: e.clientY,
     ow: emb.w,
     oh: emb.h,
     w: emb.w,
     h: emb.h,
     moved: false
    };
    return true;
   }
  }
  const chkEl = resize.closest('.checkin-box');
  if (chkEl && el.isAdmin) {
   const chk = el.doc?.checkins?.[chkEl.dataset.checkin];
   if (chk) {
    el.localDrag = {
     kind: 'checkin-resize',
     axis: resizeAxis,
     id: chk.id,
     pointerId: e.pointerId,
     captured: false,
     sx: e.clientX,
     sy: e.clientY,
     ow: chk.w,
     oh: chk.h,
     w: chk.w,
     h: chk.h,
     moved: false
    };
    return true;
   }
  }
  if (el.isAdmin) {
   const section = el.doc.sections[resize.closest('.section')?.dataset.id];
   if (!section) return true;
   el.localDrag = {
    kind: 'section-resize',
    axis: resizeAxis,
    id: section.id,
    pointerId: e.pointerId,
    captured: false,
    sx: e.clientX,
    sy: e.clientY,
    ow: section.w,
    oh: section.h,
    w: section.w,
    h: section.h,
    moved: false
   };
   return true;
  }
 }
 return false;
}

export function bindBoardCanvasPointerAndWheel(el, {shouldBypassEmbedPointer, canScrollWheelTarget, syncSmartGuides}) {
 const vp = el.viewport;
 const pointers = new Map();
 let pan = null;
 let lasso = null;
 let pinch = null;
 if (typeof ResizeObserver === 'function' && !el._vpResizeObs) {
  el._vpResizeObs = new ResizeObserver(() => {
   el._vpRect = null;
  });
  el._vpResizeObs.observe(vp);
 }

 vp.addEventListener('dragstart', e => e.preventDefault());
 vp.addEventListener('pointerdown', e => {
  markActiveClipboardTool(el);
  if (e.target.closest('button, textarea, input, select, .popover, .timer-pop, .theme-pop, .stack-peek-pill')) return;
  if (e.button === 2) return;
  if (e.button === 1) e.preventDefault();
  clearTimeout(el._stackHoverTimer);
  el.hideStackPeek();
  pointers.set(e.pointerId, {x: e.clientX, y: e.clientY});
  if (pointers.size === 2) {
   const [a, b] = [...pointers.values()];
   pinch = {dist: Math.hypot(a.x - b.x, a.y - b.y), z: el.view.z};
   el.cancelDrag();
   pan = null;
   lasso = null;
   el.updateLassoOverlay(null);
   vp.classList.remove('panning');
   return;
  }
  const noteEl = e.target.closest('.note');
  const embedEl = e.target.closest('.embed-card');
  const checkinEl = e.target.closest('.checkin-box');
  const sectionHeader = e.target.closest('.section-header');
  const sectionEl = e.target.closest('.section');
  const connHit = e.target.closest('.conn-hit');
  const resize = e.target.closest('.resize, .resize-e, .resize-s');
  const resizeAxis = resize?.classList.contains('resize-e') ? 'x' : resize?.classList.contains('resize-s') ? 'y' : 'both';
  el._vpRect = vp.getBoundingClientRect();
  el.lastActivityAt = Date.now();
  if (el.connectingFrom && e.button === 0) {
   const targetId = noteEl?.dataset.id || embedEl?.dataset.embedId || checkinEl?.dataset.checkin || sectionEl?.dataset.id || null;
   const fromId = el.connectingFrom;
   el.connectingFrom = null;
   el.renderConnectHint();
   if (targetId && targetId !== fromId) el.op({type: 'connector.create', id: newId('c'), fromId, toId: targetId, routing: 'step', directed: true});
   el.renderConnectors();
   return;
  }
  if (connHit && e.button === 0) {
   el.selectedConnector = connHit.dataset.cid;
   el.select(null);
   el.renderConnectors();
   el.renderConnBar();
   return;
  }
  el.selectedConnector = null;
  el.renderConnBar();
  if ((e.ctrlKey || e.metaKey) && !e.shiftKey && (noteEl || embedEl || checkinEl || sectionEl) && e.button === 0) {
   const fromId = noteEl?.dataset.id || embedEl?.dataset.embedId || checkinEl?.dataset.checkin || sectionEl?.dataset.id;
   if (fromId) {
    el.localDrag = {
     kind: 'ctrl-connect',
     fromId,
     isNote: Boolean(noteEl),
     isSection: Boolean(sectionEl && !noteEl),
     pointerId: e.pointerId,
     captured: false,
     sx: e.clientX,
     sy: e.clientY,
     moved: false
    };
    return;
   }
  }
  if (noteEl && e.button === 0) return handleNotePointerDown(el, vp, e, noteEl, resize, resizeAxis);
  if (sectionHeader && el.isAdmin && e.button === 0) {
   const sid = sectionHeader.closest('.section')?.dataset.id;
   const section = sid ? el.doc.sections[sid] : null;
   if (sid) el.setActiveSection(sid);
   if (!section || el.editingSection === section.id) return;
   const sectionField = e.target.closest('.section-hint') ? 'hint' : e.target.closest('.section-title') ? 'title' : null;
   el.localDrag = {
    kind: 'section',
    id: section.id,
    pointerId: e.pointerId,
    captured: false,
    sx: e.clientX,
    sy: e.clientY,
    ox: section.x,
    oy: section.y,
    x: section.x,
    y: section.y,
    sectionField,
    moved: false
   };
   return;
  }
  if (sectionEl && e.button === 0 && !e.shiftKey) el.setActiveSection(sectionEl.dataset.id);
  else if (e.button === 0 && !sectionEl) el.setActiveSection(null);
  if (
   e.button === 0 &&
   handleSecondaryTargetsPointerDown(el, e, {
    embedHead: e.target.closest('.embed-head'),
    checkinHead: e.target.closest('.checkin-box header, .checkin-box h4'),
    resize,
    resizeAxis
   })
  )
   return;
  if (shouldBypassEmbedPointer(e)) return;
  if (e.shiftKey && e.button === 0) {
   const vRect = vp.getBoundingClientRect();
   lasso = {sx: e.clientX - vRect.left, sy: e.clientY - vRect.top, cx: e.clientX - vRect.left, cy: e.clientY - vRect.top, pointerId: e.pointerId};
   el.updateLassoOverlay(normalizeRect(lasso.sx, lasso.sy, lasso.cx, lasso.cy));
   return;
  }
  el.select(null);
  el.stopFollowing();
  pan = {sx: e.clientX, sy: e.clientY, x: el.view.x, y: el.view.y, pointerId: e.pointerId, captured: false, moved: false};
 });

 vp.addEventListener('pointermove', e => {
  const rect = el._vpRect && (el.localDrag || pan || lasso) ? el._vpRect : (el._vpRect = vp.getBoundingClientRect());
  const sx = e.clientX - rect.left;
  const sy = e.clientY - rect.top;
  if (Date.now() - el.lastActivityAt > 3000) el.lastActivityAt = Date.now();
  if (pointers.has(e.pointerId)) pointers.set(e.pointerId, {x: e.clientX, y: e.clientY});
  if (pinch && pointers.size === 2) {
   const [a, b] = [...pointers.values()];
   el.zoomAt((pinch.z * Math.hypot(a.x - b.x, a.y - b.y)) / pinch.dist / el.view.z, (a.x + b.x) / 2 - rect.left, (a.y + b.y) / 2 - rect.top, {raf: true});
   return;
  }
  const world = el.screenToWorld(sx, sy);
  el.lastCursor = {sx, sy, ...world};
  el.rt?.cursor(world.x, world.y);
  el.checkHighFive(sx, sy);
  if (el.connectingFrom) el.renderConnectorPreview(world.x, world.y);
  const hoverTarget = e.target.closest('.note')?.dataset.id || e.target.closest('.conn-hit')?.dataset.cid || null;
  if (hoverTarget !== el.hoveredId) {
   el.hoveredId = hoverTarget;
   el.updateConnectorHighlights();
  }
  if (!pan && !lasso && !el.localDrag && e.target.closest('.note')) {
   clearTimeout(el._stackHoverTimer);
   const ptWorld = {...world};
   const cx = e.clientX;
   const cy = e.clientY;
   el._stackHoverTimer = setTimeout(() => {
    const stack = notesAtPoint(el.doc?.notes, ptWorld.x, ptWorld.y, el.activeTabId || 'tab_main');
    if (stack.length >= 2) el.showStackPeek(stack, cx, cy);
   }, 650);
  } else if (el._stackHoverTimer && (!e.target.closest('.note') || pan || lasso || el.localDrag)) {
   clearTimeout(el._stackHoverTimer);
   el._stackHoverTimer = null;
  }
  if (lasso) {
   lasso.cx = sx;
   lasso.cy = sy;
   const sRect = normalizeRect(lasso.sx, lasso.sy, lasso.cx, lasso.cy);
   el.updateLassoOverlay(sRect);
   const wA = el.screenToWorld(sRect.left, sRect.top);
   const wB = el.screenToWorld(sRect.right, sRect.bottom);
   const wRect = normalizeRect(wA.x, wA.y, wB.x, wB.y);
   const tabId = el.activeTabId || 'tab_main';
   const hits = findIdsInRect(
    Object.values(el.doc?.notes ?? {}).filter(n => (n.tabId || 'tab_main') === tabId),
    wRect
   );
   el.selectedIds = new Set(hits);
   el.selected = hits[hits.length - 1] ?? null;
   el.queueRender();
   return;
  }
  if (pan) {
   if (!pan.moved && Math.hypot(e.clientX - pan.sx, e.clientY - pan.sy) < 6) return;
   if (!pan.moved) {
    pan.moved = true;
    vp.classList.add('panning');
    if (!pan.captured) {
     pan.captured = true;
     try {
      vp.setPointerCapture(e.pointerId);
     } catch {
      // ignoreras om pekaren redan släppts
     }
    }
   }
   el.cancelSmoothZoom();
   el.view.x = pan.x + (e.clientX - pan.sx);
   el.view.y = pan.y + (e.clientY - pan.sy);
   el.markZooming();
   el.scheduleView();
  }
 });

 bindBoardCanvasDragListeners(el, vp, {
  syncSmartGuides,
  clearInteractionState: e => {
   pointers.delete(e.pointerId);
   if (pointers.size < 2) pinch = null;
   if (lasso && lasso.pointerId === e.pointerId) {
    lasso = null;
    el.updateLassoOverlay(null);
    el.queueRender();
   }
   if (pan && pan.pointerId === e.pointerId) {
    pan = null;
    vp.classList.remove('panning');
   }
  }
 });

 const handleWheel = e => {
  const path = e.composedPath ? e.composedPath() : [e.target];
  if (path.some(n => n?.classList?.contains?.('mm-canvas'))) return;
  if (!e.ctrlKey && !e.metaKey && canScrollWheelTarget(e, path, vp, el.pinnedHud)) return;
  e.preventDefault();
  el.lastActivityAt = Date.now();
  const rect = el._vpRect || (el._vpRect = vp.getBoundingClientRect());
  const scale = e.deltaMode === 1 ? 36 : e.deltaMode === 2 ? 400 : 1;
  const dx = e.deltaX * scale;
  const dy = e.deltaY * scale;
  const sx = e.clientX - rect.left;
  const sy = e.clientY - rect.top;
  const isTrackpadPinch = (e.ctrlKey || e.metaKey) && e.deltaMode === 0 && Math.abs(e.deltaY) < 40;
  const isMouseWheelZoom = e.deltaMode === 1 || e.deltaMode === 2 || e.ctrlKey || e.metaKey || (e.deltaX === 0 && Math.abs(e.deltaY) >= 40);
  if (isTrackpadPinch) {
   el.cancelSmoothZoom();
   const factor = Math.exp(-Math.max(-240, Math.min(240, dy)) * 0.008);
   const before = el.screenToWorld(sx, sy);
   el.view.z = Math.min(3, Math.max(0.1, el.view.z * factor));
   el.view.x = sx - before.x * el.view.z;
   el.view.y = sy - before.y * el.view.z;
   el.markZooming();
   el.scheduleView();
  } else if (isMouseWheelZoom) {
   const curZ = el._zoomTarget ? el._zoomTarget.z : el.view.z;
   const nextZ = Math.min(3, Math.max(0.1, curZ * Math.exp(-Math.max(-240, Math.min(240, dy)) * 0.0022)));
   const before = el.screenToWorld(sx, sy);
   el._zoomTarget = {z: nextZ, sx, sy, wx: before.x, wy: before.y};
   el.markZooming();
   if (!el._zoomAnimRaf) {
    el._zoomLastTs = performance.now();
    el._zoomAnimRaf = requestAnimationFrame(ts => el.stepSmoothZoom(ts));
   }
  } else {
   el.cancelSmoothZoom();
   el.view.x -= dx;
   el.view.y -= dy;
   el.markZooming();
   el.scheduleView();
  }
  el.stopFollowing();
 };
 vp.addEventListener('wheel', handleWheel, {passive: false});
 el.pinnedHud?.addEventListener('wheel', handleWheel, {passive: false});
}
