// Infoga-palett (Magic Finder) och fokusläge för inbäddade verktyg i Concept | Board.

import {transferItemsToTargetOps} from '../../suite/convert.mjs';
import {resolveToolApiBase} from '../../suite/hostAdapter.mjs';
import {openMagicFinder} from '../../suite/tokens.mjs';
import {mountEmbeddedToolSurface} from '../../suite/workspaceEmbedBridge.mjs';
import {findOpenSpot, newId} from '../model.mjs';
import {toast} from './fx.mjs';
import {dom, openModal} from './panelDom.mjs';

/** + Infoga-palett (/, Ctrl+K): öppnar Studio Magic Finder med verktyg, andra rum, filer, bilder och datakällor. */
export function openInserter(board) {
 const tabId = board.activeTabId || 'tab_main';
 const unlocked = board.unlockedToolsSet?.() ?? null;
 return openMagicFinder({
  mountEl: board.boardEl,
  targetTool: 'whiteboard',
  apiBase: resolveToolApiBase(board.server, board.getAttribute?.('api-base')),
  unlockedTools: unlocked,
  getSourceDocs: () => {
   const docs = [];
   if (board.doc) docs.push({tool: 'whiteboard', roomId: board.boardId, title: board.doc.title, doc: board.doc});
   const ev = new CustomEvent('studio-query-sources', {bubbles: true, composed: true, detail: {docs}});
   board.dispatchEvent(ev);
   return docs;
  },
  onCreateTool: async item => {
   const center = board.viewCenter();
   if (item.kind === 'create-card') {
    await board.createNote({x: center.x, y: center.y, kind: item.cardKind, edit: false});
    return;
   }
   if (item.kind === 'create-tool' && item.tool === 'mindmap') {
    const created = board.createSubRoom
     ? await board.createSubRoom('mindmap', {title: 'Concept | Mind'})
     : await fetch(`${board.server}/api/mindmaps`, {
        method: 'POST',
        headers: {'content-type': 'application/json'},
        body: JSON.stringify({title: 'Concept | Mind'})
       })
        .then(r => (r.ok ? r.json() : null))
        .catch(() => null);
    if (created?.id) {
     const spot = findOpenSpot(board.doc, tabId, 760, 520, center);
     await board.op({
      type: 'embed.create',
      id: newId('emb'),
      kind: 'tool',
      tool: 'mindmap',
      roomId: created.id,
      title: 'Concept | Mind',
      tabId,
      x: spot.x,
      y: spot.y,
      w: 760,
      h: 520
     });
    }
   } else if (item.kind === 'create-tool' && item.tool === 'pulse') {
    const payload = {
     title: item.pulseKind === 'choice' ? 'Concept | Pulse · Omröstning' : 'Concept | Pulse · Ordmoln',
     prompt: item.pulseKind === 'choice' ? 'Vilket spår prioriterar vi?' : 'Vad är viktigast just nu?',
     kind: item.pulseKind || 'wordcloud',
     options: item.pulseKind === 'choice' ? ['Snabb vinst', 'Långsiktig arkitektur', 'Mer analys'] : []
    };
    const created = board.createSubRoom
     ? await board.createSubRoom('pulse', payload)
     : await fetch(`${board.server}/api/pulses`, {
        method: 'POST',
        headers: {'content-type': 'application/json'},
        body: JSON.stringify(payload)
       })
        .then(r => (r.ok ? r.json() : null))
        .catch(() => null);
    if (created?.id) {
     const spot = findOpenSpot(board.doc, tabId, 760, 520, center);
     await board.op({
      type: 'embed.create',
      id: newId('emb'),
      kind: 'tool',
      tool: 'pulse',
      roomId: created.id,
      title: item.title,
      tabId,
      x: spot.x,
      y: spot.y,
      w: 760,
      h: 520
     });
    }
   } else if (item.kind === 'entity-provider') {
    await board.op({
     type: 'embed.create',
     id: newId('emb'),
     kind: 'entity',
     entityType: item.entityType,
     tabId,
     visibility: item.visibility || 'org',
     title: item.title,
     snapshot: {summary: `${item.title} (${item.entityType})`, itemCount: 1},
     x: Math.round(center.x - 200),
     y: Math.round(center.y - 120),
     w: 400,
     h: 240
    });
   }
  },
  onInsert: async (prepared, mode) => {
   const ops = transferItemsToTargetOps('whiteboard', prepared, {
    targetDoc: board.doc,
    tabId,
    liveLink: mode === 'live'
   });
   for (const op of ops) {
    await board.op(op);
   }
   if (ops.length) toast(board.boardEl, `Infogade ${ops.length} objekt.`);
  }
 });
}

/** Fokusläge (full storlek i modal) för en inbäddad Tankekarta, Live-puls eller Entitet. */
export function openEmbedFocus(board, embedId) {
 const emb = board.doc?.embeds?.[embedId];
 if (!emb) return;
 const freezeBtn = board.isAdmin ? dom('button', {type: 'button', className: 'btn sm', 'data-ef': 'freeze'}, 'Frys snapshot') : null;
 const deleteBtn =
  board.isAdmin || emb.authorId === board.me?.id ? dom('button', {type: 'button', className: 'btn danger sm', 'data-ef': 'delete'}, 'Ta bort') : null;
 const host = dom('div', {
  'data-ef-host': true,
  style: 'height:64vh;min-height:360px;border:1px solid var(--border);border-radius:var(--r-md);overflow:hidden'
 });
 const header = dom(
  'div',
  {className: 'row', style: 'align-items:center;justify-content:space-between;margin-bottom:8px'},
  dom('h2', {style: 'margin:0'}, emb.title),
  dom('div', {className: 'row', style: 'gap:6px'}, freezeBtn, deleteBtn)
 );

 const {close} = openModal(board, [header, host], {size: 'wide', label: emb.title});

 if (emb.masked) {
  host.replaceChildren(
   dom('div', {className: 'embed-locked'}, dom('b', emb.title), dom('span', 'Endast inloggade organisationsmedlemmar kan se detta innehåll.'))
  );
 } else if (emb.tool === 'ark' && emb.roomId) {
  mountEmbeddedToolSurface(host, {
   embeddedTool: 'ark',
   hostTool: 'whiteboard',
   documentId: emb.roomId,
   title: emb.title,
   hostDoc: board.doc,
   audienceView: board.isAnonymizedView?.() ?? false,
   canEdit: Boolean(board.isAdmin || emb.authorId === board.me?.id),
   capabilities: board.isAdmin ? ['facilitate'] : [],
   dispatchOp: op => {
    board.dispatchEvent(new CustomEvent('studio-ark-op', {bubbles: true, composed: true, detail: {roomId: emb.roomId, tool: 'ark', op}}));
    return true;
   },
   toast: msg => toast(board.boardEl, msg)
  });
 } else if ((emb.tool === 'mindmap' || emb.tool === 'pulse') && emb.roomId) {
  const child = document.createElement(emb.tool === 'mindmap' ? 'emergens-mindmap' : 'emergens-pulse');
  child.setAttribute('mode', 'focus');
  child.setAttribute('room', emb.roomId);
  child.setAttribute('server', board.server);
  child.setAttribute('name', board.me?.name || 'Deltagare');
  child.addEventListener('tool-export-items', ev => board.importToolItems?.(/** @type {CustomEvent<{ items?: unknown }>} */ (ev).detail?.items));
  host.append(child);
 } else {
  host.replaceChildren(
   dom(
    'div',
    {style: 'padding:18px'},
    dom('p', emb.snapshot?.summary ?? 'Live-entitet'),
    dom('pre', {className: 'muted small'}, JSON.stringify(emb.snapshot ?? {}, null, 2))
   )
  );
 }

 freezeBtn?.addEventListener('click', async () => {
  const r = await board.op({
   type: 'embed.freeze',
   id: embedId,
   snapshot: emb.snapshot ?? {summary: `${emb.title} · fryst ${new Date().toLocaleTimeString('sv-SE')}`, itemCount: 1}
  });
  if (r.ok) toast(board.boardEl, 'Inbäddning fryst som snapshot.');
 });
 deleteBtn?.addEventListener('click', async () => {
  const r = await board.op({type: 'embed.delete', id: embedId});
  if (r.ok) close();
 });
}
