// Lapp- och QR-rendering för Concept | Board (0 .innerHTML).

import {escHtml, sanitizeCssColor} from '../../core/sanitize.mjs';
import {renderItemMetaBadgesHtml} from '../../suite/itemMetaBar.mjs';
import {attachLiveTokenTicker} from '../../suite/liveTokens.mjs';
import {computeTimerStateDisplay, extractSingleTimerToken, formatCountdownMs} from '../../suite/liveWidgets.mjs';
import {formatQrHostHint, renderUnifiedQrCardHtml, resolveShareInfo} from '../../suite/share.mjs';
import {THEME_PALETTE_SIZE, toolFullName} from '../../suite/tokens.mjs';
import {canEdit, colorFor, notePoints, picksLeft, pointsLeft} from '../model.mjs';
import {findTwinPairs} from '../twins.mjs';
import {applyToneClass, computeChecklistHeight, computeTableHeight, initials} from './boardConstants.mjs';
import {icon, reactionGraphic} from './icons.mjs';
import {embedMatchesParticipant, noteMatchesParticipant} from './participantsDrawer.mjs';

const esc = escHtml;
const safeStr = v => (v === null || v === undefined ? '' : String(v));

export function resolveBoardQrNoteInfo(el, note) {
 const fallback = resolveShareInfo({
  roomId: el.boardId,
  tool: 'whiteboard',
  server: el.server,
  shareUrl: el.getAttribute('share-url') || '',
  code: el.getAttribute('room-code') || ''
 });
 const rawUrl = String(note?.qrUrl || '').trim();
 const isRoomLinked = !rawUrl || rawUrl === 'room';
 const qrUrl = isRoomLinked ? el.meta?.joinUrl || fallback.joinUrl : rawUrl;
 const qrCode = String(note?.qrCode || '').trim() || (isRoomLinked ? el.meta?.code || fallback.code : '');
 return {qrUrl, qrCode, isRoomLinked};
}

function buildNoteBodyHtml(el, n, lock, placeholder, displayAuthor, now, singleTimer) {
 if (n.masked)
  return `<div class="note-text secret"><span class="squiggle"></span><span class="squiggle short"></span><span class="squiggle"></span><em>${icon('eyeOff', 12)} ${esc(displayAuthor)} skriver i hemlighet</em></div>`;
 if (n.collapsed) {
  const firstLine = (n.title || n.text || '').split('\n')[0] || 'Tomt kort';
  return `<div class="note-collapsed-row"><div class="note-title-preview">${esc(firstLine)}</div>${lock.ok ? `<button type="button" class="note-expand-inline" data-act="collapse" aria-label="Expandera kort" title="Expandera kort">${icon('maximize', 13)}</button>` : ''}</div>`;
 }
 if (n.kind === 'qr') {
  const {qrUrl, qrCode} = resolveBoardQrNoteInfo(el, n);
  const qrSize = Math.max(120, Math.min(340, Math.round((Number(n.w) || 210) - 24)));
  return `<div class="b-qr-wrap" data-qr-card="${esc(n.id)}" data-qr-url="${esc(qrUrl)}" data-qr-code="${esc(qrCode)}" title="Dra för att flytta · Dubbelklicka för stor QR-kod &amp; länk">${renderUnifiedQrCardHtml({joinUrl: qrUrl, code: qrCode, label: n.title || '', hostHint: formatQrHostHint(qrUrl), size: qrSize, compact: true})}</div>`;
 }
 if (n.kind === 'image' && n.imageUrl)
  return `<img class="b-image-card-img" src="${esc(n.imageUrl)}" alt="${esc(safeStr(n.title || 'Bild'))}"><div class="b-image-cap">${esc(safeStr(n.title || n.text || 'Bild'))}</div>`;
 if (n.kind === 'person') {
  const pName = safeStr(n.personName || n.title || n.text || 'Person');
  const pRole = safeStr(n.personRole || n.text || '');
  const pEmail = safeStr(n.personEmail || '');
  const pLookup = pEmail || pName;
  return `<div class="b-person-row ev-person-trigger" data-ev-person="${esc(pLookup)}" data-person-chip="${esc(pLookup)}" data-person-name="${esc(pName)}" tabindex="0"><span class="b-person-av">${esc(initials(pName))}</span><div class="b-person-meta"><strong>${esc(pName)}</strong>${pRole ? `<small>${esc(pRole)}</small>` : ''}${pEmail ? `<small>${esc(pEmail)}</small>` : ''}</div></div>`;
 }
 if (n.kind === 'shortcut') {
  return `<div class="ticket-title">${esc(safeStr(n.title || n.shortcut?.label || 'Genväg'))}</div>${n.text ? `<div class="note-text" style="font-size:12.5px;opacity:.8">${esc(n.text)}</div>` : ''}<button type="button" class="b-shortcut-btn" data-open-shortcut="${n.id}" title="Öppna källa">↗ Öppna ${esc(safeStr(n.shortcut?.targetTool || 'flik'))}</button>`;
 }
 if (n.kind === 'table') {
  const hdrs = Array.isArray(n.headers) && n.headers.length ? n.headers.map(safeStr) : ['Kolumn 1', 'Kolumn 2'];
  const tblRows = Array.isArray(n.rows) && n.rows.length ? n.rows : [hdrs.map(() => '')];
  const ghostRow = lock.ok
   ? `<tr class="b-tbl-ghost">${hdrs.map((_, ci) => `<td><input type="text" data-btbl-ghost="${n.id}" data-col="${ci}" placeholder="${ci === 0 ? '+ Ny rad (Tab)…' : '…'}" aria-label="Ny rad, kolumn ${ci + 1}"></td>`).join('')}<td class="b-tbl-act"></td></tr>`
   : '';
  return `<div class="b-card-head"><input type="text" class="b-card-title-inp" data-btbl-title="${n.id}" value="${esc(safeStr(n.title || 'Tabell'))}" ${lock.ok ? '' : 'readonly'} aria-label="Tabellrubrik"></div>
<div class="b-table-wrap"><table class="b-table"><thead><tr>${hdrs.map((h, ci) => `<th><div class="b-th-wrap"><input type="text" data-btbl-hdr="${n.id}" data-col="${ci}" value="${esc(h)}" ${lock.ok ? '' : 'readonly'}>${lock.ok && hdrs.length > 1 ? `<button type="button" class="b-mini-del" data-bcard-act="tbl-del-col" data-nid="${n.id}" data-col="${ci}" title="Ta bort kolumn">×</button>` : ''}</div></th>`).join('')}${lock.ok ? '<th class="b-tbl-act"></th>' : ''}</tr></thead><tbody>${tblRows.map((r, ri) => `<tr>${hdrs.map((_, ci) => `<td><input type="text" data-btbl-cell="${n.id}" data-row="${ri}" data-col="${ci}" value="${esc(safeStr(r?.[ci]))}" ${lock.ok ? '' : 'readonly'}></td>`).join('')}${lock.ok ? `<td class="b-tbl-act">${tblRows.length > 1 ? `<button type="button" class="b-mini-del" data-bcard-act="tbl-del-row" data-nid="${n.id}" data-row="${ri}" title="Ta bort rad">×</button>` : ''}</td>` : ''}</tr>`).join('')}${ghostRow}</tbody></table></div>
${lock.ok ? `<div class="b-card-actions"><button type="button" class="btn sm" data-bcard-act="tbl-add-row" data-nid="${n.id}">+ Rad</button><button type="button" class="btn sm" data-bcard-act="tbl-add-col" data-nid="${n.id}">+ Kol</button></div>` : ''}`;
 }
 if (n.kind === 'checklist') {
  const list =
   Array.isArray(n.items) && n.items.length ? n.items : Array.isArray(n.checklist) && n.checklist.length ? n.checklist : [{id: 'c1', text: '', done: false}];
  return `<div class="b-card-head"><input type="text" class="b-card-title-inp" data-bchk-title="${n.id}" value="${esc(safeStr(n.title || 'Checklista'))}" ${lock.ok ? '' : 'readonly'} aria-label="Checklistrubrik"></div>
<div class="b-chk-list">${list.map(it => `<div class="b-chk-row${it.done ? ' done' : ''}"><input type="checkbox" data-bchk-toggle="${n.id}" data-item-id="${esc(it.id)}" ${it.done ? 'checked' : ''} ${lock.ok ? '' : 'disabled'}><input type="text" class="b-chk-inp" data-bchk-text="${n.id}" data-item-id="${esc(it.id)}" placeholder="Lägg till rad (Enter = ny)…" value="${esc(safeStr(it.text))}" ${lock.ok ? '' : 'readonly'}>${lock.ok && list.length > 1 ? `<button type="button" class="b-mini-del" data-bcard-act="chk-del" data-nid="${n.id}" data-item-id="${esc(it.id)}" title="Ta bort rad">×</button>` : ''}</div>`).join('')}</div>
${lock.ok ? `<div class="b-card-actions"><button type="button" class="btn sm" data-bcard-act="chk-add" data-nid="${n.id}">+ Lägg till</button></div>` : ''}`;
 }
 if (singleTimer) {
  const tState = singleTimer.isRoomTimer ? el.getRoomTimerValue('room') : el.getWidgetStateValue(singleTimer.id);
  const disp = computeTimerStateDisplay(tState, singleTimer.specInfo, now);
  const durMs = Number(tState?.durationMs) || (Number(tState?.duration) ? Number(tState.duration) * 1000 : 0) || Number(singleTimer.specInfo?.durationMs || 0);
  const pct = durMs > 0 ? Math.max(0, Math.min(100, Math.round((disp.remainingMs / durMs) * 100))) : 100;
  const labelText = String(tState?.label || singleTimer.label || (singleTimer.isRoomTimer ? 'Rumstimer' : 'Timer'));
  const statusText = disp.done ? 'Klar' : disp.running ? 'Pågår' : tState ? 'Pausad' : 'Redo';
  const isEditingTimer = Boolean(el._editingTimerNoteIds?.has(n.id) && lock.ok);
  const canControl = singleTimer.isRoomTimer ? el.isAdmin : true;
  return `<div class="b-timer-card">
 <div class="b-timer-head"><span class="b-timer-label">${esc(labelText)}</span><span class="b-timer-badge${disp.running ? ' is-running' : ''}${disp.done ? ' is-done' : ''}">${esc(statusText)}</span></div>
 <div class="b-timer-display${disp.running ? ' is-running' : ''}${disp.done ? ' is-done' : ''}" data-live-timer="${esc(singleTimer.id)}" data-timer-spec="${esc(singleTimer.spec || '')}" data-timer-clock-only="1" data-chip-raw="${esc(String(n.text || '').trim())}"><span class="c-chip-lbl">${esc(formatCountdownMs(disp.remainingMs))}</span></div>
 <div class="b-timer-bar" aria-hidden="true"><span class="b-timer-bar-fill${disp.remainingMs > 0 && disp.remainingMs <= 10_000 ? ' is-urgent' : ''}" style="width:${pct}%"></span></div>
 ${canControl || lock.ok ? `<div class="b-timer-controls">${canControl ? `<button type="button" class="b-timer-btn primary" data-btimer-act="toggle" data-nid="${n.id}" title="${disp.running ? 'Pausa timer' : 'Starta timer'}" aria-label="${disp.running ? 'Pausa' : 'Starta'}">${disp.running ? '⏸' : '▶'}</button><button type="button" class="b-timer-btn" data-btimer-act="sub1m" data-nid="${n.id}" title="Minska 1 minut">-1m</button><button type="button" class="b-timer-btn" data-btimer-act="add1m" data-nid="${n.id}" title="Lägg till 1 minut">+1m</button><button type="button" class="b-timer-btn" data-btimer-act="reset" data-nid="${n.id}" title="Återställ timer">↺</button>` : ''}${lock.ok ? `<button type="button" class="b-timer-btn${isEditingTimer ? ' on' : ''}" data-btimer-act="edit" data-nid="${n.id}" title="Ändra tid eller etikett">✎ Tid</button>` : ''}</div>` : ''}
 ${isEditingTimer ? `<div class="b-timer-editor"><div class="b-timer-presets">${['1m', '3m', '5m', '10m', '15m'].map(spSpec => `<button type="button" class="b-timer-preset${singleTimer.spec === spSpec ? ' on' : ''}" data-btimer-preset="${spSpec}" data-nid="${n.id}">${spSpec}</button>`).join('')}</div><form class="b-timer-form" data-btimer-form="${n.id}"><input type="text" class="b-timer-inp" data-btimer-spec="${n.id}" value="${esc(singleTimer.spec || '5m')}" placeholder="5m, 90s, 14:30" aria-label="Tid"><input type="text" class="b-timer-inp" data-btimer-label="${n.id}" value="${esc(tState?.label || singleTimer.label || '')}" placeholder="Etikett (valfri)" aria-label="Etikett"><button type="submit" class="b-timer-save">Spara</button></form></div>` : ''}
</div>`;
 }
 const richBody = n.text ? el.renderBoardRichText(n.text) : `<span class="placeholder">${lock.ok ? placeholder : ''}</span>`;
 return `${n.kind === 'ticket' && n.title ? `<div class="ticket-title">${el.renderBoardRichText(n.title)}</div>` : ''}<div class="note-text">${richBody}</div>`;
}

function buildNoteTools(el, n, s, lock, sp, mine, sectionLeft, commentCount) {
 if (n.masked) return [];
 const tools = [];
 if ((s.pickMode === 'board' || s.pickMode === 'section') && !s.ghost && n.kind !== 'heading' && n.kind !== 'text') {
  tools.push(
   `<button type="button" data-act="pick" class="${mine ? 'on' : ''}" aria-pressed="${mine}" aria-label="${mine ? 'Ta tillbaka röst' : 'Rösta'}" title="${mine ? 'Ta tillbaka röst' : `Rösta (${sectionLeft ?? 0} kvar)`}">${icon(mine ? 'starFilled' : 'star', 14)}</button>`
  );
 }
 if ((s.claimMode !== 'off' || el.isAdmin) && n.kind !== 'heading' && n.kind !== 'text') {
  const canRelease = n.claimedBy && (n.claimedBy.id === el.me.id || el.isAdmin);
  if (!n.claimedBy || canRelease)
   tools.push(
    `<button type="button" data-act="claim" aria-label="${canRelease ? 'Släpp ansvar' : 'Ta ansvar'}" title="${canRelease ? 'Släpp ansvar' : 'Ta ansvar – låser lappen åt dig'}">${icon(canRelease ? 'unlock' : 'hand', 14)}</button>`
   );
 }
 tools.push(
  `<button type="button" data-act="comment" aria-label="Kommentarer" title="Kommentarer">${icon('messageSquare', 14)}${commentCount ? `<span class="tool-badge">${commentCount}</span>` : ''}</button>`
 );
 if (!s.frozen || el.isAdmin)
  tools.push(
   `<button type="button" data-act="connect" aria-label="Koppla pil" title="Koppla till annat objekt (L eller Ctrl+dra)">${icon('link2', 14)}</button>`
  );
 if (el.isAdmin)
  tools.push(
   `<button type="button" data-act="spotlight" class="${s.spotlight?.noteId === n.id ? 'on' : ''}" aria-label="Spotlight" title="Fokusera gruppen här (Spotlight)">${icon('target', 14)}</button>`
  );
 tools.push(
  `<button type="button" data-act="screen-pin" class="${sp ? 'on' : ''}" aria-label="${sp ? 'Lossa från din skärm' : 'Fäst på din skärm'}" title="${sp ? 'Lossa från din skärm (följer med ytan igen)' : 'Fäst lokalt på din skärm (stannar vid pan/zoom)'}">${icon('monitor', 14)}</button>`
 );
 if (n.kind === 'image' && n.imageUrl)
  tools.push(`<button type="button" data-act="enlarge" aria-label="Förstora bild" title="Förstora bild (dubbelklick)">${icon('maximize', 14)}</button>`);
 if (n.kind === 'qr')
  tools.push(
   `<button type="button" data-act="enlarge-qr" aria-label="Visa QR-kod i stort" title="Visa QR-kod &amp; länk i stort">${icon('maximize', 14)}</button>`
  );
 tools.push(`<button type="button" data-act="copy" aria-label="Kopiera objekt" title="Kopiera objekt till Urklippshistorik">⧉</button>`);
 if (n.kind !== 'heading' && n.kind !== 'text')
  tools.push(`<button type="button" data-act="react" aria-label="Reagera" title="Reagera">${icon('smile', 14)}</button>`);
 if (lock.ok) {
  tools.push(
   `<button type="button" data-act="edit" aria-label="${n.kind === 'qr' ? 'Redigera QR-kod' : 'Redigera text'}" title="${n.kind === 'qr' ? 'Redigera titel &amp; länk' : 'Redigera'}">${icon('pencil', 14)}</button>`
  );
  if (s.colorMode === 'free' || el.isAdmin)
   tools.push(`<button type="button" data-act="color" aria-label="Byt färg" title="Färg">${icon('palette', 14)}</button>`);
  if (n.kind !== 'heading' && n.kind !== 'text') {
   tools.push(
    `<button type="button" data-act="collapse" class="${n.collapsed ? 'on' : ''}" aria-label="${n.collapsed ? 'Expandera kort' : 'Komprimera kort'}" title="${n.collapsed ? 'Expandera kort' : 'Komprimera kort'}">${icon(n.collapsed ? 'maximize' : 'layers', 14)}</button>`
   );
   tools.push(`<button type="button" data-act="style" aria-label="Stil och typsnitt" title="Stil, typsnitt & anonymitet">${icon('sliders', 14)}</button>`);
  }
  if (n.kind === 'note' || n.kind === 'ticket')
   tools.push(
    `<button type="button" data-act="ticket" aria-label="${n.kind === 'ticket' ? 'Gör till lapp' : 'Gör till ticket'}" title="${n.kind === 'ticket' ? 'Gör till lapp' : 'Gör till ticket'}">${icon(n.kind === 'ticket' ? 'stickyNote' : 'ticket', 14)}</button>`
   );
  if (el.isAdmin && n.kind !== 'heading' && n.kind !== 'text')
   tools.push(
    `<button type="button" data-act="pin" class="${n.pinned ? 'on' : ''}" aria-label="${n.pinned ? 'Lossa' : 'Nåla fast'}" title="${n.pinned ? 'Lossa' : 'Nåla fast (låst för deltagare)'}">${icon('pin', 14)}</button>`
   );
  tools.push(`<button type="button" data-act="delete" aria-label="Ta bort" title="Ta bort">${icon('trash', 14)}</button>`);
 }
 return tools;
}

function patchFocusedChecklistOrTable(node, n, activeEl) {
 if (n.kind === 'checklist') {
  const list =
   Array.isArray(n.items) && n.items.length ? n.items : Array.isArray(n.checklist) && n.checklist.length ? n.checklist : [{id: 'c1', text: '', done: false}];
  const existingInputs = [...node.querySelectorAll('[data-bchk-text]')];
  if (existingInputs.length !== list.length || !existingInputs.every((inp, idx) => inp.dataset.itemId === String(list[idx].id))) return false;
  const titleInp = node.querySelector(`[data-bchk-title="${n.id}"]`);
  if (titleInp && titleInp !== activeEl && titleInp.value !== (n.title || 'Checklista')) titleInp.value = n.title || 'Checklista';
  list.forEach((it, idx) => {
   const rowInp = existingInputs[idx];
   const cb = node.querySelector(`[data-bchk-toggle="${n.id}"][data-item-id="${it.id}"]`);
   if (cb && cb !== activeEl) cb.checked = Boolean(it.done);
   rowInp.closest('.b-chk-row')?.classList.toggle('done', Boolean(it.done));
   if (rowInp !== activeEl && rowInp.value !== (it.text || '')) rowInp.value = it.text || '';
  });
  return true;
 }
 if (n.kind === 'table') {
  const hdrs = Array.isArray(n.headers) && n.headers.length ? n.headers : ['Kolumn 1', 'Kolumn 2'];
  const tblRows = Array.isArray(n.rows) && n.rows.length ? n.rows : [hdrs.map(() => '')];
  const hdrInputs = node.querySelectorAll('[data-btbl-hdr]');
  const cellInputs = node.querySelectorAll('[data-btbl-cell]');
  if (hdrInputs.length !== hdrs.length || cellInputs.length !== tblRows.length * hdrs.length) return false;
  const titleInp = node.querySelector(`[data-btbl-title="${n.id}"]`);
  if (titleInp && titleInp !== activeEl && titleInp.value !== (n.title || 'Tabell')) titleInp.value = n.title || 'Tabell';
  hdrInputs.forEach((inp, ci) => {
   if (inp !== activeEl && inp.value !== String(hdrs[ci] ?? '')) inp.value = String(hdrs[ci] ?? '');
  });
  cellInputs.forEach(inp => {
   const val = String(tblRows[Number(inp.dataset.row)]?.[Number(inp.dataset.col)] ?? '');
   if (inp !== activeEl && inp.value !== val) inp.value = val;
  });
  return true;
 }
 return false;
}

export function renderBoardNotes(el) {
 const layer = el.$('.notes');
 const seen = new Set();
 const s = el.doc.settings;
 const tickets = Object.values(el.doc.notes)
  .filter(n => n.kind === 'ticket')
  .sort((a, b) => a.createdAt - b.createdAt || (a.id < b.id ? -1 : 1));
 const ticketNo = new Map(tickets.map((t, i) => [t.id, i + 1]));
 const left = picksLeft(el.doc, el.me.id);
 const editors = new Map();
 const rtPeers = el.rt?.peers;
 if (rtPeers) for (const p of rtPeers.values()) if (p.editing && p.cid !== el.me.cid) editors.set(p.editing, p);
 const now = Date.now();
 const secDrag = el.localDrag?.kind === 'section' && el.localDrag.moved ? el.localDrag : null;
 const secDx = secDrag ? secDrag.x - secDrag.ox : 0;
 const secDy = secDrag ? secDrag.y - secDrag.oy : 0;
 if (el._twinsSeq !== el.doc.seq) {
  el._twinsSeq = el.doc.seq;
  const twinMap = new Map();
  for (const t of findTwinPairs(el.doc.notes)) {
   if (!twinMap.has(t.a)) twinMap.set(t.a, {otherId: t.b, score: t.score});
   if (!twinMap.has(t.b)) twinMap.set(t.b, {otherId: t.a, score: t.score});
  }
  el._twinsCache = twinMap;
 }
 const twinOf = el._twinsCache;
 const focusCounts = new Map();
 if (el.selected) focusCounts.set(el.selected, 1);
 if (rtPeers) for (const p of rtPeers.values()) if (p.cid !== el.me.cid && p.focusNote) focusCounts.set(p.focusNote, (focusCounts.get(p.focusNote) ?? 0) + 1);
 const ptsLeft = s.pickMode === 'points' ? pointsLeft(el.doc, el.me.id) : null;
 const boardAnon = el.isAnonymizedView();
 const highlightPerson = !boardAnon && el.highlightPersonId ? el.getParticipantsList().find(p => p.id === el.highlightPersonId) : null;
 const forceNoteId = el._forceNoteRenderId || null;
 el._forceNoteRenderId = null;
 const liveWidgetsSig = el.doc?.liveWidgets ? JSON.stringify(el.doc.liveWidgets) : '';
 const liveOnlineSig = `${el.rt?.peers?.size ?? 0}`;
 const liveTimerSig = s.timer ? `${s.timer.startedAt}:${s.timer.endsAt}` : '';
 const deckLayout = new Map();
 const activeTab = el.activeTabId || 'tab_main';
 for (const sec of Object.values(el.doc.sections)) {
  if ((sec.tabId || 'tab_main') !== activeTab || !el.isSectionStacked(sec)) continue;
  const cards = el.sectionCardOrder(sec.id);
  if (cards.length < 2) continue;
  const headIdx = (el.sectionDeckIndex.get(sec.id) ?? 0) % cards.length;
  const secX = secDrag?.id === sec.id ? secDrag.x : sec.x;
  const secY = secDrag?.id === sec.id ? secDrag.y : sec.y;
  for (let k = 0; k < cards.length; k++) {
   const card = cards[(headIdx + k) % cards.length];
   if (k === 0) deckLayout.set(card.id, {role: 'top', x: secX + 24, y: secY + 76, z: 7});
   else if (k <= 3) deckLayout.set(card.id, {role: 'peek', x: secX + 24 + k * 7, y: secY + 76 + k * 5, z: 6 - k});
   else deckLayout.set(card.id, {role: 'hidden', x: secX + 24, y: secY + 76, z: 1});
  }
 }
 for (const n of Object.values(el.doc.notes)) {
  if ((n.tabId || 'tab_main') !== activeTab) continue;
  seen.add(n.id);
  let node = el.noteEls.get(n.id);
  const fresh = !node;
  const sp = el.getScreenPin(n);
  const targetHost = sp && el.pinnedHud ? el.pinnedHud : layer;
  if (!node) {
   node = document.createElement('article');
   node.className = 'note enter';
   node.dataset.id = n.id;
   targetHost.append(node);
   el.noteEls.set(n.id, node);
   setTimeout(() => node.classList.remove('enter'), 400);
  } else if (node.parentElement !== targetHost) targetHost.append(node);
  if (n.masked) el.wasMasked.add(n.id);
  const deck = sp ? null : deckLayout.get(n.id) || null;
  const d = !deck && el.localDrag?.id === n.id && el.localDrag.kind.startsWith('note') ? el.localDrag : null;
  const sd = el.localDrag?.id === n.id && el.localDrag.kind.startsWith('screen-note') ? el.localDrag : null;
  const multiDrag =
   !sp &&
   !deck &&
   !d &&
   el.localDrag?.kind === 'note' &&
   el.localDrag.moved &&
   el.selectedIds.size > 1 &&
   el.selectedIds.has(el.localDrag.id) &&
   el.selectedIds.has(n.id)
    ? el.localDrag
    : null;
  const remote = !sp && !deck ? el.remoteDrags.get(n.id) : null;
  if (remote && now - remote.at > 3000) el.remoteDrags.delete(n.id);
  const followSec = !sp && !deck && secDrag && n.sectionId === secDrag.id;
  const remoteSec = !sp && !deck && !followSec && n.sectionId ? el.remoteDrags.get(n.sectionId) : null;
  const remoteSecOrig = remoteSec ? el.doc.sections?.[n.sectionId] : null;
  const x = sp
   ? sd?.kind === 'screen-note'
    ? sd.x
    : sp.x
   : deck
     ? deck.x
     : (d?.kind === 'note' ? d.x : remote ? remote.x : n.x) +
       (followSec ? secDx : remoteSec && remoteSecOrig ? remoteSec.x - remoteSecOrig.x : 0) +
       (multiDrag ? multiDrag.x - multiDrag.ox : 0);
  const y = sp
   ? sd?.kind === 'screen-note'
    ? sd.y
    : sp.y
   : deck
     ? deck.y
     : (d?.kind === 'note' ? d.y : remote ? remote.y : n.y) +
       (followSec ? secDy : remoteSec && remoteSecOrig ? remoteSec.y - remoteSecOrig.y : 0) +
       (multiDrag ? multiDrag.y - multiDrag.oy : 0);
  const w = sp ? (sd?.kind === 'screen-note-resize' ? sd.w : sp.w) : d?.kind === 'note-resize' ? d.w : n.w;
  const h = sp ? (sd?.kind === 'screen-note-resize' ? sd.h : sp.h) : d?.kind === 'note-resize' ? d.h : n.h;
  node.style.transform = `translate(${x}px, ${y}px)`;
  node.style.setProperty('--nx', `${x}px`);
  node.style.setProperty('--ny', `${y}px`);
  node.style.width = `${w}px`;
  if (deck) node.style.zIndex = String(deck.z);
  else if (!d && !sd && !el.selectedIds.has(n.id) && el.selected !== n.id && !node.style.zIndex) node.style.zIndex = '';
  node.classList.toggle('screen-pinned', Boolean(sp));
  node.classList.toggle('in-deck', Boolean(deck));
  node.classList.toggle('deck-top', deck?.role === 'top');
  node.classList.toggle('deck-peek', deck?.role === 'peek');
  node.classList.toggle('deck-hidden', deck?.role === 'hidden');
  const canWriteCard = canEdit(el.doc, n, el.me).ok;
  const singleTimer = !n.masked && !n.collapsed && (n.kind === 'note' || n.kind === 'text' || n.kind === 'heading') ? extractSingleTimerToken(n.text) : null;
  node.classList.toggle('is-timer-card', Boolean(singleTimer));
  if (singleTimer) {
   const tw = Math.max(160, Number(w) || 260);
   const th = Math.max(96, Number(h) || 154);
   node.style.setProperty('--timer-w', `${tw}px`);
   node.style.setProperty('--timer-h', `${th}px`);
   node.style.setProperty('--timer-scale', Math.max(0.62, Math.min(3.8, Math.min(tw / 230, th / 138))).toFixed(3));
   node.dataset.timerCompact = tw < 210 || th < 126 ? '1' : '0';
  } else {
   node.style.removeProperty('--timer-w');
   node.style.removeProperty('--timer-h');
   node.style.removeProperty('--timer-scale');
   delete node.dataset.timerCompact;
  }
  if (n.kind === 'checklist' && d?.kind !== 'note-resize' && sd?.kind !== 'screen-note-resize' && !sp && !n.collapsed) {
   node.style.height = 'auto';
   node.style.minHeight = `${computeChecklistHeight((n.items || n.checklist || []).length, h)}px`;
  } else if (n.kind === 'table' && d?.kind !== 'note-resize' && sd?.kind !== 'screen-note-resize' && !sp && !n.collapsed) {
   node.style.height = 'auto';
   node.style.minHeight = `${computeTableHeight(Math.max(1, (n.rows || []).length), h, canWriteCard)}px`;
  } else {
   node.style.height = `${h}px`;
   node.style.minHeight = '';
  }
  if (highlightPerson) node.dataset.authorMatch = noteMatchesParticipant(n, highlightPerson) ? 'true' : 'false';
  else delete node.dataset.authorMatch;
  if (n.kind === 'heading' || n.kind === 'text') {
   for (let ti = 0; ti < THEME_PALETTE_SIZE; ti++) node.classList.remove(`tone-${ti}`);
   delete node.dataset.tone;
   node.style.removeProperty('--card-ink');
   const isLightMode = (el.boardEl?.getAttribute?.('data-theme-mode') || el.getAttribute?.('data-theme-mode')) === 'light';
   const rawColor = String(n.color || '').trim();
   const isLightDefault = /^#(?:fff(?:fff)?|f8fafc|f1f5f9|e2e8f0)$/i.test(rawColor);
   if (isLightDefault) node.dataset.lightDefault = '1';
   else delete node.dataset.lightDefault;
   node.style.setProperty('--c', rawColor === '#18181b' || (isLightMode && isLightDefault) ? 'var(--ink)' : n.color);
  } else {
   delete node.dataset.lightDefault;
   applyToneClass(node, n.color, {fallbackInk: n.kind === 'note'});
  }
  node.dataset.style = n.cardStyle || 'solid';
  if (n.font) node.dataset.font = n.font;
  else delete node.dataset.font;
  node.classList.toggle('collapsed', Boolean(n.collapsed));
  node.classList.toggle('dragging', Boolean(d?.moved || sd?.moved || multiDrag || remote || followSec || remoteSec));
  node.classList.toggle('selected', el.selected === n.id || el.selectedIds.has(n.id));
  node.classList.toggle('shape-cloud', n.shape === 'cloud');
  node.classList.toggle('shape-diamond', n.shape === 'diamond');
  node.classList.toggle('spotlight-target', s.spotlight?.noteId === n.id);
  node.classList.toggle('shared-focus', (focusCounts.get(n.id) ?? 0) >= 2);
  const mergedFresh = Boolean(n.mergedAt && now - n.mergedAt < 5000);
  node.classList.toggle('is-merged-origin', Boolean(n.mergedFromTab));
  node.classList.toggle('is-merged-fresh', mergedFresh);
  const twin = twinOf.get(n.id);
  const totalPts = notePoints(n);
  const myPts = n.points?.[el.me.id] ?? 0;
  const editor = editors.get(n.id);
  const mine = n.picks.includes(el.me.id);
  const sectionLeft = s.pickMode === 'section' ? picksLeft(el.doc, el.me.id, n.sectionId) : left;
  const commentCount = (n.comments ?? []).length;
  const reactTotal = Object.values(n.reactions ?? {}).reduce((a, b) => a + b.length, 0);
  const heatScore = n.picks.length * 2 + Math.floor(totalPts / 10) + commentCount + reactTotal;
  node.dataset.heat = heatScore >= 6 ? '3' : heatScore >= 3 ? '2' : heatScore >= 1 ? '1' : '0';
  node.dataset.resonant = n.coAuthors?.length || commentCount > 0 || n.picks.length > 0 || totalPts > 0 ? '1' : '0';
  node.dataset.unowned = n.claimedBy ? '0' : '1';
  const hasRichLive =
   (typeof n.text === 'string' && (n.text.includes('[[') || n.text.includes('@'))) ||
   (typeof n.title === 'string' && (n.title.includes('[[') || n.title.includes('@')));
  const authorDisplayMode = el.authorDisplayOverride || el.doc?.settings?.authorDisplay || 'initials';
  const sig = [
   n,
   commentCount,
   editor?.name,
   sectionLeft,
   ticketNo.get(n.id),
   el.isAdmin,
   s.pickMode,
   s.claimMode,
   s.picksHidden,
   s.colorMode,
   authorDisplayMode,
   el.lens,
   twin?.otherId,
   totalPts,
   myPts,
   ptsLeft,
   mergedFresh,
   boardAnon,
   Boolean(sp),
   el._graphRev,
   el._editingTimerNoteIds?.has(n.id) ? 'te1' : 'te0',
   n.budget ?? '',
   n.overLimit ? '1' : '0',
   n.limitBadge || '',
   n.meta ? JSON.stringify(n.meta) : '',
   hasRichLive ? `${liveWidgetsSig}|${liveOnlineSig}|${liveTimerSig}|${n.text?.includes('[[progress:') ? el.doc.seq : ''}` : ''
  ].join('|');
  if (el.editing === n.id || (node._note === n && node._sig === sig && !fresh && forceNoteId !== n.id)) continue;
  const activeEl = el.root.activeElement;
  if (forceNoteId !== n.id && activeEl && node.contains(activeEl) && !n.collapsed && !n.masked) {
   if (patchFocusedChecklistOrTable(node, n, activeEl) || (singleTimer && el._editingTimerNoteIds?.has(n.id))) {
    node._note = n;
    node._sig = sig;
    continue;
   }
  }
  node._note = n;
  node._sig = sig;
  const lock = canEdit(el.doc, n, el.me);
  const isAnon = Boolean(boardAnon || n.anonymous);
  node.dataset.state = n.claimedBy ? (n.claimedBy.id === el.me.id ? 'claimed-mine' : 'claimed') : 'free';
  node.classList.toggle('ticket', n.kind === 'ticket');
  node.classList.toggle('heading', n.kind === 'heading');
  node.classList.toggle('text', n.kind === 'text');
  node.classList.toggle('table-card', n.kind === 'table');
  node.classList.toggle('checklist-card', n.kind === 'checklist');
  node.classList.toggle('masked', Boolean(n.masked));
  node.classList.toggle('pinned', n.pinned);
  node.classList.toggle('locked', !lock.ok);
  node.classList.toggle('picked', mine);
  node.classList.toggle(
   'empty-meta',
   !Boolean(
    n.claimedBy ||
     (s.pickMode !== 'off' && n.picks.length) ||
     (n.hidden && !n.masked) ||
     commentCount ||
     n.mergedFromTab ||
     n.overLimit ||
     Number.isFinite(n.budget)
   )
  );
  node.setAttribute(
   'aria-label',
   n.masked
    ? `Hemlig lapp från ${isAnon ? 'Anonym' : n.authorName}`
    : `${n.kind === 'ticket' ? 'Ticket' : n.kind === 'heading' ? 'Rubrik' : n.kind === 'text' ? 'Text' : 'Lapp'}: ${[n.title, n.text].filter(Boolean).join(' – ') || 'tom'}`
  );
  node.classList.toggle('shortcut-card', n.kind === 'shortcut');
  node.classList.toggle('image-card', n.kind === 'image');
  node.classList.toggle('person-card', n.kind === 'person');
  node.classList.toggle('qr-card', n.kind === 'qr');
  const displayAuthor = isAnon ? 'Anonym' : n.authorName;
  const coCount = isAnon ? 0 : (n.coAuthors?.filter(a => a !== n.authorName).length ?? 0);
  const placeholder = n.kind === 'heading' ? 'Klicka för rubrik' : n.kind === 'text' ? 'Klicka för text' : 'Klicka för att skriva';
  const reactions = Object.entries(n.reactions)
   .filter(([, list]) => list.length)
   .map(
    ([em, list]) =>
     `<button type="button" class="reaction${list.includes(el.me.id) ? ' mine' : ''}" data-act="react-pick" data-v="${em}" aria-label="${em} ${list.length}">${reactionGraphic(em, 14)}<b>${list.length}</b></button>`
   )
   .join('');
  const picks =
   s.pickMode === 'points' && (totalPts || myPts)
    ? `<span class="picks" title="${s.picksHidden ? 'Blinda poäng' : `${totalPts} poäng`}">${icon('flame', 11)} ${s.picksHidden ? `${myPts}p` : `${totalPts}p`}</span>`
    : s.pickMode !== 'off' && s.pickMode !== 'points' && n.picks.length
      ? `<span class="picks" title="${s.picksHidden ? 'Blinda val – bara din röst syns' : `${n.picks.length} röster`}">${icon('starFilled', 11)}${s.picksHidden ? '' : ` ${n.picks.length}`}</span>`
      : '';
  const twinPill =
   twin && !n.masked
    ? `<button type="button" class="twin-pill" data-act="merge-twin" data-other="${twin.otherId}" title="Liknande lapp (${Math.round(twin.score * 100)}%) – slå ihop">${icon('gitMerge', 11)} Tvilling</button>`
    : '';
  const ptsBar =
   s.pickMode === 'points' && !s.ghost && !n.masked && n.kind !== 'heading' && n.kind !== 'text'
    ? `<div class="pts-bar" role="group" aria-label="Poängröstning"><button type="button" class="pts-btn" data-act="pts" data-delta="-10" ${myPts >= 10 ? '' : 'disabled'}>-10</button><span class="pts-val" title="Dina poäng här">${myPts}p</span><button type="button" class="pts-btn" data-act="pts" data-delta="10" ${ptsLeft >= 10 ? '' : 'disabled'}>+10</button><button type="button" class="pts-btn" data-act="pts" data-delta="25" ${ptsLeft >= 25 ? '' : 'disabled'}>+25</button></div>`
    : '';
  const claimPeer = n.claimedBy && rtPeers ? [...rtPeers.values()].find(p => p.id === n.claimedBy.id) : null;
  const claimShowAnon = Boolean(isAnon && n.claimedBy?.id !== el.me.id);
  const claimLabel = n.claimedBy ? (claimShowAnon ? 'Anonym' : n.claimedBy.id === el.me.id ? 'Din' : n.claimedBy.name) : '';
  const claimKey = n.claimedBy ? String(n.claimedBy.id || n.claimedBy.name || '') : '';
  const claim = n.claimedBy
   ? claimShowAnon
    ? `<span class="claim" style="--pc:#64748b" title="Ansvarig: Anonym">${icon('lock', 10)} Anonym</span>`
    : `<button type="button" class="claim ev-person-trigger" data-ev-person="${esc(claimKey)}" data-person-chip="${esc(claimKey)}" data-person-name="${esc(n.claimedBy.name)}" style="--pc:${esc(sanitizeCssColor(claimPeer?.color ?? '#52525b', '#52525b'))}" title="Ansvarig: ${esc(n.claimedBy.name)}">${icon('lock', 10)} ${esc(claimLabel)}</button>`
   : '';
  const cmtPill = commentCount
   ? `<button type="button" class="cmt-pill" data-act="comment" title="Öppna kommentarer">${icon('messageSquare', 10)} ${commentCount}</button>`
   : '';
  const tools = buildNoteTools(el, n, s, lock, sp, mine, sectionLeft, commentCount);
  const shapeBg =
   n.shape === 'diamond'
    ? '<svg class="note-shape-bg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polygon points="50,3 97,50 50,97 3,50"/></svg>'
    : n.shape === 'cloud'
      ? '<svg class="note-shape-bg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M24,84 C12,84 4,76 4,65 C4,56 10,49 18,47 C17,44 17,41 18,37 C20,26 30,19 41,21 C46,12 58,9 68,14 C75,18 79,25 79,33 C89,35 96,43 96,54 C96,67 86,77 74,78 C71,82 65,85 58,85 C52,85 47,83 43,80 C38,83 31,84 24,84 Z"/></svg>'
      : '';
  const authorColor = isAnon
   ? '#64748b'
   : (rtPeers ? [...rtPeers.values()].find(p => p.id === n.authorId || p.name === n.authorName)?.color : null) ||
     colorFor(String(n.authorId || displayAuthor || n.id || ''));
  const showFullAuthor = (el.authorDisplayOverride || el.doc?.settings?.authorDisplay || 'initials') === 'full';
  const authorInit = isAnon ? '?' : initials(displayAuthor);
  const authorLookup = String(n.authorEmail || n.authorId || displayAuthor || '');
  const safeAuthorColor = esc(sanitizeCssColor(authorColor, '#64748b'));
  const authorChipHtml =
   n.kind === 'heading' || n.kind === 'text' || n.kind === 'ticket' || n.kind === 'qr'
    ? ''
    : isAnon
      ? `<span class="author author-anon" title="Anonym">Anonym</span>`
      : `<button type="button" class="author author-person-chip ev-person-trigger" data-ev-person="${esc(authorLookup)}" data-person-chip="${esc(authorLookup)}" data-person-name="${esc(displayAuthor)}" style="--ac:${safeAuthorColor}" title="${esc(displayAuthor)}${coCount > 0 ? ` (+${coCount})` : ''}" aria-label="Personkort för ${esc(displayAuthor)}"><span class="author-initials">${esc(authorInit)}</span>${showFullAuthor ? `<span class="author-full">${esc(displayAuthor)}</span>` : ''}${coCount > 0 ? `<span class="author-co">+${coCount}</span>` : ''}</button>`;
  const ticketHead =
   n.kind === 'ticket'
    ? `<div class="ticket-head"><span class="ticket-no">#${ticketNo.get(n.id)}</span>${isAnon ? `<span class="ticket-sender" title="Avsändare: Anonym"><span class="ticket-sender-dot" style="--sc:#64748b"></span><span>Anonym</span></span>` : `<button type="button" class="ticket-sender ev-person-trigger" data-ev-person="${esc(authorLookup)}" data-person-chip="${esc(authorLookup)}" data-person-name="${esc(displayAuthor)}" title="Avsändare: ${esc(displayAuthor)}${coCount > 0 ? ` (+${coCount})` : ''}" aria-label="Personkort för ${esc(displayAuthor)}"><span class="ticket-sender-dot" style="--sc:${safeAuthorColor}"></span><span>${esc(showFullAuthor ? displayAuthor : authorInit)}${coCount > 0 ? ` +${coCount}` : ''}</span></button>`}</div>`
    : '';
  const mergePill = n.mergedFromTab
   ? `<span class="merge-origin-pill" title="Sammanslagen från fliken ${esc(n.mergedFromTab)}">Från ${esc(n.mergedFromTab)}</span>`
   : '';
  const bodyHtml = buildNoteBodyHtml(el, n, lock, placeholder, displayAuthor, now, singleTimer);
  const itemMetaHtml = !n.masked ? renderItemMetaBadgesHtml(n.meta, {targetId: n.id, actorId: el.me?.id, compact: true}) : '';
  const limitBadgeHtml =
   !n.masked && n.overLimit ? `<span class="note-limit-badge" title="${esc(n.limitBadge || 'Över gräns')}">⚠ ${esc(n.limitBadge || 'Över gräns')}</span>` : '';
  const budgetChipHtml = !n.masked && Number.isFinite(n.budget) ? `<span class="note-budget-chip" title="Budget / Värde">${esc(String(n.budget))}</span>` : '';
  el._setNodeHtml(
   node,
   `${shapeBg}${ticketHead}${bodyHtml}
<footer class="note-meta">${n.hidden && !n.masked ? `<span class="chip ghost">${icon('eyeOff', 11)} Bara du ser texten</span>` : ''}${n.liveRef ? `<span class="pulse-vote-chip" title="Live-länkad — uppdateras automatiskt från anteckning">⚡ Live</span>` : ''}${Number(n.pulseVotes) > 0 ? `<span class="pulse-vote-chip" title="Röster från ${esc(toolFullName('pulse'))}">⚡ ${Number(n.pulseVotes)}</span>` : ''}${limitBadgeHtml}${budgetChipHtml}${mergePill}${claim}${picks}${ptsBar}${twinPill}${cmtPill}${itemMetaHtml}${authorChipHtml}</footer>
${reactions ? `<div class="reactions">${reactions}</div>` : ''}
${editor ? `<div class="typing" style="--pc:${isAnon ? '#64748b' : esc(sanitizeCssColor(editor.color, '#64748b'))}">${icon('pencil', 11)} ${esc(isAnon ? 'Någon skriver…' : `${editor.name} skriver…`)}</div>` : ''}
${tools.length ? `<div class="note-tools" role="toolbar" aria-label="Lappverktyg">${tools.join('')}</div>` : ''}
${sp || (lock.ok && !n.masked) ? `<div class="resize" aria-hidden="true"></div><div class="resize-e" aria-hidden="true"></div><div class="resize-s" aria-hidden="true"></div>` : ''}`
  );
 }
 for (const [id, node] of el.noteEls) {
  if (!seen.has(id)) {
   node.classList.add('leave');
   el.noteEls.delete(id);
   setTimeout(() => node.remove(), 200);
   if (el.selected === id) el.selected = null;
  }
 }
 const cloneDrag = el.localDrag?.kind === 'note-clone' && el.localDrag.moved ? el.localDrag : null;
 const activeGhosts = new Set();
 if (cloneDrag) {
  const moveDx = cloneDrag.x - cloneDrag.ox;
  const moveDy = cloneDrag.y - cloneDrag.oy;
  for (const sid of cloneDrag.sourceIds || []) {
   const sn = el.doc?.notes?.[sid];
   const srcEl = el.noteEls.get(sid);
   if (!sn || !srcEl) continue;
   activeGhosts.add(sid);
   let ghost = layer.querySelector(`[data-clone-ghost="${sid}"]`);
   if (!ghost) {
    ghost = srcEl.cloneNode(true);
    ghost.removeAttribute('data-id');
    ghost.dataset.cloneGhost = sid;
    ghost.style.pointerEvents = 'none';
    ghost.style.opacity = '0.78';
    ghost.style.zIndex = '9999';
    ghost.classList.add('dragging');
    layer.append(ghost);
   }
   const gx = Math.round(sn.x + moveDx);
   const gy = Math.round(sn.y + moveDy);
   ghost.style.transform = `translate(${gx}px, ${gy}px)`;
   ghost.style.setProperty('--nx', `${gx}px`);
   ghost.style.setProperty('--ny', `${gy}px`);
  }
 }
 for (const ghost of layer.querySelectorAll('[data-clone-ghost]')) if (!activeGhosts.has(ghost.dataset.cloneGhost)) ghost.remove();
 if (el.root) {
  if (!el._liveTicker)
   el._liveTicker = attachLiveTokenTicker(el.root, {getWidgetState: id => el.getWidgetStateValue(id), getRoomTimer: id => el.getRoomTimerValue(id)});
  else el._liveTicker.refresh();
 }
}

export function renderBoardLocalQrCard(el) {
 const hud = el.pinnedHud;
 if (!hud) return;
 let node = hud.querySelector('[data-id="__local_qr__"]');
 if (!el.localQr || !el.doc) {
  node?.remove();
  return;
 }
 if (!node) {
  node = document.createElement('article');
  node.className = 'note qr-card screen-pinned local-qr';
  node.dataset.id = '__local_qr__';
  hud.append(node);
 }
 const sd = el.localDrag?.id === '__local_qr__' && el.localDrag.kind.startsWith('screen-note') ? el.localDrag : null;
 const x = sd?.kind === 'screen-note' ? sd.x : el.localQr.x;
 const y = sd?.kind === 'screen-note' ? sd.y : el.localQr.y;
 const w = sd?.kind === 'screen-note-resize' ? sd.w : el.localQr.w;
 const h = sd?.kind === 'screen-note-resize' ? sd.h : el.localQr.h;
 node.style.transform = `translate(${x}px, ${y}px)`;
 node.style.setProperty('--nx', `${x}px`);
 node.style.setProperty('--ny', `${y}px`);
 node.style.width = `${w}px`;
 node.style.height = `${h}px`;
 node.classList.toggle('dragging', Boolean(sd?.moved));
 const fallback = resolveShareInfo({
  roomId: el.boardId,
  tool: 'whiteboard',
  server: el.server,
  shareUrl: el.getAttribute('share-url') || '',
  code: el.getAttribute('room-code') || ''
 });
 const qrUrl = el.meta?.joinUrl || fallback.joinUrl;
 const qrCode = el.meta?.code || fallback.code;
 const sig = `${qrUrl}|${qrCode}`;
 if (node._sig === sig) return;
 node._sig = sig;
 el._setNodeHtml(
  node,
  `<button type="button" class="b-qr-wrap" data-open-qr aria-label="Visa QR-kod i stort" title="Klicka för stor QR-kod &amp; länk">${renderUnifiedQrCardHtml({joinUrl: qrUrl, code: qrCode, hostHint: formatQrHostHint(qrUrl), size: 172, compact: true})}</button><div class="note-tools" role="toolbar" aria-label="QR-verktyg"><button type="button" data-local-qr-copy aria-label="Kopiera QR-länk" title="Kopiera QR-länk och kod till urklipp">⧉</button><button type="button" data-local-qr-close aria-label="Dölj lokal QR-kod" title="Dölj från din skärm">${icon('x', 14)}</button></div><div class="resize" aria-hidden="true"></div><div class="resize-e" aria-hidden="true"></div><div class="resize-s" aria-hidden="true"></div>`
 );
}
