// Urklipp, klistra in, kommandopalett och verktygsöverföring för Concept | Board (0 .innerHTML).

import {canEdit, newId} from '../model.mjs';
import {looksLikeChecklist, parseAnyDataToTable, parseChecklistText} from '../../notes/parsers.mjs';
import {transferItemsToTargetOps} from '../../suite/convert.mjs';
import {parseQrToken, regenerateLiveWidgetIdsInText} from '../../suite/liveWidgets.mjs';
import {
 isToolElementActiveForClipboard,
 normalizePasteGroup,
 openClipboardHistoryModal,
 pushCanvasSelection,
 pushClipboardEntry,
 resolveClipboardEntryForPaste,
 writeClipboardEntryToNative
} from '../../suite/clipboardHistory.mjs';
import {resolveShareInfo} from '../../suite/share.mjs';
import {openShortcutsModal} from '../../suite/shortcutsModal.mjs';
import {toolFullName, toolShortName} from '../../suite/tokens.mjs';
import {STORE, STRUCTURED_CLIP_KINDS} from './boardConstants.mjs';
import {toast} from './fx.mjs';
import {openAdminDrawer, openShare} from './panels.mjs';
import {openBoardLiveArkProjection} from './syncAndHistoryController.mjs';

export function copySelectedBoardNotes(el, e = null, {overrideNoteIds = null, overrideSectionId = null, silentToast = false} = {}) {
 if (!el.doc || el.editing) return false;
 const tabId = el.activeTabId || 'tab_main';
 const rawIds = Array.isArray(overrideNoteIds) ? overrideNoteIds : el.selectedIds?.size ? [...el.selectedIds] : el.selected ? [el.selected] : [];
 const selectedNotes = rawIds
  .map(id => el.doc?.notes?.[id])
  .filter(n => n && (n.tabId || 'tab_main') === tabId && !n.masked && (!n.hidden || canEdit(el.doc, n, el.me).ok));
 const secId = overrideSectionId || (!rawIds.length ? el.activeSectionId : null);
 const activeSec = secId ? el.doc?.sections?.[secId] : null;
 const sectionNotes = activeSec
  ? Object.values(el.doc?.notes || {}).filter(
     n => n && (n.tabId || 'tab_main') === tabId && n.sectionId === activeSec.id && !n.masked && (!n.hidden || canEdit(el.doc, n, el.me).ok)
    )
  : [];
 const notesToCopy = selectedNotes.length
  ? selectedNotes
  : sectionNotes.length
    ? sectionNotes
    : activeSec
      ? [
         {
          id: activeSec.id,
          kind: 'heading',
          title: activeSec.title || 'Sektion',
          text: activeSec.hint || '',
          color: activeSec.color || '',
          shape: 'rect',
          x: activeSec.x || 0,
          y: activeSec.y || 0,
          w: activeSec.w || 320,
          h: 110
         }
        ]
      : [];
 if (!notesToCopy.length) return false;

 const fallbackShare = resolveShareInfo({
  roomId: el.boardId,
  tool: 'whiteboard',
  server: el.server,
  shareUrl: el.getAttribute('share-url') || '',
  code: el.getAttribute('room-code') || ''
 });
 const roomQrUrl = el.meta?.joinUrl || fallbackShare.joinUrl;
 const roomQrCode = el.meta?.code || fallbackShare.code;

 const copyItems = notesToCopy.map(n => {
  let readableText = n.text || '';
  const checklistItems = n.kind === 'checklist' ? (Array.isArray(n.items) ? n.items : Array.isArray(n.checklist) ? n.checklist : []) : null;
  if (!readableText && checklistItems) readableText = checklistItems.map(it => `${it?.done ? '[x]' : '[ ]'} ${it?.text || ''}`).join('\n');
  else if (!readableText && n.kind === 'table') {
   const hdrs = Array.isArray(n.headers) ? n.headers : [];
   const rows = Array.isArray(n.rows) ? n.rows : [];
   readableText = [hdrs.join(' | '), ...rows.map(r => (Array.isArray(r) ? r.join(' | ') : ''))].filter(Boolean).join('\n');
  }
  const qrMeta =
   n.kind === 'qr'
    ? {
       title: n.title || el.doc?.title || 'QR-kod',
       qrUrl: !n.qrUrl || n.qrUrl === 'room' ? 'room' : n.qrUrl,
       qrCode: n.qrCode || roomQrCode
      }
    : null;
  return {
   ...n,
   ...(qrMeta || {}),
   text: readableText,
   ...(checklistItems ? {items: checklistItems.map(it => ({...it}))} : {}),
   ...(n.kind === 'table'
    ? {headers: Array.isArray(n.headers) ? [...n.headers] : [], rows: Array.isArray(n.rows) ? n.rows.map(r => (Array.isArray(r) ? [...r] : [])) : []}
    : {}),
   ...(n.kind === 'shortcut' && n.shortcut && typeof n.shortcut === 'object' ? {shortcut: {...n.shortcut}} : {}),
   ...(n.kind === 'person' ? {personName: n.personName || n.title || '', personRole: n.personRole || '', personEmail: n.personEmail || ''} : {}),
   w: n.w || 200,
   h: el.noteEls.get(n.id)?.offsetHeight || n.h || 150
  };
 });
 const entry = pushCanvasSelection(copyItems, {sourceTool: 'whiteboard', sourceTitle: el.doc?.title || 'Board'});
 if (!entry) return false;
 el._lastCopyRecord = {entry, at: Date.now()};
 writeClipboardEntryToNative(entry, e?.clipboardData ? e : null);
 if (!silentToast && el.boardEl) {
  toast(el.boardEl, notesToCopy.length > 1 ? `Kopierade ${notesToCopy.length} objekt ✓ (Ctrl+V klistrar in)` : 'Kopierade objekt ✓ (Ctrl+V klistrar in)');
 }
 return true;
}

export function handleBoardCopyEvent(el, e) {
 if (e && !isToolElementActiveForClipboard(el, e)) return;
 const now = Date.now();
 if (e?.clipboardData && el._lastCopyRecord && now - el._lastCopyRecord.at < 260 && el._lastCopyRecord.entry) {
  const cachedEntry = el._lastCopyRecord.entry;
  el._lastCopyRecord = null;
  writeClipboardEntryToNative(cachedEntry, e);
  return;
 }
 const selText = el.root?.getSelection?.()?.toString?.() || globalThis.getSelection?.()?.toString?.() || '';
 if (selText.trim()) {
  const entry = pushClipboardEntry({
   kind: 'text',
   sourceTool: 'whiteboard',
   sourceTitle: el.doc?.title || 'Tavla',
   preview: selText.trim().slice(0, 140),
   plainText: selText
  });
  if (entry) el._lastCopyRecord = {entry, at: now};
  return;
 }
 copySelectedBoardNotes(el, e);
}

export function handleBoardPasteEvent(el, e) {
 if (!el.canAddNotes() || !isToolElementActiveForClipboard(el, e)) return;
 const resolved = resolveClipboardEntryForPaste(e.clipboardData, {structuredKinds: STRUCTURED_CLIP_KINDS});
 if (resolved.entry) {
  e.preventDefault();
  e.stopPropagation();
  void pasteStructuredBoardEntry(el, resolved.entry);
  return;
 }
 const raw = resolved.nativeText || e.clipboardData?.getData('text/plain') || '';
 const trimmedRaw = String(raw || '').trim();
 if (!trimmedRaw) return;
 const center = el.lastCursor?.x !== undefined ? el.lastCursor : el.viewCenter();
 const parsedQr = parseQrToken(trimmedRaw);
 if (parsedQr) {
  e.preventDefault();
  e.stopPropagation();
  void el.createNote({
   x: center.x,
   y: center.y,
   kind: 'qr',
   title: parsedQr.label || el.doc?.title || 'Skanna för att gå med',
   qrUrl: parsedQr.isCurrentRoom ? 'room' : parsedQr.safeTarget || 'room',
   edit: false
  });
  return;
 }
 if (looksLikeChecklist(raw)) {
  e.preventDefault();
  e.stopPropagation();
  const items = parseChecklistText(raw).map(it => ({id: newId('chk'), text: it.text, done: Boolean(it.done), owner: it.owner || ''}));
  void el.createNote({x: center.x, y: center.y, kind: 'checklist', title: 'Checklista', checklist: items, edit: false});
  return;
 }
 if (raw.includes('\t') || raw.includes('|') || (raw.includes('\n') && raw.includes(','))) {
  const tbl = parseAnyDataToTable(raw);
  if (tbl.rows.length >= 1) {
   e.preventDefault();
   e.stopPropagation();
   const clean = v => (v === null || v === undefined ? '' : String(v));
   void el.createNote({
    x: center.x,
    y: center.y,
    kind: 'table',
    title: 'Tabell',
    headers: tbl.headers.map(clean),
    rows: tbl.rows.map(r => r.map(clean)),
    edit: false
   });
   return;
  }
 }
 e.preventDefault();
 e.stopPropagation();
 void el.createNote({x: center.x, y: center.y, kind: 'note', text: regenerateLiveWidgetIdsInText(trimmedRaw), edit: false});
}

export async function pasteStructuredBoardEntry(el, entry) {
 if (!el.doc || !el.canAddNotes() || !entry) return false;
 const center = el.lastCursor?.x !== undefined ? el.lastCursor : el.viewCenter();
 const pasteKey = `${el.activeTabId || 'tab_main'}:${entry.id || entry.copiedAt || entry.plainText || entry.imageUrl || ''}`;
 if (el._lastPasteKey === pasteKey) el._pasteRepeatCount += 1;
 else {
  el._lastPasteKey = pasteKey;
  el._pasteRepeatCount = 1;
 }
 const stageSize = entry.payload?.stageSize || {w: 960, h: 540};
 const normalized = normalizePasteGroup(entry, {targetTool: 'whiteboard', anchor: center, stageSize, pasteCount: el._pasteRepeatCount});
 if (!normalized.length) return false;
 const tabId = el.activeTabId || 'tab_main';
 const createOps = normalized.map(it => {
  const id = newId('n');
  const op = {
   type: 'note.create',
   id,
   kind: it.kind || 'note',
   shape: it.shape || 'rect',
   title: regenerateLiveWidgetIdsInText(it.title || ''),
   text: regenerateLiveWidgetIdsInText(it.text || ''),
   color: it.color || (it.kind === 'heading' || it.kind === 'text' ? '#18181b' : el.myColor()),
   tabId,
   x: Math.round(it.x),
   y: Math.round(it.y),
   w: it.w,
   h: it.h
  };
  if (it.imageUrl) op.imageUrl = it.imageUrl;
  if (it.qrUrl !== undefined) op.qrUrl = String(it.qrUrl ?? '');
  if (it.qrCode !== undefined) op.qrCode = String(it.qrCode ?? '');
  if (Array.isArray(it.items))
   op.items = it.items.map(chk => ({
    id: newId('chk'),
    text: String(chk?.text ?? ''),
    done: Boolean(chk?.done),
    ...(chk?.owner ? {owner: String(chk.owner)} : {})
   }));
  if (Array.isArray(it.headers)) op.headers = it.headers.map(h => String(h ?? ''));
  if (Array.isArray(it.rows)) op.rows = it.rows.map(r => (Array.isArray(r) ? r.map(c => String(c ?? '')) : []));
  if (it.shortcut && typeof it.shortcut === 'object') op.shortcut = {...it.shortcut};
  if (it.kind === 'person' || it.personName !== undefined || it.personRole !== undefined || it.personEmail !== undefined) {
   if (it.personName !== undefined) op.personName = String(it.personName ?? '');
   if (it.personRole !== undefined) op.personRole = String(it.personRole ?? '');
   if (it.personEmail !== undefined) op.personEmail = String(it.personEmail ?? '');
  }
  return op;
 });
 const newIds = createOps.map(o => o.id);
 const ok = await el.commitBatchOps(createOps, 'Klistra in objekt');
 const created = newIds.filter(id => el.doc?.notes?.[id]);
 if (ok && created.length) {
  el.selectedIds = new Set(created);
  el.selected = created[created.length - 1];
  el.rt?.presence({focusNote: el.selected});
  el.render();
  if (el.boardEl) toast(el.boardEl, created.length > 1 ? `Klistrade in ${created.length} objekt ✓` : 'Klistrade in objekt ✓');
  return true;
 }
 return false;
}

export function openBoardClipboardHistory(el) {
 if (!el.root || !el.doc) return;
 openClipboardHistoryModal(el.root, {
  targetTool: 'whiteboard',
  onPaste: async entry => {
   const center = el.lastCursor?.x !== undefined ? el.lastCursor : el.viewCenter();
   if (entry.kind === 'ark-cells' && entry.payload?.matrixValues?.length > 1) {
    const mat = entry.payload.matrixValues;
    const clean = v => (v === null || v === undefined ? '' : String(v));
    await el.createNote({
     x: center.x,
     y: center.y,
     kind: 'table',
     title: entry.sourceTitle || 'Tabell',
     headers: mat[0].map(clean),
     rows: mat.slice(1).map(r => r.map(clean)),
     edit: false
    });
    return;
   }
   if (STRUCTURED_CLIP_KINDS.has(entry.kind)) {
    await pasteStructuredBoardEntry(el, entry);
    return;
   }
   const text = regenerateLiveWidgetIdsInText(entry.plainText || entry.preview || '');
   if (text) await el.createNote({x: center.x, y: center.y, kind: 'note', text, edit: false});
  }
 });
}

export function handleBoardCommandCollect(el, e) {
 const collector = e.detail;
 if (!collector || !el.doc) return;
 collector.setCapability('openClipboard', () => openBoardClipboardHistory(el));
 collector.setCapability('openQr', () => openShare(el));
 collector.addLiveAction({
  id: 'open-shortcuts',
  title: 'Tangentbordsgenvägar (?)',
  subtitle: 'Visa översikt över kortkommandon och musgester',
  icon: '⌨️',
  aliases: ['shortcuts', 'genvägar', 'kortkommandon', 'help', 'hjälp', '?'],
  run: () => openShortcutsModal(el.root, {tool: 'whiteboard'})
 });
 const activeTabLayout = el.activeTabId || 'tab_main';
 const editableSelected = [...(el.selectedIds || [])]
  .map(id => el.doc?.notes?.[id])
  .filter(n => n && (n.tabId || 'tab_main') === activeTabLayout && !el.getScreenPin(n) && canEdit(el.doc, n, el.me).ok);
 if (editableSelected.length >= 2) {
  collector.addLiveAction({
   id: 'board-layout-tidy',
   title: 'Strukturera markerade kort',
   subtitle: `${editableSelected.length} kort i rad, kolumn eller rutnät`,
   icon: '✨',
   aliases: ['strukturera', 'tidy', 'ordna', 'stada'],
   run: () => void el.runBoardSpatialLayout('tidy', editableSelected)
  });
  collector.addLiveAction({
   id: 'board-layout-pack',
   title: 'Fös ihop markerade kort',
   subtitle: `${editableSelected.length} kort tätare utan överlapp`,
   icon: '🧲',
   aliases: ['fos ihop', 'pack', 'samla'],
   run: () => void el.runBoardSpatialLayout('pack', editableSelected)
  });
  collector.addLiveAction({
   id: 'board-layout-spread',
   title: 'Separera markerade kort',
   subtitle: `${editableSelected.length} kort med luft utan överlapp`,
   icon: '↔',
   aliases: ['separera', 'sprid', 'spread'],
   run: () => void el.runBoardSpatialLayout('spread', editableSelected)
  });
 }
 collector.addLiveAction({
  id: 'board-live-ark',
  title: 'Öppna som live-Ark (Synka 1:1)',
  subtitle: 'Speglar sektioner, lappar, itemMeta och formler live i båda riktningar',
  icon: '⇄',
  aliases: ['ark', 'live-ark', 'synka', '1:1', 'kalkyl'],
  run: () => void openBoardLiveArkProjection(el)
 });
 collector.addLiveAction({
  id: 'board-share',
  title: 'Helskärms-QR & bjud in',
  subtitle: 'Visa stor QR-kod, länk och inbjudan för rummet',
  icon: '📱',
  aliases: ['qr', 'helskarm', 'bjudin'],
  run: () => openShare(el)
 });
 if (el.isAdmin) {
  collector.addLiveAction({
   id: 'facilitate',
   title: 'Öppna Facilitera-panel',
   subtitle: 'Timer, faser, tyst runda, magneter och avslut',
   icon: '🎛',
   aliases: ['facilitate', 'admin', 'timer', 'runda'],
   run: () => openAdminDrawer(el)
  });
 }
 if (typeof el.toggleQrCard === 'function') {
  const visible = Boolean(el.isLocalQrVisible?.() ?? el.getQrPinned?.());
  collector.addLiveAction({
   id: 'corner-qr',
   title: visible ? 'Dölj flyttbar hörn-QR' : 'Visa flyttbar hörn-QR',
   subtitle: 'Fäst QR-kod direkt på whiteboarden',
   icon: '📌',
   badge: visible ? 'PÅ' : 'AV',
   active: visible,
   aliases: ['horn-qr', 'pin'],
   run: () => void el.toggleQrCard(!visible)
  });
 }
 const activeTab = el.activeTabId || 'tab_main';
 const selectedIds = el.selectedIds?.size ? [...el.selectedIds] : el.selected ? [el.selected] : [];
 const notes = selectedIds.length
  ? selectedIds.map(id => el.doc.notes?.[id]).filter(Boolean)
  : Object.values(el.doc.notes || {}).filter(n => (n.tabId || 'tab_main') === activeTab && !n.hidden);
 const transferItems = notes.flatMap(n => noteToBoardTransferItems(el, n));
 if (transferItems.length) {
  const countLabel = selectedIds.length ? `${selectedIds.length} valda lappar` : `${notes.length} lappar`;
  for (const t of [
   {tool: 'deck', label: 'Skicka till Deck', aliases: ['deck', 'slides']},
   {tool: 'notes', label: 'Skicka till Notes', aliases: ['notes']},
   {tool: 'mindmap', label: 'Skicka till Mind', aliases: ['mind', 'mindmap']},
   {tool: 'ark', label: 'Skicka till Ark', aliases: ['ark']}
  ]) {
   collector.addMoveAction({
    id: `board-send:${t.tool}`,
    title: t.label,
    subtitle: countLabel,
    icon: '↗',
    aliases: t.aliases,
    run: () => sendBoardItems(el, t.tool, 'copy', transferItems)
   });
  }
 }
}

export function noteToBoardTransferItems(el, note) {
 if (!note) return [];
 const safeStr = v => (v === null || v === undefined ? '' : String(v));
 const base = {sourceTool: 'whiteboard', sourceRoomId: el.boardId, sourceEntityId: note.id, color: note.color};
 if (note.kind === 'table')
  return [
   {...base, kind: 'table', title: safeStr(note.title || 'Tabell'), items: (note.headers || []).map(safeStr), rows: (note.rows || []).map(r => r.map(safeStr))}
  ];
 if (note.kind === 'checklist')
  return [
   {
    ...base,
    kind: 'checklist',
    title: safeStr(note.title || 'Checklista'),
    items: (note.items || note.checklist || []).map(it => ({text: safeStr(it.text), done: Boolean(it.done), owner: safeStr(it.owner)}))
   }
  ];
 if (note.kind === 'heading') return [{...base, kind: 'heading', title: safeStr(note.text || note.title || 'Rubrik')}];
 return [{...base, kind: note.kind || 'note', title: safeStr(note.title), text: safeStr(note.text)}];
}

export async function sendBoardItems(el, targetTool, mode, items) {
 if (!items?.length) return null;
 let hostPromise = null;
 const ev = new CustomEvent('studio-transfer', {
  bubbles: true,
  composed: true,
  cancelable: true,
  detail: {
   sourceTool: 'whiteboard',
   sourceRoomId: el.boardId,
   sourceTitle: el.doc?.title || 'Board',
   targetTool,
   mode,
   items,
   setResult: p => (hostPromise = p)
  }
 });
 const notCancelled = el.dispatchEvent(ev);
 const labelShort = toolShortName(targetTool) || targetTool;
 const labelFull = toolFullName(targetTool) || targetTool;
 const openTargetResult = res => {
  if (typeof res?.open === 'function') return res.open();
  const roomUuid = res?.roomId || res?.uuid || '';
  const targetUrl = res?.url || '';
  if (roomUuid && !res?.standalone) {
   const unhandled = el.dispatchEvent(
    new CustomEvent('concept-open-room', {
     bubbles: true,
     composed: true,
     cancelable: true,
     detail: {roomUuid, roomId: roomUuid, url: targetUrl, tool: targetTool, title: res?.title || ''}
    })
   );
   if (!unhandled) return;
  }
  if (targetUrl && typeof globalThis.open === 'function' && globalThis.open(targetUrl, '_blank', 'noopener')) return;
  if (targetUrl && typeof globalThis.location?.assign === 'function') globalThis.location.assign(targetUrl);
 };
 if (!notCancelled || hostPromise !== null) {
  try {
   const res = hostPromise !== null ? await Promise.resolve(hostPromise) : null;
   if (res && res.ok === false) {
    toast(el.boardEl, res.error || `Kunde inte skicka till ${labelFull}.`, {tone: 'warn'});
    return res;
   }
   const targetName = res?.title ? `${labelShort} (${res.title})` : labelShort;
   const canOpen = Boolean(res?.open || res?.url || res?.roomId || res?.uuid);
   toast(
    el.boardEl,
    `${items.length} kort skickade till ${targetName}.`,
    canOpen ? {actionLabel: `Öppna ${labelShort} ↗`, actionHref: res?.url || '', onAction: () => openTargetResult(res)} : {}
   );
   return res || {ok: true};
  } catch {
   toast(el.boardEl, `Kunde inte skicka till ${labelFull}.`, {tone: 'warn'});
   return {ok: false};
  }
 }
 try {
  const targetTitle = `${el.doc?.title || 'Board'} (${labelShort})`;
  const hdrs = {'content-type': 'application/json', Accept: 'application/json', ...el.graphHeaders()};
  const createRes = await fetch(`${el.server}/api/docs`, {
   method: 'POST',
   credentials: 'same-origin',
   headers: hdrs,
   body: JSON.stringify({tool: targetTool, title: targetTitle})
  });
  if (createRes.ok) {
   const created = await createRes.json().catch(() => null);
   if (created?.id) {
    if (created.adminKey && typeof STORE?.setItem === 'function') STORE.setItem(`emergens.board.admin.${created.id}`, created.adminKey);
    const ops = transferItemsToTargetOps(targetTool, items, {liveLink: mode === 'live'});
    if (ops.length) {
     await fetch(`${el.server}/api/docs/${encodeURIComponent(created.id)}/batch`, {
      method: 'POST',
      credentials: 'same-origin',
      headers: {...hdrs, ...(created.adminKey ? {'x-admin-key': created.adminKey} : {})},
      body: JSON.stringify({ops, label: 'Från Board'})
     });
    }
    const fallback = resolveShareInfo({roomId: created.id, tool: targetTool, server: el.server});
    const targetUrl = created.adminUrl || created.joinUrl || fallback.joinUrl;
    const result = {ok: true, standalone: true, roomId: created.id, title: created.title || targetTitle, url: targetUrl};
    toast(el.boardEl, `${items.length} kort skickade till ${labelFull}.`, {
     actionLabel: `Öppna ${labelShort} ↗`,
     actionHref: targetUrl,
     onAction: () => openTargetResult(result)
    });
    return result;
   }
  }
 } catch {
  // Faller vidare till urklippsfallback nedan
 }
 const mdLines = items.map(it => {
  if (it.kind === 'checklist' && Array.isArray(it.items))
   return `${it.title ? `## ${it.title}\n` : ''}${it.items.map(r => `- [${r.done ? 'x' : ' '}] ${r.text || ''}`).join('\n')}`;
  if (it.kind === 'table' && Array.isArray(it.items))
   return `${it.title ? `## ${it.title}\n` : ''}| ${it.items.join(' | ')} |\n| ${it.items.map(() => '---').join(' | ')} |${(it.rows || []).length ? `\n${it.rows.map(r => `| ${r.join(' | ')} |`).join('\n')}` : ''}`;
  return [it.title ? `**${it.title}**` : '', it.text || ''].filter(Boolean).join('\n');
 });
 try {
  await globalThis.navigator?.clipboard?.writeText?.(mdLines.filter(Boolean).join('\n\n'));
 } catch {
  // Ignorera om urklipp inte är tillgängligt
 }
 toast(el.boardEl, `Kunde inte nå ${labelFull} — kopierade ${items.length} kort som Markdown till urklipp.`, {tone: 'warn'});
 return {ok: false, fallbackCopied: true};
}

export async function importBoardToolItems(el, items) {
 if (!Array.isArray(items) || !items.length) return;
 const center = el.viewCenter();
 let count = 0;
 for (let i = 0; i < items.length; i++) {
  const it = items[i];
  if (!it?.text) continue;
  const r = await el.createNote({
   x: center.x - 160 + (i % 3) * 215,
   y: center.y - 60 + Math.floor(i / 3) * 160,
   kind: it.kind || 'note',
   text: String(it.text),
   color: it.color || '#fef08a',
   edit: false
  });
  if (r?.ok) count++;
 }
 if (count) toast(el.boardEl, `${count} lappar skapades på boardet.`);
}
