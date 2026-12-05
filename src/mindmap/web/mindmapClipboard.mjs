// Urklipp, nodskapande, snabbkommandon och undo-historik för <emergens-mindmap> (noll .innerHTML).

import {
 isToolElementActiveForClipboard,
 pushClipboardEntry,
 resolveClipboardEntryForPaste,
 writeClipboardEntryToNative
} from '../../suite/clipboardHistory.mjs';
import {docToTransferItems} from '../../suite/convert.mjs';
import {regenerateLiveWidgetIdsInText} from '../../suite/liveWidgets.mjs';
import {applyMindmapOp, layoutMindmap} from '../model.mjs';
import {applyMindmapStageTransform} from './mindmapPointer.mjs';

function buildMindmapSubtreeSnapshot(doc, nodeId, visited = new Set()) {
 const n = doc?.nodes?.[nodeId];
 if (!n || visited.has(nodeId)) return null;
 visited.add(nodeId);
 const children = Object.values(doc?.nodes || {})
  .filter(ch => ch.parentId === nodeId)
  .map(ch => buildMindmapSubtreeSnapshot(doc, ch.id, visited))
  .filter(Boolean);
 return {
  text: n.text || '',
  color: n.color || '',
  note: n.note || '',
  link: n.link || '',
  dir: n.dir || 'right',
  ...(n.w ? {w: n.w} : {}),
  ...(n.h ? {h: n.h} : {}),
  children
 };
}

function serializeMindmapOutline(tree, depth = 0) {
 if (!tree) return '';
 const lines = [`${'  '.repeat(depth)}${tree.text || ''}`];
 for (const ch of tree.children || []) {
  const sub = serializeMindmapOutline(ch, depth + 1);
  if (sub) lines.push(sub);
 }
 return lines.join('\n');
}

export function copyMindmapSelectedNodes(host, e = null, {overrideIds = null, silentToast = false} = {}) {
 if (!host.doc) return false;
 const rawIds = Array.isArray(overrideIds) ? overrideIds : host.selectedIds?.size ? [...host.selectedIds] : host.selected ? [host.selected] : [];
 const rawSet = new Set(rawIds.filter(id => Boolean(host.doc?.nodes?.[id])));
 if (!rawSet.size) return false;

 const rootIds = [...rawSet].filter(id => {
  let cur = host.doc.nodes[id]?.parentId;
  while (cur) {
   if (rawSet.has(cur)) return false;
   cur = host.doc.nodes[cur]?.parentId;
  }
  return true;
 });
 const roots = rootIds.map(id => buildMindmapSubtreeSnapshot(host.doc, id)).filter(Boolean);
 if (!roots.length) return false;

 const plain = roots
  .map(r => serializeMindmapOutline(r, 0))
  .filter(Boolean)
  .join('\n');
 const firstPreview = (roots[0].text || plain || 'Nod').replace(/\s+/g, ' ').trim();
 const entry = pushClipboardEntry({
  kind: 'mindmap-nodes',
  sourceTool: 'mindmap',
  sourceTitle: host.doc?.title || 'Mind',
  preview: (roots.length > 1 ? `${roots.length} grenar · ${firstPreview}` : firstPreview).slice(0, 140),
  plainText: plain,
  payload: {roots}
 });
 if (!entry) return false;
 host._lastCopyRecord = {entry, at: Date.now()};
 writeClipboardEntryToNative(entry, e?.clipboardData ? e : null);
 if (!silentToast) {
  const hasChildren = roots.some(r => r.children?.length > 0);
  host.showToast(
   roots.length > 1
    ? `Kopierade ${roots.length} grenar ✓ (Ctrl+V klistrar in)`
    : hasChildren
      ? 'Kopierade gren + undernoder ✓ (Ctrl+V klistrar in)'
      : 'Kopierade nod ✓ (Ctrl+V klistrar in)'
  );
 }
 return true;
}

export function handleMindmapCopyEvent(host, e) {
 if (e && !isToolElementActiveForClipboard(host, e)) return;
 const now = Date.now();
 if (e?.clipboardData && host._lastCopyRecord && now - host._lastCopyRecord.at < 260 && host._lastCopyRecord.entry) {
  const cachedEntry = host._lastCopyRecord.entry;
  host._lastCopyRecord = null;
  writeClipboardEntryToNative(cachedEntry, e);
  return;
 }
 const selText = host.root?.getSelection?.()?.toString?.() || globalThis.getSelection?.()?.toString?.() || '';
 if (selText.trim()) {
  const entry = pushClipboardEntry({
   kind: 'text',
   sourceTool: 'mindmap',
   sourceTitle: host.doc?.title || 'Mind',
   preview: selText.trim().slice(0, 140),
   plainText: selText
  });
  if (entry) host._lastCopyRecord = {entry, at: now};
  return;
 }
 copyMindmapSelectedNodes(host, e);
}

async function pasteMindmapTreeRecursive(host, tree, parentId) {
 if (!tree || !parentId) return null;
 const id = `n_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
 await host.op({
  type: 'node.add',
  id,
  parentId,
  text: regenerateLiveWidgetIdsInText(String(tree.text || 'Nod')).slice(0, 160),
  color: tree.color || undefined,
  dir: tree.dir || 'right'
 });
 if (tree.note || tree.link || tree.w || tree.h) {
  await host.op({
   type: 'node.update',
   id,
   ...(tree.note ? {note: tree.note} : {}),
   ...(tree.link ? {link: tree.link} : {}),
   ...(tree.w ? {w: tree.w} : {}),
   ...(tree.h ? {h: tree.h} : {})
  });
 }
 for (const ch of tree.children || []) await pasteMindmapTreeRecursive(host, ch, id);
 return id;
}

export async function pasteMindmapClipboardEntry(host, entry) {
 if (!host.canEdit || !host.doc || !entry) return false;
 const parentId = host.selected || host.doc.rootId;
 if (!parentId) return false;

 if (entry.kind === 'mindmap-nodes' && Array.isArray(entry.payload?.roots) && entry.payload.roots.length) {
  const createdRoots = [];
  for (const r of entry.payload.roots) {
   const nid = await pasteMindmapTreeRecursive(host, r, parentId);
   if (nid) createdRoots.push(nid);
  }
  if (createdRoots.length) {
   host.selected = createdRoots[createdRoots.length - 1];
   host.selectedIds = new Set(createdRoots);
   host.render();
   host.showToast(createdRoots.length > 1 ? `Klistrade in ${createdRoots.length} grenar ✓` : 'Klistrade in gren ✓');
   return true;
  }
  return false;
 }

 if (entry.kind === 'canvas-group' && Array.isArray(entry.payload?.items)) {
  const createdIds = [];
  for (const it of entry.payload.items) {
   const label = [it.title, it.text].filter(Boolean).join(': ').replace(/\s+/g, ' ').trim().slice(0, 140);
   if (!label) continue;
   const id = `n_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
   await host.op({type: 'node.add', id, parentId, text: regenerateLiveWidgetIdsInText(label), color: it.color || undefined, dir: 'right'});
   createdIds.push(id);
  }
  if (createdIds.length) {
   host.selected = createdIds[createdIds.length - 1];
   host.selectedIds = new Set(createdIds);
   host.render();
   host.showToast(createdIds.length > 1 ? `Klistrade in ${createdIds.length} noder ✓` : 'Klistrade in nod ✓');
   return true;
  }
 }

 const rawText = String(entry.plainText || entry.preview || '').trim();
 if (!rawText) return false;
 const lines = rawText
  .split(/\r?\n/)
  .map(l => l.trim())
  .filter(Boolean)
  .slice(0, 20);
 const createdIds = [];
 for (const line of lines) {
  const id = `n_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  await host.op({
   type: 'node.add',
   id,
   parentId,
   text: regenerateLiveWidgetIdsInText(line).slice(0, 140),
   color: entry.payload?.color || undefined,
   dir: 'right'
  });
  createdIds.push(id);
 }
 if (createdIds.length) {
  host.selected = createdIds[createdIds.length - 1];
  host.selectedIds = new Set(createdIds);
  host.render();
  host.showToast(createdIds.length > 1 ? `Klistrade in ${createdIds.length} noder ✓` : 'Klistrade in nod ✓');
  return true;
 }
 return false;
}

export function handleMindmapPasteEvent(host, e) {
 if (!host.canEdit || !host.doc || !isToolElementActiveForClipboard(host, e)) return;
 const resolved = resolveClipboardEntryForPaste(e.clipboardData);
 if (resolved.entry) {
  e.preventDefault();
  e.stopPropagation();
  void pasteMindmapClipboardEntry(host, resolved.entry);
  return;
 }
 const text = String(resolved.nativeText || '').trim();
 if (text) {
  e.preventDefault();
  e.stopPropagation();
  void pasteMindmapClipboardEntry(host, {kind: 'text', sourceTool: 'external', plainText: text});
 }
}

export function collectMindmapSubtreeItems(host, nodeId = null) {
 if (!host.doc) return [];
 if (!nodeId || nodeId === host.doc.rootId) {
  return docToTransferItems('mindmap', host.doc).map(it => ({...it, sourceTool: 'mindmap', sourceRoomId: host.roomId}));
 }
 const nodes = host.doc.nodes || {};
 const rootNode = nodes[nodeId];
 if (!rootNode) return [];
 const children = Object.values(nodes)
  .filter(n => n.parentId === nodeId)
  .map(n => n.text)
  .filter(Boolean);
 return children.length
  ? [
     {
      kind: 'bullets',
      title: rootNode.text,
      items: children,
      color: rootNode.color,
      sourceTool: 'mindmap',
      sourceRoomId: host.roomId,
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
      sourceRoomId: host.roomId,
      sourceEntityId: rootNode.id
     }
    ];
}

export function addMindmapNode(host, anchorId, {dir = 'right'} = {}) {
 if (!host.canEdit || !host.doc) return;
 const anchor = host.doc.nodes?.[anchorId] || host.doc.nodes?.[host.doc.rootId];
 if (!anchor) return;
 const layoutMode = host.doc.layoutMode || 'radial';
 const beforePos = host._lastLayout?.positions?.[anchor.id];
 const id = `mm_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
 const isRoot = anchor.id === host.doc.rootId;
 let op;
 if (layoutMode === 'free') {
  const baseFx = Number.isFinite(Number(anchor.fx)) ? Number(anchor.fx) : Math.round(beforePos?.x ?? 420);
  const baseFy = Number.isFinite(Number(anchor.fy)) ? Number(anchor.fy) : Math.round(beforePos?.y ?? 270);
  const fx = dir === 'right' ? baseFx + 230 : dir === 'left' ? baseFx - 230 : baseFx;
  const fy = dir === 'up' ? baseFy - 95 : dir === 'down' ? baseFy + 95 : baseFy;
  op = {type: 'node.add', id, parentId: anchor.id, text: 'Ny idé', dir, fx, fy};
 } else if (isRoot) {
  op = {type: 'node.add', id, parentId: anchor.id, text: 'Ny idé', dir};
 } else {
  const side = beforePos?.side || 'right';
  const outward = layoutMode === 'tree' ? 'right' : layoutMode === 'tree-v' ? 'down' : side === 'bottom' ? 'down' : side;
  if (dir === outward) {
   op = {type: 'node.add', id, parentId: anchor.id, text: 'Ny idé', dir};
  } else {
   const insertDir = dir === 'up' || dir === 'left' ? 'up' : 'down';
   const parentId = anchor.parentId && host.doc.nodes[anchor.parentId] ? anchor.parentId : host.doc.rootId;
   op = {type: 'node.add', id, parentId, text: 'Ny idé', insertDir, anchorId: anchor.id, ...(anchor.dir ? {dir: anchor.dir} : {})};
  }
 }
 commitInstantAddNode(host, op, id, anchor.id, beforePos);
}

export function addMindmapNodeAtClientPoint(host, clientX, clientY) {
 if (!host.canEdit || !host.doc || !host.canvasEl) return;
 const anchorId = host.selected && host.doc.nodes?.[host.selected] ? host.selected : host.doc.rootId;
 const anchor = host.doc.nodes?.[anchorId] || host.doc.nodes?.[host.doc.rootId];
 if (!anchor) return;
 const rect = host.canvasEl.getBoundingClientRect();
 const sc = host.view.scale || 1;
 const worldX = (clientX - rect.left - host.view.x) / sc;
 const worldY = (clientY - rect.top - host.view.y) / sc;
 const layoutMode = host.doc.layoutMode || 'radial';
 const beforePos = host._lastLayout?.positions?.[anchor.id];
 const relX = beforePos ? worldX - beforePos.x : 220;
 const relY = beforePos ? worldY - beforePos.y : 0;
 const dir =
  layoutMode === 'tree-v'
   ? 'down'
   : layoutMode === 'tree'
     ? 'right'
     : Math.abs(relX) >= Math.abs(relY)
       ? relX >= 0
        ? 'right'
        : 'left'
       : relY >= 0
         ? 'down'
         : 'up';
 const id = `mm_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
 const actor = host.me || {id: 'local', name: 'Facilitator', role: 'admin'};
 let op;
 if (layoutMode === 'free') {
  const anchorRawX = Number.isFinite(Number(anchor.fx)) ? Number(anchor.fx) : anchor.id === host.doc.rootId ? 420 : Math.round(beforePos?.x ?? 420);
  const anchorRawY = Number.isFinite(Number(anchor.fy)) ? Number(anchor.fy) : anchor.id === host.doc.rootId ? 270 : Math.round(beforePos?.y ?? 270);
  const fx = Math.round(beforePos ? anchorRawX + (worldX - beforePos.x) : worldX);
  const fy = Math.round(beforePos ? anchorRawY + (worldY - beforePos.y) : worldY);
  op = {type: 'node.add', id, parentId: anchor.id, text: 'Ny idé', dir, fx, fy};
 } else {
  const probe = applyMindmapOp(host.doc, {type: 'node.add', id, parentId: anchor.id, text: 'Ny idé', dir, dx: 0, dy: 0}, actor);
  let dx = 0;
  let dy = 0;
  if (probe?.ok && beforePos) {
   const probeLayout = layoutMindmap(probe.state);
   const probeAnchor = probeLayout?.positions?.[anchor.id];
   const probeNode = probeLayout?.positions?.[id];
   if (probeAnchor && probeNode) {
    dx = Math.max(-1200, Math.min(1200, Math.round(worldX - beforePos.x - (probeNode.x - probeAnchor.x))));
    dy = Math.max(-1200, Math.min(1200, Math.round(worldY - beforePos.y - (probeNode.y - probeAnchor.y))));
   }
  }
  op = {type: 'node.add', id, parentId: anchor.id, text: 'Ny idé', dir, dx, dy};
 }
 commitInstantAddNode(host, op, id, anchor.id, beforePos);
}

function commitInstantAddNode(host, op, id, anchorId, beforePos) {
 const res = applyMindmapOp(host.doc, op, host.me || {id: 'local', name: 'Facilitator', role: 'admin'});
 if (!res?.ok) return;
 const run = o => host.op(o, {skipHistory: true});
 host.history?.push({undo: () => run({type: 'node.delete', id}), redo: () => run(op)});
 host.doc = res.state;
 host.selected = id;
 host.selectedIds = new Set([id]);
 host.editingId = null;
 host.render();
 const afterPos = host._lastLayout?.positions?.[anchorId];
 if (beforePos && afterPos) {
  host.view.x -= Math.round((afterPos.x - beforePos.x) * host.view.scale);
  host.view.y -= Math.round((afterPos.y - beforePos.y) * host.view.scale);
  applyMindmapStageTransform(host);
 }
 host.startEdit(id);
 if (host.rt) void host.rt.op(op);
}

export function buildMindmapUndoEntry(host, operation) {
 if (!host.doc || !operation?.type) return null;
 const run = o => host.op(o, {skipHistory: true});
 if (operation.type === 'node.add' && operation.id) return {undo: () => run({type: 'node.delete', id: operation.id}), redo: () => run(operation)};
 if (operation.type === 'node.delete' && operation.id) {
  const prev = host.doc.nodes?.[operation.id];
  if (!prev) return null;
  const copy = structuredClone(prev);
  return {undo: () => run({type: 'node.add', ...copy}), redo: () => run(operation)};
 }
 if (operation.type === 'node.update' && operation.id) {
  const prev = host.doc.nodes?.[operation.id];
  if (!prev) return null;
  const restore = {type: 'node.update', id: operation.id};
  for (const key of ['text', 'color', 'description', 'fx', 'fy', 'dx', 'dy', 'w', 'h']) {
   if (key in operation) restore[key] = prev[key] === undefined ? null : prev[key];
  }
  return {undo: () => run(restore), redo: () => run(operation)};
 }
 if (operation.type === 'node.move' && operation.id) {
  const prev = host.doc.nodes?.[operation.id];
  if (!prev) return null;
  return {undo: () => run({type: 'node.move', id: operation.id, parentId: prev.parentId}), redo: () => run(operation)};
 }
 if (operation.type === 'mindmap.settings' && 'theme' in operation) {
  const prevTheme = host.doc.theme;
  return {undo: () => run({type: 'mindmap.settings', theme: prevTheme}), redo: () => run(operation)};
 }
 return null;
}
