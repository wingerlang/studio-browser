// Grafkatalog, live-widgets, live-källor och bilduppladdning för Concept | Notes.

import {buildNotesPersonLinkOps, scanNotesDocForPersonLinks} from '../../core/personLinker.mjs';
import {evaluateSyncMathOrBuiltin} from '../../protocol/graph.mjs';
import {renderRichConceptHtml} from '../../suite/conceptChips.mjs';
import {evalGraphExpression, fetchGraphCatalog, queryLiveSpaceDocs} from '../../suite/graphClient.mjs';
import {getHostAdapter} from '../../suite/hostAdapter.mjs';
import {buildWidgetUpdateOp, parseTimerEditSpec} from '../../suite/liveWidgets.mjs';
import {loadIgnoredPersonKeys, openPersonLinkerModal, saveIgnoredPersonKeys} from '../../suite/personLinkerModal.mjs';
import {buildWorkspaceEmbedContext} from '../../suite/workspaceEmbedBridge.mjs';
import {resolveShareInfo} from '../../suite/share.mjs';
import {toolShortName} from '../../suite/tokens.mjs';
import {canEditNotes} from '../model.mjs';

const safeCell = v => (v === null || v === undefined ? '' : String(v));

export function ensureNotesGraphCatalog(el, force = false) {
 if (el._graphCatalog && !force) return el._graphCatalog;
 if (el._catalogLoading) return el._graphCatalog;
 el._catalogLoading = true;
 fetchGraphCatalog({
  server: el.server,
  getHeaders: () => el.graphHeaders(),
  queryDocs: queryLiveSpaceDocs(el),
  force
 })
  .then(cat => {
   el._graphCatalog = cat;
   if (!el.isEditingFocusedElement()) el.render();
  })
  .catch(() => {})
  .finally(() => {
   el._catalogLoading = false;
  });
 return el._graphCatalog;
}

export async function resolveNotesGraphTokensAsync(el, tokens = []) {
 const missing = tokens.filter(t => !el.graphResolved.has(t) && !el._graphPending.has(t));
 if (!missing.length) return;
 for (const t of missing) el._graphPending.add(t);
 try {
  let changed = false;
  const queryDocs = queryLiveSpaceDocs(el);
  for (const raw of missing) {
   const isMustache = raw.startsWith('{{') && raw.endsWith('}}');
   const expr = isMustache ? raw.slice(2, -2) : raw;
   const data = await evalGraphExpression(expr, {
    server: el.server,
    getHeaders: () => el.graphHeaders(),
    queryDocs
   }).catch(() => null);
   if (data?.matched) {
    el.graphResolved.set(raw, data.display ?? '');
    changed = true;
   } else {
    el.graphResolved.set(raw, raw);
   }
  }
  if (changed && !el.isEditingFocusedElement()) el.render();
 } catch {
  // Ignorera offline-fel
 } finally {
  for (const t of missing) el._graphPending.delete(t);
 }
}

export function getNotesRoomTimerValue(el, id) {
 if (id && id !== 'room') return null;
 const t = el.doc?.timer;
 if (!t || !Number.isFinite(Number(t.endsAt))) return null;
 const rem = Math.max(0, Number(t.endsAt) - Date.now());
 return {
  ...t,
  running: t.running !== undefined ? Boolean(t.running) : rem > 0,
  durationMs: Number(t.durationMs) || 0
 };
}

export function getNotesRoomContextValue(el) {
 const map = new Map();
 const add = p => {
  if (!p) return;
  const name = String(p.displayName || p.name || p.handle || p.id || '').trim();
  const id = String(p.id || p.userId || name).trim();
  if (!id || !name) return;
  if (!map.has(id)) map.set(id, {id, name});
 };
 add(el.me);
 const peers = [...(el.remotePeers?.values?.() || el.rt?.peers?.values?.() || [])];
 for (const p of peers) add(p);
 for (const p of el.getSearchPeople()) add(p);
 const onlineIds = new Set();
 const onlineMap = new Map();
 const addOnline = p => {
  if (!p) return;
  onlineIds.add(p.cid || p.id || p.name || 'me');
  const name = String(p.displayName || p.name || p.handle || p.id || '').trim();
  const id = String(p.id || p.userId || name).trim();
  if (id && name && !onlineMap.has(id)) onlineMap.set(id, {id, name, online: true});
 };
 if (el.me) addOnline(el.me);
 for (const p of peers) addOnline(p);
 return buildWorkspaceEmbedContext(
  {
   doc: el.doc,
   actorId: el.me?.id || el.me?.userId || el.me?.name || '',
   actor: el.me || null,
   onlineCount: Math.max(1, onlineIds.size || peers.length + (el.me ? 1 : 0)),
   onlineParticipants: [...onlineMap.values()],
   participants: [...map.values()],
   roomUrl: resolveShareInfo({
    roomId: el.roomId,
    tool: 'notes',
    server: el.server,
    shareUrl: el.getAttribute('share-url') || '',
    code: el.getAttribute('room-code') || ''
   }).joinUrl
  },
  el
 );
}

export function updateNotesOnlineChips(el) {
 if (!el.root) return;
 const label = `${getNotesRoomContextValue(el).onlineCount} online`;
 for (const chip of el.root.querySelectorAll('.c-chip-online')) {
  const lbl = chip.querySelector('.c-chip-lbl');
  if (lbl && lbl.textContent !== label) lbl.textContent = label;
  if (chip.dataset?.chipPlain !== undefined) chip.dataset.chipPlain = label;
 }
}

export function handleNotesWidgetAction(el, act) {
 if (!act || !el.doc) return;
 const widgetId = act.id || act.widgetId || '';
 const isRoomTimer = act.kind === 'room-timer' || (act.kind === 'timer' && (widgetId === 'room' || /^@timer$/i.test(String(act.raw || ''))));
 if (isRoomTimer) {
  if (!el.isAdmin) return;
  const cur = el.doc?.timer || null;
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
   return el.sendOp({
    type: 'note:setTimer',
    timer: {endsAt: now + ms, durationMs: ms, label: lbl}
   });
  }
  if (act.action === 'start') {
   const ms = curRem > 0 ? curRem : Number(act.durationMs) || 300_000;
   return el.sendOp({
    type: 'note:setTimer',
    timer: {
     endsAt: now + ms,
     durationMs: ms,
     label: act.label || cur?.label || ''
    }
   });
  }
  if (act.action === 'add') {
   const delta = Number(act.deltaMs) || 60_000;
   const nextRem = Math.max(1000, curRem + delta);
   const dur = Math.max(Number(cur?.durationMs) || 0, nextRem);
   return el.sendOp({
    type: 'note:setTimer',
    timer: {
     endsAt: now + nextRem,
     durationMs: dur,
     label: cur?.label || act.label || ''
    }
   });
  }
  if (act.action === 'pause' || act.action === 'reset') {
   return el.sendOp({type: 'note:setTimer', timer: null});
  }
  return;
 }
 const roomCtx = getNotesRoomContextValue(el);
 const op = buildWidgetUpdateOp(act, roomCtx);
 if (!op) return;
 if (act.pageId && !op.pageId) op.pageId = act.pageId;
 return el.sendOp(op);
}

export function renderRichNotesHtmlForElement(el, raw) {
 const str = safeCell(raw);
 ensureNotesGraphCatalog(el);
 if (str.includes('{{') || str.includes('[[ref:') || /@(?:konst|const|offices|kontor)\b/i.test(str) || /@[A-Za-zÅÄÖåäö_][A-Za-z0-9ÅÄÖåäö_.-]*\./i.test(str)) {
  const uncached = [];
  const tokenRe =
   /\{\{[\s\S]*?\}\}|\[\[ref:(?:ark|konst|const|entra):[^\]]+\]\](?:\.[A-Za-zÅÄÖåäö0-9_.-]+)?|@(?:konst|const)\.[a-zA-ZåäöÅÄÖ_][a-zA-Z0-9åäöÅÄÖ_.-]*|(?:^|(?<=[^A-Za-z0-9ÅÄÖåäö_.]))@(?:(?:offices|kontor)(?:\.[A-Za-zÅÄÖåäö0-9_.-]+)*|[A-Za-zÅÄÖåäö_][A-Za-z0-9ÅÄÖåäö_.-]*\.(?:KC|CS|team|reports|directReports|medarbetare|manager|chef|office|kontor|email|mail|epost|upn|role|roll|title|jobTitle|department|dept|avdelning|name|displayName|namn|handle))/gi;
  for (const m of str.matchAll(tokenRe)) {
   const match = m[0];
   if (el._livingProse?.resolveTokenForRender?.(match)?.ok) continue;
   if (
    evaluateSyncMathOrBuiltin(match, {
     constants: el._graphCatalog?.constants
    })?.matched
   )
    continue;
   if (!el.graphResolved.has(match)) uncached.push(match);
  }
  if (uncached.length) void el.resolveGraphTokensAsync(uncached);
 }
 return renderRichConceptHtml(str, {
  graphResolved: el.graphResolved,
  catalog: el._livingProse ? {...(el._graphCatalog || {}), livingProseResolve: tok => el._livingProse.resolveTokenForRender(tok)} : el._graphCatalog,
  getWidgetState: id => el.getWidgetStateValue(id),
  getRoomTimer: id => getNotesRoomTimerValue(el, id),
  getRoomContext: () => getNotesRoomContextValue(el)
 });
}

export async function uploadNotesWorkspaceImage(el, file) {
 if (!file) return null;
 try {
  const fd = new FormData();
  fd.append('file', file);
  fd.append('title', String(file.name || 'Bild').replace(/\.[^.]+$/, ''));
  const hdrs = {...el.graphHeaders(), ...el.csrfHeaders()};
  delete hdrs['content-type'];
  const res = await fetch(`${el.apiBase}/api/workspace/media`, {
   method: 'POST',
   credentials: 'same-origin',
   headers: hdrs,
   body: fd
  });
  if (!res.ok) return null;
  const data = await res.json().catch(() => null);
  const asset = data?.asset || data;
  if (!asset?.url) return null;
  globalThis.dispatchEvent?.(new CustomEvent('concept-catalog-dirty'));
  void ensureNotesGraphCatalog(el, true);
  return {url: asset.url, title: asset.title || file.name || 'Bild'};
 } catch {
  return null;
 }
}

export function syncLiveTableBlock(el, pageId, blockId, {silent = false} = {}) {
 const page = el.doc?.pages?.[pageId];
 const blk = page?.blocks?.find(b => b.id === blockId);
 const refToken = blk?.liveRef?.refToken;
 if (!page || !blk || !refToken || !canEditNotes(el.doc, el.me, page)) return Promise.resolve(false);
 return evalGraphExpression(refToken, {
  server: el.server,
  getHeaders: () => el.graphHeaders(),
  queryDocs: queryLiveSpaceDocs(el)
 })
  .then(res => {
   const tbl = res?.rawResult?.__table ? res.rawResult : null;
   if (!tbl) {
    if (!silent) el.showToast('Kunde inte hämta tabell från källan.');
    return false;
   }
   const nextHeaders = (tbl.headers || []).map(safeCell);
   const nextRows = (tbl.tableRows || []).map(r => (Array.isArray(r) ? r.map(safeCell) : []));
   const same =
    JSON.stringify(nextHeaders) === JSON.stringify((blk.headers || []).map(safeCell)) &&
    JSON.stringify(nextRows) === JSON.stringify((blk.rows || []).map(r => (Array.isArray(r) ? r.map(safeCell) : [])));
   if (!same) {
    el.sendOp({
     type: 'block:update',
     pageId,
     blockId,
     kind: 'table',
     headers: nextHeaders.length ? nextHeaders : blk.headers,
     rows: nextRows
    });
    el.render();
   }
   if (!silent) el.showToast(`Synkade ${nextRows.length} rader ✓`);
   return true;
  })
  .catch(() => {
   if (!silent) el.showToast('Kunde inte synka tabellen.');
   return false;
  });
}

export async function insertLiveTableFromCatalogItem(el, pageId, blockId, item, {replaceEmpty = true} = {}) {
 const page = el.doc?.pages?.[pageId];
 if (!page || !item || !canEditNotes(el.doc, el.me, page)) return false;
 let headers = Array.isArray(item.headers) ? item.headers.map(safeCell) : [];
 let rows = Array.isArray(item.rows) ? item.rows.map(r => (Array.isArray(r) ? r.map(safeCell) : [])) : [];
 const refToken = String(item.insertText || '').trim();

 if ((!headers.length || !rows.length) && refToken) {
  const res = await evalGraphExpression(refToken, {
   server: el.server,
   getHeaders: () => el.graphHeaders(),
   queryDocs: queryLiveSpaceDocs(el)
  }).catch(() => null);
  if (res?.rawResult?.__table) {
   headers = (res.rawResult.headers || []).map(safeCell);
   rows = (res.rawResult.tableRows || []).map(r => (Array.isArray(r) ? r.map(safeCell) : []));
  } else if (res?.ok && res.matched) {
   headers = [safeCell(item.rangeName || item.label || 'Värde')];
   rows = [[safeCell(res.display ?? res.value ?? '')]];
  }
 }
 if (!headers.length) headers = ['Kolumn 1', 'Kolumn 2'];
 if (!rows.length) rows = [headers.map(() => '')];

 const isStream = item.kind === 'stream';
 const liveRef = {
  sourceTool: isStream ? 'stream' : 'ark',
  sourceRoomId: safeCell(item.docId || item.streamId || item.id),
  sourceTitle: [safeCell(item.docTitle || item.title), safeCell(item.rangeName || item.slug)].filter(Boolean).join(' · ') || safeCell(item.label),
  rangeId: safeCell(item.rangeId || ''),
  rangeName: safeCell(item.rangeName || item.title || ''),
  refToken
 };

 const curBlk = page.blocks?.find(b => b.id === blockId);
 const isFreshEmptyTbl = curBlk?.kind === 'table' && !curBlk.liveRef && (curBlk.rows || []).every(r => Array.isArray(r) && r.every(c => !safeCell(c).trim()));
 const isEmptyText = curBlk && (curBlk.kind === 'paragraph' || curBlk.kind === 'heading') && !safeCell(curBlk.text).trim();

 el._tablePickerBlockId = null;
 if (replaceEmpty && curBlk && (isEmptyText || isFreshEmptyTbl)) {
  el.sendOp({type: 'block:update', pageId, blockId: curBlk.id, kind: 'table', headers, rows, liveRef});
  el.render();
 } else {
  const newId = `blk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
  const idx = page.blocks ? page.blocks.findIndex(b => b.id === blockId) : -1;
  el.sendOp({type: 'block:add', pageId, id: newId, kind: 'table', headers, rows, liveRef, index: idx >= 0 ? idx + 1 : undefined});
 }
 el.showToast(`Live-tabell infogad (${liveRef.sourceTitle || 'Källa'}) ✓`);
 return true;
}

export function onNotesLiveSourceUpdated(el) {
 if (!el.doc) return;
 for (const page of Object.values(el.doc.pages || {})) {
  for (const blk of page?.blocks || []) {
   if (blk?.kind === 'table' && blk.liveRef?.refToken) {
    void syncLiveTableBlock(el, page.id, blk.id, {silent: true});
   }
  }
 }
 const staleTokens = [];
 for (const key of el.graphResolved.keys()) {
  if (key.includes('ref:ark:') || key.startsWith('{{')) {
   staleTokens.push(key);
  }
 }
 if (staleTokens.length === 0) {
  el._livingProse?.syncDom?.(el.shell);
  return;
 }
 for (const key of staleTokens) el.graphResolved.delete(key);
 el._graphCatalog = null;
 if (!el.isEditingFocusedElement()) {
  el.render();
 } else {
  el.patchDomFromDoc(el.doc, el.doc);
 }
 void el.resolveGraphTokensAsync(staleTokens);
}

export function openLiveSourceForBlock(el, pageId, blockId) {
 const page = el.doc?.pages?.[pageId];
 const blk = page?.blocks?.find(b => b.id === blockId);
 const lr = blk?.liveRef;
 if (!lr?.sourceRoomId) return false;
 const ev = new CustomEvent('studio-open-room', {
  bubbles: true,
  composed: true,
  cancelable: true,
  detail: {
   roomId: lr.sourceRoomId,
   tool: lr.sourceTool || 'notes',
   label: lr.sourceTitle || '',
   entityId: lr.sourceEntityId || ''
  }
 });
 el.dispatchEvent(ev);
 if (!ev.defaultPrevented) {
  const label = [toolShortName(lr.sourceTool) || lr.sourceTool || 'Källa', lr.sourceTitle].filter(Boolean).join(' · ');
  el.showToast(`Live-källa: ${label}`);
 }
 return true;
}

export function unlinkLiveBlock(el, pageId, blockId) {
 const page = el.doc?.pages?.[pageId];
 const blk = page?.blocks?.find(b => b.id === blockId);
 if (!page || !blk?.liveRef || !canEditNotes(el.doc, el.me, page)) return false;
 el.sendOp({type: 'block:update', pageId, blockId, liveRef: null});
 el.showToast('Live-länk bortkopplad — blocket är nu statiskt');
 return true;
}

export async function refreshNotesDataSource(el, pageId, block) {
 const cfg = block.sourceConfig || {};
 const sourceType = cfg.sourceType || getHostAdapter().usersSourceKey || 'users';
 try {
  const qs = cfg.roomId ? `?room=${encodeURIComponent(cfg.roomId)}` : '';
  const res = await fetch(`${el.apiBase}/api/data-sources/${encodeURIComponent(sourceType)}${qs}`, {
   headers: {Accept: 'application/json'}
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  el.sendOp({
   type: 'block:syncDataSource',
   pageId,
   blockId: block.id,
   headers: data.headers || block.headers,
   rows: data.rows || []
  });
  el.showToast(`Synkade ${data.rows?.length ?? 0} rader från ${cfg.label || sourceType}`);
 } catch (err) {
  el.showToast(`Kunde inte hämta datakälla (${err?.message || 'fel'})`);
 }
}

/** Skannar och länkar personnamn i öppet Notes-dokument via den delade disambigueringsmodalen. */
export async function openNotesPersonLinker(el) {
 if (!el.doc || !canEditNotes(el.doc, el.me)) {
  el.showToast('Skrivskyddat läge — kan inte länka personer.');
  return;
 }
 const catalog =
  el._graphCatalog ||
  (await fetchGraphCatalog({
   server: el.server,
   getHeaders: () => el.graphHeaders(),
   queryDocs: queryLiveSpaceDocs(el)
  }).catch(() => null));
 if (catalog) el._graphCatalog = catalog;
 const storageKey = `concept.personLinker.ignored.notes.${el.roomId || el.doc.id}`;
 const ignoredKeys = loadIgnoredPersonKeys(storageKey);
 const viewModeScope = el.doc.viewMode === 'notebook' && el.doc.activePageId ? el.doc.activePageId : null;
 const {candidates} = scanNotesDocForPersonLinks(el.doc, catalog, {pageId: viewModeScope, ignoredKeys});
 openPersonLinkerModal(el.root, {
  title: el.doc.title || 'Notes',
  candidates,
  directoryOrCatalog: catalog,
  ignoredKeys,
  onApply: ({decisions, viewMode, ignoredKeys: nextIgnored}) => {
   saveIgnoredPersonKeys(storageKey, nextIgnored);
   const ops = buildNotesPersonLinkOps(el.doc, candidates, decisions, {viewMode});
   for (const op of ops) el.sendOp(op);
   if (ops.length > 0) {
    el.showToast(`Länkade personer i ${ops.length} ${ops.length === 1 ? 'block' : 'block'}`);
   } else if (nextIgnored.length !== ignoredKeys.length) {
    el.showToast('Sparade ignorerade namn');
   }
  }
 });
}
