// Pek-, drag-, zoom-, lasso-, layout- och navigeringskontroller för <emergens-mindmap> (noll .innerHTML).

import {flashCopiedElement} from '../../suite/clipboardHistory.mjs';
import {startCornerResize} from '../../suite/resize.mjs';
import {computePackLayout, computeSpreadLayout, computeTidyLayout, nextTidyCycleMode} from '../../suite/spatialLayout.mjs';
import {findIdsInRect, normalizeRect, toggleSelection} from '../../suite/tokens.mjs';
import {layoutMindmap} from '../model.mjs';
import {bezierPath} from './mindmapRenderer.mjs';

export function fitMindmapStage(host, layout, animate = false) {
 const rect = host.canvasEl?.getBoundingClientRect();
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
 const maxScale = host.mode === 'card' ? 0.92 : 1.05;
 const scale = Math.max(0.24, Math.min(maxScale, Math.min(rect.width / boxW, rect.height / boxH)));
 const midX = (minX + maxX) / 2;
 const midY = (minY + maxY) / 2;
 host.view = {x: Math.round(rect.width / 2 - midX * scale), y: Math.round(rect.height / 2 - midY * scale), scale};
 applyMindmapStageTransform(host, animate);
}

export function centerMindmapOnNode(host, id) {
 const rect = host.canvasEl?.getBoundingClientRect();
 const pos = host._lastLayout?.positions?.[id];
 if (!rect || !rect.width || !rect.height || !pos) return;
 host.selected = id;
 const nextScale = Math.max(host.view.scale, 1);
 host.view = {x: Math.round(rect.width / 2 - pos.x * nextScale), y: Math.round(rect.height / 2 - pos.y * nextScale), scale: nextScale};
 applyMindmapStageTransform(host, true);
 host.canvasEl?.querySelectorAll('[data-mm-id]').forEach(el => {
  el.classList.toggle('selected', el.dataset.mmId === id);
 });
}

export function applyMindmapStageTransform(host, animate = false) {
 const stage = host.canvasEl?.querySelector('.mm-stage');
 if (stage) {
  if (animate) {
   stage.style.transition = 'transform 0.24s cubic-bezier(0.2, 0.8, 0.2, 1)';
   setTimeout(() => {
    if (stage.isConnected) stage.style.transition = '';
   }, 260);
  } else {
   stage.style.transition = '';
  }
  stage.style.transform = `translate(${host.view.x}px, ${host.view.y}px) scale(${host.view.scale})`;
 }
 const pct = host.zoomBarEl?.querySelector('[data-mm-zoom-label]');
 if (pct) pct.textContent = `${Math.round(host.view.scale * 100)}%`;
}

export function navigateMindmapByArrow(host, key) {
 const positions = host._lastLayout?.positions;
 const curPos = positions?.[host.selected];
 if (!positions || !curPos) return;
 const vec = key === 'ArrowRight' ? {x: 1, y: 0} : key === 'ArrowLeft' ? {x: -1, y: 0} : key === 'ArrowDown' ? {x: 0, y: 1} : {x: 0, y: -1};
 let best = null;
 let bestScore = Infinity;
 for (const cand of Object.values(positions)) {
  if (cand.id === host.selected) continue;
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
  const curNode = host.doc?.nodes?.[host.selected];
  if ((key === 'ArrowLeft' || key === 'ArrowUp') && curNode?.parentId && positions[curNode.parentId]) best = curNode.parentId;
  else if (key === 'ArrowRight' || key === 'ArrowDown') {
   const firstChild = Object.values(host.doc?.nodes || {}).find(n => n.parentId === host.selected && positions[n.id]);
   if (firstChild) best = firstChild.id;
  }
 }
 if (best) {
  host.selected = best;
  host.render();
  host.canvasEl?.focus();
 }
}

export function updateMindmapSubtreeHover(host) {
 if (!host.canvasEl || !host.doc?.nodes) return;
 const depths = new Map();
 if (host.hoveredId && host.doc.nodes[host.hoveredId]) {
  const queue = [[host.hoveredId, 0]];
  depths.set(host.hoveredId, 0);
  while (queue.length > 0) {
   const [curId, d] = queue.shift();
   for (const n of Object.values(host.doc.nodes)) {
    if (n.parentId === curId && !depths.has(n.id)) {
     depths.set(n.id, d + 1);
     queue.push([n.id, d + 1]);
    }
   }
  }
 }
 host.canvasEl.querySelectorAll('[data-mm-id]').forEach(el => {
  const d = depths.get(el.dataset.mmId);
  if (d !== undefined) {
   el.style.setProperty('--mm-pulse-delay', `${d * 75}ms`);
   el.classList.toggle('mm-hover-root', d === 0);
   el.classList.add('mm-branch-hover');
  } else {
   el.classList.remove('mm-branch-hover', 'mm-hover-root');
   el.style.removeProperty('--mm-pulse-delay');
  }
 });
 host.canvasEl.querySelectorAll('[data-edge-to]').forEach(pathEl => {
  const d = depths.get(pathEl.dataset.edgeTo);
  if (d !== undefined && depths.has(pathEl.dataset.edgeFrom)) {
   pathEl.style.setProperty('--mm-pulse-delay', `${Math.max(0, (d - 1) * 75)}ms`);
   pathEl.classList.add('mm-edge-pulse');
  } else {
   pathEl.classList.remove('mm-edge-pulse');
   pathEl.style.removeProperty('--mm-pulse-delay');
  }
 });
}

export function animateMindmapLayoutNodes(host, movedIds, prevPositions = {}) {
 clearTimeout(host._layoutAnimTimer);
 if (!Array.isArray(movedIds) || !movedIds.length) return;
 const nextPositions = host._lastLayout?.positions || {};
 const els = [];
 for (const id of movedIds) {
  const el = host.canvasEl?.querySelector?.(`.mm-node[data-mm-id="${id}"]`);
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
 host._layoutAnimTimer = setTimeout(() => {
  for (const el of els) el.classList?.remove?.('suite-layout-animating');
 }, 190);
}

export async function applyMindmapSpatialLayout(host, kind, ids) {
 if (!host.canEdit || !host.doc || !Array.isArray(ids) || ids.length < 2) return false;
 const layout = host._lastLayout || layoutMindmap(host.doc);
 const positions = layout?.positions || {};
 const layoutMode = host.doc.layoutMode || 'radial';
 const items = [];
 for (const id of ids) {
  if (layoutMode !== 'free' && id === host.doc.rootId) continue;
  const node = host.doc.nodes?.[id];
  const p = positions[id];
  if (!node || !p) continue;
  const nodeEl = host.canvasEl?.querySelector?.(`.mm-node[data-mm-id="${id}"]`);
  const w = Math.max(40, Number(node.w) || nodeEl?.offsetWidth || 160);
  const h = Math.max(28, Number(node.h) || nodeEl?.offsetHeight || 44);
  items.push({id, x: p.x - w / 2, y: p.y - h / 2, w, h, p, node});
 }
 if (items.length < 2) return false;

 const sig = [...items.map(it => it.id)].sort().join(',');
 let moves = [];
 let label = 'Strukturera grenar';
 if (kind === 'tidy') {
  const mode = host._lastTidySig === sig && host._lastTidyMode ? nextTidyCycleMode(host._lastTidyMode) : 'auto';
  const res = computeTidyLayout(items, {mode, gapX: 28, gapY: 24, align: 'center'});
  host._lastTidySig = sig;
  host._lastTidyMode = res.mode;
  moves = res.moves;
 } else if (kind === 'pack') {
  host._lastTidyMode = null;
  moves = computePackLayout(items, {gapX: 22, gapY: 22});
  label = 'Fös ihop grenar';
 } else {
  host._lastTidyMode = null;
  moves = computeSpreadLayout(items, {gapX: 32, gapY: 28});
  label = 'Separera grenar';
 }

 let freeShiftX = 0;
 let freeShiftY = 0;
 if (layoutMode === 'free') {
  const isFin = v => v !== null && v !== undefined && v !== '' && typeof v !== 'boolean' && Number.isFinite(Number(v));
  const refNode = Object.values(host.doc.nodes || {}).find(n => n && isFin(n.fx) && isFin(n.fy) && positions[n.id]);
  if (refNode) {
   freeShiftX = positions[refNode.id].x - Number(refNode.fx);
   freeShiftY = positions[refNode.id].y - Number(refNode.fy);
  } else {
   const rootNode = host.doc.nodes?.[host.doc.rootId];
   const rootPos = positions[host.doc.rootId];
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
  const deltaX = Math.round(mv.x + item.w / 2) - item.p.x;
  const deltaY = Math.round(mv.y + item.h / 2) - item.p.y;
  if (Math.abs(deltaX) < 0.5 && Math.abs(deltaY) < 0.5) continue;
  prevPositions[mv.id] = {x: item.p.x, y: item.p.y};
  if (layoutMode === 'free') {
   const isFin = v => v !== null && v !== undefined && v !== '' && typeof v !== 'boolean' && Number.isFinite(Number(v));
   const baseFx = isFin(item.node.fx) ? Number(item.node.fx) : item.p.x - freeShiftX;
   const baseFy = isFin(item.node.fy) ? Number(item.node.fy) : item.p.y - freeShiftY;
   ops.push({type: 'node.update', id: mv.id, fx: Math.round(baseFx + deltaX), fy: Math.round(baseFy + deltaY)});
  } else {
   ops.push({
    type: 'node.update',
    id: mv.id,
    dx: Math.max(-1200, Math.min(1200, Math.round((item.node.dx ?? 0) + deltaX))),
    dy: Math.max(-1200, Math.min(1200, Math.round((item.node.dy ?? 0) + deltaY)))
   });
  }
 }
 if (!ops.length) return false;

 if (typeof host.rt?.batch === 'function') {
  const res = await host.rt.batch(ops, {label});
  if (res?.ok === false) return false;
 } else {
  const undoEntries = ops.map(op => host.buildUndoEntry(op)).filter(Boolean);
  for (const op of ops) await host.op(op, {skipHistory: true});
  if (undoEntries.length) {
   host.history.push({
    label,
    undo: async () => {
     for (let i = undoEntries.length - 1; i >= 0; i--) await undoEntries[i].undo();
     return true;
    },
    redo: async () => {
     for (const entry of undoEntries) await entry.redo();
     return true;
    }
   });
  }
 }

 animateMindmapLayoutNodes(host, Object.keys(prevPositions), prevPositions);
 return true;
}

export function wireMindmapCanvasPointer(host, signal) {
 let drag = null;
 const listenerOpts = signal ? {signal} : undefined;
 host.canvasEl.addEventListener(
  'pointerdown',
  e => {
   if (e.button !== 0) return;
   const resizeHandle = e.target.closest('[data-mm-resize]');
   if (resizeHandle && host.canEdit) {
    const id = resizeHandle.dataset.mmResize;
    const nodeEl = resizeHandle.closest('[data-mm-id]');
    const node = host.doc?.nodes?.[id];
    if (!nodeEl || !node) return;
    host.selected = id;
    host.selectedIds = new Set([id]);
    startCornerResize({
     event: e,
     startW: Math.round(nodeEl.offsetWidth || node.w || 160),
     startH: Math.round(nodeEl.offsetHeight || node.h || 44),
     minW: 112,
     maxW: 560,
     minH: 36,
     maxH: 360,
     scale: host.view.scale || 1,
     onPreview: ({w, h}) => {
      nodeEl.classList.add('resizing', 'is-resized');
      nodeEl.style.width = `${w}px`;
      nodeEl.style.minHeight = `${h}px`;
      nodeEl.style.maxWidth = 'none';
     },
     onCommit: ({w, h, changed}) => {
      nodeEl.classList.remove('resizing');
      if (changed) host.op({type: 'node.update', id, w, h});
     }
    });
    return;
   }
   const nodeEl = e.target.closest('[data-mm-id]');
   if (nodeEl && (e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey) {
    if (e.target.closest('button, input, a[href]')) return;
    const selText = host.root?.getSelection?.()?.toString?.() || globalThis.getSelection?.()?.toString?.() || '';
    if (selText.trim()) return;
    e.preventDefault();
    e.stopPropagation();
    const id = nodeEl.dataset.mmId;
    const idsToCopy = host.selectedIds?.has?.(id) && host.selectedIds.size > 1 ? [...host.selectedIds] : [id];
    if (host.copySelectedNodes(null, {overrideIds: idsToCopy})) flashCopiedElement(nodeEl);
    return;
   }
   if (e.target.closest('button, input, .mm-node-edit, [contenteditable], .c-chip')) return;
   if (nodeEl && e.shiftKey) {
    e.preventDefault();
    e.stopPropagation();
    const id = nodeEl.dataset.mmId;
    host.selectedIds = toggleSelection(host.selectedIds, id, {additive: true});
    host.selected = id;
    host.render();
    return;
   }
   if (nodeEl && host.canEdit) {
    const id = nodeEl.dataset.mmId;
    const node = host.doc?.nodes?.[id];
    if (!node) return;
    const wasSelected = host.selected === id;
    host.selected = id;
    if (host.selectedIds.size <= 1 || !host.selectedIds.has(id)) host.selectedIds = new Set([id]);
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
    host.canvasEl.setPointerCapture?.(e.pointerId);
    return;
   }
   if (e.shiftKey) {
    const cRect = host.canvasEl.getBoundingClientRect();
    const sx = e.clientX - cRect.left;
    const sy = e.clientY - cRect.top;
    drag = {kind: 'lasso', sx, sy, cx: sx, cy: sy, moved: true};
    host.canvasEl.setPointerCapture?.(e.pointerId);
    return;
   }
   host.selectedIds = new Set(host.selected ? [host.selected] : []);
   drag = {kind: 'pan', sx: e.clientX, sy: e.clientY, vx: host.view.x, vy: host.view.y, moved: false};
   host.canvasEl.classList.add('panning');
   host.canvasEl.setPointerCapture?.(e.pointerId);
  },
  listenerOpts
 );

 host.canvasEl.addEventListener(
  'pointermove',
  e => {
   if (!drag) return;
   if (drag.kind === 'lasso') {
    const cRect = host.canvasEl.getBoundingClientRect();
    drag.cx = e.clientX - cRect.left;
    drag.cy = e.clientY - cRect.top;
    const r = normalizeRect(drag.sx, drag.sy, drag.cx, drag.cy);
    if (host.lassoEl) {
     host.lassoEl.hidden = false;
     host.lassoEl.style.cssText = `left:${r.left}px;top:${r.top + host.canvasEl.offsetTop}px;width:${r.width}px;height:${r.height}px;`;
    }
    const sc = host.view.scale || 1;
    const wRect = normalizeRect((r.left - host.view.x) / sc, (r.top - host.view.y) / sc, (r.right - host.view.x) / sc, (r.bottom - host.view.y) / sc);
    const items = Object.values(host._lastLayout?.positions || {}).map(p => ({id: p.id, x: p.x - 80, y: p.y - 22, w: 160, h: 44}));
    const hits = findIdsInRect(items, wRect);
    host.selectedIds = new Set(hits);
    if (hits.length) host.selected = hits[hits.length - 1];
    host.canvasEl.querySelectorAll('[data-mm-id]').forEach(el => {
     el.classList.toggle('selected', host.selectedIds.has(el.dataset.mmId) || host.selected === el.dataset.mmId);
    });
    host.renderBulkBar();
    return;
   }
   const rawDx = e.clientX - drag.sx;
   const rawDy = e.clientY - drag.sy;
   if (Math.hypot(rawDx, rawDy) > 3) drag.moved = true;
   if (!drag.moved) return;
   if (drag.kind === 'pan') {
    host.view.x = Math.round(drag.vx + rawDx);
    host.view.y = Math.round(drag.vy + rawDy);
    applyMindmapStageTransform(host);
    return;
   }
   const s = host.view.scale || 1;
   drag.dx = Math.round(drag.odx + rawDx / s);
   drag.dy = Math.round(drag.ody + rawDy / s);
   const nx = Math.round(drag.ox + rawDx / s);
   const ny = Math.round(drag.oy + rawDy / s);
   drag.nodeEl.classList.add('dragging');
   drag.nodeEl.style.left = `${nx}px`;
   drag.nodeEl.style.top = `${ny}px`;
   if (host._lastLayout) {
    const pos = host._lastLayout.positions;
    if (pos[drag.id]) {
     pos[drag.id] = {...pos[drag.id], x: nx, y: ny};
     host.canvasEl.querySelectorAll(`[data-edge-from="${drag.id}"], [data-edge-to="${drag.id}"]`).forEach(pathEl => {
      const a = pos[pathEl.dataset.edgeFrom];
      const b = pos[pathEl.dataset.edgeTo];
      if (a && b) pathEl.setAttribute('d', bezierPath(a, b, host.doc?.layoutMode || 'radial'));
     });
    }
   }
  },
  listenerOpts
 );

 const end = () => {
  if (!drag) return;
  const cur = drag;
  drag = null;
  if (host.lassoEl) host.lassoEl.hidden = true;
  host.canvasEl.classList.remove('panning');
  if (cur.kind === 'lasso') {
   host.render();
   return;
  }
  if (cur.kind === 'node') {
   cur.nodeEl.classList.remove('dragging');
   if (cur.moved && (cur.dx !== cur.odx || cur.dy !== cur.ody)) {
    if (host.doc?.layoutMode === 'free') {
     host.op({type: 'node.update', id: cur.id, fx: Math.round(parseFloat(cur.nodeEl.style.left) || 0), fy: Math.round(parseFloat(cur.nodeEl.style.top) || 0)});
    } else {
     host.op({type: 'node.update', id: cur.id, dx: cur.dx, dy: cur.dy});
    }
   } else if (!cur.moved) {
    const nowClick = Date.now();
    const isDbl = host._lastNodeClick && host._lastNodeClick.id === cur.id && nowClick - host._lastNodeClick.at < 360;
    if (isDbl) {
     host._lastNodeClick = null;
     clearTimeout(host._clickEditTimer);
     clearTimeout(host._dblResetTimer);
     host._justDblClicked = true;
     host._dblResetTimer = setTimeout(() => {
      host._justDblClicked = false;
     }, 380);
     centerMindmapOnNode(host, cur.id);
    } else {
     host._lastNodeClick = {id: cur.id, at: nowClick};
     if (cur.wasSelected && cur.clickedText) {
      clearTimeout(host._clickEditTimer);
      host._clickEditTimer = setTimeout(() => {
       if (!host.editingId && !host._justDblClicked) host.startEdit(cur.id);
       host._justDblClicked = false;
      }, 260);
     } else {
      host.render();
      host.canvasEl?.focus();
     }
    }
   }
  }
 };

 host.canvasEl.addEventListener(
  'pointerover',
  e => {
   const nextHover = e.target.closest?.('[data-mm-id]')?.dataset?.mmId || null;
   if (nextHover !== host.hoveredId) {
    host.hoveredId = nextHover;
    updateMindmapSubtreeHover(host);
   }
  },
  listenerOpts
 );
 host.canvasEl.addEventListener(
  'pointerleave',
  () => {
   if (host.hoveredId) {
    host.hoveredId = null;
    updateMindmapSubtreeHover(host);
   }
  },
  listenerOpts
 );
 host.canvasEl.addEventListener('pointerup', end, listenerOpts);
 host.canvasEl.addEventListener('pointercancel', end, listenerOpts);
 host.canvasEl.addEventListener(
  'wheel',
  e => {
   e.preventDefault();
   const rect = host.canvasEl.getBoundingClientRect();
   const factor = Math.exp(-e.deltaY * 0.0014);
   const nextScale = Math.max(0.35, Math.min(2.2, host.view.scale * factor));
   const mx = e.clientX - rect.left;
   const my = e.clientY - rect.top;
   const ratio = nextScale / host.view.scale;
   host.view.x = Math.round(mx - (mx - host.view.x) * ratio);
   host.view.y = Math.round(my - (my - host.view.y) * ratio);
   host.view.scale = nextScale;
   applyMindmapStageTransform(host);
  },
  {passive: false, ...(signal ? {signal} : {})}
 );
}
