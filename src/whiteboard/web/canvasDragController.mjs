// Drag, resize och pekarslut för Concept | Board canvas (0 .innerHTML).

import {canEdit, newId} from '../model.mjs';
import {flashCopiedElement} from '../../suite/clipboardHistory.mjs';
import {extractSingleTimerToken} from '../../suite/liveWidgets.mjs';
import {computeResizedDimensions} from '../../suite/resize.mjs';
import {computeSmartGuides, createVelocityTracker} from '../../suite/smartGuides.mjs';

function buildGuideContext(el, vp, d) {
 const tabId = el.activeTabId || 'tab_main';
 const isClone = d.kind === 'note-clone';
 const draggedIds = isClone ? new Set() : el.selectedIds.size > 1 && el.selectedIds.has(d.id) ? new Set(el.selectedIds) : new Set([d.id]);
 const vRect = el._vpRect || (el._vpRect = vp.getBoundingClientRect());
 const tl = el.screenToWorld(-400, -400);
 const br = el.screenToWorld((vRect.width || 1200) + 400, (vRect.height || 800) + 400);
 const cands = [];
 for (const n of Object.values(el.doc?.notes || {})) {
  if (!n || (n.tabId || 'tab_main') !== tabId || draggedIds.has(n.id) || n.masked || el.getScreenPin(n)) continue;
  const nw = n.w || 200;
  const nh = el.noteEls.get(n.id)?.offsetHeight || n.h || 150;
  if (n.x + nw < tl.x || n.x > br.x || n.y + nh < tl.y || n.y > br.y) continue;
  cands.push({id: n.id, x: n.x, y: n.y, w: nw, h: nh, kind: 'item'});
 }
 for (const sec of Object.values(el.doc?.sections || {})) {
  if (!sec || (sec.tabId || 'tab_main') !== tabId) continue;
  const sw = sec.w || 400;
  const sh = sec.h || 300;
  if (sec.x + sw < tl.x || sec.x > br.x || sec.y + sh < tl.y || sec.y > br.y) continue;
  cands.push({id: `sec:${sec.id}`, x: sec.x, y: sec.y, w: sw, h: sh, kind: 'section'});
 }
 d.guideCandidates = cands;
 const boxIds = isClone
  ? d.sourceIds || [d.id]
  : el.selectedIds.size > 1 && el.selectedIds.has(d.id)
    ? [...el.selectedIds].filter(sid => {
       const sn = el.doc?.notes?.[sid];
       return sn && !el.getScreenPin(sn);
      })
    : [d.id];
 const boxes = boxIds
  .map(sid => {
   const sn = el.doc?.notes?.[sid];
   return sn ? {x: sn.x, y: sn.y, w: sn.w || 200, h: el.noteEls.get(sid)?.offsetHeight || sn.h || 150} : null;
  })
  .filter(Boolean);
 if (boxes.length) {
  const minX = Math.min(...boxes.map(b => b.x));
  const minY = Math.min(...boxes.map(b => b.y));
  const maxX = Math.max(...boxes.map(b => b.x + b.w));
  const maxY = Math.max(...boxes.map(b => b.y + b.h));
  d.dragBaseBox = {xOffset: minX - d.ox, yOffset: minY - d.oy, w: maxX - minX, h: maxY - minY};
 }
}

export function bindBoardCanvasDragListeners(el, vp, {syncSmartGuides, clearInteractionState}) {
 const handleDragMove = e => {
  const d = el.localDrag;
  if (!d || d.pointerId !== e.pointerId) return;
  if (!d.moved && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 6) return;
  if (!d.moved) {
   d.moved = true;
   if (d.kind === 'screen-note') el._suppressHudClick = true;
   if (d.kind === 'note' || d.kind === 'note-clone') {
    d.velocityTracker = createVelocityTracker();
    d.velocityTracker.push(d.sx, d.sy);
    d.prevSnap = {xKey: null, yKey: null};
    buildGuideContext(el, vp, d);
   }
   if (!d.captured) {
    d.captured = true;
    try {
     (d.pointerTarget || vp).setPointerCapture(e.pointerId);
    } catch {
     // ignoreras om pekaren redan släppts
    }
   }
  }
  const rect = el._vpRect || (el._vpRect = vp.getBoundingClientRect());
  if (d.kind === 'ctrl-connect') {
   const world = el.screenToWorld(e.clientX - rect.left, e.clientY - rect.top);
   el.connectingFrom = d.fromId;
   el.renderConnectorPreview(world.x, world.y);
   return;
  }
  if (d.kind === 'screen-note') {
   d.x = Math.round(Math.max(8, Math.min(Math.max(8, rect.width - d.ow), d.ox + (e.clientX - d.sx))));
   d.y = Math.round(Math.max(8, Math.min(Math.max(8, rect.height - 44), d.oy + (e.clientY - d.sy))));
   el.queueRender();
   return;
  }
  if (d.kind === 'screen-note-resize') {
   d.w = d.axis === 'y' ? d.ow : Math.round(Math.max(140, Math.min(720, d.ow + (e.clientX - d.sx))));
   d.h = d.axis === 'x' ? d.oh : Math.round(Math.max(70, Math.min(720, d.oh + (e.clientY - d.sy))));
   el.queueRender();
   return;
  }
  const dx = (e.clientX - d.sx) / el.view.z;
  const dy = (e.clientY - d.sy) / el.view.z;
  if (d.kind === 'note' || d.kind === 'note-clone') {
   d.velocityTracker?.push?.(e.clientX, e.clientY);
   const rawX = d.ox + dx;
   const rawY = d.oy + dy;
   if (d.dragBaseBox) {
    const altBypass = d.kind === 'note-clone' ? Boolean(e.ctrlKey || e.metaKey) : Boolean(e.altKey || e.ctrlKey || e.metaKey);
    const guideRes = computeSmartGuides(
     {
      id: d.kind === 'note-clone' ? '__clone__' : el.selectedIds.size > 1 ? '__group__' : d.id,
      x: rawX + d.dragBaseBox.xOffset,
      y: rawY + d.dragBaseBox.yOffset,
      w: d.dragBaseBox.w,
      h: d.dragBaseBox.h
     },
     d.guideCandidates || [],
     {zoom: el.view.z || 1, velocityPxPerSec: d.velocityTracker?.speedPxPerSec?.() || 0, altBypass, prevSnap: d.prevSnap, enableDock: true, dockGap: 12}
    );
    d.prevSnap = guideRes.nextSnap;
    d.x = Math.round(rawX + guideRes.dx);
    d.y = Math.round(rawY + guideRes.dy);
    syncSmartGuides(el.world, guideRes, {zoom: el.view.z || 1});
   } else {
    d.x = Math.round(rawX);
    d.y = Math.round(rawY);
   }
  } else if (d.kind === 'section' || d.kind === 'embed' || d.kind === 'checkin') {
   d.x = Math.round(d.ox + dx);
   d.y = Math.round(d.oy + dy);
  } else {
   const resizeNote = d.kind === 'note-resize' ? el.doc?.notes?.[d.id] : null;
   const isTimerCard = Boolean(resizeNote && extractSingleTimerToken(resizeNote.text));
   const dims = computeResizedDimensions({
    startW: d.ow,
    startH: d.oh,
    dw: dx,
    dh: dy,
    minW: d.kind === 'note-resize' ? (isTimerCard ? 160 : 120) : 200,
    maxW: 1600,
    minH: d.kind === 'note-resize' ? (isTimerCard ? 96 : 44) : 160,
    maxH: 1400,
    axis: d.axis || 'both',
    lockAspect: Boolean(resizeNote?.kind === 'image' && e.shiftKey)
   });
   d.w = dims.w;
   d.h = dims.h;
  }
  if (d.kind === 'note' || d.kind === 'section' || d.kind === 'embed' || d.kind === 'checkin') {
   const now = performance.now();
   if (!d.lastSig || now - d.lastSig >= 16) {
    d.lastSig = now;
    const payload = {id: d.id, x: d.x, y: d.y};
    if (d.kind === 'note' && el.selectedIds.size > 1 && el.selectedIds.has(d.id)) {
     const moveDx = d.x - d.ox;
     const moveDy = d.y - d.oy;
     payload.notes = [...el.selectedIds]
      .filter(sid => sid !== d.id && el.doc?.notes[sid] && !el.getScreenPin(el.doc.notes[sid]))
      .map(sid => ({id: sid, x: Math.round(el.doc.notes[sid].x + moveDx), y: Math.round(el.doc.notes[sid].y + moveDy)}));
    }
    el.rt?.signal('drag', payload);
   }
  }
  el.queueRender();
 };
 el.boardEl.addEventListener('pointermove', handleDragMove);

 const end = e => {
  clearInteractionState(e);
  const d = el.localDrag;
  if (!d || d.pointerId !== e.pointerId) return;
  syncSmartGuides(el.world, null);
  if (el._suppressHudClick) setTimeout(() => (el._suppressHudClick = false), 0);
  if (d.kind === 'ctrl-connect') {
   el.localDrag = null;
   if (!d.moved) {
    if (d.isNote) {
     const idsToCopy = el.selectedIds?.has?.(d.fromId) && el.selectedIds.size > 1 ? [...el.selectedIds] : [d.fromId];
     if (el.copySelectedNotes(null, {overrideNoteIds: idsToCopy}))
      flashCopiedElement(el.noteEls.get(d.fromId) || el.pinnedHud?.querySelector?.(`.note[data-id="${d.fromId}"]`));
    } else if (d.isSection && el.copySelectedNotes(null, {overrideSectionId: d.fromId})) {
     flashCopiedElement(el.world?.querySelector?.(`.section[data-id="${d.fromId}"]`));
    }
    return;
   }
   el.connectingFrom = null;
   const hitStack = el.root.elementsFromPoint ? el.root.elementsFromPoint(e.clientX, e.clientY) : [];
   const dropEl =
    hitStack.find(
     n => n.classList?.contains('note') || n.classList?.contains('embed-card') || n.classList?.contains('checkin-box') || n.classList?.contains('section')
    ) || e.target?.closest?.('.note, .embed-card, .checkin-box, .section');
   const targetId = dropEl?.dataset?.id || dropEl?.dataset?.embedId || dropEl?.dataset?.checkin || null;
   if (targetId && targetId !== d.fromId) el.op({type: 'connector.create', id: newId('c'), fromId: d.fromId, toId: targetId, routing: 'step', directed: true});
   el.renderConnectors();
   return;
  }
  if (!d.moved) {
   el.localDrag = null;
   if (d.kind === 'note-clone') {
    if (d.altStackBeneathId && el.doc?.notes[d.altStackBeneathId]) {
     el.bringNoteToFront(d.altStackBeneathId);
     el.select(d.altStackBeneathId);
     return;
    }
    return el.queueRender();
   }
   if ((d.kind === 'note' || d.kind === 'screen-note') && d.clickEdit) return el.startEdit(d.id);
   if (d.kind === 'section' && d.sectionField && el.isAdmin) return el.startSectionEdit(d.id, d.sectionField);
   return el.queueRender();
  }
  if (d.kind === 'note-clone') {
   const moveDx = d.x - d.ox;
   const moveDy = d.y - d.oy;
   const cloneOps = (d.sourceIds || [])
    .map(sid => el.doc?.notes?.[sid])
    .filter(Boolean)
    .map(sn => el.buildNoteCloneOp(sn, moveDx, moveDy));
   const newIds = cloneOps.map(o => o.id);
   el.localDrag = null;
   el.render();
   if (cloneOps.length) {
    void el.commitBatchOps(cloneOps, 'Klona kort').then(ok => {
     const created = newIds.filter(id => el.doc?.notes?.[id]);
     if (ok && created.length) {
      el.selectedIds = new Set(created);
      el.selected = created[created.length - 1];
      el.rt?.presence({focusNote: el.selected});
     }
     el.render();
    });
   }
   return;
  }
  if (d.kind === 'screen-note' || d.kind === 'screen-note-resize') {
   if (d.id === '__local_qr__') {
    const cur = el.localQr || {x: d.ox ?? 24, y: d.oy ?? 72, w: 210, h: 250};
    el.localQr = d.kind === 'screen-note' ? {x: d.x, y: d.y, w: d.ow, h: d.oh} : {x: cur.x, y: cur.y, w: d.w, h: d.h};
    el.saveLocalQr();
   } else {
    const cur = el.localScreenPins.get(d.id) || {x: d.ox ?? 24, y: d.oy ?? 72, w: d.ow ?? 200, h: d.oh ?? 150};
    el.localScreenPins.set(d.id, d.kind === 'screen-note' ? {x: d.x, y: d.y, w: d.ow, h: d.oh} : {x: cur.x, y: cur.y, w: d.w, h: d.h});
    el.saveLocalScreenPins();
   }
   el.localDrag = null;
   el.render();
   return;
  }
  const ops = [];
  if (d.kind === 'note') {
   const moveDx = d.x - d.ox;
   const moveDy = d.y - d.oy;
   const multiIds = el.selectedIds.size > 1 && el.selectedIds.has(d.id) ? [...el.selectedIds] : null;
   el.rt?.signal('drag', {id: d.id, end: true, ...(multiIds ? {notes: multiIds} : {})});
   if (multiIds) {
    const moveOps = [];
    for (const sid of multiIds) {
     const sn = el.doc?.notes[sid];
     if (!sn || !canEdit(el.doc, sn, el.me).ok || el.getScreenPin(sn)) continue;
     moveOps.push({type: 'note.update', id: sid, patch: {x: Math.round(sn.x + moveDx), y: Math.round(sn.y + moveDy)}});
    }
    if (moveOps.length) ops.push(el.commitBatchOps(moveOps, 'Flytta kort'));
   } else ops.push(el.op({type: 'note.update', id: d.id, patch: {x: d.x, y: d.y}}));
  } else if (d.kind === 'note-resize') ops.push(el.op({type: 'note.update', id: d.id, patch: {w: d.w, h: d.h}}));
  else if (d.kind === 'section') {
   el.rt?.signal('drag', {id: d.id, end: true});
   ops.push(el.op({type: 'section.update', id: d.id, patch: {x: d.x, y: d.y}}));
  } else if (d.kind === 'embed') {
   el.rt?.signal('drag', {id: d.id, end: true});
   ops.push(el.op({type: 'embed.update', id: d.id, patch: {x: d.x, y: d.y}}));
  } else if (d.kind === 'embed-resize') ops.push(el.op({type: 'embed.update', id: d.id, patch: {w: d.w, h: d.h}}));
  else if (d.kind === 'checkin') {
   el.rt?.signal('drag', {id: d.id, end: true});
   ops.push(el.op({type: 'checkin.update', id: d.id, patch: {x: d.x, y: d.y}}));
  } else if (d.kind === 'checkin-resize') ops.push(el.op({type: 'checkin.update', id: d.id, patch: {w: d.w, h: d.h}}));
  else ops.push(el.op({type: 'section.update', id: d.id, patch: {w: d.w, h: d.h}}));
  el.localDrag = null;
  el.render();
  if (ops.length) Promise.all(ops).then(() => el.render());
 };
 el.boardEl.addEventListener('pointerup', end);
 el.boardEl.addEventListener('pointercancel', end);
 vp.addEventListener('lostpointercapture', end);
 el.pinnedHud?.addEventListener('lostpointercapture', end);
 vp.addEventListener('pointerleave', () => el.rt?.cursor(null, null));
}
