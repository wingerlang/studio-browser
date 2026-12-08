// Datamodell och reducer för Studio | Notes (<emergens-notes>):
// Kombinerar Google Keep-snabbkort och OneNote-anteckningsbok (sektioner -> sidor -> block) + live datakällor.

import {applyMetaOpToEntity, isItemMetaOpType, pruneItemMeta} from '../core/itemMeta.mjs';
import {sanitizeCssColor, sanitizeImageUrl} from '../core/sanitize.mjs';
import {createBaseDocMeta} from '../protocol/modelPrimitives.mjs';
import {getHostAdapter} from '../suite/hostAdapter.mjs';
import {applyLiveWidgetUpdate} from '../suite/liveWidgets.mjs';
import {resolveConcurrentEmptyBlockEdit} from './collabGuard.mjs';

export const NOTES_TEMPLATES = ['blank', 'meeting_notes', 'project_keep'];
export const NOTES_VIEW_MODES = ['keep', 'notebook'];
export const NOTES_BLOCK_KINDS = ['heading', 'paragraph', 'checklist', 'bullets', 'table', 'data_source', 'embed', 'image', 'qr'];

export function createNotesState({
 id = `n_${Date.now().toString(36)}`,
 title = 'Concept | Notes',
 theme = 'space',
 watermark = null,
 viewMode = 'keep',
 template = 'blank'
} = {}) {
 const now = Date.now();
 const sec1Id = 'sec_inbox';
 const sec2Id = 'sec_work';

 const base = {
  ...createBaseDocMeta('notes', {theme}),
  id,
  title,
  theme,
  watermark: watermark || {preset: 'none', text: '', imageUrl: ''},
  timer: null,
  liveWidgets: {},
  permissions: {
   editMode: 'collab' // 'collab' | 'add_only' | 'admin'
  },
  viewMode: NOTES_VIEW_MODES.includes(viewMode) ? viewMode : 'keep',
  sections: {
   [sec1Id]: {id: sec1Id, title: 'Snabbanteckningar', color: '#a5d8ff', order: 0, createdAt: now}
  },
  pages: {},
  activeSectionId: sec1Id,
  activePageId: null
 };

 if (template === 'meeting_notes') {
  base.title = title === 'Concept | Notes' ? 'Mötesanteckningar' : title;
  base.viewMode = 'notebook';
  base.sections[sec2Id] = {id: sec2Id, title: 'Beslut & Action', color: '#b2f2bb', order: 1, createdAt: now + 1};
  const p1 = 'page_agenda';
  const p2 = 'page_decisions';
  base.pages[p1] = {
   id: p1,
   sectionId: sec1Id,
   title: 'Veckomöte — Agenda & Stödord',
   color: '#fff3a8',
   tags: ['möte', 'agenda'],
   pinned: true,
   archived: false,
   order: 0,
   authorId: 'sys',
   authorName: 'Concept',
   createdAt: now,
   updatedAt: now,
   blocks: [
    {id: 'blk_1', kind: 'heading', level: 1, text: 'Dagens agenda'},
    {id: 'blk_2', kind: 'paragraph', text: 'Samla nuläge, beslutspunkter och nästa steg direkt i realtid.'},
    {
     id: 'blk_3',
     kind: 'checklist',
     items: [
      {id: 'chk_1', text: 'Gå igenom föregående veckas åtgärder', done: true, owner: 'Teamet', deadline: ''},
      {id: 'chk_2', text: 'Prioritera veckans sprint-mål', done: false, owner: '', deadline: ''},
      {id: 'chk_3', text: 'Skicka sammanfattning till Deck', done: false, owner: '', deadline: ''}
     ]
    }
   ]
  };
  base.pages[p2] = {
   id: p2,
   sectionId: sec2Id,
   title: 'Beslutslogg',
   color: '#b2f2bb',
   tags: ['beslut'],
   pinned: false,
   archived: false,
   order: 1,
   authorId: 'sys',
   authorName: 'Concept',
   createdAt: now + 2,
   updatedAt: now + 2,
   blocks: [
    {id: 'blk_4', kind: 'heading', level: 2, text: 'Beslut & ägare'},
    {
     id: 'blk_5',
     kind: 'table',
     headers: ['Beslut', 'Ägare', 'Status'],
     rows: [
      ['Lansera Concept-sviten', 'Produktteamet', 'Pågår'],
      ['Pilot med kundgrupp', 'Facilitator', 'Planerad']
     ]
    }
   ]
  };
  base.activePageId = p1;
 } else if (template === 'project_keep') {
  base.title = title === 'Concept | Notes' ? 'Idékort & Sprint' : title;
  base.viewMode = 'keep';
  const p1 = 'page_ideas';
  const p2 = 'page_tasks';
  const p3 = 'page_customer';
  base.pages[p1] = {
   id: p1,
   sectionId: sec1Id,
   title: 'Kärnidéer inför Q4',
   color: '#fff3a8',
   tags: ['idé', 'prioritet'],
   pinned: true,
   archived: false,
   order: 0,
   authorId: 'sys',
   authorName: 'Concept',
   createdAt: now,
   updatedAt: now,
   blocks: [
    {id: 'blk_k1', kind: 'paragraph', text: 'Snabb onboarding utan trösklar — allt sparas och synkas live.'},
    {id: 'blk_k2', kind: 'paragraph', text: 'Dra kort rakt in i Deck för presentation på 10 sekunder.'}
   ]
  };
  base.pages[p2] = {
   id: p2,
   sectionId: sec1Id,
   title: 'Checklista före demo',
   color: '#b2f2bb',
   tags: ['beslut', 'demo'],
   pinned: true,
   archived: false,
   order: 1,
   authorId: 'sys',
   authorName: 'Concept',
   createdAt: now + 1,
   updatedAt: now + 1,
   blocks: [
    {
     id: 'blk_k3',
     kind: 'checklist',
     items: [
      {id: 'chk_k1', text: 'Förbered Board-mall', done: true, owner: '', deadline: ''},
      {id: 'chk_k2', text: 'Koppla Pulse-fråga', done: true, owner: '', deadline: ''},
      {id: 'chk_k3', text: 'Testa live-delning i Teams', done: false, owner: '', deadline: ''}
     ]
    }
   ]
  };
  base.pages[p3] = {
   id: p3,
   sectionId: sec1Id,
   title: 'Kundinsikter',
   color: '#a5d8ff',
   tags: ['kund'],
   pinned: false,
   archived: false,
   order: 2,
   authorId: 'sys',
   authorName: 'Concept',
   createdAt: now + 2,
   updatedAt: now + 2,
   blocks: [{id: 'blk_k4', kind: 'paragraph', text: 'Användare älskar att kunna gå från stödord till färdiga slides utan copy-paste.'}]
  };
  base.activePageId = p1;
 } else {
  // 'blank': start with one clean editable card/page ready to type
  const p1 = 'page_start';
  base.pages[p1] = {
   id: p1,
   sectionId: sec1Id,
   title: 'Ny anteckning',
   color: '#fff3a8',
   tags: [],
   pinned: false,
   archived: false,
   order: 0,
   authorId: 'sys',
   authorName: 'Concept',
   createdAt: now,
   updatedAt: now,
   blocks: [{id: 'blk_start', kind: 'paragraph', text: ''}]
  };
  base.activePageId = p1;
 }

 return base;
}

export function getNotesPermissions(doc) {
 const p = doc?.permissions || {};
 return {
  editMode: ['collab', 'add_only', 'admin'].includes(p.editMode) ? p.editMode : 'collab'
 };
}

export function canAddNotes(doc, me) {
 if (me?.role === 'admin') return true;
 const mode = getNotesPermissions(doc).editMode;
 return mode === 'collab' || mode === 'add_only';
}

export function canEditNotes(doc, me, page = null) {
 if (me?.role === 'admin') return true;
 const mode = getNotesPermissions(doc).editMode;
 if (mode === 'collab') return true;
 if (mode === 'add_only' && page && me?.id && page.authorId === me.id) return true;
 return false;
}

function nextId(prefix) {
 return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

const safeStr = v => (v === null || v === undefined ? '' : String(v));

function sanitizeNoteImageUrl(raw) {
 const s = safeStr(raw).trim();
 if (!s) return '';
 if (/^(https?:\/\/|\/|data:image\/)/i.test(s)) return s.slice(0, 1000);
 return '';
}

const NOTES_BLOCK_ALIGNS = ['left', 'center', 'right'];

function sanitizeBlockDim(raw, min, max) {
 if (raw === null || raw === undefined || raw === '') return null;
 const n = Number(raw);
 if (!Number.isFinite(n)) return null;
 return Math.max(min, Math.min(max, Math.round(n)));
}

function normalizeChecklistItems(items = [], fallbackText = '') {
 if (!Array.isArray(items) || items.length === 0) {
  return fallbackText ? [{id: nextId('chk'), text: safeStr(fallbackText), done: false, owner: '', deadline: ''}] : [];
 }
 return items.map(it => ({
  id: it?.id || nextId('chk'),
  text: safeStr(it?.text),
  done: Boolean(it?.done),
  owner: safeStr(it?.owner),
  deadline: safeStr(it?.deadline)
 }));
}

function normalizeBulletItems(items = [], fallbackText = '') {
 if (!Array.isArray(items) || items.length === 0) {
  return fallbackText ? [{id: nextId('bul'), text: safeStr(fallbackText)}] : [];
 }
 return items.map(it => ({
  id: it?.id || nextId('bul'),
  text: typeof it === 'string' ? safeStr(it) : safeStr(it?.text)
 }));
}

function normalizeTableData(headers, rows, defaultHeaders = ['Kolumn 1', 'Kolumn 2'], defaultRows = [['', '']]) {
 const normHeaders = Array.isArray(headers) && headers.length > 0 ? headers.map(safeStr) : [...defaultHeaders];
 const width = normHeaders.length;
 const normRows = Array.isArray(rows)
  ? rows.map(r => {
     const arr = Array.isArray(r) ? r : [];
     return Array.from({length: width}, (_, idx) => safeStr(arr[idx]));
    })
  : defaultRows.map(r => Array.from({length: width}, (_, idx) => safeStr(r[idx])));
 return {headers: normHeaders, rows: normRows};
}

function normalizeBlockData(b) {
 const out = {...b, id: b.id || nextId('blk')};
 if (out.liveRef && typeof out.liveRef === 'object') out.liveRef = {...out.liveRef};
 const cleanMeta = pruneItemMeta(out.meta);
 if (cleanMeta) out.meta = cleanMeta;
 else delete out.meta;
 if (out.kind === 'heading' || out.kind === 'paragraph') out.text = safeStr(out.text);
 else if (out.kind === 'image') {
  out.imageUrl = sanitizeNoteImageUrl(out.imageUrl);
  out.text = safeStr(out.text);
  const w = sanitizeBlockDim(out.w, 120, 1200);
  const h = sanitizeBlockDim(out.h, 80, 900);
  if (w !== null) out.w = w;
  else delete out.w;
  if (h !== null) out.h = h;
  else delete out.h;
  if (NOTES_BLOCK_ALIGNS.includes(out.align)) out.align = out.align;
  else delete out.align;
 } else if (out.kind === 'qr') {
  out.title = safeStr(out.title || 'Skanna för att gå med').slice(0, 120);
  out.qrUrl = safeStr(out.qrUrl || 'room').slice(0, 512) || 'room';
  if (out.qrCode) out.qrCode = safeStr(out.qrCode).slice(0, 64);
  else delete out.qrCode;
  out.text = safeStr(out.text);
 } else if (out.kind === 'checklist') out.items = normalizeChecklistItems(out.items, '');
 else if (out.kind === 'bullets') out.items = normalizeBulletItems(out.items, '');
 else if (out.kind === 'table' || out.kind === 'data_source') {
  const tbl = normalizeTableData(
   out.headers,
   out.rows,
   out.kind === 'data_source' ? ['Namn', 'Detalj'] : ['Kolumn 1', 'Kolumn 2'],
   out.kind === 'data_source' ? [] : [['', '']]
  );
  out.headers = tbl.headers;
  out.rows = tbl.rows;
 }
 return out;
}

function normalizeTag(raw) {
 return String(raw ?? '')
  .trim()
  .replace(/^#+/, '')
  .toLowerCase()
  .slice(0, 32);
}

export function applyNotesOp(doc, op, actor = {id: 'anon', name: 'Deltagare', role: 'participant'}, at = Date.now()) {
 if (!doc || !op || typeof op.type !== 'string') return doc;
 const now = Number.isFinite(Number(at)) ? Number(at) : Date.now();
 const isAdmin = actor?.role === 'admin';
 const next = structuredClone(doc);

 if (isItemMetaOpType(op.type)) {
  if (actor?.role === 'viewer' || (next.closedAt && !isAdmin)) return doc;
  const rawTid = safeStr(op.targetId);
  const splitIdx = rawTid.indexOf('::');
  const pageId = op.pageId || (splitIdx > 0 ? rawTid.slice(0, splitIdx) : null) || next.activePageId || Object.keys(next.pages || {})[0];
  const blockId = op.blockId || (splitIdx > 0 ? rawTid.slice(splitIdx + 2) : null);
  const page = pageId ? next.pages?.[pageId] : null;
  if (!page) return doc;
  if (op.type === 'meta:setIcon' && !canEditNotes(next, actor, page)) return doc;
  if (blockId) {
   const bIdx = Array.isArray(page.blocks) ? page.blocks.findIndex(b => b.id === blockId) : -1;
   if (bIdx < 0) return doc;
   const res = applyMetaOpToEntity(page.blocks[bIdx], op, actor, now);
   if (!res.changed) return doc;
   page.blocks[bIdx] = res.entity;
   page.updatedAt = now;
   return next;
  }
  const res = applyMetaOpToEntity(page, op, actor, now);
  if (!res.changed) return doc;
  next.pages[page.id] = {...res.entity, updatedAt: now};
  return next;
 }

 switch (op.type) {
  case 'note:setTitle': {
   if (!isAdmin && getNotesPermissions(next).editMode !== 'collab') return doc;
   next.title = String(op.title ?? '').trim() || 'Concept | Notes';
   return next;
  }
  case 'note:setViewMode': {
   if (!isAdmin && getNotesPermissions(next).editMode !== 'collab') return doc;
   if (NOTES_VIEW_MODES.includes(op.viewMode)) {
    next.viewMode = op.viewMode;
   }
   return next;
  }
  case 'note:setTheme': {
   if (!isAdmin) return doc;
   if (op.theme) next.theme = String(op.theme);
   return next;
  }
  case 'note:setWatermark': {
   if (!isAdmin) return doc;
   next.watermark = {
    preset: op.watermark?.preset || 'none',
    text: String(op.watermark?.text ?? ''),
    imageUrl: sanitizeImageUrl(op.watermark?.imageUrl)
   };
   return next;
  }
  case 'note:setTimer': {
   if (!isAdmin) return doc;
   if (!op.timer || !op.timer.endsAt) {
    next.timer = null;
   } else {
    next.timer = {
     endsAt: Number(op.timer.endsAt),
     durationMs: Number(op.timer.durationMs || 0),
     label: String(op.timer.label ?? '')
    };
   }
   return next;
  }
  case 'note:setPermissions': {
   if (!isAdmin) return doc;
   const editMode = ['collab', 'add_only', 'admin'].includes(op.editMode) ? op.editMode : 'collab';
   next.permissions = {editMode};
   return next;
  }

  // Sections
  case 'section:add': {
   if (!canAddNotes(next, actor)) return doc;
   const id = op.id || nextId('sec');
   if (next.sections?.[id]) return doc;
   const order = isAdmin && Number.isFinite(Number(op.order)) ? Number(op.order) : Object.keys(next.sections || {}).length;
   next.sections[id] = {
    id,
    title: String(op.title ?? 'Ny sektion').trim() || 'Ny sektion',
    color: sanitizeCssColor(op.color, '#a5d8ff'),
    order,
    createdAt: isAdmin && Number.isFinite(Number(op.createdAt)) ? Number(op.createdAt) : now
   };
   if (!op.preserveActiveSection || !next.activeSectionId || !next.sections?.[next.activeSectionId]) {
    next.activeSectionId = id;
   }
   return next;
  }
  case 'section:update': {
   if (!canEditNotes(next, actor)) return doc;
   const sec = next.sections?.[op.sectionId];
   if (!sec) return doc;
   if (op.title !== undefined) sec.title = String(op.title).trim() || sec.title;
   if (op.color !== undefined) sec.color = sanitizeCssColor(op.color, sec.color || '#a5d8ff');
   return next;
  }
  case 'section:delete': {
   if (!isAdmin) return doc;
   if (!next.sections?.[op.sectionId] || Object.keys(next.sections).length <= 1) return doc;
   delete next.sections[op.sectionId];
   const remainingSecIds = Object.keys(next.sections);
   const fallbackSecId = remainingSecIds[0];
   for (const p of Object.values(next.pages || {})) {
    if (p.sectionId === op.sectionId) p.sectionId = fallbackSecId;
   }
   if (next.activeSectionId === op.sectionId) next.activeSectionId = fallbackSecId;
   return next;
  }

  // Pages / Keep cards
  case 'page:add': {
   if (!canAddNotes(next, actor)) return doc;
   const id = op.id || nextId('page');
   if (next.pages?.[id]) return doc;
   const allowAuthorOverride = isAdmin || (Boolean(actor?.id) && op.authorId === actor.id);
   const canRestore = Boolean(op.restore && (isAdmin || !op.authorId || (Boolean(actor?.id) && op.authorId === actor.id)));
   const sectionId = op.sectionId && next.sections?.[op.sectionId] ? op.sectionId : next.activeSectionId || Object.keys(next.sections)[0];
   const order = canRestore && Number.isFinite(Number(op.order)) ? Number(op.order) : Object.values(next.pages || {}).length;
   const blocks =
    Array.isArray(op.blocks) && (op.blocks.length > 0 || canRestore)
     ? op.blocks.map(normalizeBlockData)
     : [{id: nextId('blk'), kind: 'paragraph', text: safeStr(op.text)}];
   const tags = Array.isArray(op.tags) ? op.tags.map(normalizeTag).filter(Boolean) : [];
   const cleanMeta = pruneItemMeta(op.meta);
   const pageObj = {
    id,
    sectionId,
    title: canRestore && typeof op.title === 'string' ? op.title : safeStr(op.title).trim() || 'Ny anteckning',
    color: sanitizeCssColor(op.color, '#fff3a8'),
    tags,
    pinned: Boolean(op.pinned),
    archived: isAdmin && canRestore ? Boolean(op.archived) : false,
    order,
    authorId: allowAuthorOverride && typeof op.authorId === 'string' && op.authorId ? op.authorId : actor?.id || 'anon',
    authorName: allowAuthorOverride && typeof op.authorName === 'string' && op.authorName ? op.authorName : actor?.name || 'Deltagare',
    createdAt: canRestore && Number.isFinite(Number(op.createdAt)) ? Number(op.createdAt) : now,
    updatedAt: canRestore && Number.isFinite(Number(op.updatedAt)) ? Number(op.updatedAt) : now,
    blocks
   };
   if (cleanMeta) pageObj.meta = cleanMeta;
   next.pages[id] = pageObj;
   if (!op.preserveActivePage || !next.activePageId || !next.pages?.[next.activePageId]) {
    next.activePageId = id;
   }
   return next;
  }
  case 'page:update': {
   const page = next.pages?.[op.pageId];
   if (!page || !canEditNotes(next, actor, page)) return doc;
   if (op.title !== undefined) page.title = safeStr(op.title);
   if (op.color !== undefined) page.color = sanitizeCssColor(op.color, page.color || '#fff3a8');
   if (op.sectionId !== undefined && next.sections?.[op.sectionId]) page.sectionId = op.sectionId;
   if (op.pinned !== undefined) page.pinned = Boolean(op.pinned);
   if (op.archived !== undefined) page.archived = Boolean(op.archived);
   if (Array.isArray(op.tags)) page.tags = [...new Set(op.tags.map(normalizeTag).filter(Boolean))];
   page.updatedAt = now;
   return next;
  }
  case 'page:togglePin': {
   const page = next.pages?.[op.pageId];
   if (!page || !canEditNotes(next, actor, page)) return doc;
   page.pinned = !page.pinned;
   page.updatedAt = now;
   return next;
  }
  case 'page:setColor': {
   const page = next.pages?.[op.pageId];
   if (!page || !canEditNotes(next, actor, page)) return doc;
   if (op.color) page.color = sanitizeCssColor(op.color, page.color || '#fff3a8');
   page.updatedAt = now;
   return next;
  }
  case 'page:addTag': {
   const page = next.pages?.[op.pageId];
   if (!page || !canEditNotes(next, actor, page)) return doc;
   const tag = normalizeTag(op.tag);
   if (tag && !page.tags.includes(tag)) {
    page.tags.push(tag);
    page.updatedAt = now;
   }
   return next;
  }
  case 'page:removeTag': {
   const page = next.pages?.[op.pageId];
   if (!page || !canEditNotes(next, actor, page)) return doc;
   const tag = normalizeTag(op.tag);
   page.tags = page.tags.filter(t => t !== tag);
   page.updatedAt = now;
   return next;
  }
  case 'page:delete': {
   const page = next.pages?.[op.pageId];
   if (!page || (!isAdmin && !(actor?.id && page.authorId === actor.id))) return doc;
   delete next.pages[op.pageId];
   if (next.activePageId === op.pageId) {
    const remaining = Object.keys(next.pages);
    next.activePageId = remaining[0] || null;
   }
   return next;
  }

  // Blocks inside a page
  case 'block:add': {
   const targetPageId = op.pageId || next.activePageId || Object.keys(next.pages || {})[0];
   const page = targetPageId ? next.pages?.[targetPageId] : null;
   if (!page || !canEditNotes(next, actor, page)) return doc;
   const id = op.id || nextId('blk');
   if (op.id && page.blocks.some(b => b.id === id)) return doc;
   const kind = NOTES_BLOCK_KINDS.includes(op.kind) ? op.kind : 'paragraph';
   const block = {
    id,
    kind,
    authorId: isAdmin && typeof op.authorId === 'string' && op.authorId ? op.authorId : safeStr(actor?.id),
    authorName: isAdmin && typeof op.authorName === 'string' && op.authorName ? op.authorName : safeStr(actor?.name),
    updatedById: isAdmin && typeof op.updatedById === 'string' && op.updatedById ? op.updatedById : safeStr(actor?.id),
    updatedByName: isAdmin && typeof op.updatedByName === 'string' && op.updatedByName ? op.updatedByName : safeStr(actor?.name)
   };
   const cleanMeta = pruneItemMeta(op.meta);
   if (cleanMeta) block.meta = cleanMeta;
   if (isAdmin && op.security && typeof op.security === 'object') block.security = structuredClone(op.security);
   if (isAdmin && op.depthTier !== undefined && op.depthTier !== null && op.depthTier !== '') block.depthTier = op.depthTier;
   if (op.liveRef && typeof op.liveRef === 'object') block.liveRef = {...op.liveRef};
   if (kind === 'heading') {
    block.level = op.level === 2 ? 2 : 1;
    block.text = safeStr(op.text ?? 'Rubrik');
   } else if (kind === 'paragraph') {
    block.text = safeStr(op.text);
   } else if (kind === 'checklist') {
    block.items = normalizeChecklistItems(op.items, 'Ny uppgift');
   } else if (kind === 'bullets') {
    block.items = Array.isArray(op.items) ? normalizeBulletItems(op.items, '') : [{id: nextId('bul'), text: safeStr(op.text)}];
   } else if (kind === 'table') {
    const tbl = normalizeTableData(op.headers, op.rows);
    block.headers = tbl.headers;
    block.rows = tbl.rows;
   } else if (kind === 'data_source') {
    block.sourceConfig = {
     sourceType: op.sourceConfig?.sourceType || getHostAdapter().usersSourceKey || 'users',
     label: safeStr(op.sourceConfig?.label || 'Datakälla'),
     roomId: safeStr(op.sourceConfig?.roomId || ''),
     lastSyncAt: op.sourceConfig?.lastSyncAt || null
    };
    const tbl = normalizeTableData(op.headers, op.rows, ['Namn', 'Detalj'], []);
    block.headers = tbl.headers;
    block.rows = tbl.rows;
   } else if (kind === 'embed') {
    block.embedTool = op.embedTool || 'pulse';
    block.embedRoomId = safeStr(op.embedRoomId);
    if (op.embedTitle !== undefined) block.embedTitle = safeStr(op.embedTitle);
    block.text = safeStr(op.text);
   } else if (kind === 'image') {
    block.imageUrl = sanitizeNoteImageUrl(op.imageUrl);
    block.text = safeStr(op.text);
    const w = sanitizeBlockDim(op.w, 120, 1200);
    const h = sanitizeBlockDim(op.h, 80, 900);
    if (w !== null) block.w = w;
    if (h !== null) block.h = h;
    if (NOTES_BLOCK_ALIGNS.includes(op.align)) block.align = op.align;
   } else if (kind === 'qr') {
    block.title = safeStr(op.title || 'Skanna för att gå med').slice(0, 120);
    block.qrUrl = safeStr(op.qrUrl || 'room').slice(0, 512) || 'room';
    if (op.qrCode) block.qrCode = safeStr(op.qrCode).slice(0, 64);
    block.text = safeStr(op.text);
   }
   const idx = typeof op.index === 'number' ? Math.max(0, Math.min(page.blocks.length, op.index)) : page.blocks.length;
   page.blocks.splice(idx, 0, block);
   page.updatedAt = now;
   return next;
  }
  case 'block:update': {
   const page = next.pages?.[op.pageId];
   if (!page || !canEditNotes(next, actor, page)) return doc;
   const forkRes = resolveConcurrentEmptyBlockEdit(page, op, actor, now);
   if (forkRes.forked) {
    next.lastAutoFork = {
     actorId: safeStr(actor?.id),
     pageId: op.pageId,
     fromBlockId: forkRes.fromBlockId,
     newBlockId: forkRes.newBlockId,
     at: now
    };
    return next;
   }
   const block = page.blocks.find(b => b.id === op.blockId);
   if (!block) return doc;
   if (op.kind && NOTES_BLOCK_KINDS.includes(op.kind)) block.kind = op.kind;
   if (op.level !== undefined) block.level = op.level === 2 ? 2 : 1;
   if (op.text !== undefined) block.text = safeStr(op.text);
   if (op.liveRef !== undefined) {
    if (op.liveRef && typeof op.liveRef === 'object') block.liveRef = {...op.liveRef};
    else delete block.liveRef;
   }
   if (Array.isArray(op.items)) {
    block.items = block.kind === 'bullets' ? normalizeBulletItems(op.items) : normalizeChecklistItems(op.items);
   }
   if (Array.isArray(op.headers) || Array.isArray(op.rows)) {
    const tbl = normalizeTableData(Array.isArray(op.headers) ? op.headers : block.headers, Array.isArray(op.rows) ? op.rows : block.rows);
    block.headers = tbl.headers;
    block.rows = tbl.rows;
   }
   if (block.kind === 'table' && (!Array.isArray(block.headers) || block.headers.length === 0)) {
    const tbl = normalizeTableData(block.headers, block.rows);
    block.headers = tbl.headers;
    block.rows = tbl.rows;
   }
   if (block.kind === 'checklist' && !Array.isArray(block.items)) {
    block.items = normalizeChecklistItems([], safeStr(block.text) || '');
   }
   if (block.kind === 'bullets' && !Array.isArray(block.items)) {
    block.items = normalizeBulletItems([], safeStr(block.text) || '');
   }
   if ((op.kind === 'paragraph' || op.kind === 'heading') && op.items === undefined) {
    delete block.items;
   }
   if (block.kind === 'qr') {
    block.title = safeStr(block.title || 'Skanna för att gå med').slice(0, 120);
    block.qrUrl = safeStr(block.qrUrl || 'room').slice(0, 512) || 'room';
   }
   if (op.sourceConfig) block.sourceConfig = {...(block.sourceConfig || {}), ...op.sourceConfig};
   if (op.embedTool !== undefined) block.embedTool = safeStr(op.embedTool);
   if (op.embedRoomId !== undefined) block.embedRoomId = safeStr(op.embedRoomId);
   if (op.imageUrl !== undefined) block.imageUrl = sanitizeNoteImageUrl(op.imageUrl);
   if (op.title !== undefined) block.title = safeStr(op.title).slice(0, 120);
   if (op.qrUrl !== undefined) block.qrUrl = safeStr(op.qrUrl).slice(0, 512) || 'room';
   if (op.qrCode !== undefined) {
    const cleanCode = safeStr(op.qrCode).slice(0, 64);
    if (cleanCode) block.qrCode = cleanCode;
    else delete block.qrCode;
   }
   if (op.w !== undefined) {
    const w = sanitizeBlockDim(op.w, 120, 1200);
    if (w !== null) block.w = w;
    else delete block.w;
   }
   if (op.h !== undefined) {
    const h = sanitizeBlockDim(op.h, 80, 900);
    if (h !== null) block.h = h;
    else delete block.h;
   }
   if (op.align !== undefined) {
    if (NOTES_BLOCK_ALIGNS.includes(op.align)) block.align = op.align;
    else delete block.align;
   }
   if (actor?.id) block.updatedById = safeStr(actor.id);
   if (actor?.name) block.updatedByName = safeStr(actor.name);
   page.updatedAt = now;
   return next;
  }
  case 'block:delete': {
   const page = next.pages?.[op.pageId];
   if (!page || !canEditNotes(next, actor, page)) return doc;
   page.blocks = page.blocks.filter(b => b.id !== op.blockId);
   page.updatedAt = now;
   return next;
  }
  case 'block:move': {
   const fromPage = next.pages?.[op.pageId];
   const toPage = next.pages?.[op.targetPageId || op.pageId];
   if (!fromPage || !toPage || !canEditNotes(next, actor, fromPage) || !canEditNotes(next, actor, toPage)) return doc;
   const oldIdx = fromPage.blocks.findIndex(b => b.id === op.blockId);
   if (oldIdx < 0) return doc;
   const [moved] = fromPage.blocks.splice(oldIdx, 1);
   const targetIdx = typeof op.targetIndex === 'number' ? Math.max(0, Math.min(toPage.blocks.length, op.targetIndex)) : toPage.blocks.length;
   toPage.blocks.splice(targetIdx, 0, moved);
   fromPage.updatedAt = now;
   toPage.updatedAt = now;
   return next;
  }
  case 'block:toggleCheck': {
   const page = next.pages?.[op.pageId];
   if (!page || !canEditNotes(next, actor, page)) return doc;
   const block = page.blocks.find(b => b.id === op.blockId);
   const item = block?.items?.find(i => i.id === op.itemId);
   if (!item) return doc;
   item.done = !item.done;
   page.updatedAt = now;
   return next;
  }
  case 'block:addCheckItem': {
   const page = next.pages?.[op.pageId];
   if (!page || !canEditNotes(next, actor, page)) return doc;
   const block = page.blocks.find(b => b.id === op.blockId);
   if (!block || block.kind !== 'checklist') return doc;
   block.items = block.items || [];
   const newItem = {
    id: op.itemId || nextId('chk'),
    text: safeStr(op.text),
    done: false,
    owner: safeStr(op.owner),
    deadline: safeStr(op.deadline)
   };
   const afterIdx = op.afterItemId ? block.items.findIndex(i => i.id === op.afterItemId) : -1;
   if (afterIdx >= 0) block.items.splice(afterIdx + 1, 0, newItem);
   else block.items.push(newItem);
   page.updatedAt = now;
   return next;
  }
  case 'block:updateCheckItem': {
   const page = next.pages?.[op.pageId];
   if (!page || !canEditNotes(next, actor, page)) return doc;
   const block = page.blocks.find(b => b.id === op.blockId);
   const item = block?.items?.find(i => i.id === op.itemId);
   if (!item) return doc;
   if (op.text !== undefined) item.text = safeStr(op.text);
   if (op.done !== undefined) item.done = Boolean(op.done);
   if (op.owner !== undefined) item.owner = safeStr(op.owner);
   if (op.deadline !== undefined) item.deadline = safeStr(op.deadline);
   page.updatedAt = now;
   return next;
  }
  case 'block:deleteCheckItem': {
   const page = next.pages?.[op.pageId];
   if (!page || !canEditNotes(next, actor, page)) return doc;
   const block = page.blocks.find(b => b.id === op.blockId);
   if (!block?.items) return doc;
   block.items = block.items.filter(i => i.id !== op.itemId);
   page.updatedAt = now;
   return next;
  }
  case 'block:addBulletItem': {
   const page = next.pages?.[op.pageId];
   if (!page || !canEditNotes(next, actor, page)) return doc;
   const block = page.blocks.find(b => b.id === op.blockId);
   if (!block || block.kind !== 'bullets') return doc;
   block.items = block.items || [];
   const newItem = {
    id: op.itemId || nextId('bul'),
    text: safeStr(op.text)
   };
   const afterIdx = op.afterItemId ? block.items.findIndex(i => i.id === op.afterItemId) : -1;
   if (afterIdx >= 0) block.items.splice(afterIdx + 1, 0, newItem);
   else block.items.push(newItem);
   page.updatedAt = now;
   return next;
  }
  case 'block:updateBulletItem': {
   const page = next.pages?.[op.pageId];
   if (!page || !canEditNotes(next, actor, page)) return doc;
   const block = page.blocks.find(b => b.id === op.blockId);
   if (!block || block.kind !== 'bullets') return doc;
   const item = block.items?.find(i => i.id === op.itemId);
   if (!item) return doc;
   if (op.text !== undefined) item.text = safeStr(op.text);
   page.updatedAt = now;
   return next;
  }
  case 'block:deleteBulletItem': {
   const page = next.pages?.[op.pageId];
   if (!page || !canEditNotes(next, actor, page)) return doc;
   const block = page.blocks.find(b => b.id === op.blockId);
   if (!block || block.kind !== 'bullets' || !block.items) return doc;
   block.items = block.items.filter(i => i.id !== op.itemId);
   page.updatedAt = now;
   return next;
  }
  case 'block:addTableCol': {
   const page = next.pages?.[op.pageId];
   if (!page || !canEditNotes(next, actor, page)) return doc;
   const block = page.blocks.find(b => b.id === op.blockId);
   if (!block || (block.kind !== 'table' && block.kind !== 'data_source')) return doc;
   const headers = [...(block.headers || []).map(safeStr), safeStr(op.header ?? `Kol ${(block.headers || []).length + 1}`)];
   const rows = (block.rows || []).map(r => [...(Array.isArray(r) ? r.map(safeStr) : []), '']);
   const tbl = normalizeTableData(headers, rows);
   block.headers = tbl.headers;
   block.rows = tbl.rows;
   page.updatedAt = now;
   return next;
  }
  case 'block:syncDataSource': {
   const page = next.pages?.[op.pageId];
   if (!page || !canEditNotes(next, actor, page)) return doc;
   const block = page.blocks.find(b => b.id === op.blockId);
   if (!block || block.kind !== 'data_source') return doc;
   const tbl = normalizeTableData(
    Array.isArray(op.headers) ? op.headers : block.headers,
    Array.isArray(op.rows) ? op.rows : block.rows,
    ['Namn', 'Detalj'],
    []
   );
   block.headers = tbl.headers;
   block.rows = tbl.rows;
   block.sourceConfig = {
    ...(block.sourceConfig || {}),
    lastSyncAt: now
   };
   page.updatedAt = now;
   return next;
  }

  case 'widget.update': {
   const isLockedOrFrozen = Boolean(next.locked || next.frozen || next.closedAt || next.settings?.frozen);
   const isGuest = !actor || actor.role === 'guest' || actor.isGuest === true || actor.via === 'name' || String(actor.id ?? '').startsWith('g:');
   const isViewer = actor?.role === 'viewer';
   const targetPage = op.pageId ? next.pages?.[op.pageId] : null;
   const canEdit = isAdmin || (!isLockedOrFrozen && !isGuest && !isViewer && canEditNotes(next, actor, targetPage));
   const allowGuestPoll = !isLockedOrFrozen && !isViewer;
   const prevWidgets = next.liveWidgets && typeof next.liveWidgets === 'object' && !Array.isArray(next.liveWidgets) ? next.liveWidgets : {};
   const res = applyLiveWidgetUpdate(prevWidgets, op, actor, now, {canEdit, allowGuestPoll, participants: []});
   if (!res.ok) return doc;
   next.liveWidgets = res.state;
   return next;
  }

  default:
   return doc;
 }
}

export function applyNotesPatch(doc, patch) {
 if (!patch || typeof patch !== 'object') return doc;
 if (patch.full) return patch.full;
 return {...doc, ...patch};
}

export function getChecklistProgress(page) {
 let total = 0;
 let done = 0;
 for (const b of page?.blocks || []) {
  if (b.kind === 'checklist') {
   for (const it of b.items || []) {
    total += 1;
    if (it.done) done += 1;
   }
  }
 }
 return {total, done};
}
