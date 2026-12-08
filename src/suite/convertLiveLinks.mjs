// Live-länkningsupplösning och diffberäkning mellan Concept-verktyg.

import {cellKey, evaluateWorkbook, parseCellKey} from '../ark/formula.mjs';
import {extractArkRangeTable} from '../ark/model.mjs';
import {computeWordFrequencies} from '../pulse/model.mjs';
import {formatTableRowLines, safeStr} from './convertShared.mjs';

/**
 * @typedef {import('./convertShared.mjs').StudioTargetDoc} StudioTargetDoc
 */

function resolveNotesBlockLines(blk) {
 if (!blk) return [];
 if (blk.kind === 'heading') return blk.text ? [safeStr(blk.text)] : [];
 if (blk.kind === 'paragraph') {
  return safeStr(blk.text)
   .split(/\r?\n/)
   .map(l => l.trim())
   .filter(Boolean);
 }
 if (blk.kind === 'checklist') {
  return (blk.items || []).map(i => `${i.done ? '✅ ' : ''}${safeStr(i.text)}`);
 }
 if (blk.kind === 'bullets') {
  return (blk.items || []).map(i => safeStr(i.text)).filter(Boolean);
 }
 if (blk.kind === 'table' || blk.kind === 'data_source') {
  return formatTableRowLines(blk.rows);
 }
 return [];
}

function resolveSourceEntity(sourceDoc, liveRef, visitedRefs = null) {
 if (!sourceDoc || !liveRef) return null;
 const cycleKey = `${liveRef.sourceRoomId || ''}:${liveRef.sourcePageId || liveRef.entityId || liveRef.sourceEntityId || ''}:${liveRef.field || 'entity'}`;
 const visited = visitedRefs instanceof Set ? visitedRefs : new Set();
 if (visited.has(cycleKey)) {
  return {title: 'Cyklisk live-länk', text: '#CYCLE!', body: '#CYCLE!', broken: true, cycle: true};
 }
 visited.add(cycleKey);
 if (sourceDoc.pages) {
  const page = sourceDoc.pages[liveRef.sourcePageId];
  if (!page) return null;
  const blk = liveRef.sourceBlockId ? (page.blocks || []).find(b => b.id === liveRef.sourceBlockId) : null;
  if (
   (liveRef.field === 'table' || liveRef.field === 'tableHeader' || liveRef.field === 'tableCell') &&
   (blk?.kind === 'table' || blk?.kind === 'data_source')
  ) {
   return {
    title: page.title || 'Tabell',
    headers: (blk.headers || []).map(safeStr),
    rows: (blk.rows || []).map(r => (Array.isArray(r) ? r.map(safeStr) : [safeStr(r)]))
   };
  }
  if ((liveRef.field === 'checklist' || liveRef.field === 'checklistText' || liveRef.field === 'checklistStatus') && blk?.kind === 'checklist') {
   return {
    title: page.title || 'Checklista',
    items: (blk.items || []).map(it => ({
     id: it.id,
     text: safeStr(it.text),
     done: Boolean(it.done),
     owner: safeStr(it.owner)
    }))
   };
  }
  if (liveRef.field === 'bullets' && blk?.kind === 'bullets') {
   return {
    title: page.title || 'Punktlista',
    items: (blk.items || []).map(it => ({
     id: it.id,
     text: safeStr(it.text)
    }))
   };
  }
  if (liveRef.field === 'title' || liveRef.field === 'entityTitle') {
   return {
    title: page.title || 'Anteckning',
    text: page.title || 'Anteckning'
   };
  }
  if (liveRef.field === 'block') {
   const val = blk ? (blk.kind === 'bullets' ? resolveNotesBlockLines(blk).join('\n') : safeStr(blk.text)) : page.title || 'Anteckning';
   return {title: val || page.title || 'Anteckning', text: val};
  }
  if (liveRef.field === 'item') {
   const lines = resolveNotesBlockLines(blk);
   const val = lines[liveRef.itemIndex ?? 0] ?? lines[0] ?? '';
   return {title: page.title || '', text: val};
  }
  if (liveRef.field === 'slide') {
   const title = blk?.kind === 'heading' ? safeStr(blk.text) || page.title : blk?.sourceConfig?.label || page.title || 'Anteckning';
   let body = '';
   if (blk?.kind === 'table' || blk?.kind === 'data_source') {
    const hdr = (blk.headers || []).map(safeStr).join(' | ');
    const rows = formatTableRowLines(blk.rows).slice(0, 10);
    body = [hdr, ...rows].filter(Boolean).join('\n');
   } else {
    const lines = blk ? resolveNotesBlockLines(blk) : (page.blocks || []).flatMap(resolveNotesBlockLines);
    body = lines.join('\n');
   }
   return {title, body};
  }
  return null;
 }

 const entityId = liveRef.sourceEntityId;
 if (!entityId) return null;
 if (sourceDoc.notes?.[entityId]) {
  const n = sourceDoc.notes[entityId];
  if (n.hidden) return null;
  if (n.kind === 'table')
   return {
    title: n.title || 'Tabell',
    headers: n.headers || [],
    rows: n.rows || [],
    text: n.text || ''
   };
  if (n.kind === 'checklist')
   return {
    title: n.title || 'Checklista',
    items: n.items || [],
    text: n.text || ''
   };
  return {title: n.title || '', text: n.text || '', body: n.text || ''};
 }
 if (sourceDoc.nodes?.[entityId]) {
  const node = sourceDoc.nodes[entityId];
  const children = Object.values(sourceDoc.nodes || {}).filter(c => c.parentId === node.id);
  const childLines = children.map(c => c.text);
  const text = liveRef.field === 'item' ? (childLines[liveRef.itemIndex ?? 0] ?? node.text) : node.text;
  return {
   title: node.text || '',
   text: text || '',
   body: childLines.join('\n')
  };
 }
 const slide = (Array.isArray(sourceDoc.slides) ? sourceDoc.slides : []).find(s => s.id === entityId);
 if (slide) {
  return {
   title: slide.title || '',
   text: slide.body || slide.subtitle || slide.title || '',
   body: slide.body || slide.subtitle || ''
  };
 }
 if (sourceDoc.questions?.[entityId]) {
  const q = sourceDoc.questions[entityId];
  const words = computeWordFrequencies(sourceDoc.responses || [], q.id).slice(0, 12);
  return {
   title: q.prompt || 'Ordmoln',
   text: words.map(w => `${w.word} (${w.count})`).join('\n'),
   body: words.map(w => `${w.word} (${w.count})`).join('\n')
  };
 }
 if (sourceDoc.kind === 'ark' || sourceDoc.sheets) {
  const formatTableSlideBody = tbl => [tbl.headers.join(' | '), ...formatTableRowLines(tbl.rows).slice(0, 10)].filter(Boolean).join('\n');
  const bang = entityId.indexOf('!');
  if (bang > 0) {
   const sid = entityId.slice(0, bang);
   const addr = entityId.slice(bang + 1);
   const sheet = sourceDoc.sheets?.[sid];
   if (!sheet) return null;
   if (!addr.includes(':')) {
    const parsed = parseCellKey(addr);
    if (!parsed) return null;
    const wb = evaluateWorkbook(sourceDoc);
    const rec = wb.sheets?.[sid]?.cells?.[parsed.key];
    const cell = sheet.cells?.[parsed.key];
    const colHdr = sheet.cells?.[cellKey(parsed.col, 0)]?.raw || sheet.columns?.[String(parsed.col)]?.title || '';
    const rowLbl = sheet.cells?.[cellKey(0, parsed.row)]?.raw || '';
    const title = cell?.kpiLabel || [rowLbl, colHdr].filter(Boolean).join(' · ') || `${sheet.name} ${parsed.key}`;
    const val = rec?.error ? safeStr(rec.error) : safeStr(rec?.display ?? cell?.raw ?? '');
    return {title, text: val, body: val};
   }
   const tbl = extractArkRangeTable(sourceDoc, sid, addr);
   if (!tbl.headers.length) return null;
   return {
    title: `${tbl.title} (${addr})`,
    headers: tbl.headers,
    rows: tbl.rows,
    text: formatTableSlideBody(tbl),
    body: formatTableSlideBody(tbl)
   };
  }
  if (sourceDoc.sheets?.[entityId]) {
   const tbl = extractArkRangeTable(sourceDoc, entityId);
   const headers = tbl.headers.length > 0 ? tbl.headers : [safeStr(sourceDoc.sheets[entityId]?.columns?.['0']?.title || 'A')];
   return {
    title: tbl.title,
    headers,
    rows: tbl.headers.length > 0 ? tbl.rows : [],
    text: formatTableSlideBody(tbl),
    body: formatTableSlideBody(tbl)
   };
  }
 }
 return null;
}

/**
 * Beräkna minimala realtime-uppdateringar för live-länkade mål när valfri källflik ändras.
 * @param {'mindmap'|'whiteboard'|'deck'|'notes'|'ark'} targetTool
 * @param {StudioTargetDoc} targetDoc
 * @param {string} sourceRoomId
 * @param {Record<string, unknown>} sourceDoc
 * @param {Set<string> | null} [visitedRefs]
 * @returns {Array<Record<string, unknown>>}
 */
export function computeLiveLinkUpdateOps(targetTool, targetDoc, sourceRoomId, sourceDoc, visitedRefs = null) {
 const ops = [];
 if (!targetDoc || !sourceRoomId || !sourceDoc) return ops;

 const resolveChecked = (lr, fallbackLabel = '') => {
  const res = resolveSourceEntity(sourceDoc, lr, visitedRefs);
  if (!res) {
   return {title: fallbackLabel, text: '⚠ Bruten referens', body: '⚠ Bruten referens', broken: true};
  }
  return res;
 };

 if (targetTool === 'mindmap') {
  for (const n of Object.values(targetDoc.nodes || {})) {
   if (n.liveRef?.sourceRoomId !== sourceRoomId) continue;
   const resolved = resolveChecked(n.liveRef, n.text);
   if (resolved.broken && !resolved.cycle) continue;
   const nextText = safeStr(resolved?.text).trim().slice(0, 140);
   if (nextText && nextText !== n.text) {
    ops.push({type: 'node.update', id: n.id, text: nextText});
   }
  }
  return ops;
 }

 if (targetTool === 'whiteboard') {
  for (const n of Object.values(targetDoc.notes || {})) {
   if (n.liveRef?.sourceRoomId !== sourceRoomId) continue;
   const resolved = resolveChecked(n.liveRef, n.title);
   if (resolved.broken && !resolved.cycle) continue;
   const patch = {};
   if (n.kind === 'table' && Array.isArray(resolved.headers) && Array.isArray(resolved.rows)) {
    if (JSON.stringify(resolved.headers) !== JSON.stringify(n.headers || [])) patch.headers = resolved.headers;
    if (JSON.stringify(resolved.rows) !== JSON.stringify(n.rows || [])) patch.rows = resolved.rows;
    if (resolved.title && resolved.title !== n.title) patch.title = resolved.title;
   } else if (n.kind === 'checklist' && Array.isArray(resolved.items)) {
    if (JSON.stringify(resolved.items) !== JSON.stringify(n.items || [])) patch.items = resolved.items;
    if (resolved.title && resolved.title !== n.title) patch.title = resolved.title;
   } else {
    if (resolved.text !== undefined && resolved.text !== n.text) patch.text = resolved.text;
    if (resolved.title !== undefined && n.kind !== 'heading' && resolved.title !== n.title) patch.title = resolved.title;
   }
   if (Object.keys(patch).length > 0) ops.push({type: 'note.update', id: n.id, patch});
  }
  return ops;
 }

 if (targetTool === 'deck') {
  for (const s of targetDoc.slides || []) {
   if (s.liveRef?.sourceRoomId === sourceRoomId) {
    const resolved = resolveChecked(s.liveRef, s.title);
    if (!resolved.broken || resolved.cycle) {
     const patch = {};
     if (resolved.title && resolved.title !== s.title) patch.title = resolved.title;
     if (s.layout === 'title') {
      const sub = resolved.body ?? resolved.text ?? '';
      if (sub !== s.subtitle) patch.subtitle = sub;
     } else if ((resolved.body ?? resolved.text) !== undefined && (resolved.body ?? resolved.text) !== s.body) {
      patch.body = resolved.body ?? resolved.text;
     }
     if (Object.keys(patch).length > 0) ops.push({type: 'slide.update', slideId: s.id, patch});
    }
   }
   for (const fb of s.freeBlocks || []) {
    if (fb.liveRef?.sourceRoomId !== sourceRoomId) continue;
    const resolved = resolveChecked(fb.liveRef, fb.text);
    const nextText = resolved.broken ? resolved.text : safeStr(resolved.body ?? resolved.text ?? resolved.title ?? '');
    if (nextText !== safeStr(fb.text)) {
     ops.push({type: 'slide.updateFreeBlock', slideId: s.id, blockId: fb.id, patch: {text: nextText}});
    }
   }
  }
  return ops;
 }

 if (targetTool === 'notes') {
  for (const page of Object.values(targetDoc.pages || {})) {
   for (const b of page.blocks || []) {
    if (b.liveRef?.sourceRoomId !== sourceRoomId) continue;
    const resolved = resolveSourceEntity(sourceDoc, b.liveRef);
    if (!resolved) continue;
    if (b.kind === 'table' && Array.isArray(resolved.headers)) {
     if (JSON.stringify(resolved.headers) !== JSON.stringify(b.headers || []) || JSON.stringify(resolved.rows || []) !== JSON.stringify(b.rows || [])) {
      ops.push({
       type: 'block:update',
       pageId: page.id,
       blockId: b.id,
       headers: resolved.headers,
       rows: resolved.rows || []
      });
     }
    } else if (b.kind === 'checklist' && Array.isArray(resolved.items)) {
     if (JSON.stringify(resolved.items) !== JSON.stringify(b.items || [])) {
      ops.push({
       type: 'block:update',
       pageId: page.id,
       blockId: b.id,
       items: resolved.items
      });
     }
    } else if (b.kind === 'bullets' && Array.isArray(resolved.items)) {
     const nextBullets = resolved.items.map(it => ({id: it?.id || '', text: safeStr(it?.text ?? it)}));
     if (JSON.stringify(nextBullets) !== JSON.stringify((b.items || []).map(it => ({id: it?.id || '', text: safeStr(it?.text)})))) {
      ops.push({
       type: 'block:update',
       pageId: page.id,
       blockId: b.id,
       items: resolved.items
      });
     }
    } else if ((resolved.body ?? resolved.text) !== undefined) {
     const nextText = safeStr(resolved.body ?? resolved.text ?? '');
     if (nextText !== safeStr(b.text)) {
      ops.push({
       type: 'block:update',
       pageId: page.id,
       blockId: b.id,
       text: nextText
      });
     }
    }
   }
  }
  return ops;
 }

 if (targetTool === 'ark') {
  for (const [sid, sheet] of Object.entries(targetDoc.sheets || {})) {
   const changes = [];
   for (const [key, cell] of Object.entries(sheet?.cells || {})) {
    const lr = cell?.liveRef;
    if (!lr || lr.sourceRoomId !== sourceRoomId) continue;
    const resolved = resolveSourceEntity(sourceDoc, lr);
    if (!resolved) continue;
    let nextRaw = safeStr(cell.raw);
    if (lr.field === 'tableHeader') {
     nextRaw = safeStr(resolved.headers?.[lr.colIndex ?? lr.itemIndex ?? 0] ?? '');
    } else if (lr.field === 'tableCell') {
     nextRaw = safeStr(resolved.rows?.[lr.rowIndex ?? 0]?.[lr.colIndex ?? 0] ?? '');
    } else if (lr.field === 'checklistText' || lr.field === 'checklistStatus') {
     const list = Array.isArray(resolved.items) ? resolved.items : [];
     const it = (lr.itemId && list.find(x => x?.id === lr.itemId)) || list[lr.itemIndex ?? 0] || null;
     nextRaw = lr.field === 'checklistText' ? safeStr(it?.text ?? '') : it ? (it.done ? 'Klart' : 'Att göra') : '';
    } else if (lr.field === 'title' || lr.field === 'entityTitle') {
     nextRaw = safeStr(resolved.title ?? resolved.text ?? '');
    } else {
     nextRaw = safeStr(resolved.text ?? resolved.body ?? resolved.title ?? '');
    }
    if (nextRaw !== safeStr(cell.raw)) {
     changes.push({key, raw: nextRaw});
    }
   }
   if (changes.length > 0) {
    ops.push({type: 'cell:batch', sheetId: sid, changes});
   }
  }
  return ops;
 }

 return ops;
}
