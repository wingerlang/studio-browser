// Reference Extractor & Global 2-Way Todo Index ("Mitt — Taggningar & Todos").
// Skannar dokument över hela Concept-sviten (Deck, Notes, Board, Mind, Ark)
// och genererar deterministiska nativa `op`s vid 2-vägs avbockning från `Mitt`.
// Ren ESM utan Node-beroenden.

import {listEntraPeople} from '../source/connectors/entraConnector.mjs';
import {parseActionSyntax} from '../core/actions.mjs';

function isGuestActor(actor) {
 if (!actor) return true;
 if (actor.role === 'guest' || actor.isGuest === true) return true;
 if (actor.via === 'name') return true;
 return String(actor.id || '').startsWith('g:');
}

function fold(s) {
 return String(s || '')
  .trim()
  .toLowerCase()
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .replace(/\s+/g, ' ');
}

function foldCompact(s) {
 return fold(s).replace(/\s+/g, '');
}

const SKIP_AT_PREFIXES = new Set([
 'konst',
 'const',
 'offices',
 'kontor',
 'tid',
 'klocka',
 'clock',
 'time',
 'datum',
 'vecka',
 'timer',
 'online',
 'hh',
 'mm',
 'ss',
 'hh:mm',
 'hh:mm:ss'
]);
const KNOWN_PERSON_PROPS = new Set([
 'kc',
 'cs',
 'manager',
 'chef',
 'team',
 'reports',
 'directreports',
 'medarbetare',
 'email',
 'mail',
 'epost',
 'upn',
 'office',
 'kontor',
 'role',
 'roll',
 'title',
 'jobtitle',
 'department',
 'dept',
 'avdelning',
 'name',
 'displayname',
 'namn',
 'handle'
]);

const DONE_RE = /^\s*(?:[-*•]\s*)?(?:\[[xX]\]|✅|☑️|☑|DONE\b:?)/;
const OPEN_CHECK_RE = /^\s*(?:[-*•]\s*)?(?:\[\s\]|☐)/;
const TODO_WORD_RE = /\bTODO\b/i;

function extractTokensFromLine(line, entraPeople = []) {
 const str = String(line || '');
 const mentions = [];
 const seen = new Set();

 const pushHandle = (raw, token, entraId = '') => {
  const clean = String(raw || '')
   .replace(/^@+/, '')
   .trim();
  if (!clean) return;
  const parts = clean.split('.');
  const root = parts[0];
  if (!root || SKIP_AT_PREFIXES.has(root.toLowerCase()) || SKIP_AT_PREFIXES.has(clean.toLowerCase())) return;

  // Ignorera `Ark@Doc@Range` eller `foo@domain.com` (e-postadresser har tecken omedelbart före @)
  let handle = root;
  if (parts.length >= 2 && !KNOWN_PERSON_PROPS.has(parts[1].toLowerCase())) {
   handle = `${parts[0]}.${parts[1]}`;
  }
  const matchedPerson = matchPersonHandle(handle, entraPeople) || (entraId ? entraPeople.find(p => p.id === entraId) : null);
  const sig = (matchedPerson?.id || foldCompact(handle)).toLowerCase();
  if (seen.has(sig)) return;
  seen.add(sig);
  mentions.push({
   raw: token,
   handle,
   entraId: matchedPerson?.id || entraId || '',
   displayName: matchedPerson?.displayName || handle,
   email: matchedPerson?.email || ''
  });
 };

 // 1. Stabila Entra-taggar [[ref:entra:id|@Handle]] eller [[ref:entra:id|@Handle|view=full]]
 for (const m of str.matchAll(/\[\[ref:entra:([A-Za-z0-9_.:@-]+)(?:\|(?!view=)([^|\]]*))?(?:\|view=[^\]]*)?\]\]/gi)) {
  pushHandle(m[2] || m[1], m[0], m[1]);
 }

 // 2. Mänskliga @person-omnämnanden (ej föregångna av alfanumeriskt tecken som i e-post; rensa widget-/länktokens först)
 const strippedForAtScan = str.replace(/\[\[(?:timer|status|poll|countdown|pick|progress|qr|link|img):[^\]]*\]\]/gi, ' ');
 for (const m of strippedForAtScan.matchAll(/(^|[^A-Za-z0-9ÅÄÖåäö_.])@([A-Za-zÅÄÖåäö_][A-Za-z0-9ÅÄÖåäö_.-]*)/g)) {
  const tok = m[2];
  if (tok.includes('@')) continue;
  const firstSeg = tok.split(/[:.]/)[0].toLowerCase();
  if (SKIP_AT_PREFIXES.has(tok.toLowerCase()) || SKIP_AT_PREFIXES.has(firstSeg)) continue;
  pushHandle(tok, `@${tok}`);
 }

 return mentions;
}

function matchPersonHandle(handle, entraPeople) {
 if (!entraPeople?.length) return null;
 const low = String(handle || '')
  .replace(/^@+/, '')
  .trim()
  .toLowerCase();
 const compact = foldCompact(low);
 return (
  entraPeople.find(
   p =>
    p.id.toLowerCase() === low ||
    p.handle.toLowerCase() === low ||
    p.displayName.toLowerCase() === low ||
    foldCompact(p.displayName) === compact ||
    p.aliases.some(a => foldCompact(a) === compact)
  ) || null
 );
}

function detectLineTodo(line, mentions) {
 if (!mentions.length) return null;
 const str = String(line || '');
 const isDoneCheck = DONE_RE.test(str);
 const isOpenCheck = OPEN_CHECK_RE.test(str);
 const hasTodo = TODO_WORD_RE.test(str);
 if (!isDoneCheck && !isOpenCheck && !hasTodo) return null;

 // Städa bort ledande checkbox/TODO-markör för läsbar titel i inkorgen
 const summary = str
  .replace(/^\s*(?:[-*•]\s*)?(?:\[[xX\s]\]|✅|☑️|☑|☐)?\s*/, '')
  .replace(/^\b(?:TODO|DONE)\b:?\s*/i, '')
  .trim();
 return {
  done: isDoneCheck,
  summary: summary || str.trim()
 };
}

/** Bygger en toggling-rad vid 2-vägs uppdatering (100% round-trip för TODO och [ ] / ✅). */
export function toggleTodoLineText(line, nextDone) {
 const str = String(line ?? '');
 const target = Boolean(nextDone);

 // Redan [ ] / [x]
 const sqMatch = str.match(/^(\s*(?:[-*•]\s*)?)\[([ xX])\](\s*.*)$/);
 if (sqMatch) {
  const rest = sqMatch[3];
  // Om raden skapades som `[x] TODO ...` och bockas ur till false -> återställ `TODO ...`
  if (!target && /^\s*TODO\b/i.test(rest)) {
   return `${sqMatch[1]}${rest.replace(/^\s+/, '')}`;
  }
  return `${sqMatch[1]}[${target ? 'x' : ' '}]${rest}`;
 }

 // Redan ✅ / ☑️ / ☑ / ☐
 const symMatch = str.match(/^(\s*(?:[-*•]\s*)?)(?:✅|☑️|☑|☐)(\s*.*)$/);
 if (symMatch) {
  return `${symMatch[1]}${target ? '✅' : '☐'}${symMatch[2]}`;
 }

 // `DONE ...`
 const doneWordMatch = str.match(/^(\s*(?:[-*•]\s*)?)DONE(\b[:\s].*)$/i);
 if (doneWordMatch) {
  return target ? str : `${doneWordMatch[1]}TODO${doneWordMatch[2]}`;
 }

 // `TODO ...` -> `[x] TODO ...` vid klar
 const todoMatch = str.match(/^(\s*(?:[-*•]\s*)?)(TODO\b.*)$/i);
 if (todoMatch) {
  return target ? `${todoMatch[1]}[x] ${todoMatch[2]}` : str;
 }

 return target ? `[x] ${str}` : str.replace(/^\s*\[[xX]\]\s*/, '');
}

function collectTextTargets(doc) {
 const targets = [];
 if (!doc || typeof doc !== 'object') return targets;

 // Deck slides
 if (Array.isArray(doc.slides)) {
  doc.slides.forEach((slide, idx) => {
   const anchor = `Slide #${idx + 1}${slide.title ? `: ${slide.title}` : ''}`;
   for (const field of ['title', 'subtitle', 'body', 'leftTitle', 'leftBody', 'rightTitle', 'rightBody']) {
    if (typeof slide[field] === 'string' && slide[field].trim()) {
     targets.push({
      kind: 'deck-slide',
      slideId: slide.id,
      field,
      anchor,
      text: slide[field]
     });
    }
   }
  });
 }

 // Notes pages & blocks (både fritext och strukturerade checklistor)
 if (doc.pages && typeof doc.pages === 'object') {
  for (const page of Object.values(doc.pages)) {
   if (!page || typeof page !== 'object') continue;
   const pageTitle = page.title || page.id;
   for (const block of page.blocks || []) {
    if (block.kind === 'checklist' && Array.isArray(block.items)) {
     block.items.forEach((item, idx) => {
      targets.push({
       kind: 'notes-check-item',
       pageId: page.id,
       blockId: block.id,
       itemId: item.id,
       itemIndex: idx,
       anchor: pageTitle,
       text: item.text || '',
       explicitDone: Boolean(item.done),
       owner: item.owner || ''
      });
     });
    } else if (typeof block.text === 'string' && block.text.trim()) {
     targets.push({
      kind: 'notes-block',
      pageId: page.id,
      blockId: block.id,
      anchor: pageTitle,
      text: block.text
     });
    }
   }
  }
 }

 // Whiteboard notes (checklist + lappar)
 if (doc.notes && typeof doc.notes === 'object' && !Array.isArray(doc.notes)) {
  for (const note of Object.values(doc.notes)) {
   if (!note || typeof note !== 'object') continue;
   const anchor = note.title || `Lapp ${note.id}`;
   if (note.kind === 'checklist' && Array.isArray(note.items)) {
    note.items.forEach((item, idx) => {
     targets.push({
      kind: 'board-check-item',
      noteId: note.id,
      itemId: item.id || String(idx),
      itemIndex: idx,
      anchor,
      text: item.text || '',
      explicitDone: Boolean(item.done)
     });
    });
   } else if (typeof note.text === 'string' && note.text.trim()) {
    targets.push({
     kind: 'board-note',
     noteId: note.id,
     anchor,
     text: note.text
    });
   }
  }
 }

 // Mindmap nodes
 if (doc.nodes && typeof doc.nodes === 'object' && !Array.isArray(doc.nodes)) {
  for (const node of Object.values(doc.nodes)) {
   if (!node || typeof node !== 'object') continue;
   if (typeof node.text === 'string' && node.text.trim()) {
    targets.push({
     kind: 'mindmap-node',
     nodeId: node.id,
     anchor: node.text.slice(0, 48),
     text: node.text
    });
   }
  }
 }

 // Ark cells
 if (doc.sheets && typeof doc.sheets === 'object') {
  for (const [sid, sh] of Object.entries(doc.sheets)) {
   for (const [key, cell] of Object.entries(sh.cells || {})) {
    if (typeof cell?.raw === 'string' && cell.raw.trim()) {
     targets.push({
      kind: 'ark-cell',
      sheetId: sid,
      cellKey: key,
      anchor: `${sh.name || sid}!${key}`,
      text: cell.raw
     });
    }
   }
  }
 }

 return targets;
}

/**
 * Extraherar alla @person-omnämnanden och @person-todos ur ett enskilt Concept-dokument.
 */
export function extractDocumentReferences(record, {entraDoc = null, tool = ''} = {}) {
 const doc = record?.state || record;
 if (!doc || typeof doc !== 'object') return {mentions: [], todos: []};
 const docId = record?.id || doc.id || '';
 const docTitle = String(doc.title || docId || 'Dokument');
 const docTool =
  tool ||
  record?.meta?.kind ||
  doc.kind ||
  (Array.isArray(doc.slides) ? 'deck' : doc.sheets ? 'ark' : doc.pages ? 'notes' : doc.nodes ? 'mindmap' : 'whiteboard');
 const updatedAt = Number(doc.updatedAt || record?.updatedAt || Date.now());
 const entraPeople = listEntraPeople(entraDoc);
 const targets = collectTextTargets(doc);

 const mentions = [];
 const todos = [];

 for (const t of targets) {
  if (t.kind === 'notes-check-item' || t.kind === 'board-check-item') {
   const lineMentions = extractTokensFromLine(`${t.owner ? `@${t.owner.replace(/^@+/, '')} ` : ''}${t.text}`, entraPeople);
   const itemLoc = `${t.kind}:${t.pageId || t.noteId}:${t.blockId || ''}:${t.itemId || t.itemIndex}`;
   for (const m of lineMentions) {
    mentions.push({
     id: `men:${docId}:${itemLoc}:${m.entraId || foldCompact(m.handle)}`,
     docId,
     docTitle,
     tool: docTool,
     anchor: t.anchor,
     snippet: t.text,
     handle: m.handle,
     entraId: m.entraId,
     displayName: m.displayName,
     email: m.email,
     updatedAt
    });
   }
   if (lineMentions.length) {
    todos.push({
     id: `todo:${docId}:${itemLoc}`,
     docId,
     docTitle,
     tool: docTool,
     anchor: t.anchor,
     text: t.text,
     summary: t.text,
     done: Boolean(t.explicitDone),
     assignees: lineMentions,
     location: {
      kind: t.kind,
      pageId: t.pageId,
      blockId: t.blockId,
      noteId: t.noteId,
      itemId: t.itemId,
      itemIndex: t.itemIndex
     },
     updatedAt
    });
   }
   continue;
  }

  const lines = String(t.text || '').split(/\r?\n/);
  lines.forEach((line, lineIndex) => {
   const trimmed = line.trim();
   if (!trimmed) return;
   const lineMentions = extractTokensFromLine(line, entraPeople);
   if (!lineMentions.length) return;

   const locKey = `${t.kind}:${t.slideId || t.pageId || t.noteId || t.nodeId || t.sheetId || ''}:${t.field || t.blockId || t.cellKey || ''}:L${lineIndex}`;

   for (const m of lineMentions) {
    mentions.push({
     id: `men:${docId}:${locKey}:${m.entraId || foldCompact(m.handle)}`,
     docId,
     docTitle,
     tool: docTool,
     anchor: t.anchor,
     snippet: trimmed,
     handle: m.handle,
     entraId: m.entraId,
     displayName: m.displayName,
     email: m.email,
     updatedAt
    });
   }

   const todo = detectLineTodo(line, lineMentions);
   if (todo) {
    todos.push({
     id: `todo:${docId}:${locKey}`,
     docId,
     docTitle,
     tool: docTool,
     anchor: t.anchor,
     text: trimmed,
     summary: todo.summary,
     done: todo.done,
     assignees: lineMentions,
     location: {
      kind: t.kind,
      slideId: t.slideId,
      field: t.field,
      pageId: t.pageId,
      blockId: t.blockId,
      noteId: t.noteId,
      nodeId: t.nodeId,
      sheetId: t.sheetId,
      cellKey: t.cellKey,
      lineIndex
     },
     updatedAt
    });
   }
  });
 }

 return {mentions, todos};
}

/**
 * Skapar nativa Concept-operationer som bockar av eller återöppnar en Todo
 * direkt i originaldokumentet (Deck, Notes, Board, Mind, Ark).
 */
export function buildToggleTodoOp(doc, todo, nextDone) {
 if (!doc || !todo?.location) return {ok: false, error: 'Saknar todo-referens.'};
 const loc = todo.location;
 const targetDone = nextDone === undefined ? !todo.done : Boolean(nextDone);

 if (loc.kind === 'notes-check-item') {
  const page = doc.pages?.[loc.pageId];
  const block = page?.blocks?.find(b => b.id === loc.blockId);
  const item = block?.items?.find(i => i.id === loc.itemId);
  if (!item) return {ok: false, error: 'Checklistepunkt hittades inte.'};
  return {
   ok: true,
   done: targetDone,
   ops: [{type: 'block:updateCheckItem', pageId: loc.pageId, blockId: loc.blockId, itemId: loc.itemId, done: targetDone}]
  };
 }

 if (loc.kind === 'board-check-item') {
  const note = doc.notes?.[loc.noteId];
  if (!note || !Array.isArray(note.items)) return {ok: false, error: 'Lappens checklista hittades inte.'};
  const nextItems = note.items.map((it, idx) => (it.id === loc.itemId || idx === loc.itemIndex ? {...it, done: targetDone} : it));
  return {
   ok: true,
   done: targetDone,
   ops: [{type: 'note.update', id: loc.noteId, patch: {items: nextItems}}]
  };
 }

 if (loc.kind === 'deck-slide') {
  const slide = (doc.slides || []).find(s => s.id === loc.slideId);
  if (!slide || typeof slide[loc.field] !== 'string') return {ok: false, error: 'Slide hittades inte.'};
  const lines = slide[loc.field].split(/\r?\n/);
  if (loc.lineIndex < 0 || loc.lineIndex >= lines.length) return {ok: false, error: 'Rad hittades inte på sliden.'};
  lines[loc.lineIndex] = toggleTodoLineText(lines[loc.lineIndex], targetDone);
  return {
   ok: true,
   done: targetDone,
   ops: [{type: 'slide.update', slideId: loc.slideId, patch: {[loc.field]: lines.join('\n')}}]
  };
 }

 if (loc.kind === 'notes-block') {
  const page = doc.pages?.[loc.pageId];
  const block = page?.blocks?.find(b => b.id === loc.blockId);
  if (!block || typeof block.text !== 'string') return {ok: false, error: 'Anteckningsblock hittades inte.'};
  const lines = block.text.split(/\r?\n/);
  if (loc.lineIndex < 0 || loc.lineIndex >= lines.length) return {ok: false, error: 'Rad hittades inte.'};
  lines[loc.lineIndex] = toggleTodoLineText(lines[loc.lineIndex], targetDone);
  return {
   ok: true,
   done: targetDone,
   ops: [{type: 'block:update', pageId: loc.pageId, blockId: loc.blockId, text: lines.join('\n')}]
  };
 }

 if (loc.kind === 'board-note') {
  const note = doc.notes?.[loc.noteId];
  if (!note || typeof note.text !== 'string') return {ok: false, error: 'Lapp hittades inte.'};
  const lines = note.text.split(/\r?\n/);
  if (loc.lineIndex < 0 || loc.lineIndex >= lines.length) return {ok: false, error: 'Rad hittades inte.'};
  lines[loc.lineIndex] = toggleTodoLineText(lines[loc.lineIndex], targetDone);
  return {
   ok: true,
   done: targetDone,
   ops: [{type: 'note.update', id: loc.noteId, patch: {text: lines.join('\n')}}]
  };
 }

 if (loc.kind === 'mindmap-node') {
  const node = doc.nodes?.[loc.nodeId];
  if (!node || typeof node.text !== 'string') return {ok: false, error: 'Nod hittades inte.'};
  const lines = node.text.split(/\r?\n/);
  if (loc.lineIndex < 0 || loc.lineIndex >= lines.length) return {ok: false, error: 'Rad hittades inte.'};
  lines[loc.lineIndex] = toggleTodoLineText(lines[loc.lineIndex], targetDone);
  return {
   ok: true,
   done: targetDone,
   ops: [{type: 'node.update', id: loc.nodeId, text: lines.join('\n')}]
  };
 }

 if (loc.kind === 'ark-cell') {
  const raw = doc.sheets?.[loc.sheetId]?.cells?.[loc.cellKey]?.raw;
  if (typeof raw !== 'string') return {ok: false, error: 'Cell hittades inte.'};
  const lines = raw.split(/\r?\n/);
  if (loc.lineIndex < 0 || loc.lineIndex >= lines.length) return {ok: false, error: 'Rad hittades inte.'};
  lines[loc.lineIndex] = toggleTodoLineText(lines[loc.lineIndex], targetDone);
  return {
   ok: true,
   done: targetDone,
   ops: [{type: 'cell:set', sheetId: loc.sheetId, key: loc.cellKey, raw: lines.join('\n')}]
  };
 }

 return {ok: false, error: `Okänd todo-plats: ${loc.kind}`};
}

function buildIdentityKeys(userQuery, entraDoc) {
 const keys = new Set();
 const addKey = v => {
  const k = foldCompact(String(v || '').replace(/^@+/, ''));
  if (k) keys.add(k);
 };
 const rawStr = typeof userQuery === 'string' ? userQuery : '';
 if (rawStr) {
  addKey(rawStr);
  addKey(rawStr.split('@')[0]);
 }
 if (userQuery && typeof userQuery === 'object') {
  addKey(userQuery.id);
  addKey(userQuery.email);
  addKey(userQuery.upn);
  addKey(userQuery.name);
  if (userQuery.email) addKey(String(userQuery.email).split('@')[0]);
  if (userQuery.name) {
   addKey(String(userQuery.name).split(/\s+/)[0]);
   addKey(String(userQuery.name).replace(/\s+/g, '.'));
  }
 }
 if (entraDoc) {
  const people = listEntraPeople(entraDoc);
  for (const p of people) {
   const candidates = [p.id, p.handle, p.email, p.upn, p.displayName, ...p.aliases].map(foldCompact).filter(Boolean);
   if (candidates.some(c => keys.has(c))) {
    candidates.forEach(c => keys.add(c));
   }
  }
 }
 return keys;
}

function entryMatchesKeys(entry, keys, isTodo = false) {
 if (!keys.size) return true;
 const list = isTodo ? entry.assignees || [] : [entry];
 return list.some(m => {
  const cands = [m.entraId, m.handle, m.displayName, m.email, String(m.handle || '').split('.')[0]];
  return cands.some(c => keys.has(foldCompact(c)));
 });
}

/**
 * In-memory globalt referensindex över alla laddade dokument för snabb inkorgsfiltrering.
 */
export function createReferenceIndex() {
 const docs = new Map(); // docId -> {mentions, todos}

 return {
  reindexDocument(record, {entraDoc = null, tool = ''} = {}) {
   const docId = record?.id || record?.state?.id || '';
   if (!docId) return {mentions: [], todos: []};
   const extracted = extractDocumentReferences(record, {entraDoc, tool});
   docs.set(docId, extracted);
   return extracted;
  },
  rebuildAll(records = [], {entraDoc = null} = {}) {
   docs.clear();
   for (const rec of Array.isArray(records) ? records : []) {
    const docId = rec?.id || rec?.state?.id || '';
    if (!docId) continue;
    docs.set(docId, extractDocumentReferences(rec, {entraDoc}));
   }
  },
  removeDocument(docId) {
   docs.delete(docId);
  },
  findTodoById(todoId) {
   for (const entry of docs.values()) {
    const hit = entry.todos.find(t => t.id === todoId);
    if (hit) return hit;
   }
   return null;
  },
  queryForUser(userQuery, {entraDoc = null, readIds = null, allowedDocIds = null} = {}) {
   if (userQuery && typeof userQuery === 'object' && isGuestActor(userQuery)) {
    return {blocked: true, todos: [], mentions: [], unreadCount: 0, openTodoCount: 0};
   }
   const keys = buildIdentityKeys(userQuery, entraDoc);
   const todos = [];
   const mentions = [];
   const readSet = readIds instanceof Set ? readIds : new Set(Array.isArray(readIds) ? readIds : []);

   for (const [docId, entry] of docs.entries()) {
    if (allowedDocIds && !allowedDocIds.has(docId)) continue;
    for (const t of entry.todos) {
     if (entryMatchesKeys(t, keys, true)) todos.push(t);
    }
    for (const m of entry.mentions) {
     if (entryMatchesKeys(m, keys, false)) {
      mentions.push({...m, read: readSet.has(m.id)});
     }
    }
   }

   todos.sort((a, b) => Number(a.done) - Number(b.done) || b.updatedAt - a.updatedAt);
   mentions.sort((a, b) => Number(a.read) - Number(b.read) || b.updatedAt - a.updatedAt);

   return {
    blocked: false,
    todos,
    mentions,
    openTodoCount: todos.filter(t => !t.done).length,
    unreadCount: mentions.filter(m => !m.read).length
   };
  }
 };
}

/**
 * Additiv brygga för Concept Core 1C: extraherar strukturerade ActionItems (!@person, datum, weight, blockedBy)
 * ur befintliga Concept-dokument (Deck, Notes, Board, Mind, Ark) utan att ändra extractDocumentReferences.
 */
export function extractStructuredActions(record, {entraDoc = null, tool = '', now = Date.now()} = {}) {
 const doc = record?.state || record;
 if (!doc || typeof doc !== 'object') return [];
 const docId = record?.id || doc.id || '';
 const docTool =
  tool ||
  record?.meta?.kind ||
  doc.kind ||
  (Array.isArray(doc.slides) ? 'deck' : doc.sheets ? 'ark' : doc.pages ? 'notes' : doc.nodes ? 'mindmap' : 'whiteboard');
 const entraPeople = listEntraPeople(entraDoc);
 const targets = collectTextTargets(doc);
 const out = [];

 targets.forEach((target, tIdx) => {
  const lines = String(target.text || '').split(/\r?\n/);
  lines.forEach((line, lineIdx) => {
   const isChecklistItem = typeof target.explicitDone === 'boolean';
   const parsed = parseActionSyntax(line, {forceAction: isChecklistItem});
   if (!parsed.isAction) return;
   const done = isChecklistItem ? target.explicitDone : parsed.done;
   const assignees = parsed.assignees.map(a => {
    const matched = matchPersonHandle(a, entraPeople);
    return matched?.id || a;
   });
   if (assignees.length === 0 && target.owner) {
    const matched = matchPersonHandle(target.owner, entraPeople);
    assignees.push(matched?.id || target.owner);
   }
   out.push({
    id: `${docId || docTool}:${tIdx}:${lineIdx}`,
    sourceNodeId: docId || `${docTool}:root`,
    anchor: target.anchor || '',
    tool: docTool,
    title: parsed.title,
    assignees,
    dueAt: parsed.dueAt,
    weight: parsed.weight,
    status: done ? 'done' : 'open',
    blockedBy: parsed.blockedBy,
    createdAt: new Date(Number(now) || Date.now()).toISOString()
   });
  });
 });

 return out;
}
