// Kommandopalett, sökning, Magic Finder, live-widgets, rumskontext och skickning mellan verktyg.

import {openDemoGalleryModal} from '../../suite/demoGalleryModal.mjs';
import {readCsrfHeaders} from '../../suite/toastCoalescer.mjs';
import {transferItemsToTargetOps} from '../../suite/convert.mjs';
import {buildWidgetUpdateOp, parseTimerEditSpec} from '../../suite/liveWidgets.mjs';
import {buildWorkspaceEmbedContext} from '../../suite/workspaceEmbedBridge.mjs';
import {openShareQrModal, resolveShareInfo} from '../../suite/share.mjs';
import {matchesSearchFilter, openMagicFinder} from '../../suite/tokens.mjs';
import {createDemoSandboxSession, resetDemoSandbox} from '../demoGallery.mjs';
import {cellKey} from '../formula.mjs';
import {extractArkRangeTable} from '../model.mjs';
import {hasArkEditLog} from '../timeline.mjs';

const safeStr = v => (v === null || v === undefined ? '' : String(v));

/** Registrerar Ark-åtgärder och kapaciteter i den gemensamma kommandopaletten. */
export function handleCommandCollect(host, e) {
 const collector = e.detail;
 if (!collector || !host.doc) return;
 collector.setCapability('openShortcuts', () => host.openShortcutsModal());
 collector.setCapability('openQr', () => {
  const info = resolveShareInfo({
   roomId: host.roomId || host.doc.id,
   tool: 'ark',
   server: host.server,
   shareUrl: host.getAttribute('share-url') || ''
  });
  openShareQrModal(host.root, {
   title: `Dela ${host.doc.title}`,
   joinUrl: info.joinUrl,
   code: info.code
  });
 });
 collector.setCapability('export', () => {
  host.modalKind = 'report';
  host.render();
 });
 collector.setCapability('save', () => void host.saveNow());
 collector.setCapability('search', () => host.openSearch());
 collector.setCapability('openClipboard', () => host.openClipboardHistory());
 collector.addMoveAction({
  id: 'ark-live-board',
  title: 'Synka 1:1 med Live-Board',
  subtitle: 'Speglar rader, sektioner, itemMeta och formler live mot Board',
  icon: '⇄',
  aliases: ['board', 'live-board', 'synka', '1:1'],
  run: () => void startLiveBoardProjection(host)
 });
 collector.addMoveAction({
  id: 'ark-send:notes-live',
  title: 'Länka markering till Notes (live)',
  subtitle: `Urval: ${host.selectionRangeRef()}`,
  icon: 'bolt',
  aliases: ['notes', 'anteckning', 'live'],
  run: () => sendSelectionTo(host, 'notes', 'live')
 });
 collector.addLiveAction?.({
  id: 'ark:toggle-calc-filter',
  title: 'Filtrera beräkningsrader (med formel)',
  subtitle: 'Alt+Shift+F',
  icon: 'ƒx',
  aliases: ['berakningar', 'formler', 'filter'],
  run: () => host.toggleCalcRowFilter()
 });
 collector.addLiveAction?.({
  id: 'ark:cycle-xray-lens',
  title: 'Växla Röntgenlins (Pilar / Härkomst / Känslighet / Död kod)',
  subtitle: 'Alt+Shift+X',
  icon: 'eye',
  aliases: ['rontgen', 'xray', 'harkomst', 'override', 'kanslighet', 'dodkod'],
  run: () => host.cycleXrayLens()
 });
 collector.addLiveAction?.({
  id: 'ark:semantic-organize',
  title: 'Strukturera markerade celler',
  subtitle: `Urval: ${host.selectionRangeRef()} (/strukturera)`,
  icon: 'sparkles',
  aliases: ['strukturera', 'ordna', 'stada', 'tidy', 'par', 'gruppera', 'transponera'],
  run: () => host.runSemanticOrganize()
 });
 if (hasArkEditLog(host.doc)) {
  collector.addLiveAction?.({
   id: 'ark:toggle-timeline',
   title: 'Visa eller dölj historiktidslinje (/tidslinje)',
   subtitle: 'Alt+T',
   icon: 'history',
   aliases: ['tidslinje', 'historik', 'tidsresa', 'timeline'],
   run: () => host.toggleTimelinePopup?.()
  });
 }
 collector.addLiveAction?.({
  id: 'ark:toggle-show-formulas',
  title: 'Visa/dölj formler (=) i cellerna',
  subtitle: 'Ctrl+`',
  icon: '=',
  aliases: ['formler', 'raw'],
  run: () => {
   const nextShow = !host.calcRowPrefs.showFormulas;
   host.updateCalcRowPrefs(
    {showFormulas: nextShow},
    {
     toast: nextShow ? 'Visar formler (=) i cellerna' : 'Visar beräknade värden'
    }
   );
  }
 });
 if (host.lastOverwritten?.items?.length) {
  collector.addLiveAction?.({
   id: 'ark:evict-overwritten',
   title: `Flytta undan senast överskrivna värden (${host.lastOverwritten.items.length} st)`,
   subtitle: host.lastOverwritten.rangeRef,
   icon: '↪',
   aliases: ['flytta', 'undan', 'overskrivna', 'evict'],
   run: () => host.evictLastOverwritten({cycle: Boolean(host.lastEvictPlacement)})
  });
 }
 collector.addLiveAction?.({
  id: 'ark:demo-gallery',
  title: 'Concept Showcase · Demo-galleri (/demo)',
  subtitle: '6 körbara offline-demos i isolerad sandlåda',
  icon: 'sparkles',
  aliases: ['demo', 'showcase', 'galleri'],
  run: () => openDemoGallery(host)
 });
 for (const t of [
  {tool: 'deck', label: 'Skicka markering till Deck'},
  {tool: 'whiteboard', label: 'Skicka markering till Board'},
  {tool: 'notes', label: 'Skicka markering till Notes'}
 ]) {
  collector.addMoveAction({
   id: `ark-send:${t.tool}`,
   title: t.label,
   subtitle: `Urval: ${host.selectionRangeRef()}`,
   icon: '↗',
   aliases: [t.tool],
   run: () => sendSelectionTo(host, t.tool)
  });
 }
}

export function getSearchPeople(host) {
 const map = new Map();
 const sheet = host.activeSheet?.();
 if (sheet) {
  for (const [colIdx, colMeta] of Object.entries(sheet.columns || {})) {
   if (colMeta?.type !== 'person') continue;
   for (let r = 1; r < sheet.rowCount; r++) {
    const name = safeStr(sheet.cells?.[cellKey(Number(colIdx), r)]?.raw).trim();
    if (name) map.set(name, name);
   }
  }
 }
 for (const peer of host.rt?.peers?.values?.() || []) {
  if (peer?.name) map.set(peer.id || peer.name, peer.name);
 }
 return [...map.entries()].map(([id, name]) => ({id, name}));
}

export function getRoomTimerValue(host, id) {
 if (id && id !== 'room') return null;
 const t = host.doc?.timer;
 if (!t || !Number.isFinite(Number(t.endsAt))) return null;
 const rem = Math.max(0, Number(t.endsAt) - Date.now());
 return {
  ...t,
  running: t.running !== undefined ? Boolean(t.running) : rem > 0,
  durationMs: Number(t.durationMs) || 0
 };
}

export function getRoomContextValue(host) {
 const peerList = Array.isArray(host.rt?.peers) ? host.rt.peers : [...(host.rt?.peers?.values?.() || [])];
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
 for (const p of peerList) addOnline(p);
 const onlineCount = Math.max(1, onlineIds.size || peerList.length + (host.me ? 1 : 0));
 const shareInfo = resolveShareInfo({
  roomId: host.roomId || host.doc?.id || '',
  tool: 'ark',
  server: host.server,
  shareUrl: host.getAttribute('share-url') || ''
 });
 return buildWorkspaceEmbedContext(
  {
   doc: host.doc,
   actorId: host.me?.id || host.me?.userId || host.me?.name || '',
   actor: host.me || null,
   onlineCount,
   onlineParticipants: [...onlineMap.values()],
   participants: getSearchPeople(host),
   joinUrl: shareInfo.joinUrl
  },
  host
 );
}

export function handleLiveWidgetAction(host, act) {
 if (!act || !host.doc) return;
 if (host.isTimeTraveling()) {
  host.showTimeTravelReadOnlyToast();
  return;
 }
 if (act.kind === 'timer' && (!act.id || act.id === 'room')) {
  const isAdmin = host.me?.role === 'admin' || !host.rt;
  if (!isAdmin) return;
  const now = Date.now();
  const cur = host.doc.timer;
  const curRem = cur?.endsAt ? Math.max(0, Number(cur.endsAt) - now) : 0;
  if (act.action === 'set') {
   const parsed = act.durationMs ? {durationMs: Number(act.durationMs), label: act.label} : parseTimerEditSpec(act.spec, now);
   if (!parsed || !(parsed.durationMs > 0)) return;
   const ms = Math.max(1000, Math.round(parsed.durationMs));
   return host.sendOp({
    type: 'ark:setTimer',
    timer: {
     endsAt: now + ms,
     durationMs: ms,
     label: act.label ?? cur?.label ?? ''
    }
   });
  }
  if (act.action === 'start') {
   const ms = curRem > 0 ? curRem : Number(act.durationMs) || 300_000;
   return host.sendOp({
    type: 'ark:setTimer',
    timer: {
     endsAt: now + ms,
     durationMs: ms,
     label: cur?.label || act.label || ''
    }
   });
  }
  if (act.action === 'add') {
   const delta = Number(act.deltaMs) || 60_000;
   const nextRem = Math.max(1000, curRem + delta);
   const dur = Math.max(Number(cur?.durationMs) || 0, nextRem);
   return host.sendOp({
    type: 'ark:setTimer',
    timer: {
     endsAt: now + nextRem,
     durationMs: dur,
     label: cur?.label || act.label || ''
    }
   });
  }
  if (act.action === 'pause' || act.action === 'reset') {
   return host.sendOp({type: 'ark:setTimer', timer: null});
  }
  return;
 }
 const roomCtx = getRoomContextValue(host);
 const op = buildWidgetUpdateOp(act, roomCtx);
 if (!op) return;
 if (op.now === undefined) op.now = Date.now();
 return host.sendOp(op);
}

export function applySearchState(host) {
 if (!host.shell || !host._searchCtrl) return;
 const active = host._searchCtrl.isActive();
 const f = host._searchCtrl.getState();
 host.shell.dataset.searchActive = active ? 'on' : 'off';
 host.shell.dataset.searchMode = f.mode || 'dim';
 const sheet = host.activeSheet?.();
 const evalCells = host.evaluatedSheet(sheet?.id).cells || {};
 const matchedEls = [];
 let total = 0;

 for (const tr of host.shell.querySelectorAll('.a-row[data-row]')) {
  let rowHasMatch = false;
  for (const td of tr.querySelectorAll('.a-cell[data-key]')) {
   const key = td.dataset.key;
   const cell = sheet?.cells?.[key];
   const rec = evalCells[key];
   if (!cell && !rec?.display) {
    td.dataset.searchMatch = active ? 'false' : 'true';
    delete td.dataset.searchCurrent;
    continue;
   }
   total++;
   const type = rec?.error ? 'error' : cell?.kpi ? 'kpi' : rec?.isFormula ? 'formula' : typeof rec?.numeric === 'number' ? 'number' : 'text';
   const searchText = [key, cell?.raw, rec?.display, cell?.kpiLabel].filter(Boolean).join(' ');
   const matched = !active || matchesSearchFilter({searchText, type}, f);
   td.dataset.searchMatch = matched ? 'true' : 'false';
   delete td.dataset.searchCurrent;
   if (matched) {
    rowHasMatch = true;
    if (active) matchedEls.push(td);
   }
  }
  tr.dataset.rowMatch = !active || rowHasMatch ? 'true' : 'false';
 }

 host._searchCtrl.setStats(active ? matchedEls.length : 0, total, host._searchCursor);
 if (active && matchedEls.length) {
  const idx = Math.min(host._searchCursor, matchedEls.length - 1);
  matchedEls[idx].dataset.searchCurrent = 'true';
 }
}

export function focusSearchMatch(host, idx) {
 host._searchCursor = idx;
 applySearchState(host);
 const cur = host.shell?.querySelector('[data-search-current="true"]');
 if (cur) {
  const col = Number(cur.dataset.col);
  const row = Number(cur.dataset.row);
  if (Number.isInteger(col) && Number.isInteger(row)) {
   host.setSelection(col, row, false);
  }
  cur.scrollIntoView?.({
   behavior: 'smooth',
   block: 'center',
   inline: 'center'
  });
 }
}

export function openFinder(host) {
 if (!host.root || !host.doc) return;
 openMagicFinder({
  mountEl: host.root,
  targetTool: 'ark',
  apiBase: host.apiBase,
  getSourceDocs: () => {
   const docs = [
    {
     tool: 'ark',
     roomId: host.roomId || host.doc.id,
     title: host.doc.title,
     doc: host.doc
    }
   ];
   host.dispatchEvent(
    new CustomEvent('studio-query-sources', {
     bubbles: true,
     composed: true,
     detail: {docs}
    })
   );
   return docs;
  },
  onInsert: async (prepared, mode) => {
   const sheet = host.activeSheet?.();
   if (!sheet) return;
   const ops = transferItemsToTargetOps('ark', prepared, {
    targetDoc: host.doc,
    sheetId: sheet.id,
    startCol: host.activeCell.col,
    startRow: host.activeCell.row,
    liveLink: mode === 'live'
   });
   for (const op of ops) host.sendOp(op);
   if (ops.length) host.showToast(mode === 'live' ? `Live-länkade data i ${sheet.name}!` : `Infogade data i ${sheet.name}!`);
  }
 });
}

export function sendSelectionTo(host, targetTool, mode = null) {
 const sheet = host.activeSheet?.();
 if (!sheet) return;
 const rangeStr = host.selectionRangeRef();
 const bounds = host.selectionBounds();
 const isSingle = bounds.c1 === bounds.c2 && bounds.r1 === bounds.r2;
 const evalCells = host.evaluatedSheet(sheet.id).cells || {};
 const sourceRoomId = host.roomId || host.doc.id;
 let items = [];

 if (isSingle) {
  const k = cellKey(bounds.c1, bounds.r1);
  const cell = sheet.cells?.[k];
  const rec = evalCells[k];
  const colHdr = sheet.cells?.[cellKey(bounds.c1, 0)]?.raw || sheet.columns?.[String(bounds.c1)]?.title || '';
  const rowLbl = sheet.cells?.[cellKey(0, bounds.r1)]?.raw || '';
  const label = cell?.kpiLabel || [rowLbl, colHdr].filter(Boolean).join(' · ') || `${sheet.name} ${k}`;
  const sourceTitle = `${sheet.name} · ${k}${label && label !== `${sheet.name} ${k}` ? ` (${label})` : ''}`;
  const cellText = rec?.display !== undefined && rec?.display !== null ? String(rec.display) : safeStr(cell?.raw);
  items = [
   {
    kind: 'note',
    title: label,
    items: [cellText],
    sourceTool: 'ark',
    sourceRoomId,
    sourceEntityId: `${sheet.id}!${k}`,
    sourceTitle,
    blockKind: 'kpi'
   }
  ];
 } else {
  const tbl = extractArkRangeTable(host.doc, sheet.id, rangeStr);
  items = [
   {
    kind: 'table',
    title: `${host.doc.title} · ${sheet.name} (${rangeStr})`,
    headers: tbl.headers,
    items: tbl.headers,
    rows: tbl.rows,
    sourceTool: 'ark',
    sourceRoomId,
    sourceEntityId: `${sheet.id}!${rangeStr}`,
    sourceTitle: `${sheet.name} · ${rangeStr}`,
    blockKind: 'table'
   }
  ];
 }

 const ev = new CustomEvent('studio-transfer', {
  bubbles: true,
  composed: true,
  cancelable: true,
  detail: {
   sourceTool: 'ark',
   sourceRoomId,
   sourceTitle: host.doc?.title || 'Ark',
   targetTool,
   ...(mode === 'copy' || mode === 'live' ? {mode} : {}),
   items
  }
 });
 host.dispatchEvent(ev);
 if (!ev.defaultPrevented && mode === 'live') {
  host.showToast('Öppna i Concept | Space för live-länkning mellan Ark och Notes');
 }
 host.modalKind = null;
 host.render();
}

/** Startar eller öppnar en 1:1 live-projektion mellan aktivt Ark-blad och Concept | Board. */
export async function startLiveBoardProjection(host) {
 const sheet = host.activeSheet?.();
 const roomId = host.roomId || host.doc?.id;
 if (!sheet || !roomId) return null;
 try {
  const headers = {'content-type': 'application/json', Accept: 'application/json', ...readCsrfHeaders(document)};
  const tkt = host.getAttribute('ticket') || '';
  const adm = host.getAttribute('admin-key') || localStorage.getItem(`emergens.board.admin.${roomId}`) || '';
  if (tkt) headers.authorization = `Bearer ${tkt}`;
  if (adm) headers['x-admin-key'] = adm;
  const res = await fetch(`${host.server}/api/live-projection`, {
   method: 'POST',
   credentials: 'same-origin',
   headers,
   body: JSON.stringify({
    sourceTool: 'ark',
    sourceRoomId: roomId,
    sourceSubId: sheet.id,
    title: `${host.doc?.title || 'Ark'} · Live-Board`
   })
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.ok) {
   const reason = data?.error || data?.message || (res.status === 419 ? 'Sessionen har gått ut (CSRF).' : `HTTP ${res.status}`);
   host.showToast(`Kunde inte starta Live-Board-synk: ${reason}`);
   return null;
  }
  if (data.adminKey && data.boardId) localStorage.setItem(`emergens.board.admin.${data.boardId}`, data.adminKey);
  const targetUrl = data.adminUrl || data.joinUrl || `${host.server}/b/${data.boardId}`;
  const openBoard = () => {
   const unhandled = host.dispatchEvent(
    new CustomEvent('concept-open-room', {
     bubbles: true,
     composed: true,
     cancelable: true,
     detail: {
      roomUuid: data.boardId,
      roomId: data.boardId,
      uuid: data.boardId,
      url: targetUrl,
      tool: 'whiteboard',
      title: data.title || `${host.doc?.title || 'Ark'} · Live-Board`
     }
    })
   );
   if (unhandled && typeof globalThis.open === 'function') globalThis.open(targetUrl, '_blank', 'noopener');
  };
  host.showToast(data.reused ? 'Live-Board 1:1 aktiv.' : 'Synkad 1:1 med Live-Board', {
   label: 'Öppna Board ↗',
   onClick: openBoard
  });
  openBoard();
  return data;
 } catch (err) {
  const reason = err instanceof Error && err.message ? `: ${err.message}` : '';
  host.showToast(`Kunde inte nå servern för Live-Board-synk${reason}`);
  return null;
 }
}

/** Öppnar Concept Showcase Demo-galleriet (ren DOM). */
export function openDemoGallery(host) {
 return openDemoGalleryModal(host.root, {
  activeDemoId: host.demoSession?.id || null,
  onSelectDemo: demoId => {
   launchDemoSandbox(host, demoId);
  }
 });
}

/** Startar ett isolerat offline-demo i Arks sandlåda utan att påverka användarens dokument. */
export function launchDemoSandbox(host, demoId) {
 const session = createDemoSandboxSession(demoId);
 if (!session?.docs?.ark) {
  host.showToast('Kunde inte ladda valt demo.');
  return false;
 }
 if (!host.demoSession && host.doc) {
  host._demoReturnDoc = {doc: host.doc, saveState: host.saveState};
 }
 host.demoSession = session;
 host.doc = session.docs.ark;
 host.clearFxDirtyState?.();
 host.saveState = 'local';
 host._evalCache = null;
 host._mcCache = null;
 host._multiverseCache = null;
 host._evalDocRef = null;
 host.closeAllPopovers?.();
 host.render();
 host.showToast(`Demo-läge aktivt: ${session.bundle.title}`);
 return true;
}

/** Återställer aktivt demo till deterministiskt utgångsläge. */
export function resetDemoSandboxUi(host) {
 if (!host.demoSession) return false;
 resetDemoSandbox(host.demoSession);
 host.doc = host.demoSession.docs.ark;
 host.clearFxDirtyState?.();
 host._evalCache = null;
 host._mcCache = null;
 host._multiverseCache = null;
 host._evalDocRef = null;
 host.render();
 host.showToast('Demo återställt');
 return true;
}

/** Avslutar demo-läget och återgår till användarens vanliga dokument. */
export function closeDemoSandboxUi(host) {
 if (!host.demoSession) return false;
 const prev = host._demoReturnDoc;
 host.demoSession = null;
 host._demoReturnDoc = null;
 host._evalCache = null;
 host._mcCache = null;
 host._multiverseCache = null;
 host._evalDocRef = null;
 if (prev?.doc) {
  host.doc = prev.doc;
  host.clearFxDirtyState?.();
  host.saveState = prev.saveState || 'saved';
  host.render();
 } else {
  host.initLocalDoc();
 }
 host.showToast('Stängde demo-läge');
 return true;
}
