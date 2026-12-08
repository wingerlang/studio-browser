// Kontroller för tangentbord, toolbar-åtgärder, modalhändelser, sökning, realtid och widget-hantering i <emergens-mindmap> (noll .innerHTML).

import {openContextMenu} from '../../suite/contextMenu.mjs';
import {isEventInsideSuiteModal} from '../../suite/commandPalette.mjs';
import {bindConceptChipInteractions, convertTokenToPlainText} from '../../suite/conceptChips.mjs';
import {queryLiveSpaceDocs} from '../../suite/graphClient.mjs';
import {bindItemMetaBarDelegation} from '../../suite/itemMetaBar.mjs';
import {buildWidgetUpdateOp, canVoteInLiveWidgets, parseTimerEditSpec} from '../../suite/liveWidgets.mjs';
import {buildWorkspaceEmbedContext} from '../../suite/workspaceEmbedBridge.mjs';
import {attachRootRefPicker} from '../../suite/refPicker.mjs';
import {resolveShareInfo} from '../../suite/share.mjs';
import {attachUniversalTextFormatShortcuts, toggleMarkdownWholeText} from '../../suite/textFormat.mjs';
import {bindRemoteBatchUndo, matchesSearchFilter} from '../../suite/tokens.mjs';
import {connectRealtime} from '../../realtime/client.mjs';
import {applyMindmapOp, applyMindmapPatch} from '../model.mjs';
import {buildContextMapFromDsl} from '../contextMap.mjs';
import {collectMindmapSubtreeItems, handleMindmapCopyEvent, handleMindmapPasteEvent} from './mindmapClipboard.mjs';
import {applyMindmapSpatialLayout} from './mindmapPointer.mjs';

export function bindMindmapIntegrations(host, signal) {
 const chipUnbind = bindConceptChipInteractions(host.root, {
  getCatalog: () => host._graphCatalog,
  canEdit: () => Boolean(host.canEdit),
  allowPollVote: () => canVoteInLiveWidgets(host.doc, host.me, {allowVotes: host.perms?.allowVotes !== false}),
  getWidgetState: id => host.getWidgetStateValue(id),
  getRoomTimer: id => host.getRoomTimerValue(id),
  getRoomContext: () => host.getRoomContextValue(),
  onWidgetAction: act => handleMindmapWidgetAction(host, act),
  onNavigateRoom: roomUuid => {
   const ev = new CustomEvent('concept-open-room', {bubbles: true, composed: true, cancelable: true, detail: {roomUuid}});
   if (host.dispatchEvent(ev) && typeof globalThis.location?.assign === 'function') {
    globalThis.location.assign(`/c/r/${encodeURIComponent(roomUuid)}`);
   }
  },
  onOpenView: view => host.dispatchEvent(new CustomEvent('concept-open-view', {bubbles: true, composed: true, detail: {view}})),
  onPingPerson: payload =>
   host.dispatchEvent(
    new CustomEvent('concept-chat-ping', {
     bubbles: true,
     composed: true,
     detail: {...payload, sourceLabel: `Mind · ${host.doc?.title || 'Tankekarta'}`, quote: ''}
    })
   ),
  onConvertToText: ({chipEl, raw, plain, occurrence}) => {
   const nodeId = /** @type {HTMLElement | null} */ (chipEl?.closest?.('[data-mm-id]'))?.dataset?.mmId;
   const node = nodeId ? host.doc?.nodes?.[nodeId] : null;
   if (!node || !host.canEdit) return;
   const nextText = convertTokenToPlainText(node.text, raw, plain, occurrence);
   if (nextText !== node.text) void host.op({type: 'node.update', id: nodeId, text: nextText});
  },
  onUpdateToken: ({chipEl, oldRaw, newRaw, occurrence}) => {
   if (!oldRaw || oldRaw === newRaw) return;
   const nodeId = /** @type {HTMLElement | null} */ (chipEl?.closest?.('[data-mm-id]'))?.dataset?.mmId;
   const node = nodeId ? host.doc?.nodes?.[nodeId] : null;
   if (!node || !host.canEdit) return;
   const nextText = convertTokenToPlainText(node.text, oldRaw, newRaw, occurrence);
   if (nextText !== node.text) void host.op({type: 'node.update', id: nodeId, text: nextText});
  }
 });
 host.trackCleanup(chipUnbind);

 host.trackCleanup(
  attachRootRefPicker(host.root, {
   getServer: () => host.server,
   getHeaders: () => host.graphHeaders(),
   popoverHostEl: host.root,
   queryDocs: () => queryLiveSpaceDocs(host),
   enableSlash: true,
   onOpenFinder: () => host.openFinder(),
   onOpenView: view => host.dispatchEvent(new CustomEvent('concept-open-view', {bubbles: true, composed: true, detail: {view}}))
  })
 );

 host.trackCleanup(
  attachUniversalTextFormatShortcuts(host.root, {
   shouldIgnore: isEventInsideSuiteModal,
   onObjectFormat: kind => {
    if (!host.doc || !host.canEdit) return false;
    const ids = host.selectedIds?.size ? [...host.selectedIds] : host.selected ? [host.selected] : [];
    let touched = false;
    for (const id of ids) {
     const node = host.doc.nodes?.[id];
     if (!node || typeof node.text !== 'string') continue;
     const nextText = toggleMarkdownWholeText(node.text, kind);
     if (nextText !== node.text) {
      void host.op({type: 'node.update', id, text: nextText});
      touched = true;
     }
    }
    return touched;
   }
  })
 );

 globalThis.addEventListener('copy', e => handleMindmapCopyEvent(host, e), {capture: true, signal});
 globalThis.addEventListener('paste', e => handleMindmapPasteEvent(host, e), {capture: true, signal});

 host.trackCleanup(
  bindItemMetaBarDelegation(host.root, {
   getPopoverHost: () => host.root,
   getActorId: () => host.me?.id || 'local',
   getActorRole: () => host.me?.role || 'member',
   canEdit: () => Boolean(host.canEdit),
   isReadOnly: () => Boolean(host.doc?.closedAt && !host.isAdmin),
   getMeta: targetId => host.doc?.nodes?.[targetId]?.meta || null,
   onOp: async op => {
    const targetId = String(op.targetId || '');
    await host.op({...op, id: targetId});
    return host.doc?.nodes?.[targetId]?.meta || null;
   }
  })
 );
}

export async function connectMindmapRealtime(host) {
 const wsBase = host.server.replace(/^http/, 'ws');
 const ticket = host.getAttribute('ticket') || undefined;
 const adminKey = host.getAttribute('admin-key') || localStorage.getItem(`emergens.board.admin.${host.roomId}`) || undefined;
 const name = host.getAttribute('name') || localStorage.getItem('emergens.board.name') || 'Deltagare';
 const rt = connectRealtime({
  url: `${wsBase}/ws`,
  room: host.roomId,
  hello: {ticket, adminKey, name},
  reducer: {apply: (doc, op, me) => applyMindmapOp(doc, op, me), patch: applyMindmapPatch}
 });
 host.rt = rt;
 bindRemoteBatchUndo(rt, host.history, {getActorId: () => host.me?.id});
 rt.on('welcome', (msg, initialDoc) => {
  host.me = msg?.me ?? rt.me;
  host.docAccess = msg?.meta?.access ?? host.docAccess;
  host.doc = initialDoc ?? msg?.doc ?? host.doc;
  host.render();
 });
 rt.on('doc', doc => {
  host.doc = doc;
  host.render();
  host.dispatchEvent(new CustomEvent('studio-activity', {bubbles: true, composed: true, detail: {source: 'mindmap', room: host.roomId}}));
  host.dispatchEvent(new CustomEvent('studio-source-updated', {bubbles: true, composed: true, detail: {tool: 'mindmap', roomId: host.roomId, doc: host.doc}}));
 });
 rt.on('peers', () => host.updateOnlineChips());
 rt.on('signal', (kind, data) => {
  if (kind === 'access-changed' && data?.access) {
   host.docAccess = data.access;
   host.docBar?.sync();
  }
 });
 rt.on('saveState', st => {
  host.saveState = st || 'saved';
  host.updateSaveUi();
 });
}

export function wireMindmapCanvasKeyboard(host, signal) {
 host.canvasEl.addEventListener(
  'keydown',
  e => {
   if (e.target?.closest?.('input, textarea, select, button, [contenteditable], .c-chip, .c-hover-card')) return;
   const cur = host.doc?.nodes?.[host.selected];
   if (!cur) return;
   e.stopPropagation();
   if (e.key === 'Tab') {
    e.preventDefault();
    if (e.shiftKey) {
     if (cur.parentId && host.doc.nodes[cur.parentId]) {
      host.selected = cur.parentId;
      host.selectedIds = new Set([host.selected]);
      host.render();
      host.canvasEl?.focus();
     }
     return;
    }
    host.addNode(cur.id, {dir: 'right'});
   } else if (e.key === 'Enter') {
    e.preventDefault();
    host.startEdit(cur.id);
   } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown' || e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    e.preventDefault();
    host.navigateByArrow(e.key);
   } else if (e.key === 'Delete' || e.key === 'Backspace') {
    if (host.selectedIds.size > 1) {
     e.preventDefault();
     host.bulkDeleteSelected();
     return;
    }
    if (cur.id !== host.doc.rootId) {
     e.preventDefault();
     host.op({type: 'node.delete', id: cur.id});
     host.selected = cur.parentId || host.doc.rootId;
     host.selectedIds = new Set([host.selected]);
     host.canvasEl?.focus();
    }
   } else if (e.key === 'Escape') {
    if (host.selectedIds.size > 1) {
     host.selectedIds = new Set(host.selected ? [host.selected] : []);
     host.render();
    }
   } else if (e.key === ' ') {
    e.preventDefault();
    host.startEdit(cur.id);
   } else if (e.key.length === 1 && e.key !== '?' && !e.ctrlKey && !e.metaKey && !e.altKey && host.canEdit) {
    e.preventDefault();
    host.startEdit(cur.id, e.key);
   }
  },
  {signal}
 );
}

export function handleMindmapGlobalKeyDown(host, e) {
 if (isEventInsideSuiteModal(e)) return;
 const composed = e.composedPath ? e.composedPath() : [];
 const active = composed[0] || host.root.activeElement;
 const inside = composed.includes(host) || host.root.contains(active);
 if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'c' && !host.editingId && inside) {
  const selText = host.root?.getSelection?.()?.toString?.() || globalThis.getSelection?.()?.toString?.() || '';
  if (!selText.trim()) return void host.copySelectedNodes(null);
 }
 if ((e.ctrlKey || e.metaKey) && e.altKey && !e.shiftKey && e.key.toLowerCase() === 'v' && inside) {
  e.preventDefault();
  e.stopPropagation();
  return void host.openClipboardHistory();
 }
 if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f' && inside) {
  e.preventDefault();
  e.stopPropagation();
  return void host.openSearch();
 }
 if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' && inside) {
  e.preventDefault();
  e.stopPropagation();
  return void host.openFinder();
 }
 if (e.key === 'Escape' && (host.palettePopOpen || host.themePopOpen)) {
  e.preventDefault();
  e.stopPropagation();
  host.palettePopOpen = false;
  host.themePopOpen = false;
  host.render();
  host.canvasEl?.focus({preventScroll: true});
  return;
 }
 if (e.key === 'Escape' && host.modalKind) {
  e.preventDefault();
  e.stopPropagation();
  host.modalKind = null;
  host.renderModal();
  host.canvasEl?.focus({preventScroll: true});
  return;
 }
 if (e.key === '?' && !e.ctrlKey && !e.metaKey && !e.altKey && inside) {
  const isField = node =>
   Boolean(
    node &&
     (node.isContentEditable ||
      node.tagName === 'INPUT' ||
      node.tagName === 'TEXTAREA' ||
      node.tagName === 'SELECT' ||
      node.matches?.('input, textarea, select, [contenteditable], [contenteditable="true"]'))
   );
  if (isField(active) || isField(e.target) || host.editingId) return;
  if (
   host.modalKind ||
   host.palettePopOpen ||
   host.themePopOpen ||
   host._searchCtrl?.isOpen() ||
   host.root?.querySelector?.('.suite-ref-popover, .mm-ctx-menu, .suite-context-menu')
  )
   return;
  e.preventDefault();
  e.stopPropagation();
  host.openShortcutsModal();
 }
}

export function getMindmapRoomContext(host) {
 const map = new Map();
 const add = p => {
  if (!p) return;
  const name = String(p.displayName || p.name || p.handle || p.id || '').trim();
  const id = String(p.id || p.userId || name).trim();
  if (id && name && !map.has(id)) map.set(id, {id, name});
 };
 add(host.me);
 const peers = Array.isArray(host.rt?.peers) ? host.rt.peers : [...(host.rt?.peers?.values?.() || [])];
 for (const p of peers) add(p);
 for (const p of host.getSearchPeople()) add(p);
 const onlineIds = new Set();
 const onlineMap = new Map();
 const addOnline = p => {
  if (!p) return;
  onlineIds.add(p.cid || p.id || p.name || 'me');
  const name = String(p.displayName || p.name || p.handle || p.id || '').trim();
  const id = String(p.id || p.userId || name).trim();
  if (id && name && !onlineMap.has(id)) onlineMap.set(id, {id, name, online: true});
 };
 if (host.me) addOnline(host.me);
 for (const p of peers) addOnline(p);
 return buildWorkspaceEmbedContext(
  {
   doc: host.doc,
   actorId: host.me?.id || host.me?.userId || host.me?.name || '',
   actor: host.me || null,
   onlineCount: Math.max(1, onlineIds.size || peers.length + (host.me ? 1 : 0)),
   onlineParticipants: [...onlineMap.values()],
   participants: [...map.values()],
   roomUrl: resolveShareInfo({
    roomId: host.roomId,
    tool: 'mindmap',
    server: host.server,
    shareUrl: host.getAttribute('share-url') || '',
    code: host.getAttribute('room-code') || ''
   }).joinUrl
  },
  host
 );
}

export function handleMindmapWidgetAction(host, act) {
 if (!act || !host.doc) return;
 const widgetId = act.id || act.widgetId || '';
 const isRoomTimer = act.kind === 'room-timer' || (act.kind === 'timer' && (widgetId === 'room' || /^@timer$/i.test(String(act.raw || ''))));
 if (isRoomTimer) {
  if (!host.isAdmin) return;
  const cur = host.doc?.timer || null;
  const now = Date.now();
  const curRem = cur?.endsAt ? Math.max(0, Number(cur.endsAt) - now) : Number(cur?.durationMs || 0);
  if (act.action === 'set') {
   const parsed = act.spec !== undefined ? parseTimerEditSpec(act.spec, now) : null;
   const hasMs =
    act.durationMs !== null &&
    act.durationMs !== undefined &&
    act.durationMs !== '' &&
    typeof act.durationMs !== 'boolean' &&
    Number.isFinite(Number(act.durationMs));
   const ms = Math.max(5000, hasMs ? Number(act.durationMs) : parsed?.durationMs || 300_000);
   const lbl = act.label !== undefined ? String(act.label).trim() : parsed?.label || '';
   return host.op({type: 'mindmap.settings', timer: {endsAt: now + ms, durationMs: ms, ...(lbl ? {label: lbl} : {})}});
  }
  if (act.action === 'start') {
   const ms = curRem > 0 ? curRem : Number(act.durationMs) || 300_000;
   return host.op({type: 'mindmap.settings', timer: {endsAt: now + ms, durationMs: ms}});
  }
  if (act.action === 'pause' || act.action === 'reset') return host.op({type: 'mindmap.settings', timer: null});
  if (act.action === 'add') {
   const nextRem = Math.max(1000, curRem + (Number(act.deltaMs) || 60_000));
   return host.op({type: 'mindmap.settings', timer: {endsAt: now + nextRem, durationMs: Math.max(Number(cur?.durationMs) || 0, nextRem)}});
  }
  return;
 }
 const op = buildWidgetUpdateOp(act, host.getRoomContextValue());
 if (op) return host.op(op);
}

export function applyMindmapSearchState(host) {
 if (!host.wrapEl || !host._searchCtrl || !host.doc) return;
 const active = host._searchCtrl.isActive();
 const f = host._searchCtrl.getState();
 host.wrapEl.dataset.searchActive = active ? 'on' : 'off';
 host.wrapEl.dataset.searchMode = f.mode || 'dim';
 const nodeEls = [...(host.canvasEl?.querySelectorAll('.mm-node[data-mm-id]') ?? [])];
 const matched = [];
 for (const el of nodeEls) {
  const n = host.doc.nodes?.[el.dataset.mmId];
  if (!n) continue;
  const type = n.id === host.doc.rootId ? 'root' : 'branch';
  const searchText = `${n.text || ''} ${n.description || ''} ${(n.tags || []).join(' ')}`;
  const ok = !active || matchesSearchFilter({searchText, type, authorId: n.authorId || n.authorName, authorName: n.authorName}, f);
  el.dataset.searchMatch = ok ? 'true' : 'false';
  delete el.dataset.searchCurrent;
  if (ok) matched.push({id: n.id, el});
 }
 host._searchCtrl.setStats(active ? matched.length : 0, nodeEls.length, host._searchCursor);
 if (active && matched.length) matched[Math.min(host._searchCursor, matched.length - 1)].el.dataset.searchCurrent = 'true';
}

export function wireMindmapBarAndCanvas(host, curNode) {
 host.barEl.onclick = e => {
  const pickedTheme = e.target.closest('[data-mm-theme-opt]')?.dataset.mmThemeOpt;
  if (pickedTheme) {
   e.stopPropagation();
   return void host.setThemeInstant(pickedTheme);
  }
  const layout = e.target.closest('[data-mm-layout]')?.dataset.mmLayout;
  if (layout) {
   host.centeredOnce = false;
   return host.op({type: 'mindmap.settings', layoutMode: layout});
  }
  const det = e.target.closest('[data-mm-detail]')?.dataset.mmDetail;
  if (det) {
   host.localDetailMode = det;
   host.centeredOnce = false;
   if (host.isAdmin) host.op({type: 'mindmap.settings', detailMode: det});
   else host.render();
   return;
  }
  const color = e.target.closest('[data-mm-color]')?.dataset.mmColor;
  if (color && curNode) return host.op({type: 'node.update', id: curNode.id, color, recolorSubtree: host.recolorBranch});
  if (e.target.closest('[data-mm-branch-color]')) {
   host.recolorBranch = !host.recolorBranch;
   return host.render();
  }
  const actBtn = e.target.closest('[data-mm-act]');
  const act = actBtn?.dataset.mmAct;
  if (act === 'palette-pop' || act === 'theme-pop') {
   e.stopPropagation();
   host.palettePopOpen = act === 'palette-pop' ? !host.palettePopOpen : false;
   host.themePopOpen = act === 'theme-pop' ? !host.themePopOpen : false;
   return void host.render();
  }
  if (act === 'undo') return void host.undo();
  if (act === 'redo') return void host.redo();
  if (act === 'save') return void host.saveNow();
  if (act === 'add-child') host.addNode(host.selected || host.doc.rootId, {dir: 'right'});
  if (act === 'vote' && host.selected !== host.doc.rootId) host.op({type: 'node.vote', id: host.selected});
  if (act === 'reset-layout') {
   host.centeredOnce = false;
   host.op({type: 'mindmap.resetLayout'});
  }
  if (act === 'finder') host.openFinder();
  if (act === 'search') host.openSearch();
  if (act === 'qr') host.openMindmapQrModal();
  if (act === 'send' && actBtn) {
   const r = actBtn.getBoundingClientRect();
   host.openNodeContextMenu(r.left, r.bottom + 6, null);
  }
  if (act === 'report' || act === 'facilitate') {
   host.modalKind = act;
   host.renderModal();
  }
  if (act === 'live-ark') void host.openLiveArkProjection();
  if (act === 'context-map') void generateMindmapContextMap(host, host.contextDsl || '');
  if (act === 'convert') host.convertToBoard();
  if (act === 'export') host.exportToBoard();
  if (act === 'expand') host.dispatchEvent(new CustomEvent('tool-expand', {bubbles: true, composed: true, detail: {tool: 'mindmap', room: host.roomId}}));
 };

 host.canvasEl.onclick = e => {
  const colId = e.target.closest('[data-mm-collapse]')?.dataset.mmCollapse;
  if (colId) return host.op({type: 'node.toggleCollapse', id: colId});
  const dirBtn = e.target.closest('[data-mm-add-dir]');
  if (dirBtn) {
   e.stopPropagation();
   return host.addNode(dirBtn.dataset.mmAnchor, {dir: dirBtn.dataset.mmAddDir});
  }
  const addId = e.target.closest('[data-mm-add]')?.dataset.mmAdd;
  if (addId) return host.addNode(addId, {dir: 'right'});
  const insId = e.target.closest('[data-mm-inspect]')?.dataset.mmInspect;
  if (insId) {
   host.inspectId = insId;
   host.modalKind = 'inspect';
   return void host.renderModal();
  }
  const editId = e.target.closest('[data-mm-edit]')?.dataset.mmEdit;
  if (editId) return host.startEdit(editId);
  const delId = e.target.closest('[data-mm-del]')?.dataset.mmDel;
  if (delId) {
   host.selected = host.doc.nodes[delId]?.parentId || host.doc.rootId;
   return host.op({type: 'node.delete', id: delId});
  }
 };
 host.canvasEl.ondblclick = e => {
  const resizeEl = e.target.closest('[data-mm-resize]');
  if (resizeEl && host.canEdit) {
   e.stopPropagation();
   const id = resizeEl.dataset.mmResize;
   if (id) host.op({type: 'node.update', id, w: null, h: null});
   return;
  }
  if (host._justDblClicked || e.target.closest('button, input, textarea, select, [contenteditable]')) return;
  const nodeEl = e.target.closest('[data-mm-id]');
  if (nodeEl) {
   clearTimeout(host._clickEditTimer);
   clearTimeout(host._dblResetTimer);
   host._justDblClicked = true;
   host._dblResetTimer = setTimeout(() => {
    host._justDblClicked = false;
   }, 380);
   host._dblResetTimer?.unref?.();
   return void host.centerOnNode(nodeEl.dataset.mmId);
  }
  if (host.canEdit && host.doc) host.addNodeAtClientPoint(e.clientX, e.clientY);
 };
 host.canvasEl.oncontextmenu = e => {
  if (e.target.closest('input, textarea, select')) return;
  e.preventDefault();
  e.stopPropagation();
  host.openNodeContextMenu(e.clientX, e.clientY, e.target.closest('[data-mm-id]')?.dataset?.mmId || null);
 };
}

export function wireMindmapModalEvents(host, built) {
 host.modalHostEl.querySelector('[data-mm-mclose]')?.addEventListener('click', () => {
  host.modalKind = null;
  host.renderModal();
  if (built.node) host.canvasEl?.focus({preventScroll: true});
 });
 if (host.modalKind === 'report') {
  host.modalHostEl.querySelectorAll('[data-mm-rtab]').forEach(b =>
   b.addEventListener('click', () => {
    host.reportTab = b.dataset.mmRtab;
    host.renderModal();
   })
  );
  host.modalHostEl.querySelector('[data-mm-rcopy]')?.addEventListener('click', () => navigator.clipboard?.writeText?.(built.md));
  host.modalHostEl.querySelector('[data-mm-rdl]')?.addEventListener('click', () => {
   const blob = new Blob([built.html], {type: 'text/html;charset=utf-8'});
   const a = document.createElement('a');
   a.href = URL.createObjectURL(blob);
   a.download = `${host.doc.title || 'mindmap'}.html`;
   a.click();
   URL.revokeObjectURL(a.href);
  });
 } else if (host.modalKind === 'facilitate') {
  host.modalHostEl
   .querySelectorAll('[data-mm-perm]')
   .forEach(b => b.addEventListener('click', () => host.op({type: 'mindmap.settings', permissions: {editMode: b.dataset.mmPerm}})));
  host.modalHostEl
   .querySelector('[data-mm-votes]')
   ?.addEventListener('click', e => host.op({type: 'mindmap.settings', permissions: {allowVotes: e.currentTarget.dataset.mmVotes === '1'}}));
  host.modalHostEl.querySelectorAll('[data-mm-theme]').forEach(b => b.addEventListener('click', () => host.setThemeInstant(b.dataset.mmTheme)));
  host.modalHostEl.querySelectorAll('[data-mm-timer-set]').forEach(b =>
   b.addEventListener('click', () => {
    const ms = Number(b.dataset.mmTimerSet);
    host.op({type: 'mindmap.settings', timer: ms > 0 ? {endsAt: Date.now() + ms, durationMs: ms} : null});
   })
  );
  host.modalHostEl.querySelectorAll('[data-mm-wm]').forEach(b =>
   b.addEventListener('click', () => {
    const act = b.dataset.mmWm;
    if (act === 'none') return host.op({type: 'mindmap.settings', watermark: null});
    if (act === 'consid') return host.op({type: 'mindmap.settings', watermark: {preset: 'consid', text: '', style: 'center', opacity: 0.08}});
    const text = host.modalHostEl.querySelector('[data-mm-wm-text]')?.value?.trim() || '';
    host.op({type: 'mindmap.settings', watermark: text ? {preset: 'custom', text, style: 'center', opacity: 0.08} : null});
   })
  );
 } else if (host.modalKind === 'inspect' && built.node) {
  const inspectForm = host.modalHostEl.querySelector('[data-mm-inspect-form]');
  inspectForm?.addEventListener('keydown', e => {
   if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
    e.preventDefault();
    e.stopPropagation();
    inspectForm.requestSubmit();
   }
  });
  inspectForm?.addEventListener('submit', e => {
   e.preventDefault();
   const fd = new FormData(e.currentTarget);
   const tags = String(fd.get('tags') || '')
    .split(',')
    .map(t => t.trim())
    .filter(Boolean);
   host.op({
    type: 'node.update',
    id: built.node.id,
    text: String(fd.get('text') || '').trim() || built.node.text,
    description: String(fd.get('description') || ''),
    hiddenNotes: String(fd.get('hiddenNotes') || ''),
    tags
   });
   host.modalKind = null;
   host.renderModal();
   host.canvasEl?.focus({preventScroll: true});
  });
 }
}

export async function generateMindmapContextMap(host, dsl = '', opts = {}) {
 if (!host?.doc || !host.canEdit) return null;
 const roomCtx = typeof host.getRoomContextValue === 'function' ? host.getRoomContextValue() : {};
 const audienceView = Boolean(opts.audienceView ?? host.audienceView ?? roomCtx.audienceView);
 let items = Array.isArray(opts.items) ? opts.items : typeof host.getContextMapItems === 'function' ? await host.getContextMapItems(dsl) : null;
 if (!items && host.server) {
  try {
   const res = await fetch(`${host.server}/api/workspace/query`, {
    method: 'POST',
    credentials: 'same-origin',
    headers: typeof host.graphHeaders === 'function' ? host.graphHeaders() : {'content-type': 'application/json'},
    body: JSON.stringify({dsl, audienceView})
   });
   const data = await res.json().catch(() => null);
   if (res.ok && Array.isArray(data?.items)) items = data.items;
  } catch {
   // Faller tillbaka till lokal katalog utan servernätverk
  }
 }
 if (!items) {
  items = (host._graphCatalog?.items || []).map(it => ({
   id: it.id || it.roomId,
   title: it.title || it.label,
   itemType: it.kind || it.tool || 'koncept',
   appType: it.tool || null,
   tags: it.tags || [],
   visibilityPartition: it.visibilityPartition || 'office',
   status: it.status || 'gällande'
  }));
 }
 const built = buildContextMapFromDsl({
  dsl,
  title: opts.title || host.doc.title || 'Sammanhangskarta',
  items,
  viewerPrincipalId: opts.viewerPrincipalId || roomCtx.actorId || '',
  audienceView
 });
 const rootId = host.doc.rootId || 'root';
 for (const n of Object.values(host.doc.nodes || {})) {
  if (n && n.parentId === rootId && String(n.id).startsWith('ctx_')) {
   await host.op({type: 'node.delete', id: n.id});
  }
 }
 for (const op of built.ops) {
  await host.op(op.parentId === 'root' ? {...op, parentId: rootId} : op);
 }
 host.showToast?.(`Sammanhangskarta uppdaterad (${built.summary.totalItems} träffar) ✓`);
 return built;
}

export function wireMindmapBulkBar(host, ids) {
 host.bulkEl.onclick = e => {
  e.stopPropagation();
  const color = e.target.closest('[data-bulk-color]')?.dataset.bulkColor;
  if (color && host.canEdit) {
   for (const id of ids) host.op({type: 'node.update', id, color, recolorSubtree: false});
   return;
  }
  const act = e.target.closest('[data-bulk-act]')?.dataset.bulkAct;
  if (act === 'clear') {
   host.selectedIds = new Set(host.selected ? [host.selected] : []);
   host.render();
  } else if (act === 'tidy' || act === 'pack' || act === 'spread') void applyMindmapSpatialLayout(host, act, ids);
  else if (act === 'delete') host.bulkDeleteSelected();
  else if (act === 'to-board') {
   const items = ids.flatMap(id => collectMindmapSubtreeItems(host, id));
   host.dispatchEvent(
    new CustomEvent('studio-transfer', {
     bubbles: true,
     composed: true,
     detail: {sourceTool: 'mindmap', sourceRoomId: host.roomId, sourceTitle: host.doc?.title || 'Mindmap', targetTool: 'whiteboard', mode: 'copy', items}
    })
   );
  }
 };
}

/** Öppnar eller skapar 1:1 Live-Ark-projektion från Mindmap utan att belasta element.mjs. */
export async function openMindmapLiveArkProjection(host) {
 if (!host.roomId || !host.doc) return null;
 try {
  const csrf = typeof host.csrfHeaders === 'function' ? host.csrfHeaders() : {};
  const res = await fetch(`${host.server}/api/live-projection`, {
   method: 'POST',
   credentials: 'same-origin',
   headers: {...host.graphHeaders(), ...csrf, Accept: 'application/json'},
   body: JSON.stringify({sourceTool: 'mindmap', sourceRoomId: host.roomId, title: `${host.doc.title || 'Tankekarta'} · Live-Ark`})
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.ok) {
   const reason = data?.error || data?.message || (res.status === 419 ? 'Sessionen har gått ut (CSRF).' : `HTTP ${res.status}`);
   host.showToast(`Kunde inte starta Live-Ark: ${reason}`);
   return null;
  }
  if (data.adminKey && data.arkId && typeof localStorage?.setItem === 'function') {
   localStorage.setItem(`emergens.board.admin.${data.arkId}`, data.adminKey);
  }
  const targetUrl = data.adminUrl || data.joinUrl || `${host.server}/a/${data.arkId}`;
  const unhandled = host.dispatchEvent(
   new CustomEvent('concept-open-room', {
    bubbles: true,
    composed: true,
    cancelable: true,
    detail: {
     roomUuid: data.arkId,
     roomId: data.arkId,
     uuid: data.arkId,
     url: targetUrl,
     tool: 'ark',
     title: data.title || `${host.doc.title || 'Tankekarta'} · Live-Ark`
    }
   })
  );
  if (unhandled && typeof globalThis.open === 'function') globalThis.open(targetUrl, '_blank', 'noopener');
  host.showToast(data.reused ? 'Live-Ark 1:1 aktiv.' : 'Synkad 1:1 med Live-Ark ✓');
  return data;
 } catch (err) {
  const reason = err instanceof Error && err.message ? `: ${err.message}` : '';
  host.showToast(`Kunde inte nå servern för Live-Ark${reason}`);
  return null;
 }
}
