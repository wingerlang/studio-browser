// Tabeller, datakällor, smart paste och rich-text/CRDT-blockredigering för Concept | Notes.

import {serializeRichEditable} from '../../suite/conceptChips.mjs';
import {findPeerEditingBlock} from '../collabGuard.mjs';
import {attachRefPicker} from '../../suite/refPicker.mjs';
import {buildNotesSampleOps} from '../../suite/sampleGenerators.mjs';
import {canEditNotes} from '../model.mjs';
import {checklistToTable, looksLikeChecklist, matchParagraphListShortcut, parseAnyDataToTable, parseChecklistText, tableToChecklistItems} from '../parsers.mjs';
import {humanizeNotesText} from '../report.mjs';
import {claimNotesBind, querySelfAndAll} from './sync.mjs';

const safeCell = v => (v === null || v === undefined ? '' : String(v));

export function bindNotesTablesAndSendEvents(el, s, pageToTransferItems) {
 const editorEl = s.querySelector('.n-editor');
 if (editorEl && claimNotesBind(editorEl, 'notesEditorBound')) {
  editorEl.addEventListener('paste', e => {
   if (e.target.closest('input, textarea, select, [data-tbl-hdr], [data-tbl-cell], [data-chk-edit-id], [data-chk-owner-id]')) return;
   const raw = e.clipboardData?.getData('text/plain') || '';
   if (!raw.trim()) return;
   const activePage = el.doc.pages?.[el.doc.activePageId];
   if (!activePage || !canEditNotes(el.doc, el.me, activePage)) return;
   const isChecklist = looksLikeChecklist(raw);
   const tbl = !isChecklist && (raw.includes('\t') || raw.includes('|') || (raw.includes('\n') && raw.includes(','))) ? parseAnyDataToTable(raw) : null;
   const isStructuredTbl = Boolean(tbl && tbl.rows.length >= 1 && (tbl.headers.length >= 2 || raw.includes('|') || raw.includes('\t')));
   if (!isChecklist && !isStructuredTbl) return;
   e.preventDefault();
   e.stopPropagation();
   const ceBlk = e.target.closest('[data-ce-blk]');
   const newId = `blk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
   const payload = isChecklist
    ? {kind: 'checklist', items: parseChecklistText(raw)}
    : {kind: 'table', headers: tbl.headers.map(safeCell), rows: tbl.rows.map(r => r.map(safeCell))};
   if (ceBlk && !ceBlk.innerText.trim()) {
    el.sendOp({type: 'block:update', pageId: activePage.id, blockId: ceBlk.dataset.ceBlk, ...payload});
    el.render();
   } else {
    el.sendOp({type: 'block:add', pageId: activePage.id, id: newId, ...payload});
   }
   el.showToast(isChecklist ? 'Checklista inklistrad ✓' : 'Tabell inklistrad ✓');
  });
 }

 s.querySelectorAll('[data-add-chk]').forEach(btn => {
  if (!claimNotesBind(btn)) return;
  btn.addEventListener('click', () => {
   const itemId = `chk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
   el.sendOp({type: 'block:addCheckItem', pageId: btn.dataset.pageId, blockId: btn.dataset.addChk, itemId, text: ''});
   requestAnimationFrame(() => el.root.querySelector(`[data-chk-edit-id="${itemId}"]`)?.focus());
  });
 });
 s.querySelectorAll('[data-chk-to-table]').forEach(btn => {
  if (!claimNotesBind(btn)) return;
  btn.addEventListener('click', () => {
   const blk = el.doc.pages?.[btn.dataset.pageId]?.blocks?.find(b => b.id === btn.dataset.chkToTable);
   if (!blk) return;
   const tbl = checklistToTable(blk.items || []);
   el.sendOp({type: 'block:update', pageId: btn.dataset.pageId, blockId: blk.id, kind: 'table', headers: tbl.headers, rows: tbl.rows});
   el.render();
  });
 });
 s.querySelectorAll('[data-tbl-to-chk]').forEach(btn => {
  if (!claimNotesBind(btn)) return;
  btn.addEventListener('click', () => {
   const blk = el.doc.pages?.[btn.dataset.pageId]?.blocks?.find(b => b.id === btn.dataset.tblToChk);
   if (!blk) return;
   const items = tableToChecklistItems(blk.headers || [], blk.rows || []);
   el.sendOp({type: 'block:update', pageId: btn.dataset.pageId, blockId: blk.id, kind: 'checklist', items});
   el.render();
  });
 });
 s.querySelectorAll('[data-tbl-hdr]').forEach(inp => {
  if (!claimNotesBind(inp)) return;
  const key = `tblHdr:${inp.dataset.tblHdr}`;
  inp.addEventListener('input', () => {
   if (el._tablePickerBlockId === inp.dataset.tblHdr) el._tablePickerBlockId = null;
   const blk = el.doc.pages?.[inp.dataset.pageId]?.blocks?.find(b => b.id === inp.dataset.tblHdr);
   if (!blk) return;
   const headers = [...(blk.headers || []).map(safeCell)];
   headers[Number(inp.dataset.col)] = inp.value;
   el.scheduleTextOp(key, {type: 'block:update', pageId: inp.dataset.pageId, blockId: blk.id, headers});
  });
  inp.addEventListener('blur', () => el.flushTextOps(key));
 });
 s.querySelectorAll('[data-tbl-cell]').forEach(inp => {
  if (!claimNotesBind(inp)) return;
  const key = `tblCell:${inp.dataset.tblCell}`;
  const resolveCellSaveValue = () => {
   const raw = inp.dataset.rawVal ?? '';
   return raw && inp.value === humanizeNotesText(raw) ? raw : inp.value;
  };
  inp.addEventListener('input', () => {
   if (el._tablePickerBlockId === inp.dataset.tblCell) el._tablePickerBlockId = null;
   const blk = el.doc.pages?.[inp.dataset.pageId]?.blocks?.find(b => b.id === inp.dataset.tblCell);
   if (!blk) return;
   inp.dataset.rawVal = inp.value;
   const rows = (blk.rows || []).map(r => r.map(safeCell));
   rows[Number(inp.dataset.row)][Number(inp.dataset.col)] = inp.value;
   el.scheduleTextOp(key, {type: 'block:update', pageId: inp.dataset.pageId, blockId: blk.id, rows});
  });
  inp.addEventListener('keydown', e => {
   const blk = el.doc.pages?.[inp.dataset.pageId]?.blocks?.find(b => b.id === inp.dataset.tblCell);
   if (!blk) return;
   const headers = blk.headers || [];
   const rows = (blk.rows || []).map(r => r.map(safeCell));
   const ri = Number(inp.dataset.row);
   const ci = Number(inp.dataset.col);
   if (e.key === 'Tab' && !e.shiftKey && ri === rows.length - 1 && ci === headers.length - 1) {
    e.preventDefault();
    e.stopPropagation();
    rows[ri][ci] = resolveCellSaveValue();
    rows.push(headers.map(() => ''));
    el.flushTextOps(key);
    el.sendOp({type: 'block:update', pageId: inp.dataset.pageId, blockId: blk.id, rows});
    el.render();
    requestAnimationFrame(() => el.root.querySelector(`[data-tbl-cell="${blk.id}"][data-row="${ri + 1}"][data-col="0"]`)?.focus());
   } else if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    e.stopPropagation();
    rows[ri][ci] = resolveCellSaveValue();
    el.flushTextOps(key);
    if (ri + 1 >= rows.length) {
     rows.push(headers.map(() => ''));
     el.sendOp({type: 'block:update', pageId: inp.dataset.pageId, blockId: blk.id, rows});
     el.render();
    } else {
     el.sendOp({type: 'block:update', pageId: inp.dataset.pageId, blockId: blk.id, rows});
    }
    requestAnimationFrame(() => el.root.querySelector(`[data-tbl-cell="${blk.id}"][data-row="${ri + 1}"][data-col="${ci}"]`)?.focus());
   }
  });
  inp.addEventListener('blur', () => el.flushTextOps(key));
 });
 s.querySelectorAll('[data-tbl-ghost]').forEach(inp => {
  if (!claimNotesBind(inp)) return;
  const commitGhost = nextColDelta => {
   const blk = el.doc.pages?.[inp.dataset.pageId]?.blocks?.find(b => b.id === inp.dataset.tblGhost);
   if (!blk) return;
   const headers = blk.headers || [];
   const rows = (blk.rows || []).map(r => r.map(safeCell));
   const ci = Number(inp.dataset.col);
   const nextRi = rows.length;
   rows.push(headers.map((_, idx) => (idx === ci ? inp.value : '')));
   el.sendOp({type: 'block:update', pageId: inp.dataset.pageId, blockId: blk.id, rows});
   el.render();
   requestAnimationFrame(() => {
    const targetCol = Math.min(headers.length - 1, ci + nextColDelta);
    el.root.querySelector(`[data-tbl-cell="${blk.id}"][data-row="${nextRi}"][data-col="${targetCol}"]`)?.focus();
   });
  };
  inp.addEventListener('keydown', e => {
   if (e.key === 'Enter' || (e.key === 'Tab' && !e.shiftKey && inp.value.trim() !== '')) {
    e.preventDefault();
    e.stopPropagation();
    commitGhost(e.key === 'Tab' ? 1 : 0);
   }
  });
  inp.addEventListener('blur', () => {
   if (inp.value.trim() !== '') commitGhost(0);
  });
 });
 s.querySelectorAll('[data-tbl-add-row]').forEach(btn => {
  if (!claimNotesBind(btn)) return;
  btn.addEventListener('click', () => {
   const blk = el.doc.pages?.[btn.dataset.pageId]?.blocks?.find(b => b.id === btn.dataset.tblAddRow);
   if (!blk) return;
   const nextRowIdx = (blk.rows || []).length;
   const rows = [...(blk.rows || []).map(r => r.map(safeCell)), (blk.headers || []).map(() => '')];
   el.sendOp({type: 'block:update', pageId: btn.dataset.pageId, blockId: blk.id, rows});
   el.render();
   requestAnimationFrame(() => el.root.querySelector(`[data-tbl-cell="${blk.id}"][data-row="${nextRowIdx}"][data-col="0"]`)?.focus());
  });
 });
 s.querySelectorAll('[data-tbl-add-col]').forEach(btn => {
  if (!claimNotesBind(btn)) return;
  btn.addEventListener('click', () => {
   const blk = el.doc.pages?.[btn.dataset.pageId]?.blocks?.find(b => b.id === btn.dataset.tblAddCol);
   if (!blk) return;
   const nextColIdx = (blk.headers || []).length;
   const headers = [...(blk.headers || []).map(safeCell), `Kol ${nextColIdx + 1}`];
   const rows = (blk.rows || []).map(r => [...r.map(safeCell), '']);
   el.sendOp({type: 'block:update', pageId: btn.dataset.pageId, blockId: blk.id, headers, rows});
   el.render();
   requestAnimationFrame(() => {
    const hdr = el.root.querySelector(`[data-tbl-hdr="${blk.id}"][data-col="${nextColIdx}"]`);
    hdr?.focus();
    hdr?.select();
   });
  });
 });
 s.querySelectorAll('[data-tbl-del-row]').forEach(btn => {
  if (!claimNotesBind(btn)) return;
  btn.addEventListener('click', () => {
   const blk = el.doc.pages?.[btn.dataset.pageId]?.blocks?.find(b => b.id === btn.dataset.tblDelRow);
   if (!blk || (blk.rows || []).length <= 1) return;
   const ri = Number(btn.dataset.row);
   el.sendOp({type: 'block:update', pageId: btn.dataset.pageId, blockId: blk.id, rows: (blk.rows || []).filter((_, idx) => idx !== ri)});
   el.render();
  });
 });
 s.querySelectorAll('[data-tbl-del-col]').forEach(btn => {
  if (!claimNotesBind(btn)) return;
  btn.addEventListener('click', () => {
   const blk = el.doc.pages?.[btn.dataset.pageId]?.blocks?.find(b => b.id === btn.dataset.tblDelCol);
   if (!blk || (blk.headers || []).length <= 1) return;
   const ci = Number(btn.dataset.col);
   const headers = (blk.headers || []).filter((_, idx) => idx !== ci);
   const rows = (blk.rows || []).map(r => r.filter((_, idx) => idx !== ci));
   el.sendOp({type: 'block:update', pageId: btn.dataset.pageId, blockId: blk.id, headers, rows});
   el.render();
  });
 });
 s.querySelectorAll('[data-ds-type]').forEach(sel => {
  if (!claimNotesBind(sel)) return;
  sel.addEventListener('change', () => {
   const blk = el.doc.pages?.[sel.dataset.pageId]?.blocks?.find(b => b.id === sel.dataset.dsType);
   if (!blk) return;
   el.sendOp({
    type: 'block:update',
    pageId: sel.dataset.pageId,
    blockId: blk.id,
    sourceConfig: {...(blk.sourceConfig || {}), sourceType: sel.value, label: sel.options[sel.selectedIndex]?.text || sel.value}
   });
   el.render();
  });
 });
 s.querySelectorAll('[data-ds-sync]').forEach(btn => {
  if (!claimNotesBind(btn)) return;
  btn.addEventListener('click', () => {
   const blk = el.doc.pages?.[btn.dataset.pageId]?.blocks?.find(b => b.id === btn.dataset.dsSync);
   if (blk) el.refreshDataSource(btn.dataset.pageId, blk);
  });
 });
 s.querySelectorAll('[data-live-sync-tbl]').forEach(btn => {
  if (!claimNotesBind(btn)) return;
  btn.addEventListener('click', e => {
   e.stopPropagation();
   void el.syncLiveTableBlock?.(btn.dataset.pageId, btn.dataset.liveSyncTbl);
  });
 });
 s.querySelectorAll('[data-tbl-pick-ref]').forEach(btn => {
  if (!claimNotesBind(btn)) return;
  btn.addEventListener('click', e => {
   e.stopPropagation();
   const pageId = btn.dataset.pageId;
   const blockId = btn.dataset.blkId;
   const refToken = btn.dataset.tblPickRef;
   const cat = el._graphCatalog;
   const pool = [...(cat?.ranges || []), ...(cat?.streams || [])];
   const item = pool.find(it => it?.insertText === refToken) || {
    kind: btn.dataset.tblPickKind === 'stream' ? 'stream' : 'ark-range',
    insertText: refToken,
    label: btn.textContent?.trim() || 'Tabell'
   };
   void el.insertLiveTableFromCatalogItem?.(pageId, blockId, item, {replaceEmpty: true});
  });
 });
 s.querySelectorAll('[data-tbl-pick-ds]').forEach(btn => {
  if (!claimNotesBind(btn)) return;
  btn.addEventListener('click', e => {
   e.stopPropagation();
   const pageId = btn.dataset.pageId;
   const blockId = btn.dataset.blkId;
   const sourceType = btn.dataset.tblPickDs;
   const label = btn.textContent?.replace(/^[^\wÅÄÖåäö]+/, '').trim() || sourceType;
   el._tablePickerBlockId = null;
   el.sendOp({
    type: 'block:update',
    pageId,
    blockId,
    kind: 'data_source',
    sourceConfig: {sourceType, label}
   });
   const blk = el.doc.pages?.[pageId]?.blocks?.find(b => b.id === blockId) || {
    id: blockId,
    sourceConfig: {sourceType, label},
    headers: ['Namn', 'Detalj'],
    rows: []
   };
   el.render();
   void el.refreshDataSource?.(pageId, {...blk, kind: 'data_source', sourceConfig: {sourceType, label}});
  });
 });
 s.querySelectorAll('[data-tbl-pick-paste]').forEach(btn => {
  if (!claimNotesBind(btn)) return;
  btn.addEventListener('click', e => {
   e.stopPropagation();
   el._tablePickerBlockId = null;
   el.modalKind = 'paste';
   el.render();
  });
 });
 s.querySelectorAll('[data-tbl-pick-dismiss]').forEach(btn => {
  if (!claimNotesBind(btn)) return;
  btn.addEventListener('click', e => {
   e.stopPropagation();
   el._tablePickerBlockId = null;
   el.render();
  });
 });
 s.querySelectorAll('[data-send-blk]').forEach(btn => {
  if (!claimNotesBind(btn)) return;
  btn.addEventListener('click', () => {
   const page = el.doc.pages?.[btn.dataset.pageId];
   const blk = page?.blocks?.find(b => b.id === btn.dataset.sendBlk);
   if (page && blk) el.emitTransfer(btn.dataset.target, pageToTransferItems({...page, blocks: [blk]}, el.roomId));
  });
 });
}

export function bindNotesEditableBlocks(el, container) {
 if (!container) return;
 querySelfAndAll(container, '[data-ce-blk]').forEach(ce => {
  if (!claimNotesBind(ce, 'notesCeBound')) return;
  const key = `blk:${ce.dataset.ceBlk}`;
  const pageId = ce.dataset.pageId;
  const blockId = ce.dataset.ceBlk;
  const crdtKey = `${pageId}:${blockId}`;
  let initialPrevText = el.doc?.pages?.[pageId]?.blocks?.find(b => b.id === blockId)?.text ?? '';

  attachRefPicker(ce, {
   server: el.server,
   getHeaders: () => el.graphHeaders(),
   shadowRoot: el.root,
   enableSlash: true,
   onOpenFinder: () => el.openFinder(),
   onOpenView: view => el.dispatchEvent(new CustomEvent('concept-open-view', {bubbles: true, composed: true, detail: {view}})),
   onInsertImage: item => {
    if (!pageId || !item?.url) return;
    const page = el.doc?.pages?.[pageId];
    const idx = page?.blocks ? page.blocks.findIndex(b => b.id === blockId) : -1;
    const imgId = `blk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
    el.sendOp({type: 'block:add', pageId, id: imgId, kind: 'image', imageUrl: item.url, text: item.title || 'Bild', index: idx >= 0 ? idx + 1 : undefined});
   },
   onUploadImage: async file => {
    const uploaded = await el.uploadWorkspaceImage(file);
    if (!uploaded || !pageId) return;
    const page = el.doc?.pages?.[pageId];
    const idx = page?.blocks ? page.blocks.findIndex(b => b.id === blockId) : -1;
    const imgId = `blk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
    el.sendOp({
     type: 'block:add',
     pageId,
     id: imgId,
     kind: 'image',
     imageUrl: uploaded.url,
     text: uploaded.title || 'Bild',
     index: idx >= 0 ? idx + 1 : undefined
    });
   },
   onSelectItem: (item, {clearTrigger}) => {
    if (pageId && ((item.kind === 'ark-range' && item.isTable) || (item.kind === 'stream' && item.isTable))) {
     clearTrigger();
     void el.insertLiveTableFromCatalogItem?.(pageId, blockId, item, {replaceEmpty: true});
     return true;
    }
    return false;
   },
   getExtraItems: mode => {
    if (mode !== '/') return [];
    const baseItems = [
     {kind: 'slash-action', actionId: 'note-kind', payload: 'heading', label: '/rubrik · Rubrikblock', detail: 'Byt blocktyp'},
     {kind: 'slash-action', actionId: 'note-kind', payload: 'checklist', label: '/checklista · Checklista', detail: 'Byt blocktyp'},
     {kind: 'slash-action', actionId: 'note-kind', payload: 'bullets', label: '/punktlista · Punktlista', detail: 'Byt blocktyp'},
     {
      kind: 'slash-action',
      actionId: 'note-kind',
      payload: 'table',
      label: '/tabell · Infoga tabell (från Ark, källa eller tom)',
      detail: 'Välj källa direkt'
     },
     {kind: 'slash-action', actionId: 'note-kind', payload: 'data_source', label: '/källa · Live Datakälla', detail: 'Byt blocktyp'},
     {kind: 'slash-action', actionId: 'note-sample', payload: 'konsulter', label: '/sample · Consid | Sample-tabell', detail: 'Syntetisk demo'}
    ];
    const tableItems = [];
    for (const r of el._graphCatalog?.ranges || []) {
     if (!r?.isTable) continue;
     tableItems.push({
      kind: 'slash-action',
      actionId: 'note-live-table',
      payload: r,
      label: `/tabell · ${r.rangeName || r.label}`,
      key: `tabell ${r.rangeName || ''} ${r.docTitle || ''}`,
      detail: `Live-tabell · ${r.docTitle || 'Ark'}`
     });
    }
    for (const st of el._graphCatalog?.streams || []) {
     if (!st?.isTable) continue;
     tableItems.push({
      kind: 'slash-action',
      actionId: 'note-live-table',
      payload: st,
      label: `/tabell · ${st.title || st.slug}`,
      key: `tabell ${st.title || ''} ${st.slug || ''}`,
      detail: 'Live-stream'
     });
    }
    return [...baseItems, ...tableItems.slice(0, 8)];
   },
   onAction: item => {
    if (item.actionId === 'note-live-table' && pageId && item.payload) {
     void el.insertLiveTableFromCatalogItem?.(pageId, blockId, item.payload, {replaceEmpty: true});
     return;
    }
    if (item.actionId === 'note-sample' && pageId) {
     for (const sop of buildNotesSampleOps(el.doc, {schema: item.payload || 'konsulter', pageId})) el.sendOp(sop);
     return;
    }
    if (item.actionId === 'note-kind' && pageId && blockId) {
     if (item.payload === 'table') {
      el._tablePickerBlockId = blockId;
      el.ensureNotesGraphCatalog?.();
     }
     el.sendOp({type: 'block:update', pageId, blockId, kind: item.payload, text: serializeRichEditable(ce)});
     el.render();
    }
   }
  });

  ce.addEventListener('focus', () => {
   const blk = el.doc?.pages?.[pageId]?.blocks?.find(b => b.id === blockId);
   initialPrevText = blk?.text ?? serializeRichEditable(ce) ?? '';
   const activePeer = findPeerEditingBlock(el.remotePeers, pageId, blockId, el.me?.id);
   if (activePeer && initialPrevText === '' && pageId) {
    const page = el.doc?.pages?.[pageId];
    const idx = page?.blocks ? page.blocks.findIndex(b => b.id === blockId) : -1;
    const forkId = `blk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
    el.sendOp({type: 'block:add', pageId, id: forkId, kind: 'paragraph', text: '', index: idx >= 0 ? idx + 1 : undefined});
    el.showToast?.(`✏️ ${activePeer.name} skriver här — skapade ditt eget block direkt under`);
    requestAnimationFrame(() => {
     el.root?.querySelector?.(`[data-ce-blk="${forkId}"][data-page-id="${pageId}"]`)?.focus?.();
    });
    return;
   }
   el.rt?.presence?.({focusPageId: pageId, focusBlockId: blockId, editingAt: Date.now()});
   el.rt?.signal?.('notes-editing', {pageId, blockId, editing: true, name: el.me?.name, color: el.me?.color});
   if (el.rt?.crdt && pageId && blockId) {
    const crdt = el.ensureBlockCrdt(pageId, blockId, blk?.text ?? serializeRichEditable(ce) ?? '');
    el.rt.crdt(crdtKey, {op: 'sync', vector: crdt.getStateVector(), baseText: blk?.text ?? ''});
   }
  });

  let converted = false;
  const convertParagraphToList = (kind, initialText = '', done = false, trigger = '') => {
   const blk = el.doc?.pages?.[pageId]?.blocks?.find(b => b.id === blockId);
   if (!blk || blk.kind !== 'paragraph') return false;
   converted = true;
   el.slashBlockId = null;
   el.textSync?.clear?.();
   el._crdtMap.delete(crdtKey);
   const isBullets = kind === 'bullets';
   const itemId = `${isBullets ? 'bul' : 'chk'}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
   el._lastAutoConverted = {pageId, blockId, itemId, trigger, fromKind: 'paragraph'};
   el.sendOp({
    type: 'block:update',
    pageId,
    blockId,
    kind: isBullets ? 'bullets' : 'checklist',
    text: '',
    ...(blk.liveRef ? {liveRef: null} : {}),
    items: isBullets ? [{id: itemId, text: initialText}] : [{id: itemId, text: initialText, done, owner: '', deadline: ''}]
   });
   el.render();
   requestAnimationFrame(() => {
    const inp = el.root.querySelector(`[${isBullets ? 'data-bul-edit-id' : 'data-chk-edit-id'}="${itemId}"]`);
    inp?.focus();
    if (inp && typeof inp.setSelectionRange === 'function') inp.setSelectionRange(inp.value.length, inp.value.length);
   });
   return true;
  };

  ce.addEventListener('input', e => {
   if (e?.target?.closest?.('[data-lp-slider], .c-chip-slider')) return;
   const txt = serializeRichEditable(ce);
   if (txt === '') el.clearSuppressedTriggersForBlock(blockId);
   const blk = el.doc?.pages?.[pageId]?.blocks?.find(b => b.id === blockId);
   if (blk?.kind === 'paragraph') {
    const match = matchParagraphListShortcut(txt, {suppressedTriggers: el.getSuppressedTriggersForBlock(blockId)});
    if (match && convertParagraphToList(match.kind, match.text, match.done, match.trigger)) return;
   }
   if (blk?.liveRef) {
    el.flushTextOps(key);
    el.sendOp({type: 'block:update', pageId, blockId, text: txt, liveRef: null});
    el.showToast('Live-länk bortkopplad — blocket är nu statiskt');
    return;
   }
   if (el.rt?.crdt && pageId && blockId) {
    const crdt = el.ensureBlockCrdt(pageId, blockId, blk?.text ?? '');
    const {changed, ops, text} = crdt.applyDiff(txt);
    if (changed && ops.length) {
     if (blk) blk.text = text;
     el.rt.crdt(crdtKey, {op: 'update', ops});
     el.emitSourceUpdated();
     return;
    }
   }
   el.scheduleTextOp(key, {type: 'block:update', pageId, blockId, text: txt, expectedPrevText: initialPrevText});
  });
  ce.addEventListener('keydown', e => {
   if (el.root.querySelector('.suite-ref-popover')) return;
   if (e.key === 'Enter' && !e.ctrlKey && !e.metaKey) {
    const rawTxt = serializeRichEditable(ce);
    if (!e.shiftKey && !ce.classList.contains('n-ce-h1') && !ce.classList.contains('n-ce-h2')) {
     const match = matchParagraphListShortcut(rawTxt, {suppressedTriggers: el.getSuppressedTriggersForBlock(blockId), allowBareTrigger: true});
     if (match) {
      e.preventDefault();
      convertParagraphToList(match.kind, match.text, match.done, match.trigger);
      return;
     }
    }
    if (ce.classList.contains('n-ce-h1') || ce.classList.contains('n-ce-h2')) {
     e.preventDefault();
     el.flushTextOps(key);
     ce.blur();
    } else if (!e.shiftKey) {
     el.flushTextOps(key);
    }
   }
  });
  ce.addEventListener('blur', () => {
   if (el.root.querySelector('.suite-ref-popover')) return;
   el.rt?.presence?.({focusPageId: null, focusBlockId: null, editingAt: null});
   el.rt?.signal?.('notes-editing', {pageId, blockId, editing: false});
   if (!converted && ce.isConnected) el.flushTextOps(key);
  });
 });
}
