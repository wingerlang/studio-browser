// Concept Magic Finder (T-1508 / T-1512): Universell Infoga-brygga med drill-down, kopia/live/genväg, filer, bilder och externa källor.

import {extractArkKpis, extractArkRangeTable} from '../ark/model.mjs';
import {looksLikeChecklist, parseAnyDataToTable, parseChecklistText} from '../notes/parsers.mjs';
import {listEntityProviders, searchEntityProviders} from '../protocol/contract.mjs';
import {suiteName, toolFullName} from './brand.mjs';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]);
const safeStr = v => (v === null || v === undefined ? '' : String(v));

const CATEGORIES = [
 {id: 'all', label: 'Alla'},
 {id: 'notes', label: 'Notes'},
 {id: 'ark', label: 'Ark'},
 {id: 'deck', label: 'Deck'},
 {id: 'whiteboard', label: 'Board'},
 {id: 'mindmap', label: 'Mind'},
 {id: 'pulse', label: 'Pulse'},
 {id: 'files', label: 'Filer'},
 {id: 'images', label: 'Bilder'},
 {id: 'data', label: 'Datakällor'},
 {id: 'people', label: 'Personkort'}
];

const INSERT_MODES = [
 {id: 'copy', label: '📋 Kopia', hint: 'Fristående kopia som kan redigeras fritt'},
 {id: 'live', label: '⚡ Live', hint: 'Live-länkad spegel som följer källan automatiskt'},
 {id: 'shortcut', label: '🔗 Genväg', hint: 'Klickbart navigationskort som hoppar till källan'}
];

const providerRegistry = new Map();

/**
 * Registrerar en anpassad datakälla/provider i Magic Finder.
 * @param {{id: string, category?: string, label: string, search: (query: string, ctx: any) => Promise<any[]> | any[]}} provider
 */
export function registerFinderProvider(provider) {
 if (!provider?.id || typeof provider.search !== 'function') {
  throw new Error('registerFinderProvider kräver id och search()');
 }
 providerRegistry.set(provider.id, {category: 'data', ...provider});
}

export function unregisterFinderProvider(id) {
 providerRegistry.delete(id);
}

export function listFinderProviders() {
 return [...providerRegistry.values()];
}

function makeItem(base) {
 return {
  selectable: true,
  tags: [],
  children: [],
  ...base
 };
}

/**
 * Extraherar granulära valbara bitar (sidor, slides, block, grenar, ord) från ett öppet Studio-dokument.
 */
export function extractRoomSlices(tool, doc, roomId = '', roomTitle = '') {
 if (!doc || typeof doc !== 'object') return [];
 const label = roomTitle || doc.title || tool;

 if (tool === 'notes') {
  const pages = Object.values(doc.pages || {}).filter(p => !p.archived);
  return pages.map(p => {
   const blockItems = (p.blocks || [])
    .map((b, idx) => {
     if (b.kind === 'heading') {
      return makeItem({
       id: `n:${roomId}:${p.id}:${b.id || idx}`,
       category: 'notes',
       kind: 'heading',
       title: safeStr(b.text) || p.title || 'Rubrik',
       text: safeStr(b.text),
       subtitle: `Rubrik · ${p.title}`,
       color: p.color,
       sourceTool: 'notes',
       sourceRoomId: roomId,
       sourcePageId: p.id,
       sourceBlockId: b.id,
       sourceEntityId: b.id || p.id,
       blockKind: 'heading'
      });
     }
     if (b.kind === 'table' || b.kind === 'data_source') {
      const hdrs = (b.headers || []).map(safeStr);
      const rows = (b.rows || []).map(r => (Array.isArray(r) ? r.map(safeStr) : [safeStr(r)]));
      return makeItem({
       id: `n:${roomId}:${p.id}:${b.id || idx}`,
       category: 'notes',
       kind: 'table',
       title: `${p.title || 'Anteckning'} – Tabell`,
       text: rows
        .slice(0, 3)
        .map(r => r.join(' · '))
        .join('\n'),
       subtitle: `Tabell · ${rows.length} rader × ${hdrs.length} kol`,
       items: hdrs,
       rows,
       color: p.color,
       sourceTool: 'notes',
       sourceRoomId: roomId,
       sourcePageId: p.id,
       sourceBlockId: b.id,
       sourceEntityId: b.id || p.id,
       blockKind: 'table'
      });
     }
     if (b.kind === 'checklist') {
      const list = (b.items || []).map(it => ({id: it.id, text: safeStr(it.text), done: Boolean(it.done), owner: safeStr(it.owner)}));
      return makeItem({
       id: `n:${roomId}:${p.id}:${b.id || idx}`,
       category: 'notes',
       kind: 'checklist',
       title: `${p.title || 'Checklista'}`,
       text: list.map(it => `${it.done ? '☑' : '☐'} ${it.text}`).join('\n'),
       subtitle: `Checklista · ${list.length} punkter`,
       checklistItems: list,
       items: list.map(it => it.text),
       color: p.color,
       sourceTool: 'notes',
       sourceRoomId: roomId,
       sourcePageId: p.id,
       sourceBlockId: b.id,
       sourceEntityId: b.id || p.id,
       blockKind: 'checklist'
      });
     }
     const txt = safeStr(b.text).trim();
     if (!txt) return null;
     return makeItem({
      id: `n:${roomId}:${p.id}:${b.id || idx}`,
      category: 'notes',
      kind: 'note',
      title: safeStr(p.title),
      text: txt,
      subtitle: `Textstycke · ${p.title}`,
      items: [txt],
      color: p.color,
      sourceTool: 'notes',
      sourceRoomId: roomId,
      sourcePageId: p.id,
      sourceBlockId: b.id,
      sourceEntityId: b.id || p.id,
      blockKind: 'paragraph'
     });
    })
    .filter(Boolean);

   const summary = blockItems
    .map(bi => bi.text || bi.title)
    .filter(Boolean)
    .slice(0, 2)
    .join(' · ');
   return makeItem({
    id: `n:${roomId}:${p.id}`,
    category: 'notes',
    kind: 'note',
    title: safeStr(p.title) || 'Anteckning',
    text: summary || safeStr(p.title),
    subtitle: `${label} · ${blockItems.length} block`,
    items: blockItems.map(bi => bi.text || bi.title).filter(Boolean),
    color: p.color,
    sourceTool: 'notes',
    sourceRoomId: roomId,
    sourcePageId: p.id,
    sourceEntityId: p.id,
    children: blockItems
   });
  });
 }

 if (tool === 'deck') {
  return (doc.slides || []).map((s, idx) =>
   makeItem({
    id: `d:${roomId}:${s.id}`,
    category: 'deck',
    kind: 'note',
    title: safeStr(s.title) || `Slide ${idx + 1}`,
    text: [safeStr(s.title), ...(s.bullets || []).map(safeStr), safeStr(s.body)].filter(Boolean).join('\n'),
    subtitle: `${label} · Slide ${idx + 1}/${(doc.slides || []).length}`,
    bullets: (s.bullets || []).map(safeStr),
    items: (s.bullets || []).length ? s.bullets.map(safeStr) : [safeStr(s.body || s.title)],
    color: s.accent || '#38bdf8',
    sourceTool: 'deck',
    sourceRoomId: roomId,
    sourceEntityId: s.id,
    children: (s.bullets || []).map((bText, bi) =>
     makeItem({
      id: `d:${roomId}:${s.id}:b${bi}`,
      category: 'deck',
      kind: 'note',
      title: safeStr(s.title),
      text: safeStr(bText),
      subtitle: `Punkt ${bi + 1} på "${safeStr(s.title)}"`,
      items: [safeStr(bText)],
      color: s.accent || '#38bdf8',
      sourceTool: 'deck',
      sourceRoomId: roomId,
      sourceEntityId: s.id
     })
    )
   })
  );
 }

 if (tool === 'whiteboard') {
  const sections = Object.values(doc.sections || {});
  const notes = Object.values(doc.notes || {}).filter(n => !n.masked);
  const noteToItem = n => {
   if (n.kind === 'table') {
    return makeItem({
     id: `b:${roomId}:${n.id}`,
     category: 'whiteboard',
     kind: 'table',
     title: safeStr(n.title) || 'Tabell',
     text: safeStr(n.text),
     subtitle: `Tabell · ${(n.rows || []).length} rader`,
     items: (n.headers || []).map(safeStr),
     rows: n.rows || [],
     color: n.color,
     sourceTool: 'whiteboard',
     sourceRoomId: roomId,
     sourceEntityId: n.id
    });
   }
   if (n.kind === 'checklist') {
    const list = (n.items || n.checklist || []).map(it => ({id: it.id, text: safeStr(it.text), done: Boolean(it.done), owner: safeStr(it.owner)}));
    return makeItem({
     id: `b:${roomId}:${n.id}`,
     category: 'whiteboard',
     kind: 'checklist',
     title: safeStr(n.title) || 'Checklista',
     text: safeStr(n.text),
     subtitle: `Checklista · ${list.length} punkter`,
     checklistItems: list,
     items: list.map(it => it.text),
     color: n.color,
     sourceTool: 'whiteboard',
     sourceRoomId: roomId,
     sourceEntityId: n.id
    });
   }
   return makeItem({
    id: `b:${roomId}:${n.id}`,
    category: 'whiteboard',
    kind: n.kind === 'heading' ? 'heading' : 'note',
    title: safeStr(n.title || n.text).slice(0, 80) || 'Kort',
    text: safeStr(n.text || n.title),
    subtitle: `${label} · ${n.authorName || 'Board'}`,
    items: [safeStr(n.text || n.title)].filter(Boolean),
    color: n.color,
    sourceTool: 'whiteboard',
    sourceRoomId: roomId,
    sourceEntityId: n.id
   });
  };
  const secItems = sections.map(sec => {
   const children = notes.filter(n => n.sectionId === sec.id).map(noteToItem);
   return makeItem({
    id: `b:${roomId}:sec:${sec.id}`,
    category: 'whiteboard',
    kind: 'heading',
    title: safeStr(sec.title) || 'Sektion',
    text: safeStr(sec.title),
    subtitle: `Sektion · ${children.length} kort`,
    color: sec.color,
    sourceTool: 'whiteboard',
    sourceRoomId: roomId,
    sourceEntityId: sec.id,
    children
   });
  });
  const looseItems = notes.filter(n => !n.sectionId).map(noteToItem);
  return [...secItems, ...looseItems];
 }

 if (tool === 'mindmap') {
  const nodes = Object.values(doc.nodes || {});
  const rootId = doc.rootId || nodes[0]?.id;
  const topNodes = nodes.filter(n => n.parentId === rootId || n.id === rootId);
  return topNodes.map(n => {
   const kids = nodes
    .filter(c => c.parentId === n.id)
    .map(c =>
     makeItem({
      id: `m:${roomId}:${c.id}`,
      category: 'mindmap',
      kind: 'note',
      title: safeStr(c.text),
      text: safeStr(c.text),
      subtitle: `Undergren till "${safeStr(n.text)}"`,
      items: [safeStr(c.text)],
      color: c.color,
      sourceTool: 'mindmap',
      sourceRoomId: roomId,
      sourceEntityId: c.id
     })
    );
   return makeItem({
    id: `m:${roomId}:${n.id}`,
    category: 'mindmap',
    kind: 'bullets',
    title: safeStr(n.text) || 'Gren',
    text: [safeStr(n.text), safeStr(n.description)].filter(Boolean).join('\n'),
    subtitle: `${label} · ${kids.length} undergrenar`,
    items: kids.length ? kids.map(k => k.text) : [safeStr(n.text)],
    color: n.color,
    sourceTool: 'mindmap',
    sourceRoomId: roomId,
    sourceEntityId: n.id,
    children: kids
   });
  });
 }

 if (tool === 'pulse') {
  const q = doc.questions?.[doc.activeQuestionId];
  const counts = new Map();
  for (const r of doc.responses || []) {
   if (q && r.questionId !== q.id) continue;
   const val = safeStr(r.value).trim();
   if (val) counts.set(val, (counts.get(val) || 0) + 1);
  }
  return [...counts.entries()]
   .sort((a, b) => b[1] - a[1])
   .slice(0, 20)
   .map(([word, count], idx) =>
    makeItem({
     id: `p:${roomId}:${idx}:${word}`,
     category: 'pulse',
     kind: 'note',
     title: word,
     text: word,
     subtitle: `${label} · ${count} röster`,
     pulseVotes: count,
     items: [word],
     sourceTool: 'pulse',
     sourceRoomId: roomId,
     sourceEntityId: word
    })
   );
 }

 if (tool === 'ark') {
  const sheetOrder = Array.isArray(doc.sheetOrder) ? doc.sheetOrder : Object.keys(doc.sheets || {});
  return sheetOrder
   .map(sid => {
    const sheet = doc.sheets?.[sid];
    if (!sheet) return null;
    const tbl = extractArkRangeTable(doc, sid);
    const kpis = extractArkKpis(doc, sid);
    const namedSlices = Object.values(sheet.namedRanges || {})
     .filter(nr => nr.kind !== 'kpi' && nr.range)
     .map(nr => {
      const sub = extractArkRangeTable(doc, sid, nr.range);
      return makeItem({
       id: `a:${roomId}:${sid}:nr:${nr.id}`,
       category: 'ark',
       kind: 'table',
       title: `${nr.name} (${nr.range})`,
       text: sub.rows
        .slice(0, 3)
        .map(r => r.join(' · '))
        .join('\n'),
       subtitle: `Namngivet område · ${sub.rows.length} rader × ${sub.headers.length} kol`,
       items: sub.headers,
       rows: sub.rows,
       color: sheet.color || '#38bdf8',
       sourceTool: 'ark',
       sourceRoomId: roomId,
       sourceEntityId: `${sid}!${nr.range}`,
       blockKind: 'table'
      });
     });

    const kpiSlices = kpis.map(k =>
     makeItem({
      id: `a:${roomId}:${sid}:kpi:${k.key}`,
      category: 'ark',
      kind: 'note',
      title: k.label,
      text: safeStr(k.display || k.raw),
      subtitle: `KPI · ${sheet.name} (${k.key})`,
      items: [safeStr(k.display || k.raw)],
      color: sheet.color || '#38bdf8',
      sourceTool: 'ark',
      sourceRoomId: roomId,
      sourceEntityId: `${sid}!${k.key}`,
      blockKind: 'kpi'
     })
    );

    return makeItem({
     id: `a:${roomId}:${sid}`,
     category: 'ark',
     kind: 'table',
     title: `${sheet.name}`,
     text: tbl.rows
      .slice(0, 3)
      .map(r => r.join(' · '))
      .join('\n'),
     subtitle: `${label} · ${tbl.rows.length} rader × ${tbl.headers.length} kol · ${kpis.length} KPI`,
     items: tbl.headers,
     rows: tbl.rows,
     color: sheet.color || '#38bdf8',
     sourceTool: 'ark',
     sourceRoomId: roomId,
     sourceEntityId: sid,
     blockKind: 'table',
     children: [...kpiSlices, ...namedSlices]
    });
   })
   .filter(Boolean);
 }

 return [];
}

/**
 * Extraherar valbara bitar (bild, tabell, checklista eller textstycken) ur en uppladdad eller inklistrad lokal fil.
 */
export function extractFileSlices({name = 'Fil', mimeType = '', textContent = '', dataUrl = ''} = {}) {
 const cleanName = safeStr(name) || 'Uppladdad fil';
 if (String(mimeType).startsWith('image/') || String(dataUrl).startsWith('data:image/')) {
  return [
   makeItem({
    id: `img:${cleanName}:${Date.now().toString(36)}`,
    category: 'images',
    kind: 'image',
    title: cleanName,
    text: cleanName,
    subtitle: 'Bild (bevarar proportioner)',
    imageUrl: dataUrl,
    mimeType: mimeType || 'image/png'
   })
  ];
 }

 const raw = safeStr(textContent).trim();
 if (!raw) {
  return [
   makeItem({
    id: `file:${cleanName}:${Date.now().toString(36)}`,
    category: 'files',
    kind: 'note',
    title: cleanName,
    text: `Bilaga: ${cleanName}`,
    subtitle: 'Lokal fil'
   })
  ];
 }

 if (/\.csv$/i.test(cleanName) || /\.tsv$/i.test(cleanName) || (raw.includes('\n') && (raw.includes('\t') || raw.includes(',')))) {
  const tbl = parseAnyDataToTable(raw);
  if (tbl?.headers?.length) {
   const rowSlices = tbl.rows.map((r, ri) =>
    makeItem({
     id: `file:${cleanName}:row:${ri}`,
     category: 'files',
     kind: 'note',
     title: safeStr(r[0] || `${cleanName} rad ${ri + 1}`),
     text: tbl.headers.map((h, ci) => `${h}: ${safeStr(r[ci])}`).join('\n'),
     subtitle: `${cleanName} · Rad ${ri + 1}`
    })
   );
   return [
    makeItem({
     id: `file:${cleanName}:tbl`,
     category: 'files',
     kind: 'table',
     title: cleanName,
     text: `${tbl.rows.length} rader · ${tbl.headers.join(', ')}`,
     subtitle: `Tabell från ${cleanName}`,
     items: tbl.headers,
     rows: tbl.rows,
     children: rowSlices
    })
   ];
  }
 }

 if (looksLikeChecklist(raw)) {
  const list = parseChecklistText(raw);
  return [
   makeItem({
    id: `file:${cleanName}:chk`,
    category: 'files',
    kind: 'checklist',
    title: cleanName,
    text: list.map(it => `${it.done ? '☑' : '☐'} ${it.text}`).join('\n'),
    subtitle: `Checklista (${list.length} punkter)`,
    checklistItems: list,
    items: list.map(it => it.text),
    children: list.map((it, idx) =>
     makeItem({
      id: `file:${cleanName}:chk:${idx}`,
      category: 'files',
      kind: 'note',
      title: it.text.slice(0, 60),
      text: it.text,
      subtitle: `Punkt ${idx + 1}`
     })
    )
   })
  ];
 }

 const blocks = raw
  .split(/\n{2,}/)
  .map(s => s.trim())
  .filter(Boolean);
 const slices = blocks.map((chunk, idx) =>
  makeItem({
   id: `file:${cleanName}:p:${idx}`,
   category: 'files',
   kind: /^#{1,3}\s/.test(chunk) ? 'heading' : 'note',
   title: chunk
    .replace(/^#+\s*/, '')
    .split('\n')[0]
    .slice(0, 60),
   text: chunk.replace(/^#+\s*/, ''),
   subtitle: `${cleanName} · Stycke ${idx + 1}`
  })
 );
 return [
  makeItem({
   id: `file:${cleanName}:root`,
   category: 'files',
   kind: 'note',
   title: cleanName,
   text: raw.slice(0, 500),
   subtitle: `${cleanName} · ${slices.length} stycken`,
   items: slices.map(s => s.text),
   children: slices
  })
 ];
}

/**
 * Formaterar valda Magic Finder-objekt efter valt infogningsläge ('copy' | 'live' | 'shortcut').
 */
export function prepareFinderInsertItems(pickedItems, mode = 'copy') {
 return (pickedItems || []).map(it => {
  if (mode === 'shortcut') {
   return {
    ...it,
    kind: 'shortcut',
    title: it.title || 'Genväg',
    text: it.subtitle || it.text || it.sourceTool || 'Öppna källa',
    shortcut: {
     targetTool: it.sourceTool || 'notes',
     targetRoomId: it.sourceRoomId || '',
     sliceId: it.sourcePageId || it.sourceBlockId || it.sourceEntityId || '',
     label: it.title || it.sourceTool || 'Öppna'
    },
    liveRef: undefined
   };
  }
  if (mode === 'live' && it.sourceRoomId) {
   return {
    ...it,
    liveLink: true,
    liveRef: {
     sourceTool: it.sourceTool || 'notes',
     sourceRoomId: it.sourceRoomId,
     sourcePageId: it.sourcePageId || '',
     sourceBlockId: it.sourceBlockId || '',
     sourceEntityId: it.sourceEntityId || it.id,
     field: it.kind === 'table' ? 'table' : it.kind === 'checklist' ? 'checklist' : 'block',
     itemIndex: 0
    }
   };
  }
  const clone = {...it};
  delete clone.liveRef;
  return clone;
 });
}

async function fetchC3BuiltinItems(apiBase) {
 const items = [];
 const safeFetchJson = async path => {
  try {
   const res = await fetch(`${apiBase}${path}`, {credentials: 'same-origin', headers: {Accept: 'application/json'}});
   if (!res.ok) return null;
   return await res.json();
  } catch {
   return null;
  }
 };

 const [usersData, roomsData, eventsData, annData] = await Promise.all([
  safeFetchJson('/api/data-sources/c3_users'),
  safeFetchJson('/api/data-sources/c3_rooms'),
  safeFetchJson('/api/data-sources/c3_upcoming_events'),
  safeFetchJson('/api/data-sources/c3_announcements')
 ]);

 if (usersData?.rows?.length) {
  for (const row of usersData.rows.slice(0, 30)) {
   const [name, email, role] = Array.isArray(row) ? row : [row?.name, row?.email, row?.role];
   if (!name) continue;
   items.push(
    makeItem({
     id: `person:${email || name}`,
     category: 'people',
     kind: 'person',
     title: safeStr(name),
     text: [safeStr(role), safeStr(email)].filter(Boolean).join(' · '),
     subtitle: safeStr(role || 'Kollega'),
     personName: safeStr(name),
     personEmail: safeStr(email),
     personRole: safeStr(role || 'Kollega')
    })
   );
  }
 }

 if (roomsData?.rows?.length) {
  const roomRows = roomsData.rows.slice(0, 20);
  items.push(
   makeItem({
    id: 'ds:c3_rooms',
    category: 'data',
    kind: 'table',
    title: 'Aktiva Concept-rum',
    subtitle: `Datakälla · ${roomRows.length} rum`,
    items: roomsData.headers || ['Titel', 'Verktyg', 'Rums-ID'],
    rows: roomRows,
    children: roomRows.map(r =>
     makeItem({
      id: `room:${r[2] || r[0]}`,
      category: 'data',
      kind: 'shortcut',
      title: safeStr(r[0]),
      text: `${safeStr(r[1])} · ${safeStr(r[2])}`,
      subtitle: `Öppna ${safeStr(r[1])}`,
      sourceTool: safeStr(r[1]).toLowerCase() || 'whiteboard',
      sourceRoomId: safeStr(r[2]),
      shortcut: {targetTool: safeStr(r[1]).toLowerCase() || 'whiteboard', targetRoomId: safeStr(r[2]), label: safeStr(r[0])}
     })
    )
   })
  );
 }

 if (eventsData?.rows?.length) {
  items.push(
   makeItem({
    id: 'ds:c3_events',
    category: 'data',
    kind: 'table',
    title: 'Kommande aktiviteter (C3)',
    subtitle: `Datakälla · ${eventsData.rows.length} händelser`,
    items: eventsData.headers || ['Datum', 'Aktivitet'],
    rows: eventsData.rows
   })
  );
 }

 if (annData?.rows?.length) {
  items.push(
   makeItem({
    id: 'ds:c3_announcements',
    category: 'data',
    kind: 'table',
    title: 'Senaste anslag & nyheter',
    subtitle: `Datakälla · ${annData.rows.length} poster`,
    items: annData.headers || ['Titel', 'Sammanfattning'],
    rows: annData.rows
   })
  );
 }

 return items;
}

function readLocalFile(file) {
 return new Promise(resolve => {
  const reader = new FileReader();
  const isImage = String(file.type).startsWith('image/');
  reader.onload = () => {
   if (isImage) {
    resolve(extractFileSlices({name: file.name, mimeType: file.type, dataUrl: String(reader.result || '')}));
   } else {
    resolve(extractFileSlices({name: file.name, mimeType: file.type, textContent: String(reader.result || '')}));
   }
  };
  reader.onerror = () => resolve([]);
  if (isImage) reader.readAsDataURL(file);
  else reader.readAsText(file);
 });
}

/**
 * Öppnar Studio Magic Finder — tangentbordsdriven universell infogningsbrygga.
 */
export function openMagicFinder({
 mountEl,
 targetTool = 'whiteboard',
 apiBase = '/tools/live-studio',
 unlockedTools = null,
 getSourceDocs = () => [],
 onInsert = async () => {},
 onCreateTool = null
} = {}) {
 if (!mountEl) return null;
 mountEl.querySelector?.('.mf-backdrop')?.remove();

 const state = {
  query: '',
  category: 'all',
  mode: targetTool === 'whiteboard' || targetTool === 'notes' || targetTool === 'deck' ? 'copy' : 'copy',
  cursor: 0,
  drillStack: [], // Array<{title: string, items: any[]}>
  checked: new Map(), // id -> item
  localFiles: [],
  builtinItems: [],
  providerItems: [],
  closed: false
 };

 const backdrop = document.createElement('div');
 backdrop.className = 'mf-backdrop';
 backdrop.innerHTML = `<div class="mf-modal" role="dialog" aria-modal="true" aria-label="${esc(suiteName())} Magic Finder – Infoga vad som helst">
  <header class="mf-head">
   <span class="mf-badge">✦ Infoga · ${esc(targetTool)}</span>
   <input type="search" class="mf-search" data-mf-q placeholder="Sök sidor, slides, kort, personer, datakällor eller klistra in en bild…" aria-label="Sök i ${esc(suiteName())} Magic Finder">
   <div class="mf-modes" role="group" aria-label="Infogningsläge (Tab växlar)">
    ${INSERT_MODES.map(m => `<button type="button" class="mf-mode-btn${state.mode === m.id ? ' on' : ''}" data-mf-mode="${m.id}" title="${esc(m.hint)}">${esc(m.label)}</button>`).join('')}
   </div>
   <button type="button" class="mf-close" data-mf-close aria-label="Stäng (Esc)">×</button>
  </header>
  <nav class="mf-cats" role="tablist" aria-label="Kategorier">
   ${CATEGORIES.map(c => `<button type="button" class="mf-cat${state.category === c.id ? ' on' : ''}" data-mf-cat="${c.id}" role="tab" aria-selected="${state.category === c.id ? 'true' : 'false'}">${esc(c.label)}</button>`).join('')}
  </nav>
  <div class="mf-crumb" data-mf-crumb hidden></div>
  <div class="mf-dropzone" data-mf-drop>
   <span>📎 Släpp filer / bilder här, <button type="button" class="mf-pick-file" data-mf-pick>välj fil</button> eller tryck <kbd>Ctrl+V</kbd> för att klistra in skärmdump/text</span>
   <input type="file" multiple accept="image/*,.txt,.md,.csv,.tsv,.json" data-mf-file-inp hidden>
  </div>
  <div class="mf-list" data-mf-list tabindex="0" aria-label="Träffar"></div>
  <footer class="mf-foot">
   <span class="mf-hints"><kbd>↑↓</kbd> navigera · <kbd>→</kbd> gå in i · <kbd>←</kbd> tillbaka · <kbd>Mellanslag</kbd> markera flera · <kbd>Tab</kbd> läge · <kbd>Enter</kbd> infoga</span>
   <div class="mf-foot-right">
    <span class="mf-sel-count" data-mf-count></span>
    <button type="button" class="mf-insert-btn" data-mf-insert>Infoga vald</button>
   </div>
  </footer>
 </div>`;

 mountEl.append(backdrop);
 const modal = backdrop.querySelector('.mf-modal');
 const qInput = backdrop.querySelector('[data-mf-q]');
 const listEl = backdrop.querySelector('[data-mf-list]');
 const crumbEl = backdrop.querySelector('[data-mf-crumb]');
 const countEl = backdrop.querySelector('[data-mf-count]');
 const insertBtn = backdrop.querySelector('[data-mf-insert]');
 const fileInp = backdrop.querySelector('[data-mf-file-inp]');
 const dropZone = backdrop.querySelector('[data-mf-drop]');

 const quickCreateTools = [
  ...(onCreateTool
   ? [
      makeItem({
       id: 'new:table',
       category: 'all',
       kind: 'create-card',
       cardKind: 'table',
       title: '📊 Nytt Tabell-kort',
       subtitle: 'Skapa tom tabell direkt här'
      }),
      makeItem({
       id: 'new:checklist',
       category: 'all',
       kind: 'create-card',
       cardKind: 'checklist',
       title: '☑ Ny Checklista',
       subtitle: 'Skapa interaktiv checklista direkt här'
      }),
      ...(unlockedTools === null || unlockedTools?.has?.('mindmap')
       ? [
          makeItem({
           id: 'new:mindmap',
           category: 'mindmap',
           kind: 'create-tool',
           tool: 'mindmap',
           title: '🧠 Bädda in ny Tankekarta',
           subtitle: `${toolFullName('mindmap')} direkt på ytan`
          })
         ]
       : []),
      ...(unlockedTools === null || unlockedTools?.has?.('live_pulse')
       ? [
          makeItem({
           id: 'new:pulse-word',
           category: 'pulse',
           kind: 'create-tool',
           tool: 'pulse',
           pulseKind: 'wordcloud',
           title: '☁️ Bädda in Live Ordmoln',
           subtitle: `${toolFullName('pulse')} direkt på ytan`
          }),
          makeItem({
           id: 'new:pulse-poll',
           category: 'pulse',
           kind: 'create-tool',
           tool: 'pulse',
           pulseKind: 'choice',
           title: '📊 Bädda in Live Omröstning',
           subtitle: 'Flervalsfråga med realtidsstaplar'
          })
         ]
       : [])
     ]
   : [])
 ];

 const collectRootItems = () => {
  const docs = typeof getSourceDocs === 'function' ? getSourceDocs() || [] : [];
  const roomItems = docs.flatMap(d => {
   const slices = extractRoomSlices(d.tool, d.doc, d.roomId, d.title);
   if (!slices.length) return [];
   return [
    makeItem({
     id: `roomwrap:${d.tool}:${d.roomId}`,
     category: d.tool,
     kind: 'shortcut',
     title: d.title || d.doc?.title || d.tool,
     text: `${slices.length} delar i ${d.tool}`,
     subtitle: `Öppen flik (${d.tool}) · ${slices.length} objekt`,
     sourceTool: d.tool,
     sourceRoomId: d.roomId,
     shortcut: {targetTool: d.tool, targetRoomId: d.roomId, label: d.title || d.tool},
     children: slices
    })
   ];
  });
  const entItems = listEntityProviders()
   .filter(p => !unlockedTools || unlockedTools.has?.(p.type))
   .map(p =>
    makeItem({
     id: `ent:${p.type}`,
     category: 'data',
     kind: 'entity-provider',
     entityType: p.type,
     title: p.label || p.type,
     text: p.description || 'Värd-entitet',
     subtitle: 'Extern C3-entitet'
    })
   );
  return [...roomItems, ...state.localFiles, ...state.builtinItems, ...state.providerItems, ...entItems, ...quickCreateTools];
 };

 const visibleItems = () => {
  const q = state.query.trim().toLowerCase();
  const base = state.drillStack.length ? state.drillStack[state.drillStack.length - 1].items : collectRootItems();
  return base.filter(it => {
   if (!state.drillStack.length && state.category !== 'all' && it.category !== state.category) return false;
   if (!q) return true;
   const hay = `${it.title || ''} ${it.text || ''} ${it.subtitle || ''}`.toLowerCase();
   return hay.includes(q);
  });
 };

 const render = () => {
  const items = visibleItems();
  if (state.cursor >= items.length) state.cursor = Math.max(0, items.length - 1);

  backdrop.querySelectorAll('[data-mf-mode]').forEach(b => b.classList.toggle('on', b.dataset.mfMode === state.mode));
  backdrop.querySelectorAll('[data-mf-cat]').forEach(b => {
   const on = b.dataset.mfCat === state.category;
   b.classList.toggle('on', on);
   b.setAttribute('aria-selected', on ? 'true' : 'false');
  });

  if (state.drillStack.length) {
   crumbEl.hidden = false;
   crumbEl.innerHTML = `<button type="button" class="mf-back-btn" data-mf-back>← Tillbaka</button><span>${state.drillStack.map(d => esc(d.title)).join(' / ')}</span>`;
  } else {
   crumbEl.hidden = true;
  }

  listEl.innerHTML = items.length
   ? items
      .map((it, idx) => {
       const focused = idx === state.cursor;
       const checked = state.checked.has(it.id);
       const hasChildren = Array.isArray(it.children) && it.children.length > 0;
       return `<div class="mf-item${focused ? ' focused' : ''}${checked ? ' checked' : ''}" data-mf-idx="${idx}" data-mf-id="${esc(it.id)}" role="option" aria-selected="${focused}">
        <input type="checkbox" class="mf-chk" data-mf-chk="${esc(it.id)}" ${checked ? 'checked' : ''} tabindex="-1" aria-label="Markera ${esc(it.title)}">
        <div class="mf-item-body">
         <div class="mf-item-title">${esc(it.title || 'Objekt')}</div>
         ${it.subtitle ? `<div class="mf-item-sub">${esc(it.subtitle)}</div>` : ''}
        </div>
        ${hasChildren ? `<button type="button" class="mf-drill-btn" data-mf-drill="${idx}" title="Öppna (${it.children.length} delar) →">${it.children.length} ›</button>` : ''}
       </div>`;
      })
      .join('')
   : '<div class="mf-empty">Inga träffar matchar sökningen.</div>';

  const selCount = state.checked.size;
  countEl.textContent = selCount > 0 ? `${selCount} markerade` : '';
  insertBtn.textContent =
   selCount > 0
    ? `Infoga ${selCount} st (${INSERT_MODES.find(m => m.id === state.mode)?.label || ''})`
    : `Infoga (${INSERT_MODES.find(m => m.id === state.mode)?.label || ''})`;
  listEl.querySelector('.mf-item.focused')?.scrollIntoView?.({block: 'nearest'});
 };

 const close = () => {
  if (state.closed) return;
  state.closed = true;
  backdrop.remove();
 };

 const commitSelection = async () => {
  const items = visibleItems();
  const picked = state.checked.size > 0 ? [...state.checked.values()] : items[state.cursor] ? [items[state.cursor]] : [];
  if (!picked.length) return;
  close();
  const special = picked.filter(it => it.kind === 'create-card' || it.kind === 'create-tool' || it.kind === 'entity-provider');
  if (special.length && onCreateTool) {
   for (const sp of special) await onCreateTool(sp);
  }
  const normal = picked.filter(it => it.kind !== 'create-card' && it.kind !== 'create-tool' && it.kind !== 'entity-provider');
  if (normal.length) {
   const prepared = prepareFinderInsertItems(normal, state.mode);
   await onInsert(prepared, state.mode);
  }
 };

 const handleFiles = async fileList => {
  const arr = [...(fileList || [])];
  if (!arr.length) return;
  const extracted = (await Promise.all(arr.map(readLocalFile))).flat();
  if (extracted.length) {
   state.localFiles.unshift(...extracted);
   for (const ex of extracted) state.checked.set(ex.id, ex);
   if (extracted.every(ex => ex.category === 'images')) state.category = 'images';
   else state.category = 'files';
   render();
  }
 };

 backdrop.addEventListener('click', e => {
  if (e.target === backdrop || e.target.closest('[data-mf-close]')) return close();
  const modeBtn = e.target.closest('[data-mf-mode]');
  if (modeBtn) {
   state.mode = modeBtn.dataset.mfMode;
   return render();
  }
  const catBtn = e.target.closest('[data-mf-cat]');
  if (catBtn) {
   state.category = catBtn.dataset.mfCat;
   state.drillStack = [];
   state.cursor = 0;
   return render();
  }
  if (e.target.closest('[data-mf-back]')) {
   state.drillStack.pop();
   state.cursor = 0;
   return render();
  }
  if (e.target.closest('[data-mf-pick]')) return fileInp?.click();
  if (e.target.closest('[data-mf-insert]')) return void commitSelection();
  const drillBtn = e.target.closest('[data-mf-drill]');
  if (drillBtn) {
   const items = visibleItems();
   const target = items[Number(drillBtn.dataset.mfDrill)];
   if (target?.children?.length) {
    state.drillStack.push({title: target.title, items: target.children});
    state.cursor = 0;
    render();
   }
   return;
  }
  const chk = e.target.closest('[data-mf-chk]');
  if (chk) {
   const items = visibleItems();
   const item = items.find(it => it.id === chk.dataset.mfChk);
   if (item) {
    if (state.checked.has(item.id)) state.checked.delete(item.id);
    else state.checked.set(item.id, item);
    render();
   }
   return;
  }
  const row = e.target.closest('[data-mf-idx]');
  if (row) {
   state.cursor = Number(row.dataset.mfIdx);
   if (e.detail >= 2) {
    const it = visibleItems()[state.cursor];
    if (it?.children?.length) {
     state.drillStack.push({title: it.title, items: it.children});
     state.cursor = 0;
    } else {
     void commitSelection();
     return;
    }
   }
   render();
  }
 });

 modal.addEventListener('keydown', e => {
  e.stopPropagation();
  const items = visibleItems();
  if (e.key === 'Escape') {
   e.preventDefault();
   close();
  } else if (e.key === 'Tab') {
   e.preventDefault();
   const idx = INSERT_MODES.findIndex(m => m.id === state.mode);
   state.mode = INSERT_MODES[(idx + 1) % INSERT_MODES.length].id;
   render();
  } else if (e.key === 'ArrowDown') {
   e.preventDefault();
   if (items.length) state.cursor = (state.cursor + 1) % items.length;
   render();
  } else if (e.key === 'ArrowUp') {
   e.preventDefault();
   if (items.length) state.cursor = (state.cursor - 1 + items.length) % items.length;
   render();
  } else if (e.key === 'ArrowRight' && (document.activeElement !== qInput || qInput.selectionStart === qInput.value.length)) {
   const cur = items[state.cursor];
   if (cur?.children?.length) {
    e.preventDefault();
    state.drillStack.push({title: cur.title, items: cur.children});
    state.cursor = 0;
    render();
   }
  } else if (e.key === 'ArrowLeft' && state.drillStack.length && (document.activeElement !== qInput || qInput.selectionStart === 0)) {
   e.preventDefault();
   state.drillStack.pop();
   state.cursor = 0;
   render();
  } else if (e.key === ' ' && (e.ctrlKey || document.activeElement !== qInput)) {
   const cur = items[state.cursor];
   if (cur) {
    e.preventDefault();
    if (state.checked.has(cur.id)) state.checked.delete(cur.id);
    else state.checked.set(cur.id, cur);
    render();
   }
  } else if (e.key === 'Enter') {
   e.preventDefault();
   void commitSelection();
  }
 });

 qInput.addEventListener('input', () => {
  state.query = qInput.value;
  state.cursor = 0;
  render();
  Promise.allSettled(listFinderProviders().map(p => Promise.resolve(p.search(state.query, {targetTool, apiBase})))).then(results => {
   const extra = results.flatMap(r => (r.status === 'fulfilled' && Array.isArray(r.value) ? r.value : []));
   if (extra.length) {
    state.providerItems = extra;
    render();
   }
  });
  searchEntityProviders?.(state.query, {actorRole: 'member'}).catch?.(() => {});
 });

 fileInp?.addEventListener('change', () => void handleFiles(fileInp.files));
 dropZone?.addEventListener('dragover', e => {
  e.preventDefault();
  dropZone.classList.add('dragover');
 });
 dropZone?.addEventListener('dragleave', () => dropZone.classList.remove('dragover'));
 dropZone?.addEventListener('drop', e => {
  e.preventDefault();
  dropZone.classList.remove('dragover');
  void handleFiles(e.dataTransfer?.files);
 });
 modal.addEventListener('paste', e => {
  const files = [...(e.clipboardData?.files || [])];
  if (files.length) {
   e.preventDefault();
   void handleFiles(files);
  }
 });

 render();
 qInput?.focus();

 // Hämta levande C3-datakällor och personkort i bakgrunden
 Promise.all([fetchC3BuiltinItems(apiBase), Promise.allSettled(listFinderProviders().map(p => Promise.resolve(p.search('', {targetTool, apiBase}))))]).then(
  ([builtin, customRes]) => {
   if (state.closed) return;
   state.builtinItems = builtin;
   state.providerItems = customRes.flatMap(r => (r.status === 'fulfilled' && Array.isArray(r.value) ? r.value : []));
   render();
  }
 );

 return {close};
}
