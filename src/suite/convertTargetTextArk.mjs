// Universal Block Bus: målkonverterare för Notes, Pulse och Ark.

import {cellKey} from '../ark/formula.mjs';
import {makeLiveRef, nextArkStartRow, safeStr} from './convertShared.mjs';

/**
 * @typedef {import('./convertShared.mjs').StudioTransferItem} StudioTransferItem
 * @typedef {import('./convertShared.mjs').StudioTargetDoc} StudioTargetDoc
 */

/**
 * @param {Array<StudioTransferItem>} items
 * @param {{targetDoc?: StudioTargetDoc | null, liveLink?: boolean, targetPageId?: string | null}} [opts]
 * @returns {Array<Record<string, unknown>>}
 */
export function transferItemsToNotesOps(items, {targetDoc = null, liveLink = false, targetPageId = null} = {}) {
 const ops = [];
 const stamp = Date.now().toString(36);
 let seq = 1;
 const blocks = [];
 for (const item of items) {
  const liveRef = liveLink
   ? makeLiveRef(
      item,
      item.kind === 'table'
       ? 'table'
       : item.kind === 'checklist'
         ? 'checklist'
         : item.kind === 'bullets'
           ? 'bullets'
           : item.sourceEntityId
             ? 'entity'
             : 'block',
      0
     )
   : null;
  if (item.kind === 'heading') {
   blocks.push({
    id: `b_tr_${stamp}_${seq++}`,
    kind: 'heading',
    level: 1,
    text: safeStr(item.title) || 'Rubrik',
    ...(liveRef ? {liveRef} : {})
   });
  } else if (item.kind === 'table') {
   blocks.push({
    id: `b_tr_${stamp}_${seq++}`,
    kind: 'table',
    headers: (item.headers || item.items || ['Kolumn 1']).map(safeStr),
    rows: (item.rows || []).map(r => (Array.isArray(r) ? r.map(safeStr) : [safeStr(r)])),
    ...(liveRef ? {liveRef} : {})
   });
  } else if (item.kind === 'checklist') {
   const rawList = Array.isArray(item.checklistItems)
    ? item.checklistItems.map(it => ({
       id: it?.id || `c_tr_${stamp}_${seq++}`,
       text: safeStr(it?.text),
       done: Boolean(it?.done),
       owner: safeStr(it?.owner),
       deadline: safeStr(it?.deadline)
      }))
    : (item.items || []).map(t => ({
       id: `c_tr_${stamp}_${seq++}`,
       text: safeStr(t).replace(/^[-*•✅☐]\s*/, ''),
       done: /^✅/.test(safeStr(t)),
       owner: '',
       deadline: ''
      }));
   blocks.push({
    id: `b_tr_${stamp}_${seq++}`,
    kind: 'checklist',
    items: rawList,
    ...(liveRef ? {liveRef} : {})
   });
  } else if (item.kind === 'bullets') {
   const bulletList = (item.items || []).map(t => ({
    id: `bul_tr_${stamp}_${seq++}`,
    text: safeStr(t).replace(/^[-*•]\s*/, '')
   }));
   blocks.push({
    id: `b_tr_${stamp}_${seq++}`,
    kind: 'bullets',
    items: bulletList,
    ...(liveRef ? {liveRef} : {})
   });
  } else {
   const rawLines = Array.isArray(item.items) ? item.items.map(safeStr) : item.text !== undefined ? [safeStr(item.text)] : [safeStr(item.title || '')];
   blocks.push({
    id: `b_tr_${stamp}_${seq++}`,
    kind: 'paragraph',
    text: rawLines.length === 1 ? rawLines[0] : rawLines.filter(Boolean).join('\n'),
    ...(liveRef ? {liveRef} : {})
   });
  }
 }
 if (targetPageId && targetDoc?.pages?.[targetPageId]) {
  for (const blk of blocks) {
   ops.push({type: 'block:add', pageId: targetPageId, ...blk});
  }
 } else {
  ops.push({
   type: 'page:add',
   id: `p_tr_${stamp}`,
   title: safeStr(items[0]?.title) || 'Importerat från Studio',
   color: items[0]?.color || '#fff3a8',
   blocks
  });
 }
 return ops;
}

/**
 * @param {Array<StudioTransferItem>} items
 * @returns {Array<Record<string, unknown>>}
 */
export function transferItemsToPulseOps(items) {
 const ops = [];
 const words = [];
 for (const item of items) {
  if (item.kind === 'table') {
   for (const r of item.rows || []) {
    const cell = safeStr(Array.isArray(r) ? r[0] : r).trim();
    if (cell) words.push(cell.slice(0, 48));
   }
  } else if (Array.isArray(item.checklistItems) && item.checklistItems.length > 0) {
   for (const it of item.checklistItems) {
    const t = safeStr(it?.text).trim();
    if (t) words.push(t.slice(0, 48));
   }
  } else if (Array.isArray(item.items) && item.items.length > 0) {
   for (const line of item.items) {
    const t = safeStr(line).trim();
    if (t) words.push(t.slice(0, 48));
   }
  } else if (item.title) {
   words.push(safeStr(item.title).trim().slice(0, 48));
  }
 }
 for (let i = 0; i < words.length; i += 3) {
  const chunk = words.slice(i, i + 3).filter(Boolean);
  if (chunk.length) ops.push({type: 'response.submit', value: chunk.join(', ')});
 }
 return ops;
}

/**
 * @param {Array<StudioTransferItem>} items
 * @param {{targetDoc?: StudioTargetDoc | null, liveLink?: boolean, sheetId?: string|null, startCol?: number, startRow?: number|null}} [opts]
 * @returns {Array<Record<string, unknown>>}
 */
export function transferItemsToArkOps(items, {targetDoc = null, liveLink = false, sheetId = null, startCol = 0, startRow = null} = {}) {
 const ops = [];
 const sid = sheetId || targetDoc?.activeSheetId || targetDoc?.sheetOrder?.[0] || 'sheet_1';
 const changes = [];
 let rowCursor = startRow !== null && startRow !== undefined ? Math.max(0, Math.trunc(Number(startRow) || 0)) : nextArkStartRow(targetDoc, sid);
 const baseCol = Math.max(0, Math.trunc(Number(startCol) || 0));

 for (const item of items) {
  if (item.kind === 'table' || (item.sourceTool === 'source' && Array.isArray(item.rows) && item.rows.length > 0)) {
   const headers = (item.headers || item.items || []).map(safeStr);
   if (headers.length > 0) {
    headers.forEach((h, ci) => {
     const liveRef = liveLink ? makeLiveRef(item, 'tableHeader', ci, {colIndex: ci}) : null;
     changes.push({
      key: cellKey(baseCol + ci, rowCursor),
      raw: h,
      bold: true,
      ...(liveRef ? {liveRef} : {})
     });
    });
    rowCursor++;
   }
   (item.rows || []).forEach((r, ri) => {
    const arr = Array.isArray(r) ? r : [r];
    arr.forEach((val, ci) => {
     const liveRef = liveLink ? makeLiveRef(item, 'tableCell', ri, {rowIndex: ri, colIndex: ci}) : null;
     changes.push({
      key: cellKey(baseCol + ci, rowCursor),
      raw: safeStr(val),
      ...(liveRef ? {liveRef} : {})
     });
    });
    rowCursor++;
   });
   rowCursor++;
  } else if (item.kind === 'checklist') {
   /** @type {Array<{id?: string, text?: string, done?: boolean}>} */
   const rawChecklist = Array.isArray(item.checklistItems)
    ? item.checklistItems
    : Array.isArray(item.items)
      ? item.items.map(it =>
         it && typeof it === 'object' ? /** @type {{id?: string, text?: string, done?: boolean}} */ (it) : {text: safeStr(it), done: /^✅/.test(safeStr(it))}
        )
      : [];
   const titleRef = liveLink ? makeLiveRef(item, item.sourcePageId ? 'title' : 'entityTitle', 0) : null;
   changes.push({
    key: cellKey(baseCol, rowCursor),
    raw: safeStr(item.title) || 'Uppgift',
    bold: true,
    ...(titleRef ? {liveRef: titleRef} : {})
   });
   changes.push({
    key: cellKey(baseCol + 1, rowCursor),
    raw: 'Status',
    bold: true
   });
   rowCursor++;
   rawChecklist.forEach((it, idx) => {
    const txtRef = liveLink ? makeLiveRef(item, 'checklistText', idx, {itemId: it?.id || ''}) : null;
    const statusRef = liveLink ? makeLiveRef(item, 'checklistStatus', idx, {itemId: it?.id || ''}) : null;
    changes.push({
     key: cellKey(baseCol, rowCursor),
     raw: safeStr(it?.text),
     ...(txtRef ? {liveRef: txtRef} : {})
    });
    changes.push({
     key: cellKey(baseCol + 1, rowCursor),
     raw: it?.done ? 'Klart' : 'Att göra',
     ...(statusRef ? {liveRef: statusRef} : {})
    });
    rowCursor++;
   });
   rowCursor++;
  } else if (item.kind === 'heading') {
   const headingVal = safeStr(item.title || item.items?.[0] || item.text || 'Rubrik');
   const headingField = item.sourceBlockId ? 'block' : item.sourceEntityId && item.sourceTool !== 'notes' ? 'entity' : 'title';
   const liveRef = liveLink ? makeLiveRef(item, headingField, 0) : null;
   changes.push({
    key: cellKey(baseCol, rowCursor),
    raw: headingVal,
    bold: true,
    ...(liveRef ? {liveRef} : {})
   });
   rowCursor++;
  } else {
   const lines = item.items?.length ? item.items.map(safeStr) : [safeStr(item.title || item.text)];
   if (item.title && lines[0] !== item.title) {
    const titleField = item.sourcePageId ? 'title' : item.sourceEntityId ? 'entityTitle' : 'title';
    const titleRef = liveLink ? makeLiveRef(item, titleField, 0) : null;
    changes.push({
     key: cellKey(baseCol, rowCursor),
     raw: safeStr(item.title),
     bold: true,
     ...(titleRef ? {liveRef: titleRef} : {})
    });
    rowCursor++;
   }
   lines.forEach((line, lineIdx) => {
    const field = lines.length === 1 ? (item.sourceBlockId ? 'block' : item.sourceEntityId ? 'entity' : 'title') : 'item';
    const liveRef = liveLink ? makeLiveRef(item, field, lineIdx) : null;
    changes.push({
     key: cellKey(baseCol, rowCursor),
     raw: line,
     ...(liveRef ? {liveRef} : {})
    });
    rowCursor++;
   });
  }
 }
 if (changes.length > 0) ops.push({type: 'cell:batch', sheetId: sid, changes});
 return ops;
}
