// Realtid, lokal lagring, kataloghantering, kommandon och hub-händelser för <emergens-source> (noll innerHTML, < 700 rader).

import {connectRealtime} from '../../realtime/client.mjs';
import {COMMAND_COLLECT_EVENT} from '../../suite/commands.mjs';
import {openShareQrModal, resolveShareInfo} from '../../suite/share.mjs';
import {bindRemoteBatchUndo} from '../../suite/tokens.mjs';
import {applySourceOp, applySourcePatch, createSourceState} from '../model.mjs';
import {sendSourceItemsToTarget} from './sourceMediaController.mjs';

const LOCAL_STARS_KEY = 'emergens.source.stars';
const LOCAL_DOCS_KEY = 'emergens.source.local.docs.v1';

export function loadLocalStars() {
 try {
  const arr = JSON.parse(localStorage.getItem(LOCAL_STARS_KEY) || '[]');
  return new Set(Array.isArray(arr) ? arr : []);
 } catch {
  return new Set();
 }
}

export function saveLocalStars(set) {
 try {
  localStorage.setItem(LOCAL_STARS_KEY, JSON.stringify([...set]));
 } catch {
  // Ignorera lagringsfel
 }
}

export function loadLocalDocs() {
 try {
  const raw = JSON.parse(localStorage.getItem(LOCAL_DOCS_KEY) || '{}');
  return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
 } catch {
  return {};
 }
}

export function saveLocalDocs(map) {
 try {
  const entries = Object.entries(map || {}).slice(-40);
  localStorage.setItem(LOCAL_DOCS_KEY, JSON.stringify(Object.fromEntries(entries)));
 } catch {
  // Ignorera lagringsfel
 }
}

export function saveLocalDoc(doc) {
 if (!doc?.id) return;
 const map = loadLocalDocs();
 map[doc.id] = {...doc, updatedAt: Date.now()};
 saveLocalDocs(map);
}

export function localCatalogEntries() {
 return Object.values(loadLocalDocs()).map(d => ({
  id: d.id,
  title: d.title || 'Concept | Source',
  objectCount: Object.keys(d.objects || {}).length,
  views: Array.isArray(d.views) ? d.views : [],
  starred: Boolean(d.starred),
  updatedAt: d.updatedAt || d.createdAt || Date.now(),
  access: {mode: 'private'},
  local: true
 }));
}

export function mergeSourceCatalogWithLocal(host, serverList = []) {
 const byId = new Map();
 for (const localEntry of localCatalogEntries()) byId.set(localEntry.id, localEntry);
 for (const srvEntry of serverList) {
  if (!srvEntry?.id) continue;
  const localEntry = byId.get(srvEntry.id);
  byId.set(srvEntry.id, {...srvEntry, starred: Boolean(srvEntry.starred || localEntry?.starred || host.localStars.has(srvEntry.id))});
 }
 return [...byId.values()];
}

export async function loadSourceCatalog(host) {
 host.catalogLoading = true;
 let serverList = [];
 try {
  if (host.getAttribute('server') !== 'local') {
   const res = await fetch(`${host.server}/api/sources`, {headers: host.authHeaders(), credentials: 'same-origin'});
   if (res.ok) {
    const list = await res.json().catch(() => []);
    if (Array.isArray(list)) serverList = list;
   }
  }
 } catch {
  // Ignorera nätverksfel – lokala källor visas fortfarande
 } finally {
  host.catalog = mergeSourceCatalogWithLocal(host, serverList);
  host.catalogLoading = false;
  host.render();
 }
}

export async function toggleSourceStar(host, sourceId) {
 if (!sourceId) return;
 const entry = host.catalog.find(c => c.id === sourceId);
 const currentlyStarred = entry ? host.isSourceStarred(entry) : host.doc?.id === sourceId ? Boolean(host.doc.starred) : host.localStars.has(sourceId);
 const nextStarred = !currentlyStarred;
 if (nextStarred) host.localStars.add(sourceId);
 else host.localStars.delete(sourceId);
 saveLocalStars(host.localStars);
 if (entry) entry.starred = nextStarred;
 const localMap = loadLocalDocs();
 if (localMap[sourceId]) {
  localMap[sourceId].starred = nextStarred;
  saveLocalDocs(localMap);
 }
 if (host.doc && host.roomId === sourceId) {
  await host.op({type: 'source.star', starred: nextStarred});
 } else {
  try {
   if (host.getAttribute('server') !== 'local' && !sourceId.startsWith('src_loc_')) {
    await fetch(`${host.server}/api/sources/${encodeURIComponent(sourceId)}/star`, {
     method: 'POST',
     headers: host.authHeaders({'content-type': 'application/json'}),
     credentials: 'same-origin',
     body: JSON.stringify({starred: nextStarred})
    });
   }
  } catch {
   // Behåll lokal stjärna
  }
  host.render();
 }
}

export function createLocalSourceDoc(host, {title = 'Concept | Source', template = 'blank'} = {}) {
 const id = `src_loc_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
 const doc = createSourceState({id, title: String(title || '').trim() || 'Concept | Source', template});
 saveLocalDoc(doc);
 host.modalKind = null;
 host.statusBanner = 'Skapade lokal källa (sparas i webbläsaren).';
 host.catalog = mergeSourceCatalogWithLocal(
  host,
  host.catalog.filter(c => !c.local)
 );
 host.openSourceRoom(doc.id);
}

export async function createNewSource(host, {title = 'Ny källa', template = 'blank'} = {}) {
 const cleanTitle = String(title || '').trim() || 'Concept | Source';
 if (host.getAttribute('server') === 'local') {
  createLocalSourceDoc(host, {title: cleanTitle, template});
  return;
 }
 try {
  const res = await fetch(`${host.server}/api/sources`, {
   method: 'POST',
   headers: host.authHeaders({'content-type': 'application/json'}),
   credentials: 'same-origin',
   body: JSON.stringify({title: cleanTitle, template})
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.id) {
   createLocalSourceDoc(host, {title: cleanTitle, template});
   return;
  }
  if (data.adminKey) localStorage.setItem(`emergens.board.admin.${data.id}`, data.adminKey);
  host.modalKind = null;
  await loadSourceCatalog(host);
  host.openSourceRoom(data.id);
 } catch {
  createLocalSourceDoc(host, {title: cleanTitle, template});
 }
}

export function connectSourceRealtime(host) {
 clearTimeout(host._connectRescueTimer);
 host._connectRescueTimer = null;
 host.rt?.close?.();
 host._unbindRemoteUndo?.();
 if (!host.roomId) return host.render();
 if (host.roomId.startsWith('src_loc_') || host.getAttribute('server') === 'local') {
  host.initLocalDoc(host.roomId);
  return;
 }
 const wsBase = host.server.replace(/^http/, 'ws');
 const ticket = host.getAttribute('ticket') || undefined;
 const adminKey = host.getAttribute('admin-key') || localStorage.getItem(`emergens.board.admin.${host.roomId}`) || undefined;
 const name = host.getAttribute('name') || localStorage.getItem('emergens.board.name') || 'Deltagare';
 const scheduleRescue = (ms = 900) => {
  if (host.doc || host._connectRescueTimer) return;
  host._connectRescueTimer = setTimeout(() => {
   host._connectRescueTimer = null;
   if (!host.doc && host.isConnected) host.initLocalDoc(host.roomId);
  }, ms);
 };
 let rt;
 try {
  rt = connectRealtime({
   url: `${wsBase}/ws`,
   room: host.roomId,
   hello: {ticket, adminKey, name},
   reducer: {apply: (doc, op, me) => applySourceOp(doc, op, me), patch: applySourcePatch}
  });
 } catch {
  host.initLocalDoc(host.roomId);
  return;
 }
 host.rt = rt;
 host._unbindRemoteUndo = bindRemoteBatchUndo(rt, host.history);
 host.trackCleanup(() => {
  rt?.close?.();
  host._unbindRemoteUndo?.();
  host._unbindRemoteUndo = null;
 });
 rt.on('status', st => {
  if ((st === 'reconnecting' || st === 'error') && !host.doc) scheduleRescue(900);
 });
 scheduleRescue(2500);
 rt.on('welcome', (msg, doc) => {
  clearTimeout(host._connectRescueTimer);
  host._connectRescueTimer = null;
  host.me = rt.me || msg?.you || null;
  host.docAccess = msg?.meta?.access ?? null;
  host.doc = doc;
  host.activeViewId = doc?.activeViewId || 'v_all';
  host.emitSourceUpdated();
  host.render();
 });
 rt.on('doc', doc => {
  host.doc = doc;
  host.emitSourceUpdated();
  host.render();
 });
 rt.on('signal', (kind, data) => {
  if (kind === 'access-changed' && data?.access) {
   host.docAccess = data.access;
   host.docBar?.sync();
  }
 });
}

export function handleSourceCommandCollect(host, e) {
 const collector = e.detail;
 if (!collector) return;
 collector.setCapability('openSearch', () => host.shell?.querySelector('[data-src-search], [data-hub-search]')?.focus?.());
 if (!host.doc) return;
 collector.setCapability('openQr', () => {
  const info = resolveShareInfo({
   roomId: host.roomId,
   tool: 'source',
   server: host.server,
   shareUrl: host.getAttribute('share-url') || '',
   code: host.getAttribute('room-code') || ''
  });
  openShareQrModal(host.shell || host.root, {
   title: `Dela & QR · ${host.doc?.title || 'Concept | Source'}`,
   ...info,
   onCopied: () => {
    host.statusBanner = 'Länk kopierad!';
    host.render();
   }
  });
 });
 const allObjs = Object.values(host.doc.objects || {});
 const picked = host.selectedIds?.size ? allObjs.filter(o => host.selectedIds.has(o.id)) : allObjs.filter(o => o.status === 'approved' || o.public);
 const transferPool = picked.length ? picked : allObjs;
 if (transferPool.length) {
  collector.setCapability('sendToTool', targetTool => sendSourceItemsToTarget(host, targetTool, transferPool));
  const subtitle = `${transferPool.length} objekt`;
  for (const t of [
   {tool: 'deck', label: 'Skicka till Deck', aliases: ['deck', 'slides']},
   {tool: 'whiteboard', label: 'Skicka till Board', aliases: ['board', 'whiteboard']},
   {tool: 'notes', label: 'Skicka till Notes', aliases: ['notes']},
   {tool: 'ark', label: 'Skicka till Ark', aliases: ['ark']}
  ]) {
   collector.addMoveAction({
    id: `source-send:${t.tool}`,
    title: t.label,
    subtitle,
    icon: '↗',
    aliases: t.aliases,
    run: () => sendSourceItemsToTarget(host, t.tool, transferPool)
   });
  }
 }
}

export function wireSourceHubEvents(host) {
 host.shell.querySelector('[data-hub-search]')?.addEventListener('input', e => {
  host.catalogSearch = e.target.value;
  host.render();
 });
 host.shell.querySelectorAll('[data-hub-filter]').forEach(btn =>
  btn.addEventListener('click', () => {
   host.catalogOnlyStarred = btn.dataset.hubFilter === 'starred';
   host.render();
  })
 );
 host.shell.querySelectorAll('[data-star-source]').forEach(btn =>
  btn.addEventListener('click', e => {
   e.stopPropagation();
   void toggleSourceStar(host, btn.dataset.starSource);
  })
 );
 host.shell.querySelectorAll('[data-open-source]').forEach(card =>
  card.addEventListener('click', e => {
   if (e.target.closest('button')) return;
   host.openSourceRoom(card.dataset.openSource);
  })
 );
 host.shell.querySelectorAll('[data-open-modal]').forEach(btn =>
  btn.addEventListener('click', () => {
   host.modalKind = btn.dataset.openModal;
   host.render();
  })
 );
 host.shell.querySelectorAll('[data-close-modal]').forEach(btn =>
  btn.addEventListener('click', () => {
   host.modalKind = null;
   host.render();
  })
 );
 host.shell.querySelector('[data-form="new-source"]')?.addEventListener('submit', e => {
  e.preventDefault();
  const fd = new FormData(e.target);
  void createNewSource(host, {title: String(fd.get('title') || 'Concept | Source'), template: String(fd.get('template') || 'blank')});
 });
}

export {COMMAND_COLLECT_EVENT};
