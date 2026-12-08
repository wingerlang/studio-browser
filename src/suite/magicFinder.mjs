// Concept Magic Finder (T-1508 / T-1512): Universell Infoga-brygga med drill-down, kopia/live/genväg, filer, bilder och externa källor.

import {extractArkKpis, extractArkRangeTable} from '../ark/model.mjs';
import {executeQueryDsl} from '../core/queryDsl.mjs';
import {looksLikeChecklist, parseAnyDataToTable, parseChecklistText} from '../notes/parsers.mjs';
import {foldSv} from './commands.mjs';
import {consumePendingPaletteIntent, openCommandPalette} from './commandPalette.mjs';
import {getHostAdapter} from './hostAdapter.mjs';
import {fetchRemoteWorkspacePaletteQuery, queryWorkspaceForPalette} from './paletteDslBridge.mjs';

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
     if (b.kind === 'bullets') {
      const list = (b.items || []).map(it => ({id: it.id, text: safeStr(it.text)}));
      return makeItem({
       id: `n:${roomId}:${p.id}:${b.id || idx}`,
       category: 'notes',
       kind: 'bullets',
       title: `${p.title || 'Punktlista'}`,
       text: list.map(it => `• ${it.text}`).join('\n'),
       subtitle: `Punktlista · ${list.length} punkter`,
       items: list.map(it => it.text),
       color: p.color,
       sourceTool: 'notes',
       sourceRoomId: roomId,
       sourcePageId: p.id,
       sourceBlockId: b.id,
       sourceEntityId: b.id || p.id,
       blockKind: 'bullets'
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
    const tableSlices = Object.values(sheet.tables || {})
     .filter(t => t?.range)
     .map(t => {
      const sub = extractArkRangeTable(doc, sid, t.range);
      return makeItem({
       id: `a:${roomId}:${sid}:tbl:${t.id}`,
       category: 'ark',
       kind: 'table',
       title: `${t.name} (${t.range})`,
       text: sub.rows
        .slice(0, 3)
        .map(r => r.join(' · '))
        .join('\n'),
       subtitle: `Tabell · ${sub.rows.length} rader × ${sub.headers.length} kol`,
       items: sub.headers,
       rows: sub.rows,
       color: sheet.color || '#38bdf8',
       sourceTool: 'ark',
       sourceRoomId: roomId,
       sourceEntityId: `${sid}!${t.range}`,
       sourceTitle: `${sheet.name} · ${t.name} (${t.range})`,
       blockKind: 'table'
      });
     });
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
       sourceTitle: `${sheet.name} · ${nr.name} (${nr.range})`,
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
      sourceTitle: `${sheet.name} · ${k.key}${k.label ? ` (${k.label})` : ''}`,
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
     sourceTitle: `${doc.title || 'Ark'} · ${sheet.name}`,
     blockKind: 'table',
     children: [...kpiSlices, ...tableSlices, ...namedSlices]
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
     ...(it.sourceTitle || it.title
      ? {
         sourceTitle: safeStr(it.sourceTitle || it.title)
          .trim()
          .slice(0, 120)
        }
      : {}),
     field: it.kind === 'table' ? 'table' : it.kind === 'checklist' ? 'checklist' : it.kind === 'bullets' ? 'bullets' : it.sourceEntityId ? 'entity' : 'block',
     itemIndex: 0
    }
   };
  }
  const clone = {...it};
  delete clone.liveRef;
  return clone;
 });
}

async function fetchHostBuiltinItems(apiBase) {
 const items = [];
 const adapter = getHostAdapter();
 const sources = Array.isArray(adapter.dataSources) ? adapter.dataSources : [];
 if (sources.length === 0) return items;

 const safeFetchJson = async path => {
  try {
   const url = /^https?:\/\//i.test(path) ? path : `${apiBase}${path}`;
   const res = await fetch(url, {credentials: 'same-origin', headers: {Accept: 'application/json'}});
   if (!res.ok) return null;
   return await res.json();
  } catch {
   return null;
  }
 };

 const results = await Promise.all(sources.map(ds => safeFetchJson(String(ds.endpoint || `/api/data-sources/${encodeURIComponent(String(ds.id))}`))));
 sources.forEach((ds, idx) => {
  const data = results[idx];
  if (!data?.rows?.length) return;
  if (ds.kind === 'people') {
   for (const row of data.rows.slice(0, 30)) {
    const [name, email, role] = Array.isArray(row) ? row : [row?.name, row?.email, row?.role];
    if (!name) continue;
    items.push(
     makeItem({
      id: `person:${email || name}`,
      category: 'people',
      kind: 'person',
      title: safeStr(name),
      text: [safeStr(role), safeStr(email)].filter(Boolean).join(' · '),
      subtitle: safeStr(role || 'Kontakt'),
      personName: safeStr(name),
      personEmail: safeStr(email),
      personRole: safeStr(role || 'Kontakt')
     })
    );
   }
  } else {
   const rows = data.rows.slice(0, 20);
   items.push(
    makeItem({
     id: `ds:${ds.id || idx}`,
     category: ds.category || 'data',
     kind: 'table',
     title: ds.title || 'Datakälla',
     subtitle: `Datakälla · ${rows.length} poster`,
     items: data.headers || ds.headers || ['Titel', 'Detalj'],
     rows
    })
   );
  }
 });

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
 * Filtrerar Magic Finder-objekt via gemensamma Zero-Leak Concept-DSL (`queryDsl`).
 * @param {Array<Record<string, any>>} items
 * @param {string} [query]
 * @param {{ category?: string, viewerPrincipalId?: string, graph?: any, directory?: any, labelRegistry?: any, audienceView?: boolean, now?: number | string }} [ctx]
 */
export function filterFinderItems(items, query = '', ctx = {}) {
 const category = String(ctx.category || 'all');
 const base = (Array.isArray(items) ? items : []).filter(it => it && (category === 'all' || it.category === category));
 const q = String(query || '').trim();
 if (!q) return executeQueryDsl(base, '', ctx).items;
 const wrapped = base.map(it => ({
  ...it,
  itemType: it.itemType || it.kind || it.category || 'facet',
  appType: it.sourceTool || it.category || it.appType || null,
  _orig: it,
  _haystack:
   `${it.title || ''} ${it.text || ''} ${it.subtitle || ''} ${foldSv(`${it.title || ''} ${it.text || ''} ${it.subtitle || ''}`)} ${(it.tags || []).join(' ')}`.toLowerCase()
 }));
 return executeQueryDsl(wrapped, q, ctx).items.map(it => it._orig);
}

/**
 * Söker tvärs över `workspaceIndex` (coreStore, legacy & Source) för Magic Finder / `Ctrl+K` med `0 count-leak`.
 * @param {Parameters<typeof queryWorkspaceForPalette>[0]} workspaceInput
 * @param {string} [query]
 * @param {Parameters<typeof filterFinderItems>[2]} [ctx]
 */
export function searchWorkspaceFinder(workspaceInput, query = '', ctx = {}) {
 return queryWorkspaceForPalette(workspaceInput, query, ctx).items;
}

/**
 * Fullständig DSL-sökning över `workspaceIndex` inkl. `totalCount`, `count`, `goal` och `suggestions` (`0 count-leak`).
 * @param {Parameters<typeof queryWorkspaceForPalette>[0]} workspaceInput
 * @param {string} [query]
 * @param {Record<string, any>} [ctx]
 */
export function queryWorkspaceFinder(workspaceInput, query = '', ctx = {}) {
 return queryWorkspaceForPalette(workspaceInput, query, ctx);
}

/**
 * Öppnar Studio Magic Finder / den gemensamma Ctrl+K-kommandopaletten.
 */
export function openMagicFinder(opts = {}) {
 if (!opts?.mountEl) return null;
 const pending = consumePendingPaletteIntent();
 const hostEl = opts.hostEl || opts.mountEl?.getRootNode?.()?.host || null;
 return openCommandPalette({
  ...opts,
  hostEl,
  initialMode: pending?.mode || opts.initialMode || 'insert',
  initialQuery: pending?.initialQuery ?? opts.initialQuery ?? '',
  finderHelpers: {
   CATEGORIES,
   INSERT_MODES,
   extractRoomSlices,
   extractFileSlices,
   filterFinderItems,
   searchWorkspaceFinder,
   queryWorkspaceForPalette,
   fetchRemoteWorkspacePaletteQuery,
   prepareFinderInsertItems,
   listFinderProviders,
   fetchHostBuiltinItems,
   fetchC3BuiltinItems: fetchHostBuiltinItems,
   readLocalFile
  }
 });
}
