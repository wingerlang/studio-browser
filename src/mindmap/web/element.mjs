// Webbkomponent <emergens-mindmap>: Studio | Mind — radiell/organisk/träd-mindmap med live-förflyttningar, färgpalett, instant redigering, pan/zoom, Facilitera & Rapport.

import {connectRealtime} from '../../realtime/client.mjs';
import {openContextMenu} from '../../suite/contextMenu.mjs';
import {docToTransferItems, mindToBoardState} from '../../suite/convert.mjs';
import {openShareQrModal, resolveShareInfo} from '../../suite/share.mjs';
import {formatTimerMs, renderSurfaceBackdrop, renderWatermarkMarkup, SUITE_THEMES} from '../../suite/tokens.mjs';
import {
 applyMindmapOp,
 applyMindmapPatch,
 canEditMindmap,
 createMindmapState,
 getMindmapPermissions,
 layoutMindmap,
 MINDMAP_COLORS,
 MINDMAP_DETAIL_MODES,
 MINDMAP_LAYOUTS,
 toLiveBoardItems
} from '../model.mjs';
import {buildMindmapReport, mindmapToHtml, mindmapToMarkdown} from '../report.mjs';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]);
const LAYOUT_LABELS = {radial: 'Radiell', bilateral: 'Organisk', tree: 'Träd ↔', 'tree-v': 'Träd ↕', free: 'Fri'};
const DETAIL_LABELS = {compact: 'Kompakt', rich: 'Detaljer', facilitator: 'Talarstöd'};

function bezierPath(a, b, layoutMode = 'radial') {
 const x1 = a.x;
 const y1 = a.y;
 const x2 = b.x;
 const y2 = b.y;
 const dx = Math.abs(x2 - x1);
 const dy = Math.abs(y2 - y1);
 if (layoutMode === 'tree-v' || dy > dx) {
  const cy = Math.round((y1 + y2) / 2);
  return `M${x1} ${y1} C${x1} ${cy} ${x2} ${cy} ${x2} ${y2}`;
 }
 const cx = Math.round((x1 + x2) / 2);
 return `M${x1} ${y1} C${cx} ${y1} ${cx} ${y2} ${x2} ${y2}`;
}

export class EmergensMindmap extends HTMLElement {
 constructor() {
  super();
  this.root = this.attachShadow({mode: 'open'});
  this.doc = null;
  this.me = null;
  this.selected = 'root';
  this.hoveredId = null;
  this.editingId = null;
  this.inspectId = null;
  this.localDetailMode = null;
  this.recolorBranch = false;
  this.rt = null;
  this.view = {x: 0, y: 0, scale: 1};
  this.centeredOnce = false;
  this.modalKind = null; // null | 'facilitate' | 'report' | 'inspect'
  this.reportTab = 'html';
  this.timerInterval = null;
  this._onKeyDown = e => this.handleKeyDown(e);
 }

 static get observedAttributes() {
  return ['mode', 'room', 'theme', 'surface'];
 }

 attributeChangedCallback(name, _oldVal, newVal) {
  if (name === 'surface' && this.root) {
   const host = this.root.querySelector('.mm-surface-host');
   if (host) host.innerHTML = renderSurfaceBackdrop(newVal || 'nebula');
  }
  this.render();
 }

 get server() {
  return (this.getAttribute('server') || location.origin).replace(/\/$/, '');
 }

 get roomId() {
  return this.getAttribute('room') || '';
 }

 get mode() {
  return this.getAttribute('mode') || 'full';
 }

 get isAdmin() {
  return this.me?.role === 'admin';
 }

 get canEdit() {
  return canEditMindmap(this.doc, this.me);
 }

 get perms() {
  return getMindmapPermissions(this.doc);
 }

 connectedCallback() {
  // Inline critical CSS eliminates FOUC while mindmap.css & suite.css load
  this.root.innerHTML = `<style>:host{display:block;width:100%;height:100%;background:#070b18;color:#f8fafc}.mm{opacity:0;transition:opacity .15s ease;width:100%;height:100%}</style>
<link rel="stylesheet" data-mm-css="suite" href="${new URL('../../suite/suite.css', import.meta.url)}">
<link rel="stylesheet" data-mm-css="main" href="${new URL('./mindmap.css', import.meta.url)}">
<div class="mm" data-mode="${esc(this.mode)}">
 <div class="mm-backdrop"><div class="mm-orb a"></div><div class="mm-orb b"></div></div>
 <div class="mm-surface-host">${renderSurfaceBackdrop(this.getAttribute('surface') || 'nebula')}</div>
 <div class="suite-watermark" aria-hidden="true" hidden></div>
 <header class="mm-bar"></header>
 <div class="mm-canvas" tabindex="0" aria-label="Tankekarta. Piltangenter navigerar, Enter redigerar text, Tab skapar undergren, Dubbelklick centrerar."></div>
 <div class="mm-zoom-bar"></div>
 <footer class="mm-foot"></footer>
 <div class="mm-modal-host"></div>
</div>`;

  this.wrapEl = this.root.querySelector('.mm');
  const markReady = () => this.wrapEl?.classList.add('ready');
  const mainCss = this.root.querySelector('link[data-mm-css="main"]');
  mainCss?.addEventListener('load', markReady);
  setTimeout(markReady, 180);

  if (this.getAttribute('theme')) this.wrapEl.dataset.theme = this.getAttribute('theme');
  this.wrapEl.addEventListener('dblclick', e => e.stopPropagation());
  this.wrapEl.addEventListener('keydown', e => {
   if (e.target.closest?.('input, textarea, select') || this.mode === 'card') {
    e.stopPropagation();
   }
  });
  this.wmEl = this.root.querySelector('.suite-watermark');
  this.barEl = this.root.querySelector('.mm-bar');
  this.canvasEl = this.root.querySelector('.mm-canvas');
  this.zoomBarEl = this.root.querySelector('.mm-zoom-bar');
  this.footEl = this.root.querySelector('.mm-foot');
  this.modalHostEl = this.root.querySelector('.mm-modal-host');

  globalThis.addEventListener('keydown', this._onKeyDown, true);
  this.timerInterval = setInterval(() => this.updateTimerChip(), 1000);

  this.canvasEl.addEventListener('keydown', e => {
   if (e.target.closest('input, textarea')) return;
   const cur = this.doc?.nodes?.[this.selected];
   if (!cur) return;
   e.stopPropagation();
   if (e.key === 'Tab') {
    e.preventDefault();
    if (e.shiftKey) {
     if (cur.parentId && this.doc.nodes[cur.parentId]) {
      this.selected = cur.parentId;
      this.render();
      this.canvasEl?.focus();
     }
     return;
    }
    this.addNode(cur.id, {dir: 'right'});
   } else if (e.key === 'Enter') {
    e.preventDefault();
    this.startEdit(cur.id);
   } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown' || e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    e.preventDefault();
    this.navigateByArrow(e.key);
   } else if (e.key === 'Delete' || e.key === 'Backspace') {
    if (cur.id !== this.doc.rootId) {
     e.preventDefault();
     this.op({type: 'node.delete', id: cur.id});
     this.selected = cur.parentId || this.doc.rootId;
     this.canvasEl?.focus();
    }
   } else if (e.key === ' ') {
    e.preventDefault();
    this.startEdit(cur.id);
   } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey && this.canEdit) {
    e.preventDefault();
    this.startEdit(cur.id, e.key);
   }
  });

  this.wireCanvasPointer();

  if (this.roomId && !this.rt) this.connect();
  else if (!this.doc) {
   this.doc = createMindmapState({title: this.getAttribute('title') || 'Tankekarta'});
   this.me = {id: 'local', name: 'Facilitator', role: 'admin'};
   this.render();
  }
 }

 disconnectedCallback() {
  globalThis.removeEventListener('keydown', this._onKeyDown, true);
  clearInterval(this.timerInterval);
  this.rt?.close();
  this.rt = null;
 }

 handleKeyDown(e) {
  if (e.key === 'Escape' && this.modalKind) {
   e.preventDefault();
   e.stopPropagation();
   this.modalKind = null;
   this.renderModal();
  }
 }

 setState(doc, me = {id: 'local', name: 'Facilitator', role: 'admin'}) {
  this.doc = doc;
  this.me = me;
  this.render();
 }

 async connect() {
  const wsBase = this.server.replace(/^http/, 'ws');
  const ticket = this.getAttribute('ticket') || undefined;
  const adminKey = this.getAttribute('admin-key') || localStorage.getItem(`emergens.board.admin.${this.roomId}`) || undefined;
  const name = this.getAttribute('name') || localStorage.getItem('emergens.board.name') || 'Deltagare';
  const rt = connectRealtime({
   url: `${wsBase}/ws`,
   room: this.roomId,
   hello: {ticket, adminKey, name},
   reducer: {apply: (doc, op, me) => applyMindmapOp(doc, op, me), patch: applyMindmapPatch}
  });
  this.rt = rt;
  rt.on('welcome', (msg, initialDoc) => {
   this.me = msg?.me ?? rt.me;
   this.doc = initialDoc ?? msg?.doc ?? this.doc;
   this.render();
  });
  rt.on('doc', doc => {
   this.doc = doc;
   this.render();
   this.dispatchEvent(new CustomEvent('studio-activity', {bubbles: true, composed: true, detail: {source: 'mindmap', room: this.roomId}}));
   this.dispatchEvent(new CustomEvent('studio-source-updated', {bubbles: true, composed: true, detail: {tool: 'mindmap', roomId: this.roomId, doc: this.doc}}));
  });
 }

 async op(operation) {
  this.dispatchEvent(new CustomEvent('studio-activity', {bubbles: true, composed: true, detail: {source: 'mindmap', room: this.roomId, op: operation?.type}}));
  if (this.rt) return this.rt.op(operation);
  const res = applyMindmapOp(this.doc, operation, this.me);
  if (res.ok) {
   this.doc = res.state;
   this.render();
   this.dispatchEvent(new CustomEvent('studio-source-updated', {bubbles: true, composed: true, detail: {tool: 'mindmap', roomId: this.roomId, doc: this.doc}}));
  }
  return res;
 }

 collectSubtreeItems(nodeId = null) {
  if (!this.doc) return [];
  if (!nodeId || nodeId === this.doc.rootId) {
   return docToTransferItems('mindmap', this.doc).map(it => ({...it, sourceTool: 'mindmap', sourceRoomId: this.roomId}));
  }
  const nodes = this.doc.nodes || {};
  const rootNode = nodes[nodeId];
  if (!rootNode) return [];
  const children = Object.values(nodes)
   .filter(n => n.parentId === nodeId)
   .map(n => n.text)
   .filter(Boolean);
  const items = children.length
   ? [
      {
       kind: 'bullets',
       title: rootNode.text,
       items: children,
       color: rootNode.color,
       sourceTool: 'mindmap',
       sourceRoomId: this.roomId,
       sourceEntityId: rootNode.id
      }
     ]
   : [
      {
       kind: 'note',
       title: rootNode.text,
       text: rootNode.text,
       color: rootNode.color,
       sourceTool: 'mindmap',
       sourceRoomId: this.roomId,
       sourceEntityId: rootNode.id
      }
     ];
  return items;
 }

 sendToTarget(targetTool, mode = 'copy', nodeId = null) {
  const items = this.collectSubtreeItems(nodeId);
  if (!items.length) return;
  this.dispatchEvent(
   new CustomEvent('studio-transfer', {
    bubbles: true,
    composed: true,
    detail: {sourceTool: 'mindmap', sourceRoomId: this.roomId, sourceTitle: this.doc?.title || 'Mindmap', targetTool, mode, items}
   })
  );
 }

 openMindmapQrModal() {
  const {joinUrl, code} = resolveShareInfo({
   roomId: this.roomId,
   tool: 'mindmap',
   server: this.server,
   shareUrl: this.getAttribute('share-url') || '',
   code: this.getAttribute('room-code') || ''
  });
  openShareQrModal(this.modalHostEl || this.root, {
   title: 'Dela & QR · Studio | Mind',
   joinUrl,
   code,
   extraHtml: '<p style="margin:0 0 8px;color:#94a3b8;font-size:12.5px">Skanna QR-koden eller skicka länken för att samarbeta i tankekartan.</p>'
  });
 }

 openNodeContextMenu(x, y, nodeId = null) {
  const node = nodeId ? this.doc?.nodes?.[nodeId] : null;
  const label = node ? `Gren: ${node.text}` : 'Hela tankekartan';
  openContextMenu(this.root, {
   x,
   y,
   title: label,
   items: [
    {header: 'Skicka till Studio-flik'},
    {label: 'Board (kopia)', onSelect: () => this.sendToTarget('whiteboard', 'copy', nodeId)},
    {label: 'Board (live-länk)', hint: 'live', onSelect: () => this.sendToTarget('whiteboard', 'live', nodeId)},
    {label: 'Anteckningar (kopia)', onSelect: () => this.sendToTarget('notes', 'copy', nodeId)},
    {label: 'Anteckningar (live-länk)', hint: 'live', onSelect: () => this.sendToTarget('notes', 'live', nodeId)},
    {label: 'Deck (slides)', onSelect: () => this.sendToTarget('deck', 'copy', nodeId)},
    {label: 'Pulse (ord)', onSelect: () => this.sendToTarget('pulse', 'copy', nodeId)}
   ]
  });
 }

 addNode(anchorId, {dir = 'right'} = {}) {
  if (!this.canEdit || !this.doc) return;
  const anchor = this.doc.nodes?.[anchorId] || this.doc.nodes?.[this.doc.rootId];
  if (!anchor) return;
  const id = `mm_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
  const isSiblingDir = dir === 'up' || dir === 'down';
  const parentId = isSiblingDir && anchor.parentId && this.doc.nodes[anchor.parentId] ? anchor.parentId : anchor.id;
  const op = {
   type: 'node.add',
   id,
   parentId,
   text: 'Ny idé',
   ...(isSiblingDir && anchor.parentId ? {insertDir: dir, anchorId: anchor.id} : {})
  };
  if (this.doc.layoutMode === 'free' && this._lastLayout?.positions?.[anchor.id]) {
   const ap = this._lastLayout.positions[anchor.id];
   op.fx = dir === 'right' ? Math.round(ap.x + 230) : Math.round(ap.x);
   op.fy = dir === 'up' ? Math.round(ap.y - 95) : dir === 'down' ? Math.round(ap.y + 95) : Math.round(ap.y);
  }
  const res = applyMindmapOp(this.doc, op, this.me || {id: 'local', name: 'Facilitator', role: 'admin'});
  if (!res?.ok) return;
  this.doc = res.state;
  this.selected = id;
  this.editingId = null;
  this.render();
  this.startEdit(id);
  if (this.rt) {
   void this.rt.op(op);
  }
 }

 startEdit(id, initialChar = null) {
  if (!this.canEdit) return;
  const nodeEl = this.canvasEl.querySelector(`[data-mm-id="${id}"]`);
  const node = this.doc?.nodes?.[id];
  if (!nodeEl || !node) return;
  this.editingId = id;
  const span = nodeEl.querySelector('.mm-node-text');
  if (!span) return;
  const inp = document.createElement('input');
  inp.className = 'mm-node-edit';
  inp.value = initialChar !== null ? initialChar : node.text;
  inp.maxLength = 240;
  span.replaceWith(inp);
  inp.focus();
  if (initialChar !== null) {
   inp.setSelectionRange(inp.value.length, inp.value.length);
  } else {
   inp.select();
  }
  const commit = save => {
   if (this.editingId !== id) return;
   this.editingId = null;
   const next = inp.value.trim();
   if (save && next && next !== node.text) {
    this.op({type: 'node.update', id, text: next});
   } else {
    this.render();
   }
   this.canvasEl?.focus();
  };
  inp.addEventListener('keydown', e => {
   e.stopPropagation();
   if (e.key === 'Enter') {
    e.preventDefault();
    commit(true);
   } else if (e.key === 'Escape') {
    e.preventDefault();
    commit(false);
   } else if (e.key === 'Tab') {
    e.preventDefault();
    const curId = id;
    commit(true);
    if (!e.shiftKey) {
     requestAnimationFrame(() => this.addNode(curId, {dir: 'right'}));
    }
   }
  });
  inp.addEventListener('blur', () => commit(true));
 }

 navigateByArrow(key) {
  const positions = this._lastLayout?.positions;
  const curPos = positions?.[this.selected];
  if (!positions || !curPos) return;
  const vec = key === 'ArrowRight' ? {x: 1, y: 0} : key === 'ArrowLeft' ? {x: -1, y: 0} : key === 'ArrowDown' ? {x: 0, y: 1} : {x: 0, y: -1};
  let best = null;
  let bestScore = Infinity;
  for (const cand of Object.values(positions)) {
   if (cand.id === this.selected) continue;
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
   const curNode = this.doc?.nodes?.[this.selected];
   if ((key === 'ArrowLeft' || key === 'ArrowUp') && curNode?.parentId && positions[curNode.parentId]) {
    best = curNode.parentId;
   } else if (key === 'ArrowRight' || key === 'ArrowDown') {
    const firstChild = Object.values(this.doc?.nodes || {}).find(n => n.parentId === this.selected && positions[n.id]);
    if (firstChild) best = firstChild.id;
   }
  }
  if (best) {
   this.selected = best;
   this.render();
   this.canvasEl?.focus();
  }
 }

 exportToBoard() {
  if (!this.doc) return;
  const items = toLiveBoardItems(this.doc, this.selected !== this.doc.rootId ? this.selected : null, 8);
  this.dispatchEvent(new CustomEvent('tool-export-items', {bubbles: true, composed: true, detail: {source: 'mindmap', title: this.doc.title, items}}));
 }

 convertToBoard() {
  if (!this.doc) return;
  const boardState = mindToBoardState(this.doc, {actor: this.me || {id: 'sys', name: 'Studio'}});
  if (this.onConvertToBoard) {
   this.onConvertToBoard(boardState);
   return;
  }
  this.dispatchEvent(new CustomEvent('tool-convert-board', {bubbles: true, composed: true, detail: {source: 'mindmap', state: boardState}}));
 }

 fitStage(layout, animate = false) {
  const rect = this.canvasEl?.getBoundingClientRect();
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
  const maxScale = this.mode === 'card' ? 0.92 : 1.05;
  const scale = Math.max(0.24, Math.min(maxScale, Math.min(rect.width / boxW, rect.height / boxH)));
  const midX = (minX + maxX) / 2;
  const midY = (minY + maxY) / 2;
  this.view = {
   x: Math.round(rect.width / 2 - midX * scale),
   y: Math.round(rect.height / 2 - midY * scale),
   scale
  };
  this.applyStageTransform(animate);
 }

 centerStage(layout) {
  this.fitStage(layout);
 }

 centerOnNode(id) {
  const rect = this.canvasEl?.getBoundingClientRect();
  const pos = this._lastLayout?.positions?.[id];
  if (!rect || !rect.width || !rect.height || !pos) return;
  this.selected = id;
  const nextScale = Math.max(this.view.scale, 1);
  this.view = {
   x: Math.round(rect.width / 2 - pos.x * nextScale),
   y: Math.round(rect.height / 2 - pos.y * nextScale),
   scale: nextScale
  };
  this.applyStageTransform(true);
  this.canvasEl?.querySelectorAll('[data-mm-id]').forEach(el => {
   el.classList.toggle('selected', el.dataset.mmId === id);
  });
 }

 applyStageTransform(animate = false) {
  const stage = this.canvasEl?.querySelector('.mm-stage');
  if (stage) {
   if (animate) {
    stage.style.transition = 'transform 0.24s cubic-bezier(0.2, 0.8, 0.2, 1)';
    setTimeout(() => {
     if (stage.isConnected) stage.style.transition = '';
    }, 260);
   } else {
    stage.style.transition = '';
   }
   stage.style.transform = `translate(${this.view.x}px, ${this.view.y}px) scale(${this.view.scale})`;
  }
  const pct = this.zoomBarEl?.querySelector('[data-mm-zoom-label]');
  if (pct) pct.textContent = `${Math.round(this.view.scale * 100)}%`;
 }

 wireCanvasPointer() {
  let drag = null;
  this.canvasEl.addEventListener('pointerdown', e => {
   if (e.button !== 0) return;
   if (e.target.closest('button, input')) return;
   const nodeEl = e.target.closest('[data-mm-id]');
   if (nodeEl && this.canEdit) {
    const id = nodeEl.dataset.mmId;
    const node = this.doc?.nodes?.[id];
    if (!node) return;
    const wasSelected = this.selected === id;
    this.selected = id;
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
    this.canvasEl.setPointerCapture?.(e.pointerId);
    return;
   }
   drag = {kind: 'pan', sx: e.clientX, sy: e.clientY, vx: this.view.x, vy: this.view.y, moved: false};
   this.canvasEl.classList.add('panning');
   this.canvasEl.setPointerCapture?.(e.pointerId);
  });

  this.canvasEl.addEventListener('pointermove', e => {
   if (!drag) return;
   const rawDx = e.clientX - drag.sx;
   const rawDy = e.clientY - drag.sy;
   if (Math.hypot(rawDx, rawDy) > 3) drag.moved = true;
   if (!drag.moved) return;
   if (drag.kind === 'pan') {
    this.view.x = Math.round(drag.vx + rawDx);
    this.view.y = Math.round(drag.vy + rawDy);
    this.applyStageTransform();
    return;
   }
   const s = this.view.scale || 1;
   drag.dx = Math.round(drag.odx + rawDx / s);
   drag.dy = Math.round(drag.ody + rawDy / s);
   const nx = Math.round(drag.ox + rawDx / s);
   const ny = Math.round(drag.oy + rawDy / s);
   drag.nodeEl.classList.add('dragging');
   drag.nodeEl.style.left = `${nx}px`;
   drag.nodeEl.style.top = `${ny}px`;
   // Update connected SVG Bezier edges live at 60fps
   if (this._lastLayout) {
    const pos = this._lastLayout.positions;
    if (pos[drag.id]) {
     pos[drag.id] = {...pos[drag.id], x: nx, y: ny};
     this.canvasEl.querySelectorAll(`[data-edge-from="${drag.id}"], [data-edge-to="${drag.id}"]`).forEach(pathEl => {
      const a = pos[pathEl.dataset.edgeFrom];
      const b = pos[pathEl.dataset.edgeTo];
      if (a && b) pathEl.setAttribute('d', bezierPath(a, b, this.doc?.layoutMode || 'radial'));
     });
    }
   }
  });

  const end = () => {
   if (!drag) return;
   const cur = drag;
   drag = null;
   this.canvasEl.classList.remove('panning');
   if (cur.kind === 'node') {
    cur.nodeEl.classList.remove('dragging');
    if (cur.moved && (cur.dx !== cur.odx || cur.dy !== cur.ody)) {
     if (this.doc?.layoutMode === 'free') {
      const nx = Math.round(parseFloat(cur.nodeEl.style.left) || 0);
      const ny = Math.round(parseFloat(cur.nodeEl.style.top) || 0);
      this.op({type: 'node.update', id: cur.id, fx: nx, fy: ny});
     } else {
      this.op({type: 'node.update', id: cur.id, dx: cur.dx, dy: cur.dy});
     }
    } else if (!cur.moved) {
     const nowClick = Date.now();
     const isDbl = this._lastNodeClick && this._lastNodeClick.id === cur.id && nowClick - this._lastNodeClick.at < 360;
     if (isDbl) {
      this._lastNodeClick = null;
      clearTimeout(this._clickEditTimer);
      clearTimeout(this._dblResetTimer);
      this._justDblClicked = true;
      this._dblResetTimer = setTimeout(() => {
       this._justDblClicked = false;
      }, 380);
      this.centerOnNode(cur.id);
     } else {
      this._lastNodeClick = {id: cur.id, at: nowClick};
      if (cur.wasSelected && cur.clickedText) {
       clearTimeout(this._clickEditTimer);
       this._clickEditTimer = setTimeout(() => {
        if (!this.editingId && !this._justDblClicked) this.startEdit(cur.id);
        this._justDblClicked = false;
       }, 260);
      } else {
       this.render();
       this.canvasEl?.focus();
      }
     }
    }
   }
  };
  this.canvasEl.addEventListener('pointerover', e => {
   const nodeEl = e.target.closest?.('[data-mm-id]');
   const nextHover = nodeEl?.dataset?.mmId || null;
   if (nextHover !== this.hoveredId) {
    this.hoveredId = nextHover;
    this.updateSubtreeHoverHighlight();
   }
  });
  this.canvasEl.addEventListener('pointerleave', () => {
   if (this.hoveredId) {
    this.hoveredId = null;
    this.updateSubtreeHoverHighlight();
   }
  });

  this.canvasEl.addEventListener('pointerup', end);
  this.canvasEl.addEventListener('pointercancel', end);

  this.canvasEl.addEventListener(
   'wheel',
   e => {
    e.preventDefault();
    const rect = this.canvasEl.getBoundingClientRect();
    const factor = Math.exp(-e.deltaY * 0.0014);
    const nextScale = Math.max(0.35, Math.min(2.2, this.view.scale * factor));
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const ratio = nextScale / this.view.scale;
    this.view.x = Math.round(mx - (mx - this.view.x) * ratio);
    this.view.y = Math.round(my - (my - this.view.y) * ratio);
    this.view.scale = nextScale;
    this.applyStageTransform();
   },
   {passive: false}
  );
 }

 updateSubtreeHoverHighlight() {
  if (!this.canvasEl || !this.doc?.nodes) return;
  const depths = new Map();
  if (this.hoveredId && this.doc.nodes[this.hoveredId]) {
   const queue = [[this.hoveredId, 0]];
   depths.set(this.hoveredId, 0);
   while (queue.length > 0) {
    const [curId, d] = queue.shift();
    for (const n of Object.values(this.doc.nodes)) {
     if (n.parentId === curId && !depths.has(n.id)) {
      depths.set(n.id, d + 1);
      queue.push([n.id, d + 1]);
     }
    }
   }
  }
  this.canvasEl.querySelectorAll('[data-mm-id]').forEach(el => {
   const id = el.dataset.mmId;
   const d = depths.get(id);
   if (d !== undefined) {
    el.style.setProperty('--mm-pulse-delay', `${d * 75}ms`);
    el.classList.toggle('mm-hover-root', d === 0);
    el.classList.add('mm-branch-hover');
   } else {
    el.classList.remove('mm-branch-hover', 'mm-hover-root');
    el.style.removeProperty('--mm-pulse-delay');
   }
  });
  this.canvasEl.querySelectorAll('[data-edge-to]').forEach(pathEl => {
   const toId = pathEl.dataset.edgeTo;
   const fromId = pathEl.dataset.edgeFrom;
   const d = depths.get(toId);
   if (d !== undefined && depths.has(fromId)) {
    pathEl.style.setProperty('--mm-pulse-delay', `${Math.max(0, (d - 1) * 75)}ms`);
    pathEl.classList.add('mm-edge-pulse');
   } else {
    pathEl.classList.remove('mm-edge-pulse');
    pathEl.style.removeProperty('--mm-pulse-delay');
   }
  });
 }

 updateTimerChip() {
  const chip = this.barEl?.querySelector('[data-mm-timer]');
  if (!chip || !this.doc) return;
  if (!this.doc.timer?.endsAt) {
   chip.hidden = true;
   return;
  }
  const left = Math.max(0, this.doc.timer.endsAt - Date.now());
  chip.hidden = false;
  chip.textContent = left > 0 ? `⏱ ${formatTimerMs(left)}` : '⏱ Tiden är ute!';
 }

 renderModal() {
  if (!this.modalHostEl) return;
  if (!this.modalKind || !this.doc) {
   this.modalHostEl.innerHTML = '';
   return;
  }
  if (this.modalKind === 'report') {
   const rep = buildMindmapReport(this.doc);
   const md = mindmapToMarkdown(rep);
   const html = mindmapToHtml(rep);
   this.modalHostEl.innerHTML = `<div class="mm-modal-bg"><div class="mm-modal" role="dialog" aria-label="Rapport & Export">
    <div class="mm-modal-head"><strong>Rapport &amp; Export</strong><button type="button" class="mm-btn sm" data-mm-mclose>Stäng (Esc)</button></div>
    <div class="mm-row"><button type="button" class="mm-btn sm ${this.reportTab === 'html' ? 'primary' : ''}" data-mm-rtab="html">HTML</button><button type="button" class="mm-btn sm ${this.reportTab === 'md' ? 'primary' : ''}" data-mm-rtab="md">Markdown</button></div>
    ${this.reportTab === 'html' ? `<iframe class="mm-rep-frame" srcdoc="${esc(html)}"></iframe>` : `<pre class="mm-rep-pre">${esc(md)}</pre>`}
    <div class="mm-row"><button type="button" class="mm-btn sm" data-mm-rcopy>Kopiera Markdown</button><button type="button" class="mm-btn sm primary" data-mm-rdl>Ladda ner HTML</button></div>
   </div></div>`;
   this.modalHostEl.querySelector('[data-mm-mclose]')?.addEventListener('click', () => {
    this.modalKind = null;
    this.renderModal();
   });
   this.modalHostEl.querySelectorAll('[data-mm-rtab]').forEach(b =>
    b.addEventListener('click', () => {
     this.reportTab = b.dataset.mmRtab;
     this.renderModal();
    })
   );
   this.modalHostEl.querySelector('[data-mm-rcopy]')?.addEventListener('click', () => navigator.clipboard?.writeText?.(md));
   this.modalHostEl.querySelector('[data-mm-rdl]')?.addEventListener('click', () => {
    const blob = new Blob([html], {type: 'text/html;charset=utf-8'});
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${this.doc.title || 'mindmap'}.html`;
    a.click();
    URL.revokeObjectURL(a.href);
   });
   return;
  }
  if (this.modalKind === 'facilitate' && this.isAdmin) {
   const p = this.perms;
   const wm = this.doc.watermark ?? {preset: 'none', text: ''};
   this.modalHostEl.innerHTML = `<div class="mm-modal-bg"><div class="mm-modal" role="dialog" aria-label="Facilitera · Studio | Mind">
    <div class="mm-modal-head"><strong>Facilitera · Studio | Mind</strong><button type="button" class="mm-btn sm" data-mm-mclose>Stäng (Esc)</button></div>
    <div class="mm-field">Live-läge &amp; Behörigheter
     <div class="mm-row">
      <button type="button" class="mm-btn sm ${p.editMode === 'collab' ? 'primary' : ''}" data-mm-perm="collab">Live-läge (alla redigerar &amp; drar)</button>
      <button type="button" class="mm-btn sm ${p.editMode === 'admin' ? 'primary' : ''}" data-mm-perm="admin">Endast facilitator</button>
      <button type="button" class="mm-btn sm ${p.allowVotes ? 'primary' : ''}" data-mm-votes="${p.allowVotes ? '0' : '1'}">Röstning: ${p.allowVotes ? 'På' : 'Av'}</button>
     </div>
    </div>
    <div class="mm-field">Tema
     <div class="mm-row">${SUITE_THEMES.map(t => `<button type="button" class="mm-btn sm ${(this.doc.theme || 'aurora') === t.id ? 'primary' : ''}" data-mm-theme="${t.id}">${esc(t.label)}</button>`).join('')}</div>
    </div>
    <div class="mm-field">Timer
     <div class="mm-row"><button type="button" class="mm-btn sm" data-mm-timer-set="60000">⏱ 1 min</button><button type="button" class="mm-btn sm" data-mm-timer-set="180000">⏱ 3 min</button><button type="button" class="mm-btn sm" data-mm-timer-set="300000">⏱ 5 min</button><button type="button" class="mm-btn sm" data-mm-timer-set="0">Stoppa</button></div>
    </div>
    <div class="mm-field">Vattenmärke
     <div class="mm-row"><button type="button" class="mm-btn sm ${wm.preset === 'none' ? 'primary' : ''}" data-mm-wm="none">Inget</button><button type="button" class="mm-btn sm ${wm.preset === 'consid' ? 'primary' : ''}" data-mm-wm="consid">Consid-logotyp</button><input type="text" data-mm-wm-text value="${esc(wm.text || '')}" placeholder="Valfri text…" style="flex:1;padding:6px 10px;border-radius:8px;border:1px solid rgba(148,163,184,.3);background:rgba(15,23,42,.9);color:#fff"><button type="button" class="mm-btn sm primary" data-mm-wm="save">Spara</button></div>
    </div>
   </div></div>`;
   this.modalHostEl.querySelector('[data-mm-mclose]')?.addEventListener('click', () => {
    this.modalKind = null;
    this.renderModal();
   });
   this.modalHostEl
    .querySelectorAll('[data-mm-perm]')
    .forEach(b => b.addEventListener('click', () => this.op({type: 'mindmap.settings', permissions: {editMode: b.dataset.mmPerm}})));
   this.modalHostEl
    .querySelector('[data-mm-votes]')
    ?.addEventListener('click', e => this.op({type: 'mindmap.settings', permissions: {allowVotes: e.currentTarget.dataset.mmVotes === '1'}}));
   this.modalHostEl
    .querySelectorAll('[data-mm-theme]')
    .forEach(b => b.addEventListener('click', () => this.op({type: 'mindmap.settings', theme: b.dataset.mmTheme})));
   this.modalHostEl.querySelectorAll('[data-mm-timer-set]').forEach(b =>
    b.addEventListener('click', () => {
     const ms = Number(b.dataset.mmTimerSet);
     this.op({type: 'mindmap.settings', timer: ms > 0 ? {endsAt: Date.now() + ms, durationMs: ms} : null});
    })
   );
   this.modalHostEl.querySelectorAll('[data-mm-wm]').forEach(b =>
    b.addEventListener('click', () => {
     const act = b.dataset.mmWm;
     if (act === 'none') return this.op({type: 'mindmap.settings', watermark: null});
     if (act === 'consid') return this.op({type: 'mindmap.settings', watermark: {preset: 'consid', text: '', style: 'center', opacity: 0.08}});
     const text = this.modalHostEl.querySelector('[data-mm-wm-text]')?.value?.trim() || '';
     this.op({type: 'mindmap.settings', watermark: text ? {preset: 'custom', text, style: 'center', opacity: 0.08} : null});
    })
   );
  }
  if (this.modalKind === 'inspect') {
   const n = this.doc.nodes[this.inspectId];
   if (!n) {
    this.modalKind = null;
    this.modalHostEl.innerHTML = '';
    return;
   }
   this.modalHostEl.innerHTML = `<div class="mm-modal-bg"><form class="mm-modal" data-mm-inspect-form role="dialog" aria-label="Nod-detaljer">
     <div class="mm-modal-head"><strong>Nod-detaljer</strong><button type="button" class="mm-btn sm" data-mm-mclose>Stäng (Esc)</button></div>
     <div class="mm-field">Rubrik
      <input type="text" name="text" value="${esc(n.text || '')}" maxlength="240" required style="padding:7px 9px;border-radius:2px;border:1px solid var(--line-strong);background:var(--bg);color:var(--ink);font:inherit">
     </div>
     <div class="mm-field">Utförlig beskrivning (syns i läget Detaljer)
      <textarea name="description" rows="3" maxlength="1200" placeholder="Fördjupande text, kontext eller kriterier…" style="padding:7px 9px;border-radius:2px;border:1px solid var(--line-strong);background:var(--bg);color:var(--ink);font:inherit;resize:vertical">${esc(n.description || '')}</textarea>
     </div>
     <div class="mm-field">Dolda kommentarer / talarstöd (syns i läget Talarstöd)
      <textarea name="hiddenNotes" rows="2" maxlength="1000" placeholder="Privata anteckningar eller frågor till mötet…" style="padding:7px 9px;border-radius:2px;border:1px solid var(--line-strong);background:var(--bg);color:var(--ink);font:inherit;resize:vertical">${esc(n.hiddenNotes || '')}</textarea>
     </div>
     <div class="mm-field">Taggar (komma-separerade)
      <input type="text" name="tags" value="${esc((n.tags || []).join(', '))}" placeholder="t.ex. Prioriterad, Q4, UX" style="padding:7px 9px;border-radius:2px;border:1px solid var(--line-strong);background:var(--bg);color:var(--ink);font:inherit">
     </div>
     <div class="mm-row" style="justify-content:flex-end">
      <button type="submit" class="mm-btn primary">Spara detaljer</button>
     </div>
    </form></div>`;
   this.modalHostEl.querySelector('[data-mm-mclose]')?.addEventListener('click', () => {
    this.modalKind = null;
    this.renderModal();
   });
   this.modalHostEl.querySelector('[data-mm-inspect-form]')?.addEventListener('submit', e => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const tags = String(fd.get('tags') || '')
     .split(',')
     .map(t => t.trim())
     .filter(Boolean);
    this.op({
     type: 'node.update',
     id: n.id,
     text: String(fd.get('text') || '').trim() || n.text,
     description: String(fd.get('description') || ''),
     hiddenNotes: String(fd.get('hiddenNotes') || ''),
     tags
    });
    this.modalKind = null;
    this.renderModal();
   });
  }
 }

 render() {
  if (!this.wrapEl || !this.doc) return;
  this.wrapEl.dataset.mode = this.mode;
  const theme = this.doc.theme || this.getAttribute('theme') || 'aurora';
  this.wrapEl.dataset.theme = theme;
  const wmHtml = renderWatermarkMarkup(this.doc.watermark);
  if (this.wmEl) {
   this.wmEl.hidden = !wmHtml;
   this.wmEl.innerHTML = wmHtml;
  }

  const count = Math.max(0, Object.keys(this.doc.nodes).length - 1);
  const compact = this.mode === 'card';
  const curNode = this.doc.nodes[this.selected] ?? this.doc.nodes[this.doc.rootId];
  const layoutMode = this.doc.layoutMode || 'radial';
  const detailMode = this.localDetailMode || this.doc.detailMode || 'compact';
  const hasOffsets = Object.values(this.doc.nodes).some(n => n.dx || n.dy);

  this.barEl.innerHTML = `<span class="mm-badge">Studio | Mind</span>
<h2>${esc(this.doc.title)}</h2>
<span class="mm-pill">${this.perms.editMode === 'collab' ? '🟢 Live-läge' : '🔒 Endast facilitator'}</span>
<span class="mm-pill" data-mm-timer ${this.doc.timer?.endsAt ? '' : 'hidden'}></span>
${
 !compact && this.isAdmin
  ? `<div class="mm-seg" role="group" aria-label="Layout">${MINDMAP_LAYOUTS.map(m => `<button type="button" class="${layoutMode === m ? 'on' : ''}" data-mm-layout="${m}">${esc(LAYOUT_LABELS[m])}</button>`).join('')}</div>`
  : ''
}
${
 !compact
  ? `<div class="mm-seg" role="group" aria-label="Detaljnivå">${MINDMAP_DETAIL_MODES.map(d => `<button type="button" class="${detailMode === d ? 'on' : ''}" data-mm-detail="${d}">${esc(DETAIL_LABELS[d])}</button>`).join('')}</div>`
  : ''
}
${
 this.canEdit
  ? `<div class="mm-palette" title="Färg på vald nod">${MINDMAP_COLORS.slice(0, 8)
     .map(
      c =>
       `<button type="button" class="mm-swatch ${curNode?.color === c ? 'on' : ''}" style="background:${c}" data-mm-color="${c}" aria-label="Färg ${c}"></button>`
     )
     .join(
      ''
     )}<button type="button" class="mm-btn sm ${this.recolorBranch ? 'primary' : ''}" data-mm-branch-color title="Färga hela undergrenen">Gren</button></div>`
  : ''
}
${this.canEdit ? `<button type="button" class="mm-btn primary" data-mm-act="add-child">+ Gren</button>` : ''}
${this.perms.allowVotes || this.isAdmin ? `<button type="button" class="mm-btn" data-mm-act="vote" title="Rösta på vald gren">⭐ Rösta</button>` : ''}
${hasOffsets && this.canEdit ? `<button type="button" class="mm-btn" data-mm-act="reset-layout">Återställ</button>` : ''}
<button type="button" class="mm-btn" data-mm-act="qr" title="QR-kod och deltagarlänk">QR</button>
${!compact ? `<button type="button" class="mm-btn" data-mm-act="send" title="Skicka till annan flik">Skicka ↗</button>` : ''}
${!compact ? `<button type="button" class="mm-btn" data-mm-act="report">Rapport</button>` : ''}
${!compact && this.isAdmin ? `<button type="button" class="mm-btn" data-mm-act="facilitate">Facilitera</button>` : ''}
${!compact ? `<button type="button" class="mm-btn primary" data-mm-act="convert">→ Board</button>` : ''}
${compact ? `<button type="button" class="mm-btn" data-mm-act="expand">Expandera</button>` : ''}`;

  this.updateTimerChip();

  this.barEl.onclick = e => {
   const layout = e.target.closest('[data-mm-layout]')?.dataset.mmLayout;
   if (layout) {
    this.centeredOnce = false;
    return this.op({type: 'mindmap.settings', layoutMode: layout});
   }
   const det = e.target.closest('[data-mm-detail]')?.dataset.mmDetail;
   if (det) {
    this.localDetailMode = det;
    this.centeredOnce = false;
    if (this.isAdmin) this.op({type: 'mindmap.settings', detailMode: det});
    else this.render();
    return;
   }
   const color = e.target.closest('[data-mm-color]')?.dataset.mmColor;
   if (color && curNode) {
    return this.op({type: 'node.update', id: curNode.id, color, recolorSubtree: this.recolorBranch});
   }
   if (e.target.closest('[data-mm-branch-color]')) {
    this.recolorBranch = !this.recolorBranch;
    return this.render();
   }
   const actBtn = e.target.closest('[data-mm-act]');
   const act = actBtn?.dataset.mmAct;
   if (act === 'add-child') this.addNode(this.selected || this.doc.rootId, {dir: 'right'});
   if (act === 'vote' && this.selected !== this.doc.rootId) this.op({type: 'node.vote', id: this.selected});
   if (act === 'reset-layout') {
    this.centeredOnce = false;
    this.op({type: 'mindmap.resetLayout'});
   }
   if (act === 'qr') this.openMindmapQrModal();
   if (act === 'send' && actBtn) {
    const r = actBtn.getBoundingClientRect();
    this.openNodeContextMenu(r.left, r.bottom + 6, null);
   }
   if (act === 'report') {
    this.modalKind = 'report';
    this.renderModal();
   }
   if (act === 'facilitate') {
    this.modalKind = 'facilitate';
    this.renderModal();
   }
   if (act === 'convert') this.convertToBoard();
   if (act === 'export') this.exportToBoard();
   if (act === 'expand') this.dispatchEvent(new CustomEvent('tool-expand', {bubbles: true, composed: true, detail: {tool: 'mindmap', room: this.roomId}}));
  };

  if (this.editingId) return;
  const effectiveDoc = detailMode !== this.doc.detailMode ? {...this.doc, detailMode} : this.doc;
  const layout = layoutMindmap(effectiveDoc);
  this._lastLayout = layout;
  const {positions, edges, width, height} = layout;

  const paths = edges
   .map(ed => {
    const a = positions[ed.from];
    const b = positions[ed.to];
    if (!a || !b) return '';
    const sw = ed.depth === 1 ? 4 : ed.depth === 2 ? 2.8 : 2;
    return `<path data-edge-from="${esc(ed.from)}" data-edge-to="${esc(ed.to)}" d="${bezierPath(a, b, layoutMode)}" fill="none" stroke="${esc(ed.color)}" stroke-width="${sw}" stroke-linecap="round" stroke-opacity="0.65"/>`;
   })
   .join('');

  const nodesHtml = Object.values(positions)
   .map(p => {
    const n = p.node;
    const sel = this.selected === n.id ? ' selected' : '';
    const isRoot = n.id === this.doc.rootId;
    const voteCount = n.votes?.length ?? 0;
    const showRich = detailMode !== 'compact' && (n.description || (n.tags && n.tags.length));
    const showSecret = detailMode === 'facilitator' && n.hiddenNotes;
    return `<div class="mm-node${isRoot ? ' root' : ''}${sel}${n.liveRef ? ' is-live' : ''}${showRich || showSecret ? ' is-rich' : ''}" data-mm-id="${n.id}" style="left:${p.x}px;top:${p.y}px;--c:${esc(n.color)}" tabindex="0" role="button">
 <div class="mm-node-main">
  <span class="mm-node-text" title="${esc(n.text)}">${esc(n.text)}</span>
  ${n.liveRef ? `<span class="mm-mini" title="Live-länkad — uppdateras automatiskt från anteckning">⚡</span>` : ''}
  ${n.description && detailMode === 'compact' ? `<span class="mm-mini" title="Har anteckning/beskrivning">📝</span>` : ''}
  ${n.hiddenNotes && detailMode === 'compact' ? `<span class="mm-mini" title="Har dold kommentar">🔒</span>` : ''}
  ${voteCount ? `<span class="mm-mini" title="${voteCount} röster">★${voteCount}</span>` : ''}
  ${
   this.canEdit
    ? `<span class="mm-node-actions">
        <button type="button" class="mm-mini" data-mm-inspect="${n.id}" title="Detaljer &amp; dolda kommentarer">📝</button>
        ${!isRoot ? `<button type="button" class="mm-mini" data-mm-del="${n.id}" title="Ta bort gren">×</button>` : ''}
       </span>`
    : ''
  }
  ${!isRoot && p.childCount ? `<button type="button" class="mm-mini" data-mm-collapse="${n.id}" title="${n.collapsed ? 'Fäll ut' : 'Fäll ihop'}">${n.collapsed ? `+${p.childCount}` : '−'}</button>` : ''}
 </div>
 ${showRich && n.description ? `<div class="mm-node-desc">${esc(n.description)}</div>` : ''}
 ${showRich && n.tags?.length ? `<div class="mm-node-tags">${n.tags.map(t => `<span class="mm-node-tag">#${esc(t)}</span>`).join('')}</div>` : ''}
 ${showSecret ? `<div class="mm-node-secret">🔒 ${esc(n.hiddenNotes)}</div>` : ''}
 ${
  this.canEdit
   ? `<button type="button" class="mm-dir-add top" data-mm-add-dir="up" data-mm-anchor="${n.id}" title="Lägg till nod ovanför">+</button>
      <button type="button" class="mm-dir-add right" data-mm-add-dir="right" data-mm-anchor="${n.id}" title="Lägg till undergren">+</button>
      <button type="button" class="mm-dir-add bottom" data-mm-add-dir="down" data-mm-anchor="${n.id}" title="Lägg till nod under">+</button>`
   : ''
 }
</div>`;
   })
   .join('');

  this.canvasEl.innerHTML = `<div class="mm-stage" style="width:${width}px;height:${height}px">
 <svg class="mm-edges" width="${width}" height="${height}" aria-hidden="true">${paths}</svg>
 ${nodesHtml}
</div>`;

  if (!this.centeredOnce) {
   this.centeredOnce = true;
   requestAnimationFrame(() => this.fitStage(layout));
  } else {
   this.applyStageTransform();
  }

  this.zoomBarEl.innerHTML = `<button type="button" class="mm-btn sm" data-mm-z="-0.15" aria-label="Zooma ut">−</button>
<span class="mm-pill" data-mm-zoom-label>${Math.round(this.view.scale * 100)}%</span>
<button type="button" class="mm-btn sm" data-mm-z="0.15" aria-label="Zooma in">+</button>
<button type="button" class="mm-btn sm" data-mm-z="center">Visa alla</button>`;
  this.zoomBarEl.onclick = e => {
   const z = e.target.closest('[data-mm-z]')?.dataset.mmZ;
   if (!z) return;
   if (z === 'center') return this.fitStage(layout, true);
   this.view.scale = Math.max(0.25, Math.min(2.2, this.view.scale + Number(z)));
   this.applyStageTransform();
  };

  this.canvasEl.onclick = e => {
   const colId = e.target.closest('[data-mm-collapse]')?.dataset.mmCollapse;
   if (colId) return this.op({type: 'node.toggleCollapse', id: colId});
   const dirBtn = e.target.closest('[data-mm-add-dir]');
   if (dirBtn) return this.addNode(dirBtn.dataset.mmAnchor, {dir: dirBtn.dataset.mmAddDir});
   const addId = e.target.closest('[data-mm-add]')?.dataset.mmAdd;
   if (addId) return this.addNode(addId, {dir: 'right'});
   const insId = e.target.closest('[data-mm-inspect]')?.dataset.mmInspect;
   if (insId) {
    this.inspectId = insId;
    this.modalKind = 'inspect';
    this.renderModal();
    return;
   }
   const editId = e.target.closest('[data-mm-edit]')?.dataset.mmEdit;
   if (editId) return this.startEdit(editId);
   const delId = e.target.closest('[data-mm-del]')?.dataset.mmDel;
   if (delId) {
    this.selected = this.doc.nodes[delId]?.parentId || this.doc.rootId;
    return this.op({type: 'node.delete', id: delId});
   }
  };

  this.canvasEl.ondblclick = e => {
   if (this._justDblClicked || e.target.closest('button, input')) return;
   const nodeEl = e.target.closest('[data-mm-id]');
   if (nodeEl) {
    clearTimeout(this._clickEditTimer);
    this._justDblClicked = true;
    this.centerOnNode(nodeEl.dataset.mmId);
   }
  };
  this.canvasEl.oncontextmenu = e => {
   if (e.target.closest('input, textarea, select')) return;
   e.preventDefault();
   e.stopPropagation();
   const nodeEl = e.target.closest('[data-mm-id]');
   this.openNodeContextMenu(e.clientX, e.clientY, nodeEl?.dataset?.mmId || null);
  };

  this.footEl.innerHTML = `<span>${count} grenar · Layout: ${esc(LAYOUT_LABELS[layoutMode])}</span><span>Pilar = navigera · Enter/klick = redigera · Tab = undergren · Dubbelklick = centrera</span>`;
  this.updateSubtreeHoverHighlight();
  this.renderModal();
 }
}

if (!customElements.get('emergens-mindmap')) customElements.define('emergens-mindmap', EmergensMindmap);
