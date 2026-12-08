// Realtid, Block Bus-överföring, live-länkar, flik-livscykel (Löst utkast / Gällande) och kommandopalett för <emergens-studio> (noll innerHTML).

import {CONCEPT_LIFECYCLE_LABELS, createStudioTabLifecycleMeta, normalizeLifecycleStatus} from '../../core/conceptLifecycle.mjs';
import {connectRealtime} from '../../realtime/client.mjs';
import {computeLiveLinkUpdateOps, transferItemsToTargetOps} from '../../suite/convert.mjs';
import {openShareQrModal, resolveShareInfo} from '../../suite/share.mjs';
import {loadViewState, suiteName} from '../../suite/tokens.mjs';
import {applyStudioOp, applyStudioPatch, mergeStudioLocalView} from '../model.mjs';
import {TOOL_META} from './studioRenderer.mjs';

const LIFECYCLE_STORAGE_PREFIX = 'emergens.studio.lifecycle.';

export function loadStudioLifecycleMap(roomId) {
 if (!roomId || typeof localStorage === 'undefined') return {};
 try {
  const raw = JSON.parse(localStorage.getItem(`${LIFECYCLE_STORAGE_PREFIX}${roomId}`) || '{}');
  return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
 } catch {
  return {};
 }
}

export function saveStudioLifecycleMap(roomId, map) {
 if (!roomId || typeof localStorage === 'undefined') return;
 try {
  localStorage.setItem(`${LIFECYCLE_STORAGE_PREFIX}${roomId}`, JSON.stringify(map || {}));
 } catch {
  // Ignorera lagringsfel
 }
}

export function getStudioTabLifecycle(host, tab) {
 if (!tab || !tab.tabId) return null;
 const saved = host.tabLifecycleMap?.[tab.tabId];
 const boundConceptId = saved?.boundConceptId ?? tab.boundConceptId ?? null;
 const lifecycleStatus = normalizeLifecycleStatus(saved?.lifecycleStatus ?? tab.lifecycleStatus ?? 'draft');
 const unbound = saved ? Boolean(saved.unbound) : tab.unbound !== undefined ? Boolean(tab.unbound) : !boundConceptId;
 return {
  tabId: tab.tabId,
  tool: tab.tool,
  roomId: tab.roomId,
  title: tab.title,
  unbound,
  boundConceptId,
  boundConceptTitle: saved?.boundConceptTitle || tab.boundConceptTitle || '',
  lifecycleStatus
 };
}

export function markStudioTabAsUnbound(host, tab) {
 if (!tab?.tabId) return;
 const entry = createStudioTabLifecycleMeta({
  tabId: tab.tabId,
  tool: tab.tool,
  roomId: tab.roomId,
  title: tab.title,
  boundConceptId: null,
  lifecycleStatus: 'draft',
  actorId: host.me?.id || 'local'
 });
 host.tabLifecycleMap = {...(host.tabLifecycleMap || {}), [tab.tabId]: entry};
 saveStudioLifecycleMap(host.roomId, host.tabLifecycleMap);
}

export function bindStudioTabToConcept(host, tabId, {conceptId = '', conceptTitle = '', lifecycleStatus = 'active'} = {}) {
 const tab = (host.doc?.tabs || []).find(t => t.tabId === tabId);
 if (!tab) return null;
 const cleanTitle = String(conceptTitle || conceptId || tab.title).trim();
 const cleanId = String(conceptId || cleanTitle.toLowerCase().replace(/[^a-z0-9åäö_-]+/gi, '_')).trim();
 const status = normalizeLifecycleStatus(lifecycleStatus, {fallback: 'active'});
 const nextMap = {...(host.tabLifecycleMap || {})};
 if (status === 'active') {
  for (const [tid, prev] of Object.entries(nextMap)) {
   if (tid !== tabId && prev?.boundConceptId === cleanId && prev.lifecycleStatus === 'active') {
    nextMap[tid] = {...prev, lifecycleStatus: 'superseded'};
   }
  }
 }
 nextMap[tabId] = {
  ...createStudioTabLifecycleMeta({
   tabId: tab.tabId,
   tool: tab.tool,
   roomId: tab.roomId,
   title: tab.title,
   boundConceptId: cleanId,
   lifecycleStatus: status,
   actorId: host.me?.id || 'local'
  }),
  boundConceptTitle: cleanTitle
 };
 host.tabLifecycleMap = nextMap;
 saveStudioLifecycleMap(host.roomId, nextMap);
 host.dispatchEvent(
  new CustomEvent('studio-tab-concept-bound', {
   bubbles: true,
   composed: true,
   detail: {tabId, roomId: tab.roomId, tool: tab.tool, boundConceptId: cleanId, boundConceptTitle: cleanTitle, lifecycleStatus: status}
  })
 );
 const statusLabel = CONCEPT_LIFECYCLE_LABELS[status] || status;
 host.announceLive(`Fäste ${tab.title} på konceptet ${cleanTitle} (${statusLabel}).`);
 host.showToast(`Fäst på ”${cleanTitle}” · ${statusLabel} ✓`);
 return nextMap[tabId];
}

export function promoteStudioTabToActive(host, tabId) {
 const tab = (host.doc?.tabs || []).find(t => t.tabId === tabId);
 if (!tab) return null;
 const cur = getStudioTabLifecycle(host, tab);
 if (!cur || cur.unbound || !cur.boundConceptId) {
  host.bindingTabId = tabId;
  host.modalKind = 'bind-concept';
  host.render();
  return null;
 }
 return bindStudioTabToConcept(host, tabId, {
  conceptId: cur.boundConceptId,
  conceptTitle: cur.boundConceptTitle || cur.boundConceptId,
  lifecycleStatus: 'active'
 });
}

export function connectStudioRealtime(host) {
 host.rt?.close?.();
 if (!host.roomId) return null;
 const wsBase = host.server.replace(/^http/, 'ws');
 const ticket = host.getAttribute('ticket') || undefined;
 const adminKey = host.getAttribute('admin-key') || localStorage.getItem(`emergens.board.admin.${host.roomId}`) || undefined;
 const name = host.getAttribute('name') || 'Deltagare';
 const rt = connectRealtime({
  url: `${wsBase}/ws`,
  room: host.roomId,
  hello: {tool: 'studio', ticket, adminKey, name},
  reducer: {
   apply: (state, op, actor) => {
    const next = applyStudioOp(state, op);
    return next === state ? {ok: false, error: 'Ingen ändring'} : {ok: true, state: next};
   },
   patch: applyStudioPatch
  }
 });
 host.rt = rt;
 host.trackCleanup(() => {
  rt?.close?.();
  if (host.rt === rt) host.rt = null;
 });
 const applyLocalView = doc => {
  if (!doc) return doc;
  return mergeStudioLocalView(doc, loadViewState(host.roomId));
 };
 rt.on('welcome', (msg, initialDoc) => {
  host.me = msg?.me ?? rt.me;
  host.docAccess = msg?.meta?.access ?? host.docAccess;
  host.tabLifecycleMap = loadStudioLifecycleMap(host.roomId);
  const doc = initialDoc ?? msg?.doc ?? host.doc;
  host.doc = applyLocalView(doc);
  host.render();
 });
 rt.on('doc', doc => {
  host.doc = applyLocalView(doc);
  host.render();
 });
 rt.on('signal', (kind, data, from) => {
  if (kind === 'laser' && data?.tabId) {
   host.remoteLasers.set(String(from || 'peer'), {...data, at: Date.now()});
   host.renderLasers();
   return;
  }
  if (kind === 'access-changed' && data?.access) {
   host.docAccess = data.access;
   host.docBar?.sync();
  }
 });
 rt.on('saveState', state => {
  host.saveStatus = state;
  host.updateSaveChip();
 });
 return rt;
}

export async function handleStudioTransferEvent(host, e) {
 const detail = e.detail;
 if (!detail?.targetTool || !Array.isArray(detail.items)) return;
 e.preventDefault();
 e.stopPropagation();
 const srcTool = detail.sourceTool || '';
 const srcRoom = detail.sourceRoomId || '';
 const normalizedItems = detail.items.map(it => ({
  ...it,
  sourceTool: it.sourceTool || srcTool,
  sourceRoomId: it.sourceRoomId || srcRoom
 }));
 if (detail.mode === 'copy' || detail.mode === 'live') {
  const promise = deliverTransferToTool(host, detail.targetTool, normalizedItems, detail.targetTabId || null, {
   liveLink: detail.mode === 'live'
  });
  if (typeof detail.setResult === 'function') detail.setResult(promise);
  await promise;
  return;
 }
 host.pendingTransfer = {
  sourceTool: srcTool,
  sourceRoomId: srcRoom,
  targetTool: detail.targetTool,
  items: normalizedItems,
  targetTabId: detail.targetTabId || null
 };
 host.modalKind = 'transfer-mode';
 host.render();
}

export async function handleStudioConvertBoardEvent(host, e) {
 const detail = e.detail;
 if (!detail?.state) return;
 e.preventDefault();
 e.stopPropagation();
 const notes = Object.values(detail.state.notes || {});
 const items = notes.map(n => ({
  kind: n.kind || 'note',
  title: n.title || '',
  text: n.text || '',
  color: n.color || '#fef08a',
  sourceTool: detail.source || 'tool'
 }));
 if (!items.length) return;
 await deliverTransferToTool(host, 'whiteboard', items, null, {liveLink: false, createNew: true});
}

export function handleStudioSourceUpdatedEvent(host, e) {
 const detail = e.detail;
 const sourceRoomId = detail?.sourceRoomId || detail?.roomId;
 const sourceTool = detail?.sourceTool || detail?.tool || 'notes';
 if (!sourceRoomId || !detail?.doc) return;
 host.sourceDocs.set(sourceRoomId, {tool: sourceTool, doc: detail.doc});
 host._liveQueue.add(sourceRoomId);
 void drainStudioLiveLinkQueue(host);
}

export async function drainStudioLiveLinkQueue(host) {
 if (host._liveRunning) return;
 host._liveRunning = true;
 try {
  while (host._liveQueue.size > 0) {
   const nextIds = [...host._liveQueue];
   host._liveQueue.clear();
   for (const sourceRoomId of nextIds) {
    const info = host.sourceDocs.get(sourceRoomId);
    if (info?.doc) await propagateStudioLiveLinks(host, sourceRoomId, info.doc);
   }
  }
 } finally {
  host._liveRunning = false;
 }
}

export async function applyOpsToChild(childEl, ops, {fromLiveSync = false} = {}) {
 if (!childEl || !ops?.length) return false;
 if (fromLiveSync && typeof childEl.sendOp === 'function') {
  for (const op of ops) childEl.sendOp(op, {recordUndo: false, skipHistory: true, fromLiveSync: true});
  return true;
 }
 if (typeof childEl.op === 'function') {
  for (const op of ops) await childEl.op(op);
  return true;
 }
 if (typeof childEl.sendOp === 'function') {
  for (const op of ops) childEl.sendOp(op);
  return true;
 }
 if (childEl.rt?.op) {
  for (const op of ops) await childEl.rt.op(op);
  return true;
 }
 return false;
}

export async function propagateStudioLiveLinks(host, sourceRoomId, sourceDoc) {
 for (const el of host.paneElements.values()) {
  const targetRoomId = el.getAttribute('room') || el.getAttribute('board');
  if (!targetRoomId || targetRoomId === sourceRoomId) continue;
  const targetTool = el.tagName?.toLowerCase().replace('emergens-', '');
  if (!['mindmap', 'whiteboard', 'deck', 'notes', 'pulse', 'ark'].includes(targetTool)) continue;
  if (!el.doc) continue;
  const ops = computeLiveLinkUpdateOps(targetTool, el.doc, sourceRoomId, sourceDoc);
  if (ops.length) await applyOpsToChild(el, ops, {fromLiveSync: true});
  if (typeof el.onLiveSourceUpdated === 'function') el.onLiveSourceUpdated(sourceRoomId, sourceDoc);
 }
}

export async function reconcileStudioPaneLiveLinks(host, childEl) {
 if (!childEl) return;
 const ready = await waitForStudioPaneReady(host, childEl.getAttribute('room') || childEl.getAttribute('board'), 2400);
 if (!ready || !ready.doc) return;
 const targetRoomId = ready.getAttribute('room') || ready.getAttribute('board');
 const targetTool = ready.tagName?.toLowerCase().replace('emergens-', '');
 if (!['mindmap', 'whiteboard', 'deck', 'notes', 'pulse', 'ark'].includes(targetTool)) return;
 for (const el of host.paneElements.values()) {
  const r = el.getAttribute('room') || el.getAttribute('board');
  if (r && el.doc) {
   const t = el.tagName?.toLowerCase().replace('emergens-', '');
   host.sourceDocs.set(r, {tool: t, doc: el.doc});
  }
 }
 for (const [srcRoomId, info] of host.sourceDocs.entries()) {
  if (srcRoomId === targetRoomId || !info?.doc) continue;
  const ops = computeLiveLinkUpdateOps(targetTool, ready.doc, srcRoomId, info.doc);
  if (ops.length) await applyOpsToChild(ready, ops, {fromLiveSync: true});
  if (typeof ready.onLiveSourceUpdated === 'function') ready.onLiveSourceUpdated(srcRoomId, info.doc);
 }
}

export async function waitForStudioPaneReady(host, roomId, timeoutMs = 2400) {
 if (!roomId) return null;
 const started = Date.now();
 while (Date.now() - started < timeoutMs) {
  const el = host.findMountedChildByRoom(roomId);
  if (el && el.doc && (el.rt || typeof el.op === 'function' || typeof el.sendOp === 'function')) return el;
  await new Promise(r => setTimeout(r, 40));
 }
 return host.findMountedChildByRoom(roomId);
}

export async function deliverTransferToTool(host, targetTool, items, targetTabId = null, {liveLink = false, createNew = false} = {}) {
 let targetTab = createNew ? null : targetTabId ? host.doc.tabs.find(t => t.tabId === targetTabId) : host.doc.tabs.find(t => t.tool === targetTool);
 if (!targetTab) {
  const created = await host.createRoomOnHost(targetTool, 'blank', `${TOOL_META[targetTool]?.label || targetTool}`);
  const tabId = `tab_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
  if (host.doc.layout === '1') host.sendOp({type: 'studio:setLayout', layout: '2-col'});
  host.sendOp({
   type: 'studio:addTab',
   tabId,
   tool: targetTool,
   roomId: created.roomId,
   title: created.title,
   paneIndex: Math.max(0, host.doc.panes.length - 1)
  });
  targetTab = host.doc.tabs.find(t => t.tabId === tabId);
  if (targetTab) markStudioTabAsUnbound(host, targetTab);
 } else if (!host.doc.panes.includes(targetTab.tabId)) {
  if (host.doc.layout === '1') {
   host.sendOp({type: 'studio:setLayout', layout: '2-col'});
   host.sendOp({type: 'studio:activateTab', tabId: targetTab.tabId, paneIndex: 1});
  } else {
   host.sendOp({type: 'studio:activateTab', tabId: targetTab.tabId});
  }
 }

 const effectiveTool = targetTab?.tool || targetTool;
 for (const el of host.paneElements.values()) {
  const r = el.getAttribute('room') || el.getAttribute('board');
  if (r && el.doc) {
   const t = el.tagName?.toLowerCase().replace('emergens-', '');
   host.sourceDocs.set(r, {tool: t, doc: el.doc});
  }
 }
 const childEl = await waitForStudioPaneReady(host, targetTab?.roomId, 2600);
 const activeNotesPageId =
  effectiveTool === 'notes' && childEl?.doc?.activePageId && childEl.doc.pages?.[childEl.doc.activePageId] ? childEl.doc.activePageId : null;
 const ops = transferItemsToTargetOps(effectiveTool, items, {
  targetDoc: childEl?.doc || null,
  targetPageId: activeNotesPageId,
  tabId: effectiveTool === 'whiteboard' ? childEl?.activeTabId || 'tab_main' : 'tab_main',
  liveLink
 });
 const ok = await applyOpsToChild(childEl, ops);
 if (ok) {
  const count = ops.reduce((sum, op) => sum + (op.type === 'cell:batch' && Array.isArray(op.changes) ? op.changes.length : 1), 0);
  const noun = effectiveTool === 'ark' ? (count === 1 ? 'cell' : 'celler') : 'objekt';
  host.showToast(`${liveLink ? '⚡ Live-länkade' : 'Infogade'} ${count} ${noun} i ${targetTab.title}!`);
  return {
   ok: true,
   roomId: targetTab?.roomId || '',
   tabId: targetTab?.tabId || '',
   title: targetTab?.title || TOOL_META[effectiveTool]?.label || effectiveTool,
   tool: effectiveTool,
   open: () => {
    if (targetTab?.tabId && !host.doc.panes.includes(targetTab.tabId)) {
     host.sendOp({type: 'studio:activateTab', tabId: targetTab.tabId});
    }
    const mounted = host.findMountedChildByRoom(targetTab?.roomId);
    mounted?.scrollIntoView?.({behavior: 'smooth', block: 'nearest'});
    mounted?.focus?.();
   }
  };
 }
 host.showToast(`Kunde inte nå målpanelen (${targetTab?.title || effectiveTool}) — försök igen när den laddat.`);
 return {ok: false, error: `Kunde inte nå målpanelen (${targetTab?.title || effectiveTool}).`};
}

export function handleStudioCommandCollect(host, e) {
 const collector = e.detail;
 if (!collector || !host.doc) return;
 collector.setCapability('save', () => host.saveAll());
 collector.setCapability('getOpenTabs', () =>
  (host.doc?.tabs || []).map(t => ({
   id: t.roomId,
   roomId: t.roomId,
   tabId: t.tabId,
   tool: t.tool,
   title: t.title,
   badge: getStudioTabLifecycle(host, t)?.unbound ? 'Löst utkast' : 'Öppen flik'
  }))
 );
 collector.setCapability('openDoc', item => {
  const rid = item?.roomId || item?.id;
  if (!rid || !host.doc) return;
  const existing = (host.doc.tabs || []).find(t => t.roomId === rid);
  if (existing) {
   host.sendOp({type: 'studio:activateTab', tabId: existing.tabId, paneIndex: host.doc.activePaneIndex || 0});
   host.showToast(`Öppnade ${existing.title}`);
  } else {
   const tabId = `tab_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
   host.sendOp({
    type: 'studio:addTab',
    tabId,
    tool: item.tool || 'whiteboard',
    roomId: rid,
    title: item.title || item.tool || 'Länkat rum',
    paneIndex: host.doc.activePaneIndex || 0
   });
   const added = host.doc?.tabs?.find(t => t.tabId === tabId);
   if (added) markStudioTabAsUnbound(host, added);
   host.showToast(`Öppnade ${item.title || rid}`);
  }
 });
 collector.setCapability('newDoc', async ({tool = 'notes', title = ''} = {}) => {
  const targetTool = TOOL_META[tool] ? tool : 'notes';
  const label = String(title || '').trim() || TOOL_META[targetTool]?.label || targetTool;
  const created = await host.createRoomOnHost(targetTool, 'blank', label);
  const tabId = `tab_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
  host.sendOp({
   type: 'studio:addTab',
   tabId,
   tool: targetTool,
   roomId: created.roomId,
   title: created.title || label,
   paneIndex: host.doc.activePaneIndex || 0
  });
  const added = host.doc?.tabs?.find(t => t.tabId === tabId);
  if (added) markStudioTabAsUnbound(host, added);
  host.showToast(`Skapade ${created.title || label}`);
 });
 collector.setCapability('setTheme', id => host.setThemeInstant(id));

 collector.addLiveAction({
  id: 'laser',
  title: host.laserOn ? 'Stäng av Laserpekare' : 'Slå på Laserpekare',
  subtitle: 'Live pekare synlig över alla Studio-flikar (L)',
  icon: '🔴',
  badge: host.laserOn ? 'PÅ' : 'AV',
  active: host.laserOn,
  aliases: ['laser', 'pekare', 'pointer'],
  run: () => host.toggleLaser()
 });
 collector.addLiveAction({
  id: 'studio-demo-gallery',
  title: '✨ Concept Showcase · Demo-galleri (/demo)',
  subtitle: '6 körbara offline-demos i isolerad sandlåda',
  icon: '✨',
  aliases: ['demo', 'showcase', 'galleri'],
  run: () => host.openDemoGallery()
 });
 collector.addLiveAction({
  id: 'studio-qr',
  title: 'Space QR-kod & deltagarlänk',
  subtitle: 'Bjud in deltagare till hela arbetsytan',
  icon: '📱',
  aliases: ['space', 'studio', 'qr'],
  run: () => host.openStudioQrModal()
 });

 const activeTabId = host.doc.panes?.[host.doc.activePaneIndex || 0] || host.doc.tabs?.[0]?.tabId;
 const activeTab = (host.doc.tabs || []).find(t => t.tabId === activeTabId) || null;
 if (activeTab) {
  collector.addLiveAction({
   id: 'studio-bind-concept',
   title: '📌 Fäst aktiv flik på Koncept…',
   subtitle: 'Koppla löst utkast till Koncept och sätt status Gällande',
   icon: '📌',
   aliases: ['koncept', 'fäst', 'bind', 'gällande', 'unbound'],
   run: () => {
    host.bindingTabId = activeTab.tabId;
    host.modalKind = 'bind-concept';
    host.render();
   }
  });
 }

 for (const lay of [
  {id: '1', label: 'Enkel vy (1 panel)', aliases: ['1', 'single', 'enkel']},
  {id: '2-col', label: 'Dela 2 kolumner', aliases: ['2', '2-col', 'split', 'left', 'right']},
  {id: '3-col', label: 'Dela 3 kolumner', aliases: ['3', '3-col']},
  {id: '2x2', label: 'Rutnät 2×2', aliases: ['2x2', 'grid']},
  {id: 'sidebar', label: 'Sidopanel-layout', aliases: ['sidebar', 'sida']}
 ]) {
  collector.addMoveAction({
   id: `layout:${lay.id}`,
   title: `Layout: ${lay.label}`,
   subtitle: 'Ändra Studio split-screen',
   icon: '◫',
   badge: host.doc.layout === lay.id ? 'Aktiv' : '',
   active: host.doc.layout === lay.id,
   aliases: lay.aliases,
   run: () => host.sendOp({type: 'studio:setLayout', layout: lay.id})
  });
 }
 if (activeTab) {
  collector.addMoveAction({
   id: 'duplicate-split',
   title: `Duplicera flik ”${activeTab.title}” i split`,
   subtitle: 'Visa samma flik i en ny panel bredvid',
   icon: '⧉',
   aliases: ['split', 'duplicate', 'duplicera'],
   run: () => {
    const newTabId = `tab_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
    host.sendOp({type: 'studio:duplicateTab', tabId: activeTab.tabId, newTabId});
   }
  });
  if (activeTab.roomId) {
   collector.addMoveAction({
    id: 'popout',
    title: `Pop-out ”${activeTab.title}” i nytt fönster`,
    subtitle: 'Öppna aktiv flik i eget webbläsarfönster',
    icon: '↗',
    aliases: ['popout', 'pop-out', 'fonster', 'fönster'],
    run: () => globalThis.open?.(`${host.apiBase}/rooms/${encodeURIComponent(activeTab.roomId)}`, '_blank', 'noopener')
   });
  }
 }

 collector.addCommands([
  {
   id: 'laser',
   trigger: '/laser',
   icon: '🔴',
   label: 'Växla Laserpekare',
   category: 'Dela & Live',
   desc: 'Slå på eller av delad laserpekare i Space',
   aliases: ['pekare', 'pointer'],
   run: () => host.toggleLaser()
  },
  {
   id: 'layout',
   trigger: '/layout',
   icon: '◫',
   label: 'Byt Space-layout',
   category: 'Skapa & Vy',
   desc: 'Växla mellan 1, 2-col, 3-col, 2x2 eller sidebar',
   syntax: '/layout [1|2-col|3-col|2x2|sidebar]',
   aliases: ['split', 'vy'],
   getSubItems: (_ctx, q) => {
    const items = ['1', '2-col', '3-col', '2x2', 'sidebar'].map(id => ({
     id: `lay:${id}`,
     title: `Layout ${id}`,
     subtitle: 'Sätt aktiv panel-layout',
     icon: '◫',
     badge: host.doc.layout === id ? 'Aktiv' : '',
     active: host.doc.layout === id,
     aliases: [id],
     run: () => host.sendOp({type: 'studio:setLayout', layout: id})
    }));
    return q ? items.filter(it => it.id.includes(q.toLowerCase())) : items;
   },
   run: (_ctx, args) => {
    const lay = String(args || '')
     .trim()
     .toLowerCase();
    if (['1', '2-col', '3-col', '2x2', 'sidebar'].includes(lay)) {
     host.sendOp({type: 'studio:setLayout', layout: lay});
     return;
    }
    return {openSubView: true};
   }
  }
 ]);
}

export function handleStudioQuerySources(host, e) {
 const docs = e.detail?.docs;
 if (!Array.isArray(docs) || !host.doc) return;
 const seen = new Set(docs.map(d => `${d.tool}:${d.roomId}`));
 for (const tab of host.doc.tabs || []) {
  const mounted = host.findMountedChildByRoom(tab.roomId);
  const cached = host.sourceDocs.get(tab.roomId);
  const doc = mounted?.doc || cached?.doc;
  if (!doc) continue;
  const key = `${tab.tool}:${tab.roomId}`;
  if (seen.has(key)) continue;
  seen.add(key);
  docs.push({tool: tab.tool, roomId: tab.roomId, title: tab.title, doc});
 }
}

export function handleStudioOpenRoom(host, e) {
 const detail = e.detail;
 if (!detail?.roomId || !host.doc) return;
 e.stopPropagation();
 const focusTarget = mounted => {
  if (!mounted) return;
  if (detail.entityId && typeof mounted.focusEntityRef === 'function') mounted.focusEntityRef(detail.entityId);
  mounted.scrollIntoView?.({behavior: 'smooth', block: 'nearest'});
  mounted.focus?.();
 };
 const existing = (host.doc.tabs || []).find(t => t.roomId === detail.roomId);
 if (existing) {
  const openIdx = (host.doc.panes || []).indexOf(existing.tabId);
  if (openIdx >= 0) {
   host.doc.activePaneIndex = openIdx;
   host.workspaceEl?.querySelectorAll('.s-pane').forEach(p => p.classList.toggle('active', Number(p.dataset.paneIdx) === openIdx));
   focusTarget(host.findMountedChildByRoom(existing.roomId));
  } else {
   host.sendOp({type: 'studio:activateTab', tabId: existing.tabId, paneIndex: host.doc.activePaneIndex || 0});
   if (detail.entityId) void waitForStudioPaneReady(host, existing.roomId, 2400).then(focusTarget);
  }
  host.showToast(`Fokuserade ${existing.title}`);
 } else {
  const tabId = `tab_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
  host.sendOp({
   type: 'studio:addTab',
   tabId,
   tool: detail.tool || 'whiteboard',
   roomId: detail.roomId,
   title: detail.label || detail.tool || 'Länkat rum',
   paneIndex: host.doc.activePaneIndex || 0
  });
  const added = host.doc?.tabs?.find(t => t.tabId === tabId);
  if (added) markStudioTabAsUnbound(host, added);
  if (detail.entityId) void waitForStudioPaneReady(host, detail.roomId, 2400).then(focusTarget);
  host.showToast(`Öppnade ${detail.label || detail.roomId}`);
 }
}

export function openStudioQr(host) {
 const {joinUrl, code} = resolveShareInfo({
  roomId: host.roomId,
  tool: 'studio',
  server: host.server,
  shareUrl: host.getAttribute('share-url') || '',
  code: host.getAttribute('room-code') || ''
 });
 openShareQrModal(host.modalHostEl, {
  title: `Dela & QR · ${suiteName()}`,
  joinUrl,
  code,
  extraText: `Skanna QR-koden eller skicka länken för att bjuda in till hela ${suiteName()}-arbetsytan.`,
  onCopied: () => host.showToast('Länk kopierad!')
 });
}
