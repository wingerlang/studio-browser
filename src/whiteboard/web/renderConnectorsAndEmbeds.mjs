// Kopplingspilar och inbäddade verktygskort för Concept | Board (0 .innerHTML).

import {escHtml} from '../../core/sanitize.mjs';
import {mountToolAddonHost} from '../../suite/toolAddonHost.mjs';
import {icon} from './icons.mjs';
import {openEmbedFocus} from './panels.mjs';
import {embedMatchesParticipant} from './participantsDrawer.mjs';

const esc = escHtml;
const embedAddonHosts = new WeakMap();

export function getBoardConnectorBox(el, id) {
 const n = el.doc?.notes[id];
 if (n) {
  const sp = el.getScreenPin(n);
  if (sp) {
   const sd = el.localDrag?.id === id && el.localDrag.kind.startsWith('screen-note') ? el.localDrag : null;
   const sx = sd?.kind === 'screen-note' ? sd.x : sp.x;
   const sy = sd?.kind === 'screen-note' ? sd.y : sp.y;
   const p1 = el.screenToWorld(sx, sy);
   const p2 = el.screenToWorld(sx + (sd?.kind === 'screen-note-resize' ? sd.w : sp.w), sy + (sd?.kind === 'screen-note-resize' ? sd.h : sp.h));
   return {x: p1.x, y: p1.y, w: p2.x - p1.x, h: p2.y - p1.y};
  }
  const d = el.localDrag?.id === id && el.localDrag.kind.startsWith('note') ? el.localDrag : null;
  const multiDrag =
   !d && el.localDrag?.kind === 'note' && el.localDrag.moved && el.selectedIds.size > 1 && el.selectedIds.has(el.localDrag.id) && el.selectedIds.has(id)
    ? el.localDrag
    : null;
  const remote = el.remoteDrags.get(id);
  const secDrag = el.localDrag?.kind === 'section' && el.localDrag.moved ? el.localDrag : null;
  const followSec = secDrag && n.sectionId === secDrag.id;
  const remoteSec = !followSec && n.sectionId ? el.remoteDrags.get(n.sectionId) : null;
  const remoteSecObj = remoteSec ? el.doc?.sections?.[n.sectionId] : null;
  const x =
   (d?.kind === 'note' ? d.x : remote ? remote.x : n.x) +
   (followSec ? secDrag.x - secDrag.ox : 0) +
   (remoteSec && remoteSecObj ? remoteSec.x - remoteSecObj.x : 0) +
   (multiDrag ? multiDrag.x - multiDrag.ox : 0);
  const y =
   (d?.kind === 'note' ? d.y : remote ? remote.y : n.y) +
   (followSec ? secDrag.y - secDrag.oy : 0) +
   (remoteSec && remoteSecObj ? remoteSec.y - remoteSecObj.y : 0) +
   (multiDrag ? multiDrag.y - multiDrag.oy : 0);
  const node = el.noteEls?.get(id);
  return {
   x,
   y,
   w: d?.kind === 'note-resize' ? d.w : n.w,
   h: d?.kind === 'note-resize' ? d.h : !n.collapsed && (n.kind === 'table' || n.kind === 'checklist') && node?.offsetHeight ? node.offsetHeight : n.h
  };
 }
 const s = el.doc?.sections[id];
 if (s) {
  const d = el.localDrag?.id === id && el.localDrag.kind.startsWith('section') ? el.localDrag : null;
  const remote = !d ? el.remoteDrags.get(id) : null;
  return {
   x: d?.kind === 'section' ? d.x : remote ? remote.x : s.x,
   y: d?.kind === 'section' ? d.y : remote ? remote.y : s.y,
   w: d?.kind === 'section-resize' ? d.w : s.w,
   h: d?.kind === 'section-resize' ? d.h : s.h
  };
 }
 const emb = el.doc?.embeds?.[id];
 if (emb) {
  const d = el.localDrag?.id === id && el.localDrag.kind.startsWith('embed') ? el.localDrag : null;
  const remote = !d ? el.remoteDrags.get(id) : null;
  return {
   x: d?.kind === 'embed' ? d.x : remote ? remote.x : emb.x,
   y: d?.kind === 'embed' ? d.y : remote ? remote.y : emb.y,
   w: d?.kind === 'embed-resize' ? d.w : emb.w,
   h: d?.kind === 'embed-resize' ? d.h : emb.h
  };
 }
 const chk = el.doc?.checkins?.[id];
 if (chk) {
  const d = el.localDrag?.id === id && el.localDrag.kind.startsWith('checkin') ? el.localDrag : null;
  const remote = !d ? el.remoteDrags.get(id) : null;
  return {
   x: d?.kind === 'checkin' ? d.x : remote ? remote.x : chk.x,
   y: d?.kind === 'checkin' ? d.y : remote ? remote.y : chk.y,
   w: d?.kind === 'checkin-resize' ? d.w : chk.w,
   h: d?.kind === 'checkin-resize' ? d.h : chk.h
  };
 }
 return null;
}

export function computeBoardConnectorPath(fromBox, toBox, routing = 'step') {
 const fx = fromBox.x + fromBox.w / 2;
 const fy = fromBox.y + fromBox.h / 2;
 const tx = toBox.x + toBox.w / 2;
 const ty = toBox.y + toBox.h / 2;
 const dx = tx - fx;
 const dy = ty - fy;
 const horiz = Math.abs(dx) >= Math.abs(dy);
 const x1 = horiz ? (dx >= 0 ? fromBox.x + fromBox.w : fromBox.x) : fx;
 const y1 = horiz ? fy : dy >= 0 ? fromBox.y + fromBox.h : fromBox.y;
 const x2 = horiz ? (dx >= 0 ? toBox.x : toBox.x + toBox.w) : tx;
 const y2 = horiz ? ty : dy >= 0 ? toBox.y : toBox.y + toBox.h;
 const mx = (x1 + x2) / 2;
 const my = (y1 + y2) / 2;
 const d =
  routing === 'straight'
   ? `M ${Math.round(x1)} ${Math.round(y1)} L ${Math.round(x2)} ${Math.round(y2)}`
   : horiz
     ? `M ${Math.round(x1)} ${Math.round(y1)} L ${Math.round(mx)} ${Math.round(y1)} L ${Math.round(mx)} ${Math.round(y2)} L ${Math.round(x2)} ${Math.round(y2)}`
     : `M ${Math.round(x1)} ${Math.round(y1)} L ${Math.round(x1)} ${Math.round(my)} L ${Math.round(x2)} ${Math.round(my)} L ${Math.round(x2)} ${Math.round(y2)}`;
 return {d, mx: Math.round(mx), my: Math.round(my)};
}

export function previewBoardConnectorD(el, wx, wy) {
 if (!el.connectingFrom) return '';
 const fromBox = getBoardConnectorBox(el, el.connectingFrom);
 return fromBox ? computeBoardConnectorPath(fromBox, {x: wx, y: wy, w: 0, h: 0}, 'step').d : '';
}

export function renderBoardConnectorPreview(el, wx, wy) {
 const svg = el.$('.connectors');
 if (!svg || !el.connectingFrom) return;
 const d = previewBoardConnectorD(el, wx, wy);
 if (!d) return;
 let path = svg.querySelector('.conn-preview');
 if (!path) {
  path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('class', 'conn-preview');
  svg.append(path);
 }
 path.setAttribute('d', d);
 svg._html = null;
}

export function updateBoardConnectorHighlights(el) {
 if (!el.doc) return;
 const focus = el.hoveredId || el.selectedConnector || el.selected;
 const connectors = el.doc.connectors ?? {};
 const activeCids = new Set();
 const linkedNodes = new Set();
 if (focus) {
  if (connectors[focus]) {
   activeCids.add(connectors[focus].id);
   linkedNodes.add(connectors[focus].fromId);
   linkedNodes.add(connectors[focus].toId);
  } else {
   for (const c of Object.values(connectors)) {
    if (c.fromId === focus || c.toId === focus) {
     activeCids.add(c.id);
     linkedNodes.add(c.fromId === focus ? c.toId : c.fromId);
    }
   }
  }
 }
 const svg = el.$('.connectors');
 if (svg) {
  for (const node of svg.querySelectorAll('.conn-line')) {
   const cid = node.dataset.cid;
   const isSel = cid === el.selectedConnector;
   const isAct = activeCids.has(cid);
   node.classList.toggle('selected', isSel);
   node.classList.toggle('active', isAct);
   if (connectors[cid]?.directed) node.setAttribute('marker-end', isSel || isAct ? 'url(#conn-arrow-on)' : 'url(#conn-arrow)');
  }
  for (const node of svg.querySelectorAll('.conn-pulse')) {
   const cid = node.dataset.cid;
   node.classList.toggle('active', activeCids.has(cid) || cid === el.selectedConnector);
  }
 }
 for (const [id, node] of el.noteEls) node.classList.toggle('linked', linkedNodes.has(id));
 for (const [id, node] of el.sectionEls) node.classList.toggle('linked', linkedNodes.has(id));
}

export function renderBoardConnectors(el) {
 const svg = el.$('.connectors');
 if (!svg || !el.doc) return;
 const defs =
  '<defs><marker id="conn-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="var(--muted)"/></marker><marker id="conn-arrow-on" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="var(--accent)"/></marker></defs>';
 const parts = [];
 const activeTab = el.activeTabId || 'tab_main';
 for (const c of Object.values(el.doc.connectors ?? {})) {
  const fromObj = el.doc.notes?.[c.fromId] || el.doc.sections?.[c.fromId] || el.doc.embeds?.[c.fromId] || el.doc.checkins?.[c.fromId];
  const toObj = el.doc.notes?.[c.toId] || el.doc.sections?.[c.toId] || el.doc.embeds?.[c.toId] || el.doc.checkins?.[c.toId];
  if (!fromObj || !toObj || (fromObj.tabId || 'tab_main') !== activeTab || (toObj.tabId || 'tab_main') !== activeTab) continue;
  const fromBox = getBoardConnectorBox(el, c.fromId);
  const toBox = getBoardConnectorBox(el, c.toId);
  if (!fromBox || !toBox) continue;
  const {d, mx, my} = computeBoardConnectorPath(fromBox, toBox, c.routing);
  const style = c.color ? ` style="stroke:${esc(c.color)}"` : '';
  parts.push(
   `<path class="conn-hit" data-cid="${c.id}" d="${d}"/><path class="conn-line" data-cid="${c.id}" d="${d}"${c.directed ? ' marker-end="url(#conn-arrow)"' : ''}${style}/>${c.directed ? `<path class="conn-pulse" data-cid="${c.id}" d="${d}"${style}/>` : ''}${c.label ? `<text class="conn-label" x="${mx}" y="${my - 6}" text-anchor="middle">${esc(c.label)}</text>` : ''}`
  );
 }
 const previewD = el.connectingFrom && el.lastCursor ? previewBoardConnectorD(el, el.lastCursor.x, el.lastCursor.y) : '';
 const html = `${defs}${parts.join('')}${previewD ? `<path class="conn-preview" d="${previewD}"/>` : ''}`;
 if (svg._html !== html) {
  svg._html = html;
  el._setNodeHtml(svg, html);
 }
 updateBoardConnectorHighlights(el);
}

export function renderBoardConnBar(el) {
 const bar = el.$('.conn-bar');
 if (!bar) return;
 const c = el.selectedConnector ? el.doc?.connectors?.[el.selectedConnector] : null;
 if (!c) {
  bar.hidden = true;
  return;
 }
 bar.hidden = false;
 const canChange = !el.doc.settings.frozen || el.isAdmin;
 const html = `<span>Koppling</span><button type="button" class="btn sm${c.routing === 'step' ? ' primary' : ''}" data-ca="step" ${canChange ? '' : 'disabled'}>Steg</button><button type="button" class="btn sm${c.routing === 'straight' ? ' primary' : ''}" data-ca="straight" ${canChange ? '' : 'disabled'}>Rak</button><button type="button" class="btn sm${c.directed ? ' primary' : ''}" data-ca="directed" ${canChange ? '' : 'disabled'}>${icon('arrowUpRight', 13)} Pil</button><button type="button" class="btn sm" data-ca="flip" ${canChange ? '' : 'disabled'} title="Vänd riktning">${icon('arrowLeftRight', 13)}</button><button type="button" class="btn sm danger" data-ca="delete" ${canChange ? '' : 'disabled'} aria-label="Ta bort koppling">${icon('trash', 13)}</button>`;
 if (bar._html !== html) {
  bar._html = html;
  el._setNodeHtml(bar, html);
  bar.onclick = e => {
   const ca = e.target.closest('[data-ca]')?.dataset.ca;
   if (!ca || !el.selectedConnector) return;
   const cur = el.doc?.connectors?.[el.selectedConnector];
   if (!cur) return;
   if (ca === 'step' || ca === 'straight') el.op({type: 'connector.update', id: cur.id, patch: {routing: ca}});
   else if (ca === 'directed') el.op({type: 'connector.update', id: cur.id, patch: {directed: !cur.directed}});
   else if (ca === 'flip') el.op({type: 'connector.update', id: cur.id, patch: {flip: true}});
   else if (ca === 'delete') {
    const id = cur.id;
    el.selectedConnector = null;
    el.op({type: 'connector.delete', id});
   }
  };
 }
}

export function renderBoardConnectHint(el) {
 const hint = el.$('.connect-hint');
 if (!hint) return;
 if (!el.connectingFrom) {
  hint.hidden = true;
  return;
 }
 hint.hidden = false;
 const html = `${icon('link2', 14)}<span>Klicka på mål-lapp eller sektion för att koppla (Esc avbryter)</span><button type="button" class="btn sm ghost" data-cancel>Avbryt</button>`;
 if (hint._html !== html) {
  hint._html = html;
  el._setNodeHtml(hint, html);
  hint.querySelector('[data-cancel]')?.addEventListener('click', () => {
   el.connectingFrom = null;
   renderBoardConnectHint(el);
   renderBoardConnectors(el);
  });
 }
}

export function renderBoardEmbeds(el) {
 const layer = el.$('.embeds');
 if (!layer) return;
 const seen = new Set();
 const highlightPerson = !el.isAnonymizedView() && el.highlightPersonId ? el.getParticipantsList().find(p => p.id === el.highlightPersonId) : null;
 for (const emb of Object.values(el.doc?.embeds ?? {})) {
  if ((emb.tabId || 'tab_main') !== (el.activeTabId || 'tab_main')) continue;
  seen.add(emb.id);
  let card = el.embedEls.get(emb.id);
  if (!card) {
   card = document.createElement('section');
   card.className = 'embed-card';
   card.dataset.embedId = emb.id;
   card.addEventListener('keydown', e => {
    e.stopPropagation();
    el.lastActivityAt = Date.now();
   });
   card.addEventListener('pointerdown', () => {
    el.lastActivityAt = Date.now();
   });
   layer.append(card);
   el.embedEls.set(emb.id, card);
  }
  const live = el.localDrag?.kind === 'embed' && el.localDrag.id === emb.id ? el.localDrag : null;
  const liveRes = el.localDrag?.kind === 'embed-resize' && el.localDrag.id === emb.id ? el.localDrag : null;
  const remote = !live ? el.remoteDrags.get(emb.id) : null;
  card.style.transform = `translate(${live ? live.x : remote ? remote.x : emb.x}px, ${live ? live.y : remote ? remote.y : emb.y}px)`;
  card.style.width = `${liveRes ? liveRes.w : emb.w}px`;
  card.style.height = `${liveRes ? liveRes.h : emb.h}px`;
  card.classList.toggle('is-frameless', Boolean(emb.frameless));
  card.classList.toggle('is-merged-origin', Boolean(emb.mergedFromTab));
  card.classList.toggle('is-merged-fresh', Boolean(emb.mergedAt && Date.now() - emb.mergedAt < 5000));
  if (highlightPerson) card.dataset.authorMatch = embedMatchesParticipant(emb, highlightPerson) ? 'true' : 'false';
  else delete card.dataset.authorMatch;
  const canEditEmbed = el.isAdmin || emb.authorId === el.me?.id;
  const mountSig = JSON.stringify([emb.id, emb.roomId, emb.tool, emb.masked, emb.title, emb.snapshot, emb.mergedFromTab || '', el.isAdmin]);
  if (card._mountSig !== mountSig) {
   card._mountSig = mountSig;
   el._setNodeHtml(
    card,
    `<header class="embed-head"><span class="em-title">${esc(emb.title)}</span>${emb.mergedFromTab ? `<span class="merge-origin-pill" title="Sammanslagen från fliken ${esc(emb.mergedFromTab)}">Från ${esc(emb.mergedFromTab)}</span>` : ''}${emb.visibility === 'snapshot' ? '<span class="chip">Snapshot</span>' : ''}${canEditEmbed ? `<button type="button" class="btn sm" data-em-act="frameless">${emb.frameless ? 'Visa ram' : 'Bara moln'}</button>` : ''}<button type="button" class="btn sm" data-em-act="focus">Expandera</button>${canEditEmbed ? `<button type="button" class="mini" data-em-act="del" aria-label="Ta bort inbäddning">${icon('trash', 12)}</button>` : ''}</header><div class="embed-body"></div>${el.isAdmin || emb.authorId === el.me?.id ? '<div class="resize" aria-hidden="true"></div><div class="resize-e" aria-hidden="true"></div><div class="resize-s" aria-hidden="true"></div>' : ''}`
   );
   const body = card.querySelector('.embed-body');
   const prevAddonHost = embedAddonHosts.get(card);
   if (prevAddonHost) {
    prevAddonHost.destroy();
    embedAddonHosts.delete(card);
   }
   if (emb.masked) el._setNodeHtml(body, `<div class="embed-locked"><b>${esc(emb.title)}</b><span>Endast för inloggade organisationsmedlemmar</span></div>`);
   else if ((emb.tool === 'mindmap' || emb.tool === 'pulse' || emb.tool === 'ark') && emb.roomId) {
    if (emb.tool === 'ark' && body) {
     const addonBar = document.createElement('div');
     addonBar.className = 'embed-addon-bar';
     body.append(addonBar);
     embedAddonHosts.set(
      card,
      mountToolAddonHost(addonBar, {
       tool: 'ark',
       hostTool: 'whiteboard',
       documentId: emb.roomId,
       embedded: true,
       surface: 'embeddedBar',
       canEdit: canEditEmbed,
       audienceView: el.isAnonymizedView(),
       capabilities: el.isAdmin ? ['facilitate'] : [],
       allowPickAddons: true,
       dispatchOp: op => {
        el.dispatchEvent(new CustomEvent('studio-ark-op', {bubbles: true, composed: true, detail: {roomId: emb.roomId, tool: 'ark', op}}));
        return true;
       }
      })
     );
    }
    const tag = emb.tool === 'mindmap' ? 'emergens-mindmap' : emb.tool === 'ark' ? 'emergens-ark' : 'emergens-pulse';
    const child = document.createElement(tag);
    child.setAttribute('mode', emb.tool === 'ark' ? 'widget' : 'card');
    child.setAttribute('room', emb.roomId);
    child.setAttribute('server', el.server);
    child.setAttribute('name', el.me?.name || 'Deltagare');
    if (el.getAttribute('ticket')) child.setAttribute('ticket', el.getAttribute('ticket'));
    if (el.adminKey) child.setAttribute('admin-key', el.adminKey);
    if (el.getAttribute('theme')) child.setAttribute('theme', el.getAttribute('theme'));
    if (emb.frameless && emb.tool !== 'ark') child.setAttribute('frameless', '');
    child.addEventListener('pulse-toggle-frameless', () => {
     const current = el.doc?.embeds?.[emb.id];
     if (current) el.op({type: 'embed.update', id: emb.id, patch: {frameless: !current.frameless}});
    });
    body.append(child);
   } else el._setNodeHtml(body, `<div style="padding:12px;font-size:13px">${esc(emb.snapshot?.summary ?? 'Live-entitet')}</div>`);
   card.querySelector('[data-em-act=frameless]')?.addEventListener('click', e => {
    e.currentTarget?.blur?.();
    const current = el.doc?.embeds?.[emb.id];
    if (current) el.op({type: 'embed.update', id: emb.id, patch: {frameless: !current.frameless}});
   });
   card.querySelector('[data-em-act=focus]')?.addEventListener('click', () => openEmbedFocus(el, emb.id));
   card.querySelector('[data-em-act=del]')?.addEventListener('click', () => el.op({type: 'embed.delete', id: emb.id}));
  }
  const existingChild = card.querySelector('.embed-body > emergens-pulse, .embed-body > emergens-mindmap, .embed-body > emergens-ark');
  if (existingChild) {
   if (existingChild.tagName !== 'EMERGENS-ARK') {
    if (emb.frameless) existingChild.setAttribute('frameless', '');
    else existingChild.removeAttribute('frameless');
   }
   if (el.adminKey) existingChild.setAttribute('admin-key', el.adminKey);
  }
  const frameBtn = card.querySelector('[data-em-act=frameless]');
  if (frameBtn) {
   frameBtn.textContent = emb.frameless ? 'Visa ram' : 'Bara moln';
   frameBtn.classList.toggle('active', Boolean(emb.frameless));
  }
 }
 for (const [id, node] of el.embedEls) {
  if (!seen.has(id)) {
   embedAddonHosts.get(node)?.destroy?.();
   embedAddonHosts.delete(node);
   node.remove();
   el.embedEls.delete(id);
  }
 }
}
