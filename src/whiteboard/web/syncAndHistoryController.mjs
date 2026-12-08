// Realtidsanslutning, historik/undo, spara-status, närvaro och muspekare för Concept | Board (0 .innerHTML).

import {escHtml} from '../../core/sanitize.mjs';
import {connectRealtime} from '../../realtime/client.mjs';
import {syncIdleFooter} from '../../suite/docStats.mjs';
import {bindRemoteBatchUndo, describeSaveState} from '../../suite/tokens.mjs';
import {applyOp, applyPatch} from '../model.mjs';
import {boardClientId, playBoardChime, SESSION, STORE} from './boardConstants.mjs';
import {confetti, countdown, toast} from './fx.mjs';
import {icon} from './icons.mjs';

const esc = escHtml;
const reducer = {apply: (doc, op, me) => applyOp(doc, op, me), patch: applyPatch};

export function askBoardName(el) {
 return new Promise(resolve => {
  const layer = el.$('.layer');
  const suggested = STORE.getItem('emergens.board.name') ?? '';
  el._setNodeHtml(
   layer,
   `<div class="modal-backdrop"><form class="modal join" aria-labelledby="join-title">
 <div class="join-mark" aria-hidden="true">${icon('boardMark', 22)}</div>
 <h2 id="join-title">${esc(el.meta?.title ?? 'Gå med')}</h2>
 <p class="muted">${el.meta?.peers ? `${el.meta.peers} är redan här.` : 'Du är först på plats!'} Vad ska de andra se på din muspekare?</p>
 <label class="field"><span>Ditt namn</span><input name="name" autocomplete="name" maxlength="40" required value="${esc(suggested)}" placeholder="Förnamn Efternamn"></label>
 <button class="btn primary big" type="submit">Hoppa in</button>
 ${el.meta?.loginUrl ? `<div class="or"><span>eller</span></div><a class="btn ms" href="${esc(el.meta.loginUrl)}"><span class="ms-logo" aria-hidden="true"></span>Logga in med Microsoft / Teams</a>` : ''}
</form></div>`
  );
  const form = layer.querySelector('form');
  const input = form.querySelector('input');
  setTimeout(() => input.focus(), 30);
  form.addEventListener('submit', e => {
   e.preventDefault();
   const name = input.value.trim();
   if (!name) return;
   el._setNodeHtml(layer, '');
   resolve(name);
  });
 });
}

export async function startBoardConnection(el) {
 const id = el.boardId;
 if (!id) return;
 el.loadLocalDevicePins();
 try {
  const res = await fetch(`${el.server}/api/boards/${id}`);
  if (!res.ok) throw new Error((await res.json()).error ?? 'Boardet finns inte.');
  el.meta = await res.json();
 } catch (error) {
  return el.fatal(error.message);
 }
 const hello = {clientId: boardClientId()};
 const ticket = el.getAttribute('ticket');
 const session = SESSION.getItem(`emergens.board.session.${id}`);
 const adminKey = el.adminKey;
 if (adminKey) hello.adminKey = adminKey;
 if (ticket) hello.ticket = ticket;
 else if (session) hello.session = session;
 else {
  const name = el.getAttribute('name') || STORE.getItem('emergens.board.name');
  hello.name = name || (await askBoardName(el));
 }
 connectBoardRealtime(el, hello);
}

export function connectBoardRealtime(el, hello) {
 el.loadLocalDevicePins();
 const rt = connectRealtime({url: `${el.server.replace(/^http/, 'ws')}/ws`, room: el.boardId, hello, reducer});
 el.rt = rt;
 bindRemoteBatchUndo(rt, el.history, {
  getActorId: () => el.me?.id,
  onBatch: info => {
   if (info?.label) toast(el.boardEl, `✓ ${info.label} — Ctrl+Z ångrar`);
  }
 });
 rt.on('status', status => {
  el.boardEl.dataset.state = status;
  el.renderTopbar();
  el.renderTabs();
 });
 rt.on('welcome', (msg, initialDoc) => {
  el.me = msg.you;
  el.docAccess = msg?.meta?.access ?? el.docAccess;
  if (msg.session) SESSION.setItem(`emergens.board.session.${el.boardId}`, msg.session);
  if (hello.name) STORE.setItem('emergens.board.name', hello.name);
  if (initialDoc) {
   if (initialDoc.settings?.lastFx?.id) el.rememberFxId(initialDoc.settings.lastFx.id);
   el.doc = initialDoc;
   el.queueRender();
  }
  if (!el.ready) {
   el.ready = true;
   requestAnimationFrame(() => el.fit(false));
   el.dispatchEvent(new CustomEvent('board-ready', {detail: {me: el.me, board: el.boardId}}));
   if (el.isAdmin && !STORE.getItem('emergens.board.tip.admin')) {
    toast(el.boardEl, 'Du är facilitator – klicka Facilitera för rundor, röstning och export.', {ms: 5500});
    STORE.setItem('emergens.board.tip.admin', '1');
   }
  }
 });
 rt.on('doc', doc => {
  const prevSeq = el.doc?.seq ?? -1;
  el.doc = doc;
  if (doc?.seq !== prevSeq) el.lastActivityAt = Date.now();
  el.checkIncomingFx(doc);
  el.queueRender();
  el.dispatchEvent(new CustomEvent('board-change', {detail: {seq: doc.seq}}));
  el.dispatchEvent(new CustomEvent('studio-source-updated', {bubbles: true, composed: true, detail: {tool: 'whiteboard', roomId: el.boardId, doc: el.doc}}));
 });
 rt.on('peers', () => {
  for (const [cid, node] of el.cursorEls) {
   if (!rt.peers.has(cid)) {
    node.remove();
    el.cursorEls.delete(cid);
   }
  }
  el.renderTopbar();
  el.renderTabs();
  el.renderParticipantsDrawer();
  el.updateOnlineChips();
  el.followTick();
 });
 rt.on('cursors', c => {
  if (c && Object.keys(c).length) el.lastActivityAt = Date.now();
  updateBoardCursors(el, c);
 });
 rt.on('signal', (kind, data, from) => onBoardSignal(el, kind, data, from));
 rt.on('rejected', error => error && toast(el.boardEl, error, {tone: 'warn'}));
 rt.on('error', (message, fatal) => {
  if (!fatal) return toast(el.boardEl, message, {tone: 'warn'});
  if (hello.session && /Sessionen|biljett|Biljett/.test(message)) {
   SESSION.removeItem(`emergens.board.session.${el.boardId}`);
   el.rt.close();
   delete hello.session;
   askBoardName(el).then(name => connectBoardRealtime(el, {...hello, name}));
   return;
  }
  el.fatal(message);
 });
 rt.on('rtt', () => el.renderStatus());
 rt.on('patch', () => {
  if (!el.rt?.flushNow && (el.rt?.pendingCount ?? 0) === 0 && el.saveState === 'dirty') {
   el.saveState = 'saved';
   updateBoardSaveBtn(el);
  }
 });
 rt.on('saveState', state => {
  const next = state || 'saved';
  clearTimeout(el._saveStateTimer);
  if (next === 'saving') {
   el._saveStateTimer = setTimeout(() => {
    if (el.saveState === 'dirty' || el.saveState === 'saving') {
     el.saveState = 'saving';
     updateBoardSaveBtn(el);
    }
   }, 350);
   return;
  }
  el.saveState = next;
  updateBoardSaveBtn(el);
 });
 clearInterval(el.clock);
 el.clock = setInterval(() => {
  el.renderGhostBanner();
  el.renderTimerTick();
  el.renderTimePoll();
  el.renderNudge();
 }, 500);
}

export function buildBoardUndoEntry(el, operation) {
 if (!el.doc || !operation?.type) return null;
 const run = opToRun => el.op(opToRun, {skipHistory: true});
 const t = operation.type;
 if (t === 'note.create') return {undo: () => run({type: 'note.delete', id: operation.id}), redo: () => run(operation)};
 if (t === 'note.delete') {
  const prev = el.doc.notes?.[operation.id];
  return prev ? {undo: () => run({type: 'note.create', ...prev}), redo: () => run(operation)} : null;
 }
 if (t === 'note.update' && operation.patch) {
  const prev = el.doc.notes?.[operation.id];
  if (!prev) return null;
  const prevPatch = Object.fromEntries(Object.keys(operation.patch).map(k => [k, prev[k]]));
  return {undo: () => run({type: 'note.update', id: operation.id, patch: prevPatch}), redo: () => run(operation)};
 }
 if (t === 'note.pick' || t === 'note.unpick')
  return {undo: () => run({type: t === 'note.pick' ? 'note.unpick' : 'note.pick', id: operation.id}), redo: () => run(operation)};
 if (t === 'section.create') return {undo: () => run({type: 'section.delete', id: operation.id}), redo: () => run(operation)};
 if (t === 'section.delete') {
  const prev = el.doc.sections?.[operation.id];
  if (!prev) return null;
  const copy = {...prev};
  const childNoteIds = Object.values(el.doc.notes ?? {})
   .filter(n => n.sectionId === prev.id)
   .map(n => n.id);
  return {
   undo: async () => {
    const r = await run({type: 'section.create', ...copy});
    for (const nid of childNoteIds) await run({type: 'note.update', id: nid, patch: {sectionId: prev.id}});
    return r?.ok !== false;
   },
   redo: () => run(operation)
  };
 }
 if (t === 'section.update' && operation.patch) {
  const prev = el.doc.sections?.[operation.id];
  if (!prev) return null;
  const prevPatch = Object.fromEntries(Object.keys(operation.patch).map(k => [k, prev[k]]));
  return {undo: () => run({type: 'section.update', id: operation.id, patch: prevPatch}), redo: () => run(operation)};
 }
 if (t === 'connector.create') return {undo: () => run({type: 'connector.delete', id: operation.id}), redo: () => run(operation)};
 if (t === 'connector.delete') {
  const prev = el.doc.connectors?.[operation.id];
  return prev ? {undo: () => run({type: 'connector.create', ...prev}), redo: () => run(operation)} : null;
 }
 if (t === 'connector.update' && operation.patch) {
  const prev = el.doc.connectors?.[operation.id];
  if (!prev) return null;
  const prevPatch = Object.fromEntries(Object.keys(operation.patch).map(k => [k, prev[k]]));
  return {undo: () => run({type: 'connector.update', id: operation.id, patch: prevPatch}), redo: () => run(operation)};
 }
 if (t === 'tab.rename') {
  const prevTab = el.doc.settings?.tabs?.find(tab => tab.id === operation.id);
  return prevTab ? {undo: () => run({type: 'tab.rename', id: operation.id, title: prevTab.title}), redo: () => run(operation)} : null;
 }
 if (t === 'board.title') {
  const prevTitle = el.doc.title;
  return {undo: () => run({type: 'board.title', title: prevTitle}), redo: () => run(operation)};
 }
 if (t === 'board.settings' && operation.patch) {
  const prevPatch = Object.fromEntries(Object.keys(operation.patch).map(k => [k, el.doc.settings?.[k]]));
  return {undo: () => run({type: 'board.settings', patch: prevPatch}), redo: () => run(operation)};
 }
 return null;
}

export async function runBoardOp(el, operation, {skipHistory = false} = {}) {
 const undoEntry = skipHistory ? null : buildBoardUndoEntry(el, operation);
 const result = await el.rt?.op?.(operation);
 if (result?.ok) {
  if (undoEntry) el.history.push(undoEntry);
  if (!el.rt?.flushNow) {
   el.saveState = (el.rt?.pendingCount ?? 0) > 0 ? 'dirty' : 'saved';
   updateBoardSaveBtn(el);
  } else {
   el.saveState = 'dirty';
   updateBoardSaveBtn(el);
   clearTimeout(el._fastFlushTimer);
   el._fastFlushTimer = setTimeout(() => {
    el._fastFlushTimer = null;
    if (typeof el.rt?.flushNow === 'function') {
     void Promise.resolve(el.rt.flushNow())
      .then(() => {
       el.saveState = 'saved';
       updateBoardSaveBtn(el);
      })
      .catch(() => {});
    }
   }, 100);
  }
  const k =
   operation.type === 'note.pick' || operation.type === 'note.points.set'
    ? 'pick'
    : operation.type === 'round.reveal'
      ? 'reveal'
      : operation.type === 'note.create'
        ? 'note'
        : 'edit';
  el.recordActivity(k);
  if (result.state) el.doc = result.state;
  el.renderTopbar();
  el.dispatchEvent(new CustomEvent('studio-source-updated', {bubbles: true, composed: true, detail: {tool: 'whiteboard', roomId: el.boardId, doc: el.doc}}));
 }
 return result;
}

export function updateBoardSaveBtn(el) {
 el.docBar?.sync();
 if (el.doc) syncIdleFooter(el.boardEl, el, 'whiteboard');
 const btn = el.$?.('.suite-save-btn');
 if (!btn) return;
 const st = el.saveState || 'saved';
 const ui = describeSaveState(st);
 btn.dataset.saveState = st;
 btn.title = ui.title;
 btn.setAttribute('aria-label', ui.title);
 el._setNodeHtml(btn, icon(st === 'saved' ? 'check' : 'save', 14));
}

export async function saveBoardNow(el) {
 if (!el.rt) return false;
 clearTimeout(el._saveStateTimer);
 clearTimeout(el._fastFlushTimer);
 el._fastFlushTimer = null;
 if (typeof el.rt.flushNow === 'function') {
  el.saveState = 'saving';
  updateBoardSaveBtn(el);
  try {
   await el.rt.flushNow();
   el.saveState = 'saved';
   updateBoardSaveBtn(el);
   toast(el.boardEl, 'Sparat.');
   el.announceLive?.('Sparat.');
   return true;
  } catch {
   el.saveState = 'dirty';
   updateBoardSaveBtn(el);
   toast(el.boardEl, 'Kunde inte spara just nu.', {tone: 'warn'});
   return false;
  }
 }
 el.saveState = 'saved';
 updateBoardSaveBtn(el);
 toast(el.boardEl, 'Allt synkat och sparat.');
 el.announceLive?.('Allt synkat och sparat.');
 return true;
}

export function onBoardSignal(el, kind, data, from) {
 if (kind === 'drag') {
  if (data?.end) {
   if (data.id) el.remoteDrags.delete(data.id);
   for (const sid of Array.isArray(data.notes) ? data.notes : []) el.remoteDrags.delete(sid);
  } else {
   const now = Date.now();
   if (data?.id) el.remoteDrags.set(data.id, {x: data.x, y: data.y, at: now});
   for (const entry of Array.isArray(data?.notes) ? data.notes : []) {
    if (entry?.id) el.remoteDrags.set(entry.id, {x: entry.x, y: entry.y, at: now});
   }
  }
  el.queueRender();
 } else if (data?.fxId && el.rememberFxId(data.fxId)) {
  return;
 } else if (kind === 'celebrate' || kind === 'summon' || kind === 'burst' || kind === 'react' || kind === 'highfive') {
  el.playFxLocal(kind, data, from);
 } else if (kind === 'reveal') {
  void revealBoardSilentRound(el);
 } else if (kind === 'timer-done') {
  toast(el.boardEl, 'Tiden är ute!');
  el.announceLive?.('Tiden är ute!');
  playBoardChime();
 } else if (kind === 'spot-pulse' && data) {
  const targetId = el.doc?.settings.spotlight?.noteId;
  if (targetId) el.burstAtNote(targetId, data.emoji || '👍', 4);
 } else if (kind === 'exported') {
  toast(el.boardEl, 'Rapporten är skickad.');
 } else if (kind === 'access-changed' && data?.access) {
  el.docAccess = data.access;
  el.docBar?.sync();
 }
}

export async function revealBoardSilentRound(el) {
 await countdown(el.boardEl, 'Avslöjat!');
 for (const id of el.wasMasked) el.noteEls.get(id)?.classList.add('flip');
 el.wasMasked.clear();
 confetti(el.boardEl, 80);
 setTimeout(() => el.root.querySelectorAll('.note.flip').forEach(node => node.classList.remove('flip')), 1200);
}

export function updateBoardCursors(el, cursors) {
 const layer = el.$('.cursors');
 const peers = el.rt?.peers;
 if (!peers) return;
 const anon = el.isAnonymizedView();
 for (const [cidRaw, pos] of Object.entries(cursors)) {
  const cid = Number(cidRaw);
  if (cid === el.me?.cid) continue;
  let node = el.cursorEls.get(cid);
  if (!pos) {
   if (node) node.hidden = true;
   continue;
  }
  const peer = peers.get(cid);
  if (!node) {
   if (!peer) continue;
   node = document.createElement('div');
   node.className = 'cursor';
   el._setNodeHtml(node, `<svg viewBox="0 0 16 20" aria-hidden="true"><path d="M1 1l13 10.5-6 .7-3.6 6.4z"/></svg><span></span>`);
   layer.append(node);
   el.cursorEls.set(cid, node);
  }
  node.hidden = false;
  node.style.setProperty('--c', anon ? '#64748b' : (peer?.color ?? '#555'));
  const label = peer ? `${anon ? 'Anonym' : peer.name}${peer.editing ? ' (skriver)' : ''}` : '';
  const span = node.querySelector('span');
  if (span.textContent !== label) span.textContent = label;
  node._pos = pos;
  node._seen = Date.now();
  node.style.transform = `translate(${pos[0]}px, ${pos[1]}px) scale(var(--iz))`;
  node.classList.remove('idle');
 }
 for (const [cid, node] of el.cursorEls) {
  const peer = peers.get(cid);
  if (!peer) {
   node.remove();
   el.cursorEls.delete(cid);
  } else {
   node.style.setProperty('--c', anon ? '#64748b' : (peer.color ?? '#555'));
   const label = `${anon ? 'Anonym' : peer.name}${peer.editing ? ' (skriver)' : ''}`;
   const span = node.querySelector('span');
   if (span && span.textContent !== label) span.textContent = label;
   if (Date.now() - node._seen > 8000) node.classList.add('idle');
  }
 }
}

/** Startar eller öppnar en 1:1 live-projektion mot Concept | Ark i ett klick. */
export async function openBoardLiveArkProjection(el) {
 if (!el?.boardId) return null;
 try {
  const csrf = typeof el.csrfHeaders === 'function' ? el.csrfHeaders() : {};
  const res = await fetch(`${el.server}/api/live-projection`, {
   method: 'POST',
   credentials: 'same-origin',
   headers: {...el.graphHeaders(), ...csrf, Accept: 'application/json'},
   body: JSON.stringify({
    sourceTool: 'whiteboard',
    sourceRoomId: el.boardId,
    tabId: el.activeTabId || 'tab_main',
    title: `${el.doc?.title || 'Board'} · Live-Ark`
   })
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.ok) {
   const reason = data?.error || data?.message || (res.status === 419 ? 'Sessionen har gått ut (CSRF).' : `HTTP ${res.status}`);
   toast(el.boardEl, `Kunde inte starta live-Ark: ${reason}`, {tone: 'warn', ms: 5500});
   return null;
  }
  if (data.adminKey && data.arkId && typeof STORE?.setItem === 'function') {
   STORE.setItem(`emergens.board.admin.${data.arkId}`, data.adminKey);
  }
  const targetUrl = data.adminUrl || data.joinUrl || `${el.server}/a/${data.arkId}`;
  const openTarget = () => {
   const unhandled = el.dispatchEvent(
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
      title: data.title || `${el.doc?.title || 'Board'} · Live-Ark`
     }
    })
   );
   if (unhandled && typeof globalThis.open === 'function') globalThis.open(targetUrl, '_blank', 'noopener');
  };
  toast(el.boardEl, data.reused ? 'Live-Ark 1:1 aktiv.' : 'Synkad 1:1 med Live-Ark ✓', {
   actionLabel: 'Öppna Ark ↗',
   actionHref: targetUrl,
   onAction: openTarget
  });
  openTarget();
  return data;
 } catch (err) {
  const reason = err instanceof Error && err.message ? `: ${err.message}` : '';
  toast(el.boardEl, `Kunde inte nå servern för live-Ark${reason}`, {tone: 'warn', ms: 5500});
  return null;
 }
}
