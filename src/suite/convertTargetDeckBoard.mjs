// Universal Block Bus: målkonverterare för Deck, Whiteboard och Mindmap.

import {formatTableRowLines, makeLiveRef, nextBoardStartPos, safeStr} from './convertShared.mjs';

/**
 * @typedef {import('./convertShared.mjs').StudioTransferItem} StudioTransferItem
 * @typedef {import('./convertShared.mjs').StudioTargetDoc} StudioTargetDoc
 */

/**
 * @param {Array<StudioTransferItem>} items
 * @param {{liveLink?: boolean}} [opts]
 * @returns {Array<Record<string, unknown>>}
 */
export function transferItemsToDeckOps(items, {liveLink = false} = {}) {
 const ops = [];
 const isSourceLive = liveLink && items[0]?.sourceTool === 'source' && items[0]?.sourceRoomId;
 if (isSourceLive) {
  const first = items[0];
  ops.push({
   type: 'slide.add',
   layout: 'source-view',
   title: safeStr(first.sourceLabel || first.title) || 'Live Source',
   sourceBinding: {
    sourceId: first.sourceRoomId,
    viewId: first.viewId || 'v_approved',
    mode: 'live',
    layout: items.some(i => i.imageUrl || i.kind === 'image') ? 'gallery' : 'cards',
    limit: 12
   }
  });
  return ops;
 }
 const srcKpis = items.filter(i => i.sourceTool === 'source' && i.kind === 'kpi');
 if (srcKpis.length > 0 && srcKpis.length === items.length) {
  ops.push({
   type: 'slide.add',
   layout: 'kpi-digest',
   title: safeStr(items[0]?.sourceLabel) || 'KPI-översikt',
   kpis: srcKpis.map(k => ({
    value: `${safeStr(k.value)}${k.unit ? ` ${safeStr(k.unit)}` : ''}`.trim() || '–',
    label: safeStr(k.title) || 'KPI',
    delta: safeStr(k.trend || (k.target ? `Mål: ${k.target}` : '')),
    source: safeStr(k.period || k.sourceLabel || '')
   })),
   body: srcKpis
    .map(k => `- ${safeStr(k.title)}: ${safeStr(k.text)}`)
    .filter(Boolean)
    .join('\n')
  });
  return ops;
 }
 items.forEach((item, idx) => {
  const liveRef = liveLink ? makeLiveRef(item, 'slide', idx) : null;
  if (item.kind === 'image' && item.imageUrl) {
   ops.push({
    type: 'slide.add',
    layout: 'source-view',
    title: safeStr(item.title) || 'Bild',
    sourceBinding: {
     sourceId: item.sourceRoomId || 'src_snapshot',
     viewId: item.viewId || 'v_approved',
     mode: 'snapshot',
     layout: 'gallery',
     limit: 12,
     snapshotItems: [
      {
       id: item.sourceEntityId || `snap_${idx}`,
       title: safeStr(item.title) || 'Bild',
       summary: safeStr(item.text || ''),
       media: [{url: safeStr(item.imageUrl)}]
      }
     ]
    }
   });
  } else if (item.kind === 'kpi') {
   ops.push({
    type: 'slide.add',
    layout: 'kpi-digest',
    title: safeStr(item.title) || 'KPI',
    kpis: [
     {
      value: `${safeStr(item.value)}${item.unit ? ` ${safeStr(item.unit)}` : ''}`.trim() || '–',
      label: safeStr(item.title) || 'KPI',
      delta: safeStr(item.trend || ''),
      source: safeStr(item.period || item.sourceLabel || '')
     }
    ],
    body: safeStr(item.text || '')
   });
  } else if (item.kind === 'heading') {
   ops.push({
    type: 'slide.add',
    layout: 'title',
    title: safeStr(item.title) || 'Ny rubrik',
    subtitle: (item.items || []).map(safeStr).filter(Boolean).join(' · '),
    ...(liveRef ? {liveRef} : {})
   });
  } else if (item.kind === 'quote') {
   ops.push({
    type: 'slide.add',
    layout: 'quote',
    title: safeStr(item.title),
    body: (item.items || []).map(safeStr).join('\n'),
    ...(liveRef ? {liveRef} : {})
   });
  } else if (item.kind === 'table') {
   const hdr = (item.items || []).map(safeStr).join(' | ');
   const rows = formatTableRowLines(item.rows).slice(0, 10);
   ops.push({
    type: 'slide.add',
    layout: 'bullets',
    title: safeStr(item.title) || 'Tabell',
    body: [hdr, ...rows].filter(Boolean).join('\n'),
    ...(liveRef ? {liveRef} : {})
   });
  } else if (item.kind === 'checklist') {
   const list = Array.isArray(item.checklistItems)
    ? item.checklistItems.map(it => `${it.done ? '✅ ' : '☐ '}${safeStr(it.text)}`)
    : (item.items || []).map(safeStr);
   ops.push({
    type: 'slide.add',
    layout: 'bullets',
    title: safeStr(item.title) || 'Checklista',
    body: list.filter(Boolean).join('\n'),
    ...(liveRef ? {liveRef} : {})
   });
  } else {
   ops.push({
    type: 'slide.add',
    layout: 'bullets',
    title: safeStr(item.title) || 'Punkter',
    body: (item.items || []).map(safeStr).join('\n'),
    ...(liveRef ? {liveRef} : {})
   });
  }
 });
 return ops;
}

/**
 * @param {Array<StudioTransferItem>} items
 * @param {{targetDoc?: StudioTargetDoc | null, liveLink?: boolean, tabId?: string | null}} [opts]
 * @returns {Array<Record<string, unknown>>}
 */
export function transferItemsToBoardOps(items, {targetDoc = null, liveLink = false, tabId = null} = {}) {
 const ops = [];
 const activeTabId = tabId || targetDoc?.activeTabId || 'tab_main';
 const start = nextBoardStartPos(targetDoc, activeTabId);
 let x = start.x;
 let y = start.y;
 let seq = 1;
 const stamp = Date.now().toString(36);
 const advance = (w, h) => {
  x += w + 24;
  if (x > 880) {
   x = 100;
   y += h + 28;
  }
 };
 for (const item of items) {
  if (item.kind === 'image' && item.imageUrl) {
   ops.push({
    type: 'note.create',
    id: `n_tr_${stamp}_${seq++}`,
    kind: 'image',
    title: safeStr(item.title) || 'Bild',
    text: safeStr(item.text || item.title),
    imageUrl: safeStr(item.imageUrl),
    color: item.color || '#18181b',
    x,
    y,
    w: 280,
    h: 220,
    tabId: activeTabId
   });
   advance(280, 220);
   continue;
  }
  if (item.kind === 'person') {
   ops.push({
    type: 'note.create',
    id: `n_tr_${stamp}_${seq++}`,
    kind: 'person',
    title: safeStr(item.personName || item.title) || 'Person',
    text: safeStr(item.text || item.personRole),
    personName: safeStr(item.personName || item.title),
    personRole: safeStr(item.personRole),
    personEmail: safeStr(item.personEmail),
    color: item.color || '#bae6fd',
    x,
    y,
    w: 230,
    h: 130,
    tabId: activeTabId
   });
   advance(230, 130);
   continue;
  }
  if (item.kind === 'shortcut' && item.shortcut) {
   ops.push({
    type: 'note.create',
    id: `n_tr_${stamp}_${seq++}`,
    kind: 'shortcut',
    title: safeStr(item.title || item.shortcut.label) || 'Genväg',
    text: safeStr(item.text),
    shortcut: item.shortcut,
    color: item.color || '#e0e7ff',
    x,
    y,
    w: 240,
    h: 120,
    tabId: activeTabId
   });
   advance(240, 120);
   continue;
  }
  if (item.kind === 'table') {
   const headers = (item.items || []).map(safeStr);
   const rows = (item.rows || []).map(r => (Array.isArray(r) ? r.map(safeStr) : [safeStr(r)]));
   const liveRef = liveLink ? makeLiveRef(item, 'table', 0) : null;
   ops.push({
    type: 'note.create',
    id: `n_tr_${stamp}_${seq++}`,
    kind: 'table',
    title: safeStr(item.title) || 'Tabell',
    headers: headers.length ? headers : ['Kolumn 1', 'Kolumn 2'],
    rows,
    color: item.color || '#a5d8ff',
    x,
    y,
    w: 440,
    h: Math.min(420, Math.max(200, 96 + rows.length * 36)),
    tabId: activeTabId,
    ...(liveRef ? {liveRef} : {})
   });
   advance(440, 240);
   continue;
  }
  if (item.kind === 'checklist') {
   const checklistItems = Array.isArray(item.checklistItems)
    ? item.checklistItems.map((it, i) => ({
       id: it?.id || `ci_${stamp}_${seq}_${i}`,
       text: safeStr(it?.text),
       done: Boolean(it?.done),
       owner: safeStr(it?.owner)
      }))
    : (item.items || []).map((t, i) => ({
       id: `ci_${stamp}_${seq}_${i}`,
       text: safeStr(t).replace(/^[-*•✅☐]\s*/, ''),
       done: /^✅/.test(safeStr(t)),
       owner: ''
      }));
   const liveRef = liveLink ? makeLiveRef(item, 'checklist', 0) : null;
   ops.push({
    type: 'note.create',
    id: `n_tr_${stamp}_${seq++}`,
    kind: 'checklist',
    title: safeStr(item.title) || 'Checklista',
    items: checklistItems,
    color: item.color || '#b2f2bb',
    x,
    y,
    w: 300,
    h: Math.min(400, Math.max(190, 90 + checklistItems.length * 34)),
    tabId: activeTabId,
    ...(liveRef ? {liveRef} : {})
   });
   advance(300, 230);
   continue;
  }

  const lines = item.items && item.items.length > 0 ? item.items.map(safeStr).filter(Boolean) : [safeStr(item.title) || 'Anteckning'];
  lines.forEach((line, lineIdx) => {
   const field =
    !item.sourceBlockId && !item.sourceEntityId && lines.length === 1 && (!item.items || !item.items.length)
     ? 'title'
     : item.sourceEntityId
       ? 'entity'
       : 'item';
   const liveRef = liveLink ? makeLiveRef(item, field, lineIdx) : null;
   ops.push({
    type: 'note.create',
    id: `n_tr_${stamp}_${seq++}`,
    kind: item.kind === 'heading' ? 'heading' : 'note',
    title: item.kind === 'heading' ? line : safeStr(item.title),
    text: line,
    color: item.color || '#fff3a8',
    x,
    y,
    tabId: activeTabId,
    ...(liveRef ? {liveRef} : {})
   });
   advance(200, 150);
  });
 }
 return ops;
}

/**
 * @param {Array<StudioTransferItem>} items
 * @param {{targetDoc?: StudioTargetDoc | null, liveLink?: boolean}} [opts]
 * @returns {Array<Record<string, unknown>>}
 */
export function transferItemsToMindmapOps(items, {targetDoc = null, liveLink = false} = {}) {
 const ops = [];
 const rootId = targetDoc?.rootId || Object.keys(targetDoc?.nodes || {})[0] || 'root';
 let seq = 1;
 const stamp = Date.now().toString(36);
 for (const item of items) {
  const parentText = safeStr(item.title) || safeStr((item.items || [])[0]) || 'Gren';
  const nodeId = `m_tr_${stamp}_${seq++}`;
  const parentField = item.sourceEntityId ? 'entity' : item.blockKind === 'heading' ? 'block' : 'title';
  const parentRef = liveLink ? makeLiveRef(item, parentField, 0) : null;
  ops.push({
   type: 'node.add',
   id: nodeId,
   parentId: rootId,
   text: parentText,
   color: item.color || '#38bdf8',
   ...(parentRef ? {liveRef: parentRef} : {})
  });
  const children =
   item.kind === 'table'
    ? formatTableRowLines(item.rows)
    : item.kind === 'checklist' && Array.isArray(item.checklistItems)
      ? item.checklistItems.map(it => safeStr(it.text))
      : (item.items || []).map(safeStr);
  children.slice(0, 12).forEach((ch, chIdx) => {
   if (ch && ch !== parentText) {
    const childRef = liveLink ? makeLiveRef(item, 'item', chIdx) : null;
    ops.push({
     type: 'node.add',
     parentId: nodeId,
     text: ch,
     color: item.color || '#a5d8ff',
     ...(childRef ? {liveRef: childRef} : {})
    });
   }
  });
 }
 return ops;
}
