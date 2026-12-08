// Urklipp, överföring mellan verktyg och kommandopalett-insamling för Concept | Notes.

import {
 isToolElementActiveForClipboard,
 openClipboardHistoryModal,
 pushClipboardEntry,
 resolveClipboardEntryForPaste,
 writeClipboardEntryToNative
} from '../../suite/clipboardHistory.mjs';
import {parseQrToken, regenerateLiveWidgetIdsInText} from '../../suite/liveWidgets.mjs';
import {canAddNotes, canEditNotes} from '../model.mjs';

const safeCell = v => (v === null || v === undefined ? '' : String(v));

export function pageToTransferItems(page, sourceRoomId = '') {
 const items = [];
 const sourcePageId = page?.id || '';
 const cleanRoomId = sourceRoomId || '';
 for (const b of page?.blocks || []) {
  if (b.kind === 'heading') {
   items.push({
    kind: 'heading',
    title: safeCell(b.text) || safeCell(page.title),
    color: page.color,
    sourceTool: 'notes',
    sourceTitle: safeCell(page.title),
    sourceRoomId: cleanRoomId,
    sourceEntityId: b.id || sourcePageId,
    sourcePageId,
    sourceBlockId: b.id,
    blockKind: 'heading'
   });
  } else if (b.kind === 'paragraph' && b.text?.trim()) {
   const lines = safeCell(b.text)
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(Boolean);
   items.push({
    kind: lines.length > 1 ? 'bullets' : 'quote',
    title: safeCell(page.title),
    items: lines,
    color: page.color,
    sourceTool: 'notes',
    sourceTitle: safeCell(page.title),
    sourceRoomId: cleanRoomId,
    sourceEntityId: b.id || sourcePageId,
    sourcePageId,
    sourceBlockId: b.id,
    blockKind: 'paragraph'
   });
  } else if (b.kind === 'checklist') {
   const normalizedChk = (b.items || []).map(i => ({
    id: safeCell(i.id),
    text: safeCell(i.text),
    done: Boolean(i.done),
    owner: safeCell(i.owner)
   }));
   items.push({
    kind: 'checklist',
    title: safeCell(page.title) || 'Checklista',
    items: normalizedChk.map(i => i.text),
    checklistItems: normalizedChk,
    color: page.color,
    sourceTool: 'notes',
    sourceTitle: safeCell(page.title),
    sourceRoomId: cleanRoomId,
    sourceEntityId: b.id || sourcePageId,
    sourcePageId,
    sourceBlockId: b.id,
    blockKind: 'checklist'
   });
  } else if (b.kind === 'bullets') {
   const bulletItems = (b.items || []).map(i => safeCell(i.text)).filter(Boolean);
   items.push({
    kind: 'bullets',
    title: safeCell(page.title) || 'Punktlista',
    items: bulletItems,
    color: page.color,
    sourceTool: 'notes',
    sourceTitle: safeCell(page.title),
    sourceRoomId: cleanRoomId,
    sourceEntityId: b.id || sourcePageId,
    sourcePageId,
    sourceBlockId: b.id,
    blockKind: 'bullets'
   });
  } else if (b.kind === 'table' || b.kind === 'data_source') {
   items.push({
    kind: 'table',
    title: safeCell(b.sourceConfig?.label) || safeCell(page.title) || 'Tabell',
    items: (b.headers || []).map(safeCell),
    rows: (b.rows || []).map(r => (Array.isArray(r) ? r.map(safeCell) : [])),
    color: page.color,
    sourceTool: 'notes',
    sourceTitle: safeCell(page.title),
    sourceRoomId: cleanRoomId,
    sourceEntityId: b.id || sourcePageId,
    sourcePageId,
    sourceBlockId: b.id,
    blockKind: b.kind
   });
  }
 }
 if (items.length === 0) {
  items.push({
   kind: 'heading',
   title: safeCell(page?.title) || 'Anteckning',
   color: page?.color,
   sourceTool: 'notes',
   sourceTitle: safeCell(page?.title),
   sourceRoomId: cleanRoomId,
   sourceEntityId: sourcePageId,
   sourcePageId,
   blockKind: 'title'
  });
 }
 return items;
}

export function serializeBlockPlainText(blk) {
 if (!blk) return '';
 if (blk.kind === 'checklist') {
  return (blk.items || []).map(it => `${it.done ? '[x]' : '[ ]'} ${safeCell(it.text)}`.trim()).join('\n');
 }
 if (blk.kind === 'bullets') {
  return (blk.items || []).map(it => `* ${safeCell(it.text)}`.trim()).join('\n');
 }
 if (blk.kind === 'table' || blk.kind === 'data_source') {
  const h = (blk.headers || []).map(safeCell).join('\t');
  const rs = (blk.rows || []).map(r => r.map(safeCell).join('\t'));
  return [h, ...rs].filter(Boolean).join('\n');
 }
 if (blk.kind === 'image') return blk.imageUrl || blk.text || '';
 if (blk.kind === 'qr')
  return `[[qr:${String(blk.qrUrl || 'room').replace(/[|\]]/g, '')}|${String(blk.title || 'Skanna för att gå med').replace(/[|\]]/g, '')}]]`;
 return safeCell(blk.text);
}

export function cloneNotesBlockForPaste(rawBlock) {
 const stamp = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
 const id = `blk_${stamp}`;
 const kind = rawBlock?.kind || 'paragraph';
 const out = {id, kind};
 if (rawBlock?.text !== undefined) out.text = regenerateLiveWidgetIdsInText(String(rawBlock.text));
 if (Array.isArray(rawBlock?.items)) {
  out.items =
   kind === 'bullets'
    ? rawBlock.items.map((it, idx) => ({
       id: `bul_${stamp}_${idx}`,
       text: regenerateLiveWidgetIdsInText(String(typeof it === 'string' ? it : (it?.text ?? '')))
      }))
    : rawBlock.items.map((it, idx) => ({
       id: `chk_${stamp}_${idx}`,
       text: regenerateLiveWidgetIdsInText(String(it?.text ?? '')),
       done: Boolean(it?.done),
       owner: String(it?.owner ?? ''),
       deadline: String(it?.deadline ?? '')
      }));
 }
 if (Array.isArray(rawBlock?.headers)) out.headers = rawBlock.headers.map(h => String(h ?? ''));
 if (Array.isArray(rawBlock?.rows)) out.rows = rawBlock.rows.map(r => (Array.isArray(r) ? r.map(c => String(c ?? '')) : []));
 if (rawBlock?.imageUrl) out.imageUrl = String(rawBlock.imageUrl);
 if (rawBlock?.title !== undefined) out.title = String(rawBlock.title);
 if (rawBlock?.qrUrl !== undefined) out.qrUrl = String(rawBlock.qrUrl);
 if (rawBlock?.qrCode !== undefined) out.qrCode = String(rawBlock.qrCode);
 if (rawBlock?.level) out.level = rawBlock.level;
 return out;
}

export function buildNotesBlocksFromEntry(entry) {
 if (!entry) return [];
 const makeId = () => `blk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
 if (entry.kind === 'note-block' && entry.payload?.kind) {
  return [cloneNotesBlockForPaste(entry.payload)];
 }
 if (entry.kind === 'note-blocks' && Array.isArray(entry.payload?.blocks)) {
  return entry.payload.blocks.filter(b => b && typeof b === 'object').map(b => cloneNotesBlockForPaste(b));
 }
 if (entry.kind === 'note-card' && Array.isArray(entry.payload?.blocks) && entry.payload.blocks.length) {
  return entry.payload.blocks.filter(b => b && typeof b === 'object').map(b => cloneNotesBlockForPaste(b));
 }
 if (entry.kind === 'image' && entry.imageUrl) {
  return [
   {
    id: makeId(),
    kind: 'image',
    imageUrl: entry.imageUrl,
    text: entry.sourceTitle || entry.payload?.text || ''
   }
  ];
 }
 if (entry.kind === 'ark-cells' && entry.payload?.matrixValues?.length > 1) {
  const mat = entry.payload.matrixValues;
  return [
   {
    id: makeId(),
    kind: 'table',
    headers: mat[0].map(safeCell),
    rows: mat.slice(1).map(r => r.map(safeCell))
   }
  ];
 }
 if (entry.kind === 'canvas-group' && Array.isArray(entry.payload?.items)) {
  const out = [];
  for (const it of entry.payload.items) {
   if (it.kind === 'table' && (Array.isArray(it.headers) || Array.isArray(it.rows))) {
    out.push({
     id: makeId(),
     kind: 'table',
     headers: (it.headers || ['Kolumn']).map(safeCell),
     rows: (it.rows || []).map(r => (Array.isArray(r) ? r.map(safeCell) : []))
    });
   } else if (it.kind === 'checklist' && Array.isArray(it.items)) {
    out.push(cloneNotesBlockForPaste({kind: 'checklist', items: it.items}));
   } else if (it.kind === 'qr') {
    out.push({
     id: makeId(),
     kind: 'qr',
     title: safeCell(it.title || 'Skanna för att gå med'),
     qrUrl: safeCell(it.qrUrl || 'room') || 'room',
     ...(it.qrCode ? {qrCode: safeCell(it.qrCode)} : {}),
     text: ''
    });
   } else if (it.kind === 'image' && it.imageUrl) {
    out.push({
     id: makeId(),
     kind: 'image',
     imageUrl: it.imageUrl,
     text: safeCell(it.title || it.text)
    });
   } else {
    const txt = [it.title, it.text].filter(Boolean).join('\n');
    const parsedQr = txt ? parseQrToken(txt.trim()) : null;
    if (parsedQr) {
     out.push({
      id: makeId(),
      kind: 'qr',
      title: safeCell(parsedQr.label || 'Skanna för att gå med'),
      qrUrl: parsedQr.isCurrentRoom ? 'room' : safeCell(parsedQr.safeTarget || 'room') || 'room',
      text: ''
     });
    } else if (txt)
     out.push({
      id: makeId(),
      kind: it.kind === 'heading' ? 'heading' : 'paragraph',
      text: regenerateLiveWidgetIdsInText(txt)
     });
   }
  }
  if (out.length) return out;
 }
 const txt = regenerateLiveWidgetIdsInText(entry.plainText || entry.preview || '');
 const parsedQr = txt ? parseQrToken(txt.trim()) : null;
 if (parsedQr) {
  return [
   {
    id: makeId(),
    kind: 'qr',
    title: parsedQr.label || 'Skanna för att gå med',
    qrUrl: parsedQr.isCurrentRoom ? 'room' : parsedQr.safeTarget || 'room',
    text: ''
   }
  ];
 }
 return txt ? [{id: makeId(), kind: 'paragraph', text: txt}] : [];
}

export async function copyNotesObject(el, {page = null, pages = null, block = null, blocks = null, imageOnly = false, clipboardEvent = null} = {}) {
 const pageList = Array.isArray(pages) && pages.length ? pages : page ? [page] : [];
 const blockList = Array.isArray(blocks) && blocks.length ? blocks : block ? [block] : [];
 if (!pageList.length && !blockList.length) return null;

 if (imageOnly && blockList[0]?.imageUrl) {
  const blk = blockList[0];
  const entry = pushClipboardEntry({
   kind: 'image',
   sourceTool: 'notes',
   sourceTitle: pageList[0]?.title || 'Bild',
   preview: blk.text || pageList[0]?.title || 'Bild',
   plainText: blk.imageUrl,
   imageUrl: blk.imageUrl,
   payload: {kind: 'image', imageUrl: blk.imageUrl, text: blk.text || ''}
  });
  if (entry) {
   el._lastCopyRecord = {entry, at: Date.now()};
   writeClipboardEntryToNative(entry, clipboardEvent?.clipboardData ? clipboardEvent : null);
   el.showToast('Kopierade bild ✓');
  }
  return entry;
 }

 if (blockList.length > 0) {
  const txt = blockList
   .map(b => serializeBlockPlainText(b))
   .filter(Boolean)
   .join('\n\n');
  const firstImg = blockList.find(b => b.kind === 'image' && b.imageUrl)?.imageUrl || '';
  const isMulti = blockList.length > 1;
  const entry = pushClipboardEntry({
   kind: isMulti ? 'note-blocks' : blockList[0].kind === 'image' ? 'image' : 'note-block',
   sourceTool: 'notes',
   sourceTitle: pageList[0]?.title || 'Anteckningsfält',
   preview: (isMulti ? `${blockList.length} fält · ${txt}` : blockList[0].kind === 'image' ? blockList[0].text || 'Bild' : txt)
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 140),
   plainText: txt,
   imageUrl: firstImg,
   payload: isMulti ? {blocks: structuredClone(blockList)} : structuredClone(blockList[0])
  });
  if (entry) {
   el._lastCopyRecord = {entry, at: Date.now()};
   writeClipboardEntryToNative(entry, clipboardEvent?.clipboardData ? clipboardEvent : null);
   el.showToast(isMulti ? `Kopierade ${blockList.length} fält ✓` : 'Fält kopierat ✓ (Ctrl+V klistrar in)');
  }
  return entry;
 }

 if (pageList.length > 1) {
  const plainParts = pageList.map(p => {
   const body = (p.blocks || [])
    .map(b => serializeBlockPlainText(b))
    .filter(Boolean)
    .join('\n');
   return [p.title, body].filter(Boolean).join('\n\n');
  });
  const fullText = plainParts.filter(Boolean).join('\n\n---\n\n');
  const firstImg = pageList.flatMap(p => p.blocks || []).find(b => b.kind === 'image' && b.imageUrl)?.imageUrl || '';
  const entry = pushClipboardEntry({
   kind: 'note-cards',
   sourceTool: 'notes',
   sourceTitle: el.doc?.title || 'Anteckningar',
   preview: `${pageList.length} anteckningar · ${pageList[0]?.title || ''}`.slice(0, 140),
   plainText: fullText,
   imageUrl: firstImg,
   payload: {
    pages: pageList.map(p => ({
     title: p.title,
     color: p.color,
     tags: p.tags,
     blocks: structuredClone(p.blocks || [])
    }))
   }
  });
  if (entry) {
   el._lastCopyRecord = {entry, at: Date.now()};
   writeClipboardEntryToNative(entry, clipboardEvent?.clipboardData ? clipboardEvent : null);
   el.showToast(`Kopierade ${pageList.length} anteckningar ✓`);
  }
  return entry;
 }

 const singlePage = pageList[0];
 const body = (singlePage.blocks || [])
  .map(b => serializeBlockPlainText(b))
  .filter(Boolean)
  .join('\n');
 const firstImg = (singlePage.blocks || []).find(b => b.kind === 'image' && b.imageUrl)?.imageUrl || '';
 const fullText = [singlePage.title, body].filter(Boolean).join('\n\n');
 const entry = pushClipboardEntry({
  kind: 'note-card',
  sourceTool: 'notes',
  sourceTitle: singlePage.title || 'Anteckning',
  preview: `${singlePage.title || 'Anteckning'}${body ? ` · ${body.replace(/\s+/g, ' ').trim()}` : ''}`.slice(0, 140),
  plainText: fullText,
  imageUrl: firstImg,
  payload: {
   title: singlePage.title,
   color: singlePage.color,
   tags: singlePage.tags,
   blocks: structuredClone(singlePage.blocks || [])
  }
 });
 if (entry) {
  el._lastCopyRecord = {entry, at: Date.now()};
  writeClipboardEntryToNative(entry, clipboardEvent?.clipboardData ? clipboardEvent : null);
  el.showToast(`Kopierade "${singlePage.title || 'Anteckning'}" ✓ (Ctrl+V klistrar in)`);
 }
 return entry;
}

export function handleNotesCopyEvent(el, e) {
 if (e && !isToolElementActiveForClipboard(el, e, {allowEditable: true})) return;
 const path = typeof e?.composedPath === 'function' ? e.composedPath() : e?.target ? [e.target] : [];
 const activeEl = path[0] || el.root?.activeElement;
 if (activeEl && typeof activeEl.matches === 'function' && activeEl.matches('input, textarea, select')) {
  return;
 }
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
   sourceTool: 'notes',
   sourceTitle: el.doc?.pages?.[el.doc?.activePageId]?.title || el.doc?.title || 'Notes',
   preview: selText.trim().slice(0, 140),
   plainText: selText
  });
  if (entry) el._lastCopyRecord = {entry, at: now};
  return;
 }
 if (el.doc?.viewMode === 'notebook' && el.selectedBlockIds?.size) {
  const page = el.doc?.pages?.[el.doc.activePageId];
  const blks = (page?.blocks || []).filter(b => el.selectedBlockIds.has(b.id));
  if (blks.length) {
   void copyNotesObject(el, {page, blocks: blks, clipboardEvent: e});
  }
  return;
 }
 if (el.selectedIds?.size) {
  const selPages = [...el.selectedIds].map(id => el.doc?.pages?.[id]).filter(Boolean);
  if (selPages.length) {
   void copyNotesObject(el, {pages: selPages, clipboardEvent: e});
  }
 }
}

export function pasteClipboardEntryToNotes(el, entry) {
 if (!el.doc || !entry) return false;
 const activePage = el.doc.pages?.[el.doc.activePageId];
 if (el.doc.viewMode === 'notebook' && activePage && canEditNotes(el.doc, el.me, activePage)) {
  if (entry.kind === 'note-cards' && Array.isArray(entry.payload?.pages)) {
   const blocks = entry.payload.pages.flatMap(p => (p?.blocks || []).map(b => cloneNotesBlockForPaste(b)));
   for (const blk of blocks) el.sendOp({type: 'block:add', pageId: activePage.id, ...blk});
   if (blocks.length) el.showToast(`Klistrade in ${blocks.length} fält ✓`);
   return blocks.length > 0;
  }
  const blocks = buildNotesBlocksFromEntry(entry);
  if (!blocks.length) return false;
  for (const blk of blocks) {
   el.sendOp({type: 'block:add', pageId: activePage.id, ...blk});
  }
  el.showToast(blocks.length > 1 ? `Klistrade in ${blocks.length} fält ✓` : 'Klistrade in fält ✓');
  return true;
 }
 if (canAddNotes(el.doc, el.me)) {
  if (entry.kind === 'note-cards' && Array.isArray(entry.payload?.pages)) {
   let createdCount = 0;
   for (const p of entry.payload.pages) {
    const pageId = `note_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    const clonedBlocks = Array.isArray(p?.blocks) ? p.blocks.map(b => cloneNotesBlockForPaste(b)) : [];
    el.sendOp({
     type: 'page:add',
     id: pageId,
     title: p?.title || 'Inklistrad anteckning',
     color: p?.color || el.quickColor,
     tags: Array.isArray(p?.tags) ? [...p.tags] : [],
     sectionId: el.doc.activeSectionId || Object.keys(el.doc.sections || {})[0] || '',
     blocks: clonedBlocks.length
      ? clonedBlocks
      : [
         {
          id: `blk_${Date.now().toString(36)}`,
          kind: 'paragraph',
          text: ''
         }
        ]
    });
    createdCount++;
   }
   if (createdCount) el.showToast(`Skapade ${createdCount} inklistrade anteckningar ✓`);
   return createdCount > 0;
  }
  const pageId = `note_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const clonedBlocks = buildNotesBlocksFromEntry(entry);
  const title =
   entry.kind === 'note-card' ? entry.payload?.title || entry.sourceTitle || 'Inklistrad anteckning' : entry.sourceTitle || 'Inklistrad anteckning';
  el.sendOp({
   type: 'page:add',
   id: pageId,
   title,
   color: entry.payload?.color || el.quickColor,
   tags: Array.isArray(entry.payload?.tags) ? [...entry.payload.tags] : [],
   sectionId: el.doc.activeSectionId || Object.keys(el.doc.sections || {})[0] || '',
   blocks: clonedBlocks.length
    ? clonedBlocks
    : [
       {
        id: `blk_${Date.now().toString(36)}`,
        kind: 'paragraph',
        text: entry.plainText || entry.preview || ''
       }
      ]
  });
  el.showToast(`Skapade "${title}" från urklipp ✓`);
  return true;
 }
 return false;
}

export function handleNotesPasteEvent(el, e) {
 if (!el.doc || !isToolElementActiveForClipboard(el, e)) return;
 const resolved = resolveClipboardEntryForPaste(e.clipboardData);
 if (resolved.entry) {
  e.preventDefault();
  e.stopPropagation();
  pasteClipboardEntryToNotes(el, resolved.entry);
  return;
 }
 const txt = resolved.nativeText?.trim?.() || '';
 if (!txt) return;
 if (el.doc.viewMode !== 'notebook' && canAddNotes(el.doc, el.me)) {
  e.preventDefault();
  e.stopPropagation();
  pasteClipboardEntryToNotes(el, {
   kind: 'text',
   sourceTool: 'external',
   plainText: txt
  });
 }
}

export function openNotesClipboardHistory(el) {
 if (!el.root || !el.doc) return;
 openClipboardHistoryModal(el.root, {
  targetTool: 'notes',
  onPaste: entry => {
   pasteClipboardEntryToNotes(el, entry);
  },
  onToast: msg => el.showToast(msg)
 });
}

export function handleNotesCommandCollect(el, e, pageToTransferItems) {
 const collector = e.detail;
 if (!collector || !el.doc) return;
 collector.setCapability('openQr', () => el.openNotesQrModal());
 collector.setCapability('openClipboard', () => openNotesClipboardHistory(el));
 collector.setCapability('openShortcuts', () => el.openShortcutsModal());
 const page = el.doc.pages?.[el.doc.activePageId] || Object.values(el.doc.pages || {}).find(p => !p.archived) || null;
 if (page) {
  const itemsPayload = pageToTransferItems(page, el.roomId);
  const subtitle = page.title || 'Anteckning';
  collector.addMoveAction({
   id: 'notes-send:board-copy',
   title: 'Skicka sida till Board (kopia)',
   subtitle,
   icon: '↗',
   aliases: ['board', 'whiteboard'],
   run: () => el.emitTransfer('whiteboard', itemsPayload, 'copy')
  });
  collector.addMoveAction({
   id: 'notes-send:board-live',
   title: 'Länka sida till Board (live)',
   subtitle,
   icon: '⚡',
   aliases: ['board', 'live'],
   run: () => el.emitTransfer('whiteboard', itemsPayload, 'live')
  });
  collector.addMoveAction({
   id: 'notes-send:ark-live',
   title: 'Länka sida till Ark (live)',
   subtitle,
   icon: '⚡',
   aliases: ['ark', 'kalkyl', 'live'],
   run: () => el.emitTransfer('ark', itemsPayload, 'live')
  });
  for (const t of [
   {
    tool: 'deck',
    label: 'Skicka sida till Deck',
    aliases: ['deck', 'slides']
   },
   {
    tool: 'mindmap',
    label: 'Skicka sida till Mind',
    aliases: ['mind', 'mindmap']
   },
   {tool: 'ark', label: 'Skicka sida till Ark (kopia)', aliases: ['ark']}
  ]) {
   collector.addMoveAction({
    id: `notes-send:${t.tool}`,
    title: t.label,
    subtitle,
    icon: '↗',
    aliases: t.aliases,
    run: () => el.emitTransfer(t.tool, itemsPayload, 'copy')
   });
  }
 }
}
