// Extrahera StudioTransferItem[] från valfritt Concept-verktygs dokumenttillstånd.

import {extractArkKpis, extractArkRangeTable} from '../ark/model.mjs';
import {computeChoiceStats, computeScaleStats, computeWordFrequencies} from '../pulse/model.mjs';
import {safeStr} from './convertShared.mjs';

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
