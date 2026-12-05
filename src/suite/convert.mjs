// Konverterare mellan Concept-verktyg: Pulse -> Board, Mind -> Board samt Universal Block Bus.

import {cellKey, evaluateWorkbook, parseCellKey} from '../ark/formula.mjs';
import {extractArkKpis, extractArkRangeTable} from '../ark/model.mjs';
import {computeChoiceStats, computeScaleStats, computeWordFrequencies} from '../pulse/model.mjs';
import {arrangeSection, createBoardState} from '../whiteboard/model.mjs';

/**
 * Konvertera en Concept | Pulse-session till ett komplett Concept | Board-dokument.
 */
export function pulseToBoardState(pulseDoc, {id = `b_${Date.now().toString(36)}`, actor = {id: 'sys', name: 'Concept'}} = {}) {
 const title = pulseDoc?.title ? `${pulseDoc.title} (Board)` : 'Konverterad Puls';
 let board = createBoardState({id, title});
 if (pulseDoc?.watermark) {
  board.settings.watermark = pulseDoc.watermark;
 }

 const now = Date.now();
 const questions = Object.values(pulseDoc?.questions ?? {});
 let secX = 40;
 let noteSeq = 1;

 for (let qIdx = 0; qIdx < questions.length; qIdx++) {
  const q = questions[qIdx];
  const secId = `sec_p_${qIdx + 1}`;
  board.sections[secId] = {
   id: secId,
   title: q.prompt || `Fråga ${qIdx + 1}`,
   hint: q.kind === 'wordcloud' ? 'Importerat ordmoln' : q.kind === 'choice' ? 'Importerad omröstning' : 'Importerad skala',
   x: secX,
   y: 40,
   w: 520,
   h: 460,
   color: qIdx % 2 === 0 ? '#a5d8ff' : '#d8f5a2',
   pickLimit: null,
   locked: false,
   layout: 'grid',
   autoGrow: true
  };

  if (q.kind === 'wordcloud') {
   const words = computeWordFrequencies(pulseDoc?.responses ?? [], q.id);
   words.forEach((w, i) => {
    const nid = `n_p_${noteSeq++}`;
    const customColor = pulseDoc?.wordColors?.[w.word.toLowerCase()];
    board.notes[nid] = {
     id: nid,
     kind: 'note',
     title: w.word,
     text: w.word,
     pulseVotes: w.count,
     color: customColor || '#fff3a8',
     x: secX + 24 + (i % 2) * 224,
     y: 120 + Math.floor(i / 2) * 168,
     w: 200,
     h: 140,
     sectionId: secId,
     authorId: actor.id,
     authorName: actor.name,
     coAuthors: [],
     createdAt: now + noteSeq,
     updatedAt: now + noteSeq,
     claimedBy: null,
     picks: [],
     points: {},
     reactions: {},
     comments: [],
     pinned: false,
     hidden: false,
     cluster: null,
     tags: ['pulse'],
     font: 'consid',
     cardStyle: 'solid',
     collapsed: false,
     anonymous: false
    };
   });
  } else if (q.kind === 'choice') {
   const stats = computeChoiceStats(q, pulseDoc?.responses ?? []);
   stats.forEach((c, i) => {
    const nid = `n_p_${noteSeq++}`;
    board.notes[nid] = {
     id: nid,
     kind: 'ticket',
     title: c.label,
     text: `${c.count} röster (${c.pct}%)`,
     color: '#b2f2bb',
     x: secX + 24 + (i % 2) * 236,
     y: 120 + Math.floor(i / 2) * 168,
     w: 220,
     h: 140,
     sectionId: secId,
     authorId: actor.id,
     authorName: actor.name,
     coAuthors: [],
     createdAt: now + noteSeq,
     updatedAt: now + noteSeq,
     claimedBy: null,
     picks: [],
     points: {},
     reactions: {},
     comments: [],
     pinned: false,
     hidden: false,
     cluster: null,
     tags: ['pulse'],
     font: 'consid',
     cardStyle: 'solid',
     collapsed: false,
     anonymous: false
    };
   });
  } else {
   const st = computeScaleStats(pulseDoc?.responses ?? [], q.id, q.min, q.max);
   const nid = `n_p_${noteSeq++}`;
   board.notes[nid] = {
    id: nid,
    kind: 'note',
    title: `Snitt: ${st.avg} / ${q.max}`,
    text: `${st.count} inskickade svar`,
    color: '#ffd8be',
    x: secX + 24,
    y: 120,
    w: 240,
    h: 140,
    sectionId: secId,
    authorId: actor.id,
    authorName: actor.name,
    coAuthors: [],
    createdAt: now + noteSeq,
    updatedAt: now + noteSeq,
    claimedBy: null,
    picks: [],
    points: {},
    reactions: {},
    comments: [],
    pinned: false,
    hidden: false,
    cluster: null,
    tags: ['pulse'],
    font: 'consid',
    cardStyle: 'solid',
    collapsed: false,
    anonymous: false
   };
  }

  secX += 560;
  board = arrangeSection(board, secId).state;
 }

 // Preserve shared headings/texts created inside Pulse
 for (const ann of Object.values(pulseDoc?.annotations ?? {})) {
  const nid = `n_ann_${noteSeq++}`;
  board.notes[nid] = {
   id: nid,
   kind: ann.kind === 'heading' ? 'heading' : 'text',
   title: '',
   text: ann.text || '',
   color: ann.color || '#18181b',
   x: 40 + (Number(ann.x) || 0),
   y: 540 + (Number(ann.y) || 0),
   w: ann.kind === 'heading' ? 360 : 280,
   h: ann.kind === 'heading' ? 60 : 96,
   sectionId: null,
   authorId: actor.id,
   authorName: actor.name,
   coAuthors: [],
   createdAt: now + noteSeq,
   updatedAt: now + noteSeq,
   claimedBy: null,
   picks: [],
   points: {},
   reactions: {},
   comments: [],
   pinned: false,
   hidden: false,
   cluster: null,
   tags: [],
   font: 'consid',
   cardStyle: 'solid',
   collapsed: false,
   anonymous: false
  };
 }

 return board;
}

/**
 * Konvertera en Concept | Mind-tankekarta till ett Concept | Board-dokument.
 */
export function mindToBoardState(mindDoc, {id = `b_${Date.now().toString(36)}`, actor = {id: 'sys', name: 'Concept'}} = {}) {
 const title = mindDoc?.title ? `${mindDoc.title} (Board)` : 'Konverterad Mindmap';
 let board = createBoardState({id, title});
 const nodes = Object.values(mindDoc?.nodes ?? {});
 const rootId = mindDoc?.rootId || 'root';
 const branches = nodes.filter(n => n.parentId === rootId);
 const now = Date.now();
 let secX = 40;
 let noteSeq = 1;

 for (let i = 0; i < branches.length; i++) {
  const br = branches[i];
  const secId = `sec_m_${i + 1}`;
  board.sections[secId] = {
   id: secId,
   title: br.text || `Gren ${i + 1}`,
   hint: 'Från Concept | Mind',
   x: secX,
   y: 40,
   w: 440,
   h: 420,
   color: '#a5d8ff',
   pickLimit: null,
   locked: false,
   layout: 'grid',
   autoGrow: true
  };
  const children = nodes.filter(n => n.parentId === br.id);
  const items = children.length ? children : [br];
  items.forEach((nd, j) => {
   const nid = `n_m_${noteSeq++}`;
   board.notes[nid] = {
    id: nid,
    kind: 'note',
    title: '',
    text: nd.text || 'Nod',
    color: '#fff3a8',
    x: secX + 24 + (j % 2) * 204,
    y: 112 + Math.floor(j / 2) * 150,
    w: 190,
    h: 130,
    sectionId: secId,
    authorId: actor.id,
    authorName: actor.name,
    coAuthors: [],
    createdAt: now + noteSeq,
    updatedAt: now + noteSeq,
    claimedBy: null,
    picks: [],
    points: {},
    reactions: {},
    comments: [],
    pinned: false,
    hidden: false,
    cluster: null,
    tags: ['mind'],
    font: 'consid',
    cardStyle: 'solid',
    collapsed: false,
    anonymous: false
   };
  });
  secX += 480;
 }
 return board;
}

const safeStr = v => (v === null || v === undefined ? '' : String(v));

function formatTableRowLines(rows = []) {
 return (rows || [])
  .map(r =>
   Array.isArray(r)
    ? r
       .map(safeStr)
       .filter(c => c.trim() !== '')
       .join(' · ')
    : safeStr(r)
  )
  .filter(l => l.trim() !== '');
}

/**
 * @typedef {{
 *  kind?: string, title?: string, text?: string, items?: Array<unknown>, checklistItems?: Array<{id?: string, text?: string, done?: boolean, owner?: string, deadline?: string}>,
 *  headers?: Array<unknown>, rows?: Array<unknown>, sourceTool?: string, sourceRoomId?: string, sourcePageId?: string,
 *  sourceBlockId?: string, sourceEntityId?: string, sourceLabel?: string, sourceTitle?: string, viewId?: string,
 *  imageUrl?: string, value?: unknown, unit?: string, trend?: string, target?: unknown, period?: string, color?: string,
 *  personName?: string, personRole?: string, personEmail?: string, shortcut?: {targetTool?: string, targetRoomId?: string, label?: string},
 *  rootId?: string, nodes?: Record<string, Record<string, unknown>>, blockKind?: string
 * }} StudioTransferItem
 */
/**
 * @typedef {{
 *  sourceTool: string, sourceRoomId: string, sourcePageId: string, sourceBlockId: string, sourceEntityId: string,
 *  sourceTitle?: string, field: string, itemIndex: number, rowIndex?: number, colIndex?: number, itemId?: string
 * }} LiveRefRecord
 */
/**
 * @typedef {{
 *  activeTabId?: string, activeSheetId?: string, sheetOrder?: string[], rootId?: string,
 *  nodes?: Record<string, {id: string, text: string, liveRef?: LiveRefRecord}>,
 *  notes?: Record<string, {id: string, kind: string, title?: string, text?: string, headers?: unknown[], rows?: unknown[], items?: unknown[], liveRef?: LiveRefRecord}>,
 *  slides?: Array<{id: string, title?: string, subtitle?: string, body?: string, layout?: string, liveRef?: LiveRefRecord, freeBlocks?: Array<{id: string, text?: string, liveRef?: LiveRefRecord}>}>,
 *  pages?: Record<string, {id: string, blocks?: Array<{id: string, kind: string, text?: string, headers?: unknown[], rows?: unknown[], items?: Array<{id?: string, text?: string}>, liveRef?: LiveRefRecord}>}>,
 *  sheets?: Record<string, {cells?: Record<string, {raw?: unknown, liveRef?: LiveRefRecord}>}>
 * }} StudioTargetDoc
 */

/**
 * @param {StudioTransferItem} item
 * @param {string} field
 * @param {number} [itemIndex]
 * @param {{rowIndex?: number, colIndex?: number, itemId?: string}} [extra]
 * @returns {LiveRefRecord | null}
 */
function makeLiveRef(item, field, itemIndex = 0, extra = {}) {
 if (!item?.sourceRoomId || (!item?.sourcePageId && !item?.sourceEntityId)) return null;
 /** @type {LiveRefRecord} */
 const out = {
  sourceTool: String(item.sourceTool || 'notes'),
  sourceRoomId: String(item.sourceRoomId),
  sourcePageId: item.sourcePageId ? String(item.sourcePageId) : '',
  sourceBlockId: item.sourceBlockId ? String(item.sourceBlockId) : '',
  sourceEntityId: item.sourceEntityId ? String(item.sourceEntityId) : '',
  ...(item.sourceTitle || item.title
   ? {
      sourceTitle: safeStr(item.sourceTitle || item.title)
       .trim()
       .slice(0, 120)
     }
   : {}),
  field,
  itemIndex
 };
 if (extra && typeof extra === 'object') {
  if (Number.isInteger(Number(extra.rowIndex))) out.rowIndex = Number(extra.rowIndex);
  if (Number.isInteger(Number(extra.colIndex))) out.colIndex = Number(extra.colIndex);
  if (extra.itemId) out.itemId = safeStr(extra.itemId);
 }
 return out;
}

function nextArkStartRow(targetDoc, sheetId) {
 const cells = targetDoc?.sheets?.[sheetId]?.cells;
 if (!cells || typeof cells !== 'object') return 0;
 let maxRow = -1;
 for (const [k, cell] of Object.entries(cells)) {
  if (!cell) continue;
  const hasContent = safeStr(cell.raw).trim() !== '' || Boolean(cell.liveRef || cell.kpi);
  if (!hasContent) continue;
  const parsed = parseCellKey(k);
  if (parsed && parsed.row > maxRow) maxRow = parsed.row;
 }
 return maxRow < 0 ? 0 : maxRow + 2;
}

function nextBoardStartPos(targetDoc, tabId) {
 const notes = Object.values(targetDoc?.notes || {}).filter(n => (n.tabId || 'tab_main') === (tabId || 'tab_main'));
 if (notes.length === 0) return {x: 100, y: 120};
 let maxY = 100;
 for (const n of notes) maxY = Math.max(maxY, (Number(n.y) || 0) + (Number(n.h) || 150));
 return {x: 100, y: maxY + 36};
}

/**
 * Universal Block Bus: konvertera StudioTransferItem[] till konkreta realtime-operationer för målverktyget.
 * @param {'deck'|'whiteboard'|'mindmap'|'notes'|'pulse'|'ark'} targetTool
 * @param {Array<StudioTransferItem>} items
 * @param {{targetDoc?: StudioTargetDoc | null, liveLink?: boolean, tabId?: string | null, targetPageId?: string | null, sheetId?: string|null, startCol?: number, startRow?: number|null}} [opts]
 * @returns {Array<Record<string, unknown>>}
 */
export function transferItemsToTargetOps(
 targetTool,
 items = [],
 {targetDoc = null, liveLink = false, tabId = null, targetPageId = null, sheetId = null, startCol = 0, startRow = null} = {}
) {
 const ops = [];
 if (!Array.isArray(items) || items.length === 0) return ops;

 if (targetTool === 'deck') {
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

 if (targetTool === 'whiteboard') {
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

 if (targetTool === 'mindmap') {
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

 if (targetTool === 'notes') {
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

 if (targetTool === 'pulse') {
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

 if (targetTool === 'ark') {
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

 return ops;
}

/**
 * Extrahera StudioTransferItem[] från valfritt Studio-dokuments tillstånd.
 */
export function docToTransferItems(sourceTool, doc, sourceRoomId = '') {
 if (!doc) return [];
 if (sourceTool === 'pulse') {
  const items = [];
  for (const q of Object.values(doc.questions || {})) {
   if (q.kind === 'wordcloud') {
    const words = computeWordFrequencies(doc.responses || [], q.id).slice(0, 12);
    items.push({
     kind: 'bullets',
     title: q.prompt || 'Ordmoln',
     items: words.map(w => `${w.word} (${w.count})`),
     sourceTool,
     sourceRoomId,
     sourceEntityId: q.id
    });
   } else if (q.kind === 'choice') {
    const stats = computeChoiceStats(q, doc.responses || []);
    items.push({
     kind: 'bullets',
     title: q.prompt || 'Omröstning',
     items: stats.map(c => `${c.label}: ${c.count} (${c.pct}%)`),
     sourceTool,
     sourceRoomId,
     sourceEntityId: q.id
    });
   } else {
    const st = computeScaleStats(doc.responses || [], q.id, q.min, q.max);
    items.push({
     kind: 'quote',
     title: q.prompt || 'Skala',
     items: [`Snitt ${st.avg}/${q.max} (${st.count} svar)`],
     sourceTool,
     sourceRoomId,
     sourceEntityId: q.id
    });
   }
  }
  return items;
 }
 if (sourceTool === 'mindmap') {
  const nodes = Object.values(doc.nodes || {});
  const root = doc.nodes?.[doc.rootId] || nodes[0];
  if (!root) return [];
  const branches = nodes.filter(n => n.parentId === root.id);
  return branches.map(br => ({
   kind: 'bullets',
   title: br.text,
   items: nodes.filter(n => n.parentId === br.id).map(c => c.text),
   color: br.color,
   sourceTool,
   sourceRoomId,
   sourceEntityId: br.id
  }));
 }
 if (sourceTool === 'whiteboard') {
  const notes = Object.values(doc.notes || {}).filter(n => !n.hidden);
  const items = [];
  for (const n of notes.slice(0, 20)) {
   if (n.kind === 'table') {
    items.push({
     kind: 'table',
     title: n.title || 'Tabell',
     items: n.headers || [],
     rows: n.rows || [],
     color: n.color,
     sourceTool,
     sourceRoomId,
     sourceEntityId: n.id
    });
   } else if (n.kind === 'checklist') {
    items.push({
     kind: 'checklist',
     title: n.title || 'Checklista',
     items: (n.items || []).map(it => it.text),
     checklistItems: n.items || [],
     color: n.color,
     sourceTool,
     sourceRoomId,
     sourceEntityId: n.id
    });
   } else if (n.kind === 'heading') {
    items.push({
     kind: 'heading',
     title: n.text || n.title || 'Rubrik',
     color: n.color,
     sourceTool,
     sourceRoomId,
     sourceEntityId: n.id
    });
   } else {
    items.push({
     kind: 'quote',
     title: n.title || '',
     items: [n.text].filter(Boolean),
     color: n.color,
     sourceTool,
     sourceRoomId,
     sourceEntityId: n.id
    });
   }
  }
  return items;
 }
 if (sourceTool === 'deck') {
  const rawSlides = Array.isArray(doc.slides) ? doc.slides : Object.values(doc.slides || {});
  return rawSlides.filter(Boolean).map(s => ({
   kind: s.layout === 'title' ? 'heading' : s.layout === 'quote' ? 'quote' : 'bullets',
   title: s.title,
   items: (s.body || s.subtitle || '').split(/\r?\n/).filter(Boolean),
   sourceTool,
   sourceRoomId,
   sourceEntityId: s.id
  }));
 }
 if (sourceTool === 'notes') {
  const items = [];
  for (const page of Object.values(doc.pages || {})) {
   if (page.archived) continue;
   for (const b of page.blocks || []) {
    if (b.kind === 'table' || b.kind === 'data_source') {
     items.push({
      kind: 'table',
      title: page.title,
      items: b.headers || [],
      rows: b.rows || [],
      color: page.color,
      sourceTool,
      sourceRoomId,
      sourcePageId: page.id,
      sourceBlockId: b.id
     });
    } else if (b.kind === 'checklist') {
     items.push({
      kind: 'checklist',
      title: page.title,
      items: (b.items || []).map(i => `${i.done ? '✅ ' : ''}${i.text}`),
      checklistItems: b.items || [],
      color: page.color,
      sourceTool,
      sourceRoomId,
      sourcePageId: page.id,
      sourceBlockId: b.id
     });
    } else if (b.kind === 'bullets') {
     items.push({
      kind: 'bullets',
      title: page.title,
      items: (b.items || []).map(i => safeStr(i.text)).filter(Boolean),
      color: page.color,
      sourceTool,
      sourceRoomId,
      sourcePageId: page.id,
      sourceBlockId: b.id
     });
    } else if (b.text?.trim()) {
     items.push({
      kind: b.kind === 'heading' ? 'heading' : 'quote',
      title: page.title,
      items: [b.text],
      color: page.color,
      sourceTool,
      sourceRoomId,
      sourcePageId: page.id,
      sourceBlockId: b.id
     });
    }
   }
  }
  return items;
 }
 if (sourceTool === 'ark') {
  const items = [];
  const sheetOrder = Array.isArray(doc.sheetOrder) ? doc.sheetOrder : Object.keys(doc.sheets || {});
  for (const sid of sheetOrder) {
   const tbl = extractArkRangeTable(doc, sid);
   if (tbl.headers.length > 0) {
    items.push({
     kind: 'table',
     title: tbl.title,
     items: tbl.headers,
     rows: tbl.rows,
     color: doc.sheets?.[sid]?.color || '#38bdf8',
     sourceTool,
     sourceRoomId,
     sourceEntityId: sid
    });
   }
  }
  for (const k of extractArkKpis(doc)) {
   items.push({
    kind: 'quote',
    title: k.label,
    items: [safeStr(k.display || k.raw)],
    sourceTool,
    sourceRoomId,
    sourceEntityId: k.id
   });
  }
  return items;
 }
 if (sourceTool === 'source') {
  const objects = Object.values(doc.objects || {}).filter(o => o.status === 'approved');
  const pool = objects.length ? objects : Object.values(doc.objects || {});
  return pool.slice(0, 24).map(o => ({
   kind: o.media?.[0]?.url ? 'image' : 'quote',
   title: o.title || 'Source-objekt',
   text: o.summary || o.body || '',
   items: [o.summary || o.body || o.category].filter(Boolean),
   imageUrl: o.media?.[0]?.url || '',
   sourceTool,
   sourceRoomId,
   sourceEntityId: o.id,
   sourceLabel: doc.title || 'Concept | Source',
   viewId: doc.activeViewId || 'v_approved'
  }));
 }
 return [];
}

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
